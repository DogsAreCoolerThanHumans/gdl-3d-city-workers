#!/usr/bin/env node
/**
 * Wave-11 Guadalajara Vehicle Shard Builder: V233
 * Nissan Tsuru Taxi Amarillo GDL — Variante Avenida Vallarta
 * Archetype: car/tsuru_taxi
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
const SHARD_ID = "V233";
const BUILDER_NAME = "build_V233.mjs";
const ARCH_SUB = "tsuru_taxi";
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

const CFG = {"isHatch":false,"roofF":0.14,"roofB":-0.22,"hoodZ":0.28,"trunkZ":-0.36,"noseY":0.49,"tailY":0.54,"beltY":0.55,"grille":"slat","spokes":6,"rT":0.285,"roofSign":"TAXI","spoiler":"none","tuner":false,"twoTone":false};

function buildShard() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  const scene = new GltfSceneBuilder(entry.id + "_Car");
  const rng = makeRng(hashSeed(entry.id));
  const vf = getVariantFlags(entry.title);

  const W = entry.dimensionsM.widthX;
  const H = entry.dimensionsM.heightY;
  const D = entry.dimensionsM.depthZ;
  const halfZ = D * 0.49;
  const p = entry.paletteHexes ?? ["#D96B27", "#232120", "#E8DFD1", "#44403C"];
  const tint = 0.96 + rng() * 0.08;

  const colMain = shadeColor(hexToLinear(safeHex(p[0], "#D96B27")), tint);
  const colDark = hexToLinear(safeHex(p[1], "#22201E"));
  const colLight = hexToLinear(safeHex(p[2], "#E8DFD1"));
  const colAccent = hexToLinear(safeHex(p[3], "#55504A"));
  const colChrome = hexToLinear("#ECE5DA");
  const colTire = hexToLinear("#1A1817");
  const colRotor = hexToLinear("#9A9288");
  const colWarmLamp = hexToLinear("#FFF0C8");
  const colAmber = hexToLinear("#FFB74D");
  const colRuby = hexToLinear("#D8241C");
  const colPatriaGreen = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colStripe = vf.patria ? colPatriaGreen : vf.urbano ? colOrange : vf.chapu ? hexToLinear("#D8914E") : colAccent;

  const matPaint = scene.addMaterial("Pintura_Carroceria", { baseColorFactor: [1,1,1,1], metallicFactor: 0.62, roughnessFactor: 0.22, doubleSided: true });
  const matTrim = scene.addMaterial("Plastico_Llantas", { baseColorFactor: [1,1,1,1], metallicFactor: 0.06, roughnessFactor: 0.78, doubleSided: true });
  const matMetal = scene.addMaterial("Cromo_Rines", { baseColorFactor: [1,1,1,1], metallicFactor: 0.90, roughnessFactor: 0.16, doubleSided: true });
  const matGlass = scene.addMaterial("Cristal_Cabina", { baseColorFactor: [0.28, 0.24, 0.19, vf.nocturna ? 0.50 : 0.40], metallicFactor: 0.15, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matLight = scene.addMaterial("Faros_Calaveras", { baseColorFactor: [1, 0.90, 0.66, 1], metallicFactor: 0.0, roughnessFactor: 0.12, emissiveFactor: [0.96, 0.60, 0.16], doubleSided: true });

  const rTire = CFG.rT;
  const wHalf = CFG.tuner ? 0.110 : 0.095;
  const rRim = rTire * 0.64;
  const zFront = halfZ * 0.625;
  const zRear = -halfZ * 0.615;
  const xTrack = W * 0.5 - wHalf - 0.015;
  const roofH = CFG.roofSign ? H - 0.13 : H;
  const sillBase = CFG.tuner ? 0.145 : 0.185;
  const bodyHW = W * 0.49;

  // Profile splines parameterized directly to dimensionsM
  const zR0 = halfZ * CFG.roofB * 2;
  const zR1 = halfZ * CFG.roofF * 2;
  const zH0 = halfZ * CFG.hoodZ * 2;
  const zT0 = halfZ * CFG.trunkZ * 2;
  const yBelt = roofH * CFG.beltY;

  const roofKnots = [
    [-halfZ, 0.30], [-halfZ + 0.08, roofH * CFG.tailY], [zT0, roofH * (CFG.isHatch ? 0.62 : CFG.tailY + 0.05)],
    [zR0, roofH * 0.985], [0.0, roofH], [zR1, roofH * 0.975], [zH0, roofH * 0.59],
    [halfZ - 0.12, roofH * CFG.noseY], [halfZ, 0.28],
  ];
  const beltKnots = [
    [-halfZ, 0.30], [-halfZ + 0.10, roofH * CFG.tailY], [0.0, yBelt],
    [halfZ - 0.12, roofH * CFG.noseY], [halfZ, 0.28],
  ];
  const wBodyKnots = [
    [-halfZ, bodyHW * 0.86], [-halfZ + 0.28, bodyHW * 0.96], [zRear, bodyHW],
    [0.0, bodyHW * 0.98], [zFront, bodyHW], [halfZ - 0.26, bodyHW * 0.96], [halfZ, bodyHW * 0.85],
  ];
  const wRoofKnots = [
    [-halfZ, bodyHW * 0.80], [zT0, bodyHW * 0.88], [zR0, bodyHW * 0.72], [zR1, bodyHW * 0.72],
    [zH0, bodyHW * 0.87], [halfZ, bodyHW * 0.79],
  ];

  const evalWellY = (z) => {
    const rW = rTire + 0.052;
    for (const az of [zFront, zRear]) {
      const dz = z - az;
      if (Math.abs(dz) < rW) return Math.max(sillBase, rTire + Math.sqrt(Math.max(0, rW * rW - dz * dz)) * 0.90);
    }
    return sillBase;
  };
  const evalCar = (z, sSigned) => {
    const sign = sSigned >= 0 ? 1 : -1;
    const s = Math.abs(sSigned);
    const yR = evalSpline1D(roofKnots, z);
    const yB = evalSpline1D(beltKnots, z);
    const yS = evalWellY(z);
    const wB = evalSpline1D(wBodyKnots, z);
    const wR = evalSpline1D(wRoofKnots, z);
    let xA = 0, y = yR;
    if (s <= 0.35) {
      const t = s / 0.35;
      xA = wR * t;
      y = yR + 0.018 * (1 - t * t);
    } else if (s <= 0.60) {
      const t = (s - 0.35) / 0.25;
      xA = lerp(wR, wB * 0.98, smoothstep(0, 1, t));
      y = lerp(yR, yB, t);
    } else {
      const t = (s - 0.60) / 0.40;
      const crease = t < 0.28 ? 0.022 * Math.sin((t / 0.28) * Math.PI) : 0;
      const tuck = t > 0.76 ? -0.045 * ((t - 0.76) / 0.24) : 0;
      xA = wB * 0.98 + crease + tuck;
      y = lerp(yB, yS, t);
    }
    return [sign * xA, y, z];
  };

  const nodeMap = new Map();

  // 1. vehicle_chassis
  {
    const grp = scene.createMeshGroup("vehicle_chassis");
    const poolP = createPrimPool(grp, matPaint, "c_paint");
    const poolT = createPrimPool(grp, matTrim, "c_trim");
    const poolM = createPrimPool(grp, matMetal, "c_metal");
    const mbT = poolT.get(4000);
    const mbM = poolM.get(4000);

    const isWinHole = (u, v) => {
      const z = -halfZ + u * halfZ * 2;
      const s = Math.abs(v * 2 - 1);
      if (z > zR1 + 0.03 && z < zH0 - 0.03 && s < 0.305) return true;
      if (z > zT0 + 0.03 && z < zR0 - 0.03 && s < 0.295) return true;
      if (z > zR0 - 0.05 && z < zR1 + 0.14 && s > 0.37 && s < 0.585) return true;
      return false;
    };

    addParametricPatch(poolP, 58, 34, (u, v) => evalCar(-halfZ + u * halfZ * 2, -1 + v * 2),
      (_u, v, pt) => {
        const s = Math.abs(v * 2 - 1);
        if (CFG.twoTone && pt[1] > yBelt + 0.06 && pt[2] > zT0 && pt[2] < zH0) return colDark;
        if (CFG.roofSign === "TAXI" && s > 0.65 && s < 0.78 && Math.abs(pt[2]) < halfZ * 0.62) return colDark;
        if (CFG.roofSign === "SITIO" && s > 0.66 && s < 0.78 && Math.abs(pt[2]) < halfZ * 0.65) return colOrange;
        if (vf.patria && Math.abs(pt[0]) < 0.14 && pt[2] > zH0) return colPatriaGreen;
        if ((vf.urbano || vf.chapu) && s > 0.68 && s < 0.76) return colStripe;
        if (s > 0.88) return colDark;
        return colMain;
      }, { groundY: 0.0, flip: true, skipCell: isWinHole });

    // Underbody tray & 4 wheel-well liners
    mbT.addBox(0, sillBase + 0.02, 0, W * 0.82, 0.06, D * 0.84, colDark, { groundY: 0.1 });
    for (const sx of [-1, 1]) {
      for (const az of [zFront, zRear]) {
        addParametricPatch(poolT, 14, 6, (u, v) => {
          const a = Math.PI * u;
          return [sx * (W * 0.28 + v * W * 0.20), rTire + Math.sin(a) * (rTire + 0.042), az + Math.cos(a) * (rTire + 0.046)];
        }, colDark, { groundY: 0.1, flip: sx < 0 });
      }
      // Side skirts / rocker trim + door handles
      mbT.addBox(sx * bodyHW * 0.96, sillBase + 0.05, 0, 0.05, 0.075, Math.abs(zFront - zRear) - rTire * 2.1, CFG.tuner ? colAccent : colDark, { groundY: 0.1 });
      mbM.addBox(sx * bodyHW * 1.00, yBelt - 0.12, 0.02, 0.025, 0.032, 0.14, colChrome, { groundY: 0.5 });
      mbM.addBox(sx * bodyHW * 1.00, yBelt - 0.12, -0.78, 0.025, 0.032, 0.14, colChrome, { groundY: 0.5 });
      // Side mirror housings
      mbT.addBox(sx * (bodyHW + 0.05), yBelt + 0.06, zH0 - 0.10, 0.12, 0.09, 0.08, CFG.tuner ? colDark : colMain, { groundY: 0.7 });
      mbT.addBox(sx * (bodyHW - 0.02), yBelt + 0.03, zH0 - 0.08, 0.08, 0.045, 0.06, colDark, { groundY: 0.7 });
    }

    // Front & rear sculpted bumpers + grille
    for (const [zs, zb] of [[1, halfZ + 0.015], [-1, -halfZ - 0.015]]) {
      mbT.addBox(0, 0.30, zb, W * 0.88, 0.22, 0.10, CFG.roofSign ? colDark : colMain, { groundY: 0.15 });
      mbT.addBox(0, 0.20, zb + zs * 0.03, W * 0.84, 0.05, 0.08, colDark, { groundY: 0.15 });
    }
    mbT.addBox(0, roofH * CFG.noseY - 0.22, halfZ + 0.02, W * 0.44, 0.16, 0.05, colDark, { groundY: 0.3 });
    for (let gi = -1; gi <= 1; gi++) {
      mbM.addBox(0, roofH * CFG.noseY - 0.22 + gi * 0.045, halfZ + 0.048, W * (CFG.grille === "hex" ? 0.38 : 0.42), 0.016, 0.018, colChrome, { groundY: 0.3 });
    }

    // Interior seats, dash, console, steering wheel visible through tinted glass
    mbT.addBox(0, 0.28, -0.1, W * 0.72, 0.08, 1.80, colDark, { groundY: 0.2 });
    for (const sx of [-1, 1]) {
      mbT.addBox(sx * 0.32, 0.46, 0.08, 0.40, 0.12, 0.42, colAccent, { groundY: 0.3 });
      mbT.addBox(sx * 0.32, 0.72, -0.10, 0.40, 0.46, 0.11, colAccent, { groundY: 0.5 });
      mbT.addBox(sx * 0.32, 1.00, -0.12, 0.20, 0.16, 0.09, colDark, { groundY: 0.8 });
    }
    mbT.addBox(0, 0.48, -0.78, W * 0.68, 0.12, 0.40, colDark, { groundY: 0.4 });
    mbT.addBox(0, 0.74, -0.96, W * 0.68, 0.42, 0.12, colDark, { groundY: 0.6 });
    mbT.addBox(0, yBelt - 0.02, zH0 - 0.14, W * 0.74, 0.20, 0.32, colDark, { groundY: 0.6 });
    mbM.addTube([[0.32, yBelt - 0.06, zH0 - 0.24], [0.32, yBelt + 0.04, zH0 - 0.46]], 0.022, 8, colDark, { groundY: 0.7 });
    mbM.addTube(Array.from({ length: 13 }, (_, k) => {
      const a = (TAU * k) / 12;
      return [0.32 + 0.15 * Math.cos(a), yBelt + 0.04 + 0.13 * Math.sin(a), zH0 - 0.46 - 0.05 * Math.sin(a)];
    }), 0.015, 6, colChrome, { groundY: 0.7 });

    // Spoiler variants
    if (CFG.spoiler === "gt") {
      for (const sx of [-1, 1]) {
        mbT.addBox(sx * 0.46, roofH * CFG.tailY + 0.18, -halfZ + 0.18, 0.04, 0.26, 0.14, colDark, { groundY: 0.7 });
      }
      mbT.addBox(0, roofH * CFG.tailY + 0.30, -halfZ + 0.16, W * 0.90, 0.036, 0.20, colAccent, { groundY: 0.9 });
      // Hood scoop on tuner
      mbT.addBox(0, roofH * CFG.noseY + 0.16, zH0 + 0.36, 0.40, 0.055, 0.42, colDark, { groundY: 0.7 });
    } else if (CFG.spoiler === "roof") {
      mbT.addBox(0, roofH - 0.02, zR0 - 0.06, W * 0.68, 0.045, 0.18, colMain, { groundY: 1.0 });
    } else if (CFG.spoiler === "lip") {
      mbT.addBox(0, roofH * CFG.tailY + 0.04, -halfZ + 0.12, W * 0.76, 0.04, 0.10, colDark, { groundY: 0.7 });
    }

    // Exhaust tip(s)
    const exSides = CFG.tuner ? [-1, 1] : [-1];
    for (const sx of exSides) {
      mbM.addTube([[sx * 0.42, 0.20, -halfZ + 0.22], [sx * 0.42, 0.20, -halfZ - 0.08]], CFG.tuner ? 0.042 : 0.028, 12, colChrome, { groundY: 0.1 });
    }
    nodeMap.set("vehicle_chassis", scene.addNode({ name: "vehicle_chassis", mesh: grp.index }));
  }

  // 2..5. Wheels
  const spokeCol = CFG.tuner ? hexToLinear("#D8914E") : vf.nocturna ? colDark : colChrome;
  const wCols = { tire: colTire, rim: colChrome, spokeColor: spokeCol, accent: colAccent, rotor: colRotor, caliper: CFG.tuner ? colRuby : colDark };
  for (const [nm, wx, wz, left] of [["wheel_fl", xTrack, zFront, true], ["wheel_fr", -xTrack, zFront, false], ["wheel_rl", xTrack, zRear, true], ["wheel_rr", -xTrack, zRear, false]]) {
    const grp = scene.createMeshGroup(nm);
    addWheelAssembly(
      createPrimPool(grp, matTrim, nm + "_t"),
      createPrimPool(grp, matMetal, nm + "_m"),
      createPrimPool(grp, matTrim, nm + "_b"),
      wx, rTire, wz, wHalf, left ? 1 : -1, wCols,
      { tireSegs: 28, rRim, spokes: CFG.spokes + (vf.vallarta ? 2 : 0), spokeRot: rng() * 0.5 }
    );
    nodeMap.set(nm, scene.addNode({ name: nm, mesh: grp.index }));
  }

  // 6. cabin_glass
  {
    const grp = scene.createMeshGroup("cabin_glass");
    const poolG = createPrimPool(grp, matGlass, "c_glass");
    addParametricPatch(poolG, 18, 12, (u, v) => {
      const pt = evalCar(zR1 + u * (zH0 - zR1), -0.31 + v * 0.62);
      return [pt[0], pt[1] - 0.008, pt[2]];
    }, colWarmLamp, { groundY: 0.85, flip: true });
    addParametricPatch(poolG, 16, 12, (u, v) => {
      const pt = evalCar(zT0 + u * (zR0 - zT0), -0.30 + v * 0.60);
      return [pt[0], pt[1] - 0.008, pt[2]];
    }, colWarmLamp, { groundY: 0.85, flip: true });
    for (const sx of [-1, 1]) {
      addParametricPatch(poolG, 20, 8, (u, v) => {
        const pt = evalCar(zR0 - 0.04 + u * (zR1 - zR0 + 0.18), sx * (0.365 + v * 0.225));
        return [pt[0] - sx * 0.008, pt[1], pt[2]];
      }, colWarmLamp, { groundY: 0.82, flip: sx > 0 });
    }
    nodeMap.set("cabin_glass", scene.addNode({ name: "cabin_glass", mesh: grp.index }));
  }

  // 7. lights_and_trim
  {
    const grp = scene.createMeshGroup("lights_and_trim");
    const poolM = createPrimPool(grp, matMetal, "c_trim_m");
    const poolL = createPrimPool(grp, matLight, "c_lights");
    const mbM = poolM.get(3000);
    const mbL = poolL.get(3000);

    for (const sx of [-1, 1]) {
      // Sculpted headlamps + amber turn/DRL blades
      mbL.addBox(sx * W * 0.34, roofH * CFG.noseY - 0.12, halfZ + 0.015, 0.28, 0.10, 0.06, colWarmLamp, { aoStrength: 0.01 });
      mbL.addBox(sx * W * 0.36, 0.31, halfZ + 0.055, 0.16, 0.06, 0.03, colAmber, { aoStrength: 0.01 });
      // Tail lamps
      mbL.addBox(sx * W * 0.34, roofH * CFG.tailY - 0.10, -halfZ - 0.015, 0.30, 0.11, 0.05, colRuby, { aoStrength: 0.01 });
      mbL.addBox(sx * W * 0.34, roofH * CFG.tailY - 0.10, -halfZ - 0.04, 0.12, 0.045, 0.02, colAmber, { aoStrength: 0.01 });
    }
    // Taxi / Sitio glowing warm amber roof pod!
    if (CFG.roofSign) {
      mbM.addBox(0, roofH + 0.02, 0.14, 0.44, 0.03, 0.20, colDark, { groundY: 1.2 });
      mbL.addBox(0, roofH + 0.075, 0.14, 0.38, 0.10, 0.15, colAmber, { aoStrength: 0.01 });
      mbM.addBox(0, roofH + 0.13, 0.14, 0.40, 0.016, 0.16, colDark, { groundY: 1.2 });
    }
    // License plates front & rear + emblem + wipers + shark-fin antenna
    mbM.addBox(0, 0.29, halfZ + 0.068, 0.30, 0.14, 0.02, colLight, { groundY: 0.2 });
    mbM.addBox(0, 0.32, -halfZ - 0.068, 0.30, 0.14, 0.02, colLight, { groundY: 0.2 });
    mbM.addCylinder(0, roofH * CFG.noseY - 0.22, halfZ + 0.055, 0.048, 0.048, 0.018, 16, colChrome, { groundY: 0.4 });
    mbM.addTube([[-0.38, yBelt + 0.02, zH0 - 0.02], [0.02, yBelt + 0.08, zH0 - 0.10]], 0.009, 6, colDark, { groundY: 0.8 });
    mbM.addTube([[0.04, yBelt + 0.02, zH0 - 0.02], [0.42, yBelt + 0.08, zH0 - 0.10]], 0.009, 6, colDark, { groundY: 0.8 });
    mbM.addBox(0, roofH + 0.03, zR0 + 0.18, 0.04, 0.06, 0.14, colDark, { groundY: 1.2 });
    if (vf.urbano && !CFG.roofSign) {
      for (const sx of [-1, 1]) mbM.addTube([[sx * bodyHW * 0.62, roofH + 0.01, zR0 + 0.1], [sx * bodyHW * 0.62, roofH + 0.01, zR1 - 0.05]], 0.014, 8, colOrange, { groundY: 1.2 });
    }
    nodeMap.set("lights_and_trim", scene.addNode({ name: "lights_and_trim", mesh: grp.index }));
  }

  finishScene(scene, entry, nodeMap, outGlb, outManifest);
}
buildShard();
