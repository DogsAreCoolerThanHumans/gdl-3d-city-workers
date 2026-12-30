#!/usr/bin/env node
/**
 * Wave-8 Props Shard Builder: P48
 * Kit Fachadas Comerciales Cortinas Metalicas y Toldos (Guadalajara)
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
const SHARD_ID = "P48";
const BUILDER_NAME = "build_P48.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? raw.entries ?? []);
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
 * Add a corrugated rolling metal shutter (cortina metalica) with sinusoidal slats,
 * side U-channel guides, bottom T-bar, and overhead cylindrical drum housing.
 */
function addCortinaMetalica(pools, cx, yBottom, zFace, width, height, opts = {}) {
  const { shutterPool, ironPool, brassPool } = pools;
  const openRatio = clamp(opts.openRatio ?? 0.0, 0.0, 0.78);
  const shutterH = height * (1.0 - openRatio);
  const shutterY0 = yBottom + height - shutterH;
  const slatAmp = opts.slatAmp ?? 0.026;
  const slatFreq = opts.slatFreq ?? 11.0; // slats per meter
  const col = opts.color ?? hexToLinear("#8B867F");
  const darkCol = shadeColor(col, 0.72);
  const guideW = 0.075;
  const guideD = 0.11;
  const drumR = opts.drumRadius ?? 0.22;
  const yaw = opts.yaw ?? 0.0;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, ly, zFace - lx * sy + lz * cy];

  // Side U-channel tracks (full opening height)
  for (const sgn of [-1, 1]) {
    const gx = sgn * (width * 0.5 + guideW * 0.45);
    const pBack = xf(gx, yBottom + height * 0.5, -guideD * 0.4);
    const pFront = xf(gx + sgn * 0.015, yBottom + height * 0.5, guideD * 0.35);
    const pIn = xf(gx - sgn * 0.032, yBottom + height * 0.5, guideD * 0.35);
    ironPool.get(36).addBox(pBack[0], pBack[1], pBack[2], guideW, height, 0.035, opts.guideCol ?? hexToLinear("#4A4845"), { yaw });
    ironPool.get(36).addBox(pFront[0], pFront[1], pFront[2], 0.025, height, guideD, opts.guideCol ?? hexToLinear("#4A4845"), { yaw });
    ironPool.get(36).addBox(pIn[0], pIn[1], pIn[2], 0.022, height, guideD * 0.65, shadeColor(opts.guideCol ?? hexToLinear("#4A4845"), 1.15), { yaw });
  }

  // Corrugated shutter curtain sheet (horizontal slats sculpted with sinusoidal Z)
  const nu = clamp(Math.round(opts.nu ?? width * 4), 10, 28);
  const nv = clamp(Math.round(shutterH * slatFreq * 2), 12, 48);
  addParametricPatch(
    shutterPool,
    nu,
    nv,
    (u, v) => {
      const lx = (u - 0.5) * width;
      const ly = shutterY0 + v * shutterH;
      const wave = Math.sin(v * shutterH * slatFreq * TAU);
      const micro = 0.006 * Math.cos(u * width * 3.0 * TAU);
      const lz = slatAmp * wave + micro;
      return xf(lx, ly, lz);
    },
    (u, v) => {
      const w = 0.5 + 0.5 * Math.sin(v * shutterH * slatFreq * TAU);
      const stripe = opts.stripeBand && (v > 0.14 && v < 0.24) ? 1.15 : 1.0;
      const slatShade = (0.76 + 0.28 * w) * stripe;
      return shadeColor(opts.stripeColor && v > 0.14 && v < 0.24 ? opts.stripeColor : col, slatShade);
    },
    { uvScaleU: width * 0.5, uvScaleV: shutterH * 0.5, aoStrength: 0.28 }
  );

  // Back face of shutter slightly offset so hollow/open views read solid
  addParametricPatch(
    shutterPool,
    Math.max(8, Math.round(nu * 0.5)),
    Math.max(8, Math.round(nv * 0.5)),
    (u, v) => {
      const lx = (u - 0.5) * width;
      const ly = shutterY0 + v * shutterH;
      const lz = -0.022 + 0.014 * Math.sin(v * shutterH * slatFreq * TAU);
      return xf(lx, ly, lz);
    },
    () => darkCol,
    { flip: true, aoStrength: 0.35 }
  );

  // Horizontal reinforcement rib bars on shutter
  const nRibs = Math.max(2, Math.round(shutterH / 0.85));
  for (let i = 1; i < nRibs; i++) {
    const ry = shutterY0 + (i / nRibs) * shutterH;
    const rp = xf(0, ry, slatAmp + 0.012);
    ironPool.get(24).addBox(rp[0], rp[1], rp[2], width + 0.02, 0.032, 0.022, shadeColor(col, 0.78), { yaw });
  }

  // Bottom T-bar & handle grips
  const tb = xf(0, shutterY0 + 0.04, 0.01);
  ironPool.get(24).addBox(tb[0], tb[1], tb[2], width + 0.06, 0.085, 0.085, hexToLinear("#4A4845"), { yaw });
  for (const sgn of [-0.3, 0.3]) {
    const hp = xf(width * sgn, shutterY0 + 0.14, slatAmp + 0.032);
    brassPool.get(24).addBox(hp[0], hp[1], hp[2], 0.14, 0.032, 0.035, hexToLinear("#C28E4C"), { yaw });
  }

  // Overhead cylindrical drum box hood (cajon de cortina)
  if (opts.withDrum !== false) {
    const drumY = yBottom + height + drumR * 0.65;
    const drumW = width + guideW * 2.2;
    const hoodP = xf(0, drumY + drumR * 0.15, 0.08);
    ironPool.get(24).addBox(hoodP[0], hoodP[1], hoodP[2], drumW, drumR * 1.9, drumR * 1.85, opts.drumCol ?? hexToLinear("#4A4845"), { yaw });
    const frontLip = xf(0, drumY - drumR * 0.75, drumR * 0.92);
    ironPool.get(24).addBox(frontLip[0], frontLip[1], frontLip[2], drumW + 0.04, 0.045, 0.06, hexToLinear("#383633"), { yaw });
    // Rolled shutter cylinder visible inside underside of hood
    const rollN = 16;
    const rx0 = -width * 0.48;
    const rx1 = width * 0.48;
    const rollR = drumR * 0.66;
    for (let i = 0; i < rollN; i++) {
      const a0 = (i / rollN) * TAU;
      const a1 = ((i + 1) / rollN) * TAU;
      const p0 = xf(rx0, drumY - 0.03 + Math.sin(a0) * rollR, 0.06 + Math.cos(a0) * rollR);
      const p1 = xf(rx1, drumY - 0.03 + Math.sin(a0) * rollR, 0.06 + Math.cos(a0) * rollR);
      const p2 = xf(rx1, drumY - 0.03 + Math.sin(a1) * rollR, 0.06 + Math.cos(a1) * rollR);
      const p3 = xf(rx0, drumY - 0.03 + Math.sin(a1) * rollR, 0.06 + Math.cos(a1) * rollR);
      shutterPool.get(4).addFlatQuad(p0, p1, p2, p3, shadeColor(col, 0.78 + 0.16 * Math.sin(a0)));
    }
    // End flange brackets
    for (const sgn of [-1, 1]) {
      const ep = xf(sgn * (drumW * 0.5 + 0.015), drumY + drumR * 0.12, 0.08);
      brassPool.get(24).addBox(ep[0], ep[1], ep[2], 0.035, drumR * 2.0, drumR * 1.95, hexToLinear("#5F5B56"), { yaw });
    }
  }
}

/**
 * Add a curved/sloped striped commercial awning (toldo) with scalloped valance skirt
 * and articulated steel support arms.
 */
function addToldoAwning(pools, cx, yMount, zWall, width, projection, dropH, opts = {}) {
  const { canvasPool, ironPool, brassPool } = pools;
  const colA = opts.colA ?? hexToLinear("#B86B43");
  const colB = opts.colB ?? hexToLinear("#F2EFE9");
  const style = opts.style ?? "sloped"; // "sloped" | "bullnose" | "dome"
  const stripes = opts.stripes ?? 9;
  const yaw = opts.yaw ?? 0.0;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, ly, zWall - lx * sy + lz * cy];

  const nu = clamp(stripes * 3, 18, 36);
  const nv = 12;

  const evalCurve = (v) => {
    if (style === "bullnose") {
      // Flat top transitioning into curved nose
      if (v < 0.45) {
        const t = v / 0.45;
        return [t * projection * 0.62, -t * dropH * 0.18];
      }
      const t = (v - 0.45) / 0.55;
      const ang = t * (Math.PI * 0.5);
      return [
        projection * 0.62 + Math.sin(ang) * projection * 0.38,
        -dropH * 0.18 - (1.0 - Math.cos(ang)) * dropH * 0.82,
      ];
    }
    if (style === "dome") {
      const ang = v * (Math.PI * 0.5);
      return [
        Math.sin(ang) * projection,
        -(1.0 - Math.cos(ang)) * dropH,
      ];
    }
    // Retractable sloped awning with slight fabric sag between arms
    return [v * projection, -v * dropH];
  };

  // Top fabric surface
  addParametricPatch(
    canvasPool,
    nu,
    nv,
    (u, v) => {
      const lx = (u - 0.5) * width;
      const [lz, ly] = evalCurve(v);
      const sag = style === "sloped" ? -0.025 * Math.sin(u * Math.PI * 2) * Math.sin(v * Math.PI) : 0.0;
      const rib = 0.008 * Math.sin(u * stripes * Math.PI);
      return xf(lx, yMount + ly + sag + rib, lz);
    },
    (u) => {
      const idx = Math.floor(u * stripes);
      return idx % 2 === 0 ? colA : colB;
    },
    { uvScaleU: width * 0.5, uvScaleV: projection * 0.5, aoStrength: 0.22 }
  );

  // Scalloped hanging valance skirt along front lip
  const [lipZ, lipY] = evalCurve(1.0);
  const valanceH = opts.valanceH ?? 0.24;
  const valNu = stripes * 4;
  const valNv = 4;
  addParametricPatch(
    canvasPool,
    valNu,
    valNv,
    (u, v) => {
      const lx = (u - 0.5) * width;
      const scallop = Math.abs(Math.sin(u * stripes * Math.PI));
      const hHere = valanceH * (0.62 + 0.38 * scallop);
      const ly = yMount + lipY - v * hHere;
      const lz = lipZ + 0.012 * Math.sin(v * Math.PI);
      return xf(lx, ly, lz);
    },
    (u, v) => {
      if (v > 0.86) return shadeColor(colA, 0.72); // stitched binding edge
      const idx = Math.floor(u * stripes);
      return idx % 2 === 0 ? colA : colB;
    },
    { aoStrength: 0.28 }
  );

  // Side fabric triangle/wing gussets on fixed bullnose/dome awnings
  if (style === "bullnose" || style === "dome") {
    for (const sgn of [-1, 1]) {
      const sx = sgn * (width * 0.5);
      for (let k = 0; k < nv; k++) {
        const v0 = k / nv;
        const v1 = (k + 1) / nv;
        const [z0, y0] = evalCurve(v0);
        const [z1, y1] = evalCurve(v1);
        const pRoot = xf(sx, yMount + lipY, 0.0);
        const pA = xf(sx, yMount + y0, z0);
        const pB = xf(sx, yMount + y1, z1);
        if (sgn > 0) {
          canvasPool.get(3).addFlatQuad(pRoot, pB, pA, pA, shadeColor(colA, 0.88));
        } else {
          canvasPool.get(3).addFlatQuad(pRoot, pA, pB, pB, shadeColor(colA, 0.88));
        }
      }
    }
  }

  // Wall-mount aluminum cassette / header rail
  const hdrP = xf(0, yMount + 0.04, 0.06);
  ironPool.get(24).addBox(hdrP[0], hdrP[1], hdrP[2], width + 0.14, 0.11, 0.14, hexToLinear("#4A4845"), { yaw });

  // Front roller tube bar
  const rollL = xf(-width * 0.52, yMount + lipY, lipZ - 0.03);
  const rollR = xf(width * 0.52, yMount + lipY, lipZ - 0.03);
  ironPool.get(48).addTube([rollL, rollR], 0.032, 8, hexToLinear("#5C5954"));

  // Articulated folding steel support arms (for sloped) or curved ribs (for bullnose/dome)
  const nArms = opts.arms ?? Math.max(2, Math.round(width / 2.6) + 1);
  for (let i = 0; i < nArms; i++) {
    const ax = nArms === 1 ? 0 : ((i / (nArms - 1)) - 0.5) * (width * 0.84);
    if (style === "sloped") {
      const pWall = xf(ax, yMount - 0.08, 0.06);
      const pElbow = xf(ax + (i % 2 === 0 ? 0.18 : -0.18), yMount + lipY * 0.55 - 0.08, lipZ * 0.54);
      const pFront = xf(ax, yMount + lipY - 0.02, lipZ - 0.03);
      ironPool.get(64).addTube([pWall, pElbow, pFront], 0.028, 7, hexToLinear("#4A4845"));
      brassPool.get(18).addSphere(pElbow[0], pElbow[1], pElbow[2], 0.045, 0.045, 0.045, 5, 6, hexToLinear("#C28E4C"));
    } else {
      const pts = [];
      for (let k = 0; k <= 8; k++) {
        const [rz, ry] = evalCurve(k / 8);
        pts.push(xf(ax, yMount + ry - 0.02, rz - 0.02));
      }
      ironPool.get(96).addTube(pts, 0.022, 6, hexToLinear("#4A4845"));
    }
  }
}

/**
 * Add a wrought-iron Juliet balcony railing in front of an upper window.
 */
function addJulietBalcony(ironPool, brassPool, cx, yBase, zWall, width, height = 0.92, depth = 0.34, yaw = 0.0) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, ly, zWall - lx * sy + lz * cy];
  const ironCol = hexToLinear("#3B3936");
  const brassCol = hexToLinear("#C28E4C");

  // Floor slab
  const slab = xf(0, yBase, depth * 0.5);
  ironPool.get(24).addBox(slab[0], slab[1], slab[2], width + 0.12, 0.06, depth + 0.04, shadeColor(ironCol, 1.15), { yaw });
  // Top & bottom rails (front + sides)
  for (const ry of [yBase + 0.12, yBase + height]) {
    const pFL = xf(-width * 0.5, ry, depth);
    const pFR = xf(width * 0.5, ry, depth);
    const pBL = xf(-width * 0.5, ry, 0.0);
    const pBR = xf(width * 0.5, ry, 0.0);
    ironPool.get(64).addTube([pBL, pFL, pFR, pBR], ry > yBase + 0.5 ? 0.026 : 0.018, 6, ironCol);
  }
  // Vertical pickets with tiny brass collars
  const nBars = Math.max(5, Math.round(width / 0.14));
  for (let i = 0; i <= nBars; i++) {
    const bx = ((i / nBars) - 0.5) * width;
    const pB = xf(bx, yBase + 0.08, depth);
    const pT = xf(bx, yBase + height, depth);
    ironPool.get(32).addTube([pB, pT], 0.012, 5, ironCol);
    if (i % 2 === 0) {
      const m = xf(bx, yBase + height * 0.5, depth);
      brassPool.get(16).addSphere(m[0], m[1], m[2], 0.024, 0.036, 0.024, 4, 6, brassCol);
    }
  }
}

/**
 * Add a commercial gooseneck sign lamp with curved tube arm and flared enamel reflector.
 */
function addGooseneckLamp(pools, x, yMount, zWall, reachZ = 0.62, yaw = 0.0) {
  const { ironPool, brassPool, amberPool } = pools;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [x + lx * cy + lz * sy, ly, zWall - lx * sy + lz * cy];

  const baseP = xf(0, yMount, 0.03);
  ironPool.get(24).addBox(baseP[0], baseP[1], baseP[2], 0.12, 0.12, 0.05, hexToLinear("#4A4845"), { yaw });

  const pts = [
    xf(0, yMount, 0.04),
    xf(0, yMount + 0.16, reachZ * 0.35),
    xf(0, yMount + 0.24, reachZ * 0.72),
    xf(0, yMount + 0.10, reachZ * 0.96),
    xf(0, yMount - 0.04, reachZ),
  ];
  ironPool.get(64).addTube(pts, 0.016, 6, hexToLinear("#3B3936"));

  const shadeP = xf(0, yMount - 0.15, reachZ);
  brassPool.get(96).addLathe(
    shadeP[0],
    shadeP[1],
    shadeP[2],
    [
      [0.02, 0.13],
      [0.05, 0.11],
      [0.10, 0.05],
      [0.18, 0.00],
      [0.17, -0.01],
      [0.09, 0.04],
      [0.02, 0.10],
    ],
    12,
    hexToLinear("#2D6A4F")
  );
  amberPool.get(40).addSphere(shadeP[0], shadeP[1] + 0.035, shadeP[2], 0.045, 0.045, 0.045, 5, 8, hexToLinear("#FFB74D"));
}

function buildP48() {
  const entry = loadQueueEntry(SHARD_ID);
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${SHARD_ID}_Root`;
  const palette = entry.paletteHexes;
  const colCream = hexToLinear(palette[0]);      // #E8DEC8
  const colSand = hexToLinear(palette[1]);       // #D6C5AA
  const colTerra = hexToLinear(palette[2]);      // #B86B43
  const colOffWhite = hexToLinear(palette[3]);   // #F2EFE9
  const colCharcoal = hexToLinear(palette[4]);   // #4A4845
  const colForest = hexToLinear(palette[5]);     // #2D6A4F
  const colAccent = hexToLinear(entry.uiAccentHex); // #FF6B00
  const colAmber = hexToLinear("#FFB74D");
  const colOchre = hexToLinear("#D8914E");
  const colConcrete = hexToLinear("#CFC6B8");
  const colShutter = hexToLinear("#8E8880");
  const colShutterWarm = hexToLinear("#A79885");
  const colBrass = hexToLinear("#C28E4C");
  const colCedar = hexToLinear("#7A4E32");
  const colGlass = hexToLinear("#4E453B", 0.90);

  const builder = new GltfSceneBuilder(`GDL_${SHARD_ID}_Kit_Fachadas`);

  // Materials (strictly warm Zero-Blue OLED palette)
  const matCantera = builder.addMaterial("Cantera_Cream", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const matConcrete = builder.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.0 });
  const matTerra = builder.addMaterial("Terracotta_Brick", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const matCanvas = builder.addMaterial("Awning_Canvas", { roughnessFactor: 0.90, metallicFactor: 0.0, doubleSided: true });
  const matShutter = builder.addMaterial("Shutter_Steel", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const matIron = builder.addMaterial("Dark_Iron", { roughnessFactor: 0.38, metallicFactor: 0.82 });
  const matBrass = builder.addMaterial("Brass_Bronze", { roughnessFactor: 0.32, metallicFactor: 0.88 });
  const matForest = builder.addMaterial("Forest_Enamel", { roughnessFactor: 0.48, metallicFactor: 0.18 });
  const matGlass = builder.addMaterial("Storefront_Glass", { roughnessFactor: 0.08, metallicFactor: 0.12 });
  const matTimber = builder.addMaterial("Timber_Cedro", { roughnessFactor: 0.70, metallicFactor: 0.0 });
  const matAmber = builder.addMaterial("Warm_Amber_Emissive", {
    roughnessFactor: 0.25,
    metallicFactor: 0.05,
    emissiveFactor: [0.95, 0.46, 0.10],
  });

  const makePools = (grp, prefix) => ({
    canteraPool: createPrimPool(grp, matCantera, `${prefix}_cantera`),
    concretePool: createPrimPool(grp, matConcrete, `${prefix}_concrete`),
    terraPool: createPrimPool(grp, matTerra, `${prefix}_terra`),
    canvasPool: createPrimPool(grp, matCanvas, `${prefix}_canvas`),
    shutterPool: createPrimPool(grp, matShutter, `${prefix}_shutter`),
    ironPool: createPrimPool(grp, matIron, `${prefix}_iron`),
    brassPool: createPrimPool(grp, matBrass, `${prefix}_brass`),
    forestPool: createPrimPool(grp, matForest, `${prefix}_forest`),
    glassPool: createPrimPool(grp, matGlass, `${prefix}_glass`),
    timberPool: createPrimPool(grp, matTimber, `${prefix}_timber`),
    amberPool: createPrimPool(grp, matAmber, `${prefix}_amber`),
  });

  const childNodeIndices = [];
  const GROUND_Y = 0.16;

  // =========================================================================
  // 1. Module_F_Curb_Or_Base_Plinth (0.16m raised banqueta & grid plinths)
  // =========================================================================
  {
    const grp = builder.createMeshGroup("Module_F_Curb_Or_Base_Plinth");
    const p = makePools(grp, "modF");

    // Rear main commercial sidewalk platform (X: -12.8..12.8, Z: -5.8..-0.2, H: 0.16m)
    const slabD = 5.6;
    const slabZ = -3.0;
    p.concretePool.get(24).addBox(0, 0.08, slabZ, 25.6, 0.16, slabD, colConcrete, { uvScale: 0.25 });

    // Beveled front curb apron along Z = -0.2
    const nCurbSegs = 16;
    const segW = 25.6 / nCurbSegs;
    for (let i = 0; i < nCurbSegs; i++) {
      const cx = -12.8 + (i + 0.5) * segW;
      p.concretePool.get(24).addBox(cx, 0.075, -0.14, segW - 0.03, 0.15, 0.14, shadeColor(colConcrete, 0.92 + (i % 2) * 0.05));
      p.concretePool.get(24).addBox(cx, 0.145, -0.16, segW - 0.03, 0.03, 0.12, shadeColor(colSand, 0.94));
    }

    // Sidewalk expansion joints & recessed tile strips
    for (let x = -11.2; x <= 11.2; x += 3.2) {
      p.ironPool.get(24).addBox(x, 0.161, slabZ, 0.025, 0.008, slabD - 0.2, shadeColor(colCharcoal, 1.1));
    }

    // Yellow/warm-ochre tactile paving strip near front curb edge (accessibility)
    for (let tx = -12.0; tx <= 12.0; tx += 0.6) {
      const isCorner = Math.abs(tx) < 1.2 || tx > 9.6;
      if (!isCorner) continue;
      p.terraPool.get(24).addBox(tx, 0.164, -0.58, 0.54, 0.012, 0.42, colOchre);
      for (let d = -1; d <= 1; d++) {
        for (let r = -1; r <= 1; r++) {
          p.terraPool.get(24).addCylinder(tx + d * 0.14, 0.169, -0.58 + r * 0.11, 0.028, 0.022, 0.014, 6, shadeColor(colOchre, 1.08));
        }
      }
    }

    // Three detached front showcase plinth pads (Y: 0.0..0.16m, Z: 1.6..5.6)
    const pads = [
      { cx: -7.8, cz: 3.6, w: 8.8, d: 4.0 }, // Under Module_C
      { cx: 0.4, cz: 3.6, w: 5.8, d: 4.0 },  // Under Module_E
      { cx: 8.2, cz: 3.6, w: 8.2, d: 4.0 },  // Under Module_D
    ];
    for (const pad of pads) {
      p.concretePool.get(24).addBox(pad.cx, 0.075, pad.cz, pad.w, 0.15, pad.d, colConcrete);
      p.canteraPool.get(24).addBox(pad.cx, 0.155, pad.cz, pad.w + 0.06, 0.02, pad.d + 0.06, shadeColor(colCream, 0.96));
      // Subtle brass corner survey markers on each kit plinth
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          p.brassPool.get(24).addBox(pad.cx + sx * (pad.w * 0.5 - 0.12), 0.168, pad.cz + sz * (pad.d * 0.5 - 0.12), 0.18, 0.014, 0.18, colBrass);
        }
      }
      // Front drainage grate strip inset
      const grateZ = pad.cz + pad.d * 0.5 - 0.28;
      for (let gx = -pad.w * 0.36; gx <= pad.w * 0.36; gx += 0.14) {
        p.ironPool.get(24).addBox(pad.cx + gx, 0.164, grateZ, 0.055, 0.01, 0.22, colCharcoal);
      }
    }

    // Subtle ground reference grid base rail strips tying the layout cleanly at Y=0.0
    p.concretePool.get(24).addBox(0, 0.01, 0.65, 25.4, 0.02, 0.12, shadeColor(colCharcoal, 1.35));
    for (let gx = -12.0; gx <= 12.0; gx += 4.0) {
      p.brassPool.get(24).addBox(gx, 0.022, 0.65, 0.22, 0.012, 0.22, colBrass);
    }

    childNodeIndices.push(builder.addNode({ name: "Module_F_Curb_Or_Base_Plinth", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Module_A_Primary_Asset (Double-bay Storefront + Cortinas Metalicas)
  //    X: -12.2 .. -0.6 (center -6.4, width 11.6m), Z: -4.8 .. -1.8, Y: 0.16 .. 6.14m
  // =========================================================================
  {
    const grp = builder.createMeshGroup("Module_A_Primary_Asset");
    const p = makePools(grp, "modA");

    const cx = -6.4;
    const zBack = -4.8;
    const zFront = -1.8;
    const w = 11.6;
    const d = zFront - zBack; // 3.0m
    const h = 5.42; // top of cornice ~ 5.58, parapet cap ~ 6.12m
    const y0 = GROUND_Y;

    // Back solid shell & side walls
    p.canteraPool.get(24).addBox(cx, y0 + h * 0.5, zBack + 0.18, w, h, 0.36, colCream);
    p.canteraPool.get(24).addBox(cx - w * 0.5 + 0.22, y0 + h * 0.5, (zBack + zFront) * 0.5, 0.44, h, d, colSand);
    p.canteraPool.get(24).addBox(cx + w * 0.5 - 0.22, y0 + h * 0.5, (zBack + zFront) * 0.5, 0.44, h, d, colSand);
    // Mid floor & roof slabs
    p.concretePool.get(24).addBox(cx, y0 + 3.22, (zBack + zFront) * 0.5, w - 0.2, 0.24, d - 0.1, colConcrete);
    p.concretePool.get(24).addBox(cx, y0 + h - 0.12, (zBack + zFront) * 0.5, w - 0.1, 0.24, d, shadeColor(colTerra, 0.86));

    // Upper front wall facade with two window recesses
    p.canteraPool.get(24).addBox(cx, y0 + 4.35, zFront - 0.18, w, 2.15, 0.36, colCream);
    // Terracotta accent frieze band between ground and mezzanine
    p.terraPool.get(24).addBox(cx, y0 + 3.28, zFront - 0.02, w + 0.08, 0.32, 0.42, colTerra);

    // Three classical fluted stone pilasters framing two wide commercial bays
    const pilasterXs = [cx - 5.45, cx - 0.05, cx + 5.45];
    for (const px of pilasterXs) {
      // Base plinth
      p.sandPool = p.canteraPool;
      p.canteraPool.get(24).addBox(px, y0 + 0.32, zFront - 0.02, 0.88, 0.64, 0.52, shadeColor(colSand, 0.90));
      p.canteraPool.get(24).addBox(px, y0 + 0.68, zFront + 0.02, 0.94, 0.12, 0.58, shadeColor(colCream, 1.04));
      // Shaft
      p.canteraPool.get(24).addBox(px, y0 + 2.95, zFront - 0.02, 0.72, 4.46, 0.44, colOffWhite);
      // Fluted vertical half-rounds on pilaster front
      for (const fx of [-0.20, 0.0, 0.20]) {
        p.canteraPool.get(64).addCylinder(px + fx, y0 + 0.76, zFront + 0.20, 0.055, 0.055, 4.30, 8, shadeColor(colOffWhite, 0.96));
      }
      // Capital
      p.canteraPool.get(24).addBox(px, y0 + 5.18, zFront + 0.04, 0.92, 0.18, 0.58, colSand);
      p.canteraPool.get(24).addBox(px, y0 + 5.34, zFront + 0.08, 1.02, 0.14, 0.66, shadeColor(colCream, 1.06));
    }

    // Classical molded entablature cornice running across front facade
    p.canteraPool.get(256).addCorniceProfile(cx, y0 + h - 0.05, zFront, w + 0.32, 0.48, null, shadeColor(colOffWhite, 1.04), {
      height: 0.42,
      zOffset: -0.02,
    });
    // Rooftop parapet & terracotta coping cap
    p.canteraPool.get(24).addBox(cx, y0 + h + 0.36, zFront - 0.14, w + 0.08, 0.46, 0.32, colSand);
    p.terraPool.get(24).addBox(cx, y0 + h + 0.61, zFront - 0.14, w + 0.18, 0.08, 0.42, colTerra);

    // Bay 1 (Left): Fully closed corrugated metal rolling shutter (cortina metalica)
    const bay1X = cx - 2.75;
    addCortinaMetalica(p, bay1X, y0, zFront - 0.22, 4.55, 2.66, {
      openRatio: 0.0,
      color: colShutter,
      stripeBand: true,
      stripeColor: colTerra,
      drumRadius: 0.21,
      nu: 20,
    });

    // Bay 2 (Right): Half-open rolling shutter revealing recessed boutique shopfront interior
    const bay2X = cx + 2.70;
    // Recessed dark warm interior backing & display counter
    p.timberPool.get(24).addBox(bay2X, y0 + 1.48, zFront - 1.35, 4.55, 2.96, 0.18, shadeColor(colCedar, 0.55));
    p.concretePool.get(24).addBox(bay2X, y0 + 0.06, zFront - 0.78, 4.55, 0.12, 1.18, shadeColor(colConcrete, 0.90));
    p.canteraPool.get(24).addBox(bay2X - 1.1, y0 + 0.42, zFront - 0.85, 1.4, 0.62, 0.62, colOffWhite);
    p.terraPool.get(24).addBox(bay2X - 1.1, y0 + 0.88, zFront - 0.85, 0.36, 0.32, 0.36, colTerra);
    // Warm recessed interior ceiling glow strip
    p.amberPool.get(24).addBox(bay2X, y0 + 2.86, zFront - 0.72, 3.6, 0.06, 0.16, colAmber);
    // Glazed shopfront window + aluminum/iron mullions + cedar framed door
    p.glassPool.get(24).addBox(bay2X - 0.72, y0 + 1.38, zFront - 0.48, 2.88, 2.25, 0.05, colGlass);
    for (const mx of [-2.16, -0.72, 0.72]) {
      p.ironPool.get(24).addBox(bay2X + mx, y0 + 1.42, zFront - 0.45, 0.08, 2.55, 0.11, colCharcoal);
    }
    p.ironPool.get(24).addBox(bay2X - 0.72, y0 + 0.28, zFront - 0.45, 2.95, 0.10, 0.11, colCharcoal);
    p.ironPool.get(24).addBox(bay2X - 0.72, y0 + 2.52, zFront - 0.45, 2.95, 0.10, 0.11, colCharcoal);
    // Right timber door inside Bay 2
    p.timberPool.get(24).addBox(bay2X + 1.42, y0 + 1.24, zFront - 0.48, 1.12, 2.38, 0.08, colCedar);
    p.glassPool.get(24).addBox(bay2X + 1.42, y0 + 1.46, zFront - 0.44, 0.72, 1.42, 0.04, colGlass);
    p.brassPool.get(24).addBox(bay2X + 1.02, y0 + 1.08, zFront - 0.41, 0.06, 0.38, 0.05, colBrass);

    addCortinaMetalica(p, bay2X, y0, zFront - 0.22, 4.55, 2.66, {
      openRatio: 0.62,
      color: colShutterWarm,
      drumRadius: 0.21,
      nu: 20,
    });

    // Upper mezzanine arched windows with Juliet balconies
    for (const wx of [bay1X - 1.1, bay1X + 1.1, bay2X - 1.1, bay2X + 1.1]) {
      p.canteraPool.get(320).addArch(wx, y0 + 3.58, zFront - 0.01, 1.45, 1.52, 0.24, 0.18, 12, shadeColor(colOffWhite, 1.04), {
        spandrel: false,
        keystone: true,
      });
      p.glassPool.get(24).addBox(wx, y0 + 4.24, zFront - 0.14, 1.08, 1.22, 0.05, colGlass);
      p.timberPool.get(24).addBox(wx, y0 + 4.24, zFront - 0.11, 0.06, 1.22, 0.06, colCedar);
      p.timberPool.get(24).addBox(wx, y0 + 4.20, zFront - 0.11, 1.08, 0.06, 0.06, colCedar);
      addJulietBalcony(p.ironPool, p.brassPool, wx, y0 + 3.58, zFront + 0.04, 1.52, 0.82, 0.32, 0.0);
    }

    // Small screened rooftop HVAC unit on azotea behind parapet
    p.shutterPool.get(24).addBox(cx - 2.4, y0 + h + 0.38, zBack + 1.15, 1.8, 0.72, 1.1, colShutter);
    for (let i = 0; i < 6; i++) {
      p.ironPool.get(24).addBox(cx - 2.4, y0 + h + 0.16 + i * 0.095, zBack + 1.71, 1.52, 0.04, 0.04, colCharcoal);
    }
    p.brassPool.get(64).addCylinder(cx + 3.2, y0 + h + 0.02, zBack + 0.9, 0.22, 0.22, 0.65, 12, colTerra);

    childNodeIndices.push(builder.addNode({ name: "Module_A_Primary_Asset", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Module_B_Corner_Or_Variant (Chamfered Ochava Corner + Botanical Green Bay)
  //    X: +1.0 .. +12.2 (width 11.2m), Z: -4.8 .. -1.6, Y: 0.16 .. 5.95m
  // =========================================================================
  {
    const grp = builder.createMeshGroup("Module_B_Corner_Or_Variant");
    const p = makePools(grp, "modB");

    const y0 = GROUND_Y;
    const h = 5.20;
    const zBack = -4.8;
    const zFront = -1.8;
    const d = zFront - zBack; // 3.0m

    // Main block body (X: 2.2 .. 12.2 -> center 7.2, width 10.0)
    const cx = 7.2;
    const w = 10.0;
    p.canteraPool.get(24).addBox(cx, y0 + h * 0.5, zBack + 0.22, w, h, 0.44, colSand);
    p.canteraPool.get(24).addBox(12.2 - 0.22, y0 + h * 0.5, (zBack + zFront) * 0.5, 0.44, h, d, colSand);
    // Chamfered left corner wing (ochava angled face around X: 1.0..2.6)
    p.canteraPool.get(24).addBox(1.85, y0 + h * 0.5, -3.2, 1.5, h, 2.75, colCream, { yaw: -0.35 });
    // Upper facade band
    p.canteraPool.get(24).addBox(cx + 0.4, y0 + 4.22, zFront - 0.18, w - 0.8, 2.02, 0.36, colSand);
    // Roof deck
    p.concretePool.get(24).addBox(cx, y0 + h - 0.10, (zBack + zFront) * 0.5, w, 0.20, d, shadeColor(colTerra, 0.88));

    // Classic arched corner entry portal (addArch) on left bay (X = 4.2)
    const archX = 4.15;
    p.forestPool.get(24).addBox(archX, y0 + 1.68, zFront - 1.25, 3.3, 3.25, 0.22, shadeColor(colForest, 0.65));
    p.glassPool.get(24).addBox(archX, y0 + 1.48, zFront - 0.65, 2.1, 2.45, 0.06, colGlass);
    p.forestPool.get(24).addBox(archX - 0.52, y0 + 1.28, zFront - 0.58, 0.98, 2.25, 0.08, colForest);
    p.forestPool.get(24).addBox(archX + 0.52, y0 + 1.28, zFront - 0.58, 0.98, 2.25, 0.08, colForest);
    p.brassPool.get(24).addBox(archX - 0.10, y0 + 1.06, zFront - 0.52, 0.05, 0.42, 0.05, colBrass);
    p.brassPool.get(24).addBox(archX + 0.10, y0 + 1.06, zFront - 0.52, 0.05, 0.42, 0.05, colBrass);
    // Grand cantera arch framing portal
    p.canteraPool.get(380).addArch(archX, y0, zFront - 0.18, 3.65, 3.22, 0.48, 0.42, 16, colCream, {
      spandrel: true,
      keystone: true,
    });
    // Fluted framing pilasters beside portal
    for (const px of [2.15, 6.25, 11.85]) {
      p.terraPool.get(24).addBox(px, y0 + 0.34, zFront + 0.02, 0.78, 0.68, 0.48, colTerra);
      p.canteraPool.get(24).addBox(px, y0 + 2.86, zFront, 0.66, 4.35, 0.40, colOffWhite);
      p.forestPool.get(24).addBox(px, y0 + 5.10, zFront + 0.04, 0.84, 0.18, 0.52, colForest);
    }

    // Right commercial bay (X: 6.6 .. 11.4, center 9.0): partially rolled shutter + brick banding
    const bayRX = 9.05;
    p.terraPool.get(24).addBox(bayRX, y0 + 3.16, zFront - 0.02, 5.2, 0.28, 0.44, colTerra);
    p.timberPool.get(24).addBox(bayRX, y0 + 1.48, zFront - 1.25, 4.6, 2.95, 0.18, shadeColor(colCedar, 0.55));
    p.glassPool.get(24).addBox(bayRX, y0 + 1.38, zFront - 0.52, 4.1, 2.28, 0.05, colGlass);
    for (const mx of [-1.4, 0.0, 1.4]) {
      p.forestPool.get(24).addBox(bayRX + mx, y0 + 1.38, zFront - 0.48, 0.09, 2.48, 0.10, colForest);
    }
    p.amberPool.get(24).addBox(bayRX, y0 + 2.75, zFront - 0.80, 3.6, 0.06, 0.14, colAmber);
    addCortinaMetalica(p, bayRX, y0, zFront - 0.22, 4.55, 2.66, {
      openRatio: 0.44,
      color: colForest,
      guideCol: colForest,
      drumCol: shadeColor(colForest, 0.78),
      drumRadius: 0.21,
      nu: 20,
    });

    // Decorative terracotta brick quoins along right corner edge
    for (let q = 0; q < 9; q++) {
      const qy = y0 + 0.35 + q * 0.54;
      const qw = q % 2 === 0 ? 0.44 : 0.28;
      p.terraPool.get(24).addBox(12.24 - qw * 0.5, qy, zFront + 0.04, qw, 0.22, 0.12, shadeColor(colTerra, 0.94 + (q % 3) * 0.05));
    }

    // Upper mezzanine windows on right wing & center
    for (const wx of [4.15, 7.85, 10.25]) {
      p.forestPool.get(24).addBox(wx, y0 + 4.18, zFront - 0.02, 1.32, 1.28, 0.16, colForest);
      p.glassPool.get(24).addBox(wx, y0 + 4.18, zFront - 0.08, 1.06, 1.04, 0.05, colGlass);
      p.canteraPool.get(24).addBox(wx, y0 + 3.52, zFront + 0.10, 1.48, 0.12, 0.28, colOffWhite);
      addJulietBalcony(p.ironPool, p.brassPool, wx, y0 + 3.58, zFront + 0.02, 1.40, 0.78, 0.30, 0.0);
    }

    // Molded cornice & stepped parapet
    p.canteraPool.get(256).addCorniceProfile(cx, y0 + h - 0.05, zFront, w + 0.28, 0.44, null, shadeColor(colOffWhite, 1.02), {
      height: 0.38,
      zOffset: -0.02,
    });
    p.forestPool.get(24).addBox(cx, y0 + h + 0.34, zFront - 0.14, w + 0.06, 0.38, 0.30, colForest);
    p.terraPool.get(24).addBox(cx, y0 + h + 0.56, zFront - 0.14, w + 0.18, 0.08, 0.38, colTerra);

    childNodeIndices.push(builder.addNode({ name: "Module_B_Corner_Or_Variant", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Module_C_Secondary_Fixture (Shutter Profile Rack, Scissor Gate, AC Box, A-Frame)
  //    Front-left pad: X: -11.8 .. -3.8, Z: 1.9 .. 5.2, Y: 0.16 .. 3.5m
  // =========================================================================
  {
    const grp = builder.createMeshGroup("Module_C_Secondary_Fixture");
    const p = makePools(grp, "modC");
    const y0 = GROUND_Y;

    // A. Steel showcase rack displaying 3 cortina metalica slat profiles
    const rx = -9.6;
    const rz = 3.2;
    const rw = 3.6;
    const rh = 2.45;
    for (const sx of [-rw * 0.5, -rw * 0.16, rw * 0.16, rw * 0.5]) {
      p.ironPool.get(24).addBox(rx + sx, y0 + rh * 0.5, rz, 0.07, rh, 0.09, colCharcoal);
      p.ironPool.get(24).addBox(rx + sx, y0 + 0.04, rz, 0.12, 0.08, 0.65, colCharcoal);
    }
    p.ironPool.get(24).addBox(rx, y0 + rh, rz, rw + 0.14, 0.09, 0.12, colCharcoal);
    p.ironPool.get(24).addBox(rx, y0 + 0.14, rz, rw + 0.10, 0.07, 0.10, colCharcoal);

    // Sample 1: Solid corrugated steel
    addCortinaMetalica(p, rx - 1.2, y0 + 0.18, rz + 0.02, 1.06, 2.15, {
      color: colShutter,
      withDrum: false,
      nu: 10,
      slatFreq: 10,
    });
    // Sample 2: Horizontal louvered micro-vent slats
    const s2X = rx;
    for (let k = 0; k < 20; k++) {
      const sy = y0 + 0.24 + k * 0.102;
      p.shutterPool.get(24).addBox(s2X, sy, rz + 0.02, 1.04, 0.055, 0.032, shadeColor(colShutterWarm, 0.88 + (k % 2) * 0.14));
    }
    // Sample 3: Open diamond-mesh cortina de malla (crossed diagonal bars)
    const s3X = rx + 1.2;
    for (let k = 0; k < 10; k++) {
      const cy = y0 + 0.30 + k * 0.19;
      p.ironPool.get(24).addBox(s3X, cy, rz + 0.02, 1.02, 0.018, 0.018, colBrass);
      if (k < 9) {
        for (let j = -2; j <= 2; j++) {
          const jx = s3X + j * 0.19;
          p.ironPool.get(40).addTube(
            [[jx - 0.08, cy, rz + 0.02], [jx, cy + 0.095, rz + 0.02], [jx + 0.08, cy + 0.19, rz + 0.02]],
            0.01,
            5,
            colCharcoal
          );
          p.ironPool.get(40).addTube(
            [[jx + 0.08, cy, rz + 0.02], [jx, cy + 0.095, rz + 0.02], [jx - 0.08, cy + 0.19, rz + 0.02]],
            0.01,
            5,
            colCharcoal
          );
        }
      }
    }

    // B. Wrought-iron folding scissor gate (reja de tijera) on caster track
    const gx = -5.7;
    const gz = 3.2;
    const gw = 2.4;
    const gh = 2.08;
    p.ironPool.get(24).addBox(gx, y0 + 0.03, gz, gw + 0.24, 0.06, 0.14, colCharcoal);
    p.ironPool.get(24).addBox(gx, y0 + gh + 0.06, gz, gw + 0.24, 0.08, 0.14, colCharcoal);
    const nBays = 6;
    for (let i = 0; i <= nBays; i++) {
      const bx = gx - gw * 0.5 + (i / nBays) * gw;
      p.ironPool.get(24).addBox(bx, y0 + gh * 0.5 + 0.03, gz, 0.032, gh, 0.032, colCharcoal);
      if (i < nBays) {
        const bxNext = gx - gw * 0.5 + ((i + 1) / nBays) * gw;
        for (let tier = 0; tier < 3; tier++) {
          const ty0 = y0 + 0.22 + tier * 0.62;
          const ty1 = ty0 + 0.54;
          p.ironPool.get(32).addTube([[bx, ty0, gz + 0.015], [bxNext, ty1, gz - 0.015]], 0.012, 5, shadeColor(colCharcoal, 1.25));
          p.ironPool.get(32).addTube([[bxNext, ty0, gz + 0.015], [bx, ty1, gz - 0.015]], 0.012, 5, shadeColor(colCharcoal, 1.25));
        }
      }
    }

    // C. Sidewalk commercial AC condenser cabinet on steel L-brackets + spinning fan
    const acX = -10.8;
    const acZ = 4.55;
    p.ironPool.get(24).addBox(acX, y0 + 0.42, acZ - 0.18, 0.96, 0.84, 0.08, colCharcoal);
    p.shutterPool.get(24).addBox(acX, y0 + 0.48, acZ + 0.08, 0.92, 0.72, 0.42, shadeColor(colOffWhite, 0.92));
    // Circular fan shroud & blades
    p.ironPool.get(96).addRing(acX - 0.12, y0 + 0.48, acZ + 0.30, 0.20, 0.26, 0.05, 16, colCharcoal);
    p.ironPool.get(24).addBox(acX - 0.12, y0 + 0.48, acZ + 0.30, 0.08, 0.08, 0.06, colCharcoal);
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * TAU;
      p.ironPool.get(24).addBox(
        acX - 0.12 + Math.cos(a) * 0.11,
        y0 + 0.48 + Math.sin(a) * 0.11,
        acZ + 0.29,
        0.16,
        0.045,
        0.018,
        colBrass,
        { yaw: 0.22 }
      );
    }
    // Louver slots on right side
    for (let l = 0; l < 8; l++) {
      p.ironPool.get(24).addBox(acX + 0.28, y0 + 0.24 + l * 0.072, acZ + 0.30, 0.24, 0.025, 0.02, colCharcoal);
    }

    // D. Cedar chalkboard A-frame sandwich board
    const afX = -4.55;
    const afZ = 4.6;
    for (const sgn of [-1, 1]) {
      const tilt = sgn * 0.22;
      p.timberPool.get(24).addBox(afX, y0 + 0.56, afZ + sgn * 0.16, 0.68, 1.05, 0.045, colCedar, { yaw: 0.18 + tilt * 0.0 });
      p.ironPool.get(24).addBox(afX, y0 + 0.58, afZ + sgn * 0.19, 0.54, 0.80, 0.02, shadeColor(colCharcoal, 0.82), { yaw: 0.18 });
      p.amberPool.get(24).addBox(afX, y0 + 0.86, afZ + sgn * 0.205, 0.36, 0.08, 0.01, colAmber, { yaw: 0.18 });
    }

    // E. Pair of fluted terracotta/iron commercial sidewalk bollards
    for (const bx of [-7.6, -6.9]) {
      p.ironPool.get(96).addLathe(
        bx,
        y0,
        4.75,
        [
          [0.14, 0.0],
          [0.14, 0.08],
          [0.095, 0.14],
          [0.088, 0.72],
          [0.11, 0.78],
          [0.08, 0.86],
          [0.02, 0.90],
        ],
        12,
        colCharcoal
      );
      p.terraPool.get(24).addCylinder(bx, y0 + 0.62, 4.75, 0.098, 0.098, 0.06, 12, colOchre);
    }

    childNodeIndices.push(builder.addNode({ name: "Module_C_Secondary_Fixture", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Module_D_Canopy_Or_Cover (Retractable, Dome & Bullnose Toldos + Marquee)
  // =========================================================================
  {
    const grp = builder.createMeshGroup("Module_D_Canopy_Or_Cover");
    const p = makePools(grp, "modD");
    const y0 = GROUND_Y;

    // A. Sloped retractable striped toldo over Module_A Bay 1 (Terracotta + Cream)
    addToldoAwning(p, -9.15, y0 + 3.05, -1.78, 4.8, 1.55, 0.72, {
      style: "sloped",
      colA: colTerra,
      colB: colOffWhite,
      stripes: 11,
      arms: 3,
      valanceH: 0.25,
    });

    // B. Sloped retractable striped toldo over Module_A Bay 2 (Charcoal + Warm Ochre)
    addToldoAwning(p, -3.70, y0 + 3.05, -1.78, 4.8, 1.45, 0.65, {
      style: "sloped",
      colA: colCharcoal,
      colB: colOchre,
      stripes: 11,
      arms: 3,
      valanceH: 0.24,
    });

    // C. Curved dome/barrel awning over Module_B arched corner portal (Forest + Sand)
    addToldoAwning(p, 4.15, y0 + 3.42, -1.72, 3.85, 1.25, 0.78, {
      style: "dome",
      colA: colForest,
      colB: colSand,
      stripes: 9,
      arms: 4,
      valanceH: 0.20,
    });

    // D. Cantilevered steel-and-glass marquee over Module_B right shutter bay
    const mqX = 9.05;
    const mqZ = -1.78;
    const mqW = 4.95;
    const mqD = 1.42;
    const mqY = y0 + 3.08;
    p.ironPool.get(24).addBox(mqX, mqY, mqZ + mqD * 0.5, mqW, 0.14, mqD, colCharcoal);
    p.brassPool.get(24).addBox(mqX, mqY, mqZ + mqD + 0.02, mqW + 0.06, 0.16, 0.05, colBrass);
    // Skylight glass panels inset in marquee
    for (let i = -1; i <= 1; i++) {
      p.glassPool.get(24).addBox(mqX + i * 1.55, mqY + 0.06, mqZ + mqD * 0.5, 1.38, 0.05, mqD - 0.24, colGlass);
      p.ironPool.get(24).addBox(mqX + i * 1.55, mqY + 0.04, mqZ + mqD * 0.5, 0.08, 0.10, mqD - 0.14, colCharcoal);
    }
    // Diagonal tie-rods from wall to marquee corners
    for (const sgn of [-1, 1]) {
      p.brassPool.get(40).addTube(
        [[mqX + sgn * 2.1, mqY + 0.85, mqZ + 0.04], [mqX + sgn * 2.1, mqY + 0.08, mqZ + mqD - 0.12]],
        0.022,
        6,
        colBrass
      );
      p.amberPool.get(32).addCylinder(mqX + sgn * 1.3, mqY - 0.08, mqZ + mqD * 0.55, 0.09, 0.09, 0.03, 10, colAmber);
    }
    p.amberPool.get(32).addCylinder(mqX, mqY - 0.08, mqZ + mqD * 0.55, 0.09, 0.09, 0.03, 10, colAmber);

    // E. Freestanding kitbash awning showcase frame (front-right pad: X: 4.5..11.8, Z: 2.2..4.6)
    const frZ = 2.65;
    for (const px of [4.8, 8.2, 11.6]) {
      p.ironPool.get(24).addBox(px, y0 + 1.55, frZ, 0.12, 3.10, 0.12, colCharcoal);
      p.ironPool.get(24).addBox(px, y0 + 0.05, frZ, 0.34, 0.10, 0.52, colCharcoal);
    }
    p.ironPool.get(24).addBox(8.2, y0 + 2.98, frZ, 7.0, 0.18, 0.16, colCharcoal);
    p.canteraPool.get(24).addBox(8.2, y0 + 2.62, frZ - 0.08, 6.7, 0.65, 0.08, colCream);

    // Showcase 1: Sloped warm striped canvas
    addToldoAwning(p, 6.5, y0 + 2.86, frZ + 0.08, 3.1, 1.38, 0.64, {
      style: "sloped",
      colA: colTerra,
      colB: colOffWhite,
      stripes: 7,
      arms: 2,
      valanceH: 0.22,
    });
    // Showcase 2: Bullnose curved canvas
    addToldoAwning(p, 9.9, y0 + 2.86, frZ + 0.08, 3.1, 1.28, 0.72, {
      style: "bullnose",
      colA: colForest,
      colB: colOffWhite,
      stripes: 7,
      arms: 3,
      valanceH: 0.22,
    });

    childNodeIndices.push(builder.addNode({ name: "Module_D_Canopy_Or_Cover", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Module_E_Signage_Or_Details (Fascia Signs, Blade Signs, Goosenecks, Totem)
  // =========================================================================
  {
    const grp = builder.createMeshGroup("Module_E_Signage_Or_Details");
    const p = makePools(grp, "modE");
    const y0 = GROUND_Y;

    // A. Fascia signboard above Module_A Bay 1 (warm backlit orange trim)
    const addFasciaSign = (sx, sy, sz, sw, sh, backCol, trimCol, glowBars = 4) => {
      p.ironPool.get(24).addBox(sx, sy, sz, sw, sh, 0.14, colCharcoal);
      p.forestPool.get(24).addBox(sx, sy, sz + 0.06, sw - 0.18, sh - 0.16, 0.06, backCol);
      // Raised brass molding border
      p.brassPool.get(24).addBox(sx, sy + sh * 0.5 - 0.04, sz + 0.09, sw, 0.07, 0.05, trimCol);
      p.brassPool.get(24).addBox(sx, sy - sh * 0.5 + 0.04, sz + 0.09, sw, 0.07, 0.05, trimCol);
      // Geometric warm-amber relief lettering bars
      const bw = (sw - 0.8) / glowBars;
      for (let i = 0; i < glowBars; i++) {
        const lx = sx - (sw - 0.8) * 0.5 + (i + 0.5) * bw;
        p.amberPool.get(24).addBox(lx, sy, sz + 0.105, bw * 0.68, sh * (i % 2 === 0 ? 0.36 : 0.24), 0.04, colAmber);
      }
      // Backlit warm orange edge accents
      p.amberPool.get(24).addBox(sx, sy - sh * 0.5 + 0.01, sz + 0.04, sw - 0.16, 0.03, 0.05, colAccent);
    };

    addFasciaSign(-9.15, y0 + 3.36, -1.72, 4.15, 0.56, shadeColor(colForest, 0.72), colBrass, 6);
    addFasciaSign(-3.70, y0 + 3.36, -1.72, 4.15, 0.56, shadeColor(colTerra, 0.78), colBrass, 5);
    addFasciaSign(9.05, y0 + 3.36, -1.72, 4.25, 0.52, colCharcoal, colBrass, 6);

    // Gooseneck sign lamps above fascia signs
    for (const lx of [-10.5, -9.15, -7.8, -5.0, -3.7, -2.4, 7.6, 9.05, 10.5]) {
      addGooseneckLamp(p, lx, y0 + 3.68, -1.74, 0.58, 0.0);
    }

    // B. Projecting double-sided hanging blade signs (anuncios de paleta)
    const addBladeSign = (bx, by, bz, r = 0.42, faceCol = colForest) => {
      p.ironPool.get(24).addBox(bx, by + 0.46, bz + 0.04, 0.10, 0.28, 0.06, colCharcoal);
      p.ironPool.get(64).addTube(
        [[bx, by + 0.48, bz + 0.05], [bx, by + 0.48, bz + 0.92]],
        0.022,
        6,
        colCharcoal
      );
      p.ironPool.get(64).addTube(
        [[bx, by + 0.28, bz + 0.05], [bx, by + 0.48, bz + 0.46]],
        0.014,
        6,
        colBrass
      );
      p.brassPool.get(96).addCylinder(bx, by, bz + 0.62, r, r, 0.08, 16, colBrass);
      p.forestPool.get(96).addCylinder(bx, by - 0.005, bz + 0.62, r * 0.84, r * 0.84, 0.095, 16, faceCol);
      p.amberPool.get(40).addBox(bx, by + 0.045, bz + 0.62, r * 0.95, 0.025, 0.09, colAccent);
      // Orient face vertically along Z using rotated boxes on sides
      p.ironPool.get(24).addBox(bx, by, bz + 0.62, 0.10, r * 1.9, r * 1.9, faceCol);
      p.brassPool.get(24).addBox(bx, by, bz + 0.62, 0.12, r * 1.5, r * 1.5, colBrass);
      p.amberPool.get(24).addBox(bx, by, bz + 0.62, 0.135, r * 0.55, r * 0.95, colAmber);
    };
    addBladeSign(-0.05, y0 + 3.05, -1.55, 0.38, colForest);
    addBladeSign(6.25, y0 + 3.05, -1.55, 0.38, colTerra);

    // C. Freestanding signage totem / menu pylon showcase (front-center pad: X: 0.4, Z: 3.4)
    const tx = -0.65;
    const tz = 3.55;
    p.canteraPool.get(24).addBox(tx, y0 + 0.22, tz, 1.42, 0.44, 0.58, colSand);
    p.ironPool.get(24).addBox(tx, y0 + 1.58, tz, 1.12, 2.38, 0.30, colCharcoal);
    p.brassPool.get(24).addBox(tx, y0 + 2.52, tz, 1.20, 0.42, 0.34, colBrass);
    p.amberPool.get(24).addBox(tx, y0 + 2.52, tz + 0.175, 0.92, 0.18, 0.03, colAccent);
    p.amberPool.get(24).addBox(tx, y0 + 2.52, tz - 0.175, 0.92, 0.18, 0.03, colAccent);
    for (let row = 0; row < 5; row++) {
      p.offWhite = colOffWhite;
      p.canteraPool.get(24).addBox(tx, y0 + 1.98 - row * 0.24, tz + 0.16, 0.82, 0.08, 0.025, colOffWhite);
    }

    // D. Freestanding wall-sign sample stand next to totem
    const wx = 1.65;
    const wz = 3.55;
    for (const sx of [-0.92, 0.92]) {
      p.ironPool.get(24).addBox(wx + sx, y0 + 1.15, wz, 0.09, 2.30, 0.09, colCharcoal);
      p.ironPool.get(24).addBox(wx + sx, y0 + 0.04, wz, 0.24, 0.08, 0.48, colCharcoal);
    }
    addFasciaSign(wx, y0 + 1.72, wz + 0.02, 1.88, 0.62, colForest, colBrass, 4);
    addGooseneckLamp(p, wx - 0.55, y0 + 2.08, wz, 0.46, 0.0);
    addGooseneckLamp(p, wx + 0.55, y0 + 2.08, wz, 0.46, 0.0);

    childNodeIndices.push(builder.addNode({ name: "Module_E_Signage_Or_Details", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Module_G_Accent_Hardware (Locks, Pull-Chains, Bumpers, Downspouts, Sconces)
  // =========================================================================
  {
    const grp = builder.createMeshGroup("Module_G_Accent_Hardware");
    const p = makePools(grp, "modG");
    const y0 = GROUND_Y;

    // A. Cast-iron fluted pilaster corner bumper guards along rear storefronts
    for (const bx of [-11.85, -6.45, -0.95, 2.15, 6.25, 11.85]) {
      p.ironPool.get(48).addCylinder(bx, y0, -1.48, 0.085, 0.072, 0.58, 10, colCharcoal);
      p.brassPool.get(48).addCylinder(bx, y0 + 0.56, -1.48, 0.088, 0.088, 0.04, 10, colBrass);
      p.brassPool.get(32).addSphere(bx, y0 + 0.61, -1.48, 0.072, 0.055, 0.072, 5, 8, colBrass);
    }

    // B. Ground U-bolt padlock anchors & brass hasp plates in front of cortinas
    for (const ax of [-10.7, -7.6, 7.6, 10.5]) {
      p.ironPool.get(24).addBox(ax, y0 + 0.02, -1.94, 0.16, 0.04, 0.16, colCharcoal);
      p.brassPool.get(40).addTube(
        [[ax - 0.045, y0 + 0.02, -1.94], [ax - 0.045, y0 + 0.12, -1.94], [ax + 0.045, y0 + 0.12, -1.94], [ax + 0.045, y0 + 0.02, -1.94]],
        0.014,
        6,
        colBrass
      );
      p.brassPool.get(24).addBox(ax, y0 + 0.15, -1.89, 0.07, 0.09, 0.04, colOchre);
    }

    // C. Vertical copper/charcoal rainwater downspouts with wall-strap clamps & splash blocks
    for (const dx of [-12.1, -0.58, 12.12]) {
      p.ironPool.get(48).addCylinder(dx, y0 + 0.10, -1.56, 0.052, 0.052, 5.45, 10, colCharcoal);
      p.concretePool.get(24).addBox(dx, y0 + 0.05, -1.36, 0.24, 0.10, 0.42, shadeColor(colConcrete, 0.88));
      for (let cy = y0 + 0.85; cy < y0 + 5.2; cy += 1.05) {
        p.brassPool.get(32).addRing(dx, cy, -1.56, 0.052, 0.072, 0.05, 10, colBrass);
      }
      p.brassPool.get(24).addBox(dx, y0 + 5.48, -1.56, 0.22, 0.18, 0.22, colBrass);
    }

    // D. Warm-amber colonial lantern wall sconces on pilasters
    for (const sx of [-11.85, -6.45, -0.95, 2.15, 6.25, 11.85]) {
      const sy = y0 + 2.38;
      const sz = -1.44;
      p.ironPool.get(24).addBox(sx, sy, sz - 0.10, 0.12, 0.22, 0.05, colCharcoal);
      p.ironPool.get(40).addTube([[sx, sy, sz - 0.08], [sx, sy + 0.06, sz + 0.12]], 0.016, 6, colCharcoal);
      p.amberPool.get(40).addCylinder(sx, sy - 0.14, sz + 0.12, 0.075, 0.095, 0.22, 6, colAmber);
      p.ironPool.get(40).addCylinder(sx, sy + 0.08, sz + 0.12, 0.12, 0.03, 0.09, 6, colCharcoal);
      p.brassPool.get(24).addSphere(sx, sy + 0.18, sz + 0.12, 0.03, 0.04, 0.03, 4, 6, colBrass);
    }

    // E. Coiled manual pull-chains & crank gearbox boxes beside shutters
    for (const cx of [-6.95, 11.35]) {
      p.shutterPool.get(24).addBox(cx, y0 + 1.48, -1.74, 0.14, 0.22, 0.10, colShutter);
      p.ironPool.get(64).addTube(
        [
          [cx - 0.03, y0 + 1.40, -1.72],
          [cx - 0.03, y0 + 0.65, -1.72],
          [cx + 0.03, y0 + 0.65, -1.72],
          [cx + 0.03, y0 + 1.40, -1.72],
        ],
        0.010,
        5,
        colBrass
      );
    }

    // F. Hardware kit tray plinth detail on front-right pad edge (bolts, hinges, brackets)
    const tx = 5.45;
    const tz = 4.65;
    p.timberPool.get(24).addBox(tx, y0 + 0.12, tz, 1.45, 0.24, 0.62, colCedar);
    for (let i = 0; i < 5; i++) {
      const bx = tx - 0.52 + i * 0.26;
      p.brassPool.get(32).addCylinder(bx, y0 + 0.24, tz - 0.12, 0.048, 0.048, 0.08, 6, colBrass);
      p.ironPool.get(24).addBox(bx, y0 + 0.27, tz + 0.14, 0.10, 0.06, 0.16, colCharcoal);
    }

    childNodeIndices.push(builder.addNode({ name: "Module_G_Accent_Hardware", mesh: grp.index }));
  }

  // Add root node ONCE with no mesh and exact required extras
  builder.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const outGlbPath = path.join(__dirname, entry.glbFile);
  const stats = builder.writeGlb(outGlbPath);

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
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [
      rootName,
      ...entry.requiredParts.filter((n) => n !== rootName),
    ],
    stats,
  };

  fs.writeFileSync(
    path.join(__dirname, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );

  console.log(`[${SHARD_ID}] Built ${entry.glbFile}: ${stats.triangles} tris, ${stats.kb} KB, ${stats.nodes} nodes, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`);
}

buildP48();
