#!/usr/bin/env node
// Procedural 3D Block Builder: B8362 (Bloque Real Vallarta Calle Sebastian Bach #1862) | MIT | author: agyr
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B8362","wave":27,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #1862","lat":20.672798,"lon":-103.424435,"catedralOffsetM":[-7998.5,0,434.2],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":18.3,"heightY":10.6,"depthZ":20.6},"uiAccentHex":"#D8914E","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"architecturalBrief":"Centimeter-exact 3-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 131.3m from spawn). Footprint 18.3x20.6m, height 10.6m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B8362_real_vallarta_calle_sebastian_bach_1862","glbFile":"B8362_real_vallarta_calle_sebastian_bach_1862.glb"};

function hashSeed(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h >>> 0 || 1337;
}
function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function safeWarmHex(hex, fb) {
  const m = String(hex || "").trim().match(/^#?([0-9a-fA-F]{6})$/);
  if (!m) return fb;
  const h = "#" + m[1].toUpperCase();
  const r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16);
  return ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) ? fb : h;
}
function detectStyle(brief, title) {
  const t = (brief + " " + title).toLowerCase();
  if (t.includes("vallarta moderno") || t.includes("corredor comercial")) return "vallarta_comercial";
  if (t.includes("sebastian bach") || t.includes("tapatia modernista")) return "tapatia_modernista";
  if (t.includes("rafael sanzio") || t.includes("galerias contemporaneo")) return "galerias_contemp";
  if (t.includes("av. patria") || t.includes("zapopan sur") || t.includes("arbolada")) return "zapopan_arbolada";
  if (t.includes("lazaro cardenas") || t.includes("chapalita")) return "lazaro_urbano";
  return "tapatia_modernista";
}
function parseStories(brief, hY) {
  const m = String(brief || "").match(/(\d+)-story/i);
  return m ? clamp(parseInt(m[1], 10), 2, 6) : clamp(Math.round((hY - 0.8) / 3.25), 2, 6);
}
function addWallQuad(mb, cx, cy, cz, sx, sy, yaw, rgba, zOff = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), hx = sx * 0.5, hy = sy * 0.5;
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
  mb.addFlatQuad(xf(-hx, -hy, zOff), xf(hx, -hy, zOff), xf(hx, hy, zOff), xf(-hx, hy, zOff), rgba);
}
// 5-face projecting box attached to a wall face (omits hidden -Z face to keep GLB lean)
function addReliefBox(mb, cx, cy, cz, sx, sy, sz, rgba, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
  const v000 = xf(-hx, -hy, -hz), v100 = xf(hx, -hy, -hz), v110 = xf(hx, hy, -hz), v010 = xf(-hx, hy, -hz);
  const v001 = xf(-hx, -hy, hz), v101 = xf(hx, -hy, hz), v111 = xf(hx, hy, hz), v011 = xf(-hx, hy, hz);
  mb.addFlatQuad(v001, v101, v111, v011, rgba);
  mb.addFlatQuad(v101, v100, v110, v111, rgba);
  mb.addFlatQuad(v000, v001, v011, v010, rgba);
  mb.addFlatQuad(v011, v111, v110, v010, rgba);
  mb.addFlatQuad(v000, v100, v101, v001, rgba);
}
function addOrientedCyl(mb, cx, cy, cz, r, len, segs, rgba, yaw = 0, pitch = 0) {
  const n = Math.max(4, segs), half = Math.max(0.01, len * 0.5), rad = Math.max(0.008, r);
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cyw = Math.cos(yaw), syw = Math.sin(yaw);
  const rot = (x, y, z) => [x * cyw + z * syw, y, -x * syw + z * cyw];
  const ax = rot(0, sp, cp), u = rot(1, 0, 0), v = rot(0, cp, -sp);
  const r0 = mb.vertexCount, r1 = r0 + n + 1;
  for (let e = 0; e < 2; e++) {
    const sgn = e === 0 ? -half : half;
    const ex = cx + ax[0] * sgn, ey = cy + ax[1] * sgn, ez = cz + ax[2] * sgn;
    for (let i = 0; i <= n; i++) {
      const a = (Math.PI * 2 * i) / n, ca = Math.cos(a), sa = Math.sin(a);
      const nx = u[0] * ca + v[0] * sa, ny = u[1] * ca + v[1] * sa, nz = u[2] * ca + v[2] * sa;
      const py = ey + ny * rad;
      const ao = clamp(0.70 + 0.30 * (1 - Math.exp(-Math.max(0, py) / 3.4)), 0.34, 1.04);
      mb.addVertex(ex + nx * rad, py, ez + nz * rad, nx, ny, nz, i / n, e * len * 0.5, shadeColor(rgba, ao));
    }
  }
  for (let i = 0; i < n; i++) mb.addQuad(r0 + i, r0 + i + 1, r1 + i + 1, r1 + i);
  const cN = mb.addVertex(cx - ax[0] * half, cy - ax[1] * half, cz - ax[2] * half, -ax[0], -ax[1], -ax[2], 0, 0, shadeColor(rgba, 0.88));
  const rn = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n, ca = Math.cos(a), sa = Math.sin(a);
    mb.addVertex(cx - ax[0] * half + (u[0] * ca + v[0] * sa) * rad, cy - ax[1] * half + (u[1] * ca + v[1] * sa) * rad, cz - ax[2] * half + (u[2] * ca + v[2] * sa) * rad, -ax[0], -ax[1], -ax[2], ca * 0.5, sa * 0.5, shadeColor(rgba, 0.88));
  }
  for (let i = 0; i < n; i++) mb.addTriangle(cN, rn + i + 1, rn + i);
  const cP = mb.addVertex(cx + ax[0] * half, cy + ax[1] * half, cz + ax[2] * half, ax[0], ax[1], ax[2], 0, 0, shadeColor(rgba, 0.96));
  const rp = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n, ca = Math.cos(a), sa = Math.sin(a);
    mb.addVertex(cx + ax[0] * half + (u[0] * ca + v[0] * sa) * rad, cy + ax[1] * half + (u[1] * ca + v[1] * sa) * rad, cz + ax[2] * half + (u[2] * ca + v[2] * sa) * rad, ax[0], ax[1], ax[2], ca * 0.5, sa * 0.5, shadeColor(rgba, 0.96));
  }
  for (let i = 0; i < n; i++) mb.addTriangle(cP, rp + i, rp + i + 1);
}
function addWindowUnit(mbW, mbT, mbI, mbG, mbL, cx, cy, zF, w, h, yaw, opts, col) {
  const cyw = Math.cos(yaw), syw = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cyw + lz * syw, cy + ly, zF - lx * syw + lz * cyw];
  const rb = (mb, lx, ly, lz, sx, sy, sz, c) => {
    const p = xf(lx, ly, lz);
    addReliefBox(mb, p[0], p[1], p[2], sx, sy, sz, c, yaw);
  };
  const qd = (mb, lx, ly, lz, sx, sy, c) => {
    const p = xf(lx, ly, 0);
    addWallQuad(mb, p[0], p[1], p[2], sx, sy, yaw, c, lz);
  };
  const isSide = Boolean(opts.isSide);
  const ft = opts.ft ?? 0.085, fd = opts.fd ?? 0.14;
  // Glass + warm blind/lit plane (lean 1-face quads, proud of optional cladding)
  qd(mbG, 0, 0, 0.042, Math.max(0.18, w - ft * 1.4), Math.max(0.18, h - ft * 1.4), col.glass);
  if (opts.warmBlind) {
    const bh = h * (0.28 + (opts.bf ?? 0.24));
    qd(mbL, 0, h * 0.5 - ft - bh * 0.5, 0.048, Math.max(0.14, w - ft * 2.1), Math.max(0.12, bh), col.curtain);
  } else if (opts.lit) {
    qd(mbL, 0, 0, 0.048, Math.max(0.12, w - ft * 2.4), Math.max(0.12, h - ft * 2.4), col.warmGlow);
  }
  const fCol = isSide ? shadeColor(col.trim, 0.94) : col.cantera;
  if (opts.lite) {
    // Lean side/rear fenestration (~24 tris total)
    qd(mbT, -w * 0.5 + ft * 0.5, 0, 0.065, ft, h, fCol);
    qd(mbT, w * 0.5 - ft * 0.5, 0, 0.065, ft, h, fCol);
    rb(mbT, 0, -h * 0.5 - 0.04, 0.055, w + 0.12, 0.08, 0.11, shadeColor(col.trim, 1.0));
    rb(mbT, 0, h * 0.5 + 0.045, 0.048, w + 0.14, 0.09, 0.095, fCol);
    qd(mbI, 0, 0, 0.056, 0.04, Math.max(0.14, h - ft * 1.8), col.herreria);
    qd(mbI, 0, 0, 0.056, Math.max(0.14, w - ft * 1.8), 0.04, col.herreria);
    return;
  }
  rb(mbT, -w * 0.5 + ft * 0.5, 0, fd * 0.5, ft, h, fd, fCol);
  rb(mbT, w * 0.5 - ft * 0.5, 0, fd * 0.5, ft, h, fd, fCol);
  rb(mbT, 0, h * 0.5 - ft * 0.5, fd * 0.5, w, ft, fd, fCol);
  rb(mbT, 0, -h * 0.5 + ft * 0.5, fd * 0.5, w, ft, fd, fCol);
  const sp = opts.sp ?? 0.15;
  rb(mbT, 0, -h * 0.5 - 0.045, sp * 0.5 + 0.015, w + 0.16, 0.09, sp + 0.06, shadeColor(col.trim, 1.02));
  rb(mbT, 0, h * 0.5 + 0.05, sp * 0.4 + 0.015, w + 0.18, 0.10, sp * 0.8 + 0.05, shadeColor(col.cantera, 0.98));
  if (opts.corbels) {
    rb(mbT, -w * 0.36, -h * 0.5 - 0.15, 0.08, 0.11, 0.12, 0.14, shadeColor(col.cantera, 0.90));
    rb(mbT, w * 0.36, -h * 0.5 - 0.15, 0.08, 0.11, 0.12, 0.14, shadeColor(col.cantera, 0.90));
  }
  const iw = Math.max(0.14, w - ft * 2), ih = Math.max(0.14, h - ft * 2);
  const mxN = opts.mx ?? 1, myN = opts.my ?? 1;
  for (let i = 1; i <= mxN; i++) qd(mbI, -iw * 0.5 + (iw * i) / (mxN + 1), 0, 0.072, 0.044, ih + 0.02, col.herreria);
  for (let j = 1; j <= myN; j++) qd(mbI, 0, -ih * 0.5 + (ih * j) / (myN + 1), 0.072, iw + 0.02, 0.044, col.herreria);
  if (opts.grille) {
    const gb = clamp(opts.gb ?? 5, 3, 8);
    for (let i = 0; i < gb; i++) rb(mbI, -iw * 0.44 + (iw * 0.88 * i) / (gb - 1), 0, 0.115, 0.026, ih + 0.02, 0.026, shadeColor(col.herreria, 0.92));
    qd(mbI, 0, ih * 0.24, 0.132, iw + 0.04, 0.028, col.herreria);
    qd(mbI, 0, -ih * 0.24, 0.132, iw + 0.04, 0.028, col.herreria);
  }
  if (opts.louver) {
    const lx0 = (opts.ls ?? 1) * (w * 0.5 + 0.15), sl = clamp(opts.sl ?? 4, 3, 6);
    for (let s = 0; s < sl; s++) rb(mbW, lx0, -h * 0.40 + (h * 0.80 * s) / Math.max(1, sl - 1), 0.10, 0.20, 0.042, 0.13, col.accent);
    rb(mbI, lx0, 0, 0.17, 0.032, h + 0.02, 0.032, col.herreria);
  }
}

export function build() {
  const seed = hashSeed(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed);
  const style = detectStyle(SHARD.architecturalBrief, SHARD.title);
  const stories = parseStories(SHARD.architecturalBrief, SHARD.dimensionsM.heightY);
  const W = Number(SHARD.dimensionsM.widthX), H = Number(SHARD.dimensionsM.heightY), D = Number(SHARD.dimensionsM.depthZ);
  const pal = SHARD.paletteHexes || [];
  const stuccoHex = safeWarmHex(pal[0], "#E8DDD0");
  const canteraHex = safeWarmHex(pal[1], "#D8914E");
  const herreriaHex = safeWarmHex(pal[2], "#4A433B");
  const accentHex = safeWarmHex(pal[3], "#C87A3B");
  const trimHex = safeWarmHex(pal[4], "#F2E9DC");

  const col = {
    stucco: hexToLinear(stuccoHex),
    stuccoAlt: shadeColor(hexToLinear(stuccoHex), 0.92),
    cantera: hexToLinear(canteraHex),
    herreria: hexToLinear(herreriaHex),
    accent: hexToLinear(accentHex),
    trim: hexToLinear(trimHex),
    concrete: hexToLinear("#9A9184"),
    concreteLight: hexToLinear("#B0A698"),
    concreteDark: hexToLinear("#6E655A"),
    tactile: hexToLinear("#C99238"),
    roofDeck: hexToLinear(rng() > 0.5 ? "#9D4A34" : "#8E4330"),
    glass: hexToLinear("#3B3025"),
    wood: hexToLinear("#7E4E2D"),
    bronze: hexToLinear("#8E6539"),
    tinaco: hexToLinear(rng() > 0.45 ? "#CFC1AA" : "#3E362F"),
    solarTank: hexToLinear("#C9BCA6"),
    solarTube: hexToLinear("#3B332D"),
    copper: hexToLinear("#A85E32"),
    foliageA: hexToLinear(style === "zapopan_arbolada" ? "#3F6438" : "#4A683F"),
    foliageB: hexToLinear("#5C7444"),
    soil: hexToLinear("#4D3928"),
    warmGlow: hexToLinear("#D98C3D"),
    curtain: hexToLinear("#D8C3A0"),
    interiorWall: hexToLinear("#E7D6BE"),
    floorA: hexToLinear("#A86C47"),
    floorB: hexToLinear("#DCCCB4"),
  };

  const scene = new GltfSceneBuilder(SHARD.id + "_Block");
  const mStucco = scene.addMaterial("GDL_Stucco", { roughnessFactor: 0.90, metallicFactor: 0.01 });
  const mCantera = scene.addMaterial("GDL_Cantera", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mConc = scene.addMaterial("GDL_Concrete", { roughnessFactor: 0.92, metallicFactor: 0.01 });
  const mIron = scene.addMaterial("GDL_Herreria", { roughnessFactor: 0.42, metallicFactor: 0.72 });
  const mGlass = scene.addMaterial("GDL_WarmGlass", { roughnessFactor: 0.16, metallicFactor: 0.38 });
  const mWood = scene.addMaterial("GDL_ParotaWood", { roughnessFactor: 0.62, metallicFactor: 0.04 });
  const mBronze = scene.addMaterial("GDL_Bronze", { roughnessFactor: 0.34, metallicFactor: 0.76 });
  const mRoof = scene.addMaterial("GDL_Impermeabilizante", { roughnessFactor: 0.92, metallicFactor: 0.01 });
  const mFol = scene.addMaterial("GDL_Foliage", { roughnessFactor: 0.86, metallicFactor: 0.0 });
  const mGlow = scene.addMaterial("GDL_WarmGlow", { roughnessFactor: 0.35, metallicFactor: 0.0, emissiveFactor: [0.85, 0.46, 0.11] });

  const curbH = 0.18;
  const swDepth = clamp(D * 0.16, 1.92, 2.48);
  const lotHX = W * 0.5, lotHZ = D * 0.5;
  const bW = W - 0.18, backZ = -lotHZ + 0.18, frontZ = lotHZ - swDepth, bD = frontZ - backZ, bCZ = (backZ + frontZ) * 0.5;
  const parapetH = stories === 2 ? 0.62 : stories <= 4 ? 0.72 : 0.80;
  const deckY = H - parapetH, intH = deckY - curbH;
  const floorH0 = clamp(intH / stories + 0.44, 3.64, 4.00);
  const upperH = (intH - floorH0) / (stories - 1), floor1Y = curbH + floorH0;
  const clearW = clamp(bW * 0.28, 2.70, 3.12);
  const clearH = clamp(floorH0 - 0.34, 3.24, 3.48);
  const lobbyDepth = clamp(bD * 0.24, 2.25, 3.15);

  const frontBays = clamp(Math.round((bW - 0.6) / 3.15), 2, 5);
  const sideBays = clamp(Math.round((bD - 1.2) / 3.7), 2, 4);
  const rearBays = Math.max(2, frontBays - 1);
  const upperWinCount = (stories - 1) * (frontBays + sideBays * 2 + rearBays);
  const dLv = upperWinCount <= 26 ? 2 : upperWinCount <= 38 ? 1 : 0;
  const isComm = style === "vallarta_comercial" || style === "lazaro_urbano";

  const gBq = scene.createMeshGroup("banqueta_018m_curb");
  const gMs = scene.createMeshGroup("primary_building_mass");
  const gWn = scene.createMeshGroup("street_facade_windows");
  const gEn = scene.createMeshGroup("entrance_main");
  const gAz = scene.createMeshGroup("azotea_roof_parapet");

  // 1. banqueta_018m_curb (Y = 0.0000 .. 0.1800)
  const bqC = gBq.addPrimitive(mConc, "bq_conc");
  const bqT = gBq.addPrimitive(mCantera, "bq_trim");
  const bqI = gBq.addPrimitive(mIron, "bq_iron");
  const bqF = gBq.addPrimitive(mFol, "bq_fol");
  const bqG = gBq.addPrimitive(mGlow, "bq_glow");
  const bqB = gBq.addPrimitive(mBronze, "bq_bronze");

  bqC.addBox(0, curbH * 0.5, bCZ, bW + 0.04, curbH, bD + 0.04, shadeColor(col.concreteDark, 0.96));
  const curbLipD = 0.18, swAreaD = swDepth - curbLipD;
  bqC.addBox(0, 0.081, frontZ + swAreaD * 0.5, W, 0.162, swAreaD, shadeColor(col.concreteDark, 0.72));
  const swTilesX = clamp(Math.round(W / 1.55), 6, 12), gap = 0.03;
  const tW = (W - gap * (swTilesX - 1)) / swTilesX, tD = (swAreaD - gap) * 0.5;
  for (let iz = 0; iz < 2; iz++) {
    for (let ix = 0; ix < swTilesX; ix++) {
      const tx = -lotHX + tW * 0.5 + ix * (tW + gap), tz = frontZ + tD * 0.5 + iz * (tD + gap);
      bqC.addBox(tx, curbH * 0.5, tz, tW, curbH, tD, shadeColor(col.concrete, ((ix + iz) % 2 ? 0.95 : 1.0) + (rng() - 0.5) * 0.03));
    }
  }
  const curbProf = [[0, 0], [curbLipD, 0], [curbLipD, curbH - 0.045], [curbLipD - 0.045, curbH], [0, curbH]];
  bqT.addCorniceProfile(0, 0, frontZ + swAreaD, W, curbLipD, curbProf, isComm ? shadeColor(col.tactile, 0.92) : col.concreteLight, { height: curbH });

  // Tactile warning strip & sculpted bumps
  const tacCols = clamp(Math.round(clearW / 0.36), 6, 8), tacZ = lotHZ - curbLipD - 0.36;
  bqT.addBox(0, curbH + 0.006, tacZ + 0.08, clearW + 0.16, 0.012, 0.42, shadeColor(col.tactile, 0.96));
  const bSeg = dLv === 2 ? 8 : 6;
  for (let r = 0; r < 2; r++) for (let c = 0; c < tacCols; c++) {
    bqT.addCylinder(-clearW * 0.45 + (clearW * 0.9 * c) / Math.max(1, tacCols - 1), curbH + 0.012, tacZ + r * 0.16, 0.024, 0.020, 0.010, bSeg, shadeColor(col.tactile, 1.08), { capBottom: false });
  }

  // Bollards clear of central entrance path
  const bolZ = lotHZ - curbLipD - 0.28, bolXs = [];
  if (lotHX > clearW * 0.5 + 1.1) bolXs.push(-(clearW * 0.5 + 0.85), clearW * 0.5 + 0.85);
  if (lotHX > clearW * 0.5 + 3.0) bolXs.push(-lotHX + 0.55, lotHX - 0.55);
  const bolProf = [[0.105, 0], [0.105, 0.06], [0.082, 0.09], [0.078, 0.64], [0.086, 0.66], [0.074, 0.69], [0.072, 0.78], [0.052, 0.84], [0, 0.87]];
  for (const bx of bolXs) bqI.addLathe(bx, curbH, bolZ, bolProf, dLv === 2 ? 12 : 9, col.herreria);

  // Sidewalk corner planters (shrub or small Zapopan ornamental tree)
  const plXs = [];
  if (lotHX - clearW * 0.5 >= 2.2) plXs.push(-lotHX + 0.82, lotHX - 0.82);
  else if (lotHX - clearW * 0.5 >= 1.45) plXs.push(rng() > 0.5 ? -lotHX + 0.68 : lotHX - 0.68);
  const plZ = frontZ + swDepth * 0.52;
  for (let pi = 0; pi < plXs.length; pi++) {
    const px = plXs[pi], ps = clamp(swDepth * 0.44, 0.82, 1.02);
    bqT.addBox(px, curbH + 0.24, plZ, ps, 0.48, ps, shadeColor(col.cantera, 0.90));
    bqT.addBox(px, curbH + 0.50, plZ, ps + 0.08, 0.07, ps + 0.08, shadeColor(col.trim, 0.96));
    bqC.addBox(px, curbH + 0.44, plZ, ps - 0.14, 0.14, ps - 0.14, col.soil);
    if ((style === "zapopan_arbolada" || dLv === 2) && pi === 0 && lotHX >= 5.8) {
      bqC.addCylinder(px, curbH + 0.48, plZ, 0.09, 0.055, 1.65, 8, hexToLinear("#5C3F28"), { rings: 2 });
      bqF.addSphere(px, curbH + 2.48, plZ, 0.72, 0.58, 0.68, dLv === 2 ? 8 : 6, dLv === 2 ? 10 : 8, col.foliageA);
      bqF.addSphere(px + 0.34, curbH + 2.28, plZ + 0.18, 0.48, 0.38, 0.46, 6, 8, col.foliageB);
      bqF.addSphere(px - 0.30, curbH + 2.34, plZ - 0.16, 0.46, 0.40, 0.42, 6, 8, shadeColor(col.foliageA, 1.08));
    } else {
      const nl = dLv === 2 ? 5 : 4;
      for (let l = 0; l < nl; l++) {
        const la = (Math.PI * 2 * l) / nl + pi * 0.7, lr = l === 0 ? 0 : 0.18, sr = l === 0 ? 0.31 : 0.23;
        bqF.addSphere(px + Math.cos(la) * lr, curbH + 0.64 + (l === 0 ? 0.10 : 0), plZ + Math.sin(la) * lr, sr, sr * 0.85, sr, dLv === 2 ? 7 : 5, dLv === 2 ? 9 : 7, l % 2 ? col.foliageB : col.foliageA);
      }
    }
  }

  // Guadalajara pedestrian streetlamp at sidewalk edge
  const lsgn = rng() > 0.5 ? 1 : -1, lx = lsgn * (lotHX - 0.42), lz = lotHZ - curbLipD - 0.34;
  bqI.addLathe(lx, curbH, lz, [[0.16, 0], [0.16, 0.12], [0.13, 0.18], [0.11, 0.52], [0.085, 0.60], [0.068, 0.90], [0.056, 3.05], [0.078, 3.12], [0.048, 3.22]], dLv === 2 ? 12 : 9, col.herreria);
  bqI.addTube([[lx, curbH + 3.15, lz], [lx - lsgn * 0.12, curbH + 3.45, lz], [lx - lsgn * 0.34, curbH + 3.55, lz], [lx - lsgn * 0.44, curbH + 3.42, lz]], 0.028, 7, col.herreria);
  bqB.addCylinder(lx - lsgn * 0.44, curbH + 3.36, lz, 0.08, 0.16, 0.07, 8, col.bronze);
  bqG.addSphere(lx - lsgn * 0.44, curbH + 3.21, lz, 0.12, 0.15, 0.12, dLv === 2 ? 8 : 6, dLv === 2 ? 10 : 8, col.warmGlow);
  bqI.addLathe(lx - lsgn * 0.44, curbH + 3.05, lz, [[0, 0], [0.07, 0.04], [0.04, 0.07]], 8, col.herreria);

  // 2. primary_building_mass (hollow around ground-floor lobby)
  const msS = gMs.addPrimitive(mStucco, "ms_stucco");
  const msT = gMs.addPrimitive(mCantera, "ms_cantera");
  const msW = gMs.addPrimitive(mWood, "ms_wood");
  const msI = gMs.addPrimitive(mIron, "ms_iron");
  const gapHalf = clearW * 0.5 + 0.06, wingW = (bW - gapHalf * 2) * 0.5;
  const wingXL = -gapHalf - wingW * 0.5, wingXR = gapHalf + wingW * 0.5;
  const rearD = bD - lobbyDepth, rearCz = backZ + rearD * 0.5, wingCz = frontZ - lobbyDepth * 0.5;
  msS.addBox(0, curbH + floorH0 * 0.5, rearCz, bW, floorH0, rearD, col.stuccoAlt);
  msS.addBox(wingXL, curbH + floorH0 * 0.5, wingCz, wingW, floorH0, lobbyDepth, col.stucco);
  msS.addBox(wingXR, curbH + floorH0 * 0.5, wingCz, wingW, floorH0, lobbyDepth, col.stucco);
  const ceilTopY = curbH + clearH + 0.05, hdrH = Math.max(0.18, (curbH + floorH0) - ceilTopY);
  msS.addBox(0, ceilTopY + hdrH * 0.5, wingCz, gapHalf * 2, hdrH, lobbyDepth, col.stucco);
  const upMassH = deckY - floor1Y;
  msS.addBox(0, floor1Y + upMassH * 0.5, bCZ, bW, upMassH, bD, col.stucco);

  if (style === "galerias_contemp" || style === "zapopan_arbolada") {
    const bwA = clamp(bW * 0.28, 2.2, 4.4), ba = Math.floor(rng() * 3);
    msW.addBox(ba === 0 ? 0 : (ba === 1 ? -bW * 0.22 : bW * 0.22), floor1Y + upMassH * 0.5, frontZ + 0.012, bwA, upMassH - 0.16, 0.024, shadeColor(col.accent, 0.96));
  }
  const zocH = 0.88;
  addReliefBox(msT, wingXL, curbH + zocH * 0.5, frontZ + 0.035, wingW + 0.04, zocH, 0.07, shadeColor(col.cantera, 0.86), 0);
  addReliefBox(msT, wingXR, curbH + zocH * 0.5, frontZ + 0.035, wingW + 0.04, zocH, 0.07, shadeColor(col.cantera, 0.86), 0);
  addReliefBox(msT, -bW * 0.5 - 0.03, curbH + zocH * 0.5, bCZ, bD + 0.06, zocH, 0.06, shadeColor(col.cantera, 0.84), -Math.PI * 0.5);
  addReliefBox(msT, bW * 0.5 + 0.03, curbH + zocH * 0.5, bCZ, bD + 0.06, zocH, 0.06, shadeColor(col.cantera, 0.84), Math.PI * 0.5);
  addReliefBox(msT, 0, curbH + zocH * 0.5, backZ - 0.03, bW + 0.10, zocH, 0.06, shadeColor(col.cantera, 0.82), Math.PI);

  const beltProf = [[0, 0], [0.09, 0], [0.13, 0.08], [0.13, 0.19], [0, 0.22]];
  for (let s = 1; s < stories; s++) {
    const by = s === 1 ? floor1Y - 0.11 : floor1Y + (s - 1) * upperH - 0.11;
    msT.addCorniceProfile(0, by, bCZ, bW, 0.14, beltProf, shadeColor(col.trim, 0.98), { wrapRect: [bW, bD], height: 0.22 });
  }
  if (isComm) addReliefBox(msT, 0, floor1Y - 0.24, frontZ + 0.07, bW + 0.16, 0.26, 0.14, shadeColor(col.accent, 0.92), 0);

  const pXs = [-bW * 0.5 + 0.22, bW * 0.5 - 0.22];
  if (frontBays >= 3) for (let i = 1; i < frontBays; i++) {
    const px = -bW * 0.5 + (bW * i) / frontBays;
    if (Math.abs(px) > clearW * 0.5 + 0.34) pXs.push(px);
  }
  for (const px of pXs) {
    const isC = Math.abs(Math.abs(px) - (bW * 0.5 - 0.22)) < 0.05;
    addReliefBox(msT, px, curbH + intH * 0.5, frontZ + 0.06, isC ? 0.36 : 0.24, intH, 0.13, shadeColor(col.cantera, isC ? 0.95 : 1.0), 0);
    if (isC) {
      const sy = px < 0 ? -Math.PI * 0.5 : Math.PI * 0.5, sx = px < 0 ? -bW * 0.5 - 0.04 : bW * 0.5 + 0.04;
      addReliefBox(msT, sx, curbH + intH * 0.5, frontZ - 0.18, 0.36, intH, 0.09, shadeColor(col.cantera, 0.93), sy);
      addReliefBox(msT, sx, curbH + intH * 0.5, backZ + 0.18, 0.36, intH, 0.09, shadeColor(col.cantera, 0.91), sy);
      if (dLv >= 1) {
        const qN = clamp(Math.round(intH / 1.35), 4, 8);
        for (let q = 0; q < qN; q++) addReliefBox(msT, px + (px < 0 ? 0.04 : -0.04), curbH + 1.05 + q * ((intH - 1.3) / qN), frontZ + 0.095, q % 2 === 0 ? 0.44 : 0.34, 0.26, 0.08, shadeColor(col.trim, 0.96), 0);
      }
    }
  }
  if (style === "tapatia_modernista" || style === "zapopan_arbolada" || dLv === 2) {
    const fsgn = rng() > 0.5 ? 1 : -1, fx0 = fsgn * (bW * 0.5 - 0.62), fc = dLv === 2 ? 7 : 4;
    for (let f = 0; f < fc; f++) addReliefBox(msW, fx0 - fsgn * (f * 0.13), floor1Y + upMassH * 0.5, frontZ + 0.11, 0.045, upMassH - 0.24, 0.18, shadeColor(col.wood, 0.95 + (f % 2) * 0.08), 0);
    addReliefBox(msI, fx0 - fsgn * ((fc - 1) * 0.065), floor1Y + 0.12, frontZ + 0.13, fc * 0.13 + 0.10, 0.06, 0.22, col.herreria, 0);
    addReliefBox(msI, fx0 - fsgn * ((fc - 1) * 0.065), deckY - 0.12, frontZ + 0.13, fc * 0.13 + 0.10, 0.06, 0.22, col.herreria, 0);
  }

  // 3. street_facade_windows (adaptive lean geometry targeting ~8000-9800 total tris)
  const wnW = gWn.addPrimitive(mWood, "wn_wood");
  const wnT = gWn.addPrimitive(mCantera, "wn_trim");
  const wnI = gWn.addPrimitive(mIron, "wn_iron");
  const wnG = gWn.addPrimitive(mGlass, "wn_glass");
  const wnL = gWn.addPrimitive(mGlow, "wn_glow");
  const wnF = gWn.addPrimitive(mFol, "wn_fol");

  const gfSpan = (bW - clearW) * 0.5 - 0.58;
  if (gfSpan >= 1.35) {
    const gw = clamp(gfSpan * 0.78, 1.15, 2.85), gh = isComm ? 2.45 : 1.78, gy = isComm ? curbH + 1.82 : curbH + 1.98;
    for (const sgn of [-1, 1]) {
      const gx = sgn * (clearW * 0.5 + (bW * 0.5 - clearW * 0.5) * 0.5 + 0.05);
      addWindowUnit(wnW, wnT, wnI, wnG, wnL, gx, gy, frontZ, gw, gh, 0, {
        ft: 0.10, fd: 0.16, sp: 0.15, mx: gw > 1.9 ? 2 : 1, my: isComm ? 1 : 2,
        corbels: !isComm && dLv >= 1, grille: !isComm, gb: clamp(Math.round(gw / 0.28), 4, dLv === 2 ? 7 : 5),
        warmBlind: !isComm, lit: isComm, bf: 0.3,
      }, col);
      if (isComm || dLv === 2) {
        const awY = gy + gh * 0.5 + 0.22, awD = 0.76, awC = isComm ? col.accent : col.wood, nSl = isComm ? 4 : 3;
        for (let k = 0; k < nSl; k++) {
          const t = (k + 0.5) / nSl;
          wnW.addBox(gx, awY - t * 0.20, frontZ + 0.08 + t * awD, gw + 0.26, 0.05, (awD / nSl) * 0.9, shadeColor(awC, k % 2 ? 0.88 : 1.0));
        }
        wnI.addTube([[gx - gw * 0.45, awY + 0.22, frontZ + 0.04], [gx - gw * 0.45, awY - 0.18, frontZ + awD * 0.88]], 0.018, 6, col.herreria);
        wnI.addTube([[gx + gw * 0.45, awY + 0.22, frontZ + 0.04], [gx + gw * 0.45, awY - 0.18, frontZ + awD * 0.88]], 0.018, 6, col.herreria);
      }
    }
  }

  const balcProj = clamp(swDepth * 0.36, 0.64, 0.86);
  const baySp = (bW - 1.1) / frontBays;
  const winW = clamp(baySp * 0.62, 1.25, 2.35), winH = clamp(upperH * 0.66, 1.65, 2.15);
  const balcPat = seed % 3;
  const useFrontLite = (stories - 1) * frontBays > 18;
  for (let s = 1; s < stories; s++) {
    const fY = floor1Y + (s - 1) * upperH, wCy = fY + upperH * 0.52;
    for (let b = 0; b < frontBays; b++) {
      const bx = -bW * 0.5 + 0.55 + baySp * (b + 0.5);
      const isBalc = balcPat === 1 ? (dLv > 0 || (b + s) % 2 === 0 || b === Math.floor(frontBays / 2))
        : (balcPat === 0 ? (s % 2 === 1 && (b % 2 === 0 || b === Math.floor(frontBays / 2))) : ((b + s) % 2 === 0));
      const lit = ((b * 7 + s * 13 + seed) % 5 === 0);
      addWindowUnit(wnW, wnT, wnI, wnG, wnL, bx, wCy, frontZ, winW, isBalc ? upperH * 0.78 : winH, 0, {
        lite: useFrontLite && !isBalc, ft: 0.09, fd: 0.14, sp: isBalc ? 0.08 : 0.15,
        mx: winW > 1.7 ? 2 : 1, my: isBalc ? 2 : 1, corbels: !isBalc && dLv === 2,
        warmBlind: !lit && (b + s) % 2 === 0, lit, bf: 0.25 + ((b + s) % 3) * 0.12,
        louver: !isBalc && (style === "tapatia_modernista" || dLv === 2) && (b + s) % 2 === 1 && dLv >= 1,
        ls: b < frontBays * 0.5 ? -1 : 1, sl: dLv === 2 ? 5 : 3,
      }, col);
      if (isBalc) {
        const bw = winW + 0.40, rH = 0.98, sY = fY + 0.08, rz = frontZ + balcProj - 0.06, rB = sY + 0.14, rT = rB + rH;
        addReliefBox(wnT, bx, sY, frontZ + balcProj * 0.5, bw, 0.16, balcProj, shadeColor(col.trim, 0.97), 0);
        addReliefBox(wnT, bx - bw * 0.36, sY - 0.15, frontZ + balcProj * 0.3, 0.14, 0.18, balcProj * 0.52, shadeColor(col.cantera, 0.88), 0);
        addReliefBox(wnT, bx + bw * 0.36, sY - 0.15, frontZ + balcProj * 0.3, 0.14, 0.18, balcProj * 0.52, shadeColor(col.cantera, 0.88), 0);
        wnI.addBox(bx, rT, rz, bw - 0.04, 0.045, 0.055, col.herreria);
        wnI.addBox(bx, rB, rz, bw - 0.04, 0.038, 0.045, col.herreria);
        wnI.addBox(bx - bw * 0.5 + 0.03, rT, frontZ + balcProj * 0.5, 0.045, 0.045, balcProj - 0.04, col.herreria);
        wnI.addBox(bx + bw * 0.5 - 0.03, rT, frontZ + balcProj * 0.5, 0.045, 0.045, balcProj - 0.04, col.herreria);
        const nP = dLv === 2 ? clamp(Math.round(bw / 0.22), 7, 11) : (dLv === 1 ? clamp(Math.round(bw / 0.34), 4, 7) : 4);
        for (let p = 0; p <= nP; p++) {
          const px = bx - bw * 0.5 + 0.05 + ((bw - 0.10) * p) / nP;
          addWallQuad(wnI, px, (rB + rT) * 0.5, rz + 0.02, p === 0 || p === nP ? 0.048 : 0.026, rH, 0, col.herreria);
          if (p > 0 && p < nP && dLv >= 1) addWallQuad(wnI, px, (rB + rT) * 0.5, rz - 0.02, 0.026, rH, Math.PI, shadeColor(col.herreria, 0.90));
        }
        addWallQuad(wnI, bx, rB + rH * 0.52, rz + 0.025, bw - 0.08, 0.028, 0, col.herreria);
        if (dLv === 2 || (style === "zapopan_arbolada" && (b + s) % 2 === 0) || (dLv === 1 && (b + s) % 3 === 0)) {
          const plX = bx + (b % 2 === 0 ? -bw * 0.20 : bw * 0.20);
          wnT.addBox(plX, rB + 0.14, rz - 0.12, clamp(bw * 0.42, 0.56, 0.84), 0.22, 0.22, shadeColor(col.accent, 0.92));
          const lobes = dLv === 2 ? 3 : 2;
          for (let l = 0; l < lobes; l++) wnF.addSphere(plX + (l - (lobes - 1) * 0.5) * 0.21, rB + 0.34, rz - 0.12, 0.17, 0.15, 0.16, 5, 7, l % 2 ? col.foliageB : col.foliageA);
        }
      }
    }
  }

  // Side (+X, -X) and rear (-Z) elevation fenestration (lean mode keeps 360 deg detail under budget)
  const sWW = clamp((bD / sideBays) * 0.46, 1.05, 1.65), sWH = clamp(upperH * 0.54, 1.25, 1.65);
  for (let s = 1; s < stories; s++) {
    const wy = floor1Y + (s - 1) * upperH + upperH * 0.54;
    for (let i = 0; i < sideBays; i++) {
      const sz = backZ + 0.6 + ((bD - 1.2) * (i + 0.5)) / sideBays;
      addWindowUnit(wnW, wnT, wnI, wnG, wnL, bW * 0.5, wy, sz, sWW, sWH, Math.PI * 0.5, { isSide: true, lite: true, ft: 0.075, warmBlind: (i + s) % 2 === 0 }, col);
      addWindowUnit(wnW, wnT, wnI, wnG, wnL, -bW * 0.5, wy, sz, sWW, sWH, -Math.PI * 0.5, { isSide: true, lite: true, ft: 0.075, warmBlind: (i + s) % 2 === 1 }, col);
    }
    const rWW = clamp(((bW - 1.2) / rearBays) * 0.48, 1.10, 1.75);
    for (let i = 0; i < rearBays; i++) {
      const rx = -bW * 0.5 + 0.6 + ((bW - 1.2) * (i + 0.5)) / rearBays;
      addWindowUnit(wnW, wnT, wnI, wnG, wnL, rx, wy, backZ, rWW, sWH, Math.PI, { isSide: true, lite: true, ft: 0.075, lit: (i + s) % 4 === 0 }, col);
    }
  }
  const gfSZ = backZ + rearD * 0.48;
  addWindowUnit(wnW, wnT, wnI, wnG, wnL, bW * 0.5, curbH + 2.05, gfSZ, 1.35, 1.45, Math.PI * 0.5, { isSide: true, lite: true, ft: 0.08 }, col);
  addWindowUnit(wnW, wnT, wnI, wnG, wnL, -bW * 0.5, curbH + 2.05, gfSZ, 1.35, 1.45, -Math.PI * 0.5, { isSide: true, lite: true, ft: 0.08 }, col);

  // 4. entrance_main (open walkable street portal >=2.52m W x >=3.24m H + deep lobby)
  const enT = gEn.addPrimitive(mCantera, "en_cantera");
  const enW = gEn.addPrimitive(mStucco, "en_wall");
  const enWd = gEn.addPrimitive(mWood, "en_wood");
  const enI = gEn.addPrimitive(mIron, "en_iron");
  const enG = gEn.addPrimitive(mGlass, "en_glass");
  const enB = gEn.addPrimitive(mBronze, "en_bronze");
  const enL = gEn.addPrimitive(mGlow, "en_glow");
  const enF = gEn.addPrimitive(mFol, "en_fol");

  const lobBZ = frontZ - lobbyDepth, lobCz = frontZ - lobbyDepth * 0.5, lobHW = clearW * 0.5;
  const ltW = clearW / 4, ltD = lobbyDepth / 4;
  for (let iz = 0; iz < 4; iz++) for (let ix = 0; ix < 4; ix++) {
    enT.addBox(-lobHW + ltW * (ix + 0.5), curbH - 0.015, lobBZ + ltD * (iz + 0.5), ltW - 0.01, 0.04, ltD - 0.01, (ix + iz) % 2 ? col.floorB : col.floorA);
  }
  enB.addBox(0, curbH + 0.008, frontZ - 0.04, clearW, 0.016, 0.22, shadeColor(col.bronze, 0.92));

  for (const sgn of [-1, 1]) {
    const wx = sgn * (lobHW + 0.03);
    enWd.addBox(wx, curbH + 0.62, lobCz, 0.06, 1.24, lobbyDepth - 0.04, shadeColor(col.wood, 0.95));
    enB.addBox(sgn * (lobHW - 0.008), curbH + 1.24, lobCz, 0.016, 0.045, lobbyDepth - 0.06, col.bronze);
    enW.addBox(wx, curbH + 1.24 + (clearH - 1.24) * 0.5, lobCz, 0.06, clearH - 1.24, lobbyDepth - 0.04, col.interiorWall);
  }
  enW.addBox(0, curbH + clearH + 0.025, lobCz, clearW, 0.05, lobbyDepth, shadeColor(col.trim, 0.92));
  for (const lf of [0.32, 0.72]) {
    const lz2 = lobBZ + lobbyDepth * lf;
    enB.addCylinder(0, curbH + clearH - 0.03, lz2, 0.20, 0.20, 0.035, 12, col.bronze);
    enL.addCylinder(0, curbH + clearH - 0.036, lz2, 0.15, 0.15, 0.02, 12, col.warmGlow, { capTop: false });
  }
  enW.addBox(0, curbH + clearH * 0.5, lobBZ + 0.04, clearW - 0.04, clearH, 0.08, col.interiorWall);
  const idW = clamp(clearW * 0.64, 1.62, 1.98), idH = 2.38;
  enWd.addBox(0, curbH + idH + 0.06, lobBZ + 0.11, idW + 0.18, 0.12, 0.14, shadeColor(col.wood, 0.85));
  enWd.addBox(-idW * 0.5 - 0.045, curbH + idH * 0.5, lobBZ + 0.11, 0.09, idH, 0.14, shadeColor(col.wood, 0.85));
  enWd.addBox(idW * 0.5 + 0.045, curbH + idH * 0.5, lobBZ + 0.11, 0.09, idH, 0.14, shadeColor(col.wood, 0.85));
  enG.addBox(0, curbH + idH * 0.54, lobBZ + 0.10, idW - 0.06, idH * 0.72, 0.04, col.glass);
  enL.addBox(0, curbH + idH * 0.54, lobBZ + 0.085, idW - 0.24, idH * 0.60, 0.015, shadeColor(col.warmGlow, 0.85));
  enWd.addBox(0, curbH + 0.28, lobBZ + 0.11, idW - 0.02, 0.56, 0.07, shadeColor(col.wood, 0.78));
  enWd.addBox(0, curbH + idH * 0.5, lobBZ + 0.12, 0.08, idH, 0.08, col.wood);
  enB.addBox(-0.18, curbH + 1.05, lobBZ + 0.16, 0.04, 0.56, 0.045, col.bronze);
  enB.addBox(0.18, curbH + 1.05, lobBZ + 0.16, 0.04, 0.56, 0.045, col.bronze);
  enG.addBox(0, curbH + idH + 0.42, lobBZ + 0.10, idW, 0.56, 0.04, col.glass);
  enL.addBox(0, curbH + idH + 0.42, lobBZ + 0.085, idW - 0.12, 0.46, 0.015, shadeColor(col.warmGlow, 0.72));
  enI.addBox(0, curbH + idH + 0.42, lobBZ + 0.12, 0.035, 0.56, 0.04, col.herreria);

  // Mailboxes & brass intercom inside lobby
  const mbZ = lobBZ + lobbyDepth * 0.42;
  enB.addBox(-lobHW + 0.02, curbH + 1.48, mbZ, 0.035, 0.56, 0.86, shadeColor(col.bronze, 0.86));
  for (let mr = 0; mr < 3; mr++) for (let mc = 0; mc < 4; mc++) {
    addWallQuad(enI, -lobHW + 0.04, curbH + 1.32 + mr * 0.16, mbZ - 0.30 + mc * 0.20, 0.16, 0.12, Math.PI * 0.5, col.herreria);
  }
  enB.addBox(lobHW - 0.02, curbH + 1.48, lobBZ + lobbyDepth * 0.55, 0.03, 0.34, 0.24, col.bronze);
  addWallQuad(enL, lobHW - 0.038, curbH + 1.54, lobBZ + lobbyDepth * 0.55, 0.16, 0.09, -Math.PI * 0.5, shadeColor(col.warmGlow, 0.90));

  // Exterior carved portal surround strictly OUTSIDE clearW and ABOVE clearH
  const jW = 0.32, jD = 0.28;
  for (const sgn of [-1, 1]) {
    const jx = sgn * (lobHW + jW * 0.5);
    enT.addBox(jx, curbH + clearH * 0.5, frontZ + jD * 0.45, jW, clearH, jD, shadeColor(col.cantera, 0.98));
    enT.addBox(jx, curbH + 0.28, frontZ + jD * 0.58, jW + 0.10, 0.56, jD + 0.10, shadeColor(col.trim, 0.95));
    enT.addCylinder(jx, curbH + 0.56, frontZ + jD * 0.72, 0.105, 0.092, clearH - 0.88, 12, shadeColor(col.trim, 1.02), { flutes: dLv >= 1 ? 8 : 0, fluteDepth: 0.08 });
    enT.addBox(jx, curbH + clearH - 0.16, frontZ + jD * 0.58, jW + 0.12, 0.32, jD + 0.12, shadeColor(col.trim, 1.04));
    const sx = sgn * (lobHW + jW + 0.22);
    enI.addBox(sx, curbH + 2.38, frontZ + 0.12, 0.08, 0.22, 0.18, col.herreria);
    enB.addCylinder(sx, curbH + 2.30, frontZ + 0.24, 0.055, 0.09, 0.06, 8, col.bronze);
    enL.addSphere(sx, curbH + 2.48, frontZ + 0.24, 0.085, 0.11, 0.085, 7, 10, col.warmGlow);
    enI.addLathe(sx, curbH + 2.57, frontZ + 0.24, [[0.11, 0], [0.06, 0.06], [0, 0.10]], 8, col.herreria);
  }
  const linH = Math.max(0.24, floorH0 - clearH - 0.04);
  enT.addBox(0, curbH + clearH + linH * 0.5, frontZ + 0.16, clearW + jW * 2 + 0.24, linH, 0.32, shadeColor(col.cantera, 1.0));
  enT.addBox(0, curbH + clearH + linH * 0.55, frontZ + 0.31, 0.34, linH + 0.10, 0.14, shadeColor(col.trim, 1.05));
  enB.addBox(0, curbH + clearH + linH * 0.52, frontZ + 0.39, 0.62, 0.18, 0.03, col.bronze);
  const mqW = clearW + jW * 2 + 0.52, mqD = clamp(swDepth * 0.52, 0.96, 1.24), mqY = curbH + clearH + 0.18;
  enI.addBox(0, mqY, frontZ + mqD * 0.5, mqW, 0.12, mqD, col.herreria);
  enWd.addBox(0, mqY - 0.065, frontZ + mqD * 0.5, mqW - 0.14, 0.03, mqD - 0.14, shadeColor(col.wood, 0.96));
  enL.addBox(0, mqY - 0.085, frontZ + mqD * 0.48, clearW * 0.65, 0.02, 0.14, shadeColor(col.warmGlow, 0.95));
  for (const sgn of [-1, 1]) enI.addTube([[sgn * mqW * 0.42, mqY + 0.58, frontZ + 0.04], [sgn * mqW * 0.42, mqY + 0.05, frontZ + mqD * 0.86]], 0.022, 6, col.herreria);

  const urnProf = [[0.14, 0], [0.15, 0.08], [0.10, 0.14], [0.22, 0.32], [0.24, 0.48], [0.20, 0.56], [0.23, 0.60], [0.17, 0.60], [0.16, 0.52]];
  for (const sgn of [-1, 1]) {
    const ux = sgn * (lobHW + jW + 0.36);
    if (Math.abs(ux) < bW * 0.5 - 0.25) {
      enT.addLathe(ux, curbH, frontZ + 0.38, urnProf, dLv === 2 ? 12 : 9, shadeColor(col.accent, 0.96));
      enF.addSphere(ux, curbH + 0.78, frontZ + 0.38, 0.24, 0.22, 0.24, dLv === 2 ? 7 : 5, dLv === 2 ? 9 : 7, col.foliageA);
      enF.addSphere(ux + sgn * 0.09, curbH + 0.88, frontZ + 0.42, 0.14, 0.13, 0.14, 5, 7, col.foliageB);
    }
  }

  // 5. azotea_roof_parapet (waterproof deck, coping, stair bulkhead, tinaco, solar heater)
  const azR = gAz.addPrimitive(mRoof, "az_deck");
  const azW = gAz.addPrimitive(mStucco, "az_wall");
  const azT = gAz.addPrimitive(mCantera, "az_coping");
  const azI = gAz.addPrimitive(mIron, "az_steel");
  const azM = gAz.addPrimitive(mBronze, "az_pipes");
  const azG = gAz.addPrimitive(mGlow, "az_skylight");

  azR.addBox(0, deckY + 0.04, bCZ, bW - 0.36, 0.08, bD - 0.36, col.roofDeck);
  const pT = 0.24;
  azW.addBox(0, deckY + parapetH * 0.5, frontZ - pT * 0.5, bW, parapetH, pT, col.stucco);
  azW.addBox(0, deckY + parapetH * 0.5, backZ + pT * 0.5, bW, parapetH, pT, col.stuccoAlt);
  azW.addBox(-bW * 0.5 + pT * 0.5, deckY + parapetH * 0.5, bCZ, pT, parapetH, bD - pT * 2, col.stucco);
  azW.addBox(bW * 0.5 - pT * 0.5, deckY + parapetH * 0.5, bCZ, pT, parapetH, bD - pT * 2, col.stucco);
  const copProf = [[0, 0], [0.10, 0], [0.12, 0.06], [0.12, 0.12], [-0.04, 0.16], [-0.26, 0.12], [-0.26, 0]];
  azT.addCorniceProfile(0, deckY + parapetH, bCZ, bW, 0.14, copProf, shadeColor(col.trim, 0.98), { wrapRect: [bW, bD], height: 0.16 });

  for (const sgn of [-1, 1]) {
    const dx = sgn * (bW * 0.5 + 0.065), dz = backZ + 0.55;
    azM.addBox(dx - sgn * 0.08, deckY + 0.14, dz, 0.20, 0.14, 0.14, shadeColor(col.herreria, 1.1));
    azI.addTube([[dx, deckY + 0.12, dz], [dx, 0.32, dz], [dx + sgn * 0.10, 0.22, dz]], 0.048, 7, shadeColor(col.herreria, 1.05));
    for (let cy = 1.8; cy < deckY; cy += 3.0) azI.addBox(dx - sgn * 0.03, cy, dz, 0.09, 0.06, 0.13, col.herreria);
  }

  const stSide = rng() > 0.5 ? -1 : 1, stW = clamp(bW * 0.28, 2.2, 3.2), stD = clamp(bD * 0.26, 2.4, 3.4);
  const stH = stories === 2 ? 1.18 : clamp(H * 0.12, 1.45, 2.05);
  const stX = stSide * (bW * 0.5 - stW * 0.5 - 0.65), stZ = backZ + stD * 0.5 + 0.65;
  azW.addBox(stX, deckY + stH * 0.5, stZ, stW, stH, stD, shadeColor(col.stucco, 0.94));
  azT.addBox(stX, deckY + stH + 0.07, stZ, stW + 0.32, 0.14, stD + 0.32, shadeColor(col.trim, 0.98));
  azI.addBox(stX - stSide * (stW * 0.5 + 0.02), deckY + Math.min(1.0, stH * 0.45), stZ, 0.06, Math.min(1.75, stH - 0.22), 0.88, col.herreria);
  azM.addBox(stX, deckY + stH * 0.62, stZ + stD * 0.5 + 0.02, 0.64, 0.36, 0.05, col.bronze);

  const tinX = -stSide * (bW * 0.5 - 1.55), tinZ = backZ + 2.05;
  const standH = stories === 2 ? 0.38 : clamp(H * 0.045, 0.46, 0.78), tinH = stories === 2 ? 1.10 : 1.24;
  azT.addBox(tinX - 0.48, deckY + standH * 0.5, tinZ, 0.22, standH, 1.05, col.concrete);
  azT.addBox(tinX + 0.48, deckY + standH * 0.5, tinZ, 0.22, standH, 1.05, col.concrete);
  azT.addBox(tinX, deckY + standH + 0.05, tinZ, 1.38, 0.10, 1.38, col.concreteLight);
  const tY0 = deckY + standH + 0.10, tR = 0.56;
  const tankProf = [
    [0, 0], [tR, 0], [tR, tinH * 0.12], [tR * 1.04, tinH * 0.16], [tR * 1.04, tinH * 0.26], [tR, tinH * 0.30],
    [tR, tinH * 0.44], [tR * 1.04, tinH * 0.48], [tR * 1.04, tinH * 0.58], [tR, tinH * 0.62], [tR, tinH * 0.76],
    [tR * 0.90, tinH * 0.88], [tR * 0.45, tinH * 0.96], [0.24, tinH * 0.96], [0.24, tinH * 1.04], [0, tinH * 1.04],
  ];
  azT.addLathe(tinX, tY0, tinZ, tankProf, dLv === 2 ? 22 : 16, col.tinaco);
  azM.addTube([[tinX, tY0 + 0.16, tinZ + tR], [tinX, tY0 + 0.16, tinZ + tR + 0.24], [tinX, deckY + 0.08, tinZ + tR + 0.24]], 0.032, 7, col.copper);
  azM.addTube([[tinX + 0.18, tY0 + tinH * 0.94, tinZ], [tinX + 0.18, tY0 + tinH * 1.12, tinZ], [tinX + 0.30, tY0 + tinH * 1.12, tinZ]], 0.022, 6, col.copper);

  const solX = -stSide * clamp(bW * 0.22, 1.35, 2.8), solZ = Math.min(frontZ - 2.35, bCZ + bD * 0.14);
  const solTY = deckY + 0.92, solLen = 1.65;
  for (const ax of [-0.68, 0.68]) {
    azI.addBox(solX + ax, deckY + 0.46, solZ - 0.50, 0.055, 0.92, 0.055, col.herreria);
    azI.addBox(solX + ax, deckY + 0.16, solZ + 0.88, 0.055, 0.32, 0.055, col.herreria);
    azI.addTube([[solX + ax, deckY + 0.88, solZ - 0.50], [solX + ax, deckY + 0.24, solZ + 0.88]], 0.026, 6, col.herreria);
  }
  azI.addBox(solX, deckY + 0.24, solZ + 0.88, 1.56, 0.05, 0.08, col.herreria);
  addOrientedCyl(azT, solX, solTY, solZ - 0.50, 0.23, solLen, 14, col.solarTank, Math.PI * 0.5, 0);
  addOrientedCyl(azM, solX - solLen * 0.5 - 0.02, solTY, solZ - 0.50, 0.235, 0.06, 14, col.copper, Math.PI * 0.5, 0);
  addOrientedCyl(azM, solX + solLen * 0.5 + 0.02, solTY, solZ - 0.50, 0.235, 0.06, 14, col.copper, Math.PI * 0.5, 0);
  const nTubes = dLv === 2 ? 12 : (dLv === 1 ? 10 : 8);
  const tPitch = Math.atan2(solTY - (deckY + 0.24), 1.38), tLen = Math.hypot(solTY - (deckY + 0.24), 1.38) - 0.10;
  for (let i = 0; i < nTubes; i++) {
    const tx = solX - solLen * 0.43 + (solLen * 0.86 * i) / (nTubes - 1);
    addOrientedCyl(azI, tx, (solTY + deckY + 0.24) * 0.5, solZ + 0.19, 0.036, tLen, dLv === 2 ? 9 : 7, col.solarTube, 0, tPitch);
  }

  const domX = stSide * clamp(bW * 0.18, 1.0, 2.6), domZ = Math.min(frontZ - 2.1, bCZ + 0.8);
  azT.addBox(domX, deckY + 0.16, domZ, 1.56, 0.24, 1.56, col.concreteLight);
  azG.addBox(domX, deckY + 0.30, domZ, 1.32, 0.10, 1.32, shadeColor(col.curtain, 0.96));
  azM.addBox(domX, deckY + 0.34, domZ, 1.44, 0.05, 0.06, col.bronze);
  azM.addBox(domX, deckY + 0.34, domZ, 0.06, 0.05, 1.44, col.bronze);

  const acX = -stSide * 0.6, acZ = backZ + 1.25;
  azI.addBox(acX, deckY + 0.42, acZ, 0.92, 0.72, 0.44, shadeColor(col.concreteLight, 0.90));
  addOrientedCyl(azI, acX - 0.14, deckY + 0.42, acZ + 0.23, 0.23, 0.04, 12, shadeColor(col.herreria, 0.72), 0, 0);
  for (let g = 0; g < 4; g++) azM.addBox(acX + 0.28, deckY + 0.24 + g * 0.12, acZ + 0.23, 0.20, 0.03, 0.025, col.bronze);

  scene.addNode({ name: "banqueta_018m_curb", mesh: gBq.index, isRoot: true });
  scene.addNode({ name: "primary_building_mass", mesh: gMs.index, isRoot: true });
  scene.addNode({ name: "street_facade_windows", mesh: gWn.index, isRoot: true });
  scene.addNode({ name: "entrance_main", mesh: gEn.index, isRoot: true });
  scene.addNode({ name: "azotea_roof_parapet", mesh: gAz.index, isRoot: true });

  const stats = scene.writeGlb(path.join(__dirname, SHARD.glbFile));
  const manifest = {
    id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category,
    version: "1.0.0", license: "MIT", author: "agyr", authorAlias: "agyr",
    glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM, uiAccentHex: SHARD.uiAccentHex,
    parts: SHARD.requiredParts,
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: Number(clearW.toFixed(2)), heightM: Number(clearH.toFixed(2)), position: [0, 0.18, Number(frontZ.toFixed(3))] }],
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
  };
  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  return { stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { stats } = build();
  console.log("Built " + SHARD.id + ": " + stats.triangles + " tris, " + stats.vertices + " verts, " + stats.kb + " KB, nodes=" + stats.nodes + ", minY=" + stats.bboxMin[1]);
}
