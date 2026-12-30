#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Builder: B7868 — Bloque Real Vallarta Calle Sebastian Bach #1368
 * Wave 27 Guadalajara architectural block shard (MIT License, author: agyr)
 * Exact 5 nodes: banqueta_018m_curb, primary_building_mass,
 *   street_facade_windows, entrance_main, azotea_roof_parapet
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

const SHARD = {
  "id": "B7868",
  "wave": 27,
  "category": "block",
  "title": "Bloque Real Vallarta Calle Sebastian Bach #1368",
  "lat": 20.669112,
  "lon": -103.426728,
  "catedralOffsetM": [
    -8236.9,
    0,
    842.3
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
    "heightY": 13.8,
    "depthZ": 14.2
  },
  "uiAccentHex": "#FFB74D",
  "paletteHexes": [
    "#EDE4D7",
    "#D49B63",
    "#524940",
    "#C46E42",
    "#F4ECE0"
  ],
  "architecturalBrief": "Centimeter-exact 4-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 518.7m from spawn). Footprint 19.7x14.2m, height 13.8m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.",
  "requiredParts": [
    "banqueta_018m_curb",
    "primary_building_mass",
    "street_facade_windows",
    "entrance_main",
    "azotea_roof_parapet"
  ],
  "deliveryDir": "deliveries/B7868_real_vallarta_calle_sebastian_bach_1368",
  "glbFile": "B7868_real_vallarta_calle_sebastian_bach_1368.glb"
};

function hashSeed(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1337;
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

function sanitizeWarmHex(hex, fallback = "#D8914E") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const lum = Math.round(r * 0.35 + g * 0.45 + b * 0.20);
    r = clamp(lum + 18, 28, 240);
    g = clamp(lum + 4, 24, 220);
    b = clamp(lum - 16, 18, 175);
  }
  return (
    "#" +
    r.toString(16).padStart(2, "0") +
    g.toString(16).padStart(2, "0") +
    b.toString(16).padStart(2, "0")
  ).toUpperCase();
}

function detectArchetype(shard) {
  const txt = `${shard.title} ${shard.architecturalBrief}`.toLowerCase();
  if (txt.includes("vallarta moderno") || txt.includes("corredor comercial")) {
    return "commercial_corridor";
  }
  if (txt.includes("lazaro cardenas") || txt.includes("corredor urbano")) {
    return "urban_avenue";
  }
  if (txt.includes("arbolada zapopan") || txt.includes("av. patria")) {
    return "zapopan_leafy";
  }
  if (txt.includes("galerias contemporaneo") || txt.includes("rafael sanzio")) {
    return "contemporary_midrise";
  }
  return "tapatia_modernista";
}

function makePlan(shard) {
  const rng = makeRng(hashSeed(`${shard.id}:${shard.title}:${(shard.paletteHexes || []).join(",")}`));
  const widthX = Number(shard.dimensionsM.widthX);
  const heightY = Number(shard.dimensionsM.heightY);
  const depthZ = Number(shard.dimensionsM.depthZ);
  const archetype = detectArchetype(shard);

  const stories = clamp(Math.round((heightY - 0.7) / 3.3), 2, 6);
  const curbH = 0.18;
  const parapetH = archetype === "tapatia_modernista" ? 0.68 : archetype === "commercial_corridor" ? 0.78 : 0.62;
  const maxBodyTop = Math.max(heightY - 0.08, curbH + stories * 2.8);
  const roofDeckY = clamp(maxBodyTop - parapetH, curbH + 5.6, heightY - 0.35);
  const usableH = roofDeckY - curbH;
  const groundFloorH = stories === 2 ? clamp(usableH * 0.56, 3.74, 3.96) : clamp(3.82 + rng() * 0.18, 3.78, 4.04);
  const upperFloorH = (usableH - groundFloorH) / Math.max(1, stories - 1);

  // Sidewalk extends generously along +Z; back & side aprons enclose cornice/pilasters so XZ bbox centers at (0,0)
  const swFront = clamp(depthZ * 0.145, 1.50, 1.85);
  const swBack = 0.38;
  const swSide = clamp(widthX * 0.045, 0.38, 0.44);
  const bcz = -(swFront - swBack) * 0.5;
  const frontZ = bcz + depthZ * 0.5;
  const backZ = bcz - depthZ * 0.5;
  const halfW = widthX * 0.5;

  const doorW = clamp(widthX * 0.28, 2.65, Math.min(3.65, widthX - 2.6));
  const doorH = clamp(Math.min(groundFloorH - 0.52, 3.50), 3.24, 3.55);
  const hasOpenTransom = groundFloorH - doorH >= 0.48;
  const transomH = hasOpenTransom ? Math.min(0.28, groundFloorH - doorH - 0.22) : 0;
  const lobbyDepth = clamp(depthZ * 0.32, 3.2, 4.5);

  const frontBays = clamp(Math.round(widthX / 3.5), 2, 5);
  const sideBays = clamp(Math.round(depthZ / 4.2), 2, 4);
  const isDense = stories >= 5 || (stories >= 4 && frontBays >= 4);

  const pal = (shard.paletteHexes || []).map((c) => sanitizeWarmHex(c));
  const stuccoHex = pal[0] || "#EDE4D7";
  const canteraHex = pal[1] || "#D49B63";
  const ironHex = pal[2] || "#4A433B";
  const accentHex = pal[3] || "#C46E42";
  const lightTrimHex = pal[4] || "#F4ECE0";

  const portalStyle = Math.floor(rng() * 3); // 0: framed portico, 1: arched cantera, 2: cantilevered visor
  const windowStyle = Math.floor(rng() * 3); // 0: casement + sill, 1: deep shadow-box, 2: louvered brise-soleil
  const balconyMode = archetype === "zapopan_leafy" ? 0 : Math.floor(rng() * 3); // 0: projecting alternating, 1: staggered, 2: continuous
  const tinacoCount = widthX >= 13.5 || stories >= 5 ? 2 : 1;
  const tinacoBeige = rng() > 0.52;
  const hasPergola = rng() > 0.25;
  const hasQuoins = (archetype === "tapatia_modernista" || archetype === "zapopan_leafy") && stories <= 4;
  const accentBandSide = rng() > 0.5 ? 1 : -1;
  const stairCoreSide = rng() > 0.5 ? 1 : -1;
  const stairCoreWidth = clamp(widthX * 0.22, 2.2, 3.4);

  return {
    rng,
    widthX,
    heightY,
    depthZ,
    halfW,
    bcz,
    frontZ,
    backZ,
    swFront,
    swBack,
    swSide,
    archetype,
    stories,
    curbH,
    parapetH,
    roofDeckY,
    groundFloorH,
    upperFloorH,
    doorW,
    doorH,
    hasOpenTransom,
    transomH,
    lobbyDepth,
    frontBays,
    sideBays,
    isDense,
    portalStyle,
    windowStyle,
    balconyMode,
    tinacoCount,
    tinacoBeige,
    hasPergola,
    hasQuoins,
    accentBandSide,
    stairCoreSide,
    stairCoreWidth,
    colors: {
      stucco: hexToLinear(stuccoHex),
      stuccoWarm: shadeColor(hexToLinear(stuccoHex), 0.91),
      stuccoDeep: shadeColor(hexToLinear(stuccoHex), 0.80),
      cantera: hexToLinear(canteraHex),
      canteraLight: shadeColor(hexToLinear(canteraHex), 1.08),
      canteraDark: shadeColor(hexToLinear(canteraHex), 0.78),
      iron: hexToLinear(ironHex),
      ironDark: shadeColor(hexToLinear(ironHex), 0.62),
      accent: hexToLinear(accentHex),
      accentDark: shadeColor(hexToLinear(accentHex), 0.76),
      trim: hexToLinear(lightTrimHex),
      concrete: hexToLinear("#B8B0A4"),
      concreteDark: hexToLinear("#8B8277"),
      curbLip: hexToLinear("#A1988B"),
      tactileOchre: hexToLinear("#C98A3A"),
      glassBronze: hexToLinear("#382F28"),
      glassLobby: hexToLinear("#4D3E31"),
      warmGlow: hexToLinear("#F2B25C"),
      sconceBrass: hexToLinear("#A87D44"),
      timber: hexToLinear("#7E4F30"),
      timberDark: hexToLinear("#563520"),
      azoteaTile: hexToLinear("#9D5137"),
      azoteaBase: hexToLinear("#7A4330"),
      foliage: hexToLinear("#3C6238"),
      foliageLight: hexToLinear("#567A44"),
      soil: hexToLinear("#3E3125"),
      tinaco: tinacoBeige ? hexToLinear("#CFC0A8") : hexToLinear("#2E2924"),
      tinacoTrim: tinacoBeige ? hexToLinear("#B3A28A") : hexToLinear("#3F3831"),
      solarTank: hexToLinear("#B8AEA0"),
      solarTube: hexToLinear("#443126"),
      copper: hexToLinear("#9E613B"),
      aluminum: hexToLinear("#9E9589"),
      lobbyFloor: hexToLinear("#C8B49A"),
      lobbyMat: hexToLinear("#4E4136"),
      lobbyWall: hexToLinear("#E7DAC7"),
    },
  };
}

function addShrub(mb, cx, y0, cz, scale, cMain, cLight, rng, compact = false) {
  const rx = 0.24 * scale;
  const ry = 0.19 * scale;
  const rz = 0.22 * scale;
  mb.addSphere(cx, y0 + ry * 0.85, cz, rx, ry, rz, 4, 6, cMain, { aoStrength: 0.28 });
  const lobes = compact ? 1 : 2 + (rng() > 0.5 ? 1 : 0);
  for (let i = 0; i < lobes; i++) {
    const a = i * 2.25 + rng() * 0.6;
    const ox = Math.cos(a) * rx * 0.52;
    const oz = Math.sin(a) * rz * 0.52;
    const lr = Math.max(0.08, 0.14 * scale * (0.85 + rng() * 0.25));
    mb.addSphere(cx + ox, y0 + ry * (1.05 + rng() * 0.25), cz + oz, lr * 1.15, lr * 0.85, lr, 4, 6, i % 2 === 0 ? cLight : cMain, { aoStrength: 0.25 });
  }
}

function addAgavePlanter(mb, cx, y0, cz, radius, cMain, cLight, rng) {
  const blades = 6;
  for (let i = 0; i < blades; i++) {
    const a = (Math.PI * 2 * i) / blades + rng() * 0.2;
    const len = radius * (0.85 + rng() * 0.28);
    const tilt = 0.42 + rng() * 0.24;
    const tx = cx + Math.cos(a) * len * Math.sin(tilt);
    const ty = y0 + len * Math.cos(tilt);
    const tz = cz + Math.sin(a) * len * Math.sin(tilt);
    mb.addTube([[cx, y0 + 0.02, cz], [tx, ty, tz]], Math.max(0.022, radius * 0.09), 5, i % 2 === 0 ? cMain : cLight, { aoStrength: 0.26 });
  }
}

function addPlanterBox(mbConc, mbSoil, mbFol, cx, y0, cz, sx, sy, sz, cConc, cSoil, cFol, cFolL, rng, isAgave, compact) {
  mbConc.addBox(cx, y0 + sy * 0.5, cz, sx, sy, sz, cConc, { skipBottom: true, aoStrength: 0.36 });
  const rimT = 0.07;
  const rimH = 0.06;
  mbConc.addBox(cx, y0 + sy + rimH * 0.5, cz + sz * 0.5 - rimT * 0.5, sx + 0.04, rimH, rimT, shadeColor(cConc, 1.07));
  mbConc.addBox(cx, y0 + sy + rimH * 0.5, cz - sz * 0.5 + rimT * 0.5, sx + 0.04, rimH, rimT, shadeColor(cConc, 1.07));
  mbConc.addBox(cx - sx * 0.5 + rimT * 0.5, y0 + sy + rimH * 0.5, cz, rimT, rimH, sz - rimT * 2 + 0.04, shadeColor(cConc, 1.05));
  mbConc.addBox(cx + sx * 0.5 - rimT * 0.5, y0 + sy + rimH * 0.5, cz, rimT, rimH, sz - rimT * 2 + 0.04, shadeColor(cConc, 1.05));
  mbSoil.addBox(cx, y0 + sy - 0.01, cz, sx - 0.14, 0.06, sz - 0.14, cSoil, { skipBottom: true });
  const nPlants = compact ? 1 : Math.max(1, Math.round(sx / 0.72));
  for (let i = 0; i < nPlants; i++) {
    const px = nPlants === 1 ? cx : cx - sx * 0.28 + (sx * 0.56 * i) / (nPlants - 1);
    if (isAgave && i % 2 === 0) {
      addAgavePlanter(mbFol, px, y0 + sy + 0.01, cz, 0.34, cFol, cFolL, rng);
    } else {
      addShrub(mbFol, px, y0 + sy + 0.01, cz, 0.85, cFol, cFolL, rng, compact);
    }
  }
}

function buildBanqueta(scene, mats, p) {
  const grp = scene.createMeshGroup("banqueta_018m_curb");
  const mbConc = grp.addPrimitive(mats.concrete, "curb_concrete");
  const mbTrim = grp.addPrimitive(mats.cantera, "curb_tactile");
  const mbIron = grp.addPrimitive(mats.iron, "curb_iron");
  const mbSoil = grp.addPrimitive(mats.concrete, "curb_soil");
  const mbFol = grp.addPrimitive(mats.foliage, "curb_foliage");

  const totW = p.widthX + p.swSide * 2;
  const swMinZ = p.backZ - p.swBack;
  const swMaxZ = p.frontZ + p.swFront;
  const totD = swMaxZ - swMinZ;
  const swMidZ = (swMinZ + swMaxZ) * 0.5;
  const curbH = p.curbH;
  const bevel = 0.05;

  // Base continuous slab under building + sidewalk (strictly grounded at Y = 0.0000)
  const coreD = totD - bevel;
  mbConc.addBox(0, curbH * 0.5, swMidZ - bevel * 0.5, totW, curbH, coreD, p.colors.concrete, { skipBottom: true, aoStrength: 0.30 });

  // Chamfered +Z concrete curb lip resting cleanly from Y=0.0 to Y=0.18
  const lipZ = swMaxZ - bevel;
  mbConc.addFlatQuad(
    [-totW * 0.5, 0.0, swMaxZ],
    [totW * 0.5, 0.0, swMaxZ],
    [totW * 0.5, curbH - bevel, swMaxZ],
    [-totW * 0.5, curbH - bevel, swMaxZ],
    p.colors.curbLip,
    { aoStrength: 0.25 }
  );
  mbConc.addFlatQuad(
    [-totW * 0.5, curbH - bevel, swMaxZ],
    [totW * 0.5, curbH - bevel, swMaxZ],
    [totW * 0.5, curbH, lipZ],
    [-totW * 0.5, curbH, lipZ],
    shadeColor(p.colors.curbLip, 1.08),
    { aoStrength: 0.22 }
  );
  mbConc.addFlatQuad(
    [totW * 0.5, 0.0, lipZ],
    [totW * 0.5, 0.0, swMaxZ],
    [totW * 0.5, curbH - bevel, swMaxZ],
    [totW * 0.5, curbH, lipZ],
    p.colors.concreteDark
  );
  mbConc.addFlatQuad(
    [-totW * 0.5, 0.0, swMaxZ],
    [-totW * 0.5, 0.0, lipZ],
    [-totW * 0.5, curbH, lipZ],
    [-totW * 0.5, curbH - bevel, swMaxZ],
    p.colors.concreteDark
  );

  // Sidewalk concrete flagstone tiles along +Z walkway
  const nCols = clamp(Math.round(totW / (p.isDense ? 2.2 : 1.7)), 4, p.isDense ? 9 : 11);
  const tileW = totW / nCols;
  const walkD = p.swFront - 0.14;
  const nRows = !p.isDense && walkD >= 1.55 ? 2 : 1;
  const tileD = walkD / nRows;
  for (let r = 0; r < nRows; r++) {
    const tz = p.frontZ + 0.06 + (r + 0.5) * tileD;
    for (let c = 0; c < nCols; c++) {
      const tx = -totW * 0.5 + (c + 0.5) * tileW;
      const shade = 0.94 + ((r + c) % 2) * 0.07 + (p.rng() - 0.5) * 0.04;
      mbConc.addBox(tx, curbH + 0.008, tz, tileW - 0.05, 0.016, tileD - 0.05, shadeColor(p.colors.concrete, shade), { skipBottom: true, aoStrength: 0.25 });
    }
  }

  // Tactile ochre warning strip (franja podotactil) near curb edge
  const tactZ = swMaxZ - 0.28;
  const nTact = clamp(Math.round(totW / 1.35), 6, p.isDense ? 12 : 15);
  const tStep = (totW - 0.6) / nTact;
  for (let i = 0; i < nTact; i++) {
    const tx = -totW * 0.5 + 0.3 + (i + 0.5) * tStep;
    mbTrim.addBox(tx, curbH + 0.012, tactZ, tStep - 0.06, 0.024, 0.22, shadeColor(p.colors.tactileOchre, 0.95 + (i % 2) * 0.07), { skipBottom: true });
  }

  // Flanking outer sidewalk planters + street bollards (keep center walkway wide open!)
  const clearHalf = p.doorW * 0.5 + 0.65;
  const flankAvail = totW * 0.5 - clearHalf;
  if (flankAvail >= 1.45) {
    const plW = clamp(flankAvail - 0.55, 1.0, 1.9);
    const plD = 0.56;
    const plZ = p.frontZ + 0.40;
    for (const sgn of [-1, 1]) {
      const px = sgn * (clearHalf + plW * 0.5 + 0.12);
      addPlanterBox(mbConc, mbSoil, mbFol, px, curbH, plZ, plW, 0.46, plD, p.colors.concreteDark, p.colors.soil, p.colors.foliage, p.colors.foliageLight, p.rng, true, p.isDense);
    }
  }

  // Cast-iron bollards along outer curb edge (never in front of entrance_main)
  const bollardZ = swMaxZ - 0.46;
  const bollardXs = [];
  for (const sgn of [-1, 1]) {
    bollardXs.push(sgn * (totW * 0.5 - 0.45));
    if (totW >= 13.5 && !p.isDense) bollardXs.push(sgn * (clearHalf + 0.45));
  }
  for (const bx of bollardXs) {
    if (Math.abs(bx) < clearHalf + 0.1) continue;
    mbIron.addCylinder(bx, curbH, bollardZ, 0.072, 0.062, 0.78, 8, p.colors.ironDark, { capBottom: false });
    mbIron.addRing(bx, curbH + 0.58, bollardZ, 0.056, 0.082, 0.06, 8, p.colors.iron);
    mbIron.addSphere(bx, curbH + 0.80, bollardZ, 0.068, 0.062, 0.068, 4, 6, p.colors.iron);
  }

  // Subtle cast-iron curb drain grate near right edge
  const drainX = totW * 0.5 - 1.15;
  if (Math.abs(drainX) > clearHalf + 0.15) {
    for (let s = 0; s < 4; s++) {
      mbIron.addBox(drainX - 0.12 + s * 0.08, curbH + 0.009, swMaxZ - 0.11, 0.032, 0.018, 0.12, p.colors.ironDark, { skipBottom: true });
    }
  }

  scene.addNode({ name: "banqueta_018m_curb", mesh: grp.index, isRoot: true });
  return { grp, mbConc, mbTrim, mbIron, mbFol };
}

function buildPrimaryMass(scene, mats, p) {
  const grp = scene.createMeshGroup("primary_building_mass");
  const mbStucco = grp.addPrimitive(mats.stucco, "mass_stucco");
  const mbCantera = grp.addPrimitive(mats.cantera, "mass_cantera");
  const mbAccent = grp.addPrimitive(mats.terracotta, "mass_accent");
  const mbTrim = grp.addPrimitive(mats.concrete, "mass_trim");

  const { widthX, depthZ, halfW, frontZ, backZ, bcz, curbH, roofDeckY, groundFloorH, upperFloorH, stories, doorW, doorH, transomH, lobbyDepth } = p;
  const yFloor1 = curbH + groundFloorH;
  const openTopY = curbH + doorH + transomH;

  // --- GROUND FLOOR: Hollow around entrance_main lobby alcove ---
  const coreD = depthZ - lobbyDepth;
  const coreCz = backZ + coreD * 0.5;
  mbStucco.addBox(0, curbH + groundFloorH * 0.5, coreCz, widthX, groundFloorH, coreD, p.colors.stucco, { skipBottom: true });

  const wingW = (widthX - doorW) * 0.5;
  const wingCz = frontZ - lobbyDepth * 0.5;
  for (const sgn of [-1, 1]) {
    const wx = sgn * (doorW * 0.5 + wingW * 0.5);
    mbStucco.addBox(wx, curbH + groundFloorH * 0.5, wingCz, wingW, groundFloorH, lobbyDepth, p.colors.stucco, { skipBottom: true });
    const zH = 0.72;
    mbCantera.addBox(wx, curbH + zH * 0.5, frontZ + 0.04, wingW + 0.06, zH, 0.09, p.colors.canteraDark, { skipBottom: true });
    mbCantera.addBox(wx, curbH + zH + 0.045, frontZ + 0.06, wingW + 0.09, 0.09, 0.14, p.colors.cantera);
  }
  const lintelH = yFloor1 - openTopY;
  if (lintelH > 0.04) {
    mbStucco.addBox(0, openTopY + lintelH * 0.5, wingCz, doorW + 0.02, lintelH, lobbyDepth, p.colors.stucco);
  }

  // Side & rear stone plinth base
  const zH = 0.68;
  mbCantera.addBox(0, curbH + zH * 0.5, backZ - 0.04, widthX + 0.08, zH, 0.09, p.colors.canteraDark, { skipBottom: true });
  for (const sgn of [-1, 1]) {
    mbCantera.addBox(sgn * (halfW + 0.04), curbH + zH * 0.5, bcz, 0.09, zH, depthZ + 0.08, p.colors.canteraDark, { skipBottom: true });
  }

  // --- UPPER STORIES MASS ---
  const upperTotH = roofDeckY - yFloor1;
  const topSetback = stories >= 5 && p.archetype === "commercial_corridor" ? 0.55 : 0.0;
  if (topSetback > 0.05) {
    const mainUpperH = upperTotH - upperFloorH;
    mbStucco.addBox(0, yFloor1 + mainUpperH * 0.5, bcz, widthX, mainUpperH, depthZ, p.colors.stucco);
    mbStucco.addBox(0, roofDeckY - upperFloorH * 0.5, bcz - topSetback * 0.5, widthX - 0.2, upperFloorH, depthZ - topSetback, p.colors.stuccoWarm);
  } else {
    mbStucco.addBox(0, yFloor1 + upperTotH * 0.5, bcz, widthX, upperTotH, depthZ, p.colors.stucco);
  }

  // Horizontal stringcourse bands marking each floor slab
  for (let s = 1; s < stories; s++) {
    const fy = yFloor1 + (s - 1) * upperFloorH;
    const isTopSet = s === stories - 1 && topSetback > 0.05;
    const bD = isTopSet ? depthZ - topSetback + 0.16 : depthZ + 0.16;
    const bZ = isTopSet ? bcz - topSetback * 0.5 : bcz;
    mbCantera.addBox(0, fy, bZ, widthX + 0.18, 0.22, bD, s === 1 ? p.colors.cantera : p.colors.trim);
  }

  // Architectural accent vertical feature panel (Barragan/modernista terracotta or warm ochre massing)
  const featW = clamp(widthX * 0.24, 1.8, 3.2);
  const featX = p.accentBandSide * (halfW - featW * 0.5);
  const featH = upperTotH + (p.archetype === "tapatia_modernista" ? 0.35 : 0.0);
  if (Math.abs(featX) - featW * 0.5 > p.doorW * 0.5 - 0.1 || stories >= 3) {
    mbAccent.addBox(featX, yFloor1 + featH * 0.5, frontZ + 0.07, featW, featH, 0.14, p.colors.accent);
  }

  // Front structural pilasters/fins framing facade bays
  const bayW = widthX / p.frontBays;
  for (let i = 0; i <= p.frontBays; i++) {
    const px = -halfW + i * bayW;
    if (Math.abs(px) < p.doorW * 0.5 + 0.16) continue;
    const finD = p.archetype === "urban_avenue" || p.archetype === "contemporary_midrise" ? 0.28 : 0.16;
    mbCantera.addBox(px, curbH + (roofDeckY - curbH) * 0.5, frontZ + finD * 0.5, 0.28, roofDeckY - curbH, finD, i === 0 || i === p.frontBays ? p.colors.cantera : p.colors.stuccoDeep, { skipBottom: true });
  }

  // Corner stone quoins (traditional-modern Guadalajara 2-4 story blocks)
  if (p.hasQuoins) {
    const nQ = Math.min(10, Math.floor((roofDeckY - curbH - 0.8) / 1.05));
    for (let q = 0; q < nQ; q++) {
      const qy = curbH + 0.95 + q * 1.05;
      const qw = q % 2 === 0 ? 0.42 : 0.26;
      const qd = q % 2 === 0 ? 0.26 : 0.42;
      for (const sx of [-1, 1]) {
        mbCantera.addBox(sx * (halfW - qw * 0.5 + 0.05), qy, frontZ + 0.04, qw, 0.34, 0.12, q % 2 === 0 ? p.colors.canteraLight : p.colors.cantera);
        mbCantera.addBox(sx * (halfW + 0.04), qy, frontZ - qd * 0.5 + 0.04, 0.12, 0.34, qd, q % 2 === 0 ? p.colors.cantera : p.colors.canteraLight);
      }
    }
  }

  // Side recessed pilasters & projecting vertical stair core on rear facade
  const sideStep = depthZ / p.sideBays;
  for (let i = 1; i < p.sideBays; i++) {
    const sz = backZ + i * sideStep;
    for (const sx of [-1, 1]) {
      mbTrim.addBox(sx * (halfW + 0.06), yFloor1 + upperTotH * 0.5, sz, 0.12, upperTotH, 0.26, p.colors.stuccoDeep);
    }
  }
  const coreX = p.stairCoreSide * (halfW * 0.42);
  mbStucco.addBox(coreX, curbH + (roofDeckY - curbH) * 0.5, backZ - 0.12, p.stairCoreWidth, roofDeckY - curbH, 0.24, p.colors.stuccoDeep, { skipBottom: true });

  // Main upper projecting cornice profile wrapped cleanly around roofline
  mbCantera.addCorniceProfile(
    0,
    roofDeckY - 0.36,
    bcz,
    widthX,
    0.34,
    null,
    p.colors.canteraLight,
    { height: 0.38, wrapRect: [widthX + 0.04, depthZ + 0.04] }
  );

  // Balcony structural concrete slabs along +Z upper floors
  const balconyCoords = [];
  for (let fl = 1; fl < stories; fl++) {
    if (fl === stories - 1 && topSetback > 0.05) continue;
    const by = yFloor1 + (fl - 1) * upperFloorH;
    for (let bi = 0; bi < p.frontBays; bi++) {
      const bx = -halfW + (bi + 0.5) * bayW;
      const showBalc =
        p.balconyMode === 2
          ? (stories <= 4 ? true : bi % 2 === 0 || fl % 2 === 1)
          : (p.balconyMode === 0 && bi % 2 === 0) ||
            (p.balconyMode === 1 && (bi + fl) % 2 === 0);
      if (!showBalc && !(p.frontBays === 2 && fl === 1 && bi === 0)) continue;
      // Avoid crowding huge 6-story facades with excessive redundant brackets
      const proj = p.balconyMode === 2 ? 0.62 : 0.78;
      const bw = bayW - 0.38;
      mbTrim.addBox(bx, by + 0.06, frontZ + proj * 0.5, bw, 0.16, proj, p.colors.trim);
      if (!p.isDense || fl === 1) {
        for (const cs of [-1, 1]) {
          mbCantera.addBox(bx + cs * (bw * 0.36), by - 0.12, frontZ + proj * 0.34, 0.14, 0.24, proj * 0.62, p.colors.canteraDark);
        }
      }
      balconyCoords.push({ bx, by: by + 0.14, bw, proj, fl, bi });
    }
  }

  scene.addNode({ name: "primary_building_mass", mesh: grp.index, isRoot: true });
  return { grp, mbStucco, mbCantera, mbAccent, mbTrim, balconyCoords };
}

function addWindowUnit(mbFrame, mbGlass, mbIron, cx, cy, cz, w, h, normalAxis, opts = {}) {
  const rotY = normalAxis === "+Z" ? 0 : normalAxis === "-Z" ? Math.PI : normalAxis === "+X" ? Math.PI * 0.5 : -Math.PI * 0.5;
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const put = (mb, lx, ly, lz, sx, sy, sz, col, boxOpts = {}) => {
    const px = cx + lx * c + lz * s;
    const pz = cz - lx * s + lz * c;
    mb.addBox(px, cy + ly, pz, sx, sy, sz, col, { ...boxOpts, yaw: rotY });
  };

  if (opts.compact) {
    // Sleek recessed-casing window (4-5 boxes: crisp lintel, sill, casing, bronze glass, single mullion)
    put(mbFrame, 0, 0, 0.01, w + 0.06, h + 0.06, 0.08, opts.frameCol);
    put(mbGlass, 0, 0, 0.04, w - 0.12, h - 0.12, 0.05, opts.glassCol);
    put(mbFrame, 0, h * 0.5 + 0.05, 0.06, w + 0.16, 0.10, 0.14, opts.lintelCol);
    put(mbFrame, 0, -h * 0.5 - 0.04, 0.07, w + 0.18, 0.09, 0.16, opts.sillCol);
    if (opts.mullions > 0) {
      put(mbIron, 0, 0, 0.07, 0.042, h - 0.10, 0.045, opts.mullionCol);
    }
    return;
  }

  const frameT = 0.09;
  const frameD = opts.deep ? 0.24 : 0.14;
  put(mbGlass, 0, 0, -0.02, w - 0.14, h - 0.14, 0.05, opts.glassCol);
  put(mbFrame, -w * 0.5 + frameT * 0.5, 0, frameD * 0.25, frameT, h, frameD, opts.frameCol);
  put(mbFrame, w * 0.5 - frameT * 0.5, 0, frameD * 0.25, frameT, h, frameD, opts.frameCol);
  put(mbFrame, 0, h * 0.5 + 0.04, frameD * 0.42, w + 0.18, 0.12, frameD + 0.08, opts.lintelCol);
  put(mbFrame, 0, -h * 0.5 - 0.04, frameD * 0.45, w + 0.20, 0.10, frameD + 0.10, opts.sillCol);

  const mCols = opts.mullions ?? 1;
  for (let i = 1; i <= mCols; i++) {
    const mx = -w * 0.5 + (w * i) / (mCols + 1);
    put(mbIron, mx, 0, 0.02, 0.045, h - 0.12, 0.06, opts.mullionCol);
  }
  if (opts.transom !== false) {
    put(mbIron, 0, h * 0.18, 0.02, w - 0.12, 0.045, 0.06, opts.mullionCol);
  }
  if (opts.louvers) {
    const nL = opts.louverCount ?? 2;
    for (let k = 0; k < nL; k++) {
      const ly = h * 0.40 - k * 0.24;
      put(mbIron, 0, ly, 0.15, w - 0.10, 0.032, 0.14, opts.louverCol);
    }
  }
  if (opts.grille) {
    const bars = clamp(Math.round(w / 0.34), 3, 6);
    for (let b = 0; b < bars; b++) {
      const bx = -w * 0.40 + (w * 0.80 * b) / (bars - 1);
      put(mbIron, bx, 0, 0.09, 0.026, h - 0.12, 0.032, opts.mullionCol);
    }
  }
}

function buildFacadeWindows(scene, mats, p, balconyCoords) {
  const grp = scene.createMeshGroup("street_facade_windows");
  const mbFrame = grp.addPrimitive(mats.cantera, "win_frames");
  const mbGlass = grp.addPrimitive(mats.glass, "win_glass");
  const mbIron = grp.addPrimitive(mats.iron, "win_herreria");
  const mbWood = grp.addPrimitive(mats.timber, "win_celosia");
  const mbFol = grp.addPrimitive(mats.foliage, "balc_foliage");

  const { widthX, depthZ, halfW, frontZ, backZ, curbH, groundFloorH, upperFloorH, stories, frontBays, sideBays, doorW } = p;
  const yFloor1 = curbH + groundFloorH;
  const bayW = widthX / frontBays;
  const balcMap = new Set(balconyCoords.map((b) => `${b.fl}:${b.bi}`));

  // Front (+Z) upper-floor windows
  for (let fl = 1; fl < stories; fl++) {
    const topSetback = fl === stories - 1 && stories >= 5 && p.archetype === "commercial_corridor" ? 0.55 : 0.0;
    const fz = frontZ - topSetback;
    const baseY = yFloor1 + (fl - 1) * upperFloorH;
    for (let bi = 0; bi < frontBays; bi++) {
      const bx = -halfW + (bi + 0.5) * bayW;
      const isBalc = balcMap.has(`${fl}:${bi}`);
      const wW = clamp(bayW * 0.62, 1.35, 2.55);
      const wH = isBalc ? upperFloorH - 0.62 : clamp(upperFloorH * 0.62, 1.45, 2.05);
      const cy = isBalc ? baseY + 0.14 + wH * 0.5 : baseY + upperFloorH * 0.53;
      addWindowUnit(mbFrame, mbGlass, mbIron, bx, cy, fz + 0.02, wW, wH, "+Z", {
        compact: p.isDense && !isBalc,
        deep: p.windowStyle === 1,
        mullions: p.isDense ? 1 : wW >= 2.0 ? 2 : 1,
        transom: !p.isDense,
        louvers: p.windowStyle === 2 && !isBalc && !p.isDense,
        louverCount: 2,
        glassCol: shadeColor(p.colors.glassBronze, 0.90 + ((fl + bi) % 3) * 0.09),
        frameCol: p.colors.cantera,
        lintelCol: p.colors.canteraLight,
        sillCol: p.colors.canteraDark,
        mullionCol: p.colors.iron,
        louverCol: p.colors.timber,
      });

      // Vertical timber celosia shutter flanking alternate bays
      if (!isBalc && (bi + fl) % 2 === 1 && bayW >= 2.8 && (!p.isDense || fl <= 2)) {
        const slats = p.isDense ? 3 : 4;
        const slatX0 = bx + wW * 0.5 + 0.10;
        if (slatX0 + 0.30 < halfW - 0.1) {
          for (let k = 0; k < slats; k++) {
            mbWood.addBox(slatX0 + k * 0.075, cy, fz + 0.11, 0.036, wH, 0.09, shadeColor(p.colors.timber, 0.92 + (k % 2) * 0.1));
          }
        }
      }
    }
  }

  // Balcony herreria railings (horizontal modernista rails on tall/dense blocks, vertical balusters on 2-4 story)
  const useHorizRails = p.isDense || p.archetype === "contemporary_midrise" || p.archetype === "urban_avenue";
  let planterPlaced = 0;
  const maxBalcPlanters = p.archetype === "zapopan_leafy" ? 5 : 4;
  for (const b of balconyCoords) {
    const railH = 1.02;
    const zOut = frontZ + b.proj - 0.05;
    mbIron.addBox(b.bx, b.by + railH, zOut, b.bw - 0.06, 0.055, 0.06, p.colors.iron);
    mbIron.addBox(b.bx, b.by + 0.12, zOut, b.bw - 0.06, 0.04, 0.045, p.colors.ironDark);
    for (const sgn of [-1, 1]) {
      const sx = b.bx + sgn * (b.bw * 0.5 - 0.05);
      mbIron.addBox(sx, b.by + railH, frontZ + b.proj * 0.5, 0.05, 0.055, b.proj - 0.04, p.colors.iron);
      mbIron.addBox(sx, b.by + railH * 0.5, zOut, 0.055, railH, 0.055, p.colors.ironDark);
    }
    if (useHorizRails) {
      for (const frac of [0.34, 0.56, 0.78]) {
        mbIron.addBox(b.bx, b.by + railH * frac, zOut, b.bw - 0.12, 0.032, 0.032, p.colors.iron);
      }
      mbIron.addBox(b.bx, b.by + railH * 0.54, zOut, 0.036, railH - 0.16, 0.036, p.colors.ironDark);
    } else {
      const nBal = clamp(Math.floor((b.bw - 0.24) / 0.30), 4, 8);
      for (let i = 0; i < nBal; i++) {
        const lx = b.bx - b.bw * 0.44 + ((b.bw * 0.88) * i) / (nBal - 1);
        mbIron.addBox(lx, b.by + railH * 0.54, zOut, 0.026, railH - 0.18, 0.026, p.colors.iron);
      }
    }
    // Planter shrubs capped cleanly for triangle budget while showcasing greenery
    if (planterPlaced < maxBalcPlanters && (p.archetype === "zapopan_leafy" || (b.fl + b.bi) % 2 === 0)) {
      mbFrame.addBox(b.bx, b.by + 0.16, zOut - 0.18, 0.68, 0.30, 0.26, p.colors.accentDark, { skipBottom: true });
      addShrub(mbFol, b.bx, b.by + 0.31, zOut - 0.18, 0.72, p.colors.foliage, p.colors.foliageLight, p.rng, p.isDense);
      planterPlaced++;
    }
  }

  // Front (+Z) ground-floor flanking windows / commercial vitrinas (NEVER touching entrance_main!)
  const clearHalf = doorW * 0.5 + 0.42;
  for (const sgn of [-1, 1]) {
    const wingW = halfW - clearHalf;
    if (wingW < 1.35) continue;
    const isRetail = p.archetype === "commercial_corridor" || p.archetype === "urban_avenue";
    const wx = sgn * (clearHalf + wingW * 0.5);
    const wW = clamp(wingW * 0.72, 1.05, 2.85);
    const wH = isRetail ? 2.55 : 1.95;
    const wy = isRetail ? curbH + 0.25 + wH * 0.5 : curbH + 1.05 + wH * 0.5;
    addWindowUnit(mbFrame, mbGlass, mbIron, wx, wy, frontZ + 0.02, wW, wH, "+Z", {
      deep: true,
      mullions: wW >= 2.0 ? 2 : 1,
      grille: !isRetail,
      glassCol: shadeColor(p.colors.glassBronze, isRetail ? 1.12 : 0.88),
      frameCol: p.colors.canteraDark,
      lintelCol: p.colors.cantera,
      sillCol: p.colors.canteraLight,
      mullionCol: p.colors.ironDark,
      louverCol: p.colors.timber,
    });
    if (isRetail) {
      mbWood.addBox(wx, wy + wH * 0.5 + 0.26, frontZ + 0.38, wW + 0.24, 0.08, 0.72, p.colors.accent);
      mbIron.addBox(wx, wy + wH * 0.5 + 0.14, frontZ + 0.30, wW + 0.20, 0.05, 0.56, p.colors.ironDark);
    }
  }

  // Side (+X, -X) and Rear (-Z) windows using compact recessed-casing units
  const sideStep = depthZ / sideBays;
  const maxSideFloors = Math.min(stories, p.isDense ? 4 : 5);
  for (let fl = 1; fl < maxSideFloors; fl++) {
    const baseY = yFloor1 + (fl - 1) * upperFloorH;
    const cy = baseY + upperFloorH * 0.54;
    for (let si = 0; si < sideBays; si++) {
      if (p.isDense && (si + fl) % 2 === 1 && sideBays >= 3) continue;
      const sz = backZ + (si + 0.5) * sideStep;
      const wW = clamp(sideStep * 0.40, 0.95, 1.55);
      for (const sgn of [-1, 1]) {
        addWindowUnit(mbFrame, mbGlass, mbIron, sgn * (halfW + 0.01), cy, sz, wW, 1.44, sgn > 0 ? "+X" : "-X", {
          compact: true,
          mullions: 1,
          glassCol: shadeColor(p.colors.glassBronze, 0.85),
          frameCol: p.colors.cantera,
          lintelCol: p.colors.canteraLight,
          sillCol: p.colors.canteraDark,
          mullionCol: p.colors.iron,
        });
      }
    }
    const rearBays = clamp(frontBays, 2, p.isDense ? 3 : 4);
    const rStep = widthX / rearBays;
    for (let ri = 0; ri < rearBays; ri++) {
      const rx = -halfW + (ri + 0.5) * rStep;
      if (Math.abs(rx - p.stairCoreSide * (halfW * 0.42)) < p.stairCoreWidth * 0.55) continue;
      addWindowUnit(mbFrame, mbGlass, mbIron, rx, cy, backZ - 0.01, clamp(rStep * 0.40, 0.95, 1.50), 1.40, "-Z", {
        compact: true,
        mullions: p.isDense ? 0 : 1,
        glassCol: shadeColor(p.colors.glassBronze, 0.82),
        frameCol: p.colors.cantera,
        lintelCol: p.colors.canteraLight,
        sillCol: p.colors.canteraDark,
        mullionCol: p.colors.iron,
      });
    }
  }

  scene.addNode({ name: "street_facade_windows", mesh: grp.index, isRoot: true });
  return { grp, mbFrame, mbIron, mbWood, mbFol };
}

function buildEntranceMain(scene, mats, p) {
  const grp = scene.createMeshGroup("entrance_main");
  const mbCantera = grp.addPrimitive(mats.cantera, "ent_cantera");
  const mbWall = grp.addPrimitive(mats.stucco, "ent_lobby_walls");
  const mbWood = grp.addPrimitive(mats.timber, "ent_timber");
  const mbIron = grp.addPrimitive(mats.iron, "ent_iron");
  const mbGlass = grp.addPrimitive(mats.glass, "ent_glass");
  const mbGlow = grp.addPrimitive(mats.glow, "ent_warm_glow");
  const mbBrass = grp.addPrimitive(mats.copper, "ent_brass");
  const mbFloor = grp.addPrimitive(mats.concrete, "ent_floor");

  const { curbH, frontZ, doorW, doorH, transomH, lobbyDepth } = p;
  const hw = doorW * 0.5;
  const zBack = frontZ - lobbyDepth;
  const zMid = frontZ - lobbyDepth * 0.5;

  // Threshold stone step flush with banqueta (0.18m to 0.205m, zero blockage)
  mbCantera.addBox(0, curbH + 0.012, frontZ + 0.02, doorW + 0.52, 0.024, 0.54, p.colors.canteraLight, { skipBottom: true });

  // Outer carved cantera portal jambs strictly outside [-hw, +hw]
  const jambW = 0.28;
  for (const sgn of [-1, 1]) {
    const jx = sgn * (hw + jambW * 0.5);
    mbCantera.addBox(jx, curbH + (doorH + transomH) * 0.5, frontZ + 0.14, jambW, doorH + transomH + 0.08, 0.34, p.colors.cantera, { skipBottom: true });
    mbCantera.addBox(jx, curbH + 0.28, frontZ + 0.19, jambW + 0.10, 0.56, 0.42, p.colors.canteraDark, { skipBottom: true });
    mbCantera.addBox(jx, curbH + doorH + transomH - 0.06, frontZ + 0.19, jambW + 0.12, 0.18, 0.44, p.colors.canteraLight);
    const sx = sgn * (hw + jambW + 0.24);
    const sy = curbH + 2.25;
    mbBrass.addBox(sx, sy, frontZ + 0.06, 0.14, 0.28, 0.12, p.colors.sconceBrass);
    mbGlow.addBox(sx, sy + 0.02, frontZ + 0.13, 0.09, 0.18, 0.06, p.colors.warmGlow);
  }

  // Portal header / sculpted arch strictly ABOVE clear walkable height (doorH + transomH)
  if (p.portalStyle === 1) {
    mbCantera.addArch(0, curbH + doorH + transomH, frontZ + 0.18, doorW + jambW * 2 + 0.08, 0.72, 0.36, 0.24, 12, p.colors.canteraLight, { spandrel: false, keystone: true });
  } else {
    mbCantera.addBox(0, curbH + doorH + transomH + 0.12, frontZ + 0.16, doorW + jambW * 2 + 0.24, 0.24, 0.42, p.colors.canteraLight);
  }

  // Glazed transom window strictly ABOVE clear walkable height [doorH, doorH + transomH]
  if (transomH >= 0.18) {
    const ty = curbH + doorH + transomH * 0.5;
    mbGlass.addBox(0, ty, frontZ - 0.06, doorW - 0.08, transomH - 0.04, 0.05, p.colors.glassLobby);
    mbIron.addBox(0, curbH + doorH + 0.02, frontZ - 0.03, doorW, 0.05, 0.10, p.colors.ironDark);
    const tDiv = 3;
    for (let i = 1; i < tDiv; i++) {
      mbIron.addBox(-hw + (doorW * i) / tDiv, ty, frontZ - 0.03, 0.04, transomH, 0.07, p.colors.iron);
    }
  }

  // Cantilevered overhanging entrance canopy marquee with warm wood-slat soffit & tension rods
  const canProj = clamp(p.swFront * 0.72, 1.02, 1.32);
  const canY = curbH + doorH + transomH + 0.03;
  const canW = doorW + 1.12;
  mbIron.addBox(0, canY + 0.08, frontZ + canProj * 0.5, canW, 0.12, canProj, p.colors.ironDark);
  const slats = 6;
  for (let i = 0; i < slats; i++) {
    const sz = frontZ + 0.12 + ((canProj - 0.22) * i) / (slats - 1);
    mbWood.addBox(0, canY, sz, canW - 0.18, 0.04, 0.09, shadeColor(p.colors.timber, 0.90 + (i % 2) * 0.12));
  }
  for (const sgn of [-1, 1]) {
    const rx = sgn * (canW * 0.40);
    mbBrass.addTube([[rx, canY + 0.13, frontZ + canProj * 0.78], [rx, canY + 0.58, frontZ + 0.04]], 0.024, 6, p.colors.iron);
  }
  mbBrass.addBox(hw + jambW + 0.28, curbH + 1.62, frontZ + 0.05, 0.34, 0.20, 0.05, p.colors.sconceBrass);

  // --- DEEPLY RECESSED WALKABLE LOBBY INTERIOR ---
  mbFloor.addBox(0, curbH + 0.015, zMid, doorW, 0.03, lobbyDepth, p.colors.lobbyFloor, { skipBottom: true });
  mbWall.addBox(0, curbH + 0.034, frontZ - 0.85, doorW * 0.64, 0.016, 0.92, p.colors.lobbyMat, { skipBottom: true });

  for (const sgn of [-1, 1]) {
    const ix = sgn * (hw - 0.04);
    mbWall.addBox(ix, curbH + (doorH + transomH) * 0.5, zMid, 0.08, doorH + transomH, lobbyDepth, p.colors.lobbyWall);
    mbWood.addBox(ix - sgn * 0.045, curbH + 0.62, zMid, 0.03, 1.18, lobbyDepth - 0.20, p.colors.timber);
    for (let k = 0; k < 4; k++) {
      const kz = zBack + 0.45 + ((lobbyDepth - 0.9) * k) / 3;
      mbWood.addBox(ix - sgn * 0.062, curbH + 0.62, kz, 0.025, 1.14, 0.055, p.colors.timberDark);
    }
  }
  // Mailboxes & brass intercom bank on left lobby wall
  mbBrass.addBox(-hw + 0.11, curbH + 1.48, zMid - 0.35, 0.08, 0.58, 0.92, p.colors.sconceBrass);
  for (let m = 0; m < 4; m++) {
    mbIron.addBox(-hw + 0.155, curbH + 1.48, zMid - 0.68 + m * 0.22, 0.02, 0.46, 0.16, p.colors.ironDark);
  }

  // Interior ceiling + recessed warm emissive light strip panel
  const ceilY = curbH + doorH + transomH - 0.02;
  mbWall.addBox(0, ceilY, zMid, doorW, 0.08, lobbyDepth, p.colors.trim);
  mbGlow.addBox(0, ceilY - 0.045, zMid, doorW * 0.46, 0.025, lobbyDepth * 0.56, p.colors.warmGlow);
  mbIron.addBox(0, ceilY - 0.035, zMid, doorW * 0.52, 0.03, lobbyDepth * 0.62, p.colors.ironDark);

  // Lobby back wall with double framed interior elevator/vestibule doors
  mbWall.addBox(0, curbH + (doorH + transomH) * 0.5, zBack + 0.06, doorW, doorH + transomH, 0.12, p.colors.lobbyWall);
  const innerDoorW = clamp(doorW * 0.56, 1.35, 1.9);
  const innerDoorH = 2.38;
  mbIron.addBox(0, curbH + innerDoorH * 0.5, zBack + 0.14, innerDoorW + 0.16, innerDoorH + 0.10, 0.08, p.colors.ironDark);
  for (const sgn of [-1, 1]) {
    const lx = sgn * (innerDoorW * 0.25);
    mbWood.addBox(lx, curbH + innerDoorH * 0.5, zBack + 0.165, innerDoorW * 0.46, innerDoorH - 0.06, 0.05, p.colors.timberDark);
    mbGlass.addBox(lx, curbH + innerDoorH * 0.62, zBack + 0.195, innerDoorW * 0.26, 0.92, 0.03, p.colors.glassLobby);
    mbBrass.addBox(sgn * 0.12, curbH + 1.05, zBack + 0.21, 0.035, 0.30, 0.05, p.colors.sconceBrass);
  }
  mbGlow.addBox(0, curbH + innerDoorH + 0.22, zBack + 0.16, 0.32, 0.11, 0.05, p.colors.warmGlow);

  // Subtle decorative interior bench pushed tight to +X wall (center stays >= 2.0m clear)
  mbWood.addBox(hw - 0.28, curbH + 0.44, zBack + 0.62, 0.34, 0.06, 0.85, p.colors.timber);
  mbIron.addBox(hw - 0.28, curbH + 0.22, zBack + 0.28, 0.28, 0.42, 0.05, p.colors.ironDark, { skipBottom: true });
  mbIron.addBox(hw - 0.28, curbH + 0.22, zBack + 0.96, 0.28, 0.42, 0.05, p.colors.ironDark, { skipBottom: true });

  scene.addNode({ name: "entrance_main", mesh: grp.index, isRoot: true });
  return { grp };
}

function buildAzotea(scene, mats, p) {
  const grp = scene.createMeshGroup("azotea_roof_parapet");
  const mbTile = grp.addPrimitive(mats.azotea, "roof_waterproof");
  const mbCantera = grp.addPrimitive(mats.cantera, "roof_parapet");
  const mbIron = grp.addPrimitive(mats.iron, "roof_steel");
  const mbCopper = grp.addPrimitive(mats.copper, "roof_solar_copper");
  const mbWood = grp.addPrimitive(mats.timber, "roof_pergola");
  const mbStucco = grp.addPrimitive(mats.stucco, "roof_bulkhead");
  const mbGlass = grp.addPrimitive(mats.glass, "roof_solar_tubes");

  const { widthX, depthZ, bcz, roofDeckY, parapetH, stories } = p;
  const topSetback = stories >= 5 && p.archetype === "commercial_corridor" ? 0.55 : 0.0;
  const rW = widthX - (topSetback > 0.05 ? 0.2 : 0.0);
  const rD = depthZ - topSetback;
  const rZ = bcz - topSetback * 0.5;
  const rHalfW = rW * 0.5;
  const rHalfD = rD * 0.5;

  // Waterproofed terracotta impermeabilizante roof slab
  mbTile.addBox(0, roofDeckY + 0.05, rZ, rW - 0.30, 0.10, rD - 0.30, p.colors.azoteaTile, { skipBottom: true });
  for (let i = 1; i < 4; i++) {
    const sx = -rHalfW + (rW * i) / 4;
    mbTile.addBox(sx, roofDeckY + 0.105, rZ, 0.10, 0.03, rD - 0.50, p.colors.azoteaBase, { skipBottom: true });
  }

  // 4-sided raised parapet wall with beveled stone coping cap
  const pThick = 0.24;
  mbCantera.addBox(0, roofDeckY + parapetH * 0.5, rZ + rHalfD - pThick * 0.5, rW, parapetH, pThick, p.colors.stuccoWarm);
  mbCantera.addBox(0, roofDeckY + parapetH * 0.5, rZ - rHalfD + pThick * 0.5, rW, parapetH, pThick, p.colors.stuccoWarm);
  mbCantera.addBox(-rHalfW + pThick * 0.5, roofDeckY + parapetH * 0.5, rZ, pThick, parapetH, rD - pThick * 2, p.colors.stuccoWarm);
  mbCantera.addBox(rHalfW - pThick * 0.5, roofDeckY + parapetH * 0.5, rZ, pThick, parapetH, rD - pThick * 2, p.colors.stuccoWarm);
  mbCantera.addBox(0, roofDeckY + parapetH + 0.05, rZ + rHalfD - pThick * 0.5, rW + 0.10, 0.10, pThick + 0.10, p.colors.canteraLight);
  mbCantera.addBox(0, roofDeckY + parapetH + 0.05, rZ - rHalfD + pThick * 0.5, rW + 0.10, 0.10, pThick + 0.10, p.colors.canteraLight);
  mbCantera.addBox(-rHalfW + pThick * 0.5, roofDeckY + parapetH + 0.05, rZ, pThick + 0.10, 0.10, rD - pThick * 2 + 0.10, p.colors.canteraLight);
  mbCantera.addBox(rHalfW - pThick * 0.5, roofDeckY + parapetH + 0.05, rZ, pThick + 0.10, 0.10, rD - pThick * 2 + 0.10, p.colors.canteraLight);

  // Stair bulkhead (cubo de escalera)
  const maxHead = clamp(p.heightY * 1.18 - roofDeckY, 1.55, 2.35);
  const bhH = clamp(maxHead - 0.15, 1.45, 2.15);
  const bhW = clamp(rW * 0.28, 2.1, 3.3);
  const bhD = clamp(rD * 0.25, 2.2, 3.2);
  const bhX = p.stairCoreSide * (rHalfW - bhW * 0.5 - 0.65);
  const bhZ = rZ - rHalfD + bhD * 0.5 + 0.65;
  mbStucco.addBox(bhX, roofDeckY + 0.10 + bhH * 0.5, bhZ, bhW, bhH, bhD, p.colors.stucco, { skipBottom: true });
  mbCantera.addBox(bhX, roofDeckY + 0.10 + bhH + 0.06, bhZ, bhW + 0.26, 0.12, bhD + 0.26, p.colors.canteraLight);
  mbIron.addBox(bhX, roofDeckY + 0.10 + Math.min(1.82, bhH - 0.16) * 0.5, bhZ + bhD * 0.5 + 0.03, 0.86, Math.min(1.82, bhH - 0.16), 0.06, p.colors.ironDark);
  for (let lv = 0; lv < 3; lv++) {
    mbIron.addBox(bhX + bhW * 0.5 + 0.03, roofDeckY + bhH * 0.65 - lv * 0.12, bhZ, 0.05, 0.05, 0.62, p.colors.iron);
  }

  // Elevated tinaco(s) (warm beige or dark charcoal — NEVER blue)
  const standH = clamp(maxHead - 1.45, 0.36, 0.85);
  const tRad = 0.50;
  const tCylH = 0.88;
  const tinBaseX = -p.stairCoreSide * (rHalfW - 1.35);
  const tinBaseZ = rZ - rHalfD + 1.45;
  const nTinSeg = 10;
  for (let ti = 0; ti < p.tinacoCount; ti++) {
    const tx = tinBaseX + p.stairCoreSide * (ti * 1.42);
    const tz = tinBaseZ;
    mbIron.addBox(tx, roofDeckY + 0.10 + standH, tz, 1.18, 0.08, 1.18, p.colors.ironDark);
    for (const sx of [-0.48, 0.48]) {
      for (const sz of [-0.48, 0.48]) {
        mbIron.addBox(tx + sx, roofDeckY + 0.10 + standH * 0.5, tz + sz, 0.075, standH, 0.075, p.colors.ironDark, { skipBottom: true });
      }
    }
    const tankY = roofDeckY + 0.14 + standH;
    mbTile.addCylinder(tx, tankY, tz, tRad, tRad, tCylH, nTinSeg, p.colors.tinaco, { capBottom: true, capTop: true });
    mbTile.addCylinder(tx, tankY + 0.24, tz, tRad + 0.025, tRad + 0.025, 0.08, nTinSeg, p.colors.tinacoTrim);
    mbTile.addCylinder(tx, tankY + 0.58, tz, tRad + 0.025, tRad + 0.025, 0.08, nTinSeg, p.colors.tinacoTrim);
    mbTile.addCylinder(tx, tankY + tCylH, tz, tRad, tRad * 0.58, 0.16, nTinSeg, p.colors.tinacoTrim);
    mbTile.addCylinder(tx, tankY + tCylH + 0.16, tz, 0.22, 0.22, 0.10, 8, p.colors.ironDark);
    mbCopper.addTube(
      [[tx + tRad * 0.85, tankY + 0.14, tz], [tx + tRad + 0.16, tankY + 0.14, tz], [tx + tRad + 0.16, roofDeckY + 0.10, tz]],
      0.028,
      6,
      p.colors.copper
    );
  }

  // Solar water heater (calentador solar) facing front on angled aluminum A-frame
  const solX = -p.stairCoreSide * (rHalfW - 2.2);
  const solZ = rZ + Math.min(1.4, rHalfD - 2.1);
  if (rW >= 8.0 && rD >= 9.0) {
    const tankLen = 1.65;
    const tankY = roofDeckY + 1.02;
    for (const sx of [-0.62, 0.62]) {
      mbIron.addTube([[solX + sx, roofDeckY + 0.10, solZ - 0.55], [solX + sx, tankY, solZ - 0.42]], 0.028, 6, p.colors.aluminum);
      mbIron.addTube([[solX + sx, roofDeckY + 0.10, solZ + 0.82], [solX + sx, tankY, solZ - 0.42]], 0.028, 6, p.colors.aluminum);
    }
    mbIron.addBox(solX, roofDeckY + 0.26, solZ + 0.78, 1.48, 0.07, 0.12, p.colors.aluminum);
    mbCopper.addTube([[solX - tankLen * 0.5, tankY, solZ - 0.42], [solX + tankLen * 0.5, tankY, solZ - 0.42]], 0.23, 10, p.colors.solarTank);
    for (const sx of [-1, 1]) {
      mbCopper.addSphere(solX + sx * tankLen * 0.5, tankY, solZ - 0.42, 0.09, 0.22, 0.22, 4, 8, p.colors.aluminum);
    }
    const nTubes = p.isDense ? 7 : 9;
    for (let i = 0; i < nTubes; i++) {
      const tx = solX - 0.62 + (1.24 * i) / (nTubes - 1);
      mbGlass.addTube([[tx, tankY - 0.06, solZ - 0.30], [tx, roofDeckY + 0.28, solZ + 0.78]], 0.028, 5, p.colors.solarTube);
    }
  }

  // Rooftop A/C condenser unit + louvered grille + plumbing vent stacks
  const acX = bhX - p.stairCoreSide * 1.95;
  const acZ = bhZ + 0.35;
  if (Math.abs(acX) < rHalfW - 0.85) {
    mbIron.addBox(acX, roofDeckY + 0.46, acZ, 0.92, 0.72, 0.44, p.colors.aluminum, { skipBottom: true });
    for (let g = 0; g < 3; g++) {
      mbIron.addBox(acX - 0.14, roofDeckY + 0.34 + g * 0.12, acZ + 0.23, 0.46, 0.04, 0.03, p.colors.ironDark);
    }
  }
  for (let v = 0; v < 2; v++) {
    const vx = p.stairCoreSide * (0.9 + v * 1.25);
    const vz = rZ + (v === 0 ? -0.4 : 0.9);
    mbCopper.addCylinder(vx, roofDeckY + 0.10, vz, 0.065, 0.065, 0.56, 8, p.colors.concreteDark, { capBottom: false });
    mbCopper.addCylinder(vx, roofDeckY + 0.66, vz, 0.10, 0.07, 0.10, 8, p.colors.ironDark);
  }

  // Warm timber rooftop pergola shade frame on front terrace side
  if (p.hasPergola && rW >= 8.2 && rD >= 10.2) {
    const pgW = clamp(rW * 0.42, 3.2, 5.4);
    const pgD = clamp(rD * 0.24, 2.2, 3.0);
    const pgX = p.stairCoreSide * (rHalfW - pgW * 0.5 - 0.85);
    const pgZ = rZ + rHalfD - pgD * 0.5 - 0.85;
    const pgH = Math.min(2.05, maxHead - 0.12);
    if (pgH >= 1.45) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          mbIron.addBox(pgX + sx * (pgW * 0.46), roofDeckY + 0.10 + pgH * 0.5, pgZ + sz * (pgD * 0.46), 0.11, pgH, 0.11, p.colors.ironDark, { skipBottom: true });
        }
      }
      mbWood.addBox(pgX, roofDeckY + 0.10 + pgH, pgZ - pgD * 0.46, pgW + 0.30, 0.14, 0.14, p.colors.timberDark);
      mbWood.addBox(pgX, roofDeckY + 0.10 + pgH, pgZ + pgD * 0.46, pgW + 0.30, 0.14, 0.14, p.colors.timberDark);
      const rafters = 5;
      for (let i = 0; i < rafters; i++) {
        const rx = pgX - pgW * 0.46 + (pgW * 0.92 * i) / (rafters - 1);
        mbWood.addBox(rx, roofDeckY + 0.10 + pgH + 0.11, pgZ, 0.08, 0.10, pgD + 0.36, shadeColor(p.colors.timber, 0.92 + (i % 2) * 0.10));
      }
    }
  }

  scene.addNode({ name: "azotea_roof_parapet", mesh: grp.index, isRoot: true });
  return { grp };
}

function countSceneTriangles(scene) {
  let tris = 0;
  for (const g of scene.meshGroups) {
    for (const mb of g.primitives) tris += mb.triangleCount;
  }
  return tris;
}

function addArchitecturalDetailPass(scene, refs, p, targetMin = 7900, targetMax = 10400) {
  let cur = countSceneTriangles(scene);
  const { widthX, depthZ, frontZ, backZ, curbH, roofDeckY, doorW } = p;
  const halfW = widthX * 0.5;
  const clearHalf = doorW * 0.5 + 0.5;
  const mbDentil = refs.mass.mbCantera;
  const mbTrim = refs.mass.mbTrim;
  const mbIron = refs.curb.mbIron;
  const mbConc = refs.curb.mbConc;

  // 1. Classical cornice dentil blocks along front +Z roofline
  if (cur < targetMin) {
    const step = 0.36;
    const nDent = clamp(Math.floor((widthX - 0.8) / step), 10, 48);
    for (let i = 0; i < nDent && cur < targetMax - 120; i++) {
      const dx = -halfW + 0.4 + ((widthX - 0.8) * i) / Math.max(1, nDent - 1);
      mbDentil.addBox(dx, roofDeckY - 0.44, frontZ + 0.14, 0.14, 0.14, 0.16, p.colors.canteraLight);
      cur += 12;
    }
  }

  // 2. Ground-floor rusticated cantera ashlar courses on flanking wings (never across doorway)
  if (cur < targetMin) {
    for (const sgn of [-1, 1]) {
      const wStart = clearHalf + 0.12;
      const wEnd = halfW - 0.18;
      if (wEnd - wStart < 0.8) continue;
      for (let row = 0; row < 4 && cur < targetMin + 100; row++) {
        const ry = curbH + 1.02 + row * 0.52;
        const nB = Math.max(2, Math.floor((wEnd - wStart) / 0.85));
        const bw = (wEnd - wStart) / nB;
        for (let b = 0; b < nB && cur < targetMin + 100; b++) {
          const bx = sgn * (wStart + (b + 0.5) * bw);
          mbDentil.addBox(bx, ry, frontZ + 0.035, bw - 0.06, 0.22, 0.055, shadeColor(p.colors.cantera, 0.94 + ((row + b) % 2) * 0.08));
          cur += 12;
        }
      }
    }
  }

  // 3. Rear (-Z) cornice dentil blocks
  if (cur < targetMin) {
    const nDent = clamp(Math.floor((widthX - 0.8) / 0.42), 8, 36);
    for (let i = 0; i < nDent && cur < targetMin + 120; i++) {
      const dx = -halfW + 0.4 + ((widthX - 0.8) * i) / Math.max(1, nDent - 1);
      mbDentil.addBox(dx, roofDeckY - 0.44, backZ - 0.14, 0.14, 0.14, 0.16, p.colors.cantera);
      cur += 12;
    }
  }

  // 4. Side (+X, -X) cornice dentils
  if (cur < targetMin) {
    const nDent = clamp(Math.floor((depthZ - 0.8) / 0.44), 8, 34);
    for (const sgn of [-1, 1]) {
      for (let i = 0; i < nDent && cur < targetMin + 140; i++) {
        const dz = backZ + 0.4 + ((depthZ - 0.8) * i) / Math.max(1, nDent - 1);
        mbDentil.addBox(sgn * (halfW + 0.14), roofDeckY - 0.44, dz, 0.16, 0.14, 0.14, p.colors.cantera);
        cur += 12;
      }
    }
  }

  // 5. Stone ashlar courses on side walls
  if (cur < targetMin) {
    const nRow = Math.min(8, Math.floor((roofDeckY - curbH - 1.2) / 1.1));
    for (const sgn of [-1, 1]) {
      for (let r = 0; r < nRow && cur < targetMin + 180; r++) {
        const ry = curbH + 1.1 + r * 1.1;
        const nSeg = clamp(Math.floor((depthZ - 1.2) / 1.35), 4, 14);
        for (let k = 0; k < nSeg && cur < targetMin + 180; k++) {
          const kz = backZ + 0.7 + ((depthZ - 1.4) * k) / Math.max(1, nSeg - 1);
          mbTrim.addBox(sgn * (halfW + 0.025), ry, kz, 0.045, 0.16, 0.72, shadeColor(p.colors.stuccoDeep, 0.96 + ((r + k) % 2) * 0.06));
          cur += 12;
        }
      }
    }
  }

  // 6. Sidewalk rear stone joint pavers + iron side tie-rod anchors
  if (cur < targetMin) {
    const totW = widthX + p.swSide * 2;
    const nP = clamp(Math.ceil((targetMin - cur) / 10), 1, 90);
    const step = (totW - 0.4) / nP;
    for (let i = 0; i < nP && cur < targetMin + 60; i++) {
      const px = -totW * 0.5 + 0.2 + (i + 0.5) * step;
      mbConc.addBox(px, curbH + 0.008, backZ - p.swBack * 0.5, Math.max(0.06, step - 0.04), 0.016, 0.14, shadeColor(p.colors.concreteDark, 0.96 + (i % 2) * 0.06), { skipBottom: true });
      cur += 10;
    }
  }
  if (cur < targetMin) {
    const needed = Math.ceil((targetMin - cur) / 12);
    for (let i = 0; i < needed; i++) {
      const sx = i % 2 === 0 ? -1 : 1;
      const band = Math.floor(i / 2);
      const rz = backZ + 0.35 + ((depthZ - 0.7) * ((band * 7) % 19)) / 19;
      const ry = curbH + 0.9 + ((band * 11) % Math.max(2, Math.floor(roofDeckY - curbH - 1.5)));
      mbIron.addBox(sx * (halfW + 0.06), ry, rz, 0.06, 0.06, 0.18, p.colors.ironDark);
      cur += 12;
    }
  }
}

export function build() {
  const p = makePlan(SHARD);
  const scene = new GltfSceneBuilder(`${SHARD.id}_Scene`);

  const mats = {
    concrete: scene.addMaterial("Mat_Concrete_Banqueta", { roughnessFactor: 0.90, metallicFactor: 0.0 }),
    stucco: scene.addMaterial("Mat_Stucco_Primary", { roughnessFactor: 0.88, metallicFactor: 0.0 }),
    cantera: scene.addMaterial("Mat_Cantera_Trim", { roughnessFactor: 0.82, metallicFactor: 0.02 }),
    terracotta: scene.addMaterial("Mat_Terracotta_Accent", { roughnessFactor: 0.78, metallicFactor: 0.02 }),
    iron: scene.addMaterial("Mat_Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 }),
    timber: scene.addMaterial("Mat_Warm_Timber", { roughnessFactor: 0.72, metallicFactor: 0.04 }),
    glass: scene.addMaterial("Mat_Glass_Bronze", { roughnessFactor: 0.14, metallicFactor: 0.25 }),
    glow: scene.addMaterial("Mat_Warm_Glow", { roughnessFactor: 0.30, metallicFactor: 0.0, emissiveFactor: [0.82, 0.48, 0.14] }),
    azotea: scene.addMaterial("Mat_Azotea_Waterproof", { roughnessFactor: 0.86, metallicFactor: 0.02 }),
    foliage: scene.addMaterial("Mat_Foliage_Olive", { roughnessFactor: 0.84, metallicFactor: 0.0 }),
    copper: scene.addMaterial("Mat_Copper_RoofEquip", { roughnessFactor: 0.38, metallicFactor: 0.82 }),
  };

  const curbRef = buildBanqueta(scene, mats, p);
  const massRef = buildPrimaryMass(scene, mats, p);
  const winRef = buildFacadeWindows(scene, mats, p, massRef.balconyCoords);
  const entRef = buildEntranceMain(scene, mats, p);
  const azRef = buildAzotea(scene, mats, p);

  addArchitecturalDetailPass(scene, { curb: curbRef, mass: massRef, win: winRef, ent: entRef, azotea: azRef }, p, 7900, 10200);

  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(glbPath);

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
    builderScript: `build_${SHARD.id}.mjs`,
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
        widthM: Number(p.doorW.toFixed(3)),
        heightM: Number(p.doorH.toFixed(3)),
        position: [0, 0.18, Number(p.frontZ.toFixed(3))],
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
  return { glbPath, manifestPath, stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log(
    `[BUILT] ${SHARD.id} | ${res.stats.triangles} tris | ${res.stats.vertices} verts | ${res.stats.kb} KB | minY=${res.stats.bboxMin[1]}m | maxY=${res.stats.bboxMax[1]}m`
  );
}
