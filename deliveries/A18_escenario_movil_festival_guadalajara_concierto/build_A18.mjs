#!/usr/bin/env node
/**
 * Wave-8 Articulated Vehicle Shard Builder: A18
 * Escenario Movil Festival Guadalajara Concierto (Mobile Concert Stage Rig)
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
const SHARD_ID = "A18";
const BUILDER_NAME = "build_A18.mjs";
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 1.4));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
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
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 1.0, 0.24, 1.0), 0.32, 1.04);
      mb.addVertex(cx + xo0, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, s / profile.length, shadeColor(baseCol, f));
    }
    const start1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 1.0, 0.24, 1.0), 0.32, 1.04);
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

function addCylX(pool, x0, x1, cy, cz, r, segs, rgba, opts = {}) {
  const prof = [
    [x0, 0.0],
    [x0, r],
    [x1, r],
    [x1, 0.0],
  ];
  addLatheX(pool, 0, cy, cz, prof, segs, rgba, opts);
}

function addCylZ(pool, cx, cy, z0, z1, r, segs, rgba, opts = {}) {
  const nSeg = Math.max(6, segs);
  const mb = pool.get((nSeg + 1) * 4 + 8);
  const aoStr = opts.aoStrength ?? 0.25;
  const fY = clamp((1 - aoStr) + aoStr * clamp(cy / 1.5, 0.28, 1.0), 0.34, 1.04);
  const cShaded = shadeColor(rgba, fY);
  const s0 = mb.vertexCount;
  for (let i = 0; i <= nSeg; i++) {
    const a = (TAU * i) / nSeg;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    mb.addVertex(cx + r * ca, cy + r * sa, z0, ca, sa, 0, i / nSeg, 0, cShaded);
  }
  const s1 = mb.vertexCount;
  for (let i = 0; i <= nSeg; i++) {
    const a = (TAU * i) / nSeg;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    mb.addVertex(cx + r * ca, cy + r * sa, z1, ca, sa, 0, i / nSeg, 1, cShaded);
  }
  for (let i = 0; i < nSeg; i++) {
    mb.addQuad(s0 + i, s0 + i + 1, s1 + i + 1, s1 + i);
  }
  if (opts.cap !== false) {
    const c0 = mb.addVertex(cx, cy, z0, 0, 0, -1, 0.5, 0.5, cShaded);
    const r0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      mb.addVertex(cx + r * Math.cos(a), cy + r * Math.sin(a), z0, 0, 0, -1, 0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a), cShaded);
    }
    const c1 = mb.addVertex(cx, cy, z1, 0, 0, 1, 0.5, 0.5, cShaded);
    const r1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      mb.addVertex(cx + r * Math.cos(a), cy + r * Math.sin(a), z1, 0, 0, 1, 0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a), cShaded);
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addTriangle(c0, r0 + i + 1, r0 + i);
      mb.addTriangle(c1, r1 + i, r1 + i + 1);
    }
  }
}

function buildA18() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("A18_Escenario_Movil_Festival_Guadalajara");

  // Warm Zero-Blue Festival Fleet PBR Materials
  const matLivery = scene.addMaterial("Pintura_Festival_Guadalajara", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.34,
    roughnessFactor: 0.28,
    doubleSided: true,
  });
  const matSteelTruss = scene.addMaterial("Acero_Chasis_Y_Truss_Aluminio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.26,
    doubleSided: true,
  });
  const matRubber = scene.addMaterial("Neumaticos_Fuelle_Y_Tarima", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matParotaAcoustic = scene.addMaterial("Parota_Acustica_Escenario", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.56,
    doubleSided: true,
  });
  const matCabinInterior = scene.addMaterial("Interiores_Cabina_Y_Backline", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Cabina_Ambar", {
    baseColorFactor: [0.34, 0.26, 0.19, 0.44],
    metallicFactor: 0.18,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matFestivalLed = scene.addMaterial("Pantallas_LED_Y_Faros_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.96, 0.56, 0.12],
    doubleSided: true,
  });

  // Grounded palette from WORK_QUEUE.json + Zero-Blue complementary colors
  const colIvory = hexToLinear("#E8DEC8");
  const colChampagne = hexToLinear("#D6C5AA");
  const colTerracotta = hexToLinear("#B86B43");
  const colWhite = hexToLinear("#F2EFE9");
  const colGunmetal = hexToLinear("#4A4845");
  const colAgaveJade = hexToLinear("#2D6A4F");

  const colChassis = hexToLinear("#262422");
  const colTire = hexToLinear("#1B1917");
  const colChrome = hexToLinear("#EFEAE0");
  const colAluminum = hexToLinear("#C4BEB3");
  const colParota = hexToLinear("#6E4226");
  const colParotaLight = hexToLinear("#9E6640");
  const colStageDeck = hexToLinear("#2B2926");
  const colSeat = hexToLinear("#5C2D20");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colGold = hexToLinear("#D8914E");
  const colWarmLamp = hexToLinear("#FFF0C4");
  const colRuby = hexToLinear("#D81C14");

  // Spatial dimensions matching dimensionsM: 4.2m X x 4.8m Y x 13.8m Z
  //   Center XZ = (0, 0), +Z Front Tractor Nose -> -Z Rear Stage/Generator Bay
  //   Length Z: [-6.86, +6.86] = 13.72m
  //   Width X:  [-2.08, +2.08] = 4.16m (expanded concert stage apron wings + PA fly-bars!)
  //   Height Y: [0.0000, 4.76] = 4.76m (all tires & deployed stabilizer pads grounded at Y=0.0000m!)
  const R_TIRE = 0.5100;
  const Z_STEER = 5.56;
  const Z_DRIVE_1 = 3.32;
  const Z_DRIVE_2 = 2.08;
  const Z_TRL_1 = -4.18;
  const Z_TRL_2 = -5.42;

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nodeMap = new Map();

  // Tractor cab profile splines (Z in [+2.40, +6.82])
  const cabRoofKnots = [
    [2.40, 3.68], [3.35, 3.74], [4.35, 3.64], [5.15, 2.75],
    [5.62, 1.98], [6.48, 1.72], [6.76, 1.38], [6.82, 0.72],
  ];
  const cabBeltKnots = [
    [2.40, 1.95], [4.65, 1.92], [5.65, 1.82], [6.62, 1.66], [6.82, 0.76],
  ];
  const cabHalfWKnots = [
    [2.40, 1.24], [3.60, 1.26], [4.85, 1.22], [5.65, 1.12],
    [6.45, 1.04], [6.82, 0.96],
  ];
  const cabSillY = (z) => {
    const df = z - Z_STEER;
    if (Math.abs(df) < 0.62) {
      return Math.max(0.56, R_TIRE + Math.sqrt(Math.max(0, 0.62 * 0.62 - df * df)) * 0.92);
    }
    return 0.56;
  };

  const evalCabSurface = (z, sSigned) => {
    const sign = sSigned >= 0 ? 1 : -1;
    const s = Math.abs(sSigned);
    const yTop = evalSpline1D(cabRoofKnots, z);
    const yBelt = evalSpline1D(cabBeltKnots, z);
    const yBot = cabSillY(z);
    const wHalf = evalSpline1D(cabHalfWKnots, z);

    let xAbs = 0;
    let y = yTop;
    if (s <= 0.36) {
      const t = s / 0.36;
      const topShrink = z > 4.2 && z < 5.2 ? 0.92 : 1.0;
      xAbs = wHalf * topShrink * t;
      y = yTop + 0.06 * (1 - t * t);
    } else if (s <= 0.64) {
      const t = (s - 0.36) / 0.28;
      const topShrink = z > 4.2 && z < 5.2 ? 0.92 : 1.0;
      xAbs = lerp(wHalf * topShrink, wHalf, smoothstep(0, 1, t));
      y = lerp(yTop, yBelt, t);
    } else {
      const t = (s - 0.64) / 0.36;
      const flare = Math.abs(z - Z_STEER) < 0.68 && t > 0.35 ? 0.08 * Math.sin((t - 0.35) / 0.65 * Math.PI) : 0;
      xAbs = wHalf + flare - (t > 0.85 ? 0.06 * ((t - 0.85) / 0.15) : 0);
      y = lerp(yBelt, yBot, t);
    }
    return [sign * xAbs, y, z];
  };

  // =========================================================================
  // 1. Lead_Module_Chassis (Sculpted tractor cab shell, grille, bumper, tanks & frame rails)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Lead_Module_Chassis");
    const poolPaint = createPrimPool(grp, matLivery, "a18_tractor_cab_shell");
    const poolSteel = createPrimPool(grp, matSteelTruss, "a18_tractor_chrome_frame");
    const poolRubber = createPrimPool(grp, matRubber, "a18_tractor_underbody_steps");

    // Window cutouts on cab shell (front windshield + side door windows + sleeper portholes)
    const isCabWindowOpen = (uMid, vMid) => {
      const z = 2.40 + uMid * 4.42;
      const s = Math.abs(vMid * 2 - 1);
      // Front panoramic windshield
      if (z > 4.92 && z < 5.56 && s < 0.31) return true;
      // Side cab door windows
      if (z > 4.18 && z < 5.02 && s > 0.39 && s < 0.62) return true;
      // Sleeper side porthole windows
      if (z > 2.86 && z < 3.48 && s > 0.43 && s < 0.59) return true;
      return false;
    };

    addParametricPatch(
      poolPaint,
      64,
      40,
      (u, v) => evalCabSurface(2.40 + u * 4.42, -1.0 + v * 2.0),
      (_u, v, p) => {
        const s = Math.abs(-1.0 + v * 2.0);
        // Guadalajara Festival two-tone livery: white roof, terracotta racing stripe, jade lower accent, ivory body
        if (p[1] > 3.12 && s < 0.42) return colWhite;
        if (s > 0.67 && s < 0.74) return colTerracotta;
        if (s > 0.74 && s < 0.79) return colAgaveJade;
        if (s >= 0.79) return colChampagne;
        return colIvory;
      },
      {
        groundY: 0.4,
        flip: true,
        uvScaleU: 4.4,
        uvScaleV: 2.8,
        skipCell: isCabWindowOpen,
      }
    );

    const mbSt = poolSteel.get(6000);
    const mbPt = poolPaint.get(1500);
    const mbRb = poolRubber.get(1500);

    // Rear cab sleeper bulkhead wall closing the back cleanly at Z = +2.42
    mbPt.addBox(0, 2.20, 2.42, 2.46, 2.95, 0.14, colIvory, { groundY: 0.6 });
    // Sculpted chrome front radiator grille with horizontal louver bars
    mbRb.addBox(0, 1.24, 6.80, 1.48, 0.92, 0.08, colChassis, { groundY: 0.7 });
    mbSt.addBox(0, 1.72, 6.83, 1.56, 0.08, 0.09, colChrome, { groundY: 1.6 });
    mbSt.addBox(0, 0.76, 6.83, 1.56, 0.08, 0.09, colChrome, { groundY: 0.7 });
    for (let gy = 0.88; gy <= 1.62; gy += 0.12) {
      mbSt.addBox(0, gy, 6.84, 1.42, 0.04, 0.05, colChrome, { groundY: gy });
    }
    mbSt.addBox(0, 1.24, 6.85, 0.10, 0.88, 0.06, colChrome, { groundY: 0.8 });

    // Heavy chrome wraparound front bumper with lower aero lip & tow hooks
    mbSt.addBox(0, 0.56, 6.72, 2.38, 0.34, 0.24, colChrome, { groundY: 0.38 });
    mbRb.addBox(0, 0.36, 6.70, 2.34, 0.10, 0.22, colChassis, { groundY: 0.25 });
    for (const sx of [-1, 1]) {
      mbSt.addBox(sx * 0.52, 0.44, 6.85, 0.10, 0.09, 0.08, colGunmetal, { groundY: 0.35 });
    }

    // Twin main chassis steel I-beam frame rails running from front bumper (+6.6) to trailer bogie (-6.6)
    for (const sx of [-1, 1]) {
      mbSt.addBox(sx * 0.44, 0.76, 4.10, 0.14, 0.28, 5.10, colGunmetal, { groundY: 0.6 });
      // Side cylindrical aluminum diesel tanks & ribbed entry steps
      addCylZ(poolSteel, sx * 0.96, 0.70, 3.65, 4.78, 0.29, 14, colAluminum, { aoStrength: 0.22 });
      mbRb.addBox(sx * 1.16, 0.56, 4.92, 0.22, 0.06, 0.62, colChassis, { groundY: 0.45 });
      mbRb.addBox(sx * 1.18, 0.82, 4.92, 0.22, 0.06, 0.62, colChassis, { groundY: 0.7 });
      // Molded rear drive-wheel fenders over tractor tandem axle
      mbPt.addBox(sx * 1.06, 1.08, 2.70, 0.52, 0.10, 2.55, colAgaveJade, { groundY: 0.9 });
      mbRb.addBox(sx * 1.06, 0.58, 1.44, 0.48, 0.58, 0.04, colTire, { groundY: 0.25 });
      // Hood ornament crest
      mbSt.addBox(sx * 0.0, 1.76, 6.52, 0.06, 0.09, 0.26, colGold, { groundY: 1.7 });
    }

    // Sculpted rear bumper crossmember on tractor frame
    mbSt.addBox(0, 0.72, 1.56, 2.18, 0.18, 0.18, colGunmetal, { groundY: 0.6 });

    nodeMap.set("Lead_Module_Chassis", scene.addNode({ name: "Lead_Module_Chassis", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Articulated_Bellows_Or_Fuselage (Pleated accordion coupling, fifth-wheel turntable & coiled hoses)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Articulated_Bellows_Or_Fuselage");
    const poolBellows = createPrimPool(grp, matRubber, "a18_articulated_bellows");
    const poolSteel = createPrimPool(grp, matSteelTruss, "a18_fifth_wheel_hoops");
    const poolLivery = createPrimPool(grp, matLivery, "a18_coupling_fairings");

    // High-detail pleated accordion bellows shroud joining tractor bulkhead (+2.42) to trailer front (+1.48)
    const addPleatFace = (evalPt, nu, nv, flip) => {
      addParametricPatch(
        poolBellows,
        nu,
        nv,
        evalPt,
        (u) => (Math.floor(u * 14) % 2 === 0 ? colChassis : colGunmetal),
        { groundY: 0.9, flip, uvScaleU: 6, uvScaleV: 2 }
      );
    };

    const pleatR = (u) => 0.085 * Math.sin(u * TAU * 7.0);
    // +X and -X accordion bellows walls
    for (const sx of [-1, 1]) {
      addPleatFace(
        (u, v) => [sx * (1.16 + pleatR(u)), 1.06 + v * 2.52, 1.48 + u * 0.94],
        42,
        12,
        sx > 0
      );
    }
    // Top roof bellows arch
    addPleatFace(
      (u, v) => [-1.16 + v * 2.32, 3.58 + 0.14 * Math.sin(v * Math.PI) + pleatR(u) * 0.7, 1.48 + u * 0.94],
      42,
      12,
      true
    );
    // Lower bellows skirt
    addPleatFace(
      (u, v) => [-1.16 + v * 2.32, 1.06 - Math.abs(pleatR(u)) * 0.4, 1.48 + u * 0.94],
      28,
      6,
      false
    );

    const mbSt = poolSteel.get(3200);
    const mbLv = poolLivery.get(800);

    // Fifth-wheel articulation turntable plate & kingpin housing beneath bellows
    mbSt.addCylinder(0, 0.90, 2.02, 0.62, 0.60, 0.14, 24, colGunmetal, { groundY: 0.85 });
    mbSt.addCylinder(0, 1.04, 2.02, 0.18, 0.18, 0.16, 14, colChrome, { groundY: 1.0 });
    mbSt.addRing(0, 0.92, 2.02, 0.56, 0.66, 0.09, 24, colTerracotta, { groundY: 0.9 });

    // Coiled air & hydraulic umbilical hoses visible along the articulation gap
    for (const [hx, col] of [[-0.55, colOrange], [-0.30, colChassis], [0.30, colGold], [0.55, colAgaveJade]]) {
      const pts = [];
      for (let k = 0; k <= 24; k++) {
        const t = k / 24;
        const coil = 0.06 * Math.sin(t * TAU * 5);
        pts.push([hx + coil, 1.50 - 0.38 * Math.sin(t * Math.PI), 1.48 + t * 0.94 + 0.04 * Math.cos(t * TAU * 5)]);
      }
      mbSt.addTube(pts, 0.022, 6, col, { groundY: 1.0 });
    }

    // Sculpted aerodynamic side fairing skirts bridging cab toward trailer
    for (const sx of [-1, 1]) {
      mbLv.addBox(sx * 1.24, 1.66, 1.95, 0.06, 0.72, 0.88, colChampagne, { groundY: 1.2 });
      mbLv.addBox(sx * 1.26, 1.50, 1.95, 0.04, 0.12, 0.88, colTerracotta, { groundY: 1.3 });
    }

    nodeMap.set("Articulated_Bellows_Or_Fuselage", scene.addNode({ name: "Articulated_Bellows_Or_Fuselage", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Trailing_Module_Or_Tail (Expandable mobile concert stage trailer, acoustic shell, backline & rear generator bay)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Trailing_Module_Or_Tail");
    const poolLivery = createPrimPool(grp, matLivery, "a18_stage_trailer_shell");
    const poolDeck = createPrimPool(grp, matRubber, "a18_stage_deck_wings");
    const poolWood = createPrimPool(grp, matParotaAcoustic, "a18_acoustic_parota_shell");
    const poolSteel = createPrimPool(grp, matSteelTruss, "a18_stage_stairs_rails_frames");
    const poolBack = createPrimPool(grp, matCabinInterior, "a18_concert_backline_gear");

    const mbLv = poolLivery.get(4000);
    const mbDk = poolDeck.get(3000);
    const mbWd = poolWood.get(3000);
    const mbSt = poolSteel.get(6000);
    const mbBk = poolBack.get(4000);

    // Main under-trailer structural box chassis (Z in [-6.84, +1.50])
    mbSt.addBox(0, 0.90, -2.67, 2.52, 0.34, 8.34, colGunmetal, { groundY: 0.7 });
    // Sculpted side livery skirt fascias along lower trailer apron
    for (const sx of [-1, 1]) {
      mbLv.addBox(sx * 1.28, 0.92, -1.22, 0.08, 0.42, 5.10, colIvory, { groundY: 0.7 });
      mbLv.addBox(sx * 1.31, 0.84, -1.22, 0.04, 0.12, 5.10, colAgaveJade, { groundY: 0.7 });
      mbLv.addBox(sx * 1.31, 0.98, -1.22, 0.04, 0.09, 5.10, colTerracotta, { groundY: 0.8 });
    }

    // Expanded open-air concert stage deck (main core + folded-out +X / -X apron wings out to X = ±2.06m!)
    // Total width across unfolded stage deck = 4.12m (closely matching 4.2m!)
    mbDk.addBox(0, 1.12, -1.55, 4.12, 0.14, 6.05, colStageDeck, { groundY: 1.0 });
    // Anti-slip grooved surface ribs across unfolded stage wings
    for (let z = -4.35; z <= 1.25; z += 0.35) {
      mbDk.addBox(0, 1.20, z, 4.02, 0.02, 0.08, colGunmetal, { groundY: 1.1 });
    }
    // Diagonal hinged steel support struts beneath unfolded +X and -X stage wing decks
    for (const sx of [-1, 1]) {
      for (const sz of [-3.6, -2.0, -0.4, 1.0]) {
        mbSt.addTube([[sx * 1.24, 0.72, sz], [sx * 1.98, 1.08, sz]], 0.036, 6, colGunmetal, { groundY: 0.7 });
      }
      // Yellow/amber stage lip safety edge trim
      mbLv.addBox(sx * 2.06, 1.12, -1.55, 0.06, 0.16, 6.06, colGold, { groundY: 1.0 });
    }

    // Front trailer bulkhead wall (closing the trailer behind the articulated bellows at Z = +1.48)
    mbLv.addBox(0, 2.52, 1.48, 2.60, 2.86, 0.18, colIvory, { groundY: 1.1 });
    mbLv.addBox(0, 3.82, 1.48, 2.64, 0.24, 0.22, colTerracotta, { groundY: 3.6 });

    // Curved sculpted Parota wood acoustic shell backdrop curving along rear & upper inner wall (X near -0.55)
    addParametricPatch(
      poolWood,
      36,
      14,
      (u, v) => {
        const z = -4.45 + u * 5.80;
        const curveX = -0.35 + 0.16 * Math.sin(u * Math.PI);
        const y = 1.22 + v * 2.82;
        const scallop = 0.045 * Math.sin(u * TAU * 9.0);
        return [curveX + scallop, y, z];
      },
      (u) => (Math.floor(u * 18) % 2 === 0 ? colParota : colParotaLight),
      { groundY: 1.2, flip: true, uvScaleU: 6, uvScaleV: 3 }
    );
    // Acoustic angled wood baffle fins radiating down front inner ceiling
    for (let fz = -4.0; fz <= 1.0; fz += 0.62) {
      mbWd.addBox(0.35, 3.92, fz, 1.55, 0.08, 0.16, colParotaLight, { groundY: 3.8 });
    }

    // Rear enclosed generator / green-room equipment compartment (Z in [-6.84, -4.55])
    mbLv.addBox(0, 2.52, -5.70, 2.62, 2.82, 2.30, colIvory, { groundY: 1.1 });
    // Two-tone Guadalajara festival graphics wrap around rear compartment
    mbLv.addBox(0, 1.62, -5.70, 2.66, 0.24, 2.32, colAgaveJade, { groundY: 1.5 });
    mbLv.addBox(0, 1.92, -5.70, 2.66, 0.22, 2.32, colTerracotta, { groundY: 1.8 });
    mbLv.addBox(0, 3.86, -5.70, 2.68, 0.20, 2.36, colChampagne, { groundY: 3.7 });
    // Louvered generator exhaust vents on -X side of rear compartment
    for (let vy = 1.45; vy <= 2.95; vy += 0.16) {
      mbSt.addBox(-1.33, vy, -5.65, 0.05, 0.08, 1.28, colGunmetal, { groundY: vy });
    }
    // Heavy rear underride bumper & mudflaps
    mbSt.addBox(0, 0.56, -6.78, 2.50, 0.22, 0.16, colChrome, { groundY: 0.45 });
    mbSt.addBox(0, 0.34, -6.74, 2.40, 0.10, 0.10, colTerracotta, { groundY: 0.25 });

    // Fold-down concert stage access stairs (+X right front apron, descending cleanly to Y=0.00m!)
    const stairZ = 0.85;
    for (let step = 0; step < 5; step++) {
      const t = step / 4;
      const sx = 2.02 + t * 0.04;
      const sy = 1.00 - t * 0.90;
      mbSt.addBox(sx, sy, stairZ - step * 0.18, 0.40, 0.06, 0.16, colAluminum, { groundY: 0.05 });
    }
    mbSt.addBox(2.06, 0.02, stairZ - 0.72, 0.40, 0.04, 0.24, colGunmetal, { groundY: 0.0 });
    mbSt.addTube([[1.88, 1.06, stairZ + 0.06], [1.88, 0.04, stairZ - 0.78]], 0.024, 6, colGunmetal, { groundY: 0.04 });
    mbSt.addTube([[2.22, 1.06, stairZ + 0.06], [2.22, 0.04, stairZ - 0.78]], 0.024, 6, colGunmetal, { groundY: 0.04 });
    // Safety steel handrails along rear edge of unfolded stage & stair stringers
    mbSt.addTube([[2.04, 2.08, -4.40], [2.04, 2.08, 0.25]], 0.026, 6, colChrome, { groundY: 1.9 });
    for (const rz of [-4.40, -3.25, -2.10, -0.95, 0.25]) {
      mbSt.addCylinder(2.04, 1.18, rz, 0.022, 0.022, 0.90, 6, colChrome, { groundY: 1.18 });
    }
    mbSt.addTube([[-2.04, 2.08, -4.40], [-2.04, 2.08, 1.28]], 0.026, 6, colChrome, { groundY: 1.9 });
    for (const rz of [-4.40, -2.90, -1.40, 0.10, 1.28]) {
      mbSt.addCylinder(-2.04, 1.18, rz, 0.022, 0.022, 0.90, 6, colChrome, { groundY: 1.18 });
    }
    // Backstage flight cases & monitor amp rack behind acoustic wall (-X deck side for 360-deg finish)
    for (const [cz, ch, col] of [[-3.5, 0.78, colAgaveJade], [-2.3, 0.96, colChassis], [-0.9, 0.68, colTerracotta], [0.4, 0.84, colChassis]]) {
      mbBk.addBox(-1.18, 1.20 + ch * 0.5, cz, 0.72, ch, 0.92, col, { groundY: 1.2 });
      mbSt.addBox(-1.18, 1.20 + ch + 0.02, cz, 0.76, 0.04, 0.96, colAluminum, { groundY: 1.2 + ch });
    }

    // Authentic concert stage backline props facing +X audience side!
    // 1. Center drum riser platform + kick drum + snare + toms + cymbals
    mbDk.addBox(0.32, 1.32, -1.65, 1.35, 0.28, 1.85, colChassis, { groundY: 1.2 });
    addCylX(poolBack, 0.36, 0.72, 1.72, -1.65, 0.28, 16, colTerracotta, { aoStrength: 0.18 });
    mbBk.addCylinder(0.28, 1.46, -1.25, 0.18, 0.18, 0.20, 14, colIvory, { groundY: 1.4 });
    mbBk.addCylinder(0.28, 1.46, -2.08, 0.20, 0.20, 0.26, 14, colTerracotta, { groundY: 1.4 });
    for (const cz of [-1.05, -2.25]) {
      mbSt.addCylinder(0.50, 1.46, cz, 0.014, 0.014, 0.98, 6, colChrome, { groundY: 1.4 });
      mbSt.addCylinder(0.50, 2.44, cz, 0.22, 0.22, 0.018, 16, colGold, { groundY: 2.3 });
    }
    // 2. Guitar & bass amp half-stacks flanking drum riser
    for (const az of [-3.35, 0.15]) {
      mbBk.addBox(0.08, 1.62, az, 0.44, 0.86, 0.78, colChassis, { groundY: 1.2 });
      mbBk.addBox(0.10, 2.18, az, 0.36, 0.28, 0.74, colGunmetal, { groundY: 2.0 });
      mbBk.addBox(0.31, 1.62, az, 0.03, 0.74, 0.66, colChampagne, { groundY: 1.2 });
    }
    // 3. Keyboard stand & synth on stage-left (-Z = -2.85)
    mbSt.addBox(0.85, 1.56, -2.85, 0.34, 0.76, 0.06, colGunmetal, { groundY: 1.2 });
    mbBk.addBox(0.85, 1.96, -2.85, 0.38, 0.10, 1.08, colChassis, { groundY: 1.9 });
    // 4. Four angled wedge floor monitors & two front mic stands
    for (const mz of [-3.3, -2.2, -1.1, 0.0]) {
      mbBk.addBox(1.52, 1.32, mz, 0.36, 0.26, 0.52, colChassis, { groundY: 1.2 });
      mbBk.addBox(1.68, 1.36, mz, 0.04, 0.20, 0.46, colGunmetal, { groundY: 1.2 });
    }
    for (const miz of [-2.45, -0.85]) {
      mbSt.addCylinder(1.22, 1.20, miz, 0.14, 0.14, 0.03, 12, colGunmetal, { groundY: 1.2 });
      mbSt.addCylinder(1.22, 1.23, miz, 0.015, 0.015, 1.36, 6, colChrome, { groundY: 1.2 });
      mbSt.addSphere(1.22, 2.61, miz, 0.035, 0.04, 0.035, 6, 8, colChrome, { groundY: 2.5 });
    }

    nodeMap.set("Trailing_Module_Or_Tail", scene.addNode({ name: "Trailing_Module_Or_Tail", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Bogies_Wheels_Or_Skids (18 dual-tire touring wheels, rims, calipers, bogie beams & 4 leveling outriggers at Y=0.0000!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Bogies_Wheels_Or_Skids");
    const poolTire = createPrimPool(grp, matRubber, "a18_heavy_tires_tread");
    const poolMetal = createPrimPool(grp, matSteelTruss, "a18_rims_bogies_outriggers");
    const poolBrake = createPrimPool(grp, matLivery, "a18_brake_calipers_hubs");

    const addTruckWheel = (wx, wz, isLeft, isDualInner = false) => {
      const dir = isLeft ? 1 : -1;
      const wHalf = isDualInner ? 0.135 : 0.145;
      const tireProfRaw = [
        [-wHalf * 0.84, 0.28],
        [-wHalf * 1.00, 0.36],
        [-wHalf * 0.96, 0.47],
        [-wHalf * 0.82, R_TIRE],
        [-wHalf * 0.42, R_TIRE],
        [-wHalf * 0.36, R_TIRE - 0.014],
        [-wHalf * 0.26, R_TIRE],
        [-wHalf * 0.08, R_TIRE],
        [0.0, R_TIRE - 0.014],
        [wHalf * 0.08, R_TIRE],
        [wHalf * 0.26, R_TIRE],
        [wHalf * 0.36, R_TIRE - 0.014],
        [wHalf * 0.42, R_TIRE],
        [wHalf * 0.82, R_TIRE],
        [wHalf * 0.96, 0.47],
        [wHalf * 1.00, 0.36],
        [wHalf * 0.84, 0.28],
      ];
      const tireProf = dir > 0 ? tireProfRaw : tireProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
      addLatheX(poolTire, wx, R_TIRE, wz, tireProf, 28, colTire, { aoStrength: 0.20 });

      // Deep-dish forged aluminum truck rim + planetary hubcap
      if (!isDualInner) {
        const rimRaw = [
          [-wHalf * 0.72, 0.25],
          [-wHalf * 0.72, 0.285],
          [wHalf * 0.78, 0.285],
          [wHalf * 0.84, 0.295],
          [wHalf * 0.84, 0.26],
          [wHalf * 0.34, 0.24],
          [wHalf * 0.24, 0.12],
          [wHalf * 0.56, 0.10],
          [wHalf * 0.62, 0.0],
        ];
        const rimProf = dir > 0 ? rimRaw : rimRaw.slice().reverse().map(([x, r]) => [-x, r]);
        addLatheX(poolMetal, wx, R_TIRE, wz, rimProf, 22, (_s, rAvg) => (rAvg < 0.13 ? colGunmetal : colChrome));

        // 10 chrome lug nuts around hub circle
        const mbL = poolMetal.get(800);
        for (let k = 0; k < 10; k++) {
          const a = (TAU * k) / 10;
          mbL.addCylinder(wx + dir * 0.08, R_TIRE + 0.175 * Math.sin(a), wz + 0.175 * Math.cos(a), 0.018, 0.018, 0.04, 6, colGold, { groundY: 0.2 });
        }
        // Agave-green/terracotta brake caliper accent behind rim
        poolBrake.get(100).addBox(wx - dir * 0.04, R_TIRE + 0.06, wz + 0.15, 0.08, 0.16, 0.12, colTerracotta, { groundY: 0.3 });
      }
    };

    // Steer single axle (Z = +5.56)
    addTruckWheel(0.98, Z_STEER, true, false);
    addTruckWheel(-0.98, Z_STEER, false, false);

    // Tandem tractor drive bogie (Z = +3.32, +2.08 — dual tires per side!)
    for (const az of [Z_DRIVE_1, Z_DRIVE_2]) {
      for (const sx of [-1, 1]) {
        addTruckWheel(sx * 1.06, az, sx > 0, false);
        addTruckWheel(sx * 0.72, az, sx > 0, true);
      }
    }

    // Tandem trailer rear bogie (Z = -4.18, -5.42 — dual tires per side!)
    for (const az of [Z_TRL_1, Z_TRL_2]) {
      for (const sx of [-1, 1]) {
        addTruckWheel(sx * 1.06, az, sx > 0, false);
        addTruckWheel(sx * 0.72, az, sx > 0, true);
      }
    }

    const mbMt = poolMetal.get(3200);
    // Axle tubes & bogie suspension equalizer beams
    for (const az of [Z_STEER, Z_DRIVE_1, Z_DRIVE_2, Z_TRL_1, Z_TRL_2]) {
      addCylX(poolMetal, -1.04, 1.04, R_TIRE, az, 0.085, 10, colGunmetal);
    }
    for (const sx of [-1, 1]) {
      mbMt.addBox(sx * 0.52, 0.52, (Z_DRIVE_1 + Z_DRIVE_2) * 0.5, 0.12, 0.22, 1.56, colGunmetal, { groundY: 0.4 });
      mbMt.addBox(sx * 0.52, 0.52, (Z_TRL_1 + Z_TRL_2) * 0.5, 0.12, 0.22, 1.56, colGunmetal, { groundY: 0.4 });
    }

    // 4 Deployed hydraulic outrigger stabilizer jacks & grounded steel foot pads (Y = 0.0000m!)
    for (const sx of [-1, 1]) {
      for (const oz of [-3.25, 0.55]) {
        const ox = sx * 1.78;
        // Upper outrigger cross-beam from trailer frame to jack head
        mbMt.addBox(sx * 1.48, 0.88, oz, 0.78, 0.16, 0.16, colGunmetal, { groundY: 0.8 });
        // Vertical hydraulic jack cylinder sleeve + chrome piston rod
        mbMt.addCylinder(ox, 0.34, oz, 0.075, 0.075, 0.72, 10, colTerracotta, { groundY: 0.3 });
        mbMt.addCylinder(ox, 0.04, oz, 0.048, 0.048, 0.32, 10, colChrome, { groundY: 0.04 });
        // Grounded flat stabilizer foot pad resting strictly at Y = 0.0000m
        mbMt.addBox(ox, 0.02, oz, 0.36, 0.04, 0.36, colChassis, { groundY: 0.0 });
      }
    }

    nodeMap.set("Bogies_Wheels_Or_Skids", scene.addNode({ name: "Bogies_Wheels_Or_Skids", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Cabin_Glazing_And_Doors (Tinted amber windshield/windows, seats, dash, wheel, mirrors & green-room door)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_And_Doors");
    const poolGlass = createPrimPool(grp, matWarmGlass, "a18_cab_amber_glass");
    const poolInt = createPrimPool(grp, matCabinInterior, "a18_cab_seats_dash");
    const poolSteel = createPrimPool(grp, matSteelTruss, "a18_mirrors_wipers_door");

    // 1. Panoramic curved front windshield
    addParametricPatch(
      poolGlass,
      16,
      12,
      (u, v) => {
        const p = evalCabSurface(4.90 + u * 0.68, -0.315 + v * 0.63);
        return [p[0], p[1] - 0.01, p[2]];
      },
      colWarmLamp,
      { groundY: 1.9, flip: true, uvScaleU: 1.6, uvScaleV: 1.2 }
    );
    // 2. Side cab door windows & sleeper portholes
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolGlass,
        14,
        8,
        (u, v) => {
          const p = evalCabSurface(4.16 + u * 0.88, sx * (0.385 + v * 0.24));
          return [p[0] - sx * 0.01, p[1], p[2]];
        },
        colWarmLamp,
        { groundY: 1.9, flip: sx > 0, uvScaleU: 1.2, uvScaleV: 0.7 }
      );
      addParametricPatch(
        poolGlass,
        10,
        6,
        (u, v) => {
          const p = evalCabSurface(2.84 + u * 0.66, sx * (0.425 + v * 0.17));
          return [p[0] - sx * 0.01, p[1], p[2]];
        },
        colWarmLamp,
        { groundY: 1.9, flip: sx > 0, uvScaleU: 1.0, uvScaleV: 0.5 }
      );
    }

    // Cab Interior: floor, dashboard, bolstered driver/co-pilot air-ride seats, steering wheel
    const mbIn = poolInt.get(3200);
    mbIn.addBox(0, 1.56, 4.10, 2.02, 0.12, 2.65, colChassis, { groundY: 1.5 });
    mbIn.addBox(0, 2.08, 5.10, 1.96, 0.34, 0.48, colGunmetal, { groundY: 1.9 });
    // Driver & passenger seats
    for (const sx of [-1, 1]) {
      mbIn.addBox(sx * 0.54, 1.88, 4.42, 0.50, 0.16, 0.50, colSeat, { groundY: 1.7 });
      mbIn.addBox(sx * 0.54, 2.28, 4.18, 0.48, 0.72, 0.14, colSeat, { groundY: 1.9 });
      mbIn.addBox(sx * 0.54, 2.74, 4.16, 0.30, 0.20, 0.12, colChampagne, { groundY: 2.6 });
    }
    // Steering wheel & column (+X left-hand drive)
    const mbSt = poolSteel.get(3000);
    mbSt.addTube([[0.54, 2.02, 5.05], [0.54, 2.28, 4.72]], 0.032, 8, colGunmetal, { groundY: 2.0 });
    mbSt.addRing(0.54, 2.26, 4.72, 0.16, 0.195, 0.035, 16, colChassis, { groundY: 2.1 });

    // Tubular West-Coast side-view mirrors & door handles
    for (const sx of [-1, 1]) {
      mbSt.addTube([[sx * 1.18, 2.72, 4.92], [sx * 1.48, 2.72, 4.92], [sx * 1.48, 2.12, 4.92], [sx * 1.18, 2.12, 4.92]], 0.016, 6, colChrome, { groundY: 2.0 });
      mbSt.addBox(sx * 1.48, 2.42, 4.90, 0.06, 0.52, 0.18, colChassis, { groundY: 2.1 });
      mbSt.addBox(sx * 1.25, 1.96, 4.30, 0.05, 0.06, 0.18, colChrome, { groundY: 1.9 });
    }
    // Dual windshield wipers
    mbSt.addTube([[-0.56, 2.02, 5.60], [-0.08, 2.22, 5.42]], 0.011, 5, colChassis, { groundY: 2.0 });
    mbSt.addTube([[0.08, 2.02, 5.60], [0.58, 2.22, 5.42]], 0.011, 5, colChassis, { groundY: 2.0 });

    // Rear trailer green-room hinged personnel door at Z = -6.85 with porthole window & grab rail
    mbSt.addBox(0.32, 2.12, -6.86, 0.86, 1.88, 0.06, colChampagne, { groundY: 1.1 });
    mbSt.addBox(0.32, 2.12, -6.88, 0.90, 1.92, 0.03, colGunmetal, { groundY: 1.1 });
    poolGlass.get(200).addBox(0.32, 2.58, -6.89, 0.44, 0.40, 0.03, colWarmLamp, { groundY: 2.3 });
    mbSt.addTube([[0.82, 1.65, -6.92], [0.82, 2.55, -6.92]], 0.018, 6, colChrome, { groundY: 1.6 });

    nodeMap.set("Cabin_Glazing_And_Doors", scene.addNode({ name: "Cabin_Glazing_And_Doors", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Roof_Pantograph_Rotors_Or_HVAC (Arched concert roof canopy Y=4.74m, box-truss lattice, dual PA line arrays, exhaust stacks & HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Pantograph_Rotors_Or_HVAC");
    const poolTruss = createPrimPool(grp, matSteelTruss, "a18_roof_truss_exhaust");
    const poolCanopy = createPrimPool(grp, matLivery, "a18_festival_canopy_shell");
    const poolPA = createPrimPool(grp, matRubber, "a18_line_array_pa_speakers");

    // Sculpted arched mobile festival canopy roof rising cleanly to Y = 4.74m (<= 4.8m!)
    addParametricPatch(
      poolCanopy,
      44,
      20,
      (u, v) => {
        const z = -6.80 + u * 8.40;
        const x = -2.06 + v * 4.12;
        const arch = 0.56 * Math.sin(v * Math.PI);
        const ripple = 0.025 * Math.sin(u * TAU * 12);
        return [x, 4.16 + arch + ripple, z];
      },
      (_u, v) => {
        const d = Math.abs(v - 0.5);
        if (d > 0.42) return colTerracotta;
        if (d > 0.36) return colAgaveJade;
        return colWhite;
      },
      { groundY: 4.0, flip: true, uvScaleU: 8, uvScaleV: 4 }
    );

    const mbTr = poolTruss.get(16000);
    const mbPA = poolPA.get(6000);

    // 4 Corner open-lattice vertical box-truss towers anchoring canopy to stage deck
    const trussCols = [
      [-1.18, -4.40], [-1.18, 1.28],
      [1.72, -4.40], [1.72, 1.28],
    ];
    for (const [tx, tz] of trussCols) {
      const h = 3.04;
      for (const ox of [-0.11, 0.11]) {
        for (const oz of [-0.11, 0.11]) {
          mbTr.addCylinder(tx + ox, 1.18, tz + oz, 0.022, 0.022, h, 6, colAluminum, { groundY: 1.18 });
        }
      }
      // Diagonal truss webbing rungs
      for (let r = 0; r < 6; r++) {
        const y0 = 1.24 + r * 0.48;
        const y1 = y0 + 0.48;
        mbTr.addTube([[tx - 0.11, y0, tz - 0.11], [tx + 0.11, y1, tz - 0.11]], 0.012, 5, colChrome, { groundY: y0 });
        mbTr.addTube([[tx + 0.11, y0, tz + 0.11], [tx - 0.11, y1, tz + 0.11]], 0.012, 5, colChrome, { groundY: y0 });
        mbTr.addTube([[tx + 0.11, y0, tz - 0.11], [tx + 0.11, y1, tz + 0.11]], 0.012, 5, colChrome, { groundY: y0 });
      }
    }

    // Horizontal overhead truss spine beams across stage ceiling & front marquee arch
    for (const bx of [-1.18, 0.25, 1.72]) {
      for (const oy of [4.10, 4.30]) {
        mbTr.addBox(bx, oy, -1.56, 0.06, 0.06, 5.75, colAluminum, { groundY: 4.0 });
      }
      for (let gz = -4.2; gz <= 0.9; gz += 0.56) {
        mbTr.addTube([[bx, 4.10, gz], [bx, 4.30, gz + 0.52]], 0.014, 5, colChrome, { groundY: 4.0 });
      }
    }
    for (const bz of [-4.40, -1.56, 1.28]) {
      mbTr.addBox(0.27, 4.20, bz, 3.05, 0.20, 0.10, colAluminum, { groundY: 4.1 });
    }

    // Twin suspended curved J-array line-array PA speaker hangs (7 angled cabinets per side!)
    for (const pz of [-4.22, 1.12]) {
      // Steel fly-bar bracket suspending array from canopy
      mbTr.addBox(1.88, 4.12, pz, 0.36, 0.08, 0.62, colGunmetal, { groundY: 4.0 });
      mbTr.addTube([[1.88, 4.12, pz], [1.94, 3.74, pz]], 0.020, 6, colChrome, { groundY: 3.7 });
      for (let k = 0; k < 7; k++) {
        const yCab = 3.66 - k * 0.21;
        const xCab = 1.90 + Math.pow(k / 6, 1.6) * 0.08;
        mbPA.addBox(xCab, yCab, pz, 0.34, 0.18, 0.64, colChassis, { groundY: yCab });
        mbTr.addBox(xCab + 0.175, yCab, pz, 0.02, 0.14, 0.58, colGunmetal, { groundY: yCab });
      }
    }

    // Dual tall vertical chrome exhaust stacks behind tractor cab
    for (const sx of [-1, 1]) {
      mbTr.addCylinder(sx * 1.12, 1.25, 2.38, 0.075, 0.075, 2.98, 12, colChrome, { groundY: 1.2 });
      mbTr.addTube([[sx * 1.12, 4.23, 2.38], [sx * 1.18, 4.38, 2.28]], 0.072, 10, colChrome, { groundY: 4.2 });
    }

    // Tractor sleeper rooftop low-profile HVAC condenser unit & twin air horns
    mbCanopyBox(poolCanopy, 0, 3.92, 3.25, 1.12, 0.30, 0.86, colWhite, 3.7);
    mbTr.addRing(0, 4.07, 3.25, 0.16, 0.26, 0.04, 14, colGunmetal, { groundY: 4.0 });
    for (const sx of [-1, 1]) {
      mbTr.addTube([[sx * 0.62, 3.72, 4.65], [sx * 0.62, 3.76, 5.10]], 0.032, 8, colChrome, { groundY: 3.6 });
    }

    // Compact wireless broadcast antenna mast on trailer rear roof (strictly <= 4.76m!)
    mbTr.addCylinder(-0.55, 4.28, -5.85, 0.035, 0.020, 0.48, 8, colChrome, { groundY: 4.2 });

    nodeMap.set("Roof_Pantograph_Rotors_Or_HVAC", scene.addNode({ name: "Roof_Pantograph_Rotors_Or_HVAC", mesh: grp.index }));
  }

  // =========================================================================
  // 7. LED_Destination_And_Lamps (Warm Zero-Blue LED marquee header, stage equalizer bars, headlamps & taillights)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("LED_Destination_And_Lamps");
    const poolLed = createPrimPool(grp, matFestivalLed, "a18_warm_led_lamps_boards");
    const poolFrame = createPrimPool(grp, matSteelTruss, "a18_led_housings_bezels");

    const mbLd = poolLed.get(12000);
    const mbFr = poolFrame.get(6000);

    // 1. Front tractor quad warm-halogen headlamps + amber fog lamps + bumper turn signals
    for (const sx of [-1, 1]) {
      mbFr.addBox(sx * 0.86, 1.08, 6.72, 0.36, 0.18, 0.10, colChrome, { groundY: 1.0 });
      mbLd.addBox(sx * 0.80, 1.08, 6.78, 0.14, 0.11, 0.04, colWarmLamp, { groundY: 1.0, aoStrength: 0.01 });
      mbLd.addBox(sx * 0.96, 1.08, 6.78, 0.10, 0.11, 0.04, colAmber, { groundY: 1.0, aoStrength: 0.01 });
      // Bumper fog lamps
      mbLd.addBox(sx * 0.86, 0.56, 6.85, 0.16, 0.08, 0.03, colGold, { groundY: 0.5, aoStrength: 0.01 });
    }

    // 2. Cab roof amber marker clearance lights (5 lights) + Illuminated "FESTIVAL GDL" destination LED board
    for (let k = -2; k <= 2; k++) {
      mbLd.addBox(k * 0.34, 3.68, 4.38, 0.08, 0.05, 0.05, colAmber, { groundY: 3.6, aoStrength: 0.01 });
    }
    mbFr.addBox(0, 3.74, 4.74, 1.48, 0.24, 0.12, colChassis, { groundY: 3.6 });
    mbLd.addBox(0, 3.74, 4.81, 1.38, 0.16, 0.03, colOrange, { groundY: 3.6, aoStrength: 0.01 });

    // 3. Stage canopy curved marquee LED ribbon fascia (on both +X audience side & -X side!)
    for (const sx of [-1, 1]) {
      mbFr.addBox(sx * 2.04, 4.10, -1.56, 0.10, 0.32, 6.04, colChassis, { groundY: 4.0 });
      mbLd.addBox(sx * 2.09, 4.10, -1.56, 0.03, 0.20, 5.86, sx > 0 ? colOrange : colAmber, { groundY: 4.0, aoStrength: 0.01 });
    }

    // 4. Full-width warm Zero-Blue Festival OLED Equalizer Wall mounted on stage backdrop (-X face looking +X)
    mbFr.addBox(-0.16, 2.58, -1.55, 0.08, 1.88, 5.05, colChassis, { groundY: 1.6 });
    const nBars = 22;
    for (let b = 0; b < nBars; b++) {
      const bz = -3.88 + (b / (nBars - 1)) * 4.66;
      const barH = 0.42 + 1.18 * (0.45 + 0.55 * Math.abs(Math.sin(b * 0.65 + 0.4)));
      const barCol = b % 4 === 0 ? colOrange : b % 4 === 1 ? colAmber : b % 4 === 2 ? colGold : colTerracotta;
      mbLd.addBox(-0.11, 1.72 + barH * 0.5, bz, 0.04, barH, 0.13, barCol, { groundY: 1.6, aoStrength: 0.02 });
    }

    // 5. Overhead moving-head stage wash par-cans hanging on front +X truss chord
    for (let lz = -3.9; lz <= 0.85; lz += 0.78) {
      mbFr.addCylinder(1.70, 3.88, lz, 0.075, 0.065, 0.20, 8, colChassis, { groundY: 3.8 });
      mbLd.addSphere(1.70, 3.87, lz, 0.058, 0.040, 0.058, 6, 8, lz % 2 === 0 ? colWarmLamp : colAmber, { groundY: 3.8, aoStrength: 0.01 });
    }

    // 6. Stage apron footlight warm LED strips along +X unfolded stage edge
    for (let fz = -4.1; fz <= 1.0; fz += 0.85) {
      mbLd.addBox(2.04, 1.21, fz, 0.04, 0.03, 0.52, colWarmLamp, { groundY: 1.1, aoStrength: 0.01 });
    }

    // 7. Rear trailer triple ruby brake/taillight clusters & amber marker beacons
    for (const sx of [-1, 1]) {
      for (const [ox, col] of [[0.68, colRuby], [0.84, colRuby], [1.00, colAmber]]) {
        mbFr.addBox(sx * ox, 0.90, -6.85, 0.12, 0.12, 0.05, colChassis, { groundY: 0.8 });
        mbLd.addBox(sx * ox, 0.90, -6.88, 0.09, 0.09, 0.03, col, { groundY: 0.8, aoStrength: 0.01 });
      }
      // Upper rear clearance strobes
      mbLd.addBox(sx * 1.16, 3.82, -6.86, 0.12, 0.08, 0.04, colAmber, { groundY: 3.7, aoStrength: 0.01 });
    }

    nodeMap.set("LED_Destination_And_Lamps", scene.addNode({ name: "LED_Destination_And_Lamps", mesh: grp.index }));
  }

  // Assemble exact hierarchy with unique node names
  const nonRootRequired = entry.requiredParts.filter((p) => p !== rootName);
  const orderedChildren = nonRootRequired.map((partName) => {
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
    parts: [rootName, ...nonRootRequired],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

function mbCanopyBox(pool, cx, cy, cz, sx, sy, sz, rgba, groundY) {
  pool.get(64).addBox(cx, cy, cz, sx, sy, sz, rgba, { groundY });
}

buildA18();
