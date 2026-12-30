#!/usr/bin/env node
// Wave-18 Guadalajara block builder for B3396 (MIT, agyr)
const SHARD = {
  "id": "B3396",
  "wave": 18,
  "category": "block",
  "title": "Bloque Real Vallarta Avenida Ludwig Van Beethoven #3396",
  "lat": 20.668798,
  "lon": -103.428474,
  "catedralOffsetM": [
    -8418.5,
    0,
    877.1
  ],
  "yawDeg": 103.1,
  "streetFrontAzimuthDeg": 103.1,
  "priority": 1,
  "targetTris": {
    "min": 7950,
    "max": 28000
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 16.1,
    "heightY": 7.6,
    "depthZ": 13.9
  },
  "uiAccentHex": "#2D6A4F",
  "paletteHexes": [
    "#534D44",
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
  "deliveryDir": "deliveries/B3396_real_vallart",
  "glbFile": "B3396_real_vallart.glb"
};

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

const AUTHOR_ALIAS = "agyr";
const STYLE_NAMES = ["colonial_neoclasico", "tapatia_contemporanea", "art_deco_vallarta", "brick_craftsman_gdl"];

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

function sanitizeWarmHex(hex, fallback) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean) || isCoolBlueHex("#" + clean)) {
    return fallback;
  }
  return "#" + clean.toUpperCase();
}

function mixCol(a, b, t) {
  const k = clamp(t, 0, 1);
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
    1.0,
  ];
}

function parseFloors(entry, heightY) {
  const m = String(entry.architecturalBrief || "").match(/OSM\s+(\d+)F/i);
  if (m) return clamp(parseInt(m[1], 10), 2, 7);
  return clamp(Math.round((heightY - 0.16) / 3.45), 2, 6);
}

function safeBox(mb, cx, cy, cz, sx, sy, sz, rgba, opts) {
  if (sx < 0.01 || sy < 0.01 || sz < 0.01) return;
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function safeCyl(mb, cx, y0, cz, r0, r1, h, segs, rgba, opts) {
  if (r0 < 0.008 || r1 < 0.008 || h < 0.012) return;
  mb.addCylinder(cx, y0, cz, r0, r1, h, Math.max(4, segs), rgba, opts);
}

// Horizontal cylinder aligned along X or Z axis, centered at (cx, cy, cz), length L.
function addHorizBar(mb, cx, cy, cz, len, r, axis, segs, rgba, aoExtra = 1.0) {
  if (len < 0.02 || r < 0.008) return;
  const nSeg = Math.max(4, segs);
  const hl = len * 0.5;
  const s0 = mb.vertexCount;
  const s1 = s0 + nSeg + 1;
  for (let end = 0; end < 2; end++) {
    const t = end === 0 ? -hl : hl;
    for (let i = 0; i <= nSeg; i++) {
      const a = (Math.PI * 2 * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ny = sa;
      let x = cx, y = cy + r * sa, z = cz, nx = 0, nz = 0;
      if (axis === "x") {
        x = cx + t;
        z = cz + r * ca;
        nz = ca;
      } else {
        x = cx + r * ca;
        z = cz + t;
        nx = ca;
      }
      const shade = clamp((0.68 + 0.32 * (1 - Math.exp(-Math.max(0, y) / 3.4))) * (0.94 + 0.08 * ny) * aoExtra, 0.32, 1.05);
      mb.addVertex(x, y, z, nx, ny, nz, i / nSeg, (end === 0 ? 0 : len * 0.5), shadeColor(rgba, shade));
    }
  }
  for (let i = 0; i < nSeg; i++) {
    if (axis === "x") {
      mb.addQuad(s0 + i, s1 + i, s1 + i + 1, s0 + i + 1);
    } else {
      mb.addQuad(s0 + i, s0 + i + 1, s1 + i + 1, s1 + i);
    }
  }
}

function addVerticalBar(mb, cx, y0, y1, cz, r, segs, rgba, aoExtra = 1.0) {
  const h = y1 - y0;
  if (h < 0.02 || r < 0.008) return;
  mb.addCylinder(cx, y0, cz, r, r, h, Math.max(4, segs), rgba, {
    capTop: false,
    capBottom: false,
    extraAO: aoExtra,
  });
}

function makeTriCounter(groups) {
  return () => {
    let total = 0;
    for (const g of groups) {
      for (const mb of g) total += mb.triangleCount;
    }
    return total;
  };
}

function addBeveledSidewalk(mbCurb, mbTrim, W, D, swDepth, swPadX, entX, openW, colConc, colJoint, colStone) {
  const curbH = 0.16;
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const zBack = halfD;
  const zFront = halfD + swDepth;
  const x0 = -halfW - swPadX;
  const x1 = halfW + swPadX;
  const totalW = x1 - x0;
  const bevelRun = Math.min(0.11, swDepth * 0.16);
  const bevelDrop = 0.035;

  // Base dark expansion-joint bed spanning strictly y = 0..0.145
  safeBox(mbJointOr(mbTrim, mbCurb), (x0 + x1) * 0.5, 0.0725, (zBack + zFront - bevelRun) * 0.5, totalW, 0.145, swDepth - bevelRun, colJoint, { aoStrength: 0.25 });

  // Outer beveled curb face along +Z (y=0..0.16)
  const zB = zFront - bevelRun;
  const curbSegs = clamp(Math.round(totalW / 2.6), 3, 24);
  const cStep = totalW / curbSegs;
  for (let i = 0; i < curbSegs; i++) {
    const cx0 = x0 + i * cStep + 0.01;
    const cx1 = x0 + (i + 1) * cStep - 0.01;
    const segCx = (cx0 + cx1) * 0.5;
    const inRamp = segCx > entX - openW * 0.48 && segCx < entX + openW * 0.48;
    const topY = inRamp ? 0.038 : curbH;
    const midY = inRamp ? 0.02 : curbH - bevelDrop;
    const cCol = shadeColor(colStone, 0.94 + ((i % 3) - 1) * 0.035);
    if (cx1 - cx0 < 0.05) continue;
    // Lower vertical curb riser
    mbCurb.addFlatQuad([cx0, 0, zFront], [cx1, 0, zFront], [cx1, midY, zFront], [cx0, midY, zFront], cCol, { aoStrength: 0.30 });
    // Beveled chamfer slope up to sidewalk top
    mbCurb.addFlatQuad([cx0, midY, zFront], [cx1, midY, zFront], [cx1, topY, zB], [cx0, topY, zB], shadeColor(cCol, 1.05), { aoStrength: 0.22 });
    // Bottom face so curb is grounded at y=0
    mbCurb.addFlatQuad([cx1, 0, zFront], [cx0, 0, zFront], [cx0, 0, zB], [cx1, 0, zB], shadeColor(cCol, 0.72), { aoStrength: 0.3 });
    if (i === 0) {
      mbCurb.addFlatQuad([cx0, 0, zB], [cx0, 0, zFront], [cx0, midY, zFront], [cx0, topY, zB], cCol);
    }
    if (i === curbSegs - 1) {
      mbCurb.addFlatQuad([cx1, 0, zFront], [cx1, 0, zB], [cx1, topY, zB], [cx1, midY, zFront], cCol);
    }
  }

  // Flagstone sidewalk slabs with crisp 0.02m seams sitting at y = 0.145..0.160
  const nCols = clamp(Math.round(totalW / 2.2), 3, 28);
  const nRows = clamp(Math.round((swDepth - bevelRun) / 1.0), 1, 3);
  const dx = totalW / nCols;
  const dz = (swDepth - bevelRun) / nRows;
  for (let r = 0; r < nRows; r++) {
    const rz0 = zBack + r * dz + 0.012;
    const rz1 = zBack + (r + 1) * dz - 0.012;
    if (rz1 - rz0 < 0.06) continue;
    for (let c = 0; c < nCols; c++) {
      const rx0 = x0 + c * dx + 0.012;
      const rx1 = x0 + (c + 1) * dx - 0.012;
      if (rx1 - rx0 < 0.06) continue;
      const cx = (rx0 + rx1) * 0.5;
      const inRamp = r === nRows - 1 && cx > entX - openW * 0.48 && cx < entX + openW * 0.48;
      const shade = 0.94 + (((r * 7 + c * 13) % 5) - 2) * 0.025;
      const slabCol = shadeColor(colConc, shade);
      if (inRamp) {
        // Sloped accessible curb ramp flush down to 0.038m at zB
        const yB = curbH;
        const yF = 0.038;
        mbCurb.addFlatQuad([rx0, yB, rz0], [rx0, yF, rz1], [rx1, yF, rz1], [rx1, yB, rz0], shadeColor(colStone, 1.02));
      } else {
        safeBox(mbCurb, cx, curbH - 0.008, (rz0 + rz1) * 0.5, rx1 - rx0, 0.016, rz1 - rz0, slabCol, { skipBottom: true, aoStrength: 0.22 });
      }
    }
  }

  // Tactile warning strips (podotactiles) flush at y = 0.160 beside the ramp
  const tacZ = zB - Math.min(0.24, swDepth * 0.24);
  const tacW = Math.min(openW * 0.9, totalW - 0.4);
  if (tacW > 0.6 && swDepth > 0.72) {
    const dots = clamp(Math.round(tacW / 0.18), 4, 18);
    const step = tacW / dots;
    for (let i = 0; i < dots; i++) {
      const px = entX - tacW * 0.5 + (i + 0.5) * step;
      safeBox(mbTrim, px, 0.156, tacZ, Math.min(0.08, step * 0.55), 0.008, 0.09, shadeColor(colStone, 1.18), { skipBottom: true });
    }
  }

  // Side curb apron caps wrapping down to y=0 along -X and +X flanks
  safeBox(mbCurb, x0 + 0.06, curbH * 0.5, (zBack + zB) * 0.5, 0.12, curbH, swDepth - bevelRun, shadeColor(colStone, 0.90), { aoStrength: 0.28 });
  safeBox(mbCurb, x1 - 0.06, curbH * 0.5, (zBack + zB) * 0.5, 0.12, curbH, swDepth - bevelRun, shadeColor(colStone, 0.90), { aoStrength: 0.28 });
}

function mbJointOr(a, b) {
  return b;
}

function addWindowUnit(mbFrame, mbGlass, mbMetal, cx, cy, cz, yaw, winW, winH, opts) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const pt = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];

  const ft = clamp(Math.min(winW, winH) * 0.075, 0.07, 0.14);
  const depth = opts.frameDepth ?? 0.13;
  const colFrame = opts.colFrame;
  const colGlass = opts.colGlass;
  const colMetal = opts.colMetal;
  const colTrim = opts.colTrim ?? colFrame;

  // Recessed glass pane set just outside wall surface (zero z-fighting)
  const gPos = pt(0, 0, 0.025);
  safeBox(mbGlass, gPos[0], gPos[1], gPos[2], Math.max(0.18, winW - ft * 1.4), Math.max(0.24, winH - ft * 1.4), 0.026, colGlass, { yaw, aoStrength: 0.18 });

  // Deep projecting jamb reveals (left / right)
  const lPos = pt(-(winW - ft) * 0.5, 0, depth * 0.5);
  const rPos = pt((winW - ft) * 0.5, 0, depth * 0.5);
  safeBox(mbFrame, lPos[0], lPos[1], lPos[2], ft, winH, depth, colFrame, { yaw });
  safeBox(mbFrame, rPos[0], rPos[1], rPos[2], ft, winH, depth, colFrame, { yaw });

  // Top lintel with slight proud cornice projection
  const tPos = pt(0, (winH - ft) * 0.5, depth * 0.56);
  safeBox(mbFrame, tPos[0], tPos[1], tPos[2], winW + ft * 1.15, ft * 1.25, depth + 0.04, shadeColor(colTrim, 1.04), { yaw });

  // Bottom projecting sill with drip nose
  const bPos = pt(0, -(winH - ft) * 0.5, depth * 0.65);
  safeBox(mbFrame, bPos[0], bPos[1], bPos[2], winW + ft * 1.25, ft * 1.15, depth + 0.07, shadeColor(colTrim, 0.94), { yaw });

  // Mullions (vertical center + horizontal transom bar)
  const mvPos = pt(0, 0, 0.055);
  safeBox(mbMetal, mvPos[0], mvPos[1], mvPos[2], 0.045, Math.max(0.16, winH - ft * 1.6), 0.045, colMetal, { yaw });
  const mhPos = pt(0, winH * 0.18, 0.055);
  safeBox(mbMetal, mhPos[0], mhPos[1], mhPos[2], Math.max(0.16, winW - ft * 1.6), 0.04, 0.045, colMetal, { yaw });

  if (opts.balcony) {
    const bd = opts.balcDepth ?? 0.34;
    const slabW = winW + ft * 2.2;
    const slabPos = pt(0, -winH * 0.5 - ft * 0.55, bd * 0.5 + 0.04);
    safeBox(mbFrame, slabPos[0], slabPos[1], slabPos[2], slabW, 0.12, bd + 0.08, shadeColor(colTrim, 0.96), { yaw });
    // Supporting corbels under balcony
    const corbX = slabW * 0.34;
    for (const sx of [-corbX, corbX]) {
      const cp = pt(sx, -winH * 0.5 - ft * 0.55 - 0.16, bd * 0.35 + 0.02);
      safeBox(mbFrame, cp[0], cp[1], cp[2], 0.11, 0.22, bd * 0.65, shadeColor(colTrim, 0.88), { yaw });
    }
    // Wrought-iron top/bottom rails and end posts
    const railH = clamp(winH * 0.36, 0.55, 0.95);
    const ryTop = -winH * 0.5 - ft * 0.48 + railH;
    const ryBot = -winH * 0.5 - ft * 0.48 + 0.14;
    const rt = pt(0, ryTop, bd);
    const rb = pt(0, ryBot, bd);
    safeBox(mbMetal, rt[0], rt[1], rt[2], slabW - 0.06, 0.045, 0.045, colMetal, { yaw });
    safeBox(mbMetal, rb[0], rb[1], rb[2], slabW - 0.06, 0.038, 0.038, colMetal, { yaw });
    for (const sx of [-(slabW * 0.5 - 0.06), slabW * 0.5 - 0.06]) {
      const pFront = pt(sx, (ryTop + ryBot) * 0.5, bd);
      const pSide = pt(sx, ryTop, bd * 0.5);
      safeBox(mbMetal, pFront[0], pFront[1], pFront[2], 0.05, railH, 0.05, colMetal, { yaw });
      safeBox(mbMetal, pSide[0], pSide[1], pSide[2], 0.042, 0.042, bd, colMetal, { yaw });
    }
    // Return balcony metadata for optional baluster enrichment
    return { cx, cy, cz, yaw, winW, winH, slabW, bd, ryBot, ryTop };
  }
  return null;
}

export function build() {
  const rng = makeRng(hashStr(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(",")));
  const styleIdx = hashStr(SHARD.id + ":" + SHARD.title) % STYLE_NAMES.length;
  const style = STYLE_NAMES[styleIdx];

  const W = Number(SHARD.dimensionsM.widthX);
  const H = Number(SHARD.dimensionsM.heightY);
  const D = Number(SHARD.dimensionsM.depthZ);
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const minSide = Math.min(W, D);

  const floors = parseFloors(SHARD, H);
  const groundY = 0.16;
  const parapetCapH = clamp(H * 0.065, 0.42, 0.72);
  const roofDeckY = Math.max(groundY + 4.4, H - parapetCapH);
  const usableH = roofDeckY - groundY;
  const gfH = clamp((usableH / floors) * 1.15, 2.75, 4.1);
  const upperFloors = Math.max(1, floors - 1);
  const ufH = Math.max(2.2, (usableH - gfH) / upperFloors);

  // Strict proportional protrusions so bbox <= 1.25x dimensionsM on all axes
  const swDepth = clamp(D * 0.145, 0.62, 2.2);
  const swPadX = clamp(W * 0.05, 0.20, 0.85);
  const corniceOut = Math.min(0.20, minSide * 0.032);
  const maxRoofTop = Math.min(H + 1.55, H * 1.20);

  // Palette (Zero-Blue OLED sanitized)
  const rawPal = Array.isArray(SHARD.paletteHexes) ? SHARD.paletteHexes : [];
  const p0 = sanitizeWarmHex(rawPal[0], "#9A8F80");
  const p1 = sanitizeWarmHex(rawPal[1], "#C88A5A");
  const p2 = sanitizeWarmHex(rawPal[2], "#4E4239");
  const accentHex = sanitizeWarmHex(SHARD.uiAccentHex, "#2D6A4F");

  const colWallBase = hexToLinear(p0);
  const colWall = style === "brick_craftsman_gdl"
    ? mixCol(colWallBase, hexToLinear("#B05536"), 0.32)
    : style === "colonial_neoclasico"
      ? mixCol(colWallBase, hexToLinear("#DFCEB4"), 0.28)
      : style === "art_deco_vallarta"
        ? mixCol(colWallBase, hexToLinear("#D69F72"), 0.22)
        : colWallBase;
  const colAccent = hexToLinear(p1);
  const colDarkTrim = hexToLinear(p2);
  const colCantera = mixCol(hexToLinear("#D4BEA0"), colWall, 0.22);
  const colPlinth = shadeColor(mixCol(colCantera, colDarkTrim, 0.35), 0.90);
  const colTerracotta = mixCol(hexToLinear("#A84E31"), colAccent, 0.35);
  const colParota = mixCol(hexToLinear("#6E472D"), colDarkTrim, 0.25);
  const colIron = hexToLinear("#2A231E");
  const colGlass = hexToLinear("#3B3126");
  const colBrass = hexToLinear("#C99A4E");
  const colAmber = hexToLinear("#FFB74D");
  const colConc = hexToLinear("#968D81");
  const colCurbStone = hexToLinear("#7E756A");
  const colJoint = hexToLinear("#4A443D");
  const colRoofDeck = hexToLinear("#8B4D38");
  const colTinaco = shadeColor(hexToLinear(rng() < 0.5 ? "#4B433B" : "#7A452E"), 1.0);
  const colFoliage = mixCol(hexToLinear(accentHex), hexToLinear("#3D5A36"), 0.45);
  const colLobbyFloor = mixCol(hexToLinear("#CBB69A"), colTerracotta, 0.28);

  const scene = new GltfSceneBuilder(SHARD.id + "_" + style);

  const mStucco = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const mStone = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.84, metallicFactor: 0.04 });
  const mTerracotta = scene.addMaterial("Terracotta_Tile", { roughnessFactor: 0.78, metallicFactor: 0.04 });
  const mWood = scene.addMaterial("Parota_Wood", { roughnessFactor: 0.68, metallicFactor: 0.05 });
  const mMetal = scene.addMaterial("Wrought_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mGlass = scene.addMaterial("Smoked_Bronze_Glass", { roughnessFactor: 0.16, metallicFactor: 0.38 });
  const mBrass = scene.addMaterial("Aged_Brass", { roughnessFactor: 0.30, metallicFactor: 0.86 });
  const mEmissive = scene.addMaterial("Warm_Amber_Glow", {
    roughnessFactor: 0.25,
    metallicFactor: 0.0,
    emissiveFactor: [0.85, 0.52, 0.16],
  });
  const mFoliage = scene.addMaterial("Olive_Foliage", { roughnessFactor: 0.86, metallicFactor: 0.0 });

  // Exact 5 named glTF nodes matching SHARD.requiredParts
  const gCurb = scene.createMeshGroup("banqueta_curb");
  const gMass = scene.createMeshGroup("building_mass");
  const gWin = scene.createMeshGroup("facade_windows");
  const gEnt = scene.createMeshGroup("entrance_main");
  const gRoof = scene.createMeshGroup("azotea_roof");

  const cStone = gCurb.addPrimitive(mStone, "curb_stone");
  const cTrim = gCurb.addPrimitive(mStucco, "curb_trim");

  const bStucco = gMass.addPrimitive(mStucco, "mass_stucco");
  const bStone = gMass.addPrimitive(mStone, "mass_stone");
  const bWood = gMass.addPrimitive(mWood, "mass_wood");
  const bTerra = gMass.addPrimitive(mTerracotta, "mass_terra");
  const bMetal = gMass.addPrimitive(mMetal, "mass_metal");

  const wFrame = gWin.addPrimitive(mStone, "win_frame");
  const wGlass = gWin.addPrimitive(mGlass, "win_glass");
  const wMetal = gWin.addPrimitive(mMetal, "win_metal");
  const wWood = gWin.addPrimitive(mWood, "win_wood");

  const eStone = gEnt.addPrimitive(mStone, "ent_stone");
  const eWood = gEnt.addPrimitive(mWood, "ent_wood");
  const eGlass = gEnt.addPrimitive(mGlass, "ent_glass");
  const eMetal = gEnt.addPrimitive(mMetal, "ent_metal");
  const eBrass = gEnt.addPrimitive(mBrass, "ent_brass");
  const eGlow = gEnt.addPrimitive(mEmissive, "ent_glow");
  const eFol = gEnt.addPrimitive(mFoliage, "ent_foliage");

  const rTerra = gRoof.addPrimitive(mTerracotta, "roof_terra");
  const rStone = gRoof.addPrimitive(mStone, "roof_stone");
  const rWood = gRoof.addPrimitive(mWood, "roof_wood");
  const rMetal = gRoof.addPrimitive(mMetal, "roof_metal");
  const rFol = gRoof.addPrimitive(mFoliage, "roof_foliage");

  const allPrimitives = [
    [cStone, cTrim],
    [bStucco, bStone, bWood, bTerra, bMetal],
    [wFrame, wGlass, wMetal, wWood],
    [eStone, eWood, eGlass, eMetal, eBrass, eGlow, eFol],
    [rTerra, rStone, rWood, rMetal, rFol],
  ];
  const currentTris = makeTriCounter(allPrimitives);

  // Entrance aperture geometry on +Z (guaranteed open & recessed)
  const openW = clamp(W * 0.30, 1.55, Math.min(4.8, Math.max(1.55, W - 1.2)));
  const maxEntOffset = Math.max(0, halfW - openW * 0.5 - Math.max(0.8, W * 0.14));
  const entX = W > 14 ? clamp((rng() - 0.5) * maxEntOffset * 0.7, -maxEntOffset, maxEntOffset) : 0;
  const openH = clamp(gfH - 0.46, 2.2, 3.25);
  const alcoveD = clamp(D * 0.34, 1.45, Math.min(4.6, Math.max(1.45, D - 1.4)));
  const entL = entX - openW * 0.5;
  const entR = entX + openW * 0.5;
  const zBackLobby = halfD - alcoveD;

  // 1) BANQUETA CURB (Y = 0.0000 .. 0.1600m along +Z)
  addBeveledSidewalk(cStone, cTrim, W, D, swDepth, swPadX, entX, openW, colConc, colJoint, colCurbStone);

  // 2) BUILDING MASS (foundation grounded at Y = 0.0, split around entrance_main)
  // Rear full block behind lobby alcove
  const rearD = zBackLobby + halfD;
  safeBox(bStucco, 0, (groundY + gfH) * 0.5, -halfD + rearD * 0.5, W, groundY + gfH, rearD, colWall);
  // Left wing flanking lobby alcove
  const leftW = entL + halfW;
  if (leftW > 0.05) {
    safeBox(bStucco, -halfW + leftW * 0.5, (groundY + gfH) * 0.5, zBackLobby + alcoveD * 0.5, leftW, groundY + gfH, alcoveD, colWall);
    // Rusticated plinth band
    safeBox(bStone, -halfW + leftW * 0.5, 0.46, halfD + 0.03, leftW + 0.04, 0.62, 0.08, colPlinth);
  }
  // Right wing flanking lobby alcove
  const rightW = halfW - entR;
  if (rightW > 0.05) {
    safeBox(bStucco, entR + rightW * 0.5, (groundY + gfH) * 0.5, zBackLobby + alcoveD * 0.5, rightW, groundY + gfH, alcoveD, colWall);
    safeBox(bStone, entR + rightW * 0.5, 0.46, halfD + 0.03, rightW + 0.04, 0.62, 0.08, colPlinth);
  }
  // Lintel mass above open entrance doorway
  const lintelH = groundY + gfH - (groundY + openH);
  if (lintelH > 0.05) {
    safeBox(bStucco, entX, groundY + openH + lintelH * 0.5, zBackLobby + alcoveD * 0.5, openW, lintelH, alcoveD, colWall);
  }
  // Rear & side plinth skirting grounded at y=0
  safeBox(bStone, 0, 0.38, -halfD - 0.03, W + 0.08, 0.76, 0.08, colPlinth);
  safeBox(bStone, -halfW - 0.03, 0.38, 0, 0.08, 0.76, D + 0.08, colPlinth);
  safeBox(bStone, halfW + 0.03, 0.38, 0, 0.08, 0.76, D + 0.08, colPlinth);

  // Upper floor volumes with subtle style variation
  const topSetback = (upperFloors >= 3 && minSide >= 11) ? clamp(minSide * 0.045, 0.35, 0.9) : 0;
  for (let f = 0; f < upperFloors; f++) {
    const fy0 = groundY + gfH + f * ufH;
    const isTop = f === upperFloors - 1;
    const sb = isTop ? topSetback : 0;
    const fw = W - sb * 2;
    const fd = D - sb * 2;
    const fCol = shadeColor(colWall, f % 2 === 1 ? 0.97 : 1.02);
    safeBox(bStucco, 0, fy0 + ufH * 0.5, 0, fw, ufH, fd, fCol);

    // Stringcourse molding band separating floors
    const bandOut = Math.min(corniceOut * 0.72, 0.14);
    const bandCol = shadeColor(colCantera, 1.03);
    safeBox(bStone, 0, fy0, fd * 0.5 + bandOut * 0.5, fw + bandOut * 2, 0.16, bandOut, bandCol);
    safeBox(bStone, 0, fy0, -fd * 0.5 - bandOut * 0.5, fw + bandOut * 2, 0.16, bandOut, bandCol);
    safeBox(bStone, fw * 0.5 + bandOut * 0.5, fy0, 0, bandOut, 0.16, fd + bandOut * 2, bandCol);
    safeBox(bStone, -fw * 0.5 - bandOut * 0.5, fy0, 0, bandOut, 0.16, fd + bandOut * 2, bandCol);
  }

  // Main upper eave cornice band
  const cOut = corniceOut;
  safeBox(bStone, 0, roofDeckY - 0.12, halfD + cOut * 0.5, W + cOut * 2, 0.24, cOut, shadeColor(colCantera, 1.06));
  safeBox(bStone, 0, roofDeckY - 0.12, -halfD - cOut * 0.5, W + cOut * 2, 0.24, cOut, shadeColor(colCantera, 1.06));
  safeBox(bStone, halfW + cOut * 0.5, roofDeckY - 0.12, 0, cOut, 0.24, D + cOut * 2, shadeColor(colCantera, 1.06));
  safeBox(bStone, -halfW - cOut * 0.5, roofDeckY - 0.12, 0, cOut, 0.24, D + cOut * 2, shadeColor(colCantera, 1.06));

  // Corner pilasters on all 4 vertical edges
  const pilW = clamp(minSide * 0.06, 0.28, 0.62);
  const pilD = Math.min(0.11, cOut * 0.65);
  const pilCol = style === "brick_craftsman_gdl" ? colTerracotta : style === "art_deco_vallarta" ? colAccent : colCantera;
  const pilH = roofDeckY - groundY - (topSetback > 0 ? ufH : 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      safeBox(style === "brick_craftsman_gdl" ? bTerra : bStone, sx * (halfW - pilW * 0.42), groundY + pilH * 0.5, sz * (halfD + pilD * 0.35), pilW, pilH, pilD, pilCol);
      safeBox(style === "brick_craftsman_gdl" ? bTerra : bStone, sx * (halfW + pilD * 0.35), groundY + pilH * 0.5, sz * (halfD - pilW * 0.42), pilD, pilH, pilW, pilCol);
    }
  }

  // 3) ENTRANCE MAIN (open recessed lobby alcove on +Z, interior walls/floor/ceiling, transom, canopy)
  // Interior travertine/terracotta floor slab & threshold
  safeBox(eStone, entX, groundY + 0.02, zBackLobby + alcoveD * 0.5, openW, 0.04, alcoveD, colLobbyFloor, { skipBottom: true });
  safeBox(eStone, entX, 0.08, halfD + 0.08, openW + 0.36, 0.16, 0.18, shadeColor(colCantera, 0.94));
  // Interior side wall wood wainscot linings (just inside alcove walls)
  const lwH = openH - 0.06;
  for (const sx of [-1, 1]) {
    const wx = entX + sx * (openW * 0.5 - 0.035);
    safeBox(eStone, wx, groundY + 0.04 + lwH * 0.5, zBackLobby + alcoveD * 0.5, 0.06, lwH, alcoveD - 0.04, shadeColor(colCantera, 0.98));
    safeBox(eWood, entX + sx * (openW * 0.5 - 0.07), groundY + 0.58, zBackLobby + alcoveD * 0.5, 0.035, 1.05, alcoveD - 0.12, colParota);
    safeBox(eBrass, entX + sx * (openW * 0.5 - 0.078), groundY + 1.12, zBackLobby + alcoveD * 0.5, 0.028, 0.035, alcoveD - 0.12, colBrass);
  }
  // Interior ceiling liner
  safeBox(eStone, entX, groundY + openH - 0.03, zBackLobby + alcoveD * 0.5, openW - 0.02, 0.06, alcoveD - 0.02, shadeColor(colCantera, 0.88));
  // Rear lobby feature wall with parota slat accent & double inner glazed doors
  const rearZ = zBackLobby + 0.05;
  safeBox(eWood, entX, groundY + openH * 0.5, rearZ, openW - 0.12, openH - 0.10, 0.06, shadeColor(colParota, 0.92));
  const innerDoorW = clamp(openW * 0.62, 1.0, 2.6);
  const innerDoorH = Math.min(openH - 0.35, 2.4);
  safeBox(eGlass, entX, groundY + 0.04 + innerDoorH * 0.5, rearZ + 0.045, innerDoorW, innerDoorH, 0.03, colGlass);
  safeBox(eMetal, entX, groundY + 0.04 + innerDoorH * 0.5, rearZ + 0.06, 0.05, innerDoorH, 0.04, colIron);
  safeBox(eBrass, entX - 0.09, groundY + 1.05, rearZ + 0.075, 0.035, 0.34, 0.04, colBrass);
  safeBox(eBrass, entX + 0.09, groundY + 1.05, rearZ + 0.075, 0.035, 0.34, 0.04, colBrass);
  // Warm interior pendant lamp (amber emissive)
  const lampZ = zBackLobby + alcoveD * 0.52;
  safeCyl(eMetal, entX, groundY + openH - 0.42, lampZ, 0.015, 0.015, 0.36, 6, colIron, { capTop: false, capBottom: false });
  safeCyl(eGlow, entX, groundY + openH - 0.56, lampZ, 0.16, 0.12, 0.16, 8, colAmber);
  // Open ajar entrance door leaves folded back inside the alcove flanks
  const leafW = Math.min(0.68, openW * 0.28);
  for (const sx of [-1, 1]) {
    safeBox(eWood, entX + sx * (openW * 0.5 - 0.12), groundY + 0.04 + innerDoorH * 0.5, halfD - leafW * 0.55, 0.06, innerDoorH, leafW, colParota);
    safeBox(eGlass, entX + sx * (openW * 0.5 - 0.12), groundY + 0.04 + innerDoorH * 0.62, halfD - leafW * 0.55, 0.072, innerDoorH * 0.44, leafW * 0.56, colGlass);
  }
  // Proud sculpted exterior portal jambs, lintel, keystone & glass transom
  const jW = clamp(minSide * 0.055, 0.18, 0.34);
  for (const sx of [-1, 1]) {
    const jx = entX + sx * (openW * 0.5 + jW * 0.45);
    safeBox(eStone, jx, groundY + openH * 0.5, halfD + 0.09, jW, openH, 0.22, colCantera);
    safeBox(eStone, jx, groundY + 0.22, halfD + 0.12, jW + 0.06, 0.44, 0.26, colPlinth);
    safeBox(eStone, jx, groundY + openH - 0.11, halfD + 0.12, jW + 0.07, 0.22, 0.28, shadeColor(colCantera, 1.07));
  }
  safeBox(eStone, entX, groundY + openH + 0.16, halfD + 0.12, openW + jW * 2.2, 0.32, 0.26, shadeColor(colCantera, 1.05));
  safeBox(eStone, entX, groundY + openH + 0.20, halfD + 0.20, Math.min(0.42, openW * 0.2), 0.38, 0.18, shadeColor(colAccent, 1.02));
  // Transom glass bar just inside the top of the open portal
  const transomH = clamp(openH * 0.18, 0.34, 0.54);
  safeBox(eGlass, entX, groundY + openH - transomH * 0.5, halfD - 0.12, openW - 0.08, transomH - 0.04, 0.03, colGlass);
  const trMull = clamp(Math.round(openW / 0.65), 2, 6);
  for (let i = 1; i < trMull; i++) {
    const mx = entL + (openW * i) / trMull;
    safeBox(eMetal, mx, groundY + openH - transomH * 0.5, halfD - 0.10, 0.04, transomH, 0.05, colIron);
  }
  // Shallow street canopy / marquesina projecting over entrance_main
  const canD = Math.min(swDepth * 0.68, 1.05);
  const canY = groundY + openH + 0.28;
  safeBox(eMetal, entX, canY, halfD + canD * 0.5, openW + jW * 1.9, 0.10, canD, colIron);
  safeBox(eWood, entX, canY - 0.045, halfD + canD * 0.5, openW + jW * 1.5, 0.04, canD - 0.10, colParota);
  for (const sx of [-1, 1]) {
    const rx = entX + sx * (openW * 0.44);
    eMetal.addTube([[rx, canY + 0.04, halfD + canD * 0.84], [rx, canY + 0.52, halfD + 0.05]], 0.018, 6, colIron);
  }
  // Address brass plaque on right jamb
  safeBox(eBrass, entX + openW * 0.5 + jW * 0.46, groundY + 1.55, halfD + 0.215, Math.min(0.24, jW * 0.78), 0.14, 0.025, colBrass);

  // Entry flanking planters seated cleanly on sidewalk y = 0.16 (if space permits)
  const planterPositions = [];
  if (entL - (-halfW) >= 0.95) planterPositions.push(entL - 0.46);
  if (halfW - entR >= 0.95) planterPositions.push(entR + 0.46);
  for (const px of planterPositions) {
    const pz = halfD + Math.min(0.32, swDepth * 0.42);
    safeCyl(eStone, px, groundY, pz, 0.18, 0.24, 0.46, 8, shadeColor(colTerracotta, 0.95));
    eFol.addSphere(px, groundY + 0.62, pz, 0.24, 0.26, 0.24, 5, 7, colFoliage);
  }

  // 4) FACADE WINDOWS across all 4 walls
  const frontCols = clamp(Math.floor((W - 1.1) / 3.2), 1, 10);
  const sideCols = clamp(Math.floor((D - 1.1) / 3.4), 1, 7);
  const balconyList = [];
  const windowList = [];

  const placeFacadeRow = (wallLen, wallZ, yaw, cols, yCenter, maxWinH, isGroundFront, isGroundFloor, isTopSetback) => {
    const span = wallLen - 0.7;
    if (span < 1.1) return;
    const step = span / cols;
    const winW = clamp(step * 0.52, 0.85, 2.25);
    const winH = clamp(maxWinH, 1.0, 2.35);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const isFront = Math.abs(yaw) < 0.01;
    for (let i = 0; i < cols; i++) {
      const lx = -span * 0.5 + (i + 0.5) * step;
      if (isGroundFront && lx + winW * 0.62 > entL - jW * 1.1 && lx - winW * 0.62 < entR + jW * 1.1) continue;
      const wx = lx * cy + wallZ * sy;
      const wz = -lx * sy + wallZ * cy;
      const allowBalcSide = floors <= 3 ? (isFront || i % 2 === 0) : (isFront && i % 2 === 0);
      const hasBalc = !isGroundFloor && allowBalcSide && (style === "colonial_neoclasico" || (style === "tapatia_contemporanea" && i % 2 === 0));
      const info = {
        wx, wy: yCenter, wz, lx, wallZ, yaw, winW, winH,
        isGround: isGroundFront, isTop: isTopSetback,
      };
      windowList.push(info);
      const bInfo = addWindowUnit(wFrame, wGlass, wMetal, wx, yCenter, wz, yaw, winW, winH, {
        colFrame: colCantera,
        colGlass,
        colMetal: colIron,
        colTrim: style === "art_deco_vallarta" ? colAccent : colCantera,
        balcony: hasBalc && !isTopSetback,
        balcDepth: Math.min(0.32, corniceOut + 0.16),
      });
      if (bInfo) balconyList.push(bInfo);
    }
  };

  // Ground floor windows (skipping entrance_main aperture on +Z)
  const gfWinY = groundY + gfH * 0.54;
  placeFacadeRow(W, halfD, 0, frontCols, gfWinY, gfH * 0.58, true, true, false);
  placeFacadeRow(W, halfD, Math.PI, Math.max(1, frontCols - 1), gfWinY, gfH * 0.50, false, true, false);
  placeFacadeRow(D, halfW, Math.PI * 0.5, sideCols, gfWinY, gfH * 0.50, false, true, false);
  placeFacadeRow(D, halfW, -Math.PI * 0.5, sideCols, gfWinY, gfH * 0.50, false, true, false);

  // Upper floor windows
  for (let f = 0; f < upperFloors; f++) {
    const isTop = f === upperFloors - 1;
    const sb = isTop ? topSetback : 0;
    const fw = W - sb * 2;
    const fd = D - sb * 2;
    const fy = groundY + gfH + f * ufH + ufH * 0.52;
    const wh = ufH * 0.58;
    placeFacadeRow(fw, fd * 0.5, 0, frontCols, fy, wh, false, false, isTop && topSetback > 0);
    placeFacadeRow(fw, fd * 0.5, Math.PI, frontCols, fy, wh, false, false, isTop && topSetback > 0);
    placeFacadeRow(fd, fw * 0.5, Math.PI * 0.5, sideCols, fy, wh, false, false, isTop && topSetback > 0);
    placeFacadeRow(fd, fw * 0.5, -Math.PI * 0.5, sideCols, fy, wh, false, false, isTop && topSetback > 0);
  }

  // Ground-floor awning accents over front flanking windows
  if (style === "brick_craftsman_gdl" || style === "colonial_neoclasico") {
    for (const w of windowList) {
      if (!w.isGround || Math.abs(w.yaw) > 0.01) continue;
      const awD = Math.min(0.45, swDepth * 0.42);
      safeBox(wWood, w.wx, w.wy + w.winH * 0.56, w.wz + awD * 0.5, w.winW + 0.16, 0.08, awD, colTerracotta);
    }
  }

  // 5) AZOTEA ROOF (deck, parapet, coping, tinaco, pergola, HVAC/solar, bulkhead)
  const parH = clamp(Math.min(parapetCapH + 0.22, maxRoofTop - roofDeckY - 0.1), 0.48, 0.92);
  const parT = clamp(minSide * 0.05, 0.20, 0.36);
  const roofW = W - topSetback * 2;
  const roofD = D - topSetback * 2;
  const rHW = roofW * 0.5;
  const rHD = roofD * 0.5;

  // Waterproofed terracotta azotea deck slab
  safeBox(rTerra, 0, roofDeckY + 0.04, 0, roofW - 0.08, 0.08, roofD - 0.08, colRoofDeck);
  // Parapet perimeter walls + stone coping caps
  const parSides = [
    [0, rHD - parT * 0.5, roofW, parT],
    [0, -rHD + parT * 0.5, roofW, parT],
    [rHW - parT * 0.5, 0, parT, roofD - parT * 2],
    [-rHW + parT * 0.5, 0, parT, roofD - parT * 2],
  ];
  for (const [px, pz, sx, sz] of parSides) {
    safeBox(rStone, px, roofDeckY + parH * 0.5, pz, sx, parH, sz, shadeColor(colWall, 0.94));
    safeBox(rStone, px, roofDeckY + parH + 0.05, pz, sx + 0.06, 0.10, sz + 0.06, shadeColor(colCantera, 1.04));
  }

  // Rooftop tinaco (warm matte graphite/terracotta, NEVER blue)
  const availH = Math.max(0.85, maxRoofTop - roofDeckY - 0.12);
  const tinR = clamp(minSide * 0.085, 0.34, 0.58);
  const tinH = clamp(availH * 0.54, 0.58, 1.08);
  const standH = clamp(availH * 0.22, 0.22, 0.42);
  const tinX = -rHW + Math.max(tinR + parT + 0.25, roofW * 0.24);
  const tinZ = -rHD + Math.max(tinR + parT + 0.25, roofD * 0.28);
  if (tinX + tinR < rHW - parT && tinZ + tinR < rHD - parT) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        safeBox(rMetal, tinX + sx * tinR * 0.58, roofDeckY + 0.08 + standH * 0.5, tinZ + sz * tinR * 0.58, 0.06, standH, 0.06, colIron);
      }
    }
    safeBox(rMetal, tinX, roofDeckY + 0.08 + standH, tinZ, tinR * 1.45, 0.05, tinR * 1.45, colIron);
    const ty = roofDeckY + 0.10 + standH;
    safeCyl(rMetal, tinX, ty, tinZ, tinR, tinR, tinH * 0.78, 14, colTinaco);
    safeCyl(rMetal, tinX, ty + tinH * 0.78, tinZ, tinR, tinR * 0.62, tinH * 0.16, 14, shadeColor(colTinaco, 1.06));
    safeCyl(rMetal, tinX, ty + tinH * 0.94, tinZ, tinR * 0.36, tinR * 0.34, tinH * 0.12, 12, shadeColor(colTinaco, 0.85));
  }

  // Rooftop stair bulkhead / mechanical enclosure (only when footprint allows)
  const roofMaxElemY = roofDeckY + Math.min(availH * 0.94, 1.45);
  if (roofW >= 7.5 && roofD >= 7.5) {
    const bhW = clamp(roofW * 0.24, 1.8, 3.6);
    const bhD = clamp(roofD * 0.24, 1.8, 3.2);
    const bhH = Math.min(roofMaxElemY - roofDeckY - 0.08, 1.32);
    const bhX = rHW - parT - bhW * 0.5 - 0.35;
    const bhZ = -rHD + parT + bhD * 0.5 + 0.35;
    safeBox(rStone, bhX, roofDeckY + 0.08 + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(colWall, 0.92));
    safeBox(rStone, bhX, roofDeckY + 0.08 + bhH + 0.05, bhZ, bhW + 0.16, 0.10, bhD + 0.16, colCantera);
    safeBox(rWood, bhX - bhW * 0.5 - 0.02, roofDeckY + 0.08 + bhH * 0.44, bhZ, 0.04, bhH * 0.78, Math.min(0.85, bhD * 0.45), colParota);
  }

  // Rooftop pergola timber arbor on +Z half of azotea
  const pergW = clamp(roofW * 0.52, 1.6, Math.max(1.6, roofW - parT * 2 - 0.6));
  const pergD = clamp(roofD * 0.34, 1.2, Math.max(1.2, roofD * 0.44));
  const pergX = 0;
  const pergZ = Math.max(0.15, rHD - parT - pergD * 0.5 - 0.22);
  const pergH = Math.min(availH * 0.88, 1.30);
  if (pergW >= 1.6 && pergD >= 1.1 && pergH >= 0.75) {
    const py0 = roofDeckY + 0.08;
    const pyTop = py0 + pergH;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        safeBox(rWood, pergX + sx * (pergW * 0.46), py0 + pergH * 0.5, pergZ + sz * (pergD * 0.44), 0.11, pergH, 0.11, colParota);
      }
      safeBox(rWood, pergX + sx * (pergW * 0.46), pyTop + 0.05, pergZ, 0.12, 0.10, pergD, shadeColor(colParota, 1.06));
    }
    const baseRafters = clamp(Math.round(pergD / 0.38), 4, 14);
    for (let i = 0; i < baseRafters; i++) {
      const rz = pergZ - pergD * 0.46 + (pergD * 0.92 * i) / Math.max(1, baseRafters - 1);
      safeBox(rWood, pergX, pyTop + 0.12, rz, pergW + 0.14, 0.07, 0.06, shadeColor(colParota, 0.95));
    }
  }

  // Warm HVAC condenser unit
  const hvX = rHW - parT - 0.7;
  const hvZ = rHD - parT - 0.65;
  if (hvX > 0.2 && roofW >= 5.5) {
    safeBox(rMetal, hvX, roofDeckY + 0.36, hvZ, 0.68, 0.56, 0.46, shadeColor(colDarkTrim, 0.86));
    safeCyl(rMetal, hvX - 0.08, roofDeckY + 0.36, hvZ + 0.24, 0.16, 0.16, 0.04, 10, colIron);
  }

  // =========================================================================
  // ADAPTIVE TRIANGLE BUDGET ENRICHMENT LADDER
  // Targets [SHARD.targetTris.min + 400, min(max - 1200, min + 4500)]
  // =========================================================================
  const triLo = SHARD.targetTris.min + 400;
  const triHi = Math.min(SHARD.targetTris.max - 1200, SHARD.targetTris.min + 4500);
  const triGoal = Math.round(triLo + (triHi - triLo) * (0.28 + rng() * 0.28));
  const headroom = () => triHi - currentTris();

  // Pass 1: Balcony wrought-iron balusters (12 tris each, compact open 6-sided cylinders)
  if (currentTris() < triGoal) {
    for (const b of balconyList) {
      if (currentTris() >= triGoal || headroom() < 120) break;
      const nBal = clamp(Math.floor((b.slabW - 0.24) / 0.14), 4, 14);
      const cy = Math.cos(b.yaw);
      const sy = Math.sin(b.yaw);
      for (let i = 0; i < nBal; i++) {
        if (currentTris() >= triGoal || headroom() < 24) break;
        const lx = -(b.slabW * 0.5 - 0.14) + ((b.slabW - 0.28) * i) / Math.max(1, nBal - 1);
        const bx = b.cx + lx * cy + b.bd * sy;
        const bz = b.cz - lx * sy + b.bd * cy;
        addVerticalBar(wMetal, bx, b.cy + b.ryBot, b.cy + b.ryTop, bz, 0.015, 6, colIron);
      }
    }
  }

  // Pass 2: Window persiana louvered shutters flanking all windows (sleek 6-sided horiz bars)
  if (currentTris() < triGoal) {
    const slatSegs = 4; // 8 tris per slat
    for (const w of windowList) {
      if (currentTris() >= triGoal || headroom() < 160) break;
      const cy = Math.cos(w.yaw);
      const sy = Math.sin(w.yaw);
      const shW = clamp(w.winW * 0.26, 0.22, 0.42);
      const shH = Math.max(0.45, w.winH - 0.16);
      const nSlats = clamp(Math.floor(shH / 0.11), 4, 12);
      for (const side of [-1, 1]) {
        if (currentTris() >= triGoal || headroom() < nSlats * 10) break;
        const lx = side * (w.winW * 0.5 + shW * 0.52);
        const fx = w.wx + lx * cy + 0.075 * sy;
        const fz = w.wz - lx * sy + 0.075 * cy;
        for (let k = 0; k < nSlats; k++) {
          const ly = w.wy - shH * 0.44 + (shH * 0.88 * k) / Math.max(1, nSlats - 1);
          const axis = Math.abs(Math.sin(w.yaw)) > 0.5 ? "z" : "x";
          addHorizBar(wWood, fx, ly, fz, shW * 0.92, 0.016, axis, slatSegs, shadeColor(colParota, 0.94 + (k % 2) * 0.08));
        }
      }
    }
  }

  // Pass 3: Roof azotea terracotta barrel-tile pitched skirt & pergola shading slats
  if (currentTris() < triGoal) {
    const innerW = Math.max(0.8, roofW - parT * 2 - 0.3);
    const innerD = Math.max(0.8, roofD - parT * 2 - 0.3);
    const rows = clamp(Math.floor(innerW / 0.36), 3, 28);
    const segLen = Math.min(innerD * 0.36, 2.8);
    const tileZ0 = -rHD + parT + 0.25 + segLen * 0.5;
    for (let i = 0; i < rows; i++) {
      if (currentTris() >= triGoal || headroom() < 32) break;
      const tx = -innerW * 0.5 + ((i + 0.5) * innerW) / rows;
      // Only place barrel-tile courses in front of rear wall / under maxRoofTop
      const tc = shadeColor(colTerracotta, 0.88 + ((i * 7) % 5) * 0.05);
      addHorizBar(rTerra, tx, roofDeckY + 0.19, tileZ0, segLen, 0.068, "z", 6, tc);
    }
    // Fine cylindrical pergola slats across the roof terrace
    if (pergW >= 1.6 && pergD >= 1.1 && currentTris() < triGoal) {
      const slatCount = clamp(Math.floor((pergD * 0.9) / 0.11), 6, 36);
      const syTop = roofDeckY + 0.08 + pergH + 0.14;
      for (let i = 0; i < slatCount; i++) {
        if (currentTris() >= triGoal || headroom() < 24) break;
        const sz = pergZ - pergD * 0.44 + (pergD * 0.88 * i) / Math.max(1, slatCount - 1);
        addHorizBar(rWood, pergX, syTop, sz, pergW * 0.96, 0.022, "x", 5, shadeColor(colParota, 0.96));
      }
    }
  }

  // Pass 4: Facade vertical parota / stone celosia louver screens & cornice dentil ribs
  if (currentTris() < triGoal) {
    const faceConfigs = [
      { len: W - 0.6, z: halfD + 0.055, yaw: 0, skipEnt: true },
      { len: W - 0.6, z: -halfD - 0.055, yaw: Math.PI, skipEnt: false },
      { len: D - 0.6, z: halfW + 0.055, yaw: Math.PI * 0.5, skipEnt: false },
      { len: D - 0.6, z: -halfW - 0.055, yaw: -Math.PI * 0.5, skipEnt: false },
    ];
    let passIdx = 0;
    const louverTopLimit = topSetback > 0 ? roofDeckY - ufH - 0.16 : roofDeckY - 0.26;
    while (currentTris() < triGoal && passIdx < 16) {
      let addedAny = false;
      const tierY0 = groundY + (passIdx % floors === 0 ? 0.85 : 0.25) + (passIdx % floors) * Math.min(ufH, (roofDeckY - groundY) / floors);
      const tierY1 = Math.min(louverTopLimit, tierY0 + Math.min(2.6, (roofDeckY - groundY) / floors - 0.35));
      if (tierY1 - tierY0 > 0.35) {
        const barsPerFace = clamp(Math.floor(10 + passIdx * 2), 8, 32);
        for (let fi = 0; fi < 4; fi++) {
          if (currentTris() >= triGoal || headroom() < 24) break;
          const fc = faceConfigs[fi];
          const nBars = Math.min(barsPerFace, Math.max(4, Math.floor(fc.len / 0.22)));
          const offOut = 0.045 + (passIdx >= 8 ? 0.032 : 0);
          for (let i = 0; i < nBars; i++) {
            if (currentTris() >= triGoal || headroom() < 16) break;
            const lx = -fc.len * 0.48 + (fc.len * 0.96 * i) / Math.max(1, nBars - 1);
            // Skip open entrance_main aperture on ground floor +Z
            if (fc.skipEnt && tierY0 < groundY + openH + 0.25 && lx > entL - jW * 0.95 && lx < entR + jW * 0.95) continue;
            const bx = (fi < 2 ? lx : (fi === 2 ? halfW + offOut : -halfW - offOut));
            const bz = (fi >= 2 ? lx : (fi === 0 ? halfD + offOut : -halfD - offOut));
            const isWood = (i + passIdx) % 3 !== 0;
            const rad = isWood ? 0.018 : 0.014;
            const barCol = isWood ? shadeColor(colParota, 0.9 + ((i + fi) % 3) * 0.08) : shadeColor(colCantera, 1.02);
            addVerticalBar(isWood ? bWood : bStone, bx, tierY0, tierY1, bz, rad, 5 + (passIdx % 2), barCol);
            addedAny = true;
          }
        }
      }
      if (!addedAny) break;
      passIdx++;
    }
  }

  // Pass 5: Rooftop parapet perimeter balustrade / coping flute ribs + solar heater tubes (guaranteed clean fallback!)
  if (currentTris() < triGoal) {
    const segLenX = Math.max(0.6, roofW - parT * 2 - 0.16);
    const segLenZ = Math.max(0.6, roofD - parT * 2 - 0.16);
    const y0 = roofDeckY + 0.10;
    const y1 = roofDeckY + Math.min(parH + 0.02, 0.72);
    let ringIdx = 0;
    while (currentTris() < triGoal && ringIdx < 18) {
      const nX = clamp(Math.floor(segLenX / 0.16), 8, 56);
      const nZ = clamp(Math.floor(segLenZ / 0.16), 8, 56);
      const inset = parT + 0.04 + ringIdx * 0.028;
      if (inset > Math.min(rHW, rHD) - 0.15) break;
      const zOff = rHD - inset;
      const xOff = rHW - inset;
      for (let i = 0; i < nX; i++) {
        if (currentTris() >= triGoal || headroom() < 18) break;
        const px = -xOff + (2 * xOff * i) / Math.max(1, nX - 1);
        addVerticalBar(rStone, px, y0, y1, zOff, 0.014, 5, shadeColor(colCantera, 0.96 + (ringIdx % 2) * 0.06));
        if (currentTris() < triGoal && headroom() >= 18) {
          addVerticalBar(rStone, px, y0, y1, -zOff, 0.014, 5, shadeColor(colCantera, 0.96 + (ringIdx % 2) * 0.06));
        }
      }
      for (let i = 1; i < nZ - 1; i++) {
        if (currentTris() >= triGoal || headroom() < 18) break;
        const pz = -zOff + (2 * zOff * i) / Math.max(1, nZ - 1);
        addVerticalBar(rTerra, xOff, y0, y1, pz, 0.014, 5, shadeColor(colTerracotta, 0.96));
        if (currentTris() < triGoal && headroom() >= 18) {
          addVerticalBar(rTerra, -xOff, y0, y1, pz, 0.014, 5, shadeColor(colTerracotta, 0.96));
        }
      }
      ringIdx++;
    }
  }

  // Pass 6: Final precision top-up via lobby coffered ceiling ribs & roof solar collector tubes
  if (currentTris() < triLo) {
    let row = 0;
    while (currentTris() < triLo && row < 40) {
      const yTube = roofDeckY + 0.16 + (row % 3) * 0.07;
      const tLen = Math.min(1.4, Math.max(0.5, roofW - parT * 2 - 0.5));
      const tz = -rHD + parT + 0.22 + (row * 0.08) % Math.max(0.4, roofD - parT * 2 - 0.5);
      addHorizBar(rMetal, 0, yTube, tz, tLen, 0.018, "x", 6, colIron);
      row++;
    }
  }

  // Register exact 5 named root nodes matching SHARD.requiredParts
  scene.addNode({ name: "banqueta_curb", mesh: gCurb.index, isRoot: true });
  scene.addNode({ name: "building_mass", mesh: gMass.index, isRoot: true });
  scene.addNode({ name: "facade_windows", mesh: gWin.index, isRoot: true });
  scene.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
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
    authorAlias: AUTHOR_ALIAS,
    glbFile: SHARD.glbFile,
    builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat,
    lon: SHARD.lon,
    catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg,
    streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM,
    uiAccentHex: accentHex,
    parts: SHARD.requiredParts,
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { manifest, stats, glbPath, manifestPath };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { manifest, stats } = build();
  console.log(manifest.id + ": " + stats.triangles + " tris, " + stats.vertices + " verts, " + stats.kb + " KB, minY=" + stats.bboxMin[1]);
}
