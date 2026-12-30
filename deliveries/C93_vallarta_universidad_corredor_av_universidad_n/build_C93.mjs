#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C93
 * Vallarta Universidad Corredor Av Universidad Norte (Zapopan / Guadalajara)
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
const SHARD_ID = "C93";
const BUILDER_NAME = "build_C93.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Universidad";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const items = Array.isArray(raw) ? raw : (raw.shards ?? raw.items ?? []);
  const entry = items.find((s) => s && s.id === id);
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

function addWindowUnit(pools, cx, cy, cz, w, h, zDir, cols, rows, wallMatCol, trimCol, ironCol, opts = {}) {
  const rec = opts.recess ?? 0.22;
  const fz = cz;
  const iz = cz - zDir * rec;
  const mGlass = pools.glass.get(256);
  const mTrim = pools.trim.get(512);
  const mIron = pools.iron.get(512);

  // Recessed warm glazing pane
  mGlass.addBox(cx, cy, iz, w - 0.14, h - 0.14, 0.06, cols.glass, { groundY: 0.16 });

  // Outer perimeter jambs
  const frameT = 0.12;
  const frameD = rec + 0.08;
  mTrim.addBox(cx - w * 0.5 + frameT * 0.5, cy, cz - zDir * (rec * 0.5), frameT, h, frameD, trimCol, { groundY: 0.16 });
  mTrim.addBox(cx + w * 0.5 - frameT * 0.5, cy, cz - zDir * (rec * 0.5), frameT, h, frameD, trimCol, { groundY: 0.16 });
  // Sill projecting outward
  mTrim.addBox(cx, cy - h * 0.5 - 0.07, fz + zDir * 0.08, w + 0.24, 0.14, rec + 0.28, shadeColor(trimCol, 1.04), { groundY: 0.16 });
  // Lintel / header molding
  mTrim.addBox(cx, cy + h * 0.5 + 0.10, fz + zDir * 0.06, w + 0.28, 0.20, rec + 0.24, shadeColor(trimCol, 0.96), { groundY: 0.16 });

  // Mullions
  const mCols = Math.max(1, cols.mCols ?? 2);
  const mRows = Math.max(1, cols.mRows ?? 2);
  for (let c = 1; c < mCols; c++) {
    const mx = cx - w * 0.5 + (w * c) / mCols;
    mIron.addBox(mx, cy, iz + zDir * 0.04, 0.045, h - 0.16, 0.06, ironCol, { groundY: 0.16 });
  }
  for (let r = 1; r < mRows; r++) {
    const my = cy - h * 0.5 + (h * r) / mRows;
    mIron.addBox(cx, my, iz + zDir * 0.04, w - 0.16, 0.045, 0.06, ironCol, { groundY: 0.16 });
  }

  // Optional wrought-iron balcony
  if (opts.balcony) {
    const bDepth = opts.balconyDepth ?? 0.95;
    const bWidth = w + 0.50;
    const floorY = cy - h * 0.5 - 0.06;
    const bCenterZ = fz + zDir * (bDepth * 0.5);
    // Slab
    mTrim.addBox(cx, floorY, bCenterZ, bWidth, 0.14, bDepth, shadeColor(trimCol, 0.94), { groundY: 0.16 });
    // Support corbels
    for (const sx of [-bWidth * 0.38, bWidth * 0.38]) {
      mTrim.addBox(cx + sx, floorY - 0.18, fz + zDir * (bDepth * 0.32), 0.16, 0.24, bDepth * 0.62, shadeColor(wallMatCol, 0.88), { groundY: 0.16 });
    }
    // Wrought-iron railing
    const railH = 0.94;
    const frontZ = fz + zDir * (bDepth - 0.04);
    mIron.addBox(cx, floorY + 0.07 + railH, frontZ, bWidth - 0.04, 0.045, 0.055, ironCol, { groundY: 0.16 });
    mIron.addBox(cx, floorY + 0.07 + 0.12, frontZ, bWidth - 0.04, 0.035, 0.04, ironCol, { groundY: 0.16 });
    // Side rails
    for (const side of [-1, 1]) {
      const sx = cx + side * (bWidth * 0.5 - 0.04);
      mIron.addBox(sx, floorY + 0.07 + railH, bCenterZ, 0.045, 0.045, bDepth - 0.04, ironCol, { groundY: 0.16 });
      mIron.addBox(sx, floorY + 0.07 + railH * 0.5, fz + zDir * 0.04, 0.045, railH, 0.045, ironCol, { groundY: 0.16 });
    }
    // Vertical balusters
    const nBal = Math.max(6, Math.round(bWidth / 0.18));
    for (let bi = 0; bi <= nBal; bi++) {
      const bx = cx - (bWidth * 0.5 - 0.06) + ((bWidth - 0.12) * bi) / nBal;
      mIron.addBox(bx, floorY + 0.07 + railH * 0.5, frontZ, 0.025, railH, 0.025, ironCol, { groundY: 0.16 });
    }
  }
}

function addSlopeQuad(mb, p0, p1, p2, p3, rgba, opts = {}) {
  mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
}

function buildC93() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C93_Vallarta_Universidad_Corredor_Av_Universidad_Norte");

  // Warm Zero-Blue OLED PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Av_Universidad", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Banquetas_Curbs", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matMasonry = scene.addMaterial("Fachadas_Cantera_Estuco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Terracota_Azoteas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.68,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Bronce_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.30,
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
    roughnessFactor: 0.79,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.58, 0.14],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json + complementary Zero-Blue Guadalajara tones
  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerracotta = hexToLinear("#B86B43");
  const colIvory = hexToLinear("#F2EFE9");
  const colCharcoal = hexToLinear("#4A4845");
  const colJade = hexToLinear("#2D6A4F");

  const colAsphalt = hexToLinear("#33302E");
  const colAsphaltAlt = hexToLinear("#3C3835");
  const colSidewalk = hexToLinear("#CBC2B4");
  const colCurb = hexToLinear("#BEB4A4");
  const colTactileYellow = hexToLinear("#E5AE24");
  const colBronze = hexToLinear("#7D5B3B");
  const colIronDark = hexToLinear("#292522");
  const colWood = hexToLinear("#784C2E");
  const colSoil = hexToLinear("#4A3728");
  const colBark = hexToLinear("#3D2B1F");
  const colGlassWarm = hexToLinear("#4E3D2D");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  // Warm plum/magenta bias for jacaranda (strictly Zero-Blue compliant)
  const colJacaranda = hexToLinear("#966176");
  const colPrimavera = hexToLinear("#E6A832");
  const colFoliage = hexToLinear("#3B7A57");
  const colRoofWhite = hexToLinear("#ECE8E0");
  const colSolarPanel = hexToLinear("#2E2A28");

  // Layout geometry constants (68m X x 92m Z, Y base = 0.0000)
  // X in [-34.0, +34.0], Z in [-46.0, +46.0]
  // Central Av. Universidad roadway: Z in [-7.5, +7.5] (15.0m wide)
  // North raised sidewalk (banqueta 0.16m): Z in [-12.5, -7.5]
  // South raised sidewalk (banqueta 0.16m): Z in [+7.5, +12.5]
  // North_Facade_Block_Stepped: X in [-30.0, +30.0], Z in [-39.5, -12.5] (front facade +Z at Z = -12.5)
  // South_Facade_Block_Stepped: X in [-30.0, +30.0], Z in [+12.5, +39.5] (front facade -Z at Z = +12.5)
  // entrance_main: centered at (0, -12.5), side "+Z", width 3.70m, height 4.00m, hollow depth 6.20m (Z -12.5 -> -18.7)
  const halfW = 34.0;
  const halfD = 46.0;
  const curbY = 0.16;
  const roadZ = 7.5;
  const sideOuterZ = 12.5;
  const doorHalfW = 1.85;
  const doorH = 4.00;
  const doorDepth = 6.20;

  const nodeMap = new Map();

  // Driveway apron X centers
  const northDriveways = [-21.0, 21.0];
  const southDriveways = [-17.5, 17.5];
  const drivewayW = 4.2;

  const inDriveway = (x, list) => list.some((cx) => Math.abs(x - cx) < drivewayW * 0.5 + 0.1);

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (includes road bed at Y = 0.0000m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const pRoad = createPrimPool(grp, matAsphalt, "av_universidad_road");
    const pConc = createPrimPool(grp, matConcrete, "banquetas_016m_curbs");
    const pIron = createPrimPool(grp, matIron, "road_manholes");

    // Solid ground plate strictly anchored at Y = 0.0000m
    pRoad.get(64).addBox(0, 0.006, 0, halfW * 2, 0.012, halfD * 2, colAsphalt, { groundY: 0.0 });

    // Crowned Av. Universidad asphalt parametric patch (Z in [-7.5, +7.5])
    addParametricPatch(
      pRoad,
      100,
      16,
      (u, v) => {
        const x = -halfW + u * (halfW * 2);
        const z = -roadZ + v * (roadZ * 2);
        const crown = 0.032 * Math.sin(v * Math.PI);
        return [x, 0.012 + crown, z];
      },
      (u, v) => {
        const stripe = Math.abs(v - 0.5) < 0.018 || (Math.abs(v - 0.25) < 0.01 && (u * 24) % 1 < 0.45) || (Math.abs(v - 0.75) < 0.01 && (u * 24) % 1 < 0.45);
        return stripe ? shadeColor(colIvory, 0.90) : ((Math.floor(u * 20) + Math.floor(v * 6)) % 2 === 0 ? colAsphalt : colAsphaltAlt);
      },
      { groundY: 0.0, aoStrength: 0.14, uvScaleU: 16, uvScaleV: 4 }
    );

    // Secondary North & South service street lanes
    for (const sz of [-43.0, 43.0]) {
      addParametricPatch(
        pRoad,
        48,
        6,
        (u, v) => {
          const x = -halfW + u * (halfW * 2);
          const z = sz - 3.0 + v * 6.0;
          return [x, 0.012 + 0.018 * Math.sin(v * Math.PI), z];
        },
        (u, v) => (v > 0.47 && v < 0.53 && (u * 18) % 1 < 0.45 ? shadeColor(colSand, 0.9) : colAsphalt),
        { groundY: 0.0, aoStrength: 0.16, uvScaleU: 12, uvScaleV: 2 }
      );
    }

    // Zebra crosswalk bars at East & West intersections (X = +/-29.8)
    for (const cx of [-29.8, 29.8]) {
      for (let i = -5; i <= 5; i++) {
        const bz = i * 1.18;
        pConc.get(48).addBox(cx, 0.036, bz, 2.2, 0.018, 0.52, colIvory, { groundY: 0.0 });
      }
    }

    // Central raised cantera median (camellón) segments with crosswalk breaks
    for (const [x0, x1] of [[-26.2, -3.4], [3.4, 26.2]]) {
      const len = x1 - x0;
      const mx = (x0 + x1) * 0.5;
      pConc.get(64).addBox(mx, 0.08, 0, len, 0.16, 1.5, colCurb, { groundY: 0.0 });
      pConc.get(64).addBox(mx, 0.165, 0, len - 0.18, 0.02, 1.32, colSidewalk, { groundY: 0.16 });
      // Tapered median end noses
      for (const endDir of [-1, 1]) {
        pConc.get(64).addCylinder(mx + endDir * (len * 0.5), 0.0, 0, 0.75, 0.70, 0.16, 12, colCurb, { groundY: 0.0 });
      }
    }

    // Manhole covers along road centerlines
    for (let mx = -24; mx <= 24; mx += 12) {
      for (const mz of [-4.1, 4.1]) {
        pIron.get(128).addCylinder(mx, 0.02, mz, 0.42, 0.42, 0.024, 14, colIronDark, { groundY: 0.0 });
      }
    }

    // Continuous 0.16m raised sidewalks (banquetas) — segmented with expansion joints
    const segLen = 2.0;
    const nSegsX = Math.round((halfW * 2) / segLen);
    const buildSidewalkStrip = (zInner, zOuter, curbSign, driveways) => {
      const zCenter = (zInner + zOuter) * 0.5;
      const swDepth = Math.abs(zOuter - zInner);
      for (let i = 0; i < nSegsX; i++) {
        const sx = -halfW + (i + 0.5) * segLen;
        const isCut = inDriveway(sx, driveways);
        const isCornerRamp = Math.abs(sx) > 28.4 && Math.abs(sx) < 31.6;
        // Main inner sidewalk slab
        const slabH = isCut ? 0.055 : curbY;
        const shadeF = 0.96 + ((i % 3) * 0.02);
        pConc.get(64).addBox(sx, slabH * 0.5, zCenter, segLen - 0.03, slabH, swDepth, shadeColor(colSidewalk, shadeF), { groundY: 0.0 });
        // Beveled curb lip along roadway edge
        if (!isCut && !isCornerRamp) {
          const cz = zInner + curbSign * 0.14;
          pConc.get(64).addBox(sx, 0.065, cz, segLen - 0.02, 0.13, 0.28, colCurb, { groundY: 0.0 });
          pConc.get(64).addBox(sx, 0.145, cz + curbSign * 0.03, segLen - 0.02, 0.03, 0.22, shadeColor(colCurb, 1.05), { groundY: 0.0 });
        }
      }
      // Subtle outer rear apron strip behind building lot
      const rearZ = curbSign > 0 ? 40.0 : -40.0;
      pConc.get(64).addBox(0, curbY * 0.5, rearZ, 62.0, curbY, 1.2, shadeColor(colSidewalk, 0.92), { groundY: 0.0 });
    };

    buildSidewalkStrip(-roadZ, -sideOuterZ, -1, northDriveways);
    buildSidewalkStrip(roadZ, sideOuterZ, 1, southDriveways);

    // Side plaza paving pads under North & South buildings so zero gaps appear around setbacks
    pConc.get(64).addBox(0, curbY * 0.5, -26.0, 62.0, curbY, 27.0, shadeColor(colSidewalk, 0.94), { groundY: 0.0 });
    pConc.get(64).addBox(0, curbY * 0.5, 26.0, 62.0, curbY, 27.0, shadeColor(colSidewalk, 0.94), { groundY: 0.0 });

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({
      name: "Sidewalk_Banqueta_016m_BeveledCurb",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const pRamp = createPrimPool(grp, matConcrete, "wheelchair_ramps");
    const pTac = createPrimPool(grp, matTerracotta, "tactile_yellow_domes");

    const rampCoords = [
      [-29.8, -roadZ, -1],
      [29.8, -roadZ, -1],
      [-29.8, roadZ, 1],
      [29.8, roadZ, 1],
    ];

    for (const [rx, rz, dir] of rampCoords) {
      const w = 2.6;
      const d = 1.9;
      const zLow = rz;
      const zHigh = rz + dir * d;
      const mbR = pRamp.get(256);

      // Sloped concrete ramp surface
      addSlopeQuad(
        mbR,
        [rx - w * 0.5, 0.02, zLow],
        [rx + w * 0.5, 0.02, zLow],
        [rx + w * 0.5, curbY + 0.004, zHigh],
        [rx - w * 0.5, curbY + 0.004, zHigh],
        shadeColor(colSidewalk, 1.03),
        { groundY: 0.0 }
      );
      // Flared triangular wings
      for (const side of [-1, 1]) {
        const wx0 = rx + side * w * 0.5;
        const wx1 = rx + side * (w * 0.5 + 0.55);
        addSlopeQuad(
          mbR,
          [wx0, curbY + 0.004, zHigh],
          [wx1, curbY + 0.004, zLow],
          [wx0, 0.02, zLow],
          [wx0, 0.02, zLow],
          shadeColor(colCurb, 0.96),
          { groundY: 0.0 }
        );
      }

      // Yellow tactile warning strip at curb edge
      const stripZ = rz + dir * 0.42;
      const mbT = pTac.get(1600);
      mbT.addBox(rx, 0.068, stripZ, w - 0.16, 0.022, 0.56, colTactileYellow, { groundY: 0.0 });
      // Truncated tactile domes grid
      const cols = 10;
      const rows = 3;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const dx = rx - (w * 0.5 - 0.24) + ((w - 0.48) * c) / (cols - 1);
          const dz = stripZ - 0.18 + (0.36 * r) / (rows - 1);
          mbT.addCylinder(dx, 0.075, dz, 0.028, 0.018, 0.016, 6, shadeColor(colTactileYellow, 1.05), { groundY: 0.0 });
        }
      }
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({
      name: "Wheelchair_Tactile_Corner_Ramps",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const pApron = createPrimPool(grp, matConcrete, "driveway_aprons");
    const pGrate = createPrimPool(grp, matIron, "driveway_drain_grates");

    const buildApron = (cx, rz, dir) => {
      const w = drivewayW;
      const d = 3.2;
      const zLow = rz;
      const zHigh = rz + dir * d;
      const mbA = pApron.get(256);

      addSlopeQuad(
        mbA,
        [cx - w * 0.5, 0.025, zLow],
        [cx + w * 0.5, 0.025, zLow],
        [cx + w * 0.5, curbY + 0.002, zHigh],
        [cx - w * 0.5, curbY + 0.002, zHigh],
        shadeColor(colCurb, 0.90),
        { groundY: 0.0 }
      );
      // Chamfered side curb returns
      for (const side of [-1, 1]) {
        const bx = cx + side * (w * 0.5 + 0.18);
        mbA.addBox(bx, 0.09, rz + dir * (d * 0.5), 0.36, 0.18, d, shadeColor(colCurb, 0.86), { groundY: 0.0 });
      }
      // Drainage trench grate bars near throat
      const gz = rz + dir * 0.45;
      const mbG = pGrate.get(1024);
      mbG.addBox(cx, 0.036, gz, w - 0.1, 0.014, 0.30, colIronDark, { groundY: 0.0 });
      const nBars = 14;
      for (let i = 0; i < nBars; i++) {
        const bx = cx - (w * 0.5 - 0.16) + ((w - 0.32) * i) / (nBars - 1);
        mbG.addBox(bx, 0.044, gz, 0.035, 0.014, 0.28, colCharcoal, { groundY: 0.0 });
      }
    };

    for (const dx of northDriveways) buildApron(dx, -roadZ, -1);
    for (const dx of southDriveways) buildApron(dx, roadZ, 1);

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({
      name: "Recessed_Driveway_Aprons",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const pPit = createPrimPool(grp, matMasonry, "tree_pit_curbs");
    const pGrate = createPrimPool(grp, matIron, "tree_pit_grates");
    const pTree = createPrimPool(grp, matBotanical, "jacaranda_primavera_trees");

    // Strictly off-asphalt inside North & South sidewalks (Z = -9.5 and Z = +9.5)
    const treePositions = [
      // North sidewalk
      [-26.5, -9.5], [-13.5, -9.5], [-6.8, -9.5], [6.8, -9.5], [13.5, -9.5], [26.5, -9.5],
      // South sidewalk
      [-26.5, 9.5], [-22.5, 9.5], [-10.8, 9.5], [0.0, 9.5], [10.8, 9.5], [22.5, 9.5], [26.5, 9.5],
    ];

    for (let i = 0; i < treePositions.length; i++) {
      const [tx, tz] = treePositions[i];
      // Cantera-bordered square-ring pit
      pPit.get(512).addRing(tx, curbY, tz, 0.72, 0.98, 0.16, 12, colSand, { groundY: curbY });
      pPit.get(64).addCylinder(tx, curbY + 0.01, tz, 0.70, 0.70, 0.06, 10, colSoil, { groundY: curbY });
      pGrate.get(256).addRing(tx, curbY + 0.075, tz, 0.28, 0.71, 0.02, 12, colBronze, { groundY: curbY });

      // Alternate Jacaranda (warm plum-magenta), Primavera (golden amber), and Jade Jalisco
      const foliageCol = i % 3 === 0 ? colJacaranda : i % 3 === 1 ? colPrimavera : colFoliage;
      const treeH = 7.4 + (i % 4) * 0.95;
      pTree.get(6000).addTreeCluster(
        tx,
        curbY + 0.06,
        tz,
        2,
        0.55,
        treeH,
        colBark,
        foliageCol,
        {
          seed: 9300 + i * 71,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: curbY,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({
      name: "OffAsphalt_TreePits_Jacaranda_Primavera",
      mesh: grp.index,
    }));
  }

  // Helper to build a stepped multi-lot block with genuine architectural relief
  const buildBlockBays = (grpName, bays, frontZ, backZ, zDir, hasMainPortal) => {
    const grp = scene.createMeshGroup(grpName);
    const pWall = createPrimPool(grp, matMasonry, `${grpName}_walls`);
    const pTrim = createPrimPool(grp, matConcrete, `${grpName}_trim`);
    const pGlass = createPrimPool(grp, matGlass, `${grpName}_glass`);
    const pIron = createPrimPool(grp, matIron, `${grpName}_iron`);
    const pGlow = createPrimPool(grp, matWarmOled, `${grpName}_glow`);

    const pools = { glass: pGlass, trim: pTrim, iron: pIron };
    const blockDepth = Math.abs(backZ - frontZ);
    const centerZ = (frontZ + backZ) * 0.5;

    for (let bi = 0; bi < bays.length; bi++) {
      const bay = bays[bi];
      const bx0 = bay.x0;
      const bx1 = bay.x1;
      const bw = bx1 - bx0;
      const bx = (bx0 + bx1) * 0.5;
      const floors = bay.floors;
      const floorH = 3.25;
      const groundH = 4.20;
      const totalH = groundH + (floors - 1) * floorH;
      const wallCol = bay.wallCol;
      const trimCol = bay.trimCol;

      // Ground floor massing
      if (hasMainPortal && bay.isPortalBay) {
        // SPLIT front wall left/right/above around hollow entrance_main X in [-1.85, +1.85], Y in [0.16, 4.16]
        const leftW = (-doorHalfW) - bx0;
        const rightW = bx1 - doorHalfW;
        // Left ground wing
        pWall.get(128).addBox(bx0 + leftW * 0.5, curbY + groundH * 0.5, centerZ, leftW, groundH, blockDepth, wallCol, { groundY: curbY });
        // Right ground wing
        pWall.get(128).addBox(doorHalfW + rightW * 0.5, curbY + groundH * 0.5, centerZ, rightW, groundH, blockDepth, wallCol, { groundY: curbY });
        // Rear core behind hollow vestibule (Z in [backZ, frontZ - doorDepth])
        const rearDepth = blockDepth - doorDepth;
        const rearZ = backZ + rearDepth * 0.5;
        pWall.get(128).addBox(0, curbY + groundH * 0.5, rearZ, doorHalfW * 2, groundH, rearDepth, wallCol, { groundY: curbY });
        // Upper stories above groundH (continuous solid mass from Y = curbY + groundH upward)
        if (floors > 1) {
          const upperH = (floors - 1) * floorH;
          pWall.get(128).addBox(bx, curbY + groundH + upperH * 0.5, centerZ, bw, upperH, blockDepth, wallCol, { groundY: curbY });
        }
        // Cornices split at ground floor so doorway stays unobstructed
        pTrim.get(128).addBox(bx0 + leftW * 0.5, curbY + 0.35, frontZ + zDir * 0.08, leftW, 0.70, 0.24, shadeColor(trimCol, 0.88), { groundY: curbY });
        pTrim.get(128).addBox(doorHalfW + rightW * 0.5, curbY + 0.35, frontZ + zDir * 0.08, rightW, 0.70, 0.24, shadeColor(trimCol, 0.88), { groundY: curbY });

        // Flanking ground-floor storefronts
        addWindowUnit(pools, bx0 + leftW * 0.5, curbY + 2.1, frontZ, Math.min(2.6, leftW - 1.1), 2.5, zDir, { glass: colGlassWarm, mCols: 3, mRows: 2 }, {}, wallCol, trimCol, colIronDark);
        addWindowUnit(pools, doorHalfW + rightW * 0.5, curbY + 2.1, frontZ, Math.min(2.6, rightW - 1.1), 2.5, zDir, { glass: colGlassWarm, mCols: 3, mRows: 2 }, {}, wallCol, trimCol, colIronDark);
      } else {
        // Solid lot mass
        pWall.get(128).addBox(bx, curbY + totalH * 0.5, centerZ, bw, totalH, blockDepth, wallCol, { groundY: curbY });
        // Cantera plinth base band
        pTrim.get(128).addBox(bx, curbY + 0.35, frontZ + zDir * 0.08, bw + 0.04, 0.70, 0.24, shadeColor(trimCol, 0.88), { groundY: curbY });

        // Ground-floor colonial arcade row on wider bays
        if (bw >= 9.0) {
          const arcCount = Math.max(2, Math.floor((bw - 1.2) / 3.4));
          const bayW = (bw - 1.0) / arcCount;
          pTrim.get(1200).addArcadeRow(bx, curbY, frontZ + zDir * 0.55, arcCount, bayW, 3.85, 0.70, 0.52, shadeColor(trimCol, 0.98), {
            segs: 12,
            keystone: true,
            groundY: curbY,
          });
        } else {
          // Recessed commercial storefront windows
          const nStore = Math.max(1, Math.floor(bw / 4.2));
          for (let s = 0; s < nStore; s++) {
            const sx = bx0 + ((s + 0.5) * bw) / nStore;
            addWindowUnit(pools, sx, curbY + 2.05, frontZ, Math.min(2.7, bw / nStore - 1.0), 2.6, zDir, { glass: colGlassWarm, mCols: 3, mRows: 2 }, {}, wallCol, trimCol, colIronDark);
          }
        }
        // Subtle warm storefront signage bar
        pGlow.get(64).addBox(bx, curbY + groundH - 0.32, frontZ + zDir * 0.16, Math.min(3.4, bw * 0.42), 0.18, 0.08, colAmber, { groundY: curbY });
      }

      // Horizontal stringcourse molding between ground and upper stories
      pTrim.get(256).addCorniceProfile(bx, curbY + groundH - 0.12, frontZ, bw + 0.16, 0.32, null, trimCol, {
        height: 0.30,
        zOffset: 0.0,
        yaw: zDir > 0 ? 0 : Math.PI,
        groundY: curbY,
      });

      // Roofline wrap-around cornice
      pTrim.get(512).addCorniceProfile(bx, curbY + totalH - 0.18, centerZ, bw, 0.38, null, shadeColor(trimCol, 1.04), {
        height: 0.42,
        wrapRect: [bw, blockDepth],
        groundY: curbY,
      });

      // Upper-story pilasters & recessed windows with balconies
      const nCols = Math.max(2, Math.floor(bw / 3.4));
      for (let f = 1; f < floors; f++) {
        const fy = curbY + groundH + (f - 0.5) * floorH;
        for (let c = 0; c < nCols; c++) {
          const wx = bx0 + ((c + 0.5) * bw) / nCols;
          const isBalcony = (f === 1 || f === 2) && (c % 2 === 0 || nCols <= 2);
          addWindowUnit(
            pools,
            wx,
            fy,
            frontZ,
            1.65,
            isBalcony ? 2.15 : 1.75,
            zDir,
            { glass: colGlassWarm, mCols: 2, mRows: 2 },
            {},
            wallCol,
            trimCol,
            colIronDark,
            { balcony: isBalcony, balconyDepth: 0.90 }
          );
          // Rear facade windows for 360-degree authenticity
          addWindowUnit(
            pools,
            wx,
            fy,
            backZ,
            1.45,
            1.55,
            -zDir,
            { glass: colGlassWarm, mCols: 2, mRows: 2 },
            {},
            wallCol,
            trimCol,
            colIronDark,
            { balcony: false }
          );
        }
        // Subtle floor band on front
        if (f < floors - 1) {
          pTrim.get(64).addBox(bx, curbY + groundH + f * floorH, frontZ + zDir * 0.06, bw + 0.08, 0.12, 0.16, shadeColor(trimCol, 0.96), { groundY: curbY });
        }
      }

      // Corner & bay divider pilasters
      for (let p = 0; p <= nCols; p++) {
        const px = bx0 + (p * bw) / nCols;
        if (hasMainPortal && bay.isPortalBay && Math.abs(px) < doorHalfW + 0.25) continue;
        pTrim.get(64).addBox(px, curbY + totalH * 0.5, frontZ + zDir * 0.07, 0.28, totalH - 0.3, 0.18, shadeColor(trimCol, 0.94), { groundY: curbY });
      }
    }

    nodeMap.set(grpName, scene.addNode({ name: grpName, mesh: grp.index }));
  };

  // North block stepped bays (5 lots spanning X = -30 to +30, front face at Z = -12.5 facing +Z)
  const northBays = [
    { x0: -30.0, x1: -18.5, floors: 2, wallCol: colSand, trimCol: colIvory },
    { x0: -18.5, x1: -6.5, floors: 3, wallCol: colCream, trimCol: colSand },
    { x0: -6.5, x1: 6.5, floors: 4, wallCol: colIvory, trimCol: colSand, isPortalBay: true },
    { x0: 6.5, x1: 18.5, floors: 3, wallCol: colTerracotta, trimCol: colCream },
    { x0: 18.5, x1: 30.0, floors: 2, wallCol: colCream, trimCol: colIvory },
  ];

  // South block stepped bays (5 lots spanning X = -30 to +30, front face at Z = +12.5 facing -Z)
  const southBays = [
    { x0: -30.0, x1: -17.5, floors: 3, wallCol: colCream, trimCol: colSand },
    { x0: -17.5, x1: -5.5, floors: 2, wallCol: colTerracotta, trimCol: colIvory },
    { x0: -5.5, x1: 6.5, floors: 4, wallCol: colSand, trimCol: colIvory },
    { x0: 6.5, x1: 18.5, floors: 3, wallCol: colIvory, trimCol: colCream },
    { x0: 18.5, x1: 30.0, floors: 2, wallCol: colCream, trimCol: colSand },
  ];

  // =========================================================================
  // 5. North_Facade_Block_Stepped
  // =========================================================================
  buildBlockBays("North_Facade_Block_Stepped", northBays, -sideOuterZ, -39.5, 1, true);

  // =========================================================================
  // 6. South_Facade_Block_Stepped
  // =========================================================================
  buildBlockBays("South_Facade_Block_Stepped", southBays, sideOuterZ, 39.5, -1, false);

  // =========================================================================
  // 7. Terracotta_White_Azoteas_Parapets
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const pDeck = createPrimPool(grp, matMasonry, "azotea_decks_parapets");
    const pTile = createPrimPool(grp, matTerracotta, "azotea_terracotta_tiles");
    const pMetal = createPrimPool(grp, matIron, "azotea_hvac_solar");
    const pGlass = createPrimPool(grp, matGlass, "azotea_skylights");

    const allBaySets = [
      { bays: northBays, z0: -39.5, z1: -sideOuterZ },
      { bays: southBays, z0: sideOuterZ, z1: 39.5 },
    ];

    let bayIdx = 0;
    for (const set of allBaySets) {
      for (const bay of set.bays) {
        const bw = bay.x1 - bay.x0;
        const bx = (bay.x0 + bay.x1) * 0.5;
        const bd = set.z1 - set.z0;
        const bz = (set.z0 + set.z1) * 0.5;
        const roofY = curbY + 4.20 + (bay.floors - 1) * 3.25;

        // White elastomeric waterproofed deck
        pDeck.get(64).addBox(bx, roofY + 0.08, bz, bw - 0.5, 0.16, bd - 0.5, colRoofWhite, { groundY: roofY });

        // Perimeter parapet walls (0.85m high) with stone coping
        const pH = 0.85;
        const pT = 0.36;
        pDeck.get(256).addBox(bx, roofY + pH * 0.5, set.z0 + pT * 0.5, bw, pH, pT, shadeColor(bay.trimCol, 0.96), { groundY: roofY });
        pDeck.get(256).addBox(bx, roofY + pH * 0.5, set.z1 - pT * 0.5, bw, pH, pT, shadeColor(bay.trimCol, 0.96), { groundY: roofY });
        pDeck.get(256).addBox(bay.x0 + pT * 0.5, roofY + pH * 0.5, bz, pT, pH, bd - pT * 2, shadeColor(bay.trimCol, 0.94), { groundY: roofY });
        pDeck.get(256).addBox(bay.x1 - pT * 0.5, roofY + pH * 0.5, bz, pT, pH, bd - pT * 2, shadeColor(bay.trimCol, 0.94), { groundY: roofY });
        // Coping caps
        pTile.get(256).addBox(bx, roofY + pH + 0.05, set.z0 + pT * 0.5, bw + 0.1, 0.10, pT + 0.12, colTerracotta, { groundY: roofY });
        pTile.get(256).addBox(bx, roofY + pH + 0.05, set.z1 - pT * 0.5, bw + 0.1, 0.10, pT + 0.12, colTerracotta, { groundY: roofY });

        // Authentic terracotta pitched barrel-tile roof pavilion on alternating bays
        if (bayIdx % 2 === 0) {
          pTile.get(2800).addPitchedTileRoof(bx, roofY + 0.18, bz - bd * 0.16, bw * 0.72, 1.85, bd * 0.34, colTerracotta, {
            ridgeAlong: "x",
            tilePitch: 0.52,
            maxCourses: 22,
            overhang: 0.35,
            groundY: roofY,
          });
        } else {
          // Skylight lantern frame
          pDeck.get(128).addBox(bx, roofY + 0.55, bz - 2.0, 3.8, 0.70, 2.8, shadeColor(colIvory, 0.96), { groundY: roofY });
          pGlass.get(128).addBox(bx, roofY + 0.94, bz - 2.0, 3.4, 0.14, 2.4, colGlassWarm, { groundY: roofY });
        }

        // Stairwell penthouse (cubo de escalera) — kept within 18m total height cap
        const stairH = Math.min(2.2, Math.max(1.2, 17.6 - roofY));
        pDeck.get(128).addBox(bx + bw * 0.24, roofY + stairH * 0.5 + 0.16, bz + bd * 0.22, 3.2, stairH, 3.0, shadeColor(bay.wallCol, 0.95), { groundY: roofY });

        // Solar water heater rack
        const sx = bx - bw * 0.24;
        const sz = bz + bd * 0.18;
        pMetal.get(256).addBox(sx, roofY + 0.65, sz, 2.2, 0.08, 1.5, colSolarPanel, { groundY: roofY });
        pMetal.get(256).addCylinder(sx - 1.0, roofY + 1.05, sz - 0.55, 0.24, 0.24, 0.01, 10, colIvory, { groundY: roofY });
        pMetal.get(256).addBox(sx, roofY + 1.05, sz - 0.55, 2.0, 0.44, 0.44, colIvory, { groundY: roofY });
        pMetal.get(128).addBox(sx - 0.85, roofY + 0.45, sz, 0.08, 0.68, 1.3, colCharcoal, { groundY: roofY });
        pMetal.get(128).addBox(sx + 0.85, roofY + 0.45, sz, 0.08, 0.68, 1.3, colCharcoal, { groundY: roofY });

        // Tinaco water tank on masonry pedestal
        const tx = bx + bw * 0.12;
        const tz = bz - bd * 0.28;
        pDeck.get(128).addBox(tx, roofY + 0.48, tz, 1.4, 0.68, 1.4, shadeColor(colSand, 0.90), { groundY: roofY });
        pMetal.get(256).addCylinder(tx, roofY + 0.82, tz, 0.56, 0.56, 1.25, 14, colCharcoal, { groundY: roofY });

        // Screened HVAC unit
        const hx = bx - bw * 0.06;
        const hz = bz + bd * 0.24;
        pMetal.get(256).addBox(hx, roofY + 0.66, hz, 2.4, 1.0, 1.6, shadeColor(colCharcoal, 1.08), { groundY: roofY });
        pDeck.get(128).addBox(hx, roofY + 0.72, hz + 0.95, 2.8, 1.12, 0.12, shadeColor(bay.trimCol, 0.86), { groundY: roofY });

        bayIdx++;
      }
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({
      name: "Terracotta_White_Azoteas_Parapets",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 8. Streetlamps_Bollards_Signage
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const pIron = createPrimPool(grp, matIron, "streetlamps_iron");
    const pLamp = createPrimPool(grp, matWarmOled, "streetlamps_amber_oled");
    const pSign = createPrimPool(grp, matMasonry, "signage_benches_wood");
    const pAccent = createPrimPool(grp, matBotanical, "signage_jade_accent");

    const addStreetlamp = (lx, ly, lz, armDirZ) => {
      const mI = pIron.get(512);
      const mL = pLamp.get(256);
      // Tapered ornamental pole base & shaft
      mI.addCylinder(lx, ly, lz, 0.18, 0.12, 0.85, 10, colIronDark, { groundY: ly });
      mI.addCylinder(lx, ly + 0.85, lz, 0.085, 0.055, 4.35, 10, colIronDark, { groundY: ly });
      // Decorative collar
      mI.addRing(lx, ly + 0.82, lz, 0.09, 0.16, 0.10, 10, colBronze, { groundY: ly });
      // Curved bracket arm
      const dirs = armDirZ === 0 ? [-1, 1] : [armDirZ];
      for (const d of dirs) {
        mI.addTube(
          [
            [lx, ly + 4.95, lz],
            [lx, ly + 5.25, lz + d * 0.45],
            [lx, ly + 5.15, lz + d * 0.88],
          ],
          0.032,
          6,
          colIronDark,
          { groundY: ly }
        );
        // Luminaire hood & warm amber OLED globe
        mI.addCylinder(lx, ly + 5.06, lz + d * 0.88, 0.22, 0.12, 0.12, 10, colIronDark, { groundY: ly });
        mL.addSphere(lx, ly + 4.94, lz + d * 0.88, 0.16, 0.14, 0.16, 6, 8, colAmber, { groundY: ly });
      }
    };

    // Sidewalk streetlamps
    for (const lx of [-24.0, -10.5, 4.0, 18.0, 29.0]) {
      addStreetlamp(lx, curbY, -8.35, 1);
      addStreetlamp(lx, curbY, 8.35, -1);
    }
    // Central camellón double-arm streetlamps
    for (const lx of [-18.0, -6.5, 6.5, 18.0]) {
      addStreetlamp(lx, 0.165, 0.0, 0);
    }

    // Cast-iron / bronze bollards along corners & main entrance plaza
    const bollardXs = [-29.0, -27.2, -3.1, -2.2, 2.2, 3.1, 27.2, 29.0];
    for (const bx of bollardXs) {
      for (const bz of [-8.2, 8.2]) {
        pIron.get(128).addCylinder(bx, curbY, bz, 0.10, 0.08, 0.82, 10, colIronDark, { groundY: curbY });
        pLamp.get(64).addCylinder(bx, curbY + 0.72, bz, 0.086, 0.086, 0.06, 10, colOrange, { groundY: curbY });
        pIron.get(64).addSphere(bx, curbY + 0.84, bz, 0.085, 0.06, 0.085, 5, 8, colBronze, { groundY: curbY });
      }
    }

    // Wood-slat benches tucked off the walkway line
    for (const [bx, bz, facing] of [[-16.2, -11.4, 1], [10.2, -11.4, 1], [-12.5, 11.4, -1], [14.5, 11.4, -1]]) {
      pSign.get(128).addBox(bx, curbY + 0.44, bz, 1.9, 0.07, 0.52, colWood, { groundY: curbY });
      pSign.get(128).addBox(bx, curbY + 0.74, bz - facing * 0.24, 1.9, 0.36, 0.07, colWood, { groundY: curbY });
      for (const sx of [-0.78, 0.78]) {
        pIron.get(64).addBox(bx + sx, curbY + 0.24, bz, 0.08, 0.48, 0.52, colIronDark, { groundY: curbY });
      }
    }

    // Classic Guadalajara corner street signage posts ("Av. Universidad")
    for (const [sx, sz] of [[-28.8, -8.8], [28.8, 8.8]]) {
      pIron.get(128).addCylinder(sx, curbY, sz, 0.06, 0.05, 3.1, 8, colIronDark, { groundY: curbY });
      pAccent.get(64).addBox(sx + 0.38, curbY + 2.85, sz, 0.92, 0.26, 0.06, colJade, { groundY: curbY });
      pSign.get(64).addBox(sx + 0.38, curbY + 2.85, sz + 0.036, 0.78, 0.14, 0.02, colIvory, { groundY: curbY });
      pSign.get(64).addBox(sx + 0.38, curbY + 2.85, sz - 0.036, 0.78, 0.14, 0.02, colIvory, { groundY: curbY });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({
      name: "Streetlamps_Bollards_Signage",
      mesh: grp.index,
    }));
  }

  // =========================================================================
  // 9. entrance_main (TRUE OPEN walkable portal on +Z facing Av. Universidad)
  //    localX = 0.0, localZ = -12.5, width = 3.70m, height = 4.00m, depth = 6.20m
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const pStone = createPrimPool(grp, matMasonry, "entrance_main_stone");
    const pMetal = createPrimPool(grp, matIron, "entrance_main_metal");
    const pGlass = createPrimPool(grp, matGlass, "entrance_main_glass");
    const pGlow = createPrimPool(grp, matWarmOled, "entrance_main_oled");

    const fz = -sideOuterZ; // -12.5
    const bz = fz - doorDepth; // -18.7
    const midZ = (fz + bz) * 0.5;
    const hw = doorHalfW; // 1.85 (opening width = 3.70m)

    // Exterior sculpted cantera portal jamb piers (outside the 3.70m clear opening)
    pStone.get(256).addBox(-hw - 0.36, curbY + doorH * 0.5 + 0.15, fz + 0.16, 0.72, doorH + 0.30, 0.62, colSand, { groundY: curbY });
    pStone.get(256).addBox(hw + 0.36, curbY + doorH * 0.5 + 0.15, fz + 0.16, 0.72, doorH + 0.30, 0.62, colSand, { groundY: curbY });
    // Sculpted lintel header above the 4.00m opening
    pStone.get(256).addBox(0, curbY + doorH + 0.38, fz + 0.18, hw * 2 + 1.65, 0.76, 0.74, colIvory, { groundY: curbY });

    // Projecting bronze-and-glass marquee canopy (above Y = curbY + doorH)
    pMetal.get(256).addBox(0, curbY + doorH + 0.22, fz + 1.35, hw * 2 + 1.4, 0.18, 2.25, colIronDark, { groundY: curbY });
    pGlass.get(64).addBox(0, curbY + doorH + 0.33, fz + 1.35, hw * 2 + 1.0, 0.06, 1.95, colGlassWarm, { groundY: curbY });
    // Warm amber OLED soffit light bars under marquee
    pGlow.get(64).addBox(0, curbY + doorH + 0.11, fz + 1.35, hw * 1.6, 0.04, 0.22, colAmber, { groundY: curbY });
    // Tie rods anchoring marquee back to facade
    for (const side of [-1, 1]) {
      pMetal.get(128).addTube(
        [
          [side * (hw + 0.45), curbY + doorH + 1.35, fz + 0.12],
          [side * (hw + 0.45), curbY + doorH + 0.30, fz + 2.15],
        ],
        0.032,
        6,
        colBronze,
        { groundY: curbY }
      );
    }

    // Hollow walkable vestibule interior (Z from -12.5 to -18.7, 6.20m deep!)
    // Tiled travertine floor resting flush on sidewalk Y = 0.16m
    pStone.get(64).addBox(0, curbY + 0.015, midZ, hw * 2 + 0.4, 0.03, doorDepth, shadeColor(colCream, 1.04), { groundY: curbY });
    // Interior side walls
    pStone.get(128).addBox(-hw - 0.12, curbY + doorH * 0.5, midZ, 0.24, doorH, doorDepth, colCream, { groundY: curbY });
    pStone.get(128).addBox(hw + 0.12, curbY + doorH * 0.5, midZ, 0.24, doorH, doorDepth, colCream, { groundY: curbY });
    // Interior rear wall at Z = -18.7
    pStone.get(64).addBox(0, curbY + doorH * 0.5, bz - 0.10, hw * 2 + 0.48, doorH, 0.24, shadeColor(colSand, 0.96), { groundY: curbY });
    // Decorative warm backlit feature panel on rear wall
    pGlow.get(64).addBox(0, curbY + 2.1, bz + 0.05, 2.2, 2.2, 0.06, colAmber, { groundY: curbY });
    // Coffered ceiling & warm cove lighting
    pStone.get(64).addBox(0, curbY + doorH + 0.08, midZ, hw * 2 + 0.48, 0.16, doorDepth, colIvory, { groundY: curbY });
    for (const cz of [-14.2, -16.8]) {
      pGlow.get(64).addBox(0, curbY + doorH - 0.02, cz, hw * 1.5, 0.05, 0.24, colAmber, { groundY: curbY });
    }

    // Open double glass doors folded neatly back against the interior side walls (never blocking opening!)
    for (const side of [-1, 1]) {
      pMetal.get(64).addBox(side * (hw - 0.08), curbY + 1.45, fz - 0.85, 0.08, 2.85, 1.35, colBronze, { groundY: curbY });
      pGlass.get(64).addBox(side * (hw - 0.08), curbY + 1.45, fz - 0.85, 0.04, 2.55, 1.12, colGlassWarm, { groundY: curbY });
    }

    // Flanking terracotta/cantera planters outside portal
    for (const side of [-1, 1]) {
      const px = side * (hw + 1.18);
      const pz = fz + 0.95;
      pStone.get(256).addCylinder(px, curbY, pz, 0.34, 0.44, 0.68, 12, colTerracotta, { groundY: curbY });
      pStone.get(64).addCylinder(px, curbY + 0.66, pz, 0.40, 0.40, 0.06, 12, colSoil, { groundY: curbY });
    }

    nodeMap.set("entrance_main", scene.addNode({
      name: "entrance_main",
      mesh: grp.index,
    }));
  }

  // Build exact root node hierarchy matching requiredParts + entrance_main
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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: -sideOuterZ,
        widthM: Number((doorHalfW * 2).toFixed(2)),
        heightM: Number(doorH.toFixed(2)),
        hollowDepthM: Number(doorDepth.toFixed(2)),
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC93();
