#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {
  "id": "B8453",
  "wave": 27,
  "category": "block",
  "title": "Bloque Real Vallarta Calle Sebastian Bach #1953",
  "lat": 20.674968,
  "lon": -103.428405,
  "catedralOffsetM": [
    -8411.3,
    0,
    194
  ],
  "yawDeg": 170.8,
  "streetFrontAzimuthDeg": 170.8,
  "dimensionsM": {
    "widthX": 19.7,
    "heightY": 13.8,
    "depthZ": 20.6
  },
  "uiAccentHex": "#FFB74D",
  "paletteHexes": [
    "#EDE4D7",
    "#D49B63",
    "#524940",
    "#C46E42",
    "#F4ECE0"
  ],
  "architecturalBrief": "Centimeter-exact 4-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 351.1m from spawn). Footprint 19.7x20.6m, height 13.8m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.",
  "requiredParts": [
    "banqueta_018m_curb",
    "primary_building_mass",
    "street_facade_windows",
    "entrance_main",
    "azotea_roof_parapet"
  ],
  "deliveryDir": "deliveries/B8453_real_vallarta_calle_sebastian_bach_1953",
  "glbFile": "B8453_real_vallarta_calle_sebastian_bach_1953.glb"
};

const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h >>> 0; };
const rngOf = (seed) => { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const mix = (a, b, t) => { const k = clamp(t, 0, 1); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, 1]; };
const bx = (mb, x, y, z, sx, sy, sz, c, o) => { if (sx >= 0.012 && sy >= 0.012 && sz >= 0.012) mb.addBox(x, y, z, sx, sy, sz, c, o); };
const cy = (mb, x, y, z, r0, r1, h, n, c, o) => { if (h >= 0.015) mb.addCylinder(x, y, z, Math.max(0.012, r0), Math.max(0.012, r1), h, Math.max(5, n), c, o); };
const safeHex = (h, fb = "#C88A52") => {
  const s = String(h || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(s)) return fb;
  let r = parseInt(s.slice(0, 2), 16), g = parseInt(s.slice(2, 4), 16), b = parseInt(s.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) { r = Math.max(r, 98); g = Math.min(g, 128); b = Math.min(b, 84); }
  const x = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return "#" + x(r) + x(g) + x(b);
};

export function build() {
  const { widthX: W, heightY: H, depthZ: D } = SHARD.dimensionsM;
  const hx = W * 0.5, hz = D * 0.5;
  const sm = SHARD.architecturalBrief.match(/(\d+)-story/i);
  const stories = sm ? clamp(parseInt(sm[1], 10), 2, 6) : clamp(Math.round((H - 0.7) / 3.3), 2, 6);
  const bt = (SHARD.architecturalBrief + " " + SHARD.title).toLowerCase();
  const style = bt.includes("comercial vallarta") ? "comercial" : bt.includes("chapalita") || bt.includes("lazaro cardenas") ? "urbano" : bt.includes("patria") || bt.includes("arbolada") ? "arbolada" : bt.includes("contemporaneo") ? "contemp" : "modernista";
  const numStr = (SHARD.title.match(/#(\d+)/) || [0, "100"])[1];

  const seed = fnv(SHARD.id + "|" + SHARD.title + "|" + SHARD.paletteHexes.join(","));
  const rng = rngOf(seed);
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const balcMode = pick(style === "contemp" ? ["strip", "alt", "paired"] : style === "modernista" ? ["loggia", "alt", "step"] : ["paired", "strip", "loggia"]);
  const awMode = pick(style === "comercial" ? ["marquee", "slab"] : style === "arbolada" ? ["pergola", "slab"] : ["slab", "herreria", "pergola", "marquee"]);
  const celSide = pick(["left", "right", "both", "none"]);
  const tinBeige = rng() > 0.52;
  const parVar = pick(["step", "flat", "piers"]);
  const solLeft = rng() > 0.5;
  const hasRoofPerg = rng() > 0.38;

  // Dimensions anchored to Y = 0.0000 m, ratios strictly <= 1.19x
  const curbH = 0.18, swD = clamp(Math.min(1.52, D * 0.13), 1.25, 1.52), wallT = 0.34;
  const parH = stories <= 2 ? 0.68 : 0.78, roofY = H - parH;
  const gfH = stories === 2 ? 3.55 : stories === 3 ? 3.62 : 3.68, gfTop = curbH + gfH;
  const upFloors = Math.max(1, stories - 1), upFH = (roofY - gfTop) / upFloors;
  const doorW = Number(clamp(W * 0.30, 2.58, 3.50).toFixed(3)), doorHW = doorW * 0.5;
  const thrH = 0.025, doorClearH = Number(clamp(gfH - 0.28, 3.24, 3.36).toFixed(3)), doorTop = curbH + doorClearH;
  const lobD = clamp(Math.min(3.5, D * 0.27), 2.55, 3.5), lobHW = Math.min(hx - 0.65, doorHW + 0.36);

  // Adaptive detail density targeting ~[7600, 10200] tris across 2F..6F
  const nBays = clamp(Math.round(W / (style === "comercial" ? 4.3 : 4.7)), 2, stories >= 5 ? 3 : 4);
  const nSide = stories >= 5 ? 2 : clamp(Math.round(D / 6.2), 2, 3);
  const nRear = stories >= 5 ? 2 : clamp(Math.round(W / 6.0), 2, 3);
  const sRows = stories <= 2 ? 1 : 2;
  const rRows = stories <= 2 ? 1 : 2;
  const solTubes = stories <= 2 ? 14 : stories <= 4 ? 12 : 10;
  const pCols = clamp(Math.round(W / (stories <= 2 ? 1.15 : stories <= 4 ? 1.55 : 2.05)), 5, 10);
  const pRows = stories <= 2 ? 3 : 2;
  const denSp = stories <= 2 ? 0.50 : stories <= 4 ? 0.72 : 1.05;
  const pickSp = stories <= 2 ? 0.24 : stories <= 4 ? 0.30 : 0.42;
  const celRows = stories <= 2 ? 8 : stories <= 4 ? 5 : 4;
  const celCols = stories <= 2 ? 4 : 3;
  const latheSegs = stories <= 2 ? 18 : 14;
  const cylSegs = stories <= 2 ? 10 : 7;
  const folLat = 4, folLon = 6;
  const curbPlanters = W >= 11.2 ? 2 : (W >= 8.4 && stories <= 3 ? 2 : 0);
  const bollards = curbPlanters === 2 ? 2 : 4;
  const loadScale = clamp(1.0 - (stories - 2) * 0.14 - (W - 9) * 0.015, 0.35, 1.15);

  // Warm Zero-Blue OLED palette
  const P = SHARD.paletteHexes;
  const stuccoC = hexToLinear(safeHex(P[0], "#EDE4D7")), accC = hexToLinear(safeHex(P[1], "#C98548"));
  const darkC = hexToLinear(safeHex(P[2], "#524940")), terraC = hexToLinear(safeHex(P[3], "#B46B3C"));
  const cantC = hexToLinear(safeHex(P[4], "#F4ECE0")), uiC = hexToLinear(safeHex(SHARD.uiAccentHex, "#C87A3B"));
  const concC = hexToLinear("#B5AA9A"), curbC = hexToLinear("#9A8E7E"), ironC = hexToLinear("#27211C");
  const woodC = hexToLinear("#6E4427"), glassC = hexToLinear("#3B3127"), litC = hexToLinear("#C99658");
  const glowC = hexToLinear("#FFAC4D"), tinC = hexToLinear(tinBeige ? "#C7B8A0" : "#2E2925");
  const pewC = hexToLinear("#968B7D"), tubeC = hexToLinear("#2A231E");
  const folC = hexToLinear("#3E5D33"), folWC = hexToLinear("#51703B");
  const bougC = hexToLinear(pick(["#A8443A", "#B9523C", "#C26538"]));
  const tactC = hexToLinear("#C88E38"), azRedC = mix(terraC, hexToLinear("#8F3B24"), 0.52);

  const sc = new GltfSceneBuilder(SHARD.id + "_Scene");
  const mSt = sc.addMaterial("Stucco_Main", { roughnessFactor: 0.90, metallicFactor: 0.0 });
  const mAc = sc.addMaterial("Stucco_Accent", { roughnessFactor: 0.86, metallicFactor: 0.0 });
  const mCa = sc.addMaterial("Cantera_Trim", { roughnessFactor: 0.82, metallicFactor: 0.02 });
  const mTe = sc.addMaterial("Terracotta_Azotea", { roughnessFactor: 0.84, metallicFactor: 0.0 });
  const mCo = sc.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.0 });
  const mDk = sc.addMaterial("Dark_Stone_Zoclo", { roughnessFactor: 0.84, metallicFactor: 0.04 });
  const mIr = sc.addMaterial("Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mWd = sc.addMaterial("Wood_Cedar", { roughnessFactor: 0.62, metallicFactor: 0.02 });
  const mGl = sc.addMaterial("Bronze_Glass", { roughnessFactor: 0.14, metallicFactor: 0.28 });
  const mGw = sc.addMaterial("Warm_Glow", { roughnessFactor: 0.28, metallicFactor: 0.0, emissiveFactor: [0.58, 0.34, 0.10] });
  const mTi = sc.addMaterial("Tinaco_Tank", { roughnessFactor: 0.48, metallicFactor: 0.08 });
  const mFl = sc.addMaterial("Foliage_GDL", { roughnessFactor: 0.78, metallicFactor: 0.0 });
  const mPw = sc.addMaterial("Brushed_Pewter", { roughnessFactor: 0.34, metallicFactor: 0.72 });

  const makePart = (name) => {
    const g = sc.createMeshGroup(name), pm = new Map();
    return { index: g.index, get: (m) => { if (!pm.has(m)) pm.set(m, g.addPrimitive(m, name + "_m" + m)); return pm.get(m); } };
  };

  const addPlant = (mbF, mbT, x, y0, z, s, pSeed, bloom) => {
    const pr = rngOf(pSeed), potH = 0.26 * s;
    cy(mbT, x, y0, z, 0.17 * s, 0.24 * s, potH, 7, shadeColor(terraC, 0.94));
    const ry = y0 + potH, lobes = loadScale > 0.75 ? 4 : 3;
    for (let i = 0; i < lobes; i++) {
      const a = (Math.PI * 2 * i) / lobes + pr() * 0.4, rr = (0.10 + pr() * 0.07) * s, rad = (0.13 + pr() * 0.05) * s;
      mbF.addSphere(x + Math.cos(a) * rr, ry + (0.17 + pr() * 0.15) * s, z + Math.sin(a) * rr, rad * 1.15, rad * 0.92, rad, folLat, folLon, shadeColor(i % 2 ? folWC : folC, 0.90 + pr() * 0.18));
    }
    mbF.addSphere(x, ry + 0.28 * s, z, 0.15 * s, 0.14 * s, 0.15 * s, folLat, folLon, shadeColor(folWC, 1.04));
    if (bloom) for (let b = 0; b < 2; b++) {
      const ba = pr() * Math.PI * 2;
      mbF.addSphere(x + Math.cos(ba) * 0.15 * s, ry + (0.26 + pr() * 0.10) * s, z + Math.sin(ba) * 0.15 * s, 0.07 * s, 0.06 * s, 0.07 * s, 4, 5, bougC);
    }
  };

  const addWin = (pt, wx, wy, wz, w, h, f, o = {}) => {
    const dirX = f === "+X" ? 1 : f === "-X" ? -1 : 0, dirZ = f === "+Z" ? 1 : f === "-Z" ? -1 : 0, isX = dirX !== 0;
    const pl = (u, v, out, su, sv, sout, mb, c, oo) => bx(mb, isX ? wx + dirX * out : wx + u, wy + v, isX ? wz + u : wz + dirZ * out, isX ? sout : su, sv, isX ? su : sout, c, oo);
    const isLit = o.lit ?? rng() > 0.44, mbC = pt.get(mCa), mbI = pt.get(mIr), mbG = pt.get(mGl);
    pl(0, -0.055, 0.08, w + 0.18, 0.11, 0.26, mbC, shadeColor(cantC, 0.98), { skipBottom: true });
    if (o.hood !== false) pl(0, h + 0.06, 0.07, w + 0.16, 0.12, 0.22, pt.get(mAc), shadeColor(accC, 0.96), { skipBottom: true });
    pl(-w * 0.5 - 0.036, h * 0.5, -0.02, 0.072, h, 0.24, mbC, shadeColor(cantC, 0.88), { skipBottom: true });
    pl(w * 0.5 + 0.036, h * 0.5, -0.02, 0.072, h, 0.24, mbC, shadeColor(cantC, 0.88), { skipBottom: true });
    pl(0, h * 0.5, -0.09, w - 0.02, h - 0.02, 0.04, mbG, isLit ? shadeColor(glassC, 1.15) : glassC, { skipBottom: true });
    if (isLit) pl(w * 0.10, h * 0.44, -0.125, w * 0.54, h * 0.60, 0.024, pt.get(mGw), shadeColor(litC, 0.72 + rng() * 0.22), { skipBottom: true });
    if (o.mullion !== false) {
      pl(0, h * 0.5, -0.05, 0.055, h - 0.06, 0.05, mbI, ironC, { skipBottom: true });
      pl(0, h * 0.68, -0.05, w - 0.04, 0.05, 0.05, mbI, ironC, { skipBottom: true });
    }
    if (o.shutters && w >= 1.15) {
      const shW = 0.22, mbW = pt.get(mWd);
      pl(-w * 0.5 - shW * 0.55, h * 0.5, 0.05, shW, h - 0.04, 0.045, mbW, woodC);
      pl(w * 0.5 + shW * 0.55, h * 0.5, 0.05, shW, h - 0.04, 0.045, mbW, woodC);
    }
  };

  // 1. BANQUETA_018M_CURB
  const pCurb = makePart("banqueta_018m_curb");
  {
    const mC = pCurb.get(mCo), mA = pCurb.get(mAc), mI = pCurb.get(mIr), mS = pCurb.get(mDk), mT = pCurb.get(mTe), mF = pCurb.get(mFl);
    const swW = W + 0.30, swF = hz + swD;
    bx(mC, 0, curbH * 0.44, hz + swD * 0.5, swW, curbH * 0.88, swD, shadeColor(concC, 0.94));
    bx(mS, 0, curbH * 0.5, 0, W + 0.24, curbH, D + 0.24, shadeColor(curbC, 0.78));
    bx(mC, 0, 0.07, swF + 0.055, swW + 0.04, 0.14, 0.11, shadeColor(curbC, 0.90));
    bx(mC, 0, 0.155, swF + 0.025, swW + 0.04, 0.05, 0.09, shadeColor(curbC, 1.02));
    bx(mC, -swW * 0.5 - 0.04, 0.08, hz + swD * 0.5, 0.08, 0.16, swD, shadeColor(curbC, 0.88));
    bx(mC, swW * 0.5 + 0.04, 0.08, hz + swD * 0.5, 0.08, 0.16, swD, shadeColor(curbC, 0.88));

    const cW = (swW - 0.16) / pCols, cD = (swD - 0.12) / pRows;
    for (let r = 0; r < pRows; r++) for (let c = 0; c < pCols; c++) {
      bx(mC, -swW * 0.5 + 0.08 + (c + 0.5) * cW, curbH - 0.015, hz + 0.04 + (r + 0.5) * cD, cW - 0.035, 0.03, cD - 0.035, shadeColor(concC, 0.94 + ((r * 7 + c * 13 + seed) % 9) * 0.014), { skipBottom: true });
    }
    // Tactile warning strip aligned to doorway
    const tN = clamp(Math.round(doorW / 0.28), 8, 12), tSt = (doorW + 0.30) / tN, tZ = swF - 0.22;
    bx(mA, 0, curbH + 0.006, tZ, doorW + 0.42, 0.014, 0.26, shadeColor(tactC, 0.92), { skipBottom: true });
    for (let i = 0; i < tN; i++) bx(mA, -(doorW + 0.30) * 0.5 + (i + 0.5) * tSt, curbH + 0.016, tZ, 0.10, 0.016, 0.10, shadeColor(tactC, 1.05), { skipBottom: true });

    // Storm drain grate
    const dX = -Math.min(hx - 0.65, doorHW + 1.45), gBars = stories <= 2 ? 9 : 6;
    bx(mI, dX, 0.09, swF + 0.01, 0.90, 0.04, 0.28, shadeColor(ironC, 0.85));
    for (let g = 0; g < gBars; g++) bx(mI, dX - 0.36 + (g * 0.72) / Math.max(1, gBars - 1), curbH - 0.005, swF - 0.06, 0.035, 0.025, 0.22, ironC, { skipBottom: true });

    // Flanking bollards (strictly clear of walk path!)
    const bXs = [-(doorHW + 0.62), doorHW + 0.62];
    if (bollards >= 4 && hx - doorHW > 1.8) bXs.push(-(hx - 0.35), hx - 0.35);
    for (const qx of bXs) {
      const bz = swF - 0.28;
      cy(mI, qx, curbH, bz, 0.09, 0.075, 0.14, 8, shadeColor(darkC, 0.9));
      cy(mI, qx, curbH + 0.14, bz, 0.06, 0.056, 0.56, 8, ironC);
      cy(mA, qx, curbH + 0.62, bz, 0.064, 0.064, 0.06, 8, uiC);
      mI.addSphere(qx, curbH + 0.71, bz, 0.066, 0.05, 0.066, 4, 6, shadeColor(ironC, 1.15));
    }
    if (curbPlanters === 2) for (const sgn of [-1, 1]) {
      const px = sgn * Math.min(hx - 0.72, doorHW + 1.85);
      if (Math.abs(px) < doorHW + 0.85) continue;
      const pz = hz + swD * 0.56;
      bx(mS, px, curbH + 0.20, pz, 0.88, 0.40, 0.64, shadeColor(darkC, 0.95));
      bx(mT, px, curbH + 0.41, pz, 0.94, 0.06, 0.70, shadeColor(cantC, 0.94));
      bx(mS, px, curbH + 0.38, pz, 0.74, 0.06, 0.50, shadeColor(hexToLinear("#3B2B1E"), 0.85));
      addPlant(mF, mT, px, curbH + 0.36, pz, 0.92, seed + (sgn > 0 ? 17 : 31), true);
    }
    const apN = stories <= 2 ? 12 : 6, apS = W / apN;
    for (let i = 0; i < apN; i++) bx(mC, -hx + (i + 0.5) * apS, 0.09, -hz - 0.06, apS - 0.04, 0.18, 0.14, shadeColor(curbC, 0.88 + (i % 2) * 0.04));
  }

  // 2. PRIMARY_BUILDING_MASS (hollow ground floor so entrance_main is unobstructed!)
  const pMass = makePart("primary_building_mass");
  {
    const mS = pMass.get(mSt), mA = pMass.get(mAc), mC = pMass.get(mCa), mD = pMass.get(mDk), mT = pMass.get(mTe);
    const sFW = Math.max(0.25, hx - doorHW), lintelH = Math.max(0.16, gfTop - doorTop);
    bx(mS, -hx + sFW * 0.5, curbH + gfH * 0.5, hz - wallT * 0.5, sFW, gfH, wallT, stuccoC);
    bx(mS, hx - sFW * 0.5, curbH + gfH * 0.5, hz - wallT * 0.5, sFW, gfH, wallT, stuccoC);
    bx(mS, 0, doorTop + lintelH * 0.5, hz - wallT * 0.5, doorW + 0.04, lintelH, wallT, shadeColor(stuccoC, 0.98));
    bx(mS, -hx + wallT * 0.5, curbH + gfH * 0.5, 0, wallT, gfH, D, shadeColor(stuccoC, 0.95));
    bx(mS, hx - wallT * 0.5, curbH + gfH * 0.5, 0, wallT, gfH, D, shadeColor(stuccoC, 0.95));
    bx(mS, 0, curbH + gfH * 0.5, -hz + wallT * 0.5, W, gfH, wallT, shadeColor(stuccoC, 0.92));
    const backD = Math.max(1.2, D - lobD - 0.15);
    bx(mD, 0, curbH + gfH * 0.5, -hz + backD * 0.5, W - wallT * 2, gfH - 0.04, backD, shadeColor(darkC, 0.72));
    const upH = roofY - gfTop;
    bx(mS, 0, gfTop + upH * 0.5, 0, W, upH, D, stuccoC);

    // Rusticated zoclo stone plinth (skipping doorway!)
    const zH = 0.88, zN = clamp(Math.round(sFW / 0.95), 3, 6), zbW = sFW / zN;
    for (const sgn of [-1, 1]) for (let i = 0; i < zN; i++) {
      const qx = (sgn < 0 ? -hx : doorHW) + (i + 0.5) * zbW;
      bx(mD, qx, curbH + zH * 0.5, hz + 0.035, zbW - 0.025, zH, 0.075, shadeColor(darkC, 0.90 + ((i + (sgn > 0 ? 3 : 0)) % 3) * 0.06));
      bx(mC, qx, curbH + zH + 0.04, hz + 0.05, zbW - 0.01, 0.08, 0.10, shadeColor(cantC, 0.95), { skipBottom: true });
    }
    const szN = clamp(Math.round(D / 2.2), 4, 8), szS = D / szN;
    for (const sx of [-1, 1]) for (let i = 0; i < szN; i++) bx(mD, sx * (hx + 0.03), curbH + zH * 0.5, -hz + (i + 0.5) * szS, 0.065, zH, szS - 0.03, shadeColor(darkC, 0.86 + (i % 2) * 0.06));
    bx(mD, 0, curbH + zH * 0.5, -hz - 0.03, W, zH, 0.065, shadeColor(darkC, 0.84));

    // Story molding stringcourses
    for (let fl = 1; fl <= upFloors; fl++) {
      const fy = gfTop + (fl - 1) * upFH, main = fl === 1;
      bx(mC, 0, fy, hz + 0.08, W + 0.22, main ? 0.24 : 0.16, 0.22, shadeColor(cantC, main ? 1.0 : 0.95));
      bx(mA, 0, fy - (main ? 0.14 : 0.10), hz + 0.055, W + 0.16, 0.08, 0.14, shadeColor(accC, 0.94));
      bx(mC, -hx - 0.06, fy, 0, 0.14, 0.15, D + 0.14, shadeColor(cantC, 0.90));
      bx(mC, hx + 0.06, fy, 0, 0.14, 0.15, D + 0.14, shadeColor(cantC, 0.90));
      bx(mC, 0, fy, -hz - 0.06, W + 0.14, 0.15, 0.14, shadeColor(cantC, 0.88));
    }

    // Corners, vertical fins & quoins
    const pilH = roofY - curbH;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) bx(mC, sx * (hx - 0.15 + 0.06), curbH + pilH * 0.5, sz * (hz - 0.15 + 0.06), 0.42, pilH, 0.42, shadeColor(sz > 0 ? cantC : darkC, 0.96));
      if (style === "modernista" || style === "contemp") {
        bx(mA, sx * (hx - 0.22), gfTop + upH * 0.43 + 0.15, hz + 0.18, 0.18, upH * 0.86, 0.32, sx > 0 ? terraC : accC);
      } else {
        bx(mC, sx * (doorHW + sFW * 0.5), gfTop + upH * 0.5, hz + 0.055, 0.28, upH, 0.12, shadeColor(cantC, 0.94));
      }
    }
    const qStep = stories <= 2 ? 0.52 : stories <= 4 ? 0.78 : 1.15;
    for (const sx of [-1, 1]) for (let qy = curbH + 0.28, qi = 0; qy < roofY - 0.28; qy += qStep, qi++) {
      const qw = qi % 2 === 0 ? 0.52 : 0.36;
      bx(mT, sx * (hx + 0.02 - qw * 0.2), qy, hz + 0.09, qw, 0.20, 0.10, shadeColor(cantC, qi % 2 ? 0.92 : 1.01), { skipBottom: true });
    }
    mC.addCorniceProfile(0, roofY - 0.32, 0, W, 0.34, null, shadeColor(cantC, 1.02), { wrapRect: [W + 0.04, D + 0.04], height: 0.34 });
    const nDen = clamp(Math.round(W / denSp), 9, 26), dSt = W / nDen;
    for (let i = 0; i < nDen; i++) {
      const dx = -hx + (i + 0.5) * dSt;
      bx(mA, dx, roofY - 0.38, hz + 0.14, dSt * 0.52, 0.15, 0.16, shadeColor(accC, 0.94), { skipBottom: true });
      if (stories <= 2) bx(mC, dx, roofY - 0.38, -hz - 0.11, dSt * 0.50, 0.14, 0.11, shadeColor(cantC, 0.88), { skipBottom: true });
    }
    bx(mT, 0, roofY - 0.56, hz + 0.05, W + 0.08, 0.14, 0.10, style === "arbolada" ? uiC : terraC);
  }

  // 3. STREET_FACADE_WINDOWS (recessed windows, balconies, herreria, celosia)
  const pWin = makePart("street_facade_windows");
  {
    const mC = pWin.get(mCa), mA = pWin.get(mAc), mI = pWin.get(mIr), mW = pWin.get(mWd), mT = pWin.get(mTe), mF = pWin.get(mFl), mP = pWin.get(mPw);
    const sideSp = hx - doorHW;
    if (sideSp >= 1.75) {
      const gw = clamp(sideSp * 0.58, 1.10, style === "comercial" ? 2.50 : 2.10), gh = style === "comercial" ? 2.12 : 1.75;
      const gy = style === "comercial" ? curbH + 0.96 : curbH + 1.18;
      for (const sgn of [-1, 1]) {
        const wx = sgn * (doorHW + sideSp * 0.5);
        addWin(pWin, wx, gy, hz, gw, gh, "+Z", { lit: true, hood: true });
        const nB = clamp(Math.round(gw / 0.32), 4, 8);
        for (let b = 0; b < nB; b++) cy(mI, wx - gw * 0.5 + ((b + 0.5) * gw) / nB, gy + 0.02, hz + 0.08, 0.014, 0.014, gh - 0.04, 5, ironC);
        bx(mI, wx, gy + gh * 0.36, hz + 0.085, gw + 0.04, 0.026, 0.03, ironC);
        bx(mI, wx, gy + gh * 0.72, hz + 0.085, gw + 0.04, 0.026, 0.03, ironC);
      }
    }
    const useW = W - 1.3, bSt = useW / nBays, winW = clamp(bSt * 0.54, 1.25, 2.25), winH = clamp(upFH * 0.62, 1.55, 2.08);
    let plantedCount = 0, maxBalcPlants = stories <= 2 ? 4 : 3;

    for (let fl = 0; fl < upFloors; fl++) {
      const fy = gfTop + fl * upFH, wy = fy + 0.42;
      const strip = balcMode === "strip" && (fl === 0 || (stories >= 4 && fl === 2));
      if (strip) {
        const bw = W - 0.92, bd = 0.66;
        bx(mC, 0, fy + 0.10, hz + bd * 0.5, bw, 0.20, bd, shadeColor(cantC, 0.97));
        bx(mA, 0, fy + 0.02, hz + bd * 0.5 + 0.02, bw + 0.06, 0.06, bd + 0.04, shadeColor(accC, 0.88));
        bx(mI, 0, fy + 1.12, hz + bd - 0.05, bw - 0.04, 0.055, 0.065, ironC);
        bx(mI, 0, fy + 0.28, hz + bd - 0.05, bw - 0.04, 0.04, 0.045, ironC);
        const nP = clamp(Math.round(bw / pickSp), 12, 26);
        for (let p = 0; p < nP; p++) bx(mI, -bw * 0.5 + 0.10 + (p * (bw - 0.20)) / Math.max(1, nP - 1), fy + 0.69, hz + bd - 0.05, 0.028, 0.82, 0.028, ironC, { skipBottom: true });
        for (const sgn of [-1, 1]) bx(mI, sgn * (bw * 0.5 - 0.04), fy + 1.12, hz + bd * 0.5, 0.055, 0.055, bd, ironC);
        if (plantedCount < maxBalcPlants) {
          for (const sgn of [-1, 1]) {
            const px = sgn * (bw * 0.34);
            bx(mT, px, fy + 0.34, hz + bd - 0.22, 0.78, 0.26, 0.26, terraC);
            addPlant(mF, mT, px, fy + 0.44, hz + bd - 0.22, 0.62, seed + fl * 97 + (sgn > 0 ? 11 : 23), true);
            plantedCount++;
          }
        }
      }
      for (let b = 0; b < nBays; b++) {
        const bxPos = -useW * 0.5 + (b + 0.5) * bSt;
        const indB = !strip && ((balcMode === "alt" && (b + fl) % 2 === 0) || (balcMode === "paired" && (b === 0 || b === nBays - 1)) || (balcMode === "loggia" && fl % 2 === 0) || (balcMode === "step" && b === (fl % nBays)));
        addWin(pWin, bxPos, wy, hz, winW, winH, "+Z", { shutters: style === "modernista" && !indB && (b + fl) % 2 === 1, hood: true });
        if (indB) {
          const bw = winW + 0.52, bd = 0.58;
          bx(mC, bxPos, fy + 0.12, hz + bd * 0.5, bw, 0.18, bd, shadeColor(cantC, 0.98));
          bx(mI, bxPos, fy + 1.06, hz + bd - 0.05, bw - 0.04, 0.05, 0.06, ironC);
          bx(mI, bxPos, fy + 0.26, hz + bd - 0.05, bw - 0.04, 0.035, 0.04, ironC);
          const nP = clamp(Math.round(bw / pickSp), 5, 10);
          for (let p = 0; p < nP; p++) bx(mI, bxPos - bw * 0.5 + 0.08 + (p * (bw - 0.16)) / Math.max(1, nP - 1), fy + 0.66, hz + bd - 0.05, 0.026, 0.78, 0.026, ironC, { skipBottom: true });
          for (const sgn of [-1, 1]) bx(mI, bxPos + sgn * (bw * 0.5 - 0.04), fy + 1.06, hz + bd * 0.5, 0.05, 0.05, bd, ironC);
          if (plantedCount < maxBalcPlants && (fl === 0 || style === "arbolada") && b % 2 === 0) {
            bx(mT, bxPos, fy + 0.30, hz + bd - 0.20, Math.min(0.82, bw * 0.46), 0.22, 0.22, terraC);
            addPlant(mF, mT, bxPos, fy + 0.38, hz + bd - 0.20, 0.52, seed + fl * 31 + b * 71, fl % 2 === 0);
            plantedCount++;
          }
        }
      }
    }

    if (celSide !== "none") {
      const sides = celSide === "both" ? [-1, 1] : celSide === "left" ? [-1] : [1];
      const scH = Math.min(upFH * Math.min(2, upFloors) - 0.35, 5.0), scW = clamp(W * 0.12, 0.85, 1.32), sy0 = gfTop + 0.22;
      for (const sgn of sides) {
        const sx = sgn * (hx - scW * 0.5 - 0.30);
        bx(mA, sx, sy0 + 0.04, hz + 0.26, scW, 0.08, 0.16, shadeColor(accC, 0.90));
        bx(mA, sx, sy0 + scH - 0.04, hz + 0.26, scW, 0.08, 0.16, shadeColor(accC, 0.90));
        bx(mW, sx - scW * 0.5, sy0 + scH * 0.5, hz + 0.26, 0.08, scH, 0.18, woodC);
        bx(mW, sx + scW * 0.5, sy0 + scH * 0.5, hz + 0.26, 0.08, scH, 0.18, woodC);
        const cW = scW / celCols, cH = scH / celRows;
        for (let r = 0; r < celRows; r++) for (let c = 0; c < celCols; c++) {
          bx(mW, sx - scW * 0.5 + (c + 0.5) * cW, sy0 + (r + 0.5) * cH, hz + 0.25, cW - 0.07, cH * 0.28, 0.10, shadeColor(woodC, 0.92 + ((r + c) % 2) * 0.10), { skipBottom: true });
        }
      }
    }

    for (let r = 0; r < sRows; r++) {
      const fi = Math.min(upFloors - 1, Math.round((r * upFloors) / sRows)), wy = gfTop + fi * upFH + 0.65;
      for (let c = 0; c < nSide; c++) {
        const wz = -D * 0.34 + (c * D * 0.68) / Math.max(1, nSide - 1);
        addWin(pWin, -hx, wy, wz, 1.32, 1.40, "-X", { mullion: r === 0, lit: (r + c) % 2 === 0 });
        addWin(pWin, hx, wy, wz, 1.32, 1.40, "+X", { mullion: r === 0, lit: (r + c + 1) % 2 === 0 });
      }
    }
    for (let r = 0; r < rRows; r++) {
      const fi = Math.min(upFloors - 1, r), wy = gfTop + fi * upFH + 0.62;
      for (let b = 0; b < nRear; b++) addWin(pWin, -W * 0.32 + (b * W * 0.64) / Math.max(1, nRear - 1), wy, -hz, 1.45, 1.42, "-Z", { mullion: true, lit: b % 2 === 0 });
    }
    // Side mini-split AC condenser unit
    const acY = gfTop + 1.05, acZ = -hz + 2.2;
    bx(mP, hx + 0.20, acY, acZ, 0.34, 0.56, 0.78, shadeColor(pewC, 0.94));
    mI.addTube([[hx + 0.36, acY, acZ - 0.12], [hx + 0.40, acY, acZ - 0.12]], 0.18, 10, shadeColor(ironC, 0.90));
    bx(mI, hx + 0.08, acY - 0.30, acZ - 0.26, 0.34, 0.06, 0.06, ironC);
    bx(mI, hx + 0.08, acY - 0.30, acZ + 0.26, 0.34, 0.06, 0.06, ironC);
  }

  // 4. ENTRANCE_MAIN (open walkable doorway + deeply recessed warm lobby)
  const pEntry = makePart("entrance_main");
  {
    const mC = pEntry.get(mCa), mW = pEntry.get(mWd), mI = pEntry.get(mIr), mG = pEntry.get(mGl), mL = pEntry.get(mGw);
    const mS = pEntry.get(mDk), mT = pEntry.get(mTe), mA = pEntry.get(mAc), mF = pEntry.get(mFl), mP = pEntry.get(mPw);
    bx(mS, 0, curbH + thrH * 0.5, hz - 0.12, doorW + 0.36, thrH, 0.54, shadeColor(darkC, 0.92));

    const lTX = stories <= 2 ? 4 : 3, lTZ = 3, ltW = (lobHW * 2) / lTX, ltD = lobD / lTZ;
    for (let rz = 0; rz < lTZ; rz++) for (let cx = 0; cx < lTX; cx++) {
      bx(mC, -lobHW + (cx + 0.5) * ltW, curbH + 0.015, hz - (rz + 0.5) * ltD, ltW - 0.02, 0.03, ltD - 0.02, (rz + cx) % 2 ? shadeColor(darkC, 0.96) : shadeColor(cantC, 0.92), { skipBottom: true });
    }
    const lCeilY = doorTop + 0.06, lH = lCeilY - curbH;
    for (const sgn of [-1, 1]) {
      bx(mC, sgn * (lobHW + 0.08), curbH + lH * 0.5, hz - lobD * 0.5, 0.16, lH, lobD, shadeColor(cantC, 0.88));
      bx(mW, sgn * (lobHW - 0.02), curbH + 0.45, hz - lobD * 0.5, 0.04, 0.86, lobD - 0.16, shadeColor(woodC, 0.95));
      bx(mS, sgn * (lobHW - 0.01), curbH + 0.08, hz - lobD * 0.5, 0.05, 0.14, lobD - 0.12, shadeColor(darkC, 0.85));
    }
    bx(mA, 0, curbH + lH * 0.5, hz - lobD - 0.08, lobHW * 2 + 0.30, lH, 0.16, shadeColor(accC, 0.78));
    const nSl = stories <= 2 ? 10 : 7, slW = (doorW * 0.68) / nSl;
    for (let s = 0; s < nSl; s++) bx(mW, -doorW * 0.34 + (s + 0.5) * slW, curbH + lH * 0.52, hz - lobD + 0.05, slW * 0.56, lH - 0.55, 0.065, shadeColor(woodC, 0.86 + (s % 2) * 0.10));
    bx(mC, 0, lCeilY + 0.06, hz - lobD * 0.5, lobHW * 2 + 0.32, 0.12, lobD + 0.08, shadeColor(cantC, 0.95));
    for (const lz of [hz - lobD * 0.30, hz - lobD * 0.72]) for (const lx of [-doorHW * 0.46, doorHW * 0.46]) {
      bx(mI, lx, lCeilY - 0.015, lz, 0.26, 0.04, 0.26, ironC);
      bx(mL, lx, lCeilY - 0.03, lz, 0.18, 0.025, 0.18, glowC);
    }
    // Mailbox bank + foyer planter tucked tight to corners
    const mbZ = hz - lobD * 0.54;
    bx(mP, -lobHW + 0.06, curbH + 1.48, mbZ, 0.09, 0.90, 0.84, shadeColor(pewC, 0.95));
    for (let mr = 0; mr < 3; mr++) for (let mc = 0; mc < 2; mc++) bx(mI, -lobHW + 0.11, curbH + 1.24 + mr * 0.25, mbZ - 0.20 + mc * 0.34, 0.025, 0.18, 0.24, shadeColor(ironC, 1.15));
    addPlant(mF, mT, lobHW - 0.32, curbH + 0.03, hz - lobD + 0.34, 0.82, seed + 211, false);
    // Double vestibule doors folded back cleanly against interior lobby side walls
    for (const sgn of [-1, 1]) {
      const leafW = 0.80, leafH = doorClearH - 0.38, dCx = sgn * (lobHW - 0.13), dCz = hz - 0.38 - leafW * 0.5;
      bx(mW, dCx, curbH + thrH + leafH * 0.5, dCz, 0.065, leafH, leafW, woodC);
      bx(mG, dCx - sgn * 0.01, curbH + thrH + leafH * 0.56, dCz, 0.075, leafH * 0.62, leafW * 0.58, shadeColor(glassC, 1.15));
      bx(mP, dCx - sgn * 0.055, curbH + 1.08, dCz - leafW * 0.28, 0.04, 0.42, 0.04, pewC);
    }
    // Carved cantera portal jambs & lintel (strictly outside clear doorway!)
    const jW = 0.34;
    for (const sgn of [-1, 1]) {
      const jx = sgn * (doorHW + jW * 0.5);
      bx(mC, jx, curbH + (doorClearH + 0.22) * 0.5, hz + 0.09, jW, doorClearH + 0.22, 0.30, cantC);
      bx(mS, jx, curbH + 0.30, hz + 0.13, jW + 0.08, 0.60, 0.36, shadeColor(darkC, 0.94));
      bx(mA, jx + sgn * 0.06, curbH + doorClearH * 0.54, hz + 0.24, 0.09, doorClearH - 0.55, 0.06, shadeColor(accC, 0.92));
      bx(mI, sgn * (doorHW + 0.03), curbH + doorClearH * 0.5, hz - 0.08, 0.06, doorClearH, 0.24, ironC);
    }
    bx(mC, 0, doorTop + 0.18, hz + 0.12, doorW + jW * 2 + 0.16, 0.36, 0.36, shadeColor(cantC, 1.02));
    bx(mT, 0, doorTop + 0.20, hz + 0.30, 0.48, 0.42, 0.12, shadeColor(terraC, 0.98));
    bx(mI, 0, doorTop + 0.025, hz - 0.08, doorW, 0.05, 0.18, ironC);
    // Projecting awning / pergola / marquee above doorTop
    const awY = doorTop + 0.34, awW = doorW + 1.35, awD = 1.12;
    if (awMode === "pergola") {
      bx(mI, 0, awY + 0.08, hz + awD * 0.5, awW, 0.10, awD, shadeColor(ironC, 0.95));
      for (let i = 0; i < 8; i++) bx(mW, -awW * 0.5 + 0.14 + (i * (awW - 0.28)) / 7, awY + 0.01, hz + awD * 0.52, 0.10, 0.12, awD + 0.08, woodC);
      for (const sgn of [-1, 1]) mI.addTube([[sgn * (doorHW + 0.35), awY - 0.52, hz + 0.06], [sgn * (doorHW + 0.35), awY, hz + awD * 0.78]], 0.032, 6, ironC);
    } else if (awMode === "herreria") {
      bx(mI, 0, awY + 0.06, hz + awD * 0.5, awW, 0.08, awD, ironC);
      bx(mG, 0, awY + 0.09, hz + awD * 0.5, awW - 0.18, 0.04, awD - 0.16, shadeColor(glassC, 1.1));
      for (let i = 0; i < 5; i++) bx(mI, -awW * 0.5 + 0.14 + (i * (awW - 0.28)) / 4, awY + 0.06, hz + awD * 0.5, 0.045, 0.12, awD + 0.02, ironC);
      for (const sgn of [-1, 1]) mI.addTube([[sgn * (awW * 0.44), awY - 0.62, hz + 0.08], [sgn * (awW * 0.44), awY - 0.18, hz + awD * 0.48], [sgn * (awW * 0.44), awY + 0.02, hz + awD * 0.90]], 0.035, 6, ironC);
    } else if (awMode === "marquee") {
      bx(mS, 0, awY + 0.10, hz + awD * 0.52, awW + 0.30, 0.22, awD + 0.06, shadeColor(darkC, 0.92));
      bx(mA, 0, awY + 0.10, hz + awD + 0.04, awW + 0.34, 0.20, 0.08, uiC);
      bx(mL, 0, awY - 0.015, hz + awD * 0.55, awW - 0.20, 0.03, 0.28, glowC);
    } else {
      bx(mC, 0, awY + 0.09, hz + awD * 0.5, awW, 0.18, awD, cantC);
      bx(mW, 0, awY - 0.01, hz + awD * 0.5, awW - 0.22, 0.04, awD - 0.20, woodC);
      for (const sgn of [-1, 1]) bx(mL, sgn * doorHW * 0.45, awY - 0.032, hz + awD * 0.55, 0.22, 0.025, 0.22, glowC);
    }
    // Flanking warm lanterns & address plaque
    for (const sgn of [-1, 1]) {
      const lx = sgn * (doorHW + 0.48), ly = curbH + 2.25;
      bx(mI, lx, ly, hz + 0.24, 0.14, 0.18, 0.12, ironC);
      bx(mI, lx, ly + 0.14, hz + 0.34, 0.20, 0.05, 0.20, ironC);
      bx(mI, lx, ly - 0.14, hz + 0.34, 0.18, 0.05, 0.18, ironC);
      cy(mL, lx, ly - 0.11, hz + 0.34, 0.068, 0.072, 0.22, 8, glowC);
      mL.addSphere(lx, ly + 0.21, hz + 0.34, 0.042, 0.038, 0.042, 4, 6, shadeColor(glowC, 1.05));
    }
    const plX = doorHW + 0.48;
    bx(mS, plX, curbH + 1.66, hz + 0.12, 0.42, 0.24, 0.05, shadeColor(darkC, 0.85));
    bx(mC, plX, curbH + 1.66, hz + 0.15, 0.36, 0.18, 0.025, cantC);
    for (let i = 0; i < clamp(numStr.length, 2, 4); i++) bx(mI, plX - 0.10 + i * 0.065, curbH + 1.66, hz + 0.168, 0.032, 0.10, 0.015, ironC);
    bx(mS, 0, curbH + 0.008, hz + 0.46, doorW * 0.82, 0.018, 0.62, shadeColor(hexToLinear("#3B3128"), 0.86), { skipBottom: true });
  }

  // 5. AZOTEA_ROOF_PARAPET (waterproof deck, parapet, tinaco, solar heater)
  const pRoof = makePart("azotea_roof_parapet");
  {
    const mT = pRoof.get(mTe), mC = pRoof.get(mCa), mS = pRoof.get(mSt), mD = pRoof.get(mDk), mTin = pRoof.get(mTi);
    const mI = pRoof.get(mIr), mP = pRoof.get(mPw), mG = pRoof.get(mGl), mW = pRoof.get(mWd), mL = pRoof.get(mGw);
    bx(mT, 0, roofY - 0.08, 0, W - 0.36, 0.18, D - 0.36, azRedC);
    for (let i = 0; i < 4; i++) bx(mT, 0, roofY + 0.015, -D * 0.36 + (i * D * 0.72) / 3, W - 0.62, 0.03, 0.14, shadeColor(azRedC, 0.90 + (i % 2) * 0.08), { skipBottom: true });

    const pT = 0.28, pCy = roofY + parH * 0.5;
    bx(mS, 0, pCy, hz - pT * 0.5, W, parH, pT, shadeColor(stuccoC, 0.97));
    bx(mS, 0, pCy, -hz + pT * 0.5, W, parH, pT, shadeColor(stuccoC, 0.92));
    bx(mS, -hx + pT * 0.5, pCy, 0, pT, parH, D - pT * 2, shadeColor(stuccoC, 0.94));
    bx(mS, hx - pT * 0.5, pCy, 0, pT, parH, D - pT * 2, shadeColor(stuccoC, 0.94));
    const copY = H + 0.04, cfN = clamp(Math.round(W / 1.8), 6, 10), cfS = (W + 0.18) / cfN;
    for (let i = 0; i < cfN; i++) {
      const qx = -(W + 0.18) * 0.5 + (i + 0.5) * cfS;
      bx(mC, qx, copY, hz - pT * 0.5, cfS - 0.025, 0.11, pT + 0.12, shadeColor(cantC, 0.96 + (i % 2) * 0.04));
      bx(mC, qx, copY, -hz + pT * 0.5, cfS - 0.025, 0.11, pT + 0.12, shadeColor(cantC, 0.91 + (i % 2) * 0.04));
    }
    const csN = clamp(Math.round(D / 2.2), 5, 9), csS = (D - pT * 2) / csN;
    for (let i = 0; i < csN; i++) {
      const qz = -(D - pT * 2) * 0.5 + (i + 0.5) * csS;
      bx(mC, -hx + pT * 0.5, copY, qz, pT + 0.12, 0.11, csS - 0.025, shadeColor(cantC, 0.93));
      bx(mC, hx - pT * 0.5, copY, qz, pT + 0.12, 0.11, csS - 0.025, shadeColor(cantC, 0.93));
    }
    if (parVar === "step") {
      bx(mS, 0, H + 0.22, hz - pT * 0.5, Math.min(4.2, W * 0.42), 0.36, pT + 0.02, stuccoC);
      bx(mC, 0, H + 0.44, hz - pT * 0.5, Math.min(4.4, W * 0.44), 0.09, pT + 0.14, cantC);
    } else if (parVar === "piers") for (const sx of [-1, 1]) {
      bx(mC, sx * (hx - 0.24), H + 0.24, hz - 0.24, 0.52, 0.38, 0.52, shadeColor(cantC, 0.98));
      bx(mD, sx * (hx - 0.24), H + 0.47, hz - 0.24, 0.60, 0.09, 0.60, darkC);
    }

    // Stair bulkhead (caseta)
    const casH = stories <= 2 ? 1.40 : 2.10, casW = clamp(W * 0.28, 2.2, 3.2), casD = clamp(D * 0.24, 2.4, 3.4);
    const casX = (solLeft ? 1 : -1) * Math.max(0.8, hx - casW * 0.5 - 0.95), casZ = -hz + casD * 0.5 + 1.05;
    bx(mS, casX, roofY + casH * 0.5, casZ, casW, casH, casD, shadeColor(stuccoC, 0.95));
    bx(mC, casX, roofY + casH + 0.08, casZ, casW + 0.24, 0.16, casD + 0.24, shadeColor(cantC, 0.96));
    bx(mT, casX, roofY + casH + 0.18, casZ, casW + 0.08, 0.05, casD + 0.08, azRedC);
    bx(mI, casX, roofY + Math.min(casH * 0.46, 0.95), casZ + casD * 0.5 + 0.03, 0.88, Math.min(casH - 0.28, 1.72), 0.08, ironC);
    bx(mP, casX + 0.30, roofY + 0.85, casZ + casD * 0.5 + 0.08, 0.06, 0.18, 0.05, pewC);
    bx(mL, casX, roofY + casH - 0.22, casZ + casD * 0.5 + 0.09, 0.24, 0.10, 0.08, glowC);

    // Ribbed lathed tinaco water tank on elevated frame
    const tinX = (solLeft ? -1 : 1) * Math.min(hx - 1.35, Math.max(1.25, W * 0.26)), tinZ = -hz + 2.35;
    const stH = stories <= 2 ? 0.56 : 0.86, tR = stories <= 2 ? 0.52 : 0.58, tH = stories <= 2 ? 1.02 : 1.16, stHW = tR * 0.92;
    bx(mD, tinX, roofY + 0.08, tinZ, stHW * 2.2, 0.16, stHW * 2.2, shadeColor(darkC, 0.88));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) bx(mI, tinX + sx * stHW, roofY + 0.16 + (stH - 0.16) * 0.5, tinZ + sz * stHW, 0.065, stH - 0.16, 0.065, ironC);
      mI.addTube([[tinX + sx * stHW, roofY + 0.22, tinZ - stHW], [tinX + sx * stHW, roofY + stH - 0.04, tinZ + stHW]], 0.022, 5, ironC);
    }
    bx(mI, tinX, roofY + stH, tinZ, stHW * 2.18, 0.06, stHW * 2.18, ironC);
    mTin.addLathe(tinX, roofY + stH + 0.03, tinZ, [
      [tR * 0.86, 0], [tR * 0.98, tH * 0.10], [tR * 0.93, tH * 0.28], [tR * 0.99, tH * 0.34],
      [tR * 0.99, tH * 0.56], [tR * 0.93, tH * 0.62], [tR * 0.98, tH * 0.80], [tR * 0.80, tH * 0.90],
      [tR * 0.35, tH * 0.95], [tR * 0.35, tH], [0.02, tH + 0.04],
    ], latheSegs, tinC);
    mP.addTube([[tinX + tR * 0.75, roofY + 0.04, tinZ + 0.12], [tinX + tR * 0.75, roofY + stH + 0.15, tinZ + 0.12], [tinX + tR * 0.94, roofY + stH + 0.15, tinZ + 0.12]], 0.028, 6, pewC);
    mP.addTube([[tinX - tR * 0.68, roofY + 0.04, tinZ - 0.12], [tinX - tR * 0.68, roofY + stH + tH * 0.84, tinZ - 0.12], [tinX - tR * 0.42, roofY + stH + tH * 0.84, tinZ - 0.12]], 0.024, 6, pewC);

    // Solar water heater (horizontal drum + evacuated tubes)
    const solX = (solLeft ? -1 : 1) * Math.min(hx - 1.45, Math.max(1.2, W * 0.22)), solZ = Math.min(hz - 2.15, tinZ + 3.25);
    const solW = Math.min(2.15, W * 0.28), drumY = roofY + (stories <= 2 ? 1.05 : 1.28), drumR = 0.22;
    mP.addTube([[solX - solW * 0.5, drumY, solZ - 0.52], [solX + solW * 0.5, drumY, solZ - 0.52]], drumR, 10, shadeColor(pewC, 1.05));
    mP.addSphere(solX - solW * 0.5, drumY, solZ - 0.52, 0.08, drumR, drumR, 4, 8, shadeColor(pewC, 0.96));
    mP.addSphere(solX + solW * 0.5, drumY, solZ - 0.52, 0.08, drumR, drumR, 4, 8, shadeColor(pewC, 0.96));
    for (const sgn of [-1, 1]) {
      const fx = solX + sgn * solW * 0.40;
      mI.addTube([[fx, roofY + 0.02, solZ - 0.52], [fx, drumY - 0.14, solZ - 0.52]], 0.028, 5, ironC);
      mI.addTube([[fx, roofY + 0.02, solZ + 0.72], [fx, drumY - 0.14, solZ - 0.52]], 0.028, 5, ironC);
    }
    bx(mP, solX, roofY + 0.18, solZ + 0.72, solW * 0.96, 0.08, 0.10, pewC);
    for (let t = 0; t < solTubes; t++) {
      const tx = solX - solW * 0.43 + (t * solW * 0.86) / Math.max(1, solTubes - 1);
      mG.addTube([[tx, roofY + 0.20, solZ + 0.70], [tx, drumY - 0.10, solZ - 0.44]], 0.032, 5, shadeColor(tubeC, 0.95 + (t % 2) * 0.10));
    }

    if (hasRoofPerg && W >= 9.5) {
      const pgW = Math.min(3.4, W * 0.34), pgD = 2.0, pgX = (solLeft ? 1 : -1) * (hx - pgW * 0.5 - 0.65), pgZ = hz - pgD * 0.5 - 0.85, pgH = stories <= 2 ? 1.38 : 1.92;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) bx(mI, pgX + sx * pgW * 0.45, roofY + pgH * 0.5, pgZ + sz * pgD * 0.42, 0.08, pgH, 0.08, ironC);
        bx(mW, pgX + sx * pgW * 0.45, roofY + pgH, pgZ, 0.09, 0.12, pgD, woodC);
      }
      const nSl = stories <= 2 ? 9 : 6;
      for (let i = 0; i < nSl; i++) bx(mW, pgX, roofY + pgH + 0.07, pgZ - pgD * 0.44 + (i * pgD * 0.88) / Math.max(1, nSl - 1), pgW + 0.12, 0.07, 0.09, shadeColor(woodC, 0.92 + (i % 2) * 0.10));
    }
    // Bajante downspout, vent stacks & roof AC condenser
    mP.addTube([[hx - 0.08, roofY + 0.05, -hz + 0.42], [hx + 0.10, roofY + 0.05, -hz + 0.42], [hx + 0.10, curbH + 0.35, -hz + 0.42]], 0.045, cylSegs, shadeColor(pewC, 0.92));
    for (let v = 0; v < 2; v++) {
      const vx = -hx + 0.85 + v * 1.15, vz = -hz + 1.05;
      cy(mP, vx, roofY, vz, 0.055, 0.055, 0.72 + v * 0.18, cylSegs, pewC);
      cy(mI, vx, roofY + 0.72 + v * 0.18, vz, 0.085, 0.055, 0.08, cylSegs, ironC);
    }
    const racX = -solX * 0.3, racZ = Math.min(hz - 1.25, solZ + 1.65);
    bx(mP, racX, roofY + 0.34, racZ, 0.86, 0.62, 0.42, shadeColor(pewC, 0.96));
    bx(mI, racX - 0.12, roofY + 0.34, racZ + 0.22, 0.42, 0.42, 0.03, ironC);
    mI.addTube([[racX - 0.12, roofY + 0.34, racZ + 0.21], [racX - 0.12, roofY + 0.34, racZ + 0.245]], 0.16, 10, shadeColor(ironC, 1.12));
  }

  sc.addNode({ name: "banqueta_018m_curb", mesh: pCurb.index, isRoot: true });
  sc.addNode({ name: "primary_building_mass", mesh: pMass.index, isRoot: true });
  sc.addNode({ name: "street_facade_windows", mesh: pWin.index, isRoot: true });
  sc.addNode({ name: "entrance_main", mesh: pEntry.index, isRoot: true });
  sc.addNode({ name: "azotea_roof_parapet", mesh: pRoof.index, isRoot: true });

  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = sc.writeGlb(glbPath);
  const manifest = {
    id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category,
    version: "1.0.0", license: "MIT", author: "agyr", authorAlias: "agyr",
    glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM, uiAccentHex: SHARD.uiAccentHex,
    parts: [...SHARD.requiredParts],
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: doorW, heightM: doorClearH, position: [0, 0.18, Number(hz.toFixed(4))] }],
    stats: { bytes: stats.bytes, kb: stats.kb, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes, meshes: stats.meshes, materials: stats.materials, bboxMin: stats.bboxMin, bboxMax: stats.bboxMax },
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  return { stats, manifest, glbPath, manifestPath };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const r = build();
  console.log("Built " + SHARD.id + ": " + r.stats.triangles + " tris, " + r.stats.kb + " KB, nodes=" + r.stats.nodes);
}
