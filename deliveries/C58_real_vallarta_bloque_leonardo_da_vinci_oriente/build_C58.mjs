#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C58
 * Real Vallarta Bloque Leonardo da Vinci Oriente (Zapopan, Guadalajara)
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
const SHARD_ID = "C58";
const BUILDER_NAME = "build_C58.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Leonardo da Vinci";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? raw.items ?? raw.queue ?? []);
  const entry = list.find((s) => s && s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

/**
 * Pool primitives so every primitive keeps <= 46,000 vertices and emits Uint16 indices.
 */
function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
  return {
    get(neededVerts = 1024) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
      }
      return current;
    },
  };
}

/**
 * Deterministic PRNG (mulberry32) for reproducible flora and micro-variation.
 */
function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Add a beveled curb slab / sidewalk island anchored at Y = 0.000 up to Y = height (0.16m).
 */
function addBeveledSidewalkIsland(pool, cx, cz, w, d, h, bevel, topCol, curbCol) {
  const mb = pool.get(160);
  // Lower vertical curb skirt from Y=0.000 to Y=h-bevel
  const skirtH = h - bevel;
  mb.addBox(cx, skirtH * 0.5, cz, w, skirtH, d, curbCol, { groundY: 0.0, uvScale: 0.35 });

  // Upper beveled concrete deck from Y=h-bevel to Y=h
  const x0 = cx - w * 0.5;
  const x1 = cx + w * 0.5;
  const z0 = cz - d * 0.5;
  const z1 = cz + d * 0.5;
  const ix0 = x0 + bevel;
  const ix1 = x1 - bevel;
  const iz0 = z0 + bevel;
  const iz1 = z1 - bevel;
  const yb = skirtH;
  const yt = h;

  const opts = { groundY: 0.0, uvScale: 0.45, aoStrength: 0.28 };
  // Top flat sidewalk surface
  mb.addFlatQuad([ix0, yt, iz1], [ix1, yt, iz1], [ix1, yt, iz0], [ix0, yt, iz0], topCol, opts);
  // Four chamfered curb bevel faces
  mb.addFlatQuad([x0, yb, z1], [x1, yb, z1], [ix1, yt, iz1], [ix0, yt, iz1], shadeColor(curbCol, 1.04), opts); // +Z
  mb.addFlatQuad([x1, yb, z0], [x0, yb, z0], [ix0, yt, iz0], [ix1, yt, iz0], shadeColor(curbCol, 0.96), opts); // -Z
  mb.addFlatQuad([x1, yb, z1], [x1, yb, z0], [ix1, yt, iz0], [ix1, yt, iz1], shadeColor(curbCol, 1.00), opts); // +X
  mb.addFlatQuad([x0, yb, z0], [x0, yb, z1], [ix0, yt, iz1], [ix0, yt, iz0], shadeColor(curbCol, 0.94), opts); // -X
}

/**
 * Add concrete expansion joint grid lines atop a sidewalk island.
 */
function addSidewalkScoring(pool, xMin, xMax, zMin, zMax, yTop, stepX, stepZ, grooveCol, cutoutFn = null) {
  const w = 0.04;
  const h = 0.008;
  for (let x = xMin + stepX; x < xMax - 0.5; x += stepX) {
    if (cutoutFn && cutoutFn(x, (zMin + zMax) * 0.5)) continue;
    pool.get(32).addBox(x, yTop + h * 0.5, (zMin + zMax) * 0.5, w, h, zMax - zMin - 0.2, grooveCol, { groundY: 0.0, aoStrength: 0.15 });
  }
  for (let z = zMin + stepZ; z < zMax - 0.5; z += stepZ) {
    pool.get(32).addBox((xMin + xMax) * 0.5, yTop + h * 0.5, z, xMax - xMin - 0.2, h, w, grooveCol, { groundY: 0.0, aoStrength: 0.15 });
  }
}

/**
 * Add a tactile yellow wheelchair curb ramp with sloped apron, side flares, and truncated domes.
 */
function addWheelchairRamp(poolRamp, poolYellow, cx, cz, dirX, dirZ, width, runLen, curbH) {
  // Ramp drops from curbH at inner edge to 0.014 at outer street edge
  const mbR = poolRamp.get(96);
  const mbY = poolYellow.get(400);
  const sideX = -dirZ;
  const sideZ = dirX;
  const hw = width * 0.5;
  const yLow = 0.014;
  const yHigh = curbH + 0.006;

  const pt = (along, across, y) => [
    cx + dirX * along + sideX * across,
    y,
    cz + dirZ * along + sideZ * across,
  ];

  // Center sloped apron (from along = -runLen/2 high to along = +runLen/2 low)
  const hL = pt(-runLen * 0.5, -hw, yHigh);
  const hR = pt(-runLen * 0.5, hw, yHigh);
  const lR = pt(runLen * 0.5, hw, yLow);
  const lL = pt(runLen * 0.5, -hw, yLow);
  const rampCol = hexToLinear("#C9BFA9");
  mbR.addFlatQuad(hL, lL, lR, hR, rampCol, { groundY: 0.0, aoStrength: 0.22 });

  // Flared side triangles (left & right wings)
  const flareW = 0.45;
  const flOut = pt(-runLen * 0.5, -hw - flareW, yHigh);
  const frOut = pt(-runLen * 0.5, hw + flareW, yHigh);
  mbR.addFlatQuad(flOut, lL, hL, hL, shadeColor(rampCol, 0.92), { groundY: 0.0, aoStrength: 0.22 });
  mbR.addFlatQuad(hR, lR, frOut, frOut, shadeColor(rampCol, 0.92), { groundY: 0.0, aoStrength: 0.22 });

  // Warm safety-yellow tactile warning mat near lower street lip
  const matCol = hexToLinear("#E6A817");
  const domeCol = hexToLinear("#F5B81D");
  const m0 = runLen * 0.08;
  const m1 = runLen * 0.44;
  const ym0 = yHigh + (yLow - yHigh) * ((m0 + runLen * 0.5) / runLen) + 0.007;
  const ym1 = yHigh + (yLow - yHigh) * ((m1 + runLen * 0.5) / runLen) + 0.007;
  mbY.addFlatQuad(
    pt(m0, -hw + 0.08, ym0),
    pt(m1, -hw + 0.08, ym1),
    pt(m1, hw - 0.08, ym1),
    pt(m0, hw - 0.08, ym0),
    matCol,
    { groundY: 0.0, aoStrength: 0.14 }
  );

  // Tactile truncated-dome grid (3 rows x 6 cols)
  const rows = 3;
  const cols = 6;
  for (let r = 0; r < rows; r++) {
    const t = (r + 0.5) / rows;
    const along = m0 + (m1 - m0) * t;
    const ySurf = yHigh + (yLow - yHigh) * ((along + runLen * 0.5) / runLen) + 0.007;
    for (let c = 0; c < cols; c++) {
      const across = (-hw + 0.16) + ((width - 0.32) * (c + 0.5)) / cols;
      const p = pt(along, across, ySurf);
      mbY.addCylinder(p[0], p[1], p[2], 0.028, 0.018, 0.014, 5, domeCol, {
        groundY: 0.0,
        aoStrength: 0.1,
        capBottom: false,
      });
    }
  }
}

/**
 * Add a recessed concrete driveway apron cutting from sidewalk curb down to asphalt level.
 */
function addDrivewayApron(poolApron, poolTrim, cx, cz, dirX, dirZ, width, depth, curbH) {
  const mb = poolApron.get(160);
  const mbT = poolTrim.get(120);
  const sideX = -dirZ;
  const sideZ = dirX;
  const hw = width * 0.5;
  const yLow = 0.016;
  const yHigh = curbH + 0.005;
  const apronCol = hexToLinear("#B7AFA0");
  const grooveCol = hexToLinear("#7A7368");

  const pt = (along, across, y) => [
    cx + dirX * along + sideX * across,
    y,
    cz + dirZ * along + sideZ * across,
  ];

  // Main sloped concrete apron
  mb.addFlatQuad(
    pt(-depth * 0.5, -hw, yHigh),
    pt(depth * 0.5, -hw, yLow),
    pt(depth * 0.5, hw, yLow),
    pt(-depth * 0.5, hw, yHigh),
    apronCol,
    { groundY: 0.0, aoStrength: 0.25 }
  );

  // Side curb return wedges
  const wedge = 0.55;
  mb.addFlatQuad(
    pt(-depth * 0.5, -hw - wedge, yHigh),
    pt(depth * 0.5, -hw, yLow),
    pt(-depth * 0.5, -hw, yHigh),
    pt(-depth * 0.5, -hw, yHigh),
    shadeColor(apronCol, 0.88),
    { groundY: 0.0, aoStrength: 0.25 }
  );
  mb.addFlatQuad(
    pt(-depth * 0.5, hw, yHigh),
    pt(depth * 0.5, hw, yLow),
    pt(-depth * 0.5, hw + wedge, yHigh),
    pt(-depth * 0.5, hw + wedge, yHigh),
    shadeColor(apronCol, 0.88),
    { groundY: 0.0, aoStrength: 0.25 }
  );

  // Traction grooves across the driveway apron
  const nGrooves = 6;
  for (let i = 1; i < nGrooves; i++) {
    const t = i / nGrooves;
    const along = -depth * 0.5 + depth * t;
    const y = yHigh + (yLow - yHigh) * t + 0.008;
    const p = pt(along, 0, y);
    const yaw = Math.abs(dirZ) > 0.5 ? 0 : Math.PI * 0.5;
    mbT.addBox(p[0], p[1], p[2], width - 0.3, 0.012, 0.045, grooveCol, { yaw, groundY: 0.0, aoStrength: 0.12 });
  }

  // Side yellow-amber safety curb markers flanking apron
  const markerCol = hexToLinear("#D9822B");
  for (const sgn of [-1, 1]) {
    const pm = pt(depth * 0.32, sgn * (hw + 0.16), curbH + 0.02);
    const yaw = Math.abs(dirZ) > 0.5 ? 0 : Math.PI * 0.5;
    mbT.addBox(pm[0], pm[1], pm[2], 0.28, 0.04, 0.65, markerCol, { yaw, groundY: 0.0, aoStrength: 0.15 });
  }
}

/**
 * Add a recessed architectural window bay on a facade facing `yaw` (+Z when yaw=0).
 */
function addRecessedWindow(poolFrame, poolGlass, poolTrim, cx, cy, cz, w, h, yaw, frameCol, sillCol, glassCol, opts = {}) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cos + lz * sin, cy + ly, cz - lx * sin + lz * cos];

  const mbG = poolGlass.get(32);
  const mbF = poolFrame.get(160);
  const mbT = poolTrim.get(120);

  // Recessed tinted glass pane slightly behind facade plane
  const pg = xf(0, 0, -0.14);
  mbG.addBox(pg[0], pg[1], pg[2], w - 0.14, h - 0.14, 0.05, glassCol, { yaw, groundY: 0.0, aoStrength: 0.2 });

  // Outer perimeter jambs / lintel / sill
  const frameD = 0.22;
  const frameT = 0.10;
  const pTop = xf(0, h * 0.5 - frameT * 0.5, -0.05);
  const pBot = xf(0, -h * 0.5 + frameT * 0.5, -0.05);
  const pL = xf(-w * 0.5 + frameT * 0.5, 0, -0.05);
  const pR = xf(w * 0.5 - frameT * 0.5, 0, -0.05);
  mbF.addBox(pTop[0], pTop[1], pTop[2], w, frameT, frameD, frameCol, { yaw, groundY: 0.0 });
  mbF.addBox(pBot[0], pBot[1], pBot[2], w, frameT, frameD, frameCol, { yaw, groundY: 0.0 });
  mbF.addBox(pL[0], pL[1], pL[2], frameT, h - frameT * 2, frameD, frameCol, { yaw, groundY: 0.0 });
  mbF.addBox(pR[0], pR[1], pR[2], frameT, h - frameT * 2, frameD, frameCol, { yaw, groundY: 0.0 });

  // Vertical & horizontal mullions
  const vCols = opts.vMulls ?? 1;
  for (let i = 1; i <= vCols; i++) {
    const lx = -w * 0.5 + (w * i) / (vCols + 1);
    const pm = xf(lx, 0, -0.10);
    mbF.addBox(pm[0], pm[1], pm[2], 0.05, h - frameT * 2, 0.06, frameCol, { yaw, groundY: 0.0 });
  }
  const pmH = xf(0, h * 0.12, -0.10);
  mbF.addBox(pmH[0], pmH[1], pmH[2], w - frameT * 2, 0.05, 0.06, frameCol, { yaw, groundY: 0.0 });

  // Projecting stone sill and header hood trim
  const pSill = xf(0, -h * 0.5 - 0.04, 0.06);
  const pHead = xf(0, h * 0.5 + 0.09, 0.05);
  mbT.addBox(pSill[0], pSill[1], pSill[2], w + 0.24, 0.09, 0.28, sillCol, { yaw, groundY: 0.0 });
  mbT.addBox(pHead[0], pHead[1], pHead[2], w + 0.20, 0.14, 0.24, shadeColor(sillCol, 1.03), { yaw, groundY: 0.0 });
}

/**
 * Add a cantilevered wrought-iron balcony with stone slab, brackets, handrail, and vertical balusters.
 */
function addBalcony(poolSlab, poolIron, poolFoliage, cx, cy, cz, w, d, yaw, slabCol, ironCol, addPlanter = false) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cos + lz * sin, cy + ly, cz - lx * sin + lz * cos];

  const mbS = poolSlab.get(160);
  const mbI = poolIron.get(520);

  // Balcony deck slab
  const ps = xf(0, 0, d * 0.5);
  mbS.addBox(ps[0], ps[1], ps[2], w, 0.16, d, slabCol, { yaw, groundY: 0.0 });

  // Sculpted corbel brackets underneath
  const nBrk = Math.max(2, Math.round(w / 1.5));
  for (let i = 0; i < nBrk; i++) {
    const lx = -w * 0.38 + (w * 0.76 * i) / Math.max(1, nBrk - 1);
    const pb1 = xf(lx, -0.15, d * 0.42);
    const pb2 = xf(lx, -0.28, d * 0.20);
    mbS.addBox(pb1[0], pb1[1], pb1[2], 0.16, 0.14, d * 0.78, shadeColor(slabCol, 0.90), { yaw, groundY: 0.0 });
    mbS.addBox(pb2[0], pb2[1], pb2[2], 0.14, 0.14, d * 0.42, shadeColor(slabCol, 0.85), { yaw, groundY: 0.0 });
  }

  // Wrought-iron top handrail & bottom rail
  const railH = 1.02;
  const frontTop = xf(0, railH, d - 0.05);
  const frontBot = xf(0, 0.18, d - 0.05);
  mbI.addBox(frontTop[0], frontTop[1], frontTop[2], w, 0.055, 0.055, ironCol, { yaw, groundY: 0.0 });
  mbI.addBox(frontBot[0], frontBot[1], frontBot[2], w, 0.04, 0.04, ironCol, { yaw, groundY: 0.0 });

  // Side rails
  for (const sgn of [-1, 1]) {
    const srTop = xf(sgn * (w * 0.5 - 0.03), railH, d * 0.5);
    const srBot = xf(sgn * (w * 0.5 - 0.03), 0.18, d * 0.5);
    mbI.addBox(srTop[0], srTop[1], srTop[2], 0.05, 0.05, d, ironCol, { yaw, groundY: 0.0 });
    mbI.addBox(srBot[0], srBot[1], srBot[2], 0.04, 0.04, d, ironCol, { yaw, groundY: 0.0 });
  }

  // Vertical front balusters
  const nBal = Math.max(4, Math.round(w / 0.38));
  for (let i = 0; i <= nBal; i++) {
    const lx = -w * 0.5 + 0.04 + ((w - 0.08) * i) / nBal;
    const pb = xf(lx, railH * 0.5 + 0.04, d - 0.05);
    mbI.addBox(pb[0], pb[1], pb[2], 0.032, railH - 0.18, 0.032, ironCol, { yaw, groundY: 0.0 });
  }

  // Optional warm terracotta planter box with jade foliage
  if (addPlanter && poolFoliage) {
    const mbF = poolFoliage.get(180);
    const pp = xf(0, 0.22, d - 0.26);
    mbS.addBox(pp[0], pp[1], pp[2], Math.min(w * 0.55, 1.4), 0.28, 0.28, hexToLinear("#B86B43"), { yaw, groundY: 0.0 });
    const nShrub = 3;
    for (let s = 0; s < nShrub; s++) {
      const lx = -0.35 + s * 0.35;
      const pf = xf(lx, 0.42, d - 0.26);
      mbF.addSphere(pf[0], pf[1], pf[2], 0.22, 0.18, 0.18, 4, 6, shadeColor(hexToLinear("#2D6A4F"), 0.92 + s * 0.08), { groundY: 0.0 });
    }
  }
}

/**
 * Add a rooftop mechanical detail suite (parapet coping, skylight, solar heater, tinaco, HVAC enclosure).
 */
function addAzoteaDetails(poolMasonry, poolTerra, poolMetal, poolGlass, cx, yRoof, cz, wX, dZ, seed, palette) {
  const rng = makeRng(seed);
  const mbM = poolMasonry.get(320);
  const mbT = poolTerra.get(320);
  const mbI = poolMetal.get(520);
  const mbG = poolGlass.get(160);

  // Elastomeric warm-white waterproof membrane slab resting atop roof
  mbM.addBox(cx, yRoof + 0.06, cz, wX - 0.6, 0.12, dZ - 0.6, palette.white, { groundY: 0.0, uvScale: 0.25 });

  // Perimeter parapet wall with terracotta coping cap
  const pH = 1.05;
  const pT = 0.36;
  const hx = wX * 0.5;
  const hz = dZ * 0.5;
  const parCol = shadeColor(palette.stucco, 0.96);
  const copCol = palette.terracotta;
  // +Z, -Z parapets
  for (const sgn of [-1, 1]) {
    mbM.addBox(cx, yRoof + pH * 0.5, cz + sgn * (hz - pT * 0.5), wX, pH, pT, parCol, { groundY: 0.0 });
    mbT.addBox(cx, yRoof + pH + 0.07, cz + sgn * (hz - pT * 0.5), wX + 0.16, 0.14, pT + 0.16, copCol, { groundY: 0.0 });
  }
  // +X, -X parapets
  for (const sgn of [-1, 1]) {
    mbM.addBox(cx + sgn * (hx - pT * 0.5), yRoof + pH * 0.5, cz, pT, pH, dZ - pT * 2, parCol, { groundY: 0.0 });
    mbT.addBox(cx + sgn * (hx - pT * 0.5), yRoof + pH + 0.07, cz, pT + 0.16, 0.14, dZ + 0.16, copCol, { groundY: 0.0 });
  }

  // Terracotta pitched barrel-tile accent shed along rear/edge
  if (wX >= 10 && dZ >= 12) {
    mbT.addPitchedTileRoof(cx - wX * 0.18, yRoof + 0.12, cz + dZ * 0.22, wX * 0.42, 1.35, dZ * 0.32, palette.terracotta, {
      overhang: 0.35,
      tilePitch: 0.55,
      maxCourses: 12,
      ridgeAlong: "x",
      groundY: 0.0,
    });
  }

  // Raised bronze-framed skylight with warm amber glazing
  const skX = cx + wX * 0.18;
  const skZ = cz + dZ * 0.05;
  const skW = clamp(wX * 0.26, 2.4, 4.6);
  const skD = clamp(dZ * 0.22, 2.6, 5.2);
  mbM.addBox(skX, yRoof + 0.36, skZ, skW + 0.4, 0.48, skD + 0.4, palette.stone, { groundY: 0.0 });
  mbI.addBox(skX, yRoof + 0.64, skZ, skW + 0.2, 0.10, skD + 0.2, palette.charcoal, { groundY: 0.0 });
  mbG.addBox(skX, yRoof + 0.72, skZ, skW - 0.1, 0.08, skD - 0.1, palette.glassAmber, { groundY: 0.0 });
  // Skylight mullions
  for (let i = 1; i < 4; i++) {
    const mx = skX - skW * 0.5 + (skW * i) / 4;
    mbI.addBox(mx, yRoof + 0.75, skZ, 0.07, 0.10, skD, palette.charcoal, { groundY: 0.0 });
  }

  // Solar water heater arrays (warm charcoal/bronze collector plates + insulated tank — ZERO blue!)
  const nSolar = Math.max(1, Math.min(3, Math.floor(wX / 6.5)));
  for (let s = 0; s < nSolar; s++) {
    const sx = cx - wX * 0.24 + s * 2.4;
    const sz = cz - dZ * 0.24;
    // Frame legs
    mbI.addBox(sx - 0.55, yRoof + 0.46, sz - 0.45, 0.07, 0.72, 0.07, palette.charcoal, { groundY: 0.0 });
    mbI.addBox(sx + 0.55, yRoof + 0.46, sz - 0.45, 0.07, 0.72, 0.07, palette.charcoal, { groundY: 0.0 });
    mbI.addBox(sx - 0.55, yRoof + 0.26, sz + 0.45, 0.07, 0.30, 0.07, palette.charcoal, { groundY: 0.0 });
    mbI.addBox(sx + 0.55, yRoof + 0.26, sz + 0.45, 0.07, 0.30, 0.07, palette.charcoal, { groundY: 0.0 });
    // Angled dark-bronze solar collector plate
    const pFL = [sx - 0.65, yRoof + 0.36, sz + 0.58];
    const pFR = [sx + 0.65, yRoof + 0.36, sz + 0.58];
    const pBR = [sx + 0.65, yRoof + 0.86, sz - 0.48];
    const pBL = [sx - 0.65, yRoof + 0.86, sz - 0.48];
    mbI.addFlatQuad(pFL, pFR, pBR, pBL, hexToLinear("#3B342E"), { groundY: 0.0, aoStrength: 0.2 });
    // Compact warm-beige insulated solar manifold tank along upper collector edge
    mbM.addBox(sx, yRoof + 1.00, sz - 0.52, 1.36, 0.34, 0.34, shadeColor(palette.stone, 1.04), {
      groundY: 0.0,
    });
  }

  // Rooftop tinaco (cylindrical beige/charcoal water tank) on raised masonry plinth
  const tx = cx + wX * 0.28 + (rng() - 0.5) * 1.2;
  const tz = cz - dZ * 0.26;
  mbM.addBox(tx, yRoof + 0.45, tz, 1.45, 0.78, 1.45, shadeColor(palette.stucco, 0.88), { groundY: 0.0 });
  mbI.addCylinder(tx, yRoof + 0.84, tz, 0.56, 0.54, 1.22, 10, hexToLinear("#4A443E"), { groundY: 0.0, rings: 2 });
  mbI.addCylinder(tx, yRoof + 2.06, tz, 0.42, 0.36, 0.16, 8, hexToLinear("#5C5249"), { groundY: 0.0 });

  // Screened louvered HVAC mechanical unit
  const hxPos = cx - wX * 0.04;
  const hzPos = cz - dZ * 0.22;
  mbM.addBox(hxPos, yRoof + 0.24, hzPos, 3.4, 0.32, 2.2, palette.stone, { groundY: 0.0 });
  mbI.addBox(hxPos, yRoof + 0.95, hzPos, 2.8, 1.15, 1.7, hexToLinear("#56514C"), { groundY: 0.0 });
  // Louver screen slats around HVAC
  for (let l = 0; l < 5; l++) {
    const ly = yRoof + 0.55 + l * 0.24;
    mbI.addBox(hxPos, ly, hzPos + 1.10, 3.4, 0.06, 0.08, palette.bronze, { groundY: 0.0 });
    mbI.addBox(hxPos, ly, hzPos - 1.10, 3.4, 0.06, 0.08, palette.bronze, { groundY: 0.0 });
  }
  // Dual condenser fan cowls on top of HVAC
  for (const fxOff of [-0.68, 0.68]) {
    mbI.addRing(hxPos + fxOff, yRoof + 1.52, hzPos, 0.32, 0.44, 0.14, 10, palette.charcoal, { groundY: 0.0 });
  }
}

/**
 * Add a Guadalajara streetlamp standard (tapered charcoal/bronze pole, curved arm, warm amber OLED globe).
 */
function addStreetlamp(poolMetal, poolEmissive, x, yBase, z, yaw = 0.0, height = 5.4, metalCol, oledCol) {
  const mbM = poolMetal.get(220);
  const mbE = poolEmissive.get(80);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const xf = (lx, ly, lz) => [x + lx * cos + lz * sin, yBase + ly, z - lx * sin + lz * cos];

  // Stepped octagonal base plinth
  mbM.addCylinder(x, yBase, z, 0.22, 0.18, 0.55, 8, metalCol, { groundY: 0.0 });
  mbM.addCylinder(x, yBase + 0.55, z, 0.16, 0.11, 0.45, 8, shadeColor(metalCol, 1.08), { groundY: 0.0 });
  // Tapered vertical shaft
  mbM.addCylinder(x, yBase + 1.0, z, 0.09, 0.06, height - 1.0, 10, metalCol, { groundY: 0.0, rings: 2 });

  // Curved gooseneck bracket arm reaching toward roadway (+Z in local frame)
  const armPts = [
    xf(0, height - 0.15, 0),
    xf(0, height + 0.35, 0.28),
    xf(0, height + 0.48, 0.72),
    xf(0, height + 0.26, 1.08),
  ];
  mbM.addTube(armPts, 0.038, 6, metalCol, { groundY: 0.0 });

  // Luminaire hood & warm amber OLED diffuser
  const lampPos = xf(0, height + 0.16, 1.12);
  mbM.addCylinder(lampPos[0], lampPos[1], lampPos[2], 0.24, 0.12, 0.14, 10, metalCol, { groundY: 0.0 });
  mbE.addSphere(lampPos[0], lampPos[1] - 0.04, lampPos[2], 0.18, 0.11, 0.18, 6, 8, oledCol, { groundY: 0.0, aoStrength: 0.05 });
}

/**
 * Add a warm steel bollard with amber OLED accent ring.
 */
function addBollard(poolMetal, poolEmissive, x, yBase, z, metalCol, accentCol) {
  const mbM = poolMetal.get(96);
  const mbE = poolEmissive.get(64);
  mbM.addCylinder(x, yBase, z, 0.11, 0.095, 0.78, 8, metalCol, { groundY: 0.0 });
  mbE.addCylinder(x, yBase + 0.68, z, 0.098, 0.098, 0.09, 8, accentCol, { groundY: 0.0, aoStrength: 0.05 });
  mbM.addSphere(x, yBase + 0.80, z, 0.098, 0.06, 0.098, 5, 8, shadeColor(metalCol, 1.12), { groundY: 0.0 });
}

/**
 * Add a wood-slat sidewalk bench with cast-iron legs and armrests.
 */
function addBench(poolWood, poolMetal, x, yBase, z, yaw, woodCol, ironCol) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const xf = (lx, ly, lz) => [x + lx * cos + lz * sin, yBase + ly, z - lx * sin + lz * cos];
  const mbW = poolWood.get(160);
  const mbI = poolMetal.get(120);

  // Legs
  for (const lx of [-0.72, 0.72]) {
    const pF = xf(lx, 0.22, 0.20);
    const pB = xf(lx, 0.44, -0.22);
    const pArm = xf(lx, 0.62, 0.0);
    mbI.addBox(pF[0], pF[1], pF[2], 0.07, 0.44, 0.07, ironCol, { yaw, groundY: 0.0 });
    mbI.addBox(pB[0], pB[1], pB[2], 0.07, 0.88, 0.07, ironCol, { yaw, groundY: 0.0 });
    mbI.addBox(pArm[0], pArm[1], pArm[2], 0.07, 0.06, 0.50, ironCol, { yaw, groundY: 0.0 });
  }
  // Seat slats
  for (let i = 0; i < 4; i++) {
    const lz = -0.14 + i * 0.11;
    const ps = xf(0, 0.45, lz);
    mbW.addBox(ps[0], ps[1], ps[2], 1.72, 0.045, 0.085, woodCol, { yaw, groundY: 0.0 });
  }
  // Backrest slats
  for (let i = 0; i < 3; i++) {
    const ly = 0.60 + i * 0.12;
    const pb = xf(0, ly, -0.22);
    mbW.addBox(pb[0], pb[1], pb[2], 1.72, 0.085, 0.04, woodCol, { yaw, groundY: 0.0 });
  }
}

/**
 * Add a Real Vallarta street-name blade sign post.
 */
function addStreetSign(poolMetal, poolTrim, x, yBase, z, metalCol, bladeCol, accentCol) {
  const mbM = poolMetal.get(120);
  const mbT = poolTrim.get(64);
  mbM.addCylinder(x, yBase, z, 0.055, 0.048, 3.05, 8, metalCol, { groundY: 0.0 });
  mbT.addBox(x + 0.36, yBase + 2.86, z, 0.86, 0.22, 0.05, bladeCol, { groundY: 0.0 });
  mbT.addBox(x, yBase + 2.60, z + 0.32, 0.05, 0.20, 0.72, accentCol, { groundY: 0.0 });
  mbM.addSphere(x, yBase + 3.08, z, 0.075, 0.075, 0.075, 5, 8, metalCol, { groundY: 0.0 });
}

function buildC58() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C58_Real_Vallarta_Leonardo_Da_Vinci_Oriente");

  // Warm Zero-Blue Guadalajara PBR Materials
  const matAsphaltConcrete = scene.addMaterial("Asfalto_Y_Banquetas_RV", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matCanteraStucco = scene.addMaterial("Cantera_Y_Estuco_RV", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matTerracottaBrick = scene.addMaterial("Terracota_Y_Teja_RV", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.70,
    doubleSided: true,
  });
  const matBronzeIron = scene.addMaterial("Herreria_Y_Bronce_RV", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_RV", {
    baseColorFactor: [0.42, 0.33, 0.24, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera_RV", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWoodParota = scene.addMaterial("Madera_Parota_RV", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar_RV", {
    baseColorFactor: [1.0, 0.86, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json (#E8DEC8, #D6C5AA, #B86B43, #F2EFE9, #4A4845, #2D6A4F, #FF6B00)
  const palette = {
    stucco: hexToLinear("#E8DEC8"),
    stone: hexToLinear("#D6C5AA"),
    terracotta: hexToLinear("#B86B43"),
    white: hexToLinear("#F2EFE9"),
    charcoal: hexToLinear("#4A4845"),
    jade: hexToLinear("#2D6A4F"),
    accentOrange: hexToLinear("#FF6B00"),
    accentAmber: hexToLinear("#FFB74D"),
    bronze: hexToLinear("#8F653E"),
    wood: hexToLinear("#7A4E2F"),
    bark: hexToLinear("#4A3423"),
    soil: hexToLinear("#3B2D22"),
    asphalt: hexToLinear("#332F2C"),
    concrete: hexToLinear("#C7BEB0"),
    curb: hexToLinear("#B0A696"),
    groove: hexToLinear("#8E8577"),
    glassAmber: hexToLinear("#6B543E"),
    primavera: hexToLinear("#F0B429"),
    // Warm orchid-plum (strictly zero cool-blue/cyan) representing blooming jacaranda
    jacaranda: hexToLinear("#9D5A82"),
    oliveGreen: hexToLinear("#3F7A52"),
  };

  // Spatial layout (68m X [-34..+34], 92m Z [-46..+46], minY = 0.000m):
  //   Road asphalt base covers entire parcel at Y = 0.000..0.014m
  //   South island banqueta: X [-29..+29] (58m), Z [+4.0..+38.5] (34.5m), top Y = 0.160m
  //     -> South building footprint: X [-25..+25] (50m), Z [+8.0..+34.0] (26m)
  //     -> +Z street front facade sits EXACTLY at Z = +34.0m facing Calle Leonardo da Vinci!
  //     -> entrance_main: X [-2.1..+2.1] (4.2m wide), Y [0.16..4.16] (4.0m high), hollow vestibule Z [+34.0..+27.8] (6.2m deep)
  //   North island banqueta: X [-29..+29] (58m), Z [-38.5..-4.0] (34.5m), top Y = 0.160m
  //     -> North building footprint: X [-25..+25] (50m), Z [-34.0..-8.0] (26m)
  const CURB_H = 0.16;
  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (includes base asphalt road plane at Y=0.000)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphaltConcrete, "rv_asphalt_road");
    const poolCurb = createPrimPool(grp, matCanteraStucco, "rv_banquetas_curbs");
    const poolMark = createPrimPool(grp, matCanteraStucco, "rv_crosswalks_stripes");

    // Full parcel asphalt base strictly grounded at Y = 0.0000
    poolRoad.get(64).addBox(0, 0.007, 0, 68.0, 0.014, 92.0, palette.asphalt, { groundY: 0.0, uvScale: 0.2 });

    // South and North raised 0.16m concrete sidewalks (banquetas) with beveled curbs
    addBeveledSidewalkIsland(poolCurb, 0, 21.25, 58.0, 34.5, CURB_H, 0.055, palette.concrete, palette.curb);
    addBeveledSidewalkIsland(poolCurb, 0, -21.25, 58.0, 34.5, CURB_H, 0.055, palette.concrete, palette.curb);

    // Sidewalk expansion-joint scoring lines
    addSidewalkScoring(poolCurb, -28.6, 28.6, 4.4, 38.1, CURB_H, 4.0, 4.0, palette.groove);
    addSidewalkScoring(poolCurb, -28.6, 28.6, -38.1, -4.4, CURB_H, 4.0, 4.0, palette.groove);

    // Road lane dashes along Calle Leonardo da Vinci (+Z), rear street (-Z), and center cross-street (Z=0)
    const dashCol = shadeColor(palette.white, 0.90);
    for (let x = -28; x <= 28; x += 6.0) {
      poolMark.get(32).addBox(x, 0.018, 42.25, 2.8, 0.008, 0.16, dashCol, { groundY: 0.0, aoStrength: 0.08 });
      poolMark.get(32).addBox(x, 0.018, -42.25, 2.8, 0.008, 0.16, dashCol, { groundY: 0.0, aoStrength: 0.08 });
      poolMark.get(32).addBox(x, 0.018, 0.0, 2.6, 0.008, 0.14, shadeColor(palette.accentAmber, 0.92), { groundY: 0.0, aoStrength: 0.08 });
    }
    // Pedestrian zebra crosswalk bars aligned with entrance_main on +Z and across central street
    for (let zOff = -1.6; zOff <= 1.6; zOff += 0.8) {
      poolMark.get(32).addBox(zOff * 1.4, 0.019, 41.2, 0.45, 0.008, 4.2, dashCol, { groundY: 0.0, aoStrength: 0.08 });
      poolMark.get(32).addBox(zOff * 1.4, 0.019, 0.0, 0.45, 0.008, 5.2, dashCol, { groundY: 0.0, aoStrength: 0.08 });
    }

    // Cast-iron drainage grates along gutter edge
    const poolGrate = createPrimPool(grp, matBronzeIron, "rv_storm_grates");
    for (const gx of [-18, -6, 6, 18]) {
      for (const gz of [38.9, -38.9, 3.6, -3.6]) {
        poolGrate.get(32).addBox(gx, 0.02, gz, 0.95, 0.02, 0.48, palette.charcoal, { groundY: 0.0 });
      }
    }

    const idx = scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index });
    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", idx);
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 corner curb ramps with truncated domes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matCanteraStucco, "rv_wheelchair_ramps");
    const poolYellow = createPrimPool(grp, matTerracottaBrick, "rv_tactile_domes");

    // Four corners on South island + four corners on North island
    const corners = [
      // South island (+Z and center facing)
      [-26.2, 37.85, 0, 1],
      [26.2, 37.85, 0, 1],
      [-26.2, 4.65, 0, -1],
      [26.2, 4.65, 0, -1],
      // North island (-Z and center facing)
      [-26.2, -37.85, 0, -1],
      [26.2, -37.85, 0, -1],
      [-26.2, -4.65, 0, 1],
      [26.2, -4.65, 0, 1],
      // Side street corner returns
      [-28.35, 35.4, -1, 0],
      [28.35, 35.4, 1, 0],
      [-28.35, -35.4, -1, 0],
      [28.35, -35.4, 1, 0],
    ];
    for (const [cx, cz, dx, dz] of corners) {
      addWheelchairRamp(poolRamp, poolYellow, cx, cz, dx, dz, 2.2, 1.35, CURB_H);
    }

    const idx = scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index });
    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", idx);
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (4 vehicular curb cuts clear of entrance_main)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matAsphaltConcrete, "rv_driveway_aprons");
    const poolTrim = createPrimPool(grp, matTerracottaBrick, "rv_apron_trim");

    // Placed on left/right flanks of South and North blocks, well clear of entrance_main (X=0)
    addDrivewayApron(poolApron, poolTrim, -19.5, 37.0, 0, 1, 4.6, 3.0, CURB_H);
    addDrivewayApron(poolApron, poolTrim, 19.5, 37.0, 0, 1, 4.6, 3.0, CURB_H);
    addDrivewayApron(poolApron, poolTrim, -19.5, -37.0, 0, -1, 4.6, 3.0, CURB_H);
    addDrivewayApron(poolApron, poolTrim, 19.5, -37.0, 0, -1, 4.6, 3.0, CURB_H);

    const idx = scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index });
    nodeMap.set("Recessed_Driveway_Aprons", idx);
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (strictly inside raised banquetas!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matCanteraStucco, "rv_tree_pits");
    const poolTree = createPrimPool(grp, matBotanical, "rv_jacaranda_primavera_trees");

    // All tree pits sit squarely inside the 0.16m raised sidewalks (NEVER on asphalt!)
    const treeSpecs = [
      // South island +Z streetfront (flanking entrance_main & clear of driveways at +/-19.5)
      { x: -11.5, z: 36.4, type: "jacaranda", h: 7.4, seed: 5801 },
      { x: 11.5, z: 36.4, type: "primavera", h: 7.0, seed: 5802 },
      // South island central street edge
      { x: -16.0, z: 6.0, type: "primavera", h: 6.8, seed: 5803 },
      { x: 0.0, z: 6.0, type: "jacaranda", h: 7.8, seed: 5804 },
      { x: 16.0, z: 6.0, type: "primavera", h: 6.9, seed: 5805 },
      // South island east/west flanks
      { x: -27.0, z: 21.2, type: "jade", h: 6.4, seed: 5806 },
      { x: 27.0, z: 21.2, type: "jade", h: 6.6, seed: 5807 },
      // North island -Z streetfront
      { x: -11.5, z: -36.4, type: "primavera", h: 7.2, seed: 5808 },
      { x: 11.5, z: -36.4, type: "jacaranda", h: 7.6, seed: 5809 },
      // North island central street edge
      { x: -16.0, z: -6.0, type: "jacaranda", h: 7.3, seed: 5810 },
      { x: 0.0, z: -6.0, type: "primavera", h: 7.5, seed: 5811 },
      { x: 16.0, z: -6.0, type: "jacaranda", h: 7.1, seed: 5812 },
      // North island east/west flanks
      { x: -27.0, z: -21.2, type: "jade", h: 6.5, seed: 5813 },
      { x: 27.0, z: -21.2, type: "jade", h: 6.7, seed: 5814 },
    ];

    for (const t of treeSpecs) {
      // Sculpted cantera tree-pit curb rim resting on Y=0.16m sidewalk
      const mbP = poolPit.get(160);
      mbP.addBox(t.x, CURB_H + 0.04, t.z, 2.2, 0.08, 2.2, palette.soil, { groundY: 0.0 });
      for (const sgn of [-1, 1]) {
        mbP.addBox(t.x, CURB_H + 0.09, t.z + sgn * 1.12, 2.42, 0.18, 0.18, palette.stone, { groundY: 0.0 });
        mbP.addBox(t.x + sgn * 1.12, CURB_H + 0.09, t.z, 0.18, 0.18, 2.06, palette.stone, { groundY: 0.0 });
      }

      const canopyCol =
        t.type === "jacaranda"
          ? palette.jacaranda
          : t.type === "primavera"
            ? palette.primavera
            : palette.oliveGreen;

      poolTree.get(2200).addTreeCluster(t.x, CURB_H + 0.06, t.z, 1, 0.0, t.h, palette.bark, canopyCol, {
        seed: t.seed,
        trunkSegs: 6,
        canopyLatSegs: 5,
        canopyLonSegs: 7,
        groundY: 0.0,
      });
    }

    const idx = scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index });
    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", idx);
  }

  // Helper to construct a stepped 2-to-5-story urban facade block
  const southBlockDefs = [
    { x0: -25.0, x1: -14.0, floors: 3, wallCol: palette.stucco, accentCol: palette.terracotta },
    { x0: -14.0, x1: -5.5, floors: 4, wallCol: palette.white, accentCol: palette.stone },
    { x0: -5.5, x1: 5.5, floors: 5, wallCol: palette.stone, accentCol: palette.terracotta, hasPortal: true },
    { x0: 5.5, x1: 14.0, floors: 3, wallCol: palette.stucco, accentCol: palette.stone },
    { x0: 14.0, x1: 25.0, floors: 2, wallCol: palette.white, accentCol: palette.terracotta },
  ];

  const northBlockDefs = [
    { x0: -25.0, x1: -14.0, floors: 4, wallCol: palette.white, accentCol: palette.stone },
    { x0: -14.0, x1: -4.0, floors: 3, wallCol: palette.stucco, accentCol: palette.terracotta },
    { x0: -4.0, x1: 6.0, floors: 5, wallCol: palette.stone, accentCol: palette.terracotta },
    { x0: 6.0, x1: 15.0, floors: 4, wallCol: palette.stucco, accentCol: palette.stone },
    { x0: 15.0, x1: 25.0, floors: 2, wallCol: palette.white, accentCol: palette.terracotta },
  ];

  const GROUND_H = 3.9;
  const FLOOR_H = 2.85;
  const azoteaRoofs = [];

  function buildBlockSection(grpPools, b, zMin, zMax, isSouth) {
    const { poolWall, poolTrim, poolTerra, poolIron, poolGlass, poolFoliage } = grpPools;
    const wX = b.x1 - b.x0;
    const dZ = zMax - zMin;
    const cx = (b.x0 + b.x1) * 0.5;
    const cz = (zMin + zMax) * 0.5;
    const totalH = GROUND_H + (b.floors - 1) * FLOOR_H;
    const yTop = CURB_H + totalH;

    // Ground floor masonry shell
    if (b.hasPortal && isSouth) {
      // Leave TRUE OPEN walkable entrance_main portal at +Z (Z = zMax = +34.0m)
      // Portal opening: X in [-2.1, +2.1] (4.2m wide), Y in [0.16, 4.16] (4.0m tall)
      // Hollow vestibule: Z from +34.0 inward to +27.8 (6.2m deep)
      const portalHW = 2.1;
      const portalH = 3.6;
      const vestDepth = 6.2;

      // Left ground-floor wing (full depth)
      const leftW = (b.x0 + wX * 0.5 - portalHW) - b.x0;
      poolWall.get(64).addBox(b.x0 + leftW * 0.5, CURB_H + GROUND_H * 0.5, cz, leftW, GROUND_H, dZ, b.wallCol, { groundY: 0.0 });
      // Right ground-floor wing (full depth)
      const rightW = b.x1 - (b.x0 + wX * 0.5 + portalHW);
      poolWall.get(64).addBox(b.x1 - rightW * 0.5, CURB_H + GROUND_H * 0.5, cz, rightW, GROUND_H, dZ, b.wallCol, { groundY: 0.0 });
      // Rear solid block behind the 6.2m deep vestibule
      const rearD = dZ - vestDepth;
      poolWall.get(64).addBox(cx, CURB_H + GROUND_H * 0.5, zMin + rearD * 0.5, portalHW * 2, GROUND_H, rearD, b.wallCol, { groundY: 0.0 });
      // Upper transom band strictly above the 4.0m opening
      const transomH = GROUND_H - portalH;
      if (transomH > 0.05) {
        poolWall.get(64).addBox(cx, CURB_H + portalH + transomH * 0.5, zMax - vestDepth * 0.5, portalHW * 2, transomH, vestDepth, b.wallCol, { groundY: 0.0 });
      }
      // Upper floors (stories 2..floors) sit solidly above Y = CURB_H + GROUND_H
      const upperH = totalH - GROUND_H;
      if (upperH > 0.1) {
        poolWall.get(64).addBox(cx, CURB_H + GROUND_H + upperH * 0.5, cz, wX, upperH, dZ, b.wallCol, { groundY: 0.0 });
      }
    } else {
      // Solid stepped masonry volume
      poolWall.get(64).addBox(cx, CURB_H + totalH * 0.5, cz, wX, totalH, dZ, b.wallCol, { groundY: 0.0 });
    }

    // Ground-floor stone plinth & terracotta accent band (split around portal if present)
    const addSplitBand = (yMid, hBand, proj, col) => {
      for (const sgn of [-1, 1]) {
        const zFace = sgn > 0 ? zMax + proj * 0.5 : zMin - proj * 0.5;
        if (b.hasPortal && isSouth && sgn > 0 && yMid < CURB_H + 3.76) {
          const leftW = -2.1 - b.x0;
          const rightW = b.x1 - 2.1;
          poolTrim.get(32).addBox(b.x0 + leftW * 0.5, yMid, zFace, leftW, hBand, proj, col, { groundY: 0.0 });
          poolTrim.get(32).addBox(b.x1 - rightW * 0.5, yMid, zFace, rightW, hBand, proj, col, { groundY: 0.0 });
        } else {
          poolTrim.get(32).addBox(cx, yMid, zFace, wX + 0.08, hBand, proj, col, { groundY: 0.0 });
        }
      }
    };

    // Base stone plinth and terracotta accent stringcourses
    addSplitBand(CURB_H + 0.48, 0.96, 0.14, shadeColor(palette.stone, 0.88));
    addSplitBand(CURB_H + GROUND_H, 0.24, 0.22, b.accentCol);
    for (let fl = 2; fl <= b.floors - 1; fl++) {
      const yFl = CURB_H + GROUND_H + (fl - 1) * FLOOR_H;
      addSplitBand(yFl, 0.18, 0.16, shadeColor(b.accentCol, 1.02));
    }

    // Classical stepped cornice molding wrapping the roofline
    poolTrim.get(240).addCorniceProfile(cx, yTop - 0.34, cz, wX, 0.36, null, palette.stone, {
      wrapRect: [wX + 0.08, dZ + 0.08],
      height: 0.38,
      groundY: 0.0,
    });

    // Front (+Z) and rear (-Z) recessed ground-floor commercial arcades & upper windows
    const nBays = Math.max(2, Math.floor(wX / 3.4));
    const bayW = wX / nBays;

    for (const side of [1, -1]) {
      const zFace = side > 0 ? zMax : zMin;
      const yaw = side > 0 ? 0 : Math.PI;

      // Ground-floor arcade arches (skip on the central portal bay of South block)
      if (!(b.hasPortal && isSouth && side > 0)) {
        const mbArch = poolTrim.get(480);
        mbArch.addArcadeRow(cx, CURB_H, zFace + side * 0.18, nBays, bayW, 3.35, 0.38, 0.50, palette.stone, {
          yaw,
          segs: 10,
          plinthHeight: 0.36,
          corniceHeight: 0.32,
          groundY: 0.0,
        });
      }

      // Recessed windows on ground floor (skip portal zone) & upper floors
      for (let fl = 0; fl < b.floors; fl++) {
        const isGround = fl === 0;
        const winH = isGround ? 2.15 : 1.75;
        const winW = isGround ? bayW * 0.56 : bayW * 0.52;
        const winY = isGround ? CURB_H + 2.05 : CURB_H + GROUND_H + (fl - 1) * FLOOR_H + 1.65;

        for (let i = 0; i < nBays; i++) {
          const wx = b.x0 + (i + 0.5) * bayW;
          if (isGround && b.hasPortal && isSouth && side > 0 && Math.abs(wx) < 3.0) {
            continue; // keep entrance_main completely unobstructed!
          }
          addRecessedWindow(
            poolIron,
            poolGlass,
            poolTrim,
            wx,
            winY,
            zFace + side * 0.02,
            winW,
            winH,
            yaw,
            palette.charcoal,
            palette.stone,
            palette.glassAmber,
            { vMulls: isGround ? 2 : 1 }
          );

          // Wrought-iron balconies on alternating upper-floor bays
          if (!isGround && (i + fl) % 2 === 0 && wX >= 8.0) {
            addBalcony(
              poolTrim,
              poolIron,
              poolFoliage,
              wx,
              winY - winH * 0.5 - 0.12,
              zFace + side * 0.02,
              winW + 0.65,
              0.92,
              yaw,
              palette.stone,
              palette.charcoal,
              (i + fl) % 4 === 0
            );
          }
        }
      }
    }

    // East (+X) and West (-X) end-wall windows on outermost block ends
    if (Math.abs(b.x0 - (-25.0)) < 0.1 || Math.abs(b.x1 - 25.0) < 0.1) {
      const isLeft = Math.abs(b.x0 - (-25.0)) < 0.1;
      const xFace = isLeft ? b.x0 : b.x1;
      const yaw = isLeft ? -Math.PI * 0.5 : Math.PI * 0.5;
      const nSideBays = 4;
      const sbW = dZ / nSideBays;
      for (let fl = 1; fl < b.floors; fl++) {
        const winY = CURB_H + GROUND_H + (fl - 1) * FLOOR_H + 1.65;
        for (let i = 0; i < nSideBays; i++) {
          const wz = zMin + (i + 0.5) * sbW;
          addRecessedWindow(
            poolIron,
            poolGlass,
            poolTrim,
            xFace + (isLeft ? -0.02 : 0.02),
            winY,
            wz,
            1.65,
            1.70,
            yaw,
            palette.charcoal,
            palette.stone,
            palette.glassAmber,
            { vMulls: 1 }
          );
        }
      }
    }

    // Record rooftop rectangle for Terracotta_White_Azoteas_Parapets
    azoteaRoofs.push({ cx, yRoof: yTop, cz, wX, dZ, seed: 5900 + Math.round(cx * 7 + cz * 3) });
  }

  // =========================================================================
  // 5. South_Facade_Block_Stepped (faces +Z Calle Leonardo da Vinci)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const pools = {
      poolWall: createPrimPool(grp, matCanteraStucco, "rv_south_walls"),
      poolTrim: createPrimPool(grp, matCanteraStucco, "rv_south_trim"),
      poolTerra: createPrimPool(grp, matTerracottaBrick, "rv_south_terra"),
      poolIron: createPrimPool(grp, matBronzeIron, "rv_south_iron"),
      poolGlass: createPrimPool(grp, matWarmGlass, "rv_south_glass"),
      poolFoliage: createPrimPool(grp, matBotanical, "rv_south_planters"),
    };
    for (const b of southBlockDefs) {
      buildBlockSection(pools, b, 8.0, 34.0, true);
    }
    const idx = scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index });
    nodeMap.set("South_Facade_Block_Stepped", idx);
  }

  // =========================================================================
  // 6. North_Facade_Block_Stepped
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const pools = {
      poolWall: createPrimPool(grp, matCanteraStucco, "rv_north_walls"),
      poolTrim: createPrimPool(grp, matCanteraStucco, "rv_north_trim"),
      poolTerra: createPrimPool(grp, matTerracottaBrick, "rv_north_terra"),
      poolIron: createPrimPool(grp, matBronzeIron, "rv_north_iron"),
      poolGlass: createPrimPool(grp, matWarmGlass, "rv_north_glass"),
      poolFoliage: createPrimPool(grp, matBotanical, "rv_north_planters"),
    };
    for (const b of northBlockDefs) {
      buildBlockSection(pools, b, -34.0, -8.0, false);
    }
    const idx = scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index });
    nodeMap.set("North_Facade_Block_Stepped", idx);
  }

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable portal on +Z facade at Z = +34.0m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCanteraStucco, "rv_entrance_stone");
    const poolTerra = createPrimPool(grp, matTerracottaBrick, "rv_entrance_terra");
    const poolIron = createPrimPool(grp, matBronzeIron, "rv_entrance_bronze");
    const poolOled = createPrimPool(grp, matWarmOled, "rv_entrance_oled");

    const zFacade = 34.0;
    const vestDepth = 6.2; // Z = +34.0 -> +27.8 (strictly >= 4.8m)
    const openHW = 2.1;    // 4.2m wide (strictly >= 2.8m)
    const openH = 3.6;     // 3.6m tall (strictly >= 3.4m)

    // Sculpted flanking cantera portal jambs & stepped pilasters (outside opening width!)
    for (const sgn of [-1, 1]) {
      const px = sgn * (openHW + 0.36);
      poolStone.get(64).addBox(px, CURB_H + 1.95, zFacade + 0.24, 0.72, 3.90, 0.56, palette.stone, { groundY: 0.0 });
      poolTerra.get(32).addBox(px, CURB_H + 0.32, zFacade + 0.28, 0.84, 0.64, 0.64, palette.terracotta, { groundY: 0.0 });
      poolStone.get(32).addBox(px, CURB_H + 3.82, zFacade + 0.30, 0.88, 0.26, 0.68, palette.white, { groundY: 0.0 });
    }

    // Upper sculpted lintel & projecting marquee canopy strictly ABOVE Y = CURB_H + openH (4.16m)
    poolStone.get(64).addBox(0, CURB_H + openH + 0.36, zFacade + 0.28, 5.6, 0.72, 0.64, palette.stone, { groundY: 0.0 });
    poolIron.get(64).addBox(0, CURB_H + openH + 0.26, zFacade + 1.35, 6.2, 0.16, 2.35, palette.charcoal, { groundY: 0.0 });
    // Warm OLED marquee trim strip on canopy fascia
    poolOled.get(32).addBox(0, CURB_H + openH + 0.26, zFacade + 2.54, 5.6, 0.08, 0.06, palette.accentAmber, { groundY: 0.0, aoStrength: 0.05 });

    // Hollow walkable vestibule interior: floor, side wainscot walls, rear wall, coffered ceiling
    poolStone.get(64).addBox(0, CURB_H + 0.03, zFacade - vestDepth * 0.5, openHW * 2, 0.06, vestDepth, shadeColor(palette.white, 0.94), { groundY: 0.0 });
    // Side walls inside vestibule
    for (const sgn of [-1, 1]) {
      const wx = sgn * (openHW - 0.06);
      poolStone.get(32).addBox(wx, CURB_H + openH * 0.5, zFacade - vestDepth * 0.5, 0.12, openH, vestDepth, shadeColor(palette.stucco, 0.96), { groundY: 0.0 });
      poolTerra.get(32).addBox(sgn * (openHW - 0.13), CURB_H + 0.55, zFacade - vestDepth * 0.5, 0.04, 1.1, vestDepth, palette.terracotta, { groundY: 0.0 });
    }
    // Rear lobby wall at Z = 27.8m
    poolStone.get(32).addBox(0, CURB_H + openH * 0.5, zFacade - vestDepth + 0.08, openHW * 2, openH, 0.16, shadeColor(palette.stucco, 0.92), { groundY: 0.0 });
    // Coffered ceiling ribs inside vestibule
    poolStone.get(32).addBox(0, CURB_H + openH - 0.08, zFacade - vestDepth * 0.5, openHW * 2, 0.16, vestDepth, palette.white, { groundY: 0.0 });
    for (let zRib = zFacade - 1.2; zRib >= zFacade - vestDepth + 1.0; zRib -= 1.6) {
      poolIron.get(32).addBox(0, CURB_H + openH - 0.18, zRib, openHW * 2 - 0.16, 0.09, 0.16, palette.bronze, { groundY: 0.0 });
    }

    // Two warm amber recessed pendant globes inside vestibule
    for (const zL of [zFacade - 1.8, zFacade - 4.4]) {
      poolIron.get(32).addCylinder(0, CURB_H + openH - 0.65, zL, 0.025, 0.025, 0.52, 6, palette.bronze, { groundY: 0.0 });
      poolOled.get(64).addSphere(0, CURB_H + openH - 0.72, zL, 0.18, 0.16, 0.18, 6, 8, palette.accentAmber, { groundY: 0.0, aoStrength: 0.05 });
    }

    // Low terracotta reception console near the back wall (leaves 4.8m+ fully walkable!)
    poolTerra.get(32).addBox(0, CURB_H + 0.52, zFacade - vestDepth + 0.68, 2.2, 0.92, 0.58, palette.terracotta, { groundY: 0.0 });
    poolStone.get(32).addBox(0, CURB_H + 1.00, zFacade - vestDepth + 0.68, 2.34, 0.08, 0.68, palette.white, { groundY: 0.0 });

    const idx = scene.addNode({ name: "entrance_main", mesh: grp.index });
    nodeMap.set("entrance_main", idx);
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolMasonry = createPrimPool(grp, matCanteraStucco, "rv_azotea_masonry");
    const poolTerra = createPrimPool(grp, matTerracottaBrick, "rv_azotea_terracotta");
    const poolMetal = createPrimPool(grp, matBronzeIron, "rv_azotea_hvac_solar");
    const poolGlass = createPrimPool(grp, matWarmGlass, "rv_azotea_skylights");

    for (const r of azoteaRoofs) {
      addAzoteaDetails(poolMasonry, poolTerra, poolMetal, poolGlass, r.cx, r.yRoof, r.cz, r.wX, r.dZ, r.seed, palette);
    }

    const idx = scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index });
    nodeMap.set("Terracotta_White_Azoteas_Parapets", idx);
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matBronzeIron, "rv_street_metal");
    const poolOled = createPrimPool(grp, matWarmOled, "rv_street_oled");
    const poolWood = createPrimPool(grp, matWoodParota, "rv_street_benches");
    const poolTrim = createPrimPool(grp, matCanteraStucco, "rv_street_sign_blades");

    // Streetlamps along +Z Calle Leonardo da Vinci, -Z rear street, and center passage
    const lampXs = [-23.0, -7.5, 7.5, 23.0];
    for (const lx of lampXs) {
      addStreetlamp(poolMetal, poolOled, lx, CURB_H, 37.6, 0.0, 5.4, palette.charcoal, palette.accentAmber);
      addStreetlamp(poolMetal, poolOled, lx, CURB_H, -37.6, Math.PI, 5.4, palette.charcoal, palette.accentAmber);
      addStreetlamp(poolMetal, poolOled, lx, CURB_H, 5.0, Math.PI, 4.8, palette.charcoal, palette.accentAmber);
      addStreetlamp(poolMetal, poolOled, lx, CURB_H, -5.0, 0.0, 4.8, palette.charcoal, palette.accentAmber);
    }

    // Protective bollards flanking entrance_main and sidewalk corners
    for (const bx of [-3.4, -2.5, 2.5, 3.4]) {
      addBollard(poolMetal, poolOled, bx, CURB_H, 37.2, palette.charcoal, palette.accentOrange);
    }
    const cornerBollards = [
      [-28.0, 37.2], [28.0, 37.2], [-28.0, 5.2], [28.0, 5.2],
      [-28.0, -37.2], [28.0, -37.2], [-28.0, -5.2], [28.0, -5.2],
    ];
    for (const [bx, bz] of cornerBollards) {
      addBollard(poolMetal, poolOled, bx, CURB_H, bz, palette.charcoal, palette.accentAmber);
    }

    // Wood-slat benches placed comfortably along sidewalks clear of entrance_main
    const benchSpecs = [
      [-8.2, 35.6, 0.0],
      [8.2, 35.6, 0.0],
      [-9.0, 6.2, Math.PI],
      [9.0, 6.2, Math.PI],
      [-8.2, -35.6, Math.PI],
      [8.2, -35.6, Math.PI],
    ];
    for (const [bx, bz, yaw] of benchSpecs) {
      addBench(poolWood, poolMetal, bx, CURB_H, bz, yaw, palette.wood, palette.charcoal);
    }

    // Street-name blade signs at corners of Calle Leonardo da Vinci
    addStreetSign(poolMetal, poolTrim, -27.2, CURB_H, 36.6, palette.charcoal, palette.white, palette.accentOrange);
    addStreetSign(poolMetal, poolTrim, 27.2, CURB_H, 36.6, palette.charcoal, palette.white, palette.accentOrange);

    const idx = scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index });
    nodeMap.set("Streetlamps_Bollards_Signage", idx);
  }

  // Root node with all child parts (no duplicate names, no mesh on root)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const partNames = [
    ...entry.requiredParts.filter((p) => p !== rootName),
    "entrance_main",
  ];
  const childIndices = partNames
    .filter((name) => nodeMap.has(name))
    .map((name) => nodeMap.get(name));

  scene.addNode({
    name: rootName,
    children: childIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...partNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 34.0,
        widthM: 4.2,
        heightM: 3.6,
        hollowDepthM: 6.2,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(
    `[BUILD] ${entry.id} -> ${entry.glbFile} | tris=${stats.triangles} | verts=${stats.vertices} | kb=${stats.kb} | nodes=${stats.nodes} | minY=${stats.bboxMin[1]} | maxY=${stats.bboxMax[1]}`
  );
}

buildC58();
