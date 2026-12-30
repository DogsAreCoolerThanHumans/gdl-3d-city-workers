#!/usr/bin/env node
/**
 * Standalone Procedural glTF 2.0 (.glb) Builder — Shard B0376
 * License: MIT
 * Imports ONLY node:fs, node:path, node:url, and ../../scripts/gltf_builder.mjs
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

const SHARD_ID = "B0376";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function sanitizeWarmHex(hex, fallback) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (b > r + 25 && b > 90) return fallback;
  if (g > 135 && b > 135 && r < 95) return fallback;
  return "#" + clean.toUpperCase();
}

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createPrimPool(group, matIndex, baseName, maxVerts = 46000) {
  let poolIdx = 0;
  let cur = group.addPrimitive(matIndex, `${baseName}_${poolIdx}`);
  return {
    get(needVerts = 400) {
      if (cur.vertexCount + needVerts > maxVerts && cur.vertexCount > 0) {
        poolIdx += 1;
        cur = group.addPrimitive(matIndex, `${baseName}_${poolIdx}`);
      }
      return cur;
    },
    current() {
      return cur;
    },
  };
}

function addFramedWindow(
  mbGlass,
  mbTrim,
  mbIron,
  cx,
  cy,
  cz,
  winW,
  winH,
  normalAxis, // "+Z", "-Z", "+X", "-X"
  rgbaGlass,
  rgbaTrim,
  rgbaIron,
  opts = {}
) {
  const frameT = opts.frameT ?? 0.11;
  const frameD = opts.frameD ?? 0.18;
  const recess = opts.recess ?? 0.05;
  const mullions = opts.mullions ?? 1;
  const transoms = opts.transoms ?? 1;
  const hasBalcony = Boolean(opts.balcony);
  const hasShutter = Boolean(opts.shutters);
  const shutterRgba = opts.shutterRgba ?? shadeColor(rgbaIron, 1.15);

  const isZ = normalAxis === "+Z" || normalAxis === "-Z";
  const sign = normalAxis === "+Z" || normalAxis === "+X" ? 1 : -1;

  const boxAligned = (mb, u, v, w, su, sv, sw, rgba, bOpts = {}) => {
    if (isZ) {
      mb.addBox(cx + u, cy + v, cz + w * sign, su, sv, sw, rgba, bOpts);
    } else {
      mb.addBox(cx + w * sign, cy + v, cz + u, sw, sv, su, rgba, bOpts);
    }
  };

  // Recessed glass pane
  boxAligned(mbGlass, 0, 0, -recess, winW - frameT * 0.6, winH - frameT * 0.6, 0.06, rgbaGlass, {
    aoStrength: 0.25,
    extraAO: 0.9,
  });

  // Perimeter stone frame (sill, lintel, jambs)
  boxAligned(mbTrim, 0, -winH * 0.5 - frameT * 0.55, frameD * 0.35, winW + frameT * 2.4, frameT * 1.15, frameD * 1.45, rgbaTrim);
  boxAligned(mbTrim, 0, winH * 0.5 + frameT * 0.65, frameD * 0.3, winW + frameT * 2.6, frameT * 1.35, frameD * 1.3, rgbaTrim);
  boxAligned(mbTrim, -winW * 0.5 - frameT * 0.5, 0, frameD * 0.15, frameT, winH, frameD, rgbaTrim);
  boxAligned(mbTrim, winW * 0.5 + frameT * 0.5, 0, frameD * 0.15, frameT, winH, frameD, rgbaTrim);

  // Inner metallic mullions & transoms
  for (let m = 1; m <= mullions; m++) {
    const mu = -winW * 0.5 + (winW * m) / (mullions + 1);
    boxAligned(mbIron, mu, 0, -recess + 0.04, 0.055, winH - frameT * 0.5, 0.06, rgbaIron);
  }
  for (let t = 1; t <= transoms; t++) {
    const tv = -winH * 0.5 + (winH * t) / (transoms + 1);
    boxAligned(mbIron, 0, tv, -recess + 0.04, winW - frameT * 0.5, 0.055, 0.06, rgbaIron);
  }

  // Optional louvered side shutters / modernist brise-soleil fins
  if (hasShutter && winW >= 1.0) {
    const slatCount = Math.max(4, Math.floor(winH / 0.24));
    const finW = 0.26;
    for (const side of [-1, 1]) {
      const su = side * (winW * 0.5 + frameT + finW * 0.55);
      boxAligned(mbIron, su, 0, 0.1, finW, winH + 0.05, 0.06, shutterRgba);
      for (let s = 0; s < slatCount; s++) {
        const sv = -winH * 0.44 + (winH * 0.88 * s) / Math.max(1, slatCount - 1);
        boxAligned(mbIron, su, sv, 0.12, finW * 0.84, 0.035, 0.09, shadeColor(shutterRgba, 0.82));
      }
    }
  }

  // Optional wrought-iron herreria balcony
  if (hasBalcony) {
    const balD = opts.balconyDepth ?? 0.62;
    const balW = winW + 0.48;
    const railH = 0.92;
    // Cantilevered stone slab + twin corbels
    boxAligned(mbTrim, 0, -winH * 0.5 - 0.14, balD * 0.5, balW, 0.16, balD, rgbaTrim);
    for (const side of [-1, 1]) {
      boxAligned(mbTrim, side * (balW * 0.36), -winH * 0.5 - 0.32, balD * 0.32, 0.18, 0.26, balD * 0.62, shadeColor(rgbaTrim, 0.9));
    }
    // Front top handrail & bottom shoe rail
    boxAligned(mbIron, 0, -winH * 0.5 + railH, balD - 0.06, balW - 0.08, 0.065, 0.075, rgbaIron);
    boxAligned(mbIron, 0, -winH * 0.5 + 0.04, balD - 0.06, balW - 0.08, 0.055, 0.06, rgbaIron);
    // Side handrails
    for (const side of [-1, 1]) {
      boxAligned(mbIron, side * (balW * 0.5 - 0.06), -winH * 0.5 + railH, balD * 0.5, 0.065, 0.065, balD - 0.08, rgbaIron);
      boxAligned(mbIron, side * (balW * 0.5 - 0.06), -winH * 0.5 + 0.04, balD * 0.5, 0.055, 0.055, balD - 0.08, rgbaIron);
    }
    // Vertical balusters across front
    const nBars = Math.max(7, Math.floor(balW / 0.18));
    for (let b = 0; b <= nBars; b++) {
      const bu = -balW * 0.5 + 0.08 + ((balW - 0.16) * b) / nBars;
      boxAligned(mbIron, bu, -winH * 0.5 + railH * 0.5, balD - 0.06, 0.036, railH, 0.036, rgbaIron);
    }
    // Side balusters
    const nSide = 3;
    for (const side of [-1, 1]) {
      for (let b = 1; b <= nSide; b++) {
        const bw = (balD - 0.12) * (b / (nSide + 1));
        boxAligned(mbIron, side * (balW * 0.5 - 0.06), -winH * 0.5 + railH * 0.5, bw, 0.036, railH, 0.036, rgbaIron);
      }
    }
    // Decorative mid horizontal bar + wrought rings
    boxAligned(mbIron, 0, -winH * 0.5 + railH * 0.52, balD - 0.06, balW - 0.12, 0.038, 0.045, rgbaIron);
  }
}

function main() {
  const queuePath = path.resolve(__dirname, "../../WORK_QUEUE.json");
  const queue = JSON.parse(fs.readFileSync(queuePath, "utf8"));
  const entry = (queue.shards || []).find((s) => s.id === SHARD_ID);
  if (!entry) {
    throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);
  }

  const rand = mulberry32(hashString(`${entry.id}_${entry.streetName || "gdl"}_${entry.floors}`));
  const W = Number(entry.dimensionsM?.widthX ?? 12.0);
  const H = Number(entry.dimensionsM?.heightY ?? 7.6);
  const D = Number(entry.dimensionsM?.depthZ ?? 14.0);
  const floors = Math.max(2, Number(entry.floors ?? 2));
  const halfW = W * 0.5;
  const halfD = D * 0.5;

  // Sidewalk sits inside the +Z lot edge so overall bbox stays closely tied to dimensionsM
  const sidewalkDepth = clamp(D * 0.12, 1.35, 2.0);
  const frontFacadeZ = halfD - sidewalkDepth;
  const backFacadeZ = -halfD + 0.35;
  const bldgD = frontFacadeZ - backFacadeZ;
  const bldgCenterZ = (frontFacadeZ + backFacadeZ) * 0.5;

  // Entrance portal dimensions — guaranteed open & walkable
  const portalW = W < 6.0 ? Math.min(2.8, W * 0.5) : clamp(W * 0.24, 2.6, 3.3);
  const banqH = 0.16;
  const parapetH = clamp(0.88 + rand() * 0.24, 0.85, 1.15);
  const roofSlabY = H - parapetH;
  const usableH = roofSlabY - banqH;
  const gfH = clamp(usableH / floors + 0.35, 3.65, 4.15);
  const upperFloorH = (usableH - gfH) / Math.max(1, floors - 1);
  const portalH = clamp(gfH - 0.35, 3.2, 3.6);
  const vestD = Math.min(5.2, Math.max(3.2, bldgD * 0.44));

  // Palette (strictly warm OLED, sanitized)
  const pal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const hexStucco = sanitizeWarmHex(pal[0], "#B8A896");
  const hexTrim = sanitizeWarmHex(pal[1], "#E8DDD0");
  const hexTerra = sanitizeWarmHex(pal[2], "#C88A5A");
  const hexConcrete = sanitizeWarmHex(pal[3], "#C9BEA9");
  const hexIron = sanitizeWarmHex(pal[4], "#4B3D34");
  const hexAccent = sanitizeWarmHex(entry.uiAccentHex, "#FF6B00");

  const cStucco = hexToLinear(hexStucco);
  const cStuccoAlt = shadeColor(cStucco, 0.90 + rand() * 0.08);
  const cTrim = hexToLinear(hexTrim);
  const cTerra = hexToLinear(hexTerra);
  const cConcrete = hexToLinear(hexConcrete);
  const cCurb = shadeColor(cConcrete, 0.82);
  const cIron = hexToLinear(hexIron);
  const cGlass = hexToLinear("#3B3026");
  const cWood = hexToLinear("#7A4E2D");
  const cFoliage = hexToLinear("#2D6A4F");
  const cFoliageAlt = hexToLinear("#3F6B46");
  const cTrunk = hexToLinear("#4A3423");
  const cGlow = hexToLinear(hexAccent);
  const cSolar = hexToLinear("#4C3829");
  const cTinaco = hexToLinear("#3E3630");

  const scene = new GltfSceneBuilder(`${entry.id}_Scene`);

  const matStucco = scene.addMaterial("Mat_Stucco", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const matTrim = scene.addMaterial("Mat_Cantera_Trim", { roughnessFactor: 0.78, metallicFactor: 0.03 });
  const matTerra = scene.addMaterial("Mat_Terracotta", { roughnessFactor: 0.84, metallicFactor: 0.03 });
  const matConcrete = scene.addMaterial("Mat_Concrete_Banqueta", { roughnessFactor: 0.91, metallicFactor: 0.0 });
  const matIron = scene.addMaterial("Mat_Herreria_Bronze", { roughnessFactor: 0.42, metallicFactor: 0.76 });
  const matGlass = scene.addMaterial("Mat_Glazing_Amber", { roughnessFactor: 0.14, metallicFactor: 0.35 });
  const matWood = scene.addMaterial("Mat_Cedar_Wood", { roughnessFactor: 0.68, metallicFactor: 0.04 });
  const matFoliage = scene.addMaterial("Mat_Foliage_GDL", { roughnessFactor: 0.78, metallicFactor: 0.0 });
  const matGlow = scene.addMaterial("Mat_Warm_Sconce", {
    roughnessFactor: 0.25,
    metallicFactor: 0.1,
    emissiveFactor: [
      clamp(cGlow[0] * 0.95 + 0.15, 0, 1),
      clamp(cGlow[1] * 0.72 + 0.08, 0, 1),
      clamp(cGlow[2] * 0.35, 0, 1),
    ],
  });

  // =========================================================================
  // 1. banqueta_016m_curb
  // =========================================================================
  const gBanq = scene.createMeshGroup("banqueta_016m_curb");
  const bpConc = createPrimPool(gBanq, matConcrete, "banq_concrete");
  const bpTrim = createPrimPool(gBanq, matTrim, "banq_curbstone");
  const bpIron = createPrimPool(gBanq, matIron, "banq_iron");
  const bpFol = createPrimPool(gBanq, matFoliage, "banq_foliage");
  const bpWood = createPrimPool(gBanq, matWood, "banq_trunk");
  const bpGlow = createPrimPool(gBanq, matGlow, "banq_glow");

  const sideApron = 0.42;
  const swW = W + sideApron * 2;
  const curbFrontZ = halfD;

  // Main raised concrete banqueta slab along +Z street front (base strictly Y = 0.000)
  const swCenterZ = (frontFacadeZ + curbFrontZ) * 0.5;
  bpConc.get(24).addBox(0, banqH * 0.5, swCenterZ, swW, banqH, sidewalkDepth, cConcrete);

  // Subtle side apron slabs running along +-X from backFacadeZ to frontFacadeZ
  for (const side of [-1, 1]) {
    const sx = side * (halfW + sideApron * 0.5);
    bpConc.get(24).addBox(sx, banqH * 0.5, bldgCenterZ, sideApron, banqH, bldgD, cConcrete);
  }

  // Ground foundation pad beneath building footprint (strictly flush at Y = 0.000..0.16)
  bpConc.get(24).addBox(0, banqH * 0.5, bldgCenterZ, W, banqH, bldgD, shadeColor(cConcrete, 0.88));

  // Beveled street-facing curbstone blocks with recessed entry driveway apron
  const apronHalf = portalW * 0.58;
  const curbSegW = 0.92;
  const nCurbSegs = Math.max(4, Math.floor(swW / curbSegW));
  const actualSegW = swW / nCurbSegs;
  for (let i = 0; i < nCurbSegs; i++) {
    const sx = -swW * 0.5 + actualSegW * (i + 0.5);
    const inApron = Math.abs(sx) < apronHalf;
    const ch = inApron ? 0.08 : banqH;
    bpTrim.get(24).addBox(sx, ch * 0.5, curbFrontZ + 0.11, actualSegW - 0.03, ch, 0.22, inApron ? shadeColor(cCurb, 1.06) : cCurb);
    // Bevel cap
    bpTrim.get(24).addBox(sx, ch - 0.02, curbFrontZ + 0.04, actualSegW - 0.04, 0.04, 0.1, shadeColor(cCurb, 1.1));
  }

  // Sidewalk tactile expansion joints
  const nJoints = Math.max(4, Math.floor(W / 1.8));
  for (let i = 0; i <= nJoints; i++) {
    const jx = -halfW + (W * i) / nJoints;
    if (Math.abs(jx) < apronHalf - 0.15) continue;
    bpTrim.get(24).addBox(jx, banqH + 0.006, swCenterZ, 0.04, 0.012, sidewalkDepth - 0.12, shadeColor(cCurb, 0.78));
  }

  // Entry threshold ramp tiles (aligned cleanly with entrance_main)
  const tileCols = 4;
  const tileRows = 2;
  for (let r = 0; r < tileRows; r++) {
    for (let c = 0; c < tileCols; c++) {
      const tx = -portalW * 0.45 + ((portalW * 0.9) * (c + 0.5)) / tileCols;
      const tz = frontFacadeZ + 0.22 + ((sidewalkDepth - 0.35) * (r + 0.5)) / tileRows;
      bpTrim.get(24).addBox(tx, banqH + 0.008, tz, (portalW * 0.86) / tileCols, 0.016, (sidewalkDepth - 0.45) / tileRows, shadeColor(cTrim, (r + c) % 2 === 0 ? 0.95 : 0.84));
    }
  }

  // Bollards flanking entry apron (never blocking entrance_main)
  for (const side of [-1, 1]) {
    const bx = side * Math.min(halfW - 0.35, portalW * 0.5 + 0.55);
    const bz = curbFrontZ - 0.26;
    const mbI = bpIron.get(160);
    mbI.addCylinder(bx, banqH, bz, 0.085, 0.072, 0.78, 12, cIron);
    mbI.addCylinder(bx, banqH + 0.78, bz, 0.082, 0.04, 0.1, 12, shadeColor(cIron, 1.2));
    bpGlow.get(40).addCylinder(bx, banqH + 0.68, bz, 0.078, 0.078, 0.05, 10, cGlow);
  }

  // Off-asphalt planter pit(s) + sculpted tree/shrub cluster (strictly clear of entrance_main)
  const planterOffsets = [];
  if (halfW - (portalW * 0.5 + 0.8) >= 1.55) {
    planterOffsets.push(-1, 1);
  } else if (W >= 6.8) {
    planterOffsets.push(rand() > 0.5 ? 1 : -1);
  }
  for (const side of planterOffsets) {
    const px = side * (halfW - clamp(sidewalkDepth * 0.55, 0.85, 1.35));
    if (Math.abs(px) < portalW * 0.5 + 1.05) continue;
    const pz = curbFrontZ - clamp(sidewalkDepth * 0.52, 0.62, 0.85);
    const pitW = clamp(sidewalkDepth * 0.72, 0.95, 1.3);
    const pitD = clamp(sidewalkDepth * 0.56, 0.78, 1.0);
    // Low stone planter curb
    bpTrim.get(120).addBox(px, banqH + 0.11, pz + pitD * 0.5, pitW, 0.22, 0.12, cTrim);
    bpTrim.get(120).addBox(px, banqH + 0.11, pz - pitD * 0.5, pitW, 0.22, 0.12, cTrim);
    bpTrim.get(120).addBox(px - pitW * 0.5, banqH + 0.11, pz, 0.12, 0.22, pitD, cTrim);
    bpTrim.get(120).addBox(px + pitW * 0.5, banqH + 0.11, pz, 0.12, 0.22, pitD, cTrim);
    // Dark soil bed
    bpWood.get(24).addBox(px, banqH + 0.08, pz, pitW - 0.16, 0.16, pitD - 0.16, shadeColor(cTrunk, 0.68));
    // Sculpted shrub/tree cluster seated cleanly on planter soil
    const treeH = clamp(H * 0.42, 2.5, 4.1);
    const mbTree = bpFol.get(900);
    mbTree.addTreeCluster(px, banqH + 0.14, pz, 2, 0.75, treeH, cTrunk, side > 0 ? cFoliage : cFoliageAlt, {
      trunkRadius: 0.09,
    });
  }

  // Wrought-iron street lamp post on sidewalk corner(s)
  const lampSides = W >= 14 ? [-1, 1] : [rand() > 0.5 ? -1 : 1];
  for (const side of lampSides) {
    const lx = side * (halfW + 0.18);
    const lz = curbFrontZ - 0.35;
    const mbI = bpIron.get(260);
    mbI.addCylinder(lx, banqH, lz, 0.14, 0.09, 0.42, 12, cIron);
    mbI.addCylinder(lx, banqH + 0.42, lz, 0.068, 0.048, 3.05, 12, cIron);
    mbI.addBox(lx - side * 0.2, banqH + 3.48, lz, 0.48, 0.06, 0.06, cIron);
    mbI.addCylinder(lx - side * 0.36, banqH + 3.22, lz, 0.14, 0.08, 0.08, 8, cIron);
    bpGlow.get(80).addSphere(lx - side * 0.36, banqH + 3.35, lz, 0.11, 0.13, 0.11, 8, 10, cGlow);
  }

  // =========================================================================
  // 2. primary_building_mass (ground front wall SPLIT around entrance_main!)
  // =========================================================================
  const gMass = scene.createMeshGroup("primary_building_mass");
  const mpStucco = createPrimPool(gMass, matStucco, "mass_stucco");
  const mpTrim = createPrimPool(gMass, matTrim, "mass_trim");
  const mpTerra = createPrimPool(gMass, matTerra, "mass_terra");
  const wallT = 0.42;

  // Ground floor +Z front wall split into LEFT BAY, RIGHT BAY, and UPPER LINTEL
  const leftBayW = halfW - portalW * 0.5;
  const rightBayW = halfW - portalW * 0.5;
  const gfMidY = banqH + gfH * 0.5;
  const frontWallZ = frontFacadeZ - wallT * 0.5;

  if (leftBayW > 0.1) {
    mpStucco.get(24).addBox(-portalW * 0.5 - leftBayW * 0.5, gfMidY, frontWallZ, leftBayW, gfH, wallT, cStucco);
    // Stone plinth / zocalo split around doorway
    mpTrim.get(24).addBox(-portalW * 0.5 - leftBayW * 0.5, banqH + 0.42, frontFacadeZ + 0.03, leftBayW, 0.84, 0.12, shadeColor(cTrim, 0.88));
  }
  if (rightBayW > 0.1) {
    mpStucco.get(24).addBox(portalW * 0.5 + rightBayW * 0.5, gfMidY, frontWallZ, rightBayW, gfH, wallT, cStucco);
    mpTrim.get(24).addBox(portalW * 0.5 + rightBayW * 0.5, banqH + 0.42, frontFacadeZ + 0.03, rightBayW, 0.84, 0.12, shadeColor(cTrim, 0.88));
  }
  const lintelH = Math.max(0.25, gfH - portalH);
  mpStucco.get(24).addBox(0, banqH + portalH + lintelH * 0.5, frontWallZ, portalW, lintelH, wallT, cStucco);

  // Side walls (+-X) & back wall (-Z) on ground floor — enclosing building behind vestibule
  mpStucco.get(24).addBox(-halfW + wallT * 0.5, gfMidY, bldgCenterZ, wallT, gfH, bldgD, cStuccoAlt);
  mpStucco.get(24).addBox(halfW - wallT * 0.5, gfMidY, bldgCenterZ, wallT, gfH, bldgD, cStuccoAlt);
  mpStucco.get(24).addBox(0, gfMidY, backFacadeZ + wallT * 0.5, W, gfH, wallT, cStuccoAlt);

  // Solid rear mass behind vestibule (strictly behind frontFacadeZ - vestD)
  const rearCoreD = Math.max(0.5, bldgD - vestD - wallT);
  const rearCoreZ = backFacadeZ + wallT + rearCoreD * 0.5;
  mpStucco.get(24).addBox(0, gfMidY, rearCoreZ, W - wallT * 2, gfH, rearCoreD, cStuccoAlt);

  // Ground-floor side plinths
  for (const side of [-1, 1]) {
    mpTrim.get(24).addBox(side * (halfW + 0.03), banqH + 0.42, bldgCenterZ, 0.12, 0.84, bldgD, shadeColor(cTrim, 0.86));
  }
  mpTrim.get(24).addBox(0, banqH + 0.42, backFacadeZ - 0.03, W, 0.84, 0.12, shadeColor(cTrim, 0.84));

  // Upper floor volumes with subtle stepped modernist articulation
  for (let f = 1; f < floors; f++) {
    const fy0 = banqH + gfH + (f - 1) * upperFloorH;
    const fMidY = fy0 + upperFloorH * 0.5;
    const isTop = f === floors - 1;
    const setback = isTop && bldgD >= 12 ? 0.55 : 0.0;
    const fD = bldgD - setback;
    const fCenterZ = (frontFacadeZ - setback + backFacadeZ) * 0.5;
    const floorColor = f % 2 === 1 ? cStucco : cStuccoAlt;

    mpStucco.get(24).addBox(0, fMidY, fCenterZ, W, upperFloorH, fD, floorColor);

    // Subtle cantilevered slab / stringcourse band separating floors
    mpTrim.get(24).addBox(0, fy0 + 0.1, frontFacadeZ - setback * 0.5 + 0.12, W + 0.28, 0.22, fD + 0.24, cTrim);

    // Stepped side vertical accent fins (Residencial Tapatia Modernista character)
    if (W >= 9.0) {
      const nFins = Math.max(2, Math.min(5, Math.floor(W / 5.5)));
      for (let fi = 0; fi < nFins; fi++) {
        const fx = -halfW + 0.35 + ((W - 0.7) * fi) / Math.max(1, nFins - 1);
        mpTerra.get(24).addBox(fx, fMidY, frontFacadeZ - setback + 0.18, 0.28, upperFloorH - 0.25, 0.36, shadeColor(cTerra, 0.94));
      }
    }
  }

  // Ground-to-first-floor main horizontal cornice band (above portalH)
  mpTrim.get(24).addBox(0, banqH + gfH + 0.02, bldgCenterZ + 0.12, W + 0.36, 0.26, bldgD + 0.28, cTrim);

  // Corner pilasters spanning full wall height
  for (const side of [-1, 1]) {
    const px = side * (halfW - 0.18);
    mpTrim.get(24).addBox(px, banqH + usableH * 0.5, frontFacadeZ + 0.08, 0.42, usableH, 0.24, cTrim);
    mpTrim.get(24).addBox(px, banqH + usableH * 0.5, backFacadeZ - 0.08, 0.42, usableH, 0.22, shadeColor(cTrim, 0.9));
  }

  // Subtle vertical terracotta accent band over central entrance bay
  mpTerra.get(24).addBox(0, banqH + gfH + (usableH - gfH) * 0.5, frontFacadeZ - (floors > 2 && bldgD >= 12 ? 0.25 : 0) + 0.09, portalW + 0.8, usableH - gfH, 0.18, shadeColor(cTerra, 0.92));

  // =========================================================================
  // 3. street_facade_windows
  // =========================================================================
  const gWin = scene.createMeshGroup("street_facade_windows");
  const wpGlass = createPrimPool(gWin, matGlass, "win_glass");
  const wpTrim = createPrimPool(gWin, matTrim, "win_trim");
  const wpIron = createPrimPool(gWin, matIron, "win_iron");

  // Ground floor +Z front windows flanking entrance_main (clear of portal)
  const gfWinY = banqH + gfH * 0.52;
  const gfClearHalf = portalW * 0.5 + 0.72;
  for (const side of [-1, 1]) {
    const availW = halfW - gfClearHalf - 0.55;
    if (availW < 1.15) continue;
    const count = Math.max(1, Math.min(4, Math.floor(availW / 2.6)));
    for (let i = 0; i < count; i++) {
      const frac = (i + 0.5) / count;
      const wx = side * (gfClearHalf + availW * frac);
      addFramedWindow(
        wpGlass.get(32),
        wpTrim.get(160),
        wpIron.get(320),
        wx,
        gfWinY,
        frontFacadeZ,
        Math.min(1.75, (availW / count) * 0.62),
        1.85,
        "+Z",
        cGlass,
        cTrim,
        cIron,
        { mullions: 1, transoms: 1, balcony: false, shutters: true }
      );
    }
  }

  // Upper floor +Z street facade windows & herreria balconies
  const upperCols = Math.max(2, Math.min(7, Math.floor((W - 1.2) / 3.1)));
  for (let f = 1; f < floors; f++) {
    const fy0 = banqH + gfH + (f - 1) * upperFloorH;
    const wy = fy0 + upperFloorH * 0.54;
    const isTop = f === floors - 1;
    const setback = isTop && bldgD >= 12 ? 0.55 : 0.0;
    const wz = frontFacadeZ - setback;
    for (let i = 0; i < upperCols; i++) {
      const wx = -halfW + 1.25 + ((W - 2.5) * i) / Math.max(1, upperCols - 1);
      const winW = clamp((W / upperCols) * 0.48, 1.35, 2.05);
      const winH = clamp(upperFloorH * 0.58, 1.65, 2.05);
      const giveBalcony = (i + f) % 2 === 0 || upperCols <= 3;
      addFramedWindow(
        wpGlass.get(32),
        wpTrim.get(220),
        wpIron.get(950),
        wx,
        wy,
        wz,
        winW,
        winH,
        "+Z",
        cGlass,
        cTrim,
        cIron,
        {
          mullions: winW > 1.65 ? 2 : 1,
          transoms: 1,
          balcony: giveBalcony,
          balconyDepth: 0.65,
          shutters: !giveBalcony,
        }
      );
    }
  }

  // Side (+-X) facade windows for 360-degree architectural fidelity
  const sideCols = Math.max(2, Math.min(6, Math.floor((bldgD - 2.0) / 3.6)));
  for (let f = 0; f < floors; f++) {
    const fy0 = f === 0 ? banqH : banqH + gfH + (f - 1) * upperFloorH;
    const fh = f === 0 ? gfH : upperFloorH;
    const wy = fy0 + fh * 0.54;
    for (const side of [-1, 1]) {
      const sx = side * halfW;
      for (let i = 0; i < sideCols; i++) {
        const wz = backFacadeZ + 1.8 + ((bldgD - 3.6) * i) / Math.max(1, sideCols - 1);
        addFramedWindow(
          wpGlass.get(32),
          wpTrim.get(160),
          wpIron.get(320),
          sx,
          wy,
          wz,
          1.35,
          1.55,
          side > 0 ? "+X" : "-X",
          cGlass,
          cTrim,
          cIron,
          { mullions: 1, transoms: 1, balcony: false, shutters: f > 0 }
        );
      }
    }
  }

  // Rear (-Z) facade windows
  const rearCols = Math.max(2, Math.min(5, Math.floor((W - 2.0) / 3.8)));
  for (let f = 0; f < floors; f++) {
    const fy0 = f === 0 ? banqH : banqH + gfH + (f - 1) * upperFloorH;
    const fh = f === 0 ? gfH : upperFloorH;
    const wy = fy0 + fh * 0.54;
    for (let i = 0; i < rearCols; i++) {
      const wx = -halfW + 1.6 + ((W - 3.2) * i) / Math.max(1, rearCols - 1);
      addFramedWindow(
        wpGlass.get(32),
        wpTrim.get(160),
        wpIron.get(280),
        wx,
        wy,
        backFacadeZ,
        1.35,
        1.5,
        "-Z",
        cGlass,
        cTrim,
        cIron,
        { mullions: 1, transoms: 1, balcony: false, shutters: false }
      );
    }
  }

  // Decorative cornice dentil blocks beneath roof overhang along +Z
  const dentilCount = Math.max(8, Math.floor(W / 0.65));
  for (let d = 0; d < dentilCount; d++) {
    const dx = -halfW + 0.32 + ((W - 0.64) * d) / Math.max(1, dentilCount - 1);
    wpTrim.get(24).addBox(dx, roofSlabY - 0.14, frontFacadeZ + 0.22, 0.22, 0.18, 0.18, shadeColor(cTrim, 0.94));
  }

  // =========================================================================
  // 4. entrance_main (OPEN walkable doorway portal + hollow vestibule)
  // =========================================================================
  const gEnt = scene.createMeshGroup("entrance_main");
  const epTrim = createPrimPool(gEnt, matTrim, "ent_trim");
  const epStucco = createPrimPool(gEnt, matStucco, "ent_stucco");
  const epWood = createPrimPool(gEnt, matWood, "ent_wood");
  const epIron = createPrimPool(gEnt, matIron, "ent_iron");
  const epGlow = createPrimPool(gEnt, matGlow, "ent_glow");

  // Sculpted stone jambs flanking the open portal
  for (const side of [-1, 1]) {
    const jx = side * (portalW * 0.5 + 0.22);
    epTrim.get(24).addBox(jx, banqH + portalH * 0.5, frontFacadeZ + 0.08, 0.44, portalH, 0.58, cTrim);
    epTrim.get(24).addBox(jx, banqH + 0.22, frontFacadeZ + 0.16, 0.54, 0.44, 0.68, shadeColor(cTrim, 0.86));
    epTrim.get(24).addBox(jx, banqH + portalH - 0.14, frontFacadeZ + 0.14, 0.52, 0.28, 0.66, shadeColor(cTrim, 0.92));
  }

  // Stepped header lintel above doorway
  epTrim.get(24).addBox(0, banqH + portalH + 0.16, frontFacadeZ + 0.12, portalW + 1.1, 0.34, 0.62, cTrim);

  // Cantilevered modernist canopy / marquee with cedar wood soffit & iron tie rods
  const canopyD = clamp(sidewalkDepth * 0.72, 1.0, 1.45);
  const canopyW = portalW + 1.25;
  const canopyY = banqH + portalH + 0.18;
  epIron.get(24).addBox(0, canopyY + 0.09, frontFacadeZ + canopyD * 0.5, canopyW, 0.14, canopyD, cIron);
  epWood.get(24).addBox(0, canopyY - 0.01, frontFacadeZ + canopyD * 0.48, canopyW - 0.18, 0.08, canopyD - 0.14, cWood);
  for (const side of [-1, 1]) {
    const rx = side * (canopyW * 0.42);
    epIron.get(48).addTube(
      [
        [rx, canopyY + 0.14, frontFacadeZ + canopyD - 0.18],
        [rx, canopyY + 0.95, frontFacadeZ + 0.05],
      ],
      0.028,
      8,
      cIron
    );
  }

  // Hollow walkable interior vestibule behind entrance_main
  const vestCenterZ = frontFacadeZ - vestD * 0.5;
  // Vestibule floor (flush with sidewalk banqH)
  epTrim.get(24).addBox(0, banqH + 0.01, vestCenterZ, portalW + 0.16, 0.02, vestD, shadeColor(cTrim, 0.92));
  // Vestibule ceiling soffit
  epStucco.get(24).addBox(0, banqH + portalH - 0.02, vestCenterZ, portalW + 0.16, 0.08, vestD, shadeColor(cTrim, 0.96));
  // Vestibule left/right interior walls
  for (const side of [-1, 1]) {
    epStucco.get(24).addBox(side * (portalW * 0.5 + 0.08), banqH + portalH * 0.5, vestCenterZ, 0.16, portalH, vestD, shadeColor(cStucco, 0.92));
  }
  // Vestibule back wall with recessed cedar double-door surround
  const vestBackZ = frontFacadeZ - vestD;
  epStucco.get(24).addBox(0, banqH + portalH * 0.5, vestBackZ, portalW + 0.16, portalH, 0.16, shadeColor(cStucco, 0.88));
  epWood.get(24).addBox(0, banqH + portalH * 0.44, vestBackZ + 0.1, Math.min(2.1, portalW * 0.78), portalH * 0.86, 0.12, cWood);
  // Twin bronze door handles
  for (const side of [-1, 1]) {
    epIron.get(60).addCylinder(side * 0.14, banqH + 1.05, vestBackZ + 0.2, 0.025, 0.025, 0.36, 8, cIron);
  }

  // Warm-amber sconces flanking exterior doorway + interior pendant glow
  for (const side of [-1, 1]) {
    const sx = side * (portalW * 0.5 + 0.52);
    const sy = banqH + portalH * 0.68;
    epIron.get(32).addBox(sx, sy, frontFacadeZ + 0.22, 0.14, 0.28, 0.14, cIron);
    epGlow.get(40).addBox(sx, sy, frontFacadeZ + 0.29, 0.1, 0.2, 0.06, cGlow);
  }
  epIron.get(40).addCylinder(0, banqH + portalH - 0.52, vestCenterZ, 0.02, 0.02, 0.48, 8, cIron);
  epGlow.get(80).addSphere(0, banqH + portalH - 0.56, vestCenterZ, 0.16, 0.12, 0.16, 8, 10, cGlow);

  // =========================================================================
  // 5. azotea_roof_parapet
  // =========================================================================
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rpTerra = createPrimPool(gRoof, matTerra, "roof_terra");
  const rpStucco = createPrimPool(gRoof, matStucco, "roof_stucco");
  const rpTrim = createPrimPool(gRoof, matTrim, "roof_trim");
  const rpIron = createPrimPool(gRoof, matIron, "roof_iron");
  const rpWood = createPrimPool(gRoof, matWood, "roof_wood");

  const topSetback = floors > 2 && bldgD >= 12 ? 0.55 : 0.0;
  const rD = bldgD - topSetback;
  const rCenterZ = (frontFacadeZ - topSetback + backFacadeZ) * 0.5;
  const rFrontZ = frontFacadeZ - topSetback;
  const rBackZ = backFacadeZ;

  // Waterproof terracotta azotea slab
  rpTerra.get(24).addBox(0, roofSlabY + 0.06, rCenterZ, W - 0.08, 0.12, rD - 0.08, cTerra);

  // Stepped perimeter parapet walls + coping stone
  const pThick = 0.28;
  const pMidY = roofSlabY + parapetH * 0.5;
  const pCopY = roofSlabY + parapetH;

  rpStucco.get(24).addBox(0, pMidY, rFrontZ - pThick * 0.5, W, parapetH, pThick, cStucco);
  rpStucco.get(24).addBox(0, pMidY, rBackZ + pThick * 0.5, W, parapetH, pThick, cStuccoAlt);
  rpStucco.get(24).addBox(-halfW + pThick * 0.5, pMidY, rCenterZ, pThick, parapetH, rD, cStuccoAlt);
  rpStucco.get(24).addBox(halfW - pThick * 0.5, pMidY, rCenterZ, pThick, parapetH, rD, cStuccoAlt);

  // Coping caps
  rpTrim.get(24).addBox(0, pCopY, rFrontZ - pThick * 0.5, W + 0.16, 0.12, pThick + 0.14, cTrim);
  rpTrim.get(24).addBox(0, pCopY, rBackZ + pThick * 0.5, W + 0.16, 0.12, pThick + 0.14, cTrim);
  rpTrim.get(24).addBox(-halfW + pThick * 0.5, pCopY, rCenterZ, pThick + 0.14, 0.12, rD + 0.16, cTrim);
  rpTrim.get(24).addBox(halfW - pThick * 0.5, pCopY, rCenterZ, pThick + 0.14, 0.12, rD + 0.16, cTrim);

  // Central stepped front parapet crest
  rpTrim.get(24).addBox(0, pCopY + 0.18, rFrontZ - pThick * 0.5, Math.min(portalW + 1.4, W * 0.48), 0.28, pThick + 0.1, cTrim);

  // Drainage scuppers (canales) along side parapets
  for (const side of [-1, 1]) {
    for (let s = 0; s < 2; s++) {
      const sz = rBackZ + rD * (0.28 + s * 0.44);
      rpIron.get(24).addBox(side * (halfW + 0.16), roofSlabY + 0.22, sz, 0.42, 0.1, 0.14, cIron);
    }
  }

  // Rooftop stair bulkhead (cubo de escalera)
  const bhW = clamp(W * 0.26, 2.2, 3.6);
  const bhD = clamp(rD * 0.24, 2.2, 3.4);
  const bhH = 2.25;
  const bhX = -halfW + bhW * 0.5 + 0.9;
  const bhZ = rBackZ + bhD * 0.5 + 0.9;
  rpStucco.get(24).addBox(bhX, roofSlabY + bhH * 0.5, bhZ, bhW, bhH, bhD, cStuccoAlt);
  rpTrim.get(24).addBox(bhX, roofSlabY + bhH + 0.08, bhZ, bhW + 0.36, 0.16, bhD + 0.36, cTrim);
  rpWood.get(24).addBox(bhX + bhW * 0.5 + 0.04, roofSlabY + 1.0, bhZ, 0.08, 1.95, 0.9, cWood);

  // Lathed tinaco water tank on raised steel stand
  const tkX = halfW - 1.65;
  const tkZ = rBackZ + 1.85;
  const standH = 1.05;
  const mbTank = rpIron.get(700);
  for (const dx of [-0.45, 0.45]) {
    for (const dz of [-0.45, 0.45]) {
      mbTank.addCylinder(tkX + dx, roofSlabY + 0.12, tkZ + dz, 0.04, 0.04, standH, 8, cIron);
    }
  }
  mbTank.addBox(tkX, roofSlabY + 0.12 + standH, tkZ, 1.12, 0.08, 1.12, cIron);
  const tankProfile = [
    [0.02, 0.0],
    [0.52, 0.0],
    [0.56, 0.12],
    [0.56, 0.45],
    [0.52, 0.55],
    [0.56, 0.65],
    [0.56, 0.95],
    [0.50, 1.12],
    [0.24, 1.24],
    [0.24, 1.36],
    [0.02, 1.36],
  ];
  mbTank.addLathe(tkX, roofSlabY + 0.16 + standH, tkZ, tankProfile, 20, cTinaco);

  // Solar water heater rack (warm-bronze / obsidian absorber tubes, ZERO cool-blue!)
  const solX = clamp(tkX - 2.35, -halfW + 1.6, halfW - 1.6);
  const solZ = rCenterZ - 0.35;
  if (Math.abs(solX - bhX) > 1.8) {
    const mbSol = rpIron.get(400);
    mbSol.addBox(solX, roofSlabY + 0.42, solZ - 0.55, 1.75, 0.06, 0.06, cIron);
    mbSol.addBox(solX, roofSlabY + 0.86, solZ + 0.35, 1.75, 0.06, 0.06, cIron);
    mbSol.addCylinder(solX - 0.88, roofSlabY + 0.92, solZ + 0.35, 0.22, 0.22, 1.76, 14, cTrim);
    // Individual bronze/obsidian vacuum tubes
    for (let t = 0; t < 10; t++) {
      const tx = solX - 0.72 + (1.44 * t) / 9;
      mbSol.addTube(
        [
          [tx, roofSlabY + 0.42, solZ - 0.55],
          [tx, roofSlabY + 0.9, solZ + 0.32],
        ],
        0.042,
        8,
        cSolar
      );
    }
  }

  // Screened HVAC condenser unit
  const hvacX = 0;
  const hvacZ = rBackZ + 1.55;
  rpIron.get(160).addBox(hvacX, roofSlabY + 0.52, hvacZ, 1.15, 0.82, 0.78, shadeColor(cIron, 1.18));
  rpTrim.get(24).addBox(hvacX, roofSlabY + 0.96, hvacZ, 1.22, 0.08, 0.84, shadeColor(cTrim, 0.82));
  for (let l = 0; l < 5; l++) {
    rpIron.get(24).addBox(hvacX, roofSlabY + 0.26 + l * 0.13, hvacZ + 0.4, 0.96, 0.04, 0.04, shadeColor(cIron, 0.72));
  }

  // Optional cedar rooftop pergola on wide lots
  if (W >= 15.0 && rD >= 10.0) {
    const pgW = Math.min(5.2, W * 0.28);
    const pgD = Math.min(3.6, rD * 0.24);
    const pgX = halfW - pgW * 0.5 - 1.4;
    const pgZ = rFrontZ - pgD * 0.5 - 1.2;
    const pgH = 2.45;
    for (const dx of [-pgW * 0.46, pgW * 0.46]) {
      for (const dz of [-pgD * 0.46, pgD * 0.46]) {
        rpWood.get(24).addBox(pgX + dx, roofSlabY + 0.12 + pgH * 0.5, pgZ + dz, 0.16, pgH, 0.16, cWood);
      }
    }
    const nBeams = 7;
    for (let b = 0; b < nBeams; b++) {
      const bz = pgZ - pgD * 0.48 + (pgD * 0.96 * b) / (nBeams - 1);
      rpWood.get(24).addBox(pgX, roofSlabY + 0.12 + pgH + 0.09, bz, pgW + 0.4, 0.14, 0.12, shadeColor(cWood, 1.08));
    }
  }

  // Assemble exact required hierarchy under <ID>_Root
  const rootName = `${entry.id}_Root`;
  const reqChildren = [
    scene.addNode({ name: "banqueta_016m_curb", mesh: gBanq.index }),
    scene.addNode({ name: "primary_building_mass", mesh: gMass.index }),
    scene.addNode({ name: "street_facade_windows", mesh: gWin.index }),
    scene.addNode({ name: "entrance_main", mesh: gEnt.index }),
    scene.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index }),
  ];

  scene.addNode({
    name: rootName,
    children: reqChildren,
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
    builderScript: `build_${entry.id}.mjs`,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: hexAccent,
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
  console.log(`[BUILT] ${entry.id}: tris=${stats.triangles} kb=${stats.kb} minY=${stats.bboxMin[1]}`);
}

main();
