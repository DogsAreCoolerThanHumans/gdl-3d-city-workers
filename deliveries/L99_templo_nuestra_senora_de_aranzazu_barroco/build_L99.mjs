#!/usr/bin/env node
/**
 * Wave-6 Landmark Shard Builder: L99
 * Templo Nuestra Senora de Aranzazu Barroco (Centro Historico, Guadalajara)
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
const SHARD_ID = "L99";
const BUILDER_NAME = "build_L99.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Prisciliano Sanchez";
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.03 : 0.95;
      const baseCol = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      const shaded = shadeColor(baseCol, clamp(groundFade * dirShade, 0.26, 1.06));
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
    for (let iu = 0; iu < nu; iu++) {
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

/**
 * Twisted Baroque Salomonic column shaft with sculpted helical flutes,
 * stepped pedestal plinth, Attic torus base, and Corinthian/estipite capital.
 */
function addSalomonicColumn(poolStone, poolTrim, cx, y0, cz, radius, totalH, turns, colStone, colTrim, opts = {}) {
  const pedH = Math.min(0.95, totalH * 0.20);
  const baseH = 0.24;
  const capH = Math.min(0.55, totalH * 0.14);
  const shaftY0 = y0 + pedH + baseH;
  const shaftH = Math.max(0.6, totalH - pedH - baseH - capH);

  // Pedestal base
  const pw = radius * 2.9;
  poolStone.get(256).addBox(cx, y0 + pedH * 0.16, cz, pw * 1.12, pedH * 0.32, pw * 1.12, shadeColor(colStone, 0.90), opts);
  poolStone.get(256).addBox(cx, y0 + pedH * 0.56, cz, pw * 0.92, pedH * 0.48, pw * 0.92, colStone, opts);
  poolTrim.get(256).addBox(cx, y0 + pedH * 0.90, cz, pw * 1.10, pedH * 0.20, pw * 1.10, colTrim, opts);

  // Torus Attic base
  poolTrim.get(512).addLathe(
    cx,
    y0 + pedH,
    cz,
    [
      [radius * 1.38, 0.0],
      [radius * 1.44, baseH * 0.32],
      [radius * 1.12, baseH * 0.55],
      [radius * 1.24, baseH * 0.78],
      [radius * 1.02, baseH],
    ],
    14,
    colTrim,
    opts
  );

  // Helical twisted shaft (parametric surface with safe non-zero radii)
  const nSeg = 14;
  const nRings = 16;
  addParametricPatch(
    poolStone,
    nSeg,
    nRings,
    (u, v) => {
      const a = u * TAU;
      const sway = radius * 0.26;
      const helixA = v * turns * TAU;
      const taper = 1.0 - 0.10 * v;
      const groove = 1.0 + 0.10 * Math.cos(u * TAU * 4.0 - v * turns * TAU * 2.0);
      const r = Math.max(0.06, radius * taper * groove);
      return [
        cx + Math.cos(helixA) * sway + Math.cos(a) * r,
        shaftY0 + v * shaftH,
        cz + Math.sin(helixA) * sway + Math.sin(a) * r,
      ];
    },
    (u, v) => {
      const cav = 0.86 + 0.16 * (0.5 + 0.5 * Math.cos(u * TAU * 4.0 - v * turns * TAU * 2.0));
      return shadeColor(colStone, cav);
    },
    { groundY: y0, aoStrength: 0.32, flip: true }
  );

  // Foliated capital & abacus
  const capY = shaftY0 + shaftH;
  poolTrim.get(512).addLathe(
    cx,
    capY,
    cz,
    [
      [radius * 0.96, 0.0],
      [radius * 1.18, capH * 0.22],
      [radius * 1.08, capH * 0.42],
      [radius * 1.38, capH * 0.74],
      [radius * 1.48, capH * 0.88],
      [radius * 1.42, capH],
    ],
    14,
    colTrim,
    opts
  );
  poolTrim.get(128).addBox(cx, capY + capH * 0.90, cz, radius * 2.8, capH * 0.24, radius * 2.8, shadeColor(colTrim, 1.05), opts);
}

/**
 * Carved Baroque stone urn finial (pinaculo / remate).
 */
function addBaroquePinaculo(poolStone, cx, y0, cz, scale, colStone, opts = {}) {
  const s = Math.max(0.25, scale);
  poolStone.get(256).addBox(cx, y0 + 0.22 * s, cz, 0.72 * s, 0.44 * s, 0.72 * s, shadeColor(colStone, 0.92), opts);
  poolStone.get(512).addLathe(
    cx,
    y0 + 0.44 * s,
    cz,
    [
      [0.32 * s, 0.0],
      [0.16 * s, 0.20 * s],
      [0.36 * s, 0.56 * s],
      [0.38 * s, 0.84 * s],
      [0.14 * s, 1.14 * s],
      [0.24 * s, 1.28 * s],
      [0.08 * s, 1.56 * s],
      [0.02 * s, 1.72 * s],
    ],
    12,
    colStone,
    opts
  );
  poolStone.get(256).addSphere(cx, y0 + 2.26 * s, cz, 0.16 * s, 0.24 * s, 0.16 * s, 6, 8, shadeColor(colStone, 1.05), opts);
}

/**
 * Sculpted S-curve Baroque scroll volute connecting upper & lower gable shoulders.
 */
function addScrollVolute(poolStone, xBase, yBase, zPos, dirX, width, height, depth, colStone, opts = {}) {
  const steps = 12;
  const mb = poolStone.get(512);
  const hz = depth * 0.5;
  const thick = Math.max(0.26, height * 0.19);
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const evalY = (t) => yBase + height * (1.0 - t) * (1.0 - t) * 0.5 + height * 0.5 * (0.5 + 0.5 * Math.cos(t * Math.PI));
    const evalX = (t) => xBase + dirX * width * t;
    const x0 = evalX(t0), y0 = evalY(t0);
    const x1 = evalX(t1), y1 = evalY(t1);
    const r0 = thick * (1.0 - 0.22 * t0);
    const r1 = thick * (1.0 - 0.22 * t1);

    const aF = [x0, y0, zPos + hz];
    const bF = [x1, y1, zPos + hz];
    const cF = [x1, y1 - r1, zPos + hz];
    const dF = [x0, y0 - r0, zPos + hz];

    const aB = [x0, y0, zPos - hz];
    const bB = [x1, y1, zPos - hz];
    const cB = [x1, y1 - r1, zPos - hz];
    const dB = [x0, y0 - r0, zPos - hz];

    if (dirX > 0) {
      mb.addFlatQuad(dF, cF, bF, aF, colStone, opts);
      mb.addFlatQuad(cB, dB, aB, bB, shadeColor(colStone, 0.92), opts);
      mb.addFlatQuad(aF, bF, bB, aB, shadeColor(colStone, 1.05), opts);
      mb.addFlatQuad(cF, dF, dB, cB, shadeColor(colStone, 0.78), opts);
    } else {
      mb.addFlatQuad(cF, dF, aF, bF, colStone, opts);
      mb.addFlatQuad(dB, cB, bB, aB, shadeColor(colStone, 0.92), opts);
      mb.addFlatQuad(bF, aF, aB, bB, shadeColor(colStone, 1.05), opts);
      mb.addFlatQuad(dF, cF, cB, dB, shadeColor(colStone, 0.78), opts);
    }
  }
  // Spiral eye medallion at outer volute tip
  poolStone.get(256).addCylinder(xBase + dirX * (width - 0.24), yBase + 0.14, zPos, 0.34, 0.34, depth + 0.12, 12, shadeColor(colStone, 1.04), {
    ...opts,
  });
}

/**
 * Colonial wrought-iron streetlamp with scrolled bracket & warm amber lantern.
 */
function addColonialLamp(poolIron, poolAmber, x, y0, z, height, colIron, colBronze, colAmber, opts = {}) {
  const iron = poolIron.get(512);
  iron.addLathe(
    x,
    y0,
    z,
    [
      [0.24, 0.0],
      [0.22, 0.24],
      [0.14, 0.42],
      [0.18, 0.65],
      [0.10, 0.96],
      [0.08, 1.45],
      [0.06, height - 0.72],
      [0.12, height - 0.64],
      [0.07, height - 0.56],
    ],
    10,
    colIron,
    opts
  );
  // Decorative cross bar
  iron.addBox(x, y0 + height - 1.02, z, 0.56, 0.05, 0.05, colBronze, opts);
  // Hexagonal lantern frame + cap
  iron.addCylinder(x, y0 + height - 0.56, z, 0.16, 0.25, 0.08, 6, colBronze, opts);
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6;
    iron.addCylinder(
      x + Math.cos(a) * 0.20,
      y0 + height - 0.50,
      z + Math.sin(a) * 0.20,
      0.015,
      0.015,
      0.44,
      5,
      colIron,
      opts
    );
  }
  iron.addLathe(
    x,
    y0 + height - 0.08,
    z,
    [
      [0.28, 0.0],
      [0.14, 0.16],
      [0.04, 0.28],
      [0.02, 0.40],
    ],
    6,
    colBronze,
    opts
  );
  // Glowing warm amber lantern glass core
  poolAmber.get(256).addCylinder(x, y0 + height - 0.48, z, 0.13, 0.18, 0.39, 6, colAmber, { groundY: y0, aoStrength: 0.08 });
}

/**
 * Ornate wrought-iron & cedar church plaza bench.
 */
function addPlazaBench(poolIron, poolWood, cx, y0, cz, yaw, colIron, colWood) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  for (const lx of [-0.90, 0.0, 0.90]) {
    const pLegF = xf(lx, 0.22, 0.21);
    const pLegB = xf(lx, 0.22, -0.21);
    const pBack = xf(lx, 0.62, -0.25);
    const pArm = xf(lx, 0.58, 0.0);
    poolIron.get(128).addBox(pLegF[0], pLegF[1], pLegF[2], 0.06, 0.44, 0.08, colIron, { yaw });
    poolIron.get(128).addBox(pLegB[0], pLegB[1], pLegB[2], 0.06, 0.44, 0.08, colIron, { yaw });
    poolIron.get(128).addBox(pBack[0], pBack[1], pBack[2], 0.06, 0.48, 0.06, colIron, { yaw });
    poolIron.get(128).addBox(pArm[0], pArm[1], pArm[2], 0.06, 0.05, 0.48, colIron, { yaw });
  }
  // Seat slats
  for (let i = 0; i < 4; i++) {
    const lz = -0.15 + i * 0.11;
    const p = xf(0, 0.45, lz);
    poolWood.get(64).addBox(p[0], p[1], p[2], 2.10, 0.045, 0.085, shadeColor(colWood, 0.94 + i * 0.03), { yaw });
  }
  // Backrest slats
  for (let i = 0; i < 3; i++) {
    const p = xf(0, 0.62 + i * 0.12, -0.23);
    poolWood.get(64).addBox(p[0], p[1], p[2], 2.10, 0.085, 0.045, shadeColor(colWood, 0.96 + i * 0.03), { yaw });
  }
}

/**
 * Recessed arched window with deep stone jambs, keystone, bronze mullions, and warm amber glass.
 */
function addArchedWindow(poolStone, poolFrame, poolGlass, cx, y0, cz, width, height, depth, yaw, colStone, colFrame, colGlass, opts = {}) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  const sillP = xf(0, 0.09, 0.08);
  poolStone.get(128).addBox(sillP[0], sillP[1], sillP[2], width + 0.36, 0.18, depth + 0.24, shadeColor(colStone, 1.04), { yaw, ...opts });

  // Outer carved arch frame
  poolStone.get(512).addArch(cx, y0 + 0.14, cz, width + 0.24, height - 0.14, depth + 0.16, 0.20, 14, colStone, {
    yaw,
    spandrel: false,
    keystone: true,
    ...opts,
  });

  // Inner glass plane (recessed inside reveal)
  const gH = Math.max(0.5, height - width * 0.5 - 0.18);
  const gW = Math.max(0.35, width - 0.18);
  const gp = xf(0, 0.16 + gH * 0.5, -depth * 0.22);
  poolGlass.get(64).addBox(gp[0], gp[1], gp[2], gW, gH, 0.06, colGlass, { yaw, ...opts });

  // Semicircular glass lunette at top
  const rTop = gW * 0.5;
  const archCy = y0 + 0.16 + gH;
  const segs = 10;
  const gMb = poolGlass.get(256);
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const center = xf(0, 0.16 + gH, -depth * 0.22);
    const p0 = xf(Math.cos(a0) * rTop, 0.16 + gH + Math.sin(a0) * rTop, -depth * 0.22);
    const p1 = xf(Math.cos(a1) * rTop, 0.16 + gH + Math.sin(a1) * rTop, -depth * 0.22);
    gMb.addFlatQuad(center, p0, p1, p1, shadeColor(colGlass, 1.06), { groundY: 0, aoStrength: 0.1 });
  }

  // Mullion grid bars
  const vMid = xf(0, 0.16 + (gH + rTop) * 0.5, -depth * 0.16);
  poolFrame.get(64).addBox(vMid[0], vMid[1], vMid[2], 0.06, gH + rTop - 0.06, 0.07, colFrame, { yaw, ...opts });
  const nBars = Math.max(1, Math.floor(gH / 0.85));
  for (let b = 1; b <= nBars; b++) {
    const by = 0.16 + (gH * b) / (nBars + 1);
    const hp = xf(0, by, -depth * 0.16);
    poolFrame.get(64).addBox(hp[0], hp[1], hp[2], gW, 0.05, 0.07, colFrame, { yaw, ...opts });
  }
  const imp = xf(0, archCy - y0, -depth * 0.14);
  poolFrame.get(64).addBox(imp[0], imp[1], imp[2], gW + 0.08, 0.07, 0.09, colFrame, { yaw, ...opts });
}

function buildL99() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L99_Templo_Nuestra_Senora_De_Aranzazu_Barroco");

  // Warm Zero-Blue Guadalajara Baroque Materials
  const matPlazaStone = scene.addMaterial("Plaza_Cantera_Y_Adoquin", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matCantera = scene.addMaterial("Cantera_Dorada_Aranzazu", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Barro_Y_Cupula", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matTimber = scene.addMaterial("Cedro_Puertas_Y_Bancas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.54,
  });
  const matBronzeIron = scene.addMaterial("Herreria_Y_Bronce_Aranzazu", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
  });
  const matAmberGlass = scene.addMaterial("Vitral_Ambar_Aranzazu", {
    baseColorFactor: [0.58, 0.42, 0.20, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.12,
    emissiveFactor: [0.42, 0.25, 0.06],
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Atrio_Aranzazu", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_Aranzazu", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.15,
    emissiveFactor: [0.96, 0.62, 0.16],
    doubleSided: true,
  });

  // L99 Palette Hexes (strictly warm Zero-Blue OLED)
  const colCanteraLight = hexToLinear("#DFC5A2");
  const colCanteraWarm = hexToLinear("#C9A173");
  const colCanteraDeep = hexToLinear("#B0885B");
  const colTerracotta = hexToLinear("#8E4B32");
  const colTileBright = hexToLinear("#A95B3D");
  const colDarkStone = hexToLinear("#3A3632");
  const colAsphalt = hexToLinear("#2E2A27");
  const colJadeTile = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3A7452");
  const colAmber = hexToLinear("#FFB74D");
  const colGold = hexToLinear("#D8914E");
  const colCedar = hexToLinear("#5C3824");
  const colCedarLight = hexToLinear("#7B4D31");
  const colBronze = hexToLinear("#9E743F");
  const colIron = hexToLinear("#2B2623");
  const colTactile = hexToLinear("#E5A93B");
  const colCreamFloor = hexToLinear("#EFE3CE");

  // Coordinate Plan (strictly 32 x 26 x 36 m, minY = 0.0000 m):
  //   Parcel: X in [-16.0, +16.0] (32m), Z in [-18.0, +18.0] (36m)
  //   Calle Prisciliano Sanchez edge: Z in [+14.6, +18.0] (Y = 0.000..0.012)
  //   Raised 0.16m sidewalk/atrium: X in [-16.0, +16.0], Z in [-18.0, +14.6]
  //   Church Nave exterior: X in [-7.2, +7.2], Z in [-14.0, +10.2], wall top Y = 12.6m
  //   Side chapel aisles: X in [-9.6, -7.2] & [+7.2, +9.6], Z in [-10.0, +4.2], top Y = 8.4m
  //   Bell tower (iconic asymmetric SE/NE Baroque tower): center (X = +6.9, Z = +7.9), peak cross Y = 25.8m
  //   Corner turret espadaña: center (X = -6.9, Z = +8.5), peak finial Y = 16.5m
  //   Octagonal drum & dome over crossing: center (X = 0.0, Z = -6.6), peak cross Y = 24.0m
  //   Rear sacristy wing: X in [-6.8, +6.8], Z in [-16.2, -14.0], eave Y = 6.2m
  //   TRUE OPEN entrance_main portal at (X = 0.0, Z = +10.2):
  //     Opening width = 3.6m (X in [-1.8, +1.8]), height = 4.8m (Y in [0.36, 5.16]),
  //     hollow walkable vestibule depth = 6.4m (Z = +10.2 -> +3.8)!

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolRoad = createPrimPool(grp, matPlazaStone, "l99_plaza_road_base");
    const poolCantera = createPrimPool(grp, matCantera, "l99_atrium_steps_curbs");
    const poolTrim = createPrimPool(grp, matWarmOled, "l99_tactile_strips");

    // Base road asphalt plate resting strictly at Y = 0.0000
    poolRoad.get(64).addBox(0, 0.006, 0.0, 32.0, 0.012, 36.0, colAsphalt, { groundY: 0.0 });

    // Subtle cobblestone apron on Calle Prisciliano Sanchez (Z: +14.6..+18.0)
    addParametricPatch(
      poolRoad,
      64,
      10,
      (u, v) => {
        const x = -16.0 + u * 32.0;
        const z = 14.6 + v * 3.4;
        const crown = 0.014 * Math.sin(v * Math.PI);
        const ripple = 0.006 * Math.abs(Math.sin(u * Math.PI * 36) * Math.sin(v * Math.PI * 8));
        return [x, 0.012 + crown + ripple, z];
      },
      (u, v) => {
        const checker = ((Math.floor(u * 32) + Math.floor(v * 6)) % 2 === 0);
        return shadeColor(colDarkStone, checker ? 0.90 : 1.04);
      },
      { groundY: 0.0, uvScaleU: 8, uvScaleV: 2, flip: true }
    );

    // Crosswalk stripes on Calle Prisciliano Sanchez at X in [-3.2, +3.2]
    for (let i = -3; i <= 3; i++) {
      poolCantera.get(64).addBox(i * 0.95, 0.022, 16.3, 0.45, 0.018, 2.35, colCreamFloor, { groundY: 0.0 });
    }

    // Continuous 0.16m raised banqueta / atrium stone slab (Z: -18.0..+14.6)
    poolCantera.get(64).addBox(0, 0.08, -1.7, 32.0, 0.16, 32.6, colCanteraLight, { groundY: 0.0 });

    // Beveled front curb along Z = +14.6
    poolCantera.get(256).addCorniceProfile(
      0,
      0.01,
      14.55,
      32.0,
      0.16,
      [[0.0, 0.0], [0.16, 0.0], [0.14, 0.13], [0.06, 0.16], [0.0, 0.16]],
      shadeColor(colCanteraWarm, 0.92),
      { height: 0.16, groundY: 0.0 }
    );

    // Yellow tactile wheelchair ramps flanking front crosswalk corners
    for (const sx of [-1, 1]) {
      const rx = sx * 4.8;
      poolTrim.get(64).addBox(rx, 0.166, 14.15, 2.0, 0.02, 0.72, colTactile, { groundY: 0.16, aoStrength: 0.15 });
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 6; c++) {
          poolCantera.get(64).addBox(rx - 0.75 + c * 0.30, 0.18, 13.94 + r * 0.14, 0.08, 0.012, 0.08, colAmber, { groundY: 0.16 });
        }
      }
      // Side corner sloped concrete curb ramp
      poolCantera.get(64).addBox(sx * 14.6, 0.10, 14.2, 2.2, 0.12, 0.9, shadeColor(colCanteraLight, 0.94), { groundY: 0.0 });
      poolTrim.get(64).addBox(sx * 14.6, 0.165, 13.9, 1.8, 0.02, 0.45, colTactile, { groundY: 0.16, aoStrength: 0.12 });
    }

    // Checkered atrio stone paving inlays across forecourt (Z: +10.2..+14.1)
    for (let ix = -7; ix <= 7; ix++) {
      for (let iz = 0; iz < 3; iz++) {
        const checker = (ix + iz) % 2 === 0;
        const c = checker ? colCanteraLight : colCanteraWarm;
        poolCantera.get(64).addBox(ix * 1.95, 0.168, 11.1 + iz * 1.35, 1.88, 0.016, 1.28, shadeColor(c, 0.96), { groundY: 0.16 });
      }
    }

    // Low carved atrium plinth strip beneath church perimeter (Y = 0.16..0.36)
    poolCantera.get(64).addBox(0, 0.26, -3.0, 20.6, 0.20, 26.8, shadeColor(colCanteraWarm, 0.95), { groundY: 0.16 });
    // Central entry threshold step right outside entrance_main (Z: +10.2..+11.5)
    poolCantera.get(64).addBox(0, 0.21, 11.05, 6.4, 0.10, 1.65, shadeColor(colCanteraLight, 1.02), { groundY: 0.16 });
    poolCantera.get(64).addBox(0, 0.31, 10.62, 5.2, 0.10, 0.95, shadeColor(colCanteraLight, 1.06), { groundY: 0.16 });

    // Low stone perimeter curb walls flanking side edges of the Aranzazu atrio
    for (const sx of [-1, 1]) {
      poolCantera.get(64).addBox(sx * 13.8, 0.50, 0.0, 0.52, 0.68, 22.0, colCanteraWarm, { groundY: 0.16 });
      poolCantera.get(64).addBox(sx * 13.8, 0.88, 0.0, 0.68, 0.12, 22.2, colCanteraLight, { groundY: 0.16 });
      // Stone corner piers along atrium edge
      for (const pz of [-10.8, -3.6, 3.6, 10.8]) {
        poolCantera.get(64).addBox(sx * 13.8, 0.96, pz, 0.86, 1.60, 0.86, colCanteraLight, { groundY: 0.16 });
        poolCantera.get(64).addBox(sx * 13.8, 1.84, pz, 1.02, 0.18, 1.02, shadeColor(colCanteraWarm, 1.04), { groundY: 0.16 });
      }
    }

    // Rear courtyard service apron paving
    poolRoad.get(64).addBox(0, 0.17, -16.8, 28.0, 0.02, 2.2, shadeColor(colDarkStone, 1.08), { groundY: 0.16 });

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume
  //    (Front wall explicitly SPLIT around open entrance_main X in [-1.8, +1.8], Y in [0.36, 5.16])
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolWall = createPrimPool(grp, matCantera, "l99_nave_and_tower_walls");
    const poolDark = createPrimPool(grp, matPlazaStone, "l99_plinth_base_courses");

    // Dark basalt base dado band (soclo) along sides & rear
    for (const sx of [-1, 1]) {
      poolDark.get(64).addBox(sx * 7.22, 0.96, -1.9, 0.24, 1.20, 24.4, colDarkStone, { groundY: 0.36 });
      poolDark.get(64).addBox(sx * 9.62, 0.96, -2.9, 0.24, 1.20, 14.4, colDarkStone, { groundY: 0.36 });
    }
    poolDark.get(64).addBox(0, 0.96, -16.22, 13.8, 1.20, 0.24, colDarkStone, { groundY: 0.36 });

    // FRONT FACADE WALL at Z = +10.2 (thickness 1.1m, Z in [9.1, 10.2]):
    // Split into Left Bay (X: -7.2..-1.8), Right Bay (X: +1.8..+7.2), Upper Register (Y: 5.16..12.6)
    poolWall.get(64).addBox(-4.50, 2.76, 9.65, 5.40, 4.80, 1.10, colCanteraLight, { groundY: 0.36 });
    poolWall.get(64).addBox(4.50, 2.76, 9.65, 5.40, 4.80, 1.10, colCanteraLight, { groundY: 0.36 });
    poolWall.get(64).addBox(0.0, 8.88, 9.65, 14.40, 7.44, 1.10, colCanteraLight, { groundY: 0.36 });

    // Decorative front dado strips ONLY on left/right outer bays (never across portal!)
    for (const sx of [-1, 1]) {
      poolDark.get(64).addBox(sx * 4.55, 0.96, 10.26, 5.30, 1.20, 0.16, colDarkStone, { groundY: 0.36 });
    }

    // Thick side nave walls (leaving hollow interior from Z=+3.8 to +9.1 behind portal)
    for (const sx of [-1, 1]) {
      poolWall.get(64).addBox(sx * 6.75, 6.48, -1.9, 0.90, 12.24, 24.2, colCanteraWarm, { groundY: 0.36 });
      // Ashlar stone rusticated quoins on rear/front corners
      for (let q = 0; q < 14; q++) {
        const qy = 0.8 + q * 0.82;
        const qw = q % 2 === 0 ? 0.56 : 0.40;
        poolWall.get(64).addBox(sx * 7.26, qy, -13.85, 0.14, 0.68, qw, colCanteraLight, { groundY: 0.36 });
      }
      // Side chapel aisle masses (lower flanking wings, Y: 0.36..8.4)
      poolWall.get(64).addBox(sx * 8.40, 4.38, -2.9, 2.40, 8.04, 14.2, shadeColor(colCanteraLight, 0.95), { groundY: 0.36 });
    }

    // Rear sanctuary wall & apse backing (solid enclosure behind vestibule at Z = -14.0)
    poolWall.get(64).addBox(0, 6.48, -13.55, 14.4, 12.24, 0.90, colCanteraWarm, { groundY: 0.36 });
    // Rear sacristy wing (lower barrel-tile covered wing, Z: -16.2..-14.0)
    poolWall.get(64).addBox(0, 3.28, -15.10, 13.6, 5.84, 2.20, shadeColor(colCanteraLight, 0.93), { groundY: 0.36 });

    // Raised nave clerestory / crossing box backing under drum
    poolWall.get(64).addBox(0, 12.85, -6.6, 13.6, 0.95, 12.4, shadeColor(colCanteraWarm, 0.96), { groundY: 12.0 });

    // ICONIC ASYMMETRIC BELL TOWER (Torre Campanario) at +X/+Z corner (X=+6.9, Z=+7.9)
    // Lower solid shaft integrated smoothly into church corner (Y: 0.36..13.8)
    poolWall.get(64).addBox(6.9, 7.08, 7.9, 4.8, 13.44, 4.8, colCanteraLight, { groundY: 0.36 });
    // Upper tower base necking (Y: 13.8..15.2)
    poolWall.get(64).addBox(6.9, 14.5, 7.9, 4.5, 1.40, 4.5, shadeColor(colCanteraWarm, 1.02), { groundY: 13.6 });
    // Belfry corner piers (4 sturdy hollow-center piers framing arched bell openings, Y: 15.2..19.8)
    for (const dx of [-1.45, 1.45]) {
      for (const dz of [-1.45, 1.45]) {
        poolWall.get(64).addBox(6.9 + dx, 17.5, 7.9 + dz, 1.05, 4.60, 1.05, colCanteraLight, { groundY: 15.0 });
      }
    }
    // Belfry floor slab & ceiling entablature slab
    poolWall.get(64).addBox(6.9, 15.25, 7.9, 4.3, 0.25, 4.3, colDarkStone, { groundY: 15.0 });
    poolWall.get(64).addBox(6.9, 19.95, 7.9, 4.6, 0.45, 4.6, colCanteraLight, { groundY: 19.5 });

    // Opposite Corner Turret / Small Espadana base at (-X/+Z: X=-6.9, Z=+8.5, Y: 0.36..13.8)
    poolWall.get(64).addBox(-6.9, 7.08, 8.5, 3.2, 13.44, 3.2, colCanteraLight, { groundY: 0.36 });

    // Hollow nave floor plate behind the vestibule back wall (prevents gaps under nave)
    poolDark.get(64).addBox(0, 0.26, -5.0, 13.0, 0.20, 17.6, colCreamFloor, { groundY: 0.16 });

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Sculpted_Facade_Or_Colonade
  //    (Churrigueresque Salomonic columns, Baroque S-scroll gable, flying buttresses,
  //     bronze bells inside belfry, corner turret, ornate wrought-iron fence)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matCantera, "l99_baroque_portada_stone");
    const poolTrim = createPrimPool(grp, matCantera, "l99_salomonic_capitals");
    const poolBronze = createPrimPool(grp, matBronzeIron, "l99_bells_and_ironwork");
    const poolTerra = createPrimPool(grp, matTerracotta, "l99_terracotta_medallions");

    // 4 Lower-Tier Salomonic Columns flanking entrance_main (Y: 0.36..5.76)
    for (const cx of [-4.65, -2.85, 2.85, 4.65]) {
      addSalomonicColumn(poolStone, poolTrim, cx, 0.36, 10.65, 0.30, 5.40, 2.0, colCanteraLight, shadeColor(colCanteraWarm, 1.06), { groundY: 0.36 });
    }

    // 4 Upper-Tier Salomonic Columns framing the oval choir window (Y: 6.20..11.45)
    for (const cx of [-4.35, -2.55, 2.55, 4.35]) {
      addSalomonicColumn(poolStone, poolTrim, cx, 6.20, 10.60, 0.25, 5.25, 2.2, colCanteraLight, shadeColor(colCanteraWarm, 1.06), { groundY: 6.0 });
    }

    // Central horizontal portada entablature (Y: 5.76..6.26 — strictly above portal Y=5.16!)
    poolStone.get(128).addBox(0, 6.02, 10.55, 11.4, 0.52, 0.92, colCanteraWarm, { groundY: 5.5 });
    // Sculpted niche statues/pedestals between outer & inner Salomonic pairs (lower & upper)
    for (const sx of [-1, 1]) {
      // Lower niche arch & sculpted figure silhouette
      poolStone.get(256).addArch(sx * 3.75, 1.85, 10.42, 1.12, 2.35, 0.36, 0.16, 10, colCanteraWarm, { spandrel: false, keystone: true });
      poolTrim.get(256).addLathe(
        sx * 3.75,
        2.05,
        10.38,
        [
          [0.24, 0.0],
          [0.20, 0.35],
          [0.18, 0.92],
          [0.22, 1.18],
          [0.12, 1.38],
          [0.14, 1.56],
          [0.03, 1.72],
        ],
        10,
        shadeColor(colCanteraLight, 1.08),
        { groundY: 2.0 }
      );
      // Upper shell niche & medallion
      poolStone.get(256).addArch(sx * 3.45, 7.15, 10.40, 1.04, 2.15, 0.32, 0.15, 10, colCanteraWarm, { spandrel: false, keystone: true });
      poolTerra.get(128).addCylinder(sx * 3.45, 9.75, 10.36, 0.36, 0.36, 0.16, 12, colTerracotta, { groundY: 9.0 });
    }

    // Baroque MIXTILINEAR GABLE (Remate Mixtilineo) crowning the facade (Y: 12.6..17.6)
    poolStone.get(64).addBox(0, 14.35, 9.92, 6.2, 3.50, 0.96, colCanteraLight, { groundY: 12.6 });
    // Central arched pediment atop gable
    poolStone.get(512).addArch(0, 15.65, 9.95, 5.4, 2.30, 1.04, 0.48, 16, colCanteraWarm, { spandrel: false, keystone: true });
    // Central relief medallion inside gable
    poolTerra.get(256).addCylinder(0, 14.3, 10.44, 0.95, 0.95, 0.22, 16, colTerracotta, { groundY: 14.0 });
    poolBronze.get(128).addBox(0, 14.3, 10.56, 0.22, 1.15, 0.08, colBronze, { groundY: 14.0 });
    poolBronze.get(128).addBox(0, 14.48, 10.56, 0.72, 0.18, 0.08, colBronze, { groundY: 14.0 });
    // Iconic S-curve volute scrolls flanking gable
    addScrollVolute(poolStone, 3.05, 12.65, 9.95, 1, 3.25, 3.30, 0.76, colCanteraLight, { groundY: 12.6 });
    addScrollVolute(poolStone, -3.05, 12.65, 9.95, -1, 3.25, 3.30, 0.76, colCanteraLight, { groundY: 12.6 });
    // Carved pinaculos crowning facade parapet & gable apex
    addBaroquePinaculo(poolStone, 0.0, 17.85, 9.95, 0.92, colCanteraLight, { groundY: 17.5 });
    for (const sx of [-1, 1]) {
      addBaroquePinaculo(poolStone, sx * 3.15, 16.0, 9.95, 0.72, colCanteraLight, { groundY: 15.8 });
      addBaroquePinaculo(poolStone, sx * 5.9, 12.75, 10.1, 0.78, colCanteraLight, { groundY: 12.6 });
    }

    // Small sculpted corner turret / espadaña at (-6.9, +8.5, Y: 13.8..16.8)
    poolStone.get(256).addArch(-6.9, 13.8, 8.5, 2.35, 2.25, 0.72, 0.34, 12, colCanteraLight, { spandrel: true, keystone: true });
    poolBronze.get(256).addLathe(
      -6.9,
      14.35,
      8.5,
      [[0.34, 0.0], [0.22, 0.25], [0.16, 0.56], [0.06, 0.72]],
      12,
      colBronze,
      { groundY: 14.0 }
    );
    addBaroquePinaculo(poolStone, -6.9, 16.05, 8.5, 0.65, colCanteraLight, { groundY: 16.0 });

    // BELL TOWER BELFRY: 4 carved arches + corner fluted pilasters + 3 swinging bronze bells!
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const dist = 1.62;
      const ax = 6.9 + Math.sin(yaw) * dist;
      const az = 7.9 + Math.cos(yaw) * dist;
      poolStone.get(512).addArch(ax, 15.35, az, 2.60, 4.10, 0.68, 0.36, 14, colCanteraLight, {
        yaw,
        spandrel: true,
        keystone: true,
        groundY: 15.2,
      });
    }
    // Paired belfry corner pilasters
    for (const dx of [-1.82, 1.82]) {
      for (const dz of [-1.82, 1.82]) {
        poolTrim.get(128).addCylinder(6.9 + dx, 15.35, 7.9 + dz, 0.24, 0.20, 4.35, 10, shadeColor(colCanteraWarm, 1.05), {
          flutes: 8,
          groundY: 15.2,
        });
        addBaroquePinaculo(poolStone, 6.9 + dx, 20.30, 7.9 + dz, 0.62, colCanteraLight, { groundY: 20.0 });
      }
    }
    // 3 Bronze Bells suspended inside belfry
    const bellDefs = [
      [6.9, 17.65, 7.9, 0.62],
      [6.9, 17.0, 9.0, 0.38],
      [8.0, 17.0, 7.9, 0.38],
    ];
    for (const [bx, by, bz, br] of bellDefs) {
      poolBronze.get(512).addLathe(
        bx,
        by - br * 1.4,
        bz,
        [
          [br * 1.05, 0.0],
          [br * 0.72, br * 0.32],
          [br * 0.56, br * 0.85],
          [br * 0.44, br * 1.18],
          [br * 0.18, br * 1.38],
        ],
        16,
        colBronze,
        { groundY: by - br }
      );
      // Yoke beam
      poolBronze.get(64).addBox(bx, by + 0.06, bz, br * 2.2, 0.16, 0.18, colIron, { groundY: by });
      // Clapper sphere
      poolBronze.get(128).addSphere(bx, by - br * 1.42, bz, br * 0.18, br * 0.18, br * 0.18, 6, 8, shadeColor(colBronze, 0.8), { groundY: by - br });
    }

    // Side nave pilasters, flying buttresses & pinnacles (5 rhythmic bays each side)
    for (const sx of [-1, 1]) {
      for (let b = 0; b < 5; b++) {
        const bz = -11.4 + b * 4.55;
        // Upper nave pilaster
        poolStone.get(64).addBox(sx * 7.36, 6.45, bz, 0.48, 12.15, 0.72, colCanteraLight, { groundY: 0.36 });
        poolTrim.get(64).addBox(sx * 7.42, 12.35, bz, 0.62, 0.34, 0.88, colCanteraWarm, { groundY: 12.0 });
        // Flying buttress volute strut bridging side chapel to clerestory
        if (b >= 1 && b <= 3) {
          poolStone.get(64).addBox(sx * 9.85, 4.35, bz, 0.86, 7.98, 0.92, colCanteraLight, { groundY: 0.36 });
          addBaroquePinaculo(poolStone, sx * 9.85, 8.40, bz, 0.54, colCanteraLight, { groundY: 8.4 });
          addScrollVolute(poolStone, sx * 7.32, 8.45, bz, sx, 2.25, 2.55, 0.62, colCanteraWarm, { groundY: 8.4 });
        }
      }
    }

    // Rear sacristy colonial portico arcade facing -Z service patio
    poolStone.get(2048).addArcadeRow(0, 0.36, -16.45, 4, 2.8, 3.85, 0.48, 0.42, colCanteraLight, {
      segs: 12,
      keystone: true,
      groundY: 0.36,
    });

    // Ornate wrought-iron perimeter fence pickets between side atrium stone piers
    for (const sx of [-1, 1]) {
      for (const [z0, z1] of [[-10.3, -4.1], [-3.1, 3.1], [4.1, 10.3]]) {
        const len = z1 - z0;
        const zMid = (z0 + z1) * 0.5;
        poolBronze.get(64).addBox(sx * 13.8, 1.05, zMid, 0.06, 0.05, len, colIron, { groundY: 0.9 });
        poolBronze.get(64).addBox(sx * 13.8, 1.85, zMid, 0.06, 0.05, len, colIron, { groundY: 1.8 });
        const pickets = Math.floor(len / 0.24);
        for (let p = 0; p <= pickets; p++) {
          const pz = z0 + (len * p) / pickets;
          poolBronze.get(64).addCylinder(sx * 13.8, 0.94, pz, 0.022, 0.022, 1.02, 5, colIron, { groundY: 0.9 });
          // Spearhead finial
          poolBronze.get(64).addCylinder(sx * 13.8, 1.96, pz, 0.04, 0.01, 0.14, 4, colBronze, { groundY: 1.9 });
        }
      }
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Recessed_Glazing_And_Frames
  //    (Oval choir window 'ventana coral', 8 drum windows, side nave arched windows,
  //     belfry louvers, warm amber leaded glass)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolStone = createPrimPool(grp, matCantera, "l99_window_frames_stone");
    const poolFrame = createPrimPool(grp, matBronzeIron, "l99_window_mullions");
    const poolGlass = createPrimPool(grp, matAmberGlass, "l99_stained_amber_glass");

    // Famous front Baroque oval choir window (ventana coral) at (0, 8.65, 10.22)
    const cwY = 8.65;
    const cwZ = 10.24;
    // Molded oval stone frame swept along ellipse
    const nEll = 24;
    const ellPts = [];
    for (let i = 0; i <= nEll; i++) {
      const a = (TAU * i) / nEll;
      ellPts.push([Math.cos(a) * 1.48, cwY + Math.sin(a) * 1.85, cwZ + 0.06]);
    }
    poolStone.get(1024).addTube(ellPts, 0.24, 8, colCanteraWarm, { groundY: cwY - 2 });
    poolGlass.get(512).addSphere(0, cwY, cwZ - 0.16, 1.38, 1.74, 0.08, 10, 18, colAmber, { groundY: cwY - 2, aoStrength: 0.1 });
    // Radial Baroque bronze tracery spokes inside choir window
    for (let sp = 0; sp < 8; sp++) {
      const a = (TAU * sp) / 8;
      poolFrame.get(128).addTube(
        [
          [0, cwY, cwZ - 0.06],
          [Math.cos(a) * 1.36, cwY + Math.sin(a) * 1.72, cwZ - 0.06],
        ],
        0.04,
        5,
        colIron,
        { groundY: cwY - 2 }
      );
    }
    const innerRing = [];
    for (let i = 0; i <= 16; i++) {
      const a = (TAU * i) / 16;
      innerRing.push([Math.cos(a) * 0.62, cwY + Math.sin(a) * 0.78, cwZ - 0.05]);
    }
    poolFrame.get(512).addTube(innerRing, 0.04, 5, colBronze, { groundY: cwY - 2 });

    // 8 Arched Clerestory Windows around the Octagonal Crossing Drum (center 0, -6.6)
    const drumR = 5.05;
    for (let i = 0; i < 8; i++) {
      const yaw = (TAU * i) / 8 + Math.PI / 8;
      const wx = Math.sin(yaw) * drumR;
      const wz = -6.6 + Math.cos(yaw) * drumR;
      addArchedWindow(poolStone, poolFrame, poolGlass, wx, 13.55, wz, 1.55, 2.75, 0.42, yaw, colCanteraLight, colIron, colAmber, { groundY: 13.2 });
    }

    // Side nave upper clerestory arched windows (4 per side)
    for (const sx of [-1, 1]) {
      const yaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      for (const wz of [-9.1, -4.55, 0.0, 4.55]) {
        addArchedWindow(poolStone, poolFrame, poolGlass, sx * 7.22, 8.95, wz, 1.60, 2.70, 0.36, yaw, colCanteraLight, colIron, colAmber, { groundY: 8.6 });
      }
      // Side chapel lower arched windows (3 per side)
      for (const wz of [-6.8, -2.25, 2.3]) {
        addArchedWindow(poolStone, poolFrame, poolGlass, sx * 9.62, 2.85, wz, 1.45, 3.20, 0.36, yaw, colCanteraLight, colIron, shadeColor(colAmber, 0.90), { groundY: 2.5 });
      }
    }

    // Small rear apse & sacristy windows
    for (const wx of [-4.2, 0.0, 4.2]) {
      addArchedWindow(poolStone, poolFrame, poolGlass, wx, 8.85, -14.02, 1.40, 2.45, 0.34, Math.PI, colCanteraLight, colIron, colAmber, { groundY: 8.5 });
    }

    // Lower bell tower slit windows (amber accent glow)
    addArchedWindow(poolStone, poolFrame, poolGlass, 6.9, 10.6, 10.32, 0.95, 2.05, 0.28, 0, colCanteraLight, colIron, colAmber, { groundY: 10.0 });
    addArchedWindow(poolStone, poolFrame, poolGlass, 9.32, 10.6, 7.9, 0.95, 2.05, 0.28, Math.PI * 0.5, colCanteraLight, colIron, colAmber, { groundY: 10.0 });

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Cornice_And_Parapet_Trim
  //    (Multi-tier Baroque entablatures, stone balustrades, gargoyles, warm amber uplights)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolStone = createPrimPool(grp, matCantera, "l99_cornices_balustrades");
    const poolOled = createPrimPool(grp, matWarmOled, "l99_amber_wash_strips");

    // Continuous nave roofline cornice profile (Y: 12.1..12.85)
    poolStone.get(512).addCorniceProfile(0, 12.10, -1.9, 14.4, 0.56, null, colCanteraLight, {
      wrapRect: [14.4, 24.2],
      height: 0.72,
      groundY: 12.0,
    });
    // Low stone nave parapet wall above cornice
    for (const sx of [-1, 1]) {
      poolStone.get(64).addBox(sx * 7.05, 13.08, -1.9, 0.36, 0.58, 24.4, shadeColor(colCanteraWarm, 0.96), { groundY: 12.8 });
    }

    // Side chapel cornices & parapets (Y: 8.15..8.70)
    for (const sx of [-1, 1]) {
      poolStone.get(512).addCorniceProfile(sx * 8.40, 8.05, -2.9, 2.4, 0.42, null, colCanteraLight, {
        wrapRect: [2.4, 14.2],
        height: 0.54,
        groundY: 8.0,
      });
    }

    // Bell tower tiered cornices (Y = 13.6, 15.1, 19.9)
    for (const [ty, w, h] of [[13.55, 4.9, 0.58], [15.05, 4.5, 0.46], [19.85, 4.6, 0.62]]) {
      poolStone.get(512).addCorniceProfile(6.9, ty, 7.9, w, 0.44, null, colCanteraLight, {
        wrapRect: [w, w],
        height: h,
        groundY: ty,
      });
    }

    // Lathed stone balustrade around bell tower belfry base (Y = 15.35..16.25)
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      for (let k = -2; k <= 2; k++) {
        const lx = k * 0.58;
        const bx = 6.9 + lx * Math.cos(yaw) + 2.08 * Math.sin(yaw);
        const bz = 7.9 - lx * Math.sin(yaw) + 2.08 * Math.cos(yaw);
        poolStone.get(256).addLathe(
          bx,
          15.42,
          bz,
          [[0.10, 0.0], [0.06, 0.16], [0.11, 0.40], [0.06, 0.62], [0.10, 0.78]],
          8,
          colCanteraLight,
          { groundY: 15.2 }
        );
      }
      const rx = 6.9 + 2.08 * Math.sin(yaw);
      const rz = 7.9 + 2.08 * Math.cos(yaw);
      poolStone.get(64).addBox(rx, 16.26, rz, 3.0, 0.12, 0.22, colCanteraWarm, { yaw, groundY: 16.0 });
    }

    // Octagonal crossing drum lower & upper cornice rings (center 0, -6.6)
    poolStone.get(512).addLathe(
      0,
      16.75,
      -6.6,
      [[5.35, 0.0], [5.72, 0.24], [5.85, 0.54], [5.68, 0.72], [5.28, 0.72]],
      8,
      colCanteraLight,
      { phase: Math.PI / 8, groundY: 16.5 }
    );

    // Carved stone gargoyle rainwater spouts along upper nave cornice
    for (const sx of [-1, 1]) {
      for (const gz of [-9.1, -4.55, 0.0, 4.55]) {
        poolStone.get(128).addBox(sx * 7.95, 12.15, gz, 0.92, 0.22, 0.24, colCanteraWarm, { groundY: 12.0 });
        poolStone.get(128).addCylinder(sx * 8.38, 12.06, gz, 0.10, 0.14, 0.22, 8, colDarkStone, { groundY: 12.0 });
      }
    }

    // Subtle warm-amber night-ready LED accent strips tucked beneath key cornices
    poolOled.get(64).addBox(0, 5.74, 10.65, 10.6, 0.07, 0.08, colAmber, { groundY: 5.5, aoStrength: 0.05 });
    poolOled.get(64).addBox(0, 12.08, 10.38, 14.0, 0.07, 0.08, colAmber, { groundY: 12.0, aoStrength: 0.05 });
    for (const sx of [-1, 1]) {
      poolOled.get(64).addBox(sx * 7.42, 12.08, -1.9, 0.08, 0.07, 23.6, colAmber, { groundY: 12.0, aoStrength: 0.05 });
    }
    // Belfry warm interior ambient rim strips
    poolOled.get(64).addBox(6.9, 19.70, 7.9, 2.7, 0.08, 2.7, colAmber, { groundY: 19.5, aoStrength: 0.05 });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Roof_Cupola_Or_Azotea_Detail
  //    (Octagonal ribbed Baroque dome w/ terracotta & forest-green Talavera stripes,
  //     bell tower domed cap, lantern & bronze crosses, pitched barrel-tile roofs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolStone = createPrimPool(grp, matCantera, "l99_drum_and_lantern");
    const poolTerra = createPrimPool(grp, matTerracotta, "l99_cupola_and_tile_roofs");
    const poolBronze = createPrimPool(grp, matBronzeIron, "l99_roof_crosses_finials");

    // Barrel-tile pitched roofs over Nave & Side Chapels & Sacristy
    poolTerra.get(6000).addPitchedTileRoof(0, 12.55, 1.8, 13.4, 1.65, 14.8, colTerracotta, {
      overhang: 0.25,
      tilePitch: 0.62,
      maxCourses: 22,
      ridgeAlong: "z",
      groundY: 12.4,
    });
    for (const sx of [-1, 1]) {
      poolTerra.get(4000).addPitchedTileRoof(sx * 8.40, 8.35, -2.9, 2.35, 0.72, 13.8, shadeColor(colTileBright, 0.94), {
        overhang: 0.18,
        tilePitch: 0.65,
        maxCourses: 20,
        ridgeAlong: "z",
        singleSlope: false,
        groundY: 8.2,
      });
    }
    poolTerra.get(4000).addPitchedTileRoof(0, 6.20, -15.10, 13.6, 1.05, 2.20, colTerracotta, {
      overhang: 0.22,
      tilePitch: 0.58,
      maxCourses: 22,
      ridgeAlong: "x",
      groundY: 6.0,
    });

    // OCTAGONAL BAROQUE DRUM (Tambor) over crossing (center 0, -6.6, Y: 13.1..16.9)
    poolStone.get(512).addCylinder(0, 13.10, -6.6, 5.25, 5.25, 3.80, 8, colCanteraLight, {
      phase: Math.PI / 8,
      groundY: 13.0,
    });
    // Paired corner pilasters on drum octagon vertices
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      poolStone.get(128).addCylinder(
        Math.sin(a) * 5.34,
        13.20,
        -6.6 + Math.cos(a) * 5.34,
        0.26,
        0.24,
        3.60,
        8,
        colCanteraWarm,
        { groundY: 13.0 }
      );
    }

    // RIBBED BAROQUE CROSSING DOME (alternating terracotta, jade-green & golden-cantera tile gores!)
    const domeY0 = 17.45;
    const domeR = 5.10;
    const domeH = 4.25;
    addParametricPatch(
      poolTerra,
      32,
      14,
      (u, v) => {
        const phi = v * Math.PI * 0.46;
        const a = u * TAU + Math.PI / 8;
        const r = Math.max(0.85, domeR * Math.cos(phi) * (1.0 + 0.03 * Math.cos(u * TAU * 8)));
        return [
          Math.sin(a) * r,
          domeY0 + Math.sin(phi) * domeH,
          -6.6 + Math.cos(a) * r,
        ];
      },
      (u, v) => {
        const band = Math.floor(v * 10);
        const gore = Math.floor(u * 16) % 2;
        if (band % 3 === 0) return gore === 0 ? colTerracotta : colCanteraWarm;
        if (band % 3 === 1) return gore === 0 ? colJadeTile : colTileBright;
        return gore === 0 ? colCanteraLight : colTerracotta;
      },
      { groundY: domeY0, uvScaleU: 8, uvScaleV: 4, flip: true }
    );
    // 8 raised carved stone dome ribs sweeping from drum cornice to lantern base
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      const ribPts = [];
      for (let k = 0; k <= 10; k++) {
        const phi = (k / 10) * Math.PI * 0.46;
        const r = Math.max(0.92, (domeR + 0.08) * Math.cos(phi));
        ribPts.push([Math.sin(a) * r, domeY0 + Math.sin(phi) * domeH, -6.6 + Math.cos(a) * r]);
      }
      poolStone.get(256).addTube(ribPts, 0.16, 6, colCanteraLight, { groundY: domeY0 });
    }

    // Crossing dome LANTERN (Linternilla) & bronze cross (peak Y = 24.1m)
    const lanY = domeY0 + domeH - 0.1;
    poolStone.get(256).addCylinder(0, lanY, -6.6, 1.15, 1.15, 0.35, 8, colCanteraLight, { groundY: lanY });
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      poolStone.get(128).addCylinder(Math.sin(a) * 0.90, lanY + 0.35, -6.6 + Math.cos(a) * 0.90, 0.10, 0.09, 1.25, 6, colCanteraLight, { groundY: lanY });
    }
    poolTerra.get(256).addLathe(
      0,
      lanY + 1.58,
      -6.6,
      [[1.08, 0.0], [0.95, 0.25], [0.58, 0.62], [0.16, 0.92], [0.06, 1.05]],
      12,
      colTerracotta,
      { groundY: lanY + 1.5 }
    );
    // Bronze finial cross atop lantern
    poolBronze.get(128).addSphere(0, lanY + 2.68, -6.6, 0.14, 0.14, 0.14, 6, 8, colGold, { groundY: lanY + 2.5 });
    poolBronze.get(64).addBox(0, lanY + 3.16, -6.6, 0.08, 0.92, 0.08, colIron, { groundY: lanY + 2.6 });
    poolBronze.get(64).addBox(0, lanY + 3.32, -6.6, 0.56, 0.08, 0.08, colIron, { groundY: lanY + 2.8 });

    // BELL TOWER TILED CUPOLA CAP, LANTERN & PEAK CROSS (reaches exact Y = 25.8m!)
    const tbY = 20.30;
    addParametricPatch(
      poolTerra,
      24,
      10,
      (u, v) => {
        const a = u * TAU + Math.PI / 8;
        const t = v;
        const r = Math.max(0.55, 1.88 * Math.cos(t * Math.PI * 0.45));
        const bell = Math.pow(Math.sin(t * Math.PI * 0.5), 0.78);
        return [
          6.9 + Math.sin(a) * r,
          tbY + bell * 2.55,
          7.9 + Math.cos(a) * r,
        ];
      },
      (u, v) => {
        const stripe = (Math.floor(u * 16) + Math.floor(v * 8)) % 2 === 0;
        return stripe ? colTerracotta : colJadeTile;
      },
      { groundY: tbY, uvScaleU: 6, uvScaleV: 3, flip: true }
    );
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      const pts = [];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        const r = Math.max(0.58, 1.94 * Math.cos(t * Math.PI * 0.45));
        pts.push([6.9 + Math.sin(a) * r, tbY + Math.pow(Math.sin(t * Math.PI * 0.5), 0.78) * 2.55, 7.9 + Math.cos(a) * r]);
      }
      poolStone.get(128).addTube(pts, 0.09, 5, colCanteraLight, { groundY: tbY });
    }
    // Tower lantern + wrought-iron cross (22.85 + 2.95 = 25.80m!)
    poolStone.get(256).addLathe(
      6.9,
      tbY + 2.50,
      7.9,
      [[0.66, 0.0], [0.56, 0.22], [0.52, 0.92], [0.68, 1.12], [0.42, 1.48], [0.14, 1.72]],
      8,
      colCanteraLight,
      { groundY: tbY + 2.4 }
    );
    poolBronze.get(128).addSphere(6.9, tbY + 4.30, 7.9, 0.14, 0.14, 0.14, 6, 8, colGold, { groundY: tbY + 4.2 });
    poolBronze.get(64).addBox(6.9, tbY + 4.92, 7.9, 0.08, 1.16, 0.08, colIron, { groundY: tbY + 4.3 });
    poolBronze.get(64).addBox(6.9, tbY + 5.10, 7.9, 0.74, 0.08, 0.08, colIron, { groundY: tbY + 4.5 });

    // Azotea roof access hatch & service drain channels
    poolStone.get(64).addBox(4.8, 13.0, -11.8, 1.4, 0.85, 1.4, shadeColor(colCanteraWarm, 0.90), { groundY: 12.6 });
    poolBronze.get(64).addBox(4.8, 13.48, -11.8, 1.56, 0.10, 1.56, colIron, { groundY: 13.0 });

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Plaza_Bollards_Trees_Lamps
  //    (Stone bollards, colonial lamps, benches, octagonal side fountain,
  //     6 off-asphalt tree pits w/ Tabachin/Ficus/Primavera trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolStone = createPrimPool(grp, matCantera, "l99_bollards_and_fountain");
    const poolIron = createPrimPool(grp, matBronzeIron, "l99_lamps_and_grates");
    const poolWood = createPrimPool(grp, matTimber, "l99_bench_timber");
    const poolAmber = createPrimPool(grp, matWarmOled, "l99_lamp_amber_globes");
    const poolTrees = createPrimPool(grp, matBotanical, "l99_atrium_trees");

    // Carved stone bollards along Calle Prisciliano Sanchez curb (leaving central X in [-3.4, +3.4] clear!)
    for (const bx of [-13.5, -11.0, -8.5, -6.2, -3.6, 3.6, 6.2, 8.5, 11.0, 13.5]) {
      poolStone.get(256).addLathe(
        bx,
        0.16,
        14.12,
        [[0.22, 0.0], [0.20, 0.16], [0.16, 0.56], [0.20, 0.68], [0.14, 0.86], [0.04, 0.96]],
        10,
        colCanteraWarm,
        { groundY: 0.16 }
      );
      poolAmber.get(64).addCylinder(bx, 0.88, 14.12, 0.15, 0.15, 0.06, 10, colAmber, { groundY: 0.85, aoStrength: 0.08 });
    }

    // Colonial cast-iron streetlamps flanking atrium corners & walkway
    const lampCoords = [
      [-11.8, 13.2], [-4.8, 12.6], [4.8, 12.6], [11.8, 13.2],
      [-12.2, 4.2], [12.2, 4.2],
    ];
    for (const [lx, lz] of lampCoords) {
      addColonialLamp(poolIron, poolAmber, lx, 0.16, lz, 4.35, colIron, colBronze, colAmber, { groundY: 0.16 });
    }

    // Ornate plaza benches flanking entrance axis
    addPlazaBench(poolIron, poolWood, -5.8, 0.16, 11.4, Math.PI * 0.5, colIron, colCedarLight);
    addPlazaBench(poolIron, poolWood, 5.8, 0.16, 11.4, -Math.PI * 0.5, colIron, colCedarLight);
    addPlazaBench(poolIron, poolWood, -11.6, 0.16, 0.2, Math.PI * 0.5, colIron, colCedarLight);
    addPlazaBench(poolIron, poolWood, 11.6, 0.16, 0.2, -Math.PI * 0.5, colIron, colCedarLight);

    // Sculpted Baroque octagonal stone fountain in -X side atrium (clear of main walkway!)
    const fx = -11.9;
    const fz = 7.4;
    poolStone.get(512).addLathe(
      fx,
      0.16,
      fz,
      [
        [1.82, 0.0],
        [1.76, 0.18],
        [1.56, 0.22],
        [1.56, 0.66],
        [1.72, 0.72],
        [1.68, 0.86],
        [1.36, 0.86],
        [1.32, 0.34],
      ],
      8,
      colCanteraLight,
      { groundY: 0.16 }
    );
    // Warm sage-jade calm water disc inside basin (Zero-Blue!)
    poolTrees.get(64).addCylinder(fx, 0.64, fz, 1.32, 1.32, 0.04, 8, colJadeTile, { groundY: 0.5 });
    // Center tiered stone finial
    poolStone.get(512).addLathe(
      fx,
      0.34,
      fz,
      [
        [0.36, 0.0],
        [0.24, 0.52],
        [0.64, 0.76],
        [0.66, 0.92],
        [0.22, 0.92],
        [0.14, 1.48],
        [0.28, 1.62],
        [0.06, 1.92],
      ],
      10,
      colCanteraWarm,
      { groundY: 0.34 }
    );

    // 6 Off-Asphalt Tree Pits with grates & multi-bough Guadalajara canopy trees
    const treePits = [
      [-12.6, 11.8, colFoliage],
      [12.6, 11.8, colAmber],
      [-12.0, -5.8, colJadeTile],
      [12.0, -5.8, colFoliage],
      [-12.2, -13.6, colGold],
      [12.2, -13.6, colFoliage],
    ];
    for (let i = 0; i < treePits.length; i++) {
      const [tx, tz, leafCol] = treePits[i];
      poolStone.get(256).addRing(tx, 0.16, tz, 0.68, 0.96, 0.24, 12, colCanteraWarm, { groundY: 0.16 });
      poolIron.get(256).addRing(tx, 0.165, tz, 0.26, 0.66, 0.02, 12, colIron, { groundY: 0.16 });
      poolTrees.get(2500).addTreeCluster(
        tx,
        0.16,
        tz,
        1,
        0.2,
        6.4 + (i % 3) * 0.75,
        colCedar,
        leafCol,
        {
          seed: 990 + i * 71,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: 0.16,
        }
      );
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // =========================================================================
  // 8. entrance_main
  //    TRUE OPEN street-aligned Churrigueresque portal at (X = 0.0, Z = +10.2)
  //    Clear opening: width 3.6m (X: -1.8..+1.8), height 4.8m (Y: 0.36..5.16)
  //    Hollow walkable vestibule: 6.4m deep (Z = +10.2 -> +3.8)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "l99_portal_surround");
    const poolWood = createPrimPool(grp, matTimber, "l99_open_cedar_doors");
    const poolBronze = createPrimPool(grp, matBronzeIron, "l99_portal_lanterns_iron");
    const poolAmber = createPrimPool(grp, matWarmOled, "l99_portal_amber_glow");
    const poolGlass = createPrimPool(grp, matAmberGlass, "l99_retablo_backdrop");

    // Multi-order sculpted arched Baroque stone surround framing X in [-1.8, +1.8]
    poolStone.get(512).addArch(0, 0.36, 10.28, 4.72, 5.20, 0.62, 0.56, 18, colCanteraLight, {
      spandrel: false,
      keystone: true,
      groundY: 0.36,
    });
    poolStone.get(512).addArch(0, 0.36, 10.02, 4.24, 4.92, 0.92, 0.32, 16, colCanteraWarm, {
      spandrel: false,
      keystone: false,
      groundY: 0.36,
    });
    // Sculpted flanking jamb pilasters inside opening margin (outside X in [-1.8, +1.8]!)
    for (const sx of [-1, 1]) {
      poolStone.get(64).addBox(sx * 2.02, 2.76, 9.65, 0.44, 4.80, 1.14, shadeColor(colCanteraWarm, 0.95), { groundY: 0.36 });
      // Carved stone hood corbel bracket
      poolStone.get(64).addBox(sx * 2.38, 5.10, 10.68, 0.36, 0.58, 0.72, colCanteraLight, { groundY: 4.8 });
    }
    // Projecting carved stone canopy/hood over portal (Y = 5.42..5.72)
    poolStone.get(64).addBox(0, 5.56, 10.72, 5.4, 0.28, 1.05, colCanteraLight, { groundY: 5.2 });
    poolAmber.get(64).addBox(0, 5.40, 10.72, 4.4, 0.05, 0.14, colAmber, { groundY: 5.2, aoStrength: 0.05 });

    // Flanking bronze wall sconce lanterns at portal jambs
    for (const sx of [-1, 1]) {
      poolBronze.get(128).addBox(sx * 2.38, 3.25, 10.42, 0.16, 0.14, 0.36, colIron, { groundY: 3.0 });
      poolBronze.get(128).addCylinder(sx * 2.38, 3.32, 10.56, 0.14, 0.20, 0.08, 6, colBronze, { groundY: 3.0 });
      poolAmber.get(128).addCylinder(sx * 2.38, 3.40, 10.56, 0.10, 0.14, 0.30, 6, colAmber, { groundY: 3.0, aoStrength: 0.06 });
      poolBronze.get(128).addLathe(sx * 2.38, 3.70, 10.56, [[0.18, 0.0], [0.06, 0.16], [0.02, 0.26]], 6, colBronze, { groundY: 3.5 });
    }

    // Heavy paneled cedar double-doors SWUNG OPEN INWARD against vestibule side walls (clear walkway!)
    for (const sx of [-1, 1]) {
      const doorYaw = sx > 0 ? Math.PI * 0.44 : -Math.PI * 0.44;
      const dx = sx * 1.92;
      const dz = 8.45;
      poolWood.get(64).addBox(dx, 2.25, dz, 0.12, 3.78, 1.56, colCedar, { yaw: doorYaw, groundY: 0.36 });
      // Brass nailhead bosses (clavos de bronce)
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 3; col++) {
          poolBronze.get(64).addSphere(
            dx - sx * 0.07,
            0.95 + row * 0.85,
            dz - 0.50 + col * 0.50,
            0.032,
            0.032,
            0.032,
            4,
            6,
            colGold,
            { groundY: 0.8 }
          );
        }
      }
    }

    // HOLLOW WALKABLE VESTIBULE / NARTHEX (Z = +10.2 -> +3.8, depth = 6.4m, X in [-4.8, +4.8])
    // Checkered travertine & dark stone floor at Y = 0.36
    for (let ix = -3; ix <= 3; ix++) {
      for (let iz = 0; iz < 5; iz++) {
        const checker = (ix + iz) % 2 === 0;
        poolStone.get(64).addBox(
          ix * 1.35,
          0.32,
          4.45 + iz * 1.25,
          1.34,
          0.08,
          1.24,
          checker ? colCreamFloor : colDarkStone,
          { groundY: 0.16 }
        );
      }
    }
    // Vestibule side walls & interior pilasters
    for (const sx of [-1, 1]) {
      poolStone.get(64).addBox(sx * 4.95, 3.36, 6.95, 0.50, 6.00, 6.40, shadeColor(colCanteraLight, 0.90), { groundY: 0.36 });
      for (const pz of [5.0, 7.0, 8.8]) {
        poolStone.get(64).addBox(sx * 4.62, 3.36, pz, 0.24, 5.90, 0.42, colCanteraWarm, { groundY: 0.36 });
      }
      // Carved stone holy water fonts flanking vestibule interior
      poolStone.get(256).addLathe(
        sx * 2.55,
        0.36,
        7.85,
        [[0.30, 0.0], [0.16, 0.34], [0.14, 0.72], [0.42, 0.96], [0.40, 1.06], [0.28, 1.02]],
        10,
        colCanteraLight,
        { groundY: 0.36 }
      );
    }
    // Vestibule vaulted ceiling + ribs + hanging amber chandelier
    poolStone.get(64).addBox(0, 6.42, 6.95, 10.4, 0.34, 6.60, shadeColor(colCanteraWarm, 0.85), { groundY: 6.0 });
    for (const rz of [4.6, 6.8, 9.0]) {
      poolStone.get(256).addArch(0, 4.90, rz, 9.4, 1.48, 0.34, 0.24, 14, colCanteraLight, { spandrel: false, groundY: 4.8 });
    }
    poolBronze.get(64).addCylinder(0, 4.15, 6.8, 0.035, 0.035, 2.15, 6, colIron, { groundY: 4.1 });
    poolBronze.get(256).addRing(0, 3.85, 6.8, 0.62, 0.74, 0.14, 12, colGold, { groundY: 3.8 });
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6;
      poolAmber.get(128).addSphere(Math.cos(a) * 0.68, 4.08, 6.8 + Math.sin(a) * 0.68, 0.08, 0.11, 0.08, 5, 6, colAmber, { groundY: 4.0, aoStrength: 0.05 });
    }

    // Back vestibule sanctuary wall at Z = +3.8 with recessed gilded retablo arch backdrop!
    poolStone.get(64).addBox(0, 3.36, 3.65, 10.2, 6.00, 0.34, colCanteraWarm, { groundY: 0.36 });
    poolStone.get(512).addArch(0, 0.36, 3.92, 5.2, 5.1, 0.44, 0.42, 16, colGold, { spandrel: false, keystone: true, groundY: 0.36 });
    poolGlass.get(64).addBox(0, 2.55, 3.84, 4.1, 4.2, 0.08, shadeColor(colAmber, 0.85), { groundY: 0.5 });
    // Inner timber chancel screen grille
    for (let gx = -1.6; gx <= 1.61; gx += 0.4) {
      poolWood.get(64).addBox(gx, 2.15, 3.96, 0.06, 3.55, 0.06, colCedarLight, { groundY: 0.36 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Assemble root strictly once with all unique requiredParts + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childPartNames = [...nonRootParts];
  if (!childPartNames.includes("entrance_main")) {
    childPartNames.push("entrance_main");
  }
  const orderedChildren = childPartNames.map((partName) => {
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
    yawDeg: entry.yawDeg ?? 0.0,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childPartNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 10.2,
        widthM: 3.6,
        heightM: 4.6,
        hollowDepthM: 6.4,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL99();
