#!/usr/bin/env node
/**
 * Wave-7 Vehicle Shard Builder: V35
 * Patrulla Policia Vial Jalisco Moto y Torretas (Zero-Blue Warm OLED Livery)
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
const SHARD_ID = "V35";
const BUILDER_NAME = "build_V35.mjs";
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
  const aoStr = opts.aoStrength ?? 0.26;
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

    const baseCol = typeof rgbaOrFn === "function" ? rgbaOrFn(s, (r0 + r1) * 0.5, (xo0 + xo1) * 0.5) : rgbaOrFn;

    const start0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r0 * sa;
      const z = cz + r0 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.55, 0.22, 1.0), 0.34, 1.04);
      mb.addVertex(cx + xo0, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, s / profile.length, shadeColor(baseCol, f));
    }
    const start1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.55, 0.22, 1.0), 0.34, 1.04);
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

function buildV35() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V35_Patrulla_Policia_Vial_Jalisco");

  // Strictly Zero-Blue Warm OLED Patrol Materials
  const matPaint = scene.addMaterial("Pintura_Patrulla_Jalisco_Pearl", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.42,
    roughnessFactor: 0.22,
    doubleSided: true,
  });
  const matTrimDark = scene.addMaterial("Chasis_Pushbar_Y_Llantas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matAlloy = scene.addMaterial("Rines_Interceptor_Y_Escape", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.22,
    doubleSided: true,
  });
  const matCabin = scene.addMaterial("Interiores_Patrulla_Tactico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.64,
    doubleSided: true,
  });
  const matGlass = scene.addMaterial("Cristal_Polarizado_Ambar", {
    baseColorFactor: [0.24, 0.20, 0.16, 0.46],
    metallicFactor: 0.18,
    roughnessFactor: 0.07,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matLights = scene.addMaterial("Opticas_Torreta_ZeroBlue_LED", {
    baseColorFactor: [1.0, 0.92, 0.72, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.12,
    emissiveFactor: [0.98, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette anchored verbatim on WORK_QUEUE.json (#F2EFEA, #C83226, #FFB74D, #2E2C2A, #D8914E, #FF6B00)
  const colPearl = hexToLinear("#F2EFEA");
  const colCrimson = hexToLinear("#C83226");
  const colAmber = hexToLinear("#FFB74D");
  const colCharcoal = hexToLinear("#2E2C2A");
  const colTire = hexToLinear("#1B1918");
  const colGold = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");
  const colAlloySilver = hexToLinear("#CFC8BE");
  const colHalogen = hexToLinear("#FFF2CF");
  const colRuby = hexToLinear("#DC2016");

  // Exact Patrol Sedan Proportions: 1.94 m (X: -0.97..+0.97) x 1.62 m (Y: 0.0000..1.62) x 4.90 m (Z: -2.45..+2.45)
  // Front axle Z = +1.48 m, Rear axle Z = -1.48 m (wheelbase 2.96 m)
  // Tire outer radius R_TIRE = 0.3450 m -> axle Y = 0.3450 m -> tire bottom STRICTLY Y = 0.0000 m!
  const R_TIRE = 0.3450;
  const Z_FRONT = 1.48;
  const Z_REAR = -1.48;
  const X_TRACK = 0.815;

  const roofKnots = [
    [-2.40, 0.44], [-2.34, 0.90], [-1.72, 0.98], [-1.22, 1.02], [-0.74, 1.41],
    [0.24, 1.43], [0.84, 0.98], [1.62, 0.94], [2.26, 0.84], [2.36, 0.72], [2.38, 0.36],
  ];
  const beltKnots = [
    [-2.40, 0.42], [-2.32, 0.92], [-1.48, 0.96], [0.0, 0.94], [1.48, 0.95],
    [2.28, 0.84], [2.38, 0.38],
  ];
  const sillKnots = [
    [-2.40, 0.24], [-1.98, 0.21], [-1.48, 0.19], [0.0, 0.18], [1.48, 0.19],
    [2.02, 0.21], [2.38, 0.24],
  ];
  const halfWidthBodyKnots = [
    [-2.40, 0.82], [-2.18, 0.91], [-1.48, 0.94], [0.0, 0.925], [1.48, 0.94],
    [2.20, 0.90], [2.38, 0.80],
  ];
  const halfWidthRoofKnots = [
    [-2.40, 0.78], [-1.68, 0.83], [-1.18, 0.80], [-0.72, 0.67], [0.24, 0.68],
    [0.84, 0.82], [1.62, 0.84], [2.26, 0.80], [2.38, 0.74],
  ];

  const evalArchMinY = (z, baseSill) => {
    const rArch = 0.398;
    for (const az of [Z_FRONT, Z_REAR]) {
      const dz = z - az;
      if (Math.abs(dz) < rArch) {
        return Math.max(baseSill, R_TIRE + Math.sqrt(Math.max(0, rArch * rArch - dz * dz)) * 0.95);
      }
    }
    return baseSill;
  };

  const evalBody = (z, sSigned) => {
    const sign = sSigned >= 0 ? 1 : -1;
    const s = Math.abs(sSigned);
    const yRoof = evalSpline1D(roofKnots, z);
    const yBelt = evalSpline1D(beltKnots, z);
    const ySill = evalArchMinY(z, evalSpline1D(sillKnots, z));
    const wBody = evalSpline1D(halfWidthBodyKnots, z);
    const wRoof = evalSpline1D(halfWidthRoofKnots, z);

    let xAbs = 0;
    let y = yRoof;
    if (s <= 0.35) {
      const t = s / 0.35;
      xAbs = wRoof * t;
      // Subtle interceptor hood power-dome bulge
      const powerDome = z > 0.92 && z < 2.15 && t < 0.56 ? 0.022 * Math.cos((t / 0.56) * Math.PI * 0.5) * Math.sin(((z - 0.92) / 1.23) * Math.PI) : 0;
      y = yRoof + 0.014 * (1 - t * t) + powerDome;
    } else if (s <= 0.60) {
      const t = (s - 0.35) / 0.25;
      xAbs = lerp(wRoof, wBody * 0.98, smoothstep(0, 1, t));
      y = lerp(yRoof, yBelt, t);
    } else {
      const t = (s - 0.60) / 0.40;
      const shoulder = t < 0.28 ? 0.024 * Math.sin((t / 0.28) * Math.PI) : 0;
      const tuck = t > 0.74 ? -0.048 * ((t - 0.74) / 0.26) : 0;
      xAbs = wBody * 0.98 + shoulder + tuck;
      y = lerp(yBelt, ySill, t);
    }
    return [sign * xAbs, y, z];
  };

  const nodeMap = new Map();

  // =========================================================================
  // 1. Chassis_Body_Shell (Sculpted Pearl/Crimson/Amber Patrol Body, Spoiler, Torreta Housing, Spotlights & Exhausts)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const poolPaint = createPrimPool(grp, matPaint, "v35_body_shell");
    const poolDark = createPrimPool(grp, matTrimDark, "v35_underbody_torreta_frame");
    const poolAlloy = createPrimPool(grp, matAlloy, "v35_exhaust_trim");

    const isWindowOpen = (uMid, vMid) => {
      const z = -2.40 + uMid * 4.78;
      const s = Math.abs(vMid * 2 - 1);
      // Windshield
      if (z > 0.28 && z < 0.80 && s < 0.305) return true;
      // Rear backlight
      if (z > -1.18 && z < -0.76 && s < 0.285) return true;
      // Side front & rear door windows (with B-pillar split at z in [-0.26, -0.14])
      if (z > -0.96 && z < 0.60 && s > 0.365 && s < 0.585 && (z < -0.26 || z > -0.14)) return true;
      return false;
    };

    addParametricPatch(
      poolPaint,
      116,
      68,
      (u, v) => evalBody(-2.40 + u * 4.78, -1.0 + v * 2.0),
      (u, v, p) => {
        const s = Math.abs(-1.0 + v * 2.0);
        const z = p[2];
        // Lower rocker cladding
        if (s > 0.90) return colCharcoal;
        // Hood & trunk tactical patrol stripes (Jalisco Policia Vial Zero-Blue crimson + gold!)
        if (z > 0.85 && z < 2.26 && Math.abs(p[0]) < 0.42 && s < 0.30) return Math.abs(p[0]) < 0.34 ? colCrimson : colGold;
        if (z < -1.24 && z > -2.28 && s < 0.30 && Math.abs(p[0]) < 0.38) return colCrimson;
        // Diagonal Jalisco Policia Vial side livery chevron
        const diag = z + (s - 0.72) * 1.45;
        if (s >= 0.62 && s <= 0.88) {
          if (diag > -0.58 && diag < -0.12) return colCrimson;
          if ((diag >= -0.66 && diag <= -0.58) || (diag >= -0.12 && diag <= -0.04)) return colAmber;
          if (diag > 0.28 && diag < 0.42) return colGold;
          if (z > 1.85 && s > 0.72) return colCrimson;
          if (z < -1.95 && s > 0.74) return colCrimson;
        }
        return colPearl;
      },
      { groundY: 0.0, flip: true, uvScaleU: 4.8, uvScaleV: 3.0, skipCell: isWindowOpen }
    );

    // Underbody floor pan + 4 recessed wheel-well liners
    addParametricPatch(
      poolDark,
      30,
      14,
      (u, v) => {
        const z = -2.32 + u * 4.64;
        const sSigned = -1.0 + v * 2.0;
        const edge = evalBody(z, sSigned >= 0 ? 1.0 : -1.0);
        return [edge[0] * Math.abs(sSigned), lerp(0.18, edge[1], Math.pow(Math.abs(sSigned), 1.6)), z];
      },
      colCharcoal,
      { groundY: 0.14, flip: false, uvScaleU: 4.6, uvScaleV: 1.6 }
    );
    for (const sx of [-1, 1]) {
      for (const az of [Z_FRONT, Z_REAR]) {
        addParametricPatch(
          poolDark,
          20,
          8,
          (u, v) => {
            const ang = Math.PI * u;
            return [sx * (0.58 + v * 0.34), R_TIRE + Math.sin(ang) * 0.385, az + Math.cos(ang) * 0.39];
          },
          colTire,
          { groundY: 0.18, flip: sx < 0, uvScaleU: 1.2, uvScaleV: 0.4 }
        );
      }
    }

    const mbD = poolDark.get(3600);
    const mbP = poolPaint.get(1600);
    const mbA = poolAlloy.get(2000);

    // Rear decklid interceptor spoiler
    mbD.addBox(0.0, 1.005, -2.26, 1.48, 0.036, 0.20, colCharcoal, { groundY: 0.9 });
    mbD.addBox(-0.56, 0.96, -2.26, 0.055, 0.08, 0.16, colCharcoal, { groundY: 0.9 });
    mbD.addBox(0.56, 0.96, -2.26, 0.055, 0.08, 0.16, colCharcoal, { groundY: 0.9 });

    // Sculpted Roof-Mounted Torreta Lightbar Aerodynamic Frame + Mounting Feet (top strictly <= 1.62m!)
    mbD.addBox(0.0, 1.48, -0.10, 1.28, 0.055, 0.26, colCharcoal, { groundY: 1.4 });
    mbD.addBox(0.0, 1.56, -0.10, 0.28, 0.065, 0.24, colCharcoal, { groundY: 1.4 });
    for (const sx of [-1, 1]) {
      mbD.addBox(sx * 0.56, 1.45, -0.10, 0.12, 0.055, 0.22, colCharcoal, { groundY: 1.4 });
      // Side mirror cowls (outer edge strictly at X = ±0.97m -> exact 1.94m span!)
      mbP.addBox(sx * 0.905, 0.99, 0.54, 0.12, 0.09, 0.14, colCharcoal, { groundY: 0.9 });
      mbD.addTube([[sx * 0.80, 0.96, 0.56], [sx * 0.875, 0.98, 0.55]], 0.016, 6, colCharcoal, { groundY: 0.9 });
      // Door handles & side fender cooling vents
      mbD.addBox(sx * 0.935, 0.86, 0.16, 0.032, 0.032, 0.15, colCharcoal, { groundY: 0.8 });
      mbD.addBox(sx * 0.935, 0.87, -0.68, 0.032, 0.032, 0.15, colCharcoal, { groundY: 0.8 });
      mbD.addBox(sx * 0.93, 0.72, 0.96, 0.024, 0.16, 0.22, colCharcoal, { groundY: 0.6 });
      // Twin chrome-alloy rear exhaust tips
      mbA.addTube([[sx * 0.56, 0.26, -2.22], [sx * 0.56, 0.26, -2.44]], 0.044, 16, colAlloySilver, { groundY: 0.2 });
    }
    // Driver-side A-pillar police tactical spotlight (tucked cleanly inside X <= +0.965m)
    mbD.addTube([[0.82, 0.97, 0.68], [0.905, 1.07, 0.68]], 0.018, 8, colCharcoal, { groundY: 0.9 });
    mbD.addCylinder(0.905, 1.05, 0.72, 0.056, 0.042, 0.09, 14, colCharcoal, { groundY: 1.0 });

    // Low-profile shark-fin + stubby VHF police radio antenna (height strictly <= 1.62m!)
    mbD.addBox(0.0, 1.49, -0.58, 0.06, 0.11, 0.18, colCharcoal, { groundY: 1.4 });
    mbA.addCylinder(0.0, 1.44, -0.78, 0.008, 0.005, 0.175, 8, colAlloySilver, { groundY: 1.4 });
    mbD.addSphere(0.0, 1.608, -0.78, 0.012, 0.012, 0.012, 6, 8, colCharcoal, { groundY: 1.5 });

    // Rear bumper diffuser apron & side rockers
    mbD.addBox(0.0, 0.28, -2.38, 1.56, 0.18, 0.10, colCharcoal, { groundY: 0.18 });
    for (const fx of [-0.28, 0.0, 0.28]) {
      mbD.addBox(fx, 0.25, -2.42, 0.024, 0.12, 0.06, colCharcoal, { groundY: 0.18 });
    }

    nodeMap.set("Chassis_Body_Shell", scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Cabin_Glazing_Trim (Warm-smoke tinted transparent glazing + window frames + wipers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const poolGlass = createPrimPool(grp, matGlass, "v35_tinted_glass");
    const poolTrim = createPrimPool(grp, matTrimDark, "v35_window_trim");

    // Front Windshield
    addParametricPatch(
      poolGlass,
      24,
      18,
      (u, v) => {
        const p = evalBody(0.26 + u * 0.56, -0.31 + v * 0.62);
        return [p[0], p[1] - 0.007, p[2]];
      },
      colHalogen,
      { groundY: 0.9, flip: true, uvScaleU: 1.4, uvScaleV: 1.1 }
    );
    // Rear Backlight
    addParametricPatch(
      poolGlass,
      22,
      16,
      (u, v) => {
        const p = evalBody(-1.20 + u * 0.46, -0.295 + v * 0.59);
        return [p[0], p[1] - 0.007, p[2]];
      },
      colHalogen,
      { groundY: 0.9, flip: true, uvScaleU: 1.3, uvScaleV: 1.0 }
    );
    // Side Door Windows (front + rear separated cleanly around B-pillar)
    for (const sx of [-1, 1]) {
      for (const [z0, z1] of [[-0.96, -0.26], [-0.14, 0.60]]) {
        addParametricPatch(
          poolGlass,
          18,
          10,
          (u, v) => {
            const p = evalBody(z0 + u * (z1 - z0), sx * (0.36 + v * 0.23));
            return [p[0] - sx * 0.007, p[1], p[2]];
          },
          colHalogen,
          { groundY: 0.9, flip: sx > 0, uvScaleU: 1.0, uvScaleV: 0.45 }
        );
      }
      // Gloss-black mirror glass & outer perimeter frame trim
      poolTrim.get(300).addBox(sx * 0.905, 0.99, 0.47, 0.11, 0.08, 0.02, colAlloySilver, { groundY: 0.9 });
      poolTrim.get(300).addBox(sx * 0.88, 0.97, -0.20, 0.032, 0.46, 0.11, colCharcoal, { groundY: 0.9 });
    }
    // Dual front windshield wipers
    const mbT = poolTrim.get(400);
    mbT.addTube([[-0.48, 0.99, 0.80], [0.04, 1.03, 0.72]], 0.008, 6, colCharcoal, { groundY: 0.9 });
    mbT.addTube([[0.04, 0.99, 0.80], [0.50, 1.03, 0.72]], 0.008, 6, colCharcoal, { groundY: 0.9 });
    // Rear window upper header trim
    mbT.addBox(0.0, 1.40, -0.78, 1.24, 0.03, 0.05, colCharcoal, { groundY: 1.3 });

    nodeMap.set("Cabin_Glazing_Trim", scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Interior_Seats_Dash (Patrol bucket seats, divider cage, dash, MDT terminal w/ warm amber screen, steering wheel)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const poolCab = createPrimPool(grp, matCabin, "v35_interior_cabin");
    const poolAlloy = createPrimPool(grp, matAlloy, "v35_cage_bars");
    const poolGlow = createPrimPool(grp, matLights, "v35_mdt_screen");

    // Carpeted cabin floor with central drive-tunnel hump
    addParametricPatch(
      poolCab,
      18,
      14,
      (u, v) => {
        const z = -1.28 + u * 2.02;
        const x = -0.76 + v * 1.52;
        const hump = Math.abs(x) < 0.17 ? 0.12 * Math.cos((x / 0.17) * Math.PI * 0.5) : 0;
        return [x, 0.28 + hump, z];
      },
      colCharcoal,
      { groundY: 0.2, uvScaleU: 2.0, uvScaleV: 1.5 }
    );

    const mbC = poolCab.get(3200);
    const mbA = poolAlloy.get(2400);

    // Front Bucket Patrol Seats with side bolsters & headrests
    for (const sx of [-1, 1]) {
      const cx = sx * 0.42;
      mbC.addBox(cx, 0.46, 0.04, 0.48, 0.12, 0.48, colCharcoal, { groundY: 0.35 });
      mbC.addBox(cx + sx * 0.21, 0.53, 0.04, 0.09, 0.14, 0.46, colCrimson, { groundY: 0.4 });
      mbC.addBox(cx - sx * 0.21, 0.53, 0.04, 0.09, 0.14, 0.46, colCrimson, { groundY: 0.4 });
      mbC.addBox(cx, 0.78, -0.18, 0.46, 0.56, 0.12, colCharcoal, { groundY: 0.45 });
      mbC.addBox(cx, 1.13, -0.22, 0.24, 0.16, 0.10, colCharcoal, { groundY: 1.0 });
    }
    // Rear Molded Vinyl Patrol Bench Seat
    mbC.addBox(0.0, 0.48, -0.82, 1.38, 0.14, 0.46, colCharcoal, { groundY: 0.38 });
    mbC.addBox(0.0, 0.78, -1.04, 1.36, 0.50, 0.12, colCharcoal, { groundY: 0.46 });

    // Patrol Safety Partition Cage (behind front seats, Z = -0.34)
    mbA.addBox(0.0, 0.62, -0.34, 1.36, 0.38, 0.04, colCharcoal, { groundY: 0.45 });
    for (let i = -5; i <= 5; i++) {
      mbA.addCylinder(i * 0.11, 0.80, -0.34, 0.011, 0.011, 0.48, 6, colAlloySilver, { groundY: 0.75 });
    }
    mbA.addBox(0.0, 1.27, -0.34, 1.24, 0.04, 0.05, colCharcoal, { groundY: 1.2 });

    // Dashboard, Center Tactical Console & MDT Laptop Screen (Warm Amber Zero-Blue!)
    mbC.addBox(0.0, 0.84, 0.62, 1.50, 0.24, 0.38, colCharcoal, { groundY: 0.7 });
    mbC.addBox(0.40, 0.99, 0.62, 0.36, 0.08, 0.24, colCharcoal, { groundY: 0.9 });
    mbC.addBox(0.0, 0.52, 0.24, 0.28, 0.22, 0.68, colCharcoal, { groundY: 0.38 });
    mbC.addBox(0.0, 0.74, 0.36, 0.30, 0.22, 0.04, colCharcoal, { groundY: 0.6 });
    poolGlow.get(120).addBox(0.0, 0.74, 0.33, 0.24, 0.16, 0.02, colAmber, { groundY: 0.6, aoStrength: 0.02 });
    // Radio handset mic + shifter
    mbA.addCylinder(0.0, 0.62, 0.16, 0.014, 0.012, 0.14, 8, colAlloySilver, { groundY: 0.6 });
    mbC.addSphere(0.0, 0.77, 0.16, 0.026, 0.026, 0.026, 6, 8, colCrimson, { groundY: 0.7 });

    // Steering Column & 3-Spoke Patrol Wheel at Driver Side (+0.40, 0.86, +0.34)
    const swX = 0.40, swY = 0.86, swZ = 0.34, tilt = 0.36;
    mbC.addTube([[swX, 0.83, 0.54], [swX, swY, swZ]], 0.032, 10, colCharcoal, { groundY: 0.8 });
    mbC.addTube(
      Array.from({ length: 17 }, (_, k) => {
        const a = (TAU * k) / 16;
        return [swX + 0.165 * Math.cos(a), swY + 0.165 * Math.sin(a) * Math.cos(tilt), swZ - 0.165 * Math.sin(a) * Math.sin(tilt)];
      }),
      0.018,
      7,
      colCharcoal,
      { groundY: 0.7 }
    );
    for (const sa of [0.0, Math.PI, -Math.PI * 0.5]) {
      mbA.addTube(
        [[swX, swY, swZ], [swX + 0.16 * Math.cos(sa), swY + 0.16 * Math.sin(sa) * Math.cos(tilt), swZ - 0.16 * Math.sin(sa) * Math.sin(tilt)]],
        0.013,
        6,
        colAlloySilver,
        { groundY: 0.75 }
      );
    }

    nodeMap.set("Interior_Seats_Dash", scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  // =========================================================================
  // 4..7. WheelFL, WheelFR, WheelRL, WheelRR (X-lathed patrol tires at Y = 0.0000m + rotors + crimson calipers)
  // =========================================================================
  const buildPatrolWheel = (nodeName, wx, wz, isLeft) => {
    const grp = scene.createMeshGroup(nodeName);
    const poolTire = createPrimPool(grp, matTrimDark, `${nodeName}_tire`);
    const poolRim = createPrimPool(grp, matAlloy, `${nodeName}_rim_rotor`);
    const poolCal = createPrimPool(grp, matPaint, `${nodeName}_caliper`);

    const dir = isLeft ? 1 : -1;
    const wHalf = 0.120; // 240mm wide patrol tire

    const tireProfRaw = [
      [-wHalf * 0.86, 0.228],
      [-wHalf * 1.00, 0.278],
      [-wHalf * 0.94, 0.332],
      [-wHalf * 0.76, R_TIRE],
      [-wHalf * 0.34, R_TIRE],
      [-wHalf * 0.28, R_TIRE - 0.007],
      [-wHalf * 0.22, R_TIRE],
      [wHalf * 0.22, R_TIRE],
      [wHalf * 0.28, R_TIRE - 0.007],
      [wHalf * 0.34, R_TIRE],
      [wHalf * 0.76, R_TIRE],
      [wHalf * 0.94, 0.332],
      [wHalf * 1.00, 0.278],
      [wHalf * 0.86, 0.228],
    ];
    const tireProf = dir > 0 ? tireProfRaw : tireProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(poolTire, wx, R_TIRE, wz, tireProf, 48, colTire);

    // Charcoal/Alloy Interceptor Rim Barrel & Center Cap
    const rimProfRaw = [
      [-wHalf * 0.82, 0.215],
      [-wHalf * 0.82, 0.232],
      [wHalf * 0.84, 0.232],
      [wHalf * 0.90, 0.236],
      [wHalf * 0.90, 0.214],
      [wHalf * 0.45, 0.204],
      [wHalf * 0.42, 0.068],
      [wHalf * 0.68, 0.062],
      [wHalf * 0.74, 0.025],
      [wHalf * 0.74, 0.0],
    ];
    const rimProf = dir > 0 ? rimProfRaw : rimProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(poolRim, wx, R_TIRE, wz, rimProf, 36, (_s, rAvg) => (rAvg < 0.07 ? colGold : colCharcoal));

    // 5-Twin-Spoke Alloy Arms + 5 Chrome Lug Nuts
    const mbR = poolRim.get(3600);
    for (let sp = 0; sp < 5; sp++) {
      for (const off of [-0.14, 0.14]) {
        const a = (TAU * sp) / 5 + off;
        mbR.addTube(
          [
            [wx + dir * 0.068, R_TIRE + 0.068 * Math.sin(a), wz + 0.068 * Math.cos(a)],
            [wx + dir * 0.088, R_TIRE + 0.212 * Math.sin(a), wz + 0.212 * Math.cos(a)],
          ],
          0.015,
          8,
          colAlloySilver,
          { groundY: 0.15 }
        );
      }
      const la = (TAU * sp) / 5;
      mbR.addCylinder(wx + dir * 0.078, R_TIRE + 0.044 * Math.sin(la) - 0.008, wz + 0.044 * Math.cos(la), 0.008, 0.008, 0.018, 6, colAlloySilver, {
        groundY: 0.15,
      });
    }

    // Brake Rotor & Crimson Caliper behind spokes
    addLatheX(poolRim, wx - dir * 0.015, R_TIRE, wz, [[-0.024, 0.055], [-0.024, 0.168], [0.006, 0.168], [0.006, 0.055]], 32, colAlloySilver);
    const calZ = wz > 0 ? wz - 0.138 : wz + 0.138;
    poolCal.get(200).addBox(wx + dir * 0.015, R_TIRE + 0.06, calZ, 0.062, 0.115, 0.078, colCrimson, { groundY: 0.2 });

    nodeMap.set(nodeName, scene.addNode({
      name: nodeName,
      mesh: grp.index,
      extras: { axleCenter: [wx, R_TIRE, wz] },
    }));
  };

  buildPatrolWheel("WheelFL", X_TRACK, Z_FRONT, true);
  buildPatrolWheel("WheelFR", -X_TRACK, Z_FRONT, false);
  buildPatrolWheel("WheelRL", X_TRACK, Z_REAR, true);
  buildPatrolWheel("WheelRR", -X_TRACK, Z_REAR, false);

  // =========================================================================
  // 8. Headlights_Taillights_Bumper (Push-bar, siren horns, LED torretas, wrap headlights & full-width taillight bar)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const poolDark = createPrimPool(grp, matTrimDark, "v35_pushbar_bumpers");
    const poolAlloy = createPrimPool(grp, matAlloy, "v35_grille_sirens");
    const poolGlow = createPrimPool(grp, matLights, "v35_led_optics_torretas");

    const mbD = poolDark.get(3200);
    const mbA = poolAlloy.get(2000);
    const mbG = poolGlow.get(3200);

    // Sculpted Front & Rear Bumpers (exact length Z in [-2.45, +2.45] -> 4.90m!)
    mbD.addBox(0.0, 0.36, 2.38, 1.66, 0.28, 0.12, colCharcoal, { groundY: 0.2 });
    mbD.addBox(0.0, 0.44, -2.39, 1.68, 0.26, 0.12, colCharcoal, { groundY: 0.2 });
    // Front grille mesh & Jalisco warm-gold shield badge
    mbD.addBox(0.0, 0.62, 2.35, 1.06, 0.19, 0.08, colTire, { groundY: 0.5 });
    for (let gy = 0.56; gy <= 0.68; gy += 0.04) {
      mbA.addBox(0.0, gy, 2.385, 1.00, 0.012, 0.03, colAlloySilver, { groundY: 0.5 });
    }
    mbA.addBox(0.0, 0.62, 2.40, 0.12, 0.11, 0.025, colGold, { groundY: 0.5 });

    // Heavy-Duty Front Patrol Push-Bar ("Tumbaburros") + PIT Headlight Guards + Siren Cones (Z max = +2.45m!)
    for (const sx of [-1, 1]) {
      mbD.addBox(sx * 0.40, 0.50, 2.42, 0.075, 0.54, 0.06, colCharcoal, { groundY: 0.2 });
      // Rubber bumperette pads
      mbD.addBox(sx * 0.40, 0.50, 2.435, 0.06, 0.48, 0.03, colTire, { groundY: 0.2 });
      // Wraparound PIT bar protection wings
      mbD.addTube([[sx * 0.40, 0.71, 2.41], [sx * 0.78, 0.69, 2.36], [sx * 0.84, 0.52, 2.34]], 0.020, 7, colCharcoal, { groundY: 0.45 });
      mbD.addTube([[sx * 0.40, 0.34, 2.41], [sx * 0.78, 0.36, 2.36]], 0.018, 7, colCharcoal, { groundY: 0.3 });
      // Dual siren megaphone horn cones mounted inside push-bar
      mbA.addCylinder(sx * 0.18, 0.52, 2.40, 0.055, 0.032, 0.07, 12, colAlloySilver, { groundY: 0.45 });
      // Auxiliary push-bar amber/crimson pursuit strobes
      mbG.addBox(sx * 0.28, 0.75, 2.42, 0.11, 0.042, 0.028, sx < 0 ? colOrange : colCrimson, { groundY: 0.7, aoStrength: 0.01 });
    }
    mbD.addBox(0.0, 0.72, 2.42, 0.84, 0.055, 0.055, colCharcoal, { groundY: 0.6 });
    mbD.addBox(0.0, 0.38, 2.42, 0.84, 0.055, 0.055, colCharcoal, { groundY: 0.3 });

    // Front Projector LED Headlamps + Amber DRL Eyebrows
    for (const sx of [-1, 1]) {
      mbD.addBox(sx * 0.66, 0.64, 2.33, 0.34, 0.13, 0.08, colTire, { groundY: 0.55 });
      mbG.addSphere(sx * 0.60, 0.64, 2.35, 0.050, 0.046, 0.026, 8, 12, colHalogen, { groundY: 0.55, aoStrength: 0.01 });
      mbG.addSphere(sx * 0.74, 0.64, 2.34, 0.044, 0.042, 0.024, 8, 12, colHalogen, { groundY: 0.55, aoStrength: 0.01 });
      mbG.addBox(sx * 0.66, 0.70, 2.36, 0.32, 0.022, 0.024, colAmber, { groundY: 0.6, aoStrength: 0.01 });
      // Lower bumper fog lamps
      mbG.addSphere(sx * 0.66, 0.34, 2.42, 0.042, 0.036, 0.020, 6, 10, colHalogen, { groundY: 0.3, aoStrength: 0.01 });
    }

    // Full-Width Rear Racetrack LED Taillight Bar + License Plate Frame
    mbD.addBox(0.0, 0.68, -2.40, 1.56, 0.17, 0.06, colTire, { groundY: 0.6 });
    mbG.addBox(0.0, 0.74, -2.43, 1.48, 0.028, 0.022, colRuby, { groundY: 0.6, aoStrength: 0.01 });
    mbG.addBox(0.0, 0.62, -2.43, 1.48, 0.028, 0.022, colRuby, { groundY: 0.6, aoStrength: 0.01 });
    for (const sx of [-1, 1]) {
      mbG.addBox(sx * 0.72, 0.68, -2.43, 0.04, 0.14, 0.022, colRuby, { groundY: 0.6, aoStrength: 0.01 });
      mbG.addBox(sx * 0.54, 0.68, -2.43, 0.22, 0.056, 0.024, colAmber, { groundY: 0.6, aoStrength: 0.01 });
      mbG.addBox(sx * 0.30, 0.68, -2.43, 0.12, 0.044, 0.022, colHalogen, { groundY: 0.6, aoStrength: 0.01 });
    }
    mbA.addBox(0.0, 0.44, -2.445, 0.34, 0.16, 0.02, colGold, { groundY: 0.3 });
    mbA.addBox(0.0, 0.34, 2.435, 0.34, 0.16, 0.02, colGold, { groundY: 0.25 });

    // HERO ROOF-MOUNTED LED TORRETA OPTICS (STRICTLY ZERO-BLUE: Crimson + Safety Orange + Warm Amber + White Takedowns!)
    mbG.addBox(-0.42, 1.545, -0.10, 0.46, 0.09, 0.24, colCrimson, { groundY: 1.45, aoStrength: 0.01 });
    mbG.addBox(0.42, 1.545, -0.10, 0.46, 0.09, 0.24, colOrange, { groundY: 1.45, aoStrength: 0.01 });
    // Center front takedown warm-white LED pod
    mbG.addBox(0.0, 1.545, 0.01, 0.22, 0.068, 0.05, colHalogen, { groundY: 1.45, aoStrength: 0.01 });
    // Rear amber directional arrow-stick LED array
    for (let k = -3; k <= 3; k++) {
      mbG.addBox(k * 0.11, 1.545, -0.225, 0.075, 0.048, 0.022, colAmber, { groundY: 1.45, aoStrength: 0.01 });
    }
    // End-cap wraparound amber alley lights
    for (const sx of [-1, 1]) {
      mbG.addBox(sx * 0.655, 1.545, -0.10, 0.024, 0.07, 0.16, colAmber, { groundY: 1.45, aoStrength: 0.01 });
    }
    // Rear deck warning strobe pods visible behind backlight
    mbG.addBox(-0.28, 1.04, -1.16, 0.18, 0.045, 0.04, colCrimson, { groundY: 1.0, aoStrength: 0.01 });
    mbG.addBox(0.28, 1.04, -1.16, 0.18, 0.045, 0.04, colOrange, { groundY: 1.0, aoStrength: 0.01 });

    nodeMap.set("Headlights_Taillights_Bumper", scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  // Exact unique Root + Required Parts ordering
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNames = entry.requiredParts.filter((p) => p !== rootName);
  const orderedChildren = childNames.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${name}`);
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
    yawDeg: entry.yawDeg ?? 0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildV35();
