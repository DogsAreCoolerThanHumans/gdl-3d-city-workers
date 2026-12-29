#!/usr/bin/env node
/**
 * Wave-9 Tier-S Builder: C182 — Megablock Col. Americana — Lopez Cotilla Cafes & Galleries
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 *
 * Pure deterministic geometry generator using scripts/gltf_builder.mjs.
 * Architectural character of Colonia Americana / Av. Lopez Cotilla:
 *   - 4-sided perimeter street roadway at Y = 0.000m (minY = 0.0000m) with Av. Lopez
 *     Cotilla protected ciclovia bike lane, rubber separator curbs & crosswalks
 *   - Continuous raised 0.160m concrete & quarry-tile banquetas, beveled curbs, 4 corner
 *     ADA wheelchair ramps with yellow tactile pads, 3 sloped cocheras, sidewalk cafe
 *     umbrella tables, and off-asphalt Ficus & Jacaranda canopy trees
 *   - TWO 100% OPEN walkable +Z portals at exact WORK_QUEUE coordinates:
 *       entrance_main:      (X = -6.0, Z = +12.0, clear 2.72m x 3.44m >= 2.4m x 3.2m)
 *       entrance_secondary: (X = +8.0, Z = +12.0, clear 2.52m x 3.24m >= 2.2m x 3.0m)
 *   - Furnished 5.2m..6.2m deep hollow ground-floor foyers (Porfirian Contemporary Art
 *     Gallery foyer & Tapatio Specialty Coffee Roastery / Bookshop foyer)
 *   - 4 distinct Col. Americana multi-story architectural buildings (SW Art-Deco corner
 *     apartment house, Porfirian Gallery Casona, Diaz-Morales Regionalist Roastery Villa,
 *     North French-Eclectic balcony townhouse wing) around a sculpture patio courtyard
 *   - Satellite-accurate waterproofed azoteas, parapets, tinacos, solar thermal & rooftop pergola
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
  return (matIdx, reserveVerts = 3000) => {
    let mb = map.get(matIdx);
    if (!mb || mb.vertexCount + reserveVerts > 54000) {
      mb = grp.addPrimitive(matIdx);
      map.set(matIdx, mb);
    }
    return mb;
  };
}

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
      const pnx = dpy * (opts.flipNormals ? -1 : 1);
      const pny = -doff * (opts.flipNormals ? -1 : 1);
      const [unr, uny] = norm3(pnx, pny, 0);
      const lM = Math.hypot(mx, mz) || 1;
      const unx = unr * (mx / lM);
      const unz = unr * (mz / lM);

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

function buildC182() {
  const entry = loadEntry("C182");
  const scene = new GltfSceneBuilder("C182_Megablock_Americana_Lopez_Cotilla");

  // Warm Zero-Blue PBR Materials
  const MAT_MASONRY = scene.addMaterial("Americana_Cantera_Ochre_Stucco", {
    roughnessFactor: 0.83,
    metallicFactor: 0.03,
  });
  const MAT_STREET = scene.addMaterial("LopezCotilla_Asphalt_Ciclovia", {
    roughnessFactor: 0.89,
    metallicFactor: 0.02,
  });
  const MAT_IRON_BRONZE = scene.addMaterial("Porfirian_WroughtIron_Copper", {
    roughnessFactor: 0.34,
    metallicFactor: 0.80,
  });
  const MAT_GLASS_WARM = scene.addMaterial("Gallery_Cafe_Warm_Glazing", {
    roughnessFactor: 0.20,
    metallicFactor: 0.12,
    emissiveFactor: [0.24, 0.14, 0.05],
  });
  const MAT_EMISSIVE = scene.addMaterial("Warm_OLED_Gallery_Lights", {
    roughnessFactor: 0.18,
    metallicFactor: 0.05,
    emissiveFactor: [0.96, 0.65, 0.25],
  });
  const MAT_BOTANICAL = scene.addMaterial("Americana_Ficus_Jacaranda_Umbrellas", {
    roughnessFactor: 0.81,
    metallicFactor: 0.02,
  });

  // Strict Zero-Blue Colonia Americana Palette
  const C = {
    asphalt: hexToLinear("#23201D"),
    asphaltSide: hexToLinear("#2B2723"),
    cicloviaOlive: hexToLinear("#2F5A3E"),
    stripeWhite: hexToLinear("#EFE6D5"),
    stripeAmber: hexToLinear("#E59B26"),
    tactileYellow: hexToLinear("#E8AC18"),
    banqueta: hexToLinear("#CBBCAE"),
    banquetaTile: hexToLinear("#BFA792"),
    curb: hexToLinear("#B5A695"),
    canteraCream: hexToLinear("#E8D6B9"),
    canteraGold: hexToLinear("#D6AF7A"),
    porfirianRose: hexToLinear("#C88A6B"),
    barraganOchre: hexToLinear("#D89442"),
    barraganTerracotta: hexToLinear("#B84F32"),
    artDecoIvory: hexToLinear("#EAE0CE"),
    brick: hexToLinear("#9D472D"),
    pastaTileA: hexToLinear("#DFC9A6"),
    pastaTileB: hexToLinear("#9F4A30"),
    parotaWood: hexToLinear("#683D22"),
    walnutDark: hexToLinear("#452716"),
    leatherCognac: hexToLinear("#8E4B24"),
    copperRoaster: hexToLinear("#C86D3B"),
    wroughtIron: hexToLinear("#1D1A17"),
    brass: hexToLinear("#CB9946"),
    canvasUmbrella: hexToLinear("#C95B34"),
    canvasCream: hexToLinear("#EADBC4"),
    warmWindow: hexToLinear("#F6BE6A"),
    warmFrame: hexToLinear("#382C23"),
    oledGlow: hexToLinear("#FFD286"),
    azoteaRed: hexToLinear("#9E422B"),
    azoteaIvory: hexToLinear("#DDD0BE"),
    tinacoBeige: hexToLinear("#D6C2A3"),
    tinacoBlack: hexToLinear("#201D1A"),
    solarBronze: hexToLinear("#2C241D"),
    hvacGray: hexToLinear("#B3A89B"),
    trunk: hexToLinear("#4A3222"),
    ficusGreen: hexToLinear("#356636"),
    jacarandaWarm: hexToLinear("#B65A75"),
    tabachinOrange: hexToLinear("#DA5627"),
  };

  const partGroups = {};
  for (const partName of entry.requiredParts) {
    const grp = scene.createMeshGroup(partName);
    partGroups[partName] = { grp, pool: makePrimPool(grp) };
  }

  // =========================================================================
  // 1. street_asphalt_markings — 4-sided perimeter streets at Y = 0.000m +
  //    Av. Lopez Cotilla Protected Ciclovia bike lane & warm rubber curbs!
  //    Outer banqueta curb: X in [-28.4, +28.4], Z in [-15.4, +16.4]
  //    Outer street bounds: X in [-34.8, +34.8], Z in [-21.0, +25.8]
  // =========================================================================
  {
    const pool = partGroups.street_asphalt_markings.pool;
    const mbRoad = pool(MAT_STREET, 22000);
    const mbMark = pool(MAT_MASONRY, 6000);
    const mbIron = pool(MAT_IRON_BRONZE, 6000);
    const mbGlow = pool(MAT_EMISSIVE, 2000);

    // South (+Z) Av. Lopez Cotilla Roadway + Protected Ciclovia (Z = 16.4 .. 25.8, X = -34.8 .. +34.8)
    addReliefGrid(
      mbRoad,
      [-34.8, 0.0, 25.8],
      [69.6, 0.0, 0.0],
      [0.0, 0.0, -9.4],
      [0, 1, 0],
      140,
      26,
      (u, v) => {
        // Protected ciclovia lane occupies Z = 16.6..18.7 -> v in [0.75..0.98]
        const isBike = v > 0.75 && v < 0.98;
        const crown = isBike ? 0.008 : 0.016 * Math.sin(Math.PI * (v / 0.75));
        const grain = 0.002 * Math.sin(u * 96) * Math.cos(v * 58);
        return { d: Math.max(0.0, crown + grain), shade: isBike ? 1.02 : 0.95 };
      },
      C.asphalt,
      {
        clampMinY: 0.0,
        aoStrength: 0.16,
        colorFn: (_u, v) => (v > 0.75 && v < 0.98 ? C.cicloviaOlive : C.asphalt),
      }
    );

    // North (-Z) Cross-Boulevard Roadway (Z = -21.0 .. -15.4, X = -34.8 .. +34.8)
    addReliefGrid(
      mbRoad,
      [-34.8, 0.0, -15.4],
      [69.6, 0.0, 0.0],
      [0.0, 0.0, -5.6],
      [0, 1, 0],
      112,
      14,
      (u, v) => ({ d: Math.max(0.0, 0.014 * Math.sin(Math.PI * v) + 0.002 * Math.sin(u * 80)), shade: 0.95 }),
      C.asphalt,
      { clampMinY: 0.0, aoStrength: 0.16 }
    );

    // West (-X) & East (+X) Tree-Lined Side Streets (Z = -15.4 .. +16.4)
    addReliefGrid(
      mbRoad,
      [-34.8, 0.0, 16.4],
      [6.4, 0.0, 0.0],
      [0.0, 0.0, -31.8],
      [0, 1, 0],
      16,
      70,
      (u) => ({ d: Math.max(0.0, 0.015 * Math.sin(Math.PI * u)), shade: 0.96 }),
      C.asphaltSide,
      { clampMinY: 0.0, aoStrength: 0.16 }
    );
    addReliefGrid(
      mbRoad,
      [28.4, 0.0, 16.4],
      [6.4, 0.0, 0.0],
      [0.0, 0.0, -31.8],
      [0, 1, 0],
      16,
      70,
      (u) => ({ d: Math.max(0.0, 0.015 * Math.sin(Math.PI * u)), shade: 0.96 }),
      C.asphaltSide,
      { clampMinY: 0.0, aoStrength: 0.16 }
    );

    // Ciclovia amber/black separator blocks ("quesadillas"), bike lane stripes & zebra crosswalks
    for (let x = -25.0; x <= 25.0; x += 2.4) {
      mbMark.addBox(x, 0.035, 18.75, 0.85, 0.07, 0.18, C.stripeAmber, { skipBottom: true });
      mbMark.addBox(x, 0.012, 18.52, 2.35, 0.016, 0.10, C.stripeWhite, { skipBottom: true });
    }
    for (let x = -24.0; x <= 24.0; x += 4.0) {
      mbMark.addBox(x, 0.012, 22.2, 1.9, 0.016, 0.15, C.stripeWhite, { skipBottom: true });
    }
    // 4-Corner Pedestrian Zebra Crosswalks
    for (const cx of [-27.0, 27.0]) {
      for (let i = 0; i < 7; i++) {
        mbMark.addBox(cx, 0.013, 19.2 + i * 0.88, 2.7, 0.018, 0.44, C.stripeWhite, { skipBottom: true });
      }
      for (let i = 0; i < 5; i++) {
        mbMark.addBox(cx, 0.013, -20.4 + i * 0.95, 2.7, 0.018, 0.44, C.stripeWhite, { skipBottom: true });
      }
    }
    for (const cz of [15.0, -14.0]) {
      for (let i = 0; i < 5; i++) {
        mbMark.addBox(-33.8 + i * 1.15, 0.013, cz, 0.52, 0.018, 2.6, C.stripeWhite, { skipBottom: true });
        mbMark.addBox(29.2 + i * 1.15, 0.013, cz, 0.52, 0.018, 2.6, C.stripeWhite, { skipBottom: true });
      }
    }

    // Cast-iron gutter grates & tall heritage gooseneck avenue streetlamps
    for (const lx of [-20.0, -1.0, 16.0]) {
      mbIron.addBox(lx, 0.01, 16.65, 0.90, 0.02, 0.44, C.wroughtIron, { skipBottom: true });
      mbIron.addLathe(lx + 1.5, 0.16, 16.05, [
        [0.19, 0.0], [0.16, 0.32], [0.09, 1.10], [0.068, 5.4], [0.055, 5.7],
      ], 12, C.wroughtIron);
      mbIron.addTube([[lx + 1.5, 5.5, 16.05], [lx + 1.5, 6.0, 16.9], [lx + 1.5, 5.85, 17.8]], 0.038, 8, C.wroughtIron);
      mbGlow.addLathe(lx + 1.5, 5.55, 17.8, [[0.04, 0], [0.22, 0.18], [0.16, 0.32], [0.04, 0.36]], 10, C.oledGlow);
    }
  }

  // =========================================================================
  // 2. banqueta_016m_ramps — Continuous raised 0.160m concrete & quarry-tile
  //    banquetas, 4 corner ADA wheelchair ramps + yellow tactile pads, 3 cocheras,
  //    sidewalk cafe umbrella tables, MiBici bike dock & lush Ficus/Jacaranda trees!
  //    Building footprint: X in [-24.5, +24.5], Z in [-12.0, +12.0]
  //    Banqueta outer curb: X in [-28.4, +28.4], Z in [-15.4, +16.4]
  // =========================================================================
  {
    const pool = partGroups.banqueta_016m_ramps.pool;
    const mbWalk = pool(MAT_MASONRY, 26000);
    const mbIron = pool(MAT_IRON_BRONZE, 10000);
    const mbTrees = pool(MAT_BOTANICAL, 18000);
    const mbGlow = pool(MAT_EMISSIVE, 3000);

    const sidewalkHeight = (x, z) => {
      let y = 0.160;
      const corners = [
        [-28.4, 16.4],
        [28.4, 16.4],
        [-28.4, -15.4],
        [28.4, -15.4],
      ];
      for (const [cx, cz] of corners) {
        const d = Math.max(Math.abs(x - cx), Math.abs(z - cz));
        if (d < 2.4) {
          const t = clamp(d / 2.4, 0.0, 1.0);
          y = Math.min(y, 0.008 + 0.152 * (t * t * (3 - 2 * t)));
        }
      }
      // 3 Sloped Vehicular Cocheras (clear of X=-6 and X=+8 entrances!)
      // +Z Cochera at X = -18.5
      if (Math.abs(x - (-18.5)) < 2.1 && z > 13.0) {
        const wx = 1.0 - clamp((Math.abs(x - (-18.5)) - 1.3) / 0.8, 0.0, 1.0);
        const tz = clamp((z - 13.2) / 3.2, 0.0, 1.0);
        y -= wx * 0.150 * tz;
      }
      // -X Cochera at Z = -4.5
      if (Math.abs(z - (-4.5)) < 2.1 && x < -25.2) {
        const wz = 1.0 - clamp((Math.abs(z - (-4.5)) - 1.3) / 0.8, 0.0, 1.0);
        const tx = clamp((-25.2 - x) / 3.2, 0.0, 1.0);
        y -= wz * 0.150 * tx;
      }
      // +X Cochera at Z = +3.5
      if (Math.abs(z - 3.5) < 2.1 && x > 25.2) {
        const wz = 1.0 - clamp((Math.abs(z - 3.5) - 1.3) / 0.8, 0.0, 1.0);
        const tx = clamp((x - 25.2) / 3.2, 0.0, 1.0);
        y -= wz * 0.150 * tx;
      }
      const gx = Math.abs((x * 0.9) - Math.round(x * 0.9)) < 0.024 ? -0.003 : 0.0;
      const gz = Math.abs((z * 0.9) - Math.round(z * 0.9)) < 0.024 ? -0.003 : 0.0;
      return clamp(y + gx + gz, 0.006, 0.162);
    };

    // +Z Lopez Cotilla Promenade Banqueta (4.4m wide! Z in [12.0, 16.4], X in [-28.4, +28.4])
    addReliefGrid(
      mbWalk,
      [-28.4, 0.0, 16.4],
      [56.8, 0.0, 0.0],
      [0.0, 0.0, -4.4],
      [0, 1, 0],
      142,
      15,
      (u, v) => {
        const x = -28.4 + u * 56.8;
        const z = 16.4 - v * 4.4;
        const h = sidewalkHeight(x, z);
        return { d: h, shade: h < 0.14 ? 0.92 : 1.0 };
      },
      C.banqueta,
      {
        clampMinY: 0.0,
        aoStrength: 0.22,
        colorFn: (_u, v) => (v > 0.30 && v < 0.72 ? C.banquetaTile : C.banqueta),
      }
    );

    // -Z North Banqueta (Z in [-15.4, -12.0], X in [-28.4, +28.4])
    addReliefGrid(
      mbWalk,
      [-28.4, 0.0, -12.0],
      [56.8, 0.0, 0.0],
      [0.0, 0.0, -3.4],
      [0, 1, 0],
      120,
      11,
      (u, v) => ({ d: sidewalkHeight(-28.4 + u * 56.8, -12.0 - v * 3.4), shade: 0.98 }),
      C.banqueta,
      { clampMinY: 0.0, aoStrength: 0.22 }
    );

    // -X & +X Side Banquetas (Z in [-12.0, +12.0])
    addReliefGrid(
      mbWalk,
      [-28.4, 0.0, 12.0],
      [3.9, 0.0, 0.0],
      [0.0, 0.0, -24.0],
      [0, 1, 0],
      12,
      64,
      (u, v) => ({ d: sidewalkHeight(-28.4 + u * 3.9, 12.0 - v * 24.0), shade: 0.98 }),
      C.banqueta,
      { clampMinY: 0.0, aoStrength: 0.22 }
    );
    addReliefGrid(
      mbWalk,
      [24.5, 0.0, 12.0],
      [3.9, 0.0, 0.0],
      [0.0, 0.0, -24.0],
      [0, 1, 0],
      12,
      64,
      (u, v) => ({ d: sidewalkHeight(24.5 + u * 3.9, 12.0 - v * 24.0), shade: 0.98 }),
      C.banqueta,
      { clampMinY: 0.0, aoStrength: 0.22 }
    );

    // Continuous beveled Machuelo concrete curb skirt down to Y = 0.000
    addExtrudedProfilePath(
      mbWalk,
      [[-28.4, 16.4], [28.4, 16.4], [28.4, -15.4], [-28.4, -15.4]],
      [[-0.22, 0.160], [-0.04, 0.162], [0.03, 0.135], [0.07, 0.000]],
      true,
      C.curb,
      { outSign: -1.0 }
    );

    // 4 Corner Yellow ADA Tactile Warning Dome Pads & Cast-Iron Bollards
    for (const [px, pz] of [[-27.3, 15.3], [27.3, 15.3], [-27.3, -14.3], [27.3, -14.3]]) {
      const py = sidewalkHeight(px, pz) + 0.006;
      mbWalk.addBox(px, py, pz, 1.15, 0.016, 1.15, C.tactileYellow, { skipBottom: true });
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          mbWalk.addCylinder(px + dx * 0.20, py + 0.008, pz + dz * 0.20, 0.042, 0.028, 0.014, 6, C.tactileYellow, { capBottom: false });
        }
      }
      const sx = px < 0 ? 1.1 : -1.1;
      const sz = pz > 0 ? -1.1 : 1.1;
      mbIron.addLathe(px + sx, 0.16, pz, [[0.11, 0], [0.09, 0.14], [0.075, 0.80], [0.0, 0.90]], 10, C.wroughtIron);
      mbIron.addLathe(px, 0.16, pz + sz, [[0.11, 0], [0.09, 0.14], [0.075, 0.80], [0.0, 0.90]], 10, C.wroughtIron);
    }

    // Col. Americana Sidewalk Cafe Bistro Tables & Terracotta Canvas Umbrellas (strictly clear of X=-6 and X=+8!)
    for (const [tx, tz, uCol] of [[0.5, 13.5, C.canvasUmbrella], [13.2, 13.5, C.canvasCream], [17.2, 13.5, C.canvasUmbrella]]) {
      mbIron.addCylinder(tx, 0.16, tz, 0.22, 0.04, 0.74, 10, C.wroughtIron);
      mbWalk.addCylinder(tx, 0.90, tz, 0.44, 0.44, 0.04, 14, C.canteraCream);
      mbIron.addCylinder(tx, 0.94, tz, 0.025, 0.025, 1.52, 8, C.wroughtIron);
      mbTrees.addLathe(tx, 2.30, tz, [[1.15, 0.0], [0.85, 0.22], [0.05, 0.36]], 10, uCol);
      for (const s of [-0.58, 0.58]) {
        mbIron.addBox(tx + s, 0.54, tz, 0.38, 0.04, 0.38, C.parotaWood);
        mbIron.addCylinder(tx + s, 0.16, tz, 0.14, 0.04, 0.38, 8, C.wroughtIron);
      }
    }

    // Off-Asphalt Recessed Sidewalk Tree Wells & Lush Ficus / Jacaranda Canopy Trees
    const treePlacements = [
      [-12.6, 15.0, C.jacarandaWarm, 7.6, 105],
      [-1.8, 15.0, C.ficusGreen, 7.8, 205],
      [4.2, 15.0, C.jacarandaWarm, 7.5, 305],
      [15.2, 15.0, C.ficusGreen, 8.0, 405],
      [22.4, 15.0, C.tabachinOrange, 7.2, 505],
      [-26.8, 6.8, C.ficusGreen, 7.4, 605],
      [-26.8, -9.5, C.jacarandaWarm, 7.2, 705],
      [26.8, -7.8, C.ficusGreen, 7.4, 805],
      [-13.5, -13.9, C.ficusGreen, 7.0, 905],
      [12.5, -13.9, C.jacarandaWarm, 7.2, 1005],
    ];
    for (const [tx, tz, folCol, th, seed] of treePlacements) {
      mbWalk.addRing(tx, 0.16, tz, 0.56, 0.78, 0.15, 12, C.canteraGold);
      mbIron.addRing(tx, 0.168, tz, 0.24, 0.55, 0.02, 12, C.wroughtIron);
      mbTrees.addTreeCluster(tx, 0.16, tz, 1, 0.5, th, C.trunk, folCol, {
        seed,
        trunkSegs: 8,
        canopyLatSegs: 6,
        canopyLonSegs: 9,
        groundY: 0.16,
      });
    }

    // Porfirian ornate pedestrian faroles along Av. Lopez Cotilla
    for (const fx of [-9.5, 2.2, 11.2, 20.2]) {
      mbIron.addLathe(fx, 0.16, 15.3, [[0.17, 0], [0.13, 0.34], [0.07, 1.25], [0.055, 3.35], [0.14, 3.48]], 10, C.wroughtIron);
      mbGlow.addLathe(fx, 3.48, 15.3, [[0.08, 0], [0.21, 0.22], [0.17, 0.52], [0.03, 0.64]], 10, C.oledGlow);
    }
  }

  // =========================================================================
  // 3. entrance_main — Porfirian Contemporary Art Gallery Portal
  //    Exact (localX: -6.0, localZ: +12.0, side: "+Z")
  //    100% OPEN unobstructed doorway: X in [-7.36, -4.64] (2.72m >= 2.4m),
  //    Y in [0.16, 3.60] (3.44m >= 3.2m). ZERO blocking polygons!
  // =========================================================================
  {
    const pool = partGroups.entrance_main.pool;
    const mbStone = pool(MAT_MASONRY, 12000);
    const mbIron = pool(MAT_IRON_BRONZE, 8000);
    const mbGlow = pool(MAT_EMISSIVE, 3000);

    const cx = -6.0;
    const cz = 12.0;

    // Porfirian Paired Fluted Cantera Columns & Carved Pilasters outside [-7.36, -4.64]
    for (const side of [-1, 1]) {
      const px = cx + side * 1.66;
      mbStone.addBox(px, 0.42, cz + 0.24, 0.56, 0.52, 0.72, C.canteraGold);
      mbStone.addCylinder(px + side * 0.08, 0.68, cz + 0.36, 0.19, 0.165, 2.82, 16, C.canteraCream, {
        flutes: 12,
        rings: 6,
        groundY: 0.16,
      });
      mbStone.addLathe(px + side * 0.08, 3.50, cz + 0.36, [
        [0.16, 0.0], [0.23, 0.09], [0.27, 0.22], [0.02, 0.26],
      ], 14, C.canteraGold);
      mbStone.addBox(cx + side * 1.45, 1.88, cz + 0.06, 0.16, 3.44, 0.46, C.canteraGold);

      // Ornate Porfirian wrought-iron bracket lanterns
      mbIron.addTube([[px + side * 0.24, 2.22, cz + 0.48], [px + side * 0.24, 2.40, cz + 0.72]], 0.026, 8, C.wroughtIron);
      mbGlow.addLathe(px + side * 0.24, 2.40, cz + 0.72, [[0.06, 0], [0.14, 0.16], [0.11, 0.34], [0.02, 0.40]], 10, C.oledGlow);
    }

    // Carved French-Porfirian Arch & Pediment Crown STRICTLY ABOVE Y = 3.60m
    mbStone.addArch(cx, 3.60, cz + 0.18, 3.92, 1.58, 0.58, 0.38, 22, C.canteraGold, {
      spandrel: true,
      keystone: true,
      groundY: 0.16,
    });
    mbStone.addCorniceProfile(cx, 5.15, cz + 0.30, 4.45, 0.48, null, C.canteraCream, { height: 0.44 });

    // Wrought-iron & smoked-bronze Art Gallery marquee canopy at Y = 3.66..3.94m
    mbIron.addBox(cx, 3.80, cz + 0.80, 3.95, 0.14, 1.45, C.wroughtIron);
    for (const side of [-1, 1]) {
      mbIron.addTube([[cx + side * 1.74, 3.86, cz + 1.42], [cx + side * 1.74, 4.92, cz + 0.30]], 0.024, 8, C.brass);
    }
    for (let lx = -1.2; lx <= 1.21; lx += 0.6) {
      mbGlow.addCylinder(cx + lx, 3.66, cz + 0.85, 0.08, 0.08, 0.03, 10, C.oledGlow);
    }

    // Tall Porfirian carved walnut & brass double gallery doors swung 90 deg OPEN inward at X = -7.30, -4.70
    for (const side of [-1, 1]) {
      const dx = cx + side * 1.30;
      mbIron.addBox(dx, 1.82, cz - 0.70, 0.07, 3.24, 1.24, C.walnutDark);
      mbIron.addBox(dx - side * 0.045, 1.65, cz - 1.08, 0.03, 0.78, 0.04, C.brass);
      for (let py = 0.65; py <= 2.85; py += 0.72) {
        mbIron.addBox(dx - side * 0.04, py, cz - 0.70, 0.02, 0.52, 0.88, C.brass);
      }
    }
  }

  // =========================================================================
  // 4. entrance_secondary — Tapatio Regionalist Coffee Roastery & Bookshop Portal
  //    Exact (localX: +8.0, localZ: +12.0, side: "+Z")
  //    100% OPEN unobstructed doorway: X in [6.74, 9.26] (2.52m >= 2.2m),
  //    Y in [0.16, 3.40] (3.24m >= 3.0m). ZERO blocking polygons!
  // =========================================================================
  {
    const pool = partGroups.entrance_secondary.pool;
    const mbStone = pool(MAT_MASONRY, 10000);
    const mbIron = pool(MAT_IRON_BRONZE, 8000);
    const mbGlow = pool(MAT_EMISSIVE, 3000);

    const cx = 8.0;
    const cz = 12.0;

    // Barragan/Diaz-Morales Ochre & Terracotta Stepped Portal Frame outside [6.74, 9.26]
    for (const side of [-1, 1]) {
      const px = cx + side * 1.54;
      mbStone.addBox(px, 1.78, cz + 0.20, 0.48, 3.24, 0.52, C.barraganTerracotta);
      mbStone.addBox(cx + side * 1.34, 1.78, cz + 0.08, 0.14, 3.24, 0.40, C.canteraGold);

      // Sculpted clay macetones flanking roastery doorway at X = 5.95, 10.05
      mbStone.addLathe(cx + side * 2.05, 0.16, cz + 0.54, [
        [0.20, 0.0], [0.24, 0.10], [0.18, 0.20], [0.32, 0.50], [0.28, 0.68], [0.20, 0.68],
      ], 14, C.barraganTerracotta);
      mbGlow.addSphere(px + side * 0.18, 2.35, cz + 0.54, 0.10, 0.15, 0.10, 8, 10, C.oledGlow);
    }

    // Celosia lattice transom & lintel beam STRICTLY ABOVE Y = 3.40m
    mbStone.addBox(cx, 3.66, cz + 0.18, 3.64, 0.52, 0.48, C.barraganOchre);
    mbStone.addArch(cx, 3.40, cz + 0.14, 3.52, 1.32, 0.46, 0.34, 18, C.barraganTerracotta, {
      spandrel: true,
      keystone: true,
      groundY: 0.16,
    });

    // Parota-wood & blackened-steel cantilevered roastery canopy at Y = 3.46..3.72m
    mbIron.addBox(cx, 3.58, cz + 0.72, 3.52, 0.13, 1.26, C.wroughtIron);
    for (let s = -6; s <= 6; s++) {
      mbIron.addBox(cx + s * 0.25, 3.49, cz + 0.74, 0.11, 0.05, 1.12, C.parotaWood);
    }
    for (let lx = -0.9; lx <= 0.91; lx += 0.6) {
      mbGlow.addCylinder(cx + lx, 3.45, cz + 0.76, 0.07, 0.07, 0.025, 10, C.oledGlow);
    }

    // Swung-open inward steel-framed parota doors folded flat against X = 6.81 and X = 9.19
    for (const side of [-1, 1]) {
      const dx = cx + side * 1.19;
      mbIron.addBox(dx, 1.72, cz - 0.62, 0.06, 3.04, 1.12, C.parotaWood);
      mbIron.addBox(dx - side * 0.04, 1.60, cz - 0.96, 0.025, 0.64, 0.035, C.copperRoaster);
    }
  }

  // =========================================================================
  // 5. hollow_foyer_ground — TWO furnished Col. Americana walkable ground-floor foyers:
  //    Foyer 1 (X = -6.0): Contemporary Art Gallery Casona Hall (X in [-10.5, -1.5], Z in [5.8, 12.0], depth 6.2m > 5.5m)
  //    Foyer 2 (X = +8.0): Specialty Coffee Roastery & Bookshop (X in [4.3, 11.7], Z in [6.8, 12.0], depth 5.2m > 4.5m)
  // =========================================================================
  {
    const pool = partGroups.hollow_foyer_ground.pool;
    const mbRoom = pool(MAT_MASONRY, 22000);
    const mbObj = pool(MAT_IRON_BRONZE, 14000);
    const mbGlow = pool(MAT_EMISSIVE, 4000);

    // --- FOYER 1: Porfirian Contemporary Art Gallery Hall (depth 6.2m > 5.5m!) ---
    // Patterned Porfirian mosaico de pasta floor at Y = 0.160m (flush with +Z banqueta!)
    addReliefGrid(
      mbRoom,
      [-10.5, 0.160, 12.0],
      [9.0, 0.0, 0.0],
      [0.0, 0.0, -6.2],
      [0, 1, 0],
      34,
      24,
      (u, v) => {
        const checker = (Math.floor(u * 12) + Math.floor(v * 8)) % 2 === 0;
        return { d: checker ? 0.002 : 0.0, shade: checker ? 1.03 : 0.92 };
      },
      C.pastaTileA,
      {
        groundY: 0.16,
        aoStrength: 0.14,
        colorFn: (u, v) => ((Math.floor(u * 12) + Math.floor(v * 8)) % 2 === 0 ? C.pastaTileA : C.pastaTileB),
      }
    );
    // Coffered Catalan-vaulted gallery ceiling at Y = 4.10m
    addReliefGrid(
      mbRoom,
      [-10.5, 4.10, 5.8],
      [9.0, 0.0, 0.0],
      [0.0, 0.0, 6.2],
      [0, -1, 0],
      32,
      22,
      (u) => ({ d: -0.22 * Math.abs(Math.sin(u * Math.PI * 3)), shade: 0.98 }),
      C.canteraCream,
      { groundY: 0.16, aoStrength: 0.08 }
    );
    // Gallery walls (left X=-10.5, right X=-1.5, rear Z=5.8)
    addReliefGrid(mbRoom, [-10.5, 0.16, 12.0], [0, 0, -6.2], [0, 3.96, 0], [1, 0, 0], 22, 14,
      (u) => ({ d: 0.02 * Math.sin(u * Math.PI * 8), shade: 0.99 }), C.artDecoIvory, { groundY: 0.16 });
    addReliefGrid(mbRoom, [-1.5, 0.16, 5.8], [0, 0, 6.2], [0, 3.96, 0], [-1, 0, 0], 22, 14,
      (u) => ({ d: 0.02 * Math.sin(u * Math.PI * 8), shade: 0.99 }), C.artDecoIvory, { groundY: 0.16 });
    addReliefGrid(mbRoom, [-10.5, 0.16, 5.8], [9.0, 0, 0], [0, 3.96, 0], [0, 0, 1], 28, 14,
      (u) => ({ d: 0.025 * Math.cos(u * Math.PI * 12), shade: 0.98 }), C.canteraCream, { groundY: 0.16 });

    // Gallery off-axis bronze sculpture pedestals, curator desk, benches & warm backlit art canvases
    // (Center walking corridor X in [-7.4, -4.6], Z in [6.25, 12.0] is 100% CLEAR -> > 5.7m clear depth!)
    for (const [sx, sz] of [[-9.2, 9.6], [-2.8, 9.6], [-9.2, 7.4]]) {
      mbRoom.addBox(sx, 0.62, sz, 0.68, 0.92, 0.68, C.canteraCream);
      mbObj.addLathe(sx, 1.08, sz, [[0.14, 0], [0.08, 0.18], [0.22, 0.42], [0.10, 0.66], [0.0, 0.75]], 14, C.copperRoaster);
    }
    mbObj.addBox(-2.6, 0.66, 7.5, 1.05, 1.00, 2.10, C.walnutDark);
    mbGlow.addBox(-6.0, 2.25, 5.90, 3.10, 1.55, 0.07, C.oledGlow);
    mbGlow.addBox(-10.42, 2.20, 8.8, 0.06, 1.35, 2.20, C.oledGlow);
    for (const lz of [10.0, 7.6]) {
      mbObj.addRing(-6.0, 3.78, lz, 0.62, 0.72, 0.08, 20, C.brass);
      mbGlow.addRing(-6.0, 3.72, lz, 0.63, 0.71, 0.05, 20, C.oledGlow);
    }

    // --- FOYER 2: Specialty Coffee Roastery & Bookshop (depth 5.2m > 4.5m!) ---
    addReliefGrid(
      mbRoom,
      [4.3, 0.160, 12.0],
      [7.4, 0.0, 0.0],
      [0.0, 0.0, -5.2],
      [0, 1, 0],
      26,
      20,
      (u, v) => ({ d: ((Math.floor(u * 10) + Math.floor(v * 7)) % 2 === 0) ? 0.002 : 0.0, shade: 0.98 }),
      C.parotaWood,
      { groundY: 0.16, aoStrength: 0.15 }
    );
    addReliefGrid(
      mbRoom,
      [4.3, 3.92, 6.8],
      [7.4, 0.0, 0.0],
      [0.0, 0.0, 5.2],
      [0, -1, 0],
      26,
      18,
      (u) => ({ d: Math.sin(u * Math.PI * 18) > 0.25 ? 0.07 : 0.0, shade: 0.96 }),
      C.walnutDark,
      { groundY: 0.16, aoStrength: 0.08 }
    );
    addReliefGrid(mbRoom, [4.3, 0.16, 12.0], [0, 0, -5.2], [0, 3.78, 0], [1, 0, 0], 18, 12,
      (u) => ({ d: 0.02 * Math.sin(u * Math.PI * 8), shade: 0.98 }), C.canteraCream, { groundY: 0.16 });
    addReliefGrid(mbRoom, [11.7, 0.16, 6.8], [0, 0, 5.2], [0, 3.78, 0], [-1, 0, 0], 18, 12,
      (u) => ({ d: 0.02 * Math.sin(u * Math.PI * 8), shade: 0.98 }), C.canteraCream, { groundY: 0.16 });
    addReliefGrid(mbRoom, [4.3, 0.16, 6.8], [7.4, 0, 0], [0, 3.78, 0], [0, 0, 1], 22, 12,
      (u) => ({ d: 0.025 * Math.cos(u * Math.PI * 12), shade: 0.97 }), C.barraganOchre, { groundY: 0.16 });

    // Sculpted Copper Coffee Roaster Drum off-axis at (5.3, 8.8) + Walnut Bookshelves at X=11.3 + Rear Bar at Z=7.12
    mbObj.addLathe(5.35, 0.16, 8.8, [[0.38, 0], [0.36, 0.65], [0.42, 1.15], [0.18, 1.45], [0.12, 2.25]], 16, C.copperRoaster);
    mbObj.addBox(8.0, 0.64, 7.12, 2.85, 0.96, 0.44, C.parotaWood);
    mbRoom.addBox(8.0, 1.14, 7.12, 2.94, 0.06, 0.50, C.canteraCream);
    for (const sy of [0.85, 1.45, 2.05, 2.65]) {
      mbObj.addBox(11.32, sy, 9.4, 0.42, 0.06, 3.4, C.walnutDark);
    }
    for (const lz of [10.2, 8.2]) {
      mbGlow.addSphere(8.0, 3.56, lz, 0.18, 0.14, 0.18, 8, 12, C.oledGlow);
    }
  }

  // =========================================================================
  // 6. buildings_4_facades — 4 Distinct Col. Americana Multi-Story Volumes
  //    Outer perimeter: X in [-24.5, +24.5], Z in [-12.0, +12.0]
  //    Inner patio:     X in [-5.5, +4.0],   Z in [-4.8, +4.2]
  //    +Z ground floor 100% OPEN across [-7.36, -4.64] and [6.74, 9.26]!
  // =========================================================================
  {
    const pool = partGroups.buildings_4_facades.pool;

    const buildFacadeStrip = (pStart, pEnd, y0, y1, outNormal, bays, style = {}) => {
      const mbW = pool(MAT_MASONRY, 3000);
      const mbG = pool(MAT_GLASS_WARM, 1500);
      const mbM = pool(MAT_IRON_BRONZE, 2000);

      const dx = pEnd[0] - pStart[0];
      const dz = pEnd[1] - pStart[1];
      const len = Math.hypot(dx, dz);
      const h = y1 - y0;
      if (len < 0.25 || h < 0.25) return;

      const nu = clamp(Math.round(len * 2.82), 4, 80);
      const nv = clamp(Math.round(h * 2.62), 4, 40);
      const wallCol = style.color ?? C.canteraCream;
      const fluteFreq = style.flutes ?? Math.max(4, (bays || 2) * 4);

      addReliefGrid(
        mbW,
        [pStart[0], y0, pStart[1]],
        [dx, 0, dz],
        [0, h, 0],
        outNormal,
        nu,
        nv,
        (u, v) => {
          const ashlarU = Math.abs((u * Math.max(2, bays * 2)) - Math.round(u * Math.max(2, bays * 2))) < 0.04 ? -0.025 : 0.0;
          const ashlarV = Math.abs((v * 5) - Math.round(v * 5)) < 0.045 ? -0.025 : 0.0;
          const flute = 0.028 * Math.sin(u * Math.PI * 2 * fluteFreq);
          return { d: flute + ashlarU + ashlarV, shade: 0.96 + 0.06 * Math.cos(u * Math.PI * 2 * Math.max(1, bays)) };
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
        const winH = Math.min(2.15, h * 0.64);
        const wy = y0 + h * 0.50;

        mbW.addBox(wx + nx * 0.09, wy, wz + nz * 0.09, winW + 0.28, winH + 0.26, 0.16, style.trimColor ?? C.canteraGold, { yaw });
        mbG.addBox(wx + nx * 0.14, wy, wz + nz * 0.14, winW, winH, 0.09, C.warmWindow, { yaw });
        mbM.addBox(wx + nx * 0.19, wy, wz + nz * 0.19, 0.05, winH, 0.04, C.warmFrame, { yaw });
        mbM.addBox(wx + nx * 0.19, wy + winH * 0.15, wz + nz * 0.19, winW, 0.05, 0.04, C.warmFrame, { yaw });

        if (style.balcony && (b % (style.balconyStep ?? 1) === 0)) {
          const balD = 0.84;
          const balW = winW + 0.56;
          const by = y0 + 0.14;
          mbW.addBox(wx + nx * (balD * 0.5 + 0.04), by, wz + nz * (balD * 0.5 + 0.04), balW, 0.16, balD, C.canteraGold, { yaw });
          const railX = wx + nx * (balD - 0.04);
          const railZ = wz + nz * (balD - 0.04);
          mbM.addBox(railX, by + 0.96, railZ, balW, 0.05, 0.06, C.wroughtIron, { yaw });
          for (let k = 0; k < 5; k++) {
            const off = -balW * 0.44 + (balW * 0.88 * k) / 4;
            mbM.addCylinder(railX + tx * off, by + 0.08, railZ + tz * off, 0.022, 0.022, 0.88, 6, C.wroughtIron);
          }
        }
      }
    };

    // --- SOUTH (+Z) AV. LOPEZ COTILLA MAIN FACADE AT Z = +12.0m ---
    // Ground floor carefully split around entrance_main [-7.36, -4.64] and entrance_secondary [6.74, 9.26]!
    buildFacadeStrip([-24.5, 12.0], [-11.5, 12.0], 0.16, 4.16, [0, 0, 1], 4, {
      color: C.artDecoIvory, trimColor: C.canteraGold, windows: true,
    });
    buildFacadeStrip([-11.5, 12.0], [-7.36, 12.0], 0.16, 3.60, [0, 0, 1], 1, {
      color: C.porfirianRose, trimColor: C.canteraCream, windows: true,
    });
    buildFacadeStrip([-4.64, 12.0], [3.0, 12.0], 0.16, 3.60, [0, 0, 1], 2, {
      color: C.porfirianRose, trimColor: C.canteraCream, windows: true,
    });
    buildFacadeStrip([-11.5, 12.0], [3.0, 12.0], 3.60, 4.40, [0, 0, 1], 0, {
      color: C.canteraGold, windows: false,
    });
    buildFacadeStrip([3.0, 12.0], [6.74, 12.0], 0.16, 3.40, [0, 0, 1], 1, {
      color: C.barraganOchre, trimColor: C.barraganTerracotta, windows: true,
    });
    buildFacadeStrip([9.26, 12.0], [24.5, 12.0], 0.16, 3.40, [0, 0, 1], 5, {
      color: C.barraganOchre, trimColor: C.barraganTerracotta, windows: true,
    });
    buildFacadeStrip([3.0, 12.0], [24.5, 12.0], 3.40, 4.16, [0, 0, 1], 0, {
      color: C.barraganTerracotta, windows: false,
    });

    // Upper stories on +Z (Z = +12.0m):
    // Vol A: SW Art-Deco Corner Apartment House (X: -24.5..-11.5, Y: 4.16..18.56, 4 upper floors)
    for (let f = 0; f < 4; f++) {
      const yA = 4.16 + f * 3.60;
      buildFacadeStrip([-24.5, 12.0], [-11.5, 12.0], yA, yA + 3.60, [0, 0, 1], 4, {
        color: C.artDecoIvory, trimColor: C.canteraGold, windows: true, balcony: true, balconyStep: 2,
      });
    }
    // Vol B: Porfirian Gallery Casona (X: -11.5..+3.0, Y: 4.40..15.20, 3 grand high-ceilinged Porfirian floors + arcade!)
    for (let f = 0; f < 3; f++) {
      const yB = 4.40 + f * 3.60;
      buildFacadeStrip([-11.5, 12.0], [3.0, 12.0], yB, yB + 3.60, [0, 0, 1], 4, {
        color: C.porfirianRose, trimColor: C.canteraCream, windows: true, balcony: true, balconyStep: 1,
      });
    }
    // Vol C: Tapatio Modernist Roastery & Loft Villa (X: +3.0..+24.5, Y: 4.16..17.36, 4 upper floors)
    for (let f = 0; f < 4; f++) {
      const yC = 4.16 + f * 3.30;
      buildFacadeStrip([3.0, 12.0], [24.5, 12.0], yC, yC + 3.30, [0, 0, 1], 6, {
        color: f % 2 === 0 ? C.barraganOchre : C.barraganTerracotta,
        trimColor: C.canteraCream,
        windows: true,
        balcony: f >= 1,
        balconyStep: 2,
      });
    }

    // --- WEST (-X at X = -24.5m), EAST (+X at X = +24.5m), AND NORTH (-Z at Z = -12.0m) FACADES ---
    for (let f = 0; f < 5; f++) {
      const yW = 0.16 + f * 3.68;
      buildFacadeStrip([-24.5, -2.0], [-24.5, 12.0], yW, yW + 3.68, [-1, 0, 0], 4, {
        color: C.artDecoIvory, trimColor: C.canteraGold, windows: true, balcony: f >= 1 && f <= 3, balconyStep: 2,
      });
      if (f < 4) {
        buildFacadeStrip([-24.5, -12.0], [-24.5, -2.0], yW, yW + 3.75, [-1, 0, 0], 3, {
          color: C.porfirianRose, trimColor: C.canteraCream, windows: true, balcony: f >= 1, balconyStep: 2,
        });
      }
    }
    for (let f = 0; f < 5; f++) {
      const yE = 0.16 + f * 3.44;
      buildFacadeStrip([24.5, 12.0], [24.5, -2.0], yE, yE + 3.44, [1, 0, 0], 4, {
        color: C.barraganTerracotta, trimColor: C.canteraCream, windows: true, balcony: f >= 1 && f <= 3, balconyStep: 2,
      });
      if (f < 4) {
        buildFacadeStrip([24.5, -2.0], [24.5, -12.0], yE, yE + 3.75, [1, 0, 0], 3, {
          color: C.canteraCream, trimColor: C.canteraGold, windows: true, balcony: f === 2,
        });
      }
    }
    for (let f = 0; f < 4; f++) {
      const yN = 0.16 + f * 3.75;
      buildFacadeStrip([24.5, -12.0], [0.0, -12.0], yN, yN + 3.75, [0, 0, -1], 6, {
        color: C.canteraCream, trimColor: C.canteraGold, windows: true, balcony: f >= 1, balconyStep: 2,
      });
      buildFacadeStrip([0.0, -12.0], [-24.5, -12.0], yN, yN + 3.75, [0, 0, -1], 6, {
        color: C.porfirianRose, trimColor: C.canteraCream, windows: true, balcony: f >= 1, balconyStep: 2,
      });
    }

    // --- INNER PATIO SCULPTURE COURTYARD FACADES (X in [-5.5, +4.0], Z in [-4.8, +4.2]) ---
    for (let f = 0; f < 4; f++) {
      const yc = 0.16 + f * 3.75;
      buildFacadeStrip([-5.5, 4.2], [4.0, 4.2], yc, yc + 3.75, [0, 0, -1], 3, { color: C.canteraCream, windows: true });
      buildFacadeStrip([4.0, -4.8], [-5.5, -4.8], yc, yc + 3.75, [0, 0, 1], 3, { color: C.canteraCream, windows: true });
      buildFacadeStrip([-5.5, -4.8], [-5.5, 4.2], yc, yc + 3.75, [1, 0, 0], 2, { color: C.porfirianRose, windows: true });
      buildFacadeStrip([4.0, 4.2], [4.0, -4.8], yc, yc + 3.75, [-1, 0, 0], 2, { color: C.barraganOchre, windows: true });
    }

    const mbCourt = pool(MAT_MASONRY, 6000);
    mbCourt.addBox(-0.75, 0.18, -0.3, 9.8, 0.08, 9.2, C.pastaTileA, { skipBottom: true });
    mbCourt.addArcadeRow(-0.75, 0.20, 3.85, 3, 2.9, 3.55, 0.45, 0.42, C.canteraGold, { groundY: 0.16 });
    mbCourt.addLathe(-0.75, 0.22, -0.3, [
      [1.25, 0.0], [1.32, 0.34], [1.14, 0.36], [1.10, 0.12], [0.30, 0.12], [0.22, 0.92], [0.62, 1.05], [0.06, 1.42],
    ], 18, C.canteraGold);

    // Stepback walls & Art-Deco stepped corner turret at (-24.5, +12.0)
    mbCourt.addBox(-11.5, 16.8, 5.0, 0.45, 3.6, 14.0, C.artDecoIvory);
    mbCourt.addBox(-18.0, 16.8, -2.0, 13.0, 3.6, 0.45, C.artDecoIvory);
    mbCourt.addBox(3.0, 16.2, 5.0, 0.45, 2.4, 14.0, C.barraganTerracotta);
    mbCourt.addBox(13.75, 16.2, -2.0, 21.5, 2.4, 0.45, C.barraganTerracotta);

    mbCourt.addCylinder(-24.3, 0.16, 11.8, 1.22, 1.18, 18.6, 20, C.artDecoIvory, {
      flutes: 10,
      rings: 7,
      groundY: 0.16,
    });
    mbCourt.addLathe(-24.3, 18.76, 11.8, [
      [1.22, 0.0], [1.05, 0.45], [0.82, 0.95], [0.52, 1.45], [0.18, 1.95], [0.0, 2.15],
    ], 16, C.canteraGold);

    // Classical & Art-Deco Perimeter Cornices
    mbCourt.addCorniceProfile(-18.0, 18.42, 5.0, 13.0, 0.42, null, C.canteraGold, { wrapRect: [13.0, 14.0], height: 0.40 });
    mbCourt.addCorniceProfile(-4.25, 15.05, 8.1, 14.5, 0.40, null, C.canteraCream, { wrapRect: [14.5, 7.8], height: 0.38 });
    mbCourt.addCorniceProfile(13.75, 17.20, 5.0, 21.5, 0.38, null, C.canteraCream, { wrapRect: [21.5, 14.0], height: 0.36 });
    mbCourt.addCorniceProfile(0.0, 15.02, -8.4, 49.0, 0.38, null, C.canteraGold, { wrapRect: [49.0, 7.2], height: 0.36 });
  }

  // =========================================================================
  // 7. azotea_waterproof_parapets — Watertight multi-level Col. Americana
  //    azoteas, parapets, clay-tile penthouses, tinacos, solar & terrace pergola
  // =========================================================================
  {
    const pool = partGroups.azotea_waterproof_parapets.pool;
    const mbRoof = pool(MAT_MASONRY, 22000);
    const mbEquip = pool(MAT_IRON_BRONZE, 14000);

    const addAzoteaDeck = (x0, x1, z0, z1, ySlab, parapetH, deckCol) => {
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
          const edge = Math.min(u, 1 - u, v, 1 - v);
          const cove = edge < 0.06 ? (0.06 - edge) * 0.8 : 0.0;
          const drain = -0.04 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
          return { d: cove + drain, shade: 0.96 + 0.06 * Math.sin(Math.PI * u) };
        },
        deckCol,
        { groundY: 0.16 }
      );
      const t = 0.28;
      const py = ySlab + parapetH * 0.5;
      mbRoof.addBox((x0 + x1) * 0.5, py, z1 - t * 0.5, w, parapetH, t, C.canteraCream);
      mbRoof.addBox((x0 + x1) * 0.5, py, z0 + t * 0.5, w, parapetH, t, C.canteraCream);
      mbRoof.addBox(x0 + t * 0.5, py, (z0 + z1) * 0.5, t, parapetH, d - 2 * t, C.canteraCream);
      mbRoof.addBox(x1 - t * 0.5, py, (z0 + z1) * 0.5, t, parapetH, d - 2 * t, C.canteraCream);
      const cy = ySlab + parapetH + 0.04;
      mbRoof.addBox((x0 + x1) * 0.5, cy, z1 - t * 0.5, w + 0.10, 0.08, t + 0.12, C.canteraGold);
      mbRoof.addBox((x0 + x1) * 0.5, cy, z0 + t * 0.5, w + 0.10, 0.08, t + 0.12, C.canteraGold);
      mbRoof.addBox(x0 + t * 0.5, cy, (z0 + z1) * 0.5, t + 0.12, 0.08, d, C.canteraGold);
      mbRoof.addBox(x1 - t * 0.5, cy, (z0 + z1) * 0.5, t + 0.12, 0.08, d, C.canteraGold);
    };

    // Complete 100% watertight roof coverage around the inner patio courtyard!
    addAzoteaDeck(-24.5, -11.5, -2.0, 12.0, 18.56, 0.95, C.azoteaIvory);
    addAzoteaDeck(-11.5, 3.0, 4.2, 12.0, 15.20, 0.90, C.azoteaRed);
    addAzoteaDeck(-11.5, -5.5, -2.0, 4.2, 15.20, 0.85, C.azoteaRed);
    addAzoteaDeck(3.0, 24.5, -2.0, 12.0, 17.36, 0.95, C.azoteaRed);
    addAzoteaDeck(-24.5, 24.5, -12.0, -4.8, 15.16, 0.90, C.azoteaRed);
    addAzoteaDeck(-24.5, -5.5, -4.8, -2.0, 15.16, 0.85, C.azoteaIvory);
    addAzoteaDeck(4.0, 24.5, -4.8, -2.0, 15.16, 0.85, C.azoteaIvory);

    // Pitched terracotta barrel-tile Porfirian pavilions & stair bulkheads
    mbRoof.addBox(-4.25, 16.4, 8.2, 4.8, 2.3, 3.8, C.porfirianRose);
    mbRoof.addPitchedTileRoof(-4.25, 17.55, 8.2, 5.2, 1.15, 4.2, C.barraganTerracotta, { maxCourses: 16 });

    mbRoof.addBox(-18.0, 19.75, 3.2, 3.8, 2.4, 3.6, C.artDecoIvory);
    mbRoof.addBox(15.0, 18.55, 3.5, 4.2, 2.4, 3.8, C.barraganOchre);
    mbRoof.addPitchedTileRoof(15.0, 19.75, 3.5, 4.6, 1.05, 4.1, C.barraganTerracotta, { maxCourses: 14 });

    // Tinacos, warm bronze solar heaters, HVAC units & rooftop cafe pergola
    const addTinaco = (tx, ty, tz, col) => {
      mbRoof.addBox(tx, ty + 0.35, tz, 1.24, 0.70, 1.24, C.brick);
      mbEquip.addLathe(tx, ty + 0.70, tz, [
        [0.0, 0.0], [0.56, 0.0], [0.60, 0.18], [0.57, 0.38], [0.61, 0.62],
        [0.57, 0.86], [0.60, 1.08], [0.46, 1.30], [0.22, 1.38], [0.22, 1.46], [0.0, 1.46],
      ], 16, col);
    };
    addTinaco(-21.0, 18.56, 7.6, C.tinacoBeige);
    addTinaco(-19.0, 18.56, 7.6, C.tinacoBlack);
    addTinaco(20.0, 17.36, 7.8, C.tinacoBeige);
    addTinaco(18.0, 17.36, 7.8, C.tinacoBeige);
    addTinaco(-14.5, 15.16, -8.4, C.tinacoBlack);
    addTinaco(13.0, 15.16, -8.4, C.tinacoBeige);

    const addSolar = (sx, sy, sz) => {
      mbEquip.addCylinder(sx - 0.65, sy, sz - 0.55, 0.05, 0.05, 0.95, 8, C.hvacGray);
      mbEquip.addCylinder(sx + 0.65, sy, sz - 0.55, 0.05, 0.05, 0.95, 8, C.hvacGray);
      mbEquip.addTube([[sx - 0.92, sy + 1.02, sz - 0.55], [sx + 0.92, sy + 1.02, sz - 0.55]], 0.23, 14, C.tinacoBeige);
      for (let t = -5; t <= 5; t++) {
        mbEquip.addTube([[sx + t * 0.15, sy + 0.96, sz - 0.42], [sx + t * 0.15, sy + 0.18, sz + 0.75]], 0.036, 8, C.solarBronze);
      }
    };
    addSolar(8.5, 17.36, 8.2);
    addSolar(20.0, 17.36, 0.8);
    addSolar(-19.5, 15.16, -8.4);
    addSolar(7.0, 15.16, -8.4);

    for (const [hx, hy, hz] of [[-14.8, 18.56, -0.2], [-9.2, 15.20, 7.8], [-6.5, 15.16, -8.6], [18.0, 15.16, -8.6]]) {
      mbEquip.addBox(hx, hy + 0.55, hz, 1.65, 1.05, 1.15, C.hvacGray);
      mbEquip.addRing(hx - 0.38, hy + 1.08, hz, 0.06, 0.36, 0.08, 14, C.wroughtIron);
      mbEquip.addRing(hx + 0.38, hy + 1.08, hz, 0.06, 0.36, 0.08, 14, C.wroughtIron);
    }

    // Rooftop parota-wood terrace pergola over Vol C (X = 8.5, Z = 2.0)
    for (const px of [6.4, 10.6]) {
      for (const pz of [0.2, 3.8]) {
        mbEquip.addBox(px, 18.60, pz, 0.18, 2.48, 0.18, C.parotaWood);
      }
    }
    for (let s = 0; s <= 8; s++) {
      mbEquip.addBox(8.5, 19.90, 0.1 + s * 0.48, 4.6, 0.12, 0.10, C.parotaWood);
    }
  }

  // Register required child nodes + C182_Root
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

buildC182();
