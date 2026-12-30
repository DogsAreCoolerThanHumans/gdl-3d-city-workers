#!/usr/bin/env node
/**
 * Procedural glTF 2.0 (.glb) Builder — B0021 (Bloque Real Vallarta Calle Johann Sebastián Bach #21)
 * Style: Residencial Tapatia Modernista | Floors: 2 | License: MIT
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
const SHARD_ID = "B0021";
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

function loadEntry() {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.items || raw.shards || raw.queue || Object.values(raw));
  const found = items.find((x) => x && x.id === SHARD_ID);
  if (!found) throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);
  return found;
}

function makeRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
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
  return `#${clean.toUpperCase()}`;
}

function createPrimPool(grp, matIdx, baseName, maxVerts = 46000) {
  let chunk = 0;
  let cur = grp.addPrimitive(matIdx, `${baseName}_c${chunk}`);
  return {
    get(estVerts = 1200) {
      if (cur.vertexCount + estVerts > maxVerts && cur.vertexCount > 0) {
        chunk += 1;
        cur = grp.addPrimitive(matIdx, `${baseName}_c${chunk}`);
      }
      return cur;
    },
  };
}

function addFramedWindow(
  mbTrim, mbGlass, mbIron, mbWall,
  cx, cy, cz, normalDir, w, h, depth,
  cTrim, cGlass, cIron, cWall, rng,
  withBalcony = false, withShutters = false
) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const isX = normalDir === "+X" || normalDir === "-X";
  const sign = (normalDir === "+Z" || normalDir === "+X") ? 1 : -1;

  const boxAlong = (mb, du, dv, dw, su, sv, sw, col, opts = {}) => {
    if (!isX) {
      mb.addBox(cx + du, cy + dv, cz + sign * dw, su, sv, sw, col, opts);
    } else {
      mb.addBox(cx + sign * dw, cy + dv, cz + du, sw, sv, su, col, opts);
    }
  };

  // Recessed dark glazing pane
  boxAlong(mbGlass, 0, 0, -0.02, w - 0.14, h - 0.14, 0.05, shadeColor(cGlass, 0.92 + rng() * 0.14));

  // Inner mullions (vertical + horizontal crossbars)
  boxAlong(mbIron, 0, 0, 0.025, 0.05, h - 0.10, 0.04, cIron);
  boxAlong(mbIron, 0, hh * 0.22, 0.025, w - 0.12, 0.045, 0.04, cIron);
  boxAlong(mbIron, -hw * 0.48, 0, 0.02, 0.035, h - 0.14, 0.03, shadeColor(cIron, 0.95));
  boxAlong(mbIron, hw * 0.48, 0, 0.02, 0.035, h - 0.14, 0.03, shadeColor(cIron, 0.95));

  // Jambs, header, sill moldings
  const jW = 0.12;
  const jD = depth;
  boxAlong(mbTrim, -hw + jW * 0.5, 0, 0.05, jW, h + 0.04, jD, cTrim);
  boxAlong(mbTrim, hw - jW * 0.5, 0, 0.05, jW, h + 0.04, jD, cTrim);
  boxAlong(mbTrim, 0, hh + 0.06, 0.075, w + 0.20, 0.14, jD + 0.06, shadeColor(cTrim, 1.03));
  // Header keystone crown
  boxAlong(mbTrim, 0, hh + 0.14, 0.095, w + 0.30, 0.07, jD + 0.10, shadeColor(cTrim, 0.97));
  // Projecting sill
  boxAlong(mbTrim, 0, -hh - 0.05, 0.11, w + 0.26, 0.11, jD + 0.14, shadeColor(cTrim, 0.94));
  // Subtle corbel brackets under sill
  boxAlong(mbTrim, -hw + 0.14, -hh - 0.13, 0.09, 0.11, 0.10, 0.16, shadeColor(cTrim, 0.9));
  boxAlong(mbTrim, hw - 0.14, -hh - 0.13, 0.09, 0.11, 0.10, 0.16, shadeColor(cTrim, 0.9));

  if (withShutters) {
    const shW = Math.min(0.32, w * 0.28);
    for (const sgn of [-1, 1]) {
      boxAlong(mbWall, sgn * (hw + shW * 0.5 + 0.03), 0, 0.04, shW, h - 0.04, 0.05, shadeColor(cWall, 0.72));
      for (let l = -3; l <= 3; l++) {
        boxAlong(mbWall, sgn * (hw + shW * 0.5 + 0.03), l * (h * 0.11), 0.068, shW - 0.06, 0.03, 0.025, shadeColor(cWall, 0.62));
      }
    }
  }

  if (withBalcony) {
    const balW = w + 0.44;
    const balD = 0.62;
    const balY = -hh - 0.08;
    // Cantilevered stone slab
    boxAlong(mbTrim, 0, balY, balD * 0.5 + 0.02, balW, 0.13, balD, shadeColor(cTrim, 0.95));
    // Under-slab brackets
    for (const bx of [-balW * 0.36, 0, balW * 0.36]) {
      boxAlong(mbTrim, bx, balY - 0.12, balD * 0.34, 0.11, 0.14, balD * 0.65, shadeColor(cTrim, 0.88));
    }
    // Wrought-iron (herreria) railing
    const railH = 0.92;
    const railZ = balD - 0.05;
    boxAlong(mbIron, 0, balY + railH, railZ, balW - 0.06, 0.055, 0.055, cIron);
    boxAlong(mbIron, 0, balY + 0.16, railZ, balW - 0.06, 0.04, 0.04, cIron);
    boxAlong(mbIron, 0, balY + railH - 0.14, railZ, balW - 0.06, 0.032, 0.032, cIron);
    // Return side rails
    for (const sgn of [-1, 1]) {
      boxAlong(mbIron, sgn * (balW * 0.5 - 0.04), balY + railH, balD * 0.5, 0.05, 0.055, balD - 0.06, cIron);
      boxAlong(mbIron, sgn * (balW * 0.5 - 0.04), balY + 0.16, balD * 0.5, 0.04, 0.04, balD - 0.06, cIron);
      // Side corner posts
      boxAlong(mbIron, sgn * (balW * 0.5 - 0.04), balY + railH * 0.5 + 0.03, railZ, 0.055, railH, 0.055, cIron);
    }
    // Vertical balusters
    const numBars = Math.max(7, Math.floor((balW - 0.16) / 0.15));
    for (let i = 0; i <= numBars; i++) {
      const u = -balW * 0.5 + 0.08 + ((balW - 0.16) * i) / numBars;
      boxAlong(mbIron, u, balY + railH * 0.5 + 0.04, railZ, 0.026, railH - 0.08, 0.026, cIron);
      if (i < numBars && i % 2 === 0) {
        const um = u + (balW - 0.16) / (numBars * 2);
        boxAlong(mbIron, um, balY + railH * 0.55, railZ, 0.07, 0.07, 0.03, shadeColor(cIron, 1.15));
      }
    }
    // Side balusters
    for (const sgn of [-1, 1]) {
      for (let i = 1; i <= 3; i++) {
        const dz = (balD * i) / 4;
        boxAlong(mbIron, sgn * (balW * 0.5 - 0.04), balY + railH * 0.5 + 0.04, dz, 0.024, railH - 0.08, 0.024, cIron);
      }
    }
  }
}

function addLouveredBox(mb, cx, cy, cz, sx, sy, sz, col, slats = 5) {
  mb.addBox(cx, cy, cz, sx, sy, sz, col);
  const darkCol = shadeColor(col, 0.62);
  for (let i = 0; i < slats; i++) {
    const yy = cy - sy * 0.36 + (sy * 0.72 * i) / Math.max(1, slats - 1);
    mb.addBox(cx, yy, cz + sz * 0.5 + 0.015, sx * 0.86, sy * 0.07, 0.03, darkCol);
    mb.addBox(cx, yy, cz - sz * 0.5 - 0.015, sx * 0.86, sy * 0.07, 0.03, darkCol);
  }
}

function build() {
  const entry = loadEntry();
  const rng = makeRng(entry.id);
  const scene = new GltfSceneBuilder(`${entry.id}_Scene`);

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const floors = Math.max(1, Number(entry.floors || 2));
  const isCommercial = /comercial/i.test(String(entry.architecturalStyle || ""));

  const pal = (entry.paletteHexes || []).map((h) => sanitizeWarmHex(h));
  const wallHex = pal[0] || "#B89B7C";
  const trimHex = pal[1] || "#E8DDD0";
  const accentHex = sanitizeWarmHex(entry.uiAccentHex || pal[2] || "#D8914E", "#D8914E");
  const secondaryHex = pal[3] || "#D9C3A8";
  const darkHex = pal[4] || "#4B3F36";

  const cWall = hexToLinear(wallHex);
  const cWallAlt = shadeColor(cWall, 0.88);
  const cTrim = hexToLinear(trimHex);
  const cCantera = hexToLinear(secondaryHex);
  const cAccent = hexToLinear(accentHex);
  const cDark = hexToLinear(darkHex);
  const cConcrete = hexToLinear("#9A948A");
  const cCurb = hexToLinear("#B4AEA4");
  const cSoil = hexToLinear("#4E3C2E");
  const cTrunk = hexToLinear("#4A3423");
  const cFoliage = hexToLinear("#2E5E3E");
  const cIron = hexToLinear("#2B2623");
  const cGlass = hexToLinear("#231F1D");
  const cTerracotta = hexToLinear("#A65336");
  const cRoof = isCommercial ? hexToLinear("#D8CFC2") : hexToLinear("#B86747");
  const cTinaco = hexToLinear("#38322E");
  const cBronze = hexToLinear("#7E5A38");
  const cAmber = hexToLinear("#FFB347");
  const cInterior = hexToLinear("#CBB9A3");
  const cFloorTile = hexToLinear("#8B6F56");

  // Materials
  const mStucco = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const mCantera = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.82, metallicFactor: 0.03 });
  const mConcrete = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.90, metallicFactor: 0.01 });
  const mIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mGlass = scene.addMaterial("Bronze_Glazing", { roughnessFactor: 0.14, metallicFactor: 0.35 });
  const mRoof = scene.addMaterial("Azotea_Waterproof", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mFoliage = scene.addMaterial("Urban_Foliage", { roughnessFactor: 0.92, metallicFactor: 0.0 });
  const mMetal = scene.addMaterial("Bronze_Hardware", { roughnessFactor: 0.36, metallicFactor: 0.82 });
  const mAmberGlow = scene.addMaterial("Amber_Sconce_Glow", {
    roughnessFactor: 0.25,
    metallicFactor: 0.0,
    emissiveFactor: [0.95, 0.56, 0.18],
  });

  // Layout metrics
  const sidewalkY = 0.16;
  const wallBaseY = sidewalkY;
  const frontZ = D * 0.5;
  const backZ = -D * 0.5;
  const parapetH = 0.92;
  const roofSlabY = H - parapetH;
  const bodyH = roofSlabY - wallBaseY;
  const floorH = bodyH / floors;
  const wallT = 0.36;

  const portalW = W < 6.0 ? Math.min(2.8, W * 0.5) : Math.max(2.6, Math.min(3.3, W * 0.24));
  const portalH = clamp(floorH - 0.18, 3.2, Math.min(3.55, roofSlabY - wallBaseY - 0.25));
  const portalTopY = wallBaseY + portalH;
  const vestD = Math.min(4.8, D * 0.45);
  const frontApronD = Math.min(1.85, Math.max(1.25, D * 0.16));
  const sideApronW = 0.32;
  const rearApronD = 0.26;

  // =========================================================================
  // 1. banqueta_016m_curb
  // =========================================================================
  const gBanq = scene.createMeshGroup("banqueta_016m_curb");
  const pBanqConc = createPrimPool(gBanq, mConcrete, "banq_conc");
  const pBanqTrim = createPrimPool(gBanq, mCantera, "banq_trim");
  const pBanqIron = createPrimPool(gBanq, mIron, "banq_iron");
  const pBanqFol = createPrimPool(gBanq, mFoliage, "banq_fol");
  const pBanqGlow = createPrimPool(gBanq, mAmberGlow, "banq_glow");

  // Main raised 0.16m concrete slab under footprint + street front apron (grounded strictly at y = 0.0)
  const swW = W + sideApronW * 2;
  const swD = D + frontApronD + rearApronD;
  const swCz = (frontApronD - rearApronD) * 0.5;
  pBanqConc.get(24).addBox(0, sidewalkY * 0.5, swCz, swW, sidewalkY, swD, cConcrete);

  // Segmented concrete paving joints on +Z sidewalk
  const tileCols = Math.max(4, Math.round(swW / 1.5));
  const tileW = swW / tileCols;
  for (let i = 0; i < tileCols; i++) {
    const tx = -swW * 0.5 + tileW * (i + 0.5);
    const shade = 0.94 + rng() * 0.1;
    pBanqConc.get(24).addBox(tx, sidewalkY + 0.008, frontZ + frontApronD * 0.5, tileW - 0.04, 0.016, frontApronD - 0.22, shadeColor(cConcrete, shade));
  }

  // Beveled curbstones along +Z street edge
  const curbSegs = Math.max(6, Math.round(swW / 1.15));
  const curbW = swW / curbSegs;
  const curbZ = frontZ + frontApronD - 0.11;
  for (let i = 0; i < curbSegs; i++) {
    const cx = -swW * 0.5 + curbW * (i + 0.5);
    const sh = 0.92 + rng() * 0.12;
    pBanqTrim.get(24).addBox(cx, 0.075, curbZ, curbW - 0.03, 0.15, 0.22, shadeColor(cCurb, sh));
    pBanqTrim.get(24).addBox(cx, 0.165, curbZ - 0.02, curbW - 0.03, 0.03, 0.17, shadeColor(cCurb, sh * 1.04));
  }

  // Tactile entry apron leading to entrance_main
  const apronW = portalW + 0.5;
  pBanqTrim.get(24).addBox(0, sidewalkY + 0.012, frontZ + frontApronD * 0.48, apronW, 0.024, frontApronD - 0.18, shadeColor(cCantera, 0.92));
  for (let t = -3; t <= 3; t++) {
    pBanqTrim.get(24).addBox(t * 0.34, sidewalkY + 0.026, frontZ + frontApronD - 0.38, 0.24, 0.016, 0.18, cAccent);
  }

  // Subtle side curb edging
  for (const sgn of [-1, 1]) {
    pBanqTrim.get(24).addBox(sgn * (swW * 0.5 - 0.08), sidewalkY * 0.5, swCz, 0.16, sidewalkY + 0.02, swD - 0.1, shadeColor(cCurb, 0.96));
  }

  // Off-asphalt planter pit(s) placed clear of entrance_main
  const planterSides = W >= 9.0 ? [-1, 1] : [1];
  for (const sgn of planterSides) {
    const px = sgn * Math.min(W * 0.36, Math.max(portalW * 0.5 + 1.35, W * 0.5 - 1.35));
    const pz = frontZ + frontApronD * 0.54;
    const pW = Math.min(1.55, Math.max(1.0, (W - portalW) * 0.24));
    const pD = Math.min(1.05, frontApronD - 0.46);
    if (Math.abs(px) - pW * 0.5 < portalW * 0.5 + 0.35) continue;
    // Stone coping frame
    pBanqTrim.get(24).addBox(px, sidewalkY + 0.11, pz + pD * 0.5, pW + 0.14, 0.22, 0.10, cCantera);
    pBanqTrim.get(24).addBox(px, sidewalkY + 0.11, pz - pD * 0.5, pW + 0.14, 0.22, 0.10, cCantera);
    pBanqTrim.get(24).addBox(px - pW * 0.5, sidewalkY + 0.11, pz, 0.10, 0.22, pD, cCantera);
    pBanqTrim.get(24).addBox(px + pW * 0.5, sidewalkY + 0.11, pz, 0.10, 0.22, pD, cCantera);
    // Soil bed
    pBanqConc.get(24).addBox(px, sidewalkY + 0.07, pz, pW - 0.06, 0.14, pD - 0.06, cSoil);
    // Sculpted urban tree/shrub cluster
    const treeH = clamp(2.8 + rng() * 1.1, 2.6, Math.min(4.1, H * 0.52));
    const treeR = clamp(0.85 + rng() * 0.35, 0.8, 1.35);
    pBanqFol.get(900).addTreeCluster(px, sidewalkY + 0.14, pz, 2, treeR, treeH, cTrunk, shadeColor(cFoliage, 0.92 + rng() * 0.18), {
      trunkRadius: 0.085,
      canopySegs: 9,
      groundY: sidewalkY,
    });
  }

  // Bollards flanking the entry zone
  for (const sgn of [-1, 1]) {
    const bx = sgn * (portalW * 0.5 + 0.52);
    const bz = frontZ + frontApronD - 0.34;
    pBanqIron.get(160).addCylinder(bx, sidewalkY, bz, 0.085, 0.072, 0.78, 12, cIron);
    pBanqIron.get(120).addCylinder(bx, sidewalkY + 0.78, bz, 0.092, 0.065, 0.06, 12, cBronze);
    pBanqGlow.get(120).addCylinder(bx, sidewalkY + 0.69, bz, 0.076, 0.076, 0.07, 10, cAmber);
  }

  // Pedestrian streetlamp on +X/+Z corner
  const lampX = W * 0.5 - 0.35;
  const lampZ = frontZ + frontApronD - 0.36;
  pBanqIron.get(160).addCylinder(lampX, sidewalkY, lampZ, 0.14, 0.10, 0.42, 12, cIron);
  pBanqIron.get(160).addCylinder(lampX, sidewalkY + 0.42, lampZ, 0.065, 0.042, 3.05, 10, cIron);
  pBanqIron.get(120).addCylinder(lampX, sidewalkY + 3.45, lampZ, 0.09, 0.18, 0.09, 8, cBronze);
  pBanqGlow.get(160).addSphere(lampX, sidewalkY + 3.62, lampZ, 0.13, 0.16, 0.13, 8, 10, cAmber);
  pBanqIron.get(120).addCylinder(lampX, sidewalkY + 3.74, lampZ, 0.21, 0.03, 0.14, 8, cIron);

  // =========================================================================
  // 2. primary_building_mass
  // =========================================================================
  const gMass = scene.createMeshGroup("primary_building_mass");
  const pMassWall = createPrimPool(gMass, mStucco, "mass_wall");
  const pMassTrim = createPrimPool(gMass, mCantera, "mass_trim");
  const pMassDark = createPrimPool(gMass, mConcrete, "mass_dark");

  const sideBayW = Math.max(0.2, (W - portalW) * 0.5);
  const leftBayCx = -(portalW * 0.5 + sideBayW * 0.5);
  const rightBayCx = portalW * 0.5 + sideBayW * 0.5;
  const gfWallH = portalH;
  const upperStartY = wallBaseY + gfWallH;
  const upperH = Math.max(0.1, roofSlabY - upperStartY);

  // +Z Ground floor wall SPLIT around entrance_main (hollow & walkable!)
  pMassWall.get(24).addBox(leftBayCx, wallBaseY + gfWallH * 0.5, frontZ - wallT * 0.5, sideBayW, gfWallH, wallT, cWall);
  pMassWall.get(24).addBox(rightBayCx, wallBaseY + gfWallH * 0.5, frontZ - wallT * 0.5, sideBayW, gfWallH, wallT, cWall);
  // +Z Upper lintel/spandrel and upper floor front wall
  pMassWall.get(24).addBox(0, upperStartY + upperH * 0.5, frontZ - wallT * 0.5, W, upperH, wallT, isCommercial ? shadeColor(cWall, 1.03) : cWall);

  // Ground-floor stone zoclo (base plinth) split around doorway
  const zocloH = 0.62;
  pMassDark.get(24).addBox(leftBayCx, wallBaseY + zocloH * 0.5, frontZ + 0.025, sideBayW + 0.04, zocloH, 0.06, shadeColor(cDark, 1.15));
  pMassDark.get(24).addBox(rightBayCx, wallBaseY + zocloH * 0.5, frontZ + 0.025, sideBayW + 0.04, zocloH, 0.06, shadeColor(cDark, 1.15));

  // Side walls (±X) spanning full height
  for (const sgn of [-1, 1]) {
    pMassWall.get(24).addBox(sgn * (W * 0.5 - wallT * 0.5), wallBaseY + bodyH * 0.5, 0, wallT, bodyH, D, shadeColor(cWall, 0.96));
    pMassDark.get(24).addBox(sgn * (W * 0.5 + 0.025), wallBaseY + zocloH * 0.5, 0, 0.06, zocloH, D + 0.04, shadeColor(cDark, 1.1));
  }

  // Rear wall (-Z) spanning full height
  pMassWall.get(24).addBox(0, wallBaseY + bodyH * 0.5, backZ + wallT * 0.5, W, bodyH, wallT, shadeColor(cWall, 0.93));
  pMassDark.get(24).addBox(0, wallBaseY + zocloH * 0.5, backZ - 0.025, W + 0.04, zocloH, 0.06, shadeColor(cDark, 1.08));

  // Interior floor closure behind vestibule & upper ceiling volume (keeps vestibule completely hollow)
  const backCoreD = Math.max(0.5, D - vestD - wallT);
  pMassWall.get(24).addBox(0, wallBaseY + bodyH * 0.5, backZ + wallT + backCoreD * 0.5, W - wallT * 2, bodyH, backCoreD, shadeColor(cInterior, 0.92));
  // Left & right solid interior masses flanking vestibule
  const flankCoreW = Math.max(0.2, (W - portalW - wallT * 2) * 0.5);
  if (flankCoreW > 0.25) {
    for (const sgn of [-1, 1]) {
      pMassWall.get(24).addBox(sgn * (portalW * 0.5 + flankCoreW * 0.5), wallBaseY + gfWallH * 0.5, frontZ - wallT - vestD * 0.5, flankCoreW, gfWallH, vestD, shadeColor(cInterior, 0.95));
    }
  }
  // Upper-floor solid volume cap above vestibule
  pMassWall.get(24).addBox(0, upperStartY + upperH * 0.5, frontZ - wallT - vestD * 0.5, W - wallT * 2, upperH, vestD, shadeColor(cInterior, 0.95));

  // Architectural corner pilasters & stepped accent piers
  for (const sgnX of [-1, 1]) {
    for (const sgnZ of [-1, 1]) {
      pMassTrim.get(24).addBox(sgnX * (W * 0.5 + 0.02), wallBaseY + bodyH * 0.5, sgnZ * (D * 0.5 + 0.02), 0.34, bodyH, 0.34, cCantera);
      // Base & capital collar on each corner pilaster
      pMassTrim.get(24).addBox(sgnX * (W * 0.5 + 0.02), wallBaseY + 0.28, sgnZ * (D * 0.5 + 0.02), 0.44, 0.56, 0.44, shadeColor(cCantera, 0.9));
      pMassTrim.get(24).addBox(sgnX * (W * 0.5 + 0.02), roofSlabY - 0.14, sgnZ * (D * 0.5 + 0.02), 0.46, 0.28, 0.46, shadeColor(cCantera, 1.04));
    }
  }

  // Stepped mid-facade accent projection on wider footprints
  if (W >= 18.0) {
    const projW = Math.min(portalW + 4.8, W * 0.42);
    const leftPW = (projW - portalW) * 0.5;
    for (const sgn of [-1, 1]) {
      pMassWall.get(24).addBox(sgn * (portalW * 0.5 + leftPW * 0.5), wallBaseY + gfWallH * 0.5, frontZ + 0.09, leftPW, gfWallH, 0.18, shadeColor(cWallAlt, 1.04));
    }
    pMassWall.get(24).addBox(0, upperStartY + upperH * 0.5, frontZ + 0.09, projW, upperH, 0.18, shadeColor(cWallAlt, 1.04));
  }

  // Horizontal stringcourse moldings between floors (split around doorway on ground level)
  for (let f = 1; f <= floors; f++) {
    const bandY = wallBaseY + f * floorH;
    if (f < floors) {
      pMassTrim.get(24).addBox(0, bandY, frontZ + 0.06, W + 0.26, 0.18, 0.16, cTrim);
      pMassTrim.get(24).addBox(0, bandY, backZ - 0.05, W + 0.20, 0.16, 0.14, cTrim);
      for (const sgn of [-1, 1]) {
        pMassTrim.get(24).addBox(sgn * (W * 0.5 + 0.05), bandY, 0, 0.14, 0.16, D + 0.20, cTrim);
      }
    }
  }

  // Deep molded cornice belt at roofline
  pMassTrim.get(24).addBox(0, roofSlabY, frontZ + 0.11, W + 0.42, 0.22, 0.28, shadeColor(cTrim, 1.02));
  pMassTrim.get(24).addBox(0, roofSlabY, backZ - 0.09, W + 0.36, 0.20, 0.24, shadeColor(cTrim, 0.98));
  for (const sgn of [-1, 1]) {
    pMassTrim.get(24).addBox(sgn * (W * 0.5 + 0.09), roofSlabY, 0, 0.24, 0.20, D + 0.36, shadeColor(cTrim, 0.99));
  }
  // Dentil blocks along +Z cornice
  const dentilCount = Math.max(8, Math.floor(W / 0.65));
  for (let i = 0; i < dentilCount; i++) {
    const dx = -W * 0.48 + (W * 0.96 * i) / Math.max(1, dentilCount - 1);
    pMassTrim.get(24).addBox(dx, roofSlabY - 0.17, frontZ + 0.11, 0.18, 0.14, 0.16, shadeColor(cCantera, 0.94));
  }

  // =========================================================================
  // 3. street_facade_windows
  // =========================================================================
  const gWin = scene.createMeshGroup("street_facade_windows");
  const pWinTrim = createPrimPool(gWin, mCantera, "win_trim");
  const pWinGlass = createPrimPool(gWin, mGlass, "win_glass");
  const pWinIron = createPrimPool(gWin, mIron, "win_iron");
  const pWinWall = createPrimPool(gWin, mStucco, "win_wall");
  const pWinAccent = createPrimPool(gWin, mRoof, "win_accent");

  // Ground floor +Z flanking windows (never crossing doorway)
  const bayWidthAvail = (W - portalW) * 0.5 - 0.4;
  const gfWinsPerSide = Math.max(1, Math.floor(bayWidthAvail / 2.8));
  if (bayWidthAvail >= 1.2) {
    for (const sgn of [-1, 1]) {
      for (let i = 0; i < gfWinsPerSide; i++) {
        const u0 = portalW * 0.5 + 0.3;
        const step = bayWidthAvail / gfWinsPerSide;
        const wx = sgn * (u0 + step * (i + 0.5));
        const ww = Math.min(isCommercial ? 2.25 : 1.55, step * 0.68);
        const wh = isCommercial ? Math.min(2.45, floorH * 0.72) : Math.min(1.85, floorH * 0.52);
        const wy = isCommercial ? wallBaseY + wh * 0.5 + 0.42 : wallBaseY + floorH * 0.56;
        addFramedWindow(
          pWinTrim.get(600), pWinGlass.get(120), pWinIron.get(1000), pWinWall.get(360),
          wx, wy, frontZ + 0.01, "+Z", ww, wh, 0.14,
          cTrim, cGlass, cIron, cWall, rng, false, !isCommercial
        );
        if (isCommercial) {
          // Striped terracotta/cream storefront awning canopy
          const awZ = frontZ + 0.58;
          const awY = wy + wh * 0.5 + 0.16;
          const awW = ww + 0.36;
          const stripes = 5;
          for (let s = 0; s < stripes; s++) {
            const sx = wx - awW * 0.5 + (awW * (s + 0.5)) / stripes;
            const sc = s % 2 === 0 ? cAccent : cTrim;
            pWinAccent.get(24).addBox(sx, awY, awZ, awW / stripes - 0.01, 0.09, 1.05, sc);
          }
          pWinIron.get(24).addBox(wx - awW * 0.46, awY - 0.22, frontZ + 0.48, 0.04, 0.46, 0.04, cIron);
          pWinIron.get(24).addBox(wx + awW * 0.46, awY - 0.22, frontZ + 0.48, 0.04, 0.46, 0.04, cIron);
        }
      }
    }
  }

  // Upper floor +Z facade windows with wrought-iron balconies (herreria)
  const upperCols = Math.max(3, Math.floor((W - 1.2) / 2.7));
  const upperStep = (W - 1.4) / upperCols;
  for (let f = 1; f < floors; f++) {
    const wy = wallBaseY + f * floorH + floorH * 0.52;
    for (let c = 0; c < upperCols; c++) {
      const wx = -(W - 1.4) * 0.5 + upperStep * (c + 0.5);
      const ww = Math.min(1.62, upperStep * 0.58);
      const wh = Math.min(2.15, floorH * 0.62);
      const hasBalcony = (c % 2 === 0) || upperCols <= 3 || f === 1;
      addFramedWindow(
        pWinTrim.get(600), pWinGlass.get(120), pWinIron.get(1200), pWinWall.get(360),
        wx, wy, frontZ + 0.01, "+Z", ww, wh, 0.16,
        cTrim, cGlass, cIron, cWall, rng, hasBalcony, !hasBalcony
      );
    }
  }

  // Side (±X) and rear (-Z) fenestration for 360° architectural richness
  const sideCols = Math.max(2, Math.floor((D - 2.0) / 4.2));
  const sideStep = (D - 2.2) / sideCols;
  for (const sgn of [-1, 1]) {
    const norm = sgn > 0 ? "+X" : "-X";
    for (let f = 0; f < floors; f++) {
      const wy = wallBaseY + f * floorH + floorH * 0.56;
      for (let c = 0; c < sideCols; c++) {
        const wz = -(D - 2.2) * 0.5 + sideStep * (c + 0.5);
        addFramedWindow(
          pWinTrim.get(400), pWinGlass.get(100), pWinIron.get(400), pWinWall.get(300),
          sgn * (W * 0.5 + 0.01), wy, wz, norm,
          Math.min(1.38, sideStep * 0.48), Math.min(1.65, floorH * 0.48), 0.12,
          cTrim, cGlass, cIron, cWall, rng, false, false
        );
      }
    }
  }

  const rearCols = Math.max(2, Math.floor((W - 1.8) / 3.8));
  const rearStep = (W - 2.0) / rearCols;
  for (let f = 0; f < floors; f++) {
    const wy = wallBaseY + f * floorH + floorH * 0.56;
    for (let c = 0; c < rearCols; c++) {
      const wx = -(W - 2.0) * 0.5 + rearStep * (c + 0.5);
      addFramedWindow(
        pWinTrim.get(400), pWinGlass.get(100), pWinIron.get(400), pWinWall.get(300),
        wx, wy, backZ - 0.01, "-Z",
        Math.min(1.42, rearStep * 0.5), Math.min(1.65, floorH * 0.48), 0.12,
        cTrim, cGlass, cIron, cWall, rng, false, false
      );
    }
  }

  // =========================================================================
  // 4. entrance_main
  // =========================================================================
  const gEnt = scene.createMeshGroup("entrance_main");
  const pEntTrim = createPrimPool(gEnt, mCantera, "ent_trim");
  const pEntIron = createPrimPool(gEnt, mIron, "ent_iron");
  const pEntWall = createPrimPool(gEnt, mStucco, "ent_wall");
  const pEntFloor = createPrimPool(gEnt, mConcrete, "ent_floor");
  const pEntMetal = createPrimPool(gEnt, mMetal, "ent_metal");
  const pEntGlow = createPrimPool(gEnt, mAmberGlow, "ent_glow");

  // Hollow walkable vestibule interior (centered at x=0, z from frontZ inward by vestD)
  const vCenterZ = frontZ - vestD * 0.5;
  // Interior floor slab flush with sidewalkY
  pEntFloor.get(24).addBox(0, sidewalkY + 0.015, vCenterZ, portalW + 0.36, 0.03, vestD + 0.1, cFloorTile);
  // Left & right vestibule interior walls
  for (const sgn of [-1, 1]) {
    pEntWall.get(24).addBox(sgn * (portalW * 0.5 + 0.09), wallBaseY + portalH * 0.5, vCenterZ, 0.18, portalH, vestD, shadeColor(cInterior, 0.96));
    // Wood/cantera wainscot trim inside vestibule
    pEntTrim.get(24).addBox(sgn * (portalW * 0.5 + 0.01), wallBaseY + 0.45, vCenterZ, 0.04, 0.90, vestD - 0.1, cCantera);
  }
  // Vestibule ceiling
  pEntWall.get(24).addBox(0, portalTopY + 0.06, vCenterZ, portalW + 0.36, 0.12, vestD, cTrim);
  // Vestibule back wall with recessed interior wood/glass double door
  const vBackZ = frontZ - vestD;
  pEntWall.get(24).addBox(0, wallBaseY + portalH * 0.5, vBackZ - 0.06, portalW + 0.36, portalH, 0.12, shadeColor(cInterior, 0.88));
  pEntIron.get(24).addBox(0, wallBaseY + portalH * 0.44, vBackZ + 0.04, Math.min(1.9, portalW * 0.68), portalH * 0.82, 0.08, cDark);
  // Brass vertical door pulls
  for (const sgn of [-1, 1]) {
    pEntMetal.get(24).addCylinder(sgn * 0.14, wallBaseY + 0.95, vBackZ + 0.12, 0.018, 0.018, 0.65, 8, cBronze);
  }
  // Warm amber ceiling downlight inside vestibule
  pEntGlow.get(120).addCylinder(0, portalTopY - 0.06, vCenterZ + 0.35, 0.16, 0.16, 0.05, 12, cAmber);

  // Exterior sculpted stone jambs & architrave lintel
  for (const sgn of [-1, 1]) {
    pEntTrim.get(24).addBox(sgn * (portalW * 0.5 + 0.16), wallBaseY + portalH * 0.5, frontZ + 0.06, 0.32, portalH + 0.16, 0.36, cCantera);
    pEntTrim.get(24).addBox(sgn * (portalW * 0.5 + 0.16), wallBaseY + 0.24, frontZ + 0.10, 0.40, 0.48, 0.44, shadeColor(cCantera, 0.88));
    pEntTrim.get(24).addBox(sgn * (portalW * 0.5 + 0.16), portalTopY + 0.08, frontZ + 0.10, 0.42, 0.22, 0.46, shadeColor(cCantera, 1.04));
  }
  pEntTrim.get(24).addBox(0, portalTopY + 0.18, frontZ + 0.12, portalW + 0.84, 0.32, 0.46, cTrim);
  // Keystone accent
  pEntTrim.get(24).addBox(0, portalTopY + 0.24, frontZ + 0.32, 0.36, 0.38, 0.16, cAccent);

  // Cantilevered steel/glass entrance marquee canopy with tie rods
  const canW = portalW + 1.05;
  const canD = Math.min(1.25, frontApronD - 0.38);
  const canY = portalTopY + 0.36;
  pEntIron.get(24).addBox(0, canY, frontZ + canD * 0.5 + 0.02, canW, 0.11, canD, cIron);
  pEntMetal.get(24).addBox(0, canY + 0.07, frontZ + canD * 0.5 + 0.02, canW - 0.16, 0.04, canD - 0.16, cBronze);
  for (const sgn of [-1, 1]) {
    const rx = sgn * (canW * 0.42);
    pEntIron.get(80).addTube(
      [[rx, canY + 0.04, frontZ + canD - 0.12], [rx, canY + 0.72, frontZ + 0.04]],
      0.022, 6, cIron
    );
  }

  // Flanking exterior wall sconces with warm-amber emissive glow
  for (const sgn of [-1, 1]) {
    const sx = sgn * (portalW * 0.5 + 0.44);
    const sy = wallBaseY + Math.min(2.35, portalH * 0.72);
    const sz = frontZ + 0.14;
    pEntIron.get(24).addBox(sx, sy, sz - 0.06, 0.10, 0.26, 0.10, cIron);
    pEntGlow.get(160).addCylinder(sx, sy - 0.10, sz + 0.02, 0.075, 0.095, 0.24, 10, cAmber);
    pEntMetal.get(80).addCylinder(sx, sy + 0.14, sz + 0.02, 0.13, 0.04, 0.08, 10, cBronze);
  }

  // =========================================================================
  // 5. azotea_roof_parapet
  // =========================================================================
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const pRoofSlab = createPrimPool(gRoof, mRoof, "roof_slab");
  const pRoofWall = createPrimPool(gRoof, mStucco, "roof_wall");
  const pRoofTrim = createPrimPool(gRoof, mCantera, "roof_trim");
  const pRoofIron = createPrimPool(gRoof, mIron, "roof_iron");
  const pRoofMetal = createPrimPool(gRoof, mMetal, "roof_metal");
  const pRoofDark = createPrimPool(gRoof, mConcrete, "roof_dark");

  // Waterproof azotea roof slab
  pRoofSlab.get(24).addBox(0, roofSlabY + 0.10, 0, W - 0.24, 0.20, D - 0.24, cRoof);

  // Perimeter parapet walls with overhanging stone coping
  const pThick = 0.26;
  const parCy = roofSlabY + parapetH * 0.5;
  pRoofWall.get(24).addBox(0, parCy, frontZ - pThick * 0.5, W, parapetH, pThick, cWall);
  pRoofWall.get(24).addBox(0, parCy, backZ + pThick * 0.5, W, parapetH, pThick, shadeColor(cWall, 0.94));
  for (const sgn of [-1, 1]) {
    pRoofWall.get(24).addBox(sgn * (W * 0.5 - pThick * 0.5), parCy, 0, pThick, parapetH, D - pThick * 2, shadeColor(cWall, 0.96));
  }
  // Coping caps
  const capY = roofSlabY + parapetH + 0.055;
  pRoofTrim.get(24).addBox(0, capY, frontZ - pThick * 0.5, W + 0.14, 0.11, pThick + 0.12, cTrim);
  pRoofTrim.get(24).addBox(0, capY, backZ + pThick * 0.5, W + 0.14, 0.11, pThick + 0.12, cTrim);
  for (const sgn of [-1, 1]) {
    pRoofTrim.get(24).addBox(sgn * (W * 0.5 - pThick * 0.5), capY, 0, pThick + 0.12, 0.11, D + 0.08, cTrim);
  }
  // Stepped central parapet pediment on +Z street front
  const pedW = Math.min(portalW + 2.2, W * 0.55);
  pRoofWall.get(24).addBox(0, roofSlabY + parapetH + 0.22, frontZ - pThick * 0.5, pedW, 0.44, pThick + 0.04, cWallAlt);
  pRoofTrim.get(24).addBox(0, roofSlabY + parapetH + 0.48, frontZ - pThick * 0.5, pedW + 0.22, 0.11, pThick + 0.16, cCantera);

  // Rooftop stair bulkhead (cubo de escalera)
  const bhW = clamp(W * 0.22, 2.2, 3.6);
  const bhD = clamp(D * 0.22, 2.4, 3.8);
  const bhH = 1.95;
  const bhX = -W * 0.5 + bhW * 0.5 + 1.1;
  const bhZ = -D * 0.5 + bhD * 0.5 + 1.1;
  const roofTopY = roofSlabY + 0.20;
  pRoofWall.get(24).addBox(bhX, roofTopY + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(cWall, 0.96));
  pRoofTrim.get(24).addBox(bhX, roofTopY + bhH + 0.07, bhZ, bhW + 0.22, 0.14, bhD + 0.22, cTrim);
  // Roof-access door
  pRoofIron.get(24).addBox(bhX, roofTopY + 0.95, bhZ + bhD * 0.5 + 0.03, 0.88, 1.82, 0.06, cDark);

  // Lathed tinaco water tank on steel stand
  const tkX = W * 0.5 - 1.55;
  const tkZ = -D * 0.5 + 1.65;
  const standH = 1.05;
  for (const lx of [-0.42, 0.42]) {
    for (const lz of [-0.42, 0.42]) {
      pRoofIron.get(24).addBox(tkX + lx, roofTopY + standH * 0.5, tkZ + lz, 0.07, standH, 0.07, cIron);
    }
  }
  pRoofIron.get(24).addBox(tkX, roofTopY + standH + 0.04, tkZ, 1.02, 0.08, 1.02, cIron);
  const tinacoProf = [
    [0.01, 0.0],
    [0.52, 0.0],
    [0.56, 0.12],
    [0.54, 0.45],
    [0.57, 0.50],
    [0.54, 0.92],
    [0.44, 1.12],
    [0.24, 1.24],
    [0.24, 1.32],
    [0.01, 1.34],
  ];
  pRoofDark.get(360).addLathe(tkX, roofTopY + standH + 0.08, tkZ, tinacoProf, 16, cTinaco);

  // Solar water heater panels (warm bronze/obsidian frame — zero cool-blue!)
  const solX = clamp(tkX - 2.35, -W * 0.25, W * 0.25);
  const solZ = -D * 0.5 + 1.95;
  const numSol = W >= 14.0 ? 2 : 1;
  for (let s = 0; s < numSol; s++) {
    const sx = solX - s * 1.45;
    pRoofIron.get(24).addBox(sx, roofTopY + 0.35, solZ - 0.38, 0.06, 0.70, 0.06, cIron);
    pRoofIron.get(24).addBox(sx, roofTopY + 0.14, solZ + 0.42, 0.06, 0.28, 0.06, cIron);
    pRoofMetal.get(24).addBox(sx, roofTopY + 0.74, solZ - 0.36, 1.06, 0.28, 0.28, cBronze);
    for (let t = -4; t <= 4; t++) {
      pRoofMetal.get(160).addTube(
        [[sx + t * 0.105, roofTopY + 0.68, solZ - 0.22], [sx + t * 0.105, roofTopY + 0.18, solZ + 0.48]],
        0.032, 6, cIron
      );
    }
  }

  // Screened HVAC condenser unit
  const hvacX = Math.max(-W * 0.32, Math.min(W * 0.32, bhX + bhW * 0.5 + 1.45));
  const hvacZ = Math.min(D * 0.22, bhZ + 0.35);
  addLouveredBox(pRoofDark.get(240), hvacX, roofTopY + 0.55, hvacZ, 1.25, 1.10, 0.92, shadeColor(cConcrete, 0.85), 5);
  pRoofIron.get(120).addCylinder(hvacX, roofTopY + 1.10, hvacZ, 0.34, 0.34, 0.08, 12, cIron);

  // Optional terracotta rooftop pergola on larger blocks
  if (W >= 12.0 && D >= 12.0) {
    const pgW = Math.min(4.6, W * 0.30);
    const pgD = Math.min(3.4, D * 0.24);
    const pgX = W * 0.22;
    const pgZ = D * 0.16;
    const pgH = 2.2;
    for (const px of [-pgW * 0.46, pgW * 0.46]) {
      for (const pz of [-pgD * 0.46, pgD * 0.46]) {
        pRoofIron.get(24).addBox(pgX + px, roofTopY + pgH * 0.5, pgZ + pz, 0.12, pgH, 0.12, cIron);
      }
    }
    const rafters = 8;
    for (let r = 0; r < rafters; r++) {
      const rx = pgX - pgW * 0.5 + (pgW * r) / (rafters - 1);
      pRoofTrim.get(24).addBox(rx, roofTopY + pgH + 0.08, pgZ, 0.09, 0.14, pgD + 0.25, cTerracotta);
    }
  }

  // Assemble hierarchical glTF scene nodes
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
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile} (${stats.triangles} tris, ${stats.kb} KB, minY=${stats.bboxMin[1]})`);
}

build();
