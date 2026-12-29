#!/usr/bin/env node
/**
 * Wave-5 Landmark Shard Builder: L69
 * Plaza Galerias Torre Reloj y Plaza Sur (Av. Rafael Sanzio, Zapopan)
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
const SHARD_ID = "L69";
const BUILDER_NAME = "build_L69.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Rafael Sanzio";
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
  const aoStr = opts.aoStrength ?? 0.34;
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
 * Circular clock dial oriented outward along local +Z, rotated by yaw around (cx, cy, cz).
 */
function addClockFace(poolBronze, poolOled, poolDark, cx, cy, cz, radius, yaw, colBezel, colFace, colHand) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];

  // Stepped outer + mid bronze bezel rings
  const segs = 40;
  for (const [rOff, tubeR, zOff, segN, col] of [
    [0.02, 0.20, 0.14, 10, colBezel],
    [-0.14, 0.08, 0.18, 8, shadeColor(colBezel, 1.08)],
    [-0.24, 0.05, 0.10, 8, colHand],
  ]) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      pts.push(xf(Math.cos(a) * (radius + rOff), Math.sin(a) * (radius + rOff), zOff));
    }
    poolBronze.get(1600).addTube(pts, tubeR, segN, col, { groundY: cy - radius });
  }

  // Warm backlit circular dial disc (with subtle concentric ring subdivision)
  const mb = poolOled.get(1024);
  const center = xf(0, 0, 0.05);
  const innerR = radius * 0.56;
  const outerR = radius - 0.12;
  for (let i = 0; i < segs; i++) {
    const a0 = (TAU * i) / segs;
    const a1 = (TAU * (i + 1)) / segs;
    const pi0 = xf(Math.cos(a0) * innerR, Math.sin(a0) * innerR, 0.05);
    const pi1 = xf(Math.cos(a1) * innerR, Math.sin(a1) * innerR, 0.05);
    const po0 = xf(Math.cos(a0) * outerR, Math.sin(a0) * outerR, 0.05);
    const po1 = xf(Math.cos(a1) * outerR, Math.sin(a1) * outerR, 0.05);
    mb.addFlatQuad(center, pi0, pi1, pi1, shadeColor(colFace, 1.04), { groundY: cy - radius, aoStrength: 0.06 });
    mb.addFlatQuad(pi0, po0, po1, pi1, colFace, { groundY: cy - radius, aoStrength: 0.08 });
  }

  // 60 fine minute tick marks + 12 bold hour batons
  for (let m = 0; m < 60; m++) {
    const a = (TAU * m) / 60;
    const isHour = m % 5 === 0;
    const isCardinal = m % 15 === 0;
    const r0 = radius * (isCardinal ? 0.62 : isHour ? 0.72 : 0.80);
    const r1 = radius * 0.88;
    const pA = xf(Math.sin(a) * r0, Math.cos(a) * r0, 0.12);
    const pB = xf(Math.sin(a) * r1, Math.cos(a) * r1, 0.12);
    poolDark.get(96).addTube([pA, pB], isCardinal ? 0.068 : isHour ? 0.044 : 0.020, 6, colHand, { groundY: cy - radius });
  }

  // Clock hands set at iconic 10:10
  const hourA = -Math.PI * 0.34;
  const minA = Math.PI * 0.31;
  poolDark.get(128).addTube([xf(0, 0, 0.18), xf(Math.sin(hourA) * radius * 0.50, Math.cos(hourA) * radius * 0.50, 0.18)], 0.075, 8, colHand, { groundY: cy });
  poolDark.get(128).addTube([xf(0, 0, 0.22), xf(Math.sin(minA) * radius * 0.72, Math.cos(minA) * radius * 0.72, 0.22)], 0.052, 8, colHand, { groundY: cy });
  const boss = xf(0, 0, 0.24);
  poolBronze.get(256).addSphere(boss[0], boss[1], boss[2], 0.18, 0.18, 0.12, 8, 12, colBezel, { groundY: cy });
}

/**
 * Sculpted Zapopan plaza palm tree with ringed curved trunk & radiating arch fronds.
 */
function addPlazaPalm(poolTrunk, poolFrond, x, y0, z, height, leanAngle, colTrunk, colFrond, seed = 1) {
  const rings = 14;
  const trunkPts = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const sway = Math.sin(t * Math.PI * 0.65) * 0.48;
    trunkPts.push([x + Math.cos(leanAngle) * sway, y0 + t * height, z + Math.sin(leanAngle) * sway]);
  }
  poolTrunk.get(1024).addTube(trunkPts, 0.20, 8, colTrunk, { groundY: y0 });
  for (let i = 1; i < rings; i++) {
    const p = trunkPts[i];
    const r = 0.25 - (i / rings) * 0.05;
    poolTrunk.get(128).addCylinder(p[0], p[1] - 0.05, p[2], r * 1.10, r * 0.95, 0.12, 8, shadeColor(colTrunk, 0.85), { groundY: y0 });
  }

  const top = trunkPts[rings];
  const nFronds = 12;
  for (let f = 0; f < nFronds; f++) {
    const fa = (TAU * f) / nFronds + (seed % 7) * 0.21;
    const tier = f % 2 === 0 ? 1.0 : 0.82;
    const reach = (2.5 + (f % 3) * 0.42) * tier;
    const droop = 0.62 + (f % 2) * 0.42;
    const mb = poolFrond.get(384);
    const segs = 7;
    const midPts = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const rr = t * reach;
      const yy = Math.sin(t * Math.PI * 0.78) * 1.22 * tier - t * t * droop;
      midPts.push([top[0] + Math.cos(fa) * rr, top[1] + yy, top[2] + Math.sin(fa) * rr]);
    }
    poolTrunk.get(256).addTube(midPts, 0.032, 5, shadeColor(colTrunk, 1.06), { groundY: y0 });
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const evalPt = (t, side) => {
        const rr = t * reach;
        const yy = Math.sin(t * Math.PI * 0.78) * 1.22 * tier - t * t * droop - Math.abs(side) * 0.12;
        const width = Math.sin(t * Math.PI) * 0.48 + 0.05;
        const px = top[0] + Math.cos(fa) * rr - Math.sin(fa) * side * width;
        const pz = top[2] + Math.sin(fa) * rr + Math.cos(fa) * side * width;
        return [px, top[1] + yy, pz];
      };
      const c0 = evalPt(t0, 0);
      const c1 = evalPt(t1, 0);
      const l0 = evalPt(t0, 1);
      const l1 = evalPt(t1, 1);
      const r0 = evalPt(t0, -1);
      const r1 = evalPt(t1, -1);
      const shade = 0.86 + 0.24 * (1.0 - t0 * 0.4);
      mb.addFlatQuad(c0, l0, l1, c1, shadeColor(colFrond, shade), { groundY: y0, aoStrength: 0.22 });
      mb.addFlatQuad(r0, c0, c1, r1, shadeColor(colFrond, shade * 0.92), { groundY: y0, aoStrength: 0.22 });
    }
  }
}

/**
 * Jalisco ornamental agave rosette cluster for plaza beds & atrium planters.
 */
function addAgaveRosette(poolBot, cx, y0, cz, scale, colLeaf, seed = 1) {
  const nLeaves = 16;
  const mb = poolBot.get(1024);
  for (let i = 0; i < nLeaves; i++) {
    const ring = i < 6 ? 0 : 1;
    const a = (TAU * (ring === 0 ? i : i - 6)) / (ring === 0 ? 6 : 10) + ring * 0.35 + (seed % 5) * 0.2;
    const len = (ring === 0 ? 0.62 : 0.98) * scale;
    const lift = (ring === 0 ? 0.86 : 0.46) * scale;
    const width = (ring === 0 ? 0.14 : 0.18) * scale;
    const ca = Math.cos(a), sa = Math.sin(a);
    const sx = -sa, sz = ca;
    const col = shadeColor(colLeaf, ring === 0 ? 1.08 : 0.90 + (i % 3) * 0.05);
    const segs = 3;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs, t1 = (s + 1) / segs;
      const w0 = width * (1.0 - t0 * 0.85);
      const w1 = width * (1.0 - t1 * 0.88);
      const r0 = len * t0, r1 = len * t1;
      const h0 = y0 + lift * Math.sin(t0 * Math.PI * 0.52);
      const h1 = y0 + lift * Math.sin(t1 * Math.PI * 0.52) - t1 * t1 * 0.10 * scale;
      const c0 = [cx + ca * r0, h0, cz + sa * r0];
      const c1 = [cx + ca * r1, h1, cz + sa * r1];
      const l0 = [c0[0] + sx * w0, h0 + 0.04 * scale, c0[2] + sz * w0];
      const l1 = [c1[0] + sx * w1, h1 + 0.03 * scale, c1[2] + sz * w1];
      const p0 = [c0[0] - sx * w0, h0 + 0.04 * scale, c0[2] - sz * w0];
      const p1 = [c1[0] - sx * w1, h1 + 0.03 * scale, c1[2] - sz * w1];
      mb.addFlatQuad(c0, l0, l1, c1, col, { groundY: y0, aoStrength: 0.25 });
      mb.addFlatQuad(p0, c0, c1, p1, shadeColor(col, 0.92), { groundY: y0, aoStrength: 0.25 });
    }
  }
}

/**
 * Modern cantilevered Zapopan boulevard lamp with warm amber LED bar head.
 */
function addModernLamp(poolMetal, poolAmber, x, y0, z, yaw, height, colMetal, colAmber) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];

  poolMetal.get(128).addCylinder(x, y0, z, 0.14, 0.09, height, 8, colMetal, { groundY: y0 });
  const armP = xf(0, height - 0.12, 0.65);
  poolMetal.get(64).addBox(armP[0], armP[1], armP[2], 0.12, 0.12, 1.38, colMetal, { yaw, groundY: y0 });
  const headP = xf(0, height - 0.12, 1.24);
  poolMetal.get(64).addBox(headP[0], headP[1], headP[2], 0.44, 0.10, 0.86, colMetal, { yaw, groundY: y0 });
  const ledP = xf(0, height - 0.18, 1.24);
  poolAmber.get(64).addBox(ledP[0], ledP[1], ledP[2], 0.34, 0.04, 0.72, colAmber, { yaw, groundY: y0, aoStrength: 0.05 });
}

/**
 * Sculpted travertine & parota wood plaza bench.
 */
function addModernBench(poolStone, poolWood, cx, y0, cz, length, yaw, colStone, colWood) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];
  for (const lx of [-length * 0.36, length * 0.36]) {
    const leg = xf(lx, 0.21, 0);
    poolStone.get(64).addBox(leg[0], leg[1], leg[2], 0.28, 0.42, 0.66, shadeColor(colStone, 0.92), { yaw, groundY: y0 });
  }
  for (let i = 0; i < 4; i++) {
    const slat = xf(0, 0.45, -0.22 + i * 0.145);
    poolWood.get(64).addBox(slat[0], slat[1], slat[2], length, 0.06, 0.11, shadeColor(colWood, 0.94 + i * 0.03), { yaw, groundY: y0 });
  }
}

function buildL69() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L69_Plaza_Galerias_Torre_Reloj_Y_Plaza_Sur");

  // Warm Zero-Blue Guadalajara Contemporary Mall PBR Materials
  const matLimestone = scene.addMaterial("Travertino_Y_Cantera_Galerias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matBronze = scene.addMaterial("Bronce_Y_Aluminio_Galerias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.28,
  });
  const matParota = scene.addMaterial("Parota_Y_Cobre_Sofitos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.10,
    roughnessFactor: 0.50,
    doubleSided: true,
  });
  const matBasalt = scene.addMaterial("Asfalto_Y_Basalto_Sanzio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.82,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Bronce_Galerias", {
    baseColorFactor: [0.36, 0.34, 0.27, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Palmeras_Y_Jardin_Plaza_Sur", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Reloj_Ambar_OLED", {
    baseColorFactor: [1.0, 0.88, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.95, 0.52, 0.10],
    doubleSided: true,
  });
  const matOrangeSign = scene.addMaterial("Acento_OLED_Naranja_Galerias", {
    baseColorFactor: [1.0, 0.72, 0.32, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.42, 0.04],
    doubleSided: true,
  });

  // L69 Palette Hexes (strictly warm Zero-Blue OLED)
  const colCream = hexToLinear("#DCD6CC");
  const colSandstone = hexToLinear("#A69B8D");
  const colCharcoal = hexToLinear("#524D47");
  const colAsphalt = hexToLinear("#2C2926");
  const colCopper = hexToLinear("#D8914E");
  const colParota = hexToLinear("#8B5A32");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3F7B55");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colTactile = hexToLinear("#E6AB38");
  const colLightTile = hexToLinear("#EFE9DF");

  // Spatial Plan (strictly 54 x 24 x 46 m, minY = 0.0000 m):
  //   Parcel: X in [-27.0, +27.0] (54m), Z in [-23.0, +23.0] (46m)
  //   Av. Rafael Sanzio roadway edge: Z in [+16.8, +23.0] (Y = 0.000..0.015)
  //   Raised 0.16m Plaza Sur sidewalk/banqueta: X in [-27.0, +27.0], Z in [-23.0, +16.8]
  //   Main mall wings: X in [-24.0, -8.8] & [+8.8, +24.0], Z in [-20.0, +2.8], Y: 0.16..12.0m
  //   Central Rotunda Glass Drum: centered at (0, -2.0), front facade face at Z = +7.0
  //   Monumental Torre del Reloj (Clock Tower): rising directly above atrium drum, X in [-4.0, +4.0], Z in [-3.0, +4.6], peak spire Y = 23.8m
  //   TRUE OPEN entrance_main portal at (X = 0.0, Z = +7.0):
  //     Clear width = 4.8m (X in [-2.4, +2.4]), height = 4.6m (Y in [0.16, 4.76]),
  //     hollow walkable atrium vestibule depth = 6.8m (Z = +7.0 -> +0.2)!

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolBase = createPrimPool(grp, matBasalt, "l69_road_asphalt_base");
    const poolStone = createPrimPool(grp, matLimestone, "l69_plaza_travertine_paving");
    const poolJade = createPrimPool(grp, matBotanical, "l69_reflection_pool_jade");
    const poolOled = createPrimPool(grp, matWarmOled, "l69_tactile_and_pool_rim");

    // Strict Y = 0.0000 base plate across full 54 x 46m footprint
    poolBase.get(64).addBox(0, 0.006, 0.0, 54.0, 0.012, 46.0, colAsphalt, { groundY: 0.0 });

    // Av. Rafael Sanzio crowned asphalt deck (Z: +16.8..+23.0)
    addParametricPatch(
      poolBase,
      72,
      10,
      (u, v) => {
        const x = -27.0 + u * 54.0;
        const z = 16.8 + v * 6.2;
        const crown = 0.018 * Math.sin(v * Math.PI);
        return [x, 0.012 + crown, z];
      },
      (u, v) => {
        const lane = v > 0.48 && v < 0.52 && Math.floor(u * 18) % 2 === 0;
        return lane ? colCream : shadeColor(colAsphalt, 0.96 + 0.08 * Math.sin(u * Math.PI * 10));
      },
      { groundY: 0.0, uvScaleU: 12, uvScaleV: 2, flip: true }
    );

    // Pedestrian crosswalk stripes at center (X in [-4.5, +4.5])
    for (let i = -4; i <= 4; i++) {
      poolStone.get(64).addBox(i * 1.05, 0.025, 19.8, 0.52, 0.016, 4.4, colLightTile, { groundY: 0.0 });
    }

    // Continuous 0.16m raised banqueta & Plaza Sur podium slab (Z: -23.0..+16.8)
    poolStone.get(64).addBox(0, 0.08, -3.1, 54.0, 0.16, 39.8, colCream, { groundY: 0.0 });

    // Beveled granite curb along Av. Rafael Sanzio (Z = +16.8)
    poolStone.get(256).addCorniceProfile(
      0,
      0.01,
      16.72,
      54.0,
      0.18,
      [[0.0, 0.0], [0.18, 0.0], [0.16, 0.12], [0.06, 0.16], [0.0, 0.16]],
      shadeColor(colSandstone, 0.92),
      { height: 0.16, groundY: 0.0 }
    );

    // Yellow tactile wheelchair corner ramps
    for (const sx of [-1, 1]) {
      const rx = sx * 6.4;
      poolOled.get(64).addBox(rx, 0.166, 16.35, 2.4, 0.018, 0.72, colTactile, { groundY: 0.16, aoStrength: 0.12 });
      poolBase.get(64).addBox(sx * 24.8, 0.095, 16.25, 3.0, 0.13, 1.1, colSandstone, { groundY: 0.0 });
      poolOled.get(64).addBox(sx * 24.8, 0.166, 15.9, 2.4, 0.018, 0.52, colTactile, { groundY: 0.16, aoStrength: 0.12 });
    }

    // Radial travertine & basalt medallion forecourt centered on entrance_main approach (X=0, Z=+11.6)
    for (let r = 1; r <= 4; r++) {
      const rad = r * 1.45;
      poolStone.get(256).addRing(0, 0.165, 11.6, rad - 0.55, rad, 0.02, 28, r % 2 === 0 ? colSandstone : colCharcoal, { groundY: 0.16 });
    }
    // Checkered promenade slabs flanking radial court
    for (let ix = -11; ix <= 11; ix++) {
      if (Math.abs(ix) <= 3) continue;
      for (let iz = 0; iz < 4; iz++) {
        const checker = (ix + iz) % 2 === 0;
        poolStone.get(64).addBox(ix * 2.1, 0.166, 6.2 + iz * 2.5, 2.02, 0.016, 2.42, checker ? colLightTile : shadeColor(colSandstone, 0.96), { groundY: 0.16 });
      }
    }

    // Stepped elliptical reflection pool & fountain court on -X side of Plaza Sur (X=-16.0, Z=+11.2)
    poolStone.get(512).addLathe(
      -16.0,
      0.16,
      11.2,
      [
        [5.15, 0.0],
        [5.15, 0.42],
        [4.75, 0.48],
        [4.55, 0.48],
        [4.55, 0.24],
      ],
      28,
      colLightTile,
      { groundY: 0.16 }
    );
    // Rippled sage-jade water surface inside reflection pool (Zero-Blue!)
    addParametricPatch(
      poolJade,
      36,
      10,
      (u, v) => {
        const a = u * TAU;
        const r = 0.25 + v * 4.28;
        const wave = 0.018 * Math.sin(v * Math.PI * 6.0) * (1.0 - v * 0.45);
        return [-16.0 + Math.cos(a) * r, 0.46 + wave, 11.2 + Math.sin(a) * r];
      },
      (u, v) => shadeColor(colJade, 0.90 + 0.16 * Math.sin(v * Math.PI * 6.0)),
      { groundY: 0.4, uvScaleU: 4, uvScaleV: 2, flip: true }
    );
    poolOled.get(256).addRing(-16.0, 0.45, 11.2, 4.46, 4.55, 0.04, 32, colAmber, { groundY: 0.4, aoStrength: 0.06 });

    // Raised terraced green lawn planter deck on +X side of Plaza Sur (X=+16.0, Z=+11.2)
    poolStone.get(512).addLathe(
      16.0,
      0.16,
      11.2,
      [[5.2, 0.0], [5.2, 0.36], [4.75, 0.42], [4.75, 0.16]],
      24,
      colSandstone,
      { groundY: 0.16 }
    );
    poolJade.get(256).addCylinder(16.0, 0.40, 11.2, 4.74, 4.74, 0.06, 24, colFoliage, { groundY: 0.35 });

    // Rear service apron (-Z)
    poolBase.get(64).addBox(0, 0.166, -21.5, 48.0, 0.018, 2.8, shadeColor(colCharcoal, 0.88), { groundY: 0.16 });

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume
  //    (Wings + Curved Rotunda split around entrance_main X in [-2.4, +2.4], Y in [0.16, 4.76]
  //     + Monumental Torre del Reloj rising to Y = 23.8m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolWall = createPrimPool(grp, matLimestone, "l69_wings_and_clock_tower");
    const poolBase = createPrimPool(grp, matBasalt, "l69_basalt_plinth_dado");

    // Dark basalt base plinth running along outer wings (never blocking center portal!)
    for (const sx of [-1, 1]) {
      poolBase.get(64).addBox(sx * 16.4, 0.62, -8.6, 15.3, 0.92, 23.0, colCharcoal, { groundY: 0.16 });
      // Main two-story commercial gallery wings (X: 8.8..24.0, Z: -20.0..+2.8, Y: 0.16..12.0)
      poolWall.get(64).addBox(sx * 16.4, 6.08, -8.6, 15.2, 11.84, 22.8, colCream, { groundY: 0.16 });
      // Stepped upper architectural attic setback (Y: 12.0..13.2)
      poolWall.get(64).addBox(sx * 16.4, 12.60, -10.5, 13.8, 1.20, 17.6, shadeColor(colSandstone, 1.02), { groundY: 11.8 });
    }

    // Central mall atrium box behind hollow vestibule (Z: -20.0..+0.2, X: -8.8..+8.8, Y: 0.16..12.0)
    poolWall.get(64).addBox(0, 6.08, -9.9, 17.6, 11.84, 20.2, colCream, { groundY: 0.16 });

    // Front rotunda flanking limestone pylons at Z = +2.8..+7.0 (leaving X in [-2.4, +2.4] completely open!)
    for (const sx of [-1, 1]) {
      // Inner solid masonry flanking cheek flanking open portal vestibule
      poolWall.get(64).addBox(sx * 6.55, 6.08, 4.90, 4.50, 11.84, 4.20, colCream, { groundY: 0.16 });
      // Front face curved outer corner mass
      poolWall.get(64).addCylinder(sx * 8.6, 0.16, 2.8, 3.2, 3.2, 11.84, 16, colSandstone, { groundY: 0.16 });
    }
    // Upper rotunda drum transom above portal (Y: 4.76..12.40 — strictly above doorway Y=4.76!)
    poolWall.get(64).addBox(0, 8.58, 5.20, 8.60, 7.64, 3.60, colCream, { groundY: 4.76 });

    // MONUMENTAL TORRE DEL RELOJ (Clock Tower) rising from Y = 12.0m to 20.8m (+ lantern & spire to 23.8m!)
    // Center at (X = 0.0, Z = +1.8) directly crowning Plaza Sur entrance axis
    poolWall.get(64).addBox(0, 14.30, 1.8, 6.80, 4.60, 6.80, colCream, { groundY: 12.0 });
    poolWall.get(64).addBox(0, 18.20, 1.8, 5.90, 3.60, 5.90, colSandstone, { groundY: 16.2 });
    // Recessed chamfered corner piers of clock tower
    for (const dx of [-2.85, 2.85]) {
      for (const dz of [-2.85, 2.85]) {
        poolBase.get(64).addBox(dx, 16.40, 1.8 + dz, 0.86, 8.40, 0.86, colCharcoal, { groundY: 12.0 });
      }
    }
    // Upper cantilevered clock tower deck cap (Y = 20.0..20.6)
    poolWall.get(64).addBox(0, 20.30, 1.8, 6.40, 0.60, 6.40, colCream, { groundY: 20.0 });

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Sculpted_Facade_Or_Colonade
  //    (4 Monumental Clock Faces w/ bezels & hands, vertical travertine pilasters,
  //     warm bronze brise-soleil louvers, upper terrace colonnade, spire mast)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matLimestone, "l69_pilasters_and_colonnade");
    const poolBronze = createPrimPool(grp, matBronze, "l69_brise_soleil_clock_bezels");
    const poolParota = createPrimPool(grp, matParota, "l69_cedar_louver_fins");
    const poolOled = createPrimPool(grp, matWarmOled, "l69_clock_faces_amber");

    // 4 HUGE ILLUMINATED CLOCK FACES on Torre del Reloj (centered at X=0, Y=17.95, Z=+1.8)
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const dist = 2.98;
      const fx = Math.sin(yaw) * dist;
      const fz = 1.8 + Math.cos(yaw) * dist;
      addClockFace(poolBronze, poolOled, poolBronze, fx, 17.95, fz, 1.62, yaw, colCopper, colAmber, colCharcoal);
    }

    // Tower decorative vertical fins & cantilevered copper crown brackets
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      for (const lx of [-2.05, 2.05]) {
        const fx = lx * Math.cos(yaw) + 3.45 * Math.sin(yaw);
        const fz = 1.8 - lx * Math.sin(yaw) + 3.45 * Math.cos(yaw);
        poolParota.get(64).addBox(fx, 14.30, fz, 0.24, 4.40, 0.34, colCopper, { yaw, groundY: 12.0 });
      }
      // Upper bracket ribs under clock deck
      for (const lx of [-2.4, -1.2, 0, 1.2, 2.4]) {
        const bx = lx * Math.cos(yaw) + 3.05 * Math.sin(yaw);
        const bz = 1.8 - lx * Math.sin(yaw) + 3.05 * Math.cos(yaw);
        poolBronze.get(64).addBox(bx, 19.90, bz, 0.16, 0.36, 0.62, colCharcoal, { yaw, groundY: 19.6 });
      }
    }
    // Clock tower upper lantern pedestal & spire mast (reaches exact Y = 23.80m!)
    poolParota.get(256).addLathe(
      0,
      20.60,
      1.8,
      [[2.45, 0.0], [2.10, 0.42], [1.65, 1.05], [1.30, 1.18]],
      8,
      colCopper,
      { phase: Math.PI / 8, groundY: 20.6 }
    );
    poolBronze.get(128).addCylinder(0, 21.78, 1.8, 0.14, 0.06, 1.72, 10, colCharcoal, { groundY: 21.7 });
    poolOled.get(128).addSphere(0, 23.62, 1.8, 0.18, 0.18, 0.18, 6, 8, colOrange, { groundY: 23.4, aoStrength: 0.05 });

    // Sweeping front curved portico colonnade & parota-timber louvered arcade wings
    for (const sx of [-1, 1]) {
      // Rhythmic front wing pilasters (+Z face at Z = +2.8)
      for (let i = 0; i < 5; i++) {
        const px = sx * (10.2 + i * 3.35);
        poolStone.get(64).addBox(px, 6.08, 3.02, 0.68, 11.84, 0.56, shadeColor(colCream, 1.04), { groundY: 0.16 });
        // Vertical parota brise-soleil fin blades on upper story
        if (i < 4) {
          for (let f = 1; f <= 4; f++) {
            const fx = px + sx * (f * 0.66);
            poolParota.get(64).addBox(fx, 8.95, 3.12, 0.09, 4.90, 0.42, colParota, { groundY: 6.4 });
          }
          // Projecting horizontal bronze storefront canopy between bays
          poolBronze.get(64).addBox(px + sx * 1.675, 4.92, 3.72, 2.95, 0.18, 1.85, colCharcoal, { groundY: 4.8 });
          poolParota.get(64).addBox(px + sx * 1.675, 4.82, 3.70, 2.86, 0.05, 1.75, colCopper, { groundY: 4.7 });
        }
      }
      // Side wing vertical fins & arched loggia piers along ±X faces (X = ±24.0)
      for (let j = 0; j < 7; j++) {
        const pz = -18.2 + j * 3.35;
        poolStone.get(64).addBox(sx * 24.18, 6.08, pz, 0.54, 11.84, 0.68, colCream, { groundY: 0.16 });
        if (j < 6) {
          for (let f = 1; f <= 3; f++) {
            poolParota.get(64).addBox(sx * 24.22, 9.0, pz + f * 0.84, 0.38, 4.70, 0.09, colParota, { groundY: 6.5 });
          }
        }
      }
      // Sculpted ground-level arcade row flanking outer rotunda corner
      poolStone.get(2048).addArcadeRow(sx * 16.4, 0.16, 3.65, 4, 3.45, 5.10, 0.52, 0.52, colSandstone, {
        segs: 12,
        keystone: true,
        groundY: 0.16,
      });
    }

    // Rear facade pilasters (-Z face at Z = -20.0)
    for (let px = -21.0; px <= 21.1; px += 4.2) {
      poolStone.get(64).addBox(px, 6.08, -20.15, 0.64, 11.84, 0.44, shadeColor(colSandstone, 0.96), { groundY: 0.16 });
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Recessed_Glazing_And_Frames
  //    (Double-height storefront bays, curved rotunda curtain wall,
  //     clock tower glass observation lantern, warm geometric signage bands)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolGlass = createPrimPool(grp, matWarmGlass, "l69_curtain_wall_glazing");
    const poolFrame = createPrimPool(grp, matBronze, "l69_bronze_mullions");
    const poolOrange = createPrimPool(grp, matOrangeSign, "l69_warm_signage_bands");

    // Front wing recessed double-height glazing bays (+Z face at Z = +2.85)
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const bx = sx * (11.875 + i * 3.35);
        poolGlass.get(64).addBox(bx, 2.55, 2.86, 2.68, 4.45, 0.08, shadeColor(colCharcoal, 0.85), { groundY: 0.3 });
        poolGlass.get(64).addBox(bx, 8.95, 2.86, 2.68, 4.85, 0.08, shadeColor(colCharcoal, 0.92), { groundY: 6.4 });
        // Vertical & horizontal bronze mullions
        poolFrame.get(64).addBox(bx, 2.55, 2.92, 0.08, 4.48, 0.12, colCharcoal, { groundY: 0.3 });
        poolFrame.get(64).addBox(bx, 8.95, 2.92, 0.08, 4.88, 0.12, colCharcoal, { groundY: 6.4 });
        poolFrame.get(64).addBox(bx, 3.00, 2.92, 2.72, 0.09, 0.12, colCharcoal, { groundY: 2.8 });
        poolFrame.get(64).addBox(bx, 8.95, 2.92, 2.72, 0.09, 0.12, colCharcoal, { groundY: 8.8 });
      }
      // Side wing recessed glazing bays (±X faces at X = ±24.02)
      for (let j = 0; j < 6; j++) {
        const bz = -16.525 + j * 3.35;
        poolGlass.get(64).addBox(sx * 24.04, 2.65, bz, 0.08, 4.30, 2.68, shadeColor(colCharcoal, 0.86), { groundY: 0.5 });
        poolGlass.get(64).addBox(sx * 24.04, 9.00, bz, 0.08, 4.65, 2.68, shadeColor(colCharcoal, 0.92), { groundY: 6.5 });
        poolFrame.get(64).addBox(sx * 24.08, 9.00, bz, 0.12, 4.68, 0.08, colCharcoal, { groundY: 6.5 });
        poolFrame.get(64).addBox(sx * 24.08, 2.65, bz, 0.12, 4.32, 0.08, colCharcoal, { groundY: 0.5 });
      }
      // Curved rotunda upper glazing panel flanking clock tower front
      poolGlass.get(64).addBox(sx * 5.85, 8.45, 7.06, 2.95, 5.80, 0.10, shadeColor(colCopper, 0.45), { groundY: 5.5 });
      for (const mx of [-0.95, 0.0, 0.95]) {
        poolFrame.get(64).addBox(sx * 5.85 + mx, 8.45, 7.12, 0.08, 5.85, 0.14, colCharcoal, { groundY: 5.5 });
      }
      poolFrame.get(64).addBox(sx * 5.85, 8.45, 7.12, 3.00, 0.10, 0.14, colCharcoal, { groundY: 8.3 });
    }

    // Central upper rotunda glass curtain wall (strictly above entrance_main Y = 4.76!)
    poolGlass.get(64).addBox(0, 8.65, 7.04, 7.80, 5.50, 0.10, shadeColor(colCopper, 0.42), { groundY: 5.8 });
    for (let m = -3; m <= 3; m++) {
      poolFrame.get(64).addBox(m * 1.15, 8.65, 7.10, 0.09, 5.56, 0.15, colCharcoal, { groundY: 5.8 });
    }
    for (const my of [7.2, 9.2, 11.2]) {
      poolFrame.get(64).addBox(0, my, 7.10, 7.90, 0.09, 0.15, colCharcoal, { groundY: my });
    }

    // Warm OLED architectural signage lightbox bands along upper fascia (minimalist, Zero-Blue!)
    for (const sx of [-1, 1]) {
      poolOrange.get(64).addBox(sx * 16.4, 5.65, 3.32, 13.8, 0.28, 0.10, colOrange, { groundY: 5.5, aoStrength: 0.04 });
      poolOrange.get(64).addBox(sx * 16.4, 11.65, 3.32, 14.0, 0.22, 0.10, colAmber, { groundY: 11.4, aoStrength: 0.04 });
    }
    poolOrange.get(64).addBox(0, 11.85, 7.22, 8.2, 0.24, 0.12, colOrange, { groundY: 11.6, aoStrength: 0.04 });

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Cornice_And_Parapet_Trim
  //    (Multi-stepped travertine & bronze roof cornices + warm amber LED halo strips)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolStone = createPrimPool(grp, matLimestone, "l69_stepped_cornices");
    const poolBronze = createPrimPool(grp, matBronze, "l69_bronze_coping");
    const poolOled = createPrimPool(grp, matWarmOled, "l69_amber_halo_strips");

    // Wing continuous cornice & parapet wrap
    for (const sx of [-1, 1]) {
      poolStone.get(512).addCorniceProfile(sx * 16.4, 11.75, -8.6, 15.2, 0.56, null, colCream, {
        wrapRect: [15.2, 22.8],
        height: 0.72,
        groundY: 11.6,
      });
      poolBronze.get(512).addCorniceProfile(sx * 16.4, 12.46, -8.6, 15.4, 0.26, null, colCharcoal, {
        wrapRect: [15.4, 23.0],
        height: 0.18,
        groundY: 12.4,
      });
      // Attic setback coping
      poolBronze.get(512).addCorniceProfile(sx * 16.4, 13.15, -10.5, 13.8, 0.22, null, colCopper, {
        wrapRect: [13.8, 17.6],
        height: 0.16,
        groundY: 13.0,
      });
    }

    // Clock tower tiered cornice moldings (Y = 16.3, 19.9)
    poolStone.get(512).addCorniceProfile(0, 16.25, 1.8, 6.8, 0.52, null, colCream, {
      wrapRect: [6.8, 6.8],
      height: 0.58,
      groundY: 16.0,
    });
    poolBronze.get(512).addCorniceProfile(0, 19.95, 1.8, 6.2, 0.48, null, colCopper, {
      wrapRect: [6.2, 6.2],
      height: 0.52,
      groundY: 19.8,
    });

    // Rotunda front cornice rim
    poolStone.get(512).addCorniceProfile(0, 12.10, 5.2, 8.8, 0.54, null, colCream, {
      wrapRect: [8.8, 3.8],
      height: 0.62,
      groundY: 12.0,
    });

    // Continuous warm amber halo uplight strips under tower & wing cornices
    poolOled.get(64).addBox(0, 16.20, 5.45, 6.8, 0.08, 0.08, colAmber, { groundY: 16.0, aoStrength: 0.05 });
    poolOled.get(64).addBox(0, 16.20, -1.85, 6.8, 0.08, 0.08, colAmber, { groundY: 16.0, aoStrength: 0.05 });
    poolOled.get(64).addBox(-3.65, 16.20, 1.8, 0.08, 0.08, 6.8, colAmber, { groundY: 16.0, aoStrength: 0.05 });
    poolOled.get(64).addBox(3.65, 16.20, 1.8, 0.08, 0.08, 6.8, colAmber, { groundY: 16.0, aoStrength: 0.05 });
    poolOled.get(64).addBox(0, 20.52, 1.8, 6.3, 0.08, 6.3, colAmber, { groundY: 20.4, aoStrength: 0.05 });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Roof_Cupola_Or_Azotea_Detail
  //    (Elliptical vaulted central skylight 'domo central', louvered HVAC penthouses,
  //     warm bronze/amber solar arrays, roof hatches & mechanical chillers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolBronze = createPrimPool(grp, matBronze, "l69_skylight_trusses_hvac");
    const poolGlass = createPrimPool(grp, matWarmGlass, "l69_skylight_glazing");
    const poolStone = createPrimPool(grp, matLimestone, "l69_rooftop_penthouses");
    const poolParota = createPrimPool(grp, matParota, "l69_solar_collectors_bronze");

    // Elliptical vaulted skylight dome over central mall atrium (Z: -17.5..-2.5, X: -6.8..+6.8)
    addParametricPatch(
      poolGlass,
      36,
      26,
      (u, v) => {
        const phi = (u - 0.5) * Math.PI * 0.92;
        const x = Math.sin(phi) * 6.8;
        const y = 12.15 + Math.cos(phi) * 3.15;
        const z = -17.5 + v * 15.0;
        return [x, y, z];
      },
      (u, v) => shadeColor(colCopper, 0.50 + 0.18 * Math.sin(v * Math.PI)),
      { groundY: 12.0, uvScaleU: 10, uvScaleV: 10, flip: true }
    );
    // Steel arch trusses sweeping across skylight vault
    for (let t = 0; t <= 10; t++) {
      const tz = -17.5 + (t / 10) * 15.0;
      const pts = [];
      for (let k = 0; k <= 18; k++) {
        const phi = (k / 18 - 0.5) * Math.PI * 0.92;
        pts.push([Math.sin(phi) * 6.9, 12.18 + Math.cos(phi) * 3.22, tz]);
      }
      poolBronze.get(768).addTube(pts, 0.13, 8, colCharcoal, { groundY: 12.0 });
    }
    // Diagrid cross-bracing ribs along skylight vault
    for (let t = 0; t < 10; t++) {
      const z0 = -17.5 + (t / 10) * 15.0;
      const z1 = -17.5 + ((t + 1) / 10) * 15.0;
      for (let b = 0; b < 6; b++) {
        const phi0 = (b / 6 - 0.5) * Math.PI * 0.92;
        const phi1 = ((b + 1) / 6 - 0.5) * Math.PI * 0.92;
        poolBronze.get(128).addTube(
          [
            [Math.sin(phi0) * 6.86, 12.18 + Math.cos(phi0) * 3.18, z0],
            [Math.sin(phi1) * 6.86, 12.18 + Math.cos(phi1) * 3.18, z1],
          ],
          0.055,
          6,
          colCopper,
          { groundY: 12.0 }
        );
      }
    }
    // Longitudinal purlins
    for (const u of [-0.42, -0.28, -0.14, 0.0, 0.14, 0.28, 0.42]) {
      const phi = u * Math.PI * 0.92;
      poolBronze.get(64).addBox(Math.sin(phi) * 6.88, 12.18 + Math.cos(phi) * 3.20, -10.0, 0.12, 0.12, 15.2, colCharcoal, { groundY: 12.0 });
    }

    // Dual wing azotea HVAC mechanical penthouses + multi-blade cooling fans + ducts
    for (const sx of [-1, 1]) {
      const px = sx * 16.4;
      poolStone.get(64).addBox(px, 14.05, -13.2, 6.2, 1.75, 5.4, shadeColor(colSandstone, 0.90), { groundY: 13.2 });
      poolBronze.get(64).addBox(px, 14.98, -13.2, 6.5, 0.14, 5.7, colCharcoal, { groundY: 14.8 });
      for (let lv = 0; lv < 5; lv++) {
        poolBronze.get(64).addBox(px, 13.48 + lv * 0.28, -10.45, 5.6, 0.09, 0.12, colCharcoal, { groundY: 13.4 });
        poolBronze.get(64).addBox(px, 13.48 + lv * 0.28, -15.95, 5.6, 0.09, 0.12, colCharcoal, { groundY: 13.4 });
      }
      // Dual rooftop chiller fan rings with 6 pitched fan blades each
      for (const fx of [-1.6, 1.6]) {
        poolBronze.get(384).addRing(px + fx, 15.05, -13.2, 0.68, 0.94, 0.44, 18, colCharcoal, { groundY: 15.0 });
        poolBronze.get(128).addCylinder(px + fx, 15.12, -13.2, 0.22, 0.22, 0.28, 10, colCopper, { groundY: 15.0 });
        for (let fb = 0; fb < 6; fb++) {
          const fa = (TAU * fb) / 6;
          poolBronze.get(64).addBox(
            px + fx + Math.cos(fa) * 0.42,
            15.26,
            -13.2 + Math.sin(fa) * 0.42,
            0.44,
            0.04,
            0.14,
            shadeColor(colCharcoal, 1.15),
            { yaw: -fa, groundY: 15.2 }
          );
        }
      }
      // Solar thermal collector arrays (3x3 = 9 framed collectors per wing = 18 total, warm bronze!)
      for (let row = 0; row < 3; row++) {
        const rz = -4.2 - row * 2.1;
        for (let col = 0; col < 3; col++) {
          const cx = px - 3.6 + col * 3.6;
          poolBronze.get(64).addBox(cx - 1.1, 13.52, rz - 0.5, 0.10, 0.64, 0.10, colCharcoal, { groundY: 13.2 });
          poolBronze.get(64).addBox(cx + 1.1, 13.52, rz - 0.5, 0.10, 0.64, 0.10, colCharcoal, { groundY: 13.2 });
          poolBronze.get(64).addBox(cx - 1.1, 13.38, rz + 0.5, 0.10, 0.36, 0.10, colCharcoal, { groundY: 13.2 });
          poolBronze.get(64).addBox(cx + 1.1, 13.38, rz + 0.5, 0.10, 0.36, 0.10, colCharcoal, { groundY: 13.2 });
          const p0 = [cx - 1.45, 13.56, rz + 0.65];
          const p1 = [cx + 1.45, 13.56, rz + 0.65];
          const p2 = [cx + 1.45, 13.94, rz - 0.65];
          const p3 = [cx - 1.45, 13.94, rz - 0.65];
          poolParota.get(64).addFlatQuad(p0, p1, p2, p3, shadeColor(colCharcoal, 0.85), { groundY: 13.2 });
          poolParota.get(64).addFlatQuad(p3, p2, p1, p0, colCopper, { groundY: 13.2 });
          poolBronze.get(256).addTube([p0, p1, p2, p3, p0], 0.035, 5, colCopper, { groundY: 13.2 });
        }
      }
      // Roof access hatch
      poolStone.get(64).addBox(sx * 11.2, 13.55, -17.2, 1.8, 0.72, 1.8, colCream, { groundY: 13.2 });
      poolBronze.get(64).addBox(sx * 11.2, 13.95, -17.2, 1.96, 0.10, 1.96, colCharcoal, { groundY: 13.8 });
    }

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Plaza_Bollards_Trees_Lamps
  //    (Security bollards, modern Zapopan lamps, benches, cafe pergola,
  //     fountain jets, sculpted palm trees & Ficus/Tabachin clusters!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolBronze = createPrimPool(grp, matBronze, "l69_bollards_lamps_pergola");
    const poolStone = createPrimPool(grp, matLimestone, "l69_planters_and_benches");
    const poolWood = createPrimPool(grp, matParota, "l69_parota_bench_pergola");
    const poolOled = createPrimPool(grp, matWarmOled, "l69_bollard_and_lamp_amber");
    const poolTrees = createPrimPool(grp, matBotanical, "l69_palms_and_trees");

    // Cylindrical bronze LED security bollards along Av. Rafael Sanzio (clear center X in [-4.5, +4.5]!)
    for (const bx of [-21.5, -18.5, -15.5, -12.5, -9.5, -6.5, -4.6, 4.6, 6.5, 9.5, 12.5, 15.5, 18.5, 21.5]) {
      poolBronze.get(128).addCylinder(bx, 0.16, 16.22, 0.12, 0.12, 0.92, 10, colCharcoal, { groundY: 0.16 });
      poolOled.get(128).addCylinder(bx, 0.94, 16.22, 0.125, 0.125, 0.08, 10, colAmber, { groundY: 0.9, aoStrength: 0.05 });
      poolBronze.get(128).addCylinder(bx, 1.02, 16.22, 0.125, 0.10, 0.05, 10, colCopper, { groundY: 0.98 });
    }

    // Modern cantilevered Zapopan boulevard lamps along sidewalk edge
    for (const lx of [-20.0, -10.5, 10.5, 20.0]) {
      addModernLamp(poolBronze, poolOled, lx, 0.16, 15.65, 0, 5.2, colCharcoal, colAmber);
    }

    // Tall banner light pylons flanking central entrance esplanade
    for (const sx of [-1, 1]) {
      poolBronze.get(64).addBox(sx * 7.8, 2.75, 12.6, 0.34, 5.18, 0.72, colCharcoal, { groundY: 0.16 });
      poolOled.get(64).addBox(sx * 7.8, 3.65, 12.98, 0.14, 2.40, 0.06, colAmber, { groundY: 2.4, aoStrength: 0.05 });
      poolWood.get(64).addBox(sx * 7.8, 4.95, 12.6, 0.42, 0.75, 0.86, colCopper, { groundY: 4.5 });
    }

    // Sculpted travertine & parota seating benches around radial court & walkways
    addModernBench(poolStone, poolWood, -8.8, 0.16, 9.2, 2.8, Math.PI * 0.25, colCream, colParota);
    addModernBench(poolStone, poolWood, 8.8, 0.16, 9.2, 2.8, -Math.PI * 0.25, colCream, colParota);
    addModernBench(poolStone, poolWood, -10.0, 0.16, 13.8, 2.4, 0, colCream, colParota);
    addModernBench(poolStone, poolWood, 10.0, 0.16, 13.8, 2.4, 0, colCream, colParota);

    // Fountain centerpiece sculpture in -X reflection pool (X=-16.0, Z=+11.2)
    poolBronze.get(512).addLathe(
      -16.0,
      0.40,
      11.2,
      [[1.15, 0.0], [0.85, 0.35], [0.35, 1.05], [0.95, 1.65], [0.42, 2.15], [0.18, 2.75]],
      16,
      colCopper,
      { groundY: 0.40 }
    );
    for (let j = 0; j < 8; j++) {
      const a = (TAU * j) / 8;
      poolOled.get(128).addTube(
        [
          [-16.0 + Math.cos(a) * 0.42, 0.48, 11.2 + Math.sin(a) * 0.42],
          [-16.0 + Math.cos(a) * 1.35, 1.85, 11.2 + Math.sin(a) * 1.35],
          [-16.0 + Math.cos(a) * 2.45, 0.48, 11.2 + Math.sin(a) * 2.45],
        ],
        0.04,
        5,
        colAmber,
        { groundY: 0.45, aoStrength: 0.05 }
      );
    }

    // Modern café pergola pavilion on +X lawn terrace (X=+16.0, Z=+11.2)
    for (const dx of [-2.4, 2.4]) {
      for (const dz of [-2.0, 2.0]) {
        poolBronze.get(64).addCylinder(16.0 + dx, 0.44, 11.2 + dz, 0.14, 0.14, 3.35, 8, colCharcoal, { groundY: 0.44 });
      }
    }
    poolBronze.get(64).addBox(16.0, 3.82, 11.2, 5.4, 0.18, 4.6, colCharcoal, { groundY: 3.7 });
    for (let sl = -2.2; sl <= 2.21; sl += 0.44) {
      poolWood.get(64).addBox(16.0 + sl, 3.88, 11.2, 0.10, 0.14, 4.3, colParota, { groundY: 3.7 });
    }
    // Café table under pergola
    poolStone.get(128).addCylinder(16.0, 0.46, 11.2, 0.55, 0.55, 0.08, 12, colCream, { groundY: 0.44 });
    poolBronze.get(64).addCylinder(16.0, 0.44, 11.2, 0.10, 0.10, 0.72, 8, colCharcoal, { groundY: 0.44 });

    // Sculpted Zapopan fan/date palms framing Plaza Sur corners & esplanade flanks
    const palms = [
      [-23.0, 14.0, 7.6, 0.4], [-21.4, 7.0, 6.8, -0.6],
      [23.0, 14.0, 7.8, 2.7], [21.4, 7.0, 6.9, 3.4],
      [-12.4, 6.0, 6.2, 0.8], [12.4, 6.0, 6.4, 2.3],
      [-18.8, 15.0, 6.5, 1.1], [18.8, 15.0, 6.6, 2.0],
    ];
    for (let i = 0; i < palms.length; i++) {
      const [px, pz, ph, lean] = palms[i];
      poolStone.get(128).addRing(px, 0.16, pz, 0.72, 0.98, 0.28, 14, colSandstone, { groundY: 0.16 });
      addPlazaPalm(poolWood, poolTrees, px, 0.16, pz, ph, lean, colParota, i % 2 === 0 ? colFoliage : colJade, i + 1);
    }

    // Sculpted Jalisco agave rosettes in +X terraced lawn & flanking planter boxes
    const agaveCoords = [
      [13.4, 0.44, 10.6, 1.15], [18.6, 0.44, 10.6, 1.10],
      [13.8, 0.44, 13.6, 0.95], [18.2, 0.44, 13.6, 1.00],
      [16.0, 0.44, 7.8, 1.05], [-9.2, 0.18, 4.6, 0.92],
      [9.2, 0.18, 4.6, 0.92], [-25.0, 0.18, -3.5, 0.88],
      [25.0, 0.18, -3.5, 0.88], [-25.0, 0.18, -14.5, 0.88],
      [25.0, 0.18, -14.5, 0.88],
    ];
    for (let i = 0; i < agaveCoords.length; i++) {
      const [ax, ay, az, sc] = agaveCoords[i];
      if (ay < 0.30) {
        poolStone.get(128).addRing(ax, 0.16, az, 0.52, 0.72, 0.22, 10, colSandstone, { groundY: 0.16 });
      }
      addAgaveRosette(poolTrees, ax, ay, az, sc, i % 2 === 0 ? colJade : colFoliage, i + 3);
    }

    // Compact manicured olive/ficus corner trees strictly inside ±27m parcel width
    const sideTrees = [
      [-23.6, 11.2, colFoliage], [23.6, 11.2, colJade],
    ];
    for (let i = 0; i < sideTrees.length; i++) {
      const [tx, tz, leafC] = sideTrees[i];
      poolStone.get(128).addRing(tx, 0.16, tz, 0.68, 0.92, 0.24, 12, colSandstone, { groundY: 0.16 });
      poolTrees.get(2500).addTreeCluster(tx, 0.16, tz, 1, 0.15, 5.2, colParota, leafC, {
        seed: 690 + i * 57,
        trunkSegs: 6,
        canopyLatSegs: 5,
        canopyLonSegs: 7,
        groundY: 0.16,
      });
    }

    // Extra curved parota bench segments bordering the +X terraced lawn & -X pool
    for (let k = 0; k < 4; k++) {
      const a = Math.PI * 0.22 + k * 0.35;
      addModernBench(poolStone, poolWood, -16.0 + Math.cos(a) * 5.65, 0.16, 11.2 + Math.sin(a) * 5.65, 1.55, -a + Math.PI * 0.5, colCream, colParota);
      addModernBench(poolStone, poolWood, 16.0 - Math.cos(a) * 5.65, 0.16, 11.2 + Math.sin(a) * 5.65, 1.55, a + Math.PI * 0.5, colCream, colParota);
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // =========================================================================
  // 8. entrance_main
  //    TRUE OPEN double-height Plaza Sur portal at (X = 0.0, Z = +7.0)
  //    Clear opening: width 4.8m (X: -2.4..+2.4), height 4.6m (Y: 0.16..4.76)
  //    Hollow walkable atrium vestibule: 6.8m deep (Z = +7.0 -> +0.2)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matLimestone, "l69_vestibule_shell_floor");
    const poolBronze = createPrimPool(grp, matBronze, "l69_portal_steel_struts");
    const poolParota = createPrimPool(grp, matParota, "l69_marquee_parota_soffit");
    const poolOled = createPrimPool(grp, matWarmOled, "l69_atrium_amber_coves");
    const poolGlass = createPrimPool(grp, matWarmGlass, "l69_interior_mezz_glass");
    const poolBot = createPrimPool(grp, matBotanical, "l69_interior_agaves");

    // Monumental portal chamfered surround jambs flanking X in [-2.4, +2.4]
    for (const sx of [-1, 1]) {
      poolBronze.get(64).addBox(sx * 2.66, 2.46, 6.95, 0.52, 4.60, 0.72, colCharcoal, { groundY: 0.16 });
      poolParota.get(64).addBox(sx * 2.38, 2.46, 7.15, 0.14, 4.56, 0.42, colCopper, { groundY: 0.16 });
    }
    // Transom beam across top (strictly >= Y=4.76!)
    poolBronze.get(64).addBox(0, 4.92, 6.95, 6.20, 0.34, 0.76, colCharcoal, { groundY: 4.76 });

    // Projecting cantilevered entrance marquee canopy (Z = +7.0 -> +11.4, Y = 5.10..5.78)
    poolBronze.get(64).addBox(0, 5.46, 9.20, 10.6, 0.38, 4.45, colCharcoal, { groundY: 5.2 });
    poolParota.get(64).addBox(0, 5.24, 9.15, 10.2, 0.12, 4.20, colParota, { groundY: 5.1 });
    // Recessed soffit warm amber downlight strip
    for (const lx of [-3.4, -1.7, 0.0, 1.7, 3.4]) {
      poolOled.get(64).addCylinder(lx, 5.16, 9.2, 0.18, 0.18, 0.05, 10, colAmber, { groundY: 5.1, aoStrength: 0.05 });
    }
    // Angled sculptural bronze V-struts supporting marquee outside portal opening (X = ±4.2)
    for (const sx of [-1, 1]) {
      poolBronze.get(128).addTube([[sx * 4.2, 0.16, 9.6], [sx * 4.2, 5.22, 10.6]], 0.16, 8, colCopper, { groundY: 0.16 });
      poolBronze.get(128).addTube([[sx * 4.2, 0.16, 9.6], [sx * 4.2, 5.22, 8.2]], 0.16, 8, colCopper, { groundY: 0.16 });
    }

    // HOLLOW WALKABLE INTERIOR ATRIUM VESTIBULE (Z = +7.0 -> +0.2, depth = 6.8m, X in [-4.3, +4.3])
    for (let ix = -3; ix <= 3; ix++) {
      for (let iz = 0; iz < 5; iz++) {
        const checker = (ix + iz) % 2 === 0;
        poolStone.get(64).addBox(
          ix * 1.24,
          0.14,
          0.88 + iz * 1.32,
          1.22,
          0.08,
          1.30,
          checker ? colLightTile : colSandstone,
          { groundY: 0.0 }
        );
      }
    }
    // Interior side walls & coffered ceiling
    for (const sx of [-1, 1]) {
      poolStone.get(64).addBox(sx * 4.45, 2.86, 3.55, 0.42, 5.40, 6.90, shadeColor(colCream, 0.94), { groundY: 0.16 });
      poolParota.get(64).addBox(sx * 4.20, 2.86, 3.55, 0.08, 4.90, 5.60, colParota, { groundY: 0.4 });
      poolOled.get(64).addBox(sx * 4.18, 5.15, 3.55, 0.08, 0.10, 6.20, colAmber, { groundY: 5.0, aoStrength: 0.04 });
    }
    // Ceiling & warm coffered ribs
    poolStone.get(64).addBox(0, 5.58, 3.55, 9.2, 0.32, 6.90, shadeColor(colCream, 0.88), { groundY: 5.4 });
    for (const rz of [1.4, 3.4, 5.4]) {
      poolParota.get(64).addBox(0, 5.34, rz, 8.6, 0.22, 0.28, colCopper, { groundY: 5.2 });
      poolOled.get(64).addBox(0, 5.21, rz, 7.6, 0.06, 0.14, colAmber, { groundY: 5.1, aoStrength: 0.04 });
    }
    // Back interior gallery arcade wall at Z = +0.2 with backlit warm storefront glass
    poolStone.get(64).addBox(0, 2.86, 0.05, 9.2, 5.40, 0.32, colCream, { groundY: 0.16 });
    poolGlass.get(64).addBox(0, 2.55, 0.26, 6.4, 4.2, 0.08, shadeColor(colAmber, 0.78), { groundY: 0.4 });
    poolBronze.get(256).addArch(0, 0.16, 0.36, 4.8, 4.5, 0.30, 0.36, 20, colCopper, { spandrel: false, groundY: 0.16 });
    // Interior travertine fluted columns flanking vestibule walls (clear of X in [-2.4, +2.4]!)
    for (const sx of [-1, 1]) {
      for (const cz of [1.6, 4.6]) {
        poolStone.get(512).addCylinder(sx * 3.82, 0.16, cz, 0.26, 0.24, 5.20, 12, shadeColor(colLightTile, 0.96), { flutes: 10, groundY: 0.16 });
        poolBronze.get(256).addRing(sx * 3.82, 0.18, cz, 0.25, 0.34, 0.16, 16, colCopper, { groundY: 0.16 });
        poolBronze.get(256).addRing(sx * 3.82, 5.18, cz, 0.24, 0.36, 0.14, 16, colCopper, { groundY: 5.0 });
      }
      // Interior planter bed with agave rosette at front vestibule corners
      poolStone.get(128).addRing(sx * 3.45, 0.16, 5.85, 0.40, 0.56, 0.42, 12, colSandstone, { groundY: 0.16 });
      addAgaveRosette(poolBot, sx * 3.45, 0.52, 5.85, 0.65, colJade, sx > 0 ? 5 : 9);
    }
    // Coffered parota wood-slat ceiling grid
    for (let cx = -3.4; cx <= 3.41; cx += 0.68) {
      poolParota.get(64).addBox(cx, 5.44, 3.55, 0.10, 0.08, 6.4, colParota, { groundY: 5.3 });
    }
    // Suspended warm-amber ring pendant chandelier in atrium center
    poolBronze.get(256).addRing(0, 4.18, 3.55, 1.05, 1.24, 0.14, 28, colCopper, { groundY: 4.1 });
    poolOled.get(256).addRing(0, 4.14, 3.55, 1.08, 1.21, 0.06, 28, colAmber, { groundY: 4.1, aoStrength: 0.04 });
    for (let c = 0; c < 4; c++) {
      const a = (TAU * c) / 4 + Math.PI * 0.25;
      poolBronze.get(64).addCylinder(Math.cos(a) * 1.14, 4.30, 3.55 + Math.sin(a) * 1.14, 0.018, 0.018, 1.22, 6, colCharcoal, { groundY: 4.3 });
    }
    // Sleek off-side concierge desk inside right side of vestibule (leaves X in [-2.4, +2.4] completely clear!)
    poolStone.get(64).addBox(3.45, 0.62, 3.40, 1.05, 0.92, 1.95, colLightTile, { groundY: 0.16 });
    poolParota.get(64).addBox(3.45, 1.12, 3.40, 1.15, 0.10, 2.08, colParota, { groundY: 1.0 });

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
        localZ: 7.0,
        widthM: 4.8,
        heightM: 4.6,
        hollowDepthM: 6.8,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL69();
