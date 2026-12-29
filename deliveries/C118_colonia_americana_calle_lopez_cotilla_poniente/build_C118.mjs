#!/usr/bin/env node
/**
 * Wave-6 Corridor Shard Builder: C118
 * Colonia Americana Calle Lopez Cotilla Poniente (Guadalajara, Jalisco)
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
const SHARD_ID = "C118";
const BUILDER_NAME = "build_C118.mjs";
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

  const gridPts = new Array(needed);
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      gridPts[iv * (nu + 1) + iu] = evalPos(u, v, iu, iv);
    }
  }

  const vIds = new Int32Array(needed);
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

function buildC118() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C118_Colonia_Americana_Lopez_Cotilla_Poniente");

  // Warm Zero-Blue Colonia Americana PBR Materials
  const matRoad = scene.addMaterial("Asfalto_Adoquin_LopezCotilla", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matStone = scene.addMaterial("Cantera_Concreto_Banqueta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matFacade = scene.addMaterial("Fachadas_Colonia_Americana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerraWood = scene.addMaterial("Terracota_Parota_Azoteas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Forjada_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.34,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Recesado", {
    baseColorFactor: [0.36, 0.29, 0.21, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Tactil_Y_Luminarias_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.92, 0.54, 0.14],
    doubleSided: true,
  });

  // Strictly Zero-Blue Linear Palette matching WORK_QUEUE paletteHexes
  const colCream = hexToLinear("#E3D4BE");
  const colIvory = hexToLinear("#EFE5D5");
  const colSandstone = hexToLinear("#C48A5A");
  const colTerra = hexToLinear("#7E3F2B");
  const colBrickWarm = hexToLinear("#A85638");
  const colCharcoal = hexToLinear("#3B3734");
  const colAsphalt = hexToLinear("#2E2A27");
  const colCobbleDark = hexToLinear("#4A3D34");
  const colCobbleWarm = hexToLinear("#635144");
  const colJade = hexToLinear("#2D6A4F");
  const colLeafMid = hexToLinear("#3F7A56");
  const colOchre = hexToLinear("#D8914E");
  const colAmber = hexToLinear("#FFB74D");
  const colTactileYellow = hexToLinear("#E8A830");
  const colPrimavera = hexToLinear("#EFA932");
  // Warm rose-mauve sunset jacaranda blossom (R > B so strictly Zero-Blue OLED safe!)
  const colJacaranda = hexToLinear("#9A5E73");
  const colParota = hexToLinear("#6B4226");
  const colParotaLight = hexToLinear("#8E5934");
  const colBronze = hexToLinear("#9A6B3F");
  const colSidewalk = hexToLinear("#CEC3B2");
  const colSidewalkAlt = hexToLinear("#C3B6A2");
  const colCurb = hexToLinear("#8B8073");
  const colSoil = hexToLinear("#4A372A");

  // Corridor Geometry Constants:
  //   Exact Parcel: X in [-34.0, +34.0] (68.0m), Z in [-46.0, +46.0] (92.0m), base Y = 0.0000m
  //   Central East-West Street (Calle Manuel Lopez Cotilla): Z in [-5.5, +5.5] (11.0m carriageway)
  //   North Block Banqueta (0.16m): X in [-31.0, +31.0], Z in [-40.0, -5.5]
  //   North Block Buildings:        X in [-28.0, +28.0], Z in [-37.0, -10.5]
  //     -> Street-front facade at Z = -10.50 facing +Z onto Calle Manuel Lopez Cotilla!
  //     -> Open walkable entrance_main at (localX = 0.0, localZ = -10.50), width 3.60m, height 4.00m, depth 6.20m!
  //   South Block Banqueta (0.16m): X in [-31.0, +31.0], Z in [+5.5, +40.0]
  //   South Block Buildings:        X in [-28.0, +28.0], Z in [+10.5, +37.0]
  //   Rear Cross Lanes: Z in [-46.0, -40.0] and [+40.0, +46.0]
  //   Side Cross Streets: X in [-34.0, -31.0] and [+31.0, +34.0]

  const SIDEWALK_Y = 0.16;
  const NORTH_FRONT_Z = -10.5;
  const NORTH_BACK_Z = -37.0;
  const SOUTH_FRONT_Z = 10.5;
  const SOUTH_BACK_Z = 37.0;
  const BLOCK_HALF_X = 28.0;
  const WALK_HALF_X = 31.0;

  const ENTRANCE_HALF_W = 1.80; // 3.60m clear width (>= 2.8m)
  const ENTRANCE_TOP_Y = 4.16;  // 4.00m clear height above 0.16m banqueta (>= 3.4m)
  const ENTRANCE_DEPTH = 6.20;  // 6.20m hollow walkable vestibule (>= 4.8m)

  // Driveway positions (clear of entrance_main at X=0 and corners |X|>27)
  const NORTH_DRIVEWAYS_FRONT = [-20.5, 20.5];
  const SOUTH_DRIVEWAYS_FRONT = [-19.5, 19.5];
  const REAR_DRIVEWAYS = [-10.0, 10.0];
  const DRIVE_HALF_W = 2.0;

  const nodeMap = new Map();

  // Architectural Volume Definitions (stepped 2-to-5-story Colonia Americana blocks, max height <= 17.85m)
  const northVolumes = [
    { name: "n_casona_west", x0: -28.0, x1: -17.6, h: 9.8, floors: 3, col: colBrickWarm, trim: colCream, roof: "terra", style: "porfirian" },
    { name: "n_deco_mid_w", x0: -17.6, x1: -6.8, h: 13.4, floors: 4, col: colCream, trim: colSandstone, roof: "white", style: "deco" },
    { name: "n_amer_central", x0: -6.8, x1: 6.8, h: 16.4, floors: 5, col: colSandstone, trim: colIvory, roof: "white", style: "eclectic" },
    { name: "n_gallery_mid_e", x0: 6.8, x1: 17.8, h: 12.6, floors: 4, col: colIvory, trim: colTerra, roof: "terra", style: "porfirian" },
    { name: "n_corner_east", x0: 17.8, x1: 28.0, h: 8.6, floors: 2, col: colTerra, trim: colCream, roof: "terra", style: "casona" },
  ];

  const southVolumes = [
    { name: "s_corner_west", x0: -28.0, x1: -17.2, h: 12.2, floors: 4, col: colCream, trim: colTerra, roof: "terra", style: "porfirian" },
    { name: "s_cafe_mid_w", x0: -17.2, x1: -6.2, h: 8.4, floors: 2, col: colOchre, trim: colIvory, roof: "terra", style: "casona" },
    { name: "s_tower_central", x0: -6.2, x1: 6.4, h: 16.1, floors: 5, col: colIvory, trim: colSandstone, roof: "white", style: "deco" },
    { name: "s_lofts_mid_e", x0: 6.4, x1: 17.4, h: 13.6, floors: 4, col: colBrickWarm, trim: colCream, roof: "white", style: "eclectic" },
    { name: "s_casona_east", x0: 17.4, x1: 28.0, h: 10.2, floors: 3, col: colSandstone, trim: colIvory, roof: "terra", style: "porfirian" },
  ];

  // Helper: Check if point sits inside a recessed driveway zone
  const inDriveway = (x, z) => {
    if (z >= -10.5 && z <= -5.5) {
      return NORTH_DRIVEWAYS_FRONT.some((dx) => Math.abs(x - dx) < DRIVE_HALF_W);
    }
    if (z >= 5.5 && z <= 10.5) {
      return SOUTH_DRIVEWAYS_FRONT.some((dx) => Math.abs(x - dx) < DRIVE_HALF_W);
    }
    if (z >= -40.0 && z <= -37.0) {
      return REAR_DRIVEWAYS.some((dx) => Math.abs(x - dx) < DRIVE_HALF_W);
    }
    if (z >= 37.0 && z <= 40.0) {
      return REAR_DRIVEWAYS.some((dx) => Math.abs(x - dx) < DRIVE_HALF_W);
    }
    return false;
  };

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Base Roadway Y=0.0000 + Raised 0.16m Concrete Banquetas & Beveled Curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matRoad, "c118_asphalt_roadway");
    const poolWalk = createPrimPool(grp, matStone, "c118_banqueta_016m_curbs");
    const poolPaint = createPrimPool(grp, matWarmOled, "c118_road_markings_amber");
    const poolIron = createPrimPool(grp, matIron, "c118_manhole_covers");

    // Continuous parcel base plate anchored cleanly at Y = 0.0000 m (68.0m x 92.0m)
    poolRoad.get(64).addBox(0.0, 0.006, 0.0, 68.0, 0.012, 92.0, colAsphalt, { groundY: 0.0 });

    // Crowned Calle Manuel Lopez Cotilla main roadway (Z in [-5.5, +5.5], X in [-34, +34])
    addParametricPatch(
      poolRoad,
      68,
      14,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -5.5 + v * 11.0;
        const crown = 0.022 * Math.sin(v * Math.PI);
        const gutter = v < 0.16 || v > 0.84 ? 0.010 * Math.abs(Math.sin(x * Math.PI * 1.4)) : 0.0;
        return [x, 0.012 + crown + gutter, z];
      },
      (u, v) => {
        if (v < 0.16 || v > 0.84) {
          return (Math.floor(u * 68) + Math.floor(v * 14)) % 2 === 0 ? colCobbleDark : colCobbleWarm;
        }
        return colAsphalt;
      },
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 5.5 }
    );

    // Cobblestone rear service lanes (Z in [-46, -40] and [+40, +46])
    for (const zStart of [-46.0, 40.0]) {
      addParametricPatch(
        poolRoad,
        48,
        8,
        (u, v) => {
          const x = -34.0 + u * 68.0;
          const z = zStart + v * 6.0;
          const pillow = 0.012 * Math.abs(Math.sin(u * Math.PI * 34) * Math.sin(v * Math.PI * 4));
          return [x, 0.012 + pillow, z];
        },
        (u, v) => ((Math.floor(u * 34) + Math.floor(v * 4)) % 2 === 0 ? colCobbleDark : colCobbleWarm),
        { groundY: 0.0, uvScaleU: 34, uvScaleV: 3 }
      );
    }

    // Center dashed warm-amber lane stripes, bike-lane buffer line, and zebra crosswalks at East/West ends
    const mbPt = poolPaint.get(2400);
    for (let dx = -24; dx <= 24; dx += 4.0) {
      mbPt.addBox(dx, 0.036, 0.0, 2.0, 0.008, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.05 });
    }
    mbPt.addBox(0.0, 0.032, -3.55, 58.0, 0.008, 0.12, colJade, { groundY: 0.0, aoStrength: 0.05 });
    mbPt.addBox(0.0, 0.032, 3.55, 58.0, 0.008, 0.12, colJade, { groundY: 0.0, aoStrength: 0.05 });

    for (const cx of [-30.0, 30.0]) {
      for (let kz = -4.5; kz <= 4.5; kz += 0.90) {
        mbPt.addBox(cx, 0.035, kz, 2.2, 0.010, 0.44, colIvory, { groundY: 0.0, aoStrength: 0.05 });
      }
    }

    // Cast-iron manhole covers along asphalt centerline
    const mbIr = poolIron.get(1024);
    for (const mx of [-18.0, -4.5, 11.0, 23.0]) {
      mbIr.addCylinder(mx, 0.024, 1.4, 0.42, 0.40, 0.016, 16, colCharcoal, { groundY: 0.0 });
      mbIr.addCylinder(mx, 0.024, -42.8, 0.36, 0.34, 0.016, 14, colCharcoal, { groundY: 0.0 });
    }

    // Raised 0.16m Concrete Banquetas with beveled curb transitions & driveway dips
    const isCornerSlope = (x, z) =>
      Math.abs(x) > WALK_HALF_X - 2.3 &&
      ((z > -7.8 && z <= -5.5) || (z < -37.8 && z >= -40.0) || (z < 7.8 && z >= 5.5) || (z > 37.8 && z <= 40.0));

    const getWalkY = (x, z) => {
      if (isCornerSlope(x, z)) {
        const tx = clamp((WALK_HALF_X - Math.abs(x)) / 2.3, 0, 1);
        const tz = z < 0
          ? (z > -15 ? clamp((Math.abs(z) - 5.5) / 2.3, 0, 1) : clamp((40.0 - Math.abs(z)) / 2.2, 0, 1))
          : (z < 15 ? clamp((z - 5.5) / 2.3, 0, 1) : clamp((40.0 - z) / 2.2, 0, 1));
        return 0.025 + 0.135 * Math.min(1, (tx + tz) * 0.65);
      }
      if (inDriveway(x, z)) {
        if (z >= -10.5 && z <= -5.5) return 0.025 + 0.135 * clamp((-5.5 - z) / 3.4, 0, 1);
        if (z >= 5.5 && z <= 10.5) return 0.025 + 0.135 * clamp((z - 5.5) / 3.4, 0, 1);
        if (z >= -40.0 && z <= -37.0) return 0.025 + 0.135 * clamp((z + 40.0) / 2.4, 0, 1);
        if (z >= 37.0 && z <= 40.0) return 0.025 + 0.135 * clamp((40.0 - z) / 2.4, 0, 1);
      }
      return SIDEWALK_Y;
    };

    const addWalkStrip = (x0, x1, z0, z1, nu, nv) => {
      addParametricPatch(
        poolWalk,
        nu,
        nv,
        (u, v) => {
          const x = x0 + u * (x1 - x0);
          const z = z0 + v * (z1 - z0);
          return [x, getWalkY(x, z), z];
        },
        (u, v, p) => {
          if (p[1] < 0.145) return colIvory;
          const tileX = Math.floor((p[0] + 40) / 1.5);
          const tileZ = Math.floor((p[2] + 50) / 1.5);
          return (tileX + tileZ) % 2 === 0 ? colSidewalk : colSidewalkAlt;
        },
        { groundY: 0.0, uvScaleU: (x1 - x0) * 0.5, uvScaleV: (z1 - z0) * 0.5 }
      );
    };

    // North Block Banquetas (front 5.0m, rear 3.0m, left/right 3.0m)
    addWalkStrip(-WALK_HALF_X, WALK_HALF_X, -10.5, -5.5, 62, 8);
    addWalkStrip(-WALK_HALF_X, WALK_HALF_X, -40.0, -37.0, 56, 5);
    addWalkStrip(-WALK_HALF_X, -BLOCK_HALF_X, -37.0, -10.5, 5, 24);
    addWalkStrip(BLOCK_HALF_X, WALK_HALF_X, -37.0, -10.5, 5, 24);

    // South Block Banquetas (front 5.0m, rear 3.0m, left/right 3.0m)
    addWalkStrip(-WALK_HALF_X, WALK_HALF_X, 5.5, 10.5, 62, 8);
    addWalkStrip(-WALK_HALF_X, WALK_HALF_X, 37.0, 40.0, 56, 5);
    addWalkStrip(-WALK_HALF_X, -BLOCK_HALF_X, 10.5, 37.0, 5, 24);
    addWalkStrip(BLOCK_HALF_X, WALK_HALF_X, 10.5, 37.0, 5, 24);

    // Beveled outer vertical curb skirts around both blocks (0.16m tall with angled top chamfer)
    const mbCb = poolWalk.get(2000);
    const addBeveledCurbRunX = (zOuter, zDir, xStart, xEnd, skipZones = []) => {
      const segs = [];
      let cursor = xStart;
      const sorted = skipZones.slice().sort((a, b) => a[0] - b[0]);
      for (const [s0, s1] of sorted) {
        if (s0 > cursor + 0.1) segs.push([cursor, s0]);
        cursor = Math.max(cursor, s1);
      }
      if (xEnd > cursor + 0.1) segs.push([cursor, xEnd]);
      for (const [a, b] of segs) {
        const len = b - a;
        const cx = (a + b) * 0.5;
        mbCb.addBox(cx, 0.068, zOuter, len, 0.136, 0.24, colCurb, { groundY: 0.0 });
        mbCb.addBox(cx, 0.148, zOuter + zDir * 0.03, len, 0.026, 0.18, colCream, { groundY: 0.0 });
      }
    };

    const nFrontSkips = [[-WALK_HALF_X, -WALK_HALF_X + 2.2], ...NORTH_DRIVEWAYS_FRONT.map((d) => [d - DRIVE_HALF_W, d + DRIVE_HALF_W]), [WALK_HALF_X - 2.2, WALK_HALF_X]];
    const sFrontSkips = [[-WALK_HALF_X, -WALK_HALF_X + 2.2], ...SOUTH_DRIVEWAYS_FRONT.map((d) => [d - DRIVE_HALF_W, d + DRIVE_HALF_W]), [WALK_HALF_X - 2.2, WALK_HALF_X]];
    const rearSkips = [[-WALK_HALF_X, -WALK_HALF_X + 2.2], ...REAR_DRIVEWAYS.map((d) => [d - DRIVE_HALF_W, d + DRIVE_HALF_W]), [WALK_HALF_X - 2.2, WALK_HALF_X]];

    addBeveledCurbRunX(-5.58, -1, -WALK_HALF_X, WALK_HALF_X, nFrontSkips);
    addBeveledCurbRunX(-39.92, 1, -WALK_HALF_X, WALK_HALF_X, rearSkips);
    addBeveledCurbRunX(5.58, 1, -WALK_HALF_X, WALK_HALF_X, sFrontSkips);
    addBeveledCurbRunX(39.92, -1, -WALK_HALF_X, WALK_HALF_X, rearSkips);

    // Side beveled curbs along X = ±30.92
    for (const sx of [-1, 1]) {
      mbCb.addBox(sx * 30.92, 0.068, -22.75, 0.24, 0.136, 30.2, colCurb, { groundY: 0.0 });
      mbCb.addBox(sx * 30.89, 0.148, -22.75, 0.18, 0.026, 30.2, colCream, { groundY: 0.0 });
      mbCb.addBox(sx * 30.92, 0.068, 22.75, 0.24, 0.136, 30.2, colCurb, { groundY: 0.0 });
      mbCb.addBox(sx * 30.89, 0.148, 22.75, 0.18, 0.026, 30.2, colCream, { groundY: 0.0 });
    }

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 Beveled Corner ADA Ramps + Warm Yellow Truncated Tactile Domes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolBase = createPrimPool(grp, matStone, "c118_ada_ramp_flares");
    const poolTact = createPrimPool(grp, matWarmOled, "c118_ada_tactile_domes");

    const mbBs = poolBase.get(2000);
    const mbTc = poolTact.get(12000);

    const corners = [
      [-29.9, -6.5, -1, 1], [29.9, -6.5, 1, 1],
      [-29.9, -38.9, -1, -1], [29.9, -38.9, 1, -1],
      [-29.9, 6.5, -1, -1], [29.9, 6.5, 1, -1],
      [-29.9, 38.9, -1, 1], [29.9, 38.9, 1, 1],
    ];

    for (const [cx, cz, sx, sz] of corners) {
      // Concrete flared ramp apron collar
      mbBs.addBox(cx, 0.068, cz, 1.80, 0.088, 1.60, colIvory, { groundY: 0.0 });
      // Yellow tactile warning mat + raised truncated dome grid (5x5 domes!)
      mbTc.addBox(cx, 0.116, cz, 1.44, 0.022, 1.24, colTactileYellow, { groundY: 0.05, aoStrength: 0.06 });
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          mbTc.addCylinder(
            cx + ix * 0.25,
            0.127,
            cz + iz * 0.22,
            0.036,
            0.024,
            0.018,
            8,
            colAmber,
            { groundY: 0.10, capBottom: false }
          );
        }
      }
      // Tactile guide strip extending inward along the sidewalk axis
      mbTc.addBox(cx - sx * 1.15, 0.162, cz - sz * 0.35, 0.90, 0.014, 0.32, colTactileYellow, { groundY: 0.14, aoStrength: 0.05 });
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (6 Sloped Cochera Aprons + Trench Drains + Curb Wings)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolStone = createPrimPool(grp, matStone, "c118_driveway_aprons");
    const poolIron = createPrimPool(grp, matIron, "c118_trench_grates");

    const mbSt = poolStone.get(2500);
    const mbIr = poolIron.get(3000);

    const addApron = (dx, zCurb, zSignInward, depth) => {
      // Flared triangular/sloped curb cheek wings
      for (const side of [-1, 1]) {
        mbSt.addBox(dx + side * (DRIVE_HALF_W + 0.16), 0.09, zCurb + zSignInward * (depth * 0.45), 0.32, 0.14, depth * 0.90, colCurb, { groundY: 0.0 });
      }
      // Fluted concrete ramp grooves for tire grip
      for (let k = -4; k <= 4; k++) {
        mbSt.addBox(dx, 0.05 + (k + 4) * 0.012, zCurb + zSignInward * (0.35 + (k + 4) * (depth - 0.8) / 8), DRIVE_HALF_W * 1.92, 0.022, 0.24, colIvory, { groundY: 0.0 });
      }
      // Cast-iron storm trench drain grate across apron throat
      const zGrate = zCurb + zSignInward * (depth - 0.38);
      for (let gx = -DRIVE_HALF_W + 0.22; gx <= DRIVE_HALF_W - 0.22; gx += 0.34) {
        mbIr.addBox(dx + gx, 0.155, zGrate, 0.16, 0.022, 0.32, colCharcoal, { groundY: 0.12 });
      }
    };

    for (const dx of NORTH_DRIVEWAYS_FRONT) addApron(dx, -5.5, -1, 4.8);
    for (const dx of SOUTH_DRIVEWAYS_FRONT) addApron(dx, 5.5, 1, 4.8);
    for (const dx of REAR_DRIVEWAYS) {
      addApron(dx, -40.0, 1, 2.8);
      addApron(dx, 40.0, -1, 2.8);
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (16 Stone-Curbed Sidewalk Tree Pits + Lush Jacaranda, Primavera & Ficus)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolWell = createPrimPool(grp, matStone, "c118_tree_pit_curbs");
    const poolGrate = createPrimPool(grp, matIron, "c118_tree_pit_grates");
    const poolTrees = createPrimPool(grp, matFoliage, "c118_jacaranda_primavera_canopies");

    // Strictly inside concrete banquetas, clear of asphalt, entrance_main (X=0, Z=-10.5), and driveways!
    const treePits = [
      // North main sidewalk (Z = -7.25, banqueta spans -10.5..-5.5)
      [-26.0, -7.25, "primavera"], [-15.0, -7.25, "jacaranda"], [-7.8, -7.25, "ficus"],
      [7.8, -7.25, "jacaranda"], [15.0, -7.25, "primavera"], [26.0, -7.25, "ficus"],
      // South main sidewalk (Z = +7.25, banqueta spans +5.5..+10.5)
      [-26.0, 7.25, "jacaranda"], [-14.2, 7.25, "primavera"], [-5.2, 7.25, "ficus"],
      [5.2, 7.25, "jacaranda"], [14.2, 7.25, "primavera"], [26.0, 7.25, "jacaranda"],
      // Side banquetas (X = ±29.5)
      [-29.5, -22.5, "ficus"], [29.5, -22.5, "primavera"],
      [-29.5, 22.5, "primavera"], [29.5, 22.5, "jacaranda"],
    ];

    for (let i = 0; i < treePits.length; i++) {
      const [tx, tz, species] = treePits[i];
      const mbW = poolWell.get(512);
      const mbG = poolGrate.get(512);

      // Raised stone tree-pit curb border + recessed dark soil disc
      mbW.addRing(tx, SIDEWALK_Y, tz, 0.72, 1.00, 0.16, 16, colCurb, { groundY: SIDEWALK_Y });
      mbW.addCylinder(tx, SIDEWALK_Y, tz, 0.72, 0.72, 0.04, 14, colSoil, { groundY: SIDEWALK_Y, capBottom: false });
      mbG.addRing(tx, SIDEWALK_Y + 0.04, tz, 0.34, 0.70, 0.02, 16, colCharcoal, { groundY: SIDEWALK_Y });

      const foliageCol = species === "jacaranda"
        ? colJacaranda
        : species === "primavera"
          ? colPrimavera
          : colLeafMid;

      poolTrees.get(4000).addTreeCluster(
        tx,
        SIDEWALK_Y + 0.02,
        tz,
        1,
        0.55,
        7.8 + (i % 3) * 0.95,
        colParota,
        foliageCol,
        {
          seed: 1180 + i * 71,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: SIDEWALK_Y,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // Helper to build a richly sculpted Colonia Americana Balcony
  const addAmericanaBalcony = (pools, bx, by, bz, nx, nz, width = 2.2) => {
    const yaw = Math.atan2(nx, nz);
    const mbSt = pools.stone.get(360);
    const mbGl = pools.glass.get(180);
    const mbIr = pools.iron.get(900);
    const mbPl = pools.foliage.get(450);

    // Recessed door glazing & timber-frame lintel
    mbGl.addBox(bx + nx * 0.05, by + 1.12, bz + nz * 0.05, width * 0.68, 2.08, 0.08, colAmber, { yaw, groundY: by });
    mbIr.addBox(bx + nx * 0.08, by + 1.12, bz + nz * 0.08, 0.06, 2.08, 0.12, colCharcoal, { yaw, groundY: by });
    mbSt.addBox(bx + nx * 0.12, by + 2.24, bz + nz * 0.12, width * 0.80, 0.18, 0.24, colCream, { yaw, groundY: by });

    // Projecting stone balcony slab + scrolled corbels
    const px = bx + nx * 0.48;
    const pz = bz + nz * 0.48;
    mbSt.addBox(px, by + 0.08, pz, width, 0.16, 0.94, colCream, { yaw, groundY: by });
    for (const sOff of [-width * 0.36, width * 0.36]) {
      mbSt.addBox(bx + nx * 0.32 + nz * sOff, by - 0.14, bz + nz * 0.32 - nx * sOff, 0.18, 0.30, 0.56, colSandstone, { yaw, groundY: by - 0.3 });
    }

    // Wrought-iron top handrail + balusters
    const hx = width * 0.46;
    const pBL = [bx + nx * 0.08 - nz * hx, by + 1.02, bz + nz * 0.08 + nx * hx];
    const pFL = [bx + nx * 0.90 - nz * hx, by + 1.02, bz + nz * 0.90 + nx * hx];
    const pFR = [bx + nx * 0.90 + nz * hx, by + 1.02, bz + nz * 0.90 - nx * hx];
    const pBR = [bx + nx * 0.08 + nz * hx, by + 1.02, bz + nz * 0.08 - nx * hx];
    mbIr.addTube([pBL, pFL, pFR, pBR], 0.024, 6, colCharcoal, { groundY: by });
    mbIr.addTube([
      [pFL[0], by + 0.30, pFL[2]],
      [pFR[0], by + 0.30, pFR[2]],
    ], 0.016, 5, colBronze, { groundY: by });
    for (let sp = -3; sp <= 3; sp++) {
      const t = (sp + 3) / 6;
      const sx = pFL[0] + (pFR[0] - pFL[0]) * t;
      const sz = pFL[2] + (pFR[2] - pFL[2]) * t;
      mbIr.addCylinder(sx, by + 0.16, sz, 0.014, 0.014, 0.86, 5, colCharcoal, { groundY: by, capTop: false, capBottom: false });
    }

    // Warm terracotta flower box with jade foliage on selected balconies
    const flX = bx + nx * 0.72 + nz * (hx * 0.48);
    const flZ = bz + nz * 0.72 - nx * (hx * 0.48);
    mbSt.addBox(flX, by + 0.30, flZ, 0.68, 0.28, 0.28, colTerra, { yaw, groundY: by });
    mbPl.addSphere(flX, by + 0.50, flZ, 0.26, 0.16, 0.18, 5, 7, colJade, { groundY: by + 0.3 });
  };

  // Helper to add a Recessed Window Bay with Sill, Mullions & Pediment Trim
  const addRecessedWindow = (pools, wx, wy, wz, nx, nz, w = 1.6, h = 2.0, trimCol = colCream) => {
    const yaw = Math.atan2(nx, nz);
    const mbSt = pools.stone.get(280);
    const mbGl = pools.glass.get(120);
    const mbIr = pools.iron.get(200);
    mbGl.addBox(wx + nx * 0.04, wy, wz + nz * 0.04, w, h, 0.08, colAmber, { yaw, groundY: wy - h * 0.5 });
    mbIr.addBox(wx + nx * 0.07, wy, wz + nz * 0.07, 0.05, h, 0.10, colCharcoal, { yaw, groundY: wy - h * 0.5 });
    mbIr.addBox(wx + nx * 0.07, wy + 0.15, wz + nz * 0.07, w, 0.05, 0.10, colCharcoal, { yaw, groundY: wy });
    mbSt.addBox(wx + nx * 0.12, wy - h * 0.5 - 0.08, wz + nz * 0.12, w + 0.26, 0.14, 0.28, trimCol, { yaw, groundY: wy - h * 0.5 });
    mbSt.addBox(wx + nx * 0.14, wy + h * 0.5 + 0.10, wz + nz * 0.14, w + 0.30, 0.18, 0.28, trimCol, { yaw, groundY: wy + h * 0.5 });
    mbSt.addBox(wx + nx * 0.08 - nz * (w * 0.5 + 0.08), wy, wz + nz * 0.08 + nx * (w * 0.5 + 0.08), 0.14, h + 0.08, 0.18, trimCol, { yaw, groundY: wy - h * 0.5 });
    mbSt.addBox(wx + nx * 0.08 + nz * (w * 0.5 + 0.08), wy, wz + nz * 0.08 - nx * (w * 0.5 + 0.08), 0.14, h + 0.08, 0.18, trimCol, { yaw, groundY: wy - h * 0.5 });
  };

  // Helper to build a Ground-Floor Commercial Storefront or Vehicular Porton
  const addGroundFrontage = (pools, wx, wz, nx, nz, isPorton = false, trimCol = colCream) => {
    const yaw = Math.atan2(nx, nz);
    if (isPorton) {
      pools.wood.get(240).addBox(wx + nx * 0.06, 1.56, wz + nz * 0.06, 3.60, 2.76, 0.12, colParota, { yaw, groundY: SIDEWALK_Y });
      pools.iron.get(240).addBox(wx + nx * 0.12, 1.56, wz + nz * 0.12, 0.08, 2.76, 0.16, colCharcoal, { yaw, groundY: SIDEWALK_Y });
      pools.stone.get(240).addBox(wx + nx * 0.16, 3.06, wz + nz * 0.16, 4.00, 0.26, 0.36, trimCol, { yaw, groundY: 2.9 });
    } else {
      pools.glass.get(160).addBox(wx + nx * 0.04, 1.92, wz + nz * 0.04, 2.50, 2.86, 0.08, colAmber, { yaw, groundY: SIDEWALK_Y });
      pools.iron.get(240).addBox(wx + nx * 0.08, 1.92, wz + nz * 0.08, 0.06, 2.86, 0.12, colCharcoal, { yaw, groundY: SIDEWALK_Y });
      // Warm-toned cafe awning fabric canopy above storefront window
      pools.wood.get(200).addBox(wx + nx * 0.54, 3.44, wz + nz * 0.54, 2.88, 0.22, 1.05, colJade, { yaw, groundY: 3.3 });
      pools.stone.get(160).addBox(wx + nx * 0.14, 0.34, wz + nz * 0.14, 2.70, 0.36, 0.28, trimCol, { yaw, groundY: SIDEWALK_Y });
    }
  };

  // Helper to build a Complete Stepped Block Shell (North or South)
  const buildFacadeBlock = (grpName, volumes, frontZ, backZ, frontNormalZ, hasMainEntranceCutout) => {
    const grp = scene.createMeshGroup(grpName);
    const pools = {
      wall: createPrimPool(grp, matFacade, `${grpName}_walls`),
      stone: createPrimPool(grp, matStone, `${grpName}_cornices_trim`),
      wood: createPrimPool(grp, matTerraWood, `${grpName}_portones_awnings`),
      iron: createPrimPool(grp, matIron, `${grpName}_balcony_rails`),
      glass: createPrimPool(grp, matGlass, `${grpName}_windows`),
      foliage: createPrimPool(grp, matFoliage, `${grpName}_planter_greens`),
    };

    const depthZ = Math.abs(backZ - frontZ);
    const midZ = (frontZ + backZ) * 0.5;
    const backNormalZ = -frontNormalZ;

    for (const vol of volumes) {
      const w = vol.x1 - vol.x0;
      const cx = (vol.x0 + vol.x1) * 0.5;
      const mbW = pools.wall.get(1800);
      const mbSt = pools.stone.get(2000);

      // Front facade wall: SPLIT cleanly around entrance_main on North central volume (ZERO blocking wall!)
      if (hasMainEntranceCutout && vol.x0 < -ENTRANCE_HALF_W && vol.x1 > ENTRANCE_HALF_W) {
        const leftW = -ENTRANCE_HALF_W - vol.x0;
        const rightW = vol.x1 - ENTRANCE_HALF_W;
        // Left bay solid from SIDEWALK_Y to vol.h
        mbW.addBox(vol.x0 + leftW * 0.5, SIDEWALK_Y + vol.h * 0.5, frontZ - frontNormalZ * 0.16, leftW, vol.h, 0.32, vol.col, { groundY: SIDEWALK_Y });
        // Right bay solid from SIDEWALK_Y to vol.h
        mbW.addBox(ENTRANCE_HALF_W + rightW * 0.5, SIDEWALK_Y + vol.h * 0.5, frontZ - frontNormalZ * 0.16, rightW, vol.h, 0.32, vol.col, { groundY: SIDEWALK_Y });
        // Upper transom / facade wall strictly ABOVE Y = ENTRANCE_TOP_Y (4.16m)!
        const upperH = vol.h - (ENTRANCE_TOP_Y - SIDEWALK_Y);
        mbW.addBox(0.0, ENTRANCE_TOP_Y + upperH * 0.5, frontZ - frontNormalZ * 0.16, ENTRANCE_HALF_W * 2, upperH, 0.32, vol.col, { groundY: SIDEWALK_Y });
        // Plinth wainscot ONLY on left & right bays (NEVER crossing X in [-1.8, +1.8]!)
        mbSt.addBox(vol.x0 + leftW * 0.5, SIDEWALK_Y + 0.45, frontZ + frontNormalZ * 0.04, leftW, 0.90, 0.12, vol.trim, { groundY: SIDEWALK_Y });
        mbSt.addBox(ENTRANCE_HALF_W + rightW * 0.5, SIDEWALK_Y + 0.45, frontZ + frontNormalZ * 0.04, rightW, 0.90, 0.12, vol.trim, { groundY: SIDEWALK_Y });
      } else {
        mbW.addBox(cx, SIDEWALK_Y + vol.h * 0.5, frontZ - frontNormalZ * 0.16, w, vol.h, 0.32, vol.col, { groundY: SIDEWALK_Y });
        mbSt.addBox(cx, SIDEWALK_Y + 0.45, frontZ + frontNormalZ * 0.04, w, 0.90, 0.12, vol.trim, { groundY: SIDEWALK_Y });
      }

      // Rear & side structural perimeter walls enclosing full block volume (hollow inside entrance zone!)
      mbW.addBox(cx, SIDEWALK_Y + vol.h * 0.5, backZ - backNormalZ * 0.16, w, vol.h, 0.32, shadeColor(vol.col, 0.96), { groundY: SIDEWALK_Y });
      mbW.addBox(vol.x0 + 0.16, SIDEWALK_Y + vol.h * 0.5, midZ, 0.32, vol.h, depthZ, shadeColor(vol.col, 0.94), { groundY: SIDEWALK_Y });
      mbW.addBox(vol.x1 - 0.16, SIDEWALK_Y + vol.h * 0.5, midZ, 0.32, vol.h, depthZ, shadeColor(vol.col, 0.94), { groundY: SIDEWALK_Y });
      mbSt.addBox(cx, SIDEWALK_Y + 0.45, backZ + backNormalZ * 0.04, w, 0.90, 0.12, vol.trim, { groundY: SIDEWALK_Y });

      // Floor-level stringcourse moldings & wrap-around classical cornice profile
      const floorH = vol.h / vol.floors;
      for (let f = 1; f < vol.floors; f++) {
        const fy = SIDEWALK_Y + f * floorH;
        const blocksEntrance = hasMainEntranceCutout
          && vol.x0 < -ENTRANCE_HALF_W
          && vol.x1 > ENTRANCE_HALF_W
          && fy < ENTRANCE_TOP_Y + 0.15;
        if (blocksEntrance) {
          const leftW = -ENTRANCE_HALF_W - vol.x0;
          const rightW = vol.x1 - ENTRANCE_HALF_W;
          mbSt.addBox(vol.x0 + leftW * 0.5, fy, frontZ + frontNormalZ * 0.10, leftW, 0.22, 0.24, vol.trim, { groundY: fy });
          mbSt.addBox(ENTRANCE_HALF_W + rightW * 0.5, fy, frontZ + frontNormalZ * 0.10, rightW, 0.22, 0.24, vol.trim, { groundY: fy });
        } else {
          mbSt.addBox(cx, fy, frontZ + frontNormalZ * 0.10, w + 0.10, 0.22, 0.24, vol.trim, { groundY: fy });
        }
        mbSt.addBox(cx, fy, backZ + backNormalZ * 0.10, w + 0.10, 0.22, 0.24, vol.trim, { groundY: fy });
      }
      mbSt.addCorniceProfile(cx, SIDEWALK_Y + vol.h - 0.40, midZ, 0, 0.42, null, vol.trim, {
        wrapRect: [w + 0.16, depthZ + 0.16],
        height: 0.40,
        groundY: vol.h,
      });

      // Decorative stepped Art Deco pilasters or Porfirian corner rustication
      if (vol.style === "deco") {
        for (const px of [vol.x0 + 0.45, vol.x1 - 0.45]) {
          mbSt.addBox(px, SIDEWALK_Y + vol.h * 0.5 + 0.2, frontZ + frontNormalZ * 0.14, 0.55, vol.h + 0.4, 0.24, vol.trim, { groundY: SIDEWALK_Y });
        }
        mbSt.addBox(cx, SIDEWALK_Y + vol.h + 0.42, frontZ + frontNormalZ * 0.02, w * 0.46, 0.84, 0.48, vol.trim, { groundY: vol.h });
      } else if (vol.style === "porfirian") {
        // Arched ground-floor arcade bays on wide Porfirian casona volumes
        const bayCount = Math.max(2, Math.floor(w / 3.4));
        const bayW = (w - 0.6) / bayCount;
        if (!hasMainEntranceCutout || vol.x1 < -2.0 || vol.x0 > 2.0) {
          mbSt.addArcadeRow(cx, SIDEWALK_Y, frontZ + frontNormalZ * 0.28, bayCount, bayW, 3.85, 0.52, 0.44, vol.trim, {
            yaw: frontNormalZ < 0 ? Math.PI : 0,
            segs: 12,
            plinthHeight: 0.42,
            corniceHeight: 0.36,
            groundY: SIDEWALK_Y,
          });
        }
      }

      // Ground-floor bays, windows, and upper balconies along front & rear
      const bayCount = Math.max(2, Math.round(w / 3.6));
      const stepX = w / bayCount;
      for (let bi = 0; bi < bayCount; bi++) {
        const bx = vol.x0 + (bi + 0.5) * stepX;
        const nearMainDoor = hasMainEntranceCutout && Math.abs(bx) < ENTRANCE_HALF_W + 1.1;
        const driveways = hasMainEntranceCutout ? NORTH_DRIVEWAYS_FRONT : SOUTH_DRIVEWAYS_FRONT;
        const isFrontDrive = driveways.some((d) => Math.abs(bx - d) < 2.2);
        const isRearDrive = REAR_DRIVEWAYS.some((d) => Math.abs(bx - d) < 2.2);

        if (!nearMainDoor) {
          addGroundFrontage(pools, bx, frontZ, 0, frontNormalZ, isFrontDrive, vol.trim);
        }
        addGroundFrontage(pools, bx, backZ, 0, backNormalZ, isRearDrive, vol.trim);

        for (let f = 1; f < vol.floors; f++) {
          const fy = SIDEWALK_Y + f * floorH;
          if (nearMainDoor && fy < ENTRANCE_TOP_Y + 0.35) continue;
          if (bi % 2 === 0 || vol.style === "porfirian") {
            addAmericanaBalcony(pools, bx, fy, frontZ, 0, frontNormalZ, Math.min(2.3, stepX * 0.68));
          } else {
            addRecessedWindow(pools, bx, fy + floorH * 0.46, frontZ, 0, frontNormalZ, 1.55, Math.min(2.1, floorH * 0.66), vol.trim);
          }
          addRecessedWindow(pools, bx, fy + floorH * 0.46, backZ, 0, backNormalZ, 1.50, Math.min(2.0, floorH * 0.62), vol.trim);
        }
      }
    }

    // Side end-wall fenestration facing West (-X = -28.0) & East (+X = +28.0) cross-lanes
    for (const [sx, endVol] of [[-1, volumes[0]], [1, volumes[volumes.length - 1]]]) {
      const xFace = sx * BLOCK_HALF_X;
      const floorH = endVol.h / endVol.floors;
      for (let kz = -2; kz <= 2; kz++) {
        const zBay = midZ + kz * 4.4;
        addGroundFrontage(pools, xFace, zBay, sx, 0, false, endVol.trim);
        for (let f = 1; f < endVol.floors; f++) {
          const fy = SIDEWALK_Y + f * floorH;
          if (Math.abs(kz) % 2 === 1) {
            addAmericanaBalcony(pools, xFace, fy, zBay, sx, 0, 2.1);
          } else {
            addRecessedWindow(pools, xFace, fy + floorH * 0.46, zBay, sx, 0, 1.55, 1.95, endVol.trim);
          }
        }
      }
    }

    nodeMap.set(grpName, scene.addNode({ name: grpName, mesh: grp.index }));
  };

  // =========================================================================
  // 5. North_Facade_Block_Stepped (with open front facade gap at X in [-1.80, +1.80], Z = -10.50!)
  // =========================================================================
  buildFacadeBlock("North_Facade_Block_Stepped", northVolumes, NORTH_FRONT_Z, NORTH_BACK_Z, 1, true);

  // =========================================================================
  // 6. South_Facade_Block_Stepped (facing -Z onto Calle Manuel Lopez Cotilla!)
  // =========================================================================
  buildFacadeBlock("South_Facade_Block_Stepped", southVolumes, SOUTH_FRONT_Z, SOUTH_BACK_Z, -1, false);

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable portal on North facade at localX = 0.0, localZ = -10.50, facing +Z!)
  //    Clear width: 3.60m (X in [-1.80, +1.80]), Clear height: 4.00m (Y in [0.16, 4.16])
  //    Hollow walkable zaguán vestibule: Z in [-16.70, -10.50] (6.20m deep!), X in [-4.50, +4.50]
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matStone, "c118_portal_stone_vestibule");
    const poolWood = createPrimPool(grp, matTerraWood, "c118_portal_parota_ceiling");
    const poolIron = createPrimPool(grp, matIron, "c118_portal_iron_doors");
    const poolGlass = createPrimPool(grp, matGlass, "c118_portal_open_leaves");
    const poolGlow = createPrimPool(grp, matWarmOled, "c118_portal_amber_glow");

    const mbSt = poolStone.get(4000);
    const mbWd = poolWood.get(3500);
    const mbIr = poolIron.get(3000);
    const mbGl = poolGlass.get(1500);
    const mbOl = poolGlow.get(2500);

    const fz = NORTH_FRONT_Z; // -10.50
    const zBack = fz - ENTRANCE_DEPTH; // -16.70

    // Threshold stone runner at ground level Y=0.163
    mbSt.addBox(0.0, SIDEWALK_Y + 0.004, fz + 0.45, 4.60, 0.012, 1.15, colIvory, { groundY: SIDEWALK_Y });

    // Flanking fluted cantera portal pilasters outside X = ±1.80 (leaving full 3.60m clear!)
    for (const sx of [-1, 1]) {
      mbSt.addBox(sx * 2.04, SIDEWALK_Y + 2.08, fz - 0.06, 0.42, 4.16, 0.68, colCream, { groundY: SIDEWALK_Y });
      mbSt.addCylinder(sx * 2.18, SIDEWALK_Y, fz + 0.34, 0.26, 0.24, 4.02, 16, colIvory, {
        flutes: 10,
        fluteDepth: 0.08,
        rings: 3,
        groundY: SIDEWALK_Y,
      });
      mbSt.addBox(sx * 2.18, SIDEWALK_Y + 4.10, fz + 0.34, 0.66, 0.22, 0.66, colSandstone, { groundY: 4.0 });

      // Double glass-and-wrought-iron pivot doors swung WIDE OPEN against inner vestibule jambs!
      const dx = sx * 1.70;
      mbGl.addBox(dx, SIDEWALK_Y + 1.92, fz - 0.78, 0.05, 3.74, 1.44, colAmber, { groundY: SIDEWALK_Y });
      mbIr.addBox(dx, SIDEWALK_Y + 1.92, fz - 1.48, 0.07, 3.80, 0.08, colCharcoal, { groundY: SIDEWALK_Y });
      mbIr.addCylinder(dx - sx * 0.08, 1.05, fz - 1.24, 0.02, 0.02, 1.50, 8, colBronze, { groundY: 1.0 });
    }

    // Overhead stepped Art Deco / Cantera marquee canopy STRICTLY above Y = 4.18m!
    mbSt.addBox(0.0, ENTRANCE_TOP_Y + 0.22, fz + 0.18, 5.20, 0.44, 0.72, colCream, { groundY: ENTRANCE_TOP_Y });
    mbIr.addBox(0.0, ENTRANCE_TOP_Y + 0.16, fz + 1.06, 5.40, 0.24, 1.96, colCharcoal, { groundY: ENTRANCE_TOP_Y });
    mbWd.addBox(0.0, ENTRANCE_TOP_Y + 0.32, fz + 1.06, 5.56, 0.10, 2.08, colParotaLight, { groundY: ENTRANCE_TOP_Y });
    for (let s = -9; s <= 9; s++) {
      mbWd.addBox(s * 0.26, ENTRANCE_TOP_Y + 0.03, fz + 1.06, 0.10, 0.05, 1.80, colParota, { groundY: ENTRANCE_TOP_Y });
    }
    mbIr.addBox(0.0, ENTRANCE_TOP_Y + 0.56, fz + 2.00, 3.60, 0.36, 0.09, colCharcoal, { groundY: ENTRANCE_TOP_Y });
    mbOl.addBox(0.0, ENTRANCE_TOP_Y + 0.56, fz + 2.06, 3.32, 0.20, 0.03, colOchre, { groundY: ENTRANCE_TOP_Y, aoStrength: 0.03 });

    // Hollow Walkable Interior Vestibule (Zaguán): X in [-4.5, +4.5], Z in [-16.7, -10.5] (6.2m deep!)
    addParametricPatch(
      poolStone,
      18,
      12,
      (u, v) => [-4.5 + u * 9.0, SIDEWALK_Y + 0.005, zBack + v * ENTRANCE_DEPTH],
      (u, v) => ((Math.floor(u * 10) + Math.floor(v * 8)) % 2 === 0 ? colCream : colTerra),
      { groundY: SIDEWALK_Y, uvScaleU: 4.5, uvScaleV: 3.1 }
    );

    // Vestibule side & rear enclosure walls + beamed parota ceiling
    mbSt.addBox(-4.42, SIDEWALK_Y + 2.15, fz - ENTRANCE_DEPTH * 0.5, 0.18, 4.30, ENTRANCE_DEPTH, colCream, { groundY: SIDEWALK_Y });
    mbSt.addBox(4.42, SIDEWALK_Y + 2.15, fz - ENTRANCE_DEPTH * 0.5, 0.18, 4.30, ENTRANCE_DEPTH, colCream, { groundY: SIDEWALK_Y });
    mbWd.addBox(0.0, SIDEWALK_Y + 2.15, zBack + 0.09, 9.0, 4.30, 0.18, colParota, { groundY: SIDEWALK_Y });
    mbSt.addBox(0.0, SIDEWALK_Y + 4.32, fz - ENTRANCE_DEPTH * 0.5, 9.0, 0.20, ENTRANCE_DEPTH, colIvory, { groundY: 4.2 });

    // Exposed timber ceiling vigas (beams) inside zaguán
    for (let bz = zBack + 0.6; bz <= fz - 0.5; bz += 0.90) {
      mbWd.addBox(0.0, SIDEWALK_Y + 4.10, bz, 8.8, 0.20, 0.16, colParota, { groundY: 4.0 });
    }

    // Side reception desk & courtyard bench (leaving central 3.6m walking corridor completely clear!)
    mbWd.addBox(-3.2, SIDEWALK_Y + 0.52, fz - 3.0, 1.05, 1.04, 2.40, colParotaLight, { groundY: SIDEWALK_Y });
    mbSt.addBox(-3.2, SIDEWALK_Y + 1.06, fz - 3.0, 1.15, 0.08, 2.50, colIvory, { groundY: 1.0 });
    mbWd.addBox(3.3, SIDEWALK_Y + 0.24, fz - 3.2, 0.72, 0.46, 2.20, colTerra, { groundY: SIDEWALK_Y });

    // Rear double timber gallery doors & warm halo chandelier
    for (const ex of [-1.05, 1.05]) {
      mbIr.addBox(ex, SIDEWALK_Y + 1.48, zBack + 0.24, 1.38, 2.96, 0.08, colCharcoal, { groundY: SIDEWALK_Y });
      mbGl.addBox(ex, SIDEWALK_Y + 1.48, zBack + 0.29, 1.12, 2.66, 0.04, colAmber, { groundY: SIDEWALK_Y });
    }
    mbOl.addBox(0.0, SIDEWALK_Y + 3.25, zBack + 0.28, 3.80, 0.06, 0.06, colAmber, { groundY: 3.0, aoStrength: 0.02 });
    for (const cz of [fz - 2.1, fz - 4.4]) {
      mbIr.addCylinder(0.0, SIDEWALK_Y + 3.45, cz, 0.025, 0.025, 0.75, 8, colBronze, { groundY: 3.4 });
      mbOl.addRing(0.0, SIDEWALK_Y + 3.38, cz, 0.62, 0.72, 0.07, 20, colAmber, { groundY: 3.3, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (Both Blocks: Waterproof Decks, Parapets, Skylights, Solar Heaters, HVAC & Tinacos)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matTerraWood, "c118_azotea_decks");
    const poolParapet = createPrimPool(grp, matFacade, "c118_azotea_parapets");
    const poolStone = createPrimPool(grp, matStone, "c118_azotea_copings");
    const poolMetal = createPrimPool(grp, matIron, "c118_azotea_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matGlass, "c118_azotea_skylights");

    const buildAzoteaGroup = (volumes, frontZ, backZ, seedBase) => {
      const zMin = Math.min(frontZ, backZ);
      const zMax = Math.max(frontZ, backZ);
      const depthZ = zMax - zMin;
      const midZ = (zMin + zMax) * 0.5;

      for (let vi = 0; vi < volumes.length; vi++) {
        const vol = volumes[vi];
        const w = vol.x1 - vol.x0;
        const cx = (vol.x0 + vol.x1) * 0.5;
        const ry = SIDEWALK_Y + vol.h;
        const mbDk = poolDeck.get(600);
        const mbPr = poolParapet.get(900);
        const mbSt = poolStone.get(900);
        const mbMt = poolMetal.get(2400);
        const mbGl = poolGlass.get(600);

        // Elastomeric white or terracotta waterproof slab
        mbDk.addBox(cx, ry + 0.06, midZ, w - 0.5, 0.14, depthZ - 0.5, vol.roof === "white" ? colIvory : colBrickWarm, { groundY: ry });

        // Perimeter parapet walls (0.88m tall) + stone coping caps
        const ph = 0.88;
        mbPr.addBox(cx, ry + ph * 0.5, zMax - 0.18, w, ph, 0.30, vol.col, { groundY: ry });
        mbPr.addBox(cx, ry + ph * 0.5, zMin + 0.18, w, ph, 0.30, vol.col, { groundY: ry });
        mbPr.addBox(vol.x0 + 0.18, ry + ph * 0.5, midZ, 0.30, ph, depthZ - 0.5, vol.col, { groundY: ry });
        mbPr.addBox(vol.x1 - 0.18, ry + ph * 0.5, midZ, 0.30, ph, depthZ - 0.5, vol.col, { groundY: ry });
        mbSt.addBox(cx, ry + ph + 0.05, zMax - 0.18, w + 0.08, 0.09, 0.40, vol.trim, { groundY: ry });
        mbSt.addBox(cx, ry + ph + 0.05, zMin + 0.18, w + 0.08, 0.09, 0.40, vol.trim, { groundY: ry });

        // Warm-amber pyramidal skylight
        mbSt.addBox(cx, ry + 0.24, midZ + 2.5, 2.8, 0.34, 3.4, vol.trim, { groundY: ry });
        mbGl.addLathe(cx, ry + 0.41, midZ + 2.5, [[1.70, 0], [0.95, 0.44], [0.0, 0.80]], 4, colAmber, {
          phase: Math.PI * 0.25,
          groundY: ry + 0.4,
        });

        // Solar water heater bank (horizontal cylindrical ivory tank + tilted copper-bronze collector tubes — ZERO blue!)
        const sx = cx - w * 0.22;
        const sz = midZ - 5.2;
        mbMt.addBox(sx, ry + 0.42, sz, 2.2, 0.10, 1.5, colCharcoal, { groundY: ry });
        mbSt.addTube([[sx - 1.0, ry + 0.90, sz - 0.55], [sx + 1.0, ry + 0.90, sz - 0.55]], 0.24, 12, colIvory, { groundY: ry });
        mbMt.addSphere(sx - 1.0, ry + 0.90, sz - 0.55, 0.08, 0.24, 0.24, 6, 10, colBronze, { groundY: ry });
        mbMt.addSphere(sx + 1.0, ry + 0.90, sz - 0.55, 0.08, 0.24, 0.24, 6, 10, colBronze, { groundY: ry });
        for (let t = -3; t <= 3; t++) {
          mbMt.addTube([[sx + t * 0.28, ry + 0.82, sz - 0.35], [sx + t * 0.28, ry + 0.22, sz + 0.72]], 0.042, 6, colTerra, { groundY: ry });
        }

        // Screened HVAC unit with louvered parapet housing
        const hx = cx + w * 0.20;
        const hz = midZ - 4.4;
        mbSt.addBox(hx, ry + 0.52, hz, 2.0, 0.96, 1.5, colIvory, { groundY: ry });
        mbMt.addRing(hx - 0.4, ry + 1.00, hz, 0.20, 0.38, 0.06, 12, colCharcoal, { groundY: ry + 0.9 });
        mbMt.addRing(hx + 0.4, ry + 1.00, hz, 0.20, 0.38, 0.06, 12, colCharcoal, { groundY: ry + 0.9 });
        for (const side of [-1, 1]) {
          mbMt.addBox(hx, ry + 0.52, hz + side * 0.98, 2.6, 0.92, 0.08, colParota, { groundY: ry });
        }

        // Elevated Rotoplas-style warm charcoal/terracotta tinaco water tank on brick base
        const tx = cx + ((seedBase + vi) % 2 === 0 ? -w * 0.24 : w * 0.24);
        const tz = midZ + 7.2;
        mbSt.addBox(tx, ry + 0.28, tz, 1.25, 0.50, 1.25, colBrickWarm, { groundY: ry });
        mbMt.addLathe(
          tx,
          ry + 0.53,
          tz,
          [[0.52, 0], [0.56, 0.34], [0.50, 0.68], [0.56, 0.98], [0.22, 1.22], [0.0, 1.28]],
          14,
          (seedBase + vi) % 2 === 0 ? colCharcoal : colOchre,
          { groundY: ry + 0.5 }
        );

        // Timber terrace pergola on central & mid-tier buildings
        if (vi === 1 || vi === 3) {
          mbDk.addBox(cx, ry + 2.38, midZ - 0.5, 4.4, 0.14, 4.2, colParota, { groundY: ry + 2.2 });
          for (const px of [-2.0, 2.0]) {
            for (const pz of [-1.8, 1.8]) {
              mbDk.addBox(cx + px, ry + 1.22, midZ - 0.5 + pz, 0.16, 2.28, 0.16, colParotaLight, { groundY: ry });
            }
          }
        }
      }
    };

    buildAzoteaGroup(northVolumes, NORTH_FRONT_Z, NORTH_BACK_Z, 0);
    buildAzoteaGroup(southVolumes, SOUTH_FRONT_Z, SOUTH_BACK_Z, 1);

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Porfirian Lamps, Bollards, Benches, Cafe Umbrellas & Street-Name Signs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIron, "c118_lamps_bollards_poles");
    const poolWood = createPrimPool(grp, matTerraWood, "c118_benches_cafe_umbrellas");
    const poolStone = createPrimPool(grp, matStone, "c118_sign_plaques_tables");
    const poolGlow = createPrimPool(grp, matWarmOled, "c118_lamp_globes_amber");

    const mbIr = poolIron.get(12000);
    const mbWd = poolWood.get(5000);
    const mbSt = poolStone.get(2500);
    const mbGl = poolGlow.get(6000);

    // Ornate Colonia Americana cast-iron streetlamps along North & South front sidewalks
    const lampXs = [-23.5, -11.5, -3.8, 3.8, 11.5, 23.5];
    for (const [zLamp, armDir] of [[-6.15, 1], [6.15, -1]]) {
      for (const lx of lampXs) {
        mbIr.addLathe(lx, SIDEWALK_Y, zLamp, [[0.22, 0], [0.20, 0.30], [0.13, 0.65], [0.09, 4.35]], 12, colCharcoal, { groundY: SIDEWALK_Y });
        mbIr.addTube([[lx, SIDEWALK_Y + 4.25, zLamp], [lx, SIDEWALK_Y + 4.72, zLamp + armDir * 0.55], [lx, SIDEWALK_Y + 4.55, zLamp + armDir * 1.02]], 0.032, 7, colBronze, { groundY: 4.2 });
        mbGl.addLathe(
          lx,
          SIDEWALK_Y + 4.18,
          zLamp + armDir * 1.02,
          [[0.0, 0.0], [0.18, 0.14], [0.22, 0.30], [0.12, 0.42], [0.0, 0.46]],
          12,
          colAmber,
          { groundY: 4.1, aoStrength: 0.03 }
        );
      }
    }

    // Cast-iron sidewalk bollards framing both corner intersections and entrance_main apron (clear of 3.6m doorway!)
    const bollardPts = [
      [-28.2, -6.1], [-27.0, -6.1], [27.0, -6.1], [28.2, -6.1],
      [-28.2, 6.1], [-27.0, 6.1], [27.0, 6.1], [28.2, 6.1],
      [-2.8, -6.1], [2.8, -6.1],
      [-28.2, -39.3], [28.2, -39.3], [-28.2, 39.3], [28.2, 39.3],
    ];
    for (const [bx, bz] of bollardPts) {
      mbIr.addCylinder(bx, SIDEWALK_Y, bz, 0.095, 0.082, 0.86, 10, colCharcoal, { groundY: SIDEWALK_Y });
      mbGl.addRing(bx, SIDEWALK_Y + 0.72, bz, 0.082, 0.092, 0.06, 10, colOchre, { groundY: SIDEWALK_Y + 0.6, aoStrength: 0.03 });
      mbIr.addSphere(bx, SIDEWALK_Y + 0.87, bz, 0.082, 0.055, 0.082, 6, 8, colBronze, { groundY: SIDEWALK_Y + 0.8 });
    }

    // Street-name blade signage poles ("Calle Manuel Lopez Cotilla") at West & East intersections
    for (const [sx, sz] of [[-28.6, -6.8], [28.6, 6.8]]) {
      mbIr.addCylinder(sx, SIDEWALK_Y, sz, 0.058, 0.052, 3.15, 10, colCharcoal, { groundY: SIDEWALK_Y });
      mbSt.addBox(sx, SIDEWALK_Y + 2.95, sz, 1.35, 0.24, 0.07, colIvory, { groundY: 2.8 });
      mbSt.addBox(sx, SIDEWALK_Y + 2.66, sz, 0.07, 0.24, 1.15, colTerra, { groundY: 2.5 });
      mbGl.addBox(sx, SIDEWALK_Y + 3.06, sz, 1.35, 0.04, 0.08, colJade, { groundY: 2.8, aoStrength: 0.04 });
    }

    // Parota wood & dark iron promenade benches along sidewalks
    for (const [bx, bz] of [[-11.2, -9.2], [11.2, -9.2], [-9.8, 9.2], [9.8, 9.2], [-18.2, -9.2], [18.2, 9.2]]) {
      mbWd.addBox(bx, SIDEWALK_Y + 0.44, bz, 2.05, 0.08, 0.52, colParotaLight, { groundY: SIDEWALK_Y });
      mbWd.addBox(bx, SIDEWALK_Y + 0.72, bz + (bz < 0 ? -0.22 : 0.22), 2.05, 0.34, 0.07, colParota, { groundY: SIDEWALK_Y });
      mbIr.addBox(bx - 0.85, SIDEWALK_Y + 0.22, bz, 0.09, 0.44, 0.48, colCharcoal, { groundY: SIDEWALK_Y });
      mbIr.addBox(bx + 0.85, SIDEWALK_Y + 0.22, bz, 0.09, 0.44, 0.48, colCharcoal, { groundY: SIDEWALK_Y });
    }

    // Colonia Americana sidewalk cafe bistro tables & warm cream/terracotta parasols!
    for (const [tx, tz] of [[-13.0, 8.8], [-10.0, 8.8], [-6.8, -8.8], [6.8, -8.8]]) {
      mbIr.addCylinder(tx, SIDEWALK_Y, tz, 0.22, 0.05, 0.74, 10, colCharcoal, { groundY: SIDEWALK_Y });
      mbSt.addCylinder(tx, SIDEWALK_Y + 0.74, tz, 0.48, 0.48, 0.05, 14, colIvory, { groundY: 0.7 });
      mbIr.addCylinder(tx, SIDEWALK_Y + 0.79, tz, 0.03, 0.03, 1.85, 8, colBronze, { groundY: 0.8 });
      mbWd.addLathe(tx, SIDEWALK_Y + 2.38, tz, [[1.35, 0.0], [0.75, 0.34], [0.0, 0.56]], 8, tx > 0 ? colCream : colOchre, { groundY: 2.2 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Root & requiredParts assembly (include entrance_main without duplicating root!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootRequired = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = nonRootRequired.includes("entrance_main")
    ? nonRootRequired
    : [...nonRootRequired, "entrance_main"];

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
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: "Calle Manuel Lopez Cotilla",
        side: "+Z",
        localX: 0,
        localZ: NORTH_FRONT_Z,
        widthM: Number((ENTRANCE_HALF_W * 2).toFixed(2)),
        heightM: Number((ENTRANCE_TOP_Y - SIDEWALK_Y).toFixed(2)),
        hollowDepthM: ENTRANCE_DEPTH,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC118();
