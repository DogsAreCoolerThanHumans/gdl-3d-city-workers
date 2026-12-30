#!/usr/bin/env node
/**
 * Procedural glTF 2.0 (.glb) Generator — B0385 (Av. Rafael Sanzio)
 * Style: Residencial Tapatia Modernista | Floors: 2
 * Footprint: 7m x 11.5m x 7.6m
 * License: MIT | Author: agyr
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
const SHARD_ID = "B0385";

function loadEntry() {
  const queuePath = path.resolve(__dirname, "../../WORK_QUEUE.json");
  const queue = JSON.parse(fs.readFileSync(queuePath, "utf8"));
  const found = (queue.shards || []).find((s) => s.id === SHARD_ID);
  if (!found) throw new Error("Shard not found in WORK_QUEUE.json: " + SHARD_ID);
  return found;
}

function hashStr(str) {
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

function sanitizeWarmHex(hex, fallback = "#C88A5A") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    return fallback;
  }
  return "#" + clean.toUpperCase();
}

function createPrimPool(grp, matIdx, baseName, maxVerts = 46000) {
  let idx = 0;
  let cur = grp.addPrimitive(matIdx, baseName + "_p0");
  return {
    get(needVerts = 64) {
      if (cur.vertexCount > 0 && cur.vertexCount + needVerts > maxVerts) {
        idx++;
        cur = grp.addPrimitive(matIdx, baseName + "_p" + idx);
      }
      return cur;
    },
    current() {
      return cur;
    },
  };
}

function addSegmentedBox(mb, cx, cy, cz, sx, sy, sz, rgba, segX = 1, segY = 1, opts = {}) {
  const hx = sx / segX;
  const hy = sy / segY;
  for (let ix = 0; ix < segX; ix++) {
    for (let iy = 0; iy < segY; iy++) {
      const px = cx - sx * 0.5 + (ix + 0.5) * hx;
      const py = cy - sy * 0.5 + (iy + 0.5) * hy;
      const shade = 0.96 + 0.08 * (((ix + iy) % 2 === 0) ? 0.4 : 0.0);
      mb.addBox(px, py, cz, hx, hy, sz, shadeColor(rgba, shade), opts);
    }
  }
}

function addSplitWallZ(mb, halfW, wallZ, wallThick, y0, y1, openX0, openX1, openTopY, rgba, opts = {}) {
  const wallH = y1 - y0;
  if (wallH <= 0.01) return;
  const leftW = openX0 - (-halfW);
  const rightW = halfW - openX1;
  if (openTopY <= y0 + 0.01) {
    mb.addBox(0, y0 + wallH * 0.5, wallZ, halfW * 2, wallH, wallThick, rgba, opts);
    return;
  }
  const lowH = Math.min(openTopY, y1) - y0;
  if (lowH > 0.01) {
    if (leftW > 0.02) {
      mb.addBox(-halfW + leftW * 0.5, y0 + lowH * 0.5, wallZ, leftW, lowH, wallThick, rgba, opts);
    }
    if (rightW > 0.02) {
      mb.addBox(openX1 + rightW * 0.5, y0 + lowH * 0.5, wallZ, rightW, lowH, wallThick, rgba, opts);
    }
  }
  const upH = y1 - Math.max(openTopY, y0);
  if (upH > 0.02) {
    mb.addBox(0, Math.max(openTopY, y0) + upH * 0.5, wallZ, halfW * 2, upH, wallThick, rgba, opts);
  }
}

function buildWindowUnit(pools, opts) {
  const {
    cx, cy, cz, w, h, side,
    frameC, sillC, glassC, glowC, ironC, woodC,
    lit, hasBalcony, balconyDepth, hasLouvers, isCommercialGround,
    aoOpts,
  } = opts;

  const fr = pools.trim.get(160);
  const gl = pools.glass.get(64);
  const em = lit ? pools.emissive.get(32) : null;
  const ir = pools.iron.get(220);
  const wd = pools.wood.get(120);

  const isX = side === "+X" || side === "-X";
  const sign = (side === "+Z" || side === "+X") ? 1 : -1;
  const frameT = isCommercialGround ? 0.14 : 0.11;
  const frameD = 0.18;
  const sillH = 0.10;
  const sillD = 0.28;
  const glassRecess = -0.02 * sign;

  if (!isX) {
    // Glass pane (slightly recessed behind frame)
    gl.addBox(cx, cy, cz + glassRecess, w - frameT * 1.4, h - frameT * 1.4, 0.05, glassC, aoOpts);
    if (em) {
      em.addBox(cx, cy, cz + glassRecess + 0.015 * sign, w - frameT * 2.1, h - frameT * 2.2, 0.03, glowC, aoOpts);
    }
    // Outer frame (left, right, top, bottom)
    fr.addBox(cx - w * 0.5 + frameT * 0.5, cy, cz + 0.04 * sign, frameT, h, frameD, frameC, aoOpts);
    fr.addBox(cx + w * 0.5 - frameT * 0.5, cy, cz + 0.04 * sign, frameT, h, frameD, frameC, aoOpts);
    fr.addBox(cx, cy + h * 0.5 - frameT * 0.5, cz + 0.05 * sign, w + 0.10, frameT * 1.15, frameD + 0.04, sillC, aoOpts);
    fr.addBox(cx, cy - h * 0.5 + frameT * 0.5, cz + 0.04 * sign, w, frameT, frameD, frameC, aoOpts);
    // Projecting sill with drip edge
    fr.addBox(cx, cy - h * 0.5 - sillH * 0.5, cz + (sillD * 0.35) * sign, w + 0.20, sillH, sillD, sillC, aoOpts);
    // Lintel cap molding
    fr.addBox(cx, cy + h * 0.5 + 0.07, cz + 0.09 * sign, w + 0.22, 0.10, 0.26, sillC, aoOpts);

    // Mullions / transoms
    const mullionCount = w >= 2.0 ? 2 : 1;
    for (let m = 1; m <= mullionCount; m++) {
      const mx = cx - w * 0.5 + (w * m) / (mullionCount + 1);
      ir.addBox(mx, cy, cz + 0.03 * sign, 0.045, h - frameT * 1.6, 0.06, ironC, aoOpts);
    }
    const transomY = cy + h * 0.16;
    ir.addBox(cx, transomY, cz + 0.03 * sign, w - frameT * 1.6, 0.045, 0.06, ironC, aoOpts);

    // Authentic Guadalajara wrought-iron window grille (proteccion) on ground floor or non-balcony front windows
    if (!hasBalcony && !isCommercialGround && side === "+Z") {
      const gBars = Math.max(4, Math.floor(w / 0.24));
      for (let gb = 0; gb <= gBars; gb++) {
        const gx = cx - (w * 0.44) + (w * 0.88 * gb) / gBars;
        ir.addBox(gx, cy, cz + 0.13 * sign, 0.024, h - frameT * 1.4, 0.024, ironC, aoOpts);
      }
      for (const ry of [-0.34, 0.0, 0.34]) {
        ir.addBox(cx, cy + h * ry, cz + 0.14 * sign, w - frameT * 1.1, 0.028, 0.032, shadeColor(ironC, 1.1), aoOpts);
      }
    }

    // Optional warm wood/bronze louvered sunshades on upper sides
    if (hasLouvers) {
      const slatN = 5;
      const slatH = 0.05;
      const sy0 = cy + h * 0.18;
      const sy1 = cy + h * 0.44;
      for (let s = 0; s < slatN; s++) {
        const sy = sy0 + ((sy1 - sy0) * s) / (slatN - 1);
        wd.addBox(cx, sy, cz + 0.12 * sign, w - frameT * 1.2, slatH, 0.09, shadeColor(woodC, 0.92 + (s % 2) * 0.08), aoOpts);
      }
    }

    // Balcony slab & herreria railing
    if (hasBalcony && balconyDepth > 0.15) {
      const bY = cy - h * 0.5 - 0.06;
      const bz = cz + (balconyDepth * 0.5) * sign;
      const bW = w + 0.34;
      const sl = pools.trim.get(48);
      sl.addBox(cx, bY, bz, bW, 0.14, balconyDepth, sillC, aoOpts);
      // Corbels beneath slab
      const corbN = bW > 2.2 ? 3 : 2;
      for (let c = 0; c < corbN; c++) {
        const bx = cx - bW * 0.36 + (bW * 0.72 * c) / Math.max(1, corbN - 1);
        sl.addBox(bx, bY - 0.16, cz + (balconyDepth * 0.32) * sign, 0.14, 0.22, balconyDepth * 0.56, shadeColor(sillC, 0.9), aoOpts);
      }
      const railH = 0.96;
      const frontZ = cz + (balconyDepth - 0.04) * sign;
      ir.addBox(cx, bY + 0.07 + railH, frontZ, bW - 0.06, 0.05, 0.055, ironC, aoOpts);
      ir.addBox(cx, bY + 0.16, frontZ, bW - 0.06, 0.04, 0.045, ironC, aoOpts);
      // Side rails
      ir.addBox(cx - bW * 0.5 + 0.04, bY + 0.07 + railH, bz, 0.05, 0.05, balconyDepth, ironC, aoOpts);
      ir.addBox(cx + bW * 0.5 - 0.04, bY + 0.07 + railH, bz, 0.05, 0.05, balconyDepth, ironC, aoOpts);
      // Vertical pickets
      const picketN = Math.max(5, Math.floor(bW / 0.18));
      for (let p = 0; p <= picketN; p++) {
        const px = cx - (bW * 0.5 - 0.05) + ((bW - 0.10) * p) / picketN;
        ir.addBox(px, bY + 0.07 + railH * 0.5, frontZ, 0.028, railH, 0.028, ironC, aoOpts);
      }
      // Mid horizontal accent bar
      ir.addBox(cx, bY + 0.07 + railH * 0.62, frontZ, bW - 0.08, 0.026, 0.036, shadeColor(ironC, 1.15), aoOpts);
    }

    // Commercial ground awning
    if (isCommercialGround) {
      const awZ = cz + 0.52 * sign;
      const awY = cy + h * 0.5 + 0.22;
      wd.addBox(cx, awY, awZ, w + 0.42, 0.08, 1.05, woodC, aoOpts);
      ir.addBox(cx, awY - 0.05, cz + 0.98 * sign, w + 0.42, 0.06, 0.06, ironC, aoOpts);
      ir.addBox(cx - w * 0.42, awY - 0.28, cz + 0.48 * sign, 0.04, 0.48, 0.04, ironC, aoOpts);
      ir.addBox(cx + w * 0.42, awY - 0.28, cz + 0.48 * sign, 0.04, 0.48, 0.04, ironC, aoOpts);
    }
  } else {
    // Side walls (+X / -X)
    gl.addBox(cx + glassRecess, cy, cz, 0.05, h - frameT * 1.4, w - frameT * 1.4, glassC, aoOpts);
    if (em) {
      em.addBox(cx + glassRecess + 0.015 * sign, cy, cz, 0.03, h - frameT * 2.2, w - frameT * 2.1, glowC, aoOpts);
    }
    fr.addBox(cx + 0.04 * sign, cy, cz - w * 0.5 + frameT * 0.5, frameD, h, frameT, frameC, aoOpts);
    fr.addBox(cx + 0.04 * sign, cy, cz + w * 0.5 - frameT * 0.5, frameD, h, frameT, frameC, aoOpts);
    fr.addBox(cx + 0.05 * sign, cy + h * 0.5 - frameT * 0.5, cz, frameD + 0.04, frameT * 1.15, w + 0.10, sillC, aoOpts);
    fr.addBox(cx + 0.04 * sign, cy - h * 0.5 + frameT * 0.5, cz, frameD, frameT, w, frameC, aoOpts);
    fr.addBox(cx + (sillD * 0.35) * sign, cy - h * 0.5 - sillH * 0.5, cz, sillD, sillH, w + 0.18, sillC, aoOpts);
    ir.addBox(cx + 0.03 * sign, cy, cz, 0.06, h - frameT * 1.6, 0.045, ironC, aoOpts);
    ir.addBox(cx + 0.03 * sign, cy + h * 0.16, cz, 0.06, 0.045, w - frameT * 1.6, ironC, aoOpts);
  }
}

function build() {
  const entry = loadEntry();
  const rng = makeRng(hashStr(entry.id));

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const floors = Math.max(1, Number(entry.floors || 2));
  const isCommercial = String(entry.architecturalStyle || "").toLowerCase().includes("comercial");

  const parapetH = clamp(0.85 + rng() * 0.25, 0.78, 1.15);
  const roofSlabY = H - parapetH;
  const floorH = roofSlabY / floors;

  const frontFacadeZ = halfD;
  const portalW = W < 6.0 ? Math.min(2.8, W * 0.5) : clamp(2.6 + (W > 18 ? 0.5 : 0.15) + rng() * 0.25, 2.6, 3.4);
  const portalH = clamp(Math.min(3.35, floorH - 0.15), 3.2, 3.6);
  const vestD = Math.min(4.8, D * 0.45);
  const wallT = 0.34;

  const styleVariant = hashStr(entry.id) % 3;
  const hasUpperBalconies = styleVariant !== 2 || isCommercial;
  const balconyDepth = clamp(0.68 + rng() * 0.28, 0.62, 0.96);
  const roofTerracotta = (hashStr(entry.id + "r") % 2) === 0;

  // Palette (sanitized Zero-Blue OLED)
  const pal = (entry.paletteHexes || []).map((h) => sanitizeWarmHex(h, "#C88A5A"));
  const stuccoHex = pal[0] || "#B8AFA5";
  const trimHex = pal[1] || "#E8DDD0";
  const accentHex = pal[2] || "#C88A5A";
  const canteraHex = pal[3] || "#D9C3A8";
  const ironHex = pal[4] || "#4A443F";
  const uiHex = sanitizeWarmHex(entry.uiAccentHex, "#D8914E");

  const cStucco = hexToLinear(stuccoHex);
  const cTrim = hexToLinear(trimHex);
  const cAccent = hexToLinear(accentHex);
  const cCantera = hexToLinear(canteraHex);
  const cIron = hexToLinear(ironHex);
  const cUi = hexToLinear(uiHex);
  const cConcrete = hexToLinear("#8E8A82");
  const cCurb = hexToLinear("#A9A49B");
  const cGlass = hexToLinear("#2C2622");
  const cGlow = hexToLinear("#FFB74D");
  const cWood = hexToLinear("#7A4F32");
  const cSoil = hexToLinear("#3F3126");
  const cTrunk = hexToLinear("#4A3525");
  const cLeaf = hexToLinear(isCommercial ? "#2D6A4F" : "#3E6B47");
  const cRoof = hexToLinear(roofTerracotta ? "#A65A3E" : "#D6CFC4");
  const cTinaco = hexToLinear("#2F2A26");
  const cSolar = hexToLinear("#3B3028");
  const cBronze = hexToLinear("#8E6540");

  const scene = new GltfSceneBuilder(SHARD_ID + "_Scene");

  const mStucco = scene.addMaterial("Mat_Stucco", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mTrim = scene.addMaterial("Mat_Cantera_Trim", { roughnessFactor: 0.84, metallicFactor: 0.03 });
  const mConcrete = scene.addMaterial("Mat_Concrete_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const mIron = scene.addMaterial("Mat_Herreria_Iron", { roughnessFactor: 0.48, metallicFactor: 0.72 });
  const mGlass = scene.addMaterial("Mat_Arch_Glass", { roughnessFactor: 0.16, metallicFactor: 0.35 });
  const mWood = scene.addMaterial("Mat_Warm_Timber", { roughnessFactor: 0.78, metallicFactor: 0.05 });
  const mFoliage = scene.addMaterial("Mat_Foliage", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const mRoof = scene.addMaterial("Mat_Azotea_Roof", { roughnessFactor: 0.94, metallicFactor: 0.02 });
  const mEmissive = scene.addMaterial("Mat_Warm_Amber_Glow", {
    roughnessFactor: 0.32,
    metallicFactor: 0.1,
    emissiveFactor: [0.95, 0.58, 0.18],
  });

  const aoBase = { groundY: 0.0, aoStrength: 0.38 };

  // =========================================================================
  // 1. banqueta_016m_curb
  // =========================================================================
  const gBanq = scene.createMeshGroup("banqueta_016m_curb");
  const bConc = createPrimPool(gBanq, mConcrete, "banq_conc");
  const bTrim = createPrimPool(gBanq, mTrim, "banq_trim");
  const bIron = createPrimPool(gBanq, mIron, "banq_iron");
  const bFol = createPrimPool(gBanq, mFoliage, "banq_fol");
  const bWood = createPrimPool(gBanq, mWood, "banq_wood");
  const bEm = createPrimPool(gBanq, mEmissive, "banq_em");

  const swDepth = 1.95;
  const sideApron = 0.55;
  const swZ0 = frontFacadeZ;
  const swZ1 = frontFacadeZ + swDepth;
  const curbH = 0.16;

  // Segmented raised sidewalk apron along +Z front (base strictly at Y=0.0)
  const swSegX = Math.max(4, Math.min(12, Math.round(W / 2.6)));
  const totalSwW = W + sideApron * 2;
  for (let i = 0; i < swSegX; i++) {
    const sx = totalSwW / swSegX;
    const cx = -totalSwW * 0.5 + (i + 0.5) * sx;
    bConc.get(32).addBox(cx, curbH * 0.5, swZ0 + swDepth * 0.5, sx - 0.015, curbH, swDepth, shadeColor(cConcrete, 0.96 + (i % 2) * 0.06), aoBase);
  }
  // Subtle side aprons (-X and +X) resting at Y=0.0
  const sideSegZ = Math.max(3, Math.min(8, Math.round(D / 3.0)));
  for (const sgn of [-1, 1]) {
    const sx = sgn * (halfW + sideApron * 0.5);
    for (let i = 0; i < sideSegZ; i++) {
      const sz = D / sideSegZ;
      const cz = -halfD + (i + 0.5) * sz;
      bConc.get(32).addBox(sx, curbH * 0.5, cz, sideApron, curbH, sz - 0.015, shadeColor(cConcrete, 0.94 + (i % 2) * 0.05), aoBase);
    }
  }
  // Beveled curb stones along +Z street edge
  const rampW = portalW + 0.8;
  const curbSegW = 0.95;
  const nCurb = Math.max(6, Math.round(totalSwW / curbSegW));
  for (let i = 0; i < nCurb; i++) {
    const cw = totalSwW / nCurb;
    const cx = -totalSwW * 0.5 + (i + 0.5) * cw;
    const inRamp = Math.abs(cx) < rampW * 0.5;
    const ch = inRamp ? 0.08 : curbH + 0.015;
    bTrim.get(32).addBox(cx, ch * 0.5, swZ1 + 0.09, cw - 0.02, ch, 0.20, shadeColor(cCurb, 0.95 + (i % 2) * 0.07), aoBase);
    // Slight chamfer lip
    if (!inRamp) {
      bTrim.get(32).addBox(cx, curbH - 0.015, swZ1 + 0.16, cw - 0.03, 0.05, 0.08, shadeColor(cCurb, 1.04), aoBase);
    }
  }
  // Tactile paving warning strip flanking entry ramp
  const tactN = 6;
  for (let t = 0; t < tactN; t++) {
    const tx = -rampW * 0.42 + (rampW * 0.84 * t) / (tactN - 1);
    bTrim.get(28).addBox(tx, curbH + 0.012, swZ1 - 0.28, 0.24, 0.024, 0.28, cUi, aoBase);
  }

  // Off-asphalt planter pits + sculpted trees (placed well clear of entrance_main)
  const treeOffsetX = Math.max(portalW * 0.5 + 1.45, Math.min(halfW - 0.75, halfW * 0.74));
  const treePositions = W >= 9.0 ? [-treeOffsetX, treeOffsetX] : [treeOffsetX];
  const treeZ = swZ0 + swDepth * 0.56;
  for (let ti = 0; ti < treePositions.length; ti++) {
    const tx = treePositions[ti];
    if (Math.abs(tx) - 0.65 < portalW * 0.5 + 0.35) continue;
    // Planter stone curb
    const pw = 1.24, pd = 1.12, ph = 0.26;
    const pC = bTrim.get(96);
    pC.addBox(tx, curbH + ph * 0.5, treeZ - pd * 0.5 + 0.06, pw, ph, 0.12, cCantera, aoBase);
    pC.addBox(tx, curbH + ph * 0.5, treeZ + pd * 0.5 - 0.06, pw, ph, 0.12, cCantera, aoBase);
    pC.addBox(tx - pw * 0.5 + 0.06, curbH + ph * 0.5, treeZ, 0.12, ph, pd - 0.22, cCantera, aoBase);
    pC.addBox(tx + pw * 0.5 - 0.06, curbH + ph * 0.5, treeZ, 0.12, ph, pd - 0.22, cCantera, aoBase);
    // Soil fill
    bWood.get(28).addBox(tx, curbH + ph * 0.38, treeZ, pw - 0.22, 0.14, pd - 0.22, cSoil, aoBase);
    // Sculpted tree via gltf_builder addTreeCluster (compact height so it doesn't dwarf 2-story facades)
    const treeH = clamp(3.6 + rng() * 1.1 + (floors >= 3 ? 0.9 : 0.0), 3.4, 5.2);
    bFol.get(900).addTreeCluster(tx, curbH + ph * 0.45, treeZ, 1, 0.0, treeH, cTrunk, shadeColor(cLeaf, 0.94 + ti * 0.1), {
      seed: hashStr(entry.id + "_tree_" + ti),
      trunkSegs: 7,
      canopyLatSegs: 6,
      canopyLonSegs: 8,
      groundY: 0.0,
    });
  }

  // Sidewalk bollards flanking entry ramp
  for (const sgn of [-1, 1]) {
    const bx = sgn * (rampW * 0.5 + 0.18);
    const bz = swZ1 - 0.22;
    bIron.get(80).addCylinder(bx, curbH, bz, 0.075, 0.062, 0.86, 10, cIron, aoBase);
    bIron.get(40).addCylinder(bx, curbH + 0.86, bz, 0.070, 0.045, 0.08, 10, shadeColor(cBronze, 1.05), aoBase);
    bEm.get(24).addCylinder(bx, curbH + 0.72, bz, 0.068, 0.068, 0.07, 10, cGlow, aoBase);
  }

  // Sculpted terracotta maceta planters flanking entrance_main
  for (const sgn of [-1, 1]) {
    const px = sgn * (portalW * 0.5 + 0.56);
    const pz = swZ0 + 0.48;
    const potProf = [
      [0.02, 0.0],
      [0.20, 0.0],
      [0.28, 0.28],
      [0.31, 0.54],
      [0.34, 0.58],
      [0.34, 0.64],
      [0.26, 0.64],
      [0.24, 0.54],
      [0.02, 0.54],
    ];
    bTrim.get(260).addLathe(px, curbH, pz, potProf, 14, shadeColor(cAccent, 0.92), aoBase);
    bFol.get(220).addSphere(px, curbH + 0.78, pz, 0.28, 0.24, 0.28, 7, 10, shadeColor(cLeaf, 1.02), aoBase);
    bFol.get(200).addSphere(px + sgn * 0.14, curbH + 0.92, pz + 0.08, 0.19, 0.17, 0.19, 6, 8, shadeColor(cLeaf, 1.12), aoBase);
    bFol.get(200).addSphere(px - sgn * 0.12, curbH + 0.95, pz - 0.06, 0.17, 0.16, 0.17, 6, 8, shadeColor(cLeaf, 0.94), aoBase);
  }

  // Streetlamp post on left corner of sidewalk
  const lampX = -halfW + Math.min(0.65, W * 0.1);
  const lampZ = swZ1 - 0.35;
  if (Math.abs(lampX - (-treeOffsetX)) > 0.7 || treePositions.length < 2) {
    const lx = treePositions.length >= 2 ? -portalW * 0.5 - 0.72 : -treeOffsetX;
    bIron.get(160).addCylinder(lx, curbH, lampZ, 0.12, 0.08, 0.55, 10, cIron, aoBase);
    bIron.get(120).addCylinder(lx, curbH + 0.55, lampZ, 0.065, 0.048, 3.35, 10, cIron, aoBase);
    bIron.get(48).addBox(lx, curbH + 3.92, lampZ + 0.22, 0.08, 0.08, 0.52, cIron, aoBase);
    bIron.get(48).addCylinder(lx, curbH + 3.84, lampZ + 0.46, 0.16, 0.06, 0.14, 10, cIron, aoBase);
    bEm.get(48).addCylinder(lx, curbH + 3.66, lampZ + 0.46, 0.10, 0.13, 0.18, 10, cGlow, aoBase);
  }

  // =========================================================================
  // 2. primary_building_mass
  // =========================================================================
  const gMass = scene.createMeshGroup("primary_building_mass");
  const mS = createPrimPool(gMass, mStucco, "mass_stucco");
  const mT = createPrimPool(gMass, mTrim, "mass_trim");
  const mI = createPrimPool(gMass, mIron, "mass_iron");
  const mC = createPrimPool(gMass, mConcrete, "mass_conc");

  // Ground floor interior base slab (at Y=0.0..0.16)
  mC.get(32).addBox(0, 0.08, 0, W - 0.06, 0.16, D - 0.06, cConcrete, aoBase);

  // Split +Z front ground-floor wall around central entrance_main opening
  const openX0 = -portalW * 0.5;
  const openX1 = portalW * 0.5;
  addSplitWallZ(
    mS.get(160),
    halfW,
    frontFacadeZ - wallT * 0.5,
    wallT,
    0.0,
    floorH,
    openX0,
    openX1,
    portalH,
    cStucco,
    aoBase
  );

  // Side walls (-X, +X) and rear wall (-Z) for ground floor
  mS.get(64).addBox(-halfW + wallT * 0.5, floorH * 0.5, 0, wallT, floorH, D, shadeColor(cStucco, 0.96), aoBase);
  mS.get(64).addBox(halfW - wallT * 0.5, floorH * 0.5, 0, wallT, floorH, D, shadeColor(cStucco, 0.96), aoBase);
  mS.get(64).addBox(0, floorH * 0.5, -halfD + wallT * 0.5, W, floorH, wallT, shadeColor(cStucco, 0.92), aoBase);

  // Ground plinth / zoclo band (y = 0.0 .. 0.92), split around entrance_main on +Z
  const plinthH = 0.92;
  addSplitWallZ(
    mT.get(160),
    halfW + 0.05,
    frontFacadeZ + 0.025,
    0.10,
    0.0,
    plinthH,
    openX0 - 0.04,
    openX1 + 0.04,
    plinthH + 0.1,
    cCantera,
    aoBase
  );
  mT.get(48).addBox(-halfW - 0.02, plinthH * 0.5, 0, 0.08, plinthH, D + 0.08, shadeColor(cCantera, 0.95), aoBase);
  mT.get(48).addBox(halfW + 0.02, plinthH * 0.5, 0, 0.08, plinthH, D + 0.08, shadeColor(cCantera, 0.95), aoBase);
  mT.get(48).addBox(0, plinthH * 0.5, -halfD - 0.02, W + 0.08, plinthH, 0.08, shadeColor(cCantera, 0.90), aoBase);

  // Upper floors (stepped / cantilevered variation by seed and style)
  for (let f = 1; f < floors; f++) {
    const fy0 = f * floorH;
    const fy1 = fy0 + floorH;
    const fCol = f % 2 === 1 ? shadeColor(cStucco, 1.03) : shadeColor(cStucco, 0.98);
    const cantZ = isCommercial ? 0.28 : (styleVariant === 0 ? 0.16 : 0.0);
    const massD = D + cantZ;
    const massCZ = cantZ * 0.5;
    mS.get(64).addBox(0, (fy0 + fy1) * 0.5, massCZ, W, floorH, massD, fCol, aoBase);

    // Subtle accent volume band along front upper facade
    const accBandH = 0.22;
    mT.get(48).addBox(0, fy0 + accBandH * 0.5, frontFacadeZ + cantZ + 0.04, W + 0.16, accBandH, 0.16, cAccent, aoBase);
    // Floor stringcourse along sides & rear
    mT.get(64).addBox(-halfW - 0.04, fy0 + 0.08, 0, 0.12, 0.18, D + 0.16, cTrim, aoBase);
    mT.get(64).addBox(halfW + 0.04, fy0 + 0.08, 0, 0.12, 0.18, D + 0.16, cTrim, aoBase);
    mT.get(64).addBox(0, fy0 + 0.08, -halfD - 0.04, W + 0.16, 0.18, 0.12, cTrim, aoBase);
  }

  // Modernist stepped accent wing / vertical fins on +Z corners
  for (const sgn of [-1, 1]) {
    const px = sgn * (halfW - 0.16);
    mT.get(64).addBox(px, roofSlabY * 0.5, frontFacadeZ + 0.10, 0.36, roofSlabY, 0.22, cTrim, aoBase);
    mT.get(64).addBox(px, roofSlabY * 0.5, -halfD - 0.08, 0.36, roofSlabY, 0.18, shadeColor(cTrim, 0.92), aoBase);
    // Subtle corner quoin relief stones
    const qN = floors * 4;
    for (let q = 0; q < qN; q++) {
      const qy = 0.35 + ((roofSlabY - 0.7) * q) / Math.max(1, qN - 1);
      mT.get(28).addBox(px + sgn * 0.05, qy, frontFacadeZ + 0.16, 0.26, 0.18, 0.14, shadeColor(cCantera, 0.96 + (q % 2) * 0.06), aoBase);
    }
  }

  // Rainwater downspout pipes on rear-side corners
  for (const sgn of [-1, 1]) {
    const dx = sgn * (halfW + 0.09);
    const dz = -halfD + 0.9;
    mI.get(80).addCylinder(dx, 0.16, dz, 0.055, 0.055, roofSlabY - 0.16, 8, cIron, aoBase);
    for (let b = 0; b < floors + 1; b++) {
      const by = 0.8 + ((roofSlabY - 1.4) * b) / Math.max(1, floors);
      mI.get(28).addBox(dx - sgn * 0.04, by, dz, 0.12, 0.05, 0.14, cIron, aoBase);
    }
  }

  // =========================================================================
  // 3. street_facade_windows
  // =========================================================================
  const gWin = scene.createMeshGroup("street_facade_windows");
  const wPools = {
    trim: createPrimPool(gWin, mTrim, "win_trim"),
    glass: createPrimPool(gWin, mGlass, "win_glass"),
    emissive: createPrimPool(gWin, mEmissive, "win_emissive"),
    iron: createPrimPool(gWin, mIron, "win_iron"),
    wood: createPrimPool(gWin, mWood, "win_wood"),
  };

  // Front +Z bays (computed cleanly to avoid overlapping entrance_main on ground floor)
  const frontBayTarget = isCommercial ? 3.2 : 2.9;
  const sidePad = 0.9;
  const nFrontBays = Math.max(2, Math.floor((W - sidePad * 2) / frontBayTarget));
  const baySpacing = (W - sidePad * 2) / nFrontBays;
  const winW = clamp(baySpacing * 0.56, 1.05, isCommercial ? 2.45 : 1.75);

  for (let f = 0; f < floors; f++) {
    const fy0 = f * floorH;
    const cantZ = f >= 1 ? (isCommercial ? 0.28 : (styleVariant === 0 ? 0.16 : 0.0)) : 0.0;
    const fz = frontFacadeZ + cantZ;
    const isGround = f === 0;
    const winH = isGround && isCommercial ? 2.15 : (hasUpperBalconies && !isGround ? 2.05 : 1.52);
    const winY = isGround ? (isCommercial ? fy0 + 1.55 : fy0 + 1.92) : fy0 + (hasUpperBalconies ? 1.48 : 1.85);

    for (let bi = 0; bi < nFrontBays; bi++) {
      const bx = -W * 0.5 + sidePad + (bi + 0.5) * baySpacing;
      // On ground floor, strictly skip any window intersecting entrance_main opening
      if (isGround && Math.abs(bx) < portalW * 0.5 + winW * 0.5 + 0.35) continue;

      const lit = ((bi + f + styleVariant) % 3) === 0;
      buildWindowUnit(wPools, {
        cx: bx, cy: winY, cz: fz, w: winW, h: winH, side: "+Z",
        frameC: cTrim, sillC: cCantera, glassC: cGlass, glowC: cGlow, ironC: cIron, woodC: cWood,
        lit,
        hasBalcony: !isGround && hasUpperBalconies,
        balconyDepth,
        hasLouvers: !isGround && (styleVariant === 1 || bi % 2 === 1),
        isCommercialGround: isGround && isCommercial,
        aoOpts: aoBase,
      });
    }

    // Center upper-floor window above entrance_main
    if (!isGround) {
      const cw = clamp(portalW * 0.78, 1.4, 2.3);
      buildWindowUnit(wPools, {
        cx: 0, cy: winY, cz: fz, w: cw, h: winH, side: "+Z",
        frameC: cTrim, sillC: cCantera, glassC: cGlass, glowC: cGlow, ironC: cIron, woodC: cWood,
        lit: true,
        hasBalcony: hasUpperBalconies,
        balconyDepth: balconyDepth + 0.12,
        hasLouvers: styleVariant === 0,
        isCommercialGround: false,
        aoOpts: aoBase,
      });
    }

    // Intermediate pilasters on +Z between bays
    for (let p = 1; p < nFrontBays; p++) {
      const px = -W * 0.5 + sidePad + p * baySpacing;
      if (isGround && Math.abs(px) < portalW * 0.5 + 0.32) continue;
      wPools.trim.get(28).addBox(px, fy0 + floorH * 0.5, fz + 0.06, 0.20, floorH - 0.18, 0.14, cTrim, aoBase);
    }

    // Commercial fascia signage band
    if (isCommercial && isGround) {
      const fW = W - 1.0;
      wPools.wood.get(28).addBox(0, fy0 + floorH - 0.28, frontFacadeZ + 0.16, fW, 0.42, 0.18, shadeColor(cWood, 0.9), aoBase);
      wPools.trim.get(28).addBox(0, fy0 + floorH - 0.28, frontFacadeZ + 0.26, fW * 0.55, 0.18, 0.06, cUi, aoBase);
    }
  }

  // Rear (-Z) and Side (+X, -X) fenestration
  const rearBays = Math.max(2, Math.floor((W - 1.6) / 3.4));
  const rearStep = (W - 1.6) / rearBays;
  for (let f = 0; f < floors; f++) {
    const wy = f * floorH + 1.85;
    for (let i = 0; i < rearBays; i++) {
      const bx = -W * 0.5 + 0.8 + (i + 0.5) * rearStep;
      buildWindowUnit(wPools, {
        cx: bx, cy: wy, cz: -halfD, w: clamp(rearStep * 0.45, 0.95, 1.45), h: 1.32, side: "-Z",
        frameC: cTrim, sillC: cCantera, glassC: cGlass, glowC: cGlow, ironC: cIron, woodC: cWood,
        lit: (i + f) % 4 === 0,
        hasBalcony: false, balconyDepth: 0, hasLouvers: false, isCommercialGround: false,
        aoOpts: aoBase,
      });
    }
  }

  const sideBays = Math.max(2, Math.floor((D - 2.0) / 3.6));
  const sideStep = (D - 2.0) / sideBays;
  for (let f = 0; f < floors; f++) {
    const wy = f * floorH + 1.85;
    for (const sgn of [-1, 1]) {
      const sx = sgn * halfW;
      for (let i = 0; i < sideBays; i++) {
        const bz = -halfD + 1.0 + (i + 0.5) * sideStep;
        buildWindowUnit(wPools, {
          cx: sx, cy: wy, cz: bz, w: clamp(sideStep * 0.42, 0.95, 1.38), h: 1.28, side: sgn > 0 ? "+X" : "-X",
          frameC: cTrim, sillC: cCantera, glassC: cGlass, glowC: cGlow, ironC: cIron, woodC: cWood,
          lit: (i + f + (sgn > 0 ? 1 : 0)) % 4 === 0,
          hasBalcony: false, balconyDepth: 0, hasLouvers: false, isCommercialGround: false,
          aoOpts: aoBase,
        });
      }
    }
  }

  // Front cornice molding under azotea parapet
  const topCant = floors >= 2 ? (isCommercial ? 0.28 : (styleVariant === 0 ? 0.16 : 0.0)) : 0.0;
  wPools.trim.get(48).addBox(0, roofSlabY + 0.08, frontFacadeZ + topCant + 0.18, W + 0.48, 0.22, 0.42, cTrim, aoBase);
  wPools.trim.get(48).addBox(0, roofSlabY - 0.08, frontFacadeZ + topCant + 0.11, W + 0.36, 0.12, 0.28, cCantera, aoBase);

  // =========================================================================
  // 4. entrance_main (open walkable doorway + hollow vestibule)
  // =========================================================================
  const gEnt = scene.createMeshGroup("entrance_main");
  const eTrim = createPrimPool(gEnt, mTrim, "ent_trim");
  const eStucco = createPrimPool(gEnt, mStucco, "ent_stucco");
  const eIron = createPrimPool(gEnt, mIron, "ent_iron");
  const eWood = createPrimPool(gEnt, mWood, "ent_wood");
  const eGlass = createPrimPool(gEnt, mGlass, "ent_glass");
  const eEm = createPrimPool(gEnt, mEmissive, "ent_em");

  // Threshold slab resting at Y=0.0..0.16
  eTrim.get(32).addBox(0, 0.08, frontFacadeZ + 0.22, portalW + 0.48, 0.16, 0.62, cCantera, aoBase);
  // Vestibule interior floor (y = 0.0..0.16)
  eTrim.get(32).addBox(0, 0.08, frontFacadeZ - vestD * 0.5, portalW + 0.32, 0.16, vestD, shadeColor(cCantera, 0.90), aoBase);
  // Sculpted outer jambs
  const jambW = 0.26;
  eTrim.get(64).addBox(-portalW * 0.5 - jambW * 0.5, portalH * 0.5, frontFacadeZ + 0.06, jambW, portalH, 0.48, cCantera, aoBase);
  eTrim.get(64).addBox(portalW * 0.5 + jambW * 0.5, portalH * 0.5, frontFacadeZ + 0.06, jambW, portalH, 0.48, cCantera, aoBase);
  // Jamb plinth blocks
  eTrim.get(48).addBox(-portalW * 0.5 - jambW * 0.5, 0.36, frontFacadeZ + 0.10, jambW + 0.08, 0.72, 0.54, shadeColor(cCantera, 0.88), aoBase);
  eTrim.get(48).addBox(portalW * 0.5 + jambW * 0.5, 0.36, frontFacadeZ + 0.10, jambW + 0.08, 0.72, 0.54, shadeColor(cCantera, 0.88), aoBase);
  // Lintel header & keystone
  eTrim.get(48).addBox(0, portalH + 0.18, frontFacadeZ + 0.08, portalW + jambW * 2 + 0.22, 0.34, 0.52, cCantera, aoBase);
  eTrim.get(28).addBox(0, portalH + 0.22, frontFacadeZ + 0.32, 0.42, 0.46, 0.14, shadeColor(cTrim, 1.05), aoBase);

  // Projecting canopy / marquee over entrance
  const canD = 1.45;
  const canW = portalW + 1.15;
  const canY = portalH + 0.28;
  eIron.get(32).addBox(0, canY, frontFacadeZ + canD * 0.5, canW, 0.14, canD, cIron, aoBase);
  eWood.get(32).addBox(0, canY - 0.08, frontFacadeZ + canD * 0.5, canW - 0.16, 0.06, canD - 0.16, cWood, aoBase);
  // Tie rods supporting marquee
  for (const sgn of [-1, 1]) {
    eIron.get(32).addTube(
      [
        [sgn * (canW * 0.42), canY + 0.04, frontFacadeZ + canD * 0.82],
        [sgn * (canW * 0.42), canY + 0.78, frontFacadeZ + 0.04],
      ],
      0.025, 6, cIron, aoBase
    );
  }
  // Hollow vestibule side walls, back wall & ceiling
  const vestWallT = 0.20;
  eStucco.get(32).addBox(-portalW * 0.5 - vestWallT * 0.5, portalH * 0.5, frontFacadeZ - vestD * 0.5, vestWallT, portalH, vestD, shadeColor(cTrim, 0.94), aoBase);
  eStucco.get(32).addBox(portalW * 0.5 + vestWallT * 0.5, portalH * 0.5, frontFacadeZ - vestD * 0.5, vestWallT, portalH, vestD, shadeColor(cTrim, 0.94), aoBase);
  eStucco.get(32).addBox(0, portalH + 0.10, frontFacadeZ - vestD * 0.5, portalW + vestWallT * 2, 0.20, vestD, shadeColor(cTrim, 0.96), aoBase);
  // Back wall of vestibule with inner double-door relief
  const backZ = frontFacadeZ - vestD;
  eStucco.get(32).addBox(0, portalH * 0.5, backZ - 0.10, portalW + vestWallT * 2, portalH, 0.20, shadeColor(cStucco, 0.88), aoBase);
  eWood.get(32).addBox(0, 1.38, backZ + 0.04, Math.min(2.1, portalW * 0.72), 2.44, 0.08, cWood, aoBase);
  eGlass.get(32).addBox(-0.42, 1.56, backZ + 0.09, 0.52, 1.48, 0.03, cGlass, aoBase);
  eGlass.get(32).addBox(0.42, 1.56, backZ + 0.09, 0.52, 1.48, 0.03, cGlass, aoBase);
  eIron.get(32).addBox(0, 1.38, backZ + 0.09, 0.06, 2.44, 0.06, cIron, aoBase);
  // Warm amber entry sconces flanking portal & interior pendant glow
  for (const sgn of [-1, 1]) {
    const sx = sgn * (portalW * 0.5 + jambW + 0.18);
    eIron.get(32).addBox(sx, 2.28, frontFacadeZ + 0.12, 0.14, 0.34, 0.16, cIron, aoBase);
    eEm.get(28).addBox(sx, 2.28, frontFacadeZ + 0.20, 0.10, 0.24, 0.08, cGlow, aoBase);
  }
  eEm.get(32).addCylinder(0, portalH - 0.18, frontFacadeZ - vestD * 0.45, 0.16, 0.16, 0.10, 10, cGlow, aoBase);

  // =========================================================================
  // 5. azotea_roof_parapet
  // =========================================================================
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rSlab = createPrimPool(gRoof, mRoof, "roof_slab");
  const rTrim = createPrimPool(gRoof, mTrim, "roof_trim");
  const rStucco = createPrimPool(gRoof, mStucco, "roof_stucco");
  const rIron = createPrimPool(gRoof, mIron, "roof_iron");
  const rWood = createPrimPool(gRoof, mWood, "roof_wood");
  const rGlass = createPrimPool(gRoof, mGlass, "roof_glass");

  // Waterproof roof slab
  rSlab.get(32).addBox(0, roofSlabY + 0.12, 0, W - 0.12, 0.24, D - 0.12, cRoof, aoBase);

  // Stepped perimeter parapet walls reaching exact H
  const pThick = 0.28;
  const pMidY = roofSlabY + parapetH * 0.5;
  rStucco.get(128).addBox(0, pMidY, halfD - pThick * 0.5, W, parapetH, pThick, shadeColor(cStucco, 0.98), aoBase);
  rStucco.get(128).addBox(0, pMidY, -halfD + pThick * 0.5, W, parapetH, pThick, shadeColor(cStucco, 0.94), aoBase);
  rStucco.get(128).addBox(-halfW + pThick * 0.5, pMidY, 0, pThick, parapetH, D - pThick * 2, shadeColor(cStucco, 0.96), aoBase);
  rStucco.get(128).addBox(halfW - pThick * 0.5, pMidY, 0, pThick, parapetH, D - pThick * 2, shadeColor(cStucco, 0.96), aoBase);

  // Coping stone cap along top of parapet
  const copH = 0.09;
  rTrim.get(128).addBox(0, H - copH * 0.5, halfD - pThick * 0.5, W + 0.14, copH, pThick + 0.10, cCantera, aoBase);
  rTrim.get(128).addBox(0, H - copH * 0.5, -halfD + pThick * 0.5, W + 0.14, copH, pThick + 0.10, cCantera, aoBase);
  rTrim.get(128).addBox(-halfW + pThick * 0.5, H - copH * 0.5, 0, pThick + 0.10, copH, D + 0.04, cCantera, aoBase);
  rTrim.get(128).addBox(halfW - pThick * 0.5, H - copH * 0.5, 0, pThick + 0.10, copH, D + 0.04, cCantera, aoBase);

  // Scupper drains along rear/side parapet
  for (const sgn of [-1, 1]) {
    rIron.get(32).addBox(sgn * (halfW + 0.12), roofSlabY + 0.24, -halfD + 1.8, 0.34, 0.10, 0.14, cIron, aoBase);
  }

  // Rooftop stair bulkhead (cubo de escalera)
  const bhW = clamp(W * 0.28, 2.2, 3.6);
  const bhD = clamp(D * 0.26, 2.2, 3.8);
  const bhH = 2.35;
  const bhX = -halfW + bhW * 0.5 + 0.9;
  const bhZ = -halfD + bhD * 0.5 + 0.9;
  rStucco.get(48).addBox(bhX, roofSlabY + 0.24 + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(cTrim, 0.96), aoBase);
  rTrim.get(48).addBox(bhX, roofSlabY + 0.24 + bhH + 0.08, bhZ, bhW + 0.26, 0.16, bhD + 0.26, cCantera, aoBase);
  rWood.get(32).addBox(bhX, roofSlabY + 0.24 + 1.05, bhZ + bhD * 0.5 + 0.03, 0.92, 2.02, 0.08, cWood, aoBase);

  // Lathed tinaco water tank on elevated steel stand
  const tkX = clamp(halfW - 1.55, bhX + bhW * 0.65 + 0.9, halfW - 1.05);
  const tkZ = -halfD + 1.75;
  const standH = 1.05;
  for (const sx of [-0.42, 0.42]) {
    for (const sz of [-0.42, 0.42]) {
      rIron.get(32).addBox(tkX + sx, roofSlabY + 0.24 + standH * 0.5, tkZ + sz, 0.06, standH, 0.06, cIron, aoBase);
    }
  }
  rIron.get(32).addBox(tkX, roofSlabY + 0.24 + standH, tkZ, 1.02, 0.08, 1.02, cIron, aoBase);
  const tinacoProf = [
    [0.02, 0.0],
    [0.54, 0.0],
    [0.56, 0.16],
    [0.52, 0.34],
    [0.56, 0.52],
    [0.52, 0.72],
    [0.56, 0.92],
    [0.54, 1.12],
    [0.44, 1.24],
    [0.24, 1.28],
    [0.24, 1.40],
    [0.02, 1.40],
  ];
  rIron.get(300).addLathe(tkX, roofSlabY + 0.24 + standH + 0.04, tkZ, tinacoProf, 16, cTinaco, aoBase);

  // Solar water heater array (warm bronze / obsidian frame, zero cool-blue)
  const shX = clamp(halfW - 2.1, -halfW + 1.5, halfW - 1.3);
  const shZ = clamp(0.8, bhZ + bhD * 0.5 + 1.2, halfD - 1.6);
  const shBaseY = roofSlabY + 0.24;
  rIron.get(32).addBox(shX - 0.8, shBaseY + 0.36, shZ, 0.06, 0.72, 0.06, cIron, aoBase);
  rIron.get(32).addBox(shX + 0.8, shBaseY + 0.36, shZ, 0.06, 0.72, 0.06, cIron, aoBase);
  rTrim.get(160).addCylinder(shX - 0.88, shBaseY + 0.96, shZ - 0.2, 0.20, 0.20, 1.76, 12, cBronze, aoBase);
  // Tilted glass absorber tubes
  for (let t = 0; t < 10; t++) {
    const tx = shX - 0.78 + (1.56 * t) / 9;
    rGlass.get(40).addTube(
      [
        [tx, shBaseY + 0.16, shZ + 0.85],
        [tx, shBaseY + 0.88, shZ - 0.12],
      ],
      0.042, 6, cSolar, aoBase
    );
  }

  // Screened HVAC unit with louvered housing
  const hvX = clamp(-0.2, -halfW + 1.4, halfW - 1.4);
  const hvZ = Math.min(halfD - 1.85, shZ + 1.65);
  const hvW = 1.45, hvD = 1.05, hvH = 0.92;
  rIron.get(48).addBox(hvX, shBaseY + hvH * 0.5, hvZ, hvW, hvH, hvD, shadeColor(cConcrete, 0.82), aoBase);
  rIron.get(80).addCylinder(hvX, shBaseY + hvH, hvZ, 0.36, 0.36, 0.08, 12, cIron, aoBase);
  for (let lv = 0; lv < 4; lv++) {
    rIron.get(28).addBox(hvX, shBaseY + 0.18 + lv * 0.19, hvZ + hvD * 0.5 + 0.02, hvW - 0.16, 0.06, 0.04, cIron, aoBase);
  }

  // Rooftop timber pergola over front terrace on wider blocks
  if (W >= 12.0 && D >= 11.0) {
    const pgW = Math.min(4.8, W * 0.35);
    const pgD = Math.min(3.4, D * 0.28);
    const pgX = clamp(halfW - pgW * 0.5 - 1.2, 0.5, halfW - pgW * 0.5 - 0.8);
    const pgZ = halfD - pgD * 0.5 - 1.2;
    const pgH = 2.25;
    for (const sx of [-pgW * 0.45, pgW * 0.45]) {
      for (const sz of [-pgD * 0.45, pgD * 0.45]) {
        rWood.get(28).addBox(pgX + sx, shBaseY + pgH * 0.5, pgZ + sz, 0.12, pgH, 0.12, cWood, aoBase);
      }
    }
    rWood.get(28).addBox(pgX, shBaseY + pgH, pgZ - pgD * 0.45, pgW, 0.14, 0.12, cWood, aoBase);
    rWood.get(28).addBox(pgX, shBaseY + pgH, pgZ + pgD * 0.45, pgW, 0.14, 0.12, cWood, aoBase);
    const slats = 7;
    for (let s = 0; s < slats; s++) {
      const lx = pgX - pgW * 0.44 + (pgW * 0.88 * s) / (slats - 1);
      rWood.get(28).addBox(lx, shBaseY + pgH + 0.09, pgZ, 0.08, 0.10, pgD, shadeColor(cWood, 1.05), aoBase);
    }
  }

  // Assemble named scene hierarchy
  const childIds = [
    scene.addNode({ name: "banqueta_016m_curb", mesh: gBanq.index }),
    scene.addNode({ name: "primary_building_mass", mesh: gMass.index }),
    scene.addNode({ name: "street_facade_windows", mesh: gWin.index }),
    scene.addNode({ name: "entrance_main", mesh: gEnt.index }),
    scene.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index }),
  ];

  const rootName = SHARD_ID + "_Root";
  scene.addNode({
    name: rootName,
    children: childIds,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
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
    uiAccentHex: uiHex,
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
  console.log("[BUILT] " + entry.id + " | " + stats.triangles + " tris | " + stats.kb + " KB | minY=" + stats.bboxMin[1] + " | maxY=" + stats.bboxMax[1]);
}

build();
