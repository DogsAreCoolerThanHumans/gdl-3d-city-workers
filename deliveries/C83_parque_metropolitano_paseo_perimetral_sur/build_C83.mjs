#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C83
 * Parque Metropolitano Paseo Perimetral Sur (Av. Beethoven, Zapopan)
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
const SHARD_ID = "C83";
const BUILDER_NAME = "build_C83.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Beethoven";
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

  const gridPts = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array(needed);
  const stride = nu + 1;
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.05));
      vIds[iv * stride + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shaded
      );
    }
  }

  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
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

function addBeveledBox(pool, cx, cy, cz, sx, sy, sz, rgba, bevel = 0.04, opts = {}) {
  const mb = pool.get(96);
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
  if (bevel > 0.005) {
    const capCol = shadeColor(rgba, 1.04);
    mb.addBox(cx, cy + sy * 0.5 + bevel * 0.35, cz, sx - bevel * 2, bevel * 0.7, sz - bevel * 2, capCol, opts);
  }
}

function addSlopedSlab(pool, x0, x1, z0, z1, yAtZ0, yAtZ1, baseY, rgba, opts = {}) {
  const mb = pool.get(32);
  const p00b = [x0, baseY, z0];
  const p10b = [x1, baseY, z0];
  const p11b = [x1, baseY, z1];
  const p01b = [x0, baseY, z1];
  const p00t = [x0, yAtZ0, z0];
  const p10t = [x1, yAtZ0, z0];
  const p11t = [x1, yAtZ1, z1];
  const p01t = [x0, yAtZ1, z1];
  mb.addFlatQuad(p01t, p11t, p10t, p00t, rgba, opts); // top
  mb.addFlatQuad(p01b, p11b, p11t, p01t, rgba, opts); // +Z
  mb.addFlatQuad(p10b, p00b, p00t, p10t, rgba, opts); // -Z
  mb.addFlatQuad(p11b, p10b, p10t, p11t, rgba, opts); // +X
  mb.addFlatQuad(p00b, p01b, p01t, p00t, rgba, opts); // -X
}

function addRecessedWindow(poolFrame, poolGlass, poolIron, cx, cy, cz, w, h, facing, colFrame, colGlass, colIron, hasBalcony = false) {
  // facing: "+Z" | "-Z" | "+X" | "-X"
  const isZ = facing === "+Z" || facing === "-Z";
  const sign = facing === "+Z" || facing === "+X" ? 1 : -1;
  const fDepth = 0.22;
  const sillH = 0.14;
  const lintelH = 0.18;
  const jambW = 0.16;

  if (isZ) {
    const zGlass = cz - sign * 0.10;
    const zFrame = cz + sign * 0.04;
    // Frame surround (sill, lintel, left/right jambs)
    const mf = poolFrame.get(160);
    mf.addBox(cx, cy - h * 0.5 - sillH * 0.5, zFrame + sign * 0.08, w + 0.36, sillH, fDepth + 0.18, shadeColor(colFrame, 0.94));
    mf.addBox(cx, cy + h * 0.5 + lintelH * 0.5, zFrame + sign * 0.04, w + 0.42, lintelH, fDepth + 0.10, shadeColor(colFrame, 1.03));
    mf.addBox(cx - w * 0.5 - jambW * 0.5, cy, zFrame, jambW, h + 0.02, fDepth, colFrame);
    mf.addBox(cx + w * 0.5 + jambW * 0.5, cy, zFrame, jambW, h + 0.02, fDepth, colFrame);
    // Warm recessed glazing
    const mg = poolGlass.get(32);
    mg.addBox(cx, cy, zGlass, w, h, 0.05, colGlass);
    // Mullions (center vertical + transom horizontal)
    const mi = poolIron.get(140);
    mi.addBox(cx, cy, zGlass + sign * 0.04, 0.06, h, 0.06, colIron);
    mi.addBox(cx, cy + h * 0.14, zGlass + sign * 0.04, w, 0.06, 0.06, colIron);
    mi.addBox(cx, cy - h * 0.5 + 0.04, zGlass + sign * 0.04, w, 0.06, 0.06, colIron);
    mi.addBox(cx, cy + h * 0.5 - 0.04, zGlass + sign * 0.04, w, 0.06, 0.06, colIron);

    if (hasBalcony) {
      const balD = 0.72;
      const balW = w + 0.74;
      const balY = cy - h * 0.5 - 0.08;
      const zBal = cz + sign * (balD * 0.5 + 0.02);
      mf.addBox(cx, balY, zBal, balW, 0.16, balD, shadeColor(colFrame, 0.92));
      // Corbels
      mf.addBox(cx - balW * 0.36, balY - 0.18, cz + sign * 0.28, 0.18, 0.24, 0.48, shadeColor(colFrame, 0.85));
      mf.addBox(cx + balW * 0.36, balY - 0.18, cz + sign * 0.28, 0.18, 0.24, 0.48, shadeColor(colFrame, 0.85));
      // Wrought-iron railing
      const railH = 1.02;
      const zRail = cz + sign * (balD - 0.04);
      const mr = poolIron.get(320);
      mr.addBox(cx, balY + railH, zRail, balW - 0.08, 0.06, 0.06, colIron);
      mr.addBox(cx, balY + 0.18, zRail, balW - 0.08, 0.04, 0.04, colIron);
      // Side rails
      mr.addBox(cx - balW * 0.5 + 0.06, balY + railH, zBal, 0.06, 0.06, balD, colIron);
      mr.addBox(cx + balW * 0.5 - 0.06, balY + railH, zBal, 0.06, 0.06, balD, colIron);
      // Balusters
      const nBars = Math.max(5, Math.floor((balW - 0.2) / 0.26));
      for (let i = 0; i <= nBars; i++) {
        const bx = cx - (balW - 0.16) * 0.5 + ((balW - 0.16) * i) / nBars;
        mr.addBox(bx, balY + railH * 0.5 + 0.08, zRail, 0.032, railH - 0.12, 0.032, colIron);
      }
      // Corner posts
      mr.addBox(cx - balW * 0.5 + 0.06, balY + railH * 0.5 + 0.04, zRail, 0.07, railH, 0.07, colIron);
      mr.addBox(cx + balW * 0.5 - 0.06, balY + railH * 0.5 + 0.04, zRail, 0.07, railH, 0.07, colIron);
    }
  } else {
    const xGlass = cx - sign * 0.10;
    const xFrame = cx + sign * 0.04;
    const mf = poolFrame.get(160);
    mf.addBox(xFrame + sign * 0.08, cy - h * 0.5 - sillH * 0.5, cz, fDepth + 0.18, sillH, w + 0.36, shadeColor(colFrame, 0.94));
    mf.addBox(xFrame + sign * 0.04, cy + h * 0.5 + lintelH * 0.5, cz, fDepth + 0.10, lintelH, w + 0.42, shadeColor(colFrame, 1.03));
    mf.addBox(xFrame, cy, cz - w * 0.5 - jambW * 0.5, fDepth, h + 0.02, jambW, colFrame);
    mf.addBox(xFrame, cy, cz + w * 0.5 + jambW * 0.5, fDepth, h + 0.02, jambW, colFrame);
    const mg = poolGlass.get(32);
    mg.addBox(xGlass, cy, cz, 0.05, h, w, colGlass);
    const mi = poolIron.get(140);
    mi.addBox(xGlass + sign * 0.04, cy, cz, 0.06, h, 0.06, colIron);
    mi.addBox(xGlass + sign * 0.04, cy + h * 0.14, cz, 0.06, 0.06, w, colIron);
    if (hasBalcony) {
      const balD = 0.64;
      const balW = w + 0.64;
      const balY = cy - h * 0.5 - 0.08;
      const xBal = cx + sign * (balD * 0.5 + 0.02);
      mf.addBox(xBal, balY, cz, balD, 0.16, balW, shadeColor(colFrame, 0.92));
      const railH = 1.00;
      const xRail = cx + sign * (balD - 0.04);
      const mr = poolIron.get(220);
      mr.addBox(xRail, balY + railH, cz, 0.06, 0.06, balW - 0.08, colIron);
      const nBars = Math.max(4, Math.floor((balW - 0.2) / 0.28));
      for (let i = 0; i <= nBars; i++) {
        const bz = cz - (balW - 0.16) * 0.5 + ((balW - 0.16) * i) / nBars;
        mr.addBox(xRail, balY + railH * 0.5 + 0.08, bz, 0.032, railH - 0.12, 0.032, colIron);
      }
    }
  }
}

function addSculptedTree(poolBark, poolCanopy, cx, y0, cz, scale, seed, blossomColor, colBark, colLeafDark, colLeafMid) {
  const sRand = (k) => {
    const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453123;
    return x - Math.floor(x);
  };
  const trunkH = (2.8 + sRand(1) * 1.1) * scale;
  const rBot = 0.24 * scale;
  const rTop = 0.15 * scale;
  const mb = poolBark.get(260);
  // Root flare + main trunk
  mb.addCylinder(cx, y0, cz, rBot * 1.38, rBot, 0.36 * scale, 10, shadeColor(colBark, 0.85), { groundY: y0 });
  mb.addCylinder(cx, y0 + 0.30 * scale, cz, rBot, rTop, trunkH, 10, colBark, { groundY: y0 });

  // 4-5 primary spreading limbs via addTube
  const nLimbs = 4 + (Math.floor(sRand(2) * 2));
  const mc = poolCanopy.get(2600);
  const crownBaseY = y0 + trunkH * 0.86;
  for (let i = 0; i < nLimbs; i++) {
    const ang = (TAU * i) / nLimbs + (sRand(10 + i) - 0.5) * 0.55;
    const spread = (1.5 + sRand(20 + i) * 0.9) * scale;
    const rise = (1.4 + sRand(30 + i) * 1.0) * scale;
    const p0 = [cx, crownBaseY, cz];
    const p1 = [cx + Math.cos(ang) * spread * 0.55, crownBaseY + rise * 0.62, cz + Math.sin(ang) * spread * 0.55];
    const p2 = [cx + Math.cos(ang) * spread, crownBaseY + rise, cz + Math.sin(ang) * spread];
    poolBark.get(120).addTube([p0, p1, p2], 0.085 * scale, 6, shadeColor(colBark, 0.95));

    // Sub-canopy foliage domes (layered leaf + blossom puffs)
    const puffR = (1.15 + sRand(40 + i) * 0.5) * scale;
    const puffCol = i % 2 === 0 ? colLeafMid : colLeafDark;
    mc.addSphere(p2[0], p2[1] + puffR * 0.28, p2[2], puffR, puffR * 0.72, puffR * 0.95, 7, 10, puffCol, { groundY: y0 });
    // Blossom crown accent
    const br = puffR * 0.68;
    mc.addSphere(
      p2[0] + Math.cos(ang + 0.5) * 0.35 * scale,
      p2[1] + puffR * 0.62,
      p2[2] + Math.sin(ang + 0.5) * 0.35 * scale,
      br, br * 0.64, br * 0.92, 6, 9, blossomColor, { groundY: y0 }
    );
  }
  // Central crown dome + upper floral halo
  const topY = crownBaseY + 1.85 * scale;
  const rMain = 1.95 * scale;
  mc.addSphere(cx, topY, cz, rMain, rMain * 0.68, rMain * 0.94, 8, 12, colLeafMid, { groundY: y0 });
  mc.addSphere(cx + 0.32 * scale, topY + 0.55 * scale, cz - 0.25 * scale, rMain * 0.72, rMain * 0.54, rMain * 0.68, 7, 10, blossomColor, { groundY: y0 });
}

function addRooftopEquipment(poolDeck, poolTerracotta, poolMetal, poolGlass, xMin, xMax, zMin, zMax, deckY, seedBase) {
  const w = xMax - xMin;
  const d = zMax - zMin;
  const cx = (xMin + xMax) * 0.5;
  const cz = (zMin + zMax) * 0.5;
  const colDeck = hexToLinear("#F2EFE9");
  const colTerra = hexToLinear("#B86B43");
  const colTerraDark = hexToLinear("#965232");
  const colMetal = hexToLinear("#4A4845");
  const colAlum = hexToLinear("#C9C2B8");
  const colTank = hexToLinear("#D6C5AA");
  const colSolar = hexToLinear("#38312B");

  // White elastomeric roof membrane slab
  poolDeck.get(40).addBox(cx, deckY + 0.08, cz, w - 0.5, 0.16, d - 0.5, colDeck, { groundY: 0.0 });

  // Perimeter parapet walls (all 4 sides) with coping cap
  const pH = 0.88;
  const pT = 0.34;
  const mp = poolDeck.get(220);
  mp.addBox(cx, deckY + pH * 0.5, zMax - pT * 0.5, w, pH, pT, shadeColor(colDeck, 0.96));
  mp.addBox(cx, deckY + pH * 0.5, zMin + pT * 0.5, w, pH, pT, shadeColor(colDeck, 0.94));
  mp.addBox(xMax - pT * 0.5, deckY + pH * 0.5, cz, pT, pH, d - pT * 2, shadeColor(colDeck, 0.95));
  mp.addBox(xMin + pT * 0.5, deckY + pH * 0.5, cz, pT, pH, d - pT * 2, shadeColor(colDeck, 0.95));
  // Terracotta coping caps
  const mt = poolTerracotta.get(180);
  mt.addBox(cx, deckY + pH + 0.06, zMax - pT * 0.5, w + 0.12, 0.12, pT + 0.14, colTerra);
  mt.addBox(cx, deckY + pH + 0.06, zMin + pT * 0.5, w + 0.12, 0.12, pT + 0.14, colTerra);
  mt.addBox(xMax - pT * 0.5, deckY + pH + 0.06, cz, pT + 0.14, 0.12, d + 0.12, colTerra);
  mt.addBox(xMin + pT * 0.5, deckY + pH + 0.06, cz, pT + 0.14, 0.12, d + 0.12, colTerra);

  // Decorative front terracotta tiled apron strip (barrel tiles look)
  const tileStripD = Math.min(2.2, d * 0.18);
  addSlopedSlab(poolTerracotta, xMin + 0.25, xMax - 0.25, zMax - tileStripD, zMax - 0.18, deckY + 0.95, deckY + 0.18, deckY + 0.12, colTerraDark);
  const nRibs = Math.max(8, Math.floor(w / 0.95));
  for (let i = 0; i <= nRibs; i++) {
    const rx = xMin + 0.4 + ((w - 0.8) * i) / nRibs;
    poolTerracotta.get(32).addBox(rx, deckY + 0.62, zMax - tileStripD * 0.5 - 0.08, 0.14, 0.12, tileStripD, shadeColor(colTerra, 1.05));
  }

  // Skylight frame with sloped glazing
  const skW = Math.min(4.6, w * 0.34);
  const skD = Math.min(3.4, d * 0.24);
  const skX = cx - w * 0.14;
  const skZ = cz + d * 0.06;
  poolMetal.get(80).addBox(skX, deckY + 0.36, skZ, skW + 0.3, 0.42, skD + 0.3, colMetal);
  poolGlass.get(40).addBox(skX, deckY + 0.64, skZ, skW, 0.16, skD, hexToLinear("#4D3E2E"));
  // Skylight mullions
  for (let i = -1; i <= 1; i++) {
    poolMetal.get(32).addBox(skX + i * (skW * 0.28), deckY + 0.72, skZ, 0.08, 0.08, skD + 0.08, colAlum);
  }
  poolMetal.get(32).addBox(skX, deckY + 0.72, skZ, skW + 0.08, 0.08, 0.08, colAlum);

  // Solar thermal water heaters (collector array + horizontal insulated tank)
  const nHeaters = w > 14 ? 3 : 2;
  for (let i = 0; i < nHeaters; i++) {
    const hx = cx + w * 0.08 + i * 2.25;
    if (hx + 1.1 > xMax - 1.0) continue;
    const hz = cz - d * 0.18;
    const mm = poolMetal.get(180);
    // Support rack
    mm.addBox(hx - 0.6, deckY + 0.56, hz + 0.55, 0.08, 0.85, 0.08, colMetal);
    mm.addBox(hx + 0.6, deckY + 0.56, hz + 0.55, 0.08, 0.85, 0.08, colMetal);
    mm.addBox(hx - 0.6, deckY + 0.32, hz - 0.55, 0.08, 0.38, 0.08, colMetal);
    mm.addBox(hx + 0.6, deckY + 0.32, hz - 0.55, 0.08, 0.38, 0.08, colMetal);
    // Angled collector plate
    addSlopedSlab(poolMetal, hx - 0.72, hx + 0.72, hz - 0.72, hz + 0.62, deckY + 0.44, deckY + 1.06, deckY + 0.38, colSolar);
    // Insulated cylinder tank on upper side
    poolDeck.get(120).addCylinder(hx - 0.72, deckY + 1.18, hz + 0.55, 0.24, 0.24, 0.01, 10, colAlum);
    poolMetal.get(120).addTube(
      [[hx - 0.72, deckY + 1.24, hz + 0.58], [hx + 0.72, deckY + 1.24, hz + 0.58]],
      0.24, 12, colAlum
    );
  }

  // Rooftop tinaco water tank pair on raised masonry plinth
  const tx = xMin + 2.4;
  const tz = zMin + 2.6;
  poolDeck.get(32).addBox(tx, deckY + 0.45, tz, 2.4, 0.62, 1.4, shadeColor(colDeck, 0.9));
  for (let i = 0; i < 2; i++) {
    const ox = tx - 0.56 + i * 1.12;
    const mtank = poolTerracotta.get(180);
    mtank.addCylinder(ox, deckY + 0.76, tz, 0.46, 0.44, 0.96, 14, i === 0 ? colTank : shadeColor(colTerra, 0.88));
    mtank.addCylinder(ox, deckY + 1.72, tz, 0.44, 0.24, 0.22, 14, i === 0 ? shadeColor(colTank, 0.95) : shadeColor(colTerra, 0.82));
    mtank.addCylinder(ox, deckY + 1.94, tz, 0.22, 0.22, 0.08, 12, colMetal);
  }

  // Screened HVAC condenser enclosure
  const hx = xMax - 2.6;
  const hz = zMin + 2.7;
  const mScreen = poolMetal.get(220);
  mScreen.addBox(hx, deckY + 0.68, hz, 2.6, 1.05, 1.8, shadeColor(colMetal, 1.12));
  // Louver slats on +Z face
  for (let i = 0; i < 5; i++) {
    mScreen.addBox(hx, deckY + 0.34 + i * 0.17, hz + 0.94, 2.4, 0.04, 0.08, colAlum);
  }
  // Top fan shroud
  mScreen.addCylinder(hx - 0.55, deckY + 1.20, hz, 0.42, 0.42, 0.14, 14, colSolar);
  mScreen.addCylinder(hx + 0.55, deckY + 1.20, hz, 0.42, 0.42, 0.14, 14, colSolar);

  // Small mechanical stair bulkhead on taller roofs
  if (w >= 14 && (seedBase % 2 === 0)) {
    const bx = cx - w * 0.28;
    const bz = zMin + 3.2;
    poolDeck.get(32).addBox(bx, deckY + 1.15, bz, 3.2, 1.98, 2.6, shadeColor(colDeck, 0.95));
    poolTerracotta.get(32).addBox(bx, deckY + 2.18, bz, 3.45, 0.14, 2.85, colTerra);
  }
}

function buildC83() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C83_Parque_Metropolitano_Paseo_Perimetral_Sur");

  // Strictly Zero-Blue Warm Guadalajara PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Av_Beethoven", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Banqueta_Concreto_Travertino", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matTactile = scene.addMaterial("Tactil_Amarillo_ADA", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.66,
  });
  const matStucco = scene.addMaterial("Fachadas_Estuco_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Azotea_Teja_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matIronBronze = scene.addMaterial("Herreria_Bronce_Forjado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Residencial", {
    baseColorFactor: [0.36, 0.29, 0.22, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Parque_Metropolitano", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminaria_OLED_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.64, 0.18],
    doubleSided: true,
  });

  // Warm Zero-Blue Linear Palette (matches WORK_QUEUE paletteHexes + warm accents)
  const colCream = hexToLinear("#E8DEC8");
  const colSandstone = hexToLinear("#D6C5AA");
  const colTerracotta = hexToLinear("#B86B43");
  const colOffWhite = hexToLinear("#F2EFE9");
  const colCharcoal = hexToLinear("#4A4845");
  const colParkGreen = hexToLinear("#2D6A4F");

  const colAsphalt = hexToLinear("#32302D");
  const colAsphaltLane = hexToLinear("#3A3734");
  const colConcrete = hexToLinear("#D4CBB8");
  const colCurb = hexToLinear("#BFB5A0");
  const colPaverWarm = hexToLinear("#C9B296");
  const colPaverDark = hexToLinear("#8C7A65");
  const colTactileYellow = hexToLinear("#E6A817");
  const colSoil = hexToLinear("#463529");
  const colBark = hexToLinear("#5C4030");
  const colLeafDark = hexToLinear("#2D6A4F");
  const colLeafMid = hexToLinear("#3F7D55");
  const colPrimavera = hexToLinear("#EAB33A"); // golden yellow primavera
  const colJacarandaWarm = hexToLinear("#8F4F6A"); // warm plum-rose (Zero-Blue OLED safe: R>B)
  const colIron = hexToLinear("#2B2724");
  const colBronze = hexToLinear("#8E653E");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colGlassWarm = hexToLinear("#403428");

  // Parcel Dimensions: 68m (X: -34..+34) x 18m (Y: 0..18) x 92m (Z: -46..+46)
  const HALF_X = 34.0;
  const HALF_Z = 46.0;
  const BANQUETA_Y = 0.16;

  // Facade street-front plane for South block facing +Z (Av. Beethoven)
  const SOUTH_FACADE_Z = 26.5;
  const ENT_W = 3.70; // >= 2.8m
  const ENT_H = 3.94; // >= 3.4m (Y: 0.16..4.10)
  const ENT_DEPTH = 6.00; // >= 4.8m (Z: 26.5 -> 20.5)

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (includes Y=0.000m asphalt roadbed)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "c83_road_asphalt");
    const poolBanq = createPrimPool(grp, matConcrete, "c83_banqueta_curbs");
    const poolIron = createPrimPool(grp, matIronBronze, "c83_road_manholes");

    // Full-parcel base asphalt slab cleanly resting at Y = 0.0000m
    poolRoad.get(64).addBox(0, 0.015, 0, HALF_X * 2, 0.030, HALF_Z * 2, colAsphalt, { groundY: 0.0 });

    // Crowned Av. Beethoven roadway (+Z: Z in [+32.0, +46.0])
    addParametricPatch(
      poolRoad,
      128,
      20,
      (u, v) => {
        const x = -HALF_X + u * (HALF_X * 2);
        const z = 32.0 + v * 14.0;
        const crown = 0.018 * Math.sin(v * Math.PI);
        return [x, 0.030 + crown, z];
      },
      (u, v) => ((Math.floor(u * 34) + Math.floor(v * 6)) % 2 === 0 ? colAsphalt : colAsphaltLane),
      { uvScaleU: 20, uvScaleV: 6 }
    );

    // North park perimeter service lane (-Z: Z in [-46.0, -37.0])
    addParametricPatch(
      poolRoad,
      110,
      14,
      (u, v) => {
        const x = -HALF_X + u * (HALF_X * 2);
        const z = -46.0 + v * 9.0;
        const crown = 0.014 * Math.sin(v * Math.PI);
        return [x, 0.030 + crown, z];
      },
      (u, v) => (v > 0.72 || v < 0.22 ? shadeColor(colAsphaltLane, 1.06) : colAsphalt),
      { uvScaleU: 16, uvScaleV: 4 }
    );

    // Zebra crosswalk stripes along Av. Beethoven (X = -26, 0, +26) and dashed lane line
    const mbStripe = poolBanq.get(320);
    for (const cx of [-26.5, 0, 26.5]) {
      for (let i = 0; i < 9; i++) {
        const sz = 33.0 + i * 1.45;
        mbStripe.addBox(cx, 0.048, sz, 2.8, 0.014, 0.62, colOffWhite, { groundY: 0.0 });
      }
    }
    for (let x = -31; x <= 31; x += 5.5) {
      mbStripe.addBox(x, 0.049, 39.0, 2.8, 0.012, 0.18, colAmber, { groundY: 0.0 });
    }
    // Cast-iron manhole covers on asphalt
    for (const [mx, mz] of [[-14.5, 36.2], [11.5, 41.4], [-8.0, -41.5], [16.5, -40.8]]) {
      poolIron.get(80).addCylinder(mx, 0.032, mz, 0.42, 0.42, 0.022, 16, colIron, { groundY: 0.0 });
    }

    // South Block raised 0.16m banqueta plaza (X: -29.5..+29.5, Z: +2.0..+32.0)
    addBeveledBox(poolBanq, 0, BANQUETA_Y * 0.5, 17.0, 59.0, BANQUETA_Y, 30.0, colConcrete, 0.05, { groundY: 0.0, uvScale: 0.25 });
    // North Block raised 0.16m banqueta plaza (X: -29.5..+29.5, Z: -37.0..-6.0)
    addBeveledBox(poolBanq, 0, BANQUETA_Y * 0.5, -21.5, 59.0, BANQUETA_Y, 31.0, colConcrete, 0.05, { groundY: 0.0, uvScale: 0.25 });
    // Central Paseo Perimetral raised pedestrian promenade (X: -29.5..+29.5, Z: -6.0..+2.0)
    addBeveledBox(poolBanq, 0, BANQUETA_Y * 0.5, -2.0, 59.0, BANQUETA_Y, 8.0, colPaverWarm, 0.04, { groundY: 0.0, uvScale: 0.3 });

    // Decorative travertine/recinto paving bands on central promenade
    for (let x = -27; x <= 27; x += 3.0) {
      poolBanq.get(40).addBox(x, BANQUETA_Y + 0.012, -2.0, 0.38, 0.024, 7.6, colPaverDark, { groundY: 0.0 });
    }
    // Beveled concrete curb ribbons along all 4 outer edges of the block island
    const curbH = BANQUETA_Y + 0.01;
    // South Av. Beethoven curb (Z = +32.0)
    poolBanq.get(32).addBox(0, curbH * 0.5, 31.92, 59.0, curbH, 0.28, colCurb, { groundY: 0.0 });
    // North park lane curb (Z = -37.0)
    poolBanq.get(32).addBox(0, curbH * 0.5, -36.92, 59.0, curbH, 0.28, colCurb, { groundY: 0.0 });
    // West & East cross-street curbs (X = -29.5, +29.5)
    poolBanq.get(32).addBox(-29.42, curbH * 0.5, -2.5, 0.28, curbH, 69.0, colCurb, { groundY: 0.0 });
    poolBanq.get(32).addBox(29.42, curbH * 0.5, -2.5, 0.28, curbH, 69.0, colCurb, { groundY: 0.0 });

    // Detailed sidewalk scoring joints on Av. Beethoven frontage (Z: 26.5..32.0)
    for (let x = -28.0; x <= 28.0; x += 2.0) {
      poolBanq.get(28).addBox(x, BANQUETA_Y + 0.008, 29.25, 0.05, 0.016, 5.2, shadeColor(colCurb, 0.88), { groundY: 0.0 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (yellow ADA domes + sloped aprons)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matConcrete, "c83_ada_ramp_concrete");
    const poolTac = createPrimPool(grp, matTactile, "c83_ada_tactile_domes");

    const rampSpecs = [
      // South Av. Beethoven corners + center crossing
      { x: -26.5, z: 31.3, w: 2.4, d: 1.5, dirZ: 1 },
      { x: 0.0, z: 31.3, w: 2.8, d: 1.5, dirZ: 1 },
      { x: 26.5, z: 31.3, w: 2.4, d: 1.5, dirZ: 1 },
      // North perimeter lane corners
      { x: -26.5, z: -36.3, w: 2.4, d: 1.5, dirZ: -1 },
      { x: 0.0, z: -36.3, w: 2.4, d: 1.5, dirZ: -1 },
      { x: 26.5, z: -36.3, w: 2.4, d: 1.5, dirZ: -1 },
    ];

    for (const r of rampSpecs) {
      const zInner = r.z - r.dirZ * (r.d * 0.5);
      const zOuter = r.z + r.dirZ * (r.d * 0.5);
      const z0 = Math.min(zInner, zOuter);
      const z1 = Math.max(zInner, zOuter);
      const yAtZ0 = r.dirZ > 0 ? BANQUETA_Y : 0.032;
      const yAtZ1 = r.dirZ > 0 ? 0.032 : BANQUETA_Y;
      addSlopedSlab(poolConc, r.x - r.w * 0.5, r.x + r.w * 0.5, z0, z1, yAtZ0, yAtZ1, 0.0, shadeColor(colConcrete, 0.94));
      // Flared wing curbs
      poolConc.get(32).addBox(r.x - r.w * 0.5 - 0.14, BANQUETA_Y * 0.55, r.z, 0.24, BANQUETA_Y * 1.1, r.d, colCurb);
      poolConc.get(32).addBox(r.x + r.w * 0.5 + 0.14, BANQUETA_Y * 0.55, r.z, 0.24, BANQUETA_Y * 1.1, r.d, colCurb);
      // Yellow tactile warning pad
      const tz = r.z + r.dirZ * 0.28;
      poolTac.get(32).addBox(r.x, 0.105, tz, r.w - 0.16, 0.032, 0.62, colTactileYellow);
      // Tactile truncated blister domes grid
      const cols = Math.floor((r.w - 0.3) / 0.18);
      for (let ix = 0; ix < cols; ix++) {
        for (let iz = 0; iz < 3; iz++) {
          const dx = r.x - (cols - 1) * 0.09 + ix * 0.18;
          const dz = tz - 0.18 + iz * 0.18;
          poolTac.get(28).addCylinder(dx, 0.118, dz, 0.034, 0.022, 0.022, 6, shadeColor(colTactileYellow, 1.06));
        }
      }
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (vehicular/service curb cuts + grates)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matConcrete, "c83_driveway_aprons");
    const poolGrate = createPrimPool(grp, matIronBronze, "c83_driveway_grates");

    const aprons = [
      { x: -18.5, z: 30.8, w: 4.8, d: 2.4, dirZ: 1 },
      { x: 18.5, z: 30.8, w: 4.8, d: 2.4, dirZ: 1 },
      { x: -16.5, z: -35.8, w: 4.4, d: 2.4, dirZ: -1 },
      { x: 16.5, z: -35.8, w: 4.4, d: 2.4, dirZ: -1 },
    ];

    for (const a of aprons) {
      const z0 = a.z - a.d * 0.5;
      const z1 = a.z + a.d * 0.5;
      const y0 = a.dirZ > 0 ? BANQUETA_Y : 0.035;
      const y1 = a.dirZ > 0 ? 0.035 : BANQUETA_Y;
      addSlopedSlab(poolApron, a.x - a.w * 0.5, a.x + a.w * 0.5, z0, z1, y0, y1, 0.0, shadeColor(colPaverDark, 1.08));
      // Grooved traction ribs
      for (let i = 0; i < 6; i++) {
        const gz = z0 + 0.35 + i * 0.32;
        const gy = y0 + (y1 - y0) * ((gz - z0) / (z1 - z0));
        poolApron.get(28).addBox(a.x, gy + 0.012, gz, a.w - 0.3, 0.02, 0.08, shadeColor(colConcrete, 0.85));
      }
      // Side flare cheeks
      poolApron.get(32).addBox(a.x - a.w * 0.5 - 0.25, BANQUETA_Y * 0.58, a.z, 0.45, BANQUETA_Y * 1.12, a.d, colCurb);
      poolApron.get(32).addBox(a.x + a.w * 0.5 + 0.25, BANQUETA_Y * 0.58, a.z, 0.45, BANQUETA_Y * 1.12, a.d, colCurb);
      // Trench drain grate near curb mouth
      const zGrate = a.z + a.dirZ * (a.d * 0.42);
      poolGrate.get(80).addBox(a.x, 0.052, zGrate, a.w - 0.2, 0.024, 0.28, colIron);
      for (let i = -8; i <= 8; i++) {
        poolGrate.get(28).addBox(a.x + i * 0.24, 0.068, zGrate, 0.04, 0.014, 0.26, shadeColor(colIron, 1.35));
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (strictly inside sidewalk pits)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matConcrete, "c83_tree_pit_curbs");
    const poolSoil = createPrimPool(grp, matAsphalt, "c83_tree_pit_soil");
    const poolBark = createPrimPool(grp, matTerracotta, "c83_tree_trunks_bark");
    const poolCanopy = createPrimPool(grp, matBotanical, "c83_tree_canopies");

    const treeCoords = [
      // Av. Beethoven South sidewalk pits (Z = 29.8, strictly on 0.16m banqueta!)
      { x: -23.5, z: 29.8, scale: 1.05, kind: "primavera" },
      { x: -12.0, z: 29.8, scale: 1.12, kind: "jacaranda" },
      { x: 12.0, z: 29.8, scale: 1.10, kind: "primavera" },
      { x: 23.5, z: 29.8, scale: 1.02, kind: "jacaranda" },
      // Central Paseo Perimetral landscaped planters (Z = -2.0)
      { x: -21.0, z: -2.0, scale: 1.18, kind: "jacaranda" },
      { x: -8.5, z: -2.0, scale: 1.15, kind: "primavera" },
      { x: 8.5, z: -2.0, scale: 1.16, kind: "jacaranda" },
      { x: 21.0, z: -2.0, scale: 1.14, kind: "primavera" },
      // North perimeter park edge pits (Z = -35.2)
      { x: -22.5, z: -35.2, scale: 1.08, kind: "primavera" },
      { x: -6.5, z: -35.2, scale: 1.12, kind: "jacaranda" },
      { x: 6.5, z: -35.2, scale: 1.06, kind: "primavera" },
      { x: 22.5, z: -35.2, scale: 1.10, kind: "jacaranda" },
    ];

    treeCoords.forEach((t, idx) => {
      const pitS = 2.15;
      // Raised beveled travertine collar curb
      const mp = poolPit.get(160);
      mp.addBox(t.x, BANQUETA_Y + 0.08, t.z + pitS * 0.5, pitS + 0.28, 0.16, 0.22, colCurb);
      mp.addBox(t.x, BANQUETA_Y + 0.08, t.z - pitS * 0.5, pitS + 0.28, 0.16, 0.22, colCurb);
      mp.addBox(t.x - pitS * 0.5, BANQUETA_Y + 0.08, t.z, 0.22, 0.16, pitS, colCurb);
      mp.addBox(t.x + pitS * 0.5, BANQUETA_Y + 0.08, t.z, 0.22, 0.16, pitS, colCurb);
      // Soil bed
      poolSoil.get(32).addBox(t.x, BANQUETA_Y + 0.04, t.z, pitS - 0.12, 0.08, pitS - 0.12, colSoil);
      // Sculpted tree (strictly Zero-Blue blossoms)
      const blossom = t.kind === "primavera" ? colPrimavera : colJacarandaWarm;
      addSculptedTree(poolBark, poolCanopy, t.x, BANQUETA_Y + 0.06, t.z, t.scale, idx + 11, blossom, colBark, colLeafDark, colLeafMid);
      // Low ornamental shrubs around pit base
      for (let s = 0; s < 3; s++) {
        const ang = idx * 1.1 + s * 2.1;
        poolCanopy.get(180).addSphere(
          t.x + Math.cos(ang) * 0.68,
          BANQUETA_Y + 0.26,
          t.z + Math.sin(ang) * 0.68,
          0.34, 0.24, 0.30, 5, 7, s % 2 === 0 ? colParkGreen : colLeafMid
        );
      }
    });

    // Long landscaped shrub hedges along the central Paseo Perimetral
    for (const [hx, hw] of [[-14.8, 3.6], [0, 5.2], [14.8, 3.6]]) {
      poolPit.get(64).addBox(hx, BANQUETA_Y + 0.18, -2.0, hw + 0.4, 0.36, 1.5, colCurb);
      poolSoil.get(32).addBox(hx, BANQUETA_Y + 0.30, -2.0, hw, 0.12, 1.1, colSoil);
      const count = Math.max(3, Math.floor(hw / 0.85));
      for (let i = 0; i < count; i++) {
        const sx = hx - hw * 0.4 + (hw * 0.8 * i) / (count - 1);
        poolCanopy.get(180).addSphere(sx, BANQUETA_Y + 0.56, -2.0, 0.48, 0.34, 0.46, 6, 8, i % 2 === 0 ? colLeafMid : colParkGreen);
      }
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // =========================================================================
  // 5. South_Facade_Block_Stepped (with HOLLOW opening at X:[-1.85..+1.85], Y:[0.16..4.10], Z:+26.5)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matStucco, "c83_south_walls");
    const poolFrame = createPrimPool(grp, matConcrete, "c83_south_frames");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c83_south_glass");
    const poolIron = createPrimPool(grp, matIronBronze, "c83_south_ironwork");

    // West Wing: X in [-27.0, -9.5], Z in [6.0, 26.5], 3 stories (Y: 0.16..11.2m)
    poolWall.get(64).addBox(-18.25, 5.68, 16.25, 17.5, 11.04, 20.5, colCream);
    // Center Pavilion: X in [-9.5, +9.5], 4 stories (Y: 0.16..14.4m)
    // Back mass behind the hollow entrance vestibule (Z in [6.0, 20.5])
    poolWall.get(64).addBox(0, 7.28, 13.25, 19.0, 14.24, 14.5, colOffWhite);
    // Front Left Bay flanking entrance_main (X in [-9.5, -1.85], Z in [20.5, 26.5])
    poolWall.get(64).addBox(-5.675, 7.28, 23.5, 7.65, 14.24, 6.0, colOffWhite);
    // Front Right Bay flanking entrance_main (X in [+1.85, +9.5], Z in [20.5, 26.5])
    poolWall.get(64).addBox(5.675, 7.28, 23.5, 7.65, 14.24, 6.0, colOffWhite);
    // Upper Transom/Lintel strictly ABOVE entrance_main opening (X in [-1.85, +1.85], Y in [4.10, 14.4], Z in [20.5, 26.5])
    poolWall.get(64).addBox(0, 9.25, 23.5, ENT_W, 10.30, 6.0, colOffWhite);

    // East Wing: X in [+9.5, +27.0], Z in [6.0, 26.5], 5 stories (Y: 0.16..16.2m)
    poolWall.get(64).addBox(18.25, 8.18, 16.25, 17.5, 16.04, 20.5, colSandstone);
    // East Wing slight upper setback cornice terrace (stepped top volume Y: 13.2..16.2)
    poolWall.get(40).addBox(18.25, 14.65, 15.2, 16.0, 2.9, 18.0, shadeColor(colOffWhite, 0.98));

    // Horizontal stringcourse moldings (SPLIT around X in [-1.85, +1.85] at ground level so doorway stays 100% open!)
    const corniceLevels = [
      { x0: -27.2, x1: -9.5, y: 3.9, z: 26.62 },
      { x0: 9.5, x1: 27.2, y: 3.9, z: 26.62 },
      { x0: -27.2, x1: 27.2, y: 7.4, z: 26.60 },
      { x0: -27.2, x1: 27.2, y: 11.2, z: 26.64 },
      { x0: -9.6, x1: 9.6, y: 14.4, z: 26.66 },
      { x0: 9.4, x1: 27.2, y: 16.2, z: 26.64 },
    ];
    for (const c of corniceLevels) {
      poolFrame.get(48).addBox((c.x0 + c.x1) * 0.5, c.y, c.z, c.x1 - c.x0, 0.34, 0.42, shadeColor(colSandstone, 0.96));
    }

    // Pilasters dividing the +Z South Facade into crisp Guadalajara bays
    for (const px of [-26.6, -21.0, -15.2, -9.5, -5.6, 5.6, 9.5, 15.2, 21.0, 26.6]) {
      const topY = px < -9.5 ? 11.2 : px > 9.5 ? 16.2 : 14.4;
      poolFrame.get(32).addBox(px, topY * 0.5 + 0.08, 26.58, 0.52, topY - 0.16, 0.28, shadeColor(colCream, 0.94));
    }

    // Recessed ground-floor commercial arcade bays flanking entrance_main
    poolFrame.get(800).addArcadeRow(-25.8, 0.16, 26.75, 4, 3.8, 3.65, 0.65, 0.58, colSandstone);
    poolFrame.get(800).addArcadeRow(10.6, 0.16, 26.75, 4, 3.8, 3.65, 0.65, 0.58, colSandstone);

    // Windows & wrought-iron balconies on +Z street front (South Av. Beethoven facade)
    const winBaysWest = [-24.0, -18.2, -12.4];
    for (const wx of winBaysWest) {
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 2.05, 26.5, 2.1, 2.5, "+Z", colSandstone, colGlassWarm, colIron, false);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 5.65, 26.5, 1.9, 2.2, "+Z", colSandstone, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 9.15, 26.5, 1.9, 2.2, "+Z", colSandstone, colGlassWarm, colIron, true);
    }
    const winBaysCenter = [-5.8, 5.8];
    for (const wx of winBaysCenter) {
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 2.20, 26.5, 2.2, 2.6, "+Z", colSandstone, colGlassWarm, colIron, false);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 5.75, 26.5, 2.0, 2.3, "+Z", colSandstone, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 9.35, 26.5, 2.0, 2.3, "+Z", colSandstone, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 12.75, 26.5, 2.0, 2.1, "+Z", colSandstone, colGlassWarm, colIron, false);
    }
    // Center transom window ABOVE entrance_main
    addRecessedWindow(poolFrame, poolGlass, poolIron, 0.0, 5.85, 26.5, 2.6, 2.2, "+Z", colSandstone, colGlassWarm, colIron, true);
    addRecessedWindow(poolFrame, poolGlass, poolIron, 0.0, 9.45, 26.5, 2.6, 2.2, "+Z", colSandstone, colGlassWarm, colIron, true);
    addRecessedWindow(poolFrame, poolGlass, poolIron, 0.0, 12.80, 26.5, 2.4, 2.0, "+Z", colSandstone, colGlassWarm, colIron, false);

    const winBaysEast = [12.4, 18.2, 24.0];
    for (const wx of winBaysEast) {
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 2.05, 26.5, 2.1, 2.5, "+Z", colCream, colGlassWarm, colIron, false);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 5.65, 26.5, 1.9, 2.2, "+Z", colCream, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 9.15, 26.5, 1.9, 2.2, "+Z", colCream, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 12.60, 26.5, 1.9, 2.1, "+Z", colCream, colGlassWarm, colIron, true);
    }

    // Rear (-Z facing central paseo) windows for South Block
    for (const wx of [-22.5, -15.5, -6.5, 0.0, 6.5, 15.5, 22.5]) {
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 2.2, 6.0, 2.0, 2.4, "-Z", colSandstone, colGlassWarm, colIron, false);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 5.7, 6.0, 1.8, 2.1, "-Z", colSandstone, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 9.2, 6.0, 1.8, 2.1, "-Z", colSandstone, colGlassWarm, colIron, false);
    }

    // Side windows (+X and -X)
    for (const wz of [10.0, 16.0, 22.0]) {
      addRecessedWindow(poolFrame, poolGlass, poolIron, -27.0, 5.65, wz, 1.8, 2.1, "-X", colSandstone, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, -27.0, 9.15, wz, 1.8, 2.1, "-X", colSandstone, colGlassWarm, colIron, false);
      addRecessedWindow(poolFrame, poolGlass, poolIron, 27.0, 5.65, wz, 1.8, 2.1, "+X", colCream, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, 27.0, 9.15, wz, 1.8, 2.1, "+X", colCream, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, 27.0, 12.60, wz, 1.8, 2.0, "+X", colCream, colGlassWarm, colIron, false);
    }

    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 6. entrance_main (TRUE OPEN hollow walkable vestibule on +Z Av. Beethoven)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "c83_entrance_jambs");
    const poolBronze = createPrimPool(grp, matIronBronze, "c83_entrance_marquee");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c83_entrance_lobby_glass");
    const poolOled = createPrimPool(grp, matWarmOled, "c83_entrance_oled");

    // Hollow floor slab inside vestibule (Z: 20.5..26.5, Y: 0.16)
    poolStone.get(40).addBox(0, BANQUETA_Y + 0.01, SOUTH_FACADE_Z - ENT_DEPTH * 0.5, ENT_W + 0.4, 0.04, ENT_DEPTH + 0.4, colPaverWarm);
    // Coffered vestibule ceiling (Y = 4.10)
    poolStone.get(40).addBox(0, 4.10, SOUTH_FACADE_Z - ENT_DEPTH * 0.5, ENT_W + 0.2, 0.22, ENT_DEPTH, shadeColor(colOffWhite, 0.94));
    // Side interior walls lining the 6.0m hollow portal (X = ±1.85)
    poolStone.get(64).addBox(-ENT_W * 0.5 - 0.12, 2.13, SOUTH_FACADE_Z - ENT_DEPTH * 0.5, 0.24, ENT_H, ENT_DEPTH, colCream);
    poolStone.get(64).addBox(ENT_W * 0.5 + 0.12, 2.13, SOUTH_FACADE_Z - ENT_DEPTH * 0.5, 0.24, ENT_H, ENT_DEPTH, colCream);
    // Sculpted cantera outer jamb pilasters & architrave header framing the portal
    poolStone.get(120).addBox(-ENT_W * 0.5 - 0.34, 2.28, SOUTH_FACADE_Z + 0.22, 0.52, ENT_H + 0.30, 0.54, colSandstone);
    poolStone.get(120).addBox(ENT_W * 0.5 + 0.34, 2.28, SOUTH_FACADE_Z + 0.22, 0.52, ENT_H + 0.30, 0.54, colSandstone);
    poolStone.get(64).addBox(0, 4.26, SOUTH_FACADE_Z + 0.24, ENT_W + 1.38, 0.36, 0.62, colSandstone);

    // Projecting bronze & glass street marquee canopy above doorway
    poolBronze.get(120).addBox(0, 4.38, SOUTH_FACADE_Z + 1.35, ENT_W + 2.2, 0.16, 2.2, colBronze);
    poolBronze.get(64).addBox(-ENT_W * 0.5 - 0.55, 4.46, SOUTH_FACADE_Z + 1.35, 0.10, 0.12, 2.1, colIron);
    poolBronze.get(64).addBox(ENT_W * 0.5 + 0.55, 4.46, SOUTH_FACADE_Z + 1.35, 0.10, 0.12, 2.1, colIron);
    // Warm Amber OLED recessed soffit downlights under canopy + vestibule ceiling
    for (const lx of [-1.2, 0, 1.2]) {
      poolOled.get(28).addBox(lx, 4.28, SOUTH_FACADE_Z + 1.35, 0.48, 0.04, 0.18, colAmber);
      poolOled.get(28).addBox(lx, 3.96, SOUTH_FACADE_Z - 2.6, 0.42, 0.04, 0.18, colAmber);
    }
    // Warm glowing lobby directory wall & double-glass back door at Z = 20.5 (6.0m inside!)
    poolGlass.get(40).addBox(0, 2.12, SOUTH_FACADE_Z - ENT_DEPTH + 0.08, ENT_W - 0.16, ENT_H - 0.18, 0.08, colGlassWarm);
    poolBronze.get(96).addBox(0, 2.12, SOUTH_FACADE_Z - ENT_DEPTH + 0.14, 0.10, ENT_H - 0.18, 0.10, colBronze);
    poolBronze.get(48).addBox(-0.36, 1.24, SOUTH_FACADE_Z - ENT_DEPTH + 0.24, 0.06, 0.62, 0.08, colBronze);
    poolBronze.get(48).addBox(0.36, 1.24, SOUTH_FACADE_Z - ENT_DEPTH + 0.24, 0.06, 0.62, 0.08, colBronze);

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 7. North_Facade_Block_Stepped (overlooking Parque Metropolitano paseo)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    const poolWall = createPrimPool(grp, matStucco, "c83_north_walls");
    const poolFrame = createPrimPool(grp, matConcrete, "c83_north_frames");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c83_north_glass");
    const poolIron = createPrimPool(grp, matIronBronze, "c83_north_ironwork");

    // West Wing: 4 stories (Y: 0.16..14.0m)
    poolWall.get(64).addBox(-18.5, 7.08, -21.5, 17.0, 13.84, 23.0, colSandstone);
    // Center Park-Overlook Pavilion: 3 stories (Y: 0.16..10.6m)
    poolWall.get(64).addBox(0.0, 5.38, -21.5, 20.0, 10.44, 23.0, colOffWhite);
    // East Corner Tower Wing: 5 stories stepped (Y: 0.16..15.4m)
    poolWall.get(64).addBox(18.5, 7.78, -21.5, 17.0, 15.24, 23.0, colCream);

    // Horizontal cornices
    for (const [x0, x1, y] of [
      [-27.2, 27.2, 3.8],
      [-27.2, 27.2, 7.2],
      [-27.2, 27.2, 10.6],
      [-27.2, -9.8, 14.0],
      [9.8, 27.2, 13.8],
      [9.8, 27.2, 15.4],
    ]) {
      poolFrame.get(40).addBox((x0 + x1) * 0.5, y, -9.90, x1 - x0, 0.32, 0.38, shadeColor(colSandstone, 0.96));
      poolFrame.get(40).addBox((x0 + x1) * 0.5, y, -33.10, x1 - x0, 0.32, 0.38, shadeColor(colSandstone, 0.94));
    }

    // Colonnaded ground-floor arcade along central paseo (+Z face at Z = -10.0)
    poolFrame.get(800).addArcadeRow(-9.5, 0.16, -9.75, 5, 3.8, 3.55, 0.65, 0.58, colSandstone);

    // Fenestration + balconies facing central paseo (+Z at Z = -10.0) and park (-Z at Z = -33.0)
    const nBays = [-24.0, -18.5, -13.0, -6.2, 0.0, 6.2, 13.0, 18.5, 24.0];
    for (const wx of nBays) {
      const topH = Math.abs(wx) < 9.5 ? 10.6 : wx < 0 ? 14.0 : 15.4;
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 2.0, -10.0, 2.0, 2.3, "+Z", colSandstone, colGlassWarm, colIron, false);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 5.5, -10.0, 1.9, 2.2, "+Z", colSandstone, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 8.9, -10.0, 1.9, 2.1, "+Z", colSandstone, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 2.0, -33.0, 2.0, 2.3, "-Z", colSandstone, colGlassWarm, colIron, false);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 5.5, -33.0, 1.9, 2.2, "-Z", colSandstone, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 8.9, -33.0, 1.9, 2.1, "-Z", colSandstone, colGlassWarm, colIron, false);
      if (topH >= 13.5) {
        addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 12.1, -10.0, 1.85, 2.1, "+Z", colCream, colGlassWarm, colIron, true);
        addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 12.1, -33.0, 1.85, 2.1, "-Z", colCream, colGlassWarm, colIron, false);
      }
      if (topH >= 15.0) {
        addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 14.55, -10.0, 1.85, 1.25, "+Z", colCream, colGlassWarm, colIron, false);
        addRecessedWindow(poolFrame, poolGlass, poolIron, wx, 14.55, -33.0, 1.85, 1.25, "-Z", colCream, colGlassWarm, colIron, false);
      }
    }

    // Side facade windows (+X and -X)
    for (const wz of [-28.0, -21.5, -15.0]) {
      addRecessedWindow(poolFrame, poolGlass, poolIron, -27.0, 5.5, wz, 1.8, 2.1, "-X", colCream, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, -27.0, 8.9, wz, 1.8, 2.1, "-X", colCream, colGlassWarm, colIron, false);
      addRecessedWindow(poolFrame, poolGlass, poolIron, 27.0, 5.5, wz, 1.8, 2.1, "+X", colSandstone, colGlassWarm, colIron, true);
      addRecessedWindow(poolFrame, poolGlass, poolIron, 27.0, 12.1, wz, 1.8, 2.1, "+X", colSandstone, colGlassWarm, colIron, true);
    }

    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (roofs, parapets, skylights, solar, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matStucco, "c83_azotea_decks_parapets");
    const poolTerracotta = createPrimPool(grp, matTerracotta, "c83_azotea_terracotta");
    const poolMetal = createPrimPool(grp, matIronBronze, "c83_azotea_solar_hvac");
    const poolGlass = createPrimPool(grp, matWarmGlass, "c83_azotea_skylights");

    // South Block Roof Decks
    addRooftopEquipment(poolDeck, poolTerracotta, poolMetal, poolGlass, -27.0, -9.5, 6.0, 26.5, 11.2, 1);
    addRooftopEquipment(poolDeck, poolTerracotta, poolMetal, poolGlass, -9.5, 9.5, 6.0, 26.5, 14.4, 2);
    addRooftopEquipment(poolDeck, poolTerracotta, poolMetal, poolGlass, 10.2, 26.2, 6.2, 24.2, 15.6, 3);

    // North Block Roof Decks
    addRooftopEquipment(poolDeck, poolTerracotta, poolMetal, poolGlass, -27.0, -10.0, -33.0, -10.0, 14.0, 4);
    addRooftopEquipment(poolDeck, poolTerracotta, poolMetal, poolGlass, -10.0, 10.0, -33.0, -10.0, 10.6, 5);
    addRooftopEquipment(poolDeck, poolTerracotta, poolMetal, poolGlass, 10.0, 27.0, -33.0, -10.0, 15.4, 6);

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (lamps, bollards, benches, street blade)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIronBronze, "c83_streetlamps_bollards");
    const poolWood = createPrimPool(grp, matTerracotta, "c83_benches_signage");
    const poolOled = createPrimPool(grp, matWarmOled, "c83_lamp_oled_heads");

    // Ornate Guadalajara streetlamp standards along Av. Beethoven, central paseo, & north lane
    const lampCoords = [
      [-25.5, 31.1], [-15.0, 31.1], [-4.8, 31.1], [4.8, 31.1], [15.0, 31.1], [25.5, 31.1],
      [-15.5, -2.0], [0.0, -2.0], [15.5, -2.0],
      [-20.0, -36.1], [0.0, -36.1], [20.0, -36.1],
    ];
    for (const [lx, lz] of lampCoords) {
      const mi = poolIron.get(180);
      mi.addCylinder(lx, BANQUETA_Y, lz, 0.22, 0.16, 0.72, 10, colIron);
      mi.addCylinder(lx, BANQUETA_Y + 0.72, lz, 0.10, 0.065, 4.65, 10, colIron, { flutes: 8 });
      mi.addCylinder(lx, BANQUETA_Y + 5.20, lz, 0.14, 0.20, 0.24, 10, colBronze);
      // Warm Amber OLED globe lantern
      poolOled.get(96).addSphere(lx, BANQUETA_Y + 5.64, lz, 0.28, 0.34, 0.28, 8, 12, colAmber);
      mi.addCylinder(lx, BANQUETA_Y + 5.92, lz, 0.32, 0.04, 0.22, 10, colIron);
    }

    // Anti-parking bronze bollards at corners & flanking entrance_main
    const bollardCoords = [
      [-28.2, 31.2], [-25.0, 31.2], [-3.2, 31.2], [-1.6, 31.2], [1.6, 31.2], [3.2, 31.2], [25.0, 31.2], [28.2, 31.2],
      [-28.2, -36.2], [28.2, -36.2],
    ];
    for (const [bx, bz] of bollardCoords) {
      const mb = poolIron.get(120);
      mb.addCylinder(bx, BANQUETA_Y, bz, 0.11, 0.095, 0.86, 10, colIron);
      mb.addCylinder(bx, BANQUETA_Y + 0.86, bz, 0.10, 0.06, 0.08, 10, colBronze);
      poolOled.get(40).addCylinder(bx, BANQUETA_Y + 0.72, bz, 0.098, 0.098, 0.06, 10, colOrange);
    }

    // Architectural park benches along Av. Beethoven & central Paseo Perimetral
    const benchCoords = [
      { x: -16.5, z: 28.2, rot: 0 },
      { x: 16.5, z: 28.2, rot: 0 },
      { x: -14.8, z: -0.2, rot: 0 },
      { x: 0.0, z: -0.2, rot: 0 },
      { x: 14.8, z: -0.2, rot: 0 },
      { x: -14.8, z: -3.8, rot: 0 },
      { x: 14.8, z: -3.8, rot: 0 },
    ];
    for (const b of benchCoords) {
      poolWood.get(48).addBox(b.x, BANQUETA_Y + 0.44, b.z, 2.0, 0.08, 0.56, shadeColor(colTerracotta, 0.82));
      poolWood.get(48).addBox(b.x, BANQUETA_Y + 0.78, b.z - 0.24, 2.0, 0.32, 0.07, shadeColor(colTerracotta, 0.78));
      poolIron.get(64).addBox(b.x - 0.78, BANQUETA_Y + 0.24, b.z, 0.08, 0.48, 0.50, colIron);
      poolIron.get(64).addBox(b.x + 0.78, BANQUETA_Y + 0.24, b.z, 0.08, 0.48, 0.50, colIron);
    }

    // Street-name blade sign mast at SW Av. Beethoven corner ("Av. Beethoven")
    const sx = -27.4;
    const sz = 30.8;
    poolIron.get(64).addCylinder(sx, BANQUETA_Y, sz, 0.08, 0.065, 3.65, 10, colIron);
    poolWood.get(40).addBox(sx + 0.58, BANQUETA_Y + 3.45, sz, 1.24, 0.30, 0.06, colParkGreen);
    poolOled.get(28).addBox(sx + 0.58, BANQUETA_Y + 3.45, sz + 0.036, 1.06, 0.08, 0.02, colAmber);

    // Pedestrian wayfinding totem near entrance_main
    const wx = 4.6;
    const wz = 28.6;
    poolIron.get(64).addBox(wx, BANQUETA_Y + 1.15, wz, 0.62, 2.30, 0.16, colCharcoal);
    poolOled.get(32).addBox(wx, BANQUETA_Y + 1.55, wz + 0.09, 0.46, 0.92, 0.02, colAmber);

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Root node assembling all requiredParts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childOrder = [...entry.requiredParts.filter((p) => p !== rootName)];
  if (!childOrder.includes("entrance_main")) {
    childOrder.push("entrance_main");
  }
  const childNodeIndices = childOrder.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) {
      throw new Error(`Missing required child node: ${name}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
  });

  const stats = scene.writeGlb(outGlb);
  const partsList = [rootName, ...childOrder];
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
    streetFrontAzimuthDeg: entry.yawDeg,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(4)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(4)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(4)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: partsList,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: SOUTH_FACADE_Z,
        widthM: ENT_W,
        heightM: ENT_H,
        hollowDepthM: ENT_DEPTH,
      },
    ],
    stats,
  };
  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`[C83] Built ${entry.glbFile}: ${stats.triangles} tris, ${stats.kb} KB, ${stats.nodes} nodes, minY=${stats.bboxMin[1].toFixed(4)}, maxY=${stats.bboxMax[1].toFixed(4)}`);
}

buildC83();
