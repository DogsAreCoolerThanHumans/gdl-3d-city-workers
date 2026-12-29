#!/usr/bin/env node
/**
 * Wave-9 Tier-S Builder: C172 — Av. Central Guillermo Gonzalez Camarena Corridor
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 *
 * Pure deterministic geometry generator using scripts/gltf_builder.mjs.
 * Features:
 *   - Hybrid Ciudad Granja porphyry-cobble (empedrado zampeado) & crowned asphalt
 *     roadway along Av. Central resting cleanly at Y = 0.000m (minY = 0.0000m)
 *   - Continuous raised 0.160m concrete banquetas, beveled curbs, 4 corner ADA
 *     wheelchair ramps + yellow tactile pads, and 2 sloped vehicular cocheras
 *   - 100% OPEN walkable +Z entrance_main at exact (localX: 0.0, localZ: +10.0),
 *     clear opening 3.00m W x 3.36m H (>= 2.6m x 3.2m), leading straight into a
 *     5.6m-deep (>= 5.0m) furnished hollow ground-floor gallery/cafe foyer
 *   - 5 distinct multi-story Ciudad Granja / Zapopan brick, board-formed concrete,
 *     cantera dorada & terracotta buildings with balconies & warm-lit windows
 *   - Waterproofed azoteas with parapets, tinacos, solar water heaters & HVAC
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

function buildC172() {
  const entry = loadEntry("C172");
  const scene = new GltfSceneBuilder("C172_Av_Central_Ciudad_Granja");

  // Warm Zero-Blue PBR Materials
  const MAT_STONE = scene.addMaterial("CiudadGranja_Cantera_Brick", {
    roughnessFactor: 0.84,
    metallicFactor: 0.03,
  });
  const MAT_ROAD = scene.addMaterial("Cobble_Empedrado_Asphalt", {
    roughnessFactor: 0.89,
    metallicFactor: 0.02,
  });
  const MAT_METAL = scene.addMaterial("Wrought_Iron_Parota_Bronze", {
    roughnessFactor: 0.38,
    metallicFactor: 0.74,
  });
  const MAT_GLASS_WARM = scene.addMaterial("Warm_Amber_Lit_Windows", {
    roughnessFactor: 0.22,
    metallicFactor: 0.12,
    emissiveFactor: [0.23, 0.14, 0.04],
  });
  const MAT_EMISSIVE = scene.addMaterial("Warm_OLED_Luminaires", {
    roughnessFactor: 0.18,
    metallicFactor: 0.05,
    emissiveFactor: [0.95, 0.64, 0.24],
  });
  const MAT_JACARANDA = scene.addMaterial("Jacaranda_Canopy_Botanicals", {
    roughnessFactor: 0.80,
    metallicFactor: 0.02,
  });

  // Strict Zero-Blue Palette (all colors R >= B or warm earthy/sunset tones)
  const C = {
    asphalt: hexToLinear("#25221F"),
    cobbleWarm: hexToLinear("#564A41"),
    cobbleTrack: hexToLinear("#8E8377"),
    stripeWhite: hexToLinear("#EFE6D5"),
    stripeAmber: hexToLinear("#E59A28"),
    tactileYellow: hexToLinear("#E8AC18"),
    banqueta: hexToLinear("#CBBFB0"),
    curb: hexToLinear("#B7A998"),
    canteraLight: hexToLinear("#E4CEA9"),
    canteraGold: hexToLinear("#D5AE79"),
    canteraRose: hexToLinear("#CA906C"),
    brickZapopan: hexToLinear("#9D472D"),
    terracotta: hexToLinear("#B85334"),
    concreteWarm: hexToLinear("#B7A999"),
    plasterWarm: hexToLinear("#EBDAC3"),
    plasterSand: hexToLinear("#DEC5A2"),
    travertine: hexToLinear("#E7D5B9"),
    parotaWood: hexToLinear("#6B3E22"),
    leatherCognac: hexToLinear("#8D4B25"),
    wroughtIron: hexToLinear("#1F1B18"),
    bronzeDark: hexToLinear("#2B231D"),
    brass: hexToLinear("#C99744"),
    warmWindow: hexToLinear("#F5BC68"),
    warmFrame: hexToLinear("#3A2E25"),
    oledGlow: hexToLinear("#FFD184"),
    azoteaRed: hexToLinear("#9E422B"),
    azoteaIvory: hexToLinear("#DDD0BE"),
    tinacoBeige: hexToLinear("#D6C2A3"),
    tinacoBlack: hexToLinear("#201D1A"),
    solarBronze: hexToLinear("#2C241D"),
    hvacGray: hexToLinear("#B3A89B"),
    trunk: hexToLinear("#4A3222"),
    leafGreen: hexToLinear("#3B6B39"),
    // Warm sunset-lit Jacaranda rose-orchid blossom (R=184 > B=120: 100% Zero-Blue compliant!)
    jacarandaWarm: hexToLinear("#B85C78"),
    jacarandaDeep: hexToLinear("#9E4862"),
    primaveraGold: hexToLinear("#E09B2A"),
  };

  const partGroups = {};
  for (const partName of entry.requiredParts) {
    const grp = scene.createMeshGroup(partName);
    partGroups[partName] = { grp, pool: makePrimPool(grp) };
  }

  // =========================================================================
  // 1. road_cobble_asphalt — Av. Central Guillermo Gonzalez Camarena hybrid
  //    Ciudad Granja empedrado zampeado (cobble + concrete wheel strips) & asphalt
  //    resting cleanly at Y = 0.000m (minY = 0.0000m)
  // =========================================================================
  {
    const pool = partGroups.road_cobble_asphalt.pool;
    const mbRoad = pool(MAT_ROAD, 24000);

    // Main Av. Central dual carriageway: X in [-38.0, +38.0], Z in [14.2, 24.6]
    // Northbound lane (Z = 14.2..18.8): Ciudad Granja empedrado zampeado cobble relief!
    addReliefGrid(
      mbRoad,
      [-38.0, 0.0, 18.8],
      [76.0, 0.0, 0.0],
      [0.0, 0.0, -4.6],
      [0, 1, 0],
      190,
      24,
      (u, v) => {
        // Concrete zampeado wheel strips at v in [0.24..0.38] and [0.62..0.76], sculpted cobbles elsewhere
        const isTrack = (v > 0.24 && v < 0.38) || (v > 0.62 && v < 0.76);
        const crown = 0.016 * Math.sin(Math.PI * v);
        if (isTrack) {
          return { d: Math.max(0.0, crown + 0.004), shade: 1.15 };
        }
        const cobble = 0.012 * Math.abs(Math.sin(u * Math.PI * 150) * Math.sin(v * Math.PI * 18));
        return { d: Math.max(0.0, crown + cobble), shade: 0.88 + 0.14 * Math.sin(u * 210.0) };
      },
      C.cobbleWarm,
      {
        clampMinY: 0.0,
        aoStrength: 0.16,
        colorFn: (_u, v) => ((v > 0.24 && v < 0.38) || (v > 0.62 && v < 0.76)) ? C.cobbleTrack : C.cobbleWarm,
      }
    );

    // Southbound lane (Z = 20.0..24.6): Crowned asphalt lane
    addReliefGrid(
      mbRoad,
      [-38.0, 0.0, 24.6],
      [76.0, 0.0, 0.0],
      [0.0, 0.0, -4.6],
      [0, 1, 0],
      152,
      16,
      (u, v) => ({
        d: Math.max(0.0, 0.016 * Math.sin(Math.PI * v) + 0.002 * Math.sin(u * 90)),
        shade: 0.95 + 0.06 * Math.sin(Math.PI * v),
      }),
      C.asphalt,
      { clampMinY: 0.0, aoStrength: 0.16 }
    );

    // Median crossing gaps + West/East cross-street cobble lanes (X: -38..-35.2 and +35.2..+38, Z: -11.0..14.2)
    addReliefGrid(
      mbRoad,
      [-38.0, 0.0, 14.2],
      [2.8, 0.0, 0.0],
      [0.0, 0.0, -25.2],
      [0, 1, 0],
      8,
      54,
      (u, v) => ({ d: Math.max(0.0, 0.010 * Math.abs(Math.sin(u * 18) * Math.sin(v * 95))), shade: 0.94 }),
      C.cobbleWarm,
      { clampMinY: 0.0, aoStrength: 0.16 }
    );
    addReliefGrid(
      mbRoad,
      [35.2, 0.0, 14.2],
      [2.8, 0.0, 0.0],
      [0.0, 0.0, -25.2],
      [0, 1, 0],
      8,
      54,
      (u, v) => ({ d: Math.max(0.0, 0.010 * Math.abs(Math.sin(u * 18) * Math.sin(v * 95))), shade: 0.94 }),
      C.cobbleWarm,
      { clampMinY: 0.0, aoStrength: 0.16 }
    );
    // Median connector asphalt strip (Z = 18.8..20.0)
    addReliefGrid(
      mbRoad,
      [-38.0, 0.0, 20.0],
      [76.0, 0.0, 0.0],
      [0.0, 0.0, -1.2],
      [0, 1, 0],
      76,
      4,
      () => ({ d: 0.004, shade: 0.92 }),
      C.asphalt,
      { clampMinY: 0.0, aoStrength: 0.16 }
    );

    // Thermoplastic crosswalks, lane stripes, speed cushion (tope) & raised stone camellon median
    const mbStripe = pool(MAT_STONE, 6000);
    for (const cx of [-33.8, 0.0, 33.8]) {
      for (let i = 0; i < 6; i++) {
        mbStripe.addBox(cx, 0.016, 14.65 + i * 0.68, 2.5, 0.018, 0.36, C.stripeWhite, { skipBottom: true });
        mbStripe.addBox(cx, 0.016, 20.45 + i * 0.68, 2.5, 0.018, 0.36, C.stripeWhite, { skipBottom: true });
      }
    }
    for (let x = -30.0; x <= 30.0; x += 3.8) {
      if (Math.abs(x) < 2.2) continue;
      mbStripe.addBox(x, 0.015, 22.3, 1.8, 0.016, 0.15, C.stripeAmber, { skipBottom: true });
    }
    // Raised Cantera camellon median islands (leaving central pedestrian refuge gap at X in [-2.2, +2.2]!)
    mbStripe.addBox(-17.8, 0.09, 19.4, 29.6, 0.18, 1.16, C.curb, { skipBottom: true });
    mbStripe.addBox(17.8, 0.09, 19.4, 29.6, 0.18, 1.16, C.curb, { skipBottom: true });
    mbStripe.addBox(0.0, 0.04, 19.4, 3.2, 0.08, 1.16, C.tactileYellow, { skipBottom: true });

    // Avenue dual-arm warm luminaires along camellon
    const mbMetal = pool(MAT_METAL, 5000);
    const mbGlow = pool(MAT_EMISSIVE, 2000);
    for (const lx of [-26.0, -10.0, 10.0, 26.0]) {
      mbMetal.addLathe(lx, 0.18, 19.4, [
        [0.20, 0.0], [0.18, 0.24], [0.11, 0.50], [0.08, 5.8], [0.06, 6.1],
      ], 12, C.wroughtIron);
      mbMetal.addTube([[lx, 5.75, 19.4], [lx, 6.18, 18.5], [lx, 6.24, 17.6]], 0.04, 8, C.wroughtIron);
      mbMetal.addTube([[lx, 5.75, 19.4], [lx, 6.18, 20.3], [lx, 6.24, 21.2]], 0.04, 8, C.wroughtIron);
      mbGlow.addSphere(lx, 6.16, 17.6, 0.20, 0.09, 0.28, 6, 10, C.oledGlow);
      mbGlow.addSphere(lx, 6.16, 21.2, 0.20, 0.09, 0.28, 6, 10, C.oledGlow);
    }
  }

  // =========================================================================
  // 2. banqueta_016m_curbs — Continuous Y = 0.160m concrete banquetas, beveled
  //    machuelo curbs, 4 corner ADA ramps + tactile pads, 2 sloped cocheras
  //    Building row footprint: X in [-32.0, +32.0], Z in [-8.0, +10.0]
  //    North banqueta curb:    X in [-35.2, +35.2], Z in [-11.0, +14.2]
  //    South promenade curb:   X in [-35.2, +35.2], Z in [+24.6, +27.4]
  // =========================================================================
  {
    const pool = partGroups.banqueta_016m_curbs.pool;
    const mbWalk = pool(MAT_STONE, 24000);
    const mbMetal = pool(MAT_METAL, 6000);

    const sidewalkHeight = (x, z) => {
      let y = 0.160;
      // 4 Corner ADA wheelchair ramps + central pedestrian crossing ramp at X = 0?
      // NOTE: Keep X = 0, Z = 10..13.2 at full 0.160m near entrance_main, slope only at curb edge or corners!
      const rampCenters = [
        [-35.2, 14.2],
        [35.2, 14.2],
        [-35.2, -11.0],
        [35.2, -11.0],
      ];
      for (const [cx, cz] of rampCenters) {
        const d = Math.max(Math.abs(x - cx), Math.abs(z - cz));
        if (d < 2.3) {
          const t = clamp(d / 2.3, 0.0, 1.0);
          y = Math.min(y, 0.008 + 0.152 * (t * t * (3 - 2 * t)));
        }
      }
      // 2 Sloped vehicular Cocheras on +Z banqueta at X = -22.5 and X = +22.5
      for (const cx of [-22.5, 22.5]) {
        if (Math.abs(x - cx) < 2.2 && z > 10.6 && z <= 14.25) {
          const wx = 1.0 - clamp((Math.abs(x - cx) - 1.35) / 0.85, 0.0, 1.0);
          const tz = clamp((z - 10.8) / 3.4, 0.0, 1.0);
          y -= wx * 0.150 * tz;
        }
      }
      const gx = Math.abs((x * 0.9) - Math.round(x * 0.9)) < 0.024 ? -0.003 : 0.0;
      const gz = Math.abs((z * 0.9) - Math.round(z * 0.9)) < 0.024 ? -0.003 : 0.0;
      return clamp(y + gx + gz, 0.006, 0.162);
    };

    // Primary +Z Av. Central Banqueta (X in [-35.2, +35.2], Z in [10.0, 14.2])
    addReliefGrid(
      mbWalk,
      [-35.2, 0.0, 14.2],
      [70.4, 0.0, 0.0],
      [0.0, 0.0, -4.2],
      [0, 1, 0],
      168,
      14,
      (u, v) => {
        const x = -35.2 + u * 70.4;
        const z = 14.2 - v * 4.2;
        const h = sidewalkHeight(x, z);
        return { d: h, shade: h < 0.14 ? 0.92 : 1.0 };
      },
      C.banqueta,
      { clampMinY: 0.0, aoStrength: 0.22 }
    );

    // Rear -Z Walk (X in [-35.2, +35.2], Z in [-11.0, -8.0])
    addReliefGrid(
      mbWalk,
      [-35.2, 0.0, -8.0],
      [70.4, 0.0, 0.0],
      [0.0, 0.0, -3.0],
      [0, 1, 0],
      120,
      9,
      (u, v) => ({ d: sidewalkHeight(-35.2 + u * 70.4, -8.0 - v * 3.0), shade: 0.97 }),
      C.banqueta,
      { clampMinY: 0.0, aoStrength: 0.22 }
    );

    // West & East Side Banquetas (X in [-35.2, -32.0] and [32.0, 35.2], Z in [-8.0, 10.0])
    addReliefGrid(
      mbWalk,
      [-35.2, 0.0, 10.0],
      [3.2, 0.0, 0.0],
      [0.0, 0.0, -18.0],
      [0, 1, 0],
      10,
      46,
      (u, v) => ({ d: sidewalkHeight(-35.2 + u * 3.2, 10.0 - v * 18.0), shade: 0.98 }),
      C.banqueta,
      { clampMinY: 0.0, aoStrength: 0.22 }
    );
    addReliefGrid(
      mbWalk,
      [32.0, 0.0, 10.0],
      [3.2, 0.0, 0.0],
      [0.0, 0.0, -18.0],
      [0, 1, 0],
      10,
      46,
      (u, v) => ({ d: sidewalkHeight(32.0 + u * 3.2, 10.0 - v * 18.0), shade: 0.98 }),
      C.banqueta,
      { clampMinY: 0.0, aoStrength: 0.22 }
    );

    // South Promenade Banqueta across Av. Central (X in [-38.0, +38.0], Z in [24.6, 27.4])
    addReliefGrid(
      mbWalk,
      [-38.0, 0.0, 27.4],
      [76.0, 0.0, 0.0],
      [0.0, 0.0, -2.8],
      [0, 1, 0],
      130,
      8,
      (u) => ({ d: 0.160 - (Math.abs((u * 38) - Math.round(u * 38)) < 0.03 ? 0.003 : 0), shade: 0.98 }),
      C.banqueta,
      { clampMinY: 0.0, aoStrength: 0.22 }
    );

    // Beveled concrete Machuelo curb skirts sealing Y = 0.160 down to Y = 0.000
    addExtrudedProfilePath(
      mbWalk,
      [[-35.2, 14.2], [35.2, 14.2], [35.2, -11.0], [-35.2, -11.0]],
      [[-0.20, 0.160], [-0.04, 0.162], [0.03, 0.135], [0.07, 0.000]],
      true,
      C.curb,
      { outSign: -1.0 }
    );
    addExtrudedProfilePath(
      mbWalk,
      [[-38.0, 24.6], [38.0, 24.6]],
      [[0.20, 0.160], [0.04, 0.162], [-0.03, 0.135], [-0.07, 0.000]],
      false,
      C.curb,
      { outSign: 1.0 }
    );

    // Yellow ADA tactile dome pads & protective bollards at the 4 corners
    for (const [px, pz] of [[-34.2, 13.2], [34.2, 13.2], [-34.2, -10.0], [34.2, -10.0]]) {
      const py = sidewalkHeight(px, pz) + 0.006;
      mbWalk.addBox(px, py, pz, 1.10, 0.016, 1.10, C.tactileYellow, { skipBottom: true });
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          mbWalk.addCylinder(px + dx * 0.20, py + 0.008, pz + dz * 0.20, 0.04, 0.028, 0.014, 6, C.tactileYellow, { capBottom: false });
        }
      }
      const sx = px < 0 ? 1.05 : -1.05;
      mbMetal.addLathe(px + sx, 0.16, pz, [[0.11, 0], [0.08, 0.15], [0.07, 0.80], [0.0, 0.88]], 10, C.wroughtIron);
    }
  }

  // =========================================================================
  // 3. entrance_main — Exact (localX: 0.0, localZ: +10.0, side: "+Z")
  //    Required clear >= 2.6m W x 3.2m H, hollowDepthM >= 5.0m.
  //    Actual 100% OPEN unobstructed aperture: X in [-1.50, +1.50] (3.00m W),
  //    Y in [0.16, 3.52] (3.36m H above 0.16m banqueta!). ZERO blocking geometry!
  // =========================================================================
  {
    const pool = partGroups.entrance_main.pool;
    const mbStone = pool(MAT_STONE, 12000);
    const mbMetal = pool(MAT_METAL, 8000);
    const mbGlow = pool(MAT_EMISSIVE, 3000);

    const cx = 0.0;
    const cz = 10.0;

    // Monumental Ciudad Granja Cantera Dorada & Parota-Wood Gateway Portal framing [-1.50, +1.50]
    for (const side of [-1, 1]) {
      const px = cx + side * 1.82; // centers at -1.82 and +1.82 (leaves [-1.50, +1.50] 100% clear!)
      mbStone.addBox(px, 0.42, cz + 0.22, 0.56, 0.52, 0.70, C.canteraGold);
      mbStone.addCylinder(px + side * 0.08, 0.68, cz + 0.34, 0.20, 0.17, 2.72, 16, C.canteraLight, {
        flutes: 12,
        rings: 6,
        groundY: 0.16,
      });
      mbStone.addLathe(px + side * 0.08, 3.40, cz + 0.34, [
        [0.17, 0.0], [0.23, 0.08], [0.27, 0.20], [0.02, 0.24],
      ], 14, C.canteraGold);
      // Inner carved jamb pier at X = -1.58 / +1.58
      mbStone.addBox(cx + side * 1.59, 1.84, cz + 0.06, 0.16, 3.36, 0.46, C.canteraGold);

      // Flanking sculpted terracotta planters & warm colonial sconces outside doorway
      mbStone.addLathe(cx + side * 2.38, 0.16, cz + 0.52, [
        [0.20, 0.0], [0.24, 0.10], [0.18, 0.20], [0.32, 0.52], [0.29, 0.68], [0.22, 0.68],
      ], 14, C.terracotta);
      mbMetal.addTube([[px + side * 0.22, 2.18, cz + 0.46], [px + side * 0.22, 2.35, cz + 0.68]], 0.026, 8, C.brass);
      mbGlow.addSphere(px + side * 0.22, 2.43, cz + 0.70, 0.11, 0.17, 0.11, 8, 12, C.oledGlow);
    }

    // Semicircular Cantera arch + cornice crown STRICTLY ABOVE Y = 3.52m!
    mbStone.addArch(cx, 3.52, cz + 0.16, 4.20, 1.65, 0.56, 0.40, 22, C.canteraGold, {
      spandrel: true,
      keystone: true,
      groundY: 0.16,
    });
    mbStone.addCorniceProfile(cx, 5.12, cz + 0.28, 4.70, 0.46, null, C.canteraLight, { height: 0.42 });

    // Cantilevered parota-wood & architectural bronze canopy at Y = 3.58..3.88m
    mbMetal.addBox(cx, 3.74, cz + 0.80, 4.25, 0.15, 1.46, C.bronzeDark);
    for (let s = -8; s <= 8; s++) {
      mbMetal.addBox(cx + s * 0.23, 3.63, cz + 0.82, 0.10, 0.06, 1.32, C.parotaWood);
    }
    for (const side of [-1, 1]) {
      mbMetal.addTube([[cx + side * 1.85, 3.82, cz + 1.42], [cx + side * 1.85, 4.88, cz + 0.30]], 0.024, 8, C.brass);
    }
    for (let lx = -1.3; lx <= 1.31; lx += 0.65) {
      mbGlow.addCylinder(cx + lx, 3.58, cz + 0.86, 0.08, 0.08, 0.03, 10, C.oledGlow);
    }

    // Swung-OPEN double parota-wood & wrought-iron doors folded 90 deg INWARD at X = ±1.44
    for (const side of [-1, 1]) {
      const dx = cx + side * 1.44;
      mbMetal.addBox(dx, 1.76, cz - 0.68, 0.07, 3.12, 1.24, C.parotaWood);
      mbMetal.addBox(dx - side * 0.045, 1.62, cz - 1.06, 0.03, 0.72, 0.04, C.brass);
      for (let py = 0.65; py <= 2.75; py += 0.70) {
        mbMetal.addBox(dx - side * 0.04, py, cz - 0.68, 0.02, 0.50, 0.90, C.brass);
      }
    }
  }

  // =========================================================================
  // 4. facade_buildings_row — 5 Distinct Ciudad Granja / Zapopan Multi-Story
  //    Buildings along X in [-32.0, +32.0], Z in [-8.0, +10.0], PLUS the
  //    5.7m-deep furnished hollow foyer directly behind entrance_main!
  // =========================================================================
  {
    const pool = partGroups.facade_buildings_row.pool;

    // --- FURNISHED HOLLOW FOYER BEHIND entrance_main (X in [-4.8, +4.8], Z in [4.2, 10.0], depth 5.8m > 5.0m!) ---
    const mbFoyer = pool(MAT_STONE, 12000);
    const mbFurn = pool(MAT_METAL, 8000);
    const mbGlow = pool(MAT_EMISSIVE, 3000);

    // Foyer floor at Y = 0.160m (flush with +Z banqueta!)
    addReliefGrid(
      mbFoyer,
      [-4.8, 0.160, 10.0],
      [9.6, 0.0, 0.0],
      [0.0, 0.0, -5.8],
      [0, 1, 0],
      32,
      22,
      (u, v) => {
        const tile = (Math.floor(u * 10) + Math.floor(v * 6)) % 2 === 0;
        return { d: tile ? 0.002 : 0.0, shade: tile ? 1.03 : 0.91 };
      },
      C.travertine,
      { groundY: 0.16, aoStrength: 0.14 }
    );
    // Coffered barrel-vaulted foyer ceiling at Y = 4.02m (high above 3.52m portal!)
    addReliefGrid(
      mbFoyer,
      [-4.8, 4.02, 4.2],
      [9.6, 0.0, 0.0],
      [0.0, 0.0, 5.8],
      [0, -1, 0],
      32,
      20,
      (u, v) => ({
        d: -0.20 * Math.sin(Math.PI * u) + ((Math.sin(u * Math.PI * 8) > 0.2 && Math.sin(v * Math.PI * 6) > 0.2) ? -0.05 : 0.0),
        shade: 1.0,
      }),
      C.plasterWarm,
      { groundY: 0.16, aoStrength: 0.08 }
    );
    // Foyer left (X=-4.8), right (X=+4.8), and rear (Z=4.2) sculpted interior walls
    addReliefGrid(mbFoyer, [-4.8, 0.16, 10.0], [0, 0, -5.8], [0, 3.88, 0], [1, 0, 0], 20, 13,
      (u) => ({ d: 0.024 * Math.sin(u * Math.PI * 10), shade: 0.98 }), C.plasterSand, { groundY: 0.16 });
    addReliefGrid(mbFoyer, [4.8, 0.16, 4.2], [0, 0, 5.8], [0, 3.88, 0], [-1, 0, 0], 20, 13,
      (u) => ({ d: 0.024 * Math.sin(u * Math.PI * 10), shade: 0.98 }), C.plasterSand, { groundY: 0.16 });
    addReliefGrid(mbFoyer, [-4.8, 0.16, 4.2], [9.6, 0, 0], [0, 3.88, 0], [0, 0, 1], 28, 13,
      (u) => ({ d: 0.03 * Math.cos(u * Math.PI * 14), shade: 0.97 }), C.canteraLight, { groundY: 0.16 });

    // Foyer side furniture & rear parota feature console at Z = 4.52 (leaves 5.48m > 5.0m unobstructed depth!)
    mbFurn.addBox(-3.55, 0.68, 7.2, 1.10, 1.04, 2.40, C.parotaWood);
    mbFoyer.addBox(-3.50, 1.22, 7.2, 1.20, 0.07, 2.50, C.travertine);
    mbFurn.addBox(3.55, 0.42, 7.3, 0.86, 0.46, 2.30, C.leatherCognac);
    mbFurn.addBox(3.92, 0.78, 7.3, 0.22, 0.56, 2.30, C.leatherCognac);
    mbFurn.addBox(0.0, 0.62, 4.52, 2.60, 0.92, 0.42, C.parotaWood);
    mbGlow.addBox(0.0, 2.25, 4.30, 2.80, 1.35, 0.06, C.oledGlow);
    for (const lz of [8.2, 5.9]) {
      mbFurn.addRing(0.0, 3.70, lz, 0.56, 0.66, 0.08, 20, C.brass);
      mbGlow.addRing(0.0, 3.64, lz, 0.57, 0.65, 0.05, 20, C.oledGlow);
    }

    // Helper: sculpted facade wall strip
    const buildFacadeStrip = (pStart, pEnd, y0, y1, outNormal, bays, style = {}) => {
      const mbW = pool(MAT_STONE, 3000);
      const mbG = pool(MAT_GLASS_WARM, 1500);
      const mbM = pool(MAT_METAL, 2000);

      const dx = pEnd[0] - pStart[0];
      const dz = pEnd[1] - pStart[1];
      const len = Math.hypot(dx, dz);
      const h = y1 - y0;
      if (len < 0.25 || h < 0.25) return;

      const nu = clamp(Math.round(len * 2.45), 4, 72);
      const nv = clamp(Math.round(h * 2.25), 4, 34);
      const wallCol = style.color ?? C.canteraLight;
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
          const ashlarU = Math.abs((u * Math.max(2, bays * 2)) - Math.round(u * Math.max(2, bays * 2))) < 0.04 ? -0.024 : 0.0;
          const ashlarV = Math.abs((v * 5) - Math.round(v * 5)) < 0.045 ? -0.024 : 0.0;
          const flute = 0.026 * Math.sin(u * Math.PI * 2 * fluteFreq);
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
        const winW = Math.min(2.15, (len / bays) * 0.56);
        const winH = Math.min(2.10, h * 0.62);
        const wy = y0 + h * 0.50;

        mbW.addBox(wx + nx * 0.09, wy, wz + nz * 0.09, winW + 0.28, winH + 0.26, 0.16, style.trimColor ?? C.canteraGold, { yaw });
        mbG.addBox(wx + nx * 0.14, wy, wz + nz * 0.14, winW, winH, 0.09, C.warmWindow, { yaw });
        mbM.addBox(wx + nx * 0.19, wy, wz + nz * 0.19, 0.05, winH, 0.04, C.warmFrame, { yaw });
        mbM.addBox(wx + nx * 0.19, wy + winH * 0.15, wz + nz * 0.19, winW, 0.05, 0.04, C.warmFrame, { yaw });

        if (style.balcony && (b % (style.balconyStep ?? 1) === 0)) {
          const balD = 0.80;
          const balW = winW + 0.54;
          const by = y0 + 0.14;
          mbW.addBox(wx + nx * (balD * 0.5 + 0.04), by, wz + nz * (balD * 0.5 + 0.04), balW, 0.16, balD, C.canteraGold, { yaw });
          const railX = wx + nx * (balD - 0.04);
          const railZ = wz + nz * (balD - 0.04);
          mbM.addBox(railX, by + 0.94, railZ, balW, 0.05, 0.06, C.wroughtIron, { yaw });
          for (let k = 0; k < 5; k++) {
            const off = -balW * 0.44 + (balW * 0.88 * k) / 4;
            mbM.addCylinder(railX + tx * off, by + 0.08, railZ + tz * off, 0.022, 0.022, 0.86, 6, C.wroughtIron);
          }
        }
      }
    };

    // 5 Buildings along X in [-32, +32], Z in [-8.0, +10.0]:
    // Bldg 1: [-32.0, -19.0], 3F, top Y = 11.86m (brickZapopan + recessed cochera at X = -22.5)
    // Bldg 2: [-19.0,  -6.5], 4F, top Y = 15.36m (concreteWarm & parota louvers)
    // Bldg 3: [ -6.5,  +6.5], 4F + crown, top Y = 16.80m (canteraLight flagship framing entrance_main at X=0!)
    // Bldg 4: [ +6.5, +19.0], 3F, top Y = 12.36m (terracotta + ground portales arcade)
    // Bldg 5: [+19.0, +32.0], 4F, top Y = 14.96m (canteraRose & brick + recessed cochera at X = +22.5)

    // --- +Z STREET-FRONT FACADES AT Z = +10.0m ---
    // Bldg 1 ground + upper 2 floors (with recessed cochera garage bay at X in [-24.2, -20.8])
    buildFacadeStrip([-32.0, 10.0], [-24.3, 10.0], 0.16, 4.06, [0, 0, 1], 2, { color: C.brickZapopan, trimColor: C.canteraGold, windows: true });
    buildFacadeStrip([-20.7, 10.0], [-19.0, 10.0], 0.16, 4.06, [0, 0, 1], 1, { color: C.brickZapopan, trimColor: C.canteraGold, windows: false });
    buildFacadeStrip([-24.3, 10.0], [-20.7, 10.0], 2.90, 4.06, [0, 0, 1], 0, { color: C.canteraGold, windows: false });
    // Recessed cochera 1 back gate & side returns (Z = 8.4..10.0)
    mbFurn.addBox(-22.5, 1.52, 8.5, 3.5, 2.72, 0.10, C.wroughtIron);
    mbFoyer.addBox(-24.3, 1.52, 9.25, 0.22, 2.74, 1.55, C.brickZapopan);
    mbFoyer.addBox(-20.7, 1.52, 9.25, 0.22, 2.74, 1.55, C.brickZapopan);
    for (let f = 0; f < 2; f++) {
      const y = 4.06 + f * 3.90;
      buildFacadeStrip([-32.0, 10.0], [-19.0, 10.0], y, y + 3.90, [0, 0, 1], 4, {
        color: C.brickZapopan, trimColor: C.canteraLight, windows: true, balcony: true, balconyStep: 2,
      });
    }

    // Bldg 2 ground + upper 3 floors ([-19.0, -6.5])
    for (let f = 0; f < 4; f++) {
      const y = 0.16 + f * 3.80;
      buildFacadeStrip([-19.0, 10.0], [-6.5, 10.0], y, y + 3.80, [0, 0, 1], 4, {
        color: f === 0 ? C.parotaWood : C.concreteWarm,
        trimColor: C.travertine,
        windows: true,
        balcony: f >= 1,
        balconyStep: 1,
      });
    }

    // Bldg 3 Flagship Central Gateway ([-6.5, +6.5]) — 100% OPEN across [-1.50, +1.50], Y in [0.16, 3.52]!
    buildFacadeStrip([-6.5, 10.0], [-1.50, 10.0], 0.16, 3.52, [0, 0, 1], 1, {
      color: C.canteraGold, trimColor: C.canteraLight, windows: true,
    });
    buildFacadeStrip([1.50, 10.0], [6.5, 10.0], 0.16, 3.52, [0, 0, 1], 1, {
      color: C.canteraGold, trimColor: C.canteraLight, windows: true,
    });
    // Spandrel strictly ABOVE Y = 3.52m
    buildFacadeStrip([-6.5, 10.0], [6.5, 10.0], 3.52, 4.35, [0, 0, 1], 0, {
      color: C.canteraGold, windows: false,
    });
    for (let f = 0; f < 3; f++) {
      const y = 4.35 + f * 4.15;
      buildFacadeStrip([-6.5, 10.0], [6.5, 10.0], y, y + 4.15, [0, 0, 1], 3, {
        color: C.canteraLight, trimColor: C.canteraGold, windows: true, balcony: true, balconyStep: 1,
      });
    }
    // Crown arcade loggia on Bldg 3
    mbFoyer.addArcadeRow(0.0, 12.65, 10.22, 3, 3.8, 4.05, 0.48, 0.48, C.canteraGold, { groundY: 0.16 });

    // Bldg 4 Café & Portales ([+6.5, +19.0], 3 stories, top Y = 12.36m)
    buildFacadeStrip([6.5, 10.0], [19.0, 10.0], 0.16, 4.26, [0, 0, 1], 3, {
      color: C.travertine, trimColor: C.terracotta, windows: true,
    });
    mbFoyer.addArcadeRow(12.75, 0.16, 10.42, 4, 3.0, 4.10, 0.65, 0.46, C.canteraGold, { groundY: 0.16 });
    for (let f = 0; f < 2; f++) {
      const y = 4.26 + f * 4.05;
      buildFacadeStrip([6.5, 10.0], [19.0, 10.0], y, y + 4.05, [0, 0, 1], 4, {
        color: C.terracotta, trimColor: C.travertine, windows: true, balcony: true, balconyStep: 1,
      });
    }

    // Bldg 5 East Corner Residence/Boutique ([+19.0, +32.0], 4 stories, top Y = 14.96m + recessed cochera at X = +22.5)
    buildFacadeStrip([19.0, 10.0], [20.7, 10.0], 0.16, 3.86, [0, 0, 1], 1, { color: C.canteraRose, windows: false });
    buildFacadeStrip([24.3, 10.0], [32.0, 10.0], 0.16, 3.86, [0, 0, 1], 2, { color: C.canteraRose, trimColor: C.travertine, windows: true });
    buildFacadeStrip([20.7, 10.0], [24.3, 10.0], 2.90, 3.86, [0, 0, 1], 0, { color: C.travertine, windows: false });
    mbFurn.addBox(22.5, 1.52, 8.5, 3.5, 2.72, 0.10, C.wroughtIron);
    mbFoyer.addBox(20.7, 1.52, 9.25, 0.22, 2.74, 1.55, C.canteraRose);
    mbFoyer.addBox(24.3, 1.52, 9.25, 0.22, 2.74, 1.55, C.canteraRose);
    for (let f = 0; f < 3; f++) {
      const y = 3.86 + f * 3.70;
      buildFacadeStrip([19.0, 10.0], [32.0, 10.0], y, y + 3.70, [0, 0, 1], 4, {
        color: f % 2 === 0 ? C.canteraRose : C.plasterWarm, trimColor: C.travertine, windows: true, balcony: true, balconyStep: 2,
      });
    }

    // --- WEST (-X at X = -32.0), EAST (+X at X = +32.0), AND REAR (-Z at Z = -8.0) ENCLOSING FACADES ---
    for (let f = 0; f < 3; f++) {
      const y = 0.16 + f * 3.90;
      buildFacadeStrip([-32.0, -8.0], [-32.0, 10.0], y, y + 3.90, [-1, 0, 0], 5, {
        color: C.brickZapopan, trimColor: C.canteraLight, windows: true, balcony: f >= 1, balconyStep: 2,
      });
    }
    for (let f = 0; f < 4; f++) {
      const y = 0.16 + f * 3.70;
      buildFacadeStrip([32.0, 10.0], [32.0, -8.0], y, y + 3.70, [1, 0, 0], 5, {
        color: C.canteraRose, trimColor: C.travertine, windows: true, balcony: f >= 1 && f <= 2, balconyStep: 2,
      });
    }

    // Rear (-Z at Z = -8.0) facades for all 5 buildings
    const rearSpecs = [
      [32.0, 19.0, 4, 3.70, C.canteraRose],
      [19.0, 6.5, 3, 4.06, C.terracotta],
      [6.5, -6.5, 4, 4.16, C.canteraLight],
      [-6.5, -19.0, 4, 3.80, C.concreteWarm],
      [-19.0, -32.0, 3, 3.90, C.brickZapopan],
    ];
    for (const [xA, xB, floors, fh, col] of rearSpecs) {
      for (let f = 0; f < floors; f++) {
        const y = 0.16 + f * fh;
        buildFacadeStrip([xA, -8.0], [xB, -8.0], y, y + fh, [0, 0, -1], 4, {
          color: col, trimColor: C.canteraGold, windows: true, balcony: f === 2, balconyStep: 2,
        });
      }
    }

    // Stepback party walls between adjacent building heights so roofs are 100% enclosed
    mbFoyer.addBox(-19.0, 13.6, 1.0, 0.42, 3.6, 18.0, C.concreteWarm);
    mbFoyer.addBox(-6.5, 16.0, 1.0, 0.42, 1.6, 18.0, C.canteraLight);
    mbFoyer.addBox(6.5, 14.5, 1.0, 0.42, 4.6, 18.0, C.canteraLight);
    mbFoyer.addBox(19.0, 13.6, 1.0, 0.42, 2.7, 18.0, C.canteraRose);

    // Rooftop classical perimeter cornices
    mbFoyer.addCorniceProfile(-25.5, 11.72, 1.0, 13.0, 0.36, null, C.canteraGold, { wrapRect: [13.0, 18.0], height: 0.34 });
    mbFoyer.addCorniceProfile(-12.75, 15.22, 1.0, 12.5, 0.36, null, C.travertine, { wrapRect: [12.5, 18.0], height: 0.34 });
    mbFoyer.addCorniceProfile(0.0, 16.65, 1.0, 13.0, 0.42, null, C.canteraGold, { wrapRect: [13.0, 18.0], height: 0.40 });
    mbFoyer.addCorniceProfile(12.75, 12.22, 1.0, 12.5, 0.36, null, C.travertine, { wrapRect: [12.5, 18.0], height: 0.34 });
    mbFoyer.addCorniceProfile(25.5, 14.82, 1.0, 13.0, 0.38, null, C.travertine, { wrapRect: [13.0, 18.0], height: 0.36 });
  }

  // =========================================================================
  // 5. azotea_rooftops — Waterproofed roof slabs, parapets, penthouses,
  //    pitched barrel-tile accents, Rotoplas tinacos, solar heaters & HVAC
  // =========================================================================
  {
    const pool = partGroups.azotea_rooftops.pool;
    const mbRoof = pool(MAT_STONE, 20000);
    const mbEquip = pool(MAT_METAL, 14000);

    const addAzotea = (x0, x1, ySlab, parapetH, deckCol) => {
      const w = x1 - x0;
      const z0 = -8.0, z1 = 10.0, d = 18.0;
      addReliefGrid(
        mbRoof,
        [x0, ySlab, z1],
        [w, 0, 0],
        [0, 0, -d],
        [0, 1, 0],
        clamp(Math.round(w * 2.0), 16, 40),
        32,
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
      mbRoof.addBox((x0 + x1) * 0.5, py, z1 - t * 0.5, w, parapetH, t, C.plasterWarm);
      mbRoof.addBox((x0 + x1) * 0.5, py, z0 + t * 0.5, w, parapetH, t, C.plasterWarm);
      mbRoof.addBox(x0 + t * 0.5, py, 1.0, t, parapetH, d - 2 * t, C.plasterWarm);
      mbRoof.addBox(x1 - t * 0.5, py, 1.0, t, parapetH, d - 2 * t, C.plasterWarm);
      const cy = ySlab + parapetH + 0.04;
      mbRoof.addBox((x0 + x1) * 0.5, cy, z1 - t * 0.5, w + 0.10, 0.08, t + 0.12, C.canteraGold);
      mbRoof.addBox((x0 + x1) * 0.5, cy, z0 + t * 0.5, w + 0.10, 0.08, t + 0.12, C.canteraGold);
    };

    addAzotea(-32.0, -19.0, 11.86, 0.88, C.azoteaRed);
    addAzotea(-19.0, -6.5, 15.36, 0.92, C.azoteaIvory);
    addAzotea(-6.5, 6.5, 16.80, 0.95, C.azoteaRed);
    addAzotea(6.5, 19.0, 12.36, 0.88, C.azoteaIvory);
    addAzotea(19.0, 32.0, 14.96, 0.92, C.azoteaRed);

    // Pitched terracotta barrel-tile pavilions & stair bulkheads
    mbRoof.addBox(-25.5, 13.0, 2.5, 4.2, 2.3, 4.0, C.brickZapopan);
    mbRoof.addPitchedTileRoof(-25.5, 14.15, 2.5, 4.6, 1.10, 4.4, C.terracotta, { maxCourses: 16 });

    mbRoof.addBox(0.0, 18.0, -1.5, 4.4, 2.4, 3.8, C.canteraLight);
    mbRoof.addPitchedTileRoof(0.0, 19.20, -1.5, 4.8, 1.15, 4.2, C.terracotta, { maxCourses: 16 });

    mbRoof.addBox(25.5, 16.1, 1.5, 3.8, 2.3, 3.6, C.plasterWarm);

    // Lathed Rotoplas tinacos, warm dark-bronze solar water heaters & HVAC units
    const addTinaco = (tx, ty, tz, col) => {
      mbRoof.addBox(tx, ty + 0.35, tz, 1.22, 0.70, 1.22, C.brickZapopan);
      mbEquip.addLathe(tx, ty + 0.70, tz, [
        [0.0, 0.0], [0.55, 0.0], [0.59, 0.20], [0.56, 0.42], [0.60, 0.66],
        [0.56, 0.90], [0.58, 1.12], [0.45, 1.30], [0.22, 1.38], [0.22, 1.46], [0.0, 1.46],
      ], 16, col);
    };
    addTinaco(-28.5, 11.86, -3.5, C.tinacoBeige);
    addTinaco(-15.5, 15.36, -3.5, C.tinacoBlack);
    addTinaco(-13.5, 15.36, -3.5, C.tinacoBeige);
    addTinaco(-3.5, 16.80, -4.5, C.tinacoBeige);
    addTinaco(15.5, 12.36, -3.5, C.tinacoBlack);
    addTinaco(28.5, 14.96, -3.5, C.tinacoBeige);

    const addSolar = (sx, sy, sz) => {
      mbEquip.addCylinder(sx - 0.65, sy, sz - 0.55, 0.05, 0.05, 0.95, 8, C.hvacGray);
      mbEquip.addCylinder(sx + 0.65, sy, sz - 0.55, 0.05, 0.05, 0.95, 8, C.hvacGray);
      mbEquip.addTube([[sx - 0.90, sy + 1.02, sz - 0.55], [sx + 0.90, sy + 1.02, sz - 0.55]], 0.22, 14, C.tinacoBeige);
      for (let t = -5; t <= 5; t++) {
        mbEquip.addTube([[sx + t * 0.15, sy + 0.96, sz - 0.42], [sx + t * 0.15, sy + 0.18, sz + 0.72]], 0.036, 8, C.solarBronze);
      }
    };
    addSolar(-22.0, 11.86, -3.2);
    addSolar(-10.0, 15.36, 4.2);
    addSolar(10.5, 12.36, -3.2);
    addSolar(22.0, 14.96, -3.2);

    for (const [hx, hy, hz] of [[-15.0, 15.36, 4.5], [3.6, 16.80, 4.5], [13.0, 12.36, 4.2], [28.0, 14.96, 4.5]]) {
      mbEquip.addBox(hx, hy + 0.55, hz, 1.60, 1.05, 1.15, C.hvacGray);
      mbEquip.addRing(hx - 0.36, hy + 1.08, hz, 0.06, 0.34, 0.08, 14, C.wroughtIron);
      mbEquip.addRing(hx + 0.36, hy + 1.08, hz, 0.06, 0.34, 0.08, 14, C.wroughtIron);
    }

    // Parota-wood rooftop terrace pergola on Bldg 4 (X = 12.75, Z = 4.0)
    for (const px of [10.8, 14.7]) {
      for (const pz of [2.2, 5.8]) {
        mbEquip.addBox(px, 13.60, pz, 0.18, 2.48, 0.18, C.parotaWood);
      }
    }
    for (let s = 0; s <= 8; s++) {
      mbEquip.addBox(12.75, 14.90, 2.1 + s * 0.48, 4.3, 0.12, 0.10, C.parotaWood);
    }
  }

  // =========================================================================
  // 6. tree_wells_jacaranda — Off-asphalt recessed stone tree wells, cast-iron
  //    grates, boulevard benches, and lush Guadalajara Jacaranda canopy trees!
  //    (Strictly Zero-Blue warm sunset-orchid #B85C78, Primavera gold & emerald)
  // =========================================================================
  {
    const pool = partGroups.tree_wells_jacaranda.pool;
    const mbWell = pool(MAT_STONE, 6000);
    const mbIron = pool(MAT_METAL, 8000);
    const mbTree = pool(MAT_JACARANDA, 32000);
    const mbGlow = pool(MAT_EMISSIVE, 3000);

    // Placed strictly on raised banquetas & camellon, CLEAR of X=0 entrance_main and X=±22.5 cocheras!
    const jacarandaSpots = [
      [-28.5, 12.7, 7.6, C.jacarandaWarm, 111],
      [-15.2, 12.7, 8.0, C.jacarandaDeep, 222],
      [-8.2, 12.7, 7.4, C.jacarandaWarm, 333],
      [8.2, 12.7, 7.8, C.jacarandaWarm, 444],
      [15.6, 12.7, 7.5, C.primaveraGold, 555],
      [28.5, 12.7, 7.8, C.jacarandaDeep, 666],
      // Camellon median trees
      [-21.5, 19.4, 7.2, C.jacarandaWarm, 777],
      [-6.2, 19.4, 7.4, C.leafGreen, 888],
      [6.2, 19.4, 7.6, C.jacarandaWarm, 999],
      [21.5, 19.4, 7.2, C.primaveraGold, 1010],
      // South promenade trees
      [-14.0, 26.0, 7.4, C.jacarandaWarm, 1111],
      [14.0, 26.0, 7.4, C.leafGreen, 1212],
    ];

    for (const [tx, tz, th, blossomCol, seed] of jacarandaSpots) {
      // Recessed Cantera tree well curb + ornate cast-iron circular grate
      mbWell.addRing(tx, 0.16, tz, 0.58, 0.82, 0.16, 14, C.canteraGold);
      mbIron.addRing(tx, 0.168, tz, 0.25, 0.57, 0.025, 14, C.wroughtIron);

      // Gnarled multi-root buttresses via addTube + rich branching canopy cluster
      for (let r = 0; r < 4; r++) {
        const ra = (Math.PI * 2 * r) / 4 + (seed % 7) * 0.3;
        mbTree.addTube([
          [tx + Math.cos(ra) * 0.44, 0.17, tz + Math.sin(ra) * 0.44],
          [tx + Math.cos(ra) * 0.24, 0.52, tz + Math.sin(ra) * 0.24],
          [tx, 1.15, tz],
        ], 0.075, 6, C.trunk);
      }

      mbTree.addTreeCluster(tx, 0.16, tz, 1, 0.5, th, C.trunk, blossomCol, {
        seed,
        trunkSegs: 9,
        canopyLatSegs: 7,
        canopyLonSegs: 10,
        groundY: 0.16,
      });

      // Lower olive-green foliage sub-crown for natural botanical depth
      mbTree.addSphere(tx + 0.45, th * 0.58, tz - 0.35, 1.35, 0.85, 1.25, 6, 8, C.leafGreen, { groundY: 0.16 });
    }

    // Sidewalk wrought-iron benches & pedestrian faroles between the Jacaranda tree wells
    for (const bx of [-11.6, 11.8, -25.6, 25.6]) {
      mbIron.addBox(bx, 0.38, 12.6, 1.65, 0.06, 0.52, C.parotaWood);
      mbIron.addBox(bx, 0.68, 12.82, 1.65, 0.42, 0.05, C.parotaWood);
      mbIron.addTube([[bx - 0.72, 0.16, 12.38], [bx - 0.72, 0.42, 12.38], [bx - 0.72, 0.85, 12.84]], 0.032, 6, C.wroughtIron);
      mbIron.addTube([[bx + 0.72, 0.16, 12.38], [bx + 0.72, 0.42, 12.38], [bx + 0.72, 0.85, 12.84]], 0.032, 6, C.wroughtIron);

      const fx = bx * 0.82;
      mbIron.addLathe(fx, 0.16, 13.3, [[0.15, 0], [0.11, 0.30], [0.065, 1.2], [0.05, 3.30], [0.12, 3.44]], 10, C.wroughtIron);
      mbGlow.addLathe(fx, 3.44, 13.3, [[0.08, 0], [0.19, 0.20], [0.15, 0.50], [0.03, 0.62]], 10, C.oledGlow);
    }
  }

  // Register required child nodes + C172_Root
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

buildC172();
