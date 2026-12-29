#!/usr/bin/env node
/**
 * Wave-9 Tier-S Builder: V63 — Vocho Clasico Guadalajara Restomod
 * (Curved Fenders & Chromed Bumpers)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 *
 * Pure deterministic high-poly curved vehicle builder using scripts/gltf_builder.mjs.
 * Features (ZERO blocky boxes — 100% smooth multi-station lofts, X-lathes & tubes):
 *   - Open-greenhouse hollow Type-1 Vocho body tub, sloping rounded frunk hood,
 *     fastback louvered rear engine decklid, domed roof & curved A/B/C pillars in
 *     two-tone Chapultepec Sunset Orange (#FF6B00) & Warm Ivory (#F3E5CC) coves
 *   - 4 compound-curved bulbous teardrop fenders, ribbed estribos (running boards),
 *     curved chrome blade bumpers with overriders & towel-bar rails, twin chrome
 *     peashooter exhausts, and vintage chrome & parota-wood rooftop canastilla rack
 *   - Full interior cabin visible through alpha-blended tinted glass: 2 pleated
 *     cognac-leather bucket seats, rear bench, painted metal Vocho dash with round
 *     chrome speedo & grab handle, 2-spoke ivory steering wheel + horn ring, shifter
 *   - 4 individually named rotating Wide-Five slotted restomod wheels with whitewall
 *     radial tires, chrome baby-moon hubcaps & disc brakes grounded at Y = 0.0000m!
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  hexToLinear,
  shadeColor,
  clamp,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const QUEUE_PATH = path.join(REPO_ROOT, "WORK_QUEUE.json");

function loadEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : raw.shards || [];
  const found = list.find((s) => s && s.id === id);
  if (!found) throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  return found;
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function makePrimPool(grp) {
  const map = new Map();
  return (matIdx, reserveVerts = 4000) => {
    let mb = map.get(matIdx);
    if (!mb || mb.vertexCount + reserveVerts > 54000) {
      mb = grp.addPrimitive(matIdx);
      map.set(matIdx, mb);
    }
    return mb;
  };
}

/**
 * Revolve a 2D [xOff, radius] profile around horizontal X-axis centered at (cx, cy, cz).
 * Using segs divisible by 4 places bottom-most tire vertex strictly at Y = cy - maxR = 0.0000m!
 */
function addRevolvedX(mb, cx, cy, cz, profileXR, segs, rgba, opts = {}) {
  const nSeg = Math.max(8, Math.round(segs));
  const mPts = profileXR.length;
  if (mPts < 2) return;
  const flip = Boolean(opts.flipNormals);
  const clampMinY = opts.clampMinY ?? 0.0;

  const rings = [];
  for (let s = 0; s < mPts; s++) {
    const [xo, r] = profileXR[s];
    const sPrev = Math.max(0, s - 1);
    const sNext = Math.min(mPts - 1, s + 1);
    const dx = profileXR[sNext][0] - profileXR[sPrev][0];
    const dr = profileXR[sNext][1] - profileXR[sPrev][1];
    let nx = -dr;
    let nr = dx;
    if (flip) { nx = -nx; nr = -nr; }
    const nl = Math.hypot(nx, nr) || 1;
    nx /= nl; nr /= nl;

    const start = mb.vertexCount;
    rings.push(start);
    for (let i = 0; i <= nSeg; i++) {
      const a = (Math.PI * 2 * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = cx + xo;
      let py = cy + r * sa;
      if (clampMinY !== null && py < clampMinY) py = clampMinY;
      const pz = cz + r * ca;

      const vny = nr * sa;
      const vnz = nr * ca;
      const shade = clamp(0.76 + 0.24 * vny + 0.06 * Math.abs(nx), 0.38, 1.08);
      const col = opts.ringColorFn ? shadeColor(opts.ringColorFn(s, i, a), shade) : shadeColor(rgba, shade);
      mb.addVertex(px, py, pz, nx, vny, vnz, i / nSeg, s / (mPts - 1), col);
    }
  }

  for (let s = 0; s < mPts - 1; s++) {
    const r0 = profileXR[s][1];
    const r1 = profileXR[s + 1][1];
    const x0 = profileXR[s][0];
    const x1 = profileXR[s + 1][0];
    if (Math.hypot(x1 - x0, r1 - r0) < 1e-6) continue;
    const a0 = rings[s];
    const b0 = rings[s + 1];
    const deg0 = r0 < 1e-5;
    const deg1 = r1 < 1e-5;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (!flip) {
        if (deg0) mb.addTriangle(a0 + i, b0 + i + 1, b0 + i);
        else if (deg1) mb.addTriangle(a0 + i, a0 + i + 1, b0 + i);
        else mb.addQuad(a0 + i, a0 + i + 1, b0 + i + 1, b0 + i);
      } else {
        if (deg0) mb.addTriangle(a0 + i, b0 + i, b0 + i + 1);
        else if (deg1) mb.addTriangle(a0 + i, b0 + i, a0 + i + 1);
        else mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
      }
    }
  }
}

/**
 * Multi-station smooth 3D lofted surface (~0.54 verts/tri) with analytical normals
 * and zero-area degenerate triangle suppression.
 */
function addLoftRings(mb, ringPtsList, rgba, opts = {}) {
  const m = ringPtsList.length;
  if (m < 2) return;
  const nCols = ringPtsList[0].length;
  if (nCols < 2) return;

  const start = mb.vertexCount;
  for (let k = 0; k < m; k++) {
    const kPrev = Math.max(0, k - 1);
    const kNext = Math.min(m - 1, k + 1);
    for (let i = 0; i < nCols; i++) {
      const iPrev = Math.max(0, i - 1);
      const iNext = Math.min(nCols - 1, i + 1);
      const p = ringPtsList[k][i];
      const pK0 = ringPtsList[kPrev][i];
      const pK1 = ringPtsList[kNext][i];
      const pI0 = ringPtsList[k][iPrev];
      const pI1 = ringPtsList[k][iNext];

      const tkx = pK1[0] - pK0[0], tky = pK1[1] - pK0[1], tkz = pK1[2] - pK0[2];
      const tix = pI1[0] - pI0[0], tiy = pI1[1] - pI0[1], tiz = pI1[2] - pI0[2];
      let [nx, ny, nz] = cross3(tix, tiy, tiz, tkx, tky, tkz);
      if (opts.flipNormals) { nx = -nx; ny = -ny; nz = -nz; }
      [nx, ny, nz] = norm3(nx, ny, nz);

      const shade = clamp(0.78 + 0.22 * ny + 0.06 * Math.abs(nx), 0.36, 1.10);
      const baseCol = opts.colorFn ? opts.colorFn(k / (m - 1), i / (nCols - 1), p) : rgba;
      mb.addVertex(p[0], Math.max(0.0, p[1]), p[2], nx, ny, nz, i / (nCols - 1), k / (m - 1), shadeColor(baseCol, shade));
    }
  }

  for (let k = 0; k < m - 1; k++) {
    for (let i = 0; i < nCols - 1; i++) {
      const i00 = start + k * nCols + i;
      const i10 = i00 + 1;
      const i01 = i00 + nCols;
      const i11 = i01 + 1;

      const p00 = ringPtsList[k][i];
      const p10 = ringPtsList[k][i + 1];
      const p11 = ringPtsList[k + 1][i + 1];
      const p01 = ringPtsList[k + 1][i];

      const a1 = cross3(p10[0]-p00[0], p10[1]-p00[1], p10[2]-p00[2], p11[0]-p00[0], p11[1]-p00[1], p11[2]-p00[2]);
      const a2 = cross3(p11[0]-p00[0], p11[1]-p00[1], p11[2]-p00[2], p01[0]-p00[0], p01[1]-p00[1], p01[2]-p00[2]);
      const ok1 = Math.hypot(a1[0], a1[1], a1[2]) > 1e-7;
      const ok2 = Math.hypot(a2[0], a2[1], a2[2]) > 1e-7;

      if (opts.flipNormals) {
        if (ok1) mb.addTriangle(i00, i11, i10);
        if (ok2) mb.addTriangle(i00, i01, i11);
      } else {
        if (ok1) mb.addTriangle(i00, i10, i11);
        if (ok2) mb.addTriangle(i00, i11, i01);
      }
    }
  }
}

function makeClosedSection(cx, cy, cz, rx, ry, nSeg, opts = {}) {
  const pts = [];
  const flatBot = opts.flatBottom ?? 0.0;
  const squarePower = opts.power ?? 1.0;
  for (let i = 0; i <= nSeg; i++) {
    const a = (Math.PI * 2 * i) / nSeg;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const sx = Math.sign(ca) * Math.pow(Math.abs(ca), squarePower);
    let sy = Math.sign(sa) * Math.pow(Math.abs(sa), squarePower);
    if (flatBot > 0 && sy < 0) sy *= (1.0 - flatBot * (-sy));
    pts.push([cx + sx * rx, cy + sy * ry, cz]);
  }
  return pts;
}

/**
 * Build a Classic Restomod Vocho Whitewall Tire + Slotted Orange/Chrome Smoothie Wheel
 * + Domed Chrome Baby-Moon Hubcap + Drilled Restomod Disc Brake Assembly grounded at Y = 0.0000m!
 */
function buildVochoWheel(pool, mats, C, cx, radius, cz, tireWidth, isLeft) {
  const mbTire = pool(mats.MAT_RUBBER, 10000);
  const mbChrome = pool(mats.MAT_CHROME, 10000);
  const mbPaint = pool(mats.MAT_PAINT, 6000);

  const cy = radius; // Bottom crown touches Y = 0.0000m exact!
  const hw = tireWidth * 0.5;
  const rimR = 0.196; // Classic 15-inch restomod rim
  const outSign = isLeft ? -1 : 1; // outer face direction along X

  // 1. High-poly X-revolved Whitewall Radial Tire (68 segs = multiple of 4 -> exact Y = 0.0000m!)
  const tireProf = [
    [-hw * 0.65, rimR - 0.005],
    [-hw * 0.90, rimR + 0.022],
    [-hw * 0.98, rimR + 0.058], // whitewall band outer/inner
    [-hw * 0.94, rimR + 0.088],
    [-hw * 0.78, radius - 0.012],
    [-hw * 0.52, radius - 0.002],
    [-hw * 0.42, radius - 0.010], // rain groove 1
    [-hw * 0.30, radius - 0.001],
    [-hw * 0.10, radius],
    [0.0,        radius - 0.009], // center groove
    [hw * 0.10,  radius],
    [hw * 0.30,  radius - 0.001],
    [hw * 0.42,  radius - 0.010], // rain groove 2
    [hw * 0.52,  radius - 0.002],
    [hw * 0.78,  radius - 0.012],
    [hw * 0.94,  rimR + 0.088],
    [hw * 0.98,  rimR + 0.058],
    [hw * 0.90,  rimR + 0.022],
    [hw * 0.65,  rimR - 0.005],
  ];
  addRevolvedX(mbTire, cx, cy, cz, tireProf, 68, C.tireRubber, {
    clampMinY: 0.0,
    ringColorFn: (s) => {
      // Paint classic cream-ivory Whitewall band on the outward-facing sidewall!
      if (isLeft && (s === 1 || s === 2 || s === 3)) return C.whitewall;
      if (!isLeft && (s === 15 || s === 16 || s === 17)) return C.whitewall;
      return C.tireRubber;
    },
  });

  // 2. Deep-Dish Sunset-Orange Painted Steel Rim + Polished Chrome Beauty Trim Ring
  const rimProf = [
    [-hw * 0.68, rimR + 0.003],
    [-hw * 0.68, rimR - 0.022],
    [-hw * 0.25, rimR - 0.042],
    [hw * 0.25,  rimR - 0.042],
    [hw * 0.68,  rimR - 0.022],
    [hw * 0.68,  rimR + 0.003],
  ];
  addRevolvedX(mbPaint, cx, cy, cz, rimProf, 56, C.bodyOrange);

  // Outer Chrome Beauty Trim Lip
  const lipX = cx + outSign * hw * 0.66;
  addRevolvedX(mbChrome, lipX, cy, cz, [
    [-0.012, rimR + 0.005],
    [-0.012, rimR - 0.020],
    [0.012,  rimR - 0.020],
    [0.012,  rimR + 0.005],
  ], 56, C.chrome);

  // 10 Slotted Porsche-356 / Vocho Restomod Dish Spokes connecting center disk to rim barrel
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI * 2 * i) / 10;
    mbPaint.addTube([
      [cx + outSign * 0.032, cy + 0.095 * Math.sin(a), cz + 0.095 * Math.cos(a)],
      [cx + outSign * 0.020, cy + (rimR - 0.034) * Math.sin(a), cz + (rimR - 0.034) * Math.cos(a)],
    ], 0.014, 8, C.bodyOrange);
  }

  // 3. Mirror-Polished Domed Chrome "Baby Moon" Hubcap on the outer wheel face!
  const moonProf = [];
  for (let k = 0; k <= 9; k++) {
    const t = k / 9;
    const ang = t * Math.PI * 0.5;
    const xo = outSign * (0.028 + 0.046 * Math.cos(ang));
    const rr = 0.112 * Math.sin(ang);
    moonProf.push([xo, rr]);
  }
  if (isLeft) moonProf.reverse();
  addRevolvedX(mbChrome, cx, cy, cz, moonProf, 44, C.chrome);

  // 4. Inner Drilled Stainless Disc Brake Rotor + Radial Gold Restomod Caliper + Axle Spindle
  const inX = cx - outSign * (hw * 0.42);
  addRevolvedX(mbChrome, inX, cy, cz, [
    [-0.006, 0.055],
    [-0.006, 0.145],
    [0.006,  0.145],
    [0.006,  0.055],
    [-0.006, 0.055],
  ], 40, C.brushedSteel);
  for (let v = 0; v < 12; v++) {
    const va = (Math.PI * 2 * v) / 12;
    addRevolvedX(
      mbChrome,
      inX,
      cy + 0.112 * Math.sin(va),
      cz + 0.112 * Math.cos(va),
      [[-0.008, 0], [-0.008, 0.006], [0.008, 0.006], [0.008, 0]],
      6,
      C.anodizedGold
    );
  }
  const calA = cz > 0 ? Math.PI * 0.82 : Math.PI * 0.22;
  const calRings = [-0.048, -0.016, 0.016, 0.048].map((dz, idx) => {
    const sc = (idx === 0 || idx === 3) ? 0.76 : 1.0;
    return makeClosedSection(inX, cy + 0.128 * Math.sin(calA), cz + 0.128 * Math.cos(calA) + dz, 0.026 * sc, 0.034 * sc, 10);
  });
  addLoftRings(mbChrome, calRings, C.anodizedGold);
}

function buildV63() {
  const entry = loadEntry("V63");
  const scene = new GltfSceneBuilder("V63_Vocho_Clasico_Guadalajara_Restomod");

  // Warm Zero-Blue PBR Materials
  const MAT_PAINT = scene.addMaterial("Vocho_TwoTone_Gloss_Enamel", {
    roughnessFactor: 0.22,
    metallicFactor: 0.28,
  });
  const MAT_CHROME = scene.addMaterial("Mirror_Chrome_And_Billet", {
    roughnessFactor: 0.14,
    metallicFactor: 0.94,
  });
  const MAT_RUBBER = scene.addMaterial("Whitewall_Rubber_And_Chassis", {
    roughnessFactor: 0.80,
    metallicFactor: 0.04,
  });
  const MAT_LEATHER = scene.addMaterial("Cognac_Quilted_Leather_Parota", {
    roughnessFactor: 0.62,
    metallicFactor: 0.04,
  });
  const MAT_GLASS = scene.addMaterial("Vintage_Warm_Tinted_Cab_Glass", {
    baseColorFactor: [1.0, 0.94, 0.85, 0.34],
    roughnessFactor: 0.08,
    metallicFactor: 0.15,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const MAT_LIGHTS = scene.addMaterial("Warm_Halo_Head_And_Ruby_Tail", {
    roughnessFactor: 0.14,
    metallicFactor: 0.08,
    emissiveFactor: [0.94, 0.58, 0.20],
  });

  const mats = { MAT_PAINT, MAT_CHROME, MAT_RUBBER, MAT_LEATHER, MAT_GLASS, MAT_LIGHTS };

  // Strict Zero-Blue Guadalajara Chapultepec Vocho Restomod Palette
  const C = {
    bodyOrange: hexToLinear("#F25F14"),
    coveIvory: hexToLinear("#F3E5CC"),
    whitewall: hexToLinear("#F4E7D0"),
    tireRubber: hexToLinear("#1D1A18"),
    chassisDark: hexToLinear("#24201D"),
    chrome: hexToLinear("#ECE5DC"),
    brushedSteel: hexToLinear("#C4BBB0"),
    anodizedGold: hexToLinear("#D89B3C"),
    leatherCognac: hexToLinear("#8E4822"),
    leatherPiping: hexToLinear("#EDE0C9"),
    parotaSlat: hexToLinear("#7A4624"),
    steeringIvory: hexToLinear("#F2E4CB"),
    smokedGlass: hexToLinear("#C99E72"),
    headlightWarm: hexToLinear("#FFE4AC"),
    amberSignal: hexToLinear("#FF8C14"),
    tailRuby: hexToLinear("#DC241A"),
  };

  const partGroups = {};
  for (const partName of entry.requiredParts) {
    const grp = scene.createMeshGroup(partName);
    partGroups[partName] = { grp, pool: makePrimPool(grp) };
  }

  // =========================================================================
  // 1..4. FOUR INDIVIDUALLY NAMED ROTATING WHEELS (grounded cleanly at Y = 0.0000m!)
  // =========================================================================
  buildVochoWheel(partGroups.wheel_fl.pool, mats, C, -0.66, 0.315, +1.20, 0.185, true);
  buildVochoWheel(partGroups.wheel_fr.pool, mats, C, +0.66, 0.315, +1.20, 0.185, false);
  buildVochoWheel(partGroups.wheel_rl.pool, mats, C, -0.66, 0.315, -1.20, 0.205, true);
  buildVochoWheel(partGroups.wheel_rr.pool, mats, C, +0.66, 0.315, -1.20, 0.205, false);

  // =========================================================================
  // 5. chassis_body_curved — Open-cockpit lower Beetle body tub, sloping frunk
  //    hood, rounded louvered rear decklid, domed roof & curved pillars, 4
  //    compound-curved teardrop fenders, running boards, chrome blade bumpers
  //    with overriders, flat-4 engine & exhausts, and vintage roof canastilla!
  // =========================================================================
  {
    const pool = partGroups.chassis_body_curved.pool;
    const mbBody = pool(MAT_PAINT, 30000);
    const mbChrome = pool(MAT_CHROME, 22000);
    const mbRubber = pool(MAT_RUBBER, 10000);
    const mbWood = pool(MAT_LEATHER, 6000);

    // A) Lower Body Tub + Sloping Rounded Frunk Hood + Rear Louvered Fastback Decklid
    //    (Across cabin Z in [-0.82, +0.54], cross-section dips down in the middle to Y=0.25m
    //    creating a genuine HOLLOW open cabin tub so all windows look straight into the interior!)
    //    Station spec: [z, yBot, ySideTop, yCenterTop, halfWBot, halfWTop]
    const rawTubStations = [
      [-1.92, 0.27, 0.33, 0.35, 0.22, 0.20],
      [-1.84, 0.25, 0.44, 0.49, 0.38, 0.35],
      [-1.70, 0.24, 0.58, 0.65, 0.46, 0.43],
      [-1.50, 0.24, 0.72, 0.80, 0.51, 0.48],
      [-1.28, 0.24, 0.84, 0.90, 0.54, 0.52],
      [-1.02, 0.24, 0.88, 0.92, 0.56, 0.55],
      [-0.86, 0.24, 0.89, 0.91, 0.58, 0.57],
      [-0.78, 0.24, 0.88, 0.30, 0.59, 0.58],
      [-0.50, 0.23, 0.88, 0.27, 0.60, 0.59],
      [-0.15, 0.23, 0.88, 0.27, 0.61, 0.60],
      [ 0.20, 0.23, 0.88, 0.27, 0.60, 0.59],
      [ 0.46, 0.24, 0.89, 0.30, 0.58, 0.57],
      [ 0.56, 0.24, 0.90, 0.92, 0.56, 0.54],
      [ 0.78, 0.24, 0.85, 0.89, 0.53, 0.49],
      [ 1.05, 0.24, 0.78, 0.83, 0.49, 0.44],
      [ 1.32, 0.24, 0.68, 0.74, 0.45, 0.39],
      [ 1.56, 0.25, 0.55, 0.61, 0.40, 0.33],
      [ 1.74, 0.27, 0.42, 0.47, 0.32, 0.25],
      [ 1.85, 0.29, 0.34, 0.36, 0.18, 0.14],
    ];
    // Subdivide longitudinal stations 2x for ultra-smooth body curvature & crisp two-tone cove lines
    const tubStations = [];
    for (let k = 0; k < rawTubStations.length - 1; k++) {
      const a = rawTubStations[k];
      const b = rawTubStations[k + 1];
      tubStations.push(a);
      tubStations.push(a.map((v, idx) => (v + b[idx]) * 0.5));
    }
    tubStations.push(rawTubStations[rawTubStations.length - 1]);

    const nTubCols = 56;
    const tubRings = tubStations.map(([z, yBot, ySide, yCtr, wBot, wTop]) => {
      const ring = [];
      for (let i = 0; i <= nTubCols; i++) {
        const a = (Math.PI * 2 * i) / nTubCols;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        let x, y;
        if (sa >= 0) {
          const centerWeight = Math.pow(sa, 2.2);
          const sideArch = Math.pow(Math.abs(ca), 0.75);
          x = Math.sign(ca) * sideArch * wTop;
          if (yCtr < ySide - 0.15) {
            const wallBand = Math.abs(ca);
            if (wallBand > 0.78) {
              x = Math.sign(ca) * wTop * (0.86 + 0.14 * ((wallBand - 0.78) / 0.22));
              y = ySide;
            } else {
              x = ca * (wTop * 0.86 / 0.78);
              y = yCtr + (ySide - yCtr) * Math.pow(wallBand / 0.78, 8.0);
            }
          } else {
            y = ySide * (1.0 - centerWeight) + yCtr * centerWeight + 0.03 * Math.sin(Math.PI * Math.abs(ca));
          }
        } else {
          x = Math.sign(ca) * Math.pow(Math.abs(ca), 0.80) * (wBot + (wTop - wBot) * (1 + sa));
          y = yBot + (ySide - yBot) * (1.0 - Math.pow(-sa, 0.82));
        }
        ring.push([x, y, z]);
      }
      return ring;
    });

    addLoftRings(mbBody, tubRings, C.bodyOrange, {
      colorFn: (_v, _u, p) => {
        const zNorm = (p[2] - 0.05) / 1.05;
        const coveTop = 0.79 - 0.12 * (zNorm * zNorm);
        const inCove = Math.abs(zNorm) < 0.96 && p[1] > 0.34 && p[1] < coveTop && Math.abs(p[0]) > 0.47;
        return inCove ? C.coveIvory : C.bodyOrange;
      },
    });

    // B) Iconic Domed Curved Vocho Roof Cap (Z = -0.92 .. +0.44, Y = 1.29 .. 1.47m)
    const roofSpecs = [
      [-0.92, 1.30, 0.45, 0.05],
      [-0.74, 1.34, 0.49, 0.08],
      [-0.50, 1.36, 0.51, 0.10],
      [-0.20, 1.37, 0.52, 0.11],
      [ 0.10, 1.36, 0.50, 0.09],
      [ 0.32, 1.33, 0.47, 0.06],
      [ 0.44, 1.29, 0.44, 0.03],
    ];
    const roofOuterRings = roofSpecs.map(([z, yBase, hw, arch]) => {
      const ring = [];
      for (let i = 0; i <= 28; i++) {
        const u = -1 + (2 * i) / 28;
        ring.push([u * hw, yBase + arch * (1 - u * u), z]);
      }
      return ring;
    });
    addLoftRings(mbBody, roofOuterRings, C.bodyOrange, { flipNormals: true });
    const headlinerRings = roofSpecs.map(([z, yBase, hw, arch]) => {
      const ring = [];
      for (let i = 0; i <= 18; i++) {
        const u = -1 + (2 * i) / 18;
        ring.push([u * (hw - 0.02), yBase + arch * (1 - u * u) - 0.018, z]);
      }
      return ring;
    });
    addLoftRings(mbBody, headlinerRings, C.coveIvory, { flipNormals: false });

    // Curved A-Pillars, B-Pillars & Flush Sweeping Vocho Fastback C-Pillars + Rain Gutters!
    for (const s of [-1, 1]) {
      mbBody.addTube([
        [s * 0.54, 0.89, 0.56],
        [s * 0.49, 1.10, 0.49],
        [s * 0.44, 1.29, 0.44],
      ], 0.028, 10, C.bodyOrange);
      mbBody.addTube([
        [s * 0.58, 0.88, -0.22],
        [s * 0.54, 1.12, -0.22],
        [s * 0.51, 1.36, -0.22],
      ], 0.022, 8, C.bodyOrange);
      // Flush contoured fastback C-pillar connecting roof corner (-0.90, 1.30) cleanly into rear sill (-1.28, 0.88)
      mbBody.addTube([
        [s * 0.44, 1.30, -0.90],
        [s * 0.47, 1.10, -1.10],
        [s * 0.49, 0.88, -1.28],
      ], 0.044, 12, C.bodyOrange);
      mbChrome.addTube([
        [s * 0.44, 1.29, 0.44],
        [s * 0.52, 1.37, -0.20],
        [s * 0.45, 1.30, -0.90],
        [s * 0.49, 0.89, -1.28],
      ], 0.008, 7, C.chrome);
      mbChrome.addTube([
        [s * 0.36, 0.52, 1.56],
        [s * 0.55, 0.78, 0.75],
        [s * 0.60, 0.85, -0.15],
        [s * 0.56, 0.83, -1.05],
      ], 0.0085, 7, C.chrome);
    }
    // Central Chrome Frunk Hood Trim Strip & Twin Chrome Windshield Wipers
    mbChrome.addTube([[0, 0.925, 0.60], [0, 0.835, 1.05], [0, 0.620, 1.55], [0, 0.460, 1.76]], 0.009, 8, C.chrome);
    for (const wx of [-0.22, 0.12]) {
      mbChrome.addTube([[wx, 0.91, 0.56], [wx + 0.16, 1.06, 0.52]], 0.005, 6, C.chrome);
    }

    // C) 4 Compound-Curved Bulbous Teardrop Vocho Fenders (Higher-Resolution 36x20 Loft!)
    const buildVochoFender = (side, axleZ, isFront) => {
      const rings = [];
      const nArc = 36;
      const aStart = isFront ? Math.PI * 0.04 : Math.PI * 0.14;
      const aEnd = isFront ? Math.PI * 0.90 : Math.PI * 0.96;
      for (let k = 0; k <= nArc; k++) {
        const t = k / nArc;
        const a = aStart + (aEnd - aStart) * t;
        const rArch = 0.395 + 0.035 * Math.sin(Math.PI * t);
        const cz = axleZ + Math.cos(a) * rArch * (isFront ? 1.16 : 1.12);
        const cy = 0.315 + Math.sin(a) * rArch;
        const xInner = side * 0.45;
        const xOuter = side * (isFront ? 0.775 : 0.795);
        const ring = [];
        const nSec = 20;
        for (let i = 0; i <= nSec; i++) {
          const u = i / nSec;
          const x = xInner + (xOuter - xInner) * Math.sin(u * Math.PI * 0.5);
          const crown = 0.055 * Math.sin(Math.PI * Math.pow(u, 0.8)) - (u > 0.88 ? 0.028 * ((u - 0.88) / 0.12) : 0);
          const radScale = 1.0 + crown / rArch;
          const py = Math.max(0.18, 0.315 + (cy - 0.315) * radScale);
          const pz = axleZ + (cz - axleZ) * radScale;
          ring.push([x, py, pz]);
        }
        rings.push(ring);
      }
      addLoftRings(mbBody, rings, C.bodyOrange, { flipNormals: side < 0 });
      const seamPts = rings.map((r) => r[1]);
      mbRubber.addTube(seamPts, 0.0075, 6, C.tireRubber);
    };

    buildVochoFender(-1, +1.20, true);
    buildVochoFender(+1, +1.20, true);
    buildVochoFender(-1, -1.20, false);
    buildVochoFender(+1, -1.20, false);

    // D) Ribbed Rubber & Chrome-Trim Running Boards (Estribos) connecting front & rear fenders
    for (const s of [-1, 1]) {
      const rbRings = [-0.82, -0.40, 0.0, 0.40, 0.82].map((z) =>
        makeClosedSection(s * 0.68, 0.215, z, 0.105, 0.018, 12, { power: 0.6 })
      );
      addLoftRings(mbRubber, rbRings, C.tireRubber);
      mbChrome.addTube([[s * 0.785, 0.215, -0.82], [s * 0.785, 0.215, 0.82]], 0.009, 8, C.chrome);
    }

    // E) Front & Rear Curved Chrome Blade Bumpers + Vertical Overriders (Topes) & Towel-Bar Rails!
    for (const zSign of [1, -1]) {
      const zCenter = zSign > 0 ? 1.98 : -2.04;
      const bladeRings = [];
      for (let k = 0; k <= 20; k++) {
        const u = -1 + (2 * k) / 20;
        const bx = u * 0.74;
        const bz = zCenter - zSign * 0.18 * (u * u);
        const ring = [];
        for (let i = 0; i <= 8; i++) {
          const a = -Math.PI * 0.5 + (Math.PI * i) / 8;
          ring.push([bx, 0.34 + Math.sin(a) * 0.052, bz + zSign * Math.cos(a) * 0.028]);
        }
        bladeRings.push(ring);
      }
      addLoftRings(mbChrome, bladeRings, C.chrome, { flipNormals: zSign < 0 });

      // Bumper iron mounting brackets + 2 Vertical Chrome Overriders + Classic Towel-Bar Rail
      for (const s of [-1, 1]) {
        const ox = s * 0.38;
        const oz = zCenter - zSign * 0.05;
        mbRubber.addTube([[ox, 0.33, oz - zSign * 0.24], [ox, 0.34, oz]], 0.016, 8, C.chassisDark);
        const ovRings = [0.26, 0.34, 0.43, 0.49].map((y, idx) => {
          const sc = (idx === 0 || idx === 3) ? 0.65 : 1.0;
          return makeClosedSection(ox, y, oz + zSign * 0.022, 0.026 * sc, 0.018, 12);
        });
        addLoftRings(mbChrome, ovRings, C.chrome);
      }
      mbChrome.addTube([
        [-0.38, 0.46, zCenter - zSign * 0.03],
        [0.0, 0.47, zCenter + zSign * 0.02],
        [0.38, 0.46, zCenter - zSign * 0.03],
      ], 0.012, 10, C.chrome);
    }

    // F) Rear Decklid Cooling Louvers, Air-Cooled Flat-4 Muffler & Twin Chrome Peashooter Tailpipes!
    for (let lv = 0; lv < 10; lv++) {
      const lx = -0.22 + (0.44 * lv) / 9;
      mbRubber.addTube([[lx, 0.87, -1.04], [lx, 0.80, -1.24]], 0.0055, 6, C.chassisDark);
    }
    // Transverse air-cooled muffler drum under rear apron + twin chrome peashooters!
    addRevolvedX(mbRubber, 0.0, 0.24, -1.78, [[-0.28, 0], [-0.28, 0.065], [0.28, 0.065], [0.28, 0]], 16, C.chassisDark);
    for (const s of [-1, 1]) {
      mbChrome.addTube([[s * 0.21, 0.23, -1.80], [s * 0.21, 0.23, -2.10]], 0.019, 12, C.chrome);
      // Chrome door handles & round swan-neck side mirrors
      mbChrome.addTube([[s * 0.605, 0.74, -0.10], [s * 0.635, 0.74, -0.10], [s * 0.635, 0.74, 0.04], [s * 0.605, 0.74, 0.04]], 0.008, 7, C.chrome);
      mbChrome.addTube([[s * 0.56, 0.90, 0.36], [s * 0.69, 0.97, 0.34]], 0.007, 7, C.chrome);
      mbChrome.addSphere(s * 0.70, 0.98, 0.34, 0.048, 0.048, 0.018, 10, 14, C.chrome);
    }

    // G) Vintage Chrome & Parota-Wood-Slat Rooftop Luggage Rack (Canastilla)
    mbChrome.addTube([
      [-0.42, 1.48, -0.78], [0.42, 1.48, -0.78], [0.42, 1.48, 0.18], [-0.42, 1.48, 0.18], [-0.42, 1.48, -0.78],
    ], 0.010, 8, C.chrome);
    mbChrome.addTube([
      [-0.40, 1.54, -0.75], [0.40, 1.54, -0.75], [0.40, 1.54, 0.15], [-0.40, 1.54, 0.15], [-0.40, 1.54, -0.75],
    ], 0.0085, 8, C.chrome);
    for (const s of [-1, 1]) {
      for (const rz of [-0.68, 0.08]) {
        mbChrome.addTube([[s * 0.48, 1.34, rz], [s * 0.42, 1.48, rz], [s * 0.40, 1.54, rz]], 0.008, 7, C.chrome);
      }
    }
    for (let sl = 0; sl < 6; sl++) {
      const sx = -0.34 + (0.68 * sl) / 5;
      mbWood.addTube([[sx, 1.475, -0.75], [sx, 1.475, 0.15]], 0.012, 8, C.parotaSlat);
    }
    // Vintage Rounded Cognac-Leather Travel Trunk strapped onto the Rooftop Canastilla!
    const trunkRings = [-0.62, -0.58, -0.35, -0.12, -0.08].map((z, idx) => {
      const sc = (idx === 0 || idx === 4) ? 0.88 : 1.0;
      return makeClosedSection(0.04, 1.565, z, 0.28 * sc, 0.082 * sc, 20, { power: 0.55 });
    });
    addLoftRings(mbWood, trunkRings, C.leatherCognac);
    for (const bx of [-0.14, 0.22]) {
      mbChrome.addTube([
        [bx, 1.485, -0.61], [bx, 1.652, -0.59], [bx, 1.652, -0.11], [bx, 1.485, -0.09],
      ], 0.008, 7, C.anodizedGold);
    }
  }

  // =========================================================================
  // 6. cabin_interior_seats — 2 Pleated Cognac-Leather Front Bucket Seats,
  //    Rear Bench, Body-Color Metal Vocho Dashboard with Chrome Speedometer,
  //    2-Spoke Ivory Steering Wheel + Horn Ring, and Swan-Neck Shifter!
  // =========================================================================
  {
    const pool = partGroups.cabin_interior_seats.pool;
    const mbLeather = pool(MAT_LEATHER, 18000);
    const mbChrome = pool(MAT_CHROME, 12000);
    const mbPaint = pool(MAT_PAINT, 6000);
    const mbGlow = pool(MAT_LIGHTS, 2000);

    // Helper: sculpted pleated leather cushion loft
    const buildPleatedCushion = (cx, y0, z0, w, h, d, tiltZ, nPleats) => {
      const rings = [];
      for (let k = 0; k <= nPleats; k++) {
        const t = k / nPleats;
        const pleat = 0.008 * Math.abs(Math.sin(t * Math.PI * 7));
        const rx = w * 0.5 * (1.0 - 0.10 * Math.pow(2 * t - 1, 4));
        const ry = (h * 0.5 + pleat) * (1.0 - 0.08 * Math.pow(2 * t - 1, 4));
        const py = y0 + (t - 0.5) * d * Math.sin(tiltZ);
        const pz = z0 + (t - 0.5) * d * Math.cos(tiltZ);
        rings.push(makeClosedSection(cx, py, pz, rx, ry, 18, { power: 0.72 }));
      }
      addLoftRings(mbLeather, rings, C.leatherCognac);
    };

    // A) Left & Right Front Cognac-Leather Bucket Seats (X = ±0.26, Z = -0.05)
    for (const s of [-1, 1]) {
      const sx = s * 0.26;
      // Bottom squab cushion + reclined backrest + headrest on twin chrome posts
      buildPleatedCushion(sx, 0.42, 0.02, 0.42, 0.11, 0.44, -0.08, 16);
      buildPleatedCushion(sx, 0.70, -0.18, 0.40, 0.10, 0.52, 1.36, 18);
      buildPleatedCushion(sx, 1.04, -0.27, 0.24, 0.08, 0.16, 1.40, 8);
      mbChrome.addTube([[sx - 0.07, 0.92, -0.25], [sx - 0.07, 1.02, -0.27]], 0.008, 6, C.chrome);
      mbChrome.addTube([[sx + 0.07, 0.92, -0.25], [sx + 0.07, 1.02, -0.27]], 0.008, 6, C.chrome);
    }

    // B) Rear Pleated Cognac-Leather Bench Seat (Z = -0.64)
    buildPleatedCushion(0.0, 0.45, -0.56, 0.92, 0.11, 0.38, -0.06, 18);
    buildPleatedCushion(0.0, 0.73, -0.74, 0.90, 0.10, 0.46, 1.34, 18);

    // C) Classic Painted-Metal Vocho Curved Dashboard (Z = +0.46, Y = 0.70..0.88)
    const dashRings = [-0.50, -0.25, 0.0, 0.25, 0.50].map((x) =>
      makeClosedSection(x, 0.80, 0.46 - 0.03 * (x * x), 0.07, 0.09, 14, { power: 0.7 })
    );
    // Loft along X using stations
    const dashAlongX = [];
    for (let k = 0; k <= 16; k++) {
      const x = -0.51 + (1.02 * k) / 16;
      const ring = [];
      for (let i = 0; i <= 14; i++) {
        const a = (Math.PI * 2 * i) / 14;
        ring.push([x, 0.80 + Math.sin(a) * 0.085, 0.46 + Math.cos(a) * 0.065]);
      }
      dashAlongX.push(ring);
    }
    addLoftRings(mbPaint, dashAlongX, C.bodyOrange);

    // Large Central Round Chrome Vocho Speedometer Pod (in front of left driver X = -0.26) + Warm Dial
    addRevolvedX(mbChrome, -0.26, 0.82, 0.40, [[0, 0], [0, 0.072], [0.025, 0.072]], 20, C.chrome);
    mbChrome.addCylinder(-0.26, 0.82, 0.39, 0.072, 0.072, 0.02, 20, C.chrome);
    mbGlow.addSphere(-0.26, 0.82, 0.395, 0.060, 0.060, 0.012, 8, 16, C.headlightWarm);
    // Vintage Chrome Radio Grille & Passenger Grab Handle
    mbChrome.addTube([[0.16, 0.81, 0.40], [0.18, 0.81, 0.35], [0.38, 0.81, 0.35], [0.40, 0.81, 0.40]], 0.009, 8, C.chrome);

    // D) Classic Thin-Rim Ivory 2-Spoke Steering Wheel + Half-Moon Chrome Horn Ring (X = -0.26, Y = 0.80, Z = +0.22)
    const swX = -0.26, swY = 0.81, swZ = 0.22;
    mbChrome.addTube([[swX, 0.64, 0.46], [swX, swY, swZ]], 0.018, 10, C.chrome);
    const wheelRimPts = [];
    const hornRingPts = [];
    for (let i = 0; i <= 32; i++) {
      const a = (Math.PI * 2 * i) / 32;
      const rx = Math.cos(a) * 0.185;
      const ry = Math.sin(a) * 0.185;
      // Tilted steering plane (tilted ~28 deg toward driver)
      wheelRimPts.push([swX + rx, swY + ry * 0.88, swZ + ry * 0.47]);
      if (i >= 16) {
        hornRingPts.push([swX + Math.cos(a) * 0.125, swY + Math.sin(a) * 0.125 * 0.88, swZ + Math.sin(a) * 0.125 * 0.47 - 0.01]);
      }
    }
    mbLeather.addTube(wheelRimPts, 0.012, 10, C.steeringIvory);
    mbChrome.addTube(hornRingPts, 0.0055, 7, C.chrome);
    mbLeather.addTube([[swX - 0.18, swY, swZ], [swX + 0.18, swY, swZ]], 0.014, 8, C.steeringIvory);
    mbChrome.addSphere(swX, swY, swZ - 0.01, 0.038, 0.038, 0.025, 8, 12, C.chrome);

    // E) Long Swan-Neck Floor Gear Shifter with Ivory Knob + Handbrake
    mbChrome.addTube([[0.0, 0.26, 0.18], [0.0, 0.44, 0.20], [-0.03, 0.58, 0.12]], 0.0085, 8, C.chrome);
    mbLeather.addSphere(-0.03, 0.60, 0.12, 0.024, 0.024, 0.024, 8, 12, C.steeringIvory);
    mbLeather.addTube([[0.0, 0.26, -0.08], [0.0, 0.36, 0.04]], 0.012, 8, C.tireRubber);
  }

  // =========================================================================
  // 7. glass_windshield_tinted — Alpha-blended vintage warm-tinted windshield,
  //    iconic oval rear window, door windows + vent wings & quarter windows
  //    (transparently revealing the entire cognac-leather & ivory interior!)
  // =========================================================================
  {
    const pool = partGroups.glass_windshield_tinted.pool;
    const mbGlass = pool(MAT_GLASS, 14000);

    // A) Curved Raked Front Windshield (Z = +0.55 at cowl -> +0.43 at roof header, Y = 0.89 .. 1.30)
    const wsRings = [];
    for (let k = 0; k <= 14; k++) {
      const v = k / 14;
      const y = 0.89 + v * 0.41;
      const zBase = 0.55 - v * 0.12;
      const hw = 0.52 - v * 0.08;
      const ring = [];
      for (let i = 0; i <= 20; i++) {
        const u = -1 + (2 * i) / 20;
        ring.push([u * hw, y, zBase + 0.045 * (1 - u * u)]);
      }
      wsRings.push(ring);
    }
    addLoftRings(mbGlass, wsRings, C.smokedGlass);

    // B) Iconic Curved Oval/Panoramic Rear Fastback Window (Z = -1.28 at sill -> -0.86 at roof, Y = 0.90 .. 1.30)
    const rwRings = [];
    for (let k = 0; k <= 16; k++) {
      const v = k / 16;
      const y = 0.90 + v * 0.40;
      const zBase = -1.28 + v * 0.42;
      // Oval width taper at bottom & top
      const ovalProfile = Math.sin(Math.PI * (0.12 + 0.76 * v));
      const hw = 0.43 * ovalProfile;
      const ring = [];
      for (let i = 0; i <= 20; i++) {
        const u = -1 + (2 * i) / 20;
        ring.push([u * hw, y, zBase - 0.05 * (1 - u * u)]);
      }
      rwRings.push(ring);
    }
    addLoftRings(mbGlass, rwRings, C.smokedGlass, { flipNormals: true });

    // C) Left & Right Side Door Windows + Rear Quarter Windows (Z = -0.84 .. +0.48, Y = 0.88 .. 1.34)
    for (const s of [-1, 1]) {
      const sideRings = [];
      for (let k = 0; k <= 18; k++) {
        const t = k / 18;
        const z = -0.84 + t * 1.30;
        // Top follows arched Vocho roofline!
        const yTop = 1.29 + 0.075 * Math.sin(Math.PI * t);
        const xBot = s * (0.56 - 0.04 * Math.pow(2 * t - 1, 2));
        const xTop = s * (0.49 - 0.04 * Math.pow(2 * t - 1, 2));
        const ring = [];
        for (let i = 0; i <= 8; i++) {
          const v = i / 8;
          ring.push([
            xBot + (xTop - xBot) * v + s * 0.012 * Math.sin(Math.PI * v),
            0.88 + (yTop - 0.88) * v,
            z,
          ]);
        }
        sideRings.push(ring);
      }
      addLoftRings(mbGlass, sideRings, C.smokedGlass, { flipNormals: s < 0 });
    }
  }

  // =========================================================================
  // 8. lights_head_tail — Sloping Round 7-Inch Chrome-Bezel Vocho Fender
  //    Headlights with Warm Halo Rings, Fender-Top Bullet Blinkers, Teardrop
  //    Ruby-Red/Amber Rear Fender Taillights & Pope's-Nose Plate Lamp!
  // =========================================================================
  {
    const pool = partGroups.lights_head_tail.pool;
    const mbChrome = pool(MAT_CHROME, 10000);
    const mbEmit = pool(MAT_LIGHTS, 10000);

    for (const s of [-1, 1]) {
      // A) Classic Sloping Round Chrome-Bezel Fender Headlights (X = ±0.59, Y = 0.56, Z = +1.63)
      const hx = s * 0.59, hy = 0.56, hz = 1.63;
      const bucketRings = [-0.10, -0.04, 0.02, 0.05].map((dz, idx) => {
        const r = [0.065, 0.112, 0.124, 0.118][idx];
        return makeClosedSection(hx, hy - dz * 0.18, hz + dz, r, r * 1.06, 24);
      });
      addLoftRings(mbChrome, bucketRings, C.chrome);
      mbEmit.addSphere(hx, hy - 0.008, hz + 0.045, 0.102, 0.108, 0.028, 12, 20, C.headlightWarm);
      mbEmit.addSphere(hx, hy - 0.008, hz + 0.062, 0.042, 0.042, 0.020, 8, 14, C.amberSignal);

      // B) Front Fender-Top Chrome Bullet Amber Turn Indicators (X = ±0.59, Y = 0.77, Z = +1.25)
      const bx = s * 0.59, by = 0.77, bz = 1.25;
      const blinkRings = [-0.08, -0.02, 0.04, 0.07].map((dz, idx) => {
        const r = [0.012, 0.028, 0.032, 0.024][idx];
        return makeClosedSection(bx, by, bz + dz, r, r * 0.85, 14);
      });
      addLoftRings(mbChrome, blinkRings, C.chrome);
      mbEmit.addSphere(bx, by, bz + 0.068, 0.022, 0.019, 0.018, 8, 12, C.amberSignal);

      // C) Rear Fender Chrome-Bezel Teardrop Ruby-Red & Amber Taillights (X = ±0.61, Y = 0.56, Z = -1.66)
      const tx = s * 0.61, ty = 0.56, tz = -1.66;
      const tailPodRings = [0.08, 0.02, -0.03, -0.06].map((dz, idx) => {
        const rx = [0.035, 0.056, 0.058, 0.048][idx];
        const ry = [0.055, 0.092, 0.096, 0.080][idx];
        return makeClosedSection(tx, ty + dz * 0.25, tz + dz, rx, ry, 18);
      });
      addLoftRings(mbChrome, tailPodRings, C.chrome);
      // Upper Amber Turn Lens + Lower Ruby-Red Brake/Tail Lens
      mbEmit.addSphere(tx, ty + 0.028, tz - 0.055, 0.042, 0.036, 0.022, 8, 14, C.amberSignal);
      mbEmit.addSphere(tx, ty - 0.034, tz - 0.062, 0.044, 0.044, 0.024, 10, 16, C.tailRuby);
    }

    // D) Central Rear Decklid Chrome "Pope's Nose" License Plate Lamp Housing
    const noseRings = [0.04, 0.0, -0.04].map((dz, idx) =>
      makeClosedSection(0.0, 0.55 + idx * 0.01, -1.85 + dz, 0.068 - idx * 0.012, 0.034, 14)
    );
    addLoftRings(mbChrome, noseRings, C.chrome);
    mbEmit.addSphere(0.0, 0.535, -1.875, 0.048, 0.014, 0.016, 6, 12, C.headlightWarm);
  }

  // Register required child nodes + V63_Root
  const childIndices = [];
  for (const partName of entry.requiredParts) {
    const idx = scene.addNode({
      name: partName,
      mesh: partGroups[partName].grp.index,
    });
    childIndices.push(idx);
  }
  scene.addNode({
    name: `${entry.id}_Root`,
    children: childIndices,
    isRoot: true,
  });

  const outGlb = path.join(__dirname, entry.glbFile);
  const stats = scene.writeGlb(outGlb);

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
    ...(entry.streetFrontAzimuthDeg !== undefined
      ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg }
      : {}),
    dimensionsM: entry.dimensionsM ?? {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [`${entry.id}_Root`, ...entry.requiredParts],
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0
      ? { entrances: entry.entrances }
      : {}),
    stats,
  };

  fs.writeFileSync(
    path.join(__dirname, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );

  console.log(
    `[BUILT] ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.vertices} verts | ${stats.nodes} nodes | ${stats.kb} KB | bboxY=[${stats.bboxMin[1]}, ${stats.bboxMax[1]}]`
  );
}

buildV63();
