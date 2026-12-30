#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Generator for Shard B0138
 * Title: Bloque Real Vallarta Calle Johann Sebastián Bach #138
 * Style: Residencial Tapatia Modernista (3 floors)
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
const SHARD_ID = "B0138";

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashId(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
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
  const parts = [];
  const makePart = () => {
    const mb = grp.addPrimitive(matIdx, `${baseName}_${parts.length}`);
    parts.push(mb);
    return mb;
  };
  let cur = makePart();
  return {
    get(reserveVerts = 2400) {
      if (cur.vertexCount + reserveVerts > maxVerts && cur.vertexCount > 0) {
        cur = makePart();
      }
      return cur;
    },
  };
}

function addFramedWindow(
  poolGlass,
  poolTrim,
  poolIron,
  cx,
  cy,
  cz,
  w,
  h,
  normalAxis,
  sign,
  colGlass,
  colTrim,
  colIron,
  opts = {}
) {
  const depth = opts.recess ?? 0.14;
  const frameT = opts.frameT ?? 0.12;
  const frameD = opts.frameD ?? 0.16;
  const hasBalcony = Boolean(opts.balcony);
  const isZ = normalAxis === "z";
  const gMb = poolGlass.get(120);
  const tMb = poolTrim.get(400);
  const iMb = poolIron.get(500);

  if (isZ) {
    const faceZ = cz;
    const glassZ = faceZ - sign * (depth * 0.48);
    // Recessed dark bronze/obsidian glazing
    gMb.addBox(cx, cy, glassZ, w - frameT * 1.4, h - frameT * 1.4, 0.04, colGlass, { uvScale: 0.6 });
    // Center mullion & transom
    iMb.addBox(cx, cy, glassZ + sign * 0.03, 0.055, h - frameT * 1.5, 0.05, colIron);
    iMb.addBox(cx, cy + h * 0.12, glassZ + sign * 0.03, w - frameT * 1.5, 0.055, 0.05, colIron);
    // Outer frame jambs, lintel, sill
    tMb.addBox(cx - w * 0.5 + frameT * 0.5, cy, faceZ + sign * 0.02, frameT, h, frameD, colTrim);
    tMb.addBox(cx + w * 0.5 - frameT * 0.5, cy, faceZ + sign * 0.02, frameT, h, frameD, colTrim);
    tMb.addBox(cx, cy + h * 0.5 + frameT * 0.35, faceZ + sign * 0.05, w + 0.16, frameT * 1.15, frameD + 0.09, shadeColor(colTrim, 1.05));
    // Projecting sill molding
    tMb.addBox(cx, cy - h * 0.5 - frameT * 0.35, faceZ + sign * 0.07, w + 0.22, frameT * 0.95, frameD + 0.14, shadeColor(colTrim, 0.92));
    // Keystone / subtle corbels under sill
    if (opts.ornate) {
      tMb.addBox(cx, cy + h * 0.5 + frameT * 0.9, faceZ + sign * 0.08, 0.2, 0.16, 0.12, shadeColor(colTrim, 1.08));
      tMb.addBox(cx - w * 0.38, cy - h * 0.5 - frameT * 1.1, faceZ + sign * 0.06, 0.12, 0.14, 0.12, shadeColor(colTrim, 0.88));
      tMb.addBox(cx + w * 0.38, cy - h * 0.5 - frameT * 1.1, faceZ + sign * 0.06, 0.12, 0.14, 0.12, shadeColor(colTrim, 0.88));
    }
    if (hasBalcony) {
      const balD = opts.balconyDepth ?? 0.62;
      const balW = w + 0.36;
      const slabY = cy - h * 0.5 - 0.14;
      const slabZ = faceZ + sign * (balD * 0.5);
      // Balcony slab & molded edge
      tMb.addBox(cx, slabY, slabZ, balW, 0.14, balD, shadeColor(colTrim, 0.9));
      tMb.addBox(cx, slabY - 0.09, slabZ - sign * 0.05, balW - 0.1, 0.07, balD - 0.08, shadeColor(colTrim, 0.78));
      // Corbel brackets underneath
      for (const bx of [-balW * 0.36, 0, balW * 0.36]) {
        tMb.addBox(cx + bx, slabY - 0.2, faceZ + sign * (balD * 0.3), 0.12, 0.18, balD * 0.52, shadeColor(colTrim, 0.82));
      }
      // Herreria wrought-iron railing
      const railH = 0.95;
      const railZ = faceZ + sign * (balD - 0.06);
      const railY = slabY + 0.07 + railH;
      iMb.addBox(cx, railY, railZ, balW - 0.08, 0.05, 0.06, colIron);
      iMb.addBox(cx, slabY + 0.18, railZ, balW - 0.08, 0.035, 0.04, colIron);
      // Side top & bottom rails
      for (const sx of [-1, 1]) {
        const px = cx + sx * (balW * 0.5 - 0.05);
        iMb.addBox(px, railY, slabZ, 0.05, 0.05, balD - 0.06, colIron);
        iMb.addBox(px, slabY + 0.18, slabZ, 0.035, 0.035, balD - 0.06, colIron);
        iMb.addBox(px, slabY + 0.07 + railH * 0.5, railZ, 0.055, railH, 0.055, colIron);
      }
      const nBars = Math.max(5, Math.round(balW / 0.16));
      for (let bi = 0; bi <= nBars; bi++) {
        const bx = cx - (balW * 0.5 - 0.08) + ((balW - 0.16) * bi) / nBars;
        iMb.addCylinder(bx, slabY + 0.07, railZ, 0.016, 0.016, railH, 6, colIron);
      }
      for (const sx of [-1, 1]) {
        const px = cx + sx * (balW * 0.5 - 0.05);
        const sBars = 3;
        for (let bi = 1; bi < sBars; bi++) {
          const bz = faceZ + sign * ((balD - 0.08) * (bi / sBars));
          iMb.addCylinder(px, slabY + 0.07, bz, 0.014, 0.014, railH, 6, colIron);
        }
      }
    }
  } else {
    const faceX = cx;
    const glassX = faceX - sign * (depth * 0.48);
    gMb.addBox(glassX, cy, cz, 0.04, h - frameT * 1.4, w - frameT * 1.4, colGlass, { uvScale: 0.6 });
    iMb.addBox(glassX + sign * 0.03, cy, cz, 0.05, h - frameT * 1.5, 0.05, colIron);
    iMb.addBox(glassX + sign * 0.03, cy + h * 0.1, cz, 0.05, 0.05, w - frameT * 1.5, colIron);
    tMb.addBox(faceX + sign * 0.02, cy, cz - w * 0.5 + frameT * 0.5, frameD, h, frameT, colTrim);
    tMb.addBox(faceX + sign * 0.02, cy, cz + w * 0.5 - frameT * 0.5, frameD, h, frameT, colTrim);
    tMb.addBox(faceX + sign * 0.04, cy + h * 0.5 + frameT * 0.35, cz, frameD + 0.08, frameT * 1.1, w + 0.14, shadeColor(colTrim, 1.05));
    tMb.addBox(faceX + sign * 0.06, cy - h * 0.5 - frameT * 0.35, cz, frameD + 0.12, frameT * 0.9, w + 0.2, shadeColor(colTrim, 0.92));
  }
}

function build() {
  const queuePath = path.resolve(__dirname, "../../WORK_QUEUE.json");
  const queueData = JSON.parse(fs.readFileSync(queuePath, "utf8"));
  const list = Array.isArray(queueData) ? queueData : queueData.shards || queueData.items || [];
  const entry = list.find((e) => e.id === SHARD_ID);
  if (!entry) throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);

  const rng = mulberry32(hashId(entry.id));
  const widthX = entry.dimensionsM.widthX;
  const heightY = entry.dimensionsM.heightY;
  const depthZ = entry.dimensionsM.depthZ;
  const floors = Math.max(1, entry.floors || 2);
  const isCommercial = String(entry.architecturalStyle || "").toLowerCase().includes("comercial");

  // Palette (Zero-Blue OLED sanitized)
  const rawPal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const colStucco = hexToLinear(sanitizeHex(rawPal[0], "#A89B8B"));
  const colTrim = hexToLinear(sanitizeHex(rawPal[1], "#E8DDD0"));
  const colAccentWall = hexToLinear(sanitizeHex(rawPal[2], "#C88A5A"));
  const colCantera = hexToLinear(sanitizeHex(rawPal[3], "#D9C3A8"));
  const colIron = hexToLinear(sanitizeHex(rawPal[4], "#4A403A"));
  const colAccentUi = hexToLinear(sanitizeHex(entry.uiAccentHex, "#D8914E"));

  const colSidewalk = hexToLinear("#B7AFA4");
  const colCurb = hexToLinear("#8F877D");
  const colSoil = hexToLinear("#4D3928");
  const colTrunk = hexToLinear("#4E3524");
  const colFoliage = hexToLinear(rng() > 0.5 ? "#355E3B" : "#2D6A4F");
  const colRoofTerracotta = hexToLinear(isCommercial ? "#C97B4B" : "#A64B2A");
  const colRoofElasto = hexToLinear("#DCD4C8");
  const colGlass = hexToLinear("#2A221C");
  const colAmberGlow = hexToLinear("#FFB74D");
  const colTinaco = hexToLinear("#2B2622");
  const colSteel = hexToLinear("#6B6560");
  const colSolarPanel = hexToLinear("#382B20");
  const colWood = hexToLinear("#5C3D28");
  const colPlinth = shadeColor(colCantera, 0.72);

  // Dimensions layout
  const sidewalkH = 0.16;
  const frontCurbPad = Math.min(1.65, Math.max(0.95, depthZ * 0.1));
  const sideCurbPad = widthX < 7.0 ? 0.25 : 0.45;
  const rearPad = 0.35;

  const bldgW = Math.max(3.6, widthX - sideCurbPad * 2);
  const bldgD = Math.max(5.5, depthZ - frontCurbPad - rearPad);
  const frontFacadeZ = bldgD * 0.5 - (frontCurbPad - rearPad) * 0.5;
  const rearFacadeZ = frontFacadeZ - bldgD;
  const centerZ = (frontFacadeZ + rearFacadeZ) * 0.5;

  const totalSidewalkZ0 = rearFacadeZ - rearPad;
  const totalSidewalkZ1 = frontFacadeZ + frontCurbPad;
  const sidewalkCenterZ = (totalSidewalkZ0 + totalSidewalkZ1) * 0.5;
  const sidewalkD = totalSidewalkZ1 - totalSidewalkZ0;

  const wallBaseY = sidewalkH;
  const parapetH = isCommercial ? 0.85 : 0.72;
  const usableWallH = Math.max(3.8, heightY - wallBaseY - parapetH);
  const floorH = usableWallH / floors;
  const roofSlabY = wallBaseY + usableWallH;

  // Entrance portal geometry (strictly hollow & walkable)
  const portalW = widthX < 6.0
    ? Math.max(2.4, Math.min(2.8, widthX * 0.5))
    : Math.min(3.4, Math.max(2.6, bldgW * 0.24));
  const portalH = clamp(floorH * 0.88, 3.2, 3.65);
  const vestD = Math.min(4.8, bldgD * 0.45);
  const wallT = 0.34;

  const scene = new GltfSceneBuilder(`${SHARD_ID}_Scene`);
  const matConcrete = scene.addMaterial("mat_concrete", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const matStucco = scene.addMaterial("mat_stucco", { roughnessFactor: 0.86, metallicFactor: 0.03 });
  const matCantera = scene.addMaterial("mat_cantera", { roughnessFactor: 0.78, metallicFactor: 0.05 });
  const matIron = scene.addMaterial("mat_herreria", { roughnessFactor: 0.46, metallicFactor: 0.72 });
  const matGlass = scene.addMaterial("mat_glass_bronze", { roughnessFactor: 0.14, metallicFactor: 0.25 });
  const matRoof = scene.addMaterial("mat_azotea", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const matFoliage = scene.addMaterial("mat_foliage", { roughnessFactor: 0.82, metallicFactor: 0.0, doubleSided: true });
  const matAmberGlow = scene.addMaterial("mat_amber_glow", {
    roughnessFactor: 0.3,
    metallicFactor: 0.0,
    emissiveFactor: [0.95, 0.55, 0.15],
  });
  const matSolar = scene.addMaterial("mat_solar_bronze", { roughnessFactor: 0.22, metallicFactor: 0.65 });

  // =========================================================
  // 1. banqueta_016m_curb
  // =========================================================
  const grpBanqueta = scene.createMeshGroup("banqueta_016m_curb");
  const poolBqConc = createPrimPool(grpBanqueta, matConcrete, "bq_conc");
  const poolBqIron = createPrimPool(grpBanqueta, matIron, "bq_iron");
  const poolBqFol = createPrimPool(grpBanqueta, matFoliage, "bq_fol");
  const poolBqGlow = createPrimPool(grpBanqueta, matAmberGlow, "bq_glow");

  // Main continuous 0.16m raised concrete sidewalk slab resting cleanly at Y=0.000
  const bqMb = poolBqConc.get(1500);
  bqMb.addBox(0, sidewalkH * 0.5, sidewalkCenterZ, widthX, sidewalkH, sidewalkD, colSidewalk, { uvScale: 0.4 });

  // Beveled front curb stones along +Z street front
  const curbSegs = Math.max(4, Math.round(widthX / 1.4));
  const curbW = widthX / curbSegs;
  for (let i = 0; i < curbSegs; i++) {
    const cx = -widthX * 0.5 + curbW * (i + 0.5);
    const inEntryApron = Math.abs(cx) < portalW * 0.6;
    const ch = inEntryApron ? sidewalkH * 0.55 : sidewalkH;
    const cz = totalSidewalkZ1 + 0.05;
    bqMb.addBox(cx, ch * 0.5, cz, curbW - 0.025, ch, 0.16, inEntryApron ? shadeColor(colCurb, 1.08) : colCurb, { uvScale: 0.8 });
    // Subtle beveled nose
    bqMb.addBox(cx, ch - 0.025, cz + 0.055, curbW - 0.03, 0.05, 0.06, shadeColor(colCurb, 0.92));
  }

  // Side curb apron strips
  for (const sx of [-1, 1]) {
    bqMb.addBox(sx * (widthX * 0.5 + 0.03), sidewalkH * 0.48, sidewalkCenterZ, 0.08, sidewalkH * 0.96, sidewalkD, shadeColor(colCurb, 0.9));
  }

  // Recessed entry driveway/pedestrian apron ramp paving in front of entrance_main
  bqMb.addBox(0, sidewalkH * 0.5 + 0.004, frontFacadeZ + frontCurbPad * 0.5, portalW + 0.9, sidewalkH - 0.008, frontCurbPad - 0.08, shadeColor(colCantera, 0.84), { uvScale: 0.65 });
  // Decorative tactile paver strips
  const nPavers = 6;
  for (let i = 0; i < nPavers; i++) {
    const pz = frontFacadeZ + 0.25 + ((frontCurbPad - 0.45) * i) / Math.max(1, nPavers - 1);
    bqMb.addBox(0, sidewalkH + 0.006, pz, portalW + 0.2, 0.012, 0.08, shadeColor(colCurb, 0.72));
  }

  // Off-asphalt planter pit(s) + sculpted tree/shrub (never blocking entrance_main!)
  const planterSideXs = [];
  if (widthX >= 9.0) {
    planterSideXs.push(-(widthX * 0.5 - 1.15), widthX * 0.5 - 1.15);
  } else {
    planterSideXs.push((rng() > 0.5 ? 1 : -1) * (widthX * 0.5 - 0.72));
  }
  const pitZ = totalSidewalkZ1 - Math.min(0.62, frontCurbPad * 0.45);
  for (const px of planterSideXs) {
    const pitW = widthX < 7.0 ? 0.82 : 1.18;
    const pitD = Math.min(0.85, frontCurbPad * 0.62);
    // Raised planter curb rim
    bqMb.addBox(px, sidewalkH + 0.07, pitZ - pitD * 0.5, pitW + 0.14, 0.14, 0.1, colCurb);
    bqMb.addBox(px, sidewalkH + 0.07, pitZ + pitD * 0.5, pitW + 0.14, 0.14, 0.1, colCurb);
    bqMb.addBox(px - pitW * 0.5, sidewalkH + 0.07, pitZ, 0.1, 0.14, pitD, colCurb);
    bqMb.addBox(px + pitW * 0.5, sidewalkH + 0.07, pitZ, 0.1, 0.14, pitD, colCurb);
    // Soil bed
    bqMb.addBox(px, sidewalkH + 0.04, pitZ, pitW - 0.08, 0.08, pitD - 0.08, colSoil);
    // Sculpted tree/shrub seated cleanly on soil bed
    const folMb = poolBqFol.get(4000);
    const treeH = widthX < 7.0 ? 2.4 + rng() * 0.6 : 3.2 + rng() * 1.1;
    const treeR = widthX < 7.0 ? 0.65 : 0.95 + rng() * 0.25;
    folMb.addTreeCluster(px, sidewalkH + 0.07, pitZ, widthX < 7.0 ? 5 : 4, treeR, treeH, colTrunk, colFoliage, { seed: hashId(entry.id) + Math.round(px * 10) });
    // Accent border shrubs inside planter
    for (const dx of [-pitW * 0.28, pitW * 0.28]) {
      folMb.addSphere(px + dx, sidewalkH + 0.22, pitZ + pitD * 0.15, 0.18, 0.15, 0.18, 8, 10, shadeColor(colFoliage, 1.12));
      folMb.addSphere(px - dx, sidewalkH + 0.2, pitZ - pitD * 0.15, 0.16, 0.13, 0.16, 8, 10, shadeColor(colFoliage, 0.92));
    }
  }

  // Bollards framing entrance apron
  const bqIron = poolBqIron.get(1600);
  const bqGlow = poolBqGlow.get(600);
  for (const sx of [-1, 1]) {
    const bx = sx * Math.min(widthX * 0.5 - 0.3, portalW * 0.5 + 0.55);
    const bz = totalSidewalkZ1 - 0.22;
    bqIron.addCylinder(bx, sidewalkH, bz, 0.095, 0.088, 0.07, 14, shadeColor(colIron, 0.85));
    bqIron.addCylinder(bx, sidewalkH + 0.07, bz, 0.068, 0.062, 0.71, 14, colIron);
    bqIron.addRing(bx, sidewalkH + 0.61, bz, 0.058, 0.076, 0.028, 14, shadeColor(colIron, 1.2));
    bqIron.addRing(bx, sidewalkH + 0.72, bz, 0.058, 0.076, 0.028, 14, shadeColor(colIron, 1.2));
    bqIron.addCylinder(bx, sidewalkH + 0.78, bz, 0.074, 0.058, 0.06, 14, shadeColor(colIron, 1.25));
    bqGlow.addCylinder(bx, sidewalkH + 0.64, bz, 0.069, 0.069, 0.075, 14, colAmberGlow);
  }

  // Subtle street lamp on wider blocks
  if (widthX >= 13.0) {
    const lx = (rng() > 0.5 ? 1 : -1) * (widthX * 0.5 - 0.42);
    const lz = totalSidewalkZ1 - 0.24;
    bqIron.addCylinder(lx, sidewalkH, lz, 0.11, 0.08, 0.65, 10, colIron);
    bqIron.addCylinder(lx, sidewalkH + 0.65, lz, 0.065, 0.05, 3.6, 10, colIron);
    bqIron.addBox(lx, sidewalkH + 4.28, lz - 0.28, 0.08, 0.08, 0.62, colIron);
    bqIron.addBox(lx, sidewalkH + 4.35, lz - 0.58, 0.32, 0.1, 0.42, shadeColor(colIron, 1.15));
    bqGlow.addBox(lx, sidewalkH + 4.28, lz - 0.58, 0.26, 0.05, 0.34, colAmberGlow);
  }

  // =========================================================
  // 2. primary_building_mass
  // =========================================================
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const poolMass = createPrimPool(grpMass, matStucco, "mass_stucco");
  const poolMassTrim = createPrimPool(grpMass, matCantera, "mass_cantera");
  const massMb = poolMass.get(4000);
  const massTrim = poolMassTrim.get(2000);

  const leftBayW = Math.max(0.75, (bldgW - portalW) * 0.5);
  const rightBayW = leftBayW;
  const gFloorH = floorH;

  // Ground floor +Z front wall SPLIT around entrance_main cutout (genuinely hollow!)
  const frontWallZ = frontFacadeZ - wallT * 0.5;
  // Left bay
  massMb.addBox(-(portalW * 0.5 + leftBayW * 0.5), wallBaseY + gFloorH * 0.5, frontWallZ, leftBayW, gFloorH, wallT, colStucco, { uvScale: 0.35 });
  // Right bay
  massMb.addBox(portalW * 0.5 + rightBayW * 0.5, wallBaseY + gFloorH * 0.5, frontWallZ, rightBayW, gFloorH, wallT, colStucco, { uvScale: 0.35 });
  // Upper lintel/spandrel above doorway
  const spandrelH = gFloorH - portalH;
  if (spandrelH > 0.05) {
    massMb.addBox(0, wallBaseY + portalH + spandrelH * 0.5, frontWallZ, portalW, spandrelH, wallT, colStucco, { uvScale: 0.35 });
  }

  // Ground floor plinth / zoclo (also split around doorway!)
  const plinthH = 0.65;
  massTrim.addBox(-(portalW * 0.5 + leftBayW * 0.5), wallBaseY + plinthH * 0.5, frontFacadeZ + 0.03, leftBayW, plinthH, 0.08, colPlinth);
  massTrim.addBox(portalW * 0.5 + rightBayW * 0.5, wallBaseY + plinthH * 0.5, frontFacadeZ + 0.03, rightBayW, plinthH, 0.08, colPlinth);

  // Side walls (ground floor, solid) & rear wall (ground floor, solid)
  massMb.addBox(-(bldgW * 0.5 - wallT * 0.5), wallBaseY + gFloorH * 0.5, centerZ - wallT * 0.5, wallT, gFloorH, bldgD - wallT, shadeColor(colStucco, 0.94));
  massMb.addBox(bldgW * 0.5 - wallT * 0.5, wallBaseY + gFloorH * 0.5, centerZ - wallT * 0.5, wallT, gFloorH, bldgD - wallT, shadeColor(colStucco, 0.94));
  massMb.addBox(0, wallBaseY + gFloorH * 0.5, rearFacadeZ + wallT * 0.5, bldgW - wallT * 2, gFloorH, wallT, shadeColor(colStucco, 0.88));

  // Interior ground floor mass behind vestibule (keeps vestibule hollow from frontFacadeZ to frontFacadeZ - vestD)
  const coreBackD = bldgD - vestD - wallT;
  if (coreBackD > 0.4) {
    massMb.addBox(0, wallBaseY + gFloorH * 0.5, rearFacadeZ + wallT + coreBackD * 0.5, bldgW - wallT * 2, gFloorH, coreBackD, shadeColor(colStucco, 0.9));
  }
  // Side interior ground floor bays beside vestibule
  massMb.addBox(-(portalW * 0.5 + leftBayW * 0.5 - wallT * 0.5), wallBaseY + gFloorH * 0.5, frontFacadeZ - wallT - (vestD - wallT) * 0.5, Math.max(0.4, leftBayW - wallT), gFloorH, Math.max(0.4, vestD - wallT), shadeColor(colStucco, 0.92));
  massMb.addBox(portalW * 0.5 + rightBayW * 0.5 - wallT * 0.5, wallBaseY + gFloorH * 0.5, frontFacadeZ - wallT - (vestD - wallT) * 0.5, Math.max(0.4, rightBayW - wallT), gFloorH, Math.max(0.4, vestD - wallT), shadeColor(colStucco, 0.92));

  // Upper floor stepped masses
  for (let fl = 1; fl < floors; fl++) {
    const fy0 = wallBaseY + fl * floorH;
    const stepBack = fl === floors - 1 && floors >= 3 ? 0.45 : 0.0;
    const flW = bldgW - (stepBack > 0 ? 0.2 : 0);
    const flD = bldgD - stepBack;
    const flZ = centerZ - stepBack * 0.5;
    const flCol = fl % 2 === 1 ? shadeColor(colStucco, 1.03) : colAccentWall;
    massMb.addBox(0, fy0 + floorH * 0.5, flZ, flW, floorH, flD, flCol, { uvScale: 0.35 });
    // Accent horizontal facade panel band on upper floors
    massMb.addBox(0, fy0 + floorH * 0.14, flZ + flD * 0.5 + 0.02, flW * 0.96, 0.28, 0.06, shadeColor(colAccentWall, 0.95));
  }

  // Side plinths and rear plinth
  for (const sx of [-1, 1]) {
    massTrim.addBox(sx * (bldgW * 0.5 + 0.02), wallBaseY + plinthH * 0.5, centerZ, 0.06, plinthH, bldgD, colPlinth);
  }
  massTrim.addBox(0, wallBaseY + plinthH * 0.5, rearFacadeZ - 0.02, bldgW, plinthH, 0.06, shadeColor(colPlinth, 0.92));

  // Structural corner pilasters spanning full height
  for (const sx of [-1, 1]) {
    massTrim.addBox(sx * (bldgW * 0.5 - 0.18), wallBaseY + usableWallH * 0.5, frontFacadeZ + 0.06, 0.42, usableWallH, 0.16, colCantera);
    massTrim.addBox(sx * (bldgW * 0.5 - 0.18), wallBaseY + usableWallH * 0.5, rearFacadeZ - 0.05, 0.38, usableWallH, 0.12, shadeColor(colCantera, 0.88));
  }

  // =========================================================
  // 3. street_facade_windows
  // =========================================================
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const poolWinGlass = createPrimPool(grpWin, matGlass, "win_glass");
  const poolWinTrim = createPrimPool(grpWin, matCantera, "win_trim");
  const poolWinIron = createPrimPool(grpWin, matIron, "win_iron");
  const poolWinAccent = createPrimPool(grpWin, matStucco, "win_accent");

  // Stringcourse & cornice bands across +Z front (above ground floor & top)
  const wTrim = poolWinTrim.get(3000);
  for (let fl = 1; fl <= floors; fl++) {
    const bandY = wallBaseY + fl * floorH;
    wTrim.addCorniceProfile(
      -bldgW * 0.5 - 0.12,
      bandY - 0.12,
      frontFacadeZ,
      bldgW + 0.24,
      fl === floors ? 0.36 : 0.22,
      [
        [0, 0],
        [0.12, 0.05],
        [0.18, 0.14],
        [0.26, 0.22],
        [0.28, 0.3],
        [0, 0.3],
      ],
      colTrim
    );
    // Side stringcourse ledges
    for (const sx of [-1, 1]) {
      wTrim.addBox(sx * (bldgW * 0.5 + 0.08), bandY, centerZ, 0.18, 0.18, bldgD + 0.16, colTrim);
    }
  }

  // Commercial signage fascia band above ground floor portal
  if (isCommercial) {
    const wAcc = poolWinAccent.get(500);
    wAcc.addBox(0, wallBaseY + portalH + 0.36, frontFacadeZ + 0.14, Math.min(bldgW - 0.8, portalW + 2.8), 0.36, 0.16, colAccentUi);
    wTrim.addBox(0, wallBaseY + portalH + 0.56, frontFacadeZ + 0.18, Math.min(bldgW - 0.6, portalW + 3.0), 0.06, 0.22, shadeColor(colTrim, 0.92));
  }

  // Ground floor windows (split left/right of entrance_main!)
  if (leftBayW >= 1.75) {
    const nSideWin = Math.max(1, Math.floor(leftBayW / 3.2));
    for (const sx of [-1, 1]) {
      for (let i = 0; i < nSideWin; i++) {
        const spanStart = portalW * 0.5 + 0.35;
        const spanEnd = bldgW * 0.5 - 0.55;
        const t = nSideWin === 1 ? 0.5 : i / (nSideWin - 1);
        const wx = sx * (spanStart + (spanEnd - spanStart) * t);
        const winW = Math.min(isCommercial ? 1.95 : 1.35, Math.max(0.85, (spanEnd - spanStart) / nSideWin - 0.45));
        const winH = isCommercial ? floorH * 0.62 : floorH * 0.52;
        const wy = wallBaseY + (isCommercial ? winH * 0.5 + 0.72 : floorH * 0.52);
        addFramedWindow(poolWinGlass, poolWinTrim, poolWinIron, wx, wy, frontFacadeZ + 0.02, winW, winH, "z", 1, colGlass, colTrim, colIron, {
          ornate: true,
          balcony: false,
        });
      }
    }
  }

  // Upper floor front windows + wrought-iron balconies (herreria)
  for (let fl = 1; fl < floors; fl++) {
    const fy0 = wallBaseY + fl * floorH;
    const stepBack = fl === floors - 1 && floors >= 3 ? 0.45 : 0.0;
    const flW = bldgW - (stepBack > 0 ? 0.2 : 0);
    const flFrontZ = centerZ - stepBack * 0.5 + (bldgD - stepBack) * 0.5;
    const nBays = Math.max(1, Math.round(flW / 3.1));
    const usableW = flW - 1.4;
    for (let bi = 0; bi < nBays; bi++) {
      const wx = nBays === 1 ? 0 : -usableW * 0.5 + (usableW * bi) / (nBays - 1);
      const winW = clamp(usableW / nBays - 0.75, 1.05, 1.72);
      const winH = floorH * 0.6;
      const wy = fy0 + floorH * 0.48;
      const hasBal = (bi % 2 === 0 || nBays <= 2);
      addFramedWindow(poolWinGlass, poolWinTrim, poolWinIron, wx, wy, flFrontZ + 0.02, winW, winH, "z", 1, colGlass, colTrim, colIron, {
        ornate: true,
        balcony: hasBal,
        balconyDepth: 0.58,
      });
    }
    // Intermediate pilasters on upper floors
    if (nBays >= 2) {
      for (let pi = 0; pi < nBays - 1; pi++) {
        const px = -usableW * 0.5 + (usableW * (pi + 0.5)) / (nBays - 1);
        wTrim.addBox(px, fy0 + floorH * 0.5, flFrontZ + 0.04, 0.24, floorH - 0.2, 0.1, colCantera);
      }
    }
  }

  // Side facade fenestration (left & right walls)
  const nSideZ = Math.max(1, Math.min(5, Math.floor((bldgD - 2.6) / 4.2)));
  for (let fl = 0; fl < floors; fl++) {
    const fy0 = wallBaseY + fl * floorH;
    const stepBack = fl === floors - 1 && floors >= 3 ? 0.45 : 0.0;
    const flW = bldgW - (stepBack > 0 ? 0.2 : 0);
    for (const sx of [-1, 1]) {
      for (let zi = 0; zi < nSideZ; zi++) {
        const zStart = rearFacadeZ + 2.0;
        const zEnd = frontFacadeZ - (fl === 0 ? vestD + 0.8 : 2.0);
        if (zEnd <= zStart + 0.6) continue;
        const tz = nSideZ === 1 ? 0.5 : zi / (nSideZ - 1);
        const wz = zStart + (zEnd - zStart) * tz;
        addFramedWindow(poolWinGlass, poolWinTrim, poolWinIron, sx * (flW * 0.5 + 0.01), fy0 + floorH * 0.52, wz, 1.15, floorH * 0.44, "x", sx, colGlass, colTrim, colIron, {
          ornate: false,
          balcony: false,
        });
      }
    }
  }

  // Rear facade fenestration
  const nRear = Math.max(1, Math.min(4, Math.floor((bldgW - 1.4) / 3.4)));
  for (let fl = 0; fl < floors; fl++) {
    const fy0 = wallBaseY + fl * floorH;
    for (let ri = 0; ri < nRear; ri++) {
      const span = bldgW - 2.2;
      const wx = nRear === 1 ? 0 : -span * 0.5 + (span * ri) / (nRear - 1);
      addFramedWindow(poolWinGlass, poolWinTrim, poolWinIron, wx, fy0 + floorH * 0.54, rearFacadeZ - 0.01, 1.15, floorH * 0.42, "z", -1, colGlass, colTrim, colIron, {
        ornate: false,
        balcony: false,
      });
    }
  }

  // =========================================================
  // 4. entrance_main (Open, Hollow, Walkable Portal)
  // =========================================================
  const grpEnt = scene.createMeshGroup("entrance_main");
  const poolEntTrim = createPrimPool(grpEnt, matCantera, "ent_trim");
  const poolEntStucco = createPrimPool(grpEnt, matStucco, "ent_stucco");
  const poolEntIron = createPrimPool(grpEnt, matIron, "ent_iron");
  const poolEntGlow = createPrimPool(grpEnt, matAmberGlow, "ent_glow");

  const eTrim = poolEntTrim.get(1500);
  const eStuc = poolEntStucco.get(1200);
  const eIron = poolEntIron.get(1200);
  const eGlow = poolEntGlow.get(400);

  // Sculpted outer jambs & lintel/architrave
  for (const sx of [-1, 1]) {
    const jx = sx * (portalW * 0.5 + 0.16);
    eTrim.addBox(jx, wallBaseY + portalH * 0.5, frontFacadeZ + 0.08, 0.34, portalH, 0.44, colCantera);
    // Engaged fluted pilaster column on front face of jamb
    eTrim.addCylinder(jx, wallBaseY + 0.5, frontFacadeZ + 0.3, 0.11, 0.095, portalH - 0.74, 8, shadeColor(colCantera, 1.04), { flutes: 6 });
    // Base pedestal & capital molding on jamb
    eTrim.addBox(jx, wallBaseY + 0.25, frontFacadeZ + 0.12, 0.44, 0.5, 0.52, shadeColor(colCantera, 0.85));
    eTrim.addBox(jx, wallBaseY + portalH - 0.12, frontFacadeZ + 0.12, 0.44, 0.24, 0.5, shadeColor(colCantera, 1.06));
  }
  eTrim.addBox(0, wallBaseY + portalH + 0.18, frontFacadeZ + 0.1, portalW + 0.82, 0.36, 0.48, shadeColor(colCantera, 1.05));
  // Subtle decorative keystone above entrance
  eTrim.addBox(0, wallBaseY + portalH + 0.22, frontFacadeZ + 0.32, 0.32, 0.42, 0.14, shadeColor(colTrim, 1.08));

  // Cantilevered canopy / marquee with tension rods
  const canopyD = 1.05;
  const canopyY = wallBaseY + portalH + 0.06;
  eIron.addBox(0, canopyY, frontFacadeZ + canopyD * 0.5 + 0.04, portalW + 0.9, 0.12, canopyD, colIron);
  eGlow.addBox(0, canopyY - 0.065, frontFacadeZ + canopyD * 0.48, portalW + 0.1, 0.025, 0.18, colAmberGlow);
  for (const sx of [-1, 1]) {
    const rx = sx * (portalW * 0.5 + 0.28);
    eIron.addTube(
      [
        [rx, canopyY + 0.04, frontFacadeZ + canopyD - 0.08],
        [rx, canopyY + 0.65, frontFacadeZ + 0.14],
      ],
      0.022,
      8,
      colIron
    );
  }

  // Hollow walkable vestibule interior: floor, side walls, ceiling, back wall with inner door frame
  const vestCenterZ = frontFacadeZ - vestD * 0.5;
  // Interior floor flush with sidewalk at Y=0.16
  eTrim.addBox(0, wallBaseY - 0.04, vestCenterZ, portalW + 0.2, 0.08, vestD, shadeColor(colCantera, 0.88));
  // Interior side walls
  for (const sx of [-1, 1]) {
    eStuc.addBox(sx * (portalW * 0.5 + 0.09), wallBaseY + portalH * 0.5, vestCenterZ, 0.18, portalH, vestD, shadeColor(colTrim, 0.94));
    // Interior wainscoting dado band
    eTrim.addBox(sx * (portalW * 0.5 + 0.02), wallBaseY + 0.55, vestCenterZ, 0.05, 1.1, vestD - 0.1, shadeColor(colCantera, 0.82));
  }
  // Interior ceiling
  eStuc.addBox(0, wallBaseY + portalH + 0.05, vestCenterZ, portalW + 0.2, 0.1, vestD, colTrim);
  // Warm interior recessed ceiling light strip
  eGlow.addBox(0, wallBaseY + portalH - 0.015, vestCenterZ, portalW * 0.48, 0.03, vestD * 0.45, colAmberGlow);

  // Back vestibule wall with sculpted inner double-door frame
  const backZ = frontFacadeZ - vestD;
  eStuc.addBox(0, wallBaseY + portalH * 0.5, backZ + 0.08, portalW + 0.2, portalH, 0.16, shadeColor(colTrim, 0.9));
  const innerDoorW = Math.min(2.0, portalW * 0.78);
  const innerDoorH = Math.min(2.55, portalH - 0.35);
  eIron.addBox(0, wallBaseY + innerDoorH * 0.5, backZ + 0.18, innerDoorW, innerDoorH, 0.08, colWood);
  eIron.addBox(0, wallBaseY + innerDoorH * 0.5, backZ + 0.23, 0.05, innerDoorH, 0.04, colIron);
  // Inner door pulls
  for (const sx of [-1, 1]) {
    eIron.addCylinder(sx * 0.12, wallBaseY + 0.95, backZ + 0.27, 0.022, 0.022, 0.45, 8, colAccentUi);
  }

  // Exterior warm-amber entry sconces on jambs
  for (const sx of [-1, 1]) {
    const scX = sx * (portalW * 0.5 + 0.2);
    const scY = wallBaseY + 2.15;
    const scZ = frontFacadeZ + 0.34;
    eIron.addBox(scX, scY, scZ, 0.14, 0.28, 0.12, colIron);
    eGlow.addBox(scX, scY, scZ + 0.04, 0.09, 0.2, 0.06, colAmberGlow);
  }

  // =========================================================
  // 5. azotea_roof_parapet
  // =========================================================
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const poolRoofSlab = createPrimPool(grpRoof, matRoof, "azotea_slab");
  const poolRoofTrim = createPrimPool(grpRoof, matCantera, "azotea_trim");
  const poolRoofIron = createPrimPool(grpRoof, matIron, "azotea_iron");
  const poolRoofSolar = createPrimPool(grpRoof, matSolar, "azotea_solar");

  const rSlab = poolRoofSlab.get(1000);
  const rTrim = poolRoofTrim.get(1800);
  const rIron = poolRoofIron.get(1800);
  const rSol = poolRoofSolar.get(1200);

  const topStepBack = floors >= 3 ? 0.45 : 0.0;
  const rW = bldgW - (topStepBack > 0 ? 0.2 : 0);
  const rD = bldgD - topStepBack;
  const rZ = centerZ - topStepBack * 0.5;

  // Waterproof terracotta or elastomeric white rooftop slab
  const slabCol = rng() > 0.42 ? colRoofTerracotta : colRoofElasto;
  rSlab.addBox(0, roofSlabY + 0.06, rZ, rW - 0.1, 0.12, rD - 0.1, slabCol, { uvScale: 0.45 });

  // Perimeter parapet walls with coping cap
  const pT = 0.24;
  // Front & rear parapets
  rSlab.addBox(0, roofSlabY + parapetH * 0.5, rZ + rD * 0.5 - pT * 0.5, rW, parapetH, pT, colStucco);
  rSlab.addBox(0, roofSlabY + parapetH * 0.5, rZ - rD * 0.5 + pT * 0.5, rW, parapetH, pT, shadeColor(colStucco, 0.92));
  // Left & right parapets
  rSlab.addBox(-(rW * 0.5 - pT * 0.5), roofSlabY + parapetH * 0.5, rZ, pT, parapetH, rD - pT * 2, shadeColor(colStucco, 0.95));
  rSlab.addBox(rW * 0.5 - pT * 0.5, roofSlabY + parapetH * 0.5, rZ, pT, parapetH, rD - pT * 2, shadeColor(colStucco, 0.95));

  // Parapet cantera coping caps
  const copeY = roofSlabY + parapetH + 0.05;
  rTrim.addBox(0, copeY, rZ + rD * 0.5 - pT * 0.5, rW + 0.12, 0.1, pT + 0.12, colTrim);
  rTrim.addBox(0, copeY, rZ - rD * 0.5 + pT * 0.5, rW + 0.12, 0.1, pT + 0.12, colTrim);
  rTrim.addBox(-(rW * 0.5 - pT * 0.5), copeY, rZ, pT + 0.12, 0.1, rD, colTrim);
  rTrim.addBox(rW * 0.5 - pT * 0.5, copeY, rZ, pT + 0.12, 0.1, rD, colTrim);

  // Rooftop stair bulkhead (cubo de escalera)
  const bhW = clamp(rW * 0.28, 1.8, 3.0);
  const bhD = clamp(rD * 0.22, 2.0, 3.2);
  const bhH = 1.95;
  const bhX = -rW * 0.5 + bhW * 0.5 + 0.65;
  const bhZ = rZ - rD * 0.5 + bhD * 0.5 + 0.65;
  rSlab.addBox(bhX, roofSlabY + 0.12 + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(colStucco, 0.96));
  rTrim.addBox(bhX, roofSlabY + 0.12 + bhH + 0.08, bhZ, bhW + 0.22, 0.16, bhD + 0.22, colTrim);
  // Bulkhead doorway
  rIron.addBox(bhX, roofSlabY + 0.12 + 0.9, bhZ + bhD * 0.5 + 0.02, 0.85, 1.8, 0.06, colIron);

  // Lathed tinaco water tank on elevated stand
  const tkX = Math.min(rW * 0.5 - 1.1, bhX + bhW * 0.5 + 1.15);
  const tkZ = rZ - rD * 0.5 + 1.35;
  const standH = 0.85;
  for (const sx of [-0.4, 0.4]) {
    for (const sz of [-0.4, 0.4]) {
      rIron.addBox(tkX + sx, roofSlabY + 0.12 + standH * 0.5, tkZ + sz, 0.08, standH, 0.08, colSteel);
    }
  }
  rIron.addBox(tkX, roofSlabY + 0.12 + standH, tkZ, 1.05, 0.08, 1.05, colSteel);
  rIron.addLathe(
    tkX,
    roofSlabY + 0.16 + standH,
    tkZ,
    [
      [0.08, 0.0],
      [0.54, 0.0],
      [0.56, 0.2],
      [0.54, 0.95],
      [0.44, 1.15],
      [0.24, 1.24],
      [0.24, 1.34],
      [0.04, 1.34],
    ],
    18,
    colTinaco
  );

  // Solar water heater panels (warm-bronze/obsidian frame, zero cool-blue!)
  const nSolar = rW >= 11 ? 2 : 1;
  for (let si = 0; si < nSolar; si++) {
    const sx = Math.min(rW * 0.5 - 1.2, rW * 0.18 + si * 1.9);
    const sz = rZ + rD * 0.12;
    const pY = roofSlabY + 0.55;
    rIron.addBox(sx - 0.55, roofSlabY + 0.36, sz - 0.35, 0.06, 0.48, 0.06, colSteel);
    rIron.addBox(sx + 0.55, roofSlabY + 0.36, sz - 0.35, 0.06, 0.48, 0.06, colSteel);
    rIron.addBox(sx - 0.55, roofSlabY + 0.24, sz + 0.35, 0.06, 0.24, 0.06, colSteel);
    rIron.addBox(sx + 0.55, roofSlabY + 0.24, sz + 0.35, 0.06, 0.24, 0.06, colSteel);
    // Warm bronze tank cylinder
    rSol.addCylinder(sx, pY + 0.25, sz - 0.45, 0.16, 0.16, 1.3, 14, colAccentWall, { phase: 0 });
    // Collector frame & collector tubes
    rSol.addBox(sx, pY, sz, 1.38, 0.07, 1.05, colSolarPanel);
    for (let ti = 0; ti < 8; ti++) {
      const tx = sx - 0.56 + (1.12 * ti) / 7;
      rSol.addCylinder(tx, pY + 0.04, sz, 0.025, 0.025, 0.96, 8, shadeColor(colSolarPanel, 1.25));
    }
  }

  // Screened HVAC condenser unit
  const hvacX = Math.max(-rW * 0.5 + 1.1, rW * 0.5 - 1.25);
  const hvacZ = rZ + rD * 0.5 - 1.35;
  rIron.addBox(hvacX, roofSlabY + 0.48, hvacZ, 1.1, 0.72, 0.85, colSteel);
  rIron.addCylinder(hvacX, roofSlabY + 0.84, hvacZ, 0.3, 0.3, 0.08, 16, colIron);
  for (let li = 0; li < 4; li++) {
    rIron.addBox(hvacX, roofSlabY + 0.28 + li * 0.13, hvacZ + 0.435, 0.92, 0.04, 0.04, colIron);
  }

  // Subtle decorative terracotta detail ribs on azotea slab to enrich silhouette & tri count
  const nRibs = Math.max(6, Math.round(rW / 1.4));
  for (let ri = 0; ri < nRibs; ri++) {
    const rx = -rW * 0.5 + 0.5 + ((rW - 1.0) * ri) / Math.max(1, nRibs - 1);
    rTrim.addBox(rx, copeY + 0.055, rZ + rD * 0.5 - pT * 0.5, 0.18, 0.05, pT + 0.16, shadeColor(colTrim, 1.06));
  }

  // Add root node and exact 5 required child nodes
  const nBanqueta = scene.addNode({ name: "banqueta_016m_curb", mesh: grpBanqueta.index });
  const nMass = scene.addNode({ name: "primary_building_mass", mesh: grpMass.index });
  const nWin = scene.addNode({ name: "street_facade_windows", mesh: grpWin.index });
  const nEnt = scene.addNode({ name: "entrance_main", mesh: grpEnt.index });
  const nRoof = scene.addNode({ name: "azotea_roof_parapet", mesh: grpRoof.index });

  const rootName = `${SHARD_ID}_Root`;
  scene.addNode({
    name: rootName,
    children: [nBanqueta, nMass, nWin, nEnt, nRoof],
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
    uiAccentHex: sanitizeHex(entry.uiAccentHex, "#D8914E"),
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
  console.log(`[BUILT] ${entry.id}: tris=${stats.triangles} kb=${stats.kb} minY=${stats.bboxMin[1]} maxY=${stats.bboxMax[1]}`);
}

build();
