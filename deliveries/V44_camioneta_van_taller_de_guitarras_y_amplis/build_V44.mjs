#!/usr/bin/env node
/**
 * Wave-8 Vehicle Shard Builder: V44
 * Camioneta Van Taller de Guitarras y Amplis (Guadalajara, Jalisco)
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
const SHARD_ID = "V44";
const BUILDER_NAME = "build_V44.mjs";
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 0.90));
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

function buildV44() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V44_Camioneta_Van_Taller_De_Guitarras_Y_Amplis");

  // Warm Zero-Blue Vintage Workshop Van PBR Materials
  const matBodyPaint = scene.addMaterial("Carroceria_Crema_Cobre_Taller", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.30,
    doubleSided: true,
  });
  const matSlateChassis = scene.addMaterial("Chasis_Llantas_Y_Defensas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matBrushedMetal = scene.addMaterial("Aluminio_Rines_Y_Cromo_Taller", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.20,
    doubleSided: true,
  });
  const matWorkshopWood = scene.addMaterial("Madera_Parota_Guitarras_Y_Tweed", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Entintado_Ambar_Van", {
    baseColorFactor: [0.28, 0.23, 0.17, 0.42],
    metallicFactor: 0.16,
    roughnessFactor: 0.07,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matLightsAmber = scene.addMaterial("Faros_Halogenos_Y_Calaveras", {
    baseColorFactor: [1.0, 0.88, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.95, 0.56, 0.15],
    doubleSided: true,
  });

  // Strictly Zero-Blue Linear Palette matching WORK_QUEUE paletteHexes
  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colCopper = hexToLinear("#B86B43");
  const colIvory = hexToLinear("#F2EFE9");
  const colSlate = hexToLinear("#4A4845");
  const colDarkSlate = hexToLinear("#262422");
  const colTire = hexToLinear("#1B1918");
  const colJade = hexToLinear("#2D6A4F");
  const colParota = hexToLinear("#6E4428");
  const colSpruce = hexToLinear("#D8A66A");
  const colTweed = hexToLinear("#C49654");
  const colChrome = hexToLinear("#EAE3D7");
  const colHalogen = hexToLinear("#FFF0C8");
  const colAmber = hexToLinear("#FFB74D");
  const colRuby = hexToLinear("#C92418");

  // Exact Proportions matching dimensionsM (2.06 x 2.32 x 5.75m):
  //   Body length: Z in [-2.82, +2.82], bumpers reach [-2.875, +2.875] (5.75m)
  //   Body width: X in [-0.96, +0.96], side mirrors reach [-1.03, +1.03] (2.06m)
  //   Roof crown at Y = 2.09m, rack + strapped guitar road case + crest reach 2.32m!
  //   Tires: R_TIRE = 0.3650m -> Axle Y = 0.3650m -> tire bottom strictly at Y = 0.0000m!
  const R_TIRE = 0.3650;
  const Z_FRONT_AXLE = 1.82;
  const Z_REAR_AXLE = -1.62;
  const X_TRACK_HALF = 0.84;

  // High-Roof Cargo Van Profile Splines (+Z Front)
  const roofKnots = [
    [-2.80, 0.44], [-2.76, 1.98], [-2.62, 2.06], [-1.60, 2.085], [0.20, 2.085],
    [0.95, 2.06], [1.46, 1.96], [2.04, 1.24], [2.56, 1.12], [2.74, 0.96], [2.80, 0.42],
  ];
  const beltKnots = [
    [-2.80, 0.42], [-2.72, 1.22], [-1.60, 1.24], [0.80, 1.24], [1.96, 1.20],
    [2.64, 1.04], [2.80, 0.44],
  ];
  const sillKnots = [
    [-2.80, 0.28], [-2.15, 0.26], [-1.62, 0.25], [0.0, 0.25], [1.82, 0.26],
    [2.45, 0.27], [2.80, 0.30],
  ];
  const halfWidthBodyKnots = [
    [-2.80, 0.88], [-2.64, 0.945], [-1.62, 0.96], [0.0, 0.96], [1.82, 0.96],
    [2.54, 0.93], [2.76, 0.85], [2.80, 0.72],
  ];
  const halfWidthRoofKnots = [
    [-2.80, 0.76], [-2.60, 0.81], [-1.60, 0.82], [0.80, 0.82], [1.46, 0.79],
    [2.04, 0.86], [2.62, 0.82], [2.80, 0.68],
  ];

  const evalWheelWellMinY = (z, baseSill) => {
    const rArch = 0.425;
    for (const az of [Z_FRONT_AXLE, Z_REAR_AXLE]) {
      const dz = z - az;
      if (Math.abs(dz) < rArch) {
        return Math.max(baseSill, R_TIRE + Math.sqrt(Math.max(0, rArch * rArch - dz * dz)) * 0.96);
      }
    }
    return baseSill;
  };

  const evalVanSurface = (z, sSigned) => {
    const sign = sSigned >= 0 ? 1 : -1;
    const s = Math.abs(sSigned);

    const yRoof = evalSpline1D(roofKnots, z);
    const yBelt = evalSpline1D(beltKnots, z);
    const ySill = evalWheelWellMinY(z, evalSpline1D(sillKnots, z));
    const wBody = evalSpline1D(halfWidthBodyKnots, z);
    const wRoof = evalSpline1D(halfWidthRoofKnots, z);

    let xAbs = 0;
    let y = yRoof;

    if (s <= 0.36) {
      const t = s / 0.36;
      xAbs = wRoof * t;
      const rib = z > -2.55 && z < 1.15 ? 0.010 * Math.abs(Math.sin(t * Math.PI * 5)) : 0.0;
      y = yRoof + 0.015 * (1 - t * t) - rib;
    } else if (s <= 0.64) {
      const t = (s - 0.36) / 0.28;
      xAbs = lerp(wRoof, wBody * 0.99, smoothstep(0, 1, t));
      y = lerp(yRoof, yBelt, t);
    } else {
      const t = (s - 0.64) / 0.36;
      const crease = t < 0.24 ? 0.022 * Math.sin((t / 0.24) * Math.PI) : 0.0;
      const tuck = t > 0.80 ? -0.04 * ((t - 0.80) / 0.20) : 0.0;
      xAbs = wBody * 0.99 + crease + tuck;
      y = lerp(yBelt, ySill, t);
    }

    return [sign * xAbs, y, z];
  };

  const nodeMap = new Map();

  // =========================================================================
  // 1. Chassis_Body_Shell (Sculpted High-Roof Van Body, Livery Stripes, Wheel Wells, Roof Rack, Road Case & Rear Ladder)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const poolBody = createPrimPool(grp, matBodyPaint, "v44_body_shell");
    const poolChassis = createPrimPool(grp, matSlateChassis, "v44_underbody_rack");
    const poolMetal = createPrimPool(grp, matBrushedMetal, "v44_trim_exhaust");
    const poolWood = createPrimPool(grp, matWorkshopWood, "v44_roof_case_sign");

    // Window Opening Cutouts revealing interior cab & guitar workshop!
    const isVanWindowOpen = (uMid, vMid) => {
      const z = -2.80 + uMid * 5.60;
      const s = Math.abs(vMid * 2 - 1);
      // Front Windshield (z in [+1.48, +1.98], s < 0.32)
      if (z > 1.48 && z < 1.98 && s < 0.32) return true;
      // Front Driver & Passenger Door Windows (z in [+0.78, +1.68], s in [0.39, 0.61])
      if (z > 0.78 && z < 1.68 && s > 0.39 && s < 0.61) return true;
      // Side Sliding Workshop Showcase Window on Passenger Side (-X => vMid < 0.5) & Rear Panel Window
      if (z > -1.35 && z < 0.42 && s > 0.40 && s < 0.59 && vMid < 0.5) return true;
      // Twin Rear Barn Door Windows (z in [-2.80, -2.68], s in [0.06, 0.28])
      if (z < -2.69 && s > 0.05 && s < 0.29) return true;
      return false;
    };

    addParametricPatch(
      poolBody,
      116,
      72,
      (u, v) => evalVanSurface(-2.80 + u * 5.60, -1.0 + v * 2.0),
      (u, v, p) => {
        const s = Math.abs(-1.0 + v * 2.0);
        // Ivory High Roof Cap
        if (s < 0.35 && p[1] > 1.94) return colIvory;
        // Copper-Terracotta Signature Workshop Waist Stripe + Jade Pinstripe
        if (p[1] > 1.06 && p[1] < 1.24 && p[2] < 2.2) return colCopper;
        if (p[1] > 1.00 && p[1] <= 1.06 && p[2] < 2.15) return colJade;
        // Lower Sand Rocker Cladding Panel
        if (s > 0.84 || p[1] < 0.56) return colSand;
        return colCream;
      },
      {
        groundY: 0.0,
        flip: true,
        uvScaleU: 5.6,
        uvScaleV: 3.4,
        skipCell: isVanWindowOpen,
      }
    );

    // Underbody chassis pan + structural frame rails + rear axle/diff + wheel-well inner liners
    addParametricPatch(
      poolChassis,
      28,
      14,
      (u, v) => {
        const z = -2.72 + u * 5.44;
        const sSigned = -1.0 + v * 2.0;
        const edge = evalVanSurface(z, sSigned >= 0 ? 1.0 : -1.0);
        return [edge[0] * Math.abs(sSigned), lerp(0.24, edge[1], Math.pow(Math.abs(sSigned), 1.6)), z];
      },
      colDarkSlate,
      { groundY: 0.2, uvScaleU: 5.4, uvScaleV: 1.8 }
    );

    const mbCh = poolChassis.get(4000);
    // Longitudinal frame rails & rear solid axle + differential pumpkin
    for (const sx of [-0.46, 0.46]) {
      mbCh.addBox(sx, 0.27, 0.0, 0.12, 0.12, 5.20, colDarkSlate, { groundY: 0.2 });
    }
    mbCh.addTube([[-0.80, R_TIRE, Z_REAR_AXLE], [0.80, R_TIRE, Z_REAR_AXLE]], 0.045, 10, colDarkSlate, { groundY: 0.3 });
    mbCh.addBox(0.0, R_TIRE, Z_REAR_AXLE, 0.26, 0.26, 0.28, colSlate, { groundY: 0.3 });

    // 4 inner wheel-arch splash liners + rear mudflaps
    for (const sx of [-1, 1]) {
      for (const az of [Z_FRONT_AXLE, Z_REAR_AXLE]) {
        addParametricPatch(
          poolChassis,
          16,
          6,
          (u, v) => {
            const ang = Math.PI * u;
            return [sx * (0.58 + v * 0.36), R_TIRE + Math.sin(ang) * 0.405, az + Math.cos(ang) * 0.41];
          },
          colDarkSlate,
          { groundY: 0.2, flip: sx < 0, uvScaleU: 1.2, uvScaleV: 0.4 }
        );
      }
      // Heavy-duty mudflaps behind rear tires
      mbCh.addBox(sx * 0.84, 0.22, Z_REAR_AXLE - 0.44, 0.28, 0.24, 0.025, colTire, { groundY: 0.18 });
      // Side fender wheel-arch flare moldings + lower running boards
      mbCh.addBox(sx * 0.94, 0.26, 0.10, 0.12, 0.04, 2.38, colSlate, { groundY: 0.22 });
    }

    // Body Details: sliding door rail track, door handles, rear barn-door seam/hinges, exhaust pipe
    const mbMt = poolMetal.get(3500);
    mbCh.addTube([[-0.96, 1.22, -1.52], [-0.96, 1.22, 0.56]], 0.016, 6, colSlate, { groundY: 1.2 });
    for (const sx of [-1, 1]) {
      mbMt.addBox(sx * 0.965, 1.06, 0.92, 0.03, 0.045, 0.15, colChrome, { groundY: 1.0 });
      mbMt.addBox(sx * 0.955, 1.38, -2.74, 0.05, 0.09, 0.07, colChrome, { groundY: 1.3 });
      mbMt.addBox(sx * 0.955, 0.68, -2.74, 0.05, 0.09, 0.07, colChrome, { groundY: 0.6 });
    }
    mbMt.addBox(0.0, 1.22, -2.815, 0.02, 1.54, 0.02, colDarkSlate, { groundY: 0.5 });
    // Rear-left side exit exhaust tailpipe
    mbMt.addTube([[0.52, 0.24, -1.95], [0.58, 0.22, -2.76]], 0.034, 12, colChrome, { groundY: 0.18 });

    // Tubular Steel Roof Rack (strictly <= Y = 2.32m!)
    for (const sx of [-0.68, 0.68]) {
      mbCh.addTube([[sx, 2.13, -2.42], [sx, 2.13, 0.72]], 0.018, 7, colDarkSlate, { groundY: 2.0 });
      for (const lz of [-2.2, -1.2, -0.2, 0.6]) {
        mbCh.addBox(sx, 2.085, lz, 0.05, 0.09, 0.08, colSlate, { groundY: 2.0 });
      }
    }
    for (let rz = -2.35; rz <= 0.65; rz += 0.50) {
      mbCh.addTube([[-0.68, 2.14, rz], [0.68, 2.14, rz]], 0.015, 6, colSlate, { groundY: 2.0 });
    }

    // Strapped Vintage Tweed & Copper Guitar Flight Case + Workshop Roof Vent Hatch + Sculpted Guitar Roof Crest!
    const mbWd = poolWood.get(1800);
    mbWd.addBox(-0.24, 2.22, -1.55, 0.56, 0.15, 1.28, colTweed, { groundY: 2.1 });
    mbMt.addBox(-0.24, 2.22, -1.55, 0.58, 0.03, 1.30, colCopper, { groundY: 2.1 });
    for (const strapZ of [-1.92, -1.18]) {
      mbCh.addBox(-0.24, 2.225, strapZ, 0.60, 0.17, 0.05, colJade, { groundY: 2.1 });
    }
    // Roof vent skylight lid forward of rack
    mbCh.addBox(0.32, 2.13, 0.15, 0.48, 0.07, 0.48, colIvory, { groundY: 2.0 });

    // Sculpted Roof Signboard Blade (low-profile, total height max = 2.31m!)
    mbWd.addBox(0.0, 2.22, 0.62, 1.24, 0.16, 0.08, colJade, { groundY: 2.1 });
    mbMt.addBox(0.0, 2.22, 0.665, 1.16, 0.10, 0.02, colCopper, { groundY: 2.1 });

    // Rear Exterior Steel Access Ladder on Left Rear Door (+X side)
    for (const lx of [0.32, 0.64]) {
      mbCh.addTube([[lx, 0.56, -2.84], [lx, 2.10, -2.76]], 0.014, 6, colDarkSlate, { groundY: 0.5 });
    }
    for (let ry = 0.72; ry <= 1.98; ry += 0.25) {
      mbCh.addTube([[0.32, ry, -2.83 + (ry - 0.56) * 0.04], [0.64, ry, -2.83 + (ry - 0.56) * 0.04]], 0.012, 6, colSlate, { groundY: ry });
    }

    // Side Emblem Plates (Warm Copper & Jade Guitar-Pick Badge)
    for (const sx of [-1, 1]) {
      mbWd.addBox(sx * 0.968, 1.48, -0.50, 0.025, 0.34, 1.72, colJade, { groundY: 1.3 });
      mbMt.addBox(sx * 0.976, 1.48, -0.50, 0.018, 0.26, 1.56, colIvory, { groundY: 1.3 });
      mbWd.addBox(sx * 0.982, 1.48, -0.50, 0.016, 0.16, 1.18, colCopper, { groundY: 1.3 });
    }

    nodeMap.set("Chassis_Body_Shell", scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Cabin_Glazing_Trim (Warm-Amber Tinted Windshield, Door Glass, Showcase Window, Mirrors & Wipers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const poolGlass = createPrimPool(grp, matWarmGlass, "v44_tinted_glazing");
    const poolTrim = createPrimPool(grp, matSlateChassis, "v44_mirror_housings_trim");
    const poolMetal = createPrimPool(grp, matBrushedMetal, "v44_mirror_glass_arms");

    // Front Windshield (z in [+1.46, +2.00], s in [-0.33, +0.33])
    addParametricPatch(
      poolGlass,
      20,
      14,
      (u, v) => {
        const p = evalVanSurface(1.46 + u * 0.54, -0.33 + v * 0.66);
        return [p[0], p[1] - 0.008, p[2]];
      },
      colHalogen,
      { groundY: 1.1, flip: true, uvScaleU: 1.5, uvScaleV: 1.0 }
    );

    // Driver & Passenger Door Windows
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolGlass,
        16,
        10,
        (u, v) => {
          const p = evalVanSurface(0.76 + u * 0.94, sx * (0.38 + v * 0.24));
          return [p[0] - sx * 0.008, p[1], p[2]];
        },
        colHalogen,
        { groundY: 1.1, flip: sx > 0, uvScaleU: 1.2, uvScaleV: 0.6 }
      );
    }

    // Passenger-Side (-X) Workshop Display Window revealing guitars & tweed amps!
    addParametricPatch(
      poolGlass,
      24,
      10,
      (u, v) => {
        const p = evalVanSurface(-1.38 + u * 1.82, -(0.39 + v * 0.21));
        return [p[0] + 0.008, p[1], p[2]];
      },
      colHalogen,
      { groundY: 1.2, flip: false, uvScaleU: 1.8, uvScaleV: 0.6 }
    );

    // Twin Rear Barn Door Windows
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolGlass,
        10,
        8,
        (u, v) => {
          const p = evalVanSurface(-2.79 + u * 0.11, sx * (0.04 + v * 0.26));
          return [p[0], p[1], p[2] + 0.008];
        },
        colHalogen,
        { groundY: 1.2, flip: true, uvScaleU: 0.6, uvScaleV: 0.6 }
      );
    }

    // Dual Wide-Angle Van Wing Mirrors extending to X = ±1.03m exact (widthX = 2.06m!)
    const mbTr = poolTrim.get(1800);
    const mbMt = poolMetal.get(600);
    for (const sx of [-1, 1]) {
      mbTr.addTube([[sx * 0.90, 1.38, 1.48], [sx * 1.00, 1.39, 1.42]], 0.016, 6, colDarkSlate, { groundY: 1.3 });
      mbTr.addTube([[sx * 0.90, 1.26, 1.48], [sx * 1.00, 1.25, 1.42]], 0.016, 6, colDarkSlate, { groundY: 1.2 });
      mbTr.addBox(sx * 0.995, 1.32, 1.39, 0.07, 0.26, 0.12, colSlate, { groundY: 1.2 });
      mbMt.addBox(sx * 0.995, 1.32, 1.325, 0.055, 0.22, 0.012, colChrome, { groundY: 1.2 });
    }

    // Dual Front Windshield Wipers
    mbTr.addTube([[-0.56, 1.27, 2.01], [0.06, 1.44, 1.88]], 0.011, 6, colDarkSlate, { groundY: 1.2 });
    mbTr.addTube([[0.04, 1.27, 2.01], [0.62, 1.44, 1.88]], 0.011, 6, colDarkSlate, { groundY: 1.2 });

    nodeMap.set("Cabin_Glazing_Trim", scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Interior_Seats_Dash (Front Cab Seats/Dash/Wheel + Full Guitar & Tube-Amp Workshop Inside!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const poolWood = createPrimPool(grp, matWorkshopWood, "v44_workshop_bench_guitars_amps");
    const poolSlate = createPrimPool(grp, matSlateChassis, "v44_seats_dash_hardware");
    const poolMetal = createPrimPool(grp, matBrushedMetal, "v44_chrome_controls_strings");
    const poolGlow = createPrimPool(grp, matLightsAmber, "v44_workshop_amber_lamp");

    const mbWd = poolWood.get(6000);
    const mbSl = poolSlate.get(3500);
    const mbMt = poolMetal.get(2500);
    const mbGl = poolGlow.get(600);

    // Hardwood Cargo Floor + Cab Rubber Floor Mat
    mbWd.addBox(0.0, 0.36, -0.95, 1.72, 0.05, 3.30, colParota, { groundY: 0.3 });
    mbSl.addBox(0.0, 0.36, 1.28, 1.66, 0.04, 1.24, colDarkSlate, { groundY: 0.3 });

    // Sculpted Front Driver (+X) & Passenger (-X) Bucket Seats with Copper Bolsters & Headrests
    for (const sx of [-0.46, 0.46]) {
      mbSl.addBox(sx, 0.56, 1.04, 0.44, 0.36, 0.44, colDarkSlate, { groundY: 0.35 });
      mbWd.addBox(sx, 0.78, 1.02, 0.50, 0.14, 0.50, colCopper, { groundY: 0.7 });
      mbWd.addBox(sx, 1.12, 0.80, 0.48, 0.62, 0.14, colCopper, { groundY: 0.8 });
      mbSl.addBox(sx, 1.50, 0.78, 0.28, 0.18, 0.12, colSlate, { groundY: 1.4 });
    }

    // Dashboard, Instrument Cluster, Steering Wheel & Gear Shifter
    mbSl.addBox(0.0, 1.04, 1.64, 1.64, 0.34, 0.46, colDarkSlate, { groundY: 0.8 });
    mbGl.addBox(0.46, 1.14, 1.44, 0.34, 0.12, 0.03, colAmber, { groundY: 1.1, aoStrength: 0.02 });
    mbSl.addTube([[0.46, 1.04, 1.56], [0.46, 1.15, 1.24]], 0.030, 8, colDarkSlate, { groundY: 1.0 });
    const swPts = Array.from({ length: 19 }, (_, k) => {
      const a = (TAU * k) / 18;
      return [0.46 + 0.165 * Math.cos(a), 1.15 + 0.165 * Math.sin(a) * 0.90, 1.24 - 0.165 * Math.sin(a) * 0.42];
    });
    mbMt.addTube(swPts, 0.017, 7, colSlate, { groundY: 1.0 });
    for (const spA of [0.0, Math.PI, -Math.PI * 0.5]) {
      mbMt.addTube([[0.46, 1.15, 1.24], [0.46 + 0.16 * Math.cos(spA), 1.15 + 0.16 * Math.sin(spA) * 0.90, 1.24 - 0.16 * Math.sin(spA) * 0.42]], 0.012, 6, colChrome, { groundY: 1.0 });
    }
    mbSl.addTube([[0.0, 0.80, 1.44], [0.0, 1.00, 1.38]], 0.016, 6, colChrome, { groundY: 0.8 });

    // Parota Luthier Workbench along Left (+X) Cargo Wall
    mbWd.addBox(0.56, 0.84, -1.00, 0.56, 0.08, 2.30, colSpruce, { groundY: 0.8 });
    mbSl.addBox(0.56, 0.60, -1.00, 0.52, 0.46, 2.22, colDarkSlate, { groundY: 0.35 });
    // Bench vise + glowing amber repair lamp
    mbMt.addBox(0.34, 0.94, -0.35, 0.14, 0.14, 0.18, colChrome, { groundY: 0.85 });
    mbMt.addTube([[0.72, 0.88, -0.80], [0.68, 1.36, -0.80], [0.46, 1.32, -0.80]], 0.012, 6, colChrome, { groundY: 0.85 });
    mbGl.addSphere(0.46, 1.29, -0.80, 0.06, 0.05, 0.06, 6, 8, colAmber, { groundY: 1.2, aoStrength: 0.02 });

    // 4 Sculpted Upright Guitars on Interior Display Rack facing -X showcase window!
    const guitarSpecs = [
      { x: 0.66, z: -0.22, body: colCopper, neck: colParota },
      { x: 0.66, z: -0.78, body: colSpruce, neck: colParota },
      { x: 0.66, z: -1.36, body: colJade, neck: colParota },
      { x: 0.66, z: -1.92, body: colCream, neck: colParota },
    ];
    for (const g of guitarSpecs) {
      // Sculpted lower bout + upper bout + waist + neck + headstock + soundhole/bridge facing -X
      mbWd.addSphere(g.x - 0.04, 1.18, g.z, 0.055, 0.18, 0.18, 8, 12, g.body, { groundY: 1.0 });
      mbWd.addSphere(g.x - 0.04, 1.40, g.z, 0.050, 0.14, 0.14, 8, 10, g.body, { groundY: 1.2 });
      mbSl.addSphere(g.x - 0.092, 1.36, g.z, 0.010, 0.045, 0.045, 6, 8, colDarkSlate, { groundY: 1.2 });
      mbWd.addBox(g.x - 0.04, 1.66, g.z, 0.035, 0.42, 0.055, g.neck, { groundY: 1.4 });
      mbWd.addBox(g.x - 0.05, 1.90, g.z, 0.03, 0.11, 0.08, colDarkSlate, { groundY: 1.8 });
      mbMt.addBox(g.x - 0.095, 1.38, g.z, 0.012, 0.56, 0.025, colChrome, { groundY: 1.1 });
    }

    // Two Vintage Tweed & Jade Guitar Tube Amps strapped on Right (-X) Cargo Side!
    for (const [az, bodyCol] of [[-0.55, colTweed], [-1.45, colJade]]) {
      mbWd.addBox(-0.46, 0.66, az, 0.34, 0.56, 0.68, bodyCol, { groundY: 0.35 });
      mbSl.addBox(-0.285, 0.62, az, 0.025, 0.38, 0.58, colSand, { groundY: 0.4 });
      mbMt.addBox(-0.29, 0.87, az, 0.02, 0.09, 0.58, colCopper, { groundY: 0.8 });
      mbGl.addBox(-0.28, 0.87, az - 0.18, 0.018, 0.03, 0.03, colAmber, { groundY: 0.8, aoStrength: 0.02 });
      // Horizontal brass control knobs extending toward +X aisle
      for (let k = -2; k <= 2; k++) {
        mbMt.addTube([[-0.28, 0.87, az + k * 0.08], [-0.25, 0.87, az + k * 0.08]], 0.016, 8, colChrome, { groundY: 0.8 });
      }
      // Top carry handle
      mbSl.addBox(-0.46, 0.96, az, 0.05, 0.04, 0.22, colDarkSlate, { groundY: 0.9 });
    }

    // Stacked 2x12 Speaker Extension Cabinet near Rear Doors with X-facing driver rims
    mbSl.addBox(-0.46, 0.58, -2.26, 0.38, 0.44, 0.62, colDarkSlate, { groundY: 0.35 });
    for (const spZ of [-2.40, -2.12]) {
      const conePts = Array.from({ length: 13 }, (_, k) => {
        const a = (TAU * k) / 12;
        return [-0.265, 0.58 + 0.115 * Math.sin(a), spZ + 0.115 * Math.cos(a)];
      });
      mbMt.addTube(conePts, 0.014, 6, colChrome, { groundY: 0.45 });
    }

    nodeMap.set("Interior_Seats_Dash", scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  // =========================================================================
  // 4..7. WheelFL / WheelFR / WheelRL / WheelRR (16" Heavy-Duty Commercial Van Tires at Y = 0.0000 m + Brake Rotors!)
  // =========================================================================
  const buildVanWheel = (nodeName, wx, wz, isLeft) => {
    const grp = scene.createMeshGroup(nodeName);
    const poolTire = createPrimPool(grp, matSlateChassis, `${nodeName}_tire`);
    const poolRim = createPrimPool(grp, matBrushedMetal, `${nodeName}_rim_rotor`);
    const poolPaint = createPrimPool(grp, matBodyPaint, `${nodeName}_caliper_cap`);

    const dir = isLeft ? 1 : -1;
    const wHalf = 0.125;

    // 48-segment X-lathed radial commercial tire (48 % 4 == 0 => exact bottom vertex at Y = 0.0000!)
    const tireProfRaw = [
      [-wHalf * 0.84, 0.215],
      [-wHalf * 0.98, 0.275],
      [-wHalf * 0.95, 0.348],
      [-wHalf * 0.72, R_TIRE],
      [-wHalf * 0.26, R_TIRE],
      [-wHalf * 0.20, R_TIRE - 0.009],
      [-wHalf * 0.14, R_TIRE],
      [wHalf * 0.14, R_TIRE],
      [wHalf * 0.20, R_TIRE - 0.009],
      [wHalf * 0.26, R_TIRE],
      [wHalf * 0.72, R_TIRE],
      [wHalf * 0.95, 0.348],
      [wHalf * 0.98, 0.275],
      [wHalf * 0.84, 0.215],
    ];
    const tireProf = dir > 0 ? tireProfRaw : tireProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(poolTire, wx, R_TIRE, wz, tireProf, 48, colTire, { aoStrength: 0.20 });

    // Sculpted Tire Shoulder Tread Blocks all around circumference
    const mbTr = poolTire.get(2400);
    for (let tb = 0; tb < 28; tb++) {
      const a = (TAU * tb) / 28;
      const ty = R_TIRE + (R_TIRE - 0.012) * Math.sin(a);
      const tz = wz + (R_TIRE - 0.012) * Math.cos(a);
      for (const sx of [-0.072, 0.072]) {
        mbTr.addBox(wx + sx, ty, tz, 0.042, 0.018, 0.042, colDarkSlate, { groundY: 0.0 });
      }
    }

    // Steel Dish Wheel Rim + 6 Lug Nuts + Copper Center Hubcap
    const rimProfRaw = [
      [-wHalf * 0.78, 0.208],
      [-wHalf * 0.78, 0.220],
      [wHalf * 0.78, 0.220],
      [wHalf * 0.86, 0.224],
      [wHalf * 0.86, 0.204],
      [wHalf * 0.48, 0.176],
      [wHalf * 0.32, 0.072],
      [wHalf * 0.64, 0.068],
      [wHalf * 0.74, 0.032],
      [wHalf * 0.74, 0.0],
    ];
    const rimProf = dir > 0 ? rimProfRaw : rimProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(poolRim, wx, R_TIRE, wz, rimProf, 36, (_s, rAvg) => (rAvg < 0.08 ? colCopper : colChrome));

    const mbRm = poolRim.get(2000);
    const mbPt = poolPaint.get(600);
    // 8 Vent Slots + 6 Chrome Lug Nuts
    for (let v = 0; v < 8; v++) {
      const a = (TAU * v) / 8;
      mbTr.addBox(wx + dir * 0.056, R_TIRE + 0.145 * Math.sin(a), wz + 0.145 * Math.cos(a), 0.016, 0.036, 0.052, colDarkSlate, { groundY: 0.2 });
    }
    for (let lg = 0; lg < 6; lg++) {
      const a = (TAU * lg) / 6;
      mbRm.addSphere(wx + dir * 0.086, R_TIRE + 0.084 * Math.sin(a), wz + 0.084 * Math.cos(a), 0.014, 0.012, 0.012, 6, 8, colChrome, { groundY: 0.2 });
    }

    // Ventilated Disc Brake Rotor + Copper-Terracotta Brake Caliper
    addLatheX(poolRim, wx - dir * 0.030, R_TIRE, wz, [[-0.024, 0.06], [-0.024, 0.165], [0.008, 0.165], [0.008, 0.06]], 24, colSlate);
    mbPt.addBox(wx - dir * 0.022, R_TIRE + 0.095, wz + (wz > 0 ? -0.105 : 0.105), 0.065, 0.11, 0.075, colCopper, { groundY: 0.3 });

    nodeMap.set(
      nodeName,
      scene.addNode({
        name: nodeName,
        mesh: grp.index,
        extras: { axleCenter: [wx, R_TIRE, wz] },
      })
    );
  };

  buildVanWheel("WheelFL", X_TRACK_HALF, Z_FRONT_AXLE, true);
  buildVanWheel("WheelFR", -X_TRACK_HALF, Z_FRONT_AXLE, false);
  buildVanWheel("WheelRL", X_TRACK_HALF, Z_REAR_AXLE, true);
  buildVanWheel("WheelRR", -X_TRACK_HALF, Z_REAR_AXLE, false);

  // =========================================================================
  // 8. Headlights_Taillights_Bumper (Front/Rear Molded Step Bumpers, Grille, Projector Lamps, Vertical Taillights & Markers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const poolSlate = createPrimPool(grp, matSlateChassis, "v44_bumpers_grille");
    const poolMetal = createPrimPool(grp, matBrushedMetal, "v44_bezels_emblem");
    const poolGlow = createPrimPool(grp, matLightsAmber, "v44_head_tail_markers");

    const mbSl = poolSlate.get(3500);
    const mbMt = poolMetal.get(2500);
    const mbGl = poolGlow.get(3500);

    // Sculpted Front Molded Bumper (Z frontmost = +2.875m!) + Lower Air Dam + Tow Hook
    mbSl.addBox(0.0, 0.44, 2.79, 1.88, 0.30, 0.17, colSlate, { groundY: 0.28 });
    mbSl.addBox(0.0, 0.32, 2.815, 1.48, 0.10, 0.11, colDarkSlate, { groundY: 0.25 });
    mbMt.addBox(0.0, 0.42, 2.872, 0.32, 0.15, 0.016, colIvory, { groundY: 0.35 });
    mbMt.addBox(0.56, 0.32, 2.86, 0.06, 0.06, 0.05, colCopper, { groundY: 0.28 });

    // Front Radiator Grille with Chrome Slats & Jade/Copper Crest Emblem
    mbSl.addBox(0.0, 0.80, 2.75, 1.12, 0.36, 0.08, colDarkSlate, { groundY: 0.6 });
    for (let gy = 0.68; gy <= 0.92; gy += 0.08) {
      mbMt.addBox(0.0, gy, 2.79, 1.06, 0.025, 0.03, colChrome, { groundY: gy });
    }
    mbMt.addTube([[0.0, 0.80, 2.785], [0.0, 0.80, 2.815]], 0.078, 16, colJade, { groundY: 0.75 });
    mbMt.addBox(0.0, 0.80, 2.82, 0.07, 0.07, 0.016, colCopper, { groundY: 0.75 });

    // Dual Front Headlight Housings (Twin Warm-Halogen Projectors + Amber Corner DRL Bar + Fog Lamps!)
    for (const sx of [-1, 1]) {
      mbSl.addBox(sx * 0.70, 0.84, 2.72, 0.32, 0.24, 0.10, colDarkSlate, { groundY: 0.7 });
      mbMt.addBox(sx * 0.70, 0.84, 2.755, 0.28, 0.20, 0.04, colChrome, { groundY: 0.7 });
      mbGl.addSphere(sx * 0.64, 0.86, 2.78, 0.068, 0.062, 0.028, 8, 12, colHalogen, { groundY: 0.8, aoStrength: 0.01 });
      mbGl.addSphere(sx * 0.77, 0.86, 2.78, 0.056, 0.052, 0.025, 8, 10, colHalogen, { groundY: 0.8, aoStrength: 0.01 });
      mbGl.addBox(sx * 0.70, 0.76, 2.785, 0.24, 0.036, 0.022, colAmber, { groundY: 0.7, aoStrength: 0.01 });
      // Z-facing bumper fog lamps recessed flush inside Z <= 2.875m
      mbSl.addTube([[sx * 0.72, 0.44, 2.81], [sx * 0.72, 0.44, 2.86]], 0.056, 12, colDarkSlate, { groundY: 0.4 });
      mbGl.addSphere(sx * 0.72, 0.44, 2.855, 0.044, 0.044, 0.018, 8, 10, colAmber, { groundY: 0.4, aoStrength: 0.01 });
    }

    // 5 Warm-Amber Roof Clearance Marker Lights across Cab Brow
    for (let m = -2; m <= 2; m++) {
      mbGl.addBox(m * 0.28, 1.99, 1.46, 0.07, 0.028, 0.045, colAmber, { groundY: 1.9, aoStrength: 0.01 });
    }

    // Rear Heavy-Duty Step Bumper (Z rearmost = -2.875m!) + Hitch Receiver + Plate Lights
    mbSl.addBox(0.0, 0.42, -2.80, 1.88, 0.22, 0.15, colSlate, { groundY: 0.3 });
    mbMt.addBox(0.0, 0.535, -2.80, 1.40, 0.02, 0.14, colChrome, { groundY: 0.5 });
    mbSl.addBox(0.0, 0.30, -2.835, 0.12, 0.10, 0.08, colDarkSlate, { groundY: 0.25 });
    mbMt.addBox(0.0, 0.88, -2.815, 0.32, 0.15, 0.016, colIvory, { groundY: 0.8 });

    // Tall Vertical Van Taillight Clusters on Rear D-Pillars (Brake Ruby + Turn Amber + Reverse Warm White)
    for (const sx of [-1, 1]) {
      mbSl.addBox(sx * 0.88, 0.96, -2.79, 0.12, 0.56, 0.09, colDarkSlate, { groundY: 0.7 });
      mbGl.addBox(sx * 0.88, 1.12, -2.835, 0.09, 0.18, 0.025, colRuby, { groundY: 1.0, aoStrength: 0.01 });
      mbGl.addBox(sx * 0.88, 0.94, -2.835, 0.09, 0.12, 0.025, colAmber, { groundY: 0.9, aoStrength: 0.01 });
      mbGl.addBox(sx * 0.88, 0.78, -2.835, 0.09, 0.11, 0.025, colHalogen, { groundY: 0.7, aoStrength: 0.01 });
      // Side amber fender clearance markers
      mbGl.addBox(sx * 0.962, 0.58, 2.38, 0.018, 0.036, 0.09, colAmber, { groundY: 0.5, aoStrength: 0.01 });
      mbGl.addBox(sx * 0.962, 0.58, -2.28, 0.018, 0.036, 0.09, colRuby, { groundY: 0.5, aoStrength: 0.01 });
    }

    nodeMap.set("Headlights_Taillights_Bumper", scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  // Root & requiredParts assembly (do NOT duplicate root!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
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

buildV44();
