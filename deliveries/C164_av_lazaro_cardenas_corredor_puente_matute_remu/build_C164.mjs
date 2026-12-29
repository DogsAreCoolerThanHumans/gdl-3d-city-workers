#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C164
 * Av Lazaro Cardenas Corredor Puente Matute Remus (Guadalajara)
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
const SHARD_ID = "C164";
const BUILDER_NAME = "build_C164.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Lazaro Cardenas";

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

function addBeveledSidewalkIsland(pool, x0, x1, z0, z1, topY, baseY, colTop, colCurb, colJoint) {
  const cx = (x0 + x1) * 0.5;
  const w = x1 - x0;
  const d = z1 - z0;
  const bevel = 0.14;
  const h = topY - baseY;

  const nu = Math.max(24, Math.round(w * 0.9));
  const nv = Math.max(18, Math.round(d * 0.6));
  addParametricPatch(
    pool,
    nu,
    nv,
    (u, v) => {
      const x = x0 + bevel + u * (w - bevel * 2);
      const z = z1 - bevel - v * (d - bevel * 2);
      const seam = Math.abs(Math.sin(x * Math.PI * 0.45)) < 0.05 || Math.abs(Math.sin(z * Math.PI * 0.45)) < 0.05;
      return [x, topY - (seam ? 0.004 : 0.0), z];
    },
    (u, v, p) => {
      const edgeBand = p[0] < x0 + 0.60 || p[0] > x1 - 0.60 || p[2] < z0 + 0.60 || p[2] > z1 - 0.60;
      if (edgeBand) return colCurb;
      return (Math.floor((p[0] + 60) * 0.45) + Math.floor((p[2] + 60) * 0.45)) % 2 === 0 ? colTop : colJoint;
    },
    { groundY: baseY, uvScaleU: w * 0.5, uvScaleV: d * 0.5, aoStrength: 0.18 }
  );

  const mb = pool.get(512);
  const bx0 = x0 + bevel;
  const bx1 = x1 - bevel;
  const bz0 = z0 + bevel;
  const bz1 = z1 - bevel;
  const curbCol = shadeColor(colCurb, 0.95);
  const fOpts = { groundY: baseY, aoStrength: 0.28, uvScale: 0.5 };

  mb.addFlatQuad([x0, baseY, z1], [x1, baseY, z1], [bx1, topY, bz1], [bx0, topY, bz1], curbCol, fOpts);
  mb.addFlatQuad([x1, baseY, z0], [x0, baseY, z0], [bx0, topY, bz0], [bx1, topY, bz0], curbCol, fOpts);
  mb.addFlatQuad([x1, baseY, z1], [x1, baseY, z0], [bx1, topY, bz0], [bx1, topY, bz1], curbCol, fOpts);
  mb.addFlatQuad([x0, baseY, z0], [x0, baseY, z1], [bx0, topY, bz1], [bx0, topY, bz0], curbCol, fOpts);
  mb.addBox(cx, topY - h * 0.5, z1 - 0.18, w - 0.36, h * 0.92, 0.18, shadeColor(colCurb, 0.88), { groundY: baseY, skipBottom: true });
  mb.addBox(cx, topY - h * 0.5, z0 + 0.18, w - 0.36, h * 0.92, 0.18, shadeColor(colCurb, 0.88), { groundY: baseY, skipBottom: true });
}

function addHollowWallBox(mb, cx, y0, cz, w, h, d, colWall, colPlinth, colTrim, opts = {}) {
  const wallT = opts.wallT ?? 0.30;
  const plinthH = opts.plinthH ?? 0.95;
  const cy = y0 + h * 0.5;
  const frontOpen = opts.frontOpening ?? null;

  mb.addBox(cx, cy, cz - d * 0.5 + wallT * 0.5, w, h, wallT, colWall, { groundY: y0 });
  mb.addBox(cx - w * 0.5 + wallT * 0.5, cy, cz, wallT, h, d - wallT * 2, shadeColor(colWall, 0.96), { groundY: y0 });
  mb.addBox(cx + w * 0.5 - wallT * 0.5, cy, cz, wallT, h, d - wallT * 2, shadeColor(colWall, 0.96), { groundY: y0 });

  const fz = cz + d * 0.5 - wallT * 0.5;
  if (frontOpen) {
    const xL0 = cx - w * 0.5;
    const xL1 = frontOpen.xMin;
    const xR0 = frontOpen.xMax;
    const xR1 = cx + w * 0.5;
    if (xL1 > xL0 + 0.05) {
      mb.addBox((xL0 + xL1) * 0.5, cy, fz, xL1 - xL0, h, wallT, colWall, { groundY: y0 });
      mb.addBox((xL0 + xL1) * 0.5, y0 + plinthH * 0.5, cz + d * 0.5 + 0.04, xL1 - xL0 + 0.04, plinthH, 0.14, colPlinth, { groundY: y0 });
    }
    if (xR1 > xR0 + 0.05) {
      mb.addBox((xR0 + xR1) * 0.5, cy, fz, xR1 - xR0, h, wallT, colWall, { groundY: y0 });
      mb.addBox((xR0 + xR1) * 0.5, y0 + plinthH * 0.5, cz + d * 0.5 + 0.04, xR1 - xR0 + 0.04, plinthH, 0.14, colPlinth, { groundY: y0 });
    }
    const upperH = h - (frontOpen.yMax - y0);
    if (upperH > 0.05) {
      mb.addBox((xL1 + xR0) * 0.5, frontOpen.yMax + upperH * 0.5, fz, xR0 - xL1, upperH, wallT, colWall, { groundY: y0 });
    }
  } else {
    mb.addBox(cx, cy, fz, w, h, wallT, colWall, { groundY: y0 });
    mb.addBox(cx, y0 + plinthH * 0.5, cz + d * 0.5 + 0.04, w + 0.06, plinthH, 0.14, colPlinth, { groundY: y0 });
  }

  mb.addBox(cx, y0 + plinthH * 0.5, cz - d * 0.5 - 0.04, w + 0.06, plinthH, 0.14, colPlinth, { groundY: y0 });
  mb.addBox(cx - w * 0.5 - 0.04, y0 + plinthH * 0.5, cz, 0.14, plinthH, d + 0.06, colPlinth, { groundY: y0 });
  mb.addBox(cx + w * 0.5 + 0.04, y0 + plinthH * 0.5, cz, 0.14, plinthH, d + 0.06, colPlinth, { groundY: y0 });

  mb.addCorniceProfile(cx, y0 + h - 0.36, cz, 0, 0.40, null, colTrim, {
    wrapRect: [w + 0.14, d + 0.14],
    height: 0.38,
    groundY: y0 + h - 0.5,
  });
}

function addRecessedWindow(pools, wx, wy, wz, nx, nz, winW, winH, colTrim, colDark, colGlass, colAccent) {
  const yaw = Math.atan2(nx, nz);
  const mbSt = pools.stone.get(180);
  const mbGl = pools.glass.get(60);
  const mbMt = pools.metal.get(120);
  const ox = (lx, ly, lz) => [wx + lx * Math.cos(yaw) + lz * Math.sin(yaw), wy + ly, wz - lx * Math.sin(yaw) + lz * Math.cos(yaw)];

  const gp = ox(0, 0, -0.02);
  mbGl.addBox(gp[0], gp[1], gp[2], winW - 0.16, winH - 0.16, 0.06, colGlass, { yaw, groundY: wy - 1.0 });

  const jT = 0.15;
  const fD = 0.26;
  const pL = ox(-winW * 0.5 + jT * 0.5, 0, 0.09);
  const pR = ox(winW * 0.5 - jT * 0.5, 0, 0.09);
  const pT = ox(0, winH * 0.5 - jT * 0.5, 0.09);
  const pB = ox(0, -winH * 0.5 - 0.04, 0.14);
  mbSt.addBox(pL[0], pL[1], pL[2], jT, winH, fD, colTrim, { yaw, groundY: wy - 1.0 });
  mbSt.addBox(pR[0], pR[1], pR[2], jT, winH, fD, colTrim, { yaw, groundY: wy - 1.0 });
  mbSt.addBox(pT[0], pT[1], pT[2], winW + 0.10, jT, fD + 0.04, colTrim, { yaw, groundY: wy - 1.0 });
  mbSt.addBox(pB[0], pB[1], pB[2], winW + 0.22, 0.11, fD + 0.14, shadeColor(colTrim, 0.92), { yaw, groundY: wy - 1.0 });

  const mv = ox(0, 0, 0.02);
  mbMt.addBox(mv[0], mv[1], mv[2], 0.05, winH - 0.20, 0.05, colDark, { yaw, groundY: wy - 1.0 });
  mbMt.addBox(mv[0], mv[1] - winH * 0.10, mv[2], winW - 0.20, 0.045, 0.05, colDark, { yaw, groundY: wy - 1.0 });

  if (colAccent) {
    const hp = ox(0, winH * 0.5 + 0.09, 0.26);
    mbMt.addBox(hp[0], hp[1], hp[2], winW + 0.26, 0.07, 0.38, colAccent, { yaw, groundY: wy });
  }
}

function addUrbanBalcony(pools, bx, by, bz, nx, nz, bW, bDepth, colSlab, colSteel, colGlass, colTrim) {
  const yaw = Math.atan2(nx, nz);
  const mbSt = pools.stone.get(180);
  const mbMt = pools.metal.get(900);
  const mbGl = pools.glass.get(60);
  const ox = (lx, ly, lz) => [bx + lx * Math.cos(yaw) + lz * Math.sin(yaw), by + ly, bz - lx * Math.sin(yaw) + lz * Math.cos(yaw)];

  const dp = ox(0, 1.12, -0.02);
  mbGl.addBox(dp[0], dp[1], dp[2], bW * 0.72, 2.16, 0.07, colGlass, { yaw, groundY: by });
  const fpL = ox(-bW * 0.36 - 0.07, 1.14, 0.08);
  const fpR = ox(bW * 0.36 + 0.07, 1.14, 0.08);
  const fpT = ox(0, 2.24, 0.08);
  mbSt.addBox(fpL[0], fpL[1], fpL[2], 0.14, 2.24, 0.22, colTrim, { yaw, groundY: by });
  mbSt.addBox(fpR[0], fpR[1], fpR[2], 0.14, 2.24, 0.22, colTrim, { yaw, groundY: by });
  mbSt.addBox(fpT[0], fpT[1], fpT[2], bW * 0.72 + 0.32, 0.16, 0.26, colTrim, { yaw, groundY: by });
  const dm = ox(0, 1.12, 0.03);
  mbMt.addBox(dm[0], dm[1], dm[2], 0.05, 2.14, 0.06, colSteel, { yaw, groundY: by });

  const sp = ox(0, 0.08, bDepth * 0.5);
  mbSt.addBox(sp[0], sp[1], sp[2], bW, 0.16, bDepth, colSlab, { yaw, groundY: by });
  for (const sx of [-bW * 0.38, bW * 0.38]) {
    const bp = ox(sx, -0.14, bDepth * 0.38);
    mbMt.addBox(bp[0], bp[1], bp[2], 0.12, 0.28, bDepth * 0.70, colSteel, { yaw, groundY: by - 0.3 });
  }

  const rlL = ox(-bW * 0.48, 1.04, bDepth - 0.06);
  const rlR = ox(bW * 0.48, 1.04, bDepth - 0.06);
  const bkL = ox(-bW * 0.48, 1.04, 0.05);
  const bkR = ox(bW * 0.48, 1.04, 0.05);
  mbMt.addTube([bkL, rlL, rlR, bkR], 0.026, 6, colSteel, { groundY: by });

  const nBars = Math.max(5, Math.round(bW * 2.8));
  for (let i = 0; i <= nBars; i++) {
    const t = i / nBars;
    const x = -bW * 0.46 + t * bW * 0.92;
    const barP = ox(x, 0.16, bDepth - 0.06);
    mbMt.addCylinder(barP[0], barP[1], barP[2], 0.015, 0.015, 0.88, 5, colSteel, { groundY: by, capTop: false, capBottom: false });
  }
}

function buildC164() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C164_Av_Lazaro_Cardenas_Puente_Matute_Remus");

  // Warm Zero-Blue Arterial Concrete / Basalt / Ochre-Copper PBR Materials
  const matConcrete = scene.addMaterial("Concreto_Arterial_C164", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.84,
  });
  const matFacade = scene.addMaterial("Prefabs_Basalto_C164", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matCopperTerra = scene.addMaterial("Ocre_Teja_Madera_C164", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.46,
    doubleSided: true,
  });
  const matSteel = scene.addMaterial("Acero_Estructural_Matute_C164", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.26,
  });
  const matGlass = scene.addMaterial("Cristal_Urbano_Ambar_C164", {
    baseColorFactor: [0.34, 0.30, 0.25, 1],
    metallicFactor: 0.32,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Lazaro_Cardenas_C164", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matOled = scene.addMaterial("Luminarias_OLED_Matute_C164", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.97, 0.60, 0.14],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (#DCD6CC, #A69B8D, #524D47, #D8914E, #2D6A4F, #FF6B00)
  const colPrecast = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colCharcoal = hexToLinear("#524D47");
  const colAsphalt = hexToLinear("#36332F");
  const colSteelDk = hexToLinear("#262421");
  const colOchre = hexToLinear("#D8914E");
  const colTerra = hexToLinear("#B6683C");
  const colWood = hexToLinear("#7A4E30");
  const colWhiteRoof = hexToLinear("#EDE9E2");
  const colSoil = hexToLinear("#544234");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3E7B55");
  const colJacaranda = hexToLinear("#9A5F80"); // Warm dusk-violet zero-blue blossom
  const colPrimavera = hexToLinear("#E8B430");
  const colGlass = hexToLinear("#887560");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");

  // Corridor Spatial Layout (68m X x 92m Z, base Y = 0.0000)
  //   Wide Av. Lazaro Cardenas arterial roadway: Z in [-10.0, +10.0] (20.0m wide)
  //     -> Raised concrete camellon median Z in [-1.45, +1.45], X in [-26.8, +26.8]
  //     -> Signature Puente Matute Remus sculptural twin cable-stay pylons rising along median to Y = 17.55m!
  //   North 0.16m banqueta: X in [-30.6, +30.6], Z in [-42.8, -10.0]
  //   South 0.16m banqueta: X in [-30.6, +30.6], Z in [+10.0, +42.8]
  //   North block: X in [-26.2, +26.2], Z in [-39.6, -14.4] -> +Z front facade at Z = -14.40m
  //   South block: X in [-26.2, +26.2], Z in [+14.4, +39.6] -> -Z front facade at Z = +14.40m
  //   entrance_main: +Z facade of North center volume at (localX = 0.0, localZ = -14.4), open 3.4m x 3.8m, depth 6.0m
  const ROAD_TOP = 0.016;
  const WALK_TOP = 0.160;
  const FRONT_Z_NORTH = -14.4;
  const FRONT_Z_SOUTH = 14.4;
  const NORTH_DRIVE_XS = [-20.8, -10.8, 11.2, 21.0];
  const SOUTH_DRIVE_XS = [-21.0, -10.8, 10.8, 21.0];

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (+ Matute Remus Median Pylon Accent <= 17.6m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolConc = createPrimPool(grp, matConcrete, "c164_road_banqueta_median");
    const poolSteel = createPrimPool(grp, matSteel, "c164_matute_cables_pylon");
    const poolOchre = createPrimPool(grp, matCopperTerra, "c164_matute_ochre_trim");
    const poolOled = createPrimPool(grp, matOled, "c164_median_uplights");

    // Full-parcel asphalt base resting STRICTLY at Y = 0.0000
    poolConc.get(64).addBox(0, ROAD_TOP * 0.5, 0, 68.0, ROAD_TOP, 92.0, colAsphalt, { groundY: 0.0 });

    // Twin crowned arterial traffic carriageways flanking the central camellon median
    for (const side of [-1, 1]) {
      addParametricPatch(
        poolConc,
        88,
        10,
        (u, v) => {
          const x = -34.0 + u * 68.0;
          const z = side * (1.45 + v * 8.55);
          const crown = 0.028 * Math.sin(v * Math.PI);
          return [x, ROAD_TOP + crown, z];
        },
        (u, v) => (v > 0.90 || v < 0.09 ? shadeColor(colCharcoal, 0.85) : shadeColor(colAsphalt, 0.95 + 0.05 * Math.sin(u * Math.PI * 14))),
        { groundY: 0.0, uvScaleU: 34, uvScaleV: 4.3, aoStrength: 0.14 }
      );
    }

    // Arterial dashed lane dividers + crosswalk zebra stripes at X = ±28.8
    const mbMk = poolConc.get(2200);
    for (const zLane of [-5.7, 5.7]) {
      for (let dx = -24; dx <= 24; dx += 4.8) {
        mbMk.addBox(dx, ROAD_TOP + 0.036, zLane, 2.5, 0.012, 0.15, colPrecast, { groundY: 0.0 });
      }
    }
    for (const cx of [-28.8, 28.8]) {
      for (let k = -7; k <= 7; k++) {
        mbMk.addBox(cx, ROAD_TOP + 0.034, k * 1.25, 2.5, 0.014, 0.54, colWhiteRoof, { groundY: 0.0 });
      }
    }
    for (const [mx, mz] of [[-13.5, -4.0], [1.5, 4.2], [14.5, -4.0]]) {
      poolSteel.get(160).addCylinder(mx, ROAD_TOP + 0.020, mz, 0.44, 0.42, 0.022, 16, colSteelDk, { groundY: 0.0 });
    }

    // Continuous 0.16m raised concrete sidewalks with beveled curbs (North & South blocks)
    addBeveledSidewalkIsland(poolConc, -30.6, 30.6, -42.8, -10.0, WALK_TOP, ROAD_TOP, colPrecast, colWhiteRoof, colStone);
    addBeveledSidewalkIsland(poolConc, -30.6, 30.6, 10.0, 42.8, WALK_TOP, ROAD_TOP, colPrecast, colWhiteRoof, colStone);

    // Raised concrete central camellon median (X in [-26.6, +26.6], Z in [-1.45, +1.45], NO trees on asphalt!)
    addBeveledSidewalkIsland(poolConc, -26.6, 26.6, -1.45, 1.45, 0.24, ROAD_TOP, colStone, colPrecast, colCharcoal);

    // Signature Puente Matute Remus sculptural cable-stay pylon hints along median spine (maxY = 17.55m < 18m!)
    const mbSt = poolSteel.get(3600);
    const mbOc = poolOchre.get(1200);
    const mbOl = poolOled.get(600);
    for (const sx of [-1, 1]) {
      const px = sx * 13.5;
      // Sculpted precast median anchor pedestal
      mbMk.addBox(px, 0.48, 0.0, 4.2, 0.56, 2.0, colPrecast, { groundY: 0.24 });
      // Twin gracefully inclined cable-stay mast tubes leaning along X toward center (leaving all traffic lanes 100% open!)
      for (const lz of [-0.62, 0.62]) {
        mbSt.addTube(
          [
            [px + sx * 1.4, 0.52, lz],
            [px + sx * 0.4, 6.2, lz * 0.72],
            [px - sx * 0.9, 12.6, lz * 0.36],
            [px - sx * 1.8, 17.25, lz * 0.14],
          ],
          0.32,
          10,
          colPrecast,
          { groundY: 0.4 }
        );
        mbOc.addTube(
          [
            [px + sx * 1.45, 0.60, lz * 1.08],
            [px + sx * 0.45, 6.2, lz * 0.80],
            [px - sx * 0.85, 12.6, lz * 0.44],
            [px - sx * 1.75, 17.20, lz * 0.22],
          ],
          0.09,
          8,
          colOchre,
          { groundY: 0.4 }
        );
      }
      // Sculpted cap yoke linking twin masts
      mbSt.addBox(px - sx * 1.8, 17.32, 0.0, 0.85, 0.44, 0.92, colCharcoal, { groundY: 16.5 });
      mbOl.addBox(px - sx * 1.8, 17.52, 0.0, 0.60, 0.08, 0.66, colAmber, { groundY: 17.0, aoStrength: 0.02 });
      // Crossbeam ties & fanned tensioned cable-stays down to median anchor blocks
      for (const yTie of [5.8, 10.6, 14.6]) {
        const t = (yTie - 0.5) / 16.7;
        mbOc.addBox(px + sx * (1.4 - t * 3.2), yTie, 0.0, 0.34, 0.28, 1.32 - t * 0.96, colOchre, { groundY: yTie - 0.5 });
      }
      for (let c = 1; c <= 6; c++) {
        const ty = 4.6 + c * 2.0;
        const t = (ty - 0.5) / 16.7;
        const topX = px + sx * (1.4 - t * 3.2);
        const deckInX = px - sx * (2.2 + c * 1.45);
        const deckOutX = px + sx * (2.0 + c * 1.25);
        mbSt.addTube([[topX, ty, 0.0], [deckInX, 0.38, 0.0]], 0.042, 6, colAmber, { groundY: 0.3 });
        mbSt.addTube([[topX, ty, 0.0], [deckOutX, 0.38, 0.0]], 0.042, 6, colPrecast, { groundY: 0.3 });
        mbMk.addBox(deckInX, 0.34, 0.0, 0.42, 0.26, 0.48, colCharcoal, { groundY: 0.24 });
        mbMk.addBox(deckOutX, 0.34, 0.0, 0.42, 0.26, 0.48, colCharcoal, { groundY: 0.24 });
      }
      mbOl.addBox(px, 0.78, 0.0, 3.8, 0.06, 2.08, colAmber, { groundY: 0.6, aoStrength: 0.03 });
    }
    // Low sculptural median guardrail spine beam connecting pylons
    mbSt.addBox(0.0, 0.50, 0.0, 50.0, 0.16, 0.18, colCharcoal, { groundY: 0.24 });
    mbOl.addBox(0.0, 0.60, 0.0, 48.0, 0.04, 0.08, colOrange, { groundY: 0.5, aoStrength: 0.03 });

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matConcrete, "c164_ada_ramps");
    const poolGlow = createPrimPool(grp, matOled, "c164_tactile_domes");
    const poolSteel = createPrimPool(grp, matSteel, "c164_ramp_bollards");

    const addCornerRamp = (cx, cz, sx, sz) => {
      const mbC = poolConc.get(220);
      const mbT = poolGlow.get(900);
      const mbI = poolSteel.get(160);
      const rW = 2.0;
      const rD = 2.2;
      const zCurb = cz + sz * (rD * 0.5);
      const zBack = cz - sz * (rD * 0.5);
      const x0 = cx - rW * 0.5;
      const x1 = cx + rW * 0.5;

      mbC.addFlatQuad([x0, ROAD_TOP + 0.014, zCurb], [x1, ROAD_TOP + 0.014, zCurb], [x1, WALK_TOP + 0.004, zBack], [x0, WALK_TOP + 0.004, zBack], colWhiteRoof, { groundY: 0.0, aoStrength: 0.12 });
      mbC.addFlatQuad([x0 - 0.55, WALK_TOP + 0.002, zCurb], [x0, ROAD_TOP + 0.014, zCurb], [x0, WALK_TOP + 0.004, zBack], [x0, WALK_TOP + 0.004, zBack], shadeColor(colPrecast, 0.92), { groundY: 0.0 });
      mbC.addFlatQuad([x1, ROAD_TOP + 0.014, zCurb], [x1 + 0.55, WALK_TOP + 0.002, zCurb], [x1, WALK_TOP + 0.004, zBack], [x1, WALK_TOP + 0.004, zBack], shadeColor(colPrecast, 0.92), { groundY: 0.0 });

      const padZ = cz + sz * 0.30;
      mbT.addBox(cx, ROAD_TOP + 0.056, padZ, 1.56, 0.022, 0.88, colAmber, { groundY: 0.0, aoStrength: 0.06 });
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = 0; iz < 4; iz++) {
          mbT.addCylinder(cx + ix * 0.28, ROAD_TOP + 0.066, padZ - sz * 0.30 + sz * iz * 0.19, 0.036, 0.024, 0.018, 8, colOrange, {
            groundY: 0.06,
            capBottom: false,
            aoStrength: 0.05,
          });
        }
      }
      mbI.addCylinder(cx - sx * 1.18, WALK_TOP, cz - sz * 0.45, 0.075, 0.070, 0.80, 10, colSteelDk, { groundY: WALK_TOP });
      mbT.addRing(cx - sx * 1.18, WALK_TOP + 0.64, cz - sz * 0.45, 0.071, 0.078, 0.06, 10, colAmber, { groundY: WALK_TOP + 0.6, aoStrength: 0.03 });
    };

    // 4 main Av. Lazaro Cardenas corner ramps + 4 outer block corners + 2 median refuge tactile pads
    for (const sx of [-1, 1]) {
      addCornerRamp(sx * 28.8, -11.1, sx, 1);
      addCornerRamp(sx * 28.8, 11.1, sx, -1);
      addCornerRamp(sx * 28.8, -41.7, sx, -1);
      addCornerRamp(sx * 28.8, 41.7, sx, 1);
      poolGlow.get(160).addBox(sx * 25.8, 0.252, 0.0, 1.35, 0.020, 1.90, colAmber, { groundY: 0.24, aoStrength: 0.06 });
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matConcrete, "c164_driveway_aprons");
    const poolSteel = createPrimPool(grp, matSteel, "c164_drain_grates");

    const addApron = (ax, zEdge, dirToBlock) => {
      const mbC = poolConc.get(280);
      const mbI = poolSteel.get(320);
      const aW = 3.9;
      const z0 = zEdge + dirToBlock * 0.08;
      const z1 = zEdge + dirToBlock * 3.15;
      const xL = ax - aW * 0.5;
      const xR = ax + aW * 0.5;

      if (dirToBlock < 0) {
        mbC.addFlatQuad([xL, ROAD_TOP + 0.012, z0], [xR, ROAD_TOP + 0.012, z0], [xR, WALK_TOP + 0.004, z1], [xL, WALK_TOP + 0.004, z1], colStone, { groundY: 0.0 });
        mbC.addFlatQuad([xL - 0.72, WALK_TOP + 0.004, z0], [xL, ROAD_TOP + 0.012, z0], [xL, WALK_TOP + 0.004, z1], [xL, WALK_TOP + 0.004, z1], shadeColor(colPrecast, 0.90), { groundY: 0.0 });
        mbC.addFlatQuad([xR, ROAD_TOP + 0.012, z0], [xR + 0.72, WALK_TOP + 0.004, z0], [xR, WALK_TOP + 0.004, z1], [xR, WALK_TOP + 0.004, z1], shadeColor(colPrecast, 0.90), { groundY: 0.0 });
      } else {
        mbC.addFlatQuad([xR, ROAD_TOP + 0.012, z0], [xL, ROAD_TOP + 0.012, z0], [xL, WALK_TOP + 0.004, z1], [xR, WALK_TOP + 0.004, z1], colStone, { groundY: 0.0 });
        mbC.addFlatQuad([xL, ROAD_TOP + 0.012, z0], [xL - 0.72, WALK_TOP + 0.004, z0], [xL, WALK_TOP + 0.004, z1], [xL, WALK_TOP + 0.004, z1], shadeColor(colPrecast, 0.90), { groundY: 0.0 });
        mbC.addFlatQuad([xR + 0.72, WALK_TOP + 0.004, z0], [xR, ROAD_TOP + 0.012, z0], [xR, WALK_TOP + 0.004, z1], [xR, WALK_TOP + 0.004, z1], shadeColor(colPrecast, 0.90), { groundY: 0.0 });
      }

      const drainZ = zEdge + dirToBlock * 3.38;
      mbI.addBox(ax, WALK_TOP + 0.006, drainZ, aW + 0.16, 0.016, 0.34, colSteelDk, { groundY: WALK_TOP });
      for (let g = -5; g <= 5; g++) {
        mbC.addBox(ax + g * 0.32, WALK_TOP + 0.010, drainZ, 0.07, 0.014, 0.28, colCharcoal, { groundY: WALK_TOP });
      }
      for (const sx of [-1, 1]) {
        mbC.addBox(ax + sx * (aW * 0.5 + 0.38), WALK_TOP + 0.055, zEdge + dirToBlock * 1.15, 0.22, 0.10, 1.4, colWhiteRoof, { groundY: WALK_TOP });
      }
    };

    for (const ax of NORTH_DRIVE_XS) addApron(ax, -10.0, -1);
    for (const ax of SOUTH_DRIVE_XS) addApron(ax, 10.0, 1);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (strictly inside 0.16m banqueta pits!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matConcrete, "c164_stone_tree_pits");
    const poolGrate = createPrimPool(grp, matSteel, "c164_tree_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "c164_trees_jacaranda_primavera");

    // 16 tree pits strictly inside raised concrete sidewalks (never on asphalt, clear of bus shelter & entrance_main!)
    const pits = [
      // North front sidewalk (Z = -11.7)
      [-25.6, -11.7], [-16.0, -11.7], [-6.2, -11.7], [6.2, -11.7], [16.0, -11.7], [25.6, -11.7],
      // South front sidewalk (Z = +11.7)
      [-25.6, 11.7], [-15.8, 11.7], [-6.0, 11.7], [6.0, 11.7], [15.8, 11.7], [25.6, 11.7],
      // Rear sidewalks (North Z = -40.2, South Z = +40.2) so canopy stays inside ±46m
      [-14.5, -40.2], [14.5, -40.2], [-14.5, 40.2], [14.5, 40.2],
    ];

    for (let i = 0; i < pits.length; i++) {
      const [px, pz] = pits[i];
      poolPit.get(512).addRing(px, WALK_TOP, pz, 0.72, 1.02, 0.22, 16, colPrecast, { groundY: WALK_TOP });
      poolPit.get(256).addCylinder(px, WALK_TOP, pz, 0.71, 0.71, 0.08, 14, colSoil, { groundY: WALK_TOP, capBottom: false });
      poolGrate.get(400).addRing(px, WALK_TOP + 0.082, pz, 0.34, 0.70, 0.022, 16, colSteelDk, { groundY: WALK_TOP + 0.06 });

      const canopy = i % 3 === 0 ? colPrimavera : i % 3 === 1 ? colJacaranda : colFoliage;
      poolTrees.get(4500).addTreeCluster(
        px,
        WALK_TOP + 0.06,
        pz,
        2,
        0.68,
        7.5 + (i % 3) * 0.80,
        colWood,
        canopy,
        {
          seed: 16401 + i * 41,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: WALK_TOP,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  const northVols = [
    { name: "n_west_retail", x0: -26.2, x1: -16.2, z0: -39.6, z1: FRONT_Z_NORTH, floors: 3, fh: 3.38, col: colPrecast, trim: colCharcoal, whiteRoof: true },
    { name: "n_midw_offices", x0: -16.2, x1: -6.8, z0: -39.6, z1: FRONT_Z_NORTH, floors: 4, fh: 3.36, col: colStone, trim: colPrecast, whiteRoof: false },
    { name: "n_hero_hub", x0: -6.8, x1: 6.8, z0: -39.6, z1: FRONT_Z_NORTH, floors: 5, fh: 3.14, col: colWhiteRoof, trim: colCharcoal, whiteRoof: true, heroPortal: true },
    { name: "n_mide_terra", x0: 6.8, x1: 16.4, z0: -39.6, z1: FRONT_Z_NORTH, floors: 3, fh: 3.45, col: colOchre, trim: colPrecast, whiteRoof: false },
    { name: "n_east_corner", x0: 16.4, x1: 26.2, z0: -39.6, z1: FRONT_Z_NORTH, floors: 2, fh: 3.65, col: colPrecast, trim: colStone, whiteRoof: false },
  ];
  const southVols = [
    { name: "s_west_transit", x0: -26.2, x1: -16.0, z0: FRONT_Z_SOUTH, z1: 39.6, floors: 2, fh: 3.55, col: colStone, trim: colPrecast, whiteRoof: true },
    { name: "s_midw_loft", x0: -16.0, x1: -6.0, z0: FRONT_Z_SOUTH, z1: 39.6, floors: 4, fh: 3.32, col: colPrecast, trim: colCharcoal, whiteRoof: true },
    { name: "s_center_arcade", x0: -6.0, x1: 6.0, z0: FRONT_Z_SOUTH, z1: 39.6, floors: 5, fh: 3.12, col: colCharcoal, trim: colPrecast, whiteRoof: true, arcade: true },
    { name: "s_mide_ochre", x0: 6.0, x1: 16.2, z0: FRONT_Z_SOUTH, z1: 39.6, floors: 3, fh: 3.42, col: colTerra, trim: colPrecast, whiteRoof: false },
    { name: "s_east_mixed", x0: 16.2, x1: 26.2, z0: FRONT_Z_SOUTH, z1: 39.6, floors: 4, fh: 3.28, col: colPrecast, trim: colOchre, whiteRoof: true },
  ];

  // =========================================================================
  // 5. North_Facade_Block_Stepped (faces +Z onto Av. Lazaro Cardenas, TRUE cutout at X=0, Z=-14.4!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const pools = {
      wall: createPrimPool(grp, matFacade, "c164_north_walls"),
      stone: createPrimPool(grp, matConcrete, "c164_north_trim_slabs"),
      copper: createPrimPool(grp, matCopperTerra, "c164_north_ochre_fins"),
      metal: createPrimPool(grp, matSteel, "c164_north_steel_rails"),
      glass: createPrimPool(grp, matGlass, "c164_north_glazing"),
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
        colCharcoal,
        v.trim,
        v.heroPortal ? { frontOpening: { xMin: -1.72, xMax: 1.72, yMax: WALK_TOP + 3.84 } } : {}
      );

      const mbS = pools.stone.get(800);
      for (let f = 1; f < v.floors; f++) {
        const fy = WALK_TOP + f * v.fh;
        if (v.heroPortal && f === 1) {
          const leftW = -1.80 - v.x0;
          const rightW = v.x1 - 1.80;
          mbS.addBox(v.x0 + leftW * 0.5, fy, v.z1 + 0.09, leftW, 0.18, 0.24, v.trim, { groundY: fy - 0.5 });
          mbS.addBox(1.80 + rightW * 0.5, fy, v.z1 + 0.09, rightW, 0.18, 0.24, v.trim, { groundY: fy - 0.5 });
        } else {
          mbS.addBox(cx, fy, v.z1 + 0.09, w + 0.10, 0.18, 0.24, v.trim, { groundY: fy - 0.5 });
        }
        mbS.addBox(cx, fy, v.z0 - 0.09, w + 0.10, 0.18, 0.24, v.trim, { groundY: fy - 0.5 });
      }

      const nBays = v.heroPortal ? 3 : 2;
      for (let bi = 0; bi < nBays; bi++) {
        const bx = v.x0 + ((bi + 0.5) / nBays) * w;
        if (v.heroPortal && Math.abs(bx) < 2.9) continue;
        const matchDrive = NORTH_DRIVE_XS.find((dx) => Math.abs(dx - bx) < 2.8);
        if (matchDrive !== undefined) {
          pools.metal.get(220).addBox(matchDrive, WALK_TOP + 1.54, v.z1 + 0.03, 3.7, 2.98, 0.10, colSteelDk, { groundY: WALK_TOP });
          mbS.addBox(matchDrive, WALK_TOP + 3.12, v.z1 + 0.10, 4.1, 0.20, 0.28, v.trim, { groundY: WALK_TOP + 2.9 });
          for (let s = -4; s <= 4; s++) {
            pools.copper.get(60).addBox(matchDrive + s * 0.40, WALK_TOP + 1.54, v.z1 + 0.09, 0.07, 2.82, 0.05, colOchre, { groundY: WALK_TOP });
          }
        } else {
          addRecessedWindow(pools, bx, WALK_TOP + 1.82, v.z1, 0, 1, 2.4, 2.45, v.trim, colSteelDk, colGlass, colOchre);
        }
      }

      for (let f = 1; f < v.floors; f++) {
        const fy = WALK_TOP + f * v.fh;
        for (let bi = 0; bi < nBays; bi++) {
          const bx = v.x0 + ((bi + 0.5) / nBays) * w;
          if (f === 1 && v.heroPortal && Math.abs(bx) < 2.1) continue;
          if ((bi + f) % 2 === 0 || (v.heroPortal && bi === 1)) {
            addUrbanBalcony(pools, bx, fy, v.z1, 0, 1, 2.75, 0.90, colPrecast, colSteelDk, colGlass, v.trim);
          } else {
            addRecessedWindow(pools, bx, fy + 1.65, v.z1, 0, 1, 2.1, 1.72, v.trim, colSteelDk, colGlass, colOchre);
          }
          if (f % 2 === 1 && bi === 0) {
            addUrbanBalcony(pools, bx, fy, v.z0, 0, -1, 2.35, 0.78, colPrecast, colSteelDk, colGlass, v.trim);
          } else {
            addRecessedWindow(pools, bx, fy + 1.65, v.z0, 0, -1, 1.85, 1.58, v.trim, colSteelDk, colGlass, null);
          }
        }
      }

      if (v.heroPortal) {
        const mbC = pools.copper.get(900);
        for (const side of [-1, 1]) {
          for (let k = 0; k < 4; k++) {
            mbC.addBox(side * (2.75 + k * 0.78), WALK_TOP + 4.1 + (h - 4.3) * 0.5, v.z1 + 0.28, 0.11, h - 4.4, 0.34, colOchre, { groundY: WALK_TOP + 4.0 });
          }
        }
      }
    }

    for (const [sx, vol] of [[-1, northVols[0]], [1, northVols[4]]]) {
      const fx = sx * 26.2;
      for (const z of [-34.0, -26.8, -19.8]) {
        addRecessedWindow(pools, fx, WALK_TOP + 1.85, z, sx, 0, 1.85, 1.8, vol.trim, colSteelDk, colGlass, null);
        for (let f = 1; f < vol.floors; f++) {
          const fy = WALK_TOP + f * vol.fh;
          if (z === -26.8) {
            addUrbanBalcony(pools, fx, fy, z, sx, 0, 2.35, 0.80, colPrecast, colSteelDk, colGlass, vol.trim);
          } else {
            addRecessedWindow(pools, fx, fy + 1.65, z, sx, 0, 1.75, 1.58, vol.trim, colSteelDk, colGlass, colOchre);
          }
        }
      }
    }

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 6. South_Facade_Block_Stepped (faces -Z onto Av. Lazaro Cardenas + full +Z rear!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const pools = {
      wall: createPrimPool(grp, matFacade, "c164_south_walls"),
      stone: createPrimPool(grp, matConcrete, "c164_south_trim_slabs"),
      copper: createPrimPool(grp, matCopperTerra, "c164_south_ochre_fins"),
      metal: createPrimPool(grp, matSteel, "c164_south_steel_rails"),
      glass: createPrimPool(grp, matGlass, "c164_south_glazing"),
    };

    for (const v of southVols) {
      const w = v.x1 - v.x0;
      const d = v.z1 - v.z0;
      const h = v.floors * v.fh;
      const cx = (v.x0 + v.x1) * 0.5;
      const cz = (v.z0 + v.z1) * 0.5;

      addHollowWallBox(pools.wall.get(1200), cx, WALK_TOP, cz, w, h, d, v.col, colCharcoal, v.trim);

      const mbS = pools.stone.get(800);
      for (let f = 1; f < v.floors; f++) {
        const fy = WALK_TOP + f * v.fh;
        mbS.addBox(cx, fy, v.z0 - 0.09, w + 0.10, 0.18, 0.24, v.trim, { groundY: fy - 0.5 });
        mbS.addBox(cx, fy, v.z1 + 0.09, w + 0.10, 0.18, 0.24, v.trim, { groundY: fy - 0.5 });
      }

      if (v.arcade) {
        mbS.addArcadeRow(cx, WALK_TOP, v.z0 - 1.15, 3, 3.8, 3.95, 0.54, 0.54, colPrecast, {
          segs: 12,
          keystone: true,
          groundY: WALK_TOP,
        });
        mbS.addBox(cx, WALK_TOP + 4.02, v.z0 - 0.62, 11.8, 0.24, 1.45, colOchre, { groundY: WALK_TOP + 3.6 });
      }

      const nBays = v.arcade ? 3 : 2;
      for (let bi = 0; bi < nBays; bi++) {
        const bx = v.x0 + ((bi + 0.5) / nBays) * w;
        const matchDrive = SOUTH_DRIVE_XS.find((dx) => Math.abs(dx - bx) < 2.8);
        if (!v.arcade && matchDrive !== undefined) {
          pools.metal.get(220).addBox(matchDrive, WALK_TOP + 1.54, v.z0 - 0.03, 3.7, 2.98, 0.10, colSteelDk, { groundY: WALK_TOP });
          mbS.addBox(matchDrive, WALK_TOP + 3.12, v.z0 - 0.10, 4.1, 0.20, 0.28, v.trim, { groundY: WALK_TOP + 2.9 });
          for (let s = -4; s <= 4; s++) {
            pools.copper.get(60).addBox(matchDrive + s * 0.40, WALK_TOP + 1.54, v.z0 - 0.09, 0.07, 2.82, 0.05, colOchre, { groundY: WALK_TOP });
          }
        } else {
          addRecessedWindow(pools, bx, WALK_TOP + 1.82, v.z0, 0, -1, 2.35, 2.40, v.trim, colSteelDk, colGlass, colOchre);
        }

        for (let f = 1; f < v.floors; f++) {
          const fy = WALK_TOP + f * v.fh;
          if ((bi + f) % 2 === 1) {
            addUrbanBalcony(pools, bx, fy, v.z0, 0, -1, 2.65, 0.88, colPrecast, colSteelDk, colGlass, v.trim);
          } else {
            addRecessedWindow(pools, bx, fy + 1.65, v.z0, 0, -1, 2.0, 1.68, v.trim, colSteelDk, colGlass, colOchre);
          }
          if (f === 1 && bi === 0) {
            addUrbanBalcony(pools, bx, fy, v.z1, 0, 1, 2.25, 0.76, colPrecast, colSteelDk, colGlass, v.trim);
          } else {
            addRecessedWindow(pools, bx, fy + 1.65, v.z1, 0, 1, 1.80, 1.55, v.trim, colSteelDk, colGlass, null);
          }
        }
      }
    }

    for (const [sx, vol] of [[-1, southVols[0]], [1, southVols[4]]]) {
      const fx = sx * 26.2;
      for (const z of [19.8, 26.8, 34.0]) {
        addRecessedWindow(pools, fx, WALK_TOP + 1.85, z, sx, 0, 1.85, 1.8, vol.trim, colSteelDk, colGlass, null);
        for (let f = 1; f < vol.floors; f++) {
          const fy = WALK_TOP + f * vol.fh;
          addRecessedWindow(pools, fx, fy + 1.65, z, sx, 0, 1.75, 1.58, vol.trim, colSteelDk, colGlass, colOchre);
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
    const poolDeck = createPrimPool(grp, matConcrete, "c164_azotea_decks_parapets");
    const poolTerra = createPrimPool(grp, matCopperTerra, "c164_teja_terracotta_roofs");
    const poolSteel = createPrimPool(grp, matSteel, "c164_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matGlass, "c164_skylights");

    const allVols = [...northVols, ...southVols];
    for (let i = 0; i < allVols.length; i++) {
      const v = allVols[i];
      const w = v.x1 - v.x0;
      const d = v.z1 - v.z0;
      const cx = (v.x0 + v.x1) * 0.5;
      const cz = (v.z0 + v.z1) * 0.5;
      const ry = WALK_TOP + v.floors * v.fh;
      const mbD = poolDeck.get(1000);
      const mbM = poolSteel.get(1200);

      mbD.addBox(cx, ry + 0.08, cz, w - 0.16, 0.16, d - 0.16, v.whiteRoof ? colWhiteRoof : shadeColor(colTerra, 1.02), { groundY: ry });

      const ph = 0.94;
      const pCol = shadeColor(v.col, 0.95);
      mbD.addBox(cx, ry + 0.16 + ph * 0.5, v.z1 - 0.15, w, ph, 0.28, pCol, { groundY: ry });
      mbD.addBox(cx, ry + 0.16 + ph * 0.5, v.z0 + 0.15, w, ph, 0.28, pCol, { groundY: ry });
      mbD.addBox(v.x0 + 0.15, ry + 0.16 + ph * 0.5, cz, 0.28, ph, d - 0.30, pCol, { groundY: ry });
      mbD.addBox(v.x1 - 0.15, ry + 0.16 + ph * 0.5, cz, 0.28, ph, d - 0.30, pCol, { groundY: ry });
      mbD.addBox(cx, ry + 0.16 + ph + 0.05, v.z1 - 0.15, w + 0.10, 0.10, 0.36, colPrecast, { groundY: ry });
      mbD.addBox(cx, ry + 0.16 + ph + 0.05, v.z0 + 0.15, w + 0.10, 0.10, 0.36, colPrecast, { groundY: ry });

      if (!v.whiteRoof) {
        poolTerra.get(2200).addPitchedTileRoof(cx, ry + 0.18, cz + (v.z0 < 0 ? 4.4 : -4.4), w - 2.0, 1.18, 6.2, colTerra, {
          ridgeAlong: "x",
          tilePitch: 0.72,
          maxCourses: 16,
          overhang: 0.36,
          groundY: ry,
        });
      }

      const skZ = cz + (v.z0 < 0 ? -3.6 : 3.6);
      mbD.addBox(cx, ry + 0.36, skZ, 2.9, 0.40, 2.9, colPrecast, { groundY: ry });
      poolGlass.get(200).addLathe(cx, ry + 0.56, skZ, [[1.74, 0], [1.05, 0.44], [0.0, 0.80]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.54,
      });

      // Solar heater bank
      const sx = cx - w * 0.24;
      const sz = cz + (v.z0 < 0 ? -8.4 : 8.4);
      mbM.addBox(sx, ry + 0.52, sz, 2.1, 0.08, 1.4, colCharcoal, { groundY: ry });
      for (const lx of [-0.84, 0.84]) {
        for (const lz of [-0.55, 0.55]) {
          mbM.addCylinder(sx + lx, ry + 0.16, sz + lz, 0.035, 0.035, 0.90, 6, colSteelDk, { groundY: ry });
        }
      }
      mbM.addBox(sx, ry + 1.14, sz - 0.24, 1.98, 0.40, 0.40, colPrecast, { groundY: ry + 0.95 });
      mbM.addBox(sx, ry + 0.72, sz + 0.24, 1.94, 0.10, 1.25, colSteelDk, { groundY: ry + 0.5 });

      // Screened HVAC unit
      const hx = cx + w * 0.22;
      const hz = cz + (v.z0 < 0 ? -7.6 : 7.6);
      mbM.addBox(hx, ry + 0.62, hz, 1.70, 0.92, 1.25, colPrecast, { groundY: ry });
      mbM.addRing(hx, ry + 1.08, hz, 0.22, 0.44, 0.06, 12, colSteelDk, { groundY: ry + 1.0 });
      mbD.addBox(hx, ry + 0.68, hz + 0.94, 2.40, 1.04, 0.12, colStone, { groundY: ry });
      mbD.addBox(hx, ry + 0.68, hz - 0.94, 2.40, 1.04, 0.12, colStone, { groundY: ry });

      // Elevated Tinaco tank
      const tx = cx + w * 0.22;
      const tz = cz + (v.z0 < 0 ? 1.8 : -1.8);
      mbM.addBox(tx, ry + 0.46, tz, 1.12, 0.60, 1.12, colSteelDk, { groundY: ry });
      mbM.addLathe(
        tx,
        ry + 0.76,
        tz,
        [[0.48, 0], [0.52, 0.34], [0.49, 0.66], [0.52, 0.92], [0.22, 1.16], [0.0, 1.22]],
        14,
        i % 2 === 0 ? colCharcoal : colStone,
        { groundY: ry + 0.74 }
      );
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Streetlamps_Bollards_Signage (+ arterial bus stop shelter & signage)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolSteel = createPrimPool(grp, matSteel, "c164_lamps_bollards_shelter");
    const poolGlow = createPrimPool(grp, matOled, "c164_lamp_globes_accents");
    const poolGlass = createPrimPool(grp, matGlass, "c164_shelter_glass");
    const poolOchre = createPrimPool(grp, matCopperTerra, "c164_shelter_bench_trim");

    // 12 sidewalk single-arm arterial lamps
    const lampXs = [-27.2, -18.2, -8.4, 3.8, 13.6, 23.4];
    for (const lx of lampXs) {
      for (const [lz, armDir] of [[-10.6, 1], [10.6, -1]]) {
        const mbI = poolSteel.get(450);
        const mbG = poolGlow.get(200);
        mbI.addLathe(lx, WALK_TOP, lz, [[0.20, 0], [0.18, 0.30], [0.12, 0.65], [0.09, 5.20]], 12, colSteelDk, { groundY: WALK_TOP });
        mbI.addTube([[lx, WALK_TOP + 5.15, lz], [lx, WALK_TOP + 5.65, lz + armDir * 0.70], [lx, WALK_TOP + 5.55, lz + armDir * 1.45]], 0.032, 7, colCharcoal, { groundY: WALK_TOP + 5.0 });
        mbG.addBox(lx, WALK_TOP + 5.42, lz + armDir * 1.48, 0.42, 0.10, 0.24, colAmber, { groundY: WALK_TOP + 5.2, aoStrength: 0.04 });
      }
    }

    // 4 twin-arm median arterial light standards on the central camellon (between pylons)
    for (const mx of [-22.5, -5.2, 5.2, 22.5]) {
      const mbI = poolSteel.get(480);
      const mbG = poolGlow.get(200);
      mbI.addLathe(mx, 0.24, 0.0, [[0.24, 0], [0.20, 0.36], [0.11, 6.20]], 12, colCharcoal, { groundY: 0.24 });
      for (const armDir of [-1, 1]) {
        mbI.addTube([[mx, 6.38, 0.0], [mx, 6.90, armDir * 0.90], [mx, 6.80, armDir * 1.85]], 0.032, 7, colSteelDk, { groundY: 6.2 });
        mbG.addBox(mx, 6.66, armDir * 1.88, 0.46, 0.10, 0.26, colAmber, { groundY: 6.5, aoStrength: 0.04 });
      }
    }

    // Modern Av. Lazaro Cardenas transit shelter on South sidewalk (X = 0.0, Z = +12.0, clear of driveways & trees!)
    {
      const sx = 0.0;
      const sz = 12.0;
      const mbI = poolSteel.get(500);
      const mbG = poolGlow.get(160);
      mbI.addBox(sx, WALK_TOP + 2.65, sz, 4.4, 0.14, 1.75, colSteelDk, { groundY: WALK_TOP + 2.4 });
      mbG.addBox(sx, WALK_TOP + 2.74, sz - 0.88, 4.4, 0.06, 0.08, colAmber, { groundY: WALK_TOP + 2.5, aoStrength: 0.02 });
      for (const px of [-2.0, 2.0]) {
        mbI.addBox(sx + px, WALK_TOP + 1.32, sz + 0.72, 0.12, 2.64, 0.12, colCharcoal, { groundY: WALK_TOP });
      }
      poolGlass.get(120).addBox(sx, WALK_TOP + 1.30, sz + 0.74, 3.88, 2.25, 0.06, colAmber, { groundY: WALK_TOP });
      poolOchre.get(120).addBox(sx, WALK_TOP + 0.46, sz + 0.35, 2.80, 0.08, 0.48, colOchre, { groundY: WALK_TOP });
    }

    // Arterial bollards flanking crosswalks & entrance_main
    const bollardPts = [
      [-3.3, -10.6], [3.3, -10.6],
      [-26.2, -10.6], [26.2, -10.6],
      [-26.2, 10.6], [26.2, 10.6],
      [-12.6, 10.6], [12.6, 10.6],
    ];
    for (const [bx, bz] of bollardPts) {
      poolSteel.get(100).addCylinder(bx, WALK_TOP, bz, 0.075, 0.068, 0.88, 10, colSteelDk, { groundY: WALK_TOP });
      poolGlow.get(80).addRing(bx, WALK_TOP + 0.72, bz, 0.069, 0.077, 0.06, 10, colOrange, { groundY: WALK_TOP + 0.6, aoStrength: 0.03 });
    }

    // Arterial wayfinding street-name masts
    for (const [sx, sz] of [[-29.6, -13.4], [29.6, 13.4]]) {
      const mbI = poolSteel.get(220);
      mbI.addCylinder(sx, WALK_TOP, sz, 0.060, 0.052, 3.45, 10, colCharcoal, { groundY: WALK_TOP });
      mbI.addBox(sx + (sx < 0 ? 0.62 : -0.62), WALK_TOP + 3.22, sz, 1.48, 0.28, 0.07, colJade, { groundY: WALK_TOP + 3.0 });
      poolGlow.get(60).addBox(sx + (sx < 0 ? 0.62 : -0.62), WALK_TOP + 3.38, sz, 1.48, 0.04, 0.09, colAmber, { groundY: WALK_TOP + 3.1, aoStrength: 0.03 });
    }

    // 4 sidewalk benches & 4 waste bins
    for (const [bx, bz] of [[-13.8, -12.8], [13.8, -12.8], [-3.8, 12.8], [3.8, 12.8]]) {
      poolOchre.get(140).addBox(bx, WALK_TOP + 0.44, bz, 1.90, 0.08, 0.52, colOchre, { groundY: WALK_TOP });
      poolSteel.get(120).addBox(bx - 0.78, WALK_TOP + 0.22, bz, 0.08, 0.42, 0.48, colSteelDk, { groundY: WALK_TOP });
      poolSteel.get(120).addBox(bx + 0.78, WALK_TOP + 0.22, bz, 0.08, 0.42, 0.48, colSteelDk, { groundY: WALK_TOP });
    }
    for (const [wx, wz] of [[-8.6, -12.8], [8.6, -12.8], [-8.6, 12.8], [8.6, 12.8]]) {
      poolSteel.get(180).addCylinder(wx, WALK_TOP, wz, 0.24, 0.26, 0.88, 12, colCharcoal, { groundY: WALK_TOP });
      poolGlow.get(60).addRing(wx, WALK_TOP + 0.78, wz, 0.25, 0.27, 0.05, 12, colOrange, { groundY: WALK_TOP + 0.7, aoStrength: 0.03 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // =========================================================================
  // 9. entrance_main (TRUE open walkable +Z portal at localX = 0, localZ = -14.4!)
  //    Clear opening: X in [-1.70, +1.70] (3.40m >= 2.8m) x Y in [0.16, 3.96] (3.80m >= 3.4m)
  //    Hollow furnished vestibule: X in [-4.5, +4.5], Z in [-20.4, -14.4] (6.0m deep >= 4.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "c164_portal_foyer_stone");
    const poolOchre = createPrimPool(grp, matCopperTerra, "c164_portal_copper_wood");
    const poolSteel = createPrimPool(grp, matSteel, "c164_portal_steel");
    const poolGlass = createPrimPool(grp, matGlass, "c164_portal_open_doors");
    const poolGlow = createPrimPool(grp, matOled, "c164_portal_foyer_lighting");

    const fz = FRONT_Z_NORTH; // -14.4
    const mbS = poolStone.get(2200);
    const mbC = poolOchre.get(1600);
    const mbI = poolSteel.get(1200);
    const mbG = poolGlass.get(300);
    const mbO = poolGlow.get(1400);

    // Flush precast threshold apron
    mbS.addBox(0.0, WALK_TOP + 0.008, fz + 0.55, 4.80, 0.014, 1.35, colPrecast, { groundY: WALK_TOP });

    // Sculpted basalt jambs & brushed-copper angled portal piers flanking 3.40m clear aperture
    for (const side of [-1, 1]) {
      mbS.addBox(side * 1.84, WALK_TOP + 1.96, fz - 0.05, 0.24, 3.92, 0.62, colCharcoal, { groundY: WALK_TOP });
      mbC.addCylinder(side * 2.18, WALK_TOP, fz + 0.36, 0.26, 0.24, 3.88, 20, colOchre, {
        flutes: 10,
        fluteDepth: 0.075,
        rings: 3,
        groundY: WALK_TOP,
      });
      // Swung-open steel & glass pivot doors parked flush inside vestibule jambs
      mbG.addBox(side * 1.62, WALK_TOP + 1.86, fz - 0.74, 0.05, 3.64, 1.34, colAmber, { groundY: WALK_TOP });
      mbI.addBox(side * 1.62, WALK_TOP + 1.86, fz - 1.42, 0.07, 3.68, 0.07, colSteelDk, { groundY: WALK_TOP });
      mbI.addCylinder(side * 1.54, WALK_TOP + 1.05, fz - 1.18, 0.018, 0.018, 1.30, 8, colOchre, { groundY: WALK_TOP + 0.9 });
    }

    // Cantilevered steel-and-ochre marquee canopy strictly ABOVE Y = 3.98m
    mbI.addBox(0.0, WALK_TOP + 4.02, fz + 0.96, 5.60, 0.30, 2.16, colSteelDk, { groundY: WALK_TOP + 3.85 });
    mbC.addBox(0.0, WALK_TOP + 4.22, fz + 0.96, 5.76, 0.12, 2.28, colOchre, { groundY: WALK_TOP + 4.0 });
    for (let s = -10; s <= 10; s++) {
      mbC.addBox(s * 0.24, WALK_TOP + 3.85, fz + 0.96, 0.10, 0.05, 2.00, colTerra, { groundY: WALK_TOP + 3.78 });
    }
    mbI.addBox(0.0, WALK_TOP + 4.46, fz + 2.00, 3.80, 0.34, 0.08, colSteelDk, { groundY: WALK_TOP + 4.2 });
    mbO.addBox(0.0, WALK_TOP + 4.46, fz + 2.05, 3.54, 0.20, 0.03, colAmber, { groundY: WALK_TOP + 4.2, aoStrength: 0.02 });

    // Hollow walkable vestibule (X in [-4.5, +4.5], Z in [-20.4, -14.4] => 6.0m deep!)
    addParametricPatch(
      poolStone,
      16,
      12,
      (u, v) => [-4.5 + u * 9.0, WALK_TOP + 0.010, fz - v * 6.0],
      (u, v) => ((Math.floor(u * 9) + Math.floor(v * 6)) % 2 === 0 ? colPrecast : colStone),
      { groundY: WALK_TOP, uvScaleU: 4.5, uvScaleV: 3.0, aoStrength: 0.14 }
    );
    mbC.addBox(0.0, WALK_TOP + 4.10, fz - 3.0, 9.0, 0.18, 6.0, colWood, { groundY: WALK_TOP + 3.9 });
    mbS.addBox(-4.42, WALK_TOP + 2.04, fz - 3.0, 0.16, 4.08, 6.0, colPrecast, { groundY: WALK_TOP });
    mbS.addBox(4.42, WALK_TOP + 2.04, fz - 3.0, 0.16, 4.08, 6.0, colPrecast, { groundY: WALK_TOP });
    mbI.addBox(0.0, WALK_TOP + 2.04, fz - 5.92, 9.0, 4.08, 0.16, colCharcoal, { groundY: WALK_TOP });

    // Off-center concierge reception desk (left X=-3.0) & lounge bench (right X=+3.2), leaving central walkway wide open!
    mbS.addCylinder(-3.0, WALK_TOP + 0.01, fz - 3.3, 0.80, 0.80, 1.04, 16, colStone, { flutes: 10, fluteDepth: 0.05, groundY: WALK_TOP });
    mbC.addCylinder(-3.0, WALK_TOP + 1.05, fz - 3.3, 0.88, 0.88, 0.06, 16, colOchre, { groundY: WALK_TOP + 0.9 });
    mbC.addBox(3.2, WALK_TOP + 0.25, fz - 3.1, 0.74, 0.44, 2.50, colOchre, { groundY: WALK_TOP });

    // Twin elevator doors on rear wall Z = -20.20
    for (const ex of [-1.35, 1.35]) {
      mbI.addBox(ex, WALK_TOP + 1.42, fz - 5.80, 1.32, 2.74, 0.10, colSteelDk, { groundY: WALK_TOP });
      mbI.addBox(ex, WALK_TOP + 1.40, fz - 5.74, 1.08, 2.58, 0.04, colCharcoal, { groundY: WALK_TOP });
    }
    mbO.addBox(0.0, WALK_TOP + 3.18, fz - 5.78, 4.40, 0.06, 0.06, colAmber, { groundY: WALK_TOP + 3.0, aoStrength: 0.02 });

    // Twin linear suspended OLED halo chandeliers (above 3.75m headroom)
    for (const cz of [fz - 1.9, fz - 4.3]) {
      mbI.addCylinder(0.0, WALK_TOP + 3.84, cz, 0.022, 0.022, 0.24, 8, colSteelDk, { groundY: WALK_TOP + 3.6 });
      mbO.addRing(0.0, WALK_TOP + 3.80, cz, 0.60, 0.70, 0.05, 22, colAmber, { groundY: WALK_TOP + 3.6, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Root node ONCE with zero duplicate names and no mesh on root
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
      widthM: 3.0,
      heightM: 3.75,
      hollowDepthM: 5.9,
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
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC164();
