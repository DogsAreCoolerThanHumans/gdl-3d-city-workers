#!/usr/bin/env node
/**
 * Wave-9 Tier-S Builder: C169 — Los Cedros 1050-1061 Contemporary Towers Corridor
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 *
 * Pure deterministic geometry generator using scripts/gltf_builder.mjs.
 * Features:
 *   - River-cobblestone (empedrado) & zampeado concrete-track Calzada de los Cedros
 *     boulevard resting cleanly at Y = 0.000m (minY = 0.0000m) with stone camellon
 *   - Continuous raised 0.160m brushed-concrete & travertine banquetas, beveled curbs,
 *     4 corner ADA wheelchair ramps + yellow tactile pads, and 3 sloped underground
 *     parking cocheras leading to recessed parota-and-steel automated gates
 *   - 100% OPEN double-height walkable +Z entrance_main at exact (localX: 0.0, localZ: +10.0),
 *     clear opening 3.10m W x 3.50m H (>= 2.6m x 3.2m), leading straight into a
 *     5.8m-deep (>= 5.0m) furnished luxury residential tower lobby
 *   - 4 sleek 5-to-7-story contemporary Ciudad Granja towers (board-formed concrete,
 *     travertine monoliths, vertical parota sun-louvers, cantilevered glass/steel balconies)
 *   - Rooftop sky-lounge azoteas with parapets, parota pergolas, planters, tinacos & HVAC
 *   - Off-asphalt stone tree wells with sculpted Guadalajara Jacaranda canopy trees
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
      if (flipWinding) { nx = -nx; ny = -ny; nz = -nz; }
      if (Math.hypot(nx, ny, nz) < 1e-9) { nx = n0x; ny = n0y; nz = n0z; }
      else { [nx, ny, nz] = norm3(nx, ny, nz); }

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
      if (flipWinding) mb.addQuad(i00, i01, i11, i10);
      else mb.addQuad(i00, i10, i11, i01);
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
      mx /= denom; mz /= denom;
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
      if (opts.flipNormals) mb.addQuad(a0 + s, a0 + s + 1, b0 + s + 1, b0 + s);
      else mb.addQuad(a0 + s, b0 + s, b0 + s + 1, a0 + s + 1);
    }
  }
}

function buildC169() {
  const entry = loadEntry("C169");
  const scene = new GltfSceneBuilder("C169_Cedros_1050_1061_Contemporary_Towers");

  // Warm Zero-Blue PBR Materials
  const MAT_CONCRETE = scene.addMaterial("BoardFormed_Concrete_Travertine", {
    roughnessFactor: 0.80,
    metallicFactor: 0.03,
  });
  const MAT_ROAD = scene.addMaterial("Cedros_Cobblestone_Zampeado", {
    roughnessFactor: 0.88,
    metallicFactor: 0.02,
  });
  const MAT_ARCHITECTURAL_METAL = scene.addMaterial("Dark_Bronze_Steel_Parota", {
    roughnessFactor: 0.34,
    metallicFactor: 0.78,
  });
  const MAT_WARM_GLASS = scene.addMaterial("Tower_Warm_Lit_Glazing", {
    roughnessFactor: 0.18,
    metallicFactor: 0.16,
    emissiveFactor: [0.24, 0.14, 0.05],
  });
  const MAT_OLED = scene.addMaterial("Warm_OLED_Lobby_And_Avenue", {
    roughnessFactor: 0.16,
    metallicFactor: 0.06,
    emissiveFactor: [0.96, 0.65, 0.25],
  });
  const MAT_BOTANICAL = scene.addMaterial("Jacaranda_Canopy_And_Agaves", {
    roughnessFactor: 0.80,
    metallicFactor: 0.02,
  });

  // Strict Zero-Blue Contemporary Zapopan / Ciudad Granja Palette
  const C = {
    cobbleRiver: hexToLinear("#51463E"),
    zampeadoTrack: hexToLinear("#8C8175"),
    asphalt: hexToLinear("#25221F"),
    stripeWhite: hexToLinear("#EFE6D5"),
    stripeAmber: hexToLinear("#E59A28"),
    tactileYellow: hexToLinear("#E8AC18"),
    banqueta: hexToLinear("#CDC1B2"),
    curb: hexToLinear("#B7A997"),
    concreteWarm: hexToLinear("#BFB2A2"),
    concreteFluted: hexToLinear("#AEA090"),
    travertineCream: hexToLinear("#E8D7BC"),
    travertineGold: hexToLinear("#D5AE7B"),
    terracottaLoft: hexToLinear("#AC4B30"),
    parotaLouver: hexToLinear("#724224"),
    walnutLobby: hexToLinear("#4D2C18"),
    leatherCognac: hexToLinear("#8F4B24"),
    bronzeExoskeleton: hexToLinear("#27201B"),
    wroughtIron: hexToLinear("#1E1A17"),
    brass: hexToLinear("#CA9845"),
    warmWindow: hexToLinear("#F6BE6A"),
    balconyGlassSmoke: hexToLinear("#7A6754"),
    oledGlow: hexToLinear("#FFD286"),
    azoteaIvory: hexToLinear("#DFD2C0"),
    azoteaTerracotta: hexToLinear("#9D422B"),
    tinacoBeige: hexToLinear("#D6C2A3"),
    tinacoBlack: hexToLinear("#201D1A"),
    solarBronze: hexToLinear("#2C241D"),
    hvacGray: hexToLinear("#B3A89B"),
    trunk: hexToLinear("#4A3222"),
    leafGreen: hexToLinear("#396A38"),
    jacarandaWarm: hexToLinear("#B85C78"),
    jacarandaDeep: hexToLinear("#9F4863"),
    primaveraGold: hexToLinear("#E09B2A"),
  };

  const partGroups = {};
  for (const partName of entry.requiredParts) {
    const grp = scene.createMeshGroup(partName);
    partGroups[partName] = { grp, pool: makePrimPool(grp) };
  }

  // =========================================================================
  // 1. road_cobble_asphalt — Calzada de los Cedros full river-cobblestone
  //    & zampeado concrete-track boulevard at Y = 0.000m (minY = 0.0000m)
  // =========================================================================
  {
    const pool = partGroups.road_cobble_asphalt.pool;
    const mbRoad = pool(MAT_ROAD, 24000);
    const mbStone = pool(MAT_CONCRETE, 6000);
    const mbMetal = pool(MAT_ARCHITECTURAL_METAL, 5000);
    const mbGlow = pool(MAT_OLED, 2000);

    const cobbleDisp = (u, v) => {
      const isTrack = (v > 0.22 && v < 0.36) || (v > 0.64 && v < 0.78);
      const crown = 0.016 * Math.sin(Math.PI * v);
      if (isTrack) return { d: Math.max(0.0, crown + 0.004), shade: 1.14 };
      const stone = 0.013 * Math.abs(Math.sin(u * Math.PI * 160) * Math.sin(v * Math.PI * 18));
      return { d: Math.max(0.0, crown + stone), shade: 0.88 + 0.14 * Math.cos(u * 195) };
    };

    // Northbound & Southbound Calzada de los Cedros cobble lanes (X in [-36, +36], Z in [14.2..18.7] and [19.9..24.4])
    for (const [zTop, nu] of [[18.7, 176], [24.4, 168]]) {
      addReliefGrid(
        mbRoad,
        [-36.0, 0.0, zTop],
        [72.0, 0.0, 0.0],
        [0.0, 0.0, -4.5],
        [0, 1, 0],
        nu,
        22,
        cobbleDisp,
        C.cobbleRiver,
        {
          clampMinY: 0.0,
          aoStrength: 0.16,
          colorFn: (_u, v) => ((v > 0.22 && v < 0.36) || (v > 0.64 && v < 0.78)) ? C.zampeadoTrack : C.cobbleRiver,
        }
      );
    }
    // Median connector & side street cobble returns (X: -36..-33.2 and +33.2..+36, Z: -11.4..14.2)
    addReliefGrid(mbRoad, [-36.0, 0.0, 19.9], [72.0, 0, 0], [0, 0, -1.2], [0, 1, 0], 72, 4,
      () => ({ d: 0.004, shade: 0.92 }), C.asphalt, { clampMinY: 0.0, aoStrength: 0.16 });
    addReliefGrid(mbRoad, [-36.0, 0.0, 14.2], [2.8, 0, 0], [0, 0, -25.6], [0, 1, 0], 8, 52,
      (u, v) => ({ d: Math.max(0.0, 0.010 * Math.abs(Math.sin(u * 18) * Math.sin(v * 90))), shade: 0.94 }), C.cobbleRiver, { clampMinY: 0.0 });
    addReliefGrid(mbRoad, [33.2, 0.0, 14.2], [2.8, 0, 0], [0, 0, -25.6], [0, 1, 0], 8, 52,
      (u, v) => ({ d: Math.max(0.0, 0.010 * Math.abs(Math.sin(u * 18) * Math.sin(v * 90))), shade: 0.94 }), C.cobbleRiver, { clampMinY: 0.0 });

    // Raised travertine-curbed Camellon median islands + pedestrian refuge at X = 0
    mbStone.addBox(-17.0, 0.09, 19.3, 28.4, 0.18, 1.14, C.curb, { skipBottom: true });
    mbStone.addBox(17.0, 0.09, 19.3, 28.4, 0.18, 1.14, C.curb, { skipBottom: true });
    mbStone.addBox(0.0, 0.04, 19.3, 3.0, 0.08, 1.14, C.tactileYellow, { skipBottom: true });

    for (const cx of [-31.8, 0.0, 31.8]) {
      for (let i = 0; i < 6; i++) {
        mbStone.addBox(cx, 0.016, 14.6 + i * 0.66, 2.5, 0.018, 0.35, C.stripeWhite, { skipBottom: true });
        mbStone.addBox(cx, 0.016, 20.3 + i * 0.66, 2.5, 0.018, 0.35, C.stripeWhite, { skipBottom: true });
      }
    }

    // Contemporary sleek architectural bronze dual-arm LED street masts along camellon
    for (const lx of [-24.0, -9.0, 9.0, 24.0]) {
      mbMetal.addCylinder(lx, 0.18, 19.3, 0.14, 0.08, 6.0, 12, C.bronzeExoskeleton);
      mbMetal.addBox(lx, 6.18, 18.2, 0.14, 0.08, 2.3, C.bronzeExoskeleton);
      mbMetal.addBox(lx, 6.18, 20.4, 0.14, 0.08, 2.3, C.bronzeExoskeleton);
      mbGlow.addBox(lx, 6.12, 17.3, 0.12, 0.04, 0.65, C.oledGlow);
      mbGlow.addBox(lx, 6.12, 21.3, 0.12, 0.04, 0.65, C.oledGlow);
    }
  }

  // =========================================================================
  // 2. banqueta_016m_curbs — Continuous Y = 0.160m concrete & travertine
  //    banquetas, 4 corner ADA wheelchair ramps + yellow tactile pads, and
  //    3 sloped underground-garage cocheras (X = -23.0, -9.8, +22.5)
  // =========================================================================
  {
    const pool = partGroups.banqueta_016m_curbs.pool;
    const mbWalk = pool(MAT_CONCRETE, 24000);
    const mbMetal = pool(MAT_ARCHITECTURAL_METAL, 6000);

    const sidewalkHeight = (x, z) => {
      let y = 0.160;
      for (const [cx, cz] of [[-33.2, 14.2], [33.2, 14.2], [-33.2, -11.4], [33.2, -11.4]]) {
        const d = Math.max(Math.abs(x - cx), Math.abs(z - cz));
        if (d < 2.25) {
          const t = clamp(d / 2.25, 0.0, 1.0);
          y = Math.min(y, 0.008 + 0.152 * (t * t * (3 - 2 * t)));
        }
      }
      // 3 Sloped Vehicular Underground-Garage Cocheras (strictly clear of X = 0 entrance_main!)
      for (const cx of [-23.0, -9.8, 22.5]) {
        if (Math.abs(x - cx) < 2.15 && z > 10.6 && z <= 14.25) {
          const wx = 1.0 - clamp((Math.abs(x - cx) - 1.35) / 0.80, 0.0, 1.0);
          const tz = clamp((z - 10.8) / 3.4, 0.0, 1.0);
          y -= wx * 0.150 * tz;
        }
      }
      const gx = Math.abs((x * 0.85) - Math.round(x * 0.85)) < 0.024 ? -0.003 : 0.0;
      const gz = Math.abs((z * 0.85) - Math.round(z * 0.85)) < 0.024 ? -0.003 : 0.0;
      return clamp(y + gx + gz, 0.006, 0.162);
    };

    // North +Z Tower Frontage Banqueta (X in [-33.2, +33.2], Z in [10.0, 14.2])
    addReliefGrid(
      mbWalk,
      [-33.2, 0.0, 14.2],
      [66.4, 0.0, 0.0],
      [0.0, 0.0, -4.2],
      [0, 1, 0],
      160,
      14,
      (u, v) => {
        const x = -33.2 + u * 66.4;
        const z = 14.2 - v * 4.2;
        const h = sidewalkHeight(x, z);
        return { d: h, shade: h < 0.14 ? 0.92 : 1.0 };
      },
      C.banqueta,
      { clampMinY: 0.0, aoStrength: 0.22 }
    );
    // Rear -Z Walk (Z in [-11.4, -8.5], X in [-33.2, +33.2])
    addReliefGrid(mbWalk, [-33.2, 0.0, -8.5], [66.4, 0, 0], [0, 0, -2.9], [0, 1, 0], 110, 8,
      (u, v) => ({ d: sidewalkHeight(-33.2 + u * 66.4, -8.5 - v * 2.9), shade: 0.97 }), C.banqueta, { clampMinY: 0.0 });
    // West & East Side Banquetas (X in [-33.2, -30.0] and [30.0, 33.2], Z in [-8.5, 10.0])
    addReliefGrid(mbWalk, [-33.2, 0.0, 10.0], [3.2, 0, 0], [0, 0, -18.5], [0, 1, 0], 10, 46,
      (u, v) => ({ d: sidewalkHeight(-33.2 + u * 3.2, 10.0 - v * 18.5), shade: 0.98 }), C.banqueta, { clampMinY: 0.0 });
    addReliefGrid(mbWalk, [30.0, 0.0, 10.0], [3.2, 0, 0], [0, 0, -18.5], [0, 1, 0], 10, 46,
      (u, v) => ({ d: sidewalkHeight(30.0 + u * 3.2, 10.0 - v * 18.5), shade: 0.98 }), C.banqueta, { clampMinY: 0.0 });
    // South Promenade Banqueta across Calzada de los Cedros (X in [-36, +36], Z in [24.4, 27.2])
    addReliefGrid(mbWalk, [-36.0, 0.0, 27.2], [72.0, 0, 0], [0, 0, -2.8], [0, 1, 0], 120, 8,
      () => ({ d: 0.160, shade: 0.98 }), C.banqueta, { clampMinY: 0.0 });

    // Beveled concrete Machuelo curb skirts sealing Y = 0.160 down to Y = 0.000
    addExtrudedProfilePath(
      mbWalk,
      [[-33.2, 14.2], [33.2, 14.2], [33.2, -11.4], [-33.2, -11.4]],
      [[-0.20, 0.160], [-0.04, 0.162], [0.03, 0.135], [0.07, 0.000]],
      true,
      C.curb,
      { outSign: -1.0 }
    );
    addExtrudedProfilePath(
      mbWalk,
      [[-36.0, 24.4], [36.0, 24.4]],
      [[0.20, 0.160], [0.04, 0.162], [-0.03, 0.135], [-0.07, 0.000]],
      false,
      C.curb,
      { outSign: 1.0 }
    );

    // 4 Corner ADA Yellow Tactile Warning Dome Pads & Sleek Bronze Bollards
    for (const [px, pz] of [[-32.2, 13.2], [32.2, 13.2], [-32.2, -10.4], [32.2, -10.4]]) {
      const py = sidewalkHeight(px, pz) + 0.006;
      mbWalk.addBox(px, py, pz, 1.10, 0.016, 1.10, C.tactileYellow, { skipBottom: true });
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          mbWalk.addCylinder(px + dx * 0.20, py + 0.008, pz + dz * 0.20, 0.04, 0.028, 0.014, 6, C.tactileYellow, { capBottom: false });
        }
      }
      const sx = px < 0 ? 1.05 : -1.05;
      mbMetal.addCylinder(px + sx, 0.16, pz, 0.085, 0.085, 0.86, 10, C.bronzeExoskeleton);
    }
  }

  // =========================================================================
  // 3. entrance_main — Cedros 1055 Contemporary Double-Height Tower Portal
  //    Exact (localX: 0.0, localZ: +10.0, side: "+Z")
  //    Required clear >= 2.6m W x 3.2m H, hollowDepthM >= 5.0m.
  //    Actual 100% OPEN unobstructed aperture: X in [-1.55, +1.55] (3.10m W),
  //    Y in [0.16, 3.66] (3.50m H above 0.16m banqueta!). ZERO blocking geometry!
  // =========================================================================
  {
    const pool = partGroups.entrance_main.pool;
    const mbStone = pool(MAT_CONCRETE, 10000);
    const mbMetal = pool(MAT_ARCHITECTURAL_METAL, 10000);
    const mbGlow = pool(MAT_OLED, 3000);

    const cx = 0.0;
    const cz = 10.0;

    // Monumental Travertine Monolith Fins & Vertical Bronze Jambs outside [-1.55, +1.55]
    for (const side of [-1, 1]) {
      const px = cx + side * 1.92;
      mbStone.addBox(px, 2.95, cz + 0.35, 0.54, 5.58, 0.96, C.travertineCream);
      mbMetal.addBox(cx + side * 1.61, 1.91, cz + 0.08, 0.12, 3.50, 0.52, C.bronzeExoskeleton);

      // Illuminated Travertine Address Totem ("CEDROS 1055") outside portal at X = +2.65
      if (side === 1) {
        mbStone.addBox(2.68, 1.26, cz + 0.92, 0.58, 2.20, 0.24, C.travertineGold);
        mbGlow.addBox(2.68, 1.55, cz + 1.05, 0.42, 0.52, 0.03, C.oledGlow);
      }
      mbGlow.addBox(px - side * 0.28, 2.15, cz + 0.55, 0.04, 1.85, 0.08, C.oledGlow);
    }

    // Double-height Vertical Parota-Wood Brise-Soleil Screen STRICTLY ABOVE Y = 3.66m (Y = 3.66..5.74m)
    mbMetal.addBox(cx, 3.74, cz + 0.92, 4.38, 0.16, 1.85, C.bronzeExoskeleton);
    for (let s = -9; s <= 9; s++) {
      mbMetal.addBox(cx + s * 0.21, 3.64, cz + 0.95, 0.09, 0.05, 1.68, C.parotaLouver);
      mbMetal.addBox(cx + s * 0.21, 4.78, cz + 0.22, 0.07, 1.90, 0.24, C.parotaLouver);
    }
    mbStone.addBox(cx, 5.80, cz + 0.35, 4.42, 0.26, 0.98, C.travertineGold);
    for (let lx = -1.3; lx <= 1.31; lx += 0.65) {
      mbGlow.addCylinder(cx + lx, 3.61, cz + 1.02, 0.08, 0.08, 0.03, 10, C.oledGlow);
    }

    // Swung-OPEN Tall Pivot Parota & Bronze Lobby Doors folded 90 deg INWARD at X = ±1.48!
    for (const side of [-1, 1]) {
      const dx = cx + side * 1.48;
      mbMetal.addBox(dx, 1.84, cz - 0.72, 0.07, 3.28, 1.30, C.walnutLobby);
      mbMetal.addBox(dx - side * 0.045, 1.65, cz - 1.15, 0.03, 1.10, 0.04, C.brass);
    }
  }

  // =========================================================================
  // 4. facade_buildings_row — 4 Contemporary 5-to-7-Story Ciudad Granja Towers
  //    along X in [-30.0, +30.0], Z in [-8.5, +10.0], PLUS the 5.8m-deep
  //    furnished luxury tower lobby directly behind entrance_main!
  // =========================================================================
  {
    const pool = partGroups.facade_buildings_row.pool;
    const mbFoyer = pool(MAT_CONCRETE, 14000);
    const mbMetal = pool(MAT_ARCHITECTURAL_METAL, 10000);
    const mbGlow = pool(MAT_OLED, 3000);

    // --- FURNISHED HOLLOW TOWER LOBBY BEHIND entrance_main (X in [-5.0, +5.0], Z in [4.2, 10.0], depth 5.8m > 5.0m!) ---
    addReliefGrid(
      mbFoyer,
      [-5.0, 0.160, 10.0],
      [10.0, 0.0, 0.0],
      [0.0, 0.0, -5.8],
      [0, 1, 0],
      32,
      22,
      (u, v) => {
        const slab = (Math.floor(u * 8) + Math.floor(v * 5)) % 2 === 0;
        return { d: slab ? 0.002 : 0.0, shade: slab ? 1.03 : 0.94 };
      },
      C.travertineCream,
      { groundY: 0.16, aoStrength: 0.14 }
    );
    // Acoustic Parota-Slatted Lobby Ceiling at Y = 4.15m
    addReliefGrid(
      mbFoyer,
      [-5.0, 4.15, 4.2],
      [10.0, 0.0, 0.0],
      [0.0, 0.0, 5.8],
      [0, -1, 0],
      34,
      20,
      (u) => ({ d: Math.sin(u * Math.PI * 22) > 0.25 ? 0.07 : 0.0, shade: 0.97 }),
      C.parotaLouver,
      { groundY: 0.16, aoStrength: 0.08 }
    );
    // Lobby Interior Walls (X = -5.0, X = +5.0, Z = +4.2)
    addReliefGrid(mbFoyer, [-5.0, 0.16, 10.0], [0, 0, -5.8], [0, 4.0, 0], [1, 0, 0], 20, 13,
      (u) => ({ d: 0.025 * Math.sin(u * Math.PI * 12), shade: 0.98 }), C.travertineCream, { groundY: 0.16 });
    addReliefGrid(mbFoyer, [5.0, 0.16, 4.2], [0, 0, 5.8], [0, 4.0, 0], [-1, 0, 0], 20, 13,
      (u) => ({ d: 0.025 * Math.sin(u * Math.PI * 12), shade: 0.98 }), C.travertineCream, { groundY: 0.16 });
    addReliefGrid(mbFoyer, [-5.0, 0.16, 4.2], [10.0, 0, 0], [0, 4.0, 0], [0, 0, 1], 30, 14,
      (u) => ({ d: 0.035 * Math.cos(u * Math.PI * 18), shade: 0.97 }), C.travertineGold, { groundY: 0.16 });

    // Lobby Concierge Desk off-axis at X=-3.65, Lounge Sofa at X=+3.65, Rear Feature Console at Z=4.52 (5.48m > 5.0m clear!)
    mbMetal.addBox(-3.65, 0.68, 7.2, 1.15, 1.04, 2.50, C.walnutLobby);
    mbFoyer.addBox(-3.60, 1.22, 7.2, 1.25, 0.07, 2.60, C.travertineCream);
    mbMetal.addBox(3.65, 0.42, 7.3, 0.88, 0.46, 2.40, C.leatherCognac);
    mbMetal.addBox(4.02, 0.78, 7.3, 0.22, 0.56, 2.40, C.leatherCognac);
    mbMetal.addBox(0.0, 0.60, 4.50, 2.80, 0.88, 0.40, C.walnutLobby);
    mbGlow.addBox(0.0, 2.30, 4.28, 3.10, 1.45, 0.06, C.oledGlow);
    for (const lz of [8.2, 5.9]) {
      mbMetal.addRing(0.0, 3.82, lz, 0.60, 0.70, 0.08, 22, C.brass);
      mbGlow.addRing(0.0, 3.76, lz, 0.61, 0.69, 0.05, 22, C.oledGlow);
    }

    // Helper: Contemporary Tower Facade Strip with Board-Formed Fluted Concrete, Floor-to-Ceiling Glazing,
    // Parota Timber Sun-Louvers & Cantilevered Smoked-Bronze Balconies!
    const buildTowerStrip = (pStart, pEnd, y0, y1, outNormal, bays, style = {}) => {
      const mbW = pool(MAT_CONCRETE, 3000);
      const mbG = pool(MAT_WARM_GLASS, 1500);
      const mbM = pool(MAT_ARCHITECTURAL_METAL, 2500);

      const dx = pEnd[0] - pStart[0];
      const dz = pEnd[1] - pStart[1];
      const len = Math.hypot(dx, dz);
      const h = y1 - y0;
      if (len < 0.25 || h < 0.25) return;

      const nu = clamp(Math.round(len * 2.25), 4, 68);
      const nv = clamp(Math.round(h * 2.05), 4, 30);
      const wallCol = style.color ?? C.concreteWarm;
      const fluteFreq = style.flutes ?? Math.max(4, (bays || 2) * 5);

      addReliefGrid(
        mbW,
        [pStart[0], y0, pStart[1]],
        [dx, 0, dz],
        [0, h, 0],
        outNormal,
        nu,
        nv,
        (u, v) => {
          const board = Math.abs((v * 6) - Math.round(v * 6)) < 0.05 ? -0.020 : 0.0;
          const rib = 0.030 * Math.sin(u * Math.PI * 2 * fluteFreq);
          return { d: rib + board, shade: 0.96 + 0.06 * Math.cos(u * Math.PI * 2 * Math.max(1, bays)) };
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
        const winW = Math.min(2.55, (len / bays) * 0.64);
        const winH = Math.min(2.45, h * 0.72);
        const wy = y0 + h * 0.50;

        mbM.addBox(wx + nx * 0.09, wy, wz + nz * 0.09, winW + 0.24, winH + 0.22, 0.16, C.bronzeExoskeleton, { yaw });
        mbG.addBox(wx + nx * 0.14, wy, wz + nz * 0.14, winW, winH, 0.09, C.warmWindow, { yaw });
        mbM.addBox(wx + nx * 0.19, wy, wz + nz * 0.19, 0.05, winH, 0.04, C.bronzeExoskeleton, { yaw });

        // Vertical Parota Sun-Louver Screen on alternating bays
        if (style.louvers && (b % 2 === 0)) {
          for (let lv = 0; lv < 4; lv++) {
            const off = -winW * 0.42 + lv * 0.16;
            mbM.addBox(wx + tx * off + nx * 0.26, wy, wz + tz * off + nz * 0.26, 0.05, winH, 0.18, C.parotaLouver, { yaw });
          }
        }

        // Cantilevered Contemporary Balcony Slab + Warm Smoked Glass/Steel Rail
        if (style.balcony && (b % (style.balconyStep ?? 1) === 0)) {
          const balD = 0.96;
          const balW = winW + 0.48;
          const by = y0 + 0.12;
          mbW.addBox(wx + nx * (balD * 0.5 + 0.04), by, wz + nz * (balD * 0.5 + 0.04), balW, 0.16, balD, C.travertineCream, { yaw });
          const railX = wx + nx * (balD - 0.05);
          const railZ = wz + nz * (balD - 0.05);
          mbM.addBox(railX, by + 0.54, railZ, balW, 0.84, 0.04, C.balconyGlassSmoke, { yaw });
          mbM.addBox(railX, by + 0.98, railZ, balW, 0.05, 0.07, C.bronzeExoskeleton, { yaw });
        }
      }
    };

    // 4 Contemporary Residential Towers along X in [-30.0, +30.0], Z in [-8.5, +10.0]:
    // Tower 1 (Cedros 1050 West): [-30.0, -15.5], 6F, top Y = 21.16m (concreteWarm + cochera at X = -23.0)
    // Tower 2 (Cedros 1055 Flagship): [-15.5, +6.5], 7F, top Y = 24.66m (travertineCream + open entrance_main at X=0 + cochera at X=-9.8)
    // Tower 3 (Cedros 1059 Lofts): [+6.5, +18.5], 5F, top Y = 17.66m (terracottaLoft)
    // Tower 4 (Cedros 1061 East): [+18.5, +30.0], 6F, top Y = 21.16m (concreteFluted + travertine + cochera at X=+22.5)

    // --- +Z STREET-FRONT FACADES AT Z = +10.0m ---
    // Tower 1 ground floor (split around cochera [-24.8, -21.2]) + 5 upper floors
    buildTowerStrip([-30.0, 10.0], [-24.8, 10.0], 0.16, 3.66, [0, 0, 1], 1, { color: C.concreteWarm, windows: true });
    buildTowerStrip([-21.2, 10.0], [-15.5, 10.0], 0.16, 3.66, [0, 0, 1], 2, { color: C.concreteWarm, windows: true });
    buildTowerStrip([-24.8, 10.0], [-21.2, 10.0], 2.86, 3.66, [0, 0, 1], 0, { color: C.travertineGold, windows: false });
    mbMetal.addBox(-23.0, 1.50, 8.6, 3.6, 2.68, 0.10, C.parotaLouver);
    mbFoyer.addBox(-24.8, 1.50, 9.3, 0.22, 2.70, 1.45, C.concreteWarm);
    mbFoyer.addBox(-21.2, 1.50, 9.3, 0.22, 2.70, 1.45, C.concreteWarm);
    for (let f = 1; f < 6; f++) {
      const y = 0.16 + f * 3.50;
      buildTowerStrip([-30.0, 10.0], [-15.5, 10.0], y, y + 3.50, [0, 0, 1], 4, {
        color: C.concreteWarm, windows: true, balcony: true, balconyStep: (f % 2) + 1, louvers: true,
      });
    }

    // Tower 2 Flagship ground floor — 100% OPEN across [-1.55, +1.55], Y in [0.16, 3.66]!
    // Also includes recessed cochera 2 at X in [-11.5, -8.1]
    buildTowerStrip([-15.5, 10.0], [-11.5, 10.0], 0.16, 3.66, [0, 0, 1], 1, { color: C.travertineCream, windows: true });
    buildTowerStrip([-11.5, 10.0], [-8.1, 10.0], 2.86, 3.66, [0, 0, 1], 0, { color: C.travertineGold, windows: false });
    mbMetal.addBox(-9.8, 1.50, 8.6, 3.4, 2.68, 0.10, C.bronzeExoskeleton);
    mbFoyer.addBox(-11.5, 1.50, 9.3, 0.22, 2.70, 1.45, C.travertineCream);
    mbFoyer.addBox(-8.1, 1.50, 9.3, 0.22, 2.70, 1.45, C.travertineCream);
    buildTowerStrip([-8.1, 10.0], [-1.55, 10.0], 0.16, 3.66, [0, 0, 1], 2, { color: C.travertineCream, windows: true });
    buildTowerStrip([1.55, 10.0], [6.5, 10.0], 0.16, 3.66, [0, 0, 1], 2, { color: C.travertineCream, windows: true });
    // Upper 6 floors of Tower 2 (strictly ABOVE Y = 3.66m!)
    for (let f = 1; f < 7; f++) {
      const y = 0.16 + f * 3.50;
      buildTowerStrip([-15.5, 10.0], [6.5, 10.0], y, y + 3.50, [0, 0, 1], 6, {
        color: C.travertineCream, windows: true, balcony: f >= 2, balconyStep: 2, louvers: true,
      });
    }

    // Tower 3 Boutique Lofts ([+6.5, +18.5], 5 floors, top Y = 17.66m)
    for (let f = 0; f < 5; f++) {
      const y = 0.16 + f * 3.50;
      buildTowerStrip([6.5, 10.0], [18.5, 10.0], y, y + 3.50, [0, 0, 1], 3, {
        color: C.terracottaLoft, windows: true, balcony: f >= 1, balconyStep: 1, louvers: false,
      });
    }

    // Tower 4 East Corner ([+18.5, +30.0], 6 floors, top Y = 21.16m + cochera at X = +22.5)
    buildTowerStrip([18.5, 10.0], [20.8, 10.0], 0.16, 3.66, [0, 0, 1], 1, { color: C.concreteFluted, windows: false });
    buildTowerStrip([24.2, 10.0], [30.0, 10.0], 0.16, 3.66, [0, 0, 1], 2, { color: C.concreteFluted, windows: true });
    buildTowerStrip([20.8, 10.0], [24.2, 10.0], 2.86, 3.66, [0, 0, 1], 0, { color: C.travertineGold, windows: false });
    mbMetal.addBox(22.5, 1.50, 8.6, 3.4, 2.68, 0.10, C.parotaLouver);
    mbFoyer.addBox(20.8, 1.50, 9.3, 0.22, 2.70, 1.45, C.concreteFluted);
    mbFoyer.addBox(24.2, 1.50, 9.3, 0.22, 2.70, 1.45, C.concreteFluted);
    for (let f = 1; f < 6; f++) {
      const y = 0.16 + f * 3.50;
      buildTowerStrip([18.5, 10.0], [30.0, 10.0], y, y + 3.50, [0, 0, 1], 3, {
        color: C.concreteFluted, windows: true, balcony: true, balconyStep: 1, louvers: true,
      });
    }

    // --- WEST (-X at X=-30.0), EAST (+X at X=+30.0), AND REAR (-Z at Z=-8.5) TOWER FACADES ---
    for (let f = 0; f < 6; f++) {
      const y = 0.16 + f * 3.50;
      buildTowerStrip([-30.0, -8.5], [-30.0, 10.0], y, y + 3.50, [-1, 0, 0], 4, {
        color: C.concreteWarm, windows: true, balcony: f >= 1 && f % 2 === 1, balconyStep: 2, louvers: true,
      });
      buildTowerStrip([30.0, 10.0], [30.0, -8.5], y, y + 3.50, [1, 0, 0], 4, {
        color: C.concreteFluted, windows: true, balcony: f >= 1 && f % 2 === 0, balconyStep: 2, louvers: true,
      });
    }
    const rearTowers = [
      [30.0, 18.5, 6, C.concreteFluted],
      [18.5, 6.5, 5, C.terracottaLoft],
      [6.5, -15.5, 7, C.travertineCream],
      [-15.5, -30.0, 6, C.concreteWarm],
    ];
    for (const [xA, xB, nF, col] of rearTowers) {
      for (let f = 0; f < nF; f++) {
        const y = 0.16 + f * 3.50;
        buildTowerStrip([xA, -8.5], [xB, -8.5], y, y + 3.50, [0, 0, -1], 4, {
          color: col, windows: true, balcony: f >= 2 && f % 2 === 0, balconyStep: 2,
        });
      }
    }

    // Stepback party walls sealing tower height differences
    mbFoyer.addBox(-15.5, 22.9, 0.75, 0.44, 3.6, 18.5, C.travertineCream);
    mbFoyer.addBox(6.5, 21.1, 0.75, 0.44, 7.1, 18.5, C.travertineCream);
    mbFoyer.addBox(18.5, 19.4, 0.75, 0.44, 3.6, 18.5, C.concreteFluted);
  }

  // =========================================================================
  // 5. azotea_rooftops — Multi-level waterproofed sky-terrace azoteas,
  //    parapets, parota sky-pergolas, planters, tinacos, solar & VRF HVACs
  // =========================================================================
  {
    const pool = partGroups.azotea_rooftops.pool;
    const mbRoof = pool(MAT_CONCRETE, 20000);
    const mbEquip = pool(MAT_ARCHITECTURAL_METAL, 14000);
    const mbGreen = pool(MAT_BOTANICAL, 4000);

    const addTowerAzotea = (x0, x1, ySlab, deckCol) => {
      const w = x1 - x0;
      const z0 = -8.5, z1 = 10.0, d = 18.5;
      addReliefGrid(
        mbRoof,
        [x0, ySlab, z1],
        [w, 0, 0],
        [0, 0, -d],
        [0, 1, 0],
        clamp(Math.round(w * 1.9), 14, 40),
        30,
        (u, v) => {
          const edge = Math.min(u, 1 - u, v, 1 - v);
          const cove = edge < 0.06 ? (0.06 - edge) * 0.8 : 0.0;
          const drain = -0.04 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
          return { d: cove + drain, shade: 0.96 + 0.06 * Math.sin(Math.PI * u) };
        },
        deckCol,
        { groundY: 0.16 }
      );
      const t = 0.28, ph = 1.05;
      const py = ySlab + ph * 0.5;
      mbRoof.addBox((x0 + x1) * 0.5, py, z1 - t * 0.5, w, ph, t, C.travertineCream);
      mbRoof.addBox((x0 + x1) * 0.5, py, z0 + t * 0.5, w, ph, t, C.travertineCream);
      mbRoof.addBox(x0 + t * 0.5, py, 0.75, t, ph, d - 2 * t, C.travertineCream);
      mbRoof.addBox(x1 - t * 0.5, py, 0.75, t, ph, d - 2 * t, C.travertineCream);
      mbEquip.addBox((x0 + x1) * 0.5, ySlab + ph + 0.05, z1 - t * 0.5, w + 0.08, 0.08, t + 0.10, C.bronzeExoskeleton);
      mbEquip.addBox((x0 + x1) * 0.5, ySlab + ph + 0.05, z0 + t * 0.5, w + 0.08, 0.08, t + 0.10, C.bronzeExoskeleton);
    };

    addTowerAzotea(-30.0, -15.5, 21.16, C.azoteaIvory);
    addTowerAzotea(-15.5, 6.5, 24.66, C.azoteaTerracotta);
    addTowerAzotea(6.5, 18.5, 17.66, C.azoteaIvory);
    addTowerAzotea(18.5, 30.0, 21.16, C.azoteaTerracotta);

    // Elevator core penthouses, 2 Sky-Lounge Parota Pergolas & Rooftop Planters!
    mbRoof.addBox(-22.5, 22.5, -2.5, 4.2, 2.7, 4.0, C.concreteWarm);
    mbRoof.addBox(-4.5, 26.0, -2.5, 4.8, 2.8, 4.2, C.travertineCream);
    mbRoof.addBox(24.0, 22.5, -2.5, 4.0, 2.7, 3.8, C.concreteFluted);

    for (const [gx, gy, gz] of [[1.2, 24.66, 4.2], [12.5, 17.66, 3.8]]) {
      for (const dx of [-2.2, 2.2]) {
        for (const dz of [-1.8, 1.8]) {
          mbEquip.addBox(gx + dx, gy + 1.30, gz + dz, 0.18, 2.60, 0.18, C.bronzeExoskeleton);
        }
      }
      for (let s = 0; s <= 9; s++) {
        mbEquip.addBox(gx, gy + 2.65, gz - 1.9 + s * 0.42, 4.8, 0.12, 0.10, C.parotaLouver);
      }
      // Landscaped rooftop planter box
      mbRoof.addBox(gx, gy + 0.32, gz + 2.6, 4.4, 0.64, 0.85, C.travertineGold);
      for (let p = -1.6; p <= 1.61; p += 0.8) {
        mbGreen.addSphere(gx + p, gy + 0.82, gz + 2.6, 0.42, 0.36, 0.38, 6, 8, C.leafGreen);
      }
    }

    // Tinacos, warm dark-bronze solar collectors & VRF HVAC banks
    for (const [tx, ty, tz, col] of [
      [-26.5, 21.16, -4.5, C.tinacoBeige], [-11.5, 24.66, -4.5, C.tinacoBlack],
      [-9.5, 24.66, -4.5, C.tinacoBeige], [10.0, 17.66, -4.5, C.tinacoBeige], [27.0, 21.16, -4.5, C.tinacoBlack],
    ]) {
      mbRoof.addBox(tx, ty + 0.35, tz, 1.22, 0.70, 1.22, C.concreteFluted);
      mbEquip.addLathe(tx, ty + 0.70, tz, [
        [0.0, 0.0], [0.55, 0.0], [0.59, 0.22], [0.56, 0.48], [0.60, 0.78], [0.56, 1.08], [0.44, 1.30], [0.20, 1.44], [0.0, 1.44],
      ], 16, col);
    }
    for (const [sx, sy, sz] of [[-18.5, 21.16, -4.2], [2.5, 24.66, -4.2], [15.0, 17.66, -4.2]]) {
      mbEquip.addCylinder(sx - 0.65, sy, sz - 0.55, 0.05, 0.05, 0.95, 8, C.hvacGray);
      mbEquip.addCylinder(sx + 0.65, sy, sz - 0.55, 0.05, 0.05, 0.95, 8, C.hvacGray);
      mbEquip.addTube([[sx - 0.90, sy + 1.02, sz - 0.55], [sx + 0.90, sy + 1.02, sz - 0.55]], 0.22, 14, C.tinacoBeige);
      for (let t = -5; t <= 5; t++) {
        mbEquip.addTube([[sx + t * 0.15, sy + 0.96, sz - 0.42], [sx + t * 0.15, sy + 0.18, sz + 0.72]], 0.036, 8, C.solarBronze);
      }
    }
    for (const [hx, hy, hz] of [[-26.0, 21.16, 4.0], [-11.5, 24.66, 4.2], [21.5, 21.16, 4.2]]) {
      mbEquip.addBox(hx, hy + 0.58, hz, 1.70, 1.12, 1.15, C.hvacGray);
      mbEquip.addRing(hx - 0.38, hy + 1.15, hz, 0.06, 0.35, 0.08, 14, C.wroughtIron);
      mbEquip.addRing(hx + 0.38, hy + 1.15, hz, 0.06, 0.35, 0.08, 14, C.wroughtIron);
    }
  }

  // =========================================================================
  // 6. tree_wells_jacaranda — Off-asphalt stone tree wells, cast-iron grates,
  //    sleek benches, warm bollard lights & lush Jacaranda canopy trees!
  // =========================================================================
  {
    const pool = partGroups.tree_wells_jacaranda.pool;
    const mbWell = pool(MAT_CONCRETE, 6000);
    const mbMetal = pool(MAT_ARCHITECTURAL_METAL, 8000);
    const mbTree = pool(MAT_BOTANICAL, 32000);
    const mbGlow = pool(MAT_OLED, 3000);

    // Strictly clear of X=0 entrance_main and X=-23.0, -9.8, +22.5 cocheras!
    const jacarandaSpots = [
      [-28.2, 12.8, 7.8, C.jacarandaWarm, 131],
      [-16.2, 12.8, 8.2, C.jacarandaDeep, 231],
      [-5.2,  12.8, 7.6, C.jacarandaWarm, 331],
      [5.4,   12.8, 7.8, C.jacarandaWarm, 431],
      [14.2,  12.8, 8.0, C.primaveraGold, 531],
      [27.8,  12.8, 7.8, C.jacarandaDeep, 631],
      // Camellon median trees
      [-20.0, 19.3, 7.4, C.jacarandaWarm, 731],
      [-5.6,  19.3, 7.5, C.leafGreen, 831],
      [5.6,   19.3, 7.6, C.jacarandaWarm, 931],
      [20.0,  19.3, 7.4, C.primaveraGold, 1031],
      // South promenade trees
      [-13.5, 25.8, 7.5, C.jacarandaWarm, 1131],
      [13.5,  25.8, 7.5, C.leafGreen, 1231],
    ];

    for (const [tx, tz, th, blossomCol, seed] of jacarandaSpots) {
      mbWell.addRing(tx, 0.16, tz, 0.58, 0.82, 0.16, 14, C.travertineGold);
      mbMetal.addRing(tx, 0.168, tz, 0.25, 0.57, 0.025, 14, C.wroughtIron);
      for (let r = 0; r < 4; r++) {
        const ra = (Math.PI * 2 * r) / 4 + (seed % 5) * 0.4;
        mbTree.addTube([
          [tx + Math.cos(ra) * 0.44, 0.17, tz + Math.sin(ra) * 0.44],
          [tx + Math.cos(ra) * 0.22, 0.54, tz + Math.sin(ra) * 0.22],
          [tx, 1.18, tz],
        ], 0.075, 6, C.trunk);
      }
      mbTree.addTreeCluster(tx, 0.16, tz, 1, 0.5, th, C.trunk, blossomCol, {
        seed,
        trunkSegs: 9,
        canopyLatSegs: 7,
        canopyLonSegs: 10,
        groundY: 0.16,
      });
      mbTree.addSphere(tx + 0.42, th * 0.58, tz - 0.34, 1.35, 0.85, 1.25, 6, 8, C.leafGreen, { groundY: 0.16 });
    }

    // Contemporary Parota & Dark-Bronze Benches + Warm Bollard Luminaires
    for (const bx of [-18.8, 9.8, 17.6]) {
      mbMetal.addBox(bx, 0.42, 12.6, 1.75, 0.08, 0.54, C.parotaLouver);
      mbMetal.addBox(bx - 0.72, 0.27, 12.6, 0.14, 0.22, 0.50, C.bronzeExoskeleton);
      mbMetal.addBox(bx + 0.72, 0.27, 12.6, 0.14, 0.22, 0.50, C.bronzeExoskeleton);

      mbMetal.addCylinder(bx + 1.35, 0.16, 13.4, 0.09, 0.09, 0.82, 12, C.bronzeExoskeleton);
      mbGlow.addCylinder(bx + 1.35, 0.98, 13.4, 0.085, 0.085, 0.14, 12, C.oledGlow);
    }
  }

  // Register required child nodes + C169_Root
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

buildC169();
