#!/usr/bin/env node
/**
 * Wave-8 Vehicle Shard Builder: V54
 * Camion Reparto Garrafones Agua Purificada (Guadalajara)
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
const SHARD_ID = "V54";
const BUILDER_NAME = "build_V54.mjs";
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

function lerp(a, b, t) {
  return a + (b - a) * t;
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

/**
 * Adds a smooth surface patch with computed outward normals and ground AO.
 */
function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);

  const grid = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      grid[iv * (nu + 1) + iu] = evalPos(u, v);
    }
  }

  const vIds = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const iv0 = Math.max(0, iv - 1);
    const iv1 = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iu0 = Math.max(0, iu - 1);
      const iu1 = Math.min(nu, iu + 1);
      const p = grid[iv * (nu + 1) + iu];
      const pu0 = grid[iv * (nu + 1) + iu0];
      const pu1 = grid[iv * (nu + 1) + iu1];
      const pv0 = grid[iv0 * (nu + 1) + iu];
      const pv1 = grid[iv1 * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 0.85));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p) : evalColor;
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.06))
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

/**
 * Axis-X lathe (for wheels, tires, rims, drums, rotors).
 * Zero degenerate triangles: avoids r=0 pole quads.
 */
function addLatheX(pool, cx, cy, cz, profile, segs, rgbaOrFn, opts = {}) {
  const nSeg = Math.max(8, segs);
  const mb = pool.get(profile.length * (nSeg + 1) * 2);
  const aoStr = opts.aoStrength ?? 0.22;
  const flip = Boolean(opts.flip);

  for (let s = 0; s < profile.length - 1; s++) {
    const [xo0, r0] = profile[s];
    const [xo1, r1] = profile[s + 1];
    const dx = xo1 - xo0;
    const dr = r1 - r0;
    const segLen = Math.hypot(dx, dr);
    if (segLen < 1e-6) continue;

    let nxBase = -dr / segLen;
    let nrBase = dx / segLen;
    if (flip) {
      nxBase = -nxBase;
      nrBase = -nrBase;
    }

    const baseCol = typeof rgbaOrFn === "function"
      ? rgbaOrFn(s, (r0 + r1) * 0.5, (xo0 + xo1) * 0.5)
      : rgbaOrFn;

    const start0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r0 * sa;
      const z = cz + r0 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.65, 0.25, 1.0), 0.34, 1.04);
      mb.addVertex(
        cx + xo0, y, z,
        nxBase, nrBase * sa, nrBase * ca,
        i / nSeg, s / profile.length,
        shadeColor(baseCol, f)
      );
    }
    const start1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.65, 0.25, 1.0), 0.34, 1.04);
      mb.addVertex(
        cx + xo1, y, z,
        nxBase, nrBase * sa, nrBase * ca,
        i / nSeg, (s + 1) / profile.length,
        shadeColor(baseCol, f)
      );
    }

    for (let i = 0; i < nSeg; i++) {
      const a = start0 + i;
      const b = start0 + i + 1;
      const c = start1 + i + 1;
      const d = start1 + i;
      if (!flip) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(a, d, c, b);
      }
    }
  }
}

/**
 * Axis-Y lathe (for 20L garrafon bottles, caps, fuel tank endcaps, beacon).
 * Never emits degenerate triangles (caps are separate fans from non-zero rim).
 */
function addLatheY(pool, cx, y0, cz, profile, segs, rgbaOrFn, opts = {}) {
  const nSeg = Math.max(8, segs);
  const mb = pool.get((profile.length + 2) * (nSeg + 2) * 2);
  const aoStr = opts.aoStrength ?? 0.20;
  const capTop = Boolean(opts.capTop);
  const capBottom = Boolean(opts.capBottom);
  const flip = Boolean(opts.flip);

  for (let s = 0; s < profile.length - 1; s++) {
    const [r0, yo0] = profile[s];
    const [r1, yo1] = profile[s + 1];
    const dr = r1 - r0;
    const dy = yo1 - yo0;
    const segLen = Math.hypot(dr, dy);
    if (segLen < 1e-6) continue;

    let nrBase = dy / segLen;
    let nyBase = -dr / segLen;
    if (flip) {
      nrBase = -nrBase;
      nyBase = -nyBase;
    }

    const baseCol = typeof rgbaOrFn === "function"
      ? rgbaOrFn(s, (r0 + r1) * 0.5, (yo0 + yo1) * 0.5)
      : rgbaOrFn;

    const start0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = cx + r0 * ca;
      const z = cz + r0 * sa;
      const f = clamp((1 - aoStr) + aoStr * clamp((y0 + yo0) / 2.2, 0.35, 1.0), 0.36, 1.04);
      mb.addVertex(
        x, y0 + yo0, z,
        nrBase * ca, nyBase, nrBase * sa,
        i / nSeg, s / profile.length,
        shadeColor(baseCol, f)
      );
    }
    const start1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const x = cx + r1 * ca;
      const z = cz + r1 * sa;
      const f = clamp((1 - aoStr) + aoStr * clamp((y0 + yo1) / 2.2, 0.35, 1.0), 0.36, 1.04);
      mb.addVertex(
        x, y0 + yo1, z,
        nrBase * ca, nyBase, nrBase * sa,
        i / nSeg, (s + 1) / profile.length,
        shadeColor(baseCol, f)
      );
    }

    for (let i = 0; i < nSeg; i++) {
      const a = start0 + i;
      const b = start1 + i;
      const c = start1 + i + 1;
      const d = start0 + i + 1;
      if (!flip) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(a, d, c, b);
      }
    }
  }

  if (capBottom && profile.length > 0 && profile[0][0] > 1e-4) {
    const [rb, yb] = profile[0];
    const col = typeof rgbaOrFn === "function" ? rgbaOrFn(0, rb, yb) : rgbaOrFn;
    const ctr = mb.addVertex(cx, y0 + yb, cz, 0, -1, 0, 0.5, 0.5, shadeColor(col, 0.72));
    const ringStart = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      mb.addVertex(cx + rb * Math.cos(a), y0 + yb, cz + rb * Math.sin(a), 0, -1, 0, 0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a), shadeColor(col, 0.72));
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addTriangle(ctr, ringStart + i, ringStart + i + 1);
    }
  }

  if (capTop && profile.length > 0 && profile[profile.length - 1][0] > 1e-4) {
    const [rt, yt] = profile[profile.length - 1];
    const col = typeof rgbaOrFn === "function" ? rgbaOrFn(profile.length - 1, rt, yt) : rgbaOrFn;
    const ctr = mb.addVertex(cx, y0 + yt, cz, 0, 1, 0, 0.5, 0.5, shadeColor(col, 1.03));
    const ringStart = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      mb.addVertex(cx + rt * Math.cos(a), y0 + yt, cz + rt * Math.sin(a), 0, 1, 0, 0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a), shadeColor(col, 1.03));
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addTriangle(ctr, ringStart + i + 1, ringStart + i);
    }
  }
}

/**
 * Adds a box rotated around the X axis (pitch) at (cx, cy, cz).
 */
function addTiltedBoxX(mb, cx, cy, cz, sx, sy, sz, angleX, rgba, opts = {}) {
  const c = Math.cos(angleX);
  const s = Math.sin(angleX);
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const xf = (lx, ly, lz) => [
    cx + lx,
    cy + ly * c - lz * s,
    cz + ly * s + lz * c,
  ];
  const v000 = xf(-hx, -hy, -hz);
  const v100 = xf(hx, -hy, -hz);
  const v110 = xf(hx, hy, -hz);
  const v010 = xf(-hx, hy, -hz);
  const v001 = xf(-hx, -hy, hz);
  const v101 = xf(hx, -hy, hz);
  const v111 = xf(hx, hy, hz);
  const v011 = xf(-hx, hy, hz);

  mb.addFlatQuad(v001, v101, v111, v011, rgba, opts); // +Z
  mb.addFlatQuad(v100, v000, v010, v110, rgba, opts); // -Z
  mb.addFlatQuad(v101, v100, v110, v111, rgba, opts); // +X
  mb.addFlatQuad(v000, v001, v011, v010, rgba, opts); // -X
  mb.addFlatQuad(v011, v111, v110, v010, rgba, opts); // +Y
  if (!opts.skipBottom) {
    mb.addFlatQuad(v000, v100, v101, v001, rgba, opts); // -Y
  }
}

/**
 * Adds a box rotated around the Z axis (roll) at (cx, cy, cz).
 */
function addTiltedBoxZ(mb, cx, cy, cz, sx, sy, sz, angleZ, rgba, opts = {}) {
  const c = Math.cos(angleZ);
  const s = Math.sin(angleZ);
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const xf = (lx, ly, lz) => [
    cx + lx * c - ly * s,
    cy + lx * s + ly * c,
    cz + lz,
  ];
  const v000 = xf(-hx, -hy, -hz);
  const v100 = xf(hx, -hy, -hz);
  const v110 = xf(hx, hy, -hz);
  const v010 = xf(-hx, hy, -hz);
  const v001 = xf(-hx, -hy, hz);
  const v101 = xf(hx, -hy, hz);
  const v111 = xf(hx, hy, hz);
  const v011 = xf(-hx, hy, hz);

  mb.addFlatQuad(v001, v101, v111, v011, rgba, opts);
  mb.addFlatQuad(v100, v000, v010, v110, rgba, opts);
  mb.addFlatQuad(v101, v100, v110, v111, rgba, opts);
  mb.addFlatQuad(v000, v001, v011, v010, rgba, opts);
  mb.addFlatQuad(v011, v111, v110, v010, rgba, opts);
  if (!opts.skipBottom) {
    mb.addFlatQuad(v000, v100, v101, v001, rgba, opts);
  }
}

function buildV54() {
  const entry = loadQueueEntry(SHARD_ID);
  const outDir = __dirname;
  const outGlb = path.join(outDir, entry.glbFile);
  const outManifest = path.join(outDir, "manifest.json");

  const scene = new GltfSceneBuilder("V54_Camion_Reparto_Garrafones");

  // Warm Zero-Blue OLED palette matching WORK_QUEUE.json verbatim
  // ["#E8E5DF", "#FF6B00", "#2D6A4F", "#2A2826", "#D8914E", "#B83B28"]
  const colCream = hexToLinear("#E8E5DF");
  const colCreamWarm = hexToLinear("#DDD8CE");
  const colOrange = hexToLinear("#FF6B00");
  const colForest = hexToLinear("#2D6A4F");
  const colForestDark = hexToLinear("#1E4936");
  const colCharcoal = hexToLinear("#2A2826");
  const colTire = hexToLinear("#201F1D");
  const colSteel = hexToLinear("#5C5954");
  const colChrome = hexToLinear("#C9C5BC");
  const colAluminum = hexToLinear("#B7B2A8");
  const colOchre = hexToLinear("#D8914E");
  const colTerracotta = hexToLinear("#B83B28");
  const colInteriorTan = hexToLinear("#6E5844");
  const colDashDark = hexToLinear("#322E2A");
  const colHalogen = hexToLinear("#FFE8BD");
  const colAmber = hexToLinear("#FF9A1F");
  const colRuby = hexToLinear("#C9281D");
  const colReverse = hexToLinear("#F2EAD8");

  // Frosted mineral-jade purified water garrafón tint (warm/sage green, ZERO blue/cyan!)
  const colGlassJade = hexToLinear("#D6E3D7", 0.78);
  const colGlassRim = hexToLinear("#E4ECE3", 0.85);
  const colGlassTint2 = hexToLinear("#BFD4C3", 0.82);
  const colWindowSmoke = hexToLinear("#2E3430", 0.62);

  // Materials
  const matBodyPaint = scene.addMaterial("Cab_Cream_Enamel", {
    metallicFactor: 0.14,
    roughnessFactor: 0.28,
  });
  const matLiveryGreen = scene.addMaterial("Rack_Forest_Green", {
    metallicFactor: 0.22,
    roughnessFactor: 0.36,
  });
  const matMetal = scene.addMaterial("Chassis_Steel_Brushed", {
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matChrome = scene.addMaterial("Trim_Chrome_Satin", {
    metallicFactor: 0.92,
    roughnessFactor: 0.18,
  });
  const matRubber = scene.addMaterial("Tire_Rubber_Matte", {
    metallicFactor: 0.04,
    roughnessFactor: 0.88,
  });
  const matGlass = scene.addMaterial("Cabin_Glazing_Smoke", {
    metallicFactor: 0.12,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matGarrafon = scene.addMaterial("Garrafon_Mineral_Glass", {
    metallicFactor: 0.08,
    roughnessFactor: 0.14,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matInterior = scene.addMaterial("Cab_Interior_Upholstery", {
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matLampWarm = scene.addMaterial("Lamp_Halogen_Warm", {
    metallicFactor: 0.10,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.78, 0.44],
  });
  const matLampAmber = scene.addMaterial("Lamp_Amber_Marker", {
    metallicFactor: 0.08,
    roughnessFactor: 0.22,
    emissiveFactor: [0.95, 0.46, 0.06],
  });
  const matLampRuby = scene.addMaterial("Lamp_Ruby_Brake", {
    metallicFactor: 0.08,
    roughnessFactor: 0.22,
    emissiveFactor: [0.85, 0.12, 0.08],
  });

  // Key vehicle dimensions (target: 2.35 x 2.75 x 6.90 m)
  const R_TIRE = 0.43; // 0.86m commercial radial tire
  const Z_FRONT_AXLE = 2.08;
  const Z_REAR_AXLE = -1.78;
  const X_FRONT_TRACK = 0.95; // outer tire edge ~ 1.08
  const X_REAR_DUAL_CENTER = 0.835; // inner ~0.68, outer ~0.99 (edge ~1.12)
  const BED_Y = 0.92;
  const BED_Z_MIN = -3.32;
  const BED_Z_MAX = 1.30;
  const BED_HALF_W = 1.11;

  const nodeMap = new Map();

  // =========================================================================
  // 1. Chassis_Body_Shell
  //    Ladder frame, fuel tank, exhaust, spare tire, sculpted cab-over body,
  //    mirrors, side steps, cargo rack bed, headboard, roof wind deflector,
  //    hand truck (diablito), and 66 lathed 20L purified-water garrafones!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const poolPaint = createPrimPool(grp, matBodyPaint, "cab_body_paint");
    const poolGreen = createPrimPool(grp, matLiveryGreen, "rack_livery_green");
    const poolMetal = createPrimPool(grp, matMetal, "chassis_metal");
    const poolChrome = createPrimPool(grp, matChrome, "cab_chrome");
    const poolRubber = createPrimPool(grp, matRubber, "chassis_rubber");
    const poolJug = createPrimPool(grp, matGarrafon, "garrafones_mineral");

    const mbP = poolPaint.get(16000);
    const mbG = poolGreen.get(16000);
    const mbM = poolMetal.get(16000);
    const mbC = poolChrome.get(8000);
    const mbR = poolRubber.get(6000);

    // --- Steel Ladder Frame ---
    for (const sx of [-1, 1]) {
      mbM.addBox(sx * 0.42, 0.72, -0.04, 0.085, 0.21, 6.45, colCharcoal, { groundY: 0.4 });
      // Upper/lower C-channel flanges
      mbM.addBox(sx * 0.44, 0.825, -0.04, 0.125, 0.025, 6.45, colCharcoal, { groundY: 0.4 });
      mbM.addBox(sx * 0.44, 0.615, -0.04, 0.125, 0.025, 6.45, colCharcoal, { groundY: 0.4 });
    }
    // Crossmembers
    for (const cz of [-3.12, -2.42, -1.78, -0.95, -0.10, 0.75, 1.45, 2.08, 2.95]) {
      mbM.addBox(0, 0.72, cz, 0.86, 0.15, 0.09, colCharcoal, { groundY: 0.4 });
    }

    // Front solid I-beam axle & leaf springs
    mbM.addTube([[-0.92, R_TIRE - 0.02, Z_FRONT_AXLE], [-0.4, R_TIRE - 0.06, Z_FRONT_AXLE], [0.4, R_TIRE - 0.06, Z_FRONT_AXLE], [0.92, R_TIRE - 0.02, Z_FRONT_AXLE]], 0.042, 8, colCharcoal, { groundY: 0.2 });
    // Rear differential axle housing + pumpkin
    mbM.addTube([[-0.88, R_TIRE, Z_REAR_AXLE], [0.88, R_TIRE, Z_REAR_AXLE]], 0.068, 10, colCharcoal, { groundY: 0.2 });
    mbM.addSphere(0, R_TIRE, Z_REAR_AXLE, 0.19, 0.19, 0.21, 10, 12, colCharcoal, { groundY: 0.2 });
    // Driveshaft
    mbM.addTube([[0, 0.56, 1.35], [0, 0.50, -0.25], [0, 0.44, Z_REAR_AXLE + 0.16]], 0.042, 8, colSteel, { groundY: 0.2 });
    // Leaf spring packs
    for (const sx of [-1, 1]) {
      for (const [az, len] of [[Z_FRONT_AXLE, 1.15], [Z_REAR_AXLE, 1.32]]) {
        for (let l = 0; l < 3; l++) {
          mbM.addBox(sx * 0.45, R_TIRE + 0.095 + l * 0.024, az, 0.075, 0.018, len - l * 0.24, colCharcoal, { groundY: 0.3 });
        }
      }
      // Side underride guard rails between front & rear wheels
      for (const ry of [0.54, 0.72]) {
        mbM.addBox(sx * 0.99, ry, 0.15, 0.04, 0.065, 2.05, colAluminum, { groundY: 0.3 });
      }
      mbM.addBox(sx * 0.95, 0.70, 0.85, 0.05, 0.38, 0.05, colCharcoal, { groundY: 0.3 });
      mbM.addBox(sx * 0.95, 0.70, -0.55, 0.05, 0.38, 0.05, colCharcoal, { groundY: 0.3 });
    }

    // Fuel tank (left side +X)
    mbM.addBox(0.76, 0.61, 0.28, 0.42, 0.42, 1.02, colSteel, { groundY: 0.3 });
    for (const sz of [-0.08, 0.64]) {
      mbM.addBox(0.76, 0.61, sz, 0.44, 0.44, 0.04, colCharcoal, { groundY: 0.3 });
    }
    mbC.addCylinder(0.92, 0.82, 0.48, 0.045, 0.045, 0.04, 12, colChrome);

    // Battery box & air tank (right side -X)
    mbM.addBox(-0.76, 0.62, 0.52, 0.38, 0.34, 0.62, colCharcoal, { groundY: 0.3 });
    mbM.addTube([[-0.72, 0.58, -0.25], [-0.72, 0.58, 0.14]], 0.11, 12, colSteel, { groundY: 0.3 });

    // Exhaust muffler & tailpipe
    mbM.addTube([[0.22, 0.56, 0.95], [0.22, 0.56, -0.2]], 0.042, 8, colSteel, { groundY: 0.3 });
    mbM.addTube([[0.22, 0.54, -0.2], [0.22, 0.54, -0.92]], 0.11, 12, colSteel, { groundY: 0.3 });
    mbM.addTube([[0.22, 0.54, -0.92], [0.58, 0.50, -1.15], [0.88, 0.46, -1.25]], 0.036, 8, colSteel, { groundY: 0.3 });

    // Spare tire slung under rear frame
    addLatheX(poolRubber, 0, 0.48, -2.72, [
      [-0.10, 0.22], [-0.11, 0.36], [-0.07, 0.41], [0.07, 0.41], [0.11, 0.36], [0.10, 0.22],
    ], 18, colTire, { aoStrength: 0.35 });

    // --- Mudflaps (behind front & rear tires) ---
    for (const sx of [-1, 1]) {
      mbR.addBox(sx * 0.94, 0.42, Z_FRONT_AXLE - 0.52, 0.30, 0.46, 0.02, colTire, { groundY: 0.15 });
      mbR.addBox(sx * 0.88, 0.42, Z_REAR_AXLE - 0.55, 0.52, 0.50, 0.022, colTire, { groundY: 0.15 });
      // Orange reflector strip on rear mudflap
      mbG.addBox(sx * 0.88, 0.26, Z_REAR_AXLE - 0.564, 0.36, 0.06, 0.008, colOrange, { groundY: 0.2 });
    }

    // --- Cab-Over Forward Truck Cabin (Z: +1.42 to +3.32, X: -1.07 to +1.07) ---
    // Lower chassis apron & wheel wells
    mbP.addBox(0, 1.06, 2.38, 2.08, 0.56, 1.76, colCream, { groundY: 0.5 });
    // Sculpted cab floor pan / rocker skirts
    for (const sx of [-1, 1]) {
      mbP.addBox(sx * 0.98, 0.88, 2.98, 0.14, 0.38, 0.62, colCream, { groundY: 0.5 });
      mbP.addBox(sx * 0.98, 0.88, 1.54, 0.14, 0.38, 0.28, colCream, { groundY: 0.5 });
      // Entry side step below door
      mbR.addBox(sx * 1.01, 0.58, 2.74, 0.15, 0.04, 0.56, colCharcoal, { groundY: 0.4 });
      mbM.addBox(sx * 0.94, 0.68, 2.74, 0.04, 0.22, 0.56, colCharcoal, { groundY: 0.4 });
      // Sculpted rounded front wheel-arch flare
      const nArch = 16;
      for (let i = 0; i < nArch; i++) {
        const a0 = Math.PI * (i / nArch);
        const a1 = Math.PI * ((i + 1) / nArch);
        const am = (a0 + a1) * 0.5;
        const rA = 0.525;
        const cyA = R_TIRE + 0.03;
        const py = cyA + rA * Math.sin(am);
        const pz = Z_FRONT_AXLE + rA * Math.cos(am);
        addTiltedBoxX(mbP, sx * 1.045, py, pz, 0.095, 0.075, 0.125, am - Math.PI * 0.5, colCreamWarm, { groundY: 0.4 });
      }
      // Dark inner wheel well liner
      mbR.addBox(sx * 0.78, 0.78, Z_FRONT_AXLE, 0.42, 0.40, 0.92, colTire, { groundY: 0.3 });
    }

    // Cab front lower cowl + sculpted beveled nose (Z = 3.24..3.32)
    addParametricPatch(poolPaint, 16, 10, (u, v) => {
      const x = lerp(-1.05, 1.05, u);
      const y = lerp(0.84, 1.56, v);
      const cornerCurve = Math.pow(Math.abs(x) / 1.05, 3.0) * 0.14;
      const rakeZ = lerp(3.32, 3.24, v) - cornerCurve;
      return [x, y, rakeZ];
    }, (u, v) => {
      // Lower green & orange livery stripe across cab front
      if (v > 0.18 && v < 0.27) return colOrange;
      if (v >= 0.27 && v < 0.40) return colForest;
      return colCream;
    }, { groundY: 0.5, aoStrength: 0.26 });

    // Cab front upper roof cap & windshield header (above windshield Y=2.34..2.66)
    addParametricPatch(poolPaint, 16, 8, (u, v) => {
      const x = lerp(-1.01, 1.01, u);
      const y = lerp(2.34, 2.66, v);
      const cornerCurve = Math.pow(Math.abs(x) / 1.01, 2.6) * 0.12;
      const rakeZ = lerp(3.02, 2.74, v) - cornerCurve;
      return [x, y, rakeZ];
    }, colCream, { groundY: 1.5, aoStrength: 0.18 });

    // Cab roof panel (with subtle crown)
    addParametricPatch(poolPaint, 14, 12, (u, v) => {
      const x = lerp(-1.00, 1.00, u);
      const z = lerp(1.42, 2.74, v);
      const crown = (1 - Math.pow(x / 1.00, 2)) * 0.045;
      return [x, 2.65 + crown, z];
    }, colCream, { groundY: 1.8, aoStrength: 0.12 });

    // Cab back wall
    mbP.addBox(0, 1.80, 1.44, 2.04, 1.72, 0.08, colCream, { groundY: 0.8 });

    // Cab side door panels (left +X, right -X) below windows + B/A pillars
    for (const sx of [-1, 1]) {
      // Lower door slab
      mbP.addBox(sx * 1.03, 1.24, 2.24, 0.09, 0.72, 1.58, colCream, { groundY: 0.6 });
      // Side livery accent stripes (forest green + bright orange)
      mbG.addBox(sx * 1.079, 1.06, 2.24, 0.012, 0.13, 1.56, colForest, { groundY: 0.6 });
      mbG.addBox(sx * 1.081, 0.96, 2.24, 0.012, 0.065, 1.56, colOrange, { groundY: 0.6 });
      // B-pillar (rear door frame)
      mbP.addBox(sx * 1.00, 2.12, 1.53, 0.11, 1.06, 0.22, colCream, { groundY: 1.0 });
      // Slanted A-pillar framing windshield
      mbP.addTube([
        [sx * 0.99, 1.52, 3.16],
        [sx * 0.98, 1.94, 3.07],
        [sx * 0.95, 2.38, 2.94],
        [sx * 0.93, 2.64, 2.74],
      ], 0.056, 8, colCream, { groundY: 1.0 });
      // Upper door frame rail
      mbP.addBox(sx * 0.96, 2.61, 2.14, 0.09, 0.10, 1.24, colCream, { groundY: 1.5 });
      // Door seam accent line
      mbR.addBox(sx * 1.078, 1.24, 1.72, 0.008, 0.68, 0.012, colCharcoal, { groundY: 0.6 });
      mbR.addBox(sx * 1.078, 1.24, 2.86, 0.008, 0.68, 0.012, colCharcoal, { groundY: 0.6 });

      // Iconic commercial West-Coast twin-mirror brackets (reaching X = ±1.175 -> 2.35m width!)
      mbR.addTube([
        [sx * 1.04, 2.24, 2.72],
        [sx * 1.135, 2.24, 2.76],
        [sx * 1.135, 1.78, 2.76],
        [sx * 1.04, 1.78, 2.72],
      ], 0.014, 6, colCharcoal, { groundY: 1.2 });
      // Main tall mirror housing
      mbR.addBox(sx * 1.145, 2.07, 2.76, 0.055, 0.28, 0.17, colCharcoal, { groundY: 1.2 });
      // Lower wide-angle convex mirror
      mbR.addBox(sx * 1.145, 1.84, 2.76, 0.052, 0.12, 0.15, colCharcoal, { groundY: 1.2 });
      // Reflective mirror glass face (-Z facing driver)
      mbC.addBox(sx * 1.145, 2.07, 2.672, 0.036, 0.25, 0.008, colChrome, { groundY: 1.2 });
      mbC.addBox(sx * 1.145, 1.84, 2.682, 0.036, 0.095, 0.008, colChrome, { groundY: 1.2 });
    }

    // Front Chrome/Dark Grille (between headlamps)
    mbR.addBox(0, 1.08, 3.295, 1.26, 0.44, 0.05, colCharcoal, { groundY: 0.6 });
    for (let gy = 0; gy < 4; gy++) {
      mbC.addBox(0, 0.94 + gy * 0.092, 3.318, 1.18, 0.032, 0.032, colChrome, { groundY: 0.6 });
    }
    // Center emblem badge (warm orange & gold drop emblem, facing +Z)
    mbG.addSphere(0, 1.09, 3.332, 0.085, 0.085, 0.022, 10, 16, colOrange, { groundY: 0.6 });
    mbC.addSphere(0, 1.09, 3.326, 0.098, 0.098, 0.016, 10, 16, colChrome, { groundY: 0.6 });

    // Aerodynamic roof wind deflector / branding fairing (max height = 2.75m!)
    mbG.addBox(0, 2.675, 1.62, 1.82, 0.15, 0.72, colForest, { groundY: 2.0 });
    mbG.addBox(0, 2.68, 1.985, 1.48, 0.11, 0.03, colOrange, { groundY: 2.0 });
    // Two small amber-capped grab rails on roof deflector
    for (const sx of [-1, 1]) {
      mbC.addBox(sx * 0.88, 2.70, 1.56, 0.03, 0.04, 0.56, colChrome, { groundY: 2.0 });
    }

    // --- Cargo Bed & Multi-Tier Garrafón Bottle Rack ---
    // Main flatbed deck (Y = 0.92m)
    mbM.addBox(0, BED_Y - 0.045, (BED_Z_MIN + BED_Z_MAX) * 0.5, BED_HALF_W * 2, 0.09, BED_Z_MAX - BED_Z_MIN, colCharcoal, { groundY: 0.5 });
    // Forest-green side skirt rub-rails
    for (const sx of [-1, 1]) {
      mbG.addBox(sx * (BED_HALF_W + 0.015), BED_Y - 0.045, (BED_Z_MIN + BED_Z_MAX) * 0.5, 0.04, 0.13, BED_Z_MAX - BED_Z_MIN + 0.02, colForest, { groundY: 0.5 });
      mbG.addBox(sx * (BED_HALF_W + 0.038), BED_Y - 0.045, (BED_Z_MIN + BED_Z_MAX) * 0.5, 0.012, 0.048, BED_Z_MAX - BED_Z_MIN - 0.12, colOrange, { groundY: 0.5 });
    }

    // Front headboard bulkhead behind cab (Z = 1.28)
    mbG.addBox(0, 1.78, 1.27, BED_HALF_W * 2, 1.68, 0.06, colForest, { groundY: 0.9 });
    // Cream signboard inset panel with orange accent border
    mbP.addBox(0, 2.18, 1.23, 1.94, 0.62, 0.03, colCream, { groundY: 1.5 });
    mbG.addBox(0, 2.52, 1.22, 1.98, 0.06, 0.03, colOrange, { groundY: 1.5 });
    mbG.addBox(0, 1.84, 1.22, 1.98, 0.06, 0.03, colOrange, { groundY: 1.5 });

    // Central spine divider wall running down middle of cargo bed
    mbG.addBox(0, 1.74, -1.02, 0.08, 1.58, 4.54, colForestDark, { groundY: 0.9 });

    // Rear rack frame portal (Z = -3.28) with upper branding fascia
    mbG.addBox(0, 2.53, -3.28, BED_HALF_W * 2 + 0.04, 0.16, 0.09, colForest, { groundY: 1.8 });
    mbG.addBox(0, 2.53, -3.33, 1.92, 0.065, 0.02, colOrange, { groundY: 1.8 });
    mbG.addBox(0, 2.53, -1.02, BED_HALF_W * 2 + 0.04, 0.09, 4.62, colForestDark, { groundY: 1.8 });
    // Roof rack top canopy panels (thin ribbed cream canopy keeping garrafones shaded!)
    mbP.addBox(0, 2.61, -1.02, BED_HALF_W * 2 + 0.02, 0.045, 4.62, colCreamWarm, { groundY: 2.0 });
    for (let r = 0; r < 9; r++) {
      const rz = -3.10 + r * 0.52;
      mbG.addBox(0, 2.642, rz, BED_HALF_W * 2 - 0.04, 0.025, 0.06, colForest, { groundY: 2.0 });
    }

    // 4 Rack Bays along Z with sturdy forest-green stanchions
    const BAY_Z_POSTS = [-3.28, -2.14, -1.00, 0.14, 1.27];
    const SHELF_YS = [0.96, 1.50, 2.04];

    for (const pz of BAY_Z_POSTS) {
      for (const sx of [-1, 1]) {
        mbG.addBox(sx * (BED_HALF_W - 0.02), 1.74, pz, 0.065, 1.62, 0.065, colForest, { groundY: 0.9 });
      }
      // Internal transverse divider ribs
      for (const sy of SHELF_YS) {
        mbM.addBox(0, sy, pz, BED_HALF_W * 2 - 0.04, 0.038, 0.045, colSteel, { groundY: 0.9 });
      }
    }

    // Shelf decks (slightly recessed aluminum trays) & side retaining rails
    for (const sy of SHELF_YS) {
      for (const sx of [-1, 1]) {
        mbM.addBox(sx * 0.55, sy - 0.015, -1.01, 1.04, 0.032, 4.52, colAluminum, { groundY: 0.9 });
        // Side retention bar keeping garrafones locked in transit (orange safety rail!)
        mbG.addBox(sx * (BED_HALF_W - 0.02), sy + 0.14, -1.01, 0.03, 0.042, 4.50, colOrange, { groundY: 0.9 });
      }
    }

    // Corner side fold-down diagonal latches & rear step ladder
    for (const sx of [-1, 1]) {
      mbM.addBox(sx * 0.96, 0.56, -3.32, 0.04, 0.36, 0.04, colCharcoal, { groundY: 0.3 });
    }
    mbM.addBox(0.86, 0.56, -3.35, 0.42, 0.035, 0.14, colAluminum, { groundY: 0.3 });

    // Classic delivery hand truck ("Diablito") strapped neatly inside the rear rack!
    {
      const dx = -0.35;
      const dz = -3.33;
      for (const rx of [-0.17, 0.17]) {
        mbG.addTube([[dx + rx, 0.98, dz], [dx + rx, 2.15, dz]], 0.016, 6, colTerracotta, { groundY: 0.9 });
      }
      for (const ry of [1.15, 1.48, 1.82, 2.12]) {
        mbG.addTube([[dx - 0.17, ry, dz], [dx + 0.17, ry, dz]], 0.014, 6, colTerracotta, { groundY: 0.9 });
      }
      mbM.addBox(dx, 0.98, dz + 0.02, 0.40, 0.025, 0.18, colSteel, { groundY: 0.9 });
      for (const wx of [-0.21, 0.21]) {
        addLatheX(poolRubber, dx + wx, 1.04, dz - 0.02, [
          [-0.03, 0.03], [-0.035, 0.095], [0.035, 0.095], [0.03, 0.03],
        ], 12, colTire, { aoStrength: 0.2 });
      }
    }

    // --- 66 Lathed 20L Purified Water Garrafones (Centerpiece Detail!) ---
    // Profile in meters: base radius 0.132, ribbed body, shoulder taper, neck, collar lip
    const GARRAFON_PROFILE = [
      [0.128, 0.000],
      [0.135, 0.045],
      [0.126, 0.095],
      [0.135, 0.145],
      [0.126, 0.195],
      [0.135, 0.255],
      [0.131, 0.305],
      [0.098, 0.355],
      [0.048, 0.398],
      [0.038, 0.438],
      [0.044, 0.452],
    ];
    const CAP_PROFILE = [
      [0.046, 0.436],
      [0.047, 0.464],
      [0.041, 0.474],
    ];

    // 4 bays × 3 jugs per bay along Z = 12 slots per side per shelf × 2 sides × 3 shelves = 72 slots
    // Leave 6 realistic empty slots (mid-route delivery!) -> 66 detailed garrafones
    const emptySlots = new Set([
      "0_1_1_1", // shelf 0, right side, bay 1, pos 1
      "1_0_0_2",
      "2_1_3_0",
      "2_0_2_1",
      "1_1_2_2",
      "0_0_3_1",
    ]);

    let jugCount = 0;
    for (let sIdx = 0; sIdx < SHELF_YS.length; sIdx++) {
      const sy = SHELF_YS[sIdx] + 0.002;
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const sx = sideIdx === 0 ? 1 : -1;
        for (let bIdx = 0; bIdx < 4; bIdx++) {
          const z0 = BAY_Z_POSTS[bIdx] + 0.19;
          const z1 = BAY_Z_POSTS[bIdx + 1] - 0.19;
          for (let j = 0; j < 3; j++) {
            const slotKey = `${sIdx}_${sideIdx}_${bIdx}_${j}`;
            if (emptySlots.has(slotKey)) continue;

            const jz = lerp(z0, z1, j / 2);
            // Outer row sits cleanly near edge, visible from street
            const jxOuter = sx * 0.86;
            const tint = (jugCount % 3 === 0) ? colGlassTint2 : colGlassJade;
            addLatheY(poolJug, jxOuter, sy, jz, GARRAFON_PROFILE, 12, (seg) => {
              if (seg >= 7) return colGlassRim;
              return tint;
            }, { capBottom: true, capTop: false, aoStrength: 0.16 });

            // Cap + orange tamper-evident seal ring
            const capCol = (jugCount % 7 === 0) ? colTerracotta : (jugCount % 5 === 0) ? colOchre : colForest;
            addLatheY(poolGreen, jxOuter, sy, jz, CAP_PROFILE, 10, capCol, { capTop: true, aoStrength: 0.14 });
            addLatheY(poolGreen, jxOuter, sy, jz, [
              [0.049, 0.428],
              [0.049, 0.440],
            ], 10, colOrange, { aoStrength: 0.08 });

            // Carrying handle strap hint on shoulder
            mbG.addBox(jxOuter + sx * 0.068, sy + 0.34, jz, 0.018, 0.065, 0.075, colForestDark, { groundY: 0.9 });
            jugCount++;
          }
        }
      }
    }

    // Inner backdrop rows (simplified upright tanks inside rack so bed never looks hollow from oblique angles)
    for (let sIdx = 0; sIdx < SHELF_YS.length; sIdx++) {
      const sy = SHELF_YS[sIdx] + 0.002;
      for (const sx of [-1, 1]) {
        for (let bIdx = 0; bIdx < 4; bIdx++) {
          const zMid = (BAY_Z_POSTS[bIdx] + BAY_Z_POSTS[bIdx + 1]) * 0.5;
          for (const dz of [-0.30, 0.30]) {
            const mbInner = poolJug.get(120);
            mbInner.addCylinder(sx * 0.40, sy, zMid + dz, 0.132, 0.132, 0.34, 8, colGlassTint2, { groundY: 0.9 });
            mbInner.addCylinder(sx * 0.40, sy + 0.34, zMid + dz, 0.132, 0.045, 0.10, 8, colGlassRim, { groundY: 0.9 });
            mbG.addCylinder(sx * 0.40, sy + 0.44, zMid + dz, 0.046, 0.046, 0.032, 8, colForest, { groundY: 0.9 });
          }
        }
      }
    }

    nodeMap.set("Chassis_Body_Shell", scene.addNode({
      name: "Chassis_Body_Shell",
      mesh: grp.index,
      extras: { garrafonesOuterCount: jugCount },
    }));
  }

  // =========================================================================
  // 2. Cabin_Glazing_Trim
  //    Panoramic tinted windshield, rubber gasket, wipers, side door glass,
  //    rain visors, rear cab window, door handles.
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const poolGlass = createPrimPool(grp, matGlass, "cab_glazing");
    const poolTrim = createPrimPool(grp, matRubber, "cab_glazing_trim");
    const poolChrome = createPrimPool(grp, matChrome, "cab_glazing_chrome");

    const mbT = poolTrim.get(6000);
    const mbC = poolChrome.get(3000);

    // Panoramic curved front windshield
    addParametricPatch(poolGlass, 18, 10, (u, v) => {
      const x = lerp(-0.95, 0.95, u);
      const y = lerp(1.56, 2.36, v);
      const cornerCurve = Math.pow(Math.abs(x) / 0.95, 2.8) * 0.10;
      const z = lerp(3.22, 2.98, v) - cornerCurve;
      return [x, y, z];
    }, colWindowSmoke, { groundY: 1.5, aoStrength: 0.10 });

    // Rubber weatherstrip surround for windshield
    mbT.addBox(0, 1.55, 3.21, 1.94, 0.045, 0.055, colCharcoal, { groundY: 1.4 });
    mbT.addBox(0, 2.37, 2.98, 1.88, 0.045, 0.055, colCharcoal, { groundY: 1.4 });

    // Twin windshield wipers
    for (const wx of [-0.42, 0.34]) {
      mbT.addTube([
        [wx, 1.57, 3.245],
        [wx + 0.22, 1.78, 3.195],
        [wx + 0.44, 1.92, 3.155],
      ], 0.011, 6, colTire, { groundY: 1.5 });
      mbT.addBox(wx + 0.34, 1.86, 3.175, 0.48, 0.02, 0.018, colTire, { groundY: 1.5, yaw: 0.2 });
    }

    // Left & right door windows + rain visors + door handles
    for (const sx of [-1, 1]) {
      addParametricPatch(poolGlass, 10, 6, (u, v) => {
        const z = lerp(1.66, 2.96, u);
        const yBot = u > 0.65 ? lerp(1.58, 1.48, (u - 0.65) / 0.35) : 1.58;
        const yTop = lerp(2.50, 2.34, Math.max(0, (u - 0.55) / 0.45));
        const y = lerp(yBot, yTop, v);
        const x = sx * (1.01 - v * 0.05);
        return [x, y, z];
      }, colWindowSmoke, { groundY: 1.4, aoStrength: 0.12 });

      // Dark rain deflector visor above door glass
      mbT.addBox(sx * 1.005, 2.52, 2.18, 0.04, 0.065, 1.06, colCharcoal, { groundY: 1.5 });
      // Side exterior door handle
      mbC.addBox(sx * 1.088, 1.40, 1.82, 0.032, 0.055, 0.16, colCharcoal, { groundY: 1.0 });
      mbC.addBox(sx * 1.098, 1.40, 1.82, 0.015, 0.035, 0.12, colChrome, { groundY: 1.0 });
    }

    // Rear cab window
    addParametricPatch(poolGlass, 8, 4, (u, v) => {
      return [lerp(-0.68, 0.68, u), lerp(1.86, 2.34, v), 1.39];
    }, colWindowSmoke, { groundY: 1.4, aoStrength: 0.12 });
    mbT.addBox(0, 1.85, 1.40, 1.40, 0.035, 0.04, colCharcoal, { groundY: 1.4 });
    mbT.addBox(0, 2.35, 1.40, 1.40, 0.035, 0.04, colCharcoal, { groundY: 1.4 });

    nodeMap.set("Cabin_Glazing_Trim", scene.addNode({
      name: "Cabin_Glazing_Trim",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. Interior_Seats_Dash
  //    Driver seat + 2-person bench, headrests, dashboard with warm amber
  //    gauge binnacle, steering wheel, shifter, handbrake, rearview mirror.
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const poolInt = createPrimPool(grp, matInterior, "cab_interior");
    const poolMetal = createPrimPool(grp, matMetal, "cab_interior_metal");
    const poolAmber = createPrimPool(grp, matLampAmber, "cab_dash_gauges");

    const mbI = poolInt.get(8000);
    const mbM = poolMetal.get(3000);
    const mbA = poolAmber.get(1000);

    // Cab floor mat
    mbI.addBox(0, 1.02, 2.28, 1.84, 0.06, 1.56, colDashDark, { groundY: 0.9 });

    // Dashboard cowl & lower knee bolster
    mbI.addBox(0, 1.50, 2.94, 1.88, 0.34, 0.48, colDashDark, { groundY: 1.2 });
    mbI.addBox(0, 1.66, 2.86, 1.86, 0.10, 0.56, colCharcoal, { groundY: 1.2 });
    // Gauge cluster hood (driver side +X — Mexico is LHD, so driver sits on LEFT facing +Z?
    // Facing +Z (North/South forward): +X is vehicle's LEFT when standing inside looking forward!
    // Verify: forward = +Z, up = +Y => cross(up, forward) = (0,1,0)x(0,0,1) = (+1, 0, 0) = LEFT.
    // So +X = Driver (Left side), -X = Passenger (Right side). Matches WheelFL at +X!)
    mbI.addBox(0.52, 1.72, 2.84, 0.48, 0.16, 0.28, colCharcoal, { groundY: 1.2 });
    // Warm amber instrument dial accents (ZERO blue!)
    for (const gx of [0.40, 0.52, 0.64]) {
      mbA.addSphere(gx, 1.72, 2.695, 0.042, 0.042, 0.014, 8, 10, colAmber, { groundY: 1.2, aoStrength: 0.02 });
    }

    // Steering column & tilted wheel (+X left side)
    mbM.addTube([[0.52, 1.48, 2.92], [0.52, 1.64, 2.54]], 0.036, 8, colCharcoal, { groundY: 1.2 });
    const swCx = 0.52, swCy = 1.66, swCz = 2.50, swR = 0.21;
    const swPts = [];
    for (let i = 0; i <= 20; i++) {
      const a = (TAU * i) / 20;
      const ly = swR * Math.sin(a);
      const lz = 0;
      const tilt = 0.52;
      swPts.push([
        swCx + swR * Math.cos(a),
        swCy + ly * Math.cos(tilt) - lz * Math.sin(tilt),
        swCz + ly * Math.sin(tilt) + lz * Math.cos(tilt),
      ]);
    }
    mbI.addTube(swPts, 0.022, 7, colTire, { groundY: 1.4 });
    // Spokes + hub
    mbI.addCylinder(swCx, swCy - 0.02, swCz, 0.058, 0.058, 0.04, 10, colCharcoal);
    for (const sa of [0, Math.PI * 0.75, -Math.PI * 0.75]) {
      mbM.addTube([
        [swCx, swCy, swCz],
        [swCx + Math.sin(sa) * 0.19, swCy - Math.cos(sa) * 0.14, swCz - Math.cos(sa) * 0.08],
      ], 0.015, 6, colSteel, { groundY: 1.4 });
    }

    // Driver bucket seat (+X = 0.52)
    mbI.addBox(0.52, 1.22, 2.02, 0.52, 0.16, 0.50, colInteriorTan, { groundY: 1.0 });
    addTiltedBoxX(mbI, 0.52, 1.62, 1.76, 0.50, 0.68, 0.14, -0.18, colInteriorTan, { groundY: 1.2 });
    mbI.addBox(0.52, 2.04, 1.69, 0.28, 0.18, 0.11, colDashDark, { groundY: 1.5 });
    mbM.addBox(0.52, 1.10, 2.02, 0.42, 0.14, 0.40, colCharcoal, { groundY: 1.0 });

    // Passenger 2-person bench seat (-X = -0.38)
    mbI.addBox(-0.36, 1.22, 2.02, 0.96, 0.16, 0.50, colInteriorTan, { groundY: 1.0 });
    addTiltedBoxX(mbI, -0.36, 1.62, 1.76, 0.94, 0.66, 0.14, -0.16, colInteriorTan, { groundY: 1.2 });
    for (const hx of [-0.62, -0.10]) {
      mbI.addBox(hx, 2.02, 1.69, 0.26, 0.17, 0.11, colDashDark, { groundY: 1.5 });
    }
    mbM.addBox(-0.36, 1.10, 2.02, 0.84, 0.14, 0.40, colCharcoal, { groundY: 1.0 });

    // Gear shifter & parking brake lever
    mbM.addTube([[0.12, 1.06, 2.38], [0.16, 1.48, 2.48]], 0.014, 6, colSteel, { groundY: 1.0 });
    mbI.addSphere(0.16, 1.51, 2.485, 0.032, 0.038, 0.032, 8, 8, colCharcoal, { groundY: 1.2 });
    mbM.addTube([[0.12, 1.06, 1.98], [0.12, 1.26, 1.84]], 0.012, 6, colCharcoal, { groundY: 1.0 });

    // Sun visors & interior rearview mirror
    for (const vx of [-0.46, 0.46]) {
      mbI.addBox(vx, 2.42, 2.84, 0.52, 0.03, 0.18, colDashDark, { groundY: 1.8 });
    }
    mbI.addBox(0, 2.30, 2.86, 0.22, 0.07, 0.04, colCharcoal, { groundY: 1.8 });

    nodeMap.set("Interior_Seats_Dash", scene.addNode({
      name: "Interior_Seats_Dash",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4-7. Separate Wheel Assemblies: WheelFL, WheelFR, WheelRL, WheelRR
  //      All tires rest cleanly at Y = 0.0000!
  //      Front: single commercial tire + steel rim + 6 lugs + ventilated rotor
  //      Rear:  authentic dual-wheel (dually) commercial axle assembly!
  // =========================================================================
  const buildCommercialWheel = (nodeName, wx, wz, isLeft, isDual) => {
    const grp = scene.createMeshGroup(nodeName);
    const poolTire = createPrimPool(grp, matRubber, `${nodeName}_tire`);
    const poolRim = createPrimPool(grp, matMetal, `${nodeName}_rim`);
    const poolChrome = createPrimPool(grp, matChrome, `${nodeName}_chrome`);

    const dir = isLeft ? 1 : -1;

    const addSingleTireMesh = (cxOffset, tireHalfW) => {
      // Exact outer radius = R_TIRE (0.43m) so minY = cy - R_TIRE = 0.0000!
      const tireProfile = [
        [-tireHalfW * 0.86, 0.225],
        [-tireHalfW * 0.98, 0.275],
        [-tireHalfW, 0.340],
        [-tireHalfW * 0.96, 0.398],
        [-tireHalfW * 0.82, 0.422],
        [-tireHalfW * 0.48, R_TIRE],
        [tireHalfW * 0.48, R_TIRE],
        [tireHalfW * 0.82, 0.422],
        [tireHalfW * 0.96, 0.398],
        [tireHalfW, 0.340],
        [tireHalfW * 0.98, 0.275],
        [tireHalfW * 0.86, 0.225],
      ];
      addLatheX(poolTire, wx + cxOffset, R_TIRE, wz, tireProfile, 30, (s) => {
        if (s >= 4 && s <= 6) return colTire;
        return colCharcoal;
      }, { aoStrength: 0.26 });

      // Commercial circumferential tread rib lugs (inset inside R_TIRE so minY stays 0.0000!)
      const mbT = poolTire.get(2800);
      const nTreads = 26;
      for (let i = 0; i < nTreads; i++) {
        const a = (TAU * i) / nTreads;
        const rLug = R_TIRE - 0.014;
        const ry = R_TIRE + rLug * Math.sin(a);
        const rz = wz + rLug * Math.cos(a);
        addTiltedBoxX(mbT, wx + cxOffset, ry, rz, tireHalfW * 1.44, 0.010, 0.044, -a, colTire, { groundY: 0.05 });
      }
    };

    if (!isDual) {
      // Single front commercial tire
      addSingleTireMesh(0, 0.118);

      // Stamped steel rim with deep dish
      const rimProfile = [
        [-0.08 * dir, 0.23],
        [0.02 * dir, 0.23],
        [0.04 * dir, 0.19],
        [0.095 * dir, 0.19],
        [0.095 * dir, 0.23],
      ];
      addLatheX(poolRim, wx, R_TIRE, wz, isLeft ? rimProfile : rimProfile.slice().reverse(), 24, colAluminum, { aoStrength: 0.18 });
      // Outer steel lip ring
      const mbC = poolChrome.get(1600);
      addLatheX(poolChrome, wx + dir * 0.088, R_TIRE, wz, [
        [-0.012, 0.228], [0.012, 0.228], [0.012, 0.242], [-0.012, 0.242],
      ], 24, colChrome, { aoStrength: 0.14 });
      // Hub cap + 6 lug nuts
      addLatheX(poolChrome, wx + dir * 0.055, R_TIRE, wz, [
        [-0.02, 0.06], [0.045, 0.06], [0.052, 0.048], [0.052, 0.01],
      ], 14, colChrome, { aoStrength: 0.14 });
      for (let k = 0; k < 6; k++) {
        const a = (TAU * k) / 6;
        mbC.addBox(wx + dir * 0.082, R_TIRE + 0.12 * Math.sin(a), wz + 0.12 * Math.cos(a), 0.028, 0.022, 0.022, colChrome, { groundY: 0.1 });
      }
      // Ventilated brake rotor & caliper behind rim
      addLatheX(poolRim, wx - dir * 0.032, R_TIRE, wz, [
        [-0.022, 0.06], [-0.022, 0.165], [0.008, 0.165], [0.008, 0.06],
      ], 20, colSteel, { aoStrength: 0.24 });
      mbC.addBox(wx - dir * 0.03, R_TIRE + 0.135, wz + 0.08, 0.06, 0.09, 0.09, colTerracotta, { groundY: 0.1 });
    } else {
      // Rear dual-wheel (dually) commercial assembly
      addSingleTireMesh(dir * 0.138, 0.112);  // Outer tire
      addSingleTireMesh(-dir * 0.138, 0.112); // Inner tire

      // Deep-dish dual steel rim + inner flange
      addLatheX(poolRim, wx + dir * 0.135, R_TIRE, wz, [
        [-0.06, 0.228], [0.06, 0.228], [0.075, 0.18], [-0.04, 0.18],
      ], 24, colAluminum, { aoStrength: 0.20 });
      addLatheX(poolRim, wx - dir * 0.135, R_TIRE, wz, [
        [-0.06, 0.228], [0.06, 0.228],
      ], 22, colSteel, { aoStrength: 0.24 });

      // Heavy central axle flange + 8 lug bolts
      const mbC = poolChrome.get(2200);
      addLatheX(poolChrome, wx + dir * 0.11, R_TIRE, wz, [
        [-0.04, 0.085], [0.095, 0.085], [0.105, 0.065], [0.105, 0.01],
      ], 16, colCharcoal, { aoStrength: 0.18 });
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8;
        mbC.addBox(wx + dir * 0.135, R_TIRE + 0.135 * Math.sin(a), wz + 0.135 * Math.cos(a), 0.036, 0.022, 0.022, colChrome, { groundY: 0.1 });
      }
      // Rear brake drum housing
      addLatheX(poolRim, wx - dir * 0.05, R_TIRE, wz, [
        [-0.085, 0.07], [-0.085, 0.195], [0.045, 0.195], [0.045, 0.07],
      ], 20, colCharcoal, { aoStrength: 0.28 });
    }

    nodeMap.set(nodeName, scene.addNode({
      name: nodeName,
      mesh: grp.index,
      extras: { axleCenter: [wx, R_TIRE, wz], isDual },
    }));
  };

  buildCommercialWheel("WheelFL", X_FRONT_TRACK, Z_FRONT_AXLE, true, false);
  buildCommercialWheel("WheelFR", -X_FRONT_TRACK, Z_FRONT_AXLE, false, false);
  buildCommercialWheel("WheelRL", X_REAR_DUAL_CENTER, Z_REAR_AXLE, true, true);
  buildCommercialWheel("WheelRR", -X_REAR_DUAL_CENTER, Z_REAR_AXLE, false, true);

  // =========================================================================
  // 8. Headlights_Taillights_Bumper
  //    Heavy-duty commercial front bumper with tow hooks & fog lamps,
  //    stacked warm halogen headlamps, amber turn signals, cab roof amber
  //    clearance markers, side marker lamps, rear steel underride bumper
  //    with chevron reflectors, and dual rear taillight clusters.
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const poolMetal = createPrimPool(grp, matMetal, "bumpers_metal");
    const poolWarm = createPrimPool(grp, matLampWarm, "lamps_halogen");
    const poolAmber = createPrimPool(grp, matLampAmber, "lamps_amber");
    const poolRuby = createPrimPool(grp, matLampRuby, "lamps_ruby");
    const poolPaint = createPrimPool(grp, matLiveryGreen, "bumper_livery");

    const mbM = poolMetal.get(5000);
    const mbW = poolWarm.get(3000);
    const mbA = poolAmber.get(3000);
    const mbR = poolRuby.get(3000);
    const mbG = poolPaint.get(2000);

    // --- Front Commercial Steel Bumper (max +Z = 3.45m!) ---
    mbM.addBox(0, 0.67, 3.30, 2.22, 0.34, 0.28, colCharcoal, { groundY: 0.35 });
    // Center lower air intake / step valance
    mbM.addBox(0, 0.64, 3.42, 0.92, 0.14, 0.04, colSteel, { groundY: 0.35 });
    // Bright orange corner visibility bands on front bumper
    for (const sx of [-1, 1]) {
      mbG.addBox(sx * 0.96, 0.68, 3.438, 0.28, 0.085, 0.015, colOrange, { groundY: 0.35 });
      // Fog lamp recesses (facing +Z)
      mbW.addSphere(sx * 0.78, 0.63, 3.438, 0.052, 0.052, 0.018, 8, 12, colHalogen, { groundY: 0.35, aoStrength: 0.02 });
      // Heavy steel tow hook
      mbM.addBox(sx * 0.44, 0.56, 3.41, 0.05, 0.07, 0.07, colTerracotta, { groundY: 0.35 });
    }
    // Front license plate bracket (neutral label, no private info)
    mbM.addBox(0, 0.66, 3.442, 0.32, 0.16, 0.015, colCream, { groundY: 0.35 });

    // --- Stacked Front Halogen Headlamps & Amber Turn Signals ---
    for (const sx of [-1, 1]) {
      // Headlamp housing bezel
      mbM.addBox(sx * 0.80, 1.07, 3.29, 0.30, 0.38, 0.06, colCharcoal, { groundY: 0.8 });
      // Main warm halogen reflector beam
      mbW.addBox(sx * 0.80, 1.13, 3.324, 0.24, 0.16, 0.025, colHalogen, { groundY: 0.8, aoStrength: 0.02 });
      // Lower amber turn signal / park lamp
      mbA.addBox(sx * 0.80, 0.95, 3.324, 0.24, 0.085, 0.025, colAmber, { groundY: 0.8, aoStrength: 0.02 });
      // Side wrap-around corner amber indicator
      mbA.addBox(sx * 0.975, 1.02, 3.23, 0.04, 0.14, 0.12, colAmber, { groundY: 0.8, aoStrength: 0.02 });
    }

    // --- Cab Roof Amber Clearance Marker Lights ---
    for (const mx of [-0.72, -0.22, 0, 0.22, 0.72]) {
      mbA.addBox(mx, 2.665, 2.74, 0.075, 0.036, 0.045, colAmber, { groundY: 2.0, aoStrength: 0.02 });
    }

    // --- Side Amber Marker Lamps along Cargo Bed Rub-Rail ---
    for (const sx of [-1, 1]) {
      for (const mz of [-2.85, -1.02, 0.82]) {
        mbA.addBox(sx * (BED_HALF_W + 0.042), BED_Y - 0.045, mz, 0.018, 0.048, 0.095, colAmber, { groundY: 0.6, aoStrength: 0.02 });
      }
      // Rear corner ruby marker
      mbR.addBox(sx * (BED_HALF_W + 0.038), BED_Y - 0.045, -3.26, 0.018, 0.048, 0.085, colRuby, { groundY: 0.6, aoStrength: 0.02 });
    }

    // --- Rear Steel Underride Bumper (min -Z = -3.45m!) ---
    mbM.addBox(0, 0.66, -3.39, 2.18, 0.18, 0.12, colCharcoal, { groundY: 0.4 });
    // High-vis alternating ruby & cream reflective chevron tape
    for (let c = 0; c < 9; c++) {
      const cx = -0.88 + c * 0.22;
      if (c % 2 === 0) {
        mbR.addBox(cx, 0.66, -3.455, 0.19, 0.065, 0.012, colRuby, { groundY: 0.4, aoStrength: 0.02 });
      } else {
        mbW.addBox(cx, 0.66, -3.455, 0.19, 0.065, 0.012, colReverse, { groundY: 0.4, aoStrength: 0.02 });
      }
    }
    // Rear license plate holder
    mbM.addBox(0, 0.78, -3.38, 0.34, 0.17, 0.02, colCream, { groundY: 0.4 });

    // --- Dual Rear Taillight Clusters ---
    for (const sx of [-1, 1]) {
      mbM.addBox(sx * 0.74, 0.80, -3.33, 0.44, 0.14, 0.05, colCharcoal, { groundY: 0.5 });
      // Ruby brake/tail
      mbR.addBox(sx * 0.86, 0.80, -3.36, 0.14, 0.10, 0.02, colRuby, { groundY: 0.5, aoStrength: 0.02 });
      // Amber turn signal
      mbA.addBox(sx * 0.72, 0.80, -3.36, 0.11, 0.10, 0.02, colAmber, { groundY: 0.5, aoStrength: 0.02 });
      // Warm reverse lamp
      mbW.addBox(sx * 0.59, 0.80, -3.36, 0.10, 0.10, 0.02, colReverse, { groundY: 0.5, aoStrength: 0.02 });
    }

    nodeMap.set("Headlights_Taillights_Bumper", scene.addNode({
      name: "Headlights_Taillights_Bumper",
      mesh: grp.index,
    }));
  }

  // Assemble root strictly using entry.requiredParts (no duplicate root!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childPartNames = entry.requiredParts.filter((p) => p !== rootName);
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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childPartNames],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildV54();
