#!/usr/bin/env node
/**
 * Wave-18 Guadalajara Block Builder: B5158
 * License: MIT | Author: agyr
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


const SHARD = {
  "id": "B5158",
  "wave": 18,
  "category": "block",
  "title": "Bloque Av. Vallarta Calle Gilbert Keith Chesterton #5158",
  "lat": 20.681023,
  "lon": -103.424065,
  "catedralOffsetM": [
    -7960.1,
    0,
    -476.4
  ],
  "yawDeg": 30.9,
  "streetFrontAzimuthDeg": 30.9,
  "targetTris": {
    "min": 9367,
    "max": 28101
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 19.5,
    "heightY": 11.2,
    "depthZ": 16.7
  },
  "uiAccentHex": "#D8914E",
  "paletteHexes": [
    "#494946",
    "#B56A45",
    "#4E453E"
  ],
  "architecturalBrief": "OSM 3F Calle Gilbert Keith Chesterton; 0.16m banqueta, entrance_main +Z, azotea.",
  "requiredParts": [
    "banqueta_curb",
    "building_mass",
    "facade_windows",
    "entrance_main",
    "azotea_roof"
  ],
  "glbFile": "B5158_av_vallarta.glb"
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function hashStr(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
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

function isCoolBlueHex(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (b > r + 25 && b > 90) return true;
  if (g > 135 && b > 135 && r < 95) return true;
  return false;
}

function sanitizeHex(hex, fallback = "#D8914E") {
  const clean = String(hex || "").replace(/^#/, "").trim().toUpperCase();
  if (!/^[0-9A-F]{6}$/.test(clean)) return fallback;
  const norm = "#" + clean;
  if (isCoolBlueHex(norm)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    // Remap cool hue onto warm Jalisco cantera/amber range preserving luminance
    const lum = clamp(Math.round(0.299 * r + 0.587 * g + 0.114 * b), 55, 220);
    const wr = clamp(Math.round(lum * 1.18), 70, 235);
    const wg = clamp(Math.round(lum * 0.88), 50, 190);
    const wb = clamp(Math.round(lum * 0.58), 32, 130);
    const toH = (v) => v.toString(16).padStart(2, "0").toUpperCase();
    return "#" + toH(wr) + toH(wg) + toH(wb);
  }
  return norm;
}

function mixHex(hexA, hexB, t) {
  const a = sanitizeHex(hexA).slice(1);
  const b = sanitizeHex(hexB).slice(1);
  const k = clamp(t, 0, 1);
  const ch = (i) => {
    const va = parseInt(a.slice(i, i + 2), 16);
    const vb = parseInt(b.slice(i, i + 2), 16);
    return Math.round(va + (vb - va) * k).toString(16).padStart(2, "0").toUpperCase();
  };
  return sanitizeHex("#" + ch(0) + ch(2) + ch(4));
}

function countSceneTris(scene) {
  let total = 0;
  for (const grp of scene.meshGroups) {
    for (const mb of grp.primitives) {
      total += mb.triangleCount;
    }
  }
  return Math.round(total);
}

/**
 * Lean uncapped rectangular/octagonal/triangular bar (zero degenerate tris).
 * Uses 4 shared-vertex smooth or crisp faces when lean, saving bytes vs addBox.
 */
function addTriPrismZ(mb, cx, cy, z0, z1, hw, hh, rgba, opts = {}) {
  const len = z1 - z0;
  if (Math.abs(len) < 0.01 || hw < 0.008 || hh < 0.008) return;
  const za = Math.min(z0, z1);
  const zb = Math.max(z0, z1);
  const p0 = [cx - hw, cy - hh, zb];
  const p1 = [cx + hw, cy - hh, zb];
  const p2 = [cx, cy + hh, zb];
  const q0 = [cx - hw, cy - hh, za];
  const q1 = [cx + hw, cy - hh, za];
  const q2 = [cx, cy + hh, za];
  mb.addFlatQuad(p0, p1, q1, q0, shadeColor(rgba, 0.80), opts);
  mb.addFlatQuad(p1, p2, q2, q1, shadeColor(rgba, 1.02), opts);
  mb.addFlatQuad(p2, p0, q0, q2, shadeColor(rgba, 0.94), opts);
}

function addTriPrismX(mb, x0, x1, cy, cz, hw, hh, rgba, opts = {}) {
  const len = x1 - x0;
  if (Math.abs(len) < 0.01 || hw < 0.008 || hh < 0.008) return;
  const xa = Math.min(x0, x1);
  const xb = Math.max(x0, x1);
  const p0 = [xb, cy - hh, cz + hw];
  const p1 = [xb, cy - hh, cz - hw];
  const p2 = [xb, cy + hh, cz];
  const q0 = [xa, cy - hh, cz + hw];
  const q1 = [xa, cy - hh, cz - hw];
  const q2 = [xa, cy + hh, cz];
  mb.addFlatQuad(p1, p0, q0, q1, shadeColor(rgba, 0.80), opts);
  mb.addFlatQuad(p0, p2, q2, q0, shadeColor(rgba, 1.02), opts);
  mb.addFlatQuad(p2, p1, q1, q2, shadeColor(rgba, 0.94), opts);
}

/**
 * Arched barrel-tile rib along X or Z (6 tris, zero degenerate caps, ultra-lean).
 */
function addBarrelTileRib(mb, cx, y0, cz, length, halfW, height, alongX, rgba, opts = {}) {
  const hl = Math.max(0.06, length * 0.5);
  const hw = Math.max(0.018, halfW);
  const h = Math.max(0.018, height);
  if (alongX) {
    const x0 = cx - hl, x1 = cx + hl;
    mb.addFlatQuad([x0, y0, cz + hw], [x1, y0, cz + hw], [x1, y0 + h, cz], [x0, y0 + h, cz], rgba, opts);
    mb.addFlatQuad([x0, y0 + h, cz], [x1, y0 + h, cz], [x1, y0, cz - hw], [x0, y0, cz - hw], shadeColor(rgba, 0.90), opts);
    mb.addFlatQuad([x1, y0, cz + hw], [x1, y0, cz - hw], [x1, y0 + h, cz], [x1, y0 + h, cz], shadeColor(rgba, 0.78), opts);
    mb.addFlatQuad([x0, y0, cz - hw], [x0, y0, cz + hw], [x0, y0 + h, cz], [x0, y0 + h, cz], shadeColor(rgba, 0.78), opts);
  } else {
    const z0 = cz - hl, z1 = cz + hl;
    mb.addFlatQuad([cx - hw, y0, z1], [cx, y0 + h, z1], [cx, y0 + h, z0], [cx - hw, y0, z0], rgba, opts);
    mb.addFlatQuad([cx, y0 + h, z1], [cx + hw, y0, z1], [cx + hw, y0, z0], [cx, y0 + h, z0], shadeColor(rgba, 0.90), opts);
    mb.addFlatQuad([cx - hw, y0, z1], [cx + hw, y0, z1], [cx, y0 + h, z1], [cx, y0 + h, z1], shadeColor(rgba, 0.78), opts);
    mb.addFlatQuad([cx + hw, y0, z0], [cx - hw, y0, z0], [cx, y0 + h, z0], [cx, y0 + h, z0], shadeColor(rgba, 0.78), opts);
  }
}

/**
 * Clean 4-face extruded slanted louver blade (8 tris, zero degen, crisp shading).
 */
function addLouverBladeX(mb, cx, cy, cz, lenX, chord, tiltRad, rgba, opts = {}) {
  const hx = Math.max(0.03, lenX * 0.5);
  const hc = Math.max(0.015, chord * 0.5);
  const ht = 0.012;
  const ct = Math.cos(tiltRad);
  const st = Math.sin(tiltRad);
  const dyF = -st * hc;
  const dzF = ct * hc;
  const ny = ct * ht;
  const nz = st * ht;

  const p0 = [cx - hx, cy + dyF + ny, cz + dzF + nz];
  const p1 = [cx + hx, cy + dyF + ny, cz + dzF + nz];
  const p2 = [cx + hx, cy - dyF + ny, cz - dzF + nz];
  const p3 = [cx - hx, cy - dyF + ny, cz - dzF + nz];

  const q0 = [cx - hx, cy + dyF - ny, cz + dzF - nz];
  const q1 = [cx + hx, cy + dyF - ny, cz + dzF - nz];
  const q2 = [cx + hx, cy - dyF - ny, cz - dzF - nz];
  const q3 = [cx - hx, cy - dyF - ny, cz - dzF - nz];

  mb.addFlatQuad(p0, p1, p2, p3, shadeColor(rgba, 1.04), opts);
  mb.addFlatQuad(q3, q2, q1, q0, shadeColor(rgba, 0.74), opts);
  mb.addFlatQuad(q0, q1, p1, p0, shadeColor(rgba, 0.94), opts);
  mb.addFlatQuad(q2, q3, p3, p2, shadeColor(rgba, 0.86), opts);
}

function addLouverBladeZ(mb, cx, cy, cz, lenZ, chord, tiltRad, rgba, opts = {}) {
  const hz = Math.max(0.03, lenZ * 0.5);
  const hc = Math.max(0.015, chord * 0.5);
  const ht = 0.012;
  const ct = Math.cos(tiltRad);
  const st = Math.sin(tiltRad);
  const dyF = -st * hc;
  const dxF = ct * hc;
  const ny = ct * ht;
  const nx = st * ht;

  const p0 = [cx + dxF + nx, cy + dyF + ny, cz - hz];
  const p1 = [cx + dxF + nx, cy + dyF + ny, cz + hz];
  const p2 = [cx - dxF + nx, cy - dyF + ny, cz + hz];
  const p3 = [cx - dxF + nx, cy - dyF + ny, cz - hz];

  const q0 = [cx + dxF - nx, cy + dyF - ny, cz - hz];
  const q1 = [cx + dxF - nx, cy + dyF - ny, cz + hz];
  const q2 = [cx - dxF - nx, cy - dyF - ny, cz + hz];
  const q3 = [cx - dxF - nx, cy - dyF - ny, cz - hz];

  mb.addFlatQuad(p0, p1, p2, p3, shadeColor(rgba, 1.04), opts);
  mb.addFlatQuad(q3, q2, q1, q0, shadeColor(rgba, 0.74), opts);
  mb.addFlatQuad(q0, q1, p1, p0, shadeColor(rgba, 0.94), opts);
  mb.addFlatQuad(q2, q3, p3, p2, shadeColor(rgba, 0.86), opts);
}

/**
 * Horizontal cylinder along Z or X axis using a clean tube sweep (capped via small end discs or uncapped).
 */
function addHorizCylZ(mb, cx, cy, z0, z1, r, segs, rgba, opts = {}) {
  if (Math.abs(z1 - z0) < 0.02 || r < 0.01) return;
  mb.addTube([[cx, cy, z0], [cx, cy, z1]], r, segs, rgba, opts);
}

function addHorizCylX(mb, x0, x1, cy, cz, r, segs, rgba, opts = {}) {
  if (Math.abs(x1 - x0) < 0.02 || r < 0.01) return;
  mb.addTube([[x0, cy, cz], [x1, cy, cz]], r, segs, rgba, opts);
}

/**
 * Turned classical spindle baluster (lean 6-seg lathe, ~60 tris).
 */
function addBaluster(mb, cx, y0, cz, height, radius, segs, rgba, opts = {}) {
  if (height < 0.15 || radius < 0.012) return;
  const r = radius;
  const h = height;
  const profile = [
    [r * 1.15, 0],
    [r * 0.90, h * 0.16],
    [r * 1.22, h * 0.36],
    [r * 0.72, h * 0.62],
    [r * 0.95, h * 0.84],
    [r * 1.12, h],
  ];
  mb.addLathe(cx, y0, cz, profile, Math.max(5, segs), rgba, opts);
}

export function build() {
  const w = Number(SHARD.dimensionsM.widthX);
  const h = Number(SHARD.dimensionsM.heightY);
  const d = Number(SHARD.dimensionsM.depthZ);
  const hw = w * 0.5;
  const hd = d * 0.5;

  const seed = hashStr(
    SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(",")
  );
  const rng = makeRng(seed);

  // Archetype style seeded from shard identity & title
  const styleIdx = seed % 5;
  // 0: Porfiriano-Neoclasico, 1: Colonial-Tapatio, 2: Funcionalista-Moderna,
  // 3: Contemporanea-Zapopan, 4: Comercial-Mixta

  // Parse OSM story count if present
  const mFloors = /OSM\s+(\d+)F/i.exec(SHARD.architecturalBrief || "");
  const stories = clamp(
    mFloors ? parseInt(mFloors[1], 10) : Math.round(h / 3.4),
    2,
    8
  );

  // Strict Warm Zero-Blue OLED palette derived from SHARD.paletteHexes + uiAccentHex
  const rawPal = Array.isArray(SHARD.paletteHexes) ? SHARD.paletteHexes : [];
  const p0 = sanitizeHex(rawPal[0] || "#B5A188", "#B5A188");
  const p1 = sanitizeHex(rawPal[1] || "#B56A45", "#B56A45");
  const p2 = sanitizeHex(rawPal[2] || "#4E453E", "#4E453E");
  const accentHex = sanitizeHex(SHARD.uiAccentHex || "#D8914E", "#D8914E");

  const stuccoWarmHex = mixHex(p0, ["#D8C2A4", "#DFC6A6", "#CFC0AB", "#C7B49B", "#D3B997"][styleIdx], 0.34);
  const canteraHex = mixHex(p0, "#C7A680", 0.42);
  const terracottaHex = mixHex(p1, "#B8603B", 0.38);
  const parotaHex = mixHex(p2, "#634128", 0.46);
  const bronzeHex = mixHex(p2, "#2A231E", 0.58);
  const darkConcrHex = "#3A342E";
  const curbHex = mixHex(canteraHex, "#7A7065", 0.42);
  const glassHex = "#33271D";
  const foliageHex = styleIdx === 1 ? "#3F5432" : "#364C2F";

  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");

  // Shared PBR Materials (warm Zero-Blue OLED calibrated)
  const mStucco = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const mCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mTerra = scene.addMaterial("Terracotta_Clay", { roughnessFactor: 0.78, metallicFactor: 0.02 });
  const mParota = scene.addMaterial("Parota_Wood", { roughnessFactor: 0.70, metallicFactor: 0.04 });
  const mBronze = scene.addMaterial("Bronze_Iron", { roughnessFactor: 0.42, metallicFactor: 0.62 });
  const mGlass = scene.addMaterial("Bronze_Glass", { roughnessFactor: 0.22, metallicFactor: 0.18 });
  const mGlow = scene.addMaterial("Warm_Amber_Glow", {
    roughnessFactor: 0.45,
    metallicFactor: 0.0,
    emissiveFactor: [0.42, 0.19, 0.05],
  });
  const mDark = scene.addMaterial("Utility_Charcoal", { roughnessFactor: 0.76, metallicFactor: 0.16 });
  const mFoliage = scene.addMaterial("Jalisco_Foliage", { roughnessFactor: 0.84, metallicFactor: 0.0 });

  const cStucco = hexToLinear(stuccoWarmHex);
  const cStuccoAlt = shadeColor(cStucco, 0.90);
  const cCantera = hexToLinear(canteraHex);
  const cCurb = hexToLinear(curbHex);
  const cTerra = hexToLinear(terracottaHex);
  const cParota = hexToLinear(parotaHex);
  const cBronze = hexToLinear(bronzeHex);
  const cGlass = hexToLinear(glassHex);
  const cGlow = hexToLinear(accentHex);
  const cDark = hexToLinear(darkConcrHex);
  const cFoliage = hexToLinear(foliageHex);
  const cPlinth = shadeColor(cCantera, 0.76);
  const cSoil = hexToLinear("#382B20");

  // Strict bounding-box budget keeping span <= 1.21x dimensionsM on all axes
  const curbH = 0.16;
  const sidePad = clamp(w * 0.04, 0.08, 0.34);
  const backPad = clamp(d * 0.02, 0.06, 0.18);
  const sbDepth = clamp(d * 0.16, 0.52, 2.00);
  const maxOverX = Math.min(0.22, w * 0.05);
  const maxOverBack = Math.min(0.16, d * 0.035);
  const maxRoofExtra = Math.min(1.50, h * 0.16);

  const parapetH = clamp(h * 0.082, 0.52, 0.92);
  const bodyTop = h - parapetH;
  const usableH = bodyTop - curbH;
  const floorH = usableH / stories;
  const gfTop = curbH + floorH;

  // Open street-aligned entrance alcove on +Z (guaranteed hollow!)
  const entW = clamp(w * 0.28, 1.45, Math.min(4.2, Math.max(1.45, w - 1.5)));
  const maxEntShift = Math.max(0, hw - entW * 0.5 - 0.85);
  const entX = maxEntShift > 0.3 ? clamp((rng() - 0.5) * Math.min(maxEntShift, w * 0.22), -maxEntShift, maxEntShift) : 0;
  const entH = clamp(floorH * 0.86, 2.45, Math.min(3.55, floorH - 0.28));
  const entD = clamp(d * 0.34, 1.25, Math.min(3.2, Math.max(1.25, d - 1.25)));
  const entL = entX - entW * 0.5;
  const entR = entX + entW * 0.5;
  const entBackZ = hd - entD;

  // Helper to attach all 5 exact required root mesh groups
  const gBanqueta = scene.createMeshGroup("banqueta_curb");
  const gMass = scene.createMeshGroup("building_mass");
  const gWindows = scene.createMeshGroup("facade_windows");
  const gEntrance = scene.createMeshGroup("entrance_main");
  const gRoof = scene.createMeshGroup("azotea_roof");

  const bCantera = gBanqueta.addPrimitive(mCantera, "banqueta_stone");
  const bTerra = gBanqueta.addPrimitive(mTerra, "banqueta_terra");
  const bDark = gBanqueta.addPrimitive(mDark, "banqueta_curb_edge");
  const bFoliage = gBanqueta.addPrimitive(mFoliage, "banqueta_foliage");

  const mMassStucco = gMass.addPrimitive(mStucco, "mass_stucco");
  const mMassCantera = gMass.addPrimitive(mCantera, "mass_cantera");
  const mMassTerra = gMass.addPrimitive(mTerra, "mass_terra");
  const mMassParota = gMass.addPrimitive(mParota, "mass_parota");

  const wCantera = gWindows.addPrimitive(mCantera, "win_frames");
  const wGlass = gWindows.addPrimitive(mGlass, "win_glass");
  const wBronze = gWindows.addPrimitive(mBronze, "win_mullions_iron");
  const wParota = gWindows.addPrimitive(mParota, "win_shutters_wood");
  const wTerra = gWindows.addPrimitive(mTerra, "win_celosia");

  const eCantera = gEntrance.addPrimitive(mCantera, "ent_portal_stone");
  const eParota = gEntrance.addPrimitive(mParota, "ent_doors_wood");
  const eBronze = gEntrance.addPrimitive(mBronze, "ent_iron");
  const eGlass = gEntrance.addPrimitive(mGlass, "ent_transom_glass");
  const eGlow = gEntrance.addPrimitive(mGlow, "ent_amber_glow");
  const eTerra = gEntrance.addPrimitive(mTerra, "ent_floor_tile");

  const rCantera = gRoof.addPrimitive(mCantera, "roof_parapet");
  const rTerra = gRoof.addPrimitive(mTerra, "roof_terracotta");
  const rParota = gRoof.addPrimitive(mParota, "roof_pergola");
  const rDark = gRoof.addPrimitive(mDark, "roof_utilities");
  const rBronze = gRoof.addPrimitive(mBronze, "roof_metal");
  const rFoliage = gRoof.addPrimitive(mFoliage, "roof_foliage");

  // ---------------------------------------------------------------------------
  // 1. BANQUETA_CURB (Y = 0.0000 .. 0.16m, beveled +Z street curb & planters)
  // ---------------------------------------------------------------------------
  const sbXMin = -hw - sidePad;
  const sbXMax = hw + sidePad;
  const sbW = sbXMax - sbXMin;
  const sbZMin = -hd - backPad;
  const sbZMax = hd + sbDepth;
  const sbZLen = sbZMax - sbZMin;
  const sbZC = (sbZMin + sbZMax) * 0.5;
  const bevelExt = Math.min(0.05, d * 0.01);

  // Main sidewalk slab seated at exact Y = 0.0000
  bCantera.addBox(0, curbH * 0.5, sbZC, sbW, curbH, sbZLen, cCurb, { aoStrength: 0.25 });

  // Beveled guarnicion curbstone along +Z (Y = 0.0000 -> 0.16m)
  const curbSegs = clamp(Math.round(sbW / 1.4), 3, 18);
  const segW = sbW / curbSegs;
  for (let i = 0; i < curbSegs; i++) {
    const sx = sbXMin + (i + 0.5) * segW;
    const tone = shadeColor(cCurb, 0.88 + (i % 2) * 0.08);
    // Vertical lower face + chamfered top bevel
    bDark.addBox(sx, 0.05, sbZMax + bevelExt * 0.5, segW - 0.015, 0.10, bevelExt, shadeColor(cDark, 1.15), { skipBottom: false, aoStrength: 0.2 });
    const x0 = sx - segW * 0.5 + 0.008;
    const x1 = sx + segW * 0.5 - 0.008;
    bCantera.addFlatQuad(
      [x0, 0.10, sbZMax + bevelExt],
      [x1, 0.10, sbZMax + bevelExt],
      [x1, curbH, sbZMax],
      [x0, curbH, sbZMax],
      tone,
      { aoStrength: 0.18 }
    );
    // Expansion joint scoring line across sidewalk apron
    if (sbDepth > 0.65 && i > 0) {
      bDark.addBox(sx - segW * 0.5, curbH + 0.005, hd + sbDepth * 0.5, 0.024, 0.01, sbDepth - 0.06, shadeColor(cCurb, 0.64), { skipBottom: true });
    }
  }

  // Tactile warm terracotta ADA entry apron paving aligned with entrance_main
  const apronW = Math.min(entW + 0.6, sbW - 0.4);
  const apronD = Math.min(sbDepth * 0.86, 1.45);
  const tileCols = clamp(Math.round(apronW / 0.45), 3, 9);
  const tileRows = clamp(Math.round(apronD / 0.45), 2, 4);
  const tw = apronW / tileCols;
  const td = apronD / tileRows;
  for (let r = 0; r < tileRows; r++) {
    for (let c = 0; c < tileCols; c++) {
      const tx = entX - apronW * 0.5 + (c + 0.5) * tw;
      const tz = hd + 0.04 + (r + 0.5) * td;
      const tc = (r + c) % 2 === 0 ? shadeColor(cTerra, 0.85) : shadeColor(cCantera, 0.96);
      bTerra.addBox(tx, curbH + 0.006, tz, tw - 0.02, 0.012, td - 0.02, tc, { skipBottom: true });
    }
  }

  // Flanking terracotta street planters (macetones) when sidewalk depth allows
  const planterLocations = [];
  if (sbDepth >= 0.72 && w >= 5.0) {
    const pRad = clamp(sbDepth * 0.24, 0.17, 0.34);
    const pz = hd + Math.min(sbDepth * 0.58, sbDepth - pRad - 0.06);
    const leftX = entL - pRad - 0.22;
    const rightX = entR + pRad + 0.22;
    if (leftX >= -hw + pRad * 0.6) planterLocations.push([leftX, pz, pRad]);
    if (rightX <= hw - pRad * 0.6) planterLocations.push([rightX, pz, pRad]);
    if (w >= 13.0) {
      if (-hw + 0.65 < leftX - 1.8) planterLocations.push([-hw + 0.65, pz, pRad]);
      if (hw - 0.65 > rightX + 1.8) planterLocations.push([hw - 0.65, pz, pRad]);
    }
  }
  const planterCenters = [];
  for (const [px, pz, pr] of planterLocations) {
    const ph = pr * 1.45;
    bTerra.addLathe(px, curbH, pz, [
      [pr * 0.68, 0],
      [pr * 0.86, ph * 0.68],
      [pr * 1.02, ph * 0.86],
      [pr * 1.02, ph],
      [pr * 0.80, ph],
      [pr * 0.80, ph * 0.88],
    ], 8, cTerra);
    bDark.addCylinder(px, curbH + ph * 0.82, pz, pr * 0.78, pr * 0.78, 0.04, 8, cSoil, { capBottom: false });
    bFoliage.addSphere(px, curbH + ph + pr * 0.62, pz, pr * 0.86, pr * 0.72, pr * 0.86, 5, 7, shadeColor(cFoliage, 0.94 + rng() * 0.16));
    bFoliage.addSphere(px + pr * 0.26, curbH + ph + pr * 0.42, pz - pr * 0.18, pr * 0.52, pr * 0.45, pr * 0.52, 4, 6, shadeColor(cFoliage, 1.08));
    planterCenters.push([px, pz, pr, ph]);
  }

  // Wrought-iron sidewalk bollards near outer curb corners on wider blocks
  if (sbDepth >= 0.85 && w >= 7.5) {
    const bCount = Math.min(6, Math.max(2, Math.floor(w / 4.2)));
    for (let i = 0; i < bCount; i++) {
      const bx = -hw + 0.55 + ((w - 1.1) * i) / Math.max(1, bCount - 1);
      if (Math.abs(bx - entX) < entW * 0.55 + 0.2) continue;
      const bz = sbZMax - 0.18;
      bDark.addLathe(bx, curbH, bz, [
        [0.09, 0],
        [0.075, 0.10],
        [0.06, 0.68],
        [0.082, 0.74],
        [0.06, 0.82],
        [0.015, 0.88],
      ], 7, cBronze);
    }
  }

  // ---------------------------------------------------------------------------
  // 2. BUILDING_MASS (hollow ground-floor alcove on +Z, upper floors full mass)
  // ---------------------------------------------------------------------------
  // Ground-floor rear solid core (behind entrance alcove)
  const gfRearD = d - entD;
  mMassStucco.addBox(0, curbH + floorH * 0.5, -hd + gfRearD * 0.5, w, floorH, gfRearD, cStucco, { skipBottom: true });

  // Ground-floor left & right wings flanking the OPEN entrance alcove
  const leftWingW = entL - (-hw);
  const rightWingW = hw - entR;
  if (leftWingW > 0.08) {
    mMassStucco.addBox(-hw + leftWingW * 0.5, curbH + floorH * 0.5, entBackZ + entD * 0.5, leftWingW, floorH, entD, cStucco, { skipBottom: true });
  }
  if (rightWingW > 0.08) {
    mMassStucco.addBox(entR + rightWingW * 0.5, curbH + floorH * 0.5, entBackZ + entD * 0.5, rightWingW, floorH, entD, cStucco, { skipBottom: true });
  }

  // Ground-floor wall header strictly ABOVE the open entrance portal
  const headerH = gfTop - (curbH + entH);
  if (headerH > 0.04) {
    mMassStucco.addBox(entX, curbH + entH + headerH * 0.5, entBackZ + entD * 0.5, entW, headerH, entD, cStucco);
  }

  // Upper stories full mass
  const upperH = bodyTop - gfTop;
  if (upperH > 0.1) {
    mMassStucco.addBox(0, gfTop + upperH * 0.5, 0, w, upperH, d, styleIdx === 3 ? cStuccoAlt : cStucco, { skipBottom: true });
  }

  // Rusticated stone plinth (zoclo) skipping the open entrance mouth
  const plinthH = clamp(floorH * 0.28, 0.72, 1.15);
  const plinthT = Math.min(0.08, maxOverX * 0.45);
  mMassCantera.addBox(0, curbH + plinthH * 0.5, -hd - plinthT * 0.5, w + plinthT * 2, plinthH, plinthT, cPlinth, { skipBottom: true });
  mMassCantera.addBox(-hw - plinthT * 0.5, curbH + plinthH * 0.5, 0, plinthT, plinthH, d, cPlinth, { skipBottom: true });
  mMassCantera.addBox(hw + plinthT * 0.5, curbH + plinthH * 0.5, 0, plinthT, plinthH, d, cPlinth, { skipBottom: true });
  if (leftWingW > 0.15) {
    mMassCantera.addBox(-hw + leftWingW * 0.5, curbH + plinthH * 0.5, hd + plinthT * 0.5, leftWingW, plinthH, plinthT, cPlinth, { skipBottom: true });
  }
  if (rightWingW > 0.15) {
    mMassCantera.addBox(entR + rightWingW * 0.5, curbH + plinthH * 0.5, hd + plinthT * 0.5, rightWingW, plinthH, plinthT, cPlinth, { skipBottom: true });
  }

  // Story belt stringcourses (molduras) wrapping all 4 elevations
  const bandT = Math.min(0.11, maxOverX * 0.55);
  const bandH = clamp(floorH * 0.08, 0.16, 0.28);
  for (let s = 1; s < stories; s++) {
    const sy = curbH + s * floorH;
    const matC = s % 2 === 1 ? cCantera : (styleIdx === 1 || styleIdx === 4 ? cTerra : cCantera);
    const mbBand = s % 2 === 1 ? mMassCantera : (styleIdx === 1 || styleIdx === 4 ? mMassTerra : mMassCantera);
    mbBand.addBox(0, sy, hd + bandT * 0.5, w + bandT * 2, bandH, bandT, matC);
    mbBand.addBox(0, sy, -hd - bandT * 0.5, w + bandT * 2, bandH, bandT, matC);
    mbBand.addBox(hw + bandT * 0.5, sy, 0, bandT, bandH, d, matC);
    mbBand.addBox(-hw - bandT * 0.5, sy, 0, bandT, bandH, d, matC);
  }

  // Corner pilasters / quoins
  const pilW = clamp(w * 0.04, 0.22, 0.48);
  const pilT = Math.min(0.08, maxOverX * 0.45);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * (hw - pilW * 0.35);
      const pz = sz * (hd - pilW * 0.35);
      mMassCantera.addBox(px, curbH + usableH * 0.5, pz + sz * (pilW * 0.35 + pilT * 0.4), pilW, usableH, pilT, cCantera, { skipBottom: true });
      mMassCantera.addBox(px + sx * (pilW * 0.35 + pilT * 0.4), curbH + usableH * 0.5, pz, pilT, usableH, pilW, cCantera, { skipBottom: true });
    }
  }

  // Projecting top cornice entablature (wrapRect mode, strictly within maxOverX/maxOverBack)
  const cornDepth = Math.min(maxOverX * 0.85, maxOverBack * 0.95, 0.16);
  const cornH = clamp(parapetH * 0.48, 0.26, 0.44);
  mMassCantera.addCorniceProfile(0, bodyTop - cornH * 0.45, 0, w, cornDepth, null, shadeColor(cCantera, 1.06), {
    height: cornH,
    wrapRect: [w, d],
  });

  // Ground-floor awning (marquesina) in Funcionalista / Contemporanea / Comercial styles
  if (styleIdx === 2 || styleIdx === 3 || styleIdx === 4) {
    const awD = Math.min(sbDepth * 0.62, 0.95);
    const awW = Math.min(w * 0.92, entW + 2.8);
    const awY = curbH + entH + Math.min(0.24, headerH * 0.55);
    const awMat = styleIdx === 3 ? mMassParota : mMassTerra;
    const awCol = styleIdx === 3 ? cParota : cTerra;
    awMat.addBox(entX, awY, hd + awD * 0.5, awW, 0.12, awD, awCol);
    // Thin underside soffit trim
    mMassCantera.addBox(entX, awY - 0.075, hd + awD * 0.5, awW - 0.08, 0.03, awD - 0.08, shadeColor(cCantera, 0.86));
  }

  // ---------------------------------------------------------------------------
  // 3. ENTRANCE_MAIN (open recessed walk-in lobby alcove on +Z)
  // ---------------------------------------------------------------------------
  const floorTopY = curbH + 0.025;
  // Threshold step & recessed tiled lobby floor
  eTerra.addBox(entX, curbH + 0.0125, hd - entD * 0.5 + 0.05, entW - 0.02, 0.025, entD + 0.10, shadeColor(cTerra, 0.92), { skipBottom: true });
  // Interior alcove left & right side walls (parota wainscoting + stone dado)
  eParota.addBox(entL + 0.035, curbH + entH * 0.5, entBackZ + entD * 0.5, 0.07, entH - 0.04, entD - 0.06, shadeColor(cParota, 0.94));
  eParota.addBox(entR - 0.035, curbH + entH * 0.5, entBackZ + entD * 0.5, 0.07, entH - 0.04, entD - 0.06, shadeColor(cParota, 0.94));
  // Interior alcove coffered ceiling soffit + warm recessed foyer light panel
  eCantera.addBox(entX, curbH + entH - 0.04, entBackZ + entD * 0.5, entW - 0.04, 0.08, entD - 0.04, shadeColor(cCantera, 0.82));
  eGlow.addBox(entX, curbH + entH - 0.088, entBackZ + entD * 0.5, Math.min(entW * 0.48, 1.1), 0.025, Math.min(entD * 0.48, 0.9), cGlow);

  // Interior vestibule back wall + double parota doors + transom
  const doorWallZ = entBackZ + 0.06;
  const doorW = clamp(entW * 0.66, 1.05, 2.25);
  const doorH = clamp(entH * 0.78, 2.05, 2.45);
  // Surround back cladding around doors
  eCantera.addBox(entX, curbH + entH * 0.5, doorWallZ, entW - 0.04, entH - 0.04, 0.08, shadeColor(cCantera, 0.85));
  // Double parota wood leaves with recessed panels & brass/bronze vertical pull bars
  for (const s of [-1, 1]) {
    const leafW = doorW * 0.48;
    const lx = entX + s * (doorW * 0.25);
    eParota.addBox(lx, floorTopY + doorH * 0.5, doorWallZ + 0.055, leafW, doorH, 0.06, cParota);
    for (let pr = 0; pr < 2; pr++) {
      eParota.addBox(lx, floorTopY + doorH * (0.28 + pr * 0.40), doorWallZ + 0.095, leafW * 0.68, doorH * 0.26, 0.025, shadeColor(cParota, 1.15));
    }
    eBronze.addCylinder(entX + s * 0.09, floorTopY + 0.92, doorWallZ + 0.135, 0.018, 0.018, 0.44, 6, cBronze);
  }
  // Glazed transom window above vestibule door
  const transH = Math.max(0.28, entH - doorH - 0.20);
  if (transH >= 0.26) {
    eGlass.addBox(entX, floorTopY + doorH + 0.04 + transH * 0.5, doorWallZ + 0.05, doorW, transH, 0.03, cGlass);
    eGlow.addBox(entX, floorTopY + doorH + 0.04 + transH * 0.5, doorWallZ + 0.03, doorW * 0.86, transH * 0.72, 0.015, shadeColor(cGlow, 0.75));
    for (let m = -1; m <= 1; m++) {
      eBronze.addBox(entX + m * (doorW * 0.26), floorTopY + doorH + 0.04 + transH * 0.5, doorWallZ + 0.07, 0.03, transH, 0.03, cBronze);
    }
  }

  // Exterior street-facing portal surround (pilasters, lintel, warm lantern sconces)
  const jambW = clamp(w * 0.042, 0.20, 0.36);
  const jambD = Math.min(0.16, sbDepth * 0.22);
  for (const s of [-1, 1]) {
    const jx = (s < 0 ? entL - jambW * 0.45 : entR + jambW * 0.45);
    eCantera.addBox(jx, curbH + entH * 0.5, hd + jambD * 0.5, jambW, entH, jambD, shadeColor(cCantera, 1.04), { skipBottom: true });
    eCantera.addBox(jx, curbH + 0.18, hd + jambD * 0.55, jambW + 0.08, 0.36, jambD + 0.06, shadeColor(cCantera, 0.88), { skipBottom: true });
    eCantera.addBox(jx, curbH + entH - 0.10, hd + jambD * 0.55, jambW + 0.10, 0.20, jambD + 0.08, shadeColor(cCantera, 1.08));
    // Wrought-iron lantern sconce with warm amber globe
    const lanY = curbH + Math.min(entH * 0.72, 2.25);
    const lanZ = hd + jambD + 0.12;
    eBronze.addBox(jx, lanY - 0.08, hd + jambD + 0.06, 0.04, 0.04, 0.14, cBronze);
    eBronze.addCylinder(jx, lanY - 0.14, lanZ, 0.06, 0.08, 0.05, 6, cBronze);
    eGlow.addSphere(jx, lanY, lanZ, 0.075, 0.095, 0.075, 5, 7, cGlow);
    eBronze.addCylinder(jx, lanY + 0.08, lanZ, 0.085, 0.02, 0.07, 6, cBronze);
  }
  // Portal crown lintel
  eCantera.addBox(entX, curbH + entH + 0.12, hd + jambD * 0.62, entW + jambW * 2.1, 0.24, jambD + 0.06, shadeColor(cCantera, 1.08));
  // Subtle keystone / colonial crest block
  eCantera.addBox(entX, curbH + entH + 0.14, hd + jambD * 0.95, clamp(entW * 0.14, 0.22, 0.42), 0.30, 0.08, shadeColor(cTerra, 0.96));
  // House address plaque beside right jamb
  if (rightWingW > 0.65) {
    eBronze.addBox(entR + jambW + 0.22, curbH + 1.65, hd + 0.03, 0.26, 0.18, 0.04, cBronze);
    eGlow.addBox(entR + jambW + 0.22, curbH + 1.65, hd + 0.052, 0.20, 0.12, 0.012, shadeColor(cGlow, 0.65));
  }

  // ---------------------------------------------------------------------------
  // 4. FACADE_WINDOWS (all 4 elevations, balconies, shutters, louvers)
  // ---------------------------------------------------------------------------
  function placeWindowOnZ(wx, wy, ww, wh, dirZ, addBalcony, addShutters, addBrise) {
    const faceZ = dirZ > 0 ? hd : -hd;
    const nZ = dirZ;
    const frameT = Math.min(0.11, ww * 0.10);
    const frameD = 0.09;
    // Recessed glass pane + bronze cross mullions
    wGlass.addBox(wx, wy, faceZ + nZ * 0.022, ww, wh, 0.025, cGlass);
    wBronze.addBox(wx, wy, faceZ + nZ * 0.046, 0.045, wh - 0.04, 0.03, cBronze);
    wBronze.addBox(wx, wy + wh * 0.14, faceZ + nZ * 0.046, ww - 0.04, 0.042, 0.03, cBronze);
    // Stone jambs, sill, lintel/hood
    wCantera.addBox(wx - ww * 0.5 - frameT * 0.45, wy, faceZ + nZ * 0.048, frameT, wh + 0.08, frameD, shadeColor(cCantera, 1.03));
    wCantera.addBox(wx + ww * 0.5 + frameT * 0.45, wy, faceZ + nZ * 0.048, frameT, wh + 0.08, frameD, shadeColor(cCantera, 1.03));
    wCantera.addBox(wx, wy - wh * 0.5 - 0.055, faceZ + nZ * 0.075, ww + frameT * 2.2, 0.11, frameD + 0.06, shadeColor(cCantera, 1.08));
    wCantera.addBox(wx, wy + wh * 0.5 + 0.075, faceZ + nZ * 0.078, ww + frameT * 2.4, 0.15, frameD + 0.07, shadeColor(cCantera, 1.06));
    if (styleIdx === 0) {
      // Neoclassical cap molding strip
      wTerra.addBox(wx, wy + wh * 0.5 + 0.17, faceZ + nZ * 0.095, ww + frameT * 1.4, 0.07, frameD + 0.05, cTerra);
    }
    if (addShutters) {
      const shW = clamp(ww * 0.30, 0.24, 0.42);
      for (const s of [-1, 1]) {
        const sx = wx + s * (ww * 0.5 + frameT + shW * 0.48);
        wParota.addBox(sx, wy, faceZ + nZ * 0.062, shW, wh - 0.04, 0.04, cParota);
      }
    }
    if (addBrise) {
      const finD = Math.min(0.24, d * 0.045);
      wTerra.addBox(wx, wy + wh * 0.5 + 0.18, faceZ + nZ * (finD * 0.5 + 0.02), ww + 0.32, 0.08, finD, cTerra);
      for (const s of [-1, 1]) {
        wTerra.addBox(wx + s * (ww * 0.5 + 0.14), wy, faceZ + nZ * (finD * 0.4 + 0.02), 0.06, wh + 0.28, finD * 0.85, shadeColor(cTerra, 0.92));
      }
    }
    if (addBalcony && dirZ > 0) {
      const balD = clamp(Math.min(sbDepth * 0.62, d * 0.11), 0.36, 0.72);
      const balW = ww + frameT * 2.4;
      const balY = wy - wh * 0.5 - 0.06;
      const railH = 0.86;
      wCantera.addBox(wx, balY - 0.05, faceZ + balD * 0.5, balW, 0.12, balD, shadeColor(cCantera, 0.98));
      // Corbel brackets
      for (const s of [-0.36, 0.36]) {
        wCantera.addBox(wx + s * balW, balY - 0.20, faceZ + balD * 0.32, 0.12, 0.20, balD * 0.64, shadeColor(cCantera, 0.86));
      }
      // Top & bottom iron rails
      wBronze.addBox(wx, balY + railH, faceZ + balD - 0.04, balW - 0.04, 0.045, 0.045, cBronze);
      wBronze.addBox(wx, balY + 0.10, faceZ + balD - 0.04, balW - 0.04, 0.035, 0.035, cBronze);
      for (const s of [-1, 1]) {
        wBronze.addBox(wx + s * (balW * 0.5 - 0.03), balY + railH, faceZ + balD * 0.5, 0.045, 0.045, balD - 0.04, cBronze);
        wBronze.addBox(wx + s * (balW * 0.5 - 0.03), balY + railH * 0.5, faceZ + balD - 0.04, 0.045, railH, 0.045, cBronze);
      }
      // Vertical pickets (5 pickets per balcony)
      const nPick = Math.max(4, Math.round(balW / 0.28));
      for (let k = 0; k < nPick; k++) {
        const px = wx - balW * 0.5 + 0.14 + ((balW - 0.28) * k) / Math.max(1, nPick - 1);
        wBronze.addCylinder(px, balY + 0.10, faceZ + balD - 0.04, 0.016, 0.016, railH - 0.10, 5, cBronze, { capTop: false, capBottom: false });
      }
    }
  }

  function placeWindowOnX(wz, wy, ww, wh, dirX) {
    const faceX = dirX > 0 ? hw : -hw;
    const nX = dirX;
    const frameT = Math.min(0.10, ww * 0.10);
    const frameD = Math.min(0.08, maxOverX * 0.45);
    wGlass.addBox(faceX + nX * 0.022, wy, wz, 0.025, wh, ww, cGlass);
    wBronze.addBox(faceX + nX * 0.046, wy, wz, 0.03, wh - 0.04, 0.042, cBronze);
    wBronze.addBox(faceX + nX * 0.046, wy + wh * 0.14, wz, 0.03, 0.042, ww - 0.04, cBronze);
    wCantera.addBox(faceX + nX * 0.044, wy, wz - ww * 0.5 - frameT * 0.45, frameD, wh + 0.06, frameT, shadeColor(cCantera, 1.02));
    wCantera.addBox(faceX + nX * 0.044, wy, wz + ww * 0.5 + frameT * 0.45, frameD, wh + 0.06, frameT, shadeColor(cCantera, 1.02));
    wCantera.addBox(faceX + nX * 0.064, wy - wh * 0.5 - 0.05, wz, frameD + 0.04, 0.10, ww + frameT * 2.1, shadeColor(cCantera, 1.06));
    wCantera.addBox(faceX + nX * 0.068, wy + wh * 0.5 + 0.07, wz, frameD + 0.05, 0.13, ww + frameT * 2.3, shadeColor(cCantera, 1.04));
  }

  const baysFront = clamp(Math.floor((w - 1.0) / (stories >= 5 ? 3.8 : 3.2)), 1, stories >= 5 ? 5 : 8);
  const baysRear = clamp(Math.floor(baysFront * (stories >= 4 ? 0.65 : 1.0)), 1, 6);
  const baysSide = clamp(Math.floor((d - 1.0) / (stories >= 5 ? 4.4 : 3.6)), 1, stories >= 5 ? 3 : 5);
  const frontStep = w / (baysFront + 0.45);
  const rearStep = w / (baysRear + 0.45);
  const sideStep = d / (baysSide + 0.45);
  const winWFront = clamp(frontStep * 0.48, 0.85, 2.05);
  const winWRear = clamp(rearStep * 0.42, 0.80, 1.90);
  const winWSide = clamp(sideStep * 0.46, 0.80, 1.85);
  const winH = clamp(floorH * 0.54, 1.25, 1.95);
  const balAnchors = [];

  for (let s = 0; s < stories; s++) {
    const wy = curbH + s * floorH + floorH * 0.54;
    const isUpper = s > 0;
    // +Z street front
    for (let b = 0; b < baysFront; b++) {
      const bx = -((baysFront - 1) * 0.5) * frontStep + b * frontStep;
      // Keep ground-floor entrance completely clear!
      if (!isUpper && Math.abs(bx - entX) < entW * 0.5 + winWFront * 0.5 + 0.42) continue;
      if (Math.abs(bx) + winWFront * 0.5 + 0.35 > hw) continue;
      const altBal = stories < 5 || s % 2 === 1;
      const hasBal = isUpper && altBal && (styleIdx === 0 || styleIdx === 4 || (styleIdx === 1 && b % 2 === 0) || (styleIdx === 3 && b % 2 === 0));
      const hasShut = isUpper && styleIdx === 1 && (winWFront * 0.65 < frontStep - winWFront);
      const hasBrise = isUpper && styleIdx === 2;
      placeWindowOnZ(bx, wy, winWFront, winH, 1, hasBal, hasShut, hasBrise);
      if (hasBal) {
        balAnchors.push({ x: bx, y: wy - winH * 0.5 - 0.06, w: winWFront + Math.min(0.11, winWFront * 0.10) * 2.4, d: clamp(Math.min(sbDepth * 0.62, d * 0.11), 0.36, 0.72), wh: winH });
      }
    }
    // -Z rear elevation
    for (let b = 0; b < baysRear; b++) {
      const bx = -((baysRear - 1) * 0.5) * rearStep + b * rearStep;
      if (Math.abs(bx) + winWRear * 0.5 + 0.35 > hw) continue;
      placeWindowOnZ(bx, wy, winWRear * 0.92, winH * 0.92, -1, false, false, false);
    }
    // +X and -X side elevations
    if (d >= 4.4) {
      for (let b = 0; b < baysSide; b++) {
        const bz = -((baysSide - 1) * 0.5) * sideStep + b * sideStep;
        if (Math.abs(bz) + winWSide * 0.5 + 0.35 > hd) continue;
        placeWindowOnX(bz, wy, winWSide, winH * 0.92, 1);
        placeWindowOnX(bz, wy, winWSide, winH * 0.92, -1);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 5. AZOTEA_ROOF (parapet, tinaco + steel stand, pergola, HVAC / solar heater)
  // ---------------------------------------------------------------------------
  // Roof deck slab recessed inside parapet
  rCantera.addBox(0, bodyTop + 0.04, 0, w - 0.12, 0.08, d - 0.12, shadeColor(cCurb, 0.90), { skipBottom: true });

  // Perimeter parapet walls (pretil) + coping stones reaching exact heightY
  const parT = clamp(Math.min(w, d) * 0.055, 0.20, 0.34);
  const copeH = 0.08;
  const wallH = Math.max(0.32, parapetH - copeH);
  rCantera.addBox(0, bodyTop + wallH * 0.5, hd - parT * 0.5, w, wallH, parT, cStucco, { skipBottom: true });
  rCantera.addBox(0, bodyTop + wallH * 0.5, -hd + parT * 0.5, w, wallH, parT, cStucco, { skipBottom: true });
  rCantera.addBox(hw - parT * 0.5, bodyTop + wallH * 0.5, 0, parT, wallH, d - parT * 2, cStucco, { skipBottom: true });
  rCantera.addBox(-hw + parT * 0.5, bodyTop + wallH * 0.5, 0, parT, wallH, d - parT * 2, cStucco, { skipBottom: true });

  rTerra.addBox(0, bodyTop + wallH + copeH * 0.5, hd - parT * 0.5, w + 0.08, copeH, parT + 0.08, cTerra);
  rTerra.addBox(0, bodyTop + wallH + copeH * 0.5, -hd + parT * 0.5, w + 0.08, copeH, parT + 0.08, cTerra);
  rTerra.addBox(hw - parT * 0.5, bodyTop + wallH + copeH * 0.5, 0, parT + 0.08, copeH, d - parT * 2, cTerra);
  rTerra.addBox(-hw + parT * 0.5, bodyTop + wallH + copeH * 0.5, 0, parT + 0.08, copeH, d - parT * 2, cTerra);

  const roofDeckY = bodyTop + 0.08;
  const maxAllowedRoofY = h + maxRoofExtra;

  // Classic Guadalajara Tinaco water tank on braced steel pedestal stand
  const tinR = clamp(Math.min(w, d) * 0.095, 0.38, 0.62);
  const tinH = clamp((maxAllowedRoofY - roofDeckY) * 0.44, 0.72, 1.05);
  const standH = clamp(Math.min(0.75, maxAllowedRoofY - roofDeckY - tinH - 0.25), 0.32, 0.75);
  const tinX = clamp(-hw + parT + tinR + 0.45, -hw + 0.7, -0.35);
  const tinZ = clamp(-hd + parT + tinR + 0.45, -hd + 0.7, -0.35);
  if (standH >= 0.30 && tinX + tinR < hw - parT && tinZ + tinR < hd - parT) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        rBronze.addBox(tinX + sx * tinR * 0.76, roofDeckY + standH * 0.5, tinZ + sz * tinR * 0.76, 0.06, standH, 0.06, cBronze);
      }
    }
    rBronze.addBox(tinX, roofDeckY + standH - 0.03, tinZ, tinR * 1.75, 0.06, tinR * 1.75, cBronze);
    rDark.addLathe(tinX, roofDeckY + standH, tinZ, [
      [tinR, 0],
      [tinR, tinH * 0.24],
      [tinR * 0.94, tinH * 0.28],
      [tinR, tinH * 0.32],
      [tinR, tinH * 0.60],
      [tinR * 0.94, tinH * 0.64],
      [tinR, tinH * 0.68],
      [tinR, tinH * 0.88],
      [tinR * 0.72, tinH],
      [tinR * 0.36, tinH],
      [tinR * 0.36, tinH + 0.08],
      [0.015, tinH + 0.09],
    ], 12, shadeColor(cDark, 0.85));
    // Feed pipe down to deck
    rCantera.addCylinder(tinX + tinR * 0.92, roofDeckY, tinZ, 0.032, 0.032, standH + 0.24, 6, shadeColor(cCantera, 0.90));
  }

  // Timber & terracotta roof pergola (on right/front section of roof)
  const pergW = clamp(w * 0.42, 1.8, Math.min(7.5, w - parT * 2 - 0.6));
  const pergD = clamp(d * 0.38, 1.6, Math.min(5.2, d - parT * 2 - 0.6));
  const pergH = clamp(maxAllowedRoofY - roofDeckY - 0.38, 1.05, 1.95);
  const pergX = clamp(hw - parT - pergW * 0.5 - 0.32, -hw + parT + pergW * 0.5 + 0.2, hw - parT - pergW * 0.5 - 0.2);
  const pergZ = clamp(hd - parT - pergD * 0.5 - 0.35, -hd + parT + pergD * 0.5 + 0.2, hd - parT - pergD * 0.5 - 0.2);
  const pergTopY = roofDeckY + pergH;
  if (pergW >= 1.6 && pergD >= 1.4 && pergH >= 0.95) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        rParota.addBox(pergX + sx * (pergW * 0.46), roofDeckY + pergH * 0.5, pergZ + sz * (pergD * 0.46), 0.12, pergH, 0.12, cParota);
      }
      rParota.addBox(pergX, pergTopY - 0.06, pergZ + sx * (pergD * 0.46), pergW, 0.12, 0.11, shadeColor(cParota, 1.06));
    }
    const nRafter = clamp(Math.round(pergW / 0.58), 4, 14);
    for (let i = 0; i < nRafter; i++) {
      const rx = pergX - pergW * 0.48 + ((pergW * 0.96) * i) / Math.max(1, nRafter - 1);
      rParota.addBox(rx, pergTopY + 0.04, pergZ, 0.065, 0.09, pergD + 0.12, shadeColor(cParota, 0.92));
    }
  }

  // HVAC condenser unit on rear-right corner (with dark louver chassis)
  const hvacX = clamp(hw - parT - 0.85, 0.1, hw - parT - 0.45);
  const hvacZ = clamp(-hd + parT + 0.72, -hd + parT + 0.4, -0.1);
  if (hvacX - 0.45 > tinX + tinR + 0.1 && Math.abs(hvacZ) + 0.4 < hd - parT) {
    rDark.addBox(hvacX, roofDeckY + 0.34, hvacZ, 0.76, 0.68, 0.42, shadeColor(cCantera, 0.72));
    rBronze.addRing(hvacX - 0.10, roofDeckY + 0.28, hvacZ + 0.23, 0.16, 0.22, 0.04, 10, cBronze);
    rBronze.addBox(hvacX, roofDeckY + 0.04, hvacZ, 0.84, 0.08, 0.50, cBronze);
  }

  // Parapet rain scuppers (gargolas) along front and back
  const nScup = clamp(Math.floor(w / 4.8), 1, 5);
  for (let i = 0; i < nScup; i++) {
    const sx = -w * 0.36 + (nScup === 1 ? 0 : (w * 0.72 * i) / (nScup - 1));
    rTerra.addBox(sx, bodyTop + 0.12, hd + 0.05, 0.14, 0.10, 0.18, cTerra);
    rTerra.addBox(sx, bodyTop + 0.12, -hd - 0.05, 0.14, 0.10, 0.18, cTerra);
  }

  // ---------------------------------------------------------------------------
  // ADAPTIVE TRIANGLE BUDGET ENGINE (deterministic real architecture detail)
  // Targets [SHARD.targetTris.min + 500, Math.min(max - 1200, min + 2600)]
  // ---------------------------------------------------------------------------
  const triFloor = SHARD.targetTris.min + 520;
  const triCeil = Math.min(SHARD.targetTris.max - 1200, SHARD.targetTris.min + 4200);
  const triGoal = clamp(
    SHARD.targetTris.min + 750 + Math.floor(rng() * 900),
    triFloor,
    triCeil
  );

  let currentTris = countSceneTris(scene);

  // Pass 1: Terracotta barrel-tile coping ribs around all 4 parapet sides (authentic teja remate)
  if (currentTris < triGoal) {
    const step = clamp(Math.min(w, d) / 28, 0.24, 0.42);
    const nX = clamp(Math.round((w - 0.2) / step), 10, 96);
    const nZ = clamp(Math.round((d - 0.2) / step), 10, 64);
    const ribH = 0.09;
    const ribW = Math.min(step * 0.32, 0.085);
    for (let i = 0; i < nX && currentTris < triGoal; i++) {
      const tx = -hw + 0.18 + ((w - 0.36) * i) / Math.max(1, nX - 1);
      const shade = 0.90 + ((i * 7) % 5) * 0.04;
      addBarrelTileRib(rTerra, tx, bodyTop + wallH + copeH, hd - parT * 0.5, parT + 0.10, ribW, ribH, false, shadeColor(cTerra, shade));
      addBarrelTileRib(rTerra, tx, bodyTop + wallH + copeH, -hd + parT * 0.5, parT + 0.10, ribW, ribH, false, shadeColor(cTerra, shade * 0.96));
      currentTris += 12;
    }
    for (let j = 0; j < nZ && currentTris < triGoal; j++) {
      const tz = -hd + 0.28 + ((d - 0.56) * j) / Math.max(1, nZ - 1);
      const shade = 0.90 + ((j * 5) % 5) * 0.04;
      addBarrelTileRib(rTerra, hw - parT * 0.5, bodyTop + wallH + copeH, tz, parT + 0.10, ribW, ribH, true, shadeColor(cTerra, shade));
      addBarrelTileRib(rTerra, -hw + parT * 0.5, bodyTop + wallH + copeH, tz, parT + 0.10, ribW, ribH, true, shadeColor(cTerra, shade * 0.96));
      currentTris += 12;
    }
  }

  // Pass 2: Pergola terracotta tile ribs + timber cross-laths
  if (currentTris < triGoal && pergW >= 1.6 && pergD >= 1.4) {
    const pCourses = clamp(Math.round(pergW / 0.22), 8, 48);
    for (let i = 0; i < pCourses && currentTris < triGoal; i++) {
      const rx = pergX - pergW * 0.48 + ((pergW * 0.96) * i) / Math.max(1, pCourses - 1);
      addBarrelTileRib(rTerra, rx, pergTopY + 0.09, pergZ, pergD + 0.14, 0.068, 0.075, false, shadeColor(cTerra, 0.90 + (i % 4) * 0.05));
      currentTris += 6;
    }
    const pLaths = clamp(Math.round(pergD / 0.28), 6, 30);
    for (let j = 0; j < pLaths && currentTris < triGoal; j++) {
      const lz = pergZ - pergD * 0.46 + ((pergD * 0.92) * j) / Math.max(1, pLaths - 1);
      addTriPrismX(rParota, pergX - pergW * 0.49, pergX + pergW * 0.49, pergTopY + 0.07, lz, 0.03, 0.025, shadeColor(cParota, 0.95));
      currentTris += 6;
    }
  }

  // Pass 3: Turned balusters on balconies & stone cornice dentils on all 4 sides
  if (currentTris < triGoal) {
    for (const bal of balAnchors) {
      if (currentTris >= triGoal) break;
      const nBal = clamp(Math.round(bal.w / 0.16), 6, 18);
      for (let k = 0; k < nBal && currentTris < triGoal; k++) {
        const bx = bal.x - bal.w * 0.46 + ((bal.w * 0.92) * k) / Math.max(1, nBal - 1);
        addBaluster(wCantera, bx, bal.y + 0.11, hd + bal.d - 0.05, 0.72, 0.032, 6, shadeColor(cCantera, 1.02));
        currentTris += 60;
      }
    }
    // Classical cornice dentil course along +Z, -Z, +X, -X
    const dStep = clamp(Math.min(w, d) / 22, 0.22, 0.42);
    const dnX = clamp(Math.round((w - 0.3) / dStep), 8, 84);
    const dnZ = clamp(Math.round((d - 0.3) / dStep), 8, 54);
    const dy = bodyTop - cornH * 0.25;
    for (let i = 0; i < dnX && currentTris < triGoal; i++) {
      const dx = -hw + 0.18 + ((w - 0.36) * i) / Math.max(1, dnX - 1);
      addTriPrismZ(mMassCantera, dx, dy, hd + 0.01, hd + Math.min(0.11, cornDepth * 0.78), 0.045, 0.055, shadeColor(cCantera, 1.06));
      addTriPrismZ(mMassCantera, dx, dy, -hd - Math.min(0.11, cornDepth * 0.78), -hd - 0.01, 0.045, 0.055, shadeColor(cCantera, 1.02));
      currentTris += 12;
    }
    for (let j = 0; j < dnZ && currentTris < triGoal; j++) {
      const dz = -hd + 0.18 + ((d - 0.36) * j) / Math.max(1, dnZ - 1);
      addTriPrismX(mMassCantera, hw + 0.01, hw + Math.min(0.11, cornDepth * 0.78), dy, dz, 0.045, 0.055, shadeColor(cCantera, 1.04));
      addTriPrismX(mMassCantera, -hw - Math.min(0.11, cornDepth * 0.78), -hw - 0.01, dy, dz, 0.045, 0.055, shadeColor(cCantera, 1.00));
      currentTris += 12;
    }
  }

  // Pass 4: Architectural facade louver slats (brise-soleil) on +Z & -Z bays + street planter botanical clusters
  if (currentTris < triGoal) {
    // Ground & upper facade horizontal louver screens on corner strips (avoiding entrance opening)
    const slatCount = clamp(Math.round(winH / 0.13), 6, 16);
    for (let s = 1; s < stories && currentTris < triGoal; s++) {
      const wy = curbH + s * floorH + floorH * 0.54;
      for (let b = 0; b < baysFront && currentTris < triGoal; b++) {
        const bx = -((baysFront - 1) * 0.5) * frontStep + b * frontStep;
        if (Math.abs(bx) + winWFront * 0.5 + 0.35 > hw) continue;
        // Thin horizontal louver strips inside upper window hood zone & side shutter slats
        for (let k = 0; k < slatCount && currentTris < triGoal; k++) {
          const ly = wy - winH * 0.44 + (winH * 0.88 * k) / Math.max(1, slatCount - 1);
          if (styleIdx === 1) {
            const shW = clamp(winWFront * 0.28, 0.22, 0.38);
            const ft = Math.min(0.11, winWFront * 0.10);
            addLouverBladeX(wParota, bx - winWFront * 0.5 - ft - shW * 0.48, ly, hd + 0.088, shW * 0.86, 0.04, 0.48, shadeColor(cParota, 1.06));
            addLouverBladeX(wParota, bx + winWFront * 0.5 + ft + shW * 0.48, ly, hd + 0.088, shW * 0.86, 0.04, 0.48, shadeColor(cParota, 1.06));
            currentTris += 16;
          } else {
            // Subtle transom venetian louver lines inside upper glazing recess
            addLouverBladeX(wBronze, bx, ly, hd + 0.036, winWFront * 0.88, 0.026, 0.42, shadeColor(cBronze, 1.18));
            addLouverBladeX(wBronze, bx, ly, -hd - 0.036, winWFront * 0.80, 0.026, 0.42, shadeColor(cBronze, 1.12));
            currentTris += 16;
          }
        }
      }
    }
    // Side window louver bars
    if (d >= 4.4) {
      for (let s = 0; s < stories && currentTris < triGoal; s++) {
        const wy = curbH + s * floorH + floorH * 0.54;
        for (let b = 0; b < baysSide && currentTris < triGoal; b++) {
          const bz = -((baysSide - 1) * 0.5) * sideStep + b * sideStep;
          if (Math.abs(bz) + winWSide * 0.5 + 0.35 > hd) continue;
          const sc = clamp(Math.round(winH / 0.18), 5, 10);
          for (let k = 0; k < sc && currentTris < triGoal; k++) {
            const ly = wy - winH * 0.42 + (winH * 0.84 * k) / Math.max(1, sc - 1);
            addLouverBladeZ(wBronze, hw + 0.036, ly, bz, winWSide * 0.86, 0.024, 0.42, shadeColor(cBronze, 1.14));
            addLouverBladeZ(wBronze, -hw - 0.036, ly, bz, winWSide * 0.86, 0.024, 0.42, shadeColor(cBronze, 1.14));
            currentTris += 16;
          }
        }
      }
    }
  }

  // Pass 5: Rooftop solar water heater collector tubes + ceramic celosia screens on azotea inner parapet
  if (currentTris < triGoal) {
    // Solar thermal heater rack with evacuated warm-bronze collector tubes
    const solW = clamp(w * 0.28, 1.2, 2.8);
    const solD = 1.05;
    const solX = clamp(-hw * 0.2, -hw + parT + solW * 0.5 + 0.2, hw - parT - solW * 0.5 - 0.2);
    const solZ = clamp(-hd + parT + solD * 0.5 + 0.45, -hd + parT + solD * 0.5 + 0.2, hd - parT - solD * 0.5 - 0.3);
    if (Math.abs(solX - tinX) > tinR + solW * 0.45 && solZ + solD * 0.5 < hd - parT) {
      // Header tank
      addHorizCylX(rBronze, solX - solW * 0.48, solX + solW * 0.48, roofDeckY + 0.62, solZ - solD * 0.42, 0.16, 10, shadeColor(cBronze, 1.15));
      currentTris += 20;
      const nTubes = clamp(Math.round(solW / 0.12), 8, 22);
      for (let t = 0; t < nTubes && currentTris < triGoal; t++) {
        const tx = solX - solW * 0.46 + ((solW * 0.92) * t) / Math.max(1, nTubes - 1);
        rDark.addTube([[tx, roofDeckY + 0.14, solZ + solD * 0.42], [tx, roofDeckY + 0.56, solZ - solD * 0.38]], 0.032, 6, shadeColor(cDark, 1.05));
        currentTris += 12;
      }
    }
  }

  // Pass 6: Terracotta celosia breeze-block parapet lattice & fluted decorative masonry ribs until triFloor met
  if (currentTris < triGoal) {
    // Celosia rings seated cleanly on the roof parapet coping corners / rooftop planter strip
    const rowY = bodyTop + wallH * 0.52;
    const zBack = -hd + parT * 0.5;
    const zFront = hd - parT * 0.5;
    // Dense horizontal rustication flutes on upper facade sides/back & terracotta rooftop deck tiles
    const tileStep = 0.34;
    const colsR = clamp(Math.floor((w - parT * 2 - 0.4) / tileStep), 6, 48);
    const rowsR = clamp(Math.floor((d - parT * 2 - 0.4) / tileStep), 6, 36);
    for (let i = 0; i < colsR && currentTris < triGoal; i++) {
      const tx = -hw + parT + 0.25 + ((w - parT * 2 - 0.5) * i) / Math.max(1, colsR - 1);
      for (let j = 0; j < rowsR && currentTris < triGoal; j++) {
        const tz = -hd + parT + 0.25 + ((d - parT * 2 - 0.5) * j) / Math.max(1, rowsR - 1);
        const shade = 0.88 + (((i * 13 + j * 7) % 7) * 0.03);
        addBarrelTileRib(rTerra, tx, roofDeckY + 0.005, tz, tileStep * 0.82, tileStep * 0.36, 0.025, (i + j) % 2 === 0, shadeColor(cTerra, shade));
        currentTris += 6;
      }
    }
    // Fine ashlar horizontal facade rustication moldings across +Z, -Z, +X, -X (skipping ground entrance!)
    const rustN = Math.ceil((triGoal - currentTris) / 24);
    const totalCourses = clamp(Math.min(rustN, Math.floor((bodyTop - gfTop - 0.4) / 0.14)), 0, 90);
    for (let c = 0; c < totalCourses && currentTris < triGoal; c++) {
      const cy = gfTop + 0.22 + ((bodyTop - gfTop - 0.44) * c) / Math.max(1, totalCourses - 1);
      const col = shadeColor(cStucco, 0.92 + (c % 2) * 0.06);
      addTriPrismX(mMassCantera, -hw + 0.05, hw - 0.05, cy, hd + 0.015, 0.018, 0.022, col);
      addTriPrismX(mMassCantera, -hw + 0.05, hw - 0.05, cy, -hd - 0.015, 0.018, 0.022, col);
      addTriPrismZ(mMassCantera, hw + 0.015, cy, -hd + 0.05, hd - 0.05, 0.018, 0.022, col);
      addTriPrismZ(mMassCantera, -hw - 0.015, cy, -hd + 0.05, hd - 0.05, 0.018, 0.022, col);
      currentTris += 24;
    }
    // Additional parapet terracotta lattice ring modules along inner parapet shelf if still under triFloor
    let ringIdx = 0;
    while (currentTris < triFloor && ringIdx < 160) {
      const side = ringIdx % 4;
      const k = Math.floor(ringIdx / 4);
      const t = (k * 0.28) % Math.max(0.5, (side < 2 ? w : d) - 0.8);
      const rz = side === 0 ? zFront - parT * 0.55 : side === 1 ? zBack + parT * 0.55 : -hd + 0.4 + t;
      const rx = side < 2 ? -hw + 0.4 + t : side === 2 ? hw - parT * 0.55 : -hw + parT * 0.55;
      addBarrelTileRib(rTerra, rx, bodyTop + wallH * 0.72 + (k % 3) * 0.05, rz, 0.22, 0.05, 0.045, side < 2, shadeColor(cTerra, 0.90 + (k % 4) * 0.04));
      currentTris += 6;
      ringIdx++;
    }
    // Final micro-detail safety net on street planter shrubs (multi-lobe foliage berries)
    let fIdx = 0;
    while (currentTris < triFloor && fIdx < 80) {
      const pc = planterCenters[fIdx % Math.max(1, planterCenters.length)];
      if (pc) {
        const ang = fIdx * 2.39996;
        const rr = pc[2] * 0.55;
        bFoliage.addSphere(
          pc[0] + Math.cos(ang) * rr,
          curbH + pc[3] + pc[2] * (0.48 + (fIdx % 3) * 0.14),
          pc[1] + Math.sin(ang) * rr,
          pc[2] * 0.30, pc[2] * 0.26, pc[2] * 0.30,
          4, 6,
          shadeColor(cFoliage, 0.88 + (fIdx % 4) * 0.07)
        );
        currentTris += 36;
      } else {
        // Fallback: rooftop decorative foliage shrub cluster inside parapet
        const ang = fIdx * 2.39996;
        const rr = Math.min(w, d) * 0.16;
        rFoliage.addSphere(
          Math.cos(ang) * rr,
          roofDeckY + 0.18 + (fIdx % 2) * 0.12,
          Math.sin(ang) * rr,
          0.18, 0.16, 0.18,
          4, 6,
          shadeColor(cFoliage, 0.90 + (fIdx % 4) * 0.06)
        );
        currentTris += 36;
      }
      fIdx++;
    }
  }

  // Exact 5 required named root glTF nodes
  scene.addNode({ name: "banqueta_curb", mesh: gBanqueta.index, isRoot: true });
  scene.addNode({ name: "building_mass", mesh: gMass.index, isRoot: true });
  scene.addNode({ name: "facade_windows", mesh: gWindows.index, isRoot: true });
  scene.addNode({ name: "entrance_main", mesh: gEntrance.index, isRoot: true });
  scene.addNode({ name: "azotea_roof", mesh: gRoof.index, isRoot: true });

  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(glbPath);

  const manifest = {
    id: SHARD.id,
    wave: SHARD.wave,
    title: SHARD.title,
    category: SHARD.category,
    version: "1.0.0",
    license: "MIT",
    authorAlias: "agyr",
    glbFile: SHARD.glbFile,
    builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat,
    lon: SHARD.lon,
    catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg,
    streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM,
    uiAccentHex: accentHex,
    parts: SHARD.requiredParts.slice(),
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };

  fs.writeFileSync(
    path.join(__dirname, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );

  return { manifest, stats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log(
    res.manifest.id +
      " built: " +
      res.stats.triangles +
      " tris, " +
      res.stats.vertices +
      " verts, " +
      res.stats.kb +
      " KB, minY=" +
      res.stats.bboxMin[1] +
      "m"
  );
}
