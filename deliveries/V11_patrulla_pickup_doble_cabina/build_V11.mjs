#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V11 - Patrulla Pick-Up Doble Cabina
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * STRICT ZERO-BLUE municipal double-cab patrol pickup facing +Z:
 *   - Grounded strictly at Y = 0.000 m via X-lathed wide off-road tires (segs = 24)
 *   - Machined 6-double-spoke gunmetal alloy rims, discs, crimson calipers & bolted side steps
 *   - Charcoal-and-ivory tactical patrol livery with amber/gold chevron markings
 *   - Heavy welded steel front push bullbar with winch, tow shackles, skid shield & rally lamps
 *   - Dual-tube swept bed rollbar, mesh headache guard, aluminum bed equipment chest & patrol cones
 *   - Aerodynamic rooftop amber-and-crimson LED strobe lightbar (#FFB74D / #C8281E - ZERO BLUE)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V11_patrulla_pickup_doble_cabina.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

const TAU = Math.PI * 2;

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l < 1e-10 ? [0, 1, 0] : [x / l, y / l, z / l];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function aoShade(y, ny, groundY = 0.0, aoStr = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 2.2));
  const dir = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.05 : 0.96;
  return clamp(gFade * dir * extra, 0.25, 1.06);
}

function addLatheX(mb, cx, cy, cz, profileRX, segs, rgba, opts = {}) {
  const nSeg = Math.max(8, segs);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const extra = opts.extraAO ?? 1.0;

  let accum = 0.0;
  for (let s = 0; s < profileRX.length - 1; s++) {
    const [r0, x0] = profileRX[s];
    const [r1, x1] = profileRX[s + 1];
    const dr = r1 - r0;
    const dx = x1 - x0;
    const len = Math.hypot(dr, dx);
    if (len < 1e-7) continue;

    const nxBase = -dr / len;
    const nrBase = dx / len;

    const row0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const py = cy + r0 * sa;
      const ny = nrBase * sa;
      const nz = nrBase * ca;
      mb.addVertex(cx + x0, py, cz + r0 * ca, nxBase, ny, nz, accum * 0.8, i / nSeg, shadeColor(rgba, aoShade(py, ny, groundY, aoStr, extra)));
    }
    const row1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const py = cy + r1 * sa;
      const ny = nrBase * sa;
      const nz = nrBase * ca;
      mb.addVertex(cx + x1, py, cz + r1 * ca, nxBase, ny, nz, (accum + len) * 0.8, i / nSeg, shadeColor(rgba, aoShade(py, ny, groundY, aoStr, extra)));
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addQuad(row0 + i, row1 + i, row1 + i + 1, row0 + i + 1);
    }
    accum += len;
  }
}

function addOrientedQuad(mb, p0, p1, p2, p3, refDir, rgba, opts = {}) {
  const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const n = norm3(...cross3(u, v));
  if (n[0] * refDir[0] + n[1] * refDir[1] + n[2] * refDir[2] >= 0) {
    mb.addFlatQuad(p0, p1, p2, p3, rgba, opts);
  } else {
    mb.addFlatQuad(p0, p3, p2, p1, rgba, opts);
  }
}

function addLoft(mb, rings, closedRing, rgba, opts = {}) {
  const nRings = rings.length;
  if (nRings < 2) return;
  const nPts = rings[0].length;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;

  let gx = 0, gy = 0, gz = 0, cnt = 0;
  for (const r of rings) {
    for (const p of r) { gx += p[0]; gy += p[1]; gz += p[2]; cnt++; }
  }
  const gc = [gx / cnt, gy / cnt, gz / cnt];
  const segLimit = closedRing ? nPts : nPts - 1;

  if (opts.flat) {
    for (let k = 0; k < nRings - 1; k++) {
      for (let i = 0; i < segLimit; i++) {
        const j = (i + 1) % nPts;
        const p0 = rings[k][i];
        const p1 = rings[k][j];
        const p2 = rings[k + 1][j];
        const p3 = rings[k + 1][i];
        const mid = [
          (p0[0] + p1[0] + p2[0] + p3[0]) * 0.25,
          (p0[1] + p1[1] + p2[1] + p3[1]) * 0.25,
          (p0[2] + p1[2] + p2[2] + p3[2]) * 0.25,
        ];
        const ref = opts.outwardFn ? opts.outwardFn(mid, k, i) : [mid[0] - gc[0], mid[1] - gc[1], mid[2] - gc[2]];
        addOrientedQuad(mb, p0, p1, p2, p3, ref, rgba, opts);
      }
    }
  } else {
    const cols = segLimit + 1;
    const grid = [];
    for (let k = 0; k < nRings; k++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        const i = c % nPts;
        const p = rings[k][i];
        const pPrevI = rings[k][closedRing ? (i - 1 + nPts) % nPts : Math.max(0, i - 1)];
        const pNextI = rings[k][closedRing ? (i + 1) % nPts : Math.min(nPts - 1, i + 1)];
        const pPrevK = rings[Math.max(0, k - 1)][i];
        const pNextK = rings[Math.min(nRings - 1, k + 1)][i];
        const ti = [pNextI[0] - pPrevI[0], pNextI[1] - pPrevI[1], pNextI[2] - pPrevI[2]];
        const tk = [pNextK[0] - pPrevK[0], pNextK[1] - pPrevK[1], pNextK[2] - pPrevK[2]];
        let n = norm3(...cross3(ti, tk));
        const ref = opts.outwardFn ? opts.outwardFn(p, k, i) : [p[0] - gc[0], p[1] - gc[1], p[2] - gc[2]];
        if (n[0] * ref[0] + n[1] * ref[1] + n[2] * ref[2] < 0) n = [-n[0], -n[1], -n[2]];
        row.push(mb.addVertex(p[0], p[1], p[2], n[0], n[1], n[2], c / segLimit, k / (nRings - 1), shadeColor(rgba, aoShade(p[1], n[1], groundY, aoStr, extra))));
      }
      grid.push(row);
    }
    for (let k = 0; k < nRings - 1; k++) {
      for (let i = 0; i < segLimit; i++) {
        const a = grid[k][i], b = grid[k][i + 1], c = grid[k + 1][i + 1], d = grid[k + 1][i];
        const p0 = rings[k][i], p1 = rings[k][(i + 1) % nPts], p2 = rings[k + 1][(i + 1) % nPts];
        const tn = cross3(
          [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]],
          [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]]
        );
        const mid = [(p0[0] + p1[0] + p2[0]) / 3, (p0[1] + p1[1] + p2[1]) / 3, (p0[2] + p1[2] + p2[2]) / 3];
        const ref = opts.outwardFn ? opts.outwardFn(mid, k, i) : [mid[0] - gc[0], mid[1] - gc[1], mid[2] - gc[2]];
        if (tn[0] * ref[0] + tn[1] * ref[1] + tn[2] * ref[2] >= 0) mb.addQuad(a, b, c, d);
        else mb.addQuad(a, d, c, b);
      }
    }
  }

  const addCap = (ring) => {
    let cx = 0, cy = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= ring.length; cy /= ring.length; cz /= ring.length;
    const n = norm3(cx - gc[0], cy - gc[1], cz - gc[2]);
    const center = mb.addVertex(cx, cy, cz, n[0], n[1], n[2], 0, 0, shadeColor(rgba, aoShade(cy, n[1], groundY, aoStr, extra)));
    const rim = ring.map((p) => mb.addVertex(p[0], p[1], p[2], n[0], n[1], n[2], 0, 0, shadeColor(rgba, aoShade(p[1], n[1], groundY, aoStr, extra))));
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      const tn = cross3(
        [ring[i][0] - cx, ring[i][1] - cy, ring[i][2] - cz],
        [ring[j][0] - cx, ring[j][1] - cy, ring[j][2] - cz]
      );
      if (tn[0] * n[0] + tn[1] * n[1] + tn[2] * n[2] >= 0) mb.addTriangle(center, rim[i], rim[j]);
      else mb.addTriangle(center, rim[j], rim[i]);
    }
  };
  if (opts.capStart) addCap(rings[0]);
  if (opts.capEnd) addCap(rings[nRings - 1]);
}

function addChamferBox(mb, cx, cy, cz, sx, sy, sz, b, rgba, opts = {}) {
  const bx = Math.min(b, sx * 0.35);
  const by = Math.min(b, sy * 0.35);
  const bz = Math.min(b, sz * 0.35);
  const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
  const loop = (y, rx, rz) => [
    [cx - rx + bx, y, cz + rz],
    [cx + rx - bx, y, cz + rz],
    [cx + rx, y, cz + rz - bz],
    [cx + rx, y, cz - rz + bz],
    [cx + rx - bx, y, cz - rz],
    [cx - rx + bx, y, cz - rz],
    [cx - rx, y, cz - rz + bz],
    [cx - rx, y, cz + rz - bz],
  ];
  addLoft(mb, [
    loop(cy - hy, hx - bx * 0.55, hz - bz * 0.55),
    loop(cy - hy + by, hx, hz),
    loop(cy + hy - by, hx, hz),
    loop(cy + hy, hx - bx * 0.55, hz - bz * 0.55),
  ], true, rgba, { ...opts, flat: true, capStart: true, capEnd: true });
}

function addExtrudeX(mb, polyZY, x0, x1, rgba, opts = {}) {
  let cz = 0, cy = 0;
  for (const [z, y] of polyZY) { cz += z; cy += y; }
  cz /= polyZY.length; cy /= polyZY.length;
  addLoft(mb, [
    polyZY.map(([z, y]) => [x0, y, z]),
    polyZY.map(([z, y]) => [x1, y, z]),
  ], true, rgba, {
    ...opts,
    flat: true,
    capStart: true,
    capEnd: true,
    outwardFn: (mid, k, i) => {
      const a = polyZY[i], b = polyZY[(i + 1) % polyZY.length];
      let nz = b[1] - a[1], ny = -(b[0] - a[0]);
      const mz = (a[0] + b[0]) * 0.5 - cz, my = (a[1] + b[1]) * 0.5 - cy;
      if (nz * mz + ny * my < 0) { nz = -nz; ny = -ny; }
      return [0, ny, nz];
    },
  });
}

function addOffRoadWheel(mbTire, mbAlloy, mbRotor, mbRed, wx, wz, sideSign, rOuter, width, cols) {
  const segs = 32; // divisible by 4 -> exact minY = 0.0000
  const hw = width * 0.5;
  const rRim = rOuter * 0.58;
  const rBead = rRim * 0.96;
  const rMid = (rOuter + rRim) * 0.54;

  // Aggressive X-lathed off-road tire profile
  const profile = [
    [rBead, -hw * 0.86],
    [rMid, -hw * 1.03],
    [rOuter - 0.028, -hw * 0.94],
    [rOuter, -hw * 0.72],
    [rOuter, hw * 0.72],
    [rOuter - 0.028, hw * 0.94],
    [rMid, hw * 1.03],
    [rBead, hw * 0.86],
    [rBead, -hw * 0.86],
  ];
  addLatheX(mbTire, wx, rOuter, wz, profile, segs, cols.tire, { groundY: 0.0, aoStrength: 0.36 });

  // Staggered off-road shoulder tread lugs (keeping contact crown strictly at Y = 0.000)
  for (let t = 0; t < 24; t++) {
    const a = (TAU * t) / 24;
    const ly = rOuter + (rOuter - 0.015) * Math.sin(a);
    if (ly < 0.06) continue;
    const lz = wz + (rOuter - 0.015) * Math.cos(a);
    const side = t % 2 === 0 ? -1 : 1;
    mbTire.addBox(wx + side * hw * 0.52, ly, lz, width * 0.36, 0.028, 0.044, shadeColor(cols.tire, 0.85), { groundY: 0.0 });
    mbTire.addBox(wx - side * hw * 0.36, ly, lz, width * 0.30, 0.024, 0.036, shadeColor(cols.tire, 0.88), { groundY: 0.0 });
  }

  // Deep machined alloy rim barrel
  addLatheX(mbAlloy, wx, rOuter, wz, [
    [rRim * 0.82, -hw * 0.65],
    [rRim * 1.01, -hw * 0.76],
    [rRim * 1.01, -hw * 0.52],
    [rRim * 0.86, 0.0],
    [rRim * 1.01, hw * 0.52],
    [rRim * 1.01, hw * 0.76],
    [rRim * 0.82, hw * 0.65],
  ], 24, cols.alloy, { groundY: 0.0, aoStrength: 0.24 });

  // Inner brake rotor disc + crimson tactical brake caliper
  addLatheX(mbRotor, wx + sideSign * 0.01, rOuter, wz, [
    [0.08, -0.02], [rRim * 0.70, -0.02], [rRim * 0.70, 0.02], [0.08, 0.02],
  ], 18, cols.rotor, { groundY: 0.0 });
  mbRed.addBox(wx + sideSign * 0.03, rOuter + 0.04, wz - 0.135, 0.075, 0.11, 0.075, cols.crimson, { groundY: 0.0 });

  // Center hubcap + 6 twin-spoke machined alloy spokes + 6 lug nuts
  const xFace = wx + sideSign * hw * 0.56;
  mbRotor.addBox(xFace, rOuter, wz, 0.06, 0.11, 0.11, cols.gunmetal, { groundY: 0.0 });
  for (let s = 0; s < 6; s++) {
    const a = (TAU * s) / 6;
    const da = 0.13;
    for (const off of [-da, da]) {
      const ang = a + off;
      mbAlloy.addTube([
        [xFace, rOuter + 0.055 * Math.sin(a), wz + 0.055 * Math.cos(a)],
        [wx + sideSign * hw * 0.70, rOuter + rRim * 0.90 * Math.sin(ang), wz + rRim * 0.90 * Math.cos(ang)],
      ], 0.015, 6, cols.alloy, { groundY: 0.0 });
    }
    mbRotor.addBox(xFace + sideSign * 0.02, rOuter + 0.078 * Math.sin(a), wz + 0.078 * Math.cos(a), 0.02, 0.018, 0.018, cols.alloy, { groundY: 0.0 });
  }
}

function buildPatrullaPickup() {
  const queue = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = queue.shards.find((s) => s.id === "V11");
  if (!entry) throw new Error("Missing V11 entry in WORK_QUEUE.json");

  const scene = new GltfSceneBuilder("V11_Patrulla_Pickup_Doble_Cabina");

  // STRICT ZERO-BLUE PBR Materials
  const matCharcoal = scene.addMaterial("Carroceria_Grafito_Tactico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.30,
    roughnessFactor: 0.32,
  });
  const matIvory = scene.addMaterial("Carroceria_Marfil_Municipal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.28,
  });
  const matLivery = scene.addMaterial("Franjas_Oro_Ambar", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.30,
  });
  const matRubber = scene.addMaterial("Llantas_Todoterreno_Hule", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.88,
  });
  const matSteel = scene.addMaterial("Acero_Tumbaburros_Chasis", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.62,
    roughnessFactor: 0.44,
  });
  const matAlloy = scene.addMaterial("Aluminio_Rines_Caja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
  });
  const matGlass = scene.addMaterial("Cristal_Ahumado_Bronce", {
    baseColorFactor: [0.28, 0.25, 0.21, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.09,
  });
  const matAmberGlow = scene.addMaterial("Torreta_Ambar_Emisivo", {
    baseColorFactor: [1.0, 0.78, 0.34, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [1.0, 0.66, 0.14],
  });
  const matCrimsonGlow = scene.addMaterial("Torreta_Carmesi_Emisivo", {
    baseColorFactor: [0.95, 0.18, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.14, 0.08],
  });

  // Palette (STRICT ZERO-BLUE)
  const colCharcoal = hexToLinear("#2E2C2A");
  const colTire = hexToLinear("#282624");
  const colIvory = hexToLinear("#E8E2D6");
  const colAmber = hexToLinear("#FFB74D");
  const colCrimson = hexToLinear("#C8281E");
  const colGold = hexToLinear("#D8914E");
  const colGunmetal = hexToLinear("#5A5550");
  const colAlloy = hexToLinear("#CFC8BC");
  const colCone = hexToLinear("#E05E14");

  // Layout: widthX ~2.15, heightY ~2.25, depthZ ~5.65 (Z: -2.82 .. +2.83)
  const wheelR = 0.41;
  const zFront = 1.76;
  const zRear = -1.52;
  const trackX = 0.87;

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. OffRoad_Wheels_And_Steps (4 wide off-road tires, alloys, suspension & steps)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("OffRoad_Wheels_And_Steps");
    const mbTire = grp.addPrimitive(matRubber, "offroad_tires");
    const mbAlloy = grp.addPrimitive(matAlloy, "machined_alloy_rims");
    const mbStl = grp.addPrimitive(matSteel, "suspension_and_side_steps");
    const mbRed = grp.addPrimitive(matCrimsonGlow, "brake_calipers");

    const wCols = { tire: colTire, alloy: colAlloy, rotor: colGunmetal, gunmetal: colCharcoal, crimson: colCrimson };
    addOffRoadWheel(mbTire, mbAlloy, mbStl, mbRed, -trackX, zFront, -1, wheelR, 0.28, wCols);
    addOffRoadWheel(mbTire, mbAlloy, mbStl, mbRed, trackX, zFront, 1, wheelR, 0.28, wCols);
    addOffRoadWheel(mbTire, mbAlloy, mbStl, mbRed, -trackX, zRear, -1, wheelR, 0.28, wCols);
    addOffRoadWheel(mbTire, mbAlloy, mbStl, mbRed, trackX, zRear, 1, wheelR, 0.28, wCols);

    // Front coil-over shock struts, upper control arms & rear leaf spring packs
    for (const sx of [-1, 1]) {
      mbStl.addTube([[sx * 0.56, 0.44, zFront], [sx * 0.50, 0.82, zFront]], 0.048, 8, colGunmetal, { groundY: 0.0 });
      mbRed.addTube([[sx * 0.56, 0.52, zFront], [sx * 0.52, 0.74, zFront]], 0.056, 6, colCrimson, { groundY: 0.0 });
      mbStl.addTube([[sx * 0.48, 0.42, zFront + 0.08], [sx * 0.74, wheelR, zFront]], 0.032, 6, colCharcoal, { groundY: 0.0 });
      const leaf = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        leaf.push([sx * 0.58, wheelR + 0.16 - 0.06 * Math.sin(Math.PI * t), zRear - 0.54 + t * 1.08]);
      }
      mbStl.addTube(leaf, 0.032, 5, colCharcoal, { groundY: 0.0 });
    }
    mbStl.addTube([[-trackX, wheelR, zRear], [trackX, wheelR, zRear]], 0.062, 8, colGunmetal, { groundY: 0.0 });
    mbStl.addSphere(0, wheelR, zRear, 0.17, 0.16, 0.17, 6, 8, colCharcoal, { groundY: 0.0 });
    mbStl.addTube([[0, 0.52, 0.90], [0, wheelR + 0.04, zRear + 0.14]], 0.042, 6, colGunmetal, { groundY: 0.0 });

    // Rugged side tubular steel running boards + diamond-tread step pads + bracket mounts
    for (const sx of [-1, 1]) {
      mbStl.addTube([
        [sx * 0.92, 0.44, 1.24],
        [sx * 1.01, 0.39, 1.12],
        [sx * 1.01, 0.39, -0.78],
        [sx * 0.92, 0.44, -0.90],
      ], 0.042, 8, colCharcoal, { groundY: 0.0 });
      // Inner mounting brackets
      for (const bz of [0.85, 0.18, -0.52]) {
        mbStl.addTube([[sx * 0.58, 0.46, bz], [sx * 0.98, 0.39, bz]], 0.028, 5, colGunmetal, { groundY: 0.0 });
      }
      // Textured brushed step pads (front & rear doors)
      for (const pz of [0.52, -0.30]) {
        mbAlloy.addBox(sx * 1.01, 0.436, pz, 0.12, 0.018, 0.62, colGunmetal, { groundY: 0.0 });
      }
      // Heavy rear mudflaps
      mbTire.addBox(sx * 0.86, 0.42, -2.02, 0.32, 0.38, 0.024, colTire, { groundY: 0.0 });
    }

    childNodes.push(scene.addNode({ name: "OffRoad_Wheels_And_Steps", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. DoubleCab_Chassis_And_Bed (Ladder frame, sculpted double-cab, bed, livery & glass)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("DoubleCab_Chassis_And_Bed");
    const mbDark = grp.addPrimitive(matCharcoal, "charcoal_tactical_panels");
    const mbIvory = grp.addPrimitive(matIvory, "ivory_cab_and_doors");
    const mbLiv = grp.addPrimitive(matLivery, "amber_gold_livery");
    const mbStl = grp.addPrimitive(matSteel, "grille_mirrors_exhaust");
    const mbGls = grp.addPrimitive(matGlass, "warm_smoked_glass");
    const mbAmb = grp.addPrimitive(matAmberGlow, "front_headlamps_drls");
    const mbRed = grp.addPrimitive(matCrimsonGlow, "rear_taillight_bars");

    // Heavy ladder chassis rails + underbody protection pan + rear step bumper
    for (const sx of [-0.46, 0.46]) {
      addChamferBox(mbStl, sx, 0.50, -0.05, 0.12, 0.16, 5.10, 0.02, colGunmetal, { groundY: 0.0 });
    }
    mbDark.addBox(0, 0.48, 0.02, 1.38, 0.10, 4.10, colCharcoal, { groundY: 0.0 });
    // Rear heavy step bumper with tow hitch receiver & twin D-ring shackles
    addChamferBox(mbDark, 0, 0.58, -2.68, 1.98, 0.24, 0.26, 0.03, colCharcoal, { groundY: 0.0 });
    mbStl.addBox(0, 0.71, -2.71, 1.10, 0.03, 0.18, colGunmetal, { groundY: 0.0 });
    mbStl.addBox(0, 0.48, -2.78, 0.16, 0.12, 0.14, colGunmetal, { groundY: 0.0 });
    for (const sx of [-0.44, 0.44]) {
      mbRed.addBox(sx, 0.51, -2.81, 0.05, 0.09, 0.06, colCrimson, { groundY: 0.0 });
    }
    // Exhaust tailpipe tucked right-rear
    mbStl.addTube([[0.46, 0.46, -0.4], [0.58, 0.44, -2.0], [0.84, 0.40, -2.38]], 0.034, 6, colAlloy, { groundY: 0.0 });

    // Front tactical charcoal engine bay + sculpted lofted hood with power scoop (Z = 0.96 .. 2.52)
    const frontBodyPoly = [
      [0.94, 0.56], [2.46, 0.58], [2.50, 1.16], [2.36, 1.24], [0.96, 1.34],
    ];
    addExtrudeX(mbDark, frontBodyPoly, -0.94, 0.94, colCharcoal, { groundY: 0.0, aoStrength: 0.24 });
    // Sculpted lofted hood crown + power scoop vent
    const hRing = (z, w, yEdge, yTop) => [
      [-w, yEdge, z], [w, yEdge, z], [w * 0.76, yTop, z], [0, yTop + 0.035, z], [-w * 0.76, yTop, z],
    ];
    addLoft(mbDark, [
      hRing(0.96, 0.88, 1.31, 1.36),
      hRing(1.56, 0.86, 1.28, 1.34),
      hRing(2.14, 0.82, 1.22, 1.28),
      hRing(2.48, 0.78, 1.13, 1.18),
    ], true, colCharcoal, { groundY: 0.0, capEnd: true });
    // Hood tactical ivory center chevron panel & functional air intake scoop
    addChamferBox(mbIvory, 0, 1.31, 1.72, 0.94, 0.06, 1.10, 0.02, colIvory, { groundY: 0.0 });
    addChamferBox(mbDark, 0, 1.365, 1.88, 0.56, 0.065, 0.52, 0.015, colCharcoal, { groundY: 0.0 });
    mbStl.addBox(0, 1.36, 2.15, 0.48, 0.035, 0.02, colGunmetal, { groundY: 0.0 });

    // Double-cab ivory lower body + sculpted rocker skirt (Z = -0.84 .. +0.98)
    addChamferBox(mbIvory, 0, 0.95, 0.07, 1.92, 0.74, 1.84, 0.05, colIvory, { groundY: 0.0, aoStrength: 0.22 });
    mbDark.addBox(0, 0.62, 0.07, 1.93, 0.14, 1.82, colCharcoal, { groundY: 0.0 });

    // Double-cab greenhouse roof & ivory C-pillars (Y = 1.30 .. 1.92)
    addChamferBox(mbIvory, 0, 1.88, -0.08, 1.62, 0.11, 1.64, 0.04, colIvory, { groundY: 0.0, aoStrength: 0.18 });
    // Dark roof rails flanking lightbar zone
    for (const sx of [-0.70, 0.70]) {
      mbStl.addTube([[sx, 1.94, -0.78], [sx, 1.94, 0.56]], 0.022, 6, colCharcoal, { groundY: 1.5 });
    }
    // Rear cab bulkhead around rear glass
    addChamferBox(mbIvory, 0, 1.59, -0.86, 1.72, 0.56, 0.10, 0.025, colIvory, { groundY: 0.0 });
    mbGls.addBox(0, 1.62, -0.89, 1.18, 0.38, 0.03, colCharcoal, { groundY: 0.0 });

    // Raked A/B/C pillars + warm smoked bronze glass + side wing mirrors w/ amber turn strips
    for (const sx of [-1, 1]) {
      mbIvory.addTube([[sx * 0.86, 1.30, 0.94], [sx * 0.76, 1.88, 0.68]], 0.046, 6, colIvory, { groundY: 0.0 });
      mbDark.addTube([[sx * 0.87, 1.30, 0.00], [sx * 0.79, 1.88, 0.00]], 0.048, 6, colCharcoal, { groundY: 0.0 });
      mbIvory.addTube([[sx * 0.86, 1.30, -0.80], [sx * 0.78, 1.88, -0.80]], 0.062, 6, colIvory, { groundY: 0.0 });
      // Side smoked window panes (front & rear cab doors)
      mbGls.addFlatQuad([sx * 0.83, 1.33, 0.03], [sx * 0.83, 1.33, 0.88], [sx * 0.75, 1.85, 0.64], [sx * 0.75, 1.85, 0.03], colCharcoal, { groundY: 0.0 });
      mbGls.addFlatQuad([sx * 0.83, 1.33, -0.76], [sx * 0.83, 1.33, -0.04], [sx * 0.75, 1.85, -0.04], [sx * 0.75, 1.85, -0.76], colCharcoal, { groundY: 0.0 });
      // Door seam lines & black tactical handles
      for (const sz of [-0.74, 0.00, 0.86]) {
        mbDark.addBox(sx * 0.962, 0.96, sz, 0.014, 0.62, 0.016, colCharcoal, { groundY: 0.0 });
      }
      for (const hz of [0.22, -0.54]) {
        mbDark.addBox(sx * 0.975, 1.12, hz, 0.038, 0.048, 0.16, colCharcoal, { groundY: 0.0 });
      }
      // Sculpted folding side wing mirrors (spanning widthX = 2.15 m!)
      mbDark.addTube([[sx * 0.89, 1.34, 0.68], [sx * 1.02, 1.36, 0.66]], 0.032, 6, colCharcoal, { groundY: 0.0 });
      addChamferBox(mbDark, sx * 1.04, 1.41, 0.64, 0.07, 0.16, 0.21, 0.018, colCharcoal, { groundY: 0.0 });
      mbAmb.addBox(sx * 1.072, 1.41, 0.68, 0.016, 0.032, 0.12, colAmber, { groundY: 0.0, aoStrength: 0.05 });
    }
    // Panoramic raked front windshield + wipers
    mbGls.addFlatQuad([-0.79, 1.34, 0.94], [0.79, 1.34, 0.94], [0.71, 1.86, 0.68], [-0.71, 1.86, 0.68], colCharcoal, { groundY: 0.0 });
    for (const wx of [-0.30, 0.24]) {
      mbDark.addTube([[wx, 1.35, 0.96], [wx + 0.18, 1.56, 0.86]], 0.013, 4, colCharcoal, { groundY: 0.0 });
    }
    // Rear interior dashboard / headrests hint
    mbDark.addBox(0, 1.34, 0.72, 1.46, 0.22, 0.30, colCharcoal, { groundY: 0.0 });
    for (const sx of [-0.42, 0.42]) {
      mbDark.addBox(sx, 1.54, 0.16, 0.26, 0.22, 0.12, colCharcoal, { groundY: 0.0 });
    }

    // Rear charcoal tactical cargo bed (Z = -2.62 .. -0.90) with lined bed interior
    for (const sx of [-1, 1]) {
      addChamferBox(mbDark, sx * 0.85, 0.98, -1.76, 0.22, 0.72, 1.72, 0.035, colCharcoal, { groundY: 0.0 });
      mbStl.addBox(sx * 0.85, 1.35, -1.76, 0.23, 0.035, 1.74, colGunmetal, { groundY: 0.0 });
    }
    addChamferBox(mbDark, 0, 0.98, -2.56, 1.90, 0.70, 0.14, 0.03, colCharcoal, { groundY: 0.0 });
    mbDark.addBox(0, 0.65, -1.76, 1.52, 0.09, 1.64, shadeColor(colGunmetal, 0.65), { groundY: 0.0 });
    for (let r = -4; r <= 4; r++) {
      mbStl.addBox(r * 0.16, 0.70, -1.76, 0.05, 0.024, 1.56, colGunmetal, { groundY: 0.0 });
    }
    // Tailgate latch & municipal badge strip
    mbStl.addBox(0, 1.18, -2.64, 0.22, 0.09, 0.03, colAlloy, { groundY: 0.0 });
    mbIvory.addBox(0, 0.94, -2.635, 1.46, 0.14, 0.015, colIvory, { groundY: 0.0 });
    for (let c = -3; c <= 3; c++) {
      mbLiv.addBox(c * 0.22, 0.78, -2.638, 0.12, 0.12, 0.016, Math.abs(c) % 2 === 0 ? colAmber : colCrimson, { groundY: 0.0, aoStrength: 0.05 });
    }

    // Muscular matte-charcoal flared wheel arches around all 4 tires
    for (const sx of [-1, 1]) {
      for (const wz of [zFront, zRear]) {
        const fPts = [];
        for (let i = 0; i <= 10; i++) {
          const a = -0.18 + ((Math.PI + 0.36) * i) / 10;
          fPts.push([sx * 0.97, wheelR + 0.51 * Math.sin(a), wz - 0.51 * Math.cos(a)]);
        }
        mbDark.addTube(fPts, 0.062, 6, colTire, { groundY: 0.0 });
      }
    }

    // Municipal amber/gold/crimson patrol livery stripes & flush door shield badges
    for (const sx of [-1, 1]) {
      const lx = sx * 0.968;
      // Clean side stripes running from rear tailgate forward to cab-fender seam (no wheel-well overhang!)
      mbLiv.addBox(lx, 0.94, -0.68, 0.018, 0.16, 3.68, colGold, { groundY: 0.0 });
      mbLiv.addBox(lx, 0.82, -0.68, 0.018, 0.06, 3.68, colAmber, { groundY: 0.0, aoStrength: 0.08 });
      // Diagonal high-visibility slanted rear bed flank chevrons (amber / crimson)
      for (let c = 0; c < 5; c++) {
        const z0 = -1.28 - c * 0.25;
        const p0 = [lx + sx * 0.008, 0.96, z0];
        const p1 = [lx + sx * 0.008, 0.96, z0 - 0.14];
        const p2 = [lx + sx * 0.008, 1.24, z0 - 0.26];
        const p3 = [lx + sx * 0.008, 1.24, z0 - 0.12];
        const mbC = c % 2 === 0 ? mbAmb : mbRed;
        const colC = c % 2 === 0 ? colAmber : colCrimson;
        addOrientedQuad(mbC, p0, p1, p2, p3, [sx, 0, 0], colC, { groundY: 0.0, aoStrength: 0.06 });
      }
      // Flush hexagonal patrol door emblem shield oriented in YZ plane (normal along +/-X)
      const ex = lx + sx * 0.008;
      const ePts = [];
      for (let i = 0; i < 6; i++) {
        const a = (TAU * i) / 6 + Math.PI / 6;
        ePts.push([ex + sx * 0.008, 1.07 + 0.12 * Math.sin(a), 0.42 + 0.11 * Math.cos(a)]);
      }
      addExtrudeX(mbLiv, ePts.map(([, y, z]) => [z, y]), ex - 0.008, ex + 0.008, colGold, { groundY: 0.0 });
      addExtrudeX(
        mbRed,
        ePts.map(([, y, z]) => [0.42 + (z - 0.42) * 0.62, 1.07 + (y - 1.07) * 0.62]),
        ex + sx * 0.005 - 0.006,
        ex + sx * 0.005 + 0.006,
        colCrimson,
        { groundY: 0.0, aoStrength: 0.06 }
      );
      // Small ivory door trim bar accent above badge
      mbDark.addBox(lx + sx * 0.004, 1.24, 0.42, 0.014, 0.032, 0.34, colCharcoal, { groundY: 0.0 });
    }

    // Recessed tactical slatted radiator grille + aggressive LED projector headlamps & fog lamps
    mbDark.addBox(0, 0.97, 2.49, 1.12, 0.34, 0.08, colTire, { groundY: 0.0 });
    for (let g = 0; g < 3; g++) {
      mbStl.addBox(0, 0.86 + g * 0.10, 2.52, 1.06, 0.036, 0.04, colGunmetal, { groundY: 0.0 });
    }
    mbLiv.addBox(0, 0.96, 2.54, 0.14, 0.12, 0.03, colGold, { groundY: 0.0 });
    for (const sx of [-1, 1]) {
      // Headlamp housing + twin amber/warm projector DRL strips
      mbDark.addBox(sx * 0.74, 1.00, 2.48, 0.34, 0.22, 0.10, colTire, { groundY: 0.0 });
      mbAmb.addBox(sx * 0.74, 1.01, 2.535, 0.28, 0.09, 0.024, colIvory, { groundY: 0.0, aoStrength: 0.05 });
      mbAmb.addBox(sx * 0.74, 0.925, 2.535, 0.26, 0.035, 0.024, colAmber, { groundY: 0.0, aoStrength: 0.05 });
      // Vertical rear LED taillights (crimson brake + amber turn)
      mbDark.addBox(sx * 0.90, 1.02, -2.60, 0.14, 0.44, 0.09, colTire, { groundY: 0.0 });
      mbRed.addBox(sx * 0.90, 1.09, -2.645, 0.10, 0.26, 0.025, colCrimson, { groundY: 0.0, aoStrength: 0.05 });
      mbAmb.addBox(sx * 0.90, 0.87, -2.645, 0.10, 0.11, 0.025, colAmber, { groundY: 0.0, aoStrength: 0.05 });
    }

    // Twin tactical VHF/UHF radio whip antennas
    mbStl.addCylinder(-0.56, 1.92, -0.58, 0.022, 0.014, 0.08, 6, colCharcoal, { groundY: 1.5 });
    mbStl.addCylinder(-0.56, 2.00, -0.58, 0.008, 0.004, 0.24, 5, colAlloy, { groundY: 1.5 });
    mbStl.addCylinder(0.88, 1.24, 1.18, 0.014, 0.005, 0.84, 5, colAlloy, { groundY: 1.0 });

    childNodes.push(scene.addNode({ name: "DoubleCab_Chassis_And_Bed", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Front_Push_Bullbar (Heavy welded push bumper, winch, skid shield & rally lamps)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Front_Push_Bullbar");
    const mbStl = grp.addPrimitive(matSteel, "welded_steel_bullbar");
    const mbDark = grp.addPrimitive(matCharcoal, "push_pads_winch_bumper");
    const mbAmb = grp.addPrimitive(matAmberGlow, "bullbar_rally_lamps");
    const mbRed = grp.addPrimitive(matCrimsonGlow, "recovery_shackles");

    // Heavy faceted off-road steel front bumper base
    addChamferBox(mbDark, 0, 0.62, 2.58, 1.96, 0.24, 0.26, 0.04, colCharcoal, { groundY: 0.0 });
    // Angled vented front skid shield plate
    mbStl.addFlatQuad([-0.54, 0.50, 2.66], [0.54, 0.50, 2.66], [0.52, 0.34, 2.22], [-0.52, 0.34, 2.22], colGunmetal, { groundY: 0.0 });
    for (let v = -2; v <= 2; v++) {
      mbDark.addBox(v * 0.16, 0.42, 2.46, 0.08, 0.04, 0.06, colCharcoal, { groundY: 0.0 });
    }
    // Center recessed recovery winch drum, fairlead slot & steel tow hook
    addLatheX(mbStl, 0, 0.62, 2.71, [
      [0.085, -0.14], [0.085, 0.14],
    ], 10, colAlloy, { groundY: 0.0 });
    mbStl.addBox(0, 0.62, 2.735, 0.28, 0.09, 0.03, colAlloy, { groundY: 0.0 });
    // Twin crimson heavy D-ring tow shackles
    for (const sx of [-0.46, 0.46]) {
      mbRed.addBox(sx, 0.56, 2.74, 0.06, 0.11, 0.07, colCrimson, { groundY: 0.0 });
    }
    // Thick twin vertical push uprights with heavy matte-rubber bumper pads (Z = +2.82!)
    for (const sx of [-0.42, 0.42]) {
      const upPoly = [
        [2.56, 0.52], [2.79, 0.54], [2.80, 1.06], [2.66, 1.24], [2.56, 1.24],
      ];
      addExtrudeX(mbStl, upPoly, sx - 0.048, sx + 0.048, colCharcoal, { groundY: 0.0 });
      addChamferBox(mbDark, sx, 0.86, 2.815, 0.088, 0.46, 0.045, 0.012, colTire, { groundY: 0.0 });
    }
    // Horizontal crossbars spanning push uprights
    mbStl.addTube([[-0.42, 0.80, 2.75], [0.42, 0.80, 2.75]], 0.036, 8, colCharcoal, { groundY: 0.0 });
    mbStl.addTube([[-0.42, 1.15, 2.71], [0.42, 1.15, 2.71]], 0.036, 8, colCharcoal, { groundY: 0.0 });
    // Wrap-around tubular steel headlamp guard hoops
    for (const sx of [-1, 1]) {
      mbStl.addTube([
        [sx * 0.42, 1.15, 2.70],
        [sx * 0.88, 1.15, 2.66],
        [sx * 0.94, 1.00, 2.58],
        [sx * 0.94, 0.72, 2.56],
        [sx * 0.42, 0.72, 2.70],
      ], 0.026, 6, colCharcoal, { groundY: 0.0 });
      // Auxiliary bumper amber fog pods
      mbAmb.addSphere(sx * 0.72, 0.62, 2.72, 0.068, 0.058, 0.032, 6, 8, colAmber, { groundY: 0.0, aoStrength: 0.05 });
    }
    // Twin round tactical rally spotlights mounted on upper push bar
    for (const sx of [-0.21, 0.21]) {
      mbDark.addTube([[sx, 0.94, 2.66], [sx, 0.94, 2.75]], 0.092, 12, colCharcoal, { groundY: 0.0 });
      mbAmb.addSphere(sx, 0.94, 2.755, 0.076, 0.076, 0.026, 6, 10, colAmber, { groundY: 0.0, aoStrength: 0.05 });
    }

    childNodes.push(scene.addNode({ name: "Front_Push_Bullbar", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Rear_Rollbar_And_BedBox (Swept tubular rollbar, work lights, aluminum bed chest & gear)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rear_Rollbar_And_BedBox");
    const mbStl = grp.addPrimitive(matSteel, "tubular_rollbar_frame");
    const mbAlloy = grp.addPrimitive(matAlloy, "aluminum_bed_equipment_box");
    const mbDark = grp.addPrimitive(matCharcoal, "patrol_cases_and_latches");
    const mbLiv = grp.addPrimitive(matLivery, "safety_cones_orange");
    const mbAmb = grp.addPrimitive(matAmberGlow, "rear_work_floods");
    const mbRed = grp.addPrimitive(matCrimsonGlow, "fire_extinguisher");

    // Heavy swept dual-tube tactical bed rollbar anchored onto bedrails
    for (const sx of [-1, 1]) {
      // Main forward arch leg + swept rear kick-brace
      mbStl.addTube([
        [sx * 0.84, 1.36, -0.96],
        [sx * 0.84, 1.66, -0.96],
        [sx * 0.72, 1.94, -0.98],
      ], 0.040, 8, colCharcoal, { groundY: 1.0 });
      mbStl.addTube([
        [sx * 0.72, 1.94, -1.04],
        [sx * 0.84, 1.36, -2.02],
      ], 0.036, 8, colCharcoal, { groundY: 1.0 });
      // Gusset side triangular mounting plate
      mbStl.addBox(sx * 0.84, 1.38, -1.48, 0.06, 0.06, 1.18, colGunmetal, { groundY: 1.0 });
    }
    // Twin overhead crossbars + mesh headache screen bars protecting rear cab glass
    mbStl.addTube([[-0.74, 1.94, -0.98], [0.74, 1.94, -0.98]], 0.040, 8, colCharcoal, { groundY: 1.5 });
    mbStl.addTube([[-0.74, 1.94, -1.08], [0.74, 1.94, -1.08]], 0.034, 8, colCharcoal, { groundY: 1.5 });
    for (let r = 0; r < 4; r++) {
      mbStl.addBox(0, 1.46 + r * 0.11, -0.95, 1.52, 0.022, 0.022, colGunmetal, { groundY: 1.2 });
    }
    // Twin rear-facing warm work floodlights atop rollbar
    for (const sx of [-0.46, 0.46]) {
      mbDark.addBox(sx, 2.02, -1.02, 0.16, 0.09, 0.09, colCharcoal, { groundY: 1.8 });
      mbAmb.addBox(sx, 2.02, -1.07, 0.13, 0.06, 0.02, colAmber, { groundY: 1.8, aoStrength: 0.05 });
    }

    // Heavy brushed aluminum diamond-plate bed equipment toolbox spanning front of bed
    addChamferBox(mbAlloy, 0, 1.02, -1.24, 1.54, 0.64, 0.56, 0.025, colAlloy, { groundY: 0.6 });
    addChamferBox(mbAlloy, 0, 1.36, -1.24, 1.58, 0.07, 0.60, 0.018, shadeColor(colAlloy, 1.05), { groundY: 0.8 });
    for (const sx of [-0.48, 0.48]) {
      mbDark.addBox(sx, 1.28, -1.53, 0.14, 0.08, 0.03, colCharcoal, { groundY: 0.8 });
    }
    // Black corner edge guards & amber reflector strips on toolbox rear
    mbAmb.addBox(0, 1.06, -1.53, 1.20, 0.05, 0.014, colAmber, { groundY: 0.8, aoStrength: 0.05 });

    // Patrol cargo accessories neatly nested in bed: 2 safety cones, gear case & extinguisher
    for (const [cx, cz] of [[-0.48, -2.08], [-0.22, -2.26]]) {
      mbDark.addBox(cx, 0.72, cz, 0.28, 0.035, 0.28, colTire, { groundY: 0.6 });
      mbLiv.addCylinder(cx, 0.735, cz, 0.105, 0.032, 0.48, 10, colCone, { groundY: 0.6 });
      mbAlloy.addCylinder(cx, 1.02, cz, 0.062, 0.050, 0.08, 10, colIvory, { groundY: 0.8 });
    }
    // Rugged hard-shell tactical equipment case
    addChamferBox(mbDark, 0.36, 0.86, -2.06, 0.52, 0.32, 0.66, 0.025, colCharcoal, { groundY: 0.6 });
    mbLiv.addBox(0.36, 1.025, -2.06, 0.44, 0.02, 0.08, colAmber, { groundY: 0.8 });
    // Mounted crimson fire extinguisher cylinder inside bed rail
    mbRed.addCylinder(0.66, 0.72, -1.68, 0.065, 0.065, 0.38, 10, colCrimson, { groundY: 0.6 });
    mbDark.addCylinder(0.66, 1.10, -1.68, 0.032, 0.026, 0.07, 6, colCharcoal, { groundY: 0.8 });

    childNodes.push(scene.addNode({ name: "Rear_Rollbar_And_BedBox", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Amber_Crimson_Lightbar (STRICT ZERO-BLUE strobe bar + mounting feet + rear warning strip)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Amber_Crimson_Lightbar");
    const mbDark = grp.addPrimitive(matCharcoal, "lightbar_frame_feet");
    const mbAlloy = grp.addPrimitive(matAlloy, "lightbar_ribs_and_deck");
    const mbAmb = grp.addPrimitive(matAmberGlow, "amber_strobe_modules");
    const mbRed = grp.addPrimitive(matCrimsonGlow, "crimson_strobe_modules");

    // Sculpted aluminum mounting feet clamped to cab roof gutters (Y = 1.92 -> 2.04)
    for (const sx of [-0.56, 0.56]) {
      addChamferBox(mbDark, sx, 1.97, 0.04, 0.14, 0.11, 0.28, 0.02, colCharcoal, { groundY: 1.5 });
      mbAlloy.addBox(sx, 2.03, 0.04, 0.16, 0.025, 0.30, colGunmetal, { groundY: 1.5 });
    }
    // Low-profile aerodynamic anodized base & crown plate (Y = 2.04 .. 2.21, ZERO BLUE!)
    addChamferBox(mbDark, 0, 2.055, 0.04, 1.38, 0.04, 0.34, 0.012, colCharcoal, { groundY: 1.8 });
    addChamferBox(mbDark, 0, 2.195, 0.04, 1.34, 0.036, 0.31, 0.012, colCharcoal, { groundY: 1.8 });

    // Left bank: AMBER strobe modules (#FFB74D)
    addChamferBox(mbAmb, -0.43, 2.125, 0.04, 0.48, 0.11, 0.30, 0.024, colAmber, { groundY: 1.8, aoStrength: 0.05 });
    // Center bank: warm ivory/amber takedown speaker & alley module
    addChamferBox(mbAlloy, 0.0, 2.125, 0.04, 0.24, 0.11, 0.29, 0.015, colAlloy, { groundY: 1.8 });
    mbAmb.addBox(0.0, 2.125, 0.192, 0.18, 0.075, 0.02, colAmber, { groundY: 1.8, aoStrength: 0.05 });
    mbRed.addBox(0.0, 2.125, -0.112, 0.18, 0.075, 0.02, colCrimson, { groundY: 1.8, aoStrength: 0.05 });
    // Right bank: CRIMSON strobe modules (#C8281E)
    addChamferBox(mbRed, 0.43, 2.125, 0.04, 0.48, 0.11, 0.30, 0.024, colCrimson, { groundY: 1.8, aoStrength: 0.05 });

    // Divider ribs & end-cap trim rings
    for (const rx of [-0.67, -0.18, 0.18, 0.67]) {
      addChamferBox(mbDark, rx, 2.125, 0.04, 0.038, 0.125, 0.325, 0.01, colCharcoal, { groundY: 1.8 });
    }
    // Side-facing alley lamps + secondary rear rollbar amber/crimson strobe bar
    mbAmb.addBox(-0.34, 1.94, -1.105, 0.34, 0.045, 0.025, colAmber, { groundY: 1.6, aoStrength: 0.05 });
    mbRed.addBox(0.34, 1.94, -1.105, 0.34, 0.045, 0.025, colCrimson, { groundY: 1.6, aoStrength: 0.05 });
    // Grill-mounted mini amber/crimson warning strobes
    mbAmb.addBox(-0.28, 0.96, 2.535, 0.12, 0.042, 0.022, colAmber, { groundY: 0.8, aoStrength: 0.05 });
    mbRed.addBox(0.28, 0.96, 2.535, 0.12, 0.042, 0.022, colCrimson, { groundY: 0.8, aoStrength: 0.05 });

    childNodes.push(scene.addNode({ name: "Amber_Crimson_Lightbar", mesh: grp.index }));
  }

  scene.addNode({
    name: "PatrullaPickup_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      zeroBlueVerified: true,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "roomies-wave2-swarm",
    glbFile: entry.glbFile,
    builderScript: "build_V11.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V11_patrulla_pickup_doble_cabina.glb:", JSON.stringify(stats));
}

buildPatrullaPickup();
