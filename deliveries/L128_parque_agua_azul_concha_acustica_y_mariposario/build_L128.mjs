#!/usr/bin/env node
/**
 * Wave-7 Landmark Shard Builder: L128
 * Parque Agua Azul Concha Acustica y Mariposario (Calzada Independencia Sur, Guadalajara)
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
const SHARD_ID = "L128";
const BUILDER_NAME = "build_L128.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calzada Independencia Sur";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = list.find((s) => s && s.id === id);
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

  const gridPts = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array(needed);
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

function addTubeRib(pool, points, radius, segs, rgba, opts = {}) {
  if (points.length < 2) return;
  const nSeg = Math.max(4, segs);
  const needed = points.length * (nSeg + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.28;
  const rings = [];

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(points.length - 1, i + 1)];
    const t = norm3(pNext[0] - pPrev[0], pNext[1] - pPrev[1], pNext[2] - pPrev[2]);
    const ref = Math.abs(t[1]) > 0.85 ? [1, 0, 0] : [0, 1, 0];
    const uVec = norm3(...cross3(t[0], t[1], t[2], ref[0], ref[1], ref[2]));
    const vVec = norm3(...cross3(t[0], t[1], t[2], uVec[0], uVec[1], uVec[2]));
    const rHere = Array.isArray(radius) ? radius[i] : radius;
    const ring = [];
    for (let j = 0; j <= nSeg; j++) {
      const a = (TAU * j) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = uVec[0] * ca + vVec[0] * sa;
      const ny = uVec[1] * ca + vVec[1] * sa;
      const nz = uVec[2] * ca + vVec[2] * sa;
      const vx = p[0] + nx * rHere;
      const vy = p[1] + ny * rHere;
      const vz = p[2] + nz * rHere;
      const h = Math.max(0, vy - groundY);
      const ao = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.0));
      ring.push(mb.addVertex(vx, vy, vz, nx, ny, nz, j / nSeg, i / (points.length - 1), shadeColor(rgba, ao)));
    }
    rings.push(ring);
  }

  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    for (let j = 0; j < nSeg; j++) {
      mb.addQuad(r0[j], r0[j + 1], r1[j + 1], r1[j]);
    }
  }
}

function addCurvedBench(poolWood, poolIron, cx, y0, cz, yaw, length = 2.4, opts = {}) {
  const slatCount = 4;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  for (let i = 0; i < slatCount; i++) {
    const lz = -0.22 + i * 0.145;
    const p = xf(0, 0.45, lz);
    poolWood.get(32).addBox(p[0], p[1], p[2], length, 0.055, 0.105, opts.woodCol, { yaw, groundY: y0 });
  }
  for (let i = 0; i < 3; i++) {
    const ly = 0.62 + i * 0.135;
    const lz = -0.28 - i * 0.035;
    const p = xf(0, ly, lz);
    poolWood.get(32).addBox(p[0], p[1], p[2], length, 0.095, 0.045, opts.woodCol, { yaw, groundY: y0 });
  }
  for (const lx of [-length * 0.42, 0, length * 0.42]) {
    const pFront = xf(lx, 0.225, 0.20);
    const pBack = xf(lx, 0.46, -0.28);
    const pBase = xf(lx, 0.03, -0.02);
    poolIron.get(32).addBox(pFront[0], pFront[1], pFront[2], 0.06, 0.45, 0.06, opts.ironCol, { yaw, groundY: y0 });
    poolIron.get(32).addBox(pBack[0], pBack[1], pBack[2], 0.06, 0.92, 0.06, opts.ironCol, { yaw, groundY: y0 });
    poolIron.get(32).addBox(pBase[0], pBase[1], pBase[2], 0.12, 0.06, 0.56, opts.ironCol, { yaw, groundY: y0 });
    if (lx !== 0) {
      const pArm = xf(lx, 0.64, -0.02);
      poolIron.get(32).addBox(pArm[0], pArm[1], pArm[2], 0.07, 0.045, 0.48, opts.ironCol, { yaw, groundY: y0 });
    }
  }
}

function addParkLamp(poolIron, poolAmber, x, y0, z, height = 4.3, ironCol, amberCol) {
  poolIron.get(180).addCylinder(x, y0, z, 0.17, 0.13, 0.55, 10, ironCol, { groundY: y0 });
  poolIron.get(180).addRing(x, y0 + 0.52, z, 0.07, 0.16, 0.10, 10, ironCol, { groundY: y0 });
  poolIron.get(180).addCylinder(x, y0 + 0.55, z, 0.075, 0.052, height - 1.0, 10, ironCol, { groundY: y0 });
  poolIron.get(180).addRing(x, y0 + height - 0.52, z, 0.05, 0.18, 0.12, 10, ironCol, { groundY: y0 });
  poolAmber.get(180).addSphere(x, y0 + height - 0.16, z, 0.24, 0.28, 0.24, 8, 12, amberCol, { groundY: y0, aoStrength: 0.08 });
  poolIron.get(180).addCylinder(x, y0 + height + 0.09, z, 0.26, 0.03, 0.22, 10, ironCol, { groundY: y0 });
}

function addBollard(poolStone, poolIron, poolAmber, x, y0, z, stoneCol, ironCol, amberCol) {
  poolStone.get(120).addCylinder(x, y0, z, 0.14, 0.125, 0.72, 10, stoneCol, { groundY: y0 });
  poolAmber.get(64).addRing(x, y0 + 0.71, z, 0.08, 0.122, 0.08, 10, amberCol, { groundY: y0, aoStrength: 0.05 });
  poolIron.get(100).addCylinder(x, y0 + 0.79, z, 0.132, 0.09, 0.12, 10, ironCol, { groundY: y0 });
}

function addPalmTree(poolTrunk, poolFoliage, cx, y0, cz, height, fronds, seed, trunkCol, leafCol) {
  const leanX = Math.sin(seed * 1.7) * 0.45;
  const leanZ = Math.cos(seed * 2.3) * 0.45;
  const pts = [];
  const rads = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push([cx + leanX * t * t, y0 + height * t, cz + leanZ * t * t]);
    rads.push(0.20 * (1 - 0.42 * t) + 0.03 * Math.sin(t * Math.PI * 12));
  }
  addTubeRib(poolTrunk, pts, rads, 8, trunkCol, { groundY: y0 });

  const top = pts[pts.length - 1];
  for (let f = 0; f < fronds; f++) {
    const ang = (TAU * f) / fronds + seed * 0.31;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const fLen = 2.1 + 0.65 * Math.sin(seed + f * 1.9);
    const fPts = [];
    for (let s = 0; s <= 5; s++) {
      const t = s / 5;
      const dist = fLen * t;
      const dy = 0.65 * Math.sin(t * Math.PI * 0.72) - 0.75 * t * t;
      fPts.push([top[0] + ca * dist, top[1] + dy, top[2] + sa * dist]);
    }
    const mb = poolFoliage.get(40);
    for (let s = 0; s < fPts.length - 1; s++) {
      const t0 = s / (fPts.length - 1);
      const t1 = (s + 1) / (fPts.length - 1);
      const w0 = 0.34 * Math.sin(clamp(t0, 0.08, 0.96) * Math.PI);
      const w1 = 0.34 * Math.sin(clamp(t1, 0.08, 0.96) * Math.PI);
      const px = -sa;
      const pz = ca;
      const p0 = fPts[s];
      const p1 = fPts[s + 1];
      const cLeaf = shadeColor(leafCol, 0.88 + 0.22 * t0);
      mb.addFlatQuad(
        [p0[0] - px * w0, p0[1], p0[2] - pz * w0],
        [p0[0] + px * w0, p0[1], p0[2] + pz * w0],
        [p1[0] + px * w1, p1[1], p1[2] + pz * w1],
        [p1[0] - px * w1, p1[1], p1[2] - pz * w1],
        cLeaf,
        { groundY: y0, aoStrength: 0.22 }
      );
    }
  }
}

function buildL128() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L128_Parque_Agua_Azul_Concha_Acustica_y_Mariposario");

  // Warm Zero-Blue Guadalajara PBR Materials
  const matStone = scene.addMaterial("Cantera_Y_Concreto_Agua_Azul", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matAsphalt = scene.addMaterial("Asfalto_Calzada_Independencia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matWood = scene.addMaterial("Parota_Acustica_Y_Pergola", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.54,
    doubleSided: true,
  });
  const matBronzeIron = scene.addMaterial("Bronce_Y_Herreria_Mariposario", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.29,
    doubleSided: true,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Mariposario", {
    baseColorFactor: [0.46, 0.39, 0.26, 0.82],
    metallicFactor: 0.22,
    roughnessFactor: 0.09,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Botanica_Agua_Azul", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matAmberEmissive = scene.addMaterial("Luminarias_Ambar_Agua_Azul", {
    baseColorFactor: [1.0, 0.86, 0.52, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.62, 0.16],
    doubleSided: true,
  });

  // Palette (strictly aligned with WORK_QUEUE.json paletteHexes, ZERO blue/cyan)
  const colCream = hexToLinear("#EAE1D2");
  const colSandstone = hexToLinear("#C8B398");
  const colWood = hexToLinear("#8A5A3B");
  const colWoodLight = hexToLinear("#A9744E");
  const colIron = hexToLinear("#46423D");
  const colIronDark = hexToLinear("#2C2926");
  const colBronze = hexToLinear("#A67642");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3E7850");
  const colFoliageBright = hexToLinear("#568D54");
  const colAmber = hexToLinear("#FFB74D");
  const colOchre = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");
  const colTerra = hexToLinear("#B35A39");
  const colAsphalt = hexToLinear("#312D2A");
  const colCobble = hexToLinear("#584C42");
  const colPoolBed = hexToLinear("#234739");

  const nodeMap = new Map();

  // Exact spatial envelope: X in [-29.0, +29.0] (58.0m), Z in [-26.0, +26.0] (52.0m), Y in [0.0, ~17.5] (18m)
  // Street front: +Z along Calzada Independencia Sur (Z = +22.2..+26.0 roadway, Z = +18.2..+22.2 banqueta)
  // entrance_main: X in [-2.4, +2.4] (4.8m wide >= 2.8m), Y in [0.16, 4.40] (4.24m high >= 3.4m),
  //                hollow walkable vestibule Z = +18.2 -> +12.2 (6.0m deep >= 4.8m)

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (base Y = 0.000m, 0.16m banqueta, amphitheater steps, reflection basins)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolBase = createPrimPool(grp, matAsphalt, "road_and_base");
    const poolStone = createPrimPool(grp, matStone, "plaza_stone_steps");
    const poolTrim = createPrimPool(grp, matBronzeIron, "plaza_curb_trim");
    const poolBot = createPrimPool(grp, matFoliage, "plaza_basin_bed");
    const poolAmb = createPrimPool(grp, matAmberEmissive, "plaza_step_lights");

    // Continuous grounding slab from Y = 0.0000 to Y = 0.015
    poolBase.get(64).addBox(0, 0.0075, 0, 58.0, 0.015, 52.0, colAsphalt, { groundY: 0.0 });

    // Calzada Independencia Sur asphalt surface along +Z (Z: +22.2..+26.0) with slight crown
    addParametricPatch(
      poolBase,
      96,
      10,
      (u, v) => {
        const x = -29.0 + u * 58.0;
        const z = 22.2 + v * 3.8;
        const crown = 0.018 * Math.sin(v * Math.PI);
        return [x, 0.015 + crown, z];
      },
      (u, v) => (v < 0.18 || v > 0.85 ? colCobble : colAsphalt),
      { groundY: 0.0, aoStrength: 0.25, uvScaleU: 14, uvScaleV: 2 }
    );

    // Painted warm-amber/cream crosswalk bars on Calzada Independencia Sur
    for (let i = -3; i <= 3; i++) {
      poolStone.get(24).addBox(i * 1.15, 0.038, 24.1, 0.56, 0.014, 2.4, colCream, { groundY: 0.0 });
    }

    // 0.160m Raised Concrete Banqueta & Continuous Park Plaza Deck (Z: -26.0..+22.2)
    poolStone.get(64).addBox(0, 0.08, -1.9, 58.0, 0.16, 48.2, colSandstone, { groundY: 0.0 });

    // Beveled front curb along Z = +22.2
    for (let i = 0; i < 29; i++) {
      const cx = -28.0 + i * 2.0;
      const isRamp = Math.abs(cx) < 2.2 || Math.abs(cx - 25.0) < 1.2 || Math.abs(cx + 25.0) < 1.2;
      if (isRamp) {
        // Accessible ramp lip + yellow tactile warning strip
        poolStone.get(24).addBox(cx, 0.09, 22.15, 1.98, 0.06, 0.45, colOchre, { groundY: 0.0 });
        for (let tx = -0.7; tx <= 0.7; tx += 0.35) {
          for (let tz = -0.14; tz <= 0.14; tz += 0.14) {
            poolTrim.get(16).addBox(cx + tx, 0.165, 21.85 + tz, 0.10, 0.016, 0.08, colOchre, { groundY: 0.15 });
          }
        }
      } else {
        poolStone.get(24).addBox(cx, 0.10, 22.18, 1.96, 0.14, 0.32, shadeColor(colCream, 0.92), { groundY: 0.0 });
      }
    }

    // Sculpted stone paver bands along the main promenade (Z: +4.5..+21.6)
    for (let iz = 0; iz < 10; iz++) {
      const z = 5.0 + iz * 1.7;
      poolStone.get(24).addBox(0, 0.168, z, 7.6, 0.016, 0.22, colCream, { groundY: 0.16 });
      if (iz % 2 === 0) {
        poolStone.get(24).addBox(0, 0.166, z + 0.85, 5.2, 0.014, 1.25, shadeColor(colSandstone, 1.04), { groundY: 0.16 });
      }
    }

    // Central circular compass medallion in front of amphitheater (X = 0, Z = +7.5)
    poolStone.get(200).addRing(0, 0.16, 7.5, 2.2, 3.6, 0.03, 32, colCream, { groundY: 0.16 });
    poolStone.get(200).addRing(0, 0.16, 7.5, 0.8, 2.18, 0.025, 28, colCobble, { groundY: 0.16 });
    poolTrim.get(180).addCylinder(0, 0.16, 7.5, 0.76, 0.76, 0.035, 24, colBronze, { groundY: 0.16 });
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12;
      poolStone.get(24).addBox(Math.cos(a) * 2.9, 0.18, 7.5 + Math.sin(a) * 2.9, 0.18, 0.02, 1.25, colOchre, { yaw: -a + Math.PI * 0.5, groundY: 0.16 });
    }

    // Semicircular tiered amphitheater stone seating steps around Concha Acustica (center 0, -3.5)
    const numTiers = 4;
    for (let t = 0; t < numTiers; t++) {
      const rIn = 8.4 + t * 1.45;
      const rOut = rIn + 1.32;
      const h = 0.22 + t * 0.20;
      const segs = 28;
      for (let i = 0; i < segs; i++) {
        // Arc spanning south half (+Z side), leaving central walkway aisle clear
        const a0 = 0.14 + (i / segs) * (Math.PI - 0.28);
        const a1 = 0.14 + ((i + 1) / segs) * (Math.PI - 0.28);
        const aMid = (a0 + a1) * 0.5;
        if (Math.abs(aMid - Math.PI * 0.5) < 0.18) continue; // central aisle
        const sx = (rOut - rIn);
        const sz = (rIn + rOut) * 0.5 * (a1 - a0) * 1.02;
        const cx = Math.cos(aMid) * ((rIn + rOut) * 0.5);
        const cz = -3.8 + Math.sin(aMid) * ((rIn + rOut) * 0.5);
        const yaw = -aMid;
        const stepCol = t % 2 === 0 ? colCream : shadeColor(colSandstone, 0.98);
        poolStone.get(28).addBox(cx, 0.16 + h * 0.5, cz, sx, h, sz, stepCol, { yaw, groundY: 0.16 });
        if (t === 0 && i % 2 === 0) {
          poolAmb.get(24).addBox(Math.cos(aMid) * (rIn - 0.04), 0.26, -3.8 + Math.sin(aMid) * (rIn - 0.04), 0.06, 0.05, sz * 0.45, colAmber, { yaw, groundY: 0.16, aoStrength: 0.05 });
        }
      }
    }

    // Elevated Concha Acustica Performance Stage Plinth (Y = 0.16..1.20)
    const stageCx = 0;
    const stageCz = -11.5;
    // Semicircular front apron
    addParametricPatch(
      poolStone,
      40,
      8,
      (u, v) => {
        const a = -0.15 + u * (Math.PI + 0.30);
        const r = 1.0 + v * 10.6;
        return [stageCx + Math.cos(a) * r, 1.20, stageCz + Math.sin(a) * r * 0.72];
      },
      (u, v) => (v > 0.88 ? colCream : shadeColor(colSandstone, 0.94 + 0.08 * Math.sin(u * Math.PI * 10))),
      { groundY: 0.16, flip: true }
    );
    // Stage front vertical stone fascia skirt
    addParametricPatch(
      poolStone,
      40,
      4,
      (u, v) => {
        const a = -0.15 + u * (Math.PI + 0.30);
        const r = 11.6;
        return [stageCx + Math.cos(a) * r, 0.16 + v * 1.04, stageCz + Math.sin(a) * r * 0.72];
      },
      (u, v) => (v > 0.82 ? colCream : shadeColor(colSandstone, 0.86)),
      { groundY: 0.16 }
    );
    // Stage rear rectangular deck
    poolStone.get(64).addBox(0, 0.68, -16.8, 25.0, 1.04, 10.8, colSandstone, { groundY: 0.16 });
    // Stage edge front access steps (flanking)
    for (const side of [-1, 1]) {
      for (let s = 0; s < 4; s++) {
        const sh = 0.26 * (s + 1);
        poolStone.get(24).addBox(side * 9.8, 0.16 + sh * 0.5, -5.2 - s * 0.45, 2.8, sh, 0.48, colCream, { groundY: 0.16 });
      }
    }

    // Twin shallow jade-slate reflection basins flanking the promenade (NO blue water!)
    for (const side of [-1, 1]) {
      const bx = side * 9.6;
      const bz = 11.8;
      // Basin stone rim
      poolStone.get(64).addBox(bx, 0.30, bz - 2.6, 6.4, 0.28, 0.42, colCream, { groundY: 0.16 });
      poolStone.get(64).addBox(bx, 0.30, bz + 2.6, 6.4, 0.28, 0.42, colCream, { groundY: 0.16 });
      poolStone.get(64).addBox(bx - 3.0, 0.30, bz, 0.42, 0.28, 4.8, colCream, { groundY: 0.16 });
      poolStone.get(64).addBox(bx + 3.0, 0.30, bz, 0.42, 0.28, 4.8, colCream, { groundY: 0.16 });
      // Dark botanical jade bed
      poolBot.get(32).addBox(bx, 0.22, bz, 5.6, 0.08, 4.8, colPoolBed, { groundY: 0.16 });
      // Central sculptural fountain pedestal
      poolStone.get(160).addCylinder(bx, 0.24, bz, 0.55, 0.32, 0.85, 16, colSandstone, { groundY: 0.16 });
      poolStone.get(160).addRing(bx, 1.05, bz, 0.22, 0.95, 0.18, 20, colCream, { groundY: 0.16 });
      poolTrim.get(120).addCylinder(bx, 1.15, bz, 0.14, 0.06, 0.42, 12, colBronze, { groundY: 0.16 });
    }

    // Perimeter raised garden planter curbs (East/West/North corners)
    const planters = [
      [-21.5, -17.5, 9.0, 9.0],
      [21.5, -17.5, 9.0, 9.0],
      [-23.5, 13.5, 7.5, 5.5],
      [23.5, 13.5, 7.5, 5.5],
    ];
    for (const [px, pz, pw, pd] of planters) {
      poolStone.get(40).addBox(px, 0.34, pz - pd * 0.5, pw, 0.36, 0.38, colCream, { groundY: 0.16 });
      poolStone.get(40).addBox(px, 0.34, pz + pd * 0.5, pw, 0.36, 0.38, colCream, { groundY: 0.16 });
      poolStone.get(40).addBox(px - pw * 0.5, 0.34, pz, 0.38, 0.36, pd, colCream, { groundY: 0.16 });
      poolStone.get(40).addBox(px + pw * 0.5, 0.34, pz, 0.38, 0.36, pd, colCream, { groundY: 0.16 });
      poolBot.get(24).addBox(px, 0.32, pz, pw - 0.72, 0.28, pd - 0.72, colJade, { groundY: 0.16 });
    }

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (Concha Acustica parabolic shell, Mariposario drum, Orquideario core)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolShellOut = createPrimPool(grp, matStone, "concha_outer_shell");
    const poolShellWood = createPrimPool(grp, matWood, "concha_acoustic_wood");
    const poolDrum = createPrimPool(grp, matStone, "mariposario_drum");
    const poolOrq = createPrimPool(grp, matStone, "orquideario_core");
    const poolAmber = createPrimPool(grp, matAmberEmissive, "concha_cove_lights");

    // Iconic Concha Acustica Parabolic Shell (centered X=0, base at Y=1.20, opening faces +Z)
    const nu = 52;
    const nv = 28;
    const evalShell = (u, v, radialOffset = 0.0) => {
      // u: 0..1 across arch angle (0..PI), v: 0 (proscenium lip Z=-11.2) -> 1 (rear apex Z=-22.6)
      const theta = u * Math.PI;
      const taper = 1.0 - 0.58 * Math.pow(v, 1.35);
      const wave = 0.18 * Math.sin(v * Math.PI * 5.0);
      const rx = 12.6 * taper + radialOffset + wave;
      const ry = 13.8 * taper + radialOffset + wave;
      const z = -11.2 - v * 11.4;
      const x = Math.cos(theta) * rx;
      const y = Math.max(1.20, 1.20 + Math.sin(theta) * ry);
      return [x, y, z];
    };

    // Outer concrete shell
    addParametricPatch(
      poolShellOut,
      nu,
      nv,
      (u, v) => evalShell(u, v, 0.55),
      (u, v) => {
        const band = Math.floor(v * 6) % 2 === 0 ? 1.0 : 0.94;
        return shadeColor(colCream, band * (0.94 + 0.08 * Math.sin(u * Math.PI)));
      },
      { groundY: 1.2, aoStrength: 0.30, uvScaleU: 8, uvScaleV: 6 }
    );

    // Inner parabolic parota acoustic timber lining
    addParametricPatch(
      poolShellWood,
      nu,
      nv,
      (u, v) => evalShell(u, v, 0.0),
      (u, v) => {
        const slat = 0.90 + 0.12 * Math.sin(u * Math.PI * 24);
        const warm = v < 0.25 ? 1.06 : 0.96;
        return shadeColor(colWood, slat * warm);
      },
      { groundY: 1.2, aoStrength: 0.36, flip: true, uvScaleU: 12, uvScaleV: 8 }
    );

    // Solid rim band closing the front proscenium thickness between inner and outer shell
    addParametricPatch(
      poolShellOut,
      nu,
      4,
      (u, v) => evalShell(u, 0.0, v * 0.55),
      colCream,
      { groundY: 1.2, aoStrength: 0.25 }
    );

    // Back wall sealing the Concha rear aperture
    addParametricPatch(
      poolShellOut,
      28,
      10,
      (u, v) => {
        const theta = u * Math.PI;
        const rScale = v;
        const pEdge = evalShell(u, 1.0, 0.55);
        return [pEdge[0] * rScale, 1.20 + (pEdge[1] - 1.20) * rScale, -22.6 - 0.15 * (1 - rScale)];
      },
      colSandstone,
      { groundY: 1.2, aoStrength: 0.32 }
    );

    // Concentric exterior acoustic rib bands + recessed warm amber cove lighting strips
    for (let k = 0; k < 5; k++) {
      const vPos = 0.08 + k * 0.19;
      const ribPts = [];
      const lightPts = [];
      for (let i = 0; i <= 36; i++) {
        const u = i / 36;
        ribPts.push(evalShell(u, vPos, 0.72));
        if (k < 4) {
          lightPts.push(evalShell(u, vPos - 0.03, -0.06));
        }
      }
      addTubeRib(poolShellOut, ribPts, 0.26, 8, shadeColor(colCream, 1.03), { groundY: 1.2 });
      if (k < 4) {
        addTubeRib(poolAmber, lightPts, 0.065, 6, colAmber, { groundY: 1.2, aoStrength: 0.04 });
      }
    }

    // Twin flanking backstage masonry pylons (support wings + greenroom offices)
    for (const side of [-1, 1]) {
      poolShellOut.get(64).addBox(side * 12.8, 4.1, -18.2, 4.8, 8.0, 9.6, colCream, { groundY: 0.16 });
      poolShellOut.get(64).addBox(side * 11.6, 5.2, -13.2, 2.2, 10.2, 1.8, colSandstone, { groundY: 0.16 });
      // Side buttress fins curving into the acoustic shell
      for (let b = 0; b < 3; b++) {
        poolShellOut.get(32).addBox(side * (11.2 - b * 0.9), 2.8 + b * 0.7, -14.2 - b * 2.2, 1.2, 5.2 + b * 1.4, 0.75, colSandstone, { yaw: side * 0.22, groundY: 0.16 });
      }
    }

    // Mariposario circular stone drum plinth on East flank (X = +18.2, Z = +1.6)
    const mCx = 18.2;
    const mCz = 1.6;
    const drumSegs = 32;
    for (let i = 0; i < drumSegs; i++) {
      const a0 = (TAU * i) / drumSegs;
      const a1 = (TAU * (i + 1)) / drumSegs;
      const aMid = (a0 + a1) * 0.5;
      // Leave open arched entrance facing west-southwest toward plaza (angle around PI * 0.85..1.15)
      const isEntry = aMid > Math.PI * 0.86 && aMid < Math.PI * 1.14;
      if (isEntry) continue;
      const r = 7.0;
      const w = r * (a1 - a0) * 1.03;
      poolDrum.get(28).addBox(
        mCx + Math.cos(aMid) * r,
        0.96,
        mCz + Math.sin(aMid) * r,
        0.62,
        1.60,
        w,
        i % 2 === 0 ? colCream : colSandstone,
        { yaw: -aMid, groundY: 0.16 }
      );
    }
    // Mariposario interior soil ring & stone walkway
    poolDrum.get(180).addCylinder(mCx, 0.16, mCz, 6.7, 6.7, 0.12, 28, colSandstone, { groundY: 0.16 });
    poolDrum.get(160).addRing(mCx, 0.26, mCz, 1.8, 3.0, 0.22, 24, colCream, { groundY: 0.16 });

    // West Orquideario / Botanical Arcade Pavilion Core (X = -18.2, Z = +1.6)
    const oCx = -18.2;
    const oCz = 1.6;
    poolOrq.get(64).addBox(oCx, 0.36, oCz, 11.4, 0.40, 13.6, colSandstone, { groundY: 0.16 });
    poolOrq.get(64).addBox(oCx - 1.8, 3.3, oCz, 6.8, 5.6, 11.6, colCream, { groundY: 0.56 });
    // Interior recessed dark wall band behind colonnade
    poolOrq.get(40).addBox(oCx + 1.62, 3.1, oCz, 0.36, 4.8, 10.6, colSandstone, { groundY: 0.56 });

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Sculpted_Facade_Or_Colonade (portico wing colonnades, Orquideario arcade, Concha proscenium ribs, pergolas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matStone, "facade_stone_arcades");
    const poolWood = createPrimPool(grp, matWood, "facade_parota_louvers");
    const poolIron = createPrimPool(grp, matBronzeIron, "facade_wrought_iron");

    // Street-front Portico Wing Walls & Arched Colonnades along Z = +18.2 (left & right of entrance_main X in [-2.4, +2.4])
    for (const side of [-1, 1]) {
      const center = side * 13.4;
      // Arched colonnade facing Calzada Independencia Sur (+Z)
      poolStone.get(2800).addArcadeRow(center, 0.16, 18.2, 5, 3.8, 4.4, 1.35, 0.58, colCream, {
        segs: 12,
        groundY: 0.16,
        plinthHeight: 0.42,
        corniceHeight: 0.48,
      });
      // Solid low stone base wainscot behind outer 3 bays (leaving inner bays open & airy)
      poolStone.get(48).addBox(side * 16.5, 0.68, 17.7, 11.4, 1.04, 0.52, colSandstone, { groundY: 0.16 });
      // Wrought-iron decorative park fence grilles inside outer bays
      for (let b = 0; b < 3; b++) {
        const bx = side * (12.8 + b * 3.8);
        for (let r = -1.2; r <= 1.2; r += 0.24) {
          poolIron.get(20).addBox(bx + r, 2.0, 17.75, 0.04, 1.65, 0.04, colIronDark, { groundY: 0.16 });
        }
        poolIron.get(20).addBox(bx, 2.82, 17.75, 2.6, 0.06, 0.06, colBronze, { groundY: 0.16 });
      }
      // Corner masonry monument pier terminating the Calzada Independencia Sur facade
      poolStone.get(48).addBox(side * 23.6, 2.75, 18.2, 1.6, 5.18, 1.65, colCream, { groundY: 0.16 });
      poolStone.get(48).addBox(side * 23.6, 5.45, 18.2, 1.88, 0.34, 1.92, colSandstone, { groundY: 0.16 });
    }

    // West Orquideario East-facing Colonade Arcade (facing the plaza)
    poolStone.get(2600).addArcadeRow(-13.8, 0.56, 1.6, 4, 3.1, 4.6, 0.95, 0.48, colCream, {
      yaw: Math.PI * 0.5,
      segs: 12,
      groundY: 0.56,
    });
    // Timber pergola trellis projecting from Orquideario toward the central promenade
    for (let i = 0; i < 4; i++) {
      const pz = -3.4 + i * 3.3;
      poolStone.get(32).addCylinder(-10.8, 0.16, pz, 0.22, 0.19, 3.8, 10, colSandstone, { groundY: 0.16 });
      poolWood.get(32).addBox(-12.3, 4.02, pz, 3.4, 0.22, 0.18, colWood, { groundY: 0.16 });
    }
    for (let i = 0; i < 14; i++) {
      const lz = -4.2 + i * 0.88;
      poolWood.get(24).addBox(-12.3, 4.20, lz, 3.5, 0.12, 0.08, colWoodLight, { groundY: 0.16 });
    }

    // Vertical parota brise-soleil timber louvers on the backstage masonry pylons
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const lx = side * (10.9 + i * 0.62);
        poolWood.get(24).addBox(lx, 4.4, -13.3, 0.10, 6.2, 0.38, colWood, { yaw: side * 0.28, groundY: 0.16 });
      }
    }

    // Mariposario arched stone entrance surround facing the plaza
    poolStone.get(400).addArch(11.3, 0.16, 1.6, 3.4, 4.2, 1.1, 0.52, 14, colCream, {
      yaw: Math.PI * 0.5,
      spandrel: true,
      keystone: true,
      groundY: 0.16,
    });

    // Bronze stage perimeter safety handrail along the flanking stage steps
    for (const side of [-1, 1]) {
      const railPts = [
        [side * 11.2, 1.05, -5.2],
        [side * 11.2, 2.05, -6.5],
        [side * 11.2, 2.15, -8.5],
      ];
      addTubeRib(poolIron, railPts, 0.045, 8, colBronze, { groundY: 0.16 });
      for (const [rx, ry, rz] of railPts) {
        poolIron.get(48).addCylinder(rx, 0.16, rz, 0.04, 0.04, ry - 0.16, 8, colIronDark, { groundY: 0.16 });
      }
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Recessed_Glazing_And_Frames (Mariposario geodesic bronze-ribbed dome glazing + Orquideario & pylon windows)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolGlass = createPrimPool(grp, matWarmGlass, "mariposario_glazing");
    const poolRibs = createPrimPool(grp, matBronzeIron, "mariposario_ribs");
    const poolStone = createPrimPool(grp, matStone, "window_sills");

    const mCx = 18.2;
    const mCz = 1.6;
    const domeBaseY = 1.76;
    const domeR = 6.95;
    const domeH = 7.4;

    // Warm-amber tinted double-sided Mariposario conservatory dome shell
    addParametricPatch(
      poolGlass,
      36,
      14,
      (u, v) => {
        const phi = u * TAU;
        const elev = v * (Math.PI * 0.44);
        const r = domeR * Math.cos(elev);
        const y = domeBaseY + domeH * Math.sin(elev);
        return [mCx + Math.cos(phi) * r, y, mCz + Math.sin(phi) * r];
      },
      (u, v) => (v > 0.7 ? shadeColor(colSandstone, 1.04) : shadeColor(colCream, 0.92)),
      { groundY: domeBaseY, aoStrength: 0.16, uvScaleU: 8, uvScaleV: 4 }
    );

    // 12 sculpted bronze meridian structural ribs
    const nMeridians = 12;
    for (let m = 0; m < nMeridians; m++) {
      const phi = (TAU * m) / nMeridians;
      const pts = [];
      for (let s = 0; s <= 12; s++) {
        const v = s / 12;
        const elev = v * (Math.PI * 0.45);
        const r = (domeR + 0.09) * Math.cos(elev);
        const y = domeBaseY + domeH * Math.sin(elev);
        pts.push([mCx + Math.cos(phi) * r, y, mCz + Math.sin(phi) * r]);
      }
      addTubeRib(poolRibs, pts, 0.09, 8, colIron, { groundY: domeBaseY });
    }

    // 4 horizontal bronze latitude tension rings
    for (const frac of [0.18, 0.42, 0.66, 0.92]) {
      const elev = frac * (Math.PI * 0.45);
      const r = (domeR + 0.08) * Math.cos(elev);
      const y = domeBaseY + domeH * Math.sin(elev);
      poolRibs.get(220).addRing(mCx, y - 0.07, mCz, r - 0.08, r + 0.08, 0.14, 32, colBronze, { groundY: domeBaseY });
    }

    // Recessed glazing bays on West Orquideario & backstage masonry pylons
    const windowSets = [
      // Orquideario front/rear/west faces
      { x: -18.2, z: -4.22, yaw: 0, w: 4.8, h: 3.1, y: 2.0 },
      { x: -18.2, z: 7.42, yaw: 0, w: 4.8, h: 3.1, y: 2.0 },
      { x: -23.42, z: 1.6, yaw: Math.PI * 0.5, w: 7.8, h: 2.9, y: 2.1 },
      // Backstage pylons
      { x: -12.8, z: -13.38, yaw: 0, w: 2.8, h: 2.6, y: 4.5 },
      { x: 12.8, z: -13.38, yaw: 0, w: 2.8, h: 2.6, y: 4.5 },
    ];
    for (const w of windowSets) {
      poolGlass.get(32).addBox(w.x, w.y + w.h * 0.5, w.z, w.w, w.h, 0.12, colSandstone, { yaw: w.yaw, groundY: 0.16 });
      // Stone frame sill & lintel
      poolStone.get(24).addBox(w.x, w.y - 0.08, w.z, w.w + 0.36, 0.18, 0.32, colCream, { yaw: w.yaw, groundY: 0.16 });
      poolStone.get(24).addBox(w.x, w.y + w.h + 0.08, w.z, w.w + 0.36, 0.18, 0.32, colCream, { yaw: w.yaw, groundY: 0.16 });
      // Bronze mullions
      const nMul = Math.max(2, Math.floor(w.w / 1.2));
      const c = Math.cos(w.yaw);
      const s = Math.sin(w.yaw);
      for (let i = 0; i <= nMul; i++) {
        const lx = -w.w * 0.5 + (i / nMul) * w.w;
        poolRibs.get(24).addBox(w.x + lx * c, w.y + w.h * 0.5, w.z - lx * s, 0.08, w.h, 0.18, colIronDark, { yaw: w.yaw, groundY: 0.16 });
      }
      poolRibs.get(24).addBox(w.x, w.y + w.h * 0.52, w.z, w.w, 0.08, 0.18, colIronDark, { yaw: w.yaw, groundY: 0.16 });
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Cornice_And_Parapet_Trim (stepped cornice profiles, copings, warm-amber night accents)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolStone = createPrimPool(grp, matStone, "cornice_profiles");
    const poolBronze = createPrimPool(grp, matBronzeIron, "parapet_copings");
    const poolAmber = createPrimPool(grp, matAmberEmissive, "night_accent_strips");

    // Stepped classical cornices along the Calzada Independencia Sur portico wings
    for (const side of [-1, 1]) {
      poolStone.get(280).addCorniceProfile(side * 13.4, 4.56, 18.2, 19.6, 0.52, null, colCream, {
        height: 0.52,
        zOffset: 0.65,
        groundY: 0.16,
      });
      poolBronze.get(32).addBox(side * 13.4, 5.14, 18.2, 19.8, 0.08, 1.48, colBronze, { groundY: 0.16 });
      // Continuous warm-amber LED cove accent strip under the wing cornice
      poolAmber.get(24).addBox(side * 13.4, 4.50, 18.88, 18.6, 0.08, 0.08, colAmber, { groundY: 0.16, aoStrength: 0.04 });
    }

    // Backstage pylon wrap-around stepped cornices & bronze copings
    for (const side of [-1, 1]) {
      poolStone.get(600).addCorniceProfile(side * 12.8, 8.0, -18.2, 4.8, 0.44, null, colCream, {
        wrapRect: [4.95, 9.75],
        height: 0.44,
        groundY: 0.16,
      });
      poolBronze.get(32).addBox(side * 12.8, 8.48, -18.2, 5.2, 0.08, 10.0, colBronze, { groundY: 0.16 });
      poolAmber.get(24).addBox(side * 12.8, 7.92, -13.15, 4.6, 0.09, 0.08, colAmber, { groundY: 0.16, aoStrength: 0.04 });
    }

    // Orquideario wrap-around cornice molding
    poolStone.get(600).addCorniceProfile(-18.2, 6.08, 1.6, 11.4, 0.46, null, colCream, {
      wrapRect: [11.6, 13.8],
      height: 0.42,
      groundY: 0.56,
    });

    // Mariposario circular stone drum crowning cornice
    poolStone.get(240).addRing(18.2, 1.62, 1.6, 6.72, 7.56, 0.28, 32, colCream, { groundY: 0.16 });
    poolBronze.get(220).addRing(18.2, 1.88, 1.6, 6.80, 7.45, 0.08, 32, colBronze, { groundY: 0.16 });
    poolAmber.get(200).addRing(18.2, 1.60, 1.6, 7.26, 7.42, 0.06, 32, colAmber, { groundY: 0.16, aoStrength: 0.04 });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Roof_Cupola_Or_Azotea_Detail (Mariposario lantern cupola, Concha acoustic finial/mast, terracotta roof, azotea HVAC/solar)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolStone = createPrimPool(grp, matStone, "roof_stone_details");
    const poolBronze = createPrimPool(grp, matBronzeIron, "roof_cupola_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "cupola_glazing");
    const poolTerra = createPrimPool(grp, matWood, "orquideario_terracotta");
    const poolAmber = createPrimPool(grp, matAmberEmissive, "roof_beacon_amber");

    // Mariposario sculpted peak lantern cupola & finial (Y = 8.9..13.9)
    const mCx = 18.2;
    const mCz = 1.6;
    poolBronze.get(180).addRing(mCx, 8.85, mCz, 1.15, 1.72, 0.32, 24, colBronze, { groundY: 0.16 });
    poolGlass.get(160).addCylinder(mCx, 9.15, mCz, 1.38, 1.38, 1.35, 12, colSandstone, { groundY: 0.16 });
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12;
      poolBronze.get(28).addBox(mCx + Math.cos(a) * 1.42, 9.82, mCz + Math.sin(a) * 1.42, 0.09, 1.42, 0.09, colIronDark, { groundY: 0.16 });
    }
    poolBronze.get(180).addCylinder(mCx, 10.5, mCz, 1.68, 0.18, 1.45, 12, colIron, { groundY: 0.16 });
    poolAmber.get(120).addSphere(mCx, 12.15, mCz, 0.24, 0.24, 0.24, 8, 12, colOrange, { groundY: 0.16, aoStrength: 0.05 });
    poolBronze.get(100).addCylinder(mCx, 12.35, mCz, 0.08, 0.02, 1.45, 10, colBronze, { groundY: 0.16 });

    // Concha Acustica apex sculptural fin mast reaching Y = 17.6 (matching 18m nominal height)
    poolBronze.get(64).addBox(0, 15.6, -11.4, 0.38, 2.8, 0.95, colBronze, { groundY: 1.2 });
    poolBronze.get(64).addCylinder(0, 16.5, -11.4, 0.10, 0.03, 1.15, 10, colIronDark, { groundY: 1.2 });
    poolAmber.get(100).addSphere(0, 17.68, -11.4, 0.14, 0.14, 0.14, 8, 10, colOrange, { groundY: 1.2, aoStrength: 0.04 });

    // Orquideario pitched terracotta barrel-tile roof accent
    const roofCx = -18.2;
    const roofCz = 1.6;
    addParametricPatch(
      poolTerra,
      20,
      14,
      (u, v) => {
        const x = roofCx - 5.9 + u * 11.8;
        const z = roofCz - 7.1 + v * 14.2;
        const ridge = 1.85 * (1.0 - Math.abs(u - 0.5) * 2.0);
        const tile = 0.055 * Math.abs(Math.sin(v * Math.PI * 18));
        return [x, 6.48 + ridge + tile, z];
      },
      (u, v) => shadeColor(colTerra, 0.90 + 0.14 * Math.sin(v * Math.PI * 18)),
      { groundY: 6.4, aoStrength: 0.22 }
    );
    poolStone.get(28).addBox(roofCx, 8.38, roofCz, 0.36, 0.26, 14.3, colCream, { groundY: 6.4 });

    // Backstage azotea details: screened HVAC units, solar water heaters, low parapet walls
    for (const side of [-1, 1]) {
      const ax = side * 12.8;
      const az = -18.2;
      // Screened HVAC unit
      poolBronze.get(36).addBox(ax, 9.05, az - 1.8, 2.2, 1.05, 1.6, colIron, { groundY: 8.5 });
      for (let i = 0; i < 4; i++) {
        poolStone.get(24).addBox(ax - 0.8 + i * 0.53, 9.05, az - 0.95, 0.08, 0.9, 0.12, colSandstone, { groundY: 8.5 });
      }
      // Tilted solar thermal panels
      for (let p = 0; p < 2; p++) {
        poolBronze.get(28).addBox(ax - 0.95 + p * 1.9, 8.95, az + 2.2, 1.45, 0.08, 2.1, colIronDark, { groundY: 8.5 });
        poolStone.get(24).addCylinder(ax - 0.95 + p * 1.9, 8.5, az + 1.4, 0.12, 0.12, 0.72, 10, colCream, { groundY: 8.5 });
      }
      // Tinaco-style warm sandstone cylindrical water tank behind screen
      poolStone.get(120).addCylinder(ax + side * 1.1, 8.5, az - 3.6, 0.65, 0.62, 1.35, 14, colSandstone, { groundY: 8.5 });
    }

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Plaza_Bollards_Trees_Lamps (tree pits, lush trees, palms inside Mariposario, benches, lamps, bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolStone = createPrimPool(grp, matStone, "bollards_and_pits");
    const poolWood = createPrimPool(grp, matWood, "benches_and_trunks");
    const poolIron = createPrimPool(grp, matBronzeIron, "lamps_and_bench_iron");
    const poolLeaf = createPrimPool(grp, matFoliage, "trees_and_palms");
    const poolAmber = createPrimPool(grp, matAmberEmissive, "lamp_globes_amber");

    // Canopy tree clusters strictly inside raised planter beds & sidewalk pits (NEVER on asphalt Z > 22.2!)
    const treeSpecs = [
      [-21.5, -17.5, 3, 2.4, 11.4, 1281, colFoliage],
      [21.5, -17.5, 3, 2.4, 11.8, 1282, colFoliageBright],
      [-23.5, 13.5, 2, 1.8, 9.6, 1283, colFoliageBright],
      [23.5, 13.5, 2, 1.8, 9.4, 1284, colFoliage],
      [-15.5, 20.2, 1, 0.8, 8.2, 1285, colFoliage],
      [15.5, 20.2, 1, 0.8, 8.4, 1286, colFoliageBright],
      [-26.2, 20.2, 1, 0.8, 7.8, 1287, colFoliage],
      [26.2, 20.2, 1, 0.8, 8.0, 1288, colFoliageBright],
    ];
    for (const [tx, tz, count, rad, h, seed, col] of treeSpecs) {
      if (tz > 19.0) {
        // Sidewalk tree pit collar
        poolStone.get(180).addRing(tx, 0.16, tz, 0.72, 1.02, 0.16, 16, colCream, { groundY: 0.16 });
      }
      poolLeaf.get(5200).addTreeCluster(tx, 0.16, tz, count, rad, h, colWood, col, {
        seed,
        trunkSegs: 8,
        canopyLatSegs: 8,
        canopyLonSegs: 10,
        groundY: 0.16,
      });
    }

    // Tropical palms inside the Mariposario conservatory dome
    const mCx = 18.2;
    const mCz = 1.6;
    for (let i = 0; i < 4; i++) {
      const a = (TAU * i) / 4 + 0.4;
      addPalmTree(
        poolWood,
        poolLeaf,
        mCx + Math.cos(a) * 2.2,
        0.28,
        mCz + Math.sin(a) * 2.2,
        4.4 + (i % 2) * 0.9,
        8,
        300 + i * 17,
        colWood,
        i % 2 === 0 ? colFoliage : colFoliageBright
      );
    }
    // Central botanical specimen inside the Mariposario
    addPalmTree(poolWood, poolLeaf, mCx, 0.45, mCz, 5.8, 10, 412, colWood, colJade);

    // Park benches along the promenade and amphitheater rim
    const benches = [
      [-4.6, 10.2, Math.PI * 0.5],
      [4.6, 10.2, -Math.PI * 0.5],
      [-4.6, 14.6, Math.PI * 0.5],
      [4.6, 14.6, -Math.PI * 0.5],
      [-7.2, 6.2, 0.65],
      [7.2, 6.2, -0.65],
      [-10.4, 19.6, 0.0],
      [10.4, 19.6, 0.0],
    ];
    for (const [bx, bz, yaw] of benches) {
      addCurvedBench(poolWood, poolIron, bx, 0.16, bz, yaw, 2.3, { woodCol: colWoodLight, ironCol: colIronDark });
    }

    // Warm-amber Guadalajara cast-iron park lamps along promenade, plaza, and Calzada Independencia Sur
    const lamps = [
      [-4.8, 19.8], [4.8, 19.8],
      [-19.8, 19.8], [19.8, 19.8],
      [-4.6, 12.4], [4.6, 12.4],
      [-11.8, 6.2], [11.8, 6.2],
      [-11.2, -1.8], [11.2, -1.8],
      [-24.2, 6.8], [24.2, 6.8],
    ];
    for (const [lx, lz] of lamps) {
      addParkLamp(poolIron, poolAmber, lx, 0.16, lz, 4.35, colIronDark, colAmber);
    }

    // Stone & bronze security bollards along Calzada Independencia Sur sidewalk edge (Z = +21.35)
    for (let bx = -22.0; bx <= 22.0; bx += 2.75) {
      if (Math.abs(bx) < 2.9) continue; // leave central entrance approach clear
      addBollard(poolStone, poolIron, poolAmber, bx, 0.16, 21.35, colCream, colIronDark, colAmber);
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // =========================================================================
  // 8. entrance_main (TRUE OPEN walkable portal at Z = +18.2, X in [-2.4, +2.4], Y in [0.16, 4.40], depth 6.0m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matStone, "portal_stone");
    const poolWood = createPrimPool(grp, matWood, "portal_soffit_wood");
    const poolBronze = createPrimPool(grp, matBronzeIron, "portal_bronze");
    const poolAmber = createPrimPool(grp, matAmberEmissive, "portal_amber_lights");

    // Sculpted flanking portal jamb piers (X = ±3.0, leaving X in [-2.4, +2.4] completely HOLLOW!)
    for (const side of [-1, 1]) {
      poolStone.get(64).addBox(side * 3.0, 3.15, 16.0, 1.2, 5.98, 4.8, colCream, { groundY: 0.16 });
      // Stepped front pilaster & bronze base plinth
      poolStone.get(40).addBox(side * 3.0, 2.85, 18.42, 1.38, 5.38, 0.45, colSandstone, { groundY: 0.16 });
      poolBronze.get(32).addBox(side * 3.0, 0.42, 18.46, 1.48, 0.52, 0.54, colBronze, { groundY: 0.16 });
      // Interior vestibule recessed side piers at Z = +12.6 (completing 6.0m hollow walkable vestibule)
      poolStone.get(40).addBox(side * 3.0, 2.7, 12.6, 1.1, 5.08, 0.9, colCream, { groundY: 0.16 });
      // Side vestibule warm amber sconce
      poolAmber.get(32).addBox(side * 2.38, 2.65, 16.0, 0.08, 0.95, 0.16, colAmber, { groundY: 0.16, aoStrength: 0.04 });
    }

    // Overhead lintel, transom fascia & cantilevered street-facing marquee canopy (Y >= 4.40 -> 4.24m clear height!)
    poolStone.get(64).addBox(0, 5.42, 15.6, 7.6, 2.04, 6.4, colCream, { groundY: 0.16 });
    poolStone.get(280).addCorniceProfile(0, 6.38, 15.6, 7.8, 0.48, null, colSandstone, {
      wrapRect: [7.8, 6.6],
      height: 0.48,
      groundY: 0.16,
    });
    // Cantilevered welcoming marquee projecting over Calzada Independencia Sur sidewalk (Z = +18.2..+20.4)
    poolBronze.get(48).addBox(0, 4.58, 19.3, 8.2, 0.36, 2.4, colIronDark, { groundY: 0.16 });
    poolBronze.get(48).addBox(0, 4.78, 19.3, 8.4, 0.08, 2.55, colBronze, { groundY: 0.16 });
    // Warm timber slatted vestibule ceiling soffit (open underneath, clear above Y = 4.40)
    for (let z = 12.6; z <= 19.8; z += 0.45) {
      poolWood.get(24).addBox(0, 4.38, z, 5.2, 0.08, 0.24, colWoodLight, { groundY: 0.16 });
    }
    // Warm-amber marquee cove accent lights
    poolAmber.get(24).addBox(0, 4.39, 20.15, 7.6, 0.08, 0.12, colAmber, { groundY: 0.16, aoStrength: 0.04 });
    poolAmber.get(24).addBox(0, 5.25, 18.84, 4.8, 0.22, 0.08, colAmber, { groundY: 0.16, aoStrength: 0.04 });
    // Architectural bronze signage plaque above lintel
    poolBronze.get(32).addBox(0, 5.55, 18.82, 5.4, 0.72, 0.12, colBronze, { groundY: 0.16 });
    // Diagonal tension rods suspending the cantilevered marquee
    for (const side of [-1, 1]) {
      addTubeRib(
        poolBronze,
        [
          [side * 3.1, 6.15, 18.6],
          [side * 3.1, 4.76, 20.15],
        ],
        0.04,
        8,
        colBronze,
        { groundY: 0.16 }
      );
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Assemble root node cleanly (NO duplicate root name, include entrance_main)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childPartNames = [...nonRootParts];
  if (!childPartNames.includes("entrance_main")) {
    childPartNames.push("entrance_main");
  }

  const orderedChildren = childPartNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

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
    yawDeg: entry.yawDeg ?? 0.0,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childPartNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 18.2,
        widthM: 4.8,
        heightM: 4.24,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL128();
