#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: A26 — Rotoplas Tinaco Turbo Flood-Surfing Hydro-Raft (Lopez Mateos Edition)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "A26";
const TAU = Math.PI * 2;

function loadQueueEntry(shardId) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw?.shards) ? raw.shards : [];
  const found = list.find((s) => s && s.id === shardId);
  if (!found) {
    throw new Error(`Shard ${shardId} not found in WORK_QUEUE.json`);
  }
  return found;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

function mixRgba(a, b, t) {
  const s = clamp(t, 0, 1);
  return [
    a[0] + (b[0] - a[0]) * s,
    a[1] + (b[1] - a[1]) * s,
    a[2] + (b[2] - a[2]) * s,
    a.length > 3 && b.length > 3 ? a[3] + (b[3] - a[3]) * s : 1.0,
  ];
}

function bakeAo(y, ny, groundY = 0.0, aoStr = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 2.2));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return clamp(fade * dir * extra, 0.24, 1.06);
}

/**
 * High-efficiency shared-vertex parametric 3D surface loft (~0.52 verts/tri).
 * evalFn(u, v, iu, iv) -> { x, y, z, color, ao } for iu in [0..nu], iv in [0..nv].
 * Automatically computes smooth unit normals via central differences and avoids pole degeneracies!
 */
function addParametricLoft(mb, nu, nv, evalFn, opts = {}) {
  const cols = Math.max(2, Math.round(nu));
  const rows = Math.max(2, Math.round(nv));
  const closedU = Boolean(opts.closedU);
  const closedV = Boolean(opts.closedV);
  const flip = Boolean(opts.flipNormals);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.32;
  const uScale = opts.uScale ?? 1.0;
  const vScale = opts.vScale ?? 1.0;

  const stride = rows + 1;
  const total = (cols + 1) * (rows + 1);
  const px = new Float64Array(total);
  const py = new Float64Array(total);
  const pz = new Float64Array(total);
  const colsArr = new Array(total);
  const aoArr = new Float64Array(total);

  for (let iu = 0; iu <= cols; iu++) {
    const u = iu / cols;
    for (let iv = 0; iv <= rows; iv++) {
      const v = iv / rows;
      const k = iu * stride + iv;
      const pt = evalFn(u, v, iu, iv);
      px[k] = pt.x;
      py[k] = pt.y;
      pz[k] = pt.z;
      colsArr[k] = pt.color;
      aoArr[k] = pt.ao ?? 1.0;
    }
  }

  const start = mb.vertexCount;
  for (let iu = 0; iu <= cols; iu++) {
    const iuPrev = closedU ? (iu === 0 ? cols - 1 : iu - 1) : Math.max(0, iu - 1);
    const iuNext = closedU ? (iu === cols ? 1 : (iu + 1) % cols) : Math.min(cols, iu + 1);

    for (let iv = 0; iv <= rows; iv++) {
      const ivPrev = closedV ? (iv === 0 ? rows - 1 : iv - 1) : Math.max(0, iv - 1);
      const ivNext = closedV ? (iv === rows ? 1 : (iv + 1) % rows) : Math.min(rows, iv + 1);

      const k = iu * stride + iv;
      const ku0 = iuPrev * stride + iv;
      const ku1 = iuNext * stride + iv;
      const kv0 = iu * stride + ivPrev;
      const kv1 = iu * stride + ivNext;

      const tux = px[ku1] - px[ku0];
      const tuy = py[ku1] - py[ku0];
      const tuz = pz[ku1] - pz[ku0];

      const tvx = px[kv1] - px[kv0];
      const tvy = py[kv1] - py[kv0];
      const tvz = pz[kv1] - pz[kv0];

      let [nx, ny, nz] = cross3(tux, tuy, tuz, tvx, tvy, tvz);
      if (Math.hypot(nx, ny, nz) < 1e-9) {
        // Pole fallback: outward from centroid
        nx = px[k];
        ny = py[k] - 0.8;
        nz = pz[k];
      }
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      [nx, ny, nz] = norm3(nx, ny, nz);
      const f = bakeAo(py[k], ny, groundY, aoStr, aoArr[k]);
      mb.addVertex(
        px[k],
        py[k],
        pz[k],
        nx,
        ny,
        nz,
        (iu / cols) * uScale,
        (iv / rows) * vScale,
        shadeColor(colsArr[k], f)
      );
    }
  }

  const triArea2 = (ia, ib, ic) => {
    const ux = px[ib] - px[ia], uy = py[ib] - py[ia], uz = pz[ib] - pz[ia];
    const vx = px[ic] - px[ia], vy = py[ic] - py[ia], vz = pz[ic] - pz[ia];
    const [cx, cy, cz] = cross3(ux, uy, uz, vx, vy, vz);
    return Math.hypot(cx, cy, cz);
  };

  for (let iu = 0; iu < cols; iu++) {
    for (let iv = 0; iv < rows; iv++) {
      const k00 = iu * stride + iv;
      const k10 = (iu + 1) * stride + iv;
      const k11 = k10 + 1;
      const k01 = k00 + 1;

      const a = start + k00;
      const b = start + k10;
      const c = start + k11;
      const d = start + k01;

      if (!flip) {
        if (triArea2(k00, k10, k11) > 1e-7) mb.addTriangle(a, b, c);
        if (triArea2(k00, k11, k01) > 1e-7) mb.addTriangle(a, c, d);
      } else {
        if (triArea2(k00, k11, k10) > 1e-7) mb.addTriangle(a, c, b);
        if (triArea2(k00, k01, k11) > 1e-7) mb.addTriangle(a, d, c);
      }
    }
  }
}

function buildTinacoHydroRaftA26() {
  const entry = loadQueueEntry(SHARD_ID);
  const OUT_GLB = path.join(__dirname, entry.glbFile);
  const OUT_MANIFEST = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("A26_Rotoplas_Tinaco_Turbo_Hydro_Raft");

  // Warm Zero-Blue OLED PBR Material Library
  const matTinacoPoly = scene.addMaterial("Polietileno_Rotoplas_Negro_Beige", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.42,
  });
  const matPontoons = scene.addMaterial("Pontones_Rescate_Naranja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.34,
  });
  const matChrome = scene.addMaterial("Acero_Inoxidable_Turbina_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
  });
  const matRubber = scene.addMaterial("Caucho_Anfibio_Tread", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.10,
    roughnessFactor: 0.78,
  });
  const matInterior = scene.addMaterial("Cabina_Marina_Cuero_Teca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.56,
  });
  const matGlassTinted = scene.addMaterial("Parabrisas_Curvo_Ahumado_Calido", {
    baseColorFactor: [0.88, 0.76, 0.62, 0.46],
    metallicFactor: 0.22,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matGlowAmber = scene.addMaterial("Faros_Estrobo_Ambar_OLED", {
    baseColorFactor: [1.0, 0.86, 0.52, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.58, 0.12],
  });
  const matGlowTail = scene.addMaterial("Luces_Popa_Carmesi_Calido", {
    baseColorFactor: [1.0, 0.32, 0.18, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.18, 0.06],
  });

  // Strict Zero-Blue Linear Palette
  const colRotoBlack = hexToLinear("#1E1C1A");
  const colRotoCharcoal = hexToLinear("#2C2926");
  const colRotoBeige = hexToLinear("#DFCCB0");
  const colRotoSand = hexToLinear("#C9B08C");
  const colRescueOrange = hexToLinear("#FF6B00");
  const colAmberGold = hexToLinear("#FFB74D");
  const colTapatioRed = hexToLinear("#D9381E");
  const colIvory = hexToLinear("#F5EFE4");
  const colSteel = hexToLinear("#D6D0C6");
  const colDarkBronze = hexToLinear("#362E28");
  const colBrass = hexToLinear("#CC9846");
  const colRubber = hexToLinear("#1B1A18");
  const colTeak = hexToLinear("#8C5430");
  const colTeakDark = hexToLinear("#4E2E1A");
  const colSeatTan = hexToLinear("#C47D46");
  const colGlassBronze = hexToLinear("#6E5640");

  const partNodeMap = new Map();

  // Exact wheel coordinates & radius (resting cleanly on Y = 0.0000m!)
  const wheelR = 0.3500;
  const wheelToroidMinor = 0.1150;
  const wheelToroidMajor = wheelR - wheelToroidMinor; // 0.2350 -> minY = 0.3500 - (0.2350 + 0.1150) = 0.0000m!
  const wheelPositions = [
    { name: "wheel_fl", wx: -1.04, wz: 1.24, side: -1 },
    { name: "wheel_fr", wx: 1.04, wz: 1.24, side: 1 },
    { name: "wheel_rl", wx: -1.04, wz: -1.20, side: -1 },
    { name: "wheel_rr", wx: 1.04, wz: -1.20, side: 1 },
  ];

  // =========================================================================
  // 1. chassis_body_curved — Sculpted Ribbed Rotoplas Tinaco Hull, Catamaran Pontoons,
  //    Beveled Wheel-Arch Fenders, Twin Turbo Water-Jets & Roll-Arch!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbHull = grp.addPrimitive(matTinacoPoly, "tinaco_ribbed_curved_hull");
    const mbPontoon = grp.addPrimitive(matPontoons, "catamaran_outrigger_pontoons");
    const mbJet = grp.addPrimitive(matChrome, "twin_turbo_waterjets_rollbar");

    // ----- A) MAIN SCULPTED ROTOPLAS 2500L RIBBED AMPHIBIOUS HULL (Z in [-2.08, +2.24]) -----
    // Smooth multi-station loft: 76 stations along Z x 60 circumferential segments!
    // Incorporates:
    //   - Conical wave-piercing Tinaco shoulder & bow nose (+Z)
    //   - 6 deep circumferential Rotoplas structural ribs
    //   - Molded V-stepped hydroplane keel along bottom
    //   - Smoothly recessed open-top cockpit cutout in Z in [-0.88, +0.96]
    //   - 4 integrated flared wheel-arch blisters over wheel_fl..rr
    const zStern = -2.06;
    const zBow = 2.24;
    addParametricLoft(mbHull, 76, 60, (u, v) => {
      // Non-uniform u clustering at stern/bow caps for crisp rounded noses
      const z = zStern + (zBow - zStern) * u;
      const theta = v * TAU; // 0 = +Y top, PI/2 = +X starboard, PI = -Y keel, 3PI/2 = -X port
      const st = Math.sin(theta);
      const ct = Math.cos(theta);

      // Longitudinal Tinaco envelope radius
      let env = 1.0;
      if (z < -1.82) {
        const t = clamp((z - zStern) / 0.24, 0, 1);
        env = 0.22 + 0.78 * Math.sqrt(t);
      } else if (z > 1.32) {
        // Iconic Rotoplas conical Tinaco shoulder tapering to front screw-lid collar + wave bow!
        const t = clamp((zBow - z) / (zBow - 1.32), 0, 1);
        env = 0.24 + 0.76 * Math.pow(t, 0.68);
      }

      // 6 Deep circumferential Rotoplas structural reinforcement ribs in cylindrical midsection
      let rib = 0.0;
      if (z > -1.68 && z < 1.24) {
        for (const rz of [-1.46, -1.04, -0.56, 0.04, 0.56, 1.04]) {
          const dz = (z - rz) / 0.085;
          rib += 0.042 * Math.exp(-dz * dz);
        }
      }

      let rx = (0.86 + rib) * env;
      let ry = (0.68 + rib * 0.85) * env;
      let yCenter = 0.96 + (z > 1.1 ? (z - 1.1) * 0.08 : 0.0);

      // V-stepped hydroplane planing keel on bottom half (ct < 0)
      if (ct < -0.15) {
        const keelSharp = Math.pow(Math.abs(ct), 2.2) * 0.11 * env;
        ry += keelSharp;
        // Twin planing strakes along bottom
        const strake = Math.exp(-Math.pow((Math.abs(st) - 0.52) / 0.08, 2)) * 0.028 * env;
        ry += strake;
      }

      // 4 Smoothly flared amphibious wheel-arch fender blisters along lower flanks
      let isFenderFlare = false;
      for (const wz of [-1.20, 1.24]) {
        const dzw = (z - wz) / 0.44;
        if (Math.abs(dzw) < 1.15 && Math.abs(st) > 0.62 && ct < 0.25 && ct > -0.78) {
          const archBell = Math.exp(-dzw * dzw * 1.8) * Math.exp(-Math.pow((ct + 0.24) / 0.36, 2));
          rx += 0.19 * archBell;
          ry += 0.05 * archBell;
          if (archBell > 0.36) isFenderFlare = true;
        }
      }

      let x = rx * st;
      let y = yCenter + ry * ct;

      // Smoothly carved open-top cockpit coaming well (Z in [-0.90, +0.96], upper crown ct > 0.28)
      let inCockpitWell = false;
      let onCoamingRim = false;
      if (z > -0.94 && z < 1.00 && ct > 0.22) {
        const zFade = clamp(Math.min((z - (-0.94)) / 0.18, (1.00 - z) / 0.18), 0, 1);
        const rimFade = clamp((ct - 0.22) / 0.22, 0, 1);
        const blend = zFade * rimFade;
        if (blend > 0.02) {
          const tubY = 0.58 + 0.12 * (1.0 - Math.cos(st * 1.2));
          y = y * (1.0 - blend) + tubY * blend;
          if (blend > 0.55) inCockpitWell = true;
          else onCoamingRim = true;
        }
      }

      // Authentic Rotoplas color zoning:
      //   - Beige antibacterial inner liner inside cockpit well & rolled coaming lip
      //   - Rescue-orange racing/waterline stripe & wheel-arch fender trim
      //   - Matte Rotoplas carbon-black ribbed body
      let col = colRotoBlack;
      if (inCockpitWell) {
        col = colRotoBeige;
      } else if (onCoamingRim) {
        col = colRotoSand;
      } else if (isFenderFlare) {
        col = colRescueOrange;
      } else if (Math.abs(ct - 0.04) < 0.09 && z > -1.75 && z < 1.55) {
        col = colRescueOrange; // High-vis Lopez Mateos flood-rescue stripe!
      } else if (Math.abs(ct - 0.04) < 0.13 && z > -1.75 && z < 1.55) {
        col = colIvory;
      } else if (rib > 0.022) {
        col = colRotoCharcoal;
      }

      return { x, y, z, color: col, ao: inCockpitWell ? 0.86 : 1.0 };
    }, { closedV: true, flipNormals: false, groundY: 0.0, uScale: 2.4, vScale: 2.0 });

    // Stern transom cap & Bow iconic threaded Rotoplas Screw-Lid Hatch (at Z = +2.24, Y = 1.05)!
    mbHull.addSphere(0, 0.95, zStern + 0.02, 0.22, 0.18, 0.08, 8, 16, colRotoCharcoal, { groundY: 0.5 });
    addParametricLoft(mbHull, 10, 28, (u, v) => {
      const a = v * TAU;
      const r = 0.26 * (1.0 - u * 0.96);
      const lug = u < 0.65 ? 0.022 * Math.max(0, Math.cos(a * 10.0)) : 0.0;
      return {
        x: (r + lug) * Math.sin(a),
        y: 1.03 + (r + lug) * Math.cos(a),
        z: zBow - 0.02 + 0.11 * Math.sin(u * Math.PI * 0.5),
        color: u > 0.55 ? colRotoBeige : colRotoBlack,
        ao: 1.0,
      };
    }, { closedV: true, flipNormals: false, groundY: 0.6 });

    // ----- B) TWIN CATAMARAN OUTRIGGER HYDRO-PONTOONS (X = +-1.36m, Z in [-1.82, +1.86]) -----
    for (const sx of [-1, 1]) {
      const px0 = sx * 1.38;
      addParametricLoft(mbPontoon, 46, 30, (u, v) => {
        const z = -1.82 + 3.68 * u;
        const a = v * TAU;
        const sa = Math.sin(a);
        const ca = Math.cos(a);

        // Streamlined torpedo wave-piercing taper at bow (+Z) & stern (-Z)
        let taper = 1.0;
        if (u < 0.14) taper = 0.12 + 0.88 * Math.pow(u / 0.14, 0.55);
        else if (u > 0.78) taper = 0.08 + 0.92 * Math.pow((1.0 - u) / 0.22, 0.62);

        const rib = (u > 0.18 && u < 0.76) ? 0.012 * Math.max(0, Math.sin(u * Math.PI * 16.0)) : 0.0;
        // Flat non-slip step deck on top (ca > 0.55), sharp V-chine keel on bottom (ca < -0.4)
        const flatTop = ca > 0.55 ? 0.86 : 1.0;
        const vKeel = ca < -0.35 ? 1.12 : 1.0;

        const rx = (0.24 + rib) * taper;
        const ry = (0.22 + rib) * taper * flatTop * vKeel;
        const bowLift = u > 0.72 ? Math.pow((u - 0.72) / 0.28, 1.6) * 0.14 : 0.0;

        const x = px0 + rx * sa;
        const y = 0.54 + bowLift + ry * ca;

        let col = colRescueOrange;
        if (ca > 0.68 && u > 0.22 && u < 0.74) col = colRotoBlack; // Non-slip step tread pad
        else if (Math.abs(u - 0.50) < 0.06 || Math.abs(u - 0.34) < 0.03) col = colIvory;
        else if (ca < -0.45) col = colRotoCharcoal;

        return { x, y, z, color: col, ao: 1.0 };
      }, { closedV: true, flipNormals: false, groundY: 0.0, uScale: 2.0, vScale: 1.2 });

      // Curved hydrofoil cross-wing struts & diagonal stainless braces linking pontoons to Tinaco hull
      for (const sz of [-0.62, 0.64]) {
        addParametricLoft(mbJet, 14, 14, (u, v) => {
          const x = sx * (0.72 + 0.62 * u);
          const a = v * TAU;
          const archY = 0.78 - 0.16 * u + 0.07 * Math.sin(u * Math.PI);
          const chord = 0.16 - 0.03 * u;
          const thick = 0.042;
          return {
            x,
            y: archY + thick * Math.cos(a),
            z: sz + chord * Math.sin(a),
            color: u > 0.45 && u < 0.58 ? colRescueOrange : colSteel,
            ao: 0.98,
          };
        }, { closedV: true, flipNormals: sx > 0, groundY: 0.4 });

        mbJet.addTube([
          [sx * 0.76, 0.54, sz],
          [sx * 1.06, 0.60, sz],
          [sx * 1.34, 0.56, sz],
        ], 0.024, 8, colDarkBronze, { groundY: 0.4 });
      }
    }

    // ----- C) AMPHIBIOUS DOUBLE-WISHBONE SUSPENSION A-ARMS & COIL-OVER SHOCKS TO ALL 4 WHEELS -----
    for (const wp of wheelPositions) {
      const s = wp.side;
      const hubX = wp.wx - s * 0.10;
      const inX = s * 0.60;
      // Upper & lower wishbone A-arms
      mbJet.addTube([
        [inX, 0.46, wp.wz - 0.18],
        [hubX, wheelR - 0.04, wp.wz],
        [inX, 0.46, wp.wz + 0.18],
      ], 0.022, 7, colDarkBronze, { groundY: 0.2 });
      mbJet.addTube([
        [inX, 0.62, wp.wz - 0.15],
        [hubX, wheelR + 0.08, wp.wz],
        [inX, 0.62, wp.wz + 0.15],
      ], 0.020, 7, colDarkBronze, { groundY: 0.2 });
      // Helical orange coil-over shock absorber!
      mbJet.addTube([[hubX, wheelR + 0.04, wp.wz], [s * 0.72, 0.84, wp.wz]], 0.024, 8, colSteel, { groundY: 0.3 });
      const coilPts = [];
      const coilTurns = 5;
      const coilSteps = 26;
      for (let k = 0; k <= coilSteps; k++) {
        const t = k / coilSteps;
        const ang = t * TAU * coilTurns;
        const cx = hubX + (s * 0.72 - hubX) * (0.18 + 0.68 * t);
        const cy = (wheelR + 0.04) + (0.84 - (wheelR + 0.04)) * (0.18 + 0.68 * t);
        coilPts.push([cx + 0.042 * Math.cos(ang), cy, wp.wz + 0.042 * Math.sin(ang)]);
      }
      mbPontoon.addTube(coilPts, 0.011, 6, colRescueOrange, { groundY: 0.3 });
    }

    // ----- D) TWIN TURBO WATER-JET PUMP THRUSTERS AT STERN (X = +-0.42m, Z = -2.02 -> -2.56m) -----
    for (const sx of [-1, 1]) {
      const jx = sx * 0.42;
      // Sculpted Venturi pump-jet shroud & vectoring nozzle via parametric loft
      addParametricLoft(mbJet, 18, 24, (u, v) => {
        const z = -1.96 - 0.60 * u;
        const a = v * TAU;
        const rProfile = 0.24 - 0.06 * Math.sin(u * Math.PI * 0.75) + (u > 0.78 ? 0.025 : 0.0);
        return {
          x: jx + rProfile * Math.sin(a),
          y: 0.72 + rProfile * Math.cos(a),
          z,
          color: u > 0.72 ? colDarkBronze : colSteel,
          ao: 0.96,
        };
      }, { closedV: true, flipNormals: true, groundY: 0.4 });

      // Inner dark Venturi throat + 6-blade bronze turbo impeller rotor!
      addParametricLoft(mbJet, 8, 20, (u, v) => {
        const z = -2.56 + 0.34 * u;
        const a = v * TAU;
        const rIn = 0.175 - 0.02 * u;
        return {
          x: jx + rIn * Math.sin(a),
          y: 0.72 + rIn * Math.cos(a),
          z,
          color: colDarkBronze,
          ao: 0.65,
        };
      }, { closedV: true, flipNormals: true, groundY: 0.4 });

      mbJet.addSphere(jx, 0.72, -2.36, 0.055, 0.055, 0.10, 8, 12, colBrass, { groundY: 0.5 });
      for (let b = 0; b < 6; b++) {
        const ba = (TAU * b) / 6;
        mbJet.addTube([
          [jx + 0.04 * Math.cos(ba), 0.72 + 0.04 * Math.sin(ba), -2.32],
          [jx + 0.16 * Math.cos(ba + 0.42), 0.72 + 0.16 * Math.sin(ba + 0.42), -2.42],
        ], 0.016, 6, colBrass, { groundY: 0.5 });
      }

      // Articulated reverse-bucket steering hood & chrome turbo snorkel intake pipe!
      mbJet.addTube([
        [jx - 0.21, 0.72, -2.48],
        [jx - 0.18, 0.92, -2.62],
        [jx + 0.18, 0.92, -2.62],
        [jx + 0.21, 0.72, -2.48],
      ], 0.026, 7, colRescueOrange, { groundY: 0.5 });
      mbJet.addTube([
        [jx, 1.26, -1.52],
        [jx, 1.56, -1.62],
        [jx, 1.68, -1.46],
      ], 0.058, 12, colSteel, { groundY: 1.2 });
    }

    // ----- E) STAINLESS MARINE ROLL-ARCH, RESCUE LIFEBUOYS & BOW MOORING CLEAT -----
    const archPtsA = [];
    const archPtsB = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const a = Math.PI * t;
      const x = -0.74 * Math.cos(a);
      const y = 1.30 + 0.94 * Math.sin(a);
      archPtsA.push([x, y, -0.78]);
      archPtsB.push([x * 0.96, y - 0.04, -1.04]);
    }
    mbJet.addTube(archPtsA, 0.036, 10, colSteel, { groundY: 1.2 });
    mbJet.addTube(archPtsB, 0.030, 10, colSteel, { groundY: 1.2 });
    for (const sx of [-0.62, 0.0, 0.62]) {
      const yStrut = 1.30 + 0.90 * Math.sqrt(Math.max(0, 1 - (sx / 0.74) ** 2));
      mbJet.addTube([[sx, yStrut, -0.78], [sx * 0.96, yStrut - 0.04, -1.04]], 0.022, 7, colSteel, { groundY: 1.3 });
    }

    // Twin classic rescue-orange & white lifebuoys mounted on port & starboard roll-arch stanchions!
    for (const sx of [-1, 1]) {
      const bx = sx * 0.80;
      const by = 1.58;
      const bz = -0.90;
      addParametricLoft(mbPontoon, 24, 14, (u, v) => {
        const a = u * TAU;
        const b = v * TAU;
        const R = 0.24;
        const r = 0.062;
        const band = Math.floor(((u * 8) % 8)) % 2 === 0;
        return {
          x: bx + sx * r * Math.cos(b),
          y: by + (R + r * Math.sin(b)) * Math.cos(a),
          z: bz + (R + r * Math.sin(b)) * Math.sin(a),
          color: band ? colRescueOrange : colIvory,
          ao: 1.0,
        };
      }, { closedU: true, closedV: true, flipNormals: sx > 0, groundY: 1.2 });
    }

    // Bow mooring cleat & coiled rescue rope on Tinaco foredeck (Z = +1.48)
    mbJet.addCylinder(0, 1.52, 1.44, 0.04, 0.03, 0.08, 10, colBrass, { groundY: 1.4 });
    mbJet.addTube([[-0.16, 1.60, 1.44], [0.16, 1.60, 1.44]], 0.022, 8, colBrass, { groundY: 1.4 });
    for (let r = 0; r < 3; r++) {
      const ropeR = 0.14 + r * 0.032;
      const rPts = [];
      for (let i = 0; i <= 18; i++) {
        const a = (TAU * i) / 18;
        rPts.push([ropeR * Math.cos(a), 1.54 - r * 0.01, 1.18 + ropeR * Math.sin(a)]);
      }
      mbHull.addTube(rPts, 0.015, 6, colRotoBeige, { groundY: 1.4 });
    }

    partNodeMap.set("chassis_body_curved", scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // =========================================================================
  // 2. cabin_interior_seats — Ribbed Teak Deck, Sculpted Captain/Co-Pilot Bucket Seats,
  //    Destroyer Helm Wheel, Billet Throttles, Illuminated Gauges & Emergency Paddle!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbCabin = grp.addPrimitive(matInterior, "cockpit_deck_bucket_seats");
    const mbHelm = grp.addPrimitive(matChrome, "helm_wheel_throttles_bezels");
    const mbGauges = grp.addPrimitive(matGlowAmber, "oled_flood_sonar_gauges");

    // Non-slip ribbed marine teak cockpit floor slab (X in [-0.60, 0.60], Z in [-0.82, 0.86], Y = 0.62m)
    addParametricLoft(mbCabin, 22, 24, (u, v) => {
      const x = -0.58 + 1.16 * u;
      const z = -0.80 + 1.64 * v;
      const plank = Math.abs(((x % 0.09) + 0.09) % 0.09 - 0.045) > 0.036;
      return {
        x,
        y: 0.62 + (plank ? -0.005 : 0.004),
        z,
        color: plank ? colTeakDark : colTeak,
        ao: 0.90,
      };
    }, { flipNormals: true, groundY: 0.5 });

    // Twin Sculpted Ergonomic Marine Bucket Seats (Captain at X = -0.30, Co-Pilot at X = +0.30, Z = -0.22)
    for (const sx of [-0.30, 0.30]) {
      // Pedestal mount
      mbHelm.addCylinder(sx, 0.62, -0.22, 0.11, 0.08, 0.18, 12, colSteel, { groundY: 0.6 });

      // Curved bolstered seat cushion loft
      addParametricLoft(mbCabin, 14, 16, (u, v) => {
        const lx = -0.23 + 0.46 * u;
        const lz = -0.24 + 0.48 * v;
        const bolster = Math.pow(Math.abs(u - 0.5) * 2.0, 2.4) * 0.075;
        const thickness = Math.sin(Math.PI * clamp(v, 0.04, 0.96)) * 0.055;
        const isStripe = Math.abs(u - 0.5) < 0.16;
        return {
          x: sx + lx,
          y: 0.80 + bolster + thickness,
          z: -0.18 + lz,
          color: isStripe ? colIvory : colSeatTan,
          ao: 0.95,
        };
      }, { flipNormals: true, groundY: 0.6 });

      // Curved bolstered backrest + integrated headrest shell (-Z = -0.40, rising Y = 0.82 -> 1.48m)
      addParametricLoft(mbCabin, 14, 18, (u, v) => {
        const widthScale = v > 0.74 ? 0.62 + 0.38 * Math.cos(((v - 0.74) / 0.26) * Math.PI * 0.5) : 1.0;
        const lx = (-0.23 + 0.46 * u) * widthScale;
        const bolsterZ = Math.pow(Math.abs(u - 0.5) * 2.0, 2.2) * 0.085 * widthScale;
        const reclineZ = -0.38 - 0.11 * v + bolsterZ;
        const y = 0.82 + 0.68 * v;
        const isOrangeInsert = Math.abs(u - 0.5) < 0.18 && v > 0.15 && v < 0.72;
        return {
          x: sx + lx,
          y,
          z: reclineZ,
          color: isOrangeInsert ? colRescueOrange : (v > 0.76 ? colRotoCharcoal : colSeatTan),
          ao: 0.96,
        };
      }, { groundY: 0.7 });

      // Back shell of bucket seat + 4-point rescue-orange harness straps!
      addParametricLoft(mbCabin, 10, 12, (u, v) => {
        const widthScale = v > 0.74 ? 0.65 : 1.0;
        const lx = (-0.22 + 0.44 * u) * widthScale;
        return {
          x: sx + lx,
          y: 0.82 + 0.66 * v,
          z: -0.43 - 0.11 * v - 0.03 * Math.sin(u * Math.PI),
          color: colRotoCharcoal,
          ao: 0.92,
        };
      }, { flipNormals: true, groundY: 0.7 });

      for (const hOff of [-0.08, 0.08]) {
        mbCabin.addTube([
          [sx + hOff, 1.32, -0.44],
          [sx + hOff * 0.75, 1.06, -0.37],
          [sx + hOff * 0.55, 0.86, -0.26],
        ], 0.018, 6, colRescueOrange, { groundY: 0.8 });
      }
    }

    // Curved Marine Helm Console & Binnacle Hood (Z in [+0.42, +0.92], X in [-0.58, +0.58])
    addParametricLoft(mbCabin, 20, 14, (u, v) => {
      const x = -0.56 + 1.12 * u;
      const z = 0.44 + 0.46 * v;
      const binnacleBump = Math.exp(-Math.pow((x + 0.28) / 0.26, 2)) * 0.11 * Math.sin(v * Math.PI);
      const centerBump = Math.exp(-Math.pow((x - 0.18) / 0.22, 2)) * 0.06 * Math.sin(v * Math.PI);
      const y = 0.98 + 0.18 * Math.sin(v * Math.PI * 0.75) + binnacleBump + centerBump;
      return {
        x,
        y,
        z,
        color: v < 0.22 ? colSeatTan : colRotoCharcoal,
        ao: 0.96,
      };
    }, { flipNormals: true, groundY: 0.8 });

    // Stainless 6-Spoke Destroyer Ship Steering Wheel at Captain Position (X = -0.28, Y = 1.14, Z = 0.36)
    const hx = -0.28, hy = 1.14, hz = 0.36;
    const tilt = 0.42; // angled ergonomically toward captain
    mbHelm.addTube([[hx, 1.02, 0.52], [hx, hy, hz]], 0.032, 10, colDarkBronze, { groundY: 1.0 });
    mbHelm.addSphere(hx, hy, hz, 0.048, 0.048, 0.048, 8, 12, colBrass, { groundY: 1.0 });

    const wheelRim = [];
    const rimR = 0.19;
    for (let i = 0; i <= 28; i++) {
      const a = (TAU * i) / 28;
      const ly = rimR * Math.sin(a);
      wheelRim.push([hx + rimR * Math.cos(a), hy + ly * Math.cos(tilt), hz - ly * Math.sin(tilt)]);
    }
    mbHelm.addTube(wheelRim, 0.018, 8, colSteel, { groundY: 1.0 });
    for (let s = 0; s < 6; s++) {
      const a = (TAU * s) / 6;
      const ly = (rimR + 0.035) * Math.sin(a);
      mbHelm.addTube([
        [hx, hy, hz],
        [hx + (rimR + 0.035) * Math.cos(a), hy + ly * Math.cos(tilt), hz - ly * Math.sin(tilt)],
      ], 0.010, 6, colSteel, { groundY: 1.0 });
    }

    // Twin Billet Throttle / Water-Jet Vector Levers (X = 0.04, Y = 1.08, Z = 0.48)
    mbHelm.addCylinder(0.04, 1.02, 0.50, 0.075, 0.065, 0.06, 12, colDarkBronze, { groundY: 1.0 });
    for (const [lxOff, knobCol, fwd] of [[-0.025, colRescueOrange, 0.09], [0.025, colTapatioRed, 0.04]]) {
      mbHelm.addTube([
        [0.04 + lxOff, 1.06, 0.50],
        [0.04 + lxOff, 1.22, 0.50 + fwd],
      ], 0.010, 6, colSteel, { groundY: 1.0 });
      mbCabin.addSphere(0.04 + lxOff, 1.23, 0.50 + fwd, 0.024, 0.018, 0.018, 6, 10, knobCol, { groundY: 1.0 });
    }

    // Illuminated Warm-Amber Analog Gauges, Compass Dome & "LOPEZ MATEOS SONAR" Screen!
    for (const gx of [-0.42, -0.28, -0.14]) {
      mbHelm.addRing(gx, 1.16, 0.58, 0.042, 0.052, 0.025, 14, colBrass, { groundY: 1.1 });
      mbGauges.addCylinder(gx, 1.16, 0.58, 0.041, 0.041, 0.020, 14, colAmberGold, { aoStrength: 0.03 });
    }
    // Flood-depth OLED sonar display on co-pilot console + brass binnacle compass
    mbHelm.addBox(0.24, 1.14, 0.58, 0.28, 0.16, 0.04, colDarkBronze, { groundY: 1.0 });
    mbGauges.addBox(0.24, 1.14, 0.56, 0.24, 0.12, 0.02, colAmberGold, { aoStrength: 0.03 });
    mbHelm.addRing(0.0, 1.14, 0.72, 0.055, 0.068, 0.04, 14, colBrass, { groundY: 1.1 });
    mbGauges.addSphere(0.0, 1.16, 0.72, 0.052, 0.045, 0.052, 8, 12, colAmberGold, { aoStrength: 0.04 });

    // Emergency wooden Tapatio flood paddle clipped along inner starboard gunwale!
    mbCabin.addTube([[0.64, 1.08, -0.68], [0.64, 1.14, 0.36]], 0.018, 7, colTeak, { groundY: 1.0 });
    addParametricLoft(mbCabin, 8, 6, (u, v) => ({
      x: 0.64 + 0.012 * Math.sin(v * Math.PI),
      y: 1.06 + (-0.08 + 0.16 * v) * Math.sin(Math.PI * clamp(u * 1.15, 0.1, 1)),
      z: -0.98 + 0.34 * u,
      color: u < 0.25 ? colRescueOrange : colTeak,
      ao: 0.96,
    }), { groundY: 1.0 });

    partNodeMap.set("cabin_interior_seats", scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // =========================================================================
  // 3. glass_windshield_tinted — Smooth Double-Curved Wrap-Around Marine Splash Windshield
  // =========================================================================
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matGlassTinted, "curved_splash_windshield");
    const mbFrame = grp.addPrimitive(matChrome, "windshield_tubular_frame");

    const evalWindshield = (u, v, offsetR = 0.0) => {
      // Sweeps smoothly from starboard flank (u=0 -> angle -0.95*PI/2) around bow (u=0.5 -> 0) to port (u=1 -> +0.95*PI/2)
      const phi = (u - 0.5) * Math.PI * 1.18;
      const rake = 0.28 * v; // swept-back aerodynamic rake as height v increases!
      const rx = 0.73 - rake * 0.36 + offsetR;
      const rz = 0.98 - rake * 0.92 + offsetR;
      const baseCurveY = 1.20 + 0.08 * Math.cos(phi);
      const topCurveY = 1.64 + 0.11 * Math.cos(phi * 1.1) - 0.14 * Math.pow(Math.abs(u - 0.5) * 2.0, 1.8);
      return {
        x: -rx * Math.sin(phi),
        y: baseCurveY + (topCurveY - baseCurveY) * v,
        z: 0.04 + rz * Math.cos(phi),
      };
    };

    // Double-surfaced curved tinted acrylic/glass shield revealing the entire cockpit interior!
    addParametricLoft(mbGlass, 38, 16, (u, v) => {
      const p = evalWindshield(u, v, 0.0);
      return { ...p, color: colGlassBronze, ao: 1.0 };
    }, { flipNormals: true, groundY: 1.1 });

    // Lower rubber cowl gasket + upper stainless grab rail + twin A-pillar mullions
    const botRail = [];
    const topRail = [];
    for (let i = 0; i <= 32; i++) {
      const u = i / 32;
      const pb = evalWindshield(u, 0.0, 0.008);
      const pt = evalWindshield(u, 1.0, 0.008);
      botRail.push([pb.x, pb.y, pb.z]);
      topRail.push([pt.x, pt.y, pt.z]);
    }
    mbFrame.addTube(botRail, 0.020, 8, colDarkBronze, { groundY: 1.1 });
    mbFrame.addTube(topRail, 0.018, 8, colSteel, { groundY: 1.4 });

    for (const uStrut of [0.0, 0.28, 0.72, 1.0]) {
      const sPts = [];
      for (let j = 0; j <= 8; j++) {
        const ps = evalWindshield(uStrut, j / 8, 0.010);
        sPts.push([ps.x, ps.y, ps.z]);
      }
      mbFrame.addTube(sPts, 0.015, 7, colDarkBronze, { groundY: 1.2 });
    }

    partNodeMap.set("glass_windshield_tinted", scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  // =========================================================================
  // 4..7. wheel_fl, wheel_fr, wheel_rl, wheel_rr — 4 Retractable Amphibious Beaching Wheels
  //       Grounded with exact precision at Y = 0.0000m!
  // =========================================================================
  const buildAmphibiousWheelNode = ({ name, wx, wz, side }) => {
    const grp = scene.createMeshGroup(name);
    const mbTire = grp.addPrimitive(matRubber, `${name}_amphibious_paddle_tire`);
    const mbRim = grp.addPrimitive(matChrome, `${name}_alloy_rim_disc`);
    const mbBead = grp.addPrimitive(matPontoons, `${name}_orange_beadlock`);

    // 1. Smooth closed toroidal rubber tire carcass:
    //    Center Y = wheelR (0.3500), major R = 0.2350, minor r = 0.1150 -> exact minY = 0.0000m!
    addParametricLoft(mbTire, 40, 20, (u, v) => {
      const theta = u * TAU; // around wheel rotation axis X
      const phi = v * TAU;   // around tire tube cross-section
      // Flattened wide off-road/amphibious tread profile, keeping max radial extent strictly <= wheelR (0.3500)!
      const rCross = wheelToroidMinor * (1.0 - 0.06 * Math.pow(Math.sin(phi), 4));
      const xCross = 0.135 * Math.sin(phi);
      const rad = wheelToroidMajor + rCross * Math.cos(phi);
      const y = Math.max(0.0, wheelR - rad * Math.cos(theta)); // theta=0 is exact ground contact Y=0.0000m!
      const z = wz + rad * Math.sin(theta);
      const isSidewallRib = Math.abs(Math.sin(phi)) > 0.82 && Math.sin(theta * 14.0) > 0.2;
      return {
        x: wx + xCross,
        y,
        z,
        color: isSidewallRib ? colRotoCharcoal : colRubber,
        ao: 0.96,
      };
    }, { closedU: true, closedV: true, flipNormals: true, groundY: 0.0 });

    // 2. 18 Sculpted amphibious water-propulsion chevron tread paddles (skipping bottom ground patch y < 0.04m!)
    const nPaddles = 18;
    for (let p = 0; p < nPaddles; p++) {
      const a = (TAU * p) / nPaddles;
      const py = wheelR - (wheelR - 0.006) * Math.cos(a);
      if (py < 0.045) continue; // Keep ground contact at exact clean Y = 0.0000m!
      const pz = wz + (wheelR - 0.006) * Math.sin(a);
      mbTire.addBox(wx, py, pz, 0.23, 0.022, 0.026, colRotoCharcoal, { yaw: side * 0.22, groundY: 0.0 });
    }

    // 3. Rescue-Orange Beadlock Outer Ring + Deep-Dish 6-Spoke Alloy Rim + Brake Disc & Caliper
    const beadPts = [];
    for (let i = 0; i <= 28; i++) {
      const a = (TAU * i) / 28;
      beadPts.push([wx + side * 0.118, wheelR + 0.185 * Math.cos(a), wz + 0.185 * Math.sin(a)]);
    }
    mbBead.addTube(beadPts, 0.018, 8, colRescueOrange, { groundY: 0.0 });

    // Alloy barrel + center hub cap + 6 sculpted spokes
    mbRim.addTube([[wx - 0.105, wheelR, wz], [wx + 0.105, wheelR, wz]], 0.175, 24, colDarkBronze, { groundY: 0.0 });
    mbRim.addTube([[wx, wheelR, wz], [wx + side * 0.128, wheelR, wz]], 0.056, 16, colBrass, { groundY: 0.0 });
    for (let s = 0; s < 6; s++) {
      const a = (TAU * s) / 6;
      mbRim.addTube([
        [wx + side * 0.112, wheelR + 0.048 * Math.cos(a), wz + 0.048 * Math.sin(a)],
        [wx + side * 0.105, wheelR + 0.172 * Math.cos(a), wz + 0.172 * Math.sin(a)],
      ], 0.018, 7, colSteel, { groundY: 0.0 });
      // 6 Lug bolts
      mbRim.addSphere(
        wx + side * 0.130,
        wheelR + 0.036 * Math.cos(a + 0.52),
        wz + 0.036 * Math.sin(a + 0.52),
        0.009, 0.009, 0.009, 5, 6, colSteel, { groundY: 0.0 }
      );
    }

    // Inner ventilated brake rotor + orange caliper
    mbRim.addTube([[wx - side * 0.075, wheelR, wz], [wx - side * 0.055, wheelR, wz]], 0.145, 20, colSteel, {
      groundY: 0.0,
    });
    mbBead.addBox(wx - side * 0.065, wheelR + 0.10, wz - 0.08, 0.055, 0.075, 0.095, colTapatioRed, { groundY: 0.0 });

    partNodeMap.set(name, scene.addNode({ name, mesh: grp.index }));
  };

  for (const wp of wheelPositions) {
    buildAmphibiousWheelNode(wp);
  }

  // =========================================================================
  // 8. lights_head_tail — Recessed Bow Flood Searchlights, Overhead Roll-Bar
  //    4-Spot Baja Array + Rotating Amber Strobe Beacon & Stern Crimson Wake Pods!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbHousing = grp.addPrimitive(matChrome, "lamp_housings_reflectors");
    const mbAmber = grp.addPrimitive(matGlowAmber, "amber_flood_and_strobe_beams");
    const mbTail = grp.addPrimitive(matGlowTail, "crimson_stern_tail_beacons");

    // Helper for sculpted parabolic round searchlight pod facing +Z or -Z
    const addRoundLampPod = (cx, cy, cz, rad, dirZ, glowMb, glowCol) => {
      addParametricLoft(mbHousing, 10, 18, (u, v) => {
        const a = v * TAU;
        const r = rad * Math.sin(u * Math.PI * 0.52);
        return {
          x: cx + r * Math.cos(a),
          y: cy + r * Math.sin(a),
          z: cz - dirZ * rad * 0.85 * (1.0 - u),
          color: u > 0.78 ? colBrass : colDarkBronze,
          ao: 0.96,
        };
      }, { closedV: true, flipNormals: dirZ < 0, groundY: 0.4 });

      // Glowing lens dome
      addParametricLoft(glowMb, 6, 18, (u, v) => {
        const a = v * TAU;
        const r = rad * 0.88 * (1.0 - u * 0.96);
        return {
          x: cx + r * Math.cos(a),
          y: cy + r * Math.sin(a),
          z: cz + dirZ * (0.01 + 0.035 * Math.cos(u * Math.PI * 0.5)),
          color: glowCol,
          ao: 1.0,
        };
      }, { closedV: true, flipNormals: dirZ > 0, aoStrength: 0.03, groundY: 0.4 });
    };

    // 1. Twin Recessed Bow Flood-Piercing Searchlights on Tinaco Nose (X = +-0.38, Y = 0.98, Z = +1.96)
    for (const sx of [-1, 1]) {
      addRoundLampPod(sx * 0.38, 0.98, 1.98, 0.115, 1, mbAmber, colAmberGold);
      // Outrigger pontoon bow navigation flood pods (X = +-1.38, Y = 0.66, Z = +1.76)
      addRoundLampPod(sx * 1.38, 0.66, 1.76, 0.075, 1, mbAmber, colAmberGold);
    }

    // 2. Overhead Roll-Arch Baja Floodlight Bar (4 Spot Lamps at Y = 2.28, Z = -0.76)
    mbHousing.addTube([[-0.56, 2.26, -0.78], [0.56, 2.26, -0.78]], 0.022, 8, colDarkBronze, { groundY: 2.0 });
    for (const lx of [-0.45, -0.18, 0.18, 0.45]) {
      addRoundLampPod(lx, 2.33, -0.74, 0.088, 1, mbAmber, colAmberGold);
    }

    // 3. Central Top-Mounted Rotating Amber Flood-Rescue Strobe Beacon + Protective Wire Guard (Y = 2.30..2.50, Z = -0.92)
    mbHousing.addCylinder(0, 2.23, -0.91, 0.10, 0.09, 0.07, 16, colDarkBronze, { groundY: 2.2 });
    mbAmber.addCylinder(0, 2.30, -0.91, 0.082, 0.072, 0.13, 16, colRescueOrange, { aoStrength: 0.02, groundY: 2.2 });
    mbAmber.addSphere(0, 2.43, -0.91, 0.072, 0.055, 0.072, 8, 14, colAmberGold, { aoStrength: 0.02, groundY: 2.2 });
    for (let g = 0; g < 4; g++) {
      const ga = (Math.PI * g) / 4;
      mbHousing.addTube([
        [0.10 * Math.cos(ga), 2.28, -0.91 + 0.10 * Math.sin(ga)],
        [0.09 * Math.cos(ga), 2.50, -0.91 + 0.09 * Math.sin(ga)],
        [-0.09 * Math.cos(ga), 2.50, -0.91 - 0.09 * Math.sin(ga)],
        [-0.10 * Math.cos(ga), 2.28, -0.91 - 0.10 * Math.sin(ga)],
      ], 0.007, 5, colBrass, { groundY: 2.2 });
    }

    // 4. Recessed Stern Waterproof Crimson Tail/Brake Clusters & Pontoon Wake Beacons (-Z)
    for (const sx of [-1, 1]) {
      addRoundLampPod(sx * 0.56, 1.06, -1.96, 0.092, -1, mbTail, colTapatioRed);
      addRoundLampPod(sx * 0.56, 1.24, -1.92, 0.062, -1, mbAmber, colRescueOrange);
      addRoundLampPod(sx * 1.38, 0.56, -1.78, 0.068, -1, mbTail, colTapatioRed);
    }

    partNodeMap.set("lights_head_tail", scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  // Assemble A26_Root with exact requiredParts children
  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = partNodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: `${entry.id}_Root`,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      tier: entry.tier,
      license: "MIT",
    },
  });

  for (const grp of scene.meshGroups) {
    for (const prim of grp.primitives) {
      if (prim.vertexCount >= 60000) {
        throw new Error(`Primitive ${prim.name} has ${prim.vertexCount} vertices (>= 60000 Uint16 cap)`);
      }
    }
  }

  const stats = scene.writeGlb(OUT_GLB);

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
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: `build_${entry.id}.mjs`,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0 ? { entrances: entry.entrances } : {}),
    parts: [`${entry.id}_Root`, ...entry.requiredParts],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile}`, JSON.stringify(stats));
}

buildTinacoHydroRaftA26();
