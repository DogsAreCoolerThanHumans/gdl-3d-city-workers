#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L33 - Santuario de Nuestra Senora de Guadalupe
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Founded by Fray Antonio Alcalde, 1777-1781, Guadalajara):
 *   - Grounded 48 x 64 m cantera plaza esplanade & 5-step ceremonial atrium terrace (Y = 0.000 m)
 *   - Late-Baroque 2-story golden cantera central portal with paired fluted & Solomonic columns,
 *     arched cedar doors with bronze bosses, saint niches, and choir window
 *   - Mixtilinear Baroque crest framing the sculpted oval Marian medallion & radiant sunbeams
 *   - Twin symmetrical square bell towers with 2 open arched belfry stages & hanging bronze bells
 *   - Signature yellow-and-ochre glazed Talavera tile pyramidal cupolas & lanterns reaching ~37.8 m
 *   - Octagonal crossing drum with 8 arched clerestory windows, 16-ribbed dome & colonnaded lantern
 *   - Full Latin-cross nave, transept side portals, polygonal apse, buttresses, gargoyles & urns
 *   - Jardin del Santuario wrought-iron benches, laurel trees in planters & 3-globe amber faroles
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD_ID = "L33";
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards || []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function aoShade(y, ny, groundY = 0.0, aoStr = 0.36, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
  const dir = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.05 : 0.96;
  return clamp(gFade * dir * extra, 0.24, 1.06);
}

/**
 * Vertex-sharing vertical lathe around (cx, y0, cz) for high-efficiency urns, bells, domes & columns.
 */
function addSharedLatheY(mb, cx, y0, cz, profileRY, segs, rgba, opts = {}) {
  const nSeg = Math.max(4, segs);
  const phase = opts.phase ?? 0.0;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.32;
  const extra = opts.extraAO ?? 1.0;
  const nPts = profileRY.length;
  if (nPts < 2) return;

  const norms = [];
  for (let s = 0; s < nPts; s++) {
    let nrSum = 0;
    let nySum = 0;
    if (s > 0) {
      const dr = profileRY[s][0] - profileRY[s - 1][0];
      const dy = profileRY[s][1] - profileRY[s - 1][1];
      const l = Math.hypot(dr, dy) || 1;
      nrSum += dy / l;
      nySum += -dr / l;
    }
    if (s < nPts - 1) {
      const dr = profileRY[s + 1][0] - profileRY[s][0];
      const dy = profileRY[s + 1][1] - profileRY[s][1];
      const l = Math.hypot(dr, dy) || 1;
      nrSum += dy / l;
      nySum += -dr / l;
    }
    const nl = Math.hypot(nrSum, nySum) || 1;
    norms.push([nrSum / nl, nySum / nl]);
  }

  const ringStarts = [];
  let accumV = 0;
  for (let s = 0; s < nPts; s++) {
    if (s > 0) {
      accumV += Math.hypot(
        profileRY[s][0] - profileRY[s - 1][0],
        profileRY[s][1] - profileRY[s - 1][1]
      );
    }
    const [r, py] = profileRY[s];
    const [nr, ny] = norms[s];
    const wy = y0 + py;
    const col = shadeColor(rgba, aoShade(wy, ny, groundY, aoStr, extra));
    const start = mb.vertexCount;
    ringStarts.push(start);
    for (let i = 0; i <= nSeg; i++) {
      const a = phase + (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mb.addVertex(
        cx + r * ca,
        wy,
        cz + r * sa,
        nr * ca,
        ny,
        nr * sa,
        i / nSeg,
        accumV * 0.45,
        col
      );
    }
  }

  for (let s = 0; s < nPts - 1; s++) {
    const r0 = profileRY[s][0];
    const r1 = profileRY[s + 1][0];
    const a0 = ringStarts[s];
    const b0 = ringStarts[s + 1];
    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    if (deg0 && deg1) continue;
    for (let i = 0; i < nSeg; i++) {
      if (deg0) mb.addTriangle(a0 + i, b0 + i, b0 + i + 1);
      else if (deg1) mb.addTriangle(a0 + i, b0 + i, a0 + i + 1);
      else mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
    }
  }
}

/**
 * Sculpted Solomonic / spiral-fluted Baroque column anchored at (cx, y0, cz).
 */
function addSolomonicColumn(mb, cx, y0, cz, radius, height, turns, rgba, groundY = 0.96) {
  const rings = 16;
  const segs = 12;
  const ringStarts = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const y = y0 + height * t;
    const env = Math.sin(Math.PI * t);
    const twistA = t * TAU * turns;
    const offX = Math.cos(twistA) * radius * 0.24 * env;
    const offZ = Math.sin(twistA) * radius * 0.24 * env;
    const rad = radius * (1.0 - 0.11 * t);
    const start = mb.vertexCount;
    ringStarts.push(start);
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const flute = 1.0 + 0.08 * Math.sin(a * 5 + twistA * 2);
      const x = cx + offX + rad * flute * ca;
      const z = cz + offZ + rad * flute * sa;
      const shade = aoShade(y, 0.08, groundY, 0.30, 0.86 + 0.18 * (0.5 + 0.5 * Math.sin(a * 5 + twistA * 2)));
      mb.addVertex(x, y, z, ca, 0.08, sa, i / segs, t * 2.5, shadeColor(rgba, shade));
    }
  }
  for (let r = 0; r < rings; r++) {
    const a0 = ringStarts[r];
    const b0 = ringStarts[r + 1];
    for (let i = 0; i < segs; i++) {
      mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
    }
  }
}

/**
 * Adds a full Baroque column assembly (square plinth + Attic torus base + fluted/Solomonic shaft + capital).
 */
function addBaroqueColumn(mb, cx, y0, cz, r, totalH, rgba, opts = {}) {
  const groundY = opts.groundY ?? 0.96;
  const baseH = r * 1.15;
  const capH = r * 1.35;
  const shaftH = Math.max(0.5, totalH - baseH - capH);
  const hiAlt = y0 > 16.0;
  const latheSegs = hiAlt ? 8 : 12;

  mb.addBox(cx, y0 + baseH * 0.22, cz, r * 2.55, baseH * 0.44, r * 2.55, shadeColor(rgba, 0.92), {
    yaw: opts.yaw ?? 0,
    groundY,
    aoStrength: 0.34,
  });
  addSharedLatheY(
    mb,
    cx,
    y0 + baseH * 0.44,
    cz,
    [
      [r * 1.24, 0.0],
      [r * 1.28, baseH * 0.16],
      [r * 1.06, baseH * 0.34],
      [r * 1.16, baseH * 0.46],
      [r * 1.00, baseH * 0.56],
    ],
    latheSegs,
    rgba,
    { groundY, aoStrength: 0.30 }
  );

  const shaftY = y0 + baseH;
  if (opts.solomonic) {
    addSolomonicColumn(mb, cx, shaftY, cz, r * 0.96, shaftH, opts.turns ?? 2.5, rgba, groundY);
  } else if (hiAlt) {
    mb.addCylinder(cx, shaftY, cz, r, r * 0.87, shaftH, 10, rgba, {
      flutes: 0,
      rings: 2,
      entasis: r * 0.04,
      capTop: false,
      capBottom: false,
      groundY,
      aoStrength: 0.32,
      phase: opts.yaw ?? 0,
    });
  } else {
    mb.addCylinder(cx, shaftY, cz, r, r * 0.87, shaftH, 16, rgba, {
      flutes: opts.flutes ?? 10,
      fluteDepth: 0.075,
      rings: 3,
      entasis: r * 0.04,
      capTop: false,
      capBottom: false,
      groundY,
      aoStrength: 0.32,
      phase: opts.yaw ?? 0,
    });
  }

  const capY = shaftY + shaftH;
  addSharedLatheY(
    mb,
    cx,
    capY,
    cz,
    [
      [r * 0.88, 0.0],
      [r * 1.04, capH * 0.18],
      [r * 0.96, capH * 0.34],
      [r * 1.22, capH * 0.68],
      [r * 1.38, capH * 0.86],
    ],
    latheSegs,
    shadeColor(rgba, 1.03),
    { groundY, aoStrength: 0.24 }
  );
  mb.addBox(cx, capY + capH * 0.93, cz, r * 2.75, capH * 0.16, r * 2.75, shadeColor(rgba, 0.97), {
    yaw: opts.yaw ?? 0,
    groundY,
    aoStrength: 0.22,
  });
}

/**
 * Sculpted Baroque baluster urn finial anchored at (cx, y0, cz).
 */
function addUrnFinial(mb, cx, y0, cz, scale, rgba, groundY = 0.96) {
  const s = scale;
  addSharedLatheY(
    mb,
    cx,
    y0,
    cz,
    [
      [0.26 * s, 0.0],
      [0.26 * s, 0.16 * s],
      [0.13 * s, 0.36 * s],
      [0.29 * s, 0.72 * s],
      [0.18 * s, 1.12 * s],
      [0.22 * s, 1.24 * s],
      [0.14 * s, 1.48 * s],
      [0.0, 1.80 * s],
    ],
    6,
    rgba,
    { groundY, aoStrength: 0.26 }
  );
}

/**
 * Cast-bronze church bell with timber yoke inside a belfry arch.
 */
function addChurchBell(mbBronze, mbWood, cx, topY, cz, scale, cols) {
  const s = scale;
  mbWood.addBox(cx, topY - 0.10 * s, cz, 0.95 * s, 0.22 * s, 0.26 * s, cols.cedar, {
    groundY: 18.0,
    aoStrength: 0.25,
  });
  addSharedLatheY(
    mbBronze,
    cx,
    topY - 0.98 * s,
    cz,
    [
      [0.45 * s, 0.0],
      [0.33 * s, 0.24 * s],
      [0.25 * s, 0.58 * s],
      [0.18 * s, 0.84 * s],
      [0.0, 0.90 * s],
    ],
    8,
    cols.bronzePatina,
    { groundY: 18.0, aoStrength: 0.22 }
  );
  mbBronze.addSphere(cx, topY - 0.96 * s, cz, 0.08 * s, 0.10 * s, 0.08 * s, 4, 6, cols.ochreStone, {
    groundY: 18.0,
  });
}

/**
 * Watertight arched masonry wall opening (piers + curved intrados + spandrel + tube archivolt + keystone).
 */
function addArchWallOpening(mb, cx, y0, cz, bayW, archW, springH, totalH, depth, rgba, opts = {}) {
  const yaw = opts.yaw ?? 0;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const rawSegs = opts.segs ?? 12;
  const segs = y0 > 16.0 ? Math.min(rawSegs, 7) : rawSegs;
  const pierW = Math.max(0.12, (bayW - archW) * 0.5);
  const halfB = bayW * 0.5;
  const halfA = archW * 0.5;
  const halfD = depth * 0.5;
  const groundY = opts.groundY ?? 0.96;
  const aoStr = opts.aoStrength ?? 0.34;

  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  for (const side of [-1, 1]) {
    const px = side * (halfA + pierW * 0.5);
    const wp = xf(px, springH * 0.5, 0);
    mb.addBox(wp[0], wp[1], wp[2], pierW, springH, depth, rgba, {
      yaw,
      groundY,
      aoStrength: aoStr,
    });
  }

  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const ix0 = Math.cos(a0) * halfA;
    const iy0 = springH + Math.sin(a0) * halfA;
    const ix1 = Math.cos(a1) * halfA;
    const iy1 = springH + Math.sin(a1) * halfA;
    const xTop0 = halfB - (i / segs) * bayW;
    const xTop1 = halfB - ((i + 1) / segs) * bayW;

    const fi0 = xf(ix0, iy0, halfD);
    const fi1 = xf(ix1, iy1, halfD);
    const ft0 = xf(xTop0, totalH, halfD);
    const ft1 = xf(xTop1, totalH, halfD);
    mb.addFlatQuad(fi0, ft0, ft1, fi1, rgba, { groundY, aoStrength: aoStr * 0.9 });

    const bi0 = xf(ix0, iy0, -halfD);
    const bi1 = xf(ix1, iy1, -halfD);
    const bt0 = xf(xTop0, totalH, -halfD);
    const bt1 = xf(xTop1, totalH, -halfD);
    mb.addFlatQuad(bi1, bt1, bt0, bi0, rgba, { groundY, aoStrength: aoStr * 0.9 });

    // Intrados soffit
    mb.addFlatQuad(bi0, fi0, fi1, bi1, shadeColor(rgba, 0.80), {
      groundY,
      aoStrength: aoStr,
      extraAO: 0.84,
    });
    // Top lintel face
    mb.addFlatQuad(ft0, bt0, bt1, ft1, rgba, { groundY, aoStrength: aoStr * 0.75 });
  }

  // Corner spandrel closure triangles
  for (const side of [-1, 1]) {
    const xIn = side * halfA;
    const xOut = side * halfB;
    const fA = xf(xIn, springH, halfD);
    const fB = xf(xOut, springH, halfD);
    const fC = xf(xOut, totalH, halfD);
    if (side > 0) mb.addFlatQuad(fA, fB, fC, fC, rgba, { groundY, aoStrength: aoStr });
    else mb.addFlatQuad(fB, fA, fC, fC, rgba, { groundY, aoStrength: aoStr });

    const bA = xf(xIn, springH, -halfD);
    const bB = xf(xOut, springH, -halfD);
    const bC = xf(xOut, totalH, -halfD);
    if (side > 0) mb.addFlatQuad(bB, bA, bC, bC, rgba, { groundY, aoStrength: aoStr });
    else mb.addFlatQuad(bA, bB, bC, bC, rgba, { groundY, aoStrength: aoStr });

    // Outer cheek walls above springH
    const p0 = xf(xOut, springH, halfD);
    const p1 = xf(xOut, springH, -halfD);
    const p2 = xf(xOut, totalH, -halfD);
    const p3 = xf(xOut, totalH, halfD);
    if (side > 0) mb.addFlatQuad(p0, p1, p2, p3, rgba, { groundY, aoStrength: aoStr });
    else mb.addFlatQuad(p1, p0, p3, p2, rgba, { groundY, aoStrength: aoStr });
  }

  if (opts.trimColor) {
    const trimR = halfA + 0.08;
    const rad = opts.trimRadius ?? 0.10;
    const sides = opts.bothSidesTrim ? [1, -1] : [1];
    for (const zs of sides) {
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (Math.PI * i) / segs;
        pts.push(xf(Math.cos(a) * trimR, springH + Math.sin(a) * trimR, zs * (halfD + 0.04)));
      }
      mb.addTube(pts, rad, 5, opts.trimColor, { groundY, aoStrength: 0.24 });
    }
    const kp = xf(0, springH + trimR + 0.08, 0);
    mb.addBox(kp[0], kp[1], kp[2], rad * 2.8, rad * 3.6, depth + 0.24, shadeColor(opts.trimColor, 1.06), {
      yaw,
      groundY,
      aoStrength: 0.22,
    });
  }
}

/**
 * Adds a recessed arched clerestory or chapel window with moulded stone surround & amber leaded glass.
 */
function addClerestoryWindow(mbStone, mbGlass, mbIron, cx, y0, cz, winW, winH, yaw, cols, groundY = 0.96) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];
  const r = winW * 0.5;
  const rectH = Math.max(0.4, winH - r);

  // Moulded stone window sill & jamb pilasters
  const sill = xf(0, -0.10, 0.12);
  mbStone.addBox(sill[0], sill[1], sill[2], winW + 0.54, 0.20, 0.34, cols.ochreStone, { yaw, groundY });
  for (const side of [-1, 1]) {
    const jp = xf(side * (r + 0.14), rectH * 0.5, 0.10);
    mbStone.addBox(jp[0], jp[1], jp[2], 0.26, rectH, 0.26, cols.ochreStone, { yaw, groundY });
  }
  // Curved hood molding + keystone
  const hoodPts = [];
  for (let i = 0; i <= 10; i++) {
    const a = (Math.PI * i) / 10;
    hoodPts.push(xf(Math.cos(a) * (r + 0.14), rectH + Math.sin(a) * (r + 0.14), 0.14));
  }
  mbStone.addTube(hoodPts, 0.11, 5, cols.ochreStone, { groundY });
  const kp = xf(0, rectH + r + 0.20, 0.14);
  mbStone.addBox(kp[0], kp[1], kp[2], 0.28, 0.36, 0.28, cols.canteraLight, { yaw, groundY });

  // Warm amber stained-glass pane + arched lunette
  const gp = xf(0, rectH * 0.5, 0.02);
  mbGlass.addBox(gp[0], gp[1], gp[2], winW, rectH, 0.08, cols.amberGlass, { yaw, groundY, aoStrength: 0.10 });
  for (let i = 0; i < 8; i++) {
    const a0 = (Math.PI * i) / 8;
    const a1 = (Math.PI * (i + 1)) / 8;
    const pC = xf(0, rectH, 0.05);
    const p0 = xf(Math.cos(a0) * r, rectH + Math.sin(a0) * r, 0.05);
    const p1 = xf(Math.cos(a1) * r, rectH + Math.sin(a1) * r, 0.05);
    mbGlass.addFlatQuad(pC, p1, p0, p0, cols.amberGlass, { groundY, aoStrength: 0.10 });
  }

  // Wrought-iron mullion crossbars
  for (const mx of [-winW * 0.22, winW * 0.22]) {
    const mp = xf(mx, rectH * 0.55, 0.07);
    mbIron.addBox(mp[0], mp[1], mp[2], 0.04, rectH * 1.1, 0.04, cols.cedar, { yaw, groundY });
  }
  for (let row = 1; row <= 2; row++) {
    const rp = xf(0, (rectH * row) / 3, 0.07);
    mbIron.addBox(rp[0], rp[1], rp[2], winW, 0.04, 0.04, cols.cedar, { yaw, groundY });
  }
}

function buildL33() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L33_Santuario_De_Nuestra_Senora_De_Guadalupe");

  // Authentic Guadalajara Late-Baroque PBR Materials
  const matCantera = scene.addMaterial("Cantera_Dorada_Alcalde", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Portada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matPlazaStone = scene.addMaterial("Adoquin_Cantera_Atrio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matTalaveraYellow = scene.addMaterial("Talavera_Amarilla_Cupulas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.22,
  });
  const matCedarIron = scene.addMaterial("Cedro_Y_Hierro_Forjado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.35,
    roughnessFactor: 0.56,
  });
  const matBronzePatina = scene.addMaterial("Bronce_Campanas_Patina", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matFoliage = scene.addMaterial("Follaje_Jardin_Santuario", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matStainedAmber = scene.addMaterial("Vitral_Ambar_Santuario", {
    baseColorFactor: [1, 0.90, 0.68, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.24,
    emissiveFactor: [0.32, 0.18, 0.05],
  });
  const matLanternGlow = scene.addMaterial("Farol_Atrio_Ambar", {
    baseColorFactor: [1, 0.88, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.94, 0.58, 0.16],
  });

  // Zero-Blue Linear Color Palette matching WORK_QUEUE.json paletteHexes
  const cols = {
    cantera: hexToLinear("#DFC29B"),
    canteraLight: hexToLinear("#EAD4B4"),
    ochreStone: hexToLinear("#C89564"),
    talaveraYellow: hexToLinear("#E8B73F"),
    talaveraGold: hexToLinear("#F2C957"),
    talaveraOchre: hexToLinear("#C67D38"),
    agedStone: hexToLinear("#9E784E"),
    plazaBase: hexToLinear("#CDB28E"),
    plazaBand: hexToLinear("#A8865E"),
    cedar: hexToLinear("#4A3C31"),
    wroughtIron: hexToLinear("#332B25"),
    bronzePatina: hexToLinear("#2D6A4F"),
    foliage: hexToLinear("#2D6A4F"),
    trunk: hexToLinear("#5B4330"),
    amberGlass: hexToLinear("#D8914E"),
    amberGlow: hexToLinear("#FFB74D"),
    terracottaVault: hexToLinear("#B66E41"),
  };

  const atriumY = 0.96;
  const zFacade = 15.4;
  const towerX = 11.4;
  const towerZ = 12.0;

  const childNodes = [];

  // =========================================================================
  // PART 1: Santuario_Plaza_Steps (48 x 64 m grounded strictly at Y = 0.0000 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Santuario_Plaza_Steps");
    const mbPlaza = grp.addPrimitive(matPlazaStone, "plaza_esplanade_and_steps");
    const mbTrim = grp.addPrimitive(matCanteraCarved, "atrium_balustrade_and_piers");
    const mbIron = grp.addPrimitive(matCedarIron, "atrium_wrought_iron_grilles");

    // Full 48.0 x 64.0 m grounded base stone esplanade (cy = 0.08, sy = 0.16 -> minY = 0.0000 m exact!)
    mbPlaza.addBox(0, 0.08, 0, 48.0, 0.16, 64.0, cols.plazaBase, {
      groundY: 0.0,
      aoStrength: 0.24,
    });
    // Decorative darker stone runner carpet bands across the front plaza (Z = +16..+31.8 m)
    mbPlaza.addBox(0, 0.168, 28.2, 11.6, 0.018, 7.2, cols.plazaBand, { groundY: 0.0 });
    for (const bx of [-14.0, -7.0, 7.0, 14.0]) {
      mbPlaza.addBox(bx, 0.166, 26.8, 0.55, 0.016, 9.8, cols.plazaBand, { groundY: 0.0 });
    }
    for (const bz of [23.2, 26.8, 30.4]) {
      mbPlaza.addBox(0, 0.166, bz, 44.0, 0.016, 0.55, cols.plazaBand, { groundY: 0.0 });
    }

    // Elevated church & atrium podium deck (Y = 0.16 -> 0.96 m, X in [-21.6, 21.6], Z in [-30.6, 21.6])
    mbPlaza.addBox(0, 0.56, -4.5, 43.2, 0.80, 52.2, cols.cantera, {
      groundY: 0.0,
      aoStrength: 0.30,
    });
    // Moulded stone water-table trim wrapping the atrium terrace edge
    mbTrim.addCorniceProfile(0, 0.76, -4.5, 1.0, 0.22, null, cols.ochreStone, {
      wrapRect: [43.2, 52.2],
      height: 0.20,
      groundY: 0.0,
    });

    // Broad 5-step ceremonial front staircase (Z = +21.6 -> +24.8 m, 13.6 m wide) + 2 side gate stairs
    const stairGroups = [
      [0.0, 13.6],
      [-15.6, 3.8],
      [15.6, 3.8],
    ];
    for (const [sxCenter, sWidth] of stairGroups) {
      for (let st = 0; st < 5; st++) {
        const stepH = 0.16;
        const yTop = 0.16 + (st + 1) * stepH;
        const zExt = 24.6 - st * 0.62;
        const depth = zExt - 21.5;
        mbPlaza.addBox(
          sxCenter,
          0.16 + ((st + 1) * stepH) * 0.5,
          21.5 + depth * 0.5,
          sWidth + (4 - st) * 0.28,
          (st + 1) * stepH,
          depth,
          st % 2 === 0 ? cols.canteraLight : cols.cantera,
          { groundY: 0.0, aoStrength: 0.28 }
        );
      }
      // Sculpted stair cheek walls with scrolled stone caps
      for (const side of [-1, 1]) {
        const wx = sxCenter + side * (sWidth * 0.5 + 0.45);
        mbTrim.addBox(wx, 0.68, 23.1, 0.66, 1.04, 3.35, cols.ochreStone, { groundY: 0.0 });
        addUrnFinial(mbTrim, wx, 1.20, 24.45, 0.72, cols.canteraLight, 0.16);
      }
    }

    // Lateral transept portal steps on East (+X) and West (-X) sides at Z = -13.2 m
    for (const sx of [-1, 1]) {
      for (let st = 0; st < 4; st++) {
        const reach = 23.6 - st * 0.48;
        const dX = reach - 21.5;
        mbPlaza.addBox(
          sx * (21.5 + dX * 0.5),
          0.16 + ((st + 1) * 0.20) * 0.5,
          -13.2,
          dX,
          (st + 1) * 0.20,
          7.4 - st * 0.35,
          cols.cantera,
          { groundY: 0.0 }
        );
      }
    }

    // Front Atrium Balustrade Wall, Wrought-Iron Grilles & Rusticated Gate Piers (Z = +21.3 m)
    const wallSpans = [
      [-21.2, -17.8],
      [-13.4, -7.2],
      [7.2, 13.4],
      [17.8, 21.2],
    ];
    for (const [xA, xB] of wallSpans) {
      const spanW = xB - xA;
      const midX = (xA + xB) * 0.5;
      // Low stone dwarf wall
      mbTrim.addBox(midX, atriumY + 0.26, 21.3, spanW, 0.52, 0.46, cols.ochreStone, { groundY: atriumY });
      mbTrim.addBox(midX, atriumY + 0.55, 21.3, spanW + 0.08, 0.10, 0.56, cols.canteraLight, {
        groundY: atriumY,
      });
      // Wrought-iron top & bottom rails + vertical spear pickets
      mbIron.addBox(midX, atriumY + 0.68, 21.3, spanW - 0.2, 0.045, 0.05, cols.wroughtIron, {
        groundY: atriumY,
      });
      mbIron.addBox(midX, atriumY + 1.54, 21.3, spanW - 0.2, 0.05, 0.06, cols.wroughtIron, {
        groundY: atriumY,
      });
      const nPickets = Math.max(4, Math.round(spanW / 0.28));
      for (let p = 1; p < nPickets; p++) {
        const px = xA + (spanW * p) / nPickets;
        mbIron.addCylinder(px, atriumY + 0.60, 21.3, 0.022, 0.020, 1.04, 4, cols.wroughtIron, {
          capBottom: false,
          groundY: atriumY,
        });
      }

      // Carved stone piers with Baroque urn finials at both ends of each wall segment
      for (const px of [xA, xB]) {
        mbTrim.addBox(px, atriumY + 0.92, 21.3, 0.84, 1.84, 0.84, cols.cantera, { groundY: atriumY });
        mbTrim.addBox(px, atriumY + 1.92, 21.3, 1.02, 0.18, 1.02, cols.canteraLight, { groundY: atriumY });
        addUrnFinial(mbTrim, px, atriumY + 2.01, 21.3, 0.82, cols.canteraLight, atriumY);
      }
    }

    childNodes.push(scene.addNode({ name: "Santuario_Plaza_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // PART 2: Sculpted_Central_Portal (2-story Late-Baroque Golden Cantera Portada)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Central_Portal");
    const mbPortal = grp.addPrimitive(matCanteraCarved, "central_baroque_portada_cantera");
    const mbDoor = grp.addPrimitive(matCedarIron, "carved_cedar_portal_doors");
    const mbBronze = grp.addPrimitive(matBronzePatina, "door_bosses_and_knockers");
    const mbGlass = grp.addPrimitive(matStainedAmber, "choir_stained_amber_window");

    // Frontispiece backing wall connecting between the twin bell towers (X in [-7.6, +7.6])
    mbPortal.addBox(0, atriumY + 8.1, zFacade - 0.55, 15.2, 16.2, 1.30, cols.cantera, {
      groundY: atriumY,
      aoStrength: 0.32,
    });

    // --- FIRST BODY (Primer Cuerpo: Y = 0.96 -> 9.85 m) ---
    // Deep coffered arched portal opening (bayW = 6.2 m, archW = 4.4 m, springH = 4.6 m, totalH = 8.1 m)
    addArchWallOpening(
      mbPortal,
      0,
      atriumY,
      zFacade + 0.35,
      6.2,
      4.4,
      4.6,
      8.1,
      0.95,
      cols.ochreStone,
      {
        segs: 16,
        groundY: atriumY,
        trimColor: cols.canteraLight,
        trimRadius: 0.14,
      }
    );

    // Recessed carved dark cedar double-doors + arched tympanum fanlight panel
    mbDoor.addBox(0, atriumY + 2.35, zFacade - 0.02, 4.30, 4.70, 0.18, cols.cedar, {
      groundY: atriumY,
      aoStrength: 0.42,
    });
    for (let i = 0; i < 12; i++) {
      const a0 = (Math.PI * i) / 12;
      const a1 = (Math.PI * (i + 1)) / 12;
      const r = 2.20;
      mbDoor.addFlatQuad(
        [0, atriumY + 4.60, zFacade + 0.08],
        [Math.cos(a1) * r, atriumY + 4.60 + Math.sin(a1) * r, zFacade + 0.08],
        [Math.cos(a0) * r, atriumY + 4.60 + Math.sin(a0) * r, zFacade + 0.08],
        [Math.cos(a0) * r, atriumY + 4.60 + Math.sin(a0) * r, zFacade + 0.08],
        shadeColor(cols.cedar, 0.92),
        { groundY: atriumY }
      );
    }
    // Raised cedar door coffers & 36 bronze door bosses (clavos coloniales)
    for (const dx of [-1.05, 1.05]) {
      for (const dy of [1.1, 2.4, 3.7]) {
        mbDoor.addBox(dx, atriumY + dy, zFacade + 0.09, 1.56, 0.96, 0.06, shadeColor(cols.cedar, 1.12), {
          groundY: atriumY,
        });
      }
      // Bronze ring door knocker
      mbBronze.addRing(dx * 0.35, atriumY + 1.85, zFacade + 0.14, 0.09, 0.14, 0.04, 10, cols.talaveraYellow, {
        groundY: atriumY,
      });
    }
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        const bx = -1.75 + c * 0.70;
        const by = atriumY + 0.65 + r * 0.68;
        mbBronze.addSphere(bx, by, zFacade + 0.13, 0.045, 0.045, 0.04, 4, 6, cols.talaveraOchre, {
          groundY: atriumY,
        });
      }
    }

    // Paired Baroque columns flanking the main portal (+ saints in shell-hooded niches between pairs!)
    const colOffsets1 = [-6.15, -3.55, 3.55, 6.15];
    for (let idx = 0; idx < colOffsets1.length; idx++) {
      const cx = colOffsets1[idx];
      const isInner = Math.abs(cx) < 4.5;
      // Projecting carved pedestal dado
      mbPortal.addBox(cx, atriumY + 0.85, zFacade + 0.52, 1.24, 1.70, 1.15, cols.ochreStone, {
        groundY: atriumY,
      });
      mbPortal.addBox(cx, atriumY + 0.85, zFacade + 1.10, 0.78, 0.96, 0.06, cols.canteraLight, {
        groundY: atriumY,
      });
      addBaroqueColumn(mbPortal, cx, atriumY + 1.70, zFacade + 0.62, 0.38, 6.45, cols.canteraLight, {
        flutes: 12,
        solomonic: isInner,
        turns: cx < 0 ? 2.0 : -2.0,
        groundY: atriumY,
      });
    }

    // Side Saint Niches (X = +/- 4.85 m) with corbel consoles, shell canopies & sculpted stone figures
    for (const sx of [-1, 1]) {
      const nx = sx * 4.85;
      mbPortal.addBox(nx, atriumY + 4.35, zFacade + 0.18, 1.36, 3.10, 0.36, cols.agedStone, {
        groundY: atriumY,
      });
      mbPortal.addBox(nx, atriumY + 2.65, zFacade + 0.48, 1.12, 0.34, 0.64, cols.ochreStone, {
        groundY: atriumY,
      });
      // Sculpted draped saint statue inside niche
      addSharedLatheY(
        mbPortal,
        nx,
        atriumY + 2.82,
        zFacade + 0.44,
        [
          [0.32, 0.0],
          [0.28, 0.65],
          [0.34, 1.35],
          [0.26, 1.72],
          [0.14, 1.88],
          [0.16, 2.12],
          [0.0, 2.26],
        ],
        10,
        cols.canteraLight,
        { groundY: atriumY }
      );
      // Scalloped shell canopy hood above niche
      const hPts = [];
      for (let i = 0; i <= 8; i++) {
        const a = (Math.PI * i) / 8;
        hPts.push([nx + Math.cos(a) * 0.72, atriumY + 5.75 + Math.sin(a) * 0.55, zFacade + 0.46]);
      }
      mbPortal.addTube(hPts, 0.11, 5, cols.canteraLight, { groundY: atriumY });
    }

    // Projecting First-Body Baroque Entablature & Dentil Cornice (Y = 8.15 -> 9.25 m above atrium -> Y = 9.11..10.21 m)
    const ent1Y = atriumY + 8.15;
    mbPortal.addBox(0, ent1Y + 0.32, zFacade + 0.48, 14.8, 0.64, 1.24, cols.ochreStone, {
      groundY: atriumY,
    });
    for (let d = -16; d <= 16; d++) {
      mbPortal.addBox(d * 0.42, ent1Y + 0.54, zFacade + 1.12, 0.20, 0.18, 0.16, cols.canteraLight, {
        groundY: atriumY,
      });
    }
    mbPortal.addCorniceProfile(0, ent1Y + 0.62, zFacade + 0.55, 15.1, 0.78, null, cols.canteraLight, {
      height: 0.52,
      zOffset: 0.45,
      groundY: atriumY,
    });

    // --- SECOND BODY (Segundo Cuerpo: Y = 10.25 -> 16.90 m) ---
    const yBody2 = ent1Y + 1.14;
    // Recessed choir window bay + moulded frame + warm stained-amber glass + broken pediment
    addClerestoryWindow(mbPortal, mbGlass, mbDoor, 0, yBody2 + 1.25, zFacade + 0.15, 2.55, 3.65, 0, cols, yBody2);

    // 4 Second-story Baroque columns (paired inner Solomonic + outer fluted Corinthian)
    const colOffsets2 = [-5.15, -2.75, 2.75, 5.15];
    for (const cx of colOffsets2) {
      const inner = Math.abs(cx) < 3.5;
      mbPortal.addBox(cx, yBody2 + 0.52, zFacade + 0.42, 1.04, 1.04, 0.96, cols.ochreStone, {
        groundY: yBody2,
      });
      addBaroqueColumn(mbPortal, cx, yBody2 + 1.04, zFacade + 0.50, 0.31, 4.75, cols.canteraLight, {
        solomonic: !inner,
        turns: cx < 0 ? 2.0 : -2.0,
        flutes: 10,
        groundY: yBody2,
      });
    }

    // Upper side niches with carved stone vases between second-body columns (X = +/- 3.95 m)
    for (const sx of [-1, 1]) {
      const nx = sx * 3.95;
      mbPortal.addBox(nx, yBody2 + 2.95, zFacade + 0.16, 1.06, 2.25, 0.28, cols.agedStone, {
        groundY: yBody2,
      });
      addUrnFinial(mbPortal, nx, yBody2 + 1.95, zFacade + 0.34, 0.92, cols.canteraLight, yBody2);

      // Swept Baroque scroll volute buttresses (aletones) at outer shoulders (X = +/- 6.35 m)
      const vPts = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const vx = sx * (6.95 - t * 1.35 + 0.25 * Math.sin(TAU * t));
        const vy = yBody2 + 0.35 + t * 4.25;
        vPts.push([vx, vy, zFacade + 0.38]);
      }
      mbPortal.addTube(vPts, 0.22, 6, cols.ochreStone, { groundY: yBody2 });
    }

    // Second-Body Crown Entablature & Cornice (Y = 16.05 -> 16.95 m)
    const ent2Y = yBody2 + 5.78;
    mbPortal.addBox(0, ent2Y + 0.26, zFacade + 0.40, 12.6, 0.52, 1.06, cols.ochreStone, {
      groundY: yBody2,
    });
    mbPortal.addCorniceProfile(0, ent2Y + 0.50, zFacade + 0.45, 13.0, 0.68, null, cols.canteraLight, {
      height: 0.46,
      zOffset: 0.40,
      groundY: yBody2,
    });

    childNodes.push(scene.addNode({ name: "Sculpted_Central_Portal", mesh: grp.index }));
  }

  // =========================================================================
  // PART 3: Oval_Medallion_And_Crest (Mixtilinear Baroque Remate & Marian Medallion)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Oval_Medallion_And_Crest");
    const mbCrest = grp.addPrimitive(matCanteraCarved, "mixtilinear_crest_and_oval_frame");
    const mbGold = grp.addPrimitive(matTalaveraYellow, "gilded_marian_sunburst_relief");
    const mbPatina = grp.addPrimitive(matBronzePatina, "guadalupe_mantle_and_cross");

    const baseY = 17.00;

    // Stepped mixtilinear Baroque gable wall (remate mixtilineo, Y = 17.0 -> 21.8 m)
    mbCrest.addBox(0, baseY + 1.55, zFacade - 0.20, 11.4, 3.10, 0.96, cols.cantera, { groundY: baseY });
    mbCrest.addBox(0, baseY + 3.45, zFacade - 0.20, 7.2, 1.70, 0.92, cols.cantera, { groundY: baseY });
    mbCrest.addBox(0, baseY + 4.55, zFacade - 0.20, 3.6, 1.10, 0.88, cols.canteraLight, { groundY: baseY });

    // Curved mixtilinear coping scroll tubes tracing the stepped Baroque crest silhouette
    for (const sx of [-1, 1]) {
      const crestCurve = [
        [sx * 6.0, baseY + 0.15, zFacade + 0.34],
        [sx * 5.6, baseY + 1.85, zFacade + 0.34],
        [sx * 4.5, baseY + 3.05, zFacade + 0.34],
        [sx * 3.6, baseY + 3.30, zFacade + 0.34],
        [sx * 2.8, baseY + 4.25, zFacade + 0.34],
        [sx * 1.8, baseY + 4.95, zFacade + 0.34],
        [0.0, baseY + 5.35, zFacade + 0.34],
      ];
      mbCrest.addTube(crestCurve, 0.20, 6, cols.ochreStone, { groundY: baseY });

      // Flanking Baroque urn pinnacles along the stepped crest shoulders
      addUrnFinial(mbCrest, sx * 5.85, baseY + 0.10, zFacade + 0.35, 0.95, cols.canteraLight, baseY);
      addUrnFinial(mbCrest, sx * 3.55, baseY + 3.15, zFacade + 0.25, 0.88, cols.canteraLight, baseY);
      addUrnFinial(mbCrest, sx * 1.75, baseY + 4.75, zFacade + 0.15, 0.78, cols.canteraLight, baseY);
    }

    // Central Crown Pedestal + Carved Papal/Marian Cross at Y = 22.3 -> 24.1 m
    mbCrest.addBox(0, baseY + 5.50, zFacade + 0.05, 1.15, 0.75, 0.90, cols.ochreStone, { groundY: baseY });
    mbCrest.addSphere(0, baseY + 6.02, zFacade + 0.05, 0.34, 0.34, 0.34, 6, 10, cols.talaveraYellow, {
      groundY: baseY,
    });
    mbPatina.addBox(0, baseY + 6.82, zFacade + 0.05, 0.16, 1.48, 0.16, cols.cedar, { groundY: baseY });
    mbPatina.addBox(0, baseY + 7.10, zFacade + 0.05, 0.92, 0.15, 0.15, cols.cedar, { groundY: baseY });

    // --- SCULPTED OVAL MARIAN MEDALLION (Nuestra Senora de Guadalupe, center Y = 19.35 m) ---
    const medY = baseY + 2.35;
    const medZ = zFacade + 0.36;
    const rx = 1.42;
    const ry = 1.92;

    // Recessed oval stone field + outer moulded elliptical frame + beaded rosette bosses
    mbCrest.addSphere(0, medY, medZ - 0.06, rx * 0.94, ry * 0.94, 0.18, 12, 18, cols.agedStone, {
      groundY: baseY,
    });
    const ovalPts = [];
    const ovalSegs = 28;
    for (let i = 0; i <= ovalSegs; i++) {
      const a = (TAU * i) / ovalSegs;
      ovalPts.push([Math.cos(a) * rx, medY + Math.sin(a) * ry, medZ + 0.08]);
    }
    mbCrest.addTube(ovalPts, 0.18, 7, cols.canteraLight, { groundY: baseY });
    // Inner gilded oval beading + 24 radiant golden sunbeams (resplandor guadalupano)
    for (let k = 0; k < 24; k++) {
      const a = (TAU * k) / 24;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mbCrest.addSphere(
        ca * (rx + 0.15),
        medY + sa * (ry + 0.15),
        medZ + 0.18,
        0.09,
        0.09,
        0.07,
        4,
        6,
        cols.ochreStone,
        { groundY: baseY }
      );
      // Radiant golden sunbeam inside mandorla
      mbGold.addTube(
        [
          [ca * 0.30, medY + sa * 0.45, medZ + 0.10],
          [ca * (rx * 0.84), medY + sa * (ry * 0.84), medZ + 0.08],
        ],
        0.032,
        4,
        cols.talaveraYellow,
        { groundY: baseY }
      );
    }

    // High-relief sculpted Virgin of Guadalupe silhouette (patinated jade mantle, tunic, crescent & cherub base)
    addSharedLatheY(
      mbPatina,
      0,
      medY - 1.05,
      medZ + 0.18,
      [
        [0.44, 0.0],
        [0.52, 0.48],
        [0.48, 1.15],
        [0.36, 1.68],
        [0.22, 1.96],
        [0.18, 2.22],
        [0.0, 2.34],
      ],
      12,
      cols.bronzePatina,
      { groundY: baseY }
    );
    mbCrest.addSphere(0, medY - 0.05, medZ + 0.24, 0.28, 0.82, 0.16, 8, 10, cols.canteraLight, {
      groundY: baseY,
    });
    // Crescent moon & cherub console at base of medallion + carved crown above oval
    const moonPts = [];
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI + (Math.PI * i) / 10;
      moonPts.push([Math.cos(a) * 0.56, medY - 0.96 + Math.sin(a) * 0.22, medZ + 0.24]);
    }
    mbGold.addTube(moonPts, 0.055, 5, cols.talaveraGold, { groundY: baseY });
    mbGold.addCylinder(0, medY + ry + 0.16, medZ + 0.12, 0.34, 0.48, 0.38, 8, cols.talaveraYellow, {
      groundY: baseY,
    });

    childNodes.push(scene.addNode({ name: "Oval_Medallion_And_Crest", mesh: grp.index }));
  }

  // =========================================================================
  // PART 4: Twin_Symmetrical_Bell_Towers (2-stage Square/Octagonal Belfry Towers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Twin_Symmetrical_Bell_Towers");
    const mbTower = grp.addPrimitive(matCantera, "tower_shafts_and_belfries");
    const mbTrim = grp.addPrimitive(matCanteraCarved, "tower_columns_cornices_urns");
    const mbBell = grp.addPrimitive(matBronzePatina, "hanging_cast_bronze_bells");
    const mbWood = grp.addPrimitive(matCedarIron, "bell_yokes_and_balustrades");

    for (const sx of [-1, 1]) {
      const tx = sx * towerX;
      const tz = towerZ;
      const baseW = 7.6;

      // 1. Solid Rusticated Cantera Tower Base Shaft (Y = 0.96 -> 17.50 m)
      mbTower.addBox(tx, atriumY + 8.27, tz, baseW, 16.54, baseW, cols.cantera, {
        groundY: atriumY,
        aoStrength: 0.34,
      });

      // Corner rusticated pilasters on all 4 corners of each tower shaft
      for (const cxOff of [-1, 1]) {
        for (const czOff of [-1, 1]) {
          mbTrim.addBox(
            tx + cxOff * (baseW * 0.5 - 0.42),
            atriumY + 8.27,
            tz + czOff * (baseW * 0.5 - 0.42),
            1.02,
            16.54,
            1.02,
            cols.ochreStone,
            { groundY: atriumY, aoStrength: 0.32 }
          );
        }
      }

      // Slit stair windows & circular Baroque oculus clock/relief rondels on front (+Z) and outer (+/-X) faces
      for (const wy of [5.4, 11.8]) {
        mbWood.addBox(tx, wy, tz + baseW * 0.5 + 0.02, 0.42, 1.35, 0.12, cols.cedar, { groundY: atriumY });
        mbTrim.addBox(tx, wy, tz + baseW * 0.5 + 0.04, 0.78, 1.72, 0.14, cols.ochreStone, {
          groundY: atriumY,
        });
        mbWood.addBox(tx + sx * (baseW * 0.5 + 0.02), wy, tz, 0.12, 1.35, 0.42, cols.cedar, {
          groundY: atriumY,
        });
      }
      // Front carved stone clock/rosette medallion at Y = 14.6 m
      const oculusPts = [];
      for (let i = 0; i <= 16; i++) {
        const a = (TAU * i) / 16;
        oculusPts.push([tx + Math.cos(a) * 0.96, 14.6 + Math.sin(a) * 0.96, tz + baseW * 0.5 + 0.12]);
      }
      mbTrim.addTube(oculusPts, 0.14, 5, cols.canteraLight, { groundY: atriumY });
      mbTrim.addSphere(tx, 14.6, tz + baseW * 0.5 + 0.06, 0.84, 0.84, 0.12, 8, 12, cols.agedStone, {
        groundY: atriumY,
      });

      // Intermediate tower stringcourse cornices matching portal levels (Y = 9.8 m and Y = 17.3 m)
      mbTrim.addCorniceProfile(tx, 9.55, tz, 1.0, 0.36, null, cols.ochreStone, {
        wrapRect: [baseW + 0.2, baseW + 0.2],
        height: 0.42,
        groundY: atriumY,
      });
      mbTrim.addCorniceProfile(tx, 17.15, tz, 1.0, 0.52, null, cols.canteraLight, {
        wrapRect: [baseW + 0.24, baseW + 0.24],
        height: 0.58,
        groundY: 14.0,
      });

      // 2. FIRST BELFRY STAGE (Primer Cuerpo de Campanas: Y = 17.73 -> 24.90 m, 6.8 x 6.8 m)
      const yBelfry1 = 17.73;
      const w1 = 6.70;
      const h1 = 6.55;
      const wallD = 0.88;
      // Belfry floor slab & ceiling deck
      mbTower.addBox(tx, yBelfry1 + 0.22, tz, w1 + 0.4, 0.44, w1 + 0.4, cols.ochreStone, { groundY: yBelfry1 });
      mbTower.addBox(tx, yBelfry1 + h1 + 0.20, tz, w1 + 0.2, 0.40, w1 + 0.2, cols.cantera, { groundY: yBelfry1 });

      // Twin arched bell openings on ALL 4 FACES of each tower (16 arched openings across both lower belfries!)
      const faces4 = [
        [0, 1, 0],
        [0, -1, Math.PI],
        [1, 0, Math.PI * 0.5],
        [-1, 0, -Math.PI * 0.5],
      ];
      for (const [nx, nz, fyaw] of faces4) {
        const fx = tx + nx * (w1 * 0.5 - wallD * 0.5);
        const fz = tz + nz * (w1 * 0.5 - wallD * 0.5);
        const txLat = -nz;
        const tzLat = nx;

        for (const archSide of [-1.22, 1.22]) {
          const ax = fx + txLat * archSide;
          const az = fz + tzLat * archSide;
          addArchWallOpening(
            mbTower,
            ax,
            yBelfry1 + 0.44,
            az,
            2.44,
            1.52,
            3.35,
            h1 - 0.44,
            wallD,
            cols.cantera,
            {
              yaw: fyaw,
              segs: 10,
              groundY: yBelfry1,
              trimColor: cols.canteraLight,
              trimRadius: 0.08,
            }
          );
          // Wrought-iron safety balustrade across lower belfry arch sill
          mbWood.addBox(
            ax + nx * 0.15,
            yBelfry1 + 0.92,
            az + nz * 0.15,
            nx !== 0 ? 0.08 : 1.48,
            0.78,
            nz !== 0 ? 0.08 : 1.48,
            cols.wroughtIron,
            { groundY: yBelfry1 }
          );
          // Hanging cast-bronze church bell inside each outer arch!
          addChurchBell(
            mbBell,
            mbWood,
            ax - nx * 0.20,
            yBelfry1 + 4.35,
            az - nz * 0.20,
            0.95,
            cols
          );
        }

        // 3 Engaged Baroque columns framing the twin arches on each face (12 per tower!)
        for (const colLat of [-2.55, 0.0, 2.55]) {
          const ccx = tx + nx * (w1 * 0.5 + 0.14) + txLat * colLat;
          const ccz = tz + nz * (w1 * 0.5 + 0.14) + tzLat * colLat;
          addBaroqueColumn(mbTrim, ccx, yBelfry1 + 0.44, ccz, 0.24, h1 - 0.50, cols.canteraLight, {
            flutes: 8,
            yaw: fyaw,
            groundY: yBelfry1,
          });
        }
      }

      // First Belfry Projecting Entablature Cornice + 4 Corner Baroque Urn Finials (Y = 24.48 -> 25.10 m)
      mbTrim.addCorniceProfile(tx, yBelfry1 + h1 + 0.18, tz, 1.0, 0.54, null, cols.canteraLight, {
        wrapRect: [w1 + 0.35, w1 + 0.35],
        height: 0.58,
        groundY: yBelfry1,
      });
      for (const cxOff of [-1, 1]) {
        for (const czOff of [-1, 1]) {
          addUrnFinial(
            mbTrim,
            tx + cxOff * (w1 * 0.5 + 0.22),
            yBelfry1 + h1 + 0.76,
            tz + czOff * (w1 * 0.5 + 0.22),
            0.96,
            cols.canteraLight,
            yBelfry1
          );
        }
      }

      // 3. SECOND BELFRY STAGE (Segundo Cuerpo Chamfered/Octagonal: Y = 25.10 -> 30.85 m, 5.1 x 5.1 m)
      const yBelfry2 = 25.10;
      const w2 = 5.00;
      const h2 = 5.15;
      mbTower.addBox(tx, yBelfry2 + 0.22, tz, w2 + 0.3, 0.44, w2 + 0.3, cols.ochreStone, {
        groundY: yBelfry2,
      });

      for (const [nx, nz, fyaw] of faces4) {
        const fx = tx + nx * (w2 * 0.5 - 0.38);
        const fz = tz + nz * (w2 * 0.5 - 0.38);
        const txLat = -nz;
        const tzLat = nx;

        addArchWallOpening(
          mbTower,
          fx,
          yBelfry2 + 0.44,
          fz,
          3.45,
          1.84,
          2.85,
          h2 - 0.44,
          0.76,
          cols.cantera,
          {
            yaw: fyaw,
            segs: 10,
            groundY: yBelfry2,
            trimColor: cols.canteraLight,
            trimRadius: 0.08,
          }
        );

        for (const colLat of [-1.42, 1.42]) {
          addBaroqueColumn(
            mbTrim,
            tx + nx * (w2 * 0.5 + 0.12) + txLat * colLat,
            yBelfry2 + 0.44,
            tz + nz * (w2 * 0.5 + 0.12) + tzLat * colLat,
            0.20,
            h2 - 0.50,
            cols.canteraLight,
            { flutes: 8, yaw: fyaw, groundY: yBelfry2 }
          );
        }
      }
      // Central large high-resonance bronze campana major hanging inside upper chamber
      addChurchBell(mbBell, mbWood, tx, yBelfry2 + 4.05, tz, 1.28, cols);

      // Upper Belfry Crown Cornice + 4 Corner Pinnacles at Y = 30.25 -> 30.85 m
      mbTower.addBox(tx, yBelfry2 + h2 + 0.16, tz, w2 + 0.25, 0.32, w2 + 0.25, cols.cantera, {
        groundY: yBelfry2,
      });
      mbTrim.addCorniceProfile(tx, yBelfry2 + h2 + 0.15, tz, 1.0, 0.46, null, cols.canteraLight, {
        wrapRect: [w2 + 0.25, w2 + 0.25],
        height: 0.50,
        groundY: yBelfry2,
      });
      for (const cxOff of [-1, 1]) {
        for (const czOff of [-1, 1]) {
          addUrnFinial(
            mbTrim,
            tx + cxOff * (w2 * 0.5 + 0.15),
            yBelfry2 + h2 + 0.65,
            tz + czOff * (w2 * 0.5 + 0.15),
            0.82,
            cols.canteraLight,
            yBelfry2
          );
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Twin_Symmetrical_Bell_Towers", mesh: grp.index }));
  }

  // =========================================================================
  // PART 5: Yellow_Tiled_Tower_Cupolas (Signature Yellow-and-Ochre Glazed Cupolas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Yellow_Tiled_Tower_Cupolas");
    const mbTile = grp.addPrimitive(matTalaveraYellow, "yellow_ochre_talavera_cupolas");
    const mbStone = grp.addPrimitive(matCanteraCarved, "cupola_drums_and_lanterns");
    const mbCross = grp.addPrimitive(matCedarIron, "tower_finial_crosses");

    for (const sx of [-1, 1]) {
      const tx = sx * towerX;
      const tz = towerZ;
      const yCupBase = 30.85;

      // Octagonal moulded stone cupola drum plinth (Y = 30.85 -> 31.55 m)
      mbStone.addCylinder(tx, yCupBase, tz, 2.55, 2.50, 0.70, 8, cols.ochreStone, {
        phase: Math.PI / 8,
        groundY: 30.0,
      });

      // Curved 8-sided pyramidal yellow-and-ochre Talavera tile cupola built in alternating glazed bands!
      const bandCount = 7;
      const cupH = 3.65;
      for (let b = 0; b < bandCount; b++) {
        const t0 = b / bandCount;
        const t1 = (b + 1) / bandCount;
        // Graceful convex Baroque cupola curve
        const r0 = 2.52 * Math.cos(t0 * Math.PI * 0.44);
        const r1 = 2.52 * Math.cos(t1 * Math.PI * 0.44);
        const y0 = yCupBase + 0.68 + t0 * cupH;
        const hBand = (t1 - t0) * cupH;
        const bandCol = b % 2 === 0 ? cols.talaveraYellow : cols.talaveraOchre;
        mbTile.addCylinder(tx, y0, tz, r0, r1, hBand + 0.01, 8, bandCol, {
          phase: Math.PI / 8,
          capTop: b === bandCount - 1,
          capBottom: false,
          groundY: 30.5,
          aoStrength: 0.16,
        });
      }

      // 8 Glazed ceramic hip ribs arching up all 8 corners of the octagonal cupola
      for (let k = 0; k < 8; k++) {
        const a = Math.PI / 8 + (TAU * k) / 8;
        const ribPts = [];
        for (let s = 0; s <= 7; s++) {
          const t = s / 7;
          const r = 2.55 * Math.cos(t * Math.PI * 0.44);
          ribPts.push([tx + Math.cos(a) * r, yCupBase + 0.68 + t * cupH, tz + Math.sin(a) * r]);
        }
        mbTile.addTube(ribPts, 0.085, 5, cols.talaveraGold, { groundY: 30.5, aoStrength: 0.12 });
      }

      // Octagonal Lantern (Linternilla: Y = 35.15 -> 36.65 m) + Yellow Cap + Orb + Wrought-Iron Cross (top Y = 37.85 m!)
      const yLantern = yCupBase + 0.68 + cupH; // 35.18 m
      mbStone.addCylinder(tx, yLantern, tz, 0.78, 0.74, 0.24, 8, cols.canteraLight, {
        phase: Math.PI / 8,
        groundY: 34.0,
      });
      for (let k = 0; k < 8; k++) {
        const a = Math.PI / 8 + (TAU * k) / 8;
        mbStone.addCylinder(
          tx + Math.cos(a) * 0.64,
          yLantern + 0.24,
          tz + Math.sin(a) * 0.64,
          0.08,
          0.075,
          0.92,
          6,
          cols.canteraLight,
          { groundY: 34.0 }
        );
      }
      // Small yellow-tiled lantern domelet & golden orb
      addSharedLatheY(
        mbTile,
        tx,
        yLantern + 1.16,
        tz,
        [
          [0.82, 0.0],
          [0.74, 0.16],
          [0.52, 0.44],
          [0.22, 0.68],
          [0.0, 0.76],
        ],
        8,
        cols.talaveraYellow,
        { phase: Math.PI / 8, groundY: 35.0, aoStrength: 0.14 }
      );
      mbTile.addSphere(tx, yLantern + 2.04, tz, 0.22, 0.22, 0.22, 6, 8, cols.talaveraGold, {
        groundY: 35.0,
      });
      // Wrought-iron cross reaching Y = 37.85 m (matches declared heightY = 38.0 m!)
      mbCross.addBox(tx, yLantern + 2.38, tz, 0.08, 0.58, 0.08, cols.wroughtIron, { groundY: 35.0 });
      mbCross.addBox(tx, yLantern + 2.48, tz, 0.44, 0.07, 0.07, cols.wroughtIron, { groundY: 35.0 });
    }

    childNodes.push(scene.addNode({ name: "Yellow_Tiled_Tower_Cupolas", mesh: grp.index }));
  }

  // =========================================================================
  // PART 6: Crossing_Drum_And_Dome (Octagonal Tambor, 16-Ribbed Dome & Lantern)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Crossing_Drum_And_Dome");
    const mbDrum = grp.addPrimitive(matCantera, "octagonal_crossing_drum");
    const mbTrim = grp.addPrimitive(matCanteraCarved, "drum_columns_cornice_lantern");
    const mbDomeTile = grp.addPrimitive(matTalaveraYellow, "crossing_dome_tiles_and_ribs");
    const mbGlass = grp.addPrimitive(matStainedAmber, "drum_clerestory_windows");
    const mbIron = grp.addPrimitive(matCedarIron, "drum_mullions_and_cross");

    const czCross = -13.2;
    const yPod = 16.40;

    // Square crossing pendentive podium (13.6 x 13.6 m, Y = 16.4 -> 18.3 m) + 4 large corner urns
    mbDrum.addBox(0, yPod + 0.95, czCross, 13.6, 1.90, 13.6, cols.cantera, {
      groundY: 14.0,
      aoStrength: 0.28,
    });
    mbTrim.addCorniceProfile(0, yPod + 1.55, czCross, 1.0, 0.42, null, cols.ochreStone, {
      wrapRect: [13.7, 13.7],
      height: 0.42,
      groundY: 15.0,
    });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addUrnFinial(mbTrim, sx * 6.3, yPod + 1.97, czCross + sz * 6.3, 1.25, cols.canteraLight, 16.0);
      }
    }

    // Tall Octagonal Tambor (r = 6.45 m, Y = 18.30 -> 24.30 m)
    const yDrum = 18.30;
    const drumH = 5.75;
    const rDrum = 6.45;
    mbDrum.addCylinder(0, yDrum, czCross, rDrum, rDrum, drumH, 8, cols.cantera, {
      phase: Math.PI / 8,
      rings: 2,
      groundY: 16.5,
      aoStrength: 0.28,
    });

    // 8 Arched Clerestory Windows & 16 Paired Corner Columns on the 8 facets of the octagonal drum!
    const apothem = rDrum * Math.cos(Math.PI / 8); // ~5.96 m
    for (let k = 0; k < 8; k++) {
      const aFace = (TAU * k) / 8;
      const fx = Math.sin(aFace) * (apothem + 0.02);
      const fz = czCross + Math.cos(aFace) * (apothem + 0.02);
      addClerestoryWindow(
        mbTrim,
        mbGlass,
        mbIron,
        fx,
        yDrum + 1.15,
        fz,
        1.85,
        3.10,
        aFace,
        cols,
        yDrum
      );

      // Paired corner columns + scroll buttress bracket at every octagonal vertex
      const aVert = Math.PI / 8 + (TAU * k) / 8;
      for (const angOff of [-0.045, 0.045]) {
        const av = aVert + angOff;
        addBaroqueColumn(
          mbTrim,
          Math.sin(av) * (rDrum + 0.16),
          yDrum + 0.25,
          czCross + Math.cos(av) * (rDrum + 0.16),
          0.24,
          drumH - 0.65,
          cols.canteraLight,
          { flutes: 8, yaw: av, groundY: yDrum }
        );
      }
    }

    // Wrapped Octagonal Drum Entablature Cornice Ring (Y = 23.85 -> 24.55 m)
    addSharedLatheY(
      mbTrim,
      0,
      yDrum + drumH - 0.20,
      czCross,
      [
        [rDrum - 0.05, 0.0],
        [rDrum + 0.35, 0.18],
        [rDrum + 0.35, 0.42],
        [rDrum + 0.72, 0.62],
        [rDrum + 0.72, 0.82],
        [rDrum + 0.10, 0.86],
      ],
      8,
      cols.canteraLight,
      { phase: Math.PI / 8, groundY: 22.0, aoStrength: 0.22 }
    );
    // 8 Urn finials crowning the drum corners
    for (let k = 0; k < 8; k++) {
      const aVert = Math.PI / 8 + (TAU * k) / 8;
      addUrnFinial(
        mbTrim,
        Math.sin(aVert) * (rDrum + 0.42),
        yDrum + drumH + 0.66,
        czCross + Math.cos(aVert) * (rDrum + 0.42),
        0.90,
        cols.canteraLight,
        23.0
      );
    }

    // Hemispherical Crossing Dome (Y = 24.65 -> 31.15 m) with Yellow/Ochre Talavera Tile Bands & 16 Stone/Tile Ribs
    const yDome = yDrum + drumH + 0.60; // 24.65 m
    const rDome = 6.15;
    const hDome = 6.35;
    const domeRings = 10;
    for (let s = 0; s < domeRings; s++) {
      const t0 = s / domeRings;
      const t1 = (s + 1) / domeRings;
      const phi0 = t0 * Math.PI * 0.46;
      const phi1 = t1 * Math.PI * 0.46;
      const rad0 = rDome * Math.cos(phi0);
      const rad1 = rDome * Math.cos(phi1);
      const py0 = hDome * Math.sin(phi0);
      const py1 = hDome * Math.sin(phi1);
      const ringCol = s % 3 === 0 ? cols.talaveraYellow : s % 3 === 1 ? cols.ochreStone : cols.talaveraOchre;
      addSharedLatheY(
        mbDomeTile,
        0,
        yDome,
        czCross,
        [
          [rad0, py0],
          [rad1, py1],
        ],
        24,
        ringCol,
        { groundY: 23.0, aoStrength: 0.18 }
      );
    }

    // 16 Sculpted Meridian Dome Ribs converging cleanly onto the lantern collar
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const ribPts = [];
      for (let s = 0; s <= 8; s++) {
        const phi = (s / 8) * Math.PI * 0.46;
        const rad = (rDome + 0.06) * Math.cos(phi);
        const py = yDome + hDome * Math.sin(phi);
        ribPts.push([Math.cos(a) * rad, py, czCross + Math.sin(a) * rad]);
      }
      mbTrim.addTube(ribPts, k % 2 === 0 ? 0.14 : 0.09, 5, cols.canteraLight, {
        groundY: 24.0,
        aoStrength: 0.18,
      });
    }

    // Crossing Dome Colonnaded Lantern (Linternilla: Y = 30.95 -> 35.40 m)
    const yCrossLan = yDome + hDome * Math.sin(Math.PI * 0.46); // ~30.95 m
    mbTrim.addCylinder(0, yCrossLan - 0.10, czCross, 1.48, 1.40, 0.42, 8, cols.canteraLight, {
      phase: Math.PI / 8,
      groundY: 29.0,
    });
    mbGlass.addCylinder(0, yCrossLan + 0.32, czCross, 0.92, 0.92, 1.75, 8, cols.amberGlass, {
      groundY: 30.0,
      aoStrength: 0.08,
    });
    for (let k = 0; k < 8; k++) {
      const a = Math.PI / 8 + (TAU * k) / 8;
      addBaroqueColumn(
        mbTrim,
        Math.cos(a) * 1.24,
        yCrossLan + 0.32,
        czCross + Math.sin(a) * 1.24,
        0.13,
        1.75,
        cols.canteraLight,
        { flutes: 6, yaw: a, groundY: 30.0 }
      );
    }
    addSharedLatheY(
      mbDomeTile,
      0,
      yCrossLan + 2.07,
      czCross,
      [
        [1.52, 0.0],
        [1.38, 0.24],
        [1.02, 0.68],
        [0.48, 1.08],
        [0.0, 1.24],
      ],
      12,
      cols.talaveraYellow,
      { groundY: 31.0, aoStrength: 0.14 }
    );
    mbDomeTile.addSphere(0, yCrossLan + 3.48, czCross, 0.30, 0.30, 0.30, 6, 10, cols.talaveraGold, {
      groundY: 31.0,
    });
    mbIron.addBox(0, yCrossLan + 4.02, czCross, 0.10, 0.92, 0.10, cols.wroughtIron, { groundY: 31.0 });
    mbIron.addBox(0, yCrossLan + 4.16, czCross, 0.66, 0.09, 0.09, cols.wroughtIron, { groundY: 31.0 });

    childNodes.push(scene.addNode({ name: "Crossing_Drum_And_Dome", mesh: grp.index }));
  }

  // =========================================================================
  // PART 7: Nave_Buttresses_And_Windows (Latin-Cross Nave, Transepts, Apse & Buttresses)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Nave_Buttresses_And_Windows");
    const mbWall = grp.addPrimitive(matCantera, "nave_transept_apse_walls");
    const mbTrim = grp.addPrimitive(matCanteraCarved, "buttresses_cornices_side_portals");
    const mbGlass = grp.addPrimitive(matStainedAmber, "nave_clerestory_windows");
    const mbIron = grp.addPrimitive(matCedarIron, "side_doors_and_window_grilles");

    const naveH = 15.35; // Top of main nave wall at Y = 0.96 + 15.35 = 16.31 m

    // 1. Main Longitudinal Nave Volume (Z = -6.6 -> +14.8 m, widthX = 16.2 m)
    mbWall.addBox(0, atriumY + naveH * 0.5, 4.1, 16.2, naveH, 21.4, cols.cantera, {
      groundY: atriumY,
      aoStrength: 0.34,
    });
    // Barrel-vaulted terracotta/stone nave roof crown running along Z
    const vaultSegs = 10;
    for (let i = 0; i < vaultSegs; i++) {
      const a0 = (Math.PI * i) / vaultSegs;
      const a1 = (Math.PI * (i + 1)) / vaultSegs;
      const x0 = Math.cos(a0) * 7.2;
      const y0 = atriumY + naveH + Math.sin(a0) * 1.95;
      const x1 = Math.cos(a1) * 7.2;
      const y1 = atriumY + naveH + Math.sin(a1) * 1.95;
      mbWall.addFlatQuad(
        [x0, y0, 11.5],
        [x0, y0, -24.5],
        [x1, y1, -24.5],
        [x1, y1, 11.5],
        cols.terracottaVault,
        { groundY: 15.0, aoStrength: 0.20 }
      );
    }

    // 2. Projecting East/West Transept Arms (Z = -19.8 -> -6.6 m, widthX = 38.8 m)
    mbWall.addBox(0, atriumY + naveH * 0.5, -13.2, 38.8, naveH, 13.2, cols.cantera, {
      groundY: atriumY,
      aoStrength: 0.34,
    });
    mbTrim.addCorniceProfile(0, atriumY + naveH - 0.45, -13.2, 1.0, 0.46, null, cols.ochreStone, {
      wrapRect: [38.9, 13.3],
      height: 0.52,
      groundY: 14.0,
    });
    // Transverse barrel vault over transept arms
    for (let i = 0; i < 8; i++) {
      const a0 = (Math.PI * i) / 8;
      const a1 = (Math.PI * (i + 1)) / 8;
      const z0 = -13.2 + Math.cos(a0) * 5.8;
      const y0 = atriumY + naveH + Math.sin(a0) * 1.70;
      const z1 = -13.2 + Math.cos(a1) * 5.8;
      const y1 = atriumY + naveH + Math.sin(a1) * 1.70;
      mbWall.addFlatQuad(
        [-19.0, y0, z0],
        [19.0, y0, z0],
        [19.0, y1, z1],
        [-19.0, y1, z1],
        cols.terracottaVault,
        { groundY: 15.0, aoStrength: 0.20 }
      );
    }

    // 3. Presbytery, Chamfered Polygonal Apse & Lower Sacristy Wings (Z = -30.5 -> -19.8 m)
    mbWall.addBox(0, atriumY + naveH * 0.5, -23.0, 16.0, naveH, 6.4, cols.cantera, {
      groundY: atriumY,
      aoStrength: 0.34,
    });
    mbWall.addCylinder(0, atriumY, -24.6, 6.8, 6.8, naveH, 6, cols.cantera, {
      groundY: atriumY,
      aoStrength: 0.34,
    });
    // Flanking 1-story Sacristy & Chapel wings tucking into the transept-apse corners (X = +/- 12.6 m, Z = -24.4 m)
    for (const sx of [-1, 1]) {
      mbWall.addBox(sx * 12.6, atriumY + 4.3, -24.2, 9.2, 8.6, 8.8, shadeColor(cols.cantera, 0.96), {
        groundY: atriumY,
        aoStrength: 0.36,
      });
      mbTrim.addCorniceProfile(sx * 12.6, atriumY + 8.35, -24.2, 1.0, 0.34, null, cols.ochreStone, {
        wrapRect: [9.3, 8.9],
        height: 0.38,
        groundY: atriumY,
      });
      // Octagonal sacristy skylight domelet
      addSharedLatheY(
        mbWall,
        sx * 12.6,
        atriumY + 8.70,
        -24.2,
        [
          [2.4, 0.0],
          [2.2, 0.45],
          [1.5, 1.15],
          [0.4, 1.55],
          [0.0, 1.68],
        ],
        8,
        cols.terracottaVault,
        { groundY: 8.5 }
      );
    }

    // Continuous Main Nave Roofline Cornice & Pierced Parapet Wall
    mbTrim.addCorniceProfile(0, atriumY + naveH - 0.45, -7.8, 1.0, 0.48, null, cols.ochreStone, {
      wrapRect: [16.3, 38.0],
      height: 0.52,
      groundY: 14.0,
    });
    for (const sx of [-1, 1]) {
      mbWall.addBox(sx * 7.95, atriumY + naveH + 0.52, 1.2, 0.42, 0.92, 15.2, cols.canteraLight, {
        groundY: 15.0,
      });
    }

    // 4. Sculpted East & West Transept Side Portals (X = +/- 19.4 m, Z = -13.2 m)
    for (const sx of [-1, 1]) {
      const pyaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      const px = sx * 19.45;
      addArchWallOpening(
        mbTrim,
        px,
        atriumY,
        -13.2,
        5.2,
        3.2,
        3.8,
        6.6,
        0.75,
        cols.ochreStone,
        {
          yaw: pyaw,
          segs: 12,
          groundY: atriumY,
          trimColor: cols.canteraLight,
          trimRadius: 0.11,
        }
      );
      mbIron.addBox(px - sx * 0.15, atriumY + 1.95, -13.2, 0.18, 3.90, 3.15, cols.cedar, {
        groundY: atriumY,
      });
      for (const dz of [-2.35, 2.35]) {
        addBaroqueColumn(mbTrim, px + sx * 0.36, atriumY + 0.85, -13.2 + dz, 0.30, 5.45, cols.canteraLight, {
          flutes: 10,
          yaw: pyaw,
          groundY: atriumY,
        });
        mbTrim.addBox(px + sx * 0.30, atriumY + 0.42, -13.2 + dz, 0.88, 0.84, 0.88, cols.ochreStone, {
          groundY: atriumY,
        });
      }
      // Side portal cornice, clerestory window & urn finials
      mbTrim.addBox(px + sx * 0.32, atriumY + 6.65, -13.2, 0.85, 0.55, 6.2, cols.ochreStone, {
        groundY: atriumY,
      });
      addClerestoryWindow(mbTrim, mbGlass, mbIron, px + sx * 0.05, atriumY + 8.6, -13.2, 2.1, 3.2, pyaw, cols, atriumY);
    }

    // 5. Rhythmic Exterior Pilaster Buttresses, Gargoyle Cannon Water-Spouts & Roofline Urn Pinnacles!
    const naveButtressZs = [7.4, 2.6, -2.2, -6.5];
    for (const sx of [-1, 1]) {
      const bx = sx * 8.45;
      const wYaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      for (let i = 0; i < naveButtressZs.length; i++) {
        const bz = naveButtressZs[i];
        // Two-tier stepped stone buttress
        mbTrim.addBox(bx, atriumY + 4.6, bz, 1.15, 9.2, 1.18, cols.ochreStone, { groundY: atriumY });
        mbTrim.addBox(bx - sx * 0.16, atriumY + 12.2, bz, 0.84, 6.0, 1.02, cols.cantera, {
          groundY: atriumY,
        });
        // Carved stone cannon gargoyle water-spout (gargola colonial) at cornice level
        mbTrim.addCylinder(
          bx + sx * 0.15,
          atriumY + naveH - 0.35,
          bz,
          0.14,
          0.10,
          1.10,
          6,
          cols.agedStone,
          { groundY: 14.0 }
        );
        mbTrim.addBox(bx + sx * 0.55, atriumY + naveH - 0.25, bz, 1.25, 0.24, 0.26, cols.agedStone, {
          groundY: 14.0,
        });
        // Roofline Baroque urn pinnacle
        addUrnFinial(mbTrim, bx - sx * 0.20, atriumY + naveH + 0.98, bz, 0.92, cols.canteraLight, 15.0);

        // Deep-set arched clerestory nave windows centered in each bay between buttresses
        if (i < naveButtressZs.length - 1) {
          const wz = (naveButtressZs[i] + naveButtressZs[i + 1]) * 0.5;
          addClerestoryWindow(
            mbTrim,
            mbGlass,
            mbIron,
            sx * 8.12,
            atriumY + 8.85,
            wz,
            1.95,
            3.35,
            wYaw,
            cols,
            atriumY
          );
          // Lower nave pilaster relief frame
          mbTrim.addBox(sx * 8.14, atriumY + 3.8, wz, 0.16, 4.2, 2.2, shadeColor(cols.cantera, 0.94), {
            groundY: atriumY,
          });
        }
      }

      // Transept corner buttresses & rear apse windows
      for (const tzB of [-7.0, -19.4]) {
        mbTrim.addBox(sx * 19.3, atriumY + 7.6, tzB, 1.10, 15.2, 1.10, cols.ochreStone, {
          groundY: atriumY,
        });
        addUrnFinial(mbTrim, sx * 19.2, atriumY + naveH + 0.08, tzB, 0.95, cols.canteraLight, 15.0);
      }
    }
    // Rear Apse Clerestory Window (-Z face)
    addClerestoryWindow(mbTrim, mbGlass, mbIron, 0, atriumY + 8.8, -30.5, 2.1, 3.3, Math.PI, cols, atriumY);

    childNodes.push(scene.addNode({ name: "Nave_Buttresses_And_Windows", mesh: grp.index }));
  }

  // =========================================================================
  // PART 8: Atrium_Benches_And_Lamps (Jardin del Santuario Benches, Trees & Faroles)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Atrium_Benches_And_Lamps");
    const mbIron = grp.addPrimitive(matCedarIron, "wrought_iron_benches_and_faroles");
    const mbStone = grp.addPrimitive(matCanteraCarved, "tree_planters_and_lamp_plinths");
    const mbTree = grp.addPrimitive(matFoliage, "jardin_santuario_laurel_trees");
    const mbGlow = grp.addPrimitive(matLanternGlow, "warm_amber_farol_globes");

    // 1. 8 Manicured Laurel de la India Trees in Octagonal Cantera Planters framing the square & side parterres
    const treeSpots = [
      [-18.6, 0.16, 26.8, 8.2, 101],
      [-10.8, 0.16, 27.0, 7.8, 202],
      [10.8, 0.16, 27.0, 8.0, 303],
      [18.6, 0.16, 26.8, 8.2, 404],
      [-18.2, atriumY, 17.6, 7.4, 505],
      [18.2, atriumY, 17.6, 7.4, 606],
      [-14.8, atriumY, 3.2, 7.8, 707],
      [14.8, atriumY, 3.2, 7.8, 808],
    ];
    for (const [tx, ty, tz, th, seed] of treeSpots) {
      mbStone.addRing(tx, ty, tz, 0.95, 1.42, 0.56, 8, cols.ochreStone, { groundY: ty });
      mbStone.addRing(tx, ty + 0.56, tz, 0.90, 1.52, 0.12, 8, cols.canteraLight, { groundY: ty });
      mbTree.addTreeCluster(tx, ty + 0.10, tz, 1, 1.0, th, cols.trunk, cols.foliage, {
        seed,
        trunkSegs: 6,
        canopyLatSegs: 5,
        canopyLonSegs: 7,
        groundY: ty,
      });
    }

    // 2. 10 Classic Guadalajara Wrought-Iron & Cedar Park Benches
    const benches = [
      [-14.8, 0.16, 27.6, 0],
      [-8.8, 0.16, 27.6, 0],
      [8.8, 0.16, 27.6, 0],
      [14.8, 0.16, 27.6, 0],
      [-11.8, atriumY, 19.2, Math.PI],
      [11.8, atriumY, 19.2, Math.PI],
      [-19.6, atriumY, 8.4, Math.PI * 0.5],
      [-19.6, atriumY, -1.8, Math.PI * 0.5],
      [19.6, atriumY, 8.4, -Math.PI * 0.5],
      [19.6, atriumY, -1.8, -Math.PI * 0.5],
    ];
    for (const [bx, by, bz, byaw] of benches) {
      const c = Math.cos(byaw);
      const s = Math.sin(byaw);
      const xf = (lx, ly, lz) => [bx + lx * c + lz * s, by + ly, bz - lx * s + lz * c];

      // 3 cast-iron bench leg frames with scrolled armrests
      for (const lx of [-0.95, 0.0, 0.95]) {
        const legPts = [
          xf(lx, 0.02, 0.26),
          xf(lx, 0.44, 0.22),
          xf(lx, 0.44, -0.24),
          xf(lx, 0.88, -0.32),
        ];
        mbIron.addTube(legPts, 0.032, 4, cols.wroughtIron, { groundY: by });
        const rearLeg = xf(lx, 0.22, -0.24);
        mbIron.addBox(rearLeg[0], rearLeg[1], rearLeg[2], 0.05, 0.44, 0.05, cols.wroughtIron, {
          yaw: byaw,
          groundY: by,
        });
      }
      // 4 seat slats + 3 backrest slats
      for (let sl = 0; sl < 4; sl++) {
        const sp = xf(0, 0.46, -0.18 + sl * 0.13);
        mbIron.addBox(sp[0], sp[1], sp[2], 2.16, 0.038, 0.09, cols.cedar, { yaw: byaw, groundY: by });
      }
      for (let sl = 0; sl < 3; sl++) {
        const bp = xf(0, 0.60 + sl * 0.13, -0.27 - sl * 0.02);
        mbIron.addBox(bp[0], bp[1], bp[2], 2.16, 0.085, 0.038, cols.cedar, { yaw: byaw, groundY: by });
      }
    }

    // 3. 12 Ornate 3-Globe Colonial Wrought-Iron Faroles Tapatios with Warm Amber Lanterns
    const lampSpots = [
      [-6.8, 0.16, 25.4],
      [6.8, 0.16, 25.4],
      [-15.6, 0.16, 29.8],
      [15.6, 0.16, 29.8],
      [-5.6, atriumY, 19.6],
      [5.6, atriumY, 19.6],
      [-16.4, atriumY, 19.6],
      [16.4, atriumY, 19.6],
      [-20.2, atriumY, 4.0],
      [20.2, atriumY, 4.0],
      [-21.2, atriumY, -17.2],
      [21.2, atriumY, -17.2],
    ];
    for (const [lx, ly, lz] of lampSpots) {
      // Carved stone pedestal plinth
      mbStone.addBox(lx, ly + 0.24, lz, 0.64, 0.48, 0.64, cols.ochreStone, { groundY: ly });
      // Turned cast-iron fluted lamp post
      addSharedLatheY(
        mbIron,
        lx,
        ly + 0.48,
        lz,
        [
          [0.20, 0.0],
          [0.15, 0.35],
          [0.12, 1.15],
          [0.16, 1.24],
          [0.08, 1.38],
          [0.06, 3.65],
          [0.12, 3.78],
          [0.05, 3.92],
        ],
        8,
        cols.wroughtIron,
        { groundY: ly }
      );
      // Scrolled wrought-iron cross-arm holding 3 warm amber hexagonal lanterns
      mbIron.addTube(
        [
          [lx - 0.62, ly + 4.10, lz],
          [lx - 0.32, ly + 3.92, lz],
          [lx + 0.32, ly + 3.92, lz],
          [lx + 0.62, ly + 4.10, lz],
        ],
        0.028,
        4,
        cols.wroughtIron,
        { groundY: ly }
      );
      const globes = [
        [lx, ly + 4.42, lz, 0.16],
        [lx - 0.62, ly + 4.18, lz, 0.13],
        [lx + 0.62, ly + 4.18, lz, 0.13],
      ];
      for (const [gx, gy, gz, gr] of globes) {
        mbGlow.addCylinder(gx, gy, gz, gr * 0.78, gr * 1.05, gr * 2.2, 6, cols.amberGlow, {
          groundY: gy,
          aoStrength: 0.04,
        });
        addSharedLatheY(
          mbIron,
          gx,
          gy + gr * 2.2,
          gz,
          [
            [gr * 1.25, 0.0],
            [gr * 0.50, gr * 0.65],
            [0.0, gr * 1.25],
          ],
          6,
          cols.wroughtIron,
          { groundY: gy }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Atrium_Benches_And_Lamps", mesh: grp.index }));
  }

  // Root node tying all 8 child groups together (9 total requiredParts)
  scene.addNode({
    name: "SantuarioGpe_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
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
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_L33.mjs",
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
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL33();
