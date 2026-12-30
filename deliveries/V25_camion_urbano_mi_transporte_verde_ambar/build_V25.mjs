#!/usr/bin/env node
/**
 * Wave-5 Vehicle Shard Builder: V25
 * Camion Urbano Mi Transporte Verde Ambar (Guadalajara Urban Transit Bus)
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
const SHARD_ID = "V25";
const BUILDER_NAME = "build_V25.mjs";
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
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.65, 0.18, 1.0), 0.34, 1.04);
      mb.addVertex(cx + xo0, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, s / profile.length, shadeColor(baseCol, f));
    }
    const start1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.65, 0.18, 1.0), 0.34, 1.04);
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

function addCylX(pool, cx, cy, cz, r, widthX, segs, rgba, opts = {}) {
  const hw = widthX * 0.5;
  const prof = opts.capEnds === false
    ? [[-hw, r], [hw, r]]
    : [[-hw, 0], [-hw, r], [hw, r], [hw, 0]];
  addLatheX(pool, cx, cy, cz, prof, segs, rgba, opts);
}

function addBoxRotatedZ(pool, cx, cy, cz, sx, sy, sz, rotX, rgba, opts = {}) {
  const mb = pool.get(32);
  const c = Math.cos(rotX);
  const s = Math.sin(rotX);
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const xf = (lx, ly, lz) => [cx + lx, cy + ly * c - lz * s, cz + ly * s + lz * c];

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

function addWheelWellArch(pool, sideSign, zCenter, rArch, depthX, yBottom, yTop, rgba) {
  const xOuter = sideSign * 1.258;
  const xInner = sideSign * (1.258 - depthX);
  const segs = 22;
  const mb = pool.get((segs + 1) * 6);
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI * (i / segs);
    const z = zCenter + Math.cos(a) * rArch;
    const y = Math.min(yTop, yBottom + Math.sin(a) * rArch);
    const nz = -Math.cos(a);
    const ny = -Math.sin(a);
    mb.addVertex(xOuter, y, z, 0, ny, nz, i / segs, 0, shadeColor(rgba, 0.72));
    mb.addVertex(xInner, y, z, 0, ny, nz, i / segs, 1, shadeColor(rgba, 0.56));
  }
  for (let i = 0; i < segs; i++) {
    const a = mb.vertexCount - (segs + 1) * 2 + i * 2;
    const b = a + 1;
    const c = a + 3;
    const d = a + 2;
    if (sideSign > 0) mb.addQuad(a, d, c, b);
    else mb.addQuad(a, b, c, d);
  }
  // Inner vertical backing bulkhead
  const backX = xInner;
  mb.addBox(backX, yBottom + rArch * 0.48, zCenter, 0.03, rArch * 1.02, rArch * 2.02, shadeColor(rgba, 0.62));
}

function buildBusWheel(grp, sideSign, isDual, zPos, rTire, matTire, matMetal, matBrake, colors) {
  const tirePool = createPrimPool(grp, matTire, "tire", 46000);
  const metalPool = createPrimPool(grp, matMetal, "rim", 46000);
  const brakePool = createPrimPool(grp, matBrake, "brake", 46000);

  const cTire = colors.charcoal;
  const cTread = shadeColor(colors.charcoal, 0.76);
  const cRim = colors.cream;
  const cSteel = [0.58, 0.56, 0.53, 1.0];
  const cAmber = colors.amber;
  const cRotor = [0.42, 0.39, 0.36, 1.0];
  const cCaliper = colors.red;
  const yCenter = rTire;

  const tireOffsets = isDual
    ? [sideSign * 0.77, sideSign * 1.07]
    : [sideSign * 1.05];

  const halfW = 0.135;
  const rRim = 0.295;
  const rBead = 0.312;
  const rSide = 0.42;
  const rShoulder = 0.492;
  const rTread = rTire;

  const tireSegs = 40;
  for (const xOff of tireOffsets) {
    // Detailed curved tire carcass profile (rests cleanly at y = 0.000)
    const profile = [
      [-halfW * 0.86, rRim],
      [-halfW * 0.94, rBead],
      [-halfW * 1.02, rSide],
      [-halfW * 0.96, rShoulder],
      [-halfW * 0.76, rTread],
      [-halfW * 0.25, rTread],
      [halfW * 0.25, rTread],
      [halfW * 0.76, rTread],
      [halfW * 0.96, rShoulder],
      [halfW * 1.02, rSide],
      [halfW * 0.94, rBead],
      [halfW * 0.86, rRim],
      [-halfW * 0.86, rRim],
    ];
    addLatheX(tirePool, xOff, yCenter, zPos, profile, tireSegs, (_s, r) => {
      if (r >= rShoulder) return cTread;
      if (r < rBead + 0.03) return shadeColor(cTire, 0.88);
      return cTire;
    }, { aoStrength: 0.26 });

    // Sculpted circumferential tread blocks (3 ribs x 32 lugs)
    const nLugs = 32;
    const ribZs = [-0.072, 0.0, 0.072];
    for (let i = 0; i < nLugs; i++) {
      const ang = (TAU * i) / nLugs;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const lugY = yCenter + (rTread - 0.006) * sa;
      const lugZ = zPos + (rTread - 0.006) * ca;
      for (let ri = 0; ri < ribZs.length; ri++) {
        const rx = xOff + ribZs[ri];
        const phaseShift = ri === 1 ? 0.005 : 0.0;
        addBoxRotatedZ(tirePool, rx, lugY, lugZ, 0.052, 0.058 + phaseShift, 0.012, -ang, shadeColor(cTread, 0.92), { aoStrength: 0.22 });
      }
    }
  }

  // Rim / deep-dish bus wheel assembly
  const outerRimX = isDual ? sideSign * 1.07 : sideSign * 1.05;
  const s = sideSign;
  const rimProfile = isDual
    ? [
        [s * -0.42, rRim],
        [s * 0.14, rRim],
        [s * 0.14, rRim - 0.025],
        [s * -0.02, rRim - 0.04],
        [s * -0.05, 0.18],
        [s * -0.01, 0.14],
        [s * 0.02, 0.08],
        [s * 0.02, 0.0],
      ]
    : [
        [s * -0.14, rRim],
        [s * 0.12, rRim],
        [s * 0.12, rRim - 0.026],
        [s * 0.06, rRim - 0.045],
        [s * 0.085, 0.17],
        [s * 0.105, 0.12],
        [s * 0.105, 0.0],
      ];
  addLatheX(metalPool, outerRimX, yCenter, zPos, rimProfile, 32, (_idx, r) => {
    if (r > rRim - 0.04) return cSteel;
    if (r < 0.09) return shadeColor(cAmber, 0.92);
    return shadeColor(cRim, 0.88);
  }, { aoStrength: 0.20, flip: s < 0 });

  // Outer hub ring & 10 bus lug nuts
  const lugX = isDual ? sideSign * 1.02 : sideSign * 1.135;
  const lugR = 0.195;
  for (let i = 0; i < 10; i++) {
    const ang = (TAU * i) / 10;
    const ly = yCenter + lugR * Math.sin(ang);
    const lz = zPos + lugR * Math.cos(ang);
    addCylX(metalPool, lugX, ly, lz, 0.017, 0.042, 6, cSteel, { aoStrength: 0.15 });
  }
  // Cooling hand-holes (visual raised oval pads)
  for (let i = 0; i < 8; i++) {
    const ang = (TAU * i) / 8 + 0.2;
    const hy = yCenter + 0.238 * Math.sin(ang);
    const hz = zPos + 0.238 * Math.cos(ang);
    addCylX(brakePool, lugX - sideSign * 0.015, hy, hz, 0.024, 0.025, 8, cTire, { aoStrength: 0.15 });
  }

  // Axle hub cap
  addCylX(metalPool, lugX + sideSign * 0.018, yCenter, zPos, 0.088, 0.065, 16, cSteel, { aoStrength: 0.18 });
  addCylX(metalPool, lugX + sideSign * 0.052, yCenter, zPos, 0.062, 0.018, 14, cAmber, { aoStrength: 0.14 });

  // Brake rotor & caliper inboard of wheel
  const rotorX = isDual ? sideSign * 0.62 : sideSign * 0.88;
  addCylX(brakePool, rotorX, yCenter, zPos, 0.225, 0.036, 28, cRotor, { aoStrength: 0.22 });
  addCylX(brakePool, rotorX, yCenter, zPos, 0.135, 0.062, 20, shadeColor(cRotor, 0.72), { aoStrength: 0.20 });
  // Brake caliper block
  const calMb = brakePool.get(32);
  calMb.addBox(rotorX, yCenter + 0.06, zPos - 0.195, 0.088, 0.175, 0.105, cCaliper, { aoStrength: 0.22 });

  // Inner tire spacer ring on dual rear wheel
  if (isDual) {
    addCylX(metalPool, sideSign * 0.92, yCenter, zPos, 0.30, 0.08, 28, cSteel, { capEnds: false, aoStrength: 0.25 });
  }
}

function buildV25() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V25_Camion_Urbano_Mi_Transporte_Verde_Ambar");

  // Palette from WORK_QUEUE.json (strictly warm Zero-Blue OLED)
  const colCream = hexToLinear("#E8E5DF");
  const colOrange = hexToLinear("#FF6B00");
  const colGreen = hexToLinear("#2D6A4F");
  const colCharcoal = hexToLinear("#2A2826");
  const colAmber = hexToLinear("#D8914E");
  const colRed = hexToLinear("#B83B28");
  const colWarmLed = hexToLinear("#FFB74D");
  const colHeadlamp = hexToLinear("#FFF1D6");
  const colGlass = hexToLinear("#2A2520", 0.56);
  const colGlassSolid = hexToLinear("#1E1A16", 0.96);
  const colSteel = hexToLinear("#B8B2A6");

  const colors = {
    cream: colCream,
    orange: colOrange,
    green: colGreen,
    charcoal: colCharcoal,
    amber: colAmber,
    red: colRed,
    warmLed: colWarmLed,
    headlamp: colHeadlamp,
    steel: colSteel,
  };

  // Materials
  const matBodyPaint = scene.addMaterial("Pintura_Mi_Transporte_Verde_Ambar", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.34,
    doubleSided: true,
  });
  const matDarkTrim = scene.addMaterial("Chasis_Hule_Negro_Mate", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Acero_Inoxidable_Y_Rines", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
    doubleSided: true,
  });
  const matGlass = scene.addMaterial("Cristal_Polarizado_Humo_Calido", {
    baseColorFactor: [1, 1, 1, 0.58],
    metallicFactor: 0.15,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matInterior = scene.addMaterial("Interior_Asientos_Y_Tablero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matTireRubber = scene.addMaterial("Llanta_Caucho_Urbano", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
    doubleSided: true,
  });
  const matBrakeMetal = scene.addMaterial("Freno_Disco_Calzado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.36,
    doubleSided: true,
  });
  const matEmissiveWarm = scene.addMaterial("Led_Ambar_Calido_OLED", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.58, 0.16],
    doubleSided: true,
  });
  const matEmissiveHead = scene.addMaterial("Faros_Blanco_Calido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.1,
    roughnessFactor: 0.12,
    emissiveFactor: [1.0, 0.88, 0.64],
    doubleSided: true,
  });
  const matEmissiveRed = scene.addMaterial("Calaveras_Rojo_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.22,
    emissiveFactor: [0.82, 0.18, 0.10],
    doubleSided: true,
  });

  // Bus key dimensions (matching WORK_QUEUE.json 2.55 x 3.15 x 10.80 m)
  const W = 2.55;
  const HW = W * 0.5; // 1.275
  const Z_FRONT = 5.40;
  const Z_REAR = -5.40;
  const Z_AXLE_F = 2.85;
  const Z_AXLE_R = -2.70;
  const R_TIRE = 0.52;
  const Y_SKIRT = 0.34;
  const Y_BELT = 1.28;
  const Y_WIN_TOP = 2.38;
  const Y_ROOF_EDGE = 2.74;
  const Y_ROOF_CROWN = 2.94;
  const Y_HVAC_TOP = 3.15;

  // Helper: authentic Mi Transporte Verde-Ambar side livery color
  function evalSideLiveryColor(xAbs, y, z) {
    if (y < Y_SKIRT + 0.10) return colCharcoal;
    // Sweeping dynamic diagonal band near front & rear
    const wave = 0.26 * Math.sin(((z + 5.4) / 10.8) * Math.PI * 1.15 - 0.3);
    const greenTop = Y_SKIRT + 0.42 + smoothstep(-2.6, 4.4, z) * 0.22 + wave * 0.45;
    const amberBandY = greenTop + 0.11;
    const orangeStripeY = amberBandY + 0.085;
    if (y < greenTop) return colGreen;
    if (y < amberBandY) return colAmber;
    if (y < orangeStripeY) return colOrange;
    if (y > Y_WIN_TOP + 0.02 && y < Y_WIN_TOP + 0.18) return colGreen;
    if (y >= Y_WIN_TOP + 0.18 && y < Y_WIN_TOP + 0.24) return colAmber;
    return colCream;
  }

  function isWheelCutout(z, y) {
    const rCut = 0.62;
    const dF = Math.hypot(z - Z_AXLE_F, y - (R_TIRE - 0.02));
    const dR = Math.hypot(z - Z_AXLE_R, y - (R_TIRE - 0.02));
    return dF < rCut || dR < rCut;
  }

  function isWindowOpening(z, y) {
    if (y < Y_BELT + 0.04 || y > Y_WIN_TOP - 0.04) return false;
    // 6 side window bays along the bus
    const bays = [
      [-4.85, -3.55],
      [-3.38, -2.02],
      [-1.85, -0.45],
      [-0.28, 1.12],
      [1.29, 2.68],
      [2.85, 4.32],
    ];
    for (const [z0, z1] of bays) {
      if (z > z0 && z < z1) return true;
    }
    return false;
  }

  function isDoorOpening(sideSign, z, y) {
    if (sideSign > 0) return false; // Doors on curb (-X) side
    if (y < Y_SKIRT + 0.03 || y > Y_WIN_TOP - 0.02) return false;
    // Front double boarding door & rear alighting door
    if (z > 3.65 && z < 4.78) return true;
    if (z > -2.15 && z < -1.05) return true;
    return false;
  }

  // =========================================================================
  // 1. Chassis_Body_Shell
  // =========================================================================
  const grpBody = scene.createMeshGroup("Chassis_Body_Shell");
  const bodyPaintPool = createPrimPool(grpBody, matBodyPaint, "body_paint", 46000);
  const bodyDarkPool = createPrimPool(grpBody, matDarkTrim, "body_dark", 46000);
  const bodyMetalPool = createPrimPool(grpBody, matMetal, "body_metal", 46000);

  // Side lower & upper body skins (left -X and right +X)
  for (const sideSign of [-1, 1]) {
    const flip = sideSign < 0;
    addParametricPatch(
      bodyPaintPool,
      54,
      20,
      (u, v) => {
        const z = lerp(Z_REAR + 0.16, Z_FRONT - 0.18, u);
        const y = lerp(Y_SKIRT, Y_ROOF_EDGE, v);
        // Subtle bus tumblehome near roof & slight taper at front/rear corners
        const endTaper = (1.0 - smoothstep(-5.24, -4.65, z)) * 0.055 + smoothstep(4.65, 5.22, z) * 0.065;
        const tumble = Math.pow(clamp((y - Y_BELT) / (Y_ROOF_EDGE - Y_BELT), 0, 1), 1.8) * 0.048;
        const x = sideSign * (HW - endTaper - tumble);
        return [x, y, z];
      },
      (_u, _v, p) => evalSideLiveryColor(Math.abs(p[0]), p[1], p[2]),
      {
        flip,
        aoStrength: 0.28,
        skipCell: (uMid, vMid) => {
          const z = lerp(Z_REAR + 0.16, Z_FRONT - 0.18, uMid);
          const y = lerp(Y_SKIRT, Y_ROOF_EDGE, vMid);
          if (isWheelCutout(z, y)) return true;
          if (isDoorOpening(sideSign, z, y)) return true;
          if (isWindowOpening(z, y)) return true;
          return false;
        },
      }
    );

    // Sculpted inner dark wheel-well arch liners
    addWheelWellArch(bodyDarkPool, sideSign, Z_AXLE_F, 0.61, 0.42, 0.34, 1.15, colCharcoal);
    addWheelWellArch(bodyDarkPool, sideSign, Z_AXLE_R, 0.61, 0.58, 0.34, 1.15, colCharcoal);

    // Wheel-arch flared rubber eyebrow lips
    const archSegs = 20;
    for (const zAxle of [Z_AXLE_F, Z_AXLE_R]) {
      const mbLip = bodyDarkPool.get(archSegs * 8);
      for (let i = 0; i < archSegs; i++) {
        const a0 = Math.PI * (i / archSegs);
        const a1 = Math.PI * ((i + 1) / archSegs);
        const am = (a0 + a1) * 0.5;
        const zM = zAxle + Math.cos(am) * 0.625;
        const yM = R_TIRE - 0.02 + Math.sin(am) * 0.625;
        if (yM < Y_SKIRT + 0.02) continue;
        addBoxRotatedZ(bodyDarkPool, sideSign * (HW - 0.005), yM, zM, 0.045, 0.055, 0.11, -am + Math.PI * 0.5, colCharcoal, { aoStrength: 0.22 });
      }
    }

    // Side rub-rail bumper strip along lower beltline
    const mbRail = bodyDarkPool.get(256);
    mbRail.addBox(sideSign * (HW - 0.015), Y_SKIRT + 0.36, 0.05, 0.045, 0.085, 4.15, colCharcoal, { aoStrength: 0.26 });
    mbRail.addBox(sideSign * (HW - 0.015), Y_SKIRT + 0.36, -4.18, 0.045, 0.085, 1.72, colCharcoal, { aoStrength: 0.26 });
    mbRail.addBox(sideSign * (HW - 0.015), Y_SKIRT + 0.36, 4.98, 0.045, 0.085, 0.42, colCharcoal, { aoStrength: 0.26 });

    // Side rain gutter & drip rail above windows
    mbRail.addBox(sideSign * (HW - 0.045), Y_ROOF_EDGE - 0.03, 0.0, 0.045, 0.04, 10.32, colCharcoal, { aoStrength: 0.22 });
  }

  // Sculpted curved roof crown spanning Z_REAR..Z_FRONT
  addParametricPatch(
    bodyPaintPool,
    24,
    36,
    (u, v) => {
      const z = lerp(Z_REAR + 0.14, Z_FRONT - 0.14, v);
      const t = u * 2 - 1; // -1..+1 across X
      const endDrop = Math.pow(Math.max(0, Math.abs(z) - 4.55) / 0.85, 2) * 0.095;
      const endTaper = Math.pow(Math.max(0, Math.abs(z) - 4.6) / 0.8, 2) * 0.075;
      const x = t * (HW - 0.048 - endTaper);
      const y = Y_ROOF_EDGE + (1.0 - t * t) * (Y_ROOF_CROWN - Y_ROOF_EDGE) - endDrop;
      return [x, y, z];
    },
    (u, _v, p) => {
      if (Math.abs(u - 0.5) > 0.44) return colGreen;
      return shadeColor(colCream, 0.98 + 0.03 * (p[1] - Y_ROOF_EDGE));
    },
    { flip: true, aoStrength: 0.16 }
  );

  // Curved front nose / mask (below windshield)
  addParametricPatch(
    bodyPaintPool,
    20,
    12,
    (u, v) => {
      const t = u * 2 - 1;
      const y = lerp(Y_SKIRT + 0.06, Y_BELT + 0.05, v);
      const curveZ = (1.0 - t * t) * 0.16;
      const slopeZ = -smoothstep(0.65, 1.0, v) * 0.05;
      const x = t * (HW - 0.065);
      const z = Z_FRONT - 0.19 + curveZ + slopeZ;
      return [x, y, z];
    },
    (_u, _v, p) => {
      if (p[1] < Y_SKIRT + 0.44) return colCharcoal;
      if (p[1] < Y_SKIRT + 0.68) return colGreen;
      if (p[1] < Y_SKIRT + 0.78) return colAmber;
      if (p[1] < Y_SKIRT + 0.85) return colOrange;
      return colCream;
    },
    { flip: false, aoStrength: 0.28 }
  );

  // Curved front roof brow / destination header
  addParametricPatch(
    bodyPaintPool,
    20,
    8,
    (u, v) => {
      const t = u * 2 - 1;
      const y = lerp(Y_WIN_TOP - 0.02, Y_ROOF_EDGE + 0.08, v);
      const curveZ = (1.0 - t * t) * 0.14;
      const rakeZ = -Math.pow(v, 1.45) * 0.24;
      const x = t * (HW - 0.07 - v * 0.03);
      const z = Z_FRONT - 0.28 + curveZ + rakeZ;
      return [x, y, z];
    },
    (_u, v) => (v > 0.62 ? colGreen : v > 0.48 ? colAmber : colCream),
    { flip: false, aoStrength: 0.22 }
  );

  // Sculpted front A-pillars framing panoramic windshield
  for (const s of [-1, 1]) {
    const mbPillar = bodyDarkPool.get(64);
    mbPillar.addBox(s * (HW - 0.10), (Y_BELT + Y_WIN_TOP) * 0.5, Z_FRONT - 0.25, 0.12, Y_WIN_TOP - Y_BELT + 0.06, 0.18, colCharcoal, { aoStrength: 0.22 });
  }

  // Curved rear bulkhead / engine bay panel
  addParametricPatch(
    bodyPaintPool,
    20,
    18,
    (u, v) => {
      const t = u * 2 - 1;
      const y = lerp(Y_SKIRT + 0.06, Y_ROOF_EDGE + 0.05, v);
      const curveZ = -(1.0 - t * t) * 0.12;
      const topTaper = smoothstep(Y_WIN_TOP, Y_ROOF_EDGE, y) * 0.045;
      const x = t * (HW - 0.055 - topTaper);
      const z = Z_REAR + 0.16 + curveZ + smoothstep(Y_WIN_TOP, Y_ROOF_EDGE + 0.05, y) * 0.14;
      return [x, y, z];
    },
    (_u, _v, p) => {
      if (p[1] < Y_SKIRT + 0.48) return colCharcoal;
      if (p[1] < Y_SKIRT + 0.85) return colGreen;
      if (p[1] < Y_SKIRT + 0.96) return colAmber;
      if (p[1] < Y_SKIRT + 1.04) return colOrange;
      if (p[1] > Y_WIN_TOP + 0.05) return colGreen;
      return colCream;
    },
    { flip: true, aoStrength: 0.28 }
  );

  // Rear engine bay cooling louver slats
  const mbLouvers = bodyDarkPool.get(512);
  for (let i = 0; i < 8; i++) {
    const ly = 0.72 + i * 0.075;
    mbLouvers.addBox(-0.62, ly, Z_REAR + 0.05, 0.56, 0.025, 0.045, colCharcoal, { aoStrength: 0.30 });
    mbLouvers.addBox(0.62, ly, Z_REAR + 0.05, 0.56, 0.025, 0.045, colCharcoal, { aoStrength: 0.30 });
  }
  // Rear engine door seam & center emblem panel
  mbLouvers.addBox(0, 0.98, Z_REAR + 0.04, 0.02, 0.86, 0.025, colCharcoal, { aoStrength: 0.30 });

  // Underbody frame rails, floorpan, diesel tank, air tanks & twin exhaust
  const mbChassis = bodyDarkPool.get(1024);
  mbChassis.addBox(0, Y_SKIRT + 0.08, 0.0, 2.24, 0.14, 10.20, shadeColor(colCharcoal, 0.72), { aoStrength: 0.38 });
  for (const s of [-1, 1]) {
    mbChassis.addBox(s * 0.48, Y_SKIRT + 0.02, 0.0, 0.12, 0.18, 9.6, shadeColor(colCharcoal, 0.65), { aoStrength: 0.40 });
  }
  // Crossmembers
  for (let z = -4.2; z <= 4.2; z += 1.4) {
    mbChassis.addBox(0, Y_SKIRT + 0.01, z, 1.85, 0.10, 0.10, shadeColor(colCharcoal, 0.65), { aoStrength: 0.40 });
  }
  // Underbody diesel tank & compressed air cylinders
  mbChassis.addBox(0.74, 0.42, 0.45, 0.56, 0.30, 1.25, shadeColor(colCharcoal, 0.78), { aoStrength: 0.34 });
  mbChassis.addCylinder(-0.78, 0.36, 0.25, 0.12, 0.12, 0.82, 12, shadeColor(colSteel, 0.72), { aoStrength: 0.30 });
  // Twin exhaust tailpipes at rear left
  const mbEx = bodyMetalPool.get(128);
  addCylX(bodyMetalPool, -0.82, 0.42, Z_REAR + 0.18, 0.048, 0.18, 12, colSteel, { aoStrength: 0.28 });
  mbEx.addCylinder(-0.62, 0.36, Z_REAR + 0.14, 0.042, 0.042, 0.22, 12, shadeColor(colSteel, 0.80), { aoStrength: 0.28 });

  // Mudflaps behind all 4 wheel arches
  for (const s of [-1, 1]) {
    mbChassis.addBox(s * 1.05, 0.26, Z_AXLE_F - 0.66, 0.34, 0.30, 0.025, colCharcoal, { aoStrength: 0.35 });
    mbChassis.addBox(s * 0.94, 0.26, Z_AXLE_R - 0.68, 0.58, 0.30, 0.025, colCharcoal, { aoStrength: 0.35 });
  }

  // Front boarding & rear alighting bi-fold door frames (curb -X side)
  for (const [z0, z1] of [[3.65, 4.78], [-2.15, -1.05]]) {
    const zc = (z0 + z1) * 0.5;
    const dw = z1 - z0;
    mbChassis.addBox(-HW + 0.06, Y_SKIRT + 0.03, zc, 0.12, 0.06, dw + 0.06, colCharcoal, { aoStrength: 0.28 });
    mbChassis.addBox(-HW + 0.06, Y_WIN_TOP - 0.02, zc, 0.12, 0.06, dw + 0.06, colCharcoal, { aoStrength: 0.28 });
    mbChassis.addBox(-HW + 0.06, (Y_SKIRT + Y_WIN_TOP) * 0.5, z0, 0.10, Y_WIN_TOP - Y_SKIRT, 0.06, colCharcoal, { aoStrength: 0.28 });
    mbChassis.addBox(-HW + 0.06, (Y_SKIRT + Y_WIN_TOP) * 0.5, z1, 0.10, Y_WIN_TOP - Y_SKIRT, 0.06, colCharcoal, { aoStrength: 0.28 });
    // Center door meeting gasket
    mbChassis.addBox(-HW + 0.08, (Y_SKIRT + Y_WIN_TOP) * 0.5, zc, 0.05, Y_WIN_TOP - Y_SKIRT - 0.08, 0.04, colCharcoal, { aoStrength: 0.28 });
    // Lower kick plates on door leaves
    const mbDoor = bodyPaintPool.get(128);
    mbDoor.addBox(-HW + 0.09, Y_SKIRT + 0.42, zc - dw * 0.24, 0.035, 0.72, dw * 0.44, colGreen, { aoStrength: 0.25 });
    mbDoor.addBox(-HW + 0.09, Y_SKIRT + 0.42, zc + dw * 0.24, 0.035, 0.72, dw * 0.44, colGreen, { aoStrength: 0.25 });
  }

  // Rooftop A/C HVAC unit (reaches exact heightY = 3.150 m)
  const hvacBase = Y_ROOF_CROWN - 0.04;
  const hvacH = Y_HVAC_TOP - hvacBase;
  addParametricPatch(
    bodyPaintPool,
    14,
    18,
    (u, v) => {
      const t = u * 2 - 1;
      const wFactor = 1.0 - Math.pow(Math.abs(v * 2 - 1), 3.0) * 0.18;
      const hFactor = 1.0 - Math.pow(Math.abs(v * 2 - 1), 2.8) * 0.25;
      const x = t * 0.88 * wFactor;
      const z = lerp(-2.15, 1.45, v);
      const y = hvacBase + hvacH * (1.0 - Math.pow(Math.abs(t), 3.2) * 0.28) * hFactor;
      return [x, y, z];
    },
    (_u, _v, p) => (p[1] > Y_HVAC_TOP - 0.05 ? colCream : shadeColor(colCream, 0.92)),
    { flip: true, aoStrength: 0.18 }
  );
  // Side intake grilles on HVAC unit
  const mbHvacTrim = bodyDarkPool.get(512);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      mbHvacTrim.addBox(s * 0.85, hvacBase + 0.11, -1.65 + i * 0.42, 0.04, 0.09, 0.28, colCharcoal, { aoStrength: 0.22 });
    }
  }
  // Roof emergency escape hatches (front & rear)
  for (const zH of [3.05, -3.55]) {
    mbHvacTrim.addBox(0, Y_ROOF_CROWN + 0.025, zH, 0.72, 0.05, 0.72, colCharcoal, { aoStrength: 0.20 });
    mbHvacTrim.addBox(0, Y_ROOF_CROWN + 0.055, zH, 0.62, 0.025, 0.62, shadeColor(colCream, 0.94), { aoStrength: 0.18 });
  }
  // Roof whip antenna & GPS puck
  mbHvacTrim.addCylinder(0.28, Y_ROOF_CROWN, 4.10, 0.045, 0.032, 0.045, 12, colCharcoal, { aoStrength: 0.18 });
  mbHvacTrim.addCylinder(-0.34, Y_ROOF_CROWN - 0.01, 4.25, 0.012, 0.004, 0.22, 8, colCharcoal, { aoStrength: 0.18 });

  // Twin front windshield wipers
  for (const wx of [-0.52, 0.50]) {
    mbHvacTrim.addBox(wx, Y_BELT + 0.08, Z_FRONT - 0.07, 0.04, 0.04, 0.08, colCharcoal, { aoStrength: 0.20 });
    addBoxRotatedZ(bodyDarkPool, wx + 0.18, Y_BELT + 0.38, Z_FRONT - 0.10, 0.028, 0.66, 0.025, -0.08, colCharcoal, { aoStrength: 0.20 });
  }

  // Front & rear recessed license plates (Jalisco style cream/orange border)
  const mbPlate = bodyPaintPool.get(128);
  mbPlate.addBox(0, 0.56, Z_FRONT - 0.015, 0.34, 0.16, 0.02, colCream, { aoStrength: 0.22 });
  mbPlate.addBox(0, 0.625, Z_FRONT - 0.008, 0.32, 0.022, 0.015, colOrange, { aoStrength: 0.20 });
  mbPlate.addBox(0, 0.58, Z_REAR + 0.02, 0.34, 0.16, 0.02, colCream, { aoStrength: 0.22 });
  mbPlate.addBox(0, 0.645, Z_REAR + 0.012, 0.32, 0.022, 0.015, colOrange, { aoStrength: 0.20 });

  // =========================================================================
  // 2. Cabin_Glazing_Trim
  // =========================================================================
  const grpGlass = scene.createMeshGroup("Cabin_Glazing_Trim");
  const glassPool = createPrimPool(grpGlass, matGlass, "glass", 46000);
  const trimPool = createPrimPool(grpGlass, matDarkTrim, "trim", 46000);
  const ledSignPool = createPrimPool(grpGlass, matEmissiveWarm, "sign_led", 46000);

  // Curved panoramic front windshield
  addParametricPatch(
    glassPool,
    18,
    10,
    (u, v) => {
      const t = u * 2 - 1;
      const y = lerp(Y_BELT + 0.02, Y_WIN_TOP + 0.02, v);
      const curveZ = (1.0 - t * t) * 0.16;
      const rakeZ = -Math.pow(v, 1.35) * 0.16;
      const x = t * (HW - 0.12);
      const z = Z_FRONT - 0.22 + curveZ + rakeZ;
      return [x, y, z];
    },
    (_u, v) => (v > 0.85 ? colGlassSolid : colGlass),
    { flip: false, aoStrength: 0.12 }
  );

  // Side windows + black mullions + upper sliding vent bars
  const windowBays = [
    [-4.85, -3.55],
    [-3.38, -2.02],
    [-1.85, -0.45],
    [-0.28, 1.12],
    [1.29, 2.68],
    [2.85, 4.32],
  ];
  for (const s of [-1, 1]) {
    for (const [z0, z1] of windowBays) {
      if (s < 0 && z0 > 2.8) continue; // front door bay handled separately
      const zc = (z0 + z1) * 0.5;
      const bw = z1 - z0;
      const mbG = glassPool.get(32);
      mbG.addBox(s * (HW - 0.045), (Y_BELT + Y_WIN_TOP) * 0.5, zc, 0.02, Y_WIN_TOP - Y_BELT - 0.08, bw - 0.04, colGlass, { aoStrength: 0.10 });
      const mbT = trimPool.get(160);
      mbT.addBox(s * (HW - 0.038), Y_BELT + 0.03, zc, 0.035, 0.055, bw + 0.02, colCharcoal, { aoStrength: 0.20 });
      mbT.addBox(s * (HW - 0.038), Y_WIN_TOP - 0.03, zc, 0.035, 0.055, bw + 0.02, colCharcoal, { aoStrength: 0.20 });
      // Upper sliding transom bar & vertical divider
      mbT.addBox(s * (HW - 0.036), Y_WIN_TOP - 0.34, zc, 0.028, 0.032, bw, colCharcoal, { aoStrength: 0.20 });
      mbT.addBox(s * (HW - 0.036), Y_WIN_TOP - 0.18, zc, 0.028, 0.30, 0.028, colCharcoal, { aoStrength: 0.20 });
    }
    // Door glass panes on curb (-X) side
    if (s < 0) {
      for (const [z0, z1] of [[3.65, 4.78], [-2.15, -1.05]]) {
        const zc = (z0 + z1) * 0.5;
        const dw = z1 - z0;
        const mbDG = glassPool.get(64);
        mbDG.addBox(-HW + 0.09, Y_BELT + 0.52, zc - dw * 0.24, 0.02, 1.04, dw * 0.38, colGlass, { aoStrength: 0.12 });
        mbDG.addBox(-HW + 0.09, Y_BELT + 0.52, zc + dw * 0.24, 0.02, 1.04, dw * 0.38, colGlass, { aoStrength: 0.12 });
      }
    }
  }

  // Rear window glass & black perimeter gasket
  const mbRW = glassPool.get(32);
  mbRW.addBox(0, (Y_BELT + Y_WIN_TOP) * 0.5 + 0.08, Z_REAR + 0.12, 1.88, 0.88, 0.025, colGlass, { aoStrength: 0.12 });
  const mbRT = trimPool.get(128);
  mbRT.addBox(0, Y_BELT + 0.12, Z_REAR + 0.11, 1.96, 0.055, 0.045, colCharcoal, { aoStrength: 0.20 });
  mbRT.addBox(0, Y_WIN_TOP - 0.04, Z_REAR + 0.11, 1.96, 0.055, 0.045, colCharcoal, { aoStrength: 0.20 });

  // Front LED Amber Destination Sign Housing ("T08 · CENTRO")
  mbRT.addBox(0, Y_WIN_TOP + 0.17, Z_FRONT - 0.27, 1.48, 0.24, 0.10, colGlassSolid, { aoStrength: 0.16 });
  // Warm amber OLED dot-matrix route display pixels
  const mbLed = ledSignPool.get(512);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 18; col++) {
      if ((row === 0 || row === 3) && col % 3 === 1) continue;
      if (col >= 4 && col <= 5) continue;
      const px = -0.58 + col * 0.068;
      const py = Y_WIN_TOP + 0.12 + row * 0.036;
      mbLed.addBox(px, py, Z_FRONT - 0.215, 0.042, 0.024, 0.015, colWarmLed, { aoStrength: 0.05 });
    }
  }
  // Side route number display box near front boarding door
  mbRT.addBox(-HW + 0.04, Y_WIN_TOP - 0.16, 4.92, 0.03, 0.18, 0.34, colGlassSolid, { aoStrength: 0.16 });
  mbLed.addBox(-HW + 0.024, Y_WIN_TOP - 0.16, 4.92, 0.016, 0.10, 0.24, colOrange, { aoStrength: 0.05 });
  // Rear route LED indicator
  mbRT.addBox(0, Y_WIN_TOP + 0.16, Z_REAR + 0.09, 0.72, 0.18, 0.04, colGlassSolid, { aoStrength: 0.16 });
  mbLed.addBox(0, Y_WIN_TOP + 0.16, Z_REAR + 0.065, 0.56, 0.10, 0.015, colWarmLed, { aoStrength: 0.05 });

  // Sculpted exterior "bunny ear" side mirrors on curved tubular arms
  for (const s of [-1, 1]) {
    const armMb = trimPool.get(160);
    armMb.addTube(
      [
        [s * (HW - 0.08), 2.15, Z_FRONT - 0.36],
        [s * (HW + 0.18), 2.18, Z_FRONT - 0.22],
        [s * (HW + 0.24), 2.02, Z_FRONT - 0.12],
        [s * (HW + 0.24), 1.72, Z_FRONT - 0.12],
      ],
      0.018,
      8,
      colCharcoal,
      { aoStrength: 0.20 }
    );
    armMb.addBox(s * (HW + 0.26), 1.88, Z_FRONT - 0.12, 0.065, 0.34, 0.16, colCharcoal, { aoStrength: 0.22 });
    const mirGlass = glassPool.get(32);
    mirGlass.addBox(s * (HW + 0.26), 1.88, Z_FRONT - 0.205, 0.048, 0.29, 0.015, colSteel, { aoStrength: 0.12 });
  }

  // =========================================================================
  // 3. Interior_Seats_Dash
  // =========================================================================
  const grpInt = scene.createMeshGroup("Interior_Seats_Dash");
  const intPool = createPrimPool(grpInt, matInterior, "interior", 46000);
  const railPool = createPrimPool(grpInt, matMetal, "handrails", 46000);
  const intLedPool = createPrimPool(grpInt, matEmissiveWarm, "cabin_lights", 46000);

  // Cabin floor & center aisle runner
  const mbFl = intPool.get(512);
  mbFl.addBox(0, 0.68, 0.0, 2.34, 0.08, 10.15, shadeColor(colCharcoal, 0.85), { aoStrength: 0.30 });
  mbFl.addBox(0, 0.725, 0.0, 0.78, 0.015, 9.8, colCharcoal, { aoStrength: 0.28 });
  // Amber boarding step nosings on curb side
  mbFl.addBox(-1.04, 0.48, 4.22, 0.26, 0.035, 1.06, colAmber, { aoStrength: 0.22 });
  mbFl.addBox(-1.04, 0.48, -1.60, 0.26, 0.035, 1.04, colAmber, { aoStrength: 0.22 });

  // Driver cockpit (+X front facing +Z)
  mbFl.addBox(0.55, 1.10, 4.48, 1.12, 0.44, 0.66, colCharcoal, { aoStrength: 0.26 });
  mbFl.addBox(0.55, 1.34, 4.54, 0.72, 0.14, 0.36, shadeColor(colCharcoal, 1.15), { aoStrength: 0.22 });
  // Driver steering column & wheel
  const mbRail = railPool.get(512);
  mbRail.addTube([[0.58, 1.18, 4.38], [0.58, 1.48, 4.02]], 0.026, 8, colCharcoal, { aoStrength: 0.22 });
  mbRail.addRing(0.58, 1.48, 4.00, 0.18, 0.21, 0.026, 18, colCharcoal, { aoStrength: 0.20 });
  // Driver seat
  mbFl.addBox(0.58, 1.12, 3.68, 0.48, 0.10, 0.48, colGreen, { aoStrength: 0.25 });
  mbFl.addBox(0.58, 1.44, 3.46, 0.46, 0.56, 0.09, colGreen, { aoStrength: 0.24 });
  mbFl.addBox(0.58, 1.76, 3.46, 0.24, 0.16, 0.08, colAmber, { aoStrength: 0.22 });
  // Farebox next to front door
  mbFl.addBox(-0.48, 1.16, 4.22, 0.28, 0.90, 0.26, colCharcoal, { aoStrength: 0.26 });
  mbFl.addBox(-0.48, 1.62, 4.22, 0.26, 0.06, 0.24, colOrange, { aoStrength: 0.20 });

  // Rows of passenger seats (authentic green & amber Mi Transporte shells)
  const seatRowsZ = [-3.95, -3.15, -2.35, -0.55, 0.25, 1.05, 1.85, 2.65];
  for (let ri = 0; ri < seatRowsZ.length; ri++) {
    const rz = seatRowsZ[ri];
    const seatCol = ri % 3 === 1 ? colAmber : colGreen;
    for (const s of [-1, 1]) {
      // Skip driver/door zone on front row
      if (rz > 2.4 && s < 0) continue;
      const sxOuter = s * 0.88;
      const sxInner = s * 0.46;
      for (const sx of [sxOuter, sxInner]) {
        const mbS = intPool.get(192);
        mbS.addBox(sx, 1.06, rz, 0.38, 0.075, 0.40, seatCol, { aoStrength: 0.26 });
        mbS.addBox(sx, 1.36, rz - 0.18, 0.37, 0.54, 0.065, seatCol, { aoStrength: 0.24 });
        // Seat grab handle
        mbRail.addBox(sx, 1.66, rz - 0.18, 0.26, 0.035, 0.04, colSteel, { aoStrength: 0.18 });
      }
      // Seat pedestal leg
      mbFl.addBox(s * 0.67, 0.89, rz, 0.06, 0.34, 0.06, colCharcoal, { aoStrength: 0.30 });
    }
  }
  // Rear 5-seat bench
  for (let bi = -2; bi <= 2; bi++) {
    const bx = bi * 0.42;
    const mbS = intPool.get(128);
    mbS.addBox(bx, 1.12, -4.62, 0.38, 0.09, 0.42, colGreen, { aoStrength: 0.26 });
    mbS.addBox(bx, 1.42, -4.82, 0.37, 0.54, 0.07, colGreen, { aoStrength: 0.24 });
  }

  // Overhead stainless handrails & vertical stanchion poles
  for (const s of [-1, 1]) {
    mbRail.addTube([[s * 0.44, 2.48, -4.4], [s * 0.44, 2.48, 3.6]], 0.018, 8, colSteel, { aoStrength: 0.18 });
    for (const pz of [-2.4, -0.8, 1.0, 2.8, 3.55]) {
      mbRail.addCylinder(s * 0.44, 0.72, pz, 0.018, 0.018, 1.76, 8, colSteel, { aoStrength: 0.18 });
    }
    // Warm orange hanging grab straps along aisle rails
    for (let gz = -3.8; gz <= 2.6; gz += 0.85) {
      mbFl.addBox(s * 0.44, 2.30, gz, 0.025, 0.22, 0.06, colOrange, { aoStrength: 0.18 });
    }
  }

  // Interior warm amber ceiling light strip diffusers
  const mbCabinLed = intLedPool.get(128);
  for (const s of [-1, 1]) {
    mbCabinLed.addBox(s * 0.52, 2.74, -0.2, 0.09, 0.025, 8.6, colWarmLed, { aoStrength: 0.06 });
  }

  // =========================================================================
  // 4-7. Four Separate Wheel Assemblies (WheelFL / WheelFR / WheelRL / WheelRR)
  // =========================================================================
  const grpFL = scene.createMeshGroup("WheelFL");
  buildBusWheel(grpFL, -1, false, Z_AXLE_F, R_TIRE, matTireRubber, matMetal, matBrakeMetal, colors);

  const grpFR = scene.createMeshGroup("WheelFR");
  buildBusWheel(grpFR, 1, false, Z_AXLE_F, R_TIRE, matTireRubber, matMetal, matBrakeMetal, colors);

  const grpRL = scene.createMeshGroup("WheelRL");
  buildBusWheel(grpRL, -1, true, Z_AXLE_R, R_TIRE, matTireRubber, matMetal, matBrakeMetal, colors);

  const grpRR = scene.createMeshGroup("WheelRR");
  buildBusWheel(grpRR, 1, true, Z_AXLE_R, R_TIRE, matTireRubber, matMetal, matBrakeMetal, colors);

  // =========================================================================
  // 8. Headlights_Taillights_Bumper
  // =========================================================================
  const grpLights = scene.createMeshGroup("Headlights_Taillights_Bumper");
  const bumpPool = createPrimPool(grpLights, matDarkTrim, "bumper_dark", 46000);
  const bumpPaintPool = createPrimPool(grpLights, matBodyPaint, "bumper_paint", 46000);
  const headPool = createPrimPool(grpLights, matEmissiveHead, "headlamps", 46000);
  const amberPool = createPrimPool(grpLights, matEmissiveWarm, "amber_markers", 46000);
  const tailPool = createPrimPool(grpLights, matEmissiveRed, "taillights", 46000);

  // Sculpted front wrap-around bumper
  const mbBF = bumpPaintPool.get(256);
  mbBF.addBox(0, 0.56, Z_FRONT - 0.08, 2.42, 0.44, 0.24, colCharcoal, { aoStrength: 0.28 });
  const mbBFRub = bumpPool.get(256);
  mbBFRub.addBox(0, 0.44, Z_FRONT - 0.02, 2.46, 0.14, 0.16, shadeColor(colCharcoal, 0.80), { aoStrength: 0.30 });
  // Front lower intake grille with horizontal slats
  for (let i = 0; i < 4; i++) {
    mbBFRub.addBox(0, 0.62 + i * 0.065, Z_FRONT - 0.005, 1.38, 0.028, 0.04, shadeColor(colSteel, 0.62), { aoStrength: 0.22 });
  }
  // Dual projector headlights & warm amber turn signal eyebrows
  for (const s of [-1, 1]) {
    mbBFRub.addBox(s * 0.94, 0.88, Z_FRONT - 0.06, 0.42, 0.18, 0.10, colCharcoal, { aoStrength: 0.20 });
    const mbH = headPool.get(64);
    mbH.addCylinder(s * 0.86, 0.88, Z_FRONT - 0.015, 0.055, 0.055, 0.03, 14, colHeadlamp, { aoStrength: 0.05 });
    mbH.addBox(s * 0.86, 0.88, Z_FRONT - 0.008, 0.13, 0.10, 0.02, colHeadlamp, { aoStrength: 0.05 });
    mbH.addBox(s * 1.03, 0.88, Z_FRONT - 0.008, 0.12, 0.10, 0.02, colHeadlamp, { aoStrength: 0.05 });
    // Amber turn signal eyebrow
    const mbA = amberPool.get(64);
    mbA.addBox(s * 0.94, 0.955, Z_FRONT - 0.006, 0.38, 0.032, 0.02, colOrange, { aoStrength: 0.05 });
    // Lower fog lamps
    mbH.addBox(s * 0.94, 0.50, Z_FRONT + 0.045, 0.16, 0.075, 0.02, colWarmLed, { aoStrength: 0.08 });
  }

  // Front & rear roof clearance/marker lights (5 amber each)
  const mbM = amberPool.get(160);
  for (const mx of [-1.05, -0.42, 0.0, 0.42, 1.05]) {
    mbM.addBox(mx, Y_ROOF_EDGE + 0.04, Z_FRONT - 0.36, 0.085, 0.035, 0.03, colOrange, { aoStrength: 0.05 });
    mbM.addBox(mx, Y_ROOF_EDGE + 0.02, Z_REAR + 0.24, 0.085, 0.035, 0.03, colRed, { aoStrength: 0.05 });
  }

  // Side amber repeater marker lights along skirt
  for (const s of [-1, 1]) {
    for (const mz of [-4.6, -1.8, 0.8, 3.8]) {
      mbM.addBox(s * (HW - 0.012), Y_SKIRT + 0.22, mz, 0.022, 0.04, 0.11, colOrange, { aoStrength: 0.08 });
    }
  }

  // Rear wrap-around bumper & taillights
  mbBFRub.addBox(0, 0.52, Z_REAR + 0.08, 2.44, 0.36, 0.22, shadeColor(colCharcoal, 0.84), { aoStrength: 0.30 });
  const mbT = tailPool.get(160);
  for (const s of [-1, 1]) {
    // Vertical stacked rear taillight cluster
    mbBFRub.addBox(s * 1.04, 0.94, Z_REAR + 0.04, 0.24, 0.52, 0.08, colCharcoal, { aoStrength: 0.22 });
    mbT.addBox(s * 1.04, 1.08, Z_REAR + 0.01, 0.18, 0.18, 0.025, colRed, { aoStrength: 0.05 });
    mbM.addBox(s * 1.04, 0.90, Z_REAR + 0.01, 0.18, 0.10, 0.025, colOrange, { aoStrength: 0.05 });
    const mbRev = headPool.get(32);
    mbRev.addBox(s * 1.04, 0.77, Z_REAR + 0.01, 0.18, 0.09, 0.025, colCream, { aoStrength: 0.08 });
  }
  // High-mount center brake light bar
  mbT.addBox(0, Y_WIN_TOP + 0.04, Z_REAR + 0.09, 0.68, 0.048, 0.025, colRed, { aoStrength: 0.05 });

  // =========================================================================
  // Assemble Exact Node Hierarchy from WORK_QUEUE.json
  // =========================================================================
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const groupMap = {
    Chassis_Body_Shell: grpBody,
    Cabin_Glazing_Trim: grpGlass,
    Interior_Seats_Dash: grpInt,
    WheelFL: grpFL,
    WheelFR: grpFR,
    WheelRL: grpRL,
    WheelRR: grpRR,
    Headlights_Taillights_Bumper: grpLights,
  };

  const childNodes = [];
  for (const partName of entry.requiredParts) {
    if (partName === rootName) continue;
    const grp = groupMap[partName];
    if (!grp) {
      throw new Error(`Missing mesh group for required part: ${partName}`);
    }
    childNodes.push(scene.addNode({ name: partName, mesh: grp.index }));
  }

  scene.addNode({
    name: rootName,
    children: childNodes,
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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.kb} KB | minY=${stats.bboxMin[1]} maxY=${stats.bboxMax[1]} | nodes=${stats.nodes}`);
}

buildV25();
