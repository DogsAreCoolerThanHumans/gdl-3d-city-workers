#!/usr/bin/env node
/**
 * Shard Builder: P10 - Paisaje Agavero y Pinas de Agave Tequilana
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Scene layout (12.0 x 2.6 x 10.0 m, grounded at Y = 0.000 m, Zero-Blue palette):
 *   - Furrowed_Soil_Bed_And_Wall: parametric red-brown volcanic soil mound ridges
 *     with cavity AO, basalt pebbles, dry-stone stacked wall, and dry grass tufts
 *   - Agave_Rosette_Cluster_6x: 6 sculpted Agave tequilana rosettes (32-36 curved
 *     V-channel sword leaves each in matte sage-jade with terminal spines) + 3 pups
 *   - Harvested_Pinas_Stack: 5 cross-hatched diamond-trimmed pinas + 1 halved pina
 *     + traditional coa de jima spade leaning against the stack + trim scraps
 *   - Rustic_Wooden_Harvest_Crate: slatted timber crate with gaps, skids, iron
 *     brackets, hemp handles, mini pinas, burlap drape, rope coil, and trim blade
 *   - Weathered_Field_Marker: stepped carved stone obelisk with bronze heritage
 *     plaque, embossed agave rosette relief, pyramidal drip cap, and cairn stones
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P10_paisaje_agavero_pinas_mezcal.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

const TAU = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(c0, c1, t) {
  const k = clamp(t, 0, 1);
  return [
    c0[0] + (c1[0] - c0[0]) * k,
    c0[1] + (c1[1] - c0[1]) * k,
    c0[2] + (c1[2] - c0[2]) * k,
    c0[3] + (c1[3] - c0[3]) * k,
  ];
}

function norm3(x, y, z) {
  const len = Math.hypot(x, y, z);
  return len > 1e-8 ? [x / len, y / len, z / len] : [0, 1, 0];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

/**
 * Deterministic red-brown volcanic soil heightfield for Tequila / Los Altos furrows.
 */
function soilHeight(x, z) {
  const edgeX = clamp((5.65 - Math.abs(x)) / 0.55, 0, 1);
  const edgeZ = clamp((4.65 - Math.abs(z)) / 0.55, 0, 1);
  const edgeMask = edgeX * edgeX * (3 - 2 * edgeX) * (edgeZ * edgeZ * (3 - 2 * edgeZ));

  // Two primary raised planting ridges (surcos) running along X
  const dA = (z + 2.65) / 1.18;
  const dB = (z - 0.15) / 1.18;
  const ridgeA = Math.exp(-dA * dA * 1.15) * 0.34;
  const ridgeB = Math.exp(-dB * dB * 1.15) * 0.31;

  // Furrow trough carved cleanly between the ridges
  const dT = (z + 1.25) / 0.62;
  const trough = Math.exp(-dT * dT) * -0.10;

  // Foreground flattened work apron for pinas, crate, and field marker
  const apronBlend = clamp((z - 1.55) / 1.1, 0, 1);
  const basePlate = lerp(0.24, 0.18, apronBlend);

  // Subtle organic tillage ripples
  const ripple =
    0.028 * Math.sin(x * 1.7 + z * 0.6) +
    0.020 * Math.cos(x * 3.1 - z * 2.4) +
    0.012 * Math.sin(x * 5.8 + z * 4.3);

  const rawH = Math.max(0.06, basePlate + ridgeA + ridgeB + trough + ripple * (1 - apronBlend * 0.55));
  return lerp(0.04, rawH, edgeMask);
}

/**
 * Add an irregular faceted volcanic basalt rock or pebble with baked top-to-bottom AO.
 */
function addFacetedRock(mb, cx, cy, cz, rx, ry, rz, yaw, seed, cLow, cHigh, segLon = 8, segLat = 5) {
  const rng = makeRng(seed);
  const cyw = Math.cos(yaw);
  const syw = Math.sin(yaw);
  const bumps = [];
  for (let i = 0; i < 6; i++) {
    bumps.push({
      fx: 1.4 + rng() * 2.1,
      fy: 1.2 + rng() * 2.0,
      fz: 1.4 + rng() * 2.1,
      ph: rng() * TAU,
      amp: 0.08 + rng() * 0.11,
    });
  }

  const grid = [];
  for (let j = 0; j <= segLat; j++) {
    const phi = (j / segLat) * Math.PI;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const row = [];
    for (let i = 0; i <= segLon; i++) {
      const th = (i / segLon) * TAU;
      const dx = sp * Math.cos(th);
      const dy = cp;
      const dz = sp * Math.sin(th);
      let mod = 1.0;
      for (const b of bumps) {
        mod += b.amp * Math.sin(dx * b.fx + dy * b.fy + dz * b.fz + b.ph);
      }
      // Slightly flatten bottom so rocks seat firmly
      const ySquash = dy < -0.2 ? 0.65 : 1.0;
      const lx = dx * rx * mod;
      const ly = dy * ry * mod * ySquash;
      const lz = dz * rz * mod;
      const wx = cx + lx * cyw + lz * syw;
      const wy = Math.max(0.0, cy + ly);
      const wz = cz - lx * syw + lz * cyw;
      row.push([wx, wy, wz, dy]);
    }
    grid.push(row);
  }

  for (let j = 0; j < segLat; j++) {
    for (let i = 0; i < segLon; i++) {
      const p00 = grid[j][i];
      const p10 = grid[j][i + 1];
      const p11 = grid[j + 1][i + 1];
      const p01 = grid[j + 1][i];
      const tint = clamp((p00[3] + p10[3] + p11[3] + p01[3]) * 0.125 + 0.5, 0, 1);
      const col = lerpColor(cLow, cHigh, tint);
      if (j === 0) {
        // Pole triangle at top (p00 == p10)
        const ux = p01[0] - p00[0], uy = p01[1] - p00[1], uz = p01[2] - p00[2];
        const vx = p11[0] - p00[0], vy = p11[1] - p00[1], vz = p11[2] - p00[2];
        const n = norm3(...cross3(ux, uy, uz, vx, vy, vz));
        const a = mb.addVertex(p00[0], p00[1], p00[2], n[0], n[1], n[2], p00[0] * 0.8, p00[2] * 0.8, shadeColor(col, 1.04));
        const b = mb.addVertex(p11[0], p11[1], p11[2], n[0], n[1], n[2], p11[0] * 0.8, p11[2] * 0.8, shadeColor(col, 0.96));
        const c = mb.addVertex(p01[0], p01[1], p01[2], n[0], n[1], n[2], p01[0] * 0.8, p01[2] * 0.8, shadeColor(col, 0.96));
        mb.addTriangle(a, b, c);
      } else if (j === segLat - 1) {
        // Pole triangle at bottom (p01 == p11)
        const ux = p10[0] - p00[0], uy = p10[1] - p00[1], uz = p10[2] - p00[2];
        const vx = p01[0] - p00[0], vy = p01[1] - p00[1], vz = p01[2] - p00[2];
        const n = norm3(...cross3(ux, uy, uz, vx, vy, vz));
        const a = mb.addVertex(p00[0], p00[1], p00[2], n[0], n[1], n[2], p00[0] * 0.8, p00[2] * 0.8, shadeColor(col, 0.72));
        const b = mb.addVertex(p10[0], p10[1], p10[2], n[0], n[1], n[2], p10[0] * 0.8, p10[2] * 0.8, shadeColor(col, 0.72));
        const c = mb.addVertex(p01[0], p01[1], p01[2], n[0], n[1], n[2], p01[0] * 0.8, p01[2] * 0.8, shadeColor(col, 0.56));
        mb.addTriangle(a, b, c);
      } else {
        mb.addFlatQuad(
          [p00[0], p00[1], p00[2]],
          [p10[0], p10[1], p10[2]],
          [p11[0], p11[1], p11[2]],
          [p01[0], p01[1], p01[2]],
          col,
          { uvScale: 0.7, groundY: 0.0, aoStrength: 0.36 }
        );
      }
    }
  }
}

/**
 * Add a sculpted 3D Agave tequilana sword leaf (penca) with cupped V-trough upper
 * surface, raised dorsal keel, slight longitudinal arch/recurvature, and sharp spine.
 */
function addAgaveLeaf(mb, ox, oy, oz, azim, tiltFromUp, length, baseWidth, baseThick, arch, twist, colors) {
  const segs = 5;
  const ca = Math.cos(azim);
  const sa = Math.sin(azim);

  // Build centerline stations in rosette frame: rOut, yUp
  const rings = [];
  for (let s = 0; s < segs; s++) {
    const t = s / segs;
    const pitch = tiltFromUp + arch * t * t;
    const sp = Math.sin(pitch);
    const cp = Math.cos(pitch);
    const dist = length * t;
    // Slight natural S-curve droop near tip
    const r = dist * Math.sin(tiltFromUp + arch * 0.55 * t) + 0.08 * t;
    const y = dist * Math.cos(tiltFromUp + arch * 0.55 * t) - 0.14 * arch * t * t * length;

    // Width swells slightly past base then tapers to sharp lance point
    const widthProfile = Math.sin(Math.min(1, 0.22 + t * 0.82) * Math.PI * 0.5) * Math.pow(1 - t, 0.76) * 1.18 + (1 - t) * 0.22;
    const w = baseWidth * widthProfile * 0.5;
    const th = baseThick * Math.pow(1 - t, 0.88);
    const cup = w * (0.34 - 0.12 * t);

    // Local tangent & radial basis
    const tx = sp * ca, ty = cp, tz = sp * sa;
    const rx = -sa, ry = 0, rz = ca;
    const ux = -cp * ca, uy = sp, uz = -cp * sa; // upper normal roughly perpendicular to blade

    // Subtle axial roll
    const tw = twist * t;
    const ctw = Math.cos(tw), stw = Math.sin(tw);
    const sx = rx * ctw + ux * stw;
    const sy = ry * ctw + uy * stw;
    const sz = rz * ctw + uz * stw;
    const vx = ux * ctw - rx * stw;
    const vy = uy * ctw - ry * stw;
    const vz = uz * ctw - rz * stw;

    const px = ox + r * ca;
    const py = oy + y;
    const pz = oz + r * sa;

    // 4-point closed V-channel cross section:
    // 0: left edge, 1: upper center trough, 2: right edge, 3: lower dorsal keel
    const pL = [px - sx * w + vx * cup, py - sy * w + vy * cup, pz - sz * w + vz * cup];
    const pT = [px + vx * (th * 0.15), py + vy * (th * 0.15), pz + vz * (th * 0.15)];
    const pR = [px + sx * w + vx * cup, py + sy * w + vy * cup, pz + sz * w + vz * cup];
    const pB = [px - vx * th, py - vy * th, pz - vz * th];

    // Vertex color transitions from darker AO heart -> rich matte sage-jade -> dry tipped tint
    const baseCol = lerpColor(colors.heart, colors.mid, clamp(t * 1.45, 0, 1));
    const finalCol = t > 0.72 ? lerpColor(baseCol, colors.tip, (t - 0.72) / 0.28) : baseCol;
    const aoCenter = 0.74 + 0.22 * t;
    rings.push({
      pts: [pL, pT, pR, pB],
      cols: [
        shadeColor(finalCol, 1.02),
        shadeColor(finalCol, aoCenter),
        shadeColor(finalCol, 1.00),
        shadeColor(colors.under, 0.78 + 0.18 * t),
      ],
      t,
    });
  }

  // Sharp terminal spine tip
  const lastPitch = tiltFromUp + arch * 0.78;
  const rEnd = length * Math.sin(tiltFromUp + arch * 0.56) + 0.08 + length * 0.08 * Math.sin(lastPitch);
  const yEnd = length * Math.cos(tiltFromUp + arch * 0.56) - 0.14 * arch * length + length * 0.06 * Math.cos(lastPitch);
  const tipPt = [ox + rEnd * ca, Math.max(0.06, oy + yEnd), oz + rEnd * sa];

  // Emit smooth-faceted quads between consecutive rings (4 faces per segment)
  // Outward CCW winding looking from outside blade:
  // Face 0 (upper-left):  pT0 -> pL0 -> pL1 -> pT1? Check cross product!
  const addColoredQuad = (a, b, c, d, ca0, cb0, cc0, cd0, u0, u1) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const n = norm3(...cross3(ux, uy, uz, vx, vy, vz));
    const i0 = mb.addVertex(a[0], a[1], a[2], n[0], n[1], n[2], u0, 0, ca0);
    const i1 = mb.addVertex(b[0], b[1], b[2], n[0], n[1], n[2], u0, 1, cb0);
    const i2 = mb.addVertex(c[0], c[1], c[2], n[0], n[1], n[2], u1, 1, cc0);
    const i3 = mb.addVertex(d[0], d[1], d[2], n[0], n[1], n[2], u1, 0, cd0);
    mb.addQuad(i0, i1, i2, i3);
  };

  for (let s = 0; s < rings.length - 1; s++) {
    const r0 = rings[s];
    const r1 = rings[s + 1];
    // Around the loop L(0) -> B(3) -> R(2) -> T(1) -> L(0)
    // Verify CCW outward facing along +dist: (next - curr) x (along) -> outward
    // With leaf going outward (+r), left=(-s), right=(+s), up=(+v):
    // L->B->R->T has edge L->B going (+s,-v), along=(+t); (+s-v) x (+t) points (-s,-v) outward!
    // So quads (r0[a], r0[b], r1[b], r1[a]) face outward for sequence [0->3, 3->2, 2->1, 1->0].
    const pairs = [
      [0, 3],
      [3, 2],
      [2, 1],
      [1, 0],
    ];
    for (const [k0, k1] of pairs) {
      addColoredQuad(
        r0.pts[k0], r0.pts[k1], r1.pts[k1], r1.pts[k0],
        r0.cols[k0], r0.cols[k1], r1.cols[k1], r1.cols[k0],
        r0.t, r1.t
      );
    }
  }

  // Cap terminal spine pyramid
  const rLast = rings[rings.length - 1];
  const spineCol = colors.spine;
  const pairs = [
    [0, 3],
    [3, 2],
    [2, 1],
    [1, 0],
  ];
  for (const [k0, k1] of pairs) {
    const a = rLast.pts[k0], b = rLast.pts[k1], c = tipPt;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const n = norm3(...cross3(ux, uy, uz, vx, vy, vz));
    const i0 = mb.addVertex(a[0], a[1], a[2], n[0], n[1], n[2], 0.85, 0, rLast.cols[k0]);
    const i1 = mb.addVertex(b[0], b[1], b[2], n[0], n[1], n[2], 0.85, 1, rLast.cols[k1]);
    const i2 = mb.addVertex(c[0], c[1], c[2], n[0], n[1], n[2], 1.0, 0.5, spineCol);
    mb.addTriangle(i0, i1, i2);
  }
}

/**
 * Add a cross-hatched jimador-trimmed agave pina with raised diamond leaf-base scars.
 */
function addTrimmedPina(mb, cx, cy, cz, rx, ry, rz, yaw, tiltX, seed, cBase, cGroove, cEdge, halfCut = false) {
  const segLon = 16;
  const segLat = 9;
  const maxLon = halfCut ? Math.floor(segLon / 2) : segLon;
  const cyw = Math.cos(yaw), syw = Math.sin(yaw);
  const ctx = Math.cos(tiltX), stx = Math.sin(tiltX);
  const rng = makeRng(seed);
  const phase = rng() * TAU;

  const toWorld = (lx, ly, lz) => {
    const ty = ly * ctx - lz * stx;
    const tz = ly * stx + lz * ctx;
    return [
      cx + lx * cyw + tz * syw,
      cy + ty,
      cz - lx * syw + tz * cyw,
    ];
  };

  const grid = [];
  for (let j = 0; j <= segLat; j++) {
    const v = j / segLat;
    const phi = v * Math.PI;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const row = [];
    for (let i = 0; i <= maxLon; i++) {
      const u = i / segLon;
      const th = u * TAU;
      // Diamond criss-cross facet pattern mimicking shaved penca stubs
      const diagA = Math.sin(th * 6 + v * 16.0 + phase);
      const diagB = Math.sin(th * 6 - v * 16.0 + phase * 0.7);
      const facet = diagA * diagB;
      const scaleMod = 1.0 + 0.065 * Math.tanh(facet * 2.2);
      // Slight flat top/bottom trim cuts
      const trimY = Math.abs(cp) > 0.88 ? 0.86 : 1.0;
      const lx = rx * sp * Math.cos(th) * scaleMod;
      const ly = ry * cp * trimY * (1.0 + 0.03 * facet);
      const lz = rz * sp * Math.sin(th) * scaleMod;
      row.push({ p: toWorld(lx, ly, lz), facet, v, u, cp });
    }
    grid.push(row);
  }

  for (let j = 0; j < segLat; j++) {
    for (let i = 0; i < maxLon; i++) {
      const a = grid[j][i];
      const b = grid[j][i + 1];
      const c = grid[j + 1][i + 1];
      const d = grid[j + 1][i];
      const fAvg = (a.facet + b.facet + c.facet + d.facet) * 0.25;
      const col = fAvg < -0.15
        ? lerpColor(cGroove, cBase, clamp(fAvg + 0.7, 0, 1))
        : lerpColor(cBase, cEdge, clamp(fAvg * 0.85, 0, 1));
      const ao = a.cp < -0.4 ? 0.74 : 0.96;
      if (j === 0) {
        const ux = d.p[0] - a.p[0], uy = d.p[1] - a.p[1], uz = d.p[2] - a.p[2];
        const vx = c.p[0] - a.p[0], vy = c.p[1] - a.p[1], vz = c.p[2] - a.p[2];
        const n = norm3(...cross3(ux, uy, uz, vx, vy, vz));
        const i0 = mb.addVertex(a.p[0], a.p[1], a.p[2], n[0], n[1], n[2], a.u * 2, a.v * 2, shadeColor(col, ao));
        const i1 = mb.addVertex(c.p[0], c.p[1], c.p[2], n[0], n[1], n[2], c.u * 2, c.v * 2, shadeColor(col, ao));
        const i2 = mb.addVertex(d.p[0], d.p[1], d.p[2], n[0], n[1], n[2], d.u * 2, d.v * 2, shadeColor(col, ao));
        mb.addTriangle(i0, i1, i2);
      } else if (j === segLat - 1) {
        const ux = b.p[0] - a.p[0], uy = b.p[1] - a.p[1], uz = b.p[2] - a.p[2];
        const vx = d.p[0] - a.p[0], vy = d.p[1] - a.p[1], vz = d.p[2] - a.p[2];
        const n = norm3(...cross3(ux, uy, uz, vx, vy, vz));
        const i0 = mb.addVertex(a.p[0], a.p[1], a.p[2], n[0], n[1], n[2], a.u * 2, a.v * 2, shadeColor(col, ao));
        const i1 = mb.addVertex(b.p[0], b.p[1], b.p[2], n[0], n[1], n[2], b.u * 2, b.v * 2, shadeColor(col, ao));
        const i2 = mb.addVertex(d.p[0], d.p[1], d.p[2], n[0], n[1], n[2], d.u * 2, d.v * 2, shadeColor(col, ao));
        mb.addTriangle(i0, i1, i2);
      } else {
        mb.addFlatQuad(a.p, b.p, c.p, d.p, shadeColor(col, ao), { uvScale: 2.0, groundY: 0.16, aoStrength: 0.25 });
      }
    }
  }

  // Flat fibrous golden-ivory cut face for halved pina
  if (halfCut) {
    const center = toWorld(0, 0, 0);
    const nLocal = norm3(0, 0, 1);
    const nW = norm3(
      nLocal[0] * cyw + (nLocal[2] * ctx) * syw,
      nLocal[1] * ctx - nLocal[2] * stx,
      -nLocal[0] * syw + (nLocal[2] * ctx) * cyw
    );
    const rimPts = [];
    for (let j = 0; j <= segLat; j++) rimPts.push(grid[j][0].p);
    for (let j = segLat; j >= 0; j--) rimPts.push(grid[j][maxLon].p);
    const cHeart = hexToLinear("#DFCA9B");
    const cInner = hexToLinear("#C9A56E");
    const idxC = mb.addVertex(center[0], center[1], center[2], nW[0], nW[1], nW[2], 0.5, 0.5, cHeart);
    const rimIds = rimPts.map((pt, idx) =>
      mb.addVertex(pt[0], pt[1], pt[2], nW[0], nW[1], nW[2], 0.5 + 0.4 * Math.cos(idx), 0.5 + 0.4 * Math.sin(idx), cInner)
    );
    for (let k = 0; k < rimIds.length - 1; k++) {
      mb.addTriangle(idxC, rimIds[k], rimIds[k + 1]);
    }
    mb.addTriangle(idxC, rimIds[rimIds.length - 1], rimIds[0]);
  }
}

function buildAgaveLandscape() {
  const queueData = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = queueData.shards.find((s) => s.id === "P10");
  if (!entry) throw new Error("Missing P10 entry in WORK_QUEUE.json");

  const scene = new GltfSceneBuilder("P10_Paisaje_Agavero_Pinas_Mezcal");

  // Rich linear PBR materials (strict Zero-Blue palette)
  const matSoil = scene.addMaterial("Tierra_Roja_Volcanica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.96,
  });
  const matBasalt = scene.addMaterial("Piedra_Basalto_Seco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.90,
  });
  const matAgaveLeaf = scene.addMaterial("Penca_Agave_Mate", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.78,
  });
  const matPina = scene.addMaterial("Pina_Agave_Cortada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.86,
  });
  const matWood = scene.addMaterial("Madera_Caja_Cosecha", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matIron = scene.addMaterial("Acero_Coa_Herraje", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.42,
  });
  const matCantera = scene.addMaterial("Cantera_Hito_Campo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matBronze = scene.addMaterial("Bronce_Placa_UNESCO", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.36,
  });
  const matFiber = scene.addMaterial("Ixtle_Y_Paja_Seca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.93,
  });

  // Zero-Blue architectural & botanical palette
  const colSoilLow = hexToLinear("#563621");
  const colSoilMid = hexToLinear("#7A5234");
  const colSoilHigh = hexToLinear("#9C734B");
  const colBasaltLow = hexToLinear("#3B3631");
  const colBasaltHigh = hexToLinear("#635A51");
  const colLichen = hexToLinear("#6F7853");

  const agaveColors = {
    heart: hexToLinear("#324E36"),
    mid: hexToLinear("#4F7252"),
    under: hexToLinear("#3A5A3E"),
    tip: hexToLinear("#7A734E"),
    spine: hexToLinear("#4A3322"),
  };
  const agaveAltColors = {
    heart: hexToLinear("#2C4530"),
    mid: hexToLinear("#46694A"),
    under: hexToLinear("#365239"),
    tip: hexToLinear("#867B52"),
    spine: hexToLinear("#422D1D"),
  };

  const colPinaBase = hexToLinear("#C8A67D");
  const colPinaGroove = hexToLinear("#785231");
  const colPinaEdge = hexToLinear("#DEC29B");
  const colWoodDark = hexToLinear("#6B472B");
  const colWoodMid = hexToLinear("#8C623D");
  const colWoodLight = hexToLinear("#A3764B");
  const colSteel = hexToLinear("#7E7A74");
  const colIronDark = hexToLinear("#36322E");
  const colCanteraBase = hexToLinear("#BFA07A");
  const colCanteraTop = hexToLinear("#D5BC99");
  const colBronzeDark = hexToLinear("#74522E");
  const colBronzeWarm = hexToLinear("#D8914E");
  const colRope = hexToLinear("#B39767");
  const colBurlap = hexToLinear("#9C7F54");
  const colDryGrass = hexToLinear("#82744B");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Furrowed_Soil_Bed_And_Wall
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Furrowed_Soil_Bed_And_Wall");
    const mbSoil = grp.addPrimitive(matSoil, "volcanic_furrowed_soil");
    const mbStone = grp.addPrimitive(matBasalt, "dry_stone_basalt_wall");
    const mbGrass = grp.addPrimitive(matFiber, "dry_field_grass_tufts");

    const nx = 38;
    const nz = 30;
    const minX = -5.9, maxX = 5.9;
    const minZ = -4.9, maxZ = 4.9;

    const grid = [];
    for (let j = 0; j <= nz; j++) {
      const tz = j / nz;
      const z = lerp(minZ, maxZ, tz);
      const row = [];
      for (let i = 0; i <= nx; i++) {
        const tx = i / nx;
        const x = lerp(minX, maxX, tx);
        const y = (i === 0 || i === nx || j === 0 || j === nz) ? 0.0 : soilHeight(x, z);
        row.push([x, y, z]);
      }
      grid.push(row);
    }

    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const p00 = grid[j][i];
        const p10 = grid[j][i + 1];
        const p11 = grid[j + 1][i + 1];
        const p01 = grid[j + 1][i];
        // Outward CCW +Y: (p01 - p00) x (p11 - p00) points up
        const hAvg = (p00[1] + p10[1] + p11[1] + p01[1]) * 0.25;
        const ht = clamp((hAvg - 0.14) / 0.44, 0, 1);
        const col = ht < 0.5
          ? lerpColor(colSoilLow, colSoilMid, ht * 2)
          : lerpColor(colSoilMid, colSoilHigh, (ht - 0.5) * 2);
        mbSoil.addFlatQuad(p00, p01, p11, p10, col, { uvScale: 0.45, groundY: 0.0, aoStrength: 0.34 });
      }
    }

    // Close soil bottom plate firmly at Y = 0.000 m
    mbSoil.addFlatQuad(
      [minX, 0.0, minZ],
      [maxX, 0.0, minZ],
      [maxX, 0.0, maxZ],
      [minX, 0.0, maxZ],
      colSoilLow,
      { uvScale: 0.25, groundY: 0.0, aoStrength: 0.5 }
    );

    // Dry-stone basalt retaining wall along the rear (-Z) and tapering side wings
    const rng = makeRng(10029);
    const placeWallCourse = (x0, z0, x1, z1, courses, baseW, seedBase) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const wallYaw = Math.atan2(x1 - x0, z1 - z0);
      for (let c = 0; c < courses; c++) {
        const count = Math.max(2, Math.floor(len / (0.64 - c * 0.03)));
        for (let k = 0; k < count; k++) {
          const t = (k + 0.5 + (c % 2 === 1 ? 0.18 : -0.10)) / count;
          if (t < 0.02 || t > 0.98) continue;
          const bx = lerp(x0, x1, t) + (rng() - 0.5) * 0.08;
          const bz = lerp(z0, z1, t) + (rng() - 0.5) * 0.08;
          const ry = 0.14 + rng() * 0.05;
          const rx = baseW * (0.48 - c * 0.05) + rng() * 0.08;
          const rz = (len / count) * 0.54 + rng() * 0.05;
          const by = 0.08 + c * 0.22 + (rng() - 0.5) * 0.02;
          const isTop = c === courses - 1 && rng() > 0.55;
          addFacetedRock(
            mbStone, bx, by, bz,
            rx, ry, rz,
            wallYaw + (rng() - 0.5) * 0.22,
            seedBase + c * 100 + k * 7,
            colBasaltLow,
            isTop ? lerpColor(colBasaltHigh, colLichen, 0.35) : colBasaltHigh,
            7, 4
          );
        }
      }
    };
    // Back wall across rear edge
    placeWallCourse(-5.45, -4.24, 5.45, -4.24, 4, 0.60, 4100);
    // West side wing tapering gracefully toward foreground
    placeWallCourse(-5.45, -4.2, -5.45, -1.6, 3, 0.56, 5200);
    placeWallCourse(-5.45, -1.6, -5.45, 1.35, 2, 0.52, 5600);
    // East side wing shorter so marker corner breathes
    placeWallCourse(5.45, -4.2, 5.45, -1.9, 3, 0.56, 6300);

    // Scattered volcanic cobbles & field pebbles nestled along furrows
    for (let p = 0; p < 46; p++) {
      const px = lerp(-5.0, 5.0, rng());
      const pz = lerp(-3.9, 4.2, rng());
      const py = soilHeight(px, pz) + 0.02;
      const r = 0.05 + rng() * 0.11;
      addFacetedRock(
        mbStone, px, py, pz,
        r * (1.0 + rng() * 0.4), r * 0.55, r * (0.9 + rng() * 0.4),
        rng() * TAU, 7200 + p,
        colBasaltLow, rng() > 0.5 ? colBasaltHigh : colSoilHigh, 5, 3
      );
    }

    // Dry field grass tufts peeking from dry-stone wall base
    for (let g = 0; g < 16; g++) {
      const side = g < 10 ? 0 : g < 13 ? 1 : 2;
      const gx = side === 0 ? lerp(-5.0, 5.0, rng()) : side === 1 ? -5.05 + rng() * 0.25 : 4.95 - rng() * 0.25;
      const gz = side === 0 ? -3.95 + rng() * 0.35 : lerp(-3.5, 0.5, rng());
      const gy = soilHeight(gx, gz);
      const blades = 5;
      for (let b = 0; b < blades; b++) {
        const a = (TAU * b) / blades + rng() * 0.6;
        const h = 0.22 + rng() * 0.20;
        const sp = 0.14 + rng() * 0.10;
        const w = 0.025;
        const dx = -Math.sin(a) * w, dz = Math.cos(a) * w;
        const p0 = [gx - dx, gy - 0.01, gz - dz];
        const p1 = [gx + dx, gy - 0.01, gz + dz];
        const p2 = [gx + Math.cos(a) * sp, gy + h, gz + Math.sin(a) * sp];
        const i0 = mbGrass.addVertex(p0[0], p0[1], p0[2], -Math.sin(a), 0.3, Math.cos(a), 0, 0, shadeColor(colDryGrass, 0.72));
        const i1 = mbGrass.addVertex(p1[0], p1[1], p1[2], Math.sin(a), 0.3, -Math.cos(a), 1, 0, shadeColor(colDryGrass, 0.72));
        const i2 = mbGrass.addVertex(p2[0], p2[1], p2[2], 0, 1, 0, 0.5, 1, shadeColor(colDryGrass, 1.05));
        mbGrass.addTriangle(i0, i1, i2);
        mbGrass.addTriangle(i1, i0, i2);
      }
    }

    childNodes.push(scene.addNode({ name: "Furrowed_Soil_Bed_And_Wall", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Agave_Rosette_Cluster_6x (6 lush Agave tequilana + 3 pups)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Agave_Rosette_Cluster_6x");
    const mbLeaf = grp.addPrimitive(matAgaveLeaf, "agave_tequilana_leaves");
    const mbCore = grp.addPrimitive(matPina, "agave_basal_pinas");

    const plants = [
      { x: -3.25, z: -2.65, scale: 1.02, leaves: 34, seed: 301, alt: false },
      { x:  0.05, z: -2.65, scale: 1.10, leaves: 36, seed: 302, alt: true  },
      { x:  3.30, z: -2.65, scale: 0.98, leaves: 32, seed: 303, alt: false },
      { x: -3.15, z:  0.15, scale: 0.95, leaves: 32, seed: 304, alt: true  },
      { x:  0.15, z:  0.15, scale: 1.06, leaves: 35, seed: 305, alt: false },
      { x:  3.35, z:  0.15, scale: 0.93, leaves: 32, seed: 306, alt: true  },
    ];

    for (const pl of plants) {
      const rng = makeRng(pl.seed);
      const baseY = soilHeight(pl.x, pl.z) - 0.04;
      const sc = pl.scale;
      const palette = pl.alt ? agaveAltColors : agaveColors;

      // Central bulbous basal pina anchored in the ridge crest
      addTrimmedPina(
        mbCore, pl.x, baseY + 0.16 * sc, pl.z,
        0.34 * sc, 0.28 * sc, 0.34 * sc,
        rng() * TAU, (rng() - 0.5) * 0.08, pl.seed + 50,
        colPinaBase, colPinaGroove, colWoodDark
      );

      const n = pl.leaves;
      for (let i = 0; i < n; i++) {
        // Phyllotaxis from inner erect spire (i = 0) outward to lower arching blades (i = n-1)
        const f = i / (n - 1);
        const azim = i * GOLDEN_ANGLE + (rng() - 0.5) * 0.09 + pl.seed;
        const tiltFromUp = lerp(0.10, 1.24, Math.pow(f, 0.85)) + (rng() - 0.5) * 0.06;
        const leafLen = sc * lerp(1.62, 1.28, Math.abs(f - 0.52) * 1.4) * (0.94 + rng() * 0.13);
        const baseW = sc * lerp(0.19, 0.25, f) * (0.92 + rng() * 0.16);
        const baseT = sc * lerp(0.08, 0.11, f);
        const arch = lerp(0.08, 0.52, f * f) + (rng() - 0.5) * 0.06;
        const twist = (rng() - 0.5) * 0.22;
        const radialOff = lerp(0.04, 0.22, f) * sc;
        const yOff = lerp(0.24, 0.12, f) * sc;
        addAgaveLeaf(
          mbLeaf,
          pl.x + radialOff * Math.cos(azim),
          baseY + yOff,
          pl.z + radialOff * Math.sin(azim),
          azim, tiltFromUp, leafLen, baseW, baseT, arch, twist,
          palette
        );
      }
    }

    // 3 small side pups (hijuelos) nestled beside outer rosettes
    const pups = [
      { x: -1.85, z: 0.72, scale: 0.42, seed: 401 },
      { x:  1.95, z: -2.05, scale: 0.38, seed: 402 },
      { x: -4.25, z: -1.85, scale: 0.40, seed: 403 },
    ];
    for (const pup of pups) {
      const rng = makeRng(pup.seed);
      const baseY = soilHeight(pup.x, pup.z) - 0.02;
      for (let i = 0; i < 10; i++) {
        const f = i / 9;
        const azim = i * GOLDEN_ANGLE + pup.seed;
        addAgaveLeaf(
          mbLeaf,
          pup.x, baseY + 0.08 * pup.scale, pup.z,
          azim, lerp(0.16, 1.05, f), (1.15 - 0.2 * f) * pup.scale,
          0.16 * pup.scale, 0.07 * pup.scale, 0.22 * f, (rng() - 0.5) * 0.15,
          agaveColors
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Agave_Rosette_Cluster_6x", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Harvested_Pinas_Stack (+ halved pina & coa de jima tool)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Harvested_Pinas_Stack");
    const mbPina = grp.addPrimitive(matPina, "harvested_trimmed_pinas");
    const mbWood = grp.addPrimitive(matWood, "coa_hardwood_handle");
    const mbSteel = grp.addPrimitive(matIron, "coa_steel_blade");
    const mbLeafScrap = grp.addPrimitive(matAgaveLeaf, "severed_leaf_scraps");

    // Pyramid of 5 freshly trimmed pinas on the foreground-left terrace
    const pinas = [
      { x: -2.05, z: 3.15, rx: 0.34, ry: 0.29, rz: 0.33, yaw: 0.4, tilt: 0.15, dy: 0.25, seed: 901 },
      { x: -1.32, z: 3.05, rx: 0.36, ry: 0.30, rz: 0.34, yaw: 1.7, tilt: -0.10, dy: 0.26, seed: 902 },
      { x: -1.68, z: 2.48, rx: 0.33, ry: 0.28, rz: 0.32, yaw: 2.6, tilt: 0.08, dy: 0.24, seed: 903 },
      { x: -1.66, z: 2.95, rx: 0.31, ry: 0.27, rz: 0.30, yaw: 0.9, tilt: 0.22, dy: 0.68, seed: 904 },
      { x: -0.62, z: 3.35, rx: 0.32, ry: 0.27, rz: 0.30, yaw: -0.6, tilt: 0.12, dy: 0.23, seed: 905 },
    ];
    for (const p of pinas) {
      const gy = soilHeight(p.x, p.z);
      addTrimmedPina(
        mbPina, p.x, gy + p.dy, p.z,
        p.rx, p.ry, p.rz, p.yaw, p.tilt, p.seed,
        colPinaBase, colPinaGroove, colPinaEdge, false
      );
    }

    // 1 halved pina resting cleanly face-up/angled showing creamy interior heart
    {
      const hx = -2.62, hz = 3.55;
      const gy = soilHeight(hx, hz);
      addTrimmedPina(
        mbPina, hx, gy + 0.20, hz,
        0.31, 0.26, 0.29, 0.35, -0.35, 906,
        colPinaBase, colPinaGroove, colPinaEdge, true
      );
    }

    // Coa de jima tool leaning naturally against the pina stack
    {
      const cx0 = -1.08, cy0 = soilHeight(-1.08, 3.68) + 0.04, cz0 = 3.68;
      const cx1 = -1.52, cy1 = soilHeight(-1.52, 2.90) + 1.38, cz1 = 2.90;
      const handlePts = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        handlePts.push([lerp(cx0, cx1, t), lerp(cy0, cy1, t), lerp(cz0, cz1, t)]);
      }
      mbWood.addTube(handlePts, 0.024, 8, colWoodMid, { groundY: 0.16, aoStrength: 0.25 });

      // Brass/steel socket collar near lower blade end
      mbSteel.addTube([
        [lerp(cx0, cx1, 0.08), lerp(cy0, cy1, 0.08), lerp(cz0, cz1, 0.08)],
        [lerp(cx0, cx1, 0.18), lerp(cy0, cy1, 0.18), lerp(cz0, cz1, 0.18)],
      ], 0.032, 8, colBronzeWarm, { groundY: 0.16, aoStrength: 0.20 });

      // Flared flat circular-edge coa spade blade
      const bYaw = -0.52;
      const bTilt = 0.44;
      const bx = cx0 + 0.01, by = cy0 + 0.08, bz = cz0 + 0.02;
      const segs = 12;
      const rBlade = 0.13;
      const thickness = 0.012;
      const toB = (lx, ly, lz) => {
        const ty = ly * Math.cos(bTilt) - lz * Math.sin(bTilt);
        const tz = ly * Math.sin(bTilt) + lz * Math.cos(bTilt);
        return [
          bx + lx * Math.cos(bYaw) + tz * Math.sin(bYaw),
          Math.max(0.05, by + ty),
          bz - lx * Math.sin(bYaw) + tz * Math.cos(bYaw),
        ];
      };
      const frontRing = [];
      const backRing = [];
      for (let i = 0; i <= segs; i++) {
        const a = Math.PI + (Math.PI * i) / segs;
        frontRing.push(toB(Math.cos(a) * rBlade, Math.sin(a) * rBlade * 1.15, thickness * 0.5));
        backRing.push(toB(Math.cos(a) * rBlade, Math.sin(a) * rBlade * 1.15, -thickness * 0.5));
      }
      const fHub = toB(0, 0.12, thickness * 0.5);
      const bHub = toB(0, 0.12, -thickness * 0.5);
      for (let i = 0; i < segs; i++) {
        const ux = frontRing[i][0] - fHub[0], uy = frontRing[i][1] - fHub[1], uz = frontRing[i][2] - fHub[2];
        const vx = frontRing[i + 1][0] - fHub[0], vy = frontRing[i + 1][1] - fHub[1], vz = frontRing[i + 1][2] - fHub[2];
        const nF = norm3(...cross3(ux, uy, uz, vx, vy, vz));
        const ia = mbSteel.addVertex(fHub[0], fHub[1], fHub[2], nF[0], nF[1], nF[2], 0.5, 0, colSteel);
        const ib = mbSteel.addVertex(frontRing[i][0], frontRing[i][1], frontRing[i][2], nF[0], nF[1], nF[2], 0, 1, shadeColor(colSteel, 1.08));
        const ic = mbSteel.addVertex(frontRing[i + 1][0], frontRing[i + 1][1], frontRing[i + 1][2], nF[0], nF[1], nF[2], 1, 1, shadeColor(colSteel, 1.08));
        mbSteel.addTriangle(ia, ib, ic);
        const nB = [-nF[0], -nF[1], -nF[2]];
        const ba = mbSteel.addVertex(bHub[0], bHub[1], bHub[2], nB[0], nB[1], nB[2], 0.5, 0, colSteel);
        const bb = mbSteel.addVertex(backRing[i + 1][0], backRing[i + 1][1], backRing[i + 1][2], nB[0], nB[1], nB[2], 1, 1, shadeColor(colSteel, 0.85));
        const bc = mbSteel.addVertex(backRing[i][0], backRing[i][1], backRing[i][2], nB[0], nB[1], nB[2], 0, 1, shadeColor(colSteel, 0.85));
        mbSteel.addTriangle(ba, bb, bc);
        mbSteel.addFlatQuad(frontRing[i], backRing[i], backRing[i + 1], frontRing[i + 1], shadeColor(colSteel, 1.12), { uvScale: 4, aoStrength: 0.1 });
      }
    }

    // Scattered severed penca trim scraps right beside the stack
    const scraps = [
      { x: -2.9, z: 2.55, a: 0.8, l: 0.65 },
      { x: -0.95, z: 2.40, a: 2.1, l: 0.58 },
      { x: -2.15, z: 3.92, a: -0.6, l: 0.62 },
    ];
    for (const sc of scraps) {
      addAgaveLeaf(
        mbLeafScrap, sc.x, soilHeight(sc.x, sc.z) + 0.05, sc.z,
        sc.a, 1.48, sc.l, 0.17, 0.06, 0.08, 0.08, agaveAltColors
      );
    }

    childNodes.push(scene.addNode({ name: "Harvested_Pinas_Stack", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Rustic_Wooden_Harvest_Crate
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rustic_Wooden_Harvest_Crate");
    const mbWood = grp.addPrimitive(matWood, "harvest_crate_slats");
    const mbIron = grp.addPrimitive(matIron, "harvest_crate_brackets");
    const mbFiber = grp.addPrimitive(matFiber, "harvest_crate_rope_burlap");
    const mbCargo = grp.addPrimitive(matPina, "harvest_crate_mini_pinas");

    const cx = 1.95, cz = 3.05;
    const cy = soilHeight(cx, cz) - 0.015;
    const yaw = -0.32;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const toW = (lx, ly, lz) => [
      cx + lx * c + lz * s,
      cy + ly,
      cz - lx * s + lz * c,
    ];
    const addCrateBox = (mb, lx, ly, lz, sx, sy, sz, col, ao = 0.28) => {
      const p = toW(lx, ly, lz);
      mb.addBox(p[0], p[1], p[2], sx, sy, sz, col, { yaw, groundY: cy, aoStrength: ao, uvScale: 1.5 });
    };

    const W = 1.24, D = 0.80, H = 0.68;
    const hw = W * 0.5, hd = D * 0.5;

    // 2 bottom ground skid runners
    for (const sz of [-hd + 0.11, hd - 0.11]) {
      addCrateBox(mbWood, 0, 0.035, sz, W + 0.02, 0.07, 0.09, colWoodDark, 0.38);
    }

    // Slatted bottom floor deck (6 planks w/ gaps)
    for (let i = 0; i < 6; i++) {
      const pz = lerp(-hd + 0.07, hd - 0.07, i / 5);
      addCrateBox(mbWood, 0, 0.085, pz, W - 0.06, 0.03, 0.105, i % 2 === 0 ? colWoodMid : colWoodLight, 0.34);
    }

    // 4 heavy corner vertical posts
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addCrateBox(mbWood, sx * (hw - 0.045), 0.07 + H * 0.5, sz * (hd - 0.045), 0.085, H, 0.085, colWoodDark, 0.30);
      }
    }

    // 3 horizontal side plank slats per face with genuine air gaps
    const slatYs = [0.20, 0.41, 0.62];
    slatYs.forEach((sy, idx) => {
      const col = idx === 1 ? colWoodLight : colWoodMid;
      for (const sz of [-1, 1]) {
        addCrateBox(mbWood, 0, sy, sz * (hd - 0.015), W, 0.155, 0.030, col, 0.24);
      }
      for (const sx of [-1, 1]) {
        addCrateBox(mbWood, sx * (hw - 0.015), sy, 0, 0.030, 0.155, D - 0.02, shadeColor(col, 0.94), 0.24);
      }
    });

    // Rim lip molding frames around top
    for (const sz of [-1, 1]) {
      addCrateBox(mbWood, 0, 0.725, sz * (hd - 0.02), W + 0.03, 0.04, 0.06, colWoodDark, 0.18);
    }
    for (const sx of [-1, 1]) {
      addCrateBox(mbWood, sx * (hw - 0.02), 0.725, 0, 0.06, 0.04, D + 0.03, colWoodDark, 0.18);
    }

    // Corner forged iron strap brackets & rivet heads
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (const by of [0.20, 0.62]) {
          addCrateBox(mbIron, sx * (hw + 0.002), by, sz * (hd - 0.06), 0.012, 0.055, 0.14, colIronDark, 0.15);
          addCrateBox(mbIron, sx * (hw - 0.06), by, sz * (hd + 0.002), 0.14, 0.055, 0.012, colIronDark, 0.15);
          const rp = toW(sx * (hw + 0.01), by, sz * (hd - 0.08));
          mbIron.addSphere(rp[0], rp[1], rp[2], 0.012, 0.012, 0.012, 4, 6, shadeColor(colSteel, 0.7));
        }
      }
    }

    // Braided hemp rope carry handles on both ends
    for (const sx of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const lz = lerp(-0.18, 0.18, t);
        const drop = Math.sin(t * Math.PI) * 0.13;
        pts.push(toW(sx * (hw + 0.02 + Math.sin(t * Math.PI) * 0.05), 0.56 - drop, lz));
      }
      mbFiber.addTube(pts, 0.018, 6, colRope, { groundY: cy, aoStrength: 0.22 });
    }

    // Cargo inside crate: 2 trimmed mini pinas + coiled hemp rope + burlap drape
    const mp1 = toW(-0.26, 0.34, -0.02);
    const mp2 = toW(0.28, 0.32, 0.06);
    addTrimmedPina(mbCargo, mp1[0], mp1[1], mp1[2], 0.24, 0.22, 0.23, 0.7, 0.2, 1101, colPinaBase, colPinaGroove, colPinaEdge);
    addTrimmedPina(mbCargo, mp2[0], mp2[1], mp2[2], 0.22, 0.20, 0.22, 1.9, -0.2, 1102, colPinaBase, colPinaGroove, colPinaEdge);

    // Coiled harvest rope leaning on ground beside crate corner
    const ropePts = [];
    const rxC = 1.05, rzC = 3.52;
    const ryC = soilHeight(rxC, rzC) + 0.02;
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const a = t * TAU * 3.0;
      const r = 0.14 + t * 0.08;
      ropePts.push([rxC + r * Math.cos(a), ryC + 0.025 + t * 0.09, rzC + r * Math.sin(a)]);
    }
    mbFiber.addTube(ropePts, 0.022, 6, colRope, { groundY: ryC, aoStrength: 0.26 });

    // Woven burlap cloth folded softly over front lip
    for (let i = 0; i < 4; i++) {
      const lx = 0.02 + (i - 1.5) * 0.075;
      addCrateBox(mbFiber, lx, 0.75, hd - 0.01, 0.08, 0.03, 0.18, shadeColor(colBurlap, 0.94 + (i % 2) * 0.08), 0.16);
      addCrateBox(mbFiber, lx, 0.62, hd + 0.02, 0.08, 0.26, 0.025, shadeColor(colBurlap, 0.90 + (i % 2) * 0.08), 0.20);
    }

    childNodes.push(scene.addNode({ name: "Rustic_Wooden_Harvest_Crate", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Weathered_Field_Marker (Carved stone stela + bronze UNESCO relief plaque)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Weathered_Field_Marker");
    const mbStone = grp.addPrimitive(matCantera, "marker_carved_cantera");
    const mbBronze = grp.addPrimitive(matBronze, "marker_bronze_plaque");
    const mbCairn = grp.addPrimitive(matBasalt, "marker_cairn_stones");

    const mx = 4.25, mz = 3.25;
    const my = soilHeight(mx, mz) - 0.03;
    const yaw = -0.38;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const toW = (lx, ly, lz) => [
      mx + lx * c + lz * s,
      my + ly,
      mz - lx * s + lz * c,
    ];

    // Stepped chamfered stone plinth base
    const p1 = toW(0, 0.14, 0);
    mbStone.addBox(p1[0], p1[1], p1[2], 0.96, 0.28, 0.72, colBasaltHigh, { yaw, groundY: my, aoStrength: 0.36 });
    const p2 = toW(0, 0.38, 0);
    mbStone.addBox(p2[0], p2[1], p2[2], 0.78, 0.20, 0.56, colCanteraBase, { yaw, groundY: my, aoStrength: 0.30 });

    // Tapered monolithic carved stone obelisk shaft
    mbStone.addLathe(
      mx, my + 0.48, mz,
      [
        [0.36, 0.00],
        [0.34, 0.92],
        [0.39, 0.98],
        [0.41, 1.06],
        [0.24, 1.18],
        [0.05, 1.28],
        [0.00, 1.30],
      ],
      4,
      colCanteraTop,
      { phase: yaw + Math.PI * 0.25, groundY: my, aoStrength: 0.24 }
    );

    // Subtle lichen-weathered stone band near upper shoulder
    const capB = toW(0, 1.48, 0);
    mbStone.addBox(capB[0], capB[1], capB[2], 0.58, 0.08, 0.58, shadeColor(colCanteraTop, 0.94), { yaw, groundY: my, aoStrength: 0.20 });

    // Bronze heritage plaque mounted cleanly on front face (+Z in local frame)
    const plaque = toW(0, 0.96, 0.255);
    mbBronze.addBox(plaque[0], plaque[1], plaque[2], 0.38, 0.52, 0.036, colBronzeDark, { yaw, groundY: my, aoStrength: 0.16 });
    // Raised bevel bronze frame bars
    for (const fy of [-0.24, 0.24]) {
      const bar = toW(0, 0.96 + fy, 0.278);
      mbBronze.addBox(bar[0], bar[1], bar[2], 0.38, 0.025, 0.02, colBronzeWarm, { yaw, aoStrength: 0.10 });
    }
    for (const fx of [-0.175, 0.175]) {
      const bar = toW(fx, 0.96, 0.278);
      mbBronze.addBox(bar[0], bar[1], bar[2], 0.025, 0.48, 0.02, colBronzeWarm, { yaw, aoStrength: 0.10 });
    }
    // Embossed bronze agave rosette emblem + inscription relief bars
    for (let k = -2; k <= 2; k++) {
      const a = k * 0.34;
      const emb = toW(Math.sin(a) * 0.075, 1.07 + Math.cos(a) * 0.045, 0.28);
      mbBronze.addBox(emb[0], emb[1], emb[2], 0.024, 0.12, 0.018, colBronzeWarm, { yaw: yaw + a * 0.4, aoStrength: 0.08 });
    }
    for (let ln = 0; ln < 3; ln++) {
      const rowP = toW(0, 0.87 - ln * 0.055, 0.28);
      mbBronze.addBox(rowP[0], rowP[1], rowP[2], 0.24 - ln * 0.04, 0.018, 0.014, colBronzeWarm, { yaw, aoStrength: 0.08 });
    }

    // Small boundary cairn stone cluster hugging marker plinth base
    const cairnOffsets = [
      [-0.58, 0.22, 0.14],
      [-0.52, -0.26, 0.12],
      [0.56, 0.18, 0.15],
      [0.50, -0.24, 0.11],
      [0.10, 0.46, 0.10],
    ];
    cairnOffsets.forEach(([ox, oz, rad], idx) => {
      const wp = toW(ox, 0.0, oz);
      addFacetedRock(
        mbCairn, wp[0], my + rad * 0.52, wp[2],
        rad * 1.2, rad * 0.72, rad,
        idx * 1.3, 8800 + idx,
        colBasaltLow, colBasaltHigh, 6, 3
      );
    });

    childNodes.push(scene.addNode({ name: "Weathered_Field_Marker", mesh: grp.index }));
  }

  // Root node tying all sculpted assemblies cleanly together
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
    builderScript: "build_P10.mjs",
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

buildAgaveLandscape();
