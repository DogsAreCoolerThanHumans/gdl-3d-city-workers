#!/usr/bin/env node
/**
 * Wave-7 Landmark Shard Builder: L115
 * Estadio Akron Volcan Exterior y Explanada (Zapopan, Guadalajara)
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
const SHARD_ID = "L115";
const BUILDER_NAME = "build_L115.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Circuito JVC";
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

  const stride = nu + 1;
  const gridPts = new Array(stride * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * stride + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array(stride * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const ivPrev = Math.max(0, iv - 1);
    const ivNext = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuPrev = Math.max(0, iu - 1);
      const iuNext = Math.min(nu, iu + 1);
      const p = gridPts[iv * stride + iu];
      const pu0 = gridPts[iv * stride + iuPrev];
      const pu1 = gridPts[iv * stride + iuNext];
      const pv0 = gridPts[ivPrev * stride + iu];
      const pv1 = gridPts[ivNext * stride + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 4.2));
      const dirShade = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.06));
      vIds[iv * stride + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shaded
      );
    }
  }

  for (let iv = 0; iv < nv; iv++) {
    const vMid = (iv + 0.5) / nv;
    for (let iu = 0; iu < nu; iu++) {
      const uMid = (iu + 0.5) / nu;
      if (skipCell && skipCell(uMid, vMid, iu, iv)) continue;
      const pA = gridPts[iv * stride + iu];
      const pB = gridPts[iv * stride + iu + 1];
      const pC = gridPts[(iv + 1) * stride + iu + 1];
      const pD = gridPts[(iv + 1) * stride + iu];
      const e1x = pB[0] - pA[0], e1y = pB[1] - pA[1], e1z = pB[2] - pA[2];
      const e2x = pC[0] - pA[0], e2y = pC[1] - pA[1], e2z = pC[2] - pA[2];
      const area1 = Math.hypot(...cross3(e1x, e1y, e1z, e2x, e2y, e2z));
      const e3x = pD[0] - pA[0], e3y = pD[1] - pA[1], e3z = pD[2] - pA[2];
      const area2 = Math.hypot(...cross3(e2x, e2y, e2z, e3x, e3y, e3z));

      const a = vIds[iv * stride + iu];
      const b = vIds[iv * stride + iu + 1];
      const c = vIds[(iv + 1) * stride + iu + 1];
      const d = vIds[(iv + 1) * stride + iu];
      if (!flip) {
        if (area1 > 1e-4) mb.addTriangle(a, b, c);
        if (area2 > 1e-4) mb.addTriangle(a, c, d);
      } else {
        if (area1 > 1e-4) mb.addTriangle(a, c, b);
        if (area2 > 1e-4) mb.addTriangle(a, d, c);
      }
    }
  }
}

function addBoxPooled(pool, cx, cy, cz, sx, sy, sz, col, opts = {}) {
  pool.get(28).addBox(cx, cy, cz, sx, sy, sz, col, opts);
}

function addCylPooled(pool, cx, y0, cz, rb, rt, h, segs, col, opts = {}) {
  const rings = Math.max(1, opts.rings ?? 1);
  const flutes = opts.flutes ?? 0;
  const nSeg = flutes > 0 ? flutes * 2 : segs;
  const est = (rings + 1) * (nSeg + 1) + (nSeg + 2) * 2;
  pool.get(est).addCylinder(cx, y0, cz, rb, rt, h, segs, col, opts);
}

function addTubePooled(pool, pts, radius, segs, col, opts = {}) {
  const est = pts.length * (segs + 1) + 24;
  pool.get(est).addTube(pts, radius, segs, col, opts);
}

function addStrut(pool, p0, p1, r0, r1, segs, col) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const dir = [dx / len, dy / len, dz / len];
  const upRef = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const t1 = norm3(...cross3(upRef[0], upRef[1], upRef[2], dir[0], dir[1], dir[2]));
  const t2 = norm3(...cross3(dir[0], dir[1], dir[2], t1[0], t1[1], t1[2]));

  const mb = pool.get((segs + 1) * 2 + segs * 2 + 4);
  const rStart0 = mb.vertexCount;
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = t1[0] * ca + t2[0] * sa;
    const ny = t1[1] * ca + t2[1] * sa;
    const nz = t1[2] * ca + t2[2] * sa;
    const x = p0[0] + nx * r0;
    const y = p0[1] + ny * r0;
    const z = p0[2] + nz * r0;
    const f = clamp(0.66 + 0.34 * (1 - Math.exp(-Math.max(0, y) / 5.0)), 0.45, 1.04);
    mb.addVertex(x, y, z, nx, ny, nz, i / segs, 0, shadeColor(col, f));
  }
  const rStart1 = mb.vertexCount;
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = t1[0] * ca + t2[0] * sa;
    const ny = t1[1] * ca + t2[1] * sa;
    const nz = t1[2] * ca + t2[2] * sa;
    const x = p1[0] + nx * r1;
    const y = p1[1] + ny * r1;
    const z = p1[2] + nz * r1;
    const f = clamp(0.66 + 0.34 * (1 - Math.exp(-Math.max(0, y) / 5.0)), 0.45, 1.04);
    mb.addVertex(x, y, z, nx, ny, nz, i / segs, len * 0.25, shadeColor(col, f));
  }
  for (let i = 0; i < segs; i++) {
    const a = rStart0 + i;
    const b = rStart0 + i + 1;
    const c = rStart1 + i + 1;
    const d = rStart1 + i;
    mb.addQuad(a, b, c, d);
  }
}

function addEllipticalRing(pool, rxIn, rzIn, rxOut, rzOut, y0, y1, segs, col, opts = {}) {
  const skipAngle = opts.skipAngle ?? null;
  const mb = pool.get((segs + 1) * 8);
  const aoStr = opts.aoStrength ?? 0.30;
  const shade = (y, ny) => {
    const g = (1 - aoStr) + aoStr * (1 - Math.exp(-Math.max(0, y) / 4.0));
    const d = ny < -0.25 ? 0.7 : ny > 0.55 ? 1.03 : 0.94;
    return shadeColor(col, clamp(g * d, 0.3, 1.06));
  };

  for (let i = 0; i < segs; i++) {
    const a0 = (TAU * i) / segs;
    const a1 = (TAU * (i + 1)) / segs;
    const aMid = 0.5 * (a0 + a1);
    if (skipAngle && skipAngle(aMid)) continue;

    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);

    const ob0 = [rxOut * c0, y0, rzOut * s0];
    const ob1 = [rxOut * c1, y0, rzOut * s1];
    const ot0 = [rxOut * c0, y1, rzOut * s0];
    const ot1 = [rxOut * c1, y1, rzOut * s1];

    const ib0 = [rxIn * c0, y0, rzIn * s0];
    const ib1 = [rxIn * c1, y0, rzIn * s1];
    const it0 = [rxIn * c0, y1, rzIn * s0];
    const it1 = [rxIn * c1, y1, rzIn * s1];

    // Outer wall
    mb.addFlatQuad(ob0, ob1, ot1, ot0, shade(0.5 * (y0 + y1), 0), opts);
    // Inner wall
    mb.addFlatQuad(ib1, ib0, it0, it1, shade(0.5 * (y0 + y1), 0), opts);
    // Top cap
    mb.addFlatQuad(it0, ot0, ot1, it1, shade(y1, 1), opts);
    // Bottom cap
    if (!opts.skipBottom) {
      mb.addFlatQuad(ob0, ib0, ib1, ob1, shade(y0, -1), opts);
    }
  }
}

function addEllipticalSlab(pool, rx, rz, y0, y1, segs, col, opts = {}) {
  // Non-degenerate disk using a tiny inner ring rather than a collapsed center fan
  const rInner = opts.innerHole ?? 0.35;
  addEllipticalRing(pool, rInner, rInner, rx, rz, y0, y1, segs, col, opts);
  if (!opts.innerHole) {
    const mb = pool.get(8);
    mb.addBox(0, (y0 + y1) * 0.5, 0, rInner * 2.2, y1 - y0, rInner * 2.2, col, opts);
  }
}

function addTree(trunkPool, leafPool, x, y0, z, scale = 1.0, seed = 0, turfCol, amberLeafCol) {
  const h = (5.4 + ((seed * 17) % 10) * 0.18) * scale;
  const rBase = 0.24 * scale;
  addCylPooled(trunkPool, x, y0, z, rBase, rBase * 0.58, h * 0.62, 8, hexToLinear("#524D47"));
  // Secondary branches
  const nBr = 3 + (seed % 2);
  for (let b = 0; b < nBr; b++) {
    const ang = (TAU * b) / nBr + seed * 0.7;
    const bx = x + Math.cos(ang) * 1.1 * scale;
    const bz = z + Math.sin(ang) * 1.1 * scale;
    addStrut(
      trunkPool,
      [x, y0 + h * 0.44, z],
      [bx, y0 + h * 0.72, bz],
      0.11 * scale,
      0.055 * scale,
      6,
      hexToLinear("#6E5A47")
    );
    const lCol = shadeColor(turfCol, 0.88 + ((seed + b) % 4) * 0.08);
    leafPool.get(180).addSphere(
      bx,
      y0 + h * 0.82,
      bz,
      1.65 * scale,
      1.25 * scale,
      1.65 * scale,
      6,
      8,
      lCol,
      { aoStrength: 0.28 }
    );
  }
  const crownCol = (seed % 5 === 0)
    ? shadeColor(amberLeafCol, 0.86)
    : shadeColor(turfCol, 1.02 + (seed % 3) * 0.06);
  leafPool.get(180).addSphere(
    x,
    y0 + h * 0.94,
    z,
    2.1 * scale,
    1.55 * scale,
    2.1 * scale,
    7,
    10,
    crownCol,
    { aoStrength: 0.26 }
  );
}

function addLamp(polePool, glowPool, x, y0, z, height = 6.2, yaw = 0) {
  addCylPooled(polePool, x, y0, z, 0.19, 0.15, 0.65, 8, hexToLinear("#524D47"));
  addCylPooled(polePool, x, y0 + 0.65, z, 0.11, 0.07, height - 0.65, 8, hexToLinear("#524D47"));
  const armDx = Math.sin(yaw) * 0.85;
  const armDz = Math.cos(yaw) * 0.85;
  addStrut(
    polePool,
    [x, y0 + height - 0.25, z],
    [x + armDx, y0 + height + 0.05, z + armDz],
    0.06,
    0.045,
    6,
    hexToLinear("#524D47")
  );
  addBoxPooled(polePool, x + armDx, y0 + height + 0.14, z + armDz, 0.48, 0.14, 0.72, hexToLinear("#3F3B36"), { yaw });
  addBoxPooled(glowPool, x + armDx, y0 + height + 0.05, z + armDz, 0.36, 0.06, 0.56, hexToLinear("#FFB74D"), { yaw });
}

function buildL115() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L115_Estadio_Akron_Volcan_Exterior_Y_Explanada");

  // Palette from WORK_QUEUE.json (strictly Zero-Blue OLED warm palette)
  const C_CLOUD = hexToLinear("#DCD6CC");      // Iconic white/cream PTFE cloud roof
  const C_CLOUD_SHADE = hexToLinear("#C7BFB3");// Soffit / underside membrane tone
  const C_CANTERA = hexToLinear("#A69B8D");    // Travertine / cantera explanada & jambs
  const C_CONCRETE = hexToLinear("#BFB7AA");   // Raised 0.16m banqueta concrete
  const C_ASPHALT = hexToLinear("#46423D");    // Perimeter Circuito JVC asphalt edge
  const C_STEEL = hexToLinear("#524D47");      // Diagonal roof struts, frames, mullions
  const C_AMBER = hexToLinear("#D8914E");      // Warm architectural amber accents & wood
  const C_TURF = hexToLinear("#2D6A4F");       // Volcano earthen berm & stadium pitch
  const C_TURF_DARK = hexToLinear("#22513C");  // Berm shadow ridges / mowed bands
  const C_TURF_LIGHT = hexToLinear("#43784F"); // Berm sunlit crests
  const C_ORANGE = hexToLinear("#FF6B00");     // Emissive warm-orange concourse/marquee glow
  const C_YELLOW_TACT = hexToLinear("#D8A13E");// Tactile wheelchair corner ramp strips
  const C_TERRACOTTA = hexToLinear("#B55A30"); // Stadium bowl seating tiers (warm terracotta)
  const C_CREAM_SEAT = hexToLinear("#DCD6CC"); // Alternating stadium seating ring

  // Materials
  const matConcrete = scene.addMaterial("Concreto_Explanada_Akron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matCantera = scene.addMaterial("Cantera_Travertino_Akron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matTurf = scene.addMaterial("Talud_Verde_Volcan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.92,
    doubleSided: true,
  });
  const matCloud = scene.addMaterial("Membrana_Nube_PTFE", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.42,
    doubleSided: true,
  });
  const matSteel = scene.addMaterial("Acero_Estructural_Akron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Concourse_Ambar", {
    baseColorFactor: [0.36, 0.28, 0.20, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matAmberGlow = scene.addMaterial("Luz_Ambar_Cálida_OLED", {
    baseColorFactor: [1, 0.82, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.25,
    emissiveFactor: [0.95, 0.48, 0.12],
  });
  const matOrangeGlow = scene.addMaterial("Acento_Naranja_Akron", {
    baseColorFactor: [1, 0.62, 0.28, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.28,
    emissiveFactor: [0.90, 0.34, 0.04],
  });
  const matFoliage = scene.addMaterial("Follaje_Parque_Akron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.88,
  });

  // Shared geometry dimensions (within 110 x 34 x 96 m)
  const PLAZA_W = 108.0;       // X: -54..+54
  const PLAZA_D = 94.0;        // Z: -47..+47
  const CURB_H = 0.16;         // Standard 0.16m raised banqueta / plaza curb
  const BERM_RX_OUT = 46.5;    // Outer base of volcano mound (X)
  const BERM_RZ_OUT = 38.5;    // Outer base of volcano mound (Z)
  const BERM_RX_TOP = 34.5;    // Upper crater rim (X)
  const BERM_RZ_TOP = 27.5;    // Upper crater rim (Z)
  const BERM_H = 19.6;         // Top height of volcano rim above plaza

  // Opening angular zone for true open entrance_main at +Z (angle = PI/2)
  const isSouthEntranceAngle = (ang) => {
    const a = ((ang % TAU) + TAU) % TAU;
    return Math.abs(a - Math.PI * 0.5) < 0.125; // ~±7.2° -> ~9.6m chord at outer rim
  };
  const isCardinalPortalAngle = (ang) => {
    const a = ((ang % TAU) + TAU) % TAU;
    const diffs = [
      Math.abs(a - 0),
      Math.abs(a - TAU),
      Math.abs(a - Math.PI),
      Math.abs(a - Math.PI * 1.5),
    ];
    return Math.min(...diffs) < 0.085;
  };

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (0.16m raised concrete apron + Circuito JVC)
  // =========================================================================
  const grpPlaza = scene.createMeshGroup("Plaza_Plinth_And_Steps");
  const pPlazaConc = createPrimPool(grpPlaza, matConcrete, "plaza_conc");
  const pPlazaCant = createPrimPool(grpPlaza, matCantera, "plaza_cant");
  const pPlazaAsph = createPrimPool(grpPlaza, matSteel, "plaza_asph");
  const pPlazaTact = createPrimPool(grpPlaza, matAmberGlow, "plaza_tact");

  // Grounded asphalt bed at Y = 0.0 along full footprint (108 x 94m)
  addBoxPooled(pPlazaAsph, 0, 0.03, 0, PLAZA_W, 0.06, PLAZA_D, C_ASPHALT, { aoStrength: 0.2 });

  // Main raised 0.16m concrete explanada slab inset from road curbs
  const slabW = PLAZA_W - 2.4;
  const slabD = PLAZA_D - 5.2;
  addBoxPooled(pPlazaConc, 0, CURB_H * 0.5, -1.2, slabW, CURB_H, slabD, C_CONCRETE, { aoStrength: 0.22 });

  // Beveled perimeter curbs (south Circuito JVC curb split for tactile ramps)
  const southCurbZ = -1.2 + slabD * 0.5;
  addBoxPooled(pPlazaCant, 0, 0.14, southCurbZ + 0.25, slabW + 0.5, 0.20, 0.55, C_CANTERA);
  addBoxPooled(pPlazaCant, 0, 0.14, -1.2 - slabD * 0.5 - 0.25, slabW + 0.5, 0.20, 0.55, C_CANTERA);
  addBoxPooled(pPlazaCant, -slabW * 0.5 - 0.25, 0.14, -1.2, 0.55, 0.20, slabD, C_CANTERA);
  addBoxPooled(pPlazaCant, slabW * 0.5 + 0.25, 0.14, -1.2, 0.55, 0.20, slabD, C_CANTERA);

  // Tactile yellow wheelchair corner ramps & curb cuts on +Z (Circuito JVC)
  for (const rx of [-36, -12, 12, 36]) {
    addBoxPooled(pPlazaTact, rx, CURB_H + 0.015, southCurbZ - 0.55, 3.6, 0.03, 1.1, C_YELLOW_TACT);
    for (let s = 0; s < 5; s++) {
      addBoxPooled(pPlazaCant, rx - 1.4 + s * 0.7, 0.09, southCurbZ + 0.45, 0.45, 0.10, 0.9, C_YELLOW_TACT);
    }
  }

  // Concentric cantera paving rings on the explanada
  for (let r = 0; r < 3; r++) {
    const rxIn = 44.2 + r * 2.2;
    const rzIn = 36.2 + r * 2.0;
    addEllipticalRing(
      pPlazaCant,
      rxIn,
      rzIn,
      rxIn + 0.95,
      rzIn + 0.85,
      CURB_H,
      CURB_H + 0.05,
      72,
      r % 2 === 0 ? C_CANTERA : shadeColor(C_CONCRETE, 0.94),
      { skipBottom: true, aoStrength: 0.2 }
    );
  }

  // Raised concrete apron podium right beneath the volcano base (Y = 0.16..0.52)
  addEllipticalRing(
    pPlazaCant,
    30.0,
    24.0,
    47.6,
    39.4,
    CURB_H,
    0.52,
    84,
    C_CANTERA,
    { skipAngle: isSouthEntranceAngle, skipBottom: true }
  );

  // South ceremonial broad walkway leading cleanly into entrance_main (+Z)
  addBoxPooled(pPlazaCant, 0, 0.175, 35.0, 14.5, 0.03, 18.0, shadeColor(C_CANTERA, 1.05));
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    addBoxPooled(pPlazaConc, i * 2.0, 0.195, 36.0, 0.18, 0.02, 16.5, shadeColor(C_STEEL, 1.25));
  }
  // North ceremonial plaza steps (-Z)
  for (let st = 0; st < 3; st++) {
    addBoxPooled(
      pPlazaCant,
      0,
      CURB_H + 0.10 + st * 0.11,
      -38.5 - (2 - st) * 0.75,
      14.0,
      0.14,
      0.9,
      shadeColor(C_CANTERA, 0.95 + st * 0.03)
    );
  }
  // East & West recessed plaza apron bands
  for (const sx of [-1, 1]) {
    addBoxPooled(pPlazaCant, sx * 48.0, 0.18, -1.2, 6.5, 0.04, 10.5, shadeColor(C_CANTERA, 1.03));
  }

  // Crosswalk stripes on Circuito JVC south edge (+Z)
  for (let i = -5; i <= 5; i++) {
    addBoxPooled(pPlazaConc, i * 1.45, 0.068, PLAZA_D * 0.5 - 1.5, 0.65, 0.016, 2.2, C_CLOUD);
  }

  // Recessed paved perimeter concrete tree-pit curbs (kept well off the asphalt)
  const treeCoords = [];
  for (let i = 0; i < 16; i++) {
    const ang = (TAU * i) / 16 + 0.19;
    const tx = Math.cos(ang) * 49.2;
    const tz = Math.sin(ang) * 41.2;
    if (Math.abs(tx) < 10.5 && tz > 30) continue; // Keep Circuito JVC approach clear
    if (Math.abs(tx) > PLAZA_W * 0.5 - 3.6) continue;
    if (Math.abs(tz + 1.2) > PLAZA_D * 0.5 - 5.2) continue;
    treeCoords.push([tx, tz, ang, i]);
    addBoxPooled(pPlazaCant, tx, CURB_H + 0.12, tz, 3.3, 0.24, 3.3, C_CANTERA);
    addBoxPooled(pPlazaAsph, tx, CURB_H + 0.06, tz, 2.7, 0.12, 2.7, shadeColor(C_TURF_DARK, 0.72));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (Volcano berm + interior seating bowl)
  // =========================================================================
  const grpVol = scene.createMeshGroup("Primary_Architectural_Volume");
  const pVolTurf = createPrimPool(grpVol, matTurf, "volcano_turf");
  const pVolCant = createPrimPool(grpVol, matCantera, "volcano_bowl_cant");
  const pVolSeat = createPrimPool(grpVol, matConcrete, "volcano_bowl_seat");
  const pVolOrange = createPrimPool(grpVol, matOrangeGlow, "volcano_bowl_accent");

  // Outer sculpted volcano earthen berm (turf-covered, organic radial ridges)
  // Punches a genuine opening at +Z for entrance_main
  addParametricPatch(
    pVolTurf,
    160,
    28,
    (u, v) => {
      const ang = u * TAU;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      // Smooth S-curve volcano profile from base (v=0) to crater lip (v=1)
      const ease = v * v * (3 - 2 * v);
      const rx = BERM_RX_OUT + (BERM_RX_TOP - BERM_RX_OUT) * Math.pow(v, 0.82);
      const rz = BERM_RZ_OUT + (BERM_RZ_TOP - BERM_RZ_OUT) * Math.pow(v, 0.82);
      // Organic volcano ridge undulations
      const ridge =
        0.58 * Math.sin(ang * 12.0 + v * 2.4) * Math.sin(v * Math.PI) +
        0.28 * Math.cos(ang * 24.0 - v * 3.1) * Math.sin(v * Math.PI);
      const rimWave = 0.85 * Math.cos(ang * 2.0) * v * v;
      const y = 0.48 + (BERM_H - 0.48) * ease + rimWave;
      return [(rx + ridge) * ca, y, (rz + ridge * 0.85) * sa];
    },
    (u, v) => {
      const stripe = Math.sin(u * TAU * 24.0) * 0.5 + 0.5;
      const crest = v > 0.72 ? 1.08 : 0.90 + v * 0.16;
      const base = stripe > 0.52 ? C_TURF : C_TURF_DARK;
      return shadeColor(v > 0.84 ? C_TURF_LIGHT : base, crest);
    },
    {
      uvScaleU: 20,
      uvScaleV: 6,
      aoStrength: 0.32,
      skipCell: (uMid, vMid) => {
        const ang = uMid * TAU;
        if (isSouthEntranceAngle(ang) && vMid < 0.38) return true; // Open entrance_main cutout!
        if (isCardinalPortalAngle(ang) && vMid < 0.25) return true; // Secondary N/E/W cuts
        return false;
      },
    }
  );

  // Inner concourse retaining wall behind the berm shell (hollow interior bowl wall)
  addEllipticalRing(
    pVolCant,
    31.6,
    24.6,
    33.6,
    26.6,
    0.50,
    18.8,
    72,
    shadeColor(C_CANTERA, 0.88),
    { skipAngle: isSouthEntranceAngle, skipBottom: true }
  );

  // Stepped stadium interior seating bowl (visible through the cloud oculus)
  const tierCount = 10;
  for (let t = 0; t < tierCount; t++) {
    const f0 = t / tierCount;
    const f1 = (t + 1) / tierCount;
    const rxIn = 18.0 + f0 * 13.6;
    const rzIn = 12.6 + f0 * 12.0;
    const y0 = 1.6 + f0 * 15.8;
    const y1 = 1.6 + f1 * 15.8;
    const tierCol = t === 4 ? C_AMBER : (t % 2 === 0 ? C_TERRACOTTA : C_CREAM_SEAT);
    addEllipticalRing(
      pVolSeat,
      rxIn,
      rzIn,
      rxIn + 1.45,
      rzIn + 1.25,
      y0,
      y1,
      56,
      tierCol,
      { skipBottom: true, aoStrength: 0.30 }
    );
  }
  // Inner warm-orange club tier ribbon band
  addEllipticalRing(pVolOrange, 24.4, 18.2, 24.9, 18.7, 9.2, 9.65, 56, C_ORANGE, { skipBottom: true });

  // Stadium football pitch grass deck at Y = 1.25m inside the bowl
  addBoxPooled(pVolTurf, 0, 1.15, 0, 35.0, 0.30, 24.0, C_TURF_LIGHT, { aoStrength: 0.1 });
  // Mowed turf stripes
  for (let s = -4; s <= 4; s++) {
    if (s % 2 !== 0) continue;
    addBoxPooled(pVolTurf, s * 3.6, 1.31, 0, 3.4, 0.02, 22.8, C_TURF, { aoStrength: 0.05 });
  }
  // Pitch crisp white lines
  addBoxPooled(pVolSeat, 0, 1.325, 0, 0.22, 0.02, 21.8, C_CLOUD);
  addEllipticalRing(pVolSeat, 3.1, 3.1, 3.32, 3.32, 1.31, 1.34, 32, C_CLOUD, { skipBottom: true });
  addBoxPooled(pVolSeat, 0, 1.325, 10.9, 32.0, 0.02, 0.22, C_CLOUD);
  addBoxPooled(pVolSeat, 0, 1.325, -10.9, 32.0, 0.02, 0.22, C_CLOUD);
  addBoxPooled(pVolSeat, 16.0, 1.325, 0, 0.22, 0.02, 22.0, C_CLOUD);
  addBoxPooled(pVolSeat, -16.0, 1.325, 0, 0.22, 0.02, 22.0, C_CLOUD);

  // =========================================================================
  // 3. Sculpted_Facade_Or_Colonade (Steel tripod struts, N/E/W portals, fins)
  // =========================================================================
  const grpFac = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
  const pFacSteel = createPrimPool(grpFac, matSteel, "facade_steel");
  const pFacCant = createPrimPool(grpFac, matCantera, "facade_cant");
  const pFacAmber = createPrimPool(grpFac, matAmberGlow, "facade_amber");

  // 28 radial V-strut / diagonal steel tripod columns supporting La Nube canopy
  const nStruts = 28;
  for (let i = 0; i < nStruts; i++) {
    const a = (TAU * i) / nStruts;
    const ca = Math.cos(a), sa = Math.sin(a);
    const basePt = [34.2 * ca, BERM_H - 0.8, 27.2 * sa];
    const topL = [37.4 * Math.cos(a - 0.065), 27.6, 29.8 * Math.sin(a - 0.065)];
    const topR = [37.4 * Math.cos(a + 0.065), 27.6, 29.8 * Math.sin(a + 0.065)];
    const innerTie = [31.0 * ca, 26.2, 24.4 * sa];
    addStrut(pFacSteel, basePt, topL, 0.34, 0.24, 8, C_STEEL);
    addStrut(pFacSteel, basePt, topR, 0.34, 0.24, 8, C_STEEL);
    addStrut(pFacSteel, basePt, innerTie, 0.22, 0.16, 6, shadeColor(C_STEEL, 1.15));
    // Sculpted cantera pedestal collar at the berm rim
    addCylPooled(pFacCant, basePt[0], BERM_H - 1.5, basePt[2], 0.72, 0.56, 1.2, 10, C_CANTERA);
  }

  // Secondary N, E, W recessed entry portals carved into the volcano berm
  const secondaryPortals = [
    { ang: Math.PI * 1.5, w: 6.4, h: 4.5, d: 6.5 }, // North (-Z)
    { ang: 0.0, w: 5.8, h: 4.3, d: 6.2 },           // East (+X)
    { ang: Math.PI, w: 5.8, h: 4.3, d: 6.2 },       // West (-X)
  ];
  for (const pt of secondaryPortals) {
    const ca = Math.cos(pt.ang), sa = Math.sin(pt.ang);
    const px = (BERM_RX_OUT - 3.6) * ca;
    const pz = (BERM_RZ_OUT - 3.6) * sa;
    const yaw = -pt.ang + Math.PI * 0.5;
    // Left and right wing jambs
    const tx = -sa, tz = ca;
    for (const side of [-1, 1]) {
      const jx = px + tx * side * (pt.w * 0.5 + 0.9);
      const jz = pz + tz * side * (pt.w * 0.5 + 0.9);
      addBoxPooled(pFacCant, jx, pt.h * 0.5 + 0.2, jz, 1.8, pt.h + 0.4, pt.d, C_CANTERA, { yaw });
      addBoxPooled(pFacSteel, jx, pt.h + 0.5, jz, 2.0, 0.35, pt.d + 0.4, C_STEEL, { yaw });
    }
    // Portal header lintel & amber light strip
    addBoxPooled(pFacCant, px, pt.h + 0.85, pz, pt.w + 3.6, 1.35, pt.d + 0.4, C_CANTERA, { yaw });
    addBoxPooled(pFacAmber, px + ca * 2.8, pt.h + 0.15, pz + sa * 2.8, pt.w + 0.4, 0.22, 0.4, C_AMBER, { yaw });
    // Dark vestibule backing
    addBoxPooled(pFacSteel, px - ca * 1.8, pt.h * 0.5 + 0.16, pz - sa * 1.8, pt.w + 0.2, pt.h, 0.4, shadeColor(C_STEEL, 0.72), { yaw });
  }

  // Radial concrete retaining ribs marching around the lower berm perimeter
  for (let i = 0; i < 36; i++) {
    const a = (TAU * i) / 36;
    if (isSouthEntranceAngle(a) || isCardinalPortalAngle(a)) continue;
    const x = (BERM_RX_OUT - 0.8) * Math.cos(a);
    const z = (BERM_RZ_OUT - 0.8) * Math.sin(a);
    const yaw = -a + Math.PI * 0.5;
    addBoxPooled(pFacCant, x, 1.35, z, 0.58, 2.2, 2.8, shadeColor(C_CANTERA, 0.92), { yaw });
  }

  // =========================================================================
  // 4. Recessed_Glazing_And_Frames (Concourse ribbon glazing + VIP skybox)
  // =========================================================================
  const grpGlz = scene.createMeshGroup("Recessed_Glazing_And_Frames");
  const pGlzPane = createPrimPool(grpGlz, matGlass, "glazing_panes");
  const pGlzFrame = createPrimPool(grpGlz, matSteel, "glazing_frames");

  // Upper concourse continuous tinted amber glazing ring under the cloud overhang
  addEllipticalRing(pGlzPane, 33.4, 26.4, 33.9, 26.9, BERM_H - 0.2, BERM_H + 3.4, 72, [0.46, 0.36, 0.26, 1], { skipBottom: true });
  // Vertical bronze mullions on the concourse glazing ring
  const nMull = 72;
  for (let i = 0; i < nMull; i++) {
    const a = (TAU * i) / nMull;
    const x = 34.05 * Math.cos(a);
    const z = 27.05 * Math.sin(a);
    const yaw = -a + Math.PI * 0.5;
    addBoxPooled(pGlzFrame, x, BERM_H + 1.6, z, 0.16, 3.8, 0.32, C_STEEL, { yaw });
  }
  // Horizontal transom rails
  addEllipticalRing(pGlzFrame, 33.3, 26.3, 34.25, 27.25, BERM_H + 1.65, BERM_H + 1.88, 72, C_STEEL, { skipBottom: true });
  addEllipticalRing(pGlzFrame, 33.3, 26.3, 34.25, 27.25, BERM_H + 3.35, BERM_H + 3.65, 72, C_STEEL, { skipBottom: true });

  // Inner VIP skybox glass ribbon overlooking the pitch
  addEllipticalRing(pGlzPane, 29.5, 22.8, 29.9, 23.2, 13.8, 16.0, 56, [0.42, 0.33, 0.24, 1], { skipBottom: true });
  addEllipticalRing(pGlzFrame, 29.4, 22.7, 30.1, 23.4, 16.0, 16.3, 56, C_STEEL, { skipBottom: true });

  // =========================================================================
  // 5. Cornice_And_Parapet_Trim (Crater coping, louvers, warm-amber LEDs)
  // =========================================================================
  const grpTrim = scene.createMeshGroup("Cornice_And_Parapet_Trim");
  const pTrimCant = createPrimPool(grpTrim, matCantera, "trim_cant");
  const pTrimSteel = createPrimPool(grpTrim, matSteel, "trim_steel");
  const pTrimGlow = createPrimPool(grpTrim, matAmberGlow, "trim_amber_glow");
  const pTrimOrange = createPrimPool(grpTrim, matOrangeGlow, "trim_orange_glow");

  // Stepped concrete crater rim coping ring
  addEllipticalRing(pTrimCant, 32.8, 25.8, 35.8, 28.8, BERM_H - 0.65, BERM_H + 0.15, 84, C_CLOUD);
  addEllipticalRing(pTrimSteel, 33.2, 26.2, 35.3, 28.3, BERM_H + 0.15, BERM_H + 0.42, 84, C_STEEL);

  // Horizontal bronze sun-shading louvers circling the upper concourse
  for (let l = 0; l < 3; l++) {
    addEllipticalRing(
      pTrimSteel,
      34.3 + l * 0.15,
      27.3 + l * 0.15,
      34.85 + l * 0.15,
      27.85 + l * 0.15,
      BERM_H + 3.8 + l * 0.72,
      BERM_H + 4.02 + l * 0.72,
      72,
      shadeColor(C_AMBER, 0.72)
    );
  }

  // Night-ready warm-amber emissive LED contour strip beneath the floating cloud canopy
  addEllipticalRing(pTrimGlow, 37.2, 29.8, 37.8, 30.4, 26.85, 27.22, 84, C_AMBER);
  // Warm orange accent strip wrapping the crater rim lip
  addEllipticalRing(pTrimOrange, 35.65, 28.65, 36.0, 29.0, BERM_H - 0.15, BERM_H + 0.18, 84, C_ORANGE);

  // =========================================================================
  // 6. Roof_Cupola_Or_Azotea_Detail ("La Nube" undulating PTFE tensile cloud)
  // =========================================================================
  const grpRoof = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
  const pRoofCloud = createPrimPool(grpRoof, matCloud, "roof_cloud_ptfe");
  const pRoofSteel = createPrimPool(grpRoof, matSteel, "roof_truss_steel");
  const pRoofGlow = createPrimPool(grpRoof, matAmberGlow, "roof_floodlights");

  // Sculpted double-curved outer shell of La Nube (top surface)
  const evalCloud = (u, v, isBottom) => {
    const ang = u * TAU;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    // v=0 inner oculus edge, v=1 outer floating rim
    const rx = 20.5 + (42.8 - 20.5) * v;
    const rz = 14.5 + (34.6 - 14.5) * v;
    // Iconic billowing cloud wave silhouette
    const arch = Math.sin(v * Math.PI);
    const wave =
      0.92 * Math.sin(ang * 2.0) * (0.4 + 0.6 * arch) +
      0.42 * Math.cos(ang * 6.0) * v +
      0.26 * Math.sin(ang * 12.0) * arch;
    const baseY = 27.6 + 3.8 * arch + wave + (1 - v) * 1.4;
    const thickness = isBottom ? -(0.85 + 1.05 * arch) : 0.0;
    return [rx * ca, baseY + thickness, rz * sa];
  };

  addParametricPatch(
    pRoofCloud,
    128,
    20,
    (u, v) => evalCloud(u, v, false),
    (u, v) => {
      const rib = Math.cos(u * TAU * 28.0) * 0.5 + 0.5;
      return shadeColor(C_CLOUD, 0.94 + rib * 0.06 + v * 0.04);
    },
    { uvScaleU: 16, uvScaleV: 6, aoStrength: 0.14 }
  );
  addParametricPatch(
    pRoofCloud,
    128,
    16,
    (u, v) => evalCloud(u, v, true),
    (u, v) => shadeColor(C_CLOUD_SHADE, 0.88 + v * 0.08),
    { uvScaleU: 16, uvScaleV: 5, aoStrength: 0.28, flip: true }
  );

  // Outer perimeter fascia edge closing top and bottom PTFE shells
  addEllipticalRing(pRoofCloud, 42.1, 33.9, 43.0, 34.8, 27.1, 28.45, 84, C_CLOUD);
  // Inner oculus collar ring
  addEllipticalRing(pRoofSteel, 20.1, 14.1, 21.1, 15.1, 28.0, 29.35, 72, C_STEEL);

  // Radial roof steel ribs spanning between oculus ring and outer rim
  const nRibs = 28;
  for (let i = 0; i < nRibs; i++) {
    const a = (TAU * i) / nRibs;
    const pIn = evalCloud(i / nRibs, 0.02, true);
    const pMid = evalCloud(i / nRibs, 0.52, true);
    const pOut = evalCloud(i / nRibs, 0.96, true);
    addTubePooled(pRoofSteel, [pIn, pMid, pOut], 0.20, 6, C_STEEL);
  }

  // Suspended warm-amber stadium floodlight halo ring under the oculus
  addEllipticalRing(pRoofSteel, 20.5, 14.5, 21.4, 15.4, 27.4, 27.85, 64, C_STEEL);
  for (let i = 0; i < 32; i++) {
    const a = (TAU * i) / 32;
    const fx = 21.0 * Math.cos(a);
    const fz = 15.0 * Math.sin(a);
    const yaw = -a + Math.PI * 0.5;
    addBoxPooled(pRoofGlow, fx, 27.28, fz, 0.95, 0.22, 0.42, C_AMBER, { yaw });
  }

  // Screened concourse mechanical HVAC units tucked on upper service ring
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8 + 0.39;
    const mx = 31.8 * Math.cos(a);
    const mz = 24.8 * Math.sin(a);
    const yaw = -a + Math.PI * 0.5;
    addBoxPooled(pRoofSteel, mx, BERM_H + 0.72, mz, 3.4, 1.3, 2.0, shadeColor(C_STEEL, 0.95), { yaw });
    addBoxPooled(pRoofCloud, mx, BERM_H + 1.44, mz, 3.6, 0.16, 2.2, C_CLOUD, { yaw });
  }

  // =========================================================================
  // 7. Plaza_Bollards_Trees_Lamps (Trees in pits, streetlamps, benches, bollards)
  // =========================================================================
  const grpProps = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
  const pPropSteel = createPrimPool(grpProps, matSteel, "props_steel");
  const pPropCant = createPrimPool(grpProps, matCantera, "props_cant");
  const pPropAmber = createPrimPool(grpProps, matAmberGlow, "props_lamps_glow");
  const pPropLeaf = createPrimPool(grpProps, matFoliage, "props_tree_leaves");
  const pPropWood = createPrimPool(grpProps, matCantera, "props_wood_benches");

  // Off-asphalt trees strictly inside raised concrete tree pits
  for (const [tx, tz, _ang, idx] of treeCoords) {
    addTree(pPropSteel, pPropLeaf, tx, CURB_H + 0.12, tz, 0.92 + (idx % 3) * 0.12, idx + 3, C_TURF, C_AMBER);
  }

  // Pedestrian plaza lamps ringing the explanada
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16;
    const lx = 47.0 * Math.cos(a);
    const lz = 39.8 * Math.sin(a);
    if (Math.abs(lx) > PLAZA_W * 0.5 - 3.0) continue;
    if (Math.abs(lz + 1.2) > PLAZA_D * 0.5 - 4.0) continue;
    addLamp(pPropSteel, pPropAmber, lx, CURB_H, lz, 5.8, -a + Math.PI * 0.5);
  }

  // Cast-bronze security bollards flanking Circuito JVC approach and plaza rim
  for (let i = 0; i < 40; i++) {
    const a = (TAU * i) / 40;
    const bx = 48.2 * Math.cos(a);
    const bz = 40.4 * Math.sin(a);
    if (Math.abs(bx) > PLAZA_W * 0.5 - 2.6 || Math.abs(bz + 1.2) > PLAZA_D * 0.5 - 4.2) continue;
    if (Math.abs(bx) < 5.2 && bz > 30) continue; // Keep entrance_main mouth wide open!
    addCylPooled(pPropSteel, bx, CURB_H, bz, 0.14, 0.12, 0.92, 10, C_STEEL);
    addCylPooled(pPropAmber, bx, CURB_H + 0.78, bz, 0.125, 0.125, 0.08, 10, C_AMBER);
  }

  // Sculpted stone & warm-wood plaza benches flanking the +Z ceremonial walkway
  for (const sx of [-1, 1]) {
    for (const bz of [38.0, 41.0]) {
      const bx = sx * 9.8;
      addBoxPooled(pPropCant, bx, CURB_H + 0.24, bz, 0.48, 0.48, 2.8, C_CANTERA);
      addBoxPooled(pPropWood, bx, CURB_H + 0.51, bz, 0.68, 0.10, 3.0, C_AMBER);
    }
  }

  // Flanking warm-lit directional totems along Circuito JVC entrance
  for (const sx of [-1, 1]) {
    addBoxPooled(pPropSteel, sx * 7.8, CURB_H + 1.9, 41.5, 0.85, 3.8, 0.34, C_STEEL);
    addBoxPooled(pPropAmber, sx * 7.8, CURB_H + 2.4, 41.7, 0.58, 1.8, 0.06, C_ORANGE);
  }

  // =========================================================================
  // 8. entrance_main (TRUE OPEN walkable portal facing +Z Circuito JVC)
  // =========================================================================
  // Centered at X=0, facadeZ=36.0, widthM=6.8, heightM=4.6, hollowDepthM=7.2
  const grpEnt = scene.createMeshGroup("entrance_main");
  const pEntCant = createPrimPool(grpEnt, matCantera, "ent_cant");
  const pEntSteel = createPrimPool(grpEnt, matSteel, "ent_steel");
  const pEntGlass = createPrimPool(grpEnt, matGlass, "ent_glass");
  const pEntGlow = createPrimPool(grpEnt, matAmberGlow, "ent_glow");
  const pEntOrange = createPrimPool(grpEnt, matOrangeGlow, "ent_orange");

  const entZFront = 36.6;
  const entDepth = 7.4;
  const entZMid = entZFront - entDepth * 0.5;
  const entW = 6.8;
  const entH = 4.6;

  // Paved continuous walkable floor slab inside the hollow vestibule
  addBoxPooled(pEntCant, 0, CURB_H + 0.03, entZMid, entW + 2.0, 0.06, entDepth + 1.4, shadeColor(C_CANTERA, 1.04));

  // Left & Right sculpted splayed concrete portal walls (never blocking the center opening!)
  for (const sx of [-1, 1]) {
    const wx = sx * (entW * 0.5 + 1.25);
    addBoxPooled(pEntCant, wx, CURB_H + entH * 0.5 + 0.35, entZMid, 2.5, entH + 0.7, entDepth, C_CANTERA);
    // Exterior angled fins framing the opening
    addBoxPooled(pEntSteel, sx * (entW * 0.5 + 0.22), CURB_H + entH * 0.5, entZFront - 0.15, 0.44, entH, 0.55, C_STEEL);
    // Interior vertical warm-amber cove light strips
    addBoxPooled(pEntGlow, sx * (entW * 0.5 - 0.04), CURB_H + entH * 0.5, entZMid, 0.10, entH - 0.6, 0.18, C_AMBER);
    addBoxPooled(pEntGlow, sx * (entW * 0.5 - 0.04), CURB_H + entH * 0.5, entZMid - 2.2, 0.10, entH - 0.6, 0.18, C_AMBER);
    // Exterior angled berm wing buttresses blending into the volcano slope
    addBoxPooled(pEntCant, sx * (entW * 0.5 + 3.2), CURB_H + 2.4, entZMid - 1.2, 2.0, 4.8, 5.2, shadeColor(C_CANTERA, 0.94));
    // Flanking turnstile bollard islands (leaving center 4.6m completely unobstructed)
    addBoxPooled(pEntSteel, sx * 2.75, CURB_H + 0.52, entZFront - 2.2, 0.32, 0.96, 1.4, C_STEEL);
  }

  // Upper lintel / transom beam ABOVE the 4.6m tall opening (open underneath!)
  addBoxPooled(pEntCant, 0, CURB_H + entH + 1.15, entZMid, entW + 5.0, 2.3, entDepth, C_CANTERA);
  // Recessed glazing transom above the portal mouth
  addBoxPooled(pEntGlass, 0, CURB_H + entH + 0.72, entZFront - 0.25, entW - 0.2, 1.1, 0.18, [0.42, 0.33, 0.24, 1]);
  for (let m = -2; m <= 2; m++) {
    addBoxPooled(pEntSteel, m * 1.4, CURB_H + entH + 0.72, entZFront - 0.16, 0.12, 1.16, 0.22, C_STEEL);
  }

  // Cantilevered steel + warm-amber marquee canopy projecting forward toward Circuito JVC
  addBoxPooled(pEntSteel, 0, CURB_H + entH + 0.26, entZFront + 1.45, entW + 5.8, 0.38, 3.2, C_STEEL);
  addBoxPooled(pEntOrange, 0, CURB_H + entH + 0.26, entZFront + 3.06, entW + 5.6, 0.18, 0.12, C_ORANGE);
  addBoxPooled(pEntGlow, 0, CURB_H + entH + 0.04, entZFront + 1.35, entW + 4.2, 0.06, 2.4, C_AMBER);
  // Ceiling coffer light bars inside the hollow vestibule
  for (const cz of [entZFront - 1.5, entZFront - 3.7, entZFront - 5.9]) {
    addBoxPooled(pEntGlow, 0, CURB_H + entH - 0.05, cz, entW - 1.2, 0.08, 0.34, C_AMBER);
  }

  // =========================================================================
  // Assemble strict hierarchical glTF scene graph
  // =========================================================================
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const partGroups = [
    ["Plaza_Plinth_And_Steps", grpPlaza],
    ["Primary_Architectural_Volume", grpVol],
    ["Sculpted_Facade_Or_Colonade", grpFac],
    ["Recessed_Glazing_And_Frames", grpGlz],
    ["Cornice_And_Parapet_Trim", grpTrim],
    ["Roof_Cupola_Or_Azotea_Detail", grpRoof],
    ["Plaza_Bollards_Trees_Lamps", grpProps],
    ["entrance_main", grpEnt],
  ];
  const childIndices = partGroups.map(([name, g]) => scene.addNode({ name, mesh: g.index }));
  scene.addNode({
    name: rootName,
    children: childIndices,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
  });

  const stats = scene.writeGlb(outGlb);

  const partsList = [rootName, ...partGroups.map(([name]) => name)];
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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: partsList,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: entZFront,
        widthM: entW,
        heightM: entH,
        hollowDepthM: entDepth,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `[BUILT] ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.kb} KB | ${stats.nodes} nodes | minY=${stats.bboxMin[1]} maxY=${stats.bboxMax[1]}`
  );
}

buildL115();
