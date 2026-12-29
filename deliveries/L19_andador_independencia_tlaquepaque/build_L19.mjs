#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L19 — Andador Independencia Tlaquepaque
 * Project: gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..", "..");

function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function loadEntry(shardId) {
  const queuePath = path.join(REPO_ROOT, "WORK_QUEUE.json");
  const queue = JSON.parse(fs.readFileSync(queuePath, "utf8"));
  const found = (queue.shards || []).find((s) => s.id === shardId);
  if (!found) throw new Error(`Shard entry missing: ${shardId}`);
  return found;
}

/**
 * Add an oriented box where local +X faces outward along facade normal (normalX in {-1, +1}).
 */
function addWallBox(mb, wx, cy, cz, depthX, heightY, widthZ, rgba, opts = {}) {
  mb.addBox(wx, cy, cz, depthX, heightY, widthZ, rgba, opts);
}

/**
 * Add a semicircular stone arch with radial voussoirs and projecting keystone
 * facing along normalX (+1 for West row facing East, -1 for East row facing West).
 */
function addArchVoussoirs(mb, faceX, springY, centerZ, innerR, radialThickness, depthX, normalX, count, stoneCol, keyCol, opts = {}) {
  const outerR = innerR + radialThickness;
  const xBack = faceX - normalX * depthX * 0.5;
  const xFront = faceX + normalX * depthX * 0.5;
  const groundY = opts.groundY ?? 0.0;
  const aoStrength = opts.aoStrength ?? 0.34;
  const extraAO = opts.extraAO ?? 1.0;

  for (let i = 0; i < count; i++) {
    const isKey = i === Math.floor(count / 2);
    const a0 = (Math.PI * i) / count;
    const a1 = (Math.PI * (i + 1)) / count;
    const gap = 0.012;
    const t0 = a0 + gap;
    const t1 = a1 - gap;
    const ro = isKey ? outerR + 0.09 : outerR + (i % 2 === 0 ? 0.025 : 0.0);
    const xf = isKey ? xFront + normalX * 0.055 : xFront;
    const col = isKey ? keyCol : shadeColor(stoneCol, i % 2 === 0 ? 1.02 : 0.94);

    const p00 = [xBack, springY + innerR * Math.sin(t0), centerZ + innerR * Math.cos(t0)];
    const p10 = [xBack, springY + innerR * Math.sin(t1), centerZ + innerR * Math.cos(t1)];
    const p11 = [xBack, springY + ro * Math.sin(t1), centerZ + ro * Math.cos(t1)];
    const p01 = [xBack, springY + ro * Math.sin(t0), centerZ + ro * Math.cos(t0)];

    const q00 = [xf, springY + innerR * Math.sin(t0), centerZ + innerR * Math.cos(t0)];
    const q10 = [xf, springY + innerR * Math.sin(t1), centerZ + innerR * Math.cos(t1)];
    const q11 = [xf, springY + ro * Math.sin(t1), centerZ + ro * Math.cos(t1)];
    const q01 = [xf, springY + ro * Math.sin(t0), centerZ + ro * Math.cos(t0)];

    const fOpts = { groundY, aoStrength, extraAO, uvScale: 0.6 };
    if (normalX > 0) {
      mb.addFlatQuad(q00, q01, q11, q10, col, fOpts); // front +X
      mb.addFlatQuad(p10, p11, p01, p00, col, fOpts); // back -X
      mb.addFlatQuad(p00, q00, q10, p10, shadeColor(col, 0.78), fOpts); // intrados soffit
      mb.addFlatQuad(q01, p01, p11, q11, shadeColor(col, 1.04), fOpts); // extrados top
      mb.addFlatQuad(p00, p01, q01, q00, shadeColor(col, 0.88), fOpts);
      mb.addFlatQuad(q10, q11, p11, p10, shadeColor(col, 0.88), fOpts);
    } else {
      mb.addFlatQuad(q10, q11, q01, q00, col, fOpts); // front -X
      mb.addFlatQuad(p00, p01, p11, p10, col, fOpts); // back +X
      mb.addFlatQuad(p10, q10, q00, p00, shadeColor(col, 0.78), fOpts);
      mb.addFlatQuad(q11, p11, p01, q01, shadeColor(col, 1.04), fOpts);
      mb.addFlatQuad(q00, q01, p01, p00, shadeColor(col, 0.88), fOpts);
      mb.addFlatQuad(p10, p11, q11, q10, shadeColor(col, 0.88), fOpts);
    }
  }
}

function addOcta(mb, cx, cy, cz, rx, ry, rz, rgba, opts = {}) {
  const top = [cx, cy + ry, cz];
  const bot = [cx, cy - ry, cz];
  const px = [cx + rx, cy, cz];
  const nx = [cx - rx, cy, cz];
  const pz = [cx, cy, cz + rz];
  const nz = [cx, cy, cz - rz];
  const tris = [
    [top, pz, px], [top, px, nz], [top, nz, nx], [top, nx, pz],
    [bot, px, pz], [bot, nz, px], [bot, nx, nz], [bot, pz, nx],
  ];
  const groundY = opts.groundY ?? 0.0;
  const aoStrength = opts.aoStrength ?? 0.22;
  for (const [a, b, c] of tris) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nxx = uy * vz - uz * vy;
    let nyy = uz * vx - ux * vz;
    let nzz = ux * vy - uy * vx;
    const f = Math.max(0.45, Math.min(1.04, (nyy > 0.2 ? 1.03 : 0.84) - Math.max(0, 0.5 - (cy - groundY) * 0.2) * aoStrength));
    const i0 = mb.addVertex(a[0], a[1], a[2], nxx, nyy, nzz, 0, 0, shadeColor(rgba, f));
    const i1 = mb.addVertex(b[0], b[1], b[2], nxx, nyy, nzz, 1, 0, shadeColor(rgba, f));
    const i2 = mb.addVertex(c[0], c[1], c[2], nxx, nyy, nzz, 0.5, 1, shadeColor(rgba, f));
    mb.addTriangle(i0, i1, i2);
  }
}

/**
 * Add an authentic colonial barrel-tile eave overhang with projecting timber vigas.
 */
function addBarrelTileEave(mbTile, mbWood, edgeX, eaveY, zStart, zEnd, normalX, overhangX, pitchDrop, tileColA, tileColB, woodCol) {
  const spanZ = zEnd - zStart;
  const tileStep = 0.88;
  const count = Math.max(4, Math.floor(spanZ / tileStep));
  const stepZ = spanZ / count;

  // Sloped timber fascia deck beneath tiles
  const xIn = edgeX - normalX * 0.25;
  const xOut = edgeX + normalX * overhangX;
  const yHigh = eaveY + pitchDrop;
  const yLow = eaveY;
  const thick = 0.08;

  const p0 = [xIn, yHigh, zStart];
  const p1 = [xOut, yLow, zStart];
  const p2 = [xOut, yLow, zEnd];
  const p3 = [xIn, yHigh, zEnd];
  const b0 = [xIn, yHigh - thick, zStart];
  const b1 = [xOut, yLow - thick, zStart];
  const b2 = [xOut, yLow - thick, zEnd];
  const b3 = [xIn, yHigh - thick, zEnd];
  if (normalX > 0) {
    mbWood.addFlatQuad(p0, p3, p2, p1, shadeColor(woodCol, 0.85), { aoStrength: 0.35 });
    mbWood.addFlatQuad(b1, b2, b3, b0, shadeColor(woodCol, 0.62), { aoStrength: 0.40 });
    mbWood.addFlatQuad(p1, p2, b2, b1, shadeColor(woodCol, 0.78), { aoStrength: 0.35 });
  } else {
    mbWood.addFlatQuad(p1, p2, p3, p0, shadeColor(woodCol, 0.85), { aoStrength: 0.35 });
    mbWood.addFlatQuad(b0, b3, b2, b1, shadeColor(woodCol, 0.62), { aoStrength: 0.40 });
    mbWood.addFlatQuad(b1, b2, p2, p1, shadeColor(woodCol, 0.78), { aoStrength: 0.35 });
  }

  // Projecting carved timber vigas (rafter tails)
  const vigaStep = 1.85;
  const vigaCount = Math.max(3, Math.floor(spanZ / vigaStep));
  for (let i = 0; i <= vigaCount; i++) {
    const vz = zStart + 0.35 + ((spanZ - 0.7) * i) / vigaCount;
    mbWood.addBox(
      edgeX + normalX * (overhangX * 0.48),
      eaveY - 0.08,
      vz,
      overhangX + 0.28,
      0.14,
      0.13,
      shadeColor(woodCol, 0.80),
      { aoStrength: 0.35 }
    );
  }

  // Crisp alternating pitched terracotta barrel tile rows (teja de barro)
  for (let i = 0; i < count; i++) {
    const tz = zStart + (i + 0.5) * stepZ;
    const hw = stepZ * 0.34;
    const hRidge = 0.14;
    const col = i % 2 === 0 ? tileColA : tileColB;
    const xTip = xOut + normalX * 0.08;
    const aL = [xIn, yHigh + 0.01, tz - hw];
    const aC = [xIn, yHigh + hRidge, tz];
    const aR = [xIn, yHigh + 0.01, tz + hw];
    const bL = [xTip, yLow + 0.01, tz - hw];
    const bC = [xTip, yLow + hRidge, tz];
    const bR = [xTip, yLow + 0.01, tz + hw];
    if (normalX > 0) {
      mbTile.addFlatQuad(aL, aC, bC, bL, shadeColor(col, 1.04), { aoStrength: 0.22 });
      mbTile.addFlatQuad(aC, aR, bR, bC, shadeColor(col, 0.90), { aoStrength: 0.24 });
      const i0 = mbTile.addVertex(bL[0], bL[1], bL[2], 1, 0, 0, 0, 0, shadeColor(col, 0.72));
      const i1 = mbTile.addVertex(bR[0], bR[1], bR[2], 1, 0, 0, 1, 0, shadeColor(col, 0.72));
      const i2 = mbTile.addVertex(bC[0], bC[1], bC[2], 1, 0, 0, 0.5, 1, shadeColor(col, 0.72));
      mbTile.addTriangle(i0, i1, i2);
    } else {
      mbTile.addFlatQuad(bL, bC, aC, aL, shadeColor(col, 1.04), { aoStrength: 0.22 });
      mbTile.addFlatQuad(bC, bR, aR, aC, shadeColor(col, 0.90), { aoStrength: 0.24 });
      const i0 = mbTile.addVertex(bR[0], bR[1], bR[2], -1, 0, 0, 0, 0, shadeColor(col, 0.72));
      const i1 = mbTile.addVertex(bL[0], bL[1], bL[2], -1, 0, 0, 1, 0, shadeColor(col, 0.72));
      const i2 = mbTile.addVertex(bC[0], bC[1], bC[2], -1, 0, 0, 0.5, 1, shadeColor(col, 0.72));
      mbTile.addTriangle(i0, i1, i2);
    }
  }
}

/**
 * Add a wrought-iron colonial balcony with scrolled corbels and pickets.
 */
function addBalcony(mbStone, mbIron, wallX, floorY, centerZ, widthZ, depthX, normalX, stoneCol, ironCol) {
  const bx = wallX + normalX * (depthX * 0.5);
  addWallBox(mbStone, bx, floorY - 0.09, centerZ, depthX, 0.18, widthZ, stoneCol, { aoStrength: 0.30 });
  addWallBox(mbStone, bx + normalX * 0.03, floorY - 0.20, centerZ, depthX * 0.90, 0.08, widthZ * 0.96, shadeColor(stoneCol, 0.88), { aoStrength: 0.34 });

  const corbelZs = [centerZ - widthZ * 0.38, centerZ + widthZ * 0.38];
  for (const cz of corbelZs) {
    mbStone.addBox(wallX + normalX * (depthX * 0.42), floorY - 0.34, cz, depthX * 0.78, 0.20, 0.20, shadeColor(stoneCol, 0.90), { aoStrength: 0.36 });
    mbStone.addBox(wallX + normalX * (depthX * 0.26), floorY - 0.52, cz, depthX * 0.46, 0.20, 0.17, shadeColor(stoneCol, 0.85), { aoStrength: 0.38 });
  }

  const railH = 1.02;
  const xFront = wallX + normalX * (depthX - 0.05);
  const z0 = centerZ - widthZ * 0.47;
  const z1 = centerZ + widthZ * 0.47;
  for (const ry of [floorY + 0.12, floorY + railH - 0.15, floorY + railH]) {
    mbIron.addTube(
      [
        [wallX + normalX * 0.02, ry, z0],
        [xFront, ry, z0],
        [xFront, ry, z1],
        [wallX + normalX * 0.02, ry, z1],
      ],
      ry === floorY + railH ? 0.032 : 0.022,
      3,
      ironCol,
      { aoStrength: 0.26 }
    );
  }

  const picketCount = Math.max(5, Math.round(widthZ / 0.42));
  for (let i = 0; i <= picketCount; i++) {
    const pz = z0 + ((z1 - z0) * i) / picketCount;
    mbIron.addBox(xFront, floorY + railH * 0.5, pz, 0.032, railH - 0.06, 0.032, ironCol, { aoStrength: 0.26 });
    if (i > 0 && i < picketCount && i % 2 === 0) {
      mbIron.addBox(xFront, floorY + railH - 0.075, pz, 0.03, 0.09, 0.09, ironCol, { yaw: 0.0 });
    }
  }
  for (const sz of [z0, z1]) {
    mbIron.addBox(wallX + normalX * (depthX * 0.5), floorY + railH * 0.5, sz, 0.032, railH - 0.06, 0.032, ironCol, { aoStrength: 0.26 });
  }
}

/**
 * Add colonial bracketed wall lantern (farol) with warm amber glass core.
 */
function addWallLantern(mbIron, mbGlow, wallX, mountY, cz, normalX, ironCol, amberCol) {
  const lx = wallX + normalX * 0.56;
  mbIron.addTube(
    [
      [wallX, mountY + 0.24, cz],
      [wallX + normalX * 0.28, mountY + 0.30, cz],
      [lx, mountY + 0.14, cz],
    ],
    0.025,
    3,
    ironCol
  );
  mbIron.addTube(
    [
      [wallX, mountY - 0.20, cz],
      [wallX + normalX * 0.22, mountY - 0.04, cz],
      [wallX + normalX * 0.34, mountY + 0.22, cz],
    ],
    0.02,
    3,
    ironCol
  );
  mbIron.addLathe(
    lx, mountY - 0.28, cz,
    [[0.02, 0.0], [0.14, 0.08], [0.11, 0.12]],
    5, ironCol
  );
  mbGlow.addCylinder(lx, mountY - 0.16, cz, 0.095, 0.145, 0.30, 5, amberCol, { aoStrength: 0.04 });
  mbIron.addLathe(
    lx, mountY + 0.14, cz,
    [[0.20, 0.0], [0.09, 0.10], [0.015, 0.22]],
    5, ironCol
  );
}

/**
 * Build one complete row of colonial Tlaquepaque gallery townhomes (6 distinct buildings).
 */
function buildColonialRow(scene, grp, mats, palette, normalX, seed) {
  const rng = makeRng(seed);
  const mbStucco = grp.addPrimitive(mats.stucco, `stucco_${normalX > 0 ? "w" : "e"}`);
  const mbCantera = grp.addPrimitive(mats.cantera, `cantera_${normalX > 0 ? "w" : "e"}`);
  const mbTile = grp.addPrimitive(mats.terracotta, `tiles_${normalX > 0 ? "w" : "e"}`);
  const mbWood = grp.addPrimitive(mats.wood, `wood_${normalX > 0 ? "w" : "e"}`);
  const mbIron = grp.addPrimitive(mats.iron, `iron_${normalX > 0 ? "w" : "e"}`);
  const mbGlow = grp.addPrimitive(mats.amberGlow, `glow_${normalX > 0 ? "w" : "e"}`);
  const mbGlass = grp.addPrimitive(mats.darkGlass, `glass_${normalX > 0 ? "w" : "e"}`);

  const backEdgeX = normalX > 0 ? -13.75 : 13.75;
  const lotBounds = [-59.0, -39.5, -20.5, 0.0, 19.5, 39.2, 59.0];
  const colorOrder = normalX > 0
    ? [palette.terracotta, palette.ochre, palette.cream, palette.tangerine, palette.sienna, palette.sage]
    : [palette.sage, palette.tangerine, palette.sienna, palette.cream, palette.terracotta, palette.ochre];
  const heights = normalX > 0
    ? [9.6, 10.4, 11.1, 9.4, 10.6, 9.9]
    : [10.2, 9.5, 10.5, 11.2, 9.8, 10.3];

  for (let b = 0; b < 6; b++) {
    const z0 = lotBounds[b] + 0.08;
    const z1 = lotBounds[b + 1] - 0.08;
    const spanZ = z1 - z0;
    const zMid = (z0 + z1) * 0.5;
    const frontX = normalX > 0
      ? -8.25 + (b % 2 === 0 ? 0.0 : -0.45)
      : 8.25 + (b % 2 === 0 ? 0.0 : 0.45);
    const bodyDepth = Math.abs(frontX - backEdgeX);
    const bodyCx = (frontX + backEdgeX) * 0.5;
    const totalH = heights[b];
    const wallCol = colorOrder[b];
    const stoneCol = shadeColor(palette.cantera, 0.94 + (rng() - 0.5) * 0.08);
    const stoneKey = shadeColor(palette.canteraLight, 1.0);
    const groundY = 0.16;
    const groundFloorTop = 4.75;

    // Main recessed gallery rear core + upper facade wall
    const galleryRecessX = frontX - normalX * 1.45;
    const coreDepth = Math.abs(galleryRecessX - backEdgeX);
    const coreCx = (galleryRecessX + backEdgeX) * 0.5;
    addWallBox(mbStucco, coreCx, (groundFloorTop + groundY) * 0.5, zMid, coreDepth, groundFloorTop - groundY, spanZ, shadeColor(wallCol, 0.88), { groundY: 0.0, aoStrength: 0.36 });

    for (const pz of [z0 + 0.25, z1 - 0.25]) {
      addWallBox(mbStucco, bodyCx, (groundFloorTop + groundY) * 0.5, pz, bodyDepth, groundFloorTop - groundY, 0.5, shadeColor(wallCol, 0.92), { groundY: 0.0, aoStrength: 0.36 });
    }

    const upperH = totalH - groundFloorTop;
    addWallBox(mbStucco, bodyCx, groundFloorTop + upperH * 0.5, zMid, bodyDepth, upperH, spanZ, wallCol, { groundY: 0.0, aoStrength: 0.28 });

    addWallBox(mbCantera, galleryRecessX + normalX * 0.06, groundY + 0.45, zMid, 0.14, 0.90, spanZ, shadeColor(stoneCol, 0.86), { groundY: 0.0, aoStrength: 0.38 });

    const bayCount = b === 2 || b === 3 ? 4 : 3;
    const bayStep = (spanZ - 0.8) / bayCount;
    const pierW = 0.68;
    const archR = (bayStep - pierW) * 0.48;
    const springY = 2.95;

    for (let i = 0; i <= bayCount; i++) {
      const pz = z0 + 0.4 + i * bayStep;
      addWallBox(mbCantera, frontX - normalX * 0.28, groundY + 0.38, pz, 0.72, 0.76, pierW + 0.14, shadeColor(stoneCol, 0.90), { groundY: 0.0, aoStrength: 0.38 });
      addWallBox(mbCantera, frontX - normalX * 0.28, 1.92, pz, 0.60, 2.04, pierW, stoneCol, { groundY: 0.0, aoStrength: 0.34 });
      addWallBox(mbCantera, frontX - normalX * 0.28, springY + 0.04, pz, 0.76, 0.22, pierW + 0.20, stoneKey, { groundY: 0.0, aoStrength: 0.26 });
      addWallBox(mbStucco, frontX - normalX * 0.25, 3.88, pz, 0.56, 1.68, pierW + 0.06, wallCol, { groundY: 0.0, aoStrength: 0.28 });

      if (i < bayCount) {
        const bz = pz + bayStep * 0.5;
        addArchVoussoirs(mbCantera, frontX - normalX * 0.26, springY, bz, archR, 0.32, 0.64, normalX, 7, stoneCol, stoneKey, { groundY: 0.0, aoStrength: 0.30 });
        const archTop = springY + archR + 0.26;
        const beamH = Math.max(0.24, groundFloorTop - archTop);
        addWallBox(mbStucco, frontX - normalX * 0.28, archTop + beamH * 0.5, bz, 0.56, beamH, bayStep - pierW * 0.3, wallCol, { groundY: 0.0, aoStrength: 0.26 });

        // Solid triangular spandrel corner cheeks closing curved gaps above arch shoulders
        const rSpand = archR + 0.22;
        const spandSegs = 6;
        const xfS = frontX + normalX * 0.01;
        const xbS = frontX - normalX * 0.54;
        for (let s = 0; s < spandSegs; s++) {
          const a0 = (Math.PI * s) / spandSegs;
          const a1 = (Math.PI * (s + 1)) / spandSegs;
          const zA0 = bz + rSpand * Math.cos(a0);
          const yA0 = springY + rSpand * Math.sin(a0);
          const zA1 = bz + rSpand * Math.cos(a1);
          const yA1 = springY + rSpand * Math.sin(a1);
          const yTopS = groundFloorTop - 0.14;
          if (yA0 < yTopS || yA1 < yTopS) {
            const p0 = [xfS, Math.min(yA0, yTopS), zA0];
            const p1 = [xfS, Math.min(yA1, yTopS), zA1];
            const p2 = [xfS, yTopS, zA1];
            const p3 = [xfS, yTopS, zA0];
            const q0 = [xbS, Math.min(yA0, yTopS), zA0];
            const q1 = [xbS, Math.min(yA1, yTopS), zA1];
            const q2 = [xbS, yTopS, zA1];
            const q3 = [xbS, yTopS, zA0];
            if (normalX > 0) {
              mbStucco.addFlatQuad(p0, p3, p2, p1, wallCol, { groundY: 0.0, aoStrength: 0.28 });
              mbStucco.addFlatQuad(q1, q2, q3, q0, shadeColor(wallCol, 0.88), { groundY: 0.0, aoStrength: 0.34 });
            } else {
              mbStucco.addFlatQuad(p1, p2, p3, p0, wallCol, { groundY: 0.0, aoStrength: 0.28 });
              mbStucco.addFlatQuad(q0, q3, q2, q1, shadeColor(wallCol, 0.88), { groundY: 0.0, aoStrength: 0.34 });
            }
          }
        }

        const doorW = Math.min(2.1, archR * 1.15);
        const doorX = galleryRecessX + normalX * 0.08;
        addWallBox(mbCantera, doorX, 1.78, bz, 0.14, 3.20, doorW + 0.34, shadeColor(stoneCol, 0.90), { groundY: 0.0, aoStrength: 0.36 });
        if (i % 2 === 0) {
          addWallBox(mbWood, doorX + normalX * 0.04, 1.64, bz, 0.08, 2.90, doorW, palette.woodDark, { aoStrength: 0.34 });
          for (const side of [-1, 1]) {
            addWallBox(mbWood, doorX + normalX * 0.09, 1.56, bz + side * doorW * 0.24, 0.05, 1.85, doorW * 0.36, shadeColor(palette.woodMid, 0.92));
            addOcta(mbIron, doorX + normalX * 0.13, 1.38, bz + side * 0.14, 0.04, 0.06, 0.04, palette.bronze);
          }
          addWallBox(mbGlow, doorX + normalX * 0.06, 2.98, bz, 0.06, 0.38, doorW * 0.88, palette.amber, { aoStrength: 0.05 });
        } else {
          addWallBox(mbGlow, doorX + normalX * 0.05, 1.92, bz, 0.06, 1.88, doorW * 0.90, shadeColor(palette.amber, 0.90), { aoStrength: 0.06 });
          addWallBox(mbWood, doorX + normalX * 0.10, 1.92, bz, 0.06, 1.94, 0.09, palette.woodDark);
          addWallBox(mbWood, doorX + normalX * 0.10, 1.92, bz, 0.06, 0.08, doorW * 0.92, palette.woodDark);
          addWallBox(mbCantera, doorX + normalX * 0.12, 0.92, bz, 0.22, 0.14, doorW + 0.38, stoneKey);
        }

        if (i === 1) {
          addWallLantern(mbIron, mbGlow, frontX + normalX * 0.04, 3.60, pz, normalX, palette.iron, palette.amber);
        }
      }
    }

    addWallBox(mbCantera, frontX + normalX * 0.16, groundFloorTop, zMid, 0.52, 0.24, spanZ + 0.06, stoneKey, { aoStrength: 0.24 });
    addWallBox(mbCantera, frontX + normalX * 0.08, groundFloorTop - 0.17, zMid, 0.34, 0.12, spanZ + 0.04, shadeColor(stoneCol, 0.86), { aoStrength: 0.30 });

    const winCount = bayCount;
    const winStep = (spanZ - 1.4) / winCount;
    for (let i = 0; i < winCount; i++) {
      const wz = z0 + 0.7 + (i + 0.5) * winStep;
      const winW = 1.56;
      const winH = Math.min(2.85, upperH - 1.8);
      const winBaseY = groundFloorTop + 0.26;
      const winCy = winBaseY + winH * 0.5;

      addWallBox(mbCantera, frontX + normalX * 0.04, winCy, wz - winW * 0.5 - 0.11, 0.16, winH + 0.14, 0.22, stoneKey);
      addWallBox(mbCantera, frontX + normalX * 0.04, winCy, wz + winW * 0.5 + 0.11, 0.16, winH + 0.14, 0.22, stoneKey);
      addWallBox(mbCantera, frontX + normalX * 0.10, winBaseY + winH + 0.14, wz, 0.28, 0.22, winW + 0.60, stoneKey);
      addWallBox(mbCantera, frontX + normalX * 0.13, winBaseY + winH + 0.30, wz, 0.22, 0.13, winW * 0.76, shadeColor(stoneKey, 0.94));
      if (i % 2 === 0) {
        addOcta(mbCantera, frontX + normalX * 0.14, winBaseY + winH + 0.45, wz, 0.09, 0.12, 0.12, stoneKey);
      }

      if ((i + b) % 2 === 0) {
        addWallBox(mbGlow, frontX - normalX * 0.02, winCy, wz, 0.06, winH - 0.1, winW - 0.1, shadeColor(palette.amber, 0.78), { aoStrength: 0.08 });
      } else {
        addWallBox(mbGlass, frontX - normalX * 0.02, winCy, wz, 0.06, winH - 0.1, winW - 0.1, palette.darkGlass, { aoStrength: 0.22 });
      }
      for (const s of [-1, 1]) {
        const shutterCol = b % 3 === 0 ? palette.sageDark : palette.woodMid;
        addWallBox(mbWood, frontX + normalX * 0.06, winCy, wz + s * (winW * 0.5 + 0.34), 0.06, winH - 0.08, 0.36, shutterCol);
      }
      addWallBox(mbWood, frontX + normalX * 0.03, winCy, wz, 0.06, winH, 0.08, palette.woodDark);
      addWallBox(mbWood, frontX + normalX * 0.03, winBaseY + winH * 0.62, wz, 0.06, 0.08, winW, palette.woodDark);

      addBalcony(mbCantera, mbIron, frontX, winBaseY + 0.02, wz, winW + 1.00, 0.86, normalX, stoneKey, palette.iron);
    }

    for (const pz of [z0 + 0.22, z1 - 0.22]) {
      addWallBox(mbCantera, frontX + normalX * 0.05, groundFloorTop + upperH * 0.5, pz, 0.16, upperH, 0.44, shadeColor(stoneCol, 0.94));
    }

    const eaveY = totalH - 0.48;
    addBarrelTileEave(
      mbTile,
      mbWood,
      frontX,
      eaveY,
      z0 + 0.10,
      z1 - 0.10,
      normalX,
      1.02,
      0.66,
      palette.tileA,
      palette.tileB,
      palette.woodMid
    );

    const rLowX = frontX - normalX * 0.1;
    const rHighX = backEdgeX;
    const rLowY = eaveY + 0.66;
    const rHighY = eaveY + 1.85;
    if (normalX > 0) {
      mbTile.addFlatQuad([rHighX, rHighY, z0], [rHighX, rHighY, z1], [rLowX, rLowY, z1], [rLowX, rLowY, z0], palette.tileB, { aoStrength: 0.20, uvScale: 0.45 });
    } else {
      mbTile.addFlatQuad([rLowX, rLowY, z0], [rLowX, rLowY, z1], [rHighX, rHighY, z1], [rHighX, rHighY, z0], palette.tileB, { aoStrength: 0.20, uvScale: 0.45 });
    }
    // Back roof parapet & architectural trim molding for finished 360 aerial orbits
    addWallBox(mbCantera, backEdgeX, rHighY - 0.10, zMid, 0.42, 0.34, spanZ, stoneCol, { aoStrength: 0.22 });
    addWallBox(mbCantera, backEdgeX - normalX * 0.08, groundFloorTop, zMid, 0.24, 0.20, spanZ, stoneCol, { aoStrength: 0.24 });
    addWallBox(mbStucco, backEdgeX - normalX * 0.10, (rHighY + totalH) * 0.5 - 0.3, zMid, 0.24, Math.max(0.4, rHighY - totalH + 0.6), spanZ, shadeColor(wallCol, 0.90), { aoStrength: 0.26 });

    if (b === 2 || b === 3 || b === 4) {
      const crestH = b === 2 || b === 3 ? 1.15 : 0.72;
      addWallBox(mbCantera, frontX - normalX * 0.18, totalH + 0.22, zMid, 0.40, 0.52, spanZ * 0.78, stoneCol, { aoStrength: 0.22 });
      addWallBox(mbStucco, frontX - normalX * 0.18, totalH + 0.22 + crestH * 0.5, zMid, 0.34, crestH, spanZ * 0.34, wallCol, { aoStrength: 0.20 });
      addWallBox(mbCantera, frontX - normalX * 0.18, totalH + 0.28 + crestH, zMid, 0.46, 0.18, spanZ * 0.38, stoneKey, { aoStrength: 0.18 });
      for (const uz of [zMid - spanZ * 0.21, zMid + spanZ * 0.21]) {
        mbCantera.addLathe(
          frontX - normalX * 0.18, totalH + 0.48, uz,
          [[0.16, 0.0], [0.10, 0.10], [0.22, 0.26], [0.16, 0.42], [0.02, 0.58]],
          6, stoneKey, { aoStrength: 0.18 }
        );
      }
      if (b === 2 || b === 3) {
        addOcta(mbCantera, frontX - normalX * 0.18, totalH + 0.58 + crestH, zMid, 0.18, 0.24, 0.24, stoneKey);
        mbIron.addCylinder(frontX - normalX * 0.18, totalH + 0.72 + crestH, zMid, 0.028, 0.022, 0.62, 4, palette.bronze);
        mbIron.addBox(frontX - normalX * 0.18, totalH + 1.15 + crestH, zMid, 0.055, 0.055, 0.40, palette.bronze);
      }
    }
  }
}

function buildL19() {
  const entry = loadEntry("L19");
  const scene = new GltfSceneBuilder("L19_Andador_Independencia_Tlaquepaque");

  const mats = {
    cobble: scene.addMaterial("Adoquin_Cantera_Tlaquepaque", { metallicFactor: 0.02, roughnessFactor: 0.88 }),
    stucco: scene.addMaterial("Estuco_Colonial_Tlaquepaque", { metallicFactor: 0.01, roughnessFactor: 0.86 }),
    cantera: scene.addMaterial("Cantera_Labrada_Calida", { metallicFactor: 0.02, roughnessFactor: 0.80 }),
    terracotta: scene.addMaterial("Barro_Terracota_Tejas", { metallicFactor: 0.02, roughnessFactor: 0.76 }),
    wood: scene.addMaterial("Cedro_Colonial_Tablas", { metallicFactor: 0.02, roughnessFactor: 0.72 }),
    iron: scene.addMaterial("Hierro_Forjado_Artesanal", { metallicFactor: 0.72, roughnessFactor: 0.42 }),
    bronze: scene.addMaterial("Bronce_Patina_Bancas", { metallicFactor: 0.82, roughnessFactor: 0.34 }),
    foliage: scene.addMaterial("Follaje_Bougainvillea_Agave", { metallicFactor: 0.02, roughnessFactor: 0.78 }),
    papel: scene.addMaterial("Papel_Picado_Fiesta", { metallicFactor: 0.0, roughnessFactor: 0.75, doubleSided: true }),
    darkGlass: scene.addMaterial("Cristal_Ventana_Calida", { metallicFactor: 0.25, roughnessFactor: 0.18 }),
    amberGlow: scene.addMaterial("Luz_Farol_Ambar_Calido", {
      baseColorFactor: [1.0, 0.88, 0.60, 1.0],
      metallicFactor: 0.0,
      roughnessFactor: 0.24,
      emissiveFactor: [0.95, 0.54, 0.14],
    }),
  };

  const palette = {
    tangerine: hexToLinear("#D96B27"),
    terracotta: hexToLinear("#C84B31"),
    ochre: hexToLinear("#E6B44C"),
    sienna: hexToLinear("#8F4A32"),
    sage: hexToLinear("#4F6D4A"),
    sageDark: hexToLinear("#364D34"),
    cream: hexToLinear("#F4E5CE"),
    cantera: hexToLinear("#D7BE9B"),
    canteraLight: hexToLinear("#E8D6BC"),
    cobbleA: hexToLinear("#9D8B78"),
    cobbleB: hexToLinear("#8A7765"),
    cobbleC: hexToLinear("#B49E84"),
    sidewalk: hexToLinear("#CBB69A"),
    tileA: hexToLinear("#B85232"),
    tileB: hexToLinear("#9A4128"),
    woodDark: hexToLinear("#422A1B"),
    woodMid: hexToLinear("#6B4228"),
    iron: hexToLinear("#2C2927"),
    bronze: hexToLinear("#9C7038"),
    darkGlass: hexToLinear("#352E28"),
    amber: hexToLinear("#FFB74D"),
    marigold: hexToLinear("#F2A922"),
    soil: hexToLinear("#3E2D22"),
    leafA: hexToLinear("#3D6E3E"),
    leafB: hexToLinear("#568249"),
  };

  const childNodeIndices = [];

  // -------------------------------------------------------------------------
  // 1. Cobblestone Pedestrian Corridor (grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cobblestone_Pedestrian_Corridor");
    const mbCobble = grp.addPrimitive(mats.cobble, "corridor_cobblestone");
    const mbStone = grp.addPrimitive(mats.cantera, "corridor_inlays_curbs");
    const mbIron = grp.addPrimitive(mats.iron, "corridor_drain_grates");

    // Master continuous slab seated at Y = 0.000 (top at Y = 0.08 m)
    mbCobble.addBox(0, 0.04, 0, 27.6, 0.08, 119.2, palette.cobbleB, { groundY: 0.0, aoStrength: 0.16, uvScale: 0.35 });

    // Raised West & East portico sidewalks (Y = 0.00 .. 0.18 m)
    for (const side of [-1, 1]) {
      mbStone.addBox(side * 10.6, 0.09, 0, 6.4, 0.18, 119.2, palette.sidewalk, { groundY: 0.0, aoStrength: 0.22, uvScale: 0.4 });
      // Beveled granite curbstone blocks along X = +-7.35
      for (let z = -56.0; z <= 56.0; z += 8.0) {
        mbStone.addBox(side * 7.36, 0.10, z, 0.28, 0.20, 7.88, shadeColor(palette.cantera, z % 16 === 0 ? 0.96 : 0.89), { groundY: 0.0, aoStrength: 0.24 });
      }
      // Drainage runnel & slotted iron catch grates along X = +-6.65
      mbStone.addBox(side * 6.65, 0.085, 0, 0.62, 0.02, 118.4, shadeColor(palette.cobbleA, 0.72), { groundY: 0.0, aoStrength: 0.28 });
      for (let z = -48.0; z <= 48.0; z += 24.0) {
        mbIron.addBox(side * 6.65, 0.095, z, 0.48, 0.022, 1.4, palette.iron, { aoStrength: 0.28 });
        for (let bar = -0.48; bar <= 0.48; bar += 0.24) {
          mbIron.addBox(side * 6.65, 0.108, z + bar, 0.44, 0.016, 0.055, shadeColor(palette.bronze, 0.55));
        }
      }
    }

    // Subtle patterned stone pavers across central promenade
    const rng = makeRng(19019);
    for (let z = -54.0; z <= 54.0; z += 6.0) {
      const bandCol = Math.abs(z) % 12 < 2 ? palette.cobbleC : palette.cobbleA;
      mbCobble.addBox(0, 0.086, z, 12.2, 0.018, 5.75, shadeColor(bandCol, 0.95 + (rng() - 0.5) * 0.08), { groundY: 0.0, aoStrength: 0.14 });
      mbStone.addBox(0, 0.096, z, 1.25, 0.016, 1.25, shadeColor(palette.cream, 0.88), { yaw: Math.PI / 4, aoStrength: 0.12 });
    }

    // Three circular Tlaquepaque rosette stone medallions at Z = -36, 0, +36
    for (const mz of [-36.0, 0.0, 36.0]) {
      const outerR = mz === 0.0 ? 4.4 : 3.2;
      mbStone.addCylinder(0, 0.08, mz, outerR, outerR, 0.032, 20, palette.canteraLight, { aoStrength: 0.15 });
      mbStone.addRing(0, 0.10, mz, outerR * 0.72, outerR * 0.92, 0.025, 20, palette.terracotta, { aoStrength: 0.16 });
      mbStone.addRing(0, 0.105, mz, outerR * 0.36, outerR * 0.56, 0.025, 16, palette.ochre, { aoStrength: 0.14 });
      mbStone.addCylinder(0, 0.10, mz, outerR * 0.24, outerR * 0.24, 0.030, 12, palette.sienna, { aoStrength: 0.14 });
    }

    // Ceremonial North & South pedestrian entrance bollards
    for (const sz of [-58.4, 58.4]) {
      for (const bx of [-5.2, -2.6, 0.0, 2.6, 5.2]) {
        mbStone.addLathe(
          bx, 0.08, sz,
          [[0.22, 0.0], [0.20, 0.12], [0.16, 0.72], [0.19, 0.78], [0.14, 0.86], [0.02, 0.98]],
          8, shadeColor(palette.cantera, 0.94), { aoStrength: 0.28 }
        );
        mbIron.addRing(bx, 0.72, sz, 0.15, 0.195, 0.055, 8, palette.bronze);
      }
    }

    childNodeIndices.push(scene.addNode({ name: "Cobblestone_Pedestrian_Corridor", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. West Colonial Gallery Facade Row
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Colonial_Facade_West_Row");
    buildColonialRow(scene, grp, mats, palette, 1.0, 19101);
    childNodeIndices.push(scene.addNode({ name: "Colonial_Facade_West_Row", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. East Colonial Gallery Facade Row
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Colonial_Facade_East_Row");
    buildColonialRow(scene, grp, mats, palette, -1.0, 19202);
    childNodeIndices.push(scene.addNode({ name: "Colonial_Facade_East_Row", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Overhead Festive Papel Picado Garlands & Warm String Bulbs
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Papel_Picado_Overhead_Garlands");
    const mbCord = grp.addPrimitive(mats.iron, "garland_cords");
    const mbFlag = grp.addPrimitive(mats.papel, "papel_picado_banners");
    const mbBulb = grp.addPrimitive(mats.amberGlow, "garland_string_bulbs");

    const fiestaCols = [
      palette.marigold,
      palette.tangerine,
      palette.terracotta,
      palette.cream,
      palette.sage,
      palette.ochre,
    ];

    const addGarland = (zW, yW, zE, yE, sag, colorShift, addBulbs) => {
      const xW = -8.25;
      const xE = 8.25;
      const segs = 10;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const x = xW + (xE - xW) * t;
        const z = zW + (zE - zW) * t;
        const baseY = yW + (yE - yW) * t;
        const y = baseY - sag * 4.0 * t * (1.0 - t);
        pts.push([x, y, z]);
      }
      mbCord.addTube(pts, 0.022, 3, palette.iron, { aoStrength: 0.14 });

      addOcta(mbCord, xW, yW, zW, 0.08, 0.08, 0.08, palette.bronze);
      addOcta(mbCord, xE, yE, zE, 0.08, 0.08, 0.08, palette.bronze);

      const flags = 14;
      for (let f = 0; f < flags; f++) {
        const t = (f + 0.5) / flags;
        const x = xW + (xE - xW) * t;
        const z = zW + (zE - zW) * t;
        const yTop = yW + (yE - yW) * t - sag * 4.0 * t * (1.0 - t) - 0.03;
        const dirX = xE - xW;
        const dirZ = zE - zW;
        const lenXZ = Math.hypot(dirX, dirZ) || 1;
        const tx = (dirX / lenXZ) * 0.36;
        const tz = (dirZ / lenXZ) * 0.36;
        const swayZ = (f % 2 === 0 ? 1 : -1) * 0.09;
        const fH = 0.60;
        const col = fiestaCols[(f + colorShift) % fiestaCols.length];

        const pTL = [x - tx, yTop, z - tz];
        const pTR = [x + tx, yTop, z + tz];
        const pML = [x - tx * 0.96, yTop - fH * 0.72, z - tz * 0.96 + swayZ * 0.6];
        const pMR = [x + tx * 0.96, yTop - fH * 0.72, z + tz * 0.96 + swayZ * 0.6];
        const pBM = [x, yTop - fH * 0.88, z + swayZ];
        const pBL = [x - tx * 0.55, yTop - fH, z - tz * 0.55 + swayZ];
        const pBR = [x + tx * 0.55, yTop - fH, z + tz * 0.55 + swayZ];

        const fOpts = { aoStrength: 0.08, groundY: 4.0 };
        mbFlag.addFlatQuad(pTL, pTR, pMR, pML, col, fOpts);
        mbFlag.addFlatQuad(pML, pBM, pBL, [x - tx * 0.84, yTop - fH * 0.85, z - tz * 0.84 + swayZ * 0.85], shadeColor(col, 0.90), fOpts);
        mbFlag.addFlatQuad(pBM, pMR, [x + tx * 0.84, yTop - fH * 0.85, z + tz * 0.84 + swayZ * 0.85], pBR, shadeColor(col, 0.90), fOpts);

        const dCol = shadeColor(palette.cream, 0.92);
        const mx = x;
        const my = yTop - fH * 0.36;
        const mz = z + swayZ * 0.3 + 0.015;
        mbFlag.addFlatQuad(
          [mx, my + 0.11, mz],
          [mx + tx * 0.36, my, mz + tz * 0.36],
          [mx, my - 0.11, mz],
          [mx - tx * 0.36, my, mz - tz * 0.36],
          dCol,
          fOpts
        );

        if (addBulbs && f % 2 === 1) {
          addOcta(mbBulb, x, yTop - 0.02, z, 0.055, 0.070, 0.055, palette.amber, { aoStrength: 0.02 });
        }
      }
    };

    const garlandZs = [-52, -44, -36, -28, -20, -12, -5, 5, 12, 20, 28, 36, 44, 52];
    garlandZs.forEach((gz, idx) => {
      const yW = 8.1 + (idx % 3) * 0.42;
      const yE = 8.2 + ((idx + 1) % 3) * 0.42;
      const sag = 1.55 + (idx % 2) * 0.38;
      addGarland(gz, yW, gz + (idx % 2 === 0 ? 1.5 : -1.5), yE, sag, idx, idx % 2 === 0);
    });
    addGarland(-7.0, 9.1, 7.0, 9.0, 1.95, 1, true);
    addGarland(7.0, 9.2, -7.0, 9.1, 1.95, 4, true);

    childNodeIndices.push(scene.addNode({ name: "Papel_Picado_Overhead_Garlands", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Terracotta Clay Planters, Sculptural Bronze Benches & Farol Standards
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Clay_Planters_And_Benches");
    const mbClay = grp.addPrimitive(mats.terracotta, "terracotta_planters");
    const mbLeaf = grp.addPrimitive(mats.foliage, "planter_foliage");
    const mbBloom = grp.addPrimitive(mats.stucco, "planter_blossoms");
    const mbBronze = grp.addPrimitive(mats.bronze, "bronze_bench_frames");
    const mbWood = grp.addPrimitive(mats.wood, "bench_hardwood_slats");
    const mbIron = grp.addPrimitive(mats.iron, "lamp_standards_iron");
    const mbGlow = grp.addPrimitive(mats.amberGlow, "lamp_standards_glow");

    const rng = makeRng(19555);

    // 14 large sculpted Tlaquepaque terracotta urn planters lining corridor
    const planterZs = [-50, -34, -18, -3, 12, 28, 46];
    for (const side of [-1, 1]) {
      for (let i = 0; i < planterZs.length; i++) {
        const px = side * 5.75;
        const pz = planterZs[i] + (side > 0 ? 3.2 : 0.0);
        mbClay.addLathe(
          px, 0.08, pz,
          [
            [0.38, 0.00],
            [0.42, 0.12],
            [0.36, 0.28],
            [0.64, 0.62],
            [0.70, 0.90],
            [0.54, 1.12],
            [0.68, 1.28],
            [0.52, 1.30],
            [0.48, 1.16],
          ],
          10,
          i % 2 === 0 ? palette.tangerine : palette.terracotta,
          { groundY: 0.08, aoStrength: 0.30 }
        );
        mbWood.addCylinder(px, 1.16, pz, 0.49, 0.49, 0.06, 8, palette.soil, { aoStrength: 0.30 });

        const fronds = 7;
        for (let k = 0; k < fronds; k++) {
          const a = (Math.PI * 2 * k) / fronds + rng() * 0.25;
          const rOut = 0.52 + rng() * 0.32;
          const hTip = 1.65 + rng() * 0.62;
          const pts = [
            [px, 1.20, pz],
            [px + Math.cos(a) * rOut * 0.55, 1.20 + (hTip - 1.20) * 0.65, pz + Math.sin(a) * rOut * 0.55],
            [px + Math.cos(a) * rOut, hTip, pz + Math.sin(a) * rOut],
          ];
          mbLeaf.addTube(pts, 0.048, 3, k % 2 === 0 ? palette.leafA : palette.leafB, { aoStrength: 0.24 });
          addOcta(
            mbLeaf,
            px + Math.cos(a) * rOut * 0.78,
            hTip - 0.10,
            pz + Math.sin(a) * rOut * 0.78,
            0.27, 0.20, 0.27,
            k % 2 === 0 ? palette.leafB : palette.sage,
            { aoStrength: 0.22 }
          );
          if (k % 2 === 0) {
            const blCol = (i + k) % 3 === 0 ? palette.ochre : palette.terracotta;
            addOcta(
              mbBloom,
              px + Math.cos(a) * rOut * 0.85,
              hTip + 0.04,
              pz + Math.sin(a) * rOut * 0.85,
              0.12, 0.10, 0.12,
              blCol,
              { aoStrength: 0.14 }
            );
          }
        }
        addOcta(mbLeaf, px, 1.72, pz, 0.44, 0.38, 0.44, palette.leafA, { aoStrength: 0.24 });
      }
    }

    // 8 sculptural bronze & curved-slat hardwood colonial benches
    const benchZs = [-42, -25, 22, 40];
    for (const side of [-1, 1]) {
      const bx = side * 4.85;
      const faceSign = -side;
      for (const bz of benchZs) {
        for (const dz of [-1.05, 0.0, 1.05]) {
          const zLeg = bz + dz;
          mbBronze.addTube(
            [
              [bx + faceSign * 0.28, 0.08, zLeg],
              [bx + faceSign * 0.24, 0.36, zLeg],
              [bx + faceSign * 0.26, 0.49, zLeg],
              [bx - faceSign * 0.24, 0.49, zLeg],
              [bx - faceSign * 0.34, 0.98, zLeg],
            ],
            0.036, 3, palette.bronze, { groundY: 0.08, aoStrength: 0.30 }
          );
          mbBronze.addTube(
            [
              [bx - faceSign * 0.24, 0.08, zLeg],
              [bx - faceSign * 0.20, 0.32, zLeg],
              [bx - faceSign * 0.24, 0.49, zLeg],
            ],
            0.036, 3, palette.bronze, { groundY: 0.08, aoStrength: 0.30 }
          );
          if (Math.abs(dz) > 0.5) {
            mbBronze.addTube(
              [
                [bx + faceSign * 0.24, 0.49, zLeg],
                [bx + faceSign * 0.24, 0.68, zLeg],
                [bx - faceSign * 0.28, 0.72, zLeg],
              ],
              0.030, 3, shadeColor(palette.bronze, 1.08), { aoStrength: 0.24 }
            );
          }
        }
        for (let s = 0; s < 5; s++) {
          const off = -0.22 + s * 0.11;
          const sy = 0.50 + Math.sin((s / 4) * Math.PI) * -0.025;
          mbWood.addBox(bx + faceSign * off, sy, bz, 0.085, 0.038, 2.38, s % 2 === 0 ? palette.woodMid : shadeColor(palette.woodMid, 0.90));
        }
        // Contoured hardwood backrest slats (3 slats)
        for (let s = 0; s < 3; s++) {
          const t = s / 2;
          const sy = 0.68 + t * 0.28;
          const sx = bx - faceSign * (0.26 + t * 0.08);
          mbWood.addBox(sx, sy, bz, 0.042, 0.095, 2.38, shadeColor(palette.woodMid, 0.96 - t * 0.08));
        }
      }
    }

    // 4 freestanding colonial iron farol lamp standards framing the central medallion
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lx = sx * 4.55;
        const lz = sz * 8.6;
        mbIron.addLathe(
          lx, 0.08, lz,
          [
            [0.28, 0.00], [0.26, 0.18], [0.18, 0.42], [0.15, 1.05],
            [0.20, 1.15], [0.09, 1.32], [0.068, 4.35], [0.15, 4.46], [0.06, 4.65],
          ],
          8, palette.iron, { groundY: 0.08, aoStrength: 0.30 }
        );
        mbIron.addLathe(lx, 4.65, lz, [[0.06, 0.0], [0.24, 0.09], [0.20, 0.14]], 6, palette.iron);
        mbGlow.addCylinder(lx, 4.78, lz, 0.13, 0.21, 0.48, 6, palette.amber, { aoStrength: 0.04 });
        mbIron.addLathe(lx, 5.26, lz, [[0.30, 0.0], [0.15, 0.14], [0.02, 0.38]], 6, palette.iron);
        mbBronze.addRing(lx, 1.05, lz, 0.16, 0.21, 0.08, 8, palette.bronze);
      }
    }

    childNodeIndices.push(scene.addNode({ name: "Clay_Planters_And_Benches", mesh: grp.index }));
  }

  // Root node
  scene.addNode({
    name: entry.requiredParts[0],
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  const stats = scene.writeGlb(outGlb);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "roomies-wave2-swarm",
    glbFile: entry.glbFile,
    builderScript: "build_L19.mjs",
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

buildL19();
