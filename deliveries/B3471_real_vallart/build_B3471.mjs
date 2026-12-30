#!/usr/bin/env node
// Procedural glTF 2.0 block builder for B3471 (MIT, authorAlias: agyr)
const SHARD = {
  "id": "B3471",
  "wave": 18,
  "category": "block",
  "title": "Bloque Real Vallarta Avenida Ludwig Van Beethoven #3471",
  "lat": 20.668575,
  "lon": -103.428209,
  "catedralOffsetM": [
    -8390.9,
    0,
    901.8
  ],
  "yawDeg": 103.1,
  "streetFrontAzimuthDeg": 103.1,
  "targetTris": {
    "min": 9087,
    "max": 28000
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 42.4,
    "heightY": 7.6,
    "depthZ": 20.1
  },
  "uiAccentHex": "#FFB74D",
  "paletteHexes": [
    "#6F6B61",
    "#C88A5A",
    "#5B4A3F"
  ],
  "architecturalBrief": "OSM 2F Avenida Ludwig Van Beethoven; 0.16m banqueta, entrance_main +Z, azotea.",
  "requiredParts": [
    "banqueta_curb",
    "building_mass",
    "facade_windows",
    "entrance_main",
    "azotea_roof"
  ],
  "deliveryDir": "deliveries/B3471_real_vallart",
  "glbFile": "B3471_real_vallart.glb"
};

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeWarmHex(hex, fallback = "#C88A5A") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    return fallback;
  }
  return "#" + clean.toUpperCase();
}

function createPrimPool(grp, matIdx, baseName, maxVerts = 46000) {
  let idx = 0;
  let cur = grp.addPrimitive(matIdx, baseName + "_p0");
  return {
    get(needVerts = 64) {
      if (cur.vertexCount > 0 && cur.vertexCount + needVerts > maxVerts) {
        idx++;
        cur = grp.addPrimitive(matIdx, baseName + "_p" + idx);
      }
      return cur;
    },
  };
}

function sBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  if (sx < 0.014 || sy < 0.014 || sz < 0.014) return 0;
  pool.get(24).addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
  return 12;
}

function sCyl(pool, cx, y0, cz, rBot, rTop, h, segs, rgba, opts = {}) {
  if (rBot < 0.012 || rTop < 0.012 || h < 0.014) return;
  const n = Math.max(4, Math.round(segs));
  const est = (opts.rings ?? 1) * (n + 1) * 3 + n * 4 + 32;
  pool.get(est).addCylinder(cx, y0, cz, rBot, rTop, h, n, rgba, opts);
}

function sSphere(pool, cx, cy, cz, rx, ry, rz, latS, lonS, rgba, opts = {}) {
  if (rx < 0.016 || ry < 0.016 || rz < 0.016) return;
  const est = (latS + 1) * (lonS + 1) + 16;
  pool.get(est).addSphere(cx, cy, cz, rx, ry, rz, latS, lonS, rgba, opts);
}

function sArch(pool, cx, y0, cz, w, h, d, t, segs, rgba, opts = {}) {
  if (w < 0.7 || h < 0.6 || d < 0.1 || t < 0.08) return;
  const est = segs * 32 + 120;
  pool.get(est).addArch(cx, y0, cz, w, h, d, t, segs, rgba, opts);
}

function sCorniceWrap(pool, x0, y0, z0, wX, dZ, depth, height, rgba, opts = {}) {
  if (wX < 0.5 || dZ < 0.5 || depth < 0.08 || height < 0.08) return;
  pool.get(288).addCorniceProfile(x0, y0, z0, wX, depth, null, rgba, {
    ...opts,
    height,
    wrapRect: [wX, dZ],
  });
}

function addBeveledSidewalk(pool, x0, x1, z0, z1, h, bevelD, bevelDrop, rgba, opts = {}) {
  const w = x1 - x0;
  const d = z1 - z0;
  if (w < 0.2 || d < 0.2 || h < 0.05) return;
  const bd = clamp(bevelD, 0.03, d * 0.25);
  const drop = clamp(bevelDrop, 0.015, h * 0.45);
  const zLip = z1 - bd;
  sBox(pool, (x0 + x1) * 0.5, h * 0.5, (z0 + zLip) * 0.5, w, h, zLip - z0, rgba, opts);
  const mb = pool.get(28);
  const curbC = shadeColor(rgba, 0.90);
  const lipY = h - drop;
  const p0 = [x0, 0, z1], p1 = [x1, 0, z1], p2 = [x1, lipY, z1], p3 = [x0, lipY, z1];
  const p4 = [x0, h, zLip], p5 = [x1, h, zLip], p6 = [x0, 0, zLip], p7 = [x1, 0, zLip];
  mb.addFlatQuad(p0, p1, p2, p3, curbC, opts);
  mb.addFlatQuad(p3, p2, p5, p4, shadeColor(rgba, 1.03), opts);
  mb.addFlatQuad(p7, p1, p2, p5, curbC, opts);
  mb.addFlatQuad(p0, p6, p4, p3, curbC, opts);
  mb.addFlatQuad(p6, p7, p1, p0, shadeColor(rgba, 0.72), opts);
}

function addWindowAssembly(pools, spec) {
  const {
    axis, sign, posU, cy, wallCoord, w, h,
    trimC, darkTrimC, glassC, glowC, ironC, woodC,
    lit, hasBalcony, balconyDepth, hasShutters, style, aoOpts,
  } = spec;
  const isZ = axis === "z";
  const place = (u, y, nOff) => (isZ ? [u, y, wallCoord + sign * nOff] : [wallCoord + sign * nOff, y, u]);
  const sz = (su, sy, sn) => (isZ ? [su, sy, sn] : [sn, sy, su]);
  const put = (pool, u, y, nOff, su, sy, sn, col, opts = aoOpts) => {
    const [x, py, z] = place(u, y, nOff);
    const [bx, by, bz] = sz(su, sy, sn);
    sBox(pool, x, py, z, bx, by, bz, col, opts);
  };

  const frameT = clamp(Math.min(w, h) * 0.085, 0.06, 0.14);
  const frameD = 0.095;
  put(pools.iron, posU, cy, 0.018, w - 0.02, h - 0.02, 0.024, shadeColor(ironC, 0.72));
  if (lit) {
    put(pools.emissive, posU, cy, 0.028, w - frameT * 1.4, h - frameT * 1.4, 0.018, shadeColor(glowC, 0.95), { aoStrength: 0.05 });
    put(pools.glass, posU, cy, 0.042, w - frameT * 1.35, h - frameT * 1.35, 0.016, shadeColor(glassC, 1.15), { aoStrength: 0.12 });
  } else {
    put(pools.glass, posU, cy, 0.034, w - frameT * 1.35, h - frameT * 1.35, 0.022, glassC, { aoStrength: 0.18 });
  }

  put(pools.trim, posU - w * 0.5 + frameT * 0.45, cy, frameD * 0.5, frameT, h + 0.04, frameD, trimC);
  put(pools.trim, posU + w * 0.5 - frameT * 0.45, cy, frameD * 0.5, frameT, h + 0.04, frameD, trimC);
  put(pools.trim, posU, cy - h * 0.5 - 0.045, 0.09, w + 0.22, 0.095, 0.18, shadeColor(trimC, 1.04));
  put(pools.trim, posU, cy - h * 0.5 - 0.11, 0.06, w + 0.12, 0.05, 0.12, darkTrimC);
  put(pools.trim, posU, cy + h * 0.5 + 0.055, 0.085, w + 0.24, 0.11, 0.17, shadeColor(trimC, 1.05));
  if (style === 0 || style === 2) {
    put(pools.trim, posU, cy + h * 0.5 + 0.145, 0.105, w + 0.34, 0.075, 0.21, shadeColor(trimC, 0.96));
    put(pools.trim, posU, cy + h * 0.5 + 0.055, 0.125, frameT * 1.5, 0.18, 0.08, shadeColor(trimC, 1.08));
  }

  const mOff = 0.056;
  put(pools.iron, posU, cy, mOff, 0.036, h - frameT * 1.2, 0.032, ironC);
  put(pools.iron, posU, cy + h * 0.12, mOff, w - frameT * 1.2, 0.032, 0.032, ironC);
  if (h > 1.55) {
    put(pools.iron, posU, cy - h * 0.18, mOff, w - frameT * 1.2, 0.028, 0.028, ironC);
  }

  if (hasShutters && w >= 0.85) {
    const shW = clamp(w * 0.30, 0.22, 0.42);
    const shH = h - 0.06;
    const shOff = 0.078;
    for (const sgn of [-1, 1]) {
      const su = posU + sgn * (w * 0.5 + shW * 0.5 + 0.02);
      put(pools.wood, su, cy, shOff, shW, shH, 0.042, shadeColor(woodC, sgn < 0 ? 0.96 : 1.02));
      put(pools.wood, su, cy + shH * 0.32, shOff + 0.024, shW * 0.78, 0.04, 0.026, shadeColor(woodC, 0.82));
      put(pools.wood, su, cy - shH * 0.32, shOff + 0.024, shW * 0.78, 0.04, 0.026, shadeColor(woodC, 0.82));
    }
  }

  if (hasBalcony && balconyDepth >= 0.18) {
    const bw = w + 0.36;
    const bd = balconyDepth;
    const slabY = cy - h * 0.5 - 0.07;
    const railH = 0.92;
    put(pools.trim, posU, slabY, bd * 0.5, bw, 0.13, bd, darkTrimC);
    for (const sgn of [-1, 1]) {
      put(pools.trim, posU + sgn * (bw * 0.36), slabY - 0.16, bd * 0.36, 0.13, 0.20, bd * 0.62, shadeColor(trimC, 0.92));
    }
    put(pools.iron, posU, slabY + railH, bd - 0.04, bw - 0.04, 0.045, 0.055, ironC);
    put(pools.iron, posU, slabY + 0.14, bd - 0.04, bw - 0.04, 0.036, 0.045, ironC);
    for (const sgn of [-1, 1]) {
      put(pools.iron, posU + sgn * (bw * 0.5 - 0.04), slabY + railH, bd * 0.5, 0.05, 0.045, bd - 0.02, ironC);
      put(pools.iron, posU + sgn * (bw * 0.5 - 0.04), slabY + railH * 0.5, bd - 0.04, 0.05, railH, 0.05, ironC);
    }
    const balN = clamp(Math.floor(bw / 0.26), 4, 7);
    for (let i = 0; i < balN; i++) {
      const bu = posU - (bw - 0.22) * 0.5 + (i / (balN - 1)) * (bw - 0.22);
      put(pools.iron, bu, slabY + railH * 0.5 + 0.04, bd - 0.04, 0.026, railH - 0.16, 0.026, shadeColor(ironC, 0.92 + (i % 2) * 0.08));
    }
  }
}

function addPlanterWithAgave(pools, cx, y0, cz, scale, terraC, foliageC, soilC, aoOpts) {
  const s = clamp(scale, 0.55, 1.35);
  const w = 0.62 * s;
  const h = 0.48 * s;
  sBox(pools.accent, cx, y0 + h * 0.5, cz, w, h, w, terraC, aoOpts);
  sBox(pools.accent, cx, y0 + h - 0.04 * s, cz, w + 0.09 * s, 0.08 * s, w + 0.09 * s, shadeColor(terraC, 1.08), aoOpts);
  sBox(pools.trim, cx, y0 + h - 0.02 * s, cz, w - 0.08 * s, 0.05 * s, w - 0.08 * s, soilC, aoOpts);
  const baseY = y0 + h;
  const blades = 7;
  for (let i = 0; i < blades; i++) {
    const a = (Math.PI * 2 * i) / blades;
    const bx = cx + Math.cos(a) * 0.11 * s;
    const bz = cz + Math.sin(a) * 0.11 * s;
    sBox(pools.foliage, bx, baseY + 0.16 * s, bz, 0.075 * s, 0.32 * s, 0.18 * s, shadeColor(foliageC, 0.88 + (i % 3) * 0.09), { ...aoOpts, yaw: -a });
  }
  sSphere(pools.foliage, cx, baseY + 0.24 * s, cz, 0.18 * s, 0.20 * s, 0.18 * s, 5, 7, shadeColor(foliageC, 1.05), aoOpts);
}

function countAllTris(scene) {
  let sum = 0;
  for (const g of scene.meshGroups) {
    for (const p of g.primitives) sum += p.triangleCount;
  }
  return sum;
}

export function build() {
  const S = SHARD;
  const rng = makeRng(hashStr(S.id + "|" + S.title));
  const W = Number(S.dimensionsM.widthX);
  const H = Number(S.dimensionsM.heightY);
  const D = Number(S.dimensionsM.depthZ);
  const halfW = W * 0.5;

  // Bounded footprint & vertical envelopes so span stays strictly <= 1.25x declared dimensionsM
  const sidePad = clamp(W * 0.04, 0.10, 0.48);
  const swDepth = clamp(D * 0.15, 0.65, 2.35);
  const rearCorniceMax = clamp(D * 0.025, 0.08, 0.24);
  const massDepth = Math.min(D, Math.max(D * 0.78, D * 1.18 - rearCorniceMax - swDepth));
  const zBack = -massDepth * 0.5;
  const zFront = massDepth * 0.5;
  const zSwFront = zFront + swDepth;
  const curbH = 0.16;

  // Parse OSM floor count from architecturalBrief or infer from height
  const fm = /OSM\s+(\d+)F/.exec(S.architecturalBrief || "");
  const floors = clamp(fm ? parseInt(fm[1], 10) : Math.round(H / 3.4), 1, 8);
  const roofDeckOffset = clamp(H * 0.08, 0.52, 0.95);
  const roofDeckY = Math.max(H - roofDeckOffset, curbH + 2.8);
  const parapetH = clamp(H * 0.068, 0.44, 0.92);
  const parapetTopY = roofDeckY + parapetH;
  const maxRoofTopY = Math.min(roofDeckY + 2.8, H * 1.19);
  const usableH = roofDeckY - curbH;
  const groundH = floors === 1 ? usableH : clamp(usableH * (floors === 2 ? 0.52 : 1.0 / floors + 0.05), 3.05, 4.4);
  const upperFloorH = floors > 1 ? (usableH - groundH) / (floors - 1) : 0;

  // Style archetype from ID + neighborhood
  const styleSeed = hashStr(S.id + S.title) % 5;
  const isAvVallarta = /Av\.\s*Vallarta|Plaza\s*Galer/i.test(S.title || "");
  const style = isAvVallarta && styleSeed === 0 ? 3 : styleSeed;

  // Sanitized warm Zero-Blue OLED palette
  const pHex = Array.isArray(S.paletteHexes) ? S.paletteHexes : [];
  const wallHex = sanitizeWarmHex(pHex[0], "#B8A896");
  const accentHex = sanitizeWarmHex(pHex[1], "#C87D4B");
  const darkHex = sanitizeWarmHex(pHex[2], "#4E453E");
  const uiAccentHex = sanitizeWarmHex(S.uiAccentHex, "#FFB74D");

  const concreteC = hexToLinear(sanitizeWarmHex("#ADA396", "#ADA396"));
  const wallC = hexToLinear(wallHex);
  const trimC = shadeColor(hexToLinear(sanitizeWarmHex("#D8CEBF", "#D8CEBF")), 0.92 + rng() * 0.14);
  const darkTrimC = hexToLinear(darkHex);
  const accentC = hexToLinear(accentHex);
  const woodC = hexToLinear(sanitizeWarmHex(["#7C4B2A", "#6A3E24", "#8B5833"][Math.floor(rng() * 3)], "#7C4B2A"));
  const ironC = hexToLinear(sanitizeWarmHex("#332D28", "#332D28"));
  const glassC = hexToLinear(sanitizeWarmHex("#3B3129", "#3B3129"));
  const glowC = hexToLinear(sanitizeWarmHex("#FFB74D", "#FFB74D"));
  const foliageC = hexToLinear(sanitizeWarmHex(["#3A5F3B", "#2D6A4F", "#4B6B3B"][Math.floor(rng() * 3)], "#2D6A4F"));
  const terraC = hexToLinear(sanitizeWarmHex("#B85D38", "#B85D38"));

  const scene = new GltfSceneBuilder(S.id + "_Scene");
  const mConcrete = scene.addMaterial("Mat_Banqueta_Concrete", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mStucco = scene.addMaterial("Mat_Stucco_Primary", { roughnessFactor: 0.87, metallicFactor: 0.02 });
  const mTrim = scene.addMaterial("Mat_Trim_Cantera", { roughnessFactor: 0.82, metallicFactor: 0.03 });
  const mAccent = scene.addMaterial("Mat_Accent_Terracotta", { roughnessFactor: 0.78, metallicFactor: 0.04 });
  const mWood = scene.addMaterial("Mat_Wood_Parota", { roughnessFactor: 0.62, metallicFactor: 0.05 });
  const mIron = scene.addMaterial("Mat_Iron_Bronze", { roughnessFactor: 0.42, metallicFactor: 0.76 });
  const mGlass = scene.addMaterial("Mat_Glass_Warm", { roughnessFactor: 0.16, metallicFactor: 0.24 });
  const mEmissive = scene.addMaterial("Mat_Emissive_Amber", { roughnessFactor: 0.26, metallicFactor: 0.0, emissiveFactor: [0.82, 0.46, 0.12] });
  const mFoliage = scene.addMaterial("Mat_Foliage_Warm", { roughnessFactor: 0.79, metallicFactor: 0.02 });

  const makePools = (grp, prefix) => ({
    concrete: createPrimPool(grp, mConcrete, prefix + "_conc"),
    stucco: createPrimPool(grp, mStucco, prefix + "_stuc"),
    trim: createPrimPool(grp, mTrim, prefix + "_trim"),
    accent: createPrimPool(grp, mAccent, prefix + "_acc"),
    wood: createPrimPool(grp, mWood, prefix + "_wood"),
    iron: createPrimPool(grp, mIron, prefix + "_iron"),
    glass: createPrimPool(grp, mGlass, prefix + "_gls"),
    emissive: createPrimPool(grp, mEmissive, prefix + "_emi"),
    foliage: createPrimPool(grp, mFoliage, prefix + "_fol"),
  });

  const gCurb = scene.createMeshGroup("banqueta_curb");
  const gMass = scene.createMeshGroup("building_mass");
  const gWin = scene.createMeshGroup("facade_windows");
  const gEnt = scene.createMeshGroup("entrance_main");
  const gRoof = scene.createMeshGroup("azotea_roof");

  const pCurb = makePools(gCurb, "curb");
  const pMass = makePools(gMass, "mass");
  const pWin = makePools(gWin, "win");
  const pEnt = makePools(gEnt, "ent");
  const pRoof = makePools(gRoof, "roof");

  const aoOpts = { groundY: 0.0, aoStrength: 0.36 };

  // Street-aligned open entrance bounds on +Z
  const entW = clamp(W * 0.34, 1.65, Math.min(4.0, Math.max(1.65, W - 1.25)));
  const maxOffset = Math.max(0, (W - entW) * 0.5 - 0.75);
  const entCx = W > 10 && rng() > 0.55 ? (rng() > 0.5 ? 1 : -1) * Math.min(maxOffset, W * 0.08) : 0.0;
  const entX0 = entCx - entW * 0.5;
  const entX1 = entCx + entW * 0.5;
  const entH = clamp(groundH - 0.38, 2.35, 3.35);
  const entTopY = curbH + entH;
  const lobbyDepth = clamp(massDepth * 0.34, 1.35, 3.4);
  const zRecessBack = zFront - lobbyDepth;

  // 1) BANQUETA CURB (0.16m raised beveled sidewalk along +Z, minY = 0.0000)
  const swX0 = -halfW - sidePad;
  const swX1 = halfW + sidePad;
  addBeveledSidewalk(pCurb.concrete, swX0, swX1, zFront - 0.02, zSwFront, curbH, 0.075, 0.032, concreteC, aoOpts);

  // Sidewalk expansion joints & curb stone segments
  const swSpan = swX1 - swX0;
  const slabCount = clamp(Math.round(swSpan / 1.8), 3, 28);
  const slabStep = swSpan / slabCount;
  for (let i = 0; i < slabCount; i++) {
    const sx = swX0 + (i + 0.5) * slabStep;
    const tone = 0.94 + ((i % 2) * 0.05) + rng() * 0.03;
    sBox(pCurb.concrete, sx, curbH + 0.012, zFront + swDepth * 0.44, slabStep - 0.06, 0.024, Math.max(0.25, swDepth - 0.22), shadeColor(concreteC, tone), aoOpts);
    sBox(pCurb.trim, sx, curbH * 0.55, zSwFront - 0.09, slabStep - 0.04, curbH * 0.90, 0.16, shadeColor(trimC, 0.85 + (i % 3) * 0.04), aoOpts);
  }
  // Tactile warm terracotta strip leading cleanly to entrance_main
  const padZ = (zFront + zSwFront - 0.18) * 0.5;
  const padD = Math.max(0.32, zSwFront - zFront - 0.24);
  sBox(pCurb.accent, entCx, curbH + 0.024, padZ, Math.min(entW + 0.24, swSpan - 0.4), 0.028, padD, shadeColor(accentC, 0.94), aoOpts);

  // Flanking sidewalk bollards & terracotta planters (never blocking entrance)
  const freeLeftW = entX0 - swX0;
  const freeRightW = swX1 - entX1;
  if (freeLeftW > 1.25 && swDepth >= 0.82) {
    addPlanterWithAgave(pCurb, swX0 + 0.55, curbH, zSwFront - 0.46, Math.min(0.95, swDepth * 0.65), terraC, foliageC, darkTrimC, aoOpts);
    sCyl(pCurb.iron, entX0 - 0.36, curbH, zSwFront - 0.28, 0.062, 0.052, 0.72, 8, ironC, aoOpts);
    sSphere(pCurb.emissive, entX0 - 0.36, curbH + 0.75, zSwFront - 0.28, 0.052, 0.048, 0.052, 5, 8, glowC, { aoStrength: 0.05 });
  }
  if (freeRightW > 1.25 && swDepth >= 0.82) {
    addPlanterWithAgave(pCurb, swX1 - 0.55, curbH, zSwFront - 0.46, Math.min(0.95, swDepth * 0.65), terraC, foliageC, darkTrimC, aoOpts);
    sCyl(pCurb.iron, entX1 + 0.36, curbH, zSwFront - 0.28, 0.062, 0.052, 0.72, 8, ironC, aoOpts);
    sSphere(pCurb.emissive, entX1 + 0.36, curbH + 0.75, zSwFront - 0.28, 0.052, 0.048, 0.052, 5, 8, glowC, { aoStrength: 0.05 });
  }

  // 2) BUILDING MASS (foundation at Y=0.0, split ground floor keeping entrance_main alcove hollow)
  sBox(pMass.trim, 0, curbH * 0.5, (zBack + zFront) * 0.5, W, curbH, massDepth, darkTrimC, aoOpts);

  // Rear solid ground-floor core strictly behind zRecessBack
  const coreD = zRecessBack - zBack;
  sBox(pMass.stucco, 0, curbH + groundH * 0.5, (zBack + zRecessBack) * 0.5, W, groundH, coreD, wallC, aoOpts);
  // Left & right ground-floor piers flanking the open lobby alcove
  const leftW = entX0 - (-halfW);
  const rightW = halfW - entX1;
  if (leftW > 0.05) {
    sBox(pMass.stucco, -halfW + leftW * 0.5, curbH + groundH * 0.5, (zRecessBack + zFront) * 0.5, leftW, groundH, lobbyDepth, wallC, aoOpts);
    sBox(pMass.trim, -halfW + leftW * 0.5, curbH + 0.36, zFront + 0.025, leftW + 0.04, 0.72, 0.08, darkTrimC, aoOpts);
  }
  if (rightW > 0.05) {
    sBox(pMass.stucco, entX1 + rightW * 0.5, curbH + groundH * 0.5, (zRecessBack + zFront) * 0.5, rightW, groundH, lobbyDepth, wallC, aoOpts);
    sBox(pMass.trim, entX1 + rightW * 0.5, curbH + 0.36, zFront + 0.025, rightW + 0.04, 0.72, 0.08, darkTrimC, aoOpts);
  }
  // Ground-floor spandrel wall above the open lobby alcove
  const spandrelH = curbH + groundH - entTopY;
  if (spandrelH > 0.05) {
    sBox(pMass.stucco, entCx, entTopY + spandrelH * 0.5, (zRecessBack + zFront) * 0.5, entW, spandrelH, lobbyDepth, wallC, aoOpts);
  }
  // Ground-floor side & back base plinths
  sBox(pMass.trim, 0, curbH + 0.36, zBack - 0.02, W + 0.06, 0.72, 0.07, darkTrimC, aoOpts);
  sBox(pMass.trim, -halfW - 0.02, curbH + 0.36, (zBack + zFront) * 0.5, 0.07, 0.72, massDepth + 0.02, darkTrimC, aoOpts);
  sBox(pMass.trim, halfW + 0.02, curbH + 0.36, (zBack + zFront) * 0.5, 0.07, 0.72, massDepth + 0.02, darkTrimC, aoOpts);

  // Upper floor volumes + floor belt moldings
  const corniceProj = clamp(Math.min(W, D) * 0.022, 0.09, 0.22);
  const beltY0 = curbH + groundH;
  sBox(pMass.trim, 0, beltY0, (zBack + zFront) * 0.5, W + 0.16, 0.18, massDepth + 0.16, trimC, aoOpts);
  for (let f = 1; f < floors; f++) {
    const fy0 = beltY0 + (f - 1) * upperFloorH;
    const isTop = f === floors - 1;
    const tintF = f % 2 === 1 ? 1.0 : 0.96;
    const fCol = style === 1 && isTop ? shadeColor(accentC, 0.96) : shadeColor(wallC, tintF);
    sBox(pMass.stucco, 0, fy0 + upperFloorH * 0.5, (zBack + zFront) * 0.5, W, upperFloorH, massDepth, fCol, aoOpts);
    if (f < floors - 1) {
      sBox(pMass.trim, 0, fy0 + upperFloorH, (zBack + zFront) * 0.5, W + 0.14, 0.16, massDepth + 0.14, trimC, aoOpts);
    }
  }
  // Crown cornice wrapping the entire perimeter (clamped inside rearCorniceMax)
  sCorniceWrap(pMass.trim, 0, roofDeckY - 0.26, (zBack + zFront) * 0.5, W + 0.06, massDepth + 0.06, corniceProj, 0.26, shadeColor(trimC, 1.04), aoOpts);

  // Corner pilasters & intermediate vertical accents
  const pilasterX = [-halfW + 0.16, halfW - 0.16];
  const midPilN = clamp(Math.floor(W / 6.5) - 1, 0, 5);
  for (let i = 1; i <= midPilN; i++) {
    const px = -halfW + (W * i) / (midPilN + 1);
    if (px < entX0 - 0.55 || px > entX1 + 0.55) pilasterX.push(px);
  }
  for (const px of pilasterX) {
    sBox(pMass.trim, px, curbH + usableH * 0.5, zFront + 0.045, 0.34, usableH - 0.08, 0.09, shadeColor(trimC, 0.98), aoOpts);
    sBox(pMass.trim, px, roofDeckY - 0.42, zFront + 0.075, 0.44, 0.22, 0.14, shadeColor(trimC, 1.06), aoOpts);
  }
  // Rear corner pilasters
  for (const sgn of [-1, 1]) {
    sBox(pMass.trim, sgn * (halfW - 0.16), curbH + usableH * 0.5, zBack - 0.045, 0.32, usableH - 0.08, 0.08, shadeColor(trimC, 0.92), aoOpts);
  }

  // Style-specific facade accent massing (upper band / Barragan plane / Commercial fascia)
  if (style === 3) {
    sBox(pMass.accent, 0, beltY0 + 0.28, zFront + 0.12, W + 0.08, 0.44, 0.22, accentC, aoOpts);
  } else if (style === 1 && W >= 6.5) {
    sBox(pMass.accent, -halfW + 0.85, curbH + usableH * 0.55, zFront + 0.06, 1.25, usableH * 0.85, 0.12, shadeColor(accentC, 0.92), aoOpts);
  } else if (style === 4 && floors >= 2 && rightW > 1.8) {
    const scrX = entX1 + rightW * 0.5;
    const slatCount = clamp(Math.floor(rightW / 0.35), 3, 9);
    for (let i = 0; i < slatCount; i++) {
      const sx = entX1 + 0.35 + (i / Math.max(1, slatCount - 1)) * Math.max(0.1, rightW - 0.7);
      sBox(pMass.wood, sx, beltY0 + (usableH - groundH) * 0.5, zFront + 0.09, 0.08, Math.max(1.2, usableH - groundH - 0.35), 0.14, shadeColor(woodC, 0.94 + (i % 2) * 0.08), aoOpts);
    }
    void scrX;
  }

  // 3) ENTRANCE MAIN (open recessed vestibule alcove on +Z, interior walls/floor/ceiling, double parota door deep inside)
  const alcFloorY = curbH + 0.03;
  // Exterior threshold apron & interior lobby floor
  sBox(pEnt.trim, entCx, curbH + 0.018, zFront + 0.14, entW + 0.32, 0.036, 0.30, shadeColor(trimC, 1.05), aoOpts);
  sBox(pEnt.accent, entCx, curbH + 0.016, (zRecessBack + zFront) * 0.5, entW - 0.02, 0.032, lobbyDepth, shadeColor(accentC, 0.82), aoOpts);
  // Interior side wall liners (parota wainscoting + warm stucco upper)
  for (const sgn of [-1, 1]) {
    const wx = sgn < 0 ? entX0 + 0.03 : entX1 - 0.03;
    sBox(pEnt.wood, wx, alcFloorY + 0.55, (zRecessBack + zFront) * 0.5, 0.06, 1.1, lobbyDepth - 0.04, woodC, aoOpts);
    sBox(pEnt.trim, wx, alcFloorY + 1.1 + (entH - 1.14) * 0.5, (zRecessBack + zFront) * 0.5, 0.055, Math.max(0.4, entH - 1.14), lobbyDepth - 0.04, shadeColor(trimC, 0.95), aoOpts);
  }
  // Interior lobby ceiling soffit + warm recessed amber downlight
  sBox(pEnt.trim, entCx, entTopY - 0.03, (zRecessBack + zFront) * 0.5, entW - 0.02, 0.06, lobbyDepth, shadeColor(trimC, 0.86), aoOpts);
  sBox(pEnt.emissive, entCx, entTopY - 0.07, (zRecessBack + zFront) * 0.55, Math.min(0.75, entW * 0.35), 0.035, 0.28, glowC, { aoStrength: 0.05 });

  // Recessed double parota wood vestibule doors deep inside at zRecessBack + 0.12
  const doorZ = zRecessBack + 0.12;
  const doorW = Math.min(entW - 0.34, 2.2);
  const doorH = Math.min(entH - 0.62, 2.35);
  sBox(pEnt.trim, entCx, curbH + entH * 0.5, zRecessBack + 0.04, entW - 0.04, entH - 0.04, 0.08, shadeColor(trimC, 0.88), aoOpts);
  for (const sgn of [-1, 1]) {
    const lx = entCx + sgn * (doorW * 0.25 + 0.01);
    const lw = doorW * 0.48;
    sBox(pEnt.wood, lx, alcFloorY + doorH * 0.5, doorZ, lw, doorH, 0.075, shadeColor(woodC, sgn < 0 ? 0.94 : 1.02), aoOpts);
    // Raised wood coffers
    for (const pyF of [0.28, 0.70]) {
      sBox(pEnt.wood, lx, alcFloorY + doorH * pyF, doorZ + 0.046, lw * 0.68, doorH * 0.26, 0.032, shadeColor(woodC, 1.12), aoOpts);
    }
    // Bronze pull handle
    sCyl(pEnt.iron, entCx + sgn * 0.11, alcFloorY + 0.92, doorZ + 0.08, 0.018, 0.018, 0.38, 6, ironC, aoOpts);
  }
  // Frosted amber sidelights & inner transom glass above door
  if (entW - doorW > 0.55) {
    for (const sgn of [-1, 1]) {
      const sw = (entW - doorW) * 0.36;
      sBox(pEnt.emissive, entCx + sgn * (doorW * 0.5 + sw * 0.5 + 0.04), alcFloorY + doorH * 0.5, doorZ - 0.01, sw, doorH - 0.16, 0.04, shadeColor(glowC, 0.78), { aoStrength: 0.08 });
    }
  }
  const innerTrH = Math.max(0.28, entH - doorH - 0.12);
  sBox(pEnt.emissive, entCx, alcFloorY + doorH + innerTrH * 0.5 + 0.02, doorZ - 0.01, doorW, innerTrH, 0.035, shadeColor(glowC, 0.85), { aoStrength: 0.06 });

  // Exterior entrance portal surround (cantera jambs, transom grille, arch/canopy, twin sconces)
  for (const sgn of [-1, 1]) {
    const px = entCx + sgn * (entW * 0.5 + 0.15);
    sBox(pEnt.trim, px, curbH + entH * 0.5, zFront + 0.11, 0.30, entH, 0.24, trimC, aoOpts);
    sBox(pEnt.trim, px, curbH + 0.24, zFront + 0.14, 0.38, 0.48, 0.30, darkTrimC, aoOpts);
    sBox(pEnt.trim, px, entTopY - 0.10, zFront + 0.15, 0.40, 0.22, 0.32, shadeColor(trimC, 1.08), aoOpts);
    // Brass sconce lantern
    const lx = entCx + sgn * (entW * 0.5 + 0.34);
    const ly = curbH + Math.min(2.25, entH * 0.76);
    if (Math.abs(lx) < halfW - 0.15) {
      sBox(pEnt.iron, lx, ly, zFront + 0.12, 0.07, 0.22, 0.22, ironC, aoOpts);
      sSphere(pEnt.emissive, lx, ly + 0.05, zFront + 0.21, 0.085, 0.10, 0.085, 5, 8, glowC, { aoStrength: 0.05 });
    }
  }
  // Open wrought-iron transom grille across top throat of alcove (doorway stays wide open below)
  const trBars = clamp(Math.floor(entW / 0.24), 5, 14);
  const trH = 0.38;
  sBox(pEnt.iron, entCx, entTopY - trH, zFront + 0.06, entW - 0.04, 0.04, 0.06, ironC, aoOpts);
  for (let i = 0; i < trBars; i++) {
    const bx = entCx - (entW - 0.24) * 0.5 + (i / (trBars - 1)) * (entW - 0.24);
    sBox(pEnt.iron, bx, entTopY - trH * 0.5, zFront + 0.06, 0.025, trH - 0.02, 0.032, ironC, aoOpts);
  }
  // Portal crown: arch for Colonial/Neoclasico, canopy marquesina for Modernista/Comercial/Contemp
  if (style === 0 || style === 2) {
    sArch(pEnt.trim, entCx, entTopY - 0.04, zFront + 0.16, entW + 0.64, Math.min(0.85, Math.max(0.62, spandrelH + 0.45)), 0.30, 0.26, 12, shadeColor(trimC, 1.05), { ...aoOpts, keystone: true, spandrel: false });
  } else {
    const canD = Math.min(0.95, swDepth * 0.68);
    sBox(pEnt.accent, entCx, entTopY + 0.12, zFront + canD * 0.5, entW + 0.72, 0.18, canD, darkTrimC, aoOpts);
    sBox(pEnt.wood, entCx, entTopY + 0.02, zFront + canD * 0.48, entW + 0.58, 0.045, canD - 0.10, woodC, aoOpts);
    for (let i = 0; i < 3; i++) {
      const fx = entCx + (i - 1) * (entW * 0.32);
      sBox(pEnt.emissive, fx, entTopY + 0.005, zFront + canD * 0.5, 0.16, 0.024, 0.16, glowC, { aoStrength: 0.05 });
    }
  }

  // 4) FACADE WINDOWS (multi-story front, rear, side bays)
  const frontBayCandidates = [];
  const calcBays = (span, minW = 1.6) => clamp(Math.floor(span / 2.9), 1, Math.min(10, Math.max(1, Math.floor(span / minW))));
  // Ground-floor flanking bays strictly clear of entrance_main
  if (leftW >= 1.55) {
    const nL = Math.min(3, Math.max(1, Math.floor(leftW / 2.6)));
    for (let i = 0; i < nL; i++) {
      const ux = -halfW + (leftW * (i + 0.5)) / nL;
      const ww = clamp((leftW / nL) * 0.62, 0.85, style === 3 ? 2.4 : 1.5);
      addWindowAssembly(pWin, {
        axis: "z", sign: 1, posU: ux, cy: curbH + (style === 3 ? groundH * 0.48 : groundH * 0.54),
        wallCoord: zFront, w: ww, h: style === 3 ? groundH * 0.66 : groundH * 0.52,
        trimC, darkTrimC, glassC, glowC, ironC, woodC,
        lit: rng() < 0.42, hasBalcony: false, balconyDepth: 0, hasShutters: style === 0 && ww <= 1.35, style, aoOpts,
      });
    }
  }
  if (rightW >= 1.55) {
    const nR = Math.min(3, Math.max(1, Math.floor(rightW / 2.6)));
    for (let i = 0; i < nR; i++) {
      const ux = entX1 + (rightW * (i + 0.5)) / nR;
      const ww = clamp((rightW / nR) * 0.62, 0.85, style === 3 ? 2.4 : 1.5);
      addWindowAssembly(pWin, {
        axis: "z", sign: 1, posU: ux, cy: curbH + (style === 3 ? groundH * 0.48 : groundH * 0.54),
        wallCoord: zFront, w: ww, h: style === 3 ? groundH * 0.66 : groundH * 0.52,
        trimC, darkTrimC, glassC, glowC, ironC, woodC,
        lit: rng() < 0.42, hasBalcony: false, balconyDepth: 0, hasShutters: style === 0 && ww <= 1.35, style, aoOpts,
      });
    }
  }
  // Upper-story front windows
  const triHiEarly = Math.min(S.targetTris.max - 1200, S.targetTris.min + 4500);
  const frontN = floors >= 5 ? clamp(Math.round(W / 3.4), 1, 5) : clamp(Math.round(W / 3.0), 1, 8);
  for (let i = 0; i < frontN; i++) frontBayCandidates.push(-halfW + (W * (i + 0.5)) / frontN);
  const backN = floors >= 5 ? clamp(Math.floor(W / 4.4), 1, 4) : calcBays(W, 2.4);
  const sideN = floors >= 5 ? clamp(Math.floor(massDepth / 4.4), 1, 3) : Math.min(6, calcBays(massDepth, 2.6));
  const balDepthMax = Math.min(0.68, swDepth * 0.55);

  for (let f = 1; f < floors; f++) {
    const fy0 = beltY0 + (f - 1) * upperFloorH;
    const wh = clamp(upperFloorH * 0.62, 1.35, 2.15);
    const wy = fy0 + upperFloorH * 0.52;
    const ww = clamp((W / frontN) * 0.48, 0.9, 1.65);
    for (let i = 0; i < frontBayCandidates.length; i++) {
      const hasBal = (style === 0 || style === 2 || style === 4) && balDepthMax >= 0.28 && ((i + f) % 2 === 0 || frontN <= 3) && (floors < 5 || f <= 4);
      addWindowAssembly(pWin, {
        axis: "z", sign: 1, posU: frontBayCandidates[i], cy: wy,
        wallCoord: zFront, w: ww, h: hasBal ? Math.min(wh + 0.28, upperFloorH - 0.55) : wh,
        trimC, darkTrimC, glassC, glowC, ironC, woodC,
        lit: rng() < 0.36, hasBalcony: hasBal, balconyDepth: balDepthMax, hasShutters: !hasBal && rng() < 0.35 && floors < 5, style, aoOpts,
      });
    }
    // Back windows (-Z)
    if (countAllTris(scene) < triHiEarly - 2200) {
      const bww = clamp((W / backN) * 0.42, 0.85, 1.5);
      for (let i = 0; i < backN; i++) {
        if (countAllTris(scene) >= triHiEarly - 1600) break;
        const bx = -halfW + (W * (i + 0.5)) / backN;
        addWindowAssembly(pWin, {
          axis: "z", sign: -1, posU: bx, cy: wy,
          wallCoord: zBack, w: bww, h: wh * 0.9,
          trimC, darkTrimC, glassC, glowC, ironC, woodC,
          lit: rng() < 0.25, hasBalcony: false, balconyDepth: 0, hasShutters: false, style, aoOpts,
        });
      }
    }
    // Side windows (+X / -X) when deep enough
    if (massDepth >= 6.0 && countAllTris(scene) < triHiEarly - 2200) {
      const sww = clamp((massDepth / sideN) * 0.38, 0.85, 1.45);
      for (let i = 0; i < sideN; i++) {
        if (countAllTris(scene) >= triHiEarly - 1600) break;
        const bz = zBack + (massDepth * (i + 0.5)) / sideN;
        for (const sgn of [-1, 1]) {
          addWindowAssembly(pWin, {
            axis: "x", sign: sgn, posU: bz, cy: wy,
            wallCoord: sgn * halfW, w: sww, h: wh * 0.88,
            trimC, darkTrimC, glassC, glowC, ironC, woodC,
            lit: rng() < 0.22, hasBalcony: false, balconyDepth: 0, hasShutters: false, style, aoOpts,
          });
        }
      }
    }
  }

  // 5) AZOTEA ROOF (deck, parapet, stone coping, tinaco, stair bulkhead, pergola, optional HVAC)
  sBox(pRoof.concrete, 0, roofDeckY - 0.10, (zBack + zFront) * 0.5, W, 0.22, massDepth, shadeColor(concreteC, 0.88), aoOpts);
  const pT = clamp(Math.min(W, massDepth) * 0.045, 0.20, 0.34);
  const zMid = (zBack + zFront) * 0.5;
  // 4-sided parapet walls + coping caps
  sBox(pRoof.stucco, 0, roofDeckY + parapetH * 0.5, zFront - pT * 0.5, W, parapetH, pT, shadeColor(wallC, 0.96), aoOpts);
  sBox(pRoof.stucco, 0, roofDeckY + parapetH * 0.5, zBack + pT * 0.5, W, parapetH, pT, shadeColor(wallC, 0.90), aoOpts);
  sBox(pRoof.stucco, -halfW + pT * 0.5, roofDeckY + parapetH * 0.5, zMid, pT, parapetH, massDepth - pT * 2, shadeColor(wallC, 0.92), aoOpts);
  sBox(pRoof.stucco, halfW - pT * 0.5, roofDeckY + parapetH * 0.5, zMid, pT, parapetH, massDepth - pT * 2, shadeColor(wallC, 0.92), aoOpts);
  sBox(pRoof.trim, 0, parapetTopY + 0.045, zFront - pT * 0.5, W + 0.12, 0.09, pT + 0.12, trimC, aoOpts);
  sBox(pRoof.trim, 0, parapetTopY + 0.045, zBack + pT * 0.5, W + 0.12, 0.09, pT + 0.12, trimC, aoOpts);
  sBox(pRoof.trim, -halfW + pT * 0.5, parapetTopY + 0.045, zMid, pT + 0.12, 0.09, massDepth + 0.10, trimC, aoOpts);
  sBox(pRoof.trim, halfW - pT * 0.5, parapetTopY + 0.045, zMid, pT + 0.12, 0.09, massDepth + 0.10, trimC, aoOpts);

  // Decorative front parapet crest on Art Deco / Colonial styles
  if (style === 0 || style === 2) {
    const crestW = Math.min(W * 0.42, 4.6);
    const crestH = Math.min(0.45, maxRoofTopY - parapetTopY - 0.12);
    if (crestH > 0.14) {
      sBox(pRoof.accent, entCx, parapetTopY + crestH * 0.5, zFront - pT * 0.5, crestW, crestH, pT + 0.06, accentC, aoOpts);
      sBox(pRoof.trim, entCx, parapetTopY + crestH + 0.04, zFront - pT * 0.5, crestW + 0.22, 0.08, pT + 0.16, trimC, aoOpts);
    }
  }

  // Rooftop stair bulkhead / service room (rear-left corner)
  const roofMaxAdd = Math.max(0.95, maxRoofTopY - roofDeckY);
  const bhH = Math.min(roofMaxAdd - 0.18, 2.15);
  const bhW = clamp(W * 0.28, 1.5, 4.2);
  const bhD = clamp(massDepth * 0.28, 1.5, 3.8);
  const bhX = -halfW + pT + bhW * 0.5 + 0.25;
  const bhZ = zBack + pT + bhD * 0.5 + 0.25;
  if (bhW + pT * 2 + 0.4 < W && bhD + pT * 2 + 0.4 < massDepth) {
    sBox(pRoof.stucco, bhX, roofDeckY + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(wallC, 0.90), aoOpts);
    sBox(pRoof.trim, bhX, roofDeckY + bhH + 0.06, bhZ, bhW + 0.24, 0.12, bhD + 0.24, trimC, aoOpts);
    sBox(pRoof.wood, bhX, roofDeckY + Math.min(0.92, bhH * 0.46), bhZ + bhD * 0.5 + 0.03, Math.min(0.88, bhW * 0.48), Math.min(1.65, bhH - 0.25), 0.06, woodC, aoOpts);
  }

  // Classic warm-charcoal/bronze Guadalajara Tinaco water tank (rear-right, NEVER blue!)
  const tinX = Math.max(0.4, halfW - pT - 0.95);
  const tinZ = Math.min(zMid, zBack + pT + 1.05);
  const standH = Math.min(0.42, roofMaxAdd * 0.26);
  const tinH = Math.min(0.92, roofMaxAdd - standH - 0.18);
  const tinR = clamp(Math.min(W, massDepth) * 0.09, 0.38, 0.56);
  if (tinH > 0.32) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        sBox(pRoof.iron, tinX + sx * tinR * 0.65, roofDeckY + standH * 0.5, tinZ + sz * tinR * 0.65, 0.07, standH, 0.07, ironC, aoOpts);
      }
    }
    sBox(pRoof.iron, tinX, roofDeckY + standH, tinZ, tinR * 1.65, 0.07, tinR * 1.65, ironC, aoOpts);
    sCyl(pRoof.iron, tinX, roofDeckY + standH + 0.03, tinZ, tinR, tinR * 0.96, tinH * 0.78, 12, shadeColor(darkTrimC, 0.72), aoOpts);
    sCyl(pRoof.iron, tinX, roofDeckY + standH + 0.03 + tinH * 0.78, tinZ, tinR * 0.96, tinR * 0.42, tinH * 0.22, 12, shadeColor(darkTrimC, 0.68), aoOpts);
    sCyl(pRoof.accent, tinX, roofDeckY + standH + tinH + 0.01, tinZ, tinR * 0.36, tinR * 0.36, 0.09, 10, terraC, aoOpts);
  }

  // Parota wood terrace pergola on front/right half of azotea
  const pgW = clamp(W * 0.52, 1.8, Math.min(7.5, W - pT * 2 - 0.5));
  const pgD = clamp(massDepth * 0.42, 1.6, Math.min(5.2, massDepth - pT * 2 - 0.5));
  const pgH = Math.min(roofMaxAdd - 0.14, 1.95);
  const pgX = Math.min(halfW - pT - pgW * 0.5 - 0.2, Math.max(-halfW + pT + pgW * 0.5 + 0.2, W * 0.12));
  const pgZ = Math.min(zFront - pT - pgD * 0.5 - 0.22, zMid + pgD * 0.22);
  if (pgH > 0.75 && pgW >= 1.6 && pgD >= 1.4) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        sBox(pRoof.wood, pgX + sx * (pgW * 0.5 - 0.09), roofDeckY + pgH * 0.5, pgZ + sz * (pgD * 0.5 - 0.09), 0.12, pgH, 0.12, woodC, aoOpts);
      }
    }
    for (const sz of [-1, 1]) {
      sBox(pRoof.wood, pgX, roofDeckY + pgH - 0.07, pgZ + sz * (pgD * 0.5 - 0.09), pgW + 0.16, 0.14, 0.12, shadeColor(woodC, 0.90), aoOpts);
    }
    const rafterN = clamp(Math.round(pgW / 0.45), 5, 16);
    for (let i = 0; i < rafterN; i++) {
      const rx = pgX - pgW * 0.5 + (i / (rafterN - 1)) * pgW;
      sBox(pRoof.wood, rx, roofDeckY + pgH + 0.06, pgZ, 0.065, 0.09, pgD + 0.22, shadeColor(woodC, 1.06 - (i % 2) * 0.08), aoOpts);
    }
  }

  // Rooftop HVAC unit / warm-bronze solar collector bank
  const hvacX = pgX - pgW * 0.25;
  const hvacZ = zBack + pT + 0.75;
  if (hvacZ < pgZ - pgD * 0.5 - 0.35 && W >= 7.0) {
    sBox(pRoof.trim, hvacX, roofDeckY + 0.36, hvacZ, 1.15, 0.72, 0.76, shadeColor(concreteC, 0.80), aoOpts);
    sCyl(pRoof.iron, hvacX, roofDeckY + 0.72, hvacZ, 0.26, 0.26, 0.08, 10, ironC, aoOpts);
  }

  // 6) ADAPTIVE TRIANGLE BUDGET (target [targetTris.min + 400, min(targetTris.max - 1200, targetTris.min + 4500)])
  const triLo = S.targetTris.min + 400;
  const triHi = Math.min(S.targetTris.max - 1200, S.targetTris.min + 4500);
  const triGoal = Math.min(triHi - 400, triLo + 650);
  let curTris = countAllTris(scene);

  // Layer A: Roof terracotta barrel-tile ridge slats along all 4 parapets (azotea_roof)
  if (curTris < triGoal) {
    const innerW = Math.max(1.2, W - pT * 2 - 0.4);
    const tileCols = clamp(Math.floor(innerW / 0.28), 6, 48);
    const tileY = parapetTopY + 0.055;
    for (let i = 0; i < tileCols && curTris + 24 <= triHi - 120; i++) {
      const tx = -innerW * 0.5 + (i / Math.max(1, tileCols - 1)) * innerW;
      const tCol = shadeColor(terraC, 0.88 + (i % 3) * 0.08);
      curTris += sBox(pRoof.accent, tx, tileY, zFront - pT * 0.5, 0.14, 0.065, pT + 0.22, tCol, aoOpts);
      curTris += sBox(pRoof.accent, tx, tileY, zBack + pT * 0.5, 0.14, 0.065, pT + 0.22, tCol, aoOpts);
    }
    const innerD = Math.max(1.2, massDepth - pT * 2 - 0.4);
    const tileRows = clamp(Math.floor(innerD / 0.30), 6, 40);
    for (let i = 0; i < tileRows && curTris + 24 <= triHi - 120; i++) {
      const tz = zBack + pT + 0.2 + (i / Math.max(1, tileRows - 1)) * innerD;
      const tCol = shadeColor(terraC, 0.86 + (i % 3) * 0.08);
      curTris += sBox(pRoof.accent, -halfW + pT * 0.5, tileY, tz, pT + 0.20, 0.065, 0.14, tCol, aoOpts);
      curTris += sBox(pRoof.accent, halfW - pT * 0.5, tileY, tz, pT + 0.20, 0.065, 0.14, tCol, aoOpts);
    }
  }

  // Layer B: Roofline cornice corbel dentils around front, rear, and sides (building_mass)
  if (curTris < triGoal) {
    const dentN = clamp(Math.floor(W / 0.36), 8, 56);
    const dentY = roofDeckY - 0.33;
    for (let i = 0; i < dentN && curTris + 24 <= triHi - 120; i++) {
      const dx = -halfW + 0.24 + (i / Math.max(1, dentN - 1)) * Math.max(0.2, W - 0.48);
      curTris += sBox(pMass.trim, dx, dentY, zFront + 0.09, 0.11, 0.15, 0.14, shadeColor(trimC, 1.04), aoOpts);
      curTris += sBox(pMass.trim, dx, dentY, zBack - 0.07, 0.11, 0.15, 0.11, shadeColor(trimC, 0.94), aoOpts);
    }
    const sideDentN = clamp(Math.floor(massDepth / 0.40), 6, 42);
    for (let i = 0; i < sideDentN && curTris + 24 <= triHi - 120; i++) {
      const dz = zBack + 0.24 + (i / Math.max(1, sideDentN - 1)) * Math.max(0.2, massDepth - 0.48);
      curTris += sBox(pMass.trim, -halfW - 0.07, dentY, dz, 0.11, 0.15, 0.11, shadeColor(trimC, 0.95), aoOpts);
      curTris += sBox(pMass.trim, halfW + 0.07, dentY, dz, 0.11, 0.15, 0.11, shadeColor(trimC, 0.95), aoOpts);
    }
  }

  // Layer C: Side facade parota wood celosia louver fins (building_mass)
  if (curTris < triGoal && massDepth >= 4.2) {
    const finSpanZ = Math.max(2.0, massDepth - 1.0);
    const maxFins = clamp(Math.floor((triGoal - curTris) / 24), 4, 96);
    const finRows = Math.max(1, Math.min(floors, 3));
    const finsPerRow = clamp(Math.floor(maxFins / finRows), 4, 34);
    for (let r = 0; r < finRows && curTris < triGoal; r++) {
      const yBase = curbH + (r === 0 ? groundH * 0.55 : beltY0 + (r - 0.5) * upperFloorH);
      const finH = r === 0 ? 1.05 : Math.min(1.35, upperFloorH * 0.48);
      for (let i = 0; i < finsPerRow && curTris + 24 <= triHi - 120; i++) {
        const fz = zBack + 0.5 + (i / Math.max(1, finsPerRow - 1)) * finSpanZ;
        curTris += sBox(pMass.wood, -halfW - 0.045, yBase, fz, 0.07, finH, 0.045, shadeColor(woodC, 0.90 + (i % 3) * 0.07), aoOpts);
        curTris += sBox(pMass.wood, halfW + 0.045, yBase, fz, 0.07, finH, 0.045, shadeColor(woodC, 0.90 + (i % 3) * 0.07), aoOpts);
      }
    }
  }

  // Layer D: Exact-fit pergola cross-laths & flush azotea terracotta paver tiles (azotea_roof)
  if (curTris < triGoal && pgH > 0.75 && pgW >= 1.6 && pgD >= 1.4) {
    const lathN = clamp(Math.floor((triGoal - curTris) / 12), 4, 18);
    const rows = Math.min(lathN, clamp(Math.floor(pgD / 0.24), 4, 18));
    for (let i = 0; i < rows && curTris + 12 <= triHi - 60; i++) {
      const lz = pgZ - pgD * 0.48 + (i / Math.max(1, rows - 1)) * pgD * 0.96;
      curTris += sBox(pRoof.wood, pgX, roofDeckY + pgH + 0.11, lz, pgW + 0.18, 0.036, 0.052, shadeColor(woodC, 1.04 - (i % 2) * 0.08), aoOpts);
    }
  }
  if (curTris < triLo + 260) {
    const padX0 = -halfW + pT + 0.30;
    const padX1 = halfW - pT - 0.30;
    const padZ0 = zBack + pT + 0.30;
    const padZ1 = zFront - pT - 0.30;
    const usableW = Math.max(1.2, padX1 - padX0);
    const usableD = Math.max(1.2, padZ1 - padZ0);
    const targetBoxes = Math.ceil((triLo + 420 - curTris) / 12);
    const cols = Math.max(8, Math.min(42, Math.ceil(Math.sqrt(targetBoxes * (usableW / usableD)))));
    const rowsMax = 44;
    const stepX = usableW / cols;
    const stepZ = usableD / rowsMax;
    for (let row = 0; row < rowsMax && curTris < triLo + 420 && curTris + 12 <= triHi - 60; row++) {
      const rz = padZ0 + (row + 0.5) * stepZ;
      for (let c = 0; c < cols && curTris < triLo + 420 && curTris + 12 <= triHi - 60; c++) {
        const rx = padX0 + (c + 0.5) * stepX;
        if (Math.abs(rx - bhX) < bhW * 0.55 && Math.abs(rz - bhZ) < bhD * 0.55) continue;
        if (Math.hypot(rx - tinX, rz - tinZ) < tinR + 0.35) continue;
        const hTile = 0.028 + ((c + row) % 2) * 0.008;
        const sx = Math.max(0.06, Math.min(0.32, stepX * 0.80));
        const sz = Math.max(0.06, Math.min(0.28, stepZ * 0.80));
        const col = (c + row) % 3 === 0 ? shadeColor(terraC, 0.90 + rng() * 0.14) : shadeColor(concreteC, 0.84 + rng() * 0.12);
        curTris += sBox(pRoof.accent, rx, roofDeckY + hTile * 0.5, rz, sx, hTile, sz, col, aoOpts);
      }
    }
  }

  // Layer E: Fine iron balustrade spindles along front parapet cap if still below triLo
  if (curTris < triLo) {
    const need = Math.ceil((triLo + 200 - curTris) / 12);
    const stepX = Math.max(0.04, (W - 0.6) / Math.max(12, need));
    for (let x = -halfW + 0.3; x <= halfW - 0.3 && curTris < triLo + 180 && curTris + 12 <= triHi - 24; x += stepX) {
      curTris += sBox(pRoof.iron, x, parapetTopY + 0.16, zFront - pT * 0.5, 0.024, 0.16, 0.024, ironC, aoOpts);
    }
  }

  // Register exact 5 required glTF nodes matching SHARD.requiredParts
  scene.addNode({ name: "banqueta_curb", mesh: gCurb.index, isRoot: true });
  scene.addNode({ name: "building_mass", mesh: gMass.index, isRoot: true });
  scene.addNode({ name: "facade_windows", mesh: gWin.index, isRoot: true });
  scene.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
  scene.addNode({ name: "azotea_roof", mesh: gRoof.index, isRoot: true });

  const glbPath = path.join(__dirname, S.glbFile);
  const stats = scene.writeGlb(glbPath);

  const manifest = {
    id: S.id,
    wave: S.wave,
    title: S.title,
    category: S.category,
    version: "1.0.0",
    license: "MIT",
    authorAlias: "agyr",
    glbFile: S.glbFile,
    builderScript: "build_" + S.id + ".mjs",
    lat: S.lat,
    lon: S.lon,
    catedralOffsetM: S.catedralOffsetM,
    yawDeg: S.yawDeg,
    streetFrontAzimuthDeg: S.streetFrontAzimuthDeg,
    dimensionsM: S.dimensionsM,
    uiAccentHex,
    parts: S.requiredParts,
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { glbPath, manifestPath, stats, manifest, entCx, entX0, entX1, entTopY, zFront, zRecessBack, lobbyDepth, curbH };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log(`[BUILT] ${SHARD.id} | ${res.stats.triangles} tris | ${res.stats.kb} KB | minY=${res.stats.bboxMin[1]}m | maxY=${res.stats.bboxMax[1]}m`);
}
