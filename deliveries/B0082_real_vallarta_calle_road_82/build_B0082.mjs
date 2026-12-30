#!/usr/bin/env node
/**
 * Procedural glTF 2.0 (.glb) Builder for Guadalajara Block Shard B0082
 * License: MIT
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  hexToLinear,
  shadeColor,
  clamp,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "../..");
const SHARD_ID = "B0082";

function loadEntry() {
  const queuePath = path.join(REPO_ROOT, "WORK_QUEUE.json");
  const raw = JSON.parse(fs.readFileSync(queuePath, "utf8"));
  const list = Array.isArray(raw) ? raw : raw.items || raw.queue || raw.shards || [];
  const found = list.find((item) => item.id === SHARD_ID);
  if (!found) {
    throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);
  }
  return found;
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
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeHex(hex, fallback = "#C88A5A") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    return fallback;
  }
  return `#${clean.toUpperCase()}`;
}

function createPrimPool(group, matIdx, baseName, maxVerts = 46000) {
  const prims = [];
  let cur = null;
  return {
    get(neededVerts = 64) {
      if (!cur || cur.vertexCount + neededVerts > maxVerts) {
        cur = group.addPrimitive(matIdx, `${baseName}_${prims.length}`);
        prims.push(cur);
      }
      return cur;
    },
  };
}

function addBeveledBox(mb, cx, cy, cz, sx, sy, sz, color, bevel = 0.04, opts = {}) {
  const b = Math.min(bevel, sx * 0.2, sy * 0.2, sz * 0.2);
  if (b <= 0.004) {
    mb.addBox(cx, cy, cz, sx, sy, sz, color, opts);
    return;
  }
  mb.addBox(cx, cy, cz, sx - b * 2, sy, sz, color, opts);
  mb.addBox(cx, cy, cz, sx, sy - b * 2, sz, color, opts);
  mb.addBox(cx, cy, cz, sx, sy, sz - b * 2, color, opts);
}

function addRailingSegment(mb, x0, y0, z0, x1, z1, height, color, barSpacing = 0.19) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.08) return;
  const yaw = Math.atan2(-dz, dx);
  const mx = (x0 + x1) * 0.5;
  const mz = (z0 + z1) * 0.5;
  // Top handrail and bottom rail
  mb.addBox(mx, y0 + height - 0.025, mz, len, 0.05, 0.055, color, { yaw, aoStrength: 0.22 });
  mb.addBox(mx, y0 + 0.09, mz, len, 0.036, 0.04, shadeColor(color, 0.92), { yaw, aoStrength: 0.25 });
  // Decorative mid rail
  mb.addBox(mx, y0 + height * 0.62, mz, len, 0.026, 0.028, shadeColor(color, 0.95), { yaw, aoStrength: 0.2 });
  // End posts
  mb.addBox(x0, y0 + height * 0.5, z0, 0.055, height, 0.055, shadeColor(color, 0.88), { yaw, aoStrength: 0.28 });
  mb.addBox(x1, y0 + height * 0.5, z1, 0.055, height, 0.055, shadeColor(color, 0.88), { yaw, aoStrength: 0.28 });
  // Vertical balusters
  const count = Math.max(2, Math.floor(len / barSpacing));
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const bx = x0 + dx * t;
    const bz = z0 + dz * t;
    mb.addBox(bx, y0 + height * 0.5, bz, 0.026, height - 0.08, 0.026, color, { aoStrength: 0.18 });
  }
}

function addFramedWindow(
  mbWall,
  mbTrim,
  mbGlass,
  mbIron,
  cx,
  cy,
  faceZ,
  nxSign,
  winW,
  winH,
  opts = {}
) {
  // Works along X axis facing +Z (nxSign = +1) or -Z (nxSign = -1)
  const dir = nxSign >= 0 ? 1 : -1;
  const frameT = opts.frameT ?? 0.09;
  const frameD = opts.frameD ?? 0.14;
  const sillH = opts.sillH ?? 0.09;
  const lintelH = opts.lintelH ?? 0.13;
  const trimColor = opts.trimColor ?? hexToLinear("#E8DDD0");
  const glassColor = opts.glassColor ?? hexToLinear("#2A2522");
  const ironColor = opts.ironColor ?? hexToLinear("#2B2623");
  const accentColor = opts.accentColor ?? trimColor;
  const mullionCols = opts.mullionCols ?? 2;
  const mullionRows = opts.mullionRows ?? 2;

  // Recessed glass pane
  mbGlass.addBox(cx, cy, faceZ - dir * 0.02, winW - frameT * 1.4, winH - frameT * 1.4, 0.04, glassColor, {
    aoStrength: 0.15,
  });

  // Outer surround frame (left, right, top, bottom)
  mbTrim.addBox(cx - winW * 0.5 + frameT * 0.5, cy, faceZ + dir * frameD * 0.35, frameT, winH, frameD, trimColor, {
    aoStrength: 0.25,
  });
  mbTrim.addBox(cx + winW * 0.5 - frameT * 0.5, cy, faceZ + dir * frameD * 0.35, frameT, winH, frameD, trimColor, {
    aoStrength: 0.25,
  });
  // Sill with overhang
  mbTrim.addBox(cx, cy - winH * 0.5 - sillH * 0.4, faceZ + dir * (frameD * 0.65), winW + 0.22, sillH, frameD + 0.14, shadeColor(trimColor, 1.02), {
    aoStrength: 0.28,
  });
  // Lintel / hood molding
  mbTrim.addBox(cx, cy + winH * 0.5 + lintelH * 0.45, faceZ + dir * (frameD * 0.6), winW + 0.28, lintelH, frameD + 0.12, shadeColor(accentColor, 0.96), {
    aoStrength: 0.26,
  });
  // Subtle lower apron shadow
  mbWall.addBox(cx, cy - winH * 0.5 - sillH - 0.04, faceZ + dir * 0.04, winW + 0.08, 0.08, 0.07, shadeColor(trimColor, 0.85), {
    aoStrength: 0.32,
  });

  // Mullions
  for (let c = 1; c < mullionCols; c++) {
    const mx = cx - winW * 0.5 + (winW * c) / mullionCols;
    mbIron.addBox(mx, cy, faceZ + dir * 0.025, 0.036, winH - frameT * 1.4, 0.045, ironColor, {
      aoStrength: 0.15,
    });
  }
  for (let r = 1; r < mullionRows; r++) {
    const my = cy - winH * 0.5 + (winH * r) / mullionRows;
    mbIron.addBox(cx, my, faceZ + dir * 0.025, winW - frameT * 1.4, 0.034, 0.045, ironColor, {
      aoStrength: 0.15,
    });
  }

  // Optional wrought-iron balcony or Juliet grille
  if (opts.hasBalcony) {
    const balD = opts.balconyDepth ?? 0.68;
    const balW = winW + 0.36;
    const slabY = cy - winH * 0.5 - 0.06;
    const balZ = faceZ + dir * (balD * 0.5);
    mbTrim.addBox(cx, slabY, balZ, balW, 0.12, balD, shadeColor(trimColor, 0.94), {
      aoStrength: 0.3,
    });
    // Support corbels
    const corbCount = 2;
    for (let i = 0; i < corbCount; i++) {
      const kx = cx + (i === 0 ? -1 : 1) * (balW * 0.34);
      mbTrim.addBox(kx, slabY - 0.14, faceZ + dir * (balD * 0.34), 0.13, 0.18, balD * 0.62, shadeColor(trimColor, 0.86), {
        aoStrength: 0.35,
      });
    }
    const rH = 0.96;
    const outZ = faceZ + dir * (balD - 0.04);
    addRailingSegment(mbIron, cx - balW * 0.48, slabY + 0.06, outZ, cx + balW * 0.48, outZ, rH, ironColor, 0.16);
    addRailingSegment(mbIron, cx - balW * 0.48, slabY + 0.06, faceZ + dir * 0.04, cx - balW * 0.48, outZ, rH, ironColor, 0.18);
    addRailingSegment(mbIron, cx + balW * 0.48, slabY + 0.06, faceZ + dir * 0.04, cx + balW * 0.48, outZ, rH, ironColor, 0.18);
  } else if (opts.hasGrille) {
    const gZ = faceZ + dir * 0.14;
    const bars = Math.max(3, Math.round(winW / 0.24));
    for (let i = 0; i <= bars; i++) {
      const gx = cx - winW * 0.45 + (winW * 0.9 * i) / bars;
      mbIron.addBox(gx, cy, gZ, 0.024, winH - 0.08, 0.024, ironColor, { aoStrength: 0.2 });
    }
    mbIron.addBox(cx, cy - winH * 0.28, gZ, winW - 0.04, 0.026, 0.032, ironColor, { aoStrength: 0.2 });
    mbIron.addBox(cx, cy + winH * 0.28, gZ, winW - 0.04, 0.026, 0.032, ironColor, { aoStrength: 0.2 });
  }
}

function addSideWindow(mbTrim, mbGlass, mbIron, faceX, cy, cz, dirX, winW, winH, trimColor, glassColor, ironColor) {
  const dir = dirX >= 0 ? 1 : -1;
  const frameT = 0.08;
  const frameD = 0.11;
  mbGlass.addBox(faceX - dir * 0.01, cy, cz, 0.04, winH - frameT * 1.4, winW - frameT * 1.4, glassColor, {
    aoStrength: 0.18,
  });
  mbTrim.addBox(faceX + dir * frameD * 0.35, cy, cz - winW * 0.5 + frameT * 0.5, frameD, winH, frameT, trimColor, {
    aoStrength: 0.26,
  });
  mbTrim.addBox(faceX + dir * frameD * 0.35, cy, cz + winW * 0.5 - frameT * 0.5, frameD, winH, frameT, trimColor, {
    aoStrength: 0.26,
  });
  mbTrim.addBox(faceX + dir * (frameD * 0.55), cy - winH * 0.5 - 0.04, cz, frameD + 0.1, 0.08, winW + 0.18, shadeColor(trimColor, 1.02), {
    aoStrength: 0.28,
  });
  mbTrim.addBox(faceX + dir * (frameD * 0.5), cy + winH * 0.5 + 0.05, cz, frameD + 0.09, 0.11, winW + 0.22, shadeColor(trimColor, 0.94), {
    aoStrength: 0.26,
  });
  // Cross mullions
  mbIron.addBox(faceX + dir * 0.02, cy, cz, 0.04, winH - frameT * 1.4, 0.032, ironColor, { aoStrength: 0.16 });
  mbIron.addBox(faceX + dir * 0.02, cy, cz, 0.04, 0.032, winW - frameT * 1.4, ironColor, { aoStrength: 0.16 });
}

function main() {
  const entry = loadEntry();
  const rng = mulberry32(hashString(entry.id));

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const floors = Math.max(1, Number(entry.floors) || 2);
  const style = String(entry.architecturalStyle || "Residencial Tapatia Modernista");
  const isCommercial = /comercial/i.test(style);
  const isTower = /torre/i.test(style) || floors >= 4;

  // Palette sanitization (Zero-Blue OLED compliance)
  const palRaw = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const primaryHex = sanitizeHex(palRaw[0], "#9A8472");
  const trimHex = sanitizeHex(palRaw[1], "#E8DDD0");
  const accentHex = sanitizeHex(palRaw[2], "#C88A5A");
  const baseHex = sanitizeHex(palRaw[3], "#5B4A3F");
  const darkHex = sanitizeHex(palRaw[4], "#3E342E");
  const uiAccentHex = sanitizeHex(entry.uiAccentHex, "#D8914E");

  const cWall = hexToLinear(primaryHex);
  const cWallAlt = shadeColor(cWall, 0.90 + rng() * 0.16);
  const cTrim = hexToLinear(trimHex);
  const cAccent = hexToLinear(accentHex);
  const cDado = hexToLinear(baseHex);
  const cIron = hexToLinear(darkHex);
  const cConcrete = hexToLinear("#9D968D");
  const cConcreteDark = hexToLinear("#787169");
  const cSoil = hexToLinear("#3B2B1F");
  const cTrunk = hexToLinear("#4D3524");
  const cFoliage = hexToLinear(isTower ? "#2D5A3E" : "#355E3B");
  const cGlass = hexToLinear("#2A2420");
  const cWood = hexToLinear("#6B4423");
  const cTerracotta = hexToLinear("#9E5438");
  const cElastomeric = hexToLinear("#CFC8BC");
  const cRoof = (rng() > 0.45 && !isTower) ? cTerracotta : cElastomeric;
  const cTank = hexToLinear("#252321");
  const cBronze = hexToLinear("#8C6239");
  const cAmberGlow = hexToLinear("#FFB74D");
  const cUiAccent = hexToLinear(uiAccentHex);

  const scene = new GltfSceneBuilder(`${entry.id}_Scene`);
  const matStucco = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const matCantera = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.82, metallicFactor: 0.03 });
  const matConcrete = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const matIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.45, metallicFactor: 0.72 });
  const matGlass = scene.addMaterial("Tinted_Glass", { roughnessFactor: 0.14, metallicFactor: 0.32 });
  const matWood = scene.addMaterial("Warm_Wood", { roughnessFactor: 0.72, metallicFactor: 0.04 });
  const matRoof = scene.addMaterial("Azotea_Waterproof", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const matBronze = scene.addMaterial("Solar_Bronze", { roughnessFactor: 0.32, metallicFactor: 0.65 });
  const matFoliage = scene.addMaterial("Gdl_Foliage", { roughnessFactor: 0.85, metallicFactor: 0.0 });
  const matAmber = scene.addMaterial("Warm_Amber_Sconce", {
    roughnessFactor: 0.25,
    metallicFactor: 0.0,
    emissiveFactor: [0.95, 0.58, 0.18],
  });

  // Structural metrics centered on XZ (0,0), base strictly at Y = 0.0
  const banqH = 0.16;
  const banqFrontD = clamp(D * 0.13, 1.45, 2.25);
  const banqSideMargin = 0.32;
  const buildingZShift = -banqFrontD * 0.30; // Keep total footprint well balanced around (0,0)
  const frontZ = buildingZShift + D * 0.5;
  const backZ = buildingZShift - D * 0.5;
  const halfW = W * 0.5;

  const parapetH = isTower ? 1.15 : 0.92;
  const bodyH = Math.max(3.6, H - parapetH);
  const floorH = bodyH / floors;
  const wallT = 0.42;

  // Entrance portal geometry (guaranteed walkable & >= 2.6x3.2m where width allows)
  const portalW = W < 6.0 ? clamp(W * 0.5, 2.0, 2.8) : clamp(W * 0.23, 2.65, 3.45);
  const portalH = clamp(floorH * 0.92, 3.22, Math.min(3.85, bodyH - 0.35));
  const vestD = clamp(D * 0.42, 2.6, 4.8);
  const entryFloorY = 0.18;

  // =========================================================================
  // 1. banqueta_016m_curb
  // =========================================================================
  const grpBanq = scene.createMeshGroup("banqueta_016m_curb");
  const pBanqConc = createPrimPool(grpBanq, matConcrete, "banq_conc");
  const pBanqTrim = createPrimPool(grpBanq, matCantera, "banq_trim");
  const pBanqIron = createPrimPool(grpBanq, matIron, "banq_iron");
  const pBanqFol = createPrimPool(grpBanq, matFoliage, "banq_fol");
  const pBanqGlow = createPrimPool(grpBanq, matAmber, "banq_glow");

  const totalBanqW = W + banqSideMargin * 2;
  const totalBanqD = D + banqFrontD + banqSideMargin;
  const banqCenterZ = buildingZShift + (banqFrontD - banqSideMargin) * 0.5;

  // Main raised concrete banqueta slab resting at Y = 0.000
  pBanqConc.get().addBox(0, banqH * 0.5, banqCenterZ, totalBanqW, banqH, totalBanqD, cConcrete, {
    aoStrength: 0.32,
  });

  // Beveled street curb lip along +Z edge
  const curbZ = frontZ + banqFrontD;
  pBanqConc.get().addBox(0, 0.065, curbZ + 0.09, totalBanqW + 0.04, 0.13, 0.18, shadeColor(cConcreteDark, 1.02), {
    aoStrength: 0.38,
  });
  pBanqConc.get().addBox(0, 0.145, curbZ + 0.04, totalBanqW + 0.04, 0.03, 0.12, shadeColor(cConcrete, 1.05), {
    aoStrength: 0.25,
  });

  // Recessed entry apron in front of entrance_main with warm-amber tactile border
  const apronW = portalW + 1.0;
  pBanqTrim.get().addBox(0, banqH + 0.006, frontZ + banqFrontD * 0.5, apronW, 0.012, banqFrontD * 0.92, shadeColor(cTrim, 0.92), {
    aoStrength: 0.22,
  });
  // Curb drop ramp stripe at street curb directly aligned with entrance
  pBanqTrim.get().addBox(0, banqH + 0.008, curbZ - 0.16, portalW + 0.5, 0.014, 0.24, cUiAccent, {
    aoStrength: 0.18,
  });

  // Sidewalk expansion joint lines
  const jointStep = 1.65;
  const nJoints = Math.max(2, Math.floor(totalBanqW / jointStep));
  for (let i = 1; i < nJoints; i++) {
    const jx = -totalBanqW * 0.5 + (totalBanqW * i) / nJoints;
    if (Math.abs(jx) < apronW * 0.45) continue;
    pBanqConc.get().addBox(jx, banqH + 0.004, frontZ + banqFrontD * 0.5, 0.03, 0.008, banqFrontD - 0.08, shadeColor(cConcreteDark, 0.85), {
      aoStrength: 0.15,
    });
  }

  // Off-asphalt planter pit(s) flanking the entrance (never blocking portal!)
  const planterSides = W >= 11.0 ? [-1, 1] : [rng() > 0.5 ? 1 : -1];
  for (const side of planterSides) {
    const px = side * clamp(Math.max(portalW * 0.5 + 1.55, W * 0.34), portalW * 0.5 + 1.15, halfW - 0.75);
    const pz = frontZ + banqFrontD * 0.56;
    const pSize = clamp(banqFrontD * 0.58, 0.88, 1.25);
    // Low stone planter rim
    pBanqTrim.get().addBox(px, banqH + 0.09, pz + pSize * 0.5, pSize + 0.16, 0.18, 0.11, shadeColor(cDado, 1.05));
    pBanqTrim.get().addBox(px, banqH + 0.09, pz - pSize * 0.5, pSize + 0.16, 0.18, 0.11, shadeColor(cDado, 1.05));
    pBanqTrim.get().addBox(px - pSize * 0.5, banqH + 0.09, pz, 0.11, 0.18, pSize - 0.04, shadeColor(cDado, 1.02));
    pBanqTrim.get().addBox(px + pSize * 0.5, banqH + 0.09, pz, 0.11, 0.18, pSize - 0.04, shadeColor(cDado, 1.02));
    // Soil bed
    pBanqConc.get().addBox(px, banqH + 0.06, pz, pSize - 0.06, 0.12, pSize - 0.06, cSoil, { aoStrength: 0.4 });
    // Sculpted tree/shrub cluster seated cleanly in planter
    const treeH = isTower ? 4.4 : 3.2 + rng() * 0.7;
    pBanqFol.get(900).addTreeCluster(px, banqH + 0.08, pz, 2, pSize * 0.42, treeH, cTrunk, shadeColor(cFoliage, 0.92 + rng() * 0.16), {
      aoStrength: 0.3,
    });
  }

  // Bollards flanking entry apron
  const bollardX = portalW * 0.5 + 0.52;
  for (const s of [-1, 1]) {
    const bx = s * bollardX;
    const bz = curbZ - 0.24;
    pBanqIron.get().addCylinder(bx, banqH, bz, 0.085, 0.075, 0.76, 12, cIron, { aoStrength: 0.28 });
    pBanqGlow.get().addCylinder(bx, banqH + 0.62, bz, 0.078, 0.078, 0.08, 12, cAmberGlow, { aoStrength: 0.1 });
    pBanqIron.get().addCylinder(bx, banqH + 0.70, bz, 0.082, 0.055, 0.08, 12, shadeColor(cIron, 0.9), { aoStrength: 0.2 });
  }

  // Pedestrian street lamp off to one side
  const lampSide = rng() > 0.5 ? 1 : -1;
  const lampX = lampSide * Math.min(halfW - 0.55, Math.max(portalW * 0.5 + 2.4, halfW * 0.65));
  const lampZ = curbZ - 0.28;
  const lampH = 3.55;
  pBanqIron.get().addCylinder(lampX, banqH, lampZ, 0.11, 0.085, 0.45, 10, shadeColor(cIron, 0.9));
  pBanqIron.get().addCylinder(lampX, banqH + 0.45, lampZ, 0.058, 0.044, lampH - 0.45, 10, cIron);
  pBanqIron.get().addCylinder(lampX, banqH + lampH, lampZ, 0.16, 0.08, 0.12, 12, cIron);
  pBanqGlow.get().addSphere(lampX, banqH + lampH + 0.14, lampZ, 0.16, 0.19, 0.16, 8, 12, cAmberGlow, { aoStrength: 0.05 });

  // =========================================================================
  // 2. primary_building_mass
  // =========================================================================
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const pMassWall = createPrimPool(grpMass, matStucco, "mass_wall");
  const pMassTrim = createPrimPool(grpMass, matCantera, "mass_trim");
  const pMassIron = createPrimPool(grpMass, matIron, "mass_iron");

  const sideWingW = Math.max(0.4, (W - portalW) * 0.5);
  const gfWallH = Math.min(bodyH, Math.max(floorH, portalH + 0.22));
  const upperH = Math.max(0.0, bodyH - gfWallH);

  // Solid base plinth / dado on ground floor sides & rear (never crossing portal!)
  const dadoH = Math.min(1.05, floorH * 0.30);

  // Ground floor LEFT bay (+Z front wall split cleanly around doorway!)
  pMassWall.get().addBox(
    -portalW * 0.5 - sideWingW * 0.5,
    banqH + gfWallH * 0.5,
    frontZ - wallT * 0.5,
    sideWingW,
    gfWallH,
    wallT,
    cWall
  );
  pMassTrim.get().addBox(
    -portalW * 0.5 - sideWingW * 0.5,
    banqH + dadoH * 0.5,
    frontZ + 0.03,
    sideWingW + 0.04,
    dadoH,
    0.08,
    cDado
  );

  // Ground floor RIGHT bay (+Z front wall split cleanly around doorway!)
  pMassWall.get().addBox(
    portalW * 0.5 + sideWingW * 0.5,
    banqH + gfWallH * 0.5,
    frontZ - wallT * 0.5,
    sideWingW,
    gfWallH,
    wallT,
    cWall
  );
  pMassTrim.get().addBox(
    portalW * 0.5 + sideWingW * 0.5,
    banqH + dadoH * 0.5,
    frontZ + 0.03,
    sideWingW + 0.04,
    dadoH,
    0.08,
    cDado
  );

  // Upper lintel/spandrel directly above entrance_main doorway cutout
  const spandrelH = Math.max(0.18, gfWallH - portalH);
  pMassWall.get().addBox(
    0,
    banqH + portalH + spandrelH * 0.5,
    frontZ - wallT * 0.5,
    portalW + 0.04,
    spandrelH,
    wallT,
    cWall
  );

  // Behind the hollow vestibule: left, right, and rear solid core blocks
  const coreFrontZ = frontZ - vestD;
  const rearCoreD = Math.max(0.8, D - vestD);
  // Rear solid mass from Y = banqH to Y = banqH + bodyH
  pMassWall.get().addBox(
    0,
    banqH + bodyH * 0.5,
    backZ + rearCoreD * 0.5,
    W,
    bodyH,
    rearCoreD,
    cWall
  );
  // Vestibule-flanking solid side wings (ground floor through full bodyH)
  if (vestD > wallT + 0.1) {
    const flankD = vestD - wallT;
    const flankZ = frontZ - wallT - flankD * 0.5;
    pMassWall.get().addBox(-portalW * 0.5 - sideWingW * 0.5, banqH + bodyH * 0.5, flankZ, sideWingW, bodyH, flankD, cWall);
    pMassWall.get().addBox(portalW * 0.5 + sideWingW * 0.5, banqH + bodyH * 0.5, flankZ, sideWingW, bodyH, flankD, cWall);
    // Upper mass directly over the vestibule ceiling (above ground floor!)
    if (upperH > 0.1) {
      pMassWall.get().addBox(0, banqH + gfWallH + upperH * 0.5, flankZ, portalW + 0.06, upperH, flankD, cWallAlt);
    }
  }

  // Ground-floor side & rear dado bands
  pMassTrim.get().addBox(-halfW - 0.025, banqH + dadoH * 0.5, buildingZShift, 0.06, dadoH, D + 0.04, cDado);
  pMassTrim.get().addBox(halfW + 0.025, banqH + dadoH * 0.5, buildingZShift, 0.06, dadoH, D + 0.04, cDado);
  pMassTrim.get().addBox(0, banqH + dadoH * 0.5, backZ - 0.025, W + 0.06, dadoH, 0.06, cDado);

  // Subtle architectural stepping / projecting central bay on upper floors
  if (upperH > 1.2 && W >= 9.0) {
    const projW = clamp(W * 0.36, 3.2, 6.2);
    const projD = 0.22;
    pMassWall.get().addBox(0, banqH + gfWallH + upperH * 0.5, frontZ + projD * 0.5, projW, upperH, projD, shadeColor(cWallAlt, 1.03));
  }

  // Corner pilasters / quoins on front corners
  const cornerW = 0.38;
  for (const s of [-1, 1]) {
    pMassTrim.get().addBox(s * (halfW - cornerW * 0.45), banqH + bodyH * 0.5, frontZ + 0.06, cornerW, bodyH, 0.16, cTrim);
    // Subtle rainwater downspout near back edge
    pMassIron.get().addCylinder(s * (halfW + 0.06), banqH, backZ + 0.45, 0.042, 0.042, bodyH, 8, shadeColor(cIron, 0.9));
  }

  // Horizontal floor slab edge bands / stringcourses
  for (let fl = 1; fl <= floors; fl++) {
    const bandY = banqH + fl * floorH;
    if (bandY > H - parapetH + 0.25) continue;
    pMassTrim.get().addBox(0, bandY, frontZ + 0.09, W + 0.22, 0.18, 0.24, cTrim);
    pMassTrim.get().addBox(-halfW - 0.05, bandY, buildingZShift, 0.12, 0.14, D + 0.16, shadeColor(cTrim, 0.94));
    pMassTrim.get().addBox(halfW + 0.05, bandY, buildingZShift, 0.12, 0.14, D + 0.16, shadeColor(cTrim, 0.94));
    pMassTrim.get().addBox(0, bandY, backZ - 0.05, W + 0.16, 0.14, 0.12, shadeColor(cTrim, 0.90));
  }

  // =========================================================================
  // 3. street_facade_windows
  // =========================================================================
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const pWinWall = createPrimPool(grpWin, matStucco, "win_wall");
  const pWinTrim = createPrimPool(grpWin, matCantera, "win_trim");
  const pWinGlass = createPrimPool(grpWin, matGlass, "win_glass");
  const pWinIron = createPrimPool(grpWin, matIron, "win_iron");
  const pWinAccent = createPrimPool(grpWin, matBronze, "win_accent");

  // Front facade cornice profile split cleanly above entrance / at top edge of body
  pWinTrim.get(300).addCorniceProfile(
    -halfW - 0.12,
    banqH + bodyH - 0.24,
    frontZ + 0.14,
    W + 0.24,
    0.34,
    null,
    cTrim,
    { aoStrength: 0.26 }
  );

  // Ground floor windows flanking entrance_main (NEVER overlapping portal!)
  const gfClear = portalW * 0.5 + 0.55;
  const availSideW = halfW - gfClear - 0.45;
  if (availSideW >= 1.15) {
    const gfWinCountPerSide = Math.max(1, Math.min(3, Math.floor(availSideW / (isCommercial ? 2.5 : 2.1))));
    const baySpan = availSideW / gfWinCountPerSide;
    const winW = clamp(baySpan * (isCommercial ? 0.80 : 0.66), 0.95, isCommercial ? 2.6 : 1.75);
    const winH = clamp(floorH * (isCommercial ? 0.68 : 0.54), 1.45, 2.55);
    const winCY = banqH + (isCommercial ? floorH * 0.46 : floorH * 0.52);
    for (const side of [-1, 1]) {
      for (let i = 0; i < gfWinCountPerSide; i++) {
        const cx = side * (gfClear + baySpan * (i + 0.5));
        addFramedWindow(pWinWall.get(), pWinTrim.get(), pWinGlass.get(), pWinIron.get(), cx, winCY, frontZ, 1, winW, winH, {
          trimColor: cTrim,
          accentColor: cAccent,
          glassColor: cGlass,
          ironColor: cIron,
          mullionCols: isCommercial ? 3 : 2,
          mullionRows: 2,
          hasGrille: !isCommercial,
        });
        // Commercial toldo awning above storefront bay
        if (isCommercial) {
          pWinAccent.get().addBox(cx, winCY + winH * 0.5 + 0.30, frontZ + 0.52, winW + 0.30, 0.14, 0.92, cAccent, {
            aoStrength: 0.24,
          });
          pWinIron.get().addBox(cx - winW * 0.48, winCY + winH * 0.5 + 0.12, frontZ + 0.44, 0.04, 0.32, 0.04, cIron);
          pWinIron.get().addBox(cx + winW * 0.48, winCY + winH * 0.5 + 0.12, frontZ + 0.44, 0.04, 0.32, 0.04, cIron);
        }
      }
    }
  }

  // Upper floor windows + balconies across full +Z facade
  const upperFrontZ = (upperH > 1.2 && W >= 9.0) ? frontZ + 0.22 : frontZ;
  for (let fl = 1; fl < floors; fl++) {
    const flBaseY = banqH + fl * floorH;
    const winCY = flBaseY + floorH * 0.52;
    const nBays = Math.max(2, Math.min(7, Math.floor((W - 1.4) / 2.65)));
    const bayW = (W - 1.2) / nBays;
    const winW = clamp(bayW * 0.60, 1.1, 1.95);
    const winH = clamp(floorH * 0.56, 1.5, 2.25);

    for (let i = 0; i < nBays; i++) {
      const cx = -W * 0.5 + 0.6 + bayW * (i + 0.5);
      const onStepped = (upperH > 1.2 && W >= 9.0 && Math.abs(cx) < clamp(W * 0.36, 3.2, 6.2) * 0.5 - 0.1);
      const fZ = onStepped ? upperFrontZ : frontZ;
      const hasBalcony = !isCommercial && ((isTower && i % 2 === 0) || (!isTower && fl === 1 && (i === 0 || i === nBays - 1 || nBays <= 3)));
      addFramedWindow(pWinWall.get(), pWinTrim.get(), pWinGlass.get(), pWinIron.get(), cx, winCY, fZ, 1, winW, winH, {
        trimColor: cTrim,
        accentColor: cAccent,
        glassColor: cGlass,
        ironColor: cIron,
        mullionCols: 2,
        mullionRows: 2,
        hasBalcony,
        balconyDepth: isTower ? 0.85 : 0.65,
        hasGrille: !hasBalcony,
      });
    }

    // Pilasters between bays on +Z facade
    for (let i = 0; i <= nBays; i++) {
      const px = -W * 0.5 + 0.6 + bayW * i;
      pWinTrim.get().addBox(px, flBaseY + floorH * 0.5, frontZ + 0.055, 0.18, floorH - 0.16, 0.11, shadeColor(cTrim, 0.96));
    }
  }

  // Side (+X, -X) and rear (-Z) fenestration for 360-degree richness
  const sideBays = Math.max(1, Math.min(5, Math.floor((D - 2.2) / 3.4)));
  const sideSpan = (D - 1.8) / sideBays;
  for (let fl = 0; fl < floors; fl++) {
    const winCY = banqH + fl * floorH + floorH * 0.52;
    const winW = clamp(sideSpan * 0.45, 0.95, 1.55);
    const winH = clamp(floorH * 0.44, 1.15, 1.65);
    for (let i = 0; i < sideBays; i++) {
      const cz = backZ + 0.9 + sideSpan * (i + 0.5);
      if (cz > frontZ - vestD + 0.4 && fl === 0) continue; // Keep vestibule area clean
      addSideWindow(pWinTrim.get(), pWinGlass.get(), pWinIron.get(), halfW, winCY, cz, 1, winW, winH, cTrim, cGlass, cIron);
      addSideWindow(pWinTrim.get(), pWinGlass.get(), pWinIron.get(), -halfW, winCY, cz, -1, winW, winH, cTrim, cGlass, cIron);
    }
    // Rear -Z windows
    const rearBays = Math.max(1, Math.min(4, Math.floor((W - 2.0) / 3.2)));
    const rearSpan = (W - 1.6) / rearBays;
    for (let i = 0; i < rearBays; i++) {
      const cx = -W * 0.5 + 0.8 + rearSpan * (i + 0.5);
      addFramedWindow(pWinWall.get(), pWinTrim.get(), pWinGlass.get(), pWinIron.get(), cx, winCY, backZ, -1, clamp(rearSpan * 0.45, 0.95, 1.5), winH, {
        trimColor: cTrim,
        accentColor: cAccent,
        glassColor: cGlass,
        ironColor: cIron,
        mullionCols: 2,
        mullionRows: 1,
        hasGrille: fl === 0,
      });
    }
  }

  // =========================================================================
  // 4. entrance_main (hollow walkable vestibule facing +Z)
  // =========================================================================
  const grpEnt = scene.createMeshGroup("entrance_main");
  const pEntTrim = createPrimPool(grpEnt, matCantera, "ent_trim");
  const pEntWood = createPrimPool(grpEnt, matWood, "ent_wood");
  const pEntIron = createPrimPool(grpEnt, matIron, "ent_iron");
  const pEntGlow = createPrimPool(grpEnt, matAmber, "ent_glow");

  // Sculpted outer jamb pilasters flanking doorway cutout
  const jambW = 0.28;
  const jambD = 0.36;
  for (const s of [-1, 1]) {
    const jx = s * (portalW * 0.5 + jambW * 0.45);
    pEntTrim.get().addBox(jx, banqH + portalH * 0.5, frontZ + 0.08, jambW, portalH + 0.1, jambD, shadeColor(cTrim, 0.98));
    // Pilaster base plinth & capital
    pEntTrim.get().addBox(jx, banqH + 0.18, frontZ + 0.12, jambW + 0.10, 0.36, jambD + 0.10, cDado);
    pEntTrim.get().addBox(jx, banqH + portalH - 0.10, frontZ + 0.12, jambW + 0.14, 0.20, jambD + 0.12, cTrim);
    // Warm-amber wall sconce flanking entrance
    const sconceX = s * (portalW * 0.5 + jambW + 0.18);
    const sconceY = banqH + Math.min(2.35, portalH * 0.68);
    pEntIron.get().addBox(sconceX, sconceY, frontZ + 0.09, 0.12, 0.26, 0.12, cIron);
    pEntGlow.get().addBox(sconceX, sconceY, frontZ + 0.15, 0.08, 0.18, 0.06, cAmberGlow, { aoStrength: 0.05 });
  }

  // Sculpted upper lintel & projecting canopy / marquee (marquesina)
  pEntTrim.get().addBox(0, banqH + portalH + 0.16, frontZ + 0.16, portalW + jambW * 2.2, 0.32, 0.48, cTrim);
  const canopyD = clamp(banqFrontD * 0.68, 0.95, 1.55);
  pEntIron.get().addBox(0, banqH + portalH + 0.12, frontZ + canopyD * 0.5, portalW + 0.95, 0.13, canopyD, cIron);
  // Accent fascia trim on marquee front edge
  pEntGlow.get().addBox(0, banqH + portalH + 0.11, frontZ + canopyD + 0.02, portalW + 0.88, 0.045, 0.04, cUiAccent, {
    aoStrength: 0.08,
  });
  // Support tie-rods for marquee
  for (const s of [-1, 1]) {
    pEntIron.get().addBox(s * (portalW * 0.46), banqH + portalH + 0.34, frontZ + canopyD * 0.42, 0.035, 0.38, canopyD * 0.72, cIron);
  }

  // Address plaque centered above marquee
  pEntTrim.get().addBox(0, banqH + portalH + 0.50, frontZ + 0.08, 0.95, 0.28, 0.08, cDado);
  pEntGlow.get().addBox(0, banqH + portalH + 0.50, frontZ + 0.125, 0.78, 0.14, 0.02, cUiAccent, { aoStrength: 0.1 });

  // Hollow walkable vestibule interior:
  // Floor slab (transition step from 0.16m banqueta to 0.18m interior floor)
  pEntTrim.get().addBox(0, entryFloorY * 0.5, frontZ - vestD * 0.5, portalW + 0.12, entryFloorY, vestD, shadeColor(cTrim, 0.82));
  // Interior left & right side walls
  pEntTrim.get().addBox(-portalW * 0.5 - 0.06, entryFloorY + (portalH - 0.02) * 0.5, frontZ - vestD * 0.5, 0.12, portalH, vestD, shadeColor(cTrim, 0.86));
  pEntTrim.get().addBox(portalW * 0.5 + 0.06, entryFloorY + (portalH - 0.02) * 0.5, frontZ - vestD * 0.5, 0.12, portalH, vestD, shadeColor(cTrim, 0.86));
  // Interior ceiling soffit
  pEntTrim.get().addBox(0, banqH + portalH - 0.06, frontZ - vestD * 0.5, portalW + 0.18, 0.12, vestD, shadeColor(cTrim, 0.78));
  // Warm interior recessed ceiling light strip
  pEntGlow.get().addBox(0, banqH + portalH - 0.13, frontZ - vestD * 0.48, Math.min(1.4, portalW * 0.55), 0.03, 0.28, cAmberGlow, {
    aoStrength: 0.05,
  });
  // Vestibule back wall with recessed framed double wood inner door
  const vestBackZ = frontZ - vestD + 0.12;
  pEntTrim.get().addBox(0, entryFloorY + portalH * 0.5, vestBackZ, portalW + 0.12, portalH, 0.18, shadeColor(cDado, 0.92));
  const innerDoorW = Math.min(2.1, portalW * 0.74);
  const innerDoorH = Math.min(2.55, portalH * 0.80);
  pEntWood.get().addBox(0, entryFloorY + innerDoorH * 0.5, vestBackZ + 0.11, innerDoorW, innerDoorH, 0.08, cWood);
  // Center astragal & brass handles
  pEntIron.get().addBox(0, entryFloorY + innerDoorH * 0.5, vestBackZ + 0.16, 0.04, innerDoorH, 0.04, cIron);
  pEntGlow.get().addBox(-0.14, entryFloorY + 1.05, vestBackZ + 0.17, 0.035, 0.28, 0.04, cBronze, { aoStrength: 0.1 });
  pEntGlow.get().addBox(0.14, entryFloorY + 1.05, vestBackZ + 0.17, 0.035, 0.28, 0.04, cBronze, { aoStrength: 0.1 });

  // Transom grille bars at very top of opening (leaving clear >= 2.85m headroom!)
  const transomY = banqH + portalH - 0.28;
  pEntIron.get().addBox(0, transomY - 0.12, frontZ - 0.08, portalW - 0.04, 0.04, 0.05, cIron);
  const tBars = Math.max(4, Math.floor(portalW / 0.38));
  for (let i = 1; i < tBars; i++) {
    const tx = -portalW * 0.5 + (portalW * i) / tBars;
    pEntIron.get().addBox(tx, transomY + 0.06, frontZ - 0.08, 0.025, 0.32, 0.035, cIron);
  }

  // =========================================================================
  // 5. azotea_roof_parapet
  // =========================================================================
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const pRoofSlab = createPrimPool(grpRoof, matRoof, "roof_slab");
  const pRoofTrim = createPrimPool(grpRoof, matCantera, "roof_trim");
  const pRoofIron = createPrimPool(grpRoof, matIron, "roof_iron");
  const pRoofBronze = createPrimPool(grpRoof, matBronze, "roof_bronze");

  const roofY = banqH + bodyH;
  const parT = 0.32;

  // Waterproof rooftop slab
  pRoofSlab.get().addBox(0, roofY + 0.12, buildingZShift, W - 0.06, 0.24, D - 0.06, cRoof, {
    aoStrength: 0.25,
  });

  // Perimeter stepped parapet walls (pretil) + stone coping
  // Front +Z parapet
  pRoofTrim.get().addBox(0, roofY + parapetH * 0.5, frontZ - parT * 0.5, W, parapetH, parT, cWall);
  pRoofTrim.get().addBox(0, roofY + parapetH + 0.06, frontZ - parT * 0.5, W + 0.14, 0.12, parT + 0.14, cTrim);
  // Central stepped crest on front parapet for silhouette character
  const crestW = clamp(W * 0.34, 2.8, 6.2);
  pRoofTrim.get().addBox(0, roofY + parapetH + 0.26, frontZ - parT * 0.5, crestW, 0.34, parT + 0.04, cWallAlt);
  pRoofTrim.get().addBox(0, roofY + parapetH + 0.48, frontZ - parT * 0.5, crestW + 0.18, 0.10, parT + 0.18, cTrim);

  // Rear -Z parapet
  pRoofTrim.get().addBox(0, roofY + parapetH * 0.48, backZ + parT * 0.5, W, parapetH * 0.96, parT, shadeColor(cWall, 0.94));
  pRoofTrim.get().addBox(0, roofY + parapetH * 0.96 + 0.05, backZ + parT * 0.5, W + 0.10, 0.10, parT + 0.12, cTrim);
  // Left & Right side parapets
  for (const s of [-1, 1]) {
    pRoofTrim.get().addBox(s * (halfW - parT * 0.5), roofY + parapetH * 0.48, buildingZShift, parT, parapetH * 0.96, D - parT * 2, shadeColor(cWall, 0.96));
    pRoofTrim.get().addBox(s * (halfW - parT * 0.5), roofY + parapetH * 0.96 + 0.05, buildingZShift, parT + 0.12, 0.10, D, cTrim);
  }

  // Rooftop stair bulkhead (cubo de escalera) toward rear corner
  const bhW = clamp(W * 0.26, 2.2, 3.6);
  const bhD = clamp(D * 0.24, 2.2, 3.4);
  const bhH = 2.05;
  const bhX = -Math.min(halfW - bhW * 0.5 - 0.65, W * 0.22);
  const bhZ = backZ + bhD * 0.5 + 0.85;
  pRoofTrim.get().addBox(bhX, roofY + 0.24 + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(cWallAlt, 0.95));
  pRoofTrim.get().addBox(bhX, roofY + 0.24 + bhH + 0.08, bhZ, bhW + 0.28, 0.16, bhD + 0.28, cTrim);
  pRoofIron.get().addBox(bhX, roofY + 0.24 + 0.95, bhZ + bhD * 0.5 + 0.03, 0.92, 1.9, 0.06, cIron);

  // Lathed tinaco water tank on raised steel frame stand
  const tinX = Math.min(halfW - 1.15, W * 0.28);
  const tinZ = backZ + Math.min(D * 0.24, 2.4);
  const standH = 1.05;
  // 4 stand legs + top frame
  for (const lx of [-0.42, 0.42]) {
    for (const lz of [-0.42, 0.42]) {
      pRoofIron.get().addBox(tinX + lx, roofY + 0.24 + standH * 0.5, tinZ + lz, 0.07, standH, 0.07, cIron);
    }
  }
  pRoofIron.get().addBox(tinX, roofY + 0.24 + standH, tinZ, 1.05, 0.07, 1.05, shadeColor(cIron, 0.92));
  // Lathed Rotoplas-style dark tank profile
  const tankProfile = [
    [0.0, 0.0],
    [0.52, 0.0],
    [0.56, 0.15],
    [0.56, 0.95],
    [0.50, 1.18],
    [0.32, 1.32],
    [0.32, 1.44],
    [0.24, 1.48],
    [0.0, 1.48],
  ];
  pRoofIron.get(400).addLathe(tinX, roofY + 0.24 + standH + 0.04, tinZ, tankProfile, 16, cTank, { aoStrength: 0.28 });

  // Solar water heater panels (warm-bronze / obsidian frames, ZERO cool-blue!)
  const solX = tinX - 1.65;
  const solZ = Math.min(frontZ - 1.6, buildingZShift + 0.8);
  if (W >= 8.5 && D >= 8.0) {
    const panelCount = isTower ? 3 : 2;
    for (let i = 0; i < panelCount; i++) {
      const px = clamp(solX - i * 1.15, -halfW + 1.4, halfW - 1.4);
      const py = roofY + 0.24;
      // Legs
      pRoofIron.get().addBox(px, py + 0.22, solZ + 0.55, 0.06, 0.44, 0.06, cIron);
      pRoofIron.get().addBox(px, py + 0.50, solZ - 0.55, 0.06, 1.0, 0.06, cIron);
      // Warm obsidian-bronze tilted panel frame
      const pMb = pRoofBronze.get();
      pMb.addBox(px, py + 0.68, solZ, 0.92, 0.08, 1.42, shadeColor(cBronze, 0.55), { aoStrength: 0.2 });
      // Copper absorber tubes inside frame
      for (let t = -3; t <= 3; t++) {
        pMb.addCylinder(px + t * 0.11, py + 0.72, solZ - 0.62, 0.022, 0.022, 0.06, 6, cBronze);
      }
      // Header tank cylinder
      pRoofBronze.get().addCylinder(px - 0.44, py + 1.02, solZ - 0.60, 0.16, 0.16, 0.88, 12, shadeColor(cBronze, 0.9), {
        aoStrength: 0.25,
      });
    }
  }

  // Screened HVAC condenser unit
  const hvacX = clamp(0, -halfW + 1.6, halfW - 1.6);
  const hvacZ = buildingZShift - 0.4;
  pRoofIron.get().addBox(hvacX, roofY + 0.24 + 0.46, hvacZ, 1.25, 0.92, 0.82, shadeColor(cConcrete, 0.82));
  pRoofIron.get().addCylinder(hvacX, roofY + 0.24 + 0.92, hvacZ, 0.34, 0.34, 0.06, 14, cTank);
  // Slatted privacy screen around HVAC
  for (let i = 0; i < 6; i++) {
    const sy = roofY + 0.24 + 0.18 + i * 0.18;
    pRoofTrim.get().addBox(hvacX, sy, hvacZ + 0.58, 1.55, 0.06, 0.05, cDado);
  }

  // Compact rooftop terrace pergola & wrought-iron parapet balustrade for B0082
  {
    const pgX = halfW * 0.24;
    const pgZ = frontZ - 2.0;
    const pgW = 2.4;
    const pgD = 1.9;
    const pgH = 1.95;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pRoofIron.get().addBox(pgX + sx * pgW * 0.45, roofY + 0.24 + pgH * 0.5, pgZ + sz * pgD * 0.45, 0.10, pgH, 0.10, cIron);
      }
    }
    const slats = 8;
    for (let i = 0; i < slats; i++) {
      const lx = pgX - pgW * 0.46 + (pgW * 0.92 * i) / (slats - 1);
      pRoofBronze.get().addBox(lx, roofY + 0.24 + pgH + 0.05, pgZ, 0.065, 0.095, pgD + 0.22, cWood);
    }
    // Front parapet wrought-iron crest railings flanking central stepped crest
    addRailingSegment(pRoofIron.get(), -halfW + 0.35, roofY + parapetH + 0.10, frontZ - parT * 0.5, -crestW * 0.52, frontZ - parT * 0.5, 0.58, cIron, 0.16);
    addRailingSegment(pRoofIron.get(), crestW * 0.52, roofY + parapetH + 0.10, frontZ - parT * 0.5, halfW - 0.35, frontZ - parT * 0.5, 0.58, cIron, 0.16);
    // Side parapet safety railings
    addRailingSegment(pRoofIron.get(), -halfW + parT * 0.5, roofY + parapetH + 0.06, frontZ - 0.45, -halfW + parT * 0.5, backZ + 0.45, 0.52, cIron, 0.20);
    addRailingSegment(pRoofIron.get(), halfW - parT * 0.5, roofY + parapetH + 0.06, frontZ - 0.45, halfW - parT * 0.5, backZ + 0.45, 0.52, cIron, 0.20);
    // Terracotta rooftop planter pots with small spheres of foliage
    const potCoords = [
      [-halfW + 1.0, frontZ - 1.15],
      [-halfW + 1.9, frontZ - 1.15],
      [halfW - 1.0, frontZ - 1.15],
      [halfW - 1.9, frontZ - 1.15],
    ];
    for (const [px, pz] of potCoords) {
      pRoofBronze.get().addCylinder(px, roofY + 0.24, pz, 0.18, 0.26, 0.38, 12, cTerracotta);
      pRoofBronze.get().addSphere(px, roofY + 0.78, pz, 0.30, 0.26, 0.30, 8, 10, cFoliage, { aoStrength: 0.28 });
    }
    // Roof vent stack pipes with conical rain caps
    for (let i = 0; i < 3; i++) {
      const vx = -halfW + 1.2 + i * 0.65;
      const vz = backZ + 1.2;
      pRoofIron.get().addCylinder(vx, roofY + 0.24, vz, 0.06, 0.06, 0.92, 10, cIron);
      pRoofIron.get().addCylinder(vx, roofY + 1.16, vz, 0.11, 0.02, 0.10, 10, shadeColor(cIron, 0.9));
    }
  }

  // Assemble hierarchical glTF nodes matching requiredParts EXACTLY
  const rootName = `${entry.id}_Root`;
  const childIds = [
    scene.addNode({ name: "banqueta_016m_curb", mesh: grpBanq.index }),
    scene.addNode({ name: "primary_building_mass", mesh: grpMass.index }),
    scene.addNode({ name: "street_facade_windows", mesh: grpWin.index }),
    scene.addNode({ name: "entrance_main", mesh: grpEnt.index }),
    scene.addNode({ name: "azotea_roof_parapet", mesh: grpRoof.index }),
  ];

  scene.addNode({
    name: rootName,
    children: childIds,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const outGlb = path.join(__dirname, entry.glbFile);
  const stats = scene.writeGlb(outGlb);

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
    uiAccentHex,
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: Number(frontZ.toFixed(3)),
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

main();
