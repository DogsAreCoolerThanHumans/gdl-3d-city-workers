#!/usr/bin/env node
/**
 * Wave-8 Props Shard Builder: P50
 * Kit Escenario Callejero Amplis Guitarras y Luces Calidas (Guadalajara)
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
const SHARD_ID = "P50";
const BUILDER_NAME = "build_P50.mjs";
const AUTHOR_ALIAS = "agyr";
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

function xformLocal(origin, yaw, lx, ly, lz) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [
    origin[0] + lx * c + lz * s,
    origin[1] + ly,
    origin[2] - lx * s + lz * c,
  ];
}

function addRod(pool, p0, p1, r0, r1, segs, rgba, opts = {}) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const mb = pool.get((segs + 1) * 2 + 8);
  const ux = dx / len, uy = dy / len, uz = dz / len;
  // Choose a perpendicular reference vector
  let rx = 0, ry = 1, rz = 0;
  if (Math.abs(uy) > 0.9) {
    rx = 1; ry = 0; rz = 0;
  }
  // b1 = normalize(u x r)
  let bx = uy * rz - uz * ry;
  let by = uz * rx - ux * rz;
  let bz = ux * ry - uy * rx;
  const bl = Math.hypot(bx, by, bz) || 1;
  bx /= bl; by /= bl; bz /= bl;
  // b2 = u x b1
  const cx = uy * bz - uz * by;
  const cy = uz * bx - ux * bz;
  const cz = ux * by - uy * bx;

  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.28;
  const start0 = mb.vertexCount;
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = bx * ca + cx * sa;
    const ny = by * ca + cy * sa;
    const nz = bz * ca + cz * sa;
    const u = i / segs;

    const x0 = p0[0] + nx * r0;
    const y0 = p0[1] + ny * r0;
    const z0 = p0[2] + nz * r0;
    const h0 = Math.max(0, y0 - groundY);
    const f0 = (1 - aoStr) + aoStr * (1 - Math.exp(-h0 / 3.0));
    mb.addVertex(x0, y0, z0, nx, ny, nz, u, 0, shadeColor(rgba, clamp(f0 * (ny > 0.4 ? 1.03 : 0.92), 0.35, 1.05)));

    const x1 = p1[0] + nx * r1;
    const y1 = p1[1] + ny * r1;
    const z1 = p1[2] + nz * r1;
    const h1 = Math.max(0, y1 - groundY);
    const f1 = (1 - aoStr) + aoStr * (1 - Math.exp(-h1 / 3.0));
    mb.addVertex(x1, y1, z1, nx, ny, nz, u, len, shadeColor(rgba, clamp(f1 * (ny > 0.4 ? 1.03 : 0.92), 0.35, 1.05)));
  }
  for (let i = 0; i < segs; i++) {
    const a = start0 + i * 2;
    const b = a + 1;
    const c = a + 3;
    const d = a + 2;
    mb.addQuad(a, b, c, d);
  }
}

function addLocalBox(pool, origin, yaw, lx, ly, lz, sx, sy, sz, rgba, opts = {}) {
  const mb = pool.get(40);
  const p = xformLocal(origin, yaw, lx, ly, lz);
  mb.addBox(p[0], p[1], p[2], sx, sy, sz, rgba, { ...opts, yaw });
}

function addLocalCyl(pool, origin, yaw, lx, ly, lz, rBot, rTop, h, segs, rgba, opts = {}) {
  const mb = pool.get((segs + 1) * 4 + 16);
  const p = xformLocal(origin, yaw, lx, ly, lz);
  mb.addCylinder(p[0], p[1], p[2], rBot, rTop, h, segs, rgba, opts);
}

function addLocalRod(pool, origin, yaw, l0, l1, r0, r1, segs, rgba, opts = {}) {
  const p0 = xformLocal(origin, yaw, l0[0], l0[1], l0[2]);
  const p1 = xformLocal(origin, yaw, l1[0], l1[1], l1[2]);
  addRod(pool, p0, p1, r0, r1, segs, rgba, opts);
}

function addCatenaryTube(pool, p0, p1, sag, radius, steps, segs, rgba, opts = {}) {
  let prev = p0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = p0[0] + (p1[0] - p0[0]) * t;
    const z = p0[2] + (p1[2] - p0[2]) * t;
    const baseY = p0[1] + (p1[1] - p0[1]) * t;
    const y = baseY - sag * 4 * t * (1 - t);
    const cur = [x, y, z];
    addRod(pool, prev, cur, radius, radius, segs, rgba, opts);
    prev = cur;
  }
}

function addTrussSpan(pool, p0, p1, size, bays, chordR, braceR, segs, rgba) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const ux = dx / len, uy = dy / len, uz = dz / len;
  let rx = 0, ry = 1, rz = 0;
  if (Math.abs(uy) > 0.85) {
    rx = 1; ry = 0; rz = 0;
  }
  let bx = uy * rz - uz * ry;
  let by = uz * rx - ux * rz;
  let bz = ux * ry - uy * rx;
  const bl = Math.hypot(bx, by, bz) || 1;
  bx /= bl; by /= bl; bz /= bl;
  const cx = uy * bz - uz * by;
  const cy = uz * bx - ux * bz;
  const cz = ux * by - uy * bx;

  const hs = size * 0.5;
  const corners = [
    [-hs, -hs],
    [hs, -hs],
    [hs, hs],
    [-hs, hs],
  ];
  const ptAt = (t, ox, oy) => [
    p0[0] + dx * t + bx * ox + cx * oy,
    p0[1] + dy * t + by * ox + cy * oy,
    p0[2] + dz * t + bz * ox + cz * oy,
  ];

  // 4 main chord tubes
  for (const [ox, oy] of corners) {
    addRod(pool, ptAt(0, ox, oy), ptAt(1, ox, oy), chordR, chordR, segs, rgba, { aoStrength: 0.22 });
  }
  // Cross rings and diagonal lacing
  for (let i = 0; i <= bays; i++) {
    const t = i / bays;
    for (let k = 0; k < 4; k++) {
      const [ax, ay] = corners[k];
      const [nx, ny] = corners[(k + 1) % 4];
      addRod(pool, ptAt(t, ax, ay), ptAt(t, nx, ny), braceR, braceR, 5, shadeColor(rgba, 0.94), { aoStrength: 0.22 });
    }
    if (i < bays) {
      const tNext = (i + 1) / bays;
      for (let k = 0; k < 4; k++) {
        const [ax, ay] = corners[k];
        const [nx, ny] = corners[(k + 1) % 4];
        const flip = (i + k) % 2 === 0;
        addRod(
          pool,
          ptAt(flip ? t : tNext, ax, ay),
          ptAt(flip ? tNext : t, nx, ny),
          braceR * 0.85,
          braceR * 0.85,
          4,
          shadeColor(rgba, 0.9),
          { aoStrength: 0.22 }
        );
      }
    }
  }
}

function addBeveledPlinth(pool, cx, cz, sx, sy, sz, rgba, opts = {}) {
  const bevel = Math.min(opts.bevel ?? 0.04, sy * 0.35, sx * 0.1, sz * 0.1);
  const bodyH = Math.max(0.02, sy - bevel);
  const mb = pool.get(64);
  mb.addBox(cx, bodyH * 0.5, cz, sx, bodyH, sz, rgba, { groundY: 0, aoStrength: 0.34, uvScale: 0.5 });
  mb.addBox(cx, bodyH + bevel * 0.5, cz, sx - bevel * 1.4, bevel, sz - bevel * 1.4, shadeColor(rgba, 1.04), {
    groundY: 0,
    aoStrength: 0.26,
    uvScale: 0.5,
  });
}

function addTripodStand(poolIron, poolAlum, origin, yaw, topY, spreadR, tubeR, ironCol, alumCol) {
  const hubY = origin[1] + Math.min(0.46, (topY - origin[1]) * 0.36);
  const feetY = origin[1] + 0.015;
  for (let i = 0; i < 3; i++) {
    const a = yaw + (TAU * i) / 3 + Math.PI / 6;
    const fx = origin[0] + Math.cos(a) * spreadR;
    const fz = origin[2] + Math.sin(a) * spreadR;
    addRod(poolIron, [fx, feetY, fz], [origin[0], hubY, origin[2]], tubeR * 0.88, tubeR * 0.88, 6, ironCol);
    // Strut brace
    const midX = origin[0] + Math.cos(a) * spreadR * 0.54;
    const midZ = origin[2] + Math.sin(a) * spreadR * 0.54;
    const midY = feetY + (hubY - feetY) * 0.46;
    addRod(poolIron, [origin[0], origin[1] + 0.14, origin[2]], [midX, midY, midZ], tubeR * 0.58, tubeR * 0.58, 5, ironCol);
    // Rubber foot cap
    const mb = poolIron.get(32);
    mb.addCylinder(fx, origin[1], fz, tubeR * 1.65, tubeR * 1.35, 0.03, 7, shadeColor(ironCol, 0.72));
  }
  // Center telescoping mast
  addRod(poolAlum, [origin[0], origin[1] + 0.08, origin[2]], [origin[0], topY, origin[2]], tubeR * 1.15, tubeR * 0.92, 8, alumCol);
  // Collars
  const mbC = poolIron.get(64);
  mbC.addCylinder(origin[0], hubY - 0.04, origin[2], tubeR * 1.9, tubeR * 1.9, 0.08, 8, ironCol);
  mbC.addCylinder(origin[0], origin[1] + 0.11, origin[2], tubeR * 1.75, tubeR * 1.75, 0.06, 8, ironCol);
}

function addSpeakerCabinet(pools, origin, yaw, w, h, d, rows, cols, isTweed = false) {
  const { tolex, cream, brass, iron, amber } = pools;
  const bodyCol = isTweed ? hexToLinear("#C99E67") : hexToLinear("#4A4845");
  const grillCol = isTweed ? hexToLinear("#E3D2B4") : hexToLinear("#3B3936");
  const coneCol = hexToLinear("#2C2A28");
  const brassCol = hexToLinear("#D8914E");
  const ironCol = hexToLinear("#35312E");

  // Rubber feet
  for (const fx of [-w * 0.4, w * 0.4]) {
    for (const fz of [-d * 0.34, d * 0.34]) {
      addLocalCyl(iron, origin, yaw, fx, 0, fz, 0.032, 0.026, 0.03, 7, ironCol);
    }
  }
  // Main enclosure
  addLocalBox(tolex, origin, yaw, 0, 0.03 + h * 0.5, 0, w, h, d, bodyCol, { groundY: 0.48 });
  // Front bezel framing
  const frameT = 0.04;
  addLocalBox(tolex, origin, yaw, -w * 0.5 + frameT * 0.5, 0.03 + h * 0.5, d * 0.5 + 0.015, frameT, h, 0.03, shadeColor(bodyCol, 0.92));
  addLocalBox(tolex, origin, yaw, w * 0.5 - frameT * 0.5, 0.03 + h * 0.5, d * 0.5 + 0.015, frameT, h, 0.03, shadeColor(bodyCol, 0.92));
  addLocalBox(tolex, origin, yaw, 0, 0.03 + frameT * 0.5, d * 0.5 + 0.015, w, frameT, 0.03, shadeColor(bodyCol, 0.92));
  addLocalBox(tolex, origin, yaw, 0, 0.03 + h - frameT * 0.5, d * 0.5 + 0.015, w, frameT, 0.03, shadeColor(bodyCol, 0.92));

  // Brass piping & corner protectors
  for (const cx of [-w * 0.5, w * 0.5]) {
    for (const cy of [0.03, 0.03 + h]) {
      for (const cz of [-d * 0.5, d * 0.5]) {
        addLocalBox(brass, origin, yaw, cx * 0.99, cy + (cy < 0.2 ? 0.03 : -0.03), cz * 0.99, 0.065, 0.065, 0.065, brassCol);
      }
    }
  }
  // Recessed grill panel
  addLocalBox(cream, origin, yaw, 0, 0.03 + h * 0.5, d * 0.5 - 0.01, w - 0.08, h - 0.08, 0.025, grillCol);

  // Horizontal grille ribs
  const ribCount = Math.max(5, Math.round(h * 14));
  for (let i = 0; i < ribCount; i++) {
    const ry = 0.08 + ((h - 0.1) * i) / (ribCount - 1);
    addLocalBox(cream, origin, yaw, 0, ry, d * 0.5 + 0.008, w - 0.1, 0.009, 0.008, shadeColor(grillCol, 1.12));
  }

  // Speaker cone rings behind grille
  const cellW = (w - 0.16) / cols;
  const cellH = (h - 0.16) / rows;
  const coneR = Math.min(cellW, cellH) * 0.38;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sx = -w * 0.5 + 0.08 + cellW * (c + 0.5);
      const sy = 0.03 + 0.08 + cellH * (r + 0.5);
      addLocalRod(iron, origin, yaw, [sx, sy, d * 0.5 - 0.005], [sx, sy, d * 0.5 + 0.016], coneR, coneR * 0.9, 14, coneCol);
      addLocalRod(brass, origin, yaw, [sx, sy, d * 0.5 + 0.01], [sx, sy, d * 0.5 + 0.022], coneR * 0.32, coneR * 0.14, 10, shadeColor(brassCol, 0.85));
    }
  }
  // Emblem badge
  addLocalBox(brass, origin, yaw, 0, 0.03 + h * 0.82, d * 0.5 + 0.025, Math.min(0.24, w * 0.34), 0.048, 0.014, brassCol);

  // Side recessed carry handles
  for (const side of [-1, 1]) {
    addLocalBox(iron, origin, yaw, side * (w * 0.5 + 0.014), 0.03 + h * 0.55, 0, 0.028, 0.12, 0.18, ironCol);
    addLocalRod(brass, origin, yaw, [side * (w * 0.5 + 0.032), 0.03 + h * 0.51, -0.05], [side * (w * 0.5 + 0.032), 0.03 + h * 0.59, -0.05], 0.012, 0.012, 6, ironCol);
    addLocalRod(brass, origin, yaw, [side * (w * 0.5 + 0.032), 0.03 + h * 0.51, 0.05], [side * (w * 0.5 + 0.032), 0.03 + h * 0.59, 0.05], 0.012, 0.012, 6, ironCol);
  }
  // Subtle warm top indicator if small combo
  if (amber && rows === 1 && cols <= 2) {
    addLocalBox(amber, origin, yaw, w * 0.32, 0.03 + h - 0.06, d * 0.5 + 0.026, 0.026, 0.026, 0.018, hexToLinear("#FFB74D"));
  }
}

function addAmpHead(pools, origin, yaw, w, h, d, isTweed = false) {
  const { tolex, brass, iron, amber, ivory } = pools;
  const bodyCol = isTweed ? hexToLinear("#BD8F58") : hexToLinear("#3F3D3A");
  const brassCol = hexToLinear("#D8914E");
  const ivoryCol = hexToLinear("#F2EFE9");
  const ironCol = hexToLinear("#2E2B28");

  // Chassis box
  addLocalBox(tolex, origin, yaw, 0, h * 0.5, 0, w, h, d, bodyCol);
  // Top leather carry strap
  addLocalRod(iron, origin, yaw, [-0.14, h + 0.008, 0], [-0.12, h + 0.042, 0], 0.014, 0.014, 6, hexToLinear("#5C3D2E"));
  addLocalRod(iron, origin, yaw, [-0.12, h + 0.042, 0], [0.12, h + 0.042, 0], 0.016, 0.016, 6, hexToLinear("#5C3D2E"));
  addLocalRod(iron, origin, yaw, [0.12, h + 0.042, 0], [0.14, h + 0.008, 0], 0.014, 0.014, 6, hexToLinear("#5C3D2E"));

  // Control faceplate (lower strip)
  addLocalBox(brass, origin, yaw, 0, h * 0.28, d * 0.5 + 0.012, w - 0.05, h * 0.34, 0.022, brassCol);
  // Upper louvered vent panel
  addLocalBox(iron, origin, yaw, 0, h * 0.72, d * 0.5 + 0.008, w - 0.08, h * 0.36, 0.018, ironCol);
  for (let i = 0; i < 4; i++) {
    addLocalBox(brass, origin, yaw, 0, h * 0.58 + i * (h * 0.085), d * 0.5 + 0.018, w - 0.14, 0.01, 0.01, shadeColor(brassCol, 0.92));
  }

  // Row of chicken-head / speed knobs
  const nKnobs = Math.max(5, Math.round(w * 11));
  for (let i = 0; i < nKnobs; i++) {
    const kx = -w * 0.34 + ((w * 0.62) * i) / (nKnobs - 1);
    addLocalRod(ivory, origin, yaw, [kx, h * 0.28, d * 0.5 + 0.02], [kx, h * 0.28, d * 0.5 + 0.05], 0.018, 0.014, 8, ivoryCol);
  }
  // Toggle switches
  for (const sx of [w * 0.33, w * 0.38]) {
    addLocalRod(brass, origin, yaw, [sx, h * 0.28, d * 0.5 + 0.02], [sx, h * 0.29, d * 0.5 + 0.052], 0.006, 0.004, 6, ivoryCol);
  }
  // Warm amber jewel pilot lamp
  addLocalRod(amber, origin, yaw, [w * 0.43, h * 0.28, d * 0.5 + 0.02], [w * 0.43, h * 0.28, d * 0.5 + 0.044], 0.016, 0.011, 10, hexToLinear("#FF8F00"));
}

function addGuitarOnStand(pools, origin, yaw, style = "electric", bodyHex = "#B86B43") {
  const { wood, ivory, brass, iron, cream } = pools;
  const bodyCol = hexToLinear(bodyHex);
  const neckCol = hexToLinear("#D6B688");
  const darkCol = hexToLinear("#382C26");
  const brassCol = hexToLinear("#D8914E");
  const ironCol = hexToLinear("#363330");
  const creamCol = hexToLinear("#F2EFE9");

  // A-frame stand resting at origin.y
  for (const sx of [-0.14, 0.14]) {
    addLocalRod(iron, origin, yaw, [sx, 0.01, 0.16], [0, 0.44, -0.05], 0.011, 0.011, 6, ironCol);
    addLocalRod(iron, origin, yaw, [sx, 0.01, -0.22], [0, 0.44, -0.05], 0.011, 0.011, 6, ironCol);
    // Cradle arm
    addLocalRod(iron, origin, yaw, [sx * 0.9, 0.16, 0.09], [sx * 0.9, 0.18, 0.21], 0.012, 0.012, 6, ironCol);
    // Rubber foot
    addLocalCyl(iron, origin, yaw, sx, 0, 0.16, 0.018, 0.016, 0.022, 6, shadeColor(ironCol, 0.72));
    addLocalCyl(iron, origin, yaw, sx, 0, -0.22, 0.018, 0.016, 0.022, 6, shadeColor(ironCol, 0.72));
  }
  addLocalRod(iron, origin, yaw, [-0.14, 0.16, 0.09], [0.14, 0.16, 0.09], 0.011, 0.011, 6, ironCol);

  // Guitar body tilted back slightly on stand
  const gOrig = xformLocal(origin, yaw, 0, 0.28, 0.09);
  const thick = style === "acoustic" ? 0.105 : style === "hollow" ? 0.078 : 0.048;

  // Lower bout & upper bout sculpted silhouette
  addLocalRod(wood, gOrig, yaw, [0, 0.08, 0], [0, 0.08, -thick], style === "acoustic" ? 0.20 : 0.175, style === "acoustic" ? 0.195 : 0.17, 16, bodyCol);
  addLocalRod(wood, gOrig, yaw, [0, 0.26, 0], [0, 0.26, -thick], style === "acoustic" ? 0.145 : 0.132, style === "acoustic" ? 0.14 : 0.128, 14, bodyCol);
  addLocalBox(wood, gOrig, yaw, 0, 0.18, -thick * 0.5, style === "acoustic" ? 0.22 : 0.19, 0.14, thick, bodyCol);

  // Electric cutaway horns
  if (style === "electric" || style === "bass") {
    addLocalRod(wood, gOrig, yaw, [-0.095, 0.31, -thick * 0.5], [-0.115, 0.41, -thick * 0.5], 0.042, 0.022, 8, bodyCol);
    addLocalRod(wood, gOrig, yaw, [0.095, 0.30, -thick * 0.5], [0.11, 0.38, -thick * 0.5], 0.036, 0.020, 8, bodyCol);
  }

  // Pickguard / soundhole / pickups
  if (style === "acoustic") {
    addLocalRod(iron, gOrig, yaw, [0, 0.24, 0.002], [0, 0.24, 0.008], 0.056, 0.056, 14, darkCol);
    addLocalRod(brass, gOrig, yaw, [0, 0.24, 0.001], [0, 0.24, 0.006], 0.072, 0.068, 16, brassCol);
    addLocalBox(wood, gOrig, yaw, 0, 0.10, 0.01, 0.14, 0.028, 0.016, darkCol);
  } else {
    addLocalRod(cream, gOrig, yaw, [0.02, 0.17, 0.002], [0.02, 0.17, 0.009], 0.10, 0.10, 12, creamCol);
    for (const py of [0.12, 0.21, 0.29]) {
      addLocalBox(iron, gOrig, yaw, 0, py, 0.012, 0.088, 0.022, 0.014, style === "hollow" ? brassCol : darkCol);
    }
    // Bridge & knobs
    addLocalBox(brass, gOrig, yaw, 0, 0.06, 0.012, 0.095, 0.032, 0.014, brassCol);
    for (let k = 0; k < 3; k++) {
      addLocalRod(ivory, gOrig, yaw, [0.095 + k * 0.008, 0.05 + k * 0.042, 0.006], [0.095 + k * 0.008, 0.05 + k * 0.042, 0.024], 0.012, 0.010, 8, creamCol);
    }
  }

  // Neck + fretboard + headstock
  const neckLen = style === "bass" ? 0.62 : 0.46;
  addLocalBox(wood, gOrig, yaw, 0, 0.34 + neckLen * 0.5, -0.012, 0.048, neckLen, 0.026, neckCol);
  addLocalBox(iron, gOrig, yaw, 0, 0.34 + neckLen * 0.5, 0.004, 0.046, neckLen, 0.008, darkCol);
  // Fret wires
  const nFrets = style === "bass" ? 12 : 10;
  for (let f = 1; f <= nFrets; f++) {
    const fy = 0.35 + (neckLen * 0.94 * f) / nFrets;
    addLocalBox(brass, gOrig, yaw, 0, fy, 0.01, 0.044, 0.003, 0.003, brassCol);
  }
  // Headstock + tuners
  const hsY = 0.34 + neckLen + 0.065;
  addLocalBox(wood, gOrig, yaw, 0.012, hsY, -0.018, 0.072, 0.14, 0.022, bodyCol);
  const sideCount = style === "acoustic" || style === "hollow" ? 3 : 6;
  for (let t = 0; t < sideCount; t++) {
    if (sideCount === 6) {
      addLocalRod(brass, gOrig, yaw, [-0.032, hsY - 0.045 + t * 0.021, -0.016], [-0.052, hsY - 0.045 + t * 0.021, -0.016], 0.007, 0.006, 6, brassCol);
    } else {
      for (const s of [-1, 1]) {
        addLocalRod(brass, gOrig, yaw, [s * 0.038, hsY - 0.03 + t * 0.03, -0.016], [s * 0.056, hsY - 0.03 + t * 0.03, -0.016], 0.007, 0.006, 6, brassCol);
      }
    }
  }
  // Strings (3 visible bright brass lines)
  for (const sx of [-0.014, 0, 0.014]) {
    addLocalRod(brass, gOrig, yaw, [sx, 0.07, 0.016], [sx, hsY - 0.04, 0.008], 0.0022, 0.0022, 4, shadeColor(brassCol, 1.15));
  }
}

function addWedgeMonitor(pools, origin, yaw) {
  const { tolex, iron, brass, amber } = pools;
  const bodyCol = hexToLinear("#4A4845");
  const grillCol = hexToLinear("#33312E");
  const brassCol = hexToLinear("#D8914E");

  // Wedge profile extruded across width
  const hw = 0.29;
  const mb = tolex.get(64);
  const v = (lx, ly, lz) => xformLocal(origin, yaw, lx, ly, lz);
  const blL = v(-hw, 0, -0.22), brL = v(hw, 0, -0.22);
  const flL = v(-hw, 0, 0.22), frL = v(hw, 0, 0.22);
  const btlL = v(-hw, 0.34, -0.18), btrL = v(hw, 0.34, -0.18);
  const ftlL = v(-hw, 0.08, 0.22), ftrL = v(hw, 0.08, 0.22);
  mb.addFlatQuad(flL, frL, ftrL, ftlL, bodyCol, { groundY: 0.48 }); // front lip
  mb.addFlatQuad(brL, blL, btlL, btrL, shadeColor(bodyCol, 0.88), { groundY: 0.48 }); // back
  mb.addFlatQuad(ftlL, ftrL, btrL, btlL, shadeColor(bodyCol, 0.94), { groundY: 0.48 }); // angled baffle
  mb.addFlatQuad(frL, brL, btrL, ftrL, bodyCol, { groundY: 0.48 }); // +X
  mb.addFlatQuad(blL, flL, ftlL, btlL, bodyCol, { groundY: 0.48 }); // -X
  mb.addFlatQuad(blL, brL, frL, flL, shadeColor(bodyCol, 0.65), { groundY: 0.48 }); // bottom

  // Slanted grille frame ribs & cone
  for (let i = 0; i < 6; i++) {
    const t = 0.14 + (0.72 * i) / 5;
    const gz = 0.22 + (-0.18 - 0.22) * t + 0.015;
    const gy = 0.08 + (0.34 - 0.08) * t + 0.018;
    addLocalBox(iron, origin, yaw, 0, gy, gz, 0.50, 0.012, 0.012, grillCol);
  }
  addLocalRod(brass, origin, yaw, [-0.1, 0.20, 0.04], [-0.1, 0.23, 0.06], 0.11, 0.095, 12, shadeColor(brassCol, 0.72));
  addLocalRod(iron, origin, yaw, [0.15, 0.20, 0.04], [0.15, 0.23, 0.06], 0.055, 0.042, 10, grillCol);
  addLocalBox(amber, origin, yaw, 0.22, 0.045, 0.225, 0.022, 0.014, 0.012, hexToLinear("#FF8F00"));
}

function addParCan(poolBody, poolLens, mountPos, targetPos, radius, bodyCol, lensCol) {
  const dx = targetPos[0] - mountPos[0];
  const dy = targetPos[1] - mountPos[1];
  const dz = targetPos[2] - mountPos[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  const ux = dx / len, uy = dy / len, uz = dz / len;
  const backPos = [mountPos[0] - ux * 0.14, mountPos[1] - uy * 0.14, mountPos[2] - uz * 0.14];
  const frontPos = [mountPos[0] + ux * 0.18, mountPos[1] + uy * 0.18, mountPos[2] + uz * 0.18];
  const lensPos = [mountPos[0] + ux * 0.195, mountPos[1] + uy * 0.195, mountPos[2] + uz * 0.195];

  // Clamp & yoke
  addRod(poolBody, [mountPos[0], mountPos[1] + 0.18, mountPos[2]], [mountPos[0], mountPos[1] + 0.02, mountPos[2]], 0.018, 0.018, 6, bodyCol);
  addRod(poolBody, [mountPos[0] - radius - 0.025, mountPos[1] + 0.1, mountPos[2]], [mountPos[0] + radius + 0.025, mountPos[1] + 0.1, mountPos[2]], 0.012, 0.012, 6, bodyCol);
  // Can barrel
  addRod(poolBody, backPos, frontPos, radius * 0.82, radius, 12, bodyCol);
  // Rear heat sink cap
  addRod(poolBody, [backPos[0] - ux * 0.03, backPos[1] - uy * 0.03, backPos[2] - uz * 0.03], backPos, radius * 0.52, radius * 0.82, 10, shadeColor(bodyCol, 0.82));
  // Emissive warm lens
  addRod(poolLens, frontPos, lensPos, radius * 0.82, radius * 0.78, 12, lensCol);
}

function buildScene() {
  const entry = loadQueueEntry(SHARD_ID);
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const scene = new GltfSceneBuilder(`GDL_${entry.id}_StreetStage`);

  // Materials — strictly warm Zero-Blue OLED palette
  const mConcrete = scene.addMaterial("cantera_concrete", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mWood = scene.addMaterial("stage_timber", { roughnessFactor: 0.70, metallicFactor: 0.04 });
  const mCanvas = scene.addMaterial("canvas_cream", { roughnessFactor: 0.90, metallicFactor: 0.0, doubleSided: true });
  const mTolex = scene.addMaterial("charcoal_tolex", { roughnessFactor: 0.66, metallicFactor: 0.10 });
  const mAlum = scene.addMaterial("brushed_aluminum_truss", { roughnessFactor: 0.28, metallicFactor: 0.86 });
  const mBrass = scene.addMaterial("aged_brass", { roughnessFactor: 0.26, metallicFactor: 0.88 });
  const mIron = scene.addMaterial("warm_iron", { roughnessFactor: 0.52, metallicFactor: 0.72 });
  const mGreen = scene.addMaterial("botanical_green", { roughnessFactor: 0.78, metallicFactor: 0.02 });
  const mAmber = scene.addMaterial("emissive_amber", {
    roughnessFactor: 0.20,
    metallicFactor: 0.05,
    emissiveFactor: [1.0, 0.60, 0.14],
  });
  const mOrange = scene.addMaterial("emissive_orange", {
    roughnessFactor: 0.24,
    metallicFactor: 0.05,
    emissiveFactor: [0.95, 0.35, 0.04],
  });
  const mIvory = scene.addMaterial("ivory_detail", { roughnessFactor: 0.45, metallicFactor: 0.04 });

  // Palette colors
  const cCream = hexToLinear("#E8DEC8");
  const cSand = hexToLinear("#D6C5AA");
  const cTerra = hexToLinear("#B86B43");
  const cIvory = hexToLinear("#F2EFE9");
  const cCharcoal = hexToLinear("#4A4845");
  const cGreen = hexToLinear("#2D6A4F");
  const cBrass = hexToLinear("#D8914E");
  const cAmber = hexToLinear("#FFB74D");
  const cOrange = hexToLinear("#FF6B00");
  const cAlum = hexToLinear("#D8D0C2");
  const cIron = hexToLinear("#383430");
  const cDarkWood = hexToLinear("#7E492D");

  // Create one mesh group per non-root required part
  const groups = {};
  const partNames = entry.requiredParts.filter((p) => p !== rootName);
  for (const name of partNames) {
    groups[name] = scene.createMeshGroup(name);
  }

  const makePools = (partName) => {
    const g = groups[partName];
    const canvasPool = createPrimPool(g, mCanvas, `${partName}_canv`);
    return {
      concrete: createPrimPool(g, mConcrete, `${partName}_conc`),
      wood: createPrimPool(g, mWood, `${partName}_wood`),
      canvas: canvasPool,
      cream: canvasPool,
      tolex: createPrimPool(g, mTolex, `${partName}_tolex`),
      alum: createPrimPool(g, mAlum, `${partName}_alum`),
      brass: createPrimPool(g, mBrass, `${partName}_brass`),
      iron: createPrimPool(g, mIron, `${partName}_iron`),
      green: createPrimPool(g, mGreen, `${partName}_green`),
      amber: createPrimPool(g, mAmber, `${partName}_amber`),
      orange: createPrimPool(g, mOrange, `${partName}_orange`),
      ivory: createPrimPool(g, mIvory, `${partName}_ivory`),
    };
  };

  // =========================================================================
  // MODULE F: Module_F_Curb_Or_Base_Plinth
  // Raised 0.16m banqueta concrete base plinths + 0.48m modular timber stage deck
  // =========================================================================
  const pF = makePools("Module_F_Curb_Or_Base_Plinth");
  const stageTopY = 0.48;
  const curbY = 0.16;

  // Main rear-centered concrete apron curb (0.16m)
  addBeveledPlinth(pF.concrete, 0, -1.0, 11.4, curbY, 7.6, cSand, { bevel: 0.03 });
  // Side prop station plinths (left & right wings)
  addBeveledPlinth(pF.concrete, -6.1, 3.6, 2.6, curbY, 3.8, cSand, { bevel: 0.03 });
  addBeveledPlinth(pF.concrete, 6.1, 3.6, 2.6, curbY, 3.8, cSand, { bevel: 0.03 });
  // Front cable-ramp & busking apron plinth strip
  addBeveledPlinth(pF.concrete, 0, 5.2, 10.6, curbY * 0.65, 1.8, shadeColor(cSand, 0.94), { bevel: 0.025 });

  // Tactile warm-ochre curb warning tiles along front apron edge
  for (let i = -9; i <= 9; i++) {
    const mb = pF.brass.get(28);
    mb.addBox(i * 0.52, curbY * 0.65 + 0.012, 5.95, 0.42, 0.024, 0.24, cBrass, { groundY: 0, aoStrength: 0.2 });
  }

  // Modular rubber cable ramp channels across front apron
  for (const cx of [-2.4, 2.4]) {
    const mb = pF.iron.get(64);
    mb.addBox(cx, curbY * 0.65 + 0.025, 4.95, 0.44, 0.05, 1.35, cIron);
    for (let s = 0; s < 3; s++) {
      mb.addBox(cx - 0.11 + s * 0.11, curbY * 0.65 + 0.056, 4.95, 0.045, 0.016, 1.30, cOrange);
    }
  }

  // Modular timber stage deck (9.0m x 5.4m, from Y=0.16 to Y=0.48)
  const deckW = 9.0, deckD = 5.4, deckZ = -1.0;
  // Steel structural frame legs & cross-braces
  for (let ix = 0; ix <= 4; ix++) {
    const lx = -deckW * 0.5 + (deckW * ix) / 4;
    for (let iz = 0; iz <= 3; iz++) {
      const lz = deckZ - deckD * 0.5 + (deckD * iz) / 3;
      const mb = pF.iron.get(32);
      mb.addCylinder(lx, curbY, lz, 0.048, 0.048, stageTopY - curbY - 0.05, 8, cIron);
      mb.addCylinder(lx, curbY, lz, 0.09, 0.09, 0.024, 8, shadeColor(cIron, 0.85));
    }
  }
  // Stage perimeter fascia skirt
  {
    const mb = pF.tolex.get(160);
    mb.addBox(0, curbY + 0.14, deckZ + deckD * 0.5 - 0.02, deckW, 0.28, 0.04, cCharcoal);
    mb.addBox(0, curbY + 0.14, deckZ - deckD * 0.5 + 0.02, deckW, 0.28, 0.04, cCharcoal);
    mb.addBox(-deckW * 0.5 + 0.02, curbY + 0.14, deckZ, 0.04, 0.28, deckD, cCharcoal);
    mb.addBox(deckW * 0.5 - 0.02, curbY + 0.14, deckZ, 0.04, 0.28, deckD, cCharcoal);
  }
  // Individual modular deck plank panels with warm seam variation
  const nCols = 6, nRows = 4;
  const panelW = deckW / nCols, panelD = deckD / nRows;
  for (let r = 0; r < nRows; r++) {
    for (let c = 0; c < nCols; c++) {
      const px = -deckW * 0.5 + panelW * (c + 0.5);
      const pz = deckZ - deckD * 0.5 + panelD * (r + 0.5);
      const tint = 0.90 + (((r * 7 + c * 13) % 5) * 0.045);
      const mb = pF.wood.get(40);
      mb.addBox(px, stageTopY - 0.025, pz, panelW - 0.03, 0.05, panelD - 0.03, shadeColor(cTerra, tint), {
        groundY: 0,
        aoStrength: 0.25,
        uvScale: 0.6,
      });
    }
  }
  // Brushed brass edge trim around stage perimeter
  {
    const mb = pF.brass.get(160);
    mb.addBox(0, stageTopY - 0.015, deckZ + deckD * 0.5 + 0.008, deckW + 0.04, 0.035, 0.02, cBrass);
    mb.addBox(0, stageTopY - 0.015, deckZ - deckD * 0.5 - 0.008, deckW + 0.04, 0.035, 0.02, cBrass);
    mb.addBox(-deckW * 0.5 - 0.008, stageTopY - 0.015, deckZ, 0.02, 0.035, deckD + 0.04, cBrass);
    mb.addBox(deckW * 0.5 + 0.008, stageTopY - 0.015, deckZ, 0.02, 0.035, deckD + 0.04, cBrass);
  }
  // Front stepped stage access stairs (centered at Z: 1.7..2.6)
  for (let s = 0; s < 2; s++) {
    const sy = curbY + (s + 1) * 0.11;
    const sz = deckZ + deckD * 0.5 + 0.62 - s * 0.34;
    const mb = pF.wood.get(40);
    mb.addBox(0, curbY + (sy - curbY) * 0.5, sz, 2.2, sy - curbY, 0.34, shadeColor(cTerra, 0.92 + s * 0.06));
    const mbB = pF.brass.get(32);
    mbB.addBox(0, sy + 0.008, sz + 0.16, 2.22, 0.018, 0.026, cBrass);
  }
  // Stair handrails
  for (const sx of [-1.14, 1.14]) {
    addRod(pF.alum, [sx, curbY, deckZ + deckD * 0.5 + 0.78], [sx, curbY + 0.88, deckZ + deckD * 0.5 + 0.78], 0.022, 0.022, 8, cAlum);
    addRod(pF.alum, [sx, stageTopY, deckZ + deckD * 0.5 + 0.02], [sx, stageTopY + 0.88, deckZ + deckD * 0.5 + 0.02], 0.022, 0.022, 8, cAlum);
    addRod(pF.alum, [sx, curbY + 0.88, deckZ + deckD * 0.5 + 0.78], [sx, stageTopY + 0.88, deckZ + deckD * 0.5 + 0.02], 0.026, 0.026, 8, cBrass);
  }

  // =========================================================================
  // MODULE A: Module_A_Primary_Asset
  // Vintage Tube Amplifier Stacks, PA Main Cabinets on Tripods & Hero Guitars
  // =========================================================================
  const pA = makePools("Module_A_Primary_Asset");

  // Left half-stack amp (charcoal tolex + tube head)
  addSpeakerCabinet(pA, [-3.1, stageTopY, -2.55], 0.18, 0.84, 0.82, 0.42, 2, 2, false);
  addAmpHead(pA, [-3.1, stageTopY + 0.85, -2.55], 0.18, 0.78, 0.28, 0.34, false);

  // Right half-stack amp (warm tweed + tube head)
  addSpeakerCabinet(pA, [3.1, stageTopY, -2.55], -0.18, 0.84, 0.82, 0.42, 2, 2, true);
  addAmpHead(pA, [3.1, stageTopY + 0.85, -2.55], -0.18, 0.78, 0.28, 0.34, true);

  // Flanking PA main speaker cabinets on tripod stands (resting on Y=0.16 curb plinth)
  for (const side of [-1, 1]) {
    const px = side * 4.95;
    const pz = 0.65;
    const paYaw = -side * 0.24;
    addTripodStand(pA.iron, pA.alum, [px, curbY, pz], paYaw, 1.92, 0.62, 0.026, cIron, cAlum);
    const cabOrig = [px, 1.90, pz];
    // Trapezoidal PA cabinet enclosure
    addLocalBox(pA.tolex, cabOrig, paYaw, 0, 0.44, 0, 0.56, 0.88, 0.44, cCharcoal);
    addLocalBox(pA.iron, cabOrig, paYaw, 0, 0.44, 0.226, 0.50, 0.80, 0.02, shadeColor(cIron, 0.9));
    // Woofer + tweeter horn
    addLocalRod(pA.brass, cabOrig, paYaw, [0, 0.28, 0.21], [0, 0.28, 0.238], 0.18, 0.15, 16, shadeColor(cBrass, 0.7));
    addLocalRod(pA.iron, cabOrig, paYaw, [0, 0.28, 0.22], [0, 0.28, 0.244], 0.065, 0.04, 10, cIron);
    addLocalBox(pA.brass, cabOrig, paYaw, 0, 0.66, 0.232, 0.32, 0.16, 0.032, shadeColor(cBrass, 0.8));
    addLocalBox(pA.amber, cabOrig, paYaw, 0.20, 0.78, 0.232, 0.024, 0.024, 0.016, cAmber);
    // Top rigging eyelet
    addLocalCyl(pA.brass, cabOrig, paYaw, 0, 0.88, 0, 0.024, 0.024, 0.035, 8, cBrass);
  }

  // Hero guitars on A-frame stands across the stage
  addGuitarOnStand(pA, [-2.05, stageTopY, -1.65], 0.32, "electric", "#B86B43");
  addGuitarOnStand(pA, [-1.45, stageTopY, -1.95], 0.16, "hollow", "#D8914E");
  addGuitarOnStand(pA, [1.55, stageTopY, -1.95], -0.18, "bass", "#2D6A4F");
  addGuitarOnStand(pA, [2.15, stageTopY, -1.65], -0.36, "acoustic", "#9E5B37");
  // Showcase guitars on the front-right plinth
  addGuitarOnStand(pA, [5.45, curbY, 2.55], -0.45, "electric", "#C7743D");
  addGuitarOnStand(pA, [6.25, curbY, 2.35], -0.62, "acoustic", "#A8623A");

  // =========================================================================
  // MODULE B: Module_B_Corner_Or_Variant
  // Wedge Floor Monitors, Keyboard Rig, Tweed Combo Amp, Cajon/Bongo Corner & Flight Cases
  // =========================================================================
  const pB = makePools("Module_B_Corner_Or_Variant");

  // 3 front stage wedge monitors
  addWedgeMonitor(pB, [-2.2, stageTopY, 1.15], 0.14);
  addWedgeMonitor(pB, [0.0, stageTopY, 1.22], 0.0);
  addWedgeMonitor(pB, [2.2, stageTopY, 1.15], -0.14);

  // Vintage tweed combo amp on rear-left corner wing (on plinth)
  addSpeakerCabinet(pB, [-4.0, stageTopY, -1.0], 0.55, 0.62, 0.54, 0.30, 1, 2, true);

  // Stage keyboard/synth rig on X-stand (stage right)
  {
    const kOrig = [2.95, stageTopY, -0.15];
    const kYaw = -0.38;
    // X-brace stand
    for (const sx of [-0.42, 0.42]) {
      addLocalRod(pB.iron, kOrig, kYaw, [sx, 0.01, -0.22], [sx, 0.80, 0.18], 0.016, 0.016, 6, cIron);
      addLocalRod(pB.iron, kOrig, kYaw, [sx, 0.01, 0.22], [sx, 0.80, -0.18], 0.016, 0.016, 6, cIron);
    }
    addLocalRod(pB.iron, kOrig, kYaw, [-0.42, 0.40, 0], [0.42, 0.40, 0], 0.018, 0.018, 6, cIron);
    addLocalRod(pB.iron, kOrig, kYaw, [-0.42, 0.80, -0.18], [-0.42, 0.80, 0.18], 0.018, 0.018, 6, cIron);
    addLocalRod(pB.iron, kOrig, kYaw, [0.42, 0.80, -0.18], [0.42, 0.80, 0.18], 0.018, 0.018, 6, cIron);
    // Synth body + walnut end cheeks
    addLocalBox(pB.tolex, kOrig, kYaw, 0, 0.85, -0.02, 1.18, 0.095, 0.34, cCharcoal);
    addLocalBox(pB.wood, kOrig, kYaw, -0.60, 0.86, -0.02, 0.04, 0.12, 0.36, cDarkWood);
    addLocalBox(pB.wood, kOrig, kYaw, 0.60, 0.86, -0.02, 0.04, 0.12, 0.36, cDarkWood);
    // Individual raised white & black keys (compact rhythmic representation)
    for (let k = 0; k < 24; k++) {
      const kx = -0.50 + (1.0 * k) / 23;
      addLocalBox(pB.ivory, kOrig, kYaw, kx, 0.905, 0.07, 0.036, 0.022, 0.12, cIvory);
      if ([0, 1, 3, 4, 5].includes(k % 7) && k < 23) {
        addLocalBox(pB.iron, kOrig, kYaw, kx + 0.02, 0.922, 0.045, 0.020, 0.024, 0.075, cIron);
      }
    }
    // Control knobs & warm amber strip
    for (let n = 0; n < 8; n++) {
      addLocalCyl(pB.brass, kOrig, kYaw, -0.44 + n * 0.11, 0.90, -0.12, 0.014, 0.012, 0.024, 8, cBrass);
    }
    addLocalBox(pB.amber, kOrig, kYaw, 0.44, 0.902, -0.12, 0.14, 0.016, 0.036, cAmber);
    // Sustain pedal
    addLocalBox(pB.iron, kOrig, kYaw, 0, 0.02, 0.18, 0.09, 0.04, 0.18, cIron);
  }

  // Right-front plinth corner percussion station (cajón + bongo stand)
  {
    const cjOrig = [5.75, curbY, 4.15];
    const cjYaw = -0.52;
    addLocalBox(pB.wood, cjOrig, cjYaw, 0, 0.25, 0, 0.34, 0.50, 0.32, cTerra);
    addLocalBox(pB.wood, cjOrig, cjYaw, 0, 0.25, 0.165, 0.31, 0.46, 0.016, shadeColor(cSand, 0.95));
    addLocalRod(pB.iron, cjOrig, cjYaw, [0, 0.28, -0.155], [0, 0.28, -0.168], 0.068, 0.068, 12, cIron);
    // Bongos on stand
    const bgOrig = [6.65, curbY, 3.85];
    addTripodStand(pB.iron, pB.alum, bgOrig, 0.2, 0.88, 0.32, 0.016, cIron, cAlum);
    addLocalCyl(pB.wood, bgOrig, 0.2, -0.12, 0.84, 0, 0.09, 0.11, 0.20, 12, cDarkWood);
    addLocalCyl(pB.wood, bgOrig, 0.2, 0.12, 0.84, 0, 0.075, 0.092, 0.20, 12, cDarkWood);
    addLocalCyl(pB.canvas, bgOrig, 0.2, -0.12, 1.04, 0, 0.11, 0.11, 0.014, 12, cCream);
    addLocalCyl(pB.canvas, bgOrig, 0.2, 0.12, 1.04, 0, 0.092, 0.092, 0.014, 12, cCream);
    addLocalCyl(pB.brass, bgOrig, 0.2, -0.12, 1.02, 0, 0.118, 0.118, 0.022, 12, cBrass);
    addLocalCyl(pB.brass, bgOrig, 0.2, 0.12, 1.02, 0, 0.10, 0.10, 0.022, 12, cBrass);
  }

  // Touring flight-case stack (rear-right stage wing on concrete plinth)
  {
    const fcOrig = [4.95, curbY, -2.95];
    addLocalBox(pB.tolex, fcOrig, 0.08, 0, 0.32, 0, 1.05, 0.64, 0.62, shadeColor(cCharcoal, 0.92));
    addLocalBox(pB.alum, fcOrig, 0.08, 0, 0.32, 0.315, 1.07, 0.04, 0.025, cAlum);
    addLocalBox(pB.alum, fcOrig, 0.08, 0, 0.64, 0.315, 1.07, 0.035, 0.025, cAlum);
    addLocalBox(pB.tolex, fcOrig, 0.08, -0.05, 0.86, 0, 0.72, 0.44, 0.48, shadeColor(cTerra, 0.78));
    for (const cx of [-0.52, 0.52]) {
      for (const cz of [-0.31, 0.31]) {
        addLocalBox(pB.brass, fcOrig, 0.08, cx, 0.62, cz, 0.06, 0.06, 0.06, cBrass);
        addLocalBox(pB.brass, fcOrig, 0.08, cx, 0.04, cz, 0.06, 0.06, 0.06, cBrass);
      }
    }
  }

  // =========================================================================
  // MODULE C: Module_C_Secondary_Fixture
  // Acoustic Drum Kit, Boom Mic Stands, FOH Analog Mixing Desk & Music Stands
  // =========================================================================
  const pC = makePools("Module_C_Secondary_Fixture");

  // Center-back acoustic drum kit on slight drum carpet
  {
    const dOrig = [0, stageTopY, -1.75];
    // Drum rug
    addLocalBox(pC.green, dOrig, 0, 0, 0.008, 0.15, 2.35, 0.016, 1.85, shadeColor(cGreen, 0.85));
    // Kick drum
    addLocalRod(pC.wood, dOrig, 0, [0, 0.34, -0.18], [0, 0.34, 0.32], 0.31, 0.31, 20, cTerra);
    addLocalRod(pC.canvas, dOrig, 0, [0, 0.34, 0.32], [0, 0.34, 0.335], 0.30, 0.30, 20, cCream);
    addLocalRod(pC.brass, dOrig, 0, [0, 0.34, 0.305], [0, 0.34, 0.338], 0.325, 0.325, 20, cBrass);
    addLocalRod(pC.brass, dOrig, 0, [0, 0.34, -0.19], [0, 0.34, -0.16], 0.325, 0.325, 20, cBrass);
    // Kick spurs
    for (const sx of [-1, 1]) {
      addLocalRod(pC.alum, dOrig, 0, [sx * 0.28, 0.22, 0.22], [sx * 0.44, 0.01, 0.32], 0.012, 0.010, 6, cAlum);
    }
    // Snare drum on stand
    addTripodStand(pC.iron, pC.alum, xformLocal(dOrig, 0, -0.44, 0, -0.28), 0.1, 0.62, 0.28, 0.014, cIron, cAlum);
    addLocalCyl(pC.wood, dOrig, 0, -0.44, 0.62, -0.28, 0.185, 0.185, 0.145, 16, cTerra);
    addLocalCyl(pC.canvas, dOrig, 0, -0.44, 0.765, -0.28, 0.182, 0.182, 0.012, 16, cCream);
    addLocalCyl(pC.brass, dOrig, 0, -0.44, 0.75, -0.28, 0.195, 0.195, 0.02, 16, cBrass);

    // Rack toms
    for (const [tx, ty, tz, tr] of [[-0.20, 0.74, 0.02, 0.155], [0.18, 0.72, 0.02, 0.175]]) {
      addLocalCyl(pC.wood, dOrig, 0, tx, ty, tz, tr, tr, 0.22, 14, cTerra);
      addLocalCyl(pC.canvas, dOrig, 0, tx, ty + 0.22, tz, tr - 0.005, tr - 0.005, 0.012, 14, cCream);
      addLocalCyl(pC.brass, dOrig, 0, tx, ty + 0.205, tz, tr + 0.008, tr + 0.008, 0.018, 14, cBrass);
      addLocalRod(pC.alum, dOrig, 0, [tx, ty + 0.08, tz - 0.04], [tx * 0.5, 0.62, 0.0], 0.012, 0.012, 6, cAlum);
    }
    // Floor tom
    addLocalCyl(pC.wood, dOrig, 0, 0.54, 0.26, -0.24, 0.22, 0.22, 0.38, 16, cTerra);
    addLocalCyl(pC.canvas, dOrig, 0, 0.54, 0.64, -0.24, 0.215, 0.215, 0.012, 16, cCream);
    addLocalCyl(pC.brass, dOrig, 0, 0.54, 0.62, -0.24, 0.23, 0.23, 0.02, 16, cBrass);
    for (let i = 0; i < 3; i++) {
      const a = (TAU * i) / 3;
      addLocalRod(pC.alum, dOrig, 0, [0.54 + Math.cos(a) * 0.23, 0.01, -0.24 + Math.sin(a) * 0.23], [0.54 + Math.cos(a) * 0.23, 0.42, -0.24 + Math.sin(a) * 0.23], 0.009, 0.009, 5, cAlum);
    }
    // Cymbal stands + warm brass cymbals
    for (const [cx, cz, cy, cr] of [[-0.84, 0.12, 1.38, 0.24], [0.88, 0.10, 1.46, 0.28], [-0.74, -0.34, 1.02, 0.18]]) {
      addTripodStand(pC.iron, pC.alum, xformLocal(dOrig, 0, cx, 0, cz), 0, cy, 0.34, 0.013, cIron, cAlum);
      addLocalCyl(pC.brass, dOrig, 0, cx, cy, cz, cr, cr * 0.22, 0.036, 18, cBrass);
    }
    // Drum throne
    addTripodStand(pC.iron, pC.alum, xformLocal(dOrig, 0, 0, 0, -0.68), 0.4, 0.50, 0.28, 0.016, cIron, cAlum);
    addLocalCyl(pC.tolex, dOrig, 0, 0, 0.49, -0.68, 0.18, 0.18, 0.075, 14, cCharcoal);
  }

  // 3 front stage boom microphone stands
  for (const [mx, mz, myaw] of [[-2.05, 0.45, 0.15], [0, 0.55, 0.0], [2.05, 0.45, -0.15]]) {
    const mOrig = [mx, stageTopY, mz];
    addLocalCyl(pC.iron, mOrig, myaw, 0, 0, 0, 0.16, 0.12, 0.032, 14, cIron);
    addLocalRod(pC.alum, mOrig, myaw, [0, 0.03, 0], [0, 1.46, 0], 0.012, 0.010, 8, cAlum);
    // Boom arm
    addLocalRod(pC.alum, mOrig, myaw, [0, 1.46, -0.18], [0, 1.56, 0.36], 0.008, 0.008, 6, cAlum);
    addLocalBox(pC.iron, mOrig, myaw, 0, 1.46, -0.20, 0.038, 0.038, 0.055, cIron);
    // Microphone head
    addLocalRod(pC.iron, mOrig, myaw, [0, 1.56, 0.35], [0, 1.58, 0.48], 0.014, 0.022, 8, cIron);
    addLocalRod(pC.brass, mOrig, myaw, [0, 1.58, 0.48], [0, 1.59, 0.54], 0.026, 0.016, 10, cBrass);
  }

  // Left-front plinth FOH analog mixing console table
  {
    const mxOrig = [-6.05, curbY, 3.6];
    const mYaw = 0.24;
    for (const lx of [-0.62, 0.62]) {
      for (const lz of [-0.34, 0.34]) {
        addLocalRod(pC.iron, mxOrig, mYaw, [lx, 0, lz], [lx, 0.84, lz], 0.022, 0.022, 7, cIron);
      }
    }
    addLocalBox(pC.wood, mxOrig, mYaw, 0, 0.86, 0, 1.42, 0.04, 0.82, cDarkWood);
    addLocalBox(pC.tolex, mxOrig, mYaw, 0, 0.96, 0, 1.24, 0.16, 0.68, cCharcoal);
    addLocalBox(pC.wood, mxOrig, mYaw, -0.64, 0.98, 0, 0.04, 0.18, 0.70, cTerra);
    addLocalBox(pC.wood, mxOrig, mYaw, 0.64, 0.98, 0, 0.04, 0.18, 0.70, cTerra);
    // Rows of channel faders & rotary knobs
    for (let ch = 0; ch < 12; ch++) {
      const fx = -0.48 + (0.96 * ch) / 11;
      addLocalBox(pC.ivory, mxOrig, mYaw, fx, 1.05, 0.16 - (ch % 3) * 0.04, 0.022, 0.026, 0.036, cIvory);
      for (let r = 0; r < 3; r++) {
        addLocalCyl(pC.brass, mxOrig, mYaw, fx, 1.04, -0.02 - r * 0.085, 0.014, 0.012, 0.022, 6, r === 0 ? cOrange : cBrass);
      }
    }
    // Warm amber/orange VU meter bridge
    addLocalBox(pC.amber, mxOrig, mYaw, 0, 1.08, -0.28, 0.98, 0.045, 0.04, cAmber);
    addLocalBox(pC.green, mxOrig, mYaw, -0.32, 1.08, -0.26, 0.24, 0.025, 0.018, cGreen);
  }

  // 2 music stands with sheet music
  for (const [sx, sz, syaw] of [[-1.15, 0.05, 0.22], [1.15, 0.05, -0.22]]) {
    const msOrig = [sx, stageTopY, sz];
    addTripodStand(pC.iron, pC.alum, msOrig, syaw, 1.08, 0.24, 0.012, cIron, cAlum);
    addLocalBox(pC.iron, msOrig, syaw, 0, 1.12, 0, 0.46, 0.30, 0.016, cIron);
    addLocalBox(pC.iron, msOrig, syaw, 0, 0.98, 0.035, 0.46, 0.018, 0.06, cIron);
    addLocalBox(pC.ivory, msOrig, syaw, 0, 1.12, 0.016, 0.40, 0.26, 0.008, cIvory);
  }

  // =========================================================================
  // MODULE D: Module_D_Canopy_Or_Cover
  // 4-Column Aluminum Box-Truss Rig (<=5.4m) + Tensioned Cream Canvas Canopy
  // =========================================================================
  const pD = makePools("Module_D_Canopy_Or_Cover");
  const txX = 4.65, tzFront = 1.95, tzBack = -3.95, trussTopY = 4.72;
  const trussSize = 0.28;

  // Heavy bolted steel baseplates anchored on concrete plinth (Y=0.16)
  for (const cx of [-txX, txX]) {
    for (const cz of [tzBack, tzFront]) {
      const mb = pD.iron.get(40);
      mb.addBox(cx, curbY + 0.025, cz, 0.56, 0.05, 0.56, cIron);
      for (const bx of [-0.21, 0.21]) {
        for (const bz of [-0.21, 0.21]) {
          mb.addCylinder(cx + bx, curbY + 0.05, cz + bz, 0.018, 0.018, 0.03, 6, cBrass);
        }
      }
      // Corner gusset sleeve block at top
      mb.addBox(cx, trussTopY, cz, trussSize + 0.06, trussSize + 0.06, trussSize + 0.06, shadeColor(cAlum, 0.85));
      // Vertical box-truss tower
      addTrussSpan(pD.alum, [cx, curbY + 0.05, cz], [cx, trussTopY, cz], trussSize, 10, 0.024, 0.011, 6, cAlum);
    }
  }
  // Overhead horizontal box-truss ring beams
  addTrussSpan(pD.alum, [-txX, trussTopY, tzFront], [txX, trussTopY, tzFront], trussSize, 16, 0.024, 0.011, 6, cAlum);
  addTrussSpan(pD.alum, [-txX, trussTopY, tzBack], [txX, trussTopY, tzBack], trussSize, 16, 0.024, 0.011, 6, cAlum);
  addTrussSpan(pD.alum, [-txX, trussTopY, tzBack], [-txX, trussTopY, tzFront], trussSize, 11, 0.024, 0.011, 6, cAlum);
  addTrussSpan(pD.alum, [txX, trussTopY, tzBack], [txX, trussTopY, tzFront], trussSize, 11, 0.024, 0.011, 6, cAlum);
  // Center overhead lighting truss beam
  addTrussSpan(pD.alum, [-txX, trussTopY, -1.0], [txX, trussTopY, -1.0], trussSize * 0.82, 14, 0.020, 0.010, 5, cAlum);

  // Tensioned arched canvas canopy roof (ridge peak strictly <= 5.36m!)
  {
    const mb = pD.canvas.get(1600);
    const nx = 22, nz = 12;
    const xMin = -txX - 0.35, xMax = txX + 0.35;
    const zMin = tzBack - 0.35, zMax = tzFront + 0.35;
    const baseY = trussTopY + 0.16;
    const archH = 0.44;
    const grid = [];
    for (let iz = 0; iz <= nz; iz++) {
      const vz = iz / nz;
      const z = zMin + (zMax - zMin) * vz;
      for (let ix = 0; ix <= nx; ix++) {
        const ux = ix / nx;
        const x = xMin + (xMax - xMin) * ux;
        // Arched vault along Z + subtle catenary scallops along X
        const arch = Math.sin(Math.PI * vz) * archH;
        const scallop = -0.04 * Math.sin(Math.PI * ux * 4) ** 2;
        const y = baseY + arch + scallop;
        grid.push([x, y, z]);
      }
    }
    const stride = nx + 1;
    for (let iz = 0; iz < nz; iz++) {
      for (let ix = 0; ix < nx; ix++) {
        const p00 = grid[iz * stride + ix];
        const p10 = grid[iz * stride + ix + 1];
        const p11 = grid[(iz + 1) * stride + ix + 1];
        const p01 = grid[(iz + 1) * stride + ix];
        const stripeCol = ix % 4 === 0 ? shadeColor(cCream, 0.94) : cCream;
        mb.addFlatQuad(p01, p11, p10, p00, stripeCol, { groundY: 0, aoStrength: 0.16 });
      }
    }
    // Terracotta front/rear/side valance skirts
    const valH = 0.28;
    const mbT = pD.wood.get(220);
    mbT.addBox(0, baseY - valH * 0.5, zMax, xMax - xMin, valH, 0.035, cTerra);
    mbT.addBox(0, baseY - valH * 0.5, zMin, xMax - xMin, valH, 0.035, cTerra);
    mbT.addBox(xMin, baseY - valH * 0.5, (zMin + zMax) * 0.5, 0.035, valH, zMax - zMin, cTerra);
    mbT.addBox(xMax, baseY - valH * 0.5, (zMin + zMax) * 0.5, 0.035, valH, zMax - zMin, cTerra);

    // Partial acoustic rear backdrop drape
    const mbBk = pD.tolex.get(96);
    mbBk.addBox(0, stageTopY + (trussTopY - stageTopY) * 0.5, tzBack - 0.12, 8.6, trussTopY - stageTopY - 0.15, 0.04, shadeColor(cCharcoal, 0.78));
  }

  // =========================================================================
  // MODULE E: Module_E_Signage_Or_Details
  // Header Marquee Sign, Warm Festoon String Lights, Papel Picado, Easels, Pedalboards & Planters
  // =========================================================================
  const pE = makePools("Module_E_Signage_Or_Details");

  // Front overhead stage header signboard with warm scalloped marquee bulbs
  {
    const sY = trussTopY - 0.52;
    const sZ = tzFront + 0.19;
    addLocalBox(pE.wood, [0, sY, sZ], 0, 0, 0, 0, 4.2, 0.62, 0.08, cDarkWood);
    addLocalBox(pE.brass, [0, sY, sZ], 0, 0, 0.32, 0.02, 4.3, 0.05, 0.08, cBrass);
    addLocalBox(pE.brass, [0, sY, sZ], 0, 0, -0.32, 0.02, 4.3, 0.05, 0.08, cBrass);
    addLocalBox(pE.ivory, [0, sY, sZ], 0, 0, 0, 0.048, 3.88, 0.44, 0.015, cIvory);
    // Decorative Guadalajara terracotta medallion emblems on header panel
    for (const ex of [-1.45, 0, 1.45]) {
      addLocalRod(pE.wood, [ex, sY, sZ + 0.056], 0, [0, 0, 0], [0, 0, 0.02], ex === 0 ? 0.16 : 0.10, ex === 0 ? 0.14 : 0.08, 12, cTerra);
    }
    // Top & bottom warm marquee bulbs
    for (let i = 0; i < 16; i++) {
      const bx = -1.95 + (3.9 * i) / 15;
      addLocalRod(pE.amber, [bx, sY + 0.25, sZ + 0.055], 0, [0, 0, 0], [0, 0, 0.04], 0.026, 0.018, 8, cAmber);
      addLocalRod(pE.amber, [bx, sY - 0.25, sZ + 0.055], 0, [0, 0, 0], [0, 0, 0.04], 0.026, 0.018, 8, cAmber);
    }
  }

  // Multi-span catenary warm Edison festoon string lights
  const festoonSpans = [
    [[-txX, trussTopY - 0.15, tzFront + 0.18], [txX, trussTopY - 0.15, tzFront + 0.18], 0.34, 15],
    [[-txX, trussTopY - 0.15, tzBack + 0.18], [txX, trussTopY - 0.15, tzBack + 0.18], 0.28, 13],
    [[-txX - 0.18, trussTopY - 0.15, tzBack], [-txX - 0.18, trussTopY - 0.15, tzFront], 0.26, 10],
    [[txX + 0.18, trussTopY - 0.15, tzBack], [txX + 0.18, trussTopY - 0.15, tzFront], 0.26, 10],
    // Wing swags out to floor lamp towers
    [[-txX, trussTopY - 0.25, tzFront], [-6.85, 3.35, 4.15], 0.42, 8],
    [[txX, trussTopY - 0.25, tzFront], [6.85, 3.35, 4.15], 0.42, 8],
  ];
  for (const [p0, p1, sag, nBulbs] of festoonSpans) {
    addCatenaryTube(pE.iron, p0, p1, sag, 0.008, 12, 5, cIron);
    for (let i = 1; i < nBulbs; i++) {
      const t = i / nBulbs;
      const bx = p0[0] + (p1[0] - p0[0]) * t;
      const bz = p0[2] + (p1[2] - p0[2]) * t;
      const by = p0[1] + (p1[1] - p0[1]) * t - sag * 4 * t * (1 - t);
      addRod(pE.iron, [bx, by, bz], [bx, by - 0.07, bz], 0.011, 0.013, 6, cIron);
      addRod(pE.amber, [bx, by - 0.07, bz], [bx, by - 0.145, bz], 0.032, 0.020, 8, i % 3 === 0 ? cOrange : cAmber);
    }
  }

  // Papel picado / festival bunting flags along rear upper truss
  {
    const colors = [cTerra, cBrass, cCream, cGreen, cOrange];
    const nFlags = 14;
    for (let i = 0; i < nFlags; i++) {
      const t = (i + 0.5) / nFlags;
      const fx = -txX + 0.5 + ((txX * 2 - 1.0) * i) / (nFlags - 1);
      const fy = trussTopY - 0.35 - Math.sin(Math.PI * t) * 0.24;
      const col = colors[i % colors.length];
      const mb = pE.canvas.get(40);
      mb.addBox(fx, fy - 0.18, tzBack + 0.22, 0.42, 0.32, 0.012, col);
      // Little bottom fringe tabs
      mb.addBox(fx - 0.12, fy - 0.36, tzBack + 0.22, 0.08, 0.06, 0.012, shadeColor(col, 0.92));
      mb.addBox(fx + 0.12, fy - 0.36, tzBack + 0.22, 0.08, 0.06, 0.012, shadeColor(col, 0.92));
    }
  }

  // Dual A-frame street poster easels at front corners
  for (const side of [-1, 1]) {
    const eOrig = [side * 5.05, curbY * 0.65, 5.15];
    const eYaw = -side * 0.28;
    for (const lx of [-0.34, 0.34]) {
      addLocalRod(pE.wood, eOrig, eYaw, [lx, 0, 0.24], [lx, 1.18, 0.02], 0.022, 0.022, 6, cDarkWood);
      addLocalRod(pE.wood, eOrig, eYaw, [lx, 0, -0.24], [lx, 1.18, -0.02], 0.022, 0.022, 6, cDarkWood);
    }
    addLocalBox(pE.wood, eOrig, eYaw, 0, 0.72, 0.11, 0.74, 0.88, 0.036, cTerra);
    addLocalBox(pE.ivory, eOrig, eYaw, 0, 0.72, 0.132, 0.62, 0.76, 0.012, cIvory);
    addLocalBox(pE.brass, eOrig, eYaw, 0, 0.98, 0.142, 0.48, 0.06, 0.01, cBrass);
  }

  // Guitar pedalboards & coiled cables on stage floor
  for (const [px, pz, pyaw] of [[-1.65, 0.35, 0.14], [1.65, 0.35, -0.14]]) {
    const pbOrig = [px, stageTopY, pz];
    addLocalBox(pE.iron, pbOrig, pyaw, 0, 0.028, 0, 0.62, 0.056, 0.32, cIron);
    const pedCols = [cTerra, cGreen, cBrass, cOrange];
    for (let k = 0; k < 4; k++) {
      const ox = -0.21 + k * 0.14;
      addLocalBox(pE.wood, pbOrig, pyaw, ox, 0.072, 0.02, 0.10, 0.044, 0.16, pedCols[k]);
      addLocalCyl(pE.alum, pbOrig, pyaw, ox, 0.094, 0.06, 0.012, 0.012, 0.018, 8, cAlum);
      addLocalCyl(pE.amber, pbOrig, pyaw, ox, 0.095, -0.045, 0.008, 0.008, 0.012, 6, k % 2 === 0 ? cAmber : cOrange);
    }
    // Coiled instrument cable ring nearby
    for (let c = 0; c < 10; c++) {
      const a0 = (TAU * c) / 10;
      const a1 = (TAU * (c + 1)) / 10;
      addLocalRod(
        pE.iron,
        pbOrig,
        pyaw,
        [0.48 + Math.cos(a0) * 0.14, 0.012, -0.14 + Math.sin(a0) * 0.14],
        [0.48 + Math.cos(a1) * 0.14, 0.012, -0.14 + Math.sin(a1) * 0.14],
        0.009,
        0.009,
        5,
        cIron
      );
    }
  }

  // Terracotta planters flanking the front stairs with sculpted agave/shrub clusters
  for (const side of [-1, 1]) {
    const plOrig = [side * 2.05, curbY, 2.55];
    addLocalCyl(pE.wood, plOrig, 0, 0, 0, 0, 0.28, 0.36, 0.48, 12, cTerra);
    addLocalCyl(pE.wood, plOrig, 0, 0, 0.46, 0, 0.38, 0.39, 0.06, 12, shadeColor(cTerra, 1.06));
    // Sculpted agave leaves
    for (let l = 0; l < 11; l++) {
      const ang = (TAU * l) / 11;
      const tilt = l % 2 === 0 ? 0.32 : 0.56;
      const tipX = Math.cos(ang) * tilt;
      const tipZ = Math.sin(ang) * tilt;
      const tipY = l % 2 === 0 ? 0.96 : 0.78;
      addLocalRod(pE.green, plOrig, 0, [0, 0.46, 0], [tipX, tipY, tipZ], 0.048, 0.008, 5, shadeColor(cGreen, 0.9 + (l % 3) * 0.08));
    }
  }

  // =========================================================================
  // MODULE G: Module_G_Accent_Hardware
  // Suspended Warm PAR Wash Cans, Side Fresnel Spots, Edison Floor Towers, Power Distro & Stanchions
  // =========================================================================
  const pG = makePools("Module_G_Accent_Hardware");

  // 8 suspended warm PAR cans on front & center overhead trusses
  for (let i = 0; i < 4; i++) {
    const fx = -3.0 + i * 2.0;
    addParCan(pG.iron, i % 2 === 0 ? pG.amber : pG.orange, [fx, trussTopY - 0.24, tzFront - 0.05], [fx * 0.7, stageTopY, -1.0], 0.13, cIron, i % 2 === 0 ? cAmber : cOrange);
  }
  for (let i = 0; i < 4; i++) {
    const rx = -2.6 + i * 1.73;
    addParCan(pG.iron, i % 2 === 1 ? pG.amber : pG.orange, [rx, trussTopY - 0.24, -1.0], [rx * 0.8, stageTopY, 0.8], 0.12, cIron, i % 2 === 1 ? cAmber : cOrange);
  }

  // 4 side Fresnel accent spots on left/right truss outriggers
  for (const side of [-1, 1]) {
    for (const sz of [-2.4, 0.2]) {
      addParCan(pG.brass, pG.amber, [side * (txX - 0.24), trussTopY - 0.28, sz], [0, stageTopY + 0.8, -0.5], 0.11, shadeColor(cBrass, 0.72), cAmber);
    }
  }

  // 2 upright vintage brass/iron Edison streetlamp floor towers at outer wings
  for (const side of [-1, 1]) {
    const lpOrig = [side * 6.85, curbY, 4.15];
    addLocalCyl(pG.iron, lpOrig, 0, 0, 0, 0, 0.24, 0.18, 0.12, 12, cIron);
    addLocalCyl(pG.iron, lpOrig, 0, 0, 0.12, 0, 0.12, 0.06, 0.42, 10, cIron);
    addLocalCyl(pG.brass, lpOrig, 0, 0, 0.54, 0, 0.045, 0.038, 2.65, 10, shadeColor(cBrass, 0.75));
    // Caged warm lantern head
    addLocalCyl(pG.iron, lpOrig, 0, 0, 3.19, 0, 0.14, 0.18, 0.06, 8, cIron);
    addLocalCyl(pG.amber, lpOrig, 0, 0, 3.25, 0, 0.11, 0.11, 0.28, 10, cAmber);
    addLocalCyl(pG.iron, lpOrig, 0, 0, 3.53, 0, 0.22, 0.05, 0.14, 8, cIron);
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4;
      addLocalRod(pG.brass, lpOrig, 0, [Math.cos(a) * 0.14, 3.24, Math.sin(a) * 0.14], [Math.cos(a) * 0.16, 3.54, Math.sin(a) * 0.16], 0.01, 0.01, 5, cBrass);
    }
  }

  // Stage power distribution box on rear-left plinth
  {
    const pdOrig = [-4.15, curbY, -3.45];
    addLocalBox(pG.iron, pdOrig, 0, 0, 0.28, 0, 0.62, 0.56, 0.42, cIron);
    addLocalBox(pG.brass, pdOrig, 0, 0, 0.28, 0.215, 0.52, 0.42, 0.018, cBrass);
    for (let b = 0; b < 4; b++) {
      addLocalBox(pG.orange, pdOrig, 0, -0.16 + b * 0.105, 0.36, 0.23, 0.055, 0.055, 0.016, b % 2 === 0 ? cAmber : cOrange);
    }
    // Feeder cable run along plinth toward stage
    addCatenaryTube(pG.iron, [-4.15, curbY + 0.06, -3.22], [-3.2, stageTopY - 0.12, -2.85], 0.02, 0.018, 6, 5, cIron);
  }

  // Front brass stanchion crowd-control posts with draped terracotta ropes
  const stanchionXs = [-4.2, -2.1, 0.0, 2.1, 4.2];
  for (let i = 0; i < stanchionXs.length; i++) {
    const sx = stanchionXs[i];
    const sz = 5.65;
    addLocalCyl(pG.brass, [sx, curbY * 0.65, sz], 0, 0, 0, 0, 0.16, 0.14, 0.04, 12, cBrass);
    addLocalCyl(pG.brass, [sx, curbY * 0.65, sz], 0, 0, 0.04, 0, 0.026, 0.024, 0.88, 10, cBrass);
    addLocalCyl(pG.brass, [sx, curbY * 0.65, sz], 0, 0, 0.92, 0, 0.048, 0.02, 0.06, 10, cBrass);
    if (i < stanchionXs.length - 1 && i !== 1) {
      // Leave center bay between -2.1 and 0 open? Actually connect wings cleanly
      const nx = stanchionXs[i + 1];
      addCatenaryTube(pG.wood, [sx, curbY * 0.65 + 0.84, sz], [nx, curbY * 0.65 + 0.84, sz], 0.22, 0.020, 8, 6, cTerra);
    }
  }

  // Add one named child node per non-root required part, then single root node
  const childNodeIndices = [];
  for (const name of partNames) {
    const grp = groups[name];
    childNodeIndices.push(
      scene.addNode({
        name,
        mesh: grp.index,
      })
    );
  }

  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const outGlbPath = path.resolve(__dirname, entry.glbFile);
  const stats = scene.writeGlb(outGlbPath);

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
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(path.resolve(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[P50] Built ${entry.glbFile} -> ${stats.triangles} tris, ${stats.kb} KB, ${stats.nodes} nodes, Y=[${stats.bboxMin[1]}, ${stats.bboxMax[1]}]`);
}

buildScene();
