#!/usr/bin/env node
/**
 * Procedural glTF 2.0 (.glb) builder for Guadalajara Wave-10 shard B0246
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

const SHARD_ID = "B0246";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "../..");

function hashSeed(str) {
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

function createPrimPool(group, materialIndex, baseName, maxVerts = 46000) {
  const prims = [];
  let current = group.addPrimitive(materialIndex, `${baseName}_0`);
  prims.push(current);
  return {
    get(neededVerts = 120) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = group.addPrimitive(materialIndex, `${baseName}_${prims.length}`);
        prims.push(current);
      }
      return current;
    },
    getAll() {
      return prims;
    },
  };
}

function addWallBox(pool, x0, x1, y0, y1, z0, z1, rgba, opts = {}) {
  const sx = x1 - x0;
  const sy = y1 - y0;
  const sz = z1 - z0;
  if (sx <= 0.002 || sy <= 0.002 || sz <= 0.002) return;
  pool.get(24).addBox((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, sx, sy, sz, rgba, opts);
}

function addFramedWindow(framePool, glassPool, ironPool, cx, cy, zFace, faceSign, w, h, cols, rows, colors, opts = {}) {
  const frameT = opts.frameT ?? 0.11;
  const depth = opts.depth ?? 0.18;
  const recess = opts.recess ?? 0.06;
  const zOut = zFace + faceSign * (depth * 0.5 - recess);
  const zGlass = zFace - faceSign * 0.025;

  // Outer perimeter frame
  framePool.get(24).addBox(cx, cy + h * 0.5 - frameT * 0.5, zOut, w, frameT, depth, colors.frame, { uvScale: 0.7 });
  framePool.get(24).addBox(cx, cy - h * 0.5 + frameT * 0.5, zOut, w, frameT, depth, colors.frame, { uvScale: 0.7 });
  framePool.get(24).addBox(cx - w * 0.5 + frameT * 0.5, cy, zOut, frameT, h - frameT * 2, depth, colors.frame, { uvScale: 0.7 });
  framePool.get(24).addBox(cx + w * 0.5 - frameT * 0.5, cy, zOut, frameT, h - frameT * 2, depth, colors.frame, { uvScale: 0.7 });

  // Projecting sill and lintel molding
  const sillProj = opts.sillProj ?? 0.14;
  framePool.get(24).addBox(cx, cy - h * 0.5 - 0.045, zFace + faceSign * (sillProj * 0.5), w + 0.24, 0.09, sillProj + 0.12, colors.trim, { uvScale: 0.6 });
  framePool.get(24).addBox(cx, cy + h * 0.5 + 0.055, zFace + faceSign * (sillProj * 0.42), w + 0.22, 0.11, sillProj + 0.08, colors.trim, { uvScale: 0.6 });

  // Sill corbel brackets
  if (w >= 1.1) {
    for (const s of [-1, 1]) {
      framePool.get(24).addBox(cx + s * (w * 0.42), cy - h * 0.5 - 0.12, zFace + faceSign * 0.06, 0.12, 0.12, 0.12, shadeColor(colors.trim, 0.92), { uvScale: 0.8 });
    }
  }

  // Recessed glass pane
  const gw = Math.max(0.2, w - frameT * 2);
  const gh = Math.max(0.2, h - frameT * 2);
  glassPool.get(24).addBox(cx, cy, zGlass, gw, gh, 0.05, colors.glass, { uvScale: 0.5 });

  // Interior vertical mullions
  for (let i = 1; i < cols; i++) {
    const mx = cx - gw * 0.5 + (gw * i) / cols;
    framePool.get(24).addBox(mx, cy, zGlass + faceSign * 0.045, 0.05, gh, 0.06, colors.mullion, { uvScale: 0.8 });
  }
  // Interior horizontal transoms
  for (let j = 1; j < rows; j++) {
    const my = cy - gh * 0.5 + (gh * j) / rows;
    framePool.get(24).addBox(cx, my, zGlass + faceSign * 0.045, gw, 0.045, 0.06, colors.mullion, { uvScale: 0.8 });
  }

  // Optional wrought-iron balcony (herreria)
  if (opts.balcony) {
    const balD = opts.balD ?? 0.62;
    const balW = w + 0.34;
    const balY = cy - h * 0.5 - 0.08;
    const railH = 0.94;
    const zFront = zFace + faceSign * balD;
    // Slab
    framePool.get(24).addBox(cx, balY, zFace + faceSign * (balD * 0.5), balW, 0.12, balD, colors.trim, { uvScale: 0.5 });
    // Support brackets
    const brCount = balW > 2.2 ? 3 : 2;
    for (let bi = 0; bi < brCount; bi++) {
      const t = brCount === 1 ? 0.5 : bi / (brCount - 1);
      const bx = cx - balW * 0.4 + t * balW * 0.8;
      framePool.get(24).addBox(bx, balY - 0.14, zFace + faceSign * (balD * 0.4), 0.12, 0.22, balD * 0.72, shadeColor(colors.trim, 0.88), { uvScale: 0.7 });
      framePool.get(24).addBox(bx, balY - 0.28, zFace + faceSign * (balD * 0.2), 0.1, 0.16, balD * 0.38, shadeColor(colors.trim, 0.82), { uvScale: 0.7 });
    }
    // Top & bottom iron rails
    ironPool.get(24).addBox(cx, balY + 0.06 + railH, zFront - faceSign * 0.04, balW, 0.05, 0.05, colors.iron, { uvScale: 1.0 });
    ironPool.get(24).addBox(cx, balY + 0.06 + railH - 0.12, zFront - faceSign * 0.04, balW, 0.032, 0.032, colors.iron, { uvScale: 1.0 });
    ironPool.get(24).addBox(cx, balY + 0.14, zFront - faceSign * 0.04, balW, 0.035, 0.035, colors.iron, { uvScale: 1.0 });
    // Side returns
    for (const s of [-1, 1]) {
      const sxPos = cx + s * (balW * 0.5 - 0.025);
      ironPool.get(24).addBox(sxPos, balY + 0.06 + railH, zFace + faceSign * (balD * 0.5), 0.05, 0.05, balD, colors.iron, { uvScale: 1.0 });
      ironPool.get(24).addBox(sxPos, balY + 0.14, zFace + faceSign * (balD * 0.5), 0.035, 0.035, balD, colors.iron, { uvScale: 1.0 });
      ironPool.get(24).addBox(sxPos, balY + 0.06 + railH * 0.5, zFront - faceSign * 0.04, 0.055, railH, 0.055, colors.iron, { uvScale: 1.0 });
    }
    // Vertical pickets
    const picketCount = Math.max(7, Math.floor(balW / 0.13));
    for (let pi = 0; pi <= picketCount; pi++) {
      const px = cx - (balW * 0.5 - 0.08) + ((balW - 0.16) * pi) / picketCount;
      ironPool.get(24).addBox(px, balY + 0.06 + railH * 0.5, zFront - faceSign * 0.04, 0.026, railH - 0.04, 0.026, colors.iron, { uvScale: 1.0 });
      if (pi % 2 === 1 && pi < picketCount) {
        // Decorative diamond/collar ring accent
        ironPool.get(24).addBox(px, balY + 0.06 + railH - 0.06, zFront - faceSign * 0.04, 0.055, 0.055, 0.034, shadeColor(colors.iron, 1.18), { uvScale: 1.0 });
      }
    }
    // Side pickets
    const sidePickets = Math.max(3, Math.floor(balD / 0.15));
    for (const s of [-1, 1]) {
      const sxPos = cx + s * (balW * 0.5 - 0.025);
      for (let spi = 1; spi < sidePickets; spi++) {
        const szPos = zFace + faceSign * ((balD * spi) / sidePickets);
        ironPool.get(24).addBox(sxPos, balY + 0.06 + railH * 0.5, szPos, 0.026, railH - 0.04, 0.026, colors.iron, { uvScale: 1.0 });
      }
    }
  }
}

function addSideWindow(framePool, glassPool, xFace, faceSign, cy, cz, w, h, cols, rows, colors) {
  const frameT = 0.1;
  const depth = 0.16;
  const xOut = xFace + faceSign * 0.03;
  const xGlass = xFace - faceSign * 0.02;

  framePool.get(24).addBox(xOut, cy + h * 0.5 - frameT * 0.5, cz, depth, frameT, w, colors.frame, { uvScale: 0.7 });
  framePool.get(24).addBox(xOut, cy - h * 0.5 + frameT * 0.5, cz, depth, frameT, w, colors.frame, { uvScale: 0.7 });
  framePool.get(24).addBox(xOut, cy, cz - w * 0.5 + frameT * 0.5, depth, h - frameT * 2, frameT, colors.frame, { uvScale: 0.7 });
  framePool.get(24).addBox(xOut, cy, cz + w * 0.5 - frameT * 0.5, depth, h - frameT * 2, frameT, colors.frame, { uvScale: 0.7 });
  framePool.get(24).addBox(xFace + faceSign * 0.06, cy - h * 0.5 - 0.04, cz, 0.22, 0.08, w + 0.18, colors.trim, { uvScale: 0.6 });
  framePool.get(24).addBox(xFace + faceSign * 0.05, cy, cz, 0.04, h - frameT * 2, 0.04, colors.mullion, { uvScale: 0.8 });

  const gw = Math.max(0.2, w - frameT * 2);
  const gh = Math.max(0.2, h - frameT * 2);
  glassPool.get(24).addBox(xGlass, cy, cz, 0.04, gh, gw, colors.glass, { uvScale: 0.5 });

  for (let i = 1; i < cols; i++) {
    const mz = cz - gw * 0.5 + (gw * i) / cols;
    framePool.get(24).addBox(xGlass + faceSign * 0.035, cy, mz, 0.05, gh, 0.045, colors.mullion, { uvScale: 0.8 });
  }
  for (let j = 1; j < rows; j++) {
    const my = cy - gh * 0.5 + (gh * j) / rows;
    framePool.get(24).addBox(xGlass + faceSign * 0.035, my, cz, 0.05, 0.045, gw, colors.mullion, { uvScale: 0.8 });
  }
}

function main() {
  const queue = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "WORK_QUEUE.json"), "utf8"));
  const entry = queue.shards.find((s) => s.id === SHARD_ID);
  if (!entry) throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);

  const seed = hashSeed(entry.id);
  const rng = makeRng(seed);
  const isCommercial = /comercial/i.test(String(entry.architecturalStyle || ""));

  const bW = Number(entry.dimensionsM.widthX);
  const bD = Number(entry.dimensionsM.depthZ);
  const bH = Number(entry.dimensionsM.heightY);
  const floors = Math.max(1, Number(entry.floors || 2));

  const banquetaH = 0.16;
  const frontApron = Math.min(2.0, Math.max(1.2, bD * 0.16));
  const sideApron = Math.min(0.85, Math.max(0.45, bW * 0.05));
  const rearApron = 0.35;

  const frontFacadeZ = bD * 0.5;
  const rearFacadeZ = -bD * 0.5;

  // Hollow walkable entrance portal dimensions
  const portalW = Math.min(isCommercial ? 3.4 : 2.9, Math.max(2.6, Math.min(bW * 0.36, isCommercial ? 3.4 : 2.85)));
  const portalH = Math.min(3.55, Math.max(3.25, bH * 0.44));
  const vestD = Math.min(4.8, Math.max(2.8, bD * 0.45));
  const groundH = Math.min(bH * 0.54, Math.max(portalH + 0.55, (bH / floors) * 1.08));
  const upperH = Math.max(2.8, bH - groundH);
  const wallT = 0.36;

  // Sanitized Zero-Blue OLED warm palettes
  const rawPal = entry.paletteHexes || ["#B3ACA0", "#EFE8DC", "#D8914E", "#4A443F", "#C97B4B"];
  const cMainHex = sanitizeWarmHex(rawPal[0], "#B8AFA0");
  const cTrimHex = sanitizeWarmHex(rawPal[1], "#EDE5D8");
  const cAccentHex = sanitizeWarmHex(rawPal[2], "#D8914E");
  const cStoneHex = sanitizeWarmHex(rawPal[3], "#C9BA9E");
  const cDarkHex = sanitizeWarmHex(rawPal[4], "#4F463F");
  const cUiHex = sanitizeWarmHex(entry.uiAccentHex, "#FF6B00");

  const scene = new GltfSceneBuilder(`${entry.id}_Scene`);
  const matStucco = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.9, metallicFactor: 0.02 });
  const matCantera = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.84, metallicFactor: 0.03 });
  const matConcrete = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const matIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const matGlass = scene.addMaterial("Warm_Bronze_Glass", { roughnessFactor: 0.16, metallicFactor: 0.55 });
  const matTerracotta = scene.addMaterial("Azotea_Terracotta", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const matFoliage = scene.addMaterial("Planter_Foliage", { roughnessFactor: 0.82, metallicFactor: 0.0 });
  const matWood = scene.addMaterial("Portal_Wood", { roughnessFactor: 0.68, metallicFactor: 0.06 });
  const matMetal = scene.addMaterial("Rooftop_Metal", { roughnessFactor: 0.36, metallicFactor: 0.82 });
  const matEmissive = scene.addMaterial("Warm_Amber_Sconce", {
    roughnessFactor: 0.25,
    metallicFactor: 0.1,
    emissiveFactor: isCommercial ? [0.95, 0.58, 0.18] : [0.88, 0.52, 0.16],
  });

  const colMain = hexToLinear(cMainHex);
  const colTrim = hexToLinear(cTrimHex);
  const colAccent = hexToLinear(cAccentHex);
  const colStone = hexToLinear(cStoneHex);
  const colDark = hexToLinear(cDarkHex);
  const colUi = hexToLinear(cUiHex);
  const colConcrete = hexToLinear("#9C9488");
  const colCurb = hexToLinear("#B6AEA1");
  const colIron = hexToLinear("#2B2623");
  const colGlass = hexToLinear("#382E26");
  const colTerracotta = hexToLinear(rng() > 0.45 ? "#B55D3C" : "#D6CEC2");
  const colWood = hexToLinear("#5C3A24");
  const colTrunk = hexToLinear("#4A3222");
  const colLeaf = hexToLinear(rng() > 0.5 ? "#356638" : "#2D5A3E");
  const colSoil = hexToLinear("#433529");
  const colTinaco = hexToLinear("#262422");
  const colSolar = hexToLinear("#3B2B1F");
  const colHvac = hexToLinear("#878077");
  const colMetal = hexToLinear("#9A8B7A");
  const colAmber = hexToLinear("#FFB74D");

  // ------------------------------------------------------------------
  // 1. banqueta_016m_curb
  // ------------------------------------------------------------------
  const gBanq = scene.createMeshGroup("banqueta_016m_curb");
  const pBanqConc = createPrimPool(gBanq, matConcrete, "banq_conc");
  const pBanqTrim = createPrimPool(gBanq, matCantera, "banq_trim");
  const pBanqIron = createPrimPool(gBanq, matIron, "banq_iron");
  const pBanqFol = createPrimPool(gBanq, matFoliage, "banq_fol");
  const pBanqWood = createPrimPool(gBanq, matWood, "banq_wood");
  const pBanqGlow = createPrimPool(gBanq, matEmissive, "banq_glow");

  const swX0 = -bW * 0.5 - sideApron;
  const swX1 = bW * 0.5 + sideApron;
  const swZ0 = rearFacadeZ - rearApron;
  const swZ1 = frontFacadeZ + frontApron;
  const swTotalW = swX1 - swX0;
  const swTotalD = swZ1 - swZ0;

  // Main raised 0.16m sidewalk apron (resting strictly at Y = 0.000)
  addWallBox(pBanqConc, swX0, swX1, 0.0, banquetaH, swZ0, swZ1 - 0.18, colConcrete, { uvScale: 0.35 });

  // Beveled outer curb segments along +Z street front with slight entry ramp dip
  const rampHalf = portalW * 0.5 + 0.35;
  const curbZ0 = swZ1 - 0.18;
  const curbZ1 = swZ1;
  // Left curb run
  if (-rampHalf > swX0 + 0.2) {
    const segCount = Math.max(3, Math.floor((-rampHalf - swX0) / 1.4));
    const segW = (-rampHalf - swX0) / segCount;
    for (let i = 0; i < segCount; i++) {
      const cx0 = swX0 + i * segW;
      const cx1 = cx0 + segW - 0.025;
      addWallBox(pBanqTrim, cx0, cx1, 0.0, banquetaH - 0.01, curbZ0, curbZ1, colCurb, { uvScale: 0.6 });
      // Upper bevel chamfer lip
      addWallBox(pBanqTrim, cx0, cx1, banquetaH - 0.015, banquetaH, curbZ0, curbZ1 - 0.05, shadeColor(colCurb, 1.04), { uvScale: 0.6 });
    }
  }
  // Right curb run
  if (swX1 > rampHalf + 0.2) {
    const segCount = Math.max(3, Math.floor((swX1 - rampHalf) / 1.4));
    const segW = (swX1 - rampHalf) / segCount;
    for (let i = 0; i < segCount; i++) {
      const cx0 = rampHalf + i * segW;
      const cx1 = cx0 + segW - 0.025;
      addWallBox(pBanqTrim, cx0, cx1, 0.0, banquetaH - 0.01, curbZ0, curbZ1, colCurb, { uvScale: 0.6 });
      addWallBox(pBanqTrim, cx0, cx1, banquetaH - 0.015, banquetaH, curbZ0, curbZ1 - 0.05, shadeColor(colCurb, 1.04), { uvScale: 0.6 });
    }
  }
  // Recessed entry apron ramp aligned to entrance_main
  addWallBox(pBanqConc, -rampHalf, rampHalf, 0.0, banquetaH * 0.52, curbZ0, curbZ1, shadeColor(colConcrete, 0.94), { uvScale: 0.5 });
  addWallBox(pBanqTrim, -rampHalf, rampHalf, banquetaH * 0.52, banquetaH * 0.85, curbZ0 - 0.28, curbZ0, shadeColor(colCurb, 0.96), { uvScale: 0.5 });

  // Tactile paving ribs flanking sidewalk expansion joints
  const jointStep = Math.max(2.0, Math.min(3.5, swTotalW / Math.max(4, Math.floor(swTotalW / 2.6))));
  for (let x = swX0 + jointStep; x < swX1 - 0.5; x += jointStep) {
    addWallBox(pBanqTrim, x - 0.03, x + 0.03, banquetaH - 0.004, banquetaH + 0.008, frontFacadeZ + 0.06, curbZ0 - 0.02, shadeColor(colCurb, 0.88), { uvScale: 0.8 });
  }
  // Curb return strips along sides
  for (const s of [-1, 1]) {
    const sxEdge = s < 0 ? swX0 : swX1 - 0.14;
    addWallBox(pBanqTrim, sxEdge, sxEdge + 0.14, 0.0, banquetaH + 0.005, swZ0, swZ1 - 0.18, shadeColor(colCurb, 0.96), { uvScale: 0.5 });
  }

  // Bollards flanking the entry apron
  for (const s of [-1, 1]) {
    const bx = s * (portalW * 0.5 + 0.55);
    const bz = swZ1 - 0.38;
    pBanqIron.get(120).addCylinder(bx, banquetaH, bz, 0.095, 0.085, 0.78, 12, colIron);
    pBanqIron.get(80).addSphere(bx, banquetaH + 0.79, bz, 0.092, 0.065, 0.092, 6, 10, shadeColor(colIron, 1.25));
    pBanqGlow.get(60).addCylinder(bx, banquetaH + 0.63, bz, 0.09, 0.09, 0.07, 10, colAmber);
  }

  // Off-asphalt planter pit(s) + sculpted tree/shrubs (never blocking entrance_main)
  const planterSlots = [];
  const leftSpace = (bW * 0.5 - portalW * 0.5);
  if (leftSpace >= 2.2) {
    const px = -portalW * 0.5 - Math.min(leftSpace * 0.55, Math.max(1.4, leftSpace - 1.1));
    planterSlots.push(px);
    planterSlots.push(-px);
    if (bW >= 24) {
      planterSlots.push(-bW * 0.39, bW * 0.39);
    }
  } else if (leftSpace >= 1.1) {
    planterSlots.push(-bW * 0.5 + 0.65);
    planterSlots.push(bW * 0.5 - 0.65);
  }

  const planterZ = frontFacadeZ + frontApron * 0.52;
  planterSlots.forEach((px, idx) => {
    const pw = Math.min(1.35, Math.max(0.85, frontApron * 0.72));
    const pd = Math.min(0.95, Math.max(0.68, frontApron * 0.55));
    // Raised planter curb ring
    addWallBox(pBanqTrim, px - pw * 0.5, px + pw * 0.5, banquetaH, banquetaH + 0.22, planterZ - pd * 0.5, planterZ - pd * 0.5 + 0.1, colStone, { uvScale: 0.7 });
    addWallBox(pBanqTrim, px - pw * 0.5, px + pw * 0.5, banquetaH, banquetaH + 0.22, planterZ + pd * 0.5 - 0.1, planterZ + pd * 0.5, colStone, { uvScale: 0.7 });
    addWallBox(pBanqTrim, px - pw * 0.5, px - pw * 0.5 + 0.1, banquetaH, banquetaH + 0.22, planterZ - pd * 0.5, planterZ + pd * 0.5, colStone, { uvScale: 0.7 });
    addWallBox(pBanqTrim, px + pw * 0.5 - 0.1, px + pw * 0.5, banquetaH, banquetaH + 0.22, planterZ - pd * 0.5, planterZ + pd * 0.5, colStone, { uvScale: 0.7 });
    // Soil bed
    addWallBox(pBanqWood, px - pw * 0.42, px + pw * 0.42, banquetaH, banquetaH + 0.14, planterZ - pd * 0.4, planterZ + pd * 0.4, colSoil, { uvScale: 0.9 });
    // Sculpted tree/shrub cluster
    const isTree = idx < 2 && frontApron >= 1.35 && leftSpace >= 1.6;
    const tH = isTree ? 3.2 + rng() * 0.8 : 1.05 + rng() * 0.3;
    pBanqFol.get(900).addTreeCluster(
      px,
      banquetaH + 0.12,
      planterZ,
      isTree ? 1 : 2,
      isTree ? 0.1 : 0.26,
      tH,
      colTrunk,
      shadeColor(colLeaf, 0.92 + rng() * 0.18),
      {
        seed: seed + idx * 97,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        planterRgba: colStone,
      }
    );
  });

  // ------------------------------------------------------------------
  // 2. primary_building_mass (ground front split around entrance_main)
  // ------------------------------------------------------------------
  const gMass = scene.createMeshGroup("primary_building_mass");
  const pMassWall = createPrimPool(gMass, matStucco, "mass_wall");
  const pMassTrim = createPrimPool(gMass, matCantera, "mass_trim");
  const pMassDark = createPrimPool(gMass, matConcrete, "mass_dark");

  // Rear solid mass behind the hollow vestibule depth
  const vestBackZ = frontFacadeZ - vestD;
  addWallBox(pMassWall, -bW * 0.5, bW * 0.5, banquetaH, groundH, rearFacadeZ, vestBackZ, colMain, { uvScale: 0.25 });

  // Ground-floor left & right front bays alongside the hollow vestibule
  addWallBox(pMassWall, -bW * 0.5, -portalW * 0.5, banquetaH, groundH, vestBackZ, frontFacadeZ, colMain, { uvScale: 0.25 });
  addWallBox(pMassWall, portalW * 0.5, bW * 0.5, banquetaH, groundH, vestBackZ, frontFacadeZ, colMain, { uvScale: 0.25 });

  // Ground-floor lintel / spandrel band directly above the doorway cutout
  addWallBox(pMassWall, -portalW * 0.5, portalW * 0.5, portalH, groundH, vestBackZ, frontFacadeZ, colMain, { uvScale: 0.25 });

  // Upper floor main volume (stepped subtly for Guadalajara modernist character)
  const stepBack = isCommercial ? 0.0 : 0.18;
  const upperOverhang = isCommercial ? 0.18 : 0.22;
  addWallBox(
    pMassWall,
    -bW * 0.5,
    bW * 0.5,
    groundH,
    bH,
    rearFacadeZ + stepBack * 0.4,
    frontFacadeZ + upperOverhang * 0.35,
    shadeColor(colMain, 1.03),
    { uvScale: 0.25 }
  );

  // Cantera stone dado / wainscot plinth along ground floor perimeter (split around portal!)
  const dadoH = 0.92;
  addWallBox(pMassTrim, -bW * 0.5 - 0.03, -portalW * 0.5, banquetaH, banquetaH + dadoH, frontFacadeZ - 0.08, frontFacadeZ + 0.06, colStone, { uvScale: 0.45 });
  addWallBox(pMassTrim, portalW * 0.5, bW * 0.5 + 0.03, banquetaH, banquetaH + dadoH, frontFacadeZ - 0.08, frontFacadeZ + 0.06, colStone, { uvScale: 0.45 });
  // Side & rear dado
  addWallBox(pMassTrim, -bW * 0.5 - 0.04, -bW * 0.5 + 0.06, banquetaH, banquetaH + dadoH, rearFacadeZ - 0.04, frontFacadeZ + 0.04, colStone, { uvScale: 0.45 });
  addWallBox(pMassTrim, bW * 0.5 - 0.06, bW * 0.5 + 0.04, banquetaH, banquetaH + dadoH, rearFacadeZ - 0.04, frontFacadeZ + 0.04, colStone, { uvScale: 0.45 });
  addWallBox(pMassTrim, -bW * 0.5 - 0.04, bW * 0.5 + 0.04, banquetaH, banquetaH + dadoH, rearFacadeZ - 0.04, rearFacadeZ + 0.08, colStone, { uvScale: 0.45 });

  // Vertical corner quoins / pilasters
  const quoinH = 0.42;
  for (const sx of [-1, 1]) {
    const qx = sx * (bW * 0.5 - 0.14);
    for (let y = banquetaH; y < bH - 0.2; y += quoinH * 1.15) {
      const qLen = Math.floor((y / quoinH) % 2) === 0 ? 0.42 : 0.3;
      addWallBox(pMassTrim, qx - qLen * 0.5, qx + qLen * 0.5, y, Math.min(bH, y + quoinH), frontFacadeZ - 0.1, frontFacadeZ + 0.11, colTrim, { uvScale: 0.6 });
    }
  }

  // Structural ground-to-upper belt course & accent band
  addWallBox(pMassTrim, -bW * 0.5 - 0.12, bW * 0.5 + 0.12, groundH - 0.18, groundH + 0.12, rearFacadeZ - 0.12, frontFacadeZ + 0.24, colTrim, { uvScale: 0.4 });
  addWallBox(pMassDark, -bW * 0.5 - 0.1, bW * 0.5 + 0.1, groundH - 0.24, groundH - 0.16, rearFacadeZ - 0.1, frontFacadeZ + 0.18, colAccent, { uvScale: 0.5 });

  // Stepped upper parapet crown transition band
  addWallBox(pMassTrim, -bW * 0.5 - 0.16, bW * 0.5 + 0.16, bH - 0.26, bH + 0.04, rearFacadeZ - 0.14, frontFacadeZ + 0.32, colTrim, { uvScale: 0.35 });
  addWallBox(pMassDark, -bW * 0.5 - 0.1, bW * 0.5 + 0.1, bH - 0.38, bH - 0.26, rearFacadeZ - 0.1, frontFacadeZ + 0.22, shadeColor(colUi, 0.85), { uvScale: 0.5 });

  // Architectural volume recess/feature fin on +Z facade (avoids doorway)
  if (bW >= 12.0) {
    for (const s of [-1, 1]) {
      const fx = s * (portalW * 0.5 + 0.28);
      addWallBox(pMassTrim, fx - 0.16, fx + 0.16, banquetaH, bH + 0.04, frontFacadeZ - 0.06, frontFacadeZ + 0.2, colTrim, { uvScale: 0.45 });
    }
  }

  // ------------------------------------------------------------------
  // 3. entrance_main (open walkable vestibule portal on +Z)
  // ------------------------------------------------------------------
  const gEnt = scene.createMeshGroup("entrance_main");
  const pEntTrim = createPrimPool(gEnt, matCantera, "ent_trim");
  const pEntWood = createPrimPool(gEnt, matWood, "ent_wood");
  const pEntIron = createPrimPool(gEnt, matIron, "ent_iron");
  const pEntGlass = createPrimPool(gEnt, matGlass, "ent_glass");
  const pEntGlow = createPrimPool(gEnt, matEmissive, "ent_glow");

  // Interior walkable vestibule floor (seated at banquetaH = 0.16m)
  addWallBox(pEntTrim, -portalW * 0.5, portalW * 0.5, 0.0, banquetaH, vestBackZ, frontFacadeZ + 0.08, shadeColor(colStone, 0.92), { uvScale: 0.5 });
  // Interior left & right side walls lining the hollow vestibule
  addWallBox(pEntTrim, -portalW * 0.5, -portalW * 0.5 + 0.18, banquetaH, portalH, vestBackZ, frontFacadeZ, shadeColor(colTrim, 0.95), { uvScale: 0.4 });
  addWallBox(pEntTrim, portalW * 0.5 - 0.18, portalW * 0.5, banquetaH, portalH, vestBackZ, frontFacadeZ, shadeColor(colTrim, 0.95), { uvScale: 0.4 });
  // Interior back wall with recessed double wood/glass lobby door panel
  addWallBox(pEntTrim, -portalW * 0.5, portalW * 0.5, banquetaH, portalH, vestBackZ, vestBackZ + 0.18, shadeColor(colTrim, 0.88), { uvScale: 0.4 });
  // Double leaf interior door at rear of vestibule
  const innerDoorW = portalW * 0.68;
  const innerDoorH = Math.min(2.6, portalH - 0.55);
  addWallBox(pEntWood, -innerDoorW * 0.5, innerDoorW * 0.5, banquetaH, banquetaH + innerDoorH, vestBackZ + 0.18, vestBackZ + 0.28, colWood, { uvScale: 0.6 });
  addWallBox(pEntGlass, -innerDoorW * 0.42, -0.05, banquetaH + 0.95, banquetaH + innerDoorH - 0.22, vestBackZ + 0.28, vestBackZ + 0.31, colGlass, { uvScale: 0.5 });
  addWallBox(pEntGlass, 0.05, innerDoorW * 0.42, banquetaH + 0.95, banquetaH + innerDoorH - 0.22, vestBackZ + 0.28, vestBackZ + 0.31, colGlass, { uvScale: 0.5 });
  // Interior ceiling soffit
  addWallBox(pEntTrim, -portalW * 0.5, portalW * 0.5, portalH - 0.14, portalH, vestBackZ, frontFacadeZ, shadeColor(colTrim, 0.9), { uvScale: 0.4 });

  // Sculpted exterior portal jambs & architrave
  const jambW = 0.28;
  addWallBox(pEntTrim, -portalW * 0.5 - jambW, -portalW * 0.5, banquetaH, portalH + 0.22, frontFacadeZ - 0.12, frontFacadeZ + 0.28, colTrim, { uvScale: 0.5 });
  addWallBox(pEntTrim, portalW * 0.5, portalW * 0.5 + jambW, banquetaH, portalH + 0.22, frontFacadeZ - 0.12, frontFacadeZ + 0.28, colTrim, { uvScale: 0.5 });
  addWallBox(pEntTrim, -portalW * 0.5 - jambW - 0.08, portalW * 0.5 + jambW + 0.08, portalH, portalH + 0.26, frontFacadeZ - 0.12, frontFacadeZ + 0.3, colTrim, { uvScale: 0.5 });

  // Projecting canopy / marquee over +Z entrance
  const canD = Math.min(1.35, Math.max(0.85, frontApron * 0.65));
  const canW = portalW + 1.15;
  addWallBox(pEntIron, -canW * 0.5, canW * 0.5, portalH + 0.14, portalH + 0.28, frontFacadeZ, frontFacadeZ + canD, colIron, { uvScale: 0.6 });
  addWallBox(pEntTrim, -canW * 0.5 + 0.06, canW * 0.5 - 0.06, portalH + 0.28, portalH + 0.36, frontFacadeZ, frontFacadeZ + canD - 0.04, colAccent, { uvScale: 0.5 });
  // Canopy diagonal tie rods
  for (const s of [-1, 1]) {
    const rx = s * (canW * 0.42);
    pEntIron.get(64).addTube(
      [
        [rx, portalH + 0.92, frontFacadeZ + 0.04],
        [rx, portalH + 0.28, frontFacadeZ + canD * 0.78],
      ],
      0.03,
      8,
      colIron
    );
  }

  // Warm-amber sconces flanking portal + recessed vestibule ceiling strip glow
  for (const s of [-1, 1]) {
    const sx = s * (portalW * 0.5 + jambW * 0.55);
    const sy = Math.min(2.45, portalH - 0.75);
    const sz = frontFacadeZ + 0.31;
    pEntIron.get(24).addBox(sx, sy, sz - 0.04, 0.16, 0.32, 0.1, colIron, { uvScale: 1.0 });
    pEntGlow.get(24).addBox(sx, sy, sz + 0.02, 0.1, 0.22, 0.06, colAmber, { uvScale: 1.0 });
  }
  pEntGlow.get(24).addBox(0, portalH - 0.155, frontFacadeZ - vestD * 0.45, Math.min(1.6, portalW * 0.55), 0.04, 0.22, colAmber, { uvScale: 1.0 });

  // Address plaque above portal
  addWallBox(pEntIron, -0.42, 0.42, portalH + 0.44, portalH + 0.76, frontFacadeZ + 0.02, frontFacadeZ + 0.08, colDark, { uvScale: 1.0 });
  addWallBox(pEntGlow, -0.34, 0.34, portalH + 0.5, portalH + 0.7, frontFacadeZ + 0.08, frontFacadeZ + 0.1, colUi, { uvScale: 1.0 });

  // ------------------------------------------------------------------
  // 4. street_facade_windows (split around doorway on ground floor!)
  // ------------------------------------------------------------------
  const gWin = scene.createMeshGroup("street_facade_windows");
  const pWinFrame = createPrimPool(gWin, matCantera, "win_frame");
  const pWinGlass = createPrimPool(gWin, matGlass, "win_glass");
  const pWinIron = createPrimPool(gWin, matIron, "win_iron");
  const pWinAccent = createPrimPool(gWin, matWood, "win_accent");

  const winColors = {
    frame: colTrim,
    trim: shadeColor(colStone, 1.02),
    glass: colGlass,
    mullion: colDark,
    iron: colIron,
  };

  // Ground-floor bays on +Z (left and right of entrance_main)
  const wingW = (bW - portalW) * 0.5 - 0.65;
  const gfWinY = banquetaH + groundH * 0.52;
  const gfWinH = isCommercial ? Math.min(2.45, groundH - 1.1) : Math.min(1.85, groundH - 1.5);
  if (wingW >= 1.25) {
    const baysPerSide = Math.max(1, Math.min(5, Math.floor(wingW / (isCommercial ? 3.2 : 2.8))));
    const bayStep = wingW / baysPerSide;
    for (const side of [-1, 1]) {
      const startX = side < 0 ? -bW * 0.5 + 0.45 : portalW * 0.5 + 0.35;
      for (let bi = 0; bi < baysPerSide; bi++) {
        const bx = startX + bayStep * (bi + 0.5);
        const bw = Math.min(isCommercial ? 2.4 : 1.75, bayStep * 0.72);
        addFramedWindow(
          pWinFrame,
          pWinGlass,
          pWinIron,
          bx,
          gfWinY,
          frontFacadeZ,
          1,
          bw,
          gfWinH,
          isCommercial ? 3 : 2,
          2,
          winColors,
          { balcony: false, depth: 0.2 }
        );
        // Commercial storefront fabric/metal awning
        if (isCommercial) {
          addWallBox(
            pWinAccent,
            bx - bw * 0.56,
            bx + bw * 0.56,
            gfWinY + gfWinH * 0.5 + 0.14,
            gfWinY + gfWinH * 0.5 + 0.34,
            frontFacadeZ,
            frontFacadeZ + 0.72,
            colAccent,
            { uvScale: 0.6 }
          );
        } else {
          // Subtle herreria security grille on ground-floor residential windows
          const gw = bw - 0.18;
          const barCount = Math.max(4, Math.floor(gw / 0.18));
          for (let k = 0; k <= barCount; k++) {
            const gx = bx - gw * 0.5 + (gw * k) / barCount;
            pWinIron.get(24).addBox(gx, gfWinY, frontFacadeZ + 0.08, 0.022, gfWinH - 0.16, 0.022, colIron, { uvScale: 1.0 });
          }
          pWinIron.get(24).addBox(bx, gfWinY + gfWinH * 0.2, frontFacadeZ + 0.08, gw, 0.024, 0.024, colIron, { uvScale: 1.0 });
          pWinIron.get(24).addBox(bx, gfWinY - gfWinH * 0.2, frontFacadeZ + 0.08, gw, 0.024, 0.024, colIron, { uvScale: 1.0 });
        }
      }
    }
  }

  // Upper floor bays across full +Z facade with wrought-iron balconies (herreria)
  const upperFrontZ = frontFacadeZ + upperOverhang * 0.35;
  const upperBays = Math.max(2, Math.min(9, Math.floor((bW - 1.2) / (isCommercial ? 3.4 : 2.9))));
  const upperStep = (bW - 1.4) / upperBays;
  const ufWinY = groundH + upperH * 0.48;
  const ufWinH = Math.min(2.05, upperH - 0.95);
  for (let ui = 0; ui < upperBays; ui++) {
    const ux = -bW * 0.5 + 0.7 + upperStep * (ui + 0.5);
    const uw = Math.min(2.05, upperStep * 0.66);
    const hasBalcony = isCommercial ? ui % 2 === 1 || upperBays <= 3 : true;
    addFramedWindow(
      pWinFrame,
      pWinGlass,
      pWinIron,
      ux,
      ufWinY,
      upperFrontZ,
      1,
      uw,
      ufWinH,
      2,
      2,
      winColors,
      { balcony: hasBalcony, balD: 0.64, depth: 0.2 }
    );
  }

  // Side (+X, -X) fenestration
  const sideBays = Math.max(1, Math.min(5, Math.floor((bD - 2.6) / 3.8)));
  if (sideBays >= 1) {
    const sideStep = (bD - 2.4) / sideBays;
    for (const s of [-1, 1]) {
      const sx = s * (bW * 0.5);
      for (let bi = 0; bi < sideBays; bi++) {
        const bz = rearFacadeZ + 1.2 + sideStep * (bi + 0.5);
        // Upper side windows (all bays)
        addSideWindow(pWinFrame, pWinGlass, sx, s, ufWinY, bz, Math.min(1.5, sideStep * 0.55), Math.min(1.5, ufWinH * 0.8), 2, 2, winColors);
        // Ground side windows (skip near front vestibule edge)
        if (bz < vestBackZ - 0.4 || s !== 0) {
          addSideWindow(pWinFrame, pWinGlass, sx, s, gfWinY, bz, Math.min(1.4, sideStep * 0.5), Math.min(1.45, gfWinH * 0.82), 2, 2, winColors);
        }
      }
    }
  }

  // Rear (-Z) fenestration
  const rearBays = Math.max(1, Math.min(6, Math.floor((bW - 2.2) / 3.8)));
  const rearStep = (bW - 2.0) / rearBays;
  for (let ri = 0; ri < rearBays; ri++) {
    const rx = -bW * 0.5 + 1.0 + rearStep * (ri + 0.5);
    addFramedWindow(
      pWinFrame,
      pWinGlass,
      pWinIron,
      rx,
      ufWinY,
      rearFacadeZ + stepBack * 0.4,
      -1,
      Math.min(1.55, rearStep * 0.56),
      Math.min(1.5, ufWinH * 0.8),
      2,
      2,
      winColors,
      { balcony: false, depth: 0.16 }
    );
  }

  // ------------------------------------------------------------------
  // 5. azotea_roof_parapet (waterproof slab, parapet, bulkhead, tinaco, solar, HVAC)
  // ------------------------------------------------------------------
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const pRoofSlab = createPrimPool(gRoof, matTerracotta, "roof_slab");
  const pRoofWall = createPrimPool(gRoof, matStucco, "roof_wall");
  const pRoofTrim = createPrimPool(gRoof, matCantera, "roof_trim");
  const pRoofMetal = createPrimPool(gRoof, matMetal, "roof_metal");
  const pRoofIron = createPrimPool(gRoof, matIron, "roof_iron");
  const pRoofWood = createPrimPool(gRoof, matWood, "roof_wood");

  const parH = isCommercial ? 1.15 : 0.98;
  const parT = 0.28;
  const rz0 = rearFacadeZ + stepBack * 0.4;
  const rz1 = frontFacadeZ + upperOverhang * 0.35;

  // Waterproof terracotta or elastomeric azotea slab
  addWallBox(pRoofSlab, -bW * 0.5 + 0.1, bW * 0.5 - 0.1, bH - 0.08, bH + 0.12, rz0 + 0.1, rz1 - 0.1, colTerracotta, { uvScale: 0.35 });

  // Stepped perimeter parapet walls + overhanging coping cap
  const addParapet = (x0, x1, z0, z1, h = parH) => {
    addWallBox(pRoofWall, x0, x1, bH, bH + h, z0, z1, colMain, { uvScale: 0.3 });
    addWallBox(pRoofTrim, x0 - 0.06, x1 + 0.06, bH + h, bH + h + 0.1, z0 - 0.06, z1 + 0.06, colTrim, { uvScale: 0.45 });
  };
  addParapet(-bW * 0.5, bW * 0.5, rz1 - parT, rz1, parH + 0.12);
  addParapet(-bW * 0.5, bW * 0.5, rz0, rz0 + parT, parH);
  addParapet(-bW * 0.5, -bW * 0.5 + parT, rz0 + parT, rz1 - parT, parH);
  addParapet(bW * 0.5 - parT, bW * 0.5, rz0 + parT, rz1 - parT, parH);

  // Decorative raised central pediment / parapet step on +Z
  const pedW = Math.min(bW * 0.42, 6.2);
  addParapet(-pedW * 0.5, pedW * 0.5, rz1 - parT - 0.04, rz1 + 0.06, parH + 0.55);

  // Stair bulkhead (cubo de escalera) toward rear-left
  const bhW = Math.min(3.4, Math.max(2.2, bW * 0.24));
  const bhD = Math.min(3.8, Math.max(2.2, bD * 0.24));
  const bhH = 2.15;
  const bhX = -bW * 0.5 + parT + bhW * 0.5 + 0.6;
  const bhZ = rz0 + parT + bhD * 0.5 + 0.6;
  addWallBox(pRoofWall, bhX - bhW * 0.5, bhX + bhW * 0.5, bH + 0.1, bH + 0.1 + bhH, bhZ - bhD * 0.5, bhZ + bhD * 0.5, shadeColor(colMain, 0.96), { uvScale: 0.35 });
  addWallBox(pRoofTrim, bhX - bhW * 0.5 - 0.1, bhX + bhW * 0.5 + 0.1, bH + 0.1 + bhH, bH + 0.24 + bhH, bhZ - bhD * 0.5 - 0.1, bhZ + bhD * 0.5 + 0.1, colTrim, { uvScale: 0.45 });
  // Bulkhead access door facing +Z
  addWallBox(pRoofIron, bhX - 0.48, bhX + 0.48, bH + 0.1, bH + 1.98, bhZ + bhD * 0.5, bhZ + bhD * 0.5 + 0.08, colDark, { uvScale: 0.8 });

  // Lathed tinaco water tank on raised steel stand
  const tinX = Math.min(bW * 0.5 - 1.6, Math.max(bhX + bhW * 0.5 + 1.4, bW * 0.16));
  const tinZ = rz0 + parT + 1.7;
  const standH = 0.85;
  const standR = 0.58;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addWallBox(
        pRoofIron,
        tinX + sx * standR - 0.045,
        tinX + sx * standR + 0.045,
        bH + 0.1,
        bH + 0.1 + standH,
        tinZ + sz * standR - 0.045,
        tinZ + sz * standR + 0.045,
        colIron
      );
    }
  }
  addWallBox(pRoofIron, tinX - standR - 0.06, tinX + standR + 0.06, bH + standH + 0.04, bH + standH + 0.12, tinZ - standR - 0.06, tinZ + standR + 0.06, colIron);
  const tinProfile = [
    [0.0, 0.0],
    [0.54, 0.0],
    [0.57, 0.08],
    [0.57, 0.82],
    [0.52, 0.96],
    [0.24, 1.06],
    [0.24, 1.18],
    [0.0, 1.19],
  ];
  pRoofIron.get(320).addLathe(tinX, bH + standH + 0.12, tinZ, tinProfile, 16, colTinaco);

  // Solar water heater panels (warm-bronze/obsidian frame, zero cool-blue!)
  const solX = Math.max(-bW * 0.5 + 1.4, Math.min(bW * 0.5 - 2.2, tinX - 2.0));
  const solZ = Math.min(rz1 - 1.8, bhZ + 0.5);
  const solCount = bW >= 18 ? 2 : 1;
  for (let si = 0; si < solCount; si++) {
    const px = solX + si * 1.45;
    if (px + 0.6 > bW * 0.5 - parT - 0.2 || px - 0.6 < -bW * 0.5 + parT + 0.2) continue;
    // Frame legs
    addWallBox(pRoofIron, px - 0.5, px - 0.44, bH + 0.1, bH + 0.52, solZ - 0.65, solZ - 0.59, colIron);
    addWallBox(pRoofIron, px + 0.44, px + 0.5, bH + 0.1, bH + 0.52, solZ - 0.65, solZ - 0.59, colIron);
    addWallBox(pRoofIron, px - 0.5, px - 0.44, bH + 0.1, bH + 0.26, solZ + 0.55, solZ + 0.61, colIron);
    addWallBox(pRoofIron, px + 0.44, px + 0.5, bH + 0.1, bH + 0.26, solZ + 0.55, solZ + 0.61, colIron);
    // Warm-bronze collector panel + cylindrical manifold tank
    addWallBox(pRoofMetal, px - 0.56, px + 0.56, bH + 0.34, bH + 0.42, solZ - 0.68, solZ + 0.66, colSolar, { uvScale: 0.9 });
    // horizontal manifold tube below
    pRoofMetal.get(160).addTube(
      [
        [px - 0.56, bH + 0.68, solZ - 0.64],
        [px + 0.56, bH + 0.68, solZ - 0.64],
      ],
      0.19,
      12,
      shadeColor(colMetal, 1.08)
    );
  }

  // Screened HVAC unit
  const hvacX = bW * 0.5 - parT - 1.25;
  const hvacZ = Math.min(rz1 - 1.45, Math.max(rz0 + 2.8, 0.2));
  if (bW >= 7.0) {
    addWallBox(pRoofMetal, hvacX - 0.62, hvacX + 0.62, bH + 0.1, bH + 0.92, hvacZ - 0.46, hvacZ + 0.46, colHvac, { uvScale: 0.8 });
    pRoofIron.get(120).addCylinder(hvacX, bH + 0.92, hvacZ, 0.34, 0.34, 0.08, 14, colIron);
    // Louver screen slats
    for (let li = 0; li < 4; li++) {
      const ly = bH + 0.26 + li * 0.16;
      addWallBox(pRoofIron, hvacX - 0.54, hvacX + 0.54, ly, ly + 0.04, hvacZ + 0.46, hvacZ + 0.5, colDark);
    }
  }

  // Rooftop timber pergola slats over front-right terrace (adds skyline richness)
  if (bW >= 10.0 && bD >= 8.0) {
    const pgW = Math.min(4.2, bW * 0.28);
    const pgD = Math.min(2.6, bD * 0.22);
    const pgX = bW * 0.5 - parT - pgW * 0.5 - 0.8;
    const pgZ = rz1 - parT - pgD * 0.5 - 0.7;
    const pgTop = bH + 2.15;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addWallBox(pRoofWood, pgX + sx * (pgW * 0.46) - 0.07, pgX + sx * (pgW * 0.46) + 0.07, bH + 0.1, pgTop, pgZ + sz * (pgD * 0.46) - 0.07, pgZ + sz * (pgD * 0.46) + 0.07, colWood);
      }
    }
    const slatCount = Math.max(5, Math.floor(pgW / 0.36));
    for (let si = 0; si <= slatCount; si++) {
      const sxPos = pgX - pgW * 0.48 + (pgW * 0.96 * si) / slatCount;
      addWallBox(pRoofWood, sxPos - 0.04, sxPos + 0.04, pgTop, pgTop + 0.12, pgZ - pgD * 0.5, pgZ + pgD * 0.5, shadeColor(colWood, 1.08));
    }
  }

  // Decorative rooftop terracotta tile coping accents & parapet pilasters along +Z
  const roofPilCount = Math.max(4, Math.floor(bW / 2.6));
  for (let pi = 0; pi <= roofPilCount; pi++) {
    const px = -bW * 0.5 + 0.16 + ((bW - 0.32) * pi) / roofPilCount;
    addWallBox(pRoofTrim, px - 0.14, px + 0.14, bH, bH + parH + 0.22, rz1 - parT - 0.04, rz1 + 0.08, colTrim, { uvScale: 0.5 });
    addWallBox(pRoofTrim, px - 0.18, px + 0.18, bH + parH + 0.22, bH + parH + 0.32, rz1 - parT - 0.08, rz1 + 0.12, shadeColor(colStone, 1.04), { uvScale: 0.5 });
  }
  // Rear & side parapet pilasters
  const sidePilCount = Math.max(3, Math.floor(bD / 3.2));
  for (const s of [-1, 1]) {
    const px0 = s < 0 ? -bW * 0.5 - 0.04 : bW * 0.5 - parT - 0.04;
    for (let si = 1; si < sidePilCount; si++) {
      const pz = rz0 + ((rz1 - rz0) * si) / sidePilCount;
      addWallBox(pRoofTrim, px0, px0 + parT + 0.08, bH, bH + parH + 0.16, pz - 0.13, pz + 0.13, colTrim, { uvScale: 0.5 });
    }
  }
  // Pedestal street lamp accent on the banqueta (always clear of entrance_main)
  const lampX = -Math.min(bW * 0.5 + sideApron - 0.55, Math.max(portalW * 0.5 + 0.85, bW * 0.32));
  const lampZ = swZ1 - 0.42;
  if (Math.abs(lampX) > portalW * 0.5 + 0.65) {
    pBanqIron.get(160).addCylinder(lampX, banquetaH, lampZ, 0.14, 0.1, 0.42, 12, colIron);
    pBanqIron.get(160).addCylinder(lampX, banquetaH + 0.42, lampZ, 0.065, 0.048, 2.75, 12, colIron);
    pBanqIron.get(160).addCylinder(lampX, banquetaH + 3.17, lampZ, 0.12, 0.18, 0.22, 10, colIron);
    pBanqGlow.get(120).addSphere(lampX, banquetaH + 3.42, lampZ, 0.16, 0.2, 0.16, 8, 12, colAmber);
    pBanqIron.get(120).addCylinder(lampX, banquetaH + 3.6, lampZ, 0.18, 0.04, 0.14, 10, colIron);
  }
  // Rooftop safety railing along front terrace behind parapet
  const railZ = rz1 - parT - 0.14;
  addWallBox(pRoofIron, -bW * 0.5 + 0.35, bW * 0.5 - 0.35, bH + parH + 0.18, bH + parH + 0.22, railZ, railZ + 0.04, colIron);
  const railPosts = Math.max(6, Math.floor(bW / 0.8));
  for (let ri = 0; ri <= railPosts; ri++) {
    const rx = -bW * 0.5 + 0.35 + ((bW - 0.7) * ri) / railPosts;
    addWallBox(pRoofIron, rx - 0.02, rx + 0.02, bH + 0.1, bH + parH + 0.22, railZ, railZ + 0.04, colIron);
  }
  // Ground-floor horizontal rustication grooves along left & right front bays
  for (let gy = banquetaH + dadoH + 0.28; gy < groundH - 0.32; gy += 0.42) {
    if (-portalW * 0.5 - 0.18 > -bW * 0.5 + 0.1) {
      addWallBox(pMassTrim, -bW * 0.5 + 0.04, -portalW * 0.5 - 0.16, gy, gy + 0.045, frontFacadeZ - 0.02, frontFacadeZ + 0.045, shadeColor(colTrim, 0.94));
      addWallBox(pMassTrim, portalW * 0.5 + 0.16, bW * 0.5 - 0.04, gy, gy + 0.045, frontFacadeZ - 0.02, frontFacadeZ + 0.045, shadeColor(colTrim, 0.94));
    }
  }
  // Additional wrought-iron rooftop perimeter tie-down & vent pipe clusters
  const ventX = bhX + bhW * 0.5 + 0.55;
  const ventZ = bhZ - 0.25;
  if (ventX < bW * 0.5 - parT - 0.5) {
    pRoofMetal.get(160).addCylinder(ventX, bH + 0.1, ventZ, 0.11, 0.11, 1.35, 14, colMetal);
    pRoofMetal.get(120).addCylinder(ventX, bH + 1.45, ventZ, 0.18, 0.05, 0.18, 14, shadeColor(colMetal, 0.9));
  }
  const dishX = Math.max(-bW * 0.5 + parT + 1.2, bhX);
  const dishZ = Math.min(rz1 - 1.2, bhZ + bhD * 0.5 + 1.15);
  if (dishZ < rz1 - parT - 0.8) {
    pRoofIron.get(120).addCylinder(dishX, bH + 0.1, dishZ, 0.08, 0.06, 0.95, 12, colIron);
    pRoofMetal.get(200).addSphere(dishX, bH + 1.08, dishZ, 0.42, 0.12, 0.42, 8, 14, shadeColor(colMetal, 1.12));
  }
  // Ensure side apron drainage grates near curb
  for (const s of [-1, 1]) {
    const dx = s * Math.min(bW * 0.5 - 0.4, portalW * 0.5 + 1.6);
    for (let gi = 0; gi < 5; gi++) {
      addWallBox(pBanqIron, dx - 0.22 + gi * 0.095, dx - 0.16 + gi * 0.095, banquetaH - 0.01, banquetaH + 0.012, curbZ0 - 0.24, curbZ0 - 0.04, colIron);
    }
  }
  // Second sculpted sidewalk planter shrub cluster for narrow facades
  if (planterSlots.length <= 2) {
    for (const s of [-1, 1]) {
      const fx = s * (bW * 0.5 - 0.55);
      const fz = frontFacadeZ + 0.34;
      pBanqFol.get(600).addTreeCluster(fx, banquetaH, fz, 1, 0.08, 0.85 + rng() * 0.25, colTrunk, shadeColor(colLeaf, 1.06), {
        seed: seed + (s < 0 ? 501 : 709),
        trunkSegs: 6,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        planterRgba: colStone,
      });
    }
  }

  // ------------------------------------------------------------------
  // Scene Hierarchy
  // ------------------------------------------------------------------
  const nBanq = scene.addNode({ name: "banqueta_016m_curb", mesh: gBanq.index });
  const nMass = scene.addNode({ name: "primary_building_mass", mesh: gMass.index });
  const nWin = scene.addNode({ name: "street_facade_windows", mesh: gWin.index });
  const nEnt = scene.addNode({ name: "entrance_main", mesh: gEnt.index });
  const nRoof = scene.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index });

  const rootName = `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: [nBanq, nMass, nWin, nEnt, nRoof],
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
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: cUiHex,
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

main();
