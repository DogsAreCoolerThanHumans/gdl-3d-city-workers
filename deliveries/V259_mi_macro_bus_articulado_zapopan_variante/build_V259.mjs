#!/usr/bin/env node
/**
 * Wave-11 Guadalajara Vehicle Shard Builder: V259
 * Mi Macro Bus Articulado Zapopan — Variante Avenida Vallarta
 * Archetype: bus/articulated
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
const SHARD_ID = "V259";
const BUILDER_NAME = "build_V259.mjs";
const ARCH_SUB = "articulated";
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
  const scene = new GltfSceneBuilder(entry.id + "_Bus");
  const rng = makeRng(hashSeed(entry.id));

  const W = entry.dimensionsM.widthX;
  const H = entry.dimensionsM.heightY;
  const D = entry.dimensionsM.depthZ;
  const halfZ = D * 0.495;
  const isArtic = ARCH_SUB === "articulated";
  const p = entry.paletteHexes ?? ["#2D6A4F", "#F2ECE1", "#FF6B00", "#2A2826"];
  const tint = 0.96 + rng() * 0.08;

  const colMain = shadeColor(hexToLinear(safeHex(p[0], "#2D6A4F")), tint);
  const colLight = hexToLinear(safeHex(p[1], "#F2ECE1"));
  const colAccent = hexToLinear(safeHex(p[2], "#FF6B00"));
  const colDark = hexToLinear(safeHex(p[3], "#262422"));
  const colChrome = hexToLinear("#EAE3D7");
  const colTire = hexToLinear("#191716");
  const colRotor = hexToLinear("#8F877E");
  const colWarmLamp = hexToLinear("#FFF0C8");
  const colAmber = hexToLinear("#FFB74D");
  const colRuby = hexToLinear("#D8241C");

  const matBody = scene.addMaterial("Carroceria_Bus", { baseColorFactor: [1,1,1,1], metallicFactor: 0.34, roughnessFactor: 0.32, doubleSided: true });
  const matTrim = scene.addMaterial("Hule_Fuelle_Llantas", { baseColorFactor: [1,1,1,1], metallicFactor: 0.06, roughnessFactor: 0.80, doubleSided: true });
  const matMetal = scene.addMaterial("Acero_Pasamanos", { baseColorFactor: [1,1,1,1], metallicFactor: 0.86, roughnessFactor: 0.22, doubleSided: true });
  const matGlass = scene.addMaterial("Ventanal_Bus", { baseColorFactor: [0.22, 0.20, 0.16, 0.56], metallicFactor: 0.18, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matLight = scene.addMaterial("LED_Ambar_Ruta", { baseColorFactor: [1, 0.88, 0.60, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.60, 0.14], doubleSided: true });

  const rTire = 0.51;
  const wHalf = 0.18;
  const rRim = rTire * 0.56;
  const zFront = isArtic ? halfZ - 3.05 : halfZ - 2.20;
  const zRear = isArtic ? -halfZ + 2.85 : -halfZ + 2.75;
  const zMid = isArtic ? -0.35 : null;
  const xTrack = W * 0.5 - wHalf - 0.06;
  const bodyH = H - 0.28; // leave top room for AC pods
  const bodyHW = W * 0.49;
  const nodeMap = new Map();

  // 1. vehicle_chassis
  {
    const grp = scene.createMeshGroup("vehicle_chassis");
    const poolB = createPrimPool(grp, matBody, "b_body");
    const poolT = createPrimPool(grp, matTrim, "b_trim");
    const poolM = createPrimPool(grp, matMetal, "b_metal");
    const mbB = poolB.get(12000);
    const mbT = poolT.get(12000);
    const mbM = poolM.get(6000);

    const sections = isArtic ? [[-1.55, halfZ], [-halfZ, -2.95]] : [[-halfZ, halfZ]];
    for (const [z0, z1] of sections) {
      const len = z1 - z0;
      const cz = (z0 + z1) * 0.5;
      // Lower skirt + upper roof band + livery stripe
      mbB.addBox(0, 0.72, cz, W * 0.96, 0.86, len, colMain, { groundY: 0.25 });
      mbB.addBox(0, 1.04, cz, W * 0.98, 0.24, len - 0.06, colAccent, { groundY: 0.6 });
      mbB.addBox(0, 1.24, cz, W * 0.97, 0.16, len - 0.04, colLight, { groundY: 0.8 });
      // Interior floor & seat rows silhouette visible through panoramic windows
      mbT.addBox(0, 0.54, cz, W * 0.88, 0.12, len - 0.2, colDark, { groundY: 0.4 });
      const nSeats = Math.max(4, Math.floor(len / 1.05));
      for (let s = 0; s < nSeats; s++) {
        const sz = z0 + 0.65 + (s / Math.max(1, nSeats - 1)) * (len - 1.3);
        for (const sx of [-1, 1]) {
          mbT.addBox(sx * W * 0.30, 0.98, sz, 0.52, 0.62, 0.42, colDark, { groundY: 0.6 });
        }
      }
      // Roof cap & vertical structural mullions between windows
      mbB.addBox(0, bodyH - 0.22, cz, W * 0.96, 0.44, len - 0.08, colLight, { groundY: 2.0 });
      mbB.addBox(0, bodyH, cz, W * 0.90, 0.10, len - 0.30, colMain, { groundY: 2.2 });
      const nP = Math.max(4, Math.round(len / 1.65));
      for (let k = 0; k <= nP; k++) {
        const pz = z0 + 0.18 + (k / nP) * (len - 0.36);
        for (const sx of [-1, 1]) {
          mbT.addBox(sx * W * 0.475, 1.98, pz, 0.08, 1.32, k === 0 || k === nP ? 0.34 : 0.12, colDark, { groundY: 1.3 });
        }
      }
      // Recessed folding passenger doors (-X curb side, plus +X BRT doors on Mi Macro)
      const doorZList = isArtic ? (z1 > 0 ? [halfZ - 1.8, 2.2] : [-5.4]) : [halfZ - 1.65, -0.6];
      for (const dz of doorZList) {
        mbT.addBox(-W * 0.485, 1.36, dz, 0.06, 2.08, 1.24, colDark, { groundY: 0.4 });
        mbM.addBox(-W * 0.495, 1.36, dz, 0.025, 2.00, 0.04, colChrome, { groundY: 0.5 });
        if (isArtic) {
          mbT.addBox(W * 0.485, 1.36, dz, 0.06, 2.08, 1.24, colDark, { groundY: 0.4 });
        }
      }
    }

    // Articulated pleated rubber accordion bellows joint!
    if (isArtic) {
      for (let pIdx = 0; pIdx < 10; pIdx++) {
        const bz = -2.90 + pIdx * 0.145;
        const bulge = pIdx % 2 === 0 ? 0.0 : -0.07;
        mbT.addBox(0, bodyH * 0.52, bz, W * 0.90 + bulge, bodyH * 0.86 + bulge, 0.085, pIdx % 2 === 0 ? colDark : colAccent, { groundY: 0.4 });
      }
      // Mid-axle dual wheels grounded cleanly at Y = 0.0000 inside vehicle_chassis!
      const wColsMid = { tire: colTire, rim: colChrome, accent: colAccent, rotor: colRotor, caliper: colDark };
      addWheelAssembly(poolT, poolM, poolT, xTrack, rTire, zMid, wHalf, 1, wColsMid, { tireSegs: 16, rRim, spokes: 6, dual: true });
      addWheelAssembly(poolT, poolM, poolT, -xTrack, rTire, zMid, wHalf, -1, wColsMid, { tireSegs: 16, rRim, spokes: 6, dual: true });
      mbT.addCylinder(0, rTire, zMid, 0.16, 0.16, 0.2, 12, colDark, { groundY: 0.3 });
    }

    // Aerodynamic front cap + destination sign box + rear louver panel + bumpers
    mbB.addBox(0, 0.54, halfZ + 0.04, W * 0.96, 0.48, 0.16, colDark, { groundY: 0.25 });
    mbB.addBox(0, bodyH - 0.16, halfZ + 0.02, W * 0.94, 0.44, 0.18, colMain, { groundY: 2.0 });
    mbT.addBox(0, bodyH - 0.26, halfZ + 0.09, W * 0.68, 0.26, 0.08, colDark, { groundY: 2.0 });
    // Rear engine louvers & exhaust pipe
    mbB.addBox(0, 1.38, -halfZ - 0.02, W * 0.96, 2.15, 0.12, colMain, { groundY: 0.3 });
    for (let l = 0; l < 6; l++) mbT.addBox(0, 0.66 + l * 0.11, -halfZ - 0.09, W * 0.68, 0.045, 0.03, colDark, { groundY: 0.5 });
    mbM.addTube([[W * 0.34, 0.45, -halfZ - 0.06], [W * 0.34, bodyH - 0.1, -halfZ - 0.08]], 0.048, 10, colChrome, { groundY: 0.4 });

    // Rooftop AC condenser pods (2 standard, 3 articulated!) with circular fan shrouds
    const acZList = isArtic ? [halfZ - 4.2, 0.8, -halfZ + 2.8] : [2.1, -2.1];
    for (const az of acZList) {
      mbB.addBox(0, bodyH + 0.14, az, W * 0.62, 0.26, 1.85, colLight, { groundY: 2.5 });
      mbT.addBox(0, bodyH + 0.28, az, W * 0.48, 0.04, 1.35, colDark, { groundY: 2.5 });
      for (const fz of [-0.42, 0.42]) {
        mbM.addCylinder(0, bodyH + 0.29, az + fz, 0.26, 0.26, 0.025, 16, colDark, { groundY: 2.6 });
        mbM.addRing(0, bodyH + 0.29, az + fz, 0.23, 0.28, 0.032, 16, colChrome, { groundY: 2.6 });
      }
    }
    // Interior vertical & horizontal yellow/amber passenger grab poles visible through windows
    for (const [z0, z1] of sections) {
      const len = z1 - z0;
      const nPoles = isArtic ? 4 : 6;
      for (const sx of [-1, 1]) {
        mbM.addTube([[sx * W * 0.18, 2.38, z0 + 0.8], [sx * W * 0.18, 2.38, z1 - 0.8]], 0.020, 8, colAmber, { groundY: 1.8 });
        for (let k = 0; k < nPoles; k++) {
          const pz = z0 + 1.0 + (k / Math.max(1, nPoles - 1)) * (len - 2.0);
          mbM.addTube([[sx * W * 0.18, 0.60, pz], [sx * W * 0.18, 2.40, pz]], 0.018, 8, colAmber, { groundY: 0.6 });
        }
      }
    }
    // Deep wheel arch flares
    const archAxles = isArtic ? [zFront, zMid, zRear] : [zFront, zRear];
    for (const sx of [-1, 1]) {
      for (const az of archAxles) {
        addParametricPatch(poolT, isArtic ? 12 : 16, 4, (u, v) => {
          const a = Math.PI * u;
          return [sx * (W * 0.32 + v * W * 0.17), rTire + Math.sin(a) * (rTire + 0.09), az + Math.cos(a) * (rTire + 0.11)];
        }, colDark, { groundY: 0.2, flip: sx < 0 });
      }
      // Tall commercial bus arm mirrors
      mbM.addTube([[sx * W * 0.46, 2.02, halfZ - 0.12], [sx * (W * 0.50 + 0.02), 2.02, halfZ + 0.12], [sx * (W * 0.50 + 0.02), 1.62, halfZ + 0.12]], 0.018, 8, colDark, { groundY: 1.5 });
      mbT.addBox(sx * (W * 0.50 + 0.02), 1.82, halfZ + 0.12, 0.08, 0.36, 0.14, colDark, { groundY: 1.5 });
    }
    nodeMap.set("vehicle_chassis", scene.addNode({ name: "vehicle_chassis", mesh: grp.index }));
  }

  // 2..5. Wheels (heavy rear dual-look bus tires)
  const wCols = { tire: colTire, rim: colChrome, accent: colAccent, rotor: colRotor, caliper: colDark };
  for (const [nm, wx, wz, left, isDual] of [
    ["wheel_fl", xTrack, zFront, true, false],
    ["wheel_fr", -xTrack, zFront, false, false],
    ["wheel_rl", xTrack, zRear, true, true],
    ["wheel_rr", -xTrack, zRear, false, true],
  ]) {
    const grp = scene.createMeshGroup(nm);
    addWheelAssembly(
      createPrimPool(grp, matTrim, nm + "_t"),
      createPrimPool(grp, matMetal, nm + "_m"),
      createPrimPool(grp, matTrim, nm + "_b"),
      wx, rTire, wz, wHalf, left ? 1 : -1, wCols,
      { tireSegs: isArtic ? 16 : 36, rRim, spokes: isArtic ? 6 : 8, dual: isDual, lugs: isArtic ? 6 : 8 }
    );
    nodeMap.set(nm, scene.addNode({ name: nm, mesh: grp.index }));
  }

  // 6. cabin_glass (panoramic windshield + long tinted window ribbon!)
  {
    const grp = scene.createMeshGroup("cabin_glass");
    const poolG = createPrimPool(grp, matGlass, "b_glass");
    addParametricPatch(poolG, 20, 12, (u, v) => [(u - 0.5) * W * 0.90, 1.02 + v * (bodyH - 1.46), halfZ + 0.06], colWarmLamp, { groundY: 1.0 });
    const sections = isArtic ? [[-1.55, halfZ - 0.12], [-halfZ + 0.12, -2.95]] : [[-halfZ + 0.12, halfZ - 0.12]];
    for (const [z0, z1] of sections) {
      for (const sx of [-1, 1]) {
        addParametricPatch(poolG, 24, 8, (u, v) => [sx * W * 0.482, 1.34 + v * 1.24, z0 + u * (z1 - z0)], colWarmLamp, { groundY: 1.2, flip: sx < 0 });
      }
    }
    nodeMap.set("cabin_glass", scene.addNode({ name: "cabin_glass", mesh: grp.index }));
  }

  // 7. lights_and_trim (WARM AMBER LED destination sign, clearance lamps, headlamps, tail bars)
  {
    const grp = scene.createMeshGroup("lights_and_trim");
    const poolM = createPrimPool(grp, matMetal, "b_trim_m");
    const poolL = createPrimPool(grp, matLight, "b_lights");
    const mbM = poolM.get(3000);
    const mbL = poolL.get(4000);

    // Warm Amber Dot-Matrix LED Destination Sign Blocks
    const nDots = 9;
    for (let d = 0; d < nDots; d++) {
      const dx = -W * 0.28 + (d / (nDots - 1)) * W * 0.56;
      mbL.addBox(dx, bodyH - 0.26, halfZ + 0.135, 0.11, 0.12 + ((d % 2) * 0.03), 0.025, colAmber, { aoStrength: 0.01 });
    }
    // Front headlamps & rear vertical ruby/amber tail light bars
    for (const sx of [-1, 1]) {
      mbL.addBox(sx * W * 0.36, 0.58, halfZ + 0.125, 0.32, 0.14, 0.04, colWarmLamp, { aoStrength: 0.01 });
      mbL.addBox(sx * W * 0.42, 0.44, halfZ + 0.125, 0.14, 0.08, 0.03, colAmber, { aoStrength: 0.01 });
      mbL.addBox(sx * W * 0.42, 1.05, -halfZ - 0.09, 0.14, 0.56, 0.04, colRuby, { aoStrength: 0.01 });
      mbL.addBox(sx * W * 0.42, 0.66, -halfZ - 0.09, 0.14, 0.16, 0.04, colAmber, { aoStrength: 0.01 });
    }
    // Roof amber clearance markers front & rear
    for (let m = -2; m <= 2; m++) {
      mbL.addBox(m * W * 0.19, bodyH + 0.02, halfZ + 0.08, 0.09, 0.045, 0.04, colAmber, { aoStrength: 0.01 });
      mbL.addBox(m * W * 0.19, bodyH + 0.02, -halfZ - 0.04, 0.09, 0.045, 0.04, colRuby, { aoStrength: 0.01 });
    }
    // Side amber marker reflectors along skirt
    const nSide = isArtic ? 7 : 4;
    for (let i = 0; i < nSide; i++) {
      const sz = -halfZ + 1.0 + (i / (nSide - 1)) * (D - 2.0);
      for (const sx of [-1, 1]) mbL.addBox(sx * W * 0.49, 0.56, sz, 0.02, 0.05, 0.18, colAmber, { aoStrength: 0.01 });
    }
    // Twin tall bus wipers & license plates
    mbM.addTube([[-0.56, 0.96, halfZ + 0.09], [-0.22, 1.56, halfZ + 0.09]], 0.014, 6, colDark, { groundY: 0.8 });
    mbM.addTube([[0.12, 0.96, halfZ + 0.09], [0.48, 1.56, halfZ + 0.09]], 0.014, 6, colDark, { groundY: 0.8 });
    mbM.addBox(0, 0.48, halfZ + 0.13, 0.34, 0.16, 0.02, colLight, { groundY: 0.3 });
    mbM.addBox(0, 0.48, -halfZ - 0.09, 0.34, 0.16, 0.02, colLight, { groundY: 0.3 });
    nodeMap.set("lights_and_trim", scene.addNode({ name: "lights_and_trim", mesh: grp.index }));
  }

  finishScene(scene, entry, nodeMap, outGlb, outManifest);
}
buildShard();
