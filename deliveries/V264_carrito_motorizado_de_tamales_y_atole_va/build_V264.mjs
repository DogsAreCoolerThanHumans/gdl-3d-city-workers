#!/usr/bin/env node
/**
 * Wave-11 Guadalajara Vehicle Shard Builder: V264
 * Carrito Motorizado de Tamales y Atole — Variante Avenida Vallarta
 * Archetype: trike_cart/tamale_cart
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
const SHARD_ID = "V264";
const BUILDER_NAME = "build_V264.mjs";
const ARCH_SUB = "tamale_cart";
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
  const scene = new GltfSceneBuilder(entry.id + "_TrikeCart");
  const rng = makeRng(hashSeed(entry.id));
  const vf = getVariantFlags(entry.title);

  const W = entry.dimensionsM.widthX;
  const H = entry.dimensionsM.heightY;
  const D = entry.dimensionsM.depthZ;
  const p = entry.paletteHexes ?? ["#FFB74D", "#2D6A4F", "#EFE8DC", "#44403C"];
  const tint = 0.96 + rng() * 0.08;

  const colMain = shadeColor(hexToLinear(safeHex(p[0], "#FFB74D")), tint);
  const colAlt = hexToLinear(safeHex(p[1], "#2D6A4F"));
  const colLight = hexToLinear(safeHex(p[2], "#EFE8DC"));
  const colDark = hexToLinear(safeHex(p[3], "#3B3632"));
  const colWood = hexToLinear("#8C5530");
  const colSteel = hexToLinear("#DFD8CE");
  const colTire = hexToLinear("#1B1918");
  const colRotor = hexToLinear("#9E958A");
  const colWarmLamp = hexToLinear("#FFF0C8");
  const colAmber = hexToLinear("#FFB74D");
  const colRuby = hexToLinear("#D8241C");
  const colBrass = hexToLinear("#D8914E");

  const matPaint = scene.addMaterial("Pintura_Carrito", { baseColorFactor: [1,1,1,1], metallicFactor: 0.25, roughnessFactor: 0.42, doubleSided: true });
  const matRubber = scene.addMaterial("Hule_Llantas", { baseColorFactor: [1,1,1,1], metallicFactor: 0.05, roughnessFactor: 0.80, doubleSided: true });
  const matSteel = scene.addMaterial("Acero_Inox_Ollas", { baseColorFactor: [1,1,1,1], metallicFactor: 0.90, roughnessFactor: 0.18, doubleSided: true });
  const matGlass = scene.addMaterial("Cristal_Vitrina", { baseColorFactor: [0.35, 0.30, 0.22, vf.nocturna ? 0.46 : 0.36], metallicFactor: 0.12, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matLight = scene.addMaterial("Focos_Toldo", { baseColorFactor: [1, 0.90, 0.68, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.64, 0.18], doubleSided: true });

  const isTamale = ARCH_SUB === "tamale_cart";
  const rTire = isTamale ? 0.24 : 0.28;
  const wHalf = isTamale ? 0.065 : 0.042;
  const rRim = rTire * 0.68;
  const zFront = D * 0.5 - rTire - 0.14;
  const zRear = -D * 0.5 + rTire + 0.14;
  const xWide = W * 0.5 - wHalf - 0.03;
  const nodeMap = new Map();

  // 1. vehicle_chassis
  {
    const grp = scene.createMeshGroup("vehicle_chassis");
    const poolP = createPrimPool(grp, matPaint, "tc_paint");
    const poolS = createPrimPool(grp, matSteel, "tc_steel");
    const poolD = createPrimPool(grp, matRubber, "tc_dark");
    const mbP = poolP.get(8000);
    const mbS = poolS.get(8000);
    const mbD = poolD.get(4000);

    const boxW = W * 0.86;
    const boxZ = isTamale ? -0.34 : 0.38;
    const boxD = isTamale ? 1.38 : 1.18;
    const boxY0 = isTamale ? 0.36 : 0.32;
    const boxH = isTamale ? 0.72 : 0.62;
    const counterY = boxY0 + boxH;

    // Chassis rails
    for (const sx of [-1, 1]) {
      mbD.addTube([[sx * boxW * 0.36, 0.28, zRear], [sx * boxW * 0.36, 0.30, zFront]], 0.025, 10, colDark, { groundY: 0.15 });
    }
    // Main vendor body box with decorative ribbed paneling
    mbP.addBox(0, boxY0 + boxH * 0.5, boxZ, boxW, boxH, boxD, colMain, { groundY: 0.2 });
    mbP.addBox(0, boxY0 + boxH * 0.16, boxZ, boxW + 0.02, 0.11, boxD + 0.02, colAlt, { groundY: 0.2 });
    mbS.addBox(0, counterY + 0.015, boxZ, boxW + 0.05, 0.035, boxD + 0.05, colSteel, { groundY: 0.5 });

    // Wooden decorative fascia ribs
    for (let i = -3; i <= 3; i++) {
      const rz = boxZ + i * (boxD * 0.13);
      mbP.addBox(boxW * 0.5 + 0.008, boxY0 + boxH * 0.52, rz, 0.018, boxH * 0.66, 0.04, colWood, { groundY: 0.3 });
      mbP.addBox(-boxW * 0.5 - 0.008, boxY0 + boxH * 0.52, rz, 0.018, boxH * 0.66, 0.04, colWood, { groundY: 0.3 });
    }

    // Stainless steel pots (vaporera tamalera or elote boiler + condiment jars)
    if (isTamale) {
      // 3 large tamalera drums
      for (const [px, pz, pr, ph] of [[-0.24, boxZ - 0.24, 0.18, 0.42], [0.22, boxZ - 0.20, 0.17, 0.40], [0.0, boxZ + 0.22, 0.19, 0.44]]) {
        mbS.addCylinder(px, counterY + 0.02, pz, pr, pr * 1.02, ph, 22, colSteel, { groundY: 0.6 });
        mbS.addSphere(px, counterY + 0.02 + ph, pz, pr * 1.03, 0.06, pr * 1.03, 8, 18, colSteel, { groundY: 0.8 });
        mbS.addRing(px, counterY + 0.08 + ph, pz, 0.022, 0.045, 0.02, 10, colDark, { groundY: 0.8 });
      }
      // 2 thermal atole dispenser urns
      for (const sx of [-1, 1]) {
        mbS.addCylinder(sx * 0.31, counterY + 0.02, boxZ + 0.42, 0.085, 0.085, 0.28, 16, colBrass, { groundY: 0.6 });
        mbD.addBox(sx * 0.31, counterY + 0.10, boxZ + 0.52, 0.026, 0.026, 0.045, colDark, { groundY: 0.6 });
      }
      // Folded side serving shelf (-X curb side)
      mbS.addBox(-boxW * 0.5 - 0.08, counterY - 0.04, boxZ, 0.16, 0.024, boxD * 0.78, colWood, { groundY: 0.5 });
      // Front motocarro cab cowl + steering handlebar
      mbP.addBox(0, 0.64, zFront - 0.10, 0.46, 0.52, 0.40, colAlt, { groundY: 0.3 });
      mbD.addBox(0, 0.68, zFront - 0.56, 0.36, 0.10, 0.42, colDark, { groundY: 0.4 });
      mbS.addTube([[-0.30, 0.96, zFront - 0.26], [0.0, 0.98, zFront - 0.16], [0.30, 0.96, zFront - 0.26]], 0.018, 10, colSteel, { groundY: 0.6 });
    } else {
      // Elote boiler pot + dome lid + esquites cup tray + 4 condiment jars
      mbS.addCylinder(-0.14, counterY + 0.02, boxZ + 0.06, 0.22, 0.22, 0.34, 24, colSteel, { groundY: 0.6 });
      mbS.addSphere(-0.14, counterY + 0.36, boxZ + 0.06, 0.225, 0.075, 0.225, 8, 20, colSteel, { groundY: 0.7 });
      mbS.addCylinder(0.24, counterY + 0.02, boxZ - 0.18, 0.12, 0.12, 0.24, 18, colSteel, { groundY: 0.6 });
      // Condiment jars (mayo, limón, queso, chile)
      const jCols = [colLight, hexToLinear("#2D6A4F"), colAmber, colRuby];
      for (let j = 0; j < 4; j++) {
        mbP.addCylinder(0.18 + (j % 2) * 0.13, counterY + 0.02, boxZ + 0.16 + Math.floor(j / 2) * 0.16, 0.048, 0.048, 0.15, 14, jCols[j], { groundY: 0.6 });
      }
      // Cup stacks
      for (let c = 0; c < 3; c++) {
        mbP.addCylinder(-0.28 + c * 0.10, counterY + 0.02, boxZ - 0.34, 0.036, 0.046, 0.20, 12, colLight, { groundY: 0.6 });
      }
      // Rear rider bicycle frame, handlebars, saddle, pedals
      mbP.addTube([[0, rTire + 0.18, zRear + 0.20], [0, 0.88, -0.45]], 0.024, 10, colAlt, { groundY: 0.3 });
      mbP.addTube([[0, 0.28, -0.34], [0, 0.82, -0.60]], 0.022, 10, colAlt, { groundY: 0.2 });
      mbS.addTube([[-0.28, 0.94, -0.24], [0.28, 0.94, -0.24]], 0.015, 10, colSteel, { groundY: 0.5 });
      mbD.addSphere(0, 0.88, -0.64, 0.11, 0.038, 0.15, 8, 12, colDark, { groundY: 0.5 });
    }

    // 4 Canopy corner steel poles + curved striped awning canopy up to H!
    const roofY = H - 0.18;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbS.addTube(
          [
            [sx * (boxW * 0.46), counterY, boxZ + sz * (boxD * 0.46)],
            [sx * (boxW * 0.48), roofY, boxZ + sz * (boxD * 0.48)],
          ],
          0.016,
          10,
          colSteel,
          { groundY: 0.6 }
        );
      }
    }
    const awnW = W * 0.98;
    const awnD = boxD + 0.38;
    addParametricPatch(poolP, 30, 26, (u, v) => {
      const x = (u - 0.5) * awnW;
      const z = boxZ + (v - 0.5) * awnD;
      const arch = (H - roofY) * (1 - Math.pow((u - 0.5) * 2, 2));
      return [x, roofY + arch, z];
    }, (u) => (Math.floor(u * 6) % 2 === 0 ? colMain : vf.patria ? colAlt : colLight), { groundY: 1.2, flip: false });
    // Scalloped awning valances on left & right sides
    for (const sx of [-1, 1]) {
      addParametricPatch(poolP, 28, 6, (u, v) => {
        const z = boxZ + (u - 0.5) * awnD;
        const scallop = 0.04 * Math.abs(Math.sin(u * Math.PI * 8));
        return [sx * awnW * 0.5, roofY - v * (0.10 + scallop), z];
      }, (u) => (Math.floor(u * 6) % 2 === 0 ? colAlt : colLight), { groundY: 1.2, flip: sx < 0 });
    }
    nodeMap.set("vehicle_chassis", scene.addNode({ name: "vehicle_chassis", mesh: grp.index }));
  }

  // 2..5. Wheels
  const wCols = { tire: colTire, rim: colSteel, rotor: colRotor, accent: colBrass, caliper: colDark };
  const buildFullWheel = (name, wx, wz, isLeft) => {
    const grp = scene.createMeshGroup(name);
    addWheelAssembly(
      createPrimPool(grp, matRubber, name + "_t"),
      createPrimPool(grp, matSteel, name + "_m"),
      createPrimPool(grp, matRubber, name + "_b"),
      wx, rTire, wz, wHalf, isLeft ? 1 : -1, wCols,
      { tireSegs: 40, rRim, spokes: 20 }
    );
    nodeMap.set(name, scene.addNode({ name, mesh: grp.index }));
  };
  const buildHalf = (name, sideSign, cz) => {
    const grp = scene.createMeshGroup(name);
    addHalfWheelX(
      createPrimPool(grp, matRubber, name + "_t"),
      createPrimPool(grp, matSteel, name + "_m"),
      createPrimPool(grp, matRubber, name + "_b"),
      sideSign, rTire, cz, wHalf, rRim, 28, wCols
    );
    nodeMap.set(name, scene.addNode({ name, mesh: grp.index }));
  };
  if (isTamale) {
    // Front single wheel (split L/R) + wide rear dual wheels
    buildHalf("wheel_fl", 1, zFront);
    buildHalf("wheel_fr", -1, zFront);
    buildFullWheel("wheel_rl", xWide, zRear, true);
    buildFullWheel("wheel_rr", -xWide, zRear, false);
  } else {
    // Elote trike: wide front cargo wheels + single rear drive wheel (split L/R)
    buildFullWheel("wheel_fl", xWide, zFront, true);
    buildFullWheel("wheel_fr", -xWide, zFront, false);
    buildHalf("wheel_rl", 1, zRear);
    buildHalf("wheel_rr", -1, zRear);
  }

  // 6. cabin_glass (sneeze-guard counter glass panels + front windshield for tamale cart)
  {
    const grp = scene.createMeshGroup("cabin_glass");
    const poolG = createPrimPool(grp, matGlass, "tc_glass");
    const boxW = W * 0.86;
    const boxZ = isTamale ? -0.34 : 0.38;
    const boxD = isTamale ? 1.38 : 1.18;
    const cy0 = (isTamale ? 0.36 + 0.72 : 0.32 + 0.62) + 0.03;
    const gh = 0.34;
    for (const sx of [-1, 1]) {
      addParametricPatch(poolG, 14, 6, (u, v) => [sx * boxW * 0.45, cy0 + v * gh, boxZ + (u - 0.5) * boxD * 0.90], colLight, { groundY: 0.9, flip: sx < 0 });
    }
    addParametricPatch(poolG, 14, 6, (u, v) => [(u - 0.5) * boxW * 0.90, cy0 + v * gh, boxZ + boxD * 0.45], colLight, { groundY: 0.9 });
    if (isTamale) {
      addParametricPatch(poolG, 16, 10, (u, v) => [(u - 0.5) * 0.46, 0.90 + v * 0.42, zFront + 0.08 - v * 0.14], colWarmLamp, { groundY: 0.9 });
    }
    nodeMap.set("cabin_glass", scene.addNode({ name: "cabin_glass", mesh: grp.index }));
  }

  // 7. lights_and_trim (festoon awning bulbs, headlamps, tail lamps, brass rails, bell)
  {
    const grp = scene.createMeshGroup("lights_and_trim");
    const poolM = createPrimPool(grp, matSteel, "tc_trim_m");
    const poolL = createPrimPool(grp, matLight, "tc_lights");
    const mbM = poolM.get(4000);
    const mbL = poolL.get(4000);
    const boxW = W * 0.86;
    const boxZ = isTamale ? -0.34 : 0.38;
    const boxD = isTamale ? 1.38 : 1.18;
    const roofY = H - 0.22;

    // 8 warm hanging festoon bulbs under awning
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const lz = boxZ - boxD * 0.42 + (i / 3) * boxD * 0.84;
        mbL.addSphere(sx * (boxW * 0.48), roofY - 0.06, lz, 0.032, 0.040, 0.032, 8, 12, colWarmLamp, { aoStrength: 0.01 });
      }
      // Corner chrome push handles & sneeze-guard brackets
      mbM.addTube([[sx * boxW * 0.45, 0.98, boxZ - boxD * 0.45], [sx * boxW * 0.45, 1.34, boxZ - boxD * 0.45]], 0.012, 8, colSteel, { groundY: 0.8 });
      mbM.addTube([[sx * boxW * 0.45, 0.98, boxZ + boxD * 0.45], [sx * boxW * 0.45, 1.34, boxZ + boxD * 0.45]], 0.012, 8, colSteel, { groundY: 0.8 });
      // Side amber reflectors
      mbL.addBox(sx * (boxW * 0.50 + 0.015), 0.56, boxZ, 0.02, 0.05, 0.24, colAmber, { aoStrength: 0.01 });
    }
    // Front headlamp & rear ruby tail lamps
    const hlZ = isTamale ? zFront + 0.11 : boxZ + boxD * 0.5 + 0.02;
    mbL.addSphere(0, isTamale ? 0.72 : 0.62, hlZ, 0.065, 0.065, 0.03, 10, 14, colWarmLamp, { aoStrength: 0.01 });
    for (const sx of [-1, 1]) {
      mbL.addBox(sx * 0.34, 0.54, isTamale ? boxZ - boxD * 0.5 - 0.01 : zRear - 0.24, 0.11, 0.06, 0.025, colRuby, { aoStrength: 0.01 });
    }
    // Hanging chrome brass bell finial on front pole
    mbM.addSphere(boxW * 0.46, roofY - 0.12, boxZ + boxD * 0.46, 0.036, 0.044, 0.036, 8, 12, colBrass, { groundY: 1.0 });

    nodeMap.set("lights_and_trim", scene.addNode({ name: "lights_and_trim", mesh: grp.index }));
  }

  finishScene(scene, entry, nodeMap, outGlb, outManifest);
}
buildShard();
