#!/usr/bin/env node
/**
 * Wave-6 Interior Shard Builder: I33
 * Mercado San Juan de Dios Pasillo Artesanias (Guadalajara, Jalisco)
 * Inspired by Alejandro Zohn's vaulted concrete latticework & open artisan market halls.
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
const SHARD_ID = "I33";
const BUILDER_NAME = "build_I33.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calzada Independencia";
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
      const dirShade = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.03 : 0.95;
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

function addWroughtRailing(pool, x0, z0, x1, z1, yBase, height, postSpacing, colIron, colWood) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.15) return;
  const yaw = -Math.atan2(dz, dx);
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;

  // Bottom shoe rail, mid rail, and warm timber handrail
  pool.get(64).addBox(cx, yBase + 0.08, cz, len, 0.06, 0.07, colIron, { yaw, groundY: yBase });
  pool.get(64).addBox(cx, yBase + height * 0.52, cz, len, 0.04, 0.05, colIron, { yaw, groundY: yBase });
  pool.get(64).addBox(cx, yBase + height, cz, len + 0.04, 0.07, 0.10, colWood, { yaw, groundY: yBase });

  const nBal = Math.max(2, Math.floor(len / 0.28));
  for (let i = 0; i <= nBal; i++) {
    const t = i / nBal;
    const bx = x0 + dx * t;
    const bz = z0 + dz * t;
    const isPost = i === 0 || i === nBal || (i % Math.max(2, Math.round(postSpacing / 0.28)) === 0);
    const sz = isPost ? 0.09 : 0.032;
    pool.get(32).addBox(bx, yBase + height * 0.5, bz, sz, height, sz, colIron, { yaw, groundY: yBase });
    if (isPost) {
      pool.get(32).addSphere(bx, yBase + height + 0.08, bz, 0.055, 0.065, 0.055, 6, 8, colIron, { groundY: yBase });
    }
  }
}

function addArchedStairRun(poolStone, poolIron, poolWood, xCenter, zBottom, zTop, yBottom, yTop, width, steps, colStone, colRiser, colIron, colWood) {
  const dzTotal = zTop - zBottom;
  const dyTotal = yTop - yBottom;
  const stepD = dzTotal / steps;
  const stepH = dyTotal / steps;
  const signZ = dzTotal >= 0 ? 1 : -1;

  for (let i = 0; i < steps; i++) {
    const sy = yBottom + (i + 0.5) * stepH;
    const sz = zBottom + (i + 0.5) * stepD;
    const treadY = yBottom + (i + 1) * stepH;
    // Step tread slab + riser
    poolStone.get(48).addBox(
      xCenter,
      treadY - 0.04,
      sz,
      width,
      0.08,
      Math.abs(stepD) + 0.06,
      colStone,
      { groundY: yBottom }
    );
    poolStone.get(48).addBox(
      xCenter,
      sy,
      sz - signZ * Math.abs(stepD) * 0.42,
      width - 0.04,
      stepH,
      0.08,
      colRiser,
      { groundY: yBottom }
    );
  }

  // Inclined side stringers (two steel/stone stringer beams)
  const strLen = Math.hypot(dzTotal, dyTotal);
  const slopeSteps = 12;
  for (const sxOff of [-width * 0.5 - 0.07, width * 0.5 + 0.07]) {
    const sx = xCenter + sxOff;
    const pts = [];
    for (let k = 0; k <= slopeSteps; k++) {
      const t = k / slopeSteps;
      pts.push([sx, Math.max(yBottom + 0.07, yBottom + dyTotal * t - 0.04), zBottom + dzTotal * t]);
    }
    poolIron.get(160).addTube(pts, 0.09, 6, colIron, { groundY: yBottom });

    // Sloped handrail
    const railPts = [];
    for (let k = 0; k <= slopeSteps; k++) {
      const t = k / slopeSteps;
      railPts.push([sx, yBottom + dyTotal * t + 1.02, zBottom + dzTotal * t]);
    }
    poolWood.get(160).addTube(railPts, 0.045, 6, colWood, { groundY: yBottom });

    // Vertical balusters along stringer
    for (let i = 0; i <= steps; i += 2) {
      const t = i / steps;
      const by = yBottom + dyTotal * t;
      const bz = zBottom + dzTotal * t;
      poolIron.get(28).addBox(sx, by + 0.51, bz, 0.036, 1.02, 0.036, colIron, { groundY: yBottom });
    }
  }

  // Support column under midpoint of stair flight
  if (strLen > 3.5) {
    const midY = (yBottom + yTop) * 0.5 - 0.12;
    const midZ = (zBottom + zTop) * 0.5;
    poolStone.get(96).addCylinder(xCenter, yBottom, midZ, 0.24, 0.20, Math.max(0.4, midY - yBottom), 12, colRiser, { groundY: yBottom });
  }
}

function addLanternPendant(poolIron, poolGlow, x, yTop, yBulb, z, scale, colIron, colGlow, colAmberTrim) {
  // Suspension chain/rod
  const rodH = Math.max(0.25, yTop - yBulb);
  poolIron.get(32).addCylinder(x, yBulb + 0.34 * scale, z, 0.025 * scale, 0.025 * scale, rodH, 8, colIron, { groundY: 0.0 });
  // Canopy rosette at ceiling/beam
  poolIron.get(48).addLathe(
    x, yTop - 0.14 * scale, z,
    [[0.02 * scale, 0], [0.22 * scale, 0.02], [0.16 * scale, 0.12 * scale], [0.06 * scale, 0.14 * scale]],
    10, colIron, { groundY: 0.0 }
  );
  // Decorative lantern hood & lower finial
  poolIron.get(80).addLathe(
    x, yBulb, z,
    [
      [0.01, -0.44 * scale],
      [0.10 * scale, -0.32 * scale],
      [0.24 * scale, -0.22 * scale],
      [0.20 * scale, -0.18 * scale],
      [0.28 * scale, 0.22 * scale],
      [0.44 * scale, 0.26 * scale],
      [0.34 * scale, 0.36 * scale],
      [0.12 * scale, 0.44 * scale],
      [0.02, 0.48 * scale],
    ],
    12, colIron, { groundY: 0.0 }
  );
  // Glowing warm amber blown-glass globe
  poolGlow.get(96).addSphere(x, yBulb + 0.02 * scale, z, 0.22 * scale, 0.26 * scale, 0.22 * scale, 8, 12, colGlow, { groundY: 0.0 });
  // Delicate brass cage ribs
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4;
    const rx = Math.cos(a) * 0.25 * scale;
    const rz = Math.sin(a) * 0.25 * scale;
    poolIron.get(48).addTube(
      [
        [x + rx * 0.72, yBulb - 0.20 * scale, z + rz * 0.72],
        [x + rx * 1.12, yBulb + 0.02 * scale, z + rz * 1.12],
        [x + rx * 1.0, yBulb + 0.24 * scale, z + rz * 1.0],
      ],
      0.014 * scale, 5, colAmberTrim, { groundY: 0.0 }
    );
  }
}

function addArtisanPot(pool, x, yBase, z, styleIdx, scale, color) {
  const profiles = [
    // Classic Tlaquepaque olla
    [[0.0, 0.0], [0.14, 0.0], [0.24, 0.14], [0.28, 0.32], [0.22, 0.48], [0.14, 0.56], [0.18, 0.62], [0.13, 0.64], [0.10, 0.56]],
    // Tall amphora vase
    [[0.0, 0.0], [0.12, 0.0], [0.16, 0.18], [0.23, 0.42], [0.20, 0.62], [0.10, 0.76], [0.14, 0.84], [0.09, 0.86], [0.07, 0.75]],
    // Wide barro brunido bowl
    [[0.0, 0.0], [0.16, 0.0], [0.28, 0.12], [0.33, 0.26], [0.30, 0.34], [0.25, 0.34], [0.22, 0.22], [0.0, 0.08]],
  ];
  const prof = profiles[styleIdx % profiles.length].map(([r, y]) => [r * scale, y * scale]);
  pool.get(220).addLathe(x, yBase, z, prof, 12, color, { groundY: yBase });
}

function buildI33() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I33_Mercado_San_Juan_De_Dios_Pasillo_Artesanias");

  // Strictly Zero-Blue Warm Guadalajara Market PBR Materials
  const matCantera = scene.addMaterial("Cantera_Y_Concreto_Zohn", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matStucco = scene.addMaterial("Muros_Estuco_Y_Barro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matFloorTile = scene.addMaterial("Loseta_Barro_Y_Talavera_Calida", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.56,
  });
  const matWoodParota = scene.addMaterial("Madera_Parota_Artesanal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  });
  const matTextiles = scene.addMaterial("Textiles_Y_Toldos_Mercado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.88,
    doubleSided: true,
  });
  const matIronBronze = scene.addMaterial("Herreria_Y_Bronce_Mercado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matAmberGlass = scene.addMaterial("Domos_Cristal_Ambar", {
    baseColorFactor: [0.95, 0.78, 0.48, 0.82],
    metallicFactor: 0.08,
    roughnessFactor: 0.14,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_Cove", {
    baseColorFactor: [1.0, 0.88, 0.54, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.62, 0.18],
    doubleSided: true,
  });

  // Palette derived verbatim from WORK_QUEUE.json paletteHexes + warm neutrals (zero blue!)
  const colSandstone = hexToLinear("#E6C79C");
  const colTerracotta = hexToLinear("#C8643C");
  const colBrickRed = hexToLinear("#9E3B2B");
  const colDarkWood = hexToLinear("#4B3E35");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#F2E6D4");
  const colConcrete = hexToLinear("#CFC2B0");
  const colSidewalk = hexToLinear("#C6BAA9");
  const colCurb = hexToLinear("#B0A393");
  const colTactile = hexToLinear("#D89B2B");
  const colParota = hexToLinear("#6E4428");
  const colIron = hexToLinear("#2B231E");
  const colBronze = hexToLinear("#9E6E3B");
  const colOrange = hexToLinear("#FF6B00");
  const colClayDark = hexToLinear("#874129");
  const colOchre = hexToLinear("#D8914E");
  const colGlassWarm = hexToLinear("#F0C878");
  const colFoliage = hexToLinear("#3B6E4C");
  const colApron = hexToLinear("#4E443C");

  // Layout constants (matches dimensionsM: 44 x 14 x 38)
  // Parcel: X in [-22, +22], Z in [-19, +19], Y in [0, 14]
  // Building walls: X = ±20.0, Z = ±15.0 (40m x 30m footprint)
  // Front +Z street sidewalk (banqueta, 0.16m raised): Z in [+15.0, +18.6]
  // entrance_main: centered at (0, 0, +15.0), opening X in [-3.2, +3.2] (6.4m), Y in [0.02, 5.2] (5.18m)
  const wallX = 20.0;
  const wallZ = 15.0;
  const mezzY = 5.0;
  const eaveY = 10.4;
  const portalW = 6.4; // X in [-3.2, +3.2]
  const portalH = 5.2;
  const sidePortalW = 5.6; // Z in [-2.8, +2.8]
  const sidePortalH = 4.6;
  const bayZs = [-12.0, -6.0, 0.0, 6.0, 12.0];

  const nodeMap = new Map();

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0 (Y=0.000 base, patterned market tiles + 0.16m banquetas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const poolTile = createPrimPool(grp, matFloorTile, "floor_loseta_tiles");
    const poolStone = createPrimPool(grp, matCantera, "floor_banqueta_curbs");
    const poolIron = createPrimPool(grp, matIronBronze, "floor_drains_bollards");
    const poolFoliage = createPrimPool(grp, matTextiles, "sidewalk_planter_shrubs");

    // Solid foundation slab resting cleanly at Y = 0.0000 (top at Y = 0.04m interior walkable plane)
    poolStone.get(64).addBox(0, 0.02, 0, 44.0, 0.04, 38.0, colApron, { groundY: 0.0 });

    // Interior patterned terracotta & cantera floor slab (X in [-19.8, +19.8], Z in [-14.8, +14.8])
    const tileNX = 20;
    const tileNZ = 16;
    const tileW = 39.6 / tileNX;
    const tileD = 29.6 / tileNZ;
    for (let ix = 0; ix < tileNX; ix++) {
      for (let iz = 0; iz < tileNZ; iz++) {
        const tx = -19.8 + (ix + 0.5) * tileW;
        const tz = -14.8 + (iz + 0.5) * tileD;
        const inCentral = Math.abs(tx) < 3.4;
        const inCross = Math.abs(tz) < 2.2 || Math.abs(Math.abs(tz) - 9.2) < 1.3;
        const checker = (ix + iz) % 2 === 0;
        let col = checker ? colSandstone : shadeColor(colSandstone, 0.91);
        if (inCentral) {
          col = Math.abs(tx) > 2.85 ? colJade : checker ? colIvory : shadeColor(colTerracotta, 0.95);
        } else if (inCross) {
          col = checker ? colSandstone : shadeColor(colOchre, 0.92);
        }
        poolTile.get(28).addBox(tx, 0.048, tz, tileW - 0.03, 0.016, tileD - 0.03, col, { groundY: 0.0 });
      }
    }

    // Raised 0.16m exterior concrete sidewalks (banquetas) framing +Z (Calzada Independencia) & flanks
    // Split +Z banqueta outside the smooth ramped entrance apron (X in [-3.4, +3.4])
    for (const side of [-1, 1]) {
      const segW = 18.6;
      const segCx = side * (3.4 + segW * 0.5);
      // Main 0.16m raised banqueta slab
      poolStone.get(48).addBox(segCx, 0.08, 16.8, segW, 0.16, 3.6, colSidewalk, { groundY: 0.0 });
      // Beveled concrete street curb along Z = 18.6
      poolStone.get(48).addBox(segCx, 0.075, 18.72, segW, 0.15, 0.24, colCurb, { groundY: 0.0 });
      // Yellow tactile wheelchair warning strips near entrance curb & outer corners
      poolTile.get(32).addBox(side * 4.4, 0.166, 18.2, 1.5, 0.016, 0.65, colTactile, { groundY: 0.0 });
      poolTile.get(32).addBox(side * 16.8, 0.166, 18.2, 1.8, 0.016, 0.65, colTactile, { groundY: 0.0 });

      // Side 0.16m banquetas along -X / +X outside side portals (Z in [-2.8, +2.8])
      for (const zSide of [-1, 1]) {
        const sLen = 12.2;
        const sCz = zSide * (2.8 + sLen * 0.5);
        poolStone.get(36).addBox(side * 21.0, 0.08, sCz, 2.0, 0.16, sLen, colSidewalk, { groundY: 0.0 });
      }
    }

    // North (-Z) exterior banqueta flanks outside rear portal
    for (const side of [-1, 1]) {
      poolStone.get(36).addBox(side * 12.7, 0.08, -16.8, 18.6, 0.16, 3.6, colSidewalk, { groundY: 0.0 });
      poolStone.get(36).addBox(side * 12.7, 0.075, -18.72, 18.6, 0.15, 0.24, colCurb, { groundY: 0.0 });
    }

    // Smooth entry aprons connecting exterior street grade to interior floor (no vertical lip!)
    poolStone.get(32).addBox(0, 0.032, 16.9, 6.8, 0.04, 3.8, colSandstone, { groundY: 0.0 });
    poolStone.get(32).addBox(0, 0.032, -16.9, 6.8, 0.04, 3.8, colSandstone, { groundY: 0.0 });
    poolTile.get(32).addBox(0, 0.056, 15.6, 6.4, 0.012, 0.65, colTactile, { groundY: 0.0 });

    // Central brass drainage grates running down the main pasillo edges
    for (let z = -12; z <= 12; z += 4) {
      for (const sx of [-3.3, 3.3]) {
        poolIron.get(32).addBox(sx, 0.056, z, 0.24, 0.012, 1.4, colBronze, { groundY: 0.0 });
      }
    }

    // Exterior bronze bollards along +Z sidewalk edge (outside doorway X in [-3.6, +3.6])
    for (const bx of [-18, -13, -8.5, -4.6, 4.6, 8.5, 13, 18]) {
      poolIron.get(80).addCylinder(bx, 0.16, 18.1, 0.11, 0.095, 0.86, 10, colIron, { groundY: 0.16 });
      poolIron.get(48).addRing(bx, 0.82, 18.1, 0.08, 0.115, 0.06, 10, colBronze, { groundY: 0.16 });
      poolIron.get(48).addSphere(bx, 1.04, 18.1, 0.095, 0.075, 0.095, 6, 8, colIron, { groundY: 0.16 });
    }

    // Off-asphalt raised sidewalk tree planters on far +Z corners (X = ±17.2, Z = +16.4)
    for (const sx of [-17.2, 17.2]) {
      poolStone.get(96).addBox(sx, 0.36, 16.4, 2.4, 0.40, 2.0, colCanteraSafe(colSandstone), { groundY: 0.16 });
      poolTile.get(32).addBox(sx, 0.56, 16.4, 2.0, 0.04, 1.6, colDarkWood, { groundY: 0.16 });
      // Multi-lobe compact market ficus tree strictly inside sidewalk planter
      poolFoliage.get(1600).addTreeCluster(sx, 0.56, 16.4, 1, 0.0, 4.2, colParota, colFoliage, {
        seed: sx > 0 ? 3301 : 3302,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: 0.56,
      });
    }

    nodeMap.set("Walkable_Floor_Slab_Y0", scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main (+Z Calzada Independencia Hollow Portal & Canopy)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "entrance_cantera_portal");
    const poolWood = createPrimPool(grp, matWoodParota, "entrance_timber_marquee");
    const poolIron = createPrimPool(grp, matIronBronze, "entrance_iron_brackets");
    const poolGlow = createPrimPool(grp, matWarmOled, "entrance_amber_lights");

    // Sculpted flanking pilasters OUTSIDE the open portal (X = ±3.65, leaving X in [-3.2, +3.2] 100% open!)
    for (const side of [-1, 1]) {
      const px = side * 3.72;
      poolStone.get(48).addBox(px, 0.55, wallZ + 0.18, 1.05, 1.10, 1.15, colTerracotta, { groundY: 0.0 });
      poolStone.get(48).addBox(px, 3.25, wallZ + 0.16, 0.88, 4.30, 0.96, colSandstone, { groundY: 0.0 });
      poolStone.get(48).addBox(px, 5.55, wallZ + 0.22, 1.12, 0.42, 1.18, colIvory, { groundY: 0.0 });
      // Decorative jade tile vertical accent inset
      poolStone.get(32).addBox(px, 3.2, wallZ + 0.65, 0.28, 3.4, 0.06, colJade, { groundY: 0.0 });

      // Side vestibule guide jambs extending inward (X = ±3.55, Z = +12.5..+14.8)
      poolStone.get(48).addBox(side * 3.58, 2.6, 13.7, 0.46, 5.2, 2.4, colIvory, { groundY: 0.0 });
    }

    // Upper transom lintel arch spanning above Y = 5.2 (leaves Y in [0.05, 5.18] completely open!)
    poolStone.get(360).addArch(0, 5.15, wallZ + 0.08, 8.2, 3.05, 0.92, 0.56, 18, colSandstone, {
      keystone: true,
      spandrel: true,
      groundY: 0.0,
    });
    // Ornamental terracotta frieze band above portal
    poolStone.get(48).addBox(0, 8.55, wallZ + 0.28, 8.8, 0.68, 0.95, colTerracotta, { groundY: 0.0 });
    poolStone.get(160).addCorniceProfile(0, 8.88, wallZ + 0.20, 9.1, 0.55, null, colIvory, {
      height: 0.46,
      zOffset: 0.28,
      groundY: 0.0,
    });
    // Relief medallion plaque ("PASILLO ARTESANIAS") framed in bronze & jade
    poolStone.get(48).addBox(0, 8.55, wallZ + 0.78, 5.4, 0.46, 0.08, colJade, { groundY: 0.0 });
    poolIron.get(48).addBox(0, 8.55, wallZ + 0.81, 5.6, 0.06, 0.06, colBronze, { groundY: 0.0 });
    poolIron.get(48).addBox(0, 8.32, wallZ + 0.81, 5.6, 0.06, 0.06, colBronze, { groundY: 0.0 });

    // Projecting timber & bronze marquee canopy at Y = 5.45..6.05 (Z = +14.9..+17.5)
    poolWood.get(64).addBox(0, 5.58, 16.25, 8.6, 0.24, 2.7, colParota, { groundY: 0.0 });
    poolIron.get(64).addBox(0, 5.72, 17.58, 8.76, 0.14, 0.12, colIron, { groundY: 0.0 });
    poolIron.get(64).addBox(0, 5.46, 17.58, 8.76, 0.08, 0.10, colBronze, { groundY: 0.0 });

    // Cantilevered scrolled wrought-iron brackets supporting canopy
    for (const bx of [-3.7, -1.9, 1.9, 3.7]) {
      poolIron.get(96).addTube(
        [[bx, 4.35, 15.1], [bx, 4.85, 16.1], [bx, 5.46, 17.3]],
        0.045, 6, colIron, { groundY: 0.0 }
      );
      poolIron.get(96).addTube(
        [[bx, 5.46, 15.1], [bx, 5.46, 17.35]],
        0.038, 6, colIron, { groundY: 0.0 }
      );
    }

    // Warm amber soffit LED strips & hanging portal lanterns flanking entrance
    poolGlow.get(32).addBox(0, 5.44, 16.4, 6.2, 0.04, 0.16, colAmber, { groundY: 0.0 });
    for (const lx of [-4.6, 4.6]) {
      addLanternPendant(poolIron, poolGlow, lx, 5.46, 4.45, 15.95, 0.85, colIron, colAmber, colBronze);
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Perimeter_Walls_With_Open_Portals (4 walls, 4 unobstructed portals)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const poolWall = createPrimPool(grp, matStucco, "perimeter_stucco_walls");
    const poolTrim = createPrimPool(grp, matCantera, "perimeter_cantera_trim");
    const poolGlass = createPrimPool(grp, matAmberGlass, "perimeter_clerestory_glass");
    const poolIron = createPrimPool(grp, matIronBronze, "perimeter_window_mullions");

    const wallThick = 0.62;
    const hw = portalW * 0.5; // 3.2m

    // +Z (South) & -Z (North) walls split cleanly around the 6.4m x 5.2m center portal
    for (const zSign of [1, -1]) {
      const wz = zSign * wallZ;
      for (const xSide of [-1, 1]) {
        const bayW = wallX - hw; // 16.8m
        const bayCx = xSide * (hw + bayW * 0.5);
        // Lower dado / wainscoting in deep terracotta-brick
        poolWall.get(32).addBox(bayCx, 0.72, wz, bayW, 1.44, wallThick + 0.08, colBrickRed, { groundY: 0.0 });
        // Main stucco wall up to clerestory sill (Y = 7.4)
        poolWall.get(32).addBox(bayCx, 4.42, wz, bayW, 5.96, wallThick, colSandstone, { groundY: 0.0 });
        // Upper lintel band above clerestory windows (Y = 9.4..10.4)
        poolWall.get(32).addBox(bayCx, 9.9, wz, bayW, 1.0, wallThick, colIvory, { groundY: 0.0 });
        // Parapet wall rising above roofline (Y = 10.4..11.25)
        poolTrim.get(32).addBox(bayCx, 10.82, wz, bayW + 0.2, 0.85, wallThick + 0.14, colTerracotta, { groundY: 0.0 });

        // Exterior stone buttress pilasters & clerestory bays
        for (let b = 0; b < 3; b++) {
          const cx = xSide * (6.2 + b * 4.8);
          poolTrim.get(32).addBox(cx - xSide * 2.2, 5.2, wz, 0.72, 10.4, wallThick + 0.36, colConcrete, { groundY: 0.0 });
          // Clerestory amber glass window panel (Y = 7.4..9.4)
          poolGlass.get(28).addBox(cx, 8.4, wz, 3.6, 2.0, 0.08, colGlassWarm, { groundY: 0.0 });
          // Window mullions
          for (let m = -1; m <= 1; m++) {
            poolIron.get(24).addBox(cx + m * 0.9, 8.4, wz, 0.07, 2.04, 0.14, colIron, { groundY: 0.0 });
          }
          poolIron.get(24).addBox(cx, 8.4, wz, 3.7, 0.07, 0.14, colIron, { groundY: 0.0 });
          poolTrim.get(24).addBox(cx, 7.36, wz, 3.9, 0.18, wallThick + 0.24, colIvory, { groundY: 0.0 });

          // Lower exterior recessed decorative arch niche (blind arcade motif)
          poolTrim.get(240).addArch(cx, 1.5, wz + zSign * 0.32, 3.2, 3.2, 0.24, 0.30, 12, colIvory, {
            spandrel: false,
            keystone: true,
            groundY: 0.0,
          });
        }
      }

      // Upper transom wall strictly above the central portal (Y = 8.4..11.25)
      if (zSign === -1) {
        // Rear (-Z) portal gets a matching simple arch frame
        poolTrim.get(320).addArch(0, portalH, wz, 7.6, 2.9, wallThick + 0.22, 0.52, 16, colSandstone, {
          keystone: true,
          spandrel: true,
          groundY: 0.0,
        });
      }
      poolWall.get(32).addBox(0, 9.65, wz, portalW + 1.4, 1.55, wallThick, colIvory, { groundY: 0.0 });
      poolTrim.get(32).addBox(0, 10.82, wz, portalW + 1.8, 0.85, wallThick + 0.18, colTerracotta, { groundY: 0.0 });

      // Continuous roofline cornice profile
      poolTrim.get(140).addCorniceProfile(0, 10.3, wz + zSign * 0.22, wallX * 2 + 0.6, 0.42, null, colIvory, {
        height: 0.38,
        zOffset: 0.08,
        yaw: zSign === -1 ? Math.PI : 0,
        groundY: 0.0,
      });
    }

    // +X (East) & -X (West) walls split cleanly around the 5.6m x 4.6m side portals
    const shw = sidePortalW * 0.5; // 2.8m
    for (const xSign of [1, -1]) {
      const wx = xSign * wallX;
      for (const zSide of [-1, 1]) {
        const bayL = wallZ - shw; // 12.2m
        const bayCz = zSide * (shw + bayL * 0.5);
        poolWall.get(32).addBox(wx, 0.72, bayCz, wallThick + 0.08, 1.44, bayL, colBrickRed, { groundY: 0.0 });
        poolWall.get(32).addBox(wx, 4.42, bayCz, wallThick, 5.96, bayL, colSandstone, { groundY: 0.0 });
        poolWall.get(32).addBox(wx, 9.9, bayCz, wallThick, 1.0, bayL, colIvory, { groundY: 0.0 });
        poolTrim.get(32).addBox(wx, 10.82, bayCz, wallThick + 0.14, 0.85, bayL + 0.2, colTerracotta, { groundY: 0.0 });

        for (let b = 0; b < 2; b++) {
          const cz = zSide * (6.2 + b * 5.2);
          poolTrim.get(32).addBox(wx, 5.2, cz - zSide * 2.5, wallThick + 0.36, 10.4, 0.72, colConcrete, { groundY: 0.0 });
          poolGlass.get(28).addBox(wx, 8.4, cz, 0.08, 2.0, 3.8, colGlassWarm, { groundY: 0.0 });
          for (let m = -1; m <= 1; m++) {
            poolIron.get(24).addBox(wx, 8.4, cz + m * 0.95, 0.14, 2.04, 0.07, colIron, { groundY: 0.0 });
          }
          poolTrim.get(24).addBox(wx, 7.36, cz, wallThick + 0.24, 0.18, 4.1, colIvory, { groundY: 0.0 });
        }
      }

      // Side portal transom arch & upper wall (leaves Z in [-2.8, +2.8], Y in [0, 4.6] completely open!)
      poolTrim.get(320).addArch(wx, sidePortalH, 0, sidePortalW + 1.2, 2.6, wallThick + 0.22, 0.48, 16, colSandstone, {
        yaw: Math.PI * 0.5,
        keystone: true,
        spandrel: true,
        groundY: 0.0,
      });
      poolWall.get(32).addBox(wx, 9.0, 0, wallThick, 2.8, sidePortalW + 1.2, colIvory, { groundY: 0.0 });
      poolTrim.get(32).addBox(wx, 10.82, 0, wallThick + 0.18, 0.85, sidePortalW + 1.6, colTerracotta, { groundY: 0.0 });
    }

    // Four sturdy corner tower piers anchoring the mass
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        poolTrim.get(48).addBox(sx * wallX, 5.75, sz * wallZ, 1.35, 11.5, 1.35, colConcrete, { groundY: 0.0 });
        poolTrim.get(32).addBox(sx * wallX, 11.65, sz * wallZ, 1.55, 0.34, 1.55, colTerracotta, { groundY: 0.0 });
      }
    }

    nodeMap.set("Perimeter_Walls_With_Open_Portals", scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Structural_Columns_And_Arches (Fluted Zohn colonnades & sweeping arches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const poolCol = createPrimPool(grp, matCantera, "structural_columns_arches");
    const poolTrim = createPrimPool(grp, matStucco, "structural_accent_bands");

    const innerColXs = [-4.6, 4.6];
    const outerColXs = [-11.8, 11.8];

    const addMarketColumn = (cx, cz, height, rShaft) => {
      // Stepped square plinth
      poolCol.get(48).addBox(cx, 0.24, cz, rShaft * 2.9, 0.48, rShaft * 2.9, colConcrete, { groundY: 0.0 });
      poolCol.get(48).addBox(cx, 0.56, cz, rShaft * 2.4, 0.18, rShaft * 2.4, colTerracotta, { groundY: 0.0 });
      // Fluted concrete/cantera shaft with subtle entasis
      poolCol.get(420).addCylinder(cx, 0.65, cz, rShaft, rShaft * 0.91, height - 1.05, 16, colSandstone, {
        flutes: 10,
        fluteDepth: 0.06,
        entasis: 0.015,
        rings: 3,
        groundY: 0.0,
      });
      // Lower jade ceramic collar accent band
      poolTrim.get(96).addRing(cx, 1.45, cz, rShaft * 0.94, rShaft * 1.07, 0.22, 16, colJade, { groundY: 0.0 });
      // Capital abacus
      poolCol.get(48).addBox(cx, height - 0.22, cz, rShaft * 2.75, 0.34, rShaft * 2.75, colIvory, { groundY: 0.0 });
      poolCol.get(48).addBox(cx, height + 0.02, cz, rShaft * 3.05, 0.14, rShaft * 3.05, colConcrete, { groundY: 0.0 });
    };

    // Inner central pasillo colonnade (full height to ceiling springline Y = 10.2)
    for (const cx of innerColXs) {
      for (const cz of bayZs) {
        addMarketColumn(cx, cz, 9.8, 0.38);
      }
      // Longitudinal upper arcade arches running along the central pasillo
      poolCol.get(1800).addArcadeRow(cx, 5.2, 0, 4, 6.0, 4.8, 0.56, 0.72, colConcrete, {
        yaw: Math.PI * 0.5,
        segs: 12,
        plinth: false,
        cornice: true,
        corniceHeight: 0.42,
        keystone: true,
        groundY: 0.0,
      });
      // Lower arcade lintel beam at mezzanine level (Y = 4.95)
      poolCol.get(48).addBox(cx, 4.95, 0, 0.72, 0.48, 25.0, colSandstone, { groundY: 0.0 });
    }

    // Outer mezzanine-support colonnade (Y = 0..5.0 and upper columns Y = 5.0..9.8)
    for (const cx of outerColXs) {
      for (const cz of bayZs) {
        addMarketColumn(cx, cz, 4.85, 0.33);
        addMarketColumn(cx, cz, 9.8, 0.28);
      }
    }

    // Transverse arches bridging inner colonnade to outer colonnade at Y = 5.2..9.6
    for (const cz of bayZs) {
      for (const side of [-1, 1]) {
        poolCol.get(280).addArch(side * 8.2, 5.2, cz, 7.2, 3.6, 0.52, 0.55, 14, colSandstone, {
          spandrel: false,
          keystone: true,
          groundY: 0.0,
        });
      }
      // High sweeping atrium arch across the central pasillo (X in [-4.6, +4.6], Y = 7.4..11.2)
      poolCol.get(320).addArch(0, 7.8, cz, 9.2, 3.6, 0.62, 0.54, 18, colConcrete, {
        spandrel: false,
        keystone: true,
        groundY: 0.0,
      });
    }

    nodeMap.set("Structural_Columns_And_Arches", scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Mezzanine_And_Stair_Core (U-shaped gallery + dual monumental stairs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const poolSlab = createPrimPool(grp, matCantera, "mezzanine_slabs");
    const poolTile = createPrimPool(grp, matFloorTile, "mezzanine_floor_tiles");
    const poolIron = createPrimPool(grp, matIronBronze, "mezzanine_guardrails_iron");
    const poolWood = createPrimPool(grp, matWoodParota, "mezzanine_handrails_wood");

    // West & East mezzanine galleries (leaving central atrium X in [-11.2, +11.2] airy and open!)
    for (const side of [-1, 1]) {
      const mCx = side * 15.6; // X from ±11.2 to ±20.0 (8.8m deep)
      poolSlab.get(48).addBox(mCx, mezzY - 0.16, 0, 8.6, 0.32, 29.4, colConcrete, { groundY: 0.0 });
      poolTile.get(48).addBox(mCx, mezzY + 0.01, 0, 8.4, 0.04, 29.2, colSandstone, { groundY: 0.0 });
      // Terracotta fascia trim lip facing central atrium
      poolSlab.get(48).addBox(side * 11.25, mezzY - 0.06, 0, 0.24, 0.52, 29.4, colTerracotta, { groundY: 0.0 });

      // Wrought-iron guardrails facing the atrium (with opening for stair arrival at Z in [1.2, 3.8])
      addWroughtRailing(poolIron, side * 11.35, -14.2, side * 11.35, 1.1, mezzY + 0.02, 1.06, 2.5, colIron, colParota);
      addWroughtRailing(poolIron, side * 11.35, 3.9, side * 11.35, 14.4, mezzY + 0.02, 1.06, 2.5, colIron, colParota);

      // South (+Z) edge guardrails
      addWroughtRailing(poolIron, side * 11.35, 14.4, side * 19.6, 14.4, mezzY + 0.02, 1.06, 2.5, colIron, colParota);

      // Monumental open-riser staircase rising from Y = 0.04 (Z = +9.6) to mezzanine Y = 5.02 (Z = +2.6)
      addArchedStairRun(
        poolSlab,
        poolIron,
        poolWood,
        side * 9.8,
        9.6,
        2.6,
        0.05,
        mezzY + 0.02,
        2.2,
        18,
        colSandstone,
        colTerracotta,
        colIron,
        colParota
      );
      // Small bridge landing connecting top of stairs to mezzanine edge
      poolSlab.get(48).addBox(side * 10.6, mezzY - 0.14, 2.5, 2.6, 0.28, 2.6, colConcrete, { groundY: 0.0 });
      addWroughtRailing(poolIron, side * 8.75, 1.25, side * 8.75, 3.75, mezzY + 0.02, 1.06, 1.5, colIron, colParota);
      addWroughtRailing(poolIron, side * 8.75, 1.25, side * 11.35, 1.25, mezzY + 0.02, 1.06, 1.5, colIron, colParota);
    }

    // North (-Z) connecting mezzanine catwalk bridge (X in [-11.2, +11.2], Z in [-14.7, -10.5])
    poolSlab.get(48).addBox(0, mezzY - 0.16, -12.6, 22.6, 0.32, 4.2, colConcrete, { groundY: 0.0 });
    poolTile.get(48).addBox(0, mezzY + 0.01, -12.6, 22.4, 0.04, 4.0, colSandstone, { groundY: 0.0 });
    poolSlab.get(48).addBox(0, mezzY - 0.06, -10.48, 22.6, 0.52, 0.24, colTerracotta, { groundY: 0.0 });
    addWroughtRailing(poolIron, -11.3, -10.62, 11.3, -10.62, mezzY + 0.02, 1.06, 2.6, colIron, colParota);

    // Decorative mezzanine gallery floor planter pots in corners
    for (const sx of [-18.0, 18.0]) {
      for (const sz of [-12.0, 12.0]) {
        poolSlab.get(160).addLathe(
          sx, mezzY + 0.02, sz,
          [[0.0, 0.0], [0.22, 0.0], [0.34, 0.45], [0.30, 0.62], [0.38, 0.72], [0.28, 0.72]],
          12, colBrickRed, { groundY: mezzY }
        );
      }
    }

    nodeMap.set("Mezzanine_And_Stair_Core", scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Skylight_Or_Ceiling_Ribs (Vaulted Zohn waffle ribs + clerestory monitor)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const poolRib = createPrimPool(grp, matCantera, "ceiling_vault_ribs");
    const poolRoof = createPrimPool(grp, matStucco, "roof_slabs_terracotta");
    const poolGlass = createPrimPool(grp, matAmberGlass, "skylight_amber_glazing");
    const poolIron = createPrimPool(grp, matIronBronze, "skylight_steel_trusses");

    // Side coffered flat-pitched concrete roof slabs covering X in [±5.6, ±20.4]
    for (const side of [-1, 1]) {
      const rCx = side * 13.0;
      poolRoof.get(48).addBox(rCx, eaveY + 0.12, 0, 14.8, 0.34, 30.8, colConcrete, { groundY: 0.0 });
      // Exterior terracotta waterproofing cap
      poolRoof.get(48).addBox(rCx, eaveY + 0.32, 0, 14.6, 0.12, 30.6, colTerracotta, { groundY: 0.0 });

      // Coffered longitudinal ceiling ribs underneath side slabs
      for (const rx of [side * 7.8, side * 11.4, side * 15.2, side * 18.4]) {
        poolRib.get(32).addBox(rx, eaveY - 0.22, 0, 0.36, 0.44, 29.8, colIvory, { groundY: 0.0 });
      }
      // Subtle rooftop screened ventilation louvers / cupolas for exterior skyline interest
      for (const vz of [-9.0, 0.0, 9.0]) {
        poolRib.get(48).addBox(side * 14.2, eaveY + 0.72, vz, 2.2, 0.72, 2.8, colConcrete, { groundY: 0.0 });
        poolIron.get(48).addBox(side * 14.2, eaveY + 1.12, vz, 2.4, 0.12, 3.0, colIron, { groundY: 0.0 });
      }
    }

    // Transverse primary ceiling ribs spanning the whole 40m hall at every column bay
    for (let z = -15.0; z <= 15.0; z += 3.0) {
      const isMain = z % 6 === 0;
      const ribH = isMain ? 0.68 : 0.38;
      const ribW = isMain ? 0.48 : 0.28;
      // Side segments
      for (const side of [-1, 1]) {
        poolRib.get(32).addBox(side * 12.8, eaveY - ribH * 0.5, z, 14.6, ribH, ribW, isMain ? colSandstone : colIvory, { groundY: 0.0 });
      }
      // Dramatic arched steel/concrete truss ribs spanning under the skylight monitor (X in [-5.8, +5.8])
      poolIron.get(180).addTube(
        [
          [-5.8, eaveY - 0.1, z],
          [-4.2, eaveY + 1.6, z],
          [-2.0, eaveY + 2.75, z],
          [0.0, eaveY + 3.15, z],
          [2.0, eaveY + 2.75, z],
          [4.2, eaveY + 1.6, z],
          [5.8, eaveY - 0.1, z],
        ],
        isMain ? 0.13 : 0.075,
        6,
        isMain ? colIron : colBronze,
        { groundY: 0.0 }
      );
      // Lower tension tie rod across skylight bay
      if (isMain) {
        poolIron.get(28).addBox(0, eaveY + 0.05, z, 11.6, 0.08, 0.08, colIron, { groundY: 0.0 });
      }
    }

    // Central raised clerestory skylight monitor (Y = 10.4 -> 13.95, maxY cleanly <= 14.0m!)
    for (const side of [-1, 1]) {
      // Angled amber translucent skylight glazing panels
      addParametricPatch(
        poolGlass,
        16,
        24,
        (u, v) => {
          const x = side * (u * 5.8);
          const y = eaveY + 3.25 - u * 2.45 + 0.18 * Math.sin(u * Math.PI);
          const z = -15.2 + v * 30.4;
          return [x, y, z];
        },
        (u, v) => shadeColor(colGlassWarm, 0.90 + 0.14 * Math.cos(v * Math.PI * 10)),
        { uvScaleU: 4, uvScaleV: 12, flip: side < 0, groundY: eaveY }
      );
      // Monitor curb walls along X = ±5.8
      poolRib.get(32).addBox(side * 5.8, eaveY + 0.55, 0, 0.42, 0.90, 30.6, colSandstone, { groundY: 0.0 });
      // Side longitudinal skylight glazing mullions
      for (const frac of [0.33, 0.66]) {
        const mx = side * (frac * 5.8);
        const my = eaveY + 3.25 - frac * 2.45 + 0.18 * Math.sin(frac * Math.PI);
        poolIron.get(32).addBox(mx, my, 0, 0.09, 0.14, 30.5, colIron, { groundY: 0.0 });
      }
    }

    // Sculpted terracotta ridge cap crowning the skylight monitor at Y = 13.85 (under 14.0m!)
    poolRoof.get(48).addBox(0, eaveY + 3.36, 0, 0.95, 0.24, 31.0, colTerracotta, { groundY: 0.0 });
    for (let z = -15.0; z <= 15.0; z += 1.5) {
      poolRib.get(28).addBox(0, eaveY + 3.50, z, 0.62, 0.12, 0.92, colBrickRed, { groundY: 0.0 });
    }
    // End gable closures on the skylight monitor (Z = ±15.2)
    for (const zSign of [1, -1]) {
      const gz = zSign * 15.2;
      poolGlass.get(32).addBox(0, eaveY + 1.9, gz, 11.2, 2.2, 0.12, colGlassWarm, { groundY: 0.0 });
      poolIron.get(32).addBox(0, eaveY + 3.2, gz, 11.6, 0.22, 0.24, colIron, { groundY: 0.0 });
      poolIron.get(32).addBox(0, eaveY + 0.85, gz, 11.6, 0.22, 0.24, colIron, { groundY: 0.0 });
    }

    nodeMap.set("Skylight_Or_Ceiling_Ribs", scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Interior_Displays_Benches_Fixtures (Artisan stalls, pottery, textiles, benches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const poolWood = createPrimPool(grp, matWoodParota, "artisan_stalls_benches");
    const poolClay = createPrimPool(grp, matStucco, "artisan_ceramics_pottery");
    const poolTextile = createPrimPool(grp, matTextiles, "artisan_awnings_textiles");
    const poolIron = createPrimPool(grp, matIronBronze, "artisan_fixtures_iron");

    const textilePalette = [colTerracotta, colJade, colOchre, colBrickRed, colAmber];

    // Artisan market stalls tucked strictly in side bays (X = ±7.2 & X = ±15.6)
    // Leaves central pasillo X in [-3.4, +3.4] and cross-aisles completely clear!
    const stallZs = [-11.5, -5.8, 5.8, 11.5];
    let sIdx = 0;
    for (const side of [-1, 1]) {
      for (const sz of stallZs) {
        const sx = side * 7.6;
        const awningCol = textilePalette[sIdx % textilePalette.length];
        const altCol = textilePalette[(sIdx + 2) % textilePalette.length];
        sIdx++;

        // Stall counter plinth & timber tabletop
        poolWood.get(32).addBox(sx, 0.45, sz, 2.4, 0.90, 3.6, colParota, { groundY: 0.0 });
        poolWood.get(32).addBox(sx, 0.93, sz, 2.6, 0.08, 3.8, shadeColor(colParota, 1.24), { groundY: 0.0 });
        // Rear pegboard/shelf backdrop
        poolWood.get(32).addBox(sx + side * 1.15, 1.75, sz, 0.14, 2.6, 3.6, colDarkWood, { groundY: 0.0 });
        poolWood.get(32).addBox(sx + side * 0.95, 1.55, sz, 0.45, 0.06, 3.4, colParota, { groundY: 0.0 });
        poolWood.get(32).addBox(sx + side * 0.95, 2.15, sz, 0.45, 0.06, 3.4, colParota, { groundY: 0.0 });

        // Corner timber canopy posts
        for (const px of [-1.1, 1.1]) {
          for (const pz of [-1.65, 1.65]) {
            poolWood.get(24).addBox(sx + px, 1.95, sz + pz, 0.10, 3.9, 0.10, colDarkWood, { groundY: 0.0 });
          }
        }

        // Scalloped curved striped fabric market awning facing central pasillo
        addParametricPatch(
          poolTextile,
          8,
          12,
          (u, v) => {
            const x = sx - side * (u * 2.9 - 1.3);
            const y = 3.25 - u * 0.58 + 0.08 * Math.sin(u * Math.PI);
            const z = sz - 1.85 + v * 3.7;
            const scallop = u > 0.88 ? -0.14 * Math.abs(Math.sin(v * Math.PI * 6)) : 0.0;
            return [x, y + scallop, z];
          },
          (u, v) => (Math.floor(v * 6) % 2 === 0 ? awningCol : altCol),
          { uvScaleU: 2, uvScaleV: 4, flip: side < 0, groundY: 0.0 }
        );

        // Artisanal turned Tlaquepaque pottery vessels arranged on counter & shelves
        for (let p = 0; p < 4; p++) {
          const pz = sz - 1.2 + p * 0.8;
          const potCol = [colTerracotta, colClayDark, colOchre, colJade][(p + sIdx) % 4];
          addArtisanPot(poolClay, sx - side * 0.25, 0.97, pz, p + sIdx, 0.72 + (p % 2) * 0.18, potCol);
          addArtisanPot(poolClay, sx + side * 0.92, 1.58, pz, p + 1, 0.52, textilePalette[(p + 1) % textilePalette.length]);
        }

        // Stacked colorful woven serape / rebozo textile bolts on counter end
        for (let t = 0; t < 4; t++) {
          const tCol = textilePalette[(t + sIdx) % textilePalette.length];
          poolTextile.get(28).addBox(sx - side * 0.75, 1.04 + t * 0.11, sz - 0.9 + (t % 2) * 0.35, 0.52, 0.09, 0.88, tCol, { groundY: 0.0 });
        }
      }

      // Colonial timber & wrought-iron market benches tucked between inner columns
      for (const bz of [-9.0, 9.0]) {
        const bx = side * 3.95;
        // Bench slats
        for (let s = 0; s < 3; s++) {
          poolWood.get(24).addBox(bx + side * (s - 1) * 0.18, 0.48, bz, 0.14, 0.05, 2.2, colParota, { groundY: 0.0 });
        }
        // Backrest slats
        poolWood.get(24).addBox(bx + side * 0.28, 0.84, bz, 0.05, 0.38, 2.2, colParota, { groundY: 0.0 });
        // Wrought-iron scroll legs
        for (const lz of [-0.92, 0.92]) {
          poolIron.get(64).addTube(
            [[bx - 0.26, 0.05, bz + lz], [bx - 0.24, 0.48, bz + lz], [bx + 0.26, 0.48, bz + lz], [bx + 0.26, 0.05, bz + lz]],
            0.032, 6, colIron, { groundY: 0.0 }
          );
          poolIron.get(40).addTube(
            [[bx + side * 0.26, 0.48, bz + lz], [bx + side * 0.28, 0.96, bz + lz]],
            0.028, 5, colIron, { groundY: 0.0 }
          );
        }
      }

      // Ground-level back-wall pottery & leatherwork kiosks (X = ±16.4)
      for (const kz of [-10.0, 0.0, 10.0]) {
        const kx = side * 16.4;
        poolWood.get(32).addBox(kx, 0.55, kz, 2.8, 1.10, 4.2, colDarkWood, { groundY: 0.0 });
        for (let p = 0; p < 5; p++) {
          addArtisanPot(poolClay, kx - side * 0.4, 1.10, kz - 1.5 + p * 0.75, p, 0.85, textilePalette[(p + sIdx) % textilePalette.length]);
        }
      }
    }

    // Upper mezzanine artisan stalls along back walls (X = ±16.2, Y = mezzY)
    for (const side of [-1, 1]) {
      for (const mz of [-9.0, 0.0, 9.0]) {
        const mx = side * 16.8;
        poolWood.get(32).addBox(mx, mezzY + 0.52, mz, 2.2, 1.0, 3.8, colParota, { groundY: mezzY });
        for (let p = 0; p < 3; p++) {
          addArtisanPot(poolClay, mx - side * 0.25, mezzY + 1.02, mz - 1.1 + p * 1.1, p + 1, 0.78, textilePalette[p % textilePalette.length]);
        }
      }
    }

    // Festive warm-toned Papel Picado bunting banners hanging high across the central atrium (Y = 7.4..8.4)
    for (let z = -9.0; z <= 9.0; z += 4.5) {
      const nFlags = 11;
      for (let f = 0; f < nFlags; f++) {
        const u = (f + 0.5) / nFlags;
        const fx = -4.2 + u * 8.4;
        const sag = 0.85 * Math.sin(u * Math.PI);
        const fy = 8.45 - sag;
        const flagCol = textilePalette[(f + Math.round(z + 10)) % textilePalette.length];
        poolTextile.get(24).addBox(fx, fy - 0.22, z, 0.54, 0.44, 0.025, flagCol, { groundY: 0.0 });
      }
      // Suspension cord
      poolIron.get(80).addTube(
        [[-4.4, 8.45, z], [-2.2, 7.82, z], [0.0, 7.60, z], [2.2, 7.82, z], [4.4, 8.45, z]],
        0.015, 5, colIron, { groundY: 0.0 }
      );
    }

    // Hanging bronze directional sign over the main cross-aisle
    poolIron.get(32).addBox(0, 6.2, 0, 3.8, 0.62, 0.14, colJade, { groundY: 0.0 });
    poolIron.get(32).addBox(0, 6.54, 0, 4.0, 0.08, 0.18, colBronze, { groundY: 0.0 });
    poolIron.get(32).addBox(0, 5.86, 0, 4.0, 0.08, 0.18, colBronze, { groundY: 0.0 });
    poolIron.get(24).addBox(-1.6, 7.8, 0, 0.04, 2.6, 0.04, colIron, { groundY: 0.0 });
    poolIron.get(24).addBox(1.6, 7.8, 0, 0.04, 2.6, 0.04, colIron, { groundY: 0.0 });

    nodeMap.set("Interior_Displays_Benches_Fixtures", scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Warm_Amber_Lighting_Coves (Indirect LED coves + pendant lanterns)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const poolGlow = createPrimPool(grp, matWarmOled, "amber_lighting_coves");
    const poolIron = createPrimPool(grp, matIronBronze, "amber_lantern_hardware");

    // Continuous warm amber indirect lighting coves along mezzanine fascia underside
    for (const side of [-1, 1]) {
      poolGlow.get(32).addBox(side * 11.45, mezzY - 0.34, 0, 0.18, 0.06, 28.8, colAmber, { groundY: 0.0 });
      // Upper skylight monitor eave warm indirect coves
      poolGlow.get(32).addBox(side * 5.6, eaveY + 0.14, 0, 0.16, 0.08, 29.8, colAmber, { groundY: 0.0 });
      // Outer colonnade cornice wash strips
      poolGlow.get(32).addBox(side * 19.3, eaveY - 0.38, 0, 0.16, 0.08, 28.6, colOrange, { groundY: 0.0 });
    }
    poolGlow.get(32).addBox(0, mezzY - 0.34, -10.68, 21.8, 0.06, 0.18, colAmber, { groundY: 0.0 });

    // Sculpted hanging wrought-iron & blown-amber-glass pendant chandeliers down the central pasillo
    for (const pz of [-10.5, -4.5, 1.5, 7.5, 13.0]) {
      addLanternPendant(poolIron, poolGlow, 0, eaveY + 3.0, 7.45, pz, 1.15, colIron, colAmber, colBronze);
    }

    // Side aisle arcade pendant lanterns (under mezzanine soffits)
    for (const side of [-1, 1]) {
      for (const pz of [-9.0, -3.0, 3.0, 9.0]) {
        addLanternPendant(poolIron, poolGlow, side * 14.5, mezzY - 0.32, mezzY - 1.35, pz, 0.68, colIron, colAmber, colBronze);
        addLanternPendant(poolIron, poolGlow, side * 14.5, eaveY - 0.12, eaveY - 1.25, pz, 0.68, colIron, colAmber, colBronze);
      }
    }

    // Warm base column uplight rings on the central colonnade
    for (const cx of [-4.6, 4.6]) {
      for (const cz of bayZs) {
        poolGlow.get(64).addRing(cx, 0.66, cz, 0.40, 0.48, 0.05, 12, colAmber, { groundY: 0.0 });
      }
    }

    nodeMap.set("Warm_Amber_Lighting_Coves", scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  // Assemble exact node hierarchy: rootName has NO mesh, NO duplicates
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

  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;
  const entrances = [
    {
      id: "entrance_main",
      streetName: STREET_NAME,
      side: "+Z",
      localX: 0,
      localZ: wallZ,
      widthM: portalW,
      heightM: portalH,
      hollowDepthM: 8.5,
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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childPartNames],
    entrances,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

function colCanteraSafe(c) {
  return c;
}

buildI33();
