#!/usr/bin/env node
/**
 * Wave-2 Landmark Builder: L18 - Basilica de Nuestra Senora de Zapopan & Plaza
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Orientation: +X East, +Y Up, +Z South (main facade & atrium face +Z).
 * Footprint: 86 m (X) x ~47.2 m (Y) x 70 m (Z), grounded strictly at Y = 0.000 m.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const OUT_GLB = path.join(__dirname, "L18_basilica_de_zapopan_plaza.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const doc = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const found = (doc.shards ?? []).find((s) => s.id === id);
  if (!found) throw new Error(`Shard ${id} not found in queue`);
  return found;
}

/**
 * Adds a solid extruded stone arch wall panel in local X/Y with depth along Z,
 * centered at (cx, cz), base at y0, rotated by yaw around +Y.
 */
function addArchBay(mb, cx, y0, cz, bayW, archW, springY, totalH, depth, rgba, opts = {}) {
  const yaw = opts.yaw ?? 0;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const segs = opts.segs ?? 12;
  const pierW = (bayW - archW) * 0.5;
  const halfB = bayW * 0.5;
  const halfA = archW * 0.5;
  const halfD = depth * 0.5;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const extra = opts.extraAO ?? 1.0;

  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  // Left and right piers
  for (const side of [-1, 1]) {
    const px = side * (halfA + pierW * 0.5);
    const wp = xf(px, springY * 0.5, 0);
    mb.addBox(wp[0], wp[1], wp[2], pierW, springY, depth, rgba, {
      yaw,
      groundY,
      aoStrength: aoStr,
      extraAO: extra,
    });
  }

  // Spandrel arch ring extruded from front (+halfD) to back (-halfD)
  const archR = halfA;
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const ix0 = Math.cos(a0) * archR;
    const iy0 = springY + Math.sin(a0) * archR;
    const ix1 = Math.cos(a1) * archR;
    const iy1 = springY + Math.sin(a1) * archR;
    const ox0 = ix0 >= 0 ? Math.min(halfB, ix0 * 1.15) : Math.max(-halfB, ix0 * 1.15);
    const ox1 = ix1 >= 0 ? Math.min(halfB, ix1 * 1.15) : Math.max(-halfB, ix1 * 1.15);
    const xTop0 = i === 0 ? halfB : i === segs ? -halfB : halfB - ((i / segs) * bayW);
    const xTop1 = i + 1 === segs ? -halfB : halfB - (((i + 1) / segs) * bayW);

    const fi0 = xf(ix0, iy0, halfD);
    const fi1 = xf(ix1, iy1, halfD);
    const ft0 = xf(xTop0, totalH, halfD);
    const ft1 = xf(xTop1, totalH, halfD);
    mb.addFlatQuad(fi0, ft0, ft1, fi1, rgba, { groundY, aoStrength: aoStr * 0.9, extraAO: extra });

    const bi0 = xf(ix0, iy0, -halfD);
    const bi1 = xf(ix1, iy1, -halfD);
    const bt0 = xf(xTop0, totalH, -halfD);
    const bt1 = xf(xTop1, totalH, -halfD);
    mb.addFlatQuad(bi1, bt1, bt0, bi0, rgba, { groundY, aoStrength: aoStr * 0.9, extraAO: extra });

    // Intrados (soffit underside)
    mb.addFlatQuad(bi0, fi0, fi1, bi1, shadeColor(rgba, 0.80), {
      groundY,
      aoStrength: aoStr,
      extraAO: extra * 0.82,
    });
    // Top face closure
    mb.addFlatQuad(ft0, bt0, bt1, ft1, rgba, { groundY, aoStrength: aoStr * 0.7, extraAO: extra });

    // Unused variable guard
    void ox0;
    void ox1;
  }

  // Watertight corner spandrel triangles filling gap between arch springing and vertical cheeks
  for (const side of [-1, 1]) {
    const xInner = side * archR;
    const xOuter = side * halfB;
    const fA = xf(xInner, springY, halfD);
    const fB = xf(xOuter, springY, halfD);
    const fC = xf(xOuter, totalH, halfD);
    const v0 = mb.addVertex(...fA, s, 0, c, 0, 0, rgba);
    const v1 = mb.addVertex(...fB, s, 0, c, 1, 0, rgba);
    const v2 = mb.addVertex(...fC, s, 0, c, 1, 1, rgba);
    if (side > 0) mb.addTriangle(v0, v1, v2);
    else mb.addTriangle(v1, v0, v2);

    const bA = xf(xInner, springY, -halfD);
    const bB = xf(xOuter, springY, -halfD);
    const bC = xf(xOuter, totalH, -halfD);
    // Outward normal on local -Z face is (-sin(yaw), 0, -cos(yaw))
    const u0 = mb.addVertex(...bA, -s, 0, -c, 0, 0, rgba);
    const u1 = mb.addVertex(...bB, -s, 0, -c, 1, 0, rgba);
    const u2 = mb.addVertex(...bC, -s, 0, -c, 1, 1, rgba);
    if (side > 0) mb.addTriangle(u1, u0, u2);
    else mb.addTriangle(u0, u1, u2);
  }

  // Side vertical cheeks above springY
  for (const side of [-1, 1]) {
    const xOut = side * halfB;
    const p0 = xf(xOut, springY, halfD);
    const p1 = xf(xOut, springY, -halfD);
    const p2 = xf(xOut, totalH, -halfD);
    const p3 = xf(xOut, totalH, halfD);
    if (side > 0) {
      mb.addFlatQuad(p0, p1, p2, p3, rgba, { groundY, aoStrength: aoStr, extraAO: extra });
    } else {
      mb.addFlatQuad(p1, p0, p3, p2, rgba, { groundY, aoStrength: aoStr, extraAO: extra });
    }
  }

  // Smooth curved tube archivolt trim & carved central keystone on front/back
  if (opts.trimColor) {
    const trimR = archR + 0.08;
    const trimRad = (opts.trimWidth ?? 0.24) * 0.45;
    for (const zSign of [1, -1]) {
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (Math.PI * i) / segs;
        pts.push(xf(Math.cos(a) * trimR, springY + Math.sin(a) * trimR, zSign * (halfD + 0.04)));
      }
      mb.addTube(pts, trimRad, 5, opts.trimColor, { groundY, aoStrength: 0.26 });
    }
    const kp = xf(0, springY + trimR + 0.08, 0);
    mb.addBox(kp[0], kp[1], kp[2], trimRad * 3.0, trimRad * 3.8, depth + 0.28, shadeColor(opts.trimColor, 1.07), {
      yaw,
      groundY,
      aoStrength: 0.24,
    });
  }
}

/**
 * Adds a sculpted Baroque baluster urn finial anchored at (cx, y0, cz).
 */
function addUrnFinial(mb, cx, y0, cz, scale, rgba, groundY = 0) {
  const s = scale;
  mb.addLathe(
    cx, y0, cz,
    [
      [0.24 * s, 0.00],
      [0.24 * s, 0.14 * s],
      [0.14 * s, 0.24 * s],
      [0.12 * s, 0.42 * s],
      [0.26 * s, 0.62 * s],
      [0.28 * s, 0.84 * s],
      [0.18 * s, 1.08 * s],
      [0.22 * s, 1.18 * s],
      [0.14 * s, 1.32 * s],
      [0.18 * s, 1.50 * s],
      [0.08 * s, 1.66 * s],
      [0.01 * s, 1.78 * s],
    ],
    6,
    rgba,
    { groundY, aoStrength: 0.28 }
  );
}

/**
 * Adds a sculpted Solomonic-style spiral fluted column anchored at (cx, y0, cz).
 */
function addTwistedColumn(mb, cx, y0, cz, radius, height, turns, rgba, groundY = 0) {
  const rings = 18;
  const segs = 10;
  const ringStarts = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const y = y0 + height * t;
    const env = Math.sin(Math.PI * t);
    const twistA = t * TAU * turns;
    const offX = Math.cos(twistA) * radius * 0.28 * env;
    const offZ = Math.sin(twistA) * radius * 0.28 * env;
    const rad = radius * (1.0 - 0.12 * t);
    const start = mb.vertexCount;
    ringStarts.push(start);
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ridge = 1.0 + 0.09 * Math.sin(a * 4 + twistA * 2);
      const x = cx + offX + rad * ridge * ca;
      const z = cz + offZ + rad * ridge * sa;
      const f = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(a * 4 + twistA * 2));
      mb.addVertex(x, y, z, ca, 0.06, sa, i / segs, t * 2.5, shadeColor(rgba, f));
    }
  }
  for (let r = 0; r < rings; r++) {
    const a0 = ringStarts[r];
    const b0 = ringStarts[r + 1];
    for (let i = 0; i < segs; i++) {
      mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
    }
  }
  void groundY;
}

/**
 * Adds a recessed arched saint niche with shell hood & stylized sculpted figure.
 */
function addSaintNiche(mbStone, mbSculpt, cx, y0, cz, width, height, depth, stoneCol, figCol, groundY = 0) {
  const halfW = width * 0.5;
  const springY = height - halfW;
  // Recessed dark backing panel
  mbStone.addBox(cx, y0 + height * 0.45, cz - depth * 0.35, width * 0.92, height * 0.9, depth * 0.25, shadeColor(stoneCol, 0.58), {
    groundY,
    aoStrength: 0.45,
  });
  // Flanking jamb moldings
  for (const side of [-1, 1]) {
    mbStone.addBox(cx + side * (halfW + 0.12), y0 + springY * 0.5, cz, 0.24, springY, depth, stoneCol, {
      groundY,
      aoStrength: 0.34,
    });
  }
  // Scalloped corbel sill shelf
  mbStone.addBox(cx, y0 - 0.10, cz + 0.12, width + 0.48, 0.20, depth + 0.26, shadeColor(stoneCol, 1.05), {
    groundY,
    aoStrength: 0.30,
  });
  mbStone.addBox(cx, y0 - 0.26, cz + 0.04, width * 0.72, 0.14, depth + 0.08, shadeColor(stoneCol, 0.90), {
    groundY,
    aoStrength: 0.36,
  });
  // Semicircular shell arch hood
  const segs = 8;
  for (let i = 0; i < segs; i++) {
    const a = (Math.PI * (i + 0.5)) / segs;
    mbStone.addBox(
      cx + Math.cos(a) * (halfW + 0.08),
      y0 + springY + Math.sin(a) * (halfW + 0.08),
      cz + 0.06,
      ((Math.PI * halfW) / segs) * 1.18,
      0.24,
      depth + 0.18,
      shadeColor(stoneCol, 0.96),
      { groundY, aoStrength: 0.30 }
    );
  }
  // Sculpted draped figure inside niche
  const fh = height * 0.66;
  mbSculpt.addLathe(
    cx, y0, cz - 0.02,
    [
      [width * 0.28, 0.0],
      [width * 0.26, fh * 0.12],
      [width * 0.22, fh * 0.45],
      [width * 0.28, fh * 0.74],
      [width * 0.14, fh * 0.86],
      [width * 0.09, fh * 0.92],
    ],
    10,
    figCol,
    { groundY, aoStrength: 0.26 }
  );
  mbSculpt.addSphere(cx, y0 + fh * 1.02, cz - 0.02, width * 0.13, width * 0.16, width * 0.14, 7, 8, shadeColor(figCol, 1.06), {
    groundY,
    aoStrength: 0.22,
  });
  // Halo disk behind head
  mbSculpt.addCylinder(cx, y0 + fh * 1.04, cz - depth * 0.18, width * 0.22, width * 0.22, 0.05, 8, shadeColor(figCol, 1.12), {
    groundY,
    aoStrength: 0.18,
  });
}

/**
 * Adds a hanging bronze bell suspended from a dark timber yoke inside a belfry arch.
 */
function addHangingBell(mbBronze, mbWood, cx, archTopY, cz, bellScale, bronzeCol, woodCol) {
  const s = bellScale;
  mbWood.addBox(cx, archTopY - 0.18 * s, cz, 0.96 * s, 0.20 * s, 0.24 * s, woodCol, { aoStrength: 0.35 });
  mbWood.addBox(cx, archTopY - 0.34 * s, cz, 0.42 * s, 0.22 * s, 0.26 * s, shadeColor(woodCol, 0.85), { aoStrength: 0.35 });
  mbBronze.addLathe(
    cx, archTopY - 1.38 * s, cz,
    [
      [0.44 * s, 0.00],
      [0.46 * s, 0.06 * s],
      [0.34 * s, 0.22 * s],
      [0.26 * s, 0.56 * s],
      [0.23 * s, 0.84 * s],
      [0.14 * s, 1.02 * s],
      [0.06 * s, 1.12 * s],
    ],
    10,
    bronzeCol,
    { groundY: archTopY - 2.0, aoStrength: 0.26 }
  );
  // Clapper sphere
  mbBronze.addSphere(cx, archTopY - 1.44 * s, cz, 0.07 * s, 0.08 * s, 0.07 * s, 4, 6, shadeColor(bronzeCol, 0.78));
}

/**
 * Adds a colonial wrought-iron & amber glass lantern (farol).
 */
function addFarol(mbIron, mbGlow, cx, y0, cz, scale, ironCol, amberCol) {
  const s = scale;
  mbIron.addLathe(
    cx, y0, cz,
    [
      [0.24 * s, 0.00],
      [0.24 * s, 0.16 * s],
      [0.17 * s, 0.34 * s],
      [0.12 * s, 0.96 * s],
      [0.17 * s, 1.06 * s],
      [0.08 * s, 1.24 * s],
      [0.055 * s, 3.65 * s],
      [0.13 * s, 3.74 * s],
      [0.05 * s, 3.88 * s],
    ],
    8,
    ironCol,
    { groundY: y0, aoStrength: 0.32 }
  );
  mbIron.addLathe(cx, y0 + 3.92 * s, cz, [[0.06 * s, 0], [0.22 * s, 0.09 * s], [0.16 * s, 0.14 * s]], 6, ironCol);
  mbIron.addLathe(cx, y0 + 4.44 * s, cz, [[0.27 * s, 0], [0.12 * s, 0.14 * s], [0.015 * s, 0.34 * s]], 6, ironCol);
  mbGlow.addCylinder(cx, y0 + 4.02 * s, cz, 0.12 * s, 0.19 * s, 0.42 * s, 6, amberCol, { aoStrength: 0.05 });
}

/**
 * Adds a pitched barrel-tile roof panel sloping along Z or X.
 */
function addPitchedRoof(mb, cx, yEave, cz, lenX, lenZ, ridgeH, ridgeAlongX, tileCol, groundY = 0) {
  const hx = lenX * 0.5;
  const hz = lenZ * 0.5;
  if (ridgeAlongX) {
    // Ridge along X at z = cz
    mb.addFlatQuad([cx - hx, yEave, cz + hz], [cx + hx, yEave, cz + hz], [cx + hx, yEave + ridgeH, cz], [cx - hx, yEave + ridgeH, cz], tileCol, { groundY, aoStrength: 0.28 });
    mb.addFlatQuad([cx + hx, yEave, cz - hz], [cx - hx, yEave, cz - hz], [cx - hx, yEave + ridgeH, cz], [cx + hx, yEave + ridgeH, cz], shadeColor(tileCol, 0.94), { groundY, aoStrength: 0.28 });
    // Gable end triangles
    const i0 = mb.addVertex(cx - hx, yEave, cz - hz, -1, 0, 0, 0, 0, shadeColor(tileCol, 0.85));
    const i1 = mb.addVertex(cx - hx, yEave, cz + hz, -1, 0, 0, lenZ * 0.4, 0, shadeColor(tileCol, 0.85));
    const i2 = mb.addVertex(cx - hx, yEave + ridgeH, cz, -1, 0, 0, lenZ * 0.2, ridgeH * 0.4, shadeColor(tileCol, 0.85));
    mb.addTriangle(i0, i1, i2);
    const j0 = mb.addVertex(cx + hx, yEave, cz + hz, 1, 0, 0, 0, 0, shadeColor(tileCol, 0.85));
    const j1 = mb.addVertex(cx + hx, yEave, cz - hz, 1, 0, 0, lenZ * 0.4, 0, shadeColor(tileCol, 0.85));
    const j2 = mb.addVertex(cx + hx, yEave + ridgeH, cz, 1, 0, 0, lenZ * 0.2, ridgeH * 0.4, shadeColor(tileCol, 0.85));
    mb.addTriangle(j0, j1, j2);
    // Ridge cap roll
    mb.addBox(cx, yEave + ridgeH + 0.08, cz, lenX + 0.16, 0.22, 0.34, shadeColor(tileCol, 0.80), { groundY, aoStrength: 0.22 });
  } else {
    // Ridge along Z at x = cx
    mb.addFlatQuad([cx - hx, yEave, cz - hz], [cx - hx, yEave, cz + hz], [cx, yEave + ridgeH, cz + hz], [cx, yEave + ridgeH, cz - hz], tileCol, { groundY, aoStrength: 0.28 });
    mb.addFlatQuad([cx + hx, yEave, cz + hz], [cx + hx, yEave, cz - hz], [cx, yEave + ridgeH, cz - hz], [cx, yEave + ridgeH, cz + hz], shadeColor(tileCol, 0.94), { groundY, aoStrength: 0.28 });
    const i0 = mb.addVertex(cx - hx, yEave, cz + hz, 0, 0, 1, 0, 0, shadeColor(tileCol, 0.85));
    const i1 = mb.addVertex(cx + hx, yEave, cz + hz, 0, 0, 1, lenX * 0.4, 0, shadeColor(tileCol, 0.85));
    const i2 = mb.addVertex(cx, yEave + ridgeH, cz + hz, 0, 0, 1, lenX * 0.2, ridgeH * 0.4, shadeColor(tileCol, 0.85));
    mb.addTriangle(i0, i1, i2);
    const j0 = mb.addVertex(cx + hx, yEave, cz - hz, 0, 0, -1, 0, 0, shadeColor(tileCol, 0.85));
    const j1 = mb.addVertex(cx - hx, yEave, cz - hz, 0, 0, -1, lenX * 0.4, 0, shadeColor(tileCol, 0.85));
    const j2 = mb.addVertex(cx, yEave + ridgeH, cz - hz, 0, 0, -1, lenX * 0.2, ridgeH * 0.4, shadeColor(tileCol, 0.85));
    mb.addTriangle(j0, j1, j2);
    mb.addBox(cx, yEave + ridgeH + 0.08, cz, 0.34, 0.22, lenZ + 0.16, shadeColor(tileCol, 0.80), { groundY, aoStrength: 0.22 });
  }
}

/**
 * Adds a Baroque wrought-iron cross finial anchored at (cx, y0, cz).
 */
function addCrossFinial(mb, cx, y0, cz, height, col) {
  const stemR = Math.max(0.035, height * 0.022);
  mb.addCylinder(cx, y0, cz, stemR * 1.35, stemR * 0.9, height, 6, col, { aoStrength: 0.18 });
  const armY = y0 + height * 0.70;
  const armSpan = height * 0.56;
  mb.addBox(cx, armY, cz, armSpan, stemR * 2.1, stemR * 1.9, col, { aoStrength: 0.18 });
  // Trefoil tip bulbs
  for (const sx of [-1, 1]) {
    mb.addSphere(cx + sx * armSpan * 0.5, armY, cz, stemR * 1.9, stemR * 1.9, stemR * 1.9, 5, 6, col);
  }
  mb.addSphere(cx, y0 + height, cz, stemR * 1.9, stemR * 1.9, stemR * 1.9, 5, 6, col);
}

/**
 * Adds a Talavera-striped ribbed dome shell centered at (cx, y0, cz).
 */
function addTalaveraDome(mbTile, mbRib, cx, y0, cz, profile, segs, ribCount, colGold, colDark, colIvory, ribCol) {
  for (let s = 0; s < profile.length - 1; s++) {
    const [r0, py0] = profile[s];
    const [r1, py1] = profile[s + 1];
    const dr = r1 - r0;
    const dy = py1 - py0;
    const len = Math.hypot(dr, dy) || 1;
    const nr = dy / len;
    const ny = -dr / len;
    // Alternating glazed Zapopan talavera tile rings (gold, ivory, dark bronze-jade)
    const bandMod = s % 4;
    const col = bandMod === 0 ? colGold : bandMod === 1 ? colIvory : bandMod === 2 ? colGold : colDark;

    for (let i = 0; i < segs; i++) {
      const a0 = (TAU * i) / segs;
      const a1 = (TAU * (i + 1)) / segs;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      // Slight diamond tile modulation across azimuth
      const checker = (i + s) % 2 === 0 ? 1.03 : 0.94;
      const tileCol = shadeColor(bandMod === 3 ? colDark : col, checker);

      const v0 = mbTile.addVertex(cx + r0 * c0, y0 + py0, cz + r0 * s0, nr * c0, ny, nr * s0, i / segs * 4, s * 0.4, tileCol);
      const v1 = mbTile.addVertex(cx + r1 * c0, y0 + py1, cz + r1 * s0, nr * c0, ny, nr * s0, i / segs * 4, (s + 1) * 0.4, tileCol);
      const v2 = mbTile.addVertex(cx + r1 * c1, y0 + py1, cz + r1 * s1, nr * c1, ny, nr * s1, (i + 1) / segs * 4, (s + 1) * 0.4, tileCol);
      const v3 = mbTile.addVertex(cx + r0 * c1, y0 + py0, cz + r0 * s1, nr * c1, ny, nr * s1, (i + 1) / segs * 4, s * 0.4, tileCol);
      mbTile.addQuad(v0, v1, v2, v3);
    }
  }

  // Prominent curved stone ribs
  for (let k = 0; k < ribCount; k++) {
    const a = (TAU * k) / ribCount + Math.PI / ribCount;
    const pts = profile.map(([r, py]) => [
      cx + (r + 0.08) * Math.cos(a),
      y0 + py,
      cz + (r + 0.08) * Math.sin(a),
    ]);
    mbRib.addTube(pts, Math.max(0.08, profile[0][0] * 0.042), 5, ribCol, { groundY: y0, aoStrength: 0.22 });
  }
}

function buildBasilicaZapopan() {
  const entry = loadQueueEntry("L18");
  const scene = new GltfSceneBuilder("L18_Basilica_de_Zapopan_Plaza");

  // Authentic Zapopan Franciscan & Talavera PBR materials
  const matCanteraWarm = scene.addMaterial("Cantera_Zapopan_Calida", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Plateresca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.86,
  });
  const matTalavera = scene.addMaterial("Talavera_Vidriada_Oro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.24,
  });
  const matTerracotta = scene.addMaterial("Teja_Barro_Convento", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matWoodDark = scene.addMaterial("Nogal_Puertas_Convento", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
  });
  const matBronze = scene.addMaterial("Bronce_Campanas_Gilded", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.30,
  });
  const matIron = scene.addMaterial("Hierro_Forjado_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.44,
  });
  const matAmberGlow = scene.addMaterial("Vitral_Ambar_Calido", {
    baseColorFactor: [1, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.24,
    emissiveFactor: [0.85, 0.48, 0.12],
  });

  // Zero-Blue OLED aligned linear palette anchored to WORK_QUEUE.json paletteHexes
  const colCream = hexToLinear("#DFC49E");
  const colOchre = hexToLinear("#C9A173");
  const colGoldTile = hexToLinear("#E8B73F");
  const colSienna = hexToLinear("#9E784E");
  const colDarkWood = hexToLinear("#4A3C31");
  const colTerracotta = hexToLinear("#8F4E2F");
  const colIvory = hexToLinear("#F0E4CE");
  const colDarkTalavera = hexToLinear("#2B5B4A"); // deep jade-olive talavera stripe (zero blue)
  const colPlazaLight = hexToLinear("#D5BE9E");
  const colPlazaBand = hexToLinear("#B3946E");
  const colBasaltTrim = hexToLinear("#5C4F43");
  const colBronze = hexToLinear("#9E7437");
  const colGilt = hexToLinear("#E0A83A");
  const colIron = hexToLinear("#332F2B");
  const colAmber = hexToLinear("#FFB74D");
  const colAccent = hexToLinear("#FF6B00");
  const colClock = hexToLinear("#F3E8D4");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Atrium_Plinth_And_Steps (grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Atrium_Plinth_And_Steps");
    const mbPave = grp.addPrimitive(matCanteraCarved, "atrium_paving");
    const mbTrim = grp.addPrimitive(matCanteraWarm, "atrium_balustrades");
    const mbIron = grp.addPrimitive(matIron, "atrium_lamp_posts");
    const mbGlow = grp.addPrimitive(matAmberGlow, "atrium_lamp_globes");

    // Full grounded site apron (86 x 73.2 m, Y = 0.000 -> 0.18 m; centered so apse stays on apron)
    mbPave.addBox(0, 0.09, -1.0, 86.0, 0.18, 72.4, colPlazaLight, { groundY: 0.0, aoStrength: 0.24 });

    // Raised broad atrium forecourt terrace (z = 1.6 .. 30.8, Y = 0.18 -> 0.54 m)
    mbPave.addBox(0, 0.36, 16.2, 60.0, 0.36, 29.2, colPlazaLight, { groundY: 0.18, aoStrength: 0.24 });
    // Front approach broad stairs outside the gateway (z = 30.8 .. 33.0)
    mbPave.addBox(0, 0.27, 31.3, 24.0, 0.18, 1.2, colPlazaBand, { groundY: 0.0, aoStrength: 0.26 });
    mbPave.addBox(0, 0.18, 32.3, 24.8, 0.18, 1.2, colBasaltTrim, { groundY: 0.0, aoStrength: 0.28 });

    // Geometric processional stone inlay runners inside the atrium
    mbPave.addBox(0, 0.555, 16.5, 6.2, 0.03, 28.0, colPlazaBand, { groundY: 0.54, aoStrength: 0.14 });
    for (const sx of [-1, 1]) {
      mbPave.addBox(sx * 3.3, 0.56, 16.5, 0.38, 0.04, 28.0, colBasaltTrim, { groundY: 0.54, aoStrength: 0.16 });
      mbPave.addBox(sx * 14.5, 0.555, 18.2, 16.0, 0.03, 0.52, colPlazaBand, { groundY: 0.54, aoStrength: 0.14 });
      // Side garden beds bordered with low stone curbs + cross-paths & clipped shrubs
      mbPave.addBox(sx * 20.5, 0.64, 15.5, 12.0, 0.20, 14.0, colOchre, { groundY: 0.54, aoStrength: 0.26 });
      mbPave.addBox(sx * 20.5, 0.72, 15.5, 11.2, 0.08, 13.2, colDarkTalavera, { groundY: 0.54, aoStrength: 0.28 });
      mbPave.addBox(sx * 20.5, 0.768, 15.5, 11.2, 0.025, 1.35, colPlazaLight, { groundY: 0.72, aoStrength: 0.14 });
      mbPave.addBox(sx * 20.5, 0.768, 15.5, 1.35, 0.025, 13.2, colPlazaLight, { groundY: 0.72, aoStrength: 0.14 });
      for (const qx of [-3.2, 3.2]) {
        for (const qz of [-3.8, 3.8]) {
          mbPave.addSphere(sx * 20.5 + qx, 1.18, 15.5 + qz, 1.35, 0.72, 1.35, 5, 6, shadeColor(colDarkTalavera, 1.14), { groundY: 0.76 });
        }
      }
      // Central sculpted stone urn inside each side bed
      addUrnFinial(mbTrim, sx * 20.5, 0.78, 15.5, 1.18, colCream, 0.54);
    }

    // Concentric stone compass medallion around atrial cross at (0, 0.54, 18.2)
    mbPave.addRing(0, 0.54, 18.2, 4.2, 4.9, 0.04, 32, colBasaltTrim, { groundY: 0.54, aoStrength: 0.18 });
    mbPave.addRing(0, 0.54, 18.2, 2.8, 4.2, 0.03, 32, colCream, { groundY: 0.54, aoStrength: 0.14 });

    // Elevated church podium & convent foundation deck (Y = 0.18 -> 1.10 m)
    mbPave.addBox(0, 0.64, -16.2, 81.2, 0.92, 35.6, colOchre, { groundY: 0.18, aoStrength: 0.30 });
    mbPave.addBox(0, 1.08, -16.2, 81.8, 0.10, 36.2, colCream, { groundY: 0.54, aoStrength: 0.22 });

    // Monumental 4-riser front church staircase centered before portal (z = 1.6 .. 4.4)
    for (let st = 0; st < 4; st++) {
      const w = 18.0 + st * 1.1;
      const d = 0.68;
      const h = 0.56 - st * 0.14;
      const yTop = 0.54 + h;
      mbTrim.addBox(0, 0.54 + h * 0.5, 1.95 + st * 0.68, w, h, d, st % 2 === 0 ? colCream : colOchre, {
        groundY: 0.54,
        aoStrength: 0.26,
      });
      void yTop;
    }
    // Cheek walls flanking grand front staircase
    for (const sx of [-1, 1]) {
      mbTrim.addBox(sx * 10.6, 0.92, 3.0, 0.72, 0.76, 3.1, colOchre, { groundY: 0.54, aoStrength: 0.30 });
      addUrnFinial(mbTrim, sx * 10.6, 1.30, 4.2, 0.62, colCream, 0.54);
    }

    // Perimeter low atrium wall + piers + turned balusters (leaving front gateway opening x in [-11.5, 11.5])
    const buildBalustradeRun = (x0, z0, x1, z1, count) => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const yaw = -Math.atan2(dz, dx);
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      // Base curb + top coping rail
      mbPave.addBox(mx, 0.80, mz, len, 0.52, 0.56, colOchre, { yaw, groundY: 0.54, aoStrength: 0.32 });
      mbTrim.addBox(mx, 1.88, mz, len, 0.18, 0.62, colCream, { yaw, groundY: 0.54, aoStrength: 0.22 });
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const bx = x0 + dx * t;
        const bz = z0 + dz * t;
        if (i === 0 || i === count || i % 4 === 0) {
          mbTrim.addBox(bx, 1.32, bz, 0.76, 1.56, 0.76, colOchre, { yaw, groundY: 0.54, aoStrength: 0.32 });
          mbTrim.addBox(bx, 2.16, bz, 0.92, 0.16, 0.92, colCream, { yaw, groundY: 0.54, aoStrength: 0.22 });
          addUrnFinial(mbTrim, bx, 2.24, bz, 0.44, colCream, 0.54);
        } else {
          mbTrim.addLathe(
            bx, 1.06, bz,
            [[0.12, 0], [0.15, 0.28], [0.09, 0.52], [0.12, 0.72]],
            5,
            colCream,
            { groundY: 0.54, aoStrength: 0.26 }
          );
        }
      }
    };
    buildBalustradeRun(-29.6, 30.6, -11.6, 30.6, 12);
    buildBalustradeRun(11.6, 30.6, 29.6, 30.6, 12);
    buildBalustradeRun(-29.6, 1.8, -29.6, 30.6, 16);
    buildBalustradeRun(29.6, 1.8, 29.6, 30.6, 16);

    // 8 warm colonial atrium faroles flanking the processional axis
    for (const sx of [-1, 1]) {
      for (const lz of [8.2, 14.5, 22.0, 27.6]) {
        addFarol(mbIron, mbGlow, sx * 4.4, 0.54, lz, 0.96, colIron, colAmber);
      }
    }

    childNodes.push(scene.addNode({ name: "Atrium_Plinth_And_Steps", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Baroque_Tiered_Main_Portal (richly sculpted 3-tier Churrigueresque front)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Baroque_Tiered_Main_Portal");
    const mbStone = grp.addPrimitive(matCanteraWarm, "portal_cantera_warm");
    const mbCarved = grp.addPrimitive(matCanteraCarved, "portal_carved_relief");
    const mbWood = grp.addPrimitive(matWoodDark, "portal_walnut_doors");
    const mbBronze = grp.addPrimitive(matBronze, "portal_gilt_medallions");
    const mbGlow = grp.addPrimitive(matAmberGlow, "portal_choir_window");

    // Backing main church facade wall joining the twin belfry towers (x in [-7.6, 7.6], z = -3.8..-1.0)
    mbCarved.addBox(0, 11.4, -2.5, 15.2, 20.6, 2.8, colOchre, { groundY: 1.1, aoStrength: 0.34 });
    // Recessed ashlar belt courses
    for (const by of [8.8, 15.8, 21.4]) {
      mbStone.addBox(0, by, -0.95, 15.6, 0.55, 0.95, colCream, { groundY: 1.1, aoStrength: 0.28 });
    }

    // --- Tier 1: Monumental Arched Entryway (Y = 1.1 .. 8.8 m) ---
    mbStone.addBox(0, 4.95, -0.95, 13.8, 7.7, 1.9, colCream, { groundY: 1.1, aoStrength: 0.32 });
    // Grand open arch surround framing recessed paneled walnut doors
    addArchBay(mbCarved, 0, 1.1, 0.85, 7.2, 4.2, 4.4, 7.5, 0.88, colCream, {
      segs: 12,
      trimColor: colOchre,
      trimWidth: 0.28,
      groundY: 1.1,
    });
    // Paneled walnut double doors inside deep Baroque arch recess
    mbWood.addBox(0, 3.8, 0.22, 4.2, 5.5, 0.32, colDarkWood, { groundY: 1.1, aoStrength: 0.36 });
    for (const sx of [-1, 1]) {
      for (let py = 0; py < 3; py++) {
        mbWood.addBox(sx * 0.92, 2.0 + py * 1.45, 0.42, 1.32, 1.05, 0.10, shadeColor(colDarkWood, 0.78), {
          groundY: 1.1,
          aoStrength: 0.32,
        });
        // Bronze nail stud bosses
        mbBronze.addSphere(sx * 0.92, 2.0 + py * 1.45, 0.50, 0.07, 0.07, 0.06, 4, 6, colBronze);
      }
    }
    mbBronze.addBox(0, 3.8, 0.44, 0.14, 5.5, 0.12, colBronze, { groundY: 1.1, aoStrength: 0.22 });

    // Paired Solomonic-style twisted columns on sculpted pedestals flanking Tier 1
    for (const sx of [-1, 1]) {
      for (const ox of [3.55, 5.75]) {
        const cx = sx * ox;
        mbCarved.addBox(cx, 1.95, 1.05, 1.02, 1.70, 1.02, colOchre, { groundY: 1.1, aoStrength: 0.32 });
        mbStone.addBox(cx, 2.86, 1.05, 1.14, 0.18, 1.14, colCream, { groundY: 1.1, aoStrength: 0.26 });
        addTwistedColumn(mbStone, cx, 2.95, 1.05, 0.30, 4.80, 2.5, colCream, 1.1);
        // Corinthian capital block
        mbCarved.addLathe(
          cx, 7.75, 1.05,
          [[0.28, 0], [0.42, 0.28], [0.48, 0.44], [0.38, 0.56]],
          10,
          colCream,
          { groundY: 1.1, aoStrength: 0.22 }
        );
        mbStone.addBox(cx, 8.38, 1.05, 0.96, 0.18, 0.96, colCream, { groundY: 1.1, aoStrength: 0.22 });
      }
      // Saint niche tucked between inner & outer columns
      addSaintNiche(mbCarved, mbBronze, sx * 4.65, 3.6, 0.72, 1.05, 2.8, 0.42, colOchre, colGilt, 1.1);
    }

    // Tier 1 projecting molded entablature & carved dentils
    mbStone.addBox(0, 8.75, 0.72, 14.4, 0.52, 2.2, colCream, { groundY: 1.1, aoStrength: 0.28 });
    mbCarved.addBox(0, 9.22, 0.56, 13.9, 0.56, 1.85, colOchre, { groundY: 1.1, aoStrength: 0.28 });
    mbStone.addBox(0, 9.68, 0.88, 14.9, 0.42, 2.5, colCream, { groundY: 1.1, aoStrength: 0.24 });
    for (let dx = -6.8; dx <= 6.8; dx += 0.58) {
      mbStone.addBox(dx, 9.40, 1.86, 0.22, 0.22, 0.28, colIvory, { groundY: 1.1, aoStrength: 0.22 });
    }

    // --- Tier 2: Choir Window & Fluted Columns (Y = 9.9 .. 16.0 m) ---
    mbStone.addBox(0, 12.95, -0.35, 11.8, 6.1, 1.75, colCream, { groundY: 9.8, aoStrength: 0.30 });
    // Recessed octagonal choir window with warm amber glass & stone tracery
    // Proper vertical choir window disk facing +Z
    {
      const winSegs = 8;
      const wx = 0, wy = 13.0, wz = 0.56, wr = 1.58;
      const ctr = mbGlow.addVertex(wx, wy, wz, 0, 0, 1, 0.5, 0.5, colAmber);
      const rim = [];
      for (let i = 0; i <= winSegs; i++) {
        const a = (TAU * i) / winSegs + Math.PI / 8;
        const px = wx + wr * Math.cos(a);
        const py = wy + wr * Math.sin(a);
        rim.push(mbGlow.addVertex(px, py, wz, 0, 0, 1, 0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a), colAmber));
      }
      for (let i = 0; i < winSegs; i++) mbGlow.addTriangle(ctr, rim[i], rim[i + 1]);
      // Vertical stone frame molding around window
      const ringPts = [];
      for (let i = 0; i <= winSegs; i++) {
        const a = (TAU * i) / winSegs + Math.PI / 8;
        ringPts.push([wx + (wr + 0.16) * Math.cos(a), wy + (wr + 0.16) * Math.sin(a), wz + 0.18]);
      }
      mbCarved.addTube(ringPts, 0.26, 6, colOchre, { groundY: 9.8, aoStrength: 0.24 });
      // Radial mullions
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI * i) / 4;
        mbCarved.addTube(
          [[wx - wr * Math.cos(a), wy - wr * Math.sin(a), wz + 0.08], [wx + wr * Math.cos(a), wy + wr * Math.sin(a), wz + 0.08]],
          0.075,
          4,
          colCream
        );
      }
      // Remove tiny helper cylinder by placing invisible-free medallion center boss
      mbBronze.addSphere(wx, wy, wz + 0.16, 0.28, 0.28, 0.12, 6, 8, colGilt);
    }

    // Tier 2 paired fluted columns & saint niches
    for (const sx of [-1, 1]) {
      for (const ox of [3.05, 5.10]) {
        const cx = sx * ox;
        mbCarved.addBox(cx, 10.65, 0.85, 0.88, 1.48, 0.88, colOchre, { groundY: 9.8, aoStrength: 0.28 });
        mbStone.addCylinder(cx, 11.39, 0.85, 0.27, 0.23, 3.85, 16, colCream, {
          flutes: 8,
          fluteDepth: 0.08,
          rings: 3,
          entasis: 0.015,
          groundY: 9.8,
          aoStrength: 0.26,
        });
        mbCarved.addLathe(cx, 15.24, 0.85, [[0.24, 0], [0.38, 0.26], [0.42, 0.40], [0.34, 0.48]], 10, colCream);
      }
      addSaintNiche(mbCarved, mbBronze, sx * 4.08, 11.8, 0.62, 0.90, 2.5, 0.36, colOchre, colGilt, 9.8);
      // Flanking sweeping Baroque stone volutes connecting Tier 1 width to Tier 2 width
      const volPts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const vx = sx * (6.7 - t * 1.15 - Math.sin(t * TAU) * 0.25);
        const vy = 9.95 + t * 5.2;
        volPts.push([vx, vy, 0.60]);
      }
      mbCarved.addTube(volPts, 0.38, 6, colOchre, { groundY: 9.8, aoStrength: 0.28 });
      mbCarved.addSphere(sx * 6.72, 10.35, 0.60, 0.46, 0.46, 0.42, 6, 8, colCream);
    }

    // Tier 2 main cornice
    mbStone.addBox(0, 16.0, 0.72, 13.0, 0.48, 2.1, colCream, { groundY: 9.8, aoStrength: 0.24 });
    mbCarved.addBox(0, 16.45, 0.56, 12.2, 0.44, 1.8, colOchre, { groundY: 9.8, aoStrength: 0.24 });
    mbStone.addBox(0, 16.86, 0.85, 13.6, 0.38, 2.35, colCream, { groundY: 9.8, aoStrength: 0.22 });

    // --- Tier 3: Attic Body, Marian Shield & Broken Baroque Pediment (Y = 17.0..24.8 m) ---
    mbStone.addBox(0, 19.3, -0.4, 8.6, 4.5, 1.6, colCream, { groundY: 16.8, aoStrength: 0.26 });
    for (const sx of [-1, 1]) {
      mbStone.addCylinder(sx * 2.55, 17.2, 0.65, 0.24, 0.20, 3.65, 12, colCream, { flutes: 6, groundY: 16.8 });
      mbCarved.addLathe(sx * 2.55, 20.85, 0.65, [[0.22, 0], [0.34, 0.22], [0.36, 0.36]], 8, colCream);
      // Side urn pinnacles atop Tier 2 cornice
      addUrnFinial(mbCarved, sx * 5.65, 17.05, 0.65, 1.15, colCream, 16.8);
      // Curved mixtilinear broken pediment scroll rising toward central crest
      const pedPts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const px = sx * (4.7 - t * 3.5);
        const py = 21.1 + Math.sin(t * Math.PI * 0.72) * 2.35;
        pedPts.push([px, py, 0.58]);
      }
      mbCarved.addTube(pedPts, 0.34, 6, colCream, { groundY: 16.8, aoStrength: 0.22 });
      addUrnFinial(mbCarved, sx * 4.5, 21.25, 0.58, 0.85, colCream, 16.8);
    }
    // Gilded Marian shield / Franciscan crest medallion
    {
      const rPts = [];
      for (let i = 0; i <= 16; i++) {
        const a = (TAU * i) / 16;
        rPts.push([Math.cos(a) * 1.15, 19.35 + Math.sin(a) * 1.38, 0.58]);
      }
      mbBronze.addTube(rPts, 0.16, 6, colGilt);
      mbBronze.addSphere(0, 19.35, 0.48, 0.88, 1.12, 0.22, 8, 12, colAccent);
      mbBronze.addSphere(0, 19.35, 0.62, 0.48, 0.62, 0.16, 6, 10, colGilt);
    }
    // Central apex pedestal & carved stone cross (Y = 21.5 -> 25.0 m)
    mbCarved.addBox(0, 22.35, -0.1, 2.5, 2.1, 1.2, colOchre, { groundY: 21.0, aoStrength: 0.24 });
    mbStone.addBox(0, 23.5, -0.1, 2.9, 0.32, 1.5, colCream, { groundY: 21.0, aoStrength: 0.20 });
    addCrossFinial(mbBronze, 0, 23.66, -0.1, 1.95, colGilt);

    childNodes.push(scene.addNode({ name: "Baroque_Tiered_Main_Portal", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Twin_Belfry_Towers (slender iconic Zapopan towers, ~47.2 m tall!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Twin_Belfry_Towers");
    const mbStone = grp.addPrimitive(matCanteraWarm, "towers_cantera_smooth");
    const mbCarved = grp.addPrimitive(matCanteraCarved, "towers_cantera_carved");
    const mbTile = grp.addPrimitive(matTalavera, "towers_talavera_cupolas");
    const mbBronze = grp.addPrimitive(matBronze, "towers_bells_gilt");
    const mbWood = grp.addPrimitive(matWoodDark, "towers_bell_yokes");
    const mbClock = grp.addPrimitive(matAmberGlow, "towers_clock_dials");

    const buildTower = (side) => {
      const tx = side * 10.45;
      const tz = -2.2;

      // Heavy lower square shaft (5.8 x 5.8 m, Y = 1.1 -> 18.8 m)
      mbCarved.addBox(tx, 9.95, tz, 5.75, 17.7, 5.75, colOchre, { groundY: 1.1, aoStrength: 0.34 });
      // Corner rusticated pilasters
      for (const px of [-1, 1]) {
        for (const pz of [-1, 1]) {
          mbStone.addBox(tx + px * 2.68, 9.95, tz + pz * 2.68, 0.78, 17.9, 0.78, colCream, { groundY: 1.1, aoStrength: 0.30 });
        }
      }
      // Three carved horizontal belt courses
      for (const by of [6.4, 12.6, 18.6]) {
        mbStone.addBox(tx, by, tz, 6.22, 0.44, 6.22, colCream, { groundY: 1.1, aoStrength: 0.24 });
        mbCarved.addBox(tx, by + 0.32, tz, 6.55, 0.30, 6.55, colIvory, { groundY: 1.1, aoStrength: 0.20 });
      }
      // Narrow vertical hooded lancet slits on exposed tower faces
      for (const ly of [8.6, 13.9]) {
        mbWood.addBox(tx, ly, tz + 2.86, 0.68, 1.48, 0.16, colDarkWood, { groundY: 1.1, aoStrength: 0.38 });
        mbStone.addBox(tx, ly + 0.84, tz + 2.94, 1.06, 0.22, 0.26, colCream, { groundY: 1.1, aoStrength: 0.24 });
        mbWood.addBox(tx + side * 2.86, ly, tz, 0.16, 1.48, 0.68, colDarkWood, { groundY: 1.1, aoStrength: 0.38 });
      }

      // Front tower clock dial at Y = 16.5 m
      {
        const cw = tx, cy = 16.55, cz = tz + 2.96, cr = 0.92;
        const ring = [];
        for (let i = 0; i <= 16; i++) {
          const a = (TAU * i) / 16;
          ring.push([cw + Math.cos(a) * (cr + 0.12), cy + Math.sin(a) * (cr + 0.12), cz + 0.08]);
        }
        mbBronze.addTube(ring, 0.12, 5, colBronze);
        const ctr = mbClock.addVertex(cw, cy, cz, 0, 0, 1, 0.5, 0.5, colClock);
        const pts = [];
        for (let i = 0; i <= 16; i++) {
          const a = (TAU * i) / 16;
          pts.push(mbClock.addVertex(cw + Math.cos(a) * cr, cy + Math.sin(a) * cr, cz, 0, 0, 1, 0.5, 0.5, colClock));
        }
        for (let i = 0; i < 16; i++) mbClock.addTriangle(ctr, pts[i], pts[i + 1]);
        // Clock hands
        mbWood.addBox(cw, cy + 0.28, cz + 0.06, 0.08, 0.62, 0.06, colIron);
        mbWood.addBox(cw + 0.22, cy, cz + 0.06, 0.48, 0.08, 0.06, colIron);
      }

      // Projecting cornice gallery + parapet balustrade + 4 corner urn finials (Y = 18.8 -> 20.6 m)
      mbStone.addBox(tx, 19.35, tz, 6.65, 0.52, 6.65, colCream, { groundY: 18.0, aoStrength: 0.24 });
      for (const px of [-1, 1]) {
        for (const pz of [-1, 1]) {
          addUrnFinial(mbStone, tx + px * 2.95, 19.62, tz + pz * 2.95, 0.72, colCream, 18.0);
        }
      }

      // --- Lower Open-Arch Belfry Stage (Y = 19.6 .. 29.8 m) ---
      const b1Y = 19.6;
      const b1H = 9.0;
      const halfSpan = 2.18;
      // 4 open semicircular arch faces around the hollow bell chamber
      addArchBay(mbCarved, tx, b1Y, tz + halfSpan, 4.92, 2.32, 5.4, b1H, 0.66, colCream, {
        yaw: 0, segs: 10, trimColor: colOchre, trimWidth: 0.22, groundY: b1Y,
      });
      addArchBay(mbCarved, tx, b1Y, tz - halfSpan, 4.92, 2.32, 5.4, b1H, 0.66, colCream, {
        yaw: Math.PI, segs: 10, trimColor: colOchre, trimWidth: 0.22, groundY: b1Y,
      });
      addArchBay(mbCarved, tx + halfSpan, b1Y, tz, 4.92, 2.32, 5.4, b1H, 0.66, colCream, {
        yaw: Math.PI / 2, segs: 10, trimColor: colOchre, trimWidth: 0.22, groundY: b1Y,
      });
      addArchBay(mbCarved, tx - halfSpan, b1Y, tz, 4.92, 2.32, 5.4, b1H, 0.66, colCream, {
        yaw: -Math.PI / 2, segs: 10, trimColor: colOchre, trimWidth: 0.22, groundY: b1Y,
      });
      // Floor & ceiling closure of lower belfry
      mbCarved.addBox(tx, b1Y + 0.12, tz, 4.6, 0.24, 4.6, colOchre, { groundY: b1Y, aoStrength: 0.34 });
      mbCarved.addBox(tx, b1Y + b1H + 0.22, tz, 5.45, 0.44, 5.45, colCream, { groundY: b1Y, aoStrength: 0.24 });
      // Corner paired engaged columns framing the open arches
      for (const px of [-1, 1]) {
        for (const pz of [-1, 1]) {
          mbStone.addCylinder(tx + px * 2.52, b1Y + 0.2, tz + pz * 2.52, 0.28, 0.24, b1H - 0.3, 12, colCream, {
            flutes: 8, groundY: b1Y, aoStrength: 0.24,
          });
          addUrnFinial(mbStone, tx + px * 2.52, b1Y + b1H + 0.46, tz + pz * 2.52, 0.64, colCream, b1Y);
        }
      }
      // 4 hanging bronze bells visible inside the open arches!
      addHangingBell(mbBronze, mbWood, tx, b1Y + 5.75, tz + 1.55, 1.05, colBronze, colDarkWood);
      addHangingBell(mbBronze, mbWood, tx, b1Y + 5.75, tz - 1.55, 1.05, colBronze, colDarkWood);
      addHangingBell(mbBronze, mbWood, tx + 1.55, b1Y + 5.75, tz, 0.96, colBronze, colDarkWood);
      addHangingBell(mbBronze, mbWood, tx - 1.55, b1Y + 5.75, tz, 0.96, colBronze, colDarkWood);

      // --- Second Octagonal Open Belfry Drum (Y = 29.0 .. 36.4 m) ---
      const b2Y = 29.0;
      const b2H = 6.6;
      const b2R = 1.88;
      // Stepped octagonal transition pedestal
      mbCarved.addCylinder(tx, b2Y, tz, 2.38, 2.18, 0.72, 8, colOchre, { groundY: b2Y, aoStrength: 0.26 });
      // 8 slender columns + cornice ring creating open octagonal arcade
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8 + Math.PI / 8;
        const cx = tx + Math.cos(a) * b2R;
        const cz = tz + Math.sin(a) * b2R;
        mbStone.addCylinder(cx, b2Y + 0.72, cz, 0.22, 0.19, b2H - 1.0, 10, colCream, {
          flutes: 6, groundY: b2Y, aoStrength: 0.22,
        });
        // Corner pinnacle urn on upper cornice
        addUrnFinial(mbStone, tx + Math.cos(a) * 2.08, b2Y + b2H + 0.28, tz + Math.sin(a) * 2.08, 0.42, colCream, b2Y);
      }
      // 4 cardinal narrow arched bell bays on upper drum
      const dOff = 1.62;
      for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const bx = tx + Math.sin(yaw) * dOff;
        const bz = tz + Math.cos(yaw) * dOff;
        addArchBay(mbCarved, bx, b2Y + 0.72, bz, 1.85, 1.02, 3.3, 4.9, 0.36, colCream, {
          yaw, segs: 8, trimColor: colOchre, trimWidth: 0.14, groundY: b2Y,
        });
      }
      // Upper central hanging bell
      addHangingBell(mbBronze, mbWood, tx, b2Y + 4.35, tz, 0.88, colGilt, colDarkWood);
      // Molded octagonal cornice crown
      mbCarved.addLathe(
        tx, b2Y + b2H - 0.35, tz,
        [[1.45, 0], [2.15, 0], [2.36, 0.34], [2.42, 0.56], [2.12, 0.72], [0.0, 0.72]],
        8,
        colCream,
        { groundY: b2Y, aoStrength: 0.20 }
      );

      // --- Glazed Yellow-Gold Talavera Ogee Cupola (Y = 36.2 .. 43.0 m) ---
      const cupProfile = [
        [2.16, 0.00],
        [2.24, 0.48],
        [2.10, 1.25],
        [1.82, 2.25],
        [1.46, 3.25],
        [1.06, 4.25],
        [0.72, 5.15],
        [0.48, 5.95],
        [0.54, 6.28],
      ];
      addTalaveraDome(mbTile, mbStone, tx, 36.2, tz, cupProfile, 16, 8, colGoldTile, colDarkTalavera, colIvory, colCream);

      // Miniature octagonal cupola lantern turret (Y = 42.4 .. 44.8 m)
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8;
        mbStone.addCylinder(tx + Math.cos(a) * 0.46, 42.48, tz + Math.sin(a) * 0.46, 0.075, 0.065, 1.25, 6, colCream);
      }
      mbTile.addLathe(
        tx, 43.72, tz,
        [[0.58, 0], [0.56, 0.16], [0.36, 0.56], [0.14, 0.96], [0.04, 1.12]],
        12,
        colGoldTile,
        { groundY: 42.4, aoStrength: 0.18 }
      );
      // Gilt orb & wrought-iron Papal cross (apex ~47.2 m)
      mbBronze.addSphere(tx, 45.05, tz, 0.24, 0.24, 0.24, 8, 10, colGilt);
      addCrossFinial(mbBronze, tx, 45.28, tz, 1.92, colGilt);
    };

    buildTower(-1);
    buildTower(1);
    childNodes.push(scene.addNode({ name: "Twin_Belfry_Towers", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Central_Talavera_Cupola (full nave, transept, apse & iconic central dome)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Talavera_Cupola");
    const mbWall = grp.addPrimitive(matCanteraCarved, "nave_transept_walls");
    const mbTrim = grp.addPrimitive(matCanteraWarm, "nave_pilasters_ribs");
    const mbRoof = grp.addPrimitive(matTerracotta, "nave_terracotta_roofs");
    const mbTile = grp.addPrimitive(matTalavera, "central_talavera_dome");
    const mbBronze = grp.addPrimitive(matBronze, "dome_gilt_finial");
    const mbGlow = grp.addPrimitive(matAmberGlow, "dome_drum_windows");

    // Main nave body (x in [-9.4, 9.4], z in [-30.6, -3.6], Y = 1.1 .. 17.8 m)
    mbWall.addBox(0, 9.45, -17.1, 18.8, 16.7, 27.0, colOchre, { groundY: 1.1, aoStrength: 0.34 });
    // Nave roof cornice & parapet balustrade
    mbTrim.addBox(0, 17.85, -17.1, 19.6, 0.56, 27.8, colCream, { groundY: 16.0, aoStrength: 0.24 });
    addPitchedRoof(mbRoof, 0, 18.1, -17.1, 18.6, 26.8, 3.3, false, colTerracotta, 17.5);

    // Projecting Transept Arms (x in [-14.8, 14.8], z in [-22.6, -13.8])
    mbWall.addBox(0, 9.3, -18.2, 29.6, 16.4, 8.8, colOchre, { groundY: 1.1, aoStrength: 0.34 });
    mbTrim.addBox(0, 17.6, -18.2, 30.4, 0.52, 9.5, colCream, { groundY: 16.0, aoStrength: 0.24 });
    addPitchedRoof(mbRoof, 0, 17.85, -18.2, 29.4, 8.6, 3.0, true, colTerracotta, 17.5);

    // Nave clerestory pilaster bays & arched amber windows along sides
    for (const sx of [-1, 1]) {
      for (const bz of [-6.5, -10.5, -25.2, -28.8]) {
        mbTrim.addBox(sx * 9.65, 9.45, bz, 0.92, 16.8, 1.05, colCream, { groundY: 1.1, aoStrength: 0.30 });
        addUrnFinial(mbTrim, sx * 9.65, 18.1, bz, 0.65, colCream, 17.5);
        // Tall arched clerestory window
        if (bz !== -28.8) {
          mbGlow.addBox(sx * 9.45, 13.6, bz - 1.9, 0.14, 3.1, 1.55, colAmber, { groundY: 10.0, aoStrength: 0.10 });
          mbTrim.addBox(sx * 9.58, 15.25, bz - 1.9, 0.28, 0.28, 1.92, colCream, { groundY: 10.0, aoStrength: 0.22 });
        }
      }
      // Transept end rose windows
      mbTrim.addBox(sx * 14.95, 13.5, -18.2, 0.36, 3.4, 3.4, colCream, { groundY: 10.0, aoStrength: 0.24 });
      mbGlow.addBox(sx * 15.10, 13.5, -18.2, 0.18, 2.5, 2.5, colAmber, { groundY: 10.0, aoStrength: 0.10 });
    }

    // Semicircular vaulted apse at rear (-Z, centered at z = -30.4)
    mbWall.addCylinder(0, 1.1, -30.4, 6.2, 6.1, 15.2, 20, colOchre, { groundY: 1.1, aoStrength: 0.34 });
    mbTrim.addRing(0, 16.1, -30.4, 5.8, 6.55, 0.56, 20, colCream, { groundY: 15.0, aoStrength: 0.24 });
    mbRoof.addLathe(0, 16.65, -30.4, [[6.2, 0], [5.2, 1.4], [3.2, 2.6], [1.0, 3.4], [0.0, 3.6]], 20, colTerracotta);

    // --- Crossing Octagonal Dome Drum (centered at (0, 17.8, -18.2)) ---
    const dx = 0, dz = -18.2, drumY = 17.8, drumH = 7.4, drumR = 6.25;
    mbWall.addCylinder(dx, drumY, dz, drumR + 0.55, drumR + 0.45, 1.4, 8, colCream, { groundY: drumY, aoStrength: 0.28 });
    mbWall.addCylinder(dx, drumY + 1.4, dz, drumR, drumR, drumH - 1.4, 8, colOchre, { groundY: drumY, aoStrength: 0.26 });

    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      // Paired corner engaged pilasters at drum angles
      for (const off of [-0.11, 0.11]) {
        const px = dx + Math.cos(a + off) * (drumR + 0.18);
        const pz = dz + Math.sin(a + off) * (drumR + 0.18);
        mbTrim.addCylinder(px, drumY + 1.4, pz, 0.30, 0.27, drumH - 1.6, 10, colCream, { flutes: 6, groundY: drumY });
      }
      addUrnFinial(mbTrim, dx + Math.cos(a) * (drumR + 0.52), drumY + drumH + 0.34, dz + Math.sin(a) * (drumR + 0.52), 0.72, colCream, drumY);

      // Tall arched clerestory window centered on each octagonal face
      const fa = (TAU * k) / 8;
      const wx = dx + Math.cos(fa) * (drumR * 0.93 + 0.08);
      const wz = dz + Math.sin(fa) * (drumR * 0.93 + 0.08);
      mbGlow.addBox(wx, drumY + 4.3, wz, 0.22, 3.6, 1.9, colAmber, { yaw: -fa, aoStrength: 0.08 });
      // Molded window surround & hood
      mbTrim.addBox(wx + Math.cos(fa) * 0.12, drumY + 6.28, wz + Math.sin(fa) * 0.12, 0.38, 0.34, 2.38, colCream, { yaw: -fa });
      mbTrim.addBox(wx + Math.cos(fa) * 0.10, drumY + 2.42, wz + Math.sin(fa) * 0.10, 0.36, 0.28, 2.32, colCream, { yaw: -fa });
    }
    // Projecting molded cornice ring above drum
    mbTrim.addLathe(
      dx, drumY + drumH - 0.55, dz,
      [[5.8, 0], [6.55, 0], [6.88, 0.38], [6.96, 0.68], [6.48, 0.92], [0.0, 0.92]],
      8,
      colCream,
      { groundY: drumY, aoStrength: 0.22 }
    );

    // --- Iconic Ribbed Glazed Yellow-Gold Talavera Dome (Y = 25.4 .. 34.6 m) ---
    const domeProfile = [
      [6.32, 0.00],
      [6.38, 0.95],
      [6.16, 2.25],
      [5.72, 3.65],
      [5.02, 5.05],
      [4.12, 6.35],
      [3.02, 7.52],
      [1.82, 8.48],
      [1.42, 8.85],
    ];
    addTalaveraDome(mbTile, mbTrim, dx, 25.4, dz, domeProfile, 32, 8, colGoldTile, colDarkTalavera, colIvory, colIvory);

    // --- Glazed Yellow-Gold Talavera Lantern (Y = 34.2 .. 41.0 m) ---
    mbTrim.addCylinder(dx, 34.15, dz, 1.85, 1.72, 0.55, 8, colCream, { groundY: 34.0 });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      mbTrim.addCylinder(dx + Math.cos(a) * 1.48, 34.7, dz + Math.sin(a) * 1.48, 0.16, 0.14, 2.55, 8, colCream);
    }
    mbGlow.addCylinder(dx, 34.75, dz, 1.05, 1.05, 2.45, 8, colAmber, { aoStrength: 0.05 });
    mbTrim.addLathe(dx, 37.2, dz, [[1.15, 0], [1.72, 0], [1.88, 0.26], [1.62, 0.42], [0.0, 0.42]], 8, colCream);
    const lanCapProfile = [
      [1.56, 0.0],
      [1.50, 0.36],
      [1.24, 0.86],
      [0.82, 1.38],
      [0.36, 1.78],
      [0.08, 2.02],
    ];
    addTalaveraDome(mbTile, mbTrim, dx, 37.62, dz, lanCapProfile, 16, 8, colGoldTile, colDarkTalavera, colGoldTile, colIvory);
    mbBronze.addSphere(dx, 39.84, dz, 0.32, 0.32, 0.32, 8, 12, colGilt);
    addCrossFinial(mbBronze, dx, 40.15, dz, 1.95, colGilt);

    childNodes.push(scene.addNode({ name: "Central_Talavera_Cupola", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Convent_Cloister_Wings (flanking 17th-century Franciscan arcades)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Convent_Cloister_Wings");
    const mbWall = grp.addPrimitive(matCanteraCarved, "convent_walls");
    const mbTrim = grp.addPrimitive(matCanteraWarm, "convent_arches_cornice");
    const mbRoof = grp.addPrimitive(matTerracotta, "convent_tile_roofs");
    const mbWood = grp.addPrimitive(matWoodDark, "convent_doors_shutters");
    const mbIron = grp.addPrimitive(matIron, "convent_balconies");
    const mbGlow = grp.addPrimitive(matAmberGlow, "convent_lanterns");

    const buildWing = (side) => {
      // Main two-story front gallery extending from tower outer edge (x = 13.3) to x = 39.6
      const wingCenterX = side * 26.45;
      const wingW = 26.3;

      // Ground-floor recessed cloister back wall (front faces +Z)
      mbWall.addBox(wingCenterX, 3.6, -4.6, wingW, 5.0, 2.8, shadeColor(colOchre, 0.88), { groundY: 1.1, aoStrength: 0.42 });
      // Side & rear convent quadrangle enclosing an authentic Franciscan patio
      mbWall.addBox(side * 37.6, 5.9, -18.2, 4.4, 9.6, 28.0, colOchre, { groundY: 1.1, aoStrength: 0.34 });
      mbWall.addBox(wingCenterX, 5.9, -30.2, wingW, 9.6, 4.2, colOchre, { groundY: 1.1, aoStrength: 0.34 });

      // Inner patio lush garden square & low stone fountain
      mbWall.addBox(side * 25.4, 1.24, -18.0, 18.0, 0.28, 17.5, colDarkTalavera, { groundY: 1.1, aoStrength: 0.30 });
      mbTrim.addRing(side * 25.4, 1.32, -18.0, 1.65, 2.05, 0.72, 16, colCream, { groundY: 1.1 });

      // Ground-floor arcaded front cloister loggia (6 open arches facing +Z!)
      const bays = 6;
      const bayW = wingW / bays;
      for (let i = 0; i < bays; i++) {
        const bx = side * (13.3 + (i + 0.5) * bayW);
        addArchBay(mbTrim, bx, 1.1, -1.65, bayW, bayW * 0.62, 3.25, 5.1, 0.72, colCream, {
          yaw: 0, segs: 10, trimColor: colOchre, trimWidth: 0.16, groundY: 1.1,
        });
        // Recessed arched wooden door on shadowed cloister wall
        mbWood.addBox(bx, 2.55, -3.12, 1.48, 2.9, 0.22, colDarkWood, { groundY: 1.1, aoStrength: 0.42 });
        mbGlow.addSphere(bx, 4.45, -2.65, 0.16, 0.22, 0.16, 6, 8, colAmber);
      }

      // Upper story wall spanning smoothly over the ground arcade
      mbWall.addBox(wingCenterX, 8.65, -2.95, wingW, 4.9, 3.6, colOchre, { groundY: 6.2, aoStrength: 0.30 });
      // Stringcourse & bold projecting roof cornice
      mbTrim.addBox(wingCenterX, 6.25, -1.18, wingW + 0.4, 0.38, 1.15, colCream, { groundY: 6.0, aoStrength: 0.24 });
      mbTrim.addBox(wingCenterX, 11.12, -1.08, wingW + 0.6, 0.42, 1.35, colCream, { groundY: 6.0, aoStrength: 0.22 });
      // Roofline terracotta ridge & cornice urns
      addPitchedRoof(mbRoof, wingCenterX, 11.3, -3.0, wingW + 0.4, 4.8, 1.65, true, colTerracotta, 11.0);
      addPitchedRoof(mbRoof, side * 37.6, 10.7, -16.8, 5.2, 23.0, 1.6, false, colTerracotta, 10.5);
      addPitchedRoof(mbRoof, wingCenterX, 10.7, -30.2, wingW + 0.4, 5.0, 1.6, true, colTerracotta, 10.5);
      // Rear convent shuttered windows (360-degree architectural finish)
      for (let i = 0; i < 4; i++) {
        const rx = side * (16.5 + i * 5.8);
        mbWood.addBox(rx, 8.2, -32.32, 1.25, 2.2, 0.16, colDarkWood, { groundY: 6.2 });
        mbTrim.addBox(rx, 9.42, -32.40, 1.62, 0.22, 0.28, colCream, { groundY: 6.2 });
      }

      // Upper story shuttered windows + wrought-iron Juliet balconies
      for (let i = 0; i < bays; i++) {
        const bx = side * (13.3 + (i + 0.5) * bayW);
        mbWood.addBox(bx, 8.55, -1.12, 1.28, 2.32, 0.18, colDarkWood, { groundY: 6.2, aoStrength: 0.34 });
        mbTrim.addBox(bx, 9.86, -0.98, 1.72, 0.24, 0.38, colCream, { groundY: 6.2, aoStrength: 0.22 });
        mbTrim.addBox(bx, 7.26, -0.82, 1.92, 0.18, 0.72, colCream, { groundY: 6.2, aoStrength: 0.24 });
        // Juliet balcony iron rail
        mbIron.addBox(bx, 7.82, -0.50, 1.80, 0.08, 0.08, colIron, { groundY: 6.2, aoStrength: 0.26 });
        for (let p = -3; p <= 3; p++) {
          mbIron.addCylinder(bx + p * 0.26, 7.34, -0.50, 0.025, 0.025, 0.48, 4, colIron);
        }
        // Urn finial above roof parapet
        addUrnFinial(mbTrim, bx, 11.34, -1.2, 0.44, colCream, 11.0);
      }

      // Slightly projecting outer end pavilion framing the grand atrium edges (z = -1.6 .. +3.2)
      const px = side * 37.6;
      mbWall.addBox(px, 6.2, 0.85, 5.4, 10.2, 5.2, colOchre, { groundY: 1.1, aoStrength: 0.34 });
      mbTrim.addBox(px, 6.25, 0.85, 5.9, 0.38, 5.7, colCream, { groundY: 6.0, aoStrength: 0.24 });
      mbTrim.addBox(px, 11.45, 0.85, 6.1, 0.44, 5.9, colCream, { groundY: 6.0, aoStrength: 0.22 });
      addPitchedRoof(mbRoof, px, 11.65, 0.85, 6.0, 5.8, 1.75, true, colTerracotta, 11.0);
      // Pavilion front arch & window
      addArchBay(mbTrim, px, 1.1, 3.35, 5.4, 2.6, 3.3, 5.0, 0.56, colCream, {
        segs: 10, trimColor: colOchre, trimWidth: 0.16, groundY: 1.1,
      });
      mbWood.addBox(px, 8.75, 3.45, 1.38, 2.4, 0.22, colDarkWood, { groundY: 6.2 });
    };

    buildWing(-1);
    buildWing(1);
    childNodes.push(scene.addNode({ name: "Convent_Cloister_Wings", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Atrium_Archway_And_Cross (triple-arch gateway + carved Cruz Atrial)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Atrium_Archway_And_Cross");
    const mbStone = grp.addPrimitive(matCanteraWarm, "gateway_cantera_smooth");
    const mbCarved = grp.addPrimitive(matCanteraCarved, "gateway_carved_arch");
    const mbIron = grp.addPrimitive(matIron, "gateway_iron_gates");
    const mbBronze = grp.addPrimitive(matBronze, "gateway_gilt_cross");

    // --- Triple-Arch Atrium Gateway centered at z = 30.6 m ---
    const gz = 30.6;
    // Wide taller central arch (span 5.2 m, height 8.6 m)
    addArchBay(mbCarved, 0, 0.54, gz, 8.6, 5.2, 4.4, 8.1, 1.35, colCream, {
      segs: 14, trimColor: colOchre, trimWidth: 0.26, groundY: 0.54,
    });
    // Flanking lower side arches
    for (const sx of [-1, 1]) {
      addArchBay(mbCarved, sx * 7.6, 0.54, gz, 6.6, 3.1, 3.2, 6.1, 1.18, colCream, {
        segs: 10, trimColor: colOchre, trimWidth: 0.20, groundY: 0.54,
      });
      // Outer rusticated piers framing gateway flanks
      mbCarved.addBox(sx * 11.15, 3.8, gz, 1.35, 6.5, 1.55, colOchre, { groundY: 0.54, aoStrength: 0.34 });
      mbStone.addBox(sx * 11.15, 7.15, gz, 1.62, 0.34, 1.82, colCream, { groundY: 0.54, aoStrength: 0.24 });
      addUrnFinial(mbStone, sx * 11.15, 7.32, gz, 0.85, colCream, 0.54);
      // Inner taller pilasters flanking central arch
      mbStone.addBox(sx * 4.25, 4.7, gz + 0.12, 1.05, 8.3, 1.62, colOchre, { groundY: 0.54, aoStrength: 0.30 });
      addUrnFinial(mbStone, sx * 4.25, 9.25, gz, 0.88, colCream, 0.54);
      // Curved wing parapet connecting central crest to outer arch cornice
      const wp = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        wp.push([sx * (4.5 + t * 3.8), 8.6 - t * 1.9 + Math.sin(t * Math.PI) * 0.35, gz]);
      }
      mbStone.addTube(wp, 0.26, 5, colCream, { groundY: 6.0 });

      // Swung-open wrought-iron gate leaves inside central arch
      const gx = sx * 2.35;
      const gYaw = sx * 0.82;
      mbIron.addBox(gx, 2.55, gz - 0.85, 2.15, 0.10, 0.10, colIron, { yaw: gYaw, groundY: 0.54 });
      mbIron.addBox(gx, 4.15, gz - 0.85, 2.15, 0.10, 0.10, colIron, { yaw: gYaw, groundY: 0.54 });
      for (let b = -4; b <= 4; b++) {
        const lx = gx + Math.cos(gYaw) * b * 0.24;
        const lz = gz - 0.85 - Math.sin(gYaw) * b * 0.24;
        mbIron.addCylinder(lx, 0.62, lz, 0.03, 0.03, 3.85, 4, colIron);
      }
    }
    // Central Baroque gateway crest pediment & iron cross
    mbStone.addBox(0, 8.85, gz, 9.2, 0.48, 1.72, colCream, { groundY: 8.0, aoStrength: 0.24 });
    mbCarved.addBox(0, 9.65, gz, 4.4, 1.25, 1.25, colOchre, { groundY: 8.0, aoStrength: 0.24 });
    mbStone.addBox(0, 10.42, gz, 4.9, 0.34, 1.48, colCream, { groundY: 8.0, aoStrength: 0.20 });
    mbBronze.addSphere(0, 9.65, gz + 0.66, 0.42, 0.52, 0.16, 6, 8, colGilt);
    addCrossFinial(mbIron, 0, 10.58, gz, 1.65, colIron);

    // --- Carved Stone Atrial Cross (Cruz Atrial) centered at (0, 0.54, 18.2) ---
    const cx = 0, cz = 18.2;
    mbCarved.addLathe(
      cx, 0.54, cz,
      [
        [2.65, 0.00], [2.65, 0.34],
        [2.10, 0.34], [2.10, 0.68],
        [1.55, 0.68], [1.55, 1.04],
        [1.06, 1.04], [1.06, 1.38],
        [0.00, 1.38],
      ],
      8,
      colOchre,
      { groundY: 0.54, aoStrength: 0.34 }
    );
    // Molded square plinth pedestal
    mbStone.addBox(cx, 2.55, cz, 1.28, 1.26, 1.28, colCream, { groundY: 1.92, aoStrength: 0.30 });
    mbCarved.addBox(cx, 3.26, cz, 1.54, 0.20, 1.54, colOchre, { groundY: 1.92, aoStrength: 0.24 });
    mbStone.addBox(cx, 3.44, cz, 1.32, 0.16, 1.32, colCream, { groundY: 1.92, aoStrength: 0.22 });
    // Tapered carved stone shaft of the Cruz Atrial
    mbCarved.addBox(cx, 6.08, cz, 0.52, 5.15, 0.46, colOchre, { groundY: 3.5, aoStrength: 0.26 });
    mbCarved.addBox(cx, 7.22, cz, 2.86, 0.48, 0.44, colOchre, { groundY: 3.5, aoStrength: 0.24 });
    // Trefoil carved cross ends
    for (const endPos of [[-1.56, 7.22, 0], [1.56, 7.22, 0], [0, 8.80, 0]]) {
      mbStone.addSphere(cx + endPos[0], endPos[1], cz + endPos[2], 0.28, 0.28, 0.26, 6, 8, colCream);
    }
    // Halo crown ring around cross arms
    {
      const halo = [];
      for (let i = 0; i <= 16; i++) {
        const a = (TAU * i) / 16;
        halo.push([cx + Math.cos(a) * 0.92, 7.22 + Math.sin(a) * 0.92, cz]);
      }
      mbBronze.addTube(halo, 0.055, 5, colGilt);
    }
    // 4 low stone corner bollards flanking the atrial cross plinth
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbStone.addLathe(
          cx + sx * 3.1, 0.54, cz + sz * 3.1,
          [[0.26, 0], [0.24, 0.22], [0.18, 0.88], [0.22, 0.98], [0.02, 1.18]],
          8,
          colCream,
          { groundY: 0.54, aoStrength: 0.30 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Atrium_Archway_And_Cross", mesh: grp.index }));
  }

  scene.addNode({
    name: entry.requiredParts[0],
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "roomies-wave2-swarm",
    glbFile: entry.glbFile,
    builderScript: "build_L18.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built", entry.glbFile, JSON.stringify(stats));
}

buildBasilicaZapopan();
