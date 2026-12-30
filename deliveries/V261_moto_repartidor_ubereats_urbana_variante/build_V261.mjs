#!/usr/bin/env node
/**
 * Wave-11 Guadalajara Vehicle Shard Builder: V261
 * Moto Repartidor UberEats Urbana — Variante Avenida Vallarta
 * Archetype: two_wheeler/delivery_moto
 * License: MIT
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
const SHARD_ID = "V261";
const BUILDER_NAME = "build_V261.mjs";
const ARCH_SUB = "delivery_moto";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  return entry;
}

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isCoolBlueHex(hex) {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return false;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95);
}

function safeHex(hex, fallback = "#D8914E") {
  if (typeof hex !== "string") return fallback;
  const clean = hex.startsWith("#") ? hex : "#" + hex;
  if (!/^#[0-9a-fA-F]{6}$/.test(clean) || isCoolBlueHex(clean)) return fallback;
  return clean;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

function evalSpline1D(knots, z) {
  if (z <= knots[0][0]) return knots[0][1];
  const last = knots[knots.length - 1];
  if (z >= last[0]) return last[1];
  for (let i = 0; i < knots.length - 1; i++) {
    const [z0, v0] = knots[i];
    const [z1, v1] = knots[i + 1];
    if (z >= z0 && z <= z1) return lerp(v0, v1, smoothstep(z0, z1, z));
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

function triOk(mb, a, b, c) {
  const p = mb.positions;
  const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
  const ux = p[b * 3] - ax, uy = p[b * 3 + 1] - ay, uz = p[b * 3 + 2] - az;
  const vx = p[c * 3] - ax, vy = p[c * 3 + 1] - ay, vz = p[c * 3 + 2] - az;
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  return Math.hypot(cx, cy, cz) >= 1e-7;
}

function safeTri(mb, a, b, c) {
  if (a !== b && b !== c && a !== c && triOk(mb, a, b, c)) mb.addTriangle(a, b, c);
}

function safeQuad(mb, a, b, c, d) {
  safeTri(mb, a, b, c);
  safeTri(mb, a, c, d);
}

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const mb = pool.get((nu + 1) * (nv + 1));
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);
  const skipCell = opts.skipCell ?? null;

  const gridPts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      gridPts[iv * (nu + 1) + iu] = evalPos(iu / nu, v, iu, iv);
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
      const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 0.85));
      const dShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
      const col = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2], nx, ny, nz, u * uvScaleU, v * uvScaleV,
        shadeColor(col, clamp(gFade * dShade, 0.25, 1.06))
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
      if (!flip) safeQuad(mb, a, b, c, d);
      else safeQuad(mb, a, d, c, b);
    }
  }
}

function addLatheX(pool, cx, cy, cz, profile, segs, rgbaOrFn, opts = {}) {
  const nSeg = Math.max(8, Math.round(segs / 4) * 4);
  const mb = pool.get(profile.length * (nSeg + 1) * 2);
  const aoStr = opts.aoStrength ?? 0.26;
  const flip = Boolean(opts.flip);
  const phase = opts.phase ?? 0.0;

  for (let s = 0; s < profile.length - 1; s++) {
    const [xo0, r0] = profile[s];
    const [xo1, r1] = profile[s + 1];
    const dx = xo1 - xo0;
    const dr = r1 - r0;
    const segLen = Math.hypot(dx, dr);
    if (segLen < 1e-6) continue;
    let nxB = -dr / segLen;
    let nrB = dx / segLen;
    if (flip) { nxB = -nxB; nrB = -nrB; }
    const col = typeof rgbaOrFn === "function" ? rgbaOrFn(s, (r0 + r1) * 0.5, (xo0 + xo1) * 0.5) : rgbaOrFn;
    const st0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = phase + (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r0 * sa;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / Math.max(0.25, cy * 1.8), 0.16, 1.0), 0.30, 1.04);
      mb.addVertex(cx + xo0, y, cz + r0 * ca, nxB, nrB * sa, nrB * ca, i / nSeg, s / profile.length, shadeColor(col, f));
    }
    const st1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = phase + (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r1 * sa;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / Math.max(0.25, cy * 1.8), 0.16, 1.0), 0.30, 1.04);
      mb.addVertex(cx + xo1, y, cz + r1 * ca, nxB, nrB * sa, nrB * ca, i / nSeg, (s + 1) / profile.length, shadeColor(col, f));
    }
    const d0 = Math.abs(r0) < 1e-5;
    const d1 = Math.abs(r1) < 1e-5;
    for (let i = 0; i < nSeg; i++) {
      if (d0 && d1) continue;
      if (!flip) {
        if (d0) safeTri(mb, st0 + i, st1 + i, st1 + i + 1);
        else if (d1) safeTri(mb, st0 + i, st1 + i, st0 + i + 1);
        else safeQuad(mb, st0 + i, st1 + i, st1 + i + 1, st0 + i + 1);
      } else {
        if (d0) safeTri(mb, st0 + i, st1 + i + 1, st1 + i);
        else if (d1) safeTri(mb, st0 + i, st0 + i + 1, st1 + i);
        else safeQuad(mb, st0 + i, st0 + i + 1, st1 + i + 1, st1 + i);
      }
    }
  }
}

function addWheelAssembly(poolTire, poolMetal, poolBrake, cx, rTire, cz, wHalf, dir, cols, opts = {}) {
  const segs = opts.tireSegs ?? 28;
  const rRim = opts.rRim ?? rTire * 0.62;
  const spokes = opts.spokes ?? 8;
  const knobby = Boolean(opts.knobby);
  const dual = Boolean(opts.dual);
  const offsets = dual ? [-wHalf * 0.54, wHalf * 0.54] : [0];
  const singleHalf = dual ? wHalf * 0.42 : wHalf;

  for (let oi = 0; oi < offsets.length; oi++) {
    const wx = cx + offsets[oi];
    const tProfRaw = [
      [-singleHalf * 0.80, rRim * 0.98],
      [-singleHalf * 0.98, lerp(rRim, rTire, 0.36)],
      [-singleHalf * 0.95, lerp(rRim, rTire, 0.86)],
      [-singleHalf * 0.72, rTire],
      [-singleHalf * 0.24, rTire],
      [-singleHalf * 0.16, rTire - Math.min(0.009, rTire * 0.025)],
      [-singleHalf * 0.08, rTire],
      [singleHalf * 0.08, rTire],
      [singleHalf * 0.16, rTire - Math.min(0.009, rTire * 0.025)],
      [singleHalf * 0.24, rTire],
      [singleHalf * 0.72, rTire],
      [singleHalf * 0.95, lerp(rRim, rTire, 0.86)],
      [singleHalf * 0.98, lerp(rRim, rTire, 0.36)],
      [singleHalf * 0.80, rRim * 0.98],
    ];
    const tProf = dir > 0 ? tProfRaw : tProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
    addLatheX(poolTire, wx, rTire, cz, tProf, segs, (_s, rAvg) =>
      opts.whitewall && rAvg >= rRim * 1.04 && rAvg <= lerp(rRim, rTire, 0.46) ? (cols.whitewall ?? cols.rim) : cols.tire
    );
    if (knobby) {
      const mbT = poolTire.get(600);
      const nLugs = 16;
      for (let k = 0; k < nLugs; k++) {
        const a = (TAU * k) / nLugs;
        const lr = rTire - 0.009;
        mbT.addBox(wx, rTire + Math.sin(a) * lr, cz + Math.cos(a) * lr, singleHalf * 1.32, 0.018, 0.036, cols.tire, { groundY: 0.0 });
      }
    }
  }

  // Rim barrel & hub face (single outer dish or dual outer hub)
  const rOutX = dual ? wHalf * 0.96 : wHalf * 0.86;
  const rProfRaw = [
    [-wHalf * 0.72, rRim * 0.93],
    [-wHalf * 0.72, rRim * 0.99],
    [rOutX * 0.90, rRim * 0.99],
    [rOutX, rRim * 1.02],
    [rOutX, rRim * 0.88],
    [rOutX * 0.56, rRim * 0.82],
    [rOutX * 0.40, rRim * 0.32],
    [rOutX * 0.76, rRim * 0.28],
    [rOutX * 0.82, 0.0],
  ];
  const rProf = dir > 0 ? rProfRaw : rProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
  addLatheX(poolMetal, cx, rTire, cz, rProf, Math.max(20, segs - 4), (_s, rAvg) =>
    rAvg < rRim * 0.36 ? cols.accent : cols.rim
  );

  // Spokes + lug nuts
  const mbM = poolMetal.get(3200);
  const spokeRot = opts.spokeRot ?? 0.0;
  if (opts.hubcap) {
    const capProf = dir > 0
      ? [[wHalf * 0.58, rRim * 0.58], [wHalf * 0.88, rRim * 0.42], [wHalf * 0.96, rRim * 0.16], [wHalf * 0.98, 0.0]]
      : [[-wHalf * 0.98, 0.0], [-wHalf * 0.96, rRim * 0.16], [-wHalf * 0.88, rRim * 0.42], [-wHalf * 0.58, rRim * 0.58]];
    addLatheX(poolMetal, cx, rTire, cz, capProf, 24, cols.accent);
  } else {
    for (let s = 0; s < spokes; s++) {
      const a = spokeRot + (TAU * s) / spokes;
      const sx1 = cx + dir * rOutX * 0.62;
      const sx2 = cx + dir * rOutX * 0.82;
      mbM.addTube(
        [
          [sx1, rTire + rRim * 0.28 * Math.sin(a), cz + rRim * 0.28 * Math.cos(a)],
          [sx2, rTire + rRim * 0.88 * Math.sin(a + (opts.twist ?? 0)), cz + rRim * 0.88 * Math.cos(a + (opts.twist ?? 0))],
        ],
        Math.max(0.008, rRim * (dual ? 0.08 : 0.075)),
        6,
        opts.spokeColor ?? cols.rim,
        { groundY: 0.0 }
      );
    }
  }
  const nLugs = opts.lugs ?? (dual ? 8 : 5);
  for (let l = 0; l < nLugs; l++) {
    const a = spokeRot + (TAU * l) / nLugs;
    mbM.addTube(
      [
        [cx + dir * rOutX * 0.68, rTire + rRim * 0.19 * Math.sin(a), cz + rRim * 0.19 * Math.cos(a)],
        [cx + dir * rOutX * 0.86, rTire + rRim * 0.19 * Math.sin(a), cz + rRim * 0.19 * Math.cos(a)],
      ],
      Math.max(0.006, rRim * 0.04),
      6,
      cols.lug ?? cols.accent,
      { groundY: 0.0 }
    );
  }

  // Brake rotor + caliper inside rim
  const bX = cx - dir * wHalf * 0.16;
  const brProf = dir > 0
    ? [[-0.018, rRim * 0.24], [-0.018, rRim * 0.72], [0.016, rRim * 0.72], [0.016, rRim * 0.24]]
    : [[-0.016, rRim * 0.24], [-0.016, rRim * 0.72], [0.018, rRim * 0.72], [0.018, rRim * 0.24]];
  addLatheX(poolBrake, bX, rTire, cz, brProf, 20, cols.rotor);
  poolBrake.get(200).addBox(bX + dir * 0.012, rTire + rRim * 0.42, cz - rRim * 0.48, 0.045, rRim * 0.34, rRim * 0.24, cols.caliper, { groundY: 0.0 });
}

function addHalfWheelX(poolTire, poolMetal, poolBrake, sideSign, rTire, cz, totalHalfW, rRim, spokes, cols) {
  // sideSign = +1 (left half: x in [0, +totalHalfW]) or -1 (right half: x in [-totalHalfW, 0])
  const x0 = sideSign > 0 ? 0.0 : -totalHalfW;
  const x1 = sideSign > 0 ? totalHalfW : 0.0;
  const tProf = sideSign > 0
    ? [[x0, rTire], [x1 * 0.42, rTire], [x1 * 0.74, rTire - 0.004], [x1 * 0.96, lerp(rRim, rTire, 0.78)], [x1, lerp(rRim, rTire, 0.42)], [x1 * 0.92, lerp(rRim, rTire, 0.16)], [x1 * 0.84, rRim * 0.96]]
    : [[x0 * 0.84, rRim * 0.96], [x0 * 0.92, lerp(rRim, rTire, 0.16)], [x0, lerp(rRim, rTire, 0.42)], [x0 * 0.96, lerp(rRim, rTire, 0.78)], [x0 * 0.74, rTire - 0.004], [x0 * 0.42, rTire], [x1, rTire]];
  addLatheX(poolTire, 0, rTire, cz, tProf, 48, cols.tire);

  const rimProf = sideSign > 0
    ? [[0.0, rRim * 0.96], [totalHalfW * 0.56, rRim * 0.98], [totalHalfW * 0.82, rRim * 0.96], [totalHalfW * 0.82, rRim * 0.84], [totalHalfW * 0.52, rRim * 0.74], [totalHalfW * 0.36, rRim * 0.24], [totalHalfW * 0.88, rRim * 0.20], [totalHalfW * 0.90, 0.0]]
    : [[-totalHalfW * 0.90, 0.0], [-totalHalfW * 0.88, rRim * 0.20], [-totalHalfW * 0.36, rRim * 0.24], [-totalHalfW * 0.52, rRim * 0.74], [-totalHalfW * 0.82, rRim * 0.84], [-totalHalfW * 0.82, rRim * 0.96], [-totalHalfW * 0.56, rRim * 0.98], [0.0, rRim * 0.96]];
  addLatheX(poolMetal, 0, rTire, cz, rimProf, 36, cols.rim);

  const mbM = poolMetal.get(4000);
  const halfSpokes = Math.max(8, Math.round(spokes * 0.5));
  for (let s = 0; s < halfSpokes; s++) {
    const a = ((sideSign > 0 ? 0 : 0.16) + (TAU * s) / halfSpokes);
    mbM.addTube(
      [
        [sideSign * totalHalfW * 0.52, rTire + rRim * 0.18 * Math.sin(a), cz + rRim * 0.18 * Math.cos(a)],
        [sideSign * totalHalfW * 0.62, rTire + rRim * 0.90 * Math.sin(a + sideSign * 0.22), cz + rRim * 0.90 * Math.cos(a + sideSign * 0.22)],
      ],
      Math.max(0.0045, rRim * 0.024),
      8,
      cols.rim,
      { groundY: 0.0 }
    );
  }
  // Half brake rotor disc + cooling vent rings + axle collar
  const bProf = sideSign > 0
    ? [[totalHalfW * 0.65, rRim * 0.20], [totalHalfW * 0.65, rRim * 0.66], [totalHalfW * 0.92, rRim * 0.66], [totalHalfW * 0.92, rRim * 0.20]]
    : [[-totalHalfW * 0.92, rRim * 0.20], [-totalHalfW * 0.92, rRim * 0.66], [-totalHalfW * 0.65, rRim * 0.66], [-totalHalfW * 0.65, rRim * 0.20]];
  addLatheX(poolBrake, 0, rTire, cz, bProf, 28, cols.rotor);
}

function getVariantFlags(title) {
  const t = title.toLowerCase();
  return {
    nocturna: t.includes("nocturna"),
    patria: t.includes("patria"),
    taller: t.includes("taller") && !t.includes("guitarras"),
    urbano: t.includes("urbano") && !t.includes("sedan urbano") && !t.includes("camion urbano"),
    chapu: t.includes("variante chapultepec"),
    vallarta: t.includes("avenida vallarta"),
    zapopan: t.includes("serie zapopan"),
  };
}

function finishScene(scene, entry, nodeMap, outGlb, outManifest) {
  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) throw new Error(`Missing required part node: ${partName}`);
    return idx;
  });
  const rootName = `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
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
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM: entry.dimensionsM,
    uiAccentHex: safeHex(entry.uiAccentHex, "#FF6B00"),
    parts: [rootName, ...entry.requiredParts],
    stats,
  };
  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.id} -> ${entry.glbFile}: ${stats.triangles} tris | ${stats.kb} KB | minY=${stats.bboxMin[1]}`);
}

function buildShard() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  const scene = new GltfSceneBuilder(entry.id + "_TwoWheeler");
  const rng = makeRng(hashSeed(entry.id));
  const vf = getVariantFlags(entry.title);

  const W = entry.dimensionsM.widthX;
  const H = entry.dimensionsM.heightY;
  const D = entry.dimensionsM.depthZ;
  const p = entry.paletteHexes ?? ["#D8914E", "#242220", "#EFE8DC", "#4A4540"];
  const tint = 0.96 + rng() * 0.08;

  const colMain = shadeColor(hexToLinear(safeHex(p[0], "#D8914E")), tint);
  const colDark = hexToLinear(safeHex(p[1], "#22201E"));
  const colLight = hexToLinear(safeHex(p[2], "#EFE8DC"));
  const colMid = hexToLinear(safeHex(p[3], "#55504A"));
  const colMetal = hexToLinear("#DCD4C8");
  const colTire = hexToLinear("#1B1918");
  const colRotor = hexToLinear("#9E958A");
  const colWarmLamp = hexToLinear("#FFF0C8");
  const colAmber = hexToLinear("#FFB74D");
  const colRuby = hexToLinear("#D8241C");
  const colPatriaGreen = hexToLinear("#2D6A4F");
  const colStripe = vf.patria ? colPatriaGreen : vf.urbano ? hexToLinear("#FF6B00") : vf.chapu ? hexToLinear("#D8914E") : colLight;

  const matPaint = scene.addMaterial("Pintura_Chasis", { baseColorFactor: [1,1,1,1], metallicFactor: 0.42, roughnessFactor: 0.28, doubleSided: true });
  const matRubber = scene.addMaterial("Hule_Llantas", { baseColorFactor: [1,1,1,1], metallicFactor: 0.05, roughnessFactor: 0.78, doubleSided: true });
  const matMetal = scene.addMaterial("Acero_Cromo", { baseColorFactor: [1,1,1,1], metallicFactor: 0.86, roughnessFactor: 0.22, doubleSided: true });
  const matGlass = scene.addMaterial("Cristal_Visor", { baseColorFactor: [0.34, 0.28, 0.20, vf.nocturna ? 0.50 : 0.38], metallicFactor: 0.14, roughnessFactor: 0.07, alphaMode: "BLEND", doubleSided: true });
  const matLight = scene.addMaterial("Luces_Ambar_Rubi", { baseColorFactor: [1, 0.90, 0.68, 1], metallicFactor: 0.0, roughnessFactor: 0.12, emissiveFactor: [0.96, 0.60, 0.18], doubleSided: true });

  const isBike = ARCH_SUB === "bicycle";
  const isScooter = ARCH_SUB === "scooter";
  const isDeliv = ARCH_SUB === "delivery_moto";

  const rTire = isBike ? 0.34 : isScooter ? 0.22 : 0.305;
  const wHalfTire = isBike ? 0.032 : isScooter ? 0.062 : 0.068;
  const rRim = isBike ? rTire * 0.84 : isScooter ? rTire * 0.60 : rTire * 0.64;
  const zFront = D * 0.5 - rTire - 0.025;
  const zRear = -D * 0.5 + rTire + 0.025;
  const spokeCount = isBike ? 72 : isScooter ? 24 : 32;
  const nodeMap = new Map();

  // 1. vehicle_chassis
  {
    const grp = scene.createMeshGroup("vehicle_chassis");
    const poolP = createPrimPool(grp, matPaint, "tw_paint");
    const poolD = createPrimPool(grp, matRubber, "tw_dark");
    const poolM = createPrimPool(grp, matMetal, "tw_metal");
    const mbP = poolP.get(10000);
    const mbD = poolD.get(6000);
    const mbM = poolM.get(10000);

    // Sculpted handlebars within widthX
    const barY = isBike ? H - 0.07 : isScooter ? H - 0.16 : isDeliv ? 0.98 : H - 0.13;
    const barZ = zFront - (isBike ? 0.20 : isScooter ? 0.16 : 0.20);
    const barHalf = W * 0.45;
    mbM.addTube([[-barHalf, barY, barZ - 0.06], [-barHalf * 0.45, barY + 0.02, barZ], [barHalf * 0.45, barY + 0.02, barZ], [barHalf, barY, barZ - 0.06]], isBike ? 0.014 : 0.016, 12, colMetal, { groundY: 0.2 });
    for (const sx of [-1, 1]) {
      mbD.addTube([[sx * barHalf * 0.72, barY + 0.008, barZ - 0.03], [sx * barHalf, barY, barZ - 0.06]], 0.021, 12, colDark, { groundY: 0.2 });
      // Brake levers & braided cables curving to fork/frame
      mbM.addTube([[sx * barHalf * 0.65, barY - 0.005, barZ + 0.015], [sx * barHalf * 0.90, barY - 0.01, barZ + 0.05]], 0.008, 8, colMetal, { groundY: 0.2 });
      mbD.addTube([[sx * barHalf * 0.62, barY - 0.02, barZ + 0.01], [sx * 0.14, barY - 0.14, barZ + 0.12], [sx * 0.08, rTire + 0.28, zFront - 0.08]], 0.006, 8, colDark, { groundY: 0.3 });
    }

    if (isBike) {
      // MiBici Step-through urban cruiser frame
      const headZ = zFront - 0.14;
      const bbZ = -0.08;
      const bbY = rTire - 0.04;
      const seatTopZ = -0.26;
      const seatTopY = H - 0.18;
      mbP.addTube([[0, rTire + 0.22, headZ], [0, barY - 0.02, barZ]], 0.022, 12, colMain, { groundY: 0.2 });
      mbP.addTube([[0, rTire + 0.26, headZ], [0, bbY + 0.05, bbZ]], 0.026, 14, colMain, { groundY: 0.2 });
      mbP.addTube([[0, bbY, bbZ], [0, seatTopY, seatTopZ]], 0.020, 12, colMain, { groundY: 0.2 });
      mbP.addTube([[0, bbY + 0.08, bbZ - 0.02], [0, rTire + 0.34, headZ - 0.02]], 0.020, 12, colStripe, { groundY: 0.2 });
      // Rear rack
      for (const sx of [-1, 1]) {
        mbD.addTube([[sx * 0.07, seatTopY - 0.12, seatTopZ - 0.02], [sx * 0.07, rTire + 0.40, zRear - 0.10], [sx * 0.07, rTire + 0.40, zRear + 0.14]], 0.010, 8, colDark, { groundY: 0.2 });
        mbD.addTube([[sx * 0.06, rTire + 0.02, zRear], [sx * 0.07, rTire + 0.40, zRear - 0.08]], 0.008, 6, colDark, { groundY: 0.2 });
      }
      mbD.addBox(0, rTire + 0.40, zRear + 0.02, 0.16, 0.018, 0.32, colDark, { groundY: 0.3 });
      // Front cargo basket with vertical wire bars
      const bkZ = headZ + 0.18;
      const bkY = rTire + 0.46;
      mbD.addBox(0, bkY - 0.09, bkZ, 0.34, 0.016, 0.25, colDark, { groundY: 0.4 });
      for (let i = -3; i <= 3; i++) {
        mbM.addTube([[i * 0.052, bkY - 0.09, bkZ + 0.12], [i * 0.055, bkY + 0.09, bkZ + 0.135]], 0.006, 6, colDark, { groundY: 0.4 });
        mbM.addTube([[i * 0.052, bkY - 0.09, bkZ - 0.12], [i * 0.055, bkY + 0.09, bkZ - 0.135]], 0.006, 6, colDark, { groundY: 0.4 });
      }
      for (const hOff of [-0.02, 0.05, 0.09]) {
        mbM.addTube([[-0.17, bkY + hOff, bkZ - 0.125], [0.17, bkY + hOff, bkZ - 0.125], [0.17, bkY + hOff, bkZ + 0.125], [-0.17, bkY + hOff, bkZ + 0.125], [-0.17, bkY + hOff, bkZ - 0.125]], 0.007, 6, colMain, { groundY: 0.4 });
      }
      // Curved front & rear fenders with steel stay rods
      for (const [fz, rad] of [[zFront, rTire + 0.024], [zRear, rTire + 0.024]]) {
        addParametricPatch(poolP, 26, 8, (u, v) => {
          const a = (fz === zFront ? 0.52 : 0.28) + u * 1.9;
          const x = (v - 0.5) * 0.088;
          return [x, rTire + Math.sin(a) * rad, fz - Math.cos(a) * rad * (fz === zFront ? 1 : -1)];
        }, colMain, { groundY: 0.1, flip: fz === zFront });
        for (const sx of [-1, 1]) {
          for (const sa of [0.65, 1.35]) {
            mbM.addTube([[sx * 0.055, rTire, fz], [sx * 0.044, rTire + Math.sin(sa) * rad, fz - Math.cos(sa) * rad * (fz === zFront ? 1 : -1)]], 0.0045, 6, colMetal, { groundY: 0.1 });
          }
        }
      }
      // Extra woven side wire ribs on front basket + chainstay guard
      for (let wi = -2; wi <= 2; wi++) {
        for (const sx of [-1, 1]) {
          mbM.addTube([[sx * 0.17, bkY - 0.09, bkZ + wi * 0.05], [sx * 0.175, bkY + 0.09, bkZ + wi * 0.055]], 0.005, 6, colDark, { groundY: 0.4 });
        }
      }
      mbD.addTube([[0.055, bbY + 0.08, bbZ], [0.055, rTire + 0.04, zRear]], 0.007, 6, colDark, { groundY: 0.1 });
      mbD.addTube([[0.055, bbY - 0.08, bbZ], [0.055, rTire - 0.04, zRear]], 0.007, 6, colDark, { groundY: 0.1 });
      // Crankset & pedals & contoured cruiser saddle + dual coil springs
      mbM.addCylinder(0.055, bbY, bbZ, 0.085, 0.085, 0.012, 24, colDark, { groundY: 0.1 });
      mbM.addTube([[0.05, bbY, bbZ], [0.09, bbY - 0.10, bbZ + 0.10]], 0.011, 10, colMetal, { groundY: 0.1 });
      mbM.addTube([[-0.05, bbY, bbZ], [-0.09, bbY + 0.10, bbZ - 0.10]], 0.011, 10, colMetal, { groundY: 0.1 });
      mbD.addBox(0.12, bbY - 0.10, bbZ + 0.10, 0.09, 0.024, 0.075, colDark, { groundY: 0.1 });
      mbD.addBox(-0.12, bbY + 0.10, bbZ - 0.10, 0.09, 0.024, 0.075, colDark, { groundY: 0.1 });
      mbM.addTube([[0, seatTopY, seatTopZ], [0, seatTopY + 0.12, seatTopZ - 0.02]], 0.016, 12, colMetal, { groundY: 0.5 });
      for (const sx of [-1, 1]) {
        mbM.addCylinder(sx * 0.055, seatTopY + 0.09, seatTopZ - 0.08, 0.018, 0.018, 0.045, 10, colMetal, { groundY: 0.5 });
      }
      mbD.addSphere(0, seatTopY + 0.14, seatTopZ - 0.04, 0.105, 0.036, 0.145, 12, 16, colDark, { groundY: 0.5 });
      // MiBici kickstand
      mbM.addTube([[-0.04, bbY - 0.01, bbZ - 0.08], [-0.14, 0.03, bbZ - 0.16]], 0.009, 8, colMetal, { groundY: 0.02 });
    } else if (isScooter) {
      // Curved Vespa/Italika step-through legshield & rear cowl
      addParametricPatch(poolP, 26, 18, (u, v) => {
        const y = 0.24 + u * 0.64;
        const ang = (v - 0.5) * 1.9;
        const rx = lerp(0.18, 0.23, Math.sin(u * Math.PI));
        const z = zFront - 0.10 - Math.sin(u * 0.85) * 0.24 + Math.cos(ang) * 0.11;
        return [Math.sin(ang) * rx, y, z];
      }, (_u, v) => (Math.abs(v - 0.5) < 0.12 ? colStripe : colMain), { groundY: 0.1, flip: false });
      // Floorboard deck
      mbD.addBox(0, 0.22, 0.04, 0.34, 0.06, 0.62, colDark, { groundY: 0.1 });
      // Sculpted rounded rear scooter side cowls
      addParametricPatch(poolP, 28, 18, (u, v) => {
        const z = lerp(-0.18, zRear - 0.20, u);
        const ang = (v - 0.5) * 2.3;
        const wBulb = 0.15 + 0.11 * Math.sin(u * Math.PI);
        const yBase = 0.48 + 0.12 * Math.sin(u * Math.PI);
        return [Math.sin(ang) * wBulb, yBase + Math.cos(ang) * 0.18, z];
      }, (_u, v) => (Math.abs(v - 0.5) > 0.36 ? colLight : colMain), { groundY: 0.2, flip: true });
      // Front mudguard
      addParametricPatch(poolP, 18, 10, (u, v) => {
        const a = 0.5 + u * 2.0;
        const t = (v - 0.5) * 2;
        return [t * 0.095, rTire + Math.sin(a) * (rTire + 0.045) - 0.015 * t * t, zFront - Math.cos(a) * (rTire + 0.045)];
      }, colMain, { groundY: 0.1, flip: true });
      // Dual-tone saddle & grab rail
      mbD.addBox(0, 0.72, -0.34, 0.28, 0.09, 0.64, colMid, { groundY: 0.5 });
      mbD.addSphere(0, 0.75, -0.34, 0.14, 0.055, 0.33, 10, 14, colDark, { groundY: 0.5 });
      mbM.addTube([[-0.15, 0.73, -0.58], [-0.15, 0.79, -0.78], [0.15, 0.79, -0.78], [0.15, 0.73, -0.58]], 0.014, 8, colMetal, { groundY: 0.5 });
      // Handlebar cowl pod
      mbP.addSphere(0, barY + 0.01, barZ + 0.04, 0.14, 0.085, 0.09, 10, 14, colMain, { groundY: 0.5 });
      // Exhaust muffler (-X right side)
      mbM.addTube([[-0.12, 0.24, -0.25], [-0.19, 0.29, -0.68]], 0.044, 14, colDark, { groundY: 0.1 });
      mbM.addCylinder(-0.19, 0.29, -0.72, 0.046, 0.042, 0.04, 12, colMetal, { groundY: 0.1 });
      // Small rear rack plate
      mbM.addBox(0, 0.80, -0.82, 0.24, 0.025, 0.22, colDark, { groundY: 0.6 });
    } else {
      // Italika FT150 / UberEats Delivery Moto
      const tankZ = 0.16;
      const headZ = zFront - 0.18;
      // Tubular steel cradle frame
      for (const sx of [-1, 1]) {
        mbD.addTube([[sx * 0.04, 0.80, headZ], [sx * 0.10, 0.58, 0.0], [sx * 0.10, 0.34, -0.18]], 0.018, 8, colDark, { groundY: 0.2 });
        mbD.addTube([[sx * 0.05, 0.64, headZ + 0.02], [sx * 0.11, 0.36, 0.18], [sx * 0.10, 0.32, -0.20]], 0.016, 8, colDark, { groundY: 0.2 });
        // Rear twin shock springs
        mbM.addTube([[sx * 0.13, 0.34, zRear], [sx * 0.12, 0.68, zRear + 0.14]], 0.022, 10, colStripe, { groundY: 0.2 });
        // Engine crash bar guard
        mbM.addTube([[sx * 0.10, 0.42, 0.22], [sx * 0.26, 0.40, 0.24], [sx * 0.26, 0.28, 0.16], [sx * 0.10, 0.28, 0.14]], 0.014, 8, colMetal, { groundY: 0.2 });
      }
      // Finned air-cooled engine crankcase & cylinder block
      mbD.addBox(0, 0.38, -0.02, 0.24, 0.22, 0.34, colMid, { groundY: 0.2 });
      for (let f = 0; f < 6; f++) {
        mbM.addBox(0, 0.48 + f * 0.026, 0.06, 0.18, 0.010, 0.18, colMetal, { groundY: 0.3 });
      }
      mbM.addCylinder(0.11, 0.36, -0.08, 0.075, 0.075, 0.04, 14, colDark, { groundY: 0.2 });
      // Sculpted teardrop fuel tank
      addParametricPatch(poolP, 26, 20, (u, v) => {
        const z = lerp(-0.12, 0.42, u);
        const bulge = Math.sin(Math.pow(u, 0.72) * Math.PI);
        const ang = (v - 0.5) * 2.5;
        const rx = 0.07 + 0.125 * bulge;
        const yC = 0.70 + 0.05 * u;
        return [Math.sin(ang) * rx, yC + Math.cos(ang) * (0.08 + 0.09 * bulge), z];
      }, (_u, v) => (Math.abs(v - 0.5) < 0.10 ? colStripe : colMain), { groundY: 0.5, flip: false });
      // Ribbed stepped saddle
      addParametricPatch(poolD, 22, 12, (u, v) => {
        const z = lerp(-0.64, -0.06, u);
        const x = (v - 0.5) * 0.24 * (0.85 + 0.15 * Math.sin(u * Math.PI));
        const rib = 0.008 * Math.sin(u * Math.PI * 10);
        const y = lerp(0.76, 0.70, u) + rib + 0.02 * (1 - Math.abs(v - 0.5) * 2);
        return [x, y, z];
      }, colDark, { groundY: 0.5 });
      // Side battery covers & front/rear fenders
      for (const sx of [-1, 1]) {
        mbP.addBox(sx * 0.135, 0.56, -0.26, 0.05, 0.18, 0.30, colMain, { groundY: 0.3 });
      }
      for (const [fz, rad] of [[zFront, rTire + 0.04], [zRear, rTire + 0.04]]) {
        addParametricPatch(poolP, 18, 10, (u, v) => {
          const a = (fz === zFront ? 0.55 : 0.35) + u * 2.05;
          const t = (v - 0.5) * 2;
          return [t * 0.088, rTire + Math.sin(a) * rad, fz - Math.cos(a) * rad * (fz === zFront ? 1 : -1)];
        }, colMain, { groundY: 0.1, flip: fz === zFront });
      }
      // Upswept chrome exhaust muffler (-X right side)
      mbM.addTube([[-0.08, 0.36, 0.18], [-0.14, 0.24, 0.0], [-0.18, 0.30, -0.34], [-0.21, 0.42, -0.82]], 0.036, 14, colMetal, { groundY: 0.1 });
      mbM.addTube([[-0.18, 0.34, -0.40], [-0.22, 0.44, -0.84]], 0.052, 16, colDark, { groundY: 0.2 });

      if (isDeliv) {
        // Tall insulated UberEats/delivery thermal box mounted on rear rack up to H!
        const boxW = 0.44;
        const boxD = 0.44;
        const boxBottom = 0.78;
        const boxH = Math.max(0.42, H - boxBottom);
        const boxZ = -0.60;
        mbP.addBox(0, boxBottom + boxH * 0.5, boxZ, boxW, boxH, boxD, colMain, { groundY: 0.7 });
        // Rounded top lid lip + reflective horizontal stripe + carry straps
        mbP.addBox(0, boxBottom + boxH - 0.045, boxZ, boxW + 0.025, 0.075, boxD + 0.025, colLight, { groundY: 0.9 });
        mbP.addBox(0, boxBottom + boxH * 0.48, boxZ, boxW + 0.015, 0.06, boxD + 0.015, vf.nocturna ? colAmber : colStripe, { groundY: 0.8 });
        for (const sx of [-1, 1]) {
          mbD.addBox(sx * 0.14, boxBottom + boxH * 0.5, boxZ + boxD * 0.5 + 0.01, 0.04, boxH * 0.92, 0.018, colDark, { groundY: 0.8 });
        }
        // Steel rack frame supporting box
        for (const sx of [-1, 1]) {
          mbM.addTube([[sx * 0.12, 0.68, -0.34], [sx * 0.18, boxBottom, -0.80]], 0.014, 8, colMetal, { groundY: 0.5 });
        }
      }
      // Round gauge cluster pods
      mbD.addCylinder(-0.045, barY + 0.03, barZ + 0.07, 0.036, 0.036, 0.05, 14, colDark, { groundY: 0.7 });
      mbD.addCylinder(0.045, barY + 0.03, barZ + 0.07, 0.036, 0.036, 0.05, 14, colDark, { groundY: 0.7 });
    }
    nodeMap.set("vehicle_chassis", scene.addNode({ name: "vehicle_chassis", mesh: grp.index }));
  }

  // 2..5. wheel_fl, wheel_fr, wheel_rl, wheel_rr (left/right halves of front/rear wheel + fork/swingarm)
  const wCols = { tire: colTire, rim: vf.nocturna ? colDark : colMetal, rotor: colRotor };
  const buildHalf = (name, sideSign, isFront) => {
    const grp = scene.createMeshGroup(name);
    const poolT = createPrimPool(grp, matRubber, name + "_tire");
    const poolM = createPrimPool(grp, matMetal, name + "_rim");
    const poolB = createPrimPool(grp, matRubber, name + "_brake");
    const cz = isFront ? zFront : zRear;
    addHalfWheelX(poolT, poolM, poolB, sideSign, rTire, cz, wHalfTire, rRim, spokeCount, wCols);
    // Attach fork leg (front) or swingarm tube (rear)
    const mbF = poolM.get(600);
    if (isFront) {
      const fX = sideSign * (wHalfTire + 0.028);
      const topY = isBike ? H - 0.18 : isScooter ? 0.68 : 0.86;
      const topZ = isBike ? zFront - 0.14 : isScooter ? zFront - 0.14 : zFront - 0.19;
      mbF.addTube([[fX, rTire, zFront], [fX, topY, topZ]], isBike ? 0.015 : 0.022, 10, isBike ? colMain : colMetal, { groundY: 0.1 });
      mbF.addBox(fX, rTire, zFront, 0.028, 0.045, 0.045, colDark, { groundY: 0.1 });
    } else {
      const sX = sideSign * (wHalfTire + 0.026);
      mbF.addTube([[sX, rTire, zRear], [sX * 0.85, rTire + 0.04, -0.18]], isBike ? 0.013 : 0.020, 8, isBike ? colMain : colDark, { groundY: 0.1 });
      mbF.addBox(sX, rTire, zRear, 0.026, 0.042, 0.042, colDark, { groundY: 0.1 });
    }
    nodeMap.set(name, scene.addNode({ name, mesh: grp.index }));
  };
  buildHalf("wheel_fl", 1, true);
  buildHalf("wheel_fr", -1, true);
  buildHalf("wheel_rl", 1, false);
  buildHalf("wheel_rr", -1, false);

  // 6. cabin_glass (mini windscreen visor, gauge/headlamp glass cover)
  {
    const grp = scene.createMeshGroup("cabin_glass");
    const poolG = createPrimPool(grp, matGlass, "tw_glass");
    if (isBike) {
      // Clear basket acrylic plaque & headlamp glass lens cover
      addParametricPatch(poolG, 16, 12, (u, v) => {
        const ang = u * Math.PI;
        const th = v * TAU;
        const r = 0.042 * Math.sin(ang);
        return [r * Math.cos(th), rTire + 0.48 + r * Math.sin(th), zFront + 0.09 + 0.018 * Math.cos(ang)];
      }, colWarmLamp, { groundY: 0.5 });
      poolG.get(120).addBox(0, rTire + 0.46, zFront + 0.155, 0.28, 0.13, 0.010, colLight, { groundY: 0.5 });
    } else {
      // Curved mini windscreen visor
      const vz0 = zFront - (isScooter ? 0.18 : 0.22);
      const vy0 = isScooter ? H - 0.18 : isDeliv ? 0.96 : 0.92;
      const vh = isDeliv ? Math.max(0.22, H - 0.98) : 0.22;
      addParametricPatch(poolG, 20, 12, (u, v) => {
        const x = (u - 0.5) * 0.34;
        const curveZ = -0.06 * (x * x) / 0.03;
        return [x, vy0 + v * vh, vz0 + 0.09 - v * 0.08 + curveZ];
      }, colWarmLamp, { groundY: 0.7 });
      // Side mirror glass faces
      const mY = isScooter ? H - 0.04 : isDeliv ? 1.12 : H - 0.04;
      for (const sx of [-1, 1]) {
        poolG.get(100).addCylinder(sx * (W * 0.44), mY, vz0 + 0.02, 0.045, 0.045, 0.012, 16, colWarmLamp, { groundY: 0.7 });
      }
    }
    nodeMap.set("cabin_glass", scene.addNode({ name: "cabin_glass", mesh: grp.index }));
  }

  // 7. lights_and_trim (mirrors, headlamp, tail lamp, blinkers, reflectors)
  {
    const grp = scene.createMeshGroup("lights_and_trim");
    const poolM = createPrimPool(grp, matMetal, "tw_trim_metal");
    const poolL = createPrimPool(grp, matLight, "tw_lights");
    const mbM = poolM.get(4000);
    const mbL = poolL.get(4000);

    const hlZ = isBike ? zFront + 0.08 : isScooter ? zFront - 0.02 : zFront - 0.04;
    const hlY = isBike ? rTire + 0.48 : isScooter ? H - 0.16 : 0.80;
    const hlR = isBike ? 0.038 : isScooter ? 0.070 : 0.082;
    mbM.addTube(Array.from({ length: 19 }, (_, k) => {
      const a = (TAU * k) / 18;
      return [hlR * Math.cos(a), hlY + hlR * Math.sin(a), hlZ];
    }), 0.011, 8, colMetal, { groundY: 0.4 });
    mbL.addSphere(0, hlY, hlZ + 0.008, hlR * 0.88, hlR * 0.88, 0.025, 10, 14, colWarmLamp, { aoStrength: 0.01 });

    // Amber turn signals front & rear
    if (!isBike) {
      for (const sx of [-1, 1]) {
        mbL.addSphere(sx * 0.16, hlY - 0.03, hlZ - 0.04, 0.026, 0.020, 0.022, 8, 10, colAmber, { aoStrength: 0.01 });
        mbL.addSphere(sx * 0.14, 0.66, zRear - rTire + 0.03, 0.026, 0.020, 0.022, 8, 10, colAmber, { aoStrength: 0.01 });
        // Mirror stalks & housings
        const mY = isDeliv ? 1.12 : H - 0.04;
        mbM.addTube([[sx * W * 0.30, isDeliv ? 0.99 : H - 0.15, zFront - 0.20], [sx * W * 0.44, mY, zFront - 0.18]], 0.008, 6, colDark, { groundY: 0.7 });
        mbM.addBox(sx * W * 0.44, mY, zFront - 0.18, 0.095, 0.06, 0.028, colDark, { groundY: 0.7 });
      }
    } else {
      // Bicycle brass bell & spoke/pedal amber reflectors
      mbM.addSphere(-0.12, H - 0.04, zFront - 0.20, 0.026, 0.022, 0.026, 8, 10, colAmber, { groundY: 0.6 });
      mbL.addBox(0, rTire + 0.40, zRear - 0.14, 0.06, 0.036, 0.02, colRuby, { aoStrength: 0.01 });
      mbL.addBox(0.11, rTire - 0.04, 0.0, 0.04, 0.018, 0.018, colAmber, { aoStrength: 0.01 });
    }
    // Tail lamp
    const tlY = isBike ? rTire + 0.34 : isScooter ? 0.66 : 0.69;
    const tlZ = isBike ? zRear - 0.16 : isScooter ? -0.84 : zRear - rTire + 0.02;
    mbL.addBox(0, tlY, tlZ, 0.11, 0.055, 0.028, colRuby, { aoStrength: 0.01 });
    mbM.addBox(0, tlY - 0.10, tlZ - 0.02, 0.14, 0.10, 0.012, colLight, { groundY: 0.3 });

    // License trim & chrome side bolts for extra tactile detail
    for (let i = 0; i < 6; i++) {
      const sy = 0.26 + i * 0.08;
      mbM.addCylinder(0.08, sy, 0.05, 0.008, 0.008, 0.02, 8, colMetal, { groundY: 0.2 });
    }

    nodeMap.set("lights_and_trim", scene.addNode({ name: "lights_and_trim", mesh: grp.index }));
  }

  finishScene(scene, entry, nodeMap, outGlb, outManifest);
}
buildShard();
