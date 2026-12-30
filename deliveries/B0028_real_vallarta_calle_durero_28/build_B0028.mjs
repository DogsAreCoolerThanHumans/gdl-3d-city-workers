#!/usr/bin/env node
/**
 * Procedural Wave-10 glTF 2.0 (.glb) builder for B0028 — Bloque Real Vallarta Calle Durero #28
 * Style: Residencial Tapatia Modernista | District: Real Vallarta
 * License: MIT
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  hexToLinear,
  shadeColor,
} from "../../scripts/gltf_builder.mjs";

const SHARD_ID = "B0028";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "../..");

function loadEntry() {
  const wq = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "WORK_QUEUE.json"), "utf8"));
  const found = (wq.shards || []).find((s) => s.id === SHARD_ID);
  if (!found) {
    throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);
  }
  return found;
}

function makeRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeHex(hex, fallback) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (b > r + 25 && b > 90) return fallback;
  if (g > 135 && b > 135 && r < 95) return fallback;
  return "#" + clean.toUpperCase();
}

function createPrimPool(grp, matIdx, baseName, maxVerts = 46000) {
  const prims = [];
  let cur = grp.addPrimitive(matIdx, `${baseName}_p0`);
  prims.push(cur);
  return {
    get(estVerts = 1200) {
      if (cur.vertexCount + estVerts > maxVerts) {
        cur = grp.addPrimitive(matIdx, `${baseName}_p${prims.length}`);
        prims.push(cur);
      }
      return cur;
    },
  };
}

function addWindowUnit(mbStucco, mbStone, mbGlass, mbMetal, opts) {
  const {
    cx, cy, cz, w, h, normalAxis, dir,
    recess = 0.22,
    glassColor, frameColor, stoneColor, metalColor,
    hasBalcony = false, balconyDepth = 0.72,
    hasFins = false, finColor,
    hasShutter = false,
  } = opts;
  const fw = 0.085;
  const sT = 0.10;
  const isZ = normalAxis === "Z";
  const sign = dir >= 0 ? 1 : -1;

  const placeBox = (mb, lx, ly, lz, sx, sy, sz, rgba, boxOpts = {}) => {
    if (isZ) {
      mb.addBox(cx + lx, cy + ly, cz + lz * sign, sx, sy, sz, rgba, boxOpts);
    } else {
      mb.addBox(cx + lz * sign, cy + ly, cz + lx, sz, sy, sx, rgba, boxOpts);
    }
  };

  // Recessed glass backing + inner glow tint
  placeBox(mbGlass, 0, 0, -recess * 0.65, w - fw * 1.1, h - fw * 1.1, 0.05, glassColor, { aoStrength: 0.18 });

  // Outer perimeter stone trim casing
  placeBox(mbStone, 0, h * 0.5 + fw * 0.45, 0.035, w + fw * 1.9, fw * 1.05, 0.14, stoneColor);
  placeBox(mbStone, -w * 0.5 - fw * 0.42, 0, 0.025, fw * 0.95, h + fw * 0.2, 0.12, shadeColor(stoneColor, 0.96));
  placeBox(mbStone, w * 0.5 + fw * 0.42, 0, 0.025, fw * 0.95, h + fw * 0.2, 0.12, shadeColor(stoneColor, 0.96));

  // Projecting sill molding with drip edge
  placeBox(mbStone, 0, -h * 0.5 - sT * 0.5, 0.09, w + fw * 2.4, sT, 0.24, shadeColor(stoneColor, 1.04));
  placeBox(mbStone, 0, -h * 0.5 - sT - 0.03, 0.06, w + fw * 1.6, 0.06, 0.16, shadeColor(stoneColor, 0.88));

  // Recessed reveal jambs
  placeBox(mbStucco, -w * 0.5 + 0.03, 0, -recess * 0.35, 0.06, h, recess * 0.9, shadeColor(stoneColor, 0.86));
  placeBox(mbStucco, w * 0.5 - 0.03, 0, -recess * 0.35, 0.06, h, recess * 0.9, shadeColor(stoneColor, 0.86));
  placeBox(mbStucco, 0, h * 0.5 - 0.03, -recess * 0.35, w, 0.06, recess * 0.9, shadeColor(stoneColor, 0.80));

  // Bronze/iron window frame & mullions
  const mZ = -recess * 0.38;
  placeBox(mbMetal, 0, h * 0.5 - 0.05, mZ, w - 0.04, 0.05, 0.05, frameColor);
  placeBox(mbMetal, 0, -h * 0.5 + 0.05, mZ, w - 0.04, 0.05, 0.05, frameColor);
  placeBox(mbMetal, -w * 0.5 + 0.05, 0, mZ, 0.05, h - 0.04, 0.05, frameColor);
  placeBox(mbMetal, w * 0.5 - 0.05, 0, mZ, 0.05, h - 0.04, 0.05, frameColor);
  placeBox(mbMetal, 0, 0, mZ, 0.045, h - 0.08, 0.045, frameColor);
  const crossY = h * 0.14;
  placeBox(mbMetal, 0, crossY, mZ, w - 0.08, 0.038, 0.04, frameColor);
  if (h > 1.55) {
    placeBox(mbMetal, 0, -h * 0.18, mZ, w - 0.08, 0.038, 0.04, frameColor);
  }

  // Optional modernist vertical brise-soleil fins
  if (hasFins && finColor) {
    const finCount = Math.max(2, Math.round(w / 0.55));
    for (let i = 0; i <= finCount; i++) {
      const fx = -w * 0.5 + (w * i) / finCount;
      placeBox(mbStone, fx, 0, 0.14, 0.055, h + 0.04, 0.22, finColor);
    }
  }

  // Optional decorative side louvers / shutters
  if (hasShutter) {
    const sw = 0.22;
    placeBox(mbMetal, -w * 0.5 - fw - sw * 0.48, 0, 0.08, sw, h * 0.96, 0.04, shadeColor(metalColor, 1.15));
    placeBox(mbMetal, w * 0.5 + fw + sw * 0.48, 0, 0.08, sw, h * 0.96, 0.04, shadeColor(metalColor, 1.15));
  }

  // Optional herreria wrought-iron balcony
  if (hasBalcony) {
    const bw = w + 0.56;
    const bd = balconyDepth;
    const by = -h * 0.5 - 0.06;
    const railH = 0.98;
    // Cantilevered concrete/stone balcony slab
    placeBox(mbStone, 0, by, bd * 0.5, bw, 0.14, bd, stoneColor);
    // Decorative fascia drip & corbels
    placeBox(mbStone, 0, by - 0.09, bd * 0.46, bw - 0.12, 0.06, bd - 0.08, shadeColor(stoneColor, 0.85));
    placeBox(mbStone, -bw * 0.36, by - 0.19, bd * 0.32, 0.14, 0.18, bd * 0.55, shadeColor(stoneColor, 0.88));
    placeBox(mbStone, bw * 0.36, by - 0.19, bd * 0.32, 0.14, 0.18, bd * 0.55, shadeColor(stoneColor, 0.88));
    // Wrought-iron top/bottom rails & corner posts
    const rBotY = by + 0.11;
    const rTopY = by + railH;
    placeBox(mbMetal, 0, rTopY, bd - 0.04, bw - 0.04, 0.045, 0.045, metalColor);
    placeBox(mbMetal, 0, rBotY, bd - 0.04, bw - 0.04, 0.038, 0.038, metalColor);
    placeBox(mbMetal, -bw * 0.5 + 0.03, rTopY, bd * 0.5, 0.045, 0.045, bd - 0.04, metalColor);
    placeBox(mbMetal, bw * 0.5 - 0.03, rTopY, bd * 0.5, 0.045, 0.045, bd - 0.04, metalColor);
    placeBox(mbMetal, -bw * 0.5 + 0.03, rBotY, bd * 0.5, 0.038, 0.038, bd - 0.04, metalColor);
    placeBox(mbMetal, bw * 0.5 - 0.03, rBotY, bd * 0.5, 0.038, 0.038, bd - 0.04, metalColor);
    // Vertical pickets (front)
    const picketCount = Math.max(6, Math.round(bw / 0.16));
    for (let i = 0; i <= picketCount; i++) {
      const px = -bw * 0.5 + 0.05 + ((bw - 0.10) * i) / picketCount;
      const thick = (i === 0 || i === picketCount || i === Math.floor(picketCount / 2)) ? 0.038 : 0.022;
      placeBox(mbMetal, px, by + railH * 0.5 + 0.05, bd - 0.04, thick, railH - 0.08, thick, metalColor);
    }
    // Side pickets
    const sidePickets = 3;
    for (let i = 1; i <= sidePickets; i++) {
      const sz = (bd * i) / (sidePickets + 1);
      placeBox(mbMetal, -bw * 0.5 + 0.03, by + railH * 0.5 + 0.05, sz, 0.022, railH - 0.08, 0.022, metalColor);
      placeBox(mbMetal, bw * 0.5 - 0.03, by + railH * 0.5 + 0.05, sz, 0.022, railH - 0.08, 0.022, metalColor);
    }
    // Mid horizontal accent bar
    placeBox(mbMetal, 0, by + railH * 0.72, bd - 0.04, bw - 0.06, 0.024, 0.024, shadeColor(metalColor, 1.18));
  }
}

function build() {
  const entry = loadEntry();
  const rng = makeRng(entry.id + ":" + entry.streetName);

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const floors = Math.max(1, Number(entry.floors || 2));

  const palRaw = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const pPrimary = hexToLinear(sanitizeHex(palRaw[0], "#A49C9B"));
  const pTrim = hexToLinear(sanitizeHex(palRaw[1], "#E8DDD0"));
  const pTerracotta = hexToLinear(sanitizeHex(palRaw[2], "#C88A5A"));
  const pCantera = hexToLinear(sanitizeHex(palRaw[3], "#D9C3A8"));
  const pMetal = hexToLinear(sanitizeHex(palRaw[4], "#5B4A3F"));
  const pAccent = hexToLinear(sanitizeHex(entry.uiAccentHex, "#FF6B00"));

  const cConcrete = hexToLinear("#9A958E");
  const cCurb = hexToLinear("#ABA59C");
  const cSoil = hexToLinear("#4A3A2C");
  const cTrunk = hexToLinear("#5C402B");
  const cFoliage = hexToLinear("#3B6B46");
  const cRoofCoat = rng() > 0.45 ? hexToLinear("#B65E3D") : hexToLinear("#DCD6CC");
  const cGlass = hexToLinear("#3D322B");
  const cWarmGlow = hexToLinear("#FFAD42");
  const cSolar = hexToLinear("#2C241E");
  const cBronze = hexToLinear("#7D5B3B");
  const cTinaco = hexToLinear("#2A2522");
  const cHvac = hexToLinear("#8C857D");
  const cWood = hexToLinear("#6B442A");

  // Deterministic architectural variation parameters
  const useBriseSoleil = rng() > 0.45;
  const usePergola = W >= 11.0 && D >= 11.0 && rng() > 0.35;
  const useShutters = rng() > 0.55;
  const corniceStyle = rng() > 0.5 ? "stepped" : "modern_slab";
  const canopyStyle = rng() > 0.5 ? "cantilever" : "pergola_beam";
  const upperSetback = D >= 12.0 ? 0.35 + rng() * 0.45 : 0.0;

  // Dimensions & portal geometry
  const banquetaH = 0.16;
  const sidewalkD = D >= 11.0 ? 2.1 : 1.65;
  const sideApron = 0.65;
  const rearApron = 0.45;
  const frontFacadeZ = D * 0.5;
  const backFacadeZ = -D * 0.5;

  const portalW = W < 6.0
    ? Math.min(2.8, W * 0.5)
    : Math.max(2.6, Math.min(3.3, W * 0.24));
  const portalH = Math.max(3.2, Math.min(3.45, (H - banquetaH) * 0.46));
  const vestD = Math.min(4.8, D * 0.45);
  const parapetH = 0.85;
  const bodyTopY = H - parapetH;
  const wallH = bodyTopY - banquetaH;
  const floorH = floors > 1 ? wallH / floors : wallH;
  const wallThick = 0.32;

  const scene = new GltfSceneBuilder(entry.id);

  // Materials (PBR metallicRoughness, Zero-Blue OLED palette)
  const matStucco = scene.addMaterial("Stucco_Primary", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const matCantera = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.84, metallicFactor: 0.03 });
  const matConcrete = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const matRoof = scene.addMaterial("Azotea_Waterproof", { roughnessFactor: 0.86, metallicFactor: 0.04 });
  const matMetal = scene.addMaterial("Herreria_Bronze", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const matGlass = scene.addMaterial("Window_WarmTint", { roughnessFactor: 0.16, metallicFactor: 0.30, emissiveFactor: [0.06, 0.04, 0.015] });
  const matGlow = scene.addMaterial("Sconce_WarmAmber", { roughnessFactor: 0.25, metallicFactor: 0.10, emissiveFactor: [0.95, 0.58, 0.18] });
  const matFoliage = scene.addMaterial("Urban_Foliage", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const matSolar = scene.addMaterial("Solar_Obsidian", { roughnessFactor: 0.28, metallicFactor: 0.58 });
  const matWood = scene.addMaterial("Warm_Wood", { roughnessFactor: 0.72, metallicFactor: 0.04 });

  // =========================================================================
  // 1. banqueta_016m_curb
  // =========================================================================
  const grpBanqueta = scene.createMeshGroup("banqueta_016m_curb");
  const bpConc = createPrimPool(grpBanqueta, matConcrete, "banqueta_conc");
  const bpStone = createPrimPool(grpBanqueta, matCantera, "banqueta_stone");
  const bpMetal = createPrimPool(grpBanqueta, matMetal, "banqueta_metal");
  const bpGlow = createPrimPool(grpBanqueta, matGlow, "banqueta_glow");
  const bpFol = createPrimPool(grpBanqueta, matFoliage, "banqueta_foliage");
  const bpBark = createPrimPool(grpBanqueta, matWood, "banqueta_bark");

  const swWidth = W + sideApron * 2;
  const swDepth = D + sidewalkD + rearApron;
  const swCenterZ = (sidewalkD - rearApron) * 0.5;
  // Main 0.16m raised sidewalk slab resting cleanly at Y = 0.000
  bpConc.get(30).addBox(0, banquetaH * 0.5, swCenterZ, swWidth, banquetaH, swDepth, cConcrete, { uvScale: 0.35 });

  // Beveled front street curb segments along +Z
  const curbZ = frontFacadeZ + sidewalkD;
  const segCount = Math.max(4, Math.round(swWidth / 1.4));
  const segW = swWidth / segCount;
  for (let i = 0; i < segCount; i++) {
    const sx = -swWidth * 0.5 + (i + 0.5) * segW;
    const isEntryApron = Math.abs(sx) < portalW * 0.55;
    if (isEntryApron) {
      // Gently sloped ADA/entry curb apron
      bpStone.get(24).addBox(sx, 0.055, curbZ + 0.12, segW - 0.03, 0.11, 0.24, shadeColor(cCurb, 0.94));
    } else {
      bpStone.get(24).addBox(sx, banquetaH * 0.5 + 0.01, curbZ + 0.09, segW - 0.025, banquetaH + 0.02, 0.18, cCurb);
      bpStone.get(24).addBox(sx, banquetaH + 0.015, curbZ + 0.02, segW - 0.025, 0.03, 0.10, shadeColor(cCurb, 1.06));
    }
  }

  // Tactile paving / recessed stone entry walkway leading straight into entrance_main
  bpStone.get(24).addBox(0, banquetaH + 0.008, frontFacadeZ + sidewalkD * 0.5, portalW + 0.28, 0.016, sidewalkD, shadeColor(pCantera, 0.92));
  bpMetal.get(24).addBox(-portalW * 0.5 - 0.16, banquetaH + 0.012, frontFacadeZ + sidewalkD * 0.5, 0.04, 0.024, sidewalkD, pBronzeColor());
  bpMetal.get(24).addBox(portalW * 0.5 + 0.16, banquetaH + 0.012, frontFacadeZ + sidewalkD * 0.5, 0.04, 0.024, sidewalkD, pBronzeColor());

  function pBronzeColor() { return cBronze; }

  // Sidewalk expansion joints along +Z
  const jointStep = 2.0;
  for (let x = -swWidth * 0.5 + jointStep; x < swWidth * 0.5 - 0.5; x += jointStep) {
    if (Math.abs(x) < portalW * 0.55) continue;
    bpStone.get(24).addBox(x, banquetaH + 0.005, frontFacadeZ + sidewalkD * 0.5, 0.03, 0.01, sidewalkD - 0.12, shadeColor(cConcrete, 0.72));
  }

  // Flanking bollards protecting entry apron
  const bollardX = Math.min(swWidth * 0.5 - 0.35, portalW * 0.5 + 0.52);
  for (const sx of [-1, 1]) {
    const bx = sx * bollardX;
    const bz = curbZ - 0.28;
    bpMetal.get(160).addCylinder(bx, banquetaH, bz, 0.085, 0.072, 0.76, 12, pMetal);
    bpMetal.get(120).addSphere(bx, banquetaH + 0.78, bz, 0.078, 0.055, 0.078, 6, 10, shadeColor(cBronze, 1.1));
    bpGlow.get(100).addCylinder(bx, banquetaH + 0.62, bz, 0.076, 0.076, 0.08, 12, pAccent);
  }

  // Off-asphalt planter pit(s) + sculpted tree(s) on sidewalk (never blocking entrance_main)
  const sideSpace = (W * 0.5) - (portalW * 0.5 + 0.9);
  const planterOffset = sideSpace >= 1.4
    ? portalW * 0.5 + 1.05 + sideSpace * 0.45
    : 0;
  const planterSides = W >= 15.0 ? [-1, 1] : (planterOffset > 0 ? [rng() > 0.5 ? 1 : -1] : []);
  const treeZ = frontFacadeZ + sidewalkD * 0.58;
  for (const s of planterSides) {
    const tx = s * Math.min(planterOffset, W * 0.5 - 0.55);
    const pw = 1.25;
    const pd = Math.min(1.15, sidewalkD * 0.62);
    // Low stone planter rim
    bpStone.get(24).addBox(tx, banquetaH + 0.14, treeZ - pd * 0.5, pw + 0.16, 0.28, 0.12, pCantera);
    bpStone.get(24).addBox(tx, banquetaH + 0.14, treeZ + pd * 0.5, pw + 0.16, 0.28, 0.12, pCantera);
    bpStone.get(24).addBox(tx - pw * 0.5, banquetaH + 0.14, treeZ, 0.12, 0.28, pd, pCantera);
    bpStone.get(24).addBox(tx + pw * 0.5, banquetaH + 0.14, treeZ, 0.12, 0.28, pd, pCantera);
    bpBark.get(24).addBox(tx, banquetaH + 0.08, treeZ, pw - 0.04, 0.16, pd - 0.04, cSoil);

    // Sculpted urban tree cluster
    bpBark.get(400).addCylinder(tx, banquetaH + 0.14, treeZ, 0.13, 0.075, 1.85, 8, cTrunk, { rings: 2 });
    const treeH = 3.2 + rng() * 0.7;
    bpFol.get(900).addTreeCluster(tx, banquetaH + 0.14, treeZ, 1, 0.5, treeH, cTrunk, cFoliage, {
      trunkSegs: 6,
      latSegs: 6,
      lonSegs: 8,
      seed: entry.id + s,
    });
  }

  // Fallback compact corner shrub planter for narrow lots
  if (planterSides.length === 0) {
    const sx = (W * 0.5 - 0.12);
    const sz = frontFacadeZ + sidewalkD * 0.52;
    for (const side of [-1, 1]) {
      bpStone.get(24).addBox(side * sx, banquetaH + 0.20, sz, 0.68, 0.40, 0.68, pCantera);
      bpBark.get(24).addBox(side * sx, banquetaH + 0.36, sz, 0.52, 0.12, 0.52, cSoil);
      bpFol.get(300).addSphere(side * sx, banquetaH + 0.68, sz, 0.34, 0.30, 0.34, 7, 10, cFoliage);
      bpFol.get(200).addSphere(side * sx + 0.12 * side, banquetaH + 0.86, sz - 0.06, 0.22, 0.20, 0.22, 6, 8, shadeColor(cFoliage, 1.12));
    }
  }

  // Street lamp post on sidewalk corner
  const lampX = (rng() > 0.5 ? -1 : 1) * (W * 0.5 + sideApron * 0.45);
  const lampZ = curbZ - 0.24;
  bpMetal.get(180).addCylinder(lampX, banquetaH, lampZ, 0.12, 0.085, 0.62, 10, pMetal);
  bpMetal.get(180).addCylinder(lampX, banquetaH + 0.62, lampZ, 0.065, 0.048, 3.05, 10, pMetal);
  bpMetal.get(60).addBox(lampX, banquetaH + 3.68, lampZ + 0.22, 0.12, 0.10, 0.52, pMetal);
  bpGlow.get(80).addBox(lampX, banquetaH + 3.59, lampZ + 0.42, 0.22, 0.08, 0.26, cWarmGlow);

  // =========================================================================
  // 2. primary_building_mass (SPLIT around hollow entrance_main!)
  // =========================================================================
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const mpStucco = createPrimPool(grpMass, matStucco, "mass_stucco");
  const mpTrim = createPrimPool(grpMass, matCantera, "mass_trim");
  const mpMetal = createPrimPool(grpMass, matMetal, "mass_metal");

  const groundH = Math.max(portalH + 0.36, floorH);
  const upperH = Math.max(2.6, bodyTopY - (banquetaH + groundH));
  const upperCenterY = banquetaH + groundH + upperH * 0.5;
  const plinthH = 0.68;

  // Ground floor LEFT bay (+Z front wall)
  const bayW = (W - portalW) * 0.5;
  if (bayW > 0.1) {
    mpStucco.get(24).addBox(-(portalW * 0.5 + bayW * 0.5), banquetaH + groundH * 0.5, frontFacadeZ - wallThick * 0.5, bayW, groundH, wallThick, pPrimary);
    mpStucco.get(24).addBox((portalW * 0.5 + bayW * 0.5), banquetaH + groundH * 0.5, frontFacadeZ - wallThick * 0.5, bayW, groundH, wallThick, pPrimary);
    // Cantera ground plinth split around doorway
    mpTrim.get(24).addBox(-(portalW * 0.5 + bayW * 0.5), banquetaH + plinthH * 0.5, frontFacadeZ + 0.03, bayW + 0.02, plinthH, 0.08, shadeColor(pCantera, 0.88));
    mpTrim.get(24).addBox((portalW * 0.5 + bayW * 0.5), banquetaH + plinthH * 0.5, frontFacadeZ + 0.03, bayW + 0.02, plinthH, 0.08, shadeColor(pCantera, 0.88));
  }

  // Ground floor UPPER LINTEL / SPANDREL above entrance_main cutout
  const spandrelH = Math.max(0.24, groundH - portalH);
  mpStucco.get(24).addBox(0, banquetaH + portalH + spandrelH * 0.5, frontFacadeZ - wallThick * 0.5, portalW, spandrelH, wallThick, pPrimary);

  // Side walls (+X, -X) and Rear wall (-Z) for ground floor (hollow interior behind vestibule!)
  mpStucco.get(24).addBox(-W * 0.5 + wallThick * 0.5, banquetaH + groundH * 0.5, -wallThick * 0.5, wallThick, groundH, D - wallThick, shadeColor(pPrimary, 0.96));
  mpStucco.get(24).addBox(W * 0.5 - wallThick * 0.5, banquetaH + groundH * 0.5, -wallThick * 0.5, wallThick, groundH, D - wallThick, shadeColor(pPrimary, 0.96));
  mpStucco.get(24).addBox(0, banquetaH + groundH * 0.5, backFacadeZ + wallThick * 0.5, W, groundH, wallThick, shadeColor(pPrimary, 0.92));

  // Solid interior core behind vestibule back wall so no light leaks
  const coreDepth = Math.max(0.4, D - vestD - wallThick);
  if (coreDepth > 0.5) {
    mpStucco.get(24).addBox(0, banquetaH + groundH * 0.5, backFacadeZ + coreDepth * 0.5, W - wallThick * 2, groundH, coreDepth, shadeColor(pPrimary, 0.85));
  }
  // Ground-floor left/right interior rooms flanking the vestibule
  if (bayW > 0.3) {
    mpStucco.get(24).addBox(-(portalW * 0.5 + bayW * 0.5), banquetaH + groundH * 0.5, frontFacadeZ - vestD * 0.5, bayW, groundH, vestD, shadeColor(pPrimary, 0.86));
    mpStucco.get(24).addBox((portalW * 0.5 + bayW * 0.5), banquetaH + groundH * 0.5, frontFacadeZ - vestD * 0.5, bayW, groundH, vestD, shadeColor(pPrimary, 0.86));
  }

  // Side & rear plinth bands
  mpTrim.get(24).addBox(-W * 0.5 - 0.025, banquetaH + plinthH * 0.5, 0, 0.06, plinthH, D + 0.04, shadeColor(pCantera, 0.86));
  mpTrim.get(24).addBox(W * 0.5 + 0.025, banquetaH + plinthH * 0.5, 0, 0.06, plinthH, D + 0.04, shadeColor(pCantera, 0.86));
  mpTrim.get(24).addBox(0, banquetaH + plinthH * 0.5, backFacadeZ - 0.025, W + 0.04, plinthH, 0.06, shadeColor(pCantera, 0.82));

  // Upper floor stepped modernista mass
  const upperD = D - upperSetback;
  const upperZ = -upperSetback * 0.5;
  mpStucco.get(24).addBox(0, upperCenterY, upperZ, W, upperH, upperD, shadeColor(pPrimary, 1.03));

  // Accent projecting frame volume around upper central bays (modernista signature)
  const frameW = Math.min(W * 0.62, portalW + 4.8);
  const frameZ = upperZ + upperD * 0.5 + 0.14;
  mpTrim.get(24).addBox(-frameW * 0.5, upperCenterY, frameZ, 0.28, upperH + 0.16, 0.28, pTrim);
  mpTrim.get(24).addBox(frameW * 0.5, upperCenterY, frameZ, 0.28, upperH + 0.16, 0.28, pTrim);
  mpTrim.get(24).addBox(0, banquetaH + groundH + upperH, frameZ, frameW + 0.28, 0.24, 0.34, pTrim);
  mpTrim.get(24).addBox(0, banquetaH + groundH + 0.12, frameZ, frameW + 0.28, 0.22, 0.34, pTrim);

  // Corner pilasters for architectural rhythm
  const pilasterH = wallH;
  const pilasterY = banquetaH + pilasterH * 0.5;
  for (const sx of [-1, 1]) {
    mpTrim.get(24).addBox(sx * (W * 0.5 - 0.14), pilasterY, frontFacadeZ + 0.045, 0.38, pilasterH, 0.10, pCantera);
    mpTrim.get(24).addBox(sx * (W * 0.5 - 0.14), pilasterY, backFacadeZ - 0.045, 0.38, pilasterH, 0.10, shadeColor(pCantera, 0.90));
  }

  // Horizontal terracotta accent stripe on upper facade
  if (W >= 12.0) {
    mpMetal.get(24).addBox(0, banquetaH + groundH + upperH * 0.86, upperZ + upperD * 0.5 + 0.05, W * 0.92, 0.08, 0.10, pTerracotta);
  }

  // =========================================================================
  // 3. entrance_main (open walkable hollow vestibule aligned to +Z)
  // =========================================================================
  const grpEnt = scene.createMeshGroup("entrance_main");
  const epStone = createPrimPool(grpEnt, matCantera, "ent_stone");
  const epStucco = createPrimPool(grpEnt, matStucco, "ent_stucco");
  const epMetal = createPrimPool(grpEnt, matMetal, "ent_metal");
  const epWood = createPrimPool(grpEnt, matWood, "ent_wood");
  const epGlow = createPrimPool(grpEnt, matGlow, "ent_glow");

  // Outer sculpted portal jambs & header
  const jW = 0.28;
  const jD = 0.38;
  for (const sx of [-1, 1]) {
    epStone.get(24).addBox(sx * (portalW * 0.5 + jW * 0.45), banquetaH + portalH * 0.5, frontFacadeZ + 0.06, jW, portalH, jD, pCantera);
    epStone.get(24).addBox(sx * (portalW * 0.5 + jW * 0.45), banquetaH + 0.18, frontFacadeZ + 0.09, jW + 0.08, 0.36, jD + 0.08, shadeColor(pCantera, 0.85));
    epStone.get(24).addBox(sx * (portalW * 0.5 + jW * 0.45), banquetaH + portalH - 0.14, frontFacadeZ + 0.09, jW + 0.08, 0.24, jD + 0.08, shadeColor(pCantera, 1.04));
  }
  epStone.get(24).addBox(0, banquetaH + portalH + 0.14, frontFacadeZ + 0.07, portalW + jW * 2.2, 0.28, jD + 0.06, pCantera);

  // Projecting canopy / marquee above entrance_main
  const canopyW = Math.min(W - 0.4, portalW + 1.35);
  const canopyD = Math.min(1.55, sidewalkD * 0.72);
  const canopyY = banquetaH + portalH + 0.32;
  if (canopyStyle === "cantilever") {
    epMetal.get(24).addBox(0, canopyY, frontFacadeZ + canopyD * 0.5, canopyW, 0.14, canopyD, pMetal);
    epWood.get(24).addBox(0, canopyY - 0.08, frontFacadeZ + canopyD * 0.48, canopyW - 0.14, 0.06, canopyD - 0.12, cWood);
    epGlow.get(24).addBox(0, canopyY - 0.115, frontFacadeZ + canopyD * 0.45, canopyW * 0.45, 0.025, 0.16, cWarmGlow);
    // Diagonal tie-rods
    for (const sx of [-1, 1]) {
      epMetal.get(120).addTube([
        [sx * (canopyW * 0.42), canopyY + 0.06, frontFacadeZ + canopyD * 0.82],
        [sx * (canopyW * 0.42), canopyY + 0.78, frontFacadeZ + 0.05],
      ], 0.024, 6, pMetal);
    }
  } else {
    epMetal.get(24).addBox(0, canopyY, frontFacadeZ + canopyD * 0.5, canopyW, 0.12, canopyD, pMetal);
    const slats = 7;
    for (let i = 0; i < slats; i++) {
      const sz = frontFacadeZ + 0.18 + ((canopyD - 0.26) * i) / (slats - 1);
      epWood.get(24).addBox(0, canopyY + 0.03, sz, canopyW - 0.16, 0.09, 0.08, cWood);
    }
  }

  // Hollow walkable vestibule interior: floor, left/right walls, ceiling, recessed back wall with double door
  const vFloorY = banquetaH;
  const vInnerW = portalW;
  const vWallT = 0.12;
  const vCenterZ = frontFacadeZ - vestD * 0.5;
  const vBackZ = frontFacadeZ - vestD;
  // Vestibule floor (stone tile)
  epStone.get(24).addBox(0, vFloorY - 0.02, vCenterZ, vInnerW + 0.2, 0.06, vestD, shadeColor(pTrim, 0.94));
  // Ceiling slab
  epStucco.get(24).addBox(0, vFloorY + portalH + 0.06, vCenterZ, vInnerW + 0.2, 0.14, vestD, shadeColor(pTrim, 0.98));
  // Left & right vestibule walls
  for (const sx of [-1, 1]) {
    epStucco.get(24).addBox(sx * (vInnerW * 0.5 + vWallT * 0.4), vFloorY + portalH * 0.5, vCenterZ, vWallT, portalH, vestD, shadeColor(pTrim, 0.91));
    // Interior baseboard wainscot
    epStone.get(24).addBox(sx * (vInnerW * 0.5 - 0.02), vFloorY + 0.35, vCenterZ, 0.04, 0.70, vestD, shadeColor(pCantera, 0.85));
    // Warm interior wall strip accent
    epGlow.get(24).addBox(sx * (vInnerW * 0.5 - 0.03), vFloorY + 2.15, vCenterZ, 0.04, 0.14, vestD * 0.55, cWarmGlow);
  }
  // Recessed ceiling light panel
  epGlow.get(24).addBox(0, vFloorY + portalH - 0.02, vCenterZ, 0.65, 0.04, Math.min(1.4, vestD * 0.38), cWarmGlow);

  // Back vestibule wall with recessed double wood entry doors
  epStucco.get(24).addBox(0, vFloorY + portalH * 0.5, vBackZ + 0.08, vInnerW, portalH, 0.16, shadeColor(pTrim, 0.88));
  const doorW = Math.min(2.0, vInnerW * 0.74);
  const doorH = Math.min(2.55, portalH * 0.80);
  epWood.get(24).addBox(-doorW * 0.26, vFloorY + doorH * 0.5, vBackZ + 0.18, doorW * 0.46, doorH, 0.06, cWood);
  epWood.get(24).addBox(doorW * 0.26, vFloorY + doorH * 0.5, vBackZ + 0.18, doorW * 0.46, doorH, 0.06, cWood);
  epMetal.get(24).addBox(0, vFloorY + doorH * 0.5, vBackZ + 0.20, 0.06, doorH, 0.08, pMetal);
  // Brass door handles
  epMetal.get(24).addBox(-0.14, vFloorY + 1.05, vBackZ + 0.24, 0.04, 0.32, 0.06, cBronze);
  epMetal.get(24).addBox(0.14, vFloorY + 1.05, vBackZ + 0.24, 0.04, 0.32, 0.06, cBronze);
  // Transom panel above inner door
  epMetal.get(24).addBox(0, vFloorY + doorH + 0.20, vBackZ + 0.19, doorW, 0.34, 0.06, pMetal);
  epGlow.get(24).addBox(0, vFloorY + doorH + 0.20, vBackZ + 0.21, doorW - 0.14, 0.22, 0.04, shadeColor(cWarmGlow, 0.72));

  // Flanking exterior warm-amber entry sconces
  const sconceX = portalW * 0.5 + jW + 0.22;
  for (const sx of [-1, 1]) {
    if (Math.abs(sx * sconceX) > W * 0.5 - 0.18) continue;
    epMetal.get(24).addBox(sx * sconceX, banquetaH + 2.25, frontFacadeZ + 0.09, 0.14, 0.38, 0.14, pMetal);
    epGlow.get(24).addBox(sx * sconceX, banquetaH + 2.25, frontFacadeZ + 0.14, 0.10, 0.26, 0.10, cWarmGlow);
  }

  // House number plaque above doorway
  epMetal.get(24).addBox(0, banquetaH + portalH + 0.52, frontFacadeZ + 0.06, 0.72, 0.24, 0.05, pAccent);

  // =========================================================================
  // 4. street_facade_windows (front + side + rear fenestration & balconies)
  // =========================================================================
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const wpStucco = createPrimPool(grpWin, matStucco, "win_stucco");
  const wpStone = createPrimPool(grpWin, matCantera, "win_stone");
  const wpGlass = createPrimPool(grpWin, matGlass, "win_glass");
  const wpMetal = createPrimPool(grpWin, matMetal, "win_metal");

  // Horizontal stringcourse band between floors (front + sides + back)
  const scY = banquetaH + groundH;
  wpStone.get(24).addBox(0, scY, frontFacadeZ + 0.07, W + 0.22, 0.22, 0.18, pTrim);
  wpStone.get(24).addBox(0, scY, backFacadeZ - 0.07, W + 0.22, 0.22, 0.18, shadeColor(pTrim, 0.90));
  wpStone.get(24).addBox(-W * 0.5 - 0.07, scY, 0, 0.18, 0.22, D + 0.22, shadeColor(pTrim, 0.94));
  wpStone.get(24).addBox(W * 0.5 + 0.07, scY, 0, 0.18, 0.22, D + 0.22, shadeColor(pTrim, 0.94));

  // Ground floor front windows (flanking entrance_main)
  const gfWinY = banquetaH + 1.88;
  const sideBayAvail = (W - portalW) * 0.5 - 0.85;
  const gfWinCountSide = sideBayAvail >= 4.2 ? 2 : (sideBayAvail >= 1.3 ? 1 : 0);
  if (gfWinCountSide > 0) {
    const step = sideBayAvail / gfWinCountSide;
    const winW = Math.min(1.65, step * 0.62);
    for (const sx of [-1, 1]) {
      for (let i = 0; i < gfWinCountSide; i++) {
        const wx = sx * (portalW * 0.5 + 0.60 + (i + 0.5) * step);
        addWindowUnit(wpStucco.get(160), wpStone.get(400), wpGlass.get(30), wpMetal.get(400), {
          cx: wx, cy: gfWinY, cz: frontFacadeZ,
          w: winW, h: 1.65, normalAxis: "Z", dir: 1,
          glassColor: cGlass, frameColor: pMetal, stoneColor: pCantera, metalColor: pMetal,
          hasBalcony: false,
          hasShutter: useShutters,
          hasFins: false,
        });
      }
    }
  }

  // Upper floor front windows + wrought-iron herreria balconies
  const ufWinY = banquetaH + groundH + upperH * 0.50;
  const ufFrontZ = upperZ + upperD * 0.5;
  const ufCount = Math.max(2, Math.min(7, Math.floor((W - 1.4) / 2.9)));
  const ufSpan = W - 1.8;
  const ufWinW = Math.min(1.75, (ufSpan / ufCount) * 0.58);
  const ufWinH = Math.min(2.05, upperH * 0.66);
  for (let i = 0; i < ufCount; i++) {
    const wx = ufCount === 1 ? 0 : -ufSpan * 0.5 + (ufSpan * (i + 0.5)) / ufCount;
    const isCenter = Math.abs(wx) < W * 0.24;
    addWindowUnit(wpStucco.get(160), wpStone.get(600), wpGlass.get(30), wpMetal.get(1200), {
      cx: wx, cy: ufWinY, cz: ufFrontZ,
      w: ufWinW, h: ufWinH, normalAxis: "Z", dir: 1,
      glassColor: isCenter ? shadeColor(cWarmGlow, 0.34) : cGlass,
      frameColor: pMetal, stoneColor: pCantera, metalColor: pMetal,
      hasBalcony: true,
      balconyDepth: Math.min(0.82, 0.60 + (i % 2) * 0.14),
      hasFins: useBriseSoleil && (i % 2 === 0),
      finColor: pTerracotta,
      hasShutter: !useBriseSoleil && useShutters,
    });
  }

  // Side facade windows (+X and -X) for 360-degree richness
  const sideCount = Math.max(1, Math.min(5, Math.floor((upperD - 2.0) / 3.4)));
  const sideSpan = upperD - 2.6;
  const sideWinW = Math.min(1.45, Math.max(1.0, (sideSpan / sideCount) * 0.48));
  for (const sx of [-1, 1]) {
    const wallX = sx * W * 0.5;
    for (let i = 0; i < sideCount; i++) {
      const wz = upperZ - sideSpan * 0.5 + (sideSpan * (i + 0.5)) / sideCount;
      // Upper floor side window
      addWindowUnit(wpStucco.get(160), wpStone.get(400), wpGlass.get(30), wpMetal.get(500), {
        cx: wallX, cy: ufWinY, cz: wz,
        w: sideWinW, h: 1.65, normalAxis: "X", dir: sx,
        glassColor: cGlass, frameColor: pMetal, stoneColor: pCantera, metalColor: pMetal,
        hasBalcony: (i % 2 === 0 && W >= 10.0),
        balconyDepth: 0.48,
      });
      // Ground floor side window
      addWindowUnit(wpStucco.get(160), wpStone.get(350), wpGlass.get(30), wpMetal.get(400), {
        cx: wallX, cy: gfWinY, cz: wz,
        w: sideWinW, h: 1.45, normalAxis: "X", dir: sx,
        glassColor: cGlass, frameColor: pMetal, stoneColor: pCantera, metalColor: pMetal,
        hasBalcony: false,
      });
    }
  }

  // Rear facade windows (-Z)
  const rearCount = Math.max(1, Math.min(5, Math.floor((W - 2.0) / 3.8)));
  const rearSpan = W - 2.6;
  for (let i = 0; i < rearCount; i++) {
    const rx = rearCount === 1 ? 0 : -rearSpan * 0.5 + (rearSpan * (i + 0.5)) / rearCount;
    addWindowUnit(wpStucco.get(160), wpStone.get(350), wpGlass.get(30), wpMetal.get(400), {
      cx: rx, cy: ufWinY, cz: upperZ - upperD * 0.5,
      w: Math.min(1.5, (rearSpan / rearCount) * 0.52), h: 1.45, normalAxis: "Z", dir: -1,
      glassColor: cGlass, frameColor: pMetal, stoneColor: pCantera, metalColor: pMetal,
    });
  }

  // =========================================================================
  // 5. azotea_roof_parapet
  // =========================================================================
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rpRoof = createPrimPool(grpRoof, matRoof, "roof_slab");
  const rpTrim = createPrimPool(grpRoof, matCantera, "roof_trim");
  const rpStucco = createPrimPool(grpRoof, matStucco, "roof_stucco");
  const rpMetal = createPrimPool(grpRoof, matMetal, "roof_metal");
  const rpSolar = createPrimPool(grpRoof, matSolar, "roof_solar");
  const rpWood = createPrimPool(grpRoof, matWood, "roof_wood");

  const roofY = bodyTopY;
  const rD = upperD;
  const rZ = upperZ;
  const pThick = 0.28;

  // Waterproof azotea slab
  rpRoof.get(24).addBox(0, roofY + 0.08, rZ, W - 0.10, 0.16, rD - 0.10, cRoofCoat, { uvScale: 0.4 });

  // Perimeter parapet walls with coping
  const pCenterY = roofY + parapetH * 0.5;
  rpStucco.get(24).addBox(0, pCenterY, rZ + rD * 0.5 - pThick * 0.5, W, parapetH, pThick, pPrimary);
  rpStucco.get(24).addBox(0, pCenterY, rZ - rD * 0.5 + pThick * 0.5, W, parapetH, pThick, shadeColor(pPrimary, 0.92));
  rpStucco.get(24).addBox(-W * 0.5 + pThick * 0.5, pCenterY, rZ, pThick, parapetH, rD, shadeColor(pPrimary, 0.95));
  rpStucco.get(24).addBox(W * 0.5 - pThick * 0.5, pCenterY, rZ, pThick, parapetH, rD, shadeColor(pPrimary, 0.95));

  // Stepped coping molding + front cornice overhang
  const cOverhang = corniceStyle === "stepped" ? 0.26 : 0.34;
  rpTrim.get(24).addBox(0, roofY + parapetH + 0.055, rZ + rD * 0.5 - pThick * 0.5 + 0.04, W + 0.24, 0.11, pThick + cOverhang, pTrim);
  rpTrim.get(24).addBox(0, roofY + parapetH + 0.055, rZ - rD * 0.5 + pThick * 0.5, W + 0.16, 0.11, pThick + 0.12, shadeColor(pTrim, 0.92));
  rpTrim.get(24).addBox(-W * 0.5 + pThick * 0.5, roofY + parapetH + 0.055, rZ, pThick + 0.12, 0.11, rD + 0.16, pTrim);
  rpTrim.get(24).addBox(W * 0.5 - pThick * 0.5, roofY + parapetH + 0.055, rZ, pThick + 0.12, 0.11, rD + 0.16, pTrim);
  // Lower cornice drip band along roof slab line
  rpTrim.get(24).addBox(0, roofY - 0.06, rZ + rD * 0.5 + 0.10, W + 0.28, 0.16, 0.24, pCantera);

  // Rooftop stair bulkhead (cubo de escalera)
  const bhW = Math.min(3.1, W * 0.34);
  const bhD = Math.min(2.8, rD * 0.32);
  const bhH = 1.95;
  const bhX = -W * 0.5 + bhW * 0.5 + 0.65;
  const bhZ = rZ - rD * 0.5 + bhD * 0.5 + 0.65;
  if (W >= 8.0 && rD >= 8.0) {
    rpStucco.get(24).addBox(bhX, roofY + bhH * 0.5 + 0.14, bhZ, bhW, bhH, bhD, shadeColor(pPrimary, 1.04));
    rpTrim.get(24).addBox(bhX, roofY + bhH + 0.18, bhZ, bhW + 0.28, 0.14, bhD + 0.28, pTrim);
    rpMetal.get(24).addBox(bhX, roofY + 1.02, bhZ + bhD * 0.5 + 0.03, 0.92, 1.72, 0.06, pMetal);
    rpMetal.get(24).addBox(bhX + bhW * 0.5 + 0.025, roofY + 1.35, bhZ, 0.05, 0.52, 0.72, shadeColor(pMetal, 1.15));
  }

  // Lathed tinaco water tank on steel stand
  const tkX = W * 0.5 - Math.min(1.65, W * 0.22);
  const tkZ = rZ - rD * 0.5 + Math.min(1.65, rD * 0.22);
  const standH = 0.85;
  const legOff = 0.42;
  for (const lx of [-legOff, legOff]) {
    for (const lz of [-legOff, legOff]) {
      rpMetal.get(24).addBox(tkX + lx, roofY + 0.16 + standH * 0.5, tkZ + lz, 0.06, standH, 0.06, pMetal);
    }
  }
  rpMetal.get(24).addBox(tkX, roofY + 0.16 + standH, tkZ, legOff * 2.25, 0.07, legOff * 2.25, pMetal);
  // Lathed tank profile
  const tankProfile = [
    [0.0, 0.0], [0.54, 0.0], [0.56, 0.12], [0.58, 0.58],
    [0.56, 1.02], [0.46, 1.16], [0.22, 1.24], [0.24, 1.32],
    [0.0, 1.34],
  ];
  rpSolar.get(400).addLathe(tkX, roofY + 0.16 + standH + 0.035, tkZ, tankProfile, 16, cTinaco);
  // Vertical feed pipe
  rpMetal.get(120).addCylinder(tkX - 0.36, roofY + 0.14, tkZ + 0.44, 0.035, 0.035, standH + 0.35, 8, cBronze);

  // Solar water heater panels (warm-bronze / obsidian frame, ZERO cool-blue!)
  const solX = W >= 11.0 ? 0.4 : -W * 0.18;
  const solZ = rZ - rD * 0.12;
  const panelCount = W >= 14.0 ? 2 : 1;
  for (let p = 0; p < panelCount; p++) {
    const px = solX + (p - (panelCount - 1) * 0.5) * 1.45;
    // Angled support legs
    rpMetal.get(24).addBox(px - 0.52, roofY + 0.42, solZ - 0.45, 0.05, 0.58, 0.05, cBronze);
    rpMetal.get(24).addBox(px + 0.52, roofY + 0.42, solZ - 0.45, 0.05, 0.58, 0.05, cBronze);
    rpMetal.get(24).addBox(px - 0.52, roofY + 0.28, solZ + 0.45, 0.05, 0.28, 0.05, cBronze);
    rpMetal.get(24).addBox(px + 0.52, roofY + 0.28, solZ + 0.45, 0.05, 0.28, 0.05, cBronze);
    // Warm bronze frame & obsidian collector tubes
    rpMetal.get(24).addBox(px, roofY + 0.56, solZ, 1.24, 0.08, 1.32, cBronze, { yaw: 0 });
    rpSolar.get(24).addBox(px, roofY + 0.61, solZ, 1.12, 0.05, 1.20, cSolar);
    const tubeCount = 6;
    for (let t = 0; t < tubeCount; t++) {
      const tx = px - 0.46 + (0.92 * t) / (tubeCount - 1);
      rpMetal.get(60).addCylinder(tx, roofY + 0.635, solZ - 0.56, 0.022, 0.022, 0.04, 6, cBronze);
      rpSolar.get(24).addBox(tx, roofY + 0.645, solZ, 0.075, 0.03, 1.14, shadeColor(cSolar, 1.35));
    }
    // Insulated horizontal header drum
    rpMetal.get(160).addTube([[px - 0.58, roofY + 0.78, solZ - 0.52], [px + 0.58, roofY + 0.78, solZ - 0.52]], 0.14, 10, cBronze);
  }

  // Screened HVAC condenser unit
  const hvX = Math.max(-W * 0.32, W * 0.5 - 1.55);
  const hvZ = rZ + rD * 0.20;
  rpMetal.get(24).addBox(hvX, roofY + 0.52, hvZ, 1.02, 0.76, 0.68, cHvac);
  rpMetal.get(24).addBox(hvX, roofY + 0.92, hvZ, 1.08, 0.06, 0.74, shadeColor(cHvac, 0.85));
  rpSolar.get(120).addCylinder(hvX, roofY + 0.93, hvZ, 0.26, 0.26, 0.04, 12, cSolar);
  // Louver screen slats around HVAC
  for (let i = 0; i < 4; i++) {
    rpWood.get(24).addBox(hvX, roofY + 0.34 + i * 0.17, hvZ + 0.42, 1.24, 0.06, 0.04, cWood);
  }

  // Optional terrace pergola trellis near front azotea edge
  if (usePergola) {
    const pgW = Math.min(4.8, W * 0.38);
    const pgD = Math.min(3.4, rD * 0.32);
    const pgX = -W * 0.5 + pgW * 0.5 + 0.8;
    const pgZ = rZ + rD * 0.5 - pgD * 0.5 - 0.85;
    const pgH = 2.05;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        rpMetal.get(24).addBox(pgX + sx * (pgW * 0.5 - 0.08), roofY + 0.16 + pgH * 0.5, pgZ + sz * (pgD * 0.5 - 0.08), 0.10, pgH, 0.10, pMetal);
      }
    }
    rpMetal.get(24).addBox(pgX, roofY + 0.16 + pgH, pgZ - pgD * 0.5 + 0.08, pgW, 0.12, 0.12, pMetal);
    rpMetal.get(24).addBox(pgX, roofY + 0.16 + pgH, pgZ + pgD * 0.5 - 0.08, pgW, 0.12, 0.12, pMetal);
    const rafters = 8;
    for (let i = 0; i < rafters; i++) {
      const rx = pgX - pgW * 0.46 + (pgW * 0.92 * i) / (rafters - 1);
      rpWood.get(24).addBox(rx, roofY + 0.16 + pgH + 0.08, pgZ, 0.07, 0.10, pgD, cWood);
    }
  }

  // Compact-lot architectural enrichment (authentic Real Vallarta finish)
  // 1) Fluted cantera colonnettes flanking entrance_main
  for (const sx of [-1, 1]) {
    epStone.get(400).addCylinder(sx * (portalW * 0.5 + 0.42), banquetaH + 0.36, frontFacadeZ + 0.24, 0.12, 0.105, portalH - 0.62, 16, pCantera, { flutes: 10, fluteDepth: 0.08 });
    epStone.get(160).addCylinder(sx * (portalW * 0.5 + 0.42), banquetaH + 0.22, frontFacadeZ + 0.24, 0.15, 0.14, 0.14, 12, shadeColor(pCantera, 0.88));
    epStone.get(160).addCylinder(sx * (portalW * 0.5 + 0.42), banquetaH + portalH - 0.26, frontFacadeZ + 0.24, 0.12, 0.16, 0.14, 12, shadeColor(pCantera, 1.04));
  }
  // 2) Roofline dentil molding along front parapet cornice
  const dentilCount = 14;
  for (let i = 0; i < dentilCount; i++) {
    const dx = -W * 0.46 + (W * 0.92 * i) / (dentilCount - 1);
    rpTrim.get(24).addBox(dx, roofY + parapetH - 0.06, rZ + rD * 0.5 + 0.09, 0.16, 0.12, 0.14, shadeColor(pCantera, 1.05));
    rpTrim.get(24).addBox(dx, roofY - 0.16, rZ + rD * 0.5 + 0.08, 0.14, 0.10, 0.12, shadeColor(pCantera, 0.92));
  }
  // 3) Rooftop terracotta urn planters with rounded shrubs
  const bpUrnFoliage = createPrimPool(grpRoof, matFoliage, "roof_foliage");
  for (const sx of [-1, 1]) {
    const ux = sx * (W * 0.34);
    const uz = rZ + rD * 0.32;
    rpTrim.get(280).addLathe(ux, roofY + 0.16, uz, [
      [0.0, 0.0], [0.22, 0.0], [0.26, 0.14], [0.34, 0.42], [0.30, 0.56], [0.36, 0.62], [0.0, 0.62],
    ], 14, pTerracotta);
    bpUrnFoliage.get(400).addSphere(ux, roofY + 0.98, uz, 0.38, 0.34, 0.38, 10, 14, cFoliage);
    bpUrnFoliage.get(300).addSphere(ux + 0.14 * sx, roofY + 1.16, uz - 0.08, 0.24, 0.22, 0.24, 8, 12, shadeColor(cFoliage, 1.14));
  }
  // 4) Rooftop masonry vent stack, curved weather cap & steel safety railing
  const vx = -W * 0.26;
  const vz = rZ - rD * 0.24;
  rpStucco.get(24).addBox(vx, roofY + 0.56, vz, 0.85, 0.82, 0.85, shadeColor(pPrimary, 1.05));
  rpMetal.get(220).addCylinder(vx, roofY + 0.97, vz, 0.14, 0.12, 0.95, 14, pMetal);
  rpMetal.get(220).addCylinder(vx, roofY + 1.92, vz, 0.22, 0.04, 0.18, 14, cBronze);
  // Decorative front rooftop wrought-iron safety rail
  const rrY = roofY + parapetH + 0.11;
  const rrZ = rZ + rD * 0.5 - pThick * 0.5;
  rpMetal.get(24).addBox(0, rrY + 0.34, rrZ, W * 0.92, 0.036, 0.036, pMetal);
  const rPostCount = 24;
  for (let i = 0; i <= rPostCount; i++) {
    const px = -W * 0.46 + (W * 0.92 * i) / rPostCount;
    rpMetal.get(24).addBox(px, rrY + 0.17, rrZ, 0.028, 0.34, 0.028, pMetal);
  }
  // 5) Twin sculpted sidewalk corner urns with lush foliage lobes
  const urnZ = frontFacadeZ + sidewalkD * 0.52;
  for (const sx of [-1, 1]) {
    const ux = sx * (portalW * 0.5 + 0.72);
    bpStone.get(280).addLathe(ux, banquetaH, urnZ, [
      [0.0, 0.0], [0.16, 0.0], [0.19, 0.12], [0.24, 0.34], [0.21, 0.46], [0.26, 0.52], [0.0, 0.52],
    ], 14, pTerracotta);
    bpFol.get(380).addSphere(ux, banquetaH + 0.78, urnZ, 0.28, 0.26, 0.28, 10, 14, cFoliage);
  }

  // Assemble hierarchical glTF nodes
  const nBanqueta = scene.addNode({ name: "banqueta_016m_curb", mesh: grpBanqueta.index });
  const nMass = scene.addNode({ name: "primary_building_mass", mesh: grpMass.index });
  const nWin = scene.addNode({ name: "street_facade_windows", mesh: grpWin.index });
  const nEnt = scene.addNode({ name: "entrance_main", mesh: grpEnt.index });
  const nRoof = scene.addNode({ name: "azotea_roof_parapet", mesh: grpRoof.index });

  const rootName = `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: [nBanqueta, nMass, nWin, nEnt, nRoof],
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
    isRoot: true,
  });

  const glbPath = path.join(__dirname, entry.glbFile);
  const stats = scene.writeGlb(glbPath);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: `build_${entry.id}.mjs`,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? 0.0,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: sanitizeHex(entry.uiAccentHex, "#FF6B00"),
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: Number(frontFacadeZ.toFixed(3)),
        widthM: Number(portalW.toFixed(3)),
        heightM: Number(portalH.toFixed(3)),
        hollowDepthM: Number(vestD.toFixed(3)),
      },
    ],
    stats,
  };

  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`[${entry.id}] Built ${entry.glbFile}: ${stats.triangles} tris, ${stats.kb} KB, minY=${stats.bboxMin[1]}`);
}

build();
