#!/usr/bin/env node
/**
 * Parametric Guadalajara Wave-18 architectural block builder: B4928
 * Bloque Plaza Galerias Calle Wolfgang Amadeus Mozart #4928
 * License: MIT
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {
  "id": "B4928",
  "wave": 18,
  "category": "block",
  "title": "Bloque Plaza Galerias Calle Wolfgang Amadeus Mozart #4928",
  "lat": 20.673267,
  "lon": -103.432986,
  "catedralOffsetM": [
    -8887.6,
    0,
    382.3
  ],
  "yawDeg": 103.1,
  "streetFrontAzimuthDeg": 103.1,
  "priority": 1,
  "targetTris": {
    "min": 8027,
    "max": 28000
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 18.9,
    "heightY": 7.6,
    "depthZ": 13.3
  },
  "uiAccentHex": "#2D6A4F",
  "paletteHexes": [
    "#956F6C",
    "#C87D4B",
    "#3B3734"
  ],
  "architecturalBrief": "OSM 2F Calle Wolfgang Amadeus Mozart; 0.16m banqueta, entrance_main +Z, azotea.",
  "requiredParts": [
    "banqueta_curb",
    "building_mass",
    "facade_windows",
    "entrance_main",
    "azotea_roof"
  ],
  "deliveryDir": "deliveries/B4928_plaza_galeri",
  "glbFile": "B4928_plaza_galeri.glb"
};

function fnv1a(str) {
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

function parseHexRgb(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [196, 138, 92];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r, g, b) {
  const toH = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return "#" + toH(r) + toH(g) + toH(b);
}

function sanitizeWarmHex(hex, fallback = "#C87D4B") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    r = clamp(lum * 1.18 + 26, 70, 224);
    g = clamp(lum * 0.92 + 12, 52, 180);
    b = clamp(lum * 0.62, 30, 122);
  }
  return rgbToHex(r, g, b);
}

function mixHex(hexA, hexB, t) {
  const a = parseHexRgb(sanitizeWarmHex(hexA));
  const b = parseHexRgb(sanitizeWarmHex(hexB));
  const k = clamp(t, 0, 1);
  return rgbToHex(
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k
  );
}

function parseFloorCount(brief, heightY) {
  const m = String(brief || "").match(/(\d+)\s*F\b/i);
  if (m) return clamp(parseInt(m[1], 10), 1, 14);
  return clamp(Math.round((heightY - 0.16) / 3.45), 2, 12);
}

function safeBox(mb, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  if (sx < 0.015 || sy < 0.015 || sz < 0.015) return;
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function safeCyl(mb, cx, y0, cz, rb, rt, h, segs, rgba, opts = {}) {
  if (rb < 0.009 || rt < 0.009 || h < 0.02) return;
  mb.addCylinder(cx, y0, cz, rb, rt, h, Math.max(4, Math.round(segs)), rgba, opts);
}

function safeSphere(mb, cx, cy, cz, rx, ry, rz, latSegs, lonSegs, rgba, opts = {}) {
  if (rx < 0.02 || ry < 0.02 || rz < 0.02) return;
  mb.addSphere(cx, cy, cz, rx, ry, rz, Math.max(4, latSegs), Math.max(6, lonSegs), rgba, opts);
}

function countSceneTris(scene) {
  let tris = 0;
  for (const grp of scene.meshGroups) {
    for (const prim of grp.primitives) tris += prim.triangleCount;
  }
  return tris;
}

function pickStyle(seed, floors, widthX) {
  const r = seed % 5;
  if (floors >= 5 && (r === 0 || r === 4)) return "contemporaneo";
  if (floors >= 4 && r === 2) return "artdeco";
  if (widthX < 6.5 && r === 0) return "barragan";
  return ["colonial", "barragan", "artdeco", "contemporaneo", "casona"][r];
}

function buildDesignSpec() {
  const seed = fnv1a(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed);
  const w = Number(SHARD.dimensionsM.widthX);
  const h = Number(SHARD.dimensionsM.heightY);
  const d = Number(SHARD.dimensionsM.depthZ);
  const hw = w * 0.5;
  const hd = d * 0.5;
  const floors = parseFloorCount(SHARD.architecturalBrief, h);
  const yBase = 0.16;
  const bodyH = Math.max(2.4, h - yBase);
  const gfRatio = floors >= 4 ? 1.18 : 1.08;
  const floorH = bodyH / (floors - 1 + gfRatio);
  const gfH = floorH * gfRatio;
  const upperH = floorH;
  const style = pickStyle(seed, floors, w);

  const pal = Array.isArray(SHARD.paletteHexes) ? SHARD.paletteHexes : [];
  const wallHex = sanitizeWarmHex(pal[0], "#C4B49A");
  const accentHexRaw = sanitizeWarmHex(pal[1], "#C87D4B");
  const trimDarkHex = sanitizeWarmHex(pal[2], "#433830");
  const accentUiHex = sanitizeWarmHex(SHARD.uiAccentHex, "#FF6B00");

  const warmWall2 = mixHex(wallHex, accentHexRaw, 0.35 + rng() * 0.28);
  const stoneHex = mixHex(wallHex, "#A89780", 0.55);
  const zocaloHex = mixHex(trimDarkHex, "#6E5D4F", 0.48);
  const woodHex = mixHex("#6F4226", accentHexRaw, 0.22);
  const terraHex = mixHex("#B85935", accentHexRaw, 0.28);
  const ironHex = mixHex(trimDarkHex, "#2F2A27", 0.55);
  const glassHex = mixHex(trimDarkHex, "#5E432C", 0.42);
  const concreteHex = mixHex("#9C9383", wallHex, 0.22);
  const foliageHex = mixHex("#425D34", "#6B5E31", 0.18 + rng() * 0.18);
  const glowHex = mixHex("#E09132", accentUiHex, 0.25);

  // Sidewalk kept safely inside 1.22x bounding ratio even on 4.5m lots
  const sideFront = clamp(d * 0.125, 0.48, 2.15);
  const sideSide = clamp(w * 0.055, 0.18, 0.85);
  const sideRear = clamp(d * 0.032, 0.10, 0.40);

  // Open recessed +Z street-aligned lobby dimensions
  const entW = clamp(w * 0.26, Math.min(1.65, w * 0.54), Math.min(4.8, w * 0.44));
  const maxOffset = Math.max(0, hw - entW * 0.5 - Math.min(0.95, w * 0.16));
  const entX = (w > 11 && rng() < 0.35) ? (rng() < 0.5 ? -1 : 1) * Math.min(maxOffset * 0.45, w * 0.11) : 0;
  const entH = clamp(gfH * 0.80, Math.min(2.2, gfH - 0.35), Math.min(3.55, gfH - 0.28));
  const entD = clamp(d * 0.26, Math.min(1.15, d * 0.34), Math.min(3.8, d * 0.36));

  // Roof cap strictly within 1.18x-1.20x heightY (leaves headroom for pitched roof tiles)
  const parapetH = clamp(h * 0.052, 0.46, 0.88);
  const maxRoofTop = h + Math.min(2.35, h * 0.175);

  // Facade bay grid counts (slightly wider bay spacing on tall 5-7F towers keeps base tris lean)
  const baySpanFront = floors >= 6 ? 4.9 : floors >= 5 ? 4.5 : (style === "contemporaneo" ? 4.2 : 3.6);
  const nFrontBays = clamp(Math.round(w / baySpanFront), 1, floors >= 6 ? 6 : 8);
  const nSideBays = clamp(Math.round(d / (floors >= 6 ? 4.6 : 3.9)), 1, floors >= 6 ? 4 : 5);
  const nBackBays = clamp(Math.round(w / (floors >= 6 ? 5.2 : 4.4)), 1, floors >= 6 ? 5 : 7);

  return {
    seed, rng, w, h, d, hw, hd, floors, yBase, bodyH, gfH, upperH, style,
    accentUiHex, wallHex, warmWall2, accentHexRaw, stoneHex, zocaloHex,
    woodHex, terraHex, ironHex, glassHex, concreteHex, foliageHex, glowHex,
    sideFront, sideSide, sideRear,
    entW, entX, entH, entD,
    parapetH, maxRoofTop,
    nFrontBays, nSideBays, nBackBays,
    goalMin: SHARD.targetTris.min + 520,
    goalIdeal: SHARD.targetTris.min + 1450,
    goalMax: Math.min(SHARD.targetTris.max - 1500, SHARD.targetTris.min + 4150),
    houseNum: (SHARD.id || "000").replace(/^B/, ""),
  };
}

function addWindowAssembly(pWin, pMass, pIron, pWood, cx, cy, cz, ww, wh, depth, faceYaw, spec, opts = {}) {
  const c = Math.cos(faceYaw);
  const s = Math.sin(faceYaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
  const frameT = Math.max(0.06, Math.min(0.14, ww * 0.065));
  const frameD = Math.max(0.11, depth);
  const sillH = 0.09;
  const trimC = opts.trimC || hexToLinear(spec.stoneHex);
  const ironC = hexToLinear(spec.ironHex);
  const woodC = hexToLinear(spec.woodHex);
  const glassC = hexToLinear(spec.glassHex);
  const darkRecessC = shadeColor(glassC, 0.42);
  const bOpts = { yaw: faceYaw, groundY: spec.yBase, aoStrength: 0.34 };

  // Dark backing pane & bronze glazing slightly proud of wall to avoid z-fighting
  const pBack = xf(0, 0, 0.025);
  safeBox(pWin.dark, pBack[0], pBack[1], pBack[2], ww - frameT * 0.4, wh - frameT * 0.4, 0.03, darkRecessC, bOpts);
  const pGlass = xf(0, 0, 0.055);
  safeBox(pWin.glass, pGlass[0], pGlass[1], pGlass[2], ww - frameT * 0.65, wh - frameT * 0.65, 0.025, glassC, bOpts);

  // Outer stone surround jambs, sill, lintel
  const left = xf(-ww * 0.5 + frameT * 0.35, 0, frameD * 0.48);
  const right = xf(ww * 0.5 - frameT * 0.35, 0, frameD * 0.48);
  safeBox(pMass.stone, left[0], left[1], left[2], frameT, wh, frameD, trimC, bOpts);
  safeBox(pMass.stone, right[0], right[1], right[2], frameT, wh, frameD, trimC, bOpts);

  const sill = xf(0, -wh * 0.5 - sillH * 0.35, frameD * 0.65);
  safeBox(pMass.stone, sill[0], sill[1], sill[2], ww + 0.14, sillH, frameD + 0.09, shadeColor(trimC, 1.05), bOpts);

  const lintelH = spec.style === "colonial" || spec.style === "casona" ? 0.16 : 0.12;
  const lintel = xf(0, wh * 0.5 + lintelH * 0.4, frameD * 0.62);
  safeBox(pMass.stone, lintel[0], lintel[1], lintel[2], ww + 0.18, lintelH, frameD + 0.08, shadeColor(trimC, 1.04), bOpts);

  // Central mullion & transom bar
  const mulV = xf(0, 0, 0.082);
  safeBox(pIron, mulV[0], mulV[1], mulV[2], 0.045, wh - frameT, 0.045, ironC, bOpts);
  const mulH = xf(0, wh * 0.18, 0.082);
  safeBox(pIron, mulH[0], mulH[1], mulH[2], ww - frameT, 0.045, 0.045, ironC, bOpts);

  // Optional colonial keystone cap
  if (opts.keystone) {
    const ks = xf(0, wh * 0.5 + lintelH * 0.5, frameD * 0.92);
    safeBox(pMass.stone, ks[0], ks[1], ks[2], 0.16, 0.24, 0.12, shadeColor(trimC, 1.09), bOpts);
  }

  // Optional shutters flanking window
  if (opts.shutters && ww > 0.85) {
    const shW = clamp(ww * 0.26, 0.22, 0.42);
    for (const side of [-1, 1]) {
      const shP = xf(side * (ww * 0.5 + shW * 0.5 + 0.03), 0, 0.085);
      safeBox(pWood, shP[0], shP[1], shP[2], shW, wh - 0.06, 0.045, woodC, bOpts);
    }
  }
}

function addBalcony(pMass, pIron, pWin, cx, yFloor, cz, bw, bd, faceYaw, spec, balusterSlots) {
  const c = Math.cos(faceYaw);
  const s = Math.sin(faceYaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, yFloor + ly, cz - lx * s + lz * c];
  const bOpts = { yaw: faceYaw, groundY: spec.yBase, aoStrength: 0.36 };
  const stoneC = hexToLinear(spec.stoneHex);
  const ironC = hexToLinear(spec.ironHex);
  const slabH = 0.14;
  const railH = 0.92;

  const slab = xf(0, -slabH * 0.5, bd * 0.5);
  safeBox(pMass.stone, slab[0], slab[1], slab[2], bw, slabH, bd, stoneC, bOpts);

  // Corbel brackets under slab
  const nCorb = bw > 2.4 ? 3 : 2;
  for (let i = 0; i < nCorb; i++) {
    const t = nCorb === 1 ? 0 : (i / (nCorb - 1) - 0.5) * (bw - 0.38);
    const cb = xf(t, -slabH - 0.11, bd * 0.36);
    safeBox(pMass.stone, cb[0], cb[1], cb[2], 0.15, 0.22, bd * 0.65, shadeColor(stoneC, 0.90), bOpts);
  }

  // Top & bottom iron rails (front, left, right)
  const fTop = xf(0, railH, bd - 0.06);
  const fBot = xf(0, 0.10, bd - 0.06);
  safeBox(pIron, fTop[0], fTop[1], fTop[2], bw - 0.08, 0.055, 0.055, ironC, bOpts);
  safeBox(pIron, fBot[0], fBot[1], fBot[2], bw - 0.08, 0.04, 0.04, ironC, bOpts);
  for (const side of [-1, 1]) {
    const sTop = xf(side * (bw * 0.5 - 0.05), railH, bd * 0.5);
    const sBot = xf(side * (bw * 0.5 - 0.05), 0.10, bd * 0.5);
    safeBox(pIron, sTop[0], sTop[1], sTop[2], 0.055, 0.055, bd - 0.08, ironC, bOpts);
    safeBox(pIron, sBot[0], sBot[1], sBot[2], 0.04, 0.04, bd - 0.08, ironC, bOpts);
    const corner = xf(side * (bw * 0.5 - 0.05), 0, bd - 0.06);
    safeCyl(pIron, corner[0], corner[1], corner[2], 0.032, 0.032, railH + 0.04, 6, ironC, bOpts);
  }

  // Initial base balusters (more can be added adaptively in Pass A)
  const balSpacing = spec.floors >= 5 ? 0.56 : 0.34;
  const nBars = clamp(Math.floor(bw / balSpacing), 3, spec.floors >= 5 ? 5 : 8);
  for (let i = 1; i < nBars; i++) {
    const lx = -bw * 0.5 + 0.08 + ((bw - 0.16) * i) / nBars;
    const bp = xf(lx, 0.10, bd - 0.06);
    safeCyl(pIron, bp[0], bp[1], bp[2], 0.016, 0.016, railH - 0.10, 4, ironC, { capTop: false, capBottom: false });
  }

  // Record front/side spans for adaptive enrichment balusters or planter boxes
  balusterSlots.push({ cx, yFloor, cz, bw, bd, faceYaw, railH });
}

export function build() {
  const spec = buildDesignSpec();
  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");

  const matWall = scene.addMaterial("Wall_Primary", { roughnessFactor: 0.89, metallicFactor: 0.02 });
  const matWall2 = scene.addMaterial("Wall_Secondary", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const matStone = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.82, metallicFactor: 0.03 });
  const matWood = scene.addMaterial("Parota_Wood", { roughnessFactor: 0.72, metallicFactor: 0.04 });
  const matTerra = scene.addMaterial("Terracotta_Clay", { roughnessFactor: 0.83, metallicFactor: 0.02 });
  const matIron = scene.addMaterial("Herreria_Bronze", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const matGlass = scene.addMaterial("Glazing_WarmBronze", { roughnessFactor: 0.16, metallicFactor: 0.46 });
  const matGlow = scene.addMaterial("Amber_Sconce", {
    roughnessFactor: 0.40,
    metallicFactor: 0.05,
    emissiveFactor: [0.38, 0.20, 0.05],
  });
  const matCurb = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const matFoliage = scene.addMaterial("Agave_Olive", { roughnessFactor: 0.85, metallicFactor: 0.02 });

  const cWall = hexToLinear(spec.wallHex);
  const cWall2 = hexToLinear(spec.warmWall2);
  const cStone = hexToLinear(spec.stoneHex);
  const cZocalo = hexToLinear(spec.zocaloHex);
  const cWood = hexToLinear(spec.woodHex);
  const cTerra = hexToLinear(spec.terraHex);
  const cIron = hexToLinear(spec.ironHex);
  const cGlass = hexToLinear(spec.glassHex);
  const cGlow = hexToLinear(spec.glowHex);
  const cCurb = hexToLinear(spec.concreteHex);
  const cLeaf = hexToLinear(spec.foliageHex);

  const gCurb = scene.createMeshGroup("banqueta_curb");
  const gMass = scene.createMeshGroup("building_mass");
  const gWin = scene.createMeshGroup("facade_windows");
  const gEnt = scene.createMeshGroup("entrance_main");
  const gRoof = scene.createMeshGroup("azotea_roof");

  scene.addNode({ name: "banqueta_curb", mesh: gCurb.index, isRoot: true });
  scene.addNode({ name: "building_mass", mesh: gMass.index, isRoot: true });
  scene.addNode({ name: "facade_windows", mesh: gWin.index, isRoot: true });
  scene.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
  scene.addNode({ name: "azotea_roof", mesh: gRoof.index, isRoot: true });

  // 1) BANQUETA_CURB (strictly Y = 0.0000 .. 0.16m)
  const curbMain = gCurb.addPrimitive(matCurb, "curb_deck");
  const curbStone = gCurb.addPrimitive(matStone, "curb_stone");
  const curbIron = gCurb.addPrimitive(matIron, "curb_iron");
  const curbTerra = gCurb.addPrimitive(matTerra, "curb_planters");
  const curbLeaf = gCurb.addPrimitive(matFoliage, "curb_foliage");

  const swMinX = -spec.hw - spec.sideSide;
  const swMaxX = spec.hw + spec.sideSide;
  const swMinZ = -spec.hd - spec.sideRear;
  const swMaxZ = spec.hd + spec.sideFront;
  const swW = swMaxX - swMinX;
  const swD = swMaxZ - swMinZ;
  const swCx = (swMinX + swMaxX) * 0.5;
  const swCz = (swMinZ + swMaxZ) * 0.5;

  // Main ground slab (bottom at exact 0.0000m, top at 0.16m)
  safeBox(curbMain, swCx, 0.08, swCz - 0.06, swW, 0.16, swD - 0.12, cCurb, { aoStrength: 0.25 });
  // Beveled front curb lip along +Z
  safeBox(curbStone, swCx, 0.065, swMaxZ - 0.06, swW, 0.13, 0.12, shadeColor(cCurb, 0.88), { aoStrength: 0.28 });
  safeBox(curbStone, swCx, 0.145, swMaxZ - 0.08, swW, 0.03, 0.08, shadeColor(cCurb, 1.04), { aoStrength: 0.22 });

  // Expansion joint paver bands on front apron
  const nJoints = clamp(Math.floor(swW / 1.8), 2, 16);
  const jointSpan = swW / nJoints;
  for (let i = 1; i < nJoints; i++) {
    const jx = swMinX + i * jointSpan;
    safeBox(curbStone, jx, 0.168, spec.hd + spec.sideFront * 0.45, 0.045, 0.016, Math.max(0.24, spec.sideFront - 0.18), shadeColor(cCurb, 0.84));
  }

  // Street bolardos + terracotta planters along +Z curb (leaving clear path to entrance_main)
  const bollardZ = swMaxZ - Math.min(0.28, spec.sideFront * 0.34);
  const clearMinX = spec.entX - spec.entW * 0.5 - 0.35;
  const clearMaxX = spec.entX + spec.entW * 0.5 + 0.35;
  const nBol = clamp(Math.floor(swW / 2.8), 2, 12);
  for (let i = 0; i <= nBol; i++) {
    const bx = swMinX + 0.35 + ((swW - 0.7) * i) / nBol;
    if (bx > clearMinX && bx < clearMaxX) continue;
    safeCyl(curbIron, bx, 0.16, bollardZ, 0.065, 0.055, 0.62, 8, cIron);
    safeSphere(curbIron, bx, 0.80, bollardZ, 0.062, 0.055, 0.062, 5, 8, shadeColor(cIron, 1.15));
  }
  const planterPositions = [];
  for (const side of [-1, 1]) {
    const px = spec.entX + side * (spec.entW * 0.5 + Math.min(0.65, spec.sideFront * 0.5));
    const pz = spec.hd + Math.min(spec.sideFront * 0.48, 0.62);
    if (px > swMinX + 0.4 && px < swMaxX - 0.4 && spec.sideFront >= 0.62) {
      planterPositions.push([px, pz]);
      curbTerra.addLathe(px, 0.16, pz, [[0.18, 0.0], [0.23, 0.16], [0.26, 0.38], [0.28, 0.44], [0.22, 0.44], [0.20, 0.38]], 10, cTerra);
      safeSphere(curbLeaf, px, 0.68, pz, 0.24, 0.22, 0.24, 5, 8, cLeaf);
    }
  }

  // 2) BUILDING_MASS (hollow ground-floor alcove on +Z for entrance_main)
  const pMass = {
    wall: gMass.addPrimitive(matWall, "mass_wall"),
    wall2: gMass.addPrimitive(matWall2, "mass_wall2"),
    stone: gMass.addPrimitive(matStone, "mass_stone"),
    zocalo: gMass.addPrimitive(matStone, "mass_zocalo"),
    terra: gMass.addPrimitive(matTerra, "mass_terra"),
  };

  const entMinX = spec.entX - spec.entW * 0.5;
  const entMaxX = spec.entX + spec.entW * 0.5;
  const alcoveBackZ = spec.hd - spec.entD;
  const yGfTop = spec.yBase + spec.gfH;

  // Ground floor split cleanly around the open +Z alcove
  const rearD = spec.d - spec.entD;
  if (rearD >= 0.25) {
    safeBox(pMass.wall, 0, spec.yBase + spec.gfH * 0.5, -spec.hd + rearD * 0.5, spec.w, spec.gfH, rearD, cWall, { groundY: spec.yBase });
  }
  const leftW = entMinX + spec.hw;
  if (leftW >= 0.12) {
    safeBox(pMass.wall, -spec.hw + leftW * 0.5, spec.yBase + spec.gfH * 0.5, alcoveBackZ + spec.entD * 0.5, leftW, spec.gfH, spec.entD, cWall, { groundY: spec.yBase });
    safeBox(pMass.zocalo, -spec.hw + leftW * 0.5, spec.yBase + 0.34, spec.hd + 0.04, leftW + 0.04, 0.68, 0.10, cZocalo, { groundY: spec.yBase });
  }
  const rightW = spec.hw - entMaxX;
  if (rightW >= 0.12) {
    safeBox(pMass.wall, entMaxX + rightW * 0.5, spec.yBase + spec.gfH * 0.5, alcoveBackZ + spec.entD * 0.5, rightW, spec.gfH, spec.entD, cWall, { groundY: spec.yBase });
    safeBox(pMass.zocalo, entMaxX + rightW * 0.5, spec.yBase + 0.34, spec.hd + 0.04, rightW + 0.04, 0.68, 0.10, cZocalo, { groundY: spec.yBase });
  }
  // Spandrel header above entrance opening (never blocks the doorway)
  const spH = spec.gfH - spec.entH;
  if (spH >= 0.08) {
    safeBox(pMass.wall, spec.entX, spec.yBase + spec.entH + spH * 0.5, alcoveBackZ + spec.entD * 0.5, spec.entW, spH, spec.entD, cWall, { groundY: spec.yBase });
  }

  // Side & rear stone zocalo base courses
  safeBox(pMass.zocalo, -spec.hw - 0.04, spec.yBase + 0.34, 0, 0.10, 0.68, spec.d + 0.06, cZocalo, { groundY: spec.yBase });
  safeBox(pMass.zocalo, spec.hw + 0.04, spec.yBase + 0.34, 0, 0.10, 0.68, spec.d + 0.06, cZocalo, { groundY: spec.yBase });
  safeBox(pMass.zocalo, 0, spec.yBase + 0.34, -spec.hd - 0.04, spec.w + 0.06, 0.68, 0.10, cZocalo, { groundY: spec.yBase });

  // Upper floor volumes with subtle style-driven accent bands and perimeter stringcourses
  const upperStartY = yGfTop;
  for (let fl = 1; fl < spec.floors; fl++) {
    const fy0 = upperStartY + (fl - 1) * spec.upperH;
    const isTop = fl === spec.floors - 1;
    const useWall2 = (spec.style === "barragan" && fl % 2 === 1) || (spec.style === "contemporaneo" && isTop);
    const prim = useWall2 ? pMass.wall2 : pMass.wall;
    const col = useWall2 ? cWall2 : cWall;
    safeBox(prim, 0, fy0 + spec.upperH * 0.5, 0, spec.w, spec.upperH, spec.d, col, { groundY: spec.yBase });

    // Wrapped floor stringcourse cornice
    const bandD = Math.min(0.18, spec.sideRear * 0.85, spec.sideSide * 0.65);
    pMass.stone.addCorniceProfile(0, fy0 - 0.08, 0, spec.w, Math.max(0.10, bandD), null, cStone, {
      wrapRect: [spec.w + 0.04, spec.d + 0.04],
      height: 0.18,
      groundY: spec.yBase,
    });
  }

  // Main crown cornice at roofline (y = h)
  const crownD = Math.min(0.24, spec.sideRear * 0.9, spec.sideSide * 0.72);
  pMass.stone.addCorniceProfile(0, spec.h - 0.24, 0, spec.w, Math.max(0.12, crownD), null, shadeColor(cStone, 1.05), {
    wrapRect: [spec.w + 0.06, spec.d + 0.06],
    height: 0.28,
    groundY: spec.yBase,
  });

  // Corner pilasters on all 4 vertical edges
  const pilW = clamp(Math.min(spec.w, spec.d) * 0.06, 0.22, 0.52);
  const pilD = clamp(Math.min(spec.sideSide, spec.sideRear) * 0.45, 0.08, 0.16);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      safeBox(
        pMass.stone,
        sx * (spec.hw - pilW * 0.35),
        spec.yBase + spec.bodyH * 0.5,
        sz * (spec.hd - pilW * 0.35 + pilD * 0.25),
        pilW + pilD,
        spec.bodyH,
        pilW + pilD,
        shadeColor(cStone, 0.97),
        { groundY: spec.yBase }
      );
    }
  }

  // Vertical Art Deco / Contemporaneo accent piers between facade bays
  if (spec.style === "artdeco" || spec.style === "contemporaneo") {
    for (let i = 1; i < spec.nFrontBays; i++) {
      const px = -spec.hw + (spec.w * i) / spec.nFrontBays;
      safeBox(pMass.stone, px, upperStartY + (spec.h - upperStartY) * 0.5, spec.hd + 0.06, 0.22, spec.h - upperStartY, 0.14, shadeColor(cStone, 1.02), { groundY: spec.yBase });
    }
  }

  // 3) ENTRANCE_MAIN (deep recessed open lobby alcove on +Z)
  const pEntWall = gEnt.addPrimitive(matWall2, "ent_walls");
  const pEntStone = gEnt.addPrimitive(matStone, "ent_stone");
  const pEntWood = gEnt.addPrimitive(matWood, "ent_wood");
  const pEntGlass = gEnt.addPrimitive(matGlass, "ent_glass");
  const pEntIron = gEnt.addPrimitive(matIron, "ent_iron");
  const pEntGlow = gEnt.addPrimitive(matGlow, "ent_glow");

  const entFloorY = spec.yBase + 0.04;
  // Interior lobby floor & threshold lip
  safeBox(pEntStone, spec.entX, spec.yBase + 0.02, alcoveBackZ + spec.entD * 0.5, spec.entW - 0.02, 0.04, spec.entD + 0.12, shadeColor(cStone, 0.92));
  // Interior alcove left, right, back, ceiling lining
  safeBox(pEntWall, entMinX + 0.04, spec.yBase + spec.entH * 0.5, alcoveBackZ + spec.entD * 0.5, 0.08, spec.entH, spec.entD, shadeColor(cWall2, 0.90), { groundY: spec.yBase });
  safeBox(pEntWall, entMaxX - 0.04, spec.yBase + spec.entH * 0.5, alcoveBackZ + spec.entD * 0.5, 0.08, spec.entH, spec.entD, shadeColor(cWall2, 0.90), { groundY: spec.yBase });
  safeBox(pEntWall, spec.entX, spec.yBase + spec.entH * 0.5, alcoveBackZ + 0.05, spec.entW, spec.entH, 0.10, shadeColor(cWall2, 0.85), { groundY: spec.yBase });
  safeBox(pEntStone, spec.entX, spec.yBase + spec.entH - 0.04, alcoveBackZ + spec.entD * 0.5, spec.entW, 0.08, spec.entD, shadeColor(cStone, 0.82), { groundY: spec.yBase });

  // Recessed warm ceiling downlight strip inside lobby alcove
  safeBox(pEntGlow, spec.entX, spec.yBase + spec.entH - 0.095, alcoveBackZ + spec.entD * 0.52, Math.max(0.45, spec.entW * 0.55), 0.03, Math.max(0.28, spec.entD * 0.25), cGlow);

  // Double parota hardwood & bronze-glass entry doors at rear of alcove
  const doorW = clamp(spec.entW * 0.68, 1.15, 2.55);
  const doorH = clamp(spec.entH * 0.78, 1.85, 2.55);
  const doorZ = alcoveBackZ + 0.14;
  safeBox(pEntIron, spec.entX, entFloorY + doorH * 0.5, doorZ, doorW + 0.14, doorH + 0.08, 0.10, cIron);
  for (const side of [-1, 1]) {
    const leafW = doorW * 0.48;
    const lx = spec.entX + side * (leafW * 0.5 + 0.015);
    safeBox(pEntWood, lx, entFloorY + doorH * 0.5, doorZ + 0.035, leafW, doorH - 0.04, 0.06, cWood);
    safeBox(pEntGlass, lx, entFloorY + doorH * 0.60, doorZ + 0.068, Math.max(0.18, leafW * 0.54), doorH * 0.50, 0.025, cGlass);
    // Brass pull handle
    safeCyl(pEntGlow, spec.entX + side * 0.09, entFloorY + 0.92, doorZ + 0.10, 0.018, 0.018, 0.42, 6, shadeColor(cGlow, 0.9));
  }

  // Glazed transom window above doors
  const transH = spec.entH - doorH - 0.22;
  if (transH >= 0.24) {
    const ty = entFloorY + doorH + 0.08 + transH * 0.5;
    safeBox(pEntGlass, spec.entX, ty, doorZ + 0.04, doorW, transH, 0.04, cGlass);
    const nMul = clamp(Math.floor(doorW / 0.45), 2, 6);
    for (let i = 1; i < nMul; i++) {
      const mx = spec.entX - doorW * 0.5 + (doorW * i) / nMul;
      safeBox(pEntIron, mx, ty, doorZ + 0.065, 0.04, transH, 0.04, cIron);
    }
  }

  // Exterior street portal jambs, plinths, lintel / arch & cantilevered canopy
  const jambW = clamp(spec.entW * 0.11, 0.18, 0.36);
  for (const side of [-1, 1]) {
    const jx = spec.entX + side * (spec.entW * 0.5 + jambW * 0.35);
    safeBox(pEntStone, jx, spec.yBase + spec.entH * 0.5, spec.hd + 0.12, jambW, spec.entH + 0.08, 0.26, shadeColor(cStone, 1.04));
    safeBox(pEntStone, jx, spec.yBase + 0.22, spec.hd + 0.15, jambW + 0.08, 0.44, 0.32, cZocalo);
    // Warm wall lantern (farol) flanking lobby portal
    const fx = jx + side * (jambW * 0.5 + 0.16);
    if (fx > -spec.hw + 0.2 && fx < spec.hw - 0.2) {
      safeBox(pEntIron, fx, spec.yBase + Math.min(2.25, spec.entH - 0.3), spec.hd + 0.16, 0.14, 0.26, 0.14, cIron);
      safeBox(pEntGlow, fx, spec.yBase + Math.min(2.25, spec.entH - 0.3), spec.hd + 0.16, 0.10, 0.18, 0.10, cGlow);
    }
  }
  // Portal lintel header + projecting canopy marquise
  const lintY = spec.yBase + spec.entH + 0.12;
  safeBox(pEntStone, spec.entX, lintY, spec.hd + 0.14, spec.entW + jambW * 2.2, 0.26, 0.32, shadeColor(cStone, 1.06));
  const canopyProj = clamp(spec.sideFront * 0.62, 0.28, 1.15);
  safeBox(pEntWood, spec.entX, lintY + 0.06, spec.hd + canopyProj * 0.5, spec.entW + jambW * 1.4, 0.11, canopyProj, cWood);
  safeBox(pEntIron, spec.entX, lintY + 0.11, spec.hd + canopyProj - 0.04, spec.entW + jambW * 1.45, 0.07, 0.09, cIron);
  // Subtle bronze house-number plaque
  safeBox(pEntIron, spec.entX + spec.entW * 0.5 + jambW * 0.35, spec.yBase + spec.entH * 0.72, spec.hd + 0.26, 0.20, 0.12, 0.04, cIron);
  safeBox(pEntGlow, spec.entX + spec.entW * 0.5 + jambW * 0.35, spec.yBase + spec.entH * 0.72, spec.hd + 0.285, 0.12, 0.06, 0.02, cGlow);

  // 4) FACADE_WINDOWS (all 4 elevations, balconies, shutters)
  const pWin = {
    glass: gWin.addPrimitive(matGlass, "win_glass"),
    dark: gWin.addPrimitive(matIron, "win_recess"),
  };
  const pWinIron = gWin.addPrimitive(matIron, "win_iron");
  const pWinWood = gWin.addPrimitive(matWood, "win_wood");
  const pWinStone = gWin.addPrimitive(matStone, "win_stone");
  const pWinMassBridge = { stone: pWinStone };
  const balusterSlots = [];
  const windowPositions = [];

  for (let fl = 0; fl < spec.floors; fl++) {
    const fy0 = fl === 0 ? spec.yBase : upperStartY + (fl - 1) * spec.upperH;
    const fh = fl === 0 ? spec.gfH : spec.upperH;
    const wy = fy0 + fh * (fl === 0 ? 0.55 : 0.52);
    const wh = clamp(fh * (fl === 0 ? 0.52 : 0.56), 1.05, 1.95);
    const wwFront = clamp((spec.w / spec.nFrontBays) * 0.46, 0.85, 2.35);

    // Front +Z elevation
    for (let i = 0; i < spec.nFrontBays; i++) {
      const wx = -spec.hw + ((i + 0.5) * spec.w) / spec.nFrontBays;
      if (fl === 0 && wx + wwFront * 0.5 + 0.32 > entMinX - jambW && wx - wwFront * 0.5 - 0.32 < entMaxX + jambW) continue;
      addWindowAssembly(pWin, pWinMassBridge, pWinIron, pWinWood, wx, wy, spec.hd, wwFront, wh, 0.13, 0, spec, {
        keystone: spec.style === "colonial" || spec.style === "casona",
        shutters: fl > 0 && (spec.style === "colonial" || spec.style === "casona"),
      });
      windowPositions.push({ x: wx, y: wy, z: spec.hd, ww: wwFront, wh, yaw: 0, fl });

      if (fl > 0 && spec.sideFront >= 0.58 && (spec.floors < 5 || (i + fl) % 2 === 0)) {
        const balD = clamp(spec.sideFront * 0.46, 0.34, 0.86);
        const balW = Math.min(wwFront + 0.52, (spec.w / spec.nFrontBays) * 0.82);
        addBalcony(pWinMassBridge, pWinIron, pWin, wx, fy0 + 0.08, spec.hd, balW, balD, 0, spec, balusterSlots);
      }
    }

    // Back -Z elevation
    const wwBack = clamp((spec.w / spec.nBackBays) * 0.38, 0.72, 1.9);
    for (let i = 0; i < spec.nBackBays; i++) {
      const wx = -spec.hw + ((i + 0.5) * spec.w) / spec.nBackBays;
      addWindowAssembly(pWin, pWinMassBridge, pWinIron, pWinWood, wx, wy, -spec.hd, wwBack, wh * 0.88, 0.11, Math.PI, spec, {});
      windowPositions.push({ x: wx, y: wy, z: -spec.hd, ww: wwBack, wh: wh * 0.88, yaw: Math.PI, fl });
    }

    // Side +X / -X elevations
    const wwSide = clamp((spec.d / spec.nSideBays) * 0.40, 0.72, 1.95);
    for (const side of [-1, 1]) {
      const yaw = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      for (let i = 0; i < spec.nSideBays; i++) {
        const wz = -spec.hd + ((i + 0.5) * spec.d) / spec.nSideBays;
        if (fl === 0 && wz > alcoveBackZ - 0.15) continue;
        addWindowAssembly(pWin, pWinMassBridge, pWinIron, pWinWood, side * spec.hw, wy, wz, wwSide, wh * 0.90, 0.11, yaw, spec, {});
        windowPositions.push({ x: side * spec.hw, y: wy, z: wz, ww: wwSide, wh: wh * 0.90, yaw, fl });
      }
    }
  }

  // 5) AZOTEA_ROOF (parapet, deck, tinaco, pergola/skylight, barrel tile skirt)
  const pRoofStone = gRoof.addPrimitive(matStone, "roof_stone");
  const pRoofTerra = gRoof.addPrimitive(matTerra, "roof_terra");
  const pRoofWood = gRoof.addPrimitive(matWood, "roof_wood");
  const pRoofIron = gRoof.addPrimitive(matIron, "roof_iron");
  const pRoofLeaf = gRoof.addPrimitive(matFoliage, "roof_foliage");

  const parT = 0.24;
  // Waterproofed roof floor slab
  safeBox(pRoofTerra, 0, spec.h + 0.04, 0, spec.w - parT * 0.5, 0.08, spec.d - parT * 0.5, shadeColor(cTerra, 0.78));
  // 4-sided perimeter parapet + coping cap
  for (const sz of [-1, 1]) {
    safeBox(pRoofStone, 0, spec.h + spec.parapetH * 0.5, sz * (spec.hd - parT * 0.5), spec.w, spec.parapetH, parT, cStone);
    safeBox(pRoofStone, 0, spec.h + spec.parapetH + 0.05, sz * (spec.hd - parT * 0.5), spec.w + 0.12, 0.10, parT + 0.10, shadeColor(cStone, 1.07));
  }
  for (const sx of [-1, 1]) {
    safeBox(pRoofStone, sx * (spec.hw - parT * 0.5), spec.h + spec.parapetH * 0.5, 0, parT, spec.parapetH, spec.d - parT * 2, cStone);
    safeBox(pRoofStone, sx * (spec.hw - parT * 0.5), spec.h + spec.parapetH + 0.05, 0, parT + 0.10, 0.10, spec.d - parT * 1.4, shadeColor(cStone, 1.07));
  }

  const roofBudgetH = Math.max(0.95, spec.maxRoofTop - (spec.h + 0.08));
  // Classic Guadalajara ribbed tinaco water tank on low masonry cradle
  const tinX = -spec.hw * 0.42;
  const tinZ = -spec.hd * 0.35;
  const tinR = clamp(Math.min(spec.w, spec.d) * 0.09, 0.42, 0.78);
  const standH = clamp(roofBudgetH * 0.18, 0.22, 0.48);
  const tankH = clamp(roofBudgetH * 0.50, 0.62, 1.15);
  safeBox(pRoofStone, tinX, spec.h + 0.08 + standH * 0.5, tinZ, tinR * 1.8, standH, tinR * 1.8, shadeColor(cStone, 0.88));
  pRoofIron.addLathe(
    tinX,
    spec.h + 0.08 + standH,
    tinZ,
    [
      [tinR * 0.92, 0.0],
      [tinR, tankH * 0.12],
      [tinR * 0.96, tankH * 0.32],
      [tinR * 1.02, tankH * 0.52],
      [tinR * 0.96, tankH * 0.72],
      [tinR * 0.86, tankH * 0.92],
      [tinR * 0.42, tankH],
      [tinR * 0.42, tankH + 0.08],
    ],
    14,
    shadeColor(cIron, 0.92)
  );

  // Stair cube (taller buildings) or low skylight cupola (compact 2F buildings)
  const stairW = clamp(spec.w * 0.26, 1.5, 3.6);
  const stairD = clamp(spec.d * 0.30, 1.5, 3.6);
  const stairH = clamp(roofBudgetH * 0.52, 0.64, 1.85);
  const stX = spec.hw * 0.34;
  const stZ = -spec.hd * 0.28;
  safeBox(pRoofStone, stX, spec.h + 0.08 + stairH * 0.5, stZ, stairW, stairH, stairD, shadeColor(cWall, 0.96));
  safeBox(pRoofTerra, stX, spec.h + 0.08 + stairH + 0.05, stZ, stairW + 0.28, 0.10, stairD + 0.28, cTerra);

  // Front parota wood pergola terrace trellis
  const pergW = clamp(spec.w * 0.46, 1.8, 7.6);
  const pergD = clamp(spec.d * 0.34, 1.4, 4.2);
  const pergH = clamp(roofBudgetH * 0.60, 0.72, 1.85);
  const pergZ = spec.hd * 0.34;
  for (const px of [-pergW * 0.46, pergW * 0.46]) {
    for (const pz of [-pergD * 0.44, pergD * 0.44]) {
      safeBox(pRoofWood, px, spec.h + 0.08 + pergH * 0.5, pergZ + pz, 0.14, pergH, 0.14, cWood);
    }
  }
  for (const pz of [-pergD * 0.44, pergD * 0.44]) {
    safeBox(pRoofWood, 0, spec.h + 0.08 + pergH + 0.06, pergZ + pz, pergW + 0.24, 0.12, 0.14, cWood);
  }
  const nRafters = clamp(Math.floor(pergW / 0.45), 4, 18);
  for (let i = 0; i <= nRafters; i++) {
    const rx = -pergW * 0.5 + (pergW * i) / nRafters;
    safeBox(pRoofWood, rx, spec.h + 0.08 + pergH + 0.16, pergZ, 0.065, 0.09, pergD + 0.18, shadeColor(cWood, 1.06));
  }

  // Front colonial terracotta teja de barro skirt using real pitched barrel-tile roof on stair cube
  const eaveLen = spec.w - 0.16;
  const eaveStep = clamp(eaveLen / clamp(Math.floor(eaveLen / 0.36), 6, 48), 0.28, 0.48);
  const eaveCount = Math.floor(eaveLen / eaveStep);
  const eaveStart = -((eaveCount - 1) * eaveStep) * 0.5;
  for (let i = 0; i < eaveCount; i++) {
    const tx = eaveStart + i * eaveStep;
    const shade = 0.88 + ((i * 7) % 5) * 0.05;
    // Sloped teja cap along front parapet lip (resting on coping top)
    safeBox(pRoofTerra, tx, spec.h + spec.parapetH + 0.13, spec.hd - 0.08, eaveStep * 0.72, 0.08, 0.36, shadeColor(cTerra, shade));
  }

  // Compact HVAC unit inside parapet
  const hvacX = -spec.hw * 0.42;
  const hvacZ = spec.hd * 0.28;
  if (spec.w > 5.5) {
    safeBox(pRoofIron, hvacX, spec.h + 0.38, hvacZ, 0.92, 0.58, 0.58, shadeColor(cIron, 1.2));
    safeCyl(pRoofIron, hvacX - 0.20, spec.h + 0.67, hvacZ, 0.18, 0.18, 0.06, 10, shadeColor(cIron, 0.72));
    safeCyl(pRoofIron, hvacX + 0.20, spec.h + 0.67, hvacZ, 0.18, 0.18, 0.06, 10, shadeColor(cIron, 0.72));
  }

  // Rooftop warm-bronze solar thermal rack (calentador solar) grounded on roof deck
  const solX = -spec.hw * 0.12;
  const solZ = -spec.hd * 0.34;
  if (spec.w >= 5.2 && spec.d >= 5.2) {
    safeBox(pRoofIron, solX, spec.h + 0.32, solZ - 0.22, 1.15, 0.48, 0.08, cIron);
    safeBox(pRoofIron, solX, spec.h + 0.20, solZ + 0.30, 1.15, 0.24, 0.08, cIron);
    safeCyl(pRoofStone, solX - 0.58, spec.h + 0.68, solZ - 0.26, 0.18, 0.18, 1.16, 10, shadeColor(cStone, 0.94));
    for (let t = 0; t < 8; t++) {
      const tx = solX - 0.44 + (0.88 * t) / 7;
      safeBox(pRoofIron, tx, spec.h + 0.42, solZ + 0.05, 0.055, 0.055, 0.78, shadeColor(cIron, 0.78));
    }
  }

  // ADAPTIVE TRIANGLE BUDGET ENRICHMENT (deterministic, lean shared-vertex geometry)
  const capTris = () => Math.min(spec.goalMax, SHARD.targetTris.max - 1400);

  // Pass A: ornate lathe-turned balusters on balconies
  for (const bs of balusterSlots) {
    if (countSceneTris(scene) >= spec.goalIdeal) break;
    const c = Math.cos(bs.faceYaw);
    const s = Math.sin(bs.faceYaw);
    const xf = (lx, ly, lz) => [bs.cx + lx * c + lz * s, bs.yFloor + ly, bs.cz - lx * s + lz * c];
    const spacing = spec.goalMin > countSceneTris(scene) + 4500 ? 0.11 : 0.16;
    const cnt = clamp(Math.floor((bs.bw - 0.18) / spacing), 5, 22);
    for (let i = 0; i < cnt; i++) {
      if (countSceneTris(scene) >= capTris() - 60) break;
      const lx = -bs.bw * 0.5 + 0.11 + ((bs.bw - 0.22) * (i + 0.5)) / cnt;
      const bp = xf(lx, 0.10, bs.bd - 0.06);
      pWinIron.addLathe(
        bp[0], bp[1], bp[2],
        [[0.022, 0.0], [0.032, 0.22], [0.018, 0.44], [0.030, 0.64], [0.020, 0.78]],
        6,
        cIron
      );
    }
  }

  // Pass B: horizontal parota celosia / window louver slats across all 4 facades
  for (const wp of windowPositions) {
    if (countSceneTris(scene) >= spec.goalIdeal) break;
    const c = Math.cos(wp.yaw);
    const s = Math.sin(wp.yaw);
    const xf = (lx, ly, lz) => [wp.x + lx * c + lz * s, wp.y + ly, wp.z - lx * s + lz * c];
    const nSlats = clamp(Math.floor(wp.wh / 0.16), 4, 11);
    for (let i = 0; i < nSlats; i++) {
      if (countSceneTris(scene) >= capTris() - 40) break;
      const ly = -wp.wh * 0.42 + (wp.wh * 0.84 * i) / Math.max(1, nSlats - 1);
      const sp = xf(0, ly, 0.10);
      safeBox(pWinWood, sp[0], sp[1], sp[2], Math.max(0.45, wp.ww * 0.82), 0.024, 0.036, shadeColor(cWood, 0.94 + (i % 2) * 0.08), { yaw: wp.yaw });
    }
  }

  // Pass C: pitched terracotta barrel-tile roof over stair cube + cornice dentil moldings
  if (countSceneTris(scene) < spec.goalIdeal) {
    const baseRoofY = spec.h + 0.08 + stairH + 0.10;
    const ridgeH = Math.min(0.38, spec.maxRoofTop - baseRoofY - 0.36);
    if (ridgeH >= 0.20) {
      pRoofTerra.addPitchedTileRoof(stX, baseRoofY, stZ, stairW + 0.18, ridgeH, stairD + 0.18, cTerra, {
        overhang: 0.12,
        thickness: 0.10,
        tilePitch: 0.28,
        maxCourses: 24,
        groundY: spec.h,
      });
    }
  }

  // Pass D: floor-line & roof cornice dentil blocks around all 4 facades
  const dentilStep = clamp(spec.w / clamp(Math.floor(spec.w / 0.26), 10, 80), 0.20, 0.36);
  const dentilN = Math.floor((spec.w - 0.4) / dentilStep);
  for (let i = 0; i < dentilN && countSceneTris(scene) < spec.goalIdeal; i++) {
    if (countSceneTris(scene) >= capTris() - 36) break;
    const dx = -((dentilN - 1) * dentilStep) * 0.5 + i * dentilStep;
    safeBox(pMass.stone, dx, spec.h - 0.28, spec.hd + 0.14, 0.09, 0.14, 0.10, shadeColor(cStone, 1.06));
    safeBox(pMass.stone, dx, spec.h - 0.28, -spec.hd - 0.10, 0.09, 0.14, 0.09, shadeColor(cStone, 0.96));
  }

  // Pass E: single grounded stone balustrade + continuous top rail atop all 4 parapet walls
  let finialBaseY = spec.h + spec.parapetH + 0.17;
  if (countSceneTris(scene) < spec.goalMin) {
    const railBaseY = spec.h + spec.parapetH + 0.10;
    const balH = Math.min(0.36, Math.max(0.22, spec.maxRoofTop - railBaseY - 0.18));
    const railTopY = railBaseY + balH + 0.03;
    finialBaseY = railTopY + 0.085;
    for (const sz of [-1, 1]) {
      safeBox(pRoofStone, 0, railTopY, sz * (spec.hd - parT * 0.5), spec.w - 0.12, 0.06, 0.18, shadeColor(cStone, 1.08));
      const cnt = clamp(Math.floor((spec.w - 0.5) / 0.18), 10, 64);
      for (let i = 0; i < cnt && countSceneTris(scene) < spec.goalIdeal; i++) {
        if (countSceneTris(scene) >= capTris() - 60) break;
        const fx = -spec.hw + 0.28 + ((spec.w - 0.56) * i) / Math.max(1, cnt - 1);
        pRoofStone.addLathe(
          fx,
          railBaseY,
          sz * (spec.hd - parT * 0.5),
          [[0.030, 0.0], [0.044, balH * 0.25], [0.022, balH * 0.55], [0.038, balH * 0.80], [0.028, balH]],
          6,
          shadeColor(cStone, 0.98)
        );
      }
    }
    for (const sx of [-1, 1]) {
      safeBox(pRoofStone, sx * (spec.hw - parT * 0.5), railTopY, 0, 0.18, 0.06, spec.d - 0.36, shadeColor(cStone, 1.08));
      const cnt = clamp(Math.floor((spec.d - 0.5) / 0.18), 8, 52);
      for (let i = 0; i < cnt && countSceneTris(scene) < spec.goalIdeal; i++) {
        if (countSceneTris(scene) >= capTris() - 60) break;
        const fz = -spec.hd + 0.28 + ((spec.d - 0.56) * i) / Math.max(1, cnt - 1);
        pRoofStone.addLathe(
          sx * (spec.hw - parT * 0.5),
          railBaseY,
          fz,
          [[0.030, 0.0], [0.044, balH * 0.25], [0.022, balH * 0.55], [0.038, balH * 0.80], [0.028, balH]],
          6,
          shadeColor(cStone, 0.96)
        );
      }
    }
  }

  // Pass F: fine pergola louver cross-battens + rooftop terracotta planters with agave/olive shrubs
  if (countSceneTris(scene) < spec.goalMin) {
    const crossN = clamp(Math.floor(pergD / 0.16), 8, 28);
    for (let i = 0; i < crossN && countSceneTris(scene) < spec.goalIdeal; i++) {
      if (countSceneTris(scene) >= capTris() - 40) break;
      const pz = pergZ - pergD * 0.44 + (pergD * 0.88 * i) / Math.max(1, crossN - 1);
      safeBox(pRoofWood, 0, spec.h + 0.08 + pergH + 0.22, pz, pergW + 0.08, 0.035, 0.045, shadeColor(cWood, 1.08));
    }
  }

  // Grounded rooftop terracotta pots with multi-lobe olive/agave shrubs around the pergola terrace
  let potIdx = 0;
  const innerW = Math.max(1.2, spec.w - 1.1);
  const innerD = Math.max(1.0, spec.d - 1.1);
  const potCols = Math.max(3, Math.floor(innerW / 0.65));
  const potRows = Math.max(2, Math.floor(innerD / 0.72));
  while (countSceneTris(scene) < spec.goalMin && potIdx < potCols * potRows * 2 && potIdx < 48) {
    if (countSceneTris(scene) >= capTris() - 180) break;
    const col = potIdx % potCols;
    const row = Math.floor(potIdx / potCols) % potRows;
    const px = -innerW * 0.46 + (innerW * 0.92 * col) / Math.max(1, potCols - 1);
    const pz = -innerD * 0.44 + (innerD * 0.88 * row) / Math.max(1, potRows - 1);
    pRoofTerra.addLathe(px, spec.h + 0.08, pz, [[0.11, 0.0], [0.15, 0.14], [0.17, 0.28], [0.18, 0.32], [0.14, 0.32], [0.12, 0.26]], 8, cTerra);
    safeSphere(pRoofLeaf, px, spec.h + 0.48, pz, 0.16, 0.15, 0.16, 6, 8, shadeColor(cLeaf, 0.88 + (potIdx % 4) * 0.06));
    potIdx++;
  }

  // Pass G: final deterministic enrichment — ground-floor ledge iron balusters & terracotta rail finials
  if (countSceneTris(scene) < spec.goalMin) {
    const slatW = Math.max(0.4, spec.w - 0.8);
    const slatCount = clamp(Math.floor(slatW / 0.14), 12, 80);
    for (let i = 0; i < slatCount && countSceneTris(scene) < spec.goalIdeal; i++) {
      if (countSceneTris(scene) >= capTris() - 60) break;
      const sx = -slatW * 0.5 + (slatW * i) / Math.max(1, slatCount - 1);
      safeCyl(pWinIron, sx, yGfTop + 0.06, spec.hd + 0.11, 0.015, 0.015, 0.26, 6, cIron, { rings: 3, capBottom: false });
      safeCyl(pWinIron, sx, yGfTop + 0.06, -spec.hd - 0.09, 0.015, 0.015, 0.22, 6, cIron, { rings: 2, capBottom: false });
    }
  }
  if (countSceneTris(scene) < spec.goalMin) {
    const totalNeeded = spec.goalIdeal - countSceneTris(scene);
    const nFinials = clamp(Math.ceil(totalNeeded / 48), 4, 120);
    const stepX = (spec.w - 0.6) / Math.max(1, nFinials - 1);
    for (let i = 0; i < nFinials && countSceneTris(scene) < spec.goalIdeal; i++) {
      if (countSceneTris(scene) >= capTris() - 56) break;
      const fx = -spec.hw + 0.30 + i * stepX;
      safeSphere(pRoofTerra, fx, finialBaseY, spec.hd - parT * 0.5, 0.055, 0.055, 0.055, 5, 8, shadeColor(cTerra, 0.92 + (i % 3) * 0.05));
    }
  }

  // Guarantee planter micro-foliage clusters on street planters
  for (const [px, pz] of planterPositions) {
    if (countSceneTris(scene) >= capTris() - 100) break;
    for (let k = 0; k < 5; k++) {
      const ang = (Math.PI * 2 * k) / 5;
      safeSphere(curbLeaf, px + Math.cos(ang) * 0.14, 0.64, pz + Math.sin(ang) * 0.14, 0.12, 0.10, 0.12, 4, 6, shadeColor(cLeaf, 0.92 + (k % 2) * 0.12));
    }
  }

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
    uiAccentHex: spec.accentUiHex,
    parts: [...SHARD.requiredParts],
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { ...stats, glbPath, manifestPath };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log("Built " + SHARD.id + ": " + res.triangles + " tris, " + res.vertices + " verts, " + res.kb + " KB, minY=" + res.bboxMin[1]);
}
