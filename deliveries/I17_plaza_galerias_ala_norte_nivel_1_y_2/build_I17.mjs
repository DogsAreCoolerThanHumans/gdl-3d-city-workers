#!/usr/bin/env node
/**
 * Wave-6 Interior Shard Builder: I17
 * Plaza Galerias Ala Norte Nivel 1 y 2 (Av. Vallarta, Zapopan / Guadalajara)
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
const SHARD_ID = "I17";
const BUILDER_NAME = "build_I17.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Vallarta";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = list.find((s) => s.id === id);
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
  const skipCell = opts.skipCell ?? null;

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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.8));
      const dirShade = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.04 : 0.96;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.06));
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
    const vMid = (iv + 0.5) / nv;
    for (let iu = 0; iu < nu; iu++) {
      const uMid = (iu + 0.5) / nu;
      if (skipCell && skipCell(uMid, vMid, iu, iv)) continue;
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

function addArchedRib(mb, cx, baseY, cz, spanX, riseY, ribThick, ribDepth, segs, rgba, opts = {}) {
  const halfSpan = spanX * 0.5;
  const rIn = Math.max(0.1, ribThick * 0.5);
  const hz = ribDepth * 0.5;
  const yaw = opts.yaw ?? 0.0;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    cx + lx * cy + lz * sy,
    baseY + ly,
    cz - lx * sy + lz * cy,
  ];

  for (let k = 0; k < segs; k++) {
    const a0 = (Math.PI * k) / segs;
    const a1 = (Math.PI * (k + 1)) / segs;
    const ix0 = (halfSpan - rIn) * Math.cos(a0);
    const iy0 = (riseY - rIn) * Math.sin(a0);
    const ox0 = (halfSpan + rIn) * Math.cos(a0);
    const oy0 = (riseY + rIn) * Math.sin(a0);

    const ix1 = (halfSpan - rIn) * Math.cos(a1);
    const iy1 = (riseY - rIn) * Math.sin(a1);
    const ox1 = (halfSpan + rIn) * Math.cos(a1);
    const oy1 = (riseY + rIn) * Math.sin(a1);

    const i0F = xform(ix0, iy0, hz);
    const o0F = xform(ox0, oy0, hz);
    const o1F = xform(ox1, oy1, hz);
    const i1F = xform(ix1, iy1, hz);

    const i0B = xform(ix0, iy0, -hz);
    const o0B = xform(ox0, oy0, -hz);
    const o1B = xform(ox1, oy1, -hz);
    const i1B = xform(ix1, iy1, -hz);

    mb.addFlatQuad(i0F, o0F, o1F, i1F, rgba, opts);
    mb.addFlatQuad(o0B, i0B, i1B, o1B, rgba, opts);
    mb.addFlatQuad(i0F, i1F, i1B, i0B, shadeColor(rgba, 0.85), opts);
    mb.addFlatQuad(o0B, o1B, o1F, o0F, shadeColor(rgba, 1.04), opts);
  }
}

function addMiteredFrameBox(mb, cx, y0, cz, sx, sy, sz, wallT, rgba, opts = {}) {
  // Hollow rectangular box frame (4 sides, open top/bottom)
  const hx = sx * 0.5;
  const hz = sz * 0.5;
  mb.addBox(cx, y0 + sy * 0.5, cz + hz - wallT * 0.5, sx, sy, wallT, rgba, opts);
  mb.addBox(cx, y0 + sy * 0.5, cz - hz + wallT * 0.5, sx, sy, wallT, rgba, opts);
  mb.addBox(cx - hx + wallT * 0.5, y0 + sy * 0.5, cz, wallT, sy, sz - wallT * 2, rgba, opts);
  mb.addBox(cx + hx - wallT * 0.5, y0 + sy * 0.5, cz, wallT, sy, sz - wallT * 2, rgba, opts);
}

function addBench(poolWood, poolStone, poolMetal, cx, y0, cz, length, yaw, colWood, colStone, colBronze) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];

  // Carved limestone pedestal base legs
  const legOffsets = [-length * 0.36, 0, length * 0.36];
  for (const lx of legOffsets) {
    const p = xform(lx, 0.21, 0);
    poolStone.get(40).addBox(p[0], p[1], p[2], 0.24, 0.42, 0.62, colStone, { yaw, groundY: y0 });
  }
  // Curved/slatted parota seat planks
  const slatCount = 6;
  for (let i = 0; i < slatCount; i++) {
    const lz = -0.275 + (i / (slatCount - 1)) * 0.55;
    const dip = 0.015 * Math.cos(((i / (slatCount - 1)) - 0.5) * Math.PI);
    const p = xform(0, 0.455 - dip, lz);
    poolWood.get(40).addBox(p[0], p[1], p[2], length, 0.055, 0.08, shadeColor(colWood, 0.92 + (i % 2) * 0.08), { yaw, groundY: y0 });
  }
  // Bronze armrests & end rails
  for (const ex of [-length * 0.46, length * 0.46]) {
    const p = xform(ex, 0.58, 0);
    poolMetal.get(40).addBox(p[0], p[1], p[2], 0.045, 0.26, 0.58, colBronze, { yaw, groundY: y0 });
  }
  const railP = xform(0, 0.39, 0);
  poolMetal.get(40).addBox(railP[0], railP[1], railP[2], length - 0.08, 0.04, 0.38, colBronze, { yaw, groundY: y0 });
}

function addCafeSet(poolWood, poolMetal, poolStone, cx, y0, cz, colWood, colBronze, colCream) {
  // Pedestal cafe table
  const mbM = poolMetal.get(180);
  const mbW = poolWood.get(120);
  const mbS = poolStone.get(80);
  mbM.addCylinder(cx, y0, cz, 0.28, 0.24, 0.04, 12, colBronze, { groundY: y0 });
  mbM.addCylinder(cx, y0 + 0.04, cz, 0.045, 0.04, 0.70, 10, colBronze, { groundY: y0 });
  mbS.addCylinder(cx, y0 + 0.74, cz, 0.44, 0.44, 0.035, 16, colCream, { groundY: y0 });
  mbM.addRing(cx, y0 + 0.735, cz, 0.435, 0.455, 0.042, 16, colBronze, { groundY: y0 });

  // 2 opposing chairs
  for (const sgn of [-1, 1]) {
    const chX = cx + sgn * 0.68;
    const chZ = cz;
    mbW.addBox(chX, y0 + 0.45, chZ, 0.40, 0.045, 0.40, colWood, { groundY: y0 });
    mbW.addBox(chX + sgn * 0.19, y0 + 0.68, chZ, 0.04, 0.42, 0.38, colWood, { groundY: y0 });
    for (const lx of [-0.16, 0.16]) {
      for (const lz of [-0.16, 0.16]) {
        mbM.addBox(chX + lx, y0 + 0.225, chZ + lz, 0.028, 0.45, 0.028, colBronze, { groundY: y0 });
      }
    }
  }
}

function addVitrineDisplay(poolBase, poolGlass, poolLight, poolMetal, cx, y0, cz, yaw, colBase, colBronze, colGlass, colAmber) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];

  poolBase.get(40).addBox(cx, y0 + 0.46, cz, 1.55, 0.92, 0.85, colBase, { yaw, groundY: y0 });
  poolMetal.get(40).addBox(cx, y0 + 0.06, cz, 1.60, 0.12, 0.90, colBronze, { yaw, groundY: y0 });
  poolMetal.get(40).addBox(cx, y0 + 0.94, cz, 1.60, 0.06, 0.90, colBronze, { yaw, groundY: y0 });
  // Glass hood sides
  const gMb = poolGlass.get(160);
  gMb.addBox(cx, y0 + 1.48, cz, 1.48, 1.02, 0.78, colGlass, { yaw, groundY: y0 });
  // Corner mullions
  for (const lx of [-0.75, 0.75]) {
    for (const lz of [-0.40, 0.40]) {
      const p = xform(lx, 1.48, lz);
      poolMetal.get(40).addBox(p[0], p[1], p[2], 0.04, 1.04, 0.04, colBronze, { yaw, groundY: y0 });
    }
  }
  // Top bronze canopy frame + warm amber light strip
  poolMetal.get(40).addBox(cx, y0 + 2.02, cz, 1.58, 0.08, 0.88, colBronze, { yaw, groundY: y0 });
  poolLight.get(40).addBox(cx, y0 + 1.96, cz, 1.32, 0.03, 0.54, colAmber, { yaw, groundY: y0 });
  // Interior display plinths
  for (const lx of [-0.36, 0.36]) {
    const p = xform(lx, 1.16, 0);
    poolBase.get(40).addBox(p[0], p[1], p[2], 0.36, 0.38, 0.36, shadeColor(colBase, 1.06), { yaw, groundY: y0 });
  }
}

function addWayfindingTotem(poolMetal, poolAmber, cx, y0, cz, yaw, colDark, colBronze, colAmber) {
  poolMetal.get(120).addBox(cx, y0 + 0.05, cz, 0.92, 0.10, 0.46, colBronze, { yaw, groundY: y0 });
  poolMetal.get(120).addBox(cx, y0 + 1.12, cz, 0.76, 2.08, 0.18, colDark, { yaw, groundY: y0 });
  poolMetal.get(120).addBox(cx, y0 + 2.18, cz, 0.82, 0.07, 0.22, colBronze, { yaw, groundY: y0 });
  // Dual-sided warm amber OLED panels
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  for (const sgn of [-1, 1]) {
    const px = cx + (sgn * 0.098) * sy;
    const pz = cz + (sgn * 0.098) * cy;
    poolAmber.get(40).addBox(px, y0 + 1.24, pz, 0.58, 1.38, 0.02, colAmber, { yaw, groundY: y0 });
  }
}

function buildI17() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I17_Plaza_Galerias_Ala_Norte_Nivel_1_y_2");

  // Warm Zero-Blue PBR Materials inspired by Plaza Galerias palette
  const matMarble = scene.addMaterial("Travertino_Y_Marmol_Galerias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.36,
  });
  const matLimestone = scene.addMaterial("Cantera_Y_Caliza_Galerias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matParota = scene.addMaterial("Parota_Y_Nogal_Interior", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.54,
    doubleSided: true,
  });
  const matBronze = scene.addMaterial("Bronce_Y_Acero_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
    doubleSided: true,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Tragaluz", {
    baseColorFactor: [0.58, 0.48, 0.35, 0.52],
    metallicFactor: 0.12,
    roughnessFactor: 0.10,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Atrio_Galerias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matAmberCove = scene.addMaterial("OLED_Ambar_Indirecto_Galerias", {
    baseColorFactor: [1.0, 0.82, 0.48, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.56, 0.16],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (strictly zero-blue!)
  const colCream = hexToLinear("#EDE6DA");
  const colSand = hexToLinear("#C7B8A1");
  const colWood = hexToLinear("#8C6D4F");
  const colWoodDark = hexToLinear("#6B4E34");
  const colCharcoal = hexToLinear("#383430");
  const colAmber = hexToLinear("#D8914E");
  const colAmberBright = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colGreen = hexToLinear("#2D6A4F");
  const colLeafLight = hexToLinear("#447D54");
  const colBronze = hexToLinear("#7D5B3A");
  const colConcrete = hexToLinear("#BDB3A4");
  const colTactile = hexToLinear("#E0A53C");

  // Layout bounds: X in [-22, +22] (44m), Z in [-19, +19] (38m), Y in [0, 14.0]
  // Building envelope: X in [-22, +22], Z in [-19, +16.5]
  // +Z Av. Vallarta entrance apron & marquee: Z in [+16.5, +19.0]
  // Level 1 walkable floor top: Y = 0.00..0.06m (resting on Y = 0.0000)
  // Level 2 Mezzanine floor top: Y = 5.40m (slab thickness 0.42m: Y = 4.98..5.40m)
  // Central atrium void: X in [-6.8, +6.8], Z in [-10.5, +7.5]
  // Roof parapet/deck: Y = 10.60..11.20m
  // Skylight vault: X in [-7.6, +7.6], Z in [-11.5, +8.5], rising from Y = 10.80 to Y = 13.85m
  const HALF_W = 22.0;
  const WALL_Z_SOUTH = 16.5;
  const WALL_Z_NORTH = -19.0;
  const WALL_T = 0.52;
  const L2_Y = 5.4;
  const L2_SLAB_T = 0.42;
  const ROOF_Y = 10.8;
  const VOID_X = 6.8;
  const VOID_Z_N = -10.5;
  const VOID_Z_S = 7.5;

  const nodeMap = new Map();

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const poolMarble = createPrimPool(grp, matMarble, "floor_travertine");
    const poolLimestone = createPrimPool(grp, matLimestone, "floor_apron_curbs");
    const poolBronze = createPrimPool(grp, matBronze, "floor_inlays_grates");

    // Solid structural sub-base resting cleanly at Y = 0.0000
    poolLimestone.get(64).addBox(0, 0.015, -1.25, 44.0, 0.03, 35.5, colSand, { groundY: 0.0 });
    // Flush central walkway apron connecting to Av. Vallarta sidewalk at Y=0.0000
    poolMarble.get(64).addBox(0, 0.015, 17.75, 10.4, 0.03, 2.5, colCream, { groundY: 0.0 });

    // Detailed patterned travertine interior tile grid (X in [-21.5, +21.5], Z in [-18.5, +16.2])
    addParametricPatch(
      poolMarble,
      56,
      44,
      (u, v) => {
        const x = -21.5 + u * 43.0;
        const z = -18.5 + v * 34.7;
        return [x, 0.038, z];
      },
      (u, v, p) => {
        const ax = Math.abs(p[0]);
        const az = Math.abs(p[2] + 1.0);
        // Central promenade border runners
        if ((ax > 5.85 && ax < 6.25) || (Math.abs(p[2] - 1.0) < 0.2 && ax >= 6.0)) {
          return shadeColor(colCharcoal, 1.08);
        }
        // Central atrium diamond medallion at (0, 0, -1.5)
        const dMan = ax + Math.abs(p[2] + 1.5);
        if (dMan < 3.6 && dMan > 3.1) return colAmber;
        if (dMan < 1.8) return colSand;
        // Checkerboard marble veining
        const tx = Math.floor((p[0] + 22.0) / 1.5);
        const tz = Math.floor((p[2] + 19.0) / 1.5);
        const odd = (tx + tz) & 1;
        if (ax < 5.85 || az < 3.8) {
          return odd ? shadeColor(colCream, 0.96) : colCream;
        }
        return odd ? shadeColor(colSand, 0.95) : shadeColor(colCream, 0.93);
      },
      { groundY: 0.0, aoStrength: 0.14, uvScaleU: 10, uvScaleV: 8 }
    );

    // Subtle brass inlay divider strips along the main promenade
    for (const sx of [-6.05, 6.05]) {
      poolBronze.get(40).addBox(sx, 0.041, -1.15, 0.14, 0.012, 34.2, colBronze, { groundY: 0.0 });
    }
    // Central octagonal inlay ring at (0, 0, -1.5)
    poolBronze.get(200).addRing(0, 0.036, -1.5, 2.25, 2.40, 0.014, 32, colBronze, { groundY: 0.0 });

    // Raised 0.16m exterior banquetas flanking the central +Z Av. Vallarta entrance apron
    for (const sgn of [-1, 1]) {
      const bw = 16.8;
      const bcx = sgn * (5.2 + bw * 0.5);
      // Sidewalk slab from Y=0.000 to Y=0.160
      poolLimestone.get(80).addBox(bcx, 0.08, 17.75, bw, 0.16, 2.5, colConcrete, { groundY: 0.0 });
      // Beveled front curb lip facing +Z Av. Vallarta
      poolLimestone.get(80).addBox(bcx, 0.085, 18.92, bw, 0.17, 0.16, colSand, { groundY: 0.0 });
      // Subtle expansion-joint scoring on sidewalk
      for (let j = -6; j <= 6; j += 2) {
        poolBronze.get(40).addBox(bcx + j, 0.162, 17.75, 0.04, 0.008, 2.4, colCharcoal, { groundY: 0.0 });
      }
      // Yellow tactile wheelchair warning paver strip near curb ramp transition
      const rampX = sgn * 5.65;
      poolMarble.get(80).addBox(rampX, 0.163, 18.42, 0.85, 0.014, 0.62, colTactile, { groundY: 0.0 });
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          poolMarble.get(40).addBox(rampX + dx * 0.10, 0.173, 18.42 + dz * 0.10, 0.045, 0.012, 0.045, colAmber, { groundY: 0.0 });
        }
      }
      // Tapered concrete curb ramp wedge into central entrance lane
      const rEdge = sgn * 5.2;
      const rTop = sgn * 5.95;
      const mbR = poolLimestone.get(30);
      const p0 = [rEdge, 0.03, 16.5];
      const p1 = [rEdge, 0.03, 18.95];
      const p2 = [rTop, 0.16, 18.95];
      const p3 = [rTop, 0.16, 16.5];
      if (sgn < 0) {
        mbR.addFlatQuad(p0, p1, p2, p3, colSand, { groundY: 0.0 });
      } else {
        mbR.addFlatQuad(p3, p2, p1, p0, colSand, { groundY: 0.0 });
      }
    }

    // Recessed bronze linear drainage grate across the Av. Vallarta threshold
    for (let i = -24; i <= 24; i++) {
      poolBronze.get(20).addBox(i * 0.20, 0.034, 18.80, 0.08, 0.012, 0.26, colCharcoal, { groundY: 0.0 });
    }

    // Exterior raised perimeter base plinth along ±X and -Z edges
    poolLimestone.get(40).addBox(0, 0.12, WALL_Z_NORTH + 0.05, 44.0, 0.24, 0.65, colConcrete, { groundY: 0.0 });
    for (const sgn of [-1, 1]) {
      poolLimestone.get(40).addBox(sgn * (HALF_W - 0.05), 0.12, -1.25, 0.65, 0.24, 35.5, colConcrete, { groundY: 0.0 });
    }

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main (TRUE OPEN walkable portal on +Z facing Av. Vallarta)
  //    Center: (0, 0, 16.5), width: 6.4m (X in [-3.2, +3.2]),
  //    height: 4.8m (Y in [0.0, 4.8]), hollow vestibule depth: 7.5m (Z: 16.5 -> 9.0)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matLimestone, "ent_stone");
    const poolBronze = createPrimPool(grp, matBronze, "ent_bronze");
    const poolWood = createPrimPool(grp, matParota, "ent_wood");
    const poolGlass = createPrimPool(grp, matGlass, "ent_glass");
    const poolLight = createPrimPool(grp, matAmberCove, "ent_amber");

    // Sculpted flanking portal jamb piers (X = ±3.45, leaving X in [-3.15, +3.15] = 6.30m clear!)
    for (const sgn of [-1, 1]) {
      const jx = sgn * 3.55;
      poolStone.get(60).addBox(jx, 2.75, WALL_Z_SOUTH + 0.18, 0.80, 5.50, 1.05, colSand, { groundY: 0.0 });
      poolStone.get(60).addBox(jx, 0.35, WALL_Z_SOUTH + 0.28, 0.94, 0.70, 1.18, colCharcoal, { groundY: 0.0 });
      poolBronze.get(40).addBox(sgn * 3.16, 2.40, WALL_Z_SOUTH + 0.18, 0.08, 4.80, 0.92, colBronze, { groundY: 0.0 });
      // Interior vestibule wing walls extending deep inside (Z: 16.5 -> 11.2)
      poolWood.get(60).addBox(sgn * 3.55, 2.40, 13.85, 0.28, 4.80, 5.30, colWood, { groundY: 0.0 });
      // Vertical decorative wood louver fins along vestibule walls
      for (let z = 11.6; z <= 16.0; z += 0.55) {
        poolWood.get(20).addBox(sgn * 3.36, 2.40, z, 0.10, 4.40, 0.08, colWoodDark, { groundY: 0.0 });
      }
      // Subtle vestibule safety bollards on exterior apron
      for (const bz of [17.8, 18.6]) {
        const bx = sgn * 4.45;
        poolBronze.get(60).addCylinder(bx, 0.16, bz, 0.09, 0.08, 0.86, 12, colCharcoal, { groundY: 0.16 });
        poolLight.get(30).addCylinder(bx, 0.92, bz, 0.082, 0.082, 0.08, 12, colAmberBright, { groundY: 0.16 });
        poolBronze.get(30).addCylinder(bx, 1.00, bz, 0.085, 0.06, 0.04, 12, colBronze, { groundY: 0.16 });
      }
    }

    // Upper portal transom / lintel (STRICTLY above Y = 4.80m!)
    poolStone.get(80).addBox(0, 5.30, WALL_Z_SOUTH + 0.18, 8.20, 1.00, 1.05, colSand, { groundY: 0.0 });
    poolBronze.get(40).addBox(0, 4.82, WALL_Z_SOUTH + 0.22, 6.40, 0.12, 0.96, colBronze, { groundY: 0.0 });

    // Sculpted cantilevered entrance marquee canopy extending out toward Av. Vallarta (Z: 16.5 -> 18.95)
    poolBronze.get(80).addBox(0, 5.18, 17.75, 9.60, 0.26, 2.45, colCharcoal, { groundY: 0.0 });
    poolWood.get(80).addBox(0, 5.02, 17.70, 9.10, 0.08, 2.15, colWood, { groundY: 0.0 });
    // Amber fascia trim strip wrapping marquee edge
    poolLight.get(40).addBox(0, 5.18, 18.98, 9.20, 0.08, 0.04, colAmberBright, { groundY: 0.0 });
    // Recessed marquee downlight pucks
    for (let i = -3; i <= 3; i++) {
      poolLight.get(30).addCylinder(i * 1.15, 4.96, 17.70, 0.10, 0.10, 0.04, 10, colAmberBright, { groundY: 0.0 });
    }
    // Skylit marquee glass strips & bronze fins
    poolGlass.get(60).addBox(0, 5.34, 17.70, 8.60, 0.05, 1.85, colAmber, { groundY: 0.0 });
    for (let i = -4; i <= 4; i++) {
      poolBronze.get(30).addBox(i * 1.0, 5.36, 17.70, 0.07, 0.10, 2.00, colBronze, { groundY: 0.0 });
    }

    // Abstract sculpted bronze marquee emblem bar above canopy ("GALERIAS NORTE")
    poolBronze.get(60).addBox(0, 5.95, WALL_Z_SOUTH + 0.72, 6.20, 0.72, 0.16, colCharcoal, { groundY: 0.0 });
    for (let i = -8; i <= 8; i++) {
      const h = (i % 3 === 0) ? 0.42 : 0.34;
      poolLight.get(20).addBox(i * 0.30, 5.95, WALL_Z_SOUTH + 0.82, 0.16, h, 0.04, colAmberBright, { groundY: 0.0 });
    }

    // Vestibule overhead ceiling soffit ribs (Z: 16.5 -> 11.2 at Y = 4.82..5.05)
    for (let z = 11.6; z <= 16.0; z += 0.88) {
      poolWood.get(30).addBox(0, 4.86, z, 6.80, 0.14, 0.16, colWood, { groundY: 0.0 });
      poolLight.get(20).addBox(0, 4.80, z + 0.44, 5.40, 0.03, 0.05, colAmber, { groundY: 0.0 });
    }

    // Subtle open glass wind-break pivot panels folded back flush along sides (never blocking X in [-3.1, +3.1])
    for (const sgn of [-1, 1]) {
      poolGlass.get(30).addBox(sgn * 3.06, 1.80, 15.65, 0.04, 3.55, 1.45, colAmber, { groundY: 0.0 });
      poolBronze.get(20).addBox(sgn * 3.06, 1.80, 14.92, 0.06, 3.60, 0.06, colBronze, { groundY: 0.0 });
    }

    // Recessed welcome runner strip flush on interior vestibule floor
    poolBronze.get(30).addBox(0, 0.042, 15.0, 5.20, 0.008, 2.20, colCharcoal, { groundY: 0.0 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Perimeter_Walls_With_Open_Portals
  //    All 4 perimeter walls split cleanly around wide hollow walkable portals
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const poolStone = createPrimPool(grp, matLimestone, "wall_stone");
    const poolWood = createPrimPool(grp, matParota, "wall_wood");
    const poolBronze = createPrimPool(grp, matBronze, "wall_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "wall_glass");

    // +Z South Facade (Z = 16.5): split cleanly around X in [-3.2, +3.2] (entrance_main)
    for (const sgn of [-1, 1]) {
      const xOuter = sgn * HALF_W;
      const xInner = sgn * 3.95;
      const cx = (xOuter + xInner) * 0.5;
      const w = Math.abs(xOuter - xInner); // 18.05m
      // Solid upper parapet & spandrel walls
      poolStone.get(60).addBox(cx, ROOF_Y - 0.85, WALL_Z_SOUTH, w, 1.70, WALL_T, colCream, { groundY: 0.0 });
      poolStone.get(60).addBox(cx, L2_Y - 0.25, WALL_Z_SOUTH, w, 1.35, WALL_T, colSand, { groundY: 0.0 });
      poolStone.get(60).addBox(cx, 0.52, WALL_Z_SOUTH, w, 1.04, WALL_T, colSand, { groundY: 0.0 });

      // Storefront bays on L1 and L2 (3 bays per side)
      for (let b = 0; b < 3; b++) {
        const bx = sgn * (6.8 + b * 5.2);
        const bw = 4.2;
        // Recessed storefront window glass (L1)
        poolGlass.get(40).addBox(bx, 2.85, WALL_Z_SOUTH - 0.14, bw, 3.60, 0.08, colAmber, { groundY: 0.0 });
        // Storefront window glass (L2)
        poolGlass.get(40).addBox(bx, 7.80, WALL_Z_SOUTH - 0.14, bw, 3.30, 0.08, colAmber, { groundY: 0.0 });
        // Mullions
        for (const mOff of [-bw * 0.5, 0, bw * 0.5]) {
          poolBronze.get(20).addBox(bx + mOff, 2.85, WALL_Z_SOUTH + 0.06, 0.10, 3.70, 0.28, colBronze, { groundY: 0.0 });
          poolBronze.get(20).addBox(bx + mOff, 7.80, WALL_Z_SOUTH + 0.06, 0.10, 3.40, 0.28, colBronze, { groundY: 0.0 });
        }
        // Horizontal architectural wood brise-soleil louvers over L2 facade
        for (let ly = 0; ly < 3; ly++) {
          poolWood.get(20).addBox(bx, 9.65 + ly * 0.26, WALL_Z_SOUTH + 0.26, bw + 0.4, 0.08, 0.32, colWood, { groundY: 0.0 });
        }
        // Piers between bays
        poolStone.get(40).addBox(bx + sgn * 2.6, ROOF_Y * 0.5, WALL_Z_SOUTH, 1.0, ROOF_Y, WALL_T + 0.12, colCream, { groundY: 0.0 });
      }
    }
    // Upper +Z wall directly above entrance_main lintel (Y: 5.8..10.8, X in [-3.95, +3.95])
    poolStone.get(40).addBox(0, 8.30, WALL_Z_SOUTH, 7.90, 5.00, WALL_T, colCream, { groundY: 0.0 });
    poolGlass.get(40).addBox(0, 8.30, WALL_Z_SOUTH + 0.05, 5.60, 3.20, 0.08, colAmber, { groundY: 0.0 });
    for (let mx = -2; mx <= 2; mx++) {
      poolBronze.get(20).addBox(mx * 1.4, 8.30, WALL_Z_SOUTH + 0.14, 0.09, 3.30, 0.22, colBronze, { groundY: 0.0 });
    }

    // -Z North Rear Wall (Z = -19.0): open walkable portal X in [-2.6, +2.6] x Y in [0, 4.4]
    for (const sgn of [-1, 1]) {
      const xOuter = sgn * HALF_W;
      const xInner = sgn * 2.65;
      const cx = (xOuter + xInner) * 0.5;
      const w = Math.abs(xOuter - xInner);
      poolStone.get(60).addBox(cx, ROOF_Y * 0.5, WALL_Z_NORTH, w, ROOF_Y, WALL_T, colCream, { groundY: 0.0 });
      // Interior wood acoustic accent wall panels flanking north portal
      poolWood.get(60).addBox(sgn * 11.5, 2.50, WALL_Z_NORTH + 0.30, 14.0, 4.20, 0.14, colWood, { groundY: 0.0 });
      poolWood.get(60).addBox(sgn * 11.5, 7.80, WALL_Z_NORTH + 0.30, 14.0, 3.80, 0.14, colWoodDark, { groundY: 0.0 });
      // Decorative vertical slats
      for (let sx = 5.5; sx <= 18.0; sx += 1.25) {
        poolBronze.get(20).addBox(sgn * sx, 2.50, WALL_Z_NORTH + 0.40, 0.08, 4.10, 0.10, colBronze, { groundY: 0.0 });
        poolBronze.get(20).addBox(sgn * sx, 7.80, WALL_Z_NORTH + 0.40, 0.08, 3.70, 0.10, colBronze, { groundY: 0.0 });
      }
    }
    // North portal lintel & transom above Y = 4.40m
    poolStone.get(40).addBox(0, 7.60, WALL_Z_NORTH, 5.30, 6.40, WALL_T, colCream, { groundY: 0.0 });
    poolBronze.get(30).addBox(0, 4.44, WALL_Z_NORTH + 0.05, 5.40, 0.14, 0.68, colBronze, { groundY: 0.0 });
    for (const sgn of [-1, 1]) {
      poolBronze.get(30).addBox(sgn * 2.66, 2.20, WALL_Z_NORTH + 0.05, 0.14, 4.40, 0.68, colBronze, { groundY: 0.0 });
    }

    // ±X East & West Side Walls (X = ±22.0): each has open portal Z in [-3.4, +1.4] (4.8m wide x 4.2m high)
    for (const sgn of [-1, 1]) {
      const wx = sgn * HALF_W;
      // North segment: Z in [-19.0, -3.4] (len 15.6)
      poolStone.get(60).addBox(wx, ROOF_Y * 0.5, -11.2, WALL_T, ROOF_Y, 15.6, colCream, { groundY: 0.0 });
      // South segment: Z in [+1.4, +16.5] (len 15.1)
      poolStone.get(60).addBox(wx, ROOF_Y * 0.5, 8.95, WALL_T, ROOF_Y, 15.1, colCream, { groundY: 0.0 });
      // Lintel above side portal (Z in [-3.4, +1.4], Y: 4.2..10.8)
      poolStone.get(40).addBox(wx, 7.50, -1.0, WALL_T, 6.60, 4.80, colCream, { groundY: 0.0 });
      // Sculpted bronze portal surround
      poolBronze.get(30).addBox(wx, 4.24, -1.0, 0.68, 0.14, 4.90, colBronze, { groundY: 0.0 });
      for (const pz of [-3.42, 1.42]) {
        poolBronze.get(30).addBox(wx, 2.10, pz, 0.68, 4.20, 0.14, colBronze, { groundY: 0.0 });
      }
      // Interior boutique storefront display alcoves along ±X walls (L1 and L2)
      for (const cz of [-14.0, -8.5, 5.5, 11.2]) {
        for (const ly of [0.0, L2_Y]) {
          poolWood.get(30).addBox(wx - sgn * 0.30, ly + 2.1, cz, 0.14, 4.0, 4.2, colWoodDark, { groundY: ly });
          poolGlass.get(30).addBox(wx - sgn * 0.42, ly + 1.9, cz, 0.06, 3.4, 3.6, colAmber, { groundY: ly });
          poolBronze.get(30).addBox(wx - sgn * 0.42, ly + 3.65, cz, 0.18, 0.12, 3.9, colBronze, { groundY: ly });
          poolBronze.get(20).addBox(wx - sgn * 0.42, ly + 1.9, cz - 1.85, 0.16, 3.5, 0.10, colBronze, { groundY: ly });
          poolBronze.get(20).addBox(wx - sgn * 0.42, ly + 1.9, cz + 1.85, 0.16, 3.5, 0.10, colBronze, { groundY: ly });
        }
      }
    }

    // Continuous stepped roofline parapet cornice wrapping the building envelope
    poolStone.get(240).addCorniceProfile(0, ROOF_Y - 0.10, -1.25, 44.0, 0.48, null, colSand, {
      wrapRect: [44.2, 35.7],
      height: 0.72,
      groundY: ROOF_Y,
    });
    // Parapet cap wall around roof edge
    addMiteredFrameBox(poolStone.get(80), 0, ROOF_Y + 0.35, -1.25, 44.2, 0.65, 35.7, 0.48, colCream, { groundY: ROOF_Y });

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Structural_Columns_And_Arches
  //    Fluted neoclassical-contemporary colonnade + semicircular arches & keystones
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const poolStone = createPrimPool(grp, matLimestone, "col_stone");
    const poolWood = createPrimPool(grp, matParota, "col_wood");
    const poolBronze = createPrimPool(grp, matBronze, "col_bronze");

    const colZs = [-10.5, -4.5, 1.5, 7.5];
    const atriumXs = [-7.35, 7.35];
    const outerXs = [-15.2, 15.2];

    // Primary Atrium Fluted Columns (double-height from Y=0.0 to Y=10.8m)
    for (const cx of atriumXs) {
      for (const cz of colZs) {
        // Stepped square plinth
        poolStone.get(40).addBox(cx, 0.28, cz, 1.18, 0.56, 1.18, colSand, { groundY: 0.0 });
        poolBronze.get(40).addBox(cx, 0.58, cz, 1.06, 0.08, 1.06, colBronze, { groundY: 0.0 });
        // Level 1 fluted column shaft (Y: 0.62 -> 4.98)
        poolStone.get(400).addCylinder(cx, 0.62, cz, 0.44, 0.40, 4.36, 16, colCream, { flutes: 16, fluteDepth: 0.072, rings: 2, groundY: 0.0 });
        // L2 impost collar ring
        poolBronze.get(80).addCylinder(cx, 4.98, cz, 0.48, 0.48, 0.14, 20, colBronze, { groundY: 0.0 });
        poolStone.get(40).addBox(cx, 5.26, cz, 1.08, 0.42, 1.08, colSand, { groundY: 0.0 });
        // Level 2 fluted column shaft (Y: 5.47 -> 10.20)
        poolStone.get(400).addCylinder(cx, 5.47, cz, 0.39, 0.35, 4.73, 16, colCream, { flutes: 16, fluteDepth: 0.072, rings: 2, groundY: L2_Y });
        // Upper capital
        poolBronze.get(80).addCylinder(cx, 10.20, cz, 0.42, 0.46, 0.14, 20, colBronze, { groundY: L2_Y });
        poolStone.get(40).addBox(cx, 10.52, cz, 1.04, 0.48, 1.04, colSand, { groundY: L2_Y });
      }
    }

    // Secondary Gallery Columns (X = ±15.2)
    for (const cx of outerXs) {
      for (const cz of [-10.5, -4.5, 1.5, 7.5, 13.0]) {
        poolStone.get(40).addBox(cx, 0.22, cz, 0.92, 0.44, 0.92, colSand, { groundY: 0.0 });
        poolWood.get(180).addCylinder(cx, 0.44, cz, 0.32, 0.30, 4.54, 14, colWood, { groundY: 0.0 });
        poolBronze.get(40).addBox(cx, 4.96, cz, 0.78, 0.12, 0.78, colBronze, { groundY: 0.0 });
        // Upper half
        if (cz <= 7.5) {
          poolWood.get(180).addCylinder(cx, L2_Y, cz, 0.29, 0.27, 4.95, 14, colWoodDark, { groundY: L2_Y });
          poolStone.get(40).addBox(cx, 10.48, cz, 0.76, 0.34, 0.76, colSand, { groundY: L2_Y });
        }
      }
    }

    // Continuous Arcade Rows spanning between atrium columns along ±X sides (rotated along Z)
    for (const sgn of [-1, 1]) {
      const ax = sgn * 7.35;
      // Level 1 grand arcade (3 bays, bayWidth 6.0m, Z centered at -1.5)
      poolStone.get(2200).addArcadeRow(ax, 0.0, -1.5, 3, 6.0, 5.15, 0.68, 0.64, colCream, {
        yaw: Math.PI * 0.5,
        segs: 12,
        keystone: true,
        plinthHeight: 0.35,
        corniceHeight: 0.42,
        groundY: 0.0,
      });
      // Level 2 grand arcade (3 bays, bayWidth 6.0m, Z centered at -1.5)
      poolStone.get(2200).addArcadeRow(ax, L2_Y, -1.5, 3, 6.0, 5.30, 0.60, 0.58, colSand, {
        yaw: Math.PI * 0.5,
        segs: 12,
        keystone: true,
        plinthHeight: 0.25,
        corniceHeight: 0.48,
        groundY: L2_Y,
      });
    }

    // Monumental transverse atrium arches spanning across X = [-7.35, +7.35] at N (-10.5) and S (+7.5)
    for (const az of [-10.5, 7.5]) {
      // Sculpted L1 portal arch framing the atrium ends (wide clear height!)
      poolStone.get(900).addArch(0, 0.0, az, 14.7, 5.15, 0.72, 0.56, 20, colCream, {
        spandrel: false,
        keystone: true,
        groundY: 0.0,
      });
      // Sculpted L2 transverse arch beneath skylight vault
      poolStone.get(900).addArch(0, L2_Y, az, 14.7, 5.35, 0.66, 0.54, 20, colSand, {
        spandrel: false,
        keystone: true,
        groundY: L2_Y,
      });
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Mezzanine_And_Stair_Core
  //    Level 2 walkable slab at Y=5.40m around open atrium void, bronze/glass
  //    guardrails, and grand bifurcated feature staircase on North side
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const poolMarble = createPrimPool(grp, matMarble, "mezz_floor");
    const poolStone = createPrimPool(grp, matLimestone, "mezz_slab");
    const poolWood = createPrimPool(grp, matParota, "mezz_wood");
    const poolBronze = createPrimPool(grp, matBronze, "mezz_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "mezz_glass");

    const slabY = L2_Y - L2_SLAB_T * 0.5;
    // West & East mezzanine galleries (X: -21.7..-6.8 and +6.8..+21.7, Z: -18.7..+16.2)
    for (const sgn of [-1, 1]) {
      const gx = sgn * 14.25;
      const gw = 14.90;
      poolStone.get(60).addBox(gx, slabY, -1.25, gw, L2_SLAB_T, 34.9, colSand, { groundY: L2_Y });
      poolMarble.get(60).addBox(gx, L2_Y + 0.015, -1.25, gw - 0.1, 0.03, 34.7, colCream, { groundY: L2_Y });
      // Fascia lip molding facing atrium
      poolWood.get(40).addBox(sgn * VOID_X, L2_Y - 0.16, -1.5, 0.18, 0.54, 18.2, colWood, { groundY: L2_Y });
    }
    // North mezzanine bridge (Z: -18.7..-10.5, X: -6.8..+6.8)
    poolStone.get(60).addBox(0, slabY, -14.6, VOID_X * 2, L2_SLAB_T, 8.2, colSand, { groundY: L2_Y });
    poolMarble.get(60).addBox(0, L2_Y + 0.015, -14.6, VOID_X * 2 - 0.1, 0.03, 8.1, colCream, { groundY: L2_Y });
    poolWood.get(40).addBox(0, L2_Y - 0.16, VOID_Z_N, VOID_X * 2, 0.54, 0.18, colWood, { groundY: L2_Y });

    // South mezzanine bridge above entrance vestibule (Z: +7.5..+16.2, X: -6.8..+6.8)
    poolStone.get(60).addBox(0, slabY, 11.85, VOID_X * 2, L2_SLAB_T, 8.7, colSand, { groundY: L2_Y });
    poolMarble.get(60).addBox(0, L2_Y + 0.015, 11.85, VOID_X * 2 - 0.1, 0.03, 8.6, colCream, { groundY: L2_Y });
    poolWood.get(40).addBox(0, L2_Y - 0.16, VOID_Z_S, VOID_X * 2, 0.54, 0.18, colWood, { groundY: L2_Y });

    // Guardrails around the open atrium void (leaving 2.6m stair landing gap at North center X in [-1.5, +1.5])
    const railH = 1.08;
    const addRailSegment = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 0.2) return;
      const cx = (x0 + x1) * 0.5;
      const cz = (z0 + z1) * 0.5;
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      // Tempered amber glass infill panel
      poolGlass.get(40).addBox(cx, L2_Y + 0.54, cz, 0.04, 0.92, len - 0.08, colAmber, { yaw, groundY: L2_Y });
      // Top bronze handrail tube & bottom shoe
      poolBronze.get(30).addBox(cx, L2_Y + railH, cz, 0.075, 0.06, len + 0.04, colBronze, { yaw, groundY: L2_Y });
      poolBronze.get(30).addBox(cx, L2_Y + 0.08, cz, 0.07, 0.10, len + 0.04, colCharcoal, { yaw, groundY: L2_Y });
      // Vertical stanchion posts every ~1.8m
      const posts = Math.max(2, Math.round(len / 1.8) + 1);
      for (let i = 0; i < posts; i++) {
        const t = i / (posts - 1);
        const px = x0 + (x1 - x0) * t;
        const pz = z0 + (z1 - z0) * t;
        poolBronze.get(30).addBox(px, L2_Y + railH * 0.5, pz, 0.06, railH, 0.06, colBronze, { groundY: L2_Y });
      }
    };
    addRailSegment(-VOID_X, VOID_Z_N, -VOID_X, VOID_Z_S);
    addRailSegment(VOID_X, VOID_Z_N, VOID_X, VOID_Z_S);
    addRailSegment(-VOID_X, VOID_Z_S, VOID_X, VOID_Z_S);
    addRailSegment(-VOID_X, VOID_Z_N, -2.0, VOID_Z_N);
    addRailSegment(2.0, VOID_Z_N, VOID_X, VOID_Z_N);

    // Grand Bifurcated Feature Staircase on North-West/East Atrium flank
    // Central lower flight rises from (0, 0.0, -4.5) going North to mid-landing at (0, 2.70, -8.5)
    // Wait: keep X=0 clear to the -Z portal! Instead place twin sculptural stairs hugging the E/W sides
    // along Z from +4.5 -> -5.5 at X = ±10.2! Wait — let's check clearance:
    //   X = ±10.2 is right behind the atrium arcade, super authentic for Plaza Galerias!
    //   Stair width = 2.4m (X in [±9.0, ±11.4]), rising from Y=0.0 at Z=+2.5 up to L2 Y=5.40 at Z=-8.5.
    //   Actually, 2 symmetric straight monumental flights with mid-landing on both East & West!
    for (const sgn of [-1, 1]) {
      const sx = sgn * 10.2;
      const stairW = 2.40;
      const stepsPerFlight = 15;
      const risePerStep = 2.70 / stepsPerFlight;
      const runPerStep = 0.32;

      // Lower flight: Z = +4.2 -> -0.6 (Y: 0.0 -> 2.70)
      for (let s = 0; s < stepsPerFlight; s++) {
        const y = (s + 0.5) * risePerStep;
        const z = 4.2 - s * runPerStep;
        poolMarble.get(30).addBox(sx, y, z, stairW, risePerStep * 0.92, runPerStep + 0.04, colCream, { groundY: 0.0 });
        // Structural underside riser block for solid appearance
        poolStone.get(20).addBox(sx, y * 0.5, z, stairW - 0.16, y * 0.92, runPerStep + 0.02, colSand, { groundY: 0.0 });
      }
      // Mid-landing slab at Y = 2.70, Z in [-3.1, -0.6]
      poolMarble.get(40).addBox(sx, 2.60, -1.85, stairW + 0.2, 0.22, 2.50, colCream, { groundY: 0.0 });
      poolStone.get(40).addBox(sx, 1.30, -1.85, stairW - 0.16, 2.58, 2.30, colSand, { groundY: 0.0 });

      // Upper flight: Z = -3.1 -> -7.9 (Y: 2.70 -> 5.40)
      for (let s = 0; s < stepsPerFlight; s++) {
        const y = 2.70 + (s + 0.5) * risePerStep;
        const z = -3.1 - s * runPerStep;
        poolMarble.get(30).addBox(sx, y, z, stairW, risePerStep * 0.92, runPerStep + 0.04, colCream, { groundY: 2.7 });
      }

      // Inclined bronze stringers & sleek tubular handrails on both sides of each flight
      for (const side of [-1, 1]) {
        const rx = sx + side * (stairW * 0.5 - 0.04);
        poolBronze.get(60).addTube([[rx, 0.95, 4.3], [rx, 3.65, -0.6], [rx, 3.65, -3.1], [rx, 6.35, -8.0]], 0.045, 8, colBronze, { groundY: 0.0 });
        poolBronze.get(60).addTube([[rx, 0.22, 4.3], [rx, 2.82, -0.6], [rx, 2.82, -3.1], [rx, 5.52, -8.0]], 0.08, 6, colCharcoal, { groundY: 0.0 });
        // Baluster posts along the flight
        for (let b = 0; b <= 6; b++) {
          const t = b / 6;
          poolBronze.get(20).addBox(rx, 0.48 + t * 2.70, 4.2 - t * 4.8, 0.04, 0.95, 0.04, colBronze, { groundY: 0.0 });
          poolBronze.get(20).addBox(rx, 3.18 + t * 2.70, -3.1 - t * 4.8, 0.04, 0.95, 0.04, colBronze, { groundY: 2.7 });
        }
      }
    }

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Skylight_Or_Ceiling_Ribs
  //    Barrel-vaulted amber skylight over atrium (max Y = 13.85m <= 14.0m) +
  //    coffered wood-baffle perimeter ceiling decks
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const poolStone = createPrimPool(grp, matLimestone, "roof_deck");
    const poolWood = createPrimPool(grp, matParota, "roof_baffles");
    const poolBronze = createPrimPool(grp, matBronze, "roof_ribs");
    const poolGlass = createPrimPool(grp, matGlass, "roof_skylight_glass");

    // Perimeter flat roof decks surrounding skylight opening (X in [-7.6, +7.6], Z in [-11.5, +8.5])
    const deckH = 0.56;
    const deckY = ROOF_Y + deckH * 0.5;
    for (const sgn of [-1, 1]) {
      // West & East perimeter roof slabs
      poolStone.get(60).addBox(sgn * 14.8, deckY, -1.25, 14.4, deckH, 35.5, colCream, { groundY: ROOF_Y });
      // Acoustic warm-wood slat baffle soffits underneath East/West ceiling decks
      for (let z = -17.0; z <= 14.5; z += 1.05) {
        poolWood.get(30).addBox(sgn * 14.5, ROOF_Y - 0.14, z, 12.2, 0.24, 0.14, colWood, { groundY: ROOF_Y });
      }
      // Coffered transverse ceiling beams
      for (let z = -10.5; z <= 7.5; z += 6.0) {
        poolStone.get(40).addBox(sgn * 14.5, ROOF_Y - 0.28, z, 13.6, 0.52, 0.46, colSand, { groundY: ROOF_Y });
      }
    }
    // North & South end ceiling decks
    poolStone.get(60).addBox(0, deckY, -15.25, 15.2, deckH, 7.5, colCream, { groundY: ROOF_Y });
    poolStone.get(60).addBox(0, deckY, 12.50, 15.2, deckH, 8.0, colCream, { groundY: ROOF_Y });
    for (let x = -6.0; x <= 6.0; x += 1.2) {
      poolWood.get(20).addBox(x, ROOF_Y - 0.14, -15.0, 0.14, 0.24, 6.2, colWood, { groundY: ROOF_Y });
      poolWood.get(20).addBox(x, ROOF_Y - 0.14, 12.2, 0.14, 0.24, 6.6, colWood, { groundY: ROOF_Y });
    }

    // Skylight perimeter curb ring
    addMiteredFrameBox(poolStone.get(80), 0, ROOF_Y + 0.05, -1.5, 15.6, 0.78, 20.4, 0.48, colSand, { groundY: ROOF_Y });
    addMiteredFrameBox(poolBronze.get(80), 0, ROOF_Y + 0.78, -1.5, 15.8, 0.16, 20.6, 0.56, colCharcoal, { groundY: ROOF_Y });

    // Vaulted barrel skylight glass shell (Y rises from 11.15m to 13.70m!)
    const vaultSpan = 15.0;
    const vaultRise = 2.55;
    const vaultBaseY = ROOF_Y + 0.35;
    addParametricPatch(
      poolGlass,
      28,
      28,
      (u, v) => {
        const a = Math.PI * (1 - u);
        const x = (vaultSpan * 0.5) * Math.cos(a);
        const y = vaultBaseY + vaultRise * Math.sin(a);
        const z = -11.5 + v * 20.0;
        return [x, y, z];
      },
      (u, v) => ((Math.floor(u * 14) + Math.floor(v * 14)) & 1 ? colAmber : colCream),
      { groundY: ROOF_Y, aoStrength: 0.12, uvScaleU: 8, uvScaleV: 10 }
    );

    // Sculpted arched structural steel ribs spanning across the barrel skylight
    const ribCount = 11;
    for (let i = 0; i < ribCount; i++) {
      const z = -11.3 + (i / (ribCount - 1)) * 19.6;
      addArchedRib(poolBronze.get(380), 0, vaultBaseY, z, vaultSpan + 0.25, vaultRise + 0.08, 0.26, 0.22, 22, colCharcoal, { groundY: ROOF_Y });
    }
    // Longitudinal bronze purlins running along the skylight vault
    for (let p = 1; p < 7; p++) {
      const a = (Math.PI * p) / 7;
      const px = (vaultSpan * 0.5 + 0.05) * Math.cos(a);
      const py = vaultBaseY + (vaultRise + 0.05) * Math.sin(a);
      poolBronze.get(40).addBox(px, py, -1.5, 0.12, 0.14, 20.0, colBronze, { groundY: ROOF_Y });
    }
    // Glazed gable end walls closing North & South ends of the barrel vault
    for (const gz of [-11.5, 8.5]) {
      addArchedRib(poolBronze.get(300), 0, vaultBaseY, gz, vaultSpan + 0.1, vaultRise + 0.05, 0.18, 0.18, 18, colBronze, { groundY: ROOF_Y });
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Interior_Displays_Benches_Fixtures
  //    Planters with botanical ficus trees, benches, vitrines, wayfinding totems,
  //    and Level 2 cafe seating (keeping central X=0 promenade unobstructed!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const poolWood = createPrimPool(grp, matParota, "fix_wood");
    const poolStone = createPrimPool(grp, matLimestone, "fix_stone");
    const poolBronze = createPrimPool(grp, matBronze, "fix_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "fix_glass");
    const poolBot = createPrimPool(grp, matBotanical, "fix_botanical");
    const poolLight = createPrimPool(grp, matAmberCove, "fix_amber");

    // Symmetrical indoor botanical atrium planter islands flanking central promenade
    const planterCoords = [
      [-4.2, 4.2],
      [4.2, 4.2],
      [-4.2, -5.8],
      [4.2, -5.8],
    ];
    for (let i = 0; i < planterCoords.length; i++) {
      const [px, pz] = planterCoords[i];
      // Sculpted limestone planter curb ring
      poolStone.get(180).addRing(px, 0.038, pz, 1.12, 1.38, 0.56, 20, colSand, { groundY: 0.0 });
      poolWood.get(140).addRing(px, 0.59, pz, 1.10, 1.44, 0.09, 20, colWood, { groundY: 0.0 });
      // Soil mound disk
      poolWood.get(80).addCylinder(px, 0.04, pz, 1.14, 1.14, 0.44, 18, colCharcoal, { groundY: 0.0 });
      // Lush emerald indoor ficus tree inside planter
      poolBot.get(2600).addTreeCluster(px, 0.48, pz, 1, 0.0, 4.2 + (i % 2) * 0.4, colWoodDark, i % 2 === 0 ? colGreen : colLeafLight, {
        seed: 1700 + i * 31,
        planter: false,
        trunkSegs: 9,
        canopyLatSegs: 9,
        canopyLonSegs: 12,
        groundY: 0.0,
      });
    }

    // Exterior Av. Vallarta sidewalk planter boxes with trimmed ornamental shrubs
    for (const sgn of [-1, 1]) {
      for (const px of [9.5, 16.5]) {
        const bx = sgn * px;
        const bz = 17.75;
        poolStone.get(60).addBox(bx, 0.42, bz, 1.80, 0.52, 1.25, colSand, { groundY: 0.16 });
        poolWood.get(40).addBox(bx, 0.69, bz, 1.88, 0.06, 1.32, colWood, { groundY: 0.16 });
        poolBot.get(1600).addTreeCluster(bx, 0.70, bz, 1, 0.0, 3.1, colWoodDark, colGreen, {
          seed: 2100 + Math.round(px * 10) + (sgn > 0 ? 5 : 0),
          planter: false,
          trunkSegs: 8,
          canopyLatSegs: 8,
          canopyLonSegs: 11,
          groundY: 0.16,
        });
      }
    }

    // Sculpted parota-wood & limestone benches along Level 1 & Level 2 galleries
    const l1Benches = [
      [-4.2, -0.8, Math.PI * 0.5],
      [4.2, -0.8, Math.PI * 0.5],
      [-12.8, 10.5, 0.0],
      [12.8, 10.5, 0.0],
      [-12.8, -12.5, 0.0],
      [12.8, -12.5, 0.0],
    ];
    for (const [bx, bz, yaw] of l1Benches) {
      addBench(poolWood, poolStone, poolBronze, bx, 0.038, bz, 2.6, yaw, colWood, colSand, colBronze);
    }
    const l2Benches = [
      [-11.8, 4.5, Math.PI * 0.5],
      [11.8, 4.5, Math.PI * 0.5],
      [-11.8, -5.5, Math.PI * 0.5],
      [11.8, -5.5, Math.PI * 0.5],
    ];
    for (const [bx, bz, yaw] of l2Benches) {
      addBench(poolWood, poolStone, poolBronze, bx, L2_Y + 0.03, bz, 2.4, yaw, colWood, colSand, colBronze);
    }

    // Luxury illuminated display vitrines flanking the promenade on Level 1
    const vitrines = [
      [-16.8, -1.0, Math.PI * 0.5],
      [16.8, -1.0, Math.PI * 0.5],
      [-16.8, 7.5, Math.PI * 0.5],
      [16.8, 7.5, Math.PI * 0.5],
      [-16.8, -10.0, Math.PI * 0.5],
      [16.8, -10.0, Math.PI * 0.5],
    ];
    for (const [vx, vz, yaw] of vitrines) {
      addVitrineDisplay(poolStone, poolGlass, poolLight, poolBronze, vx, 0.038, vz, yaw, colCream, colBronze, colAmber, colAmberBright);
    }

    // Digital Wayfinding Totems with Warm Amber OLED displays
    addWayfindingTotem(poolBronze, poolLight, -3.4, 0.038, 10.2, 0.0, colCharcoal, colBronze, colAmberBright);
    addWayfindingTotem(poolBronze, poolLight, 3.4, 0.038, 10.2, 0.0, colCharcoal, colBronze, colAmberBright);
    addWayfindingTotem(poolBronze, poolLight, 0.0, L2_Y + 0.03, 12.6, 0.0, colCharcoal, colBronze, colAmberBright);

    // Level 2 Mezzanine Cafe Terrace tables & chairs
    for (const sgn of [-1, 1]) {
      for (const cz of [-13.5, -9.5, 10.5, 13.5]) {
        addCafeSet(poolWood, poolBronze, poolStone, sgn * 17.5, L2_Y + 0.03, cz, colWood, colBronze, colCream);
      }
    }

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Warm_Amber_Lighting_Coves
  //    Continuous indirect warm-amber LED coves, atrium chandelier halo rings,
  //    column uplight sconces, and ceiling cove ribbons (Zero Blue!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const poolAmber = createPrimPool(grp, matAmberCove, "cove_amber");
    const poolBronze = createPrimPool(grp, matBronze, "cove_bronze");

    // Mezzanine fascia indirect amber LED cove strips around atrium void
    poolAmber.get(40).addBox(-VOID_X + 0.11, L2_Y - 0.36, -1.5, 0.06, 0.08, 18.0, colAmberBright, { groundY: L2_Y });
    poolAmber.get(40).addBox(VOID_X - 0.11, L2_Y - 0.36, -1.5, 0.06, 0.08, 18.0, colAmberBright, { groundY: L2_Y });
    poolAmber.get(40).addBox(0, L2_Y - 0.36, VOID_Z_N + 0.11, VOID_X * 2 - 0.2, 0.08, 0.06, colAmberBright, { groundY: L2_Y });
    poolAmber.get(40).addBox(0, L2_Y - 0.36, VOID_Z_S - 0.11, VOID_X * 2 - 0.2, 0.08, 0.06, colAmberBright, { groundY: L2_Y });

    // Upper skylight collar indirect cove light strips
    poolAmber.get(40).addBox(-7.42, ROOF_Y + 0.08, -1.5, 0.08, 0.10, 19.6, colAmber, { groundY: ROOF_Y });
    poolAmber.get(40).addBox(7.42, ROOF_Y + 0.08, -1.5, 0.08, 0.10, 19.6, colAmber, { groundY: ROOF_Y });
    poolAmber.get(40).addBox(0, ROOF_Y + 0.08, -11.32, 14.8, 0.10, 0.08, colAmber, { groundY: ROOF_Y });
    poolAmber.get(40).addBox(0, ROOF_Y + 0.08, 8.32, 14.8, 0.10, 0.08, colAmber, { groundY: ROOF_Y });

    // 3 Sculptural Suspended Atrium Chandelier Halo Rings (Z = -6.0, -1.5, +3.0)
    const haloZs = [-6.0, -1.5, 3.0];
    for (let i = 0; i < haloZs.length; i++) {
      const hz = haloZs[i];
      const hy = i === 1 ? 8.85 : 9.35;
      const outerR = i === 1 ? 2.85 : 2.15;
      const innerR = outerR - 0.14;
      // Bronze outer ring chassis
      poolBronze.get(280).addRing(0, hy, hz, innerR, outerR, 0.14, 32, colBronze, { groundY: hy });
      // Warm amber glowing bottom diffuser ring
      poolAmber.get(280).addRing(0, hy - 0.04, hz, innerR + 0.02, outerR - 0.02, 0.06, 32, colAmberBright, { groundY: hy });
      // 4 slender bronze suspension cables up to the skylight vault
      for (let c = 0; c < 4; c++) {
        const ang = (c * Math.PI * 0.5) + Math.PI * 0.25;
        const cx = Math.cos(ang) * (outerR - 0.07);
        const cz = hz + Math.sin(ang) * (outerR - 0.07);
        const topY = ROOF_Y + 0.35 + 2.55 * Math.sqrt(Math.max(0.0, 1.0 - (cx / 7.5) ** 2));
        poolBronze.get(30).addCylinder(cx, hy + 0.14, cz, 0.015, 0.015, topY - (hy + 0.14), 6, colCharcoal, { groundY: hy });
      }
      // Subtle inner concentric accent ring on centerpiece chandelier
      if (i === 1) {
        poolBronze.get(200).addRing(0, hy - 0.52, hz, 1.32, 1.44, 0.12, 24, colBronze, { groundY: hy - 0.5 });
        poolAmber.get(200).addRing(0, hy - 0.56, hz, 1.34, 1.42, 0.06, 24, colOrange, { groundY: hy - 0.5 });
      }
    }

    // Column uplight sconces on every primary atrium pier (L1 and L2)
    for (const cx of [-7.35, 7.35]) {
      const sgn = cx < 0 ? 1 : -1;
      for (const cz of [-10.5, -4.5, 1.5, 7.5]) {
        for (const ly of [2.95, 7.85]) {
          const sx = cx + sgn * 0.52;
          poolBronze.get(30).addBox(sx, ly, cz, 0.14, 0.44, 0.22, colCharcoal, { groundY: ly });
          poolAmber.get(20).addBox(sx + sgn * 0.02, ly + 0.22, cz, 0.10, 0.05, 0.18, colAmberBright, { groundY: ly });
          poolAmber.get(20).addBox(sx + sgn * 0.02, ly - 0.22, cz, 0.10, 0.05, 0.18, colAmberBright, { groundY: ly });
        }
      }
    }

    // Subtle amber cove ribbons running under East/West gallery ceiling soffits
    for (const sgn of [-1, 1]) {
      poolAmber.get(30).addBox(sgn * 14.5, ROOF_Y - 0.04, -1.25, 0.18, 0.05, 31.0, colAmber, { groundY: ROOF_Y });
      poolAmber.get(30).addBox(sgn * 19.2, L2_Y - 0.44, -1.25, 0.14, 0.05, 31.0, colAmber, { groundY: L2_Y });
    }

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  // Assemble exact required root hierarchy with NO duplicate node names and NO mesh on root
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNames = [];
  for (const part of entry.requiredParts) {
    if (part !== rootName && nodeMap.has(part)) {
      childNames.push(part);
    }
  }
  if (!childNames.includes("entrance_main") && nodeMap.has("entrance_main")) {
    childNames.push("entrance_main");
  }
  const childNodeIndices = childNames.map((n) => nodeMap.get(n));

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
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 16.5,
        widthM: 6.3,
        heightM: 4.8,
        hollowDepthM: 7.5,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile} (${stats.triangles} tris, ${stats.kb} KB, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}, nodes=${stats.nodes})`);
}

buildI17();
