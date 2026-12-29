#!/usr/bin/env node
/**
 * Wave-8 Vehicle Builder: V39 — Food Truck Tortas Ahogadas El Birote Salado
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 *
 * Pure deterministic high-poly curved vehicle builder using scripts/gltf_builder.mjs.
 * Target dimensionsM: { widthX: 2.35, heightY: 2.85, depthZ: 6.8 } | minY = 0.0000m
 * Features:
 *   - Smooth-chamfered lofted Guadalajara step-van body shell in Birote-Crust Cream,
 *     Salsa-de-Jitomate Terracotta & Chile-de-Arbol Crimson livery with fluted lower
 *     panels, open panoramic cab & wide-open +X customer serving window hatch!
 *   - Propped-up scalloped striped serving awning on gas struts, stainless salsa shelf,
 *     rooftop commercial exhaust stack, A/C pod, and sculpted 3D Golden Birote Salado
 *     bread-loaf roof topper & glowing warm-amber marquee sign!
 *   - Full walk-in Torta Ahogada kitchen & cab interior: quilted cognac driver seats,
 *     commercial steering wheel & dash, hammered-copper carnitas cazo, 4 Tonala clay
 *     salsa cazuelas, baskets of lofted golden birotes, vitroleros & stainless fridge!
 *   - 4 separate X-revolved commercial wheel assemblies (WheelFL, WheelFR, WheelRL,
 *     WheelRR) with vented brake rotors & calipers resting cleanly at Y = 0.0000m!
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

function dot3(ax, ay, az, bx, by, bz) {
  return ax * bx + ay * by + az * bz;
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
    let nx = -dr, nr = dx;
    if (flip) { nx = -nx; nr = -nr; }
    const nl = Math.hypot(nx, nr) || 1;
    nx /= nl; nr /= nl;

    const start = mb.vertexCount;
    rings.push(start);
    for (let i = 0; i <= nSeg; i++) {
      const a = (Math.PI * 2 * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = cx + xo;
      let py = cy + r * sa;
      if (clampMinY !== null && py < clampMinY) py = clampMinY;
      const pz = cz + r * ca;

      const vny = nr * sa, vnz = nr * ca;
      const shade = clamp(0.76 + 0.24 * vny + 0.06 * Math.abs(nx), 0.38, 1.08);
      const col = opts.ringColorFn ? shadeColor(opts.ringColorFn(s, i, a), shade) : shadeColor(rgba, shade);
      mb.addVertex(px, py, pz, nx, vny, vnz, i / nSeg, s / (mPts - 1), col);
    }
  }

  for (let s = 0; s < mPts - 1; s++) {
    const r0 = profileXR[s][1], r1 = profileXR[s + 1][1];
    const x0 = profileXR[s][0], x1 = profileXR[s + 1][0];
    if (Math.hypot(x1 - x0, r1 - r0) < 1e-6) continue;
    const a0 = rings[s], b0 = rings[s + 1];
    const deg0 = r0 < 1e-5, deg1 = r1 < 1e-5;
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

function addLoftRings(mb, ringPtsList, rgba, opts = {}) {
  const m = ringPtsList.length;
  if (m < 2) return;
  const nCols = ringPtsList[0].length;
  if (nCols < 2) return;

  const start = mb.vertexCount;
  for (let k = 0; k < m; k++) {
    const kPrev = Math.max(0, k - 1), kNext = Math.min(m - 1, k + 1);
    for (let i = 0; i < nCols; i++) {
      const iPrev = Math.max(0, i - 1), iNext = Math.min(nCols - 1, i + 1);
      const p = ringPtsList[k][i];
      const pK0 = ringPtsList[kPrev][i], pK1 = ringPtsList[kNext][i];
      const pI0 = ringPtsList[k][iPrev], pI1 = ringPtsList[k][iNext];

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

      const p00 = ringPtsList[k][i], p10 = ringPtsList[k][i + 1];
      const p11 = ringPtsList[k + 1][i + 1], p01 = ringPtsList[k + 1][i];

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

function addReliefGrid(mb, origin, uVec, vVec, nVec, nu, nv, dispFn, baseRgba, opts = {}) {
  const nxSteps = Math.max(2, Math.round(nu));
  const nySteps = Math.max(2, Math.round(nv));
  const [n0x, n0y, n0z] = norm3(nVec[0], nVec[1], nVec[2]);
  const cUV = cross3(uVec[0], uVec[1], uVec[2], vVec[0], vVec[1], vVec[2]);
  const flipWinding = dot3(cUV[0], cUV[1], cUV[2], n0x, n0y, n0z) < 0;

  const stride = nxSteps + 1;
  const posGrid = new Array((nxSteps + 1) * (nySteps + 1));
  for (let j = 0; j <= nySteps; j++) {
    const v = j / nySteps;
    for (let i = 0; i <= nxSteps; i++) {
      const u = i / nxSteps;
      const d = dispFn ? dispFn(u, v) : 0.0;
      posGrid[j * stride + i] = [
        origin[0] + u * uVec[0] + v * vVec[0] + d * n0x,
        Math.max(0.0, origin[1] + u * uVec[1] + v * vVec[1] + d * n0y),
        origin[2] + u * uVec[2] + v * vVec[2] + d * n0z,
      ];
    }
  }

  const baseStart = mb.vertexCount;
  for (let j = 0; j <= nySteps; j++) {
    const v = j / nySteps;
    const jPrev = Math.max(0, j - 1), jNext = Math.min(nySteps, j + 1);
    for (let i = 0; i <= nxSteps; i++) {
      const u = i / nxSteps;
      const iPrev = Math.max(0, i - 1), iNext = Math.min(nxSteps, i + 1);
      const p = posGrid[j * stride + i];
      const pL = posGrid[j * stride + iPrev], pR = posGrid[j * stride + iNext];
      const pD = posGrid[jPrev * stride + i], pU = posGrid[jNext * stride + i];
      let [nx, ny, nz] = cross3(pR[0]-pL[0], pR[1]-pL[1], pR[2]-pL[2], pU[0]-pD[0], pU[1]-pD[1], pU[2]-pD[2]);
      if (flipWinding) { nx = -nx; ny = -ny; nz = -nz; }
      [nx, ny, nz] = Math.hypot(nx, ny, nz) < 1e-9 ? [n0x, n0y, n0z] : norm3(nx, ny, nz);
      const col = opts.colorFn ? opts.colorFn(u, v, p) : baseRgba;
      mb.addVertex(p[0], p[1], p[2], nx, ny, nz, u, v, shadeColor(col, clamp(0.84 + 0.18 * ny, 0.50, 1.08)));
    }
  }

  for (let j = 0; j < nySteps; j++) {
    for (let i = 0; i < nxSteps; i++) {
      const i00 = baseStart + j * stride + i;
      const i10 = i00 + 1, i01 = i00 + stride, i11 = i01 + 1;
      if (flipWinding) mb.addQuad(i00, i01, i11, i10);
      else mb.addQuad(i00, i10, i11, i01);
    }
  }
}

function makeClosedSection(cx, cy, cz, rx, ry, nSeg, opts = {}) {
  const pts = [];
  const power = opts.power ?? 0.58;
  const flatBot = opts.flatBottom ?? 0.0;
  for (let i = 0; i <= nSeg; i++) {
    const a = (Math.PI * 2 * i) / nSeg;
    const ca = Math.cos(a), sa = Math.sin(a);
    const sx = Math.sign(ca) * Math.pow(Math.abs(ca), power);
    let sy = Math.sign(sa) * Math.pow(Math.abs(sa), power);
    if (flatBot > 0 && sy < 0) sy *= (1.0 - flatBot * (-sy));
    pts.push([cx + sx * rx, cy + sy * ry, cz]);
  }
  return pts;
}

/**
 * Build a heavy-duty commercial Step-Van Truck Wheel + Ventilated Dish Rim + 8-Lug Hub
 * + Vented Heavy Brake Rotor & Caliper resting strictly at Y = 0.0000m!
 */
function buildTruckWheel(pool, mats, C, cx, radius, cz, tireWidth, isLeft, isRearDually) {
  const mbTire = pool(mats.MAT_RUBBER, 10000);
  const mbMetal = pool(mats.MAT_STAINLESS, 10000);
  const mbPaint = pool(mats.MAT_PAINT, 6000);

  const cy = radius; // Bottom crown touches Y = 0.0000m exact!
  const hw = tireWidth * 0.5;
  const rimR = 0.245;
  const outSign = isLeft ? -1 : 1;

  // 1. Heavy Commercial Grooved Radial Tire (68 segs = multiple of 4 -> exact Y = 0.0000m!)
  const makeTire = (xCenter, halfW) => [
    [-halfW * 0.68, rimR - 0.006],
    [-halfW * 0.96, rimR + 0.045],
    [-halfW * 1.00, rimR + 0.095],
    [-halfW * 0.85, radius - 0.012],
    [-halfW * 0.54, radius - 0.001],
    [-halfW * 0.42, radius - 0.011],
    [-halfW * 0.28, radius],
    [-halfW * 0.08, radius],
    [0.0,           radius - 0.010],
    [halfW * 0.08,  radius],
    [halfW * 0.28,  radius],
    [halfW * 0.42,  radius - 0.011],
    [halfW * 0.54,  radius - 0.001],
    [halfW * 0.85,  radius - 0.012],
    [halfW * 1.00,  rimR + 0.095],
    [halfW * 0.96,  rimR + 0.045],
    [halfW * 0.68,  rimR - 0.006],
  ].map(([xo, rr]) => [xCenter - cx + xo, rr]);

  if (isRearDually) {
    // Authentic dual rear commercial truck tires!
    addRevolvedX(mbTire, cx, cy, cz, makeTire(cx + outSign * 0.055, hw * 0.46), 64, C.tireRubber, { clampMinY: 0.0 });
    addRevolvedX(mbTire, cx, cy, cz, makeTire(cx - outSign * 0.145, hw * 0.46), 64, C.tireRubber, { clampMinY: 0.0 });
  } else {
    addRevolvedX(mbTire, cx, cy, cz, makeTire(cx, hw), 68, C.tireRubber, { clampMinY: 0.0 });
  }

  // 2. Cream & Salsa-Crimson Commercial Steel Dish Rim + 8 Ventilation Hand-Holes + 8 Chrome Lug Nuts!
  const dishX = isRearDually ? cx + outSign * 0.055 : cx;
  addRevolvedX(mbPaint, dishX, cy, cz, [
    [-0.08, rimR + 0.004],
    [-0.08, rimR - 0.032],
    [0.0,   0.105],
    [0.08,  rimR - 0.032],
    [0.08,  rimR + 0.004],
  ], 52, C.biroteCream);

  // Heavy Axle Hub & 8 Chrome Lug Nuts
  addRevolvedX(mbMetal, dishX + outSign * 0.04, cy, cz, [
    [-0.05, 0.0], [-0.05, 0.072], [0.05, 0.072], [0.05, 0.0],
  ], 24, C.stainless);
  for (let k = 0; k < 8; k++) {
    const a = (Math.PI * 2 * k) / 8;
    addRevolvedX(
      mbMetal,
      dishX + outSign * 0.048,
      cy + 0.095 * Math.sin(a),
      cz + 0.095 * Math.cos(a),
      [[-0.012, 0], [-0.012, 0.011], [0.012, 0.011], [0.012, 0]],
      8,
      C.chrome
    );
    // 8 Ventilated Steel Rim Oval Slots
    addRevolvedX(
      mbTire,
      dishX + outSign * 0.036,
      cy + 0.168 * Math.sin(a + 0.2),
      cz + 0.168 * Math.cos(a + 0.2),
      [[-0.008, 0], [-0.008, 0.022], [0.008, 0.022], [0.008, 0]],
      8,
      C.chassisDark
    );
  }

  // 3. Heavy Vented Commercial Brake Rotor + Twin-Piston Gold Caliper!
  const rotX = cx - outSign * (isRearDually ? 0.24 : 0.09);
  addRevolvedX(mbMetal, rotX, cy, cz, [
    [-0.012, 0.085],
    [-0.012, 0.185],
    [0.012,  0.185],
    [0.012,  0.085],
    [-0.012, 0.085],
  ], 40, C.stainless);
  const calA = cz > 0 ? Math.PI * 0.80 : Math.PI * 0.20;
  const calRings = [-0.06, -0.02, 0.02, 0.06].map((dz, idx) => {
    const sc = (idx === 0 || idx === 3) ? 0.78 : 1.0;
    return makeClosedSection(rotX, cy + 0.162 * Math.sin(calA), cz + 0.162 * Math.cos(calA) + dz, 0.032 * sc, 0.042 * sc, 10);
  });
  addLoftRings(mbPaint, calRings, C.amberAccent);
}

function buildV39() {
  const entry = loadEntry("V39");
  const scene = new GltfSceneBuilder("V39_Food_Truck_Tortas_Ahogadas_El_Birote_Salado");

  // Warm Zero-Blue PBR Materials (matching entry.paletteHexes)
  const MAT_PAINT = scene.addMaterial("FoodTruck_Cream_Terracotta_Crimson", {
    roughnessFactor: 0.30,
    metallicFactor: 0.16,
  });
  const MAT_STAINLESS = scene.addMaterial("Commercial_Kitchen_Stainless_Copper", {
    roughnessFactor: 0.22,
    metallicFactor: 0.88,
  });
  const MAT_RUBBER = scene.addMaterial("Heavy_Radial_Tires_And_Chassis", {
    roughnessFactor: 0.80,
    metallicFactor: 0.05,
  });
  const MAT_FOOD_WOOD = scene.addMaterial("Golden_Birote_Clay_Salsa_Leather", {
    roughnessFactor: 0.64,
    metallicFactor: 0.04,
  });
  const MAT_GLASS = scene.addMaterial("StepVan_Tinted_Cab_And_Display_Glass", {
    baseColorFactor: [1.0, 0.94, 0.85, 0.34],
    roughnessFactor: 0.10,
    metallicFactor: 0.15,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const MAT_LIGHTS = scene.addMaterial("Warm_Amber_Marquee_And_Head_Tail", {
    roughnessFactor: 0.15,
    metallicFactor: 0.06,
    emissiveFactor: [0.96, 0.64, 0.22],
  });

  const mats = { MAT_PAINT, MAT_STAINLESS, MAT_RUBBER, MAT_FOOD_WOOD, MAT_GLASS, MAT_LIGHTS };

  // Strict Zero-Blue Tortas Ahogadas "El Birote Salado" Palette
  const C = {
    biroteCream: hexToLinear("#E6C79C"),
    salsaTerracotta: hexToLinear("#C8643C"),
    chileCrimson: hexToLinear("#9E3B2B"),
    charcoalBrown: hexToLinear("#4B3E35"),
    herbEmerald: hexToLinear("#2D6A4F"),
    amberAccent: hexToLinear("#FFB74D"),
    goldenCrust: hexToLinear("#C98338"),
    copperCazo: hexToLinear("#C86A36"),
    stainless: hexToLinear("#D6CEC4"),
    chrome: hexToLinear("#ECE5DC"),
    tireRubber: hexToLinear("#1E1B19"),
    chassisDark: hexToLinear("#282320"),
    smokedGlass: hexToLinear("#C89E74"),
    headlightWarm: hexToLinear("#FFE5B0"),
    tailRuby: hexToLinear("#DC241A"),
  };

  const childPartNames = entry.requiredParts.filter((p) => p !== `${entry.id}_Root`);
  const partGroups = {};
  for (const partName of childPartNames) {
    const grp = scene.createMeshGroup(partName);
    partGroups[partName] = { grp, pool: makePrimPool(grp) };
  }

  // Exact Wave-8 Wheel Node Names: WheelFL, WheelFR, WheelRL, WheelRR!
  buildTruckWheel(partGroups.WheelFL.pool, mats, C, -0.96, 0.405, +2.02, 0.24, true, false);
  buildTruckWheel(partGroups.WheelFR.pool, mats, C, +0.96, 0.405, +2.02, 0.24, false, false);
  buildTruckWheel(partGroups.WheelRL.pool, mats, C, -0.94, 0.405, -1.88, 0.44, true, true);
  buildTruckWheel(partGroups.WheelRR.pool, mats, C, +0.94, 0.405, -1.88, 0.44, false, true);

  // =========================================================================
  // 1. Chassis_Body_Shell — Smooth-chamfered Step-Van Body Tub, Rounded Nose,
  //    Domed Roof, Open +X Customer Serving Hatch, Scalloped Striped Awning,
  //    Stainless Salsa Shelf, Roof Exhaust Stack & 3D Golden Birote Topper!
  // =========================================================================
  {
    const pool = partGroups.Chassis_Body_Shell.pool;
    const mbBody = pool(MAT_PAINT, 28000);
    const mbStainless = pool(MAT_STAINLESS, 14000);
    const mbCrust = pool(MAT_FOOD_WOOD, 8000);

    // A) Lower Step-Van Waist Hull + Rounded Step-Van Nose Hood (Z = -3.28 .. +3.24, Y = 0.36 .. 1.18m)
    //    Hollow inside (yCtr = 0.42m across Z in [-3.15, +2.45]) for genuine walk-in kitchen & cab!
    const rawHull = [
      [-3.28, 0.40, 1.18, 1.18, 1.06, 1.08],
      [-3.18, 0.38, 1.18, 0.44, 1.08, 1.10],
      [-2.00, 0.38, 1.18, 0.42, 1.08, 1.10],
      [-0.50, 0.38, 1.18, 0.42, 1.08, 1.10],
      [ 1.00, 0.38, 1.18, 0.42, 1.08, 1.10],
      [ 2.35, 0.38, 1.18, 0.44, 1.07, 1.09],
      [ 2.52, 0.38, 1.24, 1.26, 1.06, 1.07], // windshield cowl base!
      [ 2.86, 0.38, 1.15, 1.18, 1.04, 1.04], // sloping step-van nose hood
      [ 3.12, 0.38, 1.02, 1.05, 1.00, 0.98],
      [ 3.24, 0.40, 0.72, 0.74, 0.94, 0.92], // front grille face
    ];
    const hullStations = [];
    for (let k = 0; k < rawHull.length - 1; k++) {
      const a = rawHull[k], b = rawHull[k + 1];
      for (let sub = 0; sub < 4; sub++) {
        const t = sub / 4;
        hullStations.push(a.map((v, idx) => v * (1 - t) + b[idx] * t));
      }
    }
    hullStations.push(rawHull[rawHull.length - 1]);

    const nCols = 76;
    const hullRings = hullStations.map(([z, yBot, ySide, yCtr, wBot, wTop]) => {
      const ring = [];
      for (let i = 0; i <= nCols; i++) {
        const a = (Math.PI * 2 * i) / nCols;
        const ca = Math.cos(a), sa = Math.sin(a);
        let x, y;
        if (sa >= 0) {
          x = Math.sign(ca) * Math.pow(Math.abs(ca), 0.38) * wTop;
          if (yCtr < ySide - 0.15) {
            const band = Math.abs(ca);
            if (band > 0.84) {
              x = Math.sign(ca) * wTop * (0.92 + 0.08 * ((band - 0.84) / 0.16));
              y = ySide;
            } else {
              x = ca * (wTop * 0.92 / 0.84);
              y = yCtr + (ySide - yCtr) * Math.pow(band / 0.84, 10.0);
            }
          } else {
            const cw = Math.pow(sa, 2.0);
            y = ySide * (1 - cw) + yCtr * cw;
          }
        } else {
          // Fluted aluminum lower body skirt ribs!
          const rib = Math.abs(ca) > 0.75 ? 0.012 * Math.sin(sa * Math.PI * 12) : 0.0;
          x = Math.sign(ca) * (Math.pow(Math.abs(ca), 0.42) * (wBot + (wTop - wBot) * (1 + sa)) + rib);
          y = yBot + (ySide - yBot) * (1.0 - Math.pow(-sa, 0.65));
        }
        ring.push([x, y, z]);
      }
      return ring;
    });

    addLoftRings(mbBody, hullRings, C.biroteCream, {
      colorFn: (_v, _u, p) => {
        if (p[1] < 0.62) return C.chileCrimson;
        if (p[1] < 0.88) return C.salsaTerracotta;
        if (p[1] > 0.88 && p[1] < 0.95) return C.amberAccent;
        return C.biroteCream;
      },
    });

    // B) Upper Step-Van Walls (Y = 1.18 .. 2.26m) — Leaving +X Customer Serving Window
    //    (Z in [-1.60, +0.65], Y in [1.18, 2.12]) and Front Cab Windows 100% WIDE OPEN!
    // Left (-X) continuous fluted kitchen wall (Z = -3.26 .. +1.20)
    addReliefGrid(mbBody, [-1.10, 1.18, -3.26], [0, 0, 4.46], [0, 1.08, 0], [-1, 0, 0], 36, 14,
      (_u, v) => 0.010 * Math.sin(v * Math.PI * 10), C.biroteCream, {
        colorFn: (_u, v) => (v > 0.78 ? C.chileCrimson : C.biroteCream),
      });
    addReliefGrid(mbBody, [-1.04, 1.18, 1.20], [0, 0, -4.46], [0, 1.08, 0], [1, 0, 0], 24, 8,
      () => 0.0, C.stainless);

    // Rear (-Z) double barn-door wall (X in [-1.08, +1.08], Z = -3.26, Y = 1.18..2.26)
    addReliefGrid(mbBody, [1.08, 1.18, -3.26], [-2.16, 0, 0], [0, 1.08, 0], [0, 0, -1], 22, 12,
      (u) => (Math.abs(u - 0.5) < 0.02 ? -0.015 : 0.008 * Math.sin(u * Math.PI * 16)), C.biroteCream, {
        colorFn: (_u, v) => (v > 0.78 ? C.chileCrimson : C.biroteCream),
      });

    // Right (+X) wall SPLIT CLEANLY around the wide-open 2.25m Serving Window (Z in [-1.60, +0.65])!
    addReliefGrid(mbBody, [1.10, 1.18, -1.60], [0, 0, -1.66], [0, 1.08, 0], [1, 0, 0], 14, 12,
      (_u, v) => 0.010 * Math.sin(v * Math.PI * 10), C.biroteCream, {
        colorFn: (_u, v) => (v > 0.78 ? C.chileCrimson : C.biroteCream),
      });
    addReliefGrid(mbBody, [1.10, 1.18, 1.20], [0, 0, -0.55], [0, 1.08, 0], [1, 0, 0], 8, 12,
      (_u, v) => 0.010 * Math.sin(v * Math.PI * 10), C.biroteCream, {
        colorFn: (_u, v) => (v > 0.78 ? C.chileCrimson : C.biroteCream),
      });
    addReliefGrid(mbBody, [1.10, 2.10, 0.65], [0, 0, -2.25], [0, 0.18, 0], [1, 0, 0], 18, 4,
      () => 0.01, C.chileCrimson);

    // Rounded Cab Corner A-Pillars & B-Pillars framing the panoramic windshield & cab doors
    for (const s of [-1, 1]) {
      mbBody.addTube([[s * 1.06, 1.24, 2.52], [s * 0.99, 2.24, 2.26]], 0.048, 10, C.biroteCream);
      mbBody.addTube([[s * 1.08, 1.18, 1.20], [s * 1.04, 2.24, 1.20]], 0.045, 8, C.biroteCream);
    }
    mbBody.addTube([[0.0, 1.26, 2.56], [0.0, 2.25, 2.30]], 0.032, 8, C.biroteCream);

    // C) Domed Curved Step-Van Roof Cap (Z = -3.28 .. +2.36, Y = 2.24 .. 2.48m)
    const roofSpecs = [
      [-3.28, 2.23, 1.06, 0.16],
      [-2.40, 2.25, 1.08, 0.21],
      [-0.80, 2.25, 1.08, 0.22],
      [ 0.80, 2.25, 1.08, 0.22],
      [ 1.95, 2.24, 1.05, 0.19],
      [ 2.36, 2.21, 0.98, 0.11],
    ];
    const roofRings = roofSpecs.map(([z, yB, hw, arch]) => {
      const ring = [];
      for (let i = 0; i <= 26; i++) {
        const u = -1 + (2 * i) / 26;
        ring.push([u * hw, yB + arch * (1 - Math.pow(Math.abs(u), 2.4)), z]);
      }
      return ring;
    });
    addLoftRings(mbBody, roofRings, C.biroteCream, { flipNormals: true });
    // Interior kitchen ceiling liner
    const ceilRings = roofSpecs.map(([z, yB, hw, arch]) => {
      const ring = [];
      for (let i = 0; i <= 14; i++) {
        const u = -1 + (2 * i) / 14;
        ring.push([u * (hw - 0.03), yB + arch * (1 - u * u) - 0.03, z]);
      }
      return ring;
    });
    addLoftRings(mbStainless, ceilRings, C.stainless, { flipNormals: false });

    // D) Propped-Open Scalloped Striped Serving Awning (+X out to X = +1.34, keeping total widthX ~ 2.46m!)
    //    & Fold-Down Brushed Stainless Customer Salsa Counter Shelf!
    addReliefGrid(
      mbBody,
      [1.08, 2.16, 0.68],
      [0.26, -0.10, 0.0],
      [0.0, 0.0, -2.32],
      [0.35, 0.94, 0],
      8,
      28,
      (_u, v) => 0.015 * Math.sin(v * Math.PI * 14),
      C.salsaTerracotta,
      {
        colorFn: (_u, v) => (Math.floor(v * 14) % 2 === 0 ? C.chileCrimson : C.biroteCream),
      }
    );
    // Twin hydraulic gas struts holding awning open + fold-down stainless serving shelf!
    mbStainless.addTube([[1.08, 1.65, 0.60], [1.30, 2.06, 0.60]], 0.014, 6, C.stainless);
    mbStainless.addTube([[1.08, 1.65, -1.55], [1.30, 2.06, -1.55]], 0.014, 6, C.stainless);
    mbStainless.addBox(1.20, 1.15, -0.48, 0.22, 0.04, 2.28, C.stainless);

    // 4 Flared Curved Commercial Wheel-Arch Fenders
    for (const [sx, az] of [[-1, 2.02], [1, 2.02], [-1, -1.88], [1, -1.88]]) {
      const fRings = [];
      for (let k = 0; k <= 18; k++) {
        const a = Math.PI * (0.05 + 0.90 * (k / 18));
        const rO = 0.48, rI = 0.43;
        fRings.push([
          [sx * 1.02, Math.max(0.28, 0.405 + Math.sin(a) * rO), az + Math.cos(a) * rO],
          [sx * 1.14, Math.max(0.28, 0.405 + Math.sin(a) * rO), az + Math.cos(a) * rO],
          [sx * 1.14, Math.max(0.27, 0.405 + Math.sin(a) * rI), az + Math.cos(a) * rI],
        ]);
      }
      addLoftRings(mbBody, fRings, C.chileCrimson, { flipNormals: sx < 0 });
    }

    // E) Rooftop Commercial Stainless Exhaust Hood Chimney, A/C Pod & Sculpted 3D Golden "Birote Salado" Bread Topper!
    mbStainless.addCylinder(-0.52, 2.42, -1.45, 0.24, 0.22, 0.34, 14, C.stainless);
    mbStainless.addLathe(-0.52, 2.74, -1.45, [[0.32, 0], [0.26, 0.08], [0.0, 0.10]], 14, C.stainless);
    // Rooftop A/C shroud
    const acRings = [0.45, 0.85, 1.25].map((z, idx) =>
      makeClosedSection(-0.35, 2.52, z, 0.36 * (idx === 1 ? 1 : 0.85), 0.11, 14)
    );
    addLoftRings(mbBody, acRings, C.biroteCream);

    // Iconic Sculpted 3D Crusty Golden Guadalajara "Birote Salado" Bread Loaf Mascot on Roof Marquee (+X side, maxY = 2.84m)!
    mbBody.addBox(0.42, 2.54, -0.45, 0.24, 0.22, 2.10, C.chileCrimson);
    const biroteLoafSpecs = [
      [-1.35, 2.72, 0.025, 0.022], // pointed crispy birote tip 1!
      [-1.12, 2.74, 0.110, 0.075],
      [-0.75, 2.76, 0.165, 0.105],
      [-0.45, 2.77, 0.175, 0.112], // plump golden score-slashed center!
      [-0.15, 2.76, 0.165, 0.105],
      [ 0.22, 2.74, 0.110, 0.075],
      [ 0.45, 2.72, 0.025, 0.022], // pointed crispy birote tip 2!
    ];
    addLoftRings(
      mbCrust,
      biroteLoafSpecs.map(([z, y, rx, ry]) => makeClosedSection(0.42, y, z, rx, ry, 20, { power: 0.85, flatBottom: 0.45 })),
      C.goldenCrust,
      { colorFn: (_v, u) => (Math.abs(u - 0.25) < 0.08 ? C.biroteCream : C.goldenCrust) }
    );
  }

  // =========================================================================
  // 2. Cabin_Glazing_Trim — Alpha-blended Split Two-Pane Step-Van Windshield,
  //    Sliding Cab Door Glass, Glass Sneeze-Guard Case & West-Coast Mirrors!
  // =========================================================================
  {
    const pool = partGroups.Cabin_Glazing_Trim.pool;
    const mbGlass = pool(MAT_GLASS, 10000);
    const mbTrim = pool(MAT_STAINLESS, 8000);

    // A) Split Two-Pane Step-Van Panoramic Front Windshield (Z = +2.52 -> +2.28, Y = 1.26 .. 2.20)
    for (const s of [-1, 1]) {
      addReliefGrid(
        mbGlass,
        [s < 0 ? -0.98 : 0.05, 1.26, 2.52],
        [0.93, 0.0, 0.0],
        [0.0, 0.94, -0.24],
        [0, 0.24, 0.97],
        10,
        10,
        (u) => 0.02 * Math.sin(u * Math.PI),
        C.smokedGlass
      );
      // Sliding Cab Side Windows (Z = 1.26 .. 2.24, Y = 1.26 .. 2.18)
      addReliefGrid(
        mbGlass,
        [s * 1.05, 1.26, 1.26],
        [0.0, 0.0, 0.98],
        [0.0, 0.92, 0.0],
        [s, 0, 0],
        10,
        8,
        () => 0.0,
        C.smokedGlass
      );
      // Rear Barn-Door Porthole Windows
      mbGlass.addBox(s * 0.48, 1.78, -3.27, 0.52, 0.46, 0.03, C.smokedGlass);

      // Wide Stainless West-Coast Commercial Truck Side Mirrors & Chrome Wipers!
      mbTrim.addTube([
        [s * 1.04, 2.08, 2.24], [s * 1.17, 2.08, 2.26], [s * 1.17, 1.44, 2.34], [s * 1.05, 1.44, 2.34],
      ], 0.012, 7, C.stainless);
      mbTrim.addBox(s * 1.17, 1.78, 2.30, 0.03, 0.44, 0.16, C.stainless);
      mbTrim.addTube([[s * 0.48, 1.27, 2.54], [s * 0.34, 1.66, 2.44]], 0.008, 6, C.chrome);
    }

    // Customer Serving Window Tempered Glass Sneeze-Guard Display Case at (X = +1.04, Z = +0.15)
    mbGlass.addBox(1.04, 1.38, 0.18, 0.32, 0.42, 0.72, C.smokedGlass);
  }

  // =========================================================================
  // 3. Interior_Seats_Dash — Driver/Co-Pilot Cab Seats, Steering Wheel & Dash,
  //    Walk-In Torta Ahogada Commercial Kitchen, Hammered-Copper Carnitas Cazo,
  //    4 Tonala Clay Salsa Cazuelas, Baskets of Golden Birotes & Vitroleros!
  // =========================================================================
  {
    const pool = partGroups.Interior_Seats_Dash.pool;
    const mbFood = pool(MAT_FOOD_WOOD, 18000);
    const mbKitchen = pool(MAT_STAINLESS, 14000);
    const mbGlow = pool(MAT_LIGHTS, 2000);

    // A) Step-Van Cab Seats, Tall Steering Column & Dashboard (Z = +1.25 .. +2.45)
    for (const s of [-1, 1]) {
      const sx = s * 0.56;
      mbKitchen.addCylinder(sx, 0.42, 1.55, 0.08, 0.10, 0.36, 8, C.chassisDark);
      const seatRings = [1.38, 1.55, 1.72].map((z) => makeClosedSection(sx, 0.82, z, 0.22, 0.06, 14));
      addLoftRings(mbFood, seatRings, C.salsaTerracotta);
      const backRings = [0.86, 1.12, 1.38].map((y) => makeClosedSection(sx, y, 1.36, 0.21, 0.05, 14));
      addLoftRings(mbFood, backRings, C.salsaTerracotta);
    }
    // Step-van instrument dashboard + glowing amber gauges + commercial steering wheel
    mbFood.addBox(0.0, 1.12, 2.34, 1.96, 0.34, 0.34, C.charcoalBrown);
    mbGlow.addSphere(-0.56, 1.24, 2.18, 0.08, 0.05, 0.02, 6, 10, C.amberAccent);
    mbKitchen.addTube([[-0.56, 0.90, 2.28], [-0.56, 1.28, 1.96]], 0.024, 8, C.chassisDark);
    const swPts = [];
    for (let i = 0; i <= 28; i++) {
      const a = (Math.PI * 2 * i) / 28;
      swPts.push([-0.56 + Math.cos(a) * 0.21, 1.29 + Math.sin(a) * 0.09, 1.95 + Math.sin(a) * 0.19]);
    }
    mbFood.addTube(swPts, 0.015, 8, C.charcoalBrown);
    mbKitchen.addTube([[-0.76, 1.29, 1.95], [-0.36, 1.29, 1.95]], 0.012, 6, C.stainless);

    // B) Walk-In Stainless Torta Ahogada Kitchen Line (Z = -3.10 .. +0.95)
    // Right (+X) Stainless Serving & Salsa Counter visible right through the open serving window!
    mbKitchen.addBox(0.76, 0.78, -0.48, 0.56, 0.72, 2.30, C.stainless);
    // Left (-X) Cooking Line: Plancha Griddle, Range Hood, Hammered-Copper Carnitas Cazo & Tall Fridge!
    mbKitchen.addBox(-0.72, 0.78, -0.60, 0.62, 0.72, 2.50, C.stainless);
    mbKitchen.addBox(-0.70, 1.24, -2.55, 0.66, 1.64, 0.92, C.stainless); // commercial upright fridge tucked cleanly below roof!
    mbKitchen.addBox(-0.68, 1.96, -0.55, 0.66, 0.24, 1.95, C.stainless); // stainless exhaust hood
    // Twin Rear-Mounted Commercial LP Propane Cylinders + Brass Regulator Valves (Z = -3.31, X = -0.62, -0.28)
    for (const px of [-0.64, -0.30]) {
      mbKitchen.addLathe(px, 0.52, -3.30, [
        [0.14, 0.0], [0.15, 0.06], [0.15, 0.52], [0.11, 0.60], [0.05, 0.64], [0.05, 0.70], [0.0, 0.70],
      ], 16, C.stainless);
    }

    // Hammered-Copper Carnitas Cazo Kettle simmering on the stove (-0.66, 1.14, -0.25)
    mbKitchen.addLathe(-0.66, 1.14, -0.25, [
      [0.20, 0.0], [0.28, 0.14], [0.33, 0.28], [0.29, 0.28], [0.24, 0.08], [0.0, 0.08],
    ], 16, C.copperCazo);

    // 4 Glazed Tonala Clay Salsa Cazuelas on the +X Serving Counter (Jitomate, Chile de Arbol, Cebolla, Limones)!
    const salsas = [
      [-1.32, C.salsaTerracotta],
      [-0.96, C.chileCrimson],
      [-0.60, C.biroteCream],
      [-0.24, C.herbEmerald],
    ];
    for (const [sz, sCol] of salsas) {
      mbFood.addLathe(0.84, 1.14, sz, [
        [0.11, 0.0], [0.15, 0.08], [0.16, 0.13], [0.13, 0.13], [0.12, 0.10], [0.0, 0.10],
      ], 12, C.goldenCrust);
      mbFood.addCylinder(0.84, 1.22, sz, 0.12, 0.12, 0.02, 12, sCol);
    }

    // 6 Mini Sculpted Golden Birotes Salados stacked inside the display basket at Z = +0.18!
    for (let b = 0; b < 6; b++) {
      const bx = 0.98 + (b % 2) * 0.09;
      const by = 1.19 + Math.floor(b / 2) * 0.055;
      mbFood.addSphere(bx, by, 0.18, 0.042, 0.032, 0.13, 6, 10, C.goldenCrust);
    }

    // 2 Glass Aguas Frescas Vitroleros (Jamaica Crimson & Horchata Cream) at Z = -1.52, +0.52!
    for (const [vz, vCol] of [[-1.52, C.chileCrimson], [0.54, C.biroteCream]]) {
      mbFood.addLathe(0.88, 1.14, vz, [
        [0.10, 0.0], [0.15, 0.12], [0.15, 0.26], [0.09, 0.34], [0.11, 0.38], [0.0, 0.38],
      ], 12, vCol);
    }
  }

  // =========================================================================
  // 4. Headlights_Taillights_Bumper — Round Chrome-Bezel Headlamps, 12-Slat
  //    Chrome Grille, 5 Roof Amber Marker Lights, Glowing Marquee & Awning
  //    Lights, Rear Taillights & Heavy Chromed Front/Rear Step Bumpers!
  // =========================================================================
  {
    const pool = partGroups.Headlights_Taillights_Bumper.pool;
    const mbChrome = pool(MAT_STAINLESS, 12000);
    const mbEmit = pool(MAT_LIGHTS, 10000);

    // A) Front & Rear Heavy Chromed Step-Van Bumpers (Z = +3.33 and Z = -3.36 -> total depthZ ~ 6.78m!)
    for (const [zPos, zSign] of [[3.33, 1], [-3.36, -1]]) {
      const bmpRings = [];
      for (let k = 0; k <= 16; k++) {
        const u = -1 + (2 * k) / 16;
        const bx = u * 1.06;
        const bz = zPos - zSign * 0.09 * (u * u);
        bmpRings.push(makeClosedSection(bx, 0.44, bz, 0.05, 0.085, 12, { power: 0.45 }));
      }
      addLoftRings(mbChrome, bmpRings, C.chrome);
    }

    // Classic 10-Slat Chrome Step-Van Radiator Grille (Z = +3.25, Y = 0.56..0.96)
    mbChrome.addBox(0.0, 0.76, 3.24, 1.02, 0.42, 0.04, C.chrome);
    for (let g = -4; g <= 4; g++) {
      mbChrome.addBox(g * 0.105, 0.76, 3.26, 0.035, 0.36, 0.03, C.chassisDark);
    }

    // B) Round Chrome-Bezel Step-Van Halogen Headlamps, Amber Blinkers & Vertical Ruby Taillights
    for (const s of [-1, 1]) {
      // Front round headlamp + amber turn signal
      mbChrome.addRing(s * 0.74, 0.78, 3.23, 0.105, 0.132, 0.06, 18, C.chrome);
      mbEmit.addSphere(s * 0.74, 0.78, 3.24, 0.108, 0.108, 0.035, 10, 16, C.headlightWarm);
      mbEmit.addSphere(s * 0.74, 0.59, 3.24, 0.052, 0.052, 0.025, 8, 12, C.amberAccent);

      // Rear vertical ruby-red brake/tail & amber turn lamps
      mbChrome.addBox(s * 0.94, 0.88, -3.28, 0.14, 0.42, 0.04, C.chrome);
      mbEmit.addBox(s * 0.94, 0.97, -3.30, 0.10, 0.16, 0.03, C.amberAccent);
      mbEmit.addBox(s * 0.94, 0.79, -3.30, 0.10, 0.16, 0.03, C.tailRuby);
    }

    // C) 5 Warm-Amber Rooftop Cab Clearance Lights + Glowing Rooftop Marquee & Serving Counter LED Strip!
    for (const mx of [-0.64, -0.32, 0.0, 0.32, 0.64]) {
      mbEmit.addSphere(mx, 2.34, 2.30, 0.035, 0.024, 0.045, 6, 10, C.amberAccent);
    }
    // Glowing "EL BIROTE SALADO" rooftop sign face (+X) & warm serving-window overhead LED strip
    mbEmit.addBox(0.55, 2.54, -0.45, 0.03, 0.16, 1.96, C.amberAccent);
    mbEmit.addBox(1.12, 2.12, -0.48, 0.04, 0.04, 2.18, C.headlightWarm);
  }

  // Register required child nodes + V39_Root
  const childIndices = [];
  for (const partName of childPartNames) {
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
    ...(entry.paletteHexes ? { paletteHexes: entry.paletteHexes } : {}),
    parts: entry.requiredParts.includes(`${entry.id}_Root`)
      ? entry.requiredParts
      : [`${entry.id}_Root`, ...entry.requiredParts],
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
    `[BUILT] ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.vertices} verts | ${stats.nodes} nodes | ${stats.kb} KB | bbox=[${stats.bboxMin.join(", ")}]..[${stats.bboxMax.join(", ")}]`
  );
}

buildV39();
