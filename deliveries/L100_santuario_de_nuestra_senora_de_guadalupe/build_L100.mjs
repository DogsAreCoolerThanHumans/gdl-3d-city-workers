#!/usr/bin/env node
/**
 * Wave-6 Landmark Shard Builder: L100
 * Santuario de Nuestra Senora de Guadalupe (Paseo Fray Antonio Alcalde, Guadalajara)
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
const SHARD_ID = "L100";
const BUILDER_NAME = "build_L100.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Paseo Fray Antonio Alcalde";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = items.find((s) => s && s.id === id);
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

function addBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  pool.get(24).addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addCyl(pool, cx, y0, cz, r0, r1, h, segs, rgba, opts = {}) {
  const flutes = opts.flutes ?? 0;
  const nSeg = flutes > 0 ? flutes * 2 : segs;
  const rings = opts.rings ?? 1;
  const est = (rings + 1) * (nSeg + 1) + (nSeg + 2) * 2;
  pool.get(est).addCylinder(cx, y0, cz, r0, r1, h, segs, rgba, opts);
}

function addSphere(pool, cx, cy, cz, rx, ry, rz, segs, rings, rgba, opts = {}) {
  const est = (rings + 1) * (segs + 1);
  pool.get(est).addSphere(cx, cy, cz, rx, ry, rz, segs, rings, rgba, opts);
}

function addLathe(pool, cx, y0, cz, profile, segs, rgba, opts = {}) {
  const est = profile.length * (segs + 1) + 4;
  pool.get(est).addLathe(cx, y0, cz, profile, segs, rgba, opts);
}

function addRing(pool, cx, cy, cz, rIn, rOut, h, segs, rgba, opts = {}) {
  const est = (segs + 1) * 8;
  pool.get(est).addRing(cx, cy, cz, rIn, rOut, h, segs, rgba, opts);
}

function addArch(pool, cx, y0, cz, span, legH, depth, thick, segs, rgba, opts = {}) {
  const est = segs * 32 + 96;
  pool.get(est).addArch(cx, y0, cz, span, legH, depth, thick, segs, rgba, opts);
}

function addArcadeRow(pool, cx, y0, cz, bays, baySpan, legH, depth, thick, segs, rgba, opts = {}) {
  const est = bays * (segs * 32 + 96);
  pool.get(est).addArcadeRow(cx, y0, cz, bays, baySpan, legH, depth, thick, segs, rgba, opts);
}

function addCornice(pool, x0, y0, z0, length, depth, profile, rgba, opts = {}) {
  const est = (profile ? profile.length : 10) * 16 + 32;
  pool.get(est).addCorniceProfile(x0, y0, z0, length, depth, profile, rgba, opts);
}

function addTree(pool, cx, y0, cz, scale, seed, trunkCol, leafCol) {
  pool.get(3200).addTreeCluster(cx, y0, cz, 1, 0.0, 6.2 * scale, trunkCol, leafCol, {
    seed,
    trunkSegs: 7,
    canopyLatSegs: 6,
    canopyLonSegs: 8,
  });
}

function addQuad(pool, p0, p1, p2, p3, rgba, opts = {}) {
  pool.get(4).addFlatQuad(p0, p1, p2, p3, rgba, opts);
}

function addTube(pool, pts, radius, segs, rgba, opts = {}) {
  const est = pts.length * (segs + 1) + segs * 2;
  pool.get(est).addTube(pts, radius, segs, rgba, opts);
}

/**
 * Adds a vertical hollow ring facing along the Z axis (for rose window, medallions, cross halo).
 */
function addRingZ(pool, cx, cy, cz, rIn, rOut, depth, segs, rgba) {
  const hz = depth * 0.5;
  for (let i = 0; i < segs; i++) {
    const a0 = (TAU * i) / segs;
    const a1 = (TAU * (i + 1)) / segs;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const i0f = [cx + c0 * rIn, cy + s0 * rIn, cz + hz];
    const i1f = [cx + c1 * rIn, cy + s1 * rIn, cz + hz];
    const o0f = [cx + c0 * rOut, cy + s0 * rOut, cz + hz];
    const o1f = [cx + c1 * rOut, cy + s1 * rOut, cz + hz];
    const i0b = [cx + c0 * rIn, cy + s0 * rIn, cz - hz];
    const i1b = [cx + c1 * rIn, cy + s1 * rIn, cz - hz];
    const o0b = [cx + c0 * rOut, cy + s0 * rOut, cz - hz];
    const o1b = [cx + c1 * rOut, cy + s1 * rOut, cz - hz];
    addQuad(pool, o0f, o1f, i1f, i0f, rgba); // front +Z
    addQuad(pool, i0b, i1b, o1b, o0b, rgba); // back -Z
    addQuad(pool, o0b, o1b, o1f, o0f, rgba); // outer
    addQuad(pool, i0f, i1f, i1b, i0b, rgba); // inner
  }
}

/**
 * Adds a solid vertical disc facing along the Z axis.
 */
function addDiscZ(pool, cx, cy, cz, r, depth, segs, rgba) {
  const hz = depth * 0.5;
  const cf = [cx, cy, cz + hz];
  const cb = [cx, cy, cz - hz];
  for (let i = 0; i < segs; i++) {
    const a0 = (TAU * i) / segs;
    const a1 = (TAU * (i + 1)) / segs;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const p0f = [cx + c0 * r, cy + s0 * r, cz + hz];
    const p1f = [cx + c1 * r, cy + s1 * r, cz + hz];
    const p0b = [cx + c0 * r, cy + s0 * r, cz - hz];
    const p1b = [cx + c1 * r, cy + s1 * r, cz - hz];
    addQuad(pool, cf, p0f, p1f, p1f, rgba);
    addQuad(pool, cb, p1b, p0b, p0b, rgba);
    addQuad(pool, p0b, p1b, p1f, p0f, rgba);
  }
}

/**
 * Adds a horizontal half-cylinder barrel vault roof aligned along Z or X axis.
 */
function addBarrelVault(pool, cx, y0, cz, halfWidth, height, length, segs, axis, rgba) {
  const hl = length * 0.5;
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const x0 = Math.cos(a0) * halfWidth;
    const yA = y0 + Math.sin(a0) * height;
    const x1 = Math.cos(a1) * halfWidth;
    const yB = y0 + Math.sin(a1) * height;
    if (axis === "z") {
      addQuad(pool, [cx + x0, yA, cz - hl], [cx + x1, yB, cz - hl], [cx + x1, yB, cz + hl], [cx + x0, yA, cz + hl], rgba);
      addQuad(pool, [cx, y0, cz + hl], [cx + x0, yA, cz + hl], [cx + x1, yB, cz + hl], [cx + x1, yB, cz + hl], rgba);
      addQuad(pool, [cx, y0, cz - hl], [cx + x1, yB, cz - hl], [cx + x0, yA, cz - hl], [cx + x0, yA, cz - hl], rgba);
    } else {
      addQuad(pool, [cx - hl, yA, cz + x0], [cx + hl, yA, cz + x0], [cx + hl, yB, cz + x1], [cx - hl, yB, cz + x1], rgba);
      addQuad(pool, [cx + hl, y0, cz], [cx + hl, yB, cz + x1], [cx + hl, yA, cz + x0], [cx + hl, yA, cz + x0], rgba);
      addQuad(pool, [cx - hl, y0, cz], [cx - hl, yA, cz + x0], [cx - hl, yB, cz + x1], [cx - hl, yB, cz + x1], rgba);
    }
  }
}

/**
 * Adds a classical urn finial / pinaculo resting at (cx, y0, cz).
 */
function addUrnFinial(pool, cx, y0, cz, scale, stoneCol, trimCol) {
  const s = scale;
  addBox(pool, cx, y0 + 0.12 * s, cz, 0.56 * s, 0.24 * s, 0.56 * s, stoneCol);
  const profile = [
    [0.24 * s, 0.24 * s],
    [0.14 * s, 0.38 * s],
    [0.22 * s, 0.62 * s],
    [0.32 * s, 0.88 * s],
    [0.26 * s, 1.12 * s],
    [0.12 * s, 1.28 * s],
    [0.18 * s, 1.38 * s],
    [0.09 * s, 1.56 * s],
    [0.02 * s, 1.82 * s],
  ];
  addLathe(pool, cx, y0, cz, profile, 12, trimCol, { capBottom: true, capTop: true });
}

/**
 * Adds a wrought-iron cross anchored at (cx, y0, cz).
 */
function addIronCross(pool, cx, y0, cz, height, armSpan, thick, ironCol, goldCol) {
  addBox(pool, cx, y0 + height * 0.5, cz, thick, height, thick, ironCol);
  const armY = y0 + height * 0.68;
  addBox(pool, cx, armY, cz, armSpan, thick, thick, ironCol);
  // Decorative trefoil tips in warm gilt bronze
  const tipR = thick * 1.15;
  addSphere(pool, cx, y0 + height + tipR * 0.5, cz, tipR, tipR, tipR, 8, 6, goldCol);
  addSphere(pool, cx - armSpan * 0.5, armY, cz, tipR, tipR, tipR, 8, 6, goldCol);
  addSphere(pool, cx + armSpan * 0.5, armY, cz, tipR, tipR, tipR, 8, 6, goldCol);
  addRingZ(pool, cx, armY, cz, thick * 1.8, thick * 2.5, thick * 0.7, 12, goldCol);
}

/**
 * Adds a fluted neoclassical/baroque column with Attic base & Corinthian capital.
 */
function addColumn(pool, ironPool, cx, y0, cz, r, h, flutes, shaftCol, trimCol) {
  const baseH = r * 1.15;
  const capH = r * 1.35;
  const shaftH = Math.max(0.4, h - baseH - capH);
  // Plinth + Attic torus base
  addBox(pool, cx, y0 + baseH * 0.28, cz, r * 2.55, baseH * 0.56, r * 2.55, trimCol);
  addCyl(pool, cx, y0 + baseH * 0.56, cz, r * 1.24, r * 1.06, baseH * 0.22, 16, trimCol);
  addCyl(pool, cx, y0 + baseH * 0.78, cz, r * 1.12, r * 1.02, baseH * 0.22, 16, shaftCol);
  // Fluted shaft with slight entasis
  addCyl(pool, cx, y0 + baseH, cz, r, r * 0.88, shaftH, 16, shaftCol, {
    flutes,
    fluteDepth: 0.085,
    rings: 2,
    entasis: r * 0.035,
  });
  // Necking + flared capital + abacus
  const capY = y0 + baseH + shaftH;
  addCyl(pool, cx, capY, cz, r * 0.90, r * 1.18, capH * 0.55, 16, trimCol);
  addCyl(pool, cx, capY + capH * 0.55, cz, r * 1.18, r * 1.30, capH * 0.25, 16, trimCol);
  addBox(pool, cx, capY + capH * 0.90, cz, r * 2.50, capH * 0.20, r * 2.50, trimCol);
}

/**
 * Adds a sculpted recessed arched window with stone frame, mullions, and warm-amber glass.
 */
function addArchedWindow(stonePool, trimPool, glassPool, ironPool, cx, y0, cz, w, rectH, depth, facing, stoneCol, trimCol, glassCol, ironCol) {
  const halfW = w * 0.5;
  const r = halfW;
  const yaw = facing === "+Z" ? 0 : facing === "-Z" ? Math.PI : facing === "+X" ? -Math.PI * 0.5 : Math.PI * 0.5;
  const nx = Math.sin(yaw);
  const nz = Math.cos(yaw);
  const tx = Math.cos(yaw);
  const tz = -Math.sin(yaw);

  const place = (lx, ly, lz) => [
    cx + lx * tx + lz * nx,
    y0 + ly,
    cz + lx * tz + lz * nz,
  ];

  // Stone surround jambs + sill + arch
  const frameT = Math.max(0.18, w * 0.14);
  for (const side of [-1, 1]) {
    const p = place(side * (halfW + frameT * 0.5), rectH * 0.5, 0);
    addBox(stonePool, p[0], p[1], p[2], frameT, rectH, depth, trimCol, { yaw });
  }
  const sill = place(0, -0.10, depth * 0.18);
  addBox(stonePool, sill[0], sill[1], sill[2], w + frameT * 2.6, 0.22, depth * 1.35, trimCol, { yaw });

  addArch(stonePool, cx, y0, cz, w + frameT * 0.5, rectH, depth, frameT * 0.95, 14, trimCol, {
    yaw,
    includeLegs: false,
  });

  // Keystone at crown of arch
  const key = place(0, rectH + r + frameT * 0.55, depth * 0.14);
  addBox(trimPool, key[0], key[1], key[2], frameT * 1.15, frameT * 1.75, depth * 0.85, stoneCol, { yaw });

  // Recessed warm-amber stained glazing
  const gp = place(0, rectH * 0.5, -depth * 0.28);
  addBox(glassPool, gp[0], gp[1], gp[2], w * 0.96, rectH * 0.98, 0.08, glassCol, { yaw });
  // Semicircular glass lunette (built from triangle fan quads)
  const gc = place(0, rectH, -depth * 0.28);
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const p1 = place(Math.cos(a0) * r * 0.96, rectH + Math.sin(a0) * r * 0.96, -depth * 0.28);
    const p2 = place(Math.cos(a1) * r * 0.96, rectH + Math.sin(a1) * r * 0.96, -depth * 0.28);
    addQuad(glassPool, gc, p1, p2, p2, glassCol);
  }

  // Wrought-iron mullions & horizontal transoms
  const mMid = place(0, (rectH + r * 0.85) * 0.5, -depth * 0.16);
  addBox(ironPool, mMid[0], mMid[1], mMid[2], 0.07, rectH + r * 0.85, 0.07, ironCol, { yaw });
  for (let k = 1; k <= 2; k++) {
    const ty = rectH * (k / 3);
    const tp = place(0, ty, -depth * 0.16);
    addBox(ironPool, tp[0], tp[1], tp[2], w * 0.96, 0.06, 0.06, ironCol, { yaw });
  }
  const hTrans = place(0, rectH, -depth * 0.16);
  addBox(ironPool, hTrans[0], hTrans[1], hTrans[2], w * 0.98, 0.08, 0.08, ironCol, { yaw });
}

/**
 * Adds a Baroque volute/scroll buttress along the Z-facing upper facade.
 */
function addBaroqueVolute(pool, cx, y0, cz, dirX, width, height, depth, col) {
  const steps = 10;
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const w0 = width * (1 - t0 * t0 * 0.88);
    const w1 = width * (1 - t1 * t1 * 0.88);
    const cy = y0 + (t0 + t1) * 0.5 * height;
    const sh = (height / steps) * 1.08;
    const avgW = (w0 + w1) * 0.5;
    const xOff = dirX * avgW * 0.5;
    addBox(pool, cx + xOff, cy, cz, avgW, sh, depth, col);
  }
  // Scroll eye at base and top
  addDiscZ(pool, cx + dirX * width * 0.82, y0 + 0.50, cz, 0.36, depth * 0.9, 12, col);
  addSphere(pool, cx + dirX * width * 0.82, y0 + 0.48, cz, 0.32, 0.32, depth * 0.48, 10, 8, col);
}

/**
 * Adds a colonial wrought-iron heritage streetlamp anchored at (cx, y0, cz).
 */
function addColonialLamp(ironPool, glowPool, cx, y0, cz, ironCol, amberCol, scale = 1.0) {
  const s = scale;
  addCyl(ironPool, cx, y0, cz, 0.24 * s, 0.18 * s, 0.45 * s, 10, ironCol);
  addCyl(ironPool, cx, y0 + 0.45 * s, cz, 0.16 * s, 0.11 * s, 0.55 * s, 10, ironCol);
  addCyl(ironPool, cx, y0 + 1.0 * s, cz, 0.085 * s, 0.06 * s, 3.05 * s, 10, ironCol);
  addRing(ironPool, cx, y0 + 1.0 * s, cz, 0.08 * s, 0.14 * s, 0.10 * s, 10, ironCol);
  addRing(ironPool, cx, y0 + 3.95 * s, cz, 0.06 * s, 0.13 * s, 0.10 * s, 10, ironCol);
  // Hexagonal glowing lantern
  const ly = y0 + 4.05 * s;
  addCyl(ironPool, cx, ly, cz, 0.14 * s, 0.22 * s, 0.08 * s, 6, ironCol);
  addCyl(glowPool, cx, ly + 0.08 * s, cz, 0.17 * s, 0.22 * s, 0.48 * s, 6, amberCol);
  addCyl(ironPool, cx, ly + 0.56 * s, cz, 0.28 * s, 0.08 * s, 0.24 * s, 6, ironCol);
  addSphere(ironPool, cx, ly + 0.84 * s, cz, 0.07 * s, 0.09 * s, 0.07 * s, 8, 6, ironCol);
  // Corner lantern struts
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6;
    const x1 = cx + Math.cos(a) * 0.20 * s;
    const z1 = cz + Math.sin(a) * 0.20 * s;
    addBox(ironPool, x1, ly + 0.32 * s, z1, 0.025 * s, 0.50 * s, 0.025 * s, ironCol);
  }
}

/**
 * Adds a Paseo Fray Antonio Alcalde timber-and-iron bench.
 */
function addBench(ironPool, woodPool, cx, y0, cz, yaw, ironCol, woodCol) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const p = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  for (const lx of [-0.95, 0, 0.95]) {
    const leg = p(lx, 0.23, 0);
    addBox(ironPool, leg[0], leg[1], leg[2], 0.08, 0.46, 0.52, ironCol, { yaw });
    const bk = p(lx, 0.64, -0.22);
    addBox(ironPool, bk[0], bk[1], bk[2], 0.07, 0.44, 0.08, ironCol, { yaw });
  }
  for (let i = 0; i < 4; i++) {
    const sl = p(0, 0.46, -0.18 + i * 0.12);
    addBox(woodPool, sl[0], sl[1], sl[2], 2.25, 0.045, 0.095, woodCol, { yaw });
  }
  for (let i = 0; i < 3; i++) {
    const bl = p(0, 0.58 + i * 0.11, -0.24 - i * 0.02);
    addBox(woodPool, bl[0], bl[1], bl[2], 2.25, 0.085, 0.04, woodCol, { yaw });
  }
}

function build() {
  const entry = loadQueueEntry(SHARD_ID);
  const scene = new GltfSceneBuilder();

  // Warm Guadalajara Cantera / Baroque Palette (Zero-Blue OLED compliant)
  const colCantera = hexToLinear(entry.paletteHexes[0] ?? "#DFC5A2");     // Cream cantera stone
  const colCanteraWarm = hexToLinear(entry.paletteHexes[1] ?? "#C9A173"); // Golden ochre trim
  const colTerracotta = hexToLinear(entry.paletteHexes[2] ?? "#8E4B32");  // Terracotta dome/roof
  const colIron = hexToLinear(entry.paletteHexes[3] ?? "#3A3632");        // Wrought iron / slate
  const colGreen = hexToLinear(entry.paletteHexes[4] ?? "#2D6A4F");       // Laurel/garden foliage
  const colAmber = hexToLinear(entry.paletteHexes[5] ?? "#FFB74D");       // Warm amber emissive
  const colOchre = hexToLinear("#D8914E");
  const colCanteraDark = hexToLinear("#B79B7A");
  const colPlinthStone = hexToLinear("#CEC0AC");
  const colSidewalk = hexToLinear("#B9B0A4");
  const colAsphalt = hexToLinear("#4A453F");
  const colTactile = hexToLinear("#D9A026");
  const colWood = hexToLinear("#5E3A24");
  const colBronze = hexToLinear("#8C693E");
  const colTrunk = hexToLinear("#5A4634");
  const colGlassWarm = hexToLinear("#7A5230");
  const colInterior = hexToLinear("#CBB69A");
  const colRoofAzotea = hexToLinear("#A96B4F");

  // PBR Materials
  const matCantera = scene.addMaterial({
    name: "Cantera_Cream_Stone",
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matTrim = scene.addMaterial({
    name: "Cantera_Golden_Trim",
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.78,
  });
  const matTerracotta = scene.addMaterial({
    name: "Terracotta_Dome_Tile",
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.72,
  });
  const matIron = scene.addMaterial({
    name: "Wrought_Iron_Dark",
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.36,
  });
  const matBronze = scene.addMaterial({
    name: "Cast_Bronze_Gilt",
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.28,
  });
  const matGlass = scene.addMaterial({
    name: "Warm_Stained_Glass",
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.18,
    emissiveFactor: [0.36, 0.20, 0.06],
  });
  const matAmber = scene.addMaterial({
    name: "Warm_Amber_Accent_Glow",
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.95, 0.56, 0.14],
  });
  const matFoliage = scene.addMaterial({
    name: "Guadalajara_Foliage",
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matPaving = scene.addMaterial({
    name: "Plaza_Banqueta_Stone",
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.90,
  });

  // Key architectural coordinates (envelope 44m X x 34m Y x 52m Z)
  const PLINTH_Y = 0.72; // Raised atrium plinth height above Y=0
  const BANQUETA_Y = 0.16; // Continuous 0.16m raised sidewalk
  const FACADE_Z = 10.5;   // Main +Z facade plane facing Paseo Fray Antonio Alcalde
  const NAVE_W = 14.8;     // Interior + exterior nave width (X: -7.4..+7.4)
  const NAVE_H = 14.6;     // Main nave wall height above Y=0
  const NAVE_Z0 = -18.0;   // Apse junction Z
  const CROSS_Z = -7.0;    // Crossing / cupola center Z
  const TRANS_W = 28.4;    // Total transept width (X: -14.2..+14.2)
  const TRANS_D = 10.2;    // Transept Z depth
  const PORT_W = 3.4;      // True open entrance_main width (>= 2.8m)
  const PORT_H = 4.6;      // True open entrance_main height (>= 3.4m)
  const PORT_DEPTH = 6.2;  // True hollow walkable vestibule depth (>= 4.8m)
  const TOWER_X = 6.9;     // Twin bell tower centers
  const TOWER_Z = 8.4;
  const TOWER_W = 5.4;

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps
  // =========================================================================
  const grpPlaza = scene.createMeshGroup("Plaza_Plinth_And_Steps");
  const plPave = createPrimPool(grpPlaza, matPaving, "plaza_pave");
  const plTrim = createPrimPool(grpPlaza, matTrim, "plaza_trim");
  const plTactile = createPrimPool(grpPlaza, matPaving, "plaza_tactile");
  const plAmber = createPrimPool(grpPlaza, matAmber, "plaza_amber");

  // South Paseo Fray Antonio Alcalde roadway strip (Z: 21.8..26.0, resting cleanly at Y=0.0)
  addBox(plPave, 0, 0.04, 23.9, 44.0, 0.08, 4.2, colAsphalt, { uvScale: 0.25 });

  // Continuous 0.16m raised banqueta sidewalk apron (Z: 17.5..21.8, X: -22..+22)
  addBox(plPave, 0, BANQUETA_Y * 0.5, 19.65, 44.0, BANQUETA_Y, 4.3, colSidewalk, { uvScale: 0.35 });
  // Beveled curb lip along roadway edge
  addBox(plTrim, 0, BANQUETA_Y * 0.5 + 0.01, 21.74, 44.0, BANQUETA_Y, 0.22, colCanteraDark);
  // Subtle paving expansion score lines on banqueta
  for (let x = -20; x <= 20; x += 2.5) {
    addBox(plPave, x, BANQUETA_Y + 0.008, 19.65, 0.04, 0.016, 4.0, shadeColor(colSidewalk, 0.82));
  }

  // Yellow tactile wheelchair corner ramps flanking the entrance axis
  for (const sx of [-1, 1]) {
    addBox(plTactile, sx * 19.6, BANQUETA_Y + 0.012, 21.1, 1.8, 0.024, 1.1, colTactile);
    addBox(plTactile, sx * 3.8, BANQUETA_Y + 0.012, 21.1, 1.6, 0.024, 0.9, colTactile);
  }

  // Main raised atrium courtyard plinth (Z: -25.8..17.6, X: -21.6..+21.6, top at 0.36m)
  const ATRIUM_Y = 0.36;
  addBox(plPave, 0, ATRIUM_Y * 0.5, -4.1, 43.2, ATRIUM_Y, 43.4, colPlinthStone, { uvScale: 0.3 });
  // Atrium perimeter stone curb border
  addBox(plTrim, 0, ATRIUM_Y + 0.02, 17.5, 43.4, 0.14, 0.32, colCanteraDark);
  addBox(plTrim, -21.5, ATRIUM_Y + 0.02, -4.1, 0.32, 0.14, 43.4, colCanteraDark);
  addBox(plTrim, 21.5, ATRIUM_Y + 0.02, -4.1, 0.32, 0.14, 43.4, colCanteraDark);
  addBox(plTrim, 0, ATRIUM_Y + 0.02, -25.7, 43.4, 0.14, 0.32, colCanteraDark);

  // Decorative flagstone grid on front atrium plaza
  for (let gx = -16; gx <= 16; gx += 4.0) {
    addBox(plTrim, gx, ATRIUM_Y + 0.008, 14.2, 0.12, 0.016, 6.2, colCanteraDark);
  }
  for (let gz = 11.4; gz <= 17.0; gz += 2.8) {
    addBox(plTrim, 0, ATRIUM_Y + 0.008, gz, 34.0, 0.016, 0.12, colCanteraDark);
  }

  // Radial stone compass medallion centered on entrance axis in front of stairs
  addRing(plTrim, 0, ATRIUM_Y + 0.01, 15.2, 1.85, 2.35, 0.028, 28, colTerracotta);
  addRing(plTrim, 0, ATRIUM_Y + 0.012, 15.2, 0.55, 1.15, 0.028, 24, colCanteraWarm);
  addCyl(plPave, 0, ATRIUM_Y, 15.2, 0.55, 0.55, 0.028, 20, colCantera);

  // Raised church podium base under nave, transept, apse, and towers (top at PLINTH_Y = 0.72m)
  addBox(plTrim, 0, PLINTH_Y * 0.5, -3.5, 20.6, PLINTH_Y, 28.4, colCanteraDark);
  addBox(plTrim, 0, PLINTH_Y * 0.5, CROSS_Z, TRANS_W + 1.4, PLINTH_Y, TRANS_D + 1.6, colCanteraDark);
  addCyl(plTrim, 0, 0, NAVE_Z0, 6.6, 6.6, PLINTH_Y, 24, colCanteraDark);

  // Monumental front approach steps (3 broad stone risers leading from ATRIUM_Y to PLINTH_Y)
  for (let i = 0; i < 3; i++) {
    const stepY = ATRIUM_Y + ((PLINTH_Y - ATRIUM_Y) * (i + 1)) / 3;
    const stepZ = 12.15 - i * 0.48;
    const stepW = 14.2 - i * 0.7;
    addBox(plTrim, 0, stepY * 0.5, stepZ, stepW, stepY, 0.54, i % 2 === 0 ? colCantera : colCanteraWarm);
  }
  // Low cheek walls flanking the front stairs with amber step-wash strips
  for (const sx of [-1, 1]) {
    addBox(plTrim, sx * 7.45, PLINTH_Y * 0.55, 11.4, 0.72, PLINTH_Y * 1.1, 2.2, colCanteraWarm);
    addBox(plAmber, sx * 7.05, PLINTH_Y + 0.02, 11.4, 0.08, 0.08, 1.8, colAmber);
  }
  // Side transition steps from banqueta into atrium courtyard
  for (let i = 0; i < 2; i++) {
    const sy = BANQUETA_Y + ((ATRIUM_Y - BANQUETA_Y) * (i + 1)) / 2;
    addBox(plTrim, 0, sy * 0.5, 17.75 - i * 0.36, 12.8, sy, 0.42, colCanteraWarm);
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume
  // =========================================================================
  const grpVol = scene.createMeshGroup("Primary_Architectural_Volume");
  const vlCantera = createPrimPool(grpVol, matCantera, "vol_cantera");
  const vlTrim = createPrimPool(grpVol, matTrim, "vol_trim");
  const vlIron = createPrimPool(grpVol, matIron, "vol_iron");
  const vlTerra = createPrimPool(grpVol, matTerracotta, "vol_terra");

  // Main front facade wall at Z = FACADE_Z SPLIT CLEANLY around entrance_main opening
  // Opening is X ∈ [-PORT_W/2, +PORT_W/2] = [-1.7, +1.7], Y ∈ [PLINTH_Y, PLINTH_Y + PORT_H] = [0.72, 5.32]
  const wallT = 1.15;
  const frontWallZ = FACADE_Z - wallT * 0.5;
  const sideBayW = (NAVE_W - PORT_W) * 0.5;
  // Left & Right front wall bays
  for (const sx of [-1, 1]) {
    addBox(vlCantera, sx * (PORT_W * 0.5 + sideBayW * 0.5), PLINTH_Y + (NAVE_H - PLINTH_Y) * 0.5, frontWallZ, sideBayW, NAVE_H - PLINTH_Y, wallT, colCantera);
  }
  // Upper transom/lintel wall strictly ABOVE doorway opening
  const lintelY0 = PLINTH_Y + PORT_H;
  const lintelH = NAVE_H - lintelY0;
  addBox(vlCantera, 0, lintelY0 + lintelH * 0.5, frontWallZ, PORT_W + 0.04, lintelH, wallT, colCantera);

  // Main nave body behind vestibule (Z: NAVE_Z0 .. FACADE_Z - PORT_DEPTH = -18.0 .. +4.3)
  const solidNaveZ1 = FACADE_Z - PORT_DEPTH;
  const solidNaveLen = solidNaveZ1 - NAVE_Z0;
  const solidNaveZc = (solidNaveZ1 + NAVE_Z0) * 0.5;
  addBox(vlCantera, 0, PLINTH_Y + (NAVE_H - PLINTH_Y) * 0.5, solidNaveZc, NAVE_W, NAVE_H - PLINTH_Y, solidNaveLen, colCantera);

  // Side vestibule outer walls (keeping interior hollow!)
  for (const sx of [-1, 1]) {
    const sideW = (NAVE_W - PORT_W) * 0.5 - 0.6;
    const xCenter = sx * (PORT_W * 0.5 + 0.6 + sideW * 0.5);
    addBox(vlCantera, xCenter, PLINTH_Y + (NAVE_H - PLINTH_Y) * 0.5, FACADE_Z - PORT_DEPTH * 0.5, sideW, NAVE_H - PLINTH_Y, PORT_DEPTH, colCantera);
  }
  // Ceiling slab above hollow vestibule
  addBox(vlCantera, 0, lintelY0 + lintelH * 0.5, FACADE_Z - PORT_DEPTH * 0.5, PORT_W + 1.4, lintelH, PORT_DEPTH, colCantera);

  // East & West Transept Arms (centered at Z = CROSS_Z)
  addBox(vlCantera, 0, PLINTH_Y + (NAVE_H - 0.4 - PLINTH_Y) * 0.5, CROSS_Z, TRANS_W, NAVE_H - 0.4 - PLINTH_Y, TRANS_D, colCantera);
  // Transept end base plinth trim
  for (const sx of [-1, 1]) {
    addBox(vlTrim, sx * (TRANS_W * 0.5 + 0.14), PLINTH_Y + 0.65, CROSS_Z, 0.34, 1.3, TRANS_D + 0.36, colCanteraWarm);
  }

  // Semicircular Northern Apse (at Z = NAVE_Z0)
  addCyl(vlCantera, 0, PLINTH_Y, NAVE_Z0, 5.9, 5.8, NAVE_H - 1.2 - PLINTH_Y, 24, colCantera);
  addCyl(vlTrim, 0, PLINTH_Y, NAVE_Z0, 6.18, 6.18, 1.45, 24, colCanteraWarm);

  // Exterior structural flying-style side buttresses along East & West nave walls
  const buttressZs = [2.2, -1.2, -13.0, -16.2];
  for (const sx of [-1, 1]) {
    for (const bz of buttressZs) {
      addBox(vlTrim, sx * (NAVE_W * 0.5 + 0.72), PLINTH_Y + 4.8, bz, 1.45, 9.6, 1.15, colCanteraWarm);
      addBox(vlTrim, sx * (NAVE_W * 0.5 + 0.55), PLINTH_Y + 10.6, bz, 1.10, 2.4, 1.05, colCanteraDark);
      addBox(vlTerra, sx * (NAVE_W * 0.5 + 0.72), PLINTH_Y + 9.65, bz, 1.56, 0.22, 1.26, colTerracotta);
    }
  }

  // Lower side-aisle chapels flanking the nave behind the towers
  for (const sx of [-1, 1]) {
    addBox(vlCantera, sx * 9.2, PLINTH_Y + 4.6, 2.1, 3.8, 9.2, 7.6, colCantera);
    addBox(vlTrim, sx * 11.15, PLINTH_Y + 0.65, 2.1, 0.25, 1.3, 7.8, colCanteraWarm);
    addBox(vlCantera, sx * 8.9, PLINTH_Y + 4.3, -14.8, 3.2, 8.6, 5.8, colCantera);
  }

  // Twin Bell Tower Shafts flanking the central frontispiece
  const TOWER_BASE_TOP = 19.6;
  for (const sx of [-1, 1]) {
    const tx = sx * TOWER_X;
    // Lower massive stone stage
    addBox(vlCantera, tx, PLINTH_Y + (NAVE_H - PLINTH_Y) * 0.5, TOWER_Z, TOWER_W, NAVE_H - PLINTH_Y, TOWER_W, colCantera);
    addBox(vlTrim, tx, PLINTH_Y + 0.75, TOWER_Z, TOWER_W + 0.42, 1.5, TOWER_W + 0.42, colCanteraWarm);
    // Corner rusticated quoins along tower base
    for (let q = 0; q < 9; q++) {
      const qy = PLINTH_Y + 1.8 + q * 1.35;
      const qw = q % 2 === 0 ? 0.58 : 0.36;
      for (const cx of [-1, 1]) {
        for (const cz of [-1, 1]) {
          addBox(vlTrim, tx + cx * (TOWER_W * 0.5 + 0.04), qy, TOWER_Z + cz * (TOWER_W * 0.5 + 0.04), qw, 0.55, qw, colCanteraWarm);
        }
      }
    }
    // Belfry open-arched stage (Y: 14.6 .. 19.6) — 4 corner piers leaving hollow bell chamber
    const belfryH = TOWER_BASE_TOP - NAVE_H;
    const pierW = 1.18;
    for (const cx of [-1, 1]) {
      for (const cz of [-1, 1]) {
        addBox(vlCantera, tx + cx * (TOWER_W * 0.5 - pierW * 0.5 - 0.12), NAVE_H + belfryH * 0.5, TOWER_Z + cz * (TOWER_W * 0.5 - pierW * 0.5 - 0.12), pierW, belfryH, pierW, colCantera);
      }
    }
    // Belfry inner floor slab & ceiling cornice
    addBox(vlTrim, tx, NAVE_H + 0.25, TOWER_Z, TOWER_W + 0.2, 0.5, TOWER_W + 0.2, colCanteraWarm);
    addBox(vlTrim, tx, TOWER_BASE_TOP - 0.35, TOWER_Z, TOWER_W + 0.5, 0.7, TOWER_W + 0.5, colCanteraWarm);
    // Arched belfry openings on all 4 faces
    const openSpan = TOWER_W - pierW * 2 - 0.44;
    addArch(vlTrim, tx, NAVE_H + 0.5, TOWER_Z + TOWER_W * 0.5 - 0.45, openSpan, 2.75, 0.85, 0.34, 12, colCanteraWarm);
    addArch(vlTrim, tx, NAVE_H + 0.5, TOWER_Z - TOWER_W * 0.5 + 0.45, openSpan, 2.75, 0.85, 0.34, 12, colCanteraWarm);
    addArch(vlTrim, tx + TOWER_W * 0.5 - 0.45, NAVE_H + 0.5, TOWER_Z, openSpan, 2.75, 0.85, 0.34, 12, colCanteraWarm, { yaw: -Math.PI * 0.5 });
    addArch(vlTrim, tx - TOWER_W * 0.5 + 0.45, NAVE_H + 0.5, TOWER_Z, openSpan, 2.75, 0.85, 0.34, 12, colCanteraWarm, { yaw: Math.PI * 0.5 });

    // Iron belfry railings between piers
    for (let b = -3; b <= 3; b++) {
      addBox(vlIron, tx + b * 0.32, NAVE_H + 0.95, TOWER_Z + TOWER_W * 0.5 - 0.14, 0.04, 0.85, 0.04, colIron);
      addBox(vlIron, tx + b * 0.32, NAVE_H + 0.95, TOWER_Z - TOWER_W * 0.5 + 0.14, 0.04, 0.85, 0.04, colIron);
    }
    addBox(vlIron, tx, NAVE_H + 1.38, TOWER_Z + TOWER_W * 0.5 - 0.14, openSpan + 0.2, 0.07, 0.08, colIron);
    addBox(vlIron, tx, NAVE_H + 1.38, TOWER_Z - TOWER_W * 0.5 + 0.14, openSpan + 0.2, 0.07, 0.08, colIron);
  }

  // =========================================================================
  // 3. Sculpted_Facade_Or_Colonade
  // =========================================================================
  const grpFac = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
  const fcCantera = createPrimPool(grpFac, matCantera, "fac_cantera");
  const fcTrim = createPrimPool(grpFac, matTrim, "fac_trim");
  const fcIron = createPrimPool(grpFac, matIron, "fac_iron");
  const fcBronze = createPrimPool(grpFac, matBronze, "fac_bronze");
  const fcTerra = createPrimPool(grpFac, matTerracotta, "fac_terra");

  // Baroque Frontispiece (Portada) projecting proudly in front of FACADE_Z
  const portadaZ = FACADE_Z + 0.55;
  // First-tier paired fluted columns flanking the open main doorway
  const tier1Cols = [-3.95, -2.65, 2.65, 3.95];
  for (const cx of tier1Cols) {
    addBox(fcTrim, cx, PLINTH_Y + 0.65, portadaZ, 0.92, 1.30, 0.92, colCanteraWarm);
    addColumn(fcCantera, fcIron, cx, PLINTH_Y + 1.30, portadaZ, 0.34, 5.15, 16, colCantera, colCanteraWarm);
  }
  // Sculpted frieze entablature across first tier (ABOVE doorway lintel, Y ≈ 7.17..8.15)
  addBox(fcTrim, 0, 7.62, portadaZ - 0.12, 9.6, 0.88, 1.25, colCanteraWarm);
  addBox(fcTerra, 0, 7.62, portadaZ + 0.48, 8.8, 0.42, 0.12, colTerracotta);
  // Decorative dentil blocks under first-tier cornice
  for (let dx = -4.2; dx <= 4.2; dx += 0.38) {
    addBox(fcCantera, dx, 7.98, portadaZ + 0.56, 0.16, 0.18, 0.18, colCantera);
  }

  // Second-tier baroque portada flanking the central rose window
  const tier2Cols = [-3.45, -2.25, 2.25, 3.45];
  for (const cx of tier2Cols) {
    addBox(fcTrim, cx, 8.58, portadaZ - 0.08, 0.82, 1.05, 0.82, colCanteraWarm);
    addColumn(fcCantera, fcIron, cx, 9.10, portadaZ - 0.08, 0.28, 4.45, 16, colCantera, colCanteraWarm);
  }
  // Sculpted niches between paired columns
  for (const sx of [-1, 1]) {
    addArch(fcTrim, sx * 3.30, PLINTH_Y + 1.85, portadaZ - 0.32, 0.68, 2.25, 0.42, 0.16, 10, colCanteraWarm);
    addCyl(fcBronze, sx * 3.30, PLINTH_Y + 1.95, portadaZ - 0.28, 0.14, 0.11, 1.55, 10, colBronze);
    addSphere(fcBronze, sx * 3.30, PLINTH_Y + 3.65, portadaZ - 0.28, 0.13, 0.16, 0.13, 8, 6, colBronze);
  }

  // Second-tier crowning gable wall & broken baroque pediment above rose window
  addBox(fcCantera, 0, 15.8, FACADE_Z - 0.15, 8.8, 2.6, 0.95, colCantera);
  addBox(fcTrim, 0, 13.85, portadaZ - 0.10, 8.9, 0.72, 1.15, colCanteraWarm);
  // Broken pediment triangular halves framing a central sunburst emblem
  for (const sx of [-1, 1]) {
    addBaroqueVolute(fcTrim, sx * 1.45, 14.22, portadaZ - 0.08, sx, 2.85, 3.05, 0.95, colCanteraWarm);
    addBaroqueVolute(fcCantera, sx * 4.45, 13.95, FACADE_Z + 0.12, sx, 2.15, 2.25, 0.75, colCantera);
  }
  // Central Marian sunburst / crown medallion at apex of gable
  addDiscZ(fcTrim, 0, 16.55, portadaZ + 0.08, 1.18, 0.45, 18, colCanteraWarm);
  addRingZ(fcBronze, 0, 16.55, portadaZ + 0.34, 0.42, 0.92, 0.12, 16, colBronze);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    const rx = Math.cos(a) * 0.95;
    const ry = 16.55 + Math.sin(a) * 0.95;
    addBox(fcBronze, rx, ry, portadaZ + 0.36, 0.08, 0.32, 0.08, colBronze, { yaw: 0 });
  }
  addIronCross(fcIron, 0, 17.75, FACADE_Z + 0.12, 2.15, 1.15, 0.11, colIron, colBronze);

  // Side transept sculpted pilasters and mini pediments
  for (const sx of [-1, 1]) {
    const tx = sx * (TRANS_W * 0.5 + 0.25);
    for (const pz of [-3.4, -1.6, 1.6, 3.4]) {
      const bz = CROSS_Z + pz;
      addBox(fcTrim, tx, PLINTH_Y + 6.4, bz, 0.48, 12.6, 0.65, colCanteraWarm);
    }
    // Transept crown pediment bar
    addBox(fcTrim, tx + sx * 0.12, 14.35, CROSS_Z, 0.68, 0.85, TRANS_D + 0.6, colCanteraWarm);
    addUrnFinial(fcCantera, tx, 14.78, CROSS_Z - 4.4, 0.82, colCantera, colCanteraWarm);
    addUrnFinial(fcCantera, tx, 14.78, CROSS_Z + 4.4, 0.82, colCantera, colCanteraWarm);
  }

  // East & West side-cloister blind arcade bays along the lower nave flanks
  for (const sx of [-1, 1]) {
    addArcadeRow(fcTrim, sx * (NAVE_W * 0.5 + 0.22), PLINTH_Y, -1.6, 3, 2.75, 4.4, 0.55, 0.28, 10, colCanteraWarm, {
      yaw: sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5,
    });
  }

  // Tower pilaster pairs flanking belfry arches
  for (const sx of [-1, 1]) {
    const tx = sx * TOWER_X;
    for (const cx of [-1, 1]) {
      addColumn(fcCantera, fcIron, tx + cx * 2.25, NAVE_H + 0.5, TOWER_Z + TOWER_W * 0.5 + 0.08, 0.20, 4.1, 12, colCantera, colCanteraWarm);
      addColumn(fcCantera, fcIron, tx + cx * 2.25, NAVE_H + 0.5, TOWER_Z - TOWER_W * 0.5 - 0.08, 0.20, 4.1, 12, colCantera, colCanteraWarm);
    }
  }

  // =========================================================================
  // 4. Recessed_Glazing_And_Frames
  // =========================================================================
  const grpGlz = scene.createMeshGroup("Recessed_Glazing_And_Frames");
  const gzStone = createPrimPool(grpGlz, matCantera, "glz_stone");
  const gzTrim = createPrimPool(grpGlz, matTrim, "glz_trim");
  const gzGlass = createPrimPool(grpGlz, matGlass, "glz_glass");
  const gzAmber = createPrimPool(grpGlz, matAmber, "glz_amber");
  const gzIron = createPrimPool(grpGlz, matIron, "glz_iron");
  const gzBronze = createPrimPool(grpGlz, matBronze, "glz_bronze");

  // Iconic central Baroque Rose Window centered on +Z facade above portal
  const roseY = 11.25;
  const roseZ = FACADE_Z + 0.20;
  const roseR = 1.62;
  addRingZ(gzTrim, 0, roseY, roseZ, roseR - 0.24, roseR + 0.26, 0.52, 28, colCanteraWarm);
  addRingZ(gzStone, 0, roseY, roseZ + 0.14, roseR + 0.20, roseR + 0.36, 0.32, 28, colCantera);
  addDiscZ(gzAmber, 0, roseY, roseZ - 0.06, roseR - 0.20, 0.12, 28, colAmber);
  // Radial stone/iron tracery spokes (12 petals)
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    const x1 = Math.cos(a) * roseR * 0.48;
    const y1 = roseY + Math.sin(a) * roseR * 0.48;
    addBox(gzIron, x1, y1, roseZ + 0.08, 0.07, 0.07, 0.12, colIron);
    const pt0 = [0, roseY, roseZ + 0.06];
    const pt1 = [Math.cos(a) * (roseR - 0.18), roseY + Math.sin(a) * (roseR - 0.18), roseZ + 0.06];
    addTube(gzIron, [pt0, pt1], 0.045, 6, colIron);
  }
  addRingZ(gzIron, 0, roseY, roseZ + 0.08, 0.42, 0.50, 0.12, 16, colIron);
  addRingZ(gzIron, 0, roseY, roseZ + 0.08, 0.98, 1.06, 0.12, 20, colIron);

  // Lower tower arched stained-glass windows on +Z front face
  for (const sx of [-1, 1]) {
    addArchedWindow(gzStone, gzTrim, gzGlass, gzIron, sx * TOWER_X, PLINTH_Y + 4.4, TOWER_Z + TOWER_W * 0.5 + 0.05, 1.55, 2.9, 0.42, "+Z", colCantera, colCanteraWarm, colGlassWarm, colIron);
    addArchedWindow(gzStone, gzTrim, gzGlass, gzIron, sx * TOWER_X, PLINTH_Y + 9.2, TOWER_Z + TOWER_W * 0.5 + 0.05, 1.35, 2.2, 0.38, "+Z", colCantera, colCanteraWarm, colAmber, colIron);
  }

  // East & West nave clerestory arched windows
  const sideWinZs = [0.5, -14.5];
  for (const sx of [-1, 1]) {
    const wx = sx * (NAVE_W * 0.5 + 0.06);
    const facing = sx > 0 ? "+X" : "-X";
    for (const wz of sideWinZs) {
      addArchedWindow(gzStone, gzTrim, gzGlass, gzIron, wx, PLINTH_Y + 8.1, wz, 1.65, 2.95, 0.46, facing, colCantera, colCanteraWarm, colGlassWarm, colIron);
    }
    // Side transept monumental arched window
    addArchedWindow(gzStone, gzTrim, gzAmber, gzIron, sx * (TRANS_W * 0.5 + 0.06), PLINTH_Y + 5.6, CROSS_Z, 2.8, 4.6, 0.52, facing, colCantera, colCanteraWarm, colAmber, colIron);
  }

  // Apse stained-glass lancet windows facing north/northeast/northwest
  for (let i = -2; i <= 2; i++) {
    const a = Math.PI + i * 0.52;
    const r = 5.88;
    const wx = Math.sin(a) * r;
    const wz = NAVE_Z0 + Math.cos(a) * r;
    const yaw = a;
    addBox(gzAmber, wx, PLINTH_Y + 6.8, wz, 0.95, 3.2, 0.14, colAmber, { yaw });
    addBox(gzIron, wx, PLINTH_Y + 6.8, wz, 0.06, 3.25, 0.18, colIron, { yaw });
    addBox(gzIron, wx, PLINTH_Y + 7.2, wz, 0.98, 0.06, 0.18, colIron, { yaw });
  }

  // Suspended bronze bells inside both belfry chambers
  for (const sx of [-1, 1]) {
    const tx = sx * TOWER_X;
    // Main central bell
    const bellProf = [
      [0.72, 0.0],
      [0.64, 0.16],
      [0.44, 0.55],
      [0.36, 0.95],
      [0.28, 1.18],
      [0.08, 1.32],
    ];
    addLathe(gzBronze, tx, NAVE_H + 1.85, TOWER_Z, bellProf, 16, colBronze, { capBottom: true, capTop: true });
    // Iron yoke beam supporting the bell
    addBox(gzIron, tx, NAVE_H + 3.25, TOWER_Z, 2.2, 0.16, 0.22, colIron);
    // Clapper sphere
    addSphere(gzIron, tx, NAVE_H + 1.82, TOWER_Z, 0.11, 0.11, 0.11, 8, 6, colIron);
    // Smaller side bell
    const smProf = bellProf.map(([r, y]) => [r * 0.62, y * 0.62]);
    addLathe(gzBronze, tx + sx * 0.95, NAVE_H + 2.35, TOWER_Z - 0.65, smProf, 12, colBronze);
  }

  // =========================================================================
  // 5. Cornice_And_Parapet_Trim
  // =========================================================================
  const grpCor = scene.createMeshGroup("Cornice_And_Parapet_Trim");
  const crTrim = createPrimPool(grpCor, matTrim, "cor_trim");
  const crCantera = createPrimPool(grpCor, matCantera, "cor_cantera");
  const crTerra = createPrimPool(grpCor, matTerracotta, "cor_terra");
  const crAmber = createPrimPool(grpCor, matAmber, "cor_amber");

  const corniceProf = [
    [0.00, 0.00],
    [0.22, 0.14],
    [0.18, 0.34],
    [0.42, 0.52],
    [0.62, 0.72],
    [0.62, 0.95],
    [0.00, 0.95],
  ];

  // Nave & transept wrap-around stepped mitered cornices
  const cy = NAVE_H - 0.55;
  addCornice(crTrim, 0, cy, (NAVE_Z0 + FACADE_Z) * 0.5, NAVE_W, 0.62, corniceProf, colCanteraWarm, {
    wrapRect: [NAVE_W, FACADE_Z - NAVE_Z0],
  });

  // Mid-height stringcourse on front facade SPLIT cleanly left/right of entrance_main!
  for (const sx of [-1, 1]) {
    addBox(crTrim, sx * (PORT_W * 0.5 + sideBayW * 0.5), PLINTH_Y + 2.8, FACADE_Z + 0.12, sideBayW, 0.30, 0.32, colCanteraWarm);
  }
  // Transept eaves mitered wrap-around cornice
  addCornice(crTrim, 0, cy - 0.35, CROSS_Z, TRANS_W, 0.58, corniceProf, colCanteraWarm, {
    wrapRect: [TRANS_W, TRANS_D],
  });

  // Apse cornice ring
  addRing(crTrim, 0, cy - 1.15, NAVE_Z0, 5.65, 6.42, 0.72, 28, colCanteraWarm);
  addRing(crAmber, 0, cy - 1.25, NAVE_Z0, 5.82, 5.95, 0.12, 28, colAmber);

  // Stepped stone parapets & decorative urn finials (almenas / pinaculos) along nave roofline
  for (const sx of [-1, 1]) {
    addBox(crCantera, sx * (NAVE_W * 0.5 - 0.25), NAVE_H + 0.85, -3.5, 0.45, 0.95, 25.0, colCantera);
    for (let z = -15.5; z <= 3.5; z += 3.8) {
      addUrnFinial(crTrim, sx * (NAVE_W * 0.5 - 0.25), NAVE_H + 1.32, z, 0.72, colCantera, colCanteraWarm);
    }
    // Warm-amber night-ready emissive accent strip tucked under nave cornice
    addBox(crAmber, sx * (NAVE_W * 0.5 + 0.18), cy - 0.08, -4.5, 0.10, 0.12, 22.0, colAmber);
  }
  // Front facade warm-amber cornice wash strips
  addBox(crAmber, 0, 8.10, portadaZ + 0.42, 8.6, 0.10, 0.12, colAmber);
  addBox(crAmber, 0, 14.24, portadaZ + 0.40, 8.0, 0.10, 0.12, colAmber);

  // Tower belfry crowning balustrade & corner urn finials
  for (const sx of [-1, 1]) {
    const tx = sx * TOWER_X;
    addRing(crTrim, tx, TOWER_BASE_TOP + 0.15, TOWER_Z, TOWER_W * 0.46, TOWER_W * 0.54, 0.65, 4, colCanteraWarm);
    addBox(crAmber, tx, TOWER_BASE_TOP - 0.02, TOWER_Z + TOWER_W * 0.5 + 0.22, TOWER_W + 0.1, 0.10, 0.12, colAmber);
    for (const cx of [-1, 1]) {
      for (const cz of [-1, 1]) {
        addUrnFinial(crTrim, tx + cx * (TOWER_W * 0.46), TOWER_BASE_TOP + 0.45, TOWER_Z + cz * (TOWER_W * 0.46), 0.75, colCantera, colCanteraWarm);
      }
    }
    addBox(crTerra, tx, TOWER_BASE_TOP - 0.75, TOWER_Z, TOWER_W + 0.35, 0.22, TOWER_W + 0.35, colTerracotta);
  }

  // =========================================================================
  // 6. Roof_Cupola_Or_Azotea_Detail
  // =========================================================================
  const grpRoof = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
  const rfTerra = createPrimPool(grpRoof, matTerracotta, "roof_terra");
  const rfCantera = createPrimPool(grpRoof, matCantera, "roof_cantera");
  const rfTrim = createPrimPool(grpRoof, matTrim, "roof_trim");
  const rfIron = createPrimPool(grpRoof, matIron, "roof_iron");
  const rfBronze = createPrimPool(grpRoof, matBronze, "roof_bronze");
  const rfAmber = createPrimPool(grpRoof, matAmber, "roof_amber");

  // Barrel-vault terracotta roof over nave & transept
  const roofY = NAVE_H + 0.35;
  addBox(rfTerra, 0, roofY + 0.25, -3.6, NAVE_W - 0.9, 0.55, 25.4, colRoofAzotea);
  addBox(rfTerra, 0, roofY + 0.20, CROSS_Z, TRANS_W - 1.0, 0.52, TRANS_D - 1.0, colRoofAzotea);
  // Vaulted terracotta ridge tiles along nave & transept
  addBarrelVault(rfTerra, 0, roofY + 0.50, -3.6, 5.2, 1.85, 24.4, 16, "z", colTerracotta);
  addBarrelVault(rfTerra, 0, roofY + 0.45, CROSS_Z, 4.4, 1.55, TRANS_W - 2.0, 16, "x", colTerracotta);

  // Apse half-dome terracotta cap
  const apseProf = [
    [5.85, 0.0],
    [5.55, 1.2],
    [4.65, 2.5],
    [3.15, 3.6],
    [1.35, 4.3],
    [0.05, 4.5],
  ];
  addLathe(rfTerra, 0, NAVE_H - 0.55, NAVE_Z0, apseProf, 24, colTerracotta);

  // Signature Central Octagonal Crossing Drum (Tambor) at (0, roofY, CROSS_Z)
  const DRUM_Y0 = roofY + 0.2;
  const DRUM_R = 5.45;
  const DRUM_H = 4.6;
  // Square base pedestal transition
  addBox(rfCantera, 0, DRUM_Y0 + 0.85, CROSS_Z, 11.4, 1.7, 11.4, colCantera);
  addBox(rfTrim, 0, DRUM_Y0 + 1.75, CROSS_Z, 11.8, 0.38, 11.8, colCanteraWarm);
  // Octagonal drum wall
  const drumBase = DRUM_Y0 + 1.9;
  addCyl(rfCantera, 0, drumBase, CROSS_Z, DRUM_R, DRUM_R * 0.98, DRUM_H, 8, colCantera, { rings: 2 });
  // Drum top ring cornice & warm amber uplight ring
  addRing(rfTrim, 0, drumBase + DRUM_H - 0.25, CROSS_Z, DRUM_R - 0.35, DRUM_R + 0.45, 0.65, 16, colCanteraWarm);
  addRing(rfAmber, 0, drumBase + DRUM_H - 0.32, CROSS_Z, DRUM_R - 0.10, DRUM_R + 0.18, 0.14, 16, colAmber);
  // 8 paired pilasters + warm-amber clerestory windows on octagonal drum faces
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8 + Math.PI / 8;
    const fx = Math.cos(a) * (DRUM_R * 0.93);
    const fz = CROSS_Z + Math.sin(a) * (DRUM_R * 0.93);
    const yaw = -a + Math.PI * 0.5;
    addBox(rfAmber, fx, drumBase + DRUM_H * 0.48, fz, 1.35, 2.75, 0.22, colAmber, { yaw });
    addBox(rfIron, fx, drumBase + DRUM_H * 0.48, fz, 0.08, 2.8, 0.26, colIron, { yaw });
    addBox(rfIron, fx, drumBase + DRUM_H * 0.55, fz, 1.38, 0.08, 0.26, colIron, { yaw });

    const ca = (TAU * i) / 8;
    const px = Math.cos(ca) * (DRUM_R * 1.02);
    const pz = CROSS_Z + Math.sin(ca) * (DRUM_R * 1.02);
    addColumn(rfCantera, rfIron, px, drumBase, pz, 0.24, DRUM_H - 0.25, 10, colCanteraWarm, colCantera);
  }

  // Ribbed terracotta orange-segment dome (Cupula de Gajos)
  const DOME_Y0 = drumBase + DRUM_H + 0.1;
  const domeProf = [];
  const domeSteps = 12;
  const domeH = 5.5;
  for (let i = 0; i <= domeSteps; i++) {
    const t = i / domeSteps;
    const ang = t * Math.PI * 0.5;
    const r = Math.max(0.85, Math.cos(ang) * (DRUM_R * 0.97));
    const y = Math.sin(ang) * domeH;
    domeProf.push([r, y]);
  }
  addLathe(rfTerra, 0, DOME_Y0, CROSS_Z, domeProf, 24, colTerracotta);
  // 8 raised cream-cantera stone ribs tracing the dome silhouette
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8;
    const pts = domeProf.map(([r, y]) => [
      Math.cos(a) * (r + 0.12),
      DOME_Y0 + y,
      CROSS_Z + Math.sin(a) * (r + 0.12),
    ]);
    addTube(rfTrim, pts, 0.17, 6, colCantera);
  }

  // Octagonal Lantern (Linternilla) & crowning iron cross (reaches ~33.9m Y!)
  const LANT_Y0 = DOME_Y0 + domeH - 0.1;
  addCyl(rfCantera, 0, LANT_Y0, CROSS_Z, 1.48, 1.42, 2.35, 8, colCantera);
  addRing(rfTrim, 0, LANT_Y0 + 2.25, CROSS_Z, 1.15, 1.65, 0.34, 8, colCanteraWarm);
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8 + Math.PI / 8;
    addBox(rfAmber, Math.cos(a) * 1.38, LANT_Y0 + 1.15, CROSS_Z + Math.sin(a) * 1.38, 0.44, 1.25, 0.16, colAmber, { yaw: -a + Math.PI * 0.5 });
  }
  const lantCapProf = [
    [1.45, 0.0],
    [1.22, 0.55],
    [0.72, 1.15],
    [0.24, 1.65],
    [0.08, 2.05],
  ];
  addLathe(rfTerra, 0, LANT_Y0 + 2.52, CROSS_Z, lantCapProf, 16, colTerracotta);
  addSphere(rfBronze, 0, LANT_Y0 + 4.55, CROSS_Z, 0.24, 0.24, 0.24, 10, 8, colBronze);
  // Top apex cross ~33.9m (target heightY: 34m!)
  addIronCross(rfIron, 0, LANT_Y0 + 4.75, CROSS_Z, 2.65, 1.35, 0.11, colIron, colBronze);

  // Twin Bell Tower Cupolas (Chapiteles) & Crosses
  const towerCapProf = [
    [2.15, 0.0],
    [1.98, 0.8],
    [1.65, 1.8],
    [1.15, 2.9],
    [0.65, 3.8],
    [0.22, 4.55],
    [0.08, 4.95],
  ];
  for (const sx of [-1, 1]) {
    const tx = sx * TOWER_X;
    addCyl(rfCantera, tx, TOWER_BASE_TOP + 0.1, TOWER_Z, 2.35, 2.18, 1.65, 8, colCantera);
    addRing(rfTrim, tx, TOWER_BASE_TOP + 1.65, TOWER_Z, 1.9, 2.48, 0.34, 8, colCanteraWarm);
    addLathe(rfTerra, tx, TOWER_BASE_TOP + 1.95, TOWER_Z, towerCapProf, 16, colTerracotta);
    // 8 cream stone ribs on tower cupola
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      const pts = towerCapProf.map(([r, y]) => [
        tx + Math.cos(a) * (r + 0.08),
        TOWER_BASE_TOP + 1.95 + y,
        TOWER_Z + Math.sin(a) * (r + 0.08),
      ]);
      addTube(rfTrim, pts, 0.09, 6, colCantera);
    }
    addSphere(rfBronze, tx, TOWER_BASE_TOP + 7.05, TOWER_Z, 0.24, 0.24, 0.24, 10, 8, colBronze);
    addIronCross(rfIron, tx, TOWER_BASE_TOP + 7.25, TOWER_Z, 2.35, 1.18, 0.09, colIron, colBronze);
  }

  // Azotea details: roof skylights & small screened mechanical units tucked behind parapets
  for (const sx of [-1, 1]) {
    addBox(rfTrim, sx * 9.2, PLINTH_Y + 9.35, 2.1, 3.6, 0.35, 7.4, colCanteraWarm);
    addBox(rfAmber, sx * 9.2, PLINTH_Y + 9.6, 2.1, 1.5, 0.28, 2.8, colGlassWarm);
    // Screened HVAC enclosure
    addBox(rfIron, sx * 8.9, PLINTH_Y + 8.95, -14.8, 1.4, 0.72, 1.8, colIron);
    // Drainage scuppers (gargolas)
    for (const sz of [1.2, -14.0]) {
      addBox(rfTrim, sx * (NAVE_W * 0.5 + 0.72), NAVE_H + 0.12, sz, 0.95, 0.18, 0.22, colCanteraDark);
    }
  }

  // =========================================================================
  // 7. Plaza_Bollards_Trees_Lamps
  // =========================================================================
  const grpProps = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
  const prIron = createPrimPool(grpProps, matIron, "prop_iron");
  const prTrim = createPrimPool(grpProps, matTrim, "prop_trim");
  const prFoliage = createPrimPool(grpProps, matFoliage, "prop_foliage");
  const prAmber = createPrimPool(grpProps, matAmber, "prop_amber");
  const prWood = createPrimPool(grpProps, matTerracotta, "prop_wood");

  // Ornate wrought-iron atrium fence & stone piers along front perimeter (Z = 17.45)
  // Leaving generous open central gate X ∈ [-5.6, +5.6]
  for (const sx of [-1, 1]) {
    // Low stone plinth wall segments
    addBox(prTrim, sx * 13.6, ATRIUM_Y + 0.42, 17.45, 15.6, 0.84, 0.42, colCanteraWarm);
    // Corner & gate obelisk piers
    for (const px of [5.8, 12.2, 18.6, 21.4]) {
      addBox(prTrim, sx * px, ATRIUM_Y + 1.15, 17.45, 0.76, 2.30, 0.76, colCantera);
      addUrnFinial(prTrim, sx * px, ATRIUM_Y + 2.30, 17.45, 0.58, colCantera, colCanteraWarm);
    }
    // Wrought-iron fence pickets between piers
    for (let x = 6.5; x <= 20.8; x += 0.42) {
      if (Math.abs(x - 12.2) < 0.5 || Math.abs(x - 18.6) < 0.5) continue;
      addBox(prIron, sx * x, ATRIUM_Y + 1.48, 17.45, 0.04, 1.32, 0.04, colIron);
    }
    addBox(prIron, sx * 13.6, ATRIUM_Y + 1.98, 17.45, 15.4, 0.07, 0.07, colIron);
    addBox(prIron, sx * 13.6, ATRIUM_Y + 1.02, 17.45, 15.4, 0.07, 0.07, colIron);
  }

  // Off-asphalt tree pits & lush Guadalajara laurel trees flanking the atrium
  const treeSpots = [
    [-16.8, ATRIUM_Y, 13.6, 1.18, 11],
    [16.8, ATRIUM_Y, 13.6, 1.14, 23],
    [-17.2, ATRIUM_Y, 2.5, 1.08, 37],
    [17.2, ATRIUM_Y, 2.5, 1.12, 43],
    [-17.2, ATRIUM_Y, -17.5, 1.05, 59],
    [17.2, ATRIUM_Y, -17.5, 1.10, 71],
    [-13.5, BANQUETA_Y, 19.6, 0.92, 83],
    [13.5, BANQUETA_Y, 19.6, 0.95, 97],
  ];
  for (const [tx, ty, tz, sc, seed] of treeSpots) {
    // Raised stone tree-pit curb
    addRing(prTrim, tx, ty, tz, 1.15, 1.42, 0.24, 12, colCanteraDark);
    addCyl(prFoliage, tx, ty, tz, 1.15, 1.15, 0.08, 12, colTrunk);
    addTree(prFoliage, tx, ty + 0.08, tz, sc, seed, colTrunk, colGreen);
  }

  // Colonial wrought-iron heritage streetlamps along Paseo Alcalde & atrium plaza
  const lampSpots = [
    [-9.2, BANQUETA_Y, 20.6, 1.0],
    [9.2, BANQUETA_Y, 20.6, 1.0],
    [-19.2, BANQUETA_Y, 20.6, 1.0],
    [19.2, BANQUETA_Y, 20.6, 1.0],
    [-5.2, ATRIUM_Y, 14.2, 1.05],
    [5.2, ATRIUM_Y, 14.2, 1.05],
    [-11.8, ATRIUM_Y, 11.4, 0.96],
    [11.8, ATRIUM_Y, 11.4, 0.96],
  ];
  for (const [lx, ly, lz, sc] of lampSpots) {
    addColonialLamp(prIron, prAmber, lx, ly, lz, colIron, colAmber, sc);
  }

  // Carved stone bollards along the +Z banqueta curb edge
  for (let bx = -18.0; bx <= 18.0; bx += 3.0) {
    if (Math.abs(bx) < 3.6) continue;
    addCyl(prIron, bx, BANQUETA_Y, 21.15, 0.14, 0.11, 0.72, 10, colIron);
    addSphere(prIron, bx, BANQUETA_Y + 0.76, 21.15, 0.12, 0.11, 0.12, 8, 6, colIron);
    addRing(prAmber, bx, BANQUETA_Y + 0.62, 21.15, 0.11, 0.128, 0.05, 10, colAmber);
  }

  // Paseo Fray Antonio Alcalde timber-and-iron benches in the atrium forecourt
  addBench(prIron, prWood, -8.8, ATRIUM_Y, 15.8, Math.PI, colIron, colWood);
  addBench(prIron, prWood, 8.8, ATRIUM_Y, 15.8, Math.PI, colIron, colWood);
  addBench(prIron, prWood, -14.8, ATRIUM_Y, 7.6, Math.PI * 0.5, colIron, colWood);
  addBench(prIron, prWood, 14.8, ATRIUM_Y, 7.6, -Math.PI * 0.5, colIron, colWood);

  // =========================================================================
  // 8. entrance_main (TRUE OPEN walkable portal aligned to +Z)
  // =========================================================================
  const grpEnt = scene.createMeshGroup("entrance_main");
  const enTrim = createPrimPool(grpEnt, matTrim, "ent_trim");
  const enCantera = createPrimPool(grpEnt, matCantera, "ent_cantera");
  const enWood = createPrimPool(grpEnt, matTerracotta, "ent_wood");
  const enIron = createPrimPool(grpEnt, matIron, "ent_iron");
  const enAmber = createPrimPool(grpEnt, matAmber, "ent_amber");
  const enFloor = createPrimPool(grpEnt, matPaving, "ent_floor");

  // Sculpted portal jambs & stepped baroque archivolt around the hollow opening
  for (const sx of [-1, 1]) {
    addBox(enTrim, sx * (PORT_W * 0.5 + 0.28), PLINTH_Y + PORT_H * 0.5, FACADE_Z + 0.18, 0.56, PORT_H, 1.38, colCanteraWarm);
    addBox(enCantera, sx * (PORT_W * 0.5 + 0.12), PLINTH_Y + PORT_H * 0.5, FACADE_Z - 0.10, 0.26, PORT_H, 0.95, colCantera);
  }
  // Ornate arch surround ABOVE doorway (legH starts cleanly above doorway sides)
  addArch(enTrim, 0, PLINTH_Y, FACADE_Z + 0.18, PORT_W + 0.15, PORT_H - 1.2, 1.32, 0.42, 18, colCanteraWarm, {
    includeLegs: false,
  });
  // Carved baroque keystone at crown
  addBox(enCantera, 0, PLINTH_Y + PORT_H + 0.62, FACADE_Z + 0.52, 0.58, 0.95, 0.65, colCantera);

  // Projecting stone entrance marquee / canopy with warm-amber downlight soffit
  addBox(enTrim, 0, PLINTH_Y + PORT_H + 0.18, FACADE_Z + 1.05, PORT_W + 2.2, 0.36, 1.65, colCanteraWarm);
  addBox(enAmber, 0, PLINTH_Y + PORT_H + 0.01, FACADE_Z + 1.15, PORT_W + 0.6, 0.06, 0.75, colAmber);

  // Hollow walkable vestibule interior (depth PORT_DEPTH = 6.2m, Z: 4.3 .. 10.5)
  // Smooth vestibule floor slab at PLINTH_Y
  addBox(enFloor, 0, PLINTH_Y - 0.08, FACADE_Z - PORT_DEPTH * 0.5, PORT_W + 1.2, 0.16, PORT_DEPTH + 0.4, colPlinthStone);
  // Decorative marble runner inlay leading into sanctuary
  addBox(enTrim, 0, PLINTH_Y + 0.008, FACADE_Z - PORT_DEPTH * 0.5, 1.65, 0.016, PORT_DEPTH, colTerracotta);
  // Vestibule side interior walls
  for (const sx of [-1, 1]) {
    addBox(enCantera, sx * (PORT_W * 0.5 + 0.35), PLINTH_Y + PORT_H * 0.5, FACADE_Z - PORT_DEPTH * 0.5, 0.32, PORT_H, PORT_DEPTH, colInterior);
    // Warm-amber interior wall sconces
    addBox(enIron, sx * (PORT_W * 0.5 + 0.14), PLINTH_Y + 2.55, FACADE_Z - 2.2, 0.14, 0.36, 0.16, colIron);
    addSphere(enAmber, sx * (PORT_W * 0.5 + 0.08), PLINTH_Y + 2.75, FACADE_Z - 2.2, 0.11, 0.16, 0.11, 8, 6, colAmber);
  }
  // Back vestibule recessed wall with double dark-wood sanctuary doors
  addBox(enCantera, 0, PLINTH_Y + PORT_H * 0.5, FACADE_Z - PORT_DEPTH + 0.12, PORT_W + 0.8, PORT_H, 0.24, colInterior);
  // Coffered vestibule ceiling ribs
  for (let i = 0; i <= 3; i++) {
    const rz = FACADE_Z - 0.7 - i * 1.65;
    addBox(enTrim, 0, PLINTH_Y + PORT_H - 0.14, rz, PORT_W + 0.7, 0.28, 0.32, colCanteraWarm);
  }
  addBox(enAmber, 0, PLINTH_Y + PORT_H - 0.05, FACADE_Z - PORT_DEPTH * 0.5, 0.85, 0.06, PORT_DEPTH - 1.2, colAmber);

  // Heavy paneled timber entrance doors swung cleanly OPEN inward against vestibule side walls
  for (const sx of [-1, 1]) {
    const doorW = 1.45;
    const doorH = PORT_H - 0.45;
    addBox(enWood, sx * (PORT_W * 0.5 - 0.12), PLINTH_Y + doorH * 0.5, FACADE_Z - 0.95, 0.14, doorH, doorW, colWood);
    // Brass stud rosettes on open doors
    for (let r = 0; r < 4; r++) {
      addSphere(enIron, sx * (PORT_W * 0.5 - 0.20), PLINTH_Y + 0.8 + r * 0.92, FACADE_Z - 0.95, 0.05, 0.05, 0.05, 6, 4, colBronze);
    }
  }

  // Assemble scene hierarchy (strictly one node per requiredPart + entrance_main)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNames = [
    ...entry.requiredParts.filter((p) => p !== rootName),
    ...(entry.requiredParts.includes("entrance_main") ? [] : ["entrance_main"]),
  ];

  const groupMap = {
    Plaza_Plinth_And_Steps: grpPlaza,
    Primary_Architectural_Volume: grpVol,
    Sculpted_Facade_Or_Colonade: grpFac,
    Recessed_Glazing_And_Frames: grpGlz,
    Cornice_And_Parapet_Trim: grpCor,
    Roof_Cupola_Or_Azotea_Detail: grpRoof,
    Plaza_Bollards_Trees_Lamps: grpProps,
    entrance_main: grpEnt,
  };

  const childNodeIndices = childNames.map((name) => {
    const grp = groupMap[name];
    if (!grp) {
      throw new Error(`Missing mesh group for required part: ${name}`);
    }
    return scene.addNode({ name, mesh: grp.index });
  });

  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
      streetName: STREET_NAME,
    },
  });

  const outGlbPath = path.join(__dirname, entry.glbFile);
  const stats = scene.writeGlb(outGlbPath, {
    generator: `gdl-3d-city-workers/${SHARD_ID}`,
    copyright: "MIT License",
    extras: {
      shardId: entry.id,
      title: entry.title,
      wave: entry.wave,
    },
  });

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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: FACADE_Z,
        widthM: PORT_W,
        heightM: PORT_H,
        hollowDepthM: PORT_DEPTH,
      },
    ],
    stats: {
      bytes: stats.bytes,
      kb: Number((stats.bytes / 1024).toFixed(2)),
      vertices: stats.vertices,
      triangles: stats.triangles,
      nodes: stats.nodes,
      meshes: stats.meshes,
      materials: stats.materials,
      bboxMin: stats.bboxMin.map((v) => Number(v.toFixed(4))),
      bboxMax: stats.bboxMax.map((v) => Number(v.toFixed(4))),
    },
  };

  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[${SHARD_ID}] Built ${entry.glbFile}: ${stats.triangles} tris, ${(stats.bytes / 1024).toFixed(1)} KB, ${stats.nodes} nodes, minY=${stats.bboxMin[1].toFixed(4)}, maxY=${stats.bboxMax[1].toFixed(2)}`);
}

build();
