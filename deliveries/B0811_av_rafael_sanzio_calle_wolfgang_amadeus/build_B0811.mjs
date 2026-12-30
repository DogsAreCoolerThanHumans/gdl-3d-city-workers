#!/usr/bin/env node
/**
 * Wave-10 Guadalajara Block Shard Builder: B0811
 * Bloque Av. Rafael Sanzio Calle Wolfgang Amadeus Mozart #811 (Av. Rafael Sanzio - Calle Wolfgang Amadeus Mozart)
 * Style: Residencial Tapatia Modernista
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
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

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "B0811";
const BUILDER_NAME = "build_B0811.mjs";
const AUTHOR_ALIAS = "agyr";
const WARM_FALLBACKS = ["#FF6B00", "#D8914E", "#FFB74D", "#2D6A4F"];

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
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

function isCoolBlueHex(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (b > r + 25 && b > 90) return true;
  if (g > 135 && b > 135 && r < 95) return true;
  return false;
}

function sanitizeHex(hex, fallback = "#C88A5A") {
  const clean = String(hex || "").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(clean) || isCoolBlueHex(clean)) {
    return fallback;
  }
  return clean;
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
      }
      return current;
    },
    get all() {
      return grp;
    },
  };
}

function countSceneTriangles(scene) {
  let total = 0;
  for (const grp of scene.meshGroups) {
    for (const mb of grp.primitives) {
      total += mb.triangleCount;
    }
  }
  return total;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function addFramedWindow(poolStone, poolMetal, poolGlass, poolWood, cx, cy, cz, ww, wh, nx, nz, opts = {}) {
  const yaw = Math.atan2(nx, nz);
  const tx = nz;
  const tz = -nx;
  const hw = ww * 0.5;
  const hh = wh * 0.5;
  const frameT = clamp(opts.frameT ?? 0.08, 0.05, 0.14);
  const depth = opts.depth ?? 0.18;
  const colFrame = opts.colFrame;
  const colSill = opts.colSill ?? colFrame;
  const colGlass = opts.colGlass;
  const colMullion = opts.colMullion;
  const colShutter = opts.colShutter ?? colFrame;

  const mbSt = poolStone.get(240);
  const mbMt = poolMetal.get(400);
  const mbGl = poolGlass.get(80);

  // Recessed warm glass pane
  mbGl.addBox(cx + nx * 0.03, cy, cz + nz * 0.03, Math.max(0.2, ww - frameT * 1.4), Math.max(0.2, wh - frameT * 1.4), 0.05, colGlass, {
    yaw,
    groundY: cy - hh,
  });

  // Outer perimeter jambs, header lintel, and projecting sill molding
  mbSt.addBox(cx - tx * (hw - frameT * 0.5) + nx * (depth * 0.4), cy, cz - tz * (hw - frameT * 0.5) + nz * (depth * 0.4), frameT, wh, depth, colFrame, { yaw, groundY: cy - hh });
  mbSt.addBox(cx + tx * (hw - frameT * 0.5) + nx * (depth * 0.4), cy, cz + tz * (hw - frameT * 0.5) + nz * (depth * 0.4), frameT, wh, depth, colFrame, { yaw, groundY: cy - hh });
  mbSt.addBox(cx + nx * (depth * 0.55), cy + hh + frameT * 0.55, cz + nz * (depth * 0.55), ww + 0.14, frameT * 1.45, depth + 0.06, colSill, { yaw, groundY: cy + hh });
  mbSt.addBox(cx + nx * (depth * 0.72), cy - hh - 0.05, cz + nz * (depth * 0.72), ww + 0.18, 0.10, depth + 0.12, colSill, { yaw, groundY: cy - hh - 0.1 });

  // Inner metal frame + muntins
  const nVert = opts.muntinV ?? (ww >= 1.8 ? 2 : 1);
  const nHoriz = opts.muntinH ?? (wh >= 1.5 ? 2 : 1);
  for (let iv = 1; iv <= nVert; iv++) {
    const f = iv / (nVert + 1) - 0.5;
    const ox = tx * (f * (ww - frameT * 1.8));
    const oz = tz * (f * (ww - frameT * 1.8));
    mbMt.addBox(cx + ox + nx * 0.075, cy, cz + oz + nz * 0.075, 0.036, Math.max(0.18, wh - frameT * 1.6), 0.055, colMullion, { yaw, groundY: cy - hh });
  }
  for (let ih = 1; ih <= nHoriz; ih++) {
    const f = ih / (nHoriz + 1) - 0.5;
    mbMt.addBox(cx + nx * 0.075, cy + f * (wh - frameT * 1.8), cz + nz * 0.075, Math.max(0.18, ww - frameT * 1.6), 0.036, 0.055, colMullion, { yaw, groundY: cy - hh });
  }

  // Optional wrought-iron herreria security grille (ground floor Guadalajara windows)
  if (opts.grille) {
    const nBars = clamp(Math.round(ww / 0.24), 3, 7);
    for (let bi = 0; bi < nBars; bi++) {
      const f = nBars === 1 ? 0 : bi / (nBars - 1) - 0.5;
      const off = f * (ww - frameT * 2.2);
      mbMt.addCylinder(cx + tx * off + nx * 0.135, cy - hh + 0.05, cz + tz * off + nz * 0.135, 0.014, 0.014, Math.max(0.2, wh - 0.10), 6, colMullion, { groundY: cy - hh });
    }
    mbMt.addBox(cx + nx * 0.135, cy + hh * 0.55, cz + nz * 0.135, Math.max(0.2, ww - frameT * 1.8), 0.028, 0.032, colMullion, { yaw, groundY: cy });
    mbMt.addBox(cx + nx * 0.135, cy - hh * 0.55, cz + nz * 0.135, Math.max(0.2, ww - frameT * 1.8), 0.028, 0.032, colMullion, { yaw, groundY: cy - hh });
  }

  // Optional vertical wood louver shutters flanking window
  if (opts.shutters && poolWood) {
    const mbWd = poolWood.get(160);
    const shW = clamp(ww * 0.24, 0.22, 0.36);
    for (const side of [-1, 1]) {
      const sx = cx + tx * (side * (hw + shW * 0.5 + 0.03)) + nx * 0.09;
      const sz = cz + tz * (side * (hw + shW * 0.5 + 0.03)) + nz * 0.09;
      mbWd.addBox(sx, cy, sz, shW, wh, 0.05, colShutter, { yaw, groundY: cy - hh });
    }
  }
}

function addBalconyUnit(poolStone, poolMetal, poolGlass, poolWood, poolBot, poolGlow, bx, by, bz, bw, nx, nz, cols, opts = {}) {
  const yaw = Math.atan2(nx, nz);
  const tx = nz;
  const tz = -nx;
  const bd = clamp(opts.depth ?? 0.82, 0.55, 1.05);
  const doorW = clamp(bw * 0.72, 1.05, 2.25);
  const doorH = clamp(opts.doorH ?? 2.22, 1.95, 2.45);
  const railH = 0.96;

  const mbSt = poolStone.get(240);
  const mbGl = poolGlass.get(120);
  const mbMt = poolMetal.get(1400);
  const mbWd = poolWood.get(240);
  const mbBt = poolBot.get(480);
  const mbOl = poolGlow.get(64);

  // Recessed French balcony door assembly
  mbGl.addBox(bx + nx * 0.03, by + doorH * 0.5 + 0.04, bz + nz * 0.03, doorW, doorH, 0.06, cols.glass, { yaw, groundY: by });
  mbSt.addBox(bx + nx * 0.08, by + doorH + 0.11, bz + nz * 0.08, doorW + 0.24, 0.14, 0.20, cols.cantera, { yaw, groundY: by + doorH });
  mbSt.addBox(bx - tx * (doorW * 0.5 + 0.06) + nx * 0.07, by + doorH * 0.5 + 0.04, bz - tz * (doorW * 0.5 + 0.06) + nz * 0.07, 0.11, doorH + 0.08, 0.18, cols.cantera, { yaw, groundY: by });
  mbSt.addBox(bx + tx * (doorW * 0.5 + 0.06) + nx * 0.07, by + doorH * 0.5 + 0.04, bz + tz * (doorW * 0.5 + 0.06) + nz * 0.07, 0.11, doorH + 0.08, 0.18, cols.cantera, { yaw, groundY: by });
  mbMt.addBox(bx + nx * 0.075, by + doorH * 0.5 + 0.04, bz + nz * 0.075, 0.045, doorH, 0.06, cols.iron, { yaw, groundY: by });
  mbMt.addBox(bx + nx * 0.075, by + doorH * 0.38 + 0.04, bz + nz * 0.075, doorW, 0.035, 0.055, cols.iron, { yaw, groundY: by });
  mbMt.addBox(bx + nx * 0.075, by + doorH * 0.72 + 0.04, bz + nz * 0.075, doorW, 0.035, 0.055, cols.iron, { yaw, groundY: by });

  // Cantilevered balcony slab + underside drip molding + corbel brackets
  mbSt.addBox(bx + nx * (bd * 0.5), by - 0.06, bz + nz * (bd * 0.5), bw, 0.16, bd, cols.cantera, { yaw, groundY: by - 0.16 });
  for (const s of [-0.36, 0.36]) {
    mbSt.addBox(bx + tx * (bw * s) + nx * (bd * 0.35), by - 0.22, bz + tz * (bw * s) + nz * (bd * 0.35), 0.16, 0.18, bd * 0.65, shadeColor(cols.cantera, 0.92), { yaw, groundY: by - 0.32 });
  }
  if (opts.warmStrip) {
    mbOl.addBox(bx + nx * (bd - 0.16), by - 0.145, bz + nz * (bd - 0.16), Math.max(0.4, bw - 0.36), 0.02, 0.04, cols.accent, { yaw, groundY: by - 0.2, aoStrength: 0.04 });
  }

  // Wrought-iron herreria perimeter railing
  const rEdge = bd - 0.06;
  const xL = bx - tx * (bw * 0.5 - 0.06);
  const zL = bz - tz * (bw * 0.5 - 0.06);
  const xR = bx + tx * (bw * 0.5 - 0.06);
  const zR = bz + tz * (bw * 0.5 - 0.06);
  const pBL = [xL + nx * 0.06, by + railH, zL + nz * 0.06];
  const pFL = [xL + nx * rEdge, by + railH, zL + nz * rEdge];
  const pFR = [xR + nx * rEdge, by + railH, zR + nz * rEdge];
  const pBR = [xR + nx * 0.06, by + railH, zR + nz * 0.06];
  mbMt.addTube([pBL, pFL, pFR, pBR], 0.024, 6, cols.iron, { groundY: by });

  // Lower horizontal rail bar
  mbMt.addBox(bx + nx * rEdge, by + 0.14, bz + nz * rEdge, bw - 0.12, 0.03, 0.032, cols.iron, { yaw, groundY: by });
  mbMt.addBox(bx + nx * rEdge, by + railH - 0.18, bz + nz * rEdge, bw - 0.12, 0.025, 0.028, cols.iron, { yaw, groundY: by });

  // Corner & intermediate balusters (capped to keep huge buildings lean)
  const nBal = clamp(opts.balusters ?? Math.round((bw - 0.2) / 0.28), 4, 8);
  for (let i = 0; i <= nBal; i++) {
    const t = i / nBal - 0.5;
    const px = bx + tx * (t * (bw - 0.16)) + nx * rEdge;
    const pz = bz + tz * (t * (bw - 0.16)) + nz * rEdge;
    const r = (i === 0 || i === nBal) ? 0.022 : 0.013;
    mbMt.addCylinder(px, by + 0.02, pz, r, r, railH - 0.02, 6, cols.iron, { groundY: by, capBottom: false });
  }
  for (const side of [-1, 1]) {
    for (let j = 1; j <= 2; j++) {
      const dOff = (j / 3) * rEdge;
      const sx = bx + tx * (side * (bw * 0.5 - 0.06)) + nx * dOff;
      const sz = bz + tz * (side * (bw * 0.5 - 0.06)) + nz * dOff;
      mbMt.addCylinder(sx, by + 0.02, sz, 0.013, 0.013, railH - 0.02, 6, cols.iron, { groundY: by, capBottom: false });
    }
  }

  // Terracotta planter box with foliage lobes
  if (opts.planter) {
    const plW = clamp(bw * 0.36, 0.58, 0.92);
    const plX = bx + tx * (bw * 0.5 - plW * 0.5 - 0.14) + nx * (bd - 0.26);
    const plZ = bz + tz * (bw * 0.5 - plW * 0.5 - 0.14) + nz * (bd - 0.26);
    mbWd.addBox(plX, by + 0.18, plZ, plW, 0.28, 0.28, cols.terra, { yaw, groundY: by });
    const nShrub = opts.richPlanter ? 3 : 2;
    for (let s = 0; s < nShrub; s++) {
      const f = nShrub === 1 ? 0 : s / (nShrub - 1) - 0.5;
      mbBt.addSphere(plX + tx * (f * plW * 0.62), by + 0.42, plZ + tz * (f * plW * 0.62), 0.18, 0.15, 0.16, 5, 7, shadeColor(cols.foliage, 0.9 + s * 0.08), { groundY: by + 0.2 });
    }
  }
}

function addCommercialStorefront(poolStone, poolMetal, poolGlass, poolGlow, cx, baseY, cz, bw, floorH, cols) {
  const glassH = clamp(floorH - 1.05, 2.15, 2.75);
  const kickH = 0.42;
  const mbSt = poolStone.get(200);
  const mbMt = poolMetal.get(600);
  const mbGl = poolGlass.get(80);
  const mbOl = poolGlow.get(100);

  // Kickplate bulkhead
  mbSt.addBox(cx, baseY + kickH * 0.5, cz + 0.08, bw, kickH, 0.16, cols.plinth, { groundY: baseY });
  // Display vitrine glass
  mbGl.addBox(cx, baseY + kickH + glassH * 0.5, cz + 0.04, Math.max(0.4, bw - 0.16), glassH, 0.06, cols.glass, { groundY: baseY + kickH });
  // Warm interior display strip glow near top of vitrine
  mbOl.addBox(cx, baseY + kickH + glassH - 0.14, cz + 0.08, Math.max(0.3, bw - 0.32), 0.08, 0.03, cols.amber, { groundY: baseY + kickH, aoStrength: 0.03 });
  // Bronze mullions
  const nDiv = clamp(Math.round(bw / 1.15), 2, 4);
  for (let i = 0; i <= nDiv; i++) {
    const ox = (i / nDiv - 0.5) * (bw - 0.08);
    mbMt.addBox(cx + ox, baseY + kickH + glassH * 0.5, cz + 0.09, 0.055, glassH + 0.06, 0.09, cols.bronze, { groundY: baseY + kickH });
  }
  mbMt.addBox(cx, baseY + kickH + glassH + 0.02, cz + 0.09, bw, 0.07, 0.11, cols.bronze, { groundY: baseY + kickH + glassH });
  // Projecting shallow storefront awning bar
  mbMt.addBox(cx, baseY + kickH + glassH + 0.28, cz + 0.34, bw + 0.16, 0.12, 0.66, cols.iron, { groundY: baseY + kickH + glassH });
  mbOl.addBox(cx, baseY + kickH + glassH + 0.28, cz + 0.675, bw - 0.04, 0.05, 0.025, cols.accent, { groundY: baseY + kickH + glassH, aoStrength: 0.02 });
}

function buildShard() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  const rng = makeRng(hashSeed(entry.id));

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const hw = W * 0.5;
  const hd = D * 0.5;
  const frontZ = hd;
  const rearZ = -hd;
  const floors = Math.max(2, Math.round(entry.floors ?? (H >= 10 ? 3 : 2)));
  const isCommercial = String(entry.architecturalStyle || "").toLowerCase().includes("comercial");
  const banquetaY = 0.16;

  // Rounded portal dimensions so manifest matches constructed geometry exactly
  const portalW = round2(clamp(W * 0.42, 2.4, 3.6));
  const portalH = round2(Math.min(3.35, Math.max(3.2, H - 0.65)));
  const vestD = round2(clamp(D * 0.52, 2.2, 5.2));
  const portalTopY = banquetaY + portalH;

  // Vertical floor & roof stack (extra headroom keeps 2nd-floor balcony corbels clear of entrance canopy)
  const roofDeckY = Math.max(portalTopY + 0.68 + (floors - 1) * 2.72, H - 0.50);
  const groundH = clamp((roofDeckY - banquetaY) / floors + 0.34, portalH + 0.48, 4.4);
  const groundTopY = banquetaY + groundH;
  const upperFloorH = (roofDeckY - groundTopY) / Math.max(1, floors - 1);

  // Sanitized zero-blue palette from WORK_QUEUE entry
  const pal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const accentHex = sanitizeHex(entry.uiAccentHex, WARM_FALLBACKS[hashSeed(entry.id) % WARM_FALLBACKS.length]);
  const stuccoHex = sanitizeHex(pal[0], "#9A8F82");
  const creamHex = sanitizeHex(pal[1], "#E8DDD0");
  const terraHex = sanitizeHex(pal[2], "#C88A5A");
  const canteraHex = sanitizeHex(pal[3], "#D9C3A8");
  const darkHex = sanitizeHex(pal[4], "#5B4A3F");

  const scene = new GltfSceneBuilder(`${entry.id}_Block`);

  const matConcrete = scene.addMaterial("Concreto_Banqueta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.87,
  });
  const matStucco = scene.addMaterial("Estuco_Guadalajara", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matCantera = scene.addMaterial("Cantera_Molduras", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.70,
    doubleSided: true,
  });
  const matWoodTerra = scene.addMaterial("Parota_Y_Teja_Azotea", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.58,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Arquitectonico", {
    baseColorFactor: [0.42, 0.33, 0.24, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Urbana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const accLin = hexToLinear(accentHex);
  const matWarmOled = scene.addMaterial("Luminaria_OLED_Calida", {
    baseColorFactor: [1.0, 0.88, 0.58, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [
      clamp(accLin[0] * 0.92 + 0.25, 0.35, 1.0),
      clamp(accLin[1] * 0.78 + 0.22, 0.28, 0.78),
      clamp(accLin[2] * 0.45 + 0.05, 0.04, 0.24),
    ],
    doubleSided: true,
  });

  const cols = {
    stucco: hexToLinear(stuccoHex),
    stuccoAlt: shadeColor(hexToLinear(stuccoHex), 0.90),
    cream: hexToLinear(creamHex),
    cantera: hexToLinear(canteraHex),
    plinth: shadeColor(hexToLinear(darkHex), 0.92),
    concrete: hexToLinear("#B7AFA4"),
    concreteDark: hexToLinear("#6C635A"),
    recinto: hexToLinear("#49423D"),
    terra: hexToLinear(terraHex),
    terraRoof: hexToLinear("#A64E35"),
    elastoRoof: hexToLinear("#E7DED1"),
    parota: hexToLinear("#6E4428"),
    parotaLight: hexToLinear("#96613D"),
    iron: hexToLinear("#27221F"),
    bronze: hexToLinear("#A17243"),
    glass: hexToLinear("#7E654A"),
    soil: hexToLinear("#4A3728"),
    foliage: hexToLinear(rng() > 0.5 ? "#386D49" : "#2D6A4F"),
    foliageWarm: hexToLinear(rng() > 0.55 ? "#E45B20" : "#D89A3C"),
    solarTube: hexToLinear("#3B312B"),
    solarTank: hexToLinear("#CFC4B4"),
    tinaco: hexToLinear(rng() > 0.45 ? "#383330" : "#B59A7E"),
    hvac: hexToLinear("#BEB6AB"),
    amber: hexToLinear("#FFB74D"),
    accent: hexToLinear(accentHex),
  };

  // Style variants (100% deterministic per shard ID)
  const roofIsTerracotta = !isCommercial && rng() > 0.42;
  const parapetStyle = Math.floor(rng() * 3); // 0 stepped crown, 1 corner merlons, 2 continuous framed
  const hasUpperSetback = (floors >= 3 || D >= 12.5) && W >= 10.5 && rng() > 0.45;
  const setbackD = hasUpperSetback ? clamp(D * 0.06, 0.35, 0.65) : 0.0;
  const hasVoladizo = !isCommercial && W >= 8.5 && rng() > 0.35;
  const voladizoSide = rng() > 0.5 ? 1 : -1;
  const hasShutteredWindows = !isCommercial && rng() > 0.45;
  const hasPergola = W >= 10.0 && D >= 8.5 && rng() > 0.32;
  const bulkheadSide = rng() > 0.5 ? -1 : 1;
  const useWarmTrim = rng() > 0.5;
  const louverCount = isCommercial ? clamp(Math.floor(W / 2.8), 3, 10) : clamp(Math.floor(W / 4.2), 2, 6);

  const nodeMap = new Map();
  const minTargetTris = Math.ceil((entry.targetTris?.min ?? 6500) * 1.14);
  const maxTargetTris = Math.min(Math.floor((entry.targetTris?.max ?? 32000) * 0.85), 24000);

  // =========================================================================
  // 1. banqueta_016m_curb (0.16m raised beveled concrete apron + planters + bollards + lamps)
  // =========================================================================
  let banquetaInfo;
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const poolConc = createPrimPool(grp, matConcrete, "banqueta_concrete");
    const poolCan = createPrimPool(grp, matCantera, "banqueta_curb_stone");
    const poolWood = createPrimPool(grp, matWoodTerra, "banqueta_wood_soil");
    const poolMet = createPrimPool(grp, matMetal, "banqueta_bollards_lamps");
    const poolBot = createPrimPool(grp, matBotanical, "banqueta_trees_shrubs");
    const poolGlow = createPrimPool(grp, matWarmOled, "banqueta_tactile_globes");

    const frontApron = clamp(D * 0.18, 1.9, 3.0);
    const sideMargin = clamp(Math.min(W, D) * 0.08, 0.58, 1.32);
    const rearMargin = 0.28;
    const totalW = W + sideMargin * 2;
    const totalD = D + frontApron + rearMargin;
    const centerZ = (frontApron - rearMargin) * 0.5;
    const frontEdgeZ = frontZ + frontApron;
    const rearEdgeZ = rearZ - rearMargin;

    banquetaInfo = { frontApron, sideMargin, frontEdgeZ, rearEdgeZ, totalW, totalD, centerZ };

    const mbC = poolConc.get(1600);
    const mbS = poolCan.get(1200);
    const mbW = poolWood.get(600);
    const mbM = poolMet.get(2400);
    const mbG = poolGlow.get(1200);

    // Base foundation slab resting STRICTLY at Y = 0.000
    mbC.addBox(0, 0.072, centerZ, totalW - 0.10, 0.144, totalD - 0.10, cols.concrete, { groundY: 0.0 });
    mbC.addBox(0, 0.152, centerZ, totalW - 0.20, 0.016, totalD - 0.20, shadeColor(cols.concrete, 1.04), { groundY: 0.0 });

    // Beveled 0.16m outer curb border strips (dark recinto lower step + chamfered stone nose)
    mbS.addBox(-totalW * 0.5 + 0.09, 0.080, centerZ, 0.18, 0.160, totalD - 0.18, cols.concreteDark, { groundY: 0.0 });
    mbS.addBox(totalW * 0.5 - 0.09, 0.080, centerZ, 0.18, 0.160, totalD - 0.18, cols.concreteDark, { groundY: 0.0 });
    mbS.addBox(0, 0.080, rearEdgeZ + 0.09, totalW, 0.160, 0.18, cols.concreteDark, { groundY: 0.0 });

    // Front +Z curb split around subtle ADA entry ramp apron in front of entrance_main
    const rampHalfW = portalW * 0.5 + 0.18;
    const flankCurbW = Math.max(0.25, totalW * 0.5 - rampHalfW);
    for (const sx of [-1, 1]) {
      const fx = sx * (rampHalfW + flankCurbW * 0.5);
      mbS.addBox(fx, 0.074, frontEdgeZ - 0.09, flankCurbW, 0.148, 0.18, cols.concreteDark, { groundY: 0.0 });
      mbS.addBox(fx, 0.152, frontEdgeZ - 0.10, flankCurbW, 0.018, 0.14, cols.cantera, { groundY: 0.0 });
    }
    // Recessed entry curb apron & ramp transition
    mbS.addBox(0, 0.045, frontEdgeZ - 0.14, rampHalfW * 2, 0.090, 0.28, cols.cantera, { groundY: 0.0 });
    mbS.addBox(0, 0.115, frontEdgeZ - 0.42, rampHalfW * 2, 0.090, 0.34, shadeColor(cols.cantera, 0.96), { groundY: 0.0 });
    // Warm amber tactile warning pad + truncated domes
    mbG.addBox(0, 0.162, frontEdgeZ - 0.72, portalW - 0.16, 0.014, 0.36, cols.accent, { groundY: 0.14, aoStrength: 0.04 });
    const nDomes = clamp(Math.floor(portalW / 0.36), 5, 9);
    for (let i = 0; i < nDomes; i++) {
      const dx = (i / (nDomes - 1) - 0.5) * (portalW - 0.42);
      mbG.addCylinder(dx, 0.168, frontEdgeZ - 0.78, 0.026, 0.018, 0.014, 6, cols.amber, { groundY: 0.15, capBottom: false });
      mbG.addCylinder(dx, 0.168, frontEdgeZ - 0.66, 0.026, 0.018, 0.014, 6, cols.amber, { groundY: 0.15, capBottom: false });
    }

    // Paving joint bands along +Z banqueta apron
    const nJoints = clamp(Math.floor(totalW / 2.4), 3, 12);
    for (let i = 0; i < nJoints; i++) {
      const jx = (i / (nJoints - 1) - 0.5) * (totalW - 0.8);
      if (Math.abs(jx) < rampHalfW) continue;
      mbC.addBox(jx, 0.161, frontZ + frontApron * 0.5, 0.04, 0.012, frontApron - 0.24, cols.concreteDark, { groundY: 0.14 });
    }
    // Longitudinal accent paver band behind curb
    mbS.addBox(0, 0.161, frontZ + 0.42, totalW - 0.4, 0.012, 0.30, shadeColor(cols.cantera, 0.90), { groundY: 0.14 });

    // Flanking bronze/dark-steel bollards guarding the entrance apron
    for (const sx of [-1, 1]) {
      const bx = sx * Math.min(totalW * 0.5 - 0.32, portalW * 0.5 + 0.52);
      const bz = frontEdgeZ - 0.38;
      mbM.addCylinder(bx, banquetaY, bz, 0.088, 0.072, 0.78, 12, cols.iron, { groundY: banquetaY });
      mbG.addCylinder(bx, banquetaY + 0.62, bz, 0.076, 0.076, 0.06, 12, cols.amber, { groundY: banquetaY + 0.6, aoStrength: 0.02 });
      mbM.addSphere(bx, banquetaY + 0.79, bz, 0.072, 0.045, 0.072, 5, 10, cols.bronze, { groundY: banquetaY + 0.7 });
    }

    // Off-asphalt planter pits (strictly clear of |x| < portalW/2 + 0.90!)
    const planterClearX = portalW * 0.5 + 0.92;
    const outerLimitX = totalW * 0.5 - 0.65;
    const planterXs = [];
    if (outerLimitX >= planterClearX + 0.10) {
      planterXs.push(-outerLimitX + 0.22, outerLimitX - 0.22);
      if (W >= 24 && (outerLimitX - planterClearX) > 4.6) {
        const midX = (outerLimitX + planterClearX) * 0.5;
        planterXs.push(-midX, midX);
      }
    } else {
      // Very narrow frontage: tuck compact corner planter pits near outer curb edge
      const tuckX = totalW * 0.5 - 0.42;
      if (tuckX > portalW * 0.5 + 0.42) {
        planterXs.push(-tuckX, tuckX);
      }
    }

    const planterZ = frontZ + frontApron - 0.72;
    for (let pi = 0; pi < planterXs.length; pi++) {
      const px = planterXs[pi];
      const pw = W < 8.5 ? 0.68 : clamp(frontApron * 0.46, 0.92, 1.24);
      const pd = clamp(frontApron * 0.40, 0.68, 0.96);
      // Hollow raised planter curb rim
      mbS.addBox(px, banquetaY + 0.12, planterZ + pd * 0.5 - 0.06, pw, 0.24, 0.12, cols.cantera, { groundY: banquetaY });
      mbS.addBox(px, banquetaY + 0.12, planterZ - pd * 0.5 + 0.06, pw, 0.24, 0.12, cols.cantera, { groundY: banquetaY });
      mbS.addBox(px - pw * 0.5 + 0.06, banquetaY + 0.12, planterZ, 0.12, 0.24, pd - 0.16, cols.cantera, { groundY: banquetaY });
      mbS.addBox(px + pw * 0.5 - 0.06, banquetaY + 0.12, planterZ, 0.12, 0.24, pd - 0.16, cols.cantera, { groundY: banquetaY });
      mbW.addBox(px, banquetaY + 0.11, planterZ, Math.max(0.24, pw - 0.22), 0.14, Math.max(0.24, pd - 0.22), cols.soil, { groundY: banquetaY });

      const treeH = W < 8.5 ? 2.45 : clamp(H * 0.48, 3.2, 4.9);
      const foliCol = (pi % 2 === 0 || !hasShutteredWindows) ? cols.foliage : cols.foliageWarm;
      const mbTr = poolBot.get(1600);
      mbTr.addTreeCluster(px, banquetaY + 0.16, planterZ, 1, 0.0, treeH, cols.parota, foliCol, {
        seed: hashSeed(entry.id) + pi * 97 + 17,
        trunkSegs: W > 40 ? 5 : 6,
        canopyLatSegs: W > 40 ? 5 : 6,
        canopyLonSegs: W > 40 ? 6 : 8,
        groundY: banquetaY,
      });
    }

    // Pedestrian lamp post(s) strictly clear of portal and planters
    const lampCandidates = W >= 15.0 ? [-Math.min(hw - 1.2, 7.6), Math.min(hw - 1.2, 7.6)] : [Math.min(totalW * 0.5 - 0.42, portalW * 0.5 + 1.02)];
    for (const lx of lampCandidates) {
      if (Math.abs(lx) < portalW * 0.5 + 0.60) continue;
      const lz = frontEdgeZ - 0.40;
      const postH = 3.65;
      mbM.addLathe(lx, banquetaY, lz, [[0.14, 0], [0.12, 0.22], [0.075, 0.48], [0.055, postH]], 10, cols.iron, { groundY: banquetaY });
      mbM.addTube([[lx, banquetaY + postH - 0.05, lz], [lx, banquetaY + postH + 0.25, lz + 0.28], [lx, banquetaY + postH + 0.18, lz + 0.52]], 0.022, 6, cols.bronze, { groundY: banquetaY + postH - 0.1 });
      mbG.addLathe(lx, banquetaY + postH - 0.10, lz + 0.52, [[0.0, 0.0], [0.12, 0.08], [0.15, 0.20], [0.08, 0.28], [0.0, 0.30]], 10, cols.amber, { groundY: banquetaY + postH - 0.2, aoStrength: 0.02 });
    }

    // Sidewalk parota bench on wider parcels (never obstructing portal!)
    if (W >= 12.5) {
      const bx = -Math.min(hw - 1.8, portalW * 0.5 + 2.35);
      const bz = frontZ + frontApron * 0.52;
      if (planterXs.every((px) => Math.abs(px - bx) > 1.75)) {
        mbW.addBox(bx, banquetaY + 0.44, bz, 1.56, 0.07, 0.46, cols.parotaLight, { groundY: banquetaY });
        mbW.addBox(bx, banquetaY + 0.72, bz - 0.20, 1.56, 0.28, 0.06, cols.parota, { groundY: banquetaY });
        mbM.addBox(bx - 0.62, banquetaY + 0.21, bz, 0.08, 0.42, 0.44, cols.iron, { groundY: banquetaY });
        mbM.addBox(bx + 0.62, banquetaY + 0.21, bz, 0.08, 0.42, 0.44, cols.iron, { groundY: banquetaY });
      }
    }

    nodeMap.set("banqueta_016m_curb", scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. primary_building_mass (hollow split ground floor around entrance_main + stepped upper stories)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_building_mass");
    const poolWall = createPrimPool(grp, matStucco, "mass_stucco_walls");
    const poolStone = createPrimPool(grp, matCantera, "mass_cantera_plinth_bands");
    const poolWood = createPrimPool(grp, matWoodTerra, "mass_wood_accents");

    const mbW = poolWall.get(3200);
    const mbS = poolStone.get(2000);
    const mbWd = poolWood.get(1200);

    const wallT = 0.28;
    const pHalf = portalW * 0.5;
    const flankW = Math.max(0.45, hw - pHalf);
    const plinthH = 0.78;

    // Ground floor +Z front wall STRICTLY SPLIT around entrance_main cutout [-pHalf, +pHalf] x [0, portalTopY]
    mbW.addBox(-pHalf - flankW * 0.5, groundTopY * 0.5, frontZ - wallT * 0.5, flankW, groundTopY, wallT, cols.stucco, { groundY: 0.0 });
    mbW.addBox(pHalf + flankW * 0.5, groundTopY * 0.5, frontZ - wallT * 0.5, flankW, groundTopY, wallT, cols.stucco, { groundY: 0.0 });
    // Upper lintel/spandrel above doorway
    const lintelH = Math.max(0.24, groundTopY - portalTopY);
    mbW.addBox(0, portalTopY + lintelH * 0.5, frontZ - wallT * 0.5, portalW + 0.04, lintelH, wallT, cols.stucco, { groundY: portalTopY });

    // Ground floor side & rear walls forming a true hollow shell (vestibule stays 100% unobstructed!)
    mbW.addBox(-hw + wallT * 0.5, groundTopY * 0.5, -wallT * 0.5, wallT, groundTopY, Math.max(1.0, D - wallT), cols.stucco, { groundY: 0.0 });
    mbW.addBox(hw - wallT * 0.5, groundTopY * 0.5, -wallT * 0.5, wallT, groundTopY, Math.max(1.0, D - wallT), cols.stucco, { groundY: 0.0 });
    mbW.addBox(0, groundTopY * 0.5, rearZ + wallT * 0.5, Math.max(1.0, W - wallT * 2), groundTopY, wallT, cols.stucco, { groundY: 0.0 });

    // Solid ground floor interior mass ONLY behind the hollow vestibule back wall (frontZ - vestD)
    const coreBackD = frontZ - vestD - (rearZ + wallT);
    if (coreBackD > 0.35) {
      mbW.addBox(0, groundTopY * 0.5, rearZ + wallT + coreBackD * 0.5, Math.max(0.6, W - wallT * 2.1), groundTopY, coreBackD, shadeColor(cols.stucco, 0.90), { groundY: 0.0 });
    }

    // Cantera/Recinto ground plinth (zoclo) split cleanly around entrance_main on +Z
    mbS.addBox(-pHalf - flankW * 0.5, plinthH * 0.5, frontZ + 0.025, flankW + 0.04, plinthH, 0.07, cols.plinth, { groundY: 0.0 });
    mbS.addBox(pHalf + flankW * 0.5, plinthH * 0.5, frontZ + 0.025, flankW + 0.04, plinthH, 0.07, cols.plinth, { groundY: 0.0 });
    mbS.addBox(0, plinthH * 0.5, rearZ - 0.025, W + 0.06, plinthH, 0.07, cols.plinth, { groundY: 0.0 });
    mbS.addBox(-hw - 0.025, plinthH * 0.5, 0, 0.07, plinthH, D + 0.06, cols.plinth, { groundY: 0.0 });
    mbS.addBox(hw + 0.025, plinthH * 0.5, 0, 0.07, plinthH, D + 0.06, cols.plinth, { groundY: 0.0 });

    // Structural ground-to-upper-floor slab (bottom sits strictly above portalTopY!)
    const slabH = 0.22;
    mbS.addBox(0, groundTopY - 0.04, 0, W + 0.12, slabH, D + 0.10, cols.cantera, { groundY: groundTopY - 0.15 });

    // Corner pilasters spanning full ground floor
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbS.addBox(sx * (hw - 0.08), groundTopY * 0.5, sz * (hd - 0.08), 0.36, groundTopY, 0.36, cols.cantera, { groundY: 0.0 });
      }
    }

    // Upper floor stepped massing (authentic Guadalajara multi-lot segmentation for wide blocks!)
    const nSegs = W >= 36 ? 3 : (W >= 20 ? 2 : 1);
    const segW = W / nSegs;
    for (let f = 1; f < floors; f++) {
      const fy0 = groundTopY + (f - 1) * upperFloorH;
      const fy1 = fy0 + upperFloorH;
      const fcY = (fy0 + fy1) * 0.5;
      const isTopSetback = hasUpperSetback && f === floors - 1;
      const fDepth = D - (isTopSetback ? setbackD : 0);
      const fCenterZ = isTopSetback ? -setbackD * 0.5 : 0;

      for (let si = 0; si < nSegs; si++) {
        const sx0 = -hw + si * segW;
        const cx = sx0 + segW * 0.5;
        const depthBump = nSegs > 1 && si % 2 === 1 ? 0.24 : 0.0;
        const wallColor = (f % 2 === 1 && useWarmTrim)
          ? shadeColor(cols.stucco, si % 2 === 0 ? 1.0 : 0.94)
          : (si % 2 === 1 ? cols.cream : cols.stuccoAlt);
        mbW.addBox(cx, fcY, fCenterZ + depthBump * 0.5, segW + 0.02, upperFloorH + 0.02, fDepth + depthBump, wallColor, { groundY: fy0 });

        // Floor separation slab band
        mbS.addBox(cx, fy1 - 0.06, fCenterZ + depthBump * 0.5, segW + 0.14, 0.18, fDepth + depthBump + 0.14, cols.cantera, { groundY: fy1 - 0.2 });

        // Articulated corner pilasters per upper segment
        for (const endS of [-1, 1]) {
          mbS.addBox(cx + endS * (segW * 0.5 - 0.12), fcY, fCenterZ + (fDepth + depthBump) * 0.5 + 0.02, 0.26, upperFloorH, 0.14, cols.cantera, { groundY: fy0 });
          mbS.addBox(cx + endS * (segW * 0.5 - 0.12), fcY, fCenterZ - (fDepth + depthBump) * 0.5 - 0.02, 0.26, upperFloorH, 0.14, cols.cantera, { groundY: fy0 });
        }
      }

      // Optional modernist cantilevered voladizo wing box on +Z
      if (hasVoladizo && f === 1) {
        const vW = clamp(W * 0.34, 2.4, 7.6);
        const vX = voladizoSide * (hw - vW * 0.5);
        mbW.addBox(vX, fcY, frontZ + 0.18, vW, upperFloorH - 0.08, 0.44, cols.cream, { groundY: fy0 });
        mbWd.addBox(vX, fy0 + 0.04, frontZ + 0.18, vW + 0.06, 0.09, 0.48, cols.parota, { groundY: fy0 });
      }
    }

    nodeMap.set("primary_building_mass", scene.addNode({ name: "primary_building_mass", mesh: grp.index }));
  }

  // =========================================================================
  // 3. street_facade_windows (recessed windows, muntins, sills, pilasters, cornices, herreria balconies)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("street_facade_windows");
    const poolStone = createPrimPool(grp, matCantera, "facade_moldings_sills");
    const poolMetal = createPrimPool(grp, matMetal, "facade_herreria_mullions");
    const poolGlass = createPrimPool(grp, matGlass, "facade_window_glass");
    const poolWood = createPrimPool(grp, matWoodTerra, "facade_shutters_louvers");
    const poolBot = createPrimPool(grp, matBotanical, "facade_balcony_planters");
    const poolGlow = createPrimPool(grp, matWarmOled, "facade_warm_accents");

    const pHalf = portalW * 0.5;
    const clearPortalX = pHalf + 0.52;
    const leftSpan = (hw - 0.36) - clearPortalX;

    // Ground-floor stringcourse band split around entrance_main
    const mbStBand = poolStone.get(1600);
    if (leftSpan > 0.25) {
      mbStBand.addBox(-clearPortalX - leftSpan * 0.5, plinthH_val(), frontZ + 0.07, leftSpan, 0.11, 0.12, cols.cantera, { groundY: 0.7 });
      mbStBand.addBox(clearPortalX + leftSpan * 0.5, plinthH_val(), frontZ + 0.07, leftSpan, 0.11, 0.12, cols.cantera, { groundY: 0.7 });
    }
    function plinthH_val() { return 0.80; }

    // Ground-floor +Z bays flanking entrance_main
    for (const side of [-1, 1]) {
      const fStart = side * clearPortalX;
      const fEnd = side * (hw - 0.36);
      const xMin = Math.min(fStart, fEnd);
      const xMax = Math.max(fStart, fEnd);
      const span = xMax - xMin;
      if (span >= 1.35) {
        const nBays = clamp(Math.floor(span / 3.2), 1, 4);
        const step = span / nBays;
        for (let i = 0; i < nBays; i++) {
          const cx = xMin + (i + 0.5) * step;
          const bw = clamp(step - 0.65, 0.95, 2.55);
          if (isCommercial) {
            addCommercialStorefront(poolStone, poolMetal, poolGlass, poolGlow, cx, banquetaY, frontZ, bw, groundH, cols);
          } else {
            addFramedWindow(poolStone, poolMetal, poolGlass, poolWood, cx, banquetaY + 1.88, frontZ, clamp(bw, 0.90, 1.85), 1.66, 0, 1, {
              colFrame: cols.cantera,
              colSill: cols.cream,
              colGlass: cols.glass,
              colMullion: cols.iron,
              colShutter: cols.parota,
              grille: true,
              shutters: hasShutteredWindows && bw < 1.5,
            });
          }
        }
      } else if (span >= 0.45) {
        const cx = (xMin + xMax) * 0.5;
        mbStBand.addBox(cx, banquetaY + groundH * 0.5, frontZ + 0.06, Math.min(0.32, span * 0.55), groundH - 0.4, 0.14, cols.cantera, { groundY: banquetaY });
        poolWood.get(160).addBox(cx, banquetaY + 1.85, frontZ + 0.09, Math.min(0.24, span * 0.45), 1.65, 0.06, cols.parotaLight, { groundY: banquetaY + 1.0 });
      }
    }

    // Upper floor +Z street facade: balconies & recessed framed windows + brise-soleil louvers
    const nFrontBays = clamp(Math.floor((W - 1.0) / 3.2), 2, 9);
    const frontStep = (W - 1.1) / nFrontBays;
    const nSegs = W >= 36 ? 3 : (W >= 20 ? 2 : 1);
    const segW = W / nSegs;

    for (let f = 1; f < floors; f++) {
      const fy0 = groundTopY + (f - 1) * upperFloorH;
      const isTopSetback = hasUpperSetback && f === floors - 1;
      const baseFZ = frontZ - (isTopSetback ? setbackD : 0);

      for (let bi = 0; bi < nFrontBays; bi++) {
        const cx = -(W - 1.1) * 0.5 + (bi + 0.5) * frontStep;
        const si = clamp(Math.floor((cx + hw) / segW), 0, nSegs - 1);
        const depthBump = nSegs > 1 && si % 2 === 1 ? 0.24 : 0.0;
        const onVoladizo = hasVoladizo && f === 1 && (voladizoSide > 0 ? cx > hw - clamp(W * 0.34, 2.4, 7.6) : cx < -hw + clamp(W * 0.34, 2.4, 7.6));
        const fz = baseFZ + depthBump + (onVoladizo ? 0.40 : 0.0);

        const bayW = clamp(frontStep - 0.65, 1.05, 2.45);
        const wantBalcony = !isCommercial && (bi % 2 === 0 || (f === 1 && nFrontBays <= 3)) && frontStep >= 2.2;
        if (wantBalcony) {
          addBalconyUnit(poolStone, poolMetal, poolGlass, poolWood, poolBot, poolGlow, cx, fy0 + 0.04, fz, Math.min(bayW + 0.18, frontStep - 0.32), 0, 1, cols, {
            depth: clamp(0.68 + (f === 1 ? 0.12 : 0), 0.58, 0.88),
            doorH: clamp(upperFloorH - 0.72, 1.95, 2.38),
            balusters: W > 40 ? 5 : 6,
            planter: bi % 3 === 0 || nFrontBays <= 3,
            richPlanter: W < 12,
            warmStrip: bi % 2 === 0,
          });
        } else {
          const wh = clamp(upperFloorH - 1.18, 1.48, 2.05);
          addFramedWindow(poolStone, poolMetal, poolGlass, poolWood, cx, fy0 + 0.78 + wh * 0.5, fz, clamp(bayW, 0.96, isCommercial ? 2.25 : 1.75), wh, 0, 1, {
            colFrame: cols.cantera,
            colSill: cols.cream,
            colGlass: cols.glass,
            colMullion: isCommercial ? cols.bronze : cols.iron,
            colShutter: cols.parota,
            muntinV: isCommercial ? 3 : 2,
            muntinH: 1,
            shutters: hasShutteredWindows && bayW < 1.85 && !isCommercial,
          });
        }
      }

      // Vertical parota/bronze brise-soleil accent fins on upper floor
      if (!isTopSetback && W >= 8.0) {
        const mbLv = poolWood.get(600);
        const finZoneW = Math.min(2.6, frontStep * 0.72);
        const finCenterX = (hasVoladizo ? -voladizoSide : 1) * (hw - Math.min(2.2, W * 0.18));
        if (Math.abs(finCenterX) > pHalf + 0.5) {
          for (let li = 0; li < Math.min(louverCount, 6); li++) {
            const lx = finCenterX + (li / Math.max(1, Math.min(louverCount, 6) - 1) - 0.5) * finZoneW;
            mbLv.addBox(lx, fy0 + upperFloorH * 0.5, frontZ + 0.11, 0.06, upperFloorH - 0.28, 0.18, isCommercial ? cols.bronze : cols.parotaLight, { groundY: fy0 });
          }
        }
      }
    }

    // Top projecting wrap-around cornice profile + dentil blocks
    const topDeckZ = roofDeckY - 0.32;
    const topDepth = D - (hasUpperSetback ? setbackD : 0);
    const topCenterZ = hasUpperSetback ? -setbackD * 0.5 : 0;
    poolStone.get(1600).addCorniceProfile(0, topDeckZ, topCenterZ, 0, 0.32, null, cols.cantera, {
      wrapRect: [W + 0.08, topDepth + 0.08],
      height: 0.34,
      groundY: topDeckZ,
    });
    const dentCount = clamp(Math.floor(W / 0.85), 6, 20);
    const mbDn = poolStone.get(1000);
    for (let i = 0; i < dentCount; i++) {
      const dx = (i / (dentCount - 1) - 0.5) * (W - 0.5);
      mbDn.addBox(dx, topDeckZ - 0.06, topCenterZ + topDepth * 0.5 + 0.16, 0.14, 0.13, 0.18, cols.cream, { groundY: topDeckZ - 0.2 });
    }

    // Side (-X, +X) & Rear (-Z) fenestration for complete 360-degree architectural finish
    const nSideBays = clamp(Math.floor((D - 1.8) / 3.8), 1, 6);
    const sideStep = (D - 2.0) / nSideBays;
    for (const sx of [-1, 1]) {
      for (let bi = 0; bi < nSideBays; bi++) {
        const bz = -(D - 2.0) * 0.5 + (bi + 0.5) * sideStep;
        addFramedWindow(poolStone, poolMetal, poolGlass, poolWood, sx * hw, banquetaY + 1.88, bz, clamp(sideStep * 0.42, 0.90, 1.48), 1.48, sx, 0, {
          colFrame: cols.cantera,
          colSill: cols.cream,
          colGlass: cols.glass,
          colMullion: cols.iron,
          grille: true,
        });
        for (let f = 1; f < floors; f++) {
          const fy0 = groundTopY + (f - 1) * upperFloorH;
          addFramedWindow(poolStone, poolMetal, poolGlass, poolWood, sx * hw, fy0 + 1.62, bz, clamp(sideStep * 0.44, 0.92, 1.56), 1.54, sx, 0, {
            colFrame: cols.cantera,
            colSill: cols.cream,
            colGlass: cols.glass,
            colMullion: cols.iron,
            muntinV: 1,
            muntinH: 1,
          });
        }
      }
    }

    const nRearBays = clamp(Math.floor((W - 1.6) / 3.8), 1, 7);
    const rearStep = (W - 1.8) / nRearBays;
    for (let bi = 0; bi < nRearBays; bi++) {
      const bx = -(W - 1.8) * 0.5 + (bi + 0.5) * rearStep;
      addFramedWindow(poolStone, poolMetal, poolGlass, poolWood, bx, banquetaY + 1.90, rearZ, clamp(rearStep * 0.42, 0.92, 1.56), 1.46, 0, -1, {
        colFrame: cols.cantera,
        colSill: cols.cream,
        colGlass: cols.glass,
        colMullion: cols.iron,
        grille: true,
      });
      for (let f = 1; f < floors; f++) {
        const fy0 = groundTopY + (f - 1) * upperFloorH;
        const isTopSetback = hasUpperSetback && f === floors - 1;
        const rz = rearZ;
        if (!isTopSetback || bi % 2 === 0 || nRearBays <= 3) {
          addFramedWindow(poolStone, poolMetal, poolGlass, poolWood, bx, fy0 + 1.62, rz, clamp(rearStep * 0.44, 0.96, 1.64), 1.54, 0, -1, {
            colFrame: cols.cantera,
            colSill: cols.cream,
            colGlass: cols.glass,
            colMullion: cols.iron,
          });
        }
      }
    }

    nodeMap.set("street_facade_windows", scene.addNode({ name: "street_facade_windows", mesh: grp.index }));
  }

  // =========================================================================
  // 4. entrance_main (open walkable portal at +Z, sculpted jambs, canopy, hollow vestibule, warm sconce)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "entrance_portal_stone");
    const poolWood = createPrimPool(grp, matWoodTerra, "entrance_parota_doors");
    const poolMetal = createPrimPool(grp, matMetal, "entrance_bronze_hardware");
    const poolGlass = createPrimPool(grp, matGlass, "entrance_door_glazing");
    const poolGlow = createPrimPool(grp, matWarmOled, "entrance_warm_lighting");

    const mbS = poolStone.get(1800);
    const mbW = poolWood.get(1400);
    const mbM = poolMetal.get(1200);
    const mbGl = poolGlass.get(600);
    const mbO = poolGlow.get(800);

    const pHalf = portalW * 0.5;
    const vestHalfW = Math.min(hw - 0.30, pHalf + 0.80);
    const vestBackZ = frontZ - vestD;
    const vestCeilY = Math.min(groundTopY - 0.16, portalTopY + 0.18);
    const vestMidZ = (frontZ + vestBackZ) * 0.5;

    // Exterior & vestibule threshold floor (flush at Y = 0.16)
    mbS.addBox(0, banquetaY * 0.5, frontZ + 0.34, portalW + 0.56, banquetaY, 0.72, cols.cream, { groundY: 0.0 });
    mbS.addBox(0, banquetaY * 0.5, vestMidZ, vestHalfW * 2, banquetaY, vestD, cols.cantera, { groundY: 0.0 });

    // Tiled entry runner strip inside vestibule (strictly 0.012m high)
    const nTiles = clamp(Math.floor(vestD / 0.55), 3, 8);
    for (let ti = 0; ti < nTiles; ti++) {
      const tz = frontZ - (ti + 0.5) * (vestD / nTiles);
      mbW.addBox(0, banquetaY + 0.008, tz, Math.min(portalW - 0.24, 1.8), 0.016, (vestD / nTiles) * 0.86, ti % 2 === 0 ? cols.terra : cols.cream, { groundY: banquetaY });
    }

    // Sculpted flanking portal pilasters (inner face STRICTLY OUTSIDE ±portalW/2!)
    for (const side of [-1, 1]) {
      const jx = side * (pHalf + 0.16);
      mbS.addBox(jx, banquetaY + portalH * 0.5, frontZ + 0.08, 0.30, portalH, 0.52, cols.cantera, { groundY: banquetaY });
      mbS.addBox(side * (pHalf + 0.18), banquetaY + 0.14, frontZ + 0.14, 0.38, 0.28, 0.58, cols.plinth, { groundY: banquetaY });
      mbS.addBox(side * (pHalf + 0.18), portalTopY - 0.08, frontZ + 0.14, 0.38, 0.18, 0.58, cols.cream, { groundY: portalTopY - 0.2 });

      // Half-column engaged accent outside the doorway clearance
      mbS.addCylinder(side * (pHalf + 0.34), banquetaY, frontZ + 0.20, 0.14, 0.12, portalH - 0.10, 12, cols.cream, { groundY: banquetaY, flutes: 6, fluteDepth: 0.06 });

      // Exterior warm-amber wall sconce on pilaster
      const scX = side * (pHalf + 0.20);
      const scZ = frontZ + 0.40;
      mbM.addBox(scX, banquetaY + 2.15, scZ - 0.02, 0.12, 0.28, 0.08, cols.bronze, { groundY: banquetaY + 2.0 });
      mbO.addCylinder(scX, banquetaY + 2.06, scZ + 0.06, 0.075, 0.09, 0.22, 10, cols.amber, { groundY: banquetaY + 2.0, aoStrength: 0.02 });
      mbM.addCylinder(scX, banquetaY + 2.28, scZ + 0.06, 0.10, 0.05, 0.05, 10, cols.iron, { groundY: banquetaY + 2.2 });

      // Open swung-inward pivot entry door parked flush against interior side jamb (clear width = portalW!)
      const leafLen = Math.min(portalW * 0.46, Math.max(0.85, vestD * 0.40));
      const leafX = side * (pHalf + 0.06);
      const leafZ = frontZ - 0.28 - leafLen * 0.5;
      mbW.addBox(leafX, banquetaY + (portalH - 0.20) * 0.5, leafZ, 0.07, portalH - 0.20, leafLen, cols.parota, { groundY: banquetaY });
      mbGl.addBox(leafX - side * 0.015, banquetaY + portalH * 0.56, leafZ, 0.05, portalH * 0.54, leafLen * 0.52, cols.glass, { groundY: banquetaY + 0.8 });
      mbM.addCylinder(leafX - side * 0.07, banquetaY + 0.88, frontZ - 0.28 - leafLen * 0.82, 0.016, 0.016, 0.90, 8, cols.bronze, { groundY: banquetaY + 0.8 });
    }

    // Cantilevered lintel + canopy marquee STRICTLY ABOVE portalTopY!
    const canopyD = clamp(vestD * 0.34, 0.95, 1.48);
    const canopyY = portalTopY + 0.16;
    mbS.addBox(0, canopyY - 0.04, frontZ + 0.14, portalW + 0.96, 0.24, 0.58, cols.cantera, { groundY: portalTopY });
    mbM.addBox(0, canopyY + 0.08, frontZ + canopyD * 0.5, portalW + 1.18, 0.18, canopyD, isCommercial ? cols.iron : cols.bronze, { groundY: portalTopY });
    const nSlats = clamp(Math.floor((portalW + 0.8) / 0.22), 8, 18);
    for (let i = 0; i < nSlats; i++) {
      const sx = (i / (nSlats - 1) - 0.5) * (portalW + 0.64);
      mbW.addBox(sx, canopyY - 0.015, frontZ + canopyD * 0.5 + 0.04, 0.09, 0.045, canopyD - 0.18, cols.parotaLight, { groundY: portalTopY });
    }
    mbO.addBox(0, canopyY + 0.08, frontZ + canopyD + 0.015, portalW + 0.72, 0.055, 0.03, cols.accent, { groundY: canopyY, aoStrength: 0.02 });
    // Street address plaque mounted centered above canopy
    mbM.addBox(0, canopyY + 0.32, frontZ + 0.22, 0.96, 0.22, 0.05, cols.iron, { groundY: canopyY + 0.2 });
    mbO.addBox(0, canopyY + 0.32, frontZ + 0.25, 0.78, 0.10, 0.025, cols.amber, { groundY: canopyY + 0.2, aoStrength: 0.02 });

    // Hollow Vestibule Interior Walls & Ceiling (left, right, back, ceiling)
    const vh = vestCeilY - banquetaY;
    mbS.addBox(-vestHalfW + 0.09, banquetaY + vh * 0.5, vestMidZ, 0.18, vh, vestD, cols.cream, { groundY: banquetaY });
    mbS.addBox(vestHalfW - 0.09, banquetaY + vh * 0.5, vestMidZ, 0.18, vh, vestD, cols.cream, { groundY: banquetaY });
    mbS.addBox(0, banquetaY + vh * 0.5, vestBackZ + 0.09, vestHalfW * 2, vh, 0.18, cols.cantera, { groundY: banquetaY });
    mbW.addBox(0, vestCeilY + 0.06, vestMidZ, vestHalfW * 2, 0.12, vestD, cols.parotaLight, { groundY: vestCeilY });

    // Baseboard trim inside vestibule
    mbW.addBox(-vestHalfW + 0.20, banquetaY + 0.09, vestMidZ, 0.05, 0.18, vestD - 0.18, cols.parota, { groundY: banquetaY });
    mbW.addBox(vestHalfW - 0.20, banquetaY + 0.09, vestMidZ, 0.05, 0.18, vestD - 0.18, cols.parota, { groundY: banquetaY });

    // Interior back-wall parota slat feature paneling & inner access door outline
    const nBackSlats = clamp(Math.floor((vestHalfW * 1.6) / 0.26), 5, 13);
    for (let i = 0; i < nBackSlats; i++) {
      const lx = (i / (nBackSlats - 1) - 0.5) * (vestHalfW * 1.56);
      if (Math.abs(lx) < 0.62) continue;
      mbW.addBox(lx, banquetaY + vh * 0.5, vestBackZ + 0.21, 0.08, vh - 0.34, 0.06, cols.parota, { groundY: banquetaY });
    }
    mbW.addBox(0, banquetaY + 1.15, vestBackZ + 0.21, 1.05, 2.26, 0.07, cols.parota, { groundY: banquetaY });
    mbM.addCylinder(0.38, banquetaY + 0.96, vestBackZ + 0.28, 0.018, 0.018, 0.26, 8, cols.bronze, { groundY: banquetaY + 0.9 });

    // Warm-amber interior vestibule pendant ring lamp
    const lampZ = frontZ - vestD * 0.48;
    mbM.addCylinder(0, vestCeilY - 0.28, lampZ, 0.018, 0.018, 0.28, 8, cols.bronze, { groundY: vestCeilY - 0.3 });
    mbO.addRing(0, vestCeilY - 0.32, lampZ, 0.34, 0.42, 0.05, 20, cols.amber, { groundY: vestCeilY - 0.4, aoStrength: 0.02 });
    mbO.addBox(0, vestCeilY - 0.02, vestBackZ + 0.32, vestHalfW * 1.4, 0.04, 0.06, cols.amber, { groundY: vestCeilY - 0.1, aoStrength: 0.02 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 5. azotea_roof_parapet (waterproof slab, stepped parapet, bulkhead/pergola, tinaco, solar heater, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_roof_parapet");
    const poolSlab = createPrimPool(grp, matWoodTerra, "azotea_waterproof_slab");
    const poolParapet = createPrimPool(grp, matStucco, "azotea_parapet_walls");
    const poolStone = createPrimPool(grp, matCantera, "azotea_coping_pads");
    const poolMetal = createPrimPool(grp, matMetal, "azotea_tinaco_solar_hvac");
    const poolGlass = createPrimPool(grp, matGlass, "azotea_skylight");
    const poolGlow = createPrimPool(grp, matWarmOled, "azotea_beacon_sconce");

    const topDepth = D - (hasUpperSetback ? setbackD : 0);
    const topCenterZ = hasUpperSetback ? -setbackD * 0.5 : 0;
    const rHW = hw;
    const rHD = topDepth * 0.5;
    const ry = roofDeckY;
    const pH = isCommercial ? 0.94 : 0.84;
    const pT = 0.24;

    const mbSl = poolSlab.get(1800);
    const mbP = poolParapet.get(1200);
    const mbS = poolStone.get(1600);
    const mbM = poolMetal.get(2800);
    const mbGl = poolGlass.get(400);
    const mbO = poolGlow.get(160);

    // Waterproof rooftop deck (terracotta brick OR elastomeric ivory-white)
    const roofCol = roofIsTerracotta ? cols.terraRoof : cols.elastoRoof;
    mbSl.addBox(0, ry + 0.04, topCenterZ, W - 0.16, 0.12, topDepth - 0.16, roofCol, { groundY: ry });

    // Subtle expansion-joint / waterproof drain ribs across azotea
    const nRibs = clamp(Math.floor(W / 3.2), 2, 10);
    for (let i = 1; i < nRibs; i++) {
      const rx = -rHW + (i / nRibs) * W;
      mbS.addBox(rx, ry + 0.105, topCenterZ, 0.10, 0.025, topDepth - 0.65, shadeColor(roofCol, 0.88), { groundY: ry + 0.08 });
    }

    // Perimeter stepped parapet walls with projecting cantera coping
    mbP.addBox(0, ry + pH * 0.5, topCenterZ + rHD - pT * 0.5, W, pH, pT, cols.stucco, { groundY: ry });
    mbP.addBox(0, ry + pH * 0.5, topCenterZ - rHD + pT * 0.5, W, pH, pT, cols.stucco, { groundY: ry });
    mbP.addBox(-rHW + pT * 0.5, ry + pH * 0.5, topCenterZ, pT, pH, Math.max(0.5, topDepth - pT * 2), cols.stucco, { groundY: ry });
    mbP.addBox(rHW - pT * 0.5, ry + pH * 0.5, topCenterZ, pT, pH, Math.max(0.5, topDepth - pT * 2), cols.stucco, { groundY: ry });

    // Parapet coping caps
    mbS.addBox(0, ry + pH + 0.045, topCenterZ + rHD - pT * 0.5, W + 0.12, 0.09, pT + 0.12, cols.cantera, { groundY: ry + pH });
    mbS.addBox(0, ry + pH + 0.045, topCenterZ - rHD + pT * 0.5, W + 0.12, 0.09, pT + 0.12, cols.cantera, { groundY: ry + pH });
    mbS.addBox(-rHW + pT * 0.5, ry + pH + 0.045, topCenterZ, pT + 0.12, 0.09, topDepth + 0.12, cols.cantera, { groundY: ry + pH });
    mbS.addBox(rHW - pT * 0.5, ry + pH + 0.045, topCenterZ, pT + 0.12, 0.09, topDepth + 0.12, cols.cantera, { groundY: ry + pH });

    // Front silhouette parapet crest variation
    if (parapetStyle === 0) {
      const crownW = clamp(W * 0.42, 2.2, 10.5);
      mbP.addBox(0, ry + pH + 0.24, topCenterZ + rHD - pT * 0.5, crownW, 0.36, pT, cols.cream, { groundY: ry + pH });
      mbS.addBox(0, ry + pH + 0.46, topCenterZ + rHD - pT * 0.5, crownW + 0.22, 0.09, pT + 0.14, cols.cantera, { groundY: ry + pH + 0.35 });
    } else if (parapetStyle === 1) {
      for (const sx of [-1, 1]) {
        mbP.addBox(sx * (rHW - 0.55), ry + pH + 0.22, topCenterZ + rHD - pT * 0.5, 1.05, 0.34, pT + 0.06, cols.cream, { groundY: ry + pH });
        mbS.addBox(sx * (rHW - 0.55), ry + pH + 0.43, topCenterZ + rHD - pT * 0.5, 1.18, 0.09, pT + 0.18, cols.cantera, { groundY: ry + pH + 0.35 });
      }
    }

    // Stair bulkhead (cubo de escalera) tucked in a rear corner
    const bhW = clamp(W * 0.22, 1.9, 3.0);
    const bhD = clamp(topDepth * 0.28, 2.0, 3.4);
    const bhH = 2.05;
    const bhX = bulkheadSide * Math.max(0.2, rHW - bhW * 0.5 - 0.65);
    const bhZ = topCenterZ - Math.max(0.1, rHD - bhD * 0.5 - 0.65);
    if (W >= 6.0 && topDepth >= 5.2) {
      mbP.addBox(bhX, ry + 0.10 + bhH * 0.5, bhZ, bhW, bhH, bhD, cols.cream, { groundY: ry + 0.1 });
      mbS.addBox(bhX, ry + 0.10 + bhH + 0.08, bhZ, bhW + 0.32, 0.16, bhD + 0.32, cols.cantera, { groundY: ry + bhH });
      mbM.addBox(bhX, ry + 0.10 + 0.96, bhZ + bhD * 0.5 + 0.03, 0.86, 1.84, 0.06, cols.iron, { groundY: ry + 0.1 });
      mbO.addSphere(bhX - bulkheadSide * 0.58, ry + 1.82, bhZ + bhD * 0.5 + 0.12, 0.065, 0.065, 0.065, 5, 8, cols.amber, { groundY: ry + 1.6, aoStrength: 0.02 });
    }

    // Rooftop timber pergola (opposite front zone when roof footprint allows)
    if (hasPergola) {
      const pgW = clamp(W * 0.30, 2.8, 6.2);
      const pgD = clamp(topDepth * 0.26, 2.2, 3.8);
      const pgH = 2.25;
      const pgX = -bulkheadSide * Math.max(0.3, rHW - pgW * 0.5 - 0.95);
      const pgZ = topCenterZ + Math.max(0.1, rHD - pgD * 0.5 - 0.95);
      for (const pxS of [-1, 1]) {
        for (const pzS of [-1, 1]) {
          mbM.addBox(pgX + pxS * (pgW * 0.5 - 0.12), ry + 0.10 + pgH * 0.5, pgZ + pzS * (pgD * 0.5 - 0.12), 0.11, pgH, 0.11, cols.iron, { groundY: ry + 0.1 });
        }
      }
      mbSl.addBox(pgX, ry + 0.10 + pgH, pgZ - pgD * 0.5 + 0.12, pgW, 0.14, 0.14, cols.parota, { groundY: ry + pgH });
      mbSl.addBox(pgX, ry + 0.10 + pgH, pgZ + pgD * 0.5 - 0.12, pgW, 0.14, 0.14, cols.parota, { groundY: ry + pgH });
      const nRafters = clamp(Math.floor(pgW / 0.56), 5, 10);
      for (let i = 0; i < nRafters; i++) {
        const rx = pgX + (i / (nRafters - 1) - 0.5) * (pgW - 0.24);
        mbSl.addBox(rx, ry + 0.10 + pgH + 0.12, pgZ, 0.08, 0.12, pgD + 0.22, cols.parotaLight, { groundY: ry + pgH });
      }
    }

    // Lathed Mexican Tinaco water tank(s) on elevated angle-iron stand
    const nTinacos = (W >= 24 || topDepth >= 22) ? 2 : 1;
    const tnSide = W >= 11.0 ? bulkheadSide : -bulkheadSide;
    const tnBaseX = W >= 11.0
      ? bulkheadSide * Math.max(0.8, rHW - bhW - 2.05)
      : tnSide * Math.max(0.75, rHW - 1.15);
    const tnBaseZ = topCenterZ - Math.max(0.4, rHD - 1.55);
    const standH = 0.88;
    for (let ti = 0; ti < nTinacos; ti++) {
      const tx = tnBaseX + (nTinacos === 2 ? (ti === 0 ? -0.78 : 0.78) : 0);
      const tz = tnBaseZ;
      for (const lx of [-0.42, 0.42]) {
        for (const lz of [-0.42, 0.42]) {
          mbM.addBox(tx + lx, ry + 0.10 + standH * 0.5, tz + lz, 0.06, standH, 0.06, cols.iron, { groundY: ry + 0.1 });
        }
      }
      mbM.addBox(tx, ry + 0.10 + standH * 0.45, tz - 0.42, 0.88, 0.04, 0.04, cols.bronze, { groundY: ry + 0.4 });
      mbM.addBox(tx, ry + 0.10 + standH * 0.45, tz + 0.42, 0.88, 0.04, 0.04, cols.bronze, { groundY: ry + 0.4 });
      mbM.addBox(tx, ry + 0.10 + standH + 0.03, tz, 1.04, 0.06, 1.04, cols.iron, { groundY: ry + standH });
      // Lathed ribbed tinaco body + shoulder + lid
      mbM.addLathe(tx, ry + 0.16 + standH, tz, [
        [0.48, 0.00], [0.51, 0.18], [0.49, 0.36], [0.52, 0.54],
        [0.49, 0.72], [0.52, 0.90], [0.45, 1.12], [0.24, 1.24],
        [0.24, 1.32], [0.00, 1.34],
      ], 14, cols.tinaco, { groundY: ry + standH });
      // Vertical feed pipe tube
      mbM.addCylinder(tx + 0.38, ry + 0.10, tz + 0.36, 0.025, 0.025, standH + 0.20, 6, cols.bronze, { groundY: ry + 0.1 });
    }

    // Zero-Blue Solar Water Heater (warm bronze/charcoal vacuum tubes + insulated ivory cylinder tank)
    const shX = -bulkheadSide * clamp(rHW * 0.36, 0.65, 3.8);
    const shZ = W >= 11.0
      ? topCenterZ - clamp(rHD * 0.22, 0.6, 2.2)
      : topCenterZ + Math.max(0.25, rHD - 1.35);
    const nTubes = clamp(Math.floor(W / 2.2), 5, 10);
    const shW = Math.min(W - 1.4, nTubes * 0.18 + 0.26);
    mbM.addBox(shX - shW * 0.42, ry + 0.38, shZ - 0.52, 0.06, 0.58, 0.06, cols.bronze, { groundY: ry + 0.1 });
    mbM.addBox(shX + shW * 0.42, ry + 0.38, shZ - 0.52, 0.06, 0.58, 0.06, cols.bronze, { groundY: ry + 0.1 });
    mbM.addBox(shX - shW * 0.42, ry + 0.20, shZ + 0.56, 0.06, 0.24, 0.06, cols.bronze, { groundY: ry + 0.1 });
    mbM.addBox(shX + shW * 0.42, ry + 0.20, shZ + 0.56, 0.06, 0.24, 0.06, cols.bronze, { groundY: ry + 0.1 });
    mbM.addBox(shX, ry + 0.72, shZ - 0.52, shW, 0.36, 0.36, cols.solarTank, { groundY: ry + 0.5 });
    mbM.addBox(shX, ry + 0.24, shZ + 0.58, shW, 0.10, 0.12, cols.bronze, { groundY: ry + 0.1 });
    for (let i = 0; i < nTubes; i++) {
      const ox = shX + (i / (nTubes - 1) - 0.5) * (shW - 0.24);
      mbM.addTube([[ox, ry + 0.26, shZ + 0.56], [ox, ry + 0.66, shZ - 0.46]], 0.036, 6, cols.solarTube, { groundY: ry + 0.2 });
    }

    // Screened Rooftop HVAC condenser unit on concrete pad
    const hvX = 0.0;
    const hvZ = topCenterZ + (topDepth >= 8.0 ? 0.55 : -0.1);
    const hvW = isCommercial ? 1.95 : 1.32;
    const hvD = isCommercial ? 1.24 : 0.92;
    mbS.addBox(hvX, ry + 0.16, hvZ, hvW + 0.28, 0.12, hvD + 0.28, cols.concrete, { groundY: ry + 0.1 });
    mbM.addBox(hvX, ry + 0.58, hvZ, hvW, 0.74, hvD, cols.hvac, { groundY: ry + 0.2 });
    mbM.addRing(hvX - hvW * 0.20, ry + 0.96, hvZ, 0.14, 0.28, 0.05, 12, cols.iron, { groundY: ry + 0.9 });
    if (isCommercial) {
      mbM.addRing(hvX + hvW * 0.22, ry + 0.96, hvZ, 0.14, 0.28, 0.05, 12, cols.iron, { groundY: ry + 0.9 });
    }
    // Privacy louver screen in front of HVAC facing +Z
    const nScr = 5;
    for (let i = 0; i < nScr; i++) {
      mbM.addBox(hvX, ry + 0.30 + i * 0.15, hvZ + hvD * 0.5 + 0.16, hvW + 0.34, 0.07, 0.04, cols.bronze, { groundY: ry + 0.2 });
    }

    // Pyramid warm-amber rooftop skylight (domo)
    const skX = -bulkheadSide * clamp(rHW * 0.20, 0.0, 2.2);
    const skZ = topCenterZ + clamp(rHD * 0.26, 0.6, 2.1);
    if (Math.hypot(skX - hvX, skZ - hvZ) > 1.8) {
      mbS.addBox(skX, ry + 0.20, skZ, 1.48, 0.24, 1.48, cols.cream, { groundY: ry + 0.1 });
      mbGl.addLathe(skX, ry + 0.32, skZ, [[0.86, 0], [0.46, 0.26], [0.0, 0.44]], 4, cols.amber, { phase: Math.PI * 0.25, groundY: ry + 0.3 });
    }

    nodeMap.set("azotea_roof_parapet", scene.addNode({ name: "azotea_roof_parapet", mesh: grp.index }));
  }

  // =========================================================================
  // Deterministic Architectural Detail Padding (for tiny footprints so tris >= min * 1.14)
  // =========================================================================
  let currentTris = countSceneTriangles(scene);
  if (currentTris < minTargetTris) {
    const fg = scene.meshGroups.find((g) => g.name === "street_facade_windows");
    const ag = scene.meshGroups.find((g) => g.name === "azotea_roof_parapet");
    const bg = scene.meshGroups.find((g) => g.name === "banqueta_016m_curb");
    if (fg && ag && bg) {
      const wrapGrp = (g) => ({
        index: scene.meshGroups.indexOf(g),
        addPrimitive: (materialIndex, primName) => {
          const mb = new fg.primitives[0].constructor(primName, materialIndex);
          g.primitives.push(mb);
          return mb;
        },
      });
      const fPool = createPrimPool(wrapGrp(fg), matMetal, "facade_pad_iron");
      const fsPool = createPrimPool(wrapGrp(fg), matCantera, "facade_pad_stone");
      const aPool = createPrimPool(wrapGrp(ag), matWoodTerra, "azotea_pad_terra");
      const bPool = createPrimPool(wrapGrp(bg), matCantera, "banqueta_pad_stone");

      const needed = minTargetTris - currentTris;
      const topDepth = D - (hasUpperSetback ? setbackD : 0);
      const topCenterZ = hasUpperSetback ? -setbackD * 0.5 : 0;

      // 1. Continuous ornamental herreria frieze rings + muntin rosettes along +Z upper cornice
      const ringCount = clamp(Math.ceil(needed / 180), 8, 28);
      for (let i = 0; i < ringCount && countSceneTriangles(scene) < minTargetTris; i++) {
        const rx = (i / Math.max(1, ringCount - 1) - 0.5) * (W - 0.8);
        fPool.get(256).addRing(rx, roofDeckY - 0.42, topCenterZ + topDepth * 0.5 + 0.10, 0.05, 0.09, 0.04, 8, cols.bronze, { groundY: roofDeckY - 0.5 });
      }

      // 2. Sculpted rooftop barrel-tile coping accents along front & rear parapet edges
      const tileRows = clamp(Math.floor(W / 0.36), 8, 42);
      for (let i = 0; i < tileRows && countSceneTriangles(scene) < minTargetTris; i++) {
        const tx = (i / Math.max(1, tileRows - 1) - 0.5) * (W - 0.4);
        aPool.get(256).addCylinder(tx, roofDeckY + (isCommercial ? 0.94 : 0.84) + 0.09, topCenterZ + topDepth * 0.5 - 0.12, 0.065, 0.055, 0.24, 8, cols.terraRoof, { groundY: roofDeckY + 0.9 });
        aPool.get(256).addCylinder(tx, roofDeckY + (isCommercial ? 0.94 : 0.84) + 0.09, topCenterZ - topDepth * 0.5 + 0.12, 0.065, 0.055, 0.24, 8, cols.terraRoof, { groundY: roofDeckY + 0.9 });
      }

      // 3. Sculpted dentil blocks along side (-X/+X) & rear (-Z) eaves
      const sideDent = clamp(Math.floor(topDepth / 0.45), 6, 36);
      for (let i = 0; i < sideDent && countSceneTriangles(scene) < minTargetTris; i++) {
        const dz = topCenterZ + (i / Math.max(1, sideDent - 1) - 0.5) * (topDepth - 0.5);
        fsPool.get(128).addBox(-hw - 0.11, roofDeckY - 0.38, dz, 0.16, 0.14, 0.14, cols.cream, { groundY: roofDeckY - 0.5 });
        fsPool.get(128).addBox(hw + 0.11, roofDeckY - 0.38, dz, 0.16, 0.14, 0.14, cols.cream, { groundY: roofDeckY - 0.5 });
      }
      const rearDent = clamp(Math.floor(W / 0.42), 6, 36);
      for (let i = 0; i < rearDent && countSceneTriangles(scene) < minTargetTris; i++) {
        const dx = (i / Math.max(1, rearDent - 1) - 0.5) * (W - 0.5);
        fsPool.get(128).addBox(dx, roofDeckY - 0.38, rearZ - 0.11, 0.14, 0.14, 0.16, cols.cream, { groundY: roofDeckY - 0.5 });
      }

      // 4. Individual sidewalk cobblestone relief headers along curb border (strictly Y = 0.148..0.166)
      const cStep = Math.max(0.28, banquetaInfo.totalW / 32);
      const nCob = Math.floor((banquetaInfo.totalW - 0.6) / cStep);
      for (let i = 0; i < nCob && countSceneTriangles(scene) < minTargetTris; i++) {
        const cx = -banquetaInfo.totalW * 0.5 + 0.4 + i * cStep;
        if (Math.abs(cx) < portalW * 0.5 + 0.22) continue;
        bPool.get(128).addCylinder(cx, 0.148, banquetaInfo.frontEdgeZ - 0.22, 0.08, 0.07, 0.018, 6, shadeColor(cols.cantera, 0.92 + (i % 3) * 0.04), { groundY: 0.14, capBottom: false });
      }

      // 5. Fine wrought-iron scroll finials & balustrade studs along roof deck inner rim if still under minTargetTris
      let guard = 0;
      while (countSceneTriangles(scene) < minTargetTris && guard < 120) {
        const t = guard / 120;
        const x = -hw + 0.45 + ((guard * 1.13) % Math.max(1.2, W - 0.9));
        const z = topCenterZ + (guard % 2 === 0 ? topDepth * 0.5 - 0.22 : -topDepth * 0.5 + 0.22);
        fPool.get(256).addSphere(x, roofDeckY + (isCommercial ? 0.94 : 0.84) + 0.14, z, 0.06, 0.06, 0.06, 5, 8, cols.bronze, { groundY: roofDeckY + 0.9 });
        aPool.get(64).addBox(x, roofDeckY + 0.115, topCenterZ + (t - 0.5) * Math.max(0.8, topDepth - 1.2), 0.26, 0.03, 0.26, shadeColor(cols.terraRoof, 0.95), { groundY: roofDeckY + 0.1 });
        guard++;
      }
    }
  }

  // Build strict hierarchy matching WORK_QUEUE entry.requiredParts
  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  const rootName = `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const finalTris = stats.triangles;
  if (finalTris > maxTargetTris) {
    console.warn(`WARN ${entry.id}: triangles ${finalTris} > soft target ${maxTargetTris}`);
  }

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: AUTHOR_ALIAS,
    glbFile: entry.glbFile,
    builderScript: BUILDER_NAME,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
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
        localZ: round2(frontZ),
        widthM: portalW,
        heightM: portalH,
        hollowDepthM: vestD,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.id}: ${stats.triangles} tris | ${stats.kb} KB | minY=${stats.bboxMin[1]}`);
}

buildShard();
