#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C87
 * Plaza Galerias Perimetro Sur Calle Economos (Zapopan, Guadalajara)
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
const SHARD_ID = "C87";
const BUILDER_NAME = "build_C87.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Economos";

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

/**
 * Axis-aligned beveled ramp quad mesh for flush corner ramps and driveway aprons.
 * Slopes smoothly from (zStart, yStart) to (zEnd, yEnd) along Z or X.
 */
function addSlopedDeck(mb, x0, x1, z0, z1, yAt, rgba, opts = {}) {
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.26;
  const nxSeg = Math.max(1, opts.nx ?? 1);
  const nzSeg = Math.max(1, opts.nz ?? 1);
  const dx = (x1 - x0) / nxSeg;
  const dz = (z1 - z0) / nzSeg;
  for (let iz = 0; iz < nzSeg; iz++) {
    const za = z0 + iz * dz;
    const zb = za + dz;
    for (let ix = 0; ix < nxSeg; ix++) {
      const xa = x0 + ix * dx;
      const xb = xa + dx;
      // Outward +Y CCW order: (xa, zb), (xb, zb), (xb, za), (xa, za)
      mb.addFlatQuad(
        [xa, yAt(xa, zb), zb],
        [xb, yAt(xb, zb), zb],
        [xb, yAt(xb, za), za],
        [xa, yAt(xa, za), za],
        rgba,
        { groundY, aoStrength: aoStr, uvScale: opts.uvScale ?? 0.5 }
      );
    }
  }
}

function buildC87() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C87_Plaza_Galerias_Perimetro_Sur_Calle_Economos");

  // Warm Zero-Blue OLED PBR Material Library
  const matRoad = scene.addMaterial("Asfalto_Empedrado_Economos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Cantera_Banquetas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matFacade = scene.addMaterial("Fachadas_Galerias_Sur", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerraWood = scene.addMaterial("Terracota_Parota_Azoteas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Herreria_Bronce_Postes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Comercial_Ambar", {
    baseColorFactor: [0.40, 0.33, 0.24, 1],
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
  const matWarmOled = scene.addMaterial("Acentos_Ambar_Tactil_OLED", {
    baseColorFactor: [1.0, 0.84, 0.48, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.95, 0.56, 0.12],
    doubleSided: true,
  });

  // Strict Zero-Blue Linear Palette matching WORK_QUEUE.json paletteHexes
  const colStoneLight = hexToLinear("#DCD6CC");
  const colStoneMid = hexToLinear("#A69B8D");
  const colStoneWarm = hexToLinear("#CBBFA9");
  const colSlateDark = hexToLinear("#524D47");
  const colCharcoal = hexToLinear("#2A2623");
  const colAsphalt = hexToLinear("#332E2B");
  const colCobbleDark = hexToLinear("#4E4239");
  const colCobbleWarm = hexToLinear("#6C5A4C");
  const colCurbRecinto = hexToLinear("#756B5F");
  const colElastomeric = hexToLinear("#EDE7DD");
  const colTerracotta = hexToLinear("#B75B3A");
  const colTerraDark = hexToLinear("#8E4229");
  const colCopper = hexToLinear("#D8914E");
  const colParota = hexToLinear("#6D4529");
  const colParotaLight = hexToLinear("#96613A");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3F7C55");
  const colPrimavera = hexToLinear("#E7A834");
  // Warm rose-plum blossom tone for Jacaranda (R > B, zero cool-blue OLED excess)
  const colJacaranda = hexToLinear("#8F4E6B");
  const colJacarandaHi = hexToLinear("#A86280");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colSoil = hexToLinear("#4B392C");

  // Spatial Coordinate Plan: 68m (X: -34..+34) x 18m (Y: 0..18) x 92m (Z: -46..+46)
  //   +Z Calle Economos Avenue:      Z in [+36.0, +46.0] (10m wide)
  //   +Z Main Banqueta Promenade:    Z in [+30.0, +36.0] (6m wide, Y = 0.160m)
  //   South_Facade_Block_Stepped:    X in [-27.5, +27.5], Z in [+6.0, +30.0]
  //     -> +Z main street facade STRICTLY at Z = +30.00
  //     -> entrance_main open portal centered at (0, +30.0):
  //        width = 4.00m (X: -2.00..+2.00), height = 4.20m (Y: 0.16..4.36), depth = 7.00m (Z: +23.0..+30.0)
  //   Internal Pedestrian Pasaje:    South walk Z in [+2.5, +6.0], roadway Z in [-2.5, +2.5], North walk Z in [-6.0, -2.5]
  //   North_Facade_Block_Stepped:    X in [-27.5, +27.5], Z in [-34.0, -6.0]
  //   -Z Rear Banqueta:              Z in [-40.0, -34.0] (6m wide, Y = 0.160m)
  //   -Z Rear Service Street:        Z in [-46.0, -40.0] (6m wide)
  //   -X / +X Cross-Street Lanes:    X in [-34.0, -30.5] and [+30.5, +34.0]
  //   -X / +X Side Banquetas:        X in [-30.5, -27.5] and [+27.5, +30.5] (3m wide, Y = 0.160m)

  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 88;
  const nodeMap = new Map();

  // Helper checks for sidewalk ramp / driveway cutouts
  const isCornerRampZ = (x, z) => {
    const absX = Math.abs(x);
    if (absX > 27.6 && z > 33.2) return true;
    if (absX > 27.6 && z < -37.2) return true;
    if (absX > 27.6 && z > 2.4 && z < 4.9) return true;
    if (absX > 27.6 && z < -2.4 && z > -4.9) return true;
    return false;
  };
  const isDrivewaySouth = (x) => Math.abs(x + 21.0) < 2.3 || Math.abs(x - 21.0) < 2.3;
  const isDrivewayNorth = (x) => Math.abs(x) < 2.5;

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matRoad, "economos_asphalt_cobble");
    const poolWalk = createPrimPool(grp, matConcrete, "economos_banqueta_016m");
    const poolMark = createPrimPool(grp, matWarmOled, "economos_lane_markings");
    const poolIron = createPrimPool(grp, matMetal, "economos_manholes_drains");

    // Continuous parcel base plate anchored cleanly at Y = 0.0000m (top at 0.016m)
    poolRoad.get(64).addBox(0, 0.008, 0, 68.0, 0.016, 92.0, colAsphalt, { groundY: 0.0 });

    // Crowned +Z Calle Economos Main Avenue (Z: +36.0..+46.0) with river-cobble gutter shoulders
    addParametricPatch(
      poolRoad,
      68,
      12,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 46.0 - v * 10.0;
        const isShoulder = v < 0.16 || v > 0.84;
        const h = isShoulder
          ? 0.012 * Math.abs(Math.sin(u * Math.PI * 34) * Math.sin(v * Math.PI * 6))
          : 0.022 * Math.sin(((v - 0.16) / 0.68) * Math.PI);
        return [x, 0.016 + h, z];
      },
      (u, v) => {
        if (v < 0.16 || v > 0.84) {
          return (Math.floor(u * 34) + Math.floor(v * 6)) % 2 === 0 ? colCobbleDark : colCobbleWarm;
        }
        return colAsphalt;
      },
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 5 }
    );

    // -Z Rear Service Avenue (Z: -46.0..-40.0)
    addParametricPatch(
      poolRoad,
      56,
      8,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -40.0 - v * 6.0;
        const h = 0.016 * Math.sin(v * Math.PI);
        return [x, 0.016 + h, z];
      },
      (u, v) => (v < 0.18 || v > 0.82 ? colCobbleDark : colAsphalt),
      { groundY: 0.0, uvScaleU: 28, uvScaleV: 3 }
    );

    // Internal Cross-Pasaje Roadway (Z: -2.5..+2.5) with speed-table cobble texture
    addParametricPatch(
      poolRoad,
      60,
      8,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 2.5 - v * 5.0;
        const table = Math.abs(x) < 4.5 ? 0.020 : 0.0;
        const cob = 0.008 * Math.abs(Math.sin(u * Math.PI * 30) * Math.sin(v * Math.PI * 4));
        return [x, 0.016 + table + cob, z];
      },
      (u) => {
        const x = -34.0 + u * 68.0;
        return Math.abs(x) < 4.5 ? colCobbleWarm : colCobbleDark;
      },
      { groundY: 0.0, uvScaleU: 30, uvScaleV: 2.5 }
    );

    // Crosswalk zebra stripes on Calle Economos (+Z), rear street (-Z), and perimeter lanes
    const mbWk = poolWalk.get(2000);
    for (const cx of [-29.0, 0.0, 29.0]) {
      for (let k = 0; k < 7; k++) {
        mbWk.addBox(cx + (cx === 0 ? (k - 3) * 0.9 : 0), 0.036, cx === 0 ? 40.8 : 37.2 + k * 1.25, cx === 0 ? 0.45 : 2.6, 0.012, cx === 0 ? 7.6 : 0.55, colElastomeric, { groundY: 0.0 });
      }
    }
    for (let k = -2; k <= 2; k++) {
      mbWk.addBox(k * 1.0, 0.044, 0.0, 0.48, 0.014, 4.2, colElastomeric, { groundY: 0.0 });
      mbWk.addBox(-29.0 + k * 0.85, 0.032, -43.0, 0.42, 0.012, 4.6, colElastomeric, { groundY: 0.0 });
      mbWk.addBox(29.0 + k * 0.85, 0.032, -43.0, 0.42, 0.012, 4.6, colElastomeric, { groundY: 0.0 });
    }
    // Dashed warm-amber centerline along Calle Economos
    const mbMk = poolMark.get(800);
    for (let x = -28; x <= 28; x += 4.0) {
      if (Math.abs(x) < 4.5) continue;
      mbMk.addBox(x, 0.040, 41.0, 2.1, 0.010, 0.16, colAmber, { groundY: 0.0, aoStrength: 0.06 });
    }

    // Cast-iron storm manholes & gutter grates
    const mbIr = poolIron.get(1000);
    for (const [mx, mz] of [[-18, 39.2], [0, 39.2], [18, 39.2], [-14, -42.5], [14, -42.5], [-16, 0.0], [16, 0.0]]) {
      mbIr.addCylinder(mx, 0.022, mz, 0.42, 0.40, 0.020, 14, colCharcoal, { groundY: 0.0 });
    }

    // --- 0.160m Raised Concrete Banquetas with Expansion Joint Relief & Skip-Cells for Aprons/Ramps ---
    const slabColor = (x, z) => {
      const ix = Math.floor((x + 34) / 2.0);
      const iz = Math.floor((z + 46) / 2.0);
      return (ix + iz) % 2 === 0 ? colStoneLight : colStoneWarm;
    };
    const isJoint = (v) => (Math.abs(Math.sin(v * Math.PI)) < 0.06 ? 0.004 : 0.0);

    // +Z Main Calle Economos Promenade Banqueta (X: -30.5..+30.5, Z: +30.0..+36.0)
    addParametricPatch(
      poolWalk,
      62,
      8,
      (u, v) => {
        const x = -30.5 + u * 61.0;
        const z = 36.0 - v * 6.0;
        return [x, 0.160 - isJoint(x * 0.5) - isJoint(z * 0.5), z];
      },
      (u, v, p) => (v < 0.10 ? colCurbRecinto : slabColor(p[0], p[2])),
      {
        groundY: 0.0,
        uvScaleU: 30,
        uvScaleV: 3,
        skipCell: (uM, vM) => {
          const x = -30.5 + uM * 61.0;
          const z = 36.0 - vM * 6.0;
          if (isDrivewaySouth(x) && z > 30.0) return true;
          if (isCornerRampZ(x, z)) return true;
          if (Math.abs(x) < 2.1 && z > 33.4) return true; // mid-block crosswalk ramp
          return false;
        },
      }
    );

    // South Block Central-Pasaje Banqueta (X: -30.5..+30.5, Z: +2.5..+6.0)
    addParametricPatch(
      poolWalk,
      54,
      6,
      (u, v) => {
        const x = -30.5 + u * 61.0;
        const z = 6.0 - v * 3.5;
        return [x, 0.160 - isJoint(x * 0.5), z];
      },
      (u, v, p) => (v > 0.84 ? colCurbRecinto : slabColor(p[0], p[2])),
      {
        groundY: 0.0,
        uvScaleU: 28,
        uvScaleV: 2,
        skipCell: (uM, vM) => {
          const x = -30.5 + uM * 61.0;
          const z = 6.0 - vM * 3.5;
          if (isCornerRampZ(x, z)) return true;
          if (Math.abs(x) < 2.1 && z < 4.9) return true;
          return false;
        },
      }
    );

    // North Block Central-Pasaje Banqueta (X: -30.5..+30.5, Z: -6.0..-2.5)
    addParametricPatch(
      poolWalk,
      54,
      6,
      (u, v) => {
        const x = -30.5 + u * 61.0;
        const z = -2.5 - v * 3.5;
        return [x, 0.160 - isJoint(x * 0.5), z];
      },
      (u, v, p) => (v < 0.16 ? colCurbRecinto : slabColor(p[0], p[2])),
      {
        groundY: 0.0,
        uvScaleU: 28,
        uvScaleV: 2,
        skipCell: (uM, vM) => {
          const x = -30.5 + uM * 61.0;
          const z = -2.5 - vM * 3.5;
          if (isCornerRampZ(x, z)) return true;
          if (Math.abs(x) < 2.1 && z > -4.9) return true;
          return false;
        },
      }
    );

    // -Z Rear Service Banqueta (X: -30.5..+30.5, Z: -40.0..-34.0)
    addParametricPatch(
      poolWalk,
      56,
      8,
      (u, v) => {
        const x = -30.5 + u * 61.0;
        const z = -34.0 - v * 6.0;
        return [x, 0.160 - isJoint(x * 0.5), z];
      },
      (u, v, p) => (v > 0.88 ? colCurbRecinto : slabColor(p[0], p[2])),
      {
        groundY: 0.0,
        uvScaleU: 28,
        uvScaleV: 3,
        skipCell: (uM, vM) => {
          const x = -30.5 + uM * 61.0;
          const z = -34.0 - vM * 6.0;
          if (isDrivewayNorth(x) && z < -34.0) return true;
          if (x > -5.2 && x < -2.5 && z < -37.4) return true;
          if (isCornerRampZ(x, z)) return true;
          return false;
        },
      }
    );

    // -X & +X Side Banquetas along both blocks (X: -30.5..-27.5 and +27.5..+30.5)
    for (const [zA, zB] of [[6.0, 30.0], [-34.0, -6.0]]) {
      for (const sx of [-1, 1]) {
        addParametricPatch(
          poolWalk,
          6,
          24,
          (u, v) => {
            const x = (sx < 0 ? -30.5 : 27.5) + u * 3.0;
            const z = zB - v * (zB - zA);
            return [x, 0.160 - isJoint(z * 0.5), z];
          },
          (u, v, p) => ((sx < 0 ? u < 0.16 : u > 0.84) ? colCurbRecinto : slabColor(p[0], p[2])),
          { groundY: 0.0, uvScaleU: 1.5, uvScaleV: 12 }
        );
      }
    }

    // Beveled concrete curb runs (segmented to leave clear openings at ramps & driveways!)
    const addBeveledCurbX = (x0, x1, zFace, signZ) => {
      const len = x1 - x0;
      if (len < 0.3) return;
      const cx = (x0 + x1) * 0.5;
      // Vertical riser + chamfered top lip
      mbWk.addBox(cx, 0.072, zFace - signZ * 0.11, len, 0.144, 0.22, colCurbRecinto, { groundY: 0.0 });
      mbWk.addFlatQuad(
        [x0, 0.144, zFace],
        [x1, 0.144, zFace],
        [x1, 0.162, zFace - signZ * 0.09],
        [x0, 0.162, zFace - signZ * 0.09],
        colStoneMid,
        { groundY: 0.0, uvScale: 0.5 }
      );
      mbWk.addBox(cx, 0.152, zFace - signZ * 0.17, len, 0.020, 0.14, colStoneMid, { groundY: 0.0 });
    };
    const addBeveledCurbZ = (z0, z1, xFace, signX) => {
      const len = z1 - z0;
      if (len < 0.3) return;
      const cz = (z0 + z1) * 0.5;
      mbWk.addBox(xFace - signX * 0.11, 0.072, cz, 0.22, 0.144, len, colCurbRecinto, { groundY: 0.0 });
      mbWk.addFlatQuad(
        [xFace, 0.144, z1],
        [xFace, 0.144, z0],
        [xFace - signX * 0.09, 0.162, z0],
        [xFace - signX * 0.09, 0.162, z1],
        colStoneMid,
        { groundY: 0.0, uvScale: 0.5 }
      );
      mbWk.addBox(xFace - signX * 0.17, 0.152, cz, 0.14, 0.020, len, colStoneMid, { groundY: 0.0 });
    };

    // +Z Calle Economos curb (split for corners, driveways at +-21, and mid-block ramp at 0)
    addBeveledCurbX(-27.6, -23.3, 36.0, 1);
    addBeveledCurbX(-18.7, -2.1, 36.0, 1);
    addBeveledCurbX(2.1, 18.7, 36.0, 1);
    addBeveledCurbX(23.3, 27.6, 36.0, 1);
    // Central pasaje curbs (split for corner ramps and central crosswalk at 0)
    addBeveledCurbX(-27.6, -2.1, 2.5, -1);
    addBeveledCurbX(2.1, 27.6, 2.5, -1);
    addBeveledCurbX(-27.6, -2.1, -2.5, 1);
    addBeveledCurbX(2.1, 27.6, -2.5, 1);
    // -Z Rear curb (split for corner ramps, rear ramp [-5.2,-2.5], and driveway at 0)
    addBeveledCurbX(-27.6, -5.2, -40.0, -1);
    addBeveledCurbX(2.5, 27.6, -40.0, -1);
    // -X / +X side curbs along both blocks
    for (const sx of [-1, 1]) {
      addBeveledCurbZ(4.9, 33.2, sx * 30.5, sx);
      addBeveledCurbZ(-37.2, -4.9, sx * 30.5, sx);
    }

    // Solid perimeter backing skirt under building footprints at Y = 0.0..0.160m so zero seam gaps appear
    mbWk.addBox(0, 0.080, 18.0, 55.2, 0.160, 24.2, colStoneMid, { groundY: 0.0 });
    mbWk.addBox(0, 0.080, -20.0, 55.2, 0.160, 28.2, colStoneMid, { groundY: 0.0 });

    nodeMap.set(
      "Sidewalk_Banqueta_016m_BeveledCurb",
      scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index })
    );
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (12 Ramps with Sloped Aprons + Truncated Tactile Domes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolConc = createPrimPool(grp, matConcrete, "ada_ramp_concrete");
    const poolTact = createPrimPool(grp, matWarmOled, "ada_tactile_yellow_domes");

    const addCornerRamp = (x0, x1, z0, z1, slopeDir, faceDir) => {
      const mbC = poolConc.get(400);
      const mbT = poolTact.get(1800);
      const w = x1 - x0;
      const d = z1 - z0;
      const cx = (x0 + x1) * 0.5;
      const cz = (z0 + z1) * 0.5;

      const yAt = (x, z) => {
        if (slopeDir === "+z") return 0.020 + 0.140 * clamp((z1 - z) / d, 0, 1);
        if (slopeDir === "-z") return 0.020 + 0.140 * clamp((z - z0) / d, 0, 1);
        if (slopeDir === "cornerSW") {
          const tx = clamp((x - x0) / w, 0, 1);
          const tz = clamp((z1 - z) / d, 0, 1);
          return 0.020 + 0.140 * Math.min(1, (tx + tz) * 0.65);
        }
        if (slopeDir === "cornerSE") {
          const tx = clamp((x1 - x) / w, 0, 1);
          const tz = clamp((z1 - z) / d, 0, 1);
          return 0.020 + 0.140 * Math.min(1, (tx + tz) * 0.65);
        }
        if (slopeDir === "cornerNW") {
          const tx = clamp((x - x0) / w, 0, 1);
          const tz = clamp((z - z0) / d, 0, 1);
          return 0.020 + 0.140 * Math.min(1, (tx + tz) * 0.65);
        }
        const tx = clamp((x1 - x) / w, 0, 1);
        const tz = clamp((z - z0) / d, 0, 1);
        return 0.020 + 0.140 * Math.min(1, (tx + tz) * 0.65);
      };

      addSlopedDeck(mbC, x0, x1, z0, z1, yAt, colStoneLight, { nx: 4, nz: 4 });
      // Tactile flared side cheeks
      if (slopeDir === "+z" || slopeDir === "-z") {
        mbC.addBox(x0 + 0.06, 0.082, cz, 0.12, 0.14, d, colStoneMid, { groundY: 0.0 });
        mbC.addBox(x1 - 0.06, 0.082, cz, 0.12, 0.14, d, colStoneMid, { groundY: 0.0 });
      }

      // Warm yellow/amber tactile warning strip + truncated dome studs
      const padX = faceDir === "+z" || faceDir === "-z" ? cx : (cx + (faceDir === "+x" ? 0.35 : -0.35));
      const padZ = slopeDir === "+z" ? z1 - 0.72 : slopeDir === "-z" ? z0 + 0.72 : (cz + (slopeDir.includes("S") ? 0.45 : -0.45));
      const padW = Math.min(2.1, w - 0.55);
      const padD = 0.78;
      const baseY = yAt(padX, padZ);
      mbT.addBox(padX, baseY + 0.008, padZ, padW, 0.022, padD, colAmber, { groundY: 0.0, aoStrength: 0.05 });
      const cols = 6;
      const rows = 3;
      for (let ic = 0; ic < cols; ic++) {
        for (let ir = 0; ir < rows; ir++) {
          const dx = padX - padW * 0.40 + (ic / (cols - 1)) * padW * 0.80;
          const dz = padZ - padD * 0.32 + (ir / (rows - 1)) * padD * 0.64;
          const dy = yAt(dx, dz) + 0.014;
          mbT.addCylinder(dx, dy, dz, 0.036, 0.024, 0.018, 7, colOrange, {
            groundY: dy - 0.04,
            capBottom: false,
            aoStrength: 0.04,
          });
        }
      }
    };

    // 4 outer corners
    addCornerRamp(-30.5, -27.6, 33.2, 36.0, "cornerSW", "+z");
    addCornerRamp(27.6, 30.5, 33.2, 36.0, "cornerSE", "+z");
    addCornerRamp(-30.5, -27.6, -40.0, -37.2, "cornerNW", "-z");
    addCornerRamp(27.6, 30.5, -40.0, -37.2, "cornerNE", "-z");
    // 4 internal pasaje corner ramps
    addCornerRamp(-30.5, -27.6, 2.5, 4.9, "cornerNW", "-z");
    addCornerRamp(27.6, 30.5, 2.5, 4.9, "cornerNE", "-z");
    addCornerRamp(-30.5, -27.6, -4.9, -2.5, "cornerSW", "+z");
    addCornerRamp(27.6, 30.5, -4.9, -2.5, "cornerSE", "+z");
    // 4 mid-block crosswalk ramps (Calle Economos +Z & central pasaje)
    addCornerRamp(-2.1, 2.1, 33.4, 36.0, "+z", "+z");
    addCornerRamp(-2.1, 2.1, 2.5, 4.9, "-z", "-z");
    addCornerRamp(-2.1, 2.1, -4.9, -2.5, "+z", "+z");
    // Mid-block rear crossing pad flanking driveway
    addCornerRamp(-5.2, -2.5, -40.0, -37.4, "-z", "-z");

    nodeMap.set(
      "Wheelchair_Tactile_Corner_Ramps",
      scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index })
    );
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (5 Sloped Ribbed Concrete Aprons + Trench Drains)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matConcrete, "driveway_apron_concrete");
    const poolIron = createPrimPool(grp, matMetal, "driveway_trench_grates");
    const poolWarn = createPrimPool(grp, matWarmOled, "driveway_amber_warning");

    const addApron = (cx, z0, z1, width, towardZ) => {
      const mbC = poolConc.get(800);
      const mbI = poolIron.get(1200);
      const mbW = poolWarn.get(200);
      const x0 = cx - width * 0.5;
      const x1 = cx + width * 0.5;
      const d = z1 - z0;
      const yAt = (x, z) => {
        const tz = towardZ > 0 ? clamp((z1 - z) / d, 0, 1) : clamp((z - z0) / d, 0, 1);
        return 0.020 + 0.140 * Math.pow(tz, 0.85);
      };
      addSlopedDeck(mbC, x0, x1, z0, z1, yAt, colStoneMid, { nx: 6, nz: 6 });

      // Splayed curb-return cheek wings
      for (const sx of [-1, 1]) {
        const edgeX = cx + sx * (width * 0.5 + 0.10);
        mbC.addBox(edgeX, 0.095, (z0 + z1) * 0.5, 0.22, 0.14, d, colCurbRecinto, { groundY: 0.0 });
        mbW.addBox(edgeX, 0.168, towardZ > 0 ? z1 - 0.65 : z0 + 0.65, 0.24, 0.018, 1.30, colAmber, { groundY: 0.15, aoStrength: 0.05 });
      }
      // Heavy steel ribbed drainage trench near building threshold
      const gz = towardZ > 0 ? z0 + 0.55 : z1 - 0.55;
      mbI.addBox(cx, 0.146, gz, width - 0.18, 0.030, 0.36, colCharcoal, { groundY: 0.12 });
      const nBars = Math.floor(width / 0.34);
      for (let i = 0; i < nBars; i++) {
        const bx = x0 + 0.24 + (i / Math.max(1, nBars - 1)) * (width - 0.48);
        mbI.addBox(bx, 0.162, gz, 0.08, 0.016, 0.32, colSlateDark, { groundY: 0.14 });
      }
    };

    // 2 Calle Economos +Z vehicular driveway aprons (aligned with portones at X = +-21)
    addApron(-21.0, 30.0, 36.0, 4.6, 1);
    addApron(21.0, 30.0, 36.0, 4.6, 1);
    // 1 Rear -Z loading/parking apron (aligned with porton at X = 0)
    addApron(0.0, -40.0, -34.0, 5.0, -1);

    // 2 Internal pasaje East/West raised curb transition aprons (X = +-30.5..+-29.0)
    for (const sx of [-1, 1]) {
      const mbC = poolConc.get(300);
      const mbI = poolIron.get(500);
      const xA = sx < 0 ? -31.8 : 29.0;
      const xB = sx < 0 ? -29.0 : 31.8;
      const yAt = (x) => 0.020 + 0.065 * Math.sin(((x - xA) / (xB - xA)) * Math.PI);
      addSlopedDeck(mbC, xA, xB, -2.5, 2.5, yAt, colStoneMid, { nx: 5, nz: 4 });
      for (let k = -3; k <= 3; k++) {
        mbI.addBox(sx * 30.5, 0.056, k * 0.62, 0.32, 0.018, 0.18, colCharcoal, { groundY: 0.02 });
      }
    }

    nodeMap.set(
      "Recessed_Driveway_Aprons",
      scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index })
    );
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (16 Tree Pits + Corner Shrub Planters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolCurb = createPrimPool(grp, matConcrete, "treepit_stone_curbs");
    const poolSoil = createPrimPool(grp, matTerraWood, "treepit_soil_beds");
    const poolGrate = createPrimPool(grp, matMetal, "treepit_cast_grates");
    const poolTree = createPrimPool(grp, matBotanical, "jacaranda_primavera_canopies");

    // Strictly off-asphalt positions on the 0.160m banquetas, clear of entrance_main (X=0,Z=+30..36) & driveways!
    const treeSpecs = [
      // +Z Calle Economos promenade (6 pits)
      { x: -26.5, z: 33.4, species: "jacaranda", h: 8.6, seed: 8701 },
      { x: -14.2, z: 33.4, species: "primavera", h: 8.2, seed: 8702 },
      { x: -7.8, z: 33.4, species: "jacaranda", h: 8.8, seed: 8703 },
      { x: 7.8, z: 33.4, species: "primavera", h: 8.4, seed: 8704 },
      { x: 14.2, z: 33.4, species: "jacaranda", h: 8.6, seed: 8705 },
      { x: 26.5, z: 33.4, species: "ficus", h: 8.2, seed: 8706 },
      // Central pedestrian pasaje South walk (3 pairs -> 4 pits)
      { x: -21.0, z: 4.35, species: "primavera", h: 7.6, seed: 8707 },
      { x: -8.6, z: 4.35, species: "jacaranda", h: 7.9, seed: 8708 },
      { x: 8.6, z: 4.35, species: "ficus", h: 7.5, seed: 8709 },
      { x: 21.0, z: 4.35, species: "primavera", h: 7.7, seed: 8710 },
      // Central pedestrian pasaje North walk (4 pits)
      { x: -21.0, z: -4.35, species: "jacaranda", h: 7.8, seed: 8711 },
      { x: -8.6, z: -4.35, species: "ficus", h: 7.6, seed: 8712 },
      { x: 8.6, z: -4.35, species: "primavera", h: 7.9, seed: 8713 },
      { x: 21.0, z: -4.35, species: "jacaranda", h: 7.7, seed: 8714 },
      // Rear -Z sidewalk (4 pits)
      { x: -23.0, z: -37.2, species: "ficus", h: 8.2, seed: 8715 },
      { x: -11.5, z: -37.2, species: "primavera", h: 8.4, seed: 8716 },
      { x: 11.5, z: -37.2, species: "jacaranda", h: 8.5, seed: 8717 },
      { x: 23.0, z: -37.2, species: "ficus", h: 8.1, seed: 8718 },
    ];

    for (let i = 0; i < treeSpecs.length; i++) {
      const t = treeSpecs[i];
      // Sculpted stone collar + recessed soil + cast-bronze tree grate
      poolCurb.get(400).addRing(t.x, 0.160, t.z, 0.78, 1.04, 0.24, 16, colStoneMid, { groundY: 0.16 });
      poolSoil.get(200).addCylinder(t.x, 0.162, t.z, 0.77, 0.77, 0.06, 12, colSoil, { groundY: 0.16, capBottom: false });
      poolGrate.get(400).addRing(t.x, 0.185, t.z, 0.32, 0.76, 0.020, 16, colSlateDark, { groundY: 0.16 });

      const foliageCol =
        t.species === "jacaranda"
          ? (i % 2 === 0 ? colJacaranda : colJacarandaHi)
          : t.species === "primavera"
            ? colPrimavera
            : colFoliage;

      poolTree.get(2500).addTreeCluster(
        t.x,
        0.180,
        t.z,
        1,
        0.0,
        t.h,
        colParota,
        foliageCol,
        {
          seed: t.seed,
          trunkSegs: 7,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: 0.16,
        }
      );

      // Subtle under-canopy accent foliage puffs around trunk base
      for (let s = 0; s < 3; s++) {
        const ang = (s * Math.PI * 2) / 3 + i * 0.7;
        poolTree.get(300).addSphere(
          t.x + Math.cos(ang) * 0.54,
          0.34,
          t.z + Math.sin(ang) * 0.54,
          0.22, 0.16, 0.22,
          5, 6,
          colJade,
          { groundY: 0.16 }
        );
      }
    }

    // Low sculpted rectangular planter beds flanking main entrance promenade (clear of X=0 portal!)
    const mbCb = poolCurb.get(1200);
    const mbSl = poolSoil.get(400);
    const mbPl = poolTree.get(1800);
    for (const px of [-11.0, 11.0, -25.0, 25.0]) {
      const pz = 30.95;
      mbCb.addBox(px, 0.36, pz, 2.8, 0.40, 1.0, colStoneLight, { groundY: 0.16 });
      mbSl.addBox(px, 0.54, pz, 2.45, 0.06, 0.72, colSoil, { groundY: 0.16 });
      for (let k = -1; k <= 1; k++) {
        mbPl.addSphere(px + k * 0.74, 0.76, pz, 0.42, 0.28, 0.32, 5, 7, k === 0 ? colFoliage : colJade, { groundY: 0.50 });
      }
    }

    nodeMap.set(
      "OffAsphalt_TreePits_Jacaranda_Primavera",
      scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index })
    );
  }

  // =========================================================================
  // 5. entrance_main (TRUE OPEN +Z Portal at localX = 0.0, localZ = +30.0)
  //    Clear walkable opening: X in [-2.00, +2.00] (4.0m >= 2.8m) x Y in [0.16, 4.36] (4.2m >= 3.4m)
  //    Hollow walkable galleria vestibule: X in [-5.8, +5.8], Z in [+23.0, +30.0] (7.0m >= 4.8m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "main_portal_stone");
    const poolWood = createPrimPool(grp, matTerraWood, "main_portal_parota");
    const poolMetal = createPrimPool(grp, matMetal, "main_portal_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "main_portal_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "main_portal_oled");

    const fz = 30.0;
    const mbSt = poolStone.get(4000);
    const mbWd = poolWood.get(3000);
    const mbMt = poolMetal.get(3000);
    const mbGl = poolGlass.get(1200);
    const mbOl = poolGlow.get(2000);

    // Threshold stone runner mat flush with 0.160m sidewalk
    mbSt.addBox(0.0, 0.162, fz + 0.55, 5.20, 0.010, 1.40, colStoneLight, { groundY: 0.16 });

    // Sculpted flanking jamb pilasters & fluted columns (leaving X in [-2.00, +2.00] 100% hollow!)
    for (const side of [-1, 1]) {
      mbSt.addBox(side * 2.18, 2.26, fz - 0.10, 0.34, 4.20, 0.68, colStoneLight, { groundY: 0.16 });
      mbSt.addCylinder(side * 2.55, 0.16, fz + 0.36, 0.34, 0.30, 4.22, 20, colStoneMid, {
        flutes: 12,
        fluteDepth: 0.08,
        rings: 3,
        groundY: 0.16,
      });
      mbSt.addBox(side * 2.55, 0.34, fz + 0.36, 0.84, 0.36, 0.84, colStoneLight, { groundY: 0.16 });
      mbSt.addBox(side * 2.55, 4.44, fz + 0.36, 0.88, 0.24, 0.88, colStoneLight, { groundY: 4.1 });

      // Swung-open bronze & glass pivot doors parked flush against interior side jambs (X = +-1.90)
      const dx = side * 1.90;
      mbGl.addBox(dx, 2.18, fz - 0.90, 0.06, 3.92, 1.56, colAmber, { groundY: 0.16 });
      mbMt.addBox(dx, 2.18, fz - 1.66, 0.08, 3.96, 0.09, colCopper, { groundY: 0.16 });
      mbMt.addBox(dx, 2.18, fz - 0.14, 0.08, 3.96, 0.09, colCopper, { groundY: 0.16 });
      mbMt.addCylinder(dx - side * 0.08, 1.15, fz - 1.38, 0.022, 0.022, 1.48, 8, colCopper, { groundY: 1.0 });
    }

    // Upper sculpted transom lintel & cantilevered steel/parota marquee STRICTLY ABOVE Y = 4.38m!
    mbSt.addBox(0.0, 4.54, fz - 0.05, 6.10, 0.36, 0.78, colStoneLight, { groundY: 4.3 });
    mbMt.addBox(0.0, 4.72, fz + 1.15, 6.40, 0.30, 2.55, colCharcoal, { groundY: 4.4 });
    mbWd.addBox(0.0, 4.94, fz + 1.15, 6.56, 0.14, 2.66, colParota, { groundY: 4.6 });
    for (let s = -11; s <= 11; s++) {
      mbWd.addBox(s * 0.26, 4.52, fz + 1.15, 0.11, 0.06, 2.38, colParotaLight, { groundY: 4.4 });
    }
    // Illuminated warm amber OLED fascia marquee band ("PLAZA GALERIAS SUR")
    mbMt.addBox(0.0, 5.26, fz + 2.36, 4.80, 0.48, 0.12, colCharcoal, { groundY: 4.8 });
    mbOl.addBox(0.0, 5.26, fz + 2.43, 4.46, 0.28, 0.03, colOrange, { groundY: 4.8, aoStrength: 0.02 });
    mbOl.addBox(0.0, 4.55, fz + 2.15, 5.60, 0.04, 0.06, colAmber, { groundY: 4.4, aoStrength: 0.02 });

    // --- Hollow Walkable 7.0m-Deep Galleria Vestibule (X: -5.8..+5.8, Z: +23.0..+30.0) ---
    addParametricPatch(
      poolStone,
      20,
      14,
      (u, v) => [-5.8 + u * 11.6, 0.164, 30.0 - v * 7.0],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 7)) % 2 === 0 ? colStoneLight : colStoneWarm),
      { groundY: 0.16, uvScaleU: 5.8, uvScaleV: 3.5 }
    );
    // Coffered parota wood ceiling inside vestibule (Y = 4.68..4.95)
    addParametricPatch(
      poolWood,
      20,
      10,
      (u, v) => [-5.8 + u * 11.6, 4.72 + 0.14 * Math.sin(u * Math.PI * 8), 23.0 + v * 7.0],
      colParotaLight,
      { groundY: 4.4, uvScaleU: 5, uvScaleV: 3.5 }
    );

    // Side & rear vestibule enclosure walls (hollow interior untouched!)
    mbSt.addBox(-5.72, 2.52, 26.5, 0.18, 4.72, 7.0, colStoneLight, { groundY: 0.16 });
    mbSt.addBox(5.72, 2.52, 26.5, 0.18, 4.72, 7.0, colStoneLight, { groundY: 0.16 });
    mbWd.addBox(0.0, 2.52, 23.08, 11.6, 4.72, 0.20, colParota, { groundY: 0.16 });

    // Concierge island counter (tucked west X = -4.0) & lounge bench (tucked east X = +4.0) — center walkway wide open!
    mbSt.addCylinder(-4.0, 0.164, 26.2, 0.88, 0.88, 1.04, 16, colStoneMid, { flutes: 10, fluteDepth: 0.05, groundY: 0.16 });
    mbWd.addCylinder(-4.0, 1.204, 26.2, 0.98, 0.98, 0.07, 16, colParota, { groundY: 1.1 });
    mbWd.addBox(4.1, 0.42, 26.2, 0.82, 0.46, 3.00, colTerracotta, { groundY: 0.16 });
    mbSt.addCylinder(2.9, 0.164, 26.2, 0.48, 0.45, 0.36, 14, colStoneLight, { groundY: 0.16 });

    // Rear directory wall with twin bronze elevator/mall doors at Z = +23.25
    for (const ex of [-1.65, 1.65]) {
      mbMt.addBox(ex, 1.68, 23.22, 1.60, 3.02, 0.14, colCopper, { groundY: 0.16 });
      mbMt.addBox(ex, 1.64, 23.30, 1.32, 2.86, 0.06, colCharcoal, { groundY: 0.16 });
    }
    mbOl.addBox(0.0, 3.55, 23.26, 5.20, 0.08, 0.06, colAmber, { groundY: 3.3, aoStrength: 0.02 });

    // Twin warm-amber OLED halo chandeliers inside vestibule
    for (const cz of [25.0, 27.9]) {
      mbMt.addCylinder(0.0, 4.02, cz, 0.024, 0.024, 0.72, 8, colCopper, { groundY: 3.9 });
      mbOl.addRing(0.0, 3.96, cz, 0.72, 0.84, 0.06, 22, colAmber, { groundY: 3.8, aoStrength: 0.02 });
      mbOl.addRing(0.0, 3.74, cz, 0.36, 0.46, 0.05, 18, colOrange, { groundY: 3.6, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Shared Architectural Helpers for Both Facade Blocks
  const addBalcony = (pools, bx, by, bz, nx, nz) => {
    const yaw = Math.atan2(nx, nz);
    const mbSt = pools.stone.get(180);
    const mbGl = pools.glass.get(100);
    const mbMt = pools.metal.get(700);
    const mbPl = pools.plant.get(400);
    const mbOl = pools.glow.get(80);

    // Recessed window opening frame & bronze mullion
    mbGl.addBox(bx + nx * 0.04, by + 1.15, bz + nz * 0.04, 1.92, 2.08, 0.08, colAmber, { yaw, groundY: by });
    mbMt.addBox(bx + nx * 0.08, by + 1.15, bz + nz * 0.08, 0.07, 2.08, 0.12, colCharcoal, { yaw, groundY: by });
    mbSt.addBox(bx + nx * 0.09, by + 2.24, bz + nz * 0.09, 2.24, 0.16, 0.22, colStoneLight, { yaw, groundY: by + 2.0 });

    // Cantilevered balcony slab + warm soffit cove strip
    mbSt.addBox(bx + nx * 0.50, by + 0.08, bz + nz * 0.50, 2.46, 0.16, 0.96, colStoneLight, { yaw, groundY: by });
    mbOl.addBox(bx + nx * 0.80, by - 0.01, bz + nz * 0.80, 1.96, 0.025, 0.05, colAmber, { yaw, groundY: by - 0.1, aoStrength: 0.04 });

    // Corner terracotta planter box + jade shrubs
    const plX = bx + nx * 0.72 + nz * 0.76;
    const plZ = bz + nz * 0.72 - nx * 0.76;
    mbSt.addBox(plX, by + 0.30, plZ, 0.72, 0.30, 0.30, colTerracotta, { yaw, groundY: by });
    mbPl.addSphere(plX - nz * 0.16, by + 0.54, plZ + nx * 0.16, 0.19, 0.16, 0.19, 5, 6, colJade, { groundY: by + 0.3 });
    mbPl.addSphere(plX + nz * 0.16, by + 0.56, plZ - nx * 0.16, 0.18, 0.18, 0.18, 5, 6, colFoliage, { groundY: by + 0.3 });

    // Wrought-iron top rail + balusters
    const rxL = bx + nx * 0.92 - nz * 1.14;
    const rzL = bz + nz * 0.92 + nx * 1.14;
    const rxR = bx + nx * 0.92 + nz * 1.14;
    const rzR = bz + nz * 0.92 - nx * 1.14;
    const bxL = bx + nx * 0.08 - nz * 1.14;
    const bzL = bz + nz * 0.08 + nx * 1.14;
    const bxR = bx + nx * 0.08 + nz * 1.14;
    const bzR = bz + nz * 0.08 - nx * 1.14;

    mbMt.addTube(
      [[bxL, by + 1.00, bzL], [rxL, by + 1.00, rzL], [rxR, by + 1.00, rzR], [bxR, by + 1.00, bzR]],
      0.025,
      5,
      colCharcoal,
      { groundY: by }
    );
    for (let sp = -3; sp <= 3; sp++) {
      const t = (sp + 3) / 6;
      mbMt.addCylinder(rxL + (rxR - rxL) * t, by + 0.16, rzL + (rzR - rzL) * t, 0.015, 0.015, 0.84, 5, colSlateDark, {
        groundY: by,
        capTop: false,
        capBottom: false,
      });
    }
  };

  const addGroundStoreBay = (pools, wx, wz, nx, nz, isPorton = false, isWider = false) => {
    const yaw = Math.atan2(nx, nz);
    if (isPorton) {
      pools.wood.get(240).addBox(wx + nx * 0.08, 1.62, wz + nz * 0.08, isWider ? 4.4 : 4.0, 2.90, 0.14, colParota, { yaw, groundY: 0.16 });
      pools.stone.get(160).addBox(wx + nx * 0.16, 3.16, wz + nz * 0.16, isWider ? 4.8 : 4.4, 0.24, 0.36, colStoneMid, { yaw, groundY: 2.9 });
      pools.metal.get(160).addBox(wx + nx * 0.17, 1.62, wz + nz * 0.17, 0.08, 2.86, 0.10, colCharcoal, { yaw, groundY: 0.16 });
    } else {
      pools.glass.get(120).addBox(wx + nx * 0.05, 1.92, wz + nz * 0.05, 2.55, 2.75, 0.08, colAmber, { yaw, groundY: 0.16 });
      pools.metal.get(180).addBox(wx + nx * 0.44, 3.42, wz + nz * 0.44, 2.82, 0.12, 0.88, colCharcoal, { yaw, groundY: 3.1 });
      pools.stone.get(120).addBox(wx + nx * 0.12, 0.38, wz + nz * 0.12, 2.72, 0.40, 0.24, colStoneMid, { yaw, groundY: 0.16 });
    }
  };

  // Volume Specifications (shared with azoteas!)
  const southVolumes = [
    { name: "galerias_s_west_wing", x0: -27.5, x1: -16.8, z0: 6.0, z1: 30.0, h: 8.8, floors: 2, col: colStoneLight, whiteRoof: false, tileAccent: true },
    { name: "galerias_s_mid_west", x0: -16.8, x1: -6.2, z0: 6.0, z1: 30.0, h: 12.6, floors: 3, col: colStoneWarm, whiteRoof: true, tileAccent: false },
    { name: "galerias_s_central_pavilion", x0: -6.2, x1: 6.2, z0: 6.0, z1: 30.0, h: 16.0, floors: 4, col: colStoneLight, whiteRoof: true, tileAccent: false },
    { name: "galerias_s_mid_east", x0: 6.2, x1: 16.8, z0: 6.0, z1: 30.0, h: 12.2, floors: 3, col: colStoneMid, whiteRoof: true, tileAccent: false },
    { name: "galerias_s_east_wing", x0: 16.8, x1: 27.5, z0: 6.0, z1: 30.0, h: 8.4, floors: 2, col: colTerracotta, whiteRoof: false, tileAccent: true },
  ];

  const northVolumes = [
    { name: "galerias_n_west_terrace", x0: -27.5, x1: -17.0, z0: -34.0, z1: -6.0, h: 9.0, floors: 2, col: colTerracotta, whiteRoof: false, tileAccent: true },
    { name: "galerias_n_mid_west", x0: -17.0, x1: -5.8, z0: -34.0, z1: -6.0, h: 13.6, floors: 4, col: colStoneLight, whiteRoof: true, tileAccent: false },
    { name: "galerias_n_anchor_hall", x0: -5.8, x1: 6.6, z0: -34.0, z1: -6.0, h: 15.6, floors: 4, col: colStoneWarm, whiteRoof: true, tileAccent: false },
    { name: "galerias_n_mid_east", x0: 6.6, x1: 17.2, z0: -34.0, z1: -6.0, h: 11.4, floors: 3, col: colStoneMid, whiteRoof: true, tileAccent: false },
    { name: "galerias_n_east_corner", x0: 17.2, x1: 27.5, z0: -34.0, z1: -6.0, h: 8.2, floors: 2, col: colStoneLight, whiteRoof: false, tileAccent: true },
  ];

  const buildBlock = (grpName, volumes, opts) => {
    const grp = scene.createMeshGroup(grpName);
    const pools = {
      wall: createPrimPool(grp, matFacade, `${grpName}_walls`),
      stone: createPrimPool(grp, matConcrete, `${grpName}_stone_trim`),
      wood: createPrimPool(grp, matTerraWood, `${grpName}_parota_fins`),
      metal: createPrimPool(grp, matMetal, `${grpName}_wrought_iron`),
      glass: createPrimPool(grp, matGlass, `${grpName}_windows`),
      plant: createPrimPool(grp, matBotanical, `${grpName}_planters`),
      glow: createPrimPool(grp, matWarmOled, `${grpName}_coves`),
    };

    const zFront = volumes[0].z1;
    const zBack = volumes[0].z0;
    const depthZ = zFront - zBack;
    const midZ = (zFront + zBack) * 0.5;
    const isMainEntranceCutout = (x, y) => opts.hasMainEntrance && Math.abs(x) <= 2.02 && y <= 4.38;

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const nuX = opts.hasMainEntrance && vol.name.includes("central") ? 24 : Math.max(12, Math.round(w * 1.4));
      const nvY = Math.max(12, Math.round(vol.h * 1.2));

      // +Z Facade wall (skipCell opens TRUE hollow portal on South central pavilion!)
      addParametricPatch(
        pools.wall,
        nuX,
        nvY,
        (u, v) => {
          const x = vol.x0 + u * w;
          const y = 0.16 + v * vol.h;
          const rib = 0.020 * Math.sin(u * w * Math.PI * 1.5);
          return [x, y, zFront + Math.max(0, rib)];
        },
        (u, v) => (0.16 + v * vol.h < 1.15 ? colStoneMid : vol.col),
        {
          groundY: 0.16,
          uvScaleU: w * 0.5,
          uvScaleV: vol.h * 0.5,
          skipCell: (uM, vM) => isMainEntranceCutout(vol.x0 + uM * w, 0.16 + vM * vol.h),
        }
      );

      // -Z Facade wall
      addParametricPatch(
        pools.wall,
        nuX,
        nvY,
        (u, v) => {
          const x = vol.x1 - u * w;
          const y = 0.16 + v * vol.h;
          const rib = 0.018 * Math.sin(u * w * Math.PI * 1.5);
          return [x, y, zBack - Math.max(0, rib)];
        },
        (u, v) => (0.16 + v * vol.h < 1.15 ? colStoneMid : shadeColor(vol.col, 0.96)),
        { groundY: 0.16, uvScaleU: w * 0.5, uvScaleV: vol.h * 0.5 }
      );

      // Recessed end side caps between stepped volumes
      const mbSw = pools.wall.get(200);
      mbSw.addBox(vol.x0 + 0.12, 0.16 + vol.h * 0.5, midZ, 0.22, vol.h, depthZ - 0.08, vol.col, { groundY: 0.16 });
      mbSw.addBox(vol.x1 - 0.12, 0.16 + vol.h * 0.5, midZ, 0.22, vol.h, depthZ - 0.08, vol.col, { groundY: 0.16 });

      // Floor stringcourse ledges & perimeter cornice molding
      const mbSt = pools.stone.get(1800);
      for (let f = 1; f <= vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        // Never let stringcourse cross the entrance_main cutout (already >= 4.16m or split!)
        if (opts.hasMainEntrance && vol.name.includes("central") && fy < 4.55) {
          mbSt.addBox(-4.15, fy, zFront + 0.12, 4.10, 0.20, 0.28, colStoneLight, { groundY: 3.0 });
          mbSt.addBox(4.15, fy, zFront + 0.12, 4.10, 0.20, 0.28, colStoneLight, { groundY: 3.0 });
        } else {
          mbSt.addBox(cx, fy, zFront + 0.12, w + 0.08, 0.20, 0.28, colStoneLight, { groundY: 3.0 });
        }
        mbSt.addBox(cx, fy, zBack - 0.12, w + 0.08, 0.20, 0.28, colStoneLight, { groundY: 3.0 });
      }
      mbSt.addCorniceProfile(cx, 0.16 + vol.h - 0.36, midZ, 0, 0.38, null, colStoneLight, {
        wrapRect: [w + 0.10, depthZ + 0.10],
        height: 0.36,
        groundY: vol.h,
      });
    }

    // West (-27.5) & East (+27.5) full-block side facades
    for (const [sx, vol] of [[-1, volumes[0]], [1, volumes[volumes.length - 1]]]) {
      const xf = sx * 27.5;
      addParametricPatch(
        pools.wall,
        24,
        14,
        (u, v) => {
          const z = sx > 0 ? zFront - u * depthZ : zBack + u * depthZ;
          const y = 0.16 + v * vol.h;
          return [xf + sx * 0.015 * Math.abs(Math.sin(u * 14 * Math.PI)), y, z];
        },
        (u, v) => (0.16 + v * vol.h < 1.15 ? colStoneMid : vol.col),
        { groundY: 0.16, uvScaleU: depthZ * 0.5, uvScaleV: vol.h * 0.5 }
      );
    }

    // Authentic Guadalajara Ground-Floor Arcades (Portales) on flanking street bays & central pasaje
    if (opts.hasMainEntrance) {
      // +Z Calle Economos flanking arcades (clear of X in [-2.6, +2.6] portal!)
      const mbArc = pools.stone.get(3200);
      mbArc.addArcadeRow(-11.5, 0.16, zFront + 1.05, 3, 3.3, 4.10, 0.55, 0.54, colStoneLight, { segs: 8, groundY: 0.16 });
      mbArc.addArcadeRow(11.5, 0.16, zFront + 1.05, 3, 3.3, 4.10, 0.55, 0.54, colStoneLight, { segs: 8, groundY: 0.16 });
      mbArc.addBox(-11.5, 4.12, zFront + 0.55, 10.1, 0.24, 1.35, colStoneWarm, { groundY: 3.9 });
      mbArc.addBox(11.5, 4.12, zFront + 0.55, 10.1, 0.24, 1.35, colStoneWarm, { groundY: 3.9 });
      // Vertical parota brise-soleil louvers on upper central pavilion
      const mbFn = pools.wood.get(2400);
      for (let fx = -5.6; fx <= 5.6; fx += 0.92) {
        if (Math.abs(fx) < 2.2) continue;
        mbFn.addBox(fx, 10.6, zFront + 0.22, 0.10, 10.2, 0.28, colCopper, { groundY: 5.2 });
      }
      // Ground-floor bays & vehicular portones at X = +-21.0
      addGroundStoreBay(pools, -21.0, zFront, 0, 1, true, false);
      addGroundStoreBay(pools, 21.0, zFront, 0, 1, true, false);
      for (const bx of [-14.8, -11.5, -8.2, 8.2, 11.5, 14.8]) {
        addGroundStoreBay(pools, bx, zFront, 0, 1, false);
      }
      for (const bx of [-22.5, -13.0, -4.0, 4.0, 13.0, 22.5]) {
        addGroundStoreBay(pools, bx, zBack, 0, -1, false);
      }
    } else {
      // North block central-pasaje arcade facing South (+Z = -6.0)
      const mbArc = pools.stone.get(3600);
      mbArc.addArcadeRow(0.0, 0.16, zFront + 1.05, 5, 3.6, 4.10, 0.55, 0.56, colStoneWarm, { segs: 8, groundY: 0.16 });
      mbArc.addBox(0.0, 4.12, zFront + 0.55, 18.2, 0.24, 1.35, colStoneLight, { groundY: 3.9 });
      // Vertical copper fins on North anchor upper levels
      const mbFn = pools.wood.get(2400);
      for (let fx = -5.0; fx <= 5.8; fx += 0.96) {
        mbFn.addBox(fx, 10.2, zFront + 0.22, 0.10, 9.6, 0.28, colParotaLight, { groundY: 5.0 });
      }
      // Rear service porton at X = 0.0 (-Z = -34.0)
      addGroundStoreBay(pools, 0.0, zBack, 0, -1, true, true);
      for (const bx of [-22.0, -13.0, 13.0, 22.0]) {
        addGroundStoreBay(pools, bx, zBack, 0, -1, false);
        addGroundStoreBay(pools, bx, zFront, 0, 1, false);
      }
    }

    // Upper-story wrought-iron balconies on +Z & -Z across all 5 stepped volumes
    const balcXs = [-23.8, -19.8, -13.4, -9.2, -3.6, 0.4, 4.0, 9.4, 13.6, 20.0, 24.0];
    for (const bx of balcXs) {
      const vol = volumes.find((v) => bx >= v.x0 && bx <= v.x1) || volumes[2];
      for (let f = 1; f < vol.floors; f++) {
        const fy = 0.16 + f * (vol.h / vol.floors);
        if (opts.hasMainEntrance && Math.abs(bx) < 3.6 && fy < 5.6) continue;
        addBalcony(pools, bx, fy, zFront, 0, 1);
        addBalcony(pools, bx, fy, zBack, 0, -1);
      }
    }

    // Side balconies (-X = -27.5 & +X = +27.5)
    const sideZs = [zBack + 5.5, midZ, zFront - 5.5];
    for (const bz of sideZs) {
      addGroundStoreBay(pools, -27.5, bz, -1, 0, false);
      addGroundStoreBay(pools, 27.5, bz, 1, 0, false);
      addBalcony(pools, -27.5, 4.45, bz, -1, 0);
      addBalcony(pools, 27.5, 4.45, bz, 1, 0);
    }

    nodeMap.set(grpName, scene.addNode({ name: grpName, mesh: grp.index }));
  };

  // =========================================================================
  // 6. South_Facade_Block_Stepped
  // =========================================================================
  buildBlock("South_Facade_Block_Stepped", southVolumes, { hasMainEntrance: true });

  // =========================================================================
  // 7. North_Facade_Block_Stepped
  // =========================================================================
  buildBlock("North_Facade_Block_Stepped", northVolumes, { hasMainEntrance: false });

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (10 Multi-Level Azoteas + Pitched Tile Roofs + Solar/HVAC/Tinacos)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matTerraWood, "azotea_decks_terracotta");
    const poolParapet = createPrimPool(grp, matFacade, "azotea_parapet_walls");
    const poolStone = createPrimPool(grp, matConcrete, "azotea_copings_curbs");
    const poolMetal = createPrimPool(grp, matMetal, "azotea_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matGlass, "azotea_skylights");

    const allVols = [...southVolumes, ...northVolumes];
    for (let vi = 0; vi < allVols.length; vi++) {
      const vol = allVols[vi];
      const w = vol.x1 - vol.x0;
      const d = vol.z1 - vol.z0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const cz = (vol.z0 + vol.z1) * 0.5;
      const ry = 0.16 + vol.h;

      // Slightly sloped waterproof elastomeric (white/cream) or terracotta roof membrane
      addParametricPatch(
        poolDeck,
        8,
        10,
        (u, v) => [
          vol.x0 + 0.28 + u * (w - 0.56),
          ry + 0.04 + 0.06 * Math.hypot(u - 0.5, v - 0.5),
          vol.z0 + 0.28 + v * (d - 0.56),
        ],
        vol.whiteRoof ? colElastomeric : colTerracotta,
        { groundY: ry, uvScaleU: 4, uvScaleV: 6 }
      );

      // Continuous parapet walls (0.94m tall) + stone coping caps
      const mbP = poolParapet.get(600);
      const mbS = poolStone.get(800);
      const ph = 0.94;
      mbP.addBox(cx, ry + ph * 0.5, vol.z1 - 0.16, w, ph, 0.28, vol.col, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, vol.z0 + 0.16, w, ph, 0.28, vol.col, { groundY: ry });
      mbP.addBox(vol.x0 + 0.16, ry + ph * 0.5, cz, 0.28, ph, d - 0.56, vol.col, { groundY: ry });
      mbP.addBox(vol.x1 - 0.16, ry + ph * 0.5, cz, 0.28, ph, d - 0.56, vol.col, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.04, vol.z1 - 0.16, w + 0.08, 0.08, 0.36, colStoneLight, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.04, vol.z0 + 0.16, w + 0.08, 0.08, 0.36, colStoneLight, { groundY: ry });

      // Pitched terracotta barrel-tile accent pavilion on lower wing corners
      if (vol.tileAccent) {
        poolDeck.get(1600).addPitchedTileRoof(
          cx,
          ry + 0.12,
          cz + (vol.z0 > 0 ? 4.0 : -4.0),
          Math.min(7.8, w - 2.2),
          1.35,
          9.0,
          colTerraDark,
          { overhang: 0.35, tilePitch: 0.65, maxCourses: 12, groundY: ry }
        );
      }

      // Pyramidal bronze-framed skylight (peak kept strictly <= 17.75m overall!)
      const skyH = Math.min(0.88, 17.65 - (ry + 0.38));
      if (skyH > 0.25) {
        mbS.addBox(cx, ry + 0.22, cz, 3.0, 0.32, 3.4, colStoneLight, { groundY: ry });
        poolGlass.get(400).addLathe(cx, ry + 0.38, cz, [[1.75, 0], [1.10, skyH * 0.55], [0.0, skyH]], 4, colAmber, {
          phase: Math.PI * 0.25,
          groundY: ry + 0.34,
        });
      }

      // Tilted Zero-Blue solar water heater / PV array (dark bronze-charcoal racks!)
      const mbMt = poolMetal.get(1600);
      const pvZ = cz + (vol.z0 > 0 ? -5.8 : 5.8);
      for (let r = -1; r <= 1; r++) {
        const px = cx + r * 2.4;
        mbMt.addBox(px, ry + 0.42, pvZ, 1.9, 0.08, 1.4, colCharcoal, { groundY: ry });
        mbMt.addBox(px, ry + 0.58, pvZ - 0.55, 1.7, 0.06, 0.10, colCopper, { groundY: ry });
        mbMt.addCylinder(px - 0.72, ry + 0.04, pvZ - 0.45, 0.04, 0.04, 0.52, 6, colSlateDark, { groundY: ry });
        mbMt.addCylinder(px + 0.72, ry + 0.04, pvZ - 0.45, 0.04, 0.04, 0.52, 6, colSlateDark, { groundY: ry });
        mbMt.addCylinder(px, ry + 0.70, pvZ - 0.50, 0.20, 0.20, 0.08, 10, colStoneLight, { groundY: ry + 0.5 });
      }

      // Screened HVAC mechanical enclosure + condenser fan rings
      const hx = cx - w * 0.22;
      const hz = cz + (vol.z0 > 0 ? -1.8 : 1.8);
      mbMt.addBox(hx, ry + 0.48, hz, 2.2, 0.88, 1.5, colStoneLight, { groundY: ry });
      mbMt.addRing(hx - 0.45, ry + 0.92, hz, 0.22, 0.40, 0.06, 12, colCharcoal, { groundY: ry + 0.85 });
      mbMt.addRing(hx + 0.45, ry + 0.92, hz, 0.22, 0.40, 0.06, 12, colCharcoal, { groundY: ry + 0.85 });
      // Louvered screen slats
      for (let s = -2; s <= 2; s++) {
        mbMt.addBox(hx + s * 0.52, ry + 0.52, hz + 0.92, 0.42, 0.94, 0.04, colCopper, { groundY: ry });
      }

      // Jalisco rooftop tinaco water tank on raised steel frame
      const tx = cx + w * 0.24;
      const tz = cz + (vol.z0 > 0 ? -2.0 : 2.0);
      mbMt.addBox(tx, ry + 0.24, tz, 1.12, 0.40, 1.12, colCharcoal, { groundY: ry });
      mbS.addLathe(
        tx,
        ry + 0.44,
        tz,
        [[0.48, 0.0], [0.52, 0.34], [0.48, 0.66], [0.52, 0.92], [0.18, 1.16], [0.0, 1.20]],
        14,
        vi % 2 === 0 ? colStoneMid : colSlateDark,
        { groundY: ry + 0.4 }
      );
    }

    nodeMap.set(
      "Terracotta_White_Azoteas_Parapets",
      scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index })
    );
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (18 Streetlamps, Bollards, Benches, Wayfinding Totems, Signs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matMetal, "street_poles_bollards");
    const poolWood = createPrimPool(grp, matTerraWood, "street_benches_parota");
    const poolStone = createPrimPool(grp, matConcrete, "wayfinding_totems_stone");
    const poolGlow = createPrimPool(grp, matWarmOled, "streetlamps_warm_oled");

    const mbMt = poolMetal.get(5000);
    const mbWd = poolWood.get(1500);
    const mbSt = poolStone.get(1500);
    const mbOl = poolGlow.get(3000);

    const addStreetlamp = (lx, lz, armDirZ) => {
      mbMt.addLathe(
        lx,
        0.16,
        lz,
        [[0.22, 0.0], [0.20, 0.28], [0.12, 0.58], [0.08, 4.65]],
        12,
        colCharcoal,
        { groundY: 0.16 }
      );
      mbMt.addTube(
        [[lx, 4.72, lz], [lx, 5.15, lz + armDirZ * 0.55], [lx, 5.02, lz + armDirZ * 1.15]],
        0.032,
        6,
        colCopper,
        { groundY: 4.6 }
      );
      mbOl.addLathe(
        lx,
        4.68,
        lz + armDirZ * 1.15,
        [[0.0, 0.0], [0.18, 0.12], [0.22, 0.26], [0.10, 0.34], [0.0, 0.36]],
        12,
        colAmber,
        { groundY: 4.5, aoStrength: 0.03 }
      );
    };

    // 8 lamps along Calle Economos +Z curb (arm arching over roadway)
    for (const lx of [-27.8, -16.8, -10.8, -4.6, 4.6, 10.8, 16.8, 27.8]) {
      addStreetlamp(lx, 35.15, 1);
    }
    // 6 lamps along central pedestrian pasaje (alternating south & north curbs)
    const pasajeXs = [-24.5, -14.5, -4.5, 4.5, 14.5, 24.5];
    for (let i = 0; i < pasajeXs.length; i++) {
      const lx = pasajeXs[i];
      const isSouth = i % 2 === 0;
      addStreetlamp(lx, isSouth ? 3.2 : -3.2, isSouth ? -1 : 1);
    }
    // 4 lamps along rear -Z service street
    for (const lx of [-26.0, -7.5, 7.5, 26.0]) {
      addStreetlamp(lx, -39.15, -1);
    }

    // Protective steel & bronze bollards with warm-amber top collar rings
    const bollardCoords = [
      // Flanking entrance_main plaza apron (leaving X in [-3.2, +3.2] clear!)
      [-4.2, 34.4], [-3.4, 34.4], [3.4, 34.4], [4.2, 34.4],
      // Flanking Calle Economos driveway aprons (+-21)
      [-23.6, 34.6], [-18.4, 34.6], [18.4, 34.6], [23.6, 34.6],
      // 4 outer corners
      [-28.4, 34.0], [28.4, 34.0], [-28.4, -38.0], [28.4, -38.0],
      // Central crosswalk bollards
      [-3.2, 3.2], [3.2, 3.2], [-3.2, -3.2], [3.2, -3.2],
      // Rear loading apron
      [-3.0, -38.6], [3.0, -38.6],
    ];
    for (const [bx, bz] of bollardCoords) {
      mbMt.addCylinder(bx, 0.16, bz, 0.09, 0.08, 0.84, 10, colCharcoal, { groundY: 0.16 });
      mbOl.addCylinder(bx, 0.86, bz, 0.084, 0.084, 0.09, 10, colOrange, { groundY: 0.8, aoStrength: 0.04 });
      mbMt.addSphere(bx, 1.00, bz, 0.082, 0.045, 0.082, 5, 8, colCopper, { groundY: 0.9 });
    }

    // Parota-slat promenade benches + cylindrical trash receptacles along +Z & central pasaje
    for (const [bx, bz] of [[-17.2, 32.0], [-10.8, 32.0], [10.8, 32.0], [17.2, 32.0], [-14.0, 4.4], [14.0, 4.4], [-14.0, -4.4], [14.0, -4.4]]) {
      mbWd.addBox(bx, 0.56, bz, 2.0, 0.08, 0.54, colParotaLight, { groundY: 0.16 });
      mbWd.addBox(bx, 0.82, bz + (bz > 30 ? -0.22 : (bz > 0 ? 0.22 : -0.22)), 2.0, 0.24, 0.06, colParota, { groundY: 0.16 });
      mbMt.addBox(bx - 0.80, 0.34, bz, 0.10, 0.36, 0.50, colCharcoal, { groundY: 0.16 });
      mbMt.addBox(bx + 0.80, 0.34, bz, 0.10, 0.36, 0.50, colCharcoal, { groundY: 0.16 });
    }
    for (const [tx, tz] of [[-5.6, 33.0], [5.6, 33.0], [-26.0, 4.3], [26.0, 4.3]]) {
      mbMt.addCylinder(tx, 0.16, tz, 0.24, 0.24, 0.78, 12, colSlateDark, { groundY: 0.16 });
      mbMt.addRing(tx, 0.94, tz, 0.16, 0.26, 0.06, 12, colCopper, { groundY: 0.8 });
    }

    // 2 Corner "Calle Economos" blade street-sign standards + 2 Plaza Galerias directory totems
    for (const sx of [-1, 1]) {
      const px = sx * 29.8;
      const pz = 34.8;
      mbMt.addCylinder(px, 0.16, pz, 0.06, 0.05, 3.15, 10, colCharcoal, { groundY: 0.16 });
      mbMt.addBox(px - sx * 0.42, 2.98, pz, 0.92, 0.26, 0.06, colCharcoal, { groundY: 2.7 });
      mbOl.addBox(px - sx * 0.42, 2.98, pz + 0.036, 0.84, 0.18, 0.02, colAmber, { groundY: 2.7, aoStrength: 0.02 });
      mbMt.addBox(px, 2.66, pz - 0.42, 0.06, 0.26, 0.92, colCharcoal, { groundY: 2.4 });
      mbOl.addBox(px + sx * 0.036, 2.66, pz - 0.42, 0.02, 0.18, 0.84, colCopper, { groundY: 2.4, aoStrength: 0.02 });

      // Wayfinding monolith totem flanking entrance_main (clear of arcade piers & portal)
      const tx = sx * 4.8;
      const tz = 32.8;
      mbSt.addBox(tx, 1.38, tz, 0.92, 2.44, 0.34, colStoneLight, { groundY: 0.16 });
      mbMt.addBox(tx, 1.38, tz, 0.98, 2.48, 0.20, colCharcoal, { groundY: 0.16 });
      mbOl.addBox(tx, 2.15, tz + 0.18, 0.72, 0.18, 0.03, colOrange, { groundY: 1.8, aoStrength: 0.02 });
      mbOl.addBox(tx, 1.35, tz + 0.18, 0.66, 0.82, 0.02, colAmber, { groundY: 0.8, aoStrength: 0.02 });
    }

    nodeMap.set(
      "Streetlamps_Bollards_Signage",
      scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index })
    );
  }

  // Exact root / child hierarchy matching WORK_QUEUE.json requiredParts + entrance_main (no duplicates!)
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
        localZ: 30.0,
        widthM: 4.0,
        heightM: 4.2,
        hollowDepthM: 7.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC87();
