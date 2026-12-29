#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: P52 — Real Vallarta 0.16m Banquetas, Wheelchair Ramps, Portones & Agaves Pack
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
const SHARD_ID = "P52";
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
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 2.6));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return clamp(fade * dir * extra, 0.25, 1.06);
}

/**
 * Shared-vertex horizontal (+Y) relief grid (~0.52 verts/tri).
 */
function addHorizontalReliefGrid(mb, x0, x1, z0, z1, nx, nz, evalFn, opts = {}) {
  const cols = Math.max(1, Math.round(nx));
  const rows = Math.max(1, Math.round(nz));
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.32;
  const uvScale = opts.uvScale ?? 0.40;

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

      const [nxv, nyv, nzv] = norm3(-dz * dyx, dz * dx, -dyz * dx);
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
      mb.addQuad(d, c, b, a);
    }
  }
}

/**
 * Shared-vertex 3D parametric loft (~0.52 verts/tri) for sculpted Agave leaves & moldings.
 */
function addParametricLoft(mb, nu, nv, evalFn, opts = {}) {
  const cols = Math.max(2, Math.round(nu));
  const rows = Math.max(2, Math.round(nv));
  const closedV = Boolean(opts.closedV);
  const flip = Boolean(opts.flipNormals);
  const groundY = opts.groundY ?? 0.16;
  const aoStr = opts.aoStrength ?? 0.30;

  const stride = rows + 1;
  const total = (cols + 1) * (rows + 1);
  const px = new Float64Array(total);
  const py = new Float64Array(total);
  const pz = new Float64Array(total);
  const colsArr = new Array(total);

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
    }
  }

  const start = mb.vertexCount;
  for (let iu = 0; iu <= cols; iu++) {
    const iuPrev = Math.max(0, iu - 1);
    const iuNext = Math.min(cols, iu + 1);
    for (let iv = 0; iv <= rows; iv++) {
      const ivPrev = closedV ? (iv === 0 ? rows - 1 : iv - 1) : Math.max(0, iv - 1);
      const ivNext = closedV ? (iv === rows ? 1 : (iv + 1) % rows) : Math.min(rows, iv + 1);
      const k = iu * stride + iv;
      const ku0 = iuPrev * stride + iv, ku1 = iuNext * stride + iv;
      const kv0 = iu * stride + ivPrev, kv1 = iu * stride + ivNext;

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
      const f = bakeAo(py[k], ny, groundY, aoStr, 1.0);
      mb.addVertex(px[k], py[k], pz[k], nx, ny, nz, iu / cols, iv / rows, shadeColor(colsArr[k], f));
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

function buildRealVallartaPackP52() {
  const entry = loadQueueEntry(SHARD_ID);
  const OUT_GLB = path.join(__dirname, entry.glbFile);
  const OUT_MANIFEST = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("P52_Real_Vallarta_Banquetas_Portones_Agaves");

  // Warm Zero-Blue OLED PBR Material Library
  const matConcrete = scene.addMaterial("Concreto_Banqueta_RealVallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matAsphalt = scene.addMaterial("Asfalto_Adoquin_RealVallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matCantera = scene.addMaterial("Cantera_Ocre_Muros_RealVallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matParota = scene.addMaterial("Madera_Parota_Teja_Portones", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.64,
  });
  const matWroughtIron = scene.addMaterial("Herreria_Bronce_Luminarias", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
  });
  const matAgaveBotanical = scene.addMaterial("Agaves_Primavera_Bugambilia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matWarmGlow = scene.addMaterial("Luminarias_Tactil_Ambar_OLED", {
    baseColorFactor: [1.0, 0.87, 0.54, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.58, 0.14],
  });

  // Strict Zero-Blue Linear Palette
  const colAsphalt = hexToLinear("#2A2725");
  const colPorphyry = hexToLinear("#5E4A40");
  const colLaneWhite = hexToLinear("#F2ECE0");
  const colTrafficGold = hexToLinear("#F0A830");
  const colBanqueta = hexToLinear("#E7DBC8");
  const colCurb = hexToLinear("#F2E9DC");
  const colCanteraRosa = hexToLinear("#D8A484");
  const colCanteraDorado = hexToLinear("#DFC194");
  const colTravertine = hexToLinear("#F1E7D8");
  const colOchreWall = hexToLinear("#D8914E");
  const colTejaRed = hexToLinear("#B65335");
  const colCelosiaClay = hexToLinear("#A94A2E");
  const colParotaWood = hexToLinear("#6B4026");
  const colParotaLight = hexToLinear("#8E5734");
  const colIron = hexToLinear("#2E2723");
  const colBrass = hexToLinear("#CA9748");
  const colSteelWarm = hexToLinear("#D6CFC5");
  const colWarmOled = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colSoil = hexToLinear("#4A3526");
  const colAgaveJade = hexToLinear("#386E50");
  const colAgaveLight = hexToLinear("#548A63");
  const colAgaveMargin = hexToLinear("#CBB06A");
  const colTrunk = hexToLinear("#4D3525");
  const colPrimavera = hexToLinear("#E8A32C");
  const colBougainvillea = hexToLinear("#C4496C"); // R=196 > B=108 — warm sunlit bugambilia!

  const partNodeMap = new Map();

  // =========================================================================
  // 1. banqueta_curb_modules — 5 Interlocking 0.160m Real Vallarta Banqueta,
  //    Corner ADA Ramp, Sloped Cochera Driveway & Bullnose Camellon Modules (minY = 0.000m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_curb_modules");
    const mbRoad = grp.addPrimitive(matAsphalt, "real_vallarta_gutter_carriageway_0m");
    const mbSidewalk = grp.addPrimitive(matConcrete, "modular_016m_banquetas_cocheras_ramps");
    const mbTactile = grp.addPrimitive(matWarmGlow, "ada_tactile_warning_dome_mats");

    // Street carriageway & gutter datum strip at Y = 0.000m (X in [-18.5, 18.5], Z in [1.75, 6.50])
    addHorizontalReliefGrid(mbRoad, -18.5, 18.5, 1.75, 6.50, 96, 18, (x, z, u, v) => {
      const border = (u === 0 || u === 1 || v === 0 || v === 1);
      const crown = Math.sin(Math.PI * clamp((z - 1.75) / 3.2, 0, 1)) * 0.022;
      const isCrosswalkCobble = Math.abs(x + 15.2) < 1.6 || Math.abs(x - 14.4) < 1.6;
      const bump = isCrosswalkCobble ? Math.max(0, Math.sin(x * 13.0) * Math.sin(z * 13.0)) * 0.006 : 0.0;
      return {
        y: border ? 0.0 : Math.max(0.0, crown + bump),
        color: isCrosswalkCobble ? colPorphyry : colAsphalt,
        ao: 1.0,
      };
    }, { groundY: 0.0, aoStrength: 0.18 });

    // Side-street corner return aprons at X in [-18.5..-17.15] & [+17.15..+18.5] (Y = 0.000m)
    for (const [xA, xB] of [[-18.5, -17.15], [17.15, 18.5]]) {
      addHorizontalReliefGrid(mbRoad, xA, xB, -5.8, 1.80, 6, 24, (x, z, u) => ({
        y: (u === 0 || u === 1) ? 0.0 : Math.sin(Math.PI * u) * 0.014,
        color: colAsphalt,
        ao: 0.98,
      }), { groundY: 0.0, aoStrength: 0.18 });
    }

    // Crosswalk zebra stripes at West (-15.2) & East (+14.4) ADA ramp crossings
    for (const cxw of [-15.2, 14.4]) {
      for (let k = 0; k < 5; k++) {
        mbSidewalk.addBox(cxw, 0.026, 2.25 + k * 0.56, 2.10, 0.012, 0.34, colLaneWhite, {
          skipBottom: true,
          groundY: 0.0,
        });
      }
    }

    // Continuous 5-Module 0.160m Raised Real Vallarta Banqueta Row (X in [-17.2, 17.2], Z in [-2.4, 1.8])
    //   M1 [-17.2..-10.8]: Corner Dual-ADA Wheelchair Ramp Module
    //   M2 [-10.8..-3.6]:  Modernist Sloped Vehicular Cochera Driveway Apron (center X = -7.2)
    //   M3 [-3.6..+3.6]:   Off-Asphalt Tree-Pit & Cantera-Border Zaguán Walk Module
    //   M4 [+3.6..+10.8]:  Porphyry-Cobble Inlay Sloped Double Cochera Driveway Apron (center X = +7.2)
    //   M5 [+10.8..+17.2]: East Corner Crosswalk ADA Ramp & Plaza Module
    addHorizontalReliefGrid(mbSidewalk, -17.2, 17.2, -2.4, 1.8, 136, 22, (x, z) => {
      const curbDist = Math.min(17.2 - Math.abs(x), 1.8 - z);
      let h = curbDist <= 0.0 ? 0.0 : (curbDist < 0.20 ? 0.160 * (curbDist / 0.20) : 0.160);

      // ADA Wheelchair Curb-Cut Ramps: West corner (-15.2, 1.25), West side (-16.6, -0.4), East crosswalk (+14.4, 1.25)
      for (const [rx, rz] of [[-15.2, 1.25], [-16.55, -0.45], [14.4, 1.25]]) {
        const d = Math.hypot((x - rx) * 0.85, (z - rz) * 0.90);
        if (d < 1.45) {
          h = Math.min(h, 0.160 * clamp((d - 0.32) / 1.13, 0.04, 1.0));
        }
      }

      // Module 2 (-7.2) & Module 4 (+7.2) Sloped Vehicular Cochera Driveway Aprons (Z = 1.8 -> -1.6)
      let inWestCochera = false;
      let inEastCochera = false;
      for (const [cxCoch, isEast] of [[-7.2, false], [7.2, true]]) {
        const dx = Math.abs(x - cxCoch);
        if (dx < 2.65 && z > -1.8) {
          const acrossZ = clamp((1.8 - z) / 3.2, 0.03, 1.0);
          const cheekFlare = dx > 1.95 ? (dx - 1.95) / 0.70 : 0.0;
          const t = clamp(Math.max(acrossZ, cheekFlare), 0.03, 1.0);
          h = Math.min(h, 0.160 * t);
          if (dx < 2.05) {
            if (isEast) inEastCochera = true;
            else inWestCochera = true;
          }
        }
      }

      // Tire-traction ribs on West Cochera, porphyry cobble bumps on East Cochera, 1.20m concrete joints elsewhere
      if (inWestCochera) {
        const rib = Math.sin((x + z) * 28.0) * 0.003;
        const track = Math.abs(Math.abs(x - (-7.2)) - 0.85) < 0.34;
        return { y: Math.max(0.0, h + rib), color: track ? colTejaRed : colCurb, ao: 1.0 };
      }
      if (inEastCochera) {
        const cob = Math.max(0, Math.sin(x * 16.0) * Math.sin(z * 16.0)) * 0.005;
        return { y: Math.max(0.0, h + cob), color: colPorphyry, ao: 0.98 };
      }

      const gx = Math.abs(((x % 1.20) + 1.20) % 1.20 - 0.60);
      const gz = Math.abs(((z % 1.20) + 1.20) % 1.20 - 0.60);
      if (h > 0.145 && (gx > 0.56 || gz > 0.56)) h -= 0.004;

      let col = colBanqueta;
      if (curbDist < 0.23) col = colCurb;
      else if (Math.abs(x) < 1.35) col = colCanteraRosa; // Central zaguán entry walk!
      else if (Math.abs(z - 0.25) < 0.26 && Math.abs(x) > 10.8) col = colCanteraDorado;
      return { y: h, color: col, ao: 1.0 };
    }, { groundY: 0.0 });

    // Rear 0.160m structural plinth foundation slab under all 3 Portones & Garden Walls (Z in [-5.6, -2.35])
    mbSidewalk.addBox(0, 0.08, -3.95, 34.4, 0.16, 3.20, colBanqueta, { groundY: 0.0 });

    // Module 6: Bullnose Landscaped Real Vallarta Camellon Median Island (X in [-13.5, 13.5], Z in [4.85, 6.25])
    addHorizontalReliefGrid(mbSidewalk, -13.5, 13.5, 4.85, 6.25, 56, 8, (x, z, u, v) => {
      const edge = Math.min(u * 18, (1 - u) * 18, v * 3.5, (1 - v) * 3.5, 1.0);
      const y = 0.01 + 0.17 * clamp(edge, 0, 1);
      const isCurb = v <= 0.18 || v >= 0.82 || u <= 0.04 || u >= 0.96;
      return { y, color: isCurb ? colTrafficGold : colSoil, ao: 1.0 };
    }, { groundY: 0.0 });

    // 3 Sculpted 3D Yellow Tactile Truncated-Dome ADA Mats
    for (const [tx, tz, yaw] of [[-15.2, 1.48, 0], [-16.82, -0.45, Math.PI * 0.5], [14.4, 1.48, 0]]) {
      mbTactile.addBox(tx, 0.055, tz, 1.12, 0.020, 0.52, colTrafficGold, { yaw, skipBottom: true, aoStrength: 0.05 });
      for (let dx = -3; dx <= 3; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const lx = yaw === 0 ? dx * 0.14 : dz * 0.14;
          const lz = yaw === 0 ? dz * 0.14 : dx * 0.14;
          mbTactile.addCylinder(tx + lx, 0.065, tz + lz, 0.026, 0.017, 0.014, 6, colWarmOled, {
            capBottom: false,
            aoStrength: 0.04,
          });
        }
      }
    }

    partNodeMap.set("banqueta_curb_modules", scene.addNode({ name: "banqueta_curb_modules", mesh: grp.index }));
  }

  // =========================================================================
  // 2. street_furniture_group — Fluted Real Vallarta Lamps, Benches, Bollards,
  //    Storm Grates, Dual Litter Bins, Street-Name Obelisks & Utility Pillars!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("street_furniture_group");
    const mbIron = grp.addPrimitive(matWroughtIron, "lamps_benches_bollards_grates");
    const mbWoodStone = grp.addPrimitive(matCantera, "obelisks_meter_pillars_slats");
    const mbGlow = grp.addPrimitive(matWarmGlow, "streetlamp_oled_globes");

    // 2 Twin-Arm Arterial Boulevard Streetlamps on Camellon (X = -8.2, +8.2, Z = 5.55)
    for (const lx of [-8.2, 8.2]) {
      const lz = 5.55;
      mbIron.addLathe(lx, 0.17, lz, [[0.24, 0.0], [0.20, 0.24], [0.14, 0.42], [0.12, 0.75]], 12, colIron, { groundY: 0.17 });
      mbIron.addCylinder(lx, 0.90, lz, 0.10, 0.072, 4.90, 12, colIron, { flutes: 8, rings: 3, groundY: 0.17 });
      for (const sz of [-1, 1]) {
        mbIron.addTube([[lx, 5.55, lz], [lx, 5.88, lz + sz * 0.65], [lx, 6.00, lz + sz * 1.35]], 0.036, 8, colIron, {
          groundY: 5.5,
        });
        mbIron.addBox(lx, 6.01, lz + sz * 1.44, 0.28, 0.08, 0.50, colIron, { groundY: 5.5 });
        mbGlow.addBox(lx, 5.95, lz + sz * 1.44, 0.22, 0.04, 0.42, colWarmOled, { aoStrength: 0.03, groundY: 5.5 });
      }
    }

    // 2 Pedestrian-Scale Real Vallarta Colonial Acorn Lantern Posts on Banqueta (X = -12.4, +12.2, Z = 0.85)
    for (const lx of [-12.4, 12.2]) {
      const lz = 0.85;
      mbIron.addLathe(lx, 0.16, lz, [[0.20, 0.0], [0.16, 0.22], [0.11, 0.46]], 12, colIron, { groundY: 0.16 });
      mbIron.addCylinder(lx, 0.62, lz, 0.085, 0.065, 2.75, 12, colIron, { flutes: 8, rings: 2, groundY: 0.16 });
      mbGlow.addLathe(lx, 3.37, lz, [[0.06, 0.0], [0.18, 0.16], [0.16, 0.36], [0.04, 0.44]], 10, colWarmOled, {
        aoStrength: 0.03,
        groundY: 3.3,
      });
      mbIron.addLathe(lx, 3.80, lz, [[0.20, 0.0], [0.08, 0.14], [0.0, 0.22]], 10, colBrass, { groundY: 3.7 });
    }

    // 3 Cast-Bronze & Parota-Wood Boulevard Benches (X = -13.6, +12.6, Z = -0.95 & Camellon X = 0.0, Z = 5.55)
    for (const [bx, bz, yBase] of [[-13.8, -0.95, 0.16], [12.8, -0.95, 0.16], [0.0, 5.55, 0.18]]) {
      for (let s = 0; s < 4; s++) {
        mbWoodStone.addBox(bx, yBase + 0.42, bz - 0.18 + s * 0.11, 1.68, 0.035, 0.085, colParotaWood, { groundY: yBase });
        mbWoodStone.addBox(bx, yBase + 0.58 + s * 0.10, bz - 0.24, 1.68, 0.08, 0.035, colParotaWood, { groundY: yBase });
      }
      for (const lx of [-0.70, 0.70]) {
        mbIron.addTube([
          [bx + lx, yBase, bz + 0.18],
          [bx + lx, yBase + 0.42, bz + 0.16],
          [bx + lx, yBase + 0.42, bz - 0.22],
          [bx + lx, yBase + 0.92, bz - 0.26],
        ], 0.028, 7, colIron, { groundY: yBase });
        mbIron.addTube([
          [bx + lx, yBase, bz - 0.20],
          [bx + lx, yBase + 0.56, bz - 0.22],
          [bx + lx, yBase + 0.58, bz + 0.14],
        ], 0.024, 6, colIron, { groundY: yBase });
      }
    }

    // 10 Fluted Corner & Cochera Guard Bollards + 4 Storm-Drain Curb Grates (Bocatormentas)
    const bollardCoords = [
      [-16.2, 1.20], [-14.1, 1.20], [-10.0, 1.15], [-4.4, 1.15],
      [4.4, 1.15], [10.0, 1.15], [13.3, 1.20], [15.5, 1.20],
      [-16.5, -1.55], [16.5, -1.55],
    ];
    for (const [bx, bz] of bollardCoords) {
      mbIron.addCylinder(bx, 0.16, bz, 0.095, 0.082, 0.82, 12, colIron, { flutes: 6, groundY: 0.16 });
      mbIron.addSphere(bx, 0.98, bz, 0.085, 0.075, 0.085, 6, 10, colBrass, { groundY: 0.16 });
      mbGlow.addRing(bx, 0.78, bz, 0.080, 0.093, 0.055, 10, colWarmOled, { aoStrength: 0.04 });
    }
    for (const gx of [-11.8, -1.5, 1.5, 11.8]) {
      mbIron.addBox(gx, 0.014, 1.94, 0.88, 0.022, 0.42, colIron, { skipBottom: true, groundY: 0.0 });
      for (let b = -3; b <= 3; b++) {
        mbIron.addBox(gx + b * 0.11, 0.026, 1.94, 0.032, 0.008, 0.36, colSteelWarm, { skipBottom: true, groundY: 0.0 });
      }
    }

    // 2 Dual-Bin Recycling Receptacles & 2 Real Vallarta Talavera Street-Name Corner Monuments!
    for (const rx of [-11.2, 11.2]) {
      mbIron.addCylinder(rx - 0.22, 0.16, -0.35, 0.18, 0.19, 0.78, 12, colIron, { groundY: 0.16 });
      mbIron.addCylinder(rx + 0.22, 0.16, -0.35, 0.18, 0.19, 0.78, 12, colBrass, { groundY: 0.16 });
      mbIron.addBox(rx, 0.98, -0.35, 0.92, 0.05, 0.44, colIron, { groundY: 0.9 });
    }
    for (const sx of [-1, 1]) {
      const mx = sx * 16.3;
      mbWoodStone.addBox(mx, 0.72, 0.55, 0.64, 1.12, 0.32, colCanteraRosa, { groundY: 0.16 });
      mbWoodStone.addBox(mx, 0.96, 0.72, 0.52, 0.28, 0.04, colTravertine, { groundY: 0.8 });
      mbGlow.addBox(mx, 0.96, 0.74, 0.44, 0.08, 0.02, colOrange, { aoStrength: 0.04 });
    }

    partNodeMap.set("street_furniture_group", scene.addNode({ name: "street_furniture_group", mesh: grp.index }));
  }

  // =========================================================================
  // 3. vegetation_planters — 14 High-Detail Parametric-Lofted Jalisco Agave Rosettes,
  //    Cantera Planter Boxes, Primavera/Tabachin Sidewalk Trees & Bougainvillea!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("vegetation_planters");
    const mbPlanter = grp.addPrimitive(matCantera, "cantera_planters_and_tree_curbs");
    const mbAgave = grp.addPrimitive(matAgaveBotanical, "sculpted_jalisco_agave_rosettes");
    const mbTrees = grp.addPrimitive(matAgaveBotanical, "sidewalk_primavera_and_bugambilia");

    /**
     * Sculpted multi-whorl Jalisco Agave rosette using smooth 3D parametric lofted fleshy blades!
     */
    const addSculptedAgave = (cx, yBase, cz, scale = 1.0, variegated = false) => {
      // Central fibrous agave pina heart
      mbAgave.addSphere(cx, yBase + 0.16 * scale, cz, 0.15 * scale, 0.20 * scale, 0.15 * scale, 7, 10, colAgaveJade, {
        groundY: yBase,
      });

      const whorls = [
        { count: 8, pitchUp: 0.32, len: 0.74 * scale, width: 0.15 * scale, phase: 0.0 },
        { count: 7, pitchUp: 0.68, len: 0.66 * scale, width: 0.13 * scale, phase: 0.45 },
        { count: 5, pitchUp: 1.08, len: 0.54 * scale, width: 0.10 * scale, phase: 0.90 },
      ];

      for (const w of whorls) {
        for (let i = 0; i < w.count; i++) {
          const az = w.phase + (TAU * i) / w.count;
          const ca = Math.cos(az);
          const sa = Math.sin(az);
          const px = -sa;
          const pz = ca;

          addParametricLoft(mbAgave, 11, 6, (u, v) => {
            // Blade arches gracefully upward & outward with concave gutter channel & sharp terminal spine!
            const reach = w.len * u;
            const archLift = Math.sin(w.pitchUp) * reach + 0.12 * scale * Math.sin(u * Math.PI) - 0.08 * scale * u * u;
            const outDist = 0.08 * scale + Math.cos(w.pitchUp * 0.72) * reach;
            const halfW = w.width * Math.sin(Math.PI * clamp(0.12 + 0.88 * (1.0 - Math.pow(u, 1.35)), 0.02, 1.0));
            const s = (v - 0.5) * 2.0; // [-1..+1] across blade width
            const cup = (1.0 - s * s) * 0.028 * scale * (1.0 - u);

            const x = cx + ca * outDist + px * s * halfW;
            const z = cz + sa * outDist + pz * s * halfW;
            const y = Math.max(yBase + 0.01, yBase + 0.08 * scale + archLift - cup);

            let col = u < 0.25 ? colAgaveJade : mixRgba(colAgaveJade, colAgaveLight, u * 0.85);
            if (variegated && Math.abs(s) > 0.68 && u < 0.92) {
              col = colAgaveMargin;
            } else if (u > 0.92) {
              col = colParotaWood; // Dark terminal agave spine tip!
            }
            return { x, y, z, color: col };
          }, { groundY: yBase });
        }
      }
    };

    // 4 Sculpted Cantera Rosa Planter Boxes along Banqueta (X = -13.6, -3.7, +3.7, +12.6, Z = 0.72)
    for (let i = 0; i < 4; i++) {
      const px = [-13.6, -3.75, 3.75, 12.6][i];
      const pz = 0.72;
      mbPlanter.addBox(px, 0.42, pz, 1.85, 0.52, 0.86, colCanteraRosa, { groundY: 0.16 });
      mbPlanter.addCorniceProfile(px, 0.64, pz, 1.88, 0.08, null, colTravertine, {
        wrapRect: [1.85, 0.86],
        height: 0.10,
        groundY: 0.6,
      });
      mbPlanter.addBox(px, 0.67, pz, 1.66, 0.04, 0.68, colSoil, { groundY: 0.6 });
      addSculptedAgave(px - 0.44, 0.68, pz, 0.82, i % 2 === 0);
      addSculptedAgave(px + 0.46, 0.68, pz, 0.68, i % 2 === 1);
    }

    // 6 Monumental Agaves planted along the Real Vallarta Bullnose Camellon Median (Z = 5.55)
    for (let i = 0; i < 6; i++) {
      const ax = [-11.5, -5.6, -2.8, 2.8, 5.6, 11.5][i];
      addSculptedAgave(ax, 0.18, 5.55, 1.08, i % 2 === 0);
    }

    // 2 Off-Asphalt Tree Wells in Module 3 (X = -1.95, +1.95, Z = 0.55) + Lush Primavera Trees
    for (let i = 0; i < 2; i++) {
      const tx = i === 0 ? -1.95 : 1.95;
      const tz = 0.55;
      mbPlanter.addRing(tx, 0.158, tz, 0.54, 0.76, 0.14, 14, colCanteraDorado, { groundY: 0.16 });
      mbTrees.addTreeCluster(tx, 0.16, tz, 1, 0.0, 6.2, colTrunk, i === 0 ? colPrimavera : colAgaveLight, {
        seed: 5201 + i * 71,
        trunkSegs: 9,
        canopyLatSegs: 8,
        canopyLonSegs: 10,
        groundY: 0.16,
      });
    }

    // Cascading Warm Bougainvillea Clusters draping over the Garden Boundary Walls (Z = -2.35, Y = 2.8..3.4m)
    for (const bx of [-15.2, -12.2, -2.8, 2.8, 12.2, 15.2]) {
      for (let lobe = 0; lobe < 4; lobe++) {
        mbTrees.addSphere(
          bx - 0.45 + lobe * 0.30,
          2.92 + (lobe % 2) * 0.18,
          -2.18 + (lobe % 2) * 0.12,
          0.38,
          0.28,
          0.32,
          6,
          8,
          lobe % 3 === 0 ? colAgaveJade : colBougainvillea,
          { groundY: 2.5 }
        );
      }
    }

    partNodeMap.set("vegetation_planters", scene.addNode({ name: "vegetation_planters", mesh: grp.index }));
  }

  // =========================================================================
  // 4. architectural_accents — 3 Hero Real Vallarta Residential Portones & Garden Walls
  //    Anchored Solidly at Y = 0.160m Along Z = -2.4m (Zero Floating Parts!):
  //      1) West (-7.2): Modernist Parota-Wood & Dark-Bronze Automated Cochera Porton
  //      2) Center (0.0): Escuela Tapatia Pedestrian Zaguan Arch, Fountain Niche & Celosia Wall
  //      3) East (+7.2): Classic Wrought-Iron Double-Swing Herreria Tapatia Cochera Porton
  // =========================================================================
  {
    const grp = scene.createMeshGroup("architectural_accents");
    const mbMasonry = grp.addPrimitive(matCantera, "porton_piers_walls_fountain");
    const mbWoodTile = grp.addPrimitive(matParota, "parota_louvers_and_tile_hoods");
    const mbHerreria = grp.addPrimitive(matWroughtIron, "wrought_iron_scrollwork_gates");
    const mbSconces = grp.addPrimitive(matWarmGlow, "porton_sconces_and_soffits");

    const zWall = -2.40;

    // Flanking Outer Residence Garden Boundary Walls (X in [-17.0..-10.6] & [+10.6..+17.0]) with CFE meter pillar
    for (const sx of [-1, 1]) {
      const wx = sx * 13.8;
      mbMasonry.addBox(wx, 1.56, zWall, 6.4, 2.80, 0.36, colTravertine, { groundY: 0.16 });
      mbMasonry.addCorniceProfile(wx, 2.92, zWall + 0.18, 6.5, 0.18, null, colCanteraRosa, { height: 0.18, groundY: 2.8 });
      // Residential CFE / Water meter niche pillar
      mbMasonry.addBox(sx * 10.9, 1.16, zWall + 0.16, 0.62, 2.00, 0.36, colCanteraDorado, { groundY: 0.16 });
      mbHerreria.addCylinder(sx * 10.9, 1.42, zWall + 0.35, 0.11, 0.11, 0.06, 12, colSteelWarm, { groundY: 1.3 });
    }

    // ----- 1) WEST HERO PORTON (X = -7.2, span X in [-10.6, -3.8]): Modernist Parota & Bronze Automated Gate -----
    mbMasonry.addBox(-10.15, 1.90, zWall, 0.90, 3.48, 0.56, colTravertine, { groundY: 0.16 });
    mbMasonry.addBox(-4.25, 1.90, zWall, 0.90, 3.48, 0.56, colTravertine, { groundY: 0.16 });
    // Cantilevered architectural concrete canopy lintel + warm LED soffit bar
    mbMasonry.addBox(-7.20, 3.46, zWall + 0.52, 6.90, 0.36, 1.60, colTravertine, { groundY: 3.2 });
    mbSconces.addBox(-7.20, 3.27, zWall + 0.85, 5.40, 0.04, 0.10, colWarmOled, { aoStrength: 0.03, groundY: 3.2 });

    // Twin sliding Parota-wood horizontal louver gate leaves (22 slats per leaf + dark-bronze stiles)
    for (const leafX of [-8.45, -5.95]) {
      mbHerreria.addBox(leafX - 1.18, 1.66, zWall - 0.04, 0.09, 2.96, 0.09, colIron, { groundY: 0.16 });
      mbHerreria.addBox(leafX + 1.18, 1.66, zWall - 0.04, 0.09, 2.96, 0.09, colIron, { groundY: 0.16 });
      mbHerreria.addBox(leafX, 0.24, zWall - 0.04, 2.42, 0.12, 0.09, colIron, { groundY: 0.16 });
      mbHerreria.addBox(leafX, 3.08, zWall - 0.04, 2.42, 0.12, 0.09, colIron, { groundY: 2.9 });
      for (let s = 0; s < 20; s++) {
        const sy = 0.36 + s * 0.136;
        mbWoodTile.addBox(leafX, sy, zWall - 0.02, 2.28, 0.095, 0.045, s % 2 === 0 ? colParotaWood : colParotaLight, {
          groundY: 0.16,
        });
      }
    }
    // Stainless gooseneck vehicular intercom pedestal at X = -4.15, Z = -1.15
    mbHerreria.addTube([[-4.15, 0.16, -1.15], [-4.15, 1.12, -1.15], [-4.15, 1.24, -0.95]], 0.032, 8, colSteelWarm, {
      groundY: 0.16,
    });
    mbHerreria.addBox(-4.15, 1.24, -0.92, 0.18, 0.22, 0.08, colIron, { groundY: 1.1 });
    mbSconces.addBox(-4.25, 2.15, zWall + 0.30, 0.32, 0.14, 0.03, colWarmOled, { aoStrength: 0.03 });

    // ----- 2) CENTER HERO ZAGUAN & CELOSIA WALL (X in [-3.8, +3.8]): Escuela Tapatia Arch, Fountain & Lattice -----
    // Central semicircular cantera rosa pedestrian zaguan portal at X = 0.0
    mbMasonry.addArch(0.0, 0.16, zWall + 0.06, 2.35, 3.10, 0.52, 0.38, 16, colCanteraRosa, {
      spandrel: true,
      keystone: true,
      groundY: 0.16,
    });
    // Pitched terracotta barrel-tile coping roof crowning the central zaguan!
    mbWoodTile.addPitchedTileRoof(0.0, 3.38, zWall + 0.08, 3.10, 0.58, 1.25, colTejaRed, {
      ridgeAlong: "x",
      overhang: 0.24,
      tilePitch: 0.34,
      groundY: 3.3,
    });
    // Ornate wrought-iron pedestrian zaguan gate inside the arch
    for (let b = -5; b <= 5; b++) {
      const gx = b * 0.14;
      const gh = 2.15 + 0.48 * Math.sqrt(Math.max(0, 1 - (gx / 0.82) ** 2));
      mbHerreria.addCylinder(gx, 0.22, zWall + 0.04, 0.014, 0.014, gh, 6, colIron, { groundY: 0.16 });
    }
    mbHerreria.addBox(0.0, 1.25, zWall + 0.04, 1.56, 0.06, 0.05, colIron, { groundY: 1.0 });
    mbHerreria.addBox(0.0, 0.32, zWall + 0.04, 1.56, 0.28, 0.04, colIron, { groundY: 0.16 });

    // Flanking Ochre Stucco Garden Walls with Open Terracotta Breeze-Block Lattice (Celosia de Barro) & Wall Fountain!
    for (const sx of [-1, 1]) {
      const cxWall = sx * 2.48;
      mbMasonry.addBox(cxWall, 0.66, zWall, 2.55, 1.00, 0.34, colOchreWall, { groundY: 0.16 });
      mbMasonry.addBox(cxWall, 2.94, zWall, 2.55, 0.36, 0.38, colCanteraRosa, { groundY: 2.7 });
      // Geometric terracotta celosia screen grid (Y = 1.16..2.76m)
      for (let r = 0; r < 5; r++) {
        const cy = 1.22 + r * 0.32;
        mbWoodTile.addBox(cxWall, cy, zWall, 2.35, 0.045, 0.24, colCelosiaClay, { groundY: 1.1 });
      }
      for (let c = -3; c <= 3; c++) {
        mbWoodTile.addBox(cxWall + c * 0.34, 1.96, zWall, 0.045, 1.60, 0.24, colCelosiaClay, { groundY: 1.1 });
        for (let r = 0; r < 4; r++) {
          mbHerreria.addRing(cxWall + c * 0.34, 1.38 + r * 0.32, zWall, 0.08, 0.11, 0.04, 8, colCelosiaClay, {
            groundY: 1.2,
          });
        }
      }
    }
    // Carved cantera wall-fountain basin attached at X = -2.48, Z = -2.02
    mbMasonry.addLathe(-2.48, 0.16, zWall + 0.36, [
      [0.24, 0.0], [0.18, 0.42], [0.46, 0.56], [0.48, 0.72], [0.38, 0.72], [0.36, 0.58], [0.0, 0.58],
    ], 14, colCanteraRosa, { groundY: 0.16 });

    // ----- 3) EAST HERO PORTON (X = +7.2, span X in [+3.8, +10.6]): Classic Wrought-Iron Scrollwork Porton -----
    for (const px of [4.25, 10.15]) {
      mbMasonry.addBox(px, 1.88, zWall, 0.88, 3.44, 0.62, colCanteraDorado, { groundY: 0.16 });
      mbMasonry.addCorniceProfile(px, 3.52, zWall, 0.96, 0.16, null, colCanteraRosa, {
        wrapRect: [0.92, 0.66],
        height: 0.18,
        groundY: 3.4,
      });
      // Classical carved stone urn finial + wrought-iron amber carriage lantern on each pier!
      mbMasonry.addLathe(px, 3.70, zWall, [
        [0.22, 0.0], [0.14, 0.14], [0.28, 0.32], [0.22, 0.48], [0.10, 0.56], [0.0, 0.64],
      ], 14, colCanteraRosa, { groundY: 3.7 });
      mbHerreria.addTube([[px, 2.35, zWall + 0.32], [px, 2.52, zWall + 0.58]], 0.024, 6, colIron, { groundY: 2.3 });
      mbSconces.addLathe(px, 2.24, zWall + 0.58, [
        [0.04, 0.0], [0.13, 0.12], [0.11, 0.28], [0.03, 0.34],
      ], 8, colWarmOled, { aoStrength: 0.03, groundY: 2.2 });
    }

    // Arched double-leaf Herreria Tapatia wrought-iron vehicular gate (X in [4.72, 9.68])
    const nPickets = 26;
    for (let i = 0; i <= nPickets; i++) {
      const t = i / nPickets;
      const gx = 4.74 + 4.92 * t;
      const archCrown = 2.65 + 0.55 * Math.sin(t * Math.PI);
      mbHerreria.addCylinder(gx, 0.24, zWall, 0.016, 0.016, archCrown, 6, colIron, { groundY: 0.16 });
      // Gilded spearhead finial at top of every picket!
      mbHerreria.addCylinder(gx, 0.24 + archCrown, zWall, 0.026, 0.002, 0.11, 6, colBrass, { groundY: 2.8 });
    }
    // Sweeping upper arched top rail + lock rail + decorative scrollwork rings + hammered kick-plates
    const topArchPts = [];
    for (let k = 0; k <= 20; k++) {
      const t = k / 20;
      topArchPts.push([4.72 + 4.96 * t, 2.86 + 0.55 * Math.sin(t * Math.PI), zWall]);
    }
    mbHerreria.addTube(topArchPts, 0.030, 7, colIron, { groundY: 2.8 });
    mbHerreria.addBox(7.20, 1.38, zWall, 4.96, 0.07, 0.06, colIron, { groundY: 1.3 });
    mbHerreria.addBox(7.20, 1.12, zWall, 4.96, 0.06, 0.06, colIron, { groundY: 1.1 });
    mbHerreria.addBox(5.94, 0.44, zWall, 2.40, 0.42, 0.04, colIron, { groundY: 0.16 });
    mbHerreria.addBox(8.46, 0.44, zWall, 2.40, 0.42, 0.04, colIron, { groundY: 0.16 });
    for (let s = 0; s < 10; s++) {
      const sxRing = 4.96 + s * 0.495;
      const ringPts = [];
      for (let a = 0; a <= 12; a++) {
        const ang = (TAU * a) / 12;
        ringPts.push([sxRing + 0.11 * Math.cos(ang), 1.25 + 0.11 * Math.sin(ang), zWall]);
      }
      mbHerreria.addTube(ringPts, 0.012, 5, colBrass, { groundY: 1.1 });
    }

    partNodeMap.set("architectural_accents", scene.addNode({ name: "architectural_accents", mesh: grp.index }));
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

buildRealVallartaPackP52();
