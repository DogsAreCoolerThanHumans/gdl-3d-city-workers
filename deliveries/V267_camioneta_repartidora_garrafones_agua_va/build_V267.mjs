#!/usr/bin/env node
/**
 * Wave-11 Guadalajara Vehicle Shard Builder: V267
 * Camioneta Repartidora Garrafones Agua — Variante Avenida Vallarta
 * Archetype: utility/garrafones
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
const SHARD_ID = "V267";
const BUILDER_NAME = "build_V267.mjs";
const ARCH_SUB = "garrafones";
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
  const scene = new GltfSceneBuilder(entry.id + "_Utility");
  const rng = makeRng(hashSeed(entry.id));
  const vf = getVariantFlags(entry.title);

  const W = entry.dimensionsM.widthX;
  const H = entry.dimensionsM.heightY;
  const D = entry.dimensionsM.depthZ;
  const halfZ = D * 0.49;
  const p = entry.paletteHexes ?? ["#E8E2D7", "#2B2927", "#D8914E", "#4A4540"];
  const tint = 0.96 + rng() * 0.08;

  const colMain = shadeColor(hexToLinear(safeHex(p[0], "#E8E2D7")), tint);
  const colDark = hexToLinear(safeHex(p[1], "#262422"));
  const colAccent = hexToLinear(safeHex(p[2], "#D8914E"));
  const colAlt = hexToLinear(safeHex(p[3], "#5A554E"));
  const colChrome = hexToLinear("#ECE5DA");
  const colTire = hexToLinear("#1B1918");
  const colRotor = hexToLinear("#9E958A");
  const colWarmLamp = hexToLinear("#FFF0C8");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colRuby = hexToLinear("#D8241C");
  const colWood = hexToLinear("#965E34");
  const colGreen = hexToLinear("#2D6A4F");

  const isCombi = ARCH_SUB === "combi";
  const isRedilas = ARCH_SUB === "redilas";
  const isGarraf = ARCH_SUB === "garrafones";
  const isVan = ARCH_SUB === "van";
  const isPatrol = ARCH_SUB === "patrol_suv";
  const isPickup = ARCH_SUB.startsWith("pickup_");
  const isSuv = ARCH_SUB.startsWith("suv_") || isPatrol;

  const matPaint = scene.addMaterial("Pintura_Util", { baseColorFactor: [1,1,1,1], metallicFactor: isRedilas || isGarraf ? 0.30 : 0.48, roughnessFactor: isRedilas ? 0.48 : 0.28, doubleSided: true });
  const matTrim = scene.addMaterial("Hule_Cladding", { baseColorFactor: [1,1,1,1], metallicFactor: 0.06, roughnessFactor: 0.80, doubleSided: true });
  const matMetal = scene.addMaterial("Acero_Cromo", { baseColorFactor: [1,1,1,1], metallicFactor: 0.88, roughnessFactor: 0.20, doubleSided: true });
  const matGlass = scene.addMaterial("Cristal_Util", { baseColorFactor: [0.28, 0.24, 0.19, isPatrol || vf.nocturna ? 0.56 : 0.40], metallicFactor: 0.14, roughnessFactor: 0.07, alphaMode: "BLEND", doubleSided: true });
  const matLight = scene.addMaterial("Faros_Torreta", { baseColorFactor: [1, 0.90, 0.66, 1], metallicFactor: 0.0, roughnessFactor: 0.12, emissiveFactor: [0.97, 0.60, 0.16], doubleSided: true });

  const rTire = isRedilas || isGarraf ? 0.41 : isVan ? 0.37 : isPickup ? 0.39 : isCombi ? 0.325 : 0.365;
  const wHalf = isRedilas ? 0.135 : isPickup || isPatrol ? 0.125 : 0.11;
  const rRim = rTire * 0.60;
  const zFront = isCombi ? halfZ * 0.62 : halfZ * 0.64;
  const zRear = isCombi ? -halfZ * 0.56 : -halfZ * 0.60;
  const xTrack = W * 0.5 - wHalf - 0.025;
  const bodyHW = W * 0.485;
  const cabTopY = isPatrol ? H - 0.16 : isVan ? H - 0.14 : isCombi ? H - 0.12 : H;
  const nodeMap = new Map();

  // 1. vehicle_chassis
  {
    const grp = scene.createMeshGroup("vehicle_chassis");
    const poolP = createPrimPool(grp, matPaint, "u_paint");
    const poolT = createPrimPool(grp, matTrim, "u_trim");
    const poolM = createPrimPool(grp, matMetal, "u_metal");
    const mbP = poolP.get(10000);
    const mbT = poolT.get(6000);
    const mbM = poolM.get(8000);

    // Common underbody + wheel arches + steps + mirrors
    mbT.addBox(0, 0.28, 0, W * 0.80, 0.10, D * 0.84, colDark, { groundY: 0.1 });
    for (const sx of [-1, 1]) {
      for (const az of [zFront, zRear]) {
        addParametricPatch(poolT, 16, 6, (u, v) => {
          const a = Math.PI * u;
          return [sx * (W * 0.28 + v * W * 0.20), rTire + Math.sin(a) * (rTire + 0.055), az + Math.cos(a) * (rTire + 0.058)];
        }, colDark, { groundY: 0.1, flip: sx < 0 });
      }
      // Side mirror assemblies
      mbT.addBox(sx * (bodyHW + 0.06), Math.min(1.36, cabTopY * 0.68), isCombi ? halfZ - 0.46 : halfZ * 0.26, 0.14, 0.20, 0.09, colDark, { groundY: 0.8 });
      mbM.addTube([[sx * bodyHW * 0.94, Math.min(1.26, cabTopY * 0.63), isCombi ? halfZ - 0.44 : halfZ * 0.26], [sx * (bodyHW + 0.04), Math.min(1.36, cabTopY * 0.68), isCombi ? halfZ - 0.46 : halfZ * 0.26]], 0.014, 6, colDark, { groundY: 0.8 });
    }

    if (isCombi) {
      // Iconic VW Combi two-tone flat-nose bus!
      const beltY = 1.06;
      const roofK = [
        [-halfZ, 0.36], [-halfZ + 0.08, cabTopY * 0.92], [-halfZ + 0.22, cabTopY],
        [halfZ - 0.24, cabTopY], [halfZ - 0.06, beltY + 0.04], [halfZ, 0.34],
      ];
      addParametricPatch(poolP, 48, 30, (u, v) => {
        const z = -halfZ + u * halfZ * 2;
        const s = Math.abs(v * 2 - 1);
        const sg = v * 2 - 1 >= 0 ? 1 : -1;
        const yT = evalSpline1D(roofK, z);
        const w = bodyHW * (0.94 + 0.06 * smoothstep(0.0, 0.25, u) * smoothstep(1.0, 0.85, u));
        let xA = 0, y = yT;
        if (s <= 0.34) { xA = w * (s / 0.34); y = yT + 0.04 * (1 - Math.pow(s / 0.34, 2)); }
        else { const t = (s - 0.34) / 0.66; xA = w; y = lerp(yT, 0.24, t); }
        return [sg * xA, y, z];
      }, (_u, _v, pt) => (pt[1] > beltY ? colMain : colAccent), {
        groundY: 0.0, flip: true,
        skipCell: (u, v) => {
          const z = -halfZ + u * halfZ * 2;
          const s = Math.abs(v * 2 - 1);
          if (z > halfZ - 0.20 && z < halfZ - 0.02 && s < 0.30) return true;
          if (z > -halfZ + 0.32 && z < halfZ - 0.32 && s > 0.38 && s < 0.60) return true;
          return false;
        },
      });
      // Classic VW chrome front/rear bumpers & luggage rack with wood slats
      for (const zb of [halfZ + 0.04, -halfZ - 0.04]) mbM.addBox(0, 0.34, zb, W * 0.94, 0.12, 0.09, colChrome, { groundY: 0.2 });
      const rkY = cabTopY + 0.04;
      mbM.addTube([[-0.64, rkY, -1.35], [0.64, rkY, -1.35], [0.64, rkY, 0.85], [-0.64, rkY, 0.85], [-0.64, rkY, -1.35]], 0.018, 8, colChrome, { groundY: 1.4 });
      for (let i = -3; i <= 3; i++) mbP.addBox(i * 0.17, rkY - 0.01, -0.25, 0.08, 0.022, 2.05, colWood, { groundY: 1.4 });
      // Interior bench seats
      mbT.addBox(0, 0.62, 0.85, W * 0.72, 0.38, 0.45, colDark, { groundY: 0.4 });
      mbT.addBox(0, 0.62, -0.25, W * 0.72, 0.38, 0.45, colDark, { groundY: 0.4 });
    } else if (isPickup) {
      // Crew-cab + separate open ribbed cargo bed + sport roll bar + step rails!
      const bedJoin = -0.22;
      const beltY = 1.08;
      // Cab shell
      const cabK = [
        [bedJoin, cabTopY], [halfZ * 0.28, cabTopY], [halfZ * 0.56, beltY + 0.04],
        [halfZ - 0.14, beltY - 0.06], [halfZ, 0.42],
      ];
      addParametricPatch(poolP, 36, 26, (u, v) => {
        const z = bedJoin + u * (halfZ - bedJoin);
        const s = Math.abs(v * 2 - 1);
        const sg = v * 2 - 1 >= 0 ? 1 : -1;
        const yT = evalSpline1D(cabK, z);
        let xA = 0, y = yT;
        if (s <= 0.34) { xA = bodyHW * 0.86 * (s / 0.34); y = yT + 0.025 * (1 - Math.pow(s / 0.34, 2)); }
        else if (s <= 0.60) { const t = (s - 0.34) / 0.26; xA = lerp(bodyHW * 0.86, bodyHW, t); y = lerp(yT, beltY, t); }
        else { const t = (s - 0.60) / 0.40; xA = bodyHW * (1 - 0.05 * t); y = lerp(beltY, 0.34, t); }
        return [sg * xA, y, z];
      }, (_u, v, pt) => (vf.patria && Math.abs(pt[0]) < 0.16 && pt[2] > halfZ * 0.55 ? colGreen : Math.abs(v * 2 - 1) > 0.86 ? colDark : colMain), {
        groundY: 0.2, flip: true,
        skipCell: (u, v) => {
          const z = bedJoin + u * (halfZ - bedJoin);
          const s = Math.abs(v * 2 - 1);
          if (z > halfZ * 0.28 && z < halfZ * 0.54 && s < 0.30) return true;
          if (z > bedJoin + 0.16 && z < halfZ * 0.32 && s > 0.38 && s < 0.58) return true;
          return false;
        },
      });
      // Back wall of crew cab
      mbP.addBox(0, (cabTopY + 0.34) * 0.5, bedJoin + 0.03, W * 0.88, cabTopY - 0.34, 0.08, colMain, { groundY: 0.3 });
      // Separate open cargo bed (dark ribbed liner + raised sidewalls + tailgate!)
      const bedLen = bedJoin - (-halfZ);
      const bedCZ = (-halfZ + bedJoin) * 0.5;
      mbT.addBox(0, 0.56, bedCZ, W * 0.86, 0.10, bedLen, colDark, { groundY: 0.4 });
      for (let r = -5; r <= 5; r++) mbT.addBox(r * 0.12, 0.62, bedCZ, 0.04, 0.025, bedLen * 0.94, colAlt, { groundY: 0.5 });
      for (const sx of [-1, 1]) {
        mbP.addBox(sx * (bodyHW - 0.06), 0.80, bedCZ, 0.13, 0.58, bedLen, colMain, { groundY: 0.4 });
        mbT.addBox(sx * (bodyHW - 0.06), 1.10, bedCZ, 0.14, 0.045, bedLen, colDark, { groundY: 0.9 });
        // Side step bars
        mbM.addTube([[sx * (bodyHW + 0.01), 0.28, zRear + 0.72], [sx * (bodyHW + 0.01), 0.28, zFront - 0.48]], 0.036, 10, colDark, { groundY: 0.2 });
      }
      // Tailgate
      mbP.addBox(0, 0.80, -halfZ + 0.05, W * 0.92, 0.56, 0.09, colMain, { groundY: 0.4 });
      mbT.addBox(0, 0.94, -halfZ + 0.005, 0.22, 0.06, 0.04, colDark, { groundY: 0.7 });
      // Tubular sport roll-bar / headache rack!
      mbM.addTube([[-bodyHW * 0.82, 1.10, bedJoin - 0.12], [-bodyHW * 0.72, cabTopY - 0.02, bedJoin - 0.14], [bodyHW * 0.72, cabTopY - 0.02, bedJoin - 0.14], [bodyHW * 0.82, 1.10, bedJoin - 0.12]], 0.030, 10, colDark, { groundY: 1.0 });
      for (const sx of [-1, 1]) {
        mbM.addTube([[sx * bodyHW * 0.72, cabTopY - 0.04, bedJoin - 0.18], [sx * bodyHW * 0.82, 1.10, bedJoin - 1.05]], 0.026, 8, colDark, { groundY: 1.0 });
      }
      // Heavy work bumpers + front grille
      mbT.addBox(0, 0.44, halfZ + 0.04, W * 0.94, 0.28, 0.12, colDark, { groundY: 0.2 });
      mbT.addBox(0, 0.44, -halfZ - 0.04, W * 0.94, 0.22, 0.12, colChrome, { groundY: 0.2 });
      mbM.addBox(0, 0.82, halfZ + 0.02, W * 0.58, 0.34, 0.06, colDark, { groundY: 0.5 });
      for (let g = -1; g <= 1; g++) mbM.addBox(0, 0.82 + g * 0.09, halfZ + 0.055, W * 0.54, 0.032, 0.022, colChrome, { groundY: 0.5 });
      // Interior seats & dash
      mbT.addBox(0, 0.76, 0.55, W * 0.74, 0.42, 0.40, colDark, { groundY: 0.5 });
      mbT.addBox(0, 0.90, halfZ * 0.46, W * 0.76, 0.24, 0.30, colDark, { groundY: 0.7 });
      if (vf.taller) mbT.addBox(0, 0.82, bedJoin - 0.36, W * 0.72, 0.44, 0.48, colAlt, { groundY: 0.6 });
    } else if (isRedilas || isGarraf) {
      // Cab-forward Mexican work truck + wooden Redilas stake bed OR water-jug rack!
      const cabFront = halfZ;
      const cabBack = halfZ - 1.85;
      const cabH = Math.min(2.05, H - 0.20);
      mbP.addBox(0, 1.18, (cabFront + cabBack) * 0.5, W * 0.86, 1.56, 1.78, colMain, { groundY: 0.3 });
      mbT.addBox(0, 0.42, cabFront + 0.04, W * 0.92, 0.24, 0.14, colDark, { groundY: 0.2 });
      mbT.addBox(0, 0.78, cabFront + 0.01, W * 0.66, 0.26, 0.06, colDark, { groundY: 0.5 });
      for (const sx of [-1, 1]) mbM.addBox(sx * W * 0.46, 0.40, (cabFront + cabBack) * 0.5, 0.12, 0.05, 0.68, colChrome, { groundY: 0.3 });
      // Cargo bed deck
      const bedFront = cabBack - 0.12;
      const bedBack = -halfZ + 0.06;
      const bedLen = bedFront - bedBack;
      const bedCZ = (bedFront + bedBack) * 0.5;
      mbT.addBox(0, 0.76, bedCZ, W * 0.98, 0.14, bedLen, colDark, { groundY: 0.5 });
      mbT.addBox(0, 0.44, bedBack - 0.02, W * 0.96, 0.20, 0.12, colDark, { groundY: 0.3 });
      if (isRedilas) {
        // Tall wooden slat Redilas stake bed + produce crates + overhead tarp bows!
        const slatH = H - 0.88;
        for (const sx of [-1, 1]) {
          for (let st = 0; st <= 4; st++) {
            const sz = bedBack + 0.08 + (st / 4) * (bedLen - 0.16);
            mbT.addBox(sx * W * 0.46, 0.82 + slatH * 0.48, sz, 0.07, slatH * 0.96, 0.07, colDark, { groundY: 0.7 });
          }
          for (let pl = 0; pl < 6; pl++) {
            const py = 0.96 + pl * (slatH * 0.145);
            mbP.addBox(sx * W * 0.48, py, bedCZ, 0.045, 0.135, bedLen - 0.06, pl % 2 === 0 ? colWood : colMain, { groundY: 0.8 });
          }
        }
        for (let pl = 0; pl < 5; pl++) {
          mbP.addBox(0, 0.96 + pl * 0.24, bedFront - 0.04, W * 0.92, 0.14, 0.05, colWood, { groundY: 0.8 });
          mbP.addBox(0, 0.96 + pl * 0.24, bedBack + 0.04, W * 0.92, 0.14, 0.05, colWood, { groundY: 0.8 });
        }
        // Overhead tarp canopy bows reaching H!
        for (let b = 0; b < 4; b++) {
          const bz = bedBack + 0.2 + (b / 3) * (bedLen - 0.4);
          mbM.addTube([[-W * 0.46, 0.82 + slatH * 0.85, bz], [-W * 0.30, H - 0.03, bz], [W * 0.30, H - 0.03, bz], [W * 0.46, 0.82 + slatH * 0.85, bz]], 0.022, 8, colAlt, { groundY: 1.5 });
        }
        // Stacked wooden Mercado de Abastos produce crates inside bed!
        for (let cx = -1; cx <= 1; cx += 2) {
          for (let czI = 0; czI < 3; czI++) {
            const crateZ = bedBack + 0.62 + czI * 0.98;
            mbP.addBox(cx * 0.44, 1.06, crateZ, 0.68, 0.46, 0.72, czI % 2 === 0 ? colWood : colAccent, { groundY: 0.8 });
            if (rng() > 0.3) mbP.addBox(cx * 0.42, 1.50, crateZ + 0.05, 0.62, 0.40, 0.64, colGreen, { groundY: 1.1 });
          }
        }
      } else {
        // Water-jug (garrafones) multi-tier open side-loading rack! STRICTLY ZERO-BLUE jugs!
        const jugCols = [colAmber, colGreen, hexToLinear("#EAE2D3")];
        const rackH = H - 0.88;
        mbP.addBox(0, 0.84 + rackH * 0.5, bedFront - 0.06, W * 0.94, rackH, 0.09, colAlt, { groundY: 0.8 });
        mbP.addBox(0, 0.84 + rackH * 0.5, bedBack + 0.06, W * 0.94, rackH, 0.09, colAlt, { groundY: 0.8 });
        mbP.addBox(0, H - 0.05, bedCZ, W * 0.98, 0.08, bedLen, colMain, { groundY: 1.8 });
        for (let tier = 0; tier < 3; tier++) {
          const ty = 0.86 + tier * 0.44;
          mbM.addBox(0, ty, bedCZ, W * 0.92, 0.035, bedLen - 0.14, colDark, { groundY: 0.8 });
          for (const sx of [-1, 1]) {
            mbM.addTube([[sx * W * 0.47, ty + 0.16, bedBack + 0.08], [sx * W * 0.47, ty + 0.16, bedFront - 0.08]], 0.015, 6, colChrome, { groundY: 0.9 });
            for (let j = 0; j < 5; j++) {
              const jz = bedBack + 0.38 + (j / 4) * (bedLen - 0.76);
              const jc = jugCols[(j + tier) % 3];
              mbP.addCylinder(sx * W * 0.34, ty + 0.02, jz, 0.12, 0.12, 0.28, 12, jc, { groundY: 0.8 });
              mbP.addCylinder(sx * W * 0.34, ty + 0.30, jz, 0.06, 0.04, 0.08, 10, jc, { groundY: 1.0 });
            }
          }
        }
      }
    } else if (isVan) {
      // High-roof Luthier Guitar Workshop Cargo Van + ladder + awning tube!
      const hoodZ = halfZ - 0.92;
      const bodyK = [
        [-halfZ, 0.34], [-halfZ + 0.06, cabTopY], [hoodZ - 0.56, cabTopY],
        [hoodZ, 1.18], [halfZ - 0.08, 0.96], [halfZ, 0.34],
      ];
      addParametricPatch(poolP, 48, 28, (u, v) => {
        const z = -halfZ + u * halfZ * 2;
        const s = Math.abs(v * 2 - 1);
        const sg = v * 2 - 1 >= 0 ? 1 : -1;
        const yT = evalSpline1D(bodyK, z);
        let xA = 0, y = yT;
        if (s <= 0.34) { xA = bodyHW * 0.90 * (s / 0.34); y = yT + 0.03 * (1 - Math.pow(s / 0.34, 2)); }
        else { const t = (s - 0.34) / 0.66; xA = bodyHW * (1 - 0.05 * t * t); y = lerp(yT, 0.26, t); }
        return [sg * xA, y, z];
      }, (_u, v, pt) => (pt[1] > 0.78 && pt[1] < 0.96 && Math.abs(v * 2 - 1) > 0.45 ? colAccent : pt[1] > 0.68 && pt[1] < 0.78 && Math.abs(v * 2 - 1) > 0.45 ? colOrange : colMain), {
        groundY: 0.2, flip: true,
        skipCell: (u, v) => {
          const z = -halfZ + u * halfZ * 2;
          const s = Math.abs(v * 2 - 1);
          if (z > hoodZ - 0.52 && z < hoodZ - 0.02 && s < 0.30) return true;
          if (z > hoodZ - 0.90 && z < hoodZ - 0.14 && s > 0.38 && s < 0.54) return true;
          return false;
        },
      });
      // Rear double-door seam + hinges + sliding door rail
      mbM.addBox(0, cabTopY * 0.54, -halfZ - 0.015, 0.03, cabTopY * 0.72, 0.025, colAlt, { groundY: 0.5 });
      mbM.addBox(-bodyHW - 0.01, 1.05, -0.35, 0.025, 0.035, 1.65, colAlt, { groundY: 0.8 });
      // Roof rack + ladder + rolled awning tube
      const rkY = cabTopY + 0.06;
      for (const sx of [-1, 1]) mbM.addTube([[sx * 0.72, rkY, -halfZ + 0.35], [sx * 0.72, rkY, hoodZ - 0.65]], 0.022, 8, colAlt, { groundY: 1.8 });
      for (let r = 0; r < 4; r++) {
        const rz = -halfZ + 0.55 + r * 0.98;
        mbM.addTube([[-0.72, rkY, rz], [0.72, rkY, rz]], 0.018, 6, colAlt, { groundY: 1.8 });
      }
      mbM.addTube([[-0.90, rkY + 0.03, -halfZ + 0.45], [-0.90, rkY + 0.03, 0.95]], 0.055, 12, colOrange, { groundY: 1.8 });
      mbT.addBox(0, 0.38, halfZ + 0.03, W * 0.94, 0.24, 0.12, colDark, { groundY: 0.2 });
      mbT.addBox(0, 0.38, -halfZ - 0.03, W * 0.96, 0.20, 0.14, colDark, { groundY: 0.2 });
    } else {
      // SUV / Crossover / Zapopan Patrol SUV
      const zR0 = -halfZ * 0.78;
      const zR1 = halfZ * 0.16;
      const zH0 = halfZ * 0.48;
      const beltY = cabTopY * 0.59;
      const suvK = [
        [-halfZ, 0.36], [-halfZ + 0.10, beltY + 0.04], [zR0, cabTopY],
        [zR1, cabTopY * 0.98], [zH0, beltY + 0.04], [halfZ - 0.14, beltY - 0.10], [halfZ, 0.34],
      ];
      addParametricPatch(poolP, 54, 32, (u, v) => {
        const z = -halfZ + u * halfZ * 2;
        const s = Math.abs(v * 2 - 1);
        const sg = v * 2 - 1 >= 0 ? 1 : -1;
        const yT = evalSpline1D(suvK, z);
        const w = bodyHW * (0.94 + 0.06 * Math.sin(u * Math.PI));
        let xA = 0, y = yT;
        if (s <= 0.34) { xA = w * 0.86 * (s / 0.34); y = yT + 0.025 * (1 - Math.pow(s / 0.34, 2)); }
        else if (s <= 0.60) { const t = (s - 0.34) / 0.26; xA = lerp(w * 0.86, w, t); y = lerp(yT, beltY, t); }
        else { const t = (s - 0.60) / 0.40; xA = w * (1 - 0.05 * t); y = lerp(beltY, 0.28, t); }
        return [sg * xA, y, z];
      }, (_u, v, pt) => {
        const s = Math.abs(v * 2 - 1);
        if (s > 0.86) return colDark;
        if (isPatrol && s > 0.66 && s < 0.78 && Math.abs(pt[2]) < halfZ * 0.72) return colDark;
        if (isPatrol && s > 0.78 && s < 0.83 && Math.abs(pt[2]) < halfZ * 0.72) return colOrange;
        if (vf.patria && Math.abs(pt[0]) < 0.15 && pt[2] > zH0) return colGreen;
        return colMain;
      }, {
        groundY: 0.2, flip: true,
        skipCell: (u, v) => {
          const z = -halfZ + u * halfZ * 2;
          const s = Math.abs(v * 2 - 1);
          if (z > zR1 + 0.03 && z < zH0 - 0.03 && s < 0.30) return true;
          if (z > -halfZ + 0.08 && z < zR0 - 0.04 && s < 0.29) return true;
          if (z > zR0 + 0.06 && z < zR1 + 0.22 && s > 0.38 && s < 0.58) return true;
          return false;
        },
      });
      // Roof rails & crossbars
      for (const sx of [-1, 1]) {
        mbM.addTube([[sx * bodyHW * 0.66, cabTopY + 0.035, zR0 + 0.10], [sx * bodyHW * 0.66, cabTopY + 0.035, zR1 - 0.05]], 0.022, 8, isPatrol ? colDark : colChrome, { groundY: 1.4 });
      }
      mbM.addBox(0, cabTopY + 0.03, zR0 - 0.05, W * 0.66, 0.045, 0.18, colMain, { groundY: 1.3 });
      // Bumpers & grille & skid plates
      mbT.addBox(0, 0.38, halfZ + 0.04, W * 0.90, 0.26, 0.12, colDark, { groundY: 0.2 });
      mbT.addBox(0, 0.40, -halfZ - 0.04, W * 0.90, 0.24, 0.12, colDark, { groundY: 0.2 });
      mbM.addBox(0, beltY - 0.24, halfZ + 0.03, W * 0.52, 0.24, 0.06, colDark, { groundY: 0.5 });
      for (let g = -1; g <= 1; g++) mbM.addBox(0, beltY - 0.24 + g * 0.065, halfZ + 0.062, W * 0.46, 0.024, 0.02, colChrome, { groundY: 0.5 });
      // Interior seats & dash
      mbT.addBox(0, 0.66, 0.22, W * 0.72, 0.40, 0.42, colDark, { groundY: 0.4 });
      mbT.addBox(0, 0.66, -0.78, W * 0.72, 0.40, 0.40, colDark, { groundY: 0.4 });
      mbT.addBox(0, beltY - 0.06, zH0 - 0.18, W * 0.74, 0.22, 0.30, colDark, { groundY: 0.6 });
      if (isPatrol) {
        // Heavy front tactical push-bar (tumbaburros!) + twin whip antennas
        for (const sx of [-1, 1]) {
          mbM.addTube([[sx * 0.42, 0.32, halfZ + 0.14], [sx * 0.42, 0.94, halfZ + 0.18]], 0.030, 10, colDark, { groundY: 0.3 });
          mbM.addTube([[sx * 0.70, cabTopY, zR0 + 0.2], [sx * 0.70, H + 0.12, zR0 - 0.05]], 0.008, 6, colDark, { groundY: 1.4 });
        }
        for (const py of [0.56, 0.88]) mbM.addTube([[-0.44, py, halfZ + 0.18], [0.44, py, halfZ + 0.18]], 0.026, 8, colDark, { groundY: 0.4 });
      }
    }
    nodeMap.set("vehicle_chassis", scene.addNode({ name: "vehicle_chassis", mesh: grp.index }));
  }

  // 2..5. Wheels
  const wCols = { tire: colTire, rim: vf.nocturna || isPatrol ? colDark : colChrome, accent: colAccent, rotor: colRotor, caliper: colDark };
  for (const [nm, wx, wz, left] of [["wheel_fl", xTrack, zFront, true], ["wheel_fr", -xTrack, zFront, false], ["wheel_rl", xTrack, zRear, true], ["wheel_rr", -xTrack, zRear, false]]) {
    const grp = scene.createMeshGroup(nm);
    addWheelAssembly(
      createPrimPool(grp, matTrim, nm + "_t"),
      createPrimPool(grp, matMetal, nm + "_m"),
      createPrimPool(grp, matTrim, nm + "_b"),
      wx, rTire, wz, wHalf, left ? 1 : -1, wCols,
      { tireSegs: isSuv || isCombi ? 28 : 36, rRim, spokes: isPickup || isRedilas ? 6 : 10, hubcap: isCombi, knobby: isPickup || isPatrol, dual: isRedilas && wz < 0 }
    );
    nodeMap.set(nm, scene.addNode({ name: nm, mesh: grp.index }));
  }

  // 6. cabin_glass
  {
    const grp = scene.createMeshGroup("cabin_glass");
    const poolG = createPrimPool(grp, matGlass, "u_glass");
    if (isCombi) {
      addParametricPatch(poolG, 18, 10, (u, v) => [(u - 0.5) * W * 0.86, 1.12 + v * (cabTopY - 1.24), halfZ - 0.04 - v * 0.16], colWarmLamp, { groundY: 1.0 });
      for (const sx of [-1, 1]) {
        addParametricPatch(poolG, 24, 8, (u, v) => [sx * (bodyHW - 0.01), 1.12 + v * (cabTopY - 1.28), -halfZ + 0.30 + u * (D - 0.64)], colWarmLamp, { groundY: 1.0, flip: sx < 0 });
      }
    } else if (isRedilas || isGarraf) {
      const cf = halfZ;
      addParametricPatch(poolG, 16, 10, (u, v) => [(u - 0.5) * W * 0.78, 1.18 + v * 0.64, cf - 0.05 - v * 0.06], colWarmLamp, { groundY: 1.1 });
      for (const sx of [-1, 1]) {
        addParametricPatch(poolG, 12, 8, (u, v) => [sx * W * 0.435, 1.18 + v * 0.58, cf - 1.50 + u * 1.22], colWarmLamp, { groundY: 1.1, flip: sx < 0 });
      }
    } else if (isVan) {
      const hz = halfZ - 0.92;
      addParametricPatch(poolG, 16, 10, (u, v) => [(u - 0.5) * W * 0.78, 1.16 + v * 0.72, hz - 0.02 - v * 0.48], colWarmLamp, { groundY: 1.1 });
      for (const sx of [-1, 1]) {
        addParametricPatch(poolG, 12, 8, (u, v) => [sx * bodyHW, 1.16 + v * 0.56, hz - 0.90 + u * 0.76], colWarmLamp, { groundY: 1.1, flip: sx < 0 });
      }
    } else if (isPickup) {
      addParametricPatch(poolG, 18, 10, (u, v) => [(u - 0.5) * W * 0.78, 1.12 + v * (cabTopY - 1.20), halfZ * 0.54 - v * (halfZ * 0.28)], colWarmLamp, { groundY: 1.0 });
      for (const sx of [-1, 1]) {
        addParametricPatch(poolG, 18, 8, (u, v) => [sx * bodyHW * 0.94, 1.12 + v * (cabTopY - 1.24), -0.06 + u * (halfZ * 0.40)], colWarmLamp, { groundY: 1.0, flip: sx < 0 });
      }
    } else {
      const zR0 = -halfZ * 0.78;
      const zR1 = halfZ * 0.16;
      const zH0 = halfZ * 0.48;
      const bY = cabTopY * 0.59;
      addParametricPatch(poolG, 18, 10, (u, v) => [(u - 0.5) * W * 0.76, bY + 0.04 + v * (cabTopY - bY - 0.12), zH0 - v * (zH0 - zR1)], colWarmLamp, { groundY: 1.0 });
      addParametricPatch(poolG, 16, 10, (u, v) => [(u - 0.5) * W * 0.74, bY + 0.08 + v * (cabTopY - bY - 0.14), -halfZ + 0.08 + v * (zR0 + halfZ - 0.10)], colWarmLamp, { groundY: 1.0, flip: true });
      for (const sx of [-1, 1]) {
        addParametricPatch(poolG, 22, 8, (u, v) => [sx * bodyHW * 0.94, bY + 0.04 + v * (cabTopY - bY - 0.12), zR0 + 0.06 + u * (zR1 - zR0 + 0.24)], colWarmLamp, { groundY: 1.0, flip: sx < 0 });
      }
    }
    nodeMap.set("cabin_glass", scene.addNode({ name: "cabin_glass", mesh: grp.index }));
  }

  // 7. lights_and_trim (Zero-Blue patrol lightbar / beacons / headlamps / taillights!)
  {
    const grp = scene.createMeshGroup("lights_and_trim");
    const poolM = createPrimPool(grp, matMetal, "u_trim_m");
    const poolL = createPrimPool(grp, matLight, "u_lights");
    const mbM = poolM.get(3000);
    const mbL = poolL.get(3000);

    for (const sx of [-1, 1]) {
      const hlY = isCombi ? 0.72 : isRedilas || isGarraf ? 0.76 : isVan ? 0.90 : 0.84;
      if (isCombi) {
        mbL.addSphere(sx * W * 0.34, hlY, halfZ + 0.01, 0.11, 0.11, 0.04, 10, 14, colWarmLamp, { aoStrength: 0.01 });
        mbM.addTube(Array.from({ length: 17 }, (_, k) => {
          const a = (TAU * k) / 16;
          return [sx * W * 0.34 + 0.12 * Math.cos(a), hlY + 0.12 * Math.sin(a), halfZ + 0.01];
        }), 0.014, 6, colChrome, { groundY: 0.5 });
      } else {
        mbL.addBox(sx * W * 0.35, hlY, halfZ + 0.02, 0.30, 0.14, 0.06, colWarmLamp, { aoStrength: 0.01 });
      }
      mbL.addBox(sx * W * 0.36, 0.44, halfZ + 0.06, 0.16, 0.07, 0.03, colAmber, { aoStrength: 0.01 });
      mbL.addBox(sx * W * 0.38, isRedilas || isGarraf ? 0.68 : 0.88, -halfZ - 0.02, 0.24, 0.18, 0.05, colRuby, { aoStrength: 0.01 });
      mbL.addBox(sx * W * 0.38, isRedilas || isGarraf ? 0.56 : 0.74, -halfZ - 0.03, 0.16, 0.06, 0.03, colAmber, { aoStrength: 0.01 });
    }
    if (isCombi) {
      // Classic oversized VW front center medallion
      mbM.addCylinder(0, 0.78, halfZ + 0.01, 0.14, 0.14, 0.025, 20, colChrome, { groundY: 0.6 });
    }
    if (isPatrol) {
      // STRICTLY ZERO-BLUE tactical roof lightbar (Warm Amber / Orange / Ivory / Ruby!)
      const lbY = cabTopY + 0.075;
      mbM.addBox(0, lbY - 0.03, 0.08, W * 0.68, 0.04, 0.24, colDark, { groundY: 1.5 });
      mbL.addBox(-0.44, lbY + 0.025, 0.08, 0.34, 0.085, 0.20, colRuby, { aoStrength: 0.01 });
      mbL.addBox(-0.14, lbY + 0.025, 0.08, 0.22, 0.085, 0.20, colAmber, { aoStrength: 0.01 });
      mbL.addBox(0.14, lbY + 0.025, 0.08, 0.22, 0.085, 0.20, colWarmLamp, { aoStrength: 0.01 });
      mbL.addBox(0.44, lbY + 0.025, 0.08, 0.34, 0.085, 0.20, colOrange, { aoStrength: 0.01 });
    }
    if (isVan || isRedilas || isGarraf) {
      // Roof amber clearance marker lamps
      for (let m = -2; m <= 2; m++) {
        mbL.addBox(m * W * 0.18, isVan ? cabTopY - 0.02 : 1.98, isVan ? halfZ - 0.90 : halfZ - 0.12, 0.08, 0.045, 0.04, colAmber, { aoStrength: 0.01 });
      }
      if (isVan || vf.taller) {
        mbL.addCylinder(0, isVan ? cabTopY + 0.06 : 2.02, isVan ? 0.55 : halfZ - 0.85, 0.07, 0.06, 0.11, 14, colAmber, { aoStrength: 0.01 });
      }
    }
    // Wipers & license plates
    mbM.addBox(0, 0.42, halfZ + 0.095, 0.30, 0.14, 0.02, colChrome, { groundY: 0.3 });
    mbM.addBox(0, 0.42, -halfZ - 0.095, 0.30, 0.14, 0.02, colChrome, { groundY: 0.3 });
    mbM.addTube([[-0.38, 1.15, halfZ - 0.18], [0.02, 1.24, halfZ - 0.24]], 0.010, 6, colDark, { groundY: 1.0 });
    mbM.addTube([[0.05, 1.15, halfZ - 0.18], [0.46, 1.24, halfZ - 0.24]], 0.010, 6, colDark, { groundY: 1.0 });
    nodeMap.set("lights_and_trim", scene.addNode({ name: "lights_and_trim", mesh: grp.index }));
  }

  finishScene(scene, entry, nodeMap, outGlb, outManifest);
}
buildShard();
