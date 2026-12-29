#!/usr/bin/env node
/**
 * Wave-6 Landmark Shard Builder: L87
 * Templo Expiatorio Nave Neogotica y Atrio (Guadalajara, Jalisco)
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
const SHARD_ID = "L87";
const BUILDER_NAME = "build_L87.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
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

function addParametricPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const needed = (nu + 1) * (nv + 1);
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.36;
  const uvScaleU = opts.uvScaleU ?? 1.0;
  const uvScaleV = opts.uvScaleV ?? 1.0;
  const flip = Boolean(opts.flip);
  const skipCell = opts.skipCell ?? null;

  const gridPts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const ivPrev = Math.max(0, iv - 1);
    const ivNext = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iuPrev = Math.max(0, iu - 1);
      const iuNext = Math.min(nu, iu + 1);
      const p = gridPts[iv * (nu + 1) + iu];
      const pu0 = gridPts[iv * (nu + 1) + iuPrev];
      const pu1 = gridPts[iv * (nu + 1) + iuNext];
      const pv0 = gridPts[ivPrev * (nu + 1) + iu];
      const pv1 = gridPts[ivNext * (nu + 1) + iu];

      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 4.2));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.28, 1.06));
      vIds[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        u * uvScaleU, v * uvScaleV,
        shaded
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
      if (!flip) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(a, d, c, b);
      }
    }
  }
}

function addGableWallTriangle(mb, cx, yBase, cz, halfW, height, depth, rgba, opts = {}) {
  const yaw = opts.yaw ?? 0.0;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const hz = depth * 0.5;
  const xf = (lx, ly, lz) => [
    cx + lx * c + lz * s,
    yBase + ly,
    cz - lx * s + lz * c,
  ];
  const fl = xf(-halfW, 0, hz);
  const fr = xf(halfW, 0, hz);
  const ft = xf(0, height, hz);
  const bl = xf(-halfW, 0, -hz);
  const br = xf(halfW, 0, -hz);
  const bt = xf(0, height, -hz);

  mb.addFlatQuad(fl, fr, ft, ft, rgba, opts);
  mb.addFlatQuad(br, bl, bt, bt, rgba, opts);
  mb.addFlatQuad(fl, ft, bt, bl, shadeColor(rgba, 0.94), opts);
  mb.addFlatQuad(ft, fr, br, bt, shadeColor(rgba, 0.94), opts);
  mb.addFlatQuad(bl, br, fr, fl, shadeColor(rgba, 0.78), opts);
}

function addPinnacleSpire(mbStone, mbDark, cx, yBase, cz, baseR, shaftH, spireH, crocketTiers, colStone, colTrim, opts = {}) {
  const segs = opts.segs ?? 8;
  const phase = opts.phase ?? Math.PI / segs;
  const gy = opts.groundY ?? 0.64;

  // Molded pedestal base + slender shaft
  mbStone.addCylinder(cx, yBase, cz, baseR * 1.18, baseR * 1.08, shaftH * 0.16, segs, colTrim, {
    phase,
    groundY: gy,
  });
  mbStone.addCylinder(cx, yBase + shaftH * 0.16, cz, baseR, baseR * 0.88, shaftH * 0.74, segs, colStone, {
    phase,
    groundY: gy,
  });
  // Gabled cornice collar before spire
  mbStone.addCylinder(cx, yBase + shaftH * 0.90, cz, baseR * 0.96, baseR * 1.16, shaftH * 0.10, segs, colTrim, {
    phase,
    groundY: gy,
  });

  // Mini triangular gablets on 4 cardinal sides
  const gBaseY = yBase + shaftH * 0.96;
  const gH = Math.max(0.45, spireH * 0.18);
  for (let i = 0; i < 4; i++) {
    const yaw = (i * Math.PI) / 2;
    const ox = Math.sin(yaw) * baseR * 0.92;
    const oz = Math.cos(yaw) * baseR * 0.92;
    addGableWallTriangle(mbStone, cx + ox, gBaseY, cz + oz, baseR * 0.56, gH, baseR * 0.24, colTrim, {
      yaw,
      groundY: gy,
    });
  }

  // Tapering octagonal spire cone
  const spStart = yBase + shaftH;
  mbStone.addCylinder(cx, spStart, cz, baseR * 0.86, 0.05, spireH, segs, shadeColor(colStone, 1.04), {
    phase,
    groundY: gy,
  });

  // Crockets along 4 cardinal edges of spire
  for (let t = 1; t <= crocketTiers; t++) {
    const frac = t / (crocketTiers + 1.1);
    const cy = spStart + spireH * frac;
    const r = baseR * 0.86 * (1.0 - frac * 0.92) + 0.04;
    const sz = Math.max(0.08, baseR * 0.24 * (1.0 - frac * 0.45));
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      mbStone.addBox(cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r, sz, sz * 1.45, sz, colTrim, {
        yaw: -a,
        groundY: gy,
      });
    }
  }

  // Finial knop & short spike
  const topY = spStart + spireH;
  mbDark.addSphere(cx, topY + 0.08, cz, Math.max(0.08, baseR * 0.20), Math.max(0.09, baseR * 0.22), Math.max(0.08, baseR * 0.20), 6, 8, colTrim, {
    groundY: gy,
  });
  mbDark.addCylinder(cx, topY + 0.14, cz, Math.max(0.025, baseR * 0.06), 0.015, Math.max(0.45, spireH * 0.18), 6, colTrim, {
    groundY: gy,
  });
}

function addRoseWindow(mbStone, mbGlass, mbGlow, cx, cy, cz, radius, spokes, yaw, cols, opts = {}) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [
    cx + lx * c + lz * s,
    cy + ly,
    cz - lx * s + lz * c,
  ];
  const gy = opts.groundY ?? 10.0;
  const depth = opts.depth ?? 0.72;

  // Recessed outer stone surround rings (build oriented ring segments)
  const ringSegs = Math.max(18, spokes * 2);
  const addVerticalRing = (mb, rIn, rOut, zLocal, thick, rgba, extraAO = 1.0) => {
    for (let i = 0; i < ringSegs; i++) {
      const a0 = (TAU * i) / ringSegs;
      const a1 = (TAU * (i + 1)) / ringSegs;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const zF = zLocal + thick * 0.5;
      const zB = zLocal - thick * 0.5;
      const p0i = xf(rIn * c0, rIn * s0, zF);
      const p0o = xf(rOut * c0, rOut * s0, zF);
      const p1o = xf(rOut * c1, rOut * s1, zF);
      const p1i = xf(rIn * c1, rIn * s1, zF);

      const b0i = xf(rIn * c0, rIn * s0, zB);
      const b0o = xf(rOut * c0, rOut * s0, zB);
      const b1o = xf(rOut * c1, rOut * s1, zB);
      const b1i = xf(rIn * c1, rIn * s1, zB);

      mb.addFlatQuad(p0i, p0o, p1o, p1i, rgba, { groundY: gy, extraAO });
      mb.addFlatQuad(b1i, b1o, b0o, b0i, shadeColor(rgba, 0.85), { groundY: gy, extraAO });
      mb.addFlatQuad(p1i, b1i, b0i, p0i, shadeColor(rgba, 0.82), { groundY: gy, extraAO });
      mb.addFlatQuad(p0o, b0o, b1o, p1o, shadeColor(rgba, 0.96), { groundY: gy, extraAO });
    }
  };

  addVerticalRing(mbStone, radius * 0.90, radius * 1.14, 0.24, depth, cols.stoneTrim);
  addVerticalRing(mbStone, radius * 0.80, radius * 0.92, 0.20, depth * 0.65, shadeColor(cols.stone, 0.92));
  addVerticalRing(mbStone, radius * 0.24, radius * 0.31, 0.22, 0.28, cols.stoneTrim);
  addVerticalRing(mbStone, radius * 0.56, radius * 0.62, 0.22, 0.22, cols.stone);

  // Backed warm stained-glass pie sectors (amber, emerald, terracotta — ZERO cool blue!)
  const gPalette = [cols.amber, cols.terracotta, cols.emerald, cols.gold, cols.orangeWarm];
  const glassZ = 0.14;
  for (let i = 0; i < spokes; i++) {
    const a0 = (TAU * i) / spokes;
    const a1 = (TAU * (i + 1)) / spokes;
    const aMid = (a0 + a1) * 0.5;
    const colOuter = gPalette[i % gPalette.length];
    const colInner = gPalette[(i + 2) % gPalette.length];

    // Inner wedge
    const pc = xf(0, 0, glassZ);
    const p1 = xf(radius * 0.26 * Math.cos(a0), radius * 0.26 * Math.sin(a0), glassZ);
    const p2 = xf(radius * 0.26 * Math.cos(a1), radius * 0.26 * Math.sin(a1), glassZ);
    mbGlow.addFlatQuad(pc, p1, p2, p2, colInner, { groundY: gy, aoStrength: 0.04 });

    // Mid ring sector
    const q0 = xf(radius * 0.30 * Math.cos(a0), radius * 0.30 * Math.sin(a0), glassZ - 0.02);
    const q1 = xf(radius * 0.58 * Math.cos(a0), radius * 0.58 * Math.sin(a0), glassZ - 0.02);
    const q2 = xf(radius * 0.58 * Math.cos(a1), radius * 0.58 * Math.sin(a1), glassZ - 0.02);
    const q3 = xf(radius * 0.30 * Math.cos(a1), radius * 0.30 * Math.sin(a1), glassZ - 0.02);
    mbGlass.addFlatQuad(q0, q1, q2, q3, shadeColor(colOuter, 0.95), { groundY: gy, aoStrength: 0.08 });

    // Outer petal ring sector
    const r0 = xf(radius * 0.61 * Math.cos(a0), radius * 0.61 * Math.sin(a0), glassZ - 0.02);
    const r1 = xf(radius * 0.89 * Math.cos(a0), radius * 0.89 * Math.sin(a0), glassZ - 0.02);
    const r2 = xf(radius * 0.89 * Math.cos(a1), radius * 0.89 * Math.sin(a1), glassZ - 0.02);
    const r3 = xf(radius * 0.61 * Math.cos(a1), radius * 0.61 * Math.sin(a1), glassZ - 0.02);
    mbGlow.addFlatQuad(r0, r1, r2, r3, shadeColor(colInner, 0.88), { groundY: gy, aoStrength: 0.05 });

    // Radiating stone tracery spoke
    const sp0 = xf(radius * 0.25 * Math.cos(a0), radius * 0.25 * Math.sin(a0), 0.24);
    const sp1 = xf(radius * 0.90 * Math.cos(a0), radius * 0.90 * Math.sin(a0), 0.24);
    mbStone.addTube([sp0, sp1], Math.max(0.055, radius * 0.024), 5, cols.stoneTrim, { groundY: gy });

    // Outer foil tracery medallion ring
    const foX = radius * 0.74 * Math.cos(aMid);
    const foY = radius * 0.74 * Math.sin(aMid);
    const foR = radius * 0.105;
    const fPts = [];
    for (let k = 0; k <= 6; k++) {
      const fa = (TAU * k) / 6;
      fPts.push(xf(foX + foR * Math.cos(fa), foY + foR * Math.sin(fa), 0.26));
    }
    mbStone.addTube(fPts, Math.max(0.032, radius * 0.013), 4, cols.stoneTrim, { groundY: gy });
  }
}

function addLancetWindow(mbStone, mbGlass, mbGlow, cx, y0, cz, width, height, yaw, cols, opts = {}) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [
    cx + lx * c + lz * s,
    y0 + ly,
    cz - lx * s + lz * c,
  ];
  const gy = opts.groundY ?? y0;
  const depth = opts.depth ?? 0.42;
  const mullion = opts.mullion !== false;
  const frameT = Math.max(0.14, width * 0.12);

  // Outer pointed stone surround arch (open center)
  mbStone.addArch(cx, y0, cz, width + frameT * 2.0, height, depth, frameT, 8, cols.stoneTrim, {
    yaw,
    pointed: true,
    spandrel: false,
    keystone: true,
    groundY: gy,
  });

  // Sloped sill block
  const sillPos = xf(0, 0.08, 0.14);
  mbStone.addBox(sillPos[0], sillPos[1], sillPos[2], width + frameT * 2.4, 0.22, depth + 0.28, cols.stone, {
    yaw,
    groundY: gy,
  });

  // Warm recessed leaded glass pane (pointed shape, proud of exterior wall face!)
  const hw = width * 0.50;
  const ry = Math.min(height, (width + frameT * 2.0) * 0.5) - frameT;
  const springY = Math.max(0.2, height - ry - frameT);
  const glassCol = opts.glassCol ?? cols.amber;
  const glZ = 0.08;

  // Lower rectangular glass panel
  const g0 = xf(-hw, 0.14, glZ);
  const g1 = xf(hw, 0.14, glZ);
  const g2 = xf(hw, springY, glZ);
  const g3 = xf(-hw, springY, glZ);
  mbGlass.addFlatQuad(g0, g1, g2, g3, shadeColor(glassCol, 0.90), { groundY: gy, aoStrength: 0.08 });

  // Upper pointed glass fan
  const segs = 8;
  const gCenter = xf(0, springY, glZ);
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const pScale0 = 1.0 + 0.16 * Math.pow(Math.sin(a0), 2.2);
    const pScale1 = 1.0 + 0.16 * Math.pow(Math.sin(a1), 2.2);
    const pa = xf(hw * Math.cos(a0), springY + ry * Math.sin(a0) * pScale0, glZ);
    const pb = xf(hw * Math.cos(a1), springY + ry * Math.sin(a1) * pScale1, glZ);
    const target = i % 2 === 0 ? mbGlow : mbGlass;
    const paneCol = i % 3 === 0 ? cols.emerald : i % 3 === 1 ? cols.amber : cols.terracotta;
    target.addFlatQuad(gCenter, pa, pb, pb, paneCol, { groundY: gy, aoStrength: 0.04 });
  }

  // Central slender mullion + transom iron bars
  if (mullion) {
    const mPos = xf(0, (springY + 0.14) * 0.5, glZ + 0.07);
    mbStone.addBox(mPos[0], mPos[1], mPos[2], 0.10, springY - 0.14, 0.16, cols.stoneTrim, { yaw, groundY: gy });
    // Mini oculus circle in upper head
    const oR = Math.max(0.14, hw * 0.34);
    const oPts = [];
    for (let k = 0; k <= 6; k++) {
      const oa = (TAU * k) / 6;
      oPts.push(xf(oR * Math.cos(oa), springY + ry * 0.42 + oR * Math.sin(oa), glZ + 0.08));
    }
    mbStone.addTube(oPts, 0.036, 4, cols.stoneTrim, { groundY: gy });
  }
  const bars = Math.max(2, Math.round(springY / 1.4));
  for (let b = 1; b < bars; b++) {
    const by = 0.14 + (springY - 0.14) * (b / bars);
    const bp = xf(0, by, glZ + 0.06);
    mbStone.addBox(bp[0], bp[1], bp[2], width * 0.96, 0.06, 0.10, cols.iron, { yaw, groundY: gy });
  }
}

function buildL87() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L87_Templo_Expiatorio_Nave_Neogotica_Y_Atrio");

  // Strictly Zero-Blue Guadalajara Neo-Gothic Cantera PBR Materials
  const matCantera = scene.addMaterial("Cantera_Dorada_Expiatorio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Molduras", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.70,
    doubleSided: true,
  });
  const matPlazaPaver = scene.addMaterial("Atrio_Recinto_Y_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matSlateRoof = scene.addMaterial("Cubierta_Pizarra_Y_Barro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matBronzeIron = scene.addMaterial("Herreria_Forjada_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matStainedGlass = scene.addMaterial("Vitral_Ambar_Esmeralda", {
    baseColorFactor: [0.85, 0.72, 0.56, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.14,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Atrio_Expiatorio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmAmberOled = scene.addMaterial("Iluminacion_OLED_Ambar_Expiatorio", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.56, 0.14],
    doubleSided: true,
  });

  // Warm Zero-Blue Palette from WORK_QUEUE + complementary tones
  const colSand = hexToLinear("#DFC5A2");
  const colSandDeep = hexToLinear("#C9A173");
  const colSandLight = hexToLinear("#EBD7BA");
  const colTerra = hexToLinear("#8E4B32");
  const colSlate = hexToLinear("#3A3632");
  const colRecinto = hexToLinear("#4B433D");
  const colRecintoDark = hexToLinear("#2E2926");
  const colWood = hexToLinear("#6B3E26");
  const colBronze = hexToLinear("#A87943");
  const colIron = hexToLinear("#282320");
  const colEmerald = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#437A54");
  const colPrimavera = hexToLinear("#D99B38");
  const colAmber = hexToLinear("#FFB74D");
  const colOrangeWarm = hexToLinear("#E67E22");
  const colGold = hexToLinear("#D8A64E");

  const winCols = {
    stone: colSand,
    stoneTrim: colSandLight,
    iron: colIron,
    amber: colAmber,
    terracotta: colTerra,
    emerald: colEmerald,
    gold: colGold,
    orangeWarm: colOrangeWarm,
  };

  // Spatial Footprint:
  //   Apron base: X in [-22.0, +22.0] (44.0m), Z in [-32.0, +32.0] (64.0m), minY = 0.0000m
  //   0.16m Atrium Plaza Plinth: X in [-20.8, +20.8], Z in [-30.6, +28.4], top Y = 0.160m
  //   Temple Stylobate Podium: X in [-14.8, +14.8], Z in [-25.6, +18.4], top Y = 0.640m (3 steps!)
  //   Front +Z Triple Portal Facade: strictly at Z = +18.00m
  //   entrance_main clear opening: X in [-1.60, +1.60] (3.20m), Y in [0.64, 4.64+] (4.0m+ clear), hollow vestibule Z = +11.6..+18.0 (6.4m deep!)
  //   Crossing Flèche Spire apex: Y = 52.00m exact!

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (minY = 0.0000 m, 0.16m Atrium Curb + Broad Steps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolPaver = createPrimPool(grp, matPlazaPaver, "l87_atrium_pavers");
    const poolStone = createPrimPool(grp, matCantera, "l87_plinth_steps");
    const poolTrim = createPrimPool(grp, matCanteraCarved, "l87_curb_trim");

    // Strict Y = 0.0000m perimeter basalt apron slab (44m x 64m)
    poolPaver.get(64).addBox(0, 0.015, 0, 44.0, 0.030, 64.0, colRecintoDark, { groundY: 0.0 });

    // Raised 0.16m Atrium Plaza Paving Patch with subtle porphyry/cantera checkerboard pattern
    addParametricPatch(
      poolPaver,
      44,
      56,
      (u, v) => {
        const x = -20.8 + u * 41.6;
        const z = -30.6 + v * 59.0;
        const seam = Math.abs(Math.sin(x * Math.PI * 0.5)) < 0.06 || Math.abs(Math.sin(z * Math.PI * 0.5)) < 0.06 ? -0.004 : 0.0;
        return [x, 0.160 + seam, z];
      },
      (u, v) => {
        const x = -20.8 + u * 41.6;
        const z = -30.6 + v * 59.0;
        // Central processional carpet runner aligned with entrance_main
        if (Math.abs(x) < 3.6 && z > 18.0 && z < 28.4) {
          return Math.abs(x) > 3.1 ? colTerra : (Math.floor((z + 40) * 0.8) % 2 === 0 ? colSandLight : colSand);
        }
        const cx = Math.floor(u * 22);
        const cz = Math.floor(v * 28);
        if ((cx + cz) % 4 === 0) return colSandDeep;
        if ((cx + cz) % 2 === 0) return colSand;
        return colRecinto;
      },
      { groundY: 0.0, uvScaleU: 20, uvScaleV: 29 }
    );

    // Beveled 0.16m Outer Atrium Curbs (with smooth front ramp opening along X in [-8.0, +8.0])
    const mbCb = poolTrim.get(1500);
    mbCb.addBox(-14.4, 0.085, 28.35, 12.8, 0.165, 0.36, colSandDeep, { groundY: 0.0 });
    mbCb.addBox(14.4, 0.085, 28.35, 12.8, 0.165, 0.36, colSandDeep, { groundY: 0.0 });
    mbCb.addBox(0, 0.085, -30.55, 41.8, 0.165, 0.36, colSandDeep, { groundY: 0.0 });
    mbCb.addBox(-20.75, 0.085, -1.1, 0.36, 0.165, 59.0, colSandDeep, { groundY: 0.0 });
    mbCb.addBox(20.75, 0.085, -1.1, 0.36, 0.165, 59.0, colSandDeep, { groundY: 0.0 });

    // Front approach stair step transitioning street apron Y=0.03 -> atrium Y=0.16 across X in [-8.0, +8.0]
    const mbSt = poolStone.get(2500);
    mbSt.addBox(0, 0.065, 28.90, 16.0, 0.080, 0.65, colSandLight, { groundY: 0.0 });
    mbSt.addBox(0, 0.125, 28.42, 16.0, 0.070, 0.55, colSandLight, { groundY: 0.0 });

    // Temple Stylobate Podium (Y = 0.16 -> 0.64m, 3 wide risers)
    mbSt.addBox(0, 0.40, -3.5, 29.8, 0.48, 44.2, colSandDeep, { groundY: 0.16 });
    mbSt.addBox(0, 0.40, -10.0, 33.4, 0.48, 12.8, colSandDeep, { groundY: 0.16 }); // Transept terrace
    mbSt.addCylinder(0, 0.16, -21.5, 9.2, 9.2, 0.48, 14, colSandDeep, { groundY: 0.16 }); // Apse terrace

    // Broad Front Ceremonial Steps (Z = +18.4..+20.2, width 18.0m)
    for (let s = 0; s < 3; s++) {
      const sy = 0.16 + s * 0.16 + 0.08;
      const sz = 19.80 - s * 0.55;
      mbSt.addBox(0, sy, sz, 18.0 - s * 0.3, 0.16, 0.65, s === 2 ? colSandLight : colSand, { groundY: 0.16 });
      // Side cheek-walls / balustrades framing stairs
      for (const side of [-1, 1]) {
        mbTrimCheck(mbCb, side * (9.2 - s * 0.15), 0.16 + (s + 1) * 0.18, sz, 0.55, 0.36 + s * 0.18, 0.68, colSandDeep);
      }
    }
    // Side & Transept Steps (at X = ±16.7, Z = -7.8)
    for (const side of [-1, 1]) {
      for (let s = 0; s < 3; s++) {
        mbSt.addBox(side * (17.90 - s * 0.48), 0.16 + s * 0.16 + 0.08, -7.8, 0.56, 0.16, 7.6 - s * 0.2, colSand, { groundY: 0.16 });
      }
    }

    // Subtle inlaid compass star medallion in front atrium (X=0, Z=+23.8)
    mbTrimCheck(mbCb, 0, 0.164, 23.8, 4.6, 0.012, 0.46, colTerra);
    mbTrimCheck(mbCb, 0, 0.164, 23.8, 0.46, 0.012, 4.6, colTerra);
    poolTrim.get(512).addRing(0, 0.161, 23.8, 1.95, 2.38, 0.016, 24, colTerra, { groundY: 0.16 });
    poolTrim.get(512).addRing(0, 0.161, 23.8, 0.90, 1.18, 0.018, 16, colSandLight, { groundY: 0.16 });

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // Helper to keep box calls concise
  function mbTrimCheck(mb, cx, cy, cz, sx, sy, sz, col) {
    mb.addBox(cx, cy, cz, sx, sy, sz, col, { groundY: 0.16 });
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (Cantera Nave, Side Aisles, Transepts, Apse — ZERO obstruction of vestibule!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolWall = createPrimPool(grp, matCantera, "l87_nave_walls");
    const poolBase = createPrimPool(grp, matCanteraCarved, "l87_ashlar_courses");

    const mbW = poolWall.get(8000);
    const mbB = poolBase.get(4000);

    // Side Aisles (Left X: -11.4..-6.4, Right X: +6.4..+11.4, Z: -21.5..+18.0, Y: 0.64..12.4)
    for (const side of [-1, 1]) {
      mbW.addBox(side * 8.9, 6.52, -1.75, 5.0, 11.76, 39.5, colSand, { groundY: 0.64 });
      // Molded lower stone ashlar dado band
      mbB.addBox(side * 8.95, 1.24, -1.75, 5.24, 1.20, 39.75, colSandDeep, { groundY: 0.64 });
      // Subtle bay wall pilasters along exterior side aisles
      for (const bz of [17.4, 12.6, 7.8, 3.0, -1.8, -13.6, -18.0, -21.2]) {
        mbB.addBox(side * 11.55, 6.52, bz, 0.56, 11.76, 0.72, colSandDeep, { groundY: 0.64 });
      }
    }

    // Upper Clerestory Nave Volume (starts at Y = 7.8m over vestibule Z = 11.6..18.0, ZERO clash with vestibule!)
    mbW.addBox(0, 15.7, 14.5, 13.6, 15.8, 6.2, colSand, { groundY: 7.8 }); // Over vestibule
    mbW.addBox(0, 12.12, -4.95, 13.6, 22.96, 33.1, colSand, { groundY: 0.64 }); // Behind vestibule (Z: -21.5..+11.6)

    // Lower front side piers flanking the hollow vestibule (X: ±4.6..±6.8, Z: +11.6..+18.0, Y: 0.64..7.8)
    for (const side of [-1, 1]) {
      mbW.addBox(side * 5.7, 4.22, 14.8, 2.2, 7.16, 6.4, colSand, { groundY: 0.64 });
    }

    // Front Upper Gable Facade Wall (Z = +17.5..+18.0) with TRUE open portal cutout X in [-1.66, +1.66], Y in [0.64, 5.00]
    addParametricPatch(
      poolWall,
      36,
      28,
      (u, v) => {
        const x = -6.8 + u * 13.6;
        const y = 0.64 + v * 22.96;
        const rust = 0.025 * Math.abs(Math.sin(y * Math.PI * 1.4));
        return [x, y, 17.98 + rust];
      },
      (u, v) => {
        const y = 0.64 + v * 22.96;
        return y < 2.1 ? colSandDeep : (Math.floor(y * 1.2) % 2 === 0 ? colSand : colSandLight);
      },
      {
        groundY: 0.64,
        uvScaleU: 7,
        uvScaleV: 11,
        skipCell: (uMid, vMid) => {
          const x = -6.8 + uMid * 13.6;
          const y = 0.64 + vMid * 22.96;
          return Math.abs(x) < 1.68 && y < 5.10;
        },
      }
    );

    // Front Wall inner face above portal & flanking jambs so thickness looks solid at Y > 5.0
    mbW.addBox(0, 6.45, 17.78, 3.6, 2.75, 0.42, colSandDeep, { groundY: 5.0 });
    mbW.addBox(-3.15, 4.22, 17.78, 2.95, 7.16, 0.42, colSandDeep, { groundY: 0.64 });
    mbW.addBox(3.15, 4.22, 17.78, 2.95, 7.16, 0.42, colSandDeep, { groundY: 0.64 });

    // Clerestory Vertical Stone Pilasters along -X/+X Nave Walls
    for (const side of [-1, 1]) {
      for (const bz of [13.0, 8.2, 3.4, -1.4, -14.8, -19.0]) {
        mbB.addBox(side * 6.95, 18.0, bz, 0.56, 11.4, 0.72, colSandDeep, { groundY: 12.2 });
      }
    }

    // Transept Arms (Latin Cross: X in [-15.2, +15.2], Z in [-12.2, -3.4], Y: 0.64..23.2)
    for (const side of [-1, 1]) {
      mbW.addBox(side * 10.9, 11.92, -7.8, 8.6, 22.56, 8.8, colSand, { groundY: 0.64 });
      mbB.addBox(side * 10.95, 1.32, -7.8, 8.85, 1.36, 9.05, colSandDeep, { groundY: 0.64 });
      // Diagonal corner buttresses on transept ends
      for (const sz of [-1, 1]) {
        mbB.addBox(side * 15.35, 11.2, -7.8 + sz * 4.35, 1.35, 21.1, 1.35, colSandDeep, { groundY: 0.64 });
      }
    }

    // 7-Sided Polygonal Apse / Chevet (centered at X=0, Z=-21.5, radius 6.6m reaching Z=-28.1)
    mbW.addCylinder(0, 0.64, -21.5, 6.65, 6.55, 22.16, 14, colSand, {
      phase: Math.PI / 14,
      groundY: 0.64,
    });
    mbB.addCylinder(0, 0.64, -21.5, 6.95, 6.80, 1.55, 14, colSandDeep, {
      phase: Math.PI / 14,
      groundY: 0.64,
    });
    // Ambulatory lower curved aisle base around apse
    mbW.addCylinder(0, 0.64, -21.5, 8.20, 8.10, 11.2, 14, shadeColor(colSand, 0.96), {
      phase: Math.PI / 14,
      groundY: 0.64,
    });

    // Parametric stone masonry courses along exterior side walls for tactile visual density
    for (const side of [-1, 1]) {
      addParametricPatch(
        poolWall,
        36,
        16,
        (u, v) => {
          const z = -21.2 + u * 38.8;
          const y = 0.64 + v * 11.6;
          return [side * (11.42 + 0.02 * Math.sin(u * Math.PI * 16) * Math.sin(v * Math.PI * 10)), y, z];
        },
        (u, v) => (Math.floor(v * 14) % 2 === 0 ? colSand : colSandLight),
        { flip: side < 0, groundY: 0.64, uvScaleU: 18, uvScaleV: 6 }
      );
    }

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Sculpted_Facade_Or_Colonade (Triple Pointed Portals, Twin Front Towers, Flying Buttresses, Triforium)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matCantera, "l87_gothic_sculpt");
    const poolCarve = createPrimPool(grp, matCanteraCarved, "l87_gothic_carvings");
    const poolDark = createPrimPool(grp, matBronzeIron, "l87_portal_iron_doors");
    const poolWood = createPrimPool(grp, matSlateRoof, "l87_side_oak_doors");

    const mbS = poolStone.get(16000);
    const mbC = poolCarve.get(16000);
    const mbD = poolDark.get(6000);
    const mbO = poolWood.get(3000);

    // --- Front Grand Central Pointed Triple-Archivolt Portal at Z = +18.0 (OPEN X in [-1.60,+1.60], Y in [0.64, 4.64+]) ---
    mbC.addArch(0, 0.64, 17.95, 4.20, 5.60, 0.85, 0.50, 18, colSandLight, {
      pointed: true,
      spandrel: false,
      keystone: true,
      groundY: 0.64,
    });
    const archRings = [
      { w: 5.00, h: 6.10, d: 0.52, t: 0.42, z: 18.28 },
      { w: 5.84, h: 6.60, d: 0.48, t: 0.44, z: 18.62 },
      { w: 6.72, h: 7.15, d: 0.46, t: 0.46, z: 18.96 },
    ];
    for (const ar of archRings) {
      mbC.addArch(0, 0.64, ar.z, ar.w, ar.h, ar.d, ar.t, 18, colSand, {
        pointed: true,
        spandrel: false,
        keystone: true,
        groundY: 0.64,
      });
    }
    // Clustered Gothic jamb colonnettes framing the recessed stepped portal (leaving X in [-1.60,+1.60] wide open!)
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const jx = side * (2.06 + k * 0.40);
        const jz = 18.22 + k * 0.34;
        mbC.addCylinder(jx, 0.64, jz, 0.14, 0.12, 4.35 + k * 0.12, 10, colSandLight, { groundY: 0.64 });
        mbS.addBox(jx, 5.08 + k * 0.12, jz, 0.36, 0.24, 0.36, colSandDeep, { groundY: 4.8 });
      }
      // Flanking pinnacle piers of central portal
      mbS.addBox(side * 3.85, 4.80, 18.88, 1.15, 8.32, 1.25, colSandDeep, { groundY: 0.64 });
      addPinnacleSpire(mbC, mbD, side * 3.85, 8.96, 18.88, 0.48, 3.2, 4.0, 4, colSandLight, colSandDeep, { groundY: 8.9 });
    }
    // Soaring Central Portal Wimperg (Gothic gablet rising cleanly above Y=7.8m to Y=14.0m)
    addGableWallTriangle(mbS, 0, 7.80, 19.00, 3.70, 5.65, 0.48, colSand, { groundY: 7.8 });
    addGableWallTriangle(mbC, 0, 8.15, 19.26, 2.75, 4.10, 0.16, colSandDeep, { groundY: 8.1 });
    // Carved medallion on central gablet
    for (let i = 0; i < 12; i++) {
      const a0 = (TAU * i) / 12;
      const a1 = (TAU * (i + 1)) / 12;
      mbC.addTube(
        [
          [Math.cos(a0) * 0.78, 9.8 + Math.sin(a0) * 0.78, 19.34],
          [Math.cos(a1) * 0.78, 9.8 + Math.sin(a1) * 0.78, 19.34],
        ],
        0.09,
        6,
        colSandLight,
        { groundY: 9.0 }
      );
    }
    // Crocket blocks along gablet slopes
    for (let k = 1; k <= 6; k++) {
      const t = k / 7;
      for (const side of [-1, 1]) {
        mbC.addBox(side * 3.65 * (1 - t), 7.9 + 5.65 * t, 19.12, 0.24, 0.34, 0.32, colSandLight, { groundY: 7.8 });
      }
    }
    mbD.addCylinder(0, 13.45, 19.06, 0.08, 0.05, 1.45, 8, colGold, { groundY: 13.4 });
    mbD.addBox(0, 14.32, 19.06, 0.75, 0.12, 0.10, colGold, { groundY: 13.4 });

    // --- Twin Flanking Front Side Portals (X = ±8.8, Z = +18.0) ---
    for (const side of [-1, 1]) {
      const px = side * 8.85;
      mbC.addArch(px, 0.64, 18.22, 3.60, 5.10, 0.72, 0.42, 14, colSandLight, {
        pointed: true,
        spandrel: true,
        keystone: true,
        groundY: 0.64,
      });
      mbC.addArch(px, 0.64, 18.62, 4.30, 5.55, 0.46, 0.36, 14, colSand, {
        pointed: true,
        spandrel: false,
        groundY: 0.64,
      });
      // Recessed carved dark oak/bronze double doors
      mbO.addBox(px, 2.38, 18.02, 2.65, 3.45, 0.16, colWood, { groundY: 0.64 });
      mbD.addBox(px, 2.38, 18.12, 0.08, 3.45, 0.06, colBronze, { groundY: 0.64 });
      addGableWallTriangle(mbS, px, 6.20, 18.62, 2.35, 3.20, 0.36, colSand, { groundY: 6.2 });
      addPinnacleSpire(mbC, mbD, px, 9.40, 18.62, 0.24, 0.65, 1.35, 2, colSandLight, colSandDeep, { groundY: 9.4 });
    }

    // --- Front Triforium Blind Pointed Arcade Gallery (Y = 12.9..15.8m, spanning between towers) ---
    mbC.addArcadeRow(0, 12.9, 18.22, 7, 1.85, 2.85, 0.46, 0.28, colSandLight, {
      pointed: true,
      segs: 10,
      groundY: 12.9,
      keystone: false,
    });

    // --- Central Front Grand Neo-Gothic Gable (Y = 23.6..33.6m, Z = +18.0) ---
    addGableWallTriangle(mbS, 0, 23.6, 17.75, 6.95, 9.8, 0.68, colSand, { groundY: 23.6 });
    addGableWallTriangle(mbC, 0, 24.1, 18.12, 5.5, 7.6, 0.18, colSandDeep, { groundY: 24.1 });
    for (let k = 1; k <= 8; k++) {
      const t = k / 9;
      for (const side of [-1, 1]) {
        mbC.addBox(side * 6.9 * (1 - t), 23.7 + 9.8 * t, 17.95, 0.30, 0.44, 0.36, colSandLight, { groundY: 23.6 });
      }
    }
    mbD.addCylinder(0, 33.4, 17.85, 0.11, 0.06, 2.95, 8, colGold, { groundY: 33.4 });
    mbD.addBox(0, 35.3, 17.85, 1.35, 0.16, 0.14, colGold, { groundY: 33.4 });

    // --- Twin Front Corner Neo-Gothic Buttress Bell-Towers (X = ±11.2, Z = +17.2, spire tip ~44.8m) ---
    for (const side of [-1, 1]) {
      const tx = side * 11.25;
      const tz = 17.15;
      // Lower massive square tower pier
      mbS.addBox(tx, 7.0, tz, 4.4, 12.72, 4.4, colSand, { groundY: 0.64 });
      // Mid stage slightly stepped in
      mbS.addBox(tx, 17.5, tz, 3.8, 8.4, 3.8, colSand, { groundY: 13.0 });
      // Belfry stage with molded cornice collars
      mbS.addBox(tx, 25.0, tz, 3.3, 6.8, 3.3, colSandLight, { groundY: 21.0 });
      mbC.addBox(tx, 13.4, tz, 4.7, 0.52, 4.7, colSandDeep, { groundY: 13.0 });
      mbC.addBox(tx, 21.7, tz, 4.1, 0.48, 4.1, colSandDeep, { groundY: 21.0 });
      mbC.addBox(tx, 28.5, tz, 3.65, 0.56, 3.65, colSandDeep, { groundY: 28.0 });

      // Corner buttress strips climbing all 3 tower stages
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          mbC.addBox(tx + sx * 2.15, 7.0, tz + sz * 2.15, 0.68, 12.8, 0.68, colSandDeep, { groundY: 0.64 });
          mbC.addBox(tx + sx * 1.85, 17.5, tz + sz * 1.85, 0.56, 8.4, 0.56, colSandDeep, { groundY: 13.0 });
          // Clustered corner spire pinnacles crowning each tower belfry!
          addPinnacleSpire(
            mbC, mbD,
            tx + sx * 1.56, 28.75, tz + sz * 1.56,
            0.34, 2.8, 4.2, 4,
            colSandLight, colSandDeep,
            { groundY: 28.5 }
          );
        }
      }
      // Steep octagonal central bell-tower spire (Y = 28.75..43.8m + finial -> 44.8m)
      mbC.addCylinder(tx, 28.75, tz, 1.48, 1.40, 2.6, 8, colSandLight, { phase: Math.PI / 8, groundY: 28.5 });
      mbC.addCylinder(tx, 31.35, tz, 1.44, 0.08, 12.1, 8, colSand, { phase: Math.PI / 8, groundY: 31.0 });
      for (let tier = 1; tier <= 6; tier++) {
        const frac = tier / 7.2;
        const cy = 31.35 + 12.1 * frac;
        const cr = 1.44 * (1 - frac * 0.90) + 0.05;
        for (let k = 0; k < 4; k++) {
          const ang = (k * Math.PI) / 2 + Math.PI / 4;
          mbC.addBox(tx + Math.cos(ang) * cr, cy, tz + Math.sin(ang) * cr, 0.22, 0.34, 0.22, colSandLight, { yaw: -ang, groundY: 31.0 });
        }
      }
      mbD.addSphere(tx, 43.55, tz, 0.24, 0.24, 0.24, 8, 10, colGold, { groundY: 43.0 });
      mbD.addCylinder(tx, 43.75, tz, 0.06, 0.03, 1.25, 6, colGold, { groundY: 43.5 });
      mbD.addBox(tx, 44.52, tz, 0.65, 0.10, 0.08, colGold, { groundY: 43.5 });

      // Dark louver arches recessed on tower belfry 4 faces
      for (let f = 0; f < 4; f++) {
        const fYaw = (f * Math.PI) / 2;
        const lx = tx + Math.sin(fYaw) * 1.68;
        const lz = tz + Math.cos(fYaw) * 1.68;
        mbC.addArch(lx, 22.8, lz, 1.55, 4.4, 0.28, 0.22, 10, colSandDeep, {
          yaw: fYaw,
          pointed: true,
          spandrel: false,
          groundY: 22.0,
        });
        mbD.addBox(lx - Math.sin(fYaw) * 0.08, 24.4, lz - Math.cos(fYaw) * 0.08, 1.05, 3.1, 0.10, colIron, {
          yaw: fYaw,
          groundY: 22.0,
        });
      }
    }

    // --- 12 Authentic Stepped Gothic Flying Buttresses (Nave + Choir) ---
    const buttressZs = [13.0, 8.2, 3.4, -1.4, -14.8, -19.0];
    for (const side of [-1, 1]) {
      for (const bz of buttressZs) {
        const ox = side * 13.55;
        // Massive stepped outer buttress pier
        mbS.addBox(ox, 4.4, bz, 1.75, 7.52, 1.15, colSandDeep, { groundY: 0.64 });
        mbS.addBox(ox - side * 0.18, 10.6, bz, 1.40, 4.9, 1.02, colSand, { groundY: 8.1 });
        mbS.addBox(ox - side * 0.34, 15.0, bz, 1.10, 3.9, 0.88, colSandLight, { groundY: 13.0 });
        // Tall corner pinnacle crowning every flying buttress pier!
        addPinnacleSpire(
          mbC, mbD,
          ox - side * 0.34, 16.95, bz,
          0.42, 2.8, 3.6, 3,
          colSandLight, colSandDeep,
          { groundY: 16.8 }
        );

        // Twin Flying Buttress Stone Flyer Arches (lower + upper tiers!) leaping over side-aisle roof to clerestory wall
        for (const [yOuter, yInner] of [[12.6, 15.8], [16.1, 19.6]]) {
          const pts = [];
          const steps = 10;
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const px = (ox - side * 0.62) + ((side * 6.82) - (ox - side * 0.62)) * t;
            const archSag = Math.sin(t * Math.PI) * 1.15;
            const py = yOuter + (yInner - yOuter) * t + archSag;
            pts.push([px, py, bz]);
          }
          mbC.addTube(pts, 0.28, 6, colSand, { groundY: yOuter - 1 });
          // Coping bar riding cleanly above each flyer arch
          for (let i = 0; i < steps; i++) {
            const p0 = pts[i], p1 = pts[i + 1];
            mbS.addBox((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5 + 0.32, bz, 0.72, 0.24, 0.44, colSandLight, { groundY: yOuter - 1 });
          }
        }
      }
    }

    // --- Radiating Apse Buttress Piers + Flyers around East Chevet (-Z) ---
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + ((i + 0.5) / 7) * Math.PI; // -Z semicircle
      const cosA = Math.cos(a), sinA = Math.sin(a);
      const bx = cosA * 8.45;
      const bz = -21.5 + sinA * 8.45;
      const yaw = Math.atan2(cosA, sinA);
      mbS.addBox(bx, 7.2, bz, 0.92, 13.12, 1.35, colSandDeep, { yaw, groundY: 0.64 });
      addPinnacleSpire(mbC, mbD, bx, 13.76, bz, 0.34, 2.2, 2.8, 2, colSandLight, colSandDeep, { groundY: 13.7 });
      // Flyer leaping inward to apse drum
      const ix = cosA * 6.55;
      const iz = -21.5 + sinA * 6.55;
      mbC.addTube([[bx * 0.96, 13.2, bz + (bz + 21.5) * -0.02], [(bx + ix) * 0.5, 16.0, (bz + iz) * 0.5], [ix, 17.8, iz]], 0.24, 6, colSand, { groundY: 13.0 });
    }

    // --- Transept Side Portals & Gables (X = ±15.2, Z = -7.8) ---
    for (const side of [-1, 1]) {
      const tx = side * 15.25;
      const tYaw = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      mbC.addArch(tx + side * 0.22, 0.64, -7.8, 4.4, 5.8, 0.72, 0.44, 14, colSandLight, {
        yaw: tYaw,
        pointed: true,
        spandrel: true,
        keystone: true,
        groundY: 0.64,
      });
      mbO.addBox(tx, 2.45, -7.8, 0.16, 3.6, 3.1, colWood, { groundY: 0.64 });
      // Transept upper gable + pinnacles
      addGableWallTriangle(mbS, side * 15.05, 23.2, -7.8, 4.4, 6.2, 0.48, colSand, { yaw: tYaw, groundY: 23.2 });
      addPinnacleSpire(mbC, mbD, side * 15.35, 21.7, -12.15, 0.46, 2.8, 3.8, 3, colSandLight, colSandDeep, { groundY: 21.7 });
      addPinnacleSpire(mbC, mbD, side * 15.35, 21.7, -3.45, 0.46, 2.8, 3.8, 3, colSandLight, colSandDeep, { groundY: 21.7 });
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Recessed_Glazing_And_Frames (Grand Front Rose Window + Transept Roses + Stained-Glass Lancets)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolFrame = createPrimPool(grp, matCanteraCarved, "l87_tracery_frames");
    const poolGlass = createPrimPool(grp, matStainedGlass, "l87_stained_glass");
    const poolGlow = createPrimPool(grp, matWarmAmberOled, "l87_stained_glow");

    const mbF = poolFrame.get(18000);
    const mbG = poolGlass.get(12000);
    const mbL = poolGlow.get(12000);

    // Grand Iconic Front Rose Window (X=0, Y=19.8, Z=+18.06, radius 3.65m, 12 spokes!)
    addRoseWindow(mbF, mbG, mbL, 0, 19.8, 18.06, 3.65, 12, 0, winCols, { groundY: 16.0, depth: 0.72 });

    // Flanking Front Side-Aisle Upper Lancets above Side Portals
    for (const side of [-1, 1]) {
      addLancetWindow(mbF, mbG, mbL, side * 8.85, 8.6, 18.08, 1.55, 3.2, 0, winCols, { groundY: 8.6 });
    }

    // Twin Transept Rose Windows (X = ±15.26, Y = 17.8, Z = -7.8, radius 2.65m, 8 spokes)
    for (const side of [-1, 1]) {
      addRoseWindow(mbF, mbG, mbL, side * 15.26, 17.8, -7.8, 2.65, 8, side > 0 ? Math.PI / 2 : -Math.PI / 2, winCols, {
        groundY: 15.0,
        depth: 0.62,
      });
    }

    // Clerestory Tall Lancet Windows (4 nave bays + 2 choir bays x 2 sides)
    const clerestoryZs = [15.4, 10.6, 5.8, 1.0, -16.9];
    for (const side of [-1, 1]) {
      const yaw = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      for (let i = 0; i < clerestoryZs.length; i++) {
        addLancetWindow(mbF, mbG, mbL, side * 6.88, 15.6, clerestoryZs[i], 1.75, 5.8, yaw, winCols, {
          groundY: 15.6,
          glassCol: i % 2 === 0 ? colAmber : colEmerald,
        });
      }
      // Side Aisle Lower Lancet Windows
      const aisleZs = [15.4, 10.6, 5.8, 1.0, -16.0, -19.8];
      for (let i = 0; i < aisleZs.length; i++) {
        addLancetWindow(mbF, mbG, mbL, side * 11.50, 3.6, aisleZs[i], 1.55, 6.2, yaw, winCols, {
          groundY: 3.6,
          glassCol: i % 3 === 0 ? colTerra : i % 3 === 1 ? colAmber : colEmerald,
        });
      }
    }

    // 6 Radiating Apse Clerestory Lancets (curving smoothly around -Z east chevet)
    for (let i = 0; i < 6; i++) {
      const a = Math.PI + ((i + 1) / 7) * Math.PI;
      const wx = Math.cos(a) * 6.72;
      const wz = -21.5 + Math.sin(a) * 6.72;
      const yaw = Math.atan2(Math.cos(a), Math.sin(a));
      addLancetWindow(mbF, mbG, mbL, wx, 13.8, wz, 1.25, 6.4, yaw, winCols, {
        groundY: 13.8,
        glassCol: i % 2 === 0 ? colAmber : colTerra,
      });
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Cornice_And_Parapet_Trim (Molded Cornices, Pierced Gothic Balustrades, Warm Amber Grazing Strips)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolTrim = createPrimPool(grp, matCanteraCarved, "l87_cornices_parapets");
    const poolGlow = createPrimPool(grp, matWarmAmberOled, "l87_warm_grazing_strips");

    const mbT = poolTrim.get(16000);
    const mbG = poolGlow.get(4000);

    // Molded cornices wrapping upper nave clerestory, side aisles, and transept rooflines
    mbT.addCorniceProfile(0, 23.0, -2.0, 0, 0.56, null, colSandLight, {
      wrapRect: [13.9, 39.2],
      height: 0.62,
      groundY: 22.8,
    });
    mbT.addCorniceProfile(0, 12.15, -1.75, 0, 0.48, null, colSandLight, {
      wrapRect: [23.1, 39.8],
      height: 0.50,
      groundY: 12.0,
    });
    mbT.addCorniceProfile(0, 22.65, -7.8, 0, 0.52, null, colSandLight, {
      wrapRect: [30.7, 9.1],
      height: 0.56,
      groundY: 22.4,
    });
    // Apse polygonal cornice ring
    mbT.addRing(0, 22.35, -21.5, 6.2, 7.05, 0.60, 14, colSandLight, { phase: Math.PI / 14, groundY: 22.2 });
    mbT.addRing(0, 11.45, -21.5, 7.8, 8.55, 0.46, 14, colSandLight, { phase: Math.PI / 14, groundY: 11.3 });

    // Horizontal drip stringcourses wrapping side aisles & front facade
    mbT.addBox(0, 12.25, 18.08, 23.4, 0.34, 0.46, colSandDeep, { groundY: 12.0 });
    mbT.addBox(0, 16.05, 18.08, 13.8, 0.30, 0.42, colSandDeep, { groundY: 15.8 });
    mbT.addBox(0, 23.58, 18.08, 14.2, 0.38, 0.50, colSandLight, { groundY: 23.4 });

    // Pierced Gothic Balustrade Parapets running along side aisles & upper clerestory eaves
    const addBalustrade = (x0, z0, x1, z1, yBase, height) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const count = Math.max(2, Math.round(len / 0.85));
      const dx = (x1 - x0) / len;
      const dz = (z1 - z0) / len;
      const yaw = Math.atan2(dx, dz);
      // Top coping rail & bottom rail
      mbT.addBox((x0 + x1) * 0.5, yBase + height, (z0 + z1) * 0.5, 0.24, 0.16, len, colSandLight, { yaw, groundY: yBase });
      mbT.addBox((x0 + x1) * 0.5, yBase + 0.12, (z0 + z1) * 0.5, 0.26, 0.22, len, colSandDeep, { yaw, groundY: yBase });
      for (let i = 0; i <= count; i++) {
        const px = x0 + (x1 - x0) * (i / count);
        const pz = z0 + (z1 - z0) * (i / count);
        mbT.addBox(px, yBase + height * 0.5, pz, 0.16, height, 0.16, colSand, { yaw, groundY: yBase });
        if (i % 4 === 0) {
          mbT.addBox(px, yBase + height + 0.22, pz, 0.24, 0.34, 0.24, colSandLight, { yaw, groundY: yBase });
        }
      }
    };

    for (const side of [-1, 1]) {
      addBalustrade(side * 11.45, 17.5, side * 11.45, -2.8, 12.65, 1.05);
      addBalustrade(side * 11.45, -12.6, side * 11.45, -21.2, 12.65, 1.05);
      addBalustrade(side * 6.95, 17.2, side * 6.95, -2.8, 23.62, 1.15);
      addBalustrade(side * 6.95, -12.6, side * 6.95, -21.0, 23.62, 1.15);
    }

    // Night-ready Warm Amber OLED Architectural Grazing Strips tucked beneath cornices
    for (const side of [-1, 1]) {
      mbG.addBox(side * 11.62, 12.08, 6.8, 0.05, 0.06, 20.5, colAmber, { groundY: 12.0, aoStrength: 0.02 });
      mbG.addBox(side * 11.62, 12.08, -17.0, 0.05, 0.06, 8.2, colAmber, { groundY: 12.0, aoStrength: 0.02 });
      mbG.addBox(side * 7.12, 22.92, -2.0, 0.06, 0.07, 36.0, colAmber, { groundY: 22.8, aoStrength: 0.02 });
    }
    mbG.addBox(0, 15.92, 18.28, 12.8, 0.06, 0.05, colAmber, { groundY: 15.8, aoStrength: 0.02 });
    mbG.addBox(0, 23.42, 18.30, 13.0, 0.07, 0.06, colAmber, { groundY: 23.3, aoStrength: 0.02 });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Roof_Cupola_Or_Azotea_Detail (Pitched Ribbed Nave/Transept/Apse Roofs + 52.00m Crossing Flèche Spire!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolRoof = createPrimPool(grp, matSlateRoof, "l87_slate_ribbed_roofs");
    const poolStone = createPrimPool(grp, matCanteraCarved, "l87_fleche_stone");
    const poolMetal = createPrimPool(grp, matBronzeIron, "l87_fleche_finial_cross");
    const poolGlow = createPrimPool(grp, matWarmAmberOled, "l87_lantern_glow");

    const mbR = poolRoof.get(16000);
    const mbS = poolStone.get(12000);
    const mbM = poolMetal.get(6000);
    const mbG = poolGlow.get(4000);

    // Main Steep Neo-Gothic Nave Roof (ridge along Z from -21.6 to +17.8, Y = 23.6 -> 32.8m)
    mbR.addGabledRoof(0, 23.6, -1.9, 13.9, 9.2, 39.4, colSlate, {
      ridgeAlong: "z",
      overhang: 0.35,
      thickness: 0.28,
      gableWalls: true,
      gableRgba: colSand,
      groundY: 23.6,
    });
    // Standing-seam dark slate/terracotta ribs along nave slopes + ornamental bronze ridge cresting
    for (let z = -20.8; z <= 17.0; z += 1.8) {
      if (Math.abs(z + 7.8) < 4.5) continue;
      for (const side of [-1, 1]) {
        mbR.addTube(
          [[0, 33.12, z], [side * 7.25, 23.85, z]],
          0.08,
          5,
          shadeColor(colTerra, 0.90),
          { groundY: 23.6 }
        );
      }
      // Small bronze ridge crest fleur-de-lis spike
      mbM.addCylinder(0, 33.16, z, 0.04, 0.02, 0.72, 6, colBronze, { groundY: 33.0 });
      // Gabled roof dormer vents (lucarnes) every 5.4m
      if (Math.abs(Math.round(z) % 5) === 1 && z > -16 && z < 14) {
        for (const side of [-1, 1]) {
          mbS.addBox(side * 4.4, 27.6, z, 1.35, 1.85, 1.15, colSandLight, { groundY: 26.5 });
          mbR.addGabledRoof(side * 4.4, 28.5, z, 1.35, 1.05, 1.25, colSlate, {
            ridgeAlong: "x",
            overhang: 0.14,
            thickness: 0.12,
            groundY: 28.5,
          });
        }
      }
    }

    // Steep Transept Roofs crossing at Z = -7.8 (ridge along X)
    mbR.addGabledRoof(0, 23.2, -7.8, 30.6, 8.9, 9.0, colSlate, {
      ridgeAlong: "x",
      overhang: 0.35,
      thickness: 0.26,
      gableWalls: false,
      groundY: 23.2,
    });
    for (let x = -14.2; x <= 14.2; x += 1.9) {
      if (Math.abs(x) < 4.5) continue;
      for (const sz of [-1, 1]) {
        mbR.addTube([[x, 32.36, -7.8], [x, 23.45, -7.8 + sz * 4.82]], 0.075, 5, shadeColor(colTerra, 0.90), { groundY: 23.2 });
      }
    }

    // Polygonal Apse Conical Roof (centered at 0, 22.8, -21.5)
    mbR.addCylinder(0, 22.8, -21.5, 6.85, 0.18, 9.8, 14, colSlate, { phase: Math.PI / 14, groundY: 22.8 });
    // Ambulatory lean-to roof around apse
    mbR.addCylinder(0, 11.8, -21.5, 8.35, 6.55, 2.2, 14, shadeColor(colSlate, 1.05), { phase: Math.PI / 14, groundY: 11.8 });

    // Sloped Side-Aisle Lean-To Roofs (X = ±6.75..±11.55, Y = 12.6..14.9m)
    for (const side of [-1, 1]) {
      for (const [z0, z1] of [[-3.4, 18.0], [-21.5, -12.2]]) {
        const zc = (z0 + z1) * 0.5;
        const dz = z1 - z0;
        const pInTop = [side * 6.75, 14.95, z1];
        const pInBot = [side * 6.75, 14.95, z0];
        const pOutTop = [side * 11.58, 12.62, z1];
        const pOutBot = [side * 11.58, 12.62, z0];
        if (side > 0) {
          mbR.addFlatQuad(pInTop, pOutTop, pOutBot, pInBot, colSlate, { groundY: 12.6 });
        } else {
          mbR.addFlatQuad(pOutTop, pInTop, pInBot, pOutBot, colSlate, { groundY: 12.6 });
        }
        // Standing seam ribs on aisle roof
        const nRib = Math.max(4, Math.round(dz / 1.45));
        for (let r = 0; r <= nRib; r++) {
          const rz = z0 + (dz * r) / nRib;
          mbR.addTube([[side * 6.75, 15.0, rz], [side * 11.58, 12.68, rz]], 0.06, 5, shadeColor(colTerra, 0.92), { groundY: 12.6 });
        }
      }
    }

    // --- Iconic Central Crossing Flèche & Lantern Spire at (0, 23.6, -7.8) rising to EXACT Y = 52.00m ---
    const fz = -7.8;
    // Heavy octagonal stone drum base rising cleanly out of roof crossing
    mbS.addCylinder(0, 29.8, fz, 3.65, 3.45, 3.8, 8, colSand, { phase: Math.PI / 8, groundY: 29.8 });
    mbS.addCylinder(0, 33.6, fz, 3.82, 3.82, 0.56, 8, colSandDeep, { phase: Math.PI / 8, groundY: 33.4 });

    // Openwork Octagonal Lantern Stage (Y = 34.16..38.8m) with glowing warm-amber arched windows
    mbS.addCylinder(0, 34.16, fz, 2.75, 2.65, 4.64, 8, colSandLight, { phase: Math.PI / 8, groundY: 34.0 });
    for (let i = 0; i < 8; i++) {
      const ang = (i * TAU) / 8;
      const lx = Math.sin(ang) * 2.72;
      const lz = fz + Math.cos(ang) * 2.72;
      mbG.addBox(lx, 36.25, lz, 0.92, 2.65, 0.16, colAmber, { yaw: ang, groundY: 34.5, aoStrength: 0.02 });
      mbS.addArch(lx + Math.sin(ang) * 0.12, 34.6, lz + Math.cos(ang) * 0.12, 1.38, 3.6, 0.34, 0.22, 10, colSandLight, {
        yaw: ang,
        pointed: true,
        spandrel: false,
        groundY: 34.5,
      });
      // Slender perimeter pinnacle flying around the octagonal crossing lantern!
      const px = Math.sin(ang + Math.PI / 8) * 3.45;
      const pz = fz + Math.cos(ang + Math.PI / 8) * 3.45;
      addPinnacleSpire(mbS, mbM, px, 34.16, pz, 0.34, 3.8, 3.6, 3, colSandLight, colSandDeep, { groundY: 34.1 });
    }
    mbS.addCylinder(0, 38.8, fz, 3.05, 2.85, 0.56, 8, colSandDeep, { phase: Math.PI / 8, groundY: 38.6 });

    // Slender Tapering Flèche Spire (Y = 39.36..49.2m) + orb + gilded Gothic Cross reaching Y = 52.00m!
    mbS.addCylinder(0, 39.36, fz, 2.45, 0.14, 9.84, 8, shadeColor(colSlate, 1.15), { phase: Math.PI / 8, groundY: 39.3 });
    for (let i = 1; i <= 5; i++) {
      const f = i / 6;
      const ry = 39.36 + 9.84 * f;
      const rr = 2.45 * (1 - f) + 0.12;
      mbM.addRing(0, ry, fz, rr * 0.90, rr + 0.08, 0.16, 8, colGold, { phase: Math.PI / 8, groundY: ry });
    }
    mbM.addSphere(0, 49.42, fz, 0.36, 0.36, 0.36, 8, 12, colGold, { groundY: 49.0 });
    mbM.addCylinder(0, 49.68, fz, 0.09, 0.06, 2.32, 8, colGold, { groundY: 49.5 }); // Top = 52.00m exact!
    mbM.addBox(0, 51.05, fz, 1.38, 0.18, 0.16, colGold, { groundY: 50.8 });

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Plaza_Bollards_Trees_Lamps (10 Off-Asphalt Tree Wells, 24 Bollards, 12 Colonial Lamps, 8 Benches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolWell = createPrimPool(grp, matCanteraCarved, "l87_wells_bollards_benches");
    const poolMetal = createPrimPool(grp, matBronzeIron, "l87_colonial_lamps_grates");
    const poolGlow = createPrimPool(grp, matWarmAmberOled, "l87_lamp_globes");
    const poolTree = createPrimPool(grp, matBotanical, "l87_atrium_trees");

    const mbW = poolWell.get(6000);
    const mbM = poolMetal.get(10000);
    const mbG = poolGlow.get(4000);
    const mbT = poolTree.get(18000);

    // 10 Off-Asphalt Stone Tree Wells (strictly clear of X in [-9.0,+9.0] front promenade & inside ±22m parcel!)
    const wells = [
      [-16.4, 23.8], [-12.0, 23.8], [12.0, 23.8], [16.4, 23.8],
      [-16.8, 12.2], [16.8, 12.2],
      [-16.8, 2.2], [16.8, 2.2],
      [-15.4, -26.2], [15.4, -26.2],
    ];
    for (let i = 0; i < wells.length; i++) {
      const [wx, wz] = wells[i];
      mbW.addRing(wx, 0.16, wz, 1.05, 1.48, 0.34, 14, colSandDeep, { groundY: 0.16 });
      mbM.addRing(wx, 0.165, wz, 0.38, 1.03, 0.03, 14, colIron, { groundY: 0.16 });
      const canopyCol = i % 3 === 0 ? colPrimavera : i % 3 === 1 ? colEmerald : colFoliage;
      mbT.addTreeCluster(wx, 0.16, wz, 1, 0.0, 8.0 + (i % 3) * 0.75, colWood, canopyCol, {
        seed: 8700 + i * 37,
        trunkSegs: 6,
        canopyLatSegs: 5,
        canopyLonSegs: 7,
        groundY: 0.16,
      });
    }

    // 24 Turned-Stone & Cast-Iron Bollards flanking front plaza curb (open central 16m walk!)
    const bollardXs = [-19.6, -17.4, -15.2, -13.0, -10.8, -8.6, 8.6, 10.8, 13.0, 15.2, 17.4, 19.6];
    for (const bx of bollardXs) {
      mbW.addLathe(bx, 0.16, 27.65, [[0.20, 0], [0.22, 0.14], [0.16, 0.24], [0.15, 0.72], [0.19, 0.80], [0.11, 0.96], [0.0, 1.00]], 12, colSandDeep, { groundY: 0.16 });
      mbM.addRing(bx, 0.66, 27.65, 0.14, 0.17, 0.06, 12, colBronze, { groundY: 0.66 });
      // Second inner row near facade edge
      if (Math.abs(bx) > 10.0) {
        mbW.addLathe(bx, 0.16, 20.4, [[0.18, 0], [0.15, 0.65], [0.18, 0.72], [0.0, 0.86]], 10, colRecinto, { groundY: 0.16 });
      }
    }

    // 12 Ornate Guadalajara Colonial Cast-Iron Atrium Lampposts
    const lamps = [
      [-9.8, 25.8], [9.8, 25.8],
      [-9.8, 20.2], [9.8, 20.2],
      [-16.2, 18.0], [16.2, 18.0],
      [-16.2, 7.2], [16.2, 7.2],
      [-18.2, -18.5], [18.2, -18.5],
      [-8.5, -28.6], [8.5, -28.6],
    ];
    for (const [lx, lz] of lamps) {
      mbM.addLathe(lx, 0.16, lz, [[0.28, 0], [0.24, 0.36], [0.14, 0.82], [0.11, 3.65], [0.18, 3.80], [0.10, 4.10]], 12, colIron, { groundY: 0.16 });
      // Scrolled cross-arm lantern crown + warm amber globe
      mbM.addTube([[lx - 0.55, 4.25, lz], [lx - 0.32, 3.98, lz], [lx + 0.32, 3.98, lz], [lx + 0.55, 4.25, lz]], 0.032, 6, colBronze, { groundY: 3.9 });
      for (const sx of [-0.55, 0.55]) {
        mbG.addLathe(lx + sx, 4.25, lz, [[0.0, 0.0], [0.15, 0.10], [0.18, 0.28], [0.08, 0.42], [0.0, 0.46]], 10, colAmber, { groundY: 4.2, aoStrength: 0.02 });
        mbM.addCylinder(lx + sx, 4.68, lz, 0.20, 0.03, 0.22, 6, colIron, { groundY: 4.6 });
      }
      mbG.addSphere(lx, 4.44, lz, 0.18, 0.24, 0.18, 8, 10, colAmber, { groundY: 4.2, aoStrength: 0.02 });
    }

    // 8 Carved Cantera Atrium Benches flanking central processional walkway
    for (const side of [-1, 1]) {
      for (const bz of [25.0, 21.8, 14.8, 9.8]) {
        const bx = side * (bz > 19.0 ? 8.0 : 15.8);
        const yaw = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        mbW.addBox(bx, 0.62, bz, 2.4, 0.14, 0.68, colSandLight, { yaw, groundY: 0.16 });
        mbW.addBox(bx - side * 0.28, 0.96, bz, 2.4, 0.42, 0.10, colSandDeep, { yaw, groundY: 0.16 });
        for (const leg of [-0.88, 0.88]) {
          mbW.addBox(bx, 0.36, bz + leg, 0.62, 0.40, 0.22, colSandDeep, { yaw, groundY: 0.16 });
        }
      }
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // =========================================================================
  // 8. entrance_main (Open +Z 3.2m x 4.0m+ Portal + 6.4m-Deep Vaulted Hollow Narthex Vestibule!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "l87_vestibule_stone");
    const poolCarve = createPrimPool(grp, matCanteraCarved, "l87_vestibule_ribs_fonts");
    const poolWood = createPrimPool(grp, matSlateRoof, "l87_vestibule_open_doors_pews");
    const poolMetal = createPrimPool(grp, matBronzeIron, "l87_vestibule_iron");
    const poolGlow = createPrimPool(grp, matWarmAmberOled, "l87_vestibule_lanterns");

    const mbS = poolStone.get(4000);
    const mbC = poolCarve.get(4000);
    const mbW = poolWood.get(3000);
    const mbM = poolMetal.get(2000);
    const mbG = poolGlow.get(2000);

    // Checkerboard stone vestibule floor at Y = 0.64m (X in [-4.6, +4.6], Z in [+11.6, +18.2])
    addParametricPatch(
      poolStone,
      16,
      12,
      (u, v) => [-4.6 + u * 9.2, 0.645, 11.6 + v * 6.6],
      (u, v) => ((Math.floor(u * 12) + Math.floor(v * 8)) % 2 === 0 ? colSandLight : colTerra),
      { groundY: 0.64, uvScaleU: 4.5, uvScaleV: 3.3 }
    );

    // Side & Rear Enclosed Vestibule Walls (Z: 11.6..18.0) + Groin-Ribbed Vault Ceiling (Y = 7.4m)
    mbS.addBox(-4.52, 4.1, 14.8, 0.24, 6.92, 6.4, colSand, { groundY: 0.64 });
    mbS.addBox(4.52, 4.1, 14.8, 0.24, 6.92, 6.4, colSand, { groundY: 0.64 });
    mbS.addBox(0, 4.1, 11.72, 9.2, 6.92, 0.26, colSandDeep, { groundY: 0.64 });
    mbS.addBox(0, 7.62, 14.8, 9.4, 0.34, 6.6, colSand, { groundY: 7.4 });

    // Intersecting diagonal Gothic vault ribs inside ceiling
    mbC.addTube([[-4.4, 4.8, 17.8], [0, 7.42, 14.8], [4.4, 4.8, 11.8]], 0.16, 6, colSandLight, { groundY: 4.6 });
    mbC.addTube([[4.4, 4.8, 17.8], [0, 7.42, 14.8], [-4.4, 4.8, 11.8]], 0.16, 6, colSandLight, { groundY: 4.6 });
    mbC.addBox(0, 7.36, 14.8, 0.48, 0.22, 0.48, colGold, { groundY: 7.0 });

    // Swung-open Carved Oak & Bronze Portal Double Doors parked flush against interior side jambs!
    for (const side of [-1, 1]) {
      mbW.addBox(side * 1.54, 2.58, 17.05, 0.08, 3.86, 1.52, colWood, { groundY: 0.64 });
      mbM.addBox(side * 1.49, 2.58, 17.05, 0.04, 3.86, 0.10, colBronze, { groundY: 0.64 });
      // Stone Holy-Water Fonts flanking inside entrance
      mbC.addLathe(side * 2.85, 0.64, 16.0, [[0.32, 0], [0.22, 0.18], [0.14, 0.74], [0.46, 0.94], [0.48, 1.06], [0.36, 1.06]], 14, colSandLight, { groundY: 0.64 });
      // Timber Prayer/Waiting Benches tucked along West & East vestibule walls (center 4.8m clear!)
      mbW.addBox(side * 3.85, 1.06, 14.4, 0.62, 0.10, 3.2, colWood, { groundY: 0.64 });
      mbW.addBox(side * 3.85, 0.84, 13.0, 0.56, 0.40, 0.14, colWood, { groundY: 0.64 });
      mbW.addBox(side * 3.85, 0.84, 15.8, 0.56, 0.40, 0.14, colWood, { groundY: 0.64 });
    }

    // Inner Rear Sanctuary Screen Triple Blind Arcade + Warm Backlit Votive Niche (Z = +11.95)
    mbC.addArcadeRow(0, 0.64, 12.02, 3, 2.55, 5.4, 0.44, 0.34, colSandLight, {
      pointed: true,
      segs: 12,
      groundY: 0.64,
    });
    for (const ax of [-2.55, 0, 2.55]) {
      mbG.addBox(ax, 2.95, 11.88, 1.35, 2.85, 0.08, colAmber, { groundY: 1.4, aoStrength: 0.02 });
    }

    // 3 Suspended Wrought-Iron & Amber-Glass Pendant Chandeliers inside Vestibule
    for (const [px, pz] of [[-2.4, 14.8], [0, 14.8], [2.4, 14.8]]) {
      mbM.addCylinder(px, 4.95, pz, 0.024, 0.024, 2.50, 6, colIron, { groundY: 4.8 });
      mbM.addRing(px, 4.82, pz, 0.32, 0.40, 0.10, 12, colBronze, { groundY: 4.8 });
      mbG.addCylinder(px, 4.46, pz, 0.24, 0.28, 0.46, 10, colAmber, { groundY: 4.4, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Build strict hierarchy: rootName (no mesh) -> nonRootParts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = [...nonRootParts];
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }
  const orderedChildren = childNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);

  const entrances = [
    {
      id: "entrance_main",
      streetName: "Calle Manuel Lopez Cotilla / Plaza Expiatorio",
      side: "+Z",
      localX: 0,
      localZ: 18.0,
      widthM: 3.2,
      heightM: 4.0,
      hollowDepthM: 6.4,
    },
  ];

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
    streetFrontAzimuthDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL87();
