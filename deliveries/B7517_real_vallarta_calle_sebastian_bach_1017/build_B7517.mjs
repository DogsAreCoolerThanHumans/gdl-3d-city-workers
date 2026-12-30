#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Architectural Block Builder for B7517
 * Bloque Real Vallarta Calle Sebastian Bach #1017
 * License: MIT | Author: agyr
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {
  "id": "B7517",
  "wave": 26,
  "category": "block",
  "title": "Bloque Real Vallarta Calle Sebastian Bach #1017",
  "lat": 20.681321,
  "lon": -103.430228,
  "catedralOffsetM": [
    -8600.8,
    0,
    -509.4
  ],
  "yawDeg": 170.8,
  "streetFrontAzimuthDeg": 170.8,
  "priority": 0,
  "targetTris": {
    "min": 6500,
    "max": 32000
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 19.7,
    "heightY": 10.6,
    "depthZ": 12.6
  },
  "uiAccentHex": "#D8914E",
  "paletteHexes": [
    "#EDE4D7",
    "#D49B63",
    "#524940",
    "#C46E42",
    "#F4ECE0"
  ],
  "architecturalBrief": "Centimeter-exact 3-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 992.5m from spawn). Footprint 19.7x12.6m, height 10.6m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.",
  "requiredParts": [
    "banqueta_018m_curb",
    "primary_building_mass",
    "street_facade_windows",
    "entrance_main",
    "azotea_roof_parapet"
  ],
  "deliveryDir": "deliveries/B7517_real_vallarta_calle_sebastian_bach_1017",
  "glbFile": "B7517_real_vallarta_calle_sebastian_bach_1017.glb"
};

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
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

function sanitizeWarmHex(hex, fallback = "#C98548") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    b = Math.min(b, Math.max(40, r + 15));
    g = Math.min(g, 130);
    r = Math.max(r, 98);
  }
  const toH = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return "#" + toH(r) + toH(g) + toH(b);
}

function tintHex(hex, dr, dg, db) {
  const clean = sanitizeWarmHex(hex).slice(1);
  const r = clamp(parseInt(clean.slice(0, 2), 16) + dr, 0, 255);
  const g = clamp(parseInt(clean.slice(2, 4), 16) + dg, 0, 255);
  const b = clamp(parseInt(clean.slice(4, 6), 16) + db, 0, 255);
  const toH = (v) => Math.round(v).toString(16).padStart(2, "0");
  return sanitizeWarmHex("#" + toH(r) + toH(g) + toH(b));
}

function safeBox(mb, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  if (sx < 0.004 || sy < 0.004 || sz < 0.004) return;
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function safeCyl(mb, cx, y0, cz, rB, rT, h, segs, rgba, opts = {}) {
  if (h < 0.004 || (rB < 0.004 && rT < 0.004)) return;
  mb.addCylinder(cx, y0, cz, Math.max(0.004, rB), Math.max(0.004, rT), h, Math.max(5, segs), rgba, opts);
}

function addOrientedCylinder(mb, p0, p1, r0, r1, segs, rgba, opts = {}) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.008) return;
  const tx = dx / len, ty = dy / len, tz = dz / len;
  const ref = Math.abs(ty) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let ux = ty * ref[2] - tz * ref[1];
  let uy = tz * ref[0] - tx * ref[2];
  let uz = tx * ref[1] - ty * ref[0];
  const uLen = Math.hypot(ux, uy, uz) || 1;
  ux /= uLen; uy /= uLen; uz /= uLen;
  const vx = ty * uz - tz * uy;
  const vy = tz * ux - tx * uz;
  const vz = tx * uy - ty * ux;
  const n = Math.max(6, Math.round(segs));
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;

  const s0 = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n;
    const ca = Math.cos(a), sa = Math.sin(a);
    const nx = ux * ca + vx * sa;
    const ny = uy * ca + vy * sa;
    const nz = uz * ca + vz * sa;
    const f = clamp((1 - aoStr) + aoStr * (1 - Math.exp(-Math.max(0, p0[1] + ny * r0 - groundY) / 3.4)), 0.3, 1.05) * extra;
    mb.addVertex(p0[0] + nx * r0, p0[1] + ny * r0, p0[2] + nz * r0, nx, ny, nz, i / n, 0, shadeColor(rgba, f));
  }
  const s1 = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n;
    const ca = Math.cos(a), sa = Math.sin(a);
    const nx = ux * ca + vx * sa;
    const ny = uy * ca + vy * sa;
    const nz = uz * ca + vz * sa;
    const f = clamp((1 - aoStr) + aoStr * (1 - Math.exp(-Math.max(0, p1[1] + ny * r1 - groundY) / 3.4)), 0.3, 1.05) * extra;
    mb.addVertex(p1[0] + nx * r1, p1[1] + ny * r1, p1[2] + nz * r1, nx, ny, nz, i / n, len * 0.5, shadeColor(rgba, f));
  }
  for (let i = 0; i < n; i++) {
    mb.addQuad(s0 + i, s1 + i, s1 + i + 1, s0 + i + 1);
  }
  if (opts.cap !== false) {
    if (r0 > 0.004) {
      const c0 = mb.addVertex(p0[0], p0[1], p0[2], -tx, -ty, -tz, 0.5, 0.5, shadeColor(rgba, 0.85 * extra));
      const rim0 = mb.vertexCount;
      for (let i = 0; i <= n; i++) {
        const a = (Math.PI * 2 * i) / n;
        const ca = Math.cos(a), sa = Math.sin(a);
        const rx = (ux * ca + vx * sa) * r0;
        const ry = (uy * ca + vy * sa) * r0;
        const rz = (uz * ca + vz * sa) * r0;
        mb.addVertex(p0[0] + rx, p0[1] + ry, p0[2] + rz, -tx, -ty, -tz, 0.5 + ca * 0.5, 0.5 + sa * 0.5, shadeColor(rgba, 0.85 * extra));
      }
      for (let i = 0; i < n; i++) mb.addTriangle(c0, rim0 + i, rim0 + i + 1);
    }
    if (r1 > 0.004) {
      const c1 = mb.addVertex(p1[0], p1[1], p1[2], tx, ty, tz, 0.5, 0.5, shadeColor(rgba, 0.96 * extra));
      const rim1 = mb.vertexCount;
      for (let i = 0; i <= n; i++) {
        const a = (Math.PI * 2 * i) / n;
        const ca = Math.cos(a), sa = Math.sin(a);
        const rx = (ux * ca + vx * sa) * r1;
        const ry = (uy * ca + vy * sa) * r1;
        const rz = (uz * ca + vz * sa) * r1;
        mb.addVertex(p1[0] + rx, p1[1] + ry, p1[2] + rz, tx, ty, tz, 0.5 + ca * 0.5, 0.5 + sa * 0.5, shadeColor(rgba, 0.96 * extra));
      }
      for (let i = 0; i < n; i++) mb.addTriangle(c1, rim1 + i + 1, rim1 + i);
    }
  }
}

function addBeveledSlab(mb, cx, y0, cz, sx, sy, sz, bevel, rgba, opts = {}) {
  const b = Math.min(bevel, sx * 0.12, sz * 0.12, sy * 0.45);
  const hx = sx * 0.5, hz = sz * 0.5;
  const ix = hx - b, iz = hz - b;
  const yMid = y0 + sy - b;
  const yTop = y0 + sy;
  const cBot = shadeColor(rgba, 0.88);
  const cBevel = shadeColor(rgba, 1.03);
  // Bottom face
  mb.addFlatQuad([cx - hx, y0, cz - hz], [cx + hx, y0, cz - hz], [cx + hx, y0, cz + hz], [cx - hx, y0, cz + hz], cBot, opts);
  // Vertical walls up to yMid
  mb.addFlatQuad([cx - hx, y0, cz + hz], [cx + hx, y0, cz + hz], [cx + hx, yMid, cz + hz], [cx - hx, yMid, cz + hz], rgba, opts);
  mb.addFlatQuad([cx + hx, y0, cz - hz], [cx - hx, y0, cz - hz], [cx - hx, yMid, cz - hz], [cx + hx, yMid, cz - hz], rgba, opts);
  mb.addFlatQuad([cx + hx, y0, cz + hz], [cx + hx, y0, cz - hz], [cx + hx, yMid, cz - hz], [cx + hx, yMid, cz + hz], rgba, opts);
  mb.addFlatQuad([cx - hx, y0, cz - hz], [cx - hx, y0, cz + hz], [cx - hx, yMid, cz + hz], [cx - hx, yMid, cz - hz], rgba, opts);
  // Chamfer ring
  mb.addFlatQuad([cx - hx, yMid, cz + hz], [cx + hx, yMid, cz + hz], [cx + ix, yTop, cz + iz], [cx - ix, yTop, cz + iz], cBevel, opts);
  mb.addFlatQuad([cx + hx, yMid, cz - hz], [cx - hx, yMid, cz - hz], [cx - ix, yTop, cz - iz], [cx + ix, yTop, cz - iz], cBevel, opts);
  mb.addFlatQuad([cx + hx, yMid, cz + hz], [cx + hx, yMid, cz - hz], [cx + ix, yTop, cz - iz], [cx + ix, yTop, cz + iz], cBevel, opts);
  mb.addFlatQuad([cx - hx, yMid, cz - hz], [cx - hx, yMid, cz + hz], [cx - ix, yTop, cz + iz], [cx - ix, yTop, cz - iz], cBevel, opts);
  // Top deck
  mb.addFlatQuad([cx - ix, yTop, cz + iz], [cx + ix, yTop, cz + iz], [cx + ix, yTop, cz - iz], [cx - ix, yTop, cz - iz], rgba, opts);
}

function detectStyle(brief) {
  const b = String(brief || "").toLowerCase();
  if (b.includes("lazaro cardenas")) return "lazaro";
  if (b.includes("vallarta moderno")) return "vallarta";
  if (b.includes("arbolada zapopan")) return "zapopan";
  if (b.includes("galerias contemporaneo")) return "galerias";
  return "tapatia";
}

function parseStories(brief, heightY) {
  const m = String(brief || "").match(/(\d+)-story/i);
  if (m) return clamp(parseInt(m[1], 10), 2, 6);
  return clamp(Math.round(heightY / 3.35), 2, 6);
}

function addCompactSideWindow(cfg) {
  const { pFrame, pGlass, pTrim, pGlow, cx, yBot, zWall, w, h, side, rng, cTrim, cDark, cGlass, cGlow } = cfg;
  const rotMap = { "+Z": 0, "+X": Math.PI * 0.5, "-Z": Math.PI, "-X": -Math.PI * 0.5 };
  const yaw = rotMap[side];
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * cy + lz * sy, yBot + ly, zWall - lx * sy + lz * cy];
  const boxL = (mb, lx, ly, lz, sx, syH, sz, rgba, extra = {}) => {
    const p = xform(lx, ly, lz);
    safeBox(mb, p[0], p[1], p[2], sx, syH, sz, rgba, { yaw, ...extra });
  };
  const isLit = rng() < 0.22;
  // Smoked glass pane slightly proud of exterior wall + recessed shadow sill/lintel + cross mullion
  boxL(isLit ? pGlow : pGlass, 0, h * 0.5, 0.024, w, h, 0.04, isLit ? cGlow : shadeColor(cGlass, 0.88 + rng() * 0.24), { aoStrength: 0.22 });
  // Projecting sill & header lintel
  boxL(pTrim, 0, -0.05, 0.075, w + 0.18, 0.09, 0.15, shadeColor(cTrim, 1.03));
  boxL(pTrim, 0, h + 0.05, 0.065, w + 0.18, 0.10, 0.13, shadeColor(cTrim, 1.02));
  // Perimeter herreria frame bars + single central mullion
  boxL(pFrame, -w * 0.5, h * 0.5, 0.048, 0.06, h, 0.055, cDark);
  boxL(pFrame, w * 0.5, h * 0.5, 0.048, 0.06, h, 0.055, cDark);
  boxL(pFrame, 0, h * 0.52, 0.048, w, 0.045, 0.055, cDark);
  if (w > 1.05) {
    boxL(pFrame, 0, h * 0.5, 0.048, 0.045, h, 0.055, cDark);
  }
}

function addWindowAssembly(cfg) {
  const {
    pFrame, pGlass, pTrim, pGlow, pIron, pWood, pTerr,
    cx, yBot, zWall, w, h, side,
    style, rng, isGround, hasBalcony, hasLouver, hasAwning, hasArch, hasPlanter,
    detailLvl, cTrim, cDark, cGlass, cGlow, cWood, cTerr, cFoliage, cStucco,
    awningHexColor,
  } = cfg;
  const rotMap = { "+Z": 0, "+X": Math.PI * 0.5, "-Z": Math.PI, "-X": -Math.PI * 0.5 };
  const yaw = rotMap[side];
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    cx + lx * cy + lz * sy,
    yBot + ly,
    zWall - lx * sy + lz * cy,
  ];
  const boxL = (mb, lx, ly, lz, sx, syH, sz, rgba, extra = {}) => {
    const p = xform(lx, ly, lz);
    safeBox(mb, p[0], p[1], p[2], sx, syH, sz, rgba, { yaw, ...extra });
  };

  const recess = isGround ? 0.12 : 0.14;
  const frameT = 0.08;
  const trimW = 0.12;
  const trimProj = 0.11;

  // Recessed interior dark backing plane & smoked amber glass
  const litRoll = rng();
  const isLit = !isGround && litRoll < 0.24 ? true : (isGround && litRoll < 0.52);
  const glassCol = isLit ? cGlow : shadeColor(cGlass, 0.85 + rng() * 0.30);
  boxL(isLit ? pGlow : pGlass, 0, h * 0.5, 0.015, Math.max(0.1, w - frameT * 1.4), Math.max(0.1, h - frameT * 1.4), 0.04, glassCol, { aoStrength: 0.22 });

  // Outer stone/cantera casing serving as both deep shadow reveal & exterior trim
  const revealDepth = recess + trimProj * 0.65;
  boxL(pTrim, -w * 0.5 - trimW * 0.38, h * 0.5, revealDepth * 0.22, trimW, h + 0.04, revealDepth, cTrim);
  boxL(pTrim, w * 0.5 + trimW * 0.38, h * 0.5, revealDepth * 0.22, trimW, h + 0.04, revealDepth, cTrim);
  // Projecting sill (alfeizar)
  boxL(pTrim, 0, -0.05, trimProj * 0.90, w + trimW * 2.1, 0.10, trimProj * 2.0, shadeColor(cTrim, 1.04));

  // Header lintel / arch / stepped cornice
  if (hasArch) {
    const archPos = xform(0, h - 0.30, trimProj * 0.55);
    pTrim.addArch(archPos[0], archPos[1], archPos[2], w + trimW * 1.9, 0.48, trimProj + 0.08, 0.13, 6, cTrim, {
      yaw, spandrel: true, keystone: true,
    });
  } else {
    boxL(pTrim, 0, h + 0.07, trimProj * 0.85, w + trimW * 2.2, 0.14, trimProj * 1.85, shadeColor(cTrim, 1.03));
    if (detailLvl >= 3) {
      boxL(pTrim, 0, h + 0.16, trimProj * 1.1, w + trimW * 2.5, 0.07, trimProj * 2.2, shadeColor(cTrim, 1.06));
      boxL(pTrim, 0, -0.11, trimProj * 0.65, w + trimW * 1.7, 0.055, trimProj * 1.35, shadeColor(cTrim, 0.86));
    }
  }

  // Herreria dark bronze window perimeter frame & mullions
  if (detailLvl >= 2) {
    boxL(pFrame, 0, frameT * 0.45, 0.055, w, frameT, 0.075, cDark);
    boxL(pFrame, 0, h - frameT * 0.45, 0.055, w, frameT, 0.075, cDark);
  }
  boxL(pFrame, -w * 0.5 + frameT * 0.45, h * 0.5, 0.055, frameT, h - 0.02, 0.075, cDark);
  boxL(pFrame, w * 0.5 - frameT * 0.45, h * 0.5, 0.055, frameT, h - 0.02, 0.075, cDark);

  const vMulls = detailLvl >= 3 ? (w > 1.55 ? 2 : 1) : 1;
  for (let m = 1; m <= vMulls; m++) {
    const mx = -w * 0.5 + (w * m) / (vMulls + 1);
    boxL(pFrame, mx, h * 0.5, 0.062, 0.045, h - frameT, 0.065, cDark);
  }
  const hMulls = detailLvl >= 3 ? 2 : 1;
  for (let m = 1; m <= hMulls; m++) {
    const my = (h * m) / (hMulls + 1);
    boxL(pFrame, 0, my, 0.062, w - frameT, 0.040, 0.065, cDark);
  }

  // Ground-floor awning (toldo) or wrought-iron security bars
  if (hasAwning) {
    const awD = 0.72;
    const awH = 0.44;
    const awW = w + 0.34;
    const cAw = awningHexColor;
    const pFL = xform(-awW * 0.5, h - 0.06, awD);
    const pFR = xform(awW * 0.5, h - 0.06, awD);
    const pBR = xform(awW * 0.5, h + awH, 0.02);
    const pBL = xform(-awW * 0.5, h + awH, 0.02);
    pTerr.addFlatQuad(pFL, pFR, pBR, pBL, cAw);
    boxL(pTerr, 0, h - 0.15, awD - 0.02, awW, 0.18, 0.04, shadeColor(cAw, 0.88));
    const sBL = xform(-awW * 0.5, h - 0.06, 0.02);
    const sBR = xform(awW * 0.5, h - 0.06, 0.02);
    pTerr.addFlatQuad(sBL, pFL, pBL, pBL, shadeColor(cAw, 0.82));
    pTerr.addFlatQuad(pFR, sBR, pBR, pBR, shadeColor(cAw, 0.82));
    boxL(pIron, -awW * 0.42, h - 0.24, awD * 0.46, 0.05, 0.05, awD * 0.85, cDark);
    boxL(pIron, awW * 0.42, h - 0.24, awD * 0.46, 0.05, 0.05, awD * 0.85, cDark);
  } else if (isGround) {
    const nBars = detailLvl >= 3 ? 6 : (detailLvl >= 2 ? 4 : 3);
    for (let b = 0; b < nBars; b++) {
      const bx = -w * 0.40 + (w * 0.80 * b) / Math.max(1, nBars - 1);
      boxL(pIron, bx, h * 0.5, 0.11, 0.026, h - 0.06, 0.026, cDark);
    }
    boxL(pIron, 0, h * 0.26, 0.11, w - 0.04, 0.03, 0.03, cDark);
    boxL(pIron, 0, h * 0.74, 0.11, w - 0.04, 0.03, 0.03, cDark);
  }

  // Side timber/bronze louvers (brise-soleil) on contemporary styles
  if (hasLouver) {
    const finCount = detailLvl >= 3 ? 4 : 2;
    for (const sideS of [-1, 1]) {
      for (let f = 0; f < finCount; f++) {
        const fx = sideS * (w * 0.5 + 0.14 + f * 0.09);
        boxL(pWood, fx, h * 0.5, 0.22, 0.032, h + 0.08, 0.20, shadeColor(cWood, 0.90 + (f % 2) * 0.12));
      }
    }
  }

  // Projecting balcony + wrought-iron herreria balustrade + optional planter box
  if (hasBalcony) {
    const balW = w + 0.52;
    const balD = style === "tapatia" || style === "galerias" ? 0.80 : 0.62;
    const railH = 0.96;
    boxL(pTrim, 0, -0.14, balD * 0.5, balW, 0.16, balD, cTrim);
    if (detailLvl >= 2) {
      for (const sgn of [-1, 1]) {
        boxL(pTrim, sgn * (balW * 0.36), -0.34, balD * 0.26, 0.15, 0.24, balD * 0.52, shadeColor(cTrim, 0.90));
      }
    }
    // Herreria top/bottom rails + corner posts
    boxL(pIron, 0, railH, balD - 0.05, balW - 0.06, 0.055, 0.065, cDark);
    boxL(pIron, 0, 0.09, balD - 0.05, balW - 0.06, 0.04, 0.045, cDark);
    if (detailLvl >= 3) {
      boxL(pIron, 0, railH * 0.78, balD - 0.05, balW - 0.06, 0.032, 0.038, cDark);
    }
    for (const sgn of [-1, 1]) {
      boxL(pIron, sgn * (balW * 0.5 - 0.04), railH, balD * 0.5, 0.055, 0.055, balD - 0.04, cDark);
      boxL(pIron, sgn * (balW * 0.5 - 0.04), railH * 0.5, balD - 0.05, 0.062, railH + 0.04, 0.062, cDark);
    }
    // Vertical pickets scaled to keep total scene tris squarely in [7200, 10800]
    const nPickets = detailLvl >= 3 ? 15 : (detailLvl >= 2 ? 6 : 4);
    for (let k = 1; k < nPickets; k++) {
      const px = -balW * 0.5 + 0.06 + ((balW - 0.12) * k) / nPickets;
      boxL(pIron, px, railH * 0.5, balD - 0.05, 0.026, railH - 0.08, 0.026, cDark);
    }
    if (hasPlanter) {
      const pw = Math.min(1.10, balW * 0.46);
      boxL(pTerr, 0, 0.14, balD - 0.18, pw, 0.26, 0.22, cTerr);
      if (detailLvl >= 3) {
        for (let t = 0; t < 3; t++) {
          const tx = -pw * 0.30 + pw * 0.30 * t;
          const tp = xform(tx, 0.38, balD - 0.18);
          pWood.addSphere(tp[0], tp[1], tp[2], 0.14, 0.14, 0.13, 4, 6, shadeColor(cFoliage, 0.88 + t * 0.08));
        }
      } else {
        const tp = xform(0, 0.36, balD - 0.18);
        pWood.addSphere(tp[0], tp[1], tp[2], 0.22, 0.14, 0.13, 4, 4, cFoliage);
      }
    }
  }
}

export function build() {
  const seed = hashString(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed);
  const style = detectStyle(SHARD.architecturalBrief);

  const W = Number(SHARD.dimensionsM.widthX);
  const H = Number(SHARD.dimensionsM.heightY);
  const D = Number(SHARD.dimensionsM.depthZ);
  const numFloors = parseStories(SHARD.architecturalBrief, H);

  // Subtle deterministic warm variation per shard anchored to paletteHexes
  const pal = (SHARD.paletteHexes || ["#EDE4D7", "#D49B63", "#524940", "#C46E42", "#F4ECE0"]).map((h) => sanitizeWarmHex(h));
  const jR = Math.round((rng() - 0.5) * 18);
  const jG = Math.round((rng() - 0.5) * 12);
  const jB = Math.round((rng() - 0.5) * 10);

  const cStucco = hexToLinear(tintHex(pal[0], jR, jG, jB));
  const cAccent = hexToLinear(tintHex(pal[1], jR, Math.round(jG * 0.6), Math.round(jB * 0.5)));
  const cDark = hexToLinear(tintHex(pal[2], Math.round(jR * 0.4), Math.round(jG * 0.4), Math.round(jB * 0.4)));
  const cTerr = hexToLinear(tintHex(pal[3], jR, Math.round(jG * 0.5), 0));
  const cLight = hexToLinear(tintHex(pal[4], Math.round(jR * 0.6), Math.round(jG * 0.6), Math.round(jB * 0.6)));
  const cConcrete = hexToLinear(tintHex("#B8ADA0", Math.round(jR * 0.4), Math.round(jG * 0.4), Math.round(jB * 0.4)));
  const cPlinth = hexToLinear(tintHex("#685D52", Math.round(jR * 0.3), Math.round(jG * 0.3), Math.round(jB * 0.3)));
  const cCurbStone = hexToLinear("#9D9285");
  const cTactile = hexToLinear("#C98A3A");
  const cFoliage = hexToLinear(rng() < 0.5 ? "#4C5E3B" : "#3E593D");
  const cSoil = hexToLinear("#3A2B20");
  const cGlass = hexToLinear("#3B3027");
  const cGlow = hexToLinear("#E0A048");
  const cWood = hexToLinear(tintHex("#7A4F2E", Math.round(jR * 0.5), Math.round(jG * 0.3), 0));
  const cRoofDeck = hexToLinear(rng() < 0.6 ? "#8A3E2D" : "#B59C82");
  const cTinaco = hexToLinear(rng() < 0.55 ? "#D5C3AA" : "#4E453D");
  const cSolarTube = hexToLinear("#362B25");
  const cBrass = hexToLinear("#B68542");

  // Dimensions engineered so building + sidewalk + overhangs stay centered XZ (0,0) and <= 1.25x declared dimensionsM
  const sidePad = 0.18;
  const bW = W - sidePad * 2;
  const curbD = clamp(D * 0.165, 1.85, 2.55);
  const bD = D - curbD;
  const zBack = -D * 0.5;
  const zFront = zBack + bD; // +Z exterior facade plane
  const sidewalkY = 0.18;

  // Floor heights (slab grounded at Y=0.0000 on sides/rear, ground floor interior deck at Y=0.18)
  const parapetH = clamp(0.55 + (numFloors >= 4 ? 0.18 : 0.04), 0.55, 0.80);
  const roofDeckY = H - parapetH;
  const groundFloorH = numFloors === 2
    ? clamp(roofDeckY * 0.54, 3.65, 3.95)
    : clamp(3.85 + (style === "vallarta" || style === "lazaro" ? 0.35 : 0.15), 3.85, 4.35);
  const upperSpanY = Math.max(2.6, roofDeckY - groundFloorH);
  const typFloorH = upperSpanY / Math.max(1, numFloors - 1);

  // Open walkable entrance_main sizing (strictly >= 2.4m wide, >= 3.2m tall)
  const doorW = clamp(bW * 0.30, 2.50, 3.60);
  const doorH = clamp(groundFloorH - 0.56, 3.22, 3.68);
  const lobbyW = Math.min(doorW + 0.44, bW - 2.2);
  const lobbyHalfW = lobbyW * 0.5;
  const lobbyDepth = clamp(bD * 0.35, 3.15, 4.25);
  const lobbyBackZ = zFront - lobbyDepth;

  // Detail tier calibrated to keep triangle count squarely inside [7200, 10800] across 2..6 stories
  const bayCountEst = Math.max(2, Math.round((bW - 0.8) / 3.85));
  const totalBaysEst = bayCountEst * numFloors;
  const detailLvl = totalBaysEst <= 10 ? 3 : (totalBaysEst <= 11 ? 2 : 1);

  const builder = new GltfSceneBuilder(SHARD.id + "_Scene");

  const mConcrete = builder.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mStucco = builder.addMaterial("Guadalajara_Stucco", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mCantera = builder.addMaterial("Cantera_Trim", { roughnessFactor: 0.80, metallicFactor: 0.03 });
  const mHerreria = builder.addMaterial("Herreria_Bronze_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mWood = builder.addMaterial("Timber_Warm", { roughnessFactor: 0.72, metallicFactor: 0.04 });
  const mTerr = builder.addMaterial("Terracotta_Azotea", { roughnessFactor: 0.82, metallicFactor: 0.02 });
  const mGlass = builder.addMaterial("Window_Bronze_Glass", { roughnessFactor: 0.14, metallicFactor: 0.65 });
  const mGlow = builder.addMaterial("Warm_Amber_Glow", {
    roughnessFactor: 0.25,
    metallicFactor: 0.05,
    emissiveFactor: [0.55, 0.34, 0.11],
  });
  const mBrass = builder.addMaterial("Brass_Fixtures", { roughnessFactor: 0.32, metallicFactor: 0.88 });

  // =========================================================================
  // NODE 1: banqueta_018m_curb (0.18m beveled concrete sidewalk resting at Y=0.0000)
  // =========================================================================
  const gCurb = builder.createMeshGroup("banqueta_018m_curb");
  const cbConc = gCurb.addPrimitive(mConcrete, "curb_concrete");
  const cbStone = gCurb.addPrimitive(mCantera, "curb_stone");
  const cbIron = gCurb.addPrimitive(mHerreria, "curb_iron");
  const cbTerr = gCurb.addPrimitive(mTerr, "curb_planters");
  const cbLeaf = gCurb.addPrimitive(mWood, "curb_foliage");
  const cbGlow = gCurb.addPrimitive(mGlow, "curb_lamp_glow");

  const swW = W;
  const swZ0 = zFront - 0.04;
  const swZ1 = D * 0.5;
  const swD = swZ1 - swZ0;
  const swCz = (swZ0 + swZ1) * 0.5;

  // Base structural sidewalk slab resting strictly at Y = 0.0000
  addBeveledSlab(cbConc, 0, 0.0, swCz, swW, sidewalkY - 0.006, swD, 0.028, cConcrete, { aoStrength: 0.28 });

  // Individual scored sidewalk concrete pavers (visual tactile depth at y=0.172..0.180)
  const pCols = clamp(Math.round(swW / 1.85), 5, 10);
  const pRows = 2;
  const pTileW = (swW - 0.18) / pCols;
  const pTileD = (swD - 0.34) / pRows;
  for (let r = 0; r < pRows; r++) {
    for (let c = 0; c < pCols; c++) {
      const tx = -swW * 0.5 + 0.09 + (c + 0.5) * pTileW;
      const tz = swZ0 + 0.06 + (r + 0.5) * pTileD;
      const shade = 0.94 + ((r * 7 + c * 13) % 5) * 0.026;
      safeBox(cbConc, tx, sidewalkY - 0.004, tz, pTileW - 0.028, 0.008, pTileD - 0.028, shadeColor(cConcrete, shade));
    }
  }

  // Individual beveled granite curbstone blocks along +Z street edge resting at Y = 0.0000
  const curbBlocks = clamp(Math.round(swW / 1.65), 6, 12);
  const cbLen = swW / curbBlocks;
  for (let i = 0; i < curbBlocks; i++) {
    const bx = -swW * 0.5 + (i + 0.5) * cbLen;
    const tone = 0.93 + (i % 3) * 0.04;
    addBeveledSlab(cbStone, bx, 0.0, swZ1 - 0.11, cbLen - 0.018, sidewalkY, 0.22, 0.024, shadeColor(cCurbStone, tone));
  }

  // Tactile paving warning strip (guia podotactil) near curb edge
  const tactCount = clamp(Math.round(swW / 1.25), 7, 14);
  const tactStep = (swW - 0.60) / tactCount;
  for (let i = 0; i < tactCount; i++) {
    const tx = -swW * 0.5 + 0.30 + (i + 0.5) * tactStep;
    safeBox(cbTerr, tx, sidewalkY + 0.004, swZ1 - 0.36, tactStep * 0.80, 0.009, 0.22, shadeColor(cTactile, 0.96 + (i % 2) * 0.06));
  }

  // Flanking sidewalk bollards (kept strictly outside entrance_main approach)
  const clearHalfX = doorW * 0.5 + 0.68;
  const bolXs = [];
  for (const sgn of [-1, 1]) {
    bolXs.push(sgn * (clearHalfX + 0.30));
    if (swW > 14.5) bolXs.push(sgn * (swW * 0.5 - 0.95));
  }
  const bolProfile = [
    [0.095, 0.0],
    [0.092, 0.09],
    [0.068, 0.16],
    [0.065, 0.65],
    [0.078, 0.75],
    [0.0, 0.86],
  ];
  for (const bx of bolXs) {
    if (Math.abs(bx) > swW * 0.5 - 0.28) continue;
    cbIron.addLathe(bx, sidewalkY, swZ1 - 0.56, bolProfile, 8, cDark);
  }

  // Two sculpted terracotta/cantera planters flanking the doorway piers
  const planterXs = [];
  for (const sgn of [-1, 1]) {
    const px = sgn * Math.min(swW * 0.5 - 0.85, doorW * 0.5 + 0.95);
    if (Math.abs(px) > doorW * 0.5 + 0.45) planterXs.push(px);
  }
  const potProfile = [
    [0.24, 0.0],
    [0.29, 0.14],
    [0.34, 0.48],
    [0.38, 0.58],
    [0.36, 0.65],
    [0.30, 0.58],
    [0.0, 0.56],
  ];
  for (let pi = 0; pi < planterXs.length; pi++) {
    const px = planterXs[pi];
    const pz = zFront + 0.46;
    cbTerr.addLathe(px, sidewalkY, pz, potProfile, 10, cTerr);
    safeCyl(cbLeaf, px, sidewalkY + 0.54, pz, 0.29, 0.29, 0.03, 8, cSoil);
    cbLeaf.addSphere(px, sidewalkY + 0.82, pz, 0.28, 0.24, 0.26, 4, 6, cFoliage);
    for (let k = 0; k < 2; k++) {
      const a = Math.PI * k + pi * 0.8;
      cbLeaf.addSphere(px + Math.cos(a) * 0.16, sidewalkY + 0.72, pz + Math.sin(a) * 0.14, 0.16, 0.14, 0.16, 4, 5, shadeColor(cFoliage, 0.88 + k * 0.16));
    }
  }

  // Storm drain grate near curb corner
  const drainX = (rng() < 0.5 ? -1 : 1) * (swW * 0.5 - 1.55);
  if (Math.abs(drainX) > clearHalfX + 0.2) {
    safeBox(cbIron, drainX, sidewalkY - 0.002, swZ1 - 0.24, 0.72, 0.012, 0.28, cDark);
    for (let s = 0; s < 4; s++) {
      safeBox(cbStone, drainX - 0.21 + s * 0.14, sidewalkY + 0.004, swZ1 - 0.24, 0.045, 0.008, 0.22, shadeColor(cDark, 0.70));
    }
  }

  // Pedestrian warm-bronze sidewalk lamp post on far side corner
  const lampSide = rng() < 0.5 ? -1 : 1;
  const lampX = lampSide * (swW * 0.5 - 0.52);
  const lampZ = swZ1 - 0.56;
  const lampH = Math.min(3.75, H * 0.48);
  const lampBase = [[0.18, 0.0], [0.15, 0.20], [0.10, 0.52], [0.068, 0.90]];
  cbIron.addLathe(lampX, sidewalkY, lampZ, lampBase, 8, cDark);
  safeCyl(cbIron, lampX, sidewalkY + 0.88, lampZ, 0.062, 0.045, lampH - 0.88, 7, cDark);
  cbIron.addTube([
    [lampX, sidewalkY + lampH, lampZ],
    [lampX - lampSide * 0.08, sidewalkY + lampH + 0.22, lampZ - 0.04],
    [lampX - lampSide * 0.34, sidewalkY + lampH + 0.28, lampZ - 0.06],
  ], 0.028, 5, cDark);
  cbGlow.addSphere(lampX - lampSide * 0.34, sidewalkY + lampH + 0.13, lampZ - 0.06, 0.12, 0.14, 0.12, 5, 6, cGlow);
  safeCyl(cbIron, lampX - lampSide * 0.34, sidewalkY + lampH + 0.24, lampZ - 0.06, 0.16, 0.06, 0.08, 6, cDark);

  // =========================================================================
  // NODE 2: primary_building_mass (HOLLOW entrance_main cavity, grounded Y=0.0000)
  // =========================================================================
  const gMass = builder.createMeshGroup("primary_building_mass");
  const pmStucco = gMass.addPrimitive(mStucco, "mass_stucco");
  const pmCantera = gMass.addPrimitive(mCantera, "mass_cantera");
  const pmPlinth = gMass.addPrimitive(mConcrete, "mass_plinth");
  const pmAccent = gMass.addPrimitive(mTerr, "mass_accent");
  const pmMetal = gMass.addPrimitive(mHerreria, "mass_pipes");

  // Ground floor split strictly around the open entrance_main cavity!
  // Left wing volume (Y = 0.0000 .. groundFloorH)
  const wingW = (bW - lobbyW) * 0.5;
  safeBox(pmStucco, -lobbyHalfW - wingW * 0.5, groundFloorH * 0.5, zBack + bD * 0.5, wingW, groundFloorH, bD, cStucco);
  // Right wing volume (Y = 0.0000 .. groundFloorH)
  safeBox(pmStucco, lobbyHalfW + wingW * 0.5, groundFloorH * 0.5, zBack + bD * 0.5, wingW, groundFloorH, bD, cStucco);
  // Rear core behind lobby back wall (Y = 0.0000 .. groundFloorH)
  const rearCoreD = lobbyBackZ - zBack;
  safeBox(pmStucco, 0, groundFloorH * 0.5, zBack + rearCoreD * 0.5, lobbyW, groundFloorH, rearCoreD, cStucco);
  // Front header lintel band above doorway cavity (leaving X in [-doorW/2, +doorW/2], Y in [0.18, 0.18+doorH] COMPLETELY OPEN!)
  const lintelBotY = sidewalkY + doorH;
  const lintelH = groundFloorH - lintelBotY;
  if (lintelH > 0.04) {
    safeBox(pmStucco, 0, lintelBotY + lintelH * 0.5, zFront - 0.18, lobbyW, lintelH, 0.36, cStucco);
  }
  // Short front wall returns from lobbyW/2 inward to doorW/2 if lobbyW > doorW
  const jambRetW = (lobbyW - doorW) * 0.5;
  if (jambRetW > 0.04) {
    for (const sgn of [-1, 1]) {
      safeBox(pmStucco, sgn * (doorW * 0.5 + jambRetW * 0.5), groundFloorH * 0.5, zFront - 0.18, jambRetW, groundFloorH, 0.36, cStucco);
    }
  }

  // Upper stories structural core (groundFloorH .. roofDeckY)
  const upperH = roofDeckY - groundFloorH;
  const hasTopSetback = numFloors >= 4 && rng() < 0.35;
  if (hasTopSetback) {
    const midTopY = roofDeckY - typFloorH;
    const midH = midTopY - groundFloorH;
    safeBox(pmStucco, 0, groundFloorH + midH * 0.5, zBack + bD * 0.5, bW, midH, bD, cStucco);
    const sbD = bD - 0.85;
    const sbW = bW - 0.28;
    safeBox(pmStucco, 0, midTopY + typFloorH * 0.5, zBack + sbD * 0.5, sbW, typFloorH, sbD, shadeColor(cStucco, 1.03));
  } else {
    safeBox(pmStucco, 0, groundFloorH + upperH * 0.5, zBack + bD * 0.5, bW, upperH, bD, cStucco);
  }

  // Darker stone foundation plinth (zocalo) grounded at Y = 0.0000 around perimeter (NEVER crossing entrance!)
  const plinthH = 0.72;
  // Left/right side plinths
  for (const sgn of [-1, 1]) {
    safeBox(pmPlinth, sgn * (bW * 0.5 + 0.03), plinthH * 0.5, zBack + bD * 0.5, 0.07, plinthH, bD + 0.06, cPlinth);
  }
  // Rear plinth
  safeBox(pmPlinth, 0, plinthH * 0.5, zBack - 0.03, bW + 0.12, plinthH, 0.07, cPlinth);
  // Front plinth split left & right of doorway
  for (const sgn of [-1, 1]) {
    const pw = (bW - doorW) * 0.5;
    safeBox(pmPlinth, sgn * (doorW * 0.5 + pw * 0.5), plinthH * 0.5, zFront + 0.03, pw, plinthH, 0.07, cPlinth);
  }
  // Molded plinth cap ledge (split left/right on +Z)
  for (const sgn of [-1, 1]) {
    const pw = (bW - doorW) * 0.5;
    safeBox(pmCantera, sgn * (doorW * 0.5 + pw * 0.5), plinthH + 0.035, zFront + 0.055, pw + 0.04, 0.07, 0.12, cAccent);
    safeBox(pmCantera, sgn * (bW * 0.5 + 0.055), plinthH + 0.035, zBack + bD * 0.5, 0.12, 0.07, bD + 0.12, cAccent);
  }
  safeBox(pmCantera, 0, plinthH + 0.035, zBack - 0.055, bW + 0.16, 0.07, 0.12, cAccent);

  // Horizontal molded stringcourse slab bands at every floor line
  for (let f = 1; f < numFloors; f++) {
    const fy = groundFloorH + (f - 1) * typFloorH;
    const isTopSetbackFloor = hasTopSetback && f === numFloors - 1;
    const bandW = bW + 0.24;
    const bandD = bD + 0.24;
    safeBox(pmCantera, 0, fy, zBack + bD * 0.5, bandW, 0.18, bandD, f === 1 ? cAccent : cLight);
    if (f === 1 || isTopSetbackFloor) {
      pmCantera.addCorniceProfile(0, fy - 0.10, zBack + bD * 0.5, bandW, 0.14, null, shadeColor(cLight, 0.96), {
        wrapRect: [bW + 0.02, bD + 0.02], height: 0.18,
      });
    }
    // Subtle colored stucco horizontal frieze accent on alternating styles
    if (style === "tapatia" || style === "lazaro") {
      safeBox(pmAccent, 0, fy + 0.14, zFront + 0.03, bW + 0.06, 0.11, 0.07, cTerr);
    }
  }

  // Corner architectural detailing: rusticated cantera quoins (sillares) or modernista vertical fins
  const quoinMode = style === "tapatia" || style === "zapopan";
  const topCornerY = hasTopSetback ? (roofDeckY - typFloorH) : roofDeckY;
  const quoinLevels = clamp(Math.round(topCornerY / 1.55), 5, 9);
  const qStepY = topCornerY / quoinLevels;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cxCorner = sx * (bW * 0.5);
      const czCorner = sz < 0 ? zBack : zFront;
      if (quoinMode) {
        for (let q = 1; q < quoinLevels; q++) {
          const longX = q % 2 === 0;
          const qW = longX ? 0.52 : 0.30;
          const qD = longX ? 0.30 : 0.52;
          const shade = 0.94 + (q % 3) * 0.04;
          safeBox(
            pmCantera,
            cxCorner + sx * 0.04 - sx * qW * 0.42,
            q * qStepY + qStepY * 0.42,
            czCorner + sz * 0.04 - sz * qD * 0.42,
            qW,
            qStepY * 0.78,
            qD,
            shadeColor(cAccent, shade)
          );
        }
      } else {
        // Sleek contemporary full-height vertical corner pilasters
        safeBox(pmCantera, cxCorner + sx * 0.04, topCornerY * 0.5, czCorner + sz * 0.04, 0.36, topCornerY, 0.36, cAccent);
        safeBox(pmAccent, cxCorner + sx * 0.07, topCornerY * 0.5, czCorner + sz * 0.07, 0.14, topCornerY - 0.1, 0.14, shadeColor(cLight, 0.96));
      }
    }
  }

  // Side & rear structural relief pilasters + bajantes pluviales (copper/bronze rainwater downspouts)
  const sidePilasters = Math.max(2, Math.round(bD / 5.4));
  for (let i = 1; i < sidePilasters; i++) {
    const pz = zBack + (bD * i) / sidePilasters;
    for (const sgn of [-1, 1]) {
      safeBox(pmCantera, sgn * (bW * 0.5 + 0.045), topCornerY * 0.5, pz, 0.10, topCornerY, 0.30, shadeColor(cLight, 0.93));
    }
  }
  const rearPilasters = Math.max(2, Math.round(bW / 5.4));
  for (let i = 1; i < rearPilasters; i++) {
    const px = -bW * 0.5 + (bW * i) / rearPilasters;
    safeBox(pmCantera, px, topCornerY * 0.5, zBack - 0.045, 0.30, topCornerY, 0.10, shadeColor(cLight, 0.93));
  }
  // Rainwater downspouts at rear corners
  for (const sgn of [-1, 1]) {
    const dx = sgn * (bW * 0.5 - 0.28);
    const dz = zBack - 0.09;
    safeCyl(pmMetal, dx, 0.0, dz, 0.055, 0.055, roofDeckY - 0.15, 7, cDark);
    const clamps = Math.max(3, Math.min(5, numFloors));
    for (let c = 1; c <= clamps; c++) {
      safeBox(pmMetal, dx, (roofDeckY * c) / (clamps + 1), dz + 0.04, 0.16, 0.06, 0.10, cDark);
    }
  }

  // Modernista celosia terracotta breeze-block accent band panel flanking the upper facade edges
  if (style === "tapatia" || style === "galerias") {
    const celCols = 2;
    const celRows = clamp(Math.round(upperH / 2.8), 2, 4);
    for (const sgn of [-1, 1]) {
      const baseCx = sgn * (bW * 0.5 - 0.42);
      safeBox(pmAccent, baseCx, groundFloorH + upperH * 0.5, zFront + 0.03, 0.44, upperH - 0.3, 0.06, shadeColor(cStucco, 0.86));
      for (let r = 0; r < celRows; r++) {
        for (let c = 0; c < celCols; c++) {
          const cxB = baseCx - 0.11 + c * 0.22;
          const cyB = groundFloorH + 0.55 + (upperH - 1.1) * (r / Math.max(1, celRows - 1));
          safeBox(pmAccent, cxB, cyB, zFront + 0.08, 0.16, 0.048, 0.09, cTerr);
          safeBox(pmAccent, cxB, cyB, zFront + 0.08, 0.048, 0.16, 0.09, cTerr);
        }
      }
    }
  }

  // Ground-floor commercial frieze fascia sign band (blank warm metallic/stone panel, no text)
  if (style === "lazaro" || style === "vallarta") {
    safeBox(pmAccent, 0, groundFloorH - 0.28, zFront + 0.12, bW - 0.3, 0.38, 0.18, shadeColor(cDark, 1.15));
    safeBox(pmCantera, 0, groundFloorH - 0.06, zFront + 0.18, bW - 0.16, 0.08, 0.26, cAccent);
  }

  // =========================================================================
  // NODE 3: street_facade_windows (Recessed windows, mullions, balconies, louvers)
  // =========================================================================
  const gWin = builder.createMeshGroup("street_facade_windows");
  const wFrame = gWin.addPrimitive(mHerreria, "win_frame");
  const wGlass = gWin.addPrimitive(mGlass, "win_glass");
  const wTrim = gWin.addPrimitive(mCantera, "win_trim");
  const wGlow = gWin.addPrimitive(mGlow, "win_glow");
  const wIron = gWin.addPrimitive(mHerreria, "win_iron");
  const wWood = gWin.addPrimitive(mWood, "win_wood");
  const wTerr = gWin.addPrimitive(mTerr, "win_terracotta");

  const awningHex = rng() < 0.5 ? cTerr : (rng() < 0.5 ? hexToLinear("#2D6A4F") : hexToLinear("#9A5B2A"));
  const balPattern = Math.floor(rng() * 3); // 0=full, 1=checker, 2=center-pairs

  const fBays = numFloors >= 5
    ? clamp(Math.round((bW - 0.8) / 4.4), 2, 4)
    : clamp(Math.round((bW - 0.8) / 3.85), 2, 5);
  const fBayStep = (bW - 1.2) / fBays;
  const fStartX = -(bW - 1.2) * 0.5 + fBayStep * 0.5;

  // Ground-floor flanking commercial/residential bays (STRICTLY outside entrance_main!)
  for (let b = 0; b < fBays; b++) {
    const bx = fStartX + b * fBayStep;
    const winW = Math.min(2.15, fBayStep * 0.66);
    if (Math.abs(bx) - winW * 0.5 < doorW * 0.5 + 0.42) continue;
    addWindowAssembly({
      pFrame: wFrame, pGlass: wGlass, pTrim: wTrim, pGlow: wGlow, pIron: wIron, pWood: wWood, pTerr: wTerr,
      cx: bx, yBot: 0.92, zWall: zFront, w: winW, h: Math.min(2.45, groundFloorH - 1.32), side: "+Z",
      style, rng, isGround: true, hasBalcony: false, hasLouver: false,
      hasAwning: style === "vallarta" || style === "lazaro" || rng() < 0.55,
      hasArch: style === "tapatia" && rng() < 0.45,
      hasPlanter: false, detailLvl,
      cTrim: cLight, cDark, cGlass, cGlow, cWood, cTerr, cFoliage, cStucco, awningHexColor: awningHex,
    });
  }

  // Upper-floor +Z hero facade bays
  for (let f = 1; f < numFloors; f++) {
    const fyBase = groundFloorH + (f - 1) * typFloorH;
    const isSbFloor = hasTopSetback && f === numFloors - 1;
    const wallZ = isSbFloor ? (zBack + bD - 0.85) : zFront;
    const winH = Math.min(2.05, typFloorH - 0.88);
    const winW = Math.min(2.10, fBayStep * 0.62);
    for (let b = 0; b < fBays; b++) {
      const bx = fStartX + b * fBayStep;
      if (isSbFloor && Math.abs(bx) + winW * 0.5 > bW * 0.5 - 0.65) continue;
      let hasBal = false;
      if (!isSbFloor) {
        if (detailLvl === 1) hasBal = (f + b) % 2 === 0;
        else if (balPattern === 0) hasBal = f % 2 === 1 || b % 2 === 0;
        else if (balPattern === 1) hasBal = (f + b) % 2 === 0;
        else hasBal = (f >= 1 && (b === 0 || b === fBays - 1 || f === 1));
      }
      addWindowAssembly({
        pFrame: wFrame, pGlass: wGlass, pTrim: wTrim, pGlow: wGlow, pIron: wIron, pWood: wWood, pTerr: wTerr,
        cx: bx, yBot: fyBase + (hasBal ? 0.22 : 0.72), zWall: wallZ, w: winW, h: hasBal ? Math.min(2.35, typFloorH - 0.56) : winH,
        side: "+Z", style, rng, isGround: false, hasBalcony: hasBal,
        hasLouver: !hasBal && (style === "galerias" || style === "lazaro") && rng() < 0.65,
        hasAwning: false,
        hasArch: style === "tapatia" && f === 1 && rng() < 0.35,
        hasPlanter: hasBal && (style === "zapopan" || rng() < 0.55),
        detailLvl,
        cTrim: cLight, cDark, cGlass, cGlow, cWood, cTerr, cFoliage, cStucco, awningHexColor: awningHex,
      });
    }
  }

  // Side facade (-X, +X) compact recessed windows so blocks finish cleanly in 360 degrees
  const sideBays = clamp(Math.round((bD - 1.8) / 5.4), 2, 3);
  const sideStep = (bD - 2.2) / sideBays;
  const sideStartZ = zBack + 1.1 + sideStep * 0.5;
  for (const sgn of [-1, 1]) {
    const sxWall = sgn * (bW * 0.5);
    const sideName = sgn > 0 ? "+X" : "-X";
    for (let f = 1; f < numFloors; f++) {
      if (hasTopSetback && f === numFloors - 1) continue;
      if (detailLvl === 1 && numFloors >= 5 && f % 2 === 0) continue;
      const fyBase = groundFloorH + (f - 1) * typFloorH;
      for (let b = 0; b < sideBays; b++) {
        if (detailLvl === 1 && (f + b) % 2 === 1) continue;
        addCompactSideWindow({
          pFrame: wFrame, pGlass: wGlass, pTrim: wTrim, pGlow: wGlow,
          cx: sxWall, yBot: fyBase + 0.88, zWall: sideStartZ + b * sideStep,
          w: Math.min(1.55, sideStep * 0.44), h: Math.min(1.60, typFloorH - 1.15), side: sideName,
          rng, cTrim: cLight, cDark, cGlass, cGlow,
        });
      }
    }
  }

  // Rear (-Z) compact windows
  const rearBays = clamp(Math.round((bW - 1.8) / 5.4), 2, 3);
  const rearStep = (bW - 2.2) / rearBays;
  const rearStartX = -(bW - 2.2) * 0.5 + rearStep * 0.5;
  for (let f = 1; f < numFloors; f++) {
    if (detailLvl === 1 && numFloors >= 5 && f % 2 === 1) continue;
    const fyBase = groundFloorH + (f - 1) * typFloorH;
    for (let b = 0; b < rearBays; b++) {
      if (detailLvl === 1 && (f + b) % 2 === 0) continue;
      addCompactSideWindow({
        pFrame: wFrame, pGlass: wGlass, pTrim: wTrim, pGlow: wGlow,
        cx: rearStartX + b * rearStep, yBot: fyBase + 0.88, zWall: zBack,
        w: Math.min(1.55, rearStep * 0.44), h: Math.min(1.55, typFloorH - 1.18), side: "-Z",
        rng, cTrim: cLight, cDark, cGlass, cGlow,
      });
    }
  }

  // =========================================================================
  // NODE 4: entrance_main (Open walkable doorway >=2.4x3.2m + deep warm lobby alcove)
  // =========================================================================
  const gEnt = builder.createMeshGroup("entrance_main");
  const eStone = gEnt.addPrimitive(mCantera, "ent_cantera");
  const eWall = gEnt.addPrimitive(mStucco, "ent_lobby_walls");
  const eWood = gEnt.addPrimitive(mWood, "ent_wood");
  const eIron = gEnt.addPrimitive(mHerreria, "ent_iron");
  const eGlow = gEnt.addPrimitive(mGlow, "ent_warm_glow");
  const eBrass = gEnt.addPrimitive(mBrass, "ent_brass");

  const entFloorY = sidewalkY;
  const entTopY = entFloorY + doorH;

  // Threshold sill flush with walkable sidewalk level (0.18m)
  safeBox(eStone, 0, entFloorY - 0.04, zFront + 0.02, doorW + 0.65, 0.08, 0.48, shadeColor(cAccent, 0.90));
  safeBox(eBrass, 0, entFloorY + 0.004, zFront - 0.02, doorW + 0.02, 0.008, 0.08, cBrass);

  // Lobby interior floor spanning z=[lobbyBackZ, zFront], tiled warm terrazzo/cream checkerboard
  safeBox(eStone, 0, entFloorY - 0.08, lobbyBackZ + lobbyDepth * 0.5, lobbyW, 0.16, lobbyDepth, cLight);
  const ltCols = 4, ltRows = 4;
  const ltW = (lobbyW - 0.08) / ltCols;
  const ltD = (lobbyDepth - 0.08) / ltRows;
  for (let r = 0; r < ltRows; r++) {
    for (let c = 0; c < ltCols; c++) {
      const lx = -lobbyHalfW + 0.04 + (c + 0.5) * ltW;
      const lz = lobbyBackZ + 0.04 + (r + 0.5) * ltD;
      const tileC = (r + c) % 2 === 0 ? shadeColor(cLight, 0.98) : shadeColor(cTerr, 0.72);
      safeBox(eStone, lx, entFloorY + 0.004, lz, ltW - 0.02, 0.008, ltD - 0.02, tileC);
    }
  }

  // Lobby left & right interior walls + timber wainscoting + slatted pilasters
  const lobbyH = groundFloorH - entFloorY;
  for (const sgn of [-1, 1]) {
    const wx = sgn * (lobbyHalfW - 0.04);
    safeBox(eWall, wx, entFloorY + lobbyH * 0.5, lobbyBackZ + lobbyDepth * 0.5, 0.08, lobbyH, lobbyDepth, shadeColor(cLight, 0.95));
    // Lower wainscoting base
    safeBox(eWood, wx - sgn * 0.05, entFloorY + 0.55, lobbyBackZ + lobbyDepth * 0.5, 0.04, 1.10, lobbyDepth - 0.08, cWood);
    safeBox(eBrass, wx - sgn * 0.06, entFloorY + 1.12, lobbyBackZ + lobbyDepth * 0.5, 0.04, 0.04, lobbyDepth - 0.10, cBrass);
    // Vertical interior timber slats
    const slats = 4;
    for (let k = 0; k < slats; k++) {
      const sz = lobbyBackZ + 0.45 + ((lobbyDepth - 0.90) * k) / Math.max(1, slats - 1);
      safeBox(eWood, wx - sgn * 0.065, entFloorY + lobbyH * 0.5 + 0.45, sz, 0.05, lobbyH - 1.35, 0.09, shadeColor(cWood, 1.04));
    }
    // Warm amber interior wall sconce on each side wall
    const scZ = lobbyBackZ + lobbyDepth * 0.52;
    safeBox(eBrass, wx - sgn * 0.09, entFloorY + 2.25, scZ, 0.09, 0.18, 0.12, cBrass);
    eGlow.addSphere(wx - sgn * 0.15, entFloorY + 2.30, scZ, 0.085, 0.11, 0.085, 5, 8, cGlow);
  }

  // Lobby back wall with elevator/inner timber double doors, brass mailbox bank, intercom panel
  safeBox(eWall, 0, entFloorY + lobbyH * 0.5, lobbyBackZ + 0.05, lobbyW, lobbyH, 0.10, shadeColor(cLight, 0.90));
  const innerDoorW = Math.min(1.65, lobbyW * 0.56);
  safeBox(eStone, 0, entFloorY + 1.28, lobbyBackZ + 0.13, innerDoorW + 0.24, 2.56, 0.10, cAccent);
  safeBox(eWood, -innerDoorW * 0.24, entFloorY + 1.22, lobbyBackZ + 0.17, innerDoorW * 0.46, 2.42, 0.06, shadeColor(cWood, 0.88));
  safeBox(eWood, innerDoorW * 0.24, entFloorY + 1.22, lobbyBackZ + 0.17, innerDoorW * 0.46, 2.42, 0.06, shadeColor(cWood, 0.92));
  safeBox(eBrass, -0.07, entFloorY + 1.15, lobbyBackZ + 0.22, 0.035, 0.34, 0.05, cBrass);
  safeBox(eBrass, 0.07, entFloorY + 1.15, lobbyBackZ + 0.22, 0.035, 0.34, 0.05, cBrass);
  // Warm mailbox bank on inner right flank (if space permits)
  if (lobbyW > innerDoorW + 0.95) {
    const mbX = lobbyHalfW - 0.34;
    safeBox(eBrass, mbX, entFloorY + 1.48, lobbyBackZ + 0.16, 0.42, 0.72, 0.08, shadeColor(cBrass, 0.82));
    for (let mr = 0; mr < 3; mr++) {
      for (let mc = 0; mc < 2; mc++) {
        safeBox(eIron, mbX - 0.09 + mc * 0.18, entFloorY + 1.26 + mr * 0.22, lobbyBackZ + 0.205, 0.14, 0.17, 0.025, cDark);
      }
    }
  }

  // Lobby coffered ceiling + warm recessed downlights & central pendant lantern
  const ceilY = entFloorY + lobbyH - 0.08;
  safeBox(eWall, 0, ceilY, lobbyBackZ + lobbyDepth * 0.5, lobbyW, 0.14, lobbyDepth, shadeColor(cLight, 0.86));
  for (let cb = 0; cb < 3; cb++) {
    const cz = lobbyBackZ + 0.55 + ((lobbyDepth - 1.1) * cb) / 2;
    safeBox(eWood, 0, ceilY - 0.10, cz, lobbyW - 0.08, 0.10, 0.14, cWood);
  }
  const pZ = lobbyBackZ + lobbyDepth * 0.54;
  safeCyl(eBrass, 0, ceilY - 0.55, pZ, 0.018, 0.018, 0.46, 6, cBrass);
  eGlow.addSphere(0, ceilY - 0.62, pZ, 0.20, 0.16, 0.20, 6, 10, cGlow);
  safeCyl(eBrass, 0, ceilY - 0.51, pZ, 0.24, 0.08, 0.07, 10, cBrass);

  // Open wrought-iron double entrance doors swung inward open against left/right alcove jambs!
  const leafW = Math.min(1.08, lobbyDepth * 0.36);
  for (const sgn of [-1, 1]) {
    const doorX = sgn * (doorW * 0.5 - 0.06);
    const doorZ = zFront - 0.22 - leafW * 0.5;
    safeBox(eWood, doorX, entFloorY + doorH * 0.48, doorZ, 0.065, doorH - 0.18, leafW, shadeColor(cWood, 0.85));
    safeBox(eIron, doorX - sgn * 0.04, entFloorY + doorH * 0.48, doorZ, 0.025, doorH - 0.28, leafW - 0.14, cDark);
    safeBox(eBrass, doorX - sgn * 0.065, entFloorY + 1.08, doorZ - leafW * 0.32, 0.035, 0.32, 0.035, cBrass);
  }

  // Exterior sculpted cantera portal jambs (left & right of open doorway — NEVER covering the void!)
  for (const sgn of [-1, 1]) {
    const jx = sgn * (doorW * 0.5 + 0.20);
    // Pilaster base plinth
    safeBox(eStone, jx, entFloorY + 0.32, zFront + 0.16, 0.44, 0.64, 0.36, shadeColor(cAccent, 0.90));
    // Sculpted shaft
    safeBox(eStone, jx, entFloorY + 0.64 + (doorH - 0.64) * 0.5, zFront + 0.14, 0.36, doorH - 0.64, 0.30, cAccent);
    // Fluted brass accent reveal
    safeBox(eBrass, jx, entFloorY + 0.68 + (doorH - 0.80) * 0.5, zFront + 0.295, 0.08, doorH - 0.90, 0.03, cBrass);
    // Capital molding
    safeBox(eStone, jx, entTopY + 0.05, zFront + 0.18, 0.48, 0.18, 0.38, cLight);
    // Exterior warm lantern sconce flanking the portal
    safeBox(eIron, jx + sgn * 0.32, entFloorY + 2.38, zFront + 0.14, 0.12, 0.24, 0.18, cDark);
    eGlow.addSphere(jx + sgn * 0.32, entFloorY + 2.42, zFront + 0.23, 0.08, 0.11, 0.08, 5, 8, cGlow);
  }

  // Sculpted lintel header & decorative transom grille STRICTLY ABOVE clear doorway opening (Y >= entTopY)
  safeBox(eStone, 0, entTopY + 0.14, zFront + 0.16, doorW + 0.88, 0.28, 0.42, cLight);
  safeBox(eIron, 0, entTopY + 0.03, zFront - 0.02, doorW, 0.06, 0.14, cDark);
  // Decorative transom divider frame above doorway inside header zone
  const trH = Math.max(0.18, Math.min(0.28, groundFloorH - entTopY - 0.10));
  if (trH >= 0.18) {
    for (let k = -2; k <= 2; k++) {
      safeBox(eBrass, k * (doorW * 0.18), entTopY + trH * 0.5, zFront + 0.14, 0.035, trH, 0.06, cBrass);
    }
  }

  // Exterior entrance canopy marquise (marquesina) projecting above the portal
  const marqD = clamp(curbD * 0.58, 1.05, 1.38);
  const marqW = doorW + 1.35;
  const marqY = entTopY + 0.30;
  safeBox(eStone, 0, marqY, zFront + marqD * 0.5, marqW, 0.16, marqD, shadeColor(cLight, 0.96));
  safeBox(eIron, 0, marqY + 0.09, zFront + marqD * 0.5, marqW + 0.06, 0.06, marqD + 0.05, cDark);
  safeBox(eBrass, 0, marqY - 0.01, zFront + marqD + 0.02, marqW + 0.02, 0.06, 0.04, cBrass);
  // Diagonal bronze tension rods supporting marquise
  for (const sgn of [-1, 1]) {
    eIron.addTube([
      [sgn * (marqW * 0.42), marqY + 0.06, zFront + marqD * 0.85],
      [sgn * (marqW * 0.42), marqY + 0.72, zFront + 0.06],
    ], 0.026, 6, cDark);
  }

  // =========================================================================
  // NODE 5: azotea_roof_parapet (Waterproof azotea, parapet, tinaco, solar heater)
  // =========================================================================
  const gRoof = builder.createMeshGroup("azotea_roof_parapet");
  const rDeck = gRoof.addPrimitive(mTerr, "roof_deck");
  const rPara = gRoof.addPrimitive(mStucco, "roof_parapet");
  const rTrim = gRoof.addPrimitive(mCantera, "roof_trim");
  const rIron = gRoof.addPrimitive(mHerreria, "roof_iron");
  const rTank = gRoof.addPrimitive(mWood, "roof_tinaco");
  const rTube = gRoof.addPrimitive(mGlass, "roof_solar_tubes");
  const rBrass = gRoof.addPrimitive(mBrass, "roof_pipes");

  const rW = hasTopSetback ? (bW - 0.28) : bW;
  const rD = hasTopSetback ? (bD - 0.85) : bD;
  const rCz = zBack + rD * 0.5;
  const paraT = 0.28;

  // Waterproof elastomeric roof deck (impermeabilizante)
  safeBox(rDeck, 0, roofDeckY + 0.04, rCz, rW - paraT * 0.5, 0.08, rD - paraT * 0.5, cRoofDeck);

  // Perimeter parapet walls (pretil) + molded wrapRect coping cornice
  for (const sgn of [-1, 1]) {
    safeBox(rPara, sgn * (rW * 0.5 - paraT * 0.5), roofDeckY + parapetH * 0.5, rCz, paraT, parapetH, rD, shadeColor(cStucco, 0.96));
    safeBox(rPara, 0, roofDeckY + parapetH * 0.5, rCz + sgn * (rD * 0.5 - paraT * 0.5), rW, parapetH, paraT, shadeColor(cStucco, 0.96));
  }
  rTrim.addCorniceProfile(0, roofDeckY + parapetH - 0.14, rCz, rW, 0.16, null, cLight, {
    wrapRect: [rW + 0.02, rD + 0.02], height: 0.20,
  });
  // Top coping cap slabs (pecho paloma)
  for (const sgn of [-1, 1]) {
    safeBox(rTrim, sgn * (rW * 0.5 - paraT * 0.5), roofDeckY + parapetH + 0.08, rCz, paraT + 0.14, 0.09, rD + 0.14, cAccent);
    safeBox(rTrim, 0, roofDeckY + parapetH + 0.08, rCz + sgn * (rD * 0.5 - paraT * 0.5), rW + 0.14, 0.09, paraT + 0.14, cAccent);
  }

  // Terracotta rainwater gargolas/scuppers projecting through rear parapet
  for (const sgn of [-1, 1]) {
    safeBox(rDeck, sgn * (rW * 0.30), roofDeckY + 0.16, zBack - 0.14, 0.18, 0.12, 0.34, shadeColor(cTerr, 0.85));
  }

  // Clamp rooftop height strictly within <= 1.22x H (keeps 2-story 7.3m blocks well inside <= 1.25x!)
  const maxRoofAddH = Math.min(1.85, H * 0.21);

  // Stairwell access bulkhead (cubo de escalera) positioned rear corner
  const mirr = rng() < 0.5 ? -1 : 1;
  const bulkW = Math.min(2.65, rW * 0.32);
  const bulkD = Math.min(2.85, rD * 0.32);
  const bulkH = clamp(maxRoofAddH * 0.92, 1.38, 1.85);
  const bulkX = mirr * (rW * 0.5 - bulkW * 0.5 - 0.72);
  const bulkZ = zBack + bulkD * 0.5 + 0.72;
  safeBox(rPara, bulkX, roofDeckY + 0.08 + bulkH * 0.5, bulkZ, bulkW, bulkH, bulkD, shadeColor(cStucco, 0.93));
  safeBox(rTrim, bulkX, roofDeckY + 0.10 + bulkH, bulkZ, bulkW + 0.24, 0.12, bulkD + 0.24, cLight);
  // Metal access door on bulkhead front
  safeBox(rIron, bulkX, roofDeckY + 0.08 + bulkH * 0.44, bulkZ + bulkD * 0.5 + 0.03, 0.82, bulkH * 0.82, 0.06, cDark);
  safeBox(rBrass, bulkX + 0.26, roofDeckY + 0.08 + bulkH * 0.40, bulkZ + bulkD * 0.5 + 0.07, 0.05, 0.12, 0.04, cBrass);

  // Sculpted 1100L tinaco water tank on steel/masonry pedestal
  const tinX = -mirr * (rW * 0.5 - 1.55);
  const tinZ = zBack + 1.65;
  const standH = clamp(maxRoofAddH * 0.28, 0.32, 0.52);
  const tankH = clamp(maxRoofAddH * 0.68, 0.92, 1.24);
  // Steel stand platform & legs
  safeBox(rIron, tinX, roofDeckY + 0.08 + standH, tinZ, 1.26, 0.08, 1.26, cDark);
  for (const lx of [-0.52, 0.52]) {
    for (const lz of [-0.52, 0.52]) {
      safeBox(rIron, tinX + lx, roofDeckY + 0.08 + standH * 0.5, tinZ + lz, 0.08, standH, 0.08, cDark);
    }
  }
  const rib = tankH / 1.15;
  const tinProfile = [
    [0.0, 0.0],
    [0.54, 0.0],
    [0.56, 0.08 * rib],
    [0.53, 0.15 * rib],
    [0.57, 0.32 * rib],
    [0.53, 0.40 * rib],
    [0.57, 0.58 * rib],
    [0.53, 0.66 * rib],
    [0.56, 0.84 * rib],
    [0.48, 0.98 * rib],
    [0.24, 1.07 * rib],
    [0.24, 1.13 * rib],
    [0.27, 1.14 * rib],
    [0.0, 1.16 * rib],
  ];
  rTank.addLathe(tinX, roofDeckY + 0.12 + standH, tinZ, tinProfile, detailLvl >= 2 ? 16 : 12, cTinaco);
  // Copper supply & overflow pipes running cleanly from tinaco base into roof
  rBrass.addTube([
    [tinX + 0.50, roofDeckY + 0.24 + standH, tinZ],
    [tinX + 0.72, roofDeckY + 0.24 + standH, tinZ],
    [tinX + 0.72, roofDeckY + 0.16, tinZ],
    [bulkX, roofDeckY + 0.16, tinZ],
  ], 0.032, 6, cBrass);

  // Evacuated-tube solar water heater (calentador solar) angled on roof deck
  const solX = -mirr * Math.min(rW * 0.20, Math.max(0.0, rW * 0.5 - 3.35));
  const solZ = rCz + Math.min(1.6, rD * 0.16);
  const solW = Math.min(2.10, rW * 0.28);
  const solFrameH = 0.78;
  // Anodized A-frame legs
  for (const sgn of [-1, 1]) {
    const fx = solX + sgn * (solW * 0.42);
    rIron.addTube([[fx, roofDeckY + 0.08, solZ - 0.58], [fx, roofDeckY + solFrameH + 0.18, solZ - 0.48]], 0.030, 6, cDark);
    rIron.addTube([[fx, roofDeckY + 0.08, solZ + 0.72], [fx, roofDeckY + solFrameH + 0.18, solZ - 0.48]], 0.030, 6, cDark);
    rIron.addTube([[fx, roofDeckY + 0.08, solZ - 0.58], [fx, roofDeckY + 0.08, solZ + 0.72]], 0.028, 6, cDark);
  }
  // Horizontal insulated header tank (oriented cylinder along X)
  addOrientedCylinder(
    rTank,
    [solX - solW * 0.5, roofDeckY + solFrameH + 0.22, solZ - 0.48],
    [solX + solW * 0.5, roofDeckY + solFrameH + 0.22, solZ - 0.48],
    0.20, 0.20, detailLvl >= 2 ? 14 : 10, cLight
  );
  // Bottom manifold collector tray
  safeBox(rIron, solX, roofDeckY + 0.15, solZ + 0.74, solW * 0.96, 0.10, 0.14, cDark);
  // Evacuated dark-amber/bronze collector tubes
  const nTubes = detailLvl >= 3 ? 14 : (detailLvl >= 2 ? 11 : 8);
  for (let t = 0; t < nTubes; t++) {
    const tx = solX - solW * 0.42 + (solW * 0.84 * t) / Math.max(1, nTubes - 1);
    addOrientedCylinder(
      rTube,
      [tx, roofDeckY + 0.17, solZ + 0.72],
      [tx, roofDeckY + solFrameH + 0.14, solZ - 0.36],
      0.032, 0.032, 6, cSolarTube, { cap: false }
    );
  }

  // Rooftop AC condenser units (warm sand-bronze housings) & vent chimney stack
  const acCount = numFloors >= 4 ? 2 : 1;
  for (let a = 0; a < acCount; a++) {
    const ax = mirr * (rW * 0.5 - 1.15);
    const az = zBack + rD - 1.45 - a * 1.15;
    safeBox(rTrim, ax, roofDeckY + 0.14, az, 0.92, 0.12, 0.48, cConcrete);
    safeBox(rPara, ax, roofDeckY + 0.52, az, 0.84, 0.66, 0.38, shadeColor(cConcrete, 1.04));
    safeCyl(rIron, ax - 0.16, roofDeckY + 0.52, az + 0.19, 0.21, 0.21, 0.04, 10, cDark);
    for (let g = 0; g < 3; g++) {
      safeBox(rIron, ax + 0.24, roofDeckY + 0.38 + g * 0.14, az + 0.20, 0.20, 0.035, 0.03, cDark);
    }
  }
  // Chimney/plumbing vent pipe with conical rain cap
  const vx = bulkX - mirr * (bulkW * 0.6 + 0.45);
  const vz = bulkZ + 0.2;
  safeCyl(rBrass, vx, roofDeckY + 0.08, vz, 0.09, 0.09, Math.min(1.05, maxRoofAddH * 0.68), 8, cBrass);
  safeCyl(rIron, vx, roofDeckY + 0.08 + Math.min(1.05, maxRoofAddH * 0.68), vz, 0.18, 0.04, 0.12, 8, cDark);

  // Front parapet warm-timber pergola beam detail on Galerias / Tapatia / Zapopan styles
  if (rW > 10.5 && (style === "galerias" || style === "zapopan" || style === "tapatia")) {
    const pergW = Math.min(4.6, rW * 0.42);
    const pergD = Math.min(1.9, rD * 0.20);
    const pergZ = rCz + rD * 0.5 - pergD * 0.5 - 0.55;
    const pergH = Math.min(1.38, maxRoofAddH * 0.78);
    for (const sgn of [-1, 1]) {
      safeBox(rIron, sgn * (pergW * 0.48), roofDeckY + 0.08 + pergH * 0.5, pergZ - pergD * 0.42, 0.10, pergH, 0.10, cDark);
      safeBox(rIron, sgn * (pergW * 0.48), roofDeckY + 0.08 + pergH * 0.5, pergZ + pergD * 0.42, 0.10, pergH, 0.10, cDark);
    }
    const pSlats = detailLvl >= 2 ? 7 : 5;
    for (let s = 0; s < pSlats; s++) {
      const sx = -pergW * 0.5 + (pergW * s) / Math.max(1, pSlats - 1);
      safeBox(rTank, sx, roofDeckY + 0.08 + pergH, pergZ, 0.09, 0.12, pergD + 0.20, cWood);
    }
    safeBox(rIron, 0, roofDeckY + 0.08 + pergH - 0.08, pergZ - pergD * 0.42, pergW + 0.18, 0.08, 0.08, cDark);
    safeBox(rIron, 0, roofDeckY + 0.08 + pergH - 0.08, pergZ + pergD * 0.42, pergW + 0.18, 0.08, 0.08, cDark);
  }

  // Authentic Guadalajara rooftop lavadero, clothesline frame, & terracotta planters on spacious low-rise azoteas
  const countSceneTris = () => {
    let t = 0;
    for (const grp of builder.meshGroups) {
      for (const mb of grp.primitives) t += mb.triangleCount;
    }
    return t;
  };
  if (countSceneTris() < 7600) {
    // Masonry lavadero sink with concrete scrub basin & faucet stand
    const lvX = mirr * Math.min(rW * 0.25, Math.max(0.4, rW * 0.5 - 2.3));
    const lvZ = bulkZ + bulkD * 0.5 + 1.15;
    safeBox(rTrim, lvX - 0.36, roofDeckY + 0.42, lvZ, 0.14, 0.72, 0.62, cConcrete);
    safeBox(rTrim, lvX + 0.36, roofDeckY + 0.42, lvZ, 0.14, 0.72, 0.62, cConcrete);
    safeBox(rTrim, lvX, roofDeckY + 0.76, lvZ, 1.02, 0.10, 0.74, shadeColor(cConcrete, 1.05));
    safeBox(rDeck, lvX, roofDeckY + 0.88, lvZ - 0.24, 0.96, 0.22, 0.12, cConcrete);
    safeBox(rDeck, lvX, roofDeckY + 0.88, lvZ + 0.24, 0.96, 0.22, 0.12, cConcrete);
    safeCyl(rBrass, lvX - 0.22, roofDeckY + 0.82, lvZ - 0.24, 0.025, 0.025, 0.34, 6, cBrass);
    // Steel clothesline T-posts + dual warm-wire lines
    const clZ0 = Math.max(bulkZ + 0.6, rCz - 1.2);
    const clZ1 = Math.min(rCz + rD * 0.5 - 1.8, clZ0 + 3.2);
    const clX = -mirr * Math.max(0.9, rW * 0.28);
    if (clZ1 - clZ0 > 1.2) {
      for (const pz of [clZ0, clZ1]) {
        safeCyl(rIron, clX, roofDeckY + 0.08, pz, 0.032, 0.032, 1.38, 6, cDark);
        safeBox(rIron, clX, roofDeckY + 1.46, pz, 0.95, 0.045, 0.045, cDark);
      }
      for (const ox of [-0.36, 0.0, 0.36]) {
        rBrass.addTube([[clX + ox, roofDeckY + 1.46, clZ0], [clX + ox, roofDeckY + 1.46, clZ1]], 0.014, 5, cBrass);
      }
    }
    // Pair of rooftop terracotta planter pots along the front terrace wall
    for (const sgn of [-1, 1]) {
      const rx = sgn * Math.min(rW * 0.34, 3.8);
      const rz = rCz + rD * 0.5 - 0.72;
      rDeck.addLathe(rx, roofDeckY + 0.08, rz, [[0.20, 0.0], [0.28, 0.32], [0.32, 0.44], [0.28, 0.48], [0.0, 0.42]], 10, cTerr);
      rTank.addSphere(rx, roofDeckY + 0.68, rz, 0.24, 0.22, 0.24, 5, 7, cFoliage);
    }
  }

  // Register exact 5 required named glTF nodes (each as scene root)
  builder.addNode({ name: "banqueta_018m_curb", mesh: gCurb.index, isRoot: true });
  builder.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });
  builder.addNode({ name: "street_facade_windows", mesh: gWin.index, isRoot: true });
  builder.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
  builder.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index, isRoot: true });

  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = builder.writeGlb(glbPath);

  const manifest = {
    id: SHARD.id,
    wave: SHARD.wave,
    title: SHARD.title,
    category: SHARD.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    authorAlias: "agyr",
    glbFile: SHARD.glbFile,
    builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat,
    lon: SHARD.lon,
    catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg,
    streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM,
    uiAccentHex: SHARD.uiAccentHex,
    parts: SHARD.requiredParts,
    entrances: [
      {
        name: "entrance_main",
        facing: "+Z",
        widthM: Number(doorW.toFixed(3)),
        heightM: Number(doorH.toFixed(3)),
        position: [0, 0.18, Number(zFront.toFixed(3))],
      },
    ],
    stats: {
      bytes: stats.bytes,
      vertices: stats.vertices,
      triangles: stats.triangles,
      nodes: stats.nodes,
    },
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };

  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { glbPath, manifestPath, manifest, stats };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log(
    "[BUILT] " + SHARD.id + " | " + res.stats.triangles + " tris | " + res.stats.kb + " KB | minY=" + res.stats.bboxMin[1] + "m | maxY=" + res.stats.bboxMax[1] + "m"
  );
}
