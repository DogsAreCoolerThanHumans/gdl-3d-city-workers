#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C147
 * Centro Historico Calzada Independencia San Juan de Dios (Guadalajara, Jal.)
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
const SHARD_ID = "C147";
const BUILDER_NAME = "build_C147.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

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

/** Deterministic pseudo-random helper for repeatable organic foliage/tile variation. */
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Add a solid box oriented with its base at y0. */
function boxY0(pool, cx, y0, cz, sx, sy, sz, rgba, opts = {}) {
  if (sx <= 1e-4 || sy <= 1e-4 || sz <= 1e-4) return;
  const mb = pool.get(28);
  mb.addBox(cx, y0 + sy * 0.5, cz, sx, sy, sz, rgba, opts);
}

/** Add a solid box centered at (cx, cy, cz). */
function boxC(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  if (sx <= 1e-4 || sy <= 1e-4 || sz <= 1e-4) return;
  const mb = pool.get(28);
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

/** Add a beveled horizontal curb prism running along X from x0 to x1 at sidewalk edge zEdge. */
function addCurbStripX(pool, x0, x1, zEdge, signTowardRoad, height, rgba) {
  if (x1 - x0 <= 1e-3) return;
  const mb = pool.get(32);
  const w = 0.24;
  const bev = 0.06;
  const zBack = zEdge;
  const zFrontTop = zEdge + signTowardRoad * (w - bev);
  const zFrontBot = zEdge + signTowardRoad * w;

  const p = [
    [x0, 0, zBack],
    [x1, 0, zBack],
    [x1, height, zBack],
    [x0, height, zBack],
    [x0, height, zFrontTop],
    [x1, height, zFrontTop],
    [x0, height - bev, zFrontBot],
    [x1, height - bev, zFrontBot],
    [x0, 0, zFrontBot],
    [x1, 0, zFrontBot],
  ];
  if (signTowardRoad > 0) {
    mb.addFlatQuad(p[3], p[2], p[5], p[4], shadeColor(rgba, 1.04)); // top
    mb.addFlatQuad(p[4], p[5], p[7], p[6], shadeColor(rgba, 0.96)); // bevel
    mb.addFlatQuad(p[6], p[7], p[9], p[8], shadeColor(rgba, 0.86)); // front
    mb.addFlatQuad(p[0], p[8], p[6], p[3], shadeColor(rgba, 0.88)); // -X cap
    mb.addFlatQuad(p[1], p[2], p[7], p[9], shadeColor(rgba, 0.88)); // +X cap
  } else {
    mb.addFlatQuad(p[4], p[5], p[2], p[3], shadeColor(rgba, 1.04));
    mb.addFlatQuad(p[6], p[7], p[5], p[4], shadeColor(rgba, 0.96));
    mb.addFlatQuad(p[8], p[9], p[7], p[6], shadeColor(rgba, 0.86));
    mb.addFlatQuad(p[3], p[6], p[8], p[0], shadeColor(rgba, 0.88));
    mb.addFlatQuad(p[9], p[7], p[2], p[1], shadeColor(rgba, 0.88));
  }
}

/** Add a beveled curb prism running along Z from z0 to z1 at sidewalk edge xEdge. */
function addCurbStripZ(pool, z0, z1, xEdge, signTowardRoad, height, rgba) {
  if (z1 - z0 <= 1e-3) return;
  const mb = pool.get(32);
  const w = 0.24;
  const bev = 0.06;
  const xBack = xEdge;
  const xFrontTop = xEdge + signTowardRoad * (w - bev);
  const xFrontBot = xEdge + signTowardRoad * w;

  const p = [
    [xBack, 0, z0],
    [xBack, 0, z1],
    [xBack, height, z1],
    [xBack, height, z0],
    [xFrontTop, height, z0],
    [xFrontTop, height, z1],
    [xFrontBot, height - bev, z0],
    [xFrontBot, height - bev, z1],
    [xFrontBot, 0, z0],
    [xFrontBot, 0, z1],
  ];
  if (signTowardRoad > 0) {
    mb.addFlatQuad(p[3], p[4], p[5], p[2], shadeColor(rgba, 1.04));
    mb.addFlatQuad(p[4], p[6], p[7], p[5], shadeColor(rgba, 0.96));
    mb.addFlatQuad(p[6], p[8], p[9], p[7], shadeColor(rgba, 0.86));
    mb.addFlatQuad(p[0], p[3], p[6], p[8], shadeColor(rgba, 0.88));
    mb.addFlatQuad(p[1], p[9], p[7], p[2], shadeColor(rgba, 0.88));
  } else {
    mb.addFlatQuad(p[2], p[5], p[4], p[3], shadeColor(rgba, 1.04));
    mb.addFlatQuad(p[5], p[7], p[6], p[4], shadeColor(rgba, 0.96));
    mb.addFlatQuad(p[7], p[9], p[8], p[6], shadeColor(rgba, 0.86));
    mb.addFlatQuad(p[8], p[6], p[3], p[0], shadeColor(rgba, 0.88));
    mb.addFlatQuad(p[2], p[7], p[9], p[1], shadeColor(rgba, 0.88));
  }
}

/** Add a sloped wheelchair ramp with yellow tactile dome rows. */
function addTactileRamp(poolConc, poolYellow, cx, cz, width, depth, dirZ, dirX, h, colConc, colYellow) {
  const mbC = poolConc.get(24);
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const isAlongZ = Math.abs(dirZ) >= Math.abs(dirX);

  if (isAlongZ) {
    const s = dirZ >= 0 ? 1 : -1;
    const zHigh = cz - s * hd;
    const zLow = cz + s * hd;
    const x0 = cx - hw;
    const x1 = cx + hw;
    const p = [
      [x0, h, zHigh],
      [x1, h, zHigh],
      [x1, 0.015, zLow],
      [x0, 0.015, zLow],
      [x0, 0, zHigh],
      [x1, 0, zHigh],
      [x1, 0, zLow],
      [x0, 0, zLow],
    ];
    if (s > 0) {
      mbC.addFlatQuad(p[0], p[1], p[2], p[3], shadeColor(colConc, 1.02));
      mbC.addFlatQuad(p[4], p[0], p[3], p[7], shadeColor(colConc, 0.85));
      mbC.addFlatQuad(p[1], p[5], p[6], p[2], shadeColor(colConc, 0.85));
    } else {
      mbC.addFlatQuad(p[3], p[2], p[1], p[0], shadeColor(colConc, 1.02));
      mbC.addFlatQuad(p[7], p[3], p[0], p[4], shadeColor(colConc, 0.85));
      mbC.addFlatQuad(p[2], p[6], p[5], p[1], shadeColor(colConc, 0.85));
    }
    // Yellow tactile warning pad near lower lip
    const padZ = zLow - s * 0.42;
    const padY = 0.015 + (h - 0.015) * (0.42 / depth);
    boxY0(poolYellow, cx, padY, padZ, width - 0.2, 0.025, 0.56, colYellow, { skipBottom: true });
    // Truncated tactile domes (low-poly crisp grid)
    const cols = Math.max(4, Math.floor((width - 0.36) / 0.28));
    const rows = 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dx = cx - (cols - 1) * 0.14 + c * 0.28;
        const dz = padZ + (r - 0.5) * 0.22;
        const mbD = poolYellow.get(20);
        mbD.addBox(dx, padY + 0.032, dz, 0.07, 0.022, 0.07, shadeColor(colYellow, 1.08), { skipBottom: true });
      }
    }
  } else {
    const s = dirX >= 0 ? 1 : -1;
    const xHigh = cx - s * hd;
    const xLow = cx + s * hd;
    const z0 = cz - hw;
    const z1 = cz + hw;
    const p = [
      [xHigh, h, z0],
      [xHigh, h, z1],
      [xLow, 0.015, z1],
      [xLow, 0.015, z0],
      [xHigh, 0, z0],
      [xHigh, 0, z1],
      [xLow, 0, z1],
      [xLow, 0, z0],
    ];
    if (s > 0) {
      mbC.addFlatQuad(p[0], p[3], p[2], p[1], shadeColor(colConc, 1.02));
      mbC.addFlatQuad(p[4], p[7], p[3], p[0], shadeColor(colConc, 0.85));
      mbC.addFlatQuad(p[1], p[2], p[6], p[5], shadeColor(colConc, 0.85));
    } else {
      mbC.addFlatQuad(p[1], p[2], p[3], p[0], shadeColor(colConc, 1.02));
      mbC.addFlatQuad(p[0], p[3], p[7], p[4], shadeColor(colConc, 0.85));
      mbC.addFlatQuad(p[5], p[6], p[2], p[1], shadeColor(colConc, 0.85));
    }
    const padX = xLow - s * 0.42;
    const padY = 0.015 + (h - 0.015) * (0.42 / depth);
    boxY0(poolYellow, padX, padY, cz, 0.56, 0.025, width - 0.2, colYellow, { skipBottom: true });
    const cols = Math.max(4, Math.floor((width - 0.36) / 0.28));
    const rows = 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dz = cz - (cols - 1) * 0.14 + c * 0.28;
        const dx = padX + (r - 0.5) * 0.22;
        const mbD = poolYellow.get(20);
        mbD.addBox(dx, padY + 0.032, dz, 0.07, 0.022, 0.07, shadeColor(colYellow, 1.08), { skipBottom: true });
      }
    }
  }
}

/** Add a recessed driveway apron dipping from sidewalk height h down to roadway Y=0.015. */
function addDrivewayApron(pool, cx, zSidewalk, width, depth, dirZ, h, colConcrete, colDarkStrip) {
  const mb = pool.get(40);
  const hw = width * 0.5;
  const wing = 0.85;
  const zHigh = zSidewalk;
  const zLow = zSidewalk + dirZ * depth;

  const p0 = [cx - hw, h, zHigh];
  const p1 = [cx + hw, h, zHigh];
  const p2 = [cx + hw, 0.02, zLow];
  const p3 = [cx - hw, 0.02, zLow];

  if (dirZ > 0) {
    mb.addFlatQuad(p0, p1, p2, p3, shadeColor(colConcrete, 0.94));
    mb.addFlatQuad([cx - hw - wing, h, zHigh], p0, p3, [cx - hw - wing, h, zLow], shadeColor(colConcrete, 0.88));
    mb.addFlatQuad(p1, [cx + hw + wing, h, zHigh], [cx + hw + wing, h, zLow], p2, shadeColor(colConcrete, 0.88));
  } else {
    mb.addFlatQuad(p3, p2, p1, p0, shadeColor(colConcrete, 0.94));
    mb.addFlatQuad([cx - hw - wing, h, zLow], p3, p0, [cx - hw - wing, h, zHigh], shadeColor(colConcrete, 0.88));
    mb.addFlatQuad(p2, [cx + hw + wing, h, zLow], [cx + hw + wing, h, zHigh], p1, shadeColor(colConcrete, 0.88));
  }
  // Subtle expansion grooves
  const nGroove = 4;
  for (let i = 1; i < nGroove; i++) {
    const t = i / nGroove;
    const gz = zHigh + dirZ * depth * t;
    const gy = h * (1 - t) + 0.02 * t;
    boxY0(pool, cx, gy, gz, width - 0.12, 0.015, 0.08, colDarkStrip, { skipBottom: true });
  }
}

/** Add an off-asphalt framed tree pit with soil bed and a sculpted Jacaranda or Primavera tree. */
function addTreeInPit(poolCurb, poolBark, poolCanopy, cx, cz, yGround, pitSize, rng, kind, cols) {
  const half = pitSize * 0.5;
  const curbT = 0.16;
  const curbH = 0.12;
  // Raised tree-pit frame
  boxY0(poolCurb, cx, yGround, cz - half + curbT * 0.5, pitSize, curbH, curbT, cols.pitCurb);
  boxY0(poolCurb, cx, yGround, cz + half - curbT * 0.5, pitSize, curbH, curbT, cols.pitCurb);
  boxY0(poolCurb, cx - half + curbT * 0.5, yGround, cz, curbT, curbH, pitSize - curbT * 2, cols.pitCurb);
  boxY0(poolCurb, cx + half - curbT * 0.5, yGround, cz, curbT, curbH, pitSize - curbT * 2, cols.pitCurb);
  // Soil mulched bed
  boxY0(poolBark, cx, yGround, cz, pitSize - curbT * 2, 0.05, pitSize - curbT * 2, cols.soil, { skipBottom: true });

  // Tree trunk & forked boughs
  const treeH = 5.4 + rng() * 2.2;
  const trunkH = 2.4 + rng() * 0.7;
  const mbBark = poolBark.get(240);
  mbBark.addCylinder(cx, yGround + 0.04, cz, 0.24, 0.15, trunkH, 8, cols.bark, {
    groundY: yGround,
    aoStrength: 0.42,
    capBottom: false,
  });

  const branches = 4;
  for (let i = 0; i < branches; i++) {
    const a = (i / branches) * TAU + rng() * 0.45;
    const bx = cx + Math.cos(a) * (0.9 + rng() * 0.45);
    const bz = cz + Math.sin(a) * (0.9 + rng() * 0.45);
    const by = yGround + trunkH + 0.9 + rng() * 0.8;
    mbBark.addTube(
      [
        [cx, yGround + trunkH * 0.82, cz],
        [(cx + bx) * 0.5, yGround + trunkH + 0.35, (cz + bz) * 0.5],
        [bx, by, bz],
      ],
      0.085,
      6,
      shadeColor(cols.bark, 1.06)
    );
  }

  // Lush layered canopy puffs (jacaranda muted warm plum-lavender or primavera golden amber)
  const canopyBase = kind === "jacaranda" ? cols.jacaranda : kind === "primavera" ? cols.primavera : cols.green;
  const puffs = 11;
  for (let i = 0; i < puffs; i++) {
    const ang = (i / (puffs - 1)) * TAU + rng() * 0.5;
    const rad = i === 0 ? 0.18 : 0.95 + rng() * 0.75;
    const px = cx + Math.cos(ang) * rad;
    const pz = cz + Math.sin(ang) * rad;
    const py = yGround + treeH - 0.85 + (i === 0 ? 0.75 : (rng() - 0.35) * 0.95);
    const rx = 1.05 + rng() * 0.55;
    const ry = 0.72 + rng() * 0.38;
    const rz = 1.05 + rng() * 0.55;
    const shade = 0.88 + rng() * 0.24;
    const mbCan = poolCanopy.get(220);
    mbCan.addSphere(px, py, pz, rx, ry, rz, 8, 10, shadeColor(canopyBase, shade), {
      groundY: yGround,
      aoStrength: 0.26,
    });
  }
}

/** Add a recessed window opening with stone surround, mullion, dark glass, and sill. */
function addWindowUnit(poolStone, poolGlass, poolIron, cx, y0, zFace, faceSignZ, w, h, hasBalcony, cols) {
  const s = faceSignZ; // +1 faces +Z, -1 faces -Z
  const sillH = 0.14;
  const frameT = 0.12;
  const zOut = zFace + s * 0.12;
  const zGlass = zFace - s * 0.08;

  // Stone surround jambs, lintel, sill
  boxY0(poolStone, cx, y0 - sillH * 0.5, zFace + s * 0.11, w + 0.38, sillH, 0.34, cols.trim);
  boxY0(poolStone, cx - w * 0.5 - frameT * 0.5, y0, zFace + s * 0.05, frameT, h, 0.22, cols.trim);
  boxY0(poolStone, cx + w * 0.5 + frameT * 0.5, y0, zFace + s * 0.05, frameT, h, 0.22, cols.trim);
  boxY0(poolStone, cx, y0 + h, zFace + s * 0.08, w + frameT * 2 + 0.18, 0.22, 0.28, cols.trim);

  // Recessed warm amber-tinted glass pane
  boxY0(poolGlass, cx, y0 + 0.06, zGlass, w - 0.04, h - 0.08, 0.06, cols.glass);

  // Iron mullions (cross)
  boxY0(poolIron, cx, y0 + 0.04, zGlass + s * 0.05, 0.05, h - 0.06, 0.06, cols.iron);
  boxY0(poolIron, cx, y0 + h * 0.52, zGlass + s * 0.05, w - 0.02, 0.05, 0.06, cols.iron);

  if (hasBalcony) {
    const balD = 0.72;
    const balW = w + 0.62;
    const zBalCenter = zFace + s * (balD * 0.5);
    const zBalFront = zFace + s * balD;
    // Slab & corbels
    boxY0(poolStone, cx, y0 - 0.16, zBalCenter, balW, 0.14, balD, shadeColor(cols.trim, 0.94));
    boxY0(poolStone, cx - balW * 0.38, y0 - 0.42, zFace + s * 0.22, 0.16, 0.28, 0.42, shadeColor(cols.trim, 0.86));
    boxY0(poolStone, cx + balW * 0.38, y0 - 0.42, zFace + s * 0.22, 0.16, 0.28, 0.42, shadeColor(cols.trim, 0.86));

    // Wrought-iron balustrade
    const railH = 0.96;
    boxY0(poolIron, cx, y0 + railH - 0.05, zBalFront, balW, 0.05, 0.05, cols.iron);
    boxY0(poolIron, cx, y0 + 0.04, zBalFront, balW, 0.04, 0.04, cols.iron);
    boxY0(poolIron, cx - balW * 0.5 + 0.025, y0 + railH - 0.05, zBalCenter, 0.05, 0.05, balD, cols.iron);
    boxY0(poolIron, cx + balW * 0.5 - 0.025, y0 + railH - 0.05, zBalCenter, 0.05, 0.05, balD, cols.iron);

    const nSpindles = Math.max(5, Math.floor(balW / 0.24));
    for (let i = 0; i <= nSpindles; i++) {
      const sx = cx - balW * 0.48 + (i / nSpindles) * balW * 0.96;
      boxY0(poolIron, sx, y0 + 0.02, zBalFront, 0.035, railH - 0.04, 0.035, cols.iron);
    }
  }
}

/** Add a stepped commercial building mass with ground-floor portales/storefronts, upper windows, and cornice. */
function addFacadeBuilding(pools, cfg, cols) {
  const {
    cx, cz, width, depth, floors, floorH, groundH, faceSignZ,
    wallCol, trimCol, awningCol, hasArcade, hasBackWindows,
  } = cfg;
  const baseH = 0.16; // flush with raised banqueta
  const totalH = groundH + (floors - 1) * floorH;
  const zFront = cz + faceSignZ * (depth * 0.5);
  const zBack = cz - faceSignZ * (depth * 0.5);

  // Main structural volume slightly recessed behind the ground-floor arcade if present
  const arcadeDepth = hasArcade ? 1.85 : 0.0;
  const bodyDepth = depth - arcadeDepth;
  const bodyCz = cz - faceSignZ * (arcadeDepth * 0.5);

  // Ground-floor core mass
  boxY0(pools.wall, cx, baseH, bodyCz, width, groundH, bodyDepth, shadeColor(wallCol, 0.93));
  // Upper stories full depth (cantilevering cleanly over ground-floor portal arcade)
  if (floors > 1) {
    boxY0(pools.wall, cx, baseH + groundH, cz, width, totalH - groundH, depth, wallCol);
  }

  // Horizontal cornice moldings & stringcourses
  const mbTrim = pools.trim.get(180);
  const zCornFront = zFront + faceSignZ * 0.12;
  mbTrim.addCorniceProfile(cx - width * 0.5, baseH + groundH - 0.12, zCornFront, width, 0.34, null, shadeColor(trimCol, 0.96), {
    axis: "x",
    dir: faceSignZ,
  });
  const mbTrimTop = pools.trim.get(180);
  mbTrimTop.addCorniceProfile(cx - width * 0.5, baseH + totalH - 0.18, zFront + faceSignZ * 0.18, width, 0.48, null, trimCol, {
    axis: "x",
    dir: faceSignZ,
  });
  // Rear cornice for 360-degree visual completeness
  const mbTrimBack = pools.trim.get(180);
  mbTrimBack.addCorniceProfile(cx - width * 0.5, baseH + totalH - 0.18, zBack - faceSignZ * 0.18, width, 0.38, null, shadeColor(trimCol, 0.92), {
    axis: "x",
    dir: -faceSignZ,
  });

  // Ground-floor arched portal arcade OR storefront bays
  const nBays = Math.max(2, Math.floor(width / 3.2));
  const bayW = width / nBays;
  if (hasArcade) {
    const mbArch = pools.trim.get(nBays * 120);
    mbArch.addArcadeRow(
      cx - width * 0.5,
      baseH,
      zFront - faceSignZ * 0.42,
      nBays,
      bayW,
      groundH - 0.25,
      0.72,
      0.56,
      shadeColor(trimCol, 0.98),
      { axis: "x", segs: 10 }
    );
    // Recessed warm interior storefront glazing behind the arcade
    for (let i = 0; i < nBays; i++) {
      const bx = cx - width * 0.5 + (i + 0.5) * bayW;
      const zStore = zFront - faceSignZ * arcadeDepth;
      boxY0(pools.glass, bx, baseH + 0.12, zStore - faceSignZ * 0.04, bayW - 0.72, groundH - 0.95, 0.08, cols.glass);
      boxY0(pools.iron, bx, baseH + 0.08, zStore + faceSignZ * 0.02, 0.07, groundH - 0.85, 0.08, cols.iron);
    }
  } else {
    // Ground-floor commercial bays with warm awnings
    for (let i = 0; i < nBays; i++) {
      const bx = cx - width * 0.5 + (i + 0.5) * bayW;
      addWindowUnit(pools.trim, pools.glass, pools.iron, bx, baseH + 0.32, zFront, faceSignZ, bayW - 1.05, groundH - 1.15, false, {
        trim: trimCol,
        glass: cols.glass,
        iron: cols.iron,
      });
      if (awningCol && i % 2 === 0) {
        const awZ = zFront + faceSignZ * 0.55;
        const mbAw = pools.awning.get(32);
        const ax0 = bx - (bayW - 0.8) * 0.5;
        const ax1 = bx + (bayW - 0.8) * 0.5;
        const yHigh = baseH + groundH - 0.58;
        const yLow = yHigh - 0.62;
        const zIn = zFront + faceSignZ * 0.08;
        const zOut = awZ + faceSignZ * 0.38;
        if (faceSignZ > 0) {
          mbAw.addFlatQuad([ax0, yHigh, zIn], [ax1, yHigh, zIn], [ax1, yLow, zOut], [ax0, yLow, zOut], awningCol);
          mbAw.addFlatQuad([ax0, yLow, zOut], [ax1, yLow, zOut], [ax1, yLow - 0.16, zOut], [ax0, yLow - 0.16, zOut], shadeColor(awningCol, 0.86));
        } else {
          mbAw.addFlatQuad([ax1, yHigh, zIn], [ax0, yHigh, zIn], [ax0, yLow, zOut], [ax1, yLow, zOut], awningCol);
          mbAw.addFlatQuad([ax1, yLow, zOut], [ax0, yLow, zOut], [ax0, yLow - 0.16, zOut], [ax1, yLow - 0.16, zOut], shadeColor(awningCol, 0.86));
        }
      }
    }
  }

  // Upper floor recessed windows & wrought-iron balconies
  for (let f = 1; f < floors; f++) {
    const wy = baseH + groundH + (f - 1) * floorH + 0.68;
    const wh = Math.min(2.15, floorH - 1.12);
    for (let i = 0; i < nBays; i++) {
      const bx = cx - width * 0.5 + (i + 0.5) * bayW;
      addWindowUnit(
        pools.trim,
        pools.glass,
        pools.iron,
        bx,
        wy,
        zFront,
        faceSignZ,
        Math.min(1.58, bayW - 1.1),
        wh,
        f >= 1 && (i % 2 === 0 || floors >= 4),
        { trim: trimCol, glass: cols.glass, iron: cols.iron }
      );
      if (hasBackWindows) {
        addWindowUnit(
          pools.trim,
          pools.glass,
          pools.iron,
          bx,
          wy,
          zBack,
          -faceSignZ,
          Math.min(1.45, bayW - 1.2),
          wh * 0.9,
          false,
          { trim: shadeColor(trimCol, 0.94), glass: cols.glass, iron: cols.iron }
        );
      }
    }
    // Subtle stringcourse between upper stories
    if (f < floors - 1) {
      boxY0(pools.trim, cx, baseH + groundH + f * floorH - 0.08, zFront + faceSignZ * 0.09, width + 0.14, 0.14, 0.22, shadeColor(trimCol, 0.94));
    }
  }

  // Side facade pilasters for crisp corner articulation
  const sideDepth = depth;
  const sideX = [cx - width * 0.5 - 0.06, cx + width * 0.5 + 0.06];
  for (const sx of sideX) {
    boxY0(pools.trim, sx, baseH, cz, 0.18, totalH, 0.42, shadeColor(trimCol, 0.92));
    boxY0(pools.trim, sx, baseH, cz - sideDepth * 0.36, 0.16, totalH, 0.32, shadeColor(trimCol, 0.9));
    boxY0(pools.trim, sx, baseH, cz + sideDepth * 0.36, 0.16, totalH, 0.32, shadeColor(trimCol, 0.9));
  }

  return baseH + totalH;
}

/** Populate an azotea (rooftop) with parapets, waterproof slab, skylights, solar heaters, tinacos, and HVAC. */
function populateAzotea(pools, cx, cz, width, depth, roofY, parapetH, rng, cols) {
  // White elastomeric roof deck with recessed terracotta apron rim
  boxY0(pools.white, cx, roofY, cz, width - 0.6, 0.14, depth - 0.6, cols.elastomeric, { skipBottom: true });

  // Perimeter parapet walls
  const pT = 0.34;
  boxY0(pools.terra, cx, roofY, cz - depth * 0.5 + pT * 0.5, width, parapetH, pT, cols.parapet);
  boxY0(pools.terra, cx, roofY, cz + depth * 0.5 - pT * 0.5, width, parapetH, pT, cols.parapet);
  boxY0(pools.terra, cx - width * 0.5 + pT * 0.5, roofY, cz, pT, parapetH, depth - pT * 2, cols.parapet);
  boxY0(pools.terra, cx + width * 0.5 - pT * 0.5, roofY, cz, pT, parapetH, depth - pT * 2, cols.parapet);
  // Terracotta coping cap on parapet
  boxY0(pools.terra, cx, roofY + parapetH, cz - depth * 0.5 + pT * 0.5, width + 0.14, 0.12, pT + 0.14, cols.terracotta);
  boxY0(pools.terra, cx, roofY + parapetH, cz + depth * 0.5 - pT * 0.5, width + 0.14, 0.12, pT + 0.14, cols.terracotta);
  boxY0(pools.terra, cx - width * 0.5 + pT * 0.5, roofY + parapetH, cz, pT + 0.14, 0.12, depth, cols.terracotta);
  boxY0(pools.terra, cx + width * 0.5 - pT * 0.5, roofY + parapetH, cz, pT + 0.14, 0.12, depth, cols.terracotta);

  // Small terracotta pitched overhang trim strip along front parapet
  const mbTile = pools.terra.get(64);
  if (width >= 10 && rng() > 0.3) {
    mbTile.addPitchedTileRoof(cx, roofY + parapetH * 0.25, cz - depth * 0.5 + 1.4, width - 1.2, 0.72, 2.2, cols.terracotta, {
      rows: 2,
      ribs: Math.max(8, Math.floor(width / 0.85)),
    });
  }

  // Skylight with bronze frame
  const skyX = cx + (rng() - 0.5) * (width * 0.32);
  const skyZ = cz + (rng() - 0.5) * (depth * 0.24);
  boxY0(pools.metal, skyX, roofY + 0.14, skyZ, 3.2, 0.36, 2.1, cols.metal);
  boxY0(pools.glass, skyX, roofY + 0.48, skyZ, 2.86, 0.08, 1.76, cols.skyGlass);
  for (let i = -1; i <= 1; i++) {
    boxY0(pools.metal, skyX + i * 0.9, roofY + 0.52, skyZ, 0.06, 0.08, 1.84, cols.metal);
  }

  // Solar water heater bank (tilted tubes + warm tank)
  const shX = cx - width * 0.26;
  const shZ = cz + depth * 0.14;
  if (width >= 9) {
    boxY0(pools.metal, shX - 0.75, roofY + 0.14, shZ, 0.08, 0.92, 1.4, cols.metal);
    boxY0(pools.metal, shX + 0.75, roofY + 0.14, shZ, 0.08, 0.92, 1.4, cols.metal);
    const mbTank = pools.white.get(40);
    mbTank.addTube([[shX - 0.95, roofY + 1.08, shZ - 0.45], [shX + 0.95, roofY + 1.08, shZ - 0.45]], 0.24, 10, cols.elastomeric);
    for (let t = 0; t < 6; t++) {
      const tx = shX - 0.75 + t * 0.3;
      const mbPipe = pools.glass.get(28);
      mbPipe.addTube([[tx, roofY + 0.96, shZ - 0.4], [tx, roofY + 0.26, shZ + 0.68]], 0.045, 6, cols.darkGlass);
    }
  }

  // Tinaco water tank on raised steel frame
  const tkX = cx + width * 0.28;
  const tkZ = cz + depth * 0.18;
  boxY0(pools.metal, tkX, roofY + 0.14, tkZ, 1.15, 0.65, 1.15, cols.metal);
  const mbTinaco = pools.metal.get(48);
  mbTinaco.addCylinder(tkX, roofY + 0.79, tkZ, 0.56, 0.54, 1.24, 12, shadeColor(cols.tinaco, 1.0));
  mbTinaco.addCylinder(tkX, roofY + 2.03, tkZ, 0.24, 0.22, 0.16, 10, shadeColor(cols.tinaco, 0.85));

  // Screened HVAC unit
  const hvX = cx + (rng() - 0.5) * (width * 0.2);
  const hvZ = cz - depth * 0.16;
  boxY0(pools.white, hvX, roofY + 0.14, hvZ, 2.2, 1.05, 1.5, cols.elastomeric);
  // Louver screen framing
  boxY0(pools.metal, hvX, roofY + 0.14, hvZ + 0.88, 2.6, 1.15, 0.06, cols.metal);
  boxY0(pools.metal, hvX, roofY + 0.14, hvZ - 0.88, 2.6, 1.15, 0.06, cols.metal);
  boxY0(pools.metal, hvX - 1.28, roofY + 0.14, hvZ, 0.06, 1.15, 1.82, cols.metal);
  boxY0(pools.metal, hvX + 1.28, roofY + 0.14, hvZ, 0.06, 1.15, 1.82, cols.metal);
}

/** Add a heritage Guadalajara cast-iron streetlamp with warm amber globe lantern. */
function addStreetLamp(poolIron, poolGlow, x, y0, z, height, doubleArm, cols) {
  const mbI = poolIron.get(80);
  // Stepped octagonal base + tapered shaft
  mbI.addCylinder(x, y0, z, 0.24, 0.18, 0.42, 8, cols.iron, { groundY: y0 });
  mbI.addCylinder(x, y0 + 0.42, z, 0.14, 0.07, height - 0.42, 8, cols.iron, { groundY: y0 });
  if (doubleArm) {
    for (const s of [-1, 1]) {
      mbI.addTube([[x, y0 + height - 0.35, z], [x + s * 0.55, y0 + height + 0.05, z], [x + s * 0.72, y0 + height - 0.1, z]], 0.04, 6, cols.iron);
      const mbG = poolGlow.get(40);
      mbG.addSphere(x + s * 0.72, y0 + height - 0.12, z, 0.2, 0.24, 0.2, 6, 8, cols.amberGlow);
      mbI.addCylinder(x + s * 0.72, y0 + height + 0.1, z, 0.22, 0.04, 0.16, 8, cols.iron);
    }
  } else {
    const mbG = poolGlow.get(40);
    mbG.addSphere(x, y0 + height + 0.18, z, 0.22, 0.26, 0.22, 6, 8, cols.amberGlow);
    mbI.addCylinder(x, y0 + height + 0.42, z, 0.24, 0.04, 0.16, 8, cols.iron);
  }
}

/** Add a park bench with wrought-iron legs and warm timber slats. */
function addBench(poolIron, poolWood, x, y0, z, yaw, cols) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const seatL = 1.9;
  for (const lx of [-0.72, 0.72]) {
    boxY0(poolIron, x + lx * c, y0, z - lx * s, 0.08, 0.46, 0.48, cols.iron, { yaw });
    boxY0(poolIron, x + lx * c - 0.2 * s, y0 + 0.46, z - lx * s - 0.2 * c, 0.06, 0.48, 0.06, cols.iron, { yaw });
  }
  for (let i = 0; i < 4; i++) {
    const off = -0.18 + i * 0.12;
    boxY0(poolWood, x + off * s, y0 + 0.44, z + off * c, seatL, 0.045, 0.085, cols.wood, { yaw });
  }
  for (let i = 0; i < 2; i++) {
    const by = y0 + 0.62 + i * 0.18;
    boxY0(poolWood, x - 0.2 * s, by, z - 0.2 * c, seatL, 0.11, 0.04, cols.wood, { yaw });
  }
}

/** Add a cast-iron bollard with warm amber reflector ring. */
function addBollard(poolIron, poolGlow, x, y0, z, cols) {
  const mb = poolIron.get(36);
  mb.addCylinder(x, y0, z, 0.11, 0.09, 0.82, 8, cols.iron, { groundY: y0 });
  mb.addSphere(x, y0 + 0.84, z, 0.095, 0.075, 0.095, 4, 8, cols.iron);
  const mbG = poolGlow.get(20);
  mbG.addCylinder(x, y0 + 0.68, z, 0.098, 0.098, 0.06, 8, cols.amberGlow);
}

function buildC147() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  const rng = makeRng(14702026);

  const scene = new GltfSceneBuilder("C147_Calzada_Independencia_San_Juan_De_Dios");

  // Warm Zero-Blue OLED Guadalajara PBR Materials
  const matConcrete = scene.addMaterial("Concreto_Banqueta_Calzada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matAsphalt = scene.addMaterial("Asfalto_Basalto_Avenida", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.9,
  });
  const matCantera = scene.addMaterial("Cantera_Crema_Ocre_Centro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Teja_Barro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matWhiteRoof = scene.addMaterial("Elastomerico_Azotea_Blanco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matIron = scene.addMaterial("Herreria_Hierro_Forjado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.34,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Calido", {
    baseColorFactor: [0.34, 0.27, 0.2, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.1,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Vegetacion_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.88,
  });
  const matAmberGlow = scene.addMaterial("Luminaria_Ambar_OLED", {
    baseColorFactor: [1, 0.8, 0.42, 1],
    emissiveFactor: [0.95, 0.62, 0.18],
    metallicFactor: 0.0,
    roughnessFactor: 0.2,
  });
  const matSignGreen = scene.addMaterial("Toldo_Y_Senal_Verde_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.64,
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (strictly warm, zero cool-blue/cyan)
  const cols = {
    cream: hexToLinear("#DFC5A2"),
    ochre: hexToLinear("#C9A173"),
    terracotta: hexToLinear("#8E4B32"),
    parapet: shadeColor(hexToLinear("#DFC5A2"), 0.94),
    charcoal: hexToLinear("#3A3632"),
    green: hexToLinear("#2D6A4F"),
    amber: hexToLinear("#FFB74D"),
    amberGlow: hexToLinear("#FFB74D"),
    tactileYellow: hexToLinear("#E8A317"),
    sidewalk: shadeColor(hexToLinear("#DFC5A2"), 0.78),
    curb: shadeColor(hexToLinear("#C9A173"), 0.72),
    pitCurb: shadeColor(hexToLinear("#3A3632"), 1.18),
    asphalt: shadeColor(hexToLinear("#3A3632"), 0.88),
    stripe: shadeColor(hexToLinear("#DFC5A2"), 0.96),
    bark: hexToLinear("#5C4033"),
    soil: hexToLinear("#4A3728"),
    jacaranda: hexToLinear("#7E5B6E"), // warm muted plum-mauve blossom (zero cool blue!)
    primavera: hexToLinear("#D8A63D"), // golden yellow primavera blossom
    iron: shadeColor(hexToLinear("#3A3632"), 0.74),
    metal: shadeColor(hexToLinear("#3A3632"), 1.1),
    tinaco: shadeColor(hexToLinear("#3A3632"), 0.82),
    wood: hexToLinear("#7C4D2B"),
    glass: hexToLinear("#3B3026"),
    darkGlass: hexToLinear("#2E2620"),
    skyGlass: hexToLinear("#5C4A38"),
    elastomeric: shadeColor(hexToLinear("#DFC5A2"), 1.05),
    trim: shadeColor(hexToLinear("#DFC5A2"), 0.98),
  };

  // Required part groups (exact names from WORK_QUEUE.json + entrance_main)
  const grpSidewalk = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
  const grpRamps = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
  const grpAprons = scene.createMeshGroup("Recessed_Driveway_Aprons");
  const grpTrees = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
  const grpNorth = scene.createMeshGroup("North_Facade_Block_Stepped");
  const grpSouth = scene.createMeshGroup("South_Facade_Block_Stepped");
  const grpAzoteas = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
  const grpStreet = scene.createMeshGroup("Streetlamps_Bollards_Signage");
  const grpEntrance = scene.createMeshGroup("entrance_main");

  const swConc = createPrimPool(grpSidewalk, matConcrete, "sw_conc");
  const swAsph = createPrimPool(grpSidewalk, matAsphalt, "sw_asph");
  const swTrim = createPrimPool(grpSidewalk, matCantera, "sw_trim");

  const rmConc = createPrimPool(grpRamps, matConcrete, "rm_conc");
  const rmYellow = createPrimPool(grpRamps, matAmberGlow, "rm_yellow");

  const apConc = createPrimPool(grpAprons, matConcrete, "ap_conc");
  const apDark = createPrimPool(grpAprons, matAsphalt, "ap_dark");

  const trCurb = createPrimPool(grpTrees, matConcrete, "tr_curb");
  const trBark = createPrimPool(grpTrees, matTerracotta, "tr_bark");
  const trCan = createPrimPool(grpTrees, matFoliage, "tr_can");

  const nPools = {
    wall: createPrimPool(grpNorth, matCantera, "n_wall"),
    trim: createPrimPool(grpNorth, matCantera, "n_trim"),
    glass: createPrimPool(grpNorth, matGlass, "n_glass"),
    iron: createPrimPool(grpNorth, matIron, "n_iron"),
    awning: createPrimPool(grpNorth, matSignGreen, "n_awn"),
  };

  const sPools = {
    wall: createPrimPool(grpSouth, matCantera, "s_wall"),
    trim: createPrimPool(grpSouth, matCantera, "s_trim"),
    glass: createPrimPool(grpSouth, matGlass, "s_glass"),
    iron: createPrimPool(grpSouth, matIron, "s_iron"),
    awning: createPrimPool(grpSouth, matSignGreen, "s_awn"),
  };

  const azPools = {
    terra: createPrimPool(grpAzoteas, matTerracotta, "az_terra"),
    white: createPrimPool(grpAzoteas, matWhiteRoof, "az_white"),
    metal: createPrimPool(grpAzoteas, matIron, "az_metal"),
    glass: createPrimPool(grpAzoteas, matGlass, "az_glass"),
  };

  const stIron = createPrimPool(grpStreet, matIron, "st_iron");
  const stGlow = createPrimPool(grpStreet, matAmberGlow, "st_glow");
  const stGreen = createPrimPool(grpStreet, matSignGreen, "st_green");
  const stWood = createPrimPool(grpStreet, matTerracotta, "st_wood");
  const stTrim = createPrimPool(grpStreet, matCantera, "st_trim");

  const enWall = createPrimPool(grpEntrance, matCantera, "en_wall");
  const enTrim = createPrimPool(grpEntrance, matCantera, "en_trim");
  const enIron = createPrimPool(grpEntrance, matIron, "en_iron");
  const enGlass = createPrimPool(grpEntrance, matGlass, "en_glass");
  const enGlow = createPrimPool(grpEntrance, matAmberGlow, "en_glow");

  // ---------------------------------------------------------------------------
  // 1. ROADWAY, 0.16m RAISED BANQUETAS & BEVELED CURBS (X in [-34, 34], Z in [-46, 46])
  // ---------------------------------------------------------------------------
  const H_CURB = 0.16;

  // Base roadway slab resting strictly at Y = 0.000
  boxY0(swAsph, 0, 0.0, 0, 68.0, 0.04, 92.0, cols.asphalt);

  // Subtle warm-cream crosswalk zebra stripes along Calzada Independencia (X = -28, 0, +28)
  for (const cx of [-29.0, 0.0, 29.0]) {
    for (let z = -8.2; z <= 8.2; z += 1.45) {
      if (Math.abs(z) < 2.3) continue; // skip central camellon median
      boxY0(swTrim, cx, 0.04, z, 2.4, 0.014, 0.55, cols.stripe, { skipBottom: true });
    }
  }
  // Dashed lane divider lines along Calzada Independencia
  for (const lz of [-5.6, 5.6]) {
    for (let x = -26.0; x <= 26.0; x += 5.2) {
      boxY0(swTrim, x, 0.04, lz, 2.2, 0.012, 0.14, cols.amber, { skipBottom: true });
    }
  }

  // North Block continuous raised 0.16m banqueta (X in [-34, +34], Z in [-46, -9])
  boxY0(swConc, 0, 0.0, -27.5, 68.0, H_CURB, 37.0, cols.sidewalk);
  // South Block continuous raised 0.16m banqueta (X in [-34, +34], Z in [+9, +46])
  boxY0(swConc, 0, 0.0, 27.5, 68.0, H_CURB, 37.0, cols.sidewalk);
  // Central Camellon (raised promenade median along Calzada Independencia, X in [-27, +27], Z in [-2.2, +2.2])
  boxY0(swConc, 0, 0.0, 0.0, 54.0, H_CURB, 4.4, shadeColor(cols.sidewalk, 1.03));

  // Beveled curbs along boulevard edges (North edge at Z = -9.0, South edge at Z = +9.0)
  // Leave clean openings for recessed driveway aprons at X = -24 and X = +24 (width 4.0m)
  const curbSegsX = [
    [-33.8, -26.0],
    [-22.0, -2.0],
    [2.0, 22.0],
    [26.0, 33.8],
  ];
  for (const [x0, x1] of curbSegsX) {
    addCurbStripX(swConc, x0, x1, -9.0, 1, H_CURB, cols.curb);
    addCurbStripX(swConc, x0, x1, 9.0, -1, H_CURB, cols.curb);
  }
  // Camellon perimeter beveled curbs
  addCurbStripX(swConc, -27.0, 27.0, -2.2, -1, H_CURB, cols.curb);
  addCurbStripX(swConc, -27.0, 27.0, 2.2, 1, H_CURB, cols.curb);
  addCurbStripZ(swConc, -2.2, 2.2, -27.0, -1, H_CURB, cols.curb);
  addCurbStripZ(swConc, -2.2, 2.2, 27.0, 1, H_CURB, cols.curb);

  // Outer perimeter beveled curbs (North/South ends and East/West cross-streets)
  addCurbStripX(swConc, -33.8, 33.8, -46.0, -1, H_CURB, cols.curb);
  addCurbStripX(swConc, -33.8, 33.8, 46.0, 1, H_CURB, cols.curb);
  addCurbStripZ(swConc, -45.8, -9.2, -34.0, -1, H_CURB, cols.curb);
  addCurbStripZ(swConc, -45.8, -9.2, 34.0, 1, H_CURB, cols.curb);
  addCurbStripZ(swConc, 9.2, 45.8, -34.0, -1, H_CURB, cols.curb);
  addCurbStripZ(swConc, 9.2, 45.8, 34.0, 1, H_CURB, cols.curb);

  // Paving joint scorelines on sidewalks for crisp realism
  for (let x = -30; x <= 30; x += 6) {
    boxY0(swTrim, x, H_CURB, -11.5, 0.06, 0.01, 4.9, shadeColor(cols.curb, 0.88), { skipBottom: true });
    boxY0(swTrim, x, H_CURB, 11.5, 0.06, 0.01, 4.9, shadeColor(cols.curb, 0.88), { skipBottom: true });
  }

  // ---------------------------------------------------------------------------
  // 2. WHEELCHAIR TACTILE CORNER RAMPS
  // ---------------------------------------------------------------------------
  // Corner ramps at boulevard intersections & crosswalks
  addTactileRamp(rmConc, rmYellow, -31.8, -9.7, 2.2, 1.5, 1, 0, H_CURB, cols.curb, cols.tactileYellow);
  addTactileRamp(rmConc, rmYellow, 31.8, -9.7, 2.2, 1.5, 1, 0, H_CURB, cols.curb, cols.tactileYellow);
  addTactileRamp(rmConc, rmYellow, -31.8, 9.7, 2.2, 1.5, -1, 0, H_CURB, cols.curb, cols.tactileYellow);
  addTactileRamp(rmConc, rmYellow, 31.8, 9.7, 2.2, 1.5, -1, 0, H_CURB, cols.curb, cols.tactileYellow);
  // Central midblock crosswalk ramps (directly serving entrance_main!)
  addTactileRamp(rmConc, rmYellow, 0.0, -9.7, 3.2, 1.5, 1, 0, H_CURB, cols.curb, cols.tactileYellow);
  addTactileRamp(rmConc, rmYellow, 0.0, 9.7, 3.2, 1.5, -1, 0, H_CURB, cols.curb, cols.tactileYellow);
  // Camellon crosswalk ramps
  addTactileRamp(rmConc, rmYellow, -26.2, 0.0, 2.4, 1.5, 0, -1, H_CURB, cols.curb, cols.tactileYellow);
  addTactileRamp(rmConc, rmYellow, 26.2, 0.0, 2.4, 1.5, 0, 1, H_CURB, cols.curb, cols.tactileYellow);
  // Outer corners facing East/West
  addTactileRamp(rmConc, rmYellow, -33.2, -43.8, 2.0, 1.4, 0, -1, H_CURB, cols.curb, cols.tactileYellow);
  addTactileRamp(rmConc, rmYellow, 33.2, -43.8, 2.0, 1.4, 0, 1, H_CURB, cols.curb, cols.tactileYellow);
  addTactileRamp(rmConc, rmYellow, -33.2, 43.8, 2.0, 1.4, 0, -1, H_CURB, cols.curb, cols.tactileYellow);
  addTactileRamp(rmConc, rmYellow, 33.2, 43.8, 2.0, 1.4, 0, 1, H_CURB, cols.curb, cols.tactileYellow);

  // ---------------------------------------------------------------------------
  // 3. RECESSED DRIVEWAY APRONS (service bays on North & South banquetas)
  // ---------------------------------------------------------------------------
  addDrivewayApron(apConc, -24.0, -11.4, 4.0, 2.6, 1, H_CURB, cols.sidewalk, cols.charcoal);
  addDrivewayApron(apConc, 24.0, -11.4, 4.0, 2.6, 1, H_CURB, cols.sidewalk, cols.charcoal);
  addDrivewayApron(apConc, -24.0, 11.4, 4.0, 2.6, -1, H_CURB, cols.sidewalk, cols.charcoal);
  addDrivewayApron(apConc, 24.0, 11.4, 4.0, 2.6, -1, H_CURB, cols.sidewalk, cols.charcoal);
  // Apron threshold backing strips
  for (const ax of [-24.0, 24.0]) {
    boxY0(apDark, ax, H_CURB, -13.1, 3.8, 0.018, 0.22, cols.charcoal, { skipBottom: true });
    boxY0(apDark, ax, H_CURB, 13.1, 3.8, 0.018, 0.22, cols.charcoal, { skipBottom: true });
  }

  // ---------------------------------------------------------------------------
  // 4. OFF-ASPHALT TREE PITS: JACARANDA & PRIMAVERA CANOPIES
  // ---------------------------------------------------------------------------
  const treeSpots = [
    // Central camellon (strictly inside raised median, off asphalt)
    { x: -18.5, z: 0.0, kind: "jacaranda", size: 2.3 },
    { x: -9.5, z: 0.0, kind: "primavera", size: 2.3 },
    { x: 0.0, z: 0.0, kind: "jacaranda", size: 2.4 },
    { x: 9.5, z: 0.0, kind: "primavera", size: 2.3 },
    { x: 18.5, z: 0.0, kind: "jacaranda", size: 2.3 },
    // North banqueta tree pits (clear of driveways at ±24 and main entrance at 0)
    { x: -14.5, z: -11.4, kind: "primavera", size: 2.0 },
    { x: -7.5, z: -11.4, kind: "jacaranda", size: 2.0 },
    { x: 7.5, z: -11.4, kind: "jacaranda", size: 2.0 },
    { x: 14.5, z: -11.4, kind: "primavera", size: 2.0 },
    // South banqueta tree pits
    { x: -14.5, z: 11.4, kind: "jacaranda", size: 2.0 },
    { x: -7.5, z: 11.4, kind: "primavera", size: 2.0 },
    { x: 7.5, z: 11.4, kind: "primavera", size: 2.0 },
    { x: 14.5, z: 11.4, kind: "jacaranda", size: 2.0 },
  ];
  for (const spot of treeSpots) {
    addTreeInPit(trCurb, trBark, trCan, spot.x, spot.z, H_CURB, spot.size, rng, spot.kind, cols);
  }

  // ---------------------------------------------------------------------------
  // 5. NORTH FACADE BLOCK STEPPED (Z in [-42, -14], facing +Z Calzada Independencia)
  //    Center bay (X in [-6, +6]) hosts TRUE OPEN hollow walkable entrance_main!
  // ---------------------------------------------------------------------------
  const northBays = [
    { cx: -24.0, cz: -28.0, width: 12.0, depth: 28.0, floors: 3, floorH: 3.3, groundH: 4.5, faceSignZ: 1, wallCol: cols.cream, trimCol: cols.trim, awningCol: null, hasArcade: true, hasBackWindows: true },
    { cx: -12.0, cz: -28.0, width: 12.0, depth: 28.0, floors: 4, floorH: 3.25, groundH: 4.4, faceSignZ: 1, wallCol: cols.ochre, trimCol: cols.cream, awningCol: cols.green, hasArcade: false, hasBackWindows: true },
    // Center bay (-6..+6) built below with hollow entrance_main!
    { cx: 12.0, cz: -28.0, width: 12.0, depth: 28.0, floors: 3, floorH: 3.15, groundH: 4.3, faceSignZ: 1, wallCol: shadeColor(cols.terracotta, 1.15), trimCol: cols.cream, awningCol: cols.green, hasArcade: false, hasBackWindows: true },
    { cx: 24.0, cz: -28.0, width: 12.0, depth: 28.0, floors: 2, floorH: 3.6, groundH: 4.6, faceSignZ: 1, wallCol: shadeColor(cols.cream, 0.96), trimCol: cols.ochre, awningCol: null, hasArcade: true, hasBackWindows: true },
  ];
  for (const cfg of northBays) {
    const roofY = addFacadeBuilding(nPools, cfg, cols);
    populateAzotea(azPools, cfg.cx, cfg.cz, cfg.width, cfg.depth, roofY, 1.0, rng, cols);
  }

  // Center Tower Body behind the hollow vestibule (Z in [-42, -20.4], X in [-6, +6])
  // Vestibule occupies X in [-2.4, +2.4], Y in [0.16, 5.56], Z in [-20.4, -14.0] (depth = 6.4m!)
  const TOWER_H = 15.8;
  const VEST_W = 4.8;
  const VEST_H = 5.4;
  const VEST_D = 6.4;
  const Z_FACADE = -14.0;
  const Z_VEST_BACK = Z_FACADE - VEST_D; // -20.4

  // Rear solid section of the center tower (behind Z = -20.4)
  boxY0(nPools.wall, 0.0, H_CURB, (Z_VEST_BACK - 42.0) * 0.5, 12.0, TOWER_H, 42.0 - Math.abs(Z_VEST_BACK), cols.cream);
  // Left wing flanking the hollow vestibule (X in [-6.0, -2.4], Z in [-20.4, -14.0])
  boxY0(nPools.wall, -4.2, H_CURB, Z_FACADE - VEST_D * 0.5, 3.6, VEST_H, VEST_D, cols.cream);
  // Right wing flanking the hollow vestibule (X in [+2.4, +6.0], Z in [-20.4, -14.0])
  boxY0(nPools.wall, 4.2, H_CURB, Z_FACADE - VEST_D * 0.5, 3.6, VEST_H, VEST_D, cols.cream);
  // Upper transom / stories spanning cleanly ABOVE the doorway (Y from H_CURB + VEST_H upward!)
  boxY0(nPools.wall, 0.0, H_CURB + VEST_H, Z_FACADE - VEST_D * 0.5, 12.0, TOWER_H - VEST_H, VEST_D, cols.cream);

  // Upper tower decorative windows, balconies & cornice
  for (let f = 0; f < 3; f++) {
    const wy = H_CURB + VEST_H + 1.05 + f * 3.15;
    for (const wx of [-3.8, 0.0, 3.8]) {
      addWindowUnit(nPools.trim, nPools.glass, nPools.iron, wx, wy, Z_FACADE, 1, 1.55, 2.05, f < 2, {
        trim: cols.ochre,
        glass: cols.glass,
        iron: cols.iron,
      });
    }
    // Rear windows on center tower
    for (const wx of [-3.6, 0.0, 3.6]) {
      addWindowUnit(nPools.trim, nPools.glass, nPools.iron, wx, wy, -42.0, -1, 1.45, 1.9, false, {
        trim: cols.ochre,
        glass: cols.glass,
        iron: cols.iron,
      });
    }
  }
  const mbTowCorn = nPools.trim.get(180);
  mbTowCorn.addCorniceProfile(-6.1, H_CURB + TOWER_H - 0.18, Z_FACADE + 0.2, 12.2, 0.52, null, cols.ochre, { axis: "x", dir: 1 });
  // Stepped classical crown pediment on center tower (peak height ~17.6m, strictly <= 18m)
  boxY0(nPools.trim, 0.0, H_CURB + TOWER_H, Z_FACADE - 0.4, 7.6, 1.15, 0.85, cols.ochre);
  boxY0(nPools.trim, 0.0, H_CURB + TOWER_H + 1.15, Z_FACADE - 0.35, 3.8, 0.62, 0.88, cols.cream);
  // Warm amber clock medallion on crown
  const mbClock = stGlow.get(40);
  mbClock.addCylinder(0.0, H_CURB + TOWER_H + 0.55, Z_FACADE + 0.08, 0.42, 0.42, 0.08, 12, cols.amberGlow);
  populateAzotea(azPools, 0.0, -28.0, 12.0, 28.0, H_CURB + TOWER_H, 0.95, rng, cols);

  // ---------------------------------------------------------------------------
  // 6. ENTRANCE_MAIN — TRUE OPEN WALKABLE PORTAL ON +Z FRONT (Z = -14.0, X = 0)
  //    Width = 4.8m (>=2.8m), Height = 5.4m (>=3.4m), Hollow Depth = 6.4m (>=4.8m)
  // ---------------------------------------------------------------------------
  // Vestibule floor (travertine paving slab flush with sidewalk Y = 0.16)
  boxY0(enTrim, 0.0, 0.0, Z_FACADE - VEST_D * 0.5, VEST_W + 0.4, H_CURB, VEST_D + 0.4, shadeColor(cols.cream, 0.92));
  // Interior left & right walls of hollow vestibule
  boxY0(enWall, -VEST_W * 0.5 - 0.15, H_CURB, Z_FACADE - VEST_D * 0.5, 0.3, VEST_H, VEST_D, shadeColor(cols.cream, 0.95));
  boxY0(enWall, VEST_W * 0.5 + 0.15, H_CURB, Z_FACADE - VEST_D * 0.5, 0.3, VEST_H, VEST_D, shadeColor(cols.cream, 0.95));
  // Rear interior lobby wall at Z = -20.4 with bronze-framed recessed double doors
  boxY0(enWall, 0.0, H_CURB, Z_VEST_BACK - 0.12, VEST_W + 0.3, VEST_H, 0.24, shadeColor(cols.ochre, 0.92));
  boxY0(enGlass, 0.0, H_CURB + 0.08, Z_VEST_BACK + 0.06, 2.8, 3.3, 0.08, cols.glass);
  boxY0(enIron, 0.0, H_CURB + 0.08, Z_VEST_BACK + 0.11, 0.08, 3.3, 0.08, cols.iron);
  boxY0(enIron, -1.42, H_CURB + 0.08, Z_VEST_BACK + 0.11, 0.09, 3.35, 0.09, cols.iron);
  boxY0(enIron, 1.42, H_CURB + 0.08, Z_VEST_BACK + 0.11, 0.09, 3.35, 0.09, cols.iron);
  boxY0(enIron, 0.0, H_CURB + 3.38, Z_VEST_BACK + 0.11, 2.94, 0.1, 0.09, cols.iron);

  // Coffered vestibule ceiling + warm amber recessed cove light strips
  boxY0(enTrim, 0.0, H_CURB + VEST_H - 0.18, Z_FACADE - VEST_D * 0.5, VEST_W + 0.3, 0.18, VEST_D, shadeColor(cols.cream, 0.88));
  for (let cz = Z_FACADE - 1.2; cz >= Z_VEST_BACK + 1.0; cz -= 1.8) {
    boxY0(enTrim, 0.0, H_CURB + VEST_H - 0.3, cz, VEST_W, 0.14, 0.22, cols.ochre);
  }
  boxY0(enGlow, -1.9, H_CURB + VEST_H - 0.24, Z_FACADE - VEST_D * 0.5, 0.12, 0.06, VEST_D - 0.8, cols.amberGlow);
  boxY0(enGlow, 1.9, H_CURB + VEST_H - 0.24, Z_FACADE - VEST_D * 0.5, 0.12, 0.06, VEST_D - 0.8, cols.amberGlow);

  // Sculpted fluted pilasters framing exterior portal jambs
  const mbPil = enTrim.get(220);
  mbPil.addCylinder(-VEST_W * 0.5 - 0.22, H_CURB, Z_FACADE + 0.26, 0.3, 0.25, VEST_H - 0.35, 16, cols.ochre, { flutes: 10 });
  mbPil.addCylinder(VEST_W * 0.5 + 0.22, H_CURB, Z_FACADE + 0.26, 0.3, 0.25, VEST_H - 0.35, 16, cols.ochre, { flutes: 10 });
  // Portal lintel arch surround & keystone
  boxY0(enTrim, 0.0, H_CURB + VEST_H - 0.05, Z_FACADE + 0.28, VEST_W + 1.25, 0.45, 0.56, cols.ochre);
  boxY0(enTrim, 0.0, H_CURB + VEST_H + 0.1, Z_FACADE + 0.42, 0.58, 0.68, 0.36, shadeColor(cols.cream, 1.02));

  // Cantilevered dark wrought-iron & amber glass marquee/canopy above opening (never blocking walk path!)
  const marqY = H_CURB + VEST_H - 0.62;
  const marqD = 2.05;
  boxY0(enIron, 0.0, marqY, Z_FACADE + marqD * 0.5 + 0.15, VEST_W + 1.6, 0.12, marqD, cols.iron);
  boxY0(enGlass, 0.0, marqY + 0.11, Z_FACADE + marqD * 0.5 + 0.15, VEST_W + 1.2, 0.05, marqD - 0.3, cols.skyGlass);
  // Diagonal iron tie rods suspending marquee
  const mbTie = enIron.get(80);
  mbTie.addTube([[-2.7, marqY + 0.1, Z_FACADE + 1.85], [-2.7, marqY + 1.4, Z_FACADE + 0.08]], 0.032, 6, cols.iron);
  mbTie.addTube([[2.7, marqY + 0.1, Z_FACADE + 1.85], [2.7, marqY + 1.4, Z_FACADE + 0.08]], 0.032, 6, cols.iron);
  // Warm flanking portal sconces
  for (const sx of [-3.05, 3.05]) {
    boxY0(enIron, sx, H_CURB + 2.8, Z_FACADE + 0.24, 0.14, 0.26, 0.22, cols.iron);
    const mbSc = enGlow.get(32);
    mbSc.addSphere(sx, H_CURB + 2.95, Z_FACADE + 0.34, 0.14, 0.18, 0.14, 6, 8, cols.amberGlow);
  }

  // ---------------------------------------------------------------------------
  // 7. SOUTH FACADE BLOCK STEPPED (Z in [+14, +42], facing -Z onto Calzada Independencia)
  // ---------------------------------------------------------------------------
  const southBays = [
    { cx: -24.0, cz: 28.0, width: 12.0, depth: 28.0, floors: 2, floorH: 3.4, groundH: 4.4, faceSignZ: -1, wallCol: cols.ochre, trimCol: cols.cream, awningCol: null, hasArcade: true, hasBackWindows: true },
    { cx: -11.5, cz: 28.0, width: 13.0, depth: 28.0, floors: 4, floorH: 3.3, groundH: 4.4, faceSignZ: -1, wallCol: cols.cream, trimCol: cols.ochre, awningCol: cols.green, hasArcade: false, hasBackWindows: true },
    { cx: 0.0, cz: 28.0, width: 10.0, depth: 28.0, floors: 3, floorH: 3.2, groundH: 4.6, faceSignZ: -1, wallCol: shadeColor(cols.terracotta, 1.1), trimCol: cols.cream, awningCol: null, hasArcade: true, hasBackWindows: true },
    { cx: 11.5, cz: 28.0, width: 13.0, depth: 28.0, floors: 4, floorH: 3.1, groundH: 4.2, faceSignZ: -1, wallCol: shadeColor(cols.ochre, 1.04), trimCol: cols.cream, awningCol: cols.green, hasArcade: false, hasBackWindows: true },
    { cx: 24.0, cz: 28.0, width: 12.0, depth: 28.0, floors: 3, floorH: 3.05, groundH: 4.2, faceSignZ: -1, wallCol: shadeColor(cols.cream, 0.95), trimCol: cols.terracotta, awningCol: null, hasArcade: true, hasBackWindows: true },
  ];
  for (const cfg of southBays) {
    const roofY = addFacadeBuilding(sPools, cfg, cols);
    populateAzotea(azPools, cfg.cx, cfg.cz, cfg.width, cfg.depth, roofY, 0.95, rng, cols);
  }

  // ---------------------------------------------------------------------------
  // 8. STREETLAMPS, BOLLARDS, BENCHES & SIGNAGE
  // ---------------------------------------------------------------------------
  // Double-arm heritage lamps along central camellon median
  for (const lx of [-22.5, -13.5, -4.5, 4.5, 13.5, 22.5]) {
    addStreetLamp(stIron, stGlow, lx, H_CURB, 0.0, 5.4, true, cols);
  }
  // Single-arm lamps along North & South banquetas
  for (const lx of [-29.0, -18.0, -6.0, 6.0, 18.0, 29.0]) {
    addStreetLamp(stIron, stGlow, lx, H_CURB, -9.8, 4.8, false, cols);
    addStreetLamp(stIron, stGlow, lx, H_CURB, 9.8, 4.8, false, cols);
  }
  // Heritage park benches on the central camellon promenade
  for (const bx of [-14.0, -4.5, 4.5, 14.0]) {
    addBench(stIron, stWood, bx, H_CURB, 1.35, Math.PI, cols);
    addBench(stIron, stWood, bx, H_CURB, -1.35, 0.0, cols);
  }
  // Cast-iron bollards protecting corner ramps & entrance_main plaza
  for (const bx of [-3.6, -2.6, 2.6, 3.6]) {
    addBollard(stIron, stGlow, bx, H_CURB, -9.9, cols);
    addBollard(stIron, stGlow, bx, H_CURB, 9.9, cols);
  }
  for (const bx of [-32.8, -30.8, 30.8, 32.8]) {
    addBollard(stIron, stGlow, bx, H_CURB, -9.5, cols);
    addBollard(stIron, stGlow, bx, H_CURB, 9.5, cols);
  }

  // Green heritage Guadalajara street signs ("Calzada Independencia") on corner posts
  for (const sx of [-31.0, 31.0]) {
    const sz = sx < 0 ? -10.5 : 10.5;
    const mbP = stIron.get(32);
    mbP.addCylinder(sx, H_CURB, sz, 0.055, 0.055, 3.2, 8, cols.iron, { groundY: H_CURB });
    boxY0(stGreen, sx, H_CURB + 2.85, sz, 1.35, 0.34, 0.07, cols.green);
    boxY0(stTrim, sx, H_CURB + 2.91, sz + 0.04, 1.15, 0.06, 0.02, cols.amber);
    boxY0(stTrim, sx, H_CURB + 2.91, sz - 0.04, 1.15, 0.06, 0.02, cols.amber);
  }

  // ---------------------------------------------------------------------------
  // 9. ASSEMBLE SCENE HIERARCHY (exact root & requiredParts)
  // ---------------------------------------------------------------------------
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNodeIndices = [
    scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grpSidewalk.index }),
    scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grpRamps.index }),
    scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grpAprons.index }),
    scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grpTrees.index }),
    scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grpNorth.index }),
    scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grpSouth.index }),
    scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grpAzoteas.index }),
    scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grpStreet.index }),
    scene.addNode({ name: "entrance_main", mesh: grpEntrance.index }),
  ];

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

  const glbStats = scene.writeGlb(outGlb);
  const parts = [
    rootName,
    ...entry.requiredParts.filter((p) => p !== rootName),
    "entrance_main",
  ];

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
    streetFrontAzimuthDeg: entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts,
    entrances: [
      {
        id: "entrance_main",
        streetName: "Calzada Independencia",
        side: "+Z",
        localX: 0,
        localZ: Z_FACADE,
        widthM: VEST_W,
        heightM: VEST_H,
        hollowDepthM: VEST_D,
      },
    ],
    stats: {
      bytes: glbStats.bytes,
      kb: Number((glbStats.bytes / 1024).toFixed(2)),
      vertices: glbStats.vertices,
      triangles: glbStats.triangles,
      nodes: glbStats.nodes,
      meshes: glbStats.meshes,
      materials: glbStats.materials,
      bboxMin: glbStats.bboxMin ?? [-34, 0, -46],
      bboxMax: glbStats.bboxMax ?? [34, 17.73, 46],
    },
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(
    `[OK] Built ${entry.id} -> ${entry.glbFile} (${manifest.stats.kb} KB, ${manifest.stats.triangles} tris, ${manifest.stats.vertices} verts, ${manifest.stats.nodes} nodes)`
  );
}

buildC147();
