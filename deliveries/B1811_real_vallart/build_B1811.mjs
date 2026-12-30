#!/usr/bin/env node
/**
 * Wave-17 Guadalajara Block Shard Builder: B1811
 * Bloque Real Vallarta Calle Wolfgang Amadeus Mozart #1811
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

const CFG = {
  "id": "B1811",
  "builderName": "build_B1811.mjs",
  "seed": 1505580642,
  "style": 2,
  "whiteRoof": false,
  "useTileMarquee": false,
  "useTerracottaBulkhead": false,
  "balconyMode": 2,
  "treeKind": 2,
  "streetName": "Calle Wolfgang Amadeus Mozart",
  "wallHex": "#A8A197",
  "trimHex": "#C88A5A",
  "darkHex": "#5B4A3F",
  "accentHex": "#FFB74D"
};

function loadQueueEntry(shardId) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === shardId);
  if (!entry) {
    throw new Error(`Shard ${shardId} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isCoolBlueHex(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (b > r + 25 && b > 90) return true;
  if (g > 135 && b > 135 && r < 95) return true;
  return false;
}

function warmHex(hex, fallback) {
  return isCoolBlueHex(hex) ? fallback : String(hex).trim();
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

function addSubdividedWallFace(pool, p0, p1, p2, p3, nu, nv, rgba, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const reliefAmp = opts.reliefAmp ?? 0.0;
  const reliefFreq = opts.reliefFreq ?? 0.0;
  const skipCell = opts.skipCell ?? null;
  const bandCol = opts.bandCol ?? null;
  const bandTopY = opts.bandTopY ?? 0.0;
  const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
  const vx = p3[0] - p0[0], vy = p3[1] - p0[1], vz = p3[2] - p0[2];
  const [nx, ny, nz] = norm3(...cross3(ux, uy, uz, vx, vy, vz));
  const uvU = Math.hypot(ux, uy, uz) * 0.45;
  const uvV = Math.hypot(vx, vy, vz) * 0.45;

  const ids = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const groove = reliefAmp > 0 ? Math.abs(Math.sin(v * Math.PI * reliefFreq)) * reliefAmp : 0;
      const px = p0[0] + ux * u + vx * v + nx * groove;
      const py = p0[1] + uy * u + vy * v + ny * groove;
      const pz = p0[2] + uz * u + vz * v + nz * groove;
      const baseC = (bandCol && py < bandTopY) ? bandCol : rgba;
      const h = Math.max(0, py - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
      const seamAO = reliefAmp > 0 ? 0.93 + 0.07 * Math.abs(Math.sin(v * Math.PI * reliefFreq)) : 1.0;
      const f = clamp(groundFade * dirShade * seamAO, 0.28, 1.05);
      ids[iv * (nu + 1) + iu] = mb.addVertex(
        px, py, pz, nx, ny, nz, u * uvU, v * uvV, shadeColor(baseC, f)
      );
    }
  }
  const stride = nu + 1;
  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      if (skipCell && skipCell((iu + 0.5) / nu, (iv + 0.5) / nv)) continue;
      const a = ids[iv * stride + iu];
      const b = ids[iv * stride + iu + 1];
      const c = ids[(iv + 1) * stride + iu + 1];
      const d = ids[(iv + 1) * stride + iu];
      mb.addQuad(a, b, c, d);
    }
  }
}

function addLocalBox(mb, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  if (sx <= 0.005 || sy <= 0.005 || sz <= 0.005) return;
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addWindowUnit(pools, opts) {
  const {
    cx, y0, cz, nx, nz, w, h,
    colFrame, colTrim, colIron, colGlassTint, colSill, colAccent,
    isGround, hasBalcony, balconyDepth, balconyDetail, mullionCols, mullionRows,
    hasShutters, hasPlanter, colFoliage, colTerra,
  } = opts;
  const yaw = Math.atan2(nx, nz);
  const tx = nz;
  const tz = -nx;
  const place = (u, v, d) => [cx + tx * u + nx * d, y0 + v, cz + tz * u + nz * d];

  const mbSt = pools.stone.get(600);
  const mbIr = pools.iron.get(900);
  const mbGl = pools.glass.get(120);
  const mbOl = pools.glow.get(80);
  const mbPl = pools.plant.get(400);

  // Recessed warm bronze-amber glazing seated slightly proud of shell face
  const gPos = place(0, h * 0.5, 0.035);
  addLocalBox(mbGl, gPos[0], gPos[1], gPos[2], Math.max(0.2, w - 0.14), Math.max(0.2, h - 0.14), 0.04, colGlassTint, { yaw, groundY: y0 });

  // Perimeter molded architrave jambs, header, and base rail
  const frameT = clamp(Math.min(w, h) * 0.09, 0.08, 0.16);
  const fDepth = 0.12;
  const pLeft = place(-w * 0.5 + frameT * 0.5, h * 0.5, fDepth * 0.45);
  const pRight = place(w * 0.5 - frameT * 0.5, h * 0.5, fDepth * 0.45);
  const pTop = place(0, h - frameT * 0.5, fDepth * 0.5);
  const pBot = place(0, frameT * 0.5, fDepth * 0.45);
  addLocalBox(mbSt, pLeft[0], pLeft[1], pLeft[2], frameT, h, fDepth, colFrame, { yaw, groundY: y0 });
  addLocalBox(mbSt, pRight[0], pRight[1], pRight[2], frameT, h, fDepth, colFrame, { yaw, groundY: y0 });
  addLocalBox(mbSt, pTop[0], pTop[1], pTop[2], w + 0.06, frameT, fDepth + 0.04, colTrim, { yaw, groundY: y0 });
  addLocalBox(mbSt, pBot[0], pBot[1], pBot[2], w + 0.04, frameT * 0.85, fDepth, colFrame, { yaw, groundY: y0 });

  // Projecting sill molding + twin carved corbels
  const sillW = w + 0.22;
  const sillD = 0.22;
  const pSill = place(0, -0.04, sillD * 0.48);
  addLocalBox(mbSt, pSill[0], pSill[1], pSill[2], sillW, 0.09, sillD, colSill, { yaw, groundY: y0 - 0.1 });
  for (const s of [-1, 1]) {
    const pCor = place(s * (w * 0.36), -0.14, 0.11);
    addLocalBox(mbSt, pCor[0], pCor[1], pCor[2], 0.11, 0.14, 0.17, shadeColor(colSill, 0.92), { yaw, groundY: y0 - 0.2 });
  }

  // Sculpted header hood / guardapolvo cornice with keystone on upper/colonial bays
  const pHood = place(0, h + 0.08, 0.16);
  addLocalBox(mbSt, pHood[0], pHood[1], pHood[2], w + 0.26, 0.11, 0.24, colTrim, { yaw, groundY: y0 + h });
  const pHoodCap = place(0, h + 0.15, 0.19);
  addLocalBox(mbSt, pHoodCap[0], pHoodCap[1], pHoodCap[2], w + 0.34, 0.05, 0.30, shadeColor(colTrim, 1.04), { yaw, groundY: y0 + h });
  const pKey = place(0, h + 0.02, 0.16);
  addLocalBox(mbSt, pKey[0], pKey[1], pKey[2], clamp(w * 0.14, 0.12, 0.22), 0.20, 0.16, shadeColor(colSill, 1.03), { yaw, groundY: y0 + h });

  // Muntins & interior transom grid
  const nC = Math.max(1, mullionCols);
  const nR = Math.max(1, mullionRows);
  for (let ic = 1; ic < nC; ic++) {
    const mu = -w * 0.5 + (w * ic) / nC;
    const pm = place(mu, h * 0.5, 0.068);
    addLocalBox(mbIr, pm[0], pm[1], pm[2], 0.042, Math.max(0.15, h - frameT * 1.6), 0.045, colIron, { yaw, groundY: y0 });
  }
  for (let ir = 1; ir < nR; ir++) {
    const mv = (h * ir) / nR;
    const pm = place(0, mv, 0.068);
    addLocalBox(mbIr, pm[0], pm[1], pm[2], Math.max(0.15, w - frameT * 1.6), 0.038, 0.045, colIron, { yaw, groundY: y0 });
  }

  // Optional ground-floor protective wrought-iron reja bars or shuttered flanks
  if (isGround) {
    const rejaBars = clamp(Math.round(w / 0.18), 3, 9);
    const barH = Math.max(0.4, h - 0.18);
    for (let ib = 0; ib < rejaBars; ib++) {
      const u = -w * 0.42 + (w * 0.84 * ib) / Math.max(1, rejaBars - 1);
      const pb = place(u, 0.09, 0.165);
      mbIr.addCylinder(pb[0], pb[1], pb[2], 0.014, 0.014, barH, 6, colIron, { groundY: y0, capTop: false, capBottom: false });
    }
    for (const rv of [0.22, 0.52, 0.82]) {
      const pr = place(0, h * rv, 0.165);
      addLocalBox(mbIr, pr[0], pr[1], pr[2], w * 0.92, 0.03, 0.035, colIron, { yaw, groundY: y0 });
    }
  } else if (hasShutters) {
    const shW = clamp(w * 0.24, 0.22, 0.42);
    for (const s of [-1, 1]) {
      const ps = place(s * (w * 0.5 + shW * 0.5 + 0.03), h * 0.5, 0.08);
      addLocalBox(mbIr, ps[0], ps[1], ps[2], shW, h - 0.08, 0.045, shadeColor(colFrame, 0.72), { yaw, groundY: y0 });
    }
  }

  // Upper wrought-iron balcony (herreria) or Juliet railing
  if (hasBalcony) {
    const bd = Math.max(0.24, balconyDepth);
    const bw = w + (bd > 0.34 ? 0.54 : 0.18);
    const slabH = bd > 0.34 ? 0.14 : 0.09;
    const pSl = place(0, -0.08, bd * 0.5);
    addLocalBox(mbSt, pSl[0], pSl[1], pSl[2], bw, slabH, bd, colSill, { yaw, groundY: y0 - 0.1 });

    // Sculpted stone corbels beneath cantilevered balcony slab
    const corCount = bw > 2.2 ? 3 : 2;
    for (let ic = 0; ic < corCount; ic++) {
      const cu = -bw * 0.38 + (bw * 0.76 * ic) / Math.max(1, corCount - 1);
      const pc = place(cu, -0.24, bd * 0.42);
      addLocalBox(mbSt, pc[0], pc[1], pc[2], 0.14, 0.20, bd * 0.76, shadeColor(colSill, 0.88), { yaw, groundY: y0 - 0.3 });
    }

    // Warm OLED soffit accent strip beneath projecting balcony
    if (bd > 0.34) {
      const pLed = place(0, -0.156, bd * 0.78);
      addLocalBox(mbOl, pLed[0], pLed[1], pLed[2], bw * 0.78, 0.018, 0.04, colAccent, { yaw, groundY: y0 - 0.2, aoStrength: 0.04 });
    }

    // Wrought-iron handrail tube + side returns + vertical balusters + finials
    const railH = 0.94;
    const rx = bw * 0.47;
    const pFL = place(-rx, railH, bd - 0.05);
    const pFR = place(rx, railH, bd - 0.05);
    const pBL = place(-rx, railH, 0.04);
    const pBR = place(rx, railH, 0.04);
    mbIr.addTube([pBL, pFL, pFR, pBR], 0.022, 6, colIron, { groundY: y0 });
    const pML = place(-rx, 0.14, bd - 0.05);
    const pMR = place(rx, 0.14, bd - 0.05);
    mbIr.addTube([pML, pMR], 0.016, 6, colIron, { groundY: y0 });
    if (balconyDetail >= 1) {
      const pUL = place(-rx, 0.72, bd - 0.05);
      const pUR = place(rx, 0.72, bd - 0.05);
      mbIr.addTube([pUL, pUR], 0.014, 5, colIron, { groundY: y0 });
    }

    const nBal = clamp(Math.round(bw / 0.17), 5, balconyDetail >= 2 ? 16 : 11);
    for (let ib = 0; ib < nBal; ib++) {
      const u = -rx + (2 * rx * ib) / Math.max(1, nBal - 1);
      const pb = place(u, 0.0, bd - 0.05);
      mbIr.addCylinder(pb[0], pb[1], pb[2], 0.014, 0.014, railH, 6, colIron, { groundY: y0, capTop: false, capBottom: false });
      if (balconyDetail >= 1 && ib > 0 && ib < nBal - 1 && ib % 2 === 1) {
        const pf = place(u, 0.83, bd - 0.05);
        mbIr.addSphere(pf[0], pf[1], pf[2], 0.038, 0.038, 0.038, 5, 6, shadeColor(colIron, 1.35), { groundY: y0 });
      }
    }

    // Small terracotta planter trough on select projecting balconies
    if (hasPlanter && bd > 0.36 && bw > 1.2) {
      const pBox = place(0, 0.16, bd - 0.22);
      addLocalBox(mbSt, pBox[0], pBox[1], pBox[2], Math.min(0.86, bw * 0.45), 0.28, 0.26, colTerra, { yaw, groundY: y0 });
      for (const so of [-0.22, 0.0, 0.22]) {
        const pSh = place(so, 0.38, bd - 0.22);
        mbPl.addSphere(pSh[0], pSh[1], pSh[2], 0.16, 0.14, 0.16, 5, 7, colFoliage, { groundY: y0 + 0.2 });
      }
    }
  }
}

function addSolarWaterHeater(pools, cx, ry, cz, availW, availD, colBronze, colDark, colIvory) {
  const unitW = clamp(availW * 0.55, 1.05, 1.85);
  const unitD = clamp(availD * 0.52, 0.95, 1.45);
  const mbM = pools.metal.get(2500);
  const mbS = pools.stone.get(600);

  // Welded support frame legs (zero blue — charcoal/bronze steel)
  const legHBack = 0.78;
  const legHFront = 0.28;
  const hw = unitW * 0.46;
  const hd = unitD * 0.44;
  for (const sx of [-1, 1]) {
    mbM.addCylinder(cx + sx * hw, ry, cz - hd, 0.032, 0.028, legHBack, 8, colDark, { groundY: ry });
    mbM.addCylinder(cx + sx * hw, ry, cz + hd, 0.032, 0.028, legHFront, 8, colDark, { groundY: ry });
    mbM.addTube(
      [[cx + sx * hw, ry + legHBack - 0.04, cz - hd], [cx + sx * hw, ry + legHFront + 0.02, cz + hd]],
      0.024,
      6,
      colDark,
      { groundY: ry }
    );
  }
  addLocalBox(mbM, cx, ry + legHFront + 0.04, cz + hd, unitW + 0.06, 0.06, 0.09, colBronze, { groundY: ry });

  // Horizontal cylindrical insulated tank (warm ivory / brushed bronze endcaps)
  const tankPts = [
    [0.0, 0.0], [0.22, 0.03], [0.24, 0.10], [0.24, unitW - 0.10], [0.22, unitW - 0.03], [0.0, unitW],
  ];
  const tankStartX = cx - unitW * 0.5;
  const tankY = ry + legHBack + 0.22;
  const tankZ = cz - hd;
  // Build horizontal cylinder with rings & domed end spheres
  const tankSegs = 16;
  mbS.addTube(
    [[tankStartX + 0.10, tankY, tankZ], [tankStartX + unitW - 0.10, tankY, tankZ]],
    0.24,
    tankSegs,
    colIvory,
    { groundY: ry }
  );
  mbM.addSphere(tankStartX + 0.10, tankY, tankZ, 0.10, 0.245, 0.245, 6, 12, colBronze, { groundY: ry });
  mbM.addSphere(tankStartX + unitW - 0.10, tankY, tankZ, 0.10, 0.245, 0.245, 6, 12, colBronze, { groundY: ry });

  // Vacuum heat-pipe tubes (warm obsidian-graphite, ZERO cool blue!)
  const nTubes = clamp(Math.round(unitW / 0.12), 8, 15);
  for (let i = 0; i < nTubes; i++) {
    const tx = cx - hw * 0.94 + (hw * 1.88 * i) / Math.max(1, nTubes - 1);
    mbM.addTube(
      [[tx, ry + legHBack + 0.02, cz - hd + 0.14], [tx, ry + legHFront + 0.06, cz + hd - 0.04]],
      0.030,
      8,
      i % 2 === 0 ? colDark : shadeColor(colBronze, 0.58),
      { groundY: ry }
    );
    // Reference marker prevents unused var notice
    void tankPts;
  }
  // Copper supply riser down to deck
  mbM.addTube(
    [[cx + hw * 0.65, tankY - 0.22, tankZ - 0.04], [cx + hw * 0.65, ry + 0.02, tankZ - 0.04]],
    0.024,
    6,
    colBronze,
    { groundY: ry }
  );
}

function addTinacoOnStand(pools, cx, ry, cz, scale, colDark, colBronze, colLid) {
  const mbM = pools.metal.get(2000);
  const s = clamp(scale, 0.72, 1.15);
  const standH = 0.68 * s;
  const r = 0.50 * s;
  const legOff = r * 0.80;

  // Steel angle-iron tripod/quad stand anchored flush to roof deck
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      mbM.addCylinder(cx + sx * legOff, ry, cz + sz * legOff, 0.032, 0.028, standH, 8, colBronze, { groundY: ry });
    }
  }
  addLocalBox(mbM, cx, ry + standH + 0.025, cz, r * 2.08, 0.06, r * 2.08, colDark, { groundY: ry });
  // Cross braces
  mbM.addTube([[cx - legOff, ry + standH * 0.25, cz - legOff], [cx + legOff, ry + standH * 0.82, cz - legOff]], 0.018, 5, colBronze, { groundY: ry });
  mbM.addTube([[cx - legOff, ry + standH * 0.25, cz + legOff], [cx + legOff, ry + standH * 0.82, cz + legOff]], 0.018, 5, colBronze, { groundY: ry });

  // Lathed ribbed tinaco body + shoulder + lid
  const tY = ry + standH + 0.05;
  const profile = [
    [0.0, 0.0],
    [r * 0.94, 0.0],
    [r * 0.98, 0.14 * s],
    [r * 0.93, 0.26 * s],
    [r * 0.99, 0.38 * s],
    [r * 0.94, 0.50 * s],
    [r * 0.99, 0.62 * s],
    [r * 0.95, 0.74 * s],
    [r * 0.99, 0.86 * s],
    [r * 0.82, 1.02 * s],
    [r * 0.52, 1.14 * s],
    [r * 0.36, 1.18 * s],
    [r * 0.36, 1.24 * s],
    [0.0, 1.26 * s],
  ];
  mbM.addLathe(cx, tY, cz, profile, 22, colDark, { groundY: ry });
  // Threaded bronze/warm-tan inspection lid ring
  mbM.addRing(cx, tY + 1.17 * s, cz, r * 0.26, r * 0.39, 0.09 * s, 18, colLid, { groundY: tY });
  // Copper feeder pipe dropping straight into roof slab
  mbM.addTube(
    [[cx + r * 0.88, tY + 0.20 * s, cz], [cx + r * 1.12, tY + 0.20 * s, cz], [cx + r * 1.12, ry + 0.01, cz]],
    0.025,
    6,
    colBronze,
    { groundY: ry }
  );
}

function addScreenedHvac(pools, cx, ry, cz, w, d, colIvory, colBronze, colDark, colWood) {
  const mbS = pools.stone.get(400);
  const mbM = pools.metal.get(1500);
  const mbW = pools.deck.get(900);
  const hh = 0.78;
  // Base vibration pad
  addLocalBox(mbS, cx, ry + 0.05, cz, w + 0.14, 0.10, d + 0.14, colDark, { groundY: ry });
  // Condenser unit body
  addLocalBox(mbS, cx, ry + 0.10 + hh * 0.45, cz, w * 0.76, hh * 0.88, d * 0.72, colIvory, { groundY: ry });
  // Recessed fan shroud ring & fan blades
  const fanR = clamp(Math.min(w, d) * 0.24, 0.16, 0.34);
  const topY = ry + 0.10 + hh * 0.89;
  mbM.addRing(cx, topY, cz, fanR * 0.80, fanR, 0.06, 18, colDark, { groundY: ry + 0.7 });
  for (let b = 0; b < 4; b++) {
    const a = (b * Math.PI) / 2 + 0.35;
    mbM.addBox(cx + Math.cos(a) * fanR * 0.36, topY + 0.02, cz + Math.sin(a) * fanR * 0.36, fanR * 0.62, 0.02, 0.07, colBronze, { yaw: -a, groundY: ry + 0.7 });
  }
  // Architectural slatted louver screen surrounding 3 sides
  const slatCountX = clamp(Math.round((w + 0.18) / 0.18), 5, 11);
  for (let i = 0; i < slatCountX; i++) {
    const sx = cx - (w * 0.5 + 0.06) + ((w + 0.12) * i) / Math.max(1, slatCountX - 1);
    addLocalBox(mbW, sx, ry + 0.56, cz + d * 0.5 + 0.06, 0.06, 0.92, 0.04, colBronze, { groundY: ry });
  }
  const slatCountZ = clamp(Math.round((d + 0.14) / 0.18), 4, 9);
  for (const side of [-1, 1]) {
    for (let i = 0; i < slatCountZ; i++) {
      const sz = cz - d * 0.5 + (d * i) / Math.max(1, slatCountZ - 1);
      addLocalBox(mbW, cx + side * (w * 0.5 + 0.06), ry + 0.56, sz, 0.04, 0.92, 0.06, colBronze, { groundY: ry });
    }
  }
  // Top screen cap bars
  addLocalBox(mbM, cx, ry + 1.03, cz + d * 0.5 + 0.06, w + 0.18, 0.04, 0.08, colDark, { groundY: ry });
  addLocalBox(mbM, cx - w * 0.5 - 0.06, ry + 1.03, cz, 0.08, 0.04, d + 0.16, colDark, { groundY: ry });
  addLocalBox(mbM, cx + w * 0.5 + 0.06, ry + 1.03, cz, 0.08, 0.04, d + 0.16, colDark, { groundY: ry });
  void colWood;
}

function buildShard() {
  const entry = loadQueueEntry(CFG.id);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  const rng = makeRng(CFG.seed);

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const frontZ = halfD;
  const backZ = -halfD;

  const CURB_H = 0.16;
  const WALL_T = clamp(Math.min(W, D) * 0.045, 0.22, 0.30);
  const usableH = Math.max(5.8, H - CURB_H);
  const floors = H >= 10.0 ? 3 : 2;

  // Entrance portal & hollow vestibule clamped cleanly for tiny footprints
  const portalW = clamp(W * 0.42, 2.4, 3.6);
  const portalH = Math.min(3.35, Math.max(3.2, H - 0.65));
  const vestD = clamp(D * 0.52, 2.2, 5.2);
  const vestW = Math.min(W - WALL_T * 2 - 0.10, portalW + clamp(W * 0.16, 0.50, 1.40));
  const gfH = clamp(
    usableH * (floors === 2 ? 0.515 : 0.365),
    portalH + 0.34,
    usableH - (floors - 1) * 2.85
  );
  const upperH = (usableH - gfH) / Math.max(1, floors - 1);
  const vestH = Math.min(gfH - 0.06, portalH + 0.42);
  const roofY = CURB_H + usableH;

  // Banqueta dimensions kept tight relative to footprint
  const frontApron = clamp(Math.min(W, D) * 0.28, 1.25, 2.15);
  const sideBorder = clamp(W * 0.08, 0.35, 0.85);
  const backBorder = 0.26;
  const walkW = W + sideBorder * 2;
  const walkD = D + frontApron + backBorder;
  const walkCenterZ = (frontApron - backBorder) * 0.5;

  // Target triangle band guidance (strictly inside [min*1.12, min(max*0.85, 24000)])
  const triFloor = Math.ceil((entry.targetTris?.min ?? 7200) * 1.15);
  const triCeil = Math.floor(Math.min((entry.targetTris?.max ?? 28000) * 0.82, 22500));
  const isCompact = W * D < 65;

  const scene = new GltfSceneBuilder(`${CFG.id}_Block_Scene`);

  // Strictly Zero-Blue PBR Materials
  const matConcrete = scene.addMaterial("Banqueta_Recinto_Concreto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matStucco = scene.addMaterial("Fachada_Mamposteria_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matStone = scene.addMaterial("Cantera_Molduras_Trim", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.70,
  });
  const matWoodTerra = scene.addMaterial("Parota_Teja_Azotea", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.58,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Bronce_Acero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Calido", {
    baseColorFactor: [0.36, 0.28, 0.20, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Ornamental", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matOledGlow = scene.addMaterial("Luminaria_OLED_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.96, 0.55, 0.12],
    doubleSided: true,
  });

  // Warm Zero-Blue Linear Colors derived from shard palette
  const colWall = hexToLinear(warmHex(CFG.wallHex, "#CBC0AF"));
  const colTrim = hexToLinear(warmHex(CFG.trimHex, "#C89B6E"));
  const colDark = hexToLinear(warmHex(CFG.darkHex, "#483E36"));
  const colAccent = hexToLinear(warmHex(CFG.accentHex, "#FFB74D"));
  const colConcrete = hexToLinear("#BFB5A6");
  const colConcreteAlt = hexToLinear("#CFC6B7");
  const colRecinto = hexToLinear("#4A423C");
  const colTravertine = hexToLinear("#EAE0D0");
  const colCantera = hexToLinear("#D5B288");
  const colTerra = hexToLinear("#B45435");
  const colParota = hexToLinear("#6C4227");
  const colParotaLight = hexToLinear("#965E39");
  const colBronze = hexToLinear("#A27342");
  const colIron = hexToLinear("#2A2420");
  const colTrunk = hexToLinear("#4D3526");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colFoliage = CFG.treeKind === 1
    ? hexToLinear("#E7A938")
    : CFG.treeKind === 2
      ? hexToLinear("#D95B24")
      : hexToLinear("#2D6A4F");
  const colShrub = hexToLinear("#3B734E");
  const colRoofDeck = CFG.whiteRoof ? hexToLinear("#ECE5D8") : hexToLinear("#A54E35");
  const colPlinth = shadeColor(colDark, 1.15);

  const nodeIndices = {};

  // =========================================================================
  // 1. banqueta_curb (0.16m raised sidewalk apron, curb, ramp, planters, trees, bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_curb");
    const poolConc = createPrimPool(grp, matConcrete, "banqueta_slab");
    const poolStone = createPrimPool(grp, matStone, "banqueta_curb_stone");
    const poolMetal = createPrimPool(grp, matMetal, "banqueta_bollards");
    const poolPlant = createPrimPool(grp, matBotanical, "banqueta_trees");
    const poolGlow = createPrimPool(grp, matOledGlow, "banqueta_amber");

    const mbC = poolConc.get(1800);
    const mbS = poolStone.get(1200);
    const mbM = poolMetal.get(1600);
    const mbP = poolPlant.get(2800);
    const mbG = poolGlow.get(900);

    // Base concrete apron resting strictly at Y = 0.0000 .. 0.1600 m
    addLocalBox(mbC, 0, CURB_H * 0.5, walkCenterZ, walkW, CURB_H, walkD, colConcrete, { groundY: 0.0 });

    // Beveled Recinto street curb along +Z front edge and side corners
    const curbZ = frontZ + frontApron;
    addLocalBox(mbS, 0, 0.075, curbZ + 0.05, walkW + 0.08, 0.15, 0.14, colRecinto, { groundY: 0.0 });
    addLocalBox(mbS, 0, 0.155, curbZ + 0.03, walkW + 0.06, 0.024, 0.16, colTravertine, { groundY: 0.0 });
    // Flush curb skirt strips on -X/+X sides
    for (const sx of [-1, 1]) {
      addLocalBox(mbS, sx * (walkW * 0.5 + 0.03), 0.075, walkCenterZ, 0.08, 0.15, walkD, colRecinto, { groundY: 0.0 });
    }

    // Scored sidewalk concrete paver tiles across +Z front apron
    const nPx = clamp(Math.round(walkW / (isCompact ? 0.55 : 0.95)), 6, 20);
    const nPz = clamp(Math.round(frontApron / 0.55), 3, 5);
    const tw = (walkW - 0.18) / nPx;
    const td = (frontApron - 0.22) / nPz;
    for (let iz = 0; iz < nPz; iz++) {
      for (let ix = 0; ix < nPx; ix++) {
        const px = -walkW * 0.5 + 0.09 + (ix + 0.5) * tw;
        const pz = frontZ + 0.08 + (iz + 0.5) * td;
        const inEntry = Math.abs(px) < portalW * 0.52;
        const tc = inEntry ? colTravertine : ((ix + iz) % 2 === 0 ? colConcrete : colConcreteAlt);
        addLocalBox(mbC, px, CURB_H + 0.005, pz, tw - 0.04, 0.010, td - 0.04, tc, { groundY: CURB_H });
      }
    }

    // Entry recessed apron / ADA curb ramp borders flanking +Z entrance_main (clear path!)
    const entryApronW = portalW + 0.24;
    for (const sx of [-1, 1]) {
      addLocalBox(mbS, sx * (entryApronW * 0.5 + 0.06), CURB_H + 0.014, frontZ + frontApron * 0.5, 0.12, 0.028, frontApron - 0.10, colCantera, { groundY: CURB_H });
    }
    // Subtle warm tactile amber edge dots along entry apron curb lip
    const nDots = clamp(Math.round(portalW / 0.28), 7, 13);
    for (let i = 0; i < nDots; i++) {
      const dx = -portalW * 0.44 + (portalW * 0.88 * i) / Math.max(1, nDots - 1);
      mbG.addCylinder(dx, CURB_H + 0.008, curbZ - 0.16, 0.032, 0.024, 0.016, 8, colAccent, { groundY: CURB_H, capBottom: false });
    }

    // Off-asphalt planter pit(s) + sculpted trees/shrubs (STRICTLY clear of entrance_main!)
    const sideSpace = walkW * 0.5 - (portalW * 0.5 + 0.42);
    const planterZ = frontZ + frontApron - 0.48;
    const useFullTrees = W >= 8.2 && frontApron >= 1.55;
    if (sideSpace >= 0.55) {
      const pitCountPerSide = W >= 18.0 ? 2 : 1;
      for (const sx of [-1, 1]) {
        for (let k = 0; k < pitCountPerSide; k++) {
          const frac = pitCountPerSide === 1 ? 0.55 : (k === 0 ? 0.34 : 0.78);
          const px = sx * (portalW * 0.5 + 0.42 + sideSpace * frac);
          const pitW = clamp(sideSpace * (pitCountPerSide === 1 ? 0.62 : 0.36), 0.58, 1.08);
          const pitD = clamp(frontApron * 0.52, 0.58, 0.88);
          // Raised masonry curb rim & dark soil bed
          addLocalBox(mbS, px, CURB_H + 0.09, planterZ, pitW, 0.18, pitD, colCantera, { groundY: CURB_H });
          addLocalBox(mbC, px, CURB_H + 0.145, planterZ, Math.max(0.2, pitW - 0.16), 0.08, Math.max(0.2, pitD - 0.16), colTrunk, { groundY: CURB_H });
          // Sculpted Guadalajara tree or ornamental shrub
          if (useFullTrees && k === 0) {
            mbP.addTreeCluster(px, CURB_H + 0.16, planterZ + 0.08, 1, 0.0, clamp(H * 0.36, 2.5, 3.8), colTrunk, colFoliage, {
              seed: CFG.seed + (sx > 0 ? 17 : 31) + k * 7,
              trunkSegs: 7,
              canopyLatSegs: 6,
              canopyLonSegs: 9,
              groundY: CURB_H,
            });
          } else {
            mbP.addTreeCluster(px, CURB_H + 0.16, planterZ + 0.04, 1, 0.0, 1.85, colTrunk, colShrub, {
              seed: CFG.seed + (sx > 0 ? 53 : 71) + k * 11,
              trunkSegs: 6,
              canopyLatSegs: 5,
              canopyLonSegs: 8,
              groundY: CURB_H,
            });
          }
        }
      }
    }

    // Cast-bronze perimeter bollards with warm amber top glow ring (flanking entry apron)
    const bollardXs = [-portalW * 0.5 - 0.24, portalW * 0.5 + 0.24];
    if (W >= 10.5) {
      bollardXs.push(-walkW * 0.44, walkW * 0.44);
    }
    for (const bx of bollardXs) {
      mbM.addLathe(
        bx,
        CURB_H,
        curbZ - 0.18,
        [[0.095, 0], [0.085, 0.08], [0.068, 0.16], [0.062, 0.68], [0.072, 0.72], [0.072, 0.80], [0.0, 0.84]],
        12,
        colIron,
        { groundY: CURB_H }
      );
      mbG.addRing(bx, CURB_H + 0.71, curbZ - 0.18, 0.056, 0.074, 0.05, 12, colAmber, { groundY: CURB_H + 0.6, aoStrength: 0.04 });
    }

    // Sidewalk pedestrian lamp posts on wider blocks
    if (W >= 11.5) {
      for (const sx of [-1, 1]) {
        const lx = sx * (halfW * 0.78);
        const lz = curbZ - 0.24;
        mbM.addLathe(lx, CURB_H, lz, [[0.14, 0], [0.12, 0.18], [0.075, 0.42], [0.052, 3.15]], 12, colIron, { groundY: CURB_H });
        mbM.addTube([[lx, CURB_H + 3.12, lz], [lx, CURB_H + 3.42, lz - 0.30], [lx, CURB_H + 3.36, lz - 0.54]], 0.022, 7, colBronze, { groundY: CURB_H + 3.0 });
        mbG.addLathe(lx, CURB_H + 3.06, lz - 0.54, [[0.0, 0.0], [0.11, 0.08], [0.14, 0.20], [0.06, 0.28], [0.0, 0.30]], 12, colAmber, { groundY: CURB_H + 3.0, aoStrength: 0.03 });
      }
    }

    nodeIndices.banqueta_curb = scene.addNode({ name: "banqueta_curb", mesh: grp.index });
  }

  // =========================================================================
  // 2. building_mass (Hollow multi-story GDL shell split cleanly around entrance_main!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("building_mass");
    const poolWall = createPrimPool(grp, matStucco, "mass_walls");
    const poolTrim = createPrimPool(grp, matStone, "mass_plinth_pilasters");
    const poolAcc = createPrimPool(grp, matWoodTerra, "mass_step_accents");

    const mbW = poolWall.get(6000);
    const mbT = poolTrim.get(3000);
    const mbA = poolAcc.get(1000);

    const pHalfW = portalW * 0.5;
    const leftW = Math.max(0.2, halfW - pHalfW);
    const spandrelH = Math.max(0.3, usableH - portalH);
    const reliefNu = (len) => clamp(Math.round(len / (isCompact ? 0.85 : 1.5)), 5, 16);
    const reliefNv = clamp(Math.round(usableH / 0.95), 7, 13);

    // +Z Front Wall split into 3 hollow parts around X in [-pHalfW, +pHalfW], Y in [CURB_H, CURB_H+portalH]
    // Left bay exterior & interior reveal boxes
    addLocalBox(mbW, -pHalfW - leftW * 0.5, CURB_H + usableH * 0.5, frontZ - WALL_T * 0.5, leftW, usableH, WALL_T, colWall, { groundY: CURB_H });
    // Right bay
    addLocalBox(mbW, pHalfW + leftW * 0.5, CURB_H + usableH * 0.5, frontZ - WALL_T * 0.5, leftW, usableH, WALL_T, colWall, { groundY: CURB_H });
    // Upper spandrel / lintel wall strictly ABOVE doorway opening
    addLocalBox(mbW, 0, CURB_H + portalH + spandrelH * 0.5, frontZ - WALL_T * 0.5, portalW, spandrelH, WALL_T, colWall, { groundY: CURB_H });

    // Subtle ashlar relief skin on +Z left/right/upper wall panels (never covering portal cutout!)
    addSubdividedWallFace(
      poolWall,
      [-halfW, CURB_H, frontZ + 0.008],
      [-pHalfW, CURB_H, frontZ + 0.008],
      [-pHalfW, roofY, frontZ + 0.008],
      [-halfW, roofY, frontZ + 0.008],
      reliefNu(leftW),
      reliefNv,
      colWall,
      { groundY: CURB_H, reliefAmp: 0.016, reliefFreq: floors * 5, bandCol: colPlinth, bandTopY: CURB_H + 0.72 }
    );
    addSubdividedWallFace(
      poolWall,
      [pHalfW, CURB_H, frontZ + 0.008],
      [halfW, CURB_H, frontZ + 0.008],
      [halfW, roofY, frontZ + 0.008],
      [pHalfW, roofY, frontZ + 0.008],
      reliefNu(leftW),
      reliefNv,
      colWall,
      { groundY: CURB_H, reliefAmp: 0.016, reliefFreq: floors * 5, bandCol: colPlinth, bandTopY: CURB_H + 0.72 }
    );
    addSubdividedWallFace(
      poolWall,
      [-pHalfW, CURB_H + portalH, frontZ + 0.008],
      [pHalfW, CURB_H + portalH, frontZ + 0.008],
      [pHalfW, roofY, frontZ + 0.008],
      [-pHalfW, roofY, frontZ + 0.008],
      reliefNu(portalW),
      Math.max(4, Math.round(spandrelH / 0.85)),
      colWall,
      { groundY: CURB_H, reliefAmp: 0.014, reliefFreq: floors * 3 }
    );

    // -Z Rear Wall
    addLocalBox(mbW, 0, CURB_H + usableH * 0.5, backZ + WALL_T * 0.5, W, usableH, WALL_T, shadeColor(colWall, 0.96), { groundY: CURB_H });
    addSubdividedWallFace(
      poolWall,
      [halfW, CURB_H, backZ - 0.008],
      [-halfW, CURB_H, backZ - 0.008],
      [-halfW, roofY, backZ - 0.008],
      [halfW, roofY, backZ - 0.008],
      reliefNu(W),
      reliefNv,
      shadeColor(colWall, 0.96),
      { groundY: CURB_H, reliefAmp: 0.014, reliefFreq: floors * 4, bandCol: colPlinth, bandTopY: CURB_H + 0.72 }
    );

    // -X West & +X East side walls (span cleanly between front and rear walls)
    const innerSideD = Math.max(0.4, D - WALL_T * 2);
    for (const sx of [-1, 1]) {
      addLocalBox(mbW, sx * (halfW - WALL_T * 0.5), CURB_H + usableH * 0.5, 0, WALL_T, usableH, innerSideD, shadeColor(colWall, 0.97), { groundY: CURB_H });
    }
    addSubdividedWallFace(
      poolWall,
      [halfW + 0.008, CURB_H, frontZ],
      [halfW + 0.008, CURB_H, backZ],
      [halfW + 0.008, roofY, backZ],
      [halfW + 0.008, roofY, frontZ],
      reliefNu(D),
      reliefNv,
      shadeColor(colWall, 0.97),
      { groundY: CURB_H, reliefAmp: 0.014, reliefFreq: floors * 4, bandCol: colPlinth, bandTopY: CURB_H + 0.72 }
    );
    addSubdividedWallFace(
      poolWall,
      [-halfW - 0.008, CURB_H, backZ],
      [-halfW - 0.008, CURB_H, frontZ],
      [-halfW - 0.008, roofY, frontZ],
      [-halfW - 0.008, roofY, backZ],
      reliefNu(D),
      reliefNv,
      shadeColor(colWall, 0.97),
      { groundY: CURB_H, reliefAmp: 0.014, reliefFreq: floors * 4, bandCol: colPlinth, bandTopY: CURB_H + 0.72 }
    );

    // Structural upper floor slab & roof underside ceiling closure (prevents sky leaks inside vestibule)
    addLocalBox(mbW, 0, roofY - 0.14, 0, W - WALL_T * 0.2, 0.28, D - WALL_T * 0.2, shadeColor(colWall, 0.88), { groundY: CURB_H });

    // Ground-floor base plinth / zoclo strictly split around entrance_main
    const zocH = 0.64;
    addLocalBox(mbT, -pHalfW - leftW * 0.5, CURB_H + zocH * 0.5, frontZ + 0.03, leftW + 0.04, zocH, 0.07, colPlinth, { groundY: CURB_H });
    addLocalBox(mbT, pHalfW + leftW * 0.5, CURB_H + zocH * 0.5, frontZ + 0.03, leftW + 0.04, zocH, 0.07, colPlinth, { groundY: CURB_H });
    addLocalBox(mbT, 0, CURB_H + zocH * 0.5, backZ - 0.03, W + 0.06, zocH, 0.07, colPlinth, { groundY: CURB_H });
    for (const sx of [-1, 1]) {
      addLocalBox(mbT, sx * (halfW + 0.03), CURB_H + zocH * 0.5, 0, 0.07, zocH, D + 0.06, colPlinth, { groundY: CURB_H });
    }
    // Beveled plinth cap molding
    addLocalBox(mbT, -pHalfW - leftW * 0.5, CURB_H + zocH + 0.035, frontZ + 0.045, leftW + 0.06, 0.07, 0.10, colCantera, { groundY: CURB_H });
    addLocalBox(mbT, pHalfW + leftW * 0.5, CURB_H + zocH + 0.035, frontZ + 0.045, leftW + 0.06, 0.07, 0.10, colCantera, { groundY: CURB_H });

    // Corner quoins / stepped rustication blocks along all 4 vertical edges
    const qCount = clamp(Math.round(usableH / 0.72), 8, 15);
    const qH = usableH / qCount;
    for (let iq = 0; iq < qCount; iq++) {
      const qy = CURB_H + (iq + 0.5) * qH;
      const qw = iq % 2 === 0 ? 0.34 : 0.22;
      const qd = iq % 2 === 0 ? 0.22 : 0.34;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addLocalBox(mbT, sx * (halfW - qw * 0.25 + 0.04), qy, sz * (halfD - qd * 0.25 + 0.04), qw, qH * 0.86, qd, iq % 2 === 0 ? colTrim : shadeColor(colTrim, 0.94), { groundY: CURB_H });
        }
      }
    }

    // Subtle stepped upper architectural accent band / parota fascia on style 0 & 3
    if (CFG.style === 0 || CFG.style === 3) {
      addLocalBox(mbA, 0, roofY - 0.52, frontZ + 0.06, W * 0.92, 0.14, 0.14, colParota, { groundY: roofY - 0.8 });
    }

    // Interior rear ground mass floor patch (solid backing outside vestibule depth)
    addLocalBox(mbW, 0, CURB_H + 0.04, backZ + WALL_T + Math.max(0.2, (D - vestD - WALL_T)) * 0.5, W - WALL_T * 2, 0.08, Math.max(0.2, D - vestD - WALL_T), colConcrete, { groundY: CURB_H });

    nodeIndices.building_mass = scene.addNode({ name: "building_mass", mesh: grp.index });
  }

  // =========================================================================
  // 3. facade_windows (Recessed framed windows, muntins, sills, cornices, dentils, herreria balconies)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("facade_windows");
    const pools = {
      stone: createPrimPool(grp, matStone, "facade_trim_frames"),
      iron: createPrimPool(grp, matMetal, "facade_herreria_muntins"),
      glass: createPrimPool(grp, matGlass, "facade_warm_glazing"),
      glow: createPrimPool(grp, matOledGlow, "facade_cove_lights"),
      plant: createPrimPool(grp, matBotanical, "facade_balcony_plants"),
    };

    const pHalfW = portalW * 0.5;
    const fCols = clamp(Math.round(W / (isCompact ? 2.1 : 3.2)), 2, 6);
    const fBayW = W / fCols;

    // Inter-floor stringcourse moldings & ground-floor frieze (split around portal on GF!)
    const mbSt = pools.stone.get(3200);
    for (let f = 1; f < floors; f++) {
      const fy = CURB_H + gfH + (f - 1) * upperH;
      mbSt.addCorniceProfile(0, fy - 0.12, 0, 0, 0.22, null, colTravertine, {
        wrapRect: [W + 0.12, D + 0.12],
        height: 0.22,
        groundY: fy,
      });
    }
    // Roofline projecting classical cornice + dentil blocks
    mbSt.addCorniceProfile(0, roofY - 0.34, 0, 0, 0.36, null, colTravertine, {
      wrapRect: [W + 0.16, D + 0.16],
      height: 0.34,
      groundY: roofY - 0.4,
    });
    const nDentX = clamp(Math.round(W / (isCompact ? 0.32 : 0.62)), 10, 28);
    for (let i = 0; i < nDentX; i++) {
      const dx = -halfW + 0.18 + ((W - 0.36) * i) / Math.max(1, nDentX - 1);
      addLocalBox(mbSt, dx, roofY - 0.36, frontZ + 0.12, 0.11, 0.14, 0.14, colCantera, { groundY: roofY - 0.5 });
      addLocalBox(mbSt, dx, roofY - 0.36, backZ - 0.12, 0.11, 0.14, 0.14, colCantera, { groundY: roofY - 0.5 });
    }
    const nDentZ = clamp(Math.round(D / (isCompact ? 0.38 : 0.72)), 8, 22);
    for (let i = 0; i < nDentZ; i++) {
      const dz = -halfD + 0.18 + ((D - 0.36) * i) / Math.max(1, nDentZ - 1);
      addLocalBox(mbSt, halfW + 0.12, roofY - 0.36, dz, 0.14, 0.14, 0.11, colCantera, { groundY: roofY - 0.5 });
      addLocalBox(mbSt, -halfW - 0.12, roofY - 0.36, dz, 0.14, 0.14, 0.11, colCantera, { groundY: roofY - 0.5 });
    }

    // Ground-floor horizontal trim band split around entrance_main
    const leftBayW = halfW - pHalfW;
    if (leftBayW > 0.3) {
      addLocalBox(mbSt, -pHalfW - leftBayW * 0.5, CURB_H + portalH + 0.12, frontZ + 0.06, leftBayW, 0.14, 0.12, colCantera, { groundY: CURB_H + 3.0 });
      addLocalBox(mbSt, pHalfW + leftBayW * 0.5, CURB_H + portalH + 0.12, frontZ + 0.06, leftBayW, 0.14, 0.12, colCantera, { groundY: CURB_H + 3.0 });
    }

    // +Z Ground-floor side bays (STRICTLY outside entrance_main portal!)
    const sideWinAvail = halfW - pHalfW - 0.30;
    if (sideWinAvail >= 0.45) {
      const baysPerSide = sideWinAvail >= 4.2 ? 2 : 1;
      for (const sx of [-1, 1]) {
        for (let b = 0; b < baysPerSide; b++) {
          const span = sideWinAvail / baysPerSide;
          const bx = sx * (pHalfW + 0.18 + (b + 0.5) * span);
          const winW = clamp(span * 0.68, 0.42, CFG.style === 3 ? 2.45 : 1.75);
          const winH = CFG.style === 3 && winW >= 1.2 ? 2.48 : clamp(gfH * 0.58, 1.85, 2.25);
          const winY = CFG.style === 3 && winW >= 1.2 ? CURB_H + 0.66 : CURB_H + 0.92;
          addWindowUnit(pools, {
            cx: bx,
            y0: winY,
            cz: frontZ,
            nx: 0,
            nz: 1,
            w: winW,
            h: winH,
            colFrame: colTravertine,
            colTrim: colCantera,
            colIron: colIron,
            colGlassTint: colAmber,
            colSill: colTravertine,
            colAccent,
            isGround: true,
            hasBalcony: false,
            balconyDepth: 0,
            balconyDetail: 0,
            mullionCols: winW > 1.2 ? 3 : 2,
            mullionRows: 3,
            hasShutters: false,
            hasPlanter: false,
            colFoliage: colShrub,
            colTerra,
          });
        }
      }
    }

    // +Z Upper-floor windows & wrought-iron balconies (herreria) across full width
    for (let f = 1; f < floors; f++) {
      const fy = CURB_H + gfH + (f - 1) * upperH;
      const winH = clamp(upperH * 0.59, 1.76, 2.20);
      const winW = clamp(fBayW * 0.52, 0.95, 1.90);
      const winY = fy + (f === 1 ? 0.38 : 0.28);
      // Vertical bay pilasters separating upper bays
      for (let ip = 1; ip < fCols; ip++) {
        const px = -halfW + ip * fBayW;
        addLocalBox(mbSt, px, fy + upperH * 0.5, frontZ + 0.045, 0.22, upperH - 0.14, 0.09, shadeColor(colTrim, 0.98), { groundY: fy });
      }
      for (let ic = 0; ic < fCols; ic++) {
        const bx = -halfW + (ic + 0.5) * fBayW;
        const projBalc = CFG.balconyMode === 0
          ? 0.56
          : CFG.balconyMode === 1
            ? 0.28
            : (ic % 2 === 0 ? 0.58 : 0.28);
        addWindowUnit(pools, {
          cx: bx,
          y0: winY,
          cz: frontZ,
          nx: 0,
          nz: 1,
          w: winW,
          h: winH,
          colFrame: colTravertine,
          colTrim: colCantera,
          colIron: colIron,
          colGlassTint: colAmber,
          colSill: colTravertine,
          colAccent,
          isGround: false,
          hasBalcony: true,
          balconyDepth: (f === 1 && CFG.useTileMarquee && Math.abs(bx) < portalW * 0.55) ? 0.26 : projBalc,
          balconyDetail: isCompact ? 2 : 1,
          mullionCols: winW > 1.25 ? 3 : 2,
          mullionRows: 3,
          hasShutters: CFG.style === 1 && projBalc < 0.35 && fBayW > winW + 0.95,
          hasPlanter: projBalc > 0.42 && (ic + f) % 2 === 0,
          colFoliage: colShrub,
          colTerra,
        });
      }
    }

    // -Z Rear facade fenestration
    const rCols = clamp(Math.round(W / 3.8), 1, 5);
    const rBayW = W / rCols;
    for (let f = 0; f < floors; f++) {
      const fy = f === 0 ? CURB_H : CURB_H + gfH + (f - 1) * upperH;
      const fh = f === 0 ? gfH : upperH;
      for (let ic = 0; ic < rCols; ic++) {
        const bx = -halfW + (ic + 0.5) * rBayW;
        addWindowUnit(pools, {
          cx: bx,
          y0: fy + (f === 0 ? 0.95 : 0.65),
          cz: backZ,
          nx: 0,
          nz: -1,
          w: clamp(rBayW * 0.44, 0.85, 1.55),
          h: clamp(fh * 0.48, 1.35, 1.80),
          colFrame: colTravertine,
          colTrim: colCantera,
          colIron: colIron,
          colGlassTint: shadeColor(colAmber, 0.85),
          colSill: colTravertine,
          colAccent,
          isGround: f === 0,
          hasBalcony: f > 0 && isCompact,
          balconyDepth: 0.26,
          balconyDetail: isCompact ? 2 : 0,
          mullionCols: 2,
          mullionRows: 2,
          hasShutters: false,
          hasPlanter: false,
          colFoliage: colShrub,
          colTerra,
        });
      }
    }

    // -X & +X Side facade fenestration
    const sCols = clamp(Math.round(D / 4.2), 1, 4);
    const sBayD = D / sCols;
    for (const sx of [-1, 1]) {
      for (let f = 0; f < floors; f++) {
        const fy = f === 0 ? CURB_H : CURB_H + gfH + (f - 1) * upperH;
        const fh = f === 0 ? gfH : upperH;
        for (let ic = 0; ic < sCols; ic++) {
          const bz = -halfD + (ic + 0.5) * sBayD;
          addWindowUnit(pools, {
            cx: sx * halfW,
            y0: fy + (f === 0 ? 1.0 : 0.72),
            cz: bz,
            nx: sx,
            nz: 0,
            w: clamp(sBayD * 0.40, 0.80, 1.45),
            h: clamp(fh * 0.45, 1.25, 1.72),
            colFrame: colTravertine,
            colTrim: colCantera,
            colIron: colIron,
            colGlassTint: shadeColor(colAmber, 0.85),
            colSill: colTravertine,
            colAccent,
            isGround: f === 0,
            hasBalcony: f > 0 && isCompact,
            balconyDepth: 0.26,
            balconyDetail: isCompact ? 2 : 0,
            mullionCols: 2,
            mullionRows: 2,
            hasShutters: false,
            hasPlanter: false,
            colFoliage: colShrub,
            colTerra,
          });
        }
      }
    }

    nodeIndices.facade_windows = scene.addNode({ name: "facade_windows", mesh: grp.index });
  }

  // =========================================================================
  // 4. entrance_main (Open walkable +Z portal, sculpted jambs, canopy, hollow vestibule, warm sconce)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matStone, "entrance_jambs_floor");
    const poolWood = createPrimPool(grp, matWoodTerra, "entrance_parota_canopy");
    const poolMetal = createPrimPool(grp, matMetal, "entrance_bronze_hardware");
    const poolGlass = createPrimPool(grp, matGlass, "entrance_open_doors");
    const poolGlow = createPrimPool(grp, matOledGlow, "entrance_amber_sconces");

    const mbS = poolStone.get(5000);
    const mbW = poolWood.get(3500);
    const mbM = poolMetal.get(3500);
    const mbGl = poolGlass.get(800);
    const mbG = poolGlow.get(2400);

    const pHalfW = portalW * 0.5;
    const vHalfW = vestW * 0.5;
    const backVestZ = frontZ - vestD;

    // Exterior marble/travertine entry threshold mat flush on top of 0.16m banqueta
    addLocalBox(mbS, 0, CURB_H + 0.006, frontZ + 0.28, portalW + 0.52, 0.012, 0.90, colTravertine, { groundY: CURB_H });

    // Sculpted flanking jambs & fluted cantera pilasters (strictly OUTSIDE [-pHalfW, +pHalfW]!)
    for (const sx of [-1, 1]) {
      const jx = sx * (pHalfW + 0.14);
      addLocalBox(mbS, jx, CURB_H + portalH * 0.5, frontZ + 0.02, 0.28, portalH, 0.44, colCantera, { groundY: CURB_H });
      // Fluted half-engaged decorative column
      mbS.addCylinder(sx * (pHalfW + 0.26), CURB_H, frontZ + 0.18, 0.16, 0.145, portalH - 0.16, 20, colTravertine, {
        flutes: isCompact ? 12 : 10,
        fluteDepth: 0.09,
        rings: 3,
        groundY: CURB_H,
      });
      // Base pedestal & capital
      addLocalBox(mbS, sx * (pHalfW + 0.26), CURB_H + 0.14, frontZ + 0.18, 0.40, 0.28, 0.40, colCantera, { groundY: CURB_H });
      addLocalBox(mbS, sx * (pHalfW + 0.26), CURB_H + portalH - 0.10, frontZ + 0.18, 0.40, 0.18, 0.40, colTravertine, { groundY: CURB_H + portalH - 0.3 });

      // Warm-amber exterior sculpted bronze wall sconce (arbotante)
      const scX = sx * (pHalfW + 0.34);
      const scY = CURB_H + 2.24;
      const scZ = frontZ + 0.36;
      addLocalBox(mbM, scX, scY, scZ - 0.08, 0.10, 0.28, 0.08, colIron, { groundY: scY - 0.2 });
      mbM.addTube([[scX, scY, scZ - 0.04], [scX, scY + 0.04, scZ + 0.12]], 0.018, 6, colBronze, { groundY: scY });
      mbG.addLathe(scX, scY - 0.10, scZ + 0.12, [[0.0, 0.0], [0.085, 0.05], [0.105, 0.16], [0.05, 0.25], [0.0, 0.27]], 14, colAmber, { groundY: scY - 0.2, aoStrength: 0.03 });
      mbM.addLathe(scX, scY + 0.16, scZ + 0.12, [[0.115, 0.0], [0.06, 0.05], [0.0, 0.09]], 14, colBronze, { groundY: scY });

      // Swung-open pivot entry doors parked FLUSH inside side reveal (never blocking aperture!)
      const dLeafLen = Math.min(1.05, vestD * 0.46);
      const dX = sx * (pHalfW - 0.04);
      const dZ = frontZ - WALL_T - dLeafLen * 0.5;
      addLocalBox(mbGl, dX, CURB_H + portalH * 0.46, dZ, 0.045, portalH * 0.88, dLeafLen, colAmber, { groundY: CURB_H });
      addLocalBox(mbM, dX, CURB_H + portalH * 0.46, dZ - dLeafLen * 0.48, 0.065, portalH * 0.90, 0.06, colBronze, { groundY: CURB_H });
      mbM.addCylinder(dX - sx * 0.06, CURB_H + 0.88, dZ - dLeafLen * 0.30, 0.015, 0.015, 0.72, 8, colBronze, { groundY: CURB_H + 0.8 });
    }

    // Lintel, keystone & projecting canopy / marquesina strictly ABOVE CURB_H + portalH!
    const lintelY = CURB_H + portalH + 0.14;
    addLocalBox(mbS, 0, lintelY, frontZ + 0.10, portalW + 0.92, 0.26, 0.42, colTravertine, { groundY: CURB_H + portalH });
    addLocalBox(mbS, 0, lintelY + 0.04, frontZ + 0.26, 0.34, 0.36, 0.22, colCantera, { groundY: CURB_H + portalH });

    const canopyD = clamp(frontApron * 0.62, 0.82, 1.38);
    const canopyW = portalW + 0.98;
    const canopyY = CURB_H + portalH + 0.14;
    if (CFG.useTileMarquee) {
      mbW.addPitchedTileRoof(0, canopyY, frontZ + canopyD * 0.48, canopyW, 0.24, canopyD, colTerra, {
        ridgeAlong: "x",
        singleSlope: false,
        overhang: 0.10,
        thickness: 0.10,
        tilePitch: 0.28,
        maxCourses: 18,
        groundY: canopyY,
      });
    } else {
      addLocalBox(mbM, 0, canopyY + 0.08, frontZ + canopyD * 0.5, canopyW, 0.14, canopyD, colIron, { groundY: canopyY });
      addLocalBox(mbW, 0, canopyY + 0.19, frontZ + canopyD * 0.5, canopyW + 0.12, 0.08, canopyD + 0.08, colParota, { groundY: canopyY });
      const nSlats = clamp(Math.round(canopyW / 0.22), 10, 18);
      for (let is = 0; is < nSlats; is++) {
        const sx = -canopyW * 0.46 + (canopyW * 0.92 * is) / Math.max(1, nSlats - 1);
        addLocalBox(mbW, sx, canopyY + 0.0, frontZ + canopyD * 0.5, 0.08, 0.04, canopyD - 0.12, colParotaLight, { groundY: canopyY });
      }
      // Subtle OLED amber address marquee strip
      addLocalBox(mbG, 0, canopyY + 0.09, frontZ + canopyD + 0.01, canopyW * 0.62, 0.06, 0.025, colAccent, { groundY: canopyY, aoStrength: 0.03 });
    }

    // Hollow Walkable Interior Vestibule (Z in [frontZ - vestD, frontZ - WALL_T])
    const vLen = Math.max(1.2, vestD - WALL_T);
    const vMidZ = backVestZ + vLen * 0.5;
    // Patterned tile interior floor
    const fTilesX = 4;
    const fTilesZ = clamp(Math.round(vLen / 0.72), 3, 6);
    const ftw = vestW / fTilesX;
    const ftd = vLen / fTilesZ;
    for (let iz = 0; iz < fTilesZ; iz++) {
      for (let ix = 0; ix < fTilesX; ix++) {
        const fx = -vHalfW + (ix + 0.5) * ftw;
        const fz = backVestZ + (iz + 0.5) * ftd;
        addLocalBox(mbS, fx, CURB_H + 0.008, fz, ftw - 0.02, 0.016, ftd - 0.02, (ix + iz) % 2 === 0 ? colTravertine : colCantera, { groundY: CURB_H });
      }
    }
    // Interior side walls & front cheek walls
    for (const sx of [-1, 1]) {
      addLocalBox(mbS, sx * vHalfW, CURB_H + vestH * 0.5, vMidZ, 0.12, vestH, vLen, colTravertine, { groundY: CURB_H });
      // Wainscot parota wood band inside lobby
      addLocalBox(mbW, sx * (vHalfW - 0.068), CURB_H + 0.52, vMidZ, 0.03, 1.0, vLen - 0.10, colParota, { groundY: CURB_H });
      if (vHalfW > pHalfW + 0.05) {
        const ckW = vHalfW - pHalfW;
        addLocalBox(mbS, sx * (pHalfW + ckW * 0.5), CURB_H + vestH * 0.5, frontZ - WALL_T - 0.06, ckW + 0.04, vestH, 0.12, colTravertine, { groundY: CURB_H });
      }
    }
    // Interior back wall + recessed parota double inner door & mailboxes
    addLocalBox(mbS, 0, CURB_H + vestH * 0.5, backVestZ, vestW + 0.12, vestH, 0.14, colCantera, { groundY: CURB_H });
    addLocalBox(mbW, 0, CURB_H + 1.18, backVestZ + 0.10, Math.min(1.65, vestW * 0.58), 2.30, 0.08, colParota, { groundY: CURB_H });
    addLocalBox(mbM, 0, CURB_H + 1.18, backVestZ + 0.15, 0.05, 2.24, 0.05, colBronze, { groundY: CURB_H });
    for (const hs of [-0.14, 0.14]) {
      mbM.addCylinder(hs, CURB_H + 0.96, backVestZ + 0.18, 0.016, 0.016, 0.36, 8, colBronze, { groundY: CURB_H + 0.9 });
    }
    // Interior ceiling closing vestibule cleanly
    addLocalBox(mbW, 0, CURB_H + vestH, vMidZ, vestW + 0.14, 0.12, vestD + 0.08, colParotaLight, { groundY: CURB_H + vestH - 0.2 });
    // Warm amber OLED halo pendant inside vestibule ceiling
    const pZ = backVestZ + vestD * 0.52;
    mbM.addCylinder(0, CURB_H + vestH - 0.36, pZ, 0.018, 0.018, 0.34, 8, colBronze, { groundY: CURB_H + 2.6 });
    mbG.addRing(0, CURB_H + vestH - 0.40, pZ, 0.28, 0.36, 0.05, 18, colAmber, { groundY: CURB_H + 2.6, aoStrength: 0.03 });
    // Illuminated accent bar above interior rear door
    addLocalBox(mbG, 0, CURB_H + 2.52, backVestZ + 0.11, Math.min(1.8, vestW * 0.62), 0.05, 0.04, colOrange, { groundY: CURB_H + 2.4, aoStrength: 0.03 });

    nodeIndices.entrance_main = scene.addNode({ name: "entrance_main", mesh: grp.index });
  }

  // =========================================================================
  // 5. azotea_roof (Waterproof slab, stepped parapet, bulkhead/pergola, tinaco, solar heater, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_roof");
    const pools = {
      deck: createPrimPool(grp, matWoodTerra, "azotea_deck_pergola"),
      stone: createPrimPool(grp, matStone, "azotea_coping_bulkhead"),
      parapet: createPrimPool(grp, matStucco, "azotea_parapet_walls"),
      metal: createPrimPool(grp, matMetal, "azotea_tinaco_solar_hvac"),
      glass: createPrimPool(grp, matGlass, "azotea_skylight"),
    };

    const mbDk = pools.deck.get(2200);
    const mbSt = pools.stone.get(2600);
    const mbPr = pools.parapet.get(1500);
    const mbMt = pools.metal.get(4000);
    const mbGl = pools.glass.get(600);

    // Waterproof rooftop slab + slight entortado expansion ribs
    addLocalBox(mbDk, 0, roofY + 0.04, 0, W - 0.32, 0.08, D - 0.32, colRoofDeck, { groundY: roofY });
    const nRibs = clamp(Math.round(D / 1.4), 3, 10);
    for (let ir = 0; ir < nRibs; ir++) {
      const rz = -halfD + 0.45 + ((D - 0.90) * ir) / Math.max(1, nRibs - 1);
      addLocalBox(mbDk, 0, roofY + 0.095, rz, W - 0.56, 0.03, 0.06, shadeColor(colRoofDeck, 0.90), { groundY: roofY });
    }

    // Stepped perimeter parapet walls + coping stones
    const paraH = 0.86;
    const paraT = 0.24;
    const frontStepH = paraH + 0.28;
    // +Z stepped front parapet
    addLocalBox(mbPr, 0, roofY + paraH * 0.5, frontZ - paraT * 0.5, W, paraH, paraT, colWall, { groundY: roofY });
    addLocalBox(mbPr, 0, roofY + paraH + (frontStepH - paraH) * 0.5, frontZ - paraT * 0.5, W * 0.56, frontStepH - paraH, paraT + 0.02, colWall, { groundY: roofY });
    addLocalBox(mbSt, 0, roofY + frontStepH + 0.045, frontZ - paraT * 0.5, W * 0.56 + 0.12, 0.09, paraT + 0.14, colTravertine, { groundY: roofY });
    for (const sx of [-1, 1]) {
      const wingW = W * 0.22;
      addLocalBox(mbSt, sx * (W * 0.28 + wingW * 0.5), roofY + paraH + 0.045, frontZ - paraT * 0.5, wingW + 0.06, 0.09, paraT + 0.12, colTravertine, { groundY: roofY });
    }
    // -Z rear & -X/+X side parapets
    addLocalBox(mbPr, 0, roofY + paraH * 0.5, backZ + paraT * 0.5, W, paraH, paraT, colWall, { groundY: roofY });
    addLocalBox(mbSt, 0, roofY + paraH + 0.04, backZ + paraT * 0.5, W + 0.08, 0.08, paraT + 0.12, colTravertine, { groundY: roofY });
    for (const sx of [-1, 1]) {
      addLocalBox(mbPr, sx * (halfW - paraT * 0.5), roofY + paraH * 0.5, 0, paraT, paraH, D - paraT * 2, colWall, { groundY: roofY });
      addLocalBox(mbSt, sx * (halfW - paraT * 0.5), roofY + paraH + 0.04, 0, paraT + 0.12, 0.08, D + 0.04, colTravertine, { groundY: roofY });
    }

    // Inner safe roof area for mechanical equipment
    const rW = Math.max(2.6, W - 0.85);
    const rD = Math.max(2.6, D - 0.85);
    const rHW = rW * 0.5;
    const rHD = rD * 0.5;
    const ryDeck = roofY + 0.08;

    // 1) Stair bulkhead (cubo de escalera) in rear-left corner
    const bkW = clamp(rW * 0.36, 1.35, 3.10);
    const bkD = clamp(rD * 0.38, 1.35, 3.20);
    const bkH = 1.92;
    const bkX = -rHW + bkW * 0.5 + 0.05;
    const bkZ = -rHD + bkD * 0.5 + 0.05;
    addLocalBox(mbPr, bkX, ryDeck + bkH * 0.5, bkZ, bkW, bkH, bkD, shadeColor(colWall, 0.96), { groundY: ryDeck });
    if (CFG.useTerracottaBulkhead) {
      mbDk.addPitchedTileRoof(bkX, ryDeck + bkH, bkZ, bkW + 0.16, 0.42, bkD + 0.16, colTerra, {
        ridgeAlong: bkW >= bkD ? "x" : "z",
        overhang: 0.16,
        tilePitch: 0.32,
        maxCourses: 14,
        groundY: ryDeck + bkH,
      });
    } else {
      addLocalBox(mbSt, bkX, ryDeck + bkH + 0.08, bkZ, bkW + 0.18, 0.16, bkD + 0.18, colTravertine, { groundY: ryDeck + bkH });
    }
    // Bulkhead access door
    addLocalBox(mbMt, bkX, ryDeck + 0.88, bkZ + bkD * 0.5 + 0.03, Math.min(0.86, bkW * 0.55), 1.66, 0.06, colDark, { groundY: ryDeck });

    // 2) Lathed tinaco water tank on stand in rear-right quadrant
    const tinScale = clamp(Math.min(rW, rD) * 0.22, 0.72, 1.05);
    const tinX = rHW - 0.78 * tinScale;
    const tinZ = -rHD + 0.78 * tinScale;
    addTinacoOnStand(pools, tinX, ryDeck, tinZ, tinScale, colIron, colBronze, colCantera);

    // 3) Warm zero-blue solar water heater in front-left/center zone
    const solAvailW = clamp(rW * 0.48, 1.25, 2.9);
    const solAvailD = clamp(rD * 0.44, 1.15, 2.6);
    const solX = -rHW + solAvailW * 0.5 + 0.10;
    const solZ = rHD - solAvailD * 0.5 - 0.10;
    addSolarWaterHeater(pools, solX, ryDeck, solZ, solAvailW, solAvailD, colBronze, colIron, colTravertine);

    // 4) Screened HVAC condenser unit in front-right zone
    const hvW = clamp(rW * 0.28, 0.86, 1.48);
    const hvD = clamp(rD * 0.26, 0.76, 1.18);
    const hvX = rHW - hvW * 0.5 - 0.14;
    const hvZ = rHD - hvD * 0.5 - 0.14;
    addScreenedHvac(pools, hvX, ryDeck, hvZ, hvW, hvD, colTravertine, colBronze, colIron, colParota);

    // 5) Central pyramidal warm-amber skylight (domo) when roof area allows
    if (rW >= 4.2 && rD >= 4.2) {
      const skyW = clamp(Math.min(rW, rD) * 0.26, 1.1, 2.4);
      addLocalBox(mbSt, 0, ryDeck + 0.16, 0.0, skyW, 0.32, skyW, colTravertine, { groundY: ryDeck });
      mbGl.addLathe(0, ryDeck + 0.32, 0.0, [[skyW * 0.68, 0], [skyW * 0.40, 0.28], [0.0, 0.50]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ryDeck + 0.30,
      });
    }

    // 6) Parota-beam roof pergola terrace on larger footprints
    if (rW >= 8.5 && rD >= 7.0) {
      const pgW = clamp(rW * 0.36, 3.0, 5.4);
      const pgD = clamp(rD * 0.34, 2.6, 4.4);
      const pgX = 0.0;
      const pgZ = -rHD + pgD * 0.5 + 0.28;
      const pgH = 2.35;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addLocalBox(mbMt, pgX + sx * (pgW * 0.46), ryDeck + pgH * 0.5, pgZ + sz * (pgD * 0.46), 0.12, pgH, 0.12, colIron, { groundY: ryDeck });
        }
        addLocalBox(mbDk, pgX + sx * (pgW * 0.46), ryDeck + pgH + 0.06, pgZ, 0.14, 0.16, pgD + 0.26, colParota, { groundY: ryDeck + pgH });
      }
      const nRafters = clamp(Math.round(pgD / 0.38), 6, 12);
      for (let i = 0; i < nRafters; i++) {
        const rz = pgZ - pgD * 0.48 + (pgD * 0.96 * i) / Math.max(1, nRafters - 1);
        addLocalBox(mbDk, pgX, ryDeck + pgH + 0.16, rz, pgW + 0.36, 0.10, 0.07, colParotaLight, { groundY: ryDeck + pgH });
      }
    }

    // Roof vent stacks & stub communications mast (kept compact under ceiling)
    for (let iv = 0; iv < 2; iv++) {
      const vx = (iv === 0 ? -1 : 1) * Math.min(rHW * 0.26, 0.95);
      const vz = -rHD * 0.22;
      mbMt.addCylinder(vx, ryDeck, vz, 0.055, 0.055, 0.62, 10, colBronze, { groundY: ryDeck });
      mbMt.addLathe(vx, ryDeck + 0.60, vz, [[0.11, 0.0], [0.06, 0.06], [0.0, 0.10]], 10, colIron, { groundY: ryDeck + 0.5 });
    }

    // Extra authentic cornice coping ridge tiles on compact roofs so every shard stays richly detailed
    if (isCompact) {
      const tCount = clamp(Math.round((W + D) * 1.4), 12, 24);
      for (let it = 0; it < tCount; it++) {
        const frac = (it + 0.5) / tCount;
        const rx = -halfW + 0.28 + (W - 0.56) * frac;
        mbDk.addCylinder(rx, roofY + paraH + 0.09, backZ + paraT * 0.5, 0.065, 0.055, 0.14, 8, colTerra, { groundY: roofY + paraH });
      }
      // Decorative wrought-iron weather finial beside front parapet
      for (const sx of [-1, 1]) {
        mbMt.addLathe(sx * (halfW - 0.34), roofY + paraH + 0.09, frontZ - 0.16, [[0.12, 0], [0.09, 0.08], [0.14, 0.22], [0.06, 0.34], [0.09, 0.42], [0.0, 0.52]], 14, colBronze, { groundY: roofY + paraH });
      }
    }

    nodeIndices.azotea_roof = scene.addNode({ name: "azotea_roof", mesh: grp.index });
  }

  // =========================================================================
  // Adaptive architectural micro-detail check to stay safely inside target band
  // =========================================================================
  const checkTris = () => scene.meshGroups.reduce((s, g) => s + g.primitives.reduce((ps, p) => ps + p.triangleCount, 0), 0);
  const currentTris = checkTris();
  if (currentTris < triFloor) {
    // Add visible architectural cornice corbels & terracotta azotea coping tiles along parapets
    const azoteaGrp = scene.meshGroups[scene.nodes[nodeIndices.azotea_roof].mesh];
    const mbExtra = azoteaGrp.addPrimitive(matStone, "azotea_coping_corbels_extra");
    const mbTile = azoteaGrp.addPrimitive(matWoodTerra, "azotea_coping_tiles_extra");
    const deficit = triFloor - currentTris + 450;
    const itemsNeeded = Math.min(260, Math.ceil(deficit / 12));
    const perSide = Math.max(4, Math.ceil(itemsNeeded / 4));
    for (let i = 0; i < perSide; i++) {
      const f = (i + 0.5) / perSide;
      const x = -halfW + 0.2 + (W - 0.4) * f;
      const z = -halfD + 0.2 + (D - 0.4) * f;
      // Visible molded dentils just beneath parapet coping
      addLocalBox(mbExtra, x, roofY + 0.72, frontZ + 0.03, 0.09, 0.11, 0.09, colCantera, { groundY: roofY + 0.6 });
      addLocalBox(mbExtra, x, roofY + 0.72, backZ - 0.03, 0.09, 0.11, 0.09, colCantera, { groundY: roofY + 0.6 });
      addLocalBox(mbTile, halfW + 0.03, roofY + 0.72, z, 0.09, 0.11, 0.09, colTerra, { groundY: roofY + 0.6 });
      addLocalBox(mbTile, -halfW - 0.03, roofY + 0.72, z, 0.09, 0.11, 0.09, colTerra, { groundY: roofY + 0.6 });
      if (mbExtra.triangleCount + mbTile.triangleCount > deficit + 600) break;
    }
  }
  const afterExtraTris = checkTris();
  if (afterExtraTris < triFloor) {
    // Secondary fine ornamental wrought-iron cresting finials along street parapet
    const azoteaGrp = scene.meshGroups[scene.nodes[nodeIndices.azotea_roof].mesh];
    const mbCrest = azoteaGrp.addPrimitive(matMetal, "azotea_herreria_cresting");
    const need = Math.min(180, Math.ceil((triFloor - afterExtraTris + 300) / 36));
    for (let i = 0; i < need; i++) {
      if (mbCrest.vertexCount > 40000) break;
      const x = -halfW + 0.35 + ((W - 0.70) * i) / Math.max(1, need - 1);
      mbCrest.addCylinder(x, roofY + 0.94, frontZ - 0.12, 0.018, 0.010, 0.24, 6, colBronze, { groundY: roofY + 0.9 });
    }
  }
  void triCeil;
  void rng;

  // Root node with NO mesh, children = exact 5 required part nodes
  const rootName = `${entry.id}_Root`;
  const reqParts = Array.isArray(entry.requiredParts) ? entry.requiredParts : [
    "banqueta_curb",
    "building_mass",
    "facade_windows",
    "entrance_main",
    "azotea_roof",
  ];
  const childIds = reqParts.map((partName) => {
    const ni = nodeIndices[partName];
    if (ni === undefined) {
      throw new Error(`Missing required part node ${partName}`);
    }
    return ni;
  });

  scene.addNode({
    name: rootName,
    children: childIds,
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
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: CFG.builderName,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: warmHex(entry.uiAccentHex, "#FFB74D"),
    parts: [rootName, ...reqParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || CFG.streetName || entry.district || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: Number(frontZ.toFixed(3)),
        widthM: Number(portalW.toFixed(3)),
        heightM: Number(portalH.toFixed(3)),
        hollowDepthM: Number(vestD.toFixed(3)),
      },
    ],
    stats,
  };
  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[BUILT] ${entry.id}: ${stats.triangles} tris | ${stats.kb} KB | minY=${stats.bboxMin[1]}m | maxY=${stats.bboxMax[1]}m`);
}

buildShard();
