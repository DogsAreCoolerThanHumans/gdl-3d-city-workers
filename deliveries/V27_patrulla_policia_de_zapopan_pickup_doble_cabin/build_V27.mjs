#!/usr/bin/env node
/**
 * Wave-5 Vehicle Shard Builder: V27
 * Patrulla Policia de Zapopan Pickup Doble Cabina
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
const SHARD_ID = "V27";
const BUILDER_NAME = "build_V27.mjs";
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

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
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
 * Add a box rotated around X (pitch), then Y (yaw), centered at (cx, cy, cz).
 */
function addPitchBox(mb, cx, cy, cz, sx, sy, sz, pitchRad, rgba, opts = {}) {
  const cp = Math.cos(pitchRad);
  const sp = Math.sin(pitchRad);
  const yaw = opts.yaw ?? 0.0;
  const cyw = Math.cos(yaw);
  const syw = Math.sin(yaw);
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;

  const xf = (lx, ly, lz) => {
    const py = ly * cp - lz * sp;
    const pz = ly * sp + lz * cp;
    return [
      cx + lx * cyw + pz * syw,
      cy + py,
      cz - lx * syw + pz * cyw,
    ];
  };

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

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.24;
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 0.85));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.25, 1.06));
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

/**
 * Lathe revolved around the X axis, centered at (cx, cy, cz).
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
    if (segLen < 1e-7) continue;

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
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.55, 0.22, 1.0), 0.34, 1.04);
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
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.55, 0.22, 1.0), 0.34, 1.04);
      mb.addVertex(
        cx + xo1, y, z,
        nxBase, nrBase * sa, nrBase * ca,
        i / nSeg, (s + 1) / profile.length,
        shadeColor(baseCol, f)
      );
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (!flip) {
        if (deg0) mb.addTriangle(start0 + i, start1 + i, start1 + i + 1);
        else if (deg1) mb.addTriangle(start0 + i, start1 + i, start0 + i + 1);
        else mb.addQuad(start0 + i, start1 + i, start1 + i + 1, start0 + i + 1);
      } else {
        if (deg0) mb.addTriangle(start0 + i, start1 + i + 1, start1 + i);
        else if (deg1) mb.addTriangle(start0 + i, start0 + i + 1, start1 + i);
        else mb.addQuad(start0 + i, start0 + i + 1, start1 + i + 1, start1 + i);
      }
    }
  }
}

/**
 * Add a cylinder oriented along the X axis from x0 to x1 at (cy, cz).
 */
function addCylX(pool, x0, x1, cy, cz, r, segs, rgba, opts = {}) {
  const half = (x1 - x0) * 0.5;
  const cx = (x0 + x1) * 0.5;
  const profile = opts.cap === false
    ? [[-half, r], [half, r]]
    : [[-half, 0.0001], [-half, r], [half, r], [half, 0.0001]];
  addLatheX(pool, cx, cy, cz, profile, segs, rgba, opts);
}

/**
 * Add an arched wheel-well fender flare centered at wheel (cx, cy, cz).
 */
function addFenderFlare(pool, sideSign, cz, rInner, rOuter, widthX, thickness, rgba) {
  const nArc = 24;
  const aStart = -0.14;
  const aEnd = Math.PI + 0.14;
  const xBase = sideSign * 0.915;
  const xTip = sideSign * (0.915 + widthX);

  // Outer sculpted arch band
  addParametricPatch(
    pool,
    nArc,
    5,
    (u, v) => {
      const a = lerp(aStart, aEnd, u);
      const rad = lerp(rInner, rOuter, v);
      const bulge = Math.sin(v * Math.PI) * 0.028;
      const x = lerp(xTip, xBase, v) + sideSign * bulge;
      const y = 0.415 + rad * Math.sin(a);
      const z = cz + rad * Math.cos(a);
      return [x, Math.max(0.32, y), z];
    },
    () => rgba,
    { flip: sideSign > 0, aoStrength: 0.24 }
  );

  // Inner lip return
  addParametricPatch(
    pool,
    nArc,
    2,
    (u, v) => {
      const a = lerp(aStart, aEnd, u);
      const rad = rInner;
      const x = lerp(xBase - sideSign * thickness, xTip, v);
      const y = 0.415 + rad * Math.sin(a);
      const z = cz + rad * Math.cos(a);
      return [x, Math.max(0.32, y), z];
    },
    () => shadeColor(rgba, 0.85),
    { flip: sideSign < 0, aoStrength: 0.30 }
  );
}

/**
 * Add a radial torus-like ring oriented in the YZ plane (centered at cx, cy, cz).
 */
function addWheelRing(pool, cx, cy, cz, rMajor, rMinor, nMajor, nMinor, rgba, opts = {}) {
  const mb = pool.get((nMajor + 1) * (nMinor + 1));
  const ids = new Int32Array((nMajor + 1) * (nMinor + 1));
  const aoStr = opts.aoStrength ?? 0.20;
  for (let i = 0; i <= nMajor; i++) {
    const a = (TAU * i) / nMajor;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let j = 0; j <= nMinor; j++) {
      const b = (TAU * j) / nMinor;
      const cb = Math.cos(b);
      const sb = Math.sin(b);
      const rad = rMajor + rMinor * cb;
      const x = cx + rMinor * sb;
      const y = cy + rad * sa;
      const z = cz + rad * ca;
      const nx = sb;
      const ny = cb * sa;
      const nz = cb * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.55, 0.25, 1.0), 0.38, 1.04);
      ids[i * (nMinor + 1) + j] = mb.addVertex(
        x, y, z, nx, ny, nz,
        i / nMajor, j / nMinor,
        shadeColor(rgba, f)
      );
    }
  }
  const stride = nMinor + 1;
  for (let i = 0; i < nMajor; i++) {
    for (let j = 0; j < nMinor; j++) {
      const a = ids[i * stride + j];
      const b = ids[(i + 1) * stride + j];
      const c = ids[(i + 1) * stride + j + 1];
      const d = ids[i * stride + j + 1];
      mb.addQuad(a, b, c, d);
    }
  }
}

/**
 * Add a spoke connecting inner radius to outer radius at angle a around X axis.
 */
function addSpokeBox(mb, cx, cy, cz, r0, r1, widthTan, thickX, angle, rgba, opts = {}) {
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const rMid = (r0 + r1) * 0.5;
  const len = r1 - r0;
  const y = cy + rMid * sa;
  const z = cz + rMid * ca;
  // Local axes: X = axle, Y = radial(0, sa, ca), Z = tangent(0, ca, -sa)
  const hx = thickX * 0.5;
  const hr = len * 0.5;
  const ht = widthTan * 0.5;
  const xf = (lx, lr, lt) => [
    cx + lx,
    y + lr * sa + lt * ca,
    z + lr * ca - lt * sa,
  ];
  const v000 = xf(-hx, -hr, -ht);
  const v100 = xf(hx, -hr, -ht);
  const v110 = xf(hx, hr, -ht);
  const v010 = xf(-hx, hr, -ht);
  const v001 = xf(-hx, -hr, ht);
  const v101 = xf(hx, -hr, ht);
  const v111 = xf(hx, hr, ht);
  const v011 = xf(-hx, hr, ht);
  mb.addFlatQuad(v001, v101, v111, v011, rgba, opts);
  mb.addFlatQuad(v100, v000, v010, v110, rgba, opts);
  mb.addFlatQuad(v101, v100, v110, v111, rgba, opts);
  mb.addFlatQuad(v000, v001, v011, v010, rgba, opts);
  mb.addFlatQuad(v011, v111, v110, v010, rgba, opts);
  mb.addFlatQuad(v000, v100, v101, v001, rgba, opts);
}

function buildV27() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V27_Patrulla_Policia_Zapopan_Pickup");

  // Strictly Zero-Blue OLED-safe Warm Zapopan Police Palette
  const colWhite = hexToLinear("#F2EFEA");     // Warm patrol off-white
  const colWhiteShade = shadeColor(colWhite, 0.90);
  const colEmerald = hexToLinear("#2D6A4F");   // Zapopan police forest emerald
  const colEmeraldDark = shadeColor(colEmerald, 0.72);
  const colCrimson = hexToLinear("#C83226");   // Emergency red lightbar & taillights
  const colAmber = hexToLinear("#FFB74D");     // Warm amber beacons & DRLs
  const colOrange = hexToLinear("#FF6B00");    // Safety orange chevrons & warning pods
  const colBrass = hexToLinear("#D8914E");     // Bronze/brass badges, trim, tow hooks
  const colCharcoal = hexToLinear("#2E2C2A");  // Dark rubber, steel racks, flares, bedliner
  const colSteel = shadeColor(hexToLinear("#5C5752"), 1.0); // Warm gunmetal alloy / frame
  const colAluminum = hexToLinear("#C9C2B8");  // Warm brushed aluminum / rotors / grille
  const colHalogen = hexToLinear("#FFF1D6");   // Warm incandescent headlight lens
  const colInterior = hexToLinear("#3B3732");  // Warm charcoal cab upholstery
  const colSeatTrim = hexToLinear("#4D4740");  // Lighter woven bolster tone
  const colGlass = hexToLinear("#2E2A25", 0.56); // Warm smoked bronze glass

  // PBR Materials
  const matBodyPaint = scene.addMaterial("Pintura_Patrulla_Zapopan_Blanco_Verde", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.28,
    doubleSided: true,
  });
  const matTacticalMetal = scene.addMaterial("Acero_Tactico_Chasis_Defensas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.64,
    roughnessFactor: 0.42,
    doubleSided: true,
  });
  const matRubberMatte = scene.addMaterial("Caucho_Llantas_Y_Batea_Mate", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.84,
    doubleSided: true,
  });
  const matBrushedAlloy = scene.addMaterial("Aluminio_Rines_Rotores_Y_Parrilla", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.24,
    doubleSided: true,
  });
  const matGlass = scene.addMaterial("Cristal_Polarizado_Bronce_Cabina", {
    baseColorFactor: [1, 1, 1, 0.58],
    metallicFactor: 0.14,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matInterior = scene.addMaterial("Interior_Tapiceria_Y_Tablero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matEmissiveWarm = scene.addMaterial("Baliza_Rojo_Ambar_Y_Faros_Calidos", {
    baseColorFactor: [1, 1, 1, 1],
    emissiveFactor: [0.68, 0.34, 0.12],
    metallicFactor: 0.10,
    roughnessFactor: 0.18,
    doubleSided: true,
  });

  // Core vehicle dimensions (matching 2.05 x 1.98 x 5.45m)
  const WHEEL_RADIUS = 0.415;
  const TIRE_WIDTH = 0.275;
  const X_TRACK_HALF = 0.845;
  const Z_FRONT_AXLE = 1.72;
  const Z_REAR_AXLE = -1.66;
  const HALF_BODY_W = 0.915;

  const nodeMap = new Map();

  // =========================================================================
  // 1. Chassis_Body_Shell
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const poolBody = createPrimPool(grp, matBodyPaint, "zapopan_body_shell");
    const poolMetal = createPrimPool(grp, matTacticalMetal, "zapopan_frame_rollbar");
    const poolRubber = createPrimPool(grp, matRubberMatte, "zapopan_bedliner_flares");
    const poolAlloy = createPrimPool(grp, matBrushedAlloy, "zapopan_emblems_trim");
    const poolEmissive = createPrimPool(grp, matEmissiveWarm, "zapopan_roof_lightbar");

    const mbFrame = poolMetal.get(8000);
    const mbBody = poolBody.get(8000);
    const mbRub = poolRubber.get(6000);
    const mbAlloy = poolAlloy.get(4000);
    const mbGlow = poolEmissive.get(4000);

    // --- Ladder frame rails & crossmembers ---
    for (const sx of [-1, 1]) {
      mbFrame.addBox(sx * 0.42, 0.39, 0.0, 0.095, 0.135, 4.78, colCharcoal, { groundY: 0.0 });
      // Side step / running board heavy steel brackets
      for (const bz of [-0.52, 0.05, 0.62]) {
        mbFrame.addBox(sx * 0.68, 0.33, bz, 0.42, 0.045, 0.06, colSteel, { groundY: 0.0 });
      }
      // Tubular side step / rock slider
      mbFrame.addTube(
        [
          [sx * 0.90, 0.33, -0.78],
          [sx * 0.945, 0.33, -0.66],
          [sx * 0.945, 0.33, 0.72],
          [sx * 0.90, 0.33, 0.84],
        ],
        0.036,
        10,
        colCharcoal,
        { groundY: 0.0 }
      );
      // Anti-slip step tread deck
      mbRub.addBox(sx * 0.925, 0.365, 0.03, 0.13, 0.022, 1.38, colSteel, { groundY: 0.0 });
      for (let k = 0; k < 10; k++) {
        mbRub.addBox(sx * 0.925, 0.379, -0.58 + k * 0.135, 0.115, 0.008, 0.028, colCharcoal, { groundY: 0.0 });
      }
      // Rear leaf springs
      mbFrame.addBox(sx * 0.60, 0.40, Z_REAR_AXLE, 0.065, 0.055, 1.12, colSteel, { groundY: 0.0 });
      // Front upper/lower control arm blocks
      mbFrame.addBox(sx * 0.56, 0.38, Z_FRONT_AXLE, 0.34, 0.06, 0.24, colSteel, { groundY: 0.0 });
      mbFrame.addBox(sx * 0.64, 0.48, Z_FRONT_AXLE, 0.22, 0.05, 0.18, colSteel, { groundY: 0.0 });
    }
    for (const cz of [-2.25, -1.55, -0.78, 0.0, 0.82, 1.55, 2.25]) {
      mbFrame.addBox(0, 0.39, cz, 0.92, 0.11, 0.09, colCharcoal, { groundY: 0.0 });
    }
    // Front underbody skid plate
    addPitchBox(mbAlloy, 0, 0.32, 2.15, 0.78, 0.03, 0.68, -0.26, colSteel, { groundY: 0.0 });
    // Rear solid axle tube + differential pumpkin + driveshaft
    addCylX(poolMetal, -0.78, 0.78, WHEEL_RADIUS, Z_REAR_AXLE, 0.058, 16, colCharcoal);
    mbFrame.addSphere(0, WHEEL_RADIUS, Z_REAR_AXLE, 0.16, 0.16, 0.17, 12, 16, colCharcoal, { groundY: 0.0 });
    mbFrame.addTube([[0, 0.41, 0.65], [0, 0.41, Z_REAR_AXLE + 0.12]], 0.046, 12, colSteel, { groundY: 0.0 });
    // Exhaust pipe & muffler exiting rear right (-X)
    mbFrame.addBox(-0.28, 0.37, -0.55, 0.22, 0.14, 0.62, colSteel, { groundY: 0.0 });
    mbFrame.addTube(
      [
        [-0.28, 0.37, -0.85],
        [-0.36, 0.38, -1.35],
        [-0.58, 0.44, -1.90],
        [-0.74, 0.39, -2.28],
        [-0.86, 0.36, -2.42],
      ],
      0.034,
      10,
      colSteel,
      { groundY: 0.0 }
    );

    // --- Wheel well inner liners (keep dark background behind tires) ---
    for (const sx of [-1, 1]) {
      for (const wz of [Z_FRONT_AXLE, Z_REAR_AXLE]) {
        mbRub.addBox(sx * 0.65, 0.66, wz, 0.05, 0.56, 0.96, colCharcoal, { groundY: 0.0 });
        // Upper wheel arch shroud
        mbRub.addBox(sx * 0.78, 0.89, wz, 0.28, 0.05, 0.92, colCharcoal, { groundY: 0.0 });
      }
      // Sculpted fender flares
      addFenderFlare(poolRubber, sx, Z_FRONT_AXLE, 0.475, 0.545, 0.088, 0.04, colCharcoal);
      addFenderFlare(poolRubber, sx, Z_REAR_AXLE, 0.475, 0.545, 0.088, 0.04, colCharcoal);
    }

    // --- Smooth sculpted lower side body panels (left & right) ---
    const sideColorFn = (u, v, p) => {
      const y = p[1];
      const z = p[2];
      // Lower tactical charcoal rocker skirt
      if (y < 0.58) return colCharcoal;
      // Zapopan forest green horizontal patrol band on doors & rear bed
      if (y >= 0.68 && y <= 0.88 && z > -2.35 && z < 1.35) return colEmerald;
      // Thin safety orange/amber high-vis pinstripe above green band
      if (y > 0.88 && y <= 0.915 && z > -2.35 && z < 1.35) return colOrange;
      // Warm patrol off-white upper shoulder
      return colWhite;
    };

    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolBody,
        40,
        14,
        (u, v) => {
          const z = lerp(-2.52, 2.40, u);
          // Arch cutouts around front & rear axles
          const df = Math.abs(z - Z_FRONT_AXLE);
          const dr = Math.abs(z - Z_REAR_AXLE);
          let yBottom = 0.46;
          if (df < 0.48) {
            yBottom = Math.max(yBottom, 0.415 + Math.sqrt(Math.max(0, 0.48 * 0.48 - df * df)));
          }
          if (dr < 0.48) {
            yBottom = Math.max(yBottom, 0.415 + Math.sqrt(Math.max(0, 0.48 * 0.48 - dr * dr)));
          }
          const yTop = z > 1.15 ? lerp(1.13, 1.01, smoothstep(1.15, 2.40, z)) : 1.14;
          const y = lerp(yBottom, yTop, v);
          // Subtle tumblehome + muscular shoulder bulge
          const bulge = Math.sin(v * Math.PI) * 0.042;
          const taper = smoothstep(2.05, 2.42, z) * 0.065 + smoothstep(-2.22, -2.54, z) * 0.045;
          const x = sx * (HALF_BODY_W + bulge - taper);
          return [x, y, z];
        },
        sideColorFn,
        { flip: sx > 0, aoStrength: 0.24 }
      );

      // Door panel seam lines & sculpted handles (4 doors)
      for (const sz of [1.05, 0.14, -0.58]) {
        mbRub.addBox(sx * (HALF_BODY_W + 0.040), 0.82, sz, 0.012, 0.60, 0.014, colCharcoal, { groundY: 0.0 });
      }
      for (const hz of [0.34, -0.34]) {
        mbRub.addBox(sx * (HALF_BODY_W + 0.044), 1.01, hz, 0.022, 0.048, 0.145, colCharcoal, { groundY: 0.0 });
        mbBody.addBox(sx * (HALF_BODY_W + 0.056), 1.01, hz, 0.016, 0.026, 0.115, colWhite, { groundY: 0.0 });
      }

      // Zapopan Municipal Shield Crest Emblem on both front doors
      addCylX(poolAlloy, sx * (HALF_BODY_W + 0.036), sx * (HALF_BODY_W + 0.052), 0.78, 0.62, 0.125, 18, colBrass);
      addCylX(poolBody, sx * (HALF_BODY_W + 0.048), sx * (HALF_BODY_W + 0.058), 0.78, 0.62, 0.095, 18, colEmerald);
      addCylX(poolAlloy, sx * (HALF_BODY_W + 0.055), sx * (HALF_BODY_W + 0.062), 0.78, 0.62, 0.042, 12, colAmber);
    }

    // Fuel filler door on rear left (+X) quarter panel
    mbRub.addBox(HALF_BODY_W + 0.041, 0.94, -1.08, 0.012, 0.14, 0.16, colCharcoal, { groundY: 0.0 });
    mbBody.addBox(HALF_BODY_W + 0.044, 0.94, -1.08, 0.010, 0.12, 0.14, colWhiteShade, { groundY: 0.0 });

    // --- Sculpted Hood with Power Dome & Zapopan Chevron Stripe ---
    addParametricPatch(
      poolBody,
      20,
      18,
      (u, v) => {
        const tx = lerp(-1, 1, u);
        const z = lerp(1.12, 2.40, v);
        const halfW = lerp(0.92, 0.85, smoothstep(1.85, 2.40, z));
        const x = tx * halfW;
        const crown = (1 - tx * tx) * 0.045;
        const dome = (Math.abs(tx) < 0.42 ? (1 - Math.pow(tx / 0.42, 2)) * 0.036 : 0) * Math.sin(smoothstep(1.20, 2.28, z) * Math.PI);
        const slope = lerp(1.14, 1.01, smoothstep(1.12, 2.40, z));
        const frontDip = smoothstep(2.26, 2.40, z) * 0.042;
        return [x, slope + crown + dome - frontDip, z];
      },
      (u, v, p) => {
        const ax = Math.abs(p[0]);
        const z = p[2];
        // Zapopan green hood center tactical band with safety orange border
        if (ax < 0.22 && z > 1.24 && z < 2.26) return colEmerald;
        if (ax >= 0.22 && ax < 0.255 && z > 1.24 && z < 2.26) return colOrange;
        return colWhite;
      },
      { flip: true, aoStrength: 0.20 }
    );
    // Windshield cowl panel & dual wipers
    mbRub.addBox(0, 1.13, 1.12, 1.72, 0.04, 0.18, colCharcoal, { groundY: 0.0 });
    for (const wx of [-0.36, 0.28]) {
      mbRub.addBox(wx, 1.16, 1.08, 0.50, 0.018, 0.024, colCharcoal, { yaw: -0.10, groundY: 0.0 });
    }

    // --- Engine bay front fascia & radiator core support ---
    mbRub.addBox(0, 0.74, 2.34, 1.74, 0.54, 0.14, colCharcoal, { groundY: 0.0 });
    // Corner headlight surround cheek panels
    for (const sx of [-1, 1]) {
      mbBody.addBox(sx * 0.78, 0.78, 2.33, 0.24, 0.48, 0.16, colWhite, { groundY: 0.0 });
    }

    // --- Cab floor pan & firewall ---
    mbRub.addBox(0, 0.48, 0.26, 1.78, 0.08, 1.84, colCharcoal, { groundY: 0.0 });
    mbBody.addBox(0, 0.80, 1.14, 1.76, 0.62, 0.08, colWhiteShade, { groundY: 0.0 });

    // --- Cab A, B, C pillars & contoured roof ---
    for (const sx of [-1, 1]) {
      // A-pillars (raked front windshield frame)
      mbBody.addTube(
        [
          [sx * 0.88, 1.14, 1.10],
          [sx * 0.84, 1.48, 0.83],
          [sx * 0.79, 1.79, 0.56],
        ],
        0.046,
        10,
        colWhite,
        { groundY: 0.0 }
      );
      // B-pillars (dark matte trim between front/rear doors)
      mbRub.addBox(sx * 0.86, 1.47, 0.14, 0.068, 0.64, 0.115, colCharcoal, { groundY: 0.0 });
      // C-pillars (solid rear crew-cab corner pillars)
      mbBody.addBox(sx * 0.84, 1.47, -0.56, 0.12, 0.66, 0.165, colWhite, { groundY: 0.0 });
      // Side upper roof rail drip channels
      mbBody.addBox(sx * 0.79, 1.80, -0.02, 0.095, 0.065, 1.24, colWhite, { groundY: 0.0 });
      // Side mirrors on dual sturdy stalks (max width ~1.025m!)
      mbRub.addBox(sx * 0.90, 1.18, 0.82, 0.12, 0.055, 0.08, colCharcoal, { groundY: 0.0 });
      mbRub.addBox(sx * 0.96, 1.22, 0.81, 0.125, 0.155, 0.095, colCharcoal, { groundY: 0.0 });
      // Amber turn signal strip on mirror housing
      mbGlow.addBox(sx * 0.975, 1.22, 0.858, 0.085, 0.022, 0.014, colAmber, { aoStrength: 0.01 });
    }

    // Contoured crew-cab roof shell (Y = 1.79..1.85)
    addParametricPatch(
      poolBody,
      18,
      16,
      (u, v) => {
        const tx = lerp(-1, 1, u);
        const z = lerp(-0.62, 0.58, v);
        const x = tx * lerp(0.81, 0.79, v);
        const crownX = (1 - tx * tx) * 0.042;
        const crownZ = Math.sin(v * Math.PI) * 0.018;
        return [x, 1.795 + crownX + crownZ, z];
      },
      () => colWhite,
      { flip: true, aoStrength: 0.18 }
    );
    // Roof inner headliner cap (avoids see-through gaps from below)
    mbRub.addBox(0, 1.78, -0.02, 1.56, 0.03, 1.14, colInterior, { groundY: 0.0 });
    // Rear cab solid wall below backglass
    mbBody.addBox(0, 0.88, -0.62, 1.76, 0.56, 0.09, colWhite, { groundY: 0.0 });
    mbBody.addBox(0, 1.74, -0.61, 1.62, 0.11, 0.09, colWhite, { groundY: 0.0 });

    // --- Open Cargo Bed with Ribbed Charcoal Bedliner ---
    // Bed floor pan
    mbRub.addBox(0, 0.71, -1.58, 1.54, 0.06, 1.88, colCharcoal, { groundY: 0.0 });
    // Longitudinal bed floor corrugation ribs
    for (let i = -7; i <= 7; i++) {
      mbRub.addBox(i * 0.095, 0.748, -1.58, 0.038, 0.018, 1.82, colSteel, { groundY: 0.0 });
    }
    // Bed inner walls & wheel-well tubs inside bed
    for (const sx of [-1, 1]) {
      mbRub.addBox(sx * 0.76, 0.94, -1.58, 0.06, 0.42, 1.88, colCharcoal, { groundY: 0.0 });
      // Top bed rail protection cap
      mbRub.addBox(sx * 0.84, 1.155, -1.58, 0.16, 0.032, 1.92, colCharcoal, { groundY: 0.0 });
      // Internal wheel arch tubs
      mbRub.addBox(sx * 0.64, 0.86, Z_REAR_AXLE, 0.24, 0.26, 0.88, colCharcoal, { groundY: 0.0 });
      // Bed tie-down cleats
      for (const tz of [-0.92, -2.26]) {
        mbAlloy.addBox(sx * 0.73, 0.98, tz, 0.035, 0.04, 0.075, colBrass, { groundY: 0.0 });
      }
    }
    // Bed front bulkhead wall
    mbRub.addBox(0, 0.94, -0.66, 1.54, 0.42, 0.06, colCharcoal, { groundY: 0.0 });

    // --- Tailgate with Safety Orange/Amber Zapopan Warning Chevrons ---
    mbBody.addBox(0, 0.92, -2.51, 1.72, 0.47, 0.08, colWhite, { groundY: 0.0 });
    mbRub.addBox(0, 1.16, -2.51, 1.72, 0.034, 0.095, colCharcoal, { groundY: 0.0 });
    // Green middle band on tailgate
    mbBody.addBox(0, 0.86, -2.553, 1.66, 0.16, 0.014, colEmerald, { groundY: 0.0 });
    // Tailgate diagonal high-vis orange/amber chevron stripes on left & right
    for (const sx of [-1, 1]) {
      for (let c = 0; c < 3; c++) {
        mbBody.addBox(
          sx * (0.44 + c * 0.14),
          0.86,
          -2.562,
          0.075,
          0.16,
          0.012,
          c % 2 === 0 ? colOrange : colAmber,
          { groundY: 0.0 }
        );
      }
    }
    // Central tailgate handle & bronze badge
    mbRub.addBox(0, 1.07, -2.558, 0.22, 0.055, 0.022, colCharcoal, { groundY: 0.0 });
    mbAlloy.addBox(0, 0.86, -2.562, 0.14, 0.14, 0.018, colBrass, { groundY: 0.0 });

    // --- Iconic Tubular Steel Roll Bar / Headache Rack in Cargo Bed ---
    for (const sx of [-1, 1]) {
      // Main vertical arch tube right behind cab
      mbFrame.addTube(
        [
          [sx * 0.78, 1.15, -0.78],
          [sx * 0.78, 1.66, -0.78],
          [sx * 0.72, 1.82, -0.78],
          [0, 1.82, -0.78],
        ],
        0.036,
        10,
        colCharcoal,
        { groundY: 0.0 }
      );
      // Angled rear kicker bars bracing into bed rails
      mbFrame.addTube(
        [
          [sx * 0.72, 1.80, -0.78],
          [sx * 0.76, 1.48, -1.24],
          [sx * 0.78, 1.15, -1.62],
        ],
        0.032,
        10,
        colCharcoal,
        { groundY: 0.0 }
      );
      // Side grab handles on rollbar rear uprights
      mbFrame.addTube(
        [
          [sx * 0.82, 1.24, -1.04],
          [sx * 0.86, 1.28, -1.04],
          [sx * 0.86, 1.56, -1.04],
          [sx * 0.82, 1.60, -1.04],
        ],
        0.016,
        8,
        colSteel,
        { groundY: 0.0 }
      );
      // Bed rail base mounting plates
      mbFrame.addBox(sx * 0.78, 1.17, -0.78, 0.12, 0.025, 0.18, colSteel, { groundY: 0.0 });
      mbFrame.addBox(sx * 0.78, 1.17, -1.62, 0.12, 0.025, 0.22, colSteel, { groundY: 0.0 });
    }
    // Headache rack horizontal protection cross-bars behind rear glass
    for (let i = 0; i < 4; i++) {
      const y = 1.28 + i * 0.13;
      mbFrame.addBox(0, y, -0.78, 1.48, 0.024, 0.024, colSteel, { groundY: 0.0 });
    }

    // --- Compact Dual Rear Radio Whip Antennas (kept <= 1.98m total height) ---
    for (const sx of [-1, 1]) {
      mbAlloy.addCylinder(sx * 0.68, 1.81, -0.78, 0.022, 0.016, 0.04, 10, colBrass);
      mbFrame.addCylinder(sx * 0.68, 1.85, -0.78, 0.008, 0.004, 0.125, 8, colCharcoal);
    }

    // --- Roof-Mounted Low-Profile Patrol Emergency Lightbar (Y = 1.84..1.98m EXACT!) ---
    // ZERO BLUE/CYAN: strictly Crimson Red (#C83226), Safety Orange (#FF6B00), Warm Amber (#FFB74D)
    const lbZ = 0.08;
    for (const sx of [-1, 1]) {
      // Mounting feet on roof drip rails
      mbFrame.addBox(sx * 0.52, 1.855, lbZ, 0.14, 0.05, 0.22, colCharcoal, { groundY: 0.0 });
    }
    // Aerodynamic aluminum lightbar chassis base
    mbFrame.addBox(0, 1.885, lbZ, 1.36, 0.04, 0.28, colCharcoal, { groundY: 0.0 });
    // Center amber take-down/strobe pod
    mbGlow.addBox(0, 1.938, lbZ, 0.28, 0.082, 0.25, colAmber, { aoStrength: 0.01 });
    // Outer crimson red & safety orange segmented pods
    for (const sx of [-1, 1]) {
      mbGlow.addBox(sx * 0.29, 1.938, lbZ, 0.26, 0.082, 0.25, sx > 0 ? colCrimson : colOrange, { aoStrength: 0.01 });
      mbGlow.addBox(sx * 0.54, 1.938, lbZ, 0.24, 0.080, 0.24, colCrimson, { aoStrength: 0.01 });
      // Side alley warm amber emitter cap
      mbGlow.addBox(sx * 0.685, 1.938, lbZ, 0.04, 0.072, 0.20, colAmber, { aoStrength: 0.01 });
    }
    // Slim top matte-aluminum protective visor cap (tops cleanly at Y = 1.980m!)
    mbFrame.addBox(0, 1.978, lbZ, 1.24, 0.004, 0.20, colSteel, { groundY: 0.0 });

    // Roof shark-fin comms module behind lightbar
    mbRub.addBox(0, 1.875, -0.38, 0.075, 0.07, 0.18, colCharcoal, { groundY: 0.0 });

    nodeMap.set("Chassis_Body_Shell", scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Cabin_Glazing_Trim
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const poolGlass = createPrimPool(grp, matGlass, "zapopan_glazing_panels");
    const poolTrim = createPrimPool(grp, matRubberMatte, "zapopan_glazing_gaskets");
    const mbTrim = poolTrim.get(2000);

    // Raked front windshield (double-curved parametric glass)
    addParametricPatch(
      poolGlass,
      18,
      12,
      (u, v) => {
        const tx = lerp(-1, 1, u);
        const z = lerp(1.09, 0.56, v);
        const halfW = lerp(0.84, 0.77, v);
        const x = tx * halfW;
        const curveZ = (1 - tx * tx) * 0.06;
        const y = lerp(1.16, 1.77, v) + (1 - tx * tx) * 0.015;
        return [x, y, z + curveZ];
      },
      (u, v) => (v > 0.85 ? shadeColor(colGlass, 0.65) : colGlass),
      { flip: true, aoStrength: 0.10 }
    );
    // Windshield perimeter rubber weatherstrip
    mbTrim.addBox(0, 1.155, 1.11, 1.69, 0.032, 0.038, colCharcoal, { groundY: 0.0 });
    mbTrim.addBox(0, 1.78, 0.57, 1.56, 0.032, 0.038, colCharcoal, { groundY: 0.0 });

    // Front & rear side crew-cab door windows (left & right)
    for (const sx of [-1, 1]) {
      // Front door window
      addParametricPatch(
        poolGlass,
        10,
        8,
        (u, v) => {
          const z = lerp(0.20, 0.96, u);
          const topZ = lerp(0.20, 0.60, u);
          const zz = lerp(z, topZ, v);
          const y = lerp(1.15, 1.73, v);
          const x = sx * lerp(0.885, 0.805, v);
          return [x, y, zz];
        },
        () => colGlass,
        { flip: sx > 0, aoStrength: 0.10 }
      );
      // Rear crew door window
      addParametricPatch(
        poolGlass,
        10,
        8,
        (u, v) => {
          const z = lerp(-0.48, 0.08, u);
          const y = lerp(1.15, 1.73, v);
          const x = sx * lerp(0.885, 0.805, v);
          return [x, y, z];
        },
        () => colGlass,
        { flip: sx > 0, aoStrength: 0.10 }
      );
      // Window beltline rubber seals
      mbTrim.addBox(sx * 0.89, 1.145, 0.25, 0.034, 0.032, 1.50, colCharcoal, { groundY: 0.0 });
      // Wing mirror glass inserts (tinted reflective bronze-gray)
      mbTrim.addBox(sx * 0.96, 1.22, 0.76, 0.105, 0.132, 0.012, colAluminum, { groundY: 0.0 });
    }

    // Rear cab flat-curved backglass window
    addParametricPatch(
      poolGlass,
      14,
      8,
      (u, v) => {
        const tx = lerp(-1, 1, u);
        const x = tx * 0.74;
        const y = lerp(1.17, 1.70, v);
        const z = -0.635 - (1 - tx * tx) * 0.015;
        return [x, y, z];
      },
      () => shadeColor(colGlass, 0.78),
      { flip: false, aoStrength: 0.10 }
    );
    mbTrim.addBox(0, 1.16, -0.64, 1.52, 0.03, 0.03, colCharcoal, { groundY: 0.0 });
    mbTrim.addBox(0, 1.71, -0.64, 1.52, 0.03, 0.03, colCharcoal, { groundY: 0.0 });

    nodeMap.set("Cabin_Glazing_Trim", scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Interior_Seats_Dash
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const poolInt = createPrimPool(grp, matInterior, "zapopan_interior_seats_dash");
    const poolMetal = createPrimPool(grp, matTacticalMetal, "zapopan_interior_cage_trim");
    const poolGlow = createPrimPool(grp, matEmissiveWarm, "zapopan_mdt_warm_gauges");

    const mbInt = poolInt.get(6000);
    const mbMet = poolMetal.get(3000);
    const mbGlow = poolGlow.get(1000);

    // Sculpted dashboard spanning width
    mbInt.addBox(0, 1.04, 0.88, 1.66, 0.28, 0.44, colInterior, { groundY: 0.48 });
    mbInt.addBox(0, 1.19, 0.84, 1.62, 0.06, 0.38, colSeatTrim, { groundY: 0.48 });
    // Instrument cluster binnacle on driver (+X) side
    mbInt.addBox(0.42, 1.22, 0.78, 0.42, 0.12, 0.22, colCharcoal, { groundY: 0.48 });
    // Warm amber instrument dial glow (zero blue!)
    mbGlow.addBox(0.42, 1.19, 0.665, 0.30, 0.075, 0.014, colAmber, { aoStrength: 0.01 });

    // Center console, transmission tunnel, cupholders & Police MDT Laptop mount
    mbInt.addBox(0, 0.64, 0.38, 0.36, 0.30, 1.12, colCharcoal, { groundY: 0.48 });
    mbMet.addBox(0.0, 0.86, 0.56, 0.06, 0.18, 0.06, colSteel, { groundY: 0.48 });
    // MDT angled display facing cabin (warm amber screen face)
    addPitchBox(mbMet, 0.0, 0.98, 0.54, 0.28, 0.20, 0.024, -0.30, colCharcoal, { groundY: 0.48 });
    addPitchBox(mbGlow, 0.0, 0.98, 0.524, 0.24, 0.16, 0.012, -0.30, colAmber, { aoStrength: 0.01 });
    // Gear shifter lever & handbrake
    mbMet.addBox(0.06, 0.86, 0.40, 0.028, 0.20, 0.028, colAluminum, { groundY: 0.48 });
    mbInt.addBox(0.06, 0.97, 0.40, 0.055, 0.05, 0.055, colBrass, { groundY: 0.48 });

    // Steering column & 3-spoke steering wheel (+X LHD driver side)
    addPitchBox(mbMet, 0.42, 1.07, 0.64, 0.09, 0.09, 0.28, 0.35, colCharcoal, { groundY: 0.48 });
    const swPts = [];
    for (let i = 0; i <= 20; i++) {
      const a = (TAU * i) / 20;
      const lx = Math.cos(a) * 0.185;
      const ly = Math.sin(a) * 0.185;
      swPts.push([0.42 + lx, 1.13 + ly * 0.92, 0.51 - ly * 0.38]);
    }
    mbInt.addTube(swPts, 0.020, 8, colCharcoal, { groundY: 0.48 });
    mbMet.addBox(0.42, 1.13, 0.51, 0.09, 0.09, 0.05, colBrass, { groundY: 0.48 });
    for (const sa of [0, 2.1, -2.1]) {
      mbMet.addTube(
        [
          [0.42, 1.13, 0.51],
          [0.42 + Math.sin(sa) * 0.17, 1.13 - Math.cos(sa) * 0.155, 0.51 + Math.cos(sa) * 0.065],
        ],
        0.015,
        6,
        colSteel,
        { groundY: 0.48 }
      );
    }

    // Front bucket seats (driver + passenger)
    for (const sx of [-1, 1]) {
      const scx = sx * 0.44;
      // Seat pedestal & cushion
      mbMet.addBox(scx, 0.58, 0.22, 0.42, 0.16, 0.44, colCharcoal, { groundY: 0.48 });
      mbInt.addBox(scx, 0.72, 0.25, 0.50, 0.14, 0.52, colSeatTrim, { groundY: 0.48 });
      // Side bolsters on cushion
      for (const bx of [-0.22, 0.22]) {
        mbInt.addBox(scx + bx, 0.78, 0.25, 0.08, 0.08, 0.48, colInterior, { groundY: 0.48 });
      }
      // Reclined backrest
      addPitchBox(mbInt, scx, 1.05, 0.03, 0.48, 0.58, 0.14, -0.22, colSeatTrim, { groundY: 0.48 });
      for (const bx of [-0.21, 0.21]) {
        addPitchBox(mbInt, scx + bx, 1.04, 0.05, 0.08, 0.54, 0.14, -0.22, colInterior, { groundY: 0.48 });
      }
      // Headrest posts & cushion
      for (const hx of [-0.08, 0.08]) {
        mbMet.addBox(scx + hx, 1.37, -0.04, 0.016, 0.12, 0.016, colAluminum, { groundY: 0.48 });
      }
      mbInt.addBox(scx, 1.46, -0.05, 0.26, 0.18, 0.11, colCharcoal, { groundY: 0.48 });
    }

    // Rear Crew-Cab 60/40 Bench Seat
    mbInt.addBox(0, 0.71, -0.29, 1.54, 0.16, 0.46, colSeatTrim, { groundY: 0.48 });
    addPitchBox(mbInt, 0, 1.06, -0.49, 1.52, 0.58, 0.13, -0.14, colSeatTrim, { groundY: 0.48 });
    for (const hx of [-0.46, 0.0, 0.46]) {
      mbInt.addBox(hx, 1.43, -0.53, 0.24, 0.16, 0.10, colCharcoal, { groundY: 0.48 });
    }

    // Patrol interior rear-prisoner safety partition bars
    mbMet.addBox(0, 1.18, -0.10, 1.46, 0.035, 0.035, colCharcoal, { groundY: 0.48 });
    mbMet.addBox(0, 1.62, -0.10, 1.46, 0.035, 0.035, colCharcoal, { groundY: 0.48 });
    for (let i = -5; i <= 5; i++) {
      mbMet.addBox(i * 0.13, 1.40, -0.10, 0.018, 0.44, 0.018, colSteel, { groundY: 0.48 });
    }

    // Interior door cards + armrests
    for (const sx of [-1, 1]) {
      mbInt.addBox(sx * 0.85, 0.86, 0.24, 0.05, 0.54, 1.46, colInterior, { groundY: 0.48 });
      mbInt.addBox(sx * 0.81, 0.89, 0.24, 0.08, 0.06, 1.24, colCharcoal, { groundY: 0.48 });
    }
    // Interior rearview mirror hanging from windshield header
    mbMet.addBox(0, 1.68, 0.62, 0.02, 0.12, 0.02, colCharcoal, { groundY: 0.48 });
    mbInt.addBox(0, 1.62, 0.60, 0.22, 0.065, 0.028, colCharcoal, { groundY: 0.48 });

    nodeMap.set("Interior_Seats_Dash", scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  // =========================================================================
  // 4-7. WheelFL, WheelFR, WheelRL, WheelRR (separate assemblies with rotors & calipers!)
  // =========================================================================
  function buildPatrolWheel(nodeName, cx, cz, isLeft) {
    const grp = scene.createMeshGroup(nodeName);
    const poolTire = createPrimPool(grp, matRubberMatte, `${nodeName}_tire`);
    const poolRim = createPrimPool(grp, matTacticalMetal, `${nodeName}_rim`);
    const poolAlloy = createPrimPool(grp, matBrushedAlloy, `${nodeName}_rotor_hub`);

    const sign = isLeft ? 1 : -1;
    const hw = TIRE_WIDTH * 0.5;
    const rRim = 0.238;
    const rTread = 0.402; // base carcass radius; tread blocks reach exact WHEEL_RADIUS = 0.415

    // Lathe tire carcass profile (closed rounded shoulders)
    const tireProfile = [
      [-hw * 0.86, rRim],
      [-hw * 0.96, rRim + 0.032],
      [-hw * 1.02, 0.315],
      [-hw * 0.98, 0.372],
      [-hw * 0.84, rTread],
      [0, rTread + 0.002],
      [hw * 0.84, rTread],
      [hw * 0.98, 0.372],
      [hw * 1.02, 0.315],
      [hw * 0.96, rRim + 0.032],
      [hw * 0.86, rRim],
    ];
    addLatheX(poolTire, cx, WHEEL_RADIUS, cz, tireProfile, 36, (s) => {
      return s === 4 || s === 5 ? colCharcoal : shadeColor(colCharcoal, 0.92);
    }, { aoStrength: 0.26 });

    // Staggered all-terrain pickup tire tread blocks (28 around circumference)
    const mbTire = poolTire.get(6000);
    const nLugs = 28;
    const lugThickness = WHEEL_RADIUS - rTread;
    const rLugCenter = rTread + lugThickness * 0.5;
    for (let i = 0; i < nLugs; i++) {
      const a = (TAU * i) / nLugs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const shift = (i % 2 === 0 ? 1 : -1) * 0.012;
      // 3 lateral lug bands across tire width
      for (const lx of [-hw * 0.58, 0, hw * 0.58]) {
        const y = WHEEL_RADIUS + rLugCenter * sa;
        const z = cz + rLugCenter * ca;
        addPitchBox(
          mbTire,
          cx + lx + shift * (lx === 0 ? 0 : 1),
          y,
          z,
          0.068,
          lugThickness * 1.15,
          0.056,
          -a + Math.PI * 0.5,
          colCharcoal,
          { groundY: 0.0, aoStrength: 0.26 }
        );
      }
    }
    // Ensure bottom tire touch point rests accurately at Y=0.000
    // (28 staggered lugs hit Y = 0.000 cleanly at a = -PI/2 -> index 21 of 28!)

    // Deep stepped alloy rim barrel
    const rimProfile = [
      [-hw * 0.78, rRim - 0.016],
      [-hw * 0.78, rRim + 0.008],
      [-hw * 0.62, rRim - 0.018],
      [hw * 0.62, rRim - 0.018],
      [hw * 0.78, rRim + 0.008],
      [hw * 0.78, rRim - 0.016],
      [hw * 0.64, rRim - 0.036],
      [-hw * 0.64, rRim - 0.036],
      [-hw * 0.78, rRim - 0.016],
    ];
    addLatheX(poolRim, cx, WHEEL_RADIUS, cz, rimProfile, 30, colSteel, { aoStrength: 0.20 });

    // Outer metallic lip ring trim
    addWheelRing(poolAlloy, cx + sign * (hw * 0.73), WHEEL_RADIUS, cz, rRim - 0.004, 0.012, 28, 8, colAluminum);

    // 6 twin-spoke forged tactical alloy spokes (12 angled bars total)
    const mbRim = poolRim.get(3000);
    const spokeX = cx + sign * (hw * 0.44);
    for (let s = 0; s < 6; s++) {
      const baseA = (TAU * s) / 6;
      for (const offset of [-0.14, 0.14]) {
        addSpokeBox(mbRim, spokeX, WHEEL_RADIUS, cz, 0.068, rRim - 0.022, 0.028, 0.036, baseA + offset, colCharcoal, { groundY: 0.0 });
      }
    }

    // Center hub barrel + bronze cap ring + 6 lug nuts
    addCylX(poolRim, cx - sign * 0.04, cx + sign * (hw * 0.58), WHEEL_RADIUS, cz, 0.072, 20, colCharcoal);
    addCylX(poolAlloy, cx + sign * (hw * 0.56), cx + sign * (hw * 0.62), WHEEL_RADIUS, cz, 0.048, 16, colBrass);
    for (let l = 0; l < 6; l++) {
      const a = (TAU * l) / 6 + 0.26;
      const ly = WHEEL_RADIUS + 0.095 * Math.sin(a);
      const lz = cz + 0.095 * Math.cos(a);
      addCylX(poolAlloy, cx + sign * (hw * 0.48), cx + sign * (hw * 0.56), ly, lz, 0.011, 8, colAluminum);
    }

    // Cross-drilled ventilated steel brake rotor disc inside the wheel barrel
    const rotorX = cx - sign * 0.015;
    addCylX(poolAlloy, rotorX - 0.014, rotorX + 0.014, WHEEL_RADIUS, cz, 0.175, 28, colAluminum);
    addCylX(poolRim, rotorX - 0.018, rotorX + 0.018, WHEEL_RADIUS, cz, 0.088, 18, colSteel);
    // Ventilated slot groove accents on rotor face
    const mbAlloy = poolAlloy.get(1500);
    for (let r = 0; r < 12; r++) {
      const a = (TAU * r) / 12;
      addSpokeBox(mbAlloy, rotorX + sign * 0.016, WHEEL_RADIUS, cz, 0.105, 0.158, 0.008, 0.006, a, colCharcoal, { groundY: 0.0 });
    }

    // Heavy-duty red-crimson brake caliper clamped over upper-rear quadrant
    addPitchBox(
      mbRim,
      rotorX + sign * 0.004,
      WHEEL_RADIUS + 0.082,
      cz - 0.145,
      0.072,
      0.115,
      0.078,
      0.48,
      colCrimson,
      { groundY: 0.0 }
    );

    nodeMap.set(nodeName, scene.addNode({ name: nodeName, mesh: grp.index }));
  }

  buildPatrolWheel("WheelFL", X_TRACK_HALF, Z_FRONT_AXLE, true);
  buildPatrolWheel("WheelFR", -X_TRACK_HALF, Z_FRONT_AXLE, false);
  buildPatrolWheel("WheelRL", X_TRACK_HALF, Z_REAR_AXLE, true);
  buildPatrolWheel("WheelRR", -X_TRACK_HALF, Z_REAR_AXLE, false);

  // =========================================================================
  // 8. Headlights_Taillights_Bumper
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const poolMetal = createPrimPool(grp, matTacticalMetal, "zapopan_bumpers_pushbar");
    const poolAlloy = createPrimPool(grp, matBrushedAlloy, "zapopan_grille_bezels");
    const poolGlow = createPrimPool(grp, matEmissiveWarm, "zapopan_head_tail_lamps");

    const mbMet = poolMetal.get(5000);
    const mbAlloy = poolAlloy.get(4000);
    const mbGlow = poolGlow.get(4000);

    // --- Front Heavy-Duty Sculpted Bumper (Z = +2.38..+2.60) ---
    mbMet.addBox(0, 0.50, 2.50, 1.88, 0.28, 0.22, colCharcoal, { groundY: 0.0 });
    // Painted corner wrap valence
    for (const sx of [-1, 1]) {
      mbMet.addBox(sx * 0.88, 0.52, 2.40, 0.18, 0.28, 0.22, colCharcoal, { groundY: 0.0 });
      // Front recovery tow hooks (safety orange #FF6B00)
      mbMet.addTube(
        [
          [sx * 0.36, 0.42, 2.52],
          [sx * 0.36, 0.40, 2.63],
          [sx * 0.30, 0.40, 2.63],
          [sx * 0.30, 0.42, 2.52],
        ],
        0.020,
        8,
        colOrange,
        { groundY: 0.0 }
      );
      // Recessed warm amber fog lamps
      mbAlloy.addBox(sx * 0.68, 0.48, 2.595, 0.15, 0.11, 0.04, colSteel, { groundY: 0.0 });
      mbGlow.addBox(sx * 0.68, 0.48, 2.615, 0.115, 0.075, 0.02, colAmber, { aoStrength: 0.01 });
    }
    // Lower bumper center air intake opening
    mbMet.addBox(0, 0.45, 2.60, 0.72, 0.12, 0.04, colSteel, { groundY: 0.0 });

    // --- Tactical Tubular Steel Police Push-Bar / Bull-Bar (reaches exact Z = +2.725m!) ---
    for (const sx of [-1, 1]) {
      mbMet.addTube(
        [
          [sx * 0.42, 0.44, 2.60],
          [sx * 0.42, 0.72, 2.695],
          [sx * 0.40, 0.99, 2.66],
          [sx * 0.38, 1.02, 2.54],
        ],
        0.030,
        10,
        colCharcoal,
        { groundY: 0.0 }
      );
      // Headlight brush-guard outer hoop
      mbMet.addTube(
        [
          [sx * 0.41, 0.88, 2.675],
          [sx * 0.88, 0.88, 2.58],
          [sx * 0.90, 0.66, 2.56],
          [sx * 0.42, 0.66, 2.69],
        ],
        0.020,
        8,
        colCharcoal,
        { groundY: 0.0 }
      );
    }
    // Horizontal push-bar cross beams
    mbMet.addBox(0, 0.68, 2.695, 0.84, 0.055, 0.055, colCharcoal, { groundY: 0.0 });
    mbMet.addBox(0, 0.94, 2.665, 0.80, 0.048, 0.048, colCharcoal, { groundY: 0.0 });
    // Warm amber & crimson grille warning strobe pods mounted on push-bar
    mbGlow.addBox(0.20, 0.94, 2.695, 0.14, 0.042, 0.025, colCrimson, { aoStrength: 0.01 });
    mbGlow.addBox(-0.20, 0.94, 2.695, 0.14, 0.042, 0.025, colAmber, { aoStrength: 0.01 });

    // --- Front Multi-Slat Radiator Grille & Emblem ---
    mbMet.addBox(0, 0.83, 2.41, 1.06, 0.34, 0.05, colCharcoal, { groundY: 0.0 });
    for (let i = 0; i < 4; i++) {
      mbAlloy.addBox(0, 0.72 + i * 0.075, 2.44, 1.02, 0.026, 0.045, colAluminum, { groundY: 0.0 });
    }
    // Central Zapopan badge crest
    addCylX(poolAlloy, -0.02, 0.02, 0.83, 2.46, 0.075, 16, colBrass);
    mbAlloy.addBox(0, 0.83, 2.468, 0.13, 0.085, 0.024, colEmerald, { groundY: 0.0 });
    mbGlow.addBox(0, 0.83, 2.48, 0.06, 0.04, 0.012, colAmber, { aoStrength: 0.01 });

    // --- Dual Projector Halogen Headlights + Warm Amber DRL Eyebrows ---
    for (const sx of [-1, 1]) {
      const hx = sx * 0.72;
      // Dark chrome bezel housing
      mbAlloy.addBox(hx, 0.83, 2.42, 0.34, 0.24, 0.07, colSteel, { groundY: 0.0 });
      // Inner reflector backing
      mbAlloy.addBox(hx, 0.83, 2.445, 0.29, 0.19, 0.03, colAluminum, { groundY: 0.0 });
      // Twin warm incandescent projector optics
      mbGlow.addSphere(hx - sx * 0.065, 0.82, 2.455, 0.058, 0.055, 0.028, 10, 12, colHalogen, { aoStrength: 0.01 });
      mbGlow.addSphere(hx + sx * 0.075, 0.82, 2.455, 0.048, 0.048, 0.026, 10, 12, colHalogen, { aoStrength: 0.01 });
      // Warm amber LED DRL eyebrow & corner turn signal
      mbGlow.addBox(hx, 0.92, 2.46, 0.29, 0.026, 0.022, colAmber, { aoStrength: 0.01 });
      mbGlow.addBox(sx * 0.87, 0.83, 2.435, 0.045, 0.18, 0.055, colOrange, { aoStrength: 0.01 });
    }

    // --- Rear Heavy-Duty Step Bumper (reaches exact Z = -2.725m!) ---
    mbMet.addBox(0, 0.50, -2.59, 1.92, 0.22, 0.22, colCharcoal, { groundY: 0.0 });
    mbMet.addBox(0, 0.615, -2.58, 1.92, 0.024, 0.20, colSteel, { groundY: 0.0 });
    // Center license plate recess & warm white plate
    mbAlloy.addBox(0, 0.50, -2.704, 0.34, 0.16, 0.018, colWhite, { groundY: 0.0 });
    mbGlow.addBox(0, 0.585, -2.706, 0.14, 0.018, 0.018, colAmber, { aoStrength: 0.01 });
    // Trailer hitch receiver
    mbMet.addBox(0, 0.37, -2.665, 0.12, 0.10, 0.12, colSteel, { groundY: 0.0 });
    mbMet.addBox(0, 0.37, -2.71, 0.075, 0.075, 0.03, colCharcoal, { groundY: 0.0 });

    // --- Rear Vertical Stacked Taillights ---
    for (const sx of [-1, 1]) {
      const tx = sx * 0.86;
      mbAlloy.addBox(tx, 0.92, -2.51, 0.13, 0.42, 0.08, colCharcoal, { groundY: 0.0 });
      // Upper crimson brake lens
      mbGlow.addBox(tx, 1.03, -2.548, 0.095, 0.14, 0.026, colCrimson, { aoStrength: 0.01 });
      // Middle warm amber turn signal
      mbGlow.addBox(tx, 0.90, -2.548, 0.095, 0.095, 0.026, colAmber, { aoStrength: 0.01 });
      // Lower warm incandescent reverse lens
      mbGlow.addBox(tx, 0.78, -2.548, 0.095, 0.095, 0.026, colHalogen, { aoStrength: 0.01 });
      // Rear bumper corner safety reflectors
      mbGlow.addBox(sx * 0.74, 0.50, -2.704, 0.16, 0.048, 0.016, colCrimson, { aoStrength: 0.01 });
    }

    // High-mounted cab center brake light (CHMSL)
    mbMet.addBox(0, 1.78, -0.665, 0.36, 0.055, 0.045, colCharcoal, { groundY: 0.0 });
    mbGlow.addBox(0, 1.78, -0.688, 0.28, 0.032, 0.016, colCrimson, { aoStrength: 0.01 });

    nodeMap.set("Headlights_Taillights_Bumper", scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  // Assemble exact requiredParts hierarchy (V27_Root added ONCE with no mesh)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const orderedChildren = nonRootParts.map((partName) => {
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

  const dimensionsM = entry.dimensionsM ?? {
    widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
    heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
    depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
  };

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
    dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...nonRootParts],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildV27();
