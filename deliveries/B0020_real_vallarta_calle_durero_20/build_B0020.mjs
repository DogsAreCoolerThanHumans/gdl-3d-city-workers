#!/usr/bin/env node
/**
 * Procedural Wave-10 Guadalajara block shard builder: B0020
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

const SHARD_ID = "B0020";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "../..");

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0 || 1;
}

function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeHex(hex, fallback = "#D8914E") {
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
  let cur = null;
  return {
    get(estVerts = 256) {
      if (!cur || cur.vertexCount + estVerts > maxVerts) {
        cur = grp.addPrimitive(matIdx, `${baseName}_p${prims.length}`);
        prims.push(cur);
      }
      return cur;
    },
    get all() {
      return prims;
    },
  };
}

function loadEntry() {
  const qPath = path.join(REPO_ROOT, "WORK_QUEUE.json");
  const raw = JSON.parse(fs.readFileSync(qPath, "utf8"));
  const arr = Array.isArray(raw) ? raw : (raw.shards || raw.items || raw.entries || Object.values(raw));
  const entry = arr.find((e) => e && e.id === SHARD_ID);
  if (!entry) {
    throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function addFramedWindow(poolWall, poolTrim, poolGlass, poolIron, opts) {
  const {
    cx, cy, cz, w, h, side,
    frameDepth = 0.22,
    frameThick = 0.11,
    mullionsX = 1,
    mullionsY = 1,
    hasBalcony = false,
    balconyDepth = 0.72,
    hasShutters = false,
    trimCol, glassCol, ironCol, sillCol, accentCol,
  } = opts;

  const isX = side === "+X" || side === "-X";
  const dir = (side === "+Z" || side === "+X") ? 1 : -1;

  const boxAt = (mb, u, v, n, su, sv, sn, col, extra = {}) => {
    if (isX) {
      mb.addBox(cx + dir * n, cy + v, cz + u, sn, sv, su, col, extra);
    } else {
      mb.addBox(cx + u, cy + v, cz + dir * n, su, sv, sn, col, extra);
    }
  };

  // Recessed dark bronze glass pane
  const mGlass = poolGlass.get(32);
  boxAt(mGlass, 0, 0, -0.06, w - frameThick * 1.4, h - frameThick * 1.4, 0.05, glassCol, { aoStrength: 0.22 });

  // Outer perimeter jambs, lintel, sill
  const mTrim = poolTrim.get(320);
  const hw = w * 0.5;
  const hh = h * 0.5;
  boxAt(mTrim, -hw + frameThick * 0.5, 0, frameDepth * 0.15, frameThick, h, frameDepth, trimCol);
  boxAt(mTrim, hw - frameThick * 0.5, 0, frameDepth * 0.15, frameThick, h, frameDepth, trimCol);
  boxAt(mTrim, 0, hh - frameThick * 0.5, frameDepth * 0.18, w + 0.14, frameThick * 1.25, frameDepth + 0.06, trimCol);
  // Moulded crowning cornice above window
  boxAt(mTrim, 0, hh + 0.10, frameDepth * 0.34, w + 0.28, 0.11, frameDepth + 0.16, shadeColor(trimCol, 1.04));
  // Projecting sill
  boxAt(mTrim, 0, -hh - 0.04, frameDepth * 0.38, w + 0.22, 0.10, frameDepth + 0.18, sillCol);
  // Corbel brackets under sill
  if (w >= 1.35) {
    boxAt(mTrim, -hw + 0.18, -hh - 0.14, frameDepth * 0.26, 0.10, 0.14, 0.16, sillCol);
    boxAt(mTrim, hw - 0.18, -hh - 0.14, frameDepth * 0.26, 0.10, 0.14, 0.16, sillCol);
  }

  // Mullions / transoms
  const mIron = poolIron.get(360);
  for (let i = 1; i <= mullionsX; i++) {
    const ux = -hw + frameThick + ((w - frameThick * 2) * i) / (mullionsX + 1);
    boxAt(mIron, ux, 0, -0.01, 0.045, h - frameThick * 2, 0.07, ironCol);
  }
  for (let j = 1; j <= mullionsY; j++) {
    const vy = -hh + frameThick + ((h - frameThick * 2) * j) / (mullionsY + 1);
    boxAt(mIron, 0, vy, -0.01, w - frameThick * 2, 0.045, 0.07, ironCol);
  }

  // Optional vertical timber/accent side shutters or sun-fins
  if (hasShutters && accentCol) {
    const mWall = poolWall.get(120);
    const finW = 0.06;
    const finD = 0.26;
    boxAt(mWall, -hw - 0.10, 0, finD * 0.45, finW, h + 0.06, finD, accentCol);
    boxAt(mWall, hw + 0.10, 0, finD * 0.45, finW, h + 0.06, finD, accentCol);
  }

  // Optional wrought-iron herreria balcony
  if (hasBalcony) {
    const bw = w + 0.56;
    const slabH = 0.13;
    const railH = 0.96;
    const slabY = -hh - slabH * 0.5 - 0.02;
    const bTrim = poolTrim.get(180);
    boxAt(bTrim, 0, slabY, balconyDepth * 0.5, bw, slabH, balconyDepth, sillCol);
    // Support corbels under balcony slab
    boxAt(bTrim, -bw * 0.36, slabY - 0.14, balconyDepth * 0.34, 0.12, 0.22, balconyDepth * 0.65, shadeColor(sillCol, 0.94));
    boxAt(bTrim, bw * 0.36, slabY - 0.14, balconyDepth * 0.34, 0.12, 0.22, balconyDepth * 0.65, shadeColor(sillCol, 0.94));

    const bIron = poolIron.get(800);
    const ry0 = -hh - 0.02;
    const ryTop = ry0 + railH;
    // Top and bottom rails (front + sides)
    boxAt(bIron, 0, ryTop, balconyDepth - 0.05, bw - 0.04, 0.05, 0.06, ironCol);
    boxAt(bIron, 0, ry0 + 0.10, balconyDepth - 0.05, bw - 0.04, 0.035, 0.04, ironCol);
    boxAt(bIron, -bw * 0.5 + 0.04, ryTop, balconyDepth * 0.5, 0.05, 0.05, balconyDepth, ironCol);
    boxAt(bIron, bw * 0.5 - 0.04, ryTop, balconyDepth * 0.5, 0.05, 0.05, balconyDepth, ironCol);
    boxAt(bIron, -bw * 0.5 + 0.04, ry0 + 0.10, balconyDepth * 0.5, 0.04, 0.035, balconyDepth, ironCol);
    boxAt(bIron, bw * 0.5 - 0.04, ry0 + 0.10, balconyDepth * 0.5, 0.04, 0.035, balconyDepth, ironCol);

    // Balusters along front
    const nBal = Math.max(6, Math.round(bw / 0.16));
    for (let i = 0; i <= nBal; i++) {
      const ux = -bw * 0.5 + 0.06 + ((bw - 0.12) * i) / nBal;
      const thick = (i === 0 || i === nBal || i % 4 === 0) ? 0.042 : 0.026;
      boxAt(bIron, ux, ry0 + railH * 0.5, balconyDepth - 0.05, thick, railH, thick, ironCol);
    }
    // Side balusters
    const nSide = Math.max(3, Math.round(balconyDepth / 0.2));
    for (let i = 1; i < nSide; i++) {
      const nz = (balconyDepth * i) / nSide;
      boxAt(bIron, -bw * 0.5 + 0.04, ry0 + railH * 0.5, nz, 0.026, railH, 0.026, ironCol);
      boxAt(bIron, bw * 0.5 - 0.04, ry0 + railH * 0.5, nz, 0.026, railH, 0.026, ironCol);
    }
    // Decorative horizontal mid-bar
    boxAt(bIron, 0, ry0 + railH * 0.78, balconyDepth - 0.05, bw - 0.06, 0.03, 0.03, ironCol);
  }
}

function build() {
  const entry = loadEntry();
  const rng = mulberry32(hashSeed(entry.id));

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const floors = Math.max(1, Math.round(entry.floors || 2));
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const isCommercial = String(entry.architecturalStyle || "").toLowerCase().includes("comercial");

  // Palette sanitization (Zero-Blue OLED)
  const rawPal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const p0 = sanitizeHex(rawPal[0], "#A89882");
  const p1 = sanitizeHex(rawPal[1], "#EFE6DA");
  const p2 = sanitizeHex(rawPal[2], "#C88A5A");
  const p3 = sanitizeHex(rawPal[3], "#D8C6AE");
  const p4 = sanitizeHex(rawPal[4], "#4E4239");
  const accentHex = sanitizeHex(entry.uiAccentHex, "#FF6B00");

  const cStucco = hexToLinear(p0);
  const cLight = hexToLinear(p1);
  const cTerracotta = hexToLinear(p2);
  const cCantera = hexToLinear(p3);
  const cIron = hexToLinear(p4);
  const cAccent = hexToLinear(accentHex);
  const cConcrete = hexToLinear("#9A958C");
  const cCurb = hexToLinear("#B6B0A6");
  const cSoil = hexToLinear("#4D3B2A");
  const cTrunk = hexToLinear("#4A3525");
  const cFoliage = hexToLinear(rng() > 0.5 ? "#355E3B" : "#2D6A4F");
  const cGlass = hexToLinear("#2A241E");
  const cWarmGlow = hexToLinear("#FFB74D");
  const cAzotea = hexToLinear(isCommercial ? "#CFC8BC" : "#B56A4A");
  const cPlinth = hexToLinear("#63594F");
  const cTinaco = hexToLinear("#3B3530");
  const cMetal = hexToLinear("#5C564F");
  const cBronze = hexToLinear("#7A5230");
  const cTileFloor = hexToLinear("#C9B7A2");

  const scene = new GltfSceneBuilder(`${entry.id}_Scene`);
  const matStucco = scene.addMaterial("Mat_Stucco", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const matCantera = scene.addMaterial("Mat_Cantera", { roughnessFactor: 0.80, metallicFactor: 0.04 });
  const matConcrete = scene.addMaterial("Mat_Concrete", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const matIron = scene.addMaterial("Mat_Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const matGlass = scene.addMaterial("Mat_Bronze_Glass", { roughnessFactor: 0.14, metallicFactor: 0.35 });
  const matWood = scene.addMaterial("Mat_Timber_Accent", { roughnessFactor: 0.72, metallicFactor: 0.04 });
  const matFoliage = scene.addMaterial("Mat_Foliage", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const matRoof = scene.addMaterial("Mat_Azotea_Waterproof", { roughnessFactor: 0.84, metallicFactor: 0.03 });
  const matWarmGlow = scene.addMaterial("Mat_Warm_Amber_Sconce", {
    roughnessFactor: 0.30,
    metallicFactor: 0.05,
    emissiveFactor: [0.95, 0.56, 0.18],
  });

  // Portal / entrance geometry
  const curbH = 0.16;
  const frontZ = halfD;
  const sidewalkD = isCommercial ? 2.45 : 2.10;
  const sideApronW = 0.90;
  const portalW = W < 6.8 ? Math.max(2.6, Math.min(2.8, W * 0.44)) : clamp(W * 0.20, 2.8, 3.6);
  const floorH = (H - curbH) / floors;
  const portalH = clamp(floorH * 0.90, 3.2, 3.65);
  const vestD = Math.min(4.8, D * 0.45);
  const wallT = 0.42;

  // ---------------------------------------------------------------------------
  // 1) banqueta_016m_curb
  // ---------------------------------------------------------------------------
  const grpBanqueta = scene.createMeshGroup("banqueta_016m_curb");
  const bpConc = createPrimPool(grpBanqueta, matConcrete, "banq_conc");
  const bpCantera = createPrimPool(grpBanqueta, matCantera, "banq_stone");
  const bpIron = createPrimPool(grpBanqueta, matIron, "banq_iron");
  const bpFol = createPrimPool(grpBanqueta, matFoliage, "banq_fol");
  const bpWood = createPrimPool(grpBanqueta, matWood, "banq_trunk");
  const bpGlow = createPrimPool(grpBanqueta, matWarmGlow, "banq_glow");

  // Main continuous 0.16m raised sidewalk along +Z front (base at Y = 0.000)
  const swW = W + sideApronW * 2;
  const swCz = frontZ + sidewalkD * 0.5;
  bpConc.get(40).addBox(0, curbH * 0.5, swCz, swW, curbH, sidewalkD, cConcrete, { aoStrength: 0.28 });

  // Subtle side aprons along +X and -X flanking the building base
  bpConc.get(80).addBox(halfW + sideApronW * 0.5, curbH * 0.5, 0, sideApronW, curbH, D, shadeColor(cConcrete, 0.97));
  bpConc.get(80).addBox(-halfW - sideApronW * 0.5, curbH * 0.5, 0, sideApronW, curbH, D, shadeColor(cConcrete, 0.97));

  // Beveled granite curb edge along +Z street face
  const curbZ = frontZ + sidewalkD;
  const nCurbSegs = Math.max(4, Math.round(swW / 2.2));
  const segW = swW / nCurbSegs;
  for (let i = 0; i < nCurbSegs; i++) {
    const x = -swW * 0.5 + (i + 0.5) * segW;
    const isEntryRamp = Math.abs(x) < portalW * 0.58;
    const ch = isEntryRamp ? 0.08 : curbH + 0.025;
    bpCantera.get(32).addBox(x, ch * 0.5, curbZ - 0.10, segW - 0.04, ch, 0.24, shadeColor(cCurb, isEntryRamp ? 0.92 : 1.0));
  }

  // Sidewalk expansion joint scoring strips
  const nJoints = Math.max(3, Math.round(swW / 1.8));
  for (let i = 1; i < nJoints; i++) {
    const jx = -swW * 0.5 + (swW * i) / nJoints;
    bpCantera.get(24).addBox(jx, curbH + 0.008, swCz, 0.04, 0.016, sidewalkD - 0.28, shadeColor(cConcrete, 0.80));
  }

  // Recessed entry paving mat aligned with entrance_main
  bpCantera.get(40).addBox(0, curbH + 0.012, frontZ + sidewalkD * 0.48, portalW + 0.8, 0.024, sidewalkD - 0.20, shadeColor(cCantera, 0.95));

  // Off-asphalt planter pits + sculpted trees/shrubs strictly outside entrance lane
  const clearHalf = portalW * 0.5 + 1.45;
  const sideAvail = halfW - clearHalf;
  if (sideAvail >= 0.7) {
    const planterPositions = [];
    if (sideAvail >= 3.2 && W >= 16) {
      planterPositions.push(-halfW + 1.25, -clearHalf - 0.9, clearHalf + 0.9, halfW - 1.25);
    } else {
      planterPositions.push(-halfW + Math.min(1.1, sideAvail * 0.45), halfW - Math.min(1.1, sideAvail * 0.45));
    }
    const planterZ = frontZ + sidewalkD - 0.78;
    for (let pi = 0; pi < planterPositions.length; pi++) {
      const px = planterPositions[pi];
      const pw = Math.min(1.32, Math.max(0.95, sideAvail * 0.8));
      const pd = 1.08;
      // Planter curb stone border
      bpCantera.get(160).addBox(px, curbH + 0.09, planterZ + pd * 0.5 - 0.06, pw, 0.18, 0.12, cCurb);
      bpCantera.get(160).addBox(px, curbH + 0.09, planterZ - pd * 0.5 + 0.06, pw, 0.18, 0.12, cCurb);
      bpCantera.get(160).addBox(px - pw * 0.5 + 0.06, curbH + 0.09, planterZ, 0.12, 0.18, pd, cCurb);
      bpCantera.get(160).addBox(px + pw * 0.5 - 0.06, curbH + 0.09, planterZ, 0.12, 0.18, pd, cCurb);
      // Soil bed
      bpWood.get(32).addBox(px, curbH + 0.05, planterZ, pw - 0.20, 0.10, pd - 0.20, cSoil);
      // Sculpted tree (only on wider buildings so canopy never clips narrow facade)
      if (W >= 9.0 && pi % 2 === 0) {
        const treeH = 3.8 + rng() * 1.4;
        const mTmp = bpFol.get(1800);
        mTmp.addTreeCluster(px, curbH + 0.10, planterZ, 1, 0.0, treeH, cTrunk, cFoliage, {
          seed: hashSeed(entry.id) + pi * 97,
          trunkSegs: 8,
          canopyLatSegs: 7,
          canopyLonSegs: 10,
        });
      } else {
        // Manicured Guadalajara shrub cluster
        const mbShrub = bpFol.get(900);
        mbShrub.addSphere(px, curbH + 0.44, planterZ, pw * 0.34, 0.31, pd * 0.32, 8, 12, shadeColor(cFoliage, 0.96));
        mbShrub.addSphere(px + 0.18, curbH + 0.35, planterZ - 0.12, 0.22, 0.21, 0.22, 7, 10, shadeColor(cFoliage, 1.08));
        mbShrub.addSphere(px - 0.18, curbH + 0.36, planterZ + 0.10, 0.20, 0.20, 0.20, 7, 10, shadeColor(cFoliage, 0.88));
        mbShrub.addSphere(px, curbH + 0.62, planterZ + 0.02, 0.18, 0.16, 0.18, 6, 9, shadeColor(cFoliage, 1.12));
      }
    }
  } else {
    // Narrow lot (e.g. 6.4m): sculpted flanking urn planters with lush topiary shrubs
    const pz = frontZ + sidewalkD - 0.65;
    const urnProf = [
      [0.0, 0.0], [0.22, 0.0], [0.24, 0.06], [0.16, 0.12],
      [0.28, 0.28], [0.34, 0.44], [0.38, 0.50], [0.30, 0.50], [0.0, 0.44],
    ];
    for (const sgn of [-1, 1]) {
      const px = sgn * (halfW - 0.48);
      bpCantera.get(380).addLathe(px, curbH, pz, urnProf, 16, cCurb);
      bpWood.get(32).addBox(px, curbH + 0.46, pz, 0.42, 0.06, 0.42, cSoil);
      const mbTop = bpFol.get(1800);
      mbTop.addCylinder(px, curbH + 0.46, pz, 0.04, 0.03, 0.32, 8, cTrunk);
      mbTop.addSphere(px, curbH + 0.90, pz, 0.30, 0.30, 0.30, 10, 14, cFoliage);
      mbTop.addSphere(px + 0.16, curbH + 0.78, pz + 0.10, 0.18, 0.18, 0.18, 8, 10, shadeColor(cFoliage, 1.08));
      mbTop.addSphere(px - 0.16, curbH + 0.78, pz - 0.10, 0.18, 0.18, 0.18, 8, 10, shadeColor(cFoliage, 0.90));
      mbTop.addSphere(px, curbH + 1.18, pz, 0.16, 0.18, 0.16, 8, 10, shadeColor(cFoliage, 1.12));
    }
  }

  // Pedestrian bollards flanking entrance apron
  const bolX = portalW * 0.5 + 0.68;
  for (const sgn of [-1, 1]) {
    const bx = sgn * bolX;
    const bz = curbZ - 0.34;
    bpIron.get(120).addCylinder(bx, curbH, bz, 0.08, 0.068, 0.86, 10, cIron);
    bpIron.get(60).addCylinder(bx, curbH + 0.86, bz, 0.082, 0.04, 0.06, 10, cBronze);
    bpGlow.get(40).addCylinder(bx, curbH + 0.72, bz, 0.072, 0.072, 0.08, 8, cWarmGlow);
  }

  // Warm-amber streetlamp on the side edge of wider blocks
  if (W >= 10.0) {
    const lx = halfW + sideApronW * 0.35 - 0.35;
    const lz = curbZ - 0.42;
    bpIron.get(120).addCylinder(lx, curbH, lz, 0.11, 0.085, 0.65, 10, cIron);
    bpIron.get(120).addCylinder(lx, curbH + 0.65, lz, 0.065, 0.045, 3.15, 8, cIron);
    bpIron.get(60).addBox(lx, curbH + 3.82, lz - 0.18, 0.10, 0.08, 0.48, cIron);
    bpIron.get(60).addCylinder(lx, curbH + 3.66, lz - 0.38, 0.22, 0.09, 0.18, 10, cIron);
    bpGlow.get(40).addSphere(lx, curbH + 3.58, lz - 0.38, 0.12, 0.14, 0.12, 5, 7, cWarmGlow);
  }

  // ---------------------------------------------------------------------------
  // 2) primary_building_mass
  // ---------------------------------------------------------------------------
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const mpStucco = createPrimPool(grpMass, matStucco, "mass_stucco");
  const mpCantera = createPrimPool(grpMass, matCantera, "mass_cantera");
  const mpWood = createPrimPool(grpMass, matWood, "mass_accent");
  const mpPlinth = createPrimPool(grpMass, matConcrete, "mass_plinth");

  // Ground floor height starts at curbH = 0.16, solid plinth foundation grounded at Y = 0.000
  const gfH = floorH;
  const gfY0 = curbH;
  const gfCy = gfY0 + gfH * 0.5;
  const upperY0 = curbH + gfH;
  const upperH = H - upperY0;

  // Rear / core mass behind vestibule depth so doorway cutout stays genuinely hollow!
  const coreD = Math.max(2.0, D - vestD);
  const coreCz = -halfD + coreD * 0.5;
  mpStucco.get(32).addBox(0, H * 0.5, coreCz, W, H, coreD, cStucco);

  // Side walls framing the vestibule zone (ground floor)
  const leftBayW = halfW - portalW * 0.5;
  const frontZoneCz = frontZ - vestD * 0.5;
  const sideCoreCx = portalW * 0.5 + leftBayW * 0.5;

  // Left & right solid ground-floor wings flanking the hollow vestibule
  mpStucco.get(32).addBox(-sideCoreCx, gfCy, frontZoneCz, leftBayW, gfH, vestD, cStucco);
  mpStucco.get(32).addBox(sideCoreCx, gfCy, frontZoneCz, leftBayW, gfH, vestD, cStucco);

  // Ground-floor plinth base dado (grounded at Y = 0.000!) around front wings, sides, and rear
  const plinthH = 0.88;
  mpPlinth.get(32).addBox(-sideCoreCx, plinthH * 0.5, frontZ + 0.03, leftBayW + 0.06, plinthH, 0.12, cPlinth);
  mpPlinth.get(32).addBox(sideCoreCx, plinthH * 0.5, frontZ + 0.03, leftBayW + 0.06, plinthH, 0.12, cPlinth);
  mpPlinth.get(32).addBox(-halfW - 0.02, plinthH * 0.5, 0, 0.10, plinthH, D + 0.04, cPlinth);
  mpPlinth.get(32).addBox(halfW + 0.02, plinthH * 0.5, 0, 0.10, plinthH, D + 0.04, cPlinth);
  mpPlinth.get(32).addBox(0, plinthH * 0.5, -halfD - 0.02, W + 0.04, plinthH, 0.10, cPlinth);

  // Upper lintel / spandrel directly above entrance_main doorway cutout (never blocking Y < curbH + portalH!)
  const lintelBotY = curbH + portalH;
  const lintelH = Math.max(0.25, upperY0 - lintelBotY);
  mpStucco.get(32).addBox(0, lintelBotY + lintelH * 0.5, frontZ - wallT * 0.5, portalW, lintelH, wallT, cStucco);

  // Upper floor continuous mass above vestibule (Y from upperY0 to H)
  const frontSetback = isCommercial ? 0.0 : (rng() > 0.45 ? 0.25 : 0.0);
  const upperD = vestD - frontSetback;
  const upperCz = coreCz + coreD * 0.5 + upperD * 0.5;
  mpStucco.get(32).addBox(0, upperY0 + upperH * 0.5, upperCz, W, upperH, upperD, shadeColor(cStucco, 1.03));

  // Decorative stepped modernista projection wing or vertical accent band
  if (W >= 12.0) {
    const wingW = clamp(W * 0.24, 2.8, 5.2);
    const wingSgn = rng() > 0.5 ? 1 : -1;
    const wingCx = wingSgn * (halfW - wingW * 0.5 - 0.2);
    mpWood.get(32).addBox(wingCx, upperY0 + upperH * 0.5, frontZ - frontSetback + 0.14, wingW, upperH - 0.18, 0.28, shadeColor(cTerracotta, 0.94));
    // Vertical timber slat rhythm on accent wing
    const nSlats = Math.max(4, Math.floor(wingW / 0.55));
    for (let i = 0; i < nSlats; i++) {
      const sx = wingCx - wingW * 0.45 + ((wingW * 0.9) * i) / Math.max(1, nSlats - 1);
      mpCantera.get(32).addBox(sx, upperY0 + upperH * 0.5, frontZ - frontSetback + 0.30, 0.09, upperH - 0.28, 0.12, cAccent);
    }
  }

  // Stringcourse / cornice bands separating ground floor and upper floors (SPLIT around doorway if low!)
  const bandY = upperY0;
  mpCantera.get(32).addBox(0, bandY, frontZ - frontSetback * 0.5 + 0.14, W + 0.34, 0.24, 0.36, cCantera);
  mpCantera.get(32).addBox(-halfW - 0.10, bandY, 0, 0.24, 0.22, D + 0.20, cCantera);
  mpCantera.get(32).addBox(halfW + 0.10, bandY, 0, 0.24, 0.22, D + 0.20, cCantera);
  mpCantera.get(32).addBox(0, bandY, -halfD - 0.10, W + 0.24, 0.22, 0.24, cCantera);

  // Corner cantera pilasters rising from ground to roofline
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pz = sz > 0 ? frontZ - 0.12 : -halfD + 0.12;
      mpCantera.get(32).addBox(sx * (halfW - 0.08), H * 0.5, pz, 0.48, H, 0.48, cCantera);
    }
  }

  // Ground-floor base molding cap
  mpCantera.get(32).addBox(-sideCoreCx, plinthH + 0.05, frontZ + 0.05, leftBayW + 0.10, 0.10, 0.16, cLight);
  mpCantera.get(32).addBox(sideCoreCx, plinthH + 0.05, frontZ + 0.05, leftBayW + 0.10, 0.10, 0.16, cLight);

  // ---------------------------------------------------------------------------
  // 3) street_facade_windows
  // ---------------------------------------------------------------------------
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const wpWall = createPrimPool(grpWin, matWood, "win_wall");
  const wpTrim = createPrimPool(grpWin, matCantera, "win_trim");
  const wpGlass = createPrimPool(grpWin, matGlass, "win_glass");
  const wpIron = createPrimPool(grpWin, matIron, "win_iron");

  const upperFacadeZ = frontZ - frontSetback;

  // Ground-floor windows flanking entrance_main on +Z
  if (leftBayW >= 1.55) {
    const nSideBays = Math.max(1, Math.floor((leftBayW - 0.8) / 2.85));
    const baySpan = (leftBayW - 0.9) / nSideBays;
    const winW = clamp(baySpan * 0.62, 1.05, isCommercial ? 2.45 : 1.75);
    const winH = isCommercial ? clamp(gfH * 0.62, 1.85, 2.55) : clamp(gfH * 0.48, 1.45, 1.95);
    const winCy = curbH + (isCommercial ? winH * 0.5 + 0.52 : gfH * 0.54);
    for (const sgn of [-1, 1]) {
      for (let i = 0; i < nSideBays; i++) {
        const cx = sgn * (portalW * 0.5 + 0.45 + (i + 0.5) * baySpan);
        addFramedWindow(wpWall, wpTrim, wpGlass, wpIron, {
          cx, cy: winCy, cz: frontZ, w: winW, h: winH, side: "+Z",
          mullionsX: isCommercial ? 2 : 1,
          mullionsY: isCommercial ? 1 : 1,
          hasBalcony: false,
          hasShutters: !isCommercial && winW < 1.9,
          trimCol: cLight, glassCol: cGlass, ironCol: cIron, sillCol: cCantera, accentCol: cTerracotta,
        });
      }
    }
  }

  // Upper-floor street facade windows + wrought-iron herreria balconies on +Z
  const nUpBays = clamp(Math.floor((W - 1.2) / (isCommercial ? 2.6 : 2.9)), 1, 9);
  const upSpan = (W - 1.6) / nUpBays;
  const upWinW = clamp(upSpan * 0.58, 1.25, isCommercial ? 2.15 : 1.85);
  const upWinH = clamp(upperH * 0.54, 1.65, 2.25);
  const upCy = upperY0 + upperH * 0.50;
  for (let i = 0; i < nUpBays; i++) {
    const cx = -halfW + 0.8 + (i + 0.5) * upSpan;
    addFramedWindow(wpWall, wpTrim, wpGlass, wpIron, {
      cx, cy: upCy, cz: upperFacadeZ, w: upWinW, h: upWinH, side: "+Z",
      mullionsX: 1,
      mullionsY: isCommercial ? 1 : 2,
      hasBalcony: !isCommercial || (i % 2 === 0),
      balconyDepth: isCommercial ? 0.55 : 0.78,
      hasShutters: !isCommercial,
      trimCol: cLight, glassCol: cGlass, ironCol: cIron, sillCol: cCantera, accentCol: cTerracotta,
    });
  }

  // Side (+X, -X) recessed windows scaled to depthZ
  const nDepthBays = clamp(Math.floor((D - 4.0) / 4.8), 1, 8);
  const depthSpan = (D - 3.6) / nDepthBays;
  for (const side of ["+X", "-X"]) {
    const sx = side === "+X" ? halfW : -halfW;
    for (let i = 0; i < nDepthBays; i++) {
      const cz = -halfD + 1.8 + (i + 0.5) * depthSpan;
      // Upper floor side window
      addFramedWindow(wpWall, wpTrim, wpGlass, wpIron, {
        cx: sx, cy: upCy, cz, w: 1.50, h: 1.65, side,
        mullionsX: 1, mullionsY: 1,
        hasBalcony: false,
        hasShutters: false,
        trimCol: cLight, glassCol: cGlass, ironCol: cIron, sillCol: cCantera, accentCol: cTerracotta,
      });
      // Ground floor side window (avoid front vestibule zone)
      if (cz < frontZ - vestD - 0.8 && i % 2 === 0) {
        addFramedWindow(wpWall, wpTrim, wpGlass, wpIron, {
          cx: sx, cy: curbH + gfH * 0.54, cz, w: 1.35, h: 1.45, side,
          mullionsX: 1, mullionsY: 1,
          hasBalcony: false,
          hasShutters: false,
          trimCol: cLight, glassCol: cGlass, ironCol: cIron, sillCol: cCantera, accentCol: cTerracotta,
        });
      }
    }
  }

  // Rear (-Z) upper floor windows
  const nRearBays = clamp(Math.floor((W - 2.0) / 4.2), 1, 5);
  const rearSpan = (W - 2.4) / nRearBays;
  for (let i = 0; i < nRearBays; i++) {
    const cx = -halfW + 1.2 + (i + 0.5) * rearSpan;
    addFramedWindow(wpWall, wpTrim, wpGlass, wpIron, {
      cx, cy: upCy, cz: -halfD, w: 1.45, h: 1.55, side: "-Z",
      mullionsX: 1, mullionsY: 1,
      hasBalcony: false,
      hasShutters: false,
      trimCol: cLight, glassCol: cGlass, ironCol: cIron, sillCol: cCantera, accentCol: cTerracotta,
    });
  }

  // ---------------------------------------------------------------------------
  // 4) entrance_main  (Open walkable portal on +Z, hollow depth vestD)
  // ---------------------------------------------------------------------------
  const grpEnt = scene.createMeshGroup("entrance_main");
  const epStone = createPrimPool(grpEnt, matCantera, "ent_stone");
  const epWood = createPrimPool(grpEnt, matWood, "ent_wood");
  const epIron = createPrimPool(grpEnt, matIron, "ent_iron");
  const epGlow = createPrimPool(grpEnt, matWarmGlow, "ent_glow");
  const epFloor = createPrimPool(grpEnt, matConcrete, "ent_floor");

  const jambW = 0.28;
  const jambD = 0.56;
  // Sculpted stone jamb piers flanking portal opening
  for (const sgn of [-1, 1]) {
    const jx = sgn * (portalW * 0.5 + jambW * 0.5);
    epStone.get(40).addBox(jx, curbH + portalH * 0.5, frontZ - 0.08, jambW, portalH, jambD, cCantera);
    // Engaged fluted neoclassical colonnette in front of jamb
    epStone.get(520).addCylinder(jx, curbH + 0.48, frontZ + 0.14, 0.125, 0.108, portalH - 0.72, 12, shadeColor(cLight, 0.98), {
      flutes: 12, fluteDepth: 0.09, rings: 3, entasis: 0.012,
    });
    // Base pedestal & capital molding on each jamb
    epStone.get(40).addBox(jx, curbH + 0.24, frontZ + 0.02, jambW + 0.12, 0.48, jambD + 0.14, shadeColor(cPlinth, 1.05));
    epStone.get(40).addBox(jx, curbH + portalH - 0.14, frontZ + 0.04, jambW + 0.16, 0.22, jambD + 0.18, cLight);
  }
  // Sculpted doorway lintel header
  epStone.get(40).addBox(0, curbH + portalH + 0.18, frontZ - 0.04, portalW + jambW * 2 + 0.24, 0.36, jambD + 0.16, cLight);

  // Projecting entry marquee / canopy over the doorway
  const canW = portalW + 1.45;
  const canD = isCommercial ? 1.85 : 1.38;
  const canY = curbH + portalH + 0.12;
  epIron.get(40).addBox(0, canY, frontZ + canD * 0.5, canW, 0.14, canD, cIron);
  epWood.get(40).addBox(0, canY - 0.08, frontZ + canD * 0.5 - 0.04, canW - 0.18, 0.05, canD - 0.18, cTerracotta);
  // Warm accent fascia strip along canopy front edge
  epGlow.get(40).addBox(0, canY - 0.01, frontZ + canD + 0.01, canW - 0.24, 0.045, 0.03, cAccent);
  // Diagonal iron tension rods holding canopy
  for (const sgn of [-1, 1]) {
    const rx = sgn * (canW * 0.42);
    epIron.get(60).addTube(
      [[rx, canY + 0.06, frontZ + canD - 0.16], [rx, canY + 0.72, frontZ + 0.05]],
      0.025, 6, cIron
    );
  }

  // Hollow walkable vestibule interior (floor, left/right side walls, back wall, ceiling)
  const vestCz = frontZ - vestD * 0.5;
  const vestFloorH = 0.06;
  // Interior floor (top at curbH + 0.04)
  epFloor.get(32).addBox(0, curbH - 0.01 + vestFloorH * 0.5, vestCz, portalW + 0.08, vestFloorH, vestD, cTileFloor);
  // Interior threshold bevel step
  epStone.get(32).addBox(0, curbH + 0.02, frontZ + 0.08, portalW, 0.04, 0.22, cCurb);
  // Vestibule side lining walls with warm wainscot trim
  for (const sgn of [-1, 1]) {
    const wx = sgn * (portalW * 0.5 - 0.04);
    epStone.get(32).addBox(wx, curbH + portalH * 0.5, vestCz, 0.08, portalH, vestD - 0.16, shadeColor(cLight, 0.94));
    epWood.get(32).addBox(wx - sgn * 0.03, curbH + 0.55, vestCz, 0.05, 1.05, vestD - 0.24, cTerracotta);
  }
  // Vestibule back wall closing the cavity cleanly at depth vestD
  epStone.get(32).addBox(0, curbH + portalH * 0.5, frontZ - vestD + 0.08, portalW + 0.12, portalH, 0.16, shadeColor(cCantera, 0.88));
  // Recessed interior decorative timber panel on vestibule back wall
  epWood.get(32).addBox(0, curbH + portalH * 0.45, frontZ - vestD + 0.19, portalW * 0.62, portalH * 0.68, 0.06, shadeColor(cBronze, 0.88));
  // Vestibule ceiling slab
  epStone.get(32).addBox(0, curbH + portalH - 0.04, vestCz, portalW + 0.12, 0.12, vestD, cLight);

  // Open double-leaf wood entrance doors folded back flat against vestibule sides (walkway remains fully clear!)
  const doorW = Math.min(1.15, vestD * 0.36);
  const doorH = portalH - 0.22;
  for (const sgn of [-1, 1]) {
    const dx = sgn * (portalW * 0.5 - 0.12);
    epWood.get(64).addBox(dx, curbH + 0.04 + doorH * 0.5, frontZ - 0.26 - doorW * 0.5, 0.07, doorH, doorW, shadeColor(cTerracotta, 0.72));
    epIron.get(40).addBox(dx - sgn * 0.045, curbH + 1.05, frontZ - 0.26 - doorW * 0.78, 0.035, 0.28, 0.04, cBronze);
  }

  // Warm-amber sconces flanking exterior jambs + ceiling vestibule downlight
  for (const sgn of [-1, 1]) {
    const sx = sgn * (portalW * 0.5 + jambW + 0.28);
    const sy = curbH + 2.25;
    epIron.get(40).addBox(sx, sy, frontZ + 0.10, 0.16, 0.30, 0.16, cIron);
    epGlow.get(40).addBox(sx, sy, frontZ + 0.18, 0.10, 0.20, 0.06, cWarmGlow);
  }
  epGlow.get(40).addCylinder(0, curbH + portalH - 0.13, frontZ - vestD * 0.45, 0.22, 0.26, 0.06, 10, cWarmGlow);

  // ---------------------------------------------------------------------------
  // 5) azotea_roof_parapet
  // ---------------------------------------------------------------------------
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rpRoof = createPrimPool(grpRoof, matRoof, "roof_slab");
  const rpStucco = createPrimPool(grpRoof, matStucco, "roof_stucco");
  const rpStone = createPrimPool(grpRoof, matCantera, "roof_stone");
  const rpIron = createPrimPool(grpRoof, matIron, "roof_iron");
  const rpBronze = createPrimPool(grpRoof, matWood, "roof_bronze");

  // Waterproof rooftop slab
  rpRoof.get(32).addBox(0, H + 0.08, 0, W - 0.42, 0.16, D - 0.42, cAzotea);

  // Stepped perimeter parapet walls with overhanging coping stone
  const parH = isCommercial ? 1.05 : 0.90;
  const parT = 0.28;
  const parCy = H + parH * 0.5;
  // Front (+Z), rear (-Z), left (-X), right (+X)
  rpStucco.get(32).addBox(0, parCy, halfD - parT * 0.5, W, parH, parT, cStucco);
  rpStucco.get(32).addBox(0, parCy, -halfD + parT * 0.5, W, parH, parT, cStucco);
  rpStucco.get(32).addBox(-halfW + parT * 0.5, parCy, 0, parT, parH, D - parT * 2, cStucco);
  rpStucco.get(32).addBox(halfW - parT * 0.5, parCy, 0, parT, parH, D - parT * 2, cStucco);

  // Overhanging coping cap around parapet
  const copeY = H + parH + 0.06;
  rpStone.get(32).addBox(0, copeY, halfD - parT * 0.5, W + 0.22, 0.12, parT + 0.18, cLight);
  rpStone.get(32).addBox(0, copeY, -halfD + parT * 0.5, W + 0.22, 0.12, parT + 0.18, cLight);
  rpStone.get(32).addBox(-halfW + parT * 0.5, copeY, 0, parT + 0.18, 0.12, D + 0.14, cLight);
  rpStone.get(32).addBox(halfW - parT * 0.5, copeY, 0, parT + 0.18, 0.12, D + 0.14, cLight);

  // Stepped feature crown on front parapet center
  const crownW = clamp(W * 0.36, 2.4, 6.8);
  rpStucco.get(32).addBox(0, H + parH + 0.24, halfD - parT * 0.5, crownW, 0.36, parT + 0.08, shadeColor(cTerracotta, 0.96));
  rpStone.get(32).addBox(0, H + parH + 0.45, halfD - parT * 0.5, crownW + 0.26, 0.10, parT + 0.22, cLight);

  // Rooftop stair bulkhead (cubo de escalera) toward rear-left
  const bhW = clamp(W * 0.26, 2.2, 3.6);
  const bhD = clamp(D * 0.22, 2.6, 3.8);
  const bhH = 2.25;
  const bhX = -halfW + bhW * 0.5 + 1.05;
  const bhZ = -halfD + bhD * 0.5 + 1.15;
  const roofY = H + 0.16;
  rpStucco.get(32).addBox(bhX, roofY + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(cLight, 0.96));
  rpStone.get(32).addBox(bhX, roofY + bhH + 0.07, bhZ, bhW + 0.28, 0.14, bhD + 0.28, cCantera);
  // Bulkhead door facing +Z
  rpBronze.get(32).addBox(bhX, roofY + 1.0, bhZ + bhD * 0.5 + 0.03, 0.92, 1.98, 0.06, cIron);

  // Lathed tinaco water tank on steel stand
  const tnX = Math.min(halfW - 1.35, bhX + bhW * 0.5 + 1.35);
  const tnZ = bhZ;
  const standH = 1.05;
  rpIron.get(160).addBox(tnX - 0.52, roofY + standH * 0.5, tnZ - 0.52, 0.07, standH, 0.07, cIron);
  rpIron.get(160).addBox(tnX + 0.52, roofY + standH * 0.5, tnZ - 0.52, 0.07, standH, 0.07, cIron);
  rpIron.get(160).addBox(tnX - 0.52, roofY + standH * 0.5, tnZ + 0.52, 0.07, standH, 0.07, cIron);
  rpIron.get(160).addBox(tnX + 0.52, roofY + standH * 0.5, tnZ + 0.52, 0.07, standH, 0.07, cIron);
  rpIron.get(60).addBox(tnX, roofY + standH, tnZ, 1.24, 0.08, 1.24, cMetal);

  const tinacoProf = [
    [0.00, 0.00], [0.50, 0.00], [0.54, 0.08], [0.54, 0.35], [0.57, 0.42],
    [0.54, 0.49], [0.54, 0.78], [0.57, 0.85], [0.54, 0.92], [0.51, 1.12],
    [0.32, 1.26], [0.22, 1.29], [0.22, 1.38], [0.00, 1.39],
  ];
  rpIron.get(1200).addLathe(tnX, roofY + standH + 0.04, tnZ, tinacoProf, 28, cTinaco);

  // Carved cantera corner finials on front parapet corners
  const finialProf = [
    [0.0, 0.0], [0.18, 0.0], [0.18, 0.12], [0.12, 0.22],
    [0.16, 0.38], [0.10, 0.52], [0.14, 0.60], [0.04, 0.72], [0.0, 0.76],
  ];
  for (const sgn of [-1, 1]) {
    rpStone.get(400).addLathe(sgn * (halfW - 0.18), copeY + 0.06, halfD - parT * 0.5, finialProf, 16, cLight);
  }

  // Warm-bronze / obsidian solar water heater panels (zero cool-blue!)
  const nSol = Math.max(1, Math.min(3, Math.floor((W - 2.4) / 3.2)));
  const solZ = Math.max(-halfD + 2.5, Math.min(halfD - 3.6, 0.5));
  for (let i = 0; i < nSol; i++) {
    const sx = clamp(halfW - 1.75 - i * 1.85, -halfW + 1.8, halfW - 1.6);
    if (Math.hypot(sx - bhX, solZ - bhZ) < 2.2) continue;
    // Frame legs
    rpIron.get(120).addBox(sx - 0.55, roofY + 0.42, solZ - 0.48, 0.05, 0.84, 0.05, cMetal);
    rpIron.get(120).addBox(sx + 0.55, roofY + 0.42, solZ - 0.48, 0.05, 0.84, 0.05, cMetal);
    rpIron.get(120).addBox(sx - 0.55, roofY + 0.20, solZ + 0.48, 0.05, 0.40, 0.05, cMetal);
    rpIron.get(120).addBox(sx + 0.55, roofY + 0.20, solZ + 0.48, 0.05, 0.40, 0.05, cMetal);
    // Horizontal cylindrical tank
    rpBronze.get(160).addTube([[sx - 0.65, roofY + 0.90, solZ - 0.48], [sx + 0.65, roofY + 0.90, solZ - 0.48]], 0.20, 12, cBronze);
    // Tilted vacuum-tube collector bed (obsidian/warm-bronze slats)
    for (let t = 0; t < 6; t++) {
      const tx = sx - 0.50 + t * 0.20;
      rpIron.get(120).addTube([[tx, roofY + 0.22, solZ + 0.54], [tx, roofY + 0.78, solZ - 0.44]], 0.045, 8, cTinaco);
    }
  }

  // Screened HVAC unit
  const hvacX = clamp(halfW - 1.8, 0.5, halfW - 1.4);
  const hvacZ = -halfD + 2.2;
  if (Math.hypot(hvacX - bhX, hvacZ - bhZ) > 2.2) {
    rpIron.get(40).addBox(hvacX, roofY + 0.48, hvacZ, 1.35, 0.96, 0.92, cMetal);
    rpIron.get(80).addCylinder(hvacX, roofY + 0.96, hvacZ, 0.34, 0.34, 0.06, 14, cTinaco);
    // Louvered privacy screen walls around HVAC
    for (let k = 0; k < 4; k++) {
      const ly = roofY + 0.24 + k * 0.26;
      rpBronze.get(80).addBox(hvacX, ly, hvacZ + 0.72, 1.95, 0.14, 0.05, cTerracotta);
      rpBronze.get(80).addBox(hvacX - 0.96, ly, hvacZ, 0.05, 0.14, 1.48, cTerracotta);
    }
  }

  // Optional residential rooftop pergola terrace
  if (!isCommercial && W >= 10.0 && D >= 12.0) {
    const pgW = Math.min(4.6, W * 0.34);
    const pgD = Math.min(3.8, D * 0.24);
    const pgX = clamp(-halfW + pgW * 0.5 + 1.4, -halfW + 2.2, halfW - pgW * 0.5 - 1.4);
    const pgZ = halfD - pgD * 0.5 - 1.3;
    const pgH = 2.15;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        rpBronze.get(32).addBox(pgX + sx * (pgW * 0.46), roofY + pgH * 0.5, pgZ + sz * (pgD * 0.46), 0.14, pgH, 0.14, cIron);
      }
    }
    const nBeams = 6;
    for (let i = 0; i < nBeams; i++) {
      const bz = pgZ - pgD * 0.44 + ((pgD * 0.88) * i) / (nBeams - 1);
      rpBronze.get(32).addBox(pgX, roofY + pgH + 0.07, bz, pgW + 0.24, 0.14, 0.10, shadeColor(cBronze, 0.95));
    }
  }

  // ---------------------------------------------------------------------------
  // Scene Hierarchy (<ID>_Root with exact 5 requiredParts children)
  // ---------------------------------------------------------------------------
  const childIds = [
    scene.addNode({ name: "banqueta_016m_curb", mesh: grpBanqueta.index }),
    scene.addNode({ name: "primary_building_mass", mesh: grpMass.index }),
    scene.addNode({ name: "street_facade_windows", mesh: grpWin.index }),
    scene.addNode({ name: "entrance_main", mesh: grpEnt.index }),
    scene.addNode({ name: "azotea_roof_parapet", mesh: grpRoof.index }),
  ];

  const rootName = `${entry.id}_Root`;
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
    uiAccentHex: accentHex,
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
  console.log(`[BUILT] ${entry.id}: tris=${stats.triangles} verts=${stats.vertices} kb=${(stats.bytes / 1024).toFixed(1)} minY=${stats.bboxMin[1].toFixed(4)} maxY=${stats.bboxMax[1].toFixed(2)}`);
}

build();
