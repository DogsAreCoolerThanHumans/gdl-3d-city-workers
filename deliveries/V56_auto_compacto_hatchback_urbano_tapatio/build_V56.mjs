#!/usr/bin/env node
/**
 * Wave-8 Vehicle Shard Builder: V56
 * Auto Compacto Hatchback Urbano Tapatio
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
const SHARD_ID = "V56";
const BUILDER_NAME = "build_V56.mjs";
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 0.72));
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

    const baseCol = typeof rgbaOrFn === "function" ? rgbaOrFn(s, (r0 + r1) * 0.5, (xo0 + xo1) * 0.5) : rgbaOrFn;

    const start0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r0 * sa;
      const z = cz + r0 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.55, 0.22, 1.0), 0.36, 1.04);
      mb.addVertex(cx + xo0, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, s / profile.length, shadeColor(baseCol, f));
    }
    const start1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.55, 0.22, 1.0), 0.36, 1.04);
      mb.addVertex(cx + xo1, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, (s + 1) / profile.length, shadeColor(baseCol, f));
    }

    const deg0 = Math.abs(r0) < 1e-5;
    const deg1 = Math.abs(r1) < 1e-5;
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

function addRotatedBox(mb, cx, cy, cz, sx, sy, sz, rotX, rotY, rotZ, rgba, opts = {}) {
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const cxR = Math.cos(rotX), sxR = Math.sin(rotX);
  const cyR = Math.cos(rotY), syR = Math.sin(rotY);
  const czR = Math.cos(rotZ), szR = Math.sin(rotZ);

  const xf = (lx, ly, lz) => {
    // Rotate X -> Y -> Z
    let y1 = ly * cxR - lz * sxR;
    let z1 = ly * sxR + lz * cxR;
    let x1 = lx;
    let x2 = x1 * cyR + z1 * syR;
    let z2 = -x1 * syR + z1 * cyR;
    let y2 = y1;
    let x3 = x2 * czR - y2 * szR;
    let y3 = x2 * szR + y2 * czR;
    return [cx + x3, cy + y3, cz + z2];
  };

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
  mb.addFlatQuad(v000, v100, v101, v001, rgba, opts);
}

function buildV56() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V56_Auto_Compacto_Hatchback_Urbano_Tapatio");

  // Warm Zero-Blue Urban Tapatio Compact Hatchback PBR Materials
  const matBodyPaint = scene.addMaterial("Pintura_Perla_Marfil_Y_Verde_Agave", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.42,
    roughnessFactor: 0.24,
    doubleSided: true,
  });
  const matAccentPaint = scene.addMaterial("Acento_Naranja_Tapatio_Y_Laton", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.56,
    roughnessFactor: 0.26,
    doubleSided: true,
  });
  const matRubberTrim = scene.addMaterial("Hule_Llantas_Y_Molduras_Mate", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matAlloyMetal = scene.addMaterial("Rines_Aleacion_Y_Frenos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.22,
    doubleSided: true,
  });
  const matInterior = scene.addMaterial("Interiores_Tapiz_Grafito_Y_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matWarmGlass = scene.addMaterial("Cristales_Polarizado_Ambar_Suave", {
    baseColorFactor: [0.24, 0.21, 0.17, 0.44],
    metallicFactor: 0.12,
    roughnessFactor: 0.06,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matLamps = scene.addMaterial("Faros_Halogeno_Ambar_Y_Calaveras", {
    baseColorFactor: [1.0, 0.90, 0.72, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.95, 0.54, 0.18],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (strictly warm zero-blue OLED-safe!)
  const colPearlIvory = hexToLinear("#E8E5DF");
  const colTangerine = hexToLinear("#FF6B00");
  const colAgaveGreen = hexToLinear("#2D6A4F");
  const colCharcoal = hexToLinear("#2A2826");
  const colBrassGold = hexToLinear("#D8914E");
  const colCrimson = hexToLinear("#B83B28");
  const colTireBlack = hexToLinear("#1D1B1A");
  const colRotorSteel = hexToLinear("#8C857B");
  const colAlloyBright = hexToLinear("#DDD6C9");
  const colSeatDark = hexToLinear("#34302D");
  const colHalogenWarm = hexToLinear("#FFF1CE");
  const colAmberDRL = hexToLinear("#FFB74D");

  // Compact 5-Door Urban Hatchback Proportions (+Z Front, +X Left, -X Right):
  //   Length: 4.18 m (Z in [-2.09, +2.09]) | Width: 1.78 m (X in [-0.89, +0.89] w/ mirrors)
  //   Height: 1.46 m (Y in [0.0000, 1.46]) | Ground Clearance: ~0.165 m
  //   Wheelbase: 2.56 m -> Front Axle Z = +1.28 m, Rear Axle Z = -1.28 m
  //   Tire Radius: R_TIRE = 0.305 m -> Axle Y = 0.305 m -> Tire Bottom Y = 0.0000 m!
  const R_TIRE = 0.305;
  const Z_FRONT_AXLE = 1.28;
  const Z_REAR_AXLE = -1.28;
  const X_TRACK_HALF = 0.77;

  // Profile splines along Z (-2.05 to +2.05)
  const roofKnots = [
    [-2.05, 0.44], [-1.96, 0.88], [-1.76, 1.18], [-1.50, 1.38],
    [-0.95, 1.415], [-0.15, 1.42], [0.42, 1.375], [0.98, 0.90],
    [1.62, 0.78], [1.96, 0.64], [2.05, 0.36],
  ];
  const beltKnots = [
    [-2.05, 0.46], [-1.94, 0.88], [-1.28, 0.90], [-0.10, 0.89],
    [0.98, 0.89], [1.65, 0.79], [1.98, 0.62], [2.05, 0.36],
  ];
  const sillKnots = [
    [-2.05, 0.24], [-1.72, 0.19], [-1.28, 0.175], [0.0, 0.165],
    [1.28, 0.175], [1.74, 0.19], [2.05, 0.22],
  ];
  const halfWidthBodyKnots = [
    [-2.05, 0.74], [-1.84, 0.83], [-1.28, 0.865], [0.0, 0.855],
    [1.28, 0.865], [1.86, 0.82], [2.05, 0.72],
  ];
  const halfWidthRoofKnots = [
    [-2.05, 0.66], [-1.76, 0.68], [-1.46, 0.63], [-0.85, 0.615],
    [0.38, 0.62], [0.96, 0.73], [1.62, 0.72], [1.96, 0.64], [2.05, 0.56],
  ];

  const evalWheelArchMinY = (z, baseSill) => {
    const rArch = 0.355;
    for (const az of [Z_FRONT_AXLE, Z_REAR_AXLE]) {
      const dz = z - az;
      if (Math.abs(dz) < rArch) {
        return Math.max(baseSill, R_TIRE + Math.sqrt(Math.max(0, rArch * rArch - dz * dz)) * 0.90);
      }
    }
    return baseSill;
  };

  const evalHatchSurface = (z, sSigned) => {
    const sign = sSigned >= 0 ? 1 : -1;
    const s = Math.abs(sSigned);

    const yRoof = evalSpline1D(roofKnots, z);
    const yBelt = evalSpline1D(beltKnots, z);
    const ySill = evalWheelArchMinY(z, evalSpline1D(sillKnots, z));
    const wBody = evalSpline1D(halfWidthBodyKnots, z);
    const wRoof = evalSpline1D(halfWidthRoofKnots, z);

    let xAbs = 0;
    let y = yRoof;

    if (s <= 0.34) {
      const t = s / 0.34;
      xAbs = wRoof * t;
      // Gentle crown on roof/hood + subtle twin hood character ribs
      const hoodRib = z > 1.02 && z < 1.92 && t > 0.56 && t < 0.74
        ? 0.014 * Math.sin(((t - 0.56) / 0.18) * Math.PI)
        : 0;
      y = yRoof + 0.022 * (1 - t * t) + hoodRib;
    } else if (s <= 0.58) {
      const t = (s - 0.34) / 0.24;
      xAbs = lerp(wRoof, wBody * 0.97, smoothstep(0, 1, t));
      y = lerp(yRoof, yBelt, t);
    } else {
      const t = (s - 0.58) / 0.42;
      // Sculpted compact hatchback shoulder line & slight fender bulge around axles
      const dFront = Math.exp(-Math.pow((z - Z_FRONT_AXLE) / 0.42, 2));
      const dRear = Math.exp(-Math.pow((z - Z_REAR_AXLE) / 0.42, 2));
      const flare = (dFront + dRear) * 0.022 * smoothstep(0.15, 0.75, t);
      const shoulderCrease = Math.exp(-Math.pow((t - 0.18) / 0.12, 2)) * 0.018;
      const lowerTuck = t > 0.76 ? -0.048 * ((t - 0.76) / 0.24) : 0;
      xAbs = wBody * 0.97 + flare + shoulderCrease + lowerTuck;
      y = lerp(yBelt, ySill, t);
    }

    return [sign * xAbs, y, z];
  };

  // Helper to check window cutout cells on main shell
  const isWindowOpen = (uMid, vMid) => {
    const z = -2.05 + uMid * 4.10;
    const s = Math.abs(vMid * 2 - 1);
    // Front windshield
    if (z > 0.44 && z < 0.96 && s < 0.295) return true;
    // Rear hatch glass
    if (z > -1.91 && z < -1.52 && s < 0.28) return true;
    // Front side door windows
    if (z > -0.18 && z < 0.78 && s > 0.36 && s < 0.56) return true;
    // Rear side door windows (with B-pillar strip kept solid at z in [-0.24, -0.16])
    if (z > -1.32 && z < -0.26 && s > 0.36 && s < 0.56) return true;
    return false;
  };

  const nodeMap = new Map();

  // =========================================================================
  // 1. Chassis_Body_Shell
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const poolBody = createPrimPool(grp, matBodyPaint, "hatch_body_shell");
    const poolAccent = createPrimPool(grp, matAccentPaint, "hatch_tangerine_accents");
    const poolTrim = createPrimPool(grp, matRubberTrim, "hatch_underbody_cladding");
    const poolAlloy = createPrimPool(grp, matAlloyMetal, "hatch_metal_trim");

    // Main curved hatchback body shell (132 x 68 = ~17,000 tris minus windows)
    addParametricPatch(
      poolBody,
      132,
      68,
      (u, v) => evalHatchSurface(-2.05 + u * 4.10, -1.0 + v * 2.0),
      (u, v, p) => {
        const s = Math.abs(-1.0 + v * 2.0);
        // Two-tone Deep Agave Green Roof & Upper Hatch Pillars
        if (p[2] > -1.62 && p[2] < 0.48 && p[1] > 1.31) return colAgaveGreen;
        // B-pillar blackout
        if (p[2] >= -0.26 && p[2] <= -0.17 && s > 0.35 && s < 0.57) return colCharcoal;
        // Lower side cladding charcoal band
        if (s > 0.88) return colCharcoal;
        // Vibrant Guadalajara Tangerine lower belt accent stripe
        if (s > 0.80 && s <= 0.855 && p[2] > -1.80 && p[2] < 1.80) return colTangerine;
        // Thin brass-gold pin-stripe just above tangerine band
        if (s > 0.785 && s <= 0.80 && p[2] > -1.70 && p[2] < 1.70) return colBrassGold;
        return colPearlIvory;
      },
      {
        groundY: 0.0,
        flip: true,
        uvScaleU: 4.1,
        uvScaleV: 2.8,
        skipCell: isWindowOpen,
      }
    );

    // Flat underbody pan & rocker floor
    addParametricPatch(
      poolTrim,
      36,
      16,
      (u, v) => {
        const z = -1.96 + u * 3.92;
        const sSigned = -1.0 + v * 2.0;
        const edge = evalHatchSurface(z, sSigned >= 0 ? 1.0 : -1.0);
        return [edge[0] * Math.abs(sSigned) * 0.96, lerp(0.165, edge[1], Math.pow(Math.abs(sSigned), 2.2)), z];
      },
      colCharcoal,
      { groundY: 0.14, flip: false, uvScaleU: 4.0, uvScaleV: 1.6 }
    );

    // Four recessed wheel-well inner liners
    for (const sx of [-1, 1]) {
      for (const az of [Z_FRONT_AXLE, Z_REAR_AXLE]) {
        addParametricPatch(
          poolTrim,
          20,
          6,
          (u, v) => {
            const ang = Math.PI * u;
            return [sx * (0.54 + v * 0.31), R_TIRE + Math.sin(ang) * 0.34, az + Math.cos(ang) * 0.345];
          },
          colCharcoal,
          { groundY: 0.15, flip: sx < 0, uvScaleU: 1.0, uvScaleV: 0.35 }
        );
      }
    }

    // Sporty rear hatch roof spoiler (Agave green base + Tangerine trailing lip)
    const mbAc = poolAccent.get(2000);
    const mbTr = poolTrim.get(3500);
    const mbAl = poolAlloy.get(2000);
    const mbBd = poolBody.get(2000);

    mbBd.addBox(0.0, 1.385, -1.66, 1.24, 0.048, 0.24, colAgaveGreen, { groundY: 1.3 });
    mbAc.addBox(0.0, 1.402, -1.78, 1.26, 0.026, 0.06, colTangerine, { groundY: 1.35 });
    for (const sx of [-1, 1]) {
      mbBd.addBox(sx * 0.61, 1.34, -1.68, 0.036, 0.11, 0.22, colAgaveGreen, { groundY: 1.28 });
    }

    // Sharkfin roof antenna (reaches ~1.46m height!)
    mbTr.addBox(0.0, 1.432, -1.16, 0.052, 0.046, 0.16, colCharcoal, { groundY: 1.38 });
    mbTr.addBox(0.0, 1.448, -1.20, 0.026, 0.028, 0.09, colAgaveGreen, { groundY: 1.40 });

    // Wing Mirrors (widthX to ±0.89m => 1.78m exact!)
    for (const sx of [-1, 1]) {
      // Mirror stalk
      mbTr.addTube([[sx * 0.78, 0.91, 0.56], [sx * 0.84, 0.945, 0.53]], 0.018, 6, colCharcoal, { groundY: 0.85 });
      // Mirror housing shell (Tangerine cap + charcoal lower base)
      mbAc.addSphere(sx * 0.855, 0.96, 0.52, 0.035, 0.044, 0.068, 8, 12, colTangerine, { groundY: 0.9 });
      mbTr.addBox(sx * 0.85, 0.94, 0.52, 0.062, 0.032, 0.11, colCharcoal, { groundY: 0.88 });
      // Side mirror glass face (warm reflective rear)
      mbAl.addBox(sx * 0.852, 0.96, 0.455, 0.055, 0.060, 0.012, colAlloyBright, { groundY: 0.9 });

      // Flush door handles (front & rear doors)
      for (const hz of [0.02, -0.82]) {
        mbTr.addBox(sx * 0.862, 0.835, hz, 0.022, 0.026, 0.145, colCharcoal, { groundY: 0.8 });
        mbAl.addBox(sx * 0.870, 0.835, hz, 0.012, 0.014, 0.115, colAlloyBright, { groundY: 0.8 });
      }

      // Roof rails (subtle low-profile black urban rails)
      mbTr.addTube(
        [
          [sx * 0.52, 1.40, 0.25],
          [sx * 0.52, 1.425, -0.35],
          [sx * 0.52, 1.422, -1.05],
          [sx * 0.52, 1.39, -1.42],
        ],
        0.013,
        6,
        colCharcoal,
        { groundY: 1.36 }
      );
      // Side skirt aero trim
      mbTr.addBox(sx * 0.825, 0.185, 0.0, 0.055, 0.048, 1.88, colCharcoal, { groundY: 0.15 });
      mbAc.addBox(sx * 0.854, 0.195, 0.0, 0.010, 0.016, 1.72, colTangerine, { groundY: 0.16 });
    }

    // Dual subtle exhaust tubes oriented along Z under rear diffuser
    for (const ex of [-0.46, 0.46]) {
      mbAl.addTube([[ex, 0.22, -1.88], [ex, 0.22, -2.075]], 0.028, 12, colAlloyBright, { groundY: 0.18 });
    }

    // Fuel filler door contour on left rear quarter
    mbTr.addBox(0.848, 0.80, -1.56, 0.012, 0.11, 0.13, colCharcoal, { groundY: 0.75 });
    mbBd.addBox(0.852, 0.80, -1.56, 0.010, 0.098, 0.118, colPearlIvory, { groundY: 0.75 });

    // Subtle wheel arch lip moldings
    for (const sx of [-1, 1]) {
      for (const az of [Z_FRONT_AXLE, Z_REAR_AXLE]) {
        const pts = [];
        for (let k = 0; k <= 16; k++) {
          const ang = Math.PI * (k / 16);
          pts.push([sx * 0.862, R_TIRE + Math.sin(ang) * 0.352, az + Math.cos(ang) * 0.355]);
        }
        mbTr.addTube(pts, 0.016, 6, colCharcoal, { groundY: 0.25 });
      }
    }

    nodeMap.set("Chassis_Body_Shell", scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Cabin_Glazing_Trim
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const poolGlass = createPrimPool(grp, matWarmGlass, "hatch_warm_tinted_glass");
    const poolTrim = createPrimPool(grp, matRubberTrim, "hatch_window_seals_wipers");

    // 1. Front raked windshield
    addParametricPatch(
      poolGlass,
      24,
      18,
      (u, v) => {
        const p = evalHatchSurface(0.42 + u * 0.56, -0.30 + v * 0.60);
        return [p[0], p[1] - 0.008, p[2] - 0.004];
      },
      colHalogenWarm,
      { groundY: 0.88, flip: true, uvScaleU: 1.3, uvScaleV: 1.0 }
    );

    // 2. Rear hatch glass
    addParametricPatch(
      poolGlass,
      20,
      16,
      (u, v) => {
        const p = evalHatchSurface(-1.93 + u * 0.43, -0.285 + v * 0.57);
        return [p[0], p[1] - 0.008, p[2] + 0.005];
      },
      colHalogenWarm,
      { groundY: 0.88, flip: true, uvScaleU: 1.1, uvScaleV: 0.9 }
    );

    // 3. Side door glass (front + rear per side)
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolGlass,
        28,
        10,
        (u, v) => {
          const p = evalHatchSurface(-1.34 + u * 2.14, sx * (0.355 + v * 0.21));
          return [p[0] - sx * 0.008, p[1], p[2]];
        },
        colHalogenWarm,
        { groundY: 0.88, flip: sx > 0, uvScaleU: 2.1, uvScaleV: 0.42 }
      );

      // Black B-pillar glossy trim strip
      const pTop = evalHatchSurface(-0.215, sx * 0.35);
      const pBot = evalHatchSurface(-0.215, sx * 0.57);
      poolTrim.get(180).addTube([pBot, pTop], 0.032, 6, colCharcoal, { groundY: 0.88 });

      // Lower window beltline rubber weatherstrip
      const beltPts = [];
      for (let k = 0; k <= 12; k++) {
        const z = -1.34 + (k / 12) * 2.14;
        const p = evalHatchSurface(z, sx * 0.565);
        beltPts.push([p[0] + sx * 0.004, p[1], p[2]]);
      }
      poolTrim.get(400).addTube(beltPts, 0.011, 6, colCharcoal, { groundY: 0.86 });
    }

    // Dual front windshield wipers + rear hatch wiper
    const mbTr = poolTrim.get(600);
    mbTr.addTube([[-0.44, 0.92, 0.95], [0.06, 0.99, 0.87]], 0.008, 6, colCharcoal, { groundY: 0.9 });
    mbTr.addTube([[0.04, 0.92, 0.95], [0.50, 0.99, 0.87]], 0.008, 6, colCharcoal, { groundY: 0.9 });
    mbTr.addTube([[0.0, 0.92, -1.91], [-0.28, 1.02, -1.84]], 0.007, 6, colCharcoal, { groundY: 0.9 });

    nodeMap.set("Cabin_Glazing_Trim", scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Interior_Seats_Dash
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const poolInt = createPrimPool(grp, matInterior, "hatch_cabin_interior");
    const poolAcc = createPrimPool(grp, matAccentPaint, "hatch_interior_accents");
    const poolLamp = createPrimPool(grp, matLamps, "hatch_dash_amber_screens");

    // Carpeted cabin floor pan
    addParametricPatch(
      poolInt,
      20,
      14,
      (u, v) => {
        const z = -1.55 + u * 2.45;
        const x = -0.68 + v * 1.36;
        const tunnel = Math.abs(x) < 0.12 ? 0.09 * Math.cos((x / 0.12) * Math.PI * 0.5) : 0;
        return [x, 0.28 + tunnel, z];
      },
      colCharcoal,
      { groundY: 0.24, uvScaleU: 2.2, uvScaleV: 1.4 }
    );

    const mbIn = poolInt.get(6000);
    const mbAc = poolAcc.get(2000);
    const mbLm = poolLamp.get(800);

    // Front Bucket Seats (Driver left +X, Passenger right -X)
    for (const sx of [-1, 1]) {
      const cx = sx * 0.36;
      // Seat cushion + side bolsters
      mbIn.addBox(cx, 0.44, 0.04, 0.44, 0.11, 0.48, colSeatDark, { groundY: 0.36 });
      mbIn.addBox(cx - 0.20, 0.48, 0.04, 0.065, 0.08, 0.46, colCharcoal, { groundY: 0.40 });
      mbIn.addBox(cx + 0.20, 0.48, 0.04, 0.065, 0.08, 0.46, colCharcoal, { groundY: 0.40 });
      // Reclined backrest + crimson/tangerine urban stripe
      addRotatedBox(mbIn, cx, 0.72, -0.22, 0.42, 0.52, 0.10, -0.22, 0, 0, colSeatDark, { groundY: 0.45 });
      addRotatedBox(mbAc, cx, 0.72, -0.168, 0.14, 0.42, 0.015, -0.22, 0, 0, colCrimson, { groundY: 0.45 });
      // Headrest + twin chrome posts
      mbAc.addCylinder(cx - 0.07, 0.94, -0.28, 0.008, 0.008, 0.12, 6, colAlloyBright, { groundY: 0.9 });
      mbAc.addCylinder(cx + 0.07, 0.94, -0.28, 0.008, 0.008, 0.12, 6, colAlloyBright, { groundY: 0.9 });
      mbIn.addBox(cx, 1.07, -0.29, 0.22, 0.16, 0.09, colCharcoal, { groundY: 0.98 });
    }

    // 60/40 Rear Hatchback Bench Seat + Rear Parcel Shelf
    mbIn.addBox(0.0, 0.46, -0.88, 1.28, 0.12, 0.46, colSeatDark, { groundY: 0.38 });
    addRotatedBox(mbIn, 0.0, 0.74, -1.14, 1.26, 0.50, 0.11, -0.24, 0, 0, colSeatDark, { groundY: 0.46 });
    for (const hx of [-0.40, 0.0, 0.40]) {
      mbIn.addBox(hx, 1.04, -1.21, 0.20, 0.13, 0.08, colCharcoal, { groundY: 0.96 });
      mbAc.addBox(hx, 0.74, -1.08, 0.12, 0.36, 0.012, colCrimson, { groundY: 0.55 });
    }
    // Cargo parcel shelf behind rear seats
    mbIn.addBox(0.0, 0.87, -1.52, 1.22, 0.032, 0.54, colCharcoal, { groundY: 0.84 });

    // Sculpted Modern Urban Dashboard + Center Console + Shifter
    mbIn.addBox(0.0, 0.78, 0.66, 1.38, 0.24, 0.40, colCharcoal, { groundY: 0.62 });
    mbIn.addBox(0.0, 0.86, 0.60, 1.34, 0.06, 0.28, colSeatDark, { groundY: 0.8 });
    // Tangerine dashboard accent trim bar
    mbAc.addBox(0.0, 0.76, 0.46, 1.32, 0.022, 0.02, colTangerine, { groundY: 0.72 });
    // Center infotainment display (warm amber OLED-safe glow!)
    mbIn.addBox(0.0, 0.86, 0.46, 0.24, 0.14, 0.025, colCharcoal, { groundY: 0.78 });
    mbLm.addBox(0.0, 0.86, 0.445, 0.21, 0.115, 0.01, colAmberDRL, { groundY: 0.78, aoStrength: 0.02 });
    // Driver instrument cluster
    mbLm.addBox(0.36, 0.85, 0.455, 0.22, 0.09, 0.01, colHalogenWarm, { groundY: 0.78, aoStrength: 0.02 });

    // Center console, shifter & handbrake
    mbIn.addBox(0.0, 0.43, 0.16, 0.20, 0.20, 0.68, colCharcoal, { groundY: 0.30 });
    mbAc.addTube([[0.0, 0.52, 0.26], [0.0, 0.66, 0.24]], 0.012, 8, colAlloyBright, { groundY: 0.5 });
    mbIn.addSphere(0.0, 0.675, 0.24, 0.024, 0.026, 0.024, 8, 10, colTangerine, { groundY: 0.64 });

    // Steering Wheel (left-hand drive +X = +0.36)
    const swX = 0.36, swY = 0.82, swZ = 0.32, tilt = 0.36;
    mbIn.addTube([[swX, 0.79, 0.52], [swX, swY, swZ + 0.02]], 0.032, 10, colCharcoal, { groundY: 0.75 });
    const rimPts = [];
    for (let k = 0; k <= 20; k++) {
      const a = (TAU * k) / 20;
      rimPts.push([
        swX + 0.165 * Math.cos(a),
        swY + 0.165 * Math.sin(a) * Math.cos(tilt),
        swZ - 0.165 * Math.sin(a) * Math.sin(tilt),
      ]);
    }
    mbIn.addTube(rimPts, 0.016, 8, colCharcoal, { groundY: 0.65 });
    mbIn.addSphere(swX, swY, swZ + 0.01, 0.055, 0.055, 0.028, 8, 10, colSeatDark, { groundY: 0.75 });
    for (const spA of [0.0, Math.PI, -Math.PI * 0.5]) {
      mbAc.addTube(
        [
          [swX, swY, swZ + 0.01],
          [swX + 0.155 * Math.cos(spA), swY + 0.155 * Math.sin(spA) * Math.cos(tilt), swZ - 0.155 * Math.sin(spA) * Math.sin(tilt)],
        ],
        0.012,
        6,
        colBrassGold,
        { groundY: 0.68 }
      );
    }

    // Interior rearview mirror
    mbIn.addBox(0.0, 1.30, 0.42, 0.16, 0.042, 0.026, colCharcoal, { groundY: 1.25 });

    nodeMap.set("Interior_Seats_Dash", scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  // =========================================================================
  // 4..7. WheelFL, WheelFR, WheelRL, WheelRR (Detailed 16-inch alloys, rotors, orange calipers, treads at Y=0.0000!)
  // =========================================================================
  const buildWheel = (nodeName, wx, wz, isLeft) => {
    const grp = scene.createMeshGroup(nodeName);
    const poolTire = createPrimPool(grp, matRubberTrim, `${nodeName}_tire`);
    const poolAlloy = createPrimPool(grp, matAlloyMetal, `${nodeName}_alloy_rotor`);
    const poolCal = createPrimPool(grp, matAccentPaint, `${nodeName}_caliper`);

    const dir = isLeft ? 1 : -1;
    const wHalf = 0.102; // 205/55R16 compact hatchback tire

    // Tire carcass profile with circumferential tread channels resting EXACTLY at Y = 0.0000!
    const tireProfRaw = [
      [-wHalf * 0.86, 0.205],
      [-wHalf * 1.00, 0.245],
      [-wHalf * 0.96, 0.292],
      [-wHalf * 0.78, R_TIRE],
      [-wHalf * 0.34, R_TIRE],
      [-wHalf * 0.29, R_TIRE - 0.007],
      [-wHalf * 0.23, R_TIRE],
      [-wHalf * 0.05, R_TIRE],
      [0.0, R_TIRE - 0.007],
      [wHalf * 0.05, R_TIRE],
      [wHalf * 0.23, R_TIRE],
      [wHalf * 0.29, R_TIRE - 0.007],
      [wHalf * 0.34, R_TIRE],
      [wHalf * 0.78, R_TIRE],
      [wHalf * 0.96, 0.292],
      [wHalf * 1.00, 0.245],
      [wHalf * 0.86, 0.205],
    ];
    const tireProf = dir > 0 ? tireProfRaw : tireProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(poolTire, wx, R_TIRE, wz, tireProf, 48, colTireBlack, { aoStrength: 0.18 });

    // Machined Alloy Rim Barrel + Inner Step
    const rimProfRaw = [
      [-wHalf * 0.80, 0.194],
      [-wHalf * 0.80, 0.206],
      [wHalf * 0.80, 0.206],
      [wHalf * 0.88, 0.210],
      [wHalf * 0.88, 0.195],
      [wHalf * 0.60, 0.186],
      [wHalf * 0.22, 0.068],
      [wHalf * 0.64, 0.058],
      [wHalf * 0.66, 0.002],
    ];
    const rimProf = dir > 0 ? rimProfRaw : rimProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(
      poolAlloy,
      wx,
      R_TIRE,
      wz,
      rimProf,
      36,
      (_s, rAvg) => (rAvg < 0.066 ? colBrassGold : colAlloyBright),
      { aoStrength: 0.16 }
    );

    // 5 Split-Spoke Modern Alloy Wheel Geometry (10 sculpted spoke arms + 5 lug nuts)
    const mbAl = poolAlloy.get(2800);
    for (let sp = 0; sp < 5; sp++) {
      const baseA = (TAU * sp) / 5;
      for (const offset of [-0.14, 0.14]) {
        const aHub = baseA + offset * 0.65;
        const aRim = baseA + offset * 1.15;
        mbAl.addTube(
          [
            [wx + dir * 0.058, R_TIRE + 0.055 * Math.sin(aHub), wz + 0.055 * Math.cos(aHub)],
            [wx + dir * 0.080, R_TIRE + 0.192 * Math.sin(aRim), wz + 0.192 * Math.cos(aRim)],
          ],
          0.013,
          6,
          sp % 2 === 0 ? colAlloyBright : colBrassGold,
          { groundY: 0.12 }
        );
      }
      // Lug nut
      const la = baseA + Math.PI / 5;
      mbAl.addCylinder(
        wx + dir * 0.065,
        R_TIRE + 0.036 * Math.sin(la) - 0.008,
        wz + 0.036 * Math.cos(la),
        0.008,
        0.008,
        0.016,
        6,
        colRotorSteel,
        { groundY: 0.2 }
      );
    }

    // Ventilated Disc Brake Rotor
    const rotorProf = [
      [-dir * 0.032, 0.06],
      [-dir * 0.032, 0.152],
      [-dir * 0.008, 0.152],
      [-dir * 0.008, 0.06],
    ];
    const rotorOrdered = dir > 0 ? rotorProf : rotorProf.slice().reverse();
    addLatheX(poolAlloy, wx, R_TIRE, wz, rotorOrdered, 28, colRotorSteel, { aoStrength: 0.16 });

    // Sporty Guadalajara Tangerine Brake Caliper mounted on rear side of rotor
    const calZOff = wz > 0 ? -0.115 : 0.115;
    poolCal.get(400).addBox(wx - dir * 0.015, R_TIRE + 0.04, wz + calZOff, 0.056, 0.118, 0.072, colTangerine, {
      groundY: 0.2,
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

  buildWheel("WheelFL", X_TRACK_HALF, Z_FRONT_AXLE, true);
  buildWheel("WheelFR", -X_TRACK_HALF, Z_FRONT_AXLE, false);
  buildWheel("WheelRL", X_TRACK_HALF, Z_REAR_AXLE, true);
  buildWheel("WheelRR", -X_TRACK_HALF, Z_REAR_AXLE, false);

  // =========================================================================
  // 8. Headlights_Taillights_Bumper
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const poolTrim = createPrimPool(grp, matRubberTrim, "hatch_bumpers_grille");
    const poolAlloy = createPrimPool(grp, matAlloyMetal, "hatch_grille_chrome_bars");
    const poolAcc = createPrimPool(grp, matAccentPaint, "hatch_bumper_accents");
    const poolLamp = createPrimPool(grp, matLamps, "hatch_headlights_taillights");

    const mbTr = poolTrim.get(4000);
    const mbAl = poolAlloy.get(2000);
    const mbAc = poolAcc.get(2000);
    const mbLm = poolLamp.get(4000);

    // Sculpted Front & Rear Wraparound Lower Bumpers
    for (const [zSign, zBase] of [[1, 2.04], [-1, -2.04]]) {
      addParametricPatch(
        poolTrim,
        32,
        8,
        (u, v) => {
          const x = -0.78 + u * 1.56;
          const wrap = Math.pow(Math.abs(x) / 0.78, 2.8) * 0.16;
          const profileAng = (v - 0.5) * Math.PI;
          const rOut = 0.045 * Math.cos(profileAng);
          const y = 0.28 + 0.095 * Math.sin(profileAng);
          const z = zBase - zSign * wrap + zSign * rOut;
          return [x, y, z];
        },
        colCharcoal,
        { groundY: 0.16, flip: zSign < 0, uvScaleU: 1.6, uvScaleV: 0.25 }
      );
      // Warm brass-gold license plate frame
      mbAc.addBox(0.0, 0.34, zBase + zSign * 0.048, 0.30, 0.14, 0.022, colBrassGold, { groundY: 0.25 });
      mbAl.addBox(0.0, 0.34, zBase + zSign * 0.056, 0.27, 0.115, 0.014, colPearlIvory, { groundY: 0.25 });
    }

    // Front Upper Grille with Tangerine Sport Bar + Horizontal Slats
    mbTr.addBox(0.0, 0.54, 2.03, 0.94, 0.13, 0.045, colCharcoal, { groundY: 0.45 });
    for (let gy = 0.49; gy <= 0.59; gy += 0.032) {
      mbAl.addTube([[-0.44, gy, 2.055], [0.0, gy, 2.07], [0.44, gy, 2.055]], 0.007, 6, colAlloyBright, { groundY: 0.45 });
    }
    mbAc.addTube([[-0.46, 0.54, 2.065], [0.46, 0.54, 2.065]], 0.013, 8, colTangerine, { groundY: 0.5 });
    // Center oval emblem
    mbAl.addCylinder(0.0, 0.505, 2.072, 0.038, 0.038, 0.015, 14, colBrassGold, { groundY: 0.48 });

    // Lower Front Bumper Tangerine Splitter Lip
    mbAc.addBox(0.0, 0.205, 2.05, 1.38, 0.024, 0.08, colTangerine, { groundY: 0.18 });

    // Front Wraparound Projector Headlights + Warm Amber DRL Strips + Fog Lamps
    for (const sx of [-1, 1]) {
      // Dark headlight housing bezel
      mbTr.addBox(sx * 0.56, 0.57, 1.98, 0.30, 0.11, 0.10, colCharcoal, { yaw: sx * -0.22, groundY: 0.5 });
      // Warm halogen projector lens
      mbLm.addSphere(sx * 0.54, 0.57, 2.025, 0.056, 0.042, 0.028, 10, 12, colHalogenWarm, {
        groundY: 0.5,
        aoStrength: 0.01,
      });
      // Outer amber DRL eyebrow bar
      mbLm.addTube(
        [
          [sx * 0.43, 0.535, 2.045],
          [sx * 0.58, 0.535, 2.01],
          [sx * 0.70, 0.565, 1.94],
        ],
        0.012,
        6,
        colAmberDRL,
        { groundY: 0.5, aoStrength: 0.01 }
      );
      // Lower bumper fog lamp bezel + warm lens
      mbTr.addBox(sx * 0.58, 0.30, 2.02, 0.13, 0.068, 0.04, colCharcoal, { yaw: sx * -0.2, groundY: 0.25 });
      mbLm.addSphere(sx * 0.58, 0.30, 2.04, 0.032, 0.028, 0.018, 8, 10, colHalogenWarm, {
        groundY: 0.25,
        aoStrength: 0.01,
      });
    }

    // Rear Wraparound Hatchback Taillights (Terracotta Crimson + Amber Turn) + High-Mount Stop Lamp
    for (const sx of [-1, 1]) {
      mbTr.addBox(sx * 0.58, 0.84, -1.96, 0.34, 0.125, 0.10, colCharcoal, { yaw: sx * 0.22, groundY: 0.75 });
      mbLm.addBox(sx * 0.57, 0.855, -2.01, 0.30, 0.058, 0.032, colCrimson, {
        yaw: sx * 0.22,
        groundY: 0.78,
        aoStrength: 0.01,
      });
      mbLm.addBox(sx * 0.58, 0.805, -2.01, 0.26, 0.032, 0.030, colAmberDRL, {
        yaw: sx * 0.22,
        groundY: 0.75,
        aoStrength: 0.01,
      });
      // Lower rear bumper reflector strips
      mbLm.addBox(sx * 0.56, 0.29, -2.055, 0.16, 0.028, 0.018, colCrimson, {
        groundY: 0.25,
        aoStrength: 0.01,
      });
    }
    // Center High-Mount Stop Lamp (under rear spoiler)
    mbLm.addBox(0.0, 1.365, -1.785, 0.38, 0.022, 0.020, colCrimson, { groundY: 1.32, aoStrength: 0.01 });

    // Rear Diffuser Fins
    for (let fx = -0.32; fx <= 0.32; fx += 0.16) {
      mbTr.addBox(fx, 0.22, -2.04, 0.022, 0.09, 0.09, colCharcoal, { groundY: 0.17 });
    }

    nodeMap.set("Headlights_Taillights_Bumper", scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  // Build ordered children strictly from non-root requiredParts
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
    yawDeg: entry.yawDeg ?? 0,
    dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...nonRootParts],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildV56();
