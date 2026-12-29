#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C69
 * Real Vallarta Corredor Av Vallarta y Juan Palomar (Zapopan / Guadalajara)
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
const SHARD_ID = "C69";
const BUILDER_NAME = "build_C69.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Vallarta";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const arr = Array.isArray(raw) ? raw : (raw.shards ?? raw.entries ?? []);
  const entry = arr.find((s) => s && s.id === id);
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

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

function addBeveledBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  const mb = pool.get(36);
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

/**
 * Adds a raised curb slab with beveled outer edges along specified sides.
 */
function addBeveledSidewalkSlab(pool, x0, x1, z0, z1, height, rgba, opts = {}) {
  const mb = pool.get(96);
  const bev = opts.bevel ?? 0.08;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const sx = x1 - x0;
  const sz = z1 - z0;
  // Main slab
  mb.addBox(cx, height * 0.5, cz, Math.max(0.1, sx - bev * 2), height, Math.max(0.1, sz - bev * 2), rgba, {
    groundY: 0.0,
    uvScale: 0.35,
    ...opts,
  });
  // Perimeter curb skirts (beveled top chamfer)
  const colCurb = shadeColor(rgba, 0.91);
  // +Z curb face
  mb.addFlatQuad(
    [x0, 0.0, z1], [x1, 0.0, z1],
    [x1 - bev, height, z1 - bev], [x0 + bev, height, z1 - bev],
    colCurb, { groundY: 0.0, uvScale: 0.45 }
  );
  // -Z curb face
  mb.addFlatQuad(
    [x1, 0.0, z0], [x0, 0.0, z0],
    [x0 + bev, height, z0 + bev], [x1 - bev, height, z0 + bev],
    colCurb, { groundY: 0.0, uvScale: 0.45 }
  );
  // +X curb face
  mb.addFlatQuad(
    [x1, 0.0, z1], [x1, 0.0, z0],
    [x1 - bev, height, z0 + bev], [x1 - bev, height, z1 - bev],
    colCurb, { groundY: 0.0, uvScale: 0.45 }
  );
  // -X curb face
  mb.addFlatQuad(
    [x0, 0.0, z0], [x0, 0.0, z1],
    [x0 + bev, height, z1 - bev], [x0 + bev, height, z0 + bev],
    colCurb, { groundY: 0.0, uvScale: 0.45 }
  );
  // Top sidewalk finish strips bridging inner box to bevel crest
  mb.addFlatQuad(
    [x0 + bev, height, z1 - bev], [x1 - bev, height, z1 - bev],
    [x1 - bev, height, z0 + bev], [x0 + bev, height, z0 + bev],
    rgba, { groundY: 0.0, uvScale: 0.3 }
  );
}

/**
 * Adds a tactile wheelchair ramp sloped cleanly from sidewalk height down to asphalt Y=0.015.
 */
function addTactileRamp(poolConcrete, poolTactile, cx, cz, width, depth, dirX, dirZ, colConcrete, colTactile) {
  const hTop = 0.16;
  const hBot = 0.018;
  const mbC = poolConcrete.get(64);
  const mbT = poolTactile.get(320);

  // Tangent vector perpendicular to slope direction
  const tx = -dirZ;
  const tz = dirX;
  const hw = width * 0.5;
  const hd = depth * 0.5;

  const pTL = [cx - tx * hw - dirX * hd, hTop, cz - tz * hw - dirZ * hd];
  const pTR = [cx + tx * hw - dirX * hd, hTop, cz + tz * hw - dirZ * hd];
  const pBL = [cx - tx * hw + dirX * hd, hBot, cz - tz * hw + dirZ * hd];
  const pBR = [cx + tx * hw + dirX * hd, hBot, cz + tz * hw + dirZ * hd];

  // Ramp deck
  mbC.addFlatQuad(pTL, pBL, pBR, pTR, shadeColor(colConcrete, 0.96), { groundY: 0.0 });
  // Flared side cheeks
  const cTopL = [cx - tx * (hw + 0.42) - dirX * hd, hTop, cz - tz * (hw + 0.42) - dirZ * hd];
  const cBotL = [cx - tx * (hw + 0.42) + dirX * hd, hTop, cz - tz * (hw + 0.42) + dirZ * hd];
  const cTopR = [cx + tx * (hw + 0.42) - dirX * hd, hTop, cz + tz * (hw + 0.42) - dirZ * hd];
  const cBotR = [cx + tx * (hw + 0.42) + dirX * hd, hTop, cz + tz * (hw + 0.42) + dirZ * hd];
  mbC.addFlatQuad(cTopL, cBotL, pBL, pTL, shadeColor(colConcrete, 0.88), { groundY: 0.0 });
  mbC.addFlatQuad(pTR, pBR, cBotR, cTopR, shadeColor(colConcrete, 0.88), { groundY: 0.0 });

  // Tactile warning mat plate near the bottom of the ramp
  const matD = 0.62;
  const matT0 = 0.56;
  const matT1 = Math.min(0.95, matT0 + matD / depth);
  const lerpP = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const m00 = lerpP(pTL, pBL, matT0);
  const m10 = lerpP(pTR, pBR, matT0);
  const m01 = lerpP(pTL, pBL, matT1);
  const m11 = lerpP(pTR, pBR, matT1);
  const lift = [0, 0.012, 0];
  const up = (p) => [p[0] + lift[0], p[1] + lift[1], p[2] + lift[2]];
  mbT.addFlatQuad(up(m00), up(m01), up(m11), up(m10), colTactile, { groundY: 0.0 });

  // Truncated tactile domes grid (5 rows x 10 cols)
  const rows = 5;
  const cols = 10;
  const slopeAngle = Math.atan2(hTop - hBot, depth);
  for (let r = 0; r < rows; r++) {
    const vr = matT0 + ((r + 0.5) / rows) * (matT1 - matT0);
    const yD = hTop + (hBot - hTop) * vr + 0.012;
    for (let c = 0; c < cols; c++) {
      const uc = (c + 0.5) / cols - 0.5;
      const dx = -dirX * (hd * (vr * 2 - 1)) + tx * (uc * (width - 0.16));
      const dz = -dirZ * (hd * (vr * 2 - 1)) + tz * (uc * (width - 0.16));
      // Flip dir sign along slope
      const px = cx + dirX * (hd * (vr * 2 - 1)) + tx * (uc * (width - 0.16));
      const pz = cz + dirZ * (hd * (vr * 2 - 1)) + tz * (uc * (width - 0.16));
      mbT.addCylinder(px, yD, pz, 0.026, 0.016, 0.016 + 0.002 * slopeAngle, 6, shadeColor(colTactile, 1.04), {
        groundY: 0.0,
        capBottom: false,
      });
    }
  }
}

/**
 * Adds a recessed window bay with frame, glass pane, sill, lintel, and optional wrought-iron balcony.
 */
function addWindowBay(poolWall, poolGlass, poolIron, cx, cy, cz, w, h, facingDir, opts = {}) {
  const depth = opts.recess ?? 0.24;
  const colTrim = opts.trimColor ?? hexToLinear("#F2EFE9");
  const colFrame = opts.frameColor ?? hexToLinear("#4A4845");
  const colGlass = opts.glassColor ?? hexToLinear("#5C4936");
  const s = facingDir; // +1 for +Z, -1 for -Z
  const mbW = poolWall.get(160);
  const mbG = poolGlass.get(40);
  const mbI = poolIron.get(180);

  // Recessed glass plane
  mbG.addBox(cx, cy, cz - s * depth * 0.65, w - 0.16, h - 0.16, 0.06, colGlass, { groundY: 0.0 });
  // Vertical & horizontal mullions
  mbI.addBox(cx, cy, cz - s * depth * 0.42, 0.06, h - 0.14, 0.08, colFrame, { groundY: 0.0 });
  mbI.addBox(cx, cy + h * 0.18, cz - s * depth * 0.42, w - 0.14, 0.055, 0.08, colFrame, { groundY: 0.0 });

  // Outer perimeter casing jambs
  const jw = 0.11;
  mbW.addBox(cx - (w * 0.5 - jw * 0.3), cy, cz - s * depth * 0.15, jw, h, depth * 0.5, colTrim, { groundY: 0.0 });
  mbW.addBox(cx + (w * 0.5 - jw * 0.3), cy, cz - s * depth * 0.15, jw, h, depth * 0.5, colTrim, { groundY: 0.0 });
  // Sill projecting outward
  mbW.addBox(cx, cy - h * 0.5 - 0.05, cz + s * 0.09, w + 0.18, 0.11, 0.28, shadeColor(colTrim, 0.94), { groundY: 0.0 });
  // Lintel molding projecting outward
  mbW.addBox(cx, cy + h * 0.5 + 0.08, cz + s * 0.07, w + 0.22, 0.16, 0.24, colTrim, { groundY: 0.0 });

  if (opts.balcony) {
    const bw = w + 0.48;
    const bd = opts.balconyDepth ?? 0.72;
    const slabY = cy - h * 0.5 - 0.1;
    // Balcony slab + corbels
    mbW.addBox(cx, slabY, cz + s * bd * 0.5, bw, 0.14, bd, colTrim, { groundY: 0.0 });
    mbW.addBox(cx - bw * 0.38, slabY - 0.18, cz + s * bd * 0.32, 0.16, 0.22, bd * 0.65, shadeColor(colTrim, 0.88), { groundY: 0.0 });
    mbW.addBox(cx + bw * 0.38, slabY - 0.18, cz + s * bd * 0.32, 0.16, 0.22, bd * 0.65, shadeColor(colTrim, 0.88), { groundY: 0.0 });

    // Wrought-iron railing
    const railH = 0.98;
    const frontZ = cz + s * (bd - 0.04);
    const railY = slabY + 0.07 + railH;
    // Top & bottom rails
    mbI.addBox(cx, railY, frontZ, bw - 0.04, 0.045, 0.045, colFrame, { groundY: 0.0 });
    mbI.addBox(cx, slabY + 0.14, frontZ, bw - 0.04, 0.035, 0.035, colFrame, { groundY: 0.0 });
    // Side returns
    mbI.addBox(cx - bw * 0.5 + 0.03, railY, cz + s * bd * 0.5, 0.045, 0.045, bd - 0.04, colFrame, { groundY: 0.0 });
    mbI.addBox(cx + bw * 0.5 - 0.03, railY, cz + s * bd * 0.5, 0.045, 0.045, bd - 0.04, colFrame, { groundY: 0.0 });
    // Balusters
    const nBal = Math.max(6, Math.round(bw / 0.16));
    for (let i = 0; i <= nBal; i++) {
      const bx = cx - (bw * 0.5 - 0.06) + (i / nBal) * (bw - 0.12);
      mbI.addCylinder(bx, slabY + 0.14, frontZ, 0.014, 0.014, railH - 0.08, 5, colFrame, { groundY: 0.0, capBottom: false });
    }
    // Side balusters
    for (let i = 1; i <= 3; i++) {
      const bz = cz + s * (i / 4) * (bd - 0.04);
      mbI.addCylinder(cx - bw * 0.5 + 0.03, slabY + 0.14, bz, 0.014, 0.014, railH - 0.08, 5, colFrame, { groundY: 0.0, capBottom: false });
      mbI.addCylinder(cx + bw * 0.5 - 0.03, slabY + 0.14, bz, 0.014, 0.014, railH - 0.08, 5, colFrame, { groundY: 0.0, capBottom: false });
    }
  }
}

/**
 * Adds a recessed storefront bay on the ground floor with warm glazing, awning, and frame.
 */
function addStorefrontBay(poolWall, poolGlass, poolIron, poolAwning, cx, yBase, cz, w, h, facingDir, colTrim, colGlass, colIron, colAwning) {
  const s = facingDir;
  const mbW = poolWall.get(100);
  const mbG = poolGlass.get(40);
  const mbI = poolIron.get(120);
  const mbA = poolAwning.get(80);

  // Recessed glazed shopfront
  mbG.addBox(cx, yBase + h * 0.48, cz - s * 0.28, w - 0.24, h - 0.34, 0.08, colGlass, { groundY: 0.0 });
  // Vertical mullions
  for (let m = -1; m <= 1; m++) {
    mbI.addBox(cx + m * (w * 0.26), yBase + h * 0.48, cz - s * 0.18, 0.07, h - 0.22, 0.12, colIron, { groundY: 0.0 });
  }
  // Transom bar
  mbI.addBox(cx, yBase + h * 0.72, cz - s * 0.18, w - 0.16, 0.07, 0.12, colIron, { groundY: 0.0 });
  // Base kickplate
  mbW.addBox(cx, yBase + 0.16, cz - s * 0.16, w, 0.32, 0.32, shadeColor(colTrim, 0.85), { groundY: 0.0 });
  // Surround piers & lintel
  mbW.addBox(cx - w * 0.5 + 0.12, yBase + h * 0.5, cz - s * 0.05, 0.24, h, 0.38, colTrim, { groundY: 0.0 });
  mbW.addBox(cx + w * 0.5 - 0.12, yBase + h * 0.5, cz - s * 0.05, 0.24, h, 0.38, colTrim, { groundY: 0.0 });
  mbW.addBox(cx, yBase + h - 0.1, cz + s * 0.04, w + 0.16, 0.22, 0.44, colTrim, { groundY: 0.0 });

  // Fabric/terracotta-striped awning sloped outward
  const awD = 1.05;
  const awTopY = yBase + h - 0.2;
  const awBotY = awTopY - 0.48;
  const hw = w * 0.48;
  const pTL = [cx - hw, awTopY, cz];
  const pTR = [cx + hw, awTopY, cz];
  const pBL = [cx - hw, awBotY, cz + s * awD];
  const pBR = [cx + hw, awBotY, cz + s * awD];
  if (s > 0) {
    mbA.addFlatQuad(pTL, pBL, pBR, pTR, colAwning, { groundY: 0.0 });
  } else {
    mbA.addFlatQuad(pTR, pBR, pBL, pTL, colAwning, { groundY: 0.0 });
  }
  // Valance lip
  mbA.addBox(cx, awBotY - 0.09, cz + s * awD, w * 0.96, 0.18, 0.04, shadeColor(colAwning, 0.85), { groundY: 0.0 });
}

/**
 * Adds a solar thermal water heater (calentador solar) on an azotea roof.
 */
function addSolarHeater(poolMetal, poolGlass, cx, y0, cz, yaw, colMetal, colTube) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];

  const mbM = poolMetal.get(160);
  const mbG = poolGlass.get(160);

  // Support frame legs
  for (const lx of [-0.72, 0.72]) {
    const pBack = xf(lx, 0.62, -0.45);
    const pFront = xf(lx, 0.18, 0.68);
    mbM.addBox(pBack[0], pBack[1], pBack[2], 0.06, 1.24, 0.06, colMetal, { yaw, groundY: y0 });
    mbM.addBox(pFront[0], pFront[1], pFront[2], 0.06, 0.36, 0.06, colMetal, { yaw, groundY: y0 });
    const pMid = xf(lx, 0.78, 0.12);
    mbM.addTube([xf(lx, 1.22, -0.45), xf(lx, 0.32, 0.68)], 0.03, 5, colMetal, { groundY: y0 });
    void pMid;
  }
  // Insulated horizontal cylindrical tank
  const tankPts = [xf(-0.84, 1.26, -0.45), xf(0.84, 1.26, -0.45)];
  mbM.addTube(tankPts, 0.24, 10, shadeColor(colMetal, 1.18), { groundY: y0 });
  // 10 evacuated glass collector tubes
  for (let i = 0; i < 10; i++) {
    const lx = -0.68 + (i / 9) * 1.36;
    mbG.addTube([xf(lx, 1.16, -0.34), xf(lx, 0.32, 0.66)], 0.036, 6, colTube, { groundY: y0 });
  }
}

/**
 * Adds a vertical cylindrical tinaco water tank on a concrete plinth.
 */
function addTinaco(poolBase, poolTank, cx, y0, cz, colPlinth, colTank) {
  const mbB = poolBase.get(40);
  const mbT = poolTank.get(180);
  mbB.addBox(cx, y0 + 0.16, cz, 1.28, 0.32, 1.28, colPlinth, { groundY: y0 });
  mbT.addCylinder(cx, y0 + 0.32, cz, 0.56, 0.56, 1.12, 12, colTank, { groundY: y0, rings: 2 });
  mbT.addCylinder(cx, y0 + 1.44, cz, 0.56, 0.28, 0.18, 12, shadeColor(colTank, 0.92), { groundY: y0 });
  mbT.addCylinder(cx, y0 + 1.62, cz, 0.26, 0.26, 0.12, 10, shadeColor(colTank, 1.08), { groundY: y0 });
}

/**
 * Adds a screened rooftop HVAC unit with louver ribs.
 */
function addScreenedHvac(poolUnit, poolScreen, cx, y0, cz, sx, sy, sz, colUnit, colScreen) {
  const mbU = poolUnit.get(120);
  const mbS = poolScreen.get(320);

  mbU.addBox(cx, y0 + sy * 0.5, cz, sx, sy, sz, colUnit, { groundY: y0 });
  // Circular fan shrouds on top
  const nFans = sx > 2.2 ? 2 : 1;
  for (let i = 0; i < nFans; i++) {
    const fx = nFans === 1 ? cx : cx + (i === 0 ? -sx * 0.24 : sx * 0.24);
    mbU.addRing(fx, y0 + sy, cz, 0.36, 0.48, 0.18, 10, shadeColor(colUnit, 0.85), { groundY: y0 });
  }
  // Louvered architectural screen perimeter slightly taller than HVAC
  const scH = sy + 0.35;
  const pad = 0.45;
  const hx = sx * 0.5 + pad;
  const hz = sz * 0.5 + pad;
  const postXs = [cx - hx, cx + hx];
  const postZs = [cz - hz, cz + hz];
  for (const px of postXs) {
    for (const pz of postZs) {
      mbS.addBox(px, y0 + scH * 0.5, pz, 0.1, scH, 0.1, colScreen, { groundY: y0 });
    }
  }
  const nSlats = 5;
  for (let s = 0; s < nSlats; s++) {
    const ly = y0 + 0.25 + (s / (nSlats - 1)) * (scH - 0.35);
    mbS.addBox(cx, ly, cz + hz, hx * 2, 0.09, 0.04, colScreen, { groundY: y0 });
    mbS.addBox(cx, ly, cz - hz, hx * 2, 0.09, 0.04, colScreen, { groundY: y0 });
    mbS.addBox(cx + hx, ly, cz, 0.04, 0.09, hz * 2, colScreen, { groundY: y0 });
    mbS.addBox(cx - hx, ly, cz, 0.04, 0.09, hz * 2, colScreen, { groundY: y0 });
  }
}

/**
 * Adds a sculpted Guadalajara streetlamp standard with curved bracket and warm-amber OLED head.
 */
function addStreetlamp(poolMetal, poolLamp, x, y0, z, armDirZ, colPole, colLamp) {
  const mbM = poolMetal.get(220);
  const mbL = poolLamp.get(80);
  // Fluted cast base plinth
  mbM.addCylinder(x, y0, z, 0.21, 0.16, 0.55, 8, shadeColor(colPole, 0.88), { groundY: y0 });
  mbM.addCylinder(x, y0 + 0.55, z, 0.13, 0.09, 0.32, 8, colPole, { groundY: y0 });
  // Tapered main pole
  mbM.addCylinder(x, y0 + 0.87, z, 0.088, 0.062, 5.45, 8, colPole, { groundY: y0, rings: 2 });
  // Decorative collar ring
  mbM.addRing(x, y0 + 5.75, z, 0.055, 0.11, 0.12, 8, shadeColor(colPole, 1.15), { groundY: y0 });
  // Curved mast arm
  const reach = armDirZ * 1.45;
  mbM.addTube(
    [
      [x, y0 + 6.05, z],
      [x, y0 + 6.55, z + reach * 0.35],
      [x, y0 + 6.72, z + reach * 0.78],
      [x, y0 + 6.62, z + reach],
    ],
    0.045,
    6,
    colPole,
    { groundY: y0 }
  );
  // Luminaire housing
  mbM.addBox(x, y0 + 6.6, z + reach + armDirZ * 0.18, 0.36, 0.1, 0.58, shadeColor(colPole, 0.9), { groundY: y0 });
  // Warm amber OLED emitter plate
  mbL.addBox(x, y0 + 6.52, z + reach + armDirZ * 0.18, 0.28, 0.05, 0.46, colLamp, { groundY: y0 });
}

/**
 * Adds a parota-wood and iron Guadalajara sidewalk bench.
 */
function addBench(poolWood, poolIron, cx, y0, cz, facingZ, colWood, colIron) {
  const mbW = poolWood.get(80);
  const mbI = poolIron.get(80);
  // Seat slats
  for (let i = -1; i <= 1; i++) {
    mbW.addBox(cx, y0 + 0.44, cz + i * 0.16, 1.75, 0.045, 0.12, colWood, { groundY: y0 });
  }
  // Backrest slats
  for (let i = 0; i < 2; i++) {
    mbW.addBox(cx, y0 + 0.72 + i * 0.17, cz - facingZ * 0.22, 1.75, 0.12, 0.045, shadeColor(colWood, 0.96), { groundY: y0 });
  }
  // Cast iron legs & armrests
  for (const lx of [-0.74, 0, 0.74]) {
    mbI.addBox(cx + lx, y0 + 0.22, cz - 0.16, 0.055, 0.44, 0.055, colIron, { groundY: y0 });
    mbI.addBox(cx + lx, y0 + 0.22, cz + 0.16, 0.055, 0.44, 0.055, colIron, { groundY: y0 });
    mbI.addBox(cx + lx, y0 + 0.41, cz, 0.055, 0.055, 0.46, colIron, { groundY: y0 });
  }
  for (const lx of [-0.82, 0.82]) {
    mbI.addBox(cx + lx, y0 + 0.64, cz, 0.05, 0.05, 0.44, colIron, { groundY: y0 });
    mbI.addBox(cx + lx, y0 + 0.78, cz - facingZ * 0.22, 0.05, 0.36, 0.05, colIron, { groundY: y0 });
  }
}

function buildC69() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C69_Real_Vallarta_Corredor_Av_Vallarta_y_Juan_Palomar");

  // Warm Zero-Blue PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Av_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Banqueta_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matStucco = scene.addMaterial("Estuco_Real_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracota_Barro_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Y_Bronce_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.32,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Arquitectonico", {
    baseColorFactor: [0.42, 0.34, 0.26, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmAmber = scene.addMaterial("Luminaria_OLED_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.58, 0.14],
    doubleSided: true,
  });

  // Palette (strictly Zero-Blue compliant, using WORK_QUEUE paletteHexes)
  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colIvory = hexToLinear("#F2EFE9");
  const colCharcoal = hexToLinear("#4A4845");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colTactileYellow = hexToLinear("#E5A238");
  const colAsphalt = hexToLinear("#363330");
  const colConcrete = hexToLinear("#CEC7BA");
  const colCurb = hexToLinear("#BDB4A5");
  const colSoil = hexToLinear("#4C3828");
  const colBark = hexToLinear("#563C2B");
  const colPrimavera = hexToLinear("#E3A336");
  // Warm plum-jacaranda (R > B so strictly Zero-Blue compliant)
  const colJacaranda = hexToLinear("#8C5978");
  const colFoliage = hexToLinear("#3E6E4A");
  const colParota = hexToLinear("#7B4A2E");
  const colBronze = hexToLinear("#8E653D");
  const colTinaco = hexToLinear("#3B3734");
  const colSolarTube = hexToLinear("#42362C");
  const colGlassWarm = hexToLinear("#5A4939");
  const colAwningTerra = hexToLinear("#A85535");
  const colAwningJade = hexToLinear("#2D6A4F");

  // Layout (68m X in [-34, +34], 92m Z in [-46, +46], base Y = 0.0000):
  //   Central Av. Vallarta Roadway: Z in [-5.2, +11.2] (width 16.4m)
  //     Central Landscaped Camellon Median: Z in [+1.8, +4.2], X in [-25.0, +25.0]
  //   North Raised Banqueta (0.16m): Z in [-10.0, -5.2], wrapping around X in [-31.0, +31.0]
  //   South Raised Banqueta (0.16m): Z in [+11.2, +16.0], wrapping around X in [-31.0, +31.0]
  //   North Stepped Block: X in [-28.0, +28.0], Z in [-39.0, -10.0]
  //     -> Main Entrance Portal ("entrance_main"): facing +Z onto Av. Vallarta at localX=0, localZ=-10.0
  //        OPEN walkable doorway: X in [-2.1, +2.1] (4.2m), Y in [0.16, 4.56] (4.4m), hollowDepth = 6.2m (Z=-10.0..-16.2)
  //   South Stepped Block: X in [-28.0, +28.0], Z in [+16.0, +39.0]

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (includes Av. Vallarta roadway base Y=0.0000)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "vallarta_asphalt_road");
    const poolConc = createPrimPool(grp, matConcrete, "banqueta_016m_slabs");
    const poolMark = createPrimPool(grp, matStucco, "vallarta_crosswalk_markings");

    // Continuous parcel asphalt base plate (strictly Y = 0.0000..0.0200)
    poolRoad.get(36).addBox(0, 0.01, 0, 68.0, 0.02, 92.0, colAsphalt, { groundY: 0.0, uvScale: 0.12 });

    // Subtle crowned asphalt lanes along Av. Vallarta (Z in [-5.2, +1.8] and [+4.2, +11.2])
    const mbR = poolRoad.get(160);
    for (let i = 0; i < 34; i++) {
      const x0 = -34.0 + i * 2.0;
      const x1 = x0 + 2.0;
      mbR.addFlatQuad([x0, 0.022, -5.2], [x0, 0.036, -1.7], [x1, 0.036, -1.7], [x1, 0.022, -5.2], shadeColor(colAsphalt, 0.96), { groundY: 0.0 });
      mbR.addFlatQuad([x0, 0.036, -1.7], [x0, 0.022, 1.8], [x1, 0.022, 1.8], [x1, 0.036, -1.7], shadeColor(colAsphalt, 1.0), { groundY: 0.0 });
      mbR.addFlatQuad([x0, 0.022, 4.2], [x0, 0.036, 7.7], [x1, 0.036, 7.7], [x1, 0.022, 4.2], shadeColor(colAsphalt, 0.96), { groundY: 0.0 });
      mbR.addFlatQuad([x0, 0.036, 7.7], [x0, 0.022, 11.2], [x1, 0.022, 11.2], [x1, 0.036, 7.7], shadeColor(colAsphalt, 1.0), { groundY: 0.0 });
    }

    // North continuous raised 0.16m banqueta perimeter surrounding North block
    addBeveledSidewalkSlab(poolConc, -31.0, 31.0, -42.5, -5.2, 0.16, colConcrete, { bevel: 0.09 });
    // South continuous raised 0.16m banqueta perimeter surrounding South block
    addBeveledSidewalkSlab(poolConc, -31.0, 31.0, 11.2, 42.5, 0.16, colConcrete, { bevel: 0.09 });

    // Central Av. Vallarta landscaped camellon median (0.16m raised beveled curb)
    addBeveledSidewalkSlab(poolConc, -25.0, 25.0, 1.8, 4.2, 0.16, shadeColor(colCurb, 1.02), { bevel: 0.08 });

    // Sidewalk joint expansion lines & travertine accent pavers on front banquetas
    const mbP = poolConc.get(1600);
    for (let x = -28.0; x <= 28.0; x += 2.0) {
      mbP.addBox(x, 0.163, -7.6, 0.035, 0.006, 4.6, shadeColor(colConcrete, 0.84), { groundY: 0.0 });
      mbP.addBox(x, 0.163, 13.6, 0.035, 0.006, 4.6, shadeColor(colConcrete, 0.84), { groundY: 0.0 });
    }
    // Warm entrance forecourt accent tiles leading to entrance_main (X in [-3.4, +3.4], Z in [-10.0, -5.4])
    for (let ix = -3; ix <= 3; ix++) {
      for (let iz = 0; iz < 5; iz++) {
        const tx = ix * 0.96;
        const tz = -9.6 + iz * 0.9;
        const tone = (ix + iz) % 2 === 0 ? colCream : colSand;
        mbP.addBox(tx, 0.165, tz, 0.9, 0.01, 0.84, shadeColor(tone, 0.95), { groundY: 0.0 });
      }
    }

    // Zebra crosswalk stripes & lane dashes across Av. Vallarta
    const mbM = poolMark.get(400);
    for (const cx of [-28.2, 28.2]) {
      for (let z = -4.6; z <= 10.6; z += 1.05) {
        mbM.addBox(cx, 0.034, z, 2.8, 0.016, 0.48, shadeColor(colIvory, 0.92), { groundY: 0.0 });
      }
    }
    // Dashed lane dividers along Av. Vallarta
    for (let x = -25.0; x <= 25.0; x += 5.0) {
      mbM.addBox(x, 0.04, -1.7, 2.4, 0.012, 0.16, colAmber, { groundY: 0.0 });
      mbM.addBox(x, 0.04, 7.7, 2.4, 0.012, 0.16, colAmber, { groundY: 0.0 });
    }
    // Side street dashed lines (Juan Palomar y Arias / west-east edges)
    for (let z = -39.0; z <= 39.0; z += 6.0) {
      if (z > -7.0 && z < 13.0) continue;
      mbM.addBox(-32.5, 0.028, z, 0.14, 0.012, 2.4, shadeColor(colIvory, 0.88), { groundY: 0.0 });
      mbM.addBox(32.5, 0.028, z, 0.14, 0.012, 2.4, shadeColor(colIvory, 0.88), { groundY: 0.0 });
    }

    const meshIdx = grp.index;
    const nodeIdx = scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: meshIdx });
    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", nodeIdx);
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matConcrete, "tactile_ramp_aprons");
    const poolTac = createPrimPool(grp, matTerracotta, "tactile_yellow_domes");

    // 4 intersection corners along North banqueta facing Av. Vallarta / Juan Palomar
    addTactileRamp(poolConc, poolTac, -28.2, -5.85, 2.1, 1.3, 0, 1, colConcrete, colTactileYellow);
    addTactileRamp(poolConc, poolTac, -30.35, -7.8, 2.1, 1.3, -1, 0, colConcrete, colTactileYellow);
    addTactileRamp(poolConc, poolTac, 28.2, -5.85, 2.1, 1.3, 0, 1, colConcrete, colTactileYellow);
    addTactileRamp(poolConc, poolTac, 30.35, -7.8, 2.1, 1.3, 1, 0, colConcrete, colTactileYellow);

    // 4 intersection corners along South banqueta
    addTactileRamp(poolConc, poolTac, -28.2, 11.85, 2.1, 1.3, 0, -1, colConcrete, colTactileYellow);
    addTactileRamp(poolConc, poolTac, -30.35, 13.8, 2.1, 1.3, -1, 0, colConcrete, colTactileYellow);
    addTactileRamp(poolConc, poolTac, 28.2, 11.85, 2.1, 1.3, 0, -1, colConcrete, colTactileYellow);
    addTactileRamp(poolConc, poolTac, 30.35, 13.8, 2.1, 1.3, 1, 0, colConcrete, colTactileYellow);

    // Median nose tactile cuts at west & east ends of camellon
    addTactileRamp(poolConc, poolTac, -24.45, 3.0, 2.0, 1.1, -1, 0, colConcrete, colTactileYellow);
    addTactileRamp(poolConc, poolTac, 24.45, 3.0, 2.0, 1.1, 1, 0, colConcrete, colTactileYellow);

    // Rear perimeter corner ramps
    addTactileRamp(poolConc, poolTac, -28.2, -41.85, 1.9, 1.2, 0, -1, colConcrete, colTactileYellow);
    addTactileRamp(poolConc, poolTac, 28.2, -41.85, 1.9, 1.2, 0, -1, colConcrete, colTactileYellow);
    addTactileRamp(poolConc, poolTac, -28.2, 41.85, 1.9, 1.2, 0, 1, colConcrete, colTactileYellow);
    addTactileRamp(poolConc, poolTac, 28.2, 41.85, 1.9, 1.2, 0, 1, colConcrete, colTactileYellow);

    const nodeIdx = scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index });
    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", nodeIdx);
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matConcrete, "driveway_apron_concrete");
    const poolGate = createPrimPool(grp, matMetal, "driveway_recessed_gates");
    const poolPaver = createPrimPool(grp, matTerracotta, "driveway_clay_pavers");

    const addDriveway = (cx, curbZ, dirZ, width) => {
      const mbC = poolConc.get(80);
      const mbG = poolGate.get(160);
      const mbP = poolPaver.get(160);
      const hw = width * 0.5;
      // Sloped concrete apron descending from banqueta (curbZ - dirZ*1.6, Y=0.16) to street (curbZ, Y=0.025)
      const zTop = curbZ - dirZ * 1.65;
      const zBot = curbZ + dirZ * 0.05;
      const pTL = [cx - hw, 0.162, zTop];
      const pTR = [cx + hw, 0.162, zTop];
      const pBL = [cx - hw, 0.026, zBot];
      const pBR = [cx + hw, 0.026, zBot];
      if (dirZ > 0) {
        mbC.addFlatQuad(pTL, pBL, pBR, pTR, shadeColor(colConcrete, 0.9), { groundY: 0.0 });
      } else {
        mbC.addFlatQuad(pTR, pBR, pBL, pTL, shadeColor(colConcrete, 0.9), { groundY: 0.0 });
      }
      // Flared curb cheek triangles
      mbC.addBox(cx - hw - 0.14, 0.10, (zTop + zBot) * 0.5, 0.28, 0.14, Math.abs(zBot - zTop), shadeColor(colCurb, 0.88), { groundY: 0.0 });
      mbC.addBox(cx + hw + 0.14, 0.10, (zTop + zBot) * 0.5, 0.28, 0.14, Math.abs(zBot - zTop), shadeColor(colCurb, 0.88), { groundY: 0.0 });

      // Inner paver driveway apron strip to building line
      const zInner = curbZ - dirZ * 4.75;
      const nRows = 4;
      const nCols = 6;
      for (let r = 0; r < nRows; r++) {
        const pz = zTop + ((r + 0.5) / nRows) * (zInner - zTop);
        for (let c = 0; c < nCols; c++) {
          const px = cx - hw + 0.15 + ((c + 0.5) / nCols) * (width - 0.3);
          const col = (r + c) % 2 === 0 ? shadeColor(colTerra, 0.72) : shadeColor(colSand, 0.82);
          mbP.addBox(px, 0.168, pz, (width - 0.4) / nCols - 0.05, 0.014, Math.abs(zInner - zTop) / nRows - 0.05, col, { groundY: 0.0 });
        }
      }

      // Recessed garage portal gate (porton) flush behind facade line
      const gateZ = curbZ - dirZ * 4.9;
      mbG.addBox(cx, 1.56, gateZ, width - 0.3, 2.8, 0.12, colCharcoal, { groundY: 0.0 });
      // Horizontal slats on porton
      for (let s = 0; s < 7; s++) {
        const sy = 0.35 + s * 0.38;
        mbG.addBox(cx, sy, gateZ + dirZ * 0.08, width - 0.36, 0.08, 0.04, colBronze, { groundY: 0.0 });
      }
      // Subtle amber bollard markers flanking driveway
      mbG.addCylinder(cx - hw - 0.25, 0.16, curbZ - dirZ * 0.4, 0.075, 0.068, 0.78, 8, colCharcoal, { groundY: 0.0 });
      mbG.addCylinder(cx + hw + 0.25, 0.16, curbZ - dirZ * 0.4, 0.075, 0.068, 0.78, 8, colCharcoal, { groundY: 0.0 });
    };

    // North sidewalk recessed driveway aprons (facing +Z onto Av. Vallarta)
    addDriveway(-19.5, -5.2, 1, 4.4);
    addDriveway(19.5, -5.2, 1, 4.4);
    // South sidewalk recessed driveway aprons (facing -Z onto Av. Vallarta)
    addDriveway(-18.5, 11.2, -1, 4.4);
    addDriveway(18.5, 11.2, -1, 4.4);

    const nodeIdx = scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index });
    nodeMap.set("Recessed_Driveway_Aprons", nodeIdx);
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (strictly inside sidewalks & median!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolCurb = createPrimPool(grp, matConcrete, "treepit_curbs");
    const poolSoil = createPrimPool(grp, matTerracotta, "treepit_soil");
    const poolTree = createPrimPool(grp, matBotanical, "jacaranda_primavera_trees");

    const addTreePitAndTree = (cx, cz, pitW, pitD, height, foliageCol, seed) => {
      const mbC = poolCurb.get(120);
      const mbS = poolSoil.get(40);
      const mbT = poolTree.get(1800);

      // Raised pit curb border on top of the 0.16m banqueta
      const t = 0.16;
      const h = 0.12;
      mbC.addBox(cx, 0.16 + h * 0.5, cz + pitD * 0.5, pitW + t, h, t, colCurb, { groundY: 0.16 });
      mbC.addBox(cx, 0.16 + h * 0.5, cz - pitD * 0.5, pitW + t, h, t, colCurb, { groundY: 0.16 });
      mbC.addBox(cx - pitW * 0.5, 0.16 + h * 0.5, cz, t, h, pitD - t, colCurb, { groundY: 0.16 });
      mbC.addBox(cx + pitW * 0.5, 0.16 + h * 0.5, cz, t, h, pitD - t, colCurb, { groundY: 0.16 });
      // Dark mulch soil bed inside pit
      mbS.addBox(cx, 0.19, cz, pitW - t, 0.06, pitD - t, colSoil, { groundY: 0.16 });
      // Sculpted tree
      mbT.addTreeCluster(cx, 0.21, cz, 1, 0.0, height, colBark, foliageCol, {
        seed,
        trunkSegs: 8,
        canopyLatSegs: 7,
        canopyLonSegs: 9,
        groundY: 0.16,
      });
    };

    // North sidewalk tree pits (Z = -6.8, strictly on 0.16m banqueta away from entrance_main X in [-4, 4] and driveways ±19.5)
    const northTrees = [
      [-24.8, -6.8, 7.6, colJacaranda, 6901],
      [-12.6, -6.8, 8.2, colPrimavera, 6902],
      [-6.8, -6.8, 7.4, colFoliage, 6903],
      [6.8, -6.8, 7.8, colJacaranda, 6904],
      [12.6, -6.8, 8.4, colPrimavera, 6905],
      [24.8, -6.8, 7.5, colFoliage, 6906],
    ];
    for (const [x, z, h, col, seed] of northTrees) {
      addTreePitAndTree(x, z, 2.0, 2.0, h, col, seed);
    }

    // South sidewalk tree pits (Z = +12.8, strictly on 0.16m banqueta)
    const southTrees = [
      [-24.6, 12.8, 7.9, colPrimavera, 6911],
      [-11.8, 12.8, 8.4, colJacaranda, 6912],
      [-5.2, 12.8, 7.3, colFoliage, 6913],
      [5.2, 12.8, 8.0, colPrimavera, 6914],
      [11.8, 12.8, 8.2, colJacaranda, 6915],
      [24.6, 12.8, 7.6, colFoliage, 6916],
    ];
    for (const [x, z, h, col, seed] of southTrees) {
      addTreePitAndTree(x, z, 2.0, 2.0, h, col, seed);
    }

    // Central camellon median tree planters (Z = +3.0, strictly on raised 0.16m median)
    const medianTrees = [
      [-19.0, 3.0, 8.8, colJacaranda, 6921],
      [-10.5, 3.0, 9.2, colPrimavera, 6922],
      [-1.5, 3.0, 8.5, colJacaranda, 6923],
      [7.5, 3.0, 9.0, colPrimavera, 6924],
      [16.5, 3.0, 8.6, colJacaranda, 6925],
    ];
    for (const [x, z, h, col, seed] of medianTrees) {
      addTreePitAndTree(x, z, 1.8, 1.7, h, col, seed);
    }

    // Low sculpted jade shrubs inside camellon median beds
    const mbShrub = poolTree.get(1600);
    for (let x = -22.5; x <= 22.5; x += 2.6) {
      if (medianTrees.some(([tx]) => Math.abs(tx - x) < 1.35)) continue;
      mbShrub.addSphere(x, 0.42, 3.0, 0.68, 0.38, 0.56, 6, 8, shadeColor(colJade, 0.92 + 0.14 * ((Math.round(x) & 1))), { groundY: 0.16 });
    }

    // Rear perimeter accent trees on North and South sidewalks
    for (const [x, z, seed] of [[-22, -41.0, 6931], [0, -41.0, 6932], [22, -41.0, 6933], [-22, 41.0, 6934], [0, 41.0, 6935], [22, 41.0, 6936]]) {
      addTreePitAndTree(x, z, 1.8, 1.6, 6.8, seed % 2 === 0 ? colJacaranda : colPrimavera, seed);
    }

    const nodeIdx = scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index });
    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", nodeIdx);
  }

  // =========================================================================
  // 5. entrance_main (TRUE OPEN walkable portal on +Z facade at localX=0, localZ=-10.0)
  //    Opening: width 4.2m (X in [-2.1, +2.1]), height 4.4m (Y in [0.16, 4.56]),
  //             hollow vestibule depth 6.2m (Z = -10.0 to -16.2)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matStucco, "entrance_main_stone");
    const poolTerra = createPrimPool(grp, matTerracotta, "entrance_main_floor_wood");
    const poolMetal = createPrimPool(grp, matMetal, "entrance_main_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "entrance_main_glass");
    const poolOled = createPrimPool(grp, matWarmAmber, "entrance_main_amber_lights");

    const zFront = -10.0;
    const zBack = -16.2; // 6.2m deep hollow walkable vestibule!
    const halfW = 2.1; // 4.2m wide clear opening!
    const yFloor = 0.16;
    const yCeil = 4.56; // 4.4m tall clear opening!
    const midZ = (zFront + zBack) * 0.5;
    const depth = zFront - zBack; // 6.2m

    // Interior lobby floor (travertine & terracotta border)
    poolStone.get(40).addBox(0, yFloor - 0.02, midZ, halfW * 2 + 0.8, 0.08, depth + 0.2, colIvory, { groundY: 0.0 });
    poolTerra.get(40).addBox(0, yFloor + 0.025, midZ, halfW * 1.4, 0.015, depth - 0.4, shadeColor(colSand, 0.96), { groundY: 0.0 });

    // Hollow vestibule interior side walls (left X = -2.1 - wallT/2, right X = +2.1 + wallT/2)
    poolStone.get(80).addBox(-halfW - 0.25, (yFloor + yCeil) * 0.5, midZ, 0.5, yCeil - yFloor, depth, colCream, { groundY: 0.0 });
    poolStone.get(80).addBox(halfW + 0.25, (yFloor + yCeil) * 0.5, midZ, 0.5, yCeil - yFloor, depth, colCream, { groundY: 0.0 });
    // Interior parota wood wainscot paneling along lobby side walls
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const pz = zFront - 0.85 - i * 1.45;
        poolTerra.get(60).addBox(sx * (halfW - 0.03), yFloor + 1.05, pz, 0.06, 1.9, 1.15, colParota, { groundY: 0.0 });
        // Warm recessed wall sconce
        poolOled.get(40).addBox(sx * (halfW - 0.06), yFloor + 2.55, pz, 0.08, 0.34, 0.14, colAmber, { groundY: 0.0 });
      }
    }

    // Back lobby wall at Z = -16.2 (6.2m inside!) with warm backlit reception backdrop
    poolStone.get(40).addBox(0, (yFloor + yCeil + 0.4) * 0.5, zBack - 0.25, halfW * 2 + 1.0, yCeil - yFloor + 0.4, 0.5, colSand, { groundY: 0.0 });
    poolTerra.get(40).addBox(0, yFloor + 2.2, zBack + 0.06, 3.2, 2.4, 0.08, colParota, { groundY: 0.0 });
    // Reception desk far inside the hollow vestibule
    poolTerra.get(40).addBox(0, yFloor + 0.52, zBack + 1.35, 2.4, 1.04, 0.72, colParota, { groundY: 0.0 });
    poolStone.get(40).addBox(0, yFloor + 1.06, zBack + 1.35, 2.52, 0.07, 0.8, colIvory, { groundY: 0.0 });

    // Vestibule ceiling + coffered warm-amber cove lighting
    poolStone.get(40).addBox(0, yCeil + 0.25, midZ, halfW * 2 + 1.0, 0.5, depth + 0.4, colIvory, { groundY: 0.0 });
    for (let i = 0; i < 3; i++) {
      const cz = zFront - 1.1 - i * 1.9;
      poolOled.get(40).addBox(0, yCeil - 0.04, cz, 2.6, 0.08, 0.55, colAmber, { groundY: 0.0 });
    }

    // Sculpted stone jamb pilasters framing the OPEN +Z doorway at X = ±2.1, Z = -10.0
    for (const sx of [-1, 1]) {
      const px = sx * (halfW + 0.34);
      poolStone.get(80).addBox(px, yFloor + 0.28, zFront + 0.16, 0.78, 0.56, 0.68, shadeColor(colSand, 0.88), { groundY: 0.0 });
      poolStone.get(80).addBox(px, yFloor + 2.25, zFront + 0.12, 0.66, 3.6, 0.58, colIvory, { groundY: 0.0 });
      poolStone.get(80).addBox(px, yCeil + 0.1, zFront + 0.18, 0.82, 0.36, 0.72, shadeColor(colCream, 1.04), { groundY: 0.0 });
      // Side bronze door frame trim (leaves full 4.2m width open!)
      poolMetal.get(40).addBox(sx * (halfW + 0.02), yFloor + 2.2, zFront, 0.09, 4.4, 0.24, colBronze, { groundY: 0.0 });
    }

    // Upper transom lintel ABOVE Y = 4.56 (does NOT block doorway!)
    poolStone.get(80).addBox(0, yCeil + 0.45, zFront + 0.12, halfW * 2 + 1.8, 0.9, 0.65, colIvory, { groundY: 0.0 });
    poolGlass.get(40).addBox(0, yCeil + 0.38, zFront - 0.18, halfW * 2, 0.62, 0.06, colGlassWarm, { groundY: 0.0 });

    // Projecting architectural marquee canopy above the doorway (Y = 4.65)
    poolMetal.get(80).addBox(0, yCeil + 0.22, zFront + 1.35, 5.6, 0.28, 2.7, colCharcoal, { groundY: 0.0 });
    poolMetal.get(80).addBox(0, yCeil + 0.38, zFront + 1.35, 5.76, 0.08, 2.86, colBronze, { groundY: 0.0 });
    // Warm amber soffit downlight strips under the marquee
    for (const lx of [-1.8, 0, 1.8]) {
      poolOled.get(40).addBox(lx, yCeil + 0.06, zFront + 1.35, 0.95, 0.05, 0.42, colAmber, { groundY: 0.0 });
    }
    // Suspension tie rods angled back to upper facade
    for (const sx of [-2.4, 2.4]) {
      poolMetal.get(40).addTube([[sx, yCeil + 0.36, zFront + 2.3], [sx, yCeil + 1.55, zFront + 0.1]], 0.032, 6, colBronze, { groundY: 0.0 });
    }

    const nodeIdx = scene.addNode({ name: "entrance_main", mesh: grp.index });
    nodeMap.set("entrance_main", nodeIdx);
  }

  // =========================================================================
  // 6. North_Facade_Block_Stepped (X in [-28, +28], Z in [-39, -10])
  //    Stepped 2-to-5-story Guadalajara architecture, split cleanly around entrance_main!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matStucco, "north_block_stucco");
    const poolTerra = createPrimPool(grp, matTerracotta, "north_block_terra_awnings");
    const poolIron = createPrimPool(grp, matMetal, "north_block_ironwork");
    const poolGlass = createPrimPool(grp, matGlass, "north_block_glazing");

    const zFront = -10.0;
    const zBack = -39.0;
    const zMid = (zFront + zBack) * 0.5;
    const dTotal = zFront - zBack; // 29m

    // --- A) West Wing (X in [-28, -9], stepped 3 stories ~10.8m front, 2 stories rear terrace) ---
    {
      const wX = 19.0;
      const cx = -18.5;
      // Ground + 2nd + 3rd floor solid mass
      poolWall.get(80).addBox(cx, 5.4, zMid + 4.5, wX, 10.8, 20.0, colCream, { groundY: 0.0 });
      // Stepped rear 2-story mass
      poolWall.get(80).addBox(cx, 3.6, -34.5, wX, 7.2, 9.0, shadeColor(colCream, 0.94), { groundY: 0.0 });
      // Terracotta brick ground-floor rusticated base band
      poolTerra.get(40).addBox(cx, 2.0, zFront - 0.12, wX, 4.0, 0.35, colTerra, { groundY: 0.0 });
      // Molded cornice profile wrapping top of West wing
      poolWall.get(160).addCorniceProfile(cx, 10.45, zFront - 0.2, wX + 0.3, 0.42, null, colIvory, {
        height: 0.5,
        zOffset: 0.2,
        groundY: 0.0,
      });
      // Ground floor storefront bays (skip driveway zone X = -19.5)
      for (const sx of [-24.5, -13.0]) {
        addStorefrontBay(poolWall, poolGlass, poolIron, poolTerra, sx, 0.16, zFront, 4.6, 3.6, 1, colIvory, colGlassWarm, colCharcoal, colAwningTerra);
      }
      // Upper floor recessed windows & wrought-iron balconies (+Z facing Av. Vallarta)
      for (const floorY of [5.8, 8.85]) {
        for (let i = 0; i < 4; i++) {
          const wx = -25.4 + i * 4.6;
          addWindowBay(poolWall, poolGlass, poolIron, wx, floorY, zFront, 1.9, 2.25, 1, {
            balcony: floorY < 7.0 || i % 2 === 1,
            trimColor: colIvory,
            frameColor: colCharcoal,
            glassColor: colGlassWarm,
          });
        }
      }
      // West side Juan Palomar facade windows
      for (const floorY of [5.8, 8.85]) {
        for (let iz = 0; iz < 3; iz++) {
          const wz = -14.0 - iz * 5.2;
          poolGlass.get(40).addBox(-28.05, floorY, wz, 0.12, 2.0, 1.7, colGlassWarm, { groundY: 0.0 });
          poolWall.get(40).addBox(-28.12, floorY - 1.05, wz, 0.28, 0.14, 1.95, colIvory, { groundY: 0.0 });
        }
      }
    }

    // --- B) Central Landmark Tower (X in [-9, +9], 5 stories ~16.8m with setback on floor 5!) ---
    // CRITICAL: Ground floor front wall is SPLIT into LEFT (X in [-9, -2.1]) and RIGHT (X in [+2.1, +9])
    //           so entrance_main (X in [-2.1, +2.1], Y in [0.16, 4.56], Z in [-10.0, -16.2]) is 100% OPEN!
    {
      // Ground floor LEFT mass (X in [-9.0, -2.1], Z in [-10.0, -39.0])
      poolWall.get(80).addBox(-5.55, 2.38, zMid, 6.9, 4.76, dTotal, colSand, { groundY: 0.0 });
      // Ground floor RIGHT mass (X in [+2.1, +9.0], Z in [-10.0, -39.0])
      poolWall.get(80).addBox(5.55, 2.38, zMid, 6.9, 4.76, dTotal, colSand, { groundY: 0.0 });
      // Ground floor REAR behind the 6.2m deep hollow vestibule (X in [-2.1, +2.1], Z in [-16.2, -39.0])
      poolWall.get(80).addBox(0, 2.38, -27.6, 4.2, 4.76, 22.8, colSand, { groundY: 0.0 });

      // Upper floors 2-4 (Y in [4.76, 13.8], full width X in [-9, +9], Z in [-10.0, -39.0])
      poolWall.get(80).addBox(0, 9.28, zMid, 18.0, 9.04, dTotal, colIvory, { groundY: 0.0 });
      // Floor 5 stepped setback penthouse (X in [-7.6, +7.6], Z in [-12.0, -36.5], Y in [13.8, 16.8])
      poolWall.get(80).addBox(0, 15.3, -24.25, 15.2, 3.0, 24.5, colCream, { groundY: 0.0 });

      // Molded horizontal cornices above ground, floor 4, and floor 5
      poolWall.get(160).addCorniceProfile(0, 4.72, zFront - 0.1, 18.3, 0.36, null, colIvory, {
        height: 0.42,
        zOffset: 0.15,
        groundY: 0.0,
      });
      poolWall.get(160).addCorniceProfile(0, 13.45, zFront - 0.1, 18.4, 0.48, null, colSand, {
        height: 0.52,
        zOffset: 0.18,
        groundY: 0.0,
      });
      poolWall.get(160).addCorniceProfile(0, 16.45, -12.1, 15.5, 0.42, null, colTerra, {
        height: 0.46,
        zOffset: 0.18,
        groundY: 0.0,
      });

      // Ground-floor storefront bays flanking entrance_main
      addStorefrontBay(poolWall, poolGlass, poolIron, poolTerra, -5.8, 0.16, zFront, 4.2, 3.6, 1, colIvory, colGlassWarm, colCharcoal, colAwningJade);
      addStorefrontBay(poolWall, poolGlass, poolIron, poolTerra, 5.8, 0.16, zFront, 4.2, 3.6, 1, colIvory, colGlassWarm, colCharcoal, colAwningJade);

      // Upper floor recessed windows & balconies on Central Tower (+Z facade)
      for (const floorY of [6.4, 9.3, 12.1]) {
        for (let i = 0; i < 5; i++) {
          const wx = -6.8 + i * 3.4;
          addWindowBay(poolWall, poolGlass, poolIron, wx, floorY, zFront, 1.85, 2.15, 1, {
            balcony: i === 2 || floorY === 6.4,
            trimColor: colSand,
            frameColor: colCharcoal,
            glassColor: colGlassWarm,
          });
        }
      }
      // Floor 5 penthouse recessed windows
      for (let i = 0; i < 4; i++) {
        const wx = -4.95 + i * 3.3;
        addWindowBay(poolWall, poolGlass, poolIron, wx, 15.15, -12.0, 2.1, 1.9, 1, {
          balcony: false,
          trimColor: colIvory,
          frameColor: colBronze,
          glassColor: colGlassWarm,
        });
      }
    }

    // --- C) East Wing (X in [+9, +28], 4 stories ~13.4m front with colonnaded portales arcade!) ---
    {
      const wX = 19.0;
      const cx = 18.5;
      // Ground floor recessed behind arcade (Z in [-12.2, -39.0])
      poolWall.get(80).addBox(cx, 2.2, -25.6, wX, 4.4, 26.8, colCream, { groundY: 0.0 });
      // Classical Guadalajara ground-floor arcade (portales) along +Z front
      poolWall.get(400).addArcadeRow(cx, 0.16, zFront - 0.5, 4, 4.6, 4.24, 1.0, 0.65, colSand, {
        segs: 12,
        groundY: 0.0,
        keystone: true,
      });
      // Upper floors 2-4 mass (Z in [-10.0, -34.0])
      poolWall.get(80).addBox(cx, 8.9, -22.0, wX, 9.0, 24.0, colSand, { groundY: 0.0 });
      // Rear stepped 2-story mass
      poolWall.get(80).addBox(cx, 5.4, -36.5, wX, 10.8, 5.0, shadeColor(colSand, 0.94), { groundY: 0.0 });

      // Cornice wrapping top
      poolWall.get(160).addCorniceProfile(cx, 13.05, zFront - 0.2, wX + 0.3, 0.46, null, colIvory, {
        height: 0.52,
        zOffset: 0.2,
        groundY: 0.0,
      });

      // Upper floor recessed windows & wrought-iron balconies
      for (const floorY of [6.1, 9.0, 11.8]) {
        for (let i = 0; i < 4; i++) {
          const wx = 11.6 + i * 4.6;
          addWindowBay(poolWall, poolGlass, poolIron, wx, floorY, zFront, 1.9, 2.15, 1, {
            balcony: floorY < 10.0 && i % 2 === 0,
            trimColor: colIvory,
            frameColor: colCharcoal,
            glassColor: colGlassWarm,
          });
        }
      }
      // East side facade windows
      for (const floorY of [6.1, 9.0, 11.8]) {
        for (let iz = 0; iz < 3; iz++) {
          const wz = -14.0 - iz * 5.6;
          poolGlass.get(40).addBox(28.05, floorY, wz, 0.12, 2.0, 1.7, colGlassWarm, { groundY: 0.0 });
          poolWall.get(40).addBox(28.12, floorY - 1.05, wz, 0.28, 0.14, 1.95, colIvory, { groundY: 0.0 });
        }
      }
    }

    const nodeIdx = scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index });
    nodeMap.set("North_Facade_Block_Stepped", nodeIdx);
  }

  // =========================================================================
  // 7. South_Facade_Block_Stepped (X in [-28, +28], Z in [+16, +39], facing -Z onto Av. Vallarta)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matStucco, "south_block_stucco");
    const poolTerra = createPrimPool(grp, matTerracotta, "south_block_terra_awnings");
    const poolIron = createPrimPool(grp, matMetal, "south_block_ironwork");
    const poolGlass = createPrimPool(grp, matGlass, "south_block_glazing");

    const zFront = 16.0; // Facing -Z onto Av. Vallarta

    // --- A) West Pavilion (X in [-28, -9], 3 stories ~10.8m) ---
    {
      const cx = -18.5;
      const wX = 19.0;
      poolWall.get(80).addBox(cx, 5.4, 27.5, wX, 10.8, 23.0, colSand, { groundY: 0.0 });
      poolWall.get(160).addCorniceProfile(cx, 10.45, zFront + 0.2, wX + 0.3, 0.42, null, colIvory, {
        height: 0.5,
        yaw: Math.PI,
        zOffset: 0.2,
        groundY: 0.0,
      });
      for (const sx of [-24.5, -12.5]) {
        addStorefrontBay(poolWall, poolGlass, poolIron, poolTerra, sx, 0.16, zFront, 4.6, 3.6, -1, colIvory, colGlassWarm, colCharcoal, colAwningTerra);
      }
      for (const floorY of [5.8, 8.8]) {
        for (let i = 0; i < 4; i++) {
          const wx = -25.4 + i * 4.6;
          addWindowBay(poolWall, poolGlass, poolIron, wx, floorY, zFront, 1.9, 2.2, -1, {
            balcony: floorY < 7.0,
            trimColor: colIvory,
            frameColor: colCharcoal,
            glassColor: colGlassWarm,
          });
        }
      }
    }

    // --- B) Center Plaza Commercial Building (X in [-9, +9], 4 stories ~14.2m with arcade!) ---
    {
      const cx = 0;
      const wX = 18.0;
      poolWall.get(80).addBox(cx, 2.2, 28.6, wX, 4.4, 20.8, colCream, { groundY: 0.0 });
      poolWall.get(400).addArcadeRow(cx, 0.16, zFront + 0.5, 4, 4.4, 4.24, 1.0, 0.62, colIvory, {
        segs: 12,
        yaw: Math.PI,
        groundY: 0.0,
        keystone: true,
      });
      poolWall.get(80).addBox(cx, 9.3, 27.5, wX, 9.8, 23.0, colIvory, { groundY: 0.0 });
      poolTerra.get(40).addBox(cx, 12.6, zFront - 0.04, wX + 0.12, 0.45, 0.16, colTerra, { groundY: 0.0 });
      poolWall.get(160).addCorniceProfile(cx, 13.85, zFront + 0.2, wX + 0.3, 0.46, null, colSand, {
        height: 0.52,
        yaw: Math.PI,
        zOffset: 0.2,
        groundY: 0.0,
      });
      for (const floorY of [6.3, 9.3, 12.2]) {
        for (let i = 0; i < 4; i++) {
          const wx = -6.3 + i * 4.2;
          addWindowBay(poolWall, poolGlass, poolIron, wx, floorY, zFront, 2.0, 2.15, -1, {
            balcony: i === 1 || i === 2,
            trimColor: colSand,
            frameColor: colCharcoal,
            glassColor: colGlassWarm,
          });
        }
      }
    }

    // --- C) East Building (X in [+9, +28], stepped 2-to-3 stories ~9.4m) ---
    {
      const cx = 18.5;
      const wX = 19.0;
      poolWall.get(80).addBox(cx, 4.7, 27.5, wX, 9.4, 23.0, colCream, { groundY: 0.0 });
      poolTerra.get(40).addBox(cx, 2.0, zFront + 0.12, wX, 4.0, 0.32, colTerra, { groundY: 0.0 });
      poolWall.get(160).addCorniceProfile(cx, 9.05, zFront + 0.2, wX + 0.3, 0.4, null, colIvory, {
        height: 0.48,
        yaw: Math.PI,
        zOffset: 0.2,
        groundY: 0.0,
      });
      for (const sx of [13.0, 24.5]) {
        addStorefrontBay(poolWall, poolGlass, poolIron, poolTerra, sx, 0.16, zFront, 4.6, 3.6, -1, colIvory, colGlassWarm, colCharcoal, colAwningJade);
      }
      for (let i = 0; i < 4; i++) {
        const wx = 11.6 + i * 4.6;
        addWindowBay(poolWall, poolGlass, poolIron, wx, 6.2, zFront, 1.9, 2.2, -1, {
          balcony: i % 2 === 1,
          trimColor: colIvory,
          frameColor: colCharcoal,
          glassColor: colGlassWarm,
        });
      }
    }

    const nodeIdx = scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index });
    nodeMap.set("South_Facade_Block_Stepped", nodeIdx);
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (parapets, tile roofs, skylights, solar heaters, tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolWall = createPrimPool(grp, matStucco, "azotea_white_parapets");
    const poolTerra = createPrimPool(grp, matTerracotta, "azotea_terracotta_tiles");
    const poolMetal = createPrimPool(grp, matMetal, "azotea_hvac_tinacos_solar");
    const poolGlass = createPrimPool(grp, matGlass, "azotea_skylights");

    const addParapet = (cx, y0, cz, wX, dZ, h, colWall, colCap) => {
      const t = 0.28;
      const mbW = poolWall.get(160);
      const mbT = poolTerra.get(160);
      mbW.addBox(cx, y0 + h * 0.5, cz + dZ * 0.5 - t * 0.5, wX, h, t, colWall, { groundY: y0 });
      mbW.addBox(cx, y0 + h * 0.5, cz - dZ * 0.5 + t * 0.5, wX, h, t, colWall, { groundY: y0 });
      mbW.addBox(cx - wX * 0.5 + t * 0.5, y0 + h * 0.5, cz, t, h, dZ - t * 2, colWall, { groundY: y0 });
      mbW.addBox(cx + wX * 0.5 - t * 0.5, y0 + h * 0.5, cz, t, h, dZ - t * 2, colWall, { groundY: y0 });
      // Terracotta coping caps
      mbT.addBox(cx, y0 + h + 0.05, cz + dZ * 0.5 - t * 0.5, wX + 0.08, 0.1, t + 0.1, colCap, { groundY: y0 });
      mbT.addBox(cx, y0 + h + 0.05, cz - dZ * 0.5 + t * 0.5, wX + 0.08, 0.1, t + 0.1, colCap, { groundY: y0 });
      mbT.addBox(cx - wX * 0.5 + t * 0.5, y0 + h + 0.05, cz, t + 0.1, 0.1, dZ, colCap, { groundY: y0 });
      mbT.addBox(cx + wX * 0.5 - t * 0.5, y0 + h + 0.05, cz, t + 0.1, 0.1, dZ, colCap, { groundY: y0 });
    };

    const addSkylight = (cx, y0, cz, wX, dZ, h) => {
      poolWall.get(40).addBox(cx, y0 + 0.18, cz, wX, 0.36, dZ, colIvory, { groundY: y0 });
      const mbG = poolGlass.get(40);
      const mbM = poolMetal.get(80);
      const hx = wX * 0.48;
      const hz = dZ * 0.48;
      mbG.addFlatQuad([cx - hx, y0 + 0.36, cz + hz], [cx + hx, y0 + 0.36, cz + hz], [cx, y0 + 0.36 + h, cz], [cx, y0 + 0.36 + h, cz], colGlassWarm, { groundY: y0 });
      mbG.addFlatQuad([cx + hx, y0 + 0.36, cz - hz], [cx - hx, y0 + 0.36, cz - hz], [cx, y0 + 0.36 + h, cz], [cx, y0 + 0.36 + h, cz], colGlassWarm, { groundY: y0 });
      mbG.addFlatQuad([cx + hx, y0 + 0.36, cz + hz], [cx + hx, y0 + 0.36, cz - hz], [cx, y0 + 0.36 + h, cz], [cx, y0 + 0.36 + h, cz], colGlassWarm, { groundY: y0 });
      mbG.addFlatQuad([cx - hx, y0 + 0.36, cz - hz], [cx - hx, y0 + 0.36, cz + hz], [cx, y0 + 0.36 + h, cz], [cx, y0 + 0.36 + h, cz], colGlassWarm, { groundY: y0 });
      mbM.addBox(cx, y0 + 0.36, cz, wX + 0.04, 0.06, dZ + 0.04, colCharcoal, { groundY: y0 });
    };

    // North West Wing azotea (Y = 10.8)
    addParapet(-18.5, 10.8, -20.0, 19.0, 20.0, 0.95, colIvory, colTerra);
    poolTerra.get(1800).addPitchedTileRoof(-18.5, 10.8, -11.6, 18.6, 1.35, 3.2, colTerra, {
      ridgeAlong: "x",
      overhang: 0.35,
      tilePitch: 0.48,
      maxCourses: 26,
      groundY: 10.8,
    });
    addSkylight(-18.5, 10.8, -20.0, 3.8, 3.2, 0.9);
    addSolarHeater(poolMetal, poolGlass, -23.5, 10.8, -23.0, 0, colCharcoal, colSolarTube);
    addSolarHeater(poolMetal, poolGlass, -13.5, 10.8, -23.0, 0, colCharcoal, colSolarTube);
    addTinaco(poolWall, poolMetal, -25.0, 10.8, -27.0, colConcrete, colTinaco);
    addTinaco(poolWall, poolMetal, -23.2, 10.8, -27.0, colConcrete, colTinaco);
    addScreenedHvac(poolMetal, poolTerra, -14.0, 10.8, -26.5, 2.8, 1.2, 1.5, colCharcoal, colParota);

    // North Central Tower azotea (Y = 16.8)
    addParapet(0, 16.8, -24.25, 15.2, 24.5, 0.85, colIvory, colTerra);
    addSkylight(0, 16.8, -20.5, 4.6, 3.8, 0.85);
    addScreenedHvac(poolMetal, poolTerra, -3.6, 16.8, -28.0, 3.2, 1.1, 1.7, colCharcoal, colParota);
    addScreenedHvac(poolMetal, poolTerra, 3.6, 16.8, -28.0, 3.2, 1.1, 1.7, colCharcoal, colParota);
    addSolarHeater(poolMetal, poolGlass, -3.5, 16.8, -16.0, 0, colCharcoal, colSolarTube);
    addSolarHeater(poolMetal, poolGlass, 3.5, 16.8, -16.0, 0, colCharcoal, colSolarTube);

    // North East Wing azotea (Y = 13.4)
    addParapet(18.5, 13.4, -22.0, 19.0, 24.0, 0.92, colIvory, colTerra);
    poolTerra.get(1800).addPitchedTileRoof(18.5, 13.4, -11.6, 18.6, 1.4, 3.2, colTerra, {
      ridgeAlong: "x",
      overhang: 0.35,
      tilePitch: 0.48,
      maxCourses: 26,
      groundY: 13.4,
    });
    addSkylight(18.5, 13.4, -22.0, 3.6, 3.6, 0.95);
    addTinaco(poolWall, poolMetal, 25.0, 13.4, -29.0, colConcrete, colTinaco);
    addTinaco(poolWall, poolMetal, 23.2, 13.4, -29.0, colConcrete, colTinaco);
    addSolarHeater(poolMetal, poolGlass, 13.5, 13.4, -26.0, 0, colCharcoal, colSolarTube);

    // South West Pavilion azotea (Y = 10.8)
    addParapet(-18.5, 10.8, 27.5, 19.0, 23.0, 0.9, colIvory, colTerra);
    poolTerra.get(1800).addPitchedTileRoof(-18.5, 10.8, 17.6, 18.6, 1.35, 3.2, colTerra, {
      ridgeAlong: "x",
      overhang: 0.35,
      tilePitch: 0.48,
      maxCourses: 26,
      groundY: 10.8,
    });
    addSkylight(-18.5, 10.8, 27.5, 3.8, 3.2, 0.85);
    addSolarHeater(poolMetal, poolGlass, -22.5, 10.8, 31.5, Math.PI, colCharcoal, colSolarTube);
    addTinaco(poolWall, poolMetal, -12.5, 10.8, 34.0, colConcrete, colTinaco);

    // South Center Building azotea (Y = 14.2)
    addParapet(0, 14.2, 27.5, 18.0, 23.0, 0.95, colIvory, colTerra);
    addSkylight(0, 14.2, 24.0, 4.2, 3.6, 0.95);
    addScreenedHvac(poolMetal, poolTerra, -3.4, 14.2, 31.5, 3.0, 1.25, 1.6, colCharcoal, colParota);
    addScreenedHvac(poolMetal, poolTerra, 3.4, 14.2, 31.5, 3.0, 1.25, 1.6, colCharcoal, colParota);
    addSolarHeater(poolMetal, poolGlass, 0, 14.2, 19.5, Math.PI, colCharcoal, colSolarTube);

    // South East Building azotea (Y = 9.4)
    addParapet(18.5, 9.4, 27.5, 19.0, 23.0, 0.88, colIvory, colTerra);
    poolTerra.get(1800).addPitchedTileRoof(18.5, 9.4, 17.6, 18.6, 1.25, 3.2, colTerra, {
      ridgeAlong: "x",
      overhang: 0.35,
      tilePitch: 0.48,
      maxCourses: 26,
      groundY: 9.4,
    });
    addTinaco(poolWall, poolMetal, 24.5, 9.4, 33.5, colConcrete, colTinaco);
    addTinaco(poolWall, poolMetal, 22.7, 9.4, 33.5, colConcrete, colTinaco);
    addSolarHeater(poolMetal, poolGlass, 13.5, 9.4, 31.0, Math.PI, colCharcoal, colSolarTube);

    const nodeIdx = scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index });
    nodeMap.set("Terracotta_White_Azoteas_Parapets", nodeIdx);
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (lamps, bollards, benches, street signs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matMetal, "street_poles_bollards");
    const poolWood = createPrimPool(grp, matTerracotta, "street_benches_planters");
    const poolSign = createPrimPool(grp, matBotanical, "street_sign_plaques");
    const poolLamp = createPrimPool(grp, matWarmAmber, "street_amber_oled_lamps");

    // North sidewalk streetlamps facing Av. Vallarta (+Z)
    for (const x of [-26.0, -15.5, -4.5, 4.5, 15.5, 26.0]) {
      addStreetlamp(poolMetal, poolLamp, x, 0.16, -5.65, 1, colCharcoal, colAmber);
    }
    // South sidewalk streetlamps facing Av. Vallarta (-Z)
    for (const x of [-26.0, -15.5, -4.5, 4.5, 15.5, 26.0]) {
      addStreetlamp(poolMetal, poolLamp, x, 0.16, 11.65, -1, colCharcoal, colAmber);
    }
    // Central camellon median double-arm boulevard standards
    for (const x of [-15.0, 0.0, 15.0]) {
      addStreetlamp(poolMetal, poolLamp, x, 0.16, 3.0, 1, colCharcoal, colAmber);
      addStreetlamp(poolMetal, poolLamp, x, 0.16, 3.0, -1, colCharcoal, colAmber);
    }

    // Cast-iron protective bollards along both sidewalk corners & entrance forecourt
    const mbBol = poolMetal.get(800);
    const mbCap = poolLamp.get(200);
    const bollardPts = [
      // North west corner
      [-29.6, -5.55], [-28.8, -5.55], [-27.6, -5.55],
      // North east corner
      [27.6, -5.55], [28.8, -5.55], [29.6, -5.55],
      // Entrance main forecourt bollards (outside 4.2m doorway clear zone!)
      [-3.4, -5.6], [-2.5, -5.6], [2.5, -5.6], [3.4, -5.6],
      // South corners
      [-29.6, 11.55], [-28.8, 11.55], [28.8, 11.55], [29.6, 11.55],
      // Camellon ends
      [-24.8, 2.15], [-24.8, 3.85], [24.8, 2.15], [24.8, 3.85],
    ];
    for (const [bx, bz] of bollardPts) {
      mbBol.addCylinder(bx, 0.16, bz, 0.088, 0.075, 0.86, 8, colCharcoal, { groundY: 0.16 });
      mbCap.addRing(bx, 0.88, bz, 0.074, 0.084, 0.06, 8, colAmber, { groundY: 0.16 });
    }

    // Parota wood & iron benches on North and South sidewalks
    for (const [bx, bz, fz] of [
      [-9.8, -8.8, 1], [9.8, -8.8, 1],
      [-9.2, 14.8, -1], [9.2, 14.8, -1],
    ]) {
      addBench(poolWood, poolMetal, bx, 0.16, bz, fz, colParota, colCharcoal);
    }

    // Guadalajara street-name sign posts (Av. Vallarta / Juan Palomar y Arias)
    for (const [sx, sz] of [[-29.2, -6.2], [29.2, 12.2]]) {
      poolMetal.get(60).addCylinder(sx, 0.16, sz, 0.055, 0.05, 3.2, 8, colCharcoal, { groundY: 0.16 });
      poolSign.get(60).addBox(sx + 0.35, 3.12, sz, 0.92, 0.24, 0.05, colJade, { groundY: 0.16 });
      poolSign.get(60).addBox(sx, 2.86, sz + 0.35, 0.05, 0.24, 0.92, colJade, { groundY: 0.16 });
    }

    // Pedestrian crosswalk amber signal masts at West & East intersections
    for (const [sx, sz] of [[-29.8, -5.9], [29.8, -5.9], [-29.8, 11.9], [29.8, 11.9]]) {
      poolMetal.get(80).addCylinder(sx, 0.16, sz, 0.07, 0.06, 3.6, 8, colCharcoal, { groundY: 0.16 });
      poolMetal.get(40).addBox(sx, 3.35, sz, 0.24, 0.54, 0.24, colCharcoal, { groundY: 0.16 });
      poolLamp.get(40).addBox(sx, 3.45, sz + (sz < 0 ? 0.13 : -0.13), 0.14, 0.14, 0.03, colAmber, { groundY: 0.16 });
    }

    const nodeIdx = scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index });
    nodeMap.set("Streetlamps_Bollards_Signage", nodeIdx);
  }

  // Root node (NO mesh, lists all required non-root parts + entrance_main)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const expectedChildren = entry.requiredParts.filter((p) => p !== rootName);
  if (!expectedChildren.includes("entrance_main")) {
    expectedChildren.push("entrance_main");
  }
  const childNodeIndices = expectedChildren.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) {
      throw new Error(`Missing required child node: ${name}`);
    }
    return idx;
  });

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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...expectedChildren],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: -10.0,
        widthM: 4.2,
        heightM: 4.4,
        hollowDepthM: 6.2,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `[OK] ${entry.id} -> ${entry.glbFile} | tris=${stats.triangles} | kb=${stats.kb} | nodes=${stats.nodes} | bboxY=[${stats.bboxMin[1]}, ${stats.bboxMax[1]}]`
  );
}

buildC69();
