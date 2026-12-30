#!/usr/bin/env node
/**
 * Wave-6 Articulated Vehicle Shard Builder: A10
 * Calandria Electrica Tapatia Sin Caballos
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
const SHARD_ID = "A10";
const BUILDER_NAME = "build_A10.mjs";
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

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function evalSpline1D(knots, z) {
  if (z <= knots[0][0]) return knots[0][1];
  const last = knots[knots.length - 1];
  if (z >= last[0]) return last[1];
  for (let i = 0; i < knots.length - 1; i++) {
    const [z0, v0] = knots[i];
    const [z1, v1] = knots[i + 1];
    if (z >= z0 && z <= z1) {
      return lerp(v0, v1, smoothstep(z0, z1, z));
    }
  }
  return last[1];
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

function dist3(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function triArea(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const cx = uy * vz - uz * vy;
  const cy = uz * vx - ux * vz;
  const cz = ux * vy - uy * vx;
  return 0.5 * Math.hypot(cx, cy, cz);
}

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.28;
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
      const pA = gridPts[iv * stride + iu];
      const pB = gridPts[iv * stride + iu + 1];
      const pC = gridPts[(iv + 1) * stride + iu + 1];
      const pD = gridPts[(iv + 1) * stride + iu];
      const a = vIds[iv * stride + iu];
      const b = vIds[iv * stride + iu + 1];
      const c = vIds[(iv + 1) * stride + iu + 1];
      const d = vIds[(iv + 1) * stride + iu];
      if (!flip) {
        if (triArea(pA, pB, pC) > 1e-8) mb.addTriangle(a, b, c);
        if (triArea(pA, pC, pD) > 1e-8) mb.addTriangle(a, c, d);
      } else {
        if (triArea(pA, pC, pB) > 1e-8) mb.addTriangle(a, c, b);
        if (triArea(pA, pD, pC) > 1e-8) mb.addTriangle(a, d, c);
      }
    }
  }
}

function addLatheX(pool, cx, cy, cz, profile, segs, rgbaOrFn, opts = {}) {
  const nSeg = Math.max(8, segs);
  const mb = pool.get(profile.length * (nSeg + 1) * 2);
  const aoStr = opts.aoStrength ?? 0.24;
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

    const baseCol = typeof rgbaOrFn === "function" ? rgbaOrFn(s, (r0 + r1) * 0.5, (xo0 + xo1) * 0.5) : rgbaOrFn;

    const start0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r0 * sa;
      const z = cz + r0 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.65, 0.22, 1.0), 0.34, 1.04);
      mb.addVertex(cx + xo0, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, s / profile.length, shadeColor(baseCol, f));
    }
    const start1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.65, 0.22, 1.0), 0.34, 1.04);
      mb.addVertex(cx + xo1, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, (s + 1) / profile.length, shadeColor(baseCol, f));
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

function addThickBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  const mb = pool.get(32);
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addCylinderPart(pool, cx, y0, cz, rBottom, rTop, height, segs, rgba, opts = {}) {
  const mb = pool.get((segs + 4) * 6);
  mb.addCylinder(cx, y0, cz, rBottom, rTop, height, segs, rgba, opts);
}

function addTubePart(pool, pts, radius, segs, rgba, opts = {}) {
  const mb = pool.get((pts.length + 1) * (segs + 1) + 4);
  mb.addTube(pts, radius, segs, rgba, opts);
}

function addSpherePart(pool, cx, cy, cz, rx, ry, rz, latSegs, lonSegs, rgba, opts = {}) {
  const mb = pool.get((latSegs + 1) * (lonSegs + 1) + 4);
  mb.addSphere(cx, cy, cz, rx, ry, rz, latSegs, lonSegs, rgba, opts);
}

function addOrientedBar(pool, p0, p1, halfW, halfH, rgba, opts = {}) {
  const mb = pool.get(32);
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return;
  const f = [dx / len, dy / len, dz / len];
  const upRef = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const right = norm3(...cross3(f[0], f[1], f[2], upRef[0], upRef[1], upRef[2]));
  const up = norm3(...cross3(right[0], right[1], right[2], f[0], f[1], f[2]));

  const corner = (base, rx, ry) => [
    base[0] + right[0] * rx + up[0] * ry,
    base[1] + right[1] * rx + up[1] * ry,
    base[2] + right[2] * rx + up[2] * ry,
  ];
  const a0 = corner(p0, -halfW, -halfH);
  const a1 = corner(p0, halfW, -halfH);
  const a2 = corner(p0, halfW, halfH);
  const a3 = corner(p0, -halfW, halfH);
  const b0 = corner(p1, -halfW, -halfH);
  const b1 = corner(p1, halfW, -halfH);
  const b2 = corner(p1, halfW, halfH);
  const b3 = corner(p1, -halfW, halfH);

  mb.addFlatQuad(a0, a1, b1, b0, rgba, opts);
  mb.addFlatQuad(a1, a2, b2, b1, rgba, opts);
  mb.addFlatQuad(a2, a3, b3, b2, rgba, opts);
  mb.addFlatQuad(a3, a0, b0, b3, rgba, opts);
  mb.addFlatQuad(a3, a2, a1, a0, rgba, opts);
  mb.addFlatQuad(b0, b1, b2, b3, rgba, opts);
}

function sampleCatmullRom(pts, samplesPerSeg = 6) {
  const out = [];
  const n = pts.length;
  if (n < 2) return pts.slice();
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    const steps = i === n - 2 ? samplesPerSeg : samplesPerSeg;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const evalC = (k) =>
        0.5 * (
          2 * p1[k] +
          (-p0[k] + p2[k]) * t +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
          (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3
        );
      out.push([evalC(0), evalC(1), evalC(2)]);
    }
  }
  out.push(pts[n - 1]);
  return out;
}

function buildA10() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("A10_Calandria_Electrica_Tapatia_Sin_Caballos");

  // Strictly Zero-Blue Warm Tapatio Coach Materials
  const matCoachPaint = scene.addMaterial("Laca_Terracota_Y_Vino_Calandria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.42,
    roughnessFactor: 0.24,
    doubleSided: true,
  });
  const matEspressoTimber = scene.addMaterial("Madera_Y_Chasis_Cafe_Calandria", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matPolishedBrass = scene.addMaterial("Laton_Pulido_Y_Cobre_Tapatio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.90,
    roughnessFactor: 0.18,
    doubleSided: true,
  });
  const matCanvasVelvet = scene.addMaterial("Lona_Crema_Y_Terciopelo_Vino", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matRubberTire = scene.addMaterial("Caucho_Banda_Rodamiento_Y_Fuelle", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.84,
    doubleSided: true,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Calandria_Ambar_Suave", {
    baseColorFactor: [0.34, 0.26, 0.18, 0.36],
    metallicFactor: 0.12,
    roughnessFactor: 0.06,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matWarmGlow = scene.addMaterial("Faroles_Ambar_Y_Tablero_LED", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.60, 0.16],
    doubleSided: true,
  });
  const matRubyGlow = scene.addMaterial("Calaveras_Rubi_Trasera", {
    baseColorFactor: [0.95, 0.22, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.85, 0.14, 0.08],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (#E6C79C, #C8643C, #9E3B2B, #4B3E35, #2D6A4F, #FFB74D)
  const colCream = hexToLinear("#E6C79C");
  const colIvory = hexToLinear("#F2E5CF");
  const colTerracotta = hexToLinear("#C8643C");
  const colCrimson = hexToLinear("#9E3B2B");
  const colDeepCrimson = hexToLinear("#6B2218");
  const colEspresso = hexToLinear("#4B3E35");
  const colDarkWalnut = hexToLinear("#2E251F");
  const colJaliscoGreen = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colBrass = hexToLinear("#D89E4A");
  const colCopper = hexToLinear("#B86B35");
  const colTireBlack = hexToLinear("#1B1918");
  const colBellows = hexToLinear("#26201C");
  const colWarmBulb = hexToLinear("#FFF0C0");
  const colRuby = hexToLinear("#D8261A");
  const colSolarBronze = hexToLinear("#2C221A");

  // Dimensions target: widthX = 1.72, heightY = 2.25, depthZ = 3.95
  // Coordinate convention: +Z Front, +Y Up (ground = 0.0000), X in [-0.86, +0.86], Z in [-1.975, +1.975]
  const R_FRONT = 0.3400; // Front wheel radius (smaller steerable carriage wheel)
  const R_REAR = 0.4800;  // Rear wheel radius (iconic tall Victorian drive wheel)
  const Z_FRONT_AXLE = 1.24;
  const Z_REAR_AXLE = -1.16;
  const X_FRONT_TRACK = 0.72;
  const X_REAR_TRACK = 0.74;

  const nodeMap = new Map();

  // =========================================================================
  // 1. Lead_Module_Chassis
  //    Front electric drive nose, sculpted cowl, driver bench/column, battery pack,
  //    leaf springs, steering knuckles, front bumper scroll & flared fenders.
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Lead_Module_Chassis");
    const poolPaint = createPrimPool(grp, matCoachPaint, "lead_cowl_paint");
    const poolTimber = createPrimPool(grp, matEspressoTimber, "lead_chassis_timber");
    const poolBrass = createPrimPool(grp, matPolishedBrass, "lead_brass_trim");
    const poolLeather = createPrimPool(grp, matCanvasVelvet, "lead_driver_seat");

    // Main front subframe side rails (Z from +0.42 to +1.86)
    for (const sx of [-1, 1]) {
      addThickBox(poolTimber, sx * 0.44, 0.38, 1.12, 0.075, 0.095, 1.44, colEspresso, { aoStrength: 0.35 });
      // Flanged lower lip
      addThickBox(poolTimber, sx * 0.44, 0.33, 1.12, 0.11, 0.022, 1.42, colDarkWalnut);
      // Curved gooseneck riser reaching up to front dashboard cowl
      const goosePts = sampleCatmullRom([
        [sx * 0.42, 0.42, 0.65],
        [sx * 0.42, 0.48, 0.98],
        [sx * 0.42, 0.64, 1.38],
        [sx * 0.38, 0.78, 1.66],
      ], 6);
      addTubePart(poolBrass, goosePts, 0.024, 10, colEspresso, { aoStrength: 0.25 });
      // Twin semi-elliptic front leaf springs above front axle
      for (let leaf = 0; leaf < 4; leaf++) {
        const yOff = leaf * 0.015;
        const halfSpan = 0.34 - leaf * 0.055;
        const pts = [];
        for (let k = 0; k <= 12; k++) {
          const t = k / 12;
          const lz = Z_FRONT_AXLE + lerp(-halfSpan, halfSpan, t);
          const sag = -0.045 * Math.sin(Math.PI * t);
          pts.push([sx * 0.50, 0.45 + yOff + sag, lz]);
        }
        addTubePart(poolTimber, pts, 0.016, 6, leaf === 0 ? colBrass : colDarkWalnut);
      }
      // Spring shackle brackets
      for (const sz of [-0.34, 0.34]) {
        addCylinderPart(poolBrass, sx * 0.50, 0.41, Z_FRONT_AXLE + sz, 0.024, 0.024, 0.065, 10, colBrass);
      }
    }

    // Crossmembers & sculpted underbody LiFePO4 battery pack housing with cooling fins
    for (const cz of [0.58, 0.96, 1.24, 1.56, 1.78]) {
      addThickBox(poolTimber, 0, 0.38, cz, 0.92, 0.065, 0.075, colDarkWalnut);
    }
    // Front electric traction battery enclosure (low center of gravity)
    addThickBox(poolTimber, 0, 0.285, 0.92, 0.76, 0.16, 0.58, colEspresso, { aoStrength: 0.40 });
    for (let i = 0; i < 10; i++) {
      const fz = 0.67 + i * 0.055;
      addThickBox(poolBrass, 0, 0.205, fz, 0.72, 0.022, 0.014, colCopper, { aoStrength: 0.38 });
    }
    // Copper high-voltage conduit tubes running back to articulated joint
    for (const sx of [-1, 1]) {
      addTubePart(poolBrass, [
        [sx * 0.22, 0.28, 0.66],
        [sx * 0.24, 0.28, 0.48],
        [sx * 0.20, 0.30, 0.34],
      ], 0.014, 8, colCopper);
    }

    // Slatted hardwood front footboard / driver floor deck
    for (let i = 0; i < 9; i++) {
      const fx = -0.44 + i * 0.11;
      addThickBox(poolTimber, fx, 0.435, 1.18, 0.092, 0.024, 1.06, i % 2 === 0 ? colEspresso : colDarkWalnut);
    }
    // Slanted toe-board at front edge
    addParametricPatch(poolTimber, 12, 8, (u, v) => {
      const x = lerp(-0.48, 0.48, u);
      const y = lerp(0.435, 0.68, v);
      const z = lerp(1.60, 1.80, v) + 0.02 * Math.sin(Math.PI * u);
      return [x, y, z];
    }, colDarkWalnut, { uvScaleU: 2, uvScaleV: 1 });

    // Sculpted Victorian curved front cowling / bonnet nose shell (Z in [1.46, 1.94])
    const hoodTopY = [[1.42, 0.94], [1.56, 0.92], [1.74, 0.85], [1.88, 0.70], [1.94, 0.50]];
    const hoodHalfW = [[1.42, 0.54], [1.62, 0.52], [1.78, 0.47], [1.94, 0.34]];
    addParametricPatch(poolPaint, 28, 20, (u, v) => {
      const z = lerp(1.42, 1.94, v);
      const w = evalSpline1D(hoodHalfW, z);
      const topY = evalSpline1D(hoodTopY, z);
      const a = lerp(-Math.PI * 0.5, Math.PI * 0.5, u);
      const x = Math.sin(a) * w;
      const arch = Math.cos(a);
      const y = lerp(0.44, topY, Math.pow(Math.max(0, arch), 0.72));
      return [x, y, z];
    }, (u, v) => {
      // Classic Tapatio livery: terracotta body with cream center stripe and Jalisco green flank band
      const distCenter = Math.abs(u - 0.5);
      if (distCenter < 0.045) return colCream;
      if (distCenter > 0.31 && distCenter < 0.365) return colJaliscoGreen;
      if (v > 0.84) return colCrimson;
      return colTerracotta;
    }, { uvScaleU: 2, uvScaleV: 2 });

    // Front ornamental horse-less nose grille (brass vertical slats inside arched brass bezel!)
    for (let s = -7; s <= 7; s++) {
      const sx = s * 0.036;
      const h = Math.sqrt(Math.max(0.01, 1 - Math.pow(sx / 0.32, 2))) * 0.25;
      addOrientedBar(poolBrass, [sx, 0.45, 1.938], [sx, 0.45 + h, 1.918], 0.006, 0.008, colBrass);
    }
    // Arched brass grille surround
    const grilleArch = [];
    for (let k = 0; k <= 20; k++) {
      const a = lerp(0, Math.PI, k / 20);
      grilleArch.push([Math.cos(a) * 0.30, 0.45 + Math.sin(a) * 0.27, 1.925 - Math.sin(a) * 0.016]);
    }
    addTubePart(poolBrass, grilleArch, 0.016, 10, colBrass);

    // Classic curved brass front bumper bar with rubber overriders & scroll ends
    const bumperPts = [];
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      const x = lerp(-0.62, 0.62, t);
      const z = 1.955 - 0.095 * Math.pow(Math.abs(x) / 0.62, 2.2);
      bumperPts.push([x, 0.36, z]);
    }
    addTubePart(poolBrass, bumperPts, 0.022, 10, colBrass);
    for (const sx of [-1, 1]) {
      addOrientedBar(poolBrass, [sx * 0.44, 0.36, 1.78], [sx * 0.44, 0.36, 1.92], 0.018, 0.018, colDarkWalnut);
      // Curved brass scroll end caps
      addSpherePart(poolBrass, sx * 0.625, 0.36, 1.86, 0.032, 0.032, 0.032, 8, 12, colBrass);
    }

    // Ornate brass dashboard crest rail & sculpted driver cockpit console
    const cowlArch = [];
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      const a = lerp(-Math.PI * 0.48, Math.PI * 0.48, t);
      cowlArch.push([Math.sin(a) * 0.54, 0.46 + Math.cos(a) * 0.485, 1.41]);
    }
    addTubePart(poolBrass, cowlArch, 0.020, 10, colBrass);

    // Analog vintage speed/battery gauge cluster on dashboard
    addThickBox(poolTimber, 0, 0.87, 1.38, 0.52, 0.14, 0.06, colDarkWalnut);
    for (const gx of [-0.14, 0, 0.14]) {
      addCylinderPart(poolBrass, gx, 0.85, 1.34, 0.044, 0.044, 0.03, 16, colBrass);
      addSpherePart(poolLeather, gx, 0.87, 1.335, 0.034, 0.034, 0.008, 8, 12, colIvory);
    }

    // Brass steering column & wooden-rimmed classic steering wheel (left-side driver)
    const steerBase = [-0.24, 0.50, 1.40];
    const steerTop = [-0.24, 0.96, 1.08];
    addOrientedBar(poolBrass, steerBase, steerTop, 0.018, 0.018, colBrass);
    const swPts = [];
    for (let k = 0; k <= 28; k++) {
      const a = (TAU * k) / 28;
      const r = 0.165;
      swPts.push([
        steerTop[0] + r * Math.cos(a),
        steerTop[1] + r * Math.sin(a) * 0.78,
        steerTop[2] - r * Math.sin(a) * 0.62,
      ]);
    }
    addTubePart(poolTimber, swPts, 0.015, 8, colEspresso);
    for (let sp = 0; sp < 4; sp++) {
      const a = (TAU * sp) / 4 + Math.PI * 0.25;
      addOrientedBar(
        poolBrass,
        steerTop,
        [steerTop[0] + 0.16 * Math.cos(a), steerTop[1] + 0.16 * Math.sin(a) * 0.78, steerTop[2] - 0.16 * Math.sin(a) * 0.62],
        0.008,
        0.008,
        colBrass
      );
    }
    addSpherePart(poolBrass, steerTop[0], steerTop[1], steerTop[2], 0.034, 0.034, 0.034, 8, 12, colBrass);

    // Sculpted Driver Bench Seat (elevated forward-facing bench behind cowl)
    addParametricPatch(poolLeather, 20, 12, (u, v) => {
      const x = lerp(-0.49, 0.49, u);
      const z = lerp(0.84, 1.18, v);
      const tuft = 0.012 * Math.cos(u * Math.PI * 6) * Math.sin(v * Math.PI);
      const bolster = 0.035 * Math.pow(Math.abs(u - 0.5) * 2, 3);
      return [x, 0.74 + 0.025 * Math.sin(v * Math.PI) + bolster + tuft, z];
    }, colCrimson, { uvScaleU: 3, uvScaleV: 2 });
    // Driver backrest
    addParametricPatch(poolLeather, 20, 12, (u, v) => {
      const x = lerp(-0.49, 0.49, u);
      const y = lerp(0.76, 1.08, v);
      const z = 0.84 - 0.07 * v + 0.012 * Math.cos(u * Math.PI * 6) * Math.sin(v * Math.PI);
      return [x, y, z];
    }, colCrimson, { uvScaleU: 3, uvScaleV: 2 });
    // Driver seat pedestal box
    addThickBox(poolPaint, 0, 0.59, 0.99, 0.96, 0.30, 0.34, colTerracotta);
    addThickBox(poolBrass, 0, 0.74, 0.99, 0.99, 0.025, 0.36, colBrass);

    // Sweeping curved Victorian front wheel fenders wrapping over front wheels
    for (const sx of [-1, 1]) {
      addParametricPatch(poolPaint, 10, 26, (u, v) => {
        const a = lerp(-0.28, Math.PI + 0.42, v);
        const r = R_FRONT + 0.072;
        const xIn = sx * 0.56;
        const xOut = sx * 0.845;
        const x = lerp(xIn, xOut, u);
        const crown = 0.022 * Math.sin(u * Math.PI);
        const y = R_FRONT + Math.sin(a) * r + crown;
        const z = Z_FRONT_AXLE + Math.cos(a) * r;
        return [x, Math.max(0.28, y), z];
      }, (u) => {
        if (u > 0.86 || u < 0.12) return colBrass;
        if (u > 0.44 && u < 0.56) return colCream;
        return colCrimson;
      }, { uvScaleU: 1, uvScaleV: 3 });
      // Brass fender support stays
      for (const ang of [0.55, 2.35]) {
        const pFender = [sx * 0.70, R_FRONT + Math.sin(ang) * (R_FRONT + 0.068), Z_FRONT_AXLE + Math.cos(ang) * (R_FRONT + 0.068)];
        const pFrame = [sx * 0.48, 0.40, Z_FRONT_AXLE + Math.cos(ang) * 0.18];
        addOrientedBar(poolBrass, pFrame, pFender, 0.010, 0.010, colBrass);
      }
    }

    nodeMap.set("Lead_Module_Chassis", scene.addNode({ name: "Lead_Module_Chassis", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Articulated_Bellows_Or_Fuselage
  //    Central fifth-wheel turntable articulation ring, pleated accordion bellows
  //    coupling between the steerable front carriage and main rear passenger tub,
  //    flexible conduit loom, and sculpted brass entry running boards.
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Articulated_Bellows_Or_Fuselage");
    const poolBellows = createPrimPool(grp, matRubberTire, "articulated_bellows_folds");
    const poolBrass = createPrimPool(grp, matPolishedBrass, "articulated_turntable_brass");
    const poolTimber = createPrimPool(grp, matEspressoTimber, "articulated_running_boards");
    const poolPaint = createPrimPool(grp, matCoachPaint, "articulated_step_aprons");

    // Fifth-wheel turntable bearing rings centered at (0, 0.44, 0.56)
    const zPivot = 0.56;
    const mbTurntable = poolBrass.get(2000);
    mbTurntable.addRing(0, 0.36, zPivot, 0.16, 0.38, 0.045, 36, colBrass, { aoStrength: 0.30 });
    mbTurntable.addRing(0, 0.405, zPivot, 0.22, 0.34, 0.035, 36, colCopper, { aoStrength: 0.25 });
    mbTurntable.addCylinder(0, 0.34, zPivot, 0.065, 0.065, 0.15, 18, colDarkWalnut, { aoStrength: 0.32 });

    // Articulated bolts around turntable circumference
    for (let i = 0; i < 16; i++) {
      const a = (TAU * i) / 16;
      addCylinderPart(poolBrass, Math.cos(a) * 0.31, 0.43, zPivot + Math.sin(a) * 0.31, 0.011, 0.011, 0.025, 8, colBrass);
    }

    // Sculpted Accordion Pleated Bellows / Flexible Coupling (Z from +0.26 to +0.82)
    // Gives authentic articulated transit-meets-calandria engineering identity!
    const nPleats = 9;
    addParametricPatch(poolBellows, 36, nPleats * 4, (u, v) => {
      const z = lerp(0.24, 0.80, v);
      const pleatPhase = v * nPleats * TAU;
      const pleat = 0.036 * Math.sin(pleatPhase);
      const a = u * TAU;
      const rx = 0.48 + pleat;
      const ry = 0.20 + pleat * 0.72;
      const x = Math.cos(a) * rx;
      const y = 0.44 + Math.sin(a) * ry;
      return [x, Math.max(0.22, y), z];
    }, (u, v) => {
      const ridge = Math.sin(v * nPleats * TAU);
      return ridge > 0.3 ? shadeColor(colBellows, 1.32) : shadeColor(colBellows, 0.82);
    }, { uvScaleU: 4, uvScaleV: 6, aoStrength: 0.35 });

    // Brass clamping frames sealing front & rear bellows collars
    for (const cz of [0.24, 0.52, 0.80]) {
      const ringPts = [];
      for (let k = 0; k <= 32; k++) {
        const a = (TAU * k) / 32;
        ringPts.push([Math.cos(a) * 0.505, 0.44 + Math.sin(a) * 0.225, cz]);
      }
      addTubePart(poolBrass, ringPts, 0.016, 8, cz === 0.52 ? colCopper : colBrass);
    }

    // Articulated hydraulic steering dampers connecting pivot frame to rear coach floor
    for (const sx of [-1, 1]) {
      addOrientedBar(poolBrass, [sx * 0.32, 0.36, 0.72], [sx * 0.44, 0.36, 0.20], 0.018, 0.018, colCopper);
      addOrientedBar(poolTimber, [sx * 0.36, 0.36, 0.54], [sx * 0.42, 0.36, 0.24], 0.024, 0.024, colDarkWalnut);
    }

    // Low-slung open-step Victorian entry running boards with brass kickplates
    for (const sx of [-1, 1]) {
      addThickBox(poolTimber, sx * 0.74, 0.27, 0.16, 0.24, 0.036, 0.62, colEspresso, { aoStrength: 0.32 });
      addThickBox(poolBrass, sx * 0.85, 0.275, 0.16, 0.022, 0.044, 0.62, colBrass);
      // Grip tread ribs
      for (let r = 0; r < 6; r++) {
        const rz = -0.10 + r * 0.104;
        addThickBox(poolBrass, sx * 0.74, 0.292, rz, 0.20, 0.010, 0.018, colCopper);
      }
      // Step hanger brackets descending from chassis
      for (const bz of [-0.08, 0.40]) {
        addOrientedBar(poolPaint, [sx * 0.54, 0.38, bz], [sx * 0.74, 0.27, bz], 0.016, 0.024, colCrimson);
      }
      // Swept brass entry grab handrail curving beside step
      const railPts = sampleCatmullRom([
        [sx * 0.64, 0.48, 0.42],
        [sx * 0.66, 0.84, 0.36],
        [sx * 0.66, 1.06, 0.22],
        [sx * 0.64, 1.06, 0.04],
      ], 6);
      addTubePart(poolBrass, railPts, 0.014, 10, colBrass);
    }

    nodeMap.set(
      "Articulated_Bellows_Or_Fuselage",
      scene.addNode({
        name: "Articulated_Bellows_Or_Fuselage",
        mesh: grp.index,
        extras: { articulationPivot: [0, 0.44, zPivot] },
      })
    );
  }

  // =========================================================================
  // 3. Trailing_Module_Or_Tail
  //    Main sculpted Tapatia Victoria passenger coach tub, curved boat-tail panels,
  //    crimson/terracotta/cream/green pinstriping, tufted velvet rear sofa,
  //    rear battery luggage trunk with leather straps & brass clasps, rear fenders.
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Trailing_Module_Or_Tail");
    const poolPaint = createPrimPool(grp, matCoachPaint, "coach_tub_paint");
    const poolTimber = createPrimPool(grp, matEspressoTimber, "coach_floor_timber");
    const poolBrass = createPrimPool(grp, matPolishedBrass, "coach_brass_scrolls");
    const poolVelvet = createPrimPool(grp, matCanvasVelvet, "coach_tufted_velvet");

    // Rear carriage structural chassis rails & rear leaf springs
    for (const sx of [-1, 1]) {
      addThickBox(poolTimber, sx * 0.48, 0.40, -0.78, 0.08, 0.095, 2.08, colEspresso, { aoStrength: 0.36 });
      // Multi-leaf rear suspension springs spanning rear axle
      for (let leaf = 0; leaf < 5; leaf++) {
        const yOff = leaf * 0.016;
        const halfSpan = 0.44 - leaf * 0.06;
        const pts = [];
        for (let k = 0; k <= 14; k++) {
          const t = k / 14;
          const lz = Z_REAR_AXLE + lerp(-halfSpan, halfSpan, t);
          const sag = -0.055 * Math.sin(Math.PI * t);
          pts.push([sx * 0.54, 0.54 + yOff + sag, lz]);
        }
        addTubePart(poolTimber, pts, 0.017, 6, leaf === 0 ? colBrass : colDarkWalnut);
      }
      for (const sz of [-0.44, 0.44]) {
        addCylinderPart(poolBrass, sx * 0.54, 0.46, Z_REAR_AXLE + sz, 0.028, 0.028, 0.085, 10, colBrass);
      }
    }
    for (const cz of [0.16, -0.32, -0.76, -1.16, -1.62]) {
      addThickBox(poolTimber, 0, 0.40, cz, 1.02, 0.07, 0.08, colDarkWalnut);
    }

    // Slatted hardwood passenger cabin floor deck
    for (let i = 0; i < 11; i++) {
      const fx = -0.55 + i * 0.11;
      addThickBox(poolTimber, fx, 0.455, -0.70, 0.094, 0.024, 1.88, i % 2 === 0 ? colEspresso : colDarkWalnut);
    }

    // Sculpted Victoria / Calandria Boat-Tail Coach Tub (Z from -1.78 to +0.26)
    const tubTopY = [
      [-1.78, 1.18], [-1.62, 1.24], [-1.25, 1.22], [-0.82, 1.12],
      [-0.42, 0.90], [-0.08, 0.80], [0.26, 0.78],
    ];
    const tubHalfW = [
      [-1.78, 0.48], [-1.60, 0.58], [-1.22, 0.62], [-0.72, 0.61],
      [-0.25, 0.58], [0.26, 0.56],
    ];
    // Curved rear-wrap coach shell (left flank, rounded back, right flank)
    addParametricPatch(poolPaint, 48, 22, (u, v) => {
      // u traverses right side -> rear rounded stern -> left side
      const a = lerp(-Math.PI * 0.52, Math.PI * 0.52, u);
      const sideFactor = Math.abs(Math.sin(a));
      const zBack = -1.78;
      const zFront = 0.26;
      // Blend from back stern (cos(a)=1) to side walls (|sin(a)|=1)
      const z = lerp(zBack, zFront, Math.pow(sideFactor, 1.65) * 1.0);
      const w = evalSpline1D(tubHalfW, z);
      const topY = evalSpline1D(tubTopY, z);
      const botY = 0.44 + 0.08 * Math.pow(1 - v, 2);
      const y = lerp(botY, topY, v);
      const belly = 0.055 * Math.sin(v * Math.PI);
      const x = Math.sin(a) * (w + belly);
      return [x, y, z];
    }, (u, v) => {
      if (v > 0.86) return colCrimson;
      if (v > 0.78 && v < 0.83) return colCream;
      if (v > 0.44 && v < 0.51) return colJaliscoGreen;
      if (v < 0.14) return colDarkWalnut;
      return colTerracotta;
    }, { uvScaleU: 4, uvScaleV: 2, aoStrength: 0.30 });

    // Ornate gilded brass beltline trim molding tracing the upper rim of the coach tub
    const beltPts = [];
    for (let k = 0; k <= 40; k++) {
      const u = k / 40;
      const a = lerp(-Math.PI * 0.52, Math.PI * 0.52, u);
      const z = lerp(-1.78, 0.26, Math.pow(Math.abs(Math.sin(a)), 1.65));
      const w = evalSpline1D(tubHalfW, z);
      const topY = evalSpline1D(tubTopY, z);
      beltPts.push([Math.sin(a) * (w + 0.015), topY + 0.008, z]);
    }
    addTubePart(poolBrass, beltPts, 0.018, 10, colBrass);

    // Lower brass pin-rail molding
    const lowPts = [];
    for (let k = 0; k <= 36; k++) {
      const u = k / 36;
      const a = lerp(-Math.PI * 0.52, Math.PI * 0.52, u);
      const z = lerp(-1.78, 0.26, Math.pow(Math.abs(Math.sin(a)), 1.65));
      const w = evalSpline1D(tubHalfW, z);
      lowPts.push([Math.sin(a) * (w + 0.042), 0.56, z]);
    }
    addTubePart(poolBrass, lowPts, 0.012, 8, colCream);

    // Tufted Deep Crimson Velvet Rear Passenger Sofa (facing forward +Z)
    addParametricPatch(poolVelvet, 26, 14, (u, v) => {
      const x = lerp(-0.54, 0.54, u);
      const z = lerp(-1.42, -0.88, v);
      const tuft = 0.015 * Math.cos(u * Math.PI * 7) * Math.sin(v * Math.PI * 3);
      const edgeLift = 0.04 * Math.pow(Math.abs(u - 0.5) * 2, 3);
      return [x, 0.72 + 0.03 * Math.sin(v * Math.PI) + edgeLift + tuft, z];
    }, (u, v) => {
      const t = Math.cos(u * Math.PI * 7) * Math.sin(v * Math.PI * 3);
      return t > 0 ? colCrimson : colDeepCrimson;
    }, { uvScaleU: 3, uvScaleV: 2 });
    // High curved Victorian tufted backrest
    addParametricPatch(poolVelvet, 28, 16, (u, v) => {
      const x = lerp(-0.54, 0.54, u);
      const y = lerp(0.73, 1.32, v);
      const curve = 0.14 * Math.pow(Math.abs(u - 0.5) * 2, 2.2);
      const tuft = 0.016 * Math.cos(u * Math.PI * 7) * Math.sin(v * Math.PI * 4);
      const z = -1.42 - 0.12 * v + curve + tuft;
      return [x, y, z];
    }, (u, v) => {
      const t = Math.cos(u * Math.PI * 7) * Math.sin(v * Math.PI * 4);
      return t > 0.1 ? colCrimson : colDeepCrimson;
    }, { uvScaleU: 3, uvScaleV: 2 });

    // Brass-studded armrest bolsters flanking rear sofa
    for (const sx of [-1, 1]) {
      const armPts = sampleCatmullRom([
        [sx * 0.55, 0.88, -0.92],
        [sx * 0.56, 0.94, -1.16],
        [sx * 0.56, 1.02, -1.40],
      ], 6);
      addTubePart(poolVelvet, armPts, 0.048, 12, colDeepCrimson);
      addSpherePart(poolBrass, sx * 0.55, 0.88, -0.90, 0.042, 0.042, 0.042, 8, 12, colBrass);
    }

    // Opposite compact rear-facing velvet jump bench behind articulated bulkhead
    addParametricPatch(poolVelvet, 18, 10, (u, v) => {
      const x = lerp(-0.46, 0.46, u);
      const z = lerp(-0.18, 0.16, v);
      const tuft = 0.010 * Math.cos(u * Math.PI * 5) * Math.sin(v * Math.PI);
      return [x, 0.70 + 0.02 * Math.sin(v * Math.PI) + tuft, z];
    }, colCrimson, { uvScaleU: 2, uvScaleV: 1 });
    addThickBox(poolTimber, 0, 0.57, -0.02, 0.94, 0.25, 0.34, colEspresso);

    // Rear Victorian Luggage / Secondary Battery Trunk mounted at stern (Z from -1.94 to -1.68)
    addThickBox(poolTimber, 0, 0.68, -1.80, 0.86, 0.42, 0.28, colEspresso, { aoStrength: 0.32 });
    addThickBox(poolPaint, 0, 0.68, -1.93, 0.82, 0.38, 0.025, colCrimson);
    // Brass corner protectors & double leather straps with brass buckles
    for (const sx of [-1, 1]) {
      for (const sy of [-0.19, 0.19]) {
        addThickBox(poolBrass, sx * 0.425, 0.68 + sy, -1.80, 0.036, 0.036, 0.295, colBrass);
      }
      addThickBox(poolTimber, sx * 0.26, 0.68, -1.942, 0.045, 0.43, 0.016, colDarkWalnut);
      addThickBox(poolBrass, sx * 0.26, 0.72, -1.952, 0.058, 0.045, 0.014, colBrass);
    }
    // Rear chrome/brass decorative bumper rail
    const rearBumper = [];
    for (let k = 0; k <= 20; k++) {
      const t = k / 20;
      const x = lerp(-0.62, 0.62, t);
      const z = -1.96 + 0.075 * Math.pow(Math.abs(x) / 0.62, 2.0);
      rearBumper.push([x, 0.40, z]);
    }
    addTubePart(poolBrass, rearBumper, 0.020, 10, colBrass);

    // Tall curved sweeping rear fenders arching over the large rear wheels
    for (const sx of [-1, 1]) {
      addParametricPatch(poolPaint, 10, 30, (u, v) => {
        const a = lerp(-0.32, Math.PI + 0.35, v);
        const r = R_REAR + 0.078;
        const xIn = sx * 0.58;
        const xOut = sx * 0.855;
        const x = lerp(xIn, xOut, u);
        const crown = 0.024 * Math.sin(u * Math.PI);
        const y = R_REAR + Math.sin(a) * r + crown;
        const z = Z_REAR_AXLE + Math.cos(a) * r;
        return [x, Math.max(0.32, y), z];
      }, (u) => {
        if (u > 0.86 || u < 0.12) return colBrass;
        if (u > 0.44 && u < 0.56) return colCream;
        return colCrimson;
      }, { uvScaleU: 1, uvScaleV: 3 });
      for (const ang of [0.65, 2.45]) {
        const pFender = [sx * 0.72, R_REAR + Math.sin(ang) * (R_REAR + 0.074), Z_REAR_AXLE + Math.cos(ang) * (R_REAR + 0.074)];
        const pFrame = [sx * 0.52, 0.48, Z_REAR_AXLE + Math.cos(ang) * 0.24];
        addOrientedBar(poolBrass, pFrame, pFender, 0.011, 0.011, colBrass);
      }
    }

    nodeMap.set("Trailing_Module_Or_Tail", scene.addNode({ name: "Trailing_Module_Or_Tail", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Bogies_Wheels_Or_Skids
  //    4 iconic vintage-meets-modern spoked electric carriage wheels resting
  //    EXACTLY at Y = 0.0000:
  //      - Front steerable wheels (R=0.34m, 16 spokes)
  //      - Rear large electric hub-drive wheels (R=0.48m, 20 spokes)
  //    Includes sculpted rubber tire tread, cream sidewall ring, felloe rim,
  //    brass hubcap, brake rotor & electric in-wheel motor housing, and axles.
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Bogies_Wheels_Or_Skids");
    const poolTire = createPrimPool(grp, matRubberTire, "wheel_rubber_tires");
    const poolRim = createPrimPool(grp, matCoachPaint, "wheel_crimson_felloes");
    const poolBrass = createPrimPool(grp, matPolishedBrass, "wheel_brass_spokes_hubs");
    const poolAxle = createPrimPool(grp, matEspressoTimber, "wheel_axles_motors");

    const buildCarriageWheel = (wx, wz, radius, halfW, nSpokes, isLeft, hasHubMotor) => {
      const dir = isLeft ? 1 : -1;
      const rInner = radius * 0.78;
      const rCreamIn = radius * 0.80;
      const rCreamOut = radius * 0.865;

      // Sculpted tire carcass + cream sidewall accent band
      const tireProfile = [
        [-halfW * 0.72, rInner],
        [-halfW * 0.96, radius * 0.84],
        [-halfW * 1.00, radius * 0.94],
        [-halfW * 0.72, radius * 1.00],
        [0.0, radius * 1.00],
        [halfW * 0.72, radius * 1.00],
        [halfW * 1.00, radius * 0.94],
        [halfW * 0.96, radius * 0.84],
        [halfW * 0.72, rInner],
        [-halfW * 0.72, rInner],
      ];
      addLatheX(poolTire, wx, radius, wz, tireProfile, 44, (s, rMid) => {
        if (rMid >= rCreamIn && rMid <= rCreamOut && s >= 0 && s <= 8) return colCream;
        return colTireBlack;
      }, { aoStrength: 0.28 });

      // Molded tread lugs around tire crown (keeps lowest radius cleanly at 0.0000!)
      const nLugs = Math.round(radius * 90);
      for (let l = 0; l < nLugs; l++) {
        const a = (TAU * l) / nLugs;
        const rLug = radius * 0.996;
        const ly = radius + Math.sin(a) * rLug;
        const lz = wz + Math.cos(a) * rLug;
        addThickBox(poolTire, wx, ly, lz, halfW * 1.25, 0.008, 0.016, colTireBlack, { aoStrength: 0.20 });
      }

      // Deep-dish crimson painted wooden felloe rim + brass pinstripe ring
      const rimProfile = [
        [-halfW * 0.68, rInner * 0.94],
        [-halfW * 0.72, rInner * 1.01],
        [halfW * 0.72, rInner * 1.01],
        [halfW * 0.68, rInner * 0.94],
        [0.0, rInner * 0.91],
        [-halfW * 0.68, rInner * 0.94],
      ];
      addLatheX(poolRim, wx, radius, wz, rimProfile, 40, colCrimson);

      // Brass rim hoop on outer face
      const hoopPts = [];
      for (let k = 0; k <= 36; k++) {
        const a = (TAU * k) / 36;
        hoopPts.push([wx + dir * halfW * 0.73, radius + Math.sin(a) * rInner * 0.975, wz + Math.cos(a) * rInner * 0.975]);
      }
      addTubePart(poolBrass, hoopPts, 0.009, 8, colBrass);

      // Radial double-laced carriage spokes (crimson/brass accents)
      const rHub = hasHubMotor ? 0.145 : 0.088;
      for (let sp = 0; sp < nSpokes; sp++) {
        const a = (TAU * sp) / nSpokes;
        const innerX = wx + dir * (sp % 2 === 0 ? 0.022 : -0.022);
        const outerX = wx;
        const pIn = [innerX, radius + Math.sin(a) * rHub, wz + Math.cos(a) * rHub];
        const pOut = [outerX, radius + Math.sin(a) * (rInner * 0.935), wz + Math.cos(a) * (rInner * 0.935)];
        addOrientedBar(sp % 2 === 0 ? poolBrass : poolRim, pIn, pOut, 0.009, 0.009, sp % 2 === 0 ? colBrass : colCrimson);
      }

      // Ornate domed brass hubcap on outer face
      const capProfile = [
        [0, rHub * 0.96],
        [dir * 0.028, rHub * 0.92],
        [dir * 0.056, rHub * 0.64],
        [dir * 0.082, rHub * 0.36],
        [dir * 0.095, 0.0],
      ];
      addLatheX(poolBrass, wx + dir * 0.02, radius, wz, capProfile, 24, colBrass);

      // Electric in-wheel hub motor housing (ribbed copper/espresso drum) & brake rotor
      if (hasHubMotor) {
        const motorProfile = [
          [-dir * 0.095, 0.055],
          [-dir * 0.095, rHub * 1.02],
          [dir * 0.030, rHub * 1.02],
          [dir * 0.030, 0.055],
        ];
        addLatheX(poolAxle, wx, radius, wz, motorProfile, 28, colDarkWalnut);
        // Cooling fins
        for (let f = 0; f < 5; f++) {
          const fx = wx - dir * (0.015 + f * 0.018);
          const finProfile = [[fx - 0.004, rHub * 1.01], [fx - 0.004, rHub * 1.09], [fx + 0.004, rHub * 1.09], [fx + 0.004, rHub * 1.01]];
          addLatheX(poolBrass, 0, radius, wz, finProfile, 28, colCopper);
        }
      } else {
        // Front disc brake rotor
        addLatheX(poolBrass, wx - dir * 0.032, radius, wz, [[-0.008, 0.04], [-0.008, 0.13], [0.008, 0.13], [0.008, 0.04]], 24, colCopper);
      }
    };

    buildCarriageWheel(X_FRONT_TRACK, Z_FRONT_AXLE, R_FRONT, 0.058, 16, true, false);
    buildCarriageWheel(-X_FRONT_TRACK, Z_FRONT_AXLE, R_FRONT, 0.058, 16, false, false);
    buildCarriageWheel(X_REAR_TRACK, Z_REAR_AXLE, R_REAR, 0.068, 20, true, true);
    buildCarriageWheel(-X_REAR_TRACK, Z_REAR_AXLE, R_REAR, 0.068, 20, false, true);

    // Front steerable beam axle & tie-rod linkage
    addOrientedBar(poolAxle, [-X_FRONT_TRACK + 0.06, R_FRONT, Z_FRONT_AXLE], [X_FRONT_TRACK - 0.06, R_FRONT, Z_FRONT_AXLE], 0.028, 0.028, colDarkWalnut);
    addOrientedBar(poolBrass, [-X_FRONT_TRACK + 0.12, R_FRONT - 0.03, Z_FRONT_AXLE - 0.08], [X_FRONT_TRACK - 0.12, R_FRONT - 0.03, Z_FRONT_AXLE - 0.08], 0.012, 0.012, colBrass);

    // Rear solid electric drive axle beam & central inverter differential housing
    addOrientedBar(poolAxle, [-X_REAR_TRACK + 0.10, R_REAR, Z_REAR_AXLE], [X_REAR_TRACK - 0.10, R_REAR, Z_REAR_AXLE], 0.034, 0.034, colDarkWalnut);
    addSpherePart(poolAxle, 0, R_REAR, Z_REAR_AXLE, 0.14, 0.12, 0.13, 12, 16, colEspresso);
    addThickBox(poolBrass, 0, R_REAR + 0.02, Z_REAR_AXLE - 0.12, 0.16, 0.10, 0.04, colCopper);

    nodeMap.set(
      "Bogies_Wheels_Or_Skids",
      scene.addNode({
        name: "Bogies_Wheels_Or_Skids",
        mesh: grp.index,
        extras: { frontRadiusM: R_FRONT, rearRadiusM: R_REAR },
      })
    );
  }

  // =========================================================================
  // 5. Cabin_Glazing_And_Doors
  //    Wrap-around curved amber-tinted front windshield in brass frame,
  //    twin cutaway low carriage doors with brass latches & hinges,
  //    and curved brass-framed side opera weather-deflector glass panels.
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_And_Doors");
    const poolGlass = createPrimPool(grp, matWarmGlass, "cabin_amber_glazing");
    const poolBrass = createPrimPool(grp, matPolishedBrass, "cabin_door_brass_frames");
    const poolPaint = createPrimPool(grp, matCoachPaint, "cabin_cutaway_doors");

    // Curved Front Amber-Tinted Windshield above front dashboard cowl (Z ~ 1.38..1.28, Y ~ 0.94..1.50)
    addParametricPatch(poolGlass, 22, 10, (u, v) => {
      const a = lerp(-Math.PI * 0.44, Math.PI * 0.44, u);
      const x = Math.sin(a) * 0.54;
      const y = lerp(0.95, 1.50, v);
      const z = 1.40 - 0.12 * v - 0.14 * Math.pow(Math.sin(a), 2);
      return [x, y, z];
    }, hexToLinear("#FFB74D", 0.35), { aoStrength: 0.05 });

    // Brass perimeter windshield frame (bottom, top, left/right stanchions & center divider)
    const wsTop = [];
    const wsBot = [];
    for (let k = 0; k <= 22; k++) {
      const a = lerp(-Math.PI * 0.44, Math.PI * 0.44, k / 22);
      const x = Math.sin(a) * 0.545;
      const zCurve = 0.14 * Math.pow(Math.sin(a), 2);
      wsBot.push([x, 0.94, 1.40 - zCurve]);
      wsTop.push([x, 1.51, 1.28 - zCurve]);
    }
    addTubePart(poolBrass, wsBot, 0.014, 8, colBrass);
    addTubePart(poolBrass, wsTop, 0.014, 8, colBrass);
    for (const endIdx of [0, 11, 22]) {
      addOrientedBar(poolBrass, wsBot[endIdx], wsTop[endIdx], 0.012, 0.012, colBrass);
    }

    // Twin Cutaway Low Victorian Passenger Entry Doors (both sides X = ±0.57, Z in [-0.28, +0.20])
    for (const sx of [-1, 1]) {
      // Sculpted door panel
      addThickBox(poolPaint, sx * 0.575, 0.62, -0.04, 0.036, 0.34, 0.48, colCrimson, { aoStrength: 0.28 });
      // Cream & Jalisco green inset medallion panel on exterior
      addThickBox(poolPaint, sx * 0.594, 0.62, -0.04, 0.012, 0.22, 0.34, colCream);
      addThickBox(poolPaint, sx * 0.602, 0.62, -0.04, 0.008, 0.14, 0.24, colJaliscoGreen);
      // Brass hinges (rear edge) & curved brass lever latch (front edge)
      for (const hy of [0.52, 0.72]) {
        addCylinderPart(poolBrass, sx * 0.595, hy, -0.27, 0.012, 0.012, 0.045, 8, colBrass);
      }
      addSpherePart(poolBrass, sx * 0.618, 0.71, 0.14, 0.022, 0.018, 0.032, 8, 10, colBrass);
      // Door top brass sill cap
      addThickBox(poolBrass, sx * 0.575, 0.795, -0.04, 0.048, 0.022, 0.50, colBrass);

      // Curved Brass-Framed Side Opera Deflector Glass behind canopy stanchions
      addParametricPatch(poolGlass, 10, 12, (u, v) => {
        const z = lerp(-1.54, -0.98, u);
        const y = lerp(1.16, 1.88, v);
        const x = sx * (0.615 - 0.02 * Math.sin(u * Math.PI));
        return [x, y, z];
      }, hexToLinear("#FFB74D", 0.32), { aoStrength: 0.05 });
      addOrientedBar(poolBrass, [sx * 0.615, 1.15, -0.98], [sx * 0.615, 1.90, -0.98], 0.011, 0.011, colBrass);
      addOrientedBar(poolBrass, [sx * 0.615, 1.15, -1.54], [sx * 0.615, 1.88, -1.54], 0.011, 0.011, colBrass);
      addOrientedBar(poolBrass, [sx * 0.615, 1.15, -1.54], [sx * 0.615, 1.15, -0.98], 0.012, 0.012, colBrass);
    }

    nodeMap.set("Cabin_Glazing_And_Doors", scene.addNode({ name: "Cabin_Glazing_And_Doors", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Roof_Pantograph_Rotors_Or_HVAC
  //    Signature arched collapsible Victorian cream canvas canopy (#E6C79C)
  //    with scalloped fringe valance, articulated brass scissor folding bows,
  //    ornamental brass finials, and low-profile bronze-gold solar assist PV array.
  //    Apex sits cleanly near Y = 2.248 m (spec heightY = 2.25 m).
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Pantograph_Rotors_Or_HVAC");
    const poolCanvas = createPrimPool(grp, matCanvasVelvet, "canopy_cream_canvas");
    const poolBrass = createPrimPool(grp, matPolishedBrass, "canopy_brass_ribs_finials");
    const poolSolar = createPrimPool(grp, matEspressoTimber, "canopy_solar_bronze_panel");

    // Canopy outer perimeter spans Z in [-1.74, +1.30], X in [-0.82, +0.82], crown Y = 2.18
    const zCanopyMin = -1.74;
    const zCanopyMax = 1.30;
    const xCanopyHalf = 0.80;

    addParametricPatch(poolCanvas, 32, 34, (u, v) => {
      const z = lerp(zCanopyMin, zCanopyMax, v);
      const tX = lerp(-1, 1, u);
      const x = tX * xCanopyHalf;
      // Gentle arched dome lengthwise + smooth barrel camber crosswise
      const camZ = 0.14 * Math.sin(Math.PI * v);
      const camX = 0.12 * (1 - tX * tX);
      const y = 1.92 + camZ + camX;
      return [x, y, z];
    }, (u, v) => {
      const stripe = Math.abs(Math.sin(u * Math.PI * 10));
      if (v < 0.04 || v > 0.96) return colCrimson;
      if (u < 0.05 || u > 0.95) return colJaliscoGreen;
      return stripe > 0.92 ? colCream : colIvory;
    }, { uvScaleU: 4, uvScaleV: 4, aoStrength: 0.18 });

    // Scalloped decorative valance fringe hanging along left, right, front & rear canopy edges
    for (const sx of [-1, 1]) {
      addParametricPatch(poolCanvas, 36, 4, (u, v) => {
        const z = lerp(zCanopyMin, zCanopyMax, u);
        const camZ = 0.14 * Math.sin(Math.PI * u);
        const scallop = 0.055 * Math.abs(Math.sin(u * Math.PI * 12));
        const y = lerp(1.92 + camZ - 0.095 - scallop, 1.92 + camZ, v);
        const x = sx * (xCanopyHalf + 0.008 * (1 - v));
        return [x, y, z];
      }, (u, v) => (v < 0.25 ? colAmber : colCrimson), { aoStrength: 0.16 });
    }
    for (const sz of [zCanopyMin, zCanopyMax]) {
      addParametricPatch(poolCanvas, 24, 4, (u, v) => {
        const tX = lerp(-1, 1, u);
        const x = tX * xCanopyHalf;
        const camX = 0.12 * (1 - tX * tX);
        const scallop = 0.045 * Math.abs(Math.sin(u * Math.PI * 9));
        const y = lerp(1.92 + camX - 0.085 - scallop, 1.92 + camX, v);
        return [x, y, sz];
      }, (u, v) => (v < 0.25 ? colAmber : colCrimson), { aoStrength: 0.16 });
    }

    // Internal brass canopy structural ribs arching transversely
    for (let r = 0; r < 6; r++) {
      const v = r / 5;
      const z = lerp(zCanopyMin + 0.04, zCanopyMax - 0.04, v);
      const camZ = 0.14 * Math.sin(Math.PI * v);
      const ribPts = [];
      for (let k = 0; k <= 16; k++) {
        const tX = lerp(-1, 1, k / 16);
        ribPts.push([tX * xCanopyHalf, 1.905 + camZ + 0.12 * (1 - tX * tX), z]);
      }
      addTubePart(poolBrass, ribPts, 0.014, 8, colBrass);
    }

    // 4 Main Vertical Brass Stanchions + Articulated Victorian Landau Scissor Bows!
    for (const sx of [-1, 1]) {
      // Front stanchion beside cowl
      addOrientedBar(poolBrass, [sx * 0.56, 0.92, 1.24], [sx * 0.72, 1.94, 1.22], 0.016, 0.016, colBrass);
      // Mid stanchion behind entry step
      addOrientedBar(poolBrass, [sx * 0.60, 0.88, -0.36], [sx * 0.76, 2.02, -0.36], 0.016, 0.016, colBrass);
      // Rear stanchion anchoring to coach tub corner
      addOrientedBar(poolBrass, [sx * 0.58, 1.18, -1.56], [sx * 0.74, 1.96, -1.60], 0.018, 0.018, colBrass);

      // Iconic S-curved folding landau scissor irons on both sides of rear quarter
      const pTopA = [sx * 0.66, 1.88, -1.26];
      const pBotA = [sx * 0.63, 1.28, -1.54];
      const pMid = [sx * 0.67, 1.56, -1.38];
      addOrientedBar(poolBrass, pBotA, pMid, 0.013, 0.008, colBrass);
      addOrientedBar(poolBrass, pMid, pTopA, 0.013, 0.008, colBrass);
      addSpherePart(poolBrass, pMid[0], pMid[1], pMid[2], 0.024, 0.024, 0.024, 8, 10, colCopper);

      // Corner brass canopy finials
      for (const fz of [zCanopyMin + 0.04, zCanopyMax - 0.04]) {
        addCylinderPart(poolBrass, sx * xCanopyHalf, 1.92, fz, 0.022, 0.010, 0.085, 10, colBrass);
        addSpherePart(poolBrass, sx * xCanopyHalf, 2.01, fz, 0.024, 0.028, 0.024, 8, 10, colBrass);
      }
    }

    // Low-Profile Rooftop Solar-Assist PV Panel Array (warm dark-bronze/copper cells — strictly ZERO blue!)
    addThickBox(poolBrass, 0, 2.185, -0.22, 0.96, 0.028, 1.56, colBrass, { aoStrength: 0.14 });
    addThickBox(poolSolar, 0, 2.202, -0.22, 0.88, 0.018, 1.48, colSolarBronze, { aoStrength: 0.12 });
    // Warm gold solar busbar grid
    for (let ix = -2; ix <= 2; ix++) {
      addThickBox(poolBrass, ix * 0.175, 2.214, -0.22, 0.009, 0.006, 1.46, colCopper);
    }
    for (let iz = -3; iz <= 3; iz++) {
      addThickBox(poolBrass, 0, 2.214, -0.22 + iz * 0.21, 0.86, 0.006, 0.009, colCopper);
    }
    // Low-profile brass-trimmed roof crest rail / ventilation louver capping at Y = 2.248 m
    addThickBox(poolBrass, 0, 2.226, 0.56, 0.64, 0.042, 0.085, colBrass);
    addThickBox(poolBrass, 0, 2.226, -1.00, 0.64, 0.042, 0.085, colBrass);

    nodeMap.set("Roof_Pantograph_Rotors_Or_HVAC", scene.addNode({ name: "Roof_Pantograph_Rotors_Or_HVAC", mesh: grp.index }));
  }

  // =========================================================================
  // 7. LED_Destination_And_Lamps
  //    Twin classic brass coach carriage lanterns flanking the front cowl,
  //    warm-amber LED projector headlamps & turn signals, scrolling warm-amber
  //    LED destination board ("CENTRO • CATEDRAL • HOSPICIO"), rear ruby
  //    lanterns, amber side marker lamps, and under-canopy dome strip lights.
  // =========================================================================
  {
    const grp = scene.createMeshGroup("LED_Destination_And_Lamps");
    const poolBrass = createPrimPool(grp, matPolishedBrass, "lamp_brass_housings");
    const poolAmber = createPrimPool(grp, matWarmGlow, "lamp_warm_amber_glow");
    const poolRuby = createPrimPool(grp, matRubyGlow, "lamp_ruby_taillights");

    // Twin Ornate Brass Carriage Coach Lanterns flanking front cowling (X = ±0.64, Y = 1.18, Z = 1.44)
    for (const sx of [-1, 1]) {
      const lx = sx * 0.64;
      const ly = 1.18;
      const lz = 1.44;
      // Curved brass mounting arm from cowl
      addTubePart(poolBrass, [
        [sx * 0.51, 0.96, 1.44],
        [sx * 0.60, 1.04, 1.44],
        [lx, ly - 0.12, lz],
      ], 0.013, 8, colBrass);
      // Tapered hexagonal brass lantern body + dome cap + finial
      addCylinderPart(poolBrass, lx, ly - 0.14, lz, 0.022, 0.056, 0.08, 6, colBrass);
      addCylinderPart(poolAmber, lx, ly - 0.06, lz, 0.058, 0.066, 0.15, 6, colWarmBulb, { aoStrength: 0.02 });
      addCylinderPart(poolBrass, lx, ly + 0.09, lz, 0.088, 0.036, 0.055, 6, colBrass);
      addSpherePart(poolBrass, lx, ly + 0.165, lz, 0.024, 0.032, 0.024, 8, 10, colBrass);
      // 6 slim corner cage bars around glowing amber glass
      for (let b = 0; b < 6; b++) {
        const ba = (TAU * b) / 6;
        addOrientedBar(
          poolBrass,
          [lx + Math.cos(ba) * 0.060, ly - 0.06, lz + Math.sin(ba) * 0.060],
          [lx + Math.cos(ba) * 0.068, ly + 0.09, lz + Math.sin(ba) * 0.068],
          0.005,
          0.005,
          colBrass
        );
      }

      // Modern warm-amber LED projector headlamps embedded on front apron
      addCylinderPart(poolBrass, sx * 0.36, 0.62, 1.88, 0.058, 0.058, 0.035, 16, colBrass);
      addSpherePart(poolAmber, sx * 0.36, 0.635, 1.905, 0.048, 0.048, 0.024, 10, 14, colWarmBulb, { aoStrength: 0.02 });
      // Front amber turn signal pods beside bumper
      addThickBox(poolAmber, sx * 0.48, 0.44, 1.88, 0.095, 0.036, 0.028, colAmber, { aoStrength: 0.02 });

      // Side amber marker LEDs along running boards / coach flank
      for (const mz of [0.85, 0.16, -0.78, -1.62]) {
        addSpherePart(poolAmber, sx * 0.63, 0.56, mz, 0.016, 0.018, 0.032, 6, 8, colAmber, { aoStrength: 0.02 });
      }

      // Rear ruby-red carriage tail/brake lanterns on stern corners
      addThickBox(poolBrass, sx * 0.52, 0.90, -1.86, 0.095, 0.12, 0.055, colBrass);
      addSpherePart(poolRuby, sx * 0.52, 0.90, -1.895, 0.038, 0.044, 0.022, 10, 12, colRuby, { aoStrength: 0.02 });
      addSpherePart(poolAmber, sx * 0.52, 0.82, -1.892, 0.022, 0.022, 0.018, 8, 10, colAmber, { aoStrength: 0.02 });
    }

    // Front Roof-Edge Warm-Amber LED Destination Board ("CENTRO • CATEDRAL • HOSPICIO")
    addThickBox(poolBrass, 0, 1.99, 1.32, 0.88, 0.115, 0.045, colBrass);
    addThickBox(poolAmber, 0, 1.99, 1.348, 0.81, 0.072, 0.016, colAmber, { aoStrength: 0.02 });
    // Segmented pixel dot accents suggesting illuminated route lettering
    for (let i = -9; i <= 9; i++) {
      if (i === -3 || i === 3) continue;
      addThickBox(poolAmber, i * 0.038, 1.99, 1.358, 0.022, 0.038, 0.008, colWarmBulb, { aoStrength: 0.01 });
    }

    // Under-canopy warm interior courtesy dome lights (3 warm amber ceiling globes)
    for (const cz of [0.42, -0.35, -1.12]) {
      addCylinderPart(poolBrass, 0, 2.02, cz, 0.048, 0.062, 0.028, 14, colBrass);
      addSpherePart(poolAmber, 0, 2.00, cz, 0.042, 0.028, 0.042, 8, 12, colWarmBulb, { aoStrength: 0.02 });
    }

    nodeMap.set("LED_Destination_And_Lamps", scene.addNode({ name: "LED_Destination_And_Lamps", mesh: grp.index }));
  }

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
    parts: [rootName, ...nonRootParts],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildA10();
