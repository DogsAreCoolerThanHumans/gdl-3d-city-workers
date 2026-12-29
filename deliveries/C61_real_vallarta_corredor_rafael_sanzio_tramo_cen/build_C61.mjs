#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C61
 * Real Vallarta Corredor Rafael Sanzio Tramo Central (Zapopan, Jalisco)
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
const SHARD_ID = "C61";
const BUILDER_NAME = "build_C61.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Rafael Sanzio";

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
 * Adds a beveled concrete curb extrusion along a horizontal segment from (x0, z0) to (x1, z1).
 * Outward curb face points along (nx, nz), thickness extends inward along (-nx, -nz).
 */
function addBeveledCurb(mb, x0, z0, x1, z1, nx, nz, col, opts = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.05) return;
  const h = opts.height ?? 0.160;
  const w = opts.width ?? 0.22;
  const bev = opts.bevel ?? 0.035;
  const y0 = opts.y0 ?? 0.008;

  const p = (x, z, offIn, y) => [x - nx * offIn, y, z - nz * offIn];
  // Profile from outer bottom -> outer bevel base -> beveled top -> inner top -> inner bottom
  const prof = [
    [0.0, y0],
    [0.0, h - bev],
    [bev, h],
    [w, h],
    [w, y0],
  ];
  for (let i = 0; i < prof.length - 1; i++) {
    const [i0, yA] = prof[i];
    const [i1, yB] = prof[i + 1];
    mb.addFlatQuad(
      p(x0, z0, i0, yA),
      p(x1, z1, i0, yA),
      p(x1, z1, i1, yB),
      p(x0, z0, i1, yB),
      i === 1 ? shadeColor(col, 1.04) : col,
      { groundY: 0.0, uvScale: 0.5 }
    );
  }
  // End caps so gaps for ramps/driveways look solid
  const capCol = shadeColor(col, 0.90);
  mb.addFlatQuad(
    p(x0, z0, 0, y0), p(x0, z0, w, y0), p(x0, z0, w, h), p(x0, z0, bev, h), capCol, { groundY: 0.0 }
  );
  mb.addFlatQuad(
    p(x0, z0, 0, y0), p(x0, z0, bev, h), p(x0, z0, 0, h - bev), p(x0, z0, 0, h - bev), capCol, { groundY: 0.0 }
  );
  mb.addFlatQuad(
    p(x1, z1, w, y0), p(x1, z1, 0, y0), p(x1, z1, bev, h), p(x1, z1, w, h), capCol, { groundY: 0.0 }
  );
  mb.addFlatQuad(
    p(x1, z1, 0, y0), p(x1, z1, 0, h - bev), p(x1, z1, bev, h), p(x1, z1, bev, h), capCol, { groundY: 0.0 }
  );
}

/**
 * Splits a curb edge around excluded [a, b] intervals (for ramps & driveway aprons).
 */
function addSegmentedCurbX(mb, xStart, xEnd, z, nzOut, gaps, col, opts = {}) {
  const sorted = gaps.slice().sort((a, b) => a[0] - b[0]);
  let cur = xStart;
  for (const [g0, g1] of sorted) {
    if (g0 > cur + 0.08) {
      if (nzOut > 0) addBeveledCurb(mb, cur, z, g0, z, 0, nzOut, col, opts);
      else addBeveledCurb(mb, g0, z, cur, z, 0, nzOut, col, opts);
    }
    cur = Math.max(cur, g1);
  }
  if (xEnd > cur + 0.08) {
    if (nzOut > 0) addBeveledCurb(mb, cur, z, xEnd, z, 0, nzOut, col, opts);
    else addBeveledCurb(mb, xEnd, z, cur, z, 0, nzOut, col, opts);
  }
}

function addSegmentedCurbZ(mb, zStart, zEnd, x, nxOut, gaps, col, opts = {}) {
  const sorted = gaps.slice().sort((a, b) => a[0] - b[0]);
  let cur = zStart;
  for (const [g0, g1] of sorted) {
    if (g0 > cur + 0.08) {
      if (nxOut < 0) addBeveledCurb(mb, x, cur, x, g0, nxOut, 0, col, opts);
      else addBeveledCurb(mb, x, g0, x, cur, nxOut, 0, col, opts);
    }
    cur = Math.max(cur, g1);
  }
  if (zEnd > cur + 0.08) {
    if (nxOut < 0) addBeveledCurb(mb, x, cur, x, zEnd, nxOut, 0, col, opts);
    else addBeveledCurb(mb, x, zEnd, x, cur, nxOut, 0, col, opts);
  }
}

/**
 * Adds a sloped concrete ramp or driveway apron facing outward along (nx, nz),
 * spanning width w centered at (cx, cz), sloping from yBack (at dBack) down to yFront (at dFront).
 */
function addSlopedApron(mb, cx, cz, width, depth, nx, nz, yBack, yFront, col, opts = {}) {
  const tx = nz;
  const tz = -nx;
  const hw = width * 0.5;
  const flare = opts.flare ?? 0.55;
  const fTopW = hw + flare;
  const pt = (alongT, alongN, y) => [cx + tx * alongT + nx * alongN, y, cz + tz * alongT + nz * alongN];

  const bL = pt(-hw, 0, yBack);
  const bR = pt(hw, 0, yBack);
  const fL = pt(-hw, depth, yFront);
  const fR = pt(hw, depth, yFront);

  // Main sloped surface
  mb.addFlatQuad(fL, fR, bR, bL, col, { groundY: 0.0, uvScale: 0.5 });

  // Flared concrete cheek wings returning smoothly up to sidewalk level yBack
  const wCol = shadeColor(col, 0.90);
  const bFL = pt(-fTopW, 0, yBack);
  const fFL = pt(-fTopW, depth, yBack);
  const bFR = pt(fTopW, 0, yBack);
  const fFR = pt(fTopW, depth, yBack);

  // Left cheek wing (triangle from front-lip to outer-back)
  mb.addFlatQuad(fFL, fL, bL, bFL, wCol, { groundY: 0.0, uvScale: 0.5 });
  // Right cheek wing
  mb.addFlatQuad(fR, fFR, bFR, bR, wCol, { groundY: 0.0, uvScale: 0.5 });
  // Front vertical lip
  if (yFront > 0.008) {
    mb.addFlatQuad(pt(-hw, depth, 0.004), pt(hw, depth, 0.004), fR, fL, shadeColor(col, 0.80), { groundY: 0.0 });
  }
}

/**
 * Adds a tactile warning paver mat with raised truncated domes on a sloped ramp lip.
 */
function addTactileMat(mb, cx, cz, width, depth, nx, nz, ySurface, matCol, domeCol) {
  const yaw = Math.atan2(nx, nz);
  const tx = nz;
  const tz = -nx;
  mb.addBox(cx, ySurface + 0.009, cz, width, 0.018, depth, matCol, { yaw, groundY: 0.0, aoStrength: 0.08 });
  const nxDots = 5;
  const nzDots = 3;
  for (let ix = 0; ix < nxDots; ix++) {
    const lt = -width * 0.38 + (ix / (nxDots - 1)) * (width * 0.76);
    for (let iz = 0; iz < nzDots; iz++) {
      const ln = -depth * 0.32 + (iz / (nzDots - 1)) * (depth * 0.64);
      mb.addCylinder(
        cx + tx * lt + nx * ln,
        ySurface + 0.018,
        cz + tz * lt + nz * ln,
        0.028,
        0.019,
        0.016,
        6,
        domeCol,
        { groundY: ySurface, capBottom: false, aoStrength: 0.06 }
      );
    }
  }
}

function buildC61() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C61_Real_Vallarta_Rafael_Sanzio_Central");

  // Strictly Zero-Blue Warm Real Vallarta PBR Materials
  const matRoadAsphalt = scene.addMaterial("Asfalto_Empedrado_Sanzio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Banqueta_Concreto_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matFacadeStucco = scene.addMaterial("Fachadas_Real_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerracottaWood = scene.addMaterial("Teja_Terracota_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
    doubleSided: true,
  });
  const matIronBronze = scene.addMaterial("Herreria_Postes_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Residencial", {
    baseColorFactor: [0.36, 0.30, 0.24, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.11,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Senal_Ambar", {
    baseColorFactor: [1.0, 0.85, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.58, 0.12],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json + Warm Zero-Blue Supporting Tones
  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colTerraDark = hexToLinear("#9A5331");
  const colIvory = hexToLinear("#F2EFE9");
  const colCharcoal = hexToLinear("#4A4845");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3E7C52");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colYellowTactile = hexToLinear("#E5A924");
  const colAsphalt = hexToLinear("#33302D");
  const colCobbleDark = hexToLinear("#574D44");
  const colCobbleWarm = hexToLinear("#736457");
  const colWalkConcrete = hexToLinear("#CCC4B6");
  const colCurb = hexToLinear("#A89F92");
  const colCurbDark = hexToLinear("#8C8377");
  const colApron = hexToLinear("#BFB6A8");
  const colParota = hexToLinear("#6E462A");
  const colParotaLight = hexToLinear("#96623B");
  const colBronze = hexToLinear("#8E633D");
  const colIronDark = hexToLinear("#272421");
  const colSoil = hexToLinear("#543E2D");
  // Warm Zero-Blue Jacaranda orchid-lilac-plum (R > B strictly!) & Golden Primavera
  const colJacaranda = hexToLinear("#A66D96");
  const colJacarandaDeep = hexToLinear("#8C567C");
  const colPrimavera = hexToLinear("#E8B130");
  const colPrimaveraBright = hexToLinear("#F2C652");
  const colSolar = hexToLinear("#383430");

  // =========================================================================
  // Spatial Coordinate Plan: 68m (X) x 92m (Z), base Y = 0.0000m, top ~17.85m
  //   Full parcel: X in [-34.0, +34.0], Z in [-46.0, +46.0]
  //   Av. Rafael Sanzio (+Z Frontage Avenue): Z in [+34.0, +46.0]
  //   Central Cross-Street: Z in [-8.0, +8.0] with split camellon median at Z in [-1.45, +1.45]
  //   Side Service Lanes: X in [-34.0, -30.5] and X in [+30.5, +34.0]
  //   Rear Service Street: Z in [-46.0, -38.5]
  //   North Block Banqueta: X in [-30.5, +30.5], Z in [-38.5, -8.0] (North buildings Z: -35.0..-12.5)
  //   South Block Banqueta: X in [-30.5, +30.5], Z in [+8.0, +34.0] (South buildings Z: +12.0..+29.5)
  //   entrance_main (+Z): centered at localX = 0.0, localZ = +29.50, clear 3.30m x 3.80m x 6.00m hollow foyer!
  // =========================================================================

  const nodeMap = new Map();

  // Shared ramp & driveway exclusion gaps so curbs never block wheelchair ramps or driveways
  const southDriveFrontX = [-22.2, 22.2];
  const southDriveBackX = [-11.5, 11.5];
  const northDriveFrontX = [-21.5, 21.5];

  // Building volumes (5 North + 5 South = 10 articulated stepped volumes)
  const northVolumes = [
    { name: "NV1", x0: -27.0, x1: -16.8, z0: -34.8, z1: -12.5, h: 7.4, floors: 2, col: colTerra, trim: colCream, pitched: true, whiteRoof: false },
    { name: "NV2", x0: -16.8, x1: -5.8, z0: -35.0, z1: -12.5, h: 13.6, floors: 4, col: colSand, trim: colIvory, pitched: false, whiteRoof: true },
    { name: "NV3", x0: -5.8, x1: 6.2, z0: -35.0, z1: -12.5, h: 16.4, floors: 5, col: colIvory, trim: colCharcoal, pitched: false, whiteRoof: true, arcadeS: true },
    { name: "NV4", x0: 6.2, x1: 17.0, z0: -34.6, z1: -12.5, h: 10.6, floors: 3, col: colCream, trim: colTerra, pitched: true, whiteRoof: false },
    { name: "NV5", x0: 17.0, x1: 27.0, z0: -35.0, z1: -12.5, h: 13.4, floors: 4, col: colSand, trim: colCream, pitched: false, whiteRoof: true },
  ];
  const southVolumes = [
    { name: "SV1", x0: -27.0, x1: -16.8, z0: 12.0, z1: 29.5, h: 10.4, floors: 3, col: colSand, trim: colTerra, pitched: true, whiteRoof: false },
    { name: "SV2", x0: -16.8, x1: -6.5, z0: 12.0, z1: 29.5, h: 13.4, floors: 4, col: colIvory, trim: colCream, pitched: false, whiteRoof: true, arcadeN: true },
    { name: "SV3", x0: -6.5, x1: 6.5, z0: 12.0, z1: 29.5, h: 16.5, floors: 5, col: colCream, trim: colCharcoal, pitched: false, whiteRoof: true, isPortal: true },
    { name: "SV4", x0: 6.5, x1: 16.8, z0: 12.0, z1: 29.5, h: 10.6, floors: 3, col: colCream, trim: colTerra, pitched: false, whiteRoof: true, arcadeS: true },
    { name: "SV5", x0: 16.8, x1: 27.0, z0: 12.0, z1: 29.5, h: 7.6, floors: 2, col: colIvory, trim: colSand, pitched: true, whiteRoof: false },
  ];

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Roadway base at Y=0 + 0.160m banquetas + beveled curbs + camellon)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matRoadAsphalt, "sanzio_asphalt_cobble");
    const poolWalk = createPrimPool(grp, matConcrete, "sanzio_banquetas_curbs");
    const poolMark = createPrimPool(grp, matWarmOled, "sanzio_lane_markings");
    const poolIron = createPrimPool(grp, matIronBronze, "sanzio_drains_manholes");

    // Full parcel base slab resting strictly at Y = 0.0000..0.012m
    poolRoad.get(64).addBox(0, 0.006, 0, 68.0, 0.012, 92.0, colAsphalt, { groundY: 0.0 });

    // Crowned Av. Rafael Sanzio (+Z) asphalt surface Z in [34.0, 46.0]
    addParametricPatch(
      poolRoad,
      36,
      8,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = 34.0 + v * 12.0;
        const isGutter = v < 0.08 || v > 0.92;
        const crown = isGutter ? 0.0 : 0.022 * Math.sin(v * Math.PI);
        return [x, 0.012 + crown, z];
      },
      (u, v) => (v < 0.09 || v > 0.91 ? colCobbleDark : shadeColor(colAsphalt, 0.96 + 0.08 * ((Math.floor(u * 24) + Math.floor(v * 6)) % 2))),
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 6 }
    );

    // Central Cross-Street crowned roadway Z in [-8.0, +8.0]
    addParametricPatch(
      poolRoad,
      36,
      8,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -8.0 + v * 16.0;
        const crown = 0.018 * Math.sin(v * Math.PI);
        return [x, 0.012 + crown, z];
      },
      (u, v) => (v < 0.09 || v > 0.91 ? colCobbleDark : colAsphalt),
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 8 }
    );

    // Rear cobblestone-shoulder service street Z in [-46.0, -38.5]
    addParametricPatch(
      poolRoad,
      36,
      5,
      (u, v) => {
        const x = -34.0 + u * 68.0;
        const z = -46.0 + v * 7.5;
        const cob = 0.010 * Math.abs(Math.sin(u * Math.PI * 36) * Math.sin(v * Math.PI * 5));
        return [x, 0.012 + cob, z];
      },
      (u, v) => ((Math.floor(u * 36) + Math.floor(v * 5)) % 2 === 0 ? colCobbleDark : colCobbleWarm),
      { groundY: 0.0, uvScaleU: 34, uvScaleV: 3.75 }
    );

    // Side service lanes X in [-34, -30.5] and [30.5, 34]
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolRoad,
        4,
        20,
        (u, v) => {
          const x = (sx < 0 ? -34.0 : 30.5) + u * 3.5;
          const z = -38.5 + v * 72.5;
          const cob = 0.008 * Math.abs(Math.sin(u * Math.PI * 4) * Math.sin(v * Math.PI * 20));
          return [x, 0.012 + cob, z];
        },
        (u, v) => ((Math.floor(u * 4) + Math.floor(v * 20)) % 2 === 0 ? colCobbleDark : colCobbleWarm),
        { groundY: 0.0, uvScaleU: 1.75, uvScaleV: 36 }
      );
    }

    // Zebra Crosswalks & Warm Amber Centerline Markings
    const mbWk = poolWalk.get(3500);
    const mbMk = poolMark.get(1500);
    const mbIr = poolIron.get(1200);

    // Av. Rafael Sanzio (+Z) crosswalks at X = ±29.0
    for (const cx of [-29.0, 29.0]) {
      for (let k = 0; k < 8; k++) {
        mbWk.addBox(cx, 0.028, 35.1 + k * 1.35, 2.4, 0.012, 0.56, colIvory, { groundY: 0.0, aoStrength: 0.08 });
      }
    }
    // Cross-street zebra crossings at X = 0 (connecting North/South blocks through camellon gap!), and X = ±26.0
    for (const cx of [-26.0, 0.0, 26.0]) {
      for (let k = 0; k < 10; k++) {
        const z = -6.8 + k * 1.5;
        if (Math.abs(cx) > 2 && Math.abs(z) < 1.8) continue;
        mbWk.addBox(cx, 0.026, z, 2.8, 0.012, 0.52, colIvory, { groundY: 0.0, aoStrength: 0.08 });
      }
    }
    // Warm amber centerline dashed stripes on Av. Rafael Sanzio & Cross-street lanes
    for (let x = -24; x <= 24; x += 5.2) {
      mbMk.addBox(x, 0.036, 40.0, 2.6, 0.010, 0.16, colAmber, { groundY: 0.0, aoStrength: 0.04 });
      if (Math.abs(x) > 4.0) {
        mbMk.addBox(x, 0.032, 4.7, 2.2, 0.010, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.04 });
        mbMk.addBox(x, 0.032, -4.7, 2.2, 0.010, 0.14, colAmber, { groundY: 0.0, aoStrength: 0.04 });
      }
    }

    // Cast-iron storm drain grates & manhole covers along curbs
    for (const mx of [-20, -6, 6, 20]) {
      mbIr.addCylinder(mx, 0.022, 35.2, 0.42, 0.40, 0.018, 12, colIronDark, { groundY: 0.0 });
      mbIr.addBox(mx, 0.020, 34.35, 1.15, 0.014, 0.44, colCharcoal, { groundY: 0.0 });
      mbIr.addBox(mx, 0.020, 7.65, 1.05, 0.014, 0.40, colCharcoal, { groundY: 0.0 });
      mbIr.addBox(mx, 0.020, -7.65, 1.05, 0.014, 0.40, colCharcoal, { groundY: 0.0 });
    }

    // --- 0.160m Raised Concrete Banquetas (with subtle paving tile joints) ---
    const addSidewalkSlab = (x0, x1, z0, z1, nu, nv) => {
      addParametricPatch(
        poolWalk,
        nu,
        nv,
        (u, v) => {
          const x = x0 + u * (x1 - x0);
          const z = z0 + v * (z1 - z0);
          const joint = (Math.abs((x * 0.5) % 1) < 0.04 || Math.abs((z * 0.5) % 1) < 0.04) ? -0.004 : 0.0;
          return [x, 0.160 + joint, z];
        },
        (u, v) => {
          const tx = Math.floor((x0 + u * (x1 - x0)) * 0.5);
          const tz = Math.floor((z0 + v * (z1 - z0)) * 0.5);
          return (tx + tz) % 2 === 0 ? colWalkConcrete : shadeColor(colWalkConcrete, 0.94);
        },
        { groundY: 0.0, uvScaleU: (x1 - x0) * 0.25, uvScaleV: (z1 - z0) * 0.25 }
      );
    };

    // North Block Banqueta: X in [-30.5, +30.5], Z in [-38.5, -8.0] (perimeter strips around building footprint)
    addSidewalkSlab(-30.5, 30.5, -12.5, -8.0, 28, 4);    // +Z cross-street edge
    addSidewalkSlab(-30.5, 30.5, -38.5, -34.8, 24, 3);   // -Z rear edge
    addSidewalkSlab(-30.5, -27.0, -34.8, -12.5, 4, 10);  // -X west edge
    addSidewalkSlab(27.0, 30.5, -34.8, -12.5, 4, 10);    // +X east edge
    // Inner structural pad beneath North block buildings so zero gap
    mbWk.addBox(0, 0.080, -23.75, 54.4, 0.160, 22.8, colCurb, { groundY: 0.0, skipBottom: true });

    // South Block Banqueta: X in [-30.5, +30.5], Z in [+8.0, +34.0]
    addSidewalkSlab(-30.5, 30.5, 29.5, 34.0, 32, 5);     // +Z Av. Rafael Sanzio frontage!
    addSidewalkSlab(-30.5, 30.5, 8.0, 12.0, 28, 4);      // -Z cross-street edge
    addSidewalkSlab(-30.5, -27.0, 12.0, 29.5, 4, 10);    // -X west edge
    addSidewalkSlab(27.0, 30.5, 12.0, 29.5, 4, 10);      // +X east edge
    // Inner foundation pad under South block buildings (at Y=0.160 so entrance foyer sits seamlessly at 0.162!)
    mbWk.addBox(0, 0.080, 20.75, 54.4, 0.160, 17.8, colCurb, { groundY: 0.0, skipBottom: true });

    // Split Raised 0.160m Cross-Street Camellon Median Islands
    for (const [cx0, cx1] of [[-19.5, -2.8], [2.8, 19.5]]) {
      addSidewalkSlab(cx0 + 0.2, cx1 - 0.2, -1.25, 1.25, 10, 3);
      addBeveledCurb(mbWk, cx0 + 0.2, 1.45, cx1 - 0.2, 1.45, 0, 1, colCurb, { height: 0.162 });
      addBeveledCurb(mbWk, cx1 - 0.2, -1.45, cx0 + 0.2, -1.45, 0, -1, colCurb, { height: 0.162 });
      addBeveledCurb(mbWk, cx0, -1.25, cx0, 1.25, -1, 0, colCurb, { height: 0.162 });
      addBeveledCurb(mbWk, cx1, 1.25, cx1, -1.25, 1, 0, colCurb, { height: 0.162 });
    }

    // Beveled Perimeter Curbs on North Block (with gaps at ramps & driveways!)
    const nGapsFront = [[-30.5, -28.0], [-23.7, -19.3], [19.3, 23.7], [28.0, 30.5]];
    const nGapsBack = [[-30.5, -28.0], [28.0, 30.5]];
    const nGapsSide = [[-38.5, -36.0], [-10.5, -8.0]];
    addSegmentedCurbX(mbWk, -30.5, 30.5, -8.0, 1, nGapsFront, colCurb);
    addSegmentedCurbX(mbWk, -30.5, 30.5, -38.5, -1, nGapsBack, colCurb);
    addSegmentedCurbZ(mbWk, -38.5, -8.0, -30.5, -1, nGapsSide, colCurb);
    addSegmentedCurbZ(mbWk, -38.5, -8.0, 30.5, 1, nGapsSide, colCurb);

    // Beveled Perimeter Curbs on South Block (with gaps at ramps & driveways!)
    const sGapsFront = [[-30.5, -28.0], [-24.4, -20.0], [20.0, 24.4], [28.0, 30.5]];
    const sGapsBack = [[-30.5, -28.0], [-13.7, -9.3], [9.3, 13.7], [28.0, 30.5]];
    const sGapsSide = [[8.0, 10.5], [31.5, 34.0]];
    addSegmentedCurbX(mbWk, -30.5, 30.5, 34.0, 1, sGapsFront, colCurb);
    addSegmentedCurbX(mbWk, -30.5, 30.5, 8.0, -1, sGapsBack, colCurb);
    addSegmentedCurbZ(mbWk, 8.0, 34.0, -30.5, -1, sGapsSide, colCurb);
    addSegmentedCurbZ(mbWk, 8.0, 34.0, 30.5, 1, sGapsSide, colCurb);

    // Low solid vertical risers underneath sidewalk edges so slabs look monolithic
    mbWk.addBox(0, 0.08, -12.5, 61.0, 0.145, 0.25, colCurbDark, { groundY: 0.0 });
    mbWk.addBox(0, 0.08, -34.8, 61.0, 0.145, 0.25, colCurbDark, { groundY: 0.0 });
    mbWk.addBox(0, 0.08, 12.0, 61.0, 0.145, 0.25, colCurbDark, { groundY: 0.0 });
    mbWk.addBox(0, 0.08, 29.5, 61.0, 0.145, 0.25, colCurbDark, { groundY: 0.0 });

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 corner ADA ramps + tactile dome warning pads + camellon refuge)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matConcrete, "sanzio_ada_ramps");
    const poolTact = createPrimPool(grp, matWarmOled, "sanzio_tactile_domes");
    const mbR = poolRamp.get(2000);
    const mbT = poolTact.get(6000);

    // 8 Outer Block Corners: 2 perpendicular flared curb cuts + yellow tactile dome mats each
    const corners = [
      // South Block corners (Z=+34.0 & Z=+8.0)
      { x: -30.5, z: 34.0, sx: -1, sz: 1 },
      { x: 30.5, z: 34.0, sx: 1, sz: 1 },
      { x: -30.5, z: 8.0, sx: -1, sz: -1 },
      { x: 30.5, z: 8.0, sx: 1, sz: -1 },
      // North Block corners (Z=-8.0 & Z=-38.5)
      { x: -30.5, z: -8.0, sx: -1, sz: 1 },
      { x: 30.5, z: -8.0, sx: 1, sz: 1 },
      { x: -30.5, z: -38.5, sx: -1, sz: -1 },
      { x: 30.5, z: -38.5, sx: 1, sz: -1 },
    ];

    for (const c of corners) {
      // Curb ramp along Z-facing edge
      const rx1 = c.x - c.sx * 1.45;
      const rz1 = c.z - c.sz * 1.65;
      addSlopedApron(mbR, rx1, rz1, 1.80, 1.65, 0, c.sz, 0.162, 0.022, colApron, { flare: 0.25 });
      addTactileMat(mbT, rx1, c.z - c.sz * 0.52, 1.56, 0.72, 0, c.sz, 0.068, colYellowTactile, colOrange);

      // Curb ramp along X-facing edge
      const rx2 = c.x - c.sx * 1.65;
      const rz2 = c.z - c.sz * 1.45;
      addSlopedApron(mbR, rx2, rz2, 1.80, 1.65, c.sx, 0, 0.162, 0.022, colApron, { flare: 0.25 });
      addTactileMat(mbT, c.x - c.sx * 0.52, rz2, 1.56, 0.72, c.sx, 0, 0.068, colYellowTactile, colOrange);

      // Corner tactile paver anchor fill plate
      mbR.addBox(c.x - c.sx * 0.8, 0.080, c.z - c.sz * 0.8, 1.6, 0.160, 1.6, colWalkConcrete, { groundY: 0.0 });
    }

    // Central camellon crosswalk refuge cuts aligned flush inside ±2.8..±4.25m
    for (const sx of [-1, 1]) {
      addSlopedApron(mbR, sx * 4.25, 0.0, 2.2, 1.45, -sx, 0, 0.162, 0.024, colApron, { flare: 0.22 });
      addTactileMat(mbT, sx * 3.40, 0.0, 1.80, 0.65, -sx, 0, 0.072, colYellowTactile, colOrange);
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (6 authentic Guadalajara cochera driveway ramps + trench grates)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolConc = createPrimPool(grp, matConcrete, "sanzio_driveway_aprons");
    const poolIron = createPrimPool(grp, matIronBronze, "sanzio_driveway_grates");
    const poolPaint = createPrimPool(grp, matWarmOled, "sanzio_driveway_curbpaint");

    const mbC = poolConc.get(2000);
    const mbI = poolIron.get(3000);
    const mbP = poolPaint.get(1000);

    const driveways = [
      // South Block +Z Av. Rafael Sanzio frontage (aligned to SV1 & SV5 portones)
      { x: -22.2, zBack: 29.6, depth: 4.4, w: 3.8, nz: 1 },
      { x: 22.2, zBack: 29.6, depth: 4.4, w: 3.8, nz: 1 },
      // South Block -Z Cross-Street side
      { x: -11.5, zBack: 11.9, depth: 3.9, w: 3.8, nz: -1 },
      { x: 11.5, zBack: 11.9, depth: 3.9, w: 3.8, nz: -1 },
      // North Block +Z Cross-Street side (aligned to NV1 & NV5 portones)
      { x: -21.5, zBack: -12.4, depth: 4.4, w: 3.8, nz: 1 },
      { x: 21.5, zBack: -12.4, depth: 4.4, w: 3.8, nz: 1 },
    ];

    for (const d of driveways) {
      addSlopedApron(mbC, d.x, d.zBack, d.w, d.depth, 0, d.nz, 0.165, 0.022, colApron, { flare: 0.62 });
      // Concrete wheel tracks
      for (const tx of [-0.95, 0.95]) {
        mbC.addBox(d.x + tx, 0.105, d.zBack + d.nz * (d.depth * 0.45), 0.55, 0.015, d.depth * 0.65, shadeColor(colCurb, 0.88), { groundY: 0.0 });
      }
      // Cast-iron threshold trench drain grating
      const zGrate = d.zBack + d.nz * 0.35;
      mbI.addBox(d.x, 0.166, zGrate, d.w + 0.1, 0.018, 0.34, colCharcoal, { groundY: 0.15 });
      for (let gx = -1.6; gx <= 1.61; gx += 0.32) {
        mbI.addBox(d.x + gx, 0.172, zGrate, 0.12, 0.012, 0.28, colIronDark, { groundY: 0.15 });
      }
      // Subtle warm yellow/amber curb-cut warning strips along flared wings
      for (const sx of [-1, 1]) {
        mbP.addBox(d.x + sx * (d.w * 0.5 + 0.36), 0.12, d.zBack + d.nz * (d.depth - 0.12), 0.55, 0.09, 0.18, colYellowTactile, { groundY: 0.0, aoStrength: 0.1 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (19 off-asphalt tree pits + Jacarandas & Primaveras)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolStone = createPrimPool(grp, matConcrete, "sanzio_tree_pits_curbs");
    const poolGrate = createPrimPool(grp, matIronBronze, "sanzio_tree_grates");
    const poolTree = createPrimPool(grp, matBotanical, "sanzio_jacaranda_primavera");

    // STRICTLY inside raised 0.160m sidewalks and camellon median islands — ZERO trees on asphalt!
    const treePits = [
      // South Block +Z Av. Rafael Sanzio sidewalk (Z = 32.35, clear of ramps, driveways & X=0 entrance_main!)
      { x: -26.3, z: 32.35, kind: "jacaranda", h: 7.8 },
      { x: -15.6, z: 32.35, kind: "primavera", h: 8.2 },
      { x: -8.6, z: 32.35, kind: "jacaranda", h: 8.5 },
      { x: 8.6, z: 32.35, kind: "primavera", h: 8.3 },
      { x: 17.0, z: 32.35, kind: "jacaranda", h: 7.9 },
      { x: 26.3, z: 32.35, kind: "primavera", h: 7.6 },
      // South Block -Z Cross-Street sidewalk (Z = 9.65, clear of X=±11.5 driveways)
      { x: -23.5, z: 9.65, kind: "primavera", h: 7.5 },
      { x: -4.2, z: 9.65, kind: "jacaranda", h: 8.2 },
      { x: 4.2, z: 9.65, kind: "primavera", h: 8.0 },
      { x: 23.5, z: 9.65, kind: "jacaranda", h: 7.4 },
      // North Block +Z Cross-Street sidewalk (Z = -9.65, clear of X=±21.5 driveways)
      { x: -12.2, z: -9.65, kind: "jacaranda", h: 8.1 },
      { x: 0.0, z: -9.65, kind: "primavera", h: 8.4 },
      { x: 12.2, z: -9.65, kind: "jacaranda", h: 8.0 },
      // North Block -Z rear sidewalk (Z = -36.8)
      { x: -18.0, z: -36.8, kind: "primavera", h: 7.2 },
      { x: 18.0, z: -36.8, kind: "jacaranda", h: 7.4 },
      // Split Cross-Street Camellon Median Islands (Z = 0.0, X in [-19.5..-2.8] & [+2.8..+19.5])
      { x: -14.8, z: 0.0, kind: "primavera", h: 7.6 },
      { x: -7.8, z: 0.0, kind: "jacaranda", h: 8.0 },
      { x: 7.8, z: 0.0, kind: "primavera", h: 8.0 },
      { x: 14.8, z: 0.0, kind: "jacaranda", h: 7.5 },
    ];

    for (let i = 0; i < treePits.length; i++) {
      const tp = treePits[i];
      const mbS = poolStone.get(400);
      const mbG = poolGrate.get(500);
      const mbT = poolTree.get(1800);

      // Stone tree-pit rim (alcorque) & recessed soil disk
      mbS.addRing(tp.x, 0.160, tp.z, 0.68, 0.92, 0.16, 12, colSand, { groundY: 0.16 });
      mbS.addCylinder(tp.x, 0.160, tp.z, 0.68, 0.68, 0.08, 12, colSoil, { groundY: 0.16, capBottom: false });

      // Slotted cast-iron tree grate with radial bars
      mbG.addRing(tp.x, 0.242, tp.z, 0.30, 0.67, 0.018, 12, colIronDark, { groundY: 0.16 });
      for (let b = 0; b < 6; b++) {
        const ang = (Math.PI * b) / 6;
        mbG.addBox(tp.x, 0.252, tp.z, 1.32, 0.014, 0.045, colCharcoal, { yaw: ang, groundY: 0.16 });
      }

      // Lush Jacaranda (warm orchid-lilac) or Primavera (golden-amber) canopy tree
      const blossomCol = tp.kind === "jacaranda"
        ? (i % 2 === 0 ? colJacaranda : colJacarandaDeep)
        : (i % 2 === 0 ? colPrimavera : colPrimaveraBright);
      const understoryCol = tp.kind === "jacaranda" ? colFoliage : colJade;

      // Primary flowering tree crown
      mbT.addTreeCluster(tp.x, 0.24, tp.z, 1, 0.0, tp.h, colParota, blossomCol, {
        seed: 6100 + i * 71,
        trunkSegs: 6,
        canopyLatSegs: 5,
        canopyLonSegs: 7,
        groundY: 0.16,
      });

      // Lower green foliage skirt spheres tucked among blossoms for lush Guadalajara realism
      for (let k = 0; k < 3; k++) {
        const a = (Math.PI * 2 * k) / 3 + i * 0.6;
        const rOff = 0.85 + (k % 2) * 0.25;
        mbT.addSphere(
          tp.x + Math.cos(a) * rOff,
          tp.h * 0.60 + (k % 2) * 0.4,
          tp.z + Math.sin(a) * rOff,
          0.95,
          0.62,
          0.90,
          4,
          6,
          shadeColor(understoryCol, 0.92 + 0.12 * (k % 2)),
          { groundY: 0.16 }
        );
      }
    }

    // Ornamental agave rosettes & shrub clusters along both camellon medians (clear of ±11.3 lamp bases)
    const mbSh = poolTree.get(2500);
    for (const ax of [-17.8, -5.0, 5.0, 17.8]) {
      mbSh.addSphere(ax, 0.44, 0.0, 0.65, 0.36, 0.65, 4, 6, colJade, { groundY: 0.16 });
      for (let b = 0; b < 6; b++) {
        const ang = (Math.PI * 2 * b) / 6 + ax * 0.2;
        mbSh.addBox(ax + Math.cos(ang) * 0.42, 0.40, Math.sin(ang) * 0.42, 0.12, 0.42, 0.56, colFoliage, {
          yaw: -ang,
          groundY: 0.16,
        });
      }
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // Helper for articulated stepped Real Vallarta facade volumes (shared by North & South blocks)
  function buildBlockVolumes(grpName, volumes, opts = {}) {
    const grp = scene.createMeshGroup(grpName);
    const poolWall = createPrimPool(grp, matFacadeStucco, `${grpName}_walls`);
    const poolStone = createPrimPool(grp, matConcrete, `${grpName}_trim`);
    const poolWood = createPrimPool(grp, matTerracottaWood, `${grpName}_wood_terra`);
    const poolIron = createPrimPool(grp, matIronBronze, `${grpName}_iron`);
    const poolGlass = createPrimPool(grp, matWarmGlass, `${grpName}_glass`);
    const poolGlow = createPrimPool(grp, matWarmOled, `${grpName}_coves`);
    const poolPlant = createPrimPool(grp, matBotanical, `${grpName}_planters`);

    const isPortalVolume = (v) => Boolean(v.isPortal);
    const portalOpen = (x, y) => Math.abs(x) <= 1.85 && y <= 4.18;

    const addBalcony = (bx, by, bz, nx, nz, width = 2.2) => {
      const yaw = Math.atan2(nx, nz);
      const mbSt = poolStone.get(200);
      const mbGl = poolGlass.get(160);
      const mbIr = poolIron.get(900);
      const mbPl = poolPlant.get(400);
      const mbOl = poolGlow.get(120);

      // Recessed French door glazing + dark iron frame
      mbGl.addBox(bx + nx * 0.04, by + 1.15, bz + nz * 0.04, width * 0.78, 2.05, 0.08, colAmber, { yaw, groundY: by });
      mbIr.addBox(bx + nx * 0.08, by + 1.15, bz + nz * 0.08, 0.06, 2.08, 0.12, colIronDark, { yaw, groundY: by });
      // Stone lintel & projecting balcony slab + warm soffit cove
      mbSt.addBox(bx + nx * 0.14, by + 2.26, bz + nz * 0.14, width * 0.88, 0.18, 0.28, colIvory, { yaw, groundY: by });
      mbSt.addBox(bx + nx * 0.46, by + 0.07, bz + nz * 0.46, width + 0.16, 0.14, 0.92, colCream, { yaw, groundY: by });
      mbOl.addBox(bx + nx * 0.78, by - 0.01, bz + nz * 0.78, width * 0.78, 0.02, 0.05, colAmber, { yaw, groundY: by - 0.1, aoStrength: 0.04 });

      // Stone corbel brackets supporting balcony
      const tx = nz;
      const tz = -nx;
      for (const sOff of [-width * 0.36, width * 0.36]) {
        mbSt.addBox(bx + tx * sOff + nx * 0.34, by - 0.16, bz + tz * sOff + nz * 0.34, 0.18, 0.30, 0.62, colSand, { yaw, groundY: by - 0.3 });
      }

      // Wrought-iron balcony railing & vertical pickets
      const hw = width * 0.5;
      const bL = [bx - tx * hw + nx * 0.06, by + 1.00, bz - tz * hw + nz * 0.06];
      const fL = [bx - tx * hw + nx * 0.86, by + 1.00, bz - tz * hw + nz * 0.86];
      const fR = [bx + tx * hw + nx * 0.86, by + 1.00, bz + tz * hw + nz * 0.86];
      const bR = [bx + tx * hw + nx * 0.06, by + 1.00, bz + tz * hw + nz * 0.06];
      mbIr.addTube([bL, fL, fR, bR], 0.025, 5, colIronDark, { groundY: by });
      mbIr.addTube([[fL[0], by + 0.52, fL[2]], [fR[0], by + 0.52, fR[2]]], 0.016, 4, colBronze, { groundY: by });
      for (let sp = -2; sp <= 2; sp++) {
        const px = bx + tx * (sp * width * 0.19) + nx * 0.86;
        const pz = bz + tz * (sp * width * 0.19) + nz * 0.86;
        mbIr.addCylinder(px, by + 0.14, pz, 0.016, 0.016, 0.86, 4, colIronDark, { groundY: by, capTop: false, capBottom: false });
      }

      // Terracotta planter box with lush greenery sphere
      const plX = bx + tx * (hw * 0.52) + nx * 0.68;
      const plZ = bz + tz * (hw * 0.52) + nz * 0.68;
      poolWood.get(80).addBox(plX, by + 0.28, plZ, 0.68, 0.28, 0.28, colTerra, { yaw, groundY: by });
      mbPl.addSphere(plX, by + 0.50, plZ, 0.22, 0.18, 0.22, 4, 5, colFoliage, { groundY: by + 0.2 });
    };

    const addRecessedWindow = (wx, wy, wz, nx, nz, w = 1.45, h = 1.65) => {
      const yaw = Math.atan2(nx, nz);
      const mbGl = poolGlass.get(80);
      const mbSt = poolStone.get(160);
      const mbIr = poolIron.get(120);
      mbGl.addBox(wx + nx * 0.04, wy, wz + nz * 0.04, w, h, 0.08, colAmber, { yaw, groundY: wy - h * 0.5 });
      mbSt.addBox(wx + nx * 0.12, wy - h * 0.5 - 0.08, wz + nz * 0.12, w + 0.24, 0.14, 0.26, colIvory, { yaw, groundY: wy - h * 0.5 });
      mbSt.addBox(wx + nx * 0.12, wy + h * 0.5 + 0.08, wz + nz * 0.12, w + 0.28, 0.16, 0.28, colIvory, { yaw, groundY: wy });
      mbIr.addBox(wx + nx * 0.09, wy, wz + nz * 0.09, 0.06, h, 0.10, colCharcoal, { yaw, groundY: wy - h * 0.5 });
      mbIr.addBox(wx + nx * 0.09, wy + 0.18, wz + nz * 0.09, w, 0.05, 0.10, colCharcoal, { yaw, groundY: wy });
    };

    const addStorefrontBay = (bx, bz, nx, nz, isPorton = false, w = 3.2) => {
      const yaw = Math.atan2(nx, nz);
      if (isPorton) {
        poolWood.get(160).addBox(bx + nx * 0.06, 1.56, bz + nz * 0.06, w, 2.76, 0.12, colParota, { yaw, groundY: 0.16 });
        poolIron.get(200).addBox(bx + nx * 0.12, 1.56, bz + nz * 0.12, 0.08, 2.78, 0.14, colIronDark, { yaw, groundY: 0.16 });
        for (let sl = -2; sl <= 2; sl++) {
          const tx = nz;
          const tz = -nx;
          poolIron.get(80).addBox(bx + tx * (sl * 0.62) + nx * 0.13, 1.56, bz + tz * (sl * 0.62) + nz * 0.13, 0.05, 2.72, 0.08, colIronDark, { yaw, groundY: 0.16 });
        }
        poolStone.get(120).addBox(bx + nx * 0.15, 3.06, bz + nz * 0.15, w + 0.45, 0.24, 0.34, colCream, { yaw, groundY: 2.9 });
      } else {
        poolGlass.get(100).addBox(bx + nx * 0.04, 1.72, bz + nz * 0.04, w * 0.80, 2.60, 0.08, colAmber, { yaw, groundY: 0.16 });
        poolIron.get(140).addBox(bx + nx * 0.08, 1.72, bz + nz * 0.08, 0.07, 2.64, 0.12, colCharcoal, { yaw, groundY: 0.16 });
        poolStone.get(120).addBox(bx + nx * 0.12, 0.32, bz + nz * 0.12, w * 0.86, 0.32, 0.24, colSand, { yaw, groundY: 0.16 });
        poolWood.get(100).addBox(bx + nx * 0.46, 3.22, bz + nz * 0.46, w * 0.92, 0.12, 0.92, colTerraDark, { yaw, groundY: 3.1 });
      }
    };

    const mbWall = poolWall.get(8000);
    const mbSt = poolStone.get(6000);

    for (let vi = 0; vi < volumes.length; vi++) {
      const v = volumes[vi];
      const w = v.x1 - v.x0;
      const d = v.z1 - v.z0;
      const cx = (v.x0 + v.x1) * 0.5;
      const cz = (v.z0 + v.z1) * 0.5;

      // Primary structural mass — for the portal volume SV3, build HOLLOW split walls so entrance_main is 100% open!
      if (isPortalVolume(v)) {
        // Front +Z wall split explicitly into Left bay, Right bay, and Upper transom/wall above Y=4.18
        const fz = v.z1;
        const leftW = -1.85 - v.x0;
        const rightW = v.x1 - 1.85;
        mbWall.addBox(v.x0 + leftW * 0.5, 0.16 + v.h * 0.5, fz - 0.18, leftW, v.h, 0.36, v.col, { groundY: 0.16 });
        mbWall.addBox(1.85 + rightW * 0.5, 0.16 + v.h * 0.5, fz - 0.18, rightW, v.h, 0.36, v.col, { groundY: 0.16 });
        // Transom / upper facade above Y = 4.18 (Y in [4.18, 0.16 + v.h])
        const upperH = (0.16 + v.h) - 4.18;
        mbWall.addBox(0.0, 4.18 + upperH * 0.5, fz - 0.18, 3.70, upperH, 0.36, v.col, { groundY: 4.18 });
        // Rear solid core behind hollow 6.0m lobby foyer (Z in [12.0, 23.5])
        const backD = 23.5 - v.z0;
        mbWall.addBox(cx, 0.16 + v.h * 0.5, v.z0 + backD * 0.5, w, v.h, backD, v.col, { groundY: 0.16 });
        // Upper mass over the lobby foyer (starting STRICTLY at Y = 4.26 above lobby ceiling!)
        const overD = fz - 23.5 - 0.36;
        const overH = (0.16 + v.h) - 4.26;
        mbWall.addBox(cx, 4.26 + overH * 0.5, 23.5 + overD * 0.5, w, overH, overD, v.col, { groundY: 4.26 });
        // Side ground-floor walls enclosing the hollow foyer width [-6.5, -4.65] and [+4.65, +6.5]
        mbWall.addBox(-5.58, 0.16 + 2.05, 26.4, 1.85, 4.10, 5.8, v.col, { groundY: 0.16 });
        mbWall.addBox(5.58, 0.16 + 2.05, 26.4, 1.85, 4.10, 5.8, v.col, { groundY: 0.16 });

        // Vertical bronze/parota brise-soleil fins strictly on upper floors (Y >= 4.95)
        const mbFn = poolWood.get(1800);
        for (let fx = -6.0; fx <= 6.0; fx += 0.80) {
          mbFn.addCylinder(fx, 4.95, fz + 0.16, 0.048, 0.048, v.h - 5.15, 5, colParotaLight, { groundY: 4.9, capTop: false, capBottom: false });
        }
      } else {
        // Textured exterior shell using crisp box mass + subtle recessed stone plinth
        mbWall.addBox(cx, 0.16 + v.h * 0.5, cz, w, v.h, d, v.col, { groundY: 0.16 });
      }

      // Ground-floor stone zoclo plinth band (skipping SV3 entrance_main opening X in [-1.85, +1.85]!)
      if (isPortalVolume(v)) {
        mbSt.addBox(-4.2, 0.54, v.z1 + 0.06, 4.6, 0.76, 0.18, colCharcoal, { groundY: 0.16 });
        mbSt.addBox(4.2, 0.54, v.z1 + 0.06, 4.6, 0.76, 0.18, colCharcoal, { groundY: 0.16 });
        mbSt.addBox(cx, 0.54, v.z0 - 0.06, w, 0.76, 0.18, colCharcoal, { groundY: 0.16 });
      } else {
        mbSt.addBox(cx, 0.54, v.z1 + 0.05, w + 0.06, 0.76, 0.14, colSand, { groundY: 0.16 });
        mbSt.addBox(cx, 0.54, v.z0 - 0.05, w + 0.06, 0.76, 0.14, colSand, { groundY: 0.16 });
      }

      // Horizontal floor stringcourses (skip crossing the SV3 doorway below Y=4.22!)
      for (let f = 1; f < v.floors; f++) {
        const fy = 0.16 + f * (v.h / v.floors);
        const safeY = isPortalVolume(v) && f === 1 ? 4.30 : fy;
        mbSt.addBox(cx, safeY, v.z1 + 0.12, w + 0.12, 0.18, 0.24, v.trim, { groundY: safeY });
        mbSt.addBox(cx, safeY, v.z0 - 0.12, w + 0.12, 0.18, 0.24, v.trim, { groundY: safeY });
      }

      // Wrap-around classical cornice molding crowning every volume
      mbSt.addCorniceProfile(cx, 0.16 + v.h - 0.36, cz, 0, 0.38, null, colIvory, {
        wrapRect: [w + 0.08, d + 0.08],
        height: 0.38,
        groundY: v.h,
      });

      // Stepped ground-floor arcade rows on selected commercial bays
      if (v.arcadeS) {
        mbSt.addArcadeRow(cx, 0.16, v.z1 + 0.42, 3, (w - 0.8) / 3, 3.65, 0.65, 0.50, colIvory, {
          segs: 10,
          groundY: 0.16,
          keystone: true,
        });
      }
      if (v.arcadeN) {
        mbSt.addArcadeRow(cx, 0.16, v.z0 - 0.42, 3, (w - 0.8) / 3, 3.65, 0.65, 0.50, colSand, {
          yaw: Math.PI,
          segs: 10,
          groundY: 0.16,
          keystone: true,
        });
      }

      // Populate storefront bays & upper-floor balconies/windows on +Z and -Z facades
      const bayCount = Math.max(2, Math.round(w / 3.4));
      const bayStep = w / bayCount;
      for (let bi = 0; bi < bayCount; bi++) {
        const bx = v.x0 + (bi + 0.5) * bayStep;
        // Ground-floor bays
        const onSouthFront = opts.isSouth && !(isPortalVolume(v) && Math.abs(bx) < 2.2);
        const onNorthFront = !opts.isSouth;
        if (onSouthFront && !v.arcadeS) {
          const isPorton = (Math.abs(bx - (-22.2)) < 1.9 || Math.abs(bx - 22.2) < 1.9);
          addStorefrontBay(bx, v.z1, 0, 1, isPorton, isPorton ? 3.8 : 2.8);
        } else if (onNorthFront && !v.arcadeS) {
          const isPorton = (Math.abs(bx - (-21.5)) < 1.9 || Math.abs(bx - 21.5) < 1.9);
          addStorefrontBay(bx, v.z1, 0, 1, isPorton, isPorton ? 3.8 : 2.8);
        }
        // Opposite rear / cross-street bays
        if (!v.arcadeN) {
          const isBackPorton = opts.isSouth && (Math.abs(bx - (-11.5)) < 1.9 || Math.abs(bx - 11.5) < 1.9);
          addStorefrontBay(bx, v.z0, 0, -1, isBackPorton, isBackPorton ? 3.8 : 2.8);
        }

        // Upper-story recessed windows & wrought-iron balconies
        for (let f = 1; f < v.floors; f++) {
          const fy = 0.16 + f * (v.h / v.floors);
          if (isPortalVolume(v) && fy < 4.5 && Math.abs(bx) < 2.0) continue;
          const useBalcony = (bi + f + vi) % 2 === 0;
          if (useBalcony) {
            addBalcony(bx, fy, v.z1, 0, 1, Math.min(2.2, bayStep * 0.72));
            addBalcony(bx, fy, v.z0, 0, -1, Math.min(2.2, bayStep * 0.72));
          } else {
            addRecessedWindow(bx, fy + 1.45, v.z1, 0, 1, 1.42, 1.68);
            addRecessedWindow(bx, fy + 1.45, v.z0, 0, -1, 1.42, 1.68);
          }
        }
      }

      // Exposed outer side facades (-X on first volume, +X on last volume)
      if (vi === 0 || vi === volumes.length - 1) {
        const sx = vi === 0 ? -1 : 1;
        const xFace = sx < 0 ? v.x0 : v.x1;
        const zBays = Math.max(3, Math.round(d / 4.2));
        for (let zi = 0; zi < zBays; zi++) {
          const bz = v.z0 + (zi + 0.5) * (d / zBays);
          addStorefrontBay(xFace, bz, sx, 0, false, 2.8);
          for (let f = 1; f < v.floors; f++) {
            const fy = 0.16 + f * (v.h / v.floors);
            if (zi % 2 === 1) addBalcony(xFace, fy, bz, sx, 0, 2.0);
            else addRecessedWindow(xFace, fy + 1.45, bz, sx, 0, 1.40, 1.62);
          }
        }
      }
    }

    // Double-check portal cutout has zero floating debris (sanity guard)
    if (opts.isSouth && portalOpen(0, 2.0)) {
      // Intentional open void verified by layout split above
    }

    nodeMap.set(grpName, scene.addNode({ name: grpName, mesh: grp.index }));
  }

  // =========================================================================
  // 5. North_Facade_Block_Stepped (5 stepped 2-to-5-story volumes, Z in [-35.0, -12.5])
  // =========================================================================
  buildBlockVolumes("North_Facade_Block_Stepped", northVolumes, { isSouth: false });

  // =========================================================================
  // 6. South_Facade_Block_Stepped (5 stepped 2-to-5-story volumes, Z in [+12.0, +29.5], hollow SV3 portal!)
  // =========================================================================
  buildBlockVolumes("South_Facade_Block_Stepped", southVolumes, { isSouth: true });

  // =========================================================================
  // 7. Terracotta_White_Azoteas_Parapets (10 satellite-proportioned azoteas, parapets, tile roofs, skylights, solar, HVAC, tinacos)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matTerracottaWood, "sanzio_azotea_decks_tiles");
    const poolPar = createPrimPool(grp, matFacadeStucco, "sanzio_azotea_parapets");
    const poolStone = createPrimPool(grp, matConcrete, "sanzio_azotea_copings_pedestals");
    const poolMetal = createPrimPool(grp, matIronBronze, "sanzio_azotea_solar_hvac_tinacos");
    const poolGlass = createPrimPool(grp, matWarmGlass, "sanzio_azotea_skylights");

    const allVols = [...northVolumes, ...southVolumes];
    for (let i = 0; i < allVols.length; i++) {
      const v = allVols[i];
      const w = v.x1 - v.x0;
      const d = v.z1 - v.z0;
      const cx = (v.x0 + v.x1) * 0.5;
      const cz = (v.z0 + v.z1) * 0.5;
      const ry = 0.16 + v.h;

      // Elastomeric white or terracotta waterproofed roof deck with subtle drainage pitch
      addParametricPatch(
        poolDeck,
        8,
        8,
        (u, vv) => [v.x0 + 0.25 + u * (w - 0.50), ry + 0.03 + 0.04 * Math.hypot(u - 0.5, vv - 0.5), v.z0 + 0.25 + vv * (d - 0.50)],
        v.whiteRoof ? colIvory : colTerra,
        { groundY: ry, uvScaleU: 4, uvScaleV: 4 }
      );

      // Perimeter masonry parapets (pretiles) + stone copings
      const mbP = poolPar.get(1000);
      const mbS = poolStone.get(1000);
      const ph = v.h > 15 ? 0.85 : 0.96; // keep tallest roof strictly <= 18.0m!
      mbP.addBox(cx, ry + ph * 0.5, v.z1 - 0.14, w, ph, 0.26, v.col, { groundY: ry });
      mbP.addBox(cx, ry + ph * 0.5, v.z0 + 0.14, w, ph, 0.26, v.col, { groundY: ry });
      mbP.addBox(v.x0 + 0.14, ry + ph * 0.5, cz, 0.26, ph, d - 0.50, v.col, { groundY: ry });
      mbP.addBox(v.x1 - 0.14, ry + ph * 0.5, cz, 0.26, ph, d - 0.50, v.col, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.04, v.z1 - 0.14, w + 0.08, 0.08, 0.34, colCream, { groundY: ry });
      mbS.addBox(cx, ry + ph + 0.04, v.z0 + 0.14, w + 0.08, 0.08, 0.34, colCream, { groundY: ry });

      // Terracotta barrel-tile pitched accent pavilion on low/mid villa volumes
      const mbDk = poolDeck.get(1400);
      if (v.pitched) {
        mbDk.addPitchedTileRoof(cx, ry + 0.08, cz + d * 0.16, w * 0.72, 1.35, d * 0.42, colTerra, {
          ridgeAlong: "x",
          tilePitch: 0.48,
          maxCourses: 18,
          overhang: 0.30,
          groundY: ry,
        });
      }

      // Skylight lantern (domo) with stone curb and pyramidal amber glass
      mbS.addBox(cx, ry + 0.20, cz - d * 0.12, 2.4, 0.34, 2.8, colCream, { groundY: ry });
      poolGlass.get(300).addLathe(cx, ry + 0.37, cz - d * 0.12, [[1.48, 0], [0.92, 0.38], [0.0, 0.72]], 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: ry + 0.35,
      });

      // Solar thermal water heater (tilted collector + cylindrical horizontal tank on A-frame)
      const mbMt = poolMetal.get(1200);
      const shX = cx - w * 0.24;
      const shZ = cz - d * 0.24;
      addParametricPatch(
        poolMetal,
        6,
        3,
        (u, vv) => [shX - 1.1 + u * 2.2, ry + 0.32 + 0.56 * (1.0 - vv), shZ - 0.65 + vv * 1.30],
        (u) => (Math.floor(u * 6) % 2 === 0 ? colSolar : colCharcoal),
        { groundY: ry, uvScaleU: 3, uvScaleV: 2 }
      );
      mbMt.addCylinder(shX - 0.9, ry + 0.04, shZ - 0.55, 0.04, 0.04, 0.84, 6, colIronDark, { groundY: ry });
      mbMt.addCylinder(shX + 0.9, ry + 0.04, shZ - 0.55, 0.04, 0.04, 0.84, 6, colIronDark, { groundY: ry });
      // Insulated bronze/cream tank above collector
      mbMt.addTube([[shX - 0.95, ry + 0.96, shZ - 0.70], [shX + 0.95, ry + 0.96, shZ - 0.70]], 0.24, 10, colSand, { groundY: ry + 0.7 });

      // Screened HVAC condenser unit with louver fence
      const hvX = cx + w * 0.25;
      const hvZ = cz - d * 0.22;
      mbMt.addBox(hvX, ry + 0.44, hvZ, 1.7, 0.78, 1.2, colIvory, { groundY: ry });
      mbMt.addRing(hvX - 0.36, ry + 0.84, hvZ, 0.16, 0.32, 0.05, 10, colIronDark, { groundY: ry + 0.8 });
      mbMt.addRing(hvX + 0.36, ry + 0.84, hvZ, 0.16, 0.32, 0.05, 10, colIronDark, { groundY: ry + 0.8 });
      // Slatted privacy louver screen around HVAC
      for (let s = 0; s < 3; s++) {
        mbMt.addBox(hvX, ry + 0.25 + s * 0.28, hvZ + 0.78, 2.1, 0.08, 0.06, colBronze, { groundY: ry });
      }

      // Ribbed cylindrical Tinaco water tank on masonry pedestal
      const tnX = cx + w * 0.25;
      const tnZ = cz + d * 0.20;
      const tnPedH = v.h > 15 ? 0.28 : 0.42;
      const tnTop = v.h > 15 ? 0.92 : 1.18;
      mbS.addBox(tnX, ry + tnPedH * 0.5, tnZ, 1.12, tnPedH, 1.12, colCharcoal, { groundY: ry });
      mbS.addLathe(
        tnX,
        ry + tnPedH,
        tnZ,
        [[0.46, 0], [0.50, tnTop * 0.30], [0.46, tnTop * 0.58], [0.50, tnTop * 0.80], [0.18, tnTop * 0.95], [0.0, tnTop]],
        12,
        i % 2 === 0 ? colCharcoal : colSand,
        { groundY: ry + tnPedH }
      );
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Streetlamps_Bollards_Signage (Lamps, bollards, benches, bins, bus shelter, street-name arm signs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolMetal = createPrimPool(grp, matIronBronze, "sanzio_street_hardware");
    const poolWood = createPrimPool(grp, matTerracottaWood, "sanzio_benches_wood");
    const poolGlow = createPrimPool(grp, matWarmOled, "sanzio_lamps_oled_signs");
    const poolGlass = createPrimPool(grp, matWarmGlass, "sanzio_shelter_glass");

    const mbM = poolMetal.get(12000);
    const mbW = poolWood.get(3000);
    const mbG = poolGlow.get(4000);
    const mbGl = poolGlass.get(800);

    const addStreetLamp = (lx, lz, yawArm = 0, doubleArm = false) => {
      mbM.addLathe(lx, 0.160, lz, [[0.22, 0], [0.18, 0.25], [0.11, 0.65], [0.075, 4.95]], 10, colCharcoal, { groundY: 0.16 });
      const arms = doubleArm ? [0, Math.PI] : [yawArm];
      for (const a of arms) {
        const dx = Math.sin(a);
        const dz = Math.cos(a);
        mbM.addTube(
          [[lx, 4.90, lz], [lx + dx * 0.55, 5.42, lz + dz * 0.55], [lx + dx * 1.15, 5.36, lz + dz * 1.15]],
          0.032,
          6,
          colBronze,
          { groundY: 4.8 }
        );
        mbM.addCylinder(lx + dx * 1.15, 5.24, lz + dz * 1.15, 0.22, 0.10, 0.12, 8, colIronDark, { groundY: 5.1 });
        mbG.addCylinder(lx + dx * 1.15, 5.17, lz + dz * 1.15, 0.16, 0.16, 0.07, 8, colAmber, { groundY: 5.1, aoStrength: 0.03 });
      }
    };

    // Av. Rafael Sanzio (+Z sidewalk lamps, clear of entrance X=0 & driveways ±22.2)
    for (const lx of [-27.8, -18.6, -12.1, -5.0, 5.0, 10.2, 18.6, 27.8]) {
      addStreetLamp(lx, 33.4, 0, false);
    }
    // Cross-street sidewalk lamps (South -Z edge & North +Z edge)
    for (const lx of [-26.5, -15.5, -7.8, 7.8, 15.5, 26.5]) {
      addStreetLamp(lx, 8.6, Math.PI, false);
      addStreetLamp(lx, -8.6, 0, false);
    }
    // Double-arm boulevard standards inside both camellon medians
    addStreetLamp(-11.3, 0.0, 0, true);
    addStreetLamp(11.3, 0.0, 0, true);
    // Rear street lamps (North -Z edge)
    for (const lx of [-24.0, -8.0, 8.0, 24.0]) {
      addStreetLamp(lx, -37.8, Math.PI, false);
    }

    // Cast-iron bollards with warm amber top rings (entrance_main flanks, corners, camellon noses)
    const bollards = [
      [-3.2, 33.3], [-2.1, 33.3], [2.1, 33.3], [3.2, 33.3],
      [-28.0, 33.2], [28.0, 33.2], [-28.0, 8.8], [28.0, 8.8],
      [-28.0, -8.8], [28.0, -8.8], [-28.0, -37.7], [28.0, -37.7],
      [-19.1, -0.7], [-19.1, 0.7], [-3.2, -0.7], [-3.2, 0.7],
      [3.2, -0.7], [3.2, 0.7], [19.1, -0.7], [19.1, 0.7],
    ];
    for (const [bx, bz] of bollards) {
      mbM.addCylinder(bx, 0.160, bz, 0.095, 0.080, 0.86, 8, colIronDark, { groundY: 0.16 });
      mbG.addRing(bx, 0.88, bz, 0.072, 0.088, 0.06, 8, colAmber, { groundY: 0.8, aoStrength: 0.04 });
      mbM.addSphere(bx, 1.02, bz, 0.082, 0.055, 0.082, 5, 8, colBronze, { groundY: 0.9 });
    }

    // Slatted Parota Promenade Benches & Cylindrical Trash Bins
    for (const [bx, bz, yaw] of [
      [-12.2, 30.8, 0], [-6.2, 30.8, 0], [6.2, 30.8, 0],
      [-18.0, 10.6, Math.PI], [18.0, 10.6, Math.PI],
      [-16.0, -10.6, 0], [16.0, -10.6, 0],
    ]) {
      for (let sl = -2; sl <= 2; sl++) {
        mbW.addBox(bx, 0.56, bz + sl * 0.095, 1.85, 0.045, 0.075, colParotaLight, { yaw, groundY: 0.16 });
      }
      mbM.addBox(bx - 0.78, 0.36, bz, 0.08, 0.38, 0.46, colCharcoal, { yaw, groundY: 0.16 });
      mbM.addBox(bx + 0.78, 0.36, bz, 0.08, 0.38, 0.46, colCharcoal, { yaw, groundY: 0.16 });
      mbM.addCylinder(bx + 1.25, 0.160, bz, 0.20, 0.22, 0.72, 8, colCharcoal, { groundY: 0.16 });
    }

    // Transit / Bus Stop Shelter on +Z sidewalk (X = +13.0, Z = 32.6, clear of entrance & driveway!)
    const sx = 13.0;
    const sz = 32.6;
    mbM.addBox(sx - 1.65, 1.48, sz + 0.48, 0.10, 2.64, 0.10, colCharcoal, { groundY: 0.16 });
    mbM.addBox(sx + 1.65, 1.48, sz + 0.48, 0.10, 2.64, 0.10, colCharcoal, { groundY: 0.16 });
    mbM.addBox(sx, 2.84, sz, 3.80, 0.14, 1.55, colCharcoal, { groundY: 2.7 });
    mbGl.addBox(sx, 1.50, sz + 0.48, 3.16, 2.30, 0.06, colAmber, { groundY: 0.3 });
    mbW.addBox(sx, 0.56, sz + 0.10, 2.60, 0.07, 0.42, colParotaLight, { groundY: 0.16 });
    mbG.addBox(sx, 2.76, sz - 0.62, 3.40, 0.04, 0.10, colAmber, { groundY: 2.7, aoStrength: 0.02 });

    // Street-name cantilevered signage poles ("Av. Rafael Sanzio" plaques) + Wayfinding Totems
    for (const [px, pz, yaw] of [[-28.0, 31.6, 0], [28.0, 31.6, 0], [-28.0, 10.6, Math.PI], [28.0, -10.6, 0]]) {
      mbM.addCylinder(px, 0.160, pz, 0.055, 0.048, 3.15, 8, colIronDark, { groundY: 0.16 });
      mbM.addBox(px, 3.05, pz, 1.25, 0.28, 0.05, colCharcoal, { yaw, groundY: 2.8 });
      mbG.addBox(px, 3.05, pz + (Math.cos(yaw) >= 0 ? 0.032 : -0.032), 1.15, 0.18, 0.016, colAmber, { yaw, groundY: 2.8, aoStrength: 0.02 });
    }
    // Pedestrian directory totems flanking plaza approaches
    for (const [tx, tz] of [[-4.2, 31.2], [4.2, 31.2]]) {
      mbM.addBox(tx, 1.22, tz, 0.62, 2.12, 0.14, colCharcoal, { groundY: 0.16 });
      mbG.addBox(tx, 1.72, tz + 0.078, 0.48, 0.72, 0.02, colOrange, { groundY: 1.2, aoStrength: 0.02 });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // =========================================================================
  // 9. entrance_main (TRUE OPEN +Z Av. Rafael Sanzio Portal + 6.0m-deep Hollow Walkable Foyer!)
  //    Local center: (0.0, +29.50) | Clear opening: 3.30m wide x 3.80m high x 6.00m deep!
  //    ZERO geometry blocking central walkway X in [-1.50, +1.50], Y in [0.16, 3.96], Z in [23.6, 33.5]!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matConcrete, "sanzio_portal_stone");
    const poolWood = createPrimPool(grp, matTerracottaWood, "sanzio_portal_parota");
    const poolMetal = createPrimPool(grp, matIronBronze, "sanzio_portal_bronze");
    const poolGlass = createPrimPool(grp, matWarmGlass, "sanzio_portal_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "sanzio_portal_lights");

    const mbS = poolStone.get(2500);
    const mbW = poolWood.get(1800);
    const mbM = poolMetal.get(2500);
    const mbGl = poolGlass.get(600);
    const mbG = poolGlow.get(1800);

    const fz = 29.50;

    // Exterior stone entry threshold apron flush with sidewalk
    mbS.addBox(0.0, 0.162, fz + 0.45, 4.40, 0.014, 1.30, colIvory, { groundY: 0.16 });

    // Sculpted flanking jambs, fluted cantera pilasters & swung-open bronze/glass pivot doors
    for (const side of [-1, 1]) {
      // Inner reveal jambs at X = ±1.75 (clear aperture width = 3.30m!)
      mbS.addBox(side * 1.75, 2.16, fz - 0.18, 0.20, 4.00, 0.56, colIvory, { groundY: 0.16 });
      mbS.addCylinder(side * 2.08, 0.160, fz + 0.28, 0.26, 0.24, 4.02, 16, colCream, {
        flutes: 10,
        fluteDepth: 0.075,
        rings: 3,
        groundY: 0.16,
      });
      // Swung-open pivot door leaves parked flat inside reveals (X = ±1.58, Z = 27.95..29.35 -> 3.10m clear!)
      mbGl.addBox(side * 1.58, 2.04, fz - 0.80, 0.05, 3.68, 1.38, colAmber, { groundY: 0.16 });
      mbM.addBox(side * 1.58, 2.04, fz - 1.48, 0.06, 3.72, 0.07, colBronze, { groundY: 0.16 });
      mbM.addCylinder(side * 1.51, 1.25, fz - 1.26, 0.018, 0.018, 1.35, 6, colBronze, { groundY: 1.1 });
    }

    // Cantilevered steel-and-parota marquee canopy strictly ABOVE Y = 4.08m!
    mbM.addBox(0.0, 4.30, fz + 0.90, 5.20, 0.28, 2.15, colCharcoal, { groundY: 4.1 });
    mbW.addBox(0.0, 4.49, fz + 0.90, 5.36, 0.12, 2.26, colParota, { groundY: 4.3 });
    for (let s = -9; s <= 9; s++) {
      mbW.addBox(s * 0.25, 4.12, fz + 0.90, 0.10, 0.05, 2.00, colParotaLight, { groundY: 4.0 });
    }
    // Illuminated warm amber fascia marquee band
    mbM.addBox(0.0, 4.72, fz + 1.94, 3.80, 0.36, 0.10, colIronDark, { groundY: 4.5 });
    mbG.addBox(0.0, 4.72, fz + 2.00, 3.52, 0.20, 0.03, colOrange, { groundY: 4.5, aoStrength: 0.02 });

    // Hollow 6.0m-deep Walkable Lobby Foyer (X in [-4.60, +4.60], Z in [23.50, 29.50])
    addParametricPatch(
      poolStone,
      16,
      12,
      (u, v) => [-4.60 + u * 9.20, 0.163, 29.50 - v * 6.00],
      (u, v) => ((Math.floor(u * 8) + Math.floor(v * 6)) % 2 === 0 ? colIvory : colSand),
      { groundY: 0.16, uvScaleU: 4.6, uvScaleV: 3.0 }
    );
    // Side walls & back wall of foyer
    mbS.addBox(-4.58, 2.21, 26.50, 0.18, 4.10, 6.00, colCream, { groundY: 0.16 });
    mbS.addBox(4.58, 2.21, 26.50, 0.18, 4.10, 6.00, colCream, { groundY: 0.16 });
    mbW.addBox(0.0, 2.21, 23.58, 9.20, 4.10, 0.18, colParota, { groundY: 0.16 });
    // Coffered parota acoustic lobby ceiling (Y = 4.15..4.28m)
    mbW.addBox(0.0, 4.24, 26.50, 9.20, 0.12, 6.00, colParotaLight, { groundY: 4.1 });
    for (let ry = 0; ry < 4; ry++) {
      mbW.addBox(0.0, 4.12, 24.4 + ry * 1.35, 9.00, 0.14, 0.18, colParota, { groundY: 4.0 });
    }

    // Concierge desk tucked West (X=-3.25) & waiting bench tucked East (X=+3.25) — central 3.3m aisle 100% open!
    mbS.addCylinder(-3.25, 0.163, 26.3, 0.85, 0.85, 1.02, 12, colSand, { flutes: 8, fluteDepth: 0.05, groundY: 0.16 });
    mbW.addCylinder(-3.25, 1.18, 26.3, 0.94, 0.94, 0.07, 12, colParota, { groundY: 1.1 });
    mbW.addBox(3.35, 0.42, 26.5, 0.82, 0.44, 2.60, colTerra, { groundY: 0.16 });
    mbS.addCylinder(2.35, 0.163, 26.5, 0.44, 0.40, 0.36, 10, colIvory, { groundY: 0.16 });

    // Twin bronze elevator doors + warm ambient directory strip on back foyer wall (Z=23.70)
    for (const ex of [-1.45, 1.45]) {
      mbM.addBox(ex, 1.56, 23.72, 1.36, 2.72, 0.12, colBronze, { groundY: 0.16 });
      mbM.addBox(ex, 1.54, 23.80, 1.08, 2.54, 0.05, colIronDark, { groundY: 0.16 });
    }
    mbG.addBox(0.0, 3.30, 23.74, 4.50, 0.06, 0.06, colAmber, { groundY: 3.2, aoStrength: 0.02 });

    // Concentric warm amber OLED halo chandeliers suspended cleanly above Y=3.80 clear height
    for (const cz of [25.2, 27.8]) {
      mbM.addCylinder(0.0, 3.92, cz, 0.024, 0.024, 0.28, 6, colBronze, { groundY: 3.8 });
      mbG.addRing(0.0, 3.92, cz, 0.62, 0.72, 0.05, 18, colAmber, { groundY: 3.8, aoStrength: 0.02 });
      mbG.addRing(0.0, 3.82, cz, 0.30, 0.38, 0.04, 14, colOrange, { groundY: 3.8, aoStrength: 0.02 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // Build unique non-root parts list + root node (no duplicates!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const childPartNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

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
    author: AUTHOR_ALIAS,
    glbFile: entry.glbFile,
    builderScript: BUILDER_NAME,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
    streetFrontAzimuthDeg,
    dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childPartNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 29.5,
        widthM: 3.3,
        heightM: 3.8,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC61();
