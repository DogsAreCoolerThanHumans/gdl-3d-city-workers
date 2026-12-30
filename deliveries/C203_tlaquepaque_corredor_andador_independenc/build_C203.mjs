#!/usr/bin/env node
/**
 * Wave-16 Corridor Shard Builder: C203
 * Tlaquepaque Corredor Andador Independencia — Tramo 1 (Tlaquepaque)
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
const SHARD_ID = "C203";
const BUILDER_NAME = "build_C203.mjs";
const AUTHOR_ALIAS = "agyr";
const FRONT_Z = 10.0;
const REAR_Z = -13.0;
const ROW_MIN_X = -27.6;
const ROW_MAX_X = 27.6;
const SIDEWALK_Y = 0.16;
const WALKWAY_CURB_Z = 16.0;
const REAR_CURB_Z = -16.0;
const PARCEL_HALF_X = 32.0;
const PARCEL_HALF_Z = 22.0;
const PORTAL_W = 3.6;
const PORTAL_H = 4.0;
const PORTAL_DEPTH = 6.0;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seedStr) {
  let state = hashString(seedStr) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mixCol(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
    1.0,
  ];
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

function addPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.36;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);
  const skipCell = opts.skipCell ?? null;

  const pts = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      pts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const ids = new Int32Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const iv0 = Math.max(0, iv - 1);
    const iv1 = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iu0 = Math.max(0, iu - 1);
      const iu1 = Math.min(nu, iu + 1);
      const p = pts[iv * (nu + 1) + iu];
      const pu0 = pts[iv * (nu + 1) + iu0];
      const pu1 = pts[iv * (nu + 1) + iu1];
      const pv0 = pts[iv0 * (nu + 1) + iu];
      const pv1 = pts[iv1 * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const h = Math.max(0, p[1] - groundY);
      const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const col = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      ids[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shadeColor(col, clamp(fade * dir, 0.28, 1.05))
      );
    }
  }

  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    const vMid = (iv + 0.5) / nv;
    for (let iu = 0; iu < nu; iu++) {
      const uMid = (iu + 0.5) / nu;
      if (skipCell && skipCell(uMid, vMid, iu, iv)) continue;
      const a = ids[iv * stride + iu];
      const b = ids[iv * stride + iu + 1];
      const c = ids[(iv + 1) * stride + iu + 1];
      const d = ids[(iv + 1) * stride + iu];
      if (!flip) mb.addQuad(a, b, c, d);
      else mb.addQuad(a, d, c, b);
    }
  }
}

function getDistrictStyle(entry) {
  const txt = `${entry.district || ""} ${entry.title || ""}`.toLowerCase();
  if (txt.includes("centro") || txt.includes("juarez") || txt.includes("alcalde")) {
    return { kind: "historic", maxFloors: 4, minFloors: 2, tileBias: 0.65, finBias: 0.15, archBias: 0.9 };
  }
  if (txt.includes("tlaquepaque") || txt.includes("zapopan")) {
    return { kind: "artisan", maxFloors: 3, minFloors: 2, tileBias: 0.85, finBias: 0.1, archBias: 0.9 };
  }
  if (txt.includes("andares") || txt.includes("puerta") || txt.includes("galerias") || txt.includes("expo") || txt.includes("akron")) {
    return { kind: "modern", maxFloors: 5, minFloors: 3, tileBias: 0.12, finBias: 0.82, archBias: 0.35 };
  }
  if (txt.includes("americana") || txt.includes("libertad") || txt.includes("chapultepec")) {
    return { kind: "cultural", maxFloors: 4, minFloors: 2, tileBias: 0.45, finBias: 0.42, archBias: 0.65 };
  }
  return { kind: "boulevard", maxFloors: 5, minFloors: 2, tileBias: 0.42, finBias: 0.55, archBias: 0.65 };
}

function buildVolumes(entry, rng, palette, style) {
  const centerHalf = 6.8 + (rng() - 0.5) * 1.4; // [6.1..7.5], always comfortably hosts 3.6m portal + flanking bays
  const leftSpan = -centerHalf - ROW_MIN_X;
  const rightSpan = ROW_MAX_X - centerHalf;
  const lSplit = ROW_MIN_X + leftSpan * (0.45 + rng() * 0.12);
  const rSplit = centerHalf + rightSpan * (0.44 + rng() * 0.12);
  const spans = [
    [ROW_MIN_X, lSplit],
    [lSplit, -centerHalf],
    [-centerHalf, centerHalf],
    [centerHalf, rSplit],
    [rSplit, ROW_MAX_X],
  ];

  const wallPool = [
    palette.cream,
    palette.cantera,
    palette.sand,
    palette.terracotta,
    palette.ochre,
    palette.ivory,
    mixCol(palette.cantera, palette.terracotta, 0.32),
    mixCol(palette.cream, palette.ochre, 0.25),
    mixCol(palette.jade, palette.cream, 0.62),
  ];

  const vols = spans.map(([x0, x1], idx) => {
    const isCenter = idx === 2;
    let floors = isCenter
      ? Math.max(3, Math.min(5, style.maxFloors + (rng() > 0.55 ? 0 : -1)))
      : style.minFloors + Math.floor(rng() * (style.maxFloors - style.minFloors + 1));
    floors = clamp(floors, 2, 5);
    if (isCenter && floors < 3) floors = 3;
    const groundH = isCenter ? 4.92 + rng() * 0.32 : 4.48 + rng() * 0.40;
    const upperFloorH = 2.88 + rng() * 0.34;
    const height = Math.min(16.6, groundH + (floors - 1) * upperFloorH);
    const rearOff = isCenter ? 0.0 : (rng() - 0.5) * 1.4;
    const zBack = clamp(REAR_Z + rearOff, -13.6, -11.4);
    const wallCol = wallPool[Math.floor(rng() * wallPool.length)];
    const accentCol = rng() > 0.5 ? palette.cantera : palette.ivory;
    const tileRoof = isCenter ? rng() < style.tileBias * 0.5 : rng() < style.tileBias;
    const hasFins = rng() < style.finBias;
    const awnCol = idx % 3 === 0 ? palette.jade : idx % 3 === 1 ? palette.terracotta : palette.ochre;
    const parapetH = 0.78 + rng() * 0.42;
    const steppedParapet = rng() > 0.45;
    return {
      idx,
      isCenter,
      x0: Number(x0.toFixed(3)),
      x1: Number(x1.toFixed(3)),
      cx: Number(((x0 + x1) * 0.5).toFixed(3)),
      w: Number((x1 - x0).toFixed(3)),
      zFront: FRONT_Z,
      zBack: Number(zBack.toFixed(3)),
      floors,
      groundH: Number(groundH.toFixed(3)),
      upperH: Number(((height - groundH) / Math.max(1, floors - 1)).toFixed(3)),
      height: Number(height.toFixed(3)),
      topY: Number((SIDEWALK_Y + height).toFixed(3)),
      wallCol,
      accentCol,
      tileRoof,
      hasFins,
      awnCol,
      parapetH: Number(parapetH.toFixed(3)),
      steppedParapet,
    };
  });

  // Ensure clear vertical variation across the row skyline
  if (Math.max(...vols.map((v) => v.height)) - Math.min(...vols.map((v) => v.height)) < 3.0) {
    vols[2].floors = Math.min(5, vols[2].floors + 1);
    vols[2].height = Number(Math.min(16.6, vols[2].height + 2.9).toFixed(3));
    vols[2].topY = Number((SIDEWALK_Y + vols[2].height).toFixed(3));
    vols[2].upperH = Number(((vols[2].height - vols[2].groundH) / Math.max(1, vols[2].floors - 1)).toFixed(3));
  }
  return vols;
}

function addWindowUnit(pools, wx, wy, wz, width, height, nx, nz, colTrim, colFrame, colGlass, colAwning, hasAwning, hasPediment) {
  const yaw = Math.atan2(nx, nz);
  const rot = (lx, lz) => [wx + lx * Math.cos(yaw) + lz * Math.sin(yaw), wz - lx * Math.sin(yaw) + lz * Math.cos(yaw)];

  const mbSt = pools.stone.get(320);
  const mbBr = pools.bronze.get(220);
  const mbGl = pools.glass.get(120);

  // Dark recessed backing + warm amber glazing slightly recessed behind outer molding frame
  const [rx, rz] = rot(0, -0.02);
  mbGl.addBox(rx, wy, rz, width, height, 0.06, colGlass, { yaw, groundY: wy - height * 0.5 });

  // Outer stone surround jambs, sill molding, and lintel
  const [sx, sz] = rot(0, 0.14);
  mbSt.addBox(sx, wy - height * 0.5 - 0.08, sz, width + 0.36, 0.14, 0.34, colTrim, { yaw, groundY: wy - height * 0.5 });
  mbSt.addBox(sx, wy + height * 0.5 + 0.09, sz, width + 0.32, 0.16, 0.28, colTrim, { yaw, groundY: wy });
  for (const side of [-1, 1]) {
    const [jx, jz] = rot(side * (width * 0.5 + 0.08), 0.10);
    mbSt.addBox(jx, wy, jz, 0.16, height + 0.04, 0.22, colTrim, { yaw, groundY: wy - height * 0.5 });
  }
  if (hasPediment) {
    const [px, pz] = rot(0, 0.19);
    mbSt.addBox(px, wy + height * 0.5 + 0.24, pz, width + 0.50, 0.11, 0.36, shadeColor(colTrim, 1.04), { yaw, groundY: wy });
  }

  // Mullion crossbars
  const [mx, mz] = rot(0, 0.05);
  mbBr.addBox(mx, wy, mz, 0.055, height, 0.08, colFrame, { yaw, groundY: wy - height * 0.5 });
  mbBr.addBox(mx, wy + height * 0.14, mz, width, 0.05, 0.08, colFrame, { yaw, groundY: wy });

  // Optional sloped fabric/metal storefront or upper awning
  if (hasAwning) {
    const mbAw = pools.awning.get(160);
    const awTopY = wy + height * 0.5 + 0.12;
    const awBotY = awTopY - 0.52;
    const depth = 0.88;
    const hw = width * 0.5 + 0.14;
    const pBL = rot(-hw, 0.06);
    const pBR = rot(hw, 0.06);
    const pFL = rot(-hw, depth);
    const pFR = rot(hw, depth);
    mbAw.addFlatQuad([pBL[0], awTopY, pBL[1]], [pFL[0], awBotY, pFL[1]], [pFR[0], awBotY, pFR[1]], [pBR[0], awTopY, pBR[1]], colAwning, { groundY: awBotY });
    mbAw.addFlatQuad([pFL[0], awBotY - 0.18, pFL[1]], [pFR[0], awBotY - 0.18, pFR[1]], [pFR[0], awBotY, pFR[1]], [pFL[0], awBotY, pFL[1]], shadeColor(colAwning, 0.88), { groundY: awBotY });
    mbAw.addFlatQuad([pBL[0], awBotY, pBL[1]], [pFL[0], awBotY, pFL[1]], [pBL[0], awTopY, pBL[1]], [pBL[0], awTopY, pBL[1]], shadeColor(colAwning, 0.78), { groundY: awBotY });
    mbAw.addFlatQuad([pBR[0], awTopY, pBR[1]], [pFR[0], awBotY, pFR[1]], [pBR[0], awBotY, pBR[1]], [pBR[0], awBotY, pBR[1]], shadeColor(colAwning, 0.78), { groundY: awBotY });
  }
}

function addBalcony(pools, bx, by, bz, width, nx, nz, colStone, colIron, colTerracotta, colFoliage, withPlanter) {
  const yaw = Math.atan2(nx, nz);
  const rot = (lx, lz) => [bx + lx * Math.cos(yaw) + lz * Math.sin(yaw), bz - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
  const depth = 0.86;
  const mbSt = pools.stone.get(280);
  const mbIr = pools.bronze.get(900);

  const [sx, sz] = rot(0, depth * 0.5);
  mbSt.addBox(sx, by - 0.08, sz, width, 0.16, depth, colStone, { yaw, groundY: by - 0.2 });

  // Corbel brackets under slab
  for (const side of [-1, 1]) {
    const [cx, cz] = rot(side * (width * 0.36), depth * 0.36);
    mbSt.addBox(cx, by - 0.28, cz, 0.16, 0.26, depth * 0.66, shadeColor(colStone, 0.88), { yaw, groundY: by - 0.4 });
  }

  // Wrought-iron rail frame & vertical balusters
  const hw = width * 0.5 - 0.06;
  const bL = rot(-hw, 0.05);
  const fL = rot(-hw, depth - 0.06);
  const fR = rot(hw, depth - 0.06);
  const bR = rot(hw, 0.05);
  const ry = by + 0.96;
  mbIr.addTube([[bL[0], ry, bL[1]], [fL[0], ry, fL[1]], [fR[0], ry, fR[1]], [bR[0], ry, bR[1]]], 0.024, 6, colIron, { groundY: by });
  mbIr.addTube([[fL[0], by + 0.14, fL[1]], [fR[0], by + 0.14, fR[1]]], 0.018, 6, colIron, { groundY: by });

  const bars = Math.max(3, Math.round(width / 0.38));
  for (let i = 0; i <= bars; i++) {
    const t = i / bars;
    const px = fL[0] + (fR[0] - fL[0]) * t;
    const pz = fL[1] + (fR[1] - fL[1]) * t;
    mbIr.addCylinder(px, by + 0.0, pz, 0.014, 0.014, 0.96, 5, colIron, { groundY: by, capTop: false, capBottom: false });
  }
  for (const [lx, lz] of [[-hw, 0.44], [hw, 0.44]]) {
    const p = rot(lx, lz);
    mbIr.addCylinder(p[0], by + 0.0, p[1], 0.014, 0.014, 0.96, 5, colIron, { groundY: by, capTop: false, capBottom: false });
  }

  if (withPlanter) {
    const [plx, plz] = rot(0, depth - 0.24);
    mbSt.addBox(plx, by + 0.18, plz, Math.min(1.0, width * 0.46), 0.28, 0.30, colTerracotta, { yaw, groundY: by });
    const mbPl = pools.foliage.get(400);
    for (const off of [-0.24, 0.0, 0.24]) {
      const [fx, fz] = rot(off, depth - 0.24);
      mbPl.addSphere(fx, by + 0.40, fz, 0.16, 0.14, 0.16, 5, 7, colFoliage, { groundY: by + 0.2 });
    }
  }
}

function buildShard() {
  const entry = loadQueueEntry(SHARD_ID);
  const rng = makeRng(`${entry.id}_${entry.district || "gdl"}`);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder(`${entry.id}_Corridor_Scene`);

  // Strictly Zero-Blue Guadalajara PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Empedrado_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matSidewalk = scene.addMaterial("Banqueta_Concreto_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matMasonry = scene.addMaterial("Fachadas_Corredor_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerraWood = scene.addMaterial("Teja_Barro_Parota_Toldos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matBronzeIron = scene.addMaterial("Herreria_Bronce_Obsidiana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matAmberGlass = scene.addMaterial("Cristal_Ambar_Residencial", {
    baseColorFactor: [0.36, 0.29, 0.21, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera_Laurel", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.58, 0.14],
    doubleSided: true,
  });

  const palHex = Array.isArray(entry.paletteHexes) && entry.paletteHexes.length >= 5
    ? entry.paletteHexes
    : ["#E6DDD0", "#D8914E", "#B5623D", "#2D6A4F", "#3A3530"];

  const palette = {
    cream: hexToLinear(palHex[0]),
    ochre: hexToLinear(palHex[1]),
    terracotta: hexToLinear(palHex[2]),
    jade: hexToLinear(palHex[3]),
    charcoal: hexToLinear(palHex[4]),
    cantera: hexToLinear("#DFC8A8"),
    sand: hexToLinear("#CEAB86"),
    ivory: hexToLinear("#F2ECE1"),
    concrete: hexToLinear("#C9C0B4"),
    concreteDark: hexToLinear("#9A9085"),
    asphalt: hexToLinear("#2C2724"),
    cobbleDark: hexToLinear("#4D4037"),
    cobbleWarm: hexToLinear("#6B584B"),
    parota: hexToLinear("#6F4326"),
    bronze: hexToLinear("#9C6C3B"),
    obsidian: hexToLinear("#221E1B"),
    tactileYellow: hexToLinear("#E8A428"),
    amber: hexToLinear("#FFB74D"),
    orange: hexToLinear("#FF6B00"),
    accent: hexToLinear(entry.uiAccentHex || "#FF6B00"),
    jacaranda: hexToLinear("#9E6B98"), // Warm lilac (R=158 >= B=152)
    primavera: hexToLinear("#EAB43A"),
    laurel: hexToLinear("#3F7349"),
    trunk: hexToLinear("#4D3525"),
    soil: hexToLinear("#3F2E22"),
    tileRed: hexToLinear("#B65232"),
    glassWarm: hexToLinear("#D6A566"),
  };

  const style = getDistrictStyle(entry);
  const volumes = buildVolumes(entry, rng, palette, style);
  const nodeMap = new Map();

  // =========================================================================
  // 1. banqueta_016m_curb (0.16m raised sidewalk, beveled curbs, ADA ramps, driveway aprons + grates, +Z roadway apron)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const poolRoad = createPrimPool(grp, matAsphalt, "corridor_road_apron");
    const poolWalk = createPrimPool(grp, matSidewalk, "corridor_banqueta_016m");
    const poolTact = createPrimPool(grp, matWarmOled, "corridor_ada_tactile_domes");
    const poolIron = createPrimPool(grp, matBronzeIron, "corridor_drain_grates_manholes");
    const poolPaint = createPrimPool(grp, matMasonry, "corridor_road_markings");

    // Ground baseplate anchored at exact Y = 0.0000m across 64 x 44m parcel
    poolRoad.get(64).addBox(0, 0.008, 0, PARCEL_HALF_X * 2, 0.016, PARCEL_HALF_Z * 2, palette.asphalt, { groundY: 0.0 });

    // +Z Roadway cobble shoulder & slight asphalt crown (Z: +16.0..+22.0)
    addPatch(
      poolRoad,
      48,
      6,
      (u, v) => {
        const x = -PARCEL_HALF_X + u * 64.0;
        const z = WALKWAY_CURB_Z + v * (PARCEL_HALF_Z - WALKWAY_CURB_Z);
        const gutter = v < 0.16 ? 0.012 : 0.018 + 0.022 * Math.sin(v * Math.PI);
        return [x, gutter, z];
      },
      (u, v) => (v < 0.16 ? ((Math.floor(u * 64) % 2 === 0) ? palette.cobbleDark : palette.cobbleWarm) : palette.asphalt),
      { groundY: 0.0, uvScaleU: 32, uvScaleV: 3, flip: true }
    );

    // -Z Rear alley cobblestone apron (Z: -22.0..-16.0)
    addPatch(
      poolRoad,
      36,
      4,
      (u, v) => {
        const x = -PARCEL_HALF_X + u * 64.0;
        const z = -PARCEL_HALF_Z + v * (PARCEL_HALF_Z + REAR_CURB_Z);
        const cob = 0.016 + 0.010 * Math.abs(Math.sin(u * Math.PI * 36) * Math.sin(v * Math.PI * 6));
        return [x, cob, z];
      },
      (u, v) => ((Math.floor(u * 36) + Math.floor(v * 6)) % 2 === 0 ? palette.cobbleDark : palette.cobbleWarm),
      { groundY: 0.0, uvScaleU: 24, uvScaleV: 3, flip: true }
    );

    // Crosswalk zebra stripes, dashed centerline & cast-iron manholes
    const mbPt = poolPaint.get(1200);
    for (const cx of [-29.5, 29.5]) {
      for (let k = 0; k < 5; k++) {
        mbPt.addBox(cx, 0.036, 17.0 + k * 0.95, 2.5, 0.012, 0.44, palette.ivory, { groundY: 0.0 });
      }
    }
    for (let i = -5; i <= 5; i++) {
      mbPt.addBox(i * 4.5, 0.036, 19.3, 2.2, 0.010, 0.16, palette.amber, { groundY: 0.0 });
    }
    for (const mx of [-14.0, 0.0, 14.0]) {
      poolIron.get(256).addCylinder(mx, 0.018, 17.9, 0.42, 0.40, 0.022, 16, palette.obsidian, { groundY: 0.0 });
    }

    // Recessed driveway aprons at X = -25.4 and +25.4 (clear of arcades & ADA ramps!)
    const isApron = (x, z) => z > 10.0 && (Math.abs(x + 25.4) < 1.65 || Math.abs(x - 25.4) < 1.65);
    const isCornerRamp = (x, z) => Math.abs(x) > 28.4 && (z > 13.5 || z < -13.5);
    const sidewalkTopY = (x, z) => {
      if (isCornerRamp(x, z)) {
        const tx = clamp((31.2 - Math.abs(x)) / 2.8, 0, 1);
        const tz = z > 0 ? clamp((WALKWAY_CURB_Z - z) / 2.5, 0, 1) : clamp((z - REAR_CURB_Z) / 2.5, 0, 1);
        return 0.020 + 0.140 * clamp((tx + tz) * 0.62, 0, 1);
      }
      if (isApron(x, z)) {
        const tz = clamp((WALKWAY_CURB_Z - z) / 5.4, 0, 1);
        return 0.022 + 0.138 * Math.pow(tz, 0.85);
      }
      const joint = Math.abs(Math.sin(x * 0.785)) < 0.04 ? 0.004 : 0.0;
      return SIDEWALK_Y - joint;
    };

    // Main +Z 6.0m raised concrete sidewalk (X: -31.2..+31.2, Z: +10.0..+16.0)
    addPatch(
      poolWalk,
      64,
      8,
      (u, v) => {
        const x = -31.2 + u * 62.4;
        const z = WALKWAY_CURB_Z - v * 6.0;
        return [x, sidewalkTopY(x, z), z];
      },
      (u, v, p) => {
        if (isCornerRamp(-31.2 + u * 62.4, WALKWAY_CURB_Z - v * 6.0)) return palette.ivory;
        if (p[1] < 0.142) return palette.concreteDark;
        if (v < 0.08) return palette.charcoal;
        return (Math.floor(u * 32) + Math.floor(v * 6)) % 2 === 0 ? palette.concrete : palette.cantera;
      },
      { groundY: 0.0, uvScaleU: 31, uvScaleV: 3 }
    );

    // -Z Rear 3.0m sidewalk (X: -31.2..+31.2, Z: -16.0..-13.0)
    addPatch(
      poolWalk,
      48,
      5,
      (u, v) => {
        const x = -31.2 + u * 62.4;
        const z = REAR_Z - v * 3.0;
        return [x, sidewalkTopY(x, z), z];
      },
      (u, v) => (v > 0.84 ? palette.charcoal : palette.concrete),
      { groundY: 0.0, uvScaleU: 31, uvScaleV: 1.5 }
    );

    // -X & +X Side sidewalks (X: -31.2..-27.6 and +27.6..+31.2, Z: -13.0..+10.0)
    for (const sx of [-1, 1]) {
      const xStart = sx < 0 ? -31.2 : 27.6;
      addPatch(
        poolWalk,
        6,
        20,
        (u, v) => {
          const x = xStart + u * 3.6;
          const z = REAR_Z + v * (FRONT_Z - REAR_Z);
          return [x, SIDEWALK_Y, z];
        },
        (u) => ((sx < 0 ? u < 0.16 : u > 0.84) ? palette.charcoal : palette.concrete),
        { groundY: 0.0, uvScaleU: 1.8, uvScaleV: 11.5, flip: true }
      );
    }

    // Beveled 0.16m outer curb blocks running down to Y = 0.000
    const mbCb = poolWalk.get(1600);
    // Split +Z curb around the 2 corner ADA ramps & 2 driveway aprons
    const frontCurbSegs = [[-28.4, -27.05], [-23.75, 23.75], [27.05, 28.4]];
    for (const [xa, xb] of frontCurbSegs) {
      mbCb.addBox((xa + xb) * 0.5, 0.078, WALKWAY_CURB_Z - 0.11, xb - xa, 0.156, 0.24, palette.concreteDark, { groundY: 0.0 });
      mbCb.addBox((xa + xb) * 0.5, 0.156, WALKWAY_CURB_Z - 0.13, xb - xa, 0.014, 0.20, palette.charcoal, { groundY: 0.0 });
    }
    mbCb.addBox(0, 0.078, REAR_CURB_Z + 0.11, 56.8, 0.156, 0.24, palette.concreteDark, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      mbCb.addBox(sx * 31.10, 0.078, 0.0, 0.24, 0.156, 27.0, palette.concreteDark, { groundY: 0.0 });
    }
    // Under-sidewalk structural plinth skirt so corners stay watertight at Y = 0
    mbCb.addBox(0, 0.076, 12.8, 47.0, 0.152, 5.6, palette.concreteDark, { groundY: 0.0 });
    mbCb.addBox(0, 0.076, -14.4, 56.4, 0.152, 2.8, palette.concreteDark, { groundY: 0.0 });

    // Yellow tactile ADA wheelchair corner pads + truncated dome grids (4 corners)
    const mbTc = poolTact.get(6500);
    for (const sx of [-1, 1]) {
      for (const [cz, sz] of [[14.8, 1], [-14.8, -1]]) {
        const cx = sx * 29.8;
        mbTc.addBox(cx, 0.088, cz, 1.56, 0.022, 1.24, palette.tactileYellow, { groundY: 0.0, aoStrength: 0.08 });
        for (let ix = -1; ix <= 1; ix++) {
          for (let iz = -1; iz <= 1; iz++) {
            mbTc.addCylinder(cx + ix * 0.42, 0.098, cz + iz * 0.34, 0.046, 0.030, 0.022, 6, palette.orange, {
              groundY: 0.08,
              capBottom: false,
            });
          }
        }
        // Subtle tactile warning curb lip
        mbCb.addBox(cx, 0.032, cz + sz * 0.85, 1.70, 0.032, 0.18, palette.concreteDark, { groundY: 0.0 });
      }
    }

    // Driveway apron drainage trench grates & flared cheek curbs
    const mbGr = poolIron.get(1600);
    for (const gx of [-25.4, 25.4]) {
      for (let k = -4; k <= 4; k++) {
        mbGr.addBox(gx + k * 0.34, 0.148, 10.65, 0.18, 0.020, 0.34, palette.obsidian, { groundY: 0.12 });
        mbGr.addBox(gx + k * 0.34, 0.044, 15.65, 0.18, 0.020, 0.28, palette.obsidian, { groundY: 0.0 });
      }
      mbCb.addBox(gx - 1.72, 0.095, 13.4, 0.18, 0.130, 5.2, palette.concreteDark, { groundY: 0.0 });
      mbCb.addBox(gx + 1.72, 0.095, 13.4, 0.18, 0.130, 5.2, palette.concreteDark, { groundY: 0.0 });
    }

    nodeMap.set("banqueta_016m_curb", scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. corridor_building_volumes (5 stepped 2-5 story buildings, hollow perimeter, split +Z around entrance_main)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("corridor_building_volumes");
    const pools = {
      wall: createPrimPool(grp, matMasonry, "corridor_walls"),
      stone: createPrimPool(grp, matSidewalk, "corridor_stone_trim"),
      awning: createPrimPool(grp, matTerraWood, "corridor_awnings_fins"),
      bronze: createPrimPool(grp, matBronzeIron, "corridor_balcony_iron"),
      glass: createPrimPool(grp, matAmberGlass, "corridor_windows_glass"),
      foliage: createPrimPool(grp, matBotanical, "corridor_balcony_planters"),
    };

    const mbW = pools.wall.get(12000);
    const mbSt = pools.stone.get(12000);
    const mbAw = pools.awning.get(8000);
    const portalHalfW = PORTAL_W * 0.5;
    const portalTopY = SIDEWALK_Y + PORTAL_H;

    for (const v of volumes) {
      const zMid = (v.zFront + v.zBack) * 0.5;
      const dZ = v.zFront - v.zBack;
      const wallT = 0.34;
      const plinthH = 0.88;

      // Ground-floor base dado / plinth (split around central entrance_main cutout!)
      if (v.isCenter) {
        const leftW = -portalHalfW - v.x0;
        const rightW = v.x1 - portalHalfW;
        // Left ground-floor front wall + dado
        mbW.addBox(v.x0 + leftW * 0.5, SIDEWALK_Y + v.groundH * 0.5, v.zFront - wallT * 0.5, leftW, v.groundH, wallT, v.wallCol, { groundY: SIDEWALK_Y });
        mbSt.addBox(v.x0 + leftW * 0.5, SIDEWALK_Y + plinthH * 0.5, v.zFront + 0.04, leftW, plinthH, 0.12, palette.cantera, { groundY: SIDEWALK_Y });
        // Right ground-floor front wall + dado
        mbW.addBox(portalHalfW + rightW * 0.5, SIDEWALK_Y + v.groundH * 0.5, v.zFront - wallT * 0.5, rightW, v.groundH, wallT, v.wallCol, { groundY: SIDEWALK_Y });
        mbSt.addBox(portalHalfW + rightW * 0.5, SIDEWALK_Y + plinthH * 0.5, v.zFront + 0.04, rightW, plinthH, 0.12, palette.cantera, { groundY: SIDEWALK_Y });
        // Upper lintel header above entrance_main (Y: 4.16 .. groundH)
        const lintelH = v.groundH - PORTAL_H;
        if (lintelH > 0.08) {
          mbW.addBox(0.0, portalTopY + lintelH * 0.5, v.zFront - wallT * 0.5, PORTAL_W + 0.06, lintelH, wallT, v.wallCol, { groundY: portalTopY });
        }
        // Upper stories +Z front wall (strictly above groundH!)
        const upH = v.height - v.groundH;
        if (upH > 0.1) {
          mbW.addBox(v.cx, SIDEWALK_Y + v.groundH + upH * 0.5, v.zFront - wallT * 0.5, v.w, upH, wallT, v.wallCol, { groundY: SIDEWALK_Y });
        }
      } else {
        mbW.addBox(v.cx, SIDEWALK_Y + v.height * 0.5, v.zFront - wallT * 0.5, v.w, v.height, wallT, v.wallCol, { groundY: SIDEWALK_Y });
        mbSt.addBox(v.cx, SIDEWALK_Y + plinthH * 0.5, v.zFront + 0.04, v.w, plinthH, 0.12, palette.cantera, { groundY: SIDEWALK_Y });
      }

      // -Z Rear wall, -X & +X Side walls (hollow perimeter so interior entrance foyer stays unobstructed!)
      mbW.addBox(v.cx, SIDEWALK_Y + v.height * 0.5, v.zBack + wallT * 0.5, v.w, v.height, wallT, shadeColor(v.wallCol, 0.94), { groundY: SIDEWALK_Y });
      mbSt.addBox(v.cx, SIDEWALK_Y + plinthH * 0.5, v.zBack - 0.04, v.w, plinthH, 0.12, palette.cantera, { groundY: SIDEWALK_Y });
      mbW.addBox(v.x0 + wallT * 0.5, SIDEWALK_Y + v.height * 0.5, zMid, wallT, v.height, dZ - wallT * 1.5, shadeColor(v.wallCol, 0.92), { groundY: SIDEWALK_Y });
      mbW.addBox(v.x1 - wallT * 0.5, SIDEWALK_Y + v.height * 0.5, zMid, wallT, v.height, dZ - wallT * 1.5, shadeColor(v.wallCol, 0.92), { groundY: SIDEWALK_Y });

      // Story stringcourses / horizontal belt moldings
      for (let f = 1; f < v.floors; f++) {
        const fy = SIDEWALK_Y + v.groundH + (f - 1) * v.upperH;
        mbSt.addBox(v.cx, fy, v.zFront + 0.11, v.w + 0.12, 0.20, 0.28, v.accentCol, { groundY: fy - 0.1 });
        mbSt.addBox(v.cx, fy, v.zBack - 0.11, v.w + 0.12, 0.18, 0.24, v.accentCol, { groundY: fy - 0.1 });
      }

      // Corner vertical pilasters / quoins
      for (const sx of [-1, 1]) {
        const px = sx < 0 ? v.x0 + 0.18 : v.x1 - 0.18;
        mbSt.addBox(px, SIDEWALK_Y + v.height * 0.5, v.zFront + 0.08, 0.34, v.height, 0.20, v.accentCol, { groundY: SIDEWALK_Y });
      }

      // Roofline wrapped cornice entablature
      mbSt.addCorniceProfile(v.cx, v.topY - 0.34, zMid, 0, 0.38, null, v.accentCol, {
        wrapRect: [v.w + 0.08, dZ + 0.08],
        height: 0.36,
        groundY: v.topY - 0.4,
      });

      // Vertical parota brise-soleil fins on contemporary corridor bays
      if (v.hasFins && v.floors >= 3) {
        const finY0 = SIDEWALK_Y + v.groundH + 0.18;
        const finH = v.height - v.groundH - 0.55;
        if (finH > 1.2) {
          for (let fx = v.x0 + 0.9; fx <= v.x1 - 0.9; fx += 0.95) {
            if (Math.abs(fx) < 2.2) continue;
            mbAw.addBox(fx, finY0 + finH * 0.5, v.zFront + 0.20, 0.07, finH, 0.24, palette.parota, { groundY: finY0 });
          }
        }
      }

      // Windows + Balconies + Ground-floor bays on +Z & -Z
      const bayCount = Math.max(2, Math.floor((v.w - 1.2) / 3.2));
      const bayStep = (v.w - 1.4) / bayCount;
      for (let bi = 0; bi < bayCount; bi++) {
        const bx = v.x0 + 0.7 + (bi + 0.5) * bayStep;

        // Ground-floor storefronts (skip entrance_main on +Z and vehicular portones near ±25.4!)
        if (!v.isCenter || Math.abs(bx) > portalHalfW + 1.15) {
          if (Math.abs(Math.abs(bx) - 25.4) < 1.9) {
            // Vehicular porton wood/bronze gate
            mbAw.addBox(bx, SIDEWALK_Y + 1.50, v.zFront + 0.06, 2.85, 2.95, 0.12, palette.parota, { groundY: SIDEWALK_Y });
            mbSt.addBox(bx, SIDEWALK_Y + 3.08, v.zFront + 0.12, 3.16, 0.22, 0.30, v.accentCol, { groundY: SIDEWALK_Y + 2.9 });
          } else {
            addWindowUnit(pools, bx, SIDEWALK_Y + 1.95, v.zFront + 0.02, Math.min(2.1, bayStep * 0.62), 2.55, 0, 1, v.accentCol, palette.obsidian, palette.glassWarm, v.awnCol, true, false);
          }
        }
        // Rear ground-floor windows
        addWindowUnit(pools, bx, SIDEWALK_Y + 2.0, v.zBack - 0.02, Math.min(1.9, bayStep * 0.56), 2.2, 0, -1, v.accentCol, palette.obsidian, palette.glassWarm, v.awnCol, false, false);

        // Upper-story windows & wrought-iron balconies
        for (let f = 1; f < v.floors; f++) {
          const fy = SIDEWALK_Y + v.groundH + (f - 1) * v.upperH;
          const wy = fy + v.upperH * 0.50;
          const winW = Math.min(1.65, bayStep * 0.50);
          const winH = Math.min(1.95, v.upperH * 0.62);
          addWindowUnit(pools, bx, wy, v.zFront + 0.02, winW, winH, 0, 1, v.accentCol, palette.obsidian, palette.glassWarm, v.awnCol, false, true);
          addWindowUnit(pools, bx, wy, v.zBack - 0.02, winW, winH * 0.92, 0, -1, v.accentCol, palette.obsidian, palette.glassWarm, v.awnCol, false, false);

          const clearOfMarquee = !v.isCenter || Math.abs(bx) > 3.1 || fy > SIDEWALK_Y + 4.9;
          if (clearOfMarquee && (f === 1 || (bi + f) % 2 === 0)) {
            addBalcony(pools, bx, fy + 0.08, v.zFront + 0.02, Math.min(2.3, bayStep * 0.72), 0, 1, v.accentCol, palette.obsidian, palette.terracotta, palette.laurel, (bi + v.idx) % 2 === 0);
          }
          if (f === 1 && bi % 2 === 0) {
            addBalcony(pools, bx, fy + 0.08, v.zBack - 0.02, Math.min(2.0, bayStep * 0.64), 0, -1, v.accentCol, palette.obsidian, palette.terracotta, palette.laurel, false);
          }
        }
      }

      // -X & +X exposed end facades on outermost buildings
      if (v.idx === 0 || v.idx === volumes.length - 1) {
        const sx = v.idx === 0 ? -1 : 1;
        const ex = v.idx === 0 ? v.x0 - 0.02 : v.x1 + 0.02;
        for (const wz of [-8.0, -2.0, 4.0]) {
          addWindowUnit(pools, ex, SIDEWALK_Y + 2.0, wz, 1.8, 2.2, sx, 0, v.accentCol, palette.obsidian, palette.glassWarm, v.awnCol, true, false);
          for (let f = 1; f < v.floors; f++) {
            const fy = SIDEWALK_Y + v.groundH + (f - 1) * v.upperH;
            addWindowUnit(pools, ex, fy + v.upperH * 0.5, wz, 1.5, 1.75, sx, 0, v.accentCol, palette.obsidian, palette.glassWarm, v.awnCol, false, true);
          }
        }
      }
    }

    // Ground-floor Guadalajara Portales Arcade Rows flanking entrance_main (strictly clear of X in [-3.8, +3.8] and aprons ±23.8..27.0!)
    const arcadeH = 4.06;
    const arcadeBays = rng() > 0.5 ? 5 : 6;
    const arcadeLen = 19.2;
    const bayW = arcadeLen / arcadeBays;
    const pointedArch = style.kind === "historic" && rng() > 0.55;
    for (const side of [-1, 1]) {
      const acx = side * 13.4;
      mbSt.addArcadeRow(acx, SIDEWALK_Y, FRONT_Z + 1.55, arcadeBays, bayW, arcadeH, 0.56, 0.52, palette.cantera, {
        segs: 10,
        pointed: pointedArch,
        keystone: true,
        groundY: SIDEWALK_Y,
      });
      // Portico ceiling/balcony terrace joining arcade entablature back to Z = FRONT_Z
      mbSt.addBox(acx, SIDEWALK_Y + arcadeH - 0.14, FRONT_Z + 0.85, arcadeLen + 0.24, 0.26, 1.82, palette.ivory, { groundY: SIDEWALK_Y + arcadeH - 0.3 });
    }

    nodeMap.set("corridor_building_volumes", scene.addNode({ name: "corridor_building_volumes", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Open walkable portal on +Z: 3.6 x 4.0m, hollowDepthM = 6.0m, warm-amber lobby)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolSt = createPrimPool(grp, matSidewalk, "entrance_stone");
    const poolWd = createPrimPool(grp, matTerraWood, "entrance_parota");
    const poolBr = createPrimPool(grp, matBronzeIron, "entrance_bronze");
    const poolGl = createPrimPool(grp, matAmberGlass, "entrance_doors_glass");
    const poolOl = createPrimPool(grp, matWarmOled, "entrance_warm_lighting");

    const mbSt = poolSt.get(4000);
    const mbWd = poolWd.get(3000);
    const mbBr = poolBr.get(3000);
    const mbGl = poolGl.get(1200);
    const mbOl = poolOl.get(3000);

    const hw = PORTAL_W * 0.5; // 1.80m -> clear aperture 3.60m!
    const topY = SIDEWALK_Y + PORTAL_H; // 4.16m
    const innerZ = FRONT_Z - PORTAL_DEPTH; // +4.00m

    // Exterior sculpted threshold mat flush on banqueta
    mbSt.addBox(0, SIDEWALK_Y + 0.008, FRONT_Z + 0.55, 4.4, 0.016, 1.35, palette.ivory, { groundY: SIDEWALK_Y });

    // Sculpted flanking portal jambs + fluted cantera pilasters (outside X = ±1.80 so full 3.6m clear!)
    for (const side of [-1, 1]) {
      mbSt.addBox(side * (hw + 0.16), SIDEWALK_Y + PORTAL_H * 0.5, FRONT_Z - 0.04, 0.30, PORTAL_H, 0.62, palette.cantera, { groundY: SIDEWALK_Y });
      mbSt.addCylinder(side * (hw + 0.38), SIDEWALK_Y, FRONT_Z + 0.34, 0.24, 0.22, PORTAL_H + 0.08, 16, palette.ivory, {
        flutes: 8,
        fluteDepth: 0.07,
        rings: 3,
        groundY: SIDEWALK_Y,
      });
      mbSt.addBox(side * (hw + 0.38), SIDEWALK_Y + 0.18, FRONT_Z + 0.34, 0.60, 0.36, 0.60, palette.cantera, { groundY: SIDEWALK_Y });
      mbSt.addBox(side * (hw + 0.38), topY + 0.06, FRONT_Z + 0.34, 0.64, 0.22, 0.64, palette.cantera, { groundY: topY - 0.1 });

      // Swung-open pivot bronze/glass doors parked flush against interior side jambs (X = ±1.72, Z: 8.6..9.9)
      mbGl.addBox(side * 1.72, SIDEWALK_Y + 1.85, FRONT_Z - 0.85, 0.05, 3.55, 1.25, palette.glassWarm, { groundY: SIDEWALK_Y });
      mbBr.addBox(side * 1.72, SIDEWALK_Y + 1.85, FRONT_Z - 1.48, 0.07, 3.60, 0.07, palette.bronze, { groundY: SIDEWALK_Y });
      mbBr.addCylinder(side * 1.64, SIDEWALK_Y + 1.1, FRONT_Z - 1.22, 0.018, 0.018, 1.20, 8, palette.bronze, { groundY: SIDEWALK_Y + 1.0 });

      // Flanking warm OLED wall sconces
      mbBr.addBox(side * (hw + 0.88), SIDEWALK_Y + 2.45, FRONT_Z + 0.14, 0.18, 0.34, 0.14, palette.obsidian, { groundY: SIDEWALK_Y + 2.2 });
      mbOl.addBox(side * (hw + 0.88), SIDEWALK_Y + 2.45, FRONT_Z + 0.22, 0.12, 0.24, 0.05, palette.amber, { groundY: SIDEWALK_Y + 2.2, aoStrength: 0.02 });
    }

    // Proud cantilevered bronze & parota marquee canopy strictly ABOVE Y = 4.18m!
    mbBr.addBox(0, topY + 0.20, FRONT_Z + 0.95, 5.20, 0.28, 2.15, palette.obsidian, { groundY: topY });
    mbWd.addBox(0, topY + 0.38, FRONT_Z + 0.95, 5.36, 0.12, 2.28, palette.parota, { groundY: topY + 0.2 });
    for (let s = -8; s <= 8; s++) {
      mbWd.addBox(s * 0.28, topY + 0.06, FRONT_Z + 0.92, 0.10, 0.06, 1.98, palette.ochre, { groundY: topY });
    }
    mbOl.addBox(0, topY + 0.20, FRONT_Z + 2.04, 3.80, 0.14, 0.04, palette.accent, { groundY: topY, aoStrength: 0.02 });
    mbOl.addBox(0, topY + 0.03, FRONT_Z + 1.45, 3.20, 0.03, 0.10, palette.amber, { groundY: topY, aoStrength: 0.02 });

    // Hollow furnished 6.0m-deep interior lobby (X: -4.4..+4.4, Z: +4.0..+10.0)
    addPatch(
      poolSt,
      16,
      12,
      (u, v) => [-4.4 + u * 8.8, SIDEWALK_Y + 0.008, FRONT_Z - v * PORTAL_DEPTH],
      (u, v) => ((Math.floor(u * 8) + Math.floor(v * 6)) % 2 === 0 ? palette.ivory : palette.cantera),
      { groundY: SIDEWALK_Y, uvScaleU: 4.4, uvScaleV: 3.0 }
    );
    // Warm slatted acoustic lobby ceiling at Y = 4.24..4.40
    addPatch(
      poolWd,
      18,
      10,
      (u, v) => [-4.4 + u * 8.8, topY + 0.12 + 0.08 * Math.sin(u * Math.PI * 6), innerZ + v * PORTAL_DEPTH],
      palette.parota,
      { groundY: topY, uvScaleU: 4.4, uvScaleV: 3.0 }
    );

    // Interior side walls & rear wall at Z = +4.0
    mbSt.addBox(-4.35, SIDEWALK_Y + 2.15, FRONT_Z - PORTAL_DEPTH * 0.5, 0.18, 4.30, PORTAL_DEPTH, palette.ivory, { groundY: SIDEWALK_Y });
    mbSt.addBox(4.35, SIDEWALK_Y + 2.15, FRONT_Z - PORTAL_DEPTH * 0.5, 0.18, 4.30, PORTAL_DEPTH, palette.ivory, { groundY: SIDEWALK_Y });
    mbWd.addBox(0, SIDEWALK_Y + 2.15, innerZ + 0.08, 8.8, 4.30, 0.18, palette.parota, { groundY: SIDEWALK_Y });

    // Rear twin bronze elevator doors & warm accent cove
    for (const ex of [-1.25, 1.25]) {
      mbBr.addBox(ex, SIDEWALK_Y + 1.38, innerZ + 0.22, 1.32, 2.68, 0.10, palette.bronze, { groundY: SIDEWALK_Y });
      mbBr.addBox(ex, SIDEWALK_Y + 1.34, innerZ + 0.28, 1.06, 2.52, 0.05, palette.obsidian, { groundY: SIDEWALK_Y });
    }
    mbOl.addBox(0, SIDEWALK_Y + 3.05, innerZ + 0.24, 4.4, 0.08, 0.06, palette.amber, { groundY: SIDEWALK_Y + 3.0, aoStrength: 0.02 });

    // Reception desk on West (X = -3.1) & seating bench on East (X = +3.1) — central walkway unobstructed!
    mbSt.addCylinder(-3.1, SIDEWALK_Y, 6.8, 0.78, 0.78, 1.02, 14, palette.cantera, { flutes: 8, fluteDepth: 0.06, groundY: SIDEWALK_Y });
    mbWd.addCylinder(-3.1, SIDEWALK_Y + 1.02, 6.8, 0.88, 0.88, 0.07, 14, palette.parota, { groundY: SIDEWALK_Y + 1.0 });
    mbWd.addBox(3.1, SIDEWALK_Y + 0.40, 6.8, 0.78, 0.46, 2.40, palette.terracotta, { groundY: SIDEWALK_Y });
    mbSt.addCylinder(2.25, SIDEWALK_Y, 6.8, 0.44, 0.40, 0.36, 12, palette.ivory, { groundY: SIDEWALK_Y });

    // Twin warm OLED ring chandeliers inside lobby
    for (const cz of [5.8, 8.2]) {
      mbBr.addCylinder(0, SIDEWALK_Y + 3.55, cz, 0.022, 0.022, 0.56, 8, palette.bronze, { groundY: SIDEWALK_Y + 3.5 });
      mbOl.addRing(0, SIDEWALK_Y + 3.52, cz, 0.58, 0.68, 0.06, 20, palette.amber, { groundY: SIDEWALK_Y + 3.4, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. azotea_rooftops (Terracotta barrel-tile & white elastomeric roofs, parapets, skylights, solar heaters, tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_rooftops");
    const poolDeck = createPrimPool(grp, matSidewalk, "azotea_elastomeric_coping");
    const poolTile = createPrimPool(grp, matTerraWood, "azotea_terracotta_tiles");
    const poolWall = createPrimPool(grp, matMasonry, "azotea_parapets");
    const poolMetal = createPrimPool(grp, matBronzeIron, "azotea_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matAmberGlass, "azotea_skylights");

    for (const v of volumes) {
      const dZ = v.zFront - v.zBack;
      const zMid = (v.zFront + v.zBack) * 0.5;
      const ry = v.topY;
      const ph = v.parapetH;

      // Stepped parapets & stone coping caps
      const mbP = poolWall.get(800);
      const mbD = poolDeck.get(1200);
      mbP.addBox(v.cx, ry + ph * 0.5, v.zFront - 0.16, v.w, ph, 0.28, v.wallCol, { groundY: ry });
      mbP.addBox(v.cx, ry + ph * 0.5, v.zBack + 0.16, v.w, ph, 0.28, v.wallCol, { groundY: ry });
      mbP.addBox(v.x0 + 0.16, ry + ph * 0.5, zMid, 0.28, ph, dZ - 0.2, v.wallCol, { groundY: ry });
      mbP.addBox(v.x1 - 0.16, ry + ph * 0.5, zMid, 0.28, ph, dZ - 0.2, v.wallCol, { groundY: ry });
      mbD.addBox(v.cx, ry + ph + 0.05, v.zFront - 0.16, v.w + 0.08, 0.09, 0.36, v.accentCol, { groundY: ry });
      mbD.addBox(v.cx, ry + ph + 0.05, v.zBack + 0.16, v.w + 0.08, 0.09, 0.36, v.accentCol, { groundY: ry });
      if (v.steppedParapet) {
        mbP.addBox(v.cx, ry + ph + 0.22, v.zFront - 0.16, v.w * 0.44, 0.36, 0.30, v.wallCol, { groundY: ry + ph });
        mbD.addBox(v.cx, ry + ph + 0.43, v.zFront - 0.16, v.w * 0.46, 0.07, 0.36, v.accentCol, { groundY: ry + ph });
      }

      // Base waterproof elastomeric roof deck
      addPatch(
        poolDeck,
        10,
        10,
        (u, vv) => [
          v.x0 + 0.30 + u * (v.w - 0.60),
          ry + 0.03 + 0.05 * Math.hypot(u - 0.5, vv - 0.5),
          v.zBack + 0.30 + vv * (dZ - 0.60),
        ],
        v.tileRoof ? palette.concrete : palette.ivory,
        { groundY: ry, uvScaleU: 4, uvScaleV: 6, flip: true }
      );

      // Terracotta barrel-tile pitched roof pavilion on tileRoof volumes
      if (v.tileRoof) {
        poolTile.get(1800).addPitchedTileRoof(
          v.cx,
          ry + 0.08,
          zMid + 1.8,
          Math.max(4.0, v.w - 2.4),
          1.25,
          Math.max(5.5, dZ * 0.44),
          palette.tileRed,
          { overhang: 0.38, tilePitch: 0.68, maxCourses: 12, ridgeAlong: "x", groundY: ry }
        );
      } else {
        // Warm-amber pyramid skylight on curb
        const skZ = zMid + 2.4;
        mbD.addBox(v.cx, ry + 0.20, skZ, 2.8, 0.36, 3.0, palette.ivory, { groundY: ry });
        poolGlass.get(300).addLathe(v.cx, ry + 0.38, skZ, [[1.62, 0], [0.95, 0.42], [0.0, 0.78]], 4, palette.glassWarm, {
          phase: Math.PI * 0.25,
          groundY: ry + 0.36,
        });
      }

      // Solar water heater (strictly warm bronze/copper/obsidian — zero cool-blue!)
      const mbMt = poolMetal.get(1600);
      const shX = v.cx - v.w * 0.22;
      const shZ = v.zBack + 3.4;
      mbMt.addBox(shX - 0.7, ry + 0.46, shZ, 0.07, 0.90, 0.07, palette.obsidian, { groundY: ry });
      mbMt.addBox(shX + 0.7, ry + 0.46, shZ, 0.07, 0.90, 0.07, palette.obsidian, { groundY: ry });
      mbMt.addBox(shX - 0.7, ry + 0.22, shZ + 1.15, 0.07, 0.42, 0.07, palette.obsidian, { groundY: ry });
      mbMt.addBox(shX + 0.7, ry + 0.22, shZ + 1.15, 0.07, 0.42, 0.07, palette.obsidian, { groundY: ry });
      // Collector plate tilted toward +Z south/sun (obsidian/bronze)
      mbMt.addFlatQuad(
        [shX - 0.95, ry + 0.88, shZ + 0.05],
        [shX - 0.95, ry + 0.30, shZ + 1.32],
        [shX + 0.95, ry + 0.30, shZ + 1.32],
        [shX + 0.95, ry + 0.88, shZ + 0.05],
        palette.obsidian,
        { groundY: ry }
      );
      for (let t = -3; t <= 3; t++) {
        mbMt.addTube(
          [[shX + t * 0.24, ry + 0.90, shZ + 0.08], [shX + t * 0.24, ry + 0.32, shZ + 1.30]],
          0.025,
          5,
          palette.bronze,
          { groundY: ry }
        );
      }
      // Horizontal copper/bronze thermal water tank
      mbMt.addTube([[shX - 0.88, ry + 1.08, shZ - 0.06], [shX + 0.88, ry + 1.08, shZ - 0.06]], 0.22, 10, palette.bronze, { groundY: ry });

      // Lathed tinaco water tank on raised steel frame
      const tnX = v.cx + v.w * 0.24;
      const tnZ = v.zBack + 3.2;
      mbMt.addBox(tnX, ry + 0.30, tnZ, 1.10, 0.54, 1.10, palette.obsidian, { groundY: ry });
      mbMt.addLathe(
        tnX,
        ry + 0.56,
        tnZ,
        [[0.48, 0], [0.52, 0.34], [0.48, 0.62], [0.52, 0.88], [0.22, 1.16], [0.0, 1.24]],
        14,
        v.idx % 2 === 0 ? palette.charcoal : palette.cantera,
        { groundY: ry + 0.55 }
      );

      // Screened HVAC unit with fan shroud ring
      const hvX = v.cx + (v.idx % 2 === 0 ? -v.w * 0.16 : v.w * 0.18);
      const hvZ = v.zBack + 6.8;
      mbD.addBox(hvX, ry + 0.44, hvZ, 1.65, 0.82, 1.15, palette.concrete, { groundY: ry });
      mbMt.addRing(hvX, ry + 0.85, hvZ, 0.22, 0.38, 0.06, 12, palette.obsidian, { groundY: ry + 0.82 });
      mbP.addBox(hvX, ry + 0.52, hvZ + 0.72, 1.95, 1.00, 0.08, v.accentCol, { groundY: ry });
    }

    nodeMap.set("azotea_rooftops", scene.addNode({ name: "azotea_rooftops", mesh: grp.index }));
  }

  // =========================================================================
  // 5. street_trees_and_lamps (Off-asphalt jacaranda/primavera/laurel trees, curved lamps, bollards, benches, totems)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("street_trees_and_lamps");
    const poolPit = createPrimPool(grp, matSidewalk, "street_tree_pits");
    const poolSoil = createPrimPool(grp, matAsphalt, "street_tree_soil");
    const poolTrees = createPrimPool(grp, matBotanical, "street_tree_clusters");
    const poolMetal = createPrimPool(grp, matBronzeIron, "street_lamps_bollards");
    const poolWood = createPrimPool(grp, matTerraWood, "street_benches_totems");
    const poolGlow = createPrimPool(grp, matWarmOled, "street_lamp_globes_oled");

    // 10 strictly off-asphalt sidewalk tree pits (6 on +Z at Z=14.5, 4 on -Z at Z=-14.7)
    const treePits = [
      [-20.0, 14.45], [-13.0, 14.45], [-6.2, 14.45], [6.2, 14.45], [13.0, 14.45], [20.0, 14.45],
      [-20.0, -14.7], [-7.2, -14.7], [7.2, -14.7], [20.0, -14.7],
    ];
    const speciesCols = [palette.jacaranda, palette.primavera, palette.laurel];
    const speciesOffset = Math.floor(rng() * 3);

    for (let i = 0; i < treePits.length; i++) {
      const [tx, tz] = treePits[i];
      poolPit.get(256).addRing(tx, SIDEWALK_Y, tz, 0.72, 0.96, 0.16, 14, palette.cantera, { groundY: SIDEWALK_Y });
      poolSoil.get(128).addCylinder(tx, SIDEWALK_Y, tz, 0.71, 0.71, 0.06, 12, palette.soil, { groundY: SIDEWALK_Y, capBottom: false });
      const canopyCol = speciesCols[(i + speciesOffset) % speciesCols.length];
      poolTrees.get(3200).addTreeCluster(
        tx,
        SIDEWALK_Y + 0.04,
        tz,
        1,
        0.0,
        6.6 + rng() * 1.6,
        palette.trunk,
        canopyCol,
        {
          seed: hashString(entry.id) + i * 97,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: SIDEWALK_Y,
        }
      );
    }

    // 12 curved Guadalajara streetlamp standards with warm-amber globes (strictly on banquetas!)
    const mbMt = poolMetal.get(5200);
    const mbGl = poolGlow.get(2400);
    const frontLamps = [-23.2, -16.5, -9.6, -3.5, 3.5, 9.6, 16.5, 23.2];
    const rearLamps = [-13.6, -2.5, 2.5, 13.6];
    for (const [lx, lz, dirZ] of [
      ...frontLamps.map((x) => [x, 15.32, -1]),
      ...rearLamps.map((x) => [x, -15.32, 1]),
    ]) {
      mbMt.addLathe(lx, SIDEWALK_Y, lz, [[0.18, 0], [0.15, 0.28], [0.09, 0.52], [0.06, 4.15]], 10, palette.obsidian, { groundY: SIDEWALK_Y });
      mbMt.addTube(
        [[lx, SIDEWALK_Y + 4.10, lz], [lx, SIDEWALK_Y + 4.58, lz + dirZ * 0.42], [lx, SIDEWALK_Y + 4.46, lz + dirZ * 0.92]],
        0.028,
        7,
        palette.bronze,
        { groundY: SIDEWALK_Y + 4.0 }
      );
      mbGl.addSphere(lx, SIDEWALK_Y + 4.24, lz + dirZ * 0.92, 0.16, 0.20, 0.16, 6, 8, palette.amber, {
        groundY: SIDEWALK_Y + 4.0,
        aoStrength: 0.02,
      });
    }

    // 4 Parota-slatted benches positioned between tree pits in the furnishing zone
    const mbWd = poolWood.get(800);
    for (const bx of [-16.5, -9.6, 9.6, 16.5]) {
      mbWd.addBox(bx, SIDEWALK_Y + 0.44, 14.2, 1.92, 0.08, 0.52, palette.parota, { groundY: SIDEWALK_Y });
      mbWd.addBox(bx, SIDEWALK_Y + 0.72, 13.98, 1.92, 0.36, 0.07, palette.parota, { groundY: SIDEWALK_Y + 0.4 });
      for (const lx of [bx - 0.80, bx + 0.80]) {
        mbMt.addBox(lx, SIDEWALK_Y + 0.22, 14.2, 0.09, 0.44, 0.48, palette.obsidian, { groundY: SIDEWALK_Y });
      }
    }

    // Bronze/obsidian safety bollards flanking entrance, driveway aprons & ADA ramps
    const bollards = [
      -28.2, -23.4, -2.9, 2.9, 23.4, 28.2,
      -27.2, 27.2,
    ];
    for (const bx of bollards) {
      mbMt.addLathe(bx, SIDEWALK_Y, 15.55, [[0.085, 0], [0.075, 0.72], [0.09, 0.76], [0.06, 0.88], [0.0, 0.90]], 9, palette.obsidian, { groundY: SIDEWALK_Y });
      mbGl.addRing(bx, SIDEWALK_Y + 0.68, 15.55, 0.072, 0.082, 0.04, 9, palette.accent, { groundY: SIDEWALK_Y + 0.6, aoStrength: 0.02 });
    }

    // 2 Sculptural Corridor Wayfinding Signage Totems
    for (const sx of [-4.4, 4.4]) {
      mbMt.addBox(sx, SIDEWALK_Y + 1.15, 14.35, 0.64, 2.30, 0.18, palette.obsidian, { groundY: SIDEWALK_Y });
      mbWd.addBox(sx, SIDEWALK_Y + 1.25, 14.35, 0.56, 1.85, 0.20, palette.parota, { groundY: SIDEWALK_Y });
      mbGl.addBox(sx, SIDEWALK_Y + 1.92, 14.46, 0.44, 0.18, 0.03, palette.accent, { groundY: SIDEWALK_Y + 1.7, aoStrength: 0.02 });
      mbGl.addBox(sx, SIDEWALK_Y + 1.20, 14.46, 0.42, 0.95, 0.03, palette.amber, { groundY: SIDEWALK_Y + 0.8, aoStrength: 0.02 });
    }

    nodeMap.set("street_trees_and_lamps", scene.addNode({ name: "street_trees_and_lamps", mesh: grp.index }));
  }

  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  const rootName = `${entry.id}_Root`;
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
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM: entry.dimensionsM ?? { widthX: 64, heightY: 18, depthZ: 44 },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.district || "Corredor Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: FRONT_Z,
        widthM: PORTAL_W,
        heightM: PORTAL_H,
        hollowDepthM: PORTAL_DEPTH,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildShard();
