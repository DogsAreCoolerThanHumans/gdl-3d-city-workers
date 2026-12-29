#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: L153 — The Landmark Guadalajara — Open-Air Luxury Promenade
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "L153";
const TAU = Math.PI * 2;

function loadQueueEntry(shardId) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw?.shards) ? raw.shards : [];
  const found = list.find((s) => s && s.id === shardId);
  if (!found) {
    throw new Error(`Shard ${shardId} not found in WORK_QUEUE.json`);
  }
  return found;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

function mixRgba(a, b, t) {
  const s = clamp(t, 0, 1);
  return [
    a[0] + (b[0] - a[0]) * s,
    a[1] + (b[1] - a[1]) * s,
    a[2] + (b[2] - a[2]) * s,
    1.0,
  ];
}

function bakeAo(y, ny, groundY = 0.0, aoStr = 0.35, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.8));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return clamp(fade * dir * extra, 0.25, 1.06);
}

/**
 * Shared-vertex horizontal (+Y or -Y) relief grid (~0.52 verts/tri).
 */
function addHorizontalReliefGrid(mb, x0, x1, z0, z1, nx, nz, evalFn, opts = {}) {
  const cols = Math.max(1, Math.round(nx));
  const rows = Math.max(1, Math.round(nz));
  const flipDown = Boolean(opts.flipDown);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const uvScale = opts.uvScale ?? 0.35;

  const stride = cols + 1;
  const ys = new Float64Array((cols + 1) * (rows + 1));
  const colors = new Array((cols + 1) * (rows + 1));
  const aos = new Float64Array((cols + 1) * (rows + 1));

  for (let iz = 0; iz <= rows; iz++) {
    const v = iz / rows;
    const z = z0 + (z1 - z0) * v;
    for (let ix = 0; ix <= cols; ix++) {
      const u = ix / cols;
      const x = x0 + (x1 - x0) * u;
      const k = iz * stride + ix;
      const r = evalFn(x, z, u, v, ix, iz);
      ys[k] = r.y;
      colors[k] = r.color;
      aos[k] = r.ao ?? 1.0;
    }
  }

  const start = mb.vertexCount;
  const stepX = (x1 - x0) / cols;
  const stepZ = (z1 - z0) / rows;

  for (let iz = 0; iz <= rows; iz++) {
    const v = iz / rows;
    const z = z0 + (z1 - z0) * v;
    const izPrev = Math.max(0, iz - 1);
    const izNext = Math.min(rows, iz + 1);
    const dz = Math.max(1e-6, (izNext - izPrev) * stepZ);

    for (let ix = 0; ix <= cols; ix++) {
      const u = ix / cols;
      const x = x0 + (x1 - x0) * u;
      const ixPrev = Math.max(0, ix - 1);
      const ixNext = Math.min(cols, ix + 1);
      const dx = Math.max(1e-6, (ixNext - ixPrev) * stepX);

      const k = iz * stride + ix;
      const y = ys[k];
      const dyx = ys[iz * stride + ixNext] - ys[iz * stride + ixPrev];
      const dyz = ys[izNext * stride + ix] - ys[izPrev * stride + ix];

      let [nxv, nyv, nzv] = norm3(-dz * dyx, dz * dx, -dyz * dx);
      if (flipDown) {
        nxv = -nxv;
        nyv = -nyv;
        nzv = -nzv;
      }
      const f = bakeAo(y, nyv, groundY, aoStr, aos[k]);
      mb.addVertex(x, y, z, nxv, nyv, nzv, x * uvScale, z * uvScale, shadeColor(colors[k], f));
    }
  }

  for (let iz = 0; iz < rows; iz++) {
    for (let ix = 0; ix < cols; ix++) {
      const a = start + iz * stride + ix;
      const b = a + 1;
      const d = a + stride;
      const c = d + 1;
      if (flipDown) {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(d, c, b, a);
      }
    }
  }
}

/**
 * Shared-vertex vertical architectural relief wall (~0.52 verts/tri).
 */
function addVerticalFacadeRelief(mb, side, fixedCoord, s0, s1, y0, y1, ns, ny, evalFn, opts = {}) {
  const cols = Math.max(1, Math.round(ns));
  const rows = Math.max(1, Math.round(ny));
  const groundY = opts.groundY ?? 0.16;
  const aoStr = opts.aoStrength ?? 0.34;
  const uvScale = opts.uvScale ?? 0.40;

  const stride = cols + 1;
  const rel = new Float64Array((cols + 1) * (rows + 1));
  const colors = new Array((cols + 1) * (rows + 1));
  const aos = new Float64Array((cols + 1) * (rows + 1));

  for (let iy = 0; iy <= rows; iy++) {
    const v = iy / rows;
    const y = y0 + (y1 - y0) * v;
    for (let is = 0; is <= cols; is++) {
      const u = is / cols;
      const s = s0 + (s1 - s0) * u;
      const k = iy * stride + is;
      const r = evalFn(s, y, u, v, is, iy);
      rel[k] = r.relief;
      colors[k] = r.color;
      aos[k] = r.ao ?? 1.0;
    }
  }

  const start = mb.vertexCount;
  const stepS = (s1 - s0) / cols;
  const stepY = (y1 - y0) / rows;

  for (let iy = 0; iy <= rows; iy++) {
    const v = iy / rows;
    const y = y0 + (y1 - y0) * v;
    const iyPrev = Math.max(0, iy - 1);
    const iyNext = Math.min(rows, iy + 1);
    const dy = Math.max(1e-6, (iyNext - iyPrev) * stepY);

    for (let is = 0; is <= cols; is++) {
      const u = is / cols;
      const s = s0 + (s1 - s0) * u;
      const isPrev = Math.max(0, is - 1);
      const isNext = Math.min(cols, is + 1);
      const ds = Math.max(1e-6, (isNext - isPrev) * stepS);

      const k = iy * stride + is;
      const dr = rel[k];
      const drs = (rel[iy * stride + isNext] - rel[iy * stride + isPrev]) / ds;
      const dry = (rel[iyNext * stride + is] - rel[iyPrev * stride + is]) / dy;

      let x = 0, z = 0, nxv = 0, nyv = -dry, nzv = 0;
      if (side === "+Z") {
        x = s;
        z = fixedCoord + dr;
        [nxv, nyv, nzv] = norm3(-drs, -dry, 1.0);
      } else if (side === "-Z") {
        x = s;
        z = fixedCoord - dr;
        [nxv, nyv, nzv] = norm3(drs, -dry, -1.0);
      } else if (side === "+X") {
        x = fixedCoord + dr;
        z = s;
        [nxv, nyv, nzv] = norm3(1.0, -dry, -drs);
      } else {
        x = fixedCoord - dr;
        z = s;
        [nxv, nyv, nzv] = norm3(-1.0, -dry, drs);
      }

      const f = bakeAo(y, nyv, groundY, aoStr, aos[k]);
      mb.addVertex(x, y, z, nxv, nyv, nzv, s * uvScale, y * uvScale, shadeColor(colors[k], f));
    }
  }

  for (let iy = 0; iy < rows; iy++) {
    for (let is = 0; is < cols; is++) {
      const a = start + iy * stride + is;
      const b = a + 1;
      const d = a + stride;
      const c = d + 1;
      if (side === "+Z" || side === "-X") {
        mb.addQuad(a, b, c, d);
      } else {
        mb.addQuad(b, a, d, c);
      }
    }
  }
}

/**
 * General 3D parametric loft for curved luxury canyon walls, twisted tower & organic canopy.
 */
function addParametricLoft(mb, nu, nv, evalFn, opts = {}) {
  const cols = Math.max(2, Math.round(nu));
  const rows = Math.max(2, Math.round(nv));
  const closedU = Boolean(opts.closedU);
  const closedV = Boolean(opts.closedV);
  const flip = Boolean(opts.flipNormals);
  const groundY = opts.groundY ?? 0.16;
  const aoStr = opts.aoStrength ?? 0.32;
  const uScale = opts.uScale ?? 1.0;
  const vScale = opts.vScale ?? 1.0;

  const stride = rows + 1;
  const total = (cols + 1) * (rows + 1);
  const px = new Float64Array(total);
  const py = new Float64Array(total);
  const pz = new Float64Array(total);
  const colsArr = new Array(total);
  const aoArr = new Float64Array(total);

  for (let iu = 0; iu <= cols; iu++) {
    const u = iu / cols;
    for (let iv = 0; iv <= rows; iv++) {
      const v = iv / rows;
      const k = iu * stride + iv;
      const pt = evalFn(u, v, iu, iv);
      px[k] = pt.x;
      py[k] = pt.y;
      pz[k] = pt.z;
      colsArr[k] = pt.color;
      aoArr[k] = pt.ao ?? 1.0;
    }
  }

  const start = mb.vertexCount;
  for (let iu = 0; iu <= cols; iu++) {
    const iuPrev = closedU ? (iu === 0 ? cols - 1 : iu - 1) : Math.max(0, iu - 1);
    const iuNext = closedU ? (iu === cols ? 1 : (iu + 1) % cols) : Math.min(cols, iu + 1);

    for (let iv = 0; iv <= rows; iv++) {
      const ivPrev = closedV ? (iv === 0 ? rows - 1 : iv - 1) : Math.max(0, iv - 1);
      const ivNext = closedV ? (iv === rows ? 1 : (iv + 1) % rows) : Math.min(rows, iv + 1);

      const k = iu * stride + iv;
      const ku0 = iuPrev * stride + iv;
      const ku1 = iuNext * stride + iv;
      const kv0 = iu * stride + ivPrev;
      const kv1 = iu * stride + ivNext;

      let [nx, ny, nz] = cross3(
        px[ku1] - px[ku0], py[ku1] - py[ku0], pz[ku1] - pz[ku0],
        px[kv1] - px[kv0], py[kv1] - py[kv0], pz[kv1] - pz[kv0]
      );
      if (Math.hypot(nx, ny, nz) < 1e-9) {
        nx = 0; ny = 1; nz = 0;
      }
      if (flip) {
        nx = -nx; ny = -ny; nz = -nz;
      }
      [nx, ny, nz] = norm3(nx, ny, nz);
      const f = bakeAo(py[k], ny, groundY, aoStr, aoArr[k]);
      mb.addVertex(
        px[k], py[k], pz[k], nx, ny, nz,
        (iu / cols) * uScale, (iv / rows) * vScale,
        shadeColor(colsArr[k], f)
      );
    }
  }

  const triArea2 = (ia, ib, ic) => {
    const ux = px[ib] - px[ia], uy = py[ib] - py[ia], uz = pz[ib] - pz[ia];
    const vx = px[ic] - px[ia], vy = py[ic] - py[ia], vz = pz[ic] - pz[ia];
    const [cx, cy, cz] = cross3(ux, uy, uz, vx, vy, vz);
    return Math.hypot(cx, cy, cz);
  };

  for (let iu = 0; iu < cols; iu++) {
    for (let iv = 0; iv < rows; iv++) {
      const k00 = iu * stride + iv;
      const k10 = (iu + 1) * stride + iv;
      const k11 = k10 + 1;
      const k01 = k00 + 1;
      const a = start + k00, b = start + k10, c = start + k11, d = start + k01;
      if (!flip) {
        if (triArea2(k00, k10, k11) > 1e-7) mb.addTriangle(a, b, c);
        if (triArea2(k00, k11, k01) > 1e-7) mb.addTriangle(a, c, d);
      } else {
        if (triArea2(k00, k11, k10) > 1e-7) mb.addTriangle(a, c, b);
        if (triArea2(k00, k01, k11) > 1e-7) mb.addTriangle(a, d, c);
      }
    }
  }
}

function buildTheLandmarkL153() {
  const entry = loadQueueEntry(SHARD_ID);
  const OUT_GLB = path.join(__dirname, entry.glbFile);
  const OUT_MANIFEST = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L153_The_Landmark_Guadalajara_Promenade");

  // Warm Zero-Blue OLED Luxury PBR Materials
  const matTravertine = scene.addMaterial("Travertino_Italiano_Landmark", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
  });
  const matChampagneFin = scene.addMaterial("Aluminio_Champagne_SordoMadaleno", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.30,
  });
  const matDarkBronze = scene.addMaterial("Bronce_Oscuro_PuertaHierro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.26,
  });
  const matParotaWood = scene.addMaterial("Madera_Parota_Canopy", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  });
  const matPorphyryRoad = scene.addMaterial("Porfido_MotorCourt_Virreyes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matLuxuryGlass = scene.addMaterial("Cristal_Boutique_Calido", {
    baseColorFactor: [0.92, 0.84, 0.72, 0.62],
    metallicFactor: 0.22,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Olivos_Ficus_Landmark", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
  });
  const matWarmOled = scene.addMaterial("OLED_Cove_Halo_Ambar", {
    baseColorFactor: [1.0, 0.88, 0.56, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.60, 0.15],
  });

  // Strict Zero-Blue Linear Palette
  const colAsphalt = hexToLinear("#282523");
  const colPorphyry = hexToLinear("#57463E");
  const colTravertineLight = hexToLinear("#F2EAE0");
  const colTravertineWarm = hexToLinear("#E3D4BF");
  const colCanteraSand = hexToLinear("#D5BE9E");
  const colChampagne = hexToLinear("#D8BA8C");
  const colBronze = hexToLinear("#332B25");
  const colBrassGold = hexToLinear("#CE9B4B");
  const colParota = hexToLinear("#7A4A2B");
  const colParotaLight = hexToLinear("#A3673E");
  const colGranitePool = hexToLinear("#23201E");
  const colGlassWarm = hexToLinear("#5F4D3C");
  const colOledAmber = hexToLinear("#FFB74D");
  const colOledOrange = hexToLinear("#FF6B00");
  const colTrafficGold = hexToLinear("#F0A830");
  const colTrunk = hexToLinear("#4E3626");
  const colOliveGreen = hexToLinear("#3B6E52");
  const colJade = hexToLinear("#2D6A4F");

  const partNodeMap = new Map();

  // Inner oval canyon curve profile: half-width X(z) for z in [-15.5, +8.0]
  // At z = +8.0 (entrance_main): X = +-3.6m -> widens smoothly to +-8.6m in central oval plaza (z = -3.8), narrows to +-5.2m at north stair court!
  const canyonHalfWidth = (z) => {
    const t = clamp((8.0 - z) / 23.5, 0, 1);
    return 3.6 + 5.0 * Math.sin(t * Math.PI * 0.88);
  };

  // =========================================================================
  // 1. walkable_floor_slab — Y = 0.000m Motor-Court + 0.160m Travertine Promenade,
  //    ADA Ramps, Twin Reflecting Pools & Curved Upper Mezzanine Terraces!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("walkable_floor_slab");
    const mbMotor = grp.addPrimitive(matPorphyryRoad, "motor_court_virreyes_0m");
    const mbPromenade = grp.addPrimitive(matTravertine, "walkable_travertine_promenade_016m");
    const mbPools = grp.addPrimitive(matDarkBronze, "reflecting_pools_and_mezzanines");

    // Front (+Z) Paseo de los Virreyes luxury drop-off carriageway (Z in [11.75, 16.20], X in [-24, 24], minY = 0.0000m!)
    addHorizontalReliefGrid(mbMotor, -24.0, 24.0, 11.75, 16.20, 96, 16, (x, z, u, v) => {
      const border = (u === 0 || u === 1 || v === 0 || v === 1);
      const crown = Math.sin(Math.PI * v) * 0.024;
      const isDropOffCobble = Math.abs(x) < 9.5 && z < 13.8;
      const bump = isDropOffCobble ? Math.max(0, Math.sin(x * 13.0) * Math.sin(z * 13.0)) * 0.006 : 0.0;
      const y = border ? 0.0 : Math.max(0.0, crown + bump);
      return { y, color: isDropOffCobble ? colPorphyry : colAsphalt, ao: 1.0 };
    }, { groundY: 0.0, aoStrength: 0.18 });

    // Side & rear 0.000m perimeter street datum aprons so all 4 sides ground cleanly at Y = 0.000m
    addHorizontalReliefGrid(mbMotor, -24.0, 24.0, -26.5, -24.75, 56, 6, (x, z, u, v) => ({
      y: (v === 0 || v === 1) ? 0.0 : Math.sin(Math.PI * v) * 0.015,
      color: colAsphalt,
      ao: 0.96,
    }), { groundY: 0.0, aoStrength: 0.18 });
    for (const [xA, xB] of [[-24.0, -22.45], [22.45, 24.0]]) {
      addHorizontalReliefGrid(mbMotor, xA, xB, -24.8, 11.8, 6, 48, (x, z, u) => ({
        y: (u === 0 || u === 1) ? 0.0 : Math.sin(Math.PI * u) * 0.014,
        color: colPorphyry,
        ao: 0.98,
      }), { groundY: 0.0, aoStrength: 0.18 });
    }

    // Continuous Walkable 0.160m Raised Italian Travertine Promenade Slab (X in [-22.5, 22.5], Z in [-24.8, 11.8])
    // Includes beveled 0.16m street curbs & dual ADA wheelchair ramps at (+-8.5, +11.2)!
    addHorizontalReliefGrid(mbPromenade, -22.5, 22.5, -24.8, 11.8, 92, 76, (x, z) => {
      const curbDist = Math.min(22.5 - Math.abs(x), 11.8 - z, z - (-24.8));
      let y = curbDist <= 0 ? 0.0 : (curbDist < 0.20 ? 0.160 * (curbDist / 0.20) : 0.160);

      // Dual ADA wheelchair curb-cut ramps on +Z arrival plaza (X = +-8.5, Z = 11.25)
      for (const rx of [-8.5, 8.5]) {
        const d = Math.hypot((x - rx) * 0.85, (z - 11.25) * 0.90);
        if (d < 1.45) {
          y = Math.min(y, 0.160 * clamp((d - 0.32) / 1.13, 0.04, 1.0));
        }
      }

      // Patterned radial/diamond luxury travertine & champagne stone inlay along the open-air oval canyon!
      const inCanyon = z < 8.2 && z > -16.0 && Math.abs(x) < canyonHalfWidth(z);
      if (inCanyon) {
        const wave = Math.sin(x * 1.4) * Math.sin(z * 1.4);
        const groove = (Math.abs(((x % 1.20) + 1.20) % 1.20 - 0.60) > 0.565 || Math.abs(((z % 1.20) + 1.20) % 1.20 - 0.60) > 0.565) ? -0.003 : 0.0;
        const isRunner = Math.abs(x) < 1.85;
        return {
          y: y + groove,
          color: isRunner ? colTravertineLight : (wave > 0.15 ? colChampagne : colTravertineWarm),
          ao: 0.98,
        };
      }
      return {
        y,
        color: curbDist < 0.24 ? colTravertineLight : colTravertineWarm,
        ao: 0.96,
      };
    }, { groundY: 0.0 });

    // Twin Flanking Black-Granite Reflecting Water Mirrors at X = +-4.5, Z in [-8.2, +1.2]
    // Leaves X in [-3.1, +3.1] central promenade 100% flat & unobstructed from Z = +12 to Z = -15!
    for (const sx of [-1, 1]) {
      const px = sx * 4.55;
      mbPromenade.addBox(px, 0.28, -3.5, 2.20, 0.24, 9.20, colTravertineLight, { groundY: 0.16 });
      mbPools.addBox(px, 0.39, -3.5, 1.84, 0.05, 8.84, colGranitePool, { groundY: 0.16 });
      for (let f = 0; f < 5; f++) {
        const fz = -6.7 + f * 1.6;
        mbPools.addCylinder(px, 0.41, fz, 0.05, 0.03, 0.22, 10, colBrassGold, { groundY: 0.4 });
      }
    }

    // Sweeping Curved Oval Mezzanine Promenade Balconies (Level 2 at Y = 4.85m, Level 3 at Y = 9.45m)
    for (const yMezz of [4.85, 9.45]) {
      for (const sx of [-1, 1]) {
        addParametricLoft(mbPromenade, 34, 6, (u, v) => {
          const z = -15.5 + 23.2 * u;
          const xIn = canyonHalfWidth(z) - 0.15;
          const xOut = xIn + 2.45;
          const x = sx * (xIn + (xOut - xIn) * v);
          return {
            x,
            y: yMezz,
            z,
            color: v < 0.16 ? colChampagne : colTravertineLight,
            ao: 0.96,
          };
        }, { flipNormals: sx < 0, groundY: yMezz - 0.5 });
      }
      // North crossover sky-bridge connecting West & East Level-2/3 mezzanines at Z = -14.8..-12.6 (18m behind entrance!)
      mbPromenade.addBox(0, yMezz - 0.12, -13.8, 12.6, 0.28, 2.40, colTravertineLight, { groundY: yMezz - 0.5 });
    }

    partNodeMap.set("walkable_floor_slab", scene.addNode({ name: "walkable_floor_slab", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main — Exact (localX: 0.0, localZ: +8.0, widthM: 2.8, heightM: 3.4, hollowDepthM: 6.0)
  //    Monumental Open-Air Luxury Promenade Gateway — 100% OPEN X in [-1.95, +1.95], Y in [0.16, 4.42]!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbPortal = grp.addPrimitive(matChampagneFin, "landmark_gateway_fins");
    const mbStone = grp.addPrimitive(matTravertine, "landmark_gateway_plinths");
    const mbBronze = grp.addPrimitive(matDarkBronze, "landmark_gateway_bronze");
    const mbGlass = grp.addPrimitive(matLuxuryGlass, "landmark_open_vestibule_wings");

    const ex = 0.0;
    const ez = 8.0;

    // Flush inlaid brass & travertine threshold medallion at (0.0, 0.163, 8.0)
    mbStone.addBox(ex, 0.163, ez, 3.85, 0.008, 0.92, colTravertineLight, { skipBottom: true, groundY: 0.16 });
    mbBronze.addBox(ex, 0.168, ez + 0.24, 3.40, 0.006, 0.10, colBrassGold, { skipBottom: true, groundY: 0.16 });

    // Twin Monumental Sculpted Multi-Fin Champagne & Travertine Gateway Piers at X = +-2.35m
    // Clear opening between inner jambs = 3.90m (>> 2.80m!) and clear height = 4.30m (>> 3.40m!)
    for (const sx of [-1, 1]) {
      const px = sx * 2.35;
      mbStone.addBox(px, 0.44, ez, 0.82, 0.56, 1.36, colTravertineLight, { groundY: 0.16 });
      // 5 Stepped vertical champagne-gold Sordo-Madaleno fins per gateway pier
      for (let f = -2; f <= 2; f++) {
        const zOff = f * 0.22;
        const finDepth = 0.36 + 0.08 * Math.cos(f * 0.6);
        mbPortal.addBox(px - sx * 0.06, 2.62, ez + zOff, 0.56, 4.10, 0.09, colChampagne, {
          yaw: sx * 0.18,
          groundY: 0.5,
        });
        mbBronze.addBox(px, 2.62, ez + zOff, 0.38, 4.06, finDepth * 0.22, colBronze, { groundY: 0.5 });
      }

      // Open frameless glass wind-screen leaves tucked cleanly at X = +-1.92, Z = 7.9 -> 6.6 (100% outside 2.8m portal!)
      const gx = sx * 1.92;
      mbGlass.addBox(gx, 1.92, ez - 0.65, 0.036, 3.40, 1.24, colGlassWarm, { groundY: 0.16 });
      mbBronze.addTube([[gx - sx * 0.04, 1.15, ez - 1.12], [gx - sx * 0.04, 2.25, ez - 1.12]], 0.018, 8, colBrassGold, {
        groundY: 1.0,
      });
    }

    // Monumental Portal Architrave Beam & Arrival Porte-Cochere Canopy ABOVE Y = 4.46m (clear headroom 4.30m!)
    mbBronze.addBox(ex, 4.68, ez, 5.60, 0.44, 1.38, colBronze, { groundY: 4.4 });
    mbPortal.addCorniceProfile(ex, 4.90, ez + 0.68, 5.85, 0.42, null, colChampagne, { height: 0.36, groundY: 4.5 });

    // Projecting louvered luxury porte-cochere marquee (Z = 8.05 -> 11.15, Y = 4.52..4.82)
    mbBronze.addBox(ex, 4.62, ez + 1.60, 5.40, 0.16, 3.10, colBronze, { groundY: 4.4 });
    for (let l = 0; l < 11; l++) {
      const lz = ez + 0.30 + l * 0.26;
      mbPortal.addBox(ex, 4.52, lz, 4.96, 0.08, 0.09, colChampagne, { groundY: 4.4 });
    }
    for (const sx of [-1, 1]) {
      mbBronze.addTube([[sx * 2.30, 4.68, ez + 2.95], [sx * 2.30, 6.30, ez + 0.10]], 0.028, 8, colBrassGold, {
        groundY: 4.5,
      });
    }

    partNodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. primary_structure — Twin Curved 3-Story Luxury Retail Podium Wings (Z = +8.0 Front)
  //    + Iconic Sculptural Diagonal-Fin Puerta de Hierro North Tower (Y = 29.6m)!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_structure");
    const mbPodium = grp.addPrimitive(matTravertine, "podium_wings_travertine");
    const mbTower = grp.addPrimitive(matChampagneFin, "diagonal_fin_landmark_tower");
    const mbStructBronze = grp.addPrimitive(matDarkBronze, "structural_mullions_spandrels");

    // Helper for Sordo-Madaleno rhythmic diagonal-fin luxury facade relief
    const evalLuxuryFinFacade = (s, y, baseCol, finCol, twistRate = 0.28) => {
      const shifted = s + y * twistRate;
      const finPhase = ((shifted % 1.35) + 1.35) % 1.35 / 1.35;
      const flFrac = ((y - 0.16) % 4.60) / 4.60;
      const isSlabBand = flFrac < 0.14 || flFrac > 0.90;
      const isFin = finPhase < 0.24;

      if (isSlabBand) {
        return { relief: 0.14, color: baseCol, ao: 1.02 };
      }
      if (isFin) {
        const peak = Math.sin((finPhase / 0.24) * Math.PI);
        return { relief: 0.06 + 0.24 * peak, color: finCol, ao: 1.0 };
      }
      const mul = Math.abs(finPhase - 0.62) < 0.035;
      if (mul) return { relief: -0.06, color: colBronze, ao: 0.86 };
      return { relief: -0.16, color: mixRgba(colGlassWarm, colOledAmber, 0.30), ao: 0.95 };
    };

    // ----- A) +Z STREET-FRONT PODIUM FACADES AT EXACT Z = +8.00m -----
    // West Podium Wing: X in [-22.5, -2.55], East Podium Wing: X in [+2.55, +22.5]
    // Leaves X in [-2.55, +2.55] 100% OPEN for entrance_main at (0.0, 8.0)!
    addVerticalFacadeRelief(
      mbPodium, "+Z", 8.0, -22.5, -2.55, 0.16, 14.2, 68, 42,
      (x, y) => evalLuxuryFinFacade(x, y, colTravertineLight, colChampagne, 0.22),
      { groundY: 0.16 }
    );
    addVerticalFacadeRelief(
      mbPodium, "+Z", 8.0, 2.55, 22.5, 0.16, 14.2, 68, 42,
      (x, y) => evalLuxuryFinFacade(-x, y, colTravertineLight, colChampagne, 0.22),
      { groundY: 0.16 }
    );

    // Outer West (-X = -22.5) & East (+X = +22.5) & Rear (-Z = -24.8) Podium Elevations
    addVerticalFacadeRelief(
      mbPodium, "-X", -22.5, -24.8, 8.0, 0.16, 14.2, 76, 38,
      (z, y) => evalLuxuryFinFacade(z, y, colTravertineWarm, colChampagne, 0.20),
      { groundY: 0.16 }
    );
    addVerticalFacadeRelief(
      mbPodium, "+X", 22.5, -24.8, 8.0, 0.16, 14.2, 76, 38,
      (z, y) => evalLuxuryFinFacade(z, y, colTravertineWarm, colChampagne, 0.20),
      { groundY: 0.16 }
    );
    addVerticalFacadeRelief(
      mbPodium, "-Z", -24.8, -22.5, 22.5, 0.16, 14.2, 84, 38,
      (x, y) => evalLuxuryFinFacade(x, y, colTravertineWarm, colCanteraSand, 0.18),
      { groundY: 0.16 }
    );

    // Curved Inner Oval Canyon Structural Walls (West & East wings facing inward into the open-air promenade!)
    for (const sx of [-1, 1]) {
      addParametricLoft(mbPodium, 56, 36, (u, v) => {
        const z = -15.6 + 23.6 * u;
        const y = 0.16 + 14.04 * v;
        const baseWallX = canyonHalfWidth(z) + 2.15;
        const flFrac = ((y - 0.16) % 4.68) / 4.68;
        const bayPhase = ((u * 14.0) % 1.0);
        const isPier = bayPhase < 0.16 || bayPhase > 0.84;
        const isSlab = flFrac < 0.13 || flFrac > 0.89;
        const recess = (isPier || isSlab) ? 0.0 : 0.26;
        const col = isSlab ? colTravertineLight : (isPier ? colChampagne : mixRgba(colGlassWarm, colOledAmber, 0.42));
        return {
          x: sx * (baseWallX + recess),
          y,
          z,
          color: col,
          ao: (isPier || isSlab) ? 0.98 : 0.92,
        };
      }, { flipNormals: sx < 0, groundY: 0.16, uScale: 4.0, vScale: 2.5 });
    }

    // North Canyon End-Wall Anchor Facade at Z = -15.6m (behind the north sky-bridges, rising Y = 0.16..14.2m)
    addVerticalFacadeRelief(
      mbPodium, "+Z", -15.6, -9.5, 9.5, 0.16, 14.2, 48, 36,
      (x, y) => evalLuxuryFinFacade(x, y, colTravertineLight, colChampagne, 0.15),
      { groundY: 0.16 }
    );

    // Podium Roof Terrace Waterproof Decks & Parapets (Y = 14.20m on West & East Wings)
    for (const sx of [-1, 1]) {
      addHorizontalReliefGrid(mbPodium, sx > 0 ? 8.8 : -22.2, sx > 0 ? 22.2 : -8.8, -24.4, 7.7, 18, 28, (x, z, u, v) => ({
        y: 14.20 + 0.04 * (Math.abs(u - 0.5) + Math.abs(v - 0.5)),
        color: colTravertineLight,
        ao: 1.0,
      }), { groundY: 14.2 });
      mbStructBronze.addBox(sx * 12.6, 14.68, 7.82, 19.6, 0.92, 0.30, colTravertineLight, { groundY: 14.2 });
      mbStructBronze.addBox(sx * 22.32, 14.68, -8.4, 0.30, 0.92, 32.6, colTravertineLight, { groundY: 14.2 });
    }

    // ----- B) ICONIC NORTH SCULPTURAL DIAGONAL-FIN LUXURY TOWER (X in [-13.2, +13.2], Z in [-24.2, -16.0], Y = 14.2..29.6m) -----
    addParametricLoft(mbTower, 72, 44, (u, v) => {
      const a = u * TAU;
      const y = 14.2 + 15.4 * v;
      // Sleek elliptical-superquadric plan gently twisting & tapering with diagonal Sordo-Madaleno louvers!
      const taper = 1.0 - 0.10 * v;
      const twist = 0.22 * Math.sin(v * Math.PI * 0.85);
      const ca = Math.cos(a + twist);
      const sa = Math.sin(a + twist);
      const superPow = 0.78;
      const sxSign = ca >= 0 ? 1 : -1;
      const szSign = sa >= 0 ? 1 : -1;
      let lx = sxSign * Math.pow(Math.abs(ca), superPow) * 12.6 * taper;
      let lz = szSign * Math.pow(Math.abs(sa), superPow) * 4.2 * taper;

      // 28 Sweeping diagonal champagne sun-breaker fins spiralling up the tower!
      const diagPhase = ((u * 28.0 + v * 3.5) % 1.0);
      const flBand = ((v * 5.0) % 1.0);
      const isFin = diagPhase < 0.26;
      const isSlab = flBand < 0.12 || flBand > 0.90;
      const finOut = isFin ? 0.28 * Math.sin((diagPhase / 0.26) * Math.PI) : (isSlab ? 0.12 : -0.10);

      lx += ca * finOut;
      lz += sa * finOut;

      const col = isFin
        ? colChampagne
        : (isSlab ? colTravertineLight : mixRgba(colGlassWarm, colOledAmber, 0.36));

      return {
        x: lx,
        y,
        z: -20.1 + lz,
        color: col,
        ao: isFin || isSlab ? 1.0 : 0.92,
      };
    }, { closedU: true, flipNormals: true, groundY: 14.0, uScale: 6.0, vScale: 4.0 });

    // Tower Crown Roof Deck & Architectural Sky-Frame Parapet (Y = 29.6m)
    mbStructBronze.addCylinder(0, 29.55, -20.1, 4.2, 4.2, 0.35, 24, colBronze, { groundY: 29.5 });
    mbTower.addRing(0, 29.60, -20.1, 3.6, 4.4, 0.85, 28, colChampagne, { groundY: 29.5 });

    partNodeMap.set("primary_structure", scene.addNode({ name: "primary_structure", mesh: grp.index }));
  }

  // =========================================================================
  // 4. architectural_canopy — Floating Undulating Parota-Timber & Bronze Diagrid Pergola
  //    Spanning High Over the Open-Air Oval Luxury Canyon (Y = 14.4..16.5m)!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("architectural_canopy");
    const mbTimber = grp.addPrimitive(matParotaWood, "undulating_parota_canopy_ribs");
    const mbBronzeGrid = grp.addPrimitive(matDarkBronze, "canopy_diagrid_and_tree_columns");
    const mbSkylight = grp.addPrimitive(matLuxuryGlass, "canopy_glazed_wave_shell");

    const canopyY = (x, z) => {
      const domeX = Math.cos(clamp(x / 10.5, -1, 1) * Math.PI * 0.5) * 1.45;
      const waveZ = Math.sin((z + 4.0) * 0.28) * 0.48;
      return 14.55 + domeX + waveZ;
    };

    // High-altitude glazed acoustic/rain skylight shell above open-air canyon (Y = 14.6..16.5m)
    addHorizontalReliefGrid(mbSkylight, -9.2, 9.2, -15.2, 7.6, 28, 36, (x, z) => ({
      y: canopyY(x, z) + 0.14,
      color: colGlassWarm,
      ao: 1.0,
    }), { groundY: 14.4 });

    // 22 Sculpted Undulating Parota-Timber Lamellar Arch Ribs spanning across the canyon!
    for (let i = 0; i < 22; i++) {
      const zRib = -14.8 + (22.0 * i) / 21;
      const spanHalf = canyonHalfWidth(zRib) + 2.05;
      const pts = [];
      for (let k = 0; k <= 16; k++) {
        const x = -spanHalf + (2 * spanHalf * k) / 16;
        pts.push([x, canopyY(x, zRib), zRib]);
      }
      mbTimber.addTube(pts, 0.105, 8, i % 2 === 0 ? colParota : colParotaLight, { groundY: 14.2 });
    }

    // 9 Longitudinal Dark-Bronze Diagrid Spine Purlins + 6 Branching Tree-Columns on Upper Podium Ledges
    for (let j = -4; j <= 4; j++) {
      const xFrac = j / 4;
      const pts = [];
      for (let k = 0; k <= 24; k++) {
        const z = -14.8 + (22.0 * k) / 24;
        const x = xFrac * (canyonHalfWidth(z) + 1.85);
        pts.push([x, canopyY(x, z) + 0.08, z]);
      }
      mbBronzeGrid.addTube(pts, 0.065, 7, colBronze, { groundY: 14.2 });
    }

    for (const sx of [-1, 1]) {
      for (const cz of [-11.5, -3.5, 4.2]) {
        const baseX = sx * (canyonHalfWidth(cz) + 1.75);
        const topY = canopyY(baseX, cz);
        mbBronzeGrid.addCylinder(baseX, 9.45, cz, 0.16, 0.12, 3.20, 10, colBronze, { groundY: 9.45 });
        for (const [ox, oz] of [[-0.65, -0.75], [0.55, -0.75], [-0.65, 0.75], [0.55, 0.75]]) {
          const tx = baseX + ox;
          const tz = cz + oz;
          mbBronzeGrid.addTube([[baseX, 12.60, cz], [tx, canopyY(tx, tz), tz]], 0.055, 7, colChampagne, {
            groundY: 12.5,
          });
        }
        // Central vertical branch
        mbBronzeGrid.addTube([[baseX, 12.60, cz], [baseX, topY, cz]], 0.06, 7, colChampagne, { groundY: 12.5 });
      }
    }

    partNodeMap.set("architectural_canopy", scene.addNode({ name: "architectural_canopy", mesh: grp.index }));
  }

  // =========================================================================
  // 5. interior_furniture_or_facade — Curved Boutique Vitrines, Glass Mezzanine Balustrades,
  //    Grand Twin Staircases, Gourmet Dining Pavilions & Olive/Ficus Planter Islands!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("interior_furniture_or_facade");
    const mbFurnStone = grp.addPrimitive(matTravertine, "planter_urns_stairs_tables");
    const mbFurnWood = grp.addPrimitive(matParotaWood, "lounge_seating_pergolas");
    const mbFurnMetal = grp.addPrimitive(matDarkBronze, "balustrade_rails_chairs");
    const mbFurnGlass = grp.addPrimitive(matLuxuryGlass, "mezzanine_balustrades_vitrines");
    const mbTrees = grp.addPrimitive(matBotanical, "luxury_olive_ficus_trees");

    // Curved Glass Mezzanine Balustrades + Champagne Handrails on Level 2 (Y=4.85) & Level 3 (Y=9.45)
    for (const yMezz of [4.85, 9.45]) {
      for (const sx of [-1, 1]) {
        addParametricLoft(mbFurnGlass, 32, 4, (u, v) => {
          const z = -15.2 + 22.8 * u;
          const x = sx * (canyonHalfWidth(z) - 0.12);
          return { x, y: yMezz + 1.08 * v, z, color: colGlassWarm, ao: 1.0 };
        }, { flipNormals: sx > 0, groundY: yMezz });

        const railPts = [];
        for (let k = 0; k <= 32; k++) {
          const z = -15.2 + (22.8 * k) / 32;
          railPts.push([sx * (canyonHalfWidth(z) - 0.12), yMezz + 1.10, z]);
        }
        mbFurnMetal.addTube(railPts, 0.032, 7, colBrassGold, { groundY: yMezz });
      }
      // North bridge glass balustrade
      mbFurnGlass.addBox(0, yMezz + 0.54, -12.62, 11.4, 1.08, 0.04, colGlassWarm, { groundY: yMezz });
      mbFurnMetal.addTube([[-5.7, yMezz + 1.10, -12.62], [5.7, yMezz + 1.10, -12.62]], 0.032, 7, colBrassGold, {
        groundY: yMezz,
      });
    }

    // Twin Sculptural Grand Ceremonial Staircases ascending from Ground Promenade (Z=-9.2) to Level-2 Bridge (Z=-13.2)
    // Placed symmetrically at X = +-3.65m so center [-2.4, +2.4] walkway stays 100% open!
    for (const sx of [-1, 1]) {
      const stX = sx * 3.65;
      const nSteps = 18;
      for (let s = 0; s < nSteps; s++) {
        const t = s / nSteps;
        const sy = 0.16 + 4.69 * ((s + 1) / nSteps);
        const sz = -8.6 - 4.0 * t;
        mbFurnStone.addBox(stX, sy - 0.06, sz, 1.65, 0.12, 0.28, colTravertineLight, { groundY: 0.16 });
      }
      mbFurnMetal.addTube([[stX - 0.80, 1.10, -8.5], [stX - 0.80, 5.95, -12.6]], 0.028, 7, colBrassGold, { groundY: 1.0 });
      mbFurnMetal.addTube([[stX + 0.80, 1.10, -8.5], [stX + 0.80, 5.95, -12.6]], 0.028, 7, colBrassGold, { groundY: 1.0 });
    }

    // 6 Gourmet Al-Fresco Lounge & Champagne Bistro Islands (at X = +-4.6, Z = 3.2 & -10.4 + Arrival Plaza X = +-6.2, Z = 9.8)
    const loungeSpots = [
      [-4.6, 3.2], [4.6, 3.2],
      [-5.2, -5.8], [5.2, -5.8],
      [-6.2, 9.8], [6.2, 9.8],
    ];
    for (const [lx, lz] of loungeSpots) {
      // Sculpted circular travertine & teak planter-bench banquette + 2 marble bistro tables
      mbFurnStone.addRing(lx, 0.16, lz, 0.62, 1.12, 0.46, 16, colTravertineWarm, { groundY: 0.16 });
      mbFurnWood.addRing(lx, 0.62, lz, 0.82, 1.16, 0.05, 16, colParota, { groundY: 0.5 });

      // Lush Mediterranean Olive / Ficus tree rising from center of banquette island!
      mbTrees.addTreeCluster(lx, 0.42, lz, 1, 0.0, 4.6, colTrunk, colOliveGreen, {
        seed: Math.round(Math.abs(lx * 100 + lz * 37)) + 153,
        trunkSegs: 8,
        canopyLatSegs: 7,
        canopyLonSegs: 9,
        groundY: 0.16,
      });

      for (const tOff of [-1.55, 1.55]) {
        const tz = lz + tOff * 0.65;
        const tx = lx + (lx > 0 ? -0.35 : 0.35);
        mbFurnMetal.addCylinder(tx, 0.16, tz, 0.18, 0.05, 0.72, 10, colBronze, { groundY: 0.16 });
        mbFurnStone.addCylinder(tx, 0.88, tz, 0.42, 0.42, 0.04, 14, colTravertineLight, { groundY: 0.8 });
        for (const cAng of [0.4, 2.5, 4.6]) {
          const cx = tx + Math.cos(cAng) * 0.56;
          const cz = tz + Math.sin(cAng) * 0.56;
          mbFurnWood.addCylinder(cx, 0.58, cz, 0.18, 0.18, 0.04, 10, colParota, { groundY: 0.5 });
          mbFurnMetal.addCylinder(cx, 0.16, cz, 0.04, 0.03, 0.42, 6, colBronze, { groundY: 0.16 });
        }
      }
    }

    // 4 Monumental Street-Front Travertine Urns with Agave & Ficus flanking Paseo de los Virreyes (Z = 11.1)
    for (const ux of [-14.5, -4.6, 4.6, 14.5]) {
      mbFurnStone.addLathe(ux, 0.16, 10.9, [
        [0.34, 0.0], [0.46, 0.24], [0.54, 0.58], [0.48, 0.76], [0.56, 0.84], [0.42, 0.84],
      ], 16, colTravertineLight, { groundY: 0.16 });
      mbTrees.addTreeCluster(ux, 0.86, 10.9, 1, 0.0, 4.8, colTrunk, colJade, {
        seed: 900 + Math.round(ux + 20) * 19,
        trunkSegs: 8,
        canopyLatSegs: 7,
        canopyLonSegs: 9,
        groundY: 0.16,
      });
    }

    partNodeMap.set("interior_furniture_or_facade", scene.addNode({ name: "interior_furniture_or_facade", mesh: grp.index }));
  }

  // =========================================================================
  // 6. warm_oled_lighting — Continuous Curved Mezzanine Cove Ribbons, 5 Suspended
  //    Golden Halo Chandeliers (Y >= 8.2m), ADA Tactile Pads & Bollard Path Lights!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("warm_oled_lighting");
    const mbOled = grp.addPrimitive(matWarmOled, "oled_cove_ribbons_halos");
    const mbBrassHanger = grp.addPrimitive(matDarkBronze, "chandelier_cables_bollards");

    // Continuous curved warm-amber OLED cove light ribbons under Level-2 (Y=4.78m) & Level-3 (Y=9.38m) slab edges!
    for (const yCove of [4.78, 9.38]) {
      for (const sx of [-1, 1]) {
        const pts = [];
        for (let k = 0; k <= 34; k++) {
          const z = -15.2 + (22.8 * k) / 34;
          pts.push([sx * (canyonHalfWidth(z) - 0.08), yCove, z]);
        }
        mbOled.addTube(pts, 0.045, 6, colOledAmber, { aoStrength: 0.02, groundY: yCove });
      }
      mbOled.addBox(0, yCove, -12.60, 11.6, 0.07, 0.07, colOledAmber, { aoStrength: 0.02, groundY: yCove });
    }

    // 5 Monumental Multi-Ring Golden Halo Chandeliers Suspended High Inside the Open-Air Canyon (Y = 8.6..11.2m >> 3.4m!)
    const haloSpots = [
      [0.0, 9.6, 3.8, 1.45],
      [0.0, 10.4, -1.2, 1.85],
      [0.0, 10.8, -6.4, 1.85],
      [-2.8, 9.8, -3.8, 1.15],
      [2.8, 9.8, -3.8, 1.15],
    ];
    for (const [hx, hy, hz, hRad] of haloSpots) {
      mbOled.addRing(hx, hy, hz, hRad - 0.11, hRad, 0.10, 24, colOledAmber, { aoStrength: 0.02, groundY: 8.0 });
      mbOled.addRing(hx, hy + 0.42, hz, hRad * 0.62 - 0.09, hRad * 0.62, 0.08, 20, colOledOrange, {
        aoStrength: 0.02,
        groundY: 8.0,
      });
      for (let c = 0; c < 3; c++) {
        const a = (TAU * c) / 3;
        mbBrassHanger.addTube([
          [hx + Math.cos(a) * hRad * 0.94, hy + 0.08, hz + Math.sin(a) * hRad * 0.94],
          [hx + Math.cos(a) * hRad * 0.45, 14.8, hz + Math.sin(a) * hRad * 0.45],
        ], 0.014, 5, colBrassGold, { groundY: 8.5 });
      }
    }

    // Porte-cochere warm OLED soffit wash strips + ADA ramp yellow tactile domes + motor-court lighted bollards
    for (const lx of [-1.6, -0.55, 0.55, 1.6]) {
      mbOled.addBox(lx, 4.47, 9.60, 0.10, 0.04, 2.50, colOledAmber, { aoStrength: 0.02, groundY: 4.4 });
    }
    mbOled.addBox(0.0, 4.70, 8.72, 3.20, 0.12, 0.04, colOledOrange, { aoStrength: 0.02, groundY: 4.5 });

    // Dual ADA ramp yellow tactile dome mats at (+-8.5, 11.45) + 10 luxury lighted bronze bollards
    for (const rx of [-8.5, 8.5]) {
      mbOled.addBox(rx, 0.055, 11.48, 1.15, 0.020, 0.54, colTrafficGold, { skipBottom: true, aoStrength: 0.05 });
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          mbOled.addCylinder(rx + dx * 0.14, 0.065, 11.48 + dz * 0.15, 0.026, 0.017, 0.014, 6, colOledAmber, {
            capBottom: false,
            aoStrength: 0.04,
          });
        }
      }
    }
    for (const bx of [-18.0, -12.5, -6.8, -3.2, 3.2, 6.8, 12.5, 18.0]) {
      mbBrassHanger.addCylinder(bx, 0.16, 11.35, 0.09, 0.08, 0.84, 12, colBronze, { flutes: 6, groundY: 0.16 });
      mbOled.addCylinder(bx, 0.84, 11.35, 0.076, 0.076, 0.14, 12, colOledAmber, { aoStrength: 0.02, groundY: 0.8 });
      mbBrassHanger.addCylinder(bx, 0.98, 11.35, 0.09, 0.04, 0.06, 12, colBrassGold, { groundY: 0.9 });
    }

    // Tower Crown Warm Architectural Halo Ring at Y = 29.45m
    mbOled.addRing(0, 29.45, -20.1, 4.35, 4.46, 0.14, 28, colOledAmber, { aoStrength: 0.02, groundY: 29.0 });

    partNodeMap.set("warm_oled_lighting", scene.addNode({ name: "warm_oled_lighting", mesh: grp.index }));
  }

  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = partNodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: `${entry.id}_Root`,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      tier: entry.tier,
      license: "MIT",
    },
  });

  for (const grp of scene.meshGroups) {
    for (const prim of grp.primitives) {
      if (prim.vertexCount >= 60000) {
        throw new Error(`Primitive ${prim.name} has ${prim.vertexCount} vertices (>= 60000 Uint16 cap)`);
      }
    }
  }

  const stats = scene.writeGlb(OUT_GLB);

  const dimensionsM = entry.dimensionsM ?? {
    widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
    heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
    depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
  };

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: `build_${entry.id}.mjs`,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0 ? { entrances: entry.entrances } : {}),
    parts: [`${entry.id}_Root`, ...entry.requiredParts],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile}`, JSON.stringify(stats));
}

buildTheLandmarkL153();
