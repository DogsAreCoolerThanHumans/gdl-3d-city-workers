#!/usr/bin/env node
/**
 * Procedural glTF 2.0 (.glb) Generator — B0325 (Bloque Av. Rafael Sanzio Calle Johann Sebastián Bach #325)
 * Style: Residencial Tapatia Modernista | Floors: 2
 * Street: Calle Johann Sebastián Bach (Av. Rafael Sanzio)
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
const SHARD_ID = "B0325";

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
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

function sanitizeWarmHex(hex, fallback = "#D9C3A8") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 20 && b > 85) || (g > 130 && b > 130 && r < 100)) {
    return fallback;
  }
  return "#" + clean.toUpperCase();
}

function createPrimPool(grp, matIdx, baseName, maxVerts = 46000) {
  const list = [];
  return {
    get(estVerts = 128) {
      if (list.length === 0 || list[list.length - 1].vertexCount + estVerts > maxVerts) {
        list.push(grp.addPrimitive(matIdx, `${baseName}_p${list.length}`));
      }
      return list[list.length - 1];
    },
    all() {
      return list;
    },
  };
}

function addWallFrameWindow(mFrame, mGlass, mMetal, cx, cy, cz, w, h, recessD, dir, opts = {}) {
  // dir: "+Z", "-Z", "+X", "-X"
  const frameT = clamp(Math.min(w, h) * 0.085, 0.06, 0.14);
  const sillH = 0.09;
  const sillProj = 0.12;
  const cFrame = opts.frameColor;
  const cSill = opts.sillColor ?? shadeColor(cFrame, 0.90);
  const cGlass = opts.glassColor;
  const cMetal = opts.metalColor;
  const cMullion = shadeColor(cMetal, 1.12);
  const hasLouvers = Boolean(opts.hasLouvers);
  const hasBalcony = Boolean(opts.hasBalcony);

  const yawMap = { "+Z": 0, "-Z": Math.PI, "+X": Math.PI * 0.5, "-X": -Math.PI * 0.5 };
  const yaw = yawMap[dir] ?? 0;
  const cs = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cs + lz * sn, cy + ly, cz - lx * sn + lz * cs];

  // Outer perimeter frame jambs & lintel
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const jDepth = recessD + 0.06;

  // Left & Right jambs
  const lj = xf(-halfW + frameT * 0.5, 0, -recessD * 0.3);
  const rj = xf(halfW - frameT * 0.5, 0, -recessD * 0.3);
  mFrame.addBox(lj[0], lj[1], lj[2], frameT, h, jDepth, cFrame, { yaw, aoStrength: 0.35 });
  mFrame.addBox(rj[0], rj[1], rj[2], frameT, h, jDepth, cFrame, { yaw, aoStrength: 0.35 });

  // Header & projecting crown molding
  const hd = xf(0, halfH - frameT * 0.5, -recessD * 0.3);
  const cr = xf(0, halfH + 0.04, 0.06);
  mFrame.addBox(hd[0], hd[1], hd[2], w + 0.08, frameT, jDepth, cFrame, { yaw, aoStrength: 0.35 });
  mFrame.addBox(cr[0], cr[1], cr[2], w + 0.22, 0.09, 0.16, cSill, { yaw, aoStrength: 0.38 });

  // Sill molding
  const sl = xf(0, -halfH - sillH * 0.35, sillProj * 0.45);
  mFrame.addBox(sl[0], sl[1], sl[2], w + 0.20, sillH, recessD + sillProj, cSill, { yaw, aoStrength: 0.42 });

  // Recessed glazing plane
  const glW = Math.max(0.25, w - frameT * 2);
  const glH = Math.max(0.35, h - frameT * 2);
  const glP = xf(0, 0, -recessD * 0.72);
  mGlass.addBox(glP[0], glP[1], glP[2], glW, glH, 0.05, cGlass, { yaw, aoStrength: 0.22 });

  // Mullions (vertical center + horizontal transom)
  const vMul = xf(0, 0, -recessD * 0.42);
  mMetal.addBox(vMul[0], vMul[1], vMul[2], 0.045, glH, 0.06, cMullion, { yaw, aoStrength: 0.25 });
  const hMul = xf(0, glH * 0.22, -recessD * 0.42);
  mMetal.addBox(hMul[0], hMul[1], hMul[2], glW, 0.04, 0.06, cMullion, { yaw, aoStrength: 0.25 });

  // Quartered outer sash border strips
  for (const sx of [-glW * 0.5 + 0.02, glW * 0.5 - 0.02]) {
    const sp = xf(sx, 0, -recessD * 0.42);
    mMetal.addBox(sp[0], sp[1], sp[2], 0.04, glH, 0.055, cMetal, { yaw, aoStrength: 0.28 });
  }
  for (const sy of [-glH * 0.5 + 0.02, glH * 0.5 - 0.02]) {
    const sp = xf(0, sy, -recessD * 0.42);
    mMetal.addBox(sp[0], sp[1], sp[2], glW, 0.04, 0.055, cMetal, { yaw, aoStrength: 0.28 });
  }

  // Optional warm timber/bronze louver slats across upper transom or side
  if (hasLouvers) {
    const slatCount = 5;
    for (let i = 0; i < slatCount; i++) {
      const ly = glH * 0.26 + (i / (slatCount - 1)) * (glH * 0.21);
      const lp = xf(0, ly, -recessD * 0.18);
      mMetal.addBox(lp[0], lp[1], lp[2], glW * 0.96, 0.025, 0.05, cMetal, { yaw, aoStrength: 0.30 });
    }
  }

  // Optional wrought-iron balcony (herreria) for upper floors
  if (hasBalcony) {
    const balD = clamp(opts.balconyDepth ?? 0.62, 0.42, 0.95);
    const balW = w + 0.44;
    const slabY = -halfH - 0.09;
    const slabP = xf(0, slabY, balD * 0.5);
    mFrame.addBox(slabP[0], slabP[1], slabP[2], balW, 0.14, balD, cSill, { yaw, aoStrength: 0.40 });

    // Bracket corbels underneath balcony slab
    const corbelOffsets = [-balW * 0.38, balW * 0.38];
    for (const ox of corbelOffsets) {
      const cp = xf(ox, slabY - 0.15, balD * 0.35);
      mFrame.addBox(cp[0], cp[1], cp[2], 0.13, 0.22, balD * 0.68, shadeColor(cSill, 0.88), { yaw, aoStrength: 0.42 });
    }

    const railH = 0.96;
    const railBaseY = slabY + 0.07;
    const railTopY = railBaseY + railH;
    const frontZ = balD - 0.05;

    // Top & bottom continuous rails
    const tFront = xf(0, railTopY, frontZ);
    const bFront = xf(0, railBaseY + 0.12, frontZ);
    mMetal.addBox(tFront[0], tFront[1], tFront[2], balW - 0.06, 0.045, 0.045, cMetal, { yaw, aoStrength: 0.28 });
    mMetal.addBox(bFront[0], bFront[1], bFront[2], balW - 0.06, 0.035, 0.035, cMetal, { yaw, aoStrength: 0.30 });

    // Side return rails
    for (const side of [-1, 1]) {
      const sx = side * (balW * 0.5 - 0.05);
      const tSide = xf(sx, railTopY, frontZ * 0.5);
      const bSide = xf(sx, railBaseY + 0.12, frontZ * 0.5);
      mMetal.addBox(tSide[0], tSide[1], tSide[2], 0.045, 0.045, frontZ, cMetal, { yaw, aoStrength: 0.28 });
      mMetal.addBox(bSide[0], bSide[1], bSide[2], 0.035, 0.035, frontZ, cMetal, { yaw, aoStrength: 0.30 });
    }

    // Vertical wrought-iron balusters
    const balSpacing = 0.14;
    const nBars = Math.max(8, Math.round((balW - 0.18) / balSpacing));
    const balStartY = cy + railBaseY + 0.02;
    for (let i = 0; i <= nBars; i++) {
      const lx = -balW * 0.5 + 0.09 + (i / nBars) * (balW - 0.18);
      const bp = xf(lx, railBaseY + 0.02, frontZ);
      mMetal.addCylinder(bp[0], balStartY, bp[2], 0.016, 0.016, railH - 0.02, 8, cMetal, { aoStrength: 0.28 });
      if (i % 2 === 1 && i < nBars) {
        const rp = xf(lx, railBaseY + railH * 0.55, frontZ);
        mMetal.addSphere(rp[0], rp[1], rp[2], 0.028, 0.028, 0.028, 5, 6, cMullion, { aoStrength: 0.25 });
      }
    }
    // Mid horizontal tie rail on front & sides
    const mFront = xf(0, railBaseY + railH * 0.55, frontZ);
    mMetal.addBox(mFront[0], mFront[1], mFront[2], balW - 0.06, 0.028, 0.028, cMullion, { yaw, aoStrength: 0.28 });
    // Side balusters
    for (const side of [-1, 1]) {
      const sx = side * (balW * 0.5 - 0.05);
      for (let k = 1; k <= 4; k++) {
        const lz = (k / 5) * frontZ;
        const bp = xf(sx, railBaseY + 0.02, lz);
        mMetal.addCylinder(bp[0], balStartY, bp[2], 0.015, 0.015, railH - 0.02, 8, cMetal, { aoStrength: 0.28 });
      }
    }

    // Corner finial posts
    for (const side of [-1, 1]) {
      const fp = xf(side * (balW * 0.5 - 0.05), railTopY + 0.05, frontZ);
      mMetal.addSphere(fp[0], fp[1], fp[2], 0.042, 0.042, 0.042, 6, 8, cMullion, { aoStrength: 0.24 });
    }
  }
}

function main() {
  const queue = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "WORK_QUEUE.json"), "utf8"));
  const entry = queue.shards.find((s) => s.id === SHARD_ID);
  if (!entry) {
    throw new Error(`Shard ${SHARD_ID} not found in WORK_QUEUE.json`);
  }

  const seed = hashString(entry.id);
  const rng = makeRng(seed);

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const floors = Math.max(1, Number(entry.floors || 2));
  const halfW = W * 0.5;
  const halfD = D * 0.5;

  // Sidewalk (banqueta) geometry: 0.16m raised concrete apron
  const banquetaH = 0.16;
  const frontApronD = clamp(D * 0.14, 1.35, 2.20);
  const sideApronW = clamp(W * 0.06, 0.45, 0.90);

  // Building footprint sits centered on XZ, slightly set back from curb edge
  const frontFacadeZ = halfD;
  const backFacadeZ = -halfD;
  const groundFloorY = banquetaH;
  const roofH = Math.max(floors * 3.25, H - 0.75);
  const parapetH = clamp(0.65 + rng() * 0.35, 0.65, 1.05);
  const floorH = roofH / floors;

  // Entrance portal geometry (open walkable doorway aligned to +Z)
  const portalW = W < 6.0
    ? Math.min(2.8, Math.max(2.4, W * 0.50))
    : Math.min(3.4, Math.max(2.6, W * 0.28));
  const portalH = clamp(Math.min(3.6, floorH - 0.32), 3.2, 3.8);
  const vestD = Math.min(4.8, Math.max(2.2, D * 0.45));
  const vestBackZ = frontFacadeZ - vestD;

  // Warm Zero-Blue OLED palette derived from entry.paletteHexes
  const rawPal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const cWallHex = sanitizeWarmHex(rawPal[0], "#CFC3B2");
  const cTrimHex = sanitizeWarmHex(rawPal[1], "#E8DDD0");
  const cTerraHex = sanitizeWarmHex(rawPal[2], "#C88A5A");
  const cCanteraHex = sanitizeWarmHex(rawPal[3], "#D9C3A8");
  const cDarkHex = sanitizeWarmHex(rawPal[4], "#4A3E36");
  const cAccentHex = sanitizeWarmHex(entry.uiAccentHex, "#D8914E");

  const cWall = hexToLinear(cWallHex);
  const cWallAlt = shadeColor(cWall, 0.88 + rng() * 0.08);
  const cTrim = hexToLinear(cTrimHex);
  const cTerra = hexToLinear(cTerraHex);
  const cCantera = hexToLinear(cCanteraHex);
  const cDark = hexToLinear(cDarkHex);
  const cConcrete = hexToLinear("#B7AFA4");
  const cCurb = hexToLinear("#9D9589");
  const cPlinth = hexToLinear("#5B534C");
  const cGlass = hexToLinear("#2A2622");
  const cIron = hexToLinear("#2B2623");
  const cBronze = hexToLinear("#7E5B3A");
  const cWood = hexToLinear("#6B472E");
  const cRoofMembrane = rng() > 0.45 ? hexToLinear("#CFC6B9") : hexToLinear("#A95B3E");
  const cTankDark = hexToLinear("#252321");
  const cSolarFrame = hexToLinear("#4E3C2B");
  const cSolarPanel = hexToLinear("#302820");
  const cFoliage = rng() > 0.4 ? hexToLinear("#355B34") : hexToLinear("#4A6732");
  const cTrunk = hexToLinear("#4D3525");
  const cSoil = hexToLinear("#463628");
  const cTactile = hexToLinear(cAccentHex);
  const cAmberGlow = hexToLinear("#FFB74D");
  const cInnerTile = hexToLinear("#CBB79C");

  const scene = new GltfSceneBuilder(`${entry.id}_Scene`);

  // PBR Materials
  const mStucco = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const mCantera = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.82, metallicFactor: 0.04 });
  const mConcrete = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mGlass = scene.addMaterial("Warm_Smoked_Glass", { roughnessFactor: 0.14, metallicFactor: 0.45 });
  const mMetal = scene.addMaterial("Herreria_Bronze_Iron", { roughnessFactor: 0.36, metallicFactor: 0.78 });
  const mWood = scene.addMaterial("Parota_Wood", { roughnessFactor: 0.68, metallicFactor: 0.04 });
  const mRoof = scene.addMaterial("Azotea_Membrane", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mSolar = scene.addMaterial("Solar_Bronze_Panel", { roughnessFactor: 0.22, metallicFactor: 0.62 });
  const mBotanical = scene.addMaterial("Botanical_Foliage", { roughnessFactor: 0.92, metallicFactor: 0.0 });
  const mEmissive = scene.addMaterial("Amber_Entry_Sconce", {
    roughnessFactor: 0.25,
    metallicFactor: 0.08,
    emissiveFactor: [0.95, 0.62, 0.20],
  });

  // ---------------------------------------------------------------------------
  // 1. banqueta_016m_curb
  // ---------------------------------------------------------------------------
  const grpBanqueta = scene.createMeshGroup("banqueta_016m_curb");
  const pBanqConc = createPrimPool(grpBanqueta, mConcrete, "banq_concrete");
  const pBanqTrim = createPrimPool(grpBanqueta, mCantera, "banq_trim");
  const pBanqMetal = createPrimPool(grpBanqueta, mMetal, "banq_metal");
  const pBanqBot = createPrimPool(grpBanqueta, mBotanical, "banq_botanical");
  const pBanqGlow = createPrimPool(grpBanqueta, mEmissive, "banq_glow");

  const totalPadW = W + sideApronW * 2;
  const sidePadZStart = backFacadeZ - sideApronW * 0.6;
  const sidePadZEnd = frontFacadeZ + frontApronD;
  const totalPadD = sidePadZEnd - sidePadZStart;
  const padCz = (sidePadZStart + sidePadZEnd) * 0.5;

  // Main raised 0.16m sidewalk apron resting cleanly at Y = 0.000
  pBanqConc.get().addBox(0, banquetaH * 0.5, padCz, totalPadW, banquetaH, totalPadD, cConcrete, {
    aoStrength: 0.35,
  });

  // Sidewalk paving flagstone scoring along +Z front apron
  const tileCols = Math.max(4, Math.min(18, Math.round(totalPadW / 1.35)));
  const tileW = totalPadW / tileCols;
  for (let i = 0; i < tileCols; i++) {
    const tx = -totalPadW * 0.5 + (i + 0.5) * tileW;
    const shade = 0.96 + ((i * 7 + seed) % 5) * 0.015;
    pBanqConc.get().addBox(tx, banquetaH + 0.004, frontFacadeZ + frontApronD * 0.46, tileW - 0.04, 0.012, frontApronD * 0.78, shadeColor(cConcrete, shade), {
      aoStrength: 0.25,
      skipBottom: true,
    });
  }

  // Beveled front curbs along +Z street edge, split for recessed entry ramp apron
  const rampW = portalW + 0.8;
  const leftCurbW = Math.max(0.2, (totalPadW - rampW) * 0.5);
  const curbZ = sidePadZEnd - 0.14;
  for (const side of [-1, 1]) {
    const cx = side * (rampW * 0.5 + leftCurbW * 0.5);
    pBanqTrim.get().addBox(cx, banquetaH * 0.52, curbZ, leftCurbW, banquetaH + 0.02, 0.26, cCurb, { aoStrength: 0.40 });
    pBanqTrim.get().addBox(cx, banquetaH + 0.012, curbZ - 0.04, leftCurbW - 0.02, 0.025, 0.18, shadeColor(cCurb, 1.07), { aoStrength: 0.32 });
  }

  // Entry apron sloped tactile warning strip in warm OLED accent
  const tactileCount = Math.max(4, Math.floor(portalW / 0.35));
  for (let i = 0; i < tactileCount; i++) {
    const tx = -portalW * 0.45 + (i / (tactileCount - 1)) * (portalW * 0.90);
    pBanqTrim.get().addBox(tx, banquetaH + 0.012, curbZ - 0.12, 0.22, 0.018, 0.30, cTactile, { aoStrength: 0.25 });
  }
  // Low chamfered ramp threshold at street edge
  pBanqConc.get().addBox(0, banquetaH * 0.32, curbZ + 0.05, rampW, banquetaH * 0.64, 0.24, shadeColor(cCurb, 1.05), { aoStrength: 0.35 });

  // Off-asphalt planter pit(s) & tree/shrub placed clear of entrance_main
  const hasRoomForTree = W >= 8.2;
  const planterXOffset = hasRoomForTree
    ? Math.max(portalW * 0.5 + 1.55, halfW - 1.35)
    : Math.max(portalW * 0.5 + 0.55, halfW - 0.45);
  const planterZ = frontFacadeZ + frontApronD * 0.60;

  if (hasRoomForTree) {
    const sides = W >= 13.0 ? [-1, 1] : [rng() > 0.5 ? 1 : -1];
    for (const side of sides) {
      const px = side * planterXOffset;
      const pitW = 1.25;
      const pitD = 1.05;
      // Planter curb stone border
      pBanqTrim.get().addBox(px, banquetaH + 0.09, planterZ + pitD * 0.5, pitW, 0.18, 0.12, cCantera, { aoStrength: 0.38 });
      pBanqTrim.get().addBox(px, banquetaH + 0.09, planterZ - pitD * 0.5, pitW, 0.18, 0.12, cCantera, { aoStrength: 0.38 });
      pBanqTrim.get().addBox(px - pitW * 0.5, banquetaH + 0.09, planterZ, 0.12, 0.18, pitD, cCantera, { aoStrength: 0.38 });
      pBanqTrim.get().addBox(px + pitW * 0.5, banquetaH + 0.09, planterZ, 0.12, 0.18, pitD, cCantera, { aoStrength: 0.38 });
      // Soil bed
      pBanqBot.get().addBox(px, banquetaH + 0.04, planterZ, pitW - 0.18, 0.08, pitD - 0.18, cSoil, { aoStrength: 0.42 });
      // Sculpted tree clear of entrance
      pBanqBot.get(450).addTreeCluster(px, banquetaH + 0.06, planterZ, 1, 0.2, clamp(3.4 + rng() * 1.4, 3.2, 4.9), cTrunk, cFoliage, {
        seed: seed + (side > 0 ? 31 : 73),
        trunkSegs: 6,
        canopyLatSegs: 5,
        canopyLonSegs: 7,
      });
    }
  } else {
    // Compact architectural shrub planter boxes on narrow lots
    for (const side of [-1, 1]) {
      const px = side * (halfW - 0.25);
      const pz = frontFacadeZ + 0.48;
      pBanqTrim.get().addCylinder(px, banquetaH, pz, 0.24, 0.29, 0.42, 10, cTerra, { aoStrength: 0.35 });
      pBanqBot.get().addCylinder(px, banquetaH + 0.36, pz, 0.21, 0.22, 0.06, 8, cSoil, { aoStrength: 0.38 });
      pBanqBot.get().addSphere(px, banquetaH + 0.62, pz, 0.28, 0.26, 0.28, 6, 8, cFoliage, { aoStrength: 0.30 });
      pBanqBot.get().addSphere(px + side * 0.06, banquetaH + 0.80, pz - 0.03, 0.18, 0.18, 0.18, 5, 7, shadeColor(cFoliage, 1.08), { aoStrength: 0.25 });
    }
  }

  // Modernist warm-bronze bollards flanking entry ramp
  for (const side of [-1, 1]) {
    const bx = side * (portalW * 0.5 + 0.42);
    const bz = sidePadZEnd - 0.42;
    pBanqMetal.get().addCylinder(bx, banquetaH, bz, 0.095, 0.08, 0.72, 10, cIron, { aoStrength: 0.32 });
    pBanqMetal.get().addCylinder(bx, banquetaH + 0.72, bz, 0.086, 0.086, 0.16, 10, cBronze, { aoStrength: 0.25 });
    pBanqGlow.get().addCylinder(bx, banquetaH + 0.68, bz, 0.082, 0.082, 0.06, 10, cAmberGlow, { aoStrength: 0.10 });
  }

  // ---------------------------------------------------------------------------
  // 2. primary_building_mass
  // ---------------------------------------------------------------------------
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const pMassWall = createPrimPool(grpMass, mStucco, "mass_wall");
  const pMassTrim = createPrimPool(grpMass, mCantera, "mass_trim");
  const pMassBase = createPrimPool(grpMass, mConcrete, "mass_base");

  const wallT = 0.36;
  const sideBayW = Math.max(0.65, (W - portalW) * 0.5);
  const gfTopY = groundFloorY + floorH;

  // Ground-floor rear mass behind the hollow vestibule (-halfD .. vestBackZ)
  const rearDepth = Math.max(1.2, vestBackZ - backFacadeZ);
  const rearCz = (backFacadeZ + vestBackZ) * 0.5;
  pMassWall.get().addBox(0, groundFloorY + floorH * 0.5, rearCz, W, floorH, rearDepth, cWall, { aoStrength: 0.42 });

  // Ground-floor left & right front wings flanking the hollow vestibule
  for (const side of [-1, 1]) {
    const wingCx = side * (portalW * 0.5 + sideBayW * 0.5);
    const wingCz = (vestBackZ + frontFacadeZ) * 0.5;
    pMassWall.get().addBox(wingCx, groundFloorY + floorH * 0.5, wingCz, sideBayW, floorH, vestD, cWall, { aoStrength: 0.40 });
    // Ground-floor stone plinth (zoclo) wrapping the wing front & side
    pMassBase.get().addBox(wingCx, groundFloorY + 0.46, frontFacadeZ + 0.02, sideBayW + 0.04, 0.92, 0.09, cPlinth, { aoStrength: 0.44 });
    pMassBase.get().addBox(side * (halfW + 0.02), groundFloorY + 0.46, 0, 0.09, 0.92, D + 0.04, cPlinth, { aoStrength: 0.44 });
  }
  // Rear plinth
  pMassBase.get().addBox(0, groundFloorY + 0.46, backFacadeZ - 0.02, W + 0.04, 0.92, 0.09, cPlinth, { aoStrength: 0.44 });

  // Ground-floor spandrel wall above the open entrance_main portal (never blocks doorway!)
  const lintelSpandrelH = Math.max(0.28, floorH - portalH);
  pMassWall.get().addBox(0, groundFloorY + portalH + lintelSpandrelH * 0.5, frontFacadeZ - wallT * 0.5, portalW + 0.04, lintelSpandrelH, wallT, cWall, { aoStrength: 0.36 });

  // Upper floors: stepped modernist volumes
  for (let f = 1; f < floors; f++) {
    const fy0 = groundFloorY + f * floorH;
    const isTopSetback = floors >= 4 && f === floors - 1;
    const insetX = isTopSetback ? 0.55 : (f % 2 === 1 ? -0.14 : 0.0);
    const fW = W - insetX * 2;
    const fD = isTopSetback ? D - 0.85 : D;
    const fCz = isTopSetback ? -0.35 : 0;
    const fColor = f % 2 === 1 ? cWallAlt : cWall;

    pMassWall.get().addBox(0, fy0 + floorH * 0.5, fCz, fW, floorH, fD, fColor, { aoStrength: 0.36 });

    // Subtle stepped vertical accent fin along side corner
    if (fW > 7.5) {
      pMassTrim.get().addBox(-fW * 0.5 - 0.04, fy0 + floorH * 0.5, fCz + fD * 0.5 - 0.25, 0.22, floorH - 0.06, 0.55, cCantera, { aoStrength: 0.34 });
      pMassTrim.get().addBox(fW * 0.5 + 0.04, fy0 + floorH * 0.5, fCz + fD * 0.5 - 0.25, 0.22, floorH - 0.06, 0.55, cCantera, { aoStrength: 0.34 });
    }
  }

  // Ground-to-upper continuous cornice / stringcourse bands (always clear of portal!)
  for (let f = 1; f <= floors; f++) {
    const bandY = groundFloorY + f * floorH;
    pMassTrim.get().addCorniceProfile(0, bandY - 0.14, 0, W, 0.26, null, cTrim, {
      wrapRect: [W + 0.04, D + 0.04],
      height: 0.26,
      aoStrength: 0.36,
    });
  }

  // Corner pilasters on ground floor framing the building
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pMassTrim.get().addBox(sx * (halfW - 0.12), groundFloorY + floorH * 0.5, sz * (halfD - 0.04), 0.34, floorH, 0.24, cCantera, { aoStrength: 0.38 });
    }
  }

  // ---------------------------------------------------------------------------
  // 3. street_facade_windows
  // ---------------------------------------------------------------------------
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const pWinFrame = createPrimPool(grpWin, mCantera, "win_frame");
  const pWinGlass = createPrimPool(grpWin, mGlass, "win_glass");
  const pWinMetal = createPrimPool(grpWin, mMetal, "win_metal");

  // Front facade (+Z) ground floor windows placed safely in left/right bays outside portalW
  if (sideBayW >= 1.55) {
    const gWinW = clamp(sideBayW * 0.56, 0.95, 2.2);
    const gWinH = clamp(floorH * 0.52, 1.45, 2.15);
    const gWinY = groundFloorY + floorH * 0.54;
    for (const side of [-1, 1]) {
      const wx = side * (portalW * 0.5 + sideBayW * 0.5);
      addWallFrameWindow(pWinFrame.get(), pWinGlass.get(), pWinMetal.get(), wx, gWinY, frontFacadeZ + 0.04, gWinW, gWinH, 0.18, "+Z", {
        frameColor: cTrim,
        sillColor: cCantera,
        glassColor: cGlass,
        metalColor: cIron,
        hasLouvers: rng() > 0.35,
        hasBalcony: false,
      });
    }
  }

  // Front facade (+Z) upper floor windows with wrought-iron balconies
  const upperCols = clamp(Math.floor(W / 3.4), 2, 6);
  const colSpan = (W - 1.6) / upperCols;
  for (let f = 1; f < floors; f++) {
    const isTopSetback = floors >= 4 && f === floors - 1;
    const fZ = isTopSetback ? halfD - 0.77 : halfD + (f % 2 === 1 ? 0.14 : 0.0);
    const fy = groundFloorY + f * floorH + floorH * 0.50;
    const wWidth = clamp(colSpan * 0.58, 1.15, 2.35);
    const wHeight = clamp(floorH * 0.62, 1.65, 2.35);
    const colsThisFloor = isTopSetback ? Math.max(2, upperCols - 1) : upperCols;
    const spanThisFloor = ((isTopSetback ? W - 1.1 : W) - 1.6) / colsThisFloor;

    for (let c = 0; c < colsThisFloor; c++) {
      const wx = -((colsThisFloor - 1) * spanThisFloor) * 0.5 + c * spanThisFloor;
      const showBalcony = !isTopSetback || c === 0 || c === colsThisFloor - 1;
      addWallFrameWindow(pWinFrame.get(), pWinGlass.get(), pWinMetal.get(), wx, fy, fZ + 0.04, wWidth, wHeight, 0.18, "+Z", {
        frameColor: cTrim,
        sillColor: cCantera,
        glassColor: cGlass,
        metalColor: cIron,
        hasLouvers: (f + c) % 2 === 0,
        hasBalcony: showBalcony,
        balconyDepth: floors >= 5 ? 0.72 : 0.58,
      });
    }
  }

  // Side (+X, -X) and Rear (-Z) facade windows for 360° realism
  const sideCols = clamp(Math.floor(D / 4.2), 1, 5);
  const sideSpan = (D - 2.0) / Math.max(1, sideCols);
  for (let f = 0; f < floors; f++) {
    const fy = groundFloorY + f * floorH + floorH * 0.52;
    const isTopSetback = floors >= 4 && f === floors - 1;
    const fW = isTopSetback ? W - 1.1 : W + (f % 2 === 1 ? 0.28 : 0.0);
    for (let c = 0; c < sideCols; c++) {
      const wz = -((sideCols - 1) * sideSpan) * 0.5 + c * sideSpan;
      const ww = clamp(sideSpan * 0.44, 0.95, 1.85);
      const wh = clamp(floorH * 0.48, 1.25, 1.95);
      addWallFrameWindow(pWinFrame.get(), pWinGlass.get(), pWinMetal.get(), fW * 0.5 + 0.04, fy, wz, ww, wh, 0.16, "+X", {
        frameColor: cTrim,
        sillColor: cCantera,
        glassColor: cGlass,
        metalColor: cIron,
        hasLouvers: f > 0 && c % 2 === 1,
        hasBalcony: false,
      });
      addWallFrameWindow(pWinFrame.get(), pWinGlass.get(), pWinMetal.get(), -fW * 0.5 - 0.04, fy, wz, ww, wh, 0.16, "-X", {
        frameColor: cTrim,
        sillColor: cCantera,
        glassColor: cGlass,
        metalColor: cIron,
        hasLouvers: f > 0 && c % 2 === 0,
        hasBalcony: false,
      });
    }
    // Rear (-Z) windows
    const rCols = clamp(Math.floor(W / 4.4), 1, 4);
    const rSpan = (W - 2.2) / Math.max(1, rCols);
    const rZ = isTopSetback ? -halfD + 0.07 : -halfD - (f % 2 === 1 ? 0.14 : 0.0);
    for (let c = 0; c < rCols; c++) {
      const wx = -((rCols - 1) * rSpan) * 0.5 + c * rSpan;
      addWallFrameWindow(pWinFrame.get(), pWinGlass.get(), pWinMetal.get(), wx, fy, rZ - 0.04, 1.25, 1.45, 0.14, "-Z", {
        frameColor: cTrim,
        sillColor: cCantera,
        glassColor: cGlass,
        metalColor: cIron,
        hasLouvers: false,
        hasBalcony: false,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 4. entrance_main (open walkable portal + hollow vestibule)
  // ---------------------------------------------------------------------------
  const grpEnt = scene.createMeshGroup("entrance_main");
  const pEntTrim = createPrimPool(grpEnt, mCantera, "ent_trim");
  const pEntMetal = createPrimPool(grpEnt, mMetal, "ent_metal");
  const pEntWood = createPrimPool(grpEnt, mWood, "ent_wood");
  const pEntGlass = createPrimPool(grpEnt, mGlass, "ent_glass");
  const pEntFloor = createPrimPool(grpEnt, mConcrete, "ent_floor");
  const pEntGlow = createPrimPool(grpEnt, mEmissive, "ent_glow");

  // Sculpted outer portal jamb piers
  const jambW = 0.28;
  const jambD = 0.44;
  for (const side of [-1, 1]) {
    const jx = side * (portalW * 0.5 + jambW * 0.42);
    pEntTrim.get().addBox(jx, groundFloorY + portalH * 0.5, frontFacadeZ + 0.06, jambW, portalH, jambD, cCantera, { aoStrength: 0.36 });
    pEntTrim.get().addBox(jx, groundFloorY + 0.22, frontFacadeZ + 0.10, jambW + 0.10, 0.44, jambD + 0.08, cPlinth, { aoStrength: 0.42 });
  }

  // Portal header lintel
  pEntTrim.get().addBox(0, groundFloorY + portalH + 0.18, frontFacadeZ + 0.08, portalW + jambW * 2 + 0.16, 0.36, jambD + 0.12, cCantera, { aoStrength: 0.35 });

  // Cantilevered modernist marquee canopy with bronze underside ribs
  const canopyD = clamp(frontApronD * 0.62, 0.85, 1.45);
  const canopyW = portalW + jambW * 2 + 0.60;
  const canopyY = groundFloorY + portalH + 0.16;
  pEntMetal.get().addBox(0, canopyY, frontFacadeZ + canopyD * 0.5 + 0.08, canopyW, 0.12, canopyD, cIron, { aoStrength: 0.34 });
  pEntTrim.get().addBox(0, canopyY + 0.06, frontFacadeZ + canopyD * 0.5 + 0.08, canopyW - 0.12, 0.05, canopyD - 0.10, cBronze, { aoStrength: 0.28 });
  const ribCount = 5;
  for (let i = 0; i < ribCount; i++) {
    const rx = -canopyW * 0.42 + (i / (ribCount - 1)) * (canopyW * 0.84);
    pEntWood.get().addBox(rx, canopyY - 0.075, frontFacadeZ + canopyD * 0.5 + 0.06, 0.09, 0.06, canopyD - 0.16, cWood, { aoStrength: 0.38 });
  }
  // Tie rods anchoring marquee to lintel facade
  for (const side of [-1, 1]) {
    const rx = side * (canopyW * 0.36);
    pEntMetal.get().addTube(
      [
        [rx, canopyY + 0.06, frontFacadeZ + canopyD * 0.82],
        [rx, canopyY + 0.52, frontFacadeZ + 0.06],
      ],
      0.022,
      6,
      cBronze,
      { aoStrength: 0.25 }
    );
  }

  // Hollow walkable vestibule interior: floor, left/right paneled walls, ceiling
  const vestCz = (frontFacadeZ + vestBackZ) * 0.5;
  pEntFloor.get().addBox(0, groundFloorY + 0.015, vestCz, portalW + 0.1, 0.03, vestD + 0.1, cInnerTile, { aoStrength: 0.32 });
  pEntTrim.get().addBox(0, groundFloorY + portalH - 0.04, vestCz, portalW + 0.08, 0.08, vestD + 0.08, cTrim, { aoStrength: 0.35 });
  for (const side of [-1, 1]) {
    const wx = side * (portalW * 0.5 + 0.02);
    pEntTrim.get().addBox(wx, groundFloorY + portalH * 0.5, vestCz, 0.06, portalH, vestD, cWallAlt, { aoStrength: 0.38 });
    // Interior timber wainscot panel
    pEntWood.get().addBox(wx - side * 0.04, groundFloorY + 0.58, vestCz, 0.04, 1.12, vestD - 0.18, cWood, { aoStrength: 0.40 });
  }

  // Vestibule back wall with framed double inner lobby doors
  pEntTrim.get().addBox(0, groundFloorY + portalH * 0.5, vestBackZ + 0.05, portalW + 0.08, portalH, 0.10, cTrim, { aoStrength: 0.40 });
  const doorW = Math.min(portalW * 0.72, 2.0);
  const doorH = Math.min(portalH - 0.35, 2.55);
  for (const side of [-1, 1]) {
    const dx = side * (doorW * 0.25 + 0.02);
    pEntWood.get().addBox(dx, groundFloorY + doorH * 0.5, vestBackZ + 0.11, doorW * 0.48, doorH, 0.06, cWood, { aoStrength: 0.35 });
    pEntGlass.get().addBox(dx, groundFloorY + doorH * 0.58, vestBackZ + 0.145, doorW * 0.30, doorH * 0.52, 0.025, cGlass, { aoStrength: 0.20 });
    // Brass vertical pull handle
    pEntMetal.get().addCylinder(side * 0.11, groundFloorY + 0.95, vestBackZ + 0.18, 0.018, 0.018, 0.46, 6, cBronze, { aoStrength: 0.22 });
  }
  // Transom glass above inner lobby doors
  if (portalH - doorH > 0.35) {
    pEntGlass.get().addBox(0, groundFloorY + doorH + (portalH - doorH) * 0.48, vestBackZ + 0.12, doorW, (portalH - doorH) * 0.72, 0.04, cGlass, { aoStrength: 0.24 });
  }

  // Warm-amber entry sconces on outer jambs + vestibule ceiling downlight strip
  for (const side of [-1, 1]) {
    const sx = side * (portalW * 0.5 + jambW * 0.42);
    const sy = groundFloorY + Math.min(2.35, portalH * 0.72);
    const sz = frontFacadeZ + jambD * 0.5 + 0.06;
    pEntMetal.get().addBox(sx, sy, sz, 0.13, 0.30, 0.10, cIron, { aoStrength: 0.25 });
    pEntGlow.get().addBox(sx, sy, sz + 0.045, 0.09, 0.24, 0.04, cAmberGlow, { aoStrength: 0.08 });
  }
  // Recessed vestibule linear ceiling glow
  pEntGlow.get().addBox(0, groundFloorY + portalH - 0.09, vestCz, portalW * 0.55, 0.04, 0.16, cAmberGlow, { aoStrength: 0.05 });

  // Warm accent street number plaque beside portal
  pEntMetal.get().addBox(portalW * 0.5 + jambW * 0.85 + 0.18, groundFloorY + 1.85, frontFacadeZ + 0.05, 0.30, 0.20, 0.03, cDark, { aoStrength: 0.26 });
  pEntGlow.get().addBox(portalW * 0.5 + jambW * 0.85 + 0.18, groundFloorY + 1.85, frontFacadeZ + 0.068, 0.22, 0.11, 0.015, cTactile, { aoStrength: 0.10 });

  // ---------------------------------------------------------------------------
  // 5. azotea_roof_parapet
  // ---------------------------------------------------------------------------
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const pRoofSlab = createPrimPool(grpRoof, mRoof, "roof_slab");
  const pRoofTrim = createPrimPool(grpRoof, mCantera, "roof_trim");
  const pRoofMetal = createPrimPool(grpRoof, mMetal, "roof_metal");
  const pRoofSolar = createPrimPool(grpRoof, mSolar, "roof_solar");
  const pRoofWood = createPrimPool(grpRoof, mWood, "roof_wood");

  const roofBaseY = groundFloorY + roofH;
  const topSetback = floors >= 4;
  const rW = topSetback ? W - 1.1 : W;
  const rD = topSetback ? D - 0.85 : D;
  const rCz = topSetback ? -0.35 : 0;

  // Waterproof azotea slab
  pRoofSlab.get().addBox(0, roofBaseY + 0.08, rCz, rW, 0.16, rD, cRoofMembrane, { aoStrength: 0.30 });

  // Perimeter parapet walls with stepped coping caps
  const paraT = 0.24;
  const pTopY = roofBaseY + 0.16;
  // Front & back parapet
  pRoofTrim.get().addBox(0, pTopY + parapetH * 0.5, rCz + rD * 0.5 - paraT * 0.5, rW, parapetH, paraT, cWall, { aoStrength: 0.32 });
  pRoofTrim.get().addBox(0, pTopY + parapetH * 0.5, rCz - rD * 0.5 + paraT * 0.5, rW, parapetH, paraT, cWall, { aoStrength: 0.32 });
  // Left & right parapet
  pRoofTrim.get().addBox(-rW * 0.5 + paraT * 0.5, pTopY + parapetH * 0.5, rCz, paraT, parapetH, rD - paraT * 2, cWall, { aoStrength: 0.32 });
  pRoofTrim.get().addBox(rW * 0.5 - paraT * 0.5, pTopY + parapetH * 0.5, rCz, paraT, parapetH, rD - paraT * 2, cWall, { aoStrength: 0.32 });

  // Parapet coping cap cornice
  pRoofTrim.get().addCorniceProfile(0, pTopY + parapetH - 0.04, rCz, rW, 0.14, null, cCantera, {
    wrapRect: [rW + 0.02, rD + 0.02],
    height: 0.14,
    aoStrength: 0.28,
  });

  // Rooftop stair bulkhead (cubo de escalera)
  const bhW = clamp(rW * 0.26, 2.0, 3.6);
  const bhD = clamp(rD * 0.24, 2.0, 3.4);
  const bhH = 2.15;
  const bhX = -rW * 0.5 + bhW * 0.5 + 0.55;
  const bhZ = rCz - rD * 0.5 + bhD * 0.5 + 0.55;
  pRoofSlab.get().addBox(bhX, pTopY + bhH * 0.5, bhZ, bhW, bhH, bhD, cWallAlt, { aoStrength: 0.34 });
  pRoofTrim.get().addBox(bhX, pTopY + bhH + 0.09, bhZ, bhW + 0.28, 0.18, bhD + 0.28, cCantera, { aoStrength: 0.30 });
  // Access door on bulkhead
  pRoofMetal.get().addBox(bhX + bhW * 0.5 + 0.03, pTopY + 1.0, bhZ, 0.06, 1.92, 0.92, cIron, { aoStrength: 0.35 });

  // Lathed tinaco water tank on elevated masonry/steel stand
  const tankX = clamp(rW * 0.28, 0.9, rW * 0.5 - 1.15);
  const tankZ = rCz - rD * 0.5 + 1.25;
  const standH = 0.72;
  for (const sx of [-0.42, 0.42]) {
    for (const sz of [-0.42, 0.42]) {
      pRoofMetal.get().addBox(tankX + sx, pTopY + standH * 0.5, tankZ + sz, 0.08, standH, 0.08, cIron, { aoStrength: 0.36 });
    }
  }
  pRoofMetal.get().addBox(tankX, pTopY + standH, tankZ, 1.02, 0.08, 1.02, cIron, { aoStrength: 0.32 });
  const tinacoProf = [
    [0.0, 0.0],
    [0.52, 0.0],
    [0.54, 0.18],
    [0.50, 0.28],
    [0.54, 0.38],
    [0.54, 0.74],
    [0.50, 0.84],
    [0.54, 0.94],
    [0.46, 1.10],
    [0.24, 1.24],
    [0.24, 1.34],
    [0.0, 1.36],
  ];
  pRoofMetal.get().addLathe(tankX, pTopY + standH + 0.04, tankZ, tinacoProf, 16, cTankDark, { aoStrength: 0.32 });

  // Solar water heater panels (warm-bronze/obsidian frame, zero cool-blue!)
  const solarX = clamp(rW * 0.16, 0.6, rW * 0.5 - 1.6);
  const solarZ = rCz + rD * 0.18;
  const panelCount = rW >= 11.0 ? 2 : 1;
  for (let i = 0; i < panelCount; i++) {
    const px = solarX - (panelCount - 1) * 0.78 + i * 1.56;
    // Frame rack legs
    pRoofMetal.get().addBox(px - 0.52, pTopY + 0.42, solarZ - 0.38, 0.06, 0.84, 0.06, cSolarFrame, { aoStrength: 0.32 });
    pRoofMetal.get().addBox(px + 0.52, pTopY + 0.42, solarZ - 0.38, 0.06, 0.84, 0.06, cSolarFrame, { aoStrength: 0.32 });
    pRoofMetal.get().addBox(px - 0.52, pTopY + 0.18, solarZ + 0.38, 0.06, 0.36, 0.06, cSolarFrame, { aoStrength: 0.32 });
    pRoofMetal.get().addBox(px + 0.52, pTopY + 0.18, solarZ + 0.38, 0.06, 0.36, 0.06, cSolarFrame, { aoStrength: 0.32 });
    // Tilted absorber tubes simulated with warm stepped bars
    const tubeCount = 7;
    for (let t = 0; t < tubeCount; t++) {
      const tx = px - 0.54 + (t / (tubeCount - 1)) * 1.08;
      pRoofSolar.get().addTube(
        [
          [tx, pTopY + 0.82, solarZ - 0.42],
          [tx, pTopY + 0.28, solarZ + 0.46],
        ],
        0.042,
        7,
        cSolarPanel,
        { aoStrength: 0.24 }
      );
    }
    // Horizontal warm-bronze insulated manifold tank
    pRoofMetal.get().addTube(
      [
        [px - 0.64, pTopY + 0.90, solarZ - 0.46],
        [px + 0.64, pTopY + 0.90, solarZ - 0.46],
      ],
      0.19,
      12,
      cBronze,
      { aoStrength: 0.26 }
    );
  }

  // Screened HVAC condenser unit
  const hvacX = clamp(-rW * 0.14, -rW * 0.5 + 1.25, -0.6);
  const hvacZ = rCz + rD * 0.22;
  pRoofMetal.get().addBox(hvacX, pTopY + 0.46, hvacZ, 1.08, 0.92, 0.66, cCurb, { aoStrength: 0.34 });
  pRoofMetal.get().addBox(hvacX, pTopY + 0.94, hvacZ, 1.14, 0.06, 0.72, cIron, { aoStrength: 0.30 });
  pRoofMetal.get().addRing(hvacX - 0.18, pTopY + 0.96, hvacZ, 0.18, 0.26, 0.05, 12, cIron, { aoStrength: 0.25 });
  // Louver screen slats around HVAC
  for (let l = 0; l < 4; l++) {
    const ly = pTopY + 0.22 + l * 0.18;
    pRoofMetal.get().addBox(hvacX, ly, hvacZ + 0.36, 1.04, 0.05, 0.04, cBronze, { aoStrength: 0.28 });
  }

  // Optional warm timber terrace pergola on larger roofs
  if (rW >= 9.0 && rD >= 9.0) {
    const pgW = clamp(rW * 0.36, 3.0, 5.2);
    const pgD = clamp(rD * 0.32, 2.6, 4.4);
    const pgX = rW * 0.5 - pgW * 0.5 - 0.65;
    const pgZ = rCz + rD * 0.5 - pgD * 0.5 - 0.75;
    const pgH = 2.35;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pRoofWood.get().addBox(pgX + sx * (pgW * 0.46), pTopY + pgH * 0.5, pgZ + sz * (pgD * 0.46), 0.16, pgH, 0.16, cWood, { aoStrength: 0.36 });
      }
    }
    const beamCount = Math.max(6, Math.round(pgW / 0.46));
    for (let i = 0; i < beamCount; i++) {
      const bx = pgX - pgW * 0.48 + (i / (beamCount - 1)) * (pgW * 0.96);
      pRoofWood.get().addBox(bx, pTopY + pgH + 0.08, pgZ, 0.09, 0.16, pgD + 0.25, cWood, { aoStrength: 0.30 });
    }
    for (const sz of [-1, 1]) {
      pRoofWood.get().addBox(pgX, pTopY + pgH - 0.02, pgZ + sz * (pgD * 0.46), pgW + 0.24, 0.18, 0.16, shadeColor(cWood, 0.90), { aoStrength: 0.32 });
    }
  }

  // Decorative rooftop terracotta tile accent strip along front inner parapet
  const tileCount = clamp(Math.round(rW / 0.72), 6, 26);
  const tStep = (rW - 0.6) / tileCount;
  for (let i = 0; i < tileCount; i++) {
    const tx = -rW * 0.5 + 0.3 + (i + 0.5) * tStep;
    pRoofTrim.get().addBox(tx, pTopY + parapetH + 0.14, rCz + rD * 0.5 - paraT * 0.5, tStep * 0.86, 0.10, paraT + 0.06, cTerra, { aoStrength: 0.28 });
  }

  // Scene hierarchy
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
    builderScript: `build_${entry.id}.mjs`,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: cAccentHex,
    parts: [rootName, ...entry.requiredParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: frontFacadeZ,
        widthM: Number(portalW.toFixed(3)),
        heightM: Number(portalH.toFixed(3)),
        hollowDepthM: Number(vestD.toFixed(3)),
      },
    ],
    stats,
  };

  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.kb} KB | minY=${stats.bboxMin[1]}`);
}

main();
