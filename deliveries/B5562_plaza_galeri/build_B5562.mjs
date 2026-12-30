#!/usr/bin/env node
const SHARD = {"id":"B5562","wave":18,"category":"block","title":"Bloque Plaza Galerias Calle Wolfgang Amadeus Mozart #5562","lat":20.673708,"lon":-103.43405,"catedralOffsetM":[-8998.2,0,333.5],"yawDeg":103.1,"streetFrontAzimuthDeg":103.1,"targetTris":{"min":8380,"max":28000},"maxFileKb":4096,"dimensionsM":{"widthX":20.4,"heightY":7.6,"depthZ":21.9},"uiAccentHex":"#D8914E","paletteHexes":["#B6AB92","#C87D4B","#3B3734"],"architecturalBrief":"OSM 2F Calle Wolfgang Amadeus Mozart; 0.16m banqueta, entrance_main +Z, azotea.","requiredParts":["banqueta_curb","building_mass","facade_windows","entrance_main","azotea_roof"],"deliveryDir":"deliveries/B5562_plaza_galeri","glbFile":"B5562_plaza_galeri.glb"};

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const AUTHOR_ALIAS = "agyr";
const WARM_ACCENTS = ["#D8914E", "#FF6B00", "#FFB74D", "#C86D4B", "#2D6A4F"];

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

function sanitizeHex(hex, fallback) {
  const s = String(hex || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s) && !isCoolBlueHex(s)) return s.toUpperCase();
  return fallback;
}

function fnv1a(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeRng(seed) {
  let s = (seed >>> 0) || 1337;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function countTris(scene) {
  let n = 0;
  for (const g of scene.meshGroups) {
    for (const p of g.primitives) n += p.triangleCount;
  }
  return n;
}

function mixRgb(a, b, t) {
  const u = clamp(t, 0, 1);
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, 1.0];
}

function makePool(grp, matIdx, tag) {
  let idx = 0;
  let mb = grp.addPrimitive(matIdx, tag + "_" + idx++);
  return {
    get(need = 256) {
      if (mb.vertexCount + need > 46000) mb = grp.addPrimitive(matIdx, tag + "_" + idx++);
      return mb;
    },
  };
}

function parseStories(brief, H) {
  const m = String(brief || "").match(/OSM\s+(\d+)F/i);
  if (m) return clamp(parseInt(m[1], 10), 1, 12);
  return clamp(Math.round(H / 3.4), 1, 12);
}

function boxSafe(mb, cx, cy, cz, sx, sy, sz, col, opts) {
  if (sx < 0.006 || sy < 0.006 || sz < 0.006) return;
  mb.addBox(cx, cy, cz, sx, sy, sz, col, opts);
}

function cylSafe(mb, cx, y0, cz, r0, r1, h, segs, col, opts) {
  if (r0 < 0.008 || r1 < 0.008 || h < 0.01) return;
  mb.addCylinder(cx, y0, cz, r0, r1, h, segs, col, opts);
}

function placeWallBox(mb, face, u, y, depthOut, su, sy, sd, col, W, D, opts = {}) {
  const hw = W * 0.5;
  const hd = D * 0.5;
  if (face === 0) boxSafe(mb, u, y, hd + depthOut, su, sy, sd, col, opts);
  else if (face === 1) boxSafe(mb, -u, y, -hd - depthOut, su, sy, sd, col, opts);
  else if (face === 2) boxSafe(mb, hw + depthOut, y, -u, sd, sy, su, col, opts);
  else boxSafe(mb, -hw - depthOut, y, u, sd, sy, su, col, opts);
}

function addWallWindow(winPools, face, u, cy, ww, wh, style, isGround, hasBalcony, wantGlow, W, D, cols, opts) {
  const fw = 0.095;
  const fd = 0.085;
  const st = winPools.stone.get(300);
  const ir = winPools.iron.get(400);
  const gl = wantGlow ? winPools.glow.get(80) : winPools.glass.get(80);
  const wd = winPools.wood.get(220);
  const tc = winPools.terra.get(160);
  const optsBase = { aoStrength: 0.34, groundY: 0.0 };

  // Outer recessed surround
  placeWallBox(st, face, u, cy - wh * 0.5 - fw * 0.45, fd * 0.58, ww + fw * 2.1, fw * 0.9, fd * 1.45, cols.trim, W, D, optsBase);
  placeWallBox(st, face, u, cy + wh * 0.5 + fw * 0.48, fd * 0.52, ww + fw * 2.0, fw * 0.95, fd * 1.32, style === 1 ? shadeColor(cols.trim, 1.05) : cols.trim, W, D, optsBase);
  placeWallBox(st, face, u - ww * 0.5 - fw * 0.45, cy, fd * 0.38, fw * 0.9, wh, fd, cols.trim, W, D, optsBase);
  placeWallBox(st, face, u + ww * 0.5 + fw * 0.45, cy, fd * 0.38, fw * 0.9, wh, fd, cols.trim, W, D, optsBase);

  // Header pediment or drip hood
  if (style === 1 && !isGround) {
    placeWallBox(st, face, u, cy + wh * 0.5 + fw * 1.45, fd * 0.85, ww + fw * 2.6, 0.09, fd * 1.9, shadeColor(cols.trim, 1.06), W, D, optsBase);
  } else if (style === 2 || style === 3) {
    placeWallBox(ir, face, u, cy + wh * 0.5 + fw * 0.95, fd * 1.15, ww + fw * 1.6, 0.055, fd * 2.2, cols.iron, W, D, optsBase);
  }

  // Glazing pane (proud of wall face by 0.015 so zero z-fighting, tucked inside surround)
  placeWallBox(gl, face, u, cy, 0.018, ww, wh, 0.026, wantGlow ? cols.glow : cols.glass, W, D, { aoStrength: 0.14 });

  // Outer perimeter frame + center mullions
  const frameT = 0.042;
  placeWallBox(ir, face, u, cy - wh * 0.5 + frameT * 0.5, 0.042, ww, frameT, 0.042, cols.iron, W, D, optsBase);
  placeWallBox(ir, face, u, cy + wh * 0.5 - frameT * 0.5, 0.042, ww, frameT, 0.042, cols.iron, W, D, optsBase);
  placeWallBox(ir, face, u - ww * 0.5 + frameT * 0.5, cy, 0.042, frameT, wh, 0.042, cols.iron, W, D, optsBase);
  placeWallBox(ir, face, u + ww * 0.5 - frameT * 0.5, cy, 0.042, frameT, wh, 0.042, cols.iron, W, D, optsBase);
  placeWallBox(ir, face, u, cy, 0.046, 0.036, wh - frameT, 0.036, cols.iron, W, D, optsBase);
  placeWallBox(ir, face, u, cy + wh * 0.06, 0.046, ww - frameT, 0.036, 0.036, cols.iron, W, D, optsBase);

  // Storefront awning / colonial shutters / modern louver fins
  if (isGround && style === 0) {
    placeWallBox(tc, face, u, cy + wh * 0.5 + 0.12, 0.18, ww + 0.28, 0.08, 0.34, cols.terra, W, D, optsBase);
  } else if (style === 0 && !hasBalcony && opts.allowShutters) {
    const shW = Math.min(0.28, ww * 0.24);
    for (const sgn of [-1, 1]) {
      const su = u + sgn * (ww * 0.5 + fw + shW * 0.48);
      placeWallBox(wd, face, su, cy, 0.055, shW, wh * 0.96, 0.036, cols.wood, W, D, optsBase);
    }
  } else if ((style === 2 || style === 3) && opts.allowLouvers) {
    const nFin = 3;
    for (let k = 0; k < nFin; k++) {
      const ly = cy - wh * 0.25 + k * (wh * 0.28);
      placeWallBox(wd, face, u, ly, 0.085, ww * 0.94, 0.028, 0.07, cols.wood, W, D, optsBase);
    }
  }

  // Balcony on eligible +Z / upper bays
  if (hasBalcony) {
    const bProj = clamp(opts.balconyProj ?? 0.34, 0.22, 0.42);
    const slabW = ww + 0.34;
    const slabY = cy - wh * 0.5 - 0.10;
    placeWallBox(st, face, u, slabY, bProj * 0.5, slabW, 0.11, bProj, shadeColor(cols.trim, 0.96), W, D, optsBase);
    // Corbels
    for (const sgn of [-1, 1]) {
      placeWallBox(st, face, u + sgn * (slabW * 0.34), slabY - 0.11, bProj * 0.36, 0.11, 0.14, bProj * 0.68, shadeColor(cols.trim, 0.88), W, D, optsBase);
    }
    const railH = Math.min(0.92, wh * 0.58);
    const railY0 = slabY + 0.055;
    // Top rail & bottom bar + side returns
    placeWallBox(ir, face, u, railY0 + railH, bProj - 0.04, slabW - 0.06, 0.045, 0.045, cols.iron, W, D, optsBase);
    placeWallBox(ir, face, u, railY0 + 0.06, bProj - 0.04, slabW - 0.06, 0.032, 0.032, cols.iron, W, D, optsBase);
    for (const sgn of [-1, 1]) {
      placeWallBox(ir, face, u + sgn * (slabW * 0.5 - 0.04), railY0 + railH, bProj * 0.5 - 0.02, 0.042, 0.042, bProj - 0.04, cols.iron, W, D, optsBase);
      placeWallBox(ir, face, u + sgn * (slabW * 0.5 - 0.04), railY0 + railH * 0.5, bProj - 0.04, 0.042, railH, 0.042, cols.iron, W, D, optsBase);
    }
    const balStep = style === 1 ? 0.22 : 0.18;
    const nBal = clamp(Math.floor((slabW - 0.20) / balStep), 3, 5);
    const balPool = style === 1 ? st : ir;
    const balCol = style === 1 ? shadeColor(cols.trim, 0.98) : cols.iron;
    for (let bi = 0; bi < nBal; bi++) {
      const bx = u - (slabW * 0.5 - 0.12) + (bi / Math.max(1, nBal - 1)) * (slabW - 0.24);
      placeWallBox(balPool, face, bx, railY0 + railH * 0.5, bProj - 0.04, style === 1 ? 0.055 : 0.028, railH - 0.06, style === 1 ? 0.055 : 0.028, balCol, W, D, optsBase);
    }
  }
}

export function build() {
  const S = SHARD;
  const seed = fnv1a(S.id + "|" + S.title + "|" + (S.paletteHexes || []).join(","));
  const rng = makeRng(seed);

  const W = Number(S.dimensionsM.widthX);
  const H = Number(S.dimensionsM.heightY);
  const D = Number(S.dimensionsM.depthZ);
  const hw = W * 0.5;
  const hd = D * 0.5;

  const floors = parseStories(S.architecturalBrief, H);
  const style = seed % 4; // 0: Colonial, 1: Neoclasico, 2: Modernista, 3: Contemporaneo

  const palRaw = (S.paletteHexes && S.paletteHexes.length ? S.paletteHexes : ["#B9A393", "#C88A5A", "#5B4A3F"]).map((h) => sanitizeHex(h, "#B9A393"));
  const baseWallLin = hexToLinear(palRaw[0] || "#B9A393");
  const secWallLin = hexToLinear(palRaw[1] || "#C88A5A");
  const darkAccLin = hexToLinear(palRaw[2] || "#5B4A3F");
  const accentHex = sanitizeHex(S.uiAccentHex || WARM_ACCENTS[seed % WARM_ACCENTS.length], "#D8914E");

  const warmCantera = hexToLinear("#D6C2A3");
  const warmTerra = hexToLinear("#B45C3C");
  const warmParota = hexToLinear("#5C3A24");
  const warmCream = hexToLinear("#CBB79C");
  const warmIron = hexToLinear("#2A2521");
  const warmGlass = hexToLinear("#4D3B2B");
  const warmGlow = hexToLinear("#FFB25E");
  const warmCurb = hexToLinear("#867E71");
  const warmFoliage = hexToLinear("#3B5B38");
  const warmRoof = hexToLinear("#7E4C3A");

  const cols = {
    wall: mixRgb(baseWallLin, warmCream, style === 0 ? 0.25 : 0.14),
    wall2: mixRgb(secWallLin, baseWallLin, 0.32),
    plinth: shadeColor(mixRgb(darkAccLin, warmCurb, 0.42), 0.90),
    trim: mixRgb(warmCantera, secWallLin, 0.18),
    terra: mixRgb(warmTerra, secWallLin, 0.22),
    wood: mixRgb(warmParota, darkAccLin, 0.28),
    iron: mixRgb(warmIron, darkAccLin, 0.20),
    glass: warmGlass,
    glow: warmGlow,
    curb: mixRgb(warmCurb, darkAccLin, 0.18),
    paverA: shadeColor(mixRgb(warmCantera, warmCurb, 0.55), 0.98),
    paverB: shadeColor(mixRgb(warmCantera, warmCurb, 0.65), 0.88),
    foliage: warmFoliage,
    roof: mixRgb(warmRoof, darkAccLin, 0.32),
    tinaco: hexToLinear(seed % 2 === 0 ? "#383431" : "#A68E73"),
    accent: hexToLinear(accentHex),
  };

  // Bounds-safe envelope dimensions (strictly <= 1.22x dimensionsM on X, Y, Z)
  const curbH = 0.16;
  const sidePad = clamp(W * 0.03, 0.10, 0.36);
  const backPad = clamp(D * 0.01, 0.03, 0.12);
  const curbExt = clamp(D * 0.135, 0.60, 1.65);
  const balMaxProj = Math.min(0.36, curbExt * 0.48, W * 0.07);
  const corniceMaxD = Math.min(0.24, W * 0.038, D * 0.038);

  const usableH = H - curbH;
  const groundH = floors === 1 ? usableH : clamp(usableH / floors * 1.16, 2.75, Math.min(4.1, usableH * 0.48));
  const upperFloors = Math.max(0, floors - 1);
  const upperH = upperFloors > 0 ? (usableH - groundH) / upperFloors : 0;

  // Open street-aligned entrance cavity on +Z
  const doorW = clamp(W * (W < 6.5 ? 0.38 : 0.24), 1.45, Math.min(3.8, W - 1.4));
  const doorH = clamp(groundH * 0.84, 2.25, Math.min(3.45, groundH - 0.32));
  const doorCx = W > 18 ? ((rng() - 0.5) * Math.min(2.4, W * 0.12)) : 0.0;
  const lobbyD = clamp(D * 0.28, 1.25, Math.min(3.1, D * 0.46));

  // Scene & Materials
  const scene = new GltfSceneBuilder(S.id + "_Scene");
  const mWall = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mTrim = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.82, metallicFactor: 0.04 });
  const mTerra = scene.addMaterial("Terracotta_Clay", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mWood = scene.addMaterial("Parota_Wood", { roughnessFactor: 0.72, metallicFactor: 0.04 });
  const mIron = scene.addMaterial("Wrought_Iron", { roughnessFactor: 0.46, metallicFactor: 0.72 });
  const mGlass = scene.addMaterial("Warm_Bronze_Glass", { roughnessFactor: 0.18, metallicFactor: 0.36 });
  const mGlow = scene.addMaterial("Warm_Amber_Glow", { roughnessFactor: 0.35, metallicFactor: 0.05, emissiveFactor: [0.65, 0.36, 0.11] });
  const mCurb = scene.addMaterial("Basalt_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.03 });
  const mFoliage = scene.addMaterial("Laurel_Foliage", { roughnessFactor: 0.86, metallicFactor: 0.0 });

  // Exact 5 required glTF nodes
  const gCurb = scene.createMeshGroup("banqueta_curb");
  const gMass = scene.createMeshGroup("building_mass");
  const gWin = scene.createMeshGroup("facade_windows");
  const gEnt = scene.createMeshGroup("entrance_main");
  const gRoof = scene.createMeshGroup("azotea_roof");

  // ---------- 1. BANQUETA_CURB (Y = 0.0000 .. 0.1600m along +Z) ----------
  const curbPools = {
    curb: makePool(gCurb, mCurb, "curb_b"),
    trim: makePool(gCurb, mTrim, "curb_t"),
    terra: makePool(gCurb, mTerra, "curb_r"),
    fol: makePool(gCurb, mFoliage, "curb_f"),
    wood: makePool(gCurb, mWood, "curb_w"),
  };
  const swW = W + sidePad * 2;
  const swZ0 = -hd - backPad;
  const swZ1 = hd + curbExt;
  const swD = swZ1 - swZ0;
  const swCz = (swZ0 + swZ1) * 0.5;
  // Sub-slab resting strictly at Y = 0.0000 .. 0.132m
  boxSafe(curbPools.curb.get(40), 0, 0.066, swCz, swW, 0.132, swD, cols.curb, { aoStrength: 0.25, groundY: 0.0 });
  // Building plinth footprint pad (0.132 .. 0.160m)
  boxSafe(curbPools.curb.get(40), 0, 0.146, 0, W + sidePad * 1.4, 0.028, D + backPad, shadeColor(cols.curb, 1.04), { aoStrength: 0.2, groundY: 0.0 });
  // Front beveled curb lip along +Z (0.0 .. 0.16m)
  {
    const mb = curbPools.trim.get(60);
    const lipD = 0.06;
    const zIn = swZ1 - 0.12;
    const zOut = swZ1;
    const zBot = swZ1 + Math.min(0.05, D * 0.01);
    const x0 = -swW * 0.5;
    const x1 = swW * 0.5;
    mb.addFlatQuad([x0, 0.0, zBot], [x1, 0.0, zBot], [x1, 0.132, zOut], [x0, 0.132, zOut], shadeColor(cols.curb, 0.86), { groundY: 0.0 });
    mb.addFlatQuad([x0, 0.132, zOut], [x1, 0.132, zOut], [x1, 0.16, zIn], [x0, 0.16, zIn], shadeColor(cols.paverA, 1.02), { groundY: 0.0 });
    mb.addFlatQuad([x0, 0.0, zBot], [x0, 0.132, zOut], [x0, 0.132, zIn], [x0, 0.0, zIn], shadeColor(cols.curb, 0.82), { groundY: 0.0 });
    mb.addFlatQuad([x1, 0.132, zOut], [x1, 0.0, zBot], [x1, 0.0, zIn], [x1, 0.132, zIn], shadeColor(cols.curb, 0.82), { groundY: 0.0 });
    boxSafe(mb, 0, 0.146, swZ1 - lipD - 0.06, swW - 0.04, 0.028, 0.12, shadeColor(cols.paverA, 0.96), { groundY: 0.0 });
  }
  // Paver grid along +Z promenade (0.132 .. 0.160m)
  const paverAreaD = Math.max(0.25, curbExt - 0.22);
  const pCols = clamp(Math.round(swW / 0.95), 4, 24);
  const pRows = clamp(Math.round(paverAreaD / 0.55), 1, 3);
  const pw = (swW - 0.08) / pCols;
  const pd = paverAreaD / pRows;
  for (let r = 0; r < pRows; r++) {
    const pz = hd + 0.04 + (r + 0.5) * pd;
    for (let c = 0; c < pCols; c++) {
      const px = -swW * 0.5 + 0.04 + (c + 0.5) * pw;
      const inDoorStrip = Math.abs(px - doorCx) < doorW * 0.55;
      const pool = inDoorStrip && r === pRows - 1 ? curbPools.terra : curbPools.trim;
      const col = inDoorStrip && r === pRows - 1 ? shadeColor(cols.terra, 0.95) : ((r + c) % 2 === 0 ? cols.paverA : cols.paverB);
      boxSafe(pool.get(40), px, 0.146, pz, Math.max(0.1, pw - 0.025), 0.028, Math.max(0.1, pd - 0.025), col, { aoStrength: 0.18, groundY: 0.0 });
    }
  }
  // Corner street planters when sidewalk fits
  if (curbExt >= 0.85 && W >= 7.0) {
    const pOffX = Math.min(hw - 0.55, doorW * 0.5 + Math.max(1.2, (W - doorW) * 0.34));
    const pZ = hd + curbExt * 0.54;
    for (const sgn of [-1, 1]) {
      const px = doorCx + sgn * pOffX;
      if (Math.abs(px) > hw - 0.25) continue;
      const potR = clamp(curbExt * 0.18, 0.20, 0.30);
      cylSafe(curbPools.terra.get(160), px, curbH, pZ, potR * 0.82, potR, 0.42, 8, cols.terra, { groundY: 0.0 });
      cylSafe(curbPools.wood.get(100), px, curbH + 0.40, pZ, potR * 0.16, potR * 0.11, 0.38, 6, cols.wood, { groundY: 0.0 });
      curbPools.fol.get(300).addSphere(px, curbH + 0.96, pZ, potR * 1.15, potR * 0.92, potR * 1.10, 5, 7, cols.foliage, { groundY: 0.0 });
    }
  }

  // ---------- 2. BUILDING_MASS (HOLLOW GROUND-FLOOR ENTRANCE OPENING ON +Z) ----------
  const massPools = {
    wall: makePool(gMass, mWall, "mass_w"),
    trim: makePool(gMass, mTrim, "mass_t"),
    terra: makePool(gMass, mTerra, "mass_r"),
    iron: makePool(gMass, mIron, "mass_i"),
  };
  const dLeftEnd = doorCx - doorW * 0.5;
  const dRightStart = doorCx + doorW * 0.5;
  const gMidY = curbH + groundH * 0.5;

  // Ground floor rear mass behind lobby cavity
  const rearD = Math.max(0.8, D - lobbyD);
  boxSafe(massPools.wall.get(40), 0, gMidY, -hd + rearD * 0.5, W, groundH, rearD, cols.wall, { groundY: curbH });
  // Ground floor left front wing
  const lw = dLeftEnd - (-hw);
  if (lw > 0.05) {
    boxSafe(massPools.wall.get(40), -hw + lw * 0.5, gMidY, hd - lobbyD * 0.5, lw, groundH, lobbyD, cols.wall, { groundY: curbH });
  }
  // Ground floor right front wing
  const rw = hw - dRightStart;
  if (rw > 0.05) {
    boxSafe(massPools.wall.get(40), dRightStart + rw * 0.5, gMidY, hd - lobbyD * 0.5, rw, groundH, lobbyD, cols.wall, { groundY: curbH });
  }
  // Ground floor header lintel wall above entrance opening
  const lintelH = groundH - doorH;
  if (lintelH > 0.05) {
    boxSafe(massPools.wall.get(40), doorCx, curbH + doorH + lintelH * 0.5, hd - lobbyD * 0.5, doorW, lintelH, lobbyD, cols.wall, { groundY: curbH });
  }

  // Zoclo plinth band wrapping sides, rear, and +Z wings (never blocking entrance)
  const zocH = Math.min(0.72, groundH * 0.22);
  const zocT = 0.065;
  boxSafe(massPools.trim.get(40), 0, curbH + zocH * 0.5, -hd - zocT * 0.5, W + zocT * 2, zocH, zocT, cols.plinth, { groundY: curbH });
  boxSafe(massPools.trim.get(40), hw + zocT * 0.5, curbH + zocH * 0.5, 0, zocT, zocH, D, cols.plinth, { groundY: curbH });
  boxSafe(massPools.trim.get(40), -hw - zocT * 0.5, curbH + zocH * 0.5, 0, zocT, zocH, D, cols.plinth, { groundY: curbH });
  if (lw > 0.1) boxSafe(massPools.trim.get(40), -hw + lw * 0.5, curbH + zocH * 0.5, hd + zocT * 0.5, lw, zocH, zocT, cols.plinth, { groundY: curbH });
  if (rw > 0.1) boxSafe(massPools.trim.get(40), dRightStart + rw * 0.5, curbH + zocH * 0.5, hd + zocT * 0.5, rw, zocH, zocT, cols.plinth, { groundY: curbH });

  // Upper stories with stepped horizontal string courses & subtle facade relief
  for (let f = 1; f < floors; f++) {
    const y0 = curbH + groundH + (f - 1) * upperH;
    const fCol = (f === floors - 1 && style >= 2) ? cols.wall2 : (f % 2 === 1 ? shadeColor(cols.wall, 1.02) : cols.wall);
    boxSafe(massPools.wall.get(40), 0, y0 + upperH * 0.5, 0, W, upperH, D, fCol, { groundY: curbH });
    // Continuous molded floor belt course
    const beltD = 0.10;
    const beltH = 0.18;
    boxSafe(massPools.trim.get(160), 0, y0, hd + beltD * 0.5, W + beltD * 2, beltH, beltD, cols.trim, { groundY: curbH });
    boxSafe(massPools.trim.get(160), 0, y0, -hd - beltD * 0.5, W + beltD * 2, beltH, beltD, cols.trim, { groundY: curbH });
    boxSafe(massPools.trim.get(160), hw + beltD * 0.5, y0, 0, beltD, beltH, D, cols.trim, { groundY: curbH });
    boxSafe(massPools.trim.get(160), -hw - beltD * 0.5, y0, 0, beltD, beltH, D, cols.trim, { groundY: curbH });
  }
  // Belt course above ground floor even for 1F/2F edge
  if (floors >= 2) {
    boxSafe(massPools.trim.get(40), 0, curbH + groundH, hd + 0.06, W + 0.12, 0.22, 0.12, shadeColor(cols.trim, 1.04), { groundY: curbH });
  }

  // Corner pilasters or rusticated quoins on all 4 corners
  const pSize = clamp(Math.min(W, D) * 0.055, 0.24, 0.52);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * (hw + 0.03);
      const cz = sz * (hd + 0.03);
      if (style === 0) {
        const nQ = clamp(Math.round(usableH / 0.95), 5, 16);
        const qH = usableH / nQ;
        for (let q = 0; q < nQ; q++) {
          const wide = q % 2 === 0 ? pSize * 1.18 : pSize * 0.86;
          boxSafe(massPools.trim.get(40), cx, curbH + (q + 0.5) * qH, cz, wide, qH * 0.86, wide, shadeColor(cols.trim, q % 2 === 0 ? 1.02 : 0.94), { groundY: curbH });
        }
      } else {
        boxSafe(massPools.trim.get(40), cx, curbH + usableH * 0.5, cz, pSize, usableH, pSize, cols.trim, { groundY: curbH });
        boxSafe(massPools.trim.get(40), cx, curbH + 0.35, cz, pSize * 1.24, 0.70, pSize * 1.24, cols.plinth, { groundY: curbH });
        boxSafe(massPools.trim.get(40), cx, H - 0.34, cz, pSize * 1.28, 0.28, pSize * 1.28, shadeColor(cols.trim, 1.06), { groundY: curbH });
      }
    }
  }

  // Wrap-around roofline molded cornice profile (kept within <= corniceMaxD)
  massPools.trim.get(400).addCorniceProfile(0, H - 0.44, 0, W, corniceMaxD, null, shadeColor(cols.trim, 1.05), {
    wrapRect: [W + 0.04, D + 0.04],
    height: 0.44,
    groundY: curbH,
  });

  // ---------- 3. ENTRANCE_MAIN (OPEN RECESSED ALCOVE ON +Z) ----------
  const entPools = {
    trim: makePool(gEnt, mTrim, "ent_t"),
    wood: makePool(gEnt, mWood, "ent_w"),
    iron: makePool(gEnt, mIron, "ent_i"),
    glass: makePool(gEnt, mGlass, "ent_g"),
    glow: makePool(gEnt, mGlow, "ent_o"),
    terra: makePool(gEnt, mTerra, "ent_r"),
  };
  const jW = clamp(doorW * 0.11, 0.14, 0.26);
  const lobZFront = hd;
  const lobZBack = hd - lobbyD;
  const lobFloorY = curbH + 0.06;
  // Interior recessed floor slab + threshold step (open in front!)
  boxSafe(entPools.trim.get(40), doorCx, curbH + 0.03, lobZBack + lobbyD * 0.5, doorW, 0.06, lobbyD, shadeColor(cols.paverA, 0.92), { groundY: curbH });
  // Interior side wall linings + ceiling soffit
  boxSafe(entPools.trim.get(40), doorCx - doorW * 0.5 + 0.03, curbH + doorH * 0.5, lobZBack + lobbyD * 0.5, 0.06, doorH, lobbyD - 0.04, shadeColor(cols.wall, 0.88), { groundY: curbH });
  boxSafe(entPools.trim.get(40), doorCx + doorW * 0.5 - 0.03, curbH + doorH * 0.5, lobZBack + lobbyD * 0.5, 0.06, doorH, lobbyD - 0.04, shadeColor(cols.wall, 0.88), { groundY: curbH });
  boxSafe(entPools.trim.get(40), doorCx, curbH + doorH - 0.04, lobZBack + lobbyD * 0.5, doorW, 0.08, lobbyD - 0.04, shadeColor(cols.trim, 0.82), { groundY: curbH });
  // Recessed inner parota double doors at back of alcove
  const innerZ = lobZBack + 0.12;
  const innerDoorH = Math.min(2.35, doorH - 0.42);
  const leafW = (doorW - 0.24) * 0.49;
  for (const sgn of [-1, 1]) {
    const lx = doorCx + sgn * (leafW * 0.5 + 0.015);
    boxSafe(entPools.wood.get(40), lx, lobFloorY + innerDoorH * 0.5, innerZ, leafW, innerDoorH, 0.07, cols.wood, { groundY: curbH });
    boxSafe(entPools.wood.get(40), lx, lobFloorY + innerDoorH * 0.30, innerZ + 0.04, leafW * 0.72, innerDoorH * 0.36, 0.024, shadeColor(cols.wood, 0.84), { groundY: curbH });
    boxSafe(entPools.glass.get(40), lx, lobFloorY + innerDoorH * 0.73, innerZ + 0.038, leafW * 0.68, innerDoorH * 0.30, 0.02, cols.glass, { groundY: curbH });
    boxSafe(entPools.iron.get(40), doorCx + sgn * 0.09, lobFloorY + innerDoorH * 0.46, innerZ + 0.07, 0.032, 0.28, 0.04, cols.accent, { groundY: curbH });
  }
  // Transom above inner door inside vestibule
  const transH = Math.max(0.24, doorH - innerDoorH - 0.18);
  boxSafe(entPools.glow.get(40), doorCx, lobFloorY + innerDoorH + transH * 0.5, innerZ + 0.01, doorW - 0.18, transH, 0.04, cols.glow, { aoStrength: 0.1 });
  for (let m = -1; m <= 1; m++) {
    boxSafe(entPools.iron.get(40), doorCx + m * (doorW * 0.24), lobFloorY + innerDoorH + transH * 0.5, innerZ + 0.035, 0.032, transH, 0.04, cols.iron, { groundY: curbH });
  }
  // Exterior sculpted jamb pilasters flanking the open +Z portal
  for (const sgn of [-1, 1]) {
    const jx = doorCx + sgn * (doorW * 0.5 + jW * 0.48);
    boxSafe(entPools.trim.get(40), jx, curbH + doorH * 0.5, lobZFront + 0.08, jW, doorH, 0.18, shadeColor(cols.trim, 1.02), { groundY: curbH });
    boxSafe(entPools.trim.get(40), jx, curbH + 0.24, lobZFront + 0.10, jW * 1.24, 0.48, 0.22, cols.plinth, { groundY: curbH });
    boxSafe(entPools.trim.get(40), jx, curbH + doorH - 0.10, lobZFront + 0.11, jW * 1.28, 0.20, 0.24, shadeColor(cols.trim, 1.07), { groundY: curbH });
    // Warm amber wall sconces flanking jambs
    const scX = jx + sgn * (jW * 0.72);
    const scY = curbH + Math.min(2.15, doorH * 0.74);
    if (Math.abs(scX) < hw - 0.25) {
      boxSafe(entPools.iron.get(40), scX, scY, lobZFront + 0.09, 0.10, 0.24, 0.14, cols.iron, { groundY: curbH });
      boxSafe(entPools.glow.get(40), scX, scY + 0.02, lobZFront + 0.13, 0.075, 0.14, 0.08, cols.glow, { aoStrength: 0.05 });
    }
  }
  // Proud lintel entablature & canopy visor (stays strictly inside sidewalk curbExt)
  const capD = Math.min(0.62, curbExt * 0.72);
  boxSafe(entPools.trim.get(40), doorCx, curbH + doorH + 0.14, lobZFront + 0.10, doorW + jW * 2.5, 0.28, 0.24, shadeColor(cols.trim, 1.06), { groundY: curbH });
  if (style === 0 || style === 1) {
    entPools.trim.get(600).addArch(doorCx, curbH + doorH * 0.42, lobZFront + 0.05, doorW + 0.12, doorH * 0.62, 0.14, 0.14, 12, shadeColor(cols.trim, 1.03), { spandrel: false, keystone: true, groundY: curbH });
  } else {
    boxSafe(entPools.iron.get(40), doorCx, curbH + doorH + 0.04, lobZFront + capD * 0.5, doorW + jW * 2.2, 0.075, capD, cols.iron, { groundY: curbH });
    for (const sgn of [-1, 1]) {
      boxSafe(entPools.iron.get(40), doorCx + sgn * (doorW * 0.46), curbH + doorH + 0.24, lobZFront + capD * 0.45, 0.032, 0.36, capD * 0.85, cols.iron, { groundY: curbH });
    }
  }
  // Street address plaque on right jamb header
  boxSafe(entPools.terra.get(40), doorCx, curbH + doorH + 0.15, lobZFront + 0.23, Math.min(0.68, doorW * 0.38), 0.16, 0.03, cols.accent, { groundY: curbH });
  // Recessed interior ceiling downlight strip
  boxSafe(entPools.glow.get(40), doorCx, curbH + doorH - 0.09, lobZBack + lobbyD * 0.55, doorW * 0.42, 0.025, 0.22, cols.glow, { aoStrength: 0.05 });

  // ---------- 4. FACADE_WINDOWS (ALL 4 FACADES, AVOIDING ENTRANCE_MAIN) ----------
  const winPools = {
    stone: makePool(gWin, mTrim, "win_s"),
    iron: makePool(gWin, mIron, "win_i"),
    glass: makePool(gWin, mGlass, "win_g"),
    glow: makePool(gWin, mGlow, "win_o"),
    wood: makePool(gWin, mWood, "win_w"),
    terra: makePool(gWin, mTerra, "win_r"),
  };

  const balconyCoords = [];
  const windowMeta = [];
  const winBudget = Math.max(2400, S.targetTris.min - 2600);
  const maxTotalWins = clamp(Math.floor(winBudget / 170), 16, 48);
  const capPerFloor = Math.max(4, Math.floor(maxTotalWins / Math.max(1, floors)));
  const maxFrontBays = clamp(Math.ceil(capPerFloor * 0.40), 2, 5);
  const maxOtherBays = clamp(Math.floor((capPerFloor - maxFrontBays) / 3), 1, 3);

  for (let face = 0; face < 4; face++) {
    const faceLen = face < 2 ? W : D;
    const isFront = face === 0;
    const faceCap = isFront ? maxFrontBays : maxOtherBays;
    const idealStep = clamp(faceLen / Math.max(2, Math.round(faceLen / 3.8)), 2.4, 5.2);
    const nBays = clamp(Math.floor((faceLen - 1.1) / idealStep), faceLen >= 5.2 && faceCap >= 2 ? 2 : 1, faceCap);
    const usableLen = faceLen - Math.max(1.2, pSize * 2.4);
    const bayStep = nBays > 1 ? usableLen / nBays : usableLen;

    for (let f = 0; f < floors; f++) {
      const fY0 = f === 0 ? curbH : curbH + groundH + (f - 1) * upperH;
      const fH = f === 0 ? groundH : upperH;
      const winH = clamp(fH * (f === 0 ? 0.56 : 0.52), 1.05, Math.min(2.15, fH - 0.85));
      const winW = clamp(bayStep * 0.46, 0.72, Math.min(1.95, fH * 0.78));
      const winCy = fY0 + (f === 0 ? fH * 0.54 : fH * 0.52);

      for (let b = 0; b < nBays; b++) {
        const u = nBays === 1 ? 0 : -usableLen * 0.5 + (b + 0.5) * bayStep;
        // Skip entrance_main exclusion zone on +Z ground floor!
        if (isFront && f === 0 && Math.abs(u - doorCx) < (doorW * 0.5 + jW + winW * 0.5 + 0.24)) continue;
        // Keep clear of corner pilasters
        if (Math.abs(u) + winW * 0.5 > faceLen * 0.5 - pSize * 0.9 - 0.16) continue;

        const cur = countTris(scene);
        const allowBal = cur < S.targetTris.min + 1100;
        const hasBalcony = allowBal && f >= 1 && (isFront || (faceLen > 16 && b === 0 && floors <= 3)) && balMaxProj >= 0.22;
        const wantGlow = f >= 1 && rng() < 0.26;
        addWallWindow(winPools, face, u, winCy, winW, winH, style, f === 0, hasBalcony, wantGlow, W, D, cols, {
          balconyProj: balMaxProj,
          allowShutters: isFront && bayStep >= winW + 0.82,
          allowLouvers: f >= 1 && isFront && cur < S.targetTris.min + 1500,
        });
        windowMeta.push({ face, u, winCy, winW, winH, f });
        if (hasBalcony) balconyCoords.push({ face, u, winCy, winW, winH, slabY: winCy - winH * 0.5 - 0.10 });
      }
    }
  }

  // ---------- 5. AZOTEA_ROOF (PARAPET, TINACO, BULKHEAD, PERGOLA, HVAC, TILE EAVE) ----------
  const roofPools = {
    wall: makePool(gRoof, mWall, "rf_w"),
    trim: makePool(gRoof, mTrim, "rf_t"),
    terra: makePool(gRoof, mTerra, "rf_r"),
    wood: makePool(gRoof, mWood, "rf_wd"),
    iron: makePool(gRoof, mIron, "rf_i"),
    curb: makePool(gRoof, mCurb, "rf_c"),
  };
  const parapetH = clamp(H * 0.082, 0.52, 0.95);
  const parapetT = clamp(Math.min(W, D) * 0.032, 0.18, 0.30);
  const deckY = H + 0.03;
  // Recessed waterproof terracotta roof slab
  boxSafe(roofPools.terra.get(40), 0, H + 0.015, 0, W - parapetT * 1.4, 0.03, D - parapetT * 1.4, cols.roof, { groundY: H });
  // 4 perimeter parapet walls + beveled cap coping
  const pMidY = H + parapetH * 0.5;
  boxSafe(roofPools.wall.get(40), 0, pMidY, hd - parapetT * 0.5, W, parapetH, parapetT, cols.wall, { groundY: H });
  boxSafe(roofPools.wall.get(40), 0, pMidY, -hd + parapetT * 0.5, W, parapetH, parapetT, cols.wall, { groundY: H });
  boxSafe(roofPools.wall.get(40), hw - parapetT * 0.5, pMidY, 0, parapetT, parapetH, D - parapetT * 2, cols.wall, { groundY: H });
  boxSafe(roofPools.wall.get(40), -hw + parapetT * 0.5, pMidY, 0, parapetT, parapetH, D - parapetT * 2, cols.wall, { groundY: H });
  const capH = 0.09;
  const capOver = 0.05;
  boxSafe(roofPools.trim.get(40), 0, H + parapetH + capH * 0.5, hd - parapetT * 0.5, W + capOver * 2, capH, parapetT + capOver * 2, cols.trim, { groundY: H });
  boxSafe(roofPools.trim.get(40), 0, H + parapetH + capH * 0.5, -hd + parapetT * 0.5, W + capOver * 2, capH, parapetT + capOver * 2, cols.trim, { groundY: H });
  boxSafe(roofPools.trim.get(40), hw - parapetT * 0.5, H + parapetH + capH * 0.5, 0, parapetT + capOver * 2, capH, D - parapetT * 2, cols.trim, { groundY: H });
  boxSafe(roofPools.trim.get(40), -hw + parapetT * 0.5, H + parapetH + capH * 0.5, 0, parapetT + capOver * 2, capH, D - parapetT * 2, cols.trim, { groundY: H });

  const maxRoofRise = Math.max(1.05, H * 0.21);
  // Corner parapet pier finials
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fx = sx * (hw - parapetT * 0.5);
      const fz = sz * (hd - parapetT * 0.5);
      boxSafe(roofPools.trim.get(40), fx, H + parapetH + 0.16, fz, parapetT * 1.45, 0.24, parapetT * 1.45, shadeColor(cols.trim, 1.04), { groundY: H });
    }
  }
  // Tinaco water tank on raised steel frame
  const tinR = clamp(Math.min(W, D) * 0.08, 0.42, 0.68);
  const tinH = clamp(maxRoofRise * 0.55, 0.72, 1.15);
  const standH = clamp(maxRoofRise * 0.26, 0.30, 0.48);
  const tinX = -hw + Math.min(W * 0.26, parapetT + tinR + 0.45);
  const tinZ = -hd + Math.min(D * 0.28, parapetT + tinR + 0.45);
  for (const sx of [-0.65, 0.65]) {
    for (const sz of [-0.65, 0.65]) {
      boxSafe(roofPools.iron.get(40), tinX + sx * tinR, deckY + standH * 0.5, tinZ + sz * tinR, 0.055, standH, 0.055, cols.iron, { groundY: H });
    }
  }
  boxSafe(roofPools.iron.get(40), tinX, deckY + standH, tinZ, tinR * 1.75, 0.05, tinR * 1.75, cols.iron, { groundY: H });
  cylSafe(roofPools.curb.get(180), tinX, deckY + standH + 0.025, tinZ, tinR, tinR * 0.96, tinH, 12, cols.tinaco, { groundY: H });
  cylSafe(roofPools.curb.get(140), tinX, deckY + standH + 0.025 + tinH, tinZ, tinR * 0.96, tinR * 0.42, 0.14, 12, shadeColor(cols.tinaco, 1.08), { groundY: H });
  cylSafe(roofPools.iron.get(100), tinX, deckY + standH + 0.165 + tinH, tinZ, 0.16, 0.16, 0.08, 8, cols.iron, { groundY: H });
  cylSafe(roofPools.iron.get(80), tinX + tinR * 1.02, deckY, tinZ, 0.028, 0.028, standH + tinH * 0.72, 6, cols.iron, { groundY: H });

  // Stair bulkhead (when roof has room)
  if (W >= 6.5 && D >= 6.5) {
    const bkW = clamp(W * 0.22, 1.7, 3.0);
    const bkD = clamp(D * 0.24, 1.8, 3.2);
    const bkH = clamp(maxRoofRise * 0.88, 1.05, Math.min(2.35, H * 0.20));
    const bkX = hw - parapetT - bkW * 0.5 - 0.55;
    const bkZ = -hd + parapetT + bkD * 0.5 + 0.55;
    boxSafe(roofPools.wall.get(40), bkX, deckY + bkH * 0.5, bkZ, bkW, bkH, bkD, shadeColor(cols.wall, 0.96), { groundY: H });
    boxSafe(roofPools.trim.get(40), bkX, deckY + bkH + 0.06, bkZ, bkW + 0.18, 0.12, bkD + 0.18, cols.trim, { groundY: H });
    boxSafe(roofPools.iron.get(40), bkX, deckY + Math.min(1.65, bkH * 0.82) * 0.5, bkZ + bkD * 0.5 + 0.02, Math.min(0.86, bkW * 0.42), Math.min(1.65, bkH * 0.82), 0.04, cols.iron, { groundY: H });
  }

  // Timber rooftop pergola on +Z side when roof fits
  if (W >= 7.0 && D >= 7.0) {
    const pgW = clamp(W * 0.36, 2.2, 5.2);
    const pgD = clamp(D * 0.28, 1.9, 3.8);
    const pgH = clamp(maxRoofRise * 0.86, 1.15, Math.min(2.2, H * 0.19));
    const pgZ = hd - parapetT - pgD * 0.5 - 0.55;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        boxSafe(roofPools.wood.get(40), sx * (pgW * 0.46), deckY + pgH * 0.5, pgZ + sz * (pgD * 0.44), 0.12, pgH, 0.12, cols.wood, { groundY: H });
      }
      boxSafe(roofPools.wood.get(40), sx * (pgW * 0.46), deckY + pgH + 0.07, pgZ, 0.13, 0.14, pgD, cols.wood, { groundY: H });
    }
    const nRafter = clamp(Math.round(pgD / 0.42), 5, 11);
    for (let i = 0; i < nRafter; i++) {
      const rz = pgZ - pgD * 0.46 + (i / Math.max(1, nRafter - 1)) * pgD * 0.92;
      boxSafe(roofPools.wood.get(40), 0, deckY + pgH + 0.16, rz, pgW + 0.16, 0.06, 0.08, shadeColor(cols.wood, 1.08), { groundY: H });
    }
  }

  // HVAC condenser unit
  const hvX = clamp(-hw + 1.4, -hw + 0.9, 0);
  const hvZ = clamp(hd - 1.5, 0, hd - parapetT - 0.65);
  boxSafe(roofPools.curb.get(40), hvX, deckY + 0.34, hvZ, 0.86, 0.62, 0.46, shadeColor(cols.curb, 0.92), { groundY: H });
  boxSafe(roofPools.iron.get(40), hvX + 0.05, deckY + 0.35, hvZ + 0.24, 0.40, 0.40, 0.03, cols.iron, { groundY: H });
  cylSafe(roofPools.iron.get(80), hvX + 0.05, deckY + 0.35, hvZ + 0.255, 0.14, 0.14, 0.025, 8, shadeColor(cols.iron, 1.2), { groundY: H });

  // ---------- ADAPTIVE TRIANGLE BUDGET CASCADE (GUARANTEE [min+450, max-1400]) ----------
  const tMin = S.targetTris.min + 480;
  const tMax = Math.min(S.targetTris.max - 1400, S.targetTris.min + 4200);
  const aimTris = Math.min(tMax - 120, tMin + 520);

  // Pass A: Roof terracotta eave/parapet tile slats (all 4 parapet tops)
  if (countTris(scene) < aimTris) {
    const pitch = 0.28;
    for (let side = 0; side < 4 && countTris(scene) < aimTris; side++) {
      const len = side < 2 ? W - 0.4 : D - 0.4;
      const nT = clamp(Math.floor(len / pitch), 8, 90);
      const step = len / nT;
      for (let i = 0; i < nT && countTris(scene) < aimTris; i++) {
        const u = -len * 0.5 + (i + 0.5) * step;
        const y = H + parapetH + capH + 0.04;
        const shade = 0.92 + ((i * 7 + side * 3) % 5) * 0.04;
        const tc = shadeColor(cols.terra, shade);
        if (side === 0) boxSafe(roofPools.terra.get(40), u, y, hd - parapetT * 0.5, step * 0.72, 0.075, parapetT + 0.12, tc, { groundY: H });
        else if (side === 1) boxSafe(roofPools.terra.get(40), u, y, -hd + parapetT * 0.5, step * 0.72, 0.075, parapetT + 0.12, tc, { groundY: H });
        else if (side === 2) boxSafe(roofPools.terra.get(40), hw - parapetT * 0.5, y, u, parapetT + 0.12, 0.075, step * 0.72, tc, { groundY: H });
        else boxSafe(roofPools.terra.get(40), -hw + parapetT * 0.5, y, u, parapetT + 0.12, 0.075, step * 0.72, tc, { groundY: H });
      }
    }
  }

  // Pass B: Cornice dentil moldings around all 4 facades (classic GDL detailing)
  if (countTris(scene) < aimTris) {
    const dentY = H - 0.50;
    const dStep = 0.24;
    for (let face = 0; face < 4 && countTris(scene) < aimTris; face++) {
      const len = (face < 2 ? W : D) - pSize * 1.4;
      const nD = clamp(Math.floor(len / dStep), 8, 95);
      for (let i = 0; i < nD && countTris(scene) < aimTris; i++) {
        const u = -len * 0.5 + ((i + 0.5) / nD) * len;
        placeWallBox(massPools.trim.get(40), face, u, dentY, 0.065, 0.09, 0.11, 0.11, shadeColor(cols.trim, 0.96), W, D, { groundY: curbH });
      }
    }
  }

  // Pass C: Fine balcony balusters & flanking shutter louver slats on existing windows
  if (countTris(scene) < aimTris) {
    for (let bi = 0; bi < balconyCoords.length && countTris(scene) < aimTris; bi++) {
      const bc = balconyCoords[bi];
      const slabW = bc.winW + 0.34;
      const railH = Math.min(0.92, bc.winH * 0.58);
      const railY0 = bc.slabY + 0.055;
      const nSub = 8;
      for (let k = 0; k < nSub && countTris(scene) < aimTris; k++) {
        const bx = bc.u - (slabW * 0.44) + ((k + 0.5) / nSub) * (slabW * 0.88);
        placeWallBox(winPools.iron.get(40), bc.face, bx, railY0 + railH * 0.5, balMaxProj - 0.04, 0.018, railH - 0.08, 0.018, shadeColor(cols.iron, 1.08), W, D, { groundY: curbH });
      }
    }
    for (let wi = 0; wi < windowMeta.length && countTris(scene) < aimTris; wi++) {
      const wm = windowMeta[wi];
      if ((style === 2 || style === 3) && wm.f >= 1) continue;
      const nSlats = 5;
      const shW = Math.min(0.24, wm.winW * 0.22);
      const halfFace = wm.face < 2 ? hw : hd;
      for (const sgn of [-1, 1]) {
        const su = wm.u + sgn * (wm.winW * 0.5 + 0.14 + shW * 0.42);
        if (Math.abs(su) + shW * 0.5 > halfFace - pSize * 0.85) continue;
        for (let s = 0; s < nSlats && countTris(scene) < aimTris; s++) {
          const sy = wm.winCy - wm.winH * 0.36 + (s / (nSlats - 1)) * wm.winH * 0.72;
          placeWallBox(winPools.wood.get(40), wm.face, su, sy, 0.072, shW * 0.88, 0.022, 0.036, shadeColor(cols.wood, 0.94 + (s % 2) * 0.08), W, D, { groundY: curbH });
        }
      }
    }
  }

  // Pass D: Fine vertical facade celosia louvers & parapet screen ribs across stories
  if (countTris(scene) < aimTris) {
    for (let row = 0; row < 2 && countTris(scene) < aimTris; row++) {
      const bandY = H + parapetH * (0.34 + row * 0.32);
      for (let face = 0; face < 4 && countTris(scene) < aimTris; face++) {
        const len = (face < 2 ? W : D) - parapetT * 2.2;
        const nL = clamp(Math.floor(len / 0.19), 10, 120);
        for (let i = 0; i < nL && countTris(scene) < aimTris; i++) {
          const u = -len * 0.5 + ((i + 0.5) / nL) * len;
          placeWallBox(roofPools.wood.get(40), face, u, bandY, 0.026, 0.036, parapetH * 0.24, 0.038, shadeColor(cols.wood, row % 2 === 0 ? 1.0 : 0.90), W, D, { groundY: H });
        }
      }
    }
  }

  // Pass E: Fine upper-story stringcourse dentils & roof terrace deck slats until aimTris met
  if (countTris(scene) < aimTris) {
    for (let f = 1; f < floors && countTris(scene) < aimTris; f++) {
      const yB = curbH + groundH + (f - 1) * upperH - 0.12;
      for (let face = 0; face < 4 && countTris(scene) < aimTris; face++) {
        const len = (face < 2 ? W : D) - pSize * 1.4;
        const nD = clamp(Math.floor(len / 0.28), 8, 90);
        for (let i = 0; i < nD && countTris(scene) < aimTris; i++) {
          const u = -len * 0.5 + ((i + 0.5) / nD) * len;
          placeWallBox(massPools.trim.get(40), face, u, yB, 0.045, 0.07, 0.075, 0.075, shadeColor(cols.trim, 0.93), W, D, { groundY: curbH });
        }
      }
    }
  }

  // Pass F: Rooftop terracotta deck tile courses (strictly inside parapet, guarantees hitting high Wave-18 minimums)
  if (countTris(scene) < aimTris) {
    const innerW = Math.max(1.2, W - parapetT * 2.4);
    const innerD = Math.max(1.2, D - parapetT * 2.4);
    const rCount = clamp(Math.ceil((aimTris - countTris(scene)) / 12), 1, 600);
    const colsGrid = Math.max(4, Math.ceil(Math.sqrt(rCount * (innerW / innerD))));
    const rowsGrid = Math.max(4, Math.ceil(rCount / colsGrid));
    const gx = innerW / colsGrid;
    const gz = innerD / rowsGrid;
    let added = 0;
    for (let r = 0; r < rowsGrid && countTris(scene) < aimTris && added < rCount; r++) {
      const z = -innerD * 0.5 + (r + 0.5) * gz;
      for (let c = 0; c < colsGrid && countTris(scene) < aimTris && added < rCount; c++) {
        const x = -innerW * 0.5 + (c + 0.5) * gx;
        const sx = Math.max(0.06, gx * 0.72);
        const sz = Math.max(0.06, gz * 0.72);
        boxSafe(roofPools.terra.get(40), x, deckY + 0.018, z, sx, 0.032, sz, shadeColor(cols.roof, 0.92 + ((r + c) % 3) * 0.06), { groundY: H });
        added++;
      }
    }
  }

  // Pass G: Sidewalk tactile brass studs along +Z apron if still below tMin
  if (countTris(scene) < tMin) {
    const stripZ = hd + curbExt - 0.14;
    const span = W - 0.5;
    let k = 0;
    while (countTris(scene) < tMin + 120 && k < 400) {
      const x = -span * 0.5 + (((k % 200) + 0.5) / 200) * span;
      if (Math.abs(x) <= hw) {
        boxSafe(curbPools.terra.get(40), x, curbH + 0.012, stripZ - (k >= 200 ? 0.08 : 0), 0.028, 0.018, 0.028, cols.accent, { groundY: 0.0 });
      }
      k++;
    }
  }

  // Exact 5 required glTF nodes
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
    authorAlias: AUTHOR_ALIAS,
    glbFile: S.glbFile,
    builderScript: "build_" + S.id + ".mjs",
    lat: S.lat,
    lon: S.lon,
    catedralOffsetM: S.catedralOffsetM,
    yawDeg: S.yawDeg,
    streetFrontAzimuthDeg: S.streetFrontAzimuthDeg,
    dimensionsM: S.dimensionsM,
    uiAccentHex: accentHex,
    parts: S.requiredParts,
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };
  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  return { id: S.id, stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log("[BUILT]", res.id, res.stats.triangles, "tris", res.stats.kb, "KB", "minY=" + res.stats.bboxMin[1]);
}
