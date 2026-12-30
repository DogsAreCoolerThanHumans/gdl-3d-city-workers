#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C94
 * Vallarta San Jorge Corredor Av Mexico Poniente (Guadalajara, Jalisco)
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
const SHARD_ID = "C94";
const BUILDER_NAME = "build_C94.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Mexico";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = items.find((s) => s && s.id === id);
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

function makeRng(seed) {
  let state = (Math.floor(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addBeveledBox(pool, cx, y0, cz, sx, sy, sz, bevel, rgba, opts = {}) {
  const mb = pool.get(180);
  const b = Math.min(bevel, sx * 0.15, sz * 0.15, sy * 0.45);
  mb.addBox(cx, y0 + (sy - b) * 0.5, cz, sx, sy - b, sz, rgba, {
    ...opts,
    skipBottom: opts.skipBottom ?? true,
  });
  const topY0 = y0 + sy - b;
  const hx0 = sx * 0.5;
  const hz0 = sz * 0.5;
  const hx1 = hx0 - b;
  const hz1 = hz0 - b;
  const cTop = shadeColor(rgba, 1.03);
  const cBev = shadeColor(rgba, 0.94);

  const p0 = [cx - hx0, topY0, cz + hz0];
  const p1 = [cx + hx0, topY0, cz + hz0];
  const p2 = [cx + hx0, topY0, cz - hz0];
  const p3 = [cx - hx0, topY0, cz - hz0];
  const q0 = [cx - hx1, y0 + sy, cz + hz1];
  const q1 = [cx + hx1, y0 + sy, cz + hz1];
  const q2 = [cx + hx1, y0 + sy, cz - hz1];
  const q3 = [cx - hx1, y0 + sy, cz - hz1];

  mb.addFlatQuad(p0, p1, q1, q0, cBev, opts);
  mb.addFlatQuad(p1, p2, q2, q1, cBev, opts);
  mb.addFlatQuad(p2, p3, q3, q2, cBev, opts);
  mb.addFlatQuad(p3, p0, q0, q3, cBev, opts);
  mb.addFlatQuad(q0, q1, q2, q3, cTop, opts);
}

function addWindowBay(poolMasonry, poolGlass, poolIron, cx, y0, cz, width, height, normalZ, cols, trimCol, glassCol, ironCol, opts = {}) {
  const depth = 0.28;
  const fz = cz + normalZ * 0.04;
  const glassZ = cz - normalZ * 0.10;
  const mbM = poolMasonry.get(220);
  const mbG = poolGlass.get(120);
  const mbI = poolIron.get(160);

  // Recessed sill & lintel
  mbM.addBox(cx, y0 - 0.07, cz + normalZ * 0.12, width + 0.30, 0.14, depth + 0.16, shadeColor(trimCol, 1.04), opts);
  mbM.addBox(cx, y0 + height + 0.08, cz + normalZ * 0.11, width + 0.34, 0.16, depth + 0.14, shadeColor(trimCol, 1.06), opts);
  // Left & right jambs
  const jw = 0.14;
  mbM.addBox(cx - width * 0.5 - jw * 0.5, y0 + height * 0.5, cz + normalZ * 0.06, jw, height, depth, trimCol, opts);
  mbM.addBox(cx + width * 0.5 + jw * 0.5, y0 + height * 0.5, cz + normalZ * 0.06, jw, height, depth, trimCol, opts);

  // Recessed glass pane
  mbG.addBox(cx, y0 + height * 0.5, glassZ, width - 0.04, height - 0.04, 0.06, glassCol, opts);

  // Mullions & transom bar
  const nCols = Math.max(1, cols);
  for (let c = 0; c <= nCols; c++) {
    const mx = cx - width * 0.5 + (width * c) / nCols;
    mbI.addBox(mx, y0 + height * 0.5, fz - normalZ * 0.08, 0.055, height, 0.08, ironCol, opts);
  }
  mbI.addBox(cx, y0 + height * 0.66, fz - normalZ * 0.08, width, 0.055, 0.08, ironCol, opts);
  mbI.addBox(cx, y0 + 0.04, fz - normalZ * 0.08, width, 0.06, 0.09, ironCol, opts);
  mbI.addBox(cx, y0 + height - 0.04, fz - normalZ * 0.08, width, 0.06, 0.09, ironCol, opts);
}

function addBalcony(poolMasonry, poolIron, cx, y0, cz, width, proj, normalZ, slabCol, ironCol, opts = {}) {
  const mbM = poolMasonry.get(200);
  const mbI = poolIron.get(520);
  const zMid = cz + normalZ * (proj * 0.5);
  const zFront = cz + normalZ * (proj - 0.05);

  // Molded balcony slab + underside brackets
  mbM.addBox(cx, y0 - 0.11, zMid, width + 0.24, 0.22, proj + 0.08, shadeColor(slabCol, 0.96), opts);
  const nBr = Math.max(2, Math.round(width / 1.4) + 1);
  for (let i = 0; i < nBr; i++) {
    const bx = cx - width * 0.44 + (width * 0.88 * i) / (nBr - 1);
    mbM.addBox(bx, y0 - 0.34, cz + normalZ * (proj * 0.42), 0.14, 0.28, proj * 0.72, shadeColor(slabCol, 0.86), opts);
  }

  // Wrought-iron railing top & bottom rails + vertical balusters + decorative ring band
  const rH = 1.02;
  mbI.addBox(cx, y0 + rH, zFront, width, 0.065, 0.065, ironCol, opts);
  mbI.addBox(cx, y0 + 0.16, zFront, width, 0.045, 0.05, ironCol, opts);
  mbI.addBox(cx, y0 + rH - 0.18, zFront, width, 0.04, 0.045, ironCol, opts);

  // Side rails
  for (const sx of [-1, 1]) {
    const px = cx + sx * (width * 0.5 - 0.03);
    mbI.addBox(px, y0 + rH, zMid, 0.06, 0.06, proj, ironCol, opts);
    mbI.addBox(px, y0 + 0.16, zMid, 0.045, 0.045, proj, ironCol, opts);
    mbI.addBox(px, y0 + rH * 0.5, zFront, 0.065, rH, 0.065, ironCol, opts);
  }

  const nBars = Math.max(6, Math.round(width / 0.22));
  for (let i = 0; i <= nBars; i++) {
    const bx = cx - width * 0.48 + (width * 0.96 * i) / nBars;
    mbI.addBox(bx, y0 + rH * 0.5, zFront, 0.032, rH, 0.032, ironCol, opts);
  }
  const nSide = Math.max(2, Math.round(proj / 0.28));
  for (const sx of [-1, 1]) {
    const px = cx + sx * (width * 0.5 - 0.03);
    for (let i = 1; i < nSide; i++) {
      const bz = cz + normalZ * ((proj * i) / nSide);
      mbI.addBox(px, y0 + rH * 0.5, bz, 0.03, rH, 0.03, ironCol, opts);
    }
  }
}

function addStreetLamp(poolMetal, poolOled, x, y0, z, height, armDirZ, metalCol, oledCol) {
  const mbM = poolMetal.get(520);
  const mbL = poolOled.get(220);

  // Stepped cast-iron pedestal base
  const baseProfile = [
    [0.24, 0.0],
    [0.24, 0.14],
    [0.19, 0.24],
    [0.16, 0.72],
    [0.12, 0.88],
    [0.095, 1.0],
    [0.075, height - 0.4],
    [0.11, height - 0.3],
    [0.08, height - 0.2],
  ];
  mbM.addLathe(x, y0, z, baseProfile, 10, metalCol, { groundY: 0.0 });

  // Curved bracket arm reaching toward roadway
  const armLen = armDirZ === 0 ? 0.0 : 1.05;
  if (armLen > 0) {
    const armPts = [
      [x, y0 + height - 0.48, z],
      [x, y0 + height - 0.12, z + armDirZ * (armLen * 0.35)],
      [x, y0 + height + 0.14, z + armDirZ * (armLen * 0.78)],
      [x, y0 + height + 0.06, z + armDirZ * armLen],
    ];
    mbM.addTube(armPts, 0.036, 7, metalCol, { groundY: 0.0 });
    // Decorative scroll brace
    const bracePts = [
      [x, y0 + height - 0.86, z],
      [x, y0 + height - 0.56, z + armDirZ * 0.32],
      [x, y0 + height - 0.16, z + armDirZ * 0.54],
    ];
    mbM.addTube(bracePts, 0.022, 6, metalCol, { groundY: 0.0 });
    // Lantern cap & glowing warm-amber globe
    const gz = z + armDirZ * armLen;
    mbM.addCylinder(x, y0 + height - 0.04, gz, 0.22, 0.08, 0.16, 10, metalCol, { groundY: 0.0 });
    mbL.addSphere(x, y0 + height - 0.20, gz, 0.18, 0.22, 0.18, 7, 10, oledCol, { groundY: 0.0 });
  } else {
    // Camellon double-arm pedestal lamp
    for (const dz of [-1, 1]) {
      const aPts = [
        [x, y0 + height - 0.45, z],
        [x, y0 + height + 0.06, z + dz * 0.45],
        [x, y0 + height + 0.12, z + dz * 0.90],
        [x, y0 + height - 0.02, z + dz * 1.05],
      ];
      mbM.addTube(aPts, 0.034, 7, metalCol, { groundY: 0.0 });
      const gz = z + dz * 1.05;
      mbM.addCylinder(x, y0 + height - 0.12, gz, 0.20, 0.07, 0.14, 10, metalCol, { groundY: 0.0 });
      mbL.addSphere(x, y0 + height - 0.27, gz, 0.16, 0.20, 0.16, 7, 10, oledCol, { groundY: 0.0 });
    }
    mbM.addSphere(x, y0 + height - 0.12, z, 0.09, 0.14, 0.09, 6, 8, metalCol, { groundY: 0.0 });
  }
}

function addSolarHeater(poolMetal, poolGlass, cx, y0, cz, frameCol, tankCol, tubeCol, yaw = 0) {
  const mbM = poolMetal.get(320);
  const mbG = poolGlass.get(240);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  // Angled support frame
  for (const lx of [-0.72, 0.72]) {
    const pBack = xform(lx, 0.62, -0.58);
    const pFront = xform(lx, 0.16, 0.68);
    mbM.addBox(pBack[0], pBack[1] * 0.5 + y0 * 0.5, pBack[2], 0.06, 1.24, 0.06, frameCol, { yaw });
    mbM.addBox(pFront[0], pFront[1] * 0.5 + y0 * 0.5, pFront[2], 0.06, 0.32, 0.06, frameCol, { yaw });
    mbM.addTube([pBack, pFront], 0.028, 6, frameCol);
  }
  // Cylindrical insulated storage tank
  const tL = xform(-0.92, 1.28, -0.52);
  const tR = xform(0.92, 1.28, -0.52);
  mbM.addTube([tL, tR], 0.24, 12, tankCol);
  // Vacuum collector tubes
  for (let i = 0; i < 8; i++) {
    const lx = -0.68 + (1.36 * i) / 7;
    const p0 = xform(lx, 1.18, -0.46);
    const p1 = xform(lx, 0.22, 0.66);
    mbG.addTube([p0, p1], 0.042, 6, tubeCol);
  }
}

function addTinaco(poolTank, poolMetal, cx, y0, cz, tankCol, lidCol, standCol) {
  const mbS = poolMetal.get(240);
  const mbT = poolTank.get(380);
  // Steel tripod/square masonry stand
  mbS.addBox(cx, y0 + 0.55, cz, 1.22, 0.08, 1.22, standCol);
  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-0.52, 0.52]) {
      mbS.addBox(cx + sx, y0 + 0.28, cz + sz, 0.08, 0.56, 0.08, standCol);
    }
  }
  // Ribbed water tank profile
  const prof = [
    [0.0, 0.0],
    [0.54, 0.0],
    [0.56, 0.14],
    [0.53, 0.28],
    [0.56, 0.42],
    [0.53, 0.56],
    [0.56, 0.72],
    [0.53, 0.90],
    [0.48, 1.08],
    [0.32, 1.20],
    [0.24, 1.24],
    [0.24, 1.32],
    [0.0, 1.32],
  ];
  mbT.addLathe(cx, y0 + 0.58, cz, prof, 12, tankCol);
  mbS.addCylinder(cx, y0 + 1.88, cz, 0.26, 0.25, 0.08, 10, lidCol);
}

function addScreenedHvac(poolMetal, poolTrim, cx, y0, cz, sx, sy, sz, trimCol, darkCol) {
  const mbM = poolMetal.get(360);
  const mbT = poolTrim.get(180);
  // Concrete housekeeping pad
  mbT.addBox(cx, y0 + 0.09, cz, sx + 0.4, 0.18, sz + 0.4, trimCol);
  // Twin condenser units
  const uW = (sx - 0.35) * 0.45;
  for (const ox of [-sx * 0.24, sx * 0.24]) {
    mbM.addBox(cx + ox, y0 + 0.18 + sy * 0.44, cz, uW, sy * 0.88, sz * 0.72, darkCol);
    mbM.addCylinder(cx + ox, y0 + 0.18 + sy * 0.88, cz, uW * 0.36, uW * 0.36, 0.09, 10, shadeColor(darkCol, 0.75));
  }
  // Louvered architectural screen fence
  const sh = sy + 0.32;
  for (let i = 0; i < 4; i++) {
    const ly = y0 + 0.34 + i * (sh * 0.21);
    mbT.addBox(cx, ly, cz + sz * 0.5, sx + 0.28, 0.11, 0.06, shadeColor(trimCol, 0.90));
    mbT.addBox(cx, ly, cz - sz * 0.5, sx + 0.28, 0.11, 0.06, shadeColor(trimCol, 0.90));
    mbT.addBox(cx + sx * 0.5 + 0.14, ly, cz, 0.06, 0.11, sz, shadeColor(trimCol, 0.88));
    mbT.addBox(cx - sx * 0.5 - 0.14, ly, cz, 0.06, 0.11, sz, shadeColor(trimCol, 0.88));
  }
  for (const px of [-sx * 0.5 - 0.14, sx * 0.5 + 0.14]) {
    for (const pz of [-sz * 0.5, sz * 0.5]) {
      mbM.addBox(cx + px, y0 + 0.18 + sh * 0.5, cz + pz, 0.09, sh, 0.09, darkCol);
    }
  }
}

function addBuildingBlock(
  poolMasonry,
  poolTrim,
  poolGlass,
  poolIron,
  poolOled,
  x0,
  x1,
  zFront,
  zBack,
  yBase,
  floors,
  floorH,
  wallCol,
  trimCol,
  glassCol,
  ironCol,
  oledCol,
  opts = {}
) {
  const normalZ = opts.normalZ ?? 1;
  const cx = (x0 + x1) * 0.5;
  const w = x1 - x0;
  const d = Math.abs(zBack - zFront);
  const cz = (zFront + zBack) * 0.5;
  const totalH = floors * floorH;
  const mbM = poolMasonry.get(900);
  const mbT = poolTrim.get(600);
  const mbO = poolOled.get(160);

  // Solid base mass (ground floor through top floor)
  if (opts.hasPortalHole) {
    // Split ground floor so entrance_main (X in [-1.85, +1.85], Y in [yBase, yBase + 4.05]) is 100% hollow & walkable!
    const holeHalfW = opts.holeHalfW ?? 1.85;
    const holeH = opts.holeH ?? 4.05;
    const vestDepth = opts.vestDepth ?? 6.2;
    const zVestBack = zFront - normalZ * vestDepth;

    // Left ground bay
    const lW = (cx - holeHalfW) - x0;
    mbM.addBox(x0 + lW * 0.5, yBase + holeH * 0.5, cz, lW, holeH, d, wallCol, { groundY: 0.0 });
    // Right ground bay
    const rW = x1 - (cx + holeHalfW);
    mbM.addBox(cx + holeHalfW + rW * 0.5, yBase + holeH * 0.5, cz, rW, holeH, d, wallCol, { groundY: 0.0 });
    // Rear core behind vestibule
    const rearD = Math.abs(zBack - zVestBack);
    const rearCz = (zBack + zVestBack) * 0.5;
    mbM.addBox(cx, yBase + holeH * 0.5, rearCz, holeHalfW * 2.02, holeH, rearD, wallCol, { groundY: 0.0 });
    // Upper mass strictly ABOVE the portal opening (yBase + holeH .. yBase + totalH)
    const upperH = totalH - holeH;
    mbM.addBox(cx, yBase + holeH + upperH * 0.5, cz, w, upperH, d, wallCol, { groundY: 0.0 });
  } else {
    mbM.addBox(cx, yBase + totalH * 0.5, cz, w, totalH, d, wallCol, { groundY: 0.0 });
  }

  // Granite / stone dado plinth along bottom of facade (skipping portal opening if present)
  const dadoH = 0.72;
  if (opts.hasPortalHole) {
    const holeHalfW = opts.holeHalfW ?? 1.85;
    const lW = (cx - holeHalfW) - x0;
    const rW = x1 - (cx + holeHalfW);
    mbT.addBox(x0 + lW * 0.5, yBase + dadoH * 0.5, zFront + normalZ * 0.05, lW, dadoH, 0.14, shadeColor(trimCol, 0.80), { groundY: 0.0 });
    mbT.addBox(cx + holeHalfW + rW * 0.5, yBase + dadoH * 0.5, zFront + normalZ * 0.05, rW, dadoH, 0.14, shadeColor(trimCol, 0.80), { groundY: 0.0 });
  } else {
    mbT.addBox(cx, yBase + dadoH * 0.5, zFront + normalZ * 0.05, w + 0.08, dadoH, 0.14, shadeColor(trimCol, 0.80), { groundY: 0.0 });
  }

  // Stepped classical floor belt courses & cornice wrap
  for (let f = 1; f < floors; f++) {
    const by = yBase + f * floorH;
    mbT.addBox(cx, by, zFront + normalZ * 0.12, w + 0.22, 0.22, 0.30, shadeColor(trimCol, 1.02));
  }
  mbT.addCorniceProfile(cx, yBase + totalH - 0.32, cz, w, 0.42, null, shadeColor(trimCol, 1.05), {
    wrapRect: [w, d],
    height: 0.48,
  });

  // Ground-floor recessed commercial storefront arcades
  const nBays = Math.max(2, Math.floor(w / 3.4));
  const bayW = w / nBays;
  for (let i = 0; i < nBays; i++) {
    const bx = x0 + (i + 0.5) * bayW;
    if (opts.hasPortalHole && Math.abs(bx - cx) < (opts.holeHalfW ?? 1.85) + bayW * 0.32) {
      continue;
    }
    // Storefront window & warm awning glow strip
    addWindowBay(poolMasonry, poolGlass, poolIron, bx, yBase + 0.78, zFront, Math.min(2.35, bayW - 0.85), 2.55, normalZ, 3, trimCol, glassCol, ironCol);
    // Warm amber architectural transom strip above storefront
    mbO.addBox(bx, yBase + 3.55, zFront + normalZ * 0.12, Math.min(2.2, bayW - 0.9), 0.10, 0.08, oledCol);
  }

  // Optional ground-floor colonnade arcade piers on select bays
  if (opts.arcade) {
    const mbArc = poolTrim.get(1600);
    mbArc.addArcadeRow(cx, yBase, zFront + normalZ * 1.15, Math.min(4, nBays), bayW, Math.min(4.1, floorH + 0.1), 0.52, 0.52, trimCol, {
      yaw: normalZ < 0 ? Math.PI : 0,
      segs: 12,
      keystone: true,
    });
  }

  // Upper floor recessed windows & alternating wrought-iron balconies
  for (let f = 1; f < floors; f++) {
    const wy = yBase + f * floorH + 0.72;
    const wh = floorH - 1.38;
    for (let i = 0; i < nBays; i++) {
      const bx = x0 + (i + 0.5) * bayW;
      const ww = Math.min(2.05, bayW - 1.15);
      addWindowBay(poolTrim, poolGlass, poolIron, bx, wy, zFront, ww, wh, normalZ, 2, trimCol, glassCol, ironCol);
      if (f >= 1 && (i + f) % 2 === 0 && !opts.noBalconies) {
        addBalcony(poolTrim, poolIron, bx, wy - 0.06, zFront, ww + 0.55, 0.78, normalZ, trimCol, ironCol);
      }
    }
  }

  // Pilasters dividing facade bays vertically
  for (let i = 0; i <= nBays; i++) {
    const px = x0 + i * bayW;
    if (opts.hasPortalHole && Math.abs(px - cx) < (opts.holeHalfW ?? 1.85) + 0.25) continue;
    mbT.addBox(px, yBase + totalH * 0.5, zFront + normalZ * 0.08, 0.28, totalH, 0.22, shadeColor(trimCol, 0.96));
  }

  // Rear & side articulation windows so shard looks finished from every azimuth
  const nSideBays = Math.max(2, Math.floor(d / 4.8));
  for (let f = 1; f < floors; f++) {
    const wy = yBase + f * floorH + 0.76;
    const wh = floorH - 1.48;
    for (let i = 0; i < nBays; i += 2) {
      const bx = x0 + (i + 0.5) * bayW;
      addWindowBay(poolTrim, poolGlass, poolIron, bx, wy, zBack, Math.min(1.85, bayW - 1.25), wh, -normalZ, 2, trimCol, glassCol, ironCol);
    }
  }
  for (const sx of [x0, x1]) {
    const dirX = sx === x0 ? -1 : 1;
    for (let f = 1; f < floors; f++) {
      const wy = yBase + f * floorH + 0.80;
      for (let j = 0; j < nSideBays; j++) {
        const bz = Math.min(zFront, zBack) + (j + 0.5) * (d / nSideBays);
        mbT.addBox(sx + dirX * 0.04, wy + 0.9, bz, 0.14, 1.85, 1.35, shadeColor(trimCol, 0.98));
        poolGlass.get(60).addBox(sx + dirX * 0.09, wy + 0.9, bz, 0.06, 1.60, 1.05, glassCol);
      }
    }
  }

  return { x0, x1, zFront, zBack, yRoof: yBase + totalH, floors };
}

function buildC94() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C94_Vallarta_San_Jorge_Corredor_Av_Mexico_Poniente");

  // Warm Zero-Blue Guadalajara PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Av_Mexico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Banqueta_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matMasonry = scene.addMaterial("Fachadas_Estuco_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Barro_Azoteas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.70,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Bronce_Luminarias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Arquitectonico", {
    baseColorFactor: [0.34, 0.28, 0.22, 1],
    metallicFactor: 0.25,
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
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.97, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette colors strictly anchored to WORK_QUEUE.json paletteHexes + warm Zero-Blue accents
  const colSand = hexToLinear("#E8DEC8");
  const colWarmStone = hexToLinear("#D6C5AA");
  const colTerracotta = hexToLinear("#B86B43");
  const colIvory = hexToLinear("#F2EFE9");
  const colSlate = hexToLinear("#4A4845");
  const colForest = hexToLinear("#2D6A4F");
  const colAsphalt = hexToLinear("#36322F");
  const colConcrete = hexToLinear("#CFC6B8");
  const colCurb = hexToLinear("#B9AFA0");
  const colTactile = hexToLinear("#E8A428");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colBronze = hexToLinear("#9A6B3E");
  const colIron = hexToLinear("#262220");
  const colParota = hexToLinear("#6B4226");
  const colSoil = hexToLinear("#3F2E22");
  const colPrimavera = hexToLinear("#E3A838");
  // Warm muted plum-lavender Jacaranda (R > B so strictly Zero-Blue compliant)
  const colJacaranda = hexToLinear("#8F5E7E");
  const colCanopyGreen = hexToLinear("#3F7D55");

  // Dimensions: 68m x 18m x 92m  =>  X in [-34, +34], Z in [-46, +46], Y from 0.000
  const Y_BANQ = 0.160;
  const Y_ROAD = 0.012;
  const Y_WALK = Y_ROAD + Y_BANQ; // 0.172 m

  const nodeMap = new Map();
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const roofBlocks = [];

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (includes Av. Mexico roadbed & camellon)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "av_mexico_road");
    const poolConc = createPrimPool(grp, matConcrete, "banqueta_016m_curbs");
    const poolMark = createPrimPool(grp, matWarmOled, "road_amber_markers");

    // Full parcel asphalt base anchored cleanly at Y = 0.0000
    poolRoad.get(64).addBox(0, Y_ROAD * 0.5, 0, 68.0, Y_ROAD, 92.0, colAsphalt, { groundY: 0.0 });

    // Subtle crowned Av. Mexico roadway lanes (Z in [-10, +10])
    const mbRoad = poolRoad.get(240);
    for (const dir of [-1, 1]) {
      mbRoad.addBox(0, Y_ROAD + 0.004, dir * 5.8, 68.0, 0.008, 8.4, shadeColor(colAsphalt, 0.96), { groundY: 0.0 });
    }

    // Zebra crosswalk stripes at West & East intersections + center dashed lane markings
    const mbConc = poolConc.get(900);
    for (const cx of [-29.0, 29.0]) {
      for (let z = -8.8; z <= 8.8; z += 1.4) {
        if (Math.abs(z) < 1.8) continue;
        mbConc.addBox(cx, Y_ROAD + 0.012, z, 2.8, 0.008, 0.55, colIvory, { groundY: 0.0 });
      }
    }
    const mbM = poolMark.get(200);
    for (let x = -24; x <= 24; x += 6) {
      mbM.addBox(x, Y_ROAD + 0.012, -5.8, 2.4, 0.008, 0.14, colAmber, { groundY: 0.0 });
      mbM.addBox(x, Y_ROAD + 0.012, 5.8, 2.4, 0.008, 0.14, colAmber, { groundY: 0.0 });
    }

    // Raised 0.16m Av. Mexico central camellon median (X in [-26.5, +26.5], Z in [-1.55, +1.55])
    addBeveledBox(poolConc, 0, Y_ROAD, 0, 53.0, Y_BANQ, 3.1, 0.08, colCurb, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      mbConc.addCylinder(sx * 26.5, Y_ROAD, 0, 1.55, 1.47, Y_BANQ, 14, colCurb, { groundY: 0.0 });
    }
    // Camellon inner turf bed
    poolConc.get(120).addBox(0, Y_WALK + 0.015, 0, 50.0, 0.03, 2.35, colForest, { groundY: 0.0 });

    // North Block 0.16m raised banqueta (X in [-30.5, +30.5], Z in [-43.0, -10.0])
    addBeveledBox(poolConc, 0, Y_ROAD, -26.5, 61.0, Y_BANQ, 33.0, 0.08, colConcrete, { groundY: 0.0 });
    // South Block 0.16m raised banqueta (X in [-30.5, +30.5], Z in [+10.0, +43.0])
    addBeveledBox(poolConc, 0, Y_ROAD, 26.5, 61.0, Y_BANQ, 33.0, 0.08, colConcrete, { groundY: 0.0 });

    // Decorative concrete expansion-joint paver bands along Av. Mexico front sidewalks
    for (const sz of [-1, 1]) {
      const zStrip = sz * 12.6;
      for (let x = -28; x <= 28; x += 2.8) {
        const mbP = poolConc.get(120);
        mbP.addBox(x, Y_WALK + 0.006, zStrip, 2.68, 0.012, 3.2, shadeColor(colConcrete, ((Math.round(x) & 1) ? 1.03 : 0.96)));
      }
      // Subtle warm stone edge band along curb line
      poolConc.get(80).addBox(0, Y_WALK + 0.008, sz * 10.25, 60.4, 0.014, 0.42, colWarmStone);
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({
      name: "Sidewalk_Banqueta_016m_BeveledCurb",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matConcrete, "ramp_concrete");
    const poolTac = createPrimPool(grp, matTerracotta, "ramp_tactile_domes");

    const cornerCoords = [
      // North block corners
      [-29.2, -10.0, 1], [29.2, -10.0, 1], [-29.2, -43.0, -1], [29.2, -43.0, -1],
      // South block corners
      [-29.2, 10.0, -1], [29.2, 10.0, -1], [-29.2, 43.0, 1], [29.2, 43.0, 1],
    ];

    for (const [cx, cz, dirZ] of cornerCoords) {
      const mbR = poolRamp.get(120);
      const mbT = poolTac.get(600);
      const zIn = cz - dirZ * 1.45;
      const zMid = cz - dirZ * 0.72;
      // Sloped concrete ramp bed + side flares
      mbR.addFlatQuad(
        [cx - 1.15, Y_WALK + 0.005, zIn],
        [cx + 1.15, Y_WALK + 0.005, zIn],
        [cx + 1.15, Y_ROAD + 0.015, cz],
        [cx - 1.15, Y_ROAD + 0.015, cz],
        colWarmStone
      );
      mbR.addBox(cx - 1.25, Y_ROAD + 0.07, zMid, 0.22, 0.14, 1.45, colCurb);
      mbR.addBox(cx + 1.25, Y_ROAD + 0.07, zMid, 0.22, 0.14, 1.45, colCurb);

      // Yellow tactile warning pad + truncated dome grid
      const padZ = cz - dirZ * 0.45;
      mbT.addBox(cx, Y_ROAD + 0.075, padZ, 2.05, 0.025, 0.62, colTactile);
      for (let ix = -3; ix <= 3; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          mbT.addCylinder(cx + ix * 0.26, Y_ROAD + 0.085, padZ + iz * 0.17, 0.042, 0.026, 0.024, 6, shadeColor(colTactile, 1.08));
        }
      }
    }

    // Tactile curb strips at camellon crosswalk aprons
    for (const sx of [-1, 1]) {
      const tx = sx * 27.9;
      poolTac.get(160).addBox(tx, Y_ROAD + 0.028, 0, 0.65, 0.024, 2.6, colTactile);
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({
      name: "Wheelchair_Tactile_Corner_Ramps",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matConcrete, "driveway_aprons");
    const poolGrate = createPrimPool(grp, matMetal, "driveway_grates");

    const driveways = [
      // North block (facing Av. Mexico & side)
      [-16.5, -10.0, 1], [16.5, -10.0, 1],
      // South block (facing Av. Mexico)
      [-16.5, 10.0, -1], [16.5, 10.0, -1],
    ];

    for (const [dx, dz, dirZ] of driveways) {
      const mbA = poolApron.get(300);
      const mbG = poolGrate.get(420);
      const w = 5.4;
      const d = 2.6;
      const zIn = dz - dirZ * d;

      // Recessed sloped concrete apron slab
      mbA.addFlatQuad(
        [dx - w * 0.5, Y_WALK + 0.008, zIn],
        [dx + w * 0.5, Y_WALK + 0.008, zIn],
        [dx + w * 0.5, Y_ROAD + 0.018, dz],
        [dx - w * 0.5, Y_ROAD + 0.018, dz],
        shadeColor(colConcrete, 0.92)
      );
      // Flared cheek curbs
      for (const sx of [-1, 1]) {
        mbA.addBox(dx + sx * (w * 0.5 + 0.20), Y_ROAD + 0.085, dz - dirZ * (d * 0.5), 0.36, 0.16, d, shadeColor(colCurb, 0.95));
      }
      // Tactile traction ribs across apron
      for (let r = 0; r < 6; r++) {
        const t = (r + 0.5) / 6;
        const rz = dz - dirZ * (t * d * 0.85);
        const ry = Y_ROAD + 0.02 + t * 0.14;
        mbA.addBox(dx, ry, rz, w - 0.3, 0.014, 0.09, shadeColor(colCurb, 0.85));
      }
      // Steel slot drainage grate at curb throat
      const gz = dz - dirZ * 0.22;
      mbG.addBox(dx, Y_ROAD + 0.026, gz, w - 0.2, 0.024, 0.30, colIron);
      for (let g = -8; g <= 8; g++) {
        mbG.addBox(dx + g * 0.28, Y_ROAD + 0.036, gz, 0.04, 0.016, 0.28, colSlate);
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({
      name: "Recessed_Driveway_Aprons",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (STRICTLY inside sidewalk pits & camellon)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matConcrete, "treepit_curbs");
    const poolGrate = createPrimPool(grp, matMetal, "treepit_grates");
    const poolTree = createPrimPool(grp, matBotanical, "jacaranda_primavera_trees");

    // Sidewalk tree pits (north & south sidewalks, off asphalt, clear of driveways & entrance_main)
    const sidewalkTrees = [
      // North sidewalk (Z = -11.9)
      { x: -24.5, z: -11.9, species: "jacaranda", h: 8.6, seed: 9401 },
      { x: -8.6, z: -11.9, species: "primavera", h: 7.9, seed: 9402 },
      { x: 8.6, z: -11.9, species: "jacaranda", h: 8.8, seed: 9403 },
      { x: 24.5, z: -11.9, species: "primavera", h: 7.6, seed: 9404 },
      // South sidewalk (Z = +11.9)
      { x: -24.5, z: 11.9, species: "primavera", h: 8.2, seed: 9405 },
      { x: -8.6, z: 11.9, species: "jacaranda", h: 9.0, seed: 9406 },
      { x: 8.6, z: 11.9, species: "primavera", h: 8.1, seed: 9407 },
      { x: 24.5, z: 11.9, species: "jacaranda", h: 8.5, seed: 9408 },
      // Central camellon median (Z = 0.0, raised off-asphalt)
      { x: -19.5, z: 0.0, species: "jacaranda", h: 9.4, seed: 9411 },
      { x: -9.8, z: 0.0, species: "green", h: 8.4, seed: 9412 },
      { x: 0.0, z: 0.0, species: "primavera", h: 9.6, seed: 9413 },
      { x: 9.8, z: 0.0, species: "green", h: 8.2, seed: 9414 },
      { x: 19.5, z: 0.0, species: "jacaranda", h: 9.2, seed: 9415 },
    ];

    for (const t of sidewalkTrees) {
      const mbP = poolPit.get(160);
      const mbG = poolGrate.get(160);
      const isCamellon = Math.abs(t.z) < 0.5;
      const pitS = isCamellon ? 2.1 : 2.3;
      const baseY = isCamellon ? Y_WALK + 0.025 : Y_WALK;

      // Curb stone pit border + recessed mulch soil
      mbP.addBox(t.x, baseY + 0.055, t.z - pitS * 0.5, pitS + 0.16, 0.11, 0.16, colCurb);
      mbP.addBox(t.x, baseY + 0.055, t.z + pitS * 0.5, pitS + 0.16, 0.11, 0.16, colCurb);
      mbP.addBox(t.x - pitS * 0.5, baseY + 0.055, t.z, 0.16, 0.11, pitS, colCurb);
      mbP.addBox(t.x + pitS * 0.5, baseY + 0.055, t.z, 0.16, 0.11, pitS, colCurb);
      mbP.addBox(t.x, baseY + 0.02, t.z, pitS - 0.12, 0.04, pitS - 0.12, colSoil);

      // Bronze tree grate strips inside pit
      if (!isCamellon) {
        for (let g = -3; g <= 3; g++) {
          if (Math.abs(g) < 1) continue;
          mbG.addBox(t.x + g * 0.28, baseY + 0.045, t.z, 0.05, 0.02, pitS - 0.35, colBronze);
        }
      }

      const canopyCol =
        t.species === "jacaranda"
          ? colJacaranda
          : t.species === "primavera"
            ? colPrimavera
            : colCanopyGreen;

      // High-detail botanical tree with branching boughs & layered blossoms
      poolTree.get(2600).addTreeCluster(
        t.x,
        baseY + 0.04,
        t.z,
        1,
        0.0,
        t.h,
        colParota,
        canopyCol,
        {
          seed: t.seed,
          trunkSegs: 8,
          canopyLatSegs: 6,
          canopyLonSegs: 9,
          groundY: 0.0,
        }
      );
    }

    // Low ornamental agave/hedge planters along the camellon spine
    const rng = makeRng(9499);
    for (let x = -23.5; x <= 23.5; x += 2.6) {
      if (sidewalkTrees.some((t) => Math.abs(t.z) < 0.5 && Math.abs(t.x - x) < 2.0)) continue;
      poolTree.get(360).addSphere(x, Y_WALK + 0.26, 0.0, 0.85, 0.32 + rng() * 0.10, 0.72, 5, 8, shadeColor(colForest, 0.90 + rng() * 0.24));
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({
      name: "OffAsphalt_TreePits_Jacaranda_Primavera",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 5. North_Facade_Block_Stepped (faces +Z onto Av. Mexico, contains hollow entrance_main!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolM = createPrimPool(grp, matMasonry, "north_masonry");
    const poolT = createPrimPool(grp, matConcrete, "north_trim");
    const poolG = createPrimPool(grp, matGlass, "north_glass");
    const poolI = createPrimPool(grp, matMetal, "north_iron");
    const poolO = createPrimPool(grp, matWarmOled, "north_oled");

    // 5 stepped buildings across X in [-27.0, +27.0], front facade at Z = -14.8
    roofBlocks.push(addBuildingBlock(poolM, poolT, poolG, poolI, poolO, -27.0, -16.8, -14.8, -36.5, Y_WALK, 3, 3.6, colSand, colIvory, colSlate, colIron, colAmber, { normalZ: 1, pitchedTerra: true }));
    roofBlocks.push(addBuildingBlock(poolM, poolT, poolG, poolI, poolO, -16.8, -6.8, -14.8, -38.0, Y_WALK, 4, 3.6, colTerracotta, colWarmStone, colSlate, colIron, colAmber, { normalZ: 1, arcade: true }));
    // Center hero 5-story building WITH hollow walkable entrance_main opening!
    roofBlocks.push(addBuildingBlock(poolM, poolT, poolG, poolI, poolO, -6.8, 6.8, -14.8, -39.5, Y_WALK, 5, 3.32, colIvory, colWarmStone, colSlate, colIron, colAmber, {
      normalZ: 1,
      hasPortalHole: true,
      holeHalfW: 1.85,
      holeH: 4.05,
      vestDepth: 6.2,
    }));
    roofBlocks.push(addBuildingBlock(poolM, poolT, poolG, poolI, poolO, 6.8, 17.2, -14.8, -38.0, Y_WALK, 3, 3.7, colWarmStone, colIvory, colSlate, colIron, colAmber, { normalZ: 1, arcade: true }));
    roofBlocks.push(addBuildingBlock(poolM, poolT, poolG, poolI, poolO, 17.2, 27.0, -14.8, -36.5, Y_WALK, 4, 3.45, colSand, colIvory, colSlate, colIron, colAmber, { normalZ: 1, pitchedTerra: true }));

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({
      name: "North_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 6. entrance_main (TRUE OPEN walkable portal on North Block +Z facade at X=0, Z=-14.8)
  //    Width: 3.70m (>=2.8m) | Height: 4.05m (>=3.4m) | Hollow Depth: 6.20m (>=4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolTrim = createPrimPool(grp, matConcrete, "entrance_cantera");
    const poolMetal = createPrimPool(grp, matMetal, "entrance_bronze");
    const poolOled = createPrimPool(grp, matWarmOled, "entrance_amber_cove");
    const poolFloor = createPrimPool(grp, matMasonry, "entrance_vestibule");

    const zFront = -14.8;
    const vestD = 6.2;
    const halfW = 1.85;
    const openH = 4.05;
    const mbT = poolTrim.get(600);
    const mbM = poolMetal.get(520);
    const mbL = poolOled.get(220);
    const mbF = poolFloor.get(420);

    // Sculpted cantera jamb pilasters framing the open doorway
    for (const sx of [-1, 1]) {
      const px = sx * (halfW + 0.34);
      mbT.addBox(px, Y_WALK + openH * 0.5, zFront + 0.22, 0.68, openH, 0.58, colWarmStone);
      mbT.addBox(px, Y_WALK + 0.42, zFront + 0.26, 0.80, 0.84, 0.68, shadeColor(colWarmStone, 0.88));
      mbT.addBox(px, Y_WALK + openH + 0.14, zFront + 0.26, 0.82, 0.28, 0.68, shadeColor(colWarmStone, 1.05));
    }

    // Classical lintel / transom header strictly ABOVE the opening (Y >= Y_WALK + openH)
    mbT.addBox(0, Y_WALK + openH + 0.44, zFront + 0.24, (halfW + 0.72) * 2, 0.62, 0.68, colIvory);
    mbT.addCorniceProfile(0, Y_WALK + openH + 0.72, zFront + 0.58, (halfW + 0.90) * 2, 0.36, null, shadeColor(colIvory, 1.04), {
      height: 0.34,
    });

    // Cantilevered bronze marquee canopy with warm-amber soffit strip
    mbM.addBox(0, Y_WALK + openH + 0.12, zFront + 1.38, 5.4, 0.18, 2.35, colBronze);
    mbM.addBox(0, Y_WALK + openH + 0.24, zFront + 1.38, 5.56, 0.08, 2.48, colIron);
    mbL.addBox(0, Y_WALK + openH + 0.02, zFront + 1.30, 4.5, 0.04, 0.24, colAmber);
    // Warm OLED address accent bar
    mbL.addBox(0, Y_WALK + openH + 0.14, zFront + 2.57, 2.2, 0.08, 0.04, colOrange);

    // Hollow walkable vestibule floor, inner side walls, ceiling & back wall (Z = -14.8 -> -21.0)
    mbF.addBox(0, Y_WALK + 0.02, zFront - vestD * 0.5, halfW * 2.0, 0.04, vestD, colIvory);
    // Decorative terracotta runner tile strip inside lobby
    mbF.addBox(0, Y_WALK + 0.045, zFront - vestD * 0.5, 1.5, 0.014, vestD - 0.5, colTerracotta);
    for (const sx of [-1, 1]) {
      // Interior vestibule side walls
      mbF.addBox(sx * (halfW - 0.05), Y_WALK + openH * 0.5, zFront - vestD * 0.5, 0.10, openH, vestD, shadeColor(colSand, 0.96));
      // Warm-amber wall sconces inside vestibule
      mbL.addBox(sx * (halfW - 0.12), Y_WALK + 2.35, zFront - 2.1, 0.08, 0.36, 0.14, colAmber);
      mbL.addBox(sx * (halfW - 0.12), Y_WALK + 2.35, zFront - 4.4, 0.08, 0.36, 0.14, colAmber);
    }
    // Vestibule ceiling + glowing linear cove
    mbF.addBox(0, Y_WALK + openH - 0.08, zFront - vestD * 0.5, halfW * 2.0, 0.16, vestD, shadeColor(colIvory, 0.92));
    mbL.addBox(0, Y_WALK + openH - 0.18, zFront - vestD * 0.5, 0.42, 0.04, vestD - 1.2, colAmber);
    // Recessed back lobby wall & sculpted parota concierge desk pushed cleanly to back
    mbF.addBox(0, Y_WALK + openH * 0.5, zFront - vestD + 0.06, halfW * 2.0, openH, 0.12, shadeColor(colWarmStone, 0.92));
    mbM.addBox(0, Y_WALK + 0.52, zFront - vestD + 1.05, 2.2, 1.04, 0.62, colParota);
    mbT.addBox(0, Y_WALK + 1.06, zFront - vestD + 1.05, 2.32, 0.06, 0.72, colIvory);

    nodeMap.set("entrance_main", scene.addNode({
      name: "entrance_main",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 7. South_Facade_Block_Stepped (faces -Z onto Av. Mexico)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolM = createPrimPool(grp, matMasonry, "south_masonry");
    const poolT = createPrimPool(grp, matConcrete, "south_trim");
    const poolG = createPrimPool(grp, matGlass, "south_glass");
    const poolI = createPrimPool(grp, matMetal, "south_iron");
    const poolO = createPrimPool(grp, matWarmOled, "south_oled");

    // 5 stepped buildings across X in [-27.0, +27.0], front facade at Z = +14.8 facing -Z
    roofBlocks.push(addBuildingBlock(poolM, poolT, poolG, poolI, poolO, -27.0, -16.4, 14.8, 36.8, Y_WALK, 4, 3.5, colWarmStone, colIvory, colSlate, colIron, colAmber, { normalZ: -1 }));
    roofBlocks.push(addBuildingBlock(poolM, poolT, poolG, poolI, poolO, -16.4, -5.8, 14.8, 38.2, Y_WALK, 3, 3.7, colIvory, colWarmStone, colSlate, colIron, colAmber, { normalZ: -1, pitchedTerra: true, arcade: true }));
    roofBlocks.push(addBuildingBlock(poolM, poolT, poolG, poolI, poolO, -5.8, 6.4, 14.8, 39.2, Y_WALK, 4, 3.65, colTerracotta, colIvory, colSlate, colIron, colAmber, { normalZ: -1 }));
    roofBlocks.push(addBuildingBlock(poolM, poolT, poolG, poolI, poolO, 6.4, 16.8, 14.8, 37.8, Y_WALK, 5, 3.28, colSand, colWarmStone, colSlate, colIron, colAmber, { normalZ: -1, arcade: true }));
    roofBlocks.push(addBuildingBlock(poolM, poolT, poolG, poolI, poolO, 16.8, 27.0, 14.8, 36.4, Y_WALK, 2, 3.9, colIvory, colTerracotta, colSlate, colIron, colAmber, { normalZ: -1, pitchedTerra: true }));

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({
      name: "South_Facade_Block_Stepped",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolPara = createPrimPool(grp, matConcrete, "azotea_parapets");
    const poolTerra = createPrimPool(grp, matTerracotta, "azotea_terracotta");
    const poolMetal = createPrimPool(grp, matMetal, "azotea_hvac_frames");
    const poolGlass = createPrimPool(grp, matGlass, "azotea_skylights");

    for (let i = 0; i < roofBlocks.length; i++) {
      const b = roofBlocks[i];
      const cx = (b.x0 + b.x1) * 0.5;
      const cz = (b.zFront + b.zBack) * 0.5;
      const w = b.x1 - b.x0;
      const d = Math.abs(b.zBack - b.zFront);
      const y = b.yRoof;
      const pH = 0.92;
      const pT = 0.34;
      const mbP = poolPara.get(320);

      // White elastomeric waterproofed roof slab
      mbP.addBox(cx, y + 0.08, cz, w - 0.2, 0.16, d - 0.2, colIvory);

      // 4 perimeter parapet walls + terracotta coping cap
      const mbC = poolTerra.get(320);
      mbP.addBox(cx, y + pH * 0.5, b.zFront, w, pH, pT, colIvory);
      mbP.addBox(cx, y + pH * 0.5, b.zBack, w, pH, pT, colIvory);
      mbP.addBox(b.x0, y + pH * 0.5, cz, pT, pH, d, colIvory);
      mbP.addBox(b.x1, y + pH * 0.5, cz, pT, pH, d, colIvory);

      mbC.addBox(cx, y + pH + 0.05, b.zFront, w + 0.12, 0.10, pT + 0.12, colTerracotta);
      mbC.addBox(cx, y + pH + 0.05, b.zBack, w + 0.12, 0.10, pT + 0.12, colTerracotta);
      mbC.addBox(b.x0, y + pH + 0.05, cz, pT + 0.12, 0.10, d + 0.12, colTerracotta);
      mbC.addBox(b.x1, y + pH + 0.05, cz, pT + 0.12, 0.10, d + 0.12, colTerracotta);

      // Pitched terracotta barrel-tile accent shed/gable roofs on select blocks
      if (i % 2 === 0) {
        const mbR = poolTerra.get(2200);
        mbR.addPitchedTileRoof(cx, y + 0.16, cz + (b.zFront < 0 ? 4.2 : -4.2), w - 1.4, 1.35, 6.2, colTerracotta, {
          ridgeAlong: "x",
          tilePitch: 0.62,
          maxCourses: 18,
          overhang: 0.25,
        });
      }

      // Rooftop skylight monitor
      const skyZ = cz + (b.zFront < 0 ? -2.2 : 2.2);
      poolPara.get(160).addBox(cx - w * 0.16, y + 0.36, skyZ, 3.2, 0.42, 2.4, colIvory);
      poolGlass.get(120).addBox(cx - w * 0.16, y + 0.62, skyZ, 2.9, 0.12, 2.1, colSlate);

      // Solar water heater bank
      addSolarHeater(poolMetal, poolGlass, cx + w * 0.20, y + 0.16, skyZ, colIron, colWarmStone, colSlate, b.zFront < 0 ? 0 : Math.PI);

      // Cylindrical tinaco water tank on stand
      addTinaco(poolTerra, poolMetal, cx + w * 0.22, y + 0.16, cz + (b.zFront < 0 ? -6.5 : 6.5), colSlate, colIron, colIron);

      // Screened HVAC chiller deck
      addScreenedHvac(poolMetal, poolPara, cx - w * 0.18, y + 0.16, cz + (b.zFront < 0 ? -6.2 : 6.2), 3.4, 1.15, 2.2, colWarmStone, colSlate);
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({
      name: "Terracotta_White_Azoteas_Parapets",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matMetal, "street_iron_bronze");
    const poolOled = createPrimPool(grp, matWarmOled, "street_oled_globes");
    const poolWood = createPrimPool(grp, matTerracotta, "benches_signage");

    // North sidewalk streetlamps (arms reaching +Z over Av. Mexico)
    for (const lx of [-22.0, -11.0, 2.6, 13.0, 23.0]) {
      addStreetLamp(poolMetal, poolOled, lx, Y_WALK, -10.55, 5.2, 1, colIron, colAmber);
    }
    // South sidewalk streetlamps (arms reaching -Z over Av. Mexico)
    for (const lx of [-22.0, -11.0, 0.0, 11.0, 22.0]) {
      addStreetLamp(poolMetal, poolOled, lx, Y_WALK, 10.55, 5.2, -1, colIron, colAmber);
    }
    // Central camellon double-arm pedestrian/avenue lamps
    for (const lx of [-14.8, 14.8]) {
      addStreetLamp(poolMetal, poolOled, lx, Y_WALK + 0.03, 0.0, 6.0, 0, colIron, colAmber);
    }

    // Pedestrian safety bollards around corner ramps and entrance_main plaza
    const mbB = poolMetal.get(900);
    const bollardPts = [
      [-28.0, -10.45], [-26.8, -10.45], [26.8, -10.45], [28.0, -10.45],
      [-28.0, 10.45], [-26.8, 10.45], [26.8, 10.45], [28.0, 10.45],
      [-3.1, -10.45], [-1.5, -10.45], [1.5, -10.45], [3.1, -10.45],
      [-3.1, -13.6], [3.1, -13.6],
    ];
    for (const [bx, bz] of bollardPts) {
      mbB.addCylinder(bx, Y_WALK, bz, 0.085, 0.075, 0.88, 10, colIron);
      mbB.addSphere(bx, Y_WALK + 0.90, bz, 0.085, 0.055, 0.085, 5, 8, colBronze);
      poolOled.get(80).addRing(bx, Y_WALK + 0.74, bz, 0.072, 0.082, 0.04, 10, colOrange);
    }

    // Slatted parota-wood & cast-iron sidewalk benches
    const benchCoords = [
      [-5.6, -12.6, 0], [5.6, -12.6, 0],
      [-12.6, 12.6, Math.PI], [12.6, 12.6, Math.PI],
      [-5.0, 0.0, 0], [5.0, 0.0, Math.PI],
    ];
    for (const [bx, bz, yaw] of benchCoords) {
      const mbW = poolWood.get(220);
      const mbI = poolMetal.get(220);
      const by = Math.abs(bz) < 0.5 ? Y_WALK + 0.03 : Y_WALK;
      for (let s = 0; s < 4; s++) {
        mbW.addBox(bx, by + 0.45, bz - 0.18 + s * 0.12, 1.85, 0.045, 0.09, colParota, { yaw });
      }
      mbW.addBox(bx, by + 0.74, bz - 0.22 * Math.cos(yaw), 1.85, 0.22, 0.05, colParota, { yaw });
      for (const ox of [-0.72, 0.72]) {
        mbI.addBox(bx + ox * Math.cos(yaw), by + 0.23, bz - ox * Math.sin(yaw), 0.08, 0.46, 0.48, colIron, { yaw });
      }
    }

    // Corner street-name signposts ("Av. Mexico")
    for (const [sx, sz] of [[-28.8, -11.1], [28.8, 11.1]]) {
      const mbS = poolMetal.get(160);
      mbS.addCylinder(sx, Y_WALK, sz, 0.055, 0.048, 3.1, 8, colIron);
      mbS.addBox(sx + 0.45, Y_WALK + 2.95, sz, 0.92, 0.24, 0.05, colForest);
      poolWood.get(60).addBox(sx + 0.45, Y_WALK + 2.95, sz + 0.03, 0.78, 0.12, 0.02, colIvory);
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({
      name: "Streetlamps_Bollards_Signage",
      mesh: grp.index,
    }));
  }

  // Assemble single root node with exact requiredParts + entrance_main (no mesh on root)
  const orderedChildren = [];
  for (const part of entry.requiredParts) {
    if (part === rootName) continue;
    if (nodeMap.has(part)) {
      orderedChildren.push(nodeMap.get(part));
    }
  }
  if (!entry.requiredParts.includes("entrance_main") && nodeMap.has("entrance_main")) {
    orderedChildren.push(nodeMap.get("entrance_main"));
  }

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

  const manifestParts = [rootName];
  for (const part of entry.requiredParts) {
    if (part !== rootName && !manifestParts.includes(part)) {
      manifestParts.push(part);
    }
  }
  if (!manifestParts.includes("entrance_main")) {
    manifestParts.push("entrance_main");
  }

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
    parts: manifestParts,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: -14.8,
        widthM: 3.7,
        heightM: 4.05,
        hollowDepthM: 6.2,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `[BUILD OK] ${entry.id} -> ${entry.glbFile} (${stats.triangles} tris, ${stats.kb} KB, ${stats.nodes} nodes, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]})`
  );
}

buildC94();
