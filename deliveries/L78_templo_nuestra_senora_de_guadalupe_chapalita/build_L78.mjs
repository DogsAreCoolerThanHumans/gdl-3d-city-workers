#!/usr/bin/env node
/**
 * Wave-5 Landmark Shard Builder: L78
 * Templo Nuestra Senora de Guadalupe Chapalita (Av. Tepeyac, Guadalajara)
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
const SHARD_ID = "L78";
const BUILDER_NAME = "build_L78.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Tepeyac";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = items.find((s) => s.id === id);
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

function addBeveledBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  const mb = pool.get(36);
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addFinialUrn(poolStone, cx, y0, cz, scale, colStone, opts = {}) {
  const mb = poolStone.get(260);
  const s = scale;
  const profile = [
    [0.0, 0.0],
    [0.34 * s, 0.0],
    [0.34 * s, 0.22 * s],
    [0.24 * s, 0.34 * s],
    [0.16 * s, 0.52 * s],
    [0.32 * s, 0.86 * s],
    [0.34 * s, 1.08 * s],
    [0.22 * s, 1.24 * s],
    [0.26 * s, 1.34 * s],
    [0.14 * s, 1.48 * s],
    [0.08 * s, 1.66 * s],
    [0.0, 1.82 * s],
  ];
  mb.addLathe(cx, y0, cz, profile, 12, colStone, opts);
}

function addCross(poolBronze, cx, y0, cz, height, armSpan, thickness, colBronze, opts = {}) {
  const mb = poolBronze.get(220);
  const orbR = thickness * 1.45;
  mb.addLathe(cx, y0, cz, [
    [0.0, 0.0],
    [orbR * 0.9, 0.0],
    [orbR * 0.72, orbR * 0.35],
    [orbR, orbR * 0.9],
    [orbR * 0.72, orbR * 1.45],
    [orbR * 0.4, orbR * 1.75],
    [orbR * 0.4, orbR * 1.85],
  ], 10, colBronze, opts);
  const shaftY0 = y0 + orbR * 1.6;
  const shaftH = Math.max(0.4, height - orbR * 1.6);
  mb.addBox(cx, shaftY0 + shaftH * 0.5, cz, thickness, shaftH, thickness, colBronze, opts);
  const armY = shaftY0 + shaftH * 0.68;
  mb.addBox(cx, armY, cz, armSpan, thickness * 0.92, thickness * 0.92, colBronze, opts);
  // Subtle flared trefoil end caps
  const capS = thickness * 1.35;
  mb.addBox(cx - armSpan * 0.5, armY, cz, thickness * 0.38, capS, capS, colBronze, opts);
  mb.addBox(cx + armSpan * 0.5, armY, cz, thickness * 0.38, capS, capS, colBronze, opts);
  mb.addBox(cx, shaftY0 + shaftH, cz, capS, thickness * 0.38, capS, colBronze, opts);
}

function addSculptedColumn(poolStone, cx, y0, cz, radius, height, colBase, colShaft, flutes = 12, opts = {}) {
  const mb = poolStone.get(600);
  const baseH = Math.min(0.48, height * 0.12);
  const capH = Math.min(0.54, height * 0.13);
  const shaftH = Math.max(0.5, height - baseH - capH);
  // Square plinth + torus base
  mb.addBox(cx, y0 + baseH * 0.3, cz, radius * 2.55, baseH * 0.6, radius * 2.55, shadeColor(colBase, 0.94), opts);
  mb.addLathe(cx, y0 + baseH * 0.6, cz, [
    [radius * 1.24, 0.0],
    [radius * 1.28, baseH * 0.16],
    [radius * 1.05, baseH * 0.28],
    [radius * 1.08, baseH * 0.4],
  ], 12, colBase, opts);
  // Fluted shaft with subtle entasis
  mb.addCylinder(cx, y0 + baseH, cz, radius, radius * 0.9, shaftH, 12, colShaft, {
    ...opts,
    flutes,
    fluteDepth: 0.08,
    rings: 2,
    entasis: radius * 0.04,
  });
  // Capital necking + flared echinus + abacus
  const capY = y0 + baseH + shaftH;
  mb.addLathe(cx, capY, cz, [
    [radius * 0.9, 0.0],
    [radius * 1.02, capH * 0.14],
    [radius * 0.94, capH * 0.24],
    [radius * 1.26, capH * 0.62],
    [radius * 1.32, capH * 0.72],
  ], 12, shadeColor(colBase, 1.04), opts);
  mb.addBox(cx, capY + capH * 0.86, cz, radius * 2.65, capH * 0.28, radius * 2.65, shadeColor(colBase, 1.06), opts);
}

function addBell(poolBronze, cx, topY, cz, radius, height, colBronze, opts = {}) {
  const mb = poolBronze.get(280);
  const profile = [
    [radius * 1.0, -height],
    [radius * 0.92, -height * 0.86],
    [radius * 0.7, -height * 0.58],
    [radius * 0.54, -height * 0.3],
    [radius * 0.48, -height * 0.12],
    [radius * 0.28, 0.0],
    [0.0, 0.04],
  ];
  mb.addLathe(cx, topY, cz, profile, 16, colBronze, opts);
  // Hanging yoke & clapper
  mb.addBox(cx, topY + 0.08, cz, radius * 1.85, 0.16, 0.2, shadeColor(colBronze, 0.65), opts);
  mb.addSphere(cx, topY - height * 0.92, cz, radius * 0.16, radius * 0.22, radius * 0.16, 6, 8, shadeColor(colBronze, 0.55), opts);
}

function addStreetLamp(poolMetal, poolEmissive, cx, y0, cz, colIron, colGlow, opts = {}) {
  const m = poolMetal.get(380);
  const e = poolEmissive.get(180);
  // Fluted cast-iron pedestal base
  m.addLathe(cx, y0, cz, [
    [0.0, 0.0],
    [0.24, 0.0],
    [0.24, 0.18],
    [0.19, 0.32],
    [0.17, 0.72],
    [0.13, 0.92],
    [0.09, 1.1],
  ], 10, colIron, opts);
  // Tapered column shaft
  m.addCylinder(cx, y0 + 1.08, cz, 0.075, 0.052, 2.75, 10, colIron, { ...opts, rings: 2 });
  // Decorative collar + top crown
  m.addLathe(cx, y0 + 3.72, cz, [
    [0.055, 0.0],
    [0.12, 0.1],
    [0.18, 0.22],
    [0.12, 0.32],
  ], 10, colIron, opts);
  // Two warm-amber lantern globes on scrolled side brackets
  for (const dir of [-1, 1]) {
    const ox = cx + dir * 0.44;
    m.addTube([
      [cx, y0 + 3.68, cz],
      [cx + dir * 0.24, y0 + 3.84, cz],
      [ox, y0 + 3.86, cz],
      [ox, y0 + 3.98, cz],
    ], 0.022, 6, colIron, opts);
    e.addSphere(ox, y0 + 4.14, cz, 0.145, 0.185, 0.145, 8, 10, colGlow, { ...opts, aoStrength: 0.05 });
    // Lantern finial cap
    m.addLathe(ox, y0 + 4.29, cz, [
      [0.15, 0.0],
      [0.09, 0.06],
      [0.025, 0.15],
      [0.0, 0.19],
    ], 8, colIron, opts);
  }
  // Center top lantern
  e.addSphere(cx, y0 + 4.22, cz, 0.155, 0.2, 0.155, 8, 10, colGlow, { ...opts, aoStrength: 0.05 });
  m.addLathe(cx, y0 + 4.38, cz, [
    [0.16, 0.0],
    [0.09, 0.06],
    [0.025, 0.15],
    [0.0, 0.2],
  ], 8, colIron, opts);
}

function addPlazaBench(poolStone, poolWood, cx, y0, cz, yaw, colStone, colWood, opts = {}) {
  const s = poolStone.get(160);
  const w = poolWood.get(160);
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * sn, y0 + ly, cz - lx * sn + lz * c];

  for (const lx of [-0.95, 0.0, 0.95]) {
    const legPos = xf(lx, 0.21, 0);
    s.addBox(legPos[0], legPos[1], legPos[2], 0.18, 0.42, 0.56, shadeColor(colStone, 0.9), { ...opts, yaw });
    const footPos = xf(lx, 0.05, 0);
    s.addBox(footPos[0], footPos[1], footPos[2], 0.24, 0.1, 0.64, shadeColor(colStone, 0.84), { ...opts, yaw });
  }
  // Slatted warm timber seat
  for (let i = 0; i < 4; i++) {
    const lz = -0.18 + i * 0.12;
    const p = xf(0, 0.45, lz);
    w.addBox(p[0], p[1], p[2], 2.28, 0.055, 0.09, shadeColor(colWood, 0.92 + (i % 2) * 0.08), { ...opts, yaw });
  }
  // Angled backrest slats
  for (let i = 0; i < 3; i++) {
    const p = xf(0, 0.64 + i * 0.13, -0.24 - i * 0.025);
    w.addBox(p[0], p[1], p[2], 2.28, 0.09, 0.05, shadeColor(colWood, 0.94 + (i % 2) * 0.07), { ...opts, yaw });
  }
  // Iron/stone armrests
  for (const lx of [-1.06, 1.06]) {
    const arm = xf(lx, 0.62, 0.02);
    s.addBox(arm[0], arm[1], arm[2], 0.08, 0.06, 0.52, colStone, { ...opts, yaw });
    const post = xf(lx, 0.52, 0.22);
    s.addBox(post[0], post[1], post[2], 0.07, 0.22, 0.07, shadeColor(colStone, 0.88), { ...opts, yaw });
  }
}

function addBollard(poolStone, poolEmissive, cx, y0, cz, colDark, colGlow, opts = {}) {
  const m = poolStone.get(180);
  m.addLathe(cx, y0, cz, [
    [0.0, 0.0],
    [0.18, 0.0],
    [0.18, 0.12],
    [0.145, 0.2],
    [0.13, 0.72],
    [0.16, 0.78],
    [0.16, 0.84],
    [0.11, 0.92],
    [0.0, 0.98],
  ], 10, colDark, opts);
  const e = poolEmissive.get(80);
  e.addRing(cx, y0 + 0.66, cz, 0.122, 0.14, 0.05, 10, colGlow, { ...opts, aoStrength: 0.05 });
}

function addWindowAssembly(poolStone, poolMetal, poolGlass, cx, y0, cz, w, h, yaw, colStone, colIron, colGlass, opts = {}) {
  const d = opts.depth ?? 0.34;
  const bandT = Math.min(0.24, w * 0.14);
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * sn, y0 + ly, cz - lx * sn + lz * c];

  // Outer carved arch frame
  const s = poolStone.get(400);
  s.addArch(cx, y0, cz, w, h, d, bandT, 12, shadeColor(colStone, 1.03), { ...opts, yaw, keystone: true });
  // Projecting sill
  const sill = xf(0, -0.08, d * 0.38);
  s.addBox(sill[0], sill[1], sill[2], w + 0.28, 0.16, d + 0.28, shadeColor(colStone, 1.06), { ...opts, yaw });

  // Recessed warm amber glazing
  const innerW = Math.max(0.28, w - bandT * 2);
  const innerH = Math.max(0.45, h - bandT * 1.15);
  const gPos = xf(0, innerH * 0.5, -d * 0.12);
  const g = poolGlass.get(36);
  g.addBox(gPos[0], gPos[1], gPos[2], innerW, innerH, 0.06, colGlass, { ...opts, yaw, aoStrength: 0.12 });

  // Dark bronze mullions & transoms
  const m = poolMetal.get(220);
  const vertBars = Math.max(1, Math.round(innerW / 0.65));
  for (let i = 1; i < vertBars; i++) {
    const lx = -innerW * 0.5 + (i / vertBars) * innerW;
    const mp = xf(lx, innerH * 0.5, -d * 0.02);
    m.addBox(mp[0], mp[1], mp[2], 0.055, innerH, 0.07, colIron, { ...opts, yaw });
  }
  const horizBars = Math.max(2, Math.round(innerH / 0.95));
  for (let j = 1; j < horizBars; j++) {
    const ly = (j / horizBars) * innerH;
    const mp = xf(0, ly, -d * 0.02);
    m.addBox(mp[0], mp[1], mp[2], innerW, 0.055, 0.07, colIron, { ...opts, yaw });
  }
}

function addRoseWindow(poolStone, poolMetal, poolGlass, cx, cy, cz, radius, colStone, colIron, colGlass, opts = {}) {
  const s = poolStone.get(900);
  const m = poolMetal.get(600);
  const g = poolGlass.get(260);
  const segs = 24;
  // Outer carved stone bezel rotated to face +Z
  for (let i = 0; i < segs; i++) {
    const a0 = (TAU * i) / segs;
    const a1 = (TAU * (i + 1)) / segs;
    const am = (a0 + a1) * 0.5;
    const chord = 2 * radius * Math.sin(Math.PI / segs);
    const rx = cx + Math.cos(am) * radius;
    const ry = cy + Math.sin(am) * radius;
    // Rotate segment box in XY plane by manual flat quads via addTube or small stone voussoir boxes
    const x0 = cx + Math.cos(a0) * (radius - 0.24);
    const y0 = cy + Math.sin(a0) * (radius - 0.24);
    const x1 = cx + Math.cos(a1) * (radius - 0.24);
    const y1 = cy + Math.sin(a1) * (radius - 0.24);
    const ox0 = cx + Math.cos(a0) * (radius + 0.26);
    const oy0 = cy + Math.sin(a0) * (radius + 0.26);
    const ox1 = cx + Math.cos(a1) * (radius + 0.26);
    const oy1 = cy + Math.sin(a1) * (radius + 0.26);
    const zF = cz + 0.28;
    const zB = cz - 0.14;
    const cStone = shadeColor(colStone, i % 2 === 0 ? 1.03 : 0.96);
    s.addFlatQuad([x0, y0, zF], [ox0, oy0, zF], [ox1, oy1, zF], [x1, y1, zF], cStone, opts);
    s.addFlatQuad([ox0, oy0, zB], [x0, y0, zB], [x1, y1, zB], [ox1, oy1, zB], cStone, opts);
    s.addFlatQuad([ox0, oy0, zF], [ox0, oy0, zB], [ox1, oy1, zB], [ox1, oy1, zF], shadeColor(cStone, 0.9), opts);
    s.addFlatQuad([x1, y1, zF], [x1, y1, zB], [x0, y0, zB], [x0, y0, zF], shadeColor(cStone, 0.8), opts);
    // Subtle keystone highlight every 6th voussoir
    if (i % 6 === 0 && chord > 0) {
      s.addBox(rx, ry, cz + 0.12, 0.26, 0.26, 0.56, shadeColor(colStone, 1.08), opts);
    }
  }

  // Recessed circular amber-stained glass pane
  for (let i = 0; i < segs; i++) {
    const a0 = (TAU * i) / segs;
    const a1 = (TAU * (i + 1)) / segs;
    const x0 = cx + Math.cos(a0) * (radius - 0.22);
    const y0 = cy + Math.sin(a0) * (radius - 0.22);
    const x1 = cx + Math.cos(a1) * (radius - 0.22);
    const y1 = cy + Math.sin(a1) * (radius - 0.22);
    const tone = i % 2 === 0 ? 1.05 : 0.88;
    const zG = cz - 0.08;
    g.addFlatQuad([cx, cy, zG], [x0, y0, zG], [x1, y1, zG], [x1, y1, zG], shadeColor(colGlass, tone), {
      ...opts,
      aoStrength: 0.05,
    });
  }

  // 12 radial tracery mullions + inner concentric ring
  const innerR = radius * 0.42;
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    m.addTube([
      [cx + Math.cos(a) * innerR * 0.2, cy + Math.sin(a) * innerR * 0.2, cz + 0.04],
      [cx + Math.cos(a) * (radius - 0.2), cy + Math.sin(a) * (radius - 0.2), cz + 0.04],
    ], 0.055, 6, colIron, opts);
    const aNext = (TAU * (i + 1)) / 12;
    m.addTube([
      [cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR, cz + 0.06],
      [cx + Math.cos((a + aNext) * 0.5) * innerR * 1.03, cy + Math.sin((a + aNext) * 0.5) * innerR * 1.03, cz + 0.06],
      [cx + Math.cos(aNext) * innerR, cy + Math.sin(aNext) * innerR, cz + 0.06],
    ], 0.06, 6, colIron, opts);
  }
  m.addSphere(cx, cy, cz + 0.06, innerR * 0.24, innerR * 0.24, 0.14, 8, 12, shadeColor(colStone, 1.08), opts);
}

function addBalcony(poolStone, poolMetal, cx, y0, cz, width, depth, yaw, colStone, colIron, opts = {}) {
  const s = poolStone.get(180);
  const m = poolMetal.get(520);
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * sn, y0 + ly, cz - lx * sn + lz * c];

  // Cantilevered stone slab + 2 supporting corbels
  const slab = xf(0, 0.09, depth * 0.5);
  s.addBox(slab[0], slab[1], slab[2], width, 0.18, depth, shadeColor(colStone, 1.02), { ...opts, yaw });
  for (const lx of [-width * 0.36, width * 0.36]) {
    const corb = xf(lx, -0.14, depth * 0.32);
    s.addBox(corb[0], corb[1], corb[2], 0.22, 0.28, depth * 0.64, shadeColor(colStone, 0.92), { ...opts, yaw });
  }
  // Wrought-iron top/bottom rails & vertical balusters
  const railH = 0.94;
  const fTop = xf(0, railH, depth - 0.06);
  const fBot = xf(0, 0.24, depth - 0.06);
  m.addBox(fTop[0], fTop[1], fTop[2], width - 0.06, 0.045, 0.045, colIron, { ...opts, yaw });
  m.addBox(fBot[0], fBot[1], fBot[2], width - 0.06, 0.035, 0.035, colIron, { ...opts, yaw });
  const nBars = Math.max(5, Math.round(width / 0.22));
  for (let i = 0; i <= nBars; i++) {
    const lx = -width * 0.5 + 0.06 + (i / nBars) * (width - 0.12);
    const bp = xf(lx, 0.2 + (railH - 0.2) * 0.5, depth - 0.06);
    m.addBox(bp[0], bp[1], bp[2], 0.028, railH - 0.2, 0.028, colIron, { ...opts, yaw });
  }
  // Side return rails
  for (const side of [-1, 1]) {
    const sx = side * (width * 0.5 - 0.06);
    const st = xf(sx, railH, depth * 0.5);
    m.addBox(st[0], st[1], st[2], 0.045, 0.045, depth - 0.1, colIron, { ...opts, yaw });
    for (let j = 1; j <= 3; j++) {
      const lz = (j / 4) * (depth - 0.08);
      const sp = xf(sx, 0.2 + (railH - 0.2) * 0.5, lz);
      m.addBox(sp[0], sp[1], sp[2], 0.028, railH - 0.2, 0.028, colIron, { ...opts, yaw });
    }
  }
}

function buildL78() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L78_Templo_Nuestra_Senora_de_Guadalupe_Chapalita");

  // Warm Zero-Blue OLED palette matching WORK_QUEUE.json paletteHexes
  const colCantera = hexToLinear("#DFC5A2");     // Warm cream limestone
  const colTravertine = hexToLinear("#C9A173");  // Golden-ochre stone trim
  const colTerracotta = hexToLinear("#8E4B32");  // Chapalita clay brick / tile
  const colBasalt = hexToLinear("#3A3632");      // Dark basalt / iron
  const colGreen = hexToLinear("#2D6A4F");       // Chapalita botanical/ceramic green
  const colAmber = hexToLinear("#FFB74D");       // Warm-amber night emissive accent
  const colConcrete = hexToLinear("#C8BCA8");    // Warm sidewalk/plaza concrete
  const colSoil = hexToLinear("#5C4330");        // Tree pit earth
  const colTrunk = hexToLinear("#4B3322");       // Bark
  const colParota = hexToLinear("#7D4E2D");      // Warm carved wood doors/benches

  // Materials
  const matCantera = scene.addMaterial("Cantera_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
    doubleSided: true,
  });
  const matTrimStone = scene.addMaterial("Travertino_Tallado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Terracota_Barro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matGreenTile = scene.addMaterial("Talavera_Verde_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.36,
    doubleSided: true,
  });
  const matBronzeIron = scene.addMaterial("Herreria_Bronce_Basalto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.32,
    doubleSided: true,
  });
  const matAmberGlass = scene.addMaterial("Vitral_Ambar_Catedral", {
    baseColorFactor: [1, 0.86, 0.62, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.14,
    emissiveFactor: [0.36, 0.22, 0.06],
    doubleSided: true,
  });
  const matAmberGlow = scene.addMaterial("Luminaria_Ambar_Cálida", {
    baseColorFactor: [1, 0.85, 0.55, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.25,
    emissiveFactor: [0.95, 0.62, 0.18],
  });
  const matFoliage = scene.addMaterial("Follaje_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.88,
  });

  // ---------------------------------------------------------------------------
  // 1) Plaza_Plinth_And_Steps (Y = 0.000 to 0.64m, footprint 38x46m)
  // ---------------------------------------------------------------------------
  const grpPlaza = scene.createMeshGroup("Plaza_Plinth_And_Steps");
  const plStone = createPrimPool(grpPlaza, matCantera, "plaza_stone");
  const plTrim = createPrimPool(grpPlaza, matTrimStone, "plaza_trim");
  const plDark = createPrimPool(grpPlaza, matBronzeIron, "plaza_basalt");
  const plAmber = createPrimPool(grpPlaza, matAmberGlow, "plaza_tactile");
  const plTerra = createPrimPool(grpPlaza, matTerracotta, "plaza_terra");

  // Full base ground slab (banqueta raised 0.16m cleanly resting at Y = 0.000)
  addBeveledBox(plStone, 0, 0.08, 0, 38.0, 0.16, 46.0, colConcrete, { uvScale: 0.22, aoStrength: 0.22 });

  // Beveled perimeter curbs (0.16m high, 0.34m wide) on all four sides
  addBeveledBox(plTrim, -18.83, 0.085, 0, 0.34, 0.17, 46.0, shadeColor(colConcrete, 0.88));
  addBeveledBox(plTrim, 18.83, 0.085, 0, 0.34, 0.17, 46.0, shadeColor(colConcrete, 0.88));
  addBeveledBox(plTrim, 0, 0.085, -22.83, 37.32, 0.17, 0.34, shadeColor(colConcrete, 0.88));
  // Split front (+Z) curb for recessed ceremonial driveway apron
  addBeveledBox(plTrim, -11.55, 0.085, 22.83, 14.22, 0.17, 0.34, shadeColor(colConcrete, 0.88));
  addBeveledBox(plTrim, 11.55, 0.085, 22.83, 14.22, 0.17, 0.34, shadeColor(colConcrete, 0.88));
  // Recessed driveway apron slab sloping flush to Av. Tepeyac at +Z
  const apMb = plDark.get(60);
  apMb.addFlatQuad([-4.44, 0.16, 21.6], [4.44, 0.16, 21.6], [4.44, 0.015, 23.0], [-4.44, 0.015, 23.0], shadeColor(colBasalt, 1.35));
  apMb.addBox(0, 0.008, 22.3, 8.88, 0.016, 1.4, shadeColor(colBasalt, 1.2));

  // Warm-amber tactile wheelchair corner ramps (zero cool blue)
  for (const sx of [-1, 1]) {
    const rx = sx * 16.2;
    const rz = 21.85;
    addBeveledBox(plTrim, rx, 0.085, rz, 2.6, 0.17, 1.7, shadeColor(colTravertine, 0.96));
    for (let dx = -3; dx <= 3; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        addBeveledBox(plAmber, rx + dx * 0.32, 0.178, rz + dz * 0.28, 0.12, 0.025, 0.12, colAmber, { aoStrength: 0.05 });
      }
    }
  }

  // Atrio decorative stone paving bands (inlaid terracotta & cantera runner grid)
  for (let ix = -3; ix <= 3; ix++) {
    addBeveledBox(plTerra, ix * 4.8, 0.164, 17.6, 0.36, 0.012, 8.6, shadeColor(colTerracotta, 1.04));
  }
  for (let iz = 0; iz < 3; iz++) {
    addBeveledBox(plTerra, 0, 0.164, 15.2 + iz * 2.6, 33.6, 0.012, 0.32, shadeColor(colTerracotta, 1.04));
  }
  // Ceremonial central runner carpet in inlaid travertine & terracotta
  addBeveledBox(plTrim, 0, 0.168, 17.9, 6.2, 0.016, 7.6, colTravertine);
  addBeveledBox(plTerra, 0, 0.172, 17.9, 5.2, 0.014, 7.0, shadeColor(colTerracotta, 0.96));
  addBeveledBox(plStone, 0, 0.176, 17.9, 4.4, 0.014, 6.6, shadeColor(colCantera, 1.04));

  // Raised church podium plinth (Y = 0.16m to 0.64m)
  addBeveledBox(plStone, 0, 0.4, -3.2, 26.8, 0.48, 32.0, shadeColor(colCantera, 0.92), { uvScale: 0.2 });
  // Podium edge dark basalt band
  addBeveledBox(plDark, 0, 0.22, -3.2, 27.1, 0.12, 32.3, colBasalt);
  // Crisp podium coping cap
  addBeveledBox(plTrim, 0, 0.61, -3.2, 27.0, 0.06, 32.2, shadeColor(colTravertine, 1.04));

  // Grand ceremonial steps on +Z (from Y = 0.16 up to Y = 0.64)
  const stepWidth = 10.6;
  for (let s = 0; s < 3; s++) {
    const sy = 0.16 + (s + 0.5) * 0.16;
    const sz = 14.32 - s * 0.52;
    addBeveledBox(plTrim, 0, sy, sz, stepWidth, 0.16, 0.56, shadeColor(colTravertine, 0.94 + s * 0.04));
    addBeveledBox(plDark, 0, sy + 0.06, sz + 0.27, stepWidth + 0.04, 0.04, 0.06, colBasalt);
  }
  // Flanking stone cheek walls framing the grand stairs
  for (const sx of [-1, 1]) {
    addBeveledBox(plStone, sx * 5.75, 0.56, 13.75, 0.88, 0.8, 2.1, colCantera);
    addBeveledBox(plTrim, sx * 5.75, 1.0, 13.75, 1.04, 0.1, 2.26, shadeColor(colTravertine, 1.06));
  }
  // Accessible west podium ramp
  const rampMb = plTrim.get(80);
  rampMb.addFlatQuad([-13.4, 0.64, 10.6], [-13.4, 0.64, 12.8], [-16.6, 0.16, 12.8], [-16.6, 0.16, 10.6], shadeColor(colTravertine, 0.96));
  rampMb.addFlatQuad([-13.4, 0.16, 12.8], [-13.4, 0.64, 12.8], [-16.6, 0.16, 12.8], [-16.6, 0.16, 12.8], shadeColor(colCantera, 0.9));

  // Side sidewalk planter curbs / tree pits (off-asphalt, strictly inside plaza)
  const treePitCoords = [
    [-15.2, 18.6], [15.2, 18.6],
    [-15.6, 5.2], [15.6, 5.2],
    [-15.6, -7.8], [15.6, -7.8],
  ];
  for (const [tx, tz] of treePitCoords) {
    const pitMb = plTrim.get(160);
    pitMb.addRing(tx, 0.16, tz, 1.45, 1.72, 0.28, 12, shadeColor(colTravertine, 0.95));
    const soilMb = plTerra.get(120);
    soilMb.addCylinder(tx, 0.16, tz, 1.44, 1.42, 0.2, 12, colSoil);
  }

  // ---------------------------------------------------------------------------
  // 2) Primary_Architectural_Volume (hollow walkable vestibule behind +Z portal)
  // ---------------------------------------------------------------------------
  const grpVol = scene.createMeshGroup("Primary_Architectural_Volume");
  const vWall = createPrimPool(grpVol, matCantera, "vol_cantera");
  const vTrim = createPrimPool(grpVol, matTrimStone, "vol_trim");
  const vTerra = createPrimPool(grpVol, matTerracotta, "vol_terra");
  const vDark = createPrimPool(grpVol, matBronzeIron, "vol_dark");
  const vGlow = createPrimPool(grpVol, matAmberGlow, "vol_glow");

  const podiumY = 0.64;
  const naveW = 16.4;
  const naveH = 12.2;
  const naveZFront = 11.4;
  const naveZBack = -11.4;
  const naveD = naveZFront - naveZBack;
  const naveMidZ = (naveZFront + naveZBack) * 0.5;
  const wallT = 1.0;

  // Nave side walls (-X and +X)
  addBeveledBox(vWall, -naveW * 0.5 + wallT * 0.5, podiumY + naveH * 0.5, naveMidZ, wallT, naveH, naveD, colCantera, { uvScale: 0.22 });
  addBeveledBox(vWall, naveW * 0.5 - wallT * 0.5, podiumY + naveH * 0.5, naveMidZ, wallT, naveH, naveD, colCantera, { uvScale: 0.22 });
  // Nave rear solid wall behind transept/apse join
  addBeveledBox(vWall, 0, podiumY + naveH * 0.5, naveZBack + wallT * 0.5, naveW, naveH, wallT, colCantera, { uvScale: 0.22 });

  // CRITICAL: Hollow walkable entrance_main opening on +Z front wall (Z = 11.4)
  // Clear opening width = 4.8m (X in [-2.4, +2.4]), clear height = 4.8m (Y in [0.64, 5.44])
  const doorHalfW = 2.4;
  const doorH = 4.8;
  const bayW = naveW * 0.5 - doorHalfW; // 5.8m left and right bays
  // Left front wall bay
  addBeveledBox(vWall, -doorHalfW - bayW * 0.5, podiumY + naveH * 0.5, naveZFront - wallT * 0.5, bayW, naveH, wallT, colCantera, { uvScale: 0.22 });
  // Right front wall bay
  addBeveledBox(vWall, doorHalfW + bayW * 0.5, podiumY + naveH * 0.5, naveZFront - wallT * 0.5, bayW, naveH, wallT, colCantera, { uvScale: 0.22 });
  // Upper transom/facade wall strictly ABOVE the portal opening (Y = 5.44 to 12.84)
  const upperH = naveH - doorH;
  addBeveledBox(vWall, 0, podiumY + doorH + upperH * 0.5, naveZFront - wallT * 0.5, doorHalfW * 2, upperH, wallT, colCantera, { uvScale: 0.22 });

  // Hollow walkable interior vestibule (depth 6.6m: Z = +4.8 to +11.4, width 8.4m)
  const vestBackZ = 4.8;
  const vestDepth = naveZFront - vestBackZ;
  const vestMidZ = (naveZFront + vestBackZ) * 0.5;
  // Interior floor at podiumY = 0.64 (checkered travertine & cantera)
  addBeveledBox(vTrim, 0, podiumY - 0.02, vestMidZ, 8.6, 0.04, vestDepth, shadeColor(colTravertine, 1.02));
  // Interior side walls
  addBeveledBox(vWall, -4.3, podiumY + doorH * 0.5, vestMidZ, 0.4, doorH + 0.6, vestDepth, shadeColor(colCantera, 0.88));
  addBeveledBox(vWall, 4.3, podiumY + doorH * 0.5, vestMidZ, 0.4, doorH + 0.6, vestDepth, shadeColor(colCantera, 0.88));
  // Interior coffered ceiling slab
  addBeveledBox(vTrim, 0, podiumY + doorH + 0.16, vestMidZ, 8.8, 0.32, vestDepth, shadeColor(colTravertine, 0.78));
  for (let r = 0; r < 3; r++) {
    const rz = vestBackZ + 1.1 + r * 2.1;
    addBeveledBox(vDark, 0, podiumY + doorH - 0.06, rz, 8.2, 0.14, 0.22, colParota);
    addBeveledBox(vGlow, 0, podiumY + doorH - 0.02, rz + 1.0, 2.2, 0.06, 0.26, colAmber, { aoStrength: 0.05 });
  }
  // Interior far sanctuary backdrop wall at Z = 4.8 with glowing warm-amber niche
  addBeveledBox(vWall, 0, podiumY + doorH * 0.5, vestBackZ, 8.8, doorH + 0.4, 0.5, shadeColor(colCantera, 0.78));
  const nichMb = vTrim.get(180);
  nichMb.addArch(0, podiumY, vestBackZ + 0.38, 3.6, 4.2, 0.42, 0.45, 14, colTravertine, { keystone: true });
  addBeveledBox(vGlow, 0, podiumY + 2.1, vestBackZ + 0.28, 2.5, 3.6, 0.08, shadeColor(colAmber, 0.82), { aoStrength: 0.08 });
  // Small altar/pedestal inside vestibule backdrop
  addBeveledBox(vTrim, 0, podiumY + 0.52, vestBackZ + 0.9, 1.8, 1.04, 0.85, colTravertine);
  addBeveledBox(vTerra, 0, podiumY + 1.08, vestBackZ + 0.9, 2.0, 0.1, 1.0, shadeColor(colTerracotta, 1.05));

  // Interior solid core behind Z = 4.8 to seal upper/rear nave volume without blocking vestibule
  addBeveledBox(vWall, 0, podiumY + naveH * 0.5, -3.3, naveW - wallT * 2, naveH - 0.05, 16.0, shadeColor(colCantera, 0.96));

  // Side aisles (naves laterales) flanking the central nave
  const aisleH = 7.16;
  const aisleW = 4.2;
  for (const sx of [-1, 1]) {
    addBeveledBox(vWall, sx * (naveW * 0.5 + aisleW * 0.5 - 0.2), podiumY + aisleH * 0.5, -0.5, aisleW, aisleH, 21.8, shadeColor(colCantera, 0.97), { uvScale: 0.22 });
    // Lower terracotta wainscot plinth along side aisles
    addBeveledBox(vTerra, sx * (naveW * 0.5 + aisleW - 0.15), podiumY + 0.65, -0.5, 0.22, 1.3, 21.9, colTerracotta);
  }

  // Transept (Crucero) crossing at Z = -6.4
  const transZ = -6.4;
  const transW = 26.0;
  const transD = 7.6;
  const transH = 12.2;
  addBeveledBox(vWall, 0, podiumY + transH * 0.5, transZ, transW, transH, transD, colCantera, { uvScale: 0.22 });
  addBeveledBox(vTerra, 0, podiumY + 0.72, transZ, transW + 0.2, 1.44, transD + 0.2, colTerracotta);

  // Polygonal Apse drum at -Z
  const apseMb = vWall.get(240);
  apseMb.addCylinder(0, podiumY, -11.8, 6.2, 6.1, 10.6, 8, colCantera, { phase: Math.PI / 8, rings: 2 });
  const apseBase = vTerra.get(160);
  apseBase.addCylinder(0, podiumY, -11.8, 6.38, 6.34, 1.45, 8, colTerracotta, { phase: Math.PI / 8 });
  // Flanking low sacristy wings
  for (const sx of [-1, 1]) {
    addBeveledBox(vWall, sx * 8.6, podiumY + 2.8, -14.2, 5.4, 5.6, 6.0, shadeColor(colCantera, 0.94));
    addBeveledBox(vTerra, sx * 8.6, podiumY + 0.55, -14.2, 5.56, 1.1, 6.16, colTerracotta);
  }

  // East Bell Tower (Campanario) at (+10.2, +9.4)
  const towX = 10.2;
  const towZ = 9.4;
  // Battered lower tower base
  addBeveledBox(vWall, towX, podiumY + 6.4, towZ, 4.6, 12.8, 4.6, shadeColor(colCantera, 0.98));
  addBeveledBox(vTerra, towX, podiumY + 0.85, towZ, 4.86, 1.7, 4.86, colTerracotta);
  // Mid shaft
  addBeveledBox(vWall, towX, podiumY + 15.6, towZ, 4.2, 5.6, 4.2, colCantera);
  // Open arched belfry stage (4 corner piers leaving hollow bell chamber!)
  const belfryY0 = podiumY + 18.4; // 19.04m
  const belfryH = 3.8;
  for (const px of [-1, 1]) {
    for (const pz of [-1, 1]) {
      addBeveledBox(vWall, towX + px * 1.48, belfryY0 + belfryH * 0.5, towZ + pz * 1.48, 0.92, belfryH, 0.92, colCantera);
    }
  }
  // Belfry arches on all 4 faces
  for (const side of [0, 1, 2, 3]) {
    const ang = side * Math.PI * 0.5;
    const ax = towX + Math.sin(ang) * 1.48;
    const az = towZ + Math.cos(ang) * 1.48;
    vTrim.get(280).addArch(ax, belfryY0 + 0.1, az, 3.0, belfryH - 0.1, 0.86, 0.42, 12, colTravertine, { yaw: ang, keystone: true });
  }
  // Belfry floor slab & interior bronze bells
  addBeveledBox(vTrim, towX, belfryY0 + 0.1, towZ, 3.8, 0.2, 3.8, shadeColor(colTravertine, 0.88));
  addBell(vDark, towX, belfryY0 + 3.1, towZ, 0.68, 1.15, shadeColor(colBronzeLinear(colBasalt), 1.0));
  addBell(vDark, towX - 0.72, belfryY0 + 2.65, towZ + 0.55, 0.36, 0.64, shadeColor(colBronzeLinear(colBasalt), 1.12));
  addBell(vDark, towX + 0.72, belfryY0 + 2.65, towZ - 0.55, 0.36, 0.64, shadeColor(colBronzeLinear(colBasalt), 1.12));
  // Belfry cornice cap + octagonal lantern crown + bronze cross
  addBeveledBox(vTrim, towX, belfryY0 + belfryH + 0.26, towZ, 4.45, 0.52, 4.45, shadeColor(colTravertine, 1.05));
  vTerra.get(320).addLathe(towX, belfryY0 + belfryH + 0.52, towZ, [
    [1.82, 0.0],
    [1.76, 0.35],
    [1.56, 0.95],
    [1.12, 1.62],
    [0.52, 2.15],
    [0.34, 2.38],
    [0.0, 2.55],
  ], 8, colTerracotta, { phase: Math.PI / 8 });
  addCross(vDark, towX, belfryY0 + belfryH + 3.0, towZ, 2.15, 1.05, 0.12, colBasalt);

  // West Companion Baptistery Turret at (-10.2, +9.4)
  const wTowX = -10.2;
  addBeveledBox(vWall, wTowX, podiumY + 6.4, towZ, 4.6, 12.8, 4.6, shadeColor(colCantera, 0.98));
  addBeveledBox(vTerra, wTowX, podiumY + 0.85, towZ, 4.86, 1.7, 4.86, colTerracotta);
  addBeveledBox(vTrim, wTowX, podiumY + 13.02, towZ, 4.9, 0.44, 4.9, shadeColor(colTravertine, 1.04));
  vTerra.get(260).addLathe(wTowX, podiumY + 13.24, towZ, [
    [1.92, 0.0],
    [1.8, 0.4],
    [1.45, 1.05],
    [0.85, 1.68],
    [0.25, 2.08],
    [0.0, 2.24],
  ], 8, colTerracotta, { phase: Math.PI / 8 });
  addCross(vDark, wTowX, podiumY + 15.42, towZ, 1.45, 0.72, 0.09, colBasalt);

  // ---------------------------------------------------------------------------
  // 3) entrance_main (Dedicated sculpted open portal node facing +Z Av. Tepeyac)
  // ---------------------------------------------------------------------------
  const grpEnt = scene.createMeshGroup("entrance_main");
  const entStone = createPrimPool(grpEnt, matTrimStone, "ent_stone");
  const entDark = createPrimPool(grpEnt, matBronzeIron, "ent_bronze");
  const entWood = createPrimPool(grpEnt, matTerracotta, "ent_wood");
  const entGlow = createPrimPool(grpEnt, matAmberGlow, "ent_glow");

  // Sculpted stone portal arch framing the clear 4.8m x 4.8m opening
  entStone.get(520).addArch(0, podiumY, naveZFront + 0.42, 6.2, 7.6, 0.95, 0.68, 20, colTravertine, { keystone: true });
  // Inner recessed stepped molding jambs (keep opening >= 4.4m clear)
  for (const sx of [-1, 1]) {
    addSculptedColumn(entStone, sx * 3.18, podiumY, naveZFront + 0.85, 0.34, 6.2, colTravertine, shadeColor(colCantera, 1.04), 12);
    // Double carved wooden/bronze temple doors folded OPEN inward against vestibule jambs
    addBeveledBox(entWood, sx * 2.28, podiumY + 2.38, naveZFront - 0.92, 0.16, 4.72, 1.65, shadeColor(colParota, 0.92));
    for (let p = 0; p < 3; p++) {
      addBeveledBox(entDark, sx * 2.18, podiumY + 0.9 + p * 1.45, naveZFront - 0.92, 0.04, 0.12, 1.52, colBasalt);
    }
    // Warm-amber sanctuary sconces flanking the portal
    addBeveledBox(entDark, sx * 3.68, podiumY + 3.1, naveZFront + 0.56, 0.24, 0.64, 0.28, colBasalt);
    entGlow.get(80).addSphere(sx * 3.68, podiumY + 3.24, naveZFront + 0.68, 0.14, 0.2, 0.14, 8, 8, colAmber, { aoStrength: 0.05 });
  }
  // Projecting stone canopy / marquee above the archway
  addBeveledBox(entStone, 0, podiumY + 5.75, naveZFront + 1.08, 6.6, 0.28, 1.45, shadeColor(colTravertine, 1.06));
  addBeveledBox(entDark, 0, podiumY + 5.92, naveZFront + 1.12, 6.72, 0.09, 1.52, colBasalt);
  // Warm soffit downlights tucked underneath canopy
  for (const lx of [-1.8, 0.0, 1.8]) {
    addBeveledBox(entGlow, lx, podiumY + 5.59, naveZFront + 1.24, 0.48, 0.04, 0.22, colAmber, { aoStrength: 0.05 });
  }
  // Carved threshold strip at podiumY
  addBeveledBox(entDark, 0, podiumY + 0.012, naveZFront + 0.35, 4.9, 0.024, 1.4, shadeColor(colBasalt, 1.15));

  // ---------------------------------------------------------------------------
  // 4) Sculpted_Facade_Or_Colonade
  // ---------------------------------------------------------------------------
  const grpFac = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
  const facStone = createPrimPool(grpFac, matTrimStone, "fac_stone");
  const facCantera = createPrimPool(grpFac, matCantera, "fac_cantera");
  const facIron = createPrimPool(grpFac, matBronzeIron, "fac_iron");
  const facGlass = createPrimPool(grpFac, matAmberGlass, "fac_glass");

  // Paired giant fluted pilasters flanking the +Z frontispiece
  for (const sx of [-1, 1]) {
    addSculptedColumn(facStone, sx * 5.2, podiumY, naveZFront + 0.38, 0.42, 11.4, colTravertine, colCantera, 14);
    addSculptedColumn(facStone, sx * 6.95, podiumY, naveZFront + 0.26, 0.38, 11.4, colTravertine, colCantera, 12);
    // Mid-level horizontal belt molding across front wall flanking portal (NOT blocking doorway!)
    addBeveledBox(facStone, sx * 5.5, podiumY + 5.85, naveZFront + 0.22, 5.2, 0.34, 0.46, colTravertine);
  }

  // Grand stepped front pediment / Baroque-modern gable remate (Y = 12.84 to 17.6)
  addBeveledBox(facCantera, 0, podiumY + naveH + 1.45, naveZFront - 0.15, 11.2, 2.9, 1.1, colCantera);
  addBeveledBox(facStone, 0, podiumY + naveH + 3.05, naveZFront + 0.04, 11.8, 0.42, 1.42, colTravertine);
  addBeveledBox(facCantera, 0, podiumY + naveH + 4.15, naveZFront - 0.1, 6.2, 1.9, 1.0, colCantera);
  const pedMb = facStone.get(120);
  pedMb.addGabledRoof(0, podiumY + naveH + 5.05, naveZFront - 0.05, 7.0, 1.75, 1.5, shadeColor(colTravertine, 1.06), { ridgeAlong: "z", overhang: 0.25 });
  // Facade finial urns + central bronze cross
  for (const sx of [-1, 1]) {
    addFinialUrn(facStone, sx * 5.3, podiumY + naveH + 3.26, naveZFront + 0.18, 0.88, colTravertine);
    addFinialUrn(facStone, sx * 7.8, podiumY + naveH + 0.42, naveZFront + 0.15, 0.72, colTravertine);
  }
  addCross(facIron, 0, podiumY + naveH + 6.9, naveZFront - 0.05, 2.2, 1.1, 0.13, colBasalt);

  // Side covered portico colonnades (Guadalajara portales) along -X and +X side aisles
  for (const sx of [-1, 1]) {
    const colX = sx * 12.65;
    facStone.get(1800).addArcadeRow(colX, podiumY, -0.5, 5, 4.1, 6.2, 0.72, 0.56, colTravertine, {
      yaw: sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      segs: 12,
      keystone: true,
    });
    // Rhythmic stone buttress pilasters along upper nave clerestory
    for (let i = 0; i < 6; i++) {
      const bz = -2.2 + i * 2.55;
      addBeveledBox(facStone, sx * (naveW * 0.5 + 0.25), podiumY + aisleH + 2.55, bz, 0.62, 5.1, 0.74, colTravertine);
    }
    // Transept gable sculpted pilasters
    for (const tzOff of [-2.4, 2.4]) {
      addSculptedColumn(facStone, sx * (transW * 0.5 + 0.28), podiumY, transZ + tzOff, 0.36, 11.4, colTravertine, colCantera, 12);
    }
  }

  // Wrought-iron Juliet balconies on East Bell Tower & Transept Gables
  addBalcony(facStone, facIron, towX, podiumY + 13.0, towZ + 2.1, 2.8, 0.78, 0, colTravertine, colBasalt);
  addBalcony(facStone, facIron, -transW * 0.5, podiumY + 7.2, transZ, 3.2, 0.78, -Math.PI * 0.5, colTravertine, colBasalt);
  addBalcony(facStone, facIron, transW * 0.5, podiumY + 7.2, transZ, 3.2, 0.78, Math.PI * 0.5, colTravertine, colBasalt);

  // Front Rose Window sculpted stone tracery + glazing (centered at Y = 9.8m)
  addRoseWindow(facStone, facIron, facGlass, 0, podiumY + 9.16, naveZFront + 0.14, 2.45, colTravertine, colBasalt, colAmber);

  // ---------------------------------------------------------------------------
  // 5) Recessed_Glazing_And_Frames
  // ---------------------------------------------------------------------------
  const grpGlz = scene.createMeshGroup("Recessed_Glazing_And_Frames");
  const gStone = createPrimPool(grpGlz, matTrimStone, "glz_stone");
  const gIron = createPrimPool(grpGlz, matBronzeIron, "glz_iron");
  const gGlass = createPrimPool(grpGlz, matAmberGlass, "glz_amber");

  // Front flanking tall lancet windows
  for (const sx of [-1, 1]) {
    addWindowAssembly(gStone, gIron, gGlass, sx * 6.08, podiumY + 1.9, naveZFront + 0.08, 1.55, 3.2, 0, colTravertine, colBasalt, colAmber);
    addWindowAssembly(gStone, gIron, gGlass, sx * 6.08, podiumY + 6.95, naveZFront + 0.08, 1.55, 3.6, 0, colTravertine, colBasalt, colAmber);
  }
  // Upper nave clerestory stained-glass windows (5 per side)
  for (const sx of [-1, 1]) {
    const yaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    for (let i = 0; i < 5; i++) {
      const wz = -0.9 + i * 2.55;
      addWindowAssembly(gStone, gIron, gGlass, sx * (naveW * 0.5 + 0.08), podiumY + aisleH + 1.15, wz, 1.48, 3.2, yaw, colTravertine, colBasalt, colAmber);
    }
    // Lower side-aisle lancet windows behind colonnade
    for (let i = 0; i < 5; i++) {
      const wz = -8.7 + i * 4.1;
      addWindowAssembly(gStone, gIron, gGlass, sx * (naveW * 0.5 + aisleW - 0.16), podiumY + 2.0, wz, 1.45, 3.3, yaw, colTravertine, colBasalt, colAmber);
    }
    // Transept gable triple-lancet windows
    for (const tzOff of [-1.4, 0, 1.4]) {
      const wh = tzOff === 0 ? 4.4 : 3.4;
      addWindowAssembly(gStone, gIron, gGlass, sx * (transW * 0.5 + 0.06), podiumY + 7.4, transZ + tzOff, 1.05, wh, yaw, colTravertine, colBasalt, colAmber);
    }
  }
  // Apse radial arched stained-glass windows
  for (let i = 0; i < 5; i++) {
    const ang = Math.PI * 0.65 + (i / 4) * (Math.PI * 0.7);
    const wx = Math.cos(ang) * 6.08;
    const wz = -11.8 + Math.sin(ang) * -6.08;
    const wyaw = Math.atan2(wx, wz + 11.8);
    addWindowAssembly(gStone, gIron, gGlass, wx, podiumY + 3.8, wz, 1.55, 4.6, wyaw, colTravertine, colBasalt, colAmber);
  }
  // East Bell Tower vertical slit louvers
  for (const side of [0, 1, 2, 3]) {
    const ang = side * Math.PI * 0.5;
    const lx = towX + Math.sin(ang) * 2.12;
    const lz = towZ + Math.cos(ang) * 2.12;
    addWindowAssembly(gStone, gIron, gGlass, lx, podiumY + 14.0, lz, 0.92, 3.4, ang, colTravertine, colBasalt, shadeColor(colAmber, 0.75), { depth: 0.22 });
  }

  // ---------------------------------------------------------------------------
  // 6) Cornice_And_Parapet_Trim
  // ---------------------------------------------------------------------------
  const grpCor = scene.createMeshGroup("Cornice_And_Parapet_Trim");
  const cStone = createPrimPool(grpCor, matTrimStone, "cor_stone");
  const cTerra = createPrimPool(grpCor, matTerracotta, "cor_terra");
  const cGlow = createPrimPool(grpCor, matAmberGlow, "cor_glow");

  // Main nave wrapping cornice entablature
  cStone.get(400).addCorniceProfile(0, podiumY + naveH - 0.15, naveMidZ, naveW, 0.58, null, colTravertine, {
    wrapRect: [naveW + 0.2, naveD + 0.2],
    height: 0.62,
  });
  // Transept wrapping cornice entablature
  cStone.get(400).addCorniceProfile(0, podiumY + transH - 0.15, transZ, transW, 0.56, null, colTravertine, {
    wrapRect: [transW + 0.2, transD + 0.2],
    height: 0.6,
  });
  // Side-aisle parapet walls & coping
  for (const sx of [-1, 1]) {
    addBeveledBox(cStone, sx * (naveW * 0.5 + aisleW - 0.2), podiumY + aisleH + 0.22, -0.5, 0.52, 0.44, 22.2, colTravertine);
    addBeveledBox(cTerra, sx * (naveW * 0.5 + aisleW - 0.2), podiumY + aisleH + 0.48, -0.5, 0.62, 0.14, 22.3, colTerracotta);
  }
  // Dentil corbel blocks beneath front facade cornice
  for (let i = -10; i <= 10; i++) {
    addBeveledBox(cStone, i * 0.78, podiumY + naveH - 0.34, naveZFront + 0.26, 0.28, 0.28, 0.34, shadeColor(colTravertine, 1.05));
  }
  // Subtle warm-amber architectural cove uplight accent strips
  addBeveledBox(cGlow, 0, podiumY + naveH + 0.02, naveZFront + 0.38, 13.8, 0.08, 0.12, colAmber, { aoStrength: 0.05 });
  addBeveledBox(cGlow, towX, belfryY0 + 0.02, towZ + 2.24, 3.8, 0.08, 0.1, colAmber, { aoStrength: 0.05 });
  addBeveledBox(cGlow, towX, belfryY0 + belfryH + 0.02, towZ + 2.24, 3.8, 0.08, 0.1, colAmber, { aoStrength: 0.05 });

  // ---------------------------------------------------------------------------
  // 7) Roof_Cupola_Or_Azotea_Detail (Grand Cupola topping at Y = 28.00m)
  // ---------------------------------------------------------------------------
  const grpRoof = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
  const rTerra = createPrimPool(grpRoof, matTerracotta, "roof_terra");
  const rGreen = createPrimPool(grpRoof, matGreenTile, "roof_green");
  const rStone = createPrimPool(grpRoof, matTrimStone, "roof_stone");
  const rIron = createPrimPool(grpRoof, matBronzeIron, "roof_iron");
  const rGlass = createPrimPool(grpRoof, matAmberGlass, "roof_glass");
  const rGlow = createPrimPool(grpRoof, matAmberGlow, "roof_glow");

  // Pitched terracotta barrel-tile roofs (teja de barro)
  rTerra.get(2200).addPitchedTileRoof(0, podiumY + naveH + 0.2, 2.2, naveW - 0.6, 2.6, 17.8, colTerracotta, {
    ridgeAlong: "z",
    tilePitch: 0.56,
    maxCourses: 26,
    overhang: 0.42,
  });
  rTerra.get(2200).addPitchedTileRoof(0, podiumY + transH + 0.2, transZ, transW - 0.4, 2.6, transD - 0.4, colTerracotta, {
    ridgeAlong: "x",
    tilePitch: 0.56,
    maxCourses: 28,
    overhang: 0.4,
  });
  // Side-aisle single-slope terracotta lean-to roofs
  for (const sx of [-1, 1]) {
    rTerra.get(1600).addPitchedTileRoof(
      sx * (naveW * 0.5 + aisleW * 0.5 - 0.15),
      podiumY + aisleH - 0.6,
      -0.5,
      21.4,
      1.35,
      aisleW + 0.4,
      shadeColor(colTerracotta, 0.96),
      {
        ridgeAlong: "z",
        singleSlope: true,
        yaw: sx > 0 ? 0 : Math.PI,
        tilePitch: 0.62,
        maxCourses: 22,
        overhang: 0.28,
      }
    );
  }
  // Apse conical terracotta tile cap
  rTerra.get(240).addLathe(0, podiumY + 10.6, -11.8, [
    [6.32, 0.0],
    [6.18, 0.45],
    [3.8, 1.8],
    [1.2, 2.9],
    [0.0, 3.2],
  ], 8, colTerracotta, { phase: Math.PI / 8 });

  // Grand Crossing Cupola (Cúpula Guadalupana) at (0, -6.4)
  const cupZ = transZ;
  const cupBaseY = podiumY + transH + 0.4; // 13.24m
  // Square pendentive plinth
  addBeveledBox(rStone, 0, cupBaseY + 0.65, cupZ, 10.8, 1.3, 10.8, colTravertine);
  // Octagonal drum (tambor) Y = 14.54 to 18.84
  const drumY0 = cupBaseY + 1.3;
  const drumH = 4.3;
  rStone.get(280).addCylinder(0, drumY0, cupZ, 5.25, 5.18, drumH, 8, colCantera, { phase: Math.PI / 8, rings: 2 });
  // Drum top wrapping cornice + subtle warm-amber collar ring
  rStone.get(240).addRing(0, drumY0 + drumH - 0.12, cupZ, 4.7, 5.58, 0.48, 8, shadeColor(colTravertine, 1.06), { phase: Math.PI / 8 });
  rGlow.get(160).addRing(0, drumY0 + drumH - 0.18, cupZ, 5.16, 5.3, 0.1, 8, colAmber, { phase: Math.PI / 8, aoStrength: 0.05 });

  // 8 paired drum pilasters + recessed drum windows + stone finial urns
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8;
    const fx = Math.cos(a) * 5.2;
    const fz = cupZ + Math.sin(a) * 5.2;
    const wyaw = Math.atan2(Math.cos(a), Math.sin(a));
    addWindowAssembly(rStone, rIron, rGlass, fx, drumY0 + 0.72, fz, 1.42, 2.7, wyaw, colTravertine, colBasalt, colAmber, { depth: 0.28 });
    // Corner buttress + urn
    const ca = a + Math.PI / 8;
    const cx = Math.cos(ca) * 5.38;
    const cz = cupZ + Math.sin(ca) * 5.38;
    addSculptedColumn(rStone, cx, drumY0, cz, 0.28, drumH, colTravertine, colCantera, 10);
    addFinialUrn(rStone, cx, drumY0 + drumH + 0.36, cz, 0.76, colTravertine);
  }

  // Sculpted dome shell (green-glazed Chapalita Talavera + terracotta bands)
  const domeY0 = drumY0 + drumH + 0.36; // 19.20m
  const domeH = 4.9;
  const domeProfile = [];
  for (let k = 0; k <= 12; k++) {
    const t = k / 12;
    const ang = t * Math.PI * 0.48;
    const rad = Math.max(1.25, 4.95 * Math.cos(ang));
    const yy = domeH * Math.sin(ang);
    domeProfile.push([rad, yy]);
  }
  rGreen.get(700).addLathe(0, domeY0, cupZ, domeProfile, 24, colGreen);
  // 8 raised terracotta-and-cantera meridian ribs sweeping up the dome
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8 + Math.PI / 8;
    const pts = domeProfile.map(([rad, yy]) => [
      Math.cos(a) * (rad + 0.08),
      domeY0 + yy,
      cupZ + Math.sin(a) * (rad + 0.08),
    ]);
    rStone.get(220).addTube(pts, 0.14, 6, shadeColor(colTravertine, 1.06));
  }
  // Decorative horizontal terracotta tile band mid-dome
  rTerra.get(180).addRing(0, domeY0 + 1.15, cupZ, 4.66, 4.86, 0.36, 24, colTerracotta);

  // Octagonal lantern (linternilla) + domelet + bronze cross (exact top Y = 28.00m)
  const lanY0 = domeY0 + domeH - 0.15; // 23.95m
  rStone.get(260).addCylinder(0, lanY0, cupZ, 1.38, 1.32, 1.65, 8, colTravertine, { phase: Math.PI / 8 });
  rGlow.get(160).addCylinder(0, lanY0 + 0.25, cupZ, 1.18, 1.18, 1.05, 8, shadeColor(colAmber, 0.9), { phase: Math.PI / 8, aoStrength: 0.05 });
  rGreen.get(200).addLathe(0, lanY0 + 1.65, cupZ, [
    [1.46, 0.0],
    [1.22, 0.28],
    [0.72, 0.72],
    [0.24, 1.05],
    [0.0, 1.15],
  ], 12, colGreen);
  addCross(rIron, 0, lanY0 + 2.75, cupZ, 1.3, 0.68, 0.09, colBasalt);

  // Sacristy elastomeric azotea details (parapets, skylights, solar heater, screened HVAC)
  for (const sx of [-1, 1]) {
    const azY = podiumY + 5.6;
    const ax = sx * 8.6;
    const az = -14.2;
    addBeveledBox(rTerra, ax, azY + 0.08, az, 5.2, 0.16, 5.8, shadeColor(colTerracotta, 0.88));
    // Parapet walls
    addBeveledBox(rStone, ax, azY + 0.36, az - 2.8, 5.4, 0.56, 0.3, colTravertine);
    addBeveledBox(rStone, ax + sx * 2.55, azY + 0.36, az, 0.3, 0.56, 5.8, colTravertine);
    // Low warm-amber skylight monitor
    addBeveledBox(rStone, ax, azY + 0.34, az - 0.5, 1.8, 0.36, 1.4, colTravertine);
    addBeveledBox(rGlass, ax, azY + 0.54, az - 0.5, 1.56, 0.08, 1.16, shadeColor(colAmber, 0.78));
    if (sx > 0) {
      // Screened HVAC enclosure
      addBeveledBox(rIron, ax + 0.8, azY + 0.62, az + 1.4, 1.5, 0.92, 1.2, colBasalt);
    } else {
      // Solar thermal collector rack + traditional tinaco
      addBeveledBox(rIron, ax - 0.8, azY + 0.42, az + 1.4, 1.6, 0.12, 1.1, shadeColor(colBasalt, 1.15));
      rStone.get(160).addCylinder(ax + 1.2, azY + 0.16, az + 1.5, 0.52, 0.52, 1.18, 12, shadeColor(colBasalt, 1.05));
    }
  }

  // ---------------------------------------------------------------------------
  // 8) Plaza_Bollards_Trees_Lamps
  // ---------------------------------------------------------------------------
  const grpProp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
  const prIron = createPrimPool(grpProp, matBronzeIron, "prop_iron");
  const prStone = createPrimPool(grpProp, matTrimStone, "prop_stone");
  const prWood = createPrimPool(grpProp, matTerracotta, "prop_wood");
  const prFoliage = createPrimPool(grpProp, matFoliage, "prop_foliage");
  const prGreen = createPrimPool(grpProp, matGreenTile, "prop_green");
  const prGlow = createPrimPool(grpProp, matAmberGlow, "prop_glow");

  // Off-asphalt Guadalajara botanical tree clusters strictly inside plaza tree pits
  let seed = 7801;
  for (const [tx, tz] of treePitCoords) {
    prFoliage.get(2200).addTreeCluster(tx, 0.34, tz, 1, 0.0, 7.6 + (seed % 3) * 0.7, colTrunk, colGreen, {
      seed,
      trunkSegs: 7,
      canopyLatSegs: 6,
      canopyLonSegs: 8,
    });
    seed += 37;
  }

  // Ornate Guadalajara streetlamps framing the ceremonial steps & plaza corners
  const lampCoords = [
    [-6.6, 16.0], [6.6, 16.0],
    [-12.2, 19.6], [12.2, 19.6],
    [-16.4, 12.2], [16.4, 12.2],
  ];
  for (const [lx, lz] of lampCoords) {
    addStreetLamp(prIron, prGlow, lx, 0.16, lz, colBasalt, colAmber);
  }

  // Cast-iron & bronze bollards along Av. Tepeyac front curb (keeping center wide open!)
  const bollardX = [-14.2, -12.0, -9.8, -7.6, -5.4, 5.4, 7.6, 9.8, 12.0, 14.2];
  for (const bx of bollardX) {
    addBollard(prIron, prGlow, bx, 0.16, 22.15, colBasalt, colAmber);
  }

  // Carved cantera & parota benches flanking the atrio approach
  addPlazaBench(prStone, prWood, -10.4, 0.16, 16.4, Math.PI * 0.5, colTravertine, colParota);
  addPlazaBench(prStone, prWood, 10.4, 0.16, 16.4, -Math.PI * 0.5, colTravertine, colParota);
  addPlazaBench(prStone, prWood, -10.4, 0.16, 11.4, Math.PI * 0.5, colTravertine, colParota);
  addPlazaBench(prStone, prWood, 10.4, 0.16, 11.4, -Math.PI * 0.5, colTravertine, colParota);

  // Commemorative green-enamel & stone landmark plaque pedestal (SE atrio corner)
  addBeveledBox(prStone, 8.6, 0.72, 19.2, 1.32, 1.12, 0.58, colTravertine);
  addBeveledBox(prGreen, 8.6, 0.84, 19.51, 1.04, 0.68, 0.06, colGreen);
  addBeveledBox(prIron, 8.6, 1.32, 19.2, 1.44, 0.08, 0.68, colBasalt);

  // ---------------------------------------------------------------------------
  // Scene hierarchy (EXACT requiredParts + entrance_main, no mesh on root)
  // ---------------------------------------------------------------------------
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNodes = [
    scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grpPlaza.index }),
    scene.addNode({ name: "Primary_Architectural_Volume", mesh: grpVol.index }),
    scene.addNode({ name: "entrance_main", mesh: grpEnt.index }),
    scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grpFac.index }),
    scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grpGlz.index }),
    scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grpCor.index }),
    scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grpRoof.index }),
    scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grpProp.index }),
  ];

  scene.addNode({
    name: rootName,
    children: childNodes,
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
    author: AUTHOR_ALIAS,
    glbFile: entry.glbFile,
    builderScript: BUILDER_NAME,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [
      rootName,
      "Plaza_Plinth_And_Steps",
      "Primary_Architectural_Volume",
      "entrance_main",
      "Sculpted_Facade_Or_Colonade",
      "Recessed_Glazing_And_Frames",
      "Cornice_And_Parapet_Trim",
      "Roof_Cupola_Or_Azotea_Detail",
      "Plaza_Bollards_Trees_Lamps",
    ],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: naveZFront,
        widthM: 4.8,
        heightM: 4.8,
        hollowDepthM: 6.6,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`[L78] Built ${entry.glbFile}: ${stats.triangles} tris, ${stats.kb} KB, nodes=${stats.nodes}, bboxY=[${stats.bboxMin[1]}, ${stats.bboxMax[1]}]`);
}

function colBronzeLinear(base) {
  return [
    clamp(base[0] * 1.18 + 0.06, 0, 1),
    clamp(base[1] * 0.96 + 0.03, 0, 1),
    clamp(base[2] * 0.65, 0, 1),
    1.0,
  ];
}

buildL78();
