#!/usr/bin/env node
/**
 * Wave-8 Modular Props Shard Builder: P44
 * Kit Obras Viales Socavon Barreras Conos y Senalamientos (Guadalajara)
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
const SHARD_ID = "P44";
const BUILDER_NAME = "build_P44.mjs";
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

function rotY(cx, cz, lx, lz, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [cx + lx * c + lz * s, cz - lx * s + lz * c];
}

function addXformedQuad(mb, p0, p1, p2, p3, rgba, opts = {}) {
  mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
}

/**
 * Deterministic mulberry32 PRNG for reproducible rubble/detail placement.
 */
function makeRng(seed = 4401) {
  let state = (Math.floor(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Extrude a 2D cross-section [[u, y], ...] along local X in [-len/2, +len/2]
 * with yaw rotation around Y at (cx, y0, cz).
 */
function addExtrudedProfileX(pool, cx, y0, cz, len, profile, yaw, rgba, opts = {}) {
  const n = profile.length;
  if (n < 3) return;
  const mb = pool.get(n * 8 + 16);
  const hl = len * 0.5;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  for (let i = 0; i < n; i++) {
    const [z0, yA] = profile[i];
    const [z1, yB] = profile[(i + 1) % n];
    if (Math.hypot(z1 - z0, yB - yA) < 1e-6) continue;
    const p0 = xform(-hl, yA, z0);
    const p1 = xform(hl, yA, z0);
    const p2 = xform(hl, yB, z1);
    const p3 = xform(-hl, yB, z1);
    addXformedQuad(mb, p0, p1, p2, p3, rgba, opts);
  }

  let czAvg = 0;
  let cyAvg = 0;
  for (const [pz, py] of profile) {
    czAvg += pz;
    cyAvg += py;
  }
  czAvg /= n;
  cyAvg /= n;
  const cR = xform(hl, cyAvg, czAvg);
  const cL = xform(-hl, cyAvg, czAvg);
  for (let i = 0; i < n; i++) {
    const [z0, yA] = profile[i];
    const [z1, yB] = profile[(i + 1) % n];
    const area = Math.abs((z0 - czAvg) * (yB - cyAvg) - (yA - cyAvg) * (z1 - czAvg));
    if (area < 1e-5) continue;
    const r0 = xform(hl, yA, z0);
    const r1 = xform(hl, yB, z1);
    const l0 = xform(-hl, yA, z0);
    const l1 = xform(-hl, yB, z1);
    mb.addFlatQuad(cR, r1, r0, r0, shadeColor(rgba, 0.94), opts);
    mb.addFlatQuad(cL, l0, l1, l1, shadeColor(rgba, 0.94), opts);
  }
}

/**
 * Add a concrete or plastic New Jersey barrier with forklift pockets,
 * chamfered profile, interlocking end pins, and reflective chevron bands.
 */
function addJerseyBarrier(pools, cx, y0, cz, length, height, baseW, yaw, variant = "concrete") {
  const isOrange = variant === "orange";
  const isCream = variant === "cream";
  const bodyPool = isOrange ? pools.orange : (isCream ? pools.concrete : pools.concrete);
  const bodyCol = isOrange
    ? hexToLinear("#FF6B00")
    : isCream
      ? hexToLinear("#E0D7C8")
      : hexToLinear("#C9BFB0");
  const hw = baseW * 0.5;
  const profile = [
    [-hw, 0.0],
    [hw, 0.0],
    [hw, height * 0.14],
    [hw * 0.62, height * 0.34],
    [hw * 0.36, height * 0.94],
    [hw * 0.25, height],
    [-hw * 0.25, height],
    [-hw * 0.36, height * 0.94],
    [-hw * 0.62, height * 0.34],
    [-hw, height * 0.14],
  ];
  addExtrudedProfileX(bodyPool, cx, y0, cz, length, profile, yaw, bodyCol, { groundY: y0 });

  // Molded vertical stiffening ribs on plastic barriers
  if (isOrange || isCream) {
    const nRibs = 4;
    for (let r = 0; r < nRibs; r++) {
      const lx = -length * 0.36 + (r / (nRibs - 1)) * length * 0.72;
      const [rx, rz] = rotY(cx, cz, lx, 0, yaw);
      const mb = bodyPool.get(48);
      mb.addBox(rx, y0 + height * 0.58, rz, 0.055, height * 0.56, baseW * 0.44, shadeColor(bodyCol, 0.90), { yaw, groundY: y0 });
    }
    // Filler cap on top
    const [fx, fz] = rotY(cx, cz, length * 0.30, 0, yaw);
    pools.rubber.get(120).addCylinder(fx, y0 + height, fz, 0.055, 0.05, 0.045, 10, hexToLinear("#2B2724"), { groundY: y0 });
    // Interlocking end pin loops
    const pinOff = length * 0.5 + 0.035;
    for (const side of [-1, 1]) {
      const [px, pz] = rotY(cx, cz, side * pinOff, 0, yaw);
      const pinY = y0 + height * (side > 0 ? 0.56 : 0.36);
      pools.steel.get(120).addCylinder(px, pinY, pz, 0.038, 0.038, 0.16, 10, hexToLinear("#4F4944"), { groundY: y0 });
    }
  } else {
    // Concrete forklift drainage pockets on lower face
    for (const lx of [-length * 0.28, length * 0.28]) {
      const [px, pz] = rotY(cx, cz, lx, 0, yaw);
      pools.rubber.get(32).addBox(px, y0 + 0.055, pz, 0.26, 0.10, baseW * 0.96, hexToLinear("#3B3632"), { yaw, groundY: y0 });
    }
    // Steel lifting loops recessed on top
    for (const lx of [-length * 0.34, length * 0.34]) {
      const [px, pz] = rotY(cx, cz, lx, 0, yaw);
      const loopMb = pools.steel.get(80);
      loopMb.addBox(px, y0 + height + 0.03, pz, 0.14, 0.06, 0.04, hexToLinear("#4F4944"), { yaw, groundY: y0 });
    }
  }

  // Dual reflective chevron stripes on both faces (+Z and -Z)
  const stripeCount = Math.max(3, Math.floor(length / 0.36));
  for (let i = 0; i < stripeCount; i++) {
    const lx = -length * 0.42 + (i / (stripeCount - 1)) * (length * 0.84);
    const isAmber = i % 2 === 0;
    const pool = isAmber ? pools.amber : pools.orange;
    const col = isAmber ? hexToLinear("#FFB74D") : hexToLinear("#FF6B00");
    for (const face of [-1, 1]) {
      const [sx, sz] = rotY(cx, cz, lx, face * (baseW * 0.215), yaw);
      pool.get(30).addBox(sx, y0 + height * 0.80, sz, 0.14, 0.12, 0.025, col, { yaw, groundY: y0 });
    }
  }
}

/**
 * Add a sculpted traffic cone with octagonal weighted rubber base,
 * flared grip lip, and dual warm reflective collar bands.
 */
function addTrafficCone(pools, cx, y0, cz, scale = 1.0) {
  const baseH = 0.048 * scale;
  const baseR = 0.22 * scale;
  const coneH = 0.72 * scale;
  const rBot = 0.145 * scale;
  const rTop = 0.032 * scale;

  // Weighted chamfered octagonal rubber base
  const rubber = pools.rubber.get(240);
  rubber.addCylinder(cx, y0, cz, baseR, baseR * 0.94, baseH, 12, hexToLinear("#2B2724"), {
    groundY: y0,
    phase: Math.PI / 12,
  });
  rubber.addCylinder(cx, y0 + baseH, cz, baseR * 0.78, rBot * 1.04, 0.025 * scale, 16, hexToLinear("#36312E"), {
    groundY: y0,
  });

  // Main lathed orange cone body with flared top rim
  const coneProf = [
    [rBot, 0.0],
    [rBot * 0.96, coneH * 0.08],
    [rBot * 0.65, coneH * 0.45],
    [rBot * 0.42, coneH * 0.72],
    [rTop * 1.15, coneH * 0.94],
    [rTop * 1.48, coneH * 0.97],
    [rTop * 1.48, coneH],
    [rTop * 0.82, coneH],
    [rTop * 0.75, coneH * 0.90],
  ];
  pools.orange.get(520).addLathe(cx, y0 + baseH + 0.02 * scale, cz, coneProf, 22, hexToLinear("#FF6B00"), {
    groundY: y0,
  });

  // Dual recessed reflective bands (warm cream + amber)
  const b1Y = y0 + baseH + coneH * 0.48;
  const b1R = rBot * 0.63;
  pools.concrete.get(180).addCylinder(cx, b1Y, cz, b1R, b1R * 0.85, coneH * 0.14, 22, hexToLinear("#F2ECE2"), {
    capTop: false,
    capBottom: false,
    groundY: y0,
  });
  const b2Y = y0 + baseH + coneH * 0.72;
  const b2R = rBot * 0.43;
  pools.amber.get(180).addCylinder(cx, b2Y, cz, b2R, b2R * 0.82, coneH * 0.11, 22, hexToLinear("#FFB74D"), {
    capTop: false,
    capBottom: false,
    groundY: y0,
  });
}

/**
 * Add a ribbed traffic safety drum (tambo vial) with weighted rubber collar and handle.
 */
function addSafetyDrum(pools, cx, y0, cz, scale = 1.0) {
  const baseH = 0.08 * scale;
  const drumH = 0.92 * scale;
  const r = 0.27 * scale;

  // Weighted octagonal tire-ring base
  pools.rubber.get(320).addRing(cx, y0, cz, r * 0.56, r * 1.18, baseH, 20, hexToLinear("#262320"), {
    groundY: y0,
  });

  // Stepped ribbed orange drum body
  const prof = [
    [0.0, 0.0],
    [r * 1.02, 0.0],
    [r * 1.02, drumH * 0.12],
    [r * 1.08, drumH * 0.14],
    [r * 1.08, drumH * 0.19],
    [r * 0.98, drumH * 0.22],
    [r * 0.98, drumH * 0.44],
    [r * 1.04, drumH * 0.47],
    [r * 1.04, drumH * 0.53],
    [r * 0.94, drumH * 0.56],
    [r * 0.94, drumH * 0.78],
    [r * 0.99, drumH * 0.81],
    [r * 0.99, drumH * 0.86],
    [r * 0.88, drumH * 0.92],
    [r * 0.84, drumH],
    [0.0, drumH],
  ];
  pools.orange.get(920).addLathe(cx, y0 + baseH, cz, prof, 26, hexToLinear("#FF6B00"), {
    groundY: y0,
  });

  // Alternating reflective amber & cream stripes
  for (const [f0, fh, isAmber] of [[0.24, 0.14, false], [0.58, 0.14, true], [0.80, 0.08, false]]) {
    const rad = r * (f0 > 0.7 ? 1.01 : 0.995);
    const pool = isAmber ? pools.amber : pools.concrete;
    const col = isAmber ? hexToLinear("#FFB74D") : hexToLinear("#F2ECE2");
    pool.get(220).addCylinder(cx, y0 + baseH + drumH * f0, cz, rad, rad * 0.99, drumH * fh, 26, col, {
      capTop: false,
      capBottom: false,
      groundY: y0,
    });
  }

  // Top molded grab handle / light mounting lug
  const hMb = pools.orange.get(40);
  hMb.addBox(cx - 0.10 * scale, y0 + baseH + drumH + 0.05 * scale, cz, 0.04 * scale, 0.10 * scale, 0.07 * scale, hexToLinear("#E05A00"));
  hMb.addBox(cx + 0.10 * scale, y0 + baseH + drumH + 0.05 * scale, cz, 0.04 * scale, 0.10 * scale, 0.07 * scale, hexToLinear("#E05A00"));
  hMb.addBox(cx, y0 + baseH + drumH + 0.095 * scale, cz, 0.24 * scale, 0.035 * scale, 0.07 * scale, hexToLinear("#E05A00"));
}

/**
 * Add a warm amber solar flashing warning beacon (zero-blue!).
 */
function addAmberBeacon(pools, cx, y0, cz, scale = 1.0) {
  // Base housing box
  pools.rubber.get(60).addBox(cx, y0 + 0.06 * scale, cz, 0.18 * scale, 0.12 * scale, 0.12 * scale, hexToLinear("#2B2724"), { groundY: y0 });
  // Small mounting bracket clamp
  pools.steel.get(40).addBox(cx, y0 + 0.015 * scale, cz, 0.21 * scale, 0.03 * scale, 0.14 * scale, hexToLinear("#4F4944"), { groundY: y0 });
  // Angled warm photovoltaic cell cap on rear
  pools.steel.get(40).addBox(cx, y0 + 0.135 * scale, cz - 0.025 * scale, 0.14 * scale, 0.018 * scale, 0.07 * scale, hexToLinear("#3E3834"), { groundY: y0 });
  // Fresnel lens bezel ring
  pools.rubber.get(200).addRing(cx, y0 + 0.12 * scale, cz + 0.01 * scale, 0.068 * scale, 0.088 * scale, 0.025 * scale, 20, hexToLinear("#262220"), { groundY: y0 });
  // Glowing warm amber dome lens
  pools.beacon.get(360).addSphere(cx, y0 + 0.19 * scale, cz + 0.01 * scale, 0.078 * scale, 0.086 * scale, 0.078 * scale, 12, 18, hexToLinear("#FF8C1A"), { groundY: y0 });
}

/**
 * Add a steel sawhorse/A-frame barricade with dual striped hazard planks.
 */
function addSawhorseBarricade(pools, cx, y0, cz, width, height, yaw) {
  const steel = pools.steel;
  const colSteel = hexToLinear("#56504A");
  const hw = width * 0.44;
  const footSpread = 0.34;

  // Left and right A-frame tubular legs
  for (const side of [-1, 1]) {
    const lx = side * hw;
    for (const fz of [-1, 1]) {
      const [bx, bz] = rotY(cx, cz, lx, fz * footSpread, yaw);
      const [tx, tz] = rotY(cx, cz, lx, fz * 0.05, yaw);
      steel.get(90).addTube([[bx, y0 + 0.02, bz], [tx, y0 + height, tz]], 0.022, 8, colSteel, { groundY: y0 });
      // Weighted rubber foot cap resting flat at y0
      pools.rubber.get(32).addBox(bx, y0 + 0.02, bz, 0.07, 0.04, 0.12, hexToLinear("#262320"), { yaw, groundY: y0 });
    }
    // Cross brace bar between front and back legs
    const [cx0, cz0] = rotY(cx, cz, lx, -footSpread * 0.56, yaw);
    const [cx1, cz1] = rotY(cx, cz, lx, footSpread * 0.56, yaw);
    steel.get(60).addTube([[cx0, y0 + height * 0.42, cz0], [cx1, y0 + height * 0.42, cz1]], 0.014, 6, colSteel, { groundY: y0 });
  }

  // Two horizontal striped planks (top + lower)
  const plankDefs = [
    { y: y0 + height * 0.80, h: 0.22 },
    { y: y0 + height * 0.44, h: 0.16 },
  ];
  const nStripes = 7;
  const segW = width / nStripes;
  for (const pk of plankDefs) {
    // Structural backing rail
    steel.get(32).addBox(cx, pk.y, cz, width, pk.h * 1.08, 0.035, shadeColor(colSteel, 0.88), { yaw, groundY: y0 });
    for (let i = 0; i < nStripes; i++) {
      const lx = -width * 0.5 + (i + 0.5) * segW;
      const isOrange = i % 2 === 0;
      const pool = isOrange ? pools.orange : pools.concrete;
      const col = isOrange ? hexToLinear("#FF6B00") : hexToLinear("#F0E9DF");
      const [sx, sz] = rotY(cx, cz, lx, 0, yaw);
      pool.get(32).addBox(sx, pk.y, sz, segW - 0.008, pk.h, 0.056, col, { yaw, groundY: y0 });
    }
  }
}

/**
 * Add a diamond warning road sign (Señalamiento Preventivo "OBRAS").
 */
function addDiamondSign(pools, cx, y0, cz, yaw, scale = 1.0) {
  const poleH = 2.05 * scale;
  const steel = pools.steel;
  const darkCol = hexToLinear("#4A443E");

  // Heavy square concrete/rubber weighted base pad at y0
  pools.rubber.get(36).addBox(cx, y0 + 0.04 * scale, cz, 0.62 * scale, 0.08 * scale, 0.62 * scale, hexToLinear("#2C2825"), { yaw, groundY: y0 });
  pools.concrete.get(36).addBox(cx, y0 + 0.12 * scale, cz, 0.46 * scale, 0.08 * scale, 0.46 * scale, hexToLinear("#C5BCAE"), { yaw, groundY: y0 });

  // Vertical square steel upright post
  steel.get(36).addBox(cx, y0 + 0.16 * scale + poleH * 0.5, cz, 0.065 * scale, poleH, 0.065 * scale, darkCol, { yaw, groundY: y0 });

  // Diagonal bracing struts from base collar to post
  for (const ang of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
    const a = ang + yaw;
    steel.get(48).addTube(
      [
        [cx + Math.cos(a) * 0.24 * scale, y0 + 0.12 * scale, cz + Math.sin(a) * 0.24 * scale],
        [cx + Math.cos(a) * 0.04 * scale, y0 + 0.56 * scale, cz + Math.sin(a) * 0.04 * scale],
      ],
      0.014 * scale,
      6,
      darkCol,
      { groundY: y0 }
    );
  }

  // Rotated diamond backing plate (45° around Z in local coords)
  const plateCenterY = y0 + poleH - 0.12 * scale;
  const halfDiag = 0.54 * scale;
  const thick = 0.028 * scale;
  const localZ = 0.055 * scale;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * c + lz * s, plateCenterY + ly, cz - lx * s + lz * c];

  const addDiamondSlab = (hd, zOff, th, pool, rgba) => {
    const mb = pool.get(64);
    const fTop = xform(0, hd, zOff + th * 0.5);
    const fR = xform(hd, 0, zOff + th * 0.5);
    const fBot = xform(0, -hd, zOff + th * 0.5);
    const fL = xform(-hd, 0, zOff + th * 0.5);
    const bTop = xform(0, hd, zOff - th * 0.5);
    const bR = xform(hd, 0, zOff - th * 0.5);
    const bBot = xform(0, -hd, zOff - th * 0.5);
    const bL = xform(-hd, 0, zOff - th * 0.5);
    mb.addFlatQuad(fBot, fR, fTop, fL, rgba, { groundY: y0 });
    mb.addFlatQuad(bBot, bL, bTop, bR, shadeColor(rgba, 0.85), { groundY: y0 });
    mb.addFlatQuad(bBot, bR, fR, fBot, shadeColor(rgba, 0.9), { groundY: y0 });
    mb.addFlatQuad(bR, bTop, fTop, fR, shadeColor(rgba, 0.9), { groundY: y0 });
    mb.addFlatQuad(bTop, bL, fL, fTop, shadeColor(rgba, 0.9), { groundY: y0 });
    mb.addFlatQuad(bL, bBot, fBot, fL, shadeColor(rgba, 0.9), { groundY: y0 });
  };

  // Outer aluminum frame, warm orange reflective field, inner charcoal border, raised emblem bars
  addDiamondSlab(halfDiag, localZ, thick, steel, hexToLinear("#8C847B"));
  addDiamondSlab(halfDiag * 0.94, localZ + 0.012 * scale, 0.018 * scale, pools.orange, hexToLinear("#FF6B00"));
  addDiamondSlab(halfDiag * 0.86, localZ + 0.020 * scale, 0.014 * scale, pools.rubber, hexToLinear("#2A2623"));
  addDiamondSlab(halfDiag * 0.78, localZ + 0.028 * scale, 0.014 * scale, pools.amber, hexToLinear("#FFB74D"));

  // Stylized raised 3D worker/mound relief icon inside the diamond
  const iconCol = hexToLinear("#26221F");
  const iconMb = pools.rubber.get(160);
  const [mx, mz] = rotY(cx, cz, 0.09 * scale, localZ + 0.042 * scale, yaw);
  iconMb.addBox(mx, plateCenterY - 0.14 * scale, mz, 0.24 * scale, 0.10 * scale, 0.018 * scale, iconCol, { yaw, groundY: y0 });
  const [wx, wz] = rotY(cx, cz, -0.09 * scale, localZ + 0.042 * scale, yaw);
  iconMb.addBox(wx, plateCenterY - 0.02 * scale, wz, 0.08 * scale, 0.24 * scale, 0.018 * scale, iconCol, { yaw, groundY: y0 });
  iconMb.addSphere(wx, plateCenterY + 0.15 * scale, wz, 0.045 * scale, 0.045 * scale, 0.016 * scale, 6, 8, iconCol, { groundY: y0 });
  const [sx, sz] = rotY(cx, cz, 0.02 * scale, localZ + 0.044 * scale, yaw);
  iconMb.addBox(sx, plateCenterY - 0.05 * scale, sz, 0.22 * scale, 0.032 * scale, 0.018 * scale, iconCol, { yaw, groundY: y0 });
}

/**
 * Add a horizontal chevron detour sign board with raised arrow bars.
 */
function addChevronBoard(pools, cx, y0, cz, width, height, yaw, dir = 1) {
  const postH = 1.48;
  const steel = pools.steel;
  const postCol = hexToLinear("#4D4742");
  for (const side of [-1, 1]) {
    const [px, pz] = rotY(cx, cz, side * (width * 0.36), 0, yaw);
    pools.rubber.get(32).addBox(px, y0 + 0.04, pz, 0.44, 0.08, 0.44, hexToLinear("#2A2623"), { yaw, groundY: y0 });
    steel.get(32).addBox(px, y0 + 0.08 + postH * 0.5, pz, 0.06, postH, 0.06, postCol, { yaw, groundY: y0 });
  }
  const boardY = y0 + postH - height * 0.15;
  const [bx, bz] = rotY(cx, cz, 0, 0.05, yaw);
  steel.get(36).addBox(bx, boardY, bz, width + 0.08, height + 0.08, 0.04, hexToLinear("#8B8379"), { yaw, groundY: y0 });
  pools.amber.get(36).addBox(bx, boardY, bz + Math.cos(yaw) * 0.015, width, height, 0.024, hexToLinear("#FFB74D"), { yaw, groundY: y0 });

  // Sculpted chevron bars
  const nArrows = 3;
  const arrowSpacing = width / (nArrows + 0.5);
  for (let i = 0; i < nArrows; i++) {
    const lx = -width * 0.30 + i * arrowSpacing;
    const tipX = lx + dir * 0.16;
    const armLen = height * 0.42;
    const [ax0, az0] = rotY(cx, cz, lx, 0.085, yaw);
    const [ax1, az1] = rotY(cx, cz, tipX, 0.085, yaw);
    const chevMb = pools.rubber.get(96);
    chevMb.addTube([[ax0, boardY + armLen * 0.78, az0], [ax1, boardY, az1], [ax0, boardY - armLen * 0.78, az0]], 0.046, 6, hexToLinear("#23201E"), { groundY: y0 });
  }
}

/**
 * Add a municipal work-zone rectangular notice panel on dual tubular uprights.
 */
function addNoticeBoard(pools, cx, y0, cz, yaw) {
  const w = 1.95;
  const h = 1.05;
  const postH = 2.38;
  for (const side of [-1, 1]) {
    const [px, pz] = rotY(cx, cz, side * (w * 0.44), 0, yaw);
    pools.concrete.get(36).addBox(px, y0 + 0.08, pz, 0.48, 0.16, 0.48, hexToLinear("#C2B9AA"), { yaw, groundY: y0 });
    pools.steel.get(96).addCylinder(px, y0 + 0.16, pz, 0.042, 0.042, postH - 0.16, 10, hexToLinear("#4D4742"), { groundY: y0 });
  }
  const boardY = y0 + 1.62;
  // Protective hood awning
  const [hx, hz] = rotY(cx, cz, 0, 0.10, yaw);
  pools.green.get(36).addBox(hx, boardY + h * 0.5 + 0.06, hz, w + 0.24, 0.07, 0.30, hexToLinear("#2D6A4F"), { yaw, groundY: y0 });
  // Outer municipal green frame
  pools.green.get(36).addBox(cx, boardY, cz, w + 0.14, h + 0.14, 0.09, hexToLinear("#2D6A4F"), { yaw, groundY: y0 });
  // Cream display face
  const [fx, fz] = rotY(cx, cz, 0, 0.04, yaw);
  pools.concrete.get(36).addBox(fx, boardY, fz, w - 0.02, h - 0.02, 0.03, hexToLinear("#EFE8DC"), { yaw, groundY: y0 });
  // Orange header strip
  const [ox, oz] = rotY(cx, cz, 0, 0.06, yaw);
  pools.orange.get(36).addBox(ox, boardY + h * 0.30, oz, w - 0.10, h * 0.26, 0.022, hexToLinear("#FF6B00"), { yaw, groundY: y0 });
  // Stylized text/notice relief lines
  const lines = [0.06, -0.08, -0.22, -0.34];
  for (let i = 0; i < lines.length; i++) {
    const lw = w * (i === 0 ? 0.72 : (i === 3 ? 0.45 : 0.62));
    const [lx, lz] = rotY(cx, cz, -w * 0.05 * (i === 3 ? 2 : 0), 0.062, yaw);
    pools.rubber.get(32).addBox(lx, boardY + lines[i], lz, lw, 0.055, 0.018, hexToLinear("#38332F"), { yaw, groundY: y0 });
  }
}

/**
 * Add a sandbag stack (costales de arena) along a barrier skirt.
 */
function addSandbag(pools, cx, y0, cz, yaw, scale = 1.0) {
  const mb = pools.earth.get(160);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const sx = 0.28 * scale;
  const sy = 0.095 * scale;
  const sz = 0.16 * scale;
  // Slightly flattened ellipsoid rotated by yaw
  const nLat = 7;
  const nLon = 12;
  const start = mb.vertexCount;
  const col = hexToLinear("#A8865F");
  for (let j = 0; j <= nLat; j++) {
    const phi = (j / nLat) * Math.PI;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    for (let i = 0; i <= nLon; i++) {
      const th = (i / nLon) * TAU;
      const lx = sx * sp * Math.cos(th);
      const ly = sy * cp;
      const lz = sz * sp * Math.sin(th);
      const wx = cx + lx * c + lz * s;
      const wy = y0 + sy * 0.88 + ly;
      const wz = cz - lx * s + lz * c;
      const nx = sp * Math.cos(th) * c + sp * Math.sin(th) * s;
      const nz = -sp * Math.cos(th) * s + sp * Math.sin(th) * c;
      mb.addVertex(wx, wy, wz, nx, cp, nz, i / nLon, j / nLat, shadeColor(col, 0.85 + 0.18 * (j / nLat)));
    }
  }
  const stride = nLon + 1;
  for (let j = 0; j < nLat; j++) {
    for (let i = 0; i < nLon; i++) {
      const a = start + j * stride + i;
      const b = a + 1;
      const d0 = a + stride;
      const d1 = d0 + 1;
      if (j === 0) mb.addTriangle(a, d1, d0);
      else if (j === nLat - 1) mb.addTriangle(a, b, d0);
      else mb.addQuad(a, b, d1, d0);
    }
  }
}

/**
 * Build the entire P44 modular kitbash pack.
 */
function buildP44() {
  const entry = loadQueueEntry(SHARD_ID);
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const scene = new GltfSceneBuilder(`${SHARD_ID}_Kit_Obras_Viales`);

  // Warm Zero-Blue OLED PBR Material Palette
  const matConcrete = scene.addMaterial("Concrete_Curb", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const matAsphalt = scene.addMaterial("Asphalt_Stone", { roughnessFactor: 0.92, metallicFactor: 0.04 });
  const matEarth = scene.addMaterial("Terracotta_Earth", { roughnessFactor: 0.90, metallicFactor: 0.01 });
  const matOrange = scene.addMaterial("Safety_Orange", { roughnessFactor: 0.46, metallicFactor: 0.06 });
  const matAmber = scene.addMaterial("Amber_Reflective", {
    roughnessFactor: 0.34,
    metallicFactor: 0.16,
    emissiveFactor: [0.16, 0.08, 0.01],
  });
  const matGreen = scene.addMaterial("Forest_Municipal", { roughnessFactor: 0.60, metallicFactor: 0.10 });
  const matSteel = scene.addMaterial("Forged_Steel", { roughnessFactor: 0.44, metallicFactor: 0.78 });
  const matRubber = scene.addMaterial("Rubber_Dark", { roughnessFactor: 0.94, metallicFactor: 0.02 });
  const matBeacon = scene.addMaterial("Amber_Beacon_Emissive", {
    roughnessFactor: 0.22,
    metallicFactor: 0.08,
    emissiveFactor: [0.95, 0.38, 0.02],
  });

  const makePools = (grp, prefix) => ({
    concrete: createPrimPool(grp, matConcrete, `${prefix}_conc`),
    asphalt: createPrimPool(grp, matAsphalt, `${prefix}_asph`),
    earth: createPrimPool(grp, matEarth, `${prefix}_earth`),
    orange: createPrimPool(grp, matOrange, `${prefix}_org`),
    amber: createPrimPool(grp, matAmber, `${prefix}_amb`),
    green: createPrimPool(grp, matGreen, `${prefix}_grn`),
    steel: createPrimPool(grp, matSteel, `${prefix}_stl`),
    rubber: createPrimPool(grp, matRubber, `${prefix}_rub`),
    beacon: createPrimPool(grp, matBeacon, `${prefix}_bcn`),
  });

  const rng = makeRng(4444);

  // Create one mesh group for every required non-root module
  const grpA = scene.createMeshGroup("Module_A_Primary_Asset");
  const grpB = scene.createMeshGroup("Module_B_Corner_Or_Variant");
  const grpC = scene.createMeshGroup("Module_C_Secondary_Fixture");
  const grpD = scene.createMeshGroup("Module_D_Canopy_Or_Cover");
  const grpE = scene.createMeshGroup("Module_E_Signage_Or_Details");
  const grpF = scene.createMeshGroup("Module_F_Curb_Or_Base_Plinth");
  const grpG = scene.createMeshGroup("Module_G_Accent_Hardware");

  const pA = makePools(grpA, "modA");
  const pB = makePools(grpB, "modB");
  const pC = makePools(grpC, "modC");
  const pD = makePools(grpD, "modD");
  const pE = makePools(grpE, "modE");
  const pF = makePools(grpF, "modF");
  const pG = makePools(grpG, "modG");

  // ---------------------------------------------------------------------------
  // MODULE F: Curb / Base Reference Grid Plinth (24m x 18m, minY = 0.0000)
  // ---------------------------------------------------------------------------
  const PAD_H = 0.16; // Standard Guadalajara 0.16m raised banqueta curb height
  const gridCols = [
    { cx: -7.8, w: 7.4 },
    { cx: 0.0, w: 7.4 },
    { cx: 7.8, w: 7.4 },
  ];
  const gridRows = [
    { cz: -4.2, d: 8.0 },
    { cz: 4.2, d: 8.0 },
  ];

  const cConcrete = hexToLinear("#D8CFC0");
  const cConcreteDark = hexToLinear("#BEB4A5");
  const cAsphalt = hexToLinear("#6B655E");
  const cAmber = hexToLinear("#FFB74D");
  const cSteel = hexToLinear("#4F4944");

  // Unified dark asphalt sub-deck apron resting flush at Y=0.000..0.06
  pF.asphalt.get(64).addBox(0, 0.03, 0, 23.8, 0.06, 17.8, shadeColor(cAsphalt, 0.88), { groundY: 0.0 });

  // Outer perimeter beveled curb rails (0.16m raised banqueta border)
  for (const sideZ of [-8.85, 8.85]) {
    const nSeg = 12;
    const segW = 24.0 / nSeg;
    for (let i = 0; i < nSeg; i++) {
      const sx = -12.0 + (i + 0.5) * segW;
      const isCorner = i === 0 || i === nSeg - 1;
      const col = isCorner ? cAmber : (i % 2 === 0 ? cConcrete : cConcreteDark);
      const pool = isCorner ? pF.amber : pF.concrete;
      pool.get(32).addBox(sx, PAD_H * 0.5, sideZ, segW - 0.03, PAD_H, 0.30, col, { groundY: 0.0 });
    }
  }
  for (const sideX of [-11.85, 11.85]) {
    const nSeg = 9;
    const segD = 17.4 / nSeg;
    for (let i = 0; i < nSeg; i++) {
      const sz = -8.7 + (i + 0.5) * segD;
      const isWarn = i === 0 || i === nSeg - 1;
      const col = isWarn ? cAmber : (i % 2 === 0 ? cConcrete : cConcreteDark);
      const pool = isWarn ? pF.amber : pF.concrete;
      pool.get(32).addBox(sideX, PAD_H * 0.5, sz, 0.30, PAD_H, segD - 0.03, col, { groundY: 0.0 });
    }
  }

  // Six modular concrete display/instancing bay plinths with chamfered borders
  for (let r = 0; r < gridRows.length; r++) {
    for (let colIdx = 0; colIdx < gridCols.length; colIdx++) {
      const { cx, w } = gridCols[colIdx];
      const { cz, d } = gridRows[r];
      // Inner recessed concrete slab resting cleanly at Y=0.00..0.16
      const topMat = (r === 0 && colIdx === 0) ? pF.asphalt : pF.concrete;
      const topCol = (r === 0 && colIdx === 0) ? cAsphalt : shadeColor(cConcrete, 0.96 + (r + colIdx) * 0.015);
      topMat.get(40).addBox(cx, PAD_H * 0.5, cz, w - 0.32, PAD_H, d - 0.32, topCol, { groundY: 0.0 });

      // Chamfered 4-sided raised curb trim lip
      const curbT = 0.16;
      const curbH = PAD_H;
      pF.concrete.get(160).addBox(cx, curbH * 0.5, cz + d * 0.5 - curbT * 0.5, w, curbH, curbT, cConcreteDark, { groundY: 0.0 });
      pF.concrete.get(160).addBox(cx, curbH * 0.5, cz - d * 0.5 + curbT * 0.5, w, curbH, curbT, cConcreteDark, { groundY: 0.0 });
      pF.concrete.get(160).addBox(cx + w * 0.5 - curbT * 0.5, curbH * 0.5, cz, curbT, curbH, d - curbT * 2, cConcreteDark, { groundY: 0.0 });
      pF.concrete.get(160).addBox(cx - w * 0.5 + curbT * 0.5, curbH * 0.5, cz, curbT, curbH, d - curbT * 2, cConcreteDark, { groundY: 0.0 });

      // Corner tactile warning pods on front-facing bays
      if (r === 1) {
        const nDots = 12;
        const dotStart = cx - (w * 0.38);
        const dotStep = (w * 0.76) / (nDots - 1);
        for (let k = 0; k < nDots; k++) {
          const dx = dotStart + k * dotStep;
          for (const dzOff of [-0.14, -0.32]) {
            pF.amber.get(48).addCylinder(dx, PAD_H, cz + d * 0.5 + dzOff, 0.032, 0.024, 0.018, 6, cAmber, { groundY: PAD_H });
          }
        }
      }
    }
  }

  // Drainage grates along the central service channel
  for (let i = -4; i <= 4; i++) {
    const gx = i * 2.4;
    pF.steel.get(40).addBox(gx, 0.072, 0.0, 0.90, 0.024, 0.34, cSteel, { groundY: 0.0 });
    for (let s = -3; s <= 3; s++) {
      pF.rubber.get(32).addBox(gx + s * 0.11, 0.086, 0.0, 0.055, 0.012, 0.28, hexToLinear("#2A2623"), { groundY: 0.0 });
    }
  }

  // ---------------------------------------------------------------------------
  // MODULE A: Primary Asset — Socavón (Sinkhole) + Pipes + Heavy Concrete Barriers
  // Placed in NW Bay (cx = -7.8, cz = -4.2, surface Y = 0.16)
  // ---------------------------------------------------------------------------
  const socX = -7.8;
  const socZ = -4.2;
  const surfY = PAD_H;

  // Multi-ring jagged crater rim simulating collapsed Guadalajara asphalt
  const rimSegs = 28;
  const rxOuter = 2.65;
  const rzOuter = 2.25;
  const rxMid = 1.98;
  const rzMid = 1.64;
  const rxInner = 1.38;
  const rzInner = 1.12;
  const cEarthDark = hexToLinear("#7E492D");
  const cEarthMid = hexToLinear("#B86B43");
  const cBrick = hexToLinear("#9A5534");

  for (let i = 0; i < rimSegs; i++) {
    const a0 = (i / rimSegs) * TAU;
    const a1 = ((i + 1) / rimSegs) * TAU;
    const j0 = 0.88 + 0.24 * Math.sin(i * 2.7 + 0.6);
    const j1 = 0.88 + 0.24 * Math.sin((i + 1) * 2.7 + 0.6);
    const midA = (a0 + a1) * 0.5;
    const cxSlab = socX + Math.cos(midA) * (rxOuter * 0.88 * ((j0 + j1) * 0.5));
    const czSlab = socZ + Math.sin(midA) * (rzOuter * 0.88 * ((j0 + j1) * 0.5));
    const slabW = 0.62 + rng() * 0.30;
    const slabD = 0.52 + rng() * 0.24;
    const slabY = surfY + 0.05 + rng() * 0.08;
    pA.asphalt.get(36).addBox(cxSlab, slabY, czSlab, slabW, 0.14 + rng() * 0.06, slabD, shadeColor(cAsphalt, 0.72 + rng() * 0.28), {
      yaw: midA + (rng() - 0.5) * 0.35,
      groundY: surfY,
    });

    // Broken concrete sub-base ledge chunks
    const mx = socX + Math.cos(midA) * (rxMid * (0.90 + 0.16 * Math.cos(i * 3.1)));
    const mz = socZ + Math.sin(midA) * (rzMid * (0.90 + 0.16 * Math.cos(i * 3.1)));
    pA.concrete.get(36).addBox(mx, surfY + 0.02 + rng() * 0.05, mz, 0.44 + rng() * 0.20, 0.18, 0.34 + rng() * 0.16, shadeColor(cConcreteDark, 0.78 + rng() * 0.22), {
      yaw: midA + 0.2,
      groundY: surfY,
    });

    // Terracotta earthen mound collar / exposed soil banks
    const ex = socX + Math.cos(midA) * (rxInner * (0.92 + 0.15 * Math.sin(i * 4.2)));
    const ez = socZ + Math.sin(midA) * (rzInner * (0.92 + 0.15 * Math.sin(i * 4.2)));
    pA.earth.get(36).addBox(ex, surfY + 0.07 + rng() * 0.08, ez, 0.48, 0.18 + rng() * 0.06, 0.42, shadeColor(cEarthMid, 0.80 + rng() * 0.24), {
      yaw: midA,
      groundY: surfY,
    });
  }

  // Deep-looking terraced rubble bed & soil mound sitting cleanly ON top of plinth (never negative Y)
  pA.earth.get(160).addCylinder(socX, surfY, socZ, rxMid * 0.92, rxInner * 0.86, 0.04, 24, cEarthDark, { groundY: surfY });
  pA.earth.get(160).addCylinder(socX, surfY + 0.04, socZ, rxInner * 0.78, rxInner * 0.62, 0.05, 20, shadeColor(cEarthDark, 0.75), { groundY: surfY });

  // Exposed underground utility pipes inside the socavón with flanged bolted collars
  const pipeSpecs = [
    { z: socZ - 0.36, r: 0.24, mat: pA.earth, col: cBrick, len: 3.1 },
    { z: socZ + 0.42, r: 0.15, mat: pA.steel, col: hexToLinear("#5C5650"), len: 2.8 },
  ];
  for (const pp of pipeSpecs) {
    const startX = socX - pp.len * 0.5;
    const endX = socX + pp.len * 0.5;
    const py = surfY + pp.r + 0.03;
    pp.mat.get(180).addTube([[startX, py, pp.z], [endX, py, pp.z]], pp.r, 14, pp.col, { groundY: surfY });
    // Flanged steel coupling collars along pipe
    for (const fx of [socX - 0.72, socX + 0.08, socX + 0.78]) {
      pA.steel.get(160).addTube([[fx - 0.06, py, pp.z], [fx + 0.06, py, pp.z]], pp.r * 1.18, 16, hexToLinear("#4A443E"), { groundY: surfY });
      for (let b = 0; b < 6; b++) {
        const ba = (b / 6) * TAU;
        pA.amber.get(40).addBox(fx, py + Math.sin(ba) * pp.r * 1.12, pp.z + Math.cos(ba) * pp.r * 1.12, 0.14, 0.03, 0.03, hexToLinear("#9A7B56"), { groundY: surfY });
      }
    }
    // Subtle corrugation ribs along the terracotta storm pipe
    if (pp.r > 0.2) {
      for (let rx = startX + 0.15; rx < endX - 0.15; rx += 0.22) {
        pA.earth.get(120).addTube([[rx - 0.025, py, pp.z], [rx + 0.025, py, pp.z]], pp.r * 1.07, 14, shadeColor(cBrick, 0.88), { groundY: surfY });
      }
    }
  }

  // Exposed jagged rebar grid bars sticking across the cavity edge
  for (let i = -3; i <= 3; i++) {
    const rx = socX + i * 0.42;
    pA.steel.get(48).addTube([[rx, surfY + 0.17, socZ - 1.55], [rx + (rng() - 0.5) * 0.18, surfY + 0.24 + rng() * 0.06, socZ - 0.72]], 0.014, 6, hexToLinear("#6B4232"), { groundY: surfY });
    pA.steel.get(48).addTube([[rx, surfY + 0.17, socZ + 1.55], [rx + (rng() - 0.5) * 0.18, surfY + 0.22 + rng() * 0.06, socZ + 0.78]], 0.014, 6, hexToLinear("#6B4232"), { groundY: surfY });
  }

  // Scattered excavated soil/asphalt rubble rocks around the sinkhole
  for (let i = 0; i < 64; i++) {
    const ang = rng() * TAU;
    const rad = 1.55 + rng() * 1.55;
    const bx = socX + Math.cos(ang) * rad;
    const bz = socZ + Math.sin(ang) * (rad * 0.85);
    const sz = 0.075 + rng() * 0.16;
    const pick = i % 3;
    const pool = pick === 0 ? pA.earth : (pick === 1 ? pA.asphalt : pA.concrete);
    const col = pick === 0 ? cEarthMid : (pick === 1 ? cAsphalt : cConcreteDark);
    pool.get(120).addSphere(bx, surfY + sz * 0.55, bz, sz * 1.2, sz * 0.68, sz, 6, 9, shadeColor(col, 0.78 + rng() * 0.32), { groundY: surfY });
  }

  // Heavy Concrete Jersey Barriers framing the North and West sides of the socavón
  addJerseyBarrier(pA, socX - 1.45, surfY, socZ - 3.05, 2.35, 0.92, 0.62, 0.0, "concrete");
  addJerseyBarrier(pA, socX + 1.05, surfY, socZ - 3.05, 2.35, 0.92, 0.62, 0.0, "concrete");
  addJerseyBarrier(pA, socX - 3.12, surfY, socZ - 0.65, 2.35, 0.92, 0.62, Math.PI * 0.5, "concrete");
  addJerseyBarrier(pA, socX + 3.05, surfY, socZ - 1.35, 2.10, 0.92, 0.62, Math.PI * 0.5, "concrete");

  // ---------------------------------------------------------------------------
  // MODULE B: Corner / Variant — Water-Filled Orange/Cream Jersey Barriers & Sawhorses
  // Placed in North-Center Bay (cx = 0.0, cz = -4.2)
  // ---------------------------------------------------------------------------
  const mbX = 0.0;
  const mbZ = -4.2;

  // Sweeping L-curve chain of interlocking plastic New Jersey barriers
  const barrierChain = [
    { x: mbX - 2.35, z: mbZ - 2.15, yaw: 0.0, variant: "orange" },
    { x: mbX - 0.60, z: mbZ - 2.15, yaw: 0.0, variant: "cream" },
    { x: mbX + 1.15, z: mbZ - 2.15, yaw: 0.0, variant: "orange" },
    { x: mbX + 2.55, z: mbZ - 1.32, yaw: -Math.PI * 0.25, variant: "cream" },
    { x: mbX + 2.92, z: mbZ + 0.35, yaw: -Math.PI * 0.5, variant: "orange" },
    { x: mbX + 2.92, z: mbZ + 2.05, yaw: -Math.PI * 0.5, variant: "cream" },
  ];
  for (const b of barrierChain) {
    addJerseyBarrier(pB, b.x, surfY, b.z, 1.62, 0.86, 0.52, b.yaw, b.variant);
  }

  // Steel A-Frame Sawhorse Barricades (caballetes viales)
  addSawhorseBarricade(pB, mbX - 1.45, surfY, mbZ + 0.25, 2.0, 1.02, 0.12);
  addSawhorseBarricade(pB, mbX + 0.85, surfY, mbZ + 0.85, 2.0, 1.02, -0.20);
  addSawhorseBarricade(pB, mbX - 0.90, surfY, mbZ + 2.25, 1.65, 0.96, 0.0);

  // Modular pedestrian tubular crowd barricade segments in NE bay transition
  const crowdBarricade = (cx, cz, len, yaw) => {
    const h = 1.06;
    const hw = len * 0.5;
    const [x0, z0] = rotY(cx, cz, -hw, 0, yaw);
    const [x1, z1] = rotY(cx, cz, hw, 0, yaw);
    const stl = pB.steel;
    // Outer loop frame
    stl.get(180).addTube([[x0, surfY + 0.18, z0], [x0, surfY + h, z0], [x1, surfY + h, z1], [x1, surfY + 0.18, z1], [x0, surfY + 0.18, z0]], 0.025, 8, hexToLinear("#5C5650"), { groundY: surfY });
    // Feet
    for (const side of [-1, 1]) {
      const [fx, fz] = rotY(cx, cz, side * (hw - 0.18), 0, yaw);
      const [fa, za] = rotY(cx, cz, side * (hw - 0.18), -0.32, yaw);
      const [fb, zb] = rotY(cx, cz, side * (hw - 0.18), 0.32, yaw);
      stl.get(80).addTube([[fa, surfY + 0.025, za], [fb, surfY + 0.025, zb]], 0.022, 8, hexToLinear("#4D4742"), { groundY: surfY });
      stl.get(48).addTube([[fx, surfY + 0.025, fz], [fx, surfY + 0.18, fz]], 0.022, 6, hexToLinear("#4D4742"), { groundY: surfY });
    }
    // Vertical inner pickets
    const nBars = 11;
    for (let i = 1; i < nBars; i++) {
      const lx = -hw + (i / nBars) * len;
      const [px, pz] = rotY(cx, cz, lx, 0, yaw);
      stl.get(48).addCylinder(px, surfY + 0.18, pz, 0.012, 0.012, h - 0.18, 6, hexToLinear("#6C655D"), { groundY: surfY });
    }
    // Top orange reflector rail
    pB.orange.get(32).addBox(cx, surfY + h - 0.09, cz, len * 0.88, 0.065, 0.045, hexToLinear("#FF6B00"), { yaw, groundY: surfY });
  };
  crowdBarricade(mbX - 2.45, mbZ + 1.55, 2.2, 1.48);

  // ---------------------------------------------------------------------------
  // MODULE C: Secondary Fixture — Cones, Safety Drums, Delineator Bollards & Sandbags
  // Placed in SW Bay (cx = -7.8, cz = 4.2)
  // ---------------------------------------------------------------------------
  const mcX = -7.8;
  const mcZ = 4.2;

  // Grid of 12 sculpted traffic cones in 3 distinct heights
  const conePositions = [
    [-2.5, -2.5, 1.15], [-1.3, -2.5, 1.15], [-0.1, -2.5, 1.0], [1.1, -2.5, 0.85],
    [-2.5, -1.2, 1.0],  [-1.3, -1.2, 1.0],  [-0.1, -1.2, 0.85], [1.1, -1.2, 0.72],
    [-2.5, 0.1, 0.85],  [-1.3, 0.1, 0.72],  [-0.1, 0.1, 0.72],  [1.1, 0.1, 1.0],
  ];
  for (const [dx, dz, sc] of conePositions) {
    addTrafficCone(pC, mcX + dx, surfY, mcZ + dz, sc);
  }
  // Stacked trio of cones ready for deployment
  for (let s = 0; s < 3; s++) {
    addTrafficCone(pC, mcX + 2.35, surfY + s * 0.11, mcZ - 2.35, 0.95);
  }

  // Row of 5 traffic safety drums (tambos viales)
  for (let i = 0; i < 5; i++) {
    const dx = mcX - 2.45 + i * 1.22;
    const dz = mcZ + 2.25;
    addSafetyDrum(pC, dx, surfY, dz, i % 2 === 0 ? 1.0 : 0.92);
  }

  // Flexible orange delineator bollards (hitos viales)
  for (let i = 0; i < 4; i++) {
    const bx = mcX + 2.45;
    const bz = mcZ - 1.15 + i * 0.86;
    pC.rubber.get(100).addCylinder(bx, surfY, bz, 0.16, 0.14, 0.04, 12, hexToLinear("#2B2724"), { groundY: surfY });
    pC.orange.get(120).addCylinder(bx, surfY + 0.04, bz, 0.052, 0.046, 0.86, 12, hexToLinear("#FF6B00"), { groundY: surfY });
    pC.amber.get(80).addCylinder(bx, surfY + 0.62, bz, 0.050, 0.049, 0.12, 12, hexToLinear("#FFB74D"), { capTop: false, capBottom: false, groundY: surfY });
    pC.concrete.get(80).addCylinder(bx, surfY + 0.76, bz, 0.049, 0.048, 0.09, 12, hexToLinear("#F2ECE2"), { capTop: false, capBottom: false, groundY: surfY });
  }

  // Neat palletized stack of burlap sandbags (costales)
  for (let layer = 0; layer < 3; layer++) {
    const count = 4 - layer;
    for (let j = 0; j < count; j++) {
      const bx = mcX - 0.55 + j * 0.52 + layer * 0.25;
      const bz = mcZ + 1.18;
      addSandbag(pC, bx, surfY + layer * 0.145, bz, 0.08 * (layer % 2 === 0 ? 1 : -1), 0.96);
    }
  }

  // ---------------------------------------------------------------------------
  // MODULE D: Canopy / Cover — Pop-Up Work Zone Shade Canopy + Steel Trench Plates
  // Placed in South-Center Bay (cx = 0.0, cz = 4.2, peak ~2.78m <= 2.8m!)
  // ---------------------------------------------------------------------------
  const mdX = 0.0;
  const mdZ = 4.2;
  const canW = 3.2;
  const canD = 3.2;
  const eaveY = surfY + 2.02;
  const peakY = surfY + 2.62; // total world height = 2.78m (matches dimensionsM.heightY = 2.8m!)

  // 4 Telescoping steel legs + weighted sandbag/concrete feet
  const legCorners = [
    [-canW * 0.48, -canD * 0.48],
    [canW * 0.48, -canD * 0.48],
    [canW * 0.48, canD * 0.48],
    [-canW * 0.48, canD * 0.48],
  ];
  for (const [lx, lz] of legCorners) {
    const px = mdX + lx;
    const pz = mdZ + lz;
    pD.steel.get(40).addBox(px, surfY + 0.02, pz, 0.20, 0.04, 0.20, hexToLinear("#4D4742"), { groundY: surfY });
    pD.steel.get(40).addBox(px, surfY + 0.04 + 0.55, pz, 0.068, 1.10, 0.068, hexToLinear("#5C5650"), { groundY: surfY });
    pD.steel.get(40).addBox(px, surfY + 1.14 + 0.44, pz, 0.052, 0.88, 0.052, hexToLinear("#756E66"), { groundY: surfY });
    // Corner anchor sandbag
    addSandbag(pD, px + (lx > 0 ? -0.18 : 0.18), surfY, pz + (lz > 0 ? -0.14 : 0.14), 0.4, 0.88);
  }

  // Scissor truss cross-braces along all 4 sides
  for (let i = 0; i < 4; i++) {
    const [ax, az] = legCorners[i];
    const [bx, bz] = legCorners[(i + 1) % 4];
    const mx = mdX + (ax + bx) * 0.5;
    const mz = mdZ + (az + bz) * 0.5;
    const yLo = eaveY - 0.34;
    const yHi = eaveY - 0.06;
    pD.steel.get(96).addTube([[mdX + ax, yLo, mdZ + az], [mx, yHi, mz], [mdX + bx, yLo, mdZ + bz]], 0.016, 6, hexToLinear("#625B54"), { groundY: surfY });
    pD.steel.get(96).addTube([[mdX + ax, yHi, mdZ + az], [mx, yLo, mz], [mdX + bx, yHi, mdZ + bz]], 0.016, 6, hexToLinear("#625B54"), { groundY: surfY });
  }

  // Peaked pyramidal canvas canopy roof with crisp triangular facets & overhanging valance
  const cTop = [mdX, peakY, mdZ];
  const rC = [
    [mdX - canW * 0.54, eaveY, mdZ + canD * 0.54],
    [mdX + canW * 0.54, eaveY, mdZ + canD * 0.54],
    [mdX + canW * 0.54, eaveY, mdZ - canD * 0.54],
    [mdX - canW * 0.54, eaveY, mdZ - canD * 0.54],
  ];
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    const col = i % 2 === 0 ? hexToLinear("#FF6B00") : hexToLinear("#F0E6D6");
    const pool = i % 2 === 0 ? pD.orange : pD.concrete;
    pool.get(24).addFlatQuad(rC[i], rC[next], cTop, cTop, col, { groundY: surfY });
    // Interior soffit underside so canopy isn't hollow from below
    pool.get(24).addFlatQuad(rC[next], rC[i], [mdX, peakY - 0.03, mdZ], [mdX, peakY - 0.03, mdZ], shadeColor(col, 0.72), { groundY: surfY });
    // Hanging skirt valance
    const v0 = [rC[i][0], eaveY - 0.24, rC[i][2]];
    const v1 = [rC[next][0], eaveY - 0.24, rC[next][2]];
    pD.orange.get(24).addFlatQuad(v0, v1, rC[next], rC[i], hexToLinear("#E05A00"), { groundY: surfY });
    pD.amber.get(24).addFlatQuad(
      [rC[i][0], eaveY - 0.20, rC[i][2]],
      [rC[next][0], eaveY - 0.20, rC[next][2]],
      [rC[next][0], eaveY - 0.14, rC[next][2]],
      [rC[i][0], eaveY - 0.14, rC[i][2]],
      hexToLinear("#FFB74D"),
      { groundY: surfY }
    );
  }
  // Peak finial cap
  pD.steel.get(64).addCylinder(mdX, peakY - 0.02, mdZ, 0.08, 0.04, 0.06, 10, hexToLinear("#4D4742"), { groundY: surfY });

  // Heavy Steel Trench Crossing Plate with anti-slip diamond ribs next to canopy
  const tpX = mdX;
  const tpZ = mdZ - 2.65;
  pD.steel.get(40).addBox(tpX, surfY + 0.028, tpZ, 2.40, 0.056, 1.50, hexToLinear("#56504B"), { groundY: surfY });
  for (let i = -5; i <= 5; i++) {
    pD.steel.get(32).addBox(tpX + i * 0.20, surfY + 0.062, tpZ, 0.05, 0.014, 1.34, hexToLinear("#6C655E"), { groundY: surfY });
  }
  // Asphalt cold-patch ramps around steel plate edges
  for (const sZ of [-0.85, 0.85]) {
    pD.asphalt.get(32).addBox(tpX, surfY + 0.018, tpZ + sZ, 2.42, 0.036, 0.22, hexToLinear("#4C4742"), { groundY: surfY });
  }

  // Timber & steel trench crossing bridge deck resting right beside canopy
  const brX = mdX;
  const brZ = mdZ + 2.72;
  pD.steel.get(40).addBox(brX, surfY + 0.06, brZ, 2.60, 0.12, 1.15, hexToLinear("#4D4742"), { groundY: surfY });
  for (let p = -6; p <= 6; p++) {
    pD.earth.get(32).addBox(brX + p * 0.19, surfY + 0.135, brZ, 0.16, 0.036, 1.10, shadeColor(hexToLinear("#B87D4B"), 0.86 + (p % 2) * 0.14), { groundY: surfY });
  }
  // Bridge safety orange kick-rails and tubular pedestrian handrails
  for (const sZ of [-0.52, 0.52]) {
    pD.orange.get(32).addBox(brX, surfY + 0.18, brZ + sZ, 2.58, 0.08, 0.06, hexToLinear("#FF6B00"), { groundY: surfY });
    for (const pxOff of [-1.20, -0.40, 0.40, 1.20]) {
      pD.orange.get(64).addCylinder(brX + pxOff, surfY + 0.22, brZ + sZ, 0.024, 0.024, 0.84, 10, hexToLinear("#FF6B00"), { groundY: surfY });
    }
    pD.orange.get(96).addTube([[brX - 1.22, surfY + 1.06, brZ + sZ], [brX + 1.22, surfY + 1.06, brZ + sZ]], 0.026, 10, hexToLinear("#FF6B00"), { groundY: surfY });
    pD.amber.get(80).addTube([[brX - 1.22, surfY + 0.64, brZ + sZ], [brX + 1.22, surfY + 0.64, brZ + sZ]], 0.020, 8, hexToLinear("#FFB74D"), { groundY: surfY });
  }

  // ---------------------------------------------------------------------------
  // MODULE E: Signage & Details — Diamond Signs, Chevron Boards & Municipal Notice
  // Placed in SE Bay (cx = +7.8, cz = +4.2) + perimeter accent signs
  // ---------------------------------------------------------------------------
  const meX = 7.8;
  const meZ = 4.2;

  addDiamondSign(pE, meX - 2.15, surfY, meZ - 1.35, 0.15, 1.0);
  addDiamondSign(pE, meX - 0.15, surfY, meZ - 1.55, -0.10, 0.92);
  addChevronBoard(pE, meX + 1.55, surfY, meZ - 1.30, 1.85, 0.68, -0.22, 1);
  addChevronBoard(pE, meX - 1.65, surfY, meZ + 1.65, 1.85, 0.68, 0.10, -1);
  addNoticeBoard(pE, meX + 1.15, surfY, meZ + 1.65, 0.0);

  // Additional diamond warning sign guarding the socavón on the North-West approach
  addDiamondSign(pE, socX + 2.55, surfY, socZ + 2.45, 0.35, 0.88);

  // ---------------------------------------------------------------------------
  // MODULE G: Accent Hardware — Flashing Amber Beacons, Floodlight Tower, Tape & Toolbox
  // Placed in NE Bay (cx = +7.8, cz = -4.2) + beacon mounts on hero barriers
  // ---------------------------------------------------------------------------
  const mgX = 7.8;
  const mgZ = -4.2;

  // Solar amber flashing beacons atop key barriers in the scene
  addAmberBeacon(pG, socX - 2.25, surfY + 0.92, socZ - 3.05, 1.0);
  addAmberBeacon(pG, socX + 1.95, surfY + 0.92, socZ - 3.05, 1.0);
  addAmberBeacon(pG, mbX - 2.35, surfY + 0.86, mbZ - 2.15, 0.95);
  addAmberBeacon(pG, mbX + 1.15, surfY + 0.86, mbZ - 2.15, 0.95);
  addAmberBeacon(pG, mbX + 2.92, surfY + 0.86, mbZ + 2.05, 0.95);

  // Portable Tripod Dual Work-Light Tower (height ~2.45m <= 2.8m)
  const ltX = mgX - 1.45;
  const ltZ = mgZ - 0.85;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.4;
    const fx = ltX + Math.cos(a) * 0.68;
    const fz = ltZ + Math.sin(a) * 0.68;
    pG.steel.get(64).addTube([[fx, surfY + 0.03, fz], [ltX, surfY + 0.72, ltZ]], 0.024, 8, hexToLinear("#4F4944"), { groundY: surfY });
    pG.rubber.get(32).addCylinder(fx, surfY, fz, 0.055, 0.048, 0.04, 8, hexToLinear("#262320"), { groundY: surfY });
  }
  pG.orange.get(100).addCylinder(ltX, surfY + 0.62, ltZ, 0.068, 0.062, 0.24, 12, hexToLinear("#FF6B00"), { groundY: surfY });
  pG.steel.get(120).addCylinder(ltX, surfY + 0.86, ltZ, 0.034, 0.028, 1.38, 10, hexToLinear("#5B554E"), { groundY: surfY });
  // Crossbar T-arm
  pG.steel.get(40).addBox(ltX, surfY + 2.24, ltZ, 0.88, 0.05, 0.05, hexToLinear("#4F4944"), { groundY: surfY });
  // Dual warm amber floodlight heads
  for (const sX of [-0.30, 0.30]) {
    pG.orange.get(36).addBox(ltX + sX, surfY + 2.34, ltZ + 0.02, 0.28, 0.19, 0.14, hexToLinear("#E65C00"), { groundY: surfY });
    pG.beacon.get(36).addBox(ltX + sX, surfY + 2.34, ltZ + 0.095, 0.23, 0.14, 0.025, hexToLinear("#FFC266"), { groundY: surfY });
    // Cooling fins on back
    for (let f = -2; f <= 2; f++) {
      pG.steel.get(28).addBox(ltX + sX + f * 0.05, surfY + 2.34, ltZ - 0.065, 0.018, 0.16, 0.03, hexToLinear("#3E3934"), { groundY: surfY });
    }
  }

  // Caution tape stanchion posts with sagging high-vis orange ribbon spans
  const postCoords = [
    [mgX - 2.65, mgZ + 2.15],
    [mgX - 0.25, mgZ + 2.15],
    [mgX + 2.15, mgZ + 2.15],
    [mgX + 2.15, mgZ - 0.35],
  ];
  for (const [px, pz] of postCoords) {
    pG.rubber.get(90).addCylinder(px, surfY, pz, 0.18, 0.16, 0.055, 12, hexToLinear("#262320"), { groundY: surfY });
    pG.orange.get(100).addCylinder(px, surfY + 0.055, pz, 0.036, 0.034, 0.96, 10, hexToLinear("#FF6B00"), { groundY: surfY });
    pG.amber.get(80).addCylinder(px, surfY + 0.78, pz, 0.038, 0.038, 0.12, 10, hexToLinear("#FFB74D"), { capTop: false, capBottom: false, groundY: surfY });
    pG.steel.get(64).addSphere(px, surfY + 1.03, pz, 0.044, 0.044, 0.044, 6, 8, hexToLinear("#4D4742"), { groundY: surfY });
  }
  for (let i = 0; i < postCoords.length - 1; i++) {
    const [x0, z0] = postCoords[i];
    const [x1, z1] = postCoords[i + 1];
    const segs = 12;
    const tapeY = surfY + 0.94;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const sag0 = -0.10 * Math.sin(t0 * Math.PI);
      const sag1 = -0.10 * Math.sin(t1 * Math.PI);
      const ax = x0 + (x1 - x0) * t0;
      const az = z0 + (z1 - z0) * t0;
      const bx = x0 + (x1 - x0) * t1;
      const bz = z0 + (z1 - z0) * t1;
      const tapeCol = s % 2 === 0 ? hexToLinear("#FF6B00") : hexToLinear("#FFB74D");
      const tapePool = s % 2 === 0 ? pG.orange : pG.amber;
      const hHalf = 0.045;
      const mb = tapePool.get(16);
      mb.addFlatQuad([ax, tapeY + sag0 - hHalf, az], [bx, tapeY + sag1 - hHalf, bz], [bx, tapeY + sag1 + hHalf, bz], [ax, tapeY + sag0 + hHalf, az], tapeCol, { groundY: surfY });
      mb.addFlatQuad([bx, tapeY + sag1 - hHalf, bz], [ax, tapeY + sag0 - hHalf, az], [ax, tapeY + sag0 + hHalf, az], [bx, tapeY + sag1 + hHalf, bz], shadeColor(tapeCol, 0.92), { groundY: surfY });
    }
  }

  // Heavy municipal work-site steel tool chest + conduit cable reel spool
  const tbX = mgX + 1.05;
  const tbZ = mgZ - 1.95;
  pG.green.get(36).addBox(tbX, surfY + 0.34, tbZ, 1.28, 0.68, 0.68, hexToLinear("#2D6A4F"), { groundY: surfY });
  pG.green.get(36).addBox(tbX, surfY + 0.72, tbZ, 1.32, 0.10, 0.72, shadeColor(hexToLinear("#2D6A4F"), 1.08), { groundY: surfY });
  for (const sX of [-0.46, 0.46]) {
    pG.steel.get(32).addBox(tbX + sX, surfY + 0.69, tbZ + 0.35, 0.09, 0.14, 0.04, hexToLinear("#7A736A"), { groundY: surfY });
  }
  // Cable reel spool with coiled orange conduit
  const spX = mgX + 0.55;
  const spZ = mgZ + 0.45;
  for (const sX of [-0.26, 0.26]) {
    pG.earth.get(180).addTube([[spX + sX - 0.03, surfY + 0.52, spZ], [spX + sX + 0.03, surfY + 0.52, spZ]], 0.52, 20, hexToLinear("#B88B58"), { groundY: surfY });
  }
  pG.orange.get(220).addTube([[spX - 0.22, surfY + 0.52, spZ], [spX + 0.22, surfY + 0.52, spZ]], 0.38, 18, hexToLinear("#FF6B00"), { groundY: surfY });
  for (let c = -3; c <= 3; c++) {
    pG.orange.get(120).addTube([[spX + c * 0.055 - 0.015, surfY + 0.52, spZ], [spX + c * 0.055 + 0.015, surfY + 0.52, spZ]], 0.405, 16, shadeColor(hexToLinear("#FF6B00"), 0.90 + (c & 1) * 0.10), { groundY: surfY });
  }

  // Standalone display beacons arranged neatly on a mini steel shelf rail
  for (let i = 0; i < 4; i++) {
    addAmberBeacon(pG, mgX - 2.35 + i * 0.42, surfY, mgZ - 2.85, 1.0);
  }

  // Add named child nodes for all non-root required parts
  const moduleGroups = [
    ["Module_A_Primary_Asset", grpA],
    ["Module_B_Corner_Or_Variant", grpB],
    ["Module_C_Secondary_Fixture", grpC],
    ["Module_D_Canopy_Or_Cover", grpD],
    ["Module_E_Signage_Or_Details", grpE],
    ["Module_F_Curb_Or_Base_Plinth", grpF],
    ["Module_G_Accent_Hardware", grpG],
  ];

  const childNodeIndices = [];
  for (const [partName, grp] of moduleGroups) {
    childNodeIndices.push(scene.addNode({ name: partName, mesh: grp.index }));
  }

  // Root node with NO mesh, containing all children and license extras
  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const outGlbPath = path.join(__dirname, entry.glbFile);
  const stats = scene.writeGlb(outGlbPath);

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
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...moduleGroups.map(([n]) => n)],
    stats,
  };

  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `[BUILD] ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.kb} KB | ${stats.nodes} nodes | minY=${stats.bboxMin[1]}m | maxY=${stats.bboxMax[1]}m`
  );
}

buildP44();
