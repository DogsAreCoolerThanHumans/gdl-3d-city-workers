#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Articulated Light-Rail Trainset Builder:
 *   A23 — SITEUR Línea 3 Elevated Light-Rail Articulated Trainset
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * STRICT ZERO-BLUE OLED COMPLIANCE:
 *   - Sleek SITEUR Mi Tren Línea 3 pearl-ivory, warm silver, crimson-magenta (R >> B),
 *     amber-orange & Mi Movilidad emerald-jade livery — ZERO blue or cyan!
 *   - 3-car articulated Alstom Metropolis-inspired trainset joined by 2 multi-pleated
 *     rubber accordion gangway bellows, roof pantograph + HVAC pods, open -X sliding
 *     boarding doors revealing continuous walkable interior, and X-lathed flanged
 *     steel railway wheelsets grounded strictly at Y = 0.0000m!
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

const WORK_QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const OUT_GLB = path.join(__dirname, "A23_linea3_tren_ligero_articulated.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

const FLANGE_RADIUS = 0.440; // Axle center at Y = 0.440 -> flange rests at exact Y = 0.0000m!
const GAUGE_HALF_X = 0.74;   // Standard 1,435mm railway gauge
const BOGIE_FRONT_Z = 11.2;
const BOGIE_REAR_Z = -11.2;

function loadQueueEntry(shardId) {
  const raw = JSON.parse(fs.readFileSync(WORK_QUEUE_PATH, "utf8"));
  const shards = Array.isArray(raw) ? raw : raw.shards || [];
  const entry = shards.find((s) => s.id === shardId);
  if (!entry) {
    throw new Error(`Shard ${shardId} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function norm3(x, y, z) {
  const len = Math.hypot(x, y, z);
  if (len < 1e-9) return [0, 1, 0];
  return [x / len, y / len, z / len];
}

function aoShade(rgba, y, ny, groundY = 0.0, aoStr = 0.28, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 1.8));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.24, 1.06));
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Shared-vertex X-axis lathe for forged steel railway wheels (with inner flange) & axle brake discs.
 * nSeg divisible by 4 guarantees sin(3*pi/2) === -1.0 -> exact Y = 0.0000m ground contact!
 */
function addRailLatheX(mb, cx, cy, cz, profileRX, nSeg, rgba) {
  const nP = profileRX.length;
  const start = mb.vertexCount;
  const stride = nSeg + 1;

  for (let p = 0; p < nP; p++) {
    const [r, lx] = profileRX[p];
    const prev = profileRX[Math.max(0, p - 1)];
    const next = profileRX[Math.min(nP - 1, p + 1)];
    const [nr, nxLocal] = norm3(next[1] - prev[1], -(next[0] - prev[0]), 0);

    for (let i = 0; i <= nSeg; i++) {
      const th = (TAU * i) / nSeg;
      const ct = Math.cos(th), st = Math.sin(th);
      const x = cx + lx;
      const y = Math.max(0.0, cy + r * st);
      const z = cz + r * ct;
      const [vnx, vny, vnz] = norm3(nxLocal, nr * st, nr * ct);
      mb.addVertex(x, y, z, vnx, vny, vnz, (i / nSeg) * 3.0, p * 0.25, aoShade(rgba, y, vny, 0.0, 0.26, 1.0));
    }
  }

  for (let p = 0; p < nP - 1; p++) {
    const deg0 = profileRX[p][0] < 1e-5 && profileRX[p + 1][0] < 1e-5;
    if (deg0) continue;
    for (let i = 0; i < nSeg; i++) {
      const a = start + p * stride + i, b = a + 1, c = a + stride + 1, d = a + stride;
      mb.addQuad(a, b, c, d);
    }
  }
}

/**
 * Builds one forged-steel railway bogie wheel assembly (2 wheel-on-rail tandem discs per bogie side
 * so each bogie has authentic dual-axle appearance!) grounded strictly at Y = 0.0000m.
 */
function addFlangedRailWheelDisc(mbSteel, mbDark, wx, wz, sideSign, cols) {
  const wy = FLANGE_RADIUS; // 0.440m
  const s = sideSign;       // +1 Left (+X, flange on inner -X face), -1 Right (-X, flange on inner +X face)

  // Conical railway tread (R=0.415) + inner safety flange (R=0.440 -> exact Y=0.0000!) + dished web + journal hub
  const prof = s > 0
    ? [
        [0.11, -0.08],
        [0.36, -0.075],
        [0.440, -0.068], // Inner rail flange touching Y = 0.0000!
        [0.440, -0.046],
        [0.418, -0.032], // Conical steel rail tread
        [0.414,  0.065],
        [0.365,  0.072],
        [0.335,  0.035], // Dished forged web
        [0.145,  0.035],
        [0.135,  0.085],
        [0.000,  0.090],
      ]
    : [
        [0.000, -0.090],
        [0.135, -0.085],
        [0.145, -0.035],
        [0.335, -0.035],
        [0.365, -0.072],
        [0.414, -0.065],
        [0.418,  0.032],
        [0.440,  0.046],
        [0.440,  0.068], // Inner rail flange touching Y = 0.0000!
        [0.36,   0.075],
        [0.11,   0.08],
      ];

  addRailLatheX(mbSteel, wx, wy, wz, prof, 56, cols.colForgedSteel);
  // Ventilated axle-mounted brake rotor inboard of the wheel
  const rxIn = wx - s * 0.22;
  addRailLatheX(mbDark, rxIn, wy, wz, [[0.10, -0.022], [0.28, -0.022], [0.28, 0.022], [0.10, 0.022]], 32, cols.colBogieDark);
}

function buildTrainWheelNode(scene, nodeName, wx, wzBogie, sideSign, mats, cols) {
  const grp = scene.createMeshGroup(nodeName);
  const mbSteel = grp.addPrimitive(mats.matMetal, `${nodeName}_forged_rail_wheels`);
  const mbDark = grp.addPrimitive(mats.matDarkMetal, `${nodeName}_bogie_sideframe_and_rotors`);

  // Dual-axle railway truck side (2 tandem flanged steel wheels spaced ±1.05m around bogie pivot + bogie sideframe & coil springs!)
  addFlangedRailWheelDisc(mbSteel, mbDark, wx, wzBogie + 1.05, sideSign, cols);
  addFlangedRailWheelDisc(mbSteel, mbDark, wx, wzBogie - 1.05, sideSign, cols);

  // Sculpted bogie sideframe beam + primary & secondary suspension coil springs
  const fx = wx + sideSign * 0.14;
  mbDark.addBox(fx, 0.52, wzBogie, 0.11, 0.22, 2.55, cols.colBogieDark, { groundY: 0.2 });
  for (const sz of [wzBogie - 1.05, wzBogie, wzBogie + 1.05]) {
    mbSteel.addCylinder(fx, 0.62, sz, 0.085, 0.085, 0.26, 12, cols.colCrimsonL3, { rings: 3, groundY: 0.5 });
  }

  return scene.addNode({ name: nodeName, mesh: grp.index });
}

/**
 * Shared-vertex multi-station lofted carbody for one car of the 3-car SITEUR Línea 3 trainset!
 * Cleanly cuts out panoramic side windows & open -X platform doors so interior is walkable/visible!
 */
function buildMetroCarShell(mbShell, zStart, zEnd, noseMode, doorCentersZ, cols) {
  // noseMode: "front" (+Z aerodynamic bullet nose), "mid" (center car), "rear" (-Z aerodynamic bullet nose)
  const { colPearlWhite, colWarmSilver, colCharcoalMask, colCrimsonL3, colJadeBand, colDarkUnder } = cols;

  const nZ = noseMode === "mid" ? 44 : 64;
  const nU = 52;

  const evalHalf = (z, h) => {
    let noseT = 0.0;
    if (noseMode === "front" && z > zEnd - 2.3) {
      noseT = smoothstep(zEnd - 2.3, zEnd, z);
    } else if (noseMode === "rear" && z < zStart + 2.3) {
      noseT = smoothstep(zStart + 2.3, zStart, z);
    }

    const halfW = 1.34 * (1.0 - 0.30 * Math.pow(noseT, 1.35));
    const yUnder = 0.72 + 0.14 * noseT;
    const yBelt = 1.54 - 0.32 * noseT;
    const yCantrail = 2.86 - 0.42 * Math.pow(noseT, 1.25);
    const yRoof = 3.36 - 0.68 * Math.pow(noseT, 1.45);

    let x = 0.0, y = yUnder;
    if (h <= 0.18) {
      const t = h / 0.18;
      x = halfW * 0.86 * t;
      y = yUnder + 0.03 * t * t;
    } else if (h <= 0.48) {
      // Bowed Alstom Metropolis lower side skirt -> widest crash-rail waist -> window beltline
      const t = (h - 0.18) / 0.30;
      x = halfW * (0.86 + 0.14 * Math.sin(t * Math.PI * 0.72));
      y = yUnder + 0.03 + (yBelt - yUnder - 0.03) * t;
    } else if (h <= 0.78) {
      // Window ribbon with sleek inward tumblehome
      const t = (h - 0.48) / 0.30;
      x = halfW * (0.97 - 0.11 * Math.pow(t, 1.15));
      y = yBelt + (yCantrail - yBelt) * t;
    } else {
      // Aerodynamic roof shoulder -> crowned roof deck
      const t = (h - 0.78) / 0.22;
      x = halfW * 0.86 * (1.0 - t);
      y = yCantrail + (yRoof - yCantrail) * Math.sin(t * Math.PI * 0.5);
    }
    return [x, y, noseT];
  };

  const evalPt = (iz, iu) => {
    const zBase = zStart + ((zEnd - zStart) * iz) / nZ;
    const u = ((iu % nU) + nU) % nU / nU;
    const sgn = u <= 0.5 ? 1.0 : -1.0;
    const h = u <= 0.5 ? u * 2.0 : (1.0 - u) * 2.0;
    const [hx, y, noseT] = evalHalf(zBase, h);
    let z = zBase;
    if (noseMode === "front" && noseT > 0.01 && y > 1.35) {
      z -= 0.72 * smoothstep(1.30, 3.10, y) * noseT;
    } else if (noseMode === "rear" && noseT > 0.01 && y > 1.35) {
      z += 0.72 * smoothstep(1.30, 3.10, y) * noseT;
    }
    return [sgn * hx, y, z, h, sgn, noseT];
  };

  const zSafe0 = noseMode === "rear" ? zStart + 2.35 : zStart + 0.35;
  const zSafe1 = noseMode === "front" ? zEnd - 2.35 : zEnd - 0.35;

  const isCutout = (xc, yc, zc, sgn, noseT) => {
    if (noseT > 0.05) return false;
    if (Math.abs(xc) < 0.95) return false;
    // Open sliding boarding doors on -X platform side (1.36m wide x 2.02m tall above 0.94m deck!)
    for (const dz of doorCentersZ) {
      if (sgn < 0 && Math.abs(zc - dz) < 0.68 && yc > 0.94 && yc < 2.74) return true;
      // Glazed upper window on +X closed doors
      if (sgn > 0 && Math.abs(zc - dz) < 0.52 && yc > 1.56 && yc < 2.58) return true;
    }
    // Panoramic side windows between doors
    if (zc > zSafe0 && zc < zSafe1 && yc > 1.58 && yc < 2.58) {
      for (const dz of doorCentersZ) {
        if (Math.abs(zc - dz) < 0.88) return false;
      }
      return true;
    }
    return false;
  };

  for (const [inset, isOuter] of [[0.0, true], [0.045, false]]) {
    const start = mbShell.vertexCount;
    const stride = nU + 1;

    for (let iz = 0; iz <= nZ; iz++) {
      for (let iu = 0; iu <= nU; iu++) {
        const [x0, y0, z0, h, , noseT] = evalPt(iz, iu);
        const pZ1 = evalPt(clamp(iz + 0.4, 0, nZ), iu);
        const pZ0 = evalPt(clamp(iz - 0.4, 0, nZ), iu);
        const pU1 = evalPt(iz, iu + 0.4);
        const pU0 = evalPt(iz, iu - 0.4);

        const dzx = pZ1[0] - pZ0[0], dzy = pZ1[1] - pZ0[1], dzz = pZ1[2] - pZ0[2];
        const dux = pU1[0] - pU0[0], duy = pU1[1] - pU0[1], duz = pU1[2] - pU0[2];
        let [nx, ny, nz] = norm3(dzy * duz - dzz * duy, dzz * dux - dzx * duz, dzx * duy - dzy * dux);

        const x = x0 - nx * inset, y = y0 - ny * inset, z = z0 - nz * inset;
        if (!isOuter) { nx = -nx; ny = -ny; nz = -nz; }

        // SITEUR Línea 3 Guadalajara Livery!
        let c = colPearlWhite;
        if (!isOuter) {
          c = h < 0.18 ? colDarkUnder : shadeColor(colPearlWhite, 0.95);
        } else if (h < 0.18 || y < 0.86) {
          c = colDarkUnder;
        } else if (y < 1.12) {
          c = colCrimsonL3;
        } else if (y < 1.32) {
          c = colJadeBand;
        } else if (y > 1.50 && y < 2.64 && noseT < 0.55) {
          c = colCharcoalMask;
        } else if (y > 2.95) {
          c = colWarmSilver;
        }

        mbShell.addVertex(x, y, z, nx, ny, nz, (iu / nU) * 6.0, ((z - zStart) / (zEnd - zStart)) * 8.0, aoShade(c, y, ny, 0.0, 0.25, 1.0));
      }
    }

    for (let iz = 0; iz < nZ; iz++) {
      for (let iu = 0; iu < nU; iu++) {
        const pm = evalPt(iz + 0.5, iu + 0.5);
        if (isCutout(pm[0], pm[1], pm[2], pm[4], pm[5])) continue;
        const a = start + iz * stride + iu, b = a + 1, c = a + stride + 1, d = a + stride;
        if (isOuter) mbShell.addQuad(a, d, c, b);
        else mbShell.addQuad(a, b, c, d);
      }
    }
  }

  // Aerodynamic nose tip lower coupler apron closing the front (+Z) or rear (-Z) nose tip cleanly
  if (noseMode === "front") {
    mbShell.addSphere(0.0, 1.15, zEnd - 0.15, 0.92, 0.34, 0.42, 10, 16, colCrimsonL3, { groundY: 0.7 });
  } else if (noseMode === "rear") {
    mbShell.addSphere(0.0, 1.15, zStart + 0.15, 0.92, 0.34, 0.42, 10, 16, colCrimsonL3, { groundY: 0.7 });
  }
}

/**
 * Shared-vertex 12-pleat dark rubber articulated accordion gangway bellows connecting cars!
 */
function addAccordionGangwayBellows(mbRubber, z0, z1, nPleats, nLoop, bellowCol) {
  const nSteps = nPleats * 2;
  const start = mbRubber.vertexCount;
  const stride = nLoop + 1;

  for (let iz = 0; iz <= nSteps; iz++) {
    const z = z0 + ((z1 - z0) * iz) / nSteps;
    const pleatOut = (iz % 2 === 1) ? 0.075 : 0.0;
    for (let iu = 0; iu <= nLoop; iu++) {
      const a = (TAU * iu) / nLoop;
      // Rounded-rectangle metro gangway cross-section
      const ca = Math.cos(a), sa = Math.sin(a);
      const rx = 1.14 + pleatOut;
      const ry = 1.12 + pleatOut;
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.55) * rx;
      const sy = 2.04 + Math.sign(sa) * Math.pow(Math.abs(sa), 0.55) * ry;
      const [nx, ny, nz] = norm3(ca, sa, (iz % 2 === 1) ? 0.2 : -0.2);
      const pleatAO = pleatOut > 0 ? 1.04 : 0.72;
      mbRubber.addVertex(sx, sy, z, nx, ny, nz, iu / nLoop, iz * 0.5, aoShade(bellowCol, sy, ny, 0.8, 0.22, pleatAO));
    }
  }

  for (let iz = 0; iz < nSteps; iz++) {
    for (let iu = 0; iu < nLoop; iu++) {
      const a = start + iz * stride + iu, b = a + 1, c = a + stride + 1, d = a + stride;
      mbRubber.addQuad(a, d, c, b);
    }
  }
}

/**
 * Curved transparent glass patch for compound-raked cab windshields & side windows.
 */
function addGlassPatch(mbGlass, p00, p10, p11, p01, camber, nu, nv, rgba, flip = false) {
  const start = mbGlass.vertexCount;
  const stride = nu + 1;
  const evalP = (u, v) => {
    const bx0 = p00[0] + (p10[0] - p00[0]) * u, by0 = p00[1] + (p10[1] - p00[1]) * u, bz0 = p00[2] + (p10[2] - p00[2]) * u;
    const bx1 = p01[0] + (p11[0] - p01[0]) * u, by1 = p01[1] + (p11[1] - p01[1]) * u, bz1 = p01[2] + (p11[2] - p01[2]) * u;
    const b = Math.sin(u * Math.PI) * (0.7 + 0.3 * Math.sin(v * Math.PI));
    return [bx0 + (bx1 - bx0) * v + camber[0] * b, by0 + (by1 - by0) * v + camber[1] * b, bz0 + (bz1 - bz0) * v + camber[2] * b];
  };
  for (let j = 0; j <= nv; j++) {
    const v = j / nv;
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const p = evalP(u, v);
      const pu1 = evalP(clamp(u + 0.05, 0, 1), v), pu0 = evalP(clamp(u - 0.05, 0, 1), v);
      const pv1 = evalP(u, clamp(v + 0.05, 0, 1)), pv0 = evalP(u, clamp(v - 0.05, 0, 1));
      const ux = pu1[0] - pu0[0], uy = pu1[1] - pu0[1], uz = pu1[2] - pu0[2];
      const vx = pv1[0] - pv0[0], vy = pv1[1] - pv0[1], vz = pv1[2] - pv0[2];
      let [nx, ny, nz] = norm3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      mbGlass.addVertex(p[0], p[1], p[2], nx, ny, nz, u, v, rgba);
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = start + j * stride + i, b = a + 1, c = a + stride + 1, d = a + stride;
      if (!flip) mbGlass.addQuad(a, b, c, d);
      else mbGlass.addQuad(a, d, c, b);
    }
  }
}

function buildA23() {
  const entry = loadQueueEntry("A23");
  const scene = new GltfSceneBuilder("A23_Linea3_Tren_Ligero_Articulated");

  const matTrainPaint = scene.addMaterial("Carroceria_SITEUR_Linea3_A23", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.30,
    roughnessFactor: 0.32,
    doubleSided: true,
  });
  const matMetal = scene.addMaterial("Acero_Forjado_Pantografo_A23", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.24,
  });
  const matDarkMetal = scene.addMaterial("Bogies_Fuelles_Acoples_A23", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.35,
    roughnessFactor: 0.72,
  });
  const matInterior = scene.addMaterial("Interior_Asientos_Linea3_A23", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.60,
  });
  const matSmokeGlass = scene.addMaterial("Cristal_Panoramico_ZeroBlue_A23", {
    baseColorFactor: [1, 1, 1, 0.38],
    metallicFactor: 0.16,
    roughnessFactor: 0.12,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matGlow = scene.addMaterial("Faros_Ruta_L3_OLED_Ambar_A23", {
    baseColorFactor: [1, 0.92, 0.74, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [1.0, 0.62, 0.16],
  });

  // Strict Zero-Blue warm SITEUR Mi Tren Línea 3 palette!
  const colPearlWhite = hexToLinear("#F2ECE2");
  const colWarmSilver = hexToLinear("#CFC6B9");
  const colCharcoalMask = hexToLinear("#25211E");
  const colCrimsonL3 = hexToLinear("#CF2642"); // Warm Línea 3 rose-crimson (R=207 >> B=66, 100% Zero-Blue!)
  const colJadeBand = hexToLinear("#2D6A4F");
  const colDarkUnder = hexToLinear("#1F1C1A");
  const colBellowRubber = hexToLinear("#221F1D");
  const colForgedSteel = hexToLinear("#C8BFB2");
  const colBogieDark = hexToLinear("#2B2623");
  const colCopperStrip = hexToLinear("#C46D34");
  const colFloorTerrazzo = hexToLinear("#9A9083");
  const colSeatAmber = hexToLinear("#E58C26");
  const colGrabYellow = hexToLinear("#FFB732");
  const colSmokeGlass = [...hexToLinear("#463B31").slice(0, 3), 0.38];
  const colHeadlightWarm = hexToLinear("#FFE6B8");
  const colLedAmber = hexToLinear("#FF9E1B");
  const colTailRed = hexToLinear("#C8221E");

  const mats = { matTrainPaint, matMetal, matDarkMetal, matInterior, matSmokeGlass, matGlow };
  const cols = {
    colPearlWhite,
    colWarmSilver,
    colCharcoalMask,
    colCrimsonL3,
    colJadeBand,
    colDarkUnder,
    colForgedSteel,
    colBogieDark,
  };

  const doorsCarA = [7.4, 11.4];
  const doorsCarB = [-2.2, 2.2];
  const doorsCarC = [-11.4, -7.4];

  const childNodes = [];

  // =========================================================================
  // 1. chassis_body_curved — 3-Car Articulated SITEUR Línea 3 Monocoque Shells,
  //    2 Multi-Pleated Rubber Accordion Gangway Bellows, Single-Arm Roof
  //    Pantograph + Ceramic Insulators + HVAC Pods, Couplers & Center Bogies!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbShell = grp.addPrimitive(matTrainPaint, "three_car_articulated_metro_shells");
    const mbBellows = grp.addPrimitive(matDarkMetal, "pleated_gangway_bellows_and_bogies");
    const mbRoofGear = grp.addPrimitive(matMetal, "pantograph_couplers_and_sliding_doors");

    // Lead Cab Car A (+Z: 5.3 .. 15.2m), Center Pantograph Car B (-4.7 .. +4.7m), Trailing Cab Car C (-15.2 .. -5.3m)
    buildMetroCarShell(mbShell, 5.3, 15.2, "front", doorsCarA, cols);
    buildMetroCarShell(mbShell, -4.7, 4.7, "mid", doorsCarB, cols);
    buildMetroCarShell(mbShell, -15.2, -5.3, "rear", doorsCarC, cols);

    // 2 Multi-Pleated Dark Rubber Accordion Gangway Bellows joining Car A <-> B (+4.68..+5.32) & Car B <-> C (-5.32..-4.68)!
    addAccordionGangwayBellows(mbBellows, 4.68, 5.32, 10, 32, colBellowRubber);
    addAccordionGangwayBellows(mbBellows, -5.32, -4.68, 10, 32, colBellowRubber);

    // Retracted Open Twin-Leaf Sliding Boarding Doors alongside all 6 -X Platform Doorways!
    for (const dz of [...doorsCarA, ...doorsCarB, ...doorsCarC]) {
      for (const sgnZ of [-1, 1]) {
        mbRoofGear.addBox(-1.33, 1.84, dz + sgnZ * 1.05, 0.06, 1.82, 0.68, colPearlWhite, { groundY: 0.9 });
      }
    }

    // --- SCULPTED ARTICULATED SINGLE-ARM ROOF PANTOGRAPH & CERAMIC INSULATORS ON CAR B (`Y = 3.36 .. 4.72m`) ---
    // Base frame & 4 ribbed ceramic high-voltage standoff insulators
    for (const [ix, iz] of [[-0.52, -0.65], [0.52, -0.65], [-0.52, 0.65], [0.52, 0.65]]) {
      mbRoofGear.addCylinder(ix, 3.35, iz, 0.08, 0.07, 0.24, 10, colCrimsonL3, { rings: 3, groundY: 3.3 });
    }
    mbRoofGear.addBox(0.0, 3.60, 0.0, 1.15, 0.07, 1.45, colBogieDark, { groundY: 3.5 });
    // Lower main arm + upper Z-knee arm + twin copper-carbon overhead catenary collector strips!
    mbRoofGear.addTube([[0.0, 3.64, -0.55], [0.0, 4.18, 0.65]], 0.045, 8, colForgedSteel, { groundY: 3.6 });
    mbRoofGear.addTube([[-0.36, 4.18, 0.65], [0.0, 4.68, -0.35], [0.36, 4.18, 0.65]], 0.032, 7, colForgedSteel, { groundY: 4.0 });
    for (const czOff of [-0.46, -0.24]) {
      mbRoofGear.addTube([[-0.88, 4.70, czOff], [-0.72, 4.74, czOff], [0.72, 4.74, czOff], [0.88, 4.70, czOff]], 0.022, 7, colCopperStrip, {
        groundY: 4.5,
      });
    }

    // 3 Aerodynamic Rooftop HVAC Pods (one per car) & High-Voltage Roof Busbar Conduits
    for (const hz of [9.4, -2.6, -9.4]) {
      mbShell.addSphere(0.0, 3.42, hz, 0.96, 0.20, 1.75, 10, 18, colWarmSilver, { groundY: 3.3 });
    }
    mbRoofGear.addTube([[0.45, 3.42, -11.5], [0.45, 3.42, 11.5]], 0.028, 6, colCrimsonL3, { groundY: 3.3 });

    // Front (+Z = +15.45) & Rear (-Z = -15.45) Scharfenberg Automatic Railway Couplers
    for (const sgnZ of [-1, 1]) {
      mbBellows.addCylinder(0.0, 0.86, sgnZ * 15.1, 0.11, 0.09, 0.55, 10, colBogieDark, { pitch: sgnZ * Math.PI * 0.5, groundY: 0.7 });
      mbRoofGear.addCylinder(0.0, 0.86, sgnZ * 15.48, 0.22, 0.14, 0.18, 12, colForgedSteel, { pitch: sgnZ * Math.PI * 0.5, groundY: 0.7 });
    }

    // 2 Intermediate Articulation Jacobs Bogies at Z = +5.0m & Z = -5.0m (grounded at exact Y = 0.0000m!)
    for (const bz of [5.0, -5.0]) {
      for (const sgnX of [-1, 1]) {
        const wx = sgnX * GAUGE_HALF_X;
        addFlangedRailWheelDisc(mbRoofGear, mbBellows, wx, bz + 0.95, sgnX, cols);
        addFlangedRailWheelDisc(mbRoofGear, mbBellows, wx, bz - 0.95, sgnX, cols);
        mbBellows.addBox(wx + sgnX * 0.14, 0.52, bz, 0.11, 0.22, 2.35, colBogieDark, { groundY: 0.2 });
      }
      addRailLatheX(mbBellows, 0.0, FLANGE_RADIUS, bz + 0.95, [[0.065, -0.70], [0.065, 0.70]], 12, colBogieDark);
      addRailLatheX(mbBellows, 0.0, FLANGE_RADIUS, bz - 0.95, [[0.065, -0.70], [0.065, 0.70]], 12, colBogieDark);
    }
    // Cross-axles for Front & Rear Power Bogies
    for (const bz of [BOGIE_FRONT_Z - 1.05, BOGIE_FRONT_Z + 1.05, BOGIE_REAR_Z - 1.05, BOGIE_REAR_Z + 1.05]) {
      addRailLatheX(mbBellows, 0.0, FLANGE_RADIUS, bz, [[0.065, -0.70], [0.065, 0.70]], 12, colBogieDark);
    }

    childNodes.push(scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // =========================================================================
  // 2. cabin_interior_seats — Continuous 28m Walkable Gangway Deck + Circular
  //    Articulation Turntables, Longitudinal & Transverse Metro Seating,
  //    Stainless Stanchions & Yellow Straps, + Lead & Rear Operator Cabs!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbSeats = grp.addPrimitive(matInterior, "walkable_gangway_floor_and_metro_seats");
    const mbPoles = grp.addPrimitive(matMetal, "stainless_stanchions_and_cab_controls");
    const mbDisplays = grp.addPrimitive(matGlow, "operator_cab_and_gangway_oled_screens");

    const yDeck = 0.96;

    // Continuous 28.4m Walkable Metro Interior Deck + 2 Circular Gangway Articulation Turntable Discs!
    mbSeats.addBox(0.0, yDeck - 0.04, 0.0, 2.32, 0.08, 28.4, colFloorTerrazzo, { groundY: 0.7 });
    for (const gz of [5.0, -5.0]) {
      mbPoles.addCylinder(0.0, yDeck + 0.004, gz, 1.08, 1.08, 0.015, 24, colWarmSilver, { groundY: yDeck });
    }
    // Tactile yellow boarding threshold strips at all 6 open -X platform doors
    for (const dz of [...doorsCarA, ...doorsCarB, ...doorsCarC]) {
      mbSeats.addBox(-1.12, yDeck + 0.006, dz, 0.16, 0.010, 1.32, colGrabYellow, { skipBottom: true });
    }

    // Longitudinal Sculpted Metro Bench Modules along +X and -X walls between doors (leaving 1.36m wide walkable aisle!)
    const benchZones = [
      // [zCenter, len, sideSigns]
      [9.4, 2.1, [-1, 1]],
      [13.0, 1.4, [1]],
      [6.1, 1.2, [-1, 1]],
      [0.0, 2.6, [-1, 1]],
      [3.7, 1.2, [-1, 1]],
      [-3.7, 1.2, [-1, 1]],
      [-9.4, 2.1, [-1, 1]],
      [-6.1, 1.2, [-1, 1]],
      [-13.0, 1.4, [1]],
    ];
    for (const [bz, blen, sides] of benchZones) {
      const nBuckets = Math.max(2, Math.round(blen / 0.48));
      for (const sgn of sides) {
        const bx = sgn * 0.96;
        // Contoured continuous seat cushion & backrest along car wall
        mbSeats.addBox(bx - sgn * 0.08, yDeck + 0.42, bz, 0.44, 0.07, blen, colCrimsonL3, { groundY: yDeck });
        mbSeats.addBox(bx + sgn * 0.11, yDeck + 0.72, bz, 0.07, 0.52, blen, colCrimsonL3, { groundY: yDeck });
        // Individual priority amber/crimson bucket dividers
        for (let k = 0; k < nBuckets; k++) {
          const sz = bz - blen * 0.5 + ((k + 0.5) * blen) / nBuckets;
          const isPriority = k === 0;
          mbSeats.addBox(bx - sgn * 0.08, yDeck + 0.465, sz, 0.38, 0.025, (blen / nBuckets) * 0.82, isPriority ? colSeatAmber : colCrimsonL3, {
            groundY: yDeck,
          });
        }
      }
    }

    // Center Brushed-Stainless Triple-Loop Stanchion Poles & Twin Overhead Handrail Runs with Yellow Straps!
    for (const pz of [-11.4, -7.4, -2.2, 0.0, 2.2, 7.4, 11.4]) {
      mbPoles.addCylinder(0.0, yDeck, pz, 0.024, 0.024, 1.98, 8, colForgedSteel, { groundY: yDeck });
      mbPoles.addRing(0.0, yDeck + 1.25, pz, 0.12, 0.15, 0.03, 12, colGrabYellow, { groundY: 2.0 });
    }
    for (const rx of [-0.52, 0.52]) {
      mbPoles.addTube([[rx, 2.74, -12.6], [rx, 2.74, 12.6]], 0.020, 6, colForgedSteel, { groundY: 2.5 });
      for (let sz = -12.0; sz <= 12.0; sz += 1.2) {
        mbPoles.addRing(rx, 2.56, sz, 0.035, 0.050, 0.02, 7, colGrabYellow, { groundY: 2.4 });
      }
    }

    // Lead (+Z = +14.0) & Trailing (-Z = -14.0) Operator Cabs with Master Traction Controller & OLED Displays!
    for (const sgnZ of [-1, 1]) {
      const cabZ = sgnZ * 13.9;
      // Operator bolstered captain's chair
      mbSeats.addBox(0.0, yDeck + 0.52, cabZ - sgnZ * 0.35, 0.52, 0.10, 0.48, colCharcoalMask, { groundY: yDeck });
      mbSeats.addBox(0.0, yDeck + 0.92, cabZ - sgnZ * 0.56, 0.48, 0.72, 0.09, colCharcoalMask, { groundY: yDeck });
      // Wrap-around ergonomic control console + master traction T-throttle lever
      mbSeats.addTube([[-0.82, yDeck + 0.82, cabZ + sgnZ * 0.32], [0.0, yDeck + 0.86, cabZ + sgnZ * 0.54], [0.82, yDeck + 0.82, cabZ + sgnZ * 0.32]], 0.18, 10, colCharcoalMask, {
        groundY: 1.4,
      });
      mbPoles.addTube([[-0.28, yDeck + 0.98, cabZ + sgnZ * 0.38], [-0.28, yDeck + 1.16, cabZ + sgnZ * 0.44]], 0.018, 6, colForgedSteel, { groundY: 1.8 });
      mbPoles.addTube([[-0.36, yDeck + 1.16, cabZ + sgnZ * 0.44], [-0.20, yDeck + 1.16, cabZ + sgnZ * 0.44]], 0.022, 6, colCrimsonL3, { groundY: 1.8 });
      // Dual warm amber OLED cab diagnostic monitors
      mbDisplays.addBox(0.0, yDeck + 1.04, cabZ + sgnZ * 0.46, 0.56, 0.18, 0.03, colLedAmber, { aoStrength: 0.01 });
    }

    childNodes.push(scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // =========================================================================
  // 3. glass_windshield_tinted — Compound-Curved Lead & Rear Aerodynamic Cab
  //    Windshields + 18 Panoramic Warm-Smoked Passenger Windows (Zero-Blue!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matSmokeGlass, "compound_curved_cab_windshields_and_windows");

    // Lead (+Z) Compound-Curved Bullet Cab Windshield (`Z = 15.05 -> 14.15, Y = 1.46 -> 2.74`)
    addGlassPatch(
      mbGlass,
      [-0.96, 1.46, 14.98], [0.96, 1.46, 14.98], [0.84, 2.74, 14.15], [-0.84, 2.74, 14.15],
      [0.0, 0.05, 0.22], 18, 12, colSmokeGlass, true
    );
    // Trailing (-Z) Compound-Curved Bullet Cab Windshield (`Z = -15.05 -> -14.15`)
    addGlassPatch(
      mbGlass,
      [-0.96, 1.46, -14.98], [0.96, 1.46, -14.98], [0.84, 2.74, -14.15], [-0.84, 2.74, -14.15],
      [0.0, 0.05, -0.22], 18, 12, colSmokeGlass, false
    );

    // Panoramic Side Windows across all 3 cars (+X and -X)
    const winSpans = [
      [5.75, 6.50], [8.35, 10.45], [12.35, 13.15],
      [-4.25, -3.15], [-1.25, 1.25], [3.15, 4.25],
      [-13.15, -12.35], [-10.45, -8.35], [-6.50, -5.75],
    ];
    for (const [zA, zB] of winSpans) {
      addGlassPatch(
        mbGlass,
        [1.31, 1.56, zA], [1.31, 1.56, zB], [1.20, 2.60, zB], [1.20, 2.60, zA],
        [0.03, 0.0, 0.0], 8, 6, colSmokeGlass, false
      );
      addGlassPatch(
        mbGlass,
        [-1.31, 1.56, zA], [-1.31, 1.56, zB], [-1.20, 2.60, zB], [-1.20, 2.60, zA],
        [-0.03, 0.0, 0.0], 8, 6, colSmokeGlass, true
      );
    }

    childNodes.push(scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  // =========================================================================
  // 4..7. wheel_fl, wheel_fr, wheel_rl, wheel_rr — 4 Dual-Axle Forged-Steel
  //       Railway Bogie Wheel Nodes Grounded Strictly at Y = 0.0000m!
  // =========================================================================
  childNodes.push(buildTrainWheelNode(scene, "wheel_fl", GAUGE_HALF_X, BOGIE_FRONT_Z, 1, mats, cols));
  childNodes.push(buildTrainWheelNode(scene, "wheel_fr", -GAUGE_HALF_X, BOGIE_FRONT_Z, -1, mats, cols));
  childNodes.push(buildTrainWheelNode(scene, "wheel_rl", GAUGE_HALF_X, BOGIE_REAR_Z, 1, mats, cols));
  childNodes.push(buildTrainWheelNode(scene, "wheel_rr", -GAUGE_HALF_X, BOGIE_REAR_Z, -1, mats, cols));

  // =========================================================================
  // 8. lights_head_tail — Sculpted Boomerang LED Headlight (+Z) & Crimson
  //    Taillight (-Z) Blades, Glowing Amber "L3 ARCOS DE ZAPOPAN" Destination
  //    Matrices, Door Status Indicators & Interior Warm OLED Ceiling Coves!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbHousing = grp.addPrimitive(matDarkMetal, "headlight_and_destination_bezels");
    const mbGlow = grp.addPrimitive(matGlow, "boomerang_headlights_l3_display_and_coves");

    // Lead (+Z) Warm-White/Amber Boomerang LED Headlight Blades & Trailing (-Z) Crimson Taillight Blades!
    for (const sgnX of [-1, 1]) {
      // +Z Lead Boomerang Headlights
      mbGlow.addTube(
        [
          [sgnX * 0.56, 1.18, 15.16],
          [sgnX * 0.88, 1.28, 15.02],
          [sgnX * 0.96, 1.48, 14.85],
        ],
        0.042,
        8,
        colHeadlightWarm,
        { aoStrength: 0.01 }
      );
      mbGlow.addSphere(sgnX * 0.72, 1.22, 15.10, 0.06, 0.05, 0.04, 8, 10, colHeadlightWarm, { aoStrength: 0.01 });

      // -Z Trailing Crimson Red Boomerang LED Taillight Blades
      mbGlow.addTube(
        [
          [sgnX * 0.56, 1.18, -15.16],
          [sgnX * 0.88, 1.28, -15.02],
          [sgnX * 0.96, 1.48, -14.85],
        ],
        0.042,
        8,
        colTailRed,
        { aoStrength: 0.01 }
      );
    }

    // Overhead Glowing Amber Matrix LED Destination Headers ("L3 · ARCOS DE ZAPOPAN" at +Z & -Z!)
    for (const sgnZ of [-1, 1]) {
      mbHousing.addBox(0.0, 2.58, sgnZ * 14.32, 1.32, 0.22, 0.08, colCharcoalMask, { groundY: 2.4 });
      // "L3" crimson-amber route badge + destination LED matrix bars
      mbGlow.addBox(-0.46, 2.58, sgnZ * 14.37, 0.26, 0.14, 0.02, colCrimsonL3, { aoStrength: 0.01 });
      mbGlow.addBox(0.14, 2.60, sgnZ * 14.37, 0.82, 0.06, 0.02, colLedAmber, { aoStrength: 0.01 });
      mbGlow.addBox(0.10, 2.53, sgnZ * 14.37, 0.68, 0.035, 0.02, colGrabYellow, { aoStrength: 0.01 });
    }

    // Exterior Amber Door-Open Indicator Strips above all 6 open -X platform doors
    for (const dz of [...doorsCarA, ...doorsCarB, ...doorsCarC]) {
      mbGlow.addBox(-1.26, 2.78, dz, 0.04, 0.05, 1.18, colLedAmber, { aoStrength: 0.01 });
    }

    // Twin 27m Continuous Interior Warm-Amber OLED Ceiling Light Coves!
    for (const lx of [-0.62, 0.62]) {
      mbGlow.addBox(lx, 3.04, 0.0, 0.10, 0.03, 26.8, colHeadlightWarm, { aoStrength: 0.01 });
    }

    childNodes.push(scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  scene.addNode({
    name: `${entry.id}_Root`,
    children: childNodes,
    isRoot: true,
    extras: { shardId: entry.id, tier: entry.tier, category: entry.category, license: "MIT" },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_A23.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM: entry.dimensionsM ?? {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex || "#FF6B00",
    parts: [`${entry.id}_Root`, ...entry.requiredParts],
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0 ? { entrances: entry.entrances } : {}),
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildA23();
