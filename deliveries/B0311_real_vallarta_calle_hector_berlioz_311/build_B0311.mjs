#!/usr/bin/env node
/**
 * Procedural glTF 2.0 (.glb) builder for Guadalajara Wave-10 shard B0311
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
const SHARD_ID = "B0311";
const REPO_ROOT = path.resolve(__dirname, "../..");

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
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
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    return fallback;
  }
  return "#" + clean.toUpperCase();
}

function createPrimPool(grp, matIdx, baseName, maxVerts = 46000) {
  const list = [];
  let cur = null;
  return {
    get(estVerts = 64) {
      if (!cur || cur.vertexCount + estVerts > maxVerts) {
        cur = grp.addPrimitive(matIdx, `${baseName}_${list.length}`);
        list.push(cur);
      }
      return cur;
    },
    getAll: () => list,
  };
}

function buildWindowUnit(pools, opts) {
  const {
    cx, yBot, cz, w, h, recess, normalDir, side,
    frameCol, glassCol, sillCol, ironCol, addBalcony, addMullions,
    balconyStyle,
  } = opts;
  const frameP = pools.trim.get(160);
  const glassP = pools.glass.get(32);
  const sillP = pools.cantera.get(96);
  const ironP = pools.iron.get(240);

  const isZ = normalDir === "+Z" || normalDir === "-Z";
  const sign = normalDir === "+Z" || normalDir === "+X" ? 1 : -1;
  const fw = Math.max(0.08, Math.min(0.14, w * 0.08));
  const frameD = Math.max(0.14, recess + 0.05);
  const midY = yBot + h * 0.5;

  const placeBox = (pool, u, y, dOff, su, sy, sd, col) => {
    if (isZ) {
      pool.addBox(cx + u, y, cz + sign * dOff, su, sy, sd, col);
    } else {
      pool.addBox(cx + sign * dOff, y, cz + u, sd, sy, su, col);
    }
  };

  // Recessed glass pane
  placeBox(glassP, 0, midY, -recess * 0.55, w - fw * 1.4, h - fw * 1.4, 0.04, glassCol);

  // Outer perimeter frame
  placeBox(frameP, 0, yBot + h - fw * 0.5, 0.02, w, fw, frameD, frameCol);
  placeBox(frameP, 0, yBot + fw * 0.5, 0.02, w, fw, frameD, frameCol);
  placeBox(frameP, -w * 0.5 + fw * 0.5, midY, 0.02, fw, h, frameD, frameCol);
  placeBox(frameP, w * 0.5 - fw * 0.5, midY, 0.02, fw, h, frameD, frameCol);

  // Inner mullions
  if (addMullions) {
    placeBox(frameP, 0, midY, -recess * 0.25, 0.05, h - fw * 1.6, 0.06, shadeColor(frameCol, 0.92));
    if (h > 1.35) {
      placeBox(frameP, 0, yBot + h * 0.62, -recess * 0.25, w - fw * 1.6, 0.05, 0.06, shadeColor(frameCol, 0.92));
    }
    if (w > 2.2) {
      placeBox(frameP, -w * 0.26, midY, -recess * 0.25, 0.045, h - fw * 1.6, 0.055, shadeColor(frameCol, 0.92));
      placeBox(frameP, w * 0.26, midY, -recess * 0.25, 0.045, h - fw * 1.6, 0.055, shadeColor(frameCol, 0.92));
    }
  }

  // Projecting sill molding & lintel hood
  placeBox(sillP, 0, yBot - 0.055, 0.09, w + 0.22, 0.11, 0.26, sillCol);
  placeBox(sillP, 0, yBot - 0.125, 0.06, w + 0.12, 0.05, 0.18, shadeColor(sillCol, 0.9));
  placeBox(sillP, 0, yBot + h + 0.06, 0.08, w + 0.2, 0.12, 0.24, sillCol);
  placeBox(sillP, 0, yBot + h + 0.135, 0.11, w + 0.26, 0.05, 0.30, shadeColor(sillCol, 1.04));

  // Optional wrought-iron balcony (herreria)
  if (addBalcony) {
    const bd = side === "front" ? 0.68 : 0.42;
    const bw = w + 0.38;
    const railH = 0.96;
    const deckY = yBot - 0.09;
    placeBox(sillP, 0, deckY, bd * 0.5, bw, 0.12, bd, shadeColor(sillCol, 0.95));
    // Corbel brackets under balcony slab
    const brCount = bw > 2.4 ? 3 : 2;
    for (let i = 0; i < brCount; i++) {
      const bu = brCount === 2
        ? (i === 0 ? -bw * 0.34 : bw * 0.34)
        : (i - 1) * bw * 0.36;
      placeBox(sillP, bu, deckY - 0.14, bd * 0.34, 0.12, 0.18, bd * 0.64, shadeColor(sillCol, 0.85));
      placeBox(sillP, bu, deckY - 0.26, bd * 0.18, 0.10, 0.12, bd * 0.32, shadeColor(sillCol, 0.78));
    }
    // Top & bottom iron rails
    placeBox(ironP, 0, yBot + railH, bd - 0.04, bw - 0.04, 0.05, 0.06, ironCol);
    placeBox(ironP, 0, yBot + 0.08, bd - 0.04, bw - 0.04, 0.04, 0.04, ironCol);
    placeBox(ironP, -bw * 0.5 + 0.04, yBot + railH, bd * 0.5, 0.05, 0.05, bd, ironCol);
    placeBox(ironP, bw * 0.5 - 0.04, yBot + railH, bd * 0.5, 0.05, 0.05, bd, ironCol);
    // Corner posts
    placeBox(ironP, -bw * 0.5 + 0.04, yBot + railH * 0.5, bd - 0.04, 0.055, railH, 0.055, ironCol);
    placeBox(ironP, bw * 0.5 - 0.04, yBot + railH * 0.5, bd - 0.04, 0.055, railH, 0.055, ironCol);
    // Balusters
    const step = balconyStyle === 0 ? 0.17 : 0.21;
    const count = Math.max(4, Math.floor((bw - 0.16) / step));
    for (let k = 0; k <= count; k++) {
      const bu = -bw * 0.5 + 0.10 + (k / count) * (bw - 0.20);
      placeBox(ironP, bu, yBot + railH * 0.5, bd - 0.04, 0.026, railH - 0.04, 0.026, ironCol);
      if (balconyStyle === 1 && k % 2 === 0 && k < count) {
        const buMid = bu + ((bw - 0.20) / count) * 0.5;
        placeBox(ironP, buMid, yBot + railH * 0.52, bd - 0.04, 0.09, 0.09, 0.03, shadeColor(ironCol, 1.15));
      }
    }
    // Side balusters
    const sCount = Math.max(2, Math.floor((bd - 0.12) / 0.2));
    for (let s = 1; s < sCount; s++) {
      const sd = (s / sCount) * (bd - 0.04);
      placeBox(ironP, -bw * 0.5 + 0.04, yBot + railH * 0.5, sd, 0.026, railH - 0.04, 0.026, ironCol);
      placeBox(ironP, bw * 0.5 - 0.04, yBot + railH * 0.5, sd, 0.026, railH - 0.04, 0.026, ironCol);
    }
  }
}

function main() {
  const queueRaw = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "WORK_QUEUE.json"), "utf8"));
  const entry = (queueRaw.shards || []).find((s) => s.id === SHARD_ID);
  if (!entry) throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);

  const rng = makeRng(hashSeed(entry.id));
  const dims = entry.dimensionsM;
  const W = Number(dims.widthX);
  const H = Number(dims.heightY);
  const D = Number(dims.depthZ);
  const floors = Math.max(1, Number(entry.floors || 2));
  const isCommercial = /comercial|avenida/i.test(String(entry.architecturalStyle || ""));

  const curbH = 0.16;
  const frontApD = 1.45;
  const sideApW = 0.45;
  const rearApD = 0.35;

  const frontZ = D * 0.5;
  const backZ = -D * 0.5;
  const leftX = -W * 0.5;
  const rightX = W * 0.5;

  // Floor heights resting on the 0.16m banqueta slab
  const usableH = Math.max(3.6, H - curbH);
  const groundFloorH = isCommercial
    ? Math.min(4.2, Math.max(3.6, usableH / floors * 1.15))
    : Math.min(3.85, Math.max(3.35, usableH / floors * 1.05));
  const remH = Math.max(2.6 * Math.max(0, floors - 1), usableH - groundFloorH);
  const upperFloorH = floors > 1 ? remH / (floors - 1) : 0;
  const roofY = curbH + groundFloorH + upperFloorH * (floors - 1);

  // Portal dimensions (hollow walkable entrance_main on +Z)
  const portalW = W < 6.0 ? Math.min(2.8, W * 0.5) : clamp(Math.min(3.2, W * 0.24), 2.6, 3.4);
  const portalH = clamp(Math.min(groundFloorH - 0.32, 3.65), 3.2, groundFloorH - 0.22);
  const vestD = Math.min(4.8, D * 0.45);
  const portalLeft = -portalW * 0.5;
  const portalRight = portalW * 0.5;

  // Palette (Zero-Blue OLED sanitized)
  const rawPal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const primaryHex = sanitizeWarmHex(rawPal[0], "#C8B8A2");
  const trimHex = sanitizeWarmHex(rawPal[1], "#E8DDD0");
  const terracottaHex = sanitizeWarmHex(rawPal[2], "#C88A5A");
  const canteraHex = sanitizeWarmHex(rawPal[3], "#D9C3A8");
  const ironHex = sanitizeWarmHex(rawPal[4], "#4A3E36");
  const accentHex = sanitizeWarmHex(entry.uiAccentHex, "#FF6B00");

  const cStucco = hexToLinear(primaryHex);
  const cStuccoAlt = shadeColor(cStucco, 0.90 + rng() * 0.08);
  const cTrim = hexToLinear(trimHex);
  const cCantera = hexToLinear(canteraHex);
  const cTerracotta = hexToLinear(terracottaHex);
  const cIron = hexToLinear(ironHex);
  const cConcrete = hexToLinear("#9A958C");
  const cCurb = hexToLinear("#B4AEA4");
  const cSoil = hexToLinear("#4E3C2D");
  const cTrunk = hexToLinear("#563E2C");
  const cFoliage = hexToLinear(rng() > 0.5 ? "#355E3B" : "#446B38");
  const cGlass = hexToLinear("#2C2621");
  const cWood = hexToLinear("#6E482E");
  const cRoof = hexToLinear(rng() > 0.45 ? "#B56B45" : "#D4C9BC");
  const cTinaco = hexToLinear("#2B2825");
  const cSolar = hexToLinear("#382C22");
  const cAccentGlow = hexToLinear(accentHex === "#2D6A4F" ? "#FFB74D" : accentHex);
  const cHvac = hexToLinear("#7D7972");

  const scene = new GltfSceneBuilder(`${entry.id}_Scene`);
  const matStucco = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.90, metallicFactor: 0.0 });
  const matCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const matConcrete = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.92, metallicFactor: 0.0 });
  const matTrim = scene.addMaterial("Molding_Trim", { roughnessFactor: 0.78, metallicFactor: 0.02 });
  const matIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.45, metallicFactor: 0.78 });
  const matGlass = scene.addMaterial("Architectural_Glass", { roughnessFactor: 0.18, metallicFactor: 0.35 });
  const matWood = scene.addMaterial("Timber_Door", { roughnessFactor: 0.72, metallicFactor: 0.02 });
  const matRoof = scene.addMaterial("Azotea_Waterproof", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const matGlow = scene.addMaterial("Warm_Amber_Sconce", {
    roughnessFactor: 0.35,
    metallicFactor: 0.0,
    emissiveFactor: [0.95, 0.56, 0.22],
  });
  const matFoliage = scene.addMaterial("Botanical_Foliage", { roughnessFactor: 0.85, metallicFactor: 0.0 });

  const balconyStyle = Math.floor(rng() * 2);
  const wallStyle = Math.floor(rng() * 3); // 0: stepped setback, 1: projecting cornice bays, 2: framed pilasters
  const hasPergola = rng() > 0.42;

  // =========================================================================
  // 1. banqueta_016m_curb
  // =========================================================================
  const grpBanq = scene.createMeshGroup("banqueta_016m_curb");
  const bpConc = createPrimPool(grpBanq, matConcrete, "banq_conc");
  const bpStone = createPrimPool(grpBanq, matCantera, "banq_stone");
  const bpIron = createPrimPool(grpBanq, matIron, "banq_iron");
  const bpWood = createPrimPool(grpBanq, matWood, "banq_soil");
  const bpFol = createPrimPool(grpBanq, matFoliage, "banq_fol");
  const bpGlow = createPrimPool(grpBanq, matGlow, "banq_glow");

  const totW = W + sideApW * 2;
  const totD = D + frontApD + rearApD;
  const apCenterZ = (frontZ + frontApD + (backZ - rearApD)) * 0.5;

  // Continuous 0.16m raised concrete sidewalk base resting cleanly at Y=0.000
  bpConc.get(40).addBox(0, curbH * 0.5, apCenterZ, totW, curbH, totD, cConcrete);

  // Subtle paving slabs on the front +Z sidewalk apron
  const slabCols = Math.max(4, Math.min(20, Math.floor(totW / 1.45)));
  const slabW = totW / slabCols;
  for (let i = 0; i < slabCols; i++) {
    const sx = -totW * 0.5 + (i + 0.5) * slabW;
    const isEntry = Math.abs(sx) < portalW * 0.62;
    const col = isEntry ? shadeColor(cCurb, 1.04) : shadeColor(cConcrete, 0.96 + (i % 2) * 0.05);
    const slabH = isEntry ? 0.025 : 0.018;
    bpConc.get(28).addBox(sx, curbH + slabH * 0.5, frontZ + frontApD * 0.48, slabW - 0.03, slabH, frontApD - 0.16, col);
  }

  // Beveled concrete curb stones along +Z street front
  const curbZ = frontZ + frontApD + 0.08;
  const curbSegs = Math.max(4, Math.min(22, Math.floor(totW / 1.3)));
  const cSegW = totW / curbSegs;
  for (let i = 0; i < curbSegs; i++) {
    const cx = -totW * 0.5 + (i + 0.5) * cSegW;
    const inApron = Math.abs(cx) < portalW * 0.58;
    const ch = inApron ? curbH * 0.68 : curbH;
    bpStone.get(40).addBox(cx, ch * 0.5, curbZ, cSegW - 0.025, ch, 0.18, shadeColor(cCurb, inApron ? 0.92 : 1.0));
    bpStone.get(32).addBox(cx, ch + 0.012, curbZ - 0.015, cSegW - 0.03, 0.024, 0.14, shadeColor(cCurb, 1.08));
  }

  // Side curb edging along +X and -X
  const sideCurbCount = Math.max(4, Math.min(16, Math.floor(totD / 1.8)));
  const sCurbL = totD / sideCurbCount;
  for (let i = 0; i < sideCurbCount; i++) {
    const sz = backZ - rearApD + (i + 0.5) * sCurbL;
    bpStone.get(28).addBox(-totW * 0.5 - 0.04, curbH * 0.5, sz, 0.08, curbH, sCurbL - 0.03, shadeColor(cCurb, 0.95));
    bpStone.get(28).addBox(totW * 0.5 + 0.04, curbH * 0.5, sz, 0.08, curbH, sCurbL - 0.03, shadeColor(cCurb, 0.95));
  }

  // Planter pit(s) placed clear of entrance_main
  const planterPositions = [];
  if (W >= 7.0) {
    planterPositions.push(-Math.min(W * 0.36, W * 0.5 - 1.1));
  }
  if (W >= 12.5) {
    planterPositions.push(Math.min(W * 0.36, W * 0.5 - 1.1));
  }
  if (W >= 24.0) {
    planterPositions.push(-Math.min(W * 0.19, W * 0.5 - 2.6));
    planterPositions.push(Math.min(W * 0.19, W * 0.5 - 2.6));
  }

  const planterZ = frontZ + frontApD - 0.52;
  for (let p = 0; p < planterPositions.length; p++) {
    const px = planterPositions[p];
    if (Math.abs(px) < portalW * 0.5 + 0.95) continue;
    const pSize = 0.88;
    // Raised stone rim
    bpStone.get(32).addBox(px, curbH + 0.06, planterZ - pSize * 0.44, pSize, 0.12, 0.10, cCantera);
    bpStone.get(32).addBox(px, curbH + 0.06, planterZ + pSize * 0.44, pSize, 0.12, 0.10, cCantera);
    bpStone.get(32).addBox(px - pSize * 0.44, curbH + 0.06, planterZ, 0.10, 0.12, pSize, cCantera);
    bpStone.get(32).addBox(px + pSize * 0.44, curbH + 0.06, planterZ, 0.10, 0.12, pSize, cCantera);
    // Soil bed
    bpWood.get(28).addBox(px, curbH + 0.035, planterZ, pSize - 0.18, 0.07, pSize - 0.18, cSoil);
    // Sculpted botanical tree cluster seated cleanly in planter
    const treeH = 2.6 + (p % 2) * 0.65 + rng() * 0.55;
    bpFol.get(900).addTreeCluster(
      px,
      curbH + 0.05,
      planterZ,
      1,
      0.35,
      treeH,
      cTrunk,
      shadeColor(cFoliage, 0.9 + rng() * 0.2),
      { seed: 700 + p * 97 + (hashSeed(entry.id) % 500), trunkSegs: 6, canopyLatSegs: 5, canopyLonSegs: 7 }
    );
  }

  // Bollards flanking the entrance apron
  const bollardOffsets = [portalLeft - 0.55, portalRight + 0.55];
  for (const bx of bollardOffsets) {
    if (Math.abs(bx) > W * 0.5 + sideApW - 0.2) continue;
    const bz = frontZ + frontApD - 0.22;
    bpIron.get(180).addCylinder(bx, curbH, bz, 0.075, 0.062, 0.78, 10, cIron, { rings: 2 });
    bpIron.get(120).addLathe(bx, curbH + 0.76, bz, [[0.062, 0], [0.078, 0.04], [0.05, 0.10], [0.012, 0.13]], 10, shadeColor(cIron, 1.25));
  }

  // Pedestrian warm-amber street lamp on sidewalk corner
  const lampX = rightX + sideApW * 0.25 - 0.35;
  const lampZ = frontZ + frontApD - 0.28;
  bpIron.get(200).addCylinder(lampX, curbH, lampZ, 0.095, 0.055, 0.65, 10, cIron, { rings: 2 });
  bpIron.get(160).addCylinder(lampX, curbH + 0.65, lampZ, 0.05, 0.036, 2.75, 10, cIron, { rings: 2 });
  bpIron.get(80).addBox(lampX, curbH + 3.44, lampZ, 0.24, 0.06, 0.24, cIron);
  bpGlow.get(80).addCylinder(lampX, curbH + 3.47, lampZ, 0.09, 0.11, 0.24, 8, cAccentGlow);
  bpIron.get(120).addLathe(lampX, curbH + 3.71, lampZ, [[0.14, 0], [0.11, 0.06], [0.04, 0.14], [0.01, 0.18]], 8, cIron);

  const nodeBanq = scene.addNode({ name: "banqueta_016m_curb", mesh: grpBanq.index });

  // =========================================================================
  // 2. primary_building_mass (ground front wall SPLIT around entrance_main!)
  // =========================================================================
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const mpStucco = createPrimPool(grpMass, matStucco, "mass_stucco");
  const mpCantera = createPrimPool(grpMass, matCantera, "mass_cantera");
  const mpTrim = createPrimPool(grpMass, matTrim, "mass_trim");

  const wallT = 0.34;
  // Plinth skirt reaching Y=0.000 along perimeter under building
  mpCantera.get(32).addBox(0, curbH * 0.5, 0, W, curbH, D, shadeColor(cCantera, 0.72));

  // Ground floor walls split around central walkable entrance_main
  const gfMidY = curbH + groundFloorH * 0.5;
  const leftBayW = portalLeft - leftX;
  const rightBayW = rightX - portalRight;
  if (leftBayW > 0.1) {
    mpStucco.get(32).addBox(leftX + leftBayW * 0.5, gfMidY, frontZ - wallT * 0.5, leftBayW, groundFloorH, wallT, cStucco);
    mpCantera.get(32).addBox(leftX + leftBayW * 0.5, curbH + 0.42, frontZ + 0.015, leftBayW, 0.84, 0.05, shadeColor(cCantera, 0.86));
  }
  if (rightBayW > 0.1) {
    mpStucco.get(32).addBox(portalRight + rightBayW * 0.5, gfMidY, frontZ - wallT * 0.5, rightBayW, groundFloorH, wallT, cStucco);
    mpCantera.get(32).addBox(portalRight + rightBayW * 0.5, curbH + 0.42, frontZ + 0.015, rightBayW, 0.84, 0.05, shadeColor(cCantera, 0.86));
  }
  // Upper lintel/spandrel over doorway cutout
  const spandrelH = Math.max(0.24, groundFloorH - portalH);
  mpStucco.get(32).addBox(0, curbH + portalH + spandrelH * 0.5, frontZ - wallT * 0.5, portalW, spandrelH, wallT, cStucco);

  // Side walls (+X / -X) and rear wall (-Z) for ground floor
  mpStucco.get(32).addBox(leftX + wallT * 0.5, gfMidY, 0, wallT, groundFloorH, D - wallT * 2, shadeColor(cStucco, 0.96));
  mpStucco.get(32).addBox(rightX - wallT * 0.5, gfMidY, 0, wallT, groundFloorH, D - wallT * 2, shadeColor(cStucco, 0.96));
  mpStucco.get(32).addBox(0, gfMidY, backZ + wallT * 0.5, W, groundFloorH, wallT, shadeColor(cStucco, 0.92));

  // Ground floor interior slab/ceiling (leaving doorway front open!)
  mpTrim.get(32).addBox(0, curbH + groundFloorH - 0.10, -vestD * 0.5 + 0.15, W - 0.2, 0.20, D - vestD - 0.1, shadeColor(cTrim, 0.88));
  mpCantera.get(32).addBox(leftX + 0.18, curbH + 0.42, 0, 0.05, 0.84, D, shadeColor(cCantera, 0.82));
  mpCantera.get(32).addBox(rightX - 0.18, curbH + 0.42, 0, 0.05, 0.84, D, shadeColor(cCantera, 0.82));

  // Upper floors massing with subtle Guadalajara stepping/variation
  for (let f = 1; f < floors; f++) {
    const fBaseY = curbH + groundFloorH + (f - 1) * upperFloorH;
    const fMidY = fBaseY + upperFloorH * 0.5;
    const setback = (wallStyle === 0 && f === floors - 1 && D > 7.5) ? 0.35 : 0.0;
    const fW = W - (wallStyle === 0 && f === floors - 1 && W > 10.0 ? 0.24 : 0.0);
    const fD = D - setback;
    const fCZ = -setback * 0.5;
    const fCol = f % 2 === 1 ? cStuccoAlt : cStucco;
    mpStucco.get(36).addBox(0, fMidY, fCZ, fW, upperFloorH, fD, fCol);

    // Stringcourse molding band between floors
    mpTrim.get(36).addBox(0, fBaseY + 0.09, 0, W + 0.24, 0.18, D + 0.24, cTrim);
    mpCantera.get(32).addBox(0, fBaseY - 0.04, 0, W + 0.14, 0.10, D + 0.14, shadeColor(cCantera, 0.92));

    // Corner rusticated quoins on each upper floor
    const qCount = Math.max(4, Math.floor(upperFloorH / 0.55));
    const qH = upperFloorH / qCount;
    for (let q = 0; q < qCount; q++) {
      const qy = fBaseY + (q + 0.5) * qH;
      const qw = q % 2 === 0 ? 0.42 : 0.28;
      const qd = q % 2 === 0 ? 0.28 : 0.42;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          mpCantera.get(32).addBox(
            sx * (fW * 0.5 - qw * 0.38),
            qy,
            fCZ + sz * (fD * 0.5 - qd * 0.38),
            qw,
            qH - 0.06,
            qd,
            shadeColor(cCantera, 0.95 + (q % 2) * 0.04)
          );
        }
      }
    }
  }

  // Ground floor corner pilasters (clear of doorway)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mpCantera.get(36).addBox(sx * (rightX - 0.16), gfMidY, sz * (frontZ - 0.16), 0.38, groundFloorH, 0.38, cCantera);
      mpTrim.get(32).addBox(sx * (rightX - 0.16), curbH + groundFloorH - 0.14, sz * (frontZ - 0.16), 0.48, 0.16, 0.48, cTrim);
    }
  }

  // Main upper cornice band wrapping perimeter
  mpTrim.get(36).addBox(0, roofY - 0.12, 0, W + 0.36, 0.24, D + 0.36, cTrim);
  mpCantera.get(32).addBox(0, roofY - 0.30, 0, W + 0.20, 0.12, D + 0.20, shadeColor(cCantera, 0.92));

  // Decorative dentil blocks under main roofline cornice
  const dentilSpacing = 0.52;
  const fxCount = Math.max(4, Math.floor(W / dentilSpacing));
  for (let i = 0; i < fxCount; i++) {
    const dx = -W * 0.5 + 0.28 + (i / Math.max(1, fxCount - 1)) * (W - 0.56);
    mpCantera.get(28).addBox(dx, roofY - 0.24, frontZ + 0.12, 0.14, 0.12, 0.12, shadeColor(cCantera, 0.9));
    mpCantera.get(28).addBox(dx, roofY - 0.24, backZ - 0.12, 0.14, 0.12, 0.12, shadeColor(cCantera, 0.86));
  }
  const fzCount = Math.max(4, Math.floor(D / dentilSpacing));
  for (let i = 0; i < fzCount; i++) {
    const dz = -D * 0.5 + 0.28 + (i / Math.max(1, fzCount - 1)) * (D - 0.56);
    mpCantera.get(28).addBox(leftX - 0.12, roofY - 0.24, dz, 0.12, 0.12, 0.14, shadeColor(cCantera, 0.88));
    mpCantera.get(28).addBox(rightX + 0.12, roofY - 0.24, dz, 0.12, 0.12, 0.14, shadeColor(cCantera, 0.88));
  }

  const nodeMass = scene.addNode({ name: "primary_building_mass", mesh: grpMass.index });

  // =========================================================================
  // 3. street_facade_windows (+Z, split around entrance_main, + side/rear)
  // =========================================================================
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const wPools = {
    trim: createPrimPool(grpWin, matTrim, "win_trim"),
    glass: createPrimPool(grpWin, matGlass, "win_glass"),
    cantera: createPrimPool(grpWin, matCantera, "win_cantera"),
    iron: createPrimPool(grpWin, matIron, "win_iron"),
  };

  // Ground floor +Z windows left and right of doorway
  const placeBayWindows = (x0, x1, yBase, floorH, zFace, isUpper) => {
    const span = x1 - x0;
    if (span < 1.35) return;
    const bays = Math.max(1, Math.min(5, Math.floor(span / 2.65)));
    const bayW = span / bays;
    const winW = clamp(bayW * (isCommercial && !isUpper ? 0.68 : 0.54), 1.0, isCommercial && !isUpper ? 2.6 : 1.75);
    const winH = clamp(floorH * (isUpper ? 0.58 : 0.56), 1.45, 2.35);
    const winY = yBase + (isUpper ? 0.92 : 0.95);
    for (let i = 0; i < bays; i++) {
      const cx = x0 + (i + 0.5) * bayW;
      buildWindowUnit(wPools, {
        cx,
        yBot: winY,
        cz: zFace,
        w: winW,
        h: winH,
        recess: 0.16,
        normalDir: "+Z",
        side: "front",
        frameCol: cTrim,
        glassCol: cGlass,
        sillCol: cCantera,
        ironCol: cIron,
        addBalcony: isUpper && (wallStyle !== 2 || i % 2 === 0),
        addMullions: true,
        balconyStyle,
      });
    }
  };

  placeBayWindows(leftX + 0.45, portalLeft - 0.35, curbH, groundFloorH, frontZ + 0.01, false);
  placeBayWindows(portalRight + 0.35, rightX - 0.45, curbH, groundFloorH, frontZ + 0.01, false);

  // Upper floor +Z facade windows + pilasters + herreria balconies
  for (let f = 1; f < floors; f++) {
    const fBaseY = curbH + groundFloorH + (f - 1) * upperFloorH;
    const setback = (wallStyle === 0 && f === floors - 1 && D > 7.5) ? 0.35 : 0.0;
    const fFrontZ = frontZ - setback * 0.5 + 0.01;
    const fW = W - (wallStyle === 0 && f === floors - 1 && W > 10.0 ? 0.24 : 0.0);
    const bayCount = Math.max(2, Math.min(8, Math.floor(fW / 2.75)));
    const stepX = (fW - 1.1) / bayCount;
    for (let i = 0; i < bayCount; i++) {
      const wx = -fW * 0.5 + 0.55 + (i + 0.5) * stepX;
      const winW = clamp(stepX * 0.56, 1.05, 1.85);
      const winH = clamp(upperFloorH * 0.58, 1.45, 2.25);
      buildWindowUnit(wPools, {
        cx: wx,
        yBot: fBaseY + 0.84,
        cz: fFrontZ,
        w: winW,
        h: winH,
        recess: 0.16,
        normalDir: "+Z",
        side: "front",
        frameCol: cTrim,
        glassCol: cGlass,
        sillCol: cCantera,
        ironCol: cIron,
        addBalcony: true,
        addMullions: true,
        balconyStyle,
      });
      // Vertical decorative pilasters between bays
      if (i < bayCount - 1) {
        const px = wx + stepX * 0.5;
        wPools.cantera.get(36).addBox(px, fBaseY + upperFloorH * 0.5, fFrontZ + 0.05, 0.22, upperFloorH - 0.18, 0.12, cCantera);
        wPools.trim.get(28).addBox(px, fBaseY + upperFloorH - 0.20, fFrontZ + 0.08, 0.30, 0.12, 0.18, cTrim);
      }
    }
  }

  // Side (+X, -X) and rear (-Z) windows for rich 360-degree view
  const sideBayCount = Math.max(1, Math.min(6, Math.floor(D / 3.4)));
  const rearBayCount = Math.max(2, Math.min(7, Math.floor(W / 3.1)));
  for (let f = 0; f < floors; f++) {
    const fBaseY = f === 0 ? curbH : curbH + groundFloorH + (f - 1) * upperFloorH;
    const fH = f === 0 ? groundFloorH : upperFloorH;
    const winH = clamp(fH * 0.50, 1.25, 1.95);
    const yBot = fBaseY + 0.96;
    const sideStep = (D - 1.8) / sideBayCount;
    for (let i = 0; i < sideBayCount; i++) {
      const wz = -D * 0.5 + 0.9 + (i + 0.5) * sideStep;
      const ww = clamp(sideStep * 0.45, 0.95, 1.6);
      buildWindowUnit(wPools, {
        cx: leftX - 0.01, yBot, cz: wz, w: ww, h: winH, recess: 0.13,
        normalDir: "-X", side: "side", frameCol: cTrim, glassCol: cGlass, sillCol: cCantera, ironCol: cIron,
        addBalcony: f > 0 && i % 2 === 0, addMullions: true, balconyStyle,
      });
      buildWindowUnit(wPools, {
        cx: rightX + 0.01, yBot, cz: wz, w: ww, h: winH, recess: 0.13,
        normalDir: "+X", side: "side", frameCol: cTrim, glassCol: cGlass, sillCol: cCantera, ironCol: cIron,
        addBalcony: f > 0 && i % 2 === 0, addMullions: true, balconyStyle,
      });
    }
    const rearStep = (W - 1.6) / rearBayCount;
    for (let i = 0; i < rearBayCount; i++) {
      const wx = -W * 0.5 + 0.8 + (i + 0.5) * rearStep;
      const ww = clamp(rearStep * 0.46, 0.95, 1.65);
      buildWindowUnit(wPools, {
        cx: wx, yBot, cz: backZ - 0.01, w: ww, h: winH, recess: 0.13,
        normalDir: "-Z", side: "rear", frameCol: cTrim, glassCol: cGlass, sillCol: cCantera, ironCol: cIron,
        addBalcony: f > 0 && i % 2 === 1, addMullions: true, balconyStyle,
      });
    }
  }

  const nodeWin = scene.addNode({ name: "street_facade_windows", mesh: grpWin.index });

  // =========================================================================
  // 4. entrance_main (open walkable hollow vestibule on +Z)
  // =========================================================================
  const grpEnt = scene.createMeshGroup("entrance_main");
  const epStone = createPrimPool(grpEnt, matCantera, "ent_stone");
  const epWood = createPrimPool(grpEnt, matWood, "ent_wood");
  const epIron = createPrimPool(grpEnt, matIron, "ent_iron");
  const epGlass = createPrimPool(grpEnt, matGlass, "ent_glass");
  const epGlow = createPrimPool(grpEnt, matGlow, "ent_glow");

  // Sculpted stone jambs & lintel architrave around portal
  const jambW = 0.28;
  const jambD = 0.42;
  epStone.get(40).addBox(portalLeft - jambW * 0.5, curbH + portalH * 0.5, frontZ + 0.08, jambW, portalH, jambD, cCantera);
  epStone.get(40).addBox(portalRight + jambW * 0.5, curbH + portalH * 0.5, frontZ + 0.08, jambW, portalH, jambD, cCantera);
  // Jamb plinth bases
  epStone.get(32).addBox(portalLeft - jambW * 0.5, curbH + 0.24, frontZ + 0.11, jambW + 0.10, 0.48, jambD + 0.10, shadeColor(cCantera, 0.85));
  epStone.get(32).addBox(portalRight + jambW * 0.5, curbH + 0.24, frontZ + 0.11, jambW + 0.10, 0.48, jambD + 0.10, shadeColor(cCantera, 0.85));
  // Molded lintel & frieze
  epStone.get(36).addBox(0, curbH + portalH + 0.16, frontZ + 0.11, portalW + jambW * 2 + 0.24, 0.32, jambD + 0.12, cCantera);
  epStone.get(32).addBox(0, curbH + portalH + 0.34, frontZ + 0.14, portalW + jambW * 2 + 0.40, 0.12, jambD + 0.18, cTrim);

  // Projecting canopy / marquee over entrance
  const canD = Math.min(1.35, frontApD * 0.85);
  const canW = portalW + 1.0;
  const canY = curbH + portalH + 0.22;
  epIron.get(40).addBox(0, canY, frontZ + canD * 0.5, canW, 0.10, canD, cIron);
  epGlass.get(32).addBox(0, canY + 0.06, frontZ + canD * 0.48, canW - 0.18, 0.04, canD - 0.14, shadeColor(cGlass, 1.3));
  // Canopy diagonal tie rods
  epIron.get(48).addBox(-canW * 0.42, canY + 0.28, frontZ + canD * 0.42, 0.04, 0.04, canD * 0.9, cIron);
  epIron.get(48).addBox(canW * 0.42, canY + 0.28, frontZ + canD * 0.42, 0.04, 0.04, canD * 0.9, cIron);
  epIron.get(48).addCylinder(-canW * 0.42, canY + 0.05, frontZ + canD * 0.82, 0.025, 0.025, 0.48, 6, cIron);
  epIron.get(48).addCylinder(canW * 0.42, canY + 0.05, frontZ + canD * 0.82, 0.025, 0.025, 0.48, 6, cIron);

  // Hollow walkable vestibule interior (floor, left wall, right wall, ceiling, recessed back wall)
  const vBackZ = frontZ - vestD;
  const vMidZ = frontZ - vestD * 0.5;
  const vFloorY = curbH + 0.02;
  epStone.get(36).addBox(0, vFloorY, vMidZ, portalW + 0.2, 0.04, vestD, shadeColor(cCantera, 0.92));
  epStone.get(36).addBox(portalLeft - 0.10, curbH + portalH * 0.5, vMidZ, 0.20, portalH, vestD, shadeColor(cTrim, 0.92));
  epStone.get(36).addBox(portalRight + 0.10, curbH + portalH * 0.5, vMidZ, 0.20, portalH, vestD, shadeColor(cTrim, 0.92));
  epStone.get(36).addBox(0, curbH + portalH + 0.08, vMidZ, portalW + 0.2, 0.16, vestD, shadeColor(cTrim, 0.88));
  epStone.get(36).addBox(0, curbH + portalH * 0.5, vBackZ - 0.10, portalW + 0.2, portalH, 0.20, shadeColor(cCantera, 0.82));

  // Recessed double-leaf timber/glass entry doors at back of vestibule
  const leafW = portalW * 0.44;
  const doorH = portalH - 0.35;
  for (const s of [-1, 1]) {
    const lx = s * (leafW * 0.52);
    epWood.get(36).addBox(lx, vFloorY + doorH * 0.5, vBackZ + 0.06, leafW, doorH, 0.08, cWood);
    epGlass.get(32).addBox(lx, vFloorY + doorH * 0.62, vBackZ + 0.105, leafW * 0.62, doorH * 0.45, 0.03, cGlass);
    epIron.get(32).addBox(s * 0.12, vFloorY + 1.05, vBackZ + 0.13, 0.04, 0.32, 0.06, shadeColor(cAccentGlow, 0.95));
  }

  // Warm-amber entry sconces flanking portal
  for (const sx of [-1, 1]) {
    const sconceX = sx * (portalW * 0.5 + jambW + 0.18);
    const sconceY = curbH + 2.35;
    epIron.get(40).addBox(sconceX, sconceY, frontZ + 0.10, 0.14, 0.10, 0.16, cIron);
    epGlow.get(60).addCylinder(sconceX, sconceY - 0.18, frontZ + 0.14, 0.065, 0.085, 0.20, 8, cAccentGlow);
    epIron.get(40).addBox(sconceX, sconceY + 0.06, frontZ + 0.14, 0.16, 0.04, 0.16, cIron);
  }
  // Interior vestibule ceiling warm glow lamp
  epGlow.get(40).addCylinder(0, curbH + portalH - 0.12, frontZ - vestD * 0.45, 0.18, 0.22, 0.10, 10, cAccentGlow);

  const nodeEnt = scene.addNode({ name: "entrance_main", mesh: grpEnt.index });

  // =========================================================================
  // 5. azotea_roof_parapet
  // =========================================================================
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rpSlab = createPrimPool(grpRoof, matRoof, "roof_slab");
  const rpWall = createPrimPool(grpRoof, matStucco, "roof_parapet");
  const rpStone = createPrimPool(grpRoof, matCantera, "roof_stone");
  const rpIron = createPrimPool(grpRoof, matIron, "roof_iron");
  const rpGlass = createPrimPool(grpRoof, matGlass, "roof_solar");

  // Waterproof rooftop slab (terracotta or warm elastomeric)
  rpSlab.get(40).addBox(0, roofY + 0.08, 0, W - 0.24, 0.16, D - 0.24, cRoof);

  // Perimeter stepped parapet wall (pretil) with stone coping
  const pH = 0.88;
  const pT = 0.26;
  rpWall.get(40).addBox(0, roofY + pH * 0.5, frontZ - pT * 0.5, W, pH, pT, cStucco);
  rpWall.get(40).addBox(0, roofY + pH * 0.5, backZ + pT * 0.5, W, pH, pT, shadeColor(cStucco, 0.94));
  rpWall.get(40).addBox(leftX + pT * 0.5, roofY + pH * 0.5, 0, pT, pH, D - pT * 2, shadeColor(cStucco, 0.96));
  rpWall.get(40).addBox(rightX - pT * 0.5, roofY + pH * 0.5, 0, pT, pH, D - pT * 2, shadeColor(cStucco, 0.96));

  // Beveled stone coping along parapet top
  rpStone.get(40).addBox(0, roofY + pH + 0.055, frontZ - pT * 0.5, W + 0.10, 0.11, pT + 0.12, cCantera);
  rpStone.get(40).addBox(0, roofY + pH + 0.055, backZ + pT * 0.5, W + 0.10, 0.11, pT + 0.12, cCantera);
  rpStone.get(40).addBox(leftX + pT * 0.5, roofY + pH + 0.055, 0, pT + 0.12, 0.11, D + 0.08, cCantera);
  rpStone.get(40).addBox(rightX - pT * 0.5, roofY + pH + 0.055, 0, pT + 0.12, 0.11, D + 0.08, cCantera);

  // Decorative central stepped crest on front parapet
  if (W >= 8.0) {
    const crestW = Math.min(5.2, W * 0.34);
    rpWall.get(32).addBox(0, roofY + pH + 0.24, frontZ - pT * 0.5, crestW, 0.48, pT + 0.04, cStucco);
    rpStone.get(32).addBox(0, roofY + pH + 0.52, frontZ - pT * 0.5, crestW + 0.18, 0.11, pT + 0.16, cCantera);
  }

  // Rooftop stair bulkhead (cubo de escalera) positioned toward rear-left
  const bhW = clamp(W * 0.22, 1.9, 3.4);
  const bhD = clamp(D * 0.22, 1.8, 3.2);
  const bhH = 1.95;
  const bhX = -W * 0.5 + bhW * 0.5 + 0.75;
  const bhZ = -D * 0.5 + bhD * 0.5 + 0.75;
  rpWall.get(40).addBox(bhX, roofY + 0.16 + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(cStucco, 0.94));
  rpStone.get(36).addBox(bhX, roofY + 0.16 + bhH + 0.08, bhZ, bhW + 0.22, 0.16, bhD + 0.22, cCantera);
  rpIron.get(32).addBox(bhX, roofY + 0.16 + 0.90, bhZ + bhD * 0.5 + 0.03, 0.92, 1.78, 0.06, cIron);

  // Modernist pergola over front half if enabled
  if (hasPergola && W >= 8.5 && D >= 8.0) {
    const pgW = Math.min(W * 0.44, 6.2);
    const pgD = Math.min(D * 0.28, 3.0);
    const pgH = 2.05;
    const pgX = W * 0.18;
    const pgZ = frontZ - pgD * 0.5 - 0.95;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        rpIron.get(32).addBox(pgX + sx * (pgW * 0.46), roofY + 0.16 + pgH * 0.5, pgZ + sz * (pgD * 0.46), 0.12, pgH, 0.12, cIron);
      }
    }
    rpIron.get(32).addBox(pgX, roofY + 0.16 + pgH, pgZ - pgD * 0.46, pgW, 0.14, 0.12, cIron);
    rpIron.get(32).addBox(pgX, roofY + 0.16 + pgH, pgZ + pgD * 0.46, pgW, 0.14, 0.12, cIron);
    const beamCount = Math.max(4, Math.floor(pgW / 0.55));
    for (let b = 0; b <= beamCount; b++) {
      const bx = pgX - pgW * 0.48 + (b / beamCount) * (pgW * 0.96);
      rpIron.get(28).addBox(bx, roofY + 0.16 + pgH + 0.08, pgZ, 0.06, 0.10, pgD + 0.12, shadeColor(cIron, 1.15));
    }
  }

  // Lathed tinaco water tank on elevated steel stand
  const tnX = Math.min(rightX - 1.25, bhX + bhW * 0.5 + 1.45);
  const tnZ = -D * 0.5 + 1.35;
  const standH = 0.72;
  for (const sx of [-0.38, 0.38]) {
    for (const sz of [-0.38, 0.38]) {
      rpIron.get(28).addBox(tnX + sx, roofY + 0.16 + standH * 0.5, tnZ + sz, 0.07, standH, 0.07, cIron);
    }
  }
  rpIron.get(32).addBox(tnX, roofY + 0.16 + standH, tnZ, 0.96, 0.07, 0.96, cIron);
  rpIron.get(280).addLathe(
    tnX,
    roofY + 0.16 + standH + 0.03,
    tnZ,
    [
      [0.46, 0.0],
      [0.54, 0.08],
      [0.56, 0.38],
      [0.53, 0.42],
      [0.56, 0.46],
      [0.56, 0.82],
      [0.53, 0.86],
      [0.55, 0.90],
      [0.48, 1.10],
      [0.24, 1.22],
      [0.24, 1.30],
      [0.02, 1.34],
    ],
    14,
    cTinaco
  );

  // Solar water heater panels (warm-bronze/obsidian frame, zero cool-blue!)
  const solX = clamp(W * 0.16, -rightX + 2.4, rightX - 1.8);
  const solZ = Math.min(frontZ - 1.8, 0.5);
  const solCount = W >= 14.0 ? 2 : 1;
  for (let s = 0; s < solCount; s++) {
    const px = solX + (s - (solCount - 1) * 0.5) * 1.45;
    // Steel support frame
    rpIron.get(28).addBox(px - 0.52, roofY + 0.16 + 0.25, solZ - 0.45, 0.05, 0.50, 0.05, cIron);
    rpIron.get(28).addBox(px + 0.52, roofY + 0.16 + 0.25, solZ - 0.45, 0.05, 0.50, 0.05, cIron);
    rpIron.get(28).addBox(px - 0.52, roofY + 0.16 + 0.12, solZ + 0.45, 0.05, 0.24, 0.05, cIron);
    rpIron.get(28).addBox(px + 0.52, roofY + 0.16 + 0.12, solZ + 0.45, 0.05, 0.24, 0.05, cIron);
    // Warm-bronze collector frame & vacuum tubes
    rpIron.get(36).addBox(px, roofY + 0.16 + 0.34, solZ, 1.18, 0.08, 1.02, cTerracotta);
    rpGlass.get(36).addBox(px, roofY + 0.16 + 0.38, solZ, 1.04, 0.04, 0.88, cSolar);
    for (let t = -2; t <= 2; t++) {
      rpGlass.get(28).addBox(px + t * 0.18, roofY + 0.16 + 0.405, solZ, 0.05, 0.03, 0.84, shadeColor(cSolar, 1.35));
    }
    // Header cylinder tank
    rpIron.get(160).addCylinder(px - 0.56, roofY + 0.16 + 0.58, solZ - 0.46, 0.18, 0.18, 0.01, 6, cTinaco);
    rpStone.get(140).addBox(px, roofY + 0.16 + 0.58, solZ - 0.48, 1.14, 0.32, 0.32, shadeColor(cCantera, 0.85));
  }

  // Screened HVAC condenser unit
  const hvacX = rightX - 1.35;
  const hvacZ = frontZ - 1.45;
  rpStone.get(32).addBox(hvacX, roofY + 0.16 + 0.05, hvacZ, 1.15, 0.10, 0.92, cHvac);
  rpIron.get(40).addBox(hvacX, roofY + 0.16 + 0.48, hvacZ, 0.92, 0.76, 0.68, shadeColor(cHvac, 0.86));
  // Slatted louver screen around HVAC
  for (let l = 0; l < 4; l++) {
    const ly = roofY + 0.16 + 0.24 + l * 0.18;
    rpIron.get(28).addBox(hvacX, ly, hvacZ + 0.46, 1.12, 0.06, 0.04, cIron);
    rpIron.get(28).addBox(hvacX - 0.56, ly, hvacZ, 0.04, 0.06, 0.92, cIron);
  }
  rpIron.get(100).addCylinder(hvacX, roofY + 0.16 + 0.86, hvacZ, 0.26, 0.26, 0.04, 12, shadeColor(cIron, 0.9));

  const nodeRoof = scene.addNode({ name: "azotea_roof_parapet", mesh: grpRoof.index });

  // Root node (no mesh, exact extras)
  scene.addNode({
    name: `${entry.id}_Root`,
    isRoot: true,
    children: [nodeBanq, nodeMass, nodeWin, nodeEnt, nodeRoof],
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
    parts: [
      `${entry.id}_Root`,
      "banqueta_016m_curb",
      "primary_building_mass",
      "street_facade_windows",
      "entrance_main",
      "azotea_roof_parapet",
    ],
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
  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[${entry.id}] Built ${entry.glbFile} (${stats.triangles} tris, ${stats.kb} KB, minY=${stats.bboxMin[1]})`);
}

main();
