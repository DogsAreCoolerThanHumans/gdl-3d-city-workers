#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C76
 * Estancia Bloque Sebastian Bach y Hector Berlioz (La Estancia, Zapopan)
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
const SHARD_ID = "C76";
const BUILDER_NAME = "build_C76.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Sebastian Bach";
const CROSS_STREET_NAME = "Av. Hector Berlioz";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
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

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);

  const gridPts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const ivPrev = Math.max(0, iv - 1);
    const ivNext = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuPrev = Math.max(0, iu - 1);
      const iuNext = Math.min(nu, iu + 1);
      const p = gridPts[iv * (nu + 1) + iu];
      const pu0 = gridPts[iv * (nu + 1) + iuPrev];
      const pu1 = gridPts[iv * (nu + 1) + iuNext];
      const pv0 = gridPts[ivPrev * (nu + 1) + iu];
      const pv1 = gridPts[ivNext * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.26, 1.06));
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shaded
      );
    }
  }

  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = vIds[iv * stride + iu];
      const b = vIds[iv * stride + iu + 1];
      const c = vIds[(iv + 1) * stride + iu + 1];
      const d = vIds[(iv + 1) * stride + iu];
      if (!flip) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(a, d, c, b);
      }
    }
  }
}

function addBeveledSidewalkIsland(pool, x0, x1, z0, z1, topY, baseY, colTop, colCurb, colJoint, opts = {}) {
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const w = x1 - x0;
  const d = z1 - z0;
  const bevel = 0.14;
  const h = topY - baseY;

  // Scored top deck using parametric patch for subtle expansion-joint color rhythm
  const nu = Math.max(24, Math.round(w * 0.9));
  const nv = Math.max(18, Math.round(d * 0.6));
  addParametricPatch(
    pool,
    nu,
    nv,
    (u, v) => {
      const x = x0 + bevel + u * (w - bevel * 2);
      const z = z1 - bevel - v * (d - bevel * 2);
      const seam = Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.06 || Math.abs(Math.sin(z * Math.PI * 0.5)) < 0.06;
      return [x, topY - (seam ? 0.004 : 0.0), z];
    },
    (u, v, p) => {
      const edgeBand = p[0] < x0 + 0.55 || p[0] > x1 - 0.55 || p[2] < z0 + 0.55 || p[2] > z1 - 0.55;
      if (edgeBand) return colCurb;
      const tileCheck = (Math.floor((p[0] + 50) * 0.5) + Math.floor((p[2] + 50) * 0.5)) % 2 === 0;
      return tileCheck ? colTop : colJoint;
    },
    { groundY: baseY, uvScaleU: w * 0.5, uvScaleV: d * 0.5, aoStrength: 0.18 }
  );

  // 4 sloped beveled curbs dropping from topY to baseY
  const mb = pool.get(512);
  const bx0 = x0 + bevel;
  const bx1 = x1 - bevel;
  const bz0 = z0 + bevel;
  const bz1 = z1 - bevel;
  const curbCol = shadeColor(colCurb, 0.96);
  const faceOpts = { groundY: baseY, aoStrength: 0.28, uvScale: 0.5, ...opts };

  // +Z (South curb face)
  mb.addFlatQuad([x0, baseY, z1], [x1, baseY, z1], [bx1, topY, bz1], [bx0, topY, bz1], curbCol, faceOpts);
  // -Z (North curb face)
  mb.addFlatQuad([x1, baseY, z0], [x0, baseY, z0], [bx0, topY, bz0], [bx1, topY, bz0], curbCol, faceOpts);
  // +X (East curb face)
  mb.addFlatQuad([x1, baseY, z1], [x1, baseY, z0], [bx1, topY, bz0], [bx1, topY, bz1], curbCol, faceOpts);
  // -X (West curb face)
  mb.addFlatQuad([x0, baseY, z0], [x0, baseY, z1], [bx0, topY, bz1], [bx0, topY, bz0], curbCol, faceOpts);

  // Raised curb header skirt slightly inboard for crisp beveled shadow catch
  mb.addBox(cx, topY - h * 0.5, z1 - 0.18, w - 0.36, h * 0.92, 0.18, shadeColor(colCurb, 0.90), { groundY: baseY, skipBottom: true });
  mb.addBox(cx, topY - h * 0.5, z0 + 0.18, w - 0.36, h * 0.92, 0.18, shadeColor(colCurb, 0.90), { groundY: baseY, skipBottom: true });
}

function addHollowWallBox(mb, cx, y0, cz, w, h, d, colWall, colPlinth, colTrim, opts = {}) {
  const wallT = opts.wallT ?? 0.28;
  const plinthH = opts.plinthH ?? 0.85;
  const baseY = y0;
  const cy = baseY + h * 0.5;
  const frontOpen = opts.frontOpening ?? null; // { xMin, xMax, yMax } in world coords

  // Back (-Z) wall
  mb.addBox(cx, cy, cz - d * 0.5 + wallT * 0.5, w, h, wallT, colWall, { groundY: baseY });
  // Left (-X) wall
  mb.addBox(cx - w * 0.5 + wallT * 0.5, cy, cz, wallT, h, d - wallT * 2, shadeColor(colWall, 0.96), { groundY: baseY });
  // Right (+X) wall
  mb.addBox(cx + w * 0.5 - wallT * 0.5, cy, cz, wallT, h, d - wallT * 2, shadeColor(colWall, 0.96), { groundY: baseY });

  // Front (+Z) wall — split into left bay, right bay, and upper transom when portal opening is declared
  const fz = cz + d * 0.5 - wallT * 0.5;
  if (frontOpen) {
    const xL0 = cx - w * 0.5;
    const xL1 = frontOpen.xMin;
    const xR0 = frontOpen.xMax;
    const xR1 = cx + w * 0.5;
    if (xL1 > xL0 + 0.05) {
      mb.addBox((xL0 + xL1) * 0.5, cy, fz, xL1 - xL0, h, wallT, colWall, { groundY: baseY });
    }
    if (xR1 > xR0 + 0.05) {
      mb.addBox((xR0 + xR1) * 0.5, cy, fz, xR1 - xR0, h, wallT, colWall, { groundY: baseY });
    }
    const openH = frontOpen.yMax - baseY;
    const upperH = h - openH;
    if (upperH > 0.05) {
      mb.addBox(
        (xL1 + xR0) * 0.5,
        frontOpen.yMax + upperH * 0.5,
        fz,
        xR0 - xL1,
        upperH,
        wallT,
        colWall,
        { groundY: baseY }
      );
    }
    // Split front plinth base around doorway so ZERO plinth blocks walk-in path!
    if (xL1 > xL0 + 0.05) {
      mb.addBox((xL0 + xL1) * 0.5, baseY + plinthH * 0.5, cz + d * 0.5 + 0.04, xL1 - xL0 + 0.04, plinthH, 0.14, colPlinth, { groundY: baseY });
    }
    if (xR1 > xR0 + 0.05) {
      mb.addBox((xR0 + xR1) * 0.5, baseY + plinthH * 0.5, cz + d * 0.5 + 0.04, xR1 - xR0 + 0.04, plinthH, 0.14, colPlinth, { groundY: baseY });
    }
  } else {
    mb.addBox(cx, cy, fz, w, h, wallT, colWall, { groundY: baseY });
    mb.addBox(cx, baseY + plinthH * 0.5, cz + d * 0.5 + 0.04, w + 0.06, plinthH, 0.14, colPlinth, { groundY: baseY });
  }

  // Rear & side plinth base courses
  mb.addBox(cx, baseY + plinthH * 0.5, cz - d * 0.5 - 0.04, w + 0.06, plinthH, 0.14, colPlinth, { groundY: baseY });
  mb.addBox(cx - w * 0.5 - 0.04, baseY + plinthH * 0.5, cz, 0.14, plinthH, d + 0.06, colPlinth, { groundY: baseY });
  mb.addBox(cx + w * 0.5 + 0.04, baseY + plinthH * 0.5, cz, 0.14, plinthH, d + 0.06, colPlinth, { groundY: baseY });

  // Mid-height & roof perimeter cornice moldings
  mb.addCorniceProfile(cx, baseY + h - 0.34, cz, 0, 0.38, null, colTrim, {
    wrapRect: [w + 0.14, d + 0.14],
    height: 0.36,
    groundY: baseY + h - 0.5,
  });
}

function addRecessedWindow(pools, wx, wy, wz, nx, nz, winW, winH, colTrim, colDark, colGlass, colHood) {
  const yaw = Math.atan2(nx, nz);
  const mbSt = pools.stone.get(180);
  const mbGl = pools.glass.get(60);
  const mbMt = pools.metal.get(120);
  const ox = (lx, ly, lz) => [wx + lx * Math.cos(yaw) + lz * Math.sin(yaw), wy + ly, wz - lx * Math.sin(yaw) + lz * Math.cos(yaw)];

  // Deep recessed glass backing
  const gp = ox(0, 0, -0.02);
  mbGl.addBox(gp[0], gp[1], gp[2], winW - 0.14, winH - 0.14, 0.06, colGlass, { yaw, groundY: wy - 1.0 });

  // 4 projecting masonry surround jambs/lintel/sill
  const jT = 0.14;
  const fD = 0.24;
  const leftP = ox(-winW * 0.5 + jT * 0.5, 0, 0.08);
  const rightP = ox(winW * 0.5 - jT * 0.5, 0, 0.08);
  const topP = ox(0, winH * 0.5 - jT * 0.5, 0.08);
  const sillP = ox(0, -winH * 0.5 - 0.04, 0.13);
  mbSt.addBox(leftP[0], leftP[1], leftP[2], jT, winH, fD, colTrim, { yaw, groundY: wy - 1.0 });
  mbSt.addBox(rightP[0], rightP[1], rightP[2], jT, winH, fD, colTrim, { yaw, groundY: wy - 1.0 });
  mbSt.addBox(topP[0], topP[1], topP[2], winW + 0.08, jT, fD + 0.04, colTrim, { yaw, groundY: wy - 1.0 });
  mbSt.addBox(sillP[0], sillP[1], sillP[2], winW + 0.22, 0.11, fD + 0.14, shadeColor(colTrim, 0.94), { yaw, groundY: wy - 1.0 });

  // Recessed iron mullions
  const mv = ox(0, 0, 0.02);
  mbMt.addBox(mv[0], mv[1], mv[2], 0.05, winH - 0.20, 0.05, colDark, { yaw, groundY: wy - 1.0 });
  mbMt.addBox(mv[0], mv[1] + winH * 0.14, mv[2], winW - 0.20, 0.045, 0.05, colDark, { yaw, groundY: wy - 1.0 });

  // Subtle shading hood on sun-facing windows
  if (colHood) {
    const hp = ox(0, winH * 0.5 + 0.08, 0.22);
    mbMt.addBox(hp[0], hp[1], hp[2], winW + 0.20, 0.07, 0.34, colHood, { yaw, groundY: wy });
  }
}

function addWroughtIronBalcony(pools, bx, by, bz, nx, nz, bW, bDepth, colSlab, colIron, colGlass, colTrim) {
  const yaw = Math.atan2(nx, nz);
  const mbSt = pools.stone.get(180);
  const mbMt = pools.metal.get(900);
  const mbGl = pools.glass.get(60);
  const ox = (lx, ly, lz) => [bx + lx * Math.cos(yaw) + lz * Math.sin(yaw), by + ly, bz - lx * Math.sin(yaw) + lz * Math.cos(yaw)];

  // French door glazing recess behind railing
  const dp = ox(0, 1.12, -0.02);
  mbGl.addBox(dp[0], dp[1], dp[2], bW * 0.72, 2.16, 0.07, colGlass, { yaw, groundY: by });
  const fpL = ox(-bW * 0.36 - 0.07, 1.14, 0.08);
  const fpR = ox(bW * 0.36 + 0.07, 1.14, 0.08);
  const fpT = ox(0, 2.24, 0.08);
  mbSt.addBox(fpL[0], fpL[1], fpL[2], 0.14, 2.24, 0.22, colTrim, { yaw, groundY: by });
  mbSt.addBox(fpR[0], fpR[1], fpR[2], 0.14, 2.24, 0.22, colTrim, { yaw, groundY: by });
  mbSt.addBox(fpT[0], fpT[1], fpT[2], bW * 0.72 + 0.32, 0.16, 0.26, colTrim, { yaw, groundY: by });
  const dm = ox(0, 1.12, 0.03);
  mbMt.addBox(dm[0], dm[1], dm[2], 0.05, 2.14, 0.06, colIron, { yaw, groundY: by });

  // Cantilevered balcony deck slab + scrolled corbel brackets
  const sp = ox(0, 0.07, bDepth * 0.5);
  mbSt.addBox(sp[0], sp[1], sp[2], bW, 0.14, bDepth, colSlab, { yaw, groundY: by });
  for (const sx of [-bW * 0.36, bW * 0.36]) {
    const bp = ox(sx, -0.14, bDepth * 0.35);
    mbSt.addBox(bp[0], bp[1], bp[2], 0.16, 0.30, bDepth * 0.65, shadeColor(colSlab, 0.88), { yaw, groundY: by - 0.3 });
  }

  // Wrought-iron top handrail & bottom rail
  const rlL = ox(-bW * 0.48, 1.02, bDepth - 0.06);
  const rlR = ox(bW * 0.48, 1.02, bDepth - 0.06);
  const bkL = ox(-bW * 0.48, 1.02, 0.05);
  const bkR = ox(bW * 0.48, 1.02, 0.05);
  mbMt.addTube([bkL, rlL, rlR, bkR], 0.026, 6, colIron, { groundY: by });

  // Vertical wrought-iron balusters
  const nBars = Math.max(5, Math.round(bW * 2.8));
  for (let i = 0; i <= nBars; i++) {
    const t = i / nBars;
    const x = -bW * 0.46 + t * bW * 0.92;
    const barP = ox(x, 0.14, bDepth - 0.06);
    mbMt.addCylinder(barP[0], barP[1], barP[2], 0.015, 0.015, 0.88, 5, colIron, { groundY: by, capTop: false, capBottom: false });
  }
  // Side return balusters
  for (const sx of [-bW * 0.46, bW * 0.46]) {
    for (const sz of [bDepth * 0.33, bDepth * 0.66]) {
      const rp = ox(sx, 0.14, sz);
      mbMt.addCylinder(rp[0], rp[1], rp[2], 0.015, 0.015, 0.88, 5, colIron, { groundY: by, capTop: false, capBottom: false });
    }
  }
}

function buildC76() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C76_Estancia_Sebastian_Bach_y_Hector_Berlioz");

  // Warm Zero-Blue La Estancia PBR Materials
  const matConcrete = scene.addMaterial("Concreto_Banqueta_Estancia_C76", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matStucco = scene.addMaterial("Estuco_Cantera_Estancia_C76", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matTerraWood = scene.addMaterial("Teja_Terracota_Parota_C76", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Acero_Estancia_C76", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Receso_Ambar_C76", {
    baseColorFactor: [0.34, 0.29, 0.23, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Estancia_C76", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matOled = scene.addMaterial("Luminarias_OLED_Ambar_C76", {
    baseColorFactor: [1.0, 0.89, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.12],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (#E8DEC8, #D6C5AA, #B86B43, #F2EFE9, #4A4845, #2D6A4F) + Zero-Blue OLED accents
  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colWhite = hexToLinear("#F2EFE9");
  const colAsphalt = hexToLinear("#383633");
  const colDark = hexToLinear("#4A4845");
  const colIronDark = hexToLinear("#2C2926");
  const colWood = hexToLinear("#754A2E");
  const colWoodLt = hexToLinear("#9A6844");
  const colSoil = hexToLinear("#564334");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#427D56");
  const colJacaranda = hexToLinear("#9A5F80"); // Warm dusk-violet zero-blue blossom
  const colPrimavera = hexToLinear("#E8B430");
  const colGlass = hexToLinear("#8C7355");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Corridor Geometry Constants (68m X x 92m Z, base Y = 0.0000)
  //   Central Calle Sebastian Bach roadway: Z in [-8.4, +8.4] (16.8m wide)
  //   North raised banqueta (0.16m): X in [-30.6, +30.6], Z in [-42.6, -8.4]
  //   South raised banqueta (0.16m): X in [-30.6, +30.6], Z in [+8.4, +42.6]
  //   North stepped block: X in [-26.2, +26.2], Z in [-38.4, -13.0] -> +Z front facade at Z = -13.00m
  //   South stepped block: X in [-26.2, +26.2], Z in [+13.0, +38.4] -> -Z front facade at Z = +13.00m
  //   entrance_main: +Z facade of North center volume at (localX = 0.0, localZ = -13.0), open 3.2m x 3.6m, depth 5.9m
  const ROAD_TOP = 0.016;
  const WALK_TOP = 0.160;
  const FRONT_Z_NORTH = -13.0;
  const FRONT_Z_SOUTH = 13.0;
  const NORTH_DRIVE_XS = [-20.8, -10.6, 11.2, 21.0];
  const SOUTH_DRIVE_XS = [-21.0, -10.8, 10.6, 20.8];

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolConc = createPrimPool(grp, matConcrete, "c76_road_banqueta");
    const poolMark = createPrimPool(grp, matStucco, "c76_lane_markings");
    const poolIron = createPrimPool(grp, matIron, "c76_manholes");

    // Full-parcel asphalt base resting STRICTLY at Y = 0.0000
    poolConc.get(64).addBox(0, ROAD_TOP * 0.5, 0, 68.0, ROAD_TOP, 92.0, colAsphalt, { groundY: 0.0 });

    // Crowned central Calle Sebastian Bach roadway (Z in [-8.4, +8.4])
    addParametricPatch(
      poolConc,
      96,
      18,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 8.4 - v * 16.8;
        const crown = 0.028 * Math.sin(v * Math.PI);
        return [x, ROAD_TOP + crown, z];
      },
      (u, v) => {
        const distCenter = Math.abs(v - 0.5);
        if (distCenter > 0.45) return shadeColor(colDark, 0.88);
        return shadeColor(colAsphalt, 0.96 + 0.05 * Math.sin(u * Math.PI * 16));
      },
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 8.4, aoStrength: 0.16 }
    );

    // Crosswalk zebra stripes at East/West intersections (X = ±29.0) + dashed centerline + stop bars
    const mbMk = poolMark.get(2500);
    for (const cx of [-28.8, 28.8]) {
      for (let k = -6; k <= 6; k++) {
        mbMk.addBox(cx, ROAD_TOP + 0.032, k * 1.15, 2.5, 0.014, 0.52, colWhite, { groundY: 0.0 });
      }
    }
    for (let dx = -24; dx <= 24; dx += 4.8) {
      mbMk.addBox(dx, ROAD_TOP + 0.034, 0.0, 2.4, 0.012, 0.16, colAmber, { groundY: 0.0, aoStrength: 0.06 });
    }
    for (const [sx, sz] of [[-26.2, -4.2], [-26.2, 4.2], [26.2, -4.2], [26.2, 4.2]]) {
      mbMk.addBox(sx, ROAD_TOP + 0.030, sz, 0.36, 0.012, 6.2, colWhite, { groundY: 0.0 });
    }

    // Cast-iron utility manholes along roadway
    for (const [mx, mz] of [[-14.5, -2.6], [0.0, 2.8], [15.5, -2.5]]) {
      poolIron.get(160).addCylinder(mx, ROAD_TOP + 0.020, mz, 0.42, 0.40, 0.022, 16, colIronDark, { groundY: 0.0 });
    }

    // Continuous 0.16m raised concrete sidewalks with beveled curbs (North & South blocks)
    addBeveledSidewalkIsland(poolConc, -30.6, 30.6, -42.6, -8.4, WALK_TOP, ROAD_TOP, colCream, colWhite, colSand);
    addBeveledSidewalkIsland(poolConc, -30.6, 30.6, 8.4, 42.6, WALK_TOP, ROAD_TOP, colCream, colWhite, colSand);

    // Subtle low-profile stone curb refuge strips along center line ends (zero trees on asphalt!)
    for (const rx of [-24.0, 24.0]) {
      poolConc.get(80).addBox(rx, ROAD_TOP + 0.065, 0.0, 3.6, 0.10, 0.85, colSand, { groundY: 0.0 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matConcrete, "c76_ada_ramps");
    const poolGlow = createPrimPool(grp, matOled, "c76_tactile_domes");
    const poolIron = createPrimPool(grp, matIron, "c76_ramp_guard_bollards");

    const addCornerRamp = (cx, cz, sx, sz) => {
      const mbC = poolConc.get(220);
      const mbT = poolGlow.get(900);
      const mbI = poolIron.get(160);
      const rW = 2.0;
      const rD = 2.1;

      // Sloped concrete ramp surface dipping from WALK_TOP toward curb cut in Z direction
      const zCurb = cz + sz * (rD * 0.5);
      const zBack = cz - sz * (rD * 0.5);
      const x0 = cx - rW * 0.5;
      const x1 = cx + rW * 0.5;
      mbC.addFlatQuad(
        [x0, ROAD_TOP + 0.014, zCurb],
        [x1, ROAD_TOP + 0.014, zCurb],
        [x1, WALK_TOP + 0.004, zBack],
        [x0, WALK_TOP + 0.004, zBack],
        colWhite,
        { groundY: 0.0, aoStrength: 0.12 }
      );
      // Side flared concrete cheeks
      mbC.addFlatQuad(
        [x0 - 0.55, WALK_TOP + 0.002, zCurb],
        [x0, ROAD_TOP + 0.014, zCurb],
        [x0, WALK_TOP + 0.004, zBack],
        [x0, WALK_TOP + 0.004, zBack],
        shadeColor(colCream, 0.94),
        { groundY: 0.0 }
      );
      mbC.addFlatQuad(
        [x1, ROAD_TOP + 0.014, zCurb],
        [x1 + 0.55, WALK_TOP + 0.002, zCurb],
        [x1, WALK_TOP + 0.004, zBack],
        [x1, WALK_TOP + 0.004, zBack],
        shadeColor(colCream, 0.94),
        { groundY: 0.0 }
      );

      // High-contrast warm amber tactile strip + 5x4 truncated dome pattern
      const padZ = cz + sz * 0.30;
      mbT.addBox(cx, ROAD_TOP + 0.056, padZ, 1.56, 0.022, 0.86, colAmber, { groundY: 0.0, aoStrength: 0.06 });
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = 0; iz < 4; iz++) {
          const dx = cx + ix * 0.28;
          const dz = padZ - sz * 0.30 + sz * iz * 0.19;
          mbT.addCylinder(dx, ROAD_TOP + 0.066, dz, 0.036, 0.024, 0.018, 8, colOrange, {
            groundY: 0.06,
            capBottom: false,
            aoStrength: 0.05,
          });
        }
      }
      // Corner protection bollards flanking the ramp
      mbI.addCylinder(cx - sx * 1.18, WALK_TOP, cz - sz * 0.45, 0.075, 0.070, 0.78, 10, colIronDark, { groundY: WALK_TOP });
      mbT.addRing(cx - sx * 1.18, WALK_TOP + 0.62, cz - sz * 0.45, 0.071, 0.078, 0.06, 10, colAmber, { groundY: WALK_TOP + 0.6, aoStrength: 0.03 });
    };

    // All 4 central Calle Sebastian Bach crossing corners + 4 outer block corners
    for (const sx of [-1, 1]) {
      addCornerRamp(sx * 28.8, -9.5, sx, 1);
      addCornerRamp(sx * 28.8, 9.5, sx, -1);
      addCornerRamp(sx * 28.8, -41.5, sx, -1);
      addCornerRamp(sx * 28.8, 41.5, sx, 1);
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matConcrete, "c76_driveway_aprons");
    const poolIron = createPrimPool(grp, matIron, "c76_drain_grates");

    const addApron = (ax, zEdge, dirToBlock) => {
      // dirToBlock = -1 for North block (Z goes -8.4 -> -12.9), +1 for South block (Z goes +8.4 -> +12.9)
      const mbC = poolConc.get(280);
      const mbI = poolIron.get(320);
      const aW = 3.8;
      const z0 = zEdge + dirToBlock * 0.08;
      const z1 = zEdge + dirToBlock * 3.10;
      const xL = ax - aW * 0.5;
      const xR = ax + aW * 0.5;

      // Recessed sloped concrete slab
      if (dirToBlock < 0) {
        mbC.addFlatQuad([xL, ROAD_TOP + 0.012, z0], [xR, ROAD_TOP + 0.012, z0], [xR, WALK_TOP + 0.004, z1], [xL, WALK_TOP + 0.004, z1], colSand, { groundY: 0.0 });
        mbC.addFlatQuad([xL - 0.72, WALK_TOP + 0.004, z0], [xL, ROAD_TOP + 0.012, z0], [xL, WALK_TOP + 0.004, z1], [xL, WALK_TOP + 0.004, z1], shadeColor(colCream, 0.90), { groundY: 0.0 });
        mbC.addFlatQuad([xR, ROAD_TOP + 0.012, z0], [xR + 0.72, WALK_TOP + 0.004, z0], [xR, WALK_TOP + 0.004, z1], [xR, WALK_TOP + 0.004, z1], shadeColor(colCream, 0.90), { groundY: 0.0 });
      } else {
        mbC.addFlatQuad([xR, ROAD_TOP + 0.012, z0], [xL, ROAD_TOP + 0.012, z0], [xL, WALK_TOP + 0.004, z1], [xR, WALK_TOP + 0.004, z1], colSand, { groundY: 0.0 });
        mbC.addFlatQuad([xL, ROAD_TOP + 0.012, z0], [xL - 0.72, WALK_TOP + 0.004, z0], [xL, WALK_TOP + 0.004, z1], [xL, WALK_TOP + 0.004, z1], shadeColor(colCream, 0.90), { groundY: 0.0 });
        mbC.addFlatQuad([xR + 0.72, WALK_TOP + 0.004, z0], [xR, ROAD_TOP + 0.012, z0], [xR, WALK_TOP + 0.004, z1], [xR, WALK_TOP + 0.004, z1], shadeColor(colCream, 0.90), { groundY: 0.0 });
      }

      // Slotted cast-iron storm drain trench grate & curb bumper strips
      const drainZ = zEdge + dirToBlock * 3.32;
      mbI.addBox(ax, WALK_TOP + 0.006, drainZ, aW + 0.16, 0.016, 0.34, colIronDark, { groundY: WALK_TOP });
      for (let g = -5; g <= 5; g++) {
        mbC.addBox(ax + g * 0.32, WALK_TOP + 0.010, drainZ, 0.07, 0.014, 0.28, colDark, { groundY: WALK_TOP });
      }
      for (const sx of [-1, 1]) {
        mbC.addBox(ax + sx * (aW * 0.5 + 0.38), WALK_TOP + 0.055, zEdge + dirToBlock * 1.15, 0.22, 0.10, 1.4, colWhite, { groundY: WALK_TOP });
      }
    };

    for (const ax of NORTH_DRIVE_XS) addApron(ax, -8.4, -1);
    for (const ax of SOUTH_DRIVE_XS) addApron(ax, 8.4, 1);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (strictly inside 0.16m banqueta pits!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matConcrete, "c76_stone_tree_pits");
    const poolGrate = createPrimPool(grp, matIron, "c76_tree_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "c76_trees_jacaranda_primavera");

    // 16 tree pits strictly on concrete sidewalks, clear of X = 0 entrance_main, driveways & ramps
    const pits = [
      // North front sidewalk (Z = -10.1)
      [-25.4, -10.1], [-15.8, -10.1], [-6.0, -10.1], [6.2, -10.1], [16.2, -10.1], [25.6, -10.1],
      // South front sidewalk (Z = +10.1)
      [-25.6, 10.1], [-16.0, 10.1], [-5.8, 10.1], [5.8, 10.1], [15.8, 10.1], [25.4, 10.1],
      // Rear sidewalks (North Z = -40.5, South Z = +40.5)
      [-14.5, -40.5], [14.5, -40.5], [-14.5, 40.5], [14.5, 40.5],
    ];

    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      poolPit.get(512).addRing(px, WALK_TOP, pz, 0.72, 1.02, 0.22, 16, colWhite, { groundY: WALK_TOP });
      poolPit.get(256).addCylinder(px, WALK_TOP, pz, 0.71, 0.71, 0.08, 14, colSoil, { groundY: WALK_TOP, capBottom: false });
      poolGrate.get(400).addRing(px, WALK_TOP + 0.082, pz, 0.34, 0.70, 0.022, 16, colIronDark, { groundY: WALK_TOP + 0.06 });

      const canopy = i % 3 === 0 ? colJacaranda : i % 3 === 1 ? colPrimavera : colFoliage;
      poolTrees.get(4500).addTreeCluster(
        px,
        WALK_TOP + 0.06,
        pz,
        2,
        0.72,
        7.8 + (i % 3) * 0.95,
        colWood,
        canopy,
        {
          seed: 7601 + i * 37,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: WALK_TOP,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // Shared volume declarations for North & South stepped blocks and azoteas
  const northVols = [
    { name: "n_west_casa", x0: -26.2, x1: -16.2, z0: -38.4, z1: FRONT_Z_NORTH, floors: 3, fh: 3.35, col: colCream, trim: colWhite, whiteRoof: false },
    { name: "n_midw_suites", x0: -16.2, x1: -6.6, z0: -38.4, z1: FRONT_Z_NORTH, floors: 4, fh: 3.30, col: colSand, trim: colWhite, whiteRoof: true },
    { name: "n_hero_center", x0: -6.6, x1: 6.6, z0: -38.4, z1: FRONT_Z_NORTH, floors: 5, fh: 3.12, col: colWhite, trim: colSand, whiteRoof: true, heroPortal: true },
    { name: "n_mide_terra", x0: 6.6, x1: 16.4, z0: -38.4, z1: FRONT_Z_NORTH, floors: 3, fh: 3.40, col: colTerra, trim: colCream, whiteRoof: false },
    { name: "n_east_corner", x0: 16.4, x1: 26.2, z0: -38.4, z1: FRONT_Z_NORTH, floors: 2, fh: 3.55, col: colCream, trim: colWhite, whiteRoof: false },
  ];
  const southVols = [
    { name: "s_west_cafe", x0: -26.2, x1: -16.0, z0: FRONT_Z_SOUTH, z1: 38.4, floors: 2, fh: 3.48, col: colCream, trim: colWhite, whiteRoof: false },
    { name: "s_midw_resid", x0: -16.0, x1: -5.8, z0: FRONT_Z_SOUTH, z1: 38.4, floors: 4, fh: 3.32, col: colSand, trim: colWhite, whiteRoof: true },
    { name: "s_center_portales", x0: -5.8, x1: 5.8, z0: FRONT_Z_SOUTH, z1: 38.4, floors: 5, fh: 3.10, col: colWhite, trim: colSand, whiteRoof: true, arcade: true },
    { name: "s_mide_terra", x0: 5.8, x1: 16.2, z0: FRONT_Z_SOUTH, z1: 38.4, floors: 3, fh: 3.36, col: colTerra, trim: colCream, whiteRoof: false },
    { name: "s_east_suites", x0: 16.2, x1: 26.2, z0: FRONT_Z_SOUTH, z1: 38.4, floors: 4, fh: 3.25, col: colCream, trim: colSand, whiteRoof: true },
  ];

  // =========================================================================
  // 5. North_Facade_Block_Stepped (faces +Z onto Calle Sebastian Bach, TRUE cutout at X=0, Z=-13.0!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const pools = {
      wall: createPrimPool(grp, matStucco, "c76_north_walls"),
      stone: createPrimPool(grp, matConcrete, "c76_north_trim_balcony_slabs"),
      wood: createPrimPool(grp, matTerraWood, "c76_north_wood_fins"),
      metal: createPrimPool(grp, matIron, "c76_north_ironwork"),
      glass: createPrimPool(grp, matGlass, "c76_north_windows"),
    };

    for (const v of northVols) {
      const w = v.x1 - v.x0;
      const d = v.z1 - v.z0;
      const h = v.floors * v.fh;
      const cx = (v.x0 + v.x1) * 0.5;
      const cz = (v.z0 + v.z1) * 0.5;

      addHollowWallBox(
        pools.wall.get(1600),
        cx,
        WALK_TOP,
        cz,
        w,
        h,
        d,
        v.col,
        colSand,
        v.trim,
        v.heroPortal ? { frontOpening: { xMin: -1.66, xMax: 1.66, yMax: WALK_TOP + 3.68 } } : {}
      );

      // Floor stringcourse bands on +Z front and -Z rear (split around heroPortal doorway!)
      const mbS = pools.stone.get(800);
      for (let f = 1; f < v.floors; f++) {
        const fy = WALK_TOP + f * v.fh;
        if (v.heroPortal && f === 1) {
          const leftW = -1.72 - v.x0;
          const rightW = v.x1 - 1.72;
          mbS.addBox(v.x0 + leftW * 0.5, fy, v.z1 + 0.08, leftW, 0.16, 0.22, v.trim, { groundY: fy - 0.5 });
          mbS.addBox(1.72 + rightW * 0.5, fy, v.z1 + 0.08, rightW, 0.16, 0.22, v.trim, { groundY: fy - 0.5 });
        } else {
          mbS.addBox(cx, fy, v.z1 + 0.08, w + 0.08, 0.16, 0.22, v.trim, { groundY: fy - 0.5 });
        }
        mbS.addBox(cx, fy, v.z0 - 0.08, w + 0.08, 0.16, 0.22, v.trim, { groundY: fy - 0.5 });
      }

      // Ground floor vehicular portones or recessed storefront windows on +Z front
      const nBays = v.heroPortal ? 3 : 2;
      for (let bi = 0; bi < nBays; bi++) {
        const bx = v.x0 + ((bi + 0.5) / nBays) * w;
        if (v.heroPortal && Math.abs(bx) < 2.8) continue; // Keep clear of entrance_main!
        const matchDrive = NORTH_DRIVE_XS.find((dx) => Math.abs(dx - bx) < 2.8);
        if (matchDrive !== undefined) {
          pools.wood.get(220).addBox(matchDrive, WALK_TOP + 1.48, v.z1 + 0.03, 3.6, 2.88, 0.10, colWood, { groundY: WALK_TOP });
          mbS.addBox(matchDrive, WALK_TOP + 3.00, v.z1 + 0.10, 4.0, 0.20, 0.26, v.trim, { groundY: WALK_TOP + 2.8 });
          for (let s = -4; s <= 4; s++) {
            pools.metal.get(60).addBox(matchDrive + s * 0.38, WALK_TOP + 1.48, v.z1 + 0.09, 0.06, 2.74, 0.05, colIronDark, { groundY: WALK_TOP });
          }
        } else {
          addRecessedWindow(pools, bx, WALK_TOP + 1.75, v.z1, 0, 1, 2.2, 2.3, v.trim, colIronDark, colGlass, colWoodLt);
        }
      }

      // Upper floor recessed windows & wrought-iron balconies on +Z front and -Z rear
      for (let f = 1; f < v.floors; f++) {
        const fy = WALK_TOP + f * v.fh;
        for (let bi = 0; bi < nBays; bi++) {
          const bx = v.x0 + ((bi + 0.5) / nBays) * w;
          if (f === 1 && v.heroPortal && Math.abs(bx) < 2.0) continue; // Clear of marquee canopy!
          if ((bi + f) % 2 === 0 || (v.heroPortal && bi === 1)) {
            addWroughtIronBalcony(pools, bx, fy, v.z1, 0, 1, 2.6, 0.88, colWhite, colIronDark, colGlass, v.trim);
          } else {
            addRecessedWindow(pools, bx, fy + 1.65, v.z1, 0, 1, 1.9, 1.65, v.trim, colIronDark, colGlass, colTerra);
          }
          // Rear (-Z) windows & occasional balconies
          if (f % 2 === 1 && bi === 0) {
            addWroughtIronBalcony(pools, bx, fy, v.z0, 0, -1, 2.3, 0.78, colWhite, colIronDark, colGlass, v.trim);
          } else {
            addRecessedWindow(pools, bx, fy + 1.65, v.z0, 0, -1, 1.75, 1.55, v.trim, colIronDark, colGlass, null);
          }
        }
      }

      // Vertical timber sunshade fins on central hero volume flanking portal axis
      if (v.heroPortal) {
        const mbW = pools.wood.get(900);
        for (const side of [-1, 1]) {
          for (let k = 0; k < 4; k++) {
            mbW.addBox(side * (2.65 + k * 0.72), WALK_TOP + 3.9 + (h - 4.1) * 0.5, v.z1 + 0.24, 0.10, h - 4.2, 0.28, colWoodLt, { groundY: WALK_TOP + 3.8 });
          }
        }
      }
    }

    // Articulated side facades (-X = -26.2, +X = +26.2)
    for (const [sx, vol] of [[-1, northVols[0]], [1, northVols[4]]]) {
      const fx = sx * 26.2;
      for (const z of [-33.0, -25.8, -18.8]) {
        addRecessedWindow(pools, fx, WALK_TOP + 1.8, z, sx, 0, 1.8, 1.7, vol.trim, colIronDark, colGlass, null);
        for (let f = 1; f < vol.floors; f++) {
          const fy = WALK_TOP + f * vol.fh;
          if (z === -25.8) {
            addWroughtIronBalcony(pools, fx, fy, z, sx, 0, 2.3, 0.78, colWhite, colIronDark, colGlass, vol.trim);
          } else {
            addRecessedWindow(pools, fx, fy + 1.65, z, sx, 0, 1.7, 1.55, vol.trim, colIronDark, colGlass, colTerra);
          }
        }
      }
    }

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 6. South_Facade_Block_Stepped (faces -Z onto Calle Sebastian Bach, full 360-deg rear +Z!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const pools = {
      wall: createPrimPool(grp, matStucco, "c76_south_walls"),
      stone: createPrimPool(grp, matConcrete, "c76_south_trim_balcony_slabs"),
      wood: createPrimPool(grp, matTerraWood, "c76_south_wood_fins"),
      metal: createPrimPool(grp, matIron, "c76_south_ironwork"),
      glass: createPrimPool(grp, matGlass, "c76_south_windows"),
    };

    for (const v of southVols) {
      const w = v.x1 - v.x0;
      const d = v.z1 - v.z0;
      const h = v.floors * v.fh;
      const cx = (v.x0 + v.x1) * 0.5;
      const cz = (v.z0 + v.z1) * 0.5;

      addHollowWallBox(pools.wall.get(1200), cx, WALK_TOP, cz, w, h, d, v.col, colSand, v.trim);

      const mbS = pools.stone.get(800);
      for (let f = 1; f < v.floors; f++) {
        const fy = WALK_TOP + f * v.fh;
        mbS.addBox(cx, fy, v.z0 - 0.08, w + 0.08, 0.16, 0.22, v.trim, { groundY: fy - 0.5 });
        mbS.addBox(cx, fy, v.z1 + 0.08, w + 0.08, 0.16, 0.22, v.trim, { groundY: fy - 0.5 });
      }

      // Colonial/modern arcade portico on center south volume ground floor facing Calle Sebastian Bach (-Z)
      if (v.arcade) {
        mbS.addArcadeRow(cx, WALK_TOP, v.z0 - 1.05, 3, 3.6, 3.85, 0.52, 0.52, colCream, {
          segs: 12,
          keystone: true,
          groundY: WALK_TOP,
        });
        mbS.addBox(cx, WALK_TOP + 3.92, v.z0 - 0.56, 11.2, 0.24, 1.35, v.trim, { groundY: WALK_TOP + 3.6 });
      }

      const nBays = v.arcade ? 3 : 2;
      for (let bi = 0; bi < nBays; bi++) {
        const bx = v.x0 + ((bi + 0.5) / nBays) * w;
        const matchDrive = SOUTH_DRIVE_XS.find((dx) => Math.abs(dx - bx) < 2.8);
        if (!v.arcade && matchDrive !== undefined) {
          pools.wood.get(220).addBox(matchDrive, WALK_TOP + 1.48, v.z0 - 0.03, 3.6, 2.88, 0.10, colWood, { groundY: WALK_TOP });
          mbS.addBox(matchDrive, WALK_TOP + 3.00, v.z0 - 0.10, 4.0, 0.20, 0.26, v.trim, { groundY: WALK_TOP + 2.8 });
          for (let s = -4; s <= 4; s++) {
            pools.metal.get(60).addBox(matchDrive + s * 0.38, WALK_TOP + 1.48, v.z0 - 0.09, 0.06, 2.74, 0.05, colIronDark, { groundY: WALK_TOP });
          }
        } else {
          addRecessedWindow(pools, bx, WALK_TOP + 1.75, v.z0, 0, -1, 2.2, 2.3, v.trim, colIronDark, colGlass, colWoodLt);
        }

        for (let f = 1; f < v.floors; f++) {
          const fy = WALK_TOP + f * v.fh;
          if ((bi + f) % 2 === 1) {
            addWroughtIronBalcony(pools, bx, fy, v.z0, 0, -1, 2.5, 0.85, colWhite, colIronDark, colGlass, v.trim);
          } else {
            addRecessedWindow(pools, bx, fy + 1.62, v.z0, 0, -1, 1.88, 1.62, v.trim, colIronDark, colGlass, colTerra);
          }
          // Rear (+Z) windows & balconies
          if (f === 1 && bi === 0) {
            addWroughtIronBalcony(pools, bx, fy, v.z1, 0, 1, 2.2, 0.72, colWhite, colIronDark, colGlass, v.trim);
          } else {
            addRecessedWindow(pools, bx, fy + 1.62, v.z1, 0, 1, 1.72, 1.52, v.trim, colIronDark, colGlass, null);
          }
        }
      }
    }

    for (const [sx, vol] of [[-1, southVols[0]], [1, southVols[4]]]) {
      const fx = sx * 26.2;
      for (const z of [18.8, 25.8, 33.0]) {
        addRecessedWindow(pools, fx, WALK_TOP + 1.8, z, sx, 0, 1.8, 1.7, vol.trim, colIronDark, colGlass, null);
        for (let f = 1; f < vol.floors; f++) {
          const fy = WALK_TOP + f * vol.fh;
          addRecessedWindow(pools, fx, fy + 1.62, z, sx, 0, 1.72, 1.52, vol.trim, colIronDark, colGlass, colTerra);
        }
      }
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matConcrete, "c76_azotea_decks_parapets");
    const poolTerra = createPrimPool(grp, matTerraWood, "c76_teja_terracotta_roofs");
    const poolMetal = createPrimPool(grp, matIron, "c76_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matGlass, "c76_skylights");

    const allVols = [...northVols, ...southVols];
    for (let i = 0; i < allVols.length; i++) {
      const v = allVols[i];
      const w = v.x1 - v.x0;
      const d = v.z1 - v.z0;
      const cx = (v.x0 + v.x1) * 0.5;
      const cz = (v.z0 + v.z1) * 0.5;
      const ry = WALK_TOP + v.floors * v.fh;
      const mbD = poolDeck.get(1000);
      const mbM = poolMetal.get(1200);

      // Flat waterproofed elastomeric deck (white/cream) or terracotta finish
      mbD.addBox(cx, ry + 0.08, cz, w - 0.16, 0.16, d - 0.16, v.whiteRoof ? colWhite : shadeColor(colTerra, 1.05), { groundY: ry });

      // Continuous 0.92m perimeter parapet + limestone coping cap
      const ph = 0.92;
      const pCol = shadeColor(v.col, 0.96);
      mbD.addBox(cx, ry + 0.16 + ph * 0.5, v.z1 - 0.15, w, ph, 0.28, pCol, { groundY: ry });
      mbD.addBox(cx, ry + 0.16 + ph * 0.5, v.z0 + 0.15, w, ph, 0.28, pCol, { groundY: ry });
      mbD.addBox(v.x0 + 0.15, ry + 0.16 + ph * 0.5, cz, 0.28, ph, d - 0.30, pCol, { groundY: ry });
      mbD.addBox(v.x1 - 0.15, ry + 0.16 + ph * 0.5, cz, 0.28, ph, d - 0.30, pCol, { groundY: ry });
      mbD.addBox(cx, ry + 0.16 + ph + 0.05, v.z1 - 0.15, w + 0.10, 0.10, 0.36, colWhite, { groundY: ry });
      mbD.addBox(cx, ry + 0.16 + ph + 0.05, v.z0 + 0.15, w + 0.10, 0.10, 0.36, colWhite, { groundY: ry });

      // Terracotta pitched barrel-tile roof pavilion on terracotta volumes
      if (!v.whiteRoof) {
        const mbT = poolTerra.get(2200);
        mbT.addPitchedTileRoof(cx, ry + 0.18, cz + (v.z0 < 0 ? 4.2 : -4.2), w - 2.0, 1.25, 6.2, colTerra, {
          ridgeAlong: "x",
          tilePitch: 0.72,
          maxCourses: 16,
          overhang: 0.36,
          groundY: ry,
        });
      }

      // Pyramidal glass tragaluz skylight on raised concrete curb
      const skZ = cz + (v.z0 < 0 ? -3.5 : 3.5);
      mbD.addBox(cx, ry + 0.36, skZ, 2.8, 0.40, 2.8, colCream, { groundY: ry });
      poolGlass.get(200).addLathe(cx, ry + 0.56, skZ, [[1.68, 0], [1.0, 0.48], [0.0, 0.86]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.54,
      });

      // Solar thermal water heater (rack + dark tank + tilted collector panel)
      const sx = cx - w * 0.24;
      const sz = cz + (v.z0 < 0 ? -8.2 : 8.2);
      mbM.addBox(sx, ry + 0.52, sz, 2.0, 0.08, 1.4, colDark, { groundY: ry });
      for (const lx of [-0.82, 0.82]) {
        for (const lz of [-0.55, 0.55]) {
          mbM.addCylinder(sx + lx, ry + 0.16, sz + lz, 0.035, 0.035, 0.92, 6, colIronDark, { groundY: ry });
        }
      }
      mbM.addCylinder(sx, ry + 1.08, sz - 0.35, 0.24, 0.24, 0.04, 10, colWhite, { groundY: ry + 1.0 });
      mbM.addBox(sx, ry + 1.18, sz - 0.22, 1.92, 0.42, 0.42, colWhite, { groundY: ry + 1.0 });
      mbM.addBox(sx, ry + 0.72, sz + 0.24, 1.88, 0.10, 1.25, colIronDark, { groundY: ry + 0.5 });

      // Screened HVAC condenser unit with louvered perimeter screen
      const hx = cx + w * 0.22;
      const hz = cz + (v.z0 < 0 ? -7.4 : 7.4);
      mbM.addBox(hx, ry + 0.62, hz, 1.65, 0.92, 1.22, colCream, { groundY: ry });
      mbM.addRing(hx, ry + 1.08, hz, 0.22, 0.42, 0.06, 12, colIronDark, { groundY: ry + 1.0 });
      mbD.addBox(hx, ry + 0.68, hz + 0.92, 2.35, 1.04, 0.12, colSand, { groundY: ry });
      mbD.addBox(hx, ry + 0.68, hz - 0.92, 2.35, 1.04, 0.12, colSand, { groundY: ry });

      // Elevated Tinaco water tank on steel base
      const tx = cx + w * 0.22;
      const tz = cz + (v.z0 < 0 ? 1.8 : -1.8);
      mbM.addBox(tx, ry + 0.48, tz, 1.12, 0.64, 1.12, colIronDark, { groundY: ry });
      mbM.addLathe(
        tx,
        ry + 0.80,
        tz,
        [[0.48, 0], [0.52, 0.34], [0.49, 0.68], [0.52, 0.94], [0.22, 1.20], [0.0, 1.26]],
        14,
        i % 2 === 0 ? colDark : colSand,
        { groundY: ry + 0.78 }
      );
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Streetlamps_Bollards_Signage
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIron, "c76_lamps_bollards_signs");
    const poolGlow = createPrimPool(grp, matOled, "c76_lamp_globes_sign_accents");
    const poolWood = createPrimPool(grp, matTerraWood, "c76_benches");

    // 14 curved-arm Zapopan streetlamp standards strictly on raised 0.16m sidewalks
    const lampXs = [-27.2, -18.2, -8.4, -4.2, 4.2, 13.6, 23.4];
    for (const lx of lampXs) {
      for (const [lz, armDir] of [[-9.0, 1], [9.0, -1]]) {
        const mbI = poolIron.get(450);
        const mbG = poolGlow.get(200);
        mbI.addLathe(lx, WALK_TOP, lz, [[0.20, 0], [0.18, 0.28], [0.11, 0.60], [0.08, 4.95], [0.10, 5.10]], 12, colIronDark, { groundY: WALK_TOP });
        mbI.addTube([[lx, WALK_TOP + 5.05, lz], [lx, WALK_TOP + 5.55, lz + armDir * 0.65], [lx, WALK_TOP + 5.45, lz + armDir * 1.35]], 0.030, 7, colDark, { groundY: WALK_TOP + 4.9 });
        mbG.addSphere(lx, WALK_TOP + 5.30, lz + armDir * 1.35, 0.17, 0.12, 0.17, 6, 10, colAmber, { groundY: WALK_TOP + 5.1, aoStrength: 0.04 });
      }
    }

    // Pedestrian sidewalk bollards flanking crosswalks & hero entrance_main (clear of opening!)
    const bollardPts = [
      [-3.1, -9.0], [3.1, -9.0],
      [-26.2, -9.0], [26.2, -9.0],
      [-26.2, 9.0], [26.2, 9.0],
      [-12.6, 9.0], [12.6, 9.0],
    ];
    for (const [bx, bz] of bollardPts) {
      poolIron.get(100).addCylinder(bx, WALK_TOP, bz, 0.075, 0.068, 0.86, 10, colIronDark, { groundY: WALK_TOP });
      poolGlow.get(80).addRing(bx, WALK_TOP + 0.70, bz, 0.069, 0.077, 0.06, 10, colOrange, { groundY: WALK_TOP + 0.6, aoStrength: 0.03 });
    }

    // Dual-blade corner street-name signs ("Calle Sebastian Bach" / "Av. Hector Berlioz")
    for (const [sx, sz] of [[-29.6, -12.0], [29.6, 12.0]]) {
      const mbI = poolIron.get(220);
      mbI.addCylinder(sx, WALK_TOP, sz, 0.055, 0.050, 3.25, 10, colDark, { groundY: WALK_TOP });
      mbI.addBox(sx + (sx < 0 ? 0.55 : -0.55), WALK_TOP + 3.05, sz, 1.30, 0.24, 0.06, colJade, { groundY: WALK_TOP + 2.8 });
      mbI.addBox(sx, WALK_TOP + 2.75, sz + (sz < 0 ? 0.55 : -0.55), 0.06, 0.24, 1.30, colJade, { groundY: WALK_TOP + 2.5 });
      poolGlow.get(60).addBox(sx + (sx < 0 ? 0.55 : -0.55), WALK_TOP + 3.19, sz, 1.30, 0.04, 0.08, colAmber, { groundY: WALK_TOP + 3.0, aoStrength: 0.04 });
    }

    // 6 slatted timber & steel benches + 4 cylindrical waste bins along front sidewalks
    for (const [bx, bz] of [[-18.0, -11.4], [-4.5, -11.4], [18.5, -11.4], [-18.2, 11.4], [0.0, 11.4], [18.2, 11.4]]) {
      poolWood.get(160).addBox(bx, WALK_TOP + 0.44, bz, 1.90, 0.08, 0.52, colWoodLt, { groundY: WALK_TOP });
      poolWood.get(120).addBox(bx, WALK_TOP + 0.72, bz + (bz < 0 ? -0.22 : 0.22), 1.90, 0.26, 0.07, colWood, { groundY: WALK_TOP });
      poolIron.get(120).addBox(bx - 0.78, WALK_TOP + 0.22, bz, 0.08, 0.42, 0.48, colIronDark, { groundY: WALK_TOP });
      poolIron.get(120).addBox(bx + 0.78, WALK_TOP + 0.22, bz, 0.08, 0.42, 0.48, colIronDark, { groundY: WALK_TOP });
    }
    for (const [wx, wz] of [[-13.8, -11.2], [8.4, -11.2], [-8.4, 11.2], [13.8, 11.2]]) {
      poolIron.get(180).addCylinder(wx, WALK_TOP, wz, 0.24, 0.26, 0.88, 12, colDark, { groundY: WALK_TOP });
      poolGlow.get(60).addRing(wx, WALK_TOP + 0.78, wz, 0.25, 0.27, 0.05, 12, colOrange, { groundY: WALK_TOP + 0.7, aoStrength: 0.03 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // =========================================================================
  // 9. entrance_main (TRUE open walkable +Z portal at localX = 0, localZ = -13.0!)
  //    Clear opening: X in [-1.60, +1.60] (3.20m >= 2.8m) x Y in [0.16, 3.76] (3.60m >= 3.4m)
  //    Hollow furnished vestibule: X in [-4.0, +4.0], Z in [-18.9, -13.0] (5.9m deep >= 4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "c76_portal_foyer_stone");
    const poolWood = createPrimPool(grp, matTerraWood, "c76_portal_foyer_wood");
    const poolIron = createPrimPool(grp, matIron, "c76_portal_bronze_iron");
    const poolGlass = createPrimPool(grp, matGlass, "c76_portal_open_doors");
    const poolGlow = createPrimPool(grp, matOled, "c76_portal_foyer_lighting");

    const fz = FRONT_Z_NORTH; // -13.0
    const mbS = poolStone.get(2200);
    const mbW = poolWood.get(1600);
    const mbI = poolIron.get(1200);
    const mbG = poolGlass.get(300);
    const mbO = poolGlow.get(1400);

    // Flush travertine welcome apron
    mbS.addBox(0.0, WALK_TOP + 0.008, fz + 0.55, 4.40, 0.014, 1.35, colWhite, { groundY: WALK_TOP });

    // Sculpted limestone jambs & fluted columns flanking the 3.20m clear portal
    for (const side of [-1, 1]) {
      mbS.addBox(side * 1.72, WALK_TOP + 1.88, fz - 0.05, 0.22, 3.76, 0.60, colCream, { groundY: WALK_TOP });
      mbS.addCylinder(side * 2.02, WALK_TOP, fz + 0.34, 0.24, 0.22, 3.72, 20, colSand, {
        flutes: 10,
        fluteDepth: 0.075,
        rings: 3,
        groundY: WALK_TOP,
      });
      // Swung-open bronze & glass pivot doors parked flush inside vestibule jambs
      mbG.addBox(side * 1.54, WALK_TOP + 1.78, fz - 0.72, 0.05, 3.48, 1.30, colAmber, { groundY: WALK_TOP });
      mbI.addBox(side * 1.54, WALK_TOP + 1.78, fz - 1.37, 0.07, 3.52, 0.07, colIronDark, { groundY: WALK_TOP });
      mbI.addCylinder(side * 1.46, WALK_TOP + 1.00, fz - 1.15, 0.018, 0.018, 1.25, 8, colTerra, { groundY: WALK_TOP + 0.9 });
    }

    // Cantilevered steel-and-timber marquee canopy strictly ABOVE Y = 3.80m
    mbI.addBox(0.0, WALK_TOP + 3.86, fz + 0.92, 5.10, 0.28, 2.08, colIronDark, { groundY: WALK_TOP + 3.7 });
    mbW.addBox(0.0, WALK_TOP + 4.06, fz + 0.92, 5.26, 0.12, 2.20, colWood, { groundY: WALK_TOP + 3.9 });
    for (let s = -9; s <= 9; s++) {
      mbW.addBox(s * 0.24, WALK_TOP + 3.69, fz + 0.92, 0.10, 0.05, 1.92, colWoodLt, { groundY: WALK_TOP + 3.6 });
    }
    mbI.addBox(0.0, WALK_TOP + 4.30, fz + 1.94, 3.40, 0.34, 0.08, colIronDark, { groundY: WALK_TOP + 4.1 });
    mbO.addBox(0.0, WALK_TOP + 4.30, fz + 1.99, 3.16, 0.20, 0.03, colOrange, { groundY: WALK_TOP + 4.1, aoStrength: 0.02 });

    // Hollow walkable vestibule (X in [-4.0, +4.0], Z in [-18.9, -13.0] => 5.9m deep!)
    addParametricPatch(
      poolStone,
      16,
      12,
      (u, v) => [-4.0 + u * 8.0, WALK_TOP + 0.010, fz - v * 5.9],
      (u, v) => ((Math.floor(u * 8) + Math.floor(v * 6)) % 2 === 0 ? colWhite : colCream),
      { groundY: WALK_TOP, uvScaleU: 4, uvScaleV: 3, aoStrength: 0.14 }
    );
    // Warm slatted timber ceiling at Y = WALK_TOP + 3.88..4.06
    mbW.addBox(0.0, WALK_TOP + 3.96, fz - 2.95, 8.0, 0.18, 5.9, colWoodLt, { groundY: WALK_TOP + 3.8 });
    // Vestibule side walls & rear wall
    mbS.addBox(-3.92, WALK_TOP + 1.95, fz - 2.95, 0.16, 3.90, 5.9, colCream, { groundY: WALK_TOP });
    mbS.addBox(3.92, WALK_TOP + 1.95, fz - 2.95, 0.16, 3.90, 5.9, colCream, { groundY: WALK_TOP });
    mbW.addBox(0.0, WALK_TOP + 1.95, fz - 5.82, 8.0, 3.90, 0.16, colWood, { groundY: WALK_TOP });

    // Off-center concierge desk (left X=-2.75) & bench (right X=+2.95), keeping central 3.2m aisle 100% open!
    mbS.addCylinder(-2.75, WALK_TOP + 0.01, fz - 3.2, 0.78, 0.78, 1.02, 16, colSand, { flutes: 10, fluteDepth: 0.05, groundY: WALK_TOP });
    mbW.addCylinder(-2.75, WALK_TOP + 1.03, fz - 3.2, 0.86, 0.86, 0.06, 16, colWood, { groundY: WALK_TOP + 0.9 });
    mbW.addBox(2.95, WALK_TOP + 0.25, fz - 3.0, 0.72, 0.44, 2.40, colTerra, { groundY: WALK_TOP });

    // Twin bronze rear elevator portals on back wall Z = -18.70
    for (const ex of [-1.25, 1.25]) {
      mbI.addBox(ex, WALK_TOP + 1.38, fz - 5.70, 1.26, 2.66, 0.10, colIronDark, { groundY: WALK_TOP });
      mbI.addBox(ex, WALK_TOP + 1.36, fz - 5.64, 1.04, 2.52, 0.04, colDark, { groundY: WALK_TOP });
    }
    mbO.addBox(0.0, WALK_TOP + 3.05, fz - 5.68, 4.10, 0.06, 0.06, colAmber, { groundY: WALK_TOP + 2.9, aoStrength: 0.02 });

    // Twin concentric warm OLED halo ceiling rings inside vestibule (above 3.6m headroom)
    for (const cz of [fz - 1.8, fz - 4.2]) {
      mbI.addCylinder(0.0, WALK_TOP + 3.72, cz, 0.022, 0.022, 0.24, 8, colIronDark, { groundY: WALK_TOP + 3.5 });
      mbO.addRing(0.0, WALK_TOP + 3.68, cz, 0.58, 0.68, 0.05, 22, colAmber, { groundY: WALK_TOP + 3.5, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Build Root Node cleanly ONCE with zero duplicate names and no mesh on root
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const allChildPartNames = [...nonRootParts, "entrance_main"];
  const childNodeIndices = allChildPartNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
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
  const entrances = [
    {
      id: "entrance_main",
      streetName: STREET_NAME,
      side: "+Z",
      localX: 0,
      localZ: FRONT_Z_NORTH,
      widthM: 2.85,
      heightM: 3.6,
      hollowDepthM: 5.8,
    },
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
    streetFrontAzimuthDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...allChildPartNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile} (${CROSS_STREET_NAME}):`, JSON.stringify(stats));
}

buildC76();
