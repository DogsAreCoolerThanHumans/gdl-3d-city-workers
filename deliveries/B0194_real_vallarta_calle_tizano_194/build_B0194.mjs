#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Builder for Guadalajara Wave-10 Block Shard B0194
 * License: MIT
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
const REPO_ROOT = path.resolve(__dirname, "../..");
const SHARD_ID = "B0194";

function loadEntry() {
  const queue = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "WORK_QUEUE.json"), "utf8"));
  const shards = Array.isArray(queue) ? queue : (queue.shards || []);
  const entry = shards.find((s) => s.id === SHARD_ID);
  if (!entry) throw new Error("Missing WORK_QUEUE entry for " + SHARD_ID);
  return entry;
}

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1337;
}

function createRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeWarmHex(hex, fallback = "#C8A98A") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 20 && b > 85) || (g > 130 && b > 130 && r < 100)) {
    const lum = Math.round(r * 0.35 + g * 0.45 + b * 0.2);
    r = clamp(lum + 18, 45, 220);
    g = clamp(lum + 6, 40, 200);
    b = clamp(lum - 16, 30, 165);
  }
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function createPrimPool(grp, matIdx, baseName, maxVerts = 46000) {
  let idx = 0;
  let current = grp.addPrimitive(matIdx, baseName + "_" + idx);
  return {
    get(estVerts = 512) {
      if (current.vertexCount + estVerts > maxVerts) {
        idx++;
        current = grp.addPrimitive(matIdx, baseName + "_" + idx);
      }
      return current;
    },
    get all() {
      return current;
    },
  };
}

function addFramedWindow(
  mbWall,
  mbTrim,
  mbGlass,
  mbIron,
  cx,
  yBottom,
  wallZ,
  winW,
  winH,
  normalSign,
  cTrim,
  cGlass,
  cIron,
  cSill,
  opts = {}
) {
  const hasBalcony = Boolean(opts.hasBalcony);
  const frameD = 0.14;
  const frameT = 0.095;
  const recessZ = wallZ - normalSign * 0.08;
  const outZ = wallZ + normalSign * 0.05;
  const cy = yBottom + winH * 0.5;

  // Recessed glass pane
  mbGlass.addBox(cx, cy, recessZ, winW - frameT * 1.4, winH - frameT * 1.4, 0.05, cGlass, { aoStrength: 0.22 });

  // Outer perimeter frame
  mbTrim.addBox(cx, yBottom + frameT * 0.5, outZ, winW, frameT, frameD, cTrim);
  mbTrim.addBox(cx, yBottom + winH - frameT * 0.5, outZ, winW, frameT, frameD, cTrim);
  mbTrim.addBox(cx - winW * 0.5 + frameT * 0.5, cy, outZ, frameT, winH, frameD, cTrim);
  mbTrim.addBox(cx + winW * 0.5 - frameT * 0.5, cy, outZ, frameT, winH, frameD, cTrim);

  // Mullions & transoms
  mbIron.addBox(cx, cy, recessZ + normalSign * 0.04, 0.045, winH - frameT * 1.5, 0.045, cIron);
  mbIron.addBox(cx, yBottom + winH * 0.56, recessZ + normalSign * 0.04, winW - frameT * 1.5, 0.04, 0.04, cIron);
  if (winW > 1.65) {
    mbIron.addBox(cx - winW * 0.22, cy, recessZ + normalSign * 0.04, 0.038, winH - frameT * 1.5, 0.04, cIron);
    mbIron.addBox(cx + winW * 0.22, cy, recessZ + normalSign * 0.04, 0.038, winH - frameT * 1.5, 0.04, cIron);
  }

  // Projecting sill molding & upper lintel cornice
  mbTrim.addBox(cx, yBottom - 0.055, wallZ + normalSign * 0.13, winW + 0.22, 0.10, 0.24, cSill);
  mbTrim.addBox(cx, yBottom - 0.12, wallZ + normalSign * 0.09, winW + 0.14, 0.05, 0.15, shadeColor(cSill, 0.88));
  mbTrim.addBox(cx, yBottom + winH + 0.065, wallZ + normalSign * 0.12, winW + 0.24, 0.11, 0.22, cSill);
  mbTrim.addBox(cx, yBottom + winH + 0.14, wallZ + normalSign * 0.15, winW + 0.30, 0.055, 0.28, shadeColor(cSill, 1.06));

  // Optional wrought-iron herreria balcony / juliet railing
  if (hasBalcony) {
    const balD = opts.balconyDepth ?? 0.52;
    const balW = winW + 0.34;
    const balSlabZ = wallZ + normalSign * (balD * 0.5);
    const railH = 0.94;
    const railZ = wallZ + normalSign * (balD - 0.05);

    // Slab + corbels
    mbTrim.addBox(cx, yBottom - 0.11, balSlabZ, balW, 0.14, balD, cSill);
    const corbCount = balW > 2.2 ? 3 : 2;
    for (let c = 0; c < corbCount; c++) {
      const t = corbCount === 1 ? 0 : c / (corbCount - 1) - 0.5;
      mbTrim.addBox(cx + t * (balW - 0.32), yBottom - 0.27, wallZ + normalSign * (balD * 0.42), 0.14, 0.20, balD * 0.72, shadeColor(cSill, 0.9));
    }

    // Top & bottom rails
    mbIron.addBox(cx, yBottom + railH, railZ, balW, 0.048, 0.055, cIron);
    mbIron.addBox(cx, yBottom + 0.09, railZ, balW, 0.04, 0.045, cIron);
    // Side returns
    for (const sx of [-1, 1]) {
      const px = cx + sx * (balW * 0.5 - 0.025);
      mbIron.addBox(px, yBottom + railH, wallZ + normalSign * (balD * 0.5), 0.048, 0.048, balD, cIron);
      mbIron.addBox(px, yBottom + 0.09, wallZ + normalSign * (balD * 0.5), 0.04, 0.04, balD, cIron);
      mbIron.addBox(px, yBottom + railH * 0.5, railZ, 0.055, railH, 0.055, cIron);
    }

    // Vertical balusters
    const balCount = Math.max(6, Math.round(balW / 0.14));
    for (let b = 0; b <= balCount; b++) {
      const bx = cx - balW * 0.5 + 0.04 + (b / balCount) * (balW - 0.08);
      mbIron.addCylinder(bx, yBottom + 0.09, railZ, 0.014, 0.014, railH - 0.09, 6, cIron);
      if (b % 2 === 0 && b < balCount) {
        const mx = bx + (balW - 0.08) / (balCount * 2);
        mbIron.addBox(mx, yBottom + railH * 0.54, railZ, 0.075, 0.075, 0.025, shadeColor(cIron, 1.2));
      }
    }

    // Side balusters
    const sideBal = Math.max(2, Math.round(balD / 0.16));
    for (const sx of [-1, 1]) {
      const px = cx + sx * (balW * 0.5 - 0.025);
      for (let sb = 1; sb < sideBal; sb++) {
        const bz = wallZ + normalSign * ((sb / sideBal) * (balD - 0.05));
        mbIron.addCylinder(px, yBottom + 0.09, bz, 0.013, 0.013, railH - 0.09, 6, cIron);
      }
    }
  }

  // Optional side-mounted window for X walls handled separately
  void mbWall;
}

function addSideWindow(
  mbTrim,
  mbGlass,
  mbIron,
  wallX,
  yBottom,
  cz,
  winW,
  winH,
  normalSign,
  cTrim,
  cGlass,
  cIron,
  cSill
) {
  const frameD = 0.12;
  const frameT = 0.085;
  const recessX = wallX - normalSign * 0.06;
  const outX = wallX + normalSign * 0.045;
  const cy = yBottom + winH * 0.5;

  mbGlass.addBox(recessX, cy, cz, 0.05, winH - frameT * 1.4, winW - frameT * 1.4, cGlass, { aoStrength: 0.24 });
  mbTrim.addBox(outX, yBottom + frameT * 0.5, cz, frameD, frameT, winW, cTrim);
  mbTrim.addBox(outX, yBottom + winH - frameT * 0.5, cz, frameD, frameT, winW, cTrim);
  mbTrim.addBox(outX, cy, cz - winW * 0.5 + frameT * 0.5, frameD, winH, frameT, cTrim);
  mbTrim.addBox(outX, cy, cz + winW * 0.5 - frameT * 0.5, frameD, winH, frameT, cTrim);
  mbIron.addBox(recessX + normalSign * 0.035, cy, cz, 0.04, winH - frameT * 1.5, 0.04, cIron);
  mbIron.addBox(recessX + normalSign * 0.035, yBottom + winH * 0.56, cz, 0.035, 0.035, winW - frameT * 1.5, cIron);
  mbTrim.addBox(wallX + normalSign * 0.11, yBottom - 0.05, cz, 0.22, 0.09, winW + 0.18, cSill);
  mbTrim.addBox(wallX + normalSign * 0.10, yBottom + winH + 0.06, cz, 0.20, 0.10, winW + 0.20, cSill);
}

function build() {
  const entry = loadEntry();
  const rng = createRng(hashSeed(entry.id));

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const floors = Math.max(1, Math.round(entry.floors || 2));
  const halfW = W * 0.5;
  const halfD = D * 0.5;

  // Sidewalk extends on +Z street front and subtly along sides
  const sidewalkFrontD = clamp(2.1 + rng() * 0.35, 2.0, 2.55);
  const sideApron = 0.55;
  const curbH = 0.16;
  const frontFacadeZ = halfD;
  const backFacadeZ = -halfD;

  // Floor heights
  const groundFloorH = clamp(H / floors + 0.15, 3.6, 4.15);
  const upperFloorH = floors > 1 ? (H - groundFloorH) / (floors - 1) : 0;

  // Portal dimensions (hollow walkable doorway aligned to +Z)
  const portalW = W < 6.0 ? clamp(W * 0.5, 2.1, 2.8) : clamp(2.65 + rng() * 0.35, 2.6, 3.0);
  const portalH = clamp(3.25 + rng() * 0.15, 3.2, Math.min(3.55, groundFloorH - 0.35));
  const vestD = clamp(Math.min(4.8, D * 0.45), 2.4, 4.8);

  // Palette sanitization (Zero-Blue OLED)
  const pal = (entry.paletteHexes || ["#A8998E", "#E8DDD0", "#C88A5A", "#D9C3A8", "#5B4A3F"]).map((h) => sanitizeWarmHex(h));
  const accentHex = sanitizeWarmHex(entry.uiAccentHex || "#D8914E", "#D8914E");

  const cMain = hexToLinear(pal[0]);
  const cLight = hexToLinear(pal[1]);
  const cTerracotta = hexToLinear(pal[2]);
  const cCantera = hexToLinear(pal[3]);
  const cDark = hexToLinear(pal[4]);
  const cAccent = hexToLinear(accentHex);

  const cConcrete = hexToLinear("#B7AFA4");
  const cCurbEdge = hexToLinear("#9A9288");
  const cSoil = hexToLinear("#4E3C2C");
  const cTrunk = hexToLinear("#5C4330");
  const cFoliage = rng() > 0.45 ? hexToLinear("#3B6342") : hexToLinear("#4A6B3F");
  const cIron = hexToLinear("#2A2623");
  const cGlass = hexToLinear("#26221F");
  const cWood = hexToLinear("#6E4427");
  const cTinaco = hexToLinear("#4A443F");
  const cSolar = hexToLinear("#3A2E25");
  const cCopper = hexToLinear("#A86E3E");
  const cAzotea = rng() > 0.4 ? shadeColor(cTerracotta, 0.86) : hexToLinear("#D8CFC3");
  const cGlow = hexToLinear("#FFB74D");
  const cVestFloor = shadeColor(cCantera, 0.92);
  const cVestWall = shadeColor(cLight, 0.95);
  const cStuccoVar = shadeColor(cMain, 0.93 + rng() * 0.14);

  const scene = new GltfSceneBuilder(entry.id + "_Scene");

  const matStucco = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const matCantera = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.84, metallicFactor: 0.03 });
  const matConcrete = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.91, metallicFactor: 0.01 });
  const matIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const matGlass = scene.addMaterial("Window_Glass_Obsidian", { roughnessFactor: 0.14, metallicFactor: 0.35 });
  const matWood = scene.addMaterial("Cedar_Wood", { roughnessFactor: 0.68, metallicFactor: 0.04 });
  const matAzotea = scene.addMaterial("Azotea_Waterproof", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const matFoliage = scene.addMaterial("Foliage_Mat", { roughnessFactor: 0.82, metallicFactor: 0.01 });
  const matEmissive = scene.addMaterial("Warm_Amber_Sconce", {
    roughnessFactor: 0.25,
    metallicFactor: 0.0,
    emissiveFactor: [1.0, 0.62, 0.22],
  });

  // =========================================================================
  // 1. banqueta_016m_curb
  // =========================================================================
  const grpBanqueta = scene.createMeshGroup("banqueta_016m_curb");
  const pBConc = createPrimPool(grpBanqueta, matConcrete, "banq_conc");
  const pBCan = createPrimPool(grpBanqueta, matCantera, "banq_can");
  const pBIron = createPrimPool(grpBanqueta, matIron, "banq_iron");
  const pBFol = createPrimPool(grpBanqueta, matFoliage, "banq_fol");
  const pBWood = createPrimPool(grpBanqueta, matWood, "banq_wood");
  const pBEm = createPrimPool(grpBanqueta, matEmissive, "banq_em");

  const swWidth = W + sideApron * 2;
  const swFrontZ1 = frontFacadeZ + sidewalkFrontD;
  const swCenterZ = frontFacadeZ + sidewalkFrontD * 0.5;

  // Main 0.16m raised front sidewalk apron (resting strictly at Y = 0.0000)
  pBConc.get().addBox(0, curbH * 0.5, swCenterZ, swWidth, curbH, sidewalkFrontD, cConcrete);

  // Subtle side aprons along -X and +X
  for (const sx of [-1, 1]) {
    const ax = sx * (halfW + sideApron * 0.5);
    pBConc.get().addBox(ax, curbH * 0.5, 0, sideApron, curbH, D, shadeColor(cConcrete, 0.96));
  }

  // Beveled curb stones along +Z street edge
  const curbSegW = 1.05;
  const curbCount = Math.max(4, Math.floor(swWidth / curbSegW));
  const actualSegW = swWidth / curbCount;
  for (let i = 0; i < curbCount; i++) {
    const sx = -swWidth * 0.5 + (i + 0.5) * actualSegW;
    const isDriveDip = Math.abs(sx) < portalW * 0.55;
    const ch = isDriveDip ? curbH * 0.55 : curbH;
    const tone = i % 2 === 0 ? cCurbEdge : shadeColor(cCurbEdge, 0.94);
    pBConc.get().addBox(sx, ch * 0.5, swFrontZ1 + 0.075, actualSegW - 0.025, ch, 0.16, tone);
    // Sidewalk joint expansion lines
    pBCan.get().addBox(sx, curbH + 0.008, swCenterZ, actualSegW - 0.04, 0.016, sidewalkFrontD - 0.12, shadeColor(cConcrete, 0.91 + (i % 3) * 0.03));
  }

  // Recessed entry apron leading to entrance_main
  pBCan.get().addBox(0, curbH + 0.012, frontFacadeZ + sidewalkFrontD * 0.45, portalW + 0.85, 0.024, sidewalkFrontD * 0.86, shadeColor(cCantera, 0.95));

  // Street bollards flanking entrance apron
  for (const sx of [-1, 1]) {
    const bx = sx * (portalW * 0.5 + 0.62);
    const bz = swFrontZ1 - 0.28;
    pBIron.get().addCylinder(bx, curbH, bz, 0.075, 0.062, 0.72, 10, cIron);
    pBIron.get().addCylinder(bx, curbH + 0.72, bz, 0.062, 0.045, 0.06, 10, shadeColor(cCopper, 0.95));
    pBEm.get().addCylinder(bx, curbH + 0.62, bz, 0.068, 0.068, 0.055, 10, cGlow);
  }

  // Planter pit(s) + sculpted tree cluster (never blocking entrance_main!)
  const planterSideList = W >= 11.5 ? [-1, 1] : [rng() > 0.5 ? 1 : -1];
  for (let pi = 0; pi < planterSideList.length; pi++) {
    const side = planterSideList[pi];
    const px = side * clamp(portalW * 0.5 + 1.85 + (W - 7.4) * 0.18, portalW * 0.5 + 1.65, halfW - 0.45);
    const pz = frontFacadeZ + sidewalkFrontD * 0.58;
    const pitW = clamp(Math.min(1.35, (halfW - portalW * 0.5) * 0.68), 0.95, 1.45);
    const pitD = 1.1;

    // Raised planter curb border
    pBCan.get().addBox(px, curbH + 0.09, pz - pitD * 0.5, pitW, 0.18, 0.12, cCantera);
    pBCan.get().addBox(px, curbH + 0.09, pz + pitD * 0.5, pitW, 0.18, 0.12, cCantera);
    pBCan.get().addBox(px - pitW * 0.5 + 0.06, curbH + 0.09, pz, 0.12, 0.18, pitD - 0.12, cCantera);
    pBCan.get().addBox(px + pitW * 0.5 - 0.06, curbH + 0.09, pz, 0.12, 0.18, pitD - 0.12, cCantera);
    pBConc.get().addBox(px, curbH + 0.04, pz, pitW - 0.16, 0.08, pitD - 0.16, cSoil);

    // Sculpted street tree
    const treeH = clamp(3.3 + rng() * 1.1, 3.0, 4.4);
    pBFol.get(3200).addTreeCluster(px, curbH + 0.06, pz, 1, 0.3, treeH, cTrunk, cFoliage, {
      seed: hashSeed(entry.id + "_tree_" + pi),
      trunkSegs: 10,
      canopyLatSegs: 8,
      canopyLonSegs: 10,
      planter: false,
    });
    // Low ornamental shrub accents next to trunk
    pBFol.get(800).addSphere(px - side * 0.24, curbH + 0.22, pz + 0.14, 0.24, 0.17, 0.21, 7, 10, shadeColor(cFoliage, 1.12));
    pBFol.get(800).addSphere(px + side * 0.22, curbH + 0.19, pz - 0.16, 0.19, 0.14, 0.18, 7, 10, shadeColor(cFoliage, 0.92));
  }

  // Street pedestrian lamp post on opposite side (or corner)
  const lampSide = planterSideList.length === 1 ? -planterSideList[0] : 1;
  const lampX = lampSide * Math.min(halfW - 0.35, portalW * 0.5 + 1.45);
  const lampZ = swFrontZ1 - 0.32;
  if (Math.abs(lampX - (planterSideList[0] * 2.1)) > 0.7 || planterSideList.length === 2) {
    pBIron.get().addCylinder(lampX, curbH, lampZ, 0.11, 0.085, 0.42, 10, cIron);
    pBIron.get().addCylinder(lampX, curbH + 0.42, lampZ, 0.055, 0.04, 3.15, 10, cIron);
    pBIron.get().addBox(lampX, curbH + 3.55, lampZ, 0.28, 0.07, 0.28, cIron);
    pBEm.get().addCylinder(lampX, curbH + 3.22, lampZ, 0.12, 0.14, 0.30, 8, cGlow);
  }
  void pBWood;

  // =========================================================================
  // 2. primary_building_mass (SPLIT +Z front ground floor wall for portal!)
  // =========================================================================
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const pMStucco = createPrimPool(grpMass, matStucco, "mass_stucco");
  const pMCan = createPrimPool(grpMass, matCantera, "mass_cantera");
  const pMConc = createPrimPool(grpMass, matConcrete, "mass_conc");
  const pMWood = createPrimPool(grpMass, matWood, "mass_wood");

  const wallT = 0.42;
  const plH = 0.68;

  // Ground foundation base slab (sits strictly at Y = 0.0000)
  pMConc.get().addBox(0, curbH * 0.5, 0, W, curbH, D, shadeColor(cConcrete, 0.9));

  // Rear solid mass behind vestibule (so the portal depth is genuinely hollow!)
  const rearMassD = Math.max(1.2, D - vestD);
  const rearMassCenterZ = backFacadeZ + rearMassD * 0.5;
  pMStucco.get().addBox(0, curbH + (groundFloorH - curbH) * 0.5, rearMassCenterZ, W, groundFloorH - curbH, rearMassD, cStuccoVar);

  // Side flanking ground-floor wings along the vestibule depth
  const sideWingW = Math.max(0.5, (W - portalW) * 0.5);
  const vestCenterZ = frontFacadeZ - vestD * 0.5;
  for (const sx of [-1, 1]) {
    const wx = sx * (portalW * 0.5 + sideWingW * 0.5);
    pMStucco.get().addBox(wx, curbH + (groundFloorH - curbH) * 0.5, vestCenterZ, sideWingW, groundFloorH - curbH, vestD, cStuccoVar);
    // Exterior plinth zocalo band on front + sides
    pMCan.get().addBox(wx, curbH + plH * 0.5, frontFacadeZ + 0.03, sideWingW + 0.06, plH, 0.08, cCantera);
    pMCan.get().addBox(sx * (halfW + 0.03), curbH + plH * 0.5, 0, 0.08, plH, D + 0.04, shadeColor(cCantera, 0.94));
  }
  // Rear plinth zocalo
  pMCan.get().addBox(0, curbH + plH * 0.5, backFacadeZ - 0.03, W + 0.06, plH, 0.08, shadeColor(cCantera, 0.92));

  // Upper lintel / spandrel spanning above entrance_main cutout
  const spandrelH = groundFloorH - portalH;
  if (spandrelH > 0.08) {
    pMStucco.get().addBox(0, portalH + spandrelH * 0.5, vestCenterZ, portalW, spandrelH, vestD, cStuccoVar);
  }

  // Front facade architectural pilasters
  const pilCount = W >= 20 ? 6 : W >= 12 ? 4 : 2;
  for (let i = 0; i < pilCount; i++) {
    const t = pilCount === 1 ? 0 : i / (pilCount - 1) - 0.5;
    const px = t * (W - 0.42);
    if (Math.abs(px) < portalW * 0.5 + 0.18) continue;
    pMCan.get().addBox(px, curbH + (H - curbH) * 0.5, frontFacadeZ + 0.075, 0.34, H - curbH, 0.15, shadeColor(cCantera, 1.03));
    pMCan.get().addBox(px, H - 0.18, frontFacadeZ + 0.13, 0.46, 0.24, 0.26, shadeColor(cCantera, 1.08));
  }

  // Upper floors stepped Guadalajara modernista mass
  const upperStartY = groundFloorH;
  const upperTotalH = H - upperStartY;
  if (upperTotalH > 0.5) {
    const hasSetback = D > 11.5 && rng() > 0.35;
    const frontShift = hasSetback ? 0.38 : 0.0;
    const uDepth = D - frontShift;
    const uCenterZ = backFacadeZ + uDepth * 0.5;
    const uColor = rng() > 0.5 ? shadeColor(cLight, 0.98) : shadeColor(cMain, 1.06);
    pMStucco.get().addBox(0, upperStartY + upperTotalH * 0.5, uCenterZ, W - 0.06, upperTotalH, uDepth, uColor);

    // Subtle vertical modernista feature fins on upper facade
    const finCount = Math.max(2, Math.floor(W / 3.8));
    for (let f = 0; f < finCount; f++) {
      const fx = -halfW + 0.65 + (f / Math.max(1, finCount - 1)) * (W - 1.3);
      if (Math.abs(fx) < 0.8) continue;
      pMCan.get().addBox(fx, upperStartY + upperTotalH * 0.5, frontFacadeZ - frontShift + 0.12, 0.18, upperTotalH - 0.16, 0.26, shadeColor(cTerracotta, 0.92));
    }

    // Inter-floor belt course / stringcourse molding
    pMCan.get().addCorniceProfile(
      -halfW - 0.12,
      upperStartY - 0.08,
      frontFacadeZ + 0.02,
      W + 0.24,
      0.24,
      [[0, 0], [0.08, 0.06], [0.18, 0.14], [0.24, 0.22], [0.0, 0.24]],
      cCantera
    );
    // Side & rear belt courses
    pMCan.get().addBox(0, upperStartY, backFacadeZ - 0.08, W + 0.16, 0.20, 0.18, shadeColor(cCantera, 0.94));
    for (const sx of [-1, 1]) {
      pMCan.get().addBox(sx * (halfW + 0.08), upperStartY, 0, 0.18, 0.20, D + 0.16, shadeColor(cCantera, 0.96));
    }
  }

  // Side accent pergola trellis on wider buildings
  if (W >= 13.0) {
    const pergW = Math.min(4.2, W * 0.28);
    const pergX = (rng() > 0.5 ? 1 : -1) * (halfW - pergW * 0.5 - 0.35);
    const pergY = groundFloorH + 0.08;
    for (let r = 0; r < 6; r++) {
      const rx = pergX - pergW * 0.45 + (r / 5) * (pergW * 0.9);
      pMWood.get().addBox(rx, pergY, frontFacadeZ + 0.32, 0.09, 0.16, 0.68, cWood);
    }
    pMWood.get().addBox(pergX, pergY + 0.06, frontFacadeZ + 0.62, pergW, 0.12, 0.10, shadeColor(cWood, 0.9));
  }

  // Upper facade cornice crown along +Z
  pMCan.get().addCorniceProfile(
    -halfW - 0.18,
    H - 0.18,
    frontFacadeZ + 0.04,
    W + 0.36,
    0.34,
    [[0, 0], [0.12, 0.06], [0.24, 0.12], [0.34, 0.22], [0.34, 0.32], [0, 0.34]],
    shadeColor(cCantera, 1.04)
  );
  void wallT;

  // =========================================================================
  // 3. street_facade_windows (split around doorway on ground floor!)
  // =========================================================================
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const pWTrim = createPrimPool(grpWin, matCantera, "win_trim");
  const pWGlass = createPrimPool(grpWin, matGlass, "win_glass");
  const pWIron = createPrimPool(grpWin, matIron, "win_iron");
  const pWWall = createPrimPool(grpWin, matStucco, "win_wall");

  // Ground floor side bay windows (strictly outside entrance_main portal!)
  const usableWingW = (W - portalW) * 0.5;
  if (usableWingW >= 1.55) {
    const gfWinPerSide = Math.max(1, Math.floor((usableWingW - 0.5) / 2.6));
    const gfWinW = clamp((usableWingW - 0.55 * (gfWinPerSide + 1)) / gfWinPerSide, 0.85, 1.65);
    const gfWinH = 1.62;
    const gfWinY = curbH + 1.02;
    for (const sx of [-1, 1]) {
      for (let i = 0; i < gfWinPerSide; i++) {
        const innerX = portalW * 0.5 + 0.45;
        const outerX = halfW - 0.45;
        const t = gfWinPerSide === 1 ? 0.5 : (i + 0.5) / gfWinPerSide;
        const wx = sx * (innerX + t * (outerX - innerX));
        addFramedWindow(
          pWWall.get(),
          pWTrim.get(),
          pWGlass.get(),
          pWIron.get(),
          wx,
          gfWinY,
          frontFacadeZ,
          gfWinW,
          gfWinH,
          1,
          cLight,
          cGlass,
          cIron,
          cCantera,
          { hasBalcony: false }
        );
        // Ground-floor wrought-iron security grille bars
        const gx0 = wx - gfWinW * 0.42;
        const gBars = 4;
        for (let b = 0; b <= gBars; b++) {
          const bx = gx0 + (b / gBars) * (gfWinW * 0.84);
          pWIron.get().addCylinder(bx, gfWinY + 0.08, frontFacadeZ + 0.09, 0.014, 0.014, gfWinH - 0.16, 6, cIron);
        }
      }
    }
  }

  // Upper floor street facade windows + herreria balconies
  const uFrontZ = D > 11.5 && upperTotalH > 0.5 ? frontFacadeZ - (rng() > 0.35 ? 0.0 : 0.0) : frontFacadeZ;
  const upperBays = clamp(Math.floor(W / 3.1), 2, 7);
  const baySpan = (W - 1.1) / upperBays;
  const upperWinW = clamp(baySpan * 0.56, 1.15, 2.15);
  const upperWinH = clamp(upperFloorH * 0.58, 1.45, 2.05);
  const upperWinY = groundFloorH + 0.72;
  for (let b = 0; b < upperBays; b++) {
    const wx = -halfW + 0.55 + (b + 0.5) * baySpan;
    const isBalcony = b % 2 === 0 || upperBays <= 3 || Math.abs(wx) < 1.2;
    addFramedWindow(
      pWWall.get(),
      pWTrim.get(),
      pWGlass.get(),
      pWIron.get(),
      wx,
      upperWinY,
      uFrontZ,
      upperWinW,
      upperWinH,
      1,
      cLight,
      cGlass,
      cIron,
      cCantera,
      { hasBalcony: isBalcony, balconyDepth: 0.48 + (Math.abs(wx) < 1.2 ? 0.12 : 0.0) }
    );
  }

  // Side facade fenestration (+X and -X)
  const sideBays = clamp(Math.floor(D / 4.2), 2, 5);
  const sideWinW = clamp(Math.min(1.55, (D - 1.6) / sideBays * 0.52), 0.95, 1.55);
  for (const sx of [-1, 1]) {
    for (let b = 0; b < sideBays; b++) {
      const wz = -halfD + 1.0 + ((b + 0.5) / sideBays) * (D - 2.0);
      addSideWindow(pWTrim.get(), pWGlass.get(), pWIron.get(), sx * halfW, groundFloorH + 0.85, wz, sideWinW, 1.48, sx, cLight, cGlass, cIron, cCantera);
      if (b % 2 === 0) {
        addSideWindow(pWTrim.get(), pWGlass.get(), pWIron.get(), sx * halfW, curbH + 1.2, wz, sideWinW * 0.86, 1.32, sx, cLight, cGlass, cIron, cCantera);
      }
    }
  }

  // Rear facade fenestration (-Z)
  const rearBays = clamp(Math.floor(W / 3.8), 2, 5);
  for (let b = 0; b < rearBays; b++) {
    const wx = -halfW + 0.9 + ((b + 0.5) / rearBays) * (W - 1.8);
    addFramedWindow(
      pWWall.get(),
      pWTrim.get(),
      pWGlass.get(),
      pWIron.get(),
      wx,
      groundFloorH + 0.88,
      backFacadeZ,
      1.32,
      1.38,
      -1,
      cLight,
      cGlass,
      cIron,
      cCantera,
      { hasBalcony: false }
    );
  }

  // =========================================================================
  // 4. entrance_main (hollow walkable doorway portal aligned to +Z)
  // =========================================================================
  const grpEnt = scene.createMeshGroup("entrance_main");
  const pECan = createPrimPool(grpEnt, matCantera, "ent_cantera");
  const pEStucco = createPrimPool(grpEnt, matStucco, "ent_stucco");
  const pEWood = createPrimPool(grpEnt, matWood, "ent_wood");
  const pEIron = createPrimPool(grpEnt, matIron, "ent_iron");
  const pEGlass = createPrimPool(grpEnt, matGlass, "ent_glass");
  const pEEm = createPrimPool(grpEnt, matEmissive, "ent_em");

  // Vestibule floor (slightly stepped from sidewalk curb)
  const vFloorY = curbH + 0.02;
  pECan.get().addBox(0, vFloorY * 0.5, frontFacadeZ - vestD * 0.5, portalW, vFloorY, vestD, cVestFloor);
  // Beveled stone threshold strip
  pECan.get().addBox(0, vFloorY + 0.012, frontFacadeZ + 0.05, portalW + 0.24, 0.024, 0.24, shadeColor(cDark, 0.95));

  // Vestibule interior side walls, ceiling soffit, and back wall with recessed wood doors
  const vWallT = 0.14;
  for (const sx of [-1, 1]) {
    pEStucco.get().addBox(sx * (portalW * 0.5 - vWallT * 0.5), vFloorY + (portalH - vFloorY) * 0.5, frontFacadeZ - vestD * 0.5, vWallT, portalH - vFloorY, vestD - 0.08, cVestWall);
    // Wainscot baseboard inside vestibule
    pECan.get().addBox(sx * (portalW * 0.5 - vWallT - 0.02), vFloorY + 0.45, frontFacadeZ - vestD * 0.5, 0.04, 0.90, vestD - 0.14, shadeColor(cCantera, 0.92));
  }
  pEStucco.get().addBox(0, portalH - 0.06, frontFacadeZ - vestD * 0.5, portalW - 0.02, 0.12, vestD - 0.06, shadeColor(cLight, 0.9));

  // Vestibule back wall + paneled double wooden door + transom glass
  const backWallZ = frontFacadeZ - vestD + 0.08;
  pEStucco.get().addBox(0, vFloorY + (portalH - vFloorY) * 0.5, backWallZ, portalW - 0.02, portalH - vFloorY, 0.14, shadeColor(cVestWall, 0.9));
  const doorW = Math.min(1.92, portalW - 0.65);
  const doorH = 2.32;
  pEWood.get().addBox(0, vFloorY + doorH * 0.5, backWallZ + 0.09, doorW, doorH, 0.08, cWood);
  // Recessed panels & brass handles
  for (const sx of [-1, 1]) {
    pEWood.get().addBox(sx * (doorW * 0.24), vFloorY + doorH * 0.30, backWallZ + 0.14, doorW * 0.32, doorH * 0.34, 0.03, shadeColor(cWood, 0.8));
    pEWood.get().addBox(sx * (doorW * 0.24), vFloorY + doorH * 0.72, backWallZ + 0.14, doorW * 0.32, doorH * 0.30, 0.03, shadeColor(cWood, 0.8));
    pEIron.get().addCylinder(sx * 0.09, vFloorY + 1.02, backWallZ + 0.16, 0.025, 0.022, 0.26, 8, cCopper);
  }
  pEGlass.get().addBox(0, vFloorY + doorH + 0.32, backWallZ + 0.09, doorW, 0.44, 0.06, cGlass);
  pEWood.get().addBox(0, vFloorY + doorH + 0.08, backWallZ + 0.12, doorW + 0.16, 0.08, 0.12, shadeColor(cWood, 0.75));

  // Exterior sculpted jamb pilasters & lintel surround
  for (const sx of [-1, 1]) {
    const jx = sx * (portalW * 0.5 + 0.18);
    pECan.get().addBox(jx, curbH + (portalH - curbH) * 0.5, frontFacadeZ + 0.12, 0.34, portalH - curbH + 0.1, 0.28, cCantera);
    pECan.get().addBox(jx, curbH + 0.24, frontFacadeZ + 0.16, 0.42, 0.48, 0.34, shadeColor(cCantera, 0.88));
    pECan.get().addBox(jx, portalH + 0.04, frontFacadeZ + 0.16, 0.44, 0.22, 0.36, shadeColor(cCantera, 1.06));
  }
  pECan.get().addBox(0, portalH + 0.12, frontFacadeZ + 0.14, portalW + 0.82, 0.26, 0.30, shadeColor(cCantera, 1.04));

  // Cantilevered marquee / canopy overhang
  const marqD = 1.15;
  const marqW = portalW + 1.15;
  const marqY = portalH + 0.24;
  pEIron.get().addBox(0, marqY, frontFacadeZ + marqD * 0.5, marqW, 0.12, marqD, cIron);
  pEWood.get().addBox(0, marqY - 0.06, frontFacadeZ + marqD * 0.48, marqW - 0.14, 0.04, marqD - 0.12, cWood);
  // Warm accent fascia strip on marquee front edge (using uiAccentHex)
  pECan.get().addBox(0, marqY + 0.02, frontFacadeZ + marqD + 0.02, marqW + 0.04, 0.08, 0.05, cAccent);
  // Diagonal iron tension rods
  for (const sx of [-1, 1]) {
    pEIron.get().addTube(
      [
        [sx * (marqW * 0.42), marqY + 0.05, frontFacadeZ + marqD * 0.85],
        [sx * (marqW * 0.42), marqY + 0.55, frontFacadeZ + 0.04],
      ],
      0.022,
      8,
      cIron
    );
  }

  // House number / accent plaque
  pECan.get().addBox(portalW * 0.5 + 0.52, 2.02, frontFacadeZ + 0.07, 0.44, 0.26, 0.04, cAccent);

  // Warm-amber entry sconces flanking the portal
  for (const sx of [-1, 1]) {
    const lx = sx * (portalW * 0.5 + 0.26);
    const ly = 2.38;
    const lz = frontFacadeZ + 0.28;
    pEIron.get().addBox(lx, ly, lz - 0.04, 0.14, 0.30, 0.14, cIron);
    pEEm.get().addBox(lx, ly, lz, 0.09, 0.18, 0.09, cGlow);
  }
  // Interior vestibule ceiling downlight
  pEEm.get().addCylinder(0, portalH - 0.14, frontFacadeZ - vestD * 0.45, 0.12, 0.12, 0.04, 10, cGlow);

  // Sculpted terracotta entrance planters (macetas de barro) flanking portal jambs
  const pEFol = createPrimPool(grpEnt, matFoliage, "ent_foliage");
  for (const sx of [-1, 1]) {
    const px = sx * (portalW * 0.5 + 0.50);
    const pz = frontFacadeZ + 0.44;
    pECan.get(400).addLathe(
      px,
      curbH + 0.02,
      pz,
      [
        [0.0, 0.0],
        [0.16, 0.0],
        [0.21, 0.14],
        [0.24, 0.34],
        [0.22, 0.46],
        [0.26, 0.50],
        [0.26, 0.55],
        [0.21, 0.55],
        [0.19, 0.46],
        [0.0, 0.46],
      ],
      14,
      shadeColor(cTerracotta, 0.94)
    );
    pEFol.get(600).addSphere(px, curbH + 0.68, pz, 0.24, 0.22, 0.24, 8, 10, shadeColor(cFoliage, 1.06));
    pEFol.get(400).addSphere(px + sx * 0.08, curbH + 0.84, pz - 0.04, 0.15, 0.14, 0.15, 6, 8, shadeColor(cFoliage, 1.18));
  }

  // Front corner rainwater downspout (bajante pluvial)
  const dsX = -halfW + 0.16;
  const dsZ = frontFacadeZ + 0.08;
  pEIron.get().addCylinder(dsX, curbH + 0.15, dsZ, 0.042, 0.042, H - curbH - 0.15, 10, shadeColor(cCopper, 0.88));
  for (let br = 0; br < 4; br++) {
    const by = curbH + 0.9 + br * ((H - 1.4) / 3);
    pEIron.get().addBox(dsX, by, dsZ - 0.03, 0.13, 0.045, 0.11, cIron);
  }

  // =========================================================================
  // 5. azotea_roof_parapet
  // =========================================================================
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const pRAz = createPrimPool(grpRoof, matAzotea, "roof_azotea");
  const pRStucco = createPrimPool(grpRoof, matStucco, "roof_stucco");
  const pRCan = createPrimPool(grpRoof, matCantera, "roof_cantera");
  const pRIron = createPrimPool(grpRoof, matIron, "roof_iron");
  const pRWood = createPrimPool(grpRoof, matWood, "roof_wood");
  const pRSolar = createPrimPool(grpRoof, matGlass, "roof_solar");

  // Waterproof rooftop slab
  pRAz.get().addBox(0, H - 0.08, 0, W - 0.04, 0.18, D - 0.04, cAzotea);

  // Perimeter parapet walls with coping
  const parH = clamp(0.82 + rng() * 0.28, 0.78, 1.12);
  const parT = 0.26;
  const parY = H + parH * 0.5;
  pRStucco.get().addBox(0, parY, frontFacadeZ - parT * 0.5, W, parH, parT, cStuccoVar);
  pRStucco.get().addBox(0, parY, backFacadeZ + parT * 0.5, W, parH, parT, shadeColor(cStuccoVar, 0.92));
  pRStucco.get().addBox(-halfW + parT * 0.5, parY, 0, parT, parH, D - parT * 2, shadeColor(cStuccoVar, 0.95));
  pRStucco.get().addBox(halfW - parT * 0.5, parY, 0, parT, parH, D - parT * 2, shadeColor(cStuccoVar, 0.95));

  // Beveled parapet coping capstones
  pRCan.get().addBox(0, H + parH + 0.05, frontFacadeZ - parT * 0.5, W + 0.10, 0.10, parT + 0.10, cCantera);
  pRCan.get().addBox(0, H + parH + 0.05, backFacadeZ + parT * 0.5, W + 0.10, 0.10, parT + 0.10, cCantera);
  pRCan.get().addBox(-halfW + parT * 0.5, H + parH + 0.05, 0, parT + 0.10, 0.10, D + 0.08, cCantera);
  pRCan.get().addBox(halfW - parT * 0.5, H + parH + 0.05, 0, parT + 0.10, 0.10, D + 0.08, cCantera);

  // Rooftop stair bulkhead (cubo de escalera)
  const bulkW = clamp(Math.min(3.1, W * 0.34), 2.0, 3.2);
  const bulkD = clamp(Math.min(3.2, D * 0.30), 2.0, 3.2);
  const bulkH = 2.05;
  const bulkX = (rng() > 0.5 ? -1 : 1) * Math.max(0, halfW - bulkW * 0.5 - 1.15);
  const bulkZ = Math.max(-halfD + bulkD * 0.5 + 0.9, -D * 0.18);
  pRStucco.get().addBox(bulkX, H + bulkH * 0.5, bulkZ, bulkW, bulkH, bulkD, shadeColor(cLight, 0.95));
  pRCan.get().addBox(bulkX, H + bulkH + 0.06, bulkZ, bulkW + 0.24, 0.12, bulkD + 0.24, cCantera);
  // Bulkhead roof access door
  pRWood.get().addBox(bulkX, H + 0.98, bulkZ + bulkD * 0.5 + 0.03, 0.88, 1.92, 0.06, cWood);

  // Lathed tinaco water tank on elevated steel stand
  const tinX = -bulkX * 0.55;
  const tinZ = Math.max(-halfD + 1.6, -D * 0.24);
  const standH = 0.72;
  const legOff = 0.42;
  for (const lx of [-1, 1]) {
    for (const lz of [-1, 1]) {
      pRIron.get().addBox(tinX + lx * legOff, H + standH * 0.5, tinZ + lz * legOff, 0.055, standH, 0.055, cIron);
    }
  }
  pRIron.get().addBox(tinX, H + standH, tinZ, legOff * 2.25, 0.06, legOff * 2.25, cIron);
  // Cross braces
  pRIron.get().addBox(tinX, H + standH * 0.45, tinZ + legOff, legOff * 2.0, 0.04, 0.04, cIron);
  pRIron.get().addBox(tinX, H + standH * 0.45, tinZ - legOff, legOff * 2.0, 0.04, 0.04, cIron);
  // Tinaco tank body via lathe
  pRIron.get().addLathe(
    tinX,
    H + standH + 0.03,
    tinZ,
    [
      [0.0, 0.0],
      [0.52, 0.0],
      [0.56, 0.12],
      [0.56, 0.42],
      [0.53, 0.48],
      [0.56, 0.54],
      [0.56, 0.88],
      [0.52, 0.98],
      [0.44, 1.08],
      [0.24, 1.18],
      [0.24, 1.26],
      [0.0, 1.28],
    ],
    18,
    cTinaco
  );
  // Supply pipe
  pRIron.get().addTube(
    [
      [tinX + 0.54, H + standH + 0.25, tinZ],
      [tinX + 0.72, H + standH + 0.25, tinZ],
      [tinX + 0.72, H + 0.08, tinZ],
    ],
    0.03,
    8,
    cCopper
  );

  // Solar water heater panels (warm-bronze / obsidian collector, zero cool blue!)
  const solCount = W >= 15 ? 3 : W >= 10 ? 2 : 1;
  const solBaseZ = Math.min(halfD - 1.85, D * 0.16);
  for (let s = 0; s < solCount; s++) {
    const sx = (s - (solCount - 1) * 0.5) * 1.65;
    // Frame legs
    pRIron.get().addBox(sx - 0.55, H + 0.34, solBaseZ - 0.45, 0.05, 0.68, 0.05, cIron);
    pRIron.get().addBox(sx + 0.55, H + 0.34, solBaseZ - 0.45, 0.05, 0.68, 0.05, cIron);
    pRIron.get().addBox(sx - 0.55, H + 0.16, solBaseZ + 0.45, 0.05, 0.32, 0.05, cIron);
    pRIron.get().addBox(sx + 0.55, H + 0.16, solBaseZ + 0.45, 0.05, 0.32, 0.05, cIron);
    // Warm obsidian collector array
    const panelSteps = 8;
    for (let p = 0; p < panelSteps; p++) {
      const t = p / (panelSteps - 1);
      const px = sx - 0.52 + t * 1.04;
      pRSolar.get().addTube(
        [
          [px, H + 0.66, solBaseZ - 0.48],
          [px, H + 0.28, solBaseZ + 0.48],
        ],
        0.045,
        8,
        cSolar
      );
    }
    // Horizontal warm-bronze collector manifold tank
    pRIron.get().addBox(sx, H + 0.74, solBaseZ - 0.50, 1.28, 0.28, 0.28, cCopper);
    pRIron.get().addBox(sx - 0.65, H + 0.74, solBaseZ - 0.50, 0.04, 0.24, 0.24, cIron);
    pRIron.get().addBox(sx + 0.65, H + 0.74, solBaseZ - 0.50, 0.04, 0.24, 0.24, cIron);
  }

  // Screened HVAC condenser unit
  const hvacX = clamp(halfW - 1.5, 1.2, halfW - 1.2);
  const hvacZ = clamp(D * 0.18, 0.5, halfD - 1.6);
  pRIron.get().addBox(hvacX, H + 0.46, hvacZ, 1.05, 0.88, 0.68, shadeColor(cConcrete, 0.65));
  pRIron.get().addCylinder(hvacX - 0.18, H + 0.90, hvacZ, 0.28, 0.28, 0.06, 14, cIron);
  pRIron.get().addCylinder(hvacX + 0.26, H + 0.90, hvacZ, 0.18, 0.18, 0.06, 12, cIron);
  // Slatted screen around HVAC
  for (let sl = 0; sl < 5; sl++) {
    const sy = H + 0.18 + sl * 0.20;
    pRWood.get().addBox(hvacX, sy, hvacZ + 0.52, 1.48, 0.09, 0.05, shadeColor(cWood, 0.85));
  }

  // Optional rooftop pergola on large buildings
  if (W >= 18.0 && D >= 16.0) {
    const pgX = -halfW + 3.4;
    const pgZ = halfD - 3.6;
    const pgW = 4.2;
    const pgD = 3.2;
    const pgH = 2.35;
    for (const px of [-1, 1]) {
      for (const pz of [-1, 1]) {
        pRWood.get().addBox(pgX + px * (pgW * 0.45), H + pgH * 0.5, pgZ + pz * (pgD * 0.45), 0.16, pgH, 0.16, cWood);
      }
    }
    for (let b = 0; b < 9; b++) {
      const bx = pgX - pgW * 0.48 + (b / 8) * (pgW * 0.96);
      pRWood.get().addBox(bx, H + pgH, pgZ, 0.08, 0.16, pgD, shadeColor(cWood, 1.06));
    }
  }

  // =========================================================================
  // Assemble glTF Hierarchy
  // =========================================================================
  const rootName = entry.id + "_Root";
  const childNodes = [
    scene.addNode({ name: "banqueta_016m_curb", mesh: grpBanqueta.index }),
    scene.addNode({ name: "primary_building_mass", mesh: grpMass.index }),
    scene.addNode({ name: "street_facade_windows", mesh: grpWin.index }),
    scene.addNode({ name: "entrance_main", mesh: grpEnt.index }),
    scene.addNode({ name: "azotea_roof_parapet", mesh: grpRoof.index }),
  ];

  scene.addNode({
    name: rootName,
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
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
    builderScript: "build_" + entry.id + ".mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: accentHex,
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: frontFacadeZ,
        widthM: Number(portalW.toFixed(2)),
        heightM: Number(portalH.toFixed(2)),
        hollowDepthM: Number(vestD.toFixed(2)),
      },
    ],
    stats,
  };

  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(
    entry.id + ": tris=" + stats.triangles + " verts=" + stats.vertices + " kb=" + stats.kb
  );
}

build();
