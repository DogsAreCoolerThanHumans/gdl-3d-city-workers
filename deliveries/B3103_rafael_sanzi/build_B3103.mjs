#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {
  "id": "B3103",
  "wave": 18,
  "category": "block",
  "title": "Bloque Rafael Sanzio Calle Wolfgang Amadeus Mozart #3103",
  "lat": 20.672693,
  "lon": -103.431012,
  "catedralOffsetM": [
    -8682.3,
    0,
    445.8
  ],
  "yawDeg": 103.1,
  "streetFrontAzimuthDeg": 103.1,
  "priority": 1,
  "targetTris": {
    "min": 8625,
    "max": 28000
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 27.8,
    "heightY": 7.6,
    "depthZ": 21.5
  },
  "uiAccentHex": "#FFB74D",
  "paletteHexes": [
    "#918382",
    "#B86E42",
    "#4A433D"
  ],
  "architecturalBrief": "OSM 2F Calle Wolfgang Amadeus Mozart; 0.16m banqueta, entrance_main +Z, azotea.",
  "requiredParts": [
    "banqueta_curb",
    "building_mass",
    "facade_windows",
    "entrance_main",
    "azotea_roof"
  ],
  "deliveryDir": "deliveries/B3103_rafael_sanzi",
  "glbFile": "B3103_rafael_sanzi.glb"
};

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0 || 1;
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

function sanitizeHex(hex, fallback = "#C88A5A") {
  let clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) clean = fallback.replace(/^#/, "");
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    r = clamp(Math.round(lum * 1.18 + 20), 0, 235);
    g = clamp(Math.round(lum * 0.94 + 8), 0, 210);
    b = clamp(Math.round(lum * 0.56), 0, 140);
  }
  const hx = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return "#" + hx(r) + hx(g) + hx(b);
}

function countSceneTris(scene) {
  let t = 0;
  for (const g of scene.meshGroups) {
    for (const mb of g.primitives) t += mb.triangleCount;
  }
  return t;
}

function buildScene() {
  const seed = hashSeed(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed);
  const styleIdx = seed % 4; // 0: tapatio_modern, 1: neocolonial_cantera, 2: brick_contemporary, 3: arcade_comercial

  const W = Number(SHARD.dimensionsM.widthX);
  const H = Number(SHARD.dimensionsM.heightY);
  const D = Number(SHARD.dimensionsM.depthZ);

  const briefMatch = String(SHARD.architecturalBrief || "").match(/OSM\s+(\d+)F/i);
  const floorCount = clamp(briefMatch ? parseInt(briefMatch[1], 10) : Math.round((H - 0.5) / 3.4), 2, 7);

  // Strict bounds so final world span stays <= 1.22x dimensionsM on every axis
  const swDepth = clamp(D * 0.14, 0.72, 1.85);
  const swPadX = clamp(W * 0.025, 0.10, 0.42);
  const bW = W;
  const zBack = -D * 0.5;
  const zFront = D * 0.5 - swDepth * 0.35;
  const bD = zFront - zBack;
  const zCenter = (zFront + zBack) * 0.5;

  const yBase = 0.16;
  const roofDrop = clamp(H * 0.06, 0.38, 0.85);
  const yRoof = H - roofDrop;
  const yMaxCap = H + clamp(H * 0.16, 1.05, 2.15);
  const parapetH = clamp(H * 0.085, 0.62, 1.02);
  const parapetThick = clamp(Math.min(bW, bD) * 0.045, 0.18, 0.36);

  const totalBodyH = yRoof - yBase;
  const gfRatio = floorCount === 2 ? 0.515 : clamp(1.08 / floorCount + 0.03, 0.24, 0.42);
  const floorH = [];
  floorH.push(totalBodyH * gfRatio);
  const upperH = (totalBodyH - floorH[0]) / Math.max(1, floorCount - 1);
  for (let i = 1; i < floorCount; i++) floorH.push(upperH);
  const floorY = [yBase];
  for (let i = 0; i < floorCount; i++) floorY.push(floorY[i] + floorH[i]);

  // Entrance dimensions strictly carved out inside building front wall
  const entW = clamp(bW * (bW < 7.5 ? 0.40 : bW < 15 ? 0.27 : 0.18), 1.65, 4.4);
  const maxEntOffset = Math.max(0, bW * 0.5 - entW * 0.5 - Math.max(0.65, bW * 0.10));
  const entX = bW < 9.5 ? 0 : Math.round(((rng() - 0.5) * 1.1 * maxEntOffset) * 20) / 20;
  const entH = clamp(floorH[0] * 0.80, 2.55, Math.min(3.75, floorH[0] - 0.30));
  const entDepth = clamp(bD * 0.28, 1.05, Math.min(3.2, bD - 0.85));

  // Palette (Zero-Blue OLED sanitized warm Guadalajara hues)
  const pal = SHARD.paletteHexes || [];
  const wallHex = sanitizeHex(pal[0], "#B8A692");
  const accentHex = sanitizeHex(pal[1], "#C87D4B");
  const darkHex = sanitizeHex(pal[2], "#4A4038");
  const uiAccent = sanitizeHex(SHARD.uiAccentHex, "#FFB74D");

  const cWall = hexToLinear(wallHex);
  const cAccent = hexToLinear(accentHex);
  const cDark = hexToLinear(darkHex);
  const cCantera = hexToLinear(styleIdx === 1 ? "#CBB193" : "#BBA185");
  const cCanteraWarm = hexToLinear("#AD8B6C");
  const cParota = hexToLinear(styleIdx === 0 ? "#855230" : "#6F4326");
  const cIron = hexToLinear("#2D2621");
  const cGlass = hexToLinear("#382D24");
  const cGlassLit = hexToLinear("#8C5D2B");
  const cCurb = hexToLinear("#8B8175");
  const cPaverA = hexToLinear("#9A8E80");
  const cPaverB = hexToLinear("#7A7064");
  const cTactile = hexToLinear("#C9953B");
  const cTile = hexToLinear("#A85130");
  const cTileDark = hexToLinear("#873F25");
  const cFoliage = hexToLinear(styleIdx === 2 ? "#476934" : "#325631");
  const cTinaco = hexToLinear(seed % 2 === 0 ? "#2E2825" : "#8F6A4A");
  const cMetal = hexToLinear("#7E7266");
  const cLobbyWall = hexToLinear("#C9AE8C");
  const cLobbyFloor = hexToLinear("#6C5341");
  const cBrass = hexToLinear("#B68944");
  const cGlow = hexToLinear(uiAccent);

  const scene = new GltfSceneBuilder(SHARD.id + "_Block");
  const mWall = scene.addMaterial("stucco_wall", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mAccent = scene.addMaterial("terracotta_accent", { roughnessFactor: 0.84, metallicFactor: 0.03 });
  const mCantera = scene.addMaterial("cantera_stone", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const mWood = scene.addMaterial("parota_wood", { roughnessFactor: 0.72, metallicFactor: 0.04 });
  const mIron = scene.addMaterial("wrought_iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mConcrete = scene.addMaterial("banqueta_concrete", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const mTile = scene.addMaterial("teja_terracotta", { roughnessFactor: 0.82, metallicFactor: 0.02 });
  const mGlass = scene.addMaterial("smoked_glass", { roughnessFactor: 0.16, metallicFactor: 0.35, emissiveFactor: [0.025, 0.012, 0.004] });
  const mGlassLit = scene.addMaterial("warm_interior_glass", { roughnessFactor: 0.18, metallicFactor: 0.15, emissiveFactor: [0.24, 0.13, 0.04] });
  const mFoliage = scene.addMaterial("olive_foliage", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const mBrass = scene.addMaterial("aged_brass", { roughnessFactor: 0.34, metallicFactor: 0.82 });
  const mGlow = scene.addMaterial("sconce_amber", { roughnessFactor: 0.25, metallicFactor: 0.05, emissiveFactor: [0.65, 0.36, 0.08] });

  function makeGroup(name) {
    const g = scene.createMeshGroup(name);
    const cache = new Map();
    const prim = (matIdx, suffix) => {
      if (!cache.has(matIdx)) cache.set(matIdx, g.addPrimitive(matIdx, name + "_" + suffix));
      return cache.get(matIdx);
    };
    scene.addNode({ name, mesh: g.index, isRoot: true });
    return {
      wall: prim(mWall, "wall"),
      accent: prim(mAccent, "acc"),
      cantera: prim(mCantera, "cantera"),
      wood: prim(mWood, "wood"),
      iron: prim(mIron, "iron"),
      conc: prim(mConcrete, "conc"),
      tile: prim(mTile, "tile"),
      glass: prim(mGlass, "glass"),
      glassLit: prim(mGlassLit, "glassLit"),
      foliage: prim(mFoliage, "foliage"),
      brass: prim(mBrass, "brass"),
      glow: prim(mGlow, "glow"),
    };
  }

  // Exact 5 required glTF root nodes
  const gBanq = makeGroup("banqueta_curb");
  const gMass = makeGroup("building_mass");
  const gWin = makeGroup("facade_windows");
  const gEnt = makeGroup("entrance_main");
  const gRoof = makeGroup("azotea_roof");

  // ---------------------------------------------------------------------------
  // 1. banqueta_curb (0.16m raised beveled sidewalk along +Z, minY = 0.0000m)
  // ---------------------------------------------------------------------------
  const swHalfW = bW * 0.5 + swPadX;
  const swLen = swHalfW * 2;
  const curbProfile = [
    [0.0, 0.0],
    [swDepth, 0.0],
    [swDepth, 0.112],
    [swDepth - 0.048, 0.156],
    [0.0, 0.156],
  ];
  gBanq.conc.addCorniceProfile(0, 0, zFront, swLen, 0.2, curbProfile, cCurb, { aoStrength: 0.28, uvScale: 0.45 });

  // Flagstone paver tiles seated flush from 0.152 to 0.160m
  const paverCols = clamp(Math.round(swLen / 1.4), 4, 24);
  const paverW = swLen / paverCols;
  const paverRows = swDepth >= 1.25 ? 2 : 1;
  const paverD = Math.max(0.22, (swDepth - 0.14) / paverRows);
  for (let c = 0; c < paverCols; c++) {
    const px = -swHalfW + (c + 0.5) * paverW;
    for (let r = 0; r < paverRows; r++) {
      const pz = zFront + 0.04 + (r + 0.5) * paverD;
      const shade = ((c + r) % 2 === 0 ? cPaverA : cPaverB);
      gBanq.conc.addBox(px, 0.156, pz, Math.max(0.08, paverW - 0.03), 0.008, Math.max(0.08, paverD - 0.03), shade, { skipBottom: true, aoStrength: 0.18 });
    }
  }
  // Tactile ochre pedestrian strip in front of entrance_main
  const tacW = Math.min(entW + 0.4, swLen - 0.4);
  const tacZ = zFront + swDepth - Math.min(0.26, swDepth * 0.28);
  gBanq.accent.addBox(entX, 0.162, tacZ, tacW, 0.012, Math.min(0.22, swDepth * 0.22), cTactile, { skipBottom: true, aoStrength: 0.12 });

  // Sidewalk curb lip expansion stones & cast-iron bollards outside entrance zone
  const bolCount = clamp(Math.floor(bW / 4.2), 2, 16);
  const bolProfile = [
    [0, 0], [0.095, 0], [0.085, 0.06], [0.062, 0.10],
    [0.062, 0.58], [0.075, 0.61], [0.056, 0.68], [0, 0.71],
  ];
  const bolZ = zFront + swDepth - Math.max(0.16, Math.min(0.24, swDepth * 0.20));
  for (let i = 0; i < bolCount; i++) {
    const bx = -bW * 0.46 + (bolCount === 1 ? bW * 0.46 : (i / (bolCount - 1)) * bW * 0.92);
    if (Math.abs(bx - entX) < entW * 0.5 + 0.38) continue;
    gBanq.iron.addLathe(bx, 0.156, bolZ, bolProfile, 8, cIron, { aoStrength: 0.26 });
    gBanq.brass.addRing(bx, 0.66, bolZ, 0.061, 0.072, 0.04, 8, cBrass, { aoStrength: 0.15 });
  }

  // ---------------------------------------------------------------------------
  // 2. building_mass (multi-story articulated shell with OPEN +Z alcove)
  // ---------------------------------------------------------------------------
  const entL = entX - entW * 0.5;
  const entR = entX + entW * 0.5;
  const zAlcoveBack = zFront - entDepth;

  // Ground-floor dark plinth footing down to y = 0.0000 (split around open alcove)
  const plinthH = clamp(floorH[0] * 0.24, 0.55, 1.05);
  const leftW = entL - (-bW * 0.5);
  const rightW = bW * 0.5 - entR;
  const backMassD = zAlcoveBack - zBack;

  if (leftW > 0.08) {
    gMass.wall.addBox(-bW * 0.5 + leftW * 0.5, yBase + floorH[0] * 0.5, zCenter, leftW, floorH[0], bD, cWall, { skipBottom: true });
    gMass.cantera.addBox(-bW * 0.5 + leftW * 0.5 - 0.02, plinthH * 0.5, zCenter, leftW + 0.04, plinthH, bD + 0.06, cDark, { aoStrength: 0.42 });
  }
  if (rightW > 0.08) {
    gMass.wall.addBox(entR + rightW * 0.5, yBase + floorH[0] * 0.5, zCenter, rightW, floorH[0], bD, cWall, { skipBottom: true });
    gMass.cantera.addBox(entR + rightW * 0.5 + 0.02, plinthH * 0.5, zCenter, rightW + 0.04, plinthH, bD + 0.06, cDark, { aoStrength: 0.42 });
  }
  // Rear ground-floor block behind entrance alcove
  if (backMassD > 0.08) {
    gMass.wall.addBox(entX, yBase + floorH[0] * 0.5, zBack + backMassD * 0.5, entW, floorH[0], backMassD, cWall, { skipBottom: true });
    gMass.cantera.addBox(entX, plinthH * 0.5, zBack + backMassD * 0.5 - 0.02, entW + 0.04, plinthH, backMassD + 0.04, cDark, { aoStrength: 0.42 });
  }
  // Spandrel wall strictly ABOVE the open entrance_main opening
  const spandrelH = floorY[1] - (yBase + entH);
  if (spandrelH > 0.08) {
    gMass.wall.addBox(entX, yBase + entH + spandrelH * 0.5, zAlcoveBack + entDepth * 0.5, entW, spandrelH, entDepth, cWall);
  }

  // Upper stories (1 .. floorCount-1) with subtle architectural setback on brick_contemporary
  for (let f = 1; f < floorCount; f++) {
    const fY = floorY[f];
    const fH = floorH[f];
    const topSetback = (styleIdx === 2 && f === floorCount - 1 && floorCount >= 3 && bD >= 8.5) ? clamp(bD * 0.09, 0.55, 1.45) : 0;
    const storyD = bD - topSetback;
    const storyZ = zBack + storyD * 0.5;
    const wallCol = (styleIdx === 2 && f === floorCount - 1) ? cAccent : shadeColor(cWall, 0.98 + (f % 2) * 0.03);
    gMass.wall.addBox(0, fY + fH * 0.5, storyZ, bW, fH, storyD, wallCol);

    // Intermediate floor slab molding / cornice band
    const bandOver = clamp(Math.min(bW, bD) * 0.022, 0.07, 0.22);
    const bandH = styleIdx === 0 ? 0.28 : 0.20;
    gMass.cantera.addBox(0, fY, zCenter, bW + bandOver * 2, bandH, bD + bandOver * 2, styleIdx === 1 ? cCantera : cAccent, { aoStrength: 0.34 });
  }

  // Rooftop wrap cornice profile at yRoof
  const roofCornOver = clamp(Math.min(bW, bD) * 0.032, 0.12, 0.30);
  gMass.cantera.addCorniceProfile(0, yRoof - 0.32, zCenter, bW, roofCornOver, null, cCantera, {
    height: 0.34,
    wrapRect: [bW, bD],
    aoStrength: 0.32,
  });

  // Corner & bay pilasters across all 4 facades (capped for huge footprints)
  const pilW = clamp(bW * 0.028, 0.22, 0.58);
  const pilProj = clamp(Math.min(bW, bD) * 0.018, 0.05, 0.18);
  const cornerCol = styleIdx === 1 ? cCantera : styleIdx === 2 ? cAccent : cCanteraWarm;
  const cornerCoords = [
    [-bW * 0.5 + pilW * 0.35, zFront],
    [bW * 0.5 - pilW * 0.35, zFront],
    [-bW * 0.5 + pilW * 0.35, zBack],
    [bW * 0.5 - pilW * 0.35, zBack],
  ];
  for (const [cx, cz] of cornerCoords) {
    gMass.cantera.addBox(cx, yBase + totalBodyH * 0.5, cz, pilW, totalBodyH, pilW + pilProj, cornerCol, { skipBottom: true });
    gMass.cantera.addBox(cx, yBase + plinthH * 0.5, cz, pilW + 0.08, plinthH, pilW + pilProj + 0.08, cDark, { aoStrength: 0.42 });
  }
  const frontPilCount = clamp(Math.floor(bW / 9.5), 0, 8);
  for (let i = 1; i <= frontPilCount; i++) {
    const px = -bW * 0.5 + (i / (frontPilCount + 1)) * bW;
    const skipsEnt = Math.abs(px - entX) < entW * 0.5 + 0.45;
    const yStart = skipsEnt ? floorY[1] : yBase;
    const pH = yRoof - yStart;
    gMass.accent.addBox(px, yStart + pH * 0.5, zFront + pilProj * 0.45, pilW * 0.72, pH, pilProj * 1.4, cornerCol, { skipBottom: true });
    gMass.accent.addBox(px, yBase + totalBodyH * 0.5, zBack - pilProj * 0.45, pilW * 0.72, totalBodyH, pilProj * 1.4, cornerCol, { skipBottom: true });
  }
  const sidePilCount = clamp(Math.floor(bD / 11.0), 0, 6);
  for (let i = 1; i <= sidePilCount; i++) {
    const pz = zBack + (i / (sidePilCount + 1)) * bD;
    gMass.accent.addBox(bW * 0.5 + pilProj * 0.45, yBase + totalBodyH * 0.5, pz, pilProj * 1.4, totalBodyH, pilW * 0.72, cornerCol, { skipBottom: true });
    gMass.accent.addBox(-bW * 0.5 - pilProj * 0.45, yBase + totalBodyH * 0.5, pz, pilProj * 1.4, totalBodyH, pilW * 0.72, cornerCol, { skipBottom: true });
  }

  // Horizontal modern visor band on Style 0 / Style 3 above ground floor
  if (styleIdx === 0 || styleIdx === 3) {
    const visorD = clamp(swDepth * 0.34, 0.22, 0.62);
    gMass.accent.addBox(0, floorY[1] + 0.04, zFront + visorD * 0.45, bW + 0.16, 0.18, visorD, cDark);
  }

  // ---------------------------------------------------------------------------
  // 3. entrance_main (open walk-in lobby alcove on +Z, interior walls/ceiling/doors)
  // ---------------------------------------------------------------------------
  // Interior tiled lobby floor & stone entry threshold
  gEnt.conc.addBox(entX, yBase + 0.025, zFront - entDepth * 0.5, entW, 0.05, entDepth, cLobbyFloor, { skipBottom: true, aoStrength: 0.22 });
  gEnt.cantera.addBox(entX, yBase + 0.022, zFront + 0.06, entW + 0.22, 0.044, 0.16, cCantera, { skipBottom: true, aoStrength: 0.2 });
  // Interior side wall paneling + parota wainscoting
  const dadoH = Math.min(1.12, entH * 0.42);
  gEnt.cantera.addBox(entL + 0.045, yBase + entH * 0.5, zFront - entDepth * 0.5, 0.09, entH - 0.06, entDepth - 0.06, cLobbyWall);
  gEnt.cantera.addBox(entR - 0.045, yBase + entH * 0.5, zFront - entDepth * 0.5, 0.09, entH - 0.06, entDepth - 0.06, cLobbyWall);
  gEnt.wood.addBox(entL + 0.095, yBase + dadoH * 0.5 + 0.04, zFront - entDepth * 0.5, 0.03, dadoH, entDepth - 0.12, cParota);
  gEnt.wood.addBox(entR - 0.095, yBase + dadoH * 0.5 + 0.04, zFront - entDepth * 0.5, 0.03, dadoH, entDepth - 0.12, cParota);
  // Interior coffered ceiling + warm recessed luminaire
  gEnt.cantera.addBox(entX, yBase + entH - 0.05, zFront - entDepth * 0.5, entW, 0.10, entDepth, cLobbyWall);
  gEnt.glow.addCylinder(entX, yBase + entH - 0.12, zFront - entDepth * 0.48, 0.18, 0.18, 0.035, 10, cGlow, { capBottom: true, aoStrength: 0.05 });

  // Recessed interior back wall double doors + transom glass
  const doorZ = zAlcoveBack + 0.10;
  const doorH = Math.min(2.28, entH - 0.42);
  const doorW = clamp(entW * 0.72, 1.15, 2.20);
  const leafW = doorW * 0.5 - 0.03;
  // Back interior wall stucco surround
  gEnt.cantera.addBox(entX, yBase + entH * 0.5, zAlcoveBack + 0.04, entW - 0.04, entH - 0.06, 0.08, cLobbyWall);
  // Door jambs & header
  gEnt.wood.addBox(entX - doorW * 0.5 - 0.045, yBase + doorH * 0.5 + 0.04, doorZ, 0.09, doorH, 0.11, cParota);
  gEnt.wood.addBox(entX + doorW * 0.5 + 0.045, yBase + doorH * 0.5 + 0.04, doorZ, 0.09, doorH, 0.11, cParota);
  gEnt.wood.addBox(entX, yBase + doorH + 0.08, doorZ, doorW + 0.18, 0.09, 0.12, cParota);
  // Twin door leaves with smoked glass panels & brass handles
  for (const sgn of [-1, 1]) {
    const lx = entX + sgn * (leafW * 0.5 + 0.018);
    gEnt.wood.addBox(lx, yBase + doorH * 0.5 + 0.04, doorZ + 0.01, leafW, doorH - 0.06, 0.055, shadeColor(cParota, 1.06));
    gEnt.brass.addBox(lx, yBase + 0.22, doorZ + 0.042, leafW * 0.86, 0.22, 0.018, cBrass);
    gEnt.glassLit.addBox(lx, yBase + doorH * 0.62, doorZ + 0.04, leafW * 0.66, doorH * 0.50, 0.02, cGlassLit, { aoStrength: 0.08 });
    gEnt.brass.addCylinder(entX + sgn * 0.09, yBase + 0.90, doorZ + 0.085, 0.016, 0.016, 0.42, 6, cBrass, { aoStrength: 0.1 });
  }
  // Interior transom glazing above door
  const trH = entH - doorH - 0.22;
  if (trH > 0.18) {
    gEnt.glassLit.addBox(entX, yBase + doorH + 0.12 + trH * 0.5, doorZ, doorW, trH, 0.03, cGlassLit, { aoStrength: 0.08 });
    const trBars = clamp(Math.round(doorW / 0.45), 2, 6);
    for (let i = 1; i < trBars; i++) {
      gEnt.iron.addBox(entX - doorW * 0.5 + (i / trBars) * doorW, yBase + doorH + 0.12 + trH * 0.5, doorZ + 0.025, 0.03, trH, 0.04, cIron);
    }
  }

  // Exterior sculpted portal jambs, lintel, transom bars, marquesina canopy, sconces, plaque
  const jambW = clamp(entW * 0.085, 0.16, 0.30);
  const jambD = 0.26;
  for (const sgn of [-1, 1]) {
    const jx = entX + sgn * (entW * 0.5 + jambW * 0.45);
    gEnt.cantera.addBox(jx, yBase + entH * 0.5, zFront + jambD * 0.3, jambW, entH, jambD, cCantera, { aoStrength: 0.34 });
    gEnt.cantera.addBox(jx, yBase + 0.24, zFront + jambD * 0.34, jambW + 0.08, 0.48, jambD + 0.08, cDark, { aoStrength: 0.4 });
    gEnt.cantera.addBox(jx, yBase + entH - 0.08, zFront + jambD * 0.36, jambW + 0.10, 0.16, jambD + 0.10, shadeColor(cCantera, 1.08));
    // Wall sconce (arbotante)
    const scY = yBase + Math.min(2.15, entH * 0.72);
    const scZ = zFront + jambD * 0.8 + 0.08;
    gEnt.iron.addCylinder(jx, scY - 0.08, scZ - 0.06, 0.045, 0.055, 0.06, 8, cIron);
    gEnt.iron.addBox(jx, scY, scZ - 0.03, 0.04, 0.04, 0.10, cIron);
    gEnt.glow.addSphere(jx, scY + 0.09, scZ + 0.02, 0.075, 0.105, 0.075, 6, 8, cGlow, { aoStrength: 0.05 });
  }
  // Lintel + cantilevered marquesina canopy
  gEnt.cantera.addBox(entX, yBase + entH + 0.11, zFront + 0.10, entW + jambW * 2.2, 0.22, 0.34, cCantera);
  const canopyD = clamp(swDepth * 0.46, 0.32, 0.86);
  gEnt.iron.addBox(entX, yBase + entH + 0.19, zFront + canopyD * 0.5, entW + jambW * 2.6, 0.10, canopyD, cIron);
  gEnt.wood.addBox(entX, yBase + entH + 0.13, zFront + canopyD * 0.48, entW + jambW * 2.2, 0.04, canopyD * 0.88, cParota);
  for (const sgn of [-1, 1]) {
    const tx = entX + sgn * (entW * 0.5 + jambW * 0.45);
    gEnt.iron.addTube(
      [[tx, yBase + entH + 0.52, zFront + 0.04], [tx, yBase + entH + 0.22, zFront + canopyD * 0.82]],
      0.018, 6, cIron, { aoStrength: 0.2 }
    );
  }
  // Exterior brass address plaque on right jamb
  gEnt.brass.addBox(entX + entW * 0.5 + jambW * 0.45, yBase + 1.56, zFront + jambD * 0.82, Math.min(0.20, jambW * 0.82), 0.14, 0.03, cBrass);
  // Open front upper transom grille bar (does not block walk-in opening)
  const frontTrY = yBase + entH - 0.36;
  gEnt.iron.addBox(entX, frontTrY, zFront - 0.02, entW, 0.045, 0.05, cIron);
  const fTrN = clamp(Math.round(entW / 0.52), 2, 6);
  for (let i = 1; i < fTrN; i++) {
    gEnt.iron.addBox(entX - entW * 0.5 + (i / fTrN) * entW, frontTrY + 0.16, zFront - 0.02, 0.03, 0.28, 0.04, cIron);
  }

  const targetLo = SHARD.targetTris.min + 400;
  const targetHi = Math.min(SHARD.targetTris.max - 1200, SHARD.targetTris.min + 4500);
  const goalTris = Math.min(targetHi - 250, targetLo + 550);

  // ---------------------------------------------------------------------------
  // 4. facade_windows (all 4 facades, recessed reveals, mullions, balconies)
  // ---------------------------------------------------------------------------
  const balconySpecs = []; // track placed balconies for adaptive baluster pass
  const windowSpecs = [];  // track windows for adaptive shutter/louver pass

  function addWindow(cx, cy, cz, w, h, side, hasBalcony, isStorefront, isLit) {
    if (countSceneTris(scene) + 230 > targetHi - 1400) return;
    const isX = side === "px" || side === "nx";
    const sgn = (side === "pz" || side === "px") ? 1 : -1;
    const place = (lx, ly, lz, sx, sy, sz, mb, col, opts = {}) => {
      if (isX) mb.addBox(cx + lz * sgn, cy + ly, cz + lx * sgn, sz, sy, sx, col, opts);
      else mb.addBox(cx + lx * sgn, cy + ly, cz + lz * sgn, sx, sy, sz, col, opts);
    };

    const gMb = isLit ? gWin.glassLit : gWin.glass;
    const gCol = isLit ? cGlassLit : cGlass;
    const frameT = 0.065;
    const frameD = 0.14;
    // Recessed glass pane sits slightly proud of wall plane with frame & lintel projecting outward
    place(0, 0, 0.02, Math.max(0.2, w - 0.08), Math.max(0.2, h - 0.08), 0.04, gMb, gCol, { aoStrength: 0.12 });
    // Outer frame rails
    place(-w * 0.5 + frameT * 0.5, 0, 0.045, frameT, h, frameD, gWin.iron, cIron);
    place(w * 0.5 - frameT * 0.5, 0, 0.045, frameT, h, frameD, gWin.iron, cIron);
    place(0, h * 0.5 - frameT * 0.5, 0.045, w, frameT, frameD, gWin.iron, cIron);
    place(0, -h * 0.5 + frameT * 0.5, 0.045, w, frameT, frameD, gWin.iron, cIron);
    // Mullions
    place(0, 0, 0.055, 0.04, h - frameT, 0.05, gWin.iron, cIron);
    if (!isStorefront) {
      place(0, h * 0.12, 0.055, w - frameT, 0.04, 0.05, gWin.iron, cIron);
    } else {
      // Ground-floor protective bars / transom
      place(0, h * 0.28, 0.06, w - frameT, 0.045, 0.06, gWin.iron, cIron);
    }
    // Stone reveal sill & header hood
    const hoodCol = styleIdx === 1 ? cCantera : cAccent;
    place(0, h * 0.5 + 0.08, 0.10, w + 0.22, 0.14, 0.22, gWin.cantera, hoodCol);
    place(0, -h * 0.5 - 0.06, 0.09, w + 0.18, 0.11, 0.20, gWin.cantera, cCantera);
    // Flanking jamb trims
    place(-w * 0.5 - 0.055, 0, 0.075, 0.11, h + 0.04, 0.14, gWin.cantera, cCantera);
    place(w * 0.5 + 0.055, 0, 0.075, 0.11, h + 0.04, 0.14, gWin.cantera, cCantera);

    if (hasBalcony && !isStorefront && countSceneTris(scene) + 96 <= targetHi - 1400) {
      const balD = clamp(Math.min(bW, bD) * 0.055, 0.24, 0.52);
      const balW = w + 0.34;
      const railH = Math.min(0.92, h * 0.58);
      const floorOff = -h * 0.5 - 0.09;
      place(0, floorOff, balD * 0.5, balW, 0.12, balD, gWin.cantera, cCantera);
      // Corbel brackets underneath balcony slab
      for (const s of [-1, 1]) {
        place(s * (balW * 0.34), floorOff - 0.13, balD * 0.36, 0.12, 0.16, balD * 0.68, gWin.cantera, cDark);
      }
      // Top & bottom iron rails + corner posts + initial balusters
      place(0, floorOff + railH, balD - 0.05, balW - 0.06, 0.045, 0.045, gWin.iron, cIron);
      place(0, floorOff + 0.13, balD - 0.05, balW - 0.06, 0.035, 0.035, gWin.iron, cIron);
      for (const s of [-1, 1]) {
        place(s * (balW * 0.5 - 0.05), floorOff + railH * 0.5 + 0.05, balD - 0.05, 0.05, railH, 0.05, gWin.iron, cIron);
        place(s * (balW * 0.5 - 0.05), floorOff + railH, balD * 0.5, 0.045, 0.045, balD, gWin.iron, cIron);
      }
      balconySpecs.push({ cx, cy: cy + floorOff + 0.13, cz, balW, balD, railH: railH - 0.13, side });
    }
    windowSpecs.push({ cx, cy, cz, w, h, side, hasBalcony, isStorefront });
  }

  function populateFacade(side, spanLen, faceCoord, maxBays, isFront) {
    const margin = Math.max(0.65, pilW * 1.15);
    const usable = spanLen - margin * 2;
    if (usable < 1.2 || maxBays < 1) return;
    const bays = clamp(Math.floor(usable / (spanLen > 35 ? 6.5 : 3.2)), 1, maxBays);
    const bayStep = usable / bays;
    const winW = clamp(bayStep * 0.58, 0.85, spanLen > 45 ? 6.4 : Math.min(2.8, spanLen * 0.28));

    for (let f = 0; f < floorCount; f++) {
      const fY = floorY[f];
      const fH = floorH[f];
      const topSetback = (styleIdx === 2 && f === floorCount - 1 && floorCount >= 3 && bD >= 8.5) ? clamp(bD * 0.09, 0.55, 1.45) : 0;
      const effFace = side === "pz" ? faceCoord - topSetback : faceCoord;
      const isGF = f === 0;
      const winH = isGF ? clamp(fH * 0.62, 1.65, 2.55) : clamp(fH * 0.56, 1.25, 2.05);
      const winCY = fY + (isGF ? fH * 0.48 : fH * 0.54);

      for (let b = 0; b < bays; b++) {
        const u = -usable * 0.5 + (b + 0.5) * bayStep;
        if (isFront && isGF && Math.abs(u - entX) < entW * 0.5 + winW * 0.5 + 0.32) continue;
        const isLit = rng() < (isGF ? 0.48 : 0.28);
        const hasBal = !isGF && (isFront ? (styleIdx !== 0 || b % 2 === 0) : (styleIdx === 1 && b % 2 === 0 && bays >= 2));
        if (side === "pz") addWindow(u, winCY, effFace, winW, winH, side, hasBal, isGF, isLit);
        else if (side === "nz") addWindow(u, winCY, effFace, winW, winH, side, false, false, isLit);
        else if (side === "px") addWindow(effFace, winCY, u, winW, winH, side, hasBal && b % 2 === 0, false, isLit);
        else addWindow(effFace, winCY, u, winW, winH, side, hasBal && b % 2 === 0, false, isLit);
      }
    }
  }

  const baseSoFar = countSceneTris(scene);
  const roofEstTris = 1850;
  const winBudget = Math.max(1200, (goalTris - 1500) - baseSoFar - roofEstTris);
  const maxTotalWins = Math.max(4, Math.floor(winBudget / 172));
  const maxBaysPerFloor = Math.max(4, Math.floor(maxTotalWins / floorCount));
  const fMaxBays = clamp(Math.floor(maxBaysPerFloor * 0.36), 2, 9);
  const bMaxBays = clamp(Math.floor(maxBaysPerFloor * 0.26), 1, 7);
  const sMaxBays = clamp(Math.floor(maxBaysPerFloor * 0.19), 1, 6);

  populateFacade("pz", bW, zFront, fMaxBays, true);
  populateFacade("nz", bW, zBack, bMaxBays, false);
  populateFacade("px", bD, bW * 0.5, sMaxBays, false);
  populateFacade("nx", bD, -bW * 0.5, sMaxBays, false);

  // ---------------------------------------------------------------------------
  // 5. azotea_roof (parapet, coping, tinaco(s), pergola, solar heater, bulkhead)
  // ---------------------------------------------------------------------------
  const yParTop = yRoof + parapetH;
  // Roof slab deck
  gRoof.conc.addBox(0, yRoof - 0.08, zCenter, bW - parapetThick * 0.5, 0.16, bD - parapetThick * 0.5, shadeColor(cCurb, 0.88), { skipBottom: true });
  // 4-sided raised parapet wall + coping cap
  gRoof.wall.addBox(0, yRoof + parapetH * 0.5, zFront - parapetThick * 0.5, bW, parapetH, parapetThick, cWall);
  gRoof.wall.addBox(0, yRoof + parapetH * 0.5, zBack + parapetThick * 0.5, bW, parapetH, parapetThick, cWall);
  gRoof.wall.addBox(bW * 0.5 - parapetThick * 0.5, yRoof + parapetH * 0.5, zCenter, parapetThick, parapetH, Math.max(0.2, bD - parapetThick * 2), cWall);
  gRoof.wall.addBox(-bW * 0.5 + parapetThick * 0.5, yRoof + parapetH * 0.5, zCenter, parapetThick, parapetH, Math.max(0.2, bD - parapetThick * 2), cWall);

  const copH = 0.12;
  const copOver = 0.08;
  gRoof.cantera.addBox(0, yParTop + copH * 0.5, zFront - parapetThick * 0.5, bW + copOver * 2, copH, parapetThick + copOver * 2, cCantera);
  gRoof.cantera.addBox(0, yParTop + copH * 0.5, zBack + parapetThick * 0.5, bW + copOver * 2, copH, parapetThick + copOver * 2, cCantera);
  gRoof.cantera.addBox(bW * 0.5 - parapetThick * 0.5, yParTop + copH * 0.5, zCenter, parapetThick + copOver * 2, copH, bD + copOver * 2, cCantera);
  gRoof.cantera.addBox(-bW * 0.5 + parapetThick * 0.5, yParTop + copH * 0.5, zCenter, parapetThick + copOver * 2, copH, bD + copOver * 2, cCantera);

  const maxRoofAddH = Math.max(1.15, yMaxCap - yRoof);
  const roofInnerW = Math.max(1.8, bW - parapetThick * 2.4);
  const roofInnerD = Math.max(1.8, bD - parapetThick * 2.4);

  // Tinaco water tank(s) with authentic ribbed lathe profile + stand + piping
  const tinCount = (bW > 18 || bD > 18) ? 2 : 1;
  const tinR = clamp(Math.min(roofInnerW, roofInnerD) * 0.11, 0.36, 0.58);
  const tinStandH = clamp(maxRoofAddH * 0.28, 0.32, 0.65);
  const tinBodyH = clamp(maxRoofAddH - tinStandH - 0.12, 0.72, 1.25);
  const tinProf = [
    [0, 0], [tinR * 0.90, 0], [tinR, 0.05],
    [tinR, tinBodyH * 0.22], [tinR * 1.05, tinBodyH * 0.26], [tinR * 1.05, tinBodyH * 0.31], [tinR, tinBodyH * 0.35],
    [tinR, tinBodyH * 0.58], [tinR * 1.05, tinBodyH * 0.62], [tinR * 1.05, tinBodyH * 0.67], [tinR, tinBodyH * 0.71],
    [tinR, tinBodyH * 0.80], [tinR * 0.80, tinBodyH * 0.91], [tinR * 0.34, tinBodyH * 0.93],
    [tinR * 0.34, tinBodyH * 0.99], [tinR * 0.37, tinBodyH], [0, tinBodyH],
  ];
  for (let i = 0; i < tinCount; i++) {
    const tx = -roofInnerW * 0.28 + i * (tinR * 2.65);
    const tz = zBack + parapetThick * 1.4 + tinR + 0.35;
    if (tx + tinR > roofInnerW * 0.48 || tz + tinR > zFront - parapetThick * 1.2) continue;
    gRoof.conc.addBox(tx, yRoof + tinStandH * 0.5, tz, tinR * 1.75, tinStandH, tinR * 1.75, shadeColor(cDark, 1.15), { skipBottom: true });
    gRoof.iron.addLathe(tx, yRoof + tinStandH, tz, tinProf, 14, cTinaco, { aoStrength: 0.24 });
    gRoof.brass.addTube(
      [[tx + tinR * 0.88, yRoof + tinStandH + 0.14, tz], [tx + tinR * 1.22, yRoof + tinStandH + 0.14, tz], [tx + tinR * 1.22, yRoof + 0.04, tz]],
      0.032, 6, cMetal, { aoStrength: 0.2 }
    );
  }

  // Rooftop Pergola with parota slats
  const pergW = clamp(roofInnerW * 0.42, 1.4, 5.2);
  const pergD = clamp(roofInnerD * 0.44, 1.4, 4.4);
  const pergH = clamp(maxRoofAddH - 0.14, 1.15, 2.15);
  const pergX = clamp(roofInnerW * 0.20, -roofInnerW * 0.5 + pergW * 0.5 + 0.1, roofInnerW * 0.5 - pergW * 0.5 - 0.1);
  const pergZ = clamp(zCenter + roofInnerD * 0.14, zBack + parapetThick + pergD * 0.5 + 0.1, zFront - parapetThick - pergD * 0.5 - 0.1);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      gRoof.wood.addBox(pergX + sx * (pergW * 0.5 - 0.08), yRoof + pergH * 0.5, pergZ + sz * (pergD * 0.5 - 0.08), 0.12, pergH, 0.12, cParota, { skipBottom: true });
    }
    gRoof.wood.addBox(pergX + sx * (pergW * 0.5 - 0.08), yRoof + pergH, pergZ, 0.12, 0.14, pergD, cParota);
  }
  const slatCount = clamp(Math.round(pergD / 0.36), 4, 16);
  for (let i = 0; i < slatCount; i++) {
    const sz = pergZ - pergD * 0.46 + (slatCount === 1 ? 0 : (i / (slatCount - 1)) * pergD * 0.92);
    gRoof.wood.addBox(pergX, yRoof + pergH + 0.09, sz, pergW + 0.22, 0.075, 0.09, shadeColor(cParota, 1.08));
  }

  // Solar water heater or HVAC condenser unit on roof
  const shX = -roofInnerW * 0.22;
  const shZ = zCenter + roofInnerD * 0.12;
  if (Math.abs(shX - pergX) > (pergW * 0.5 + 0.65) || Math.abs(shZ - pergZ) > (pergD * 0.5 + 0.65)) {
    const shH = Math.min(0.95, maxRoofAddH * 0.62);
    gRoof.accent.addBox(shX, yRoof + shH * 0.42, shZ, 1.25, shH * 0.84, 0.78, cMetal, { skipBottom: true });
    gRoof.iron.addCylinder(shX - 0.30, yRoof + shH * 0.84, shZ, 0.22, 0.22, 0.14, 10, cIron);
    gRoof.iron.addCylinder(shX + 0.30, yRoof + shH * 0.84, shZ, 0.22, 0.22, 0.14, 10, cIron);
  }

  // Stair/elevator bulkhead for taller or wide blocks
  if (floorCount >= 3 && bW >= 12 && bD >= 10) {
    const bhW = clamp(bW * 0.16, 2.2, 4.2);
    const bhD = clamp(bD * 0.16, 2.2, 4.0);
    const bhH = clamp(maxRoofAddH - 0.15, 1.25, 2.15);
    const bhX = -roofInnerW * 0.24;
    const bhZ = zBack + parapetThick + bhD * 0.5 + 1.4;
    if (bhZ + bhD * 0.5 < zFront - parapetThick - 0.4) {
      gRoof.wall.addBox(bhX, yRoof + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(cWall, 0.94), { skipBottom: true });
      gRoof.cantera.addBox(bhX, yRoof + bhH + 0.06, bhZ, bhW + 0.18, 0.12, bhD + 0.18, cCantera);
    }
  }

  // Decorative terracotta tile skirt over front parapet edge on colonial/brick styles
  if (styleIdx === 1 || styleIdx === 2) {
    gRoof.tile.addPitchedTileRoof(0, yParTop + 0.04, zFront - parapetThick * 0.5 - 0.15, bW + 0.12, 0.32, Math.min(1.1, bD * 0.2), cTile, {
      ridgeAlong: "x",
      overhang: 0.12,
      tilePitch: 0.52,
      maxCourses: 18,
      gableWalls: false,
      thickness: 0.08,
    });
  }

  // ---------------------------------------------------------------------------
  // 6. ADAPTIVE TRIANGLE BUDGET ENGINE (lean shared-vertex cylinders & spheres!)
  // ---------------------------------------------------------------------------

  // Pass A: Turned cylindrical wrought-iron balusters on every placed balcony
  if (countSceneTris(scene) < goalTris) {
    for (const bal of balconySpecs) {
      if (countSceneTris(scene) >= goalTris) break;
      const isX = bal.side === "px" || bal.side === "nx";
      const sgn = (bal.side === "pz" || bal.side === "px") ? 1 : -1;
      const nBal = clamp(Math.floor((bal.balW - 0.18) / 0.14), 5, 16);
      for (let i = 1; i < nBal; i++) {
        if (countSceneTris(scene) >= goalTris) break;
        const off = -bal.balW * 0.5 + 0.08 + (i / nBal) * (bal.balW - 0.16);
        const bx = isX ? bal.cx + (bal.balD - 0.05) * sgn : bal.cx + off * sgn;
        const bz = isX ? bal.cz + off * sgn : bal.cz + (bal.balD - 0.05) * sgn;
        gWin.iron.addCylinder(bx, bal.cy, bz, 0.015, 0.015, bal.railH, 6, cIron, { capTop: false, capBottom: false, aoStrength: 0.22 });
        if (i % 2 === 0 && countSceneTris(scene) < goalTris) {
          gWin.brass.addSphere(bx, bal.cy + bal.railH * 0.5, bz, 0.025, 0.032, 0.025, 4, 6, cBrass, { aoStrength: 0.15 });
        }
      }
    }
  }

  // Pass B: Louvered parota shutters / cylindrical brise-soleil rods beside windows
  if (countSceneTris(scene) < goalTris) {
    for (const ws of windowSpecs) {
      if (countSceneTris(scene) >= goalTris) break;
      if (ws.isStorefront) continue;
      const isX = ws.side === "px" || ws.side === "nx";
      const sgn = (ws.side === "pz" || ws.side === "px") ? 1 : -1;
      const nSlats = 8;
      for (const sideSgn of [-1, 1]) {
        if (countSceneTris(scene) >= goalTris) break;
        const sXOff = sideSgn * (ws.w * 0.5 + 0.18);
        for (let k = 0; k < nSlats; k++) {
          if (countSceneTris(scene) >= goalTris) break;
          const sy = ws.cy - ws.h * 0.42 + (k / (nSlats - 1)) * ws.h * 0.84;
          const px = isX ? ws.cx + 0.09 * sgn : ws.cx + sXOff * sgn;
          const pz = isX ? ws.cz + sXOff * sgn : ws.cz + 0.09 * sgn;
          gWin.wood.addCylinder(px, sy, pz, 0.018, 0.018, 0.16, 6, cParota, { capTop: false, capBottom: false, aoStrength: 0.2 });
        }
      }
    }
  }

  // Pass C: Sidewalk terracotta macetones (lathed pots + multi-lobe olive shrubs)
  const potProfile = [
    [0, 0], [0.16, 0], [0.19, 0.12], [0.24, 0.36],
    [0.27, 0.40], [0.27, 0.46], [0.22, 0.46], [0.21, 0.38], [0, 0.38],
  ];
  if (countSceneTris(scene) < goalTris && swDepth >= 0.85) {
    const potCount = clamp(Math.floor(bW / 2.2), 2, 12);
    const potZ = zFront + Math.min(0.42, swDepth * 0.36);
    for (let i = 0; i < potCount; i++) {
      if (countSceneTris(scene) >= goalTris) break;
      const px = -bW * 0.44 + (potCount === 1 ? bW * 0.44 : (i / (potCount - 1)) * bW * 0.88);
      if (Math.abs(px - entX) < entW * 0.5 + 0.48) continue;
      gBanq.tile.addLathe(px, 0.158, potZ, potProfile, 10, cTile, { aoStrength: 0.28 });
      gBanq.wood.addCylinder(px, 0.50, potZ, 0.04, 0.028, 0.34, 6, cParota);
      gBanq.foliage.addSphere(px, 0.90, potZ, 0.24, 0.20, 0.24, 6, 8, cFoliage, { aoStrength: 0.28 });
      gBanq.foliage.addSphere(px + 0.12, 0.84, potZ + 0.06, 0.14, 0.13, 0.14, 5, 8, shadeColor(cFoliage, 1.08), { aoStrength: 0.24 });
    }
  }

  // Pass D: Terracotta half-round coping barrel-tile accents along front parapet edge
  if (countSceneTris(scene) < goalTris) {
    const nTiles = clamp(Math.floor(bW / 0.32), 8, 90);
    for (let i = 0; i < nTiles; i++) {
      if (countSceneTris(scene) >= goalTris) break;
      const tx = -bW * 0.48 + (nTiles === 1 ? 0 : (i / (nTiles - 1)) * bW * 0.96);
      const tCol = shadeColor(i % 2 === 0 ? cTile : cTileDark, 0.95 + (i % 3) * 0.04);
      gRoof.tile.addSphere(tx, yParTop + copH + 0.06, zFront - parapetThick * 0.5, 0.085, 0.065, parapetThick * 0.46, 5, 8, tCol, { aoStrength: 0.22 });
    }
  }

  // Pass E: Rooftop azotea celosia lattice rods & olive garden planters (scales cleanly to ANY targetTris!)
  const gardenStep = Math.max(0.75, Math.min(1.6, roofInnerW / 6));
  const gardenCols = clamp(Math.floor(roofInnerW / gardenStep), 2, 16);
  const gardenRows = clamp(Math.floor(roofInnerD / gardenStep), 2, 16);
  let gIdx = 0;
  while (countSceneTris(scene) < goalTris && gIdx < 480) {
    const col = gIdx % gardenCols;
    const row = Math.floor(gIdx / gardenCols) % gardenRows;
    const layer = Math.floor(gIdx / (gardenCols * gardenRows));
    gIdx++;
    const gx = -roofInnerW * 0.44 + (gardenCols === 1 ? 0 : (col / (gardenCols - 1)) * roofInnerW * 0.88);
    const gz = zBack + parapetThick * 1.6 + (gardenRows === 1 ? roofInnerD * 0.5 : (row / (gardenRows - 1)) * roofInnerD * 0.82);
    const shiftX = (layer % 3) * 0.19 - 0.19;
    const shiftZ = (Math.floor(layer / 3) % 3) * 0.19 - 0.19;
    const px = clamp(gx + shiftX, -roofInnerW * 0.44, roofInnerW * 0.44);
    const pz = clamp(gz + shiftZ, zBack + parapetThick * 1.4, zFront - parapetThick * 1.4);

    if (layer === 0) {
      // Decorative terracotta azotea garden planter + layered olive shrub cluster
      gRoof.tile.addLathe(px, yRoof, pz, potProfile, 10, shadeColor(cTile, 0.96 + (gIdx % 3) * 0.04), { aoStrength: 0.28 });
      gRoof.foliage.addSphere(px, yRoof + 0.58, pz, 0.22, 0.18, 0.22, 6, 10, shadeColor(cFoliage, 0.92 + (gIdx % 4) * 0.05), { aoStrength: 0.25 });
      if (countSceneTris(scene) < goalTris) {
        gRoof.foliage.addSphere(px + 0.10, yRoof + 0.68, pz - 0.07, 0.15, 0.13, 0.15, 5, 8, shadeColor(cFoliage, 1.06), { aoStrength: 0.22 });
      }
    } else if (layer % 2 === 1) {
      // Sculpted parapet-side terracotta roof urn / stacked barrel tiles
      const rShift = 0.07 + ((gIdx % 5) * 0.015);
      const urY = yRoof + 0.02 + Math.min(0.4, (layer - 1) * 0.08);
      gRoof.tile.addSphere(px, urY + rShift, pz, rShift * 1.25, rShift * 0.85, rShift * 1.25, 6, 10, shadeColor(cTileDark, 0.95 + (gIdx % 3) * 0.05), { aoStrength: 0.22 });
    } else {
      // Low bronze lantern finials / sculptural celosia spheres inside roof terrace
      const spY = yRoof + 0.16 + ((layer % 4) * 0.12);
      gRoof.brass.addSphere(px, Math.min(yRoof + maxRoofAddH - 0.25, spY), pz, 0.09, 0.09, 0.09, 6, 10, shadeColor(cCanteraWarm, 0.95 + (gIdx % 3) * 0.05), { aoStrength: 0.2 });
    }
  }

  // Final guarantee pass if a massive shard still needs more tris (shared-vertex spheres along azotea spine)
  let eIdx = 0;
  while (countSceneTris(scene) < targetLo + 80 && eIdx < 400) {
    const fx = -roofInnerW * 0.42 + ((eIdx * 0.37) % 1.0) * roofInnerW * 0.84;
    const fz = zBack + parapetThick * 1.5 + (((eIdx * 0.6180339) % 1.0) * (roofInnerD * 0.80));
    gRoof.tile.addSphere(fx, yRoof + 0.18 + (eIdx % 5) * 0.09, fz, 0.11, 0.085, 0.11, 6, 10, shadeColor(cTile, 0.92 + (eIdx % 4) * 0.04), { aoStrength: 0.22 });
    eIdx++;
  }

  const outGlb = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(outGlb);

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
    uiAccentHex: uiAccent,
    parts: SHARD.requiredParts.slice(),
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };
  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  return { stats, manifest };
}

export function build() {
  return buildScene();
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log(SHARD.id, "built:", res.stats.triangles, "tris,", res.stats.kb, "KB, minY=" + res.stats.bboxMin[1]);
}
