#!/usr/bin/env node
/**
 * Wave-6 Landmark Shard Builder: L105
 * Casa Clavigero Barragan Colonia Americana (Calle Jose Guadalupe Zuno, Guadalajara)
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
const SHARD_ID = "L105";
const BUILDER_NAME = "build_L105.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Jose Guadalupe Zuno";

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

function addRecessedWindow(poolFrame, poolGlass, poolStone, cx, cy, cz, w, h, normalSide, colFrame, colStone, colGlass, opts = {}) {
  const depth = opts.depth ?? 0.34;
  const frameT = opts.frameT ?? 0.11;
  const mullionsX = opts.mullionsX ?? 1;
  const mullionsY = opts.mullionsY ?? 2;
  const groundY = opts.groundY ?? 0.16;

  const isZ = normalSide === "+Z" || normalSide === "-Z";
  const sign = normalSide === "+Z" || normalSide === "+X" ? 1 : -1;
  const mbF = poolFrame.get(1600);
  const mbG = poolGlass.get(256);
  const mbS = poolStone.get(1024);

  if (isZ) {
    const zGlass = cz - sign * (depth * 0.48);
    const zFrame = cz - sign * (depth * 0.22);
    // Outer stone surround & sill
    mbS.addBox(cx, cy - h * 0.5 - 0.11, cz + sign * 0.09, w + 0.36, 0.18, 0.32, colStone, { groundY });
    mbS.addBox(cx, cy + h * 0.5 + 0.12, cz + sign * 0.06, w + 0.30, 0.20, 0.24, colStone, { groundY });
    mbS.addBox(cx - w * 0.5 - 0.11, cy, cz + sign * 0.03, 0.18, h + 0.08, 0.18, colStone, { groundY });
    mbS.addBox(cx + w * 0.5 + 0.11, cy, cz + sign * 0.03, 0.18, h + 0.08, 0.18, colStone, { groundY });

    // Inner recessed timber reveal jambs
    mbF.addBox(cx, cy - h * 0.5 + frameT * 0.5, zFrame, w, frameT, depth * 0.72, colFrame, { groundY });
    mbF.addBox(cx, cy + h * 0.5 - frameT * 0.5, zFrame, w, frameT, depth * 0.72, colFrame, { groundY });
    mbF.addBox(cx - w * 0.5 + frameT * 0.5, cy, zFrame, frameT, h, depth * 0.72, colFrame, { groundY });
    mbF.addBox(cx + w * 0.5 - frameT * 0.5, cy, zFrame, frameT, h, depth * 0.72, colFrame, { groundY });

    // Mullions
    for (let i = 1; i <= mullionsX; i++) {
      const lx = cx - w * 0.5 + (w * i) / (mullionsX + 1);
      mbF.addBox(lx, cy, zGlass + sign * 0.05, 0.06, h - frameT, 0.10, colFrame, { groundY });
    }
    for (let j = 1; j <= mullionsY; j++) {
      const ly = cy - h * 0.5 + (h * j) / (mullionsY + 1);
      mbF.addBox(cx, ly, zGlass + sign * 0.05, w - frameT, 0.06, 0.10, colFrame, { groundY });
    }

    // Glazing plane
    mbG.addBox(cx, cy, zGlass, w - frameT * 1.4, h - frameT * 1.4, 0.04, colGlass, { groundY });
  } else {
    const xGlass = cx - sign * (depth * 0.48);
    const xFrame = cx - sign * (depth * 0.22);
    mbS.addBox(cx + sign * 0.09, cy - h * 0.5 - 0.11, cz, 0.32, 0.18, w + 0.36, colStone, { groundY });
    mbS.addBox(cx + sign * 0.06, cy + h * 0.5 + 0.12, cz, 0.24, 0.20, w + 0.30, colStone, { groundY });
    mbS.addBox(cx + sign * 0.03, cy, cz - w * 0.5 - 0.11, 0.18, h + 0.08, 0.18, colStone, { groundY });
    mbS.addBox(cx + sign * 0.03, cy, cz + w * 0.5 + 0.11, 0.18, h + 0.08, 0.18, colStone, { groundY });

    mbF.addBox(xFrame, cy - h * 0.5 + frameT * 0.5, cz, depth * 0.72, frameT, w, colFrame, { groundY });
    mbF.addBox(xFrame, cy + h * 0.5 - frameT * 0.5, cz, depth * 0.72, frameT, w, colFrame, { groundY });
    mbF.addBox(xFrame, cy, cz - w * 0.5 + frameT * 0.5, depth * 0.72, h, frameT, colFrame, { groundY });
    mbF.addBox(xFrame, cy, cz + w * 0.5 - frameT * 0.5, depth * 0.72, h, frameT, colFrame, { groundY });

    for (let i = 1; i <= mullionsX; i++) {
      const lz = cz - w * 0.5 + (w * i) / (mullionsX + 1);
      mbF.addBox(xGlass + sign * 0.05, cy, lz, 0.10, h - frameT, 0.06, colFrame, { groundY });
    }
    for (let j = 1; j <= mullionsY; j++) {
      const ly = cy - h * 0.5 + (h * j) / (mullionsY + 1);
      mbF.addBox(xGlass + sign * 0.05, ly, cz, 0.10, 0.06, w - frameT, colFrame, { groundY });
    }

    mbG.addBox(xGlass, cy, cz, 0.04, h - frameT * 1.4, w - frameT * 1.4, colGlass, { groundY });
  }
}

function addCelosiaScreen(pool, cx, y0, cz, width, height, depth, cols, rows, colTerra, alongX = true, groundY = 0.16) {
  const mb = pool.get(cols * rows * 96);
  const cw = width / cols;
  const ch = height / rows;
  const bar = Math.min(cw, ch) * 0.18;

  for (let r = 0; r <= rows; r++) {
    const ry = y0 + r * ch;
    if (alongX) {
      mb.addBox(cx, ry, cz, width + bar, bar, depth, colTerra, { groundY });
    } else {
      mb.addBox(cx, ry, cz, depth, bar, width + bar, colTerra, { groundY });
    }
  }
  for (let c = 0; c <= cols; c++) {
    const off = -width * 0.5 + c * cw;
    if (alongX) {
      mb.addBox(cx + off, y0 + height * 0.5, cz, bar, height, depth, colTerra, { groundY });
    } else {
      mb.addBox(cx, y0 + height * 0.5, cz + off, depth, height, bar, colTerra, { groundY });
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const off = -width * 0.5 + (c + 0.5) * cw;
      const ry = y0 + (r + 0.5) * ch;
      if (alongX) {
        mb.addBox(cx + off, ry, cz, cw * 0.42, ch * 0.42, depth * 0.65, shadeColor(colTerra, 0.9), { groundY });
      } else {
        mb.addBox(cx, ry, cz + off, depth * 0.65, ch * 0.42, cw * 0.42, shadeColor(colTerra, 0.9), { groundY });
      }
    }
  }
}

function addWroughtBalcony(poolIron, poolStone, cx, yFloor, cz, width, proj, normalSide, colIron, colStone, groundY = 0.16) {
  const mbI = poolIron.get(3200);
  const mbS = poolStone.get(1024);
  const isZ = normalSide === "+Z" || normalSide === "-Z";
  const sign = normalSide === "+Z" || normalSide === "+X" ? 1 : -1;
  const railH = 1.02;

  if (isZ) {
    const zMid = cz + sign * (proj * 0.5);
    const zOut = cz + sign * (proj - 0.06);
    mbS.addBox(cx, yFloor - 0.10, zMid, width + 0.24, 0.20, proj, colStone, { groundY });
    // Corbels
    const nCorb = Math.max(2, Math.round(width / 1.4));
    for (let i = 0; i <= nCorb; i++) {
      const lx = cx - width * 0.42 + (width * 0.84 * i) / nCorb;
      mbS.addBox(lx, yFloor - 0.30, cz + sign * (proj * 0.34), 0.18, 0.28, proj * 0.62, shadeColor(colStone, 0.92), { groundY });
    }
    // Rails
    mbI.addBox(cx, yFloor + railH, zOut, width + 0.08, 0.06, 0.06, colIron, { groundY });
    mbI.addBox(cx, yFloor + 0.12, zOut, width + 0.06, 0.045, 0.045, colIron, { groundY });
    for (const side of [-1, 1]) {
      const sx = cx + side * width * 0.5;
      mbI.addBox(sx, yFloor + railH, zMid, 0.06, 0.06, proj, colIron, { groundY });
      mbI.addBox(sx, yFloor + 0.12, zMid, 0.045, 0.045, proj, colIron, { groundY });
      mbI.addBox(sx, yFloor + railH * 0.5, zOut, 0.06, railH, 0.06, colIron, { groundY });
    }
    const nBars = Math.max(8, Math.round(width / 0.16));
    for (let i = 0; i <= nBars; i++) {
      const bx = cx - width * 0.5 + (width * i) / nBars;
      mbI.addCylinder(bx, yFloor + 0.02, zOut, 0.018, 0.018, railH - 0.02, 6, colIron, { groundY });
      if (i % 3 === 0 && i > 0 && i < nBars) {
        mbI.addSphere(bx, yFloor + railH * 0.55, zOut, 0.055, 0.055, 0.04, 5, 6, colIron, { groundY });
      }
    }
    const nSideBars = Math.max(3, Math.round(proj / 0.18));
    for (const side of [-1, 1]) {
      const sx = cx + side * width * 0.5;
      for (let i = 1; i < nSideBars; i++) {
        const bz = cz + sign * ((proj * i) / nSideBars);
        mbI.addCylinder(sx, yFloor + 0.02, bz, 0.018, 0.018, railH - 0.02, 6, colIron, { groundY });
      }
    }
  } else {
    const xMid = cx + sign * (proj * 0.5);
    const xOut = cx + sign * (proj - 0.06);
    mbS.addBox(xMid, yFloor - 0.10, cz, proj, 0.20, width + 0.24, colStone, { groundY });
    const nCorb = Math.max(2, Math.round(width / 1.4));
    for (let i = 0; i <= nCorb; i++) {
      const lz = cz - width * 0.42 + (width * 0.84 * i) / nCorb;
      mbS.addBox(cx + sign * (proj * 0.34), yFloor - 0.30, lz, proj * 0.62, 0.28, 0.18, shadeColor(colStone, 0.92), { groundY });
    }
    mbI.addBox(xOut, yFloor + railH, cz, 0.06, 0.06, width + 0.08, colIron, { groundY });
    mbI.addBox(xOut, yFloor + 0.12, cz, 0.045, 0.045, width + 0.06, colIron, { groundY });
    for (const side of [-1, 1]) {
      const sz = cz + side * width * 0.5;
      mbI.addBox(xMid, yFloor + railH, sz, proj, 0.06, 0.06, colIron, { groundY });
      mbI.addBox(xMid, yFloor + 0.12, sz, proj, 0.045, 0.045, colIron, { groundY });
      mbI.addBox(xOut, yFloor + railH * 0.5, sz, 0.06, railH, 0.06, colIron, { groundY });
    }
    const nBars = Math.max(8, Math.round(width / 0.16));
    for (let i = 0; i <= nBars; i++) {
      const bz = cz - width * 0.5 + (width * i) / nBars;
      mbI.addCylinder(xOut, yFloor + 0.02, bz, 0.018, 0.018, railH - 0.02, 6, colIron, { groundY });
    }
  }
}

function addLanternLamp(poolIron, poolOled, cx, y0, cz, height, colIron, colOled) {
  const mbI = poolIron.get(1200);
  const mbO = poolOled.get(256);
  mbI.addLathe(
    cx,
    y0,
    cz,
    [
      [0.26, 0.0],
      [0.26, 0.14],
      [0.20, 0.24],
      [0.14, 0.72],
      [0.18, 0.78],
      [0.09, 0.90],
      [0.072, height - 0.65],
      [0.12, height - 0.56],
      [0.06, height - 0.48],
    ],
    10,
    colIron,
    { groundY: y0 }
  );
  // Warm amber lantern cage
  mbO.addLathe(
    cx,
    y0 + height - 0.46,
    cz,
    [
      [0.10, 0.0],
      [0.19, 0.12],
      [0.21, 0.34],
      [0.13, 0.44],
      [0.0, 0.48],
    ],
    8,
    colOled,
    { groundY: y0 }
  );
  mbI.addLathe(
    cx,
    y0 + height - 0.04,
    cz,
    [
      [0.25, 0.0],
      [0.22, 0.06],
      [0.09, 0.20],
      [0.02, 0.30],
      [0.0, 0.34],
    ],
    8,
    colIron,
    { groundY: y0 }
  );
}

function addPlanterUrnAgave(poolTerra, poolBot, cx, y0, cz, scale, colTerra, colJade) {
  const mbT = poolTerra.get(600);
  const mbB = poolBot.get(1200);
  mbT.addLathe(
    cx,
    y0,
    cz,
    [
      [0.24 * scale, 0.0],
      [0.28 * scale, 0.12 * scale],
      [0.22 * scale, 0.22 * scale],
      [0.42 * scale, 0.58 * scale],
      [0.45 * scale, 0.72 * scale],
      [0.39 * scale, 0.74 * scale],
    ],
    12,
    colTerra,
    { groundY: y0 }
  );
  // Agave rosette blades
  const nBlades = 10;
  for (let i = 0; i < nBlades; i++) {
    const a = (Math.PI * 2 * i) / nBlades;
    const tilt = i % 2 === 0 ? 0.55 : 0.35;
    const rOut = 0.48 * scale * tilt;
    const hOut = (0.48 + (i % 2) * 0.16) * scale;
    const p0 = [cx + Math.cos(a) * 0.04 * scale, y0 + 0.68 * scale, cz + Math.sin(a) * 0.04 * scale];
    const p1 = [cx + Math.cos(a) * rOut * 0.55, y0 + 0.68 * scale + hOut * 0.62, cz + Math.sin(a) * rOut * 0.55];
    const p2 = [cx + Math.cos(a) * rOut, y0 + 0.68 * scale + hOut, cz + Math.sin(a) * rOut];
    mbB.addTube([p0, p1, p2], 0.042 * scale, 5, shadeColor(colJade, 0.88 + 0.18 * (i % 2)), { groundY: y0 });
  }
}

function buildL105() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L105_Casa_Clavigero_Barragan_Colonia_Americana");

  // Warm Zero-Blue Colonia Americana PBR Materials
  const matPlasterSand = scene.addMaterial("Stucco_Lime_Sand_Barragan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracotta_Ochre_Clay", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matCanteraRecinto = scene.addMaterial("Cantera_And_Recinto_Stone", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matParotaIron = scene.addMaterial("Parota_Timber_And_Wrought_Iron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.25,
    roughnessFactor: 0.48,
  });
  const matWroughtIron = scene.addMaterial("Wrought_Iron_Charcoal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Amber_Tinted_Glazing", {
    baseColorFactor: [0.42, 0.32, 0.22, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Colonia_Americana_Botanicals", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmAmberOled = scene.addMaterial("Warm_Amber_Accent_Emissive", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.58, 0.16],
    doubleSided: true,
  });

  // Exact palette from WORK_QUEUE.json (#E3D4BE, #C48A5A, #7E3F2B, #3B3734, #2D6A4F, #D8914E) + warm accent #FFB74D
  const colSand = hexToLinear("#E3D4BE");
  const colSandWarm = shadeColor(colSand, 0.94);
  const colOchre = hexToLinear("#C48A5A");
  const colTerracotta = hexToLinear("#7E3F2B");
  const colTerracottaLight = shadeColor(colTerracotta, 1.24);
  const colRecinto = hexToLinear("#3B3734");
  const colRecintoSoft = shadeColor(colRecinto, 1.38);
  const colJade = hexToLinear("#2D6A4F");
  const colFoliageWarm = shadeColor(colJade, 1.28);
  const colGoldOchre = hexToLinear("#D8914E");
  const colAmber = hexToLinear("#FFB74D");
  const colParota = hexToLinear("#633B22");
  const colCantera = hexToLinear("#D4BA98");
  const colAsphalt = hexToLinear("#332F2C");
  const colGlass = hexToLinear("#8C6948");

  // Parcel Dimensions: 28.0m (X: -14..+14) x 32.0m (Z: -16..+16), Y base = 0.0000m
  // Main building street facade at Z = +10.0m, side X in [-11.0, +11.0], rear at Z = -10.5m
  // True open walkable entrance_main at X in [-1.75, +1.75] (3.50m wide), Y in [0.16, 3.86] (3.70m tall), hollow depth 5.8m (Z: +10.0 -> +4.2)
  const BANQUETA_Y = 0.16;
  const FACADE_Z = 10.0;
  const ENTRANCE_HW = 1.75; // 3.50m clear width
  const ENTRANCE_TOP = 3.86; // 3.70m clear height above 0.16m banqueta
  const VESTIBULE_BACK_Z = 4.2; // 5.80m deep hollow walkable vestibule

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolStone = createPrimPool(grp, matCanteraRecinto, "plaza_stone");
    const poolPlaster = createPrimPool(grp, matPlasterSand, "plaza_apron");
    const poolOled = createPrimPool(grp, matWarmAmberOled, "plaza_tactile_amber");

    // Continuous street-edge base slab resting cleanly at Y = 0.0000m (28x32m)
    poolStone.get(256).addBox(0, 0.008, 0, 28.0, 0.016, 32.0, colAsphalt, { groundY: 0.0 });

    // Raised 0.16m continuous sidewalk / banqueta apron around parcel with beveled curbs
    // Front street-edge road strip is Z: +13.6..+16.0; banqueta covers Z: -14.8..+13.6, X: -13.2..+13.2
    addParametricPatch(
      poolStone,
      56,
      44,
      (u, v) => {
        const x = -13.2 + u * 26.4;
        const z = -14.8 + v * 28.4;
        // Subtle paver joint relief
        const joint = 0.004 * (Math.sin(u * Math.PI * 56) * Math.sin(v * Math.PI * 44) > 0.72 ? -1 : 1);
        return [x, BANQUETA_Y + joint, z];
      },
      (u, v) => {
        const tileCheck = (Math.floor(u * 28) + Math.floor(v * 22)) % 2 === 0;
        return tileCheck ? colSandWarm : colCantera;
      },
      { groundY: 0.0, uvScaleU: 12, uvScaleV: 12 }
    );

    // Solid side skirt walls of the 0.16m banqueta so it forms a watertight raised curb
    const mbS = poolStone.get(2048);
    mbS.addBox(0, BANQUETA_Y * 0.5, 13.6, 26.4, BANQUETA_Y, 0.18, colRecintoSoft, { groundY: 0.0 });
    mbS.addBox(0, BANQUETA_Y * 0.5, -14.8, 26.4, BANQUETA_Y, 0.18, colRecintoSoft, { groundY: 0.0 });
    mbS.addBox(-13.2, BANQUETA_Y * 0.5, -0.6, 0.18, BANQUETA_Y, 28.4, colRecintoSoft, { groundY: 0.0 });
    mbS.addBox(13.2, BANQUETA_Y * 0.5, -0.6, 0.18, BANQUETA_Y, 28.4, colRecintoSoft, { groundY: 0.0 });

    // Beveled granite curb coping along Calle Jose Guadalupe Zuno (+Z)
    mbS.addBox(0, BANQUETA_Y + 0.02, 13.52, 26.4, 0.06, 0.28, colRecinto, { groundY: 0.0 });
    // Recessed driveway apron on -X side of street edge (clear of entrance_main)
    mbS.addBox(-10.2, 0.08, 13.95, 3.6, 0.14, 1.0, colRecintoSoft, { groundY: 0.0 });
    // Tactile amber wheelchair corner ramps at +/-X front corners
    const mbT = poolOled.get(256);
    mbT.addBox(-12.2, BANQUETA_Y + 0.014, 12.95, 1.4, 0.024, 0.9, colGoldOchre, { groundY: 0.0 });
    mbT.addBox(12.2, BANQUETA_Y + 0.014, 12.95, 1.4, 0.024, 0.9, colGoldOchre, { groundY: 0.0 });

    // Subtle cobblestone apron relief along Calle Jose Guadalupe Zuno (Z: 13.7..16.0)
    addParametricPatch(
      poolStone,
      56,
      8,
      (u, v) => {
        const x = -14.0 + u * 28.0;
        const z = 13.7 + v * 2.3;
        const crown = 0.016 * Math.sin(v * Math.PI) + 0.008 * Math.abs(Math.sin(u * Math.PI * 36) * Math.sin(v * Math.PI * 6));
        return [x, 0.016 + crown, z];
      },
      (u, v) => ((Math.floor(u * 36) + Math.floor(v * 6)) % 2 === 0 ? colAsphalt : colRecinto),
      { groundY: 0.0, uvScaleU: 14, uvScaleV: 2 }
    );

    // Crosswalk bars near +Z corner edge (warm ivory/sand, zero blue)
    for (let i = -5; i <= 5; i++) {
      poolPlaster.get(64).addBox(i * 0.95, 0.032, 14.85, 0.42, 0.02, 1.25, colSand, { groundY: 0.0 });
    }

    // Raised stepped forecourt stone runner leading to entrance_main (X: -3.2..+3.2, Z: 10.0..13.2)
    mbS.addBox(0, BANQUETA_Y + 0.015, 11.6, 6.4, 0.03, 3.2, colCantera, { groundY: BANQUETA_Y });
    mbS.addBox(0, BANQUETA_Y + 0.035, 10.55, 4.4, 0.04, 1.1, colRecintoSoft, { groundY: BANQUETA_Y });

    // Continuous recinto base plinth skirting left/right front bays and sides (NOT blocking entrance_main!)
    mbS.addBox(-6.4, BANQUETA_Y + 0.24, 10.06, 9.2, 0.48, 0.22, colRecinto, { groundY: BANQUETA_Y });
    mbS.addBox(6.4, BANQUETA_Y + 0.24, 10.06, 9.2, 0.48, 0.22, colRecinto, { groundY: BANQUETA_Y });
    mbS.addBox(-11.06, BANQUETA_Y + 0.24, -0.25, 0.22, 0.48, 20.6, colRecinto, { groundY: BANQUETA_Y });
    mbS.addBox(11.06, BANQUETA_Y + 0.24, -0.25, 0.22, 0.48, 20.6, colRecinto, { groundY: BANQUETA_Y });
    mbS.addBox(0, BANQUETA_Y + 0.24, -10.56, 22.2, 0.48, 0.22, colRecinto, { groundY: BANQUETA_Y });

    // Low sculpted courtyard garden edging on -X and +X terraces
    for (const side of [-1, 1]) {
      mbS.addBox(side * 12.1, BANQUETA_Y + 0.14, 1.0, 0.36, 0.28, 18.0, colCantera, { groundY: BANQUETA_Y });
    }

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main (TRUE OPEN walkable portal + 5.8m deep hollow vestibule!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCanteraRecinto, "ent_stone");
    const poolPlaster = createPrimPool(grp, matPlasterSand, "ent_plaster");
    const poolWood = createPrimPool(grp, matParotaIron, "ent_parota");
    const poolIron = createPrimPool(grp, matWroughtIron, "ent_iron");
    const poolOled = createPrimPool(grp, matWarmAmberOled, "ent_amber");

    const mbS = poolStone.get(2048);
    const mbP = poolPlaster.get(2048);
    const mbW = poolWood.get(2048);
    const mbI = poolIron.get(1600);
    const mbO = poolOled.get(600);

    // Sculpted flanking jamb piers framing the 3.50m clear opening (X at ±1.92m, outer ±2.25m)
    for (const side of [-1, 1]) {
      const px = side * 2.02;
      mbS.addBox(px, BANQUETA_Y + 0.22, FACADE_Z + 0.18, 0.62, 0.44, 0.88, colRecinto, { groundY: BANQUETA_Y });
      mbS.addBox(px, BANQUETA_Y + 2.02, FACADE_Z + 0.14, 0.48, 3.22, 0.78, colCantera, { groundY: BANQUETA_Y });
      // Impost molding cap
      mbS.addBox(px, ENTRANCE_TOP - 0.12, FACADE_Z + 0.18, 0.62, 0.22, 0.90, colSand, { groundY: BANQUETA_Y });
    }

    // Semicircular Barragan arch framing over the top of the portal (strictly ABOVE Y = ENTRANCE_TOP)
    mbS.addArch(0, ENTRANCE_TOP - 0.1, FACADE_Z + 0.12, 4.42, 1.38, 0.68, 0.42, 18, colCantera, {
      spandrel: true,
      keystone: true,
      groundY: BANQUETA_Y,
    });

    // Projecting timber & bronze entrance canopy / marquee above the portal arch
    const canY = ENTRANCE_TOP + 1.44;
    mbW.addBox(0, canY, FACADE_Z + 0.96, 4.85, 0.16, 1.72, colParota, { groundY: BANQUETA_Y });
    mbI.addBox(0, canY + 0.10, FACADE_Z + 1.80, 4.92, 0.08, 0.08, colRecinto, { groundY: BANQUETA_Y });
    mbO.addBox(0, canY - 0.09, FACADE_Z + 1.18, 4.10, 0.04, 0.10, colAmber, { groundY: BANQUETA_Y });
    // Decorative wrought-iron canopy brackets & tension rods
    for (const side of [-1, 1]) {
      mbI.addTube(
        [
          [side * 1.98, canY - 0.62, FACADE_Z + 0.22],
          [side * 1.98, canY - 0.30, FACADE_Z + 1.05],
          [side * 1.98, canY - 0.06, FACADE_Z + 1.62],
        ],
        0.045,
        8,
        colRecinto,
        { groundY: BANQUETA_Y }
      );
      mbI.addTube(
        [
          [side * 1.98, canY + 0.85, FACADE_Z + 0.20],
          [side * 1.98, canY + 0.08, FACADE_Z + 1.66],
        ],
        0.025,
        6,
        colRecinto,
        { groundY: BANQUETA_Y }
      );
    }

    // Hollow 5.8m-deep walkable zaguán vestibule (Z = +10.0 inward to Z = +4.2)
    // Interior stone floor
    mbS.addBox(0, BANQUETA_Y + 0.02, 7.1, 4.6, 0.04, 6.0, colCantera, { groundY: BANQUETA_Y });
    // Warm sand interior side walls
    for (const side of [-1, 1]) {
      mbP.addBox(side * 2.15, BANQUETA_Y + 2.08, 7.1, 0.32, 4.16, 6.0, colSandWarm, { groundY: BANQUETA_Y });
      // Sculpted interior pilasters & warm amber niche sconce
      for (const nz of [8.2, 6.0]) {
        mbS.addBox(side * 1.94, BANQUETA_Y + 2.05, nz, 0.14, 3.8, 0.28, colCantera, { groundY: BANQUETA_Y });
        mbO.addBox(side * 1.95, BANQUETA_Y + 2.25, nz - 0.85, 0.08, 0.42, 0.14, colAmber, { groundY: BANQUETA_Y });
        mbI.addBox(side * 1.96, BANQUETA_Y + 2.25, nz - 0.85, 0.04, 0.50, 0.20, colRecinto, { groundY: BANQUETA_Y });
      }
      // Carved parota double doors swung OPEN inward against vestibule side walls (leaving center 100% open!)
      mbW.addBox(side * 1.72, BANQUETA_Y + 1.76, 8.95, 0.12, 3.48, 1.56, colParota, {
        yaw: side * 0.18,
        groundY: BANQUETA_Y,
      });
      mbI.addBox(side * 1.62, BANQUETA_Y + 1.38, 8.38, 0.06, 0.22, 0.06, colGoldOchre, { groundY: BANQUETA_Y });
    }

    // Coffered parota vestibule ceiling at Y = ENTRANCE_TOP + 0.18 (clear height 3.88m inside)
    mbP.addBox(0, ENTRANCE_TOP + 0.26, 7.1, 4.6, 0.24, 6.0, colSand, { groundY: BANQUETA_Y });
    for (let bz = 9.4; bz >= 4.6; bz -= 1.2) {
      mbW.addBox(0, ENTRANCE_TOP + 0.06, bz, 4.2, 0.22, 0.22, colParota, { groundY: BANQUETA_Y });
    }
    // Warm amber cove strips along vestibule ceiling edges
    mbO.addBox(-1.82, ENTRANCE_TOP + 0.10, 7.1, 0.08, 0.06, 5.2, colAmber, { groundY: BANQUETA_Y });
    mbO.addBox(1.82, ENTRANCE_TOP + 0.10, 7.1, 0.08, 0.06, 5.2, colAmber, { groundY: BANQUETA_Y });

    // Illuminated focal back wall of the vestibule (Z = +4.2) with warm terracotta celosia screen
    mbP.addBox(0, BANQUETA_Y + 2.08, VESTIBULE_BACK_Z - 0.16, 4.6, 4.16, 0.30, colOchre, { groundY: BANQUETA_Y });
    addCelosiaScreen(poolOled, 0, BANQUETA_Y + 0.8, VESTIBULE_BACK_Z + 0.05, 2.2, 2.4, 0.18, 5, 5, colTerracottaLight, true, BANQUETA_Y);

    // Exterior warm entry sconces flanking the portal
    for (const side of [-1, 1]) {
      mbI.addBox(side * 2.52, BANQUETA_Y + 2.38, FACADE_Z + 0.12, 0.20, 0.44, 0.22, colRecinto, { groundY: BANQUETA_Y });
      mbO.addBox(side * 2.52, BANQUETA_Y + 2.38, FACADE_Z + 0.22, 0.14, 0.30, 0.08, colAmber, { groundY: BANQUETA_Y });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Primary_Architectural_Volume (Barragan stepped Colonia Americana massing)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolSand = createPrimPool(grp, matPlasterSand, "vol_sand");
    const poolOchre = createPrimPool(grp, matTerracotta, "vol_ochre");
    const poolStone = createPrimPool(grp, matCanteraRecinto, "vol_stone");

    const mbS = poolSand.get(2400);
    const mbO = poolOchre.get(2000);
    const mbSt = poolStone.get(1024);

    // Ground Floor +Z Front Wall SPLIT cleanly around entrance_main (X in [-1.75, +1.75], Y < 3.86)
    mbS.addBox(-6.38, 2.38, FACADE_Z - 0.30, 9.24, 4.44, 0.60, colSand, { groundY: BANQUETA_Y });
    mbS.addBox(6.38, 2.38, FACADE_Z - 0.30, 9.24, 4.44, 0.60, colSand, { groundY: BANQUETA_Y });
    // Upper transom/spandrel block strictly ABOVE entrance_main arch opening
    mbS.addBox(0, 4.24, FACADE_Z - 0.30, 3.60, 0.72, 0.60, colSand, { groundY: BANQUETA_Y });

    // Front Wings enclosing either side of the hollow vestibule (Z: 4.2..9.7)
    mbS.addBox(-6.55, 2.38, 6.95, 8.90, 4.44, 5.50, colSand, { groundY: BANQUETA_Y });
    mbS.addBox(6.55, 2.38, 6.95, 8.90, 4.44, 5.50, colSand, { groundY: BANQUETA_Y });

    // Rear Main House Volume (Z: -10.5..+4.2) leaving a central stepped massing
    mbS.addBox(0, 2.38, -3.15, 22.0, 4.44, 14.7, colSandWarm, { groundY: BANQUETA_Y });

    // Upper Floor Volume (Y: 4.60..8.70) — stepped slightly back over central bay for Barragan silhouette
    mbS.addBox(-7.0, 6.65, 2.2, 8.0, 4.10, 15.6, colSand, { groundY: BANQUETA_Y });
    mbS.addBox(7.0, 6.65, 2.2, 8.0, 4.10, 15.6, colSand, { groundY: BANQUETA_Y });
    mbS.addBox(0, 6.65, -1.6, 6.4, 4.10, 11.4, colOchre, { groundY: BANQUETA_Y });

    // Upper Rear Pavilion Wing (Z: -10.5..-4.8)
    mbO.addBox(0, 6.65, -7.65, 21.4, 4.10, 5.7, colOchre, { groundY: BANQUETA_Y });

    // Sculptural Barragan Mirador / Stair Tower on -X/-Z corner rising to 11.45m (<= 12m!)
    mbO.addBox(-7.6, 8.95, -6.2, 5.6, 5.0, 5.6, colTerracotta, { groundY: BANQUETA_Y });
    mbS.addBox(-7.6, 11.48, -6.2, 5.9, 0.24, 5.9, colCantera, { groundY: BANQUETA_Y });

    // Signature Barragan freestanding warm-ochre & terracotta garden screen walls on terraces
    mbO.addBox(-11.45, 1.95, 5.4, 0.42, 3.58, 7.6, colOchre, { groundY: BANQUETA_Y });
    mbO.addBox(11.45, 1.95, 3.2, 0.42, 3.58, 10.2, colTerracottaLight, { groundY: BANQUETA_Y });
    mbO.addBox(11.45, 1.35, -5.8, 0.42, 2.38, 7.4, colOchre, { groundY: BANQUETA_Y });

    // Corner rusticated cantera quoins on the primary +Z front corners
    for (const side of [-1, 1]) {
      for (let q = 0; q < 14; q++) {
        const qy = BANQUETA_Y + 0.62 + q * 0.58;
        const qw = q % 2 === 0 ? 0.64 : 0.44;
        mbSt.addBox(side * (11.0 - qw * 0.35), qy, FACADE_Z - 0.04, qw, 0.42, 0.64, colCantera, { groundY: BANQUETA_Y });
      }
    }

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade (Arcades, Arches, Celosias, Balconies, Pilasters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matCanteraRecinto, "fac_stone");
    const poolTerra = createPrimPool(grp, matTerracotta, "fac_terra");
    const poolIron = createPrimPool(grp, matWroughtIron, "fac_iron");

    const mbS = poolStone.get(4096);
    const mbT = poolTerra.get(4096);

    // Sculpted flanking arched portales/blind arcades on +Z front ground wings (clear of entrance_main!)
    mbS.addArcadeRow(-6.45, BANQUETA_Y, FACADE_Z + 0.16, 3, 2.55, 4.10, 0.46, 0.46, colCantera, {
      segs: 14,
      keystone: true,
      groundY: BANQUETA_Y,
    });
    mbS.addArcadeRow(6.45, BANQUETA_Y, FACADE_Z + 0.16, 3, 2.55, 4.10, 0.46, 0.46, colCantera, {
      segs: 14,
      keystone: true,
      groundY: BANQUETA_Y,
    });

    // Upper-floor loggia arches over central recessed terrace (+Z facing)
    mbS.addArcadeRow(0, 4.62, 4.18, 2, 2.9, 3.8, 0.42, 0.44, colSand, {
      segs: 14,
      keystone: true,
      groundY: 4.6,
    });

    // Side (-X and +X) garden arcade colonnades
    mbS.addArcadeRow(-11.12, BANQUETA_Y, -3.6, 4, 2.75, 4.1, 0.46, 0.48, colCantera, {
      yaw: Math.PI * 0.5,
      segs: 14,
      keystone: true,
      groundY: BANQUETA_Y,
    });
    mbS.addArcadeRow(11.12, BANQUETA_Y, -3.6, 4, 2.75, 4.1, 0.46, 0.48, colCantera, {
      yaw: Math.PI * 0.5,
      segs: 14,
      keystone: true,
      groundY: BANQUETA_Y,
    });

    // Rear (-Z) grand colonial-modernist arcade row
    mbS.addArcadeRow(0, BANQUETA_Y, -10.65, 6, 3.1, 4.15, 0.48, 0.50, colCantera, {
      segs: 14,
      keystone: true,
      groundY: BANQUETA_Y,
    });

    // Terracotta celosía breeze-block lattice screens in upper stair tower & flank bays
    addCelosiaScreen(poolTerra, -7.6, 8.9, -3.32, 2.6, 1.9, 0.24, 6, 4, colTerracottaLight, true, BANQUETA_Y);
    addCelosiaScreen(poolTerra, -10.48, 8.9, -6.2, 2.6, 1.9, 0.24, 6, 4, colTerracottaLight, false, BANQUETA_Y);
    addCelosiaScreen(poolTerra, 11.45, 0.9, 5.2, 2.8, 1.8, 0.22, 6, 4, colOchre, false, BANQUETA_Y);

    // Projecting classical pilasters flanking upper-floor front bays
    for (const px of [-10.6, -7.0, -3.4, 3.4, 7.0, 10.6]) {
      mbS.addBox(px, 6.65, FACADE_Z + 0.08, 0.42, 4.05, 0.26, colCantera, { groundY: 4.6 });
      mbS.addBox(px, 8.62, FACADE_Z + 0.14, 0.56, 0.24, 0.36, colSand, { groundY: 4.6 });
    }

    // Wrought-iron Colonia Americana balconies on upper floor
    addWroughtBalcony(poolIron, poolStone, -7.0, 4.78, FACADE_Z + 0.0, 4.2, 0.92, "+Z", colRecinto, colCantera, BANQUETA_Y);
    addWroughtBalcony(poolIron, poolStone, 7.0, 4.78, FACADE_Z + 0.0, 4.2, 0.92, "+Z", colRecinto, colCantera, BANQUETA_Y);
    addWroughtBalcony(poolIron, poolStone, 0.0, 4.78, 4.22, 5.2, 0.85, "+Z", colRecinto, colCantera, BANQUETA_Y);
    addWroughtBalcony(poolIron, poolStone, 0.0, 4.78, -10.50, 7.4, 0.88, "-Z", colRecinto, colCantera, BANQUETA_Y);

    // Sculpted terracotta rainwater scuppers (gárgolas) projecting beneath roof parapets
    for (const side of [-1, 1]) {
      for (const gz of [-7.5, -2.5, 2.5, 7.5]) {
        mbT.addBox(side * 11.42, 8.42, gz, 0.78, 0.16, 0.20, colTerracotta, { groundY: BANQUETA_Y });
      }
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolFrame = createPrimPool(grp, matParotaIron, "win_frames");
    const poolGlass = createPrimPool(grp, matWarmGlass, "win_glass");
    const poolStone = createPrimPool(grp, matCanteraRecinto, "win_sills");

    // Front (+Z) ground floor windows inside side bays (strictly clear of X in [-1.75, +1.75])
    for (const wx of [-9.0, -6.45, -3.9, 3.9, 6.45, 9.0]) {
      addRecessedWindow(poolFrame, poolGlass, poolStone, wx, 2.05, FACADE_Z - 0.02, 1.48, 2.35, "+Z", colParota, colCantera, colGlass, { mullionsX: 1, mullionsY: 2 });
    }
    // Front (+Z) upper floor balcony French doors & flanking windows
    for (const wx of [-8.8, -7.0, -5.2, 5.2, 7.0, 8.8]) {
      const isDoor = Math.abs(Math.abs(wx) - 7.0) < 0.2;
      addRecessedWindow(poolFrame, poolGlass, poolStone, wx, isDoor ? 6.20 : 6.48, FACADE_Z - 0.02, isDoor ? 1.48 : 1.24, isDoor ? 2.75 : 2.15, "+Z", colParota, colCantera, colGlass, { mullionsX: 1, mullionsY: 3 });
    }
    // Central recessed upper loggia windows (+Z facing at Z = 4.10)
    for (const wx of [-1.45, 1.45]) {
      addRecessedWindow(poolFrame, poolGlass, poolStone, wx, 6.25, 4.10, 1.65, 2.65, "+Z", colParota, colCantera, colGlass, { mullionsX: 1, mullionsY: 3 });
    }

    // Side elevations (-X and +X) ground & upper windows
    for (const wz of [-8.2, -5.0, -1.8, 1.4, 4.6, 7.6]) {
      addRecessedWindow(poolFrame, poolGlass, poolStone, -11.00, 2.08, wz, 1.42, 2.20, "-X", colParota, colCantera, colGlass);
      addRecessedWindow(poolFrame, poolGlass, poolStone, 11.00, 2.08, wz, 1.42, 2.20, "+X", colParota, colCantera, colGlass);
      addRecessedWindow(poolFrame, poolGlass, poolStone, -11.00, 6.45, wz, 1.38, 2.10, "-X", colParota, colCantera, colGlass);
      addRecessedWindow(poolFrame, poolGlass, poolStone, 11.00, 6.45, wz, 1.38, 2.10, "+X", colParota, colCantera, colGlass);
    }

    // Rear (-Z) elevation windows
    for (const wx of [-8.2, -4.6, -1.5, 1.5, 4.6, 8.2]) {
      addRecessedWindow(poolFrame, poolGlass, poolStone, wx, 2.08, -10.50, 1.52, 2.25, "-Z", colParota, colCantera, colGlass);
      addRecessedWindow(poolFrame, poolGlass, poolStone, wx, 6.42, -10.50, 1.42, 2.15, "-Z", colParota, colCantera, colGlass);
    }

    // Mirador tower tall vertical clerestory windows
    addRecessedWindow(poolFrame, poolGlass, poolStone, -7.6, 10.1, -3.40, 1.12, 1.65, "+Z", colParota, colCantera, colGlass, { mullionsX: 1, mullionsY: 2 });
    addRecessedWindow(poolFrame, poolGlass, poolStone, -10.40, 10.1, -6.2, 1.12, 1.65, "-X", colParota, colCantera, colGlass, { mullionsX: 1, mullionsY: 2 });
    addRecessedWindow(poolFrame, poolGlass, poolStone, -7.6, 10.1, -9.00, 1.12, 1.65, "-Z", colParota, colCantera, colGlass, { mullionsX: 1, mullionsY: 2 });

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (Stepped Moldings, Coping Caps, Warm-Amber Coves)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolStone = createPrimPool(grp, matCanteraRecinto, "corn_stone");
    const poolTerra = createPrimPool(grp, matTerracotta, "corn_terra");
    const poolOled = createPrimPool(grp, matWarmAmberOled, "corn_amber");

    const mbS = poolStone.get(4096);
    const mbT = poolTerra.get(2400);
    const mbO = poolOled.get(1200);

    // Mid-level stringcourse along +Z front wings (interrupted over entrance_main arch!)
    mbS.addCorniceProfile(-6.7, 4.46, FACADE_Z + 0.02, 8.8, 0.36, null, colCantera, { height: 0.34, groundY: BANQUETA_Y });
    mbS.addCorniceProfile(6.7, 4.46, FACADE_Z + 0.02, 8.8, 0.36, null, colCantera, { height: 0.34, groundY: BANQUETA_Y });

    // Full wrap-around classical stepped roofline cornice at Y = 8.65m
    mbS.addCorniceProfile(0, 8.62, -0.25, 22.0, 0.46, null, colCantera, {
      wrapRect: [22.1, 20.6],
      height: 0.48,
      groundY: BANQUETA_Y,
    });

    // Terracotta coping caps along all upper parapet walls
    mbT.addBox(-7.0, 9.22, FACADE_Z - 0.12, 8.2, 0.18, 0.46, colTerracotta, { groundY: 8.6 });
    mbT.addBox(7.0, 9.22, FACADE_Z - 0.12, 8.2, 0.18, 0.46, colTerracotta, { groundY: 8.6 });
    mbT.addBox(0, 9.22, -10.50, 22.2, 0.18, 0.46, colTerracotta, { groundY: 8.6 });
    mbT.addBox(-11.0, 9.22, -0.25, 0.46, 0.18, 20.8, colTerracotta, { groundY: 8.6 });
    mbT.addBox(11.0, 9.22, -0.25, 0.46, 0.18, 20.8, colTerracotta, { groundY: 8.6 });

    // Stepped decorative parapet crestings over front wings
    for (const wx of [-7.0, 7.0]) {
      mbS.addBox(wx, 9.48, FACADE_Z - 0.12, 4.2, 0.36, 0.38, colSand, { groundY: 9.2 });
      mbT.addBox(wx, 9.72, FACADE_Z - 0.12, 2.4, 0.18, 0.44, colTerracottaLight, { groundY: 9.4 });
    }

    // Mirador tower stepped cornice & terracotta cap
    mbS.addCorniceProfile(-7.6, 11.24, -6.2, 5.6, 0.34, null, colCantera, {
      wrapRect: [5.65, 5.65],
      height: 0.36,
      groundY: 8.6,
    });
    mbT.addBox(-7.6, 11.66, -6.2, 5.95, 0.14, 5.95, colTerracotta, { groundY: 11.2 });

    // Warm-amber night-ready architectural OLED cove strips tucked beneath cornices
    mbO.addBox(-6.7, 4.44, FACADE_Z + 0.18, 8.2, 0.05, 0.08, colAmber, { groundY: 4.4 });
    mbO.addBox(6.7, 4.44, FACADE_Z + 0.18, 8.2, 0.05, 0.08, colAmber, { groundY: 4.4 });
    mbO.addBox(-7.0, 8.58, FACADE_Z + 0.24, 7.6, 0.06, 0.08, colGoldOchre, { groundY: 8.5 });
    mbO.addBox(7.0, 8.58, FACADE_Z + 0.24, 7.6, 0.06, 0.08, colGoldOchre, { groundY: 8.5 });
    mbO.addBox(0, 8.58, -10.74, 20.6, 0.06, 0.08, colGoldOchre, { groundY: 8.5 });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (Teja de Barro, Azotea, Skylight, Tinaco, Solar, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolTerra = createPrimPool(grp, matTerracotta, "roof_terra");
    const poolStone = createPrimPool(grp, matCanteraRecinto, "roof_stone");
    const poolIron = createPrimPool(grp, matWroughtIron, "roof_iron");
    const poolGlass = createPrimPool(grp, matWarmGlass, "roof_glass");
    const poolOled = createPrimPool(grp, matWarmAmberOled, "roof_amber");

    const mbT = poolTerra.get(6000);
    const mbS = poolStone.get(2048);
    const mbI = poolIron.get(2048);
    const mbG = poolGlass.get(1024);
    const mbO = poolOled.get(600);

    // Elastomeric terracotta-toned flat azotea deck
    mbT.addBox(0, 8.74, -0.25, 21.4, 0.14, 19.9, colOchre, { groundY: 8.6 });

    // Authentic Guadalajara terracotta barrel-tile pitched roofs over both front wings
    mbT.addPitchedTileRoof(-7.0, 8.82, 5.4, 7.2, 1.35, 8.2, colTerracotta, {
      overhang: 0.35,
      tilePitch: 0.42,
      maxCourses: 22,
      groundY: 8.8,
    });
    mbT.addPitchedTileRoof(7.0, 8.82, 5.4, 7.2, 1.35, 8.2, colTerracotta, {
      overhang: 0.35,
      tilePitch: 0.42,
      maxCourses: 22,
      groundY: 8.8,
    });

    // Pyramid amber glass skylight crowning the vestibule atrium
    mbS.addBox(0, 8.95, 1.2, 3.6, 0.32, 4.2, colCantera, { groundY: 8.8 });
    mbG.addLathe(0, 9.11, 1.2, [[2.05, 0], [1.15, 0.56], [0.0, 1.05]], 4, colAmber, {
      phase: Math.PI * 0.25,
      groundY: 9.1,
    });

    // Subtle glowing warm-amber cupola lantern cap on top of the Barragan mirador tower
    mbS.addBox(-7.6, 11.78, -6.2, 2.2, 0.22, 2.2, colCantera, { groundY: 11.6 });
    mbO.addBox(-7.6, 11.88, -6.2, 1.65, 0.16, 1.65, colAmber, { groundY: 11.6 });

    // Tilted solar water heater array (warm bronze/dark frame, zero blue)
    addParametricPatch(
      poolIron,
      14,
      6,
      (u, v) => [2.2 + u * 5.2, 8.92 + 0.52 * (1.0 - v), -4.2 + v * 2.4],
      (u) => (Math.floor(u * 14) % 2 === 0 ? colParota : colRecinto),
      { groundY: 8.8, uvScaleU: 7, uvScaleV: 3 }
    );

    // Screened HVAC enclosure
    mbS.addBox(6.8, 9.32, -6.8, 2.4, 1.02, 1.8, colSand, { groundY: 8.8 });
    mbI.addRing(6.8, 9.84, -6.8, 0.28, 0.56, 0.06, 14, colRecinto, { groundY: 9.8 });

    // Raised tinaco on dark steel stand
    mbI.addBox(3.8, 9.08, -7.8, 1.25, 0.52, 1.25, colRecinto, { groundY: 8.8 });
    mbS.addLathe(
      3.8,
      9.34,
      -7.8,
      [
        [0.54, 0.0],
        [0.58, 0.42],
        [0.54, 0.78],
        [0.58, 1.06],
        [0.24, 1.38],
        [0.0, 1.44],
      ],
      16,
      colRecintoSoft,
      { groundY: 9.3 }
    );

    // Sculpted Barragan masonry chimney stack on +X rear terrace
    mbT.addBox(8.8, 9.65, -2.4, 1.05, 1.75, 1.05, colTerracotta, { groundY: 8.8 });
    mbS.addBox(8.8, 10.60, -2.4, 1.28, 0.18, 1.28, colCantera, { groundY: 10.5 });

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (Strictly off-asphalt on banqueta & planters!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolStone = createPrimPool(grp, matCanteraRecinto, "prop_stone");
    const poolTerra = createPrimPool(grp, matTerracotta, "prop_terra");
    const poolIron = createPrimPool(grp, matWroughtIron, "prop_iron");
    const poolOled = createPrimPool(grp, matWarmAmberOled, "prop_amber");
    const poolBot = createPrimPool(grp, matBotanical, "prop_trees");

    // 6 Off-Asphalt Tree Wells along the 0.16m banqueta (strictly clear of X=0 entrance_main & driveway apron!)
    const treeWells = [
      [-6.2, 12.25],
      [6.2, 12.25],
      [11.4, 12.25],
      [-12.1, -6.5],
      [12.1, -6.5],
      [8.5, -13.1],
    ];
    for (let i = 0; i < treeWells.length; i++) {
      const [tx, tz] = treeWells[i];
      poolStone.get(512).addRing(tx, BANQUETA_Y, tz, 0.62, 0.90, 0.22, 16, colCantera, { groundY: BANQUETA_Y });
      poolIron.get(512).addRing(tx, BANQUETA_Y + 0.01, tz, 0.26, 0.61, 0.02, 16, colRecinto, { groundY: BANQUETA_Y });

      const foliageCol = i % 3 === 0 ? colJade : i % 3 === 1 ? colFoliageWarm : colGoldOchre;
      poolBot.get(5000).addTreeCluster(
        tx,
        BANQUETA_Y,
        tz,
        2,
        0.72,
        6.2 + (i % 3) * 0.75,
        colParota,
        foliageCol,
        {
          seed: 10500 + i * 71,
          trunkSegs: 8,
          canopyLatSegs: 8,
          canopyLonSegs: 10,
          groundY: BANQUETA_Y,
        }
      );
    }

    // Classic Colonia Americana warm-amber lantern streetlamps along Calle Jose Guadalupe Zuno banqueta
    for (const lx of [-10.8, -3.5, 3.5, 10.2]) {
      addLanternLamp(poolIron, poolOled, lx, BANQUETA_Y, 13.05, 4.15, colRecinto, colAmber);
    }

    // Bronze/basalt bollards protecting the forecourt entry axis & front corners
    const bollardPts = [
      [-3.1, 13.05],
      [-1.95, 13.05],
      [1.95, 13.05],
      [3.1, 13.05],
      [-8.4, 13.05],
      [8.4, 13.05],
    ];
    for (const [bx, bz] of bollardPts) {
      poolStone.get(400).addLathe(
        bx,
        BANQUETA_Y,
        bz,
        [
          [0.14, 0.0],
          [0.14, 0.16],
          [0.11, 0.24],
          [0.10, 0.78],
          [0.12, 0.84],
          [0.08, 0.94],
          [0.0, 0.98],
        ],
        12,
        colRecinto,
        { groundY: BANQUETA_Y }
      );
      poolOled.get(120).addRing(bx, BANQUETA_Y + 0.72, bz, 0.10, 0.112, 0.05, 12, colAmber, { groundY: BANQUETA_Y });
    }

    // Sculpted terracotta planter urns with agave rosettes flanking entrance_main
    addPlanterUrnAgave(poolTerra, poolBot, -2.85, BANQUETA_Y, 10.82, 1.08, colTerracottaLight, colJade);
    addPlanterUrnAgave(poolTerra, poolBot, 2.85, BANQUETA_Y, 10.82, 1.08, colTerracottaLight, colJade);
    addPlanterUrnAgave(poolTerra, poolBot, -9.2, BANQUETA_Y, 11.4, 0.92, colTerracotta, colFoliageWarm);
    addPlanterUrnAgave(poolTerra, poolBot, 9.2, BANQUETA_Y, 11.4, 0.92, colTerracotta, colFoliageWarm);

    // Classic parota-and-iron sidewalk benches overlooking the street
    for (const bx of [-4.6, 4.6]) {
      const mbI = poolIron.get(800);
      const mbT = poolTerra.get(600);
      for (const side of [-0.68, 0.68]) {
        mbI.addBox(bx + side, BANQUETA_Y + 0.24, 11.72, 0.08, 0.48, 0.56, colRecinto, { groundY: BANQUETA_Y });
        mbI.addBox(bx + side, BANQUETA_Y + 0.64, 11.50, 0.08, 0.44, 0.08, colRecinto, { groundY: BANQUETA_Y });
      }
      for (let s = 0; s < 4; s++) {
        mbT.addBox(bx, BANQUETA_Y + 0.48, 11.52 + s * 0.13, 1.56, 0.05, 0.09, colParota, { groundY: BANQUETA_Y });
      }
      for (let s = 0; s < 2; s++) {
        mbT.addBox(bx, BANQUETA_Y + 0.68 + s * 0.16, 11.46, 1.56, 0.10, 0.05, colParota, { groundY: BANQUETA_Y });
      }
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // Build Root Node & Child Order
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const partNames = entry.requiredParts.filter((p) => p !== rootName);
  if (!partNames.includes("entrance_main")) {
    partNames.push("entrance_main");
  }

  const orderedChildren = partNames.map((partName) => {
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
    parts: [rootName, ...partNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: FACADE_Z,
        widthM: Number((ENTRANCE_HW * 2).toFixed(2)),
        heightM: Number((ENTRANCE_TOP - BANQUETA_Y).toFixed(2)),
        hollowDepthM: Number((FACADE_Z - VESTIBULE_BACK_Z).toFixed(2)),
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL105();
