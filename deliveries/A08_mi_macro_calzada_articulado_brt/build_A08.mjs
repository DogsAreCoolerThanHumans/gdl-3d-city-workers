#!/usr/bin/env node
/**
 * Wave-6 Articulated Fleet Shard Builder: A08
 * Mi Macro Calzada Articulado BRT (18.5m Guadalajara Macrobus)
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
const SHARD_ID = "A08";
const BUILDER_NAME = "build_A08.mjs";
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

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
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
  const aoStr = opts.aoStrength ?? 0.30;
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 0.95));
      const dirShade = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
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

function addLatheX(pool, cx, cy, cz, profile, segs, rgbaOrFn, opts = {}) {
  const nSeg = Math.max(8, segs);
  const mb = pool.get(profile.length * (nSeg + 1) * 2);
  const aoStr = opts.aoStrength ?? 0.24;
  const flip = Boolean(opts.flip);

  for (let s = 0; s < profile.length - 1; s++) {
    const [xo0, r0] = profile[s];
    const [xo1, r1] = profile[s + 1];
    const dx = xo1 - xo0;
    const dr = r1 - r0;
    const segLen = Math.hypot(dx, dr);
    if (segLen < 1e-7) continue;

    let nxBase = -dr / segLen;
    let nrBase = dx / segLen;
    if (flip) {
      nxBase = -nxBase;
      nrBase = -nrBase;
    }

    const baseCol = typeof rgbaOrFn === "function" ? rgbaOrFn(s, (r0 + r1) * 0.5, (xo0 + xo1) * 0.5) : rgbaOrFn;

    const start0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r0 * sa;
      const z = cz + r0 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.85, 0.22, 1.0), 0.34, 1.04);
      mb.addVertex(cx + xo0, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, s / profile.length, shadeColor(baseCol, f));
    }
    const start1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const y = cy + r1 * sa;
      const z = cz + r1 * ca;
      const f = clamp((1 - aoStr) + aoStr * clamp(y / 0.85, 0.22, 1.0), 0.34, 1.04);
      mb.addVertex(cx + xo1, y, z, nxBase, nrBase * sa, nrBase * ca, i / nSeg, (s + 1) / profile.length, shadeColor(baseCol, f));
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (!flip) {
        if (deg0) mb.addTriangle(start0 + i, start1 + i, start1 + i + 1);
        else if (deg1) mb.addTriangle(start0 + i, start1 + i, start0 + i + 1);
        else mb.addQuad(start0 + i, start1 + i, start1 + i + 1, start0 + i + 1);
      } else {
        if (deg0) mb.addTriangle(start0 + i, start1 + i + 1, start1 + i);
        else if (deg1) mb.addTriangle(start0 + i, start0 + i + 1, start1 + i);
        else mb.addQuad(start0 + i, start0 + i + 1, start1 + i + 1, start1 + i);
      }
    }
  }
}

function buildA08() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("A08_Mi_Macro_Calzada_Articulado_BRT");

  // Strictly Zero-Blue Mi Macro Calzada PBR Materials
  const matBodyPaint = scene.addMaterial("Carroceria_Mi_Macro_Calzada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.32,
    roughnessFactor: 0.28,
    doubleSided: true,
  });
  const matChassisRubber = scene.addMaterial("Fuelle_Neumaticos_Chasis", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matBrushedMetal = scene.addMaterial("Aluminio_Inox_Rines_Pasamanos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.24,
    doubleSided: true,
  });
  const matInterior = scene.addMaterial("Interior_Asientos_Mi_Macro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.65,
    doubleSided: true,
  });
  const matTintedGlass = scene.addMaterial("Cristal_Panoramico_Ambar_Oscuro", {
    baseColorFactor: [0.22, 0.19, 0.16, 0.38],
    metallicFactor: 0.18,
    roughnessFactor: 0.07,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matWarmLed = scene.addMaterial("Tableros_LED_Y_Faros_Calidos", {
    baseColorFactor: [1.0, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json + Zero-Blue complementary shades
  const colIvory = hexToLinear("#E8E5DF");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colCharcoal = hexToLinear("#2A2826");
  const colBronze = hexToLinear("#D8914E");
  const colCrimson = hexToLinear("#B83B28");

  const colTire = hexToLinear("#1B1918");
  const colAlloy = hexToLinear("#CFC8BE");
  const colSteelDark = hexToLinear("#383431");
  const colFloor = hexToLinear("#46423E");
  const colAmberLed = hexToLinear("#FFB74D");
  const colHalogen = hexToLinear("#FFF1CE");
  const colTailRuby = hexToLinear("#D82218");

  // Exact 18.50m x 2.56m x 3.28m Mi Macro Calzada Articulated BRT Dimensions:
  //   Z in [-9.25, +9.25] (18.50 m exact)
  //     Lead module shell:    Z in [-0.45, +8.88] + sculpted nose [+8.88, +9.25]
  //     Accordion bellows:    Z in [-2.05, -0.45] (1.60 m long, 11 deep pleats)
  //     Trailing module shell:Z in [-8.90, -2.05] + sculpted rear cap [-9.25, -8.90]
  //   X body half-width: 1.24 m (2.48 m body); side mirrors reach ±1.28 m (2.56 m exact!)
  //   Y tire radius R_TIRE = 0.525 m -> axle Y = 0.525 m -> minY = 0.0000 m exact!
  //   Roofline crown Y = 2.94..2.98 m; HVAC fairings & antennas top out at Y = 3.28 m exact!
  const R_TIRE = 0.525;
  const W_HALF = 1.24;
  const Y_SILL = 0.30;
  const Y_BELT = 1.18;
  const Y_WIN_TOP = 2.52;
  const Y_ROOF_SIDE = 2.86;
  const Y_ROOF_CROWN = 2.96;

  const AXLE_Z = [6.00, 0.55, -5.45]; // Steer, Lead-Drive, Trailing-Tag/Drive

  const wheelArchMinY = (z, baseY) => {
    for (const az of AXLE_Z) {
      const dz = z - az;
      const rArch = 0.60;
      if (Math.abs(dz) < rArch) {
        const yArch = R_TIRE + Math.sqrt(Math.max(0, rArch * rArch - dz * dz)) * 0.96;
        if (yArch > baseY) return yArch;
      }
    }
    return baseY;
  };

  // Parameter sSigned in [-1, +1]: -1 = -X skirt, 0 = roof crown, +1 = +X skirt
  const evalBusCrossSection = (z, sSigned, halfW = W_HALF) => {
    const sign = sSigned >= 0 ? 1 : -1;
    const s = Math.abs(sSigned);
    const yBottom = wheelArchMinY(z, Y_SILL);

    let xAbs = 0;
    let y = Y_ROOF_CROWN;

    if (s <= 0.24) {
      // Gently crowned roof deck
      const t = s / 0.24;
      xAbs = (halfW - 0.14) * t;
      y = lerp(Y_ROOF_CROWN, Y_ROOF_SIDE + 0.06, t * t);
    } else if (s <= 0.34) {
      // Rounded cant-rail shoulder
      const t = (s - 0.24) / 0.10;
      const ang = t * Math.PI * 0.5;
      xAbs = halfW - 0.14 + 0.11 * Math.sin(ang);
      y = Y_ROOF_SIDE - 0.04 + 0.10 * Math.cos(ang);
    } else if (s <= 0.64) {
      // Slightly tumblehome panoramic side window wall (Y: 2.82 -> 1.18)
      const t = (s - 0.34) / 0.30;
      xAbs = lerp(halfW - 0.03, halfW, smoothstep(0, 1, t));
      y = lerp(Y_ROOF_SIDE - 0.04, Y_BELT, t);
    } else {
      // Sculpted lower body panel & subtle skirt crease (Y: 1.18 -> yBottom)
      const t = (s - 0.64) / 0.36;
      const crease = t < 0.28 ? 0.016 * Math.sin((t / 0.28) * Math.PI) : 0;
      const tuck = t > 0.80 ? -0.04 * ((t - 0.80) / 0.20) : 0;
      xAbs = halfW + crease + tuck;
      y = lerp(Y_BELT, yBottom, t);
    }
    return [sign * xAbs, y, z];
  };

  // Authentic Mi Macro Calzada diagonal + horizontal color-block livery
  const evalLiveryColor = (_u, _v, p) => {
    const [, y, z] = p;
    // Roof crown & upper window framing
    if (y > 2.54) return y > 2.80 ? colIvory : colCharcoal;
    // Dark panoramic window surround pillars
    if (y > 1.18 && y <= 2.54) return colCharcoal;
    // Sweeping diagonal hero orange stripe rising toward the rear & around nose
    const diag = y + z * 0.045;
    if (y < 0.44) return colCharcoal;
    if (y >= 0.44 && y < 0.56) return colCrimson;
    if (y >= 0.56 && y < 0.72) return colOrange;
    if (y >= 0.72 && y < 0.80) return diag > 0.88 ? colJade : colBronze;
    return colIvory;
  };

  // Left-side (+X) high-floor BRT platform boarding doors & right-side (-X) curbside doors
  const isLeftBrtDoor = (z) =>
    (z >= 3.92 && z <= 5.12) || (z >= 1.62 && z <= 2.82) || (z >= -3.96 && z <= -2.76);
  const isRightDoor = (z) =>
    (z >= 7.12 && z <= 8.06) || (z >= -7.88 && z <= -6.94);

  const isSideOpening = (z, sSigned, y) => {
    const absS = Math.abs(sSigned);
    if (absS < 0.36 || absS > 0.96) return false;
    // Double BRT boarding doors on +X left side
    if (sSigned > 0 && isLeftBrtDoor(z) && y >= 0.36 && y <= 2.48) return true;
    // Driver & emergency doors on -X right side
    if (sSigned < 0 && isRightDoor(z) && y >= 0.36 && y <= 2.48) return true;
    // Panoramic passenger side windows
    if (y >= 1.24 && y <= 2.49) {
      if (z > 8.40 || z < -8.40) return false;
      if (z > -2.35 && z < -0.15) return false; // solid bellows clamping bulkhead collars
      // Narrow vertical dark mullions every ~2.2m
      if (Math.abs(z - 6.72) < 0.08 || Math.abs(z - 3.38) < 0.08 || Math.abs(z - 0.90) < 0.08) return false;
      if (Math.abs(z + 5.10) < 0.08 || Math.abs(z + 6.45) < 0.08) return false;
      return true;
    }
    return false;
  };

  // Shared interior cabin row builder (seats, stanchions, overhead grab bars & hanging straps)
  const addCabinInterior = (poolInt, poolMet, zStart, zEnd, isLead) => {
    const mbI = poolInt.get(6000);
    const mbM = poolMet.get(5000);
    const len = zEnd - zStart;
    const zMid = (zStart + zEnd) * 0.5;

    // Non-slip transit cabin floor deck at Y = 0.68m
    mbI.addBox(0.0, 0.66, zMid, 2.34, 0.06, len, colFloor, { groundY: 0.6 });

    // Overhead longitudinal stainless handrails & hanging amber straps
    for (const sx of [-0.52, 0.52]) {
      mbM.addTube([[sx, 2.44, zStart + 0.25], [sx, 2.44, zEnd - 0.45]], 0.018, 6, colAlloy, { groundY: 2.3 });
      for (let sz = zStart + 0.7; sz <= zEnd - 0.9; sz += 1.1) {
        mbI.addBox(sx, 2.30, sz, 0.03, 0.16, 0.06, colAmberLed, { groundY: 2.2 });
      }
    }

    // Vertical stainless grab stanchions positioned clear of boarding doors
    const stanchionZs = isLead ? [0.1, 1.45, 3.15, 5.4, 7.05] : [-8.1, -6.3, -4.3, -2.55];
    for (const sz of stanchionZs) {
      for (const sx of [-0.46, 0.46]) {
        mbM.addCylinder(sx, 0.69, sz, 0.018, 0.018, 2.02, 6, colOrange, { groundY: 0.68, capTop: false, capBottom: false });
      }
    }

    // Passenger transit seats (molded orange & jade shells over dark frames!)
    const seatZs = isLead ? [0.2, 1.0, 3.35, 6.15, 6.95] : [-8.25, -7.25, -6.25, -5.25, -4.45, -2.55];
    for (let i = 0; i < seatZs.length; i++) {
      const sz = seatZs[i];
      const seatCol = i % 2 === 0 ? colOrange : colJade;
      // Right side (-X) double seats (always clear of left BRT boarding doors!)
      for (const ox of [-0.94, -0.56]) {
        mbI.addBox(ox, 1.08, sz, 0.34, 0.07, 0.38, seatCol, { groundY: 0.7 });
        mbI.addBox(ox, 1.32, sz - 0.16, 0.34, 0.44, 0.07, seatCol, { groundY: 1.0 });
        mbM.addBox(ox, 0.86, sz - 0.06, 0.06, 0.36, 0.06, colSteelDark, { groundY: 0.68 });
      }
      // Left side (+X) seats where clear of boarding doors
      if (!isLeftBrtDoor(sz) && sz < 7.8) {
        const ox = 0.88;
        mbI.addBox(ox, 1.08, sz, 0.38, 0.07, 0.38, colJade, { groundY: 0.7 });
        mbI.addBox(ox, 1.32, sz - 0.16, 0.38, 0.44, 0.07, colJade, { groundY: 1.0 });
        mbM.addBox(ox, 0.86, sz - 0.06, 0.06, 0.36, 0.06, colSteelDark, { groundY: 0.68 });
      }
    }

    // Lead Driver Cockpit, Dashboard, Pedestal Seat & Steering Wheel
    if (isLead) {
      mbI.addBox(0.0, 1.06, 8.65, 2.26, 0.56, 0.52, colCharcoal, { groundY: 0.7 });
      mbI.addBox(0.58, 1.34, 8.58, 0.72, 0.18, 0.38, colSteelDark, { groundY: 1.1 });
      mbI.addBox(0.24, 1.72, 7.62, 0.08, 1.98, 0.65, colCharcoal, { groundY: 0.7 }); // driver partition glass frame
      mbI.addBox(0.68, 1.16, 7.98, 0.46, 0.10, 0.44, colCrimson, { groundY: 0.9 });
      mbI.addBox(0.68, 1.46, 7.78, 0.46, 0.54, 0.10, colCrimson, { groundY: 1.1 });
      mbM.addTube([[0.68, 1.24, 8.52], [0.68, 1.42, 8.24]], 0.032, 8, colSteelDark, { groundY: 1.2 });
      mbM.addRing(0.68, 1.40, 8.22, 0.16, 0.20, 0.03, 14, colCharcoal, { groundY: 1.3 });
    } else {
      // Rear engine bay bench hump inside trailing module
      mbI.addBox(0.0, 0.94, -8.55, 2.24, 0.56, 0.72, colSteelDark, { groundY: 0.68 });
    }
  };

  const nodeMap = new Map();

  // =========================================================================
  // 1. Lead_Module_Chassis (Z: -0.45..+9.25, curved loft + aerodynamic nose + interior + mirrors!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Lead_Module_Chassis");
    const poolBody = createPrimPool(grp, matBodyPaint, "lead_module_shell");
    const poolChas = createPrimPool(grp, matChassisRubber, "lead_module_underbody_mirrors");
    const poolInt = createPrimPool(grp, matInterior, "lead_module_interior");
    const poolMet = createPrimPool(grp, matBrushedMetal, "lead_module_rails");

    // Main curved lead body loft (Z in [-0.45, +8.88])
    addParametricPatch(
      poolBody,
      72,
      48,
      (u, v) => evalBusCrossSection(-0.45 + u * 9.33, -1.0 + v * 2.0),
      evalLiveryColor,
      {
        groundY: 0.0,
        uvScaleU: 9.3,
        uvScaleV: 4.8,
        skipCell: (uMid, vMid) => {
          const z = -0.45 + uMid * 9.33;
          const s = -1.0 + vMid * 2.0;
          const [, y] = evalBusCrossSection(z, s);
          return isSideOpening(z, s, y);
        },
      }
    );

    // Sculpted aerodynamic front nose cap sweeping from Z=+8.88 to Z=+9.25 exact!
    addParametricPatch(
      poolBody,
      26,
      28,
      (u, v) => {
        const xNorm = -1.0 + u * 2.0;
        const x = xNorm * (W_HALF - 0.04 * (1 - Math.cos(v * Math.PI * 0.5)));
        const y = lerp(Y_SILL + 0.02, Y_ROOF_CROWN - 0.04, v);
        // Aerodynamic horizontal & vertical nose bulge peaking at Z=+9.25m exact!
        const horizCurve = Math.cos(xNorm * Math.PI * 0.48) * 0.24;
        const vertRake = v > 0.34 ? -0.14 * smoothstep(0.34, 1.0, v) : 0.13 * (1 - v / 0.34);
        const z = Math.min(9.25, 8.88 + horizCurve + vertRake);
        return [x, y, z];
      },
      (_u, _v, p) => {
        if (p[1] > 2.52) return p[1] > 2.82 ? colIvory : colCharcoal;
        if (p[1] > 1.18) return colCharcoal;
        if (p[1] > 0.72) return colIvory;
        if (p[1] > 0.56) return colOrange;
        if (p[1] > 0.44) return colCrimson;
        return colCharcoal;
      },
      {
        groundY: 0.0,
        flip: true,
        uvScaleU: 2.4,
        uvScaleV: 2.6,
        skipCell: (uMid, vMid) => {
          const xNorm = Math.abs(-1.0 + uMid * 2.0);
          const y = lerp(Y_SILL + 0.02, Y_ROOF_CROWN - 0.04, vMid);
          return xNorm < 0.88 && y > 1.24 && y < 2.46; // Open panoramic windshield!
        },
      }
    );

    // Front bulkhead rear frame & underbody chassis floor + wheel-well inner liners
    const mbCh = poolChas.get(2500);
    mbCh.addBox(0.0, 0.44, 4.22, 2.30, 0.28, 9.25, colSteelDark, { groundY: 0.30 });
    mbCh.addBox(0.0, 0.36, 9.10, 2.34, 0.16, 0.30, colCharcoal, { groundY: 0.28 }); // lower front chin bumper
    mbCh.addBox(0.0, 1.66, -0.45, 2.36, 2.52, 0.08, colCharcoal, { groundY: 0.38 }); // bellows front collar ring

    // Wheel-well inner liners for axles 1 & 2
    for (const sx of [-1, 1]) {
      for (const az of [AXLE_Z[0], AXLE_Z[1]]) {
        addParametricPatch(
          poolChas,
          16,
          6,
          (u, v) => {
            const ang = Math.PI * u;
            return [sx * (0.72 + v * 0.50), R_TIRE + Math.sin(ang) * 0.58, az + Math.cos(ang) * 0.60];
          },
          colCharcoal,
          { groundY: 0.3, flip: sx < 0, uvScaleU: 1.8, uvScaleV: 0.5 }
        );
      }
    }

    // Twin cantilevered BRT side-view mirrors reaching EXACTLY X = ±1.28 m (total widthX = 2.56m!)
    for (const sx of [-1, 1]) {
      mbCh.addTube([[sx * 1.18, 2.34, 8.66], [sx * 1.25, 2.36, 8.95], [sx * 1.25, 2.02, 8.95]], 0.020, 6, colCharcoal, { groundY: 2.0 });
      mbCh.addBox(sx * 1.255, 2.12, 8.95, 0.05, 0.38, 0.12, colCharcoal, { groundY: 1.9 });
      mbCh.addBox(sx * 1.225, 2.12, 8.90, 0.015, 0.33, 0.09, colAlloy, { groundY: 1.9 });
    }

    // Lead cabin interior (seats, stanchions, handrails, driver cockpit)
    addCabinInterior(poolInt, poolMet, -0.25, 8.40, true);

    // Side fleet trim badge plates
    const mbMt = poolMet.get(500);
    for (const sx of [-1, 1]) {
      mbMt.addBox(sx * 1.248, 0.92, 7.65, 0.018, 0.16, 0.72, colBronze, { groundY: 0.8 });
    }

    nodeMap.set("Lead_Module_Chassis", scene.addNode({ name: "Lead_Module_Chassis", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Articulated_Bellows_Or_Fuselage (Z: -2.05..-0.45, 11-pleat corrugated bellows + turntable!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Articulated_Bellows_Or_Fuselage");
    const poolBel = createPrimPool(grp, matChassisRubber, "accordion_bellows");
    const poolMet = createPrimPool(grp, matBrushedMetal, "bellows_clamps_turntable");
    const poolInt = createPrimPool(grp, matInterior, "turntable_safety_trim");

    // High-resolution corrugated 11-pleat accordion gaiter loft!
    const zStart = -2.05;
    const zEnd = -0.45;
    const nPleats = 11;
    addParametricPatch(
      poolBel,
      66,
      50,
      (u, v) => {
        const z = zStart + u * (zEnd - zStart);
        const s = -1.0 + v * 2.0;
        const base = evalBusCrossSection(z, s, W_HALF - 0.07);
        // Deep crisp triangular-sinusoidal accordion pleat indentation
        const wave = Math.sin(u * nPleats * TAU);
        const fold = 0.088 * wave;
        if (Math.abs(s) < 0.25) {
          return [base[0], base[1] + fold * 0.75, z];
        }
        const sign = s >= 0 ? 1 : -1;
        return [base[0] + sign * fold, base[1] + (Math.abs(s) < 0.36 ? fold * 0.4 : 0), z];
      },
      (u) => {
        const wave = Math.sin(u * nPleats * TAU);
        return wave > 0.15 ? colCharcoal : shadeColor(colSteelDark, 0.72);
      },
      { groundY: 0.3, uvScaleU: 1.6, uvScaleV: 5.0 }
    );

    // Lower closed bellows floor skirt connecting underneath between modules
    poolBel.get(128).addBox(0.0, 0.46, -1.25, 2.22, 0.32, 1.60, colCharcoal, { groundY: 0.30 });

    // Fore & Aft brushed-aluminum clamping collar frames
    const mbM = poolMet.get(1500);
    for (const zClamp of [-0.47, -2.03]) {
      mbM.addBox(0.0, 2.91, zClamp, 2.38, 0.08, 0.08, colAlloy, { groundY: 2.8 });
      mbM.addBox(-1.20, 1.62, zClamp, 0.06, 2.54, 0.08, colAlloy, { groundY: 0.3 });
      mbM.addBox(1.20, 1.62, zClamp, 0.06, 2.54, 0.08, colAlloy, { groundY: 0.3 });
    }

    // Interior Circular Rotary Steel Turntable Disc + Curved Orange Edge Guard + Pivot Grab Rails
    mbM.addCylinder(0.0, 0.635, -1.25, 1.02, 1.02, 0.06, 28, colAlloy, { groundY: 0.6 });
    poolInt.get(600).addRing(0.0, 0.692, -1.25, 0.94, 1.03, 0.015, 28, colOrange, { groundY: 0.68 });
    for (const sx of [-1, 1]) {
      mbM.addTube([[sx * 0.94, 0.72, -1.78], [sx * 0.98, 1.25, -1.25], [sx * 0.94, 0.72, -0.72]], 0.020, 7, colOrange, { groundY: 0.7 });
      mbM.addCylinder(sx * 0.94, 0.70, -1.25, 0.018, 0.018, 1.98, 6, colAlloy, { groundY: 0.7, capTop: false, capBottom: false });
    }

    nodeMap.set("Articulated_Bellows_Or_Fuselage", scene.addNode({ name: "Articulated_Bellows_Or_Fuselage", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Trailing_Module_Or_Tail (Z: -9.25..-2.05, curved loft + rear cap w/ louvers + interior!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Trailing_Module_Or_Tail");
    const poolBody = createPrimPool(grp, matBodyPaint, "trailing_module_shell");
    const poolChas = createPrimPool(grp, matChassisRubber, "trailing_underbody_louvers");
    const poolInt = createPrimPool(grp, matInterior, "trailing_interior");
    const poolMet = createPrimPool(grp, matBrushedMetal, "trailing_rails_exhaust");

    // Main curved trailing module loft (Z in [-8.90, -2.05])
    addParametricPatch(
      poolBody,
      58,
      48,
      (u, v) => evalBusCrossSection(-8.90 + u * 6.85, -1.0 + v * 2.0),
      evalLiveryColor,
      {
        groundY: 0.0,
        uvScaleU: 6.85,
        uvScaleV: 4.8,
        skipCell: (uMid, vMid) => {
          const z = -8.90 + uMid * 6.85;
          const s = -1.0 + vMid * 2.0;
          const [, y] = evalBusCrossSection(z, s);
          return isSideOpening(z, s, y);
        },
      }
    );

    // Sculpted rear transom cap sweeping cleanly to Z = -9.25m exact!
    addParametricPatch(
      poolBody,
      24,
      26,
      (u, v) => {
        const xNorm = -1.0 + u * 2.0;
        const x = xNorm * (W_HALF - 0.04 * (1 - Math.cos(v * Math.PI * 0.5)));
        const y = lerp(Y_SILL + 0.02, Y_ROOF_CROWN - 0.04, v);
        const horizCurve = Math.cos(xNorm * Math.PI * 0.48) * 0.24;
        const vertBulge = v < 0.30 ? 0.11 * (1 - v / 0.30) : -0.04 * smoothstep(0.60, 1.0, v);
        const z = Math.max(-9.25, -8.90 - horizCurve - vertBulge);
        return [x, y, z];
      },
      (_u, _v, p) => {
        if (p[1] > 2.54) return p[1] > 2.82 ? colIvory : colCharcoal;
        if (p[1] > 1.56) return colCharcoal;
        if (p[1] > 0.72) return colIvory;
        if (p[1] > 0.56) return colOrange;
        if (p[1] > 0.44) return colCrimson;
        return colCharcoal;
      },
      {
        groundY: 0.0,
        flip: false,
        uvScaleU: 2.4,
        uvScaleV: 2.6,
        skipCell: (uMid, vMid) => {
          const xNorm = Math.abs(-1.0 + uMid * 2.0);
          const y = lerp(Y_SILL + 0.02, Y_ROOF_CROWN - 0.04, vMid);
          return xNorm < 0.78 && y > 1.62 && y < 2.48; // Rear transom window!
        },
      }
    );

    const mbCh = poolChas.get(2200);
    mbCh.addBox(0.0, 0.44, -5.45, 2.30, 0.28, 6.75, colSteelDark, { groundY: 0.30 });
    mbCh.addBox(0.0, 0.36, -9.12, 2.34, 0.16, 0.26, colCharcoal, { groundY: 0.28 }); // rear bumper bar
    mbCh.addBox(0.0, 1.66, -2.05, 2.36, 2.52, 0.08, colCharcoal, { groundY: 0.38 }); // bellows rear collar

    // Horizontal rear engine cooling louver slats
    for (let ly = 0.84; ly <= 1.38; ly += 0.09) {
      mbCh.addBox(0.0, ly, -9.19, 1.36, 0.036, 0.08, colSteelDark, { groundY: 0.8 });
    }

    // Rear wheel-well inner liners (axle 3 at Z = -5.45)
    for (const sx of [-1, 1]) {
      addParametricPatch(
        poolChas,
        16,
        6,
        (u, v) => {
          const ang = Math.PI * u;
          return [sx * (0.72 + v * 0.50), R_TIRE + Math.sin(ang) * 0.58, AXLE_Z[2] + Math.cos(ang) * 0.60];
        },
        colCharcoal,
        { groundY: 0.3, flip: sx < 0, uvScaleU: 1.8, uvScaleV: 0.5 }
      );
    }

    // Chrome dual exhaust outlet tucked cleanly under rear-left valance
    poolMet.get(300).addTube([[0.82, 0.34, -8.55], [0.82, 0.32, -9.18]], 0.048, 12, colAlloy, { groundY: 0.26 });

    // Trailing cabin interior
    addCabinInterior(poolInt, poolMet, -8.70, -2.20, false);

    nodeMap.set("Trailing_Module_Or_Tail", scene.addNode({ name: "Trailing_Module_Or_Tail", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Bogies_Wheels_Or_Skids (3 Complete Axles, 10 Tires resting strictly on Y = 0.0000 m, Suspension & Mudflaps!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Bogies_Wheels_Or_Skids");
    const poolTire = createPrimPool(grp, matChassisRubber, "brt_tires_axles_airbags");
    const poolRim = createPrimPool(grp, matBrushedMetal, "brt_alloy_rims_rotors");
    const poolCal = createPrimPool(grp, matInterior, "brt_brake_calipers");

    const addTransitWheel = (wx, wz, isLeft, isOuter) => {
      const dir = isLeft ? 1 : -1;
      const hw = 0.145;
      const tireProfRaw = [
        [-hw * 0.85, 0.295],
        [-hw * 1.00, 0.39],
        [-hw * 0.96, 0.505],
        [-hw * 0.72, R_TIRE],
        [-hw * 0.34, R_TIRE],
        [-hw * 0.28, R_TIRE - 0.012],
        [-hw * 0.20, R_TIRE],
        [hw * 0.20, R_TIRE],
        [hw * 0.28, R_TIRE - 0.012],
        [hw * 0.34, R_TIRE],
        [hw * 0.72, R_TIRE],
        [hw * 0.96, 0.505],
        [hw * 1.00, 0.39],
        [hw * 0.85, 0.295],
      ];
      const tireProf = dir > 0 ? tireProfRaw : tireProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
      addLatheX(poolTire, wx, R_TIRE, wz, tireProf, 40, colTire, { aoStrength: 0.26 });

      // Deep-dish 22.5" brushed-aluminum commercial transit wheel rim & planetary hub
      const rimProfRaw = isOuter
        ? [
            [-hw * 0.72, 0.285],
            [-hw * 0.72, 0.300],
            [hw * 0.86, 0.300],
            [hw * 0.90, 0.312],
            [hw * 0.88, 0.278],
            [hw * 0.32, 0.242],
            [hw * 0.32, 0.115],
            [hw * 0.68, 0.105],
            [hw * 0.70, 0.04],
            [hw * 0.70, 0.0],
          ]
        : [
            [-hw * 0.72, 0.285],
            [hw * 0.72, 0.285],
            [hw * 0.72, 0.0],
          ];
      const rimProf = dir > 0 ? rimProfRaw : rimProfRaw.slice().reverse().map(([x, r]) => [-x, r]);
      addLatheX(
        poolRim,
        wx,
        R_TIRE,
        wz,
        rimProf,
        28,
        (_s, rAvg) => (rAvg < 0.115 ? colSteelDark : colAlloy)
      );

      if (isOuter) {
        const mbR = poolRim.get(800);
        // 10 commercial lug bolts + center hub ring
        for (let b = 0; b < 10; b++) {
          const a = (TAU * b) / 10;
          mbR.addTube(
            [
              [wx + dir * 0.055, R_TIRE + 0.175 * Math.sin(a), wz + 0.175 * Math.cos(a)],
              [wx + dir * 0.088, R_TIRE + 0.175 * Math.sin(a), wz + 0.175 * Math.cos(a)],
            ],
            0.015,
            6,
            colSteelDark,
            { groundY: 0.25 }
          );
        }
        // Disc brake caliper peeking behind rim
        poolCal.get(120).addBox(wx - dir * 0.04, R_TIRE + 0.14, wz + 0.12, 0.09, 0.12, 0.16, colOrange, { groundY: 0.4 });
      }
    };

    // Axle 1 (Front Steer): single wide steer wheels at X = ±1.06
    for (const sx of [-1, 1]) {
      addTransitWheel(sx * 1.06, AXLE_Z[0], sx > 0, true);
    }
    // Axles 2 & 3 (Center Drive & Rear Tag): twin-dual commercial tires at X = ±1.06 and ±0.74!
    for (const az of [AXLE_Z[1], AXLE_Z[2]]) {
      for (const sx of [-1, 1]) {
        addTransitWheel(sx * 1.06, az, sx > 0, true);
        addTransitWheel(sx * 0.74, az, sx > 0, false);
      }
    }

    // Complete Axle Beams, Air-Ride Pneumatic Suspension Bellows, Shock Absorbers & Mudflaps
    const mbT = poolTire.get(2200);
    for (const az of AXLE_Z) {
      mbT.addBox(0.0, R_TIRE, az, 1.98, 0.14, 0.16, colSteelDark, { groundY: 0.4 });
      for (const sx of [-1, 1]) {
        // Twin air-ride pneumatic bellows per side
        mbT.addCylinder(sx * 0.56, 0.36, az - 0.30, 0.13, 0.13, 0.22, 12, colCharcoal, { groundY: 0.35 });
        mbT.addCylinder(sx * 0.56, 0.36, az + 0.30, 0.13, 0.13, 0.22, 12, colCharcoal, { groundY: 0.35 });
        // Rear curved rubber mudflap behind each outer wheel station
        mbT.addBox(sx * 1.05, 0.34, az - 0.64, 0.32, 0.38, 0.03, colCharcoal, { groundY: 0.15 });
      }
    }

    nodeMap.set("Bogies_Wheels_Or_Skids", scene.addNode({ name: "Bogies_Wheels_Or_Skids", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Cabin_Glazing_And_Doors (Panoramic Windshield/Windows + 3 Left BRT Double Doors + 2 Right Doors!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_And_Doors");
    const poolGlass = createPrimPool(grp, matTintedGlass, "brt_tinted_glazing");
    const poolFrame = createPrimPool(grp, matChassisRubber, "brt_door_frames");
    const poolAccent = createPrimPool(grp, matInterior, "brt_door_safety_stripes");
    const poolMet = createPrimPool(grp, matBrushedMetal, "brt_wipers_handles");

    // 1. Curved Panoramic Front Windshield (Z ~ +9.02..+9.12)
    addParametricPatch(
      poolGlass,
      20,
      12,
      (u, v) => {
        const xNorm = -0.89 + u * 1.78;
        const x = xNorm * (W_HALF - 0.02);
        const y = lerp(1.23, 2.47, v);
        const horizCurve = Math.cos(xNorm * Math.PI * 0.48) * 0.24;
        const vertRake = -0.14 * smoothstep(0.34, 1.0, (y - Y_SILL) / (Y_ROOF_CROWN - Y_SILL));
        return [x, y, 8.86 + horizCurve + vertRake];
      },
      colHalogen,
      { groundY: 1.2, flip: true, uvScaleU: 2.2, uvScaleV: 1.3 }
    );
    // Twin articulated heavy-duty windshield wipers
    const mbM = poolMet.get(600);
    mbM.addTube([[-0.56, 1.26, 9.08], [-0.14, 1.82, 9.06]], 0.012, 6, colCharcoal, { groundY: 1.2 });
    mbM.addTube([[0.18, 1.26, 9.08], [0.64, 1.82, 9.06]], 0.012, 6, colCharcoal, { groundY: 1.2 });

    // 2. Rear Transom Tinted Window
    addParametricPatch(
      poolGlass,
      16,
      8,
      (u, v) => {
        const xNorm = -0.79 + u * 1.58;
        const x = xNorm * (W_HALF - 0.03);
        const y = lerp(1.61, 2.49, v);
        const horizCurve = Math.cos(xNorm * Math.PI * 0.48) * 0.24;
        return [x, y, -8.88 - horizCurve];
      },
      colHalogen,
      { groundY: 1.6, flip: false, uvScaleU: 1.8, uvScaleV: 0.9 }
    );

    // 3. Panoramic Side Passenger Windows along BOTH Lead & Trailing modules (recessed 12mm inward!)
    const sideGlassSpans = [
      [-8.38, -2.35],
      [-0.15, 8.40],
    ];
    for (const sx of [-1, 1]) {
      for (const [za, zb] of sideGlassSpans) {
        addParametricPatch(
          poolGlass,
          30,
          6,
          (u, v) => {
            const z = za + u * (zb - za);
            const s = sx * lerp(0.36, 0.635, v);
            const p = evalBusCrossSection(z, s, W_HALF - 0.014);
            return p;
          },
          colHalogen,
          { groundY: 1.2, flip: sx < 0, uvScaleU: (zb - za) * 0.5, uvScaleV: 1.2 }
        );
      }
    }

    // 4. Three Wide Double-Leaf Left-Side (+X) Mi Macro Calzada High-Floor BRT Platform Doors!
    const mbF = poolFrame.get(1800);
    const mbA = poolAccent.get(900);
    const leftDoors = [4.52, 2.22, -3.36];
    for (const dz of leftDoors) {
      // Dark aluminum outer door frame & central vertical split rubber gasket
      mbF.addBox(W_HALF - 0.02, 2.47, dz, 0.06, 0.08, 1.24, colCharcoal, { groundY: 2.4 });
      mbF.addBox(W_HALF - 0.02, 0.37, dz, 0.06, 0.08, 1.24, colCharcoal, { groundY: 0.3 });
      mbF.addBox(W_HALF - 0.02, 1.42, dz - 0.60, 0.06, 2.16, 0.06, colCharcoal, { groundY: 0.3 });
      mbF.addBox(W_HALF - 0.02, 1.42, dz + 0.60, 0.06, 2.16, 0.06, colCharcoal, { groundY: 0.3 });
      mbF.addBox(W_HALF - 0.01, 1.42, dz, 0.05, 2.12, 0.05, colTire, { groundY: 0.3 });
      // Bright orange lower door skirt safety kickplate & amber door-open button
      mbA.addBox(W_HALF - 0.015, 0.72, dz, 0.04, 0.68, 1.14, colOrange, { groundY: 0.4 });
      mbA.addBox(W_HALF - 0.01, 0.42, dz, 0.05, 0.09, 1.14, colAmberLed, { groundY: 0.4 });
      mbA.addBox(W_HALF + 0.012, 1.18, dz - 0.66, 0.024, 0.06, 0.05, colJade, { groundY: 1.1 });
      // Tall double-leaf door glazing
      poolGlass.get(120).addBox(W_HALF - 0.025, 1.78, dz, 0.02, 1.32, 1.10, colHalogen, { groundY: 1.1 });
    }

    // 5. Two Right-Side (-X) Curbside Driver & Rear Emergency Doors
    for (const dz of [7.59, -7.41]) {
      mbF.addBox(-W_HALF + 0.02, 1.42, dz - 0.46, 0.06, 2.16, 0.06, colCharcoal, { groundY: 0.3 });
      mbF.addBox(-W_HALF + 0.02, 1.42, dz + 0.46, 0.06, 2.16, 0.06, colCharcoal, { groundY: 0.3 });
      mbA.addBox(-W_HALF + 0.015, 0.74, dz, 0.04, 0.72, 0.88, colJade, { groundY: 0.4 });
      poolGlass.get(120).addBox(-W_HALF + 0.025, 1.78, dz, 0.02, 1.32, 0.84, colHalogen, { groundY: 1.1 });
      mbM.addBox(-W_HALF - 0.01, 1.18, dz - 0.30, 0.03, 0.05, 0.14, colAlloy, { groundY: 1.1 });
    }

    nodeMap.set("Cabin_Glazing_And_Doors", scene.addNode({ name: "Cabin_Glazing_And_Doors", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Roof_Pantograph_Rotors_Or_HVAC (Aerodynamic Fairings, Dual HVAC Pods w/ Fans, CNG Tanks, Charging Rails & Antennas!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Pantograph_Rotors_Or_HVAC");
    const poolFair = createPrimPool(grp, matBodyPaint, "roof_aero_fairings");
    const poolPod = createPrimPool(grp, matChassisRubber, "roof_hvac_cng_fans");
    const poolMet = createPrimPool(grp, matBrushedMetal, "roof_charge_rails_antennas");

    const mbF = poolFair.get(2200);
    const mbP = poolPod.get(2800);
    const mbM = poolMet.get(1600);

    // Sculpted side aerodynamic rooftop fairings (Lead & Trailing) with orange accent stripes!
    for (const [za, zb] of [[-0.35, 8.20], [-8.45, -2.15]]) {
      const len = zb - za;
      const zm = (za + zb) * 0.5;
      for (const sx of [-1, 1]) {
        mbF.addBox(sx * 1.05, 3.04, zm, 0.12, 0.24, len, colIvory, { groundY: 2.9 });
        mbF.addBox(sx * 1.12, 3.00, zm, 0.025, 0.07, len - 0.18, colOrange, { groundY: 2.9 });
      }
      // Front/rear tapered end caps on fairing
      mbF.addBox(0.0, 2.99, zb - 0.06, 2.12, 0.16, 0.20, colIvory, { groundY: 2.9 });
    }

    // Lead HVAC Chiller / Evaporator Pod (Z: +2.6..+6.2, top Y = 3.24m)
    mbF.addBox(0.0, 3.09, 4.40, 1.88, 0.30, 3.60, colIvory, { groundY: 2.9 });
    mbP.addBox(0.0, 3.12, 4.40, 1.92, 0.14, 2.90, colCharcoal, { groundY: 2.9 });
    for (const fz of [3.55, 5.25]) {
      mbM.addRing(0.0, 3.22, fz, 0.34, 0.44, 0.04, 18, colAlloy, { groundY: 3.1 });
      mbP.addCylinder(0.0, 3.20, fz, 0.32, 0.32, 0.04, 14, colSteelDark, { groundY: 3.1 });
      for (let b = 0; b < 5; b++) {
        const ba = (TAU * b) / 5;
        mbM.addBox(0.16 * Math.cos(ba), 3.24, fz + 0.16 * Math.sin(ba), 0.28, 0.018, 0.06, colBronze, { yaw: -ba, groundY: 3.2 });
      }
    }

    // Trailing CNG Cylinder / Auxiliary Thermal Shroud Pod (Z: -7.9..-3.3, top Y = 3.24m)
    mbF.addBox(0.0, 3.09, -5.60, 1.90, 0.30, 4.40, colIvory, { groundY: 2.9 });
    for (let cz = -7.2; cz <= -4.0; cz += 0.80) {
      mbP.addTube([[-0.82, 3.14, cz], [0.82, 3.14, cz]], 0.11, 10, colSteelDark, { groundY: 3.0 });
      mbM.addBox(0.0, 3.24, cz, 0.22, 0.03, 0.14, colBronze, { groundY: 3.1 });
    }

    // Rapid-charge roof contact rails (pantograph-ready bronze rails on lead front roof!)
    for (const sx of [-0.36, 0.36]) {
      mbM.addBox(sx, 3.04, 7.15, 0.07, 0.12, 1.55, colBronze, { groundY: 2.95 });
      mbP.addBox(sx, 2.98, 6.60, 0.12, 0.08, 0.16, colCharcoal, { groundY: 2.92 });
      mbP.addBox(sx, 2.98, 7.70, 0.12, 0.08, 0.16, colCharcoal, { groundY: 2.92 });
    }

    // Low-profile Telemetry / GPS Shark-Fin Antennas hitting exact Y = 3.28 m ceiling!
    mbP.addBox(0.0, 3.12, 1.45, 0.14, 0.32, 0.34, colCharcoal, { groundY: 2.94 });
    mbM.addBox(0.0, 3.26, 1.45, 0.06, 0.04, 0.18, colBronze, { groundY: 3.2 });

    nodeMap.set("Roof_Pantograph_Rotors_Or_HVAC", scene.addNode({ name: "Roof_Pantograph_Rotors_Or_HVAC", mesh: grp.index }));
  }

  // =========================================================================
  // 7. LED_Destination_And_Lamps (Strictly Zero-Blue Warm Amber/Orange/Ruby/Halogen Lighting!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("LED_Destination_And_Lamps");
    const poolBez = createPrimPool(grp, matChassisRubber, "lamp_and_led_bezels");
    const poolLed = createPrimPool(grp, matWarmLed, "warm_amber_led_boards_lamps");

    const mbB = poolBez.get(1800);
    const mbL = poolLed.get(4500);

    // 1. Front Panoramic Upper Header Amber LED Matrix ("C01 MI MACRO CALZADA" stylized dot-matrix blocks)
    mbB.addBox(0.0, 2.66, 9.02, 1.88, 0.24, 0.08, colCharcoal, { groundY: 2.5 });
    for (let i = -8; i <= 8; i++) {
      const wBlock = i % 3 === 0 ? 0.075 : 0.062;
      mbL.addBox(i * 0.098, 2.66, 9.07, wBlock, 0.13, 0.02, i < -5 ? colOrange : colAmberLed, { groundY: 2.5, aoStrength: 0.02 });
    }

    // 2. Side Route Number LED Boards on BOTH +X and -X sides flanking front bay
    for (const sx of [-1, 1]) {
      mbB.addBox(sx * (W_HALF - 0.005), 2.38, 6.20, 0.05, 0.24, 0.68, colCharcoal, { groundY: 2.2 });
      for (let k = -2; k <= 2; k++) {
        mbL.addBox(sx * (W_HALF + 0.02), 2.38, 6.20 + k * 0.11, 0.02, 0.12, 0.07, colOrange, { groundY: 2.2, aoStrength: 0.02 });
      }
    }

    // 3. Rear Route Header Amber LED Board + High-Mount Center Ruby Brake Bar
    mbB.addBox(0.0, 2.66, -9.05, 1.18, 0.22, 0.06, colCharcoal, { groundY: 2.5 });
    for (let i = -4; i <= 4; i++) {
      mbL.addBox(i * 0.105, 2.66, -9.09, 0.07, 0.12, 0.02, colAmberLed, { groundY: 2.5, aoStrength: 0.02 });
    }
    mbL.addBox(0.0, 2.81, -9.03, 0.88, 0.05, 0.03, colTailRuby, { groundY: 2.7, aoStrength: 0.02 });

    // 4. Front Sculpted Dual-Projector Warm Halogen Headlamps, DRL Brow & Fog Lamps
    for (const sx of [-1, 1]) {
      mbB.addBox(sx * 0.90, 0.68, 9.09, 0.42, 0.18, 0.10, colCharcoal, { groundY: 0.6 });
      mbL.addSphere(sx * 0.82, 0.68, 9.14, 0.062, 0.058, 0.032, 8, 12, colHalogen, { groundY: 0.6, aoStrength: 0.01 });
      mbL.addSphere(sx * 0.98, 0.68, 9.12, 0.056, 0.054, 0.030, 8, 12, colHalogen, { groundY: 0.6, aoStrength: 0.01 });
      mbL.addBox(sx * 0.90, 0.78, 9.12, 0.36, 0.03, 0.03, colAmberLed, { groundY: 0.7, aoStrength: 0.01 });
      // Lower fog lamp
      mbL.addSphere(sx * 0.92, 0.42, 9.14, 0.048, 0.048, 0.026, 7, 10, colAmberLed, { groundY: 0.35, aoStrength: 0.01 });
    }

    // 5. Vertical Stacked Rear Ruby Taillights, Amber Turn Indicators & Warm Reverse Lenses
    for (const sx of [-1, 1]) {
      mbB.addBox(sx * 1.02, 1.08, -9.08, 0.18, 0.68, 0.08, colCharcoal, { groundY: 0.7 });
      mbL.addBox(sx * 1.02, 1.28, -9.13, 0.11, 0.18, 0.03, colTailRuby, { groundY: 1.0, aoStrength: 0.01 });
      mbL.addBox(sx * 1.02, 1.06, -9.13, 0.11, 0.16, 0.03, colAmberLed, { groundY: 0.9, aoStrength: 0.01 });
      mbL.addBox(sx * 1.02, 0.85, -9.13, 0.11, 0.14, 0.03, colHalogen, { groundY: 0.7, aoStrength: 0.01 });
    }

    // 6. Side Amber Clearance Marker LEDs along rocker skirts & roofline corners
    const markerZs = [-8.4, -5.8, -3.2, 0.2, 3.2, 5.8, 8.2];
    for (const sx of [-1, 1]) {
      for (const mz of markerZs) {
        mbL.addBox(sx * (W_HALF + 0.012), 0.56, mz, 0.02, 0.04, 0.11, colAmberLed, { groundY: 0.5, aoStrength: 0.01 });
      }
      mbL.addBox(sx * 0.96, 2.86, 8.95, 0.08, 0.05, 0.04, colAmberLed, { groundY: 2.8, aoStrength: 0.01 });
      mbL.addBox(sx * 0.96, 2.86, -8.98, 0.08, 0.05, 0.04, colTailRuby, { groundY: 2.8, aoStrength: 0.01 });
    }

    // 7. Interior Warm-Amber Ceiling LED Cove Strips glowing through panoramic windows!
    for (const [za, zb] of [[-8.2, -2.3], [-0.2, 7.8]]) {
      const len = zb - za;
      const zm = (za + zb) * 0.5;
      mbL.addBox(0.0, 2.82, zm, 0.36, 0.03, len, colHalogen, { groundY: 2.7, aoStrength: 0.01 });
    }

    nodeMap.set("LED_Destination_And_Lamps", scene.addNode({ name: "LED_Destination_And_Lamps", mesh: grp.index }));
  }

  // Assemble Root and Required Parts (no duplicates!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childPartNames = entry.requiredParts.filter((p) => p !== rootName);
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
    yawDeg: entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childPartNames],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildA08();
