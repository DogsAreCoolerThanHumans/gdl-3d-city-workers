#!/usr/bin/env node
/**
 * Wave-8 Vehicle Builder: V60
 * Cuatrimoto Patrulla Parque Metropolitano (Guadalajara)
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
const SHARD_ID = "V60";
const BUILDER_NAME = "build_V60.mjs";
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

function evalSpline(knots, z) {
  if (z <= knots[0][0]) return knots[0][1];
  const last = knots[knots.length - 1];
  if (z >= last[0]) return last[1];
  for (let i = 0; i < knots.length - 1; i++) {
    const [z0, v0] = knots[i];
    const [z1, v1] = knots[i + 1];
    if (z >= z0 && z <= z1) {
      return v0 + (v1 - v0) * smoothstep(z0, z1, z);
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
    const ivP = Math.max(0, iv - 1);
    const ivN = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuP = Math.max(0, iu - 1);
      const iuN = Math.min(nu, iu + 1);
      const p = gridPts[iv * (nu + 1) + iu];
      const pu0 = gridPts[iv * (nu + 1) + iuP];
      const pu1 = gridPts[iv * (nu + 1) + iuN];
      const pv0 = gridPts[ivP * (nu + 1) + iu];
      const pv1 = gridPts[ivN * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 0.72));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2], nx, ny, nz, u * uvScaleU, v * uvScaleV,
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
      if (!flip) mb.addQuad(a, b, c, d);
      else mb.addQuad(a, d, c, b);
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
    if (flip) { nxBase = -nxBase; nrBase = -nrBase; }

    const baseCol = typeof rgbaOrFn === "function" ? rgbaOrFn(s, (r0 + r1) * 0.5, (xo0 + xo1) * 0.5) : rgbaOrFn;
    const emitRing = (xo, r) => {
      const start = mb.vertexCount;
      for (let i = 0; i <= nSeg; i++) {
        const a = (TAU * i) / nSeg;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const y = cy + r * sa;
        const z = cz + r * ca;
        const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.45, 0.20, 1.0), 0.30, 1.04);
        mb.addVertex(cx + xo, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, s / profile.length, shadeColor(baseCol, f));
      }
      return start;
    };

    const s0 = emitRing(xo0, r0);
    const s1 = emitRing(xo1, r1);
    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (!flip) {
        if (deg0) mb.addTriangle(s0 + i, s1 + i, s1 + i + 1);
        else if (deg1) mb.addTriangle(s0 + i, s1 + i, s0 + i + 1);
        else mb.addQuad(s0 + i, s1 + i, s1 + i + 1, s0 + i + 1);
      } else {
        if (deg0) mb.addTriangle(s0 + i, s1 + i + 1, s1 + i);
        else if (deg1) mb.addTriangle(s0 + i, s0 + i + 1, s1 + i);
        else mb.addQuad(s0 + i, s0 + i + 1, s1 + i + 1, s1 + i);
      }
    }
  }
}

function addOrientedBlock(pool, center, tangentDir, radialDir, lenT, lenR, lenX, rgba, opts = {}) {
  const mb = pool.get(32);
  const t = norm3(...tangentDir);
  const r = norm3(...radialDir);
  const x = norm3(...cross3(r[0], r[1], r[2], t[0], t[1], t[2]));
  const pt = (st, sr, sx) => [
    center[0] + t[0] * st * lenT * 0.5 + r[0] * sr * lenR * 0.5 + x[0] * sx * lenX * 0.5,
    center[1] + t[1] * st * lenT * 0.5 + r[1] * sr * lenR * 0.5 + x[1] * sx * lenX * 0.5,
    center[2] + t[2] * st * lenT * 0.5 + r[2] * sr * lenR * 0.5 + x[2] * sx * lenX * 0.5,
  ];
  const v000 = pt(-1, -1, -1), v100 = pt(1, -1, -1), v110 = pt(1, 1, -1), v010 = pt(-1, 1, -1);
  const v001 = pt(-1, -1, 1), v101 = pt(1, -1, 1), v111 = pt(1, 1, 1), v011 = pt(-1, 1, 1);
  mb.addFlatQuad(v001, v101, v111, v011, rgba, opts);
  mb.addFlatQuad(v100, v000, v010, v110, rgba, opts);
  mb.addFlatQuad(v101, v100, v110, v111, shadeColor(rgba, 0.94), opts);
  mb.addFlatQuad(v000, v001, v011, v010, shadeColor(rgba, 0.94), opts);
  mb.addFlatQuad(v011, v111, v110, v010, shadeColor(rgba, 1.05), opts);
  mb.addFlatQuad(v000, v100, v101, v001, shadeColor(rgba, 0.85), opts);
}

function addCoilSpring(pool, pTop, pBot, coilRadius, wireRadius, turns, col) {
  const segs = turns * 10;
  const dx = pBot[0] - pTop[0], dy = pBot[1] - pTop[1], dz = pBot[2] - pTop[2];
  const axis = norm3(dx, dy, dz);
  const ref = Math.abs(axis[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0];
  const u = norm3(...cross3(axis[0], axis[1], axis[2], ref[0], ref[1], ref[2]));
  const v = norm3(...cross3(axis[0], axis[1], axis[2], u[0], u[1], u[2]));
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = t * turns * TAU;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    pts.push([
      pTop[0] + dx * t + (u[0] * ca + v[0] * sa) * coilRadius,
      pTop[1] + dy * t + (u[1] * ca + v[1] * sa) * coilRadius,
      pTop[2] + dz * t + (u[2] * ca + v[2] * sa) * coilRadius,
    ]);
  }
  pool.get(segs * 14).addTube(pts, wireRadius, 6, col, { groundY: 0.0 });
}

function buildV60() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V60_Cuatrimoto_Patrulla_Parque_Metropolitano");

  // Strictly Zero-Blue Parque Metropolitano Patrol ATV PBR Materials
  const matBodyPaint = scene.addMaterial("Carroceria_Patrulla_Verde_Y_Marfil", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.30,
    doubleSided: true,
  });
  const matChassisMatte = scene.addMaterial("Chasis_Acero_Y_Neumaticos_ATV", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matAlloyMetal = scene.addMaterial("Aleacion_Bronce_Rines_Y_Escape", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.22,
    doubleSided: true,
  });
  const matSeatVinyl = scene.addMaterial("Asiento_Vinil_Y_Grips", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
    doubleSided: true,
  });
  const matTintVisor = scene.addMaterial("Parabrisas_Policarbonato_Ambar", {
    baseColorFactor: [0.34, 0.26, 0.18, 0.44],
    metallicFactor: 0.12,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matWarmLed = scene.addMaterial("Faros_Y_Torreta_Ambar_Verde", {
    baseColorFactor: [1.0, 0.86, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.12,
    emissiveFactor: [0.98, 0.54, 0.10],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json: ["#E8E5DF","#FF6B00","#2D6A4F","#2A2826","#D8914E","#B83B28"]
  const colIvory = hexToLinear("#E8E5DF");
  const colOrange = hexToLinear("#FF6B00");
  const colGreen = hexToLinear("#2D6A4F");
  const colCharcoal = hexToLinear("#2A2826");
  const colBronze = hexToLinear("#D8914E");
  const colCrimson = hexToLinear("#B83B28");
  const colTire = hexToLinear("#1B1917");
  const colSteel = hexToLinear("#D2CFC9");
  const colAmber = hexToLinear("#FFB74D");
  const colWarmWhite = hexToLinear("#FFF2D0");

  // Exact ATV Dimensions (+Z Front, +X Left, -X Right) strictly within 1.24 x 1.32 x 2.25 m:
  const R_TIRE_OUTER = 0.2950; // Axle center Y = 0.2950 m -> bottom tread lugs rest strictly at Y = 0.0000 m!
  const R_CARCASS = 0.2730;
  const LUG_H = R_TIRE_OUTER - R_CARCASS; // 0.022 m deep off-road lugs
  const Z_FRONT = 0.65;
  const Z_REAR = -0.65;
  const X_TRACK = 0.495; // outer tire edge: front 0.600m (1.20m), rear 0.615m (1.23m <= 1.24m!)

  const nodeMap = new Map();

  // =========================================================================
  // 1. Chassis_Body_Shell (Sculpted ATV Fenders, Cowling, Engine, Suspension, Exhaust, Racks, Cargo Box)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const poolPaint = createPrimPool(grp, matBodyPaint, "atv_body_shell");
    const poolMatte = createPrimPool(grp, matChassisMatte, "atv_frame_engine");
    const poolMetal = createPrimPool(grp, matAlloyMetal, "atv_suspension_exhaust");
    const poolGlow = createPrimPool(grp, matWarmLed, "atv_livery_refl");

    // Heavy double-cradle tubular steel frame rails + aluminum underbody skid plate
    for (const sx of [-0.19, 0.19]) {
      poolMatte.get(180).addTube([[sx, 0.29, -0.96], [sx, 0.26, -0.45], [sx, 0.25, 0.45], [sx, 0.30, 0.90]], 0.024, 8, colCharcoal, { groundY: 0.0 });
      poolMatte.get(120).addTube([[sx, 0.56, -0.92], [sx, 0.56, 0.42], [sx * 0.85, 0.68, 0.84]], 0.020, 7, colCharcoal, { groundY: 0.0 });
      // Footwell side tubular nerf stepbars
      poolMatte.get(100).addTube([[sx * 1.15, 0.31, -0.30], [sx * 2.15, 0.32, -0.26], [sx * 2.15, 0.32, 0.26], [sx * 1.15, 0.31, 0.30]], 0.018, 7, colCharcoal, { groundY: 0.0 });
    }
    poolMetal.get(64).addBox(0, 0.235, 0.0, 0.42, 0.026, 1.38, colSteel, { groundY: 0.0 });

    // Sculpted V-twin engine crankcase block with finned cylinder barrels & CVT housing
    poolMatte.get(120).addBox(0, 0.43, -0.02, 0.34, 0.28, 0.48, shadeColor(colCharcoal, 1.25), { groundY: 0.0 });
    for (const czOff of [-0.10, 0.10]) {
      for (let f = 0; f < 6; f++) {
        poolMetal.get(32).addBox(0, 0.56 + f * 0.024, czOff, 0.26, 0.010, 0.14, colSteel, { groundY: 0.0 });
      }
    }
    poolMetal.get(80).addBox(0.19, 0.42, -0.04, 0.10, 0.20, 0.42, shadeColor(colCharcoal, 1.35), { groundY: 0.0 });
    // Bolt ring on CVT cover
    for (let cb = 0; cb < 8; cb++) {
      const a = (TAU * cb) / 8;
      poolMetal.get(28).addBox(0.245, 0.42 + Math.sin(a) * 0.068, -0.04 + Math.cos(a) * 0.16, 0.014, 0.014, 0.014, colBronze, { groundY: 0.0 });
    }

    // Front radiator shroud core, cooling fan shroud & angled horizontal louvers
    poolMatte.get(180).addBox(0, 0.62, 0.72, 0.46, 0.24, 0.08, colCharcoal, { groundY: 0.0 });
    for (let lv = 0; lv < 7; lv++) {
      poolMetal.get(32).addBox(0, 0.52 + lv * 0.032, 0.76, 0.42, 0.014, 0.022, colSteel, { groundY: 0.0 });
    }
    for (let fn = 0; fn < 6; fn++) {
      const fa = (TAU * fn) / 6;
      poolMatte.get(28).addBox(Math.cos(fa) * 0.055, 0.62 + Math.sin(fa) * 0.055, 0.695, 0.032, 0.095, 0.012, colCharcoal, { yaw: 0.25, groundY: 0.0 });
    }

    // Footwell floorboards + serrated steel grip footpegs (both sides)
    for (const sx of [-1, 1]) {
      poolMatte.get(96).addBox(sx * 0.36, 0.325, -0.02, 0.28, 0.032, 0.52, colCharcoal, { groundY: 0.0 });
      poolMetal.get(64).addBox(sx * 0.44, 0.352, -0.04, 0.14, 0.028, 0.10, colSteel, { groundY: 0.0 });
      for (let pg = -2; pg <= 2; pg++) {
        poolMetal.get(24).addBox(sx * 0.44 + pg * 0.024, 0.368, -0.04, 0.010, 0.016, 0.08, colBronze, { groundY: 0.0 });
      }
    }

    // Front & Rear Differential Cases + Independent Double-Wishbone A-Arms + Coiled Shock Struts!
    for (const [zAxle, isFront] of [[Z_FRONT, true], [Z_REAR, false]]) {
      poolMatte.get(64).addBox(0, R_TIRE_OUTER, zAxle, 0.24, 0.19, 0.24, shadeColor(colCharcoal, 1.2), { groundY: 0.0 });
      for (const sx of [-1, 1]) {
        const xIn = sx * 0.13;
        const xOut = sx * (X_TRACK - 0.14);
        // Lower A-arm wishbone
        poolMatte.get(96).addTube([[xIn, 0.28, zAxle - 0.12], [xOut, 0.26, zAxle], [xIn, 0.28, zAxle + 0.12]], 0.016, 8, colCharcoal, { groundY: 0.0 });
        // Upper A-arm wishbone
        poolMatte.get(96).addTube([[xIn, 0.41, zAxle - 0.10], [xOut, 0.38, zAxle], [xIn, 0.41, zAxle + 0.10]], 0.014, 8, colCharcoal, { groundY: 0.0 });
        // Drive CV half-shaft & rubber boot
        poolMetal.get(64).addTube([[xIn, R_TIRE_OUTER, zAxle], [xOut, R_TIRE_OUTER, zAxle]], 0.014, 8, colSteel, { groundY: 0.0 });
        poolMatte.get(64).addSphere(sx * 0.20, R_TIRE_OUTER, zAxle, 0.038, 0.036, 0.036, 8, 10, colTire, { groundY: 0.0 });
        // Shock absorber damper tube + piggyback reservoir canister + bright safety-orange coil spring!
        const pTop = [sx * 0.22, isFront ? 0.64 : 0.63, zAxle + (isFront ? -0.02 : 0.02)];
        const pBot = [sx * 0.34, 0.30, zAxle];
        poolMetal.get(64).addTube([pTop, pBot], 0.014, 8, colSteel, { groundY: 0.0 });
        poolMetal.get(64).addCylinder(sx * 0.22, isFront ? 0.56 : 0.55, zAxle + (isFront ? 0.045 : -0.045), 0.018, 0.018, 0.095, 10, colBronze, { groundY: 0.0 });
        addCoilSpring(poolPaint, pTop, pBot, 0.034, 0.009, 8, colOrange);
      }
    }

    // Swept stainless steel exhaust header pipe curving along -X right side into muffler canister + heat shield
    poolMetal.get(220).addTube([
      [-0.08, 0.56, 0.12], [-0.22, 0.58, 0.06], [-0.24, 0.52, -0.22],
      [-0.22, 0.58, -0.48], [-0.26, 0.61, -0.78],
    ], 0.024, 12, shadeColor(colBronze, 0.92), { groundY: 0.0 });
    poolMetal.get(160).addTube([[-0.26, 0.61, -0.64], [-0.26, 0.61, -1.00]], 0.056, 16, colSteel, { groundY: 0.0 });
    poolMatte.get(40).addBox(-0.26, 0.61, -1.02, 0.065, 0.065, 0.045, colCharcoal, { groundY: 0.0 });
    poolMatte.get(40).addBox(-0.32, 0.61, -0.82, 0.018, 0.075, 0.28, shadeColor(colCharcoal, 1.3), { groundY: 0.0 });

    // SCULPTED ATV CENTRAL BODY COWLING (Hood Nose -> Tank Shroud -> Tail Cowl)
    const hoodY = [[-1.06, 0.72], [-0.88, 0.78], [-0.55, 0.75], [-0.10, 0.72], [0.22, 0.85], [0.46, 0.86], [0.80, 0.79], [1.02, 0.66], [1.06, 0.56]];
    const hoodW = [[-1.06, 0.24], [-0.85, 0.34], [-0.45, 0.30], [0.0, 0.24], [0.35, 0.28], [0.70, 0.33], [0.96, 0.27], [1.06, 0.18]];
    addParametricPatch(
      poolPaint,
      36,
      20,
      (u, v) => {
        const z = -1.06 + u * 2.12;
        const s = (v - 0.5) * 2.0; // -1..+1
        const w = evalSpline(hoodW, z);
        const yTop = evalSpline(hoodY, z);
        const crown = (1 - s * s) * 0.065;
        const sideDrop = Math.abs(s) > 0.72 ? (Math.abs(s) - 0.72) * 0.78 : 0;
        const scoop = z > 0.42 && z < 0.78 && Math.abs(s) < 0.36 ? 0.036 * Math.sin(((z - 0.42) / 0.36) * Math.PI) : 0;
        return [s * w, yTop + crown - sideDrop + scoop, z];
      },
      (u, v) => {
        const z = -1.06 + u * 2.12;
        const sa = Math.abs((v - 0.5) * 2.0);
        if (sa > 0.48 && sa < 0.68 && z > 0.30 && z < 0.90) return colOrange;
        if (sa < 0.42 && z > 0.46 && z < 0.96) return colIvory;
        if (sa < 0.30 && z < -0.58) return colIvory;
        return colGreen;
      },
      { groundY: 0.0, uvScaleU: 2.2, uvScaleV: 1.0 }
    );

    // Side body fairings closing engine cowls along left/right
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolPaint,
        24,
        10,
        (u, v) => {
          const z = -0.78 + u * 1.62;
          const xBase = sx * (0.20 + 0.06 * Math.sin(u * Math.PI));
          const x = xBase + sx * (1 - v) * 0.065;
          const y = 0.40 + v * 0.36;
          return [x, y, z];
        },
        (u, v) => (v > 0.62 ? colIvory : v > 0.44 && u > 0.2 && u < 0.8 ? colOrange : colGreen),
        { flip: sx > 0, groundY: 0.0 }
      );
    }

    // 4 SCULPTED FLARED WHEEL-ARCH FENDERS (Front FL/FR + Rear RL/RR) wrapping wide knobby tires!
    const buildFender = (sx, zCenter, zHalf, wInner, wOuter, yPeak, dropF, dropB) => {
      addParametricPatch(
        poolPaint,
        22,
        12,
        (u, v) => {
          const z = zCenter - zHalf + u * zHalf * 2;
          const s = (u - 0.5) * 2; // -1..+1
          const xAbs = wInner + v * (wOuter - wInner);
          const archDrop = Math.pow(Math.abs(s), 1.9) * (s > 0 ? dropF : dropB);
          const outerLip = v > 0.78 ? (v - 0.78) * 0.28 : 0;
          return [sx * xAbs, yPeak - archDrop - outerLip, z];
        },
        (_u, v) => (v > 0.84 ? colCharcoal : v > 0.64 ? colOrange : colGreen),
        { flip: sx > 0, groundY: 0.0 }
      );
      // Black plastic mudflap flare skirt edge under outer arch lip
      addParametricPatch(
        poolMatte,
        18,
        4,
        (u, v) => {
          const z = zCenter - zHalf + u * zHalf * 2;
          const s = (u - 0.5) * 2;
          const archDrop = Math.pow(Math.abs(s), 1.9) * (s > 0 ? dropF : dropB);
          return [sx * (wOuter + v * 0.02), yPeak - archDrop - 0.06 - v * 0.07, z];
        },
        colCharcoal,
        { flip: sx > 0, groundY: 0.0 }
      );
    };
    for (const sx of [-1, 1]) {
      buildFender(sx, Z_FRONT - 0.04, 0.36, 0.22, 0.585, 0.75, 0.22, 0.26);
      buildFender(sx, Z_REAR + 0.02, 0.38, 0.22, 0.600, 0.76, 0.28, 0.24);
    }

    // Front & Rear Tubular Steel Utility Cargo Racks
    const buildRack = (zc, wX, dZ, y) => {
      const hx = wX * 0.5, hz = dZ * 0.5;
      poolMatte.get(220).addTube([
        [-hx, y, zc - hz], [hx, y, zc - hz], [hx, y, zc + hz], [-hx, y, zc + hz], [-hx, y, zc - hz],
      ], 0.015, 7, colCharcoal, { groundY: 0.0 });
      for (let i = -2; i <= 2; i++) {
        poolMatte.get(64).addTube([[-hx, y, zc + i * (dZ * 0.2)], [hx, y, zc + i * (dZ * 0.2)]], 0.010, 6, colCharcoal, { groundY: 0.0 });
      }
      for (const sx of [-hx + 0.12, hx - 0.12]) {
        poolMatte.get(64).addTube([[sx, y - 0.12, zc - hz + 0.06], [sx, y, zc - hz + 0.06]], 0.012, 6, colCharcoal, { groundY: 0.0 });
        poolMatte.get(64).addTube([[sx, y - 0.12, zc + hz - 0.06], [sx, y, zc + hz - 0.06]], 0.012, 6, colCharcoal, { groundY: 0.0 });
      }
    };
    buildRack(0.66, 0.88, 0.44, 0.845);
    buildRack(-0.68, 0.96, 0.54, 0.840);

    // Rear Patrol Lockable Equipment Cargo Hard-Case (Medkit / Radio Box)
    poolMatte.get(120).addBox(0, 0.96, -0.78, 0.78, 0.24, 0.34, colCharcoal, { groundY: 0.0 });
    poolPaint.get(80).addBox(0, 1.07, -0.78, 0.80, 0.055, 0.36, colGreen, { groundY: 0.0 });
    poolGlow.get(40).addBox(0, 0.98, -0.955, 0.56, 0.042, 0.02, colOrange, { groundY: 0.0, aoStrength: 0.02 });
    for (const lx of [-0.26, 0.26]) {
      poolMetal.get(32).addBox(lx, 0.96, -0.955, 0.045, 0.068, 0.022, colSteel, { groundY: 0.0 });
    }

    nodeMap.set("Chassis_Body_Shell", scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Cabin_Glazing_Trim (Tinted Amber Windscreen Visor, Handguards, Mirrors, Trim)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const poolGlass = createPrimPool(grp, matTintVisor, "atv_tinted_visor");
    const poolTrim = createPrimPool(grp, matChassisMatte, "atv_visor_trim");
    const poolMetal = createPrimPool(grp, matAlloyMetal, "atv_mirror_stalks");

    // Sculpted wraparound polycarbonate patrol windscreen (peak Y = 1.19 m)
    addParametricPatch(
      poolGlass,
      24,
      12,
      (u, v) => {
        const s = (u - 0.5) * 2.0; // -1..+1
        const w = 0.29 - v * 0.07;
        const zBase = 0.44 - Math.pow(s, 2) * 0.09 - v * 0.14;
        const y = 0.89 + v * 0.30 - Math.pow(s, 2) * 0.035;
        return [s * w, y, zBase];
      },
      colWarmWhite,
      { groundY: 0.85, aoStrength: 0.05 }
    );
    // Dark rubber perimeter edge trim bezel & billet aluminum mount brackets
    const topPts = [];
    const botPts = [];
    for (let i = 0; i <= 14; i++) {
      const s = (i / 14 - 0.5) * 2;
      topPts.push([s * 0.22, 1.19 - s * s * 0.035, 0.30 - s * s * 0.09]);
      botPts.push([s * 0.29, 0.89 - s * s * 0.035, 0.44 - s * s * 0.09]);
    }
    poolTrim.get(160).addTube(topPts, 0.008, 6, colCharcoal, { groundY: 0.8 });
    poolTrim.get(160).addTube(botPts, 0.012, 6, colCharcoal, { groundY: 0.8 });
    for (const sx of [-0.14, 0.14]) {
      poolMetal.get(80).addTube([[sx, 0.90, 0.41], [sx, 0.99, 0.36], [sx, 1.00, 0.26]], 0.010, 6, colSteel, { groundY: 0.8 });
    }

    // Handlebar wind-deflector handguards (green outer shell + dark backing trim)
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolTrim,
        10,
        6,
        (u, v) => {
          const lx = sx * (0.28 + u * 0.16);
          const ly = 0.96 + v * 0.09;
          const lz = 0.26 - Math.sin(u * Math.PI * 0.7) * 0.04;
          return [lx, ly, lz];
        },
        (_u, v) => (v > 0.65 ? colOrange : colGreen),
        { flip: sx < 0, groundY: 0.8 }
      );
      // Side-view mirrors on angled stalks
      poolMetal.get(80).addTube([[sx * 0.26, 0.98, 0.20], [sx * 0.35, 1.11, 0.18], [sx * 0.39, 1.14, 0.18]], 0.008, 6, colCharcoal, { groundY: 0.9 });
      poolTrim.get(64).addBox(sx * 0.41, 1.15, 0.18, 0.095, 0.068, 0.024, colCharcoal, { yaw: -sx * 0.2, groundY: 0.9 });
      poolGlass.get(32).addBox(sx * 0.41, 1.15, 0.168, 0.082, 0.054, 0.008, colWarmWhite, { yaw: -sx * 0.2, groundY: 0.9 });
    }

    nodeMap.set("Cabin_Glazing_Trim", scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Interior_Seats_Dash (Sculpted Saddle Seat, Handlebars, Digital Dash, Controls)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const poolSeat = createPrimPool(grp, matSeatVinyl, "atv_saddle_grips");
    const poolMetal = createPrimPool(grp, matAlloyMetal, "atv_handlebars_levers");
    const poolDash = createPrimPool(grp, matWarmLed, "atv_dash_oled");

    // Sculpted ergonomic two-tier patrol saddle seat (contour dips under rider, rises at lumbar!)
    addParametricPatch(
      poolSeat,
      28,
      16,
      (u, v) => {
        const z = -0.58 + u * 0.80; // rear -0.58 to tank +0.22
        const s = (v - 0.5) * 2.0;
        const w = 0.21 - 0.06 * smoothstep(0.55, 1.0, u) - 0.02 * (1 - smoothstep(0.0, 0.25, u));
        const profileY = 0.835 - 0.055 * Math.sin(u * Math.PI * 0.85) + (u < 0.22 ? 0.03 * (0.22 - u) / 0.22 : 0) + (u > 0.78 ? 0.05 * (u - 0.78) / 0.22 : 0);
        const drop = Math.pow(Math.abs(s), 2.1) * 0.088;
        const rib = 0.005 * Math.sin(u * Math.PI * 24) * (1 - Math.abs(s));
        return [s * w, profileY - drop + rib, z];
      },
      (_u, v) => (Math.abs((v - 0.5) * 2) > 0.72 ? colOrange : colCharcoal),
      { groundY: 0.7, uvScaleU: 2.0, uvScaleV: 1.0 }
    );
    // Lumbar backrest bolster pad mounted to front face of rear cargo box
    poolSeat.get(120).addSphere(0, 0.96, -0.59, 0.16, 0.085, 0.048, 8, 12, colCharcoal, { groundY: 0.8 });
    poolSeat.get(40).addBox(0, 0.96, -0.552, 0.22, 0.024, 0.016, colOrange, { groundY: 0.8 });
    // Passenger side grab handles
    for (const sx of [-1, 1]) {
      poolMetal.get(80).addTube([[sx * 0.22, 0.83, -0.34], [sx * 0.27, 0.87, -0.44], [sx * 0.25, 0.84, -0.56]], 0.012, 6, colCharcoal, { groundY: 0.7 });
    }

    // Fuel filler cap ahead of saddle
    poolMetal.get(96).addCylinder(0, 0.875, 0.28, 0.042, 0.038, 0.028, 14, colBronze, { groundY: 0.8 });

    // Steering stem, swept tapered aluminum fat-bar handlebars & risers
    poolMetal.get(80).addCylinder(0, 0.78, 0.26, 0.024, 0.022, 0.18, 10, colCharcoal, { groundY: 0.7 });
    poolMetal.get(60).addBox(0, 0.955, 0.26, 0.11, 0.048, 0.048, colSteel, { groundY: 0.8 });
    const barPts = [
      [-0.41, 0.985, 0.14], [-0.28, 0.995, 0.22], [-0.14, 0.965, 0.26],
      [0.0, 0.958, 0.26], [0.14, 0.965, 0.26], [0.28, 0.995, 0.22], [0.41, 0.985, 0.14],
    ];
    poolMetal.get(180).addTube(barPts, 0.014, 8, colSteel, { groundY: 0.85 });
    // Center padded crossbar with orange sleeve
    poolSeat.get(96).addTube([[-0.12, 0.99, 0.25], [0.12, 0.99, 0.25]], 0.024, 10, colOrange, { groundY: 0.85 });

    // Knurled rubber grips, brake levers, thumb throttle & switch pods
    for (const sx of [-1, 1]) {
      poolSeat.get(96).addTube([[sx * 0.29, 0.994, 0.21], [sx * 0.41, 0.985, 0.14]], 0.020, 10, colCharcoal, { groundY: 0.85 });
      // Brake / parking levers
      poolMetal.get(64).addTube([[sx * 0.26, 0.99, 0.24], [sx * 0.36, 0.975, 0.25]], 0.008, 6, colSteel, { groundY: 0.85 });
      // Handlebar control switch cube
      poolSeat.get(32).addBox(sx * 0.24, 0.995, 0.22, 0.044, 0.048, 0.042, colCharcoal, { groundY: 0.85 });
    }
    // Right thumb throttle paddle
    poolMetal.get(32).addBox(-0.26, 0.97, 0.19, 0.026, 0.022, 0.048, colBronze, { groundY: 0.85 });

    // Digital LCD instrument cluster pod w/ warm amber backlit speed/fuel gauges!
    poolSeat.get(48).addBox(0, 0.97, 0.34, 0.18, 0.088, 0.068, colCharcoal, { groundY: 0.85 });
    poolDash.get(40).addBox(0, 0.975, 0.304, 0.135, 0.056, 0.014, colAmber, { groundY: 0.85, aoStrength: 0.01 });
    poolDash.get(40).addBox(-0.04, 0.975, 0.296, 0.036, 0.028, 0.006, colOrange, { groundY: 0.85, aoStrength: 0.01 });
    // Right-fender gear selector gate (P-R-N-H-L) + ignition knob
    poolSeat.get(40).addBox(-0.23, 0.77, 0.22, 0.055, 0.04, 0.18, colCharcoal, { groundY: 0.7 });
    poolMetal.get(64).addTube([[-0.23, 0.78, 0.22], [-0.25, 0.86, 0.22]], 0.009, 6, colSteel, { groundY: 0.7 });
    poolSeat.get(48).addSphere(-0.25, 0.875, 0.22, 0.022, 0.022, 0.022, 8, 8, colCrimson, { groundY: 0.8 });

    nodeMap.set("Interior_Seats_Dash", scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  // =========================================================================
  // 4..7. WheelFL, WheelFR, WheelRL, WheelRR (Wide Knobby ATV Tires + Beadlock Alloy Rims + Brake Rotors)
  // =========================================================================
  const buildAtvWheel = (nodeName, wx, wz, isLeft, wHalf) => {
    const grp = scene.createMeshGroup(nodeName);
    const poolTire = createPrimPool(grp, matChassisMatte, `${nodeName}_knobby_tire`);
    const poolRim = createPrimPool(grp, matAlloyMetal, `${nodeName}_beadlock_rim`);
    const poolCal = createPrimPool(grp, matBodyPaint, `${nodeName}_caliper`);

    const dir = isLeft ? 1 : -1;
    const rRim = 0.155;
    const rSide = 0.228;

    // 1. Wide balloon ATV rubber tire carcass (48 segments -> smooth profile)
    const tireProfRaw = [
      [-wHalf * 0.74, rRim],
      [-wHalf * 0.96, rRim + 0.025],
      [-wHalf * 1.00, rSide],
      [-wHalf * 0.92, R_CARCASS - 0.014],
      [-wHalf * 0.72, R_CARCASS],
      [0.0, R_CARCASS + 0.002],
      [wHalf * 0.72, R_CARCASS],
      [wHalf * 0.92, R_CARCASS - 0.014],
      [wHalf * 1.00, rSide],
      [wHalf * 0.96, rRim + 0.025],
      [wHalf * 0.74, rRim],
    ];
    const tireProf = dir > 0 ? tireProfRaw : tireProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(poolTire, wx, R_TIRE_OUTER, wz, tireProf, 48, (_s, r) => (r < rRim + 0.028 ? colCharcoal : colTire));

    // 2. Aggressive 3D Chevron Knobby Tread Lugs (24 around circumference -> k=18 lands strictly at -Y, outer face at Y=0.0000!)
    const nLugs = 24;
    const lugRadThick = LUG_H * 1.08;
    const rLugCenter = R_TIRE_OUTER - lugRadThick * 0.5;
    for (let k = 0; k < nLugs; k++) {
      const a = (TAU * k) / nLugs;
      const ca = Math.cos(a), sa = Math.sin(a);
      const radDir = [0, sa, ca];
      const tanDir = [0, ca, -sa];
      const alt = k % 2 === 0 ? 1 : -1;

      // Center staggered tread block
      const cx0 = wx + alt * wHalf * 0.16;
      addOrientedBlock(
        poolTire,
        [cx0, R_TIRE_OUTER + radDir[1] * rLugCenter, wz + radDir[2] * rLugCenter],
        tanDir, radDir, 0.036, lugRadThick, wHalf * 0.42, colTire, { groundY: 0.0 }
      );
      // Left & Right shoulder aggressive biting cleats
      for (const sx of [-1, 1]) {
        const lx = wx + sx * wHalf * 0.62;
        const aOff = a + (sx > 0 ? 0.065 : -0.065);
        const rD = [0, Math.sin(aOff), Math.cos(aOff)];
        const tD = [0, Math.cos(aOff), -Math.sin(aOff)];
        addOrientedBlock(
          poolTire,
          [lx, R_TIRE_OUTER + rD[1] * (rLugCenter - 0.004), wz + rD[2] * (rLugCenter - 0.004)],
          tD, rD, 0.038, lugRadThick, wHalf * 0.56, shadeColor(colTire, 1.08), { groundY: 0.0 }
        );
      }
    }

    // 3. Deep-dish gunmetal alloy rim barrel + bronze beadlock ring with 16 perimeter bolts!
    const rimProfRaw = [
      [-wHalf * 0.72, rRim - 0.012],
      [-wHalf * 0.72, rRim + 0.008],
      [wHalf * 0.76, rRim + 0.008],
      [wHalf * 0.80, rRim + 0.014],
      [wHalf * 0.80, rRim - 0.022],
      [wHalf * 0.30, rRim - 0.032],
      [wHalf * 0.22, 0.056],
      [wHalf * 0.46, 0.048],
      [wHalf * 0.46, 0.0],
    ];
    const rimProf = dir > 0 ? rimProfRaw : rimProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(poolRim, wx, R_TIRE_OUTER, wz, rimProf, 36, (_s, r, xOff) => (dir * xOff > wHalf * 0.62 && r > rRim - 0.026 ? colBronze : colCharcoal));

    // 16 beadlock bolts around outer lip
    for (let b = 0; b < 16; b++) {
      const a = (TAU * b) / 16;
      const by = R_TIRE_OUTER + Math.sin(a) * (rRim - 0.006);
      const bz = wz + Math.cos(a) * (rRim - 0.006);
      poolRim.get(32).addBox(wx + dir * wHalf * 0.81, by, bz, 0.016, 0.013, 0.013, colSteel, { groundY: 0.0 });
    }
    // 8 sculpted split-spoke alloy spokes + 4 lug nuts + center emblem cap
    for (let sp = 0; sp < 8; sp++) {
      const a = (TAU * sp) / 8;
      const ca = Math.cos(a), sa = Math.sin(a);
      const pIn = [wx + dir * wHalf * 0.30, R_TIRE_OUTER + sa * 0.052, wz + ca * 0.052];
      const pOut = [wx + dir * wHalf * 0.66, R_TIRE_OUTER + sa * (rRim - 0.020), wz + ca * (rRim - 0.020)];
      poolRim.get(48).addTube([pIn, pOut], 0.012, 8, colBronze, { groundY: 0.0 });
    }
    for (let lg = 0; lg < 4; lg++) {
      const a = (TAU * lg) / 4 + Math.PI * 0.25;
      poolRim.get(32).addBox(wx + dir * wHalf * 0.48, R_TIRE_OUTER + Math.sin(a) * 0.036, wz + Math.cos(a) * 0.036, 0.018, 0.014, 0.014, colSteel, { groundY: 0.0 });
    }
    poolCal.get(64).addCylinder(wx + dir * wHalf * 0.44, R_TIRE_OUTER - 0.018, wz, 0.022, 0.022, 0.036, 12, colGreen, { groundY: 0.0 });

    // 4. Ventilated drilled stainless brake rotor disc (12 radial slots) + crimson hydraulic brake caliper (inboard)
    const rx = wx - dir * (wHalf * 0.64);
    const rotorProf = [
      [-0.006, 0.048], [-0.006, 0.118], [0.006, 0.118], [0.006, 0.048], [-0.006, 0.048],
    ];
    addLatheX(poolRim, rx, R_TIRE_OUTER, wz, rotorProf, 32, colSteel);
    for (let sl = 0; sl < 12; sl++) {
      const a = (TAU * sl) / 12;
      poolRim.get(28).addBox(rx, R_TIRE_OUTER + Math.sin(a) * 0.088, wz + Math.cos(a) * 0.088, 0.015, 0.010, 0.018, colCharcoal, { groundY: 0.0 });
    }
    poolCal.get(40).addBox(rx, R_TIRE_OUTER + 0.055, wz - 0.085, 0.052, 0.068, 0.072, colCrimson, { groundY: 0.0 });

    nodeMap.set(nodeName, scene.addNode({ name: nodeName, mesh: grp.index }));
  };

  buildAtvWheel("WheelFL", X_TRACK, Z_FRONT, true, 0.105);
  buildAtvWheel("WheelFR", -X_TRACK, Z_FRONT, false, 0.105);
  buildAtvWheel("WheelRL", X_TRACK, Z_REAR, true, 0.120);
  buildAtvWheel("WheelRR", -X_TRACK, Z_REAR, false, 0.120);

  // =========================================================================
  // 8. Headlights_Taillights_Bumper (Bullbar, Winch, Projectors, Taillights, Amber/Green Strobe Bar)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const poolBar = createPrimPool(grp, matChassisMatte, "bumper_steel");
    const poolMetal = createPrimPool(grp, matAlloyMetal, "bumper_winch_chrome");
    const poolLed = createPrimPool(grp, matWarmLed, "lights_warm_led");
    const poolPaint = createPrimPool(grp, matBodyPaint, "strobe_green_housing");

    // Heavy tubular steel front brush-guard bullbar (+Z out to +1.10 m)
    poolBar.get(220).addTube([
      [-0.44, 0.62, 0.90], [-0.42, 0.62, 1.07], [0.42, 0.62, 1.07], [0.44, 0.62, 0.90],
    ], 0.022, 8, colCharcoal, { groundY: 0.0 });
    poolBar.get(180).addTube([
      [-0.36, 0.44, 0.92], [-0.34, 0.44, 1.09], [0.34, 0.44, 1.09], [0.36, 0.44, 0.92],
    ], 0.020, 8, colCharcoal, { groundY: 0.0 });
    for (const sx of [-0.24, 0.24]) {
      poolBar.get(80).addTube([[sx, 0.44, 1.09], [sx, 0.62, 1.07]], 0.018, 7, colCharcoal, { groundY: 0.0 });
    }
    // Electric front winch drum, wound cable & roller fairlead
    poolMetal.get(140).addBox(0, 0.43, 0.96, 0.22, 0.095, 0.11, colCharcoal, { groundY: 0.0 });
    for (let wc = -3; wc <= 3; wc++) {
      poolMetal.get(40).addCylinder(wc * 0.018, 0.40, 0.98, 0.036, 0.036, 0.014, 10, colSteel, { groundY: 0.0 });
    }
    poolMetal.get(64).addBox(0, 0.43, 1.06, 0.14, 0.064, 0.024, colBronze, { groundY: 0.0 });
    // Red tow hook clevis
    poolPaint.get(48).addBox(0, 0.42, 1.09, 0.044, 0.032, 0.036, colCrimson, { groundY: 0.0 });

    // Dual recessed front projector headlights + warm amber halo rings (ZERO blue!)
    for (const sx of [-1, 1]) {
      const hx = sx * 0.26;
      poolBar.get(80).addBox(hx, 0.72, 0.94, 0.16, 0.095, 0.08, colCharcoal, { yaw: -sx * 0.16, groundY: 0.6 });
      poolLed.get(120).addSphere(hx, 0.72, 0.98, 0.042, 0.036, 0.026, 8, 12, colWarmWhite, { groundY: 0.6, aoStrength: 0.01 });
      poolLed.get(96).addBox(hx, 0.758, 0.98, 0.125, 0.018, 0.020, colAmber, { yaw: -sx * 0.16, groundY: 0.6, aoStrength: 0.01 });
      // Auxiliary round amber fog pods clamped to bullbar
      poolBar.get(80).addCylinder(sx * 0.18, 0.56, 1.06, 0.042, 0.038, 0.048, 12, colCharcoal, { groundY: 0.5 });
      poolLed.get(96).addSphere(sx * 0.18, 0.58, 1.09, 0.036, 0.036, 0.018, 8, 10, colAmber, { groundY: 0.5, aoStrength: 0.01 });
      // Front & Rear stalk amber turn-signal pods
      poolBar.get(48).addBox(sx * 0.34, 0.70, 0.92, 0.055, 0.022, 0.022, colCharcoal, { groundY: 0.6 });
      poolLed.get(64).addSphere(sx * 0.38, 0.70, 0.92, 0.024, 0.020, 0.020, 6, 8, colOrange, { groundY: 0.6, aoStrength: 0.01 });
    }

    // Rear tubular steel bumper guard + trailer hitch ball + license bezel
    poolBar.get(180).addTube([
      [-0.44, 0.56, -0.94], [-0.40, 0.56, -1.09], [0.40, 0.56, -1.09], [0.44, 0.56, -0.94],
    ], 0.020, 8, colCharcoal, { groundY: 0.0 });
    poolBar.get(48).addBox(0, 0.36, -1.04, 0.068, 0.062, 0.14, colCharcoal, { groundY: 0.2 });
    poolMetal.get(96).addSphere(0, 0.425, -1.09, 0.026, 0.026, 0.026, 8, 10, colSteel, { groundY: 0.3 });
    // Unit plate bezel ("PM-04")
    poolPaint.get(40).addBox(0, 0.66, -1.05, 0.18, 0.10, 0.022, colIvory, { groundY: 0.6 });
    poolPaint.get(32).addBox(0, 0.66, -1.064, 0.14, 0.04, 0.010, colGreen, { groundY: 0.6 });

    // Dual rear ruby-red tail/brake LED clusters
    for (const sx of [-1, 1]) {
      poolBar.get(48).addBox(sx * 0.30, 0.72, -1.02, 0.16, 0.072, 0.056, colCharcoal, { groundY: 0.6 });
      poolLed.get(48).addBox(sx * 0.30, 0.72, -1.052, 0.135, 0.048, 0.016, colCrimson, { groundY: 0.6, aoStrength: 0.01 });
    }

    // REAR PATROL STROBE LIGHTBAR MAST (peak Y = 1.31 m <= 1.32 m; STRICTLY amber/orange + forest green + ivory, NO blue!)
    poolMetal.get(80).addCylinder(0, 1.07, -0.88, 0.022, 0.018, 0.18, 10, colCharcoal, { groundY: 0.9 });
    poolBar.get(64).addBox(0, 1.24, -0.88, 0.56, 0.042, 0.11, colCharcoal, { groundY: 1.0 });
    // Alternating amber/orange & forest-green patrol strobe LED domes
    const domes = [
      [-0.22, colOrange, poolLed],
      [-0.08, colAmber, poolLed],
      [0.0, colIvory, poolLed],
      [0.08, colGreen, poolPaint],
      [0.22, colGreen, poolPaint],
    ];
    for (const [dx, col, targetPool] of domes) {
      targetPool.get(80).addBox(dx, 1.28, -0.88, 0.105, 0.056, 0.095, col, { groundY: 1.1, aoStrength: 0.02 });
    }
    // End-cap amber side markers + small whip antenna terminating strictly at Y = 1.31 m
    poolLed.get(32).addBox(-0.285, 1.27, -0.88, 0.018, 0.046, 0.072, colAmber, { groundY: 1.1, aoStrength: 0.01 });
    poolLed.get(32).addBox(0.285, 1.27, -0.88, 0.018, 0.046, 0.072, colAmber, { groundY: 1.1, aoStrength: 0.01 });
    poolMetal.get(40).addCylinder(-0.34, 1.06, -0.88, 0.008, 0.005, 0.24, 6, colBronze, { groundY: 1.0 });
    poolLed.get(48).addSphere(-0.34, 1.305, -0.88, 0.015, 0.015, 0.015, 6, 8, colOrange, { groundY: 1.1, aoStrength: 0.01 });

    nodeMap.set("Headlights_Taillights_Bumper", scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childParts = entry.requiredParts.filter((p) => p !== rootName);
  const orderedChildren = childParts.map((partName) => {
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
    parts: [rootName, ...childParts],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildV60();
