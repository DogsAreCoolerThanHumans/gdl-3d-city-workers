#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C100
 * Ciudad Granja Corredor Calzada Central Norte (Zapopan, Jalisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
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
const SHARD_ID = "C100";
const BUILDER_NAME = "build_C100.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calzada Central";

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

function addSlopeQuad(mb, p0, p1, p2, p3, rgba, opts = {}) {
  mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
}

function buildC100() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C100_Ciudad_Granja_Calzada_Central_Norte");

  // Warm Zero-Blue Ciudad Granja PBR Materials
  const matAsphaltCobble = scene.addMaterial("Asfalto_Y_Empedrado_Calzada_Central", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcreteCantera = scene.addMaterial("Concreto_Banqueta_Y_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matMasonry = scene.addMaterial("Fachadas_Ciudad_Granja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracottaWood = scene.addMaterial("Teja_Parota_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.58,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Bronce_Aluminio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.28,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Residencial", {
    baseColorFactor: [0.36, 0.29, 0.22, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Y_Tactil_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.54, 0.12],
    doubleSided: true,
  });
  const matJadeSign = scene.addMaterial("Senaletica_Verde_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.42,
  });

  // Palette from WORK_QUEUE.json + complementary Zero-Blue warm tones
  const colCream = hexToLinear("#E8DEC8");
  const colSandstone = hexToLinear("#D6C5AA");
  const colTerracotta = hexToLinear("#B86B43");
  const colElastomeric = hexToLinear("#F2EFE9");
  const colSlate = hexToLinear("#4A4845");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");

  const colAsphalt = hexToLinear("#302C29");
  const colCobbleDark = hexToLinear("#56483E");
  const colCobbleWarm = hexToLinear("#715E51");
  const colConcrete = hexToLinear("#DDD3C2");
  const colCurbStone = hexToLinear("#B8AC99");
  const colIronDark = hexToLinear("#262320");
  const colBronze = hexToLinear("#A27345");
  const colParota = hexToLinear("#6C4226");
  const colParotaLight = hexToLinear("#965E39");
  const colTileClay = hexToLinear("#A84C2C");
  const colTactileYellow = hexToLinear("#FFB74D");
  const colTactileAmber = hexToLinear("#F2921D");
  const colWarmLamp = hexToLinear("#FFD180");
  const colSoil = hexToLinear("#4A3728");

  // Warm-magenta Jacaranda (R >= B so strictly Zero-Blue OLED compliant!) & Golden Primavera
  const colJacaranda = hexToLinear("#8E5B84");
  const colJacarandaLight = hexToLinear("#A66F98");
  const colPrimavera = hexToLinear("#EFA828");
  const colPrimaveraLight = hexToLinear("#F4C14A");
  const colFoliage = hexToLinear("#3F7A54");
  const colTrunk = hexToLinear("#543A28");

  // Spatial Plan (68m X x 18m Y x 92m Z exact footprint):
  //   X in [-34.0, +34.0] (68.0 m)
  //   Z in [-46.0, +46.0] (92.0 m)
  //   Central Calzada Central carriageway: Z in [-8.5, +8.5] (17.0 m), camellon median Z in [-1.1, +1.1]
  //   Cross streets: X in [-34.0, -30.0] and [+30.0, +34.0]
  //   Rear service streets: Z in [-46.0, -43.5] and [+43.5, +46.0]
  //   North Block Banqueta: X in [-30.0, +30.0], Z in [-43.5, -8.5] (0.160 m raised)
  //   North Block Buildings: X in [-26.5, +26.5], Z in [-41.0, -14.0] (main facade +Z at Z = -14.0!)
  //   South Block Banqueta: X in [-30.0, +30.0], Z in [+8.5, +43.5] (0.160 m raised)
  //   South Block Buildings: X in [-26.5, +26.5], Z in [+14.0, +41.0] (main facade -Z at Z = +14.0!)
  //   entrance_main: localX = 0.0, localZ = -14.0, side = "+Z", width = 3.40m, height = 3.80m, hollowDepth = 6.20m

  const BANQ_Y = 0.16;
  const ENT_HALF_W = 1.70;
  const ENT_TOP_Y = 3.96;
  const ENT_Z = -14.0;
  const ENT_DEPTH = 6.20;

  const nodeMap = new Map();

  const northVolumes = [
    { x0: -26.5, x1: -16.2, z0: -40.5, z1: -14.0, h: 10.4, floors: 3, col: colTerracotta, trim: colSandstone, whiteRoof: false, pitchRoof: true },
    { x0: -16.2, x1: -7.6, z0: -41.0, z1: -14.0, h: 13.4, floors: 4, col: colCream, trim: colParota, whiteRoof: true, pitchRoof: false },
    { x0: -7.6, x1: 7.6, z0: -41.0, z1: -14.0, h: 15.8, floors: 5, col: colElastomeric, trim: colSlate, whiteRoof: true, pitchRoof: false, isHero: true },
    { x0: 7.6, x1: 17.2, z0: -40.5, z1: -14.0, h: 13.0, floors: 4, col: colSandstone, trim: colCream, whiteRoof: true, pitchRoof: false, hasArcade: true },
    { x0: 17.2, x1: 26.5, z0: -39.5, z1: -14.0, h: 7.8, floors: 2, col: colCream, trim: colTerracotta, whiteRoof: false, pitchRoof: true },
  ];

  const southVolumes = [
    { x0: -26.5, x1: -17.0, z0: 14.0, z1: 39.8, h: 8.2, floors: 2, col: colCream, trim: colTerracotta, whiteRoof: false, pitchRoof: true, hasArcade: true },
    { x0: -17.0, x1: -7.4, z0: 14.0, z1: 40.8, h: 10.8, floors: 3, col: colTerracotta, trim: colSandstone, whiteRoof: false, pitchRoof: false },
    { x0: -7.4, x1: 7.4, z0: 14.0, z1: 41.0, h: 16.0, floors: 5, col: colElastomeric, trim: colSlate, whiteRoof: true, pitchRoof: false, isHero: true },
    { x0: 7.4, x1: 16.8, z0: 14.0, z1: 40.5, h: 13.6, floors: 4, col: colSandstone, trim: colCream, whiteRoof: true, pitchRoof: false },
    { x0: 16.8, x1: 26.5, z0: 14.0, z1: 40.0, h: 10.2, floors: 3, col: colCream, trim: colTerracotta, whiteRoof: false, pitchRoof: true },
  ];

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Roadbed Y=0.000 + 0.16m Banquetas + Beveled Curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphaltCobble, "calzada_central_roadbed");
    const poolWalk = createPrimPool(grp, matConcreteCantera, "banqueta_016m_curbs");
    const poolMark = createPrimPool(grp, matWarmOled, "lane_amber_stripes");
    const poolIron = createPrimPool(grp, matMetal, "manhole_covers");

    // Full 68x92m base roadbed slab strictly anchored at Y = 0.0000
    poolRoad.get(64).addBox(0.0, 0.006, 0.0, 68.0, 0.012, 92.0, colAsphalt, { groundY: 0.0 });

    // Crowned Calzada Central Asphalt Lanes (Northbound/Westbound Z:-8.5..-1.1, Eastbound Z:+1.1..+8.5)
    for (const [zStart, zEnd] of [[-8.5, -1.1], [1.1, 8.5]]) {
      addParametricPatch(
        poolRoad,
        68,
        10,
        (u, v) => {
          const x = -34.0 + u * 68.0;
          const z = zStart + v * (zEnd - zStart);
          const crown = 0.018 * Math.sin(v * Math.PI);
          return [x, 0.012 + crown, z];
        },
        (_u, v) => (v < 0.10 || v > 0.90 ? colCobbleDark : colAsphalt),
        { groundY: 0.0, flip: true, uvScaleU: 34, uvScaleV: 3.7 }
      );
    }

    // Cobblestone shoulders on -X / +X cross streets
    for (const [xStart, xEnd] of [[-34.0, -30.0], [30.0, 34.0]]) {
      addParametricPatch(
        poolRoad,
        8,
        46,
        (u, v) => {
          const x = xStart + u * (xEnd - xStart);
          const z = -46.0 + v * 92.0;
          const pillow = 0.012 * Math.abs(Math.sin(u * Math.PI * 4) * Math.sin(v * Math.PI * 46));
          return [x, 0.012 + pillow, z];
        },
        (u, v) => ((Math.floor(u * 4) + Math.floor(v * 46)) % 2 === 0 ? colCobbleDark : colCobbleWarm),
        { groundY: 0.0, flip: true, uvScaleU: 2, uvScaleV: 46 }
      );
    }

    // Zebra Crosswalks at X = -23.5, X = 0.0, X = +23.5 across Calzada Central
    const mbMk = poolWalk.get(3000);
    for (const cx of [-23.5, 0.0, 23.5]) {
      for (let z = -7.8; z <= 7.8; z += 1.04) {
        if (Math.abs(z) < 1.25) continue;
        mbMk.addBox(cx, 0.026, z, 2.8, 0.012, 0.48, colElastomeric, { groundY: 0.0, aoStrength: 0.1 });
      }
    }
    // Crosswalk bars across -X/+X cross streets
    for (const cx of [-32.0, 32.0]) {
      for (const cz of [-10.5, 10.5]) {
        for (let k = -2; k <= 2; k++) {
          mbMk.addBox(cx + k * 0.68, 0.025, cz, 0.34, 0.011, 2.2, colElastomeric, { groundY: 0.0, aoStrength: 0.1 });
        }
      }
    }

    // Dashed Warm-Amber Center Lane Dividers
    const mbAm = poolMark.get(1500);
    for (const lz of [-4.8, 4.8]) {
      for (let lx = -28.0; lx <= 28.0; lx += 5.0) {
        if (Math.abs(lx) < 2.2 || Math.abs(Math.abs(lx) - 23.5) < 2.2) continue;
        mbAm.addBox(lx, 0.032, lz, 2.2, 0.008, 0.14, colTactileYellow, { groundY: 0.0, aoStrength: 0.04 });
      }
    }

    // Cast-iron Utility Manholes on roadway
    const mbMh = poolIron.get(600);
    for (const [mx, mz] of [[-12.0, -5.0], [12.0, -4.6], [-14.0, 4.9], [14.0, 4.7], [0.0, 6.2]]) {
      mbMh.addCylinder(mx, 0.018, mz, 0.42, 0.40, 0.018, 16, colIronDark, { groundY: 0.0 });
    }

    // Central Camellon Median Segments (Z in [-1.1, +1.1]), broken cleanly at crosswalks X = -23.5, 0.0, +23.5
    const medianSegs = [[-29.5, -25.4], [-21.6, -2.0], [2.0, 21.6], [25.4, 29.5]];
    for (const [mx0, mx1] of medianSegs) {
      const mlen = mx1 - mx0;
      const mcx = (mx0 + mx1) * 0.5;
      mbMk.addBox(mcx, 0.08, 0.0, mlen, 0.16, 2.04, colConcrete, { groundY: 0.0 });
      mbMk.addBox(mcx, 0.168, 0.0, mlen - 0.12, 0.016, 1.88, colCobbleWarm, { groundY: 0.12 });
      // Beveled median curb edges
      mbMk.addBox(mcx, 0.075, -1.06, mlen, 0.15, 0.14, colCurbStone, { groundY: 0.0 });
      mbMk.addBox(mcx, 0.075, 1.06, mlen, 0.15, 0.14, colCurbStone, { groundY: 0.0 });
    }

    // North & South Continuous 0.160m Banquetas (recessed only at corner ramps & driveway aprons!)
    const isCornerCut = (x, z) => {
      if (Math.abs(x) >= 27.6 && (Math.abs(Math.abs(z) - 8.5) <= 2.4 || Math.abs(Math.abs(z) - 43.5) <= 2.2)) {
        return true;
      }
      return false;
    };
    const isDrivewayCut = (x, z) => {
      const onFront = (z <= -8.5 && z >= -11.4) || (z >= 8.5 && z <= 11.4);
      if (onFront && (Math.abs(x + 19.5) <= 2.1 || Math.abs(x - 19.5) <= 2.1)) return true;
      const onRear = (z <= -41.2 && z >= -43.5) || (z >= 41.2 && z <= 43.5);
      if (onRear && Math.abs(x) <= 2.3) return true;
      return false;
    };

    const buildBanquetaSlab = (x0, x1, z0, z1, isNorth) => {
      const nx = 48;
      const nz = 24;
      addParametricPatch(
        poolWalk,
        nx,
        nz,
        (u, v) => {
          const x = x0 + u * (x1 - x0);
          const z = z0 + v * (z1 - z0);
          let y = BANQ_Y;
          if (Math.abs(x) > 27.6 && Math.abs(z - (isNorth ? -8.5 : 8.5)) < 2.2) {
            y = 0.055;
          } else if (isCornerCut(x, z) || isDrivewayCut(x, z)) {
            y = 0.055;
          } else {
            // Subtle sidewalk paving expansion-joint bevels
            const jx = Math.abs(Math.sin((x + 30) * Math.PI * 0.5)) < 0.05 ? -0.004 : 0;
            const jz = Math.abs(Math.sin((z + 45) * Math.PI * 0.5)) < 0.05 ? -0.004 : 0;
            y = BANQ_Y + jx + jz;
          }
          return [x, y, z];
        },
        (_u, _v, p) => {
          if (p[1] < 0.14) return colCurbStone;
          const tileCheck = (Math.floor((p[0] + 40) * 0.5) + Math.floor((p[2] + 50) * 0.5)) % 2;
          return tileCheck === 0 ? colConcrete : shadeColor(colSandstone, 0.96);
        },
        {
          groundY: 0.0,
          flip: true,
          uvScaleU: (x1 - x0) * 0.5,
          uvScaleV: (z1 - z0) * 0.5,
          skipCell: (uMid, vMid) => {
            const x = x0 + uMid * (x1 - x0);
            const z = z0 + vMid * (z1 - z0);
            return isCornerCut(x, z) || isDrivewayCut(x, z);
          },
        }
      );
    };

    buildBanquetaSlab(-30.0, 30.0, -43.5, -8.5, true);
    buildBanquetaSlab(-30.0, 30.0, 8.5, 43.5, false);

    // Beveled Curbstones along all 4 sides of North and South blocks (skipping ramps & driveways!)
    const addSegmentedCurbX = (zEdge, dirOut, isRear) => {
      const spans = isRear
        ? [[-27.6, -2.3], [2.3, 27.6]]
        : [[-27.6, -21.6], [-17.4, 17.4], [21.6, 27.6]];
      for (const [xa, xb] of spans) {
        const len = xb - xa;
        const cx = (xa + xb) * 0.5;
        // Vertical curb face + chamfered top edge
        mbMk.addBox(cx, 0.072, zEdge - dirOut * 0.12, len, 0.144, 0.24, colCurbStone, { groundY: 0.0 });
        mbMk.addBox(cx, 0.151, zEdge - dirOut * 0.16, len, 0.018, 0.18, shadeColor(colConcrete, 1.03), { groundY: 0.0 });
        const p0 = [xa, 0.160, zEdge - dirOut * 0.10];
        const p1 = [xb, 0.160, zEdge - dirOut * 0.10];
        const p2 = [xb, 0.142, zEdge];
        const p3 = [xa, 0.142, zEdge];
        if (dirOut > 0) {
          addSlopeQuad(mbMk, p0, p3, p2, p1, colCurbStone, { groundY: 0.0 });
        } else {
          addSlopeQuad(mbMk, p0, p1, p2, p3, colCurbStone, { groundY: 0.0 });
        }
      }
    };

    addSegmentedCurbX(-8.5, 1, false);
    addSegmentedCurbX(-43.5, -1, true);
    addSegmentedCurbX(8.5, -1, false);
    addSegmentedCurbX(43.5, 1, true);

    // Side Curbs along X = ±30.0
    for (const sx of [-1, 1]) {
      for (const [za, zb] of [[-41.3, -10.9], [10.9, 41.3]]) {
        const len = zb - za;
        const cz = (za + zb) * 0.5;
        mbMk.addBox(sx * 29.88, 0.072, cz, 0.24, 0.144, len, colCurbStone, { groundY: 0.0 });
        mbMk.addBox(sx * 29.84, 0.151, cz, 0.18, 0.018, len, shadeColor(colConcrete, 1.03), { groundY: 0.0 });
      }
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 Block-Corner ADA Ramps + 4 Median Refuge Cuts + Tactile Domes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matConcreteCantera, "ada_ramp_concrete");
    const poolTact = createPrimPool(grp, matWarmOled, "ada_tactile_yellow_pads");

    const mbC = poolConc.get(3000);
    const mbT = poolTact.get(16000);

    const buildCornerRamp = (cx, cz, sx, sz) => {
      // Corner ramp pad sloping smoothly from inner sidewalk (Y=0.16) to street corner (Y=0.016)
      const xIn = cx - sx * 1.45;
      const xOut = cx + sx * 0.95;
      const zIn = cz - sz * 1.45;
      const zOut = cz + sz * 0.95;

      // Underlying concrete skirt so no gap exists from any angle
      mbC.addBox(cx - sx * 0.25, 0.045, cz - sz * 0.25, 2.40, 0.09, 2.40, colCurbStone, { groundY: 0.0 });

      const vIn = [xIn, 0.160, zIn];
      const vIX = [xOut, 0.022, zIn];
      const vIZ = [xIn, 0.022, zOut];
      const vOut = [xOut, 0.016, zOut];
      if (sx * sz > 0) {
        addSlopeQuad(mbC, vIn, vIZ, vOut, vIX, colConcrete, { groundY: 0.0 });
      } else {
        addSlopeQuad(mbC, vIn, vIX, vOut, vIZ, colConcrete, { groundY: 0.0 });
      }

      // Flared wing curbs bounding the ramp
      mbC.addBox(cx - sx * 1.42, 0.10, cz - sz * 0.25, 0.16, 0.13, 2.38, colCurbStone, { groundY: 0.0 });
      mbC.addBox(cx - sx * 0.25, 0.10, cz - sz * 1.42, 2.38, 0.13, 0.16, colCurbStone, { groundY: 0.0 });

      // High-visibility warm yellow/amber tactile warning dome plate (zero blue!)
      const padX = cx + sx * 0.08;
      const padZ = cz + sz * 0.08;
      mbT.addBox(padX, 0.092, padZ, 1.38, 0.022, 1.38, colTactileYellow, { groundY: 0.0, aoStrength: 0.05 });
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          mbT.addCylinder(
            padX + ix * 0.24,
            0.103,
            padZ + iz * 0.24,
            0.036,
            0.022,
            0.018,
            8,
            colTactileAmber,
            { groundY: 0.08, capBottom: false, aoStrength: 0.04 }
          );
        }
      }
    };

    // 4 North Block Corners & 4 South Block Corners
    for (const sx of [-1, 1]) {
      buildCornerRamp(sx * 29.0, -9.55, sx, 1);
      buildCornerRamp(sx * 29.0, -42.45, sx, -1);
      buildCornerRamp(sx * 29.0, 9.55, sx, -1);
      buildCornerRamp(sx * 29.0, 42.45, sx, 1);
    }

    // Pedestrian Refuge Tactile Pads at all 3 Calzada Central Crosswalks (X = -23.5, 0.0, +23.5)
    for (const cx of [-23.5, 0.0, 23.5]) {
      for (const rz of [-9.05, 9.05]) {
        mbC.addBox(cx, 0.08, rz, 2.75, 0.16, 1.15, colConcrete, { groundY: 0.0 });
        mbT.addBox(cx, 0.166, rz, 2.20, 0.014, 0.65, colTactileYellow, { groundY: 0.12, aoStrength: 0.04 });
        for (let ix = -4; ix <= 4; ix++) {
          for (const iz of [-0.16, 0.16]) {
            mbT.addCylinder(cx + ix * 0.23, 0.173, rz + iz, 0.032, 0.020, 0.014, 6, colTactileAmber, {
              groundY: 0.14,
              capBottom: false,
              aoStrength: 0.03,
            });
          }
        }
      }
      // Median Refuge Tactile Strip
      mbC.addBox(cx, 0.014, 0.0, 3.80, 0.028, 2.04, colConcrete, { groundY: 0.0 });
      mbT.addBox(cx - 1.55, 0.032, 0.0, 0.48, 0.012, 1.65, colTactileYellow, { groundY: 0.0, aoStrength: 0.04 });
      mbT.addBox(cx + 1.55, 0.032, 0.0, 0.48, 0.012, 1.65, colTactileYellow, { groundY: 0.0, aoStrength: 0.04 });
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (4 Front Cocheras + 2 Rear Service Aprons + Steel Trench Drains)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matConcreteCantera, "driveway_aprons_concrete");
    const poolIron = createPrimPool(grp, matMetal, "driveway_trench_drains_bollards");

    const mbC = poolConc.get(3500);
    const mbI = poolIron.get(3500);

    const buildApron = (cx, zCurb, dirIntoBlock, width) => {
      const zIn = zCurb + dirIntoBlock * 2.90;
      const hw = width * 0.5;

      // Sloped concrete ramp from street (Y=0.02) up to sidewalk/lot threshold (Y=0.155)
      mbC.addBox(cx, 0.032, zCurb + dirIntoBlock * 1.45, width, 0.064, 2.90, colCurbStone, { groundY: 0.0 });
      const p0 = [cx - hw, 0.024, zCurb];
      const p1 = [cx + hw, 0.024, zCurb];
      const p2 = [cx + hw, 0.156, zIn];
      const p3 = [cx - hw, 0.156, zIn];
      if (dirIntoBlock > 0) {
        addSlopeQuad(mbC, p0, p3, p2, p1, colConcrete, { groundY: 0.0 });
      } else {
        addSlopeQuad(mbC, p0, p1, p2, p3, colConcrete, { groundY: 0.0 });
      }

      // Flared cheek wings connecting sloped apron back to 0.16m sidewalk level
      for (const sx of [-1, 1]) {
        const wx = cx + sx * (hw + 0.35);
        mbC.addBox(wx, 0.08, zCurb + dirIntoBlock * 1.45, 0.70, 0.16, 2.90, colCurbStone, { groundY: 0.0 });
        mbI.addCylinder(cx + sx * (hw + 0.45), 0.16, zCurb + dirIntoBlock * 0.55, 0.085, 0.075, 0.76, 12, colBronze, {
          groundY: 0.16,
        });
      }

      // Ribbed concrete traction grooves across ramp
      for (let t = 0.25; t <= 0.85; t += 0.15) {
        const gz = zCurb + dirIntoBlock * (t * 2.90);
        const gy = 0.024 + t * 0.132;
        mbC.addBox(cx, gy + 0.004, gz, width - 0.3, 0.012, 0.07, shadeColor(colSlate, 1.05), { groundY: 0.0 });
      }

      // Flush steel trench drainage grate at rear threshold of apron
      const drainZ = zIn - dirIntoBlock * 0.28;
      const nSlats = 9;
      for (let k = 0; k < nSlats; k++) {
        const sx = cx - hw + 0.26 + (k / (nSlats - 1)) * (width - 0.52);
        mbI.addBox(sx, 0.152, drainZ, 0.18, 0.020, 0.32, colIronDark, { groundY: 0.14 });
      }
    };

    // 2 North Calzada Central driveways, 2 South Calzada Central driveways, 2 Rear service driveways
    buildApron(-19.5, -8.5, -1, 4.2);
    buildApron(19.5, -8.5, -1, 4.2);
    buildApron(-19.5, 8.5, 1, 4.2);
    buildApron(19.5, 8.5, 1, 4.2);
    buildApron(0.0, -43.5, 1, 4.6);
    buildApron(0.0, 43.5, -1, 4.6);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (20 Strictly Off-Asphalt Pits w/ Jacaranda & Primavera)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolWell = createPrimPool(grp, matConcreteCantera, "treepit_stone_curbs");
    const poolGrate = createPrimPool(grp, matMetal, "treepit_bronze_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "jacaranda_primavera_canopies");

    // Strictly inside raised banquetas & raised camellon planter islands (ZERO trees on asphalt!)
    const pits = [
      // North banqueta (Z = -10.55) — clear of X=0 entrance_main, X=±19.5 driveways, X=±23.5 crosswalks
      [-26.2, -10.55, 0.16, "primavera"],
      [-13.5, -10.55, 0.16, "jacaranda"],
      [-6.8, -10.55, 0.16, "primavera"],
      [6.8, -10.55, 0.16, "jacaranda"],
      [13.5, -10.55, 0.16, "primavera"],
      [26.2, -10.55, 0.16, "jacaranda"],
      // South banqueta (Z = +10.55)
      [-26.2, 10.55, 0.16, "jacaranda"],
      [-13.5, 10.55, 0.16, "primavera"],
      [-6.8, 10.55, 0.16, "jacaranda"],
      [6.8, 10.55, 0.16, "primavera"],
      [13.5, 10.55, 0.16, "jacaranda"],
      [26.2, 10.55, 0.16, "primavera"],
      // Side banquetas (X = ±28.25)
      [-28.25, -24.5, 0.16, "ficus"],
      [28.25, -24.5, 0.16, "jacaranda"],
      [-28.25, 24.5, 0.16, "primavera"],
      [28.25, 24.5, 0.16, "ficus"],
      // Raised Central Camellon Planter Islands (Z = 0.0, sitting inside curbed median strip!)
      [-15.0, 0.0, 0.16, "jacaranda"],
      [-7.2, 0.0, 0.16, "primavera"],
      [7.2, 0.0, 0.16, "jacaranda"],
      [15.0, 0.0, 0.16, "primavera"],
    ];

    for (let i = 0; i < pits.length; i++) {
      const [tx, tz, baseY, kind] = pits[i];
      const isMedian = Math.abs(tz) < 0.1;
      const rOut = isMedian ? 0.88 : 1.05;
      const rIn = rOut - 0.22;

      // Stone tree-pit coping curb ring + recessed soil disc + cast-bronze ventilated tree grate
      poolWell.get(512).addRing(tx, baseY, tz, rIn, rOut, 0.22, 16, colSandstone, { groundY: baseY });
      poolWell.get(256).addCylinder(tx, baseY, tz, rIn, rIn, 0.08, 12, colSoil, { groundY: baseY, capBottom: false });
      poolGrate.get(512).addRing(tx, baseY + 0.085, tz, 0.34, rIn - 0.02, 0.02, 16, colBronze, { groundY: baseY });

      const foliage =
        kind === "jacaranda"
          ? i % 2 === 0
            ? colJacaranda
            : colJacarandaLight
          : kind === "primavera"
            ? i % 2 === 0
              ? colPrimavera
              : colPrimaveraLight
            : colFoliage;

      poolTrees.get(3200).addTreeCluster(
        tx,
        baseY + 0.06,
        tz,
        1,
        0.0,
        isMedian ? 7.6 + (i % 2) * 0.9 : 8.2 + (i % 3) * 0.85,
        colTrunk,
        foliage,
        {
          seed: 1001 + i * 57,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: baseY,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // =========================================================================
  // 5. entrance_main (True Hollow Walkable Portal on +Z North Facade at X=0, Z=-14.0, depth=6.2m)
  //    Clear walkable opening: X in [-1.70, +1.70] (3.40m >= 2.8m) x Y in [0.16, 3.96] (3.80m >= 3.4m)
  //    Hollow walkable lobby vestibule: X in [-5.2, +5.2], Z in [-20.2, -14.0] (6.20m >= 4.8m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcreteCantera, "entrance_main_stone");
    const poolWood = createPrimPool(grp, matTerracottaWood, "entrance_main_parota");
    const poolMetal = createPrimPool(grp, matMetal, "entrance_main_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "entrance_main_open_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "entrance_main_amber_lighting");

    const mbS = poolStone.get(6000);
    const mbW = poolWood.get(5000);
    const mbM = poolMetal.get(5000);
    const mbG = poolGlass.get(1500);
    const mbO = poolGlow.get(4000);

    // Threshold paving inlay leading straight from banqueta across Z = -14.0
    mbS.addBox(0.0, 0.163, ENT_Z + 0.55, 4.40, 0.014, 1.30, colSandstone, { groundY: 0.16 });

    // Sculpted flanking jambs & fluted cantera pilasters (STRICTLY outside X in [-1.70, +1.70]!)
    for (const sx of [-1, 1]) {
      mbS.addBox(sx * 1.86, 2.08, ENT_Z - 0.14, 0.30, 3.84, 0.68, colCream, { groundY: 0.16 });
      mbS.addCylinder(sx * 2.18, 0.16, ENT_Z + 0.34, 0.28, 0.25, 3.86, 18, colSandstone, {
        flutes: 10,
        fluteDepth: 0.08,
        rings: 3,
        groundY: 0.16,
      });
      mbS.addBox(sx * 2.18, 0.30, ENT_Z + 0.34, 0.66, 0.28, 0.66, colSlate, { groundY: 0.16 });
      mbS.addBox(sx * 2.18, 4.02, ENT_Z + 0.34, 0.66, 0.20, 0.66, colSandstone, { groundY: 3.9 });

      // Swung-open bronze & glass pivot doors parked flush against inner side jambs (walkway completely open!)
      const dx = sx * 1.62;
      mbG.addBox(dx, 1.98, ENT_Z - 0.85, 0.05, 3.58, 1.48, colWarmLamp, { groundY: 0.16 });
      mbM.addBox(dx, 1.98, ENT_Z - 1.60, 0.08, 3.62, 0.08, colBronze, { groundY: 0.16 });
      mbM.addCylinder(dx - sx * 0.08, 1.15, ENT_Z - 1.32, 0.02, 0.02, 1.40, 8, colBronze, { groundY: 1.0 });
    }

    // Cantilevered Marquee Canopy strictly ABOVE Y = 3.98m!
    mbM.addBox(0.0, 4.22, ENT_Z + 1.02, 5.80, 0.36, 2.35, colIronDark, { groundY: 3.98 });
    mbW.addBox(0.0, 4.46, ENT_Z + 1.02, 5.96, 0.14, 2.48, colParota, { groundY: 4.2 });
    for (let i = -11; i <= 11; i++) {
      mbW.addBox(i * 0.24, 4.02, ENT_Z + 1.02, 0.10, 0.06, 2.18, colParotaLight, { groundY: 3.98 });
    }
    // Warm #FF6B00 glowing address fascia on marquee front
    mbM.addBox(0.0, 4.74, ENT_Z + 2.18, 4.20, 0.42, 0.10, colIronDark, { groundY: 4.5 });
    mbO.addBox(0.0, 4.74, ENT_Z + 2.25, 3.88, 0.24, 0.03, colOrange, { groundY: 4.5, aoStrength: 0.02 });

    // Hollow Walkable 6.20m-Deep Lobby Vestibule (X in [-5.2, +5.2], Z in [-20.2, -14.0])
    const zBack = ENT_Z - ENT_DEPTH;
    addParametricPatch(
      poolStone,
      16,
      12,
      (u, v) => [-5.2 + u * 10.4, 0.162, zBack + v * ENT_DEPTH],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 6)) % 2 === 0 ? colElastomeric : colSandstone),
      { groundY: 0.16, flip: true, uvScaleU: 5.2, uvScaleV: 3.1 }
    );
    // Ribbed Parota Acoustic Vestibule Ceiling (Y = 4.18..4.36)
    addParametricPatch(
      poolWood,
      20,
      8,
      (u, v) => [-5.2 + u * 10.4, 4.22 + 0.14 * Math.sin(u * Math.PI * 10), zBack + v * ENT_DEPTH],
      colParotaLight,
      { groundY: 4.0, uvScaleU: 5, uvScaleV: 3 }
    );
    // Side walls (West X=-5.2, East X=+5.2) & Rear Wall (Z=-20.2)
    mbS.addBox(-5.11, 2.24, ENT_Z - ENT_DEPTH * 0.5, 0.18, 4.16, ENT_DEPTH, colCream, { groundY: 0.16 });
    mbS.addBox(5.11, 2.24, ENT_Z - ENT_DEPTH * 0.5, 0.18, 4.16, ENT_DEPTH, colCream, { groundY: 0.16 });
    mbW.addBox(0.0, 2.24, zBack + 0.09, 10.4, 4.16, 0.18, colParota, { groundY: 0.16 });

    // Concierge Desk (West X=-3.4) & Waiting Bench (East X=+3.5) — central 3.4m corridor completely clear!
    mbS.addCylinder(-3.4, 0.16, ENT_Z - 3.3, 0.88, 0.88, 1.04, 16, colSandstone, { flutes: 10, fluteDepth: 0.06, groundY: 0.16 });
    mbW.addCylinder(-3.4, 1.20, ENT_Z - 3.3, 0.98, 0.98, 0.07, 16, colParota, { groundY: 1.1 });
    mbW.addBox(3.6, 0.42, ENT_Z - 3.2, 0.86, 0.48, 2.90, colTerracotta, { groundY: 0.16 });
    mbS.addCylinder(2.5, 0.16, ENT_Z - 3.2, 0.48, 0.44, 0.38, 14, colCream, { groundY: 0.16 });

    // Twin Bronze Elevator Portals on Rear Wall + Warm Cove Strip
    for (const ex of [-1.40, 1.40]) {
      mbM.addBox(ex, 1.56, zBack + 0.24, 1.40, 2.74, 0.12, colBronze, { groundY: 0.16 });
      mbM.addBox(ex, 1.54, zBack + 0.32, 1.14, 2.58, 0.05, colIronDark, { groundY: 0.16 });
    }
    mbO.addBox(0.0, 3.30, zBack + 0.26, 4.80, 0.07, 0.06, colTactileYellow, { groundY: 3.1, aoStrength: 0.02 });

    // Twin Concentric Warm Amber Halo Chandeliers
    for (const cz of [ENT_Z - 2.0, ENT_Z - 4.4]) {
      mbM.addCylinder(0.0, 3.45, cz, 0.025, 0.025, 0.72, 8, colBronze, { groundY: 3.3 });
      mbO.addRing(0.0, 3.40, cz, 0.68, 0.78, 0.06, 20, colTactileYellow, { groundY: 3.3, aoStrength: 0.02 });
      mbO.addRing(0.0, 3.20, cz, 0.34, 0.42, 0.05, 16, colOrange, { groundY: 3.1, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Helper to populate a stepped multi-volume city block (shared for North and South blocks!)
  const populateFacadeBlock = (grp, volumes, isNorth) => {
    const poolWall = createPrimPool(grp, matMasonry, isNorth ? "north_walls" : "south_walls");
    const poolStone = createPrimPool(grp, matConcreteCantera, isNorth ? "north_trim_slabs" : "south_trim_slabs");
    const poolWood = createPrimPool(grp, matTerracottaWood, isNorth ? "north_parota_fins" : "south_parota_fins");
    const poolIron = createPrimPool(grp, matMetal, isNorth ? "north_balcony_rails" : "south_balcony_rails");
    const poolGlass = createPrimPool(grp, matGlass, isNorth ? "north_windows" : "south_windows");
    const poolPlant = createPrimPool(grp, matBotanical, isNorth ? "north_balcony_plants" : "south_balcony_plants");
    const poolGlow = createPrimPool(grp, matWarmOled, isNorth ? "north_balcony_coves" : "south_balcony_coves");

    const addBalcony = (bx, by, bz, nx, nz) => {
      const yaw = Math.atan2(nx, nz);
      const mbSt = poolStone.get(200);
      const mbGl = poolGlass.get(120);
      const mbIr = poolIron.get(800);
      const mbPl = poolPlant.get(400);
      const mbGlw = poolGlow.get(80);

      mbGl.addBox(bx + nx * 0.04, by + 1.12, bz + nz * 0.04, 1.90, 2.08, 0.08, colWarmLamp, { yaw, groundY: by });
      mbIr.addBox(bx + nx * 0.07, by + 1.12, bz + nz * 0.07, 0.07, 2.08, 0.12, colIronDark, { yaw, groundY: by });

      const px = bx + nx * 0.48;
      const pz = bz + nz * 0.48;
      mbSt.addBox(px, by + 0.08, pz, 2.40, 0.16, 0.96, colSandstone, { yaw, groundY: by });
      mbGlw.addBox(bx + nx * 0.82, by - 0.01, bz + nz * 0.82, 2.00, 0.02, 0.05, colTactileYellow, { yaw, groundY: by - 0.1, aoStrength: 0.03 });

      // Balcony terracotta planter with jade shrub
      const plX = bx + nx * 0.72 + nz * 0.70;
      const plZ = bz + nz * 0.72 - nx * 0.70;
      mbSt.addBox(plX, by + 0.30, plZ, 0.74, 0.30, 0.30, colTerracotta, { yaw, groundY: by });
      mbPl.addSphere(plX, by + 0.52, plZ, 0.24, 0.18, 0.20, 5, 7, colFoliage, { groundY: by + 0.3 });

      const rxL = bx + nx * 0.92 - nz * 1.12;
      const rzL = bz + nz * 0.92 + nx * 1.12;
      const rxR = bx + nx * 0.92 + nz * 1.12;
      const rzR = bz + nz * 0.92 - nx * 1.12;
      const bxL = bx + nx * 0.06 - nz * 1.12;
      const bzL = bz + nz * 0.06 + nx * 1.12;
      const bxR = bx + nx * 0.06 + nz * 1.12;
      const bzR = bz + nz * 0.06 - nx * 1.12;
      mbIr.addTube([[bxL, by + 1.00, bzL], [rxL, by + 1.00, rzL], [rxR, by + 1.00, rzR], [bxR, by + 1.00, bzR]], 0.024, 6, colIronDark, { groundY: by });
      for (let s = -2; s <= 2; s++) {
        const t = (s + 2) / 4;
        mbIr.addCylinder(rxL + (rxR - rxL) * t, by + 0.16, rzL + (rzR - rzL) * t, 0.015, 0.015, 0.84, 5, colIronDark, {
          groundY: by,
          capTop: false,
          capBottom: false,
        });
      }
    };

    const addRecessedWindow = (wx, wy, wz, nx, nz, wWidth = 1.65, wHeight = 1.55) => {
      const yaw = Math.atan2(nx, nz);
      poolGlass.get(80).addBox(wx + nx * 0.03, wy, wz + nz * 0.03, wWidth, wHeight, 0.06, colWarmLamp, { yaw, groundY: wy });
      poolIron.get(160).addBox(wx + nx * 0.06, wy, wz + nz * 0.06, 0.06, wHeight, 0.10, colIronDark, { yaw, groundY: wy });
      poolStone.get(160).addBox(wx + nx * 0.12, wy - wHeight * 0.5 - 0.06, wz + nz * 0.12, wWidth + 0.24, 0.12, 0.26, colSandstone, { yaw, groundY: wy });
      poolStone.get(160).addBox(wx + nx * 0.10, wy + wHeight * 0.5 + 0.07, wz + nz * 0.10, wWidth + 0.24, 0.14, 0.22, colCream, { yaw, groundY: wy });
    };

    const addGroundFrontBay = (wx, wz, nx, nz, isPorton = false) => {
      const yaw = Math.atan2(nx, nz);
      if (isPorton) {
        poolWood.get(180).addBox(wx + nx * 0.06, 1.58, wz + nz * 0.06, 3.80, 2.76, 0.14, colParota, { yaw, groundY: 0.16 });
        poolStone.get(140).addBox(wx + nx * 0.14, 3.08, wz + nz * 0.14, 4.16, 0.24, 0.34, colSandstone, { yaw, groundY: 2.9 });
      } else {
        poolGlass.get(100).addBox(wx + nx * 0.04, 1.85, wz + nz * 0.04, 2.50, 2.68, 0.08, colWarmLamp, { yaw, groundY: 0.16 });
        poolIron.get(180).addBox(wx + nx * 0.42, 3.30, wz + nz * 0.42, 2.80, 0.12, 0.84, colIronDark, { yaw, groundY: 3.1 });
        poolStone.get(120).addBox(wx + nx * 0.12, 0.36, wz + nz * 0.12, 2.65, 0.36, 0.24, colSlate, { yaw, groundY: 0.16 });
      }
    };

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const mbW = poolWall.get(800);
      const mbSt = poolStone.get(2200);

      // Build stepped main massing shells; for North hero volume leave EXPLICIT hollow opening for entrance_main!
      if (isNorth && vol.isHero) {
        // Left bay (-7.6..-1.70), Right bay (+1.70..+7.6), Upper wall above Y=3.96, and rear hollow behind Z=-20.2!
        const leftW = -ENT_HALF_W - vol.x0;
        mbW.addBox(vol.x0 + leftW * 0.5, 0.16 + 2.02, -17.1, leftW, 4.04, 6.2, vol.col, { groundY: 0.16 });
        mbW.addBox(ENT_HALF_W + leftW * 0.5, 0.16 + 2.02, -17.1, leftW, 4.04, 6.2, vol.col, { groundY: 0.16 });
        // Back portion of ground floor behind lobby vestibule (Z in [-41.0, -20.2])
        mbW.addBox(cx, 0.16 + 2.02, -30.6, w, 4.04, 20.8, vol.col, { groundY: 0.16 });
        // Upper 4 stories (Y in [4.20, 16.56]) full width & depth spanning seamlessly above entrance_main!
        const upperH = vol.h - 4.04;
        mbW.addBox(cx, 0.16 + 4.04 + upperH * 0.5, cz, w, upperH, d, vol.col, { groundY: 4.2 });
        // Crisp slate ground podium base flanking entrance_main (NEVER blocking X in [-1.72, +1.72]!)
        mbSt.addBox(vol.x0 + leftW * 0.5, 0.56, -14.02, leftW, 0.80, 0.18, colSlate, { groundY: 0.16 });
        mbSt.addBox(ENT_HALF_W + leftW * 0.5, 0.56, -14.02, leftW, 0.80, 0.18, colSlate, { groundY: 0.16 });
      } else {
        mbW.addBox(cx, 0.16 + vol.h * 0.5, cz, w, vol.h, d, vol.col, { groundY: 0.16 });
        // Dark slate/cantera ground plinth band around perimeter
        mbSt.addBox(cx, 0.56, isNorth ? vol.z1 : vol.z0, w + 0.08, 0.80, 0.18, colSlate, { groundY: 0.16 });
      }

      // Floor-level stringcourses / belt moldings + roofline mitered cornice profile
      for (let f = 1; f <= vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (isNorth && vol.isHero && fy < ENT_TOP_Y + 0.18) {
          // Split front (+Z) belt molding around entrance_main so ZERO geometry blocks the open doorway!
          const segW = -ENT_HALF_W - 0.18 - vol.x0;
          mbSt.addBox(vol.x0 + segW * 0.5, fy, vol.z1 + 0.08, segW, 0.18, 0.24, vol.trim, { groundY: 2.5 });
          mbSt.addBox(ENT_HALF_W + 0.18 + segW * 0.5, fy, vol.z1 + 0.08, segW, 0.18, 0.24, vol.trim, { groundY: 2.5 });
        } else {
          mbSt.addBox(cx, fy, vol.z1 + 0.08, w + 0.14, 0.18, 0.24, vol.trim, { groundY: 2.5 });
        }
        mbSt.addBox(cx, fy, vol.z0 - 0.08, w + 0.14, 0.18, 0.24, vol.trim, { groundY: 2.5 });
      }
      mbSt.addCorniceProfile(cx, 0.16 + vol.h - 0.34, cz, 0, 0.38, null, colSandstone, {
        wrapRect: [w + 0.12, d + 0.12],
        height: 0.36,
        groundY: vol.h,
      });

      // Street-facing arcade portales row on designated volumes facing Calzada Central!
      const calzadaZ = isNorth ? vol.z1 : vol.z0;
      const calzadaNz = isNorth ? 1 : -1;
      if (vol.hasArcade) {
        const bayCount = 3;
        const bw = (w - 0.6) / bayCount;
        mbSt.addArcadeRow(cx, 0.16, calzadaZ + calzadaNz * 0.35, bayCount, bw, 3.85, 0.60, 0.52, colSandstone, {
          segs: 12,
          keystone: true,
          groundY: 0.16,
        });
      }

      // Vertical Parota brise-soleil louvers on hero volumes
      if (vol.isHero) {
        const mbFn = poolWood.get(3200);
        for (let fx = vol.x0 + 0.8; fx <= vol.x1 - 0.8; fx += 0.90) {
          if (isNorth && Math.abs(fx) < 2.6) continue;
          mbFn.addCylinder(fx, 4.45, calzadaZ + calzadaNz * 0.22, 0.055, 0.055, vol.h - 4.8, 6, colParotaLight, {
            groundY: 4.4,
            capTop: false,
            capBottom: false,
          });
        }
      }

      // Ground-level commercial bays & portones on Calzada Central side + rear street side
      const nGroundBays = Math.max(2, Math.floor(w / 4.2));
      for (let b = 0; b < nGroundBays; b++) {
        const bx = vol.x0 + ((b + 0.5) / nGroundBays) * w;
        if (isNorth && Math.abs(bx) < 3.0) continue; // Keep entrance_main crystal clear
        const isPorton = Math.abs(Math.abs(bx) - 19.5) < 2.2;
        if (!vol.hasArcade) {
          addGroundFrontBay(bx, calzadaZ, 0, calzadaNz, isPorton);
        }
        const rearZ = isNorth ? vol.z0 : vol.z1;
        addGroundFrontBay(bx, rearZ, 0, -calzadaNz, vol.isHero && Math.abs(bx) < 2.2);
      }

      // Upper story balconies & recessed windows on BOTH front and rear faces
      const nWinX = Math.max(2, Math.floor(w / 3.8));
      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        for (let i = 0; i < nWinX; i++) {
          const wx = vol.x0 + ((i + 0.5) / nWinX) * w;
          const useBalcony = (f % 2 === 1 && (i % 2 === 0 || vol.isHero)) && !(isNorth && Math.abs(wx) < 2.6 && fy < 5.0);
          if (useBalcony) {
            addBalcony(wx, fy, calzadaZ, 0, calzadaNz);
            addRecessedWindow(wx, fy + 1.6, isNorth ? vol.z0 : vol.z1, 0, -calzadaNz, 1.75, 1.65);
          } else {
            addRecessedWindow(wx, fy + 1.6, calzadaZ, 0, calzadaNz, 1.75, 1.65);
            if (i % 2 === 1) {
              addBalcony(wx, fy, isNorth ? vol.z0 : vol.z1, 0, -calzadaNz);
            } else {
              addRecessedWindow(wx, fy + 1.6, isNorth ? vol.z0 : vol.z1, 0, -calzadaNz, 1.75, 1.65);
            }
          }
        }
      }
    }

    // End facades on -X (X=-26.5) and +X (X=+26.5) facing side cross streets
    for (const [sx, vol] of [[-1, volumes[0]], [1, volumes[volumes.length - 1]]]) {
      const fx = sx * 26.5;
      const zSpan = vol.z1 - vol.z0;
      const nZ = Math.max(4, Math.floor(zSpan / 4.8));
      for (let i = 0; i < nZ; i++) {
        const wz = vol.z0 + ((i + 0.5) / nZ) * zSpan;
        addGroundFrontBay(fx, wz, sx, 0, false);
        for (let f = 1; f < vol.floors; f++) {
          const fy = 0.16 + f * (vol.h / vol.floors);
          if (i % 2 === 1 && f === 1) {
            addBalcony(fx, fy, wz, sx, 0);
          } else {
            addRecessedWindow(fx, fy + 1.6, wz, sx, 0, 1.65, 1.60);
          }
        }
      }
    }
  };

  // =========================================================================
  // 6. North_Facade_Block_Stepped
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Facade_Block_Stepped");
    populateFacadeBlock(grp, northVolumes, true);
    nodeMap.set("North_Facade_Block_Stepped", scene.addNode({ name: "North_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 7. South_Facade_Block_Stepped
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Facade_Block_Stepped");
    populateFacadeBlock(grp, southVolumes, false);
    nodeMap.set("South_Facade_Block_Stepped", scene.addNode({ name: "South_Facade_Block_Stepped", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (10 Multi-Level Azoteas, Parapets, Pitched Tile Accents, Skylights, Solar, Tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matTerracottaWood, "azotea_decks_tile");
    const poolParapet = createPrimPool(grp, matMasonry, "azotea_parapets");
    const poolStone = createPrimPool(grp, matConcreteCantera, "azotea_copings_skylight_curbs");
    const poolMetal = createPrimPool(grp, matMetal, "azotea_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matGlass, "azotea_skylights");

    const allVols = [...northVolumes, ...southVolumes];
    for (let i = 0; i < allVols.length; i++) {
      const vol = allVols[i];
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const ry = 0.16 + vol.h;
      const deckCol = vol.whiteRoof ? colElastomeric : colTerracotta;

      // Waterproofed azotea slab
      poolDeck.get(128).addBox(cx, ry + 0.04, cz, w - 0.56, 0.08, d - 0.56, deckCol, { groundY: ry });

      // Perimeter masonry parapets + travertine copings (maxY stays <= 17.9m!)
      const ph = 0.96;
      const mbP = poolParapet.get(600);
      const mbS = poolStone.get(900);
      mbP.addBox(cx, ry + ph * 0.5, vol.z1 - 0.14, w, ph, 0.28, vol.col, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, vol.z0 + 0.14, w, ph, 0.28, vol.col, { groundY: ry });
      mbP.addBox(vol.x0 + 0.14, ry + ph * 0.5, cz, 0.28, ph, d, vol.col, { groundY: ry });
      mbP.addBox(vol.x1 - 0.14, ry + ph * 0.5, cz, 0.28, ph, d, vol.col, { groundY: ry });

      mbS.addBox(cx, ry + ph + 0.045, vol.z1 - 0.14, w + 0.08, 0.09, 0.36, colSandstone, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.045, vol.z0 + 0.14, w + 0.08, 0.09, 0.36, colSandstone, { groundY: ry });
      mbS.addBox(vol.x0 + 0.14, ry + ph + 0.045, cz, 0.36, 0.09, d + 0.08, colSandstone, { groundY: ry });
      mbS.addBox(vol.x1 - 0.14, ry + ph + 0.045, cz, 0.36, 0.09, d + 0.08, colSandstone, { groundY: ry });

      // Pitched clay barrel-tile pavilion accent on corner casonas
      if (vol.pitchRoof) {
        poolDeck.get(1600).addPitchedTileRoof(cx, ry + 0.08, cz, w * 0.62, 1.05, d * 0.36, colTileClay, {
          tilePitch: 0.55,
          maxCourses: 18,
          overhang: 0.35,
          groundY: ry,
        });
      }

      // Raised curb & pyramidal amber glass skylight
      const skyZ = cz + (vol.pitchRoof ? d * 0.28 : 0.0);
      mbS.addBox(cx, ry + 0.20, skyZ, 2.8, 0.32, 3.2, colCream, { groundY: ry });
      poolGlass.get(300).addLathe(cx, ry + 0.36, skyZ, [[1.62, 0], [1.02, 0.38], [0.0, 0.72]], 4, colWarmLamp, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.35,
      });

      // Solar water heater racks (warm bronze/charcoal frames + cream horizontal insulated tanks!)
      const mbM = poolMetal.get(2000);
      const solZ = cz - d * 0.26;
      for (let s = -1; s <= 1; s += 2) {
        const sx = cx + s * (w * 0.20);
        mbM.addBox(sx, ry + 0.32, solZ, 1.85, 0.10, 1.55, colIronDark, { groundY: ry });
        mbM.addBox(sx - 0.72, ry + 0.16, solZ, 0.08, 0.32, 1.35, colBronze, { groundY: ry });
        mbM.addBox(sx + 0.72, ry + 0.16, solZ, 0.08, 0.32, 1.35, colBronze, { groundY: ry });
        // Insulated tank cylinder along X using vertical box + tube cradle
        mbM.addTube([[sx - 0.85, ry + 0.88, solZ - 0.52], [sx + 0.85, ry + 0.88, solZ - 0.52]], 0.24, 12, colElastomeric, { groundY: ry + 0.5 });
        for (let t = -3; t <= 3; t++) {
          mbM.addTube([[sx + t * 0.22, ry + 0.82, solZ - 0.44], [sx + t * 0.22, ry + 0.36, solZ + 0.65]], 0.045, 6, colSlate, { groundY: ry + 0.3 });
        }
      }

      // Elevated Tinaco water tank on steel tripod frame
      const tx = cx + w * 0.26;
      const tz = cz + d * 0.14;
      mbM.addBox(tx, ry + 0.24, tz, 1.16, 0.40, 1.16, colIronDark, { groundY: ry });
      mbS.addLathe(
        tx,
        ry + 0.44,
        tz,
        [[0.48, 0], [0.52, 0.35], [0.48, 0.68], [0.52, 0.96], [0.18, 1.24], [0.0, 1.30]],
        14,
        i % 2 === 0 ? colSlate : colSandstone,
        { groundY: ry + 0.4 }
      );

      // Screened HVAC condenser unit with fan shroud ring
      const hx = cx - w * 0.25;
      const hz = cz + d * 0.14;
      mbM.addBox(hx, ry + 0.48, hz, 1.75, 0.82, 1.25, colElastomeric, { groundY: ry });
      mbM.addRing(hx, ry + 0.90, hz, 0.20, 0.40, 0.05, 14, colIronDark, { groundY: ry + 0.85 });
      mbP.addBox(hx, ry + 0.54, hz + 0.72, 2.20, 0.96, 0.10, colTerracotta, { groundY: ry });
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (20 Streetlamps, Bollards, Jade Street Signs, Benches, Bins)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matMetal, "streetlamps_bollards_metal");
    const poolGlow = createPrimPool(grp, matWarmOled, "streetlamp_amber_globes");
    const poolWood = createPrimPool(grp, matTerracottaWood, "street_benches_parota");
    const poolSign = createPrimPool(grp, matJadeSign, "zapopan_jade_street_signs");

    const mbM = poolMetal.get(9500);
    const mbO = poolGlow.get(4500);
    const mbW = poolWood.get(2000);
    const mbSg = poolSign.get(1200);

    // 16 Cast-Bronze/Charcoal Streetlamps along North (Z=-9.15) and South (Z=+9.15) banquetas
    const lampXs = [-25.0, -16.8, -10.0, -3.9, 3.9, 10.0, 16.8, 25.0];
    for (const [lz, dirZ] of [[-9.15, 1], [9.15, -1]]) {
      for (const lx of lampXs) {
        mbM.addLathe(lx, 0.16, lz, [[0.22, 0], [0.19, 0.24], [0.11, 0.55], [0.08, 4.35]], 12, colIronDark, { groundY: 0.16 });
        mbM.addTube([[lx, 4.42, lz], [lx, 4.82, lz + dirZ * 0.52], [lx, 4.72, lz + dirZ * 1.05]], 0.032, 7, colBronze, { groundY: 4.3 });
        mbM.addLathe(lx, 4.62, lz + dirZ * 1.05, [[0.28, 0.0], [0.16, 0.12], [0.0, 0.18]], 12, colIronDark, { groundY: 4.5 });
        mbO.addSphere(lx, 4.46, lz + dirZ * 1.05, 0.18, 0.16, 0.18, 8, 12, colWarmLamp, { groundY: 4.3, aoStrength: 0.02 });
      }
    }

    // 4 Double-Arm Lamps on Central Camellon Median
    for (const mx of [-20.5, -11.0, 11.0, 20.5]) {
      mbM.addLathe(mx, 0.16, 0.0, [[0.24, 0], [0.20, 0.28], [0.11, 0.65], [0.085, 5.20]], 12, colIronDark, { groundY: 0.16 });
      for (const dz of [-1, 1]) {
        mbM.addTube([[mx, 5.24, 0.0], [mx, 5.65, dz * 0.65], [mx, 5.56, dz * 1.25]], 0.032, 7, colBronze, { groundY: 5.1 });
        mbO.addSphere(mx, 5.36, dz * 1.25, 0.19, 0.15, 0.19, 8, 10, colWarmLamp, { groundY: 5.2, aoStrength: 0.02 });
      }
    }

    // Protective sidewalk bollards around crosswalks, corners & entrance_main flank
    const bollards = [
      [-2.35, -9.15], [2.35, -9.15], [-2.35, 9.15], [2.35, 9.15],
      [-21.9, -9.15], [-25.1, -9.15], [21.9, -9.15], [25.1, -9.15],
      [-21.9, 9.15], [-25.1, 9.15], [21.9, 9.15], [25.1, 9.15],
      [-2.55, -12.6], [2.55, -12.6],
    ];
    for (const [bx, bz] of bollards) {
      mbM.addCylinder(bx, 0.16, bz, 0.095, 0.085, 0.82, 10, colIronDark, { groundY: 0.16 });
      mbO.addRing(bx, 0.82, bz, 0.084, 0.096, 0.06, 10, colOrange, { groundY: 0.78, aoStrength: 0.02 });
    }

    // 4 Authentic Zapopan/Ciudad Granja Street-Name Signposts (Jade #2D6A4F + #FF6B00 Accent!)
    for (const [sx, sz] of [[-27.6, -10.8], [27.6, -10.8], [-27.6, 10.8], [27.6, 10.8]]) {
      mbM.addCylinder(sx, 0.16, sz, 0.06, 0.055, 3.10, 10, colIronDark, { groundY: 0.16 });
      mbSg.addBox(sx, 2.95, sz, 1.15, 0.24, 0.05, colJade, { groundY: 2.8 });
      mbSg.addBox(sx, 2.68, sz, 0.05, 0.24, 1.15, colJade, { groundY: 2.6 });
      mbO.addBox(sx, 3.10, sz, 0.22, 0.05, 0.22, colOrange, { groundY: 3.0, aoStrength: 0.02 });
    }

    // 2 Transit/Wayfinding Information Totems (Warm Amber OLED panels, Zero-Blue!)
    for (const [tx, tz] of [[-5.0, -11.4], [5.0, 11.4]]) {
      mbM.addBox(tx, 1.32, tz, 0.92, 2.32, 0.20, colIronDark, { groundY: 0.16 });
      mbO.addBox(tx, 1.56, tz + (tz < 0 ? 0.11 : -0.11), 0.76, 1.24, 0.03, colTactileYellow, { groundY: 0.8, aoStrength: 0.02 });
      mbSg.addBox(tx, 2.34, tz, 0.96, 0.28, 0.22, colJade, { groundY: 2.1 });
    }

    // 8 Parota-Slatted Promenade Benches & 6 Terracotta/Steel Litter Bins
    for (const [bz, dir] of [[-12.2, 1], [12.2, -1]]) {
      for (const bx of [-15.2, -9.8, 9.8, 15.2]) {
        mbW.addBox(bx, 0.54, bz, 2.05, 0.09, 0.56, colParotaLight, { groundY: 0.16 });
        mbW.addBox(bx, 0.84, bz - dir * 0.22, 2.05, 0.34, 0.07, colParota, { groundY: 0.6 });
        mbM.addBox(bx - 0.85, 0.34, bz, 0.10, 0.36, 0.52, colIronDark, { groundY: 0.16 });
        mbM.addBox(bx + 0.85, 0.34, bz, 0.10, 0.36, 0.52, colIronDark, { groundY: 0.16 });
      }
      for (const lx of [-11.8, 3.2, 11.8]) {
        mbM.addCylinder(lx, 0.16, bz, 0.24, 0.26, 0.78, 12, colIronDark, { groundY: 0.16 });
        mbM.addRing(lx, 0.72, bz, 0.22, 0.27, 0.10, 12, colBronze, { groundY: 0.7 });
      }
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Assemble Root and Required Parts (no duplicates, entrance_main included!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const reqChildren = entry.requiredParts.filter((p) => p !== rootName);
  const allChildNames = reqChildren.includes("entrance_main")
    ? reqChildren
    : [...reqChildren, "entrance_main"];

  const orderedChildren = allChildNames.map((partName) => {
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
    yawDeg: entry.yawDeg ?? 0.0,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...allChildNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: ENT_Z,
        widthM: Number((ENT_HALF_W * 2).toFixed(2)),
        heightM: Number((ENT_TOP_Y - BANQ_Y).toFixed(2)),
        hollowDepthM: ENT_DEPTH,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC100();
