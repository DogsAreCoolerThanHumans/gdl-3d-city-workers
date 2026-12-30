#!/usr/bin/env node
/**
 * Wave-6 Landmark Shard Builder: L91
 * Plaza de la Liberacion Fuentes Gemelas (Centro Historico, Guadalajara)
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
const SHARD_ID = "L91";
const BUILDER_NAME = "build_L91.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Hidalgo";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : raw.shards ?? [];
  const entry = list.find((s) => s.id === id);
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

/**
 * Adds a sculpted scalloped/lobed fountain basin ring around (cx, y0, cz).
 */
function addScallopedWall(pool, cx, y0, cz, rIn, rOut, height, lobes, segs, lobeAmp, rgba, opts = {}) {
  const groundY = opts.groundY ?? y0;
  const aoStr = opts.aoStrength ?? 0.36;
  const mb = pool.get(segs * 16 + 64);

  const ringPt = (rad, amp, ang, y) => {
    const r = rad + amp * Math.cos(lobes * ang);
    return [cx + r * Math.cos(ang), y, cz + r * Math.sin(ang)];
  };

  for (let i = 0; i < segs; i++) {
    const a0 = (TAU * i) / segs;
    const a1 = (TAU * (i + 1)) / segs;

    const ob0 = ringPt(rOut, lobeAmp, a0, y0);
    const ob1 = ringPt(rOut, lobeAmp, a1, y0);
    const ot0 = ringPt(rOut, lobeAmp, a0, y0 + height);
    const ot1 = ringPt(rOut, lobeAmp, a1, y0 + height);

    const ib0 = ringPt(rIn, lobeAmp * 0.65, a0, y0);
    const ib1 = ringPt(rIn, lobeAmp * 0.65, a1, y0);
    const it0 = ringPt(rIn, lobeAmp * 0.65, a0, y0 + height);
    const it1 = ringPt(rIn, lobeAmp * 0.65, a1, y0 + height);

    // Outer face
    mb.addFlatQuad(ob0, ob1, ot1, ot0, rgba, { groundY, aoStrength: aoStr });
    // Inner face
    mb.addFlatQuad(ib1, ib0, it0, it1, shadeColor(rgba, 0.80), { groundY, aoStrength: aoStr });
    // Top ledge
    mb.addFlatQuad(ot0, ot1, it1, it0, shadeColor(rgba, 1.05), { groundY, aoStrength: aoStr });
  }
}

/**
 * Adds a sculpted recessed arched window with bronze frame and stone sill.
 */
function addArchedWindow(poolStone, poolGlass, poolBronze, cx, y0, cz, width, height, depth, yaw, colStone, colFrame, colGlass) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];

  const hw = width * 0.5;
  const springY = Math.max(0.4, height - hw);
  const glassMb = poolGlass.get(160);
  const bronzeMb = poolBronze.get(400);
  const stoneMb = poolStone.get(240);

  // Stone sill & projecting brackets
  const sillPos = xf(0, -0.06, depth * 0.25);
  stoneMb.addBox(sillPos[0], sillPos[1], sillPos[2], width + 0.34, 0.14, depth + 0.22, shadeColor(colStone, 1.06), { yaw, groundY: 0.16 });
  for (const sx of [-hw * 0.72, hw * 0.72]) {
    const brPos = xf(sx, -0.22, depth * 0.38);
    stoneMb.addBox(brPos[0], brPos[1], brPos[2], 0.16, 0.22, 0.20, shadeColor(colStone, 0.92), { yaw, groundY: 0.16 });
  }

  // Jamb surround & arch surround
  const jambH = springY;
  for (const sx of [-hw - 0.08, hw + 0.08]) {
    const jp = xf(sx, jambH * 0.5, 0.06);
    stoneMb.addBox(jp[0], jp[1], jp[2], 0.16, jambH, depth + 0.10, shadeColor(colStone, 1.03), { yaw, groundY: 0.16 });
  }
  const archPos = xf(0, springY, 0.06);
  stoneMb.addArch(archPos[0], archPos[1], archPos[2], width + 0.32, hw + 0.16, depth + 0.10, 0.16, 12, shadeColor(colStone, 1.04), {
    yaw,
    spandrel: false,
    keystone: true,
    groundY: 0.16,
  });

  // Recessed tinted glass pane (rectangular lower + arched upper fan)
  const zG = -depth * 0.16;
  glassMb.addFlatQuad(
    xf(-hw, 0.0, zG),
    xf(hw, 0.0, zG),
    xf(hw, springY, zG),
    xf(-hw, springY, zG),
    colGlass,
    { groundY: 0.16, aoStrength: 0.20 }
  );
  const segs = 10;
  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const pC = xf(0, springY, zG);
    const p0 = xf(hw * Math.cos(a0), springY + hw * Math.sin(a0), zG);
    const p1 = xf(hw * Math.cos(a1), springY + hw * Math.sin(a1), zG);
    glassMb.addFlatQuad(pC, p0, p1, p1, colGlass, { groundY: 0.16, aoStrength: 0.20 });
  }

  // Bronze mullions & transom bar
  const transomP = xf(0, springY, zG + 0.03);
  bronzeMb.addBox(transomP[0], transomP[1], transomP[2], width, 0.06, 0.06, colFrame, { yaw, groundY: 0.16 });
  for (const mx of [-hw * 0.34, hw * 0.34]) {
    const mp = xf(mx, springY * 0.5, zG + 0.03);
    bronzeMb.addBox(mp[0], mp[1], mp[2], 0.045, springY, 0.055, colFrame, { yaw, groundY: 0.16 });
  }
  const midBar = xf(0, springY * 0.5, zG + 0.03);
  bronzeMb.addBox(midBar[0], midBar[1], midBar[2], width, 0.045, 0.055, colFrame, { yaw, groundY: 0.16 });
  // Radial fanlight spokes
  for (let k = 1; k <= 3; k++) {
    const ang = (Math.PI * k) / 4;
    bronzeMb.addTube(
      [xf(0, springY, zG + 0.03), xf(hw * Math.cos(ang), springY + hw * Math.sin(ang), zG + 0.03)],
      0.022,
      6,
      colFrame,
      { groundY: 0.16 }
    );
  }
}

/**
 * Adds a classical stone balustrade section along local X centered at (cx, y0, cz).
 */
function addBalustradeRun(poolStone, cx, y0, cz, length, height, yaw, colStone) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];

  const mb = poolStone.get(2400);
  // Bottom rail & top coping rail
  const botP = xf(0, 0.08, 0);
  const topP = xf(0, height - 0.07, 0);
  mb.addBox(botP[0], botP[1], botP[2], length, 0.16, 0.32, shadeColor(colStone, 0.94), { yaw, groundY: y0 });
  mb.addBox(topP[0], topP[1], topP[2], length + 0.08, 0.14, 0.38, shadeColor(colStone, 1.06), { yaw, groundY: y0 });

  const innerH = Math.max(0.28, height - 0.30);
  const count = Math.max(2, Math.floor((length - 0.4) / 0.42));
  const step = count > 1 ? (length - 0.52) / (count - 1) : 0;
  const startX = -0.5 * (length - 0.52);

  const prof = [
    [0.095, 0.0],
    [0.095, innerH * 0.12],
    [0.062, innerH * 0.24],
    [0.105, innerH * 0.46],
    [0.088, innerH * 0.64],
    [0.052, innerH * 0.80],
    [0.086, innerH * 0.92],
    [0.092, innerH],
  ];

  for (let i = 0; i < count; i++) {
    const bp = xf(startX + i * step, 0.16, 0);
    mb.addLathe(bp[0], bp[1], bp[2], prof, 8, shadeColor(colStone, 0.98 + (i % 2) * 0.03), { groundY: y0 });
  }
}

/**
 * Adds a sculpted neoclassical urn finial resting at (cx, y0, cz).
 */
function addUrnFinial(poolStone, cx, y0, cz, scale, colStone) {
  const mb = poolStone.get(600);
  const s = scale;
  const prof = [
    [0.24 * s, 0.0],
    [0.24 * s, 0.10 * s],
    [0.12 * s, 0.22 * s],
    [0.16 * s, 0.34 * s],
    [0.28 * s, 0.58 * s],
    [0.24 * s, 0.80 * s],
    [0.15 * s, 0.92 * s],
    [0.22 * s, 1.04 * s],
    [0.14 * s, 1.12 * s],
    [0.06 * s, 1.24 * s],
    [0.0, 1.32 * s],
  ];
  mb.addLathe(cx, y0, cz, prof, 12, colStone, { groundY: y0 });
}

function buildL91() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L91_Plaza_De_La_Liberacion_Fuentes_Gemelas");

  // Strictly Warm Zero-Blue OLED Guadalajara PBR Materials
  const matCantera = scene.addMaterial("Cantera_Dorada_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matRecinto = scene.addMaterial("Recinto_Basalto_Plaza", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.86,
  });
  const matTerracotta = scene.addMaterial("Teja_Y_Terracota_Centro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matBronzeIron = scene.addMaterial("Bronce_Y_Herreria_Centro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmWater = scene.addMaterial("Agua_Ambar_Fuentes_Gemelas", {
    baseColorFactor: [0.85, 0.70, 0.48, 0.92],
    metallicFactor: 0.38,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Bronce_Galeria", {
    baseColorFactor: [0.42, 0.32, 0.22, 1.0],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Plaza_Liberacion", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar_L91", {
    baseColorFactor: [1.0, 0.86, 0.52, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.62, 0.18],
    doubleSided: true,
  });

  // Palette anchored directly to entry.paletteHexes (#DFC5A2, #C9A173, #8E4B32, #3A3632, #2D6A4F, #FFB74D)
  const colCanteraPale = hexToLinear("#DFC5A2");
  const colCanteraMid = hexToLinear("#C9A173");
  const colCanteraIvory = hexToLinear("#ECE0CC");
  const colTerracotta = hexToLinear("#8E4B32");
  const colBrickWarm = hexToLinear("#A85B3C");
  const colRecinto = hexToLinear("#3A3632");
  const colAsphalt = hexToLinear("#322E2A");
  const colParota = hexToLinear("#6D452B");
  const colBronze = hexToLinear("#9E7142");
  const colWaterBase = hexToLinear("#C9A173");
  const colFoamWarm = hexToLinear("#F2DEC0");
  const colJade = hexToLinear("#2D6A4F");
  const colOlive = hexToLinear("#45744F");
  const colAmber = hexToLinear("#FFB74D");
  const colAmberDeep = hexToLinear("#D8914E");
  const colTactile = hexToLinear("#D49B38");
  const colOrange = hexToLinear("#FF6B00");

  // Layout (exact 68m x 10m x 44m envelope centered at XZ 0,0, grounded at Y = 0.0000):
  //   Full base footprint: X in [-34.0, +34.0], Z in [-22.0, +22.0]
  //   Av. Hidalgo street edge (+Z): Z in [+17.0, +22.0]
  //   Raised 0.16m cantera banqueta / plaza terrace: X in [-33.6, +33.6], Z in [-21.6, +17.0]
  //   Elevated central fountain esplanade (Y = 0.32m): X in [-27.5, +27.5], Z in [-11.0, +7.2]
  //   Twin Fuentes Gemelas centers: (-14.5, -1.8) and (+14.5, -1.8)
  //   Front Neoclassical Portal Pavilion (+Z): X in [-10.0, +10.0], Z in [+6.0, +11.6]
  //     -> entrance_main strictly at (localX: 0, localZ: +11.6), side "+Z":
  //        Hollow open archway: X in [-2.2, +2.2] (4.4m wide), Y in [0.16, 4.46] (4.3m tall),
  //        Walkable hollow vestibule depth: Z = +11.6 -> +6.0 (5.6m deep!)
  //   North Colonial Colonnade / Gallery Pavilion (-Z): X in [-28.0, +28.0], Z in [-18.8, -12.8]
  //     -> Central Cupola Lantern rising cleanly to Y = 9.94m (<= 10.0m)

  const facadeZ = 11.6;
  const openW = 4.4;
  const openH = 4.3;
  const openHalfW = openW * 0.5;
  const vestibuleBackZ = 6.0;
  const hollowDepth = facadeZ - vestibuleBackZ; // 5.6m >= 4.8m
  const pavDepth = hollowDepth;
  const pavCenterZ = (facadeZ + vestibuleBackZ) * 0.5; // 8.8m

  const fountainCenters = [
    [-14.5, -1.8],
    [14.5, -1.8],
  ];

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (68x44m, minY = 0.0000, 0.16m banqueta, tactile ramps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolRoad = createPrimPool(grp, matRecinto, "l91_av_hidalgo_road");
    const poolStone = createPrimPool(grp, matCantera, "l91_plaza_cantera_paving");
    const poolTactile = createPrimPool(grp, matTerracotta, "l91_tactile_and_inlays");

    // Base road plate along full 68x44m footprint resting strictly at Y = 0.0000
    poolRoad.get(64).addBox(0, 0.008, 0, 68.0, 0.016, 44.0, colAsphalt, { groundY: 0.0 });

    // Av. Hidalgo crowned asphalt lane markings & crosswalk along +Z (Z: +17.0..+22.0)
    const mbRd = poolRoad.get(1600);
    addParametricPatch(
      poolRoad,
      68,
      8,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 17.0 + v * 5.0;
        const crown = 0.022 * Math.sin(v * Math.PI);
        return [x, 0.016 + crown, z];
      },
      (u, v) => ((Math.floor(u * 34) + Math.floor(v * 4)) % 2 === 0 ? colAsphalt : shadeColor(colRecinto, 0.94)),
      { groundY: 0.0, uvScaleU: 17, uvScaleV: 2 }
    );

    // Crosswalk zebra stripes in warm pale cantera across Av. Hidalgo aligned to entrance_main
    const mbSt = poolStone.get(2400);
    for (let i = -3; i <= 3; i++) {
      mbSt.addBox(i * 1.15, 0.028, 19.6, 0.56, 0.020, 3.6, colCanteraIvory, { groundY: 0.0 });
    }
    // Road curb drainage stone gutter strip
    mbRd.addBox(0, 0.024, 17.22, 68.0, 0.032, 0.44, shadeColor(colRecinto, 0.85), { groundY: 0.0 });

    // Main raised 0.16m cantera banqueta / plaza deck (X: -33.6..+33.6, Z: -21.6..+17.0)
    mbSt.addBox(0, 0.08, -2.3, 67.2, 0.16, 38.6, colCanteraPale, { groundY: 0.0 });

    // Beveled stone curb border around perimeter
    mbSt.addBox(0, 0.10, 16.92, 67.4, 0.16, 0.36, colCanteraMid, { groundY: 0.0 });
    mbSt.addBox(0, 0.10, -21.52, 67.4, 0.16, 0.36, colCanteraMid, { groundY: 0.0 });
    mbSt.addBox(-33.52, 0.10, -2.3, 0.36, 0.16, 38.8, colCanteraMid, { groundY: 0.0 });
    mbSt.addBox(33.52, 0.10, -2.3, 0.36, 0.16, 38.8, colCanteraMid, { groundY: 0.0 });

    // Yellow tactile wheelchair ramps along Av. Hidalgo curb (corners + central entry apron)
    const mbTc = poolTactile.get(800);
    for (const rx of [-28.5, 0.0, 28.5]) {
      const rw = rx === 0 ? 4.4 : 2.8;
      // Sloped concrete ramp apron from road Y=0.016 to banqueta Y=0.16
      mbSt.addFlatQuad(
        [rx - rw * 0.5, 0.02, 17.18],
        [rx + rw * 0.5, 0.02, 17.18],
        [rx + rw * 0.5, 0.162, 16.22],
        [rx - rw * 0.5, 0.162, 16.22],
        colCanteraIvory,
        { groundY: 0.0 }
      );
      // Tactile warning mat strip
      mbTc.addBox(rx, 0.168, 16.05, rw, 0.016, 0.52, colTactile, { groundY: 0.16 });
      const studs = Math.floor(rw / 0.34);
      for (let s = 0; s < studs; s++) {
        const sx = rx - rw * 0.5 + 0.18 + s * 0.34;
        mbTc.addCylinder(sx, 0.176, 16.05, 0.032, 0.024, 0.014, 6, shadeColor(colTactile, 1.08), { groundY: 0.16 });
      }
    }

    // Subtle geometric plaza stone paving inlay grid (terracotta & basalt bands on banqueta)
    for (let x = -30; x <= 30; x += 6) {
      mbRd.addBox(x, 0.164, -2.3, 0.24, 0.012, 37.8, shadeColor(colRecinto, 1.15), { groundY: 0.16 });
    }
    for (let z = -19; z <= 15; z += 5.5) {
      mbRd.addBox(0, 0.164, z, 66.4, 0.012, 0.24, shadeColor(colRecinto, 1.15), { groundY: 0.16 });
    }

    // Elevated central Fountain Esplanade (Y = 0.16 -> 0.32m), X: -26.5..+26.5, Z: -10.8..+5.8
    mbSt.addBox(0, 0.24, -2.5, 53.0, 0.16, 16.6, colCanteraIvory, { groundY: 0.16 });
    // Full perimeter stepped riser at Y=0.16->0.24
    mbSt.addBox(0, 0.20, 5.95, 53.6, 0.08, 0.42, colCanteraMid, { groundY: 0.16 });
    mbSt.addBox(0, 0.20, -10.95, 53.6, 0.08, 0.42, colCanteraMid, { groundY: 0.16 });
    mbSt.addBox(-26.65, 0.20, -2.5, 0.42, 0.08, 16.9, colCanteraMid, { groundY: 0.16 });
    mbSt.addBox(26.65, 0.20, -2.5, 0.42, 0.08, 16.9, colCanteraMid, { groundY: 0.16 });

    // Central ceremonial compass rose medallion between the twin fountains at (0, 0.32, -1.8)
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const rIn = 0.9 + rIdx * 1.15;
      const rOut = rIn + 0.36;
      const colR = rIdx % 2 === 0 ? colTerracotta : colRecinto;
      mbTc.addRing(0, 0.322, -1.8, rIn, rOut, 0.018, 24, colR, { groundY: 0.32 });
    }
    mbTc.addCylinder(0, 0.322, -1.8, 0.72, 0.68, 0.022, 16, colCanteraMid, { groundY: 0.32 });
    // 8 radiating stone compass rays
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mbTc.addBox(
        Math.cos(a) * 2.55,
        0.326,
        -1.8 + Math.sin(a) * 2.55,
        2.2,
        0.016,
        0.22,
        k % 2 === 0 ? colTerracotta : colCanteraMid,
        { yaw: -a, groundY: 0.32 }
      );
    }

    // Concentric radial basalt/terracotta rings encircling both Fuentes Gemelas
    for (const [fx, fz] of fountainCenters) {
      mbRd.addRing(fx, 0.322, fz, 7.65, 8.20, 0.018, 36, shadeColor(colRecinto, 1.05), { groundY: 0.32 });
      mbTc.addRing(fx, 0.322, fz, 8.22, 8.58, 0.016, 36, colBrickWarm, { groundY: 0.32 });
    }

    // Entry axial walkway runner from Av. Hidalgo crosswalk through entrance_main into esplanade
    mbTc.addBox(0, 0.165, 11.4, 4.0, 0.014, 9.6, shadeColor(colCanteraMid, 1.04), { groundY: 0.16 });
    mbRd.addBox(-2.05, 0.165, 11.4, 0.22, 0.014, 9.6, colRecinto, { groundY: 0.16 });
    mbRd.addBox(2.05, 0.165, 11.4, 0.22, 0.014, 9.6, colRecinto, { groundY: 0.16 });

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (Twin Fuentes Gemelas + Flanking Portal Wings + North Gallery Mass)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolStone = createPrimPool(grp, matCantera, "l91_fountains_and_masses_stone");
    const poolBasalt = createPrimPool(grp, matRecinto, "l91_fountain_basins_basalt");
    const poolWater = createPrimPool(grp, matWarmWater, "l91_fountain_warm_water");
    const poolBronze = createPrimPool(grp, matBronzeIron, "l91_fountain_finials_bronze");
    const poolTerra = createPrimPool(grp, matTerracotta, "l91_masonry_accents");

    // --- A. Twin Monumental Fuentes Gemelas ---
    for (const [fx, fz] of fountainCenters) {
      // Two stepped octagonal/circular plinth steps around each fountain
      poolStone.get(600).addCylinder(fx, 0.32, fz, 7.55, 7.55, 0.20, 32, colCanteraMid, { groundY: 0.32 });
      poolStone.get(600).addCylinder(fx, 0.52, fz, 7.05, 7.05, 0.18, 32, colCanteraPale, { groundY: 0.32 });

      // Dark basalt submerged basin floor
      poolBasalt.get(400).addCylinder(fx, 0.70, fz, 6.25, 6.25, 0.08, 32, shadeColor(colRecinto, 0.85), { groundY: 0.70 });

      // Scalloped 12-lobed outer carved cantera basin wall with sitting rim
      addScallopedWall(poolStone, fx, 0.70, fz, 5.75, 6.42, 0.88, 12, 72, 0.34, colCanteraIvory, { groundY: 0.70 });
      // Outer molded coping cap
      poolStone.get(1800).addRing(fx, 1.54, fz, 5.70, 6.72, 0.20, 48, colCanteraPale, { groundY: 0.70 });

      // Warm-amber reflective water surface with delicate concentric wave ripples
      addParametricPatch(
        poolWater,
        44,
        14,
        (u, v) => {
          const ang = u * TAU;
          const r = 0.75 + v * 4.95;
          const ripple = 0.032 * Math.sin(v * Math.PI * 10) * Math.cos(ang * 3) + 0.018 * Math.sin(v * Math.PI * 18);
          return [fx + r * Math.cos(ang), 1.38 + ripple, fz + r * Math.sin(ang)];
        },
        (u, v) => {
          const crest = 0.5 + 0.5 * Math.sin(v * Math.PI * 10);
          return [
            colWaterBase[0] * (0.86 + 0.14 * crest) + colFoamWarm[0] * 0.12 * crest,
            colWaterBase[1] * (0.86 + 0.14 * crest) + colFoamWarm[1] * 0.12 * crest,
            colWaterBase[2] * (0.86 + 0.14 * crest) + colFoamWarm[2] * 0.12 * crest,
            0.92,
          ];
        },
        { groundY: 1.2, uvScaleU: 8, uvScaleV: 4 }
      );

      // Multi-tiered carved neoclassical central fountain column & stacked bowls
      const centralProfile = [
        [0.0, 0.0],
        [1.85, 0.0],
        [1.85, 0.36],
        [1.45, 0.52],
        [1.32, 0.92],
        [0.95, 1.25],
        [0.86, 1.68],
        [1.18, 1.84],
        [2.72, 2.28],
        [2.88, 2.48],
        [2.64, 2.58],
        [1.12, 2.28],
        [0.72, 2.42],
        [0.58, 3.05],
        [0.78, 3.22],
        [1.76, 3.55],
        [1.88, 3.74],
        [1.68, 3.82],
        [0.64, 3.58],
        [0.44, 3.76],
        [0.34, 4.35],
        [0.52, 4.54],
        [0.30, 4.86],
        [0.14, 5.10],
        [0.0, 5.26],
      ];
      poolStone.get(2800).addLathe(fx, 0.78, fz, centralProfile, 32, colCanteraPale, { groundY: 0.78 });

      // Upper bowl warm water disks
      poolWater.get(256).addCylinder(fx, 3.24, fz, 2.55, 2.60, 0.05, 28, colFoamWarm, { groundY: 3.1 });
      poolWater.get(256).addCylinder(fx, 4.50, fz, 1.56, 1.60, 0.04, 24, colFoamWarm, { groundY: 4.3 });

      // Bronze crowning pineapple/acorn finial
      poolBronze.get(500).addLathe(
        fx,
        5.96,
        fz,
        [[0.18, 0.0], [0.24, 0.16], [0.20, 0.34], [0.10, 0.50], [0.0, 0.64]],
        16,
        colBronze,
        { groundY: 5.9 }
      );

      // 8 radial parabolic water jets arching from lower rim to basin + 4 upper tier jets
      const mbJet = poolWater.get(2000);
      for (let j = 0; j < 8; j++) {
        const a = (TAU * j) / 8;
        const pts = [];
        for (let s = 0; s <= 10; s++) {
          const t = s / 10;
          const rad = 1.6 + t * 3.1;
          const y = 1.85 + Math.sin(t * Math.PI) * 1.45 - t * 0.45;
          pts.push([fx + Math.cos(a) * rad, y, fz + Math.sin(a) * rad]);
        }
        mbJet.addTube(pts, 0.042, 6, colFoamWarm, { groundY: 1.2, aoStrength: 0.15 });
      }
      for (let j = 0; j < 6; j++) {
        const a = (TAU * j) / 6 + Math.PI / 6;
        const pts = [];
        for (let s = 0; s <= 8; s++) {
          const t = s / 8;
          const rad = 0.55 + t * 1.85;
          const y = 4.65 + Math.sin(t * Math.PI) * 0.85 - t * 1.28;
          pts.push([fx + Math.cos(a) * rad, y, fz + Math.sin(a) * rad]);
        }
        mbJet.addTube(pts, 0.032, 6, colFoamWarm, { groundY: 3.1, aoStrength: 0.15 });
      }

      // 4 sculpted perimeter bronze water spouts on pedestal base
      for (let s = 0; s < 4; s++) {
        const a = (TAU * s) / 4 + Math.PI * 0.25;
        poolBronze.get(200).addCylinder(
          fx + Math.cos(a) * 1.45,
          1.35,
          fz + Math.sin(a) * 1.45,
          0.18,
          0.12,
          0.42,
          10,
          colBronze,
          { groundY: 1.2 }
        );
      }
    }

    // --- B. Front Neoclassical Portal Pavilion (+Z along Av. Hidalgo, SPLIT around open entrance_main!) ---
    // Left bay: X in [-10.0, -2.2], Z in [+6.0, +11.6], Y in [0.16, 6.2]
    // Right bay: X in [+2.2, +10.0], Z in [+6.0, +11.6], Y in [0.16, 6.2]
    // Upper transom/attic above doorway: X in [-10.0, +10.0], Z in [+6.0, +11.6], Y in [4.46, 6.2]
    const mbWall = poolStone.get(2400);
    const mbTerra = poolTerra.get(1200);
    const wingW = 10.0 - openHalfW; // 7.8m each side
    const wingH = 6.04; // top at Y = 6.20m

    for (const side of [-1, 1]) {
      const wcx = side * (openHalfW + wingW * 0.5);
      // Main sandstone masonry bay
      mbWall.addBox(wcx, 0.16 + wingH * 0.5, pavCenterZ, wingW, wingH, pavDepth, colCanteraPale, { groundY: 0.16 });
      // Dark basalt base plinth socle (strictly clear of X in [-2.2, +2.2])
      poolBasalt.get(200).addBox(wcx, 0.46, pavCenterZ, wingW + 0.16, 0.60, pavDepth + 0.16, colRecinto, { groundY: 0.16 });
      // Subtle terracotta recessed dado panels on front & back
      mbTerra.addBox(wcx, 1.35, facadeZ + 0.04, wingW - 1.6, 1.0, 0.10, colTerracotta, { groundY: 0.16 });
      mbTerra.addBox(wcx, 1.35, vestibuleBackZ - 0.04, wingW - 1.6, 1.0, 0.10, colTerracotta, { groundY: 0.16 });
    }
    // Upper lintel / transom mass spanning cleanly ABOVE the open doorway (Y >= 4.46m!)
    const lintelBottom = 0.16 + openH; // 4.46m
    const lintelH = 6.20 - lintelBottom; // 1.74m
    mbWall.addBox(0, lintelBottom + lintelH * 0.5, pavCenterZ, openW + 0.02, lintelH, pavDepth, colCanteraPale, { groundY: 0.16 });
    // Central raised pediment attic block above doorway
    mbWall.addBox(0, 6.95, pavCenterZ, 6.6, 1.50, pavDepth - 0.3, colCanteraIvory, { groundY: 0.16 });

    // --- C. North Colonial Colonnade / Gallery Backdrop (-Z: X in [-28, +28], Z in [-18.8, -12.8]) ---
    // Split symmetrically behind an open central axial vista bay
    for (const side of [-1, 1]) {
      const gx = side * 16.0;
      mbWall.addBox(gx, 0.16 + 3.42, -16.4, 24.0, 6.84, 4.8, colCanteraPale, { groundY: 0.16 });
      poolBasalt.get(160).addBox(gx, 0.46, -16.4, 24.2, 0.60, 4.96, colRecinto, { groundY: 0.16 });
      // Corner terracotta quoin bands
      for (const qx of [gx - 11.75, gx + 11.75]) {
        for (let qy = 1.0; qy <= 6.2; qy += 0.68) {
          mbTerra.addBox(qx, qy, -13.94, 0.62, 0.34, 0.14, colTerracotta, { groundY: 0.16 });
        }
      }
    }
    // Central North gallery tower bay (supporting the cupola up to 9.94m)
    mbWall.addBox(0, 0.16 + 3.70, -16.2, 8.2, 7.40, 5.4, colCanteraIvory, { groundY: 0.16 });
    poolBasalt.get(120).addBox(0, 0.46, -16.2, 8.4, 0.60, 5.56, colRecinto, { groundY: 0.16 });

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (TRUE OPEN walkable portal on +Z Av. Hidalgo facade!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "l91_entrance_stone");
    const poolBronze = createPrimPool(grp, matBronzeIron, "l91_entrance_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "l91_entrance_marquee_glass");
    const poolOled = createPrimPool(grp, matWarmOled, "l91_entrance_amber_coves");

    const mbS = poolStone.get(2800);
    const mbB = poolBronze.get(1600);
    const mbG = poolGlass.get(400);
    const mbO = poolOled.get(400);

    // Sculpted flanking jamb pilasters (strictly OUTSIDE X in [-2.2, +2.2])
    for (const side of [-1, 1]) {
      const px = side * (openHalfW + 0.48);
      // Plinth base
      mbS.addBox(px, 0.56, facadeZ + 0.34, 0.92, 0.80, 0.92, colCanteraMid, { groundY: 0.16 });
      // Fluted neoclassical engaged column
      mbS.addCylinder(px, 0.96, facadeZ + 0.34, 0.36, 0.31, 3.30, 12, colCanteraIvory, {
        flutes: 14,
        entasis: 0.025,
        groundY: 0.16,
      });
      // Tuscan capital
      mbS.addBox(px, 4.36, facadeZ + 0.34, 0.94, 0.24, 0.94, colCanteraIvory, { groundY: 0.16 });

      // Interior hollow vestibule side wall trim & dado panels along Z: +6.0 -> +11.6
      mbS.addBox(side * (openHalfW + 0.04), 0.72, 8.8, 0.08, 1.12, hollowDepth, colCanteraMid, { groundY: 0.16 });
      mbB.addBox(side * (openHalfW + 0.06), 1.32, 8.8, 0.06, 0.08, hollowDepth, colBronze, { groundY: 0.16 });

      // Warm-amber wall sconce lanterns inside vestibule
      for (const sz of [7.2, 10.2]) {
        mbB.addBox(side * (openHalfW + 0.02), 2.75, sz, 0.12, 0.32, 0.18, colBronze, { groundY: 0.16 });
        mbO.addSphere(side * (openHalfW - 0.06), 2.86, sz, 0.09, 0.12, 0.09, 6, 8, colAmber, { groundY: 0.16 });
      }
    }

    // Semicircular ornamental arch molding framing the top of the hollow opening (NO solid infill!)
    mbS.addArch(0, 2.34, facadeZ + 0.28, openW + 0.88, 2.52, 0.56, 0.42, 18, colCanteraIvory, {
      spandrel: false,
      keystone: true,
      groundY: 0.16,
    });
    // Rear (+esplanade) matching arch trim
    mbS.addArch(0, 2.34, vestibuleBackZ - 0.22, openW + 0.88, 2.52, 0.48, 0.40, 18, colCanteraIvory, {
      spandrel: false,
      keystone: true,
      groundY: 0.16,
    });

    // Coffered vestibule ceiling ribs strictly at Y = 4.42m (clear above walking height!)
    for (let z = 6.6; z <= 11.2; z += 1.15) {
      mbS.addBox(0, 4.42, z, openW + 0.02, 0.14, 0.22, colCanteraMid, { groundY: 4.0 });
    }
    mbO.addBox(0, 4.45, 8.8, 0.16, 0.04, hollowDepth - 0.8, colAmber, { groundY: 4.0 });

    // Sculpted bronze & warm-tinted glass street marquee canopy projecting over +Z sidewalk (Y >= 4.48m!)
    mbB.addBox(0, 4.54, facadeZ + 1.05, openW + 1.5, 0.14, 2.05, colBronze, { groundY: 4.0 });
    mbG.addBox(0, 4.62, facadeZ + 1.02, openW + 1.1, 0.05, 1.75, colAmberDeep, { groundY: 4.0 });
    // Diagonal bronze tension tie rods supporting marquee from upper facade
    for (const sx of [-2.4, 2.4]) {
      mbB.addTube([[sx, 5.72, facadeZ + 0.04], [sx, 4.58, facadeZ + 1.85]], 0.032, 8, colBronze, { groundY: 4.0 });
      mbB.addSphere(sx, 5.72, facadeZ + 0.06, 0.075, 0.075, 0.075, 6, 8, colAmber, { groundY: 4.0 });
    }
    // Warm OLED soffit edge strip on marquee
    mbO.addBox(0, 4.48, facadeZ + 2.04, openW + 1.2, 0.05, 0.05, colAmber, { groundY: 4.0 });

    // Recessed stone threshold runner flush with banqueta (Y = 0.160m)
    mbS.addBox(0, 0.165, 8.8, openW - 0.04, 0.012, hollowDepth, colCanteraIvory, { groundY: 0.16 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade (Neoclassical portales arcades, fluted columns, wrought iron)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matCantera, "l91_colonnade_stone");
    const poolBronze = createPrimPool(grp, matBronzeIron, "l91_colonnade_iron");

    const mbS = poolStone.get(6000);
    const mbB = poolBronze.get(2000);

    // Grand colonial Guadalajara portales arcade row on East and West North-Gallery wings (Z = -13.1m)
    mbS.addArcadeRow(-16.0, 0.16, -13.1, 6, 3.8, 5.6, 1.35, 0.62, colCanteraIvory, {
      segs: 14,
      keystone: true,
      groundY: 0.16,
    });
    mbS.addArcadeRow(16.0, 0.16, -13.1, 6, 3.8, 5.6, 1.35, 0.62, colCanteraIvory, {
      segs: 14,
      keystone: true,
      groundY: 0.16,
    });

    // Central North gallery triumphal portico with paired fluted Corinthian-inspired columns
    for (const cx of [-3.4, -1.8, 1.8, 3.4]) {
      mbS.addBox(cx, 0.56, -13.0, 0.86, 0.80, 0.86, colCanteraMid, { groundY: 0.16 });
      mbS.addCylinder(cx, 0.96, -13.0, 0.34, 0.29, 5.0, 12, colCanteraIvory, {
        flutes: 16,
        entasis: 0.03,
        groundY: 0.16,
      });
      mbS.addBox(cx, 6.08, -13.0, 0.90, 0.24, 0.90, colCanteraIvory, { groundY: 0.16 });
    }
    mbS.addArch(0, 2.2, -13.0, 3.5, 4.1, 1.1, 0.42, 16, colCanteraIvory, {
      spandrel: true,
      keystone: true,
      groundY: 0.16,
    });

    // Fluted pilasters articulating the front Portal Pavilion left/right bays (clear of X in [-2.2, +2.2])
    for (const sx of [-9.4, -6.1, -3.2, 3.2, 6.1, 9.4]) {
      mbS.addBox(sx, 3.25, facadeZ + 0.14, 0.52, 5.4, 0.28, colCanteraIvory, { groundY: 0.16 });
      mbS.addBox(sx, 3.25, vestibuleBackZ - 0.14, 0.52, 5.4, 0.28, colCanteraIvory, { groundY: 0.16 });
      // Small classical base & capital cap
      mbS.addBox(sx, 0.65, facadeZ + 0.18, 0.68, 0.34, 0.36, colCanteraMid, { groundY: 0.16 });
      mbS.addBox(sx, 5.88, facadeZ + 0.18, 0.68, 0.26, 0.36, colCanteraIvory, { groundY: 0.16 });
    }

    // Ornate wrought-iron civic balustrade/railings flanking the stepped esplanade edge (leaving center open)
    for (const side of [-1, 1]) {
      const startX = side * 10.6;
      const endX = side * 26.2;
      const minX = Math.min(startX, endX);
      const maxX = Math.max(startX, endX);
      // Horizontal rails
      mbB.addTube([[minX, 1.04, 5.75], [maxX, 1.04, 5.75]], 0.032, 6, colRecinto, { groundY: 0.32 });
      mbB.addTube([[minX, 0.48, 5.75], [maxX, 0.48, 5.75]], 0.025, 6, colRecinto, { groundY: 0.32 });
      // Corner stone newel piers with bronze finial balls
      for (const px of [minX, maxX]) {
        mbS.addBox(px, 0.72, 5.75, 0.52, 0.80, 0.52, colCanteraMid, { groundY: 0.32 });
        mbB.addSphere(px, 1.24, 5.75, 0.12, 0.14, 0.12, 6, 8, colBronze, { groundY: 0.32 });
      }
      // Vertical wrought-iron pickets
      const count = 24;
      for (let i = 1; i < count; i++) {
        const x = minX + ((maxX - minX) * i) / count;
        mbB.addCylinder(x, 0.32, 5.75, 0.018, 0.018, 0.72, 6, colRecinto, { groundY: 0.32 });
      }
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames (Arched mullioned windows + warm-amber OLED accents)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolStone = createPrimPool(grp, matCantera, "l91_window_surrounds");
    const poolGlass = createPrimPool(grp, matWarmGlass, "l91_window_glazing");
    const poolBronze = createPrimPool(grp, matBronzeIron, "l91_window_mullions");
    const poolOled = createPrimPool(grp, matWarmOled, "l91_warm_amber_coves");

    // Portal Pavilion front & back recessed arched windows (flanking left & right of open entrance_main)
    for (const wx of [-7.75, -4.65, 4.65, 7.75]) {
      addArchedWindow(poolStone, poolGlass, poolBronze, wx, 2.05, facadeZ + 0.02, 1.85, 2.90, 0.36, 0, colCanteraIvory, colBronze, colAmberDeep);
      addArchedWindow(poolStone, poolGlass, poolBronze, wx, 2.05, vestibuleBackZ - 0.02, 1.85, 2.90, 0.36, Math.PI, colCanteraIvory, colBronze, colAmberDeep);
    }

    // North Gallery arcade back-wall recessed arched windows (behind portales arches)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const wx = side * 16.0 - 9.5 + i * 3.8;
        addArchedWindow(poolStone, poolGlass, poolBronze, wx, 1.35, -13.98, 2.0, 3.4, 0.38, 0, colCanteraIvory, colBronze, colAmberDeep);
      }
    }

    // Warm-amber night-ready emissive accent strips under fountain coping lips & portal attic
    const mbO = poolOled.get(1600);
    for (const [fx, fz] of fountainCenters) {
      mbO.addRing(fx, 1.48, fz, 5.62, 5.74, 0.05, 40, colAmber, { groundY: 1.4 });
      mbO.addRing(fx, 3.16, fz, 2.48, 2.60, 0.04, 28, colAmber, { groundY: 3.1 });
    }
    mbO.addBox(0, 6.26, facadeZ + 0.22, 19.6, 0.06, 0.06, colAmber, { groundY: 6.0 });
    mbO.addBox(-16.0, 5.78, -12.42, 23.2, 0.06, 0.06, colAmber, { groundY: 5.5 });
    mbO.addBox(16.0, 5.78, -12.42, 23.2, 0.06, 0.06, colAmber, { groundY: 5.5 });

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (Molded entablatures, classical balustrades, corner urns)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolStone = createPrimPool(grp, matCantera, "l91_cornices_and_balustrades");
    const mbS = poolStone.get(6000);

    // Portal Pavilion continuous mitered cornice wrapping full rectangle above doorway (Y = 6.20m)
    mbS.addCorniceProfile(0, 6.20, pavCenterZ, 20.0, 0.56, null, colCanteraIvory, {
      wrapRect: [20.0, pavDepth],
      height: 0.52,
      groundY: 6.0,
    });
    // Central attic cornice + triangular classical pediment crown on +Z facade
    mbS.addCorniceProfile(0, 7.66, pavCenterZ, 6.6, 0.42, null, colCanteraIvory, {
      wrapRect: [6.6, pavDepth - 0.3],
      height: 0.38,
      groundY: 7.4,
    });
    mbS.addGabledRoof(0, 8.04, facadeZ - 0.12, 6.8, 0.96, 0.68, colCanteraIvory, {
      ridgeAlong: "z",
      overhang: 0.22,
      thickness: 0.18,
      gableWalls: true,
      gableRgba: colTerracotta,
      groundY: 8.0,
    });

    // Portal Pavilion roof balustrades flanking central attic
    addBalustradeRun(poolStone, -6.6, 6.72, facadeZ - 0.15, 6.4, 0.92, 0, colCanteraPale);
    addBalustradeRun(poolStone, 6.6, 6.72, facadeZ - 0.15, 6.4, 0.92, 0, colCanteraPale);
    addBalustradeRun(poolStone, -6.6, 6.72, vestibuleBackZ + 0.15, 6.4, 0.92, 0, colCanteraPale);
    addBalustradeRun(poolStone, 6.6, 6.72, vestibuleBackZ + 0.15, 6.4, 0.92, 0, colCanteraPale);

    // Corner sculpted urn finials on Portal Pavilion
    for (const ux of [-9.8, -3.5, 3.5, 9.8]) {
      addUrnFinial(poolStone, ux, 6.72, facadeZ - 0.15, 0.78, colCanteraIvory);
    }

    // North Gallery wraparound entablatures & parapet balustrades
    for (const side of [-1, 1]) {
      const gx = side * 16.0;
      mbS.addCorniceProfile(gx, 6.96, -16.4, 24.0, 0.56, null, colCanteraIvory, {
        wrapRect: [24.0, 4.8],
        height: 0.52,
        groundY: 6.8,
      });
      addBalustradeRun(poolStone, gx, 7.48, -14.1, 22.8, 0.92, 0, colCanteraPale);
      for (const ux of [gx - 11.7, gx, gx + 11.7]) {
        addUrnFinial(poolStone, ux, 7.48, -14.1, 0.80, colCanteraIvory);
      }
    }
    mbS.addCorniceProfile(0, 7.52, -16.2, 8.2, 0.58, null, colCanteraIvory, {
      wrapRect: [8.2, 5.4],
      height: 0.54,
      groundY: 7.4,
    });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (Central cupola <= 9.96m, terracotta roofs, skylights, solar)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolStone = createPrimPool(grp, matCantera, "l91_azotea_parapet_deck");
    const poolTerra = createPrimPool(grp, matTerracotta, "l91_terracotta_tejas");
    const poolBronze = createPrimPool(grp, matBronzeIron, "l91_cupola_bronze_and_solar");
    const poolGlass = createPrimPool(grp, matWarmGlass, "l91_azotea_skylights");
    const poolOled = createPrimPool(grp, matWarmOled, "l91_cupola_lantern_glow");

    const mbS = poolStone.get(2000);
    const mbT = poolTerra.get(3000);
    const mbB = poolBronze.get(2000);
    const mbG = poolGlass.get(1000);
    const mbO = poolOled.get(400);

    // Central Neoclassical Cupola atop North Gallery tower (Y: 8.06 -> 9.94m, strictly <= 10.0m!)
    mbS.addCylinder(0, 8.06, -16.2, 2.35, 2.28, 0.48, 24, colCanteraIvory, { groundY: 8.0 });
    mbS.addRing(0, 8.54, -16.2, 1.85, 2.15, 0.56, 20, colCanteraPale, { groundY: 8.4 });
    // Warm amber glowing drum lantern core
    mbO.addCylinder(0, 8.54, -16.2, 1.72, 1.72, 0.52, 20, colAmber, { groundY: 8.4 });
    // Terracotta ribbed cupola dome
    const domeProf = [];
    for (let i = 0; i <= 8; i++) {
      const a = (Math.PI * 0.5 * i) / 8;
      domeProf.push([1.98 * Math.cos(a), 0.72 * Math.sin(a)]);
    }
    mbT.addLathe(0, 9.10, -16.2, domeProf, 24, colTerracotta, { groundY: 9.0 });
    // Bronze crowning finial reaching Y = 9.94m
    mbB.addLathe(0, 9.80, -16.2, [[0.14, 0.0], [0.10, 0.06], [0.0, 0.14]], 10, colBronze, { groundY: 9.8 });

    // Flanking terracotta barrel-tile pitched hipped accents on North Gallery azoteas
    for (const side of [-1, 1]) {
      const gx = side * 16.0;
      mbT.addBox(gx, 7.00, -16.4, 23.2, 0.12, 4.2, shadeColor(colTerracotta, 0.85), { groundY: 6.9 });
      mbT.addPitchedTileRoof(gx, 7.06, -16.4, 22.8, 0.92, 3.8, colBrickWarm, {
        ridgeAlong: "x",
        overhang: 0.25,
        tilePitch: 0.85,
        maxCourses: 22,
        groundY: 7.0,
      });

      // Screened warm-bronze solar thermal panel arrays (Zero-Blue!)
      for (const sx of [gx - 6.5, gx + 6.5]) {
        mbB.addBox(sx, 7.22, -16.4, 3.8, 0.16, 1.8, colBronze, { groundY: 7.1 });
      }
    }

    // Portal Pavilion azotea skylights flanking central attic
    for (const sx of [-6.4, 6.4]) {
      mbS.addBox(sx, 6.38, pavCenterZ, 3.2, 0.28, 2.6, colCanteraMid, { groundY: 6.2 });
      mbG.addLathe(sx, 6.52, pavCenterZ, [[1.75, 0.0], [0.95, 0.42], [0.0, 0.68]], 4, colAmberDeep, {
        phase: Math.PI * 0.25,
        groundY: 6.5,
      });
    }

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (Off-asphalt tree planters, lamps, bollards, benches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolStone = createPrimPool(grp, matCantera, "l91_planters_and_bollards_stone");
    const poolIron = createPrimPool(grp, matBronzeIron, "l91_lamps_and_benches_iron");
    const poolWood = createPrimPool(grp, matTerracotta, "l91_bench_slats_parota");
    const poolTrees = createPrimPool(grp, matBotanical, "l91_trees_canopy");
    const poolOled = createPrimPool(grp, matWarmOled, "l91_lamp_globes_amber");

    // 1. Off-asphalt carved stone tree planters + lush Guadalajara canopy trees
    // Strictly on the 0.16m raised banqueta, well clear of entrance_main and Av. Hidalgo road!
    const treeCoords = [
      [-28.8, 12.2], [-21.5, 12.2], [-14.2, 12.2],
      [14.2, 12.2], [21.5, 12.2], [28.8, 12.2],
      [-29.2, 2.0], [-29.2, -7.2],
      [29.2, 2.0], [29.2, -7.2],
    ];
    for (let i = 0; i < treeCoords.length; i++) {
      const [tx, tz] = treeCoords[i];
      poolStone.get(400).addRing(tx, 0.16, tz, 0.92, 1.32, 0.36, 16, colCanteraMid, { groundY: 0.16 });
      const canopyCol = i % 3 === 0 ? colJade : i % 3 === 1 ? colOlive : colAmberDeep;
      poolTrees.get(4500).addTreeCluster(
        tx,
        0.16,
        tz,
        2,
        0.65,
        6.8 + (i % 3) * 0.6,
        colParota,
        canopyCol,
        {
          seed: 9100 + i * 37,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: 0.16,
        }
      );
    }

    // 2. Classic Centro Historico streetlamps with fluted bases & warm-amber globes
    const lampCoords = [
      [-24.0, 15.2], [-12.0, 15.2], [-4.2, 15.2], [4.2, 15.2], [12.0, 15.2], [24.0, 15.2],
      [-24.5, -1.8], [-5.2, -1.8], [5.2, -1.8], [24.5, -1.8],
      [-14.5, -10.0], [14.5, -10.0],
    ];
    for (const [lx, lz] of lampCoords) {
      const baseY = Math.abs(lz + 1.8) < 9.0 && Math.abs(lx) < 26.0 ? 0.32 : 0.16;
      const mbI = poolIron.get(500);
      mbI.addLathe(lx, baseY, lz, [[0.22, 0.0], [0.22, 0.18], [0.14, 0.42], [0.09, 0.95], [0.06, 3.65], [0.12, 3.78]], 10, colRecinto, { groundY: baseY });
      // Three-branch crown brackets
      for (let b = 0; b < 3; b++) {
        const a = (TAU * b) / 3;
        const bx = lx + Math.cos(a) * 0.42;
        const bz = lz + Math.sin(a) * 0.42;
        mbI.addTube([[lx, baseY + 3.45, lz], [lx + Math.cos(a) * 0.28, baseY + 3.82, lz + Math.sin(a) * 0.28], [bx, baseY + 3.92, bz]], 0.025, 6, colBronze, { groundY: baseY });
        poolOled.get(160).addSphere(bx, baseY + 4.10, bz, 0.16, 0.18, 0.16, 6, 8, colAmber, { groundY: baseY });
        mbI.addCylinder(bx, baseY + 4.24, bz, 0.14, 0.02, 0.12, 8, colRecinto, { groundY: baseY });
      }
    }

    // 3. Cast-bronze & cantera civic bollards along Av. Hidalgo curb (wide clear gap at entrance_main X in [-3.4, +3.4])
    for (let bx = -30.0; bx <= 30.0; bx += 3.0) {
      if (Math.abs(bx) < 3.4) continue;
      poolStone.get(200).addCylinder(bx, 0.16, 16.48, 0.15, 0.12, 0.72, 10, colCanteraMid, { groundY: 0.16 });
      poolIron.get(160).addSphere(bx, 0.92, 16.48, 0.13, 0.10, 0.13, 6, 8, colBronze, { groundY: 0.16 });
    }

    // 4. Classic Guadalajara parota-wood & wrought-iron plaza benches around Fuentes Gemelas
    const benchSpecs = [
      [-14.5, 4.9, 0], [14.5, 4.9, 0],
      [-14.5, -8.5, Math.PI], [14.5, -8.5, Math.PI],
      [-23.2, -1.8, Math.PI * 0.5], [23.2, -1.8, -Math.PI * 0.5],
      [-6.2, -1.8, -Math.PI * 0.5], [6.2, -1.8, Math.PI * 0.5],
    ];
    for (const [bx, bz, yaw] of benchSpecs) {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xf = (lx, ly, lz) => [bx + lx * cy + lz * sy, 0.32 + ly, bz - lx * sy + lz * cy];
      const mbI = poolIron.get(200);
      const mbW = poolWood.get(200);
      for (const sx of [-0.95, 0.0, 0.95]) {
        const leg = xf(sx, 0.24, 0);
        mbI.addBox(leg[0], leg[1], leg[2], 0.08, 0.48, 0.52, colRecinto, { yaw, groundY: 0.32 });
      }
      for (let slat = 0; slat < 3; slat++) {
        const seatP = xf(0, 0.46, -0.14 + slat * 0.14);
        mbW.addBox(seatP[0], seatP[1], seatP[2], 2.25, 0.05, 0.11, colParota, { yaw, groundY: 0.32 });
        const backP = xf(0, 0.64 + slat * 0.13, -0.24);
        mbW.addBox(backP[0], backP[1], backP[2], 2.25, 0.09, 0.045, colParota, { yaw, groundY: 0.32 });
      }
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // Wire hierarchical root matching WORK_QUEUE requiredParts + entrance_main (no duplicate root!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childPartNames = entry.requiredParts.filter((p) => p !== rootName);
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
  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;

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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childPartNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: facadeZ,
        widthM: openW,
        heightM: openH,
        hollowDepthM: hollowDepth,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL91();
