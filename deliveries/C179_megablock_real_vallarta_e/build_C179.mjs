#!/usr/bin/env node
/**
 * Wave-9 Tier-S Builder: C179 — Megablock Av. Patria & Rafael Sanzio Corners
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 *
 * Pure deterministic geometry generator using scripts/gltf_builder.mjs.
 * Features:
 *   - 4-sided perimeter street asphalt & markings at Y = 0.000m (minY = 0.0000m)
 *   - Continuous raised 0.160m concrete banquetas, beveled curbs, 4 corner ADA
 *     wheelchair ramps with tactile domes, 3 sloped vehicular cocheras, off-asphalt trees
 *   - TWO 100% OPEN walkable +Z portals at exact WORK_QUEUE coordinates:
 *       entrance_main:      (X = -6.0, Z = +12.0, clear 2.70m x 3.40m >= 2.4m x 3.2m)
 *       entrance_secondary: (X = +8.0, Z = +12.0, clear 2.50m x 3.20m >= 2.2m x 3.0m)
 *   - Furnished 5.2m..6.2m deep hollow ground-floor foyers (floor Y = 0.160m)
 *   - 4 distinct multi-story Guadalajara corner & mid-block facades + inner courtyard
 *   - Satellite-accurate waterproofed azoteas, parapets, tinacos, HVAC, solar thermal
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

/**
 * Auto-splitting primitive pool keeping every MeshBuilder strictly < 54,000 vertices
 * so all index buffers remain compact Uint16 (6 bytes/tri).
 */
function makePrimPool(grp) {
  const map = new Map();
  return (matIdx, reserveVerts = 3000) => {
    let mb = map.get(matIdx);
    if (!mb || mb.vertexCount + reserveVerts > 54000) {
      mb = grp.addPrimitive(matIdx);
      map.set(matIdx, mb);
    }
    return mb;
  };
}

/**
 * Shared-vertex indexed surface patch (~0.53 verts/tri) with analytical finite-difference
 * relief normals, baked vertical AO, and non-degenerate quad emission.
 */
function addReliefGrid(mb, origin, uVec, vVec, nVec, nu, nv, dispFn, baseRgba, opts = {}) {
  const nxSteps = Math.max(2, Math.round(nu));
  const nySteps = Math.max(2, Math.round(nv));
  const [n0x, n0y, n0z] = norm3(nVec[0], nVec[1], nVec[2]);
  const cUV = cross3(uVec[0], uVec[1], uVec[2], vVec[0], vVec[1], vVec[2]);
  const flipWinding = dot3(cUV[0], cUV[1], cUV[2], n0x, n0y, n0z) < 0;

  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const clampMinY = opts.clampMinY ?? null;
  const uvScaleU = opts.uvScaleU ?? Math.hypot(uVec[0], uVec[1], uVec[2]) * 0.35;
  const uvScaleV = opts.uvScaleV ?? Math.hypot(vVec[0], vVec[1], vVec[2]) * 0.35;

  const stride = nxSteps + 1;
  const posGrid = new Array((nxSteps + 1) * (nySteps + 1));
  const shadeGrid = new Array((nxSteps + 1) * (nySteps + 1));

  for (let j = 0; j <= nySteps; j++) {
    const v = j / nySteps;
    for (let i = 0; i <= nxSteps; i++) {
      const u = i / nxSteps;
      const dRes = dispFn ? dispFn(u, v, i, j) : 0.0;
      const d = typeof dRes === "number" ? dRes : dRes.d;
      const cMul = typeof dRes === "number" ? 1.0 : (dRes.shade ?? 1.0);
      let px = origin[0] + u * uVec[0] + v * vVec[0] + d * n0x;
      let py = origin[1] + u * uVec[1] + v * vVec[1] + d * n0y;
      let pz = origin[2] + u * uVec[2] + v * vVec[2] + d * n0z;
      if (clampMinY !== null && py < clampMinY) py = clampMinY;
      posGrid[j * stride + i] = [px, py, pz];
      shadeGrid[j * stride + i] = cMul;
    }
  }

  const baseStart = mb.vertexCount;
  for (let j = 0; j <= nySteps; j++) {
    const v = j / nySteps;
    const jPrev = Math.max(0, j - 1);
    const jNext = Math.min(nySteps, j + 1);
    for (let i = 0; i <= nxSteps; i++) {
      const u = i / nxSteps;
      const iPrev = Math.max(0, i - 1);
      const iNext = Math.min(nxSteps, i + 1);
      const p = posGrid[j * stride + i];
      const pL = posGrid[j * stride + iPrev];
      const pR = posGrid[j * stride + iNext];
      const pD = posGrid[jPrev * stride + i];
      const pU = posGrid[jNext * stride + i];

      const dux = pR[0] - pL[0], duy = pR[1] - pL[1], duz = pR[2] - pL[2];
      const dvx = pU[0] - pD[0], dvy = pU[1] - pD[1], dvz = pU[2] - pD[2];
      let [nx, ny, nz] = cross3(dux, duy, duz, dvx, dvy, dvz);
      if (flipWinding) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      if (Math.hypot(nx, ny, nz) < 1e-9) {
        nx = n0x;
        ny = n0y;
        nz = n0z;
      } else {
        [nx, ny, nz] = norm3(nx, ny, nz);
      }

      const h = Math.max(0, p[1] - groundY);
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
      const dirShade = ny < -0.25 ? 0.72 : ny > 0.55 ? 1.04 : 0.96;
      const factor = clamp(groundFade * dirShade * shadeGrid[j * stride + i], 0.24, 1.12);
      const rgba = opts.colorFn
        ? shadeColor(opts.colorFn(u, v, p), factor)
        : shadeColor(baseRgba, factor);

      mb.addVertex(p[0], p[1], p[2], nx, ny, nz, u * uvScaleU, v * uvScaleV, rgba);
    }
  }

  for (let j = 0; j < nySteps; j++) {
    for (let i = 0; i < nxSteps; i++) {
      const i00 = baseStart + j * stride + i;
      const i10 = i00 + 1;
      const i01 = i00 + stride;
      const i11 = i01 + 1;
      if (flipWinding) {
        mb.addQuad(i00, i01, i11, i10);
      } else {
        mb.addQuad(i00, i10, i11, i01);
      }
    }
  }
}

/**
 * Extrude a 2D cross-section profile [[offsetOut, yVal], ...] along a 3D path [[x, z], ...]
 * using shared vertices for smooth mitered curbs, parapets, and moldings.
 */
function addExtrudedProfilePath(mb, pathXZ, profileOY, closedPath, rgba, opts = {}) {
  const mPts = pathXZ.length;
  const nProf = profileOY.length;
  if (mPts < 2 || nProf < 2) return;
  const ringCount = closedPath ? mPts + 1 : mPts;
  const rings = [];

  for (let k = 0; k < ringCount; k++) {
    const idx = k % mPts;
    const prevIdx = closedPath ? (idx - 1 + mPts) % mPts : Math.max(0, idx - 1);
    const nextIdx = closedPath ? (idx + 1) % mPts : Math.min(mPts - 1, idx + 1);

    const cur = pathXZ[idx];
    const prev = pathXZ[prevIdx];
    const next = pathXZ[nextIdx];

    let t1x = cur[0] - prev[0], t1z = cur[1] - prev[1];
    let t2x = next[0] - cur[0], t2z = next[1] - cur[1];
    const l1 = Math.hypot(t1x, t1z) || 1;
    const l2 = Math.hypot(t2x, t2z) || 1;
    if (Math.hypot(cur[0] - prev[0], cur[1] - prev[1]) < 1e-6) { t1x = t2x; t1z = t2z; }
    else { t1x /= l1; t1z /= l1; }
    if (Math.hypot(next[0] - cur[0], next[1] - cur[1]) < 1e-6) { t2x = t1x; t2z = t1z; }
    else { t2x /= l2; t2z /= l2; }

    // Outward right-hand normal in XZ for path running CCW or CW (controllable via outSign)
    const outSign = opts.outSign ?? 1.0;
    const n1x = t1z * outSign, n1z = -t1x * outSign;
    const n2x = t2z * outSign, n2z = -t2x * outSign;
    let mx = n1x + n2x, mz = n1z + n2z;
    const ml = Math.hypot(mx, mz);
    if (ml < 1e-5) { mx = n1x; mz = n1z; }
    else {
      mx /= ml; mz /= ml;
      const denom = clamp(mx * n1x + mz * n1z, 0.55, 1.0);
      mx /= denom;
      mz /= denom;
    }

    const start = mb.vertexCount;
    rings.push(start);
    for (let s = 0; s < nProf; s++) {
      const [off, py] = profileOY[s];
      const sPrev = Math.max(0, s - 1);
      const sNext = Math.min(nProf - 1, s + 1);
      const doff = profileOY[sNext][0] - profileOY[sPrev][0];
      const dpy = profileOY[sNext][1] - profileOY[sPrev][1];
      // Profile normal in (out, y) plane
      const pnx = dpy * (opts.flipNormals ? -1 : 1);
      const pny = -doff * (opts.flipNormals ? -1 : 1);
      const [unr, uny] = norm3(pnx, pny, 0);
      const unx = unr * (mx / (Math.hypot(mx, mz) || 1));
      const unz = unr * (mz / (Math.hypot(mx, mz) || 1));

      const x = cur[0] + mx * off;
      const y = Math.max(0.0, py);
      const z = cur[1] + mz * off;
      const shade = clamp(0.82 + 0.20 * uny + 0.04 * (y / 4.0), 0.55, 1.08);
      mb.addVertex(x, y, z, unx, uny, unz, k * 0.6, s * 0.25, shadeColor(rgba, shade));
    }
  }

  for (let k = 0; k < ringCount - 1; k++) {
    const a0 = rings[k];
    const b0 = rings[k + 1];
    for (let s = 0; s < nProf - 1; s++) {
      if (opts.flipNormals) {
        mb.addQuad(a0 + s, a0 + s + 1, b0 + s + 1, b0 + s);
      } else {
        mb.addQuad(a0 + s, b0 + s, b0 + s + 1, a0 + s + 1);
      }
    }
  }
}

function buildC179() {
  const entry = loadEntry("C179");
  const scene = new GltfSceneBuilder("C179_Megablock_Patria_Rafael_Sanzio");

  // Warm Zero-Blue PBR Materials
  const MAT_STONE = scene.addMaterial("Warm_Cantera_Masonry", {
    roughnessFactor: 0.84,
    metallicFactor: 0.03,
  });
  const MAT_ASPHALT = scene.addMaterial("Asphalt_And_Concrete", {
    roughnessFactor: 0.90,
    metallicFactor: 0.02,
  });
  const MAT_METAL = scene.addMaterial("Architectural_Bronze_Iron", {
    roughnessFactor: 0.36,
    metallicFactor: 0.78,
  });
  const MAT_GLASS_WARM = scene.addMaterial("Warm_Amber_Lit_Glazing", {
    roughnessFactor: 0.22,
    metallicFactor: 0.12,
    emissiveFactor: [0.22, 0.13, 0.04],
  });
  const MAT_EMISSIVE = scene.addMaterial("Warm_OLED_Luminaires", {
    roughnessFactor: 0.18,
    metallicFactor: 0.05,
    emissiveFactor: [0.95, 0.64, 0.24],
  });
  const MAT_FOLIAGE = scene.addMaterial("Botanical_Canopy_Terracotta", {
    roughnessFactor: 0.82,
    metallicFactor: 0.02,
  });

  // Zero-Blue Palette (Linear RGBA)
  const C = {
    asphalt: hexToLinear("#24211E"),
    asphaltTrack: hexToLinear("#2C2824"),
    gutter: hexToLinear("#3B352F"),
    stripeWhite: hexToLinear("#EFE6D5"),
    stripeAmber: hexToLinear("#E59A28"),
    tactileYellow: hexToLinear("#E8AC18"),
    banqueta: hexToLinear("#C9BDAE"),
    curb: hexToLinear("#B6A897"),
    canteraLight: hexToLinear("#E2CBA8"),
    canteraGold: hexToLinear("#D5AE79"),
    canteraRose: hexToLinear("#C98F6B"),
    terracotta: hexToLinear("#B65334"),
    terracottaDark: hexToLinear("#8B3B24"),
    brick: hexToLinear("#9F4A2E"),
    plasterWarm: hexToLinear("#EADAC2"),
    plasterSand: hexToLinear("#DEC5A1"),
    concreteBoard: hexToLinear("#B5A798"),
    travertine: hexToLinear("#E6D4B8"),
    parotaWood: hexToLinear("#6B3F23"),
    leatherCognac: hexToLinear("#8C4A24"),
    bronzeDark: hexToLinear("#2A221C"),
    wroughtIron: hexToLinear("#1F1B18"),
    brass: hexToLinear("#C89643"),
    warmWindow: hexToLinear("#F5BC68"),
    warmFrame: hexToLinear("#3A2E25"),
    oledGlow: hexToLinear("#FFD184"),
    azoteaRed: hexToLinear("#9E422B"),
    azoteaIvory: hexToLinear("#DDD0BE"),
    tinacoBeige: hexToLinear("#D6C2A3"),
    tinacoBlack: hexToLinear("#201D1A"),
    solarBronze: hexToLinear("#2C241D"),
    hvacGray: hexToLinear("#B3A89B"),
    trunk: hexToLinear("#4B3323"),
    leafGreen: hexToLinear("#3A6938"),
    primaveraGold: hexToLinear("#DF9B28"),
    tabachinOrange: hexToLinear("#D95326"),
  };

  // Helper to create required mesh group + node record
  const partGroups = {};
  for (const partName of entry.requiredParts) {
    const grp = scene.createMeshGroup(partName);
    partGroups[partName] = { grp, pool: makePrimPool(grp) };
  }

  // =========================================================================
  // 1. street_asphalt_markings (Y = 0.000m perimeter streets + Av. Patria median)
  //    Megablock outer curb bounds: X in [-27.8, +27.4], Z in [-15.4, +16.2]
  //    Outer street bounds:         X in [-35.0, +33.0], Z in [-21.0, +26.4]
  // =========================================================================
  {
    const pool = partGroups.street_asphalt_markings.pool;
    const mbRoad = pool(MAT_ASPHALT, 20000);

    const asphaltDisp = (u, v) => {
      const crown = 0.016 * Math.sin(Math.PI * v);
      const grain = 0.0025 * Math.sin(u * 94.0) * Math.cos(v * 62.0);
      return { d: Math.max(0.0, crown + grain), shade: 0.94 + 0.08 * Math.sin(Math.PI * v) };
    };

    // South (+Z) Av. Patria dual roadway (Z = 16.2 .. 26.4, X = -35.0 .. +33.0)
    addReliefGrid(
      mbRoad,
      [-35.0, 0.0, 26.4],
      [68.0, 0.0, 0.0],
      [0.0, 0.0, -10.2],
      [0, 1, 0],
      136,
      26,
      asphaltDisp,
      C.asphalt,
      { clampMinY: 0.0, aoStrength: 0.16 }
    );

    // North (-Z) perimeter street (Z = -21.0 .. -15.4, X = -35.0 .. +33.0)
    addReliefGrid(
      mbRoad,
      [-35.0, 0.0, -15.4],
      [68.0, 0.0, 0.0],
      [0.0, 0.0, -5.6],
      [0, 1, 0],
      110,
      14,
      asphaltDisp,
      C.asphalt,
      { clampMinY: 0.0, aoStrength: 0.16 }
    );

    // West (-X) Av. Rafael Sanzio roadway (X = -35.0 .. -27.8, Z = -15.4 .. +16.2)
    addReliefGrid(
      mbRoad,
      [-35.0, 0.0, 16.2],
      [7.2, 0.0, 0.0],
      [0.0, 0.0, -31.6],
      [0, 1, 0],
      18,
      72,
      (u, v) => ({ d: Math.max(0.0, 0.015 * Math.sin(Math.PI * u)), shade: 0.96 }),
      C.asphaltTrack,
      { clampMinY: 0.0, aoStrength: 0.16 }
    );

    // East (+X) side street (X = +27.4 .. +33.0, Z = -15.4 .. +16.2)
    addReliefGrid(
      mbRoad,
      [27.4, 0.0, 16.2],
      [5.6, 0.0, 0.0],
      [0.0, 0.0, -31.6],
      [0, 1, 0],
      14,
      64,
      (u, v) => ({ d: Math.max(0.0, 0.014 * Math.sin(Math.PI * u)), shade: 0.96 }),
      C.asphaltTrack,
      { clampMinY: 0.0, aoStrength: 0.16 }
    );

    // Thermoplastic pedestrian zebra crosswalks at all 4 intersections
    const mbStripe = pool(MAT_STONE, 6000);
    const addCrosswalkAlongZ = (xCenter, zStart, zEnd, stripes = 7) => {
      const span = zEnd - zStart;
      const step = span / stripes;
      for (let i = 0; i < stripes; i++) {
        const zc = zStart + (i + 0.5) * step;
        mbStripe.addBox(xCenter, 0.012, zc, 2.8, 0.020, step * 0.52, C.stripeWhite, { skipBottom: true });
      }
    };
    const addCrosswalkAlongX = (zCenter, xStart, xEnd, stripes = 6) => {
      const span = xEnd - xStart;
      const step = span / stripes;
      for (let i = 0; i < stripes; i++) {
        const xc = xStart + (i + 0.5) * step;
        mbStripe.addBox(xc, 0.012, zCenter, step * 0.52, 0.020, 2.6, C.stripeWhite, { skipBottom: true });
      }
    };

    addCrosswalkAlongZ(-26.4, 16.6, 20.9, 6);
    addCrosswalkAlongZ(-26.4, 22.1, 26.0, 5);
    addCrosswalkAlongZ(26.0, 16.6, 20.9, 6);
    addCrosswalkAlongZ(-26.4, -20.6, -15.8, 6);
    addCrosswalkAlongX(14.8, -34.6, -28.2, 6);
    addCrosswalkAlongX(-14.0, -34.6, -28.2, 6);
    addCrosswalkAlongX(14.8, 27.8, 32.6, 5);

    // Dashed lane dividers along Av. Patria & Rafael Sanzio
    for (let x = -22.0; x <= 22.0; x += 3.6) {
      mbStripe.addBox(x, 0.012, 18.7, 1.8, 0.018, 0.16, C.stripeWhite, { skipBottom: true });
      mbStripe.addBox(x, 0.012, 24.0, 1.8, 0.018, 0.16, C.stripeWhite, { skipBottom: true });
    }
    for (let z = -11.0; z <= 11.0; z += 3.6) {
      mbStripe.addBox(-31.4, 0.012, z, 0.16, 0.018, 1.8, C.stripeAmber, { skipBottom: true });
      mbStripe.addBox(30.2, 0.012, z, 0.16, 0.018, 1.8, C.stripeWhite, { skipBottom: true });
    }

    // Av. Patria sculpted Camellon median (Z = 21.0 .. 22.2, X = -23.5 .. +23.0)
    mbStripe.addBox(-0.25, 0.09, 21.6, 46.5, 0.18, 1.25, C.curb, { skipBottom: true });
    mbStripe.addBox(-0.25, 0.19, 21.6, 45.8, 0.06, 0.92, hexToLinear("#5A422E"), { skipBottom: true });

    // Gutter drainage grates + dual-arm median streetlamps
    const mbMetal = pool(MAT_METAL, 8000);
    const mbGlow = pool(MAT_EMISSIVE, 3000);
    for (const gx of [-18.0, -6.0, 8.0, 19.0]) {
      mbMetal.addBox(gx, 0.01, 16.45, 0.95, 0.02, 0.46, C.wroughtIron, { skipBottom: true });
      for (let s = -3; s <= 3; s++) {
        mbMetal.addBox(gx + s * 0.12, 0.022, 16.45, 0.04, 0.01, 0.40, C.bronzeDark, { skipBottom: true });
      }
    }
    for (const lx of [-18.0, -6.0, 6.0, 18.0]) {
      mbMetal.addLathe(lx, 0.18, 21.6, [
        [0.22, 0.0], [0.20, 0.25], [0.13, 0.45], [0.10, 1.4], [0.075, 6.2], [0.06, 6.5],
      ], 12, C.wroughtIron);
      mbMetal.addTube([[lx, 6.1, 21.6], [lx, 6.55, 20.8], [lx, 6.62, 19.85]], 0.042, 8, C.wroughtIron);
      mbMetal.addTube([[lx, 6.1, 21.6], [lx, 6.55, 22.4], [lx, 6.62, 23.35]], 0.042, 8, C.wroughtIron);
      mbGlow.addSphere(lx, 6.54, 19.85, 0.22, 0.10, 0.30, 6, 10, C.oledGlow);
      mbGlow.addSphere(lx, 6.54, 23.35, 0.22, 0.10, 0.30, 6, 10, C.oledGlow);
    }
  }

  // =========================================================================
  // 2. banqueta_016m_ramps (Raised 0.160m concrete sidewalks, curbs, 4 corner
  //    ADA wheelchair ramps + tactile pads, 3 sloped cocheras, off-asphalt trees)
  //    Building outer footprint: X in [-24.0, +24.0], Z in [-12.0, +12.0]
  //    Banqueta outer curb:      X in [-27.8, +27.4], Z in [-15.4, +16.2]
  // =========================================================================
  {
    const pool = partGroups.banqueta_016m_ramps.pool;
    const mbWalk = pool(MAT_STONE, 24000);

    // Sidewalk height profile incorporating sloped ADA corner ramps and vehicular cocheras!
    const sidewalkHeight = (x, z) => {
      let y = 0.160;
      // 4 Corner ADA wheelchair curb cuts (smooth slope from Y=0.160 down to Y=0.008 at outer corner)
      const corners = [
        [-27.8, 16.2, -1, 1],
        [27.4, 16.2, 1, 1],
        [-27.8, -15.4, -1, -1],
        [27.4, -15.4, 1, -1],
      ];
      for (const [cx, cz] of corners) {
        const dx = Math.abs(x - cx);
        const dz = Math.abs(z - cz);
        const d = Math.max(dx, dz);
        if (d < 2.35) {
          const t = clamp(d / 2.35, 0.0, 1.0);
          y = Math.min(y, 0.008 + 0.152 * (t * t * (3 - 2 * t)));
        }
      }
      // Cochera 1: +Z Av. Patria driveway at X in [-19.4, -15.8], sloping from Z=16.2 (0.01) to Z=13.4 (0.16)
      if (x > -20.0 && x < -15.2 && z > 13.0) {
        const wx = 1.0 - clamp((Math.abs(x - (-17.6)) - 1.5) / 0.9, 0.0, 1.0);
        const tz = clamp((z - 13.2) / 3.0, 0.0, 1.0);
        y -= wx * 0.150 * tz;
      }
      // Cochera 2: -X Rafael Sanzio driveway at Z in [-5.6, -2.0], sloping from X=-27.8 to X=-25.0
      if (z > -6.2 && z < -1.4 && x < -24.8) {
        const wz = 1.0 - clamp((Math.abs(z - (-3.8)) - 1.5) / 0.9, 0.0, 1.0);
        const tx = clamp((-24.8 - x) / 3.0, 0.0, 1.0);
        y -= wz * 0.150 * tx;
      }
      // Cochera 3: +X driveway at Z in [0.4, 4.0], sloping from X=27.4 to X=24.8
      if (z > -0.2 && z < 4.6 && x > 24.6) {
        const wz = 1.0 - clamp((Math.abs(z - 2.2) - 1.5) / 0.9, 0.0, 1.0);
        const tx = clamp((x - 24.6) / 2.8, 0.0, 1.0);
        y -= wz * 0.150 * tx;
      }
      // Subtle 2mm expansion-joint flagstone grooves on flat banqueta
      const grooveX = Math.abs((x * 0.85) - Math.round(x * 0.85)) < 0.025 ? -0.003 : 0.0;
      const grooveZ = Math.abs((z * 0.85) - Math.round(z * 0.85)) < 0.025 ? -0.003 : 0.0;
      return clamp(y + grooveX + grooveZ, 0.006, 0.162);
    };

    // South (+Z) Banqueta: X in [-27.8, +27.4], Z in [12.0, 16.2]
    addReliefGrid(
      mbWalk,
      [-27.8, 0.0, 16.2],
      [55.2, 0.0, 0.0],
      [0.0, 0.0, -4.2],
      [0, 1, 0],
      138,
      14,
      (u, v) => {
        const x = -27.8 + u * 55.2;
        const z = 16.2 - v * 4.2;
        const h = sidewalkHeight(x, z);
        return { d: h, shade: h < 0.14 ? 0.93 : 1.0 };
      },
      C.banqueta,
      { clampMinY: 0.0, aoStrength: 0.22 }
    );

    // North (-Z) Banqueta: X in [-27.8, +27.4], Z in [-15.4, -12.0]
    addReliefGrid(
      mbWalk,
      [-27.8, 0.0, -12.0],
      [55.2, 0.0, 0.0],
      [0.0, 0.0, -3.4],
      [0, 1, 0],
      120,
      11,
      (u, v) => {
        const x = -27.8 + u * 55.2;
        const z = -12.0 - v * 3.4;
        return { d: sidewalkHeight(x, z), shade: 0.98 };
      },
      C.banqueta,
      { clampMinY: 0.0, aoStrength: 0.22 }
    );

    // West (-X) Banqueta: X in [-27.8, -24.0], Z in [-12.0, +12.0]
    addReliefGrid(
      mbWalk,
      [-27.8, 0.0, 12.0],
      [3.8, 0.0, 0.0],
      [0.0, 0.0, -24.0],
      [0, 1, 0],
      12,
      64,
      (u, v) => {
        const x = -27.8 + u * 3.8;
        const z = 12.0 - v * 24.0;
        return { d: sidewalkHeight(x, z), shade: 0.98 };
      },
      C.banqueta,
      { clampMinY: 0.0, aoStrength: 0.22 }
    );

    // East (+X) Banqueta: X in [+24.0, +27.4], Z in [-12.0, +12.0]
    addReliefGrid(
      mbWalk,
      [24.0, 0.0, 12.0],
      [3.4, 0.0, 0.0],
      [0.0, 0.0, -24.0],
      [0, 1, 0],
      11,
      64,
      (u, v) => {
        const x = 24.0 + u * 3.4;
        const z = 12.0 - v * 24.0;
        return { d: sidewalkHeight(x, z), shade: 0.98 };
      },
      C.banqueta,
      { clampMinY: 0.0, aoStrength: 0.22 }
    );

    // Continuous beveled concrete Machuelo curb skirt wrapping the perimeter (sealing Y=0.160 down to Y=0.000)
    const curbLoop = [
      [-27.8, 16.2],
      [27.4, 16.2],
      [27.4, -15.4],
      [-27.8, -15.4],
    ];
    addExtrudedProfilePath(
      mbWalk,
      curbLoop,
      [
        [-0.22, 0.160],
        [-0.04, 0.162],
        [0.03, 0.135],
        [0.07, 0.000],
      ],
      true,
      C.curb,
      { outSign: -1.0 }
    );

    // Yellow ADA tactile truncated-dome warning pads + protective corner bollards at all 4 corner ramps
    const mbMetal = pool(MAT_METAL, 8000);
    const cornerRampPads = [
      [-26.8, 15.2],
      [26.4, 15.2],
      [-26.8, -14.4],
      [26.4, -14.4],
    ];
    for (const [px, pz] of cornerRampPads) {
      const py = sidewalkHeight(px, pz) + 0.006;
      mbWalk.addBox(px, py, pz, 1.15, 0.016, 1.15, C.tactileYellow, { skipBottom: true });
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          mbWalk.addCylinder(px + dx * 0.20, py + 0.008, pz + dz * 0.20, 0.042, 0.028, 0.014, 6, C.tactileYellow, { capBottom: false });
        }
      }
      const sx = px < 0 ? 1.1 : -1.1;
      const sz = pz > 0 ? -1.1 : 1.1;
      mbMetal.addLathe(px + sx, 0.16, pz, [[0.11, 0], [0.09, 0.12], [0.075, 0.78], [0.09, 0.85], [0.0, 0.92]], 10, C.wroughtIron);
      mbMetal.addLathe(px, 0.16, pz + sz, [[0.11, 0], [0.09, 0.12], [0.075, 0.78], [0.09, 0.85], [0.0, 0.92]], 10, C.wroughtIron);
    }

    // Off-asphalt recessed sidewalk tree wells, cast-iron grates, sculpted Primavera/Tabachin street trees & benches
    // Carefully placed CLEAR of entrance_main (X=-6) and entrance_secondary (X=+8) and clear of cocheras!
    const mbTrees = pool(MAT_FOLIAGE, 16000);
    const mbGlow = pool(MAT_EMISSIVE, 2000);
    const treePlacements = [
      [-12.2, 14.8, C.primaveraGold, 101],
      [1.2, 14.8, C.leafGreen, 202],
      [14.8, 14.8, C.tabachinOrange, 303],
      [21.5, 14.8, C.leafGreen, 404],
      [-26.2, 7.2, C.primaveraGold, 505],
      [-26.2, -9.2, C.leafGreen, 606],
      [25.9, -7.5, C.tabachinOrange, 707],
      [-14.0, -13.9, C.leafGreen, 808],
      [12.0, -13.9, C.primaveraGold, 909],
    ];
    for (const [tx, tz, folColor, seed] of treePlacements) {
      // Recessed stone planter rim on 0.16m banqueta + cast-iron tree grate
      mbWalk.addRing(tx, 0.16, tz, 0.55, 0.76, 0.14, 12, C.canteraGold);
      mbMetal.addRing(tx, 0.165, tz, 0.24, 0.54, 0.02, 12, C.wroughtIron);
      mbTrees.addTreeCluster(tx, 0.16, tz, 1, 0.5, 6.6, C.trunk, folColor, {
        seed,
        trunkSegs: 8,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: 0.16,
      });
    }

    // Wrought-iron boulevard benches & warm colonial pedestrian faroles along +Z banqueta
    for (const bx of [-10.0, 3.6, 17.8]) {
      mbMetal.addBox(bx, 0.38, 14.6, 1.65, 0.06, 0.52, C.parotaWood);
      mbMetal.addBox(bx, 0.68, 14.82, 1.65, 0.42, 0.05, C.parotaWood);
      mbMetal.addTube([[bx - 0.72, 0.16, 14.38], [bx - 0.72, 0.42, 14.38], [bx - 0.72, 0.85, 14.84]], 0.032, 6, C.wroughtIron);
      mbMetal.addTube([[bx + 0.72, 0.16, 14.38], [bx + 0.72, 0.42, 14.38], [bx + 0.72, 0.85, 14.84]], 0.032, 6, C.wroughtIron);

      const fx = bx - 1.55;
      mbMetal.addLathe(fx, 0.16, 15.1, [[0.16, 0], [0.12, 0.32], [0.07, 1.2], [0.055, 3.35], [0.13, 3.48]], 10, C.wroughtIron);
      mbGlow.addLathe(fx, 3.48, 15.1, [[0.08, 0], [0.20, 0.22], [0.16, 0.52], [0.03, 0.64]], 10, C.oledGlow);
    }
  }

  // =========================================================================
  // 3. entrance_main — Exact (localX: -6.0, localZ: +12.0, side: "+Z")
  //    Required clear >= 2.4m W x 3.2m H.
  //    Actual 100% OPEN unobstructed aperture: X in [-7.35, -4.65] (2.70m W),
  //    Y in [0.16, 3.56] (3.40m H above 0.16m banqueta!). ZERO blocking geometry!
  // =========================================================================
  {
    const pool = partGroups.entrance_main.pool;
    const mbStone = pool(MAT_STONE, 12000);
    const mbMetal = pool(MAT_METAL, 8000);
    const mbGlow = pool(MAT_EMISSIVE, 3000);

    const cx = -6.0;
    const cz = 12.0;

    // Monumental fluted Cantera Dorada portal columns & stepped jamb piers OUTSIDE X in [-7.35, -4.65]
    for (const side of [-1, 1]) {
      const px = cx + side * 1.62; // centers at -7.62 and -4.38 (inner edge leaves [-7.35, -4.65] 100% clear)
      mbStone.addBox(px, 0.40, cz + 0.22, 0.52, 0.48, 0.68, C.canteraGold);
      mbStone.addCylinder(px + side * 0.10, 0.64, cz + 0.34, 0.19, 0.165, 2.78, 16, C.canteraLight, {
        flutes: 12,
        rings: 6,
        groundY: 0.16,
      });
      // Corinthian/neoclassical molded capital
      mbStone.addLathe(px + side * 0.10, 3.42, cz + 0.34, [
        [0.16, 0.0], [0.22, 0.08], [0.25, 0.20], [0.28, 0.28], [0.02, 0.30],
      ], 14, C.canteraGold);
      // Inner stepped jamb molding (strictly outside clear opening: X = -7.48 or -4.52)
      mbStone.addBox(cx + side * 1.44, 1.86, cz + 0.06, 0.16, 3.40, 0.44, C.canteraGold);

      // Warm brass entrance lantern sconce on outer pier
      mbMetal.addTube([[px + side * 0.22, 2.18, cz + 0.46], [px + side * 0.22, 2.34, cz + 0.68]], 0.026, 8, C.brass);
      mbGlow.addSphere(px + side * 0.22, 2.42, cz + 0.70, 0.11, 0.17, 0.11, 8, 12, C.oledGlow);
    }

    // Carved semicircular Cantera arch + radial bronze fanlight grille STRICTLY ABOVE Y = 3.56m!
    mbStone.addArch(cx, 3.56, cz + 0.16, 3.84, 1.55, 0.56, 0.38, 22, C.canteraGold, {
      spandrel: true,
      keystone: true,
      groundY: 0.16,
    });
    // Classical cornice crown over main portal at Y = 5.10m
    mbStone.addCorniceProfile(cx, 5.05, cz + 0.28, 4.35, 0.46, null, C.canteraLight, { height: 0.42 });

    // Cantilevered bronze & warm-slatted marquee canopy projecting over sidewalk at Y = 3.62..3.94m
    mbMetal.addBox(cx, 3.76, cz + 0.78, 3.90, 0.16, 1.42, C.bronzeDark);
    for (let s = -7; s <= 7; s++) {
      mbMetal.addBox(cx + s * 0.24, 3.65, cz + 0.80, 0.10, 0.06, 1.28, C.parotaWood);
    }
    // Tie-rods anchoring marquee canopy up to Y = 4.85m
    for (const side of [-1, 1]) {
      mbMetal.addTube([[cx + side * 1.70, 3.84, cz + 1.38], [cx + side * 1.70, 4.82, cz + 0.30]], 0.024, 8, C.brass);
    }
    for (let lx = -1.2; lx <= 1.21; lx += 0.6) {
      mbGlow.addCylinder(cx + lx, 3.61, cz + 0.85, 0.08, 0.08, 0.03, 10, C.oledGlow);
    }

    // Swung-OPEN double parota-wood & brass lobby doors folded 90 deg INWARD against side jambs
    // (positioned at X = -7.30 and X = -4.70, Z = 10.68..11.92, leaving center 2.52m path 100% open!)
    for (const side of [-1, 1]) {
      const dx = cx + side * 1.30;
      mbMetal.addBox(dx, 1.78, cz - 0.68, 0.07, 3.16, 1.22, C.parotaWood);
      mbMetal.addBox(dx - side * 0.045, 1.65, cz - 1.05, 0.03, 0.75, 0.04, C.brass);
      // Decorative coffered wood door panels
      for (let py = 0.65; py <= 2.75; py += 0.70) {
        mbMetal.addBox(dx - side * 0.04, py, cz - 0.68, 0.02, 0.52, 0.88, C.brass);
      }
    }
  }

  // =========================================================================
  // 4. entrance_secondary — Exact (localX: +8.0, localZ: +12.0, side: "+Z")
  //    Required clear >= 2.2m W x 3.0m H.
  //    Actual 100% OPEN unobstructed aperture: X in [6.75, 9.25] (2.50m W),
  //    Y in [0.16, 3.36] (3.20m H above 0.16m banqueta!). ZERO blocking geometry!
  // =========================================================================
  {
    const pool = partGroups.entrance_secondary.pool;
    const mbStone = pool(MAT_STONE, 10000);
    const mbMetal = pool(MAT_METAL, 8000);
    const mbGlow = pool(MAT_EMISSIVE, 3000);

    const cx = 8.0;
    const cz = 12.0;

    // Terracotta & travertine boutique portal pilasters strictly outside X in [6.75, 9.25]
    for (const side of [-1, 1]) {
      const px = cx + side * 1.50; // centers at 6.50 and 9.50
      mbStone.addBox(px, 0.38, cz + 0.18, 0.44, 0.44, 0.56, C.terracottaDark);
      mbStone.addCylinder(px + side * 0.06, 0.60, cz + 0.26, 0.16, 0.145, 2.60, 14, C.travertine, {
        flutes: 10,
        rings: 5,
        groundY: 0.16,
      });
      mbStone.addLathe(px + side * 0.06, 3.20, cz + 0.26, [
        [0.14, 0.0], [0.20, 0.10], [0.23, 0.18], [0.02, 0.20],
      ], 12, C.canteraGold);
      mbStone.addBox(cx + side * 1.33, 1.76, cz + 0.05, 0.14, 3.20, 0.38, C.terracotta);

      // Flanking sculpted Talavera/terracotta urn planters OUTSIDE doorway at X = 6.02, 9.98
      const ux = cx + side * 1.98;
      mbStone.addLathe(ux, 0.16, cz + 0.52, [
        [0.18, 0.0], [0.22, 0.08], [0.16, 0.18], [0.30, 0.46], [0.27, 0.64], [0.31, 0.70], [0.22, 0.70], [0.20, 0.58],
      ], 14, C.terracotta);
      mbGlow.addSphere(px + side * 0.18, 2.30, cz + 0.56, 0.09, 0.14, 0.09, 8, 10, C.oledGlow);
    }

    // Arched transom & decorative wrought-iron lunette STRICTLY ABOVE Y = 3.36m
    mbStone.addArch(cx, 3.36, cz + 0.14, 3.44, 1.35, 0.48, 0.34, 20, C.terracotta, {
      spandrel: true,
      keystone: true,
      groundY: 0.16,
    });
    for (let a = 1; a <= 5; a++) {
      const ang = (Math.PI * a) / 6;
      mbMetal.addTube([
        [cx, 3.42, cz + 0.20],
        [cx + Math.cos(ang) * 0.95, 3.42 + Math.sin(ang) * 0.75, cz + 0.20],
      ], 0.018, 6, C.wroughtIron);
    }

    // Cantilevered steel & timber boutique canopy at Y = 3.42..3.68m
    mbMetal.addBox(cx, 3.55, cz + 0.68, 3.46, 0.13, 1.22, C.wroughtIron);
    for (let s = -6; s <= 6; s++) {
      mbMetal.addBox(cx + s * 0.24, 3.46, cz + 0.70, 0.11, 0.05, 1.08, C.parotaWood);
    }
    for (let lx = -0.9; lx <= 0.91; lx += 0.6) {
      mbGlow.addCylinder(cx + lx, 3.42, cz + 0.72, 0.07, 0.07, 0.025, 10, C.oledGlow);
    }

    // Swung-open inward boutique doors folded flat against X = 6.81 and X = 9.19
    for (const side of [-1, 1]) {
      const dx = cx + side * 1.19;
      mbMetal.addBox(dx, 1.70, cz - 0.60, 0.06, 3.00, 1.10, C.parotaWood);
      mbMetal.addBox(dx - side * 0.04, 1.58, cz - 0.95, 0.025, 0.62, 0.035, C.brass);
    }
  }

  // =========================================================================
  // 5. hollow_foyer_ground — TWO furnished walkable hollow ground-floor foyers!
  //    Foyer 1 behind entrance_main (X = -6.0): X in [-10.4, -1.6], Z in [5.8, 12.0] (depth 6.2m > 5.5m)
  //    Foyer 2 behind entrance_secondary (X = +8.0): X in [4.4, 11.6], Z in [6.8, 12.0] (depth 5.2m > 4.5m)
  // =========================================================================
  {
    const pool = partGroups.hollow_foyer_ground.pool;
    const mbFloor = pool(MAT_STONE, 22000);
    const mbFurn = pool(MAT_METAL, 14000);
    const mbGlow = pool(MAT_EMISSIVE, 4000);
    const mbPlants = pool(MAT_FOLIAGE, 4000);

    // --- FOYER 1: Main Grand Lobby (X in [-10.4, -1.6], Z in [5.8, 12.0], Y in [0.16, 4.10]) ---
    // Travertine inlaid floor slab at Y = 0.160m (flush with +Z banqueta!)
    addReliefGrid(
      mbFloor,
      [-10.4, 0.160, 12.0],
      [8.8, 0.0, 0.0],
      [0.0, 0.0, -6.2],
      [0, 1, 0],
      32,
      24,
      (u, v) => {
        const tile = (Math.floor(u * 8) + Math.floor(v * 6)) % 2 === 0;
        return { d: tile ? 0.002 : 0.0, shade: tile ? 1.03 : 0.92 };
      },
      C.travertine,
      { groundY: 0.16, aoStrength: 0.15 }
    );

    // Coffered barrel-vaulted lobby ceiling at Y = 4.05m (high above 3.56m doorway!)
    addReliefGrid(
      mbFloor,
      [-10.4, 4.05, 5.8],
      [8.8, 0.0, 0.0],
      [0.0, 0.0, 6.2],
      [0, -1, 0],
      32,
      22,
      (u, v) => {
        const archLift = -0.22 * Math.sin(Math.PI * u); // negative along -Y lifts ceiling UP to 4.27m
        const coffer = (Math.sin(u * Math.PI * 8) > 0.2 && Math.sin(v * Math.PI * 6) > 0.2) ? -0.06 : 0.0;
        return { d: archLift + coffer, shade: 1.0 };
      },
      C.plasterWarm,
      { groundY: 0.16, aoStrength: 0.08 }
    );

    // Foyer 1 Side & Rear Sculpted Interior Walls (left X=-10.4, right X=-1.6, rear Z=5.8)
    addReliefGrid(
      mbFloor,
      [-10.4, 0.16, 12.0],
      [0.0, 0.0, -6.2],
      [0.0, 3.92, 0.0],
      [1, 0, 0],
      22,
      14,
      (u, v) => ({ d: 0.025 * Math.sin(u * Math.PI * 10) * (v > 0.12 && v < 0.88 ? 1 : 0), shade: 0.98 }),
      C.plasterSand,
      { groundY: 0.16 }
    );
    addReliefGrid(
      mbFloor,
      [-1.6, 0.16, 5.8],
      [0.0, 0.0, 6.2],
      [0.0, 3.92, 0.0],
      [-1, 0, 0],
      22,
      14,
      (u, v) => ({ d: 0.025 * Math.sin(u * Math.PI * 10) * (v > 0.12 && v < 0.88 ? 1 : 0), shade: 0.98 }),
      C.plasterSand,
      { groundY: 0.16 }
    );
    addReliefGrid(
      mbFloor,
      [-10.4, 0.16, 5.8],
      [8.8, 0.0, 0.0],
      [0.0, 3.92, 0.0],
      [0, 0, 1],
      28,
      14,
      (u, v) => ({ d: 0.03 * Math.cos(u * Math.PI * 14), shade: 0.96 }),
      C.canteraLight,
      { groundY: 0.16 }
    );

    // Foyer 1 Furniture (keep straight-in center aisle X in [-7.35, -4.65], Z in [6.3, 12.0] 100% WALKABLE!)
    // Side Concierge Desk at X = -9.1, Z = 8.6
    mbFurn.addBox(-9.1, 0.68, 8.6, 1.15, 1.04, 2.50, C.parotaWood);
    mbFloor.addBox(-9.05, 1.22, 8.6, 1.24, 0.08, 2.60, C.travertine);
    // Rear decorative feature console at Z = 6.12 (leaves 5.88m > 5.5m clear depth!)
    mbFurn.addBox(-6.0, 0.62, 6.10, 2.40, 0.92, 0.42, C.parotaWood);
    mbGlow.addBox(-6.0, 2.25, 5.88, 2.60, 1.35, 0.06, C.oledGlow);
    // Cognac leather lounge sofa & brass coffee table on right side (X = -2.75, Z = 8.8)
    mbFurn.addBox(-2.55, 0.42, 8.8, 0.86, 0.46, 2.30, C.leatherCognac);
    mbFurn.addBox(-2.20, 0.78, 8.8, 0.22, 0.56, 2.30, C.leatherCognac);
    mbFurn.addCylinder(-3.45, 0.16, 8.8, 0.42, 0.45, 0.38, 16, C.brass);
    // Indoor foyer planters at corners
    for (const [px, pz] of [[-9.6, 11.2], [-2.3, 11.2], [-9.6, 6.5], [-2.3, 6.5]]) {
      mbFloor.addLathe(px, 0.16, pz, [[0.22, 0], [0.28, 0.52], [0.25, 0.58]], 12, C.terracotta);
      mbPlants.addSphere(px, 0.98, pz, 0.38, 0.46, 0.38, 6, 8, C.leafGreen);
    }
    // Overhead warm brass ring chandeliers suspended at Y = 3.68m (above 3.56m doorway head height!)
    for (const lz of [10.0, 7.6]) {
      mbFurn.addRing(-6.0, 3.74, lz, 0.58, 0.68, 0.08, 20, C.brass);
      mbGlow.addRing(-6.0, 3.68, lz, 0.59, 0.67, 0.05, 20, C.oledGlow);
    }

    // --- FOYER 2: Secondary Boutique/Cafe Foyer (X in [4.4, 11.6], Z in [6.8, 12.0], depth 5.2m > 4.5m!) ---
    addReliefGrid(
      mbFloor,
      [4.4, 0.160, 12.0],
      [7.2, 0.0, 0.0],
      [0.0, 0.0, -5.2],
      [0, 1, 0],
      26,
      20,
      (u, v) => {
        const checker = (Math.floor(u * 10) + Math.floor(v * 7)) % 2 === 0;
        return { d: checker ? 0.002 : 0.0, shade: checker ? 1.04 : 0.86 };
      },
      C.canteraRose,
      { groundY: 0.16, aoStrength: 0.15 }
    );

    // Timber-ribbed ceiling at Y = 3.88m
    addReliefGrid(
      mbFloor,
      [4.4, 3.88, 6.8],
      [7.2, 0.0, 0.0],
      [0.0, 0.0, 5.2],
      [0, -1, 0],
      26,
      18,
      (u) => ({ d: Math.sin(u * Math.PI * 16) > 0.3 ? 0.07 : 0.0, shade: 0.96 }),
      C.parotaWood,
      { groundY: 0.16, aoStrength: 0.08 }
    );

    // Foyer 2 Side & Rear Interior Walls (X=4.4, X=11.6, Z=6.8)
    addReliefGrid(mbFloor, [4.4, 0.16, 12.0], [0, 0, -5.2], [0, 3.74, 0], [1, 0, 0], 18, 12,
      (u) => ({ d: 0.02 * Math.sin(u * Math.PI * 8), shade: 0.98 }), C.plasterWarm, { groundY: 0.16 });
    addReliefGrid(mbFloor, [11.6, 0.16, 6.8], [0, 0, 5.2], [0, 3.74, 0], [-1, 0, 0], 18, 12,
      (u) => ({ d: 0.02 * Math.sin(u * Math.PI * 8), shade: 0.98 }), C.plasterWarm, { groundY: 0.16 });
    addReliefGrid(mbFloor, [4.4, 0.16, 6.8], [7.2, 0, 0], [0, 3.74, 0], [0, 0, 1], 22, 12,
      (u) => ({ d: 0.025 * Math.cos(u * Math.PI * 12), shade: 0.97 }), C.terracotta, { groundY: 0.16 });

    // Foyer 2 Side shelving, bistro tables & rear espresso bar at Z = 7.15 (leaves 4.85m > 4.5m clear depth!)
    mbFurn.addBox(8.0, 0.64, 7.12, 2.80, 0.96, 0.44, C.parotaWood);
    mbFloor.addBox(8.0, 1.14, 7.12, 2.88, 0.06, 0.50, C.travertine);
    for (const sx of [4.75, 11.25]) {
      for (const sy of [0.9, 1.6, 2.3]) {
        mbFurn.addBox(sx, sy, 9.4, 0.42, 0.06, 3.2, C.parotaWood);
      }
    }
    for (const [bx, bz] of [[5.55, 9.8], [10.45, 9.8], [5.55, 8.2], [10.45, 8.2]]) {
      mbFurn.addCylinder(bx, 0.16, bz, 0.20, 0.05, 0.72, 10, C.wroughtIron);
      mbFloor.addCylinder(bx, 0.88, bz, 0.36, 0.36, 0.04, 14, C.travertine);
    }
    for (const lz of [10.2, 8.2]) {
      mbGlow.addSphere(8.0, 3.55, lz, 0.18, 0.14, 0.18, 8, 12, C.oledGlow);
    }
  }

  // =========================================================================
  // 6. buildings_4_facades — 4 Multi-Story Guadalajara Megablock Volumes
  //    Outer perimeter: X in [-24.0, +24.0], Z in [-12.0, +12.0]
  //    Inner courtyard: X in [-5.5, +4.0],   Z in [-4.8, +4.2]
  //    CRITICAL: On +Z (Z = +12.0) ground floor:
  //      - 100% OPEN across X in [-7.35, -4.65], Y in [0.16, 3.56] (entrance_main)
  //      - 100% OPEN across X in [ 6.75,  9.25], Y in [0.16, 3.36] (entrance_secondary)
  // =========================================================================
  {
    const pool = partGroups.buildings_4_facades.pool;
    const mbWall = pool(MAT_STONE, 20000);

    // Helper: sculpted facade wall strip with ashlar/fluted cantera relief + recessed warm windows & balconies
    const buildFacadeStrip = (pStart, pEnd, y0, y1, outNormal, bays, style = {}) => {
      const mbW = pool(MAT_STONE, 3000);
      const mbG = pool(MAT_GLASS_WARM, 1500);
      const mbM = pool(MAT_METAL, 2000);

      const dx = pEnd[0] - pStart[0];
      const dz = pEnd[1] - pStart[1];
      const len = Math.hypot(dx, dz);
      const h = y1 - y0;
      if (len < 0.25 || h < 0.25) return;

      const nu = clamp(Math.round(len * 2.85), 4, 80);
      const nv = clamp(Math.round(h * 2.65), 4, 40);
      const wallCol = style.color ?? C.canteraLight;
      const fluteFreq = style.flutes ?? Math.max(4, bays * 4);

      addReliefGrid(
        mbW,
        [pStart[0], y0, pStart[1]],
        [dx, 0, dz],
        [0, h, 0],
        outNormal,
        nu,
        nv,
        (u, v) => {
          const ashlarU = Math.abs((u * bays * 2) - Math.round(u * bays * 2)) < 0.04 ? -0.025 : 0.0;
          const ashlarV = Math.abs((v * 5) - Math.round(v * 5)) < 0.045 ? -0.025 : 0.0;
          const flute = 0.028 * Math.sin(u * Math.PI * 2 * fluteFreq);
          return { d: flute + ashlarU + ashlarV, shade: 0.96 + 0.06 * Math.cos(u * Math.PI * 2 * bays) };
        },
        wallCol,
        { groundY: 0.16 }
      );

      if (!style.windows || bays < 1) return;
      const tx = dx / len;
      const tz = dz / len;
      const nx = outNormal[0];
      const nz = outNormal[2];
      const yaw = Math.atan2(-dz, dx);

      for (let b = 0; b < bays; b++) {
        const t = (b + 0.5) / bays;
        const wx = pStart[0] + dx * t;
        const wz = pStart[1] + dz * t;
        const winW = Math.min(2.1, (len / bays) * 0.56);
        const winH = Math.min(2.05, h * 0.62);
        const wy = y0 + h * 0.50;

        // Window surround frame, sill, and warm-lit glass pane proud of relief
        mbW.addBox(wx + nx * 0.09, wy, wz + nz * 0.09, winW + 0.28, winH + 0.26, 0.16, style.trimColor ?? C.canteraGold, { yaw });
        mbG.addBox(wx + nx * 0.14, wy, wz + nz * 0.14, winW, winH, 0.09, C.warmWindow, { yaw });
        // Mullions
        mbM.addBox(wx + nx * 0.19, wy, wz + nz * 0.19, 0.05, winH, 0.04, C.warmFrame, { yaw });
        mbM.addBox(wx + nx * 0.19, wy + winH * 0.15, wz + nz * 0.19, winW, 0.05, 0.04, C.warmFrame, { yaw });

        // Optional projecting balcony with wrought-iron balustrade
        if (style.balcony && (b % (style.balconyStep ?? 1) === 0)) {
          const balD = 0.82;
          const balW = winW + 0.56;
          const by = y0 + 0.14;
          const bcx = wx + nx * (balD * 0.5 + 0.04);
          const bcz = wz + nz * (balD * 0.5 + 0.04);
          mbW.addBox(bcx, by, bcz, balW, 0.16, balD, C.canteraGold, { yaw });
          // Balustrade top rail & vertical spindles
          const railX = wx + nx * (balD - 0.04);
          const railZ = wz + nz * (balD - 0.04);
          mbM.addBox(railX, by + 0.96, railZ, balW, 0.05, 0.06, C.wroughtIron, { yaw });
          const nPosts = 5;
          for (let k = 0; k < nPosts; k++) {
            const off = -balW * 0.44 + (balW * 0.88 * k) / (nPosts - 1);
            mbM.addCylinder(railX + tx * off, by + 0.08, railZ + tz * off, 0.022, 0.022, 0.88, 6, C.wroughtIron);
          }
        }
      }
    };

    // --- SOUTH (+Z) AV. PATRIA MAIN FACADE AT Z = +12.0m (X from -24.0 to +24.0) ---
    // Ground floor (Y = 0.16 .. 3.56m on Vol A/B, Y = 0.16 .. 3.36m on Vol C)
    // SPLIT CLEANLY around entrance_main [-7.35, -4.65] and entrance_secondary [6.75, 9.25]!
    buildFacadeStrip([-24.0, 12.0], [-11.0, 12.0], 0.16, 4.10, [0, 0, 1], 4, {
      color: C.canteraGold, trimColor: C.canteraLight, windows: true,
    });
    // Left of entrance_main: [-11.0, -7.35]
    buildFacadeStrip([-11.0, 12.0], [-7.35, 12.0], 0.16, 3.56, [0, 0, 1], 1, {
      color: C.canteraLight, trimColor: C.canteraGold, windows: true,
    });
    // Between entrance_main & Vol C: [-4.65, +3.0]
    buildFacadeStrip([-4.65, 12.0], [3.0, 12.0], 0.16, 3.56, [0, 0, 1], 2, {
      color: C.canteraLight, trimColor: C.canteraGold, windows: true,
    });
    // Above entrance_main doorway lintel: [-11.0, +3.0], Y = 3.56 .. 4.20 (zero polygon below 3.56!)
    buildFacadeStrip([-11.0, 12.0], [3.0, 12.0], 3.56, 4.20, [0, 0, 1], 0, {
      color: C.canteraGold, windows: false,
    });
    // Left of entrance_secondary: [3.0, 6.75]
    buildFacadeStrip([3.0, 12.0], [6.75, 12.0], 0.16, 3.36, [0, 0, 1], 1, {
      color: C.terracotta, trimColor: C.travertine, windows: true,
    });
    // Right of entrance_secondary: [9.25, 24.0]
    buildFacadeStrip([9.25, 12.0], [24.0, 12.0], 0.16, 3.36, [0, 0, 1], 5, {
      color: C.terracotta, trimColor: C.travertine, windows: true,
    });
    // Above entrance_secondary doorway lintel: [3.0, 24.0], Y = 3.36 .. 4.10 (zero polygon below 3.36!)
    buildFacadeStrip([3.0, 12.0], [24.0, 12.0], 3.36, 4.10, [0, 0, 1], 0, {
      color: C.travertine, windows: false,
    });

    // Upper stories on +Z (Z = +12.0m):
    // Vol A (SW Corner Patria & Rafael Sanzio Tower, X: -24..-11, Y: 4.10..19.20, 4 upper floors)
    for (let f = 0; f < 4; f++) {
      const yA = 4.10 + f * 3.75;
      buildFacadeStrip([-24.0, 12.0], [-11.0, 12.0], yA, yA + 3.75, [0, 0, 1], 4, {
        color: f % 2 === 0 ? C.plasterWarm : C.canteraLight,
        trimColor: C.canteraGold,
        windows: true,
        balcony: f >= 1,
        balconyStep: 2,
      });
    }
    // Vol B (South-Central Main Lobby Building, X: -11..+3, Y: 4.20..15.90, 3 upper floors + top arcade!)
    for (let f = 0; f < 3; f++) {
      const yB = 4.20 + f * 3.85;
      buildFacadeStrip([-11.0, 12.0], [3.0, 12.0], yB, yB + 3.85, [0, 0, 1], 4, {
        color: C.plasterSand,
        trimColor: C.canteraGold,
        windows: true,
        balcony: true,
        balconyStep: 1,
      });
    }
    // Vol C (SE Boutique & Residential Block, X: +3..+24, Y: 4.10..17.70, 4 upper floors)
    for (let f = 0; f < 4; f++) {
      const yC = 4.10 + f * 3.40;
      buildFacadeStrip([3.0, 12.0], [24.0, 12.0], yC, yC + 3.40, [0, 0, 1], 6, {
        color: f === 3 ? C.travertine : C.canteraRose,
        trimColor: C.travertine,
        windows: true,
        balcony: f % 2 === 1,
        balconyStep: 2,
      });
    }

    // --- WEST (-X) AV. RAFAEL SANZIO FACADE AT X = -24.0m (Z from -12.0 to +12.0) ---
    for (let f = 0; f < 5; f++) {
      const yW = 0.16 + f * 3.80;
      // Split SW tower (Z: -2..+12) and NW wing (Z: -12..-2)
      buildFacadeStrip([-24.0, -2.0], [-24.0, 12.0], yW, yW + 3.80, [-1, 0, 0], 4, {
        color: f === 0 ? C.canteraGold : C.plasterWarm,
        trimColor: C.canteraGold,
        windows: true,
        balcony: f >= 1 && f <= 3,
        balconyStep: 2,
      });
      if (f < 4) {
        buildFacadeStrip([-24.0, -12.0], [-24.0, -2.0], yW, yW + 3.80, [-1, 0, 0], 3, {
          color: f === 0 ? C.brick : C.plasterSand,
          trimColor: C.canteraLight,
          windows: true,
          balcony: f >= 1,
          balconyStep: 2,
        });
      }
    }

    // --- EAST (+X) STREET FACADE AT X = +24.0m (Z from +12.0 to -12.0) ---
    for (let f = 0; f < 5; f++) {
      const yE = 0.16 + f * 3.50;
      buildFacadeStrip([24.0, 12.0], [24.0, -2.0], yE, yE + 3.50, [1, 0, 0], 4, {
        color: f === 0 ? C.terracottaDark : C.canteraRose,
        trimColor: C.travertine,
        windows: true,
        balcony: f >= 1 && f <= 3,
        balconyStep: 2,
      });
      if (f < 4) {
        buildFacadeStrip([24.0, -2.0], [24.0, -12.0], yE, yE + 3.75, [1, 0, 0], 3, {
          color: C.concreteBoard,
          trimColor: C.canteraGold,
          windows: true,
          balcony: f === 2,
        });
      }
    }

    // --- NORTH (-Z) BOULEVARD FACADE AT Z = -12.0m (X from +24.0 to -24.0, 4 stories 15.36m) ---
    for (let f = 0; f < 4; f++) {
      const yN = 0.16 + f * 3.80;
      buildFacadeStrip([24.0, -12.0], [0.0, -12.0], yN, yN + 3.80, [0, 0, -1], 6, {
        color: f === 0 ? C.canteraGold : C.plasterWarm,
        trimColor: C.canteraGold,
        windows: true,
        balcony: f >= 1,
        balconyStep: 2,
      });
      buildFacadeStrip([0.0, -12.0], [-24.0, -12.0], yN, yN + 3.80, [0, 0, -1], 6, {
        color: f === 0 ? C.brick : C.plasterSand,
        trimColor: C.canteraLight,
        windows: true,
        balcony: f >= 1,
        balconyStep: 2,
      });
    }

    // --- INNER COURTYARD FACADES & STEPBACK WALLS + CLASSICAL CORNICE CROWNS ---
    // Seal inner courtyard walls (X in [-5.5, +4.0], Z in [-4.8, +4.2]) & height stepbacks
    for (let f = 0; f < 4; f++) {
      const yc = 0.16 + f * 3.80;
      buildFacadeStrip([-5.5, 4.2], [4.0, 4.2], yc, yc + 3.80, [0, 0, -1], 3, { color: C.plasterWarm, windows: true });
      buildFacadeStrip([4.0, -4.8], [-5.5, -4.8], yc, yc + 3.80, [0, 0, 1], 3, { color: C.plasterWarm, windows: true });
      buildFacadeStrip([-5.5, -4.8], [-5.5, 4.2], yc, yc + 3.80, [1, 0, 0], 2, { color: C.plasterSand, windows: true });
      buildFacadeStrip([4.0, 4.2], [4.0, -4.8], yc, yc + 3.80, [-1, 0, 0], 2, { color: C.plasterSand, windows: true });
    }
    // Courtyard garden floor + fountain at Y = 0.18m
    const mbCourt = pool(MAT_STONE, 4000);
    mbCourt.addBox(-0.75, 0.18, -0.3, 9.8, 0.08, 9.2, C.travertine, { skipBottom: true });
    mbCourt.addLathe(-0.75, 0.22, -0.3, [
      [1.35, 0.0], [1.42, 0.36], [1.22, 0.38], [1.18, 0.12], [0.35, 0.12], [0.24, 0.95], [0.68, 1.08], [0.05, 1.38],
    ], 18, C.canteraGold);

    // Stepback walls between taller corner towers & mid-block roofs + decorative portales & cornices
    mbCourt.addBox(-11.0, 17.5, 5.0, 0.45, 3.6, 14.0, C.canteraLight);
    mbCourt.addBox(-17.5, 17.3, -2.0, 13.0, 3.8, 0.45, C.canteraLight);
    mbCourt.addBox(3.0, 16.8, 5.0, 0.45, 2.2, 14.0, C.canteraRose);
    mbCourt.addBox(13.5, 16.5, -2.0, 21.0, 2.6, 0.45, C.canteraRose);

    // Sculpted SW Corner Rotunda Fluted Pilaster Drum at (-24.0, +12.0) corner
    mbCourt.addCylinder(-23.85, 0.16, 11.85, 1.15, 1.12, 19.2, 24, C.canteraGold, {
      flutes: 12,
      rings: 8,
      groundY: 0.16,
    });
    mbCourt.addLathe(-23.85, 19.36, 11.85, [
      [1.15, 0.0], [1.36, 0.28], [1.20, 0.55], [0.95, 1.15], [0.45, 1.62], [0.0, 1.85],
    ], 20, C.terracotta);

    // Rooftop classical perimeter cornices around the 4 building blocks
    mbCourt.addCorniceProfile(-17.5, 19.05, 5.0, 13.0, 0.42, null, C.canteraGold, { wrapRect: [13.0, 14.0], height: 0.42 });
    mbCourt.addCorniceProfile(-4.0, 15.70, 8.1, 14.0, 0.38, null, C.canteraGold, { wrapRect: [14.0, 7.8], height: 0.38 });
    mbCourt.addCorniceProfile(13.5, 17.55, 5.0, 21.0, 0.40, null, C.travertine, { wrapRect: [21.0, 14.0], height: 0.38 });
    mbCourt.addCorniceProfile(0.0, 15.25, -8.4, 48.0, 0.38, null, C.canteraGold, { wrapRect: [48.0, 7.2], height: 0.36 });
  }

  // =========================================================================
  // 7. azotea_waterproof_parapets — Satellite-accurate Guadalajara azoteas,
  //    coved elastomeric slabs, parapets, penthouses, tinacos, solar & HVAC
  // =========================================================================
  {
    const pool = partGroups.azotea_waterproof_parapets.pool;
    const mbRoof = pool(MAT_STONE, 22000);
    const mbEquip = pool(MAT_METAL, 14000);

    const addAzoteaDeck = (x0, x1, z0, z1, ySlab, parapetH, deckRgba) => {
      const w = x1 - x0;
      const d = z1 - z0;
      addReliefGrid(
        mbRoof,
        [x0, ySlab, z1],
        [w, 0, 0],
        [0, 0, -d],
        [0, 1, 0],
        clamp(Math.round(w * 1.8), 10, 48),
        clamp(Math.round(d * 1.8), 8, 28),
        (u, v) => {
          const edgeDist = Math.min(u, 1 - u, v, 1 - v);
          const cove = edgeDist < 0.06 ? (0.06 - edgeDist) * 0.8 : 0.0;
          const drain = -0.04 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
          const seam = Math.abs((u * 8) - Math.round(u * 8)) < 0.025 ? 0.008 : 0.0;
          return { d: cove + drain + seam, shade: 0.96 + 0.06 * Math.sin(Math.PI * u) };
        },
        deckRgba,
        { groundY: 0.16 }
      );

      // Perimeter masonry parapet walls + cantera coping stones
      const t = 0.28;
      const py = ySlab + parapetH * 0.5;
      mbRoof.addBox((x0 + x1) * 0.5, py, z1 - t * 0.5, w, parapetH, t, C.plasterWarm);
      mbRoof.addBox((x0 + x1) * 0.5, py, z0 + t * 0.5, w, parapetH, t, C.plasterWarm);
      mbRoof.addBox(x0 + t * 0.5, py, (z0 + z1) * 0.5, t, parapetH, d - 2 * t, C.plasterWarm);
      mbRoof.addBox(x1 - t * 0.5, py, (z0 + z1) * 0.5, t, parapetH, d - 2 * t, C.plasterWarm);
      const cy = ySlab + parapetH + 0.04;
      mbRoof.addBox((x0 + x1) * 0.5, cy, z1 - t * 0.5, w + 0.10, 0.08, t + 0.12, C.canteraGold);
      mbRoof.addBox((x0 + x1) * 0.5, cy, z0 + t * 0.5, w + 0.10, 0.08, t + 0.12, C.canteraGold);
      mbRoof.addBox(x0 + t * 0.5, cy, (z0 + z1) * 0.5, t + 0.12, 0.08, d, C.canteraGold);
      mbRoof.addBox(x1 - t * 0.5, cy, (z0 + z1) * 0.5, t + 0.12, 0.08, d, C.canteraGold);
    };

    // 4 main azotea decks + 2 flank bridge decks around central courtyard
    addAzoteaDeck(-24.0, -11.0, -2.0, 12.0, 19.20, 0.95, C.azoteaRed);     // Vol A SW Tower
    addAzoteaDeck(-11.0, 3.0, 4.2, 12.0, 15.90, 0.90, C.azoteaIvory);      // Vol B South Lobby
    addAzoteaDeck(3.0, 24.0, -2.0, 12.0, 17.70, 0.95, C.azoteaRed);        // Vol C SE Block
    addAzoteaDeck(-24.0, 24.0, -12.0, -4.8, 15.36, 0.90, C.azoteaRed);     // Vol D North Wing
    addAzoteaDeck(-24.0, -5.5, -4.8, -2.0, 15.36, 0.85, C.azoteaIvory);    // West courtyard bridge
    addAzoteaDeck(-11.0, -5.5, -2.0, 4.2, 15.90, 0.85, C.azoteaIvory);     // West courtyard flank roof
    addAzoteaDeck(4.0, 24.0, -4.8, -2.0, 15.36, 0.85, C.azoteaIvory);      // East courtyard bridge

    // Pitched terracotta barrel-tile accent pavilions on North & South stair bulkheads
    mbRoof.addBox(-17.5, 20.5, 3.0, 3.8, 2.5, 3.6, C.plasterWarm);
    mbRoof.addPitchedTileRoof(-17.5, 21.75, 3.0, 4.1, 1.05, 3.9, C.terracotta, { maxCourses: 14 });

    mbRoof.addBox(14.5, 19.0, 3.5, 4.2, 2.5, 3.8, C.travertine);
    mbRoof.addPitchedTileRoof(14.5, 20.25, 3.5, 4.5, 1.05, 4.1, C.terracotta, { maxCourses: 14 });

    mbRoof.addBox(0.0, 16.6, -8.5, 4.6, 2.4, 3.4, C.plasterSand);

    // Sculpted ribbed Rotoplas-style Tinacos on raised brick/steel pedestals
    const addTinaco = (tx, ty, tz, col) => {
      mbRoof.addBox(tx, ty + 0.35, tz, 1.25, 0.70, 1.25, C.brick);
      mbEquip.addLathe(tx, ty + 0.70, tz, [
        [0.0, 0.0], [0.56, 0.0], [0.60, 0.18], [0.57, 0.36], [0.61, 0.56],
        [0.57, 0.76], [0.61, 0.98], [0.56, 1.18], [0.46, 1.32], [0.22, 1.38], [0.22, 1.48], [0.0, 1.48],
      ], 16, col);
      mbEquip.addTube([[tx + 0.55, ty + 0.85, tz], [tx + 0.95, ty + 0.85, tz], [tx + 0.95, ty + 0.08, tz]], 0.025, 6, C.brass);
    };
    addTinaco(-20.5, 19.20, 7.5, C.tinacoBeige);
    addTinaco(-18.5, 19.20, 7.5, C.tinacoBlack);
    addTinaco(19.5, 17.70, 7.8, C.tinacoBeige);
    addTinaco(17.5, 17.70, 7.8, C.tinacoBeige);
    addTinaco(-14.0, 15.36, -8.2, C.tinacoBlack);
    addTinaco(12.5, 15.36, -8.2, C.tinacoBeige);

    // Rooftop HVAC chiller condensers with multi-blade axial fans & ductwork
    const addHvacUnit = (hx, hy, hz) => {
      mbEquip.addBox(hx, hy + 0.55, hz, 1.65, 1.05, 1.15, C.hvacGray);
      mbEquip.addRing(hx - 0.38, hy + 1.08, hz, 0.06, 0.36, 0.08, 14, C.wroughtIron);
      mbEquip.addRing(hx + 0.38, hy + 1.08, hz, 0.06, 0.36, 0.08, 14, C.wroughtIron);
      mbEquip.addTube([[hx + 0.82, hy + 0.72, hz], [hx + 1.65, hy + 0.72, hz], [hx + 1.65, hy + 0.12, hz]], 0.14, 8, C.hvacGray);
    };
    addHvacUnit(-14.5, 19.20, -0.2);
    addHvacUnit(-7.5, 15.90, 7.8);
    addHvacUnit(8.5, 17.70, 8.2);
    addHvacUnit(-6.5, 15.36, -8.6);
    addHvacUnit(17.5, 15.36, -8.6);

    // Warm dark-bronze evacuated-tube solar thermal water heaters (strict Zero-Blue!)
    const addSolarHeater = (sx, sy, sz) => {
      mbEquip.addCylinder(sx - 0.65, sy, sz - 0.55, 0.05, 0.05, 0.95, 8, C.hvacGray);
      mbEquip.addCylinder(sx + 0.65, sy, sz - 0.55, 0.05, 0.05, 0.95, 8, C.hvacGray);
      // Horizontal insulated tank via tube + 11 inclined collector tubes
      mbEquip.addTube([[sx - 0.92, sy + 1.02, sz - 0.55], [sx + 0.92, sy + 1.02, sz - 0.55]], 0.23, 14, C.tinacoBeige);
      for (let t = -5; t <= 5; t++) {
        mbEquip.addTube([
          [sx + t * 0.15, sy + 0.96, sz - 0.42],
          [sx + t * 0.15, sy + 0.18, sz + 0.75],
        ], 0.036, 8, C.solarBronze);
      }
    };
    addSolarHeater(-1.5, 15.90, 8.2);
    addSolarHeater(19.5, 17.70, 0.8);
    addSolarHeater(-19.0, 15.36, -8.4);
    addSolarHeater(7.0, 15.36, -8.4);

    // Rooftop timber pergola terrace over Vol B (X = -4.0, Z = 7.8)
    for (const px of [-5.8, -2.2]) {
      for (const pz of [6.2, 9.6]) {
        mbEquip.addBox(px, 17.15, pz, 0.18, 2.50, 0.18, C.parotaWood);
      }
    }
    for (let s = 0; s <= 8; s++) {
      mbEquip.addBox(-4.0, 18.45, 6.1 + s * 0.45, 4.1, 0.12, 0.10, C.parotaWood);
    }
  }

  // Register required child nodes + C179_Root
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

buildC179();
