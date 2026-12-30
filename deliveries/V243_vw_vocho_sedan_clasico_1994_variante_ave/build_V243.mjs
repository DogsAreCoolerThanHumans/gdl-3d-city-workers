#!/usr/bin/env node
/**
 * Wave-11 Guadalajara Vehicle Shard Builder: V243
 * VW Vocho Sedan Clasico 1994 — Variante Avenida Vallarta
 * Archetype: vocho/classic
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
const SHARD_ID = "V243";
const BUILDER_NAME = "build_V243.mjs";
const ARCH_SUB = "classic";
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
  const scene = new GltfSceneBuilder(entry.id + "_Vocho");
  const rng = makeRng(hashSeed(entry.id));
  const vf = getVariantFlags(entry.title);

  const W = entry.dimensionsM.widthX;
  const H = entry.dimensionsM.heightY;
  const D = entry.dimensionsM.depthZ;
  const p = entry.paletteHexes ?? ["#D99B26", "#F0E8DA", "#242220", "#8C6D46"];
  const tint = 0.96 + rng() * 0.08;
  const isBaja = ARCH_SUB === "baja";

  const colMain = shadeColor(hexToLinear(safeHex(p[0], isBaja ? "#2D6A4F" : "#D99B26")), tint);
  const colAlt = hexToLinear(safeHex(p[1], isBaja ? "#FFB74D" : "#F0E8DA"));
  const colDark = hexToLinear(safeHex(p[2], "#1E1D1B"));
  const colTrim = hexToLinear(safeHex(p[3], "#8C6D46"));
  const colChrome = hexToLinear("#EFE8DC");
  const colTire = hexToLinear("#1B1918");
  const colRotor = hexToLinear("#9A9288");
  const colWarmLamp = hexToLinear("#FFF0C8");
  const colAmber = hexToLinear("#FFB74D");
  const colRuby = hexToLinear("#D8241C");

  const matPaint = scene.addMaterial("Pintura_Vocho", { baseColorFactor: [1,1,1,1], metallicFactor: isBaja ? 0.32 : 0.56, roughnessFactor: isBaja ? 0.34 : 0.20, doubleSided: true });
  const matRubber = scene.addMaterial("Chasis_Llantas", { baseColorFactor: [1,1,1,1], metallicFactor: 0.06, roughnessFactor: 0.78, doubleSided: true });
  const matChrome = scene.addMaterial("Cromo_Escape", { baseColorFactor: [1,1,1,1], metallicFactor: 0.92, roughnessFactor: 0.16, doubleSided: true });
  const matGlass = scene.addMaterial("Cristal_Vocho", { baseColorFactor: [0.30, 0.25, 0.19, vf.nocturna ? 0.48 : 0.38], metallicFactor: 0.14, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matLight = scene.addMaterial("Faros_Vocho", { baseColorFactor: [1, 0.92, 0.70, 1], metallicFactor: 0.0, roughnessFactor: 0.12, emissiveFactor: [0.96, 0.62, 0.18], doubleSided: true });

  const rTire = isBaja ? 0.365 : 0.305;
  const wHalf = isBaja ? 0.125 : 0.088;
  const rRim = isBaja ? 0.20 : 0.195;
  const zFront = D * 0.305;
  const zRear = -D * 0.295;
  const xTrack = W * 0.5 - wHalf - 0.015;
  const halfZ = D * (isBaja ? 0.47 : 0.485);
  const cabinRoofH = isBaja ? H - 0.16 : H;
  const nodeMap = new Map();

  // Classic arched Beetle central hull profile
  const roofKnots = [
    [-halfZ, isBaja ? 0.56 : 0.40], [-halfZ + 0.18, isBaja ? 0.88 : 0.82],
    [-halfZ + 0.68, 0.98], [-0.88, cabinRoofH * 0.94], [-0.25, cabinRoofH],
    [0.26, cabinRoofH * 0.97], [0.76, 0.96], [halfZ - 0.65, 0.84],
    [halfZ - 0.16, isBaja ? 0.72 : 0.58], [halfZ, isBaja ? 0.50 : 0.36],
  ];
  const beltKnots = [
    [-halfZ, 0.42], [-halfZ + 0.25, 0.82], [0.0, 0.90], [halfZ - 0.25, 0.76], [halfZ, 0.38],
  ];
  const wBodyKnots = [
    [-halfZ, 0.42], [-halfZ + 0.4, W * 0.34], [0.0, W * 0.39], [halfZ - 0.5, W * 0.34], [halfZ, 0.36],
  ];
  const wRoofKnots = [
    [-halfZ, 0.38], [-0.90, W * 0.32], [-0.25, W * 0.31], [0.26, W * 0.31], [0.76, W * 0.35], [halfZ, 0.30],
  ];
  const evalHull = (z, sSigned) => {
    const sign = sSigned >= 0 ? 1 : -1;
    const s = Math.abs(sSigned);
    const yR = evalSpline1D(roofKnots, z);
    const yB = evalSpline1D(beltKnots, z);
    const wB = evalSpline1D(wBodyKnots, z);
    const wR = evalSpline1D(wRoofKnots, z);
    const yS = isBaja ? 0.34 : 0.23;
    let xA = 0, y = yR;
    if (s <= 0.36) {
      const t = s / 0.36;
      xA = wR * t;
      y = yR + 0.03 * (1 - t * t);
    } else if (s <= 0.62) {
      const t = (s - 0.36) / 0.26;
      xA = lerp(wR, wB, smoothstep(0, 1, t));
      y = lerp(yR, yB, t);
    } else {
      const t = (s - 0.62) / 0.38;
      xA = wB * (1 - 0.08 * t);
      y = lerp(yB, yS, t);
    }
    return [sign * xA, y, z];
  };

  // 1. vehicle_chassis
  {
    const grp = scene.createMeshGroup("vehicle_chassis");
    const poolP = createPrimPool(grp, matPaint, "v_paint");
    const poolD = createPrimPool(grp, matRubber, "v_dark");
    const poolC = createPrimPool(grp, matChrome, "v_chrome");
    const mbD = poolD.get(4000);
    const mbC = poolC.get(6000);

    const isGlassHole = (u, v) => {
      const z = -halfZ + u * halfZ * 2;
      const s = Math.abs(v * 2 - 1);
      if (z > 0.30 && z < 0.72 && s < 0.29) return true;
      if (z > -1.06 && z < -0.62 && s < 0.28) return true;
      if (z > -0.78 && z < 0.44 && s > 0.38 && s < 0.59) return true;
      return false;
    };

    addParametricPatch(poolP, 48, 28, (u, v) => evalHull(-halfZ + u * halfZ * 2, -1 + v * 2),
      (_u, v, pt) => {
        if (vf.patria && Math.abs(pt[0]) < 0.14 && pt[2] > 0.6) return hexToLinear("#2D6A4F");
        if (isBaja && Math.abs(v * 2 - 1) > 0.64) return colAlt;
        return colMain;
      }, { groundY: 0.0, flip: true, skipCell: isGlassHole });

    // Underbody floor pan
    mbD.addBox(0, isBaja ? 0.32 : 0.21, 0, W * 0.66, 0.06, halfZ * 1.72, colDark, { groundY: 0.1 });

    // Iconic separate bulging front & rear swept fenders + running boards!
    for (const sx of [-1, 1]) {
      for (const [az, fRad, isF] of [[zFront, rTire + 0.08, true], [zRear, rTire + 0.09, false]]) {
        const xIn = W * 0.33;
        const xOut = W * (isBaja ? 0.49 : 0.47);
        const span = isBaja ? 0.65 : 0.92;
        addParametricPatch(poolP, 18, 8, (u, v) => {
          const ang = (0.15 + u * 0.75) * Math.PI * (isBaja ? 0.85 : 1.0);
          const x = sx * lerp(xIn, xOut, Math.pow(v, 0.7));
          const drop = (isBaja ? 0.08 : 0.14) * v * v;
          return [x, rTire + Math.sin(ang) * fRad - drop, az + Math.cos(ang) * (fRad + span * 0.12)];
        }, isBaja ? colAlt : colMain, { groundY: 0.15, flip: sx < 0 });
      }
      // Running boards connecting fenders
      mbD.addBox(sx * (W * 0.42), isBaja ? 0.34 : 0.23, 0.0, 0.16, 0.045, Math.abs(zFront - zRear) - rTire * 1.5, colDark, { groundY: 0.15 });
    }

    // Interior seats, dash & steering wheel visible through cabin_glass
    mbD.addBox(0, isBaja ? 0.48 : 0.38, -0.1, W * 0.56, 0.12, 1.48, colTrim, { groundY: 0.3 });
    for (const sx of [-1, 1]) {
      mbD.addBox(sx * 0.24, 0.58, 0.05, 0.34, 0.12, 0.38, colDark, { groundY: 0.4 });
      mbD.addBox(sx * 0.24, 0.82, -0.10, 0.34, 0.44, 0.10, colDark, { groundY: 0.5 });
    }
    mbD.addBox(0, 0.60, -0.68, W * 0.54, 0.12, 0.36, colDark, { groundY: 0.4 });
    mbD.addBox(0, 0.86, 0.52, W * 0.58, 0.18, 0.26, colMain, { groundY: 0.6 });
    mbC.addTube([[0.28, 0.82, 0.50], [0.28, 0.90, 0.28]], 0.022, 8, colDark, { groundY: 0.7 });
    mbC.addTube(Array.from({ length: 15 }, (_, k) => {
      const a = (TAU * k) / 14;
      return [0.28 + 0.14 * Math.cos(a), 0.90 + 0.12 * Math.sin(a), 0.28 - 0.05 * Math.sin(a)];
    }), 0.015, 6, colChrome, { groundY: 0.7 });

    if (isBaja) {
      // Exposed rear air-cooled flat-4 engine cage + twin stinger exhausts!
      mbD.addBox(0, 0.62, -halfZ - 0.06, 0.62, 0.36, 0.28, colDark, { groundY: 0.4 });
      mbC.addCylinder(0, 0.68, -halfZ - 0.10, 0.12, 0.12, 0.18, 16, colChrome, { groundY: 0.5 });
      for (const sx of [-1, 1]) {
        mbC.addTube([[sx * 0.22, 0.48, -halfZ - 0.12], [sx * 0.30, 0.58, -halfZ - 0.26], [sx * 0.18, 0.82, -halfZ - 0.22]], 0.028, 10, colChrome, { groundY: 0.4 });
        // Rear engine guard tube cage
        mbC.addTube([[sx * 0.40, 0.44, -halfZ], [sx * 0.42, 0.74, -halfZ - 0.22], [sx * 0.34, 0.82, -halfZ - 0.08]], 0.020, 8, colDark, { groundY: 0.4 });
      }
      // Roof expedition basket rack with spare tire
      const rkY = cabinRoofH + 0.05;
      mbC.addTube([[-0.42, rkY, -0.78], [0.42, rkY, -0.78], [0.42, rkY, 0.30], [-0.42, rkY, 0.30], [-0.42, rkY, -0.78]], 0.016, 8, colDark, { groundY: 1.0 });
      for (const rz of [-0.62, -0.24, 0.14]) {
        mbC.addTube([[-0.42, rkY, rz], [0.42, rkY, rz]], 0.012, 6, colDark, { groundY: 1.0 });
      }
      // Front tubular desert bull-bar
      mbC.addTube([[-0.48, 0.46, halfZ - 0.02], [-0.36, 0.68, halfZ + 0.12], [0.36, 0.68, halfZ + 0.12], [0.48, 0.46, halfZ - 0.02]], 0.024, 10, colDark, { groundY: 0.4 });
    } else {
      // Classic Vocho chrome bumper blades + overriders + dual peashooter exhausts
      for (const [zs, zb] of [[1, halfZ + 0.05], [-1, -halfZ - 0.05]]) {
        mbC.addBox(0, 0.34, zb, W * 0.86, 0.09, 0.07, colChrome, { groundY: 0.2 });
        for (const ox of [-0.34, 0.34]) mbC.addBox(ox, 0.36, zb + zs * 0.04, 0.055, 0.19, 0.06, colChrome, { groundY: 0.2 });
      }
      for (const sx of [-1, 1]) {
        mbC.addTube([[sx * 0.18, 0.24, -halfZ + 0.16], [sx * 0.20, 0.24, -halfZ - 0.10]], 0.024, 10, colChrome, { groundY: 0.15 });
      }
      // Rear engine decklid louver bars
      for (let i = 0; i < 6; i++) {
        mbC.addBox(0, 0.56 + i * 0.038, -halfZ + 0.12, 0.44, 0.014, 0.04, colDark, { groundY: 0.4 });
      }
    }
    nodeMap.set("vehicle_chassis", scene.addNode({ name: "vehicle_chassis", mesh: grp.index }));
  }

  // 2..5. Wheels
  const wCols = { tire: colTire, whitewall: hexToLinear("#F4EDE0"), rim: isBaja ? colDark : colChrome, accent: isBaja ? colAlt : colChrome, rotor: colRotor, caliper: colDark };
  for (const [nm, wx, wz, left] of [["wheel_fl", xTrack, zFront, true], ["wheel_fr", -xTrack, zFront, false], ["wheel_rl", xTrack, zRear, true], ["wheel_rr", -xTrack, zRear, false]]) {
    const grp = scene.createMeshGroup(nm);
    addWheelAssembly(
      createPrimPool(grp, matRubber, nm + "_t"),
      createPrimPool(grp, matChrome, nm + "_m"),
      createPrimPool(grp, matRubber, nm + "_b"),
      wx, rTire, wz, wHalf, left ? 1 : -1, wCols,
      { tireSegs: 24, rRim, spokes: 8, hubcap: !isBaja, knobby: isBaja, whitewall: !isBaja && !vf.nocturna }
    );
    nodeMap.set(nm, scene.addNode({ name: nm, mesh: grp.index }));
  }

  // 6. cabin_glass
  {
    const grp = scene.createMeshGroup("cabin_glass");
    const poolG = createPrimPool(grp, matGlass, "v_glass");
    addParametricPatch(poolG, 18, 12, (u, v) => {
      const pt = evalHull(0.28 + u * 0.46, -0.30 + v * 0.60);
      return [pt[0], pt[1] - 0.008, pt[2]];
    }, colWarmLamp, { groundY: 0.9, flip: true });
    addParametricPatch(poolG, 16, 12, (u, v) => {
      const pt = evalHull(-1.08 + u * 0.48, -0.29 + v * 0.58);
      return [pt[0], pt[1] - 0.008, pt[2]];
    }, colWarmLamp, { groundY: 0.9, flip: true });
    for (const sx of [-1, 1]) {
      addParametricPatch(poolG, 20, 8, (u, v) => {
        const pt = evalHull(-0.80 + u * 1.26, sx * (0.37 + v * 0.23));
        return [pt[0] - sx * 0.008, pt[1], pt[2]];
      }, colWarmLamp, { groundY: 0.85, flip: sx > 0 });
    }
    nodeMap.set("cabin_glass", scene.addNode({ name: "cabin_glass", mesh: grp.index }));
  }

  // 7. lights_and_trim
  {
    const grp = scene.createMeshGroup("lights_and_trim");
    const poolC = createPrimPool(grp, matChrome, "v_trim_c");
    const poolL = createPrimPool(grp, matLight, "v_lights");
    const mbC = poolC.get(3000);
    const mbL = poolL.get(3000);

    for (const sx of [-1, 1]) {
      // Iconic round Vocho bug-eye headlamps
      const hx = sx * (isBaja ? 0.38 : W * 0.37);
      const hy = isBaja ? 0.66 : 0.60;
      const hz = halfZ - (isBaja ? 0.06 : 0.14);
      mbC.addTube(Array.from({ length: 19 }, (_, k) => {
        const a = (TAU * k) / 18;
        return [hx + 0.095 * Math.cos(a), hy + 0.095 * Math.sin(a), hz];
      }), 0.014, 7, colChrome, { groundY: 0.4 });
      mbL.addSphere(hx, hy, hz + 0.01, 0.082, 0.082, 0.036, 10, 14, colWarmLamp, { aoStrength: 0.01 });
      // Classic fender-top amber turn bullets
      mbL.addSphere(hx, hy + 0.19, hz - 0.16, 0.032, 0.026, 0.065, 8, 10, colAmber, { aoStrength: 0.01 });
      // Rear oval ruby/amber taillights
      mbL.addSphere(sx * W * 0.37, isBaja ? 0.72 : 0.62, -halfZ + 0.02, 0.055, 0.072, 0.034, 10, 12, colRuby, { aoStrength: 0.01 });
      // Vintage round side mirrors
      mbC.addTube([[sx * W * 0.34, 0.94, 0.48], [sx * W * 0.49, 0.99, 0.46]], 0.009, 6, colChrome, { groundY: 0.8 });
      mbC.addCylinder(sx * W * 0.49, 0.99, 0.46, 0.046, 0.046, 0.022, 12, colChrome, { groundY: 0.8 });
    }
    if (isBaja) {
      // Twin bull-bar rally lamps + roof amber bar
      for (const sx of [-1, 1]) {
        mbL.addSphere(sx * 0.20, 0.76, halfZ + 0.12, 0.068, 0.068, 0.034, 10, 12, colAmber, { aoStrength: 0.01 });
      }
      mbL.addBox(0, cabinRoofH + 0.09, 0.28, 0.68, 0.055, 0.055, colAmber, { aoStrength: 0.01 });
    }
    // Dual chrome windshield wipers
    mbC.addTube([[-0.30, 0.96, 0.72], [0.02, 1.02, 0.62]], 0.009, 6, colDark, { groundY: 0.9 });
    mbC.addTube([[0.04, 0.96, 0.72], [0.36, 1.02, 0.62]], 0.009, 6, colDark, { groundY: 0.9 });

    nodeMap.set("lights_and_trim", scene.addNode({ name: "lights_and_trim", mesh: grp.index }));
  }

  finishScene(scene, entry, nodeMap, outGlb, outManifest);
}
buildShard();
