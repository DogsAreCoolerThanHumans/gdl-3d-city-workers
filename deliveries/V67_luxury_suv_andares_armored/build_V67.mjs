#!/usr/bin/env node
/**
 * Wave-9 Tier-S Vehicle Shard Builder: V67
 * Puerta de Hierro Luxury Armored SUV with Split Grille (Andares / Zapopan)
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
const SHARD_ID = "V67";
const BUILDER_NAME = "build_V67.mjs";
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
  const aoStr = opts.aoStrength ?? 0.30;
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 0.95));
      const dirShade = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.04 : 0.96;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.24, 1.06));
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

function addLatheX(pool, cx, cy, cz, profile, segs, rgba, opts = {}) {
  const nSeg = Math.max(8, segs);
  const mb = pool.get(profile.length * (nSeg + 1) * 2);
  const aoStr = opts.aoStrength ?? 0.26;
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

    const start0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r0 * sa;
      const z = cz + r0 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.78, 0.15, 1.0), 0.30, 1.04);
      mb.addVertex(cx + xo0, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, s / profile.length, shadeColor(rgba, f));
    }
    const start1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.78, 0.15, 1.0), 0.30, 1.04);
      mb.addVertex(cx + xo1, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, (s + 1) / profile.length, shadeColor(rgba, f));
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

function buildV67() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V67_Puerta_De_Hierro_Luxury_Armored_SUV");

  // Strictly Zero-Blue Obsidian-Bronze Armored Metallic, Brushed Champagne, Quilted Saddle Leather & Ballistic Smoke Glass
  const matArmoredBody = scene.addMaterial("Obsidiana_Bronce_Blindado_SUV", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.68,
    roughnessFactor: 0.24,
    doubleSided: true,
  });
  const matSatinArmor = scene.addMaterial("Acero_Balistico_Satinado_Y_Neumatico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.66,
    doubleSided: true,
  });
  const matChampagneChrome = scene.addMaterial("Cromo_Champagne_Parrilla_Y_Rines22", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.20,
    doubleSided: true,
  });
  const matSaddleLeather = scene.addMaterial("Piel_Saddle_Capitonada_VIP", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.52,
    doubleSided: true,
  });
  const matBallisticGlass = scene.addMaterial("Cristal_Blindado_Ahumado_VIP", {
    baseColorFactor: [0.22, 0.19, 0.15, 0.48],
    metallicFactor: 0.18,
    roughnessFactor: 0.06,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matMatrixLed = scene.addMaterial("Faros_Matrix_Ambar_Y_Calaveras_Verticales", {
    baseColorFactor: [1.0, 0.90, 0.66, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.12,
    emissiveFactor: [0.97, 0.58, 0.16],
    doubleSided: true,
  });

  // Strictly Zero-Blue Linear Luxury Armored SUV Palette
  const colObsidianBronze = hexToLinear("#332923");
  const colObsidianHighlight = hexToLinear("#4A3B31");
  const colSatinCharcoal = hexToLinear("#201C1A");
  const colTireRubber = hexToLinear("#1A1817");
  const colChampagne = hexToLinear("#D8B88A");
  const colBrightChrome = hexToLinear("#ECE3D5");
  const colForgedGunmetal = hexToLinear("#6E6359");
  const colCaliperGold = hexToLinear("#E08B2E");
  const colSaddleLeather = hexToLinear("#A85B31");
  const colWalnutTrim = hexToLinear("#5F3922");
  const colWarmLed = hexToLinear("#FFF0CC");
  const colAmberDrl = hexToLinear("#FFB74D");
  const colRubyTail = hexToLinear("#D42016");

  // Full-Size Luxury Armored SUV Exact Proportions (+Z Front, +X Left/Driver, -X Right/Passenger):
  //   Length: 5.36 m (Z in [-2.68, +2.68]) | Width: 2.06 m (X in [-1.03, +1.03]) | Height: 1.92 m (Y in [0.0000, 1.92])
  //   Wheelbase: 3.16 m -> Front Axle Z = +1.58 m, Rear Axle Z = -1.58 m
  //   22-Inch All-Terrain Luxury Tire Outer Radius: R_TIRE = 0.4050 m -> Axle Y = 0.4050 m -> Tire Bottom Y = 0.0000 m!
  const R_TIRE = 0.4050;
  const Z_FRONT_AXLE = 1.58;
  const Z_REAR_AXLE = -1.58;
  const X_TRACK_HALF = 0.89;

  // Commanding Full-Size SUV Longitudinal Profile Splines (Escalades / Suburban / Cullinan Armored VIP silhouette!)
  const roofKnots = [
    [-2.68, 0.72], [-2.60, 1.35], [-2.44, 1.85], [-1.85, 1.895], [-0.40, 1.905],
    [0.52, 1.88], [1.18, 1.26], [1.95, 1.20], [2.52, 1.12], [2.64, 0.92], [2.68, 0.44],
  ];
  const beltKnots = [
    [-2.68, 0.68], [-2.56, 1.24], [-1.60, 1.23], [0.0, 1.21], [1.18, 1.20],
    [2.05, 1.15], [2.56, 1.06], [2.68, 0.46],
  ];
  const sillKnots = [
    [-2.68, 0.36], [-2.35, 0.33], [-1.58, 0.31], [0.0, 0.28], [1.58, 0.30],
    [2.38, 0.31], [2.68, 0.33],
  ];
  const halfWidthBodyKnots = [
    [-2.68, 0.86], [-2.52, 0.96], [-1.58, 1.015], [0.0, 1.00], [1.58, 1.015],
    [2.45, 0.96], [2.62, 0.88], [2.68, 0.74],
  ];
  const halfWidthRoofKnots = [
    [-2.68, 0.74], [-2.44, 0.80], [-1.40, 0.82], [0.45, 0.82], [1.18, 0.85],
    [2.05, 0.86], [2.54, 0.78], [2.68, 0.64],
  ];

  const evalArchFlare = (z) => {
    const df = Math.abs(z - Z_FRONT_AXLE);
    const dr = Math.abs(z - Z_REAR_AXLE);
    const fF = df < 0.54 ? 0.042 * Math.cos((df / 0.54) * Math.PI * 0.5) : 0;
    const rF = dr < 0.54 ? 0.042 * Math.cos((dr / 0.54) * Math.PI * 0.5) : 0;
    return fF + rF;
  };

  const evalWheelWellMinY = (z, baseSill) => {
    for (const az of [Z_FRONT_AXLE, Z_REAR_AXLE]) {
      const dz = z - az;
      const rArch = 0.465;
      if (Math.abs(dz) < rArch) {
        // Trapezoidal/muscular SUV fender arch flat-top curve
        const flatTop = Math.min(1.0, Math.sqrt(Math.max(0, rArch * rArch - dz * dz)) / (rArch * 0.86));
        const archY = R_TIRE + rArch * 0.94 * flatTop;
        return Math.max(baseSill, archY);
      }
    }
    return baseSill;
  };

  const evalSuvSurface = (z, sSigned) => {
    const sign = sSigned >= 0 ? 1 : -1;
    const s = Math.abs(sSigned);

    const yRoof = evalSpline1D(roofKnots, z);
    const yBelt = evalSpline1D(beltKnots, z);
    const ySill = evalWheelWellMinY(z, evalSpline1D(sillKnots, z));
    const wBody = evalSpline1D(halfWidthBodyKnots, z) + evalArchFlare(z);
    const wRoof = evalSpline1D(halfWidthRoofKnots, z);

    let xAbs = 0;
    let y = yRoof;

    if (s <= 0.34) {
      const t = s / 0.34;
      xAbs = wRoof * Math.pow(t, 0.94);
      const powerDome = z > 1.22 && z < 2.48 && t < 0.65 ? 0.028 * Math.cos((t / 0.65) * Math.PI * 0.5) : 0;
      const roofRibs = z > -2.2 && z < 0.4 ? 0.008 * Math.sin(t * Math.PI * 4) : 0;
      y = yRoof + 0.018 * (1 - t * t) + powerDome + roofRibs;
    } else if (s <= 0.60) {
      const t = (s - 0.34) / 0.26;
      xAbs = lerp(wRoof, wBody * 0.98, smoothstep(0, 1, t));
      y = lerp(yRoof, yBelt, t);
    } else {
      const t = (s - 0.60) / 0.40;
      const slabCrease = Math.sin(t * Math.PI) * 0.032;
      const lowerCladding = t > 0.76 ? -0.035 * ((t - 0.76) / 0.24) : 0;
      xAbs = wBody * 0.98 + slabCrease + lowerCladding;
      y = lerp(yBelt, ySill, t);
    }

    return [sign * xAbs, y, z];
  };

  const nodeMap = new Map();

  // =========================================================================
  // 1. chassis_body_curved (156x88 Lofted Armored SUV Body, Towering Split Champagne Grille, Running Boards, Roof Rails)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const poolBody = createPrimPool(grp, matArmoredBody, "suv_armored_monocoque");
    const poolArmor = createPrimPool(grp, matSatinArmor, "suv_skidplates_wheelwells");
    const poolChrome = createPrimPool(grp, matChampagneChrome, "suv_split_grille_rails");

    // Thick ballistic-framed window cutouts (leaving heavy armored A, B, C, D pillars!)
    const isWindowOrGrilleOpen = (uMid, vMid) => {
      const z = -2.68 + uMid * 5.36;
      const s = Math.abs(vMid * 2 - 1);
      // 1. Front Ballistic Windshield (z in [+0.54, +1.14], s < 0.30)
      if (z > 0.54 && z < 1.14 && s < 0.295) return true;
      // 2. Panoramic Executive Sunroof (z in [-1.15, +0.25], s < 0.24)
      if (z > -1.15 && z < 0.25 && s < 0.235) return true;
      // 3. Rear Tailgate Armored Window (z in [-2.56, -2.32], s < 0.28)
      if (z > -2.56 && z < -2.32 && s < 0.275) return true;
      // 4. Side Front Row Windows (z in [+0.04, +0.92], s in [0.365, 0.575])
      if (z > 0.04 && z < 0.92 && s > 0.365 && s < 0.575) return true;
      // 5. Side 2nd-Row VIP Windows (z in [-1.06, -0.10], s in [0.365, 0.575])
      if (z > -1.06 && z < -0.10 && s > 0.365 && s < 0.575) return true;
      // 6. Side 3rd-Row Quarter Windows (z in [-2.22, -1.24], s in [0.365, 0.575])
      if (z > -2.22 && z < -1.24 && s > 0.365 && s < 0.575) return true;
      return false;
    };

    addParametricPatch(
      poolBody,
      156,
      88,
      (u, v) => evalSuvSurface(-2.68 + u * 5.36, -1.0 + v * 2.0),
      (u, v, p) => {
        const s = Math.abs(-1.0 + v * 2.0);
        if (s > 0.88 || p[1] < 0.42) return colSatinCharcoal;
        return s < 0.36 ? colObsidianHighlight : colObsidianBronze;
      },
      {
        groundY: 0.0,
        flip: true,
        uvScaleU: 5.4,
        uvScaleV: 3.8,
        skipCell: isWindowOrGrilleOpen,
      }
    );

    // Armored Underbody Blast Plate & Skid Shield + 4 Cylindrical Wheel-Well Liners
    addParametricPatch(
      poolArmor,
      44,
      18,
      (u, v) => {
        const z = -2.62 + u * 5.24;
        const sSigned = -1.0 + v * 2.0;
        const edge = evalSuvSurface(z, sSigned >= 0 ? 1.0 : -1.0);
        return [edge[0] * Math.abs(sSigned), lerp(0.26, edge[1], Math.pow(Math.abs(sSigned), 1.5)), z];
      },
      colSatinCharcoal,
      { groundY: 0.2, flip: false, uvScaleU: 5.2, uvScaleV: 2.0 }
    );

    for (const sx of [-1, 1]) {
      for (const az of [Z_FRONT_AXLE, Z_REAR_AXLE]) {
        addParametricPatch(
          poolArmor,
          20,
          8,
          (u, v) => {
            const ang = Math.PI * u;
            return [sx * (0.58 + v * 0.42), R_TIRE + Math.sin(ang) * 0.44, az + Math.cos(ang) * 0.455];
          },
          colSatinCharcoal,
          { groundY: 0.2, flip: sx < 0, uvScaleU: 1.4, uvScaleV: 0.4 }
        );
      }
    }

    // SIGNATURE PUERTA DE HIERRO TOWERING SPLIT VERTICAL-SLAT CHAMPAGNE-CHROME GRILLE (Z = +2.64..+2.70)!
    const mbCh = poolChrome.get(10000);
    const mbAr = poolArmor.get(6000);
    const mbBd = poolBody.get(4000);

    for (const side of [-1, 1]) {
      const gx = side * 0.31;
      // Left & Right Split Grille Outer Bezels (X in [0.06, 0.56] and [-0.56, -0.06], Y in [0.58, 1.05])
      const bezelLoop = [
        [side * 0.06, 1.05, 2.63],
        [side * 0.56, 1.03, 2.60],
        [side * 0.54, 0.58, 2.64],
        [side * 0.06, 0.56, 2.67],
        [side * 0.06, 1.05, 2.63],
      ];
      mbCh.addTube(bezelLoop, 0.022, 8, colChampagne, { groundY: 0.5 });
      mbAr.addBox(gx, 0.80, 2.60, 0.46, 0.44, 0.06, colSatinCharcoal, { groundY: 0.5 });
      // 7 Vertical Champagne-Bronze Armored Waterfall Slats per split grille half!
      for (let sl = 0; sl < 7; sl++) {
        const lx = side * (0.10 + sl * 0.07);
        const zFront = 2.66 - Math.abs(lx) * 0.08;
        mbCh.addTube([[lx, 0.59, zFront + 0.01], [lx, 0.82, zFront + 0.025], [lx, 1.02, zFront - 0.01]], 0.011, 7, colBrightChrome, {
          groundY: 0.55,
        });
      }
    }
    // Central Split-Grille Armored Spine & Brushed-Bronze Shield Crest + Front Skid Plate Bull-Lip
    mbCh.addBox(0.0, 0.81, 2.66, 0.09, 0.50, 0.06, colChampagne, { groundY: 0.5 });
    mbCh.addBox(0.0, 0.34, 2.65, 1.24, 0.12, 0.10, colChampagne, { groundY: 0.25 });

    // Deployable Side Running Boards, Brushed-Champagne Roof Rails, Roof Spoiler, Armored Mirrors & Door Handles!
    for (const sx of [-1, 1]) {
      // Side Running Board Step with Chrome Edge Strip (Z: -1.02..+1.02, Y = 0.27)
      mbAr.addBox(sx * 0.99, 0.27, 0.0, 0.14, 0.045, 2.04, colSatinCharcoal, { groundY: 0.2 });
      mbCh.addTube([[sx * 1.055, 0.275, -1.00], [sx * 1.055, 0.275, 1.00]], 0.011, 6, colChampagne, { groundY: 0.2 });

      // Brushed-Champagne Roof Luggage Rails (Y = 1.91..1.96, Z = -2.30..+0.35)
      mbCh.addTube(
        [
          [sx * 0.68, 1.90, 0.35],
          [sx * 0.68, 1.955, 0.15],
          [sx * 0.68, 1.965, -1.05],
          [sx * 0.68, 1.950, -2.15],
          [sx * 0.68, 1.89, -2.32],
        ],
        0.018,
        8,
        colChampagne,
        { groundY: 1.85 }
      );

      // Heavy Armored Side Mirror Housing & 2 Pull Door Handles + Thick Ballistic Window Surround Trim
      mbAr.addTube([[sx * 0.90, 1.23, 0.84], [sx * 1.06, 1.26, 0.80]], 0.024, 8, colSatinCharcoal, { groundY: 1.2 });
      mbBd.addBox(sx * 1.10, 1.28, 0.78, 0.16, 0.14, 0.11, colObsidianHighlight, { groundY: 1.2 });
      for (const hz of [0.22, -0.78]) {
        mbCh.addTube([[sx * 1.01, 1.10, hz + 0.12], [sx * 1.04, 1.10, hz], [sx * 1.01, 1.10, hz - 0.12]], 0.014, 7, colChampagne, {
          groundY: 1.0,
        });
      }
      mbCh.addTube(
        [[sx * 0.86, 1.21, 0.95], [sx * 0.98, 1.22, -0.50], [sx * 0.94, 1.24, -2.25]],
        0.012,
        6,
        colChampagne,
        { groundY: 1.2 }
      );
    }

    // Rear Roof Brow Spoiler & Dual Rectangular Champagne Exhaust Bezels in Rear Skid Diffuser
    mbBd.addBox(0.0, 1.87, -2.54, 1.48, 0.07, 0.26, colObsidianHighlight, { groundY: 1.8 });
    mbCh.addBox(0.0, 0.36, -2.65, 1.28, 0.12, 0.08, colChampagne, { groundY: 0.3 });
    for (const ex of [-0.66, 0.66]) {
      mbCh.addBox(ex, 0.36, -2.66, 0.22, 0.09, 0.10, colBrightChrome, { groundY: 0.3 });
      mbAr.addBox(ex, 0.36, -2.665, 0.17, 0.055, 0.09, colSatinCharcoal, { groundY: 0.3 });
    }

    nodeMap.set("chassis_body_curved", scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // =========================================================================
  // 2. cabin_interior_seats (3-Row VIP Quilted Saddle-Leather Captain's Chairs, Console, Dash & Steering Wheel!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const poolLeather = createPrimPool(grp, matSaddleLeather, "suv_3row_quilted_seats");
    const poolTrim = createPrimPool(grp, matChampagneChrome, "suv_vip_console_trim");

    // Full 3-Row Cabin Floor & Executive Center Console (Z: -2.25..+1.10)
    addParametricPatch(
      poolLeather,
      28,
      16,
      (u, v) => {
        const z = -2.25 + u * 3.35;
        const x = -0.82 + v * 1.64;
        const consoleH = Math.abs(x) < 0.19 && z > -1.05 ? 0.34 : 0.0;
        return [x, 0.44 + consoleH, z];
      },
      (u, v, p) => (p[1] > 0.60 ? colWalnutTrim : colSatinCharcoal),
      { groundY: 0.4, uvScaleU: 3.3, uvScaleV: 1.6 }
    );

    // Helper: Diamond-Quilted VIP Executive Captain's Chair
    const addVipCaptainSeat = (sxCenter, zBase, scale = 1.0) => {
      addParametricPatch(
        poolLeather,
        12,
        10,
        (u, v) => {
          const lx = (-0.27 + u * 0.54) * scale;
          const lz = v * 0.52 * scale;
          const bolster = 0.055 * Math.pow(Math.abs(u - 0.5) * 2, 2.0);
          return [sxCenter + lx, 0.64 + bolster, zBase + lz];
        },
        colSaddleLeather,
        { groundY: 0.6, uvScaleU: 0.5, uvScaleV: 0.5 }
      );
      addParametricPatch(
        poolLeather,
        14,
        16,
        (u, v) => {
          const taper = v > 0.74 ? lerp(1.0, 0.48, (v - 0.74) / 0.26) : 1.0 - 0.08 * v;
          const lx = (-0.28 + u * 0.56) * scale * taper;
          const quilt = 0.012 * Math.abs(Math.sin(u * Math.PI * 6) * Math.sin(v * Math.PI * 8));
          const wing = v < 0.74 ? 0.07 * Math.pow(Math.abs(u - 0.5) * 2, 2.0) : 0.02;
          return [sxCenter + lx, 0.66 + v * 0.74 * scale, zBase - v * 0.16 * scale + wing + quilt];
        },
        (u, v) => ((Math.floor(u * 6) + Math.floor(v * 8)) % 2 === 0 ? colSaddleLeather : shadeColor(colSaddleLeather, 0.88)),
        { groundY: 0.65, uvScaleU: 0.5, uvScaleV: 0.7 }
      );
    };

    // Row 1 Driver & Co-Pilot (Z = +0.18), Row 2 VIP Executive Captain's Chairs (Z = -0.78), Row 3 Lounge Seats (Z = -1.72)
    addVipCaptainSeat(0.44, 0.18, 1.0);
    addVipCaptainSeat(-0.44, 0.18, 1.0);
    addVipCaptainSeat(0.44, -0.78, 1.0);
    addVipCaptainSeat(-0.44, -0.78, 1.0);
    addVipCaptainSeat(0.40, -1.72, 0.90);
    addVipCaptainSeat(-0.40, -1.72, 0.90);

    // Commanding Luxury Walnut & Leather Dashboard + Panoramic Dual-Screen Display + Heated Steering Wheel!
    const mbLr = poolLeather.get(2000);
    const mbTr = poolTrim.get(3000);
    mbLr.addBox(0.0, 1.08, 0.88, 1.66, 0.28, 0.44, colWalnutTrim, { groundY: 0.9 });
    mbTr.addBox(0.18, 1.24, 0.78, 0.92, 0.18, 0.04, colSatinCharcoal, { groundY: 1.1 });

    const swX = 0.44;
    const swY = 1.14;
    const swZ = 0.58;
    const tilt = 0.34;
    mbTr.addTube([[swX, 1.08, 0.78], [swX, swY, swZ]], 0.042, 10, colSatinCharcoal, { groundY: 1.0 });
    const rimPts = [];
    for (let k = 0; k <= 28; k++) {
      const a = (TAU * k) / 28;
      const lx = 0.195 * Math.cos(a);
      const ly = 0.195 * Math.sin(a);
      rimPts.push([swX + lx, swY + ly * Math.cos(tilt), swZ - ly * Math.sin(tilt)]);
    }
    mbLr.addTube(rimPts, 0.022, 10, colWalnutTrim, { groundY: 0.9 });
    for (const spAng of [0, Math.PI, -Math.PI * 0.42, -Math.PI * 0.58]) {
      mbTr.addTube(
        [[swX, swY, swZ], [swX + 0.18 * Math.cos(spAng), swY + 0.18 * Math.sin(spAng) * Math.cos(tilt), swZ - 0.18 * Math.sin(spAng) * Math.sin(tilt)]],
        0.014,
        6,
        colChampagne,
        { groundY: 0.9 }
      );
    }

    nodeMap.set("cabin_interior_seats", scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // =========================================================================
  // 3. glass_windshield_tinted (Thick Multi-Layer Ballistic Tinted BLEND Glazing with Black Ceramic Frit Borders!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const poolGlass = createPrimPool(grp, matBallisticGlass, "suv_ballistic_glazing");
    const poolPillar = createPrimPool(grp, matSatinArmor, "suv_ballistic_frit_frames");

    // 1. Front Ballistic Windshield (z in [+0.52, +1.16])
    addParametricPatch(
      poolGlass,
      24,
      18,
      (u, v) => {
        const p = evalSuvSurface(0.52 + u * 0.64, -0.30 + v * 0.60);
        return [p[0], p[1] - 0.008, p[2]];
      },
      colWarmLed,
      { groundY: 1.2, flip: true, uvScaleU: 1.3, uvScaleV: 1.2 }
    );

    // 2. Panoramic Executive Sunroof (z in [-1.17, +0.27])
    addParametricPatch(
      poolGlass,
      18,
      14,
      (u, v) => {
        const p = evalSuvSurface(-1.17 + u * 1.44, -0.24 + v * 0.48);
        return [p[0], p[1] - 0.006, p[2]];
      },
      colSatinCharcoal,
      { groundY: 1.85, flip: true, uvScaleU: 1.4, uvScaleV: 0.6 }
    );

    // 3. Rear Tailgate Armored Glass (z in [-2.58, -2.30])
    addParametricPatch(
      poolGlass,
      16,
      16,
      (u, v) => {
        const p = evalSuvSurface(-2.58 + u * 0.28, -0.285 + v * 0.57);
        return [p[0], p[1] - 0.008, p[2]];
      },
      colWarmLed,
      { groundY: 1.3, flip: true, uvScaleU: 1.0, uvScaleV: 0.7 }
    );

    // 4. Left (+X) & Right (-X) 3-Row Ballistic Side Windows (z in [-2.24, +0.94])
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolGlass,
        36,
        12,
        (u, v) => {
          const p = evalSuvSurface(-2.24 + u * 3.18, sx * (0.36 + v * 0.22));
          return [p[0] - sx * 0.008, p[1], p[2]];
        },
        colWarmLed,
        { groundY: 1.2, flip: sx > 0, uvScaleU: 3.2, uvScaleV: 0.6 }
      );
      // Heavy B-pillar (Z = -0.03) & C-pillar (Z = -1.15) ballistic black-out trim posts
      for (const pz of [-0.03, -1.15]) {
        const pT = evalSuvSurface(pz, sx * 0.36);
        const pB = evalSuvSurface(pz, sx * 0.58);
        poolPillar.get(160).addTube([pB, pT], 0.032, 6, colSatinCharcoal, { groundY: 1.2 });
      }
    }

    // Windshield Wipers
    const mbWp = poolPillar.get(400);
    mbWp.addTube([[-0.56, 1.27, 1.13], [0.05, 1.31, 1.08]], 0.012, 6, colSatinCharcoal, { groundY: 1.2 });
    mbWp.addTube([[0.02, 1.27, 1.14], [0.60, 1.31, 1.08]], 0.012, 6, colSatinCharcoal, { groundY: 1.2 });

    nodeMap.set("glass_windshield_tinted", scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  // =========================================================================
  // 4..7. wheel_fl..rr (4 X-Lathed 22-Inch Forged Multi-Spoke Run-Flat Armored Wheels Grounded at Y = 0.0000 m!)
  // =========================================================================
  const buildSuvWheelNode = (nodeName, wx, wz, isLeft) => {
    const grp = scene.createMeshGroup(nodeName);
    const poolTire = createPrimPool(grp, matSatinArmor, `${nodeName}_runflat_tire`);
    const poolAlloy = createPrimPool(grp, matChampagneChrome, `${nodeName}_22in_forged_rim`);
    const poolCaliper = createPrimPool(grp, matArmoredBody, `${nodeName}_caliper`);

    const dir = isLeft ? 1 : -1;
    const wHalf = 0.145; // Beefy 285/45R22 armored run-flat tire

    const tireProfRaw = [
      [-wHalf * 0.84, 0.285],
      [-wHalf * 0.98, 0.345],
      [-wHalf * 0.94, 0.394],
      [-wHalf * 0.75, R_TIRE],
      [-wHalf * 0.30, R_TIRE],
      [-wHalf * 0.25, R_TIRE - 0.009],
      [-wHalf * 0.18, R_TIRE],
      [wHalf * 0.18, R_TIRE],
      [wHalf * 0.25, R_TIRE - 0.009],
      [wHalf * 0.30, R_TIRE],
      [wHalf * 0.75, R_TIRE],
      [wHalf * 0.94, 0.394],
      [wHalf * 1.00, 0.345],
      [wHalf * 0.86, 0.285],
    ];
    const tireProf = dir > 0 ? tireProfRaw : tireProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(poolTire, wx, R_TIRE, wz, tireProf, 48, colTireRubber);

    const rimProfRaw = [
      [-wHalf * 0.80, 0.278],
      [-wHalf * 0.80, 0.288],
      [wHalf * 0.80, 0.288],
      [wHalf * 0.88, 0.290],
      [wHalf * 0.88, 0.272],
      [wHalf * 0.62, 0.260],
      [wHalf * 0.44, 0.095],
      [wHalf * 0.60, 0.090],
      [wHalf * 0.60, 0.0],
    ];
    const rimProf = dir > 0 ? rimProfRaw : rimProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(poolAlloy, wx, R_TIRE, wz, rimProf, 36, colForgedGunmetal);

    // 12 Forged Champagne-Machined Luxury Spokes + 6 Heavy-Duty Lug Bolts
    const mbAl = poolAlloy.get(4500);
    for (let sp = 0; sp < 12; sp++) {
      const ang = (TAU * sp) / 12;
      mbAl.addTube(
        [
          [wx + dir * 0.068, R_TIRE + 0.082 * Math.sin(ang), wz + 0.082 * Math.cos(ang)],
          [wx + dir * 0.105, R_TIRE + 0.175 * Math.sin(ang + 0.05), wz + 0.175 * Math.cos(ang + 0.05)],
          [wx + dir * 0.118, R_TIRE + 0.274 * Math.sin(ang), wz + 0.274 * Math.cos(ang)],
        ],
        0.016,
        6,
        sp % 2 === 0 ? colChampagne : colBrightChrome,
        { groundY: 0.1 }
      );
      if (sp % 2 === 0) {
        mbAl.addTube(
          [
            [wx + dir * 0.058, R_TIRE + 0.058 * Math.sin(ang), wz + 0.058 * Math.cos(ang)],
            [wx + dir * 0.082, R_TIRE + 0.058 * Math.sin(ang), wz + 0.058 * Math.cos(ang)],
          ],
          0.009,
          6,
          colBrightChrome,
          { groundY: 0.3 }
        );
      }
    }

    // Heavy-Duty 6-Piston Armored Brake Rotor & Gold-Bronze Caliper
    addLatheX(poolAlloy, wx - dir * 0.018, R_TIRE, wz, [[-0.028, 0.06], [-0.028, 0.215], [-0.006, 0.215], [-0.006, 0.06]], 28, colBrightChrome);
    poolCaliper.get(200).addBox(wx - dir * 0.022, R_TIRE + 0.05, wz > 0 ? wz - 0.155 : wz + 0.155, 0.085, 0.16, 0.10, colCaliperGold, {
      groundY: 0.3,
    });

    nodeMap.set(
      nodeName,
      scene.addNode({
        name: nodeName,
        mesh: grp.index,
        extras: { axleCenter: [wx, R_TIRE, wz] },
      })
    );
  };

  buildSuvWheelNode("wheel_fl", X_TRACK_HALF, Z_FRONT_AXLE, true);
  buildSuvWheelNode("wheel_fr", -X_TRACK_HALF, Z_FRONT_AXLE, false);
  buildSuvWheelNode("wheel_rl", X_TRACK_HALF, Z_REAR_AXLE, true);
  buildSuvWheelNode("wheel_rr", -X_TRACK_HALF, Z_REAR_AXLE, false);

  // =========================================================================
  // 8. lights_head_tail (Recessed Armored-Bezel Matrix Quad Headlamps, Vertical DRL Blades & Tall Pillar LED Taillights!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const poolBezel = createPrimPool(grp, matSatinArmor, "suv_armored_lamp_bezels");
    const poolLed = createPrimPool(grp, matMatrixLed, "suv_matrix_leds_vertical_tails");
    const poolChrome = createPrimPool(grp, matChampagneChrome, "suv_lamp_trim");

    const mbBz = poolBezel.get(3000);
    const mbLd = poolLed.get(10000);
    const mbCh = poolChrome.get(3000);

    for (const sx of [-1, 1]) {
      // Recessed Armored Front Headlamp Housing Pocket (X = ±0.72, Y = 0.96, Z = +2.50)
      mbBz.addBox(sx * 0.72, 0.96, 2.50, 0.28, 0.14, 0.14, colSatinCharcoal, { yaw: -sx * 0.22, groundY: 0.8 });
      mbCh.addTube(
        [[sx * 0.59, 1.03, 2.58], [sx * 0.85, 1.01, 2.48], [sx * 0.85, 0.89, 2.49], [sx * 0.59, 0.90, 2.59]],
        0.010,
        6,
        colChampagne,
        { groundY: 0.8 }
      );
      // Triple Jewel Matrix LED Cubes per Headlamp
      for (let m = 0; m < 3; m++) {
        const mx = sx * (0.63 + m * 0.085);
        const mz = 2.56 - m * 0.032;
        mbLd.addSphere(mx, 0.96, mz, 0.032, 0.028, 0.032, 8, 10, colWarmLed, { groundY: 0.9, aoStrength: 0.01 });
      }
      // Vertical Bumper Fang Warm-Amber LED DRL Blade (Escalades-style signature vertical blade!)
      mbLd.addTube(
        [[sx * 0.84, 0.84, 2.51], [sx * 0.85, 0.62, 2.54], [sx * 0.82, 0.44, 2.56]],
        0.016,
        8,
        colAmberDrl,
        { groundY: 0.4, aoStrength: 0.01 }
      );

      // Signature Towering Vertical D-Pillar Ruby LED Taillight Blades (Y = 0.86 -> 1.76 m at Z = -2.56..-2.62)!
      mbBz.addTube([[sx * 0.83, 0.84, -2.57], [sx * 0.81, 1.32, -2.55], [sx * 0.76, 1.76, -2.47]], 0.030, 8, colSatinCharcoal, {
        groundY: 0.8,
      });
      mbLd.addTube([[sx * 0.84, 0.86, -2.60], [sx * 0.82, 1.32, -2.58], [sx * 0.77, 1.75, -2.50]], 0.018, 10, colRubyTail, {
        groundY: 0.8,
        aoStrength: 0.01,
      });
      mbLd.addTube([[sx * 0.855, 0.92, -2.58], [sx * 0.84, 1.24, -2.56]], 0.009, 6, colAmberDrl, {
        groundY: 0.9,
        aoStrength: 0.01,
      });
    }

    // Full-Width Rear Champagne Trim Bar & Center High-Mount Ruby Brake Strip
    mbCh.addTube([[-0.76, 1.22, -2.63], [0.0, 1.22, -2.66], [0.76, 1.22, -2.63]], 0.016, 8, colChampagne, { groundY: 1.2 });
    mbLd.addTube([[-0.34, 1.85, -2.61], [0.34, 1.85, -2.61]], 0.010, 6, colRubyTail, { groundY: 1.8, aoStrength: 0.01 });

    nodeMap.set("lights_head_tail", scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  const rootName = `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      tier: entry.tier,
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
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...entry.requiredParts],
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0 ? { entrances: entry.entrances } : {}),
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildV67();
