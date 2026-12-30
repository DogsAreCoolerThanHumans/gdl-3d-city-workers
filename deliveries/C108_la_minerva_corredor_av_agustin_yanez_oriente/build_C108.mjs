#!/usr/bin/env node
/**
 * Wave-6 Corridor Shard Builder: C108
 * La Minerva Corredor Av Agustin Yanez Oriente (Guadalajara, Jalisco)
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
const SHARD_ID = "C108";
const BUILDER_NAME = "build_C108.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Agustin Yanez";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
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
  };
}

// Deterministic PRNG for organic variation (no randomness drift across runs)
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function addBeveledCurbStrip(pool, x0, x1, zFace, zDir, yBottom, yTop, curbW, rgba) {
  // zDir = +1 means sidewalk is toward +Z from zFace; -1 means toward -Z from zFace
  const mb = pool.get(32);
  const bev = 0.04;
  const zTop = zFace + zDir * bev;
  const zBack = zFace + zDir * curbW;
  const yMid = yTop - 0.03;

  const p0 = [x0, yBottom, zFace];
  const p1 = [x1, yBottom, zFace];
  const p2 = [x1, yMid, zFace];
  const p3 = [x0, yMid, zFace];
  const p4 = [x0, yTop, zTop];
  const p5 = [x1, yTop, zTop];
  const p6 = [x1, yTop, zBack];
  const p7 = [x0, yTop, zBack];
  const p8 = [x0, yBottom, zBack];
  const p9 = [x1, yBottom, zBack];

  if (zDir > 0) {
    // Outward face toward -Z
    mb.addFlatQuad(p1, p0, p3, p2, shadeColor(rgba, 0.90), { aoStrength: 0.45 });
    // Bevel slope
    mb.addFlatQuad(p2, p3, p4, p5, shadeColor(rgba, 1.03), { aoStrength: 0.30 });
    // Top cap
    mb.addFlatQuad(p5, p4, p7, p6, shadeColor(rgba, 1.00), { aoStrength: 0.25 });
    // End caps
    mb.addFlatQuad(p0, p8, p7, p4, shadeColor(rgba, 0.92), { aoStrength: 0.35 });
    mb.addFlatQuad(p9, p1, p5, p6, shadeColor(rgba, 0.92), { aoStrength: 0.35 });
  } else {
    // Outward face toward +Z
    mb.addFlatQuad(p0, p1, p2, p3, shadeColor(rgba, 0.90), { aoStrength: 0.45 });
    // Bevel slope
    mb.addFlatQuad(p3, p2, p5, p4, shadeColor(rgba, 1.03), { aoStrength: 0.30 });
    // Top cap
    mb.addFlatQuad(p4, p5, p6, p7, shadeColor(rgba, 1.00), { aoStrength: 0.25 });
    // End caps
    mb.addFlatQuad(p8, p0, p4, p7, shadeColor(rgba, 0.92), { aoStrength: 0.35 });
    mb.addFlatQuad(p1, p9, p6, p5, shadeColor(rgba, 0.92), { aoStrength: 0.35 });
  }
}

function addTactileRamp(poolRamp, poolStud, cx, cz, width, depth, zDir, yLow, yHigh, colBase, colYellow) {
  // Sloped concrete ramp dipping from yHigh (sidewalk side) to yLow (curb/street side)
  // zDir = +1 means street is toward +Z; -1 means street is toward -Z
  const mbR = poolRamp.get(80);
  const hw = width * 0.5;
  const wing = 0.55;
  const zStreet = cz + zDir * (depth * 0.5);
  const zBack = cz - zDir * (depth * 0.5);

  const fL = [cx - hw, yLow, zStreet];
  const fR = [cx + hw, yLow, zStreet];
  const bL = [cx - hw, yHigh, zBack];
  const bR = [cx + hw, yHigh, zBack];
  const wLL = [cx - hw - wing, yHigh, zStreet];
  const wRR = [cx + hw + wing, yHigh, zStreet];

  if (zDir > 0) {
    mbR.addFlatQuad(fL, fR, bR, bL, colBase, { aoStrength: 0.28 });
    mbR.addFlatQuad(wLL, fL, bL, bL, shadeColor(colBase, 0.92), { aoStrength: 0.32 });
    mbR.addFlatQuad(fR, wRR, bR, bR, shadeColor(colBase, 0.92), { aoStrength: 0.32 });
  } else {
    mbR.addFlatQuad(fR, fL, bL, bR, colBase, { aoStrength: 0.28 });
    mbR.addFlatQuad(fL, wLL, bL, bL, shadeColor(colBase, 0.92), { aoStrength: 0.32 });
    mbR.addFlatQuad(wRR, fR, bR, bR, shadeColor(colBase, 0.92), { aoStrength: 0.32 });
  }

  // Yellow tactile warning pad near street edge
  const padD = 0.72;
  const padW = width - 0.16;
  const t0 = 0.08;
  const t1 = t0 + padD / depth;
  const yMid = yLow + (yHigh - yLow) * ((t0 + t1) * 0.5);
  const zPad = zStreet - zDir * (padD * 0.5 + 0.12);
  const mbS = poolStud.get(600);
  mbS.addBox(cx, yMid + 0.014, zPad, padW, 0.028, padD, colYellow, { aoStrength: 0.18 });

  // Tactile truncated domes in a crisp grid
  const cols = Math.max(4, Math.floor(padW / 0.24));
  const rows = 3;
  for (let r = 0; r < rows; r++) {
    const rz = zPad + (r - (rows - 1) * 0.5) * 0.20;
    const rt = (zStreet - rz) * zDir / depth;
    const ry = yLow + (yHigh - yLow) * clamp(rt, 0, 1) + 0.026;
    for (let c = 0; c < cols; c++) {
      const rx = cx + ((c + 0.5) / cols - 0.5) * (padW - 0.14);
      mbS.addCylinder(rx, ry, rz, 0.032, 0.020, 0.020, 6, shadeColor(colYellow, 1.04), {
        capBottom: false,
        aoStrength: 0.12,
      });
    }
  }
}

function addDrivewayApron(pool, cx, cz, width, depth, zDir, yLow, yHigh, colConcrete, colDark) {
  const mb = pool.get(96);
  const hw = width * 0.5;
  const wing = 0.75;
  const zStreet = cz + zDir * (depth * 0.5);
  const zBack = cz - zDir * (depth * 0.5);

  const fL = [cx - hw, yLow, zStreet];
  const fR = [cx + hw, yLow, zStreet];
  const bL = [cx - hw, yHigh, zBack];
  const bR = [cx + hw, yHigh, zBack];
  const wLL = [cx - hw - wing, yHigh, zStreet];
  const wRR = [cx + hw + wing, yHigh, zStreet];

  if (zDir > 0) {
    mb.addFlatQuad(fL, fR, bR, bL, colConcrete, { aoStrength: 0.30 });
    mb.addFlatQuad(wLL, fL, bL, bL, shadeColor(colConcrete, 0.90), { aoStrength: 0.35 });
    mb.addFlatQuad(fR, wRR, bR, bR, shadeColor(colConcrete, 0.90), { aoStrength: 0.35 });
  } else {
    mb.addFlatQuad(fR, fL, bL, bR, colConcrete, { aoStrength: 0.30 });
    mb.addFlatQuad(fL, wLL, bL, bL, shadeColor(colConcrete, 0.90), { aoStrength: 0.35 });
    mb.addFlatQuad(wRR, fR, bR, bR, shadeColor(colConcrete, 0.90), { aoStrength: 0.35 });
  }

  // Scored expansion groove strips down the driveway apron
  const grooves = 4;
  for (let i = 1; i < grooves; i++) {
    const gx = cx - hw + (width * i) / grooves;
    const zMid = cz;
    mb.addBox(gx, (yLow + yHigh) * 0.5 + 0.008, zMid, 0.05, 0.02, depth - 0.25, colDark, { aoStrength: 0.2 });
  }
}

function addSculptedTree(poolWood, poolLeaf, poolBlossom, cx, y0, cz, scale, isPrimavera, seed) {
  const rng = makeRng(seed);
  const h = (5.4 + rng() * 1.8) * scale;
  const rBase = (0.24 + rng() * 0.07) * scale;
  const mbW = poolWood.get(400);

  // Flared root collar
  mbW.addCylinder(cx, y0, cz, rBase * 1.45, rBase, 0.42 * scale, 10, hexToLinear("#4A3B31"), {
    aoStrength: 0.48,
    capBottom: true,
    capTop: false,
  });

  // Main curved trunk
  const leanX = (rng() - 0.5) * 0.45 * scale;
  const leanZ = (rng() - 0.5) * 0.45 * scale;
  const forkY = y0 + h * 0.46;
  mbW.addTube(
    [
      [cx, y0 + 0.35 * scale, cz],
      [cx + leanX * 0.35, y0 + h * 0.22, cz + leanZ * 0.35],
      [cx + leanX, forkY, cz + leanZ],
    ],
    rBase * 0.85,
    8,
    hexToLinear("#57453A"),
    { aoStrength: 0.42 }
  );

  // Secondary scaffold branches
  const branchCount = 5;
  const tips = [];
  for (let b = 0; b < branchCount; b++) {
    const ang = (b / branchCount) * Math.PI * 2 + rng() * 0.5;
    const reach = (1.55 + rng() * 0.85) * scale;
    const topY = forkY + (1.55 + rng() * 1.15) * scale;
    const mx = cx + leanX + Math.cos(ang) * reach * 0.52;
    const mz = cz + leanZ + Math.sin(ang) * reach * 0.52;
    const tx = cx + leanX + Math.cos(ang) * reach;
    const tz = cz + leanZ + Math.sin(ang) * reach;
    mbW.addTube(
      [
        [cx + leanX, forkY - 0.12 * scale, cz + leanZ],
        [mx, forkY + (topY - forkY) * 0.58, mz],
        [tx, topY, tz],
      ],
      rBase * 0.38,
      6,
      hexToLinear("#5D4A3E"),
      { aoStrength: 0.36 }
    );
    tips.push([tx, topY, tz]);
    tips.push([mx, forkY + (topY - forkY) * 0.78 + 0.5 * scale, mz]);
  }
  tips.push([cx + leanX, forkY + 2.3 * scale, cz + leanZ]);

  // Layered canopy clusters (strictly warm zero-blue botanical tones)
  const leafPalette = isPrimavera
    ? ["#2D6A4F", "#387556", "#457B48"]
    : ["#2D6A4F", "#366D50", "#496F4B"];
  const blossomPalette = isPrimavera
    ? ["#E3B24C", "#D8914E", "#EFC563"] // Golden Primavera (Guadalajara spring icon)
    : ["#8E5B6B", "#A06D7C", "#7D4E5D"]; // Warm orchid-plum Jacaranda (zero blue)

  for (let i = 0; i < tips.length; i++) {
    const [tx, ty, tz] = tips[i];
    const rx = (1.15 + rng() * 0.65) * scale;
    const ry = (0.72 + rng() * 0.40) * scale;
    const rz = (1.15 + rng() * 0.65) * scale;

    const mbL = poolLeaf.get(160);
    const colL = hexToLinear(leafPalette[i % leafPalette.length]);
    mbL.addSphere(tx, ty, tz, rx, ry, rz, 6, 8, shadeColor(colL, 0.92 + rng() * 0.14), {
      aoStrength: 0.30,
    });

    // Blossom puffs layered cleanly over upper crown
    if (i % 2 === 0 || rng() > 0.35) {
      const mbB = poolBlossom.get(140);
      const colB = hexToLinear(blossomPalette[i % blossomPalette.length]);
      mbB.addSphere(
        tx + (rng() - 0.5) * 0.45 * scale,
        ty + ry * 0.45,
        tz + (rng() - 0.5) * 0.45 * scale,
        rx * 0.72,
        ry * 0.56,
        rz * 0.72,
        5,
        7,
        shadeColor(colB, 0.95 + rng() * 0.12),
        { aoStrength: 0.22 }
      );
    }
  }
}

function addWindowBay(poolWall, poolTrim, poolGlass, poolIron, cx, yBottom, zFace, zDir, w, h, recess, colTrim, colGlass, hasBalcony = false) {
  // zDir = +1 means facade faces +Z; -1 means facade faces -Z
  const mbT = poolTrim.get(160);
  const mbG = poolGlass.get(40);
  const zRec = zFace - zDir * recess;

  // Recessed dark glazing backing
  mbG.addBox(cx, yBottom + h * 0.5, zRec, w - 0.18, h - 0.18, 0.08, colGlass, { aoStrength: 0.2 });

  // Outer surround jambs, sill, and header lintel
  const frameT = 0.16;
  const frameD = recess + 0.14;
  const zFrame = zFace - zDir * (recess * 0.5 - 0.07);
  mbT.addBox(cx - w * 0.5 + frameT * 0.5, yBottom + h * 0.5, zFrame, frameT, h, frameD, colTrim, { aoStrength: 0.32 });
  mbT.addBox(cx + w * 0.5 - frameT * 0.5, yBottom + h * 0.5, zFrame, frameT, h, frameD, colTrim, { aoStrength: 0.32 });
  mbT.addBox(cx, yBottom + frameT * 0.45, zFrame + zDir * 0.06, w + 0.22, frameT * 0.9, frameD + 0.14, shadeColor(colTrim, 1.05), { aoStrength: 0.28 });
  mbT.addBox(cx, yBottom + h - frameT * 0.4, zFrame + zDir * 0.08, w + 0.30, frameT * 1.1, frameD + 0.18, shadeColor(colTrim, 0.95), { aoStrength: 0.34 });

  // Mullions (crossbars)
  const mbI = poolIron.get(180);
  const ironCol = hexToLinear("#3B3734");
  mbI.addBox(cx, yBottom + h * 0.5, zRec + zDir * 0.05, 0.055, h - 0.2, 0.06, ironCol, { aoStrength: 0.2 });
  mbI.addBox(cx, yBottom + h * 0.62, zRec + zDir * 0.05, w - 0.2, 0.055, 0.06, ironCol, { aoStrength: 0.2 });

  // Optional wrought-iron balcony slab & balustrade
  if (hasBalcony) {
    const balD = 0.86;
    const balW = w + 0.55;
    const zBal = zFace + zDir * (balD * 0.5);
    mbT.addBox(cx, yBottom - 0.10, zBal, balW, 0.16, balD, shadeColor(colTrim, 0.96), { aoStrength: 0.35 });
    // Support corbels under slab
    mbT.addBox(cx - balW * 0.36, yBottom - 0.28, zFace + zDir * 0.28, 0.16, 0.26, 0.52, shadeColor(colTrim, 0.88));
    mbT.addBox(cx + balW * 0.36, yBottom - 0.28, zFace + zDir * 0.28, 0.16, 0.26, 0.52, shadeColor(colTrim, 0.88));

    const railH = 0.96;
    const zRail = zFace + zDir * (balD - 0.05);
    // Top & bottom rails
    mbI.addBox(cx, yBottom + railH, zRail, balW - 0.04, 0.05, 0.05, ironCol);
    mbI.addBox(cx, yBottom + 0.08, zRail, balW - 0.04, 0.04, 0.04, ironCol);
    // Side returns
    mbI.addBox(cx - balW * 0.5 + 0.03, yBottom + railH, zBal, 0.05, 0.05, balD, ironCol);
    mbI.addBox(cx + balW * 0.5 - 0.03, yBottom + railH, zBal, 0.05, 0.05, balD, ironCol);
    // Vertical balusters
    const pickets = Math.max(5, Math.floor((balW - 0.2) / 0.24));
    for (let p = 0; p <= pickets; p++) {
      const px = cx - (balW * 0.5 - 0.08) + ((balW - 0.16) * p) / pickets;
      mbI.addBox(px, yBottom + railH * 0.5, zRail, 0.032, railH - 0.08, 0.032, ironCol);
    }
    // Decorative warm top-ring accents
    mbI.addBox(cx, yBottom + railH * 0.72, zRail, balW - 0.12, 0.03, 0.03, ironCol);
  }
}

function addAzoteaFixtures(poolTerra, poolCream, poolMetal, poolGlass, poolDark, x0, x1, z0, z1, yRoof, hasPitchedAccent, seed) {
  const rng = makeRng(seed);
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const colPara = hexToLinear("#DFCEB5");
  const colCap = hexToLinear("#C48A5A");
  const colTerra = hexToLinear("#9A4A32");
  const colElast = hexToLinear("#E7DDD0");
  const colSteel = hexToLinear("#5C544E");
  const colTinaco = hexToLinear("#B67B52");
  const colGlass = hexToLinear("#4D3E32");
  const colHvac = hexToLinear("#726A63");

  // Elastomeric waterproof roof deck slab (just above structural roof)
  const mbC = poolCream.get(120);
  mbC.addBox(cx, yRoof + 0.06, cz, w - 0.5, 0.12, d - 0.5, colElast, { aoStrength: 0.22 });

  // Parapet walls around perimeter
  const pH = 0.92;
  const pT = 0.34;
  mbC.addBox(cx, yRoof + pH * 0.5, z0 + pT * 0.5, w, pH, pT, colPara, { aoStrength: 0.26 });
  mbC.addBox(cx, yRoof + pH * 0.5, z1 - pT * 0.5, w, pH, pT, colPara, { aoStrength: 0.26 });
  mbC.addBox(x0 + pT * 0.5, yRoof + pH * 0.5, cz, pT, pH, d - pT * 2, colPara, { aoStrength: 0.26 });
  mbC.addBox(x1 - pT * 0.5, yRoof + pH * 0.5, cz, pT, pH, d - pT * 2, colPara, { aoStrength: 0.26 });

  // Cantera / terracotta coping caps
  const mbT = poolTerra.get(180);
  mbT.addBox(cx, yRoof + pH + 0.05, z0 + pT * 0.5, w + 0.12, 0.10, pT + 0.12, colCap);
  mbT.addBox(cx, yRoof + pH + 0.05, z1 - pT * 0.5, w + 0.12, 0.10, pT + 0.12, colCap);
  mbT.addBox(x0 + pT * 0.5, yRoof + pH + 0.05, cz, pT + 0.12, 0.10, d - pT * 2, colCap);
  mbT.addBox(x1 - pT * 0.5, yRoof + pH + 0.05, cz, pT + 0.12, 0.10, d - pT * 2, colCap);

  // Optional pitched clay barrel-tile mansard/roof accent facing the avenue
  if (hasPitchedAccent && w >= 8) {
    const pitchD = Math.min(4.2, d * 0.30);
    mbT.addPitchedTileRoof(cx, yRoof + 0.12, cz + (rng() > 0.5 ? 1 : -1) * (d * 0.22), w * 0.62, 1.35, pitchD, colTerra, {
      aoStrength: 0.28,
    });
  }

  // Stair / elevator penthouse cube (set back cleanly from edges)
  const pentW = clamp(w * 0.24, 3.0, 4.4);
  const pentD = clamp(d * 0.22, 3.0, 4.2);
  const pentH = 1.95;
  const px = x0 + 2.6 + rng() * Math.max(0.5, w - pentW - 5.2);
  const pz = z0 + 2.4 + rng() * Math.max(0.5, d - pentD - 4.8);
  mbC.addBox(px + pentW * 0.5, yRoof + pentH * 0.5 + 0.10, pz + pentD * 0.5, pentW, pentH, pentD, shadeColor(colPara, 0.96));
  mbT.addBox(px + pentW * 0.5, yRoof + pentH + 0.16, pz + pentD * 0.5, pentW + 0.28, 0.14, pentD + 0.28, shadeColor(colCap, 0.92));

  // Skylight frame with sloped glazing
  const skyX = cx + (rng() - 0.5) * (w * 0.28);
  const skyZ = cz + (rng() - 0.5) * (d * 0.20);
  const skyW = 2.8;
  const skyD = 2.2;
  const mbM = poolMetal.get(220);
  const mbG = poolGlass.get(80);
  mbC.addBox(skyX, yRoof + 0.28, skyZ, skyW, 0.36, skyD, shadeColor(colPara, 0.92));
  mbG.addBox(skyX, yRoof + 0.48, skyZ, skyW - 0.28, 0.10, skyD - 0.28, colGlass);
  mbM.addBox(skyX, yRoof + 0.52, skyZ, skyW - 0.18, 0.06, 0.08, colSteel);
  mbM.addBox(skyX, yRoof + 0.52, skyZ - skyD * 0.24, skyW - 0.18, 0.06, 0.06, colSteel);
  mbM.addBox(skyX, yRoof + 0.52, skyZ + skyD * 0.24, skyW - 0.18, 0.06, 0.06, colSteel);

  // Solar water heaters (angled tubes + warm horizontal header tank on steel stand)
  const solCount = w > 12 ? 2 : 1;
  for (let s = 0; s < solCount; s++) {
    const sx = x0 + 2.2 + s * 3.1;
    const sz = z1 - 3.0;
    if (sx + 1.4 > x1 - 1.5 || sz < z0 + 2.0) continue;
    mbM.addBox(sx - 0.65, yRoof + 0.58, sz - 0.45, 0.06, 0.95, 0.06, colSteel);
    mbM.addBox(sx + 0.65, yRoof + 0.58, sz - 0.45, 0.06, 0.95, 0.06, colSteel);
    mbM.addBox(sx - 0.65, yRoof + 0.34, sz + 0.55, 0.06, 0.46, 0.06, colSteel);
    mbM.addBox(sx + 0.65, yRoof + 0.34, sz + 0.55, 0.06, 0.46, 0.06, colSteel);
    // Horizontal thermal tank (warm metallic beige)
    mbM.addCylinder(sx, yRoof + 1.02, sz - 0.45, 0.24, 0.24, 0.04, 8, shadeColor(colElast, 0.95));
    mbM.addBox(sx, yRoof + 1.08, sz - 0.45, 1.45, 0.42, 0.42, shadeColor(colElast, 0.98));
    // Collector frame & dark warm absorber bars
    for (let t = 0; t < 6; t++) {
      const tx = sx - 0.55 + t * 0.22;
      mbM.addTube(
        [
          [tx, yRoof + 0.42, sz + 0.58],
          [tx, yRoof + 1.02, sz - 0.36],
        ],
        0.042,
        6,
        hexToLinear("#493D36")
      );
    }
  }

  // Tinaco water tanks on masonry plinth
  const tx = x1 - 2.6;
  const tz = z0 + 2.6;
  const mbD = poolDark.get(240);
  mbC.addBox(tx, yRoof + 0.40, tz, 1.45, 0.60, 1.45, shadeColor(colPara, 0.90));
  mbD.addCylinder(tx, yRoof + 0.70, tz, 0.56, 0.54, 1.15, 12, colTinaco, { aoStrength: 0.28 });
  mbD.addCylinder(tx, yRoof + 1.85, tz, 0.54, 0.42, 0.16, 12, shadeColor(colTinaco, 0.92));

  // Screened HVAC mechanical condenser enclosure
  const hx = x1 - 3.6;
  const hz = z1 - 3.4;
  mbM.addBox(hx, yRoof + 0.62, hz, 2.2, 1.0, 1.5, colHvac, { aoStrength: 0.30 });
  // Louvered acoustic screen around HVAC
  mbM.addBox(hx, yRoof + 0.72, hz + 0.92, 2.7, 1.24, 0.08, shadeColor(colSteel, 1.10));
  mbM.addBox(hx, yRoof + 0.72, hz - 0.92, 2.7, 1.24, 0.08, shadeColor(colSteel, 1.10));
  mbM.addBox(hx - 1.35, yRoof + 0.72, hz, 0.08, 1.24, 1.92, shadeColor(colSteel, 1.05));
  mbM.addBox(hx + 1.35, yRoof + 0.72, hz, 0.08, 1.24, 1.92, shadeColor(colSteel, 1.05));
  // Dual top fan grilles
  mbD.addCylinder(hx - 0.52, yRoof + 1.12, hz, 0.38, 0.38, 0.08, 10, hexToLinear("#3B3734"));
  mbD.addCylinder(hx + 0.52, yRoof + 1.12, hz, 0.38, 0.38, 0.08, 10, hexToLinear("#3B3734"));
}

function buildFacadeBlock(opts) {
  const {
    poolWall,
    poolTrim,
    poolGlass,
    poolIron,
    poolWarm,
    poolAzTerra,
    poolAzCream,
    poolAzMetal,
    poolAzGlass,
    poolAzDark,
    zFront,
    zBack,
    zDir,
    hasMainEntrance,
    entranceWidth,
    entranceHeight,
    bays,
    seedBase,
  } = opts;

  const yGround = 0.16;
  const colTrim = hexToLinear("#E9DDC8");
  const colBase = hexToLinear("#8C7A68");
  const colGlass = hexToLinear("#40342B");
  const colWarmOled = hexToLinear("#FFB74D");
  const colIron = hexToLinear("#3B3734");

  for (let i = 0; i < bays.length; i++) {
    const bay = bays[i];
    const w = bay.x1 - bay.x0;
    const cx = (bay.x0 + bay.x1) * 0.5;
    const h = bay.height;
    const zF = zFront + zDir * (bay.stepOut ?? 0);
    const d = Math.abs(zBack - zF);
    const cz = (zF + zBack) * 0.5;
    const wallCol = hexToLinear(bay.color);

    const isEntranceBay = hasMainEntrance && bay.x0 < 0 && bay.x1 > 0;

    if (isEntranceBay) {
      // Split facade bay around TRUE HOLLOW entrance_main opening (centered at X = 0, facing +Z)
      const hwOpen = entranceWidth * 0.5;
      const vestDepth = 6.0; // >= 4.8m hollow walkable depth
      const zVestBack = zF - zDir * vestDepth;

      // Left pier / wing wall (full height)
      const leftW = Math.abs(0 - hwOpen - bay.x0);
      const leftCx = bay.x0 + leftW * 0.5;
      const mbW = poolWall.get(320);
      mbW.addBox(leftCx, yGround + h * 0.5, cz, leftW, h, d, wallCol, { aoStrength: 0.34 });

      // Right pier / wing wall (full height)
      const rightW = Math.abs(bay.x1 - hwOpen);
      const rightCx = hwOpen + rightW * 0.5;
      mbW.addBox(rightCx, yGround + h * 0.5, cz, rightW, h, d, wallCol, { aoStrength: 0.34 });

      // Upper transom / wall strictly ABOVE the entrance opening (never blocks Y < yGround + entranceHeight!)
      const upperH = h - entranceHeight;
      if (upperH > 0.2) {
        mbW.addBox(0, yGround + entranceHeight + upperH * 0.5, cz, entranceWidth, upperH, d, wallCol, { aoStrength: 0.30 });
      }

      // Solid rear core strictly BEHIND the hollow vestibule (zVestBack to zBack)
      const rearD = Math.abs(zBack - zVestBack);
      const rearCz = (zVestBack + zBack) * 0.5;
      if (rearD > 0.5) {
        mbW.addBox(0, yGround + entranceHeight * 0.5, rearCz, entranceWidth, entranceHeight, rearD, wallCol, { aoStrength: 0.36 });
      }

      // Lower plinth band split left & right (NEVER blocks doorway!)
      const mbT = poolTrim.get(360);
      mbT.addBox(leftCx, yGround + 0.55, zF + zDir * 0.08, leftW, 1.10, 0.16, colBase, { aoStrength: 0.38 });
      mbT.addBox(rightCx, yGround + 0.55, zF + zDir * 0.08, rightW, 1.10, 0.16, colBase, { aoStrength: 0.38 });

      // Cornice profile at roof line and intermediate stringcourse (split above doorway only!)
      mbT.addCorniceProfile(cx, yGround + h - 0.18, zF + zDir * 0.18, w + 0.20, 0.42, null, colTrim, {
        aoStrength: 0.28,
      });
      if (h > 8.5) {
        mbT.addBox(leftCx, yGround + 4.95, zF + zDir * 0.14, leftW + 0.1, 0.28, 0.28, shadeColor(colTrim, 0.96));
        mbT.addBox(rightCx, yGround + 4.95, zF + zDir * 0.14, rightW + 0.1, 0.28, 0.28, shadeColor(colTrim, 0.96));
        mbT.addBox(0, yGround + 4.95, zF + zDir * 0.14, entranceWidth + 0.2, 0.28, 0.28, shadeColor(colTrim, 0.96));
      }

      // Ground-floor flanking storefront windows (avoiding the doorway)
      const sideSpace = leftW - 1.2;
      if (sideSpace >= 2.2) {
        addWindowBay(poolWall, poolTrim, poolGlass, poolIron, leftCx, yGround + 1.0, zF, zDir, Math.min(3.2, sideSpace - 0.6), 2.75, 0.34, colTrim, colGlass, false);
        addWindowBay(poolWall, poolTrim, poolGlass, poolIron, rightCx, yGround + 1.0, zF, zDir, Math.min(3.2, sideSpace - 0.6), 2.75, 0.34, colTrim, colGlass, false);
      }
    } else {
      // Standard stepped masonry block volume
      const mbW = poolWall.get(220);
      mbW.addBox(cx, yGround + h * 0.5, cz, w, h, d, wallCol, { aoStrength: 0.36 });

      // Plinth dado band
      const mbT = poolTrim.get(280);
      mbT.addBox(cx, yGround + 0.55, zF + zDir * 0.08, w + 0.06, 1.10, 0.18, colBase, { aoStrength: 0.38 });

      // Intermediate belt course & crowning cornice
      mbT.addCorniceProfile(cx, yGround + h - 0.18, zF + zDir * (bay.stepOut ? 0.18 : 0.16), w + 0.18, 0.42, null, colTrim, {
        aoStrength: 0.28,
      });
      if (h > 8.5) {
        mbT.addBox(cx, yGround + 4.25, zF + zDir * 0.14, w + 0.12, 0.24, 0.26, shadeColor(colTrim, 0.96));
      }

      // Ground floor: recessed arcade arches OR storefront windows + warm amber lintel
      if (bay.hasArcade) {
        const archCount = Math.max(2, Math.floor(w / 4.2));
        const archW = (w - 0.8) / archCount;
        mbT.addArcadeRow(cx, yGround, zF + zDir * 0.32, archCount, archW, 3.85, 0.72, 0.58, shadeColor(colTrim, 0.94), {
          aoStrength: 0.36,
        });
      }

      const gfWinCount = Math.max(2, Math.floor(w / 4.4));
      for (let g = 0; g < gfWinCount; g++) {
        const gx = bay.x0 + ((g + 0.5) / gfWinCount) * w;
        if (bay.hasGarage && g === Math.floor(gfWinCount * 0.5)) {
          // Recessed garage doorway aligned with driveway apron
          const mbI = poolIron.get(120);
          mbT.addBox(gx, yGround + 1.55, zF - zDir * 0.22, 3.1, 2.95, 0.14, shadeColor(colBase, 0.86));
          mbI.addBox(gx, yGround + 1.48, zF - zDir * 0.28, 2.8, 2.8, 0.08, colIron);
          for (let slat = 0; slat < 6; slat++) {
            mbI.addBox(gx, yGround + 0.35 + slat * 0.42, zF - zDir * 0.24, 2.75, 0.06, 0.06, shadeColor(colIron, 1.18));
          }
        } else {
          addWindowBay(poolWall, poolTrim, poolGlass, poolIron, gx, yGround + 1.05, zF, zDir, 2.15, 2.55, 0.30, colTrim, colGlass, false);
          // Subtle warm-amber ground-floor storefront awning light bar
          const mbO = poolWarm.get(60);
          mbO.addBox(gx, yGround + 3.68, zF + zDir * 0.14, 1.65, 0.08, 0.12, colWarmOled, { aoStrength: 0.1 });
        }
      }
    }

    // Upper stories: recessed windows with wrought-iron balconies on alternating bays
    const floorH = 3.4;
    const upperStories = Math.max(1, Math.floor((h - 4.4) / floorH));
    const winCount = Math.max(2, Math.floor(w / 3.8));
    for (let fl = 0; fl < upperStories; fl++) {
      const yFl = yGround + 4.85 + fl * floorH;
      if (yFl + 2.35 > yGround + h - 0.35) break;
      for (let wi = 0; wi < winCount; wi++) {
        const wx = bay.x0 + ((wi + 0.5) / winCount) * w;
        const hasBalcony = bay.balconies && ((wi + fl + i) % 2 === 0);
        addWindowBay(poolWall, poolTrim, poolGlass, poolIron, wx, yFl, zF, zDir, 1.72, 2.18, 0.26, colTrim, colGlass, hasBalcony);
      }
    }

    // Stepped vertical pilasters marking bay dividers
    const mbT = poolTrim.get(120);
    mbT.addBox(bay.x0 + 0.22, yGround + h * 0.5, zF + zDir * 0.12, 0.44, h, 0.28, shadeColor(colTrim, 0.94));
    mbT.addBox(bay.x1 - 0.22, yGround + h * 0.5, zF + zDir * 0.12, 0.44, h, 0.28, shadeColor(colTrim, 0.94));

    // Side return windows on outer building ends (X = -32 and X = +32)
    if (i === 0 || i === bays.length - 1) {
      const xSide = i === 0 ? bay.x0 : bay.x1;
      const xDir = i === 0 ? -1 : 1;
      const mbG = poolGlass.get(120);
      const mbI = poolIron.get(120);
      for (let fl = 0; fl < Math.min(3, upperStories + 1); fl++) {
        const wy = yGround + 1.6 + fl * 3.5;
        if (wy + 2.1 > yGround + h - 0.6) break;
        for (let k = 0; k < 3; k++) {
          const wz = Math.min(zF, zBack) + d * (0.22 + k * 0.28);
          mbT.addBox(xSide + xDir * 0.06, wy + 1.0, wz, 0.16, 2.15, 1.75, shadeColor(colTrim, 0.94));
          mbG.addBox(xSide - xDir * 0.02, wy + 1.0, wz, 0.08, 1.85, 1.45, colGlass);
          mbI.addBox(xSide + xDir * 0.08, wy + 1.0, wz, 0.06, 1.85, 0.06, colIron);
        }
      }
    }

    // Authentic Guadalajara azotea roofscape on every stepped block tier
    addAzoteaFixtures(
      poolAzTerra,
      poolAzCream,
      poolAzMetal,
      poolAzGlass,
      poolAzDark,
      bay.x0,
      bay.x1,
      Math.min(zF, zBack),
      Math.max(zF, zBack),
      yGround + h,
      bay.pitchedAccent,
      seedBase + i * 97
    );
  }
}

function buildC108() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C108_La_Minerva_Corredor_Av_Agustin_Yanez_Oriente");

  // Strictly Warm Zero-Blue Guadalajara PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Avenida_Agustin_Yanez", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Banqueta_Concreto_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matTactile = scene.addMaterial("Senalizacion_Tactil_Amarilla", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  });
  const matFacade = scene.addMaterial("Fachadas_La_Minerva", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Terracota_Y_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.66,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Bronce_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Arquitectonico_Ambar", {
    baseColorFactor: [0.36, 0.29, 0.22, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.54, 0.12],
    doubleSided: true,
  });

  // Palette helpers (strictly zero-blue)
  const colAsphalt = hexToLinear("#3B3734");
  const colAsphaltLine = hexToLinear("#E3D4BE");
  const colConcrete = hexToLinear("#D5C8B5");
  const colCurb = hexToLinear("#BFB09A");
  const colDarkGroove = hexToLinear("#4E453E");
  const colYellowTactile = hexToLinear("#D8914E");
  const colIron = hexToLinear("#3B3734");
  const colBronze = hexToLinear("#6B4E37");
  const colWarmOled = hexToLinear("#FF9D2E");
  const colTerracotta = hexToLinear("#9A4A32");
  const colCantera = hexToLinear("#E3D4BE");
  const colSoil = hexToLinear("#4A3A2E");

  const childNodeIndices = [];

  // ---------------------------------------------------------------------------
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (includes road bed + camellon + curbs)
  // ---------------------------------------------------------------------------
  const grpSidewalk = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
  const pRoad = createPrimPool(grpSidewalk, matAsphalt, "road_asphalt");
  const pCurb = createPrimPool(grpSidewalk, matConcrete, "banqueta_concrete");
  const pStripe = createPrimPool(grpSidewalk, matTerracotta, "road_markings");

  // Roadway bed resting cleanly at Y = 0.000 (spanning X: -34..34, Z: -46..46)
  pRoad.get(64).addBox(0, 0.02, 0, 68, 0.04, 92, colAsphalt, { aoStrength: 0.25 });

  // Lane markings & crosswalk zebra stripes (warm cream, zero blue)
  const mbS = pStripe.get(400);
  for (let x = -30; x <= 30; x += 6) {
    mbS.addBox(x, 0.044, -5.6, 2.8, 0.008, 0.14, colAsphaltLine, { aoStrength: 0.1 });
    mbS.addBox(x, 0.044, 5.6, 2.8, 0.008, 0.14, colAsphaltLine, { aoStrength: 0.1 });
  }
  for (let z = -9.0; z <= 9.0; z += 1.2) {
    if (Math.abs(z) < 1.6) continue;
    mbS.addBox(-30.5, 0.044, z, 2.6, 0.008, 0.55, colAsphaltLine, { aoStrength: 0.1 });
    mbS.addBox(30.5, 0.044, z, 2.6, 0.008, 0.55, colAsphaltLine, { aoStrength: 0.1 });
  }

  // North continuous 0.16m raised banqueta (Z: -46..-10, X: -34..34)
  pCurb.get(120).addBox(0, 0.08, -28.0, 68.0, 0.16, 36.0, colConcrete, { aoStrength: 0.28 });
  addBeveledCurbStrip(pCurb, -34, 34, -10.0, -1, 0.0, 0.16, 0.35, colCurb);

  // South continuous 0.16m raised banqueta (Z: +10..+46, X: -34..34)
  pCurb.get(120).addBox(0, 0.08, 28.0, 68.0, 0.16, 36.0, colConcrete, { aoStrength: 0.28 });
  addBeveledCurbStrip(pCurb, -34, 34, 10.0, 1, 0.0, 0.16, 0.35, colCurb);

  // Central boulevard camellon median (0.16m raised, X: -27.5..27.5, Z: -1.4..1.4)
  pCurb.get(120).addBox(0, 0.08, 0.0, 55.0, 0.16, 2.8, colCurb, { aoStrength: 0.30 });
  addBeveledCurbStrip(pCurb, -27.5, 27.5, -1.4, 1, 0.0, 0.16, 0.28, colCantera);
  addBeveledCurbStrip(pCurb, -27.5, 27.5, 1.4, -1, 0.0, 0.16, 0.28, colCantera);
  // Sidewalk expansion joints along Av. Agustin Yanez frontage
  for (let x = -32; x <= 32; x += 4) {
    mbS.addBox(x, 0.163, -13.0, 0.04, 0.008, 5.8, colDarkGroove, { aoStrength: 0.15 });
    mbS.addBox(x, 0.163, 13.0, 0.04, 0.008, 5.8, colDarkGroove, { aoStrength: 0.15 });
  }

  // Exact ground-anchor pad at Y = 0.000
  pRoad.get(32).addBox(0, 0.002, 0, 68, 0.004, 92, colAsphalt, { aoStrength: 0.1 });

  childNodeIndices.push(
    scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grpSidewalk.index })
  );

  // ---------------------------------------------------------------------------
  // 2. Wheelchair_Tactile_Corner_Ramps
  // ---------------------------------------------------------------------------
  const grpRamps = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
  const pRampC = createPrimPool(grpRamps, matConcrete, "ramp_concrete");
  const pRampY = createPrimPool(grpRamps, matTactile, "ramp_tactile_yellow");

  const rampCoords = [
    [-30.5, -10.85, 1],
    [30.5, -10.85, 1],
    [-30.5, 10.85, -1],
    [30.5, 10.85, -1],
    [0.0, -10.85, 1], // Aligns directly with entrance_main pedestrian crossing!
    [0.0, 10.85, -1],
  ];
  for (const [rx, rz, zDir] of rampCoords) {
    addTactileRamp(pRampC, pRampY, rx, rz, 2.2, 1.7, zDir, 0.04, 0.16, colCurb, colYellowTactile);
  }
  childNodeIndices.push(
    scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grpRamps.index })
  );

  // ---------------------------------------------------------------------------
  // 3. Recessed_Driveway_Aprons
  // ---------------------------------------------------------------------------
  const grpDrive = scene.createMeshGroup("Recessed_Driveway_Aprons");
  const pDrive = createPrimPool(grpDrive, matConcrete, "driveway_apron");
  const pDriveGroove = createPrimPool(grpDrive, matAsphalt, "driveway_grooves");

  const driveways = [
    [-20.5, -11.4, 1],
    [20.5, -11.4, 1],
    [-19.5, 11.4, -1],
    [19.5, 11.4, -1],
  ];
  for (const [dx, dz, zDir] of driveways) {
    addDrivewayApron(pDrive, dx, dz, 4.4, 2.8, zDir, 0.04, 0.16, colConcrete, colDarkGroove);
    // Asphalt throat tie-in
    pDriveGroove.get(40).addBox(dx, 0.032, dz + zDir * 1.45, 4.4, 0.024, 0.55, colAsphalt);
  }
  childNodeIndices.push(
    scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grpDrive.index })
  );

  // ---------------------------------------------------------------------------
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  // ---------------------------------------------------------------------------
  const grpTrees = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
  const pPitCurb = createPrimPool(grpTrees, matConcrete, "tree_pit_curb");
  const pPitIron = createPrimPool(grpTrees, matIron, "tree_pit_grate");
  const pTreeWood = createPrimPool(grpTrees, matTerracotta, "tree_wood");
  const pTreeLeaf = createPrimPool(grpTrees, matBotanical, "tree_leaf");
  const pTreeBlossom = createPrimPool(grpTrees, matBotanical, "tree_blossom");

  // Strictly off-asphalt: inside North/South banquetas & central raised camellon!
  const treeSites = [
    // North sidewalk tree pits
    { x: -26.0, z: -11.7, s: 0.96, prim: true },
    { x: -12.0, z: -11.7, s: 1.04, prim: false },
    { x: 12.0, z: -11.7, s: 1.02, prim: false },
    { x: 26.0, z: -11.7, s: 0.94, prim: true },
    // South sidewalk tree pits
    { x: -26.0, z: 11.7, s: 0.95, prim: false },
    { x: -11.5, z: 11.7, s: 1.05, prim: true },
    { x: 11.5, z: 11.7, s: 1.02, prim: true },
    { x: 26.0, z: 11.7, s: 0.96, prim: false },
    // Central raised camellon planters
    { x: -21.0, z: 0.0, s: 1.08, prim: false },
    { x: -9.5, z: 0.0, s: 1.12, prim: true },
    { x: 9.5, z: 0.0, s: 1.12, prim: false },
    { x: 21.0, z: 0.0, s: 1.06, prim: true },
  ];

  for (let i = 0; i < treeSites.length; i++) {
    const t = treeSites[i];
    const pitW = 2.0;
    const pitD = Math.abs(t.z) < 2 ? 2.1 : 1.9;

    // Coping rim + soil bed
    const mbP = pPitCurb.get(120);
    mbP.addBox(t.x, 0.21, t.z - pitD * 0.5 + 0.09, pitW, 0.12, 0.18, colCantera);
    mbP.addBox(t.x, 0.21, t.z + pitD * 0.5 - 0.09, pitW, 0.12, 0.18, colCantera);
    mbP.addBox(t.x - pitW * 0.5 + 0.09, 0.21, t.z, 0.18, 0.12, pitD - 0.36, colCantera);
    mbP.addBox(t.x + pitW * 0.5 - 0.09, 0.21, t.z, 0.18, 0.12, pitD - 0.36, colCantera);
    pTreeWood.get(40).addBox(t.x, 0.145, t.z, pitW - 0.36, 0.05, pitD - 0.36, colSoil);

    // Decorative tree grate bars
    const mbI = pPitIron.get(80);
    for (let g = -2; g <= 2; g++) {
      if (g === 0) continue;
      mbI.addBox(t.x + g * 0.32, 0.175, t.z, 0.04, 0.02, pitD - 0.42, colIron);
    }

    addSculptedTree(pTreeWood, pTreeLeaf, pTreeBlossom, t.x, 0.16, t.z, t.s, t.prim, 10800 + i * 73);
  }
  childNodeIndices.push(
    scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grpTrees.index })
  );

  // Shared azotea group so every roofscape fixture belongs cleanly to Terracotta_White_Azoteas_Parapets
  const grpAzotea = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
  const pAzTerra = createPrimPool(grpAzotea, matTerracotta, "azotea_terracotta");
  const pAzCream = createPrimPool(grpAzotea, matFacade, "azotea_cream");
  const pAzMetal = createPrimPool(grpAzotea, matIron, "azotea_metal");
  const pAzGlass = createPrimPool(grpAzotea, matGlass, "azotea_glass");
  const pAzDark = createPrimPool(grpAzotea, matTerracotta, "azotea_dark");

  // ---------------------------------------------------------------------------
  // 5. North_Facade_Block_Stepped (faces +Z toward Av. Agustin Yanez, hosts entrance_main)
  // ---------------------------------------------------------------------------
  const grpNorth = scene.createMeshGroup("North_Facade_Block_Stepped");
  const pNWall = createPrimPool(grpNorth, matFacade, "north_wall");
  const pNTrim = createPrimPool(grpNorth, matTerracotta, "north_trim");
  const pNGlass = createPrimPool(grpNorth, matGlass, "north_glass");
  const pNIron = createPrimPool(grpNorth, matIron, "north_iron");
  const pNWarm = createPrimPool(grpNorth, matWarmOled, "north_warm");

  const northBays = [
    { x0: -32, x1: -17, height: 11.4, stepOut: 0.0, color: "#E3D4BE", balconies: true, hasGarage: true, pitchedAccent: true },
    { x0: -17, x1: -6, height: 14.6, stepOut: 0.6, color: "#C48A5A", balconies: true, hasArcade: true, pitchedAccent: false },
    { x0: -6, x1: 6, height: 16.0, stepOut: 0.0, color: "#E3D4BE", balconies: true, pitchedAccent: true },
    { x0: 6, x1: 17, height: 13.8, stepOut: 0.5, color: "#D4B896", balconies: true, hasArcade: true, pitchedAccent: false },
    { x0: 17, x1: 32, height: 10.6, stepOut: 0.0, color: "#C87D55", balconies: true, hasGarage: true, pitchedAccent: true },
  ];

  const ENT_W = 4.0;
  const ENT_H = 4.2;
  const ENT_Z = -16.0;

  buildFacadeBlock({
    poolWall: pNWall,
    poolTrim: pNTrim,
    poolGlass: pNGlass,
    poolIron: pNIron,
    poolWarm: pNWarm,
    poolAzTerra: pAzTerra,
    poolAzCream: pAzCream,
    poolAzMetal: pAzMetal,
    poolAzGlass: pAzGlass,
    poolAzDark: pAzDark,
    zFront: ENT_Z,
    zBack: -44.0,
    zDir: 1,
    hasMainEntrance: true,
    entranceWidth: ENT_W,
    entranceHeight: ENT_H,
    bays: northBays,
    seedBase: 1081,
  });

  childNodeIndices.push(
    scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grpNorth.index })
  );

  // ---------------------------------------------------------------------------
  // 6. entrance_main (TRUE HOLLOW walkable portal facing +Z on North facade)
  // ---------------------------------------------------------------------------
  const grpEntrance = scene.createMeshGroup("entrance_main");
  const pEntTrim = createPrimPool(grpEntrance, matTerracotta, "ent_trim");
  const pEntIron = createPrimPool(grpEntrance, matIron, "ent_iron");
  const pEntGlass = createPrimPool(grpEntrance, matGlass, "ent_glass");
  const pEntFloor = createPrimPool(grpEntrance, matConcrete, "ent_floor");
  const pEntWarm = createPrimPool(grpEntrance, matWarmOled, "ent_warm");

  const vestDepth = 6.0;
  const yFloor = 0.16;
  const zVestMid = ENT_Z - vestDepth * 0.5;

  // Hollow walkable vestibule floor slab (smoothly flush with 0.16m banqueta)
  pEntFloor.get(40).addBox(0, yFloor - 0.04, zVestMid, ENT_W + 0.1, 0.08, vestDepth, colCantera);
  // Warm interior recessed side walls & ceiling lining (NO blocking front wall!)
  pEntFloor.get(120).addBox(-ENT_W * 0.5 + 0.10, yFloor + ENT_H * 0.5, zVestMid, 0.20, ENT_H, vestDepth, hexToLinear("#EDE2CE"));
  pEntFloor.get(120).addBox(ENT_W * 0.5 - 0.10, yFloor + ENT_H * 0.5, zVestMid, 0.20, ENT_H, vestDepth, hexToLinear("#EDE2CE"));
  pEntFloor.get(120).addBox(0, yFloor + ENT_H - 0.12, zVestMid, ENT_W, 0.24, vestDepth, hexToLinear("#DFCEB5"));
  // Recessed interior glazed lobby back screen at z = -22.0 (depth = 6.0m from portal!)
  pEntGlass.get(40).addBox(0, yFloor + ENT_H * 0.48, ENT_Z - vestDepth + 0.08, ENT_W - 0.36, ENT_H - 0.36, 0.10, hexToLinear("#40342B"));
  pEntIron.get(80).addBox(0, yFloor + ENT_H * 0.48, ENT_Z - vestDepth + 0.14, 0.12, ENT_H - 0.36, 0.08, colIron);
  pEntIron.get(80).addBox(0, yFloor + 2.4, ENT_Z - vestDepth + 0.14, ENT_W - 0.36, 0.10, 0.08, colIron);

  // Sculpted outer portal jambs & decorative cantera architrave
  const mbET = pEntTrim.get(240);
  mbET.addBox(-ENT_W * 0.5 - 0.28, yFloor + ENT_H * 0.5, ENT_Z + 0.18, 0.56, ENT_H, 0.58, colCantera);
  mbET.addBox(ENT_W * 0.5 + 0.28, yFloor + ENT_H * 0.5, ENT_Z + 0.18, 0.56, ENT_H, 0.58, colCantera);
  mbET.addBox(0, yFloor + ENT_H + 0.28, ENT_Z + 0.20, ENT_W + 1.32, 0.56, 0.62, shadeColor(colCantera, 0.96));

  // Projecting sculpted bronze/steel marquee canopy
  const canopyD = 2.4;
  const zCanopy = ENT_Z + canopyD * 0.5;
  pEntIron.get(220).addBox(0, yFloor + ENT_H + 0.08, zCanopy, ENT_W + 1.6, 0.22, canopyD, colBronze);
  pEntIron.get(80).addTube(
    [[-ENT_W * 0.5 - 0.45, yFloor + ENT_H + 0.12, ENT_Z + canopyD - 0.35], [-ENT_W * 0.5 - 0.45, yFloor + ENT_H + 1.45, ENT_Z + 0.1]],
    0.045,
    6,
    colIron
  );
  pEntIron.get(80).addTube(
    [[ENT_W * 0.5 + 0.45, yFloor + ENT_H + 0.12, ENT_Z + canopyD - 0.35], [ENT_W * 0.5 + 0.45, yFloor + ENT_H + 1.45, ENT_Z + 0.1]],
    0.045,
    6,
    colIron
  );

  // Warm amber marquee soffit cove lighting & vestibule ceiling pendant
  pEntWarm.get(80).addBox(0, yFloor + ENT_H - 0.05, ENT_Z + canopyD * 0.5, ENT_W + 0.4, 0.06, 0.26, colWarmOled, { aoStrength: 0.05 });
  pEntWarm.get(80).addBox(0, yFloor + ENT_H - 0.28, zVestMid, 1.4, 0.08, 0.45, colWarmOled, { aoStrength: 0.05 });

  childNodeIndices.push(
    scene.addNode({ name: "entrance_main", mesh: grpEntrance.index })
  );

  // ---------------------------------------------------------------------------
  // 7. South_Facade_Block_Stepped (faces -Z across Av. Agustin Yanez)
  // ---------------------------------------------------------------------------
  const grpSouth = scene.createMeshGroup("South_Facade_Block_Stepped");
  const pSWall = createPrimPool(grpSouth, matFacade, "south_wall");
  const pSTrim = createPrimPool(grpSouth, matTerracotta, "south_trim");
  const pSGlass = createPrimPool(grpSouth, matGlass, "south_glass");
  const pSIron = createPrimPool(grpSouth, matIron, "south_iron");
  const pSWarm = createPrimPool(grpSouth, matWarmOled, "south_warm");

  const southBays = [
    { x0: -32, x1: -16, height: 10.4, stepOut: 0.0, color: "#D9C3A3", balconies: true, hasGarage: true, pitchedAccent: true },
    { x0: -16, x1: 0, height: 14.2, stepOut: 0.5, color: "#C48A5A", balconies: true, hasArcade: true, pitchedAccent: false },
    { x0: 0, x1: 16, height: 15.4, stepOut: 0.0, color: "#E3D4BE", balconies: true, hasArcade: true, pitchedAccent: true },
    { x0: 16, x1: 32, height: 11.2, stepOut: 0.4, color: "#B8734A", balconies: true, hasGarage: true, pitchedAccent: false },
  ];

  buildFacadeBlock({
    poolWall: pSWall,
    poolTrim: pSTrim,
    poolGlass: pSGlass,
    poolIron: pSIron,
    poolWarm: pSWarm,
    poolAzTerra: pAzTerra,
    poolAzCream: pAzCream,
    poolAzMetal: pAzMetal,
    poolAzGlass: pAzGlass,
    poolAzDark: pAzDark,
    zFront: 16.0,
    zBack: 44.0,
    zDir: -1,
    hasMainEntrance: false,
    entranceWidth: 0,
    entranceHeight: 0,
    bays: southBays,
    seedBase: 2089,
  });

  childNodeIndices.push(
    scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grpSouth.index })
  );

  // Add the shared Azotea group node after both blocks populated it
  childNodeIndices.push(
    scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grpAzotea.index })
  );

  // ---------------------------------------------------------------------------
  // 8. Streetlamps_Bollards_Signage
  // ---------------------------------------------------------------------------
  const grpFurniture = scene.createMeshGroup("Streetlamps_Bollards_Signage");
  const pFMetal = createPrimPool(grpFurniture, matIron, "furn_metal");
  const pFWarm = createPrimPool(grpFurniture, matWarmOled, "furn_warm");
  const pFSign = createPrimPool(grpFurniture, matTerracotta, "furn_sign");
  const pFBench = createPrimPool(grpFurniture, matFacade, "furn_bench");

  const addStreetlamp = (x, z, armDirZ) => {
    const mbM = pFMetal.get(220);
    const mbO = pFWarm.get(60);
    // Cast base plinth & tapered fluted shaft
    mbM.addCylinder(x, 0.16, z, 0.24, 0.16, 0.65, 10, colIron);
    mbM.addCylinder(x, 0.81, z, 0.13, 0.085, 5.2, 10, colIron);
    mbM.addCylinder(x, 5.95, z, 0.12, 0.07, 0.22, 10, colBronze);
    // Curved luminaire bracket arm
    mbM.addTube(
      [
        [x, 5.85, z],
        [x, 6.28, z + armDirZ * 0.65],
        [x, 6.22, z + armDirZ * 1.45],
      ],
      0.048,
      7,
      colIron
    );
    // Head housing + warm amber OLED diffuser
    mbM.addBox(x, 6.24, z + armDirZ * 1.52, 0.42, 0.12, 0.72, colIron);
    mbO.addBox(x, 6.16, z + armDirZ * 1.52, 0.34, 0.05, 0.58, colWarmOled, { aoStrength: 0.05 });
  };

  for (const lx of [-29, -15, 5.5, 29]) {
    addStreetlamp(lx, -10.6, 1);
    addStreetlamp(lx, 10.6, -1);
  }
  // Dual-arm boulevard lamps on central raised camellon
  for (const lx of [-15.2, 0.0, 15.2]) {
    addStreetlamp(lx, 0.0, 1);
    addStreetlamp(lx, 0.0, -1);
  }

  // Sidewalk bollards along curbs & framing entrance_main
  const addBollard = (x, z) => {
    const mbM = pFMetal.get(80);
    mbM.addCylinder(x, 0.16, z, 0.095, 0.085, 0.86, 8, colIron);
    mbM.addCylinder(x, 1.02, z, 0.085, 0.05, 0.08, 8, colBronze);
    pFWarm.get(32).addCylinder(x, 0.90, z, 0.092, 0.092, 0.05, 8, colWarmOled, { aoStrength: 0.05 });
  };
  for (const bx of [-28, -23.5, -17.5, -8.5, -3.2, 3.2, 8.5, 17.5, 23.5, 28]) {
    addBollard(bx, -10.55);
    addBollard(bx, 10.55);
  }

  // Slatted wood & cast-iron corridor benches
  for (const [bx, bz] of [[-8.0, -13.5], [8.0, -13.5], [-7.5, 13.5], [7.5, 13.5]]) {
    pFMetal.get(80).addBox(bx - 0.72, 0.42, bz, 0.08, 0.52, 0.52, colIron);
    pFMetal.get(80).addBox(bx + 0.72, 0.42, bz, 0.08, 0.52, 0.52, colIron);
    for (let s = 0; s < 3; s++) {
      pFBench.get(32).addBox(bx, 0.48, bz - 0.16 + s * 0.16, 1.72, 0.06, 0.12, hexToLinear("#8C5835"));
    }
    pFBench.get(32).addBox(bx, 0.80, bz + (bz < 0 ? -0.22 : 0.22), 1.72, 0.28, 0.06, hexToLinear("#8C5835"));
  }

  // Corner street-name signage standards ("Av. Agustin Yanez")
  for (const [sx, sz] of [[-31.2, -10.7], [31.2, 10.7]]) {
    const mbM = pFMetal.get(60);
    mbM.addCylinder(sx, 0.16, sz, 0.06, 0.055, 3.1, 8, colIron);
    pFSign.get(40).addBox(sx, 3.10, sz, 1.15, 0.28, 0.08, hexToLinear("#7E3F2B"));
    pFSign.get(40).addBox(sx, 2.76, sz, 0.08, 0.28, 1.05, hexToLinear("#7E3F2B"));
  }

  childNodeIndices.push(
    scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grpFurniture.index })
  );

  // ---------------------------------------------------------------------------
  // Root Node (no mesh, all required parts + entrance_main as children)
  // ---------------------------------------------------------------------------
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const parts = [rootName, ...childNodeIndices.map((idx) => scene.nodes[idx].name)];
  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;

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
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: ENT_Z,
        widthM: ENT_W,
        heightM: ENT_H,
        hollowDepthM: vestDepth,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `[OK] Built ${entry.id}: ${stats.triangles} tris, ${stats.kb} KB, ${stats.nodes} nodes, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`
  );
}

buildC108();
