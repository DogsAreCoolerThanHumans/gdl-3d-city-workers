#!/usr/bin/env node
/**
 * Wave-8 Landmark Builder: L131 — Estadio Panamericano Charros de Jalisco
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 *
 * Pure deterministic geometry generator using scripts/gltf_builder.mjs.
 * Target dimensionsM: { widthX: 88, heightY: 24, depthZ: 78 } | minY = 0.0000m
 * Features:
 *   - Grounded Y = 0.000m perimeter street & raised 0.160m Cantera stadium esplanade
 *     with ADA ramps, ceremonial home-plate stairs, and manicured emerald/clay baseball
 *     diamond (infield clay basepaths, pitcher's mound, home plate, bases, warning track)
 *   - Sweeping 210-degree multi-tier curved baseball grandstand seating bowl (lower
 *     field boxes, VIP suite concourse, upper deck), dugouts & outfield bleacher wall
 *   - 28 giant ribbed concrete/cantera exterior stadium colonnade bents, twin helical
 *     pedestrian ramp drums, and open home-plate concourse entry archways
 *   - Curved panoramic VIP skybox & press-box warm-lit glazing with bronze mullions
 *   - Cantilevered tensioned-steel curved stadium roof canopy + 24 radial space-frame
 *     trusses, 6 stadium floodlight pylons (warm amber LED arrays — ZERO blue!), and
 *     left-center Charros de Jalisco Jumbotron scoreboard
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

function addReliefGrid(mb, origin, uVec, vVec, nVec, nu, nv, dispFn, baseRgba, opts = {}) {
  const nxSteps = Math.max(2, Math.round(nu));
  const nySteps = Math.max(2, Math.round(nv));
  const [n0x, n0y, n0z] = norm3(nVec[0], nVec[1], nVec[2]);
  const cUV = cross3(uVec[0], uVec[1], uVec[2], vVec[0], vVec[1], vVec[2]);
  const flipWinding = dot3(cUV[0], cUV[1], cUV[2], n0x, n0y, n0z) < 0;

  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.32;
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
      const groundFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.8));
      const dirShade = ny < -0.25 ? 0.74 : ny > 0.55 ? 1.04 : 0.96;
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

/**
 * Multi-station smooth 3D lofted surface (~0.54 verts/tri) for curved stadium seating bowls,
 * exterior curved facades, VIP glazing bands, and cantilevered curved roof canopy!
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

      const h = Math.max(0, p[1]);
      const ao = 0.72 + 0.28 * (1.0 - Math.exp(-h / 4.0));
      const shade = clamp(ao * (0.82 + 0.22 * ny), 0.34, 1.10);
      const baseCol = opts.colorFn ? opts.colorFn(k / (m - 1), i / (nCols - 1), p, k, i) : rgba;
      mb.addVertex(p[0], Math.max(0.0, p[1]), p[2], nx, ny, nz, i * 0.5, k * 0.5, shadeColor(baseCol, shade));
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

function buildL131() {
  const entry = loadEntry("L131");
  const scene = new GltfSceneBuilder("L131_Estadio_Panamericano_Charros_De_Jalisco");

  // Strict Zero-Blue PBR Materials (matching entry.paletteHexes)
  const MAT_CONCRETE_STONE = scene.addMaterial("Stadium_Concrete_And_Cantera", {
    roughnessFactor: 0.84,
    metallicFactor: 0.03,
  });
  const MAT_TURF_CLAY = scene.addMaterial("Baseball_Diamond_Turf_And_Clay", {
    roughnessFactor: 0.88,
    metallicFactor: 0.02,
  });
  const MAT_STEEL_BRONZE = scene.addMaterial("Structural_Truss_And_Bronze", {
    roughnessFactor: 0.36,
    metallicFactor: 0.78,
  });
  const MAT_CANOPY = scene.addMaterial("Tensioned_Grandstand_Canopy", {
    roughnessFactor: 0.46,
    metallicFactor: 0.22,
  });
  const MAT_SUITE_GLASS = scene.addMaterial("Warm_Lit_VIP_Skybox_Glazing", {
    roughnessFactor: 0.18,
    metallicFactor: 0.15,
    emissiveFactor: [0.25, 0.15, 0.05],
  });
  const MAT_FLOODLIGHT = scene.addMaterial("Warm_Amber_Stadium_Floodlights", {
    roughnessFactor: 0.15,
    metallicFactor: 0.06,
    emissiveFactor: [0.98, 0.68, 0.26],
  });

  // Strict Zero-Blue Charros de Jalisco Warm Gold/Ivory/Emerald/Terracotta Palette
  const C = {
    asphalt: hexToLinear("#262320"),
    plazaStone: hexToLinear("#DCD6CC"),
    plazaTrim: hexToLinear("#A69B8D"),
    tactileYellow: hexToLinear("#E8AC18"),
    turfA: hexToLinear("#2D6A4F"),
    turfB: hexToLinear("#397A58"),
    infieldClay: hexToLinear("#B96B3F"),
    chalkLine: hexToLinear("#F2ECE1"),
    concreteLight: hexToLinear("#DCD6CC"),
    concreteRib: hexToLinear("#A69B8D"),
    charcoalSteel: hexToLinear("#524D47"),
    darkBronze: hexToLinear("#2B241E"),
    charrosGold: hexToLinear("#D8914E"),
    charrosOrange: hexToLinear("#FF6B00"),
    seatTerracotta: hexToLinear("#BD5432"),
    seatGold: hexToLinear("#D8914E"),
    seatEmerald: hexToLinear("#2D6A4F"),
    canopyIvory: hexToLinear("#EFE9DF"),
    warmGlass: hexToLinear("#F5BE6B"),
    floodGlow: hexToLinear("#FFE29E"),
    trunk: hexToLinear("#4A3222"),
    primaveraGold: hexToLinear("#DF9B28"),
    jacarandaWarm: hexToLinear("#B65A75"),
  };

  const childPartNames = entry.requiredParts.filter((p) => p !== `${entry.id}_Root`);
  const partGroups = {};
  for (const partName of childPartNames) {
    const grp = scene.createMeshGroup(partName);
    partGroups[partName] = { grp, pool: makePrimPool(grp) };
  }

  // Baseball Geometry Anchor:
  // Overall footprint: X in [-44, +44] (88m), Z in [-39, +39] (78m), Y in [0, 23.9] (24m)!
  // Home plate is at (0, 0.18, +13.0), pointing outfield toward -Z!
  // Bowl center of curvature is at (0, 0, +7.5), sweeping azimuth theta in [-0.62*PI .. +0.62*PI]
  // where theta = 0 is +Z (home-plate rotunda at Z = +7.5 + R), and ±0.62*PI extend down 1st & 3rd base lines!
  const BOWL_Z0 = 3.2;
  const THETA_MAX = Math.PI * 0.63;
  const bowlPt = (r, theta, y) => [
    Math.sin(theta) * r,
    y,
    BOWL_Z0 + Math.cos(theta) * r,
  ];

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps — Grounded Y=0.000m apron, raised 0.160m stadium
  //    banqueta & home-plate esplanade, ADA ramps, ceremonial stairs & full
  //    manicured baseball diamond turf, clay basepaths & pitcher's mound!
  // =========================================================================
  {
    const pool = partGroups.Plaza_Plinth_And_Steps.pool;
    const mbPlaza = pool(MAT_CONCRETE_STONE, 20000);
    const mbField = pool(MAT_TURF_CLAY, 24000);

    // A) Grounded Y = 0.000m Perimeter Street & Stadium Apron (X in [-44, +44], Z in [-39, +39])
    addReliefGrid(
      mbPlaza,
      [-44.0, 0.0, 39.0],
      [88.0, 0.0, 0.0],
      [0.0, 0.0, -78.0],
      [0, 1, 0],
      88,
      78,
      (u, v) => {
        const x = -44.0 + u * 88.0;
        const z = 39.0 - v * 78.0;
        const r = Math.hypot(x, z - BOWL_Z0);
        // Raised 0.160m concrete/cantera stadium promenade banqueta inside r < 40.5 or rectangular esplanade
        const inWalk = Math.abs(x) < 40.5 && Math.abs(z) < 35.8;
        if (!inWalk) return { d: 0.0, shade: 0.92 };
        // 4 Corner ADA wheelchair ramps at (±40.5, ±35.8)
        let y = 0.160;
        for (const [cx, cz] of [[-40.5, 35.8], [40.5, 35.8], [-40.5, -35.8], [40.5, -35.8]]) {
          const d = Math.max(Math.abs(x - cx), Math.abs(z - cz));
          if (d < 2.5) {
            const t = clamp(d / 2.5, 0.0, 1.0);
            y = Math.min(y, 0.008 + 0.152 * (t * t * (3 - 2 * t)));
          }
        }
        return { d: y, shade: r > 31.0 ? 1.0 : 0.96 };
      },
      C.plazaStone,
      {
        clampMinY: 0.0,
        aoStrength: 0.16,
        colorFn: (u, v) => {
          const x = -44.0 + u * 88.0;
          const z = 39.0 - v * 78.0;
          if (Math.abs(x) >= 40.5 || Math.abs(z) >= 35.8) return C.asphalt;
          return ((Math.floor(u * 44) + Math.floor(v * 39)) % 2 === 0) ? C.plazaStone : C.plazaTrim;
        },
      }
    );

    // Yellow ADA tactile dome pads at the 4 corner wheelchair ramps + home-plate ceremonial steps
    for (const [px, pz] of [[-39.2, 34.5], [39.2, 34.5], [-39.2, -34.5], [39.2, -34.5]]) {
      mbPlaza.addBox(px, 0.10, pz, 1.3, 0.03, 1.3, C.tactileYellow, { skipBottom: true });
    }
    // Monumental curved Home-Plate Rotunda Steps at +Z (theta in [-0.24..+0.24], R = 31.5..33.8)
    for (let st = 0; st < 5; st++) {
      const rStep = 33.6 - st * 0.45;
      const yStep = 0.16 + (st + 0.5) * 0.18;
      for (let k = -6; k < 6; k++) {
        const a0 = (k / 6) * 0.34;
        const a1 = ((k + 1) / 6) * 0.34;
        const pA = bowlPt(rStep, a0, yStep);
        const pB = bowlPt(rStep, a1, yStep);
        mbPlaza.addBox((pA[0] + pB[0]) * 0.5, yStep, (pA[2] + pB[2]) * 0.5, 1.9, 0.18, 0.55, C.charrosGold, {
          yaw: -(a0 + a1) * 0.5,
          skipBottom: true,
        });
      }
    }

    // B) Manicured Baseball Field Diamond, Mowed Emerald Turf, Clay Basepaths & Pitcher's Mound!
    //    Home plate at (0, +11.5), 1st base at (+9.5, +2.0), 2nd base at (0, -7.5), 3rd base at (-9.5, +2.0), Pitcher at (0, +2.0)
    addReliefGrid(
      mbField,
      [-30.0, 0.18, 15.0],
      [60.0, 0.0, 0.0],
      [0.0, 0.0, -47.0],
      [0, 1, 0],
      90,
      72,
      (u, v) => {
        const x = -30.0 + u * 60.0;
        const z = 15.0 - v * 47.0;
        // Pitcher's mound raised 0.26m at (0, +2.0)
        const dMound = Math.hypot(x, z - 2.0);
        const mound = dMound < 2.5 ? 0.26 * Math.cos((dMound / 2.5) * Math.PI * 0.5) : 0.0;
        return { d: mound, shade: 1.0 };
      },
      C.turfA,
      {
        groundY: 0.16,
        aoStrength: 0.10,
        colorFn: (u, v, p) => {
          const x = p[0], z = p[2];
          // Warning track arc near Z = -29 or R > 27
          if (z < -28.0 || Math.hypot(x, z - 6.5) > 25.5) return C.infieldClay;
          // Home-plate dirt circle & pitcher's mound dirt circle
          if (Math.hypot(x, z - 11.5) < 3.4 || Math.hypot(x, z - 2.0) < 2.5) return C.infieldClay;
          // Diamond basepaths: |x| + |z - 2.0| around 9.5!
          const l1 = Math.abs(x) + Math.abs(z - 2.0);
          if (l1 > 7.6 && l1 < 11.4 && z <= 12.2) return C.infieldClay;
          // Foul lines extending at 45 deg from (0, 11.5) toward (±X, -Z)
          const dz = 11.5 - z;
          if (dz > 0 && Math.abs(Math.abs(x) - dz) < 0.28) return C.chalkLine;
          // Diagonal mowed stadium grass checkerboard!
          const diag = (Math.floor((x + z) * 0.35) + Math.floor((x - z) * 0.35)) % 2 === 0;
          return diag ? C.turfA : C.turfB;
        },
      }
    );

    // Home plate, 1st/2nd/3rd white bases & pitcher's rubber
    for (const [bx, bz] of [[0, 11.5], [9.5, 2.0], [0, -7.5], [-9.5, 2.0], [0, 2.0]]) {
      mbPlaza.addBox(bx, 0.45, bz, 0.52, 0.06, 0.52, C.chalkLine, { yaw: Math.PI * 0.25, skipBottom: true });
    }
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume — Sweeping 210-Degree Multi-Tier Stepped
  //    Baseball Grandstand Seating Bowl, Concourse Massing, Dugouts & Outfield
  //    Charros de Jalisco Scoreboard Pavilion!
  // =========================================================================
  {
    const pool = partGroups.Primary_Architectural_Volume.pool;
    const mbBowl = pool(MAT_CONCRETE_STONE, 38000);

    // Stepped cross-section stations from inner field wall (R = 16.5m, Y = 0.20m)
    // up through Lower Bowl, VIP Concourse Deck, Upper Bowl, and Outer Backwall (R = 31.2m)!
    const bowlProfileRY = [
      [16.5, 0.20],
      [16.5, 1.35], // inner field padded wall
      [17.4, 1.55],
      [18.6, 2.35],
      [19.8, 3.15],
      [21.0, 3.95],
      [22.2, 4.75],
      [23.4, 5.55],
      [24.6, 6.35],
      [25.6, 7.15], // top of lower seating bowl
      [26.4, 7.20], // VIP skybox terrace walkway
      [26.5, 11.00], // VIP suite setback riser
      [27.5, 11.75], // upper deck row 1
      [28.5, 12.60],
      [29.5, 13.45],
      [30.5, 14.30],
      [31.4, 15.15],
      [32.2, 16.00],
      [33.0, 16.85], // top rim of upper grandstand!
      [33.6, 16.85],
      [33.6, 9.80],  // outer upper concourse drum wall
      [31.8, 9.60],
      [31.8, 0.20],  // lower concourse inner drum (broken by open home-plate portals? Wait: leave concourse open below Y=4.8 at theta~0!)
    ];

    // Build upper & seating bowl tiers cleanly as high-density shared-vertex polar loft (`96` azimuth steps!)
    const nAz = 136;
    const seatingStations = bowlProfileRY.slice(0, 21).map(([r, y]) => {
      const ring = [];
      for (let i = 0; i <= nAz; i++) {
        const u = i / nAz;
        const theta = -THETA_MAX + 2 * THETA_MAX * u;
        // Gently taper upper-deck height near the left/right foul-pole wingtips for authentic baseball stadium profile!
        const wingTaper = 1.0 - 0.26 * Math.pow(Math.abs(theta) / THETA_MAX, 3);
        const yy = y > 2.0 ? 1.35 + (y - 1.35) * wingTaper : y;
        ring.push(bowlPt(r, theta, yy));
      }
      return ring;
    });

    addLoftRings(mbBowl, seatingStations, C.concreteLight, {
      flipNormals: true,
      colorFn: (_v, u, _p, k, i) => {
        // Radial concrete stair aisles every 8 azimuth columns!
        if (i % 8 === 0) return C.concreteLight;
        if (k >= 2 && k <= 9) return (k % 2 === 0) ? C.seatEmerald : C.seatGold;
        if (k >= 12 && k <= 18) return (k % 2 === 0) ? C.seatTerracotta : C.seatGold;
        if (k === 0 || k === 1) return C.seatEmerald;
        return C.concreteRib;
      },
    });

    // Lower exterior concourse wall (split into Left Wing & Right Wing leaving a wide 12m OPEN Home-Plate Concourse Portal at +Z!)
    for (const [aStart, aEnd] of [[-THETA_MAX, -0.18], [0.18, THETA_MAX]]) {
      const subRings = [[31.8, 0.20], [31.8, 4.80], [31.8, 9.65], [33.6, 9.80]].map(([r, y]) => {
        const ring = [];
        for (let i = 0; i <= 40; i++) {
          const th = aStart + ((aEnd - aStart) * i) / 40;
          ring.push(bowlPt(r, th, y));
        }
        return ring;
      });
      addLoftRings(mbBowl, subRings, C.concreteLight, { flipNormals: true });
    }
    // Bridge spandrel above the open Home-Plate Portal (theta in [-0.18, +0.18], Y = 4.80..9.80m)
    const bridgeRings = [[31.8, 4.80], [31.8, 9.65], [33.6, 9.80]].map(([r, y]) => {
      const ring = [];
      for (let i = 0; i <= 16; i++) {
        const th = -0.18 + (0.36 * i) / 16;
        ring.push(bowlPt(r, th, y));
      }
      return ring;
    });
    addLoftRings(mbBowl, bridgeRings, C.charrosGold, { flipNormals: true });

    // End-cap radial wing walls at theta = ±THETA_MAX + 1st & 3rd Base Dugouts + Curved Outfield Home-Run Wall!
    for (const s of [-1, 1]) {
      const endP = bowlPt(25.0, s * THETA_MAX, 5.8);
      mbBowl.addBox(endP[0], 5.8, endP[2], 1.1, 11.4, 16.6, C.concreteRib, { yaw: s * THETA_MAX });
      // Field-level 1st & 3rd base team dugouts aligned parallel to foul lines!
      mbBowl.addBox(s * 12.8, 1.15, 3.8, 2.5, 2.0, 9.2, C.charcoalSteel, { yaw: -s * Math.PI * 0.25 });
    }

    // Curved Outfield Home-Run Wall & Bleacher Berm closing the -Z stadium arc (Z = -29.5..-33.0, X = -28..+28)
    const outfieldRings = [[0.20, 0], [2.85, 0], [2.85, 1.4], [0.20, 1.4]].map(([y, dr]) => {
      const ring = [];
      for (let i = 0; i <= 36; i++) {
        const u = -1 + (2 * i) / 36;
        const x = u * 29.5;
        const z = -30.5 + 8.5 * (u * u) - dr;
        ring.push([x, y, z]);
      }
      return ring;
    });
    addLoftRings(mbBowl, outfieldRings, C.seatEmerald);

    // Monumental Left-Center Charros de Jalisco Scoreboard Structure (X = -8.0, Z = -32.8, Y = 0.2..16.5m)
    mbBowl.addCylinder(-13.5, 0.16, -32.8, 0.55, 0.48, 15.8, 12, C.charcoalSteel);
    mbBowl.addCylinder(-2.5, 0.16, -32.8, 0.55, 0.48, 15.8, 12, C.charcoalSteel);
    mbBowl.addBox(-8.0, 11.4, -32.8, 13.6, 7.2, 1.1, C.darkBronze);
  }

  // =========================================================================
  // 3. Sculpted_Facade_Or_Colonade — 28 Giant Inclined Ribbed Stadium Bents,
  //    Home-Plate Triumphal Portico Arcade & Twin Helical Pedestrian Ramps!
  // =========================================================================
  {
    const pool = partGroups.Sculpted_Facade_Or_Colonade.pool;
    const mbCol = pool(MAT_CONCRETE_STONE, 24000);
    const mbSteel = pool(MAT_STEEL_BRONZE, 12000);

    // A) 28 Giant Inclined Structural Stadium Bents / Colonnade Piers around R = 34.4m!
    const nBents = 28;
    for (let b = 0; b <= nBents; b++) {
      const theta = -THETA_MAX + (2 * THETA_MAX * b) / nBents;
      const wingTaper = 1.0 - 0.24 * Math.pow(Math.abs(theta) / THETA_MAX, 3);
      const topH = 16.8 * wingTaper;
      const pBase = bowlPt(35.2, theta, 0.16);
      const pMid = bowlPt(34.2, theta, topH * 0.55);
      const pTop = bowlPt(33.4, theta, topH);

      mbCol.addTube([pBase, pMid, pTop], 0.46, 10, b % 2 === 0 ? C.concreteLight : C.charrosGold);
      // Lower concourse flying buttress tie
      mbSteel.addTube([bowlPt(35.0, theta, 4.8), bowlPt(32.0, theta, 7.2)], 0.22, 8, C.charcoalSteel);
    }

    // B) Monumental Home-Plate Entrance Rotunda Colonnade at +Z (Z ~ +39..+41m? Keep inside Z <= 38.5!)
    mbCol.addArcadeRow(0.0, 0.90, 39.2 - 3.6, 5, 3.2, 4.8, 0.85, 0.55, C.charrosGold, { groundY: 0.16 });

    // C) Twin Sculpted Helical Concrete Pedestrian Ramp Drums at Left & Right Wings (X = ±35.5, Z = +12.5)
    for (const s of [-1, 1]) {
      const rx = s * 35.8, rz = 13.0;
      // Central fluted concrete core drum
      mbCol.addCylinder(rx, 0.16, rz, 2.2, 2.1, 13.6, 20, C.concreteRib, { flutes: 10, rings: 5, groundY: 0.16 });
      // Helical ramp ribbon spiraling 2.2 turns from Y = 0.25m up to Y = 12.6m!
      const rampRings = [];
      const nSpiral = 64;
      for (let k = 0; k <= nSpiral; k++) {
        const t = k / nSpiral;
        const a = s * t * Math.PI * 2 * 2.1;
        const y = 0.25 + t * 12.4;
        const ca = Math.cos(a), sa = Math.sin(a);
        rampRings.push([
          [rx + ca * 2.2, y, rz + sa * 2.2],
          [rx + ca * 4.3, y, rz + sa * 4.3],
          [rx + ca * 4.3, Math.max(0.16, y - 0.35), rz + sa * 4.3],
          [rx + ca * 2.2, Math.max(0.16, y - 0.35), rz + sa * 2.2],
        ]);
      }
      addLoftRings(mbCol, rampRings, C.concreteLight, { flipNormals: s < 0 });
      // Outer helical handrail tube
      const railPts = [];
      for (let k = 0; k <= nSpiral; k++) {
        const t = k / nSpiral;
        const a = s * t * Math.PI * 2 * 2.1;
        railPts.push([rx + Math.cos(a) * 4.25, 1.25 + t * 12.4, rz + Math.sin(a) * 4.25]);
      }
      mbSteel.addTube(railPts, 0.06, 6, C.charrosGold);
    }
  }

  // =========================================================================
  // 4. Recessed_Glazing_And_Frames — Curved Panoramic VIP Skybox Suite Glazing,
  //    Press-Box Curtain Wall & Exterior Concourse Warm-Lit Window Bays!
  // =========================================================================
  {
    const pool = partGroups.Recessed_Glazing_And_Frames.pool;
    const mbGlass = pool(MAT_SUITE_GLASS, 16000);
    const mbFrame = pool(MAT_STEEL_BRONZE, 12000);

    // A) Inner Curved VIP Skybox & Press-Box Panoramic Glass Band facing the Diamond (R = 26.45m, Y = 7.3..10.8m)
    const nGlassCols = 72;
    const innerGlassRings = [7.35, 9.10, 10.85].map((y) => {
      const ring = [];
      for (let i = 0; i <= nGlassCols; i++) {
        const th = -THETA_MAX * 0.88 + (2 * THETA_MAX * 0.88 * i) / nGlassCols;
        ring.push(bowlPt(26.42, th, y));
      }
      return ring;
    });
    addLoftRings(mbGlass, innerGlassRings, C.warmGlass);

    // B) Outer Curved Concourse Warm-Lit Curtain Wall Glazing (R = 33.45m, Y = 5.2..9.4m)
    const outerGlassRings = [5.20, 7.30, 9.40].map((y) => {
      const ring = [];
      for (let i = 0; i <= nGlassCols; i++) {
        const th = -THETA_MAX * 0.90 + (2 * THETA_MAX * 0.90 * i) / nGlassCols;
        ring.push(bowlPt(33.42, th, y));
      }
      return ring;
    });
    addLoftRings(mbGlass, outerGlassRings, C.warmGlass, { flipNormals: true });

    // Vertical Bronze Mullion Frames every 3 azimuth steps on both inner & outer suite bands
    for (let i = 0; i <= nGlassCols; i += 3) {
      const th = -THETA_MAX * 0.88 + (2 * THETA_MAX * 0.88 * i) / nGlassCols;
      mbFrame.addTube([bowlPt(26.35, th, 7.30), bowlPt(26.35, th, 10.90)], 0.07, 6, C.darkBronze);
      mbFrame.addTube([bowlPt(33.50, th, 5.15), bowlPt(33.50, th, 9.45)], 0.08, 6, C.darkBronze);
    }
  }

  // =========================================================================
  // 5. Cornice_And_Parapet_Trim — Sweeping Curved Upper-Rim Fascia, Concourse
  //    Parapets, Seating Safety Rails & Tall Golden Baseball Foul Poles!
  // =========================================================================
  {
    const pool = partGroups.Cornice_And_Parapet_Trim.pool;
    const mbTrim = pool(MAT_CONCRETE_STONE, 12000);
    const mbMetal = pool(MAT_STEEL_BRONZE, 10000);

    // Sweeping Curved Upper Stadium Crown Cornice & Concourse Belt Moldings
    for (const [rad, baseH, col, tubeR] of [
      [33.8, 16.95, C.charrosGold, 0.34],
      [33.9, 9.85, C.concreteLight, 0.26],
      [26.2, 7.85, C.charrosGold, 0.16],
      [16.5, 1.42, C.charrosGold, 0.14],
    ]) {
      const pts = [];
      for (let i = 0; i <= 64; i++) {
        const th = -THETA_MAX + (2 * THETA_MAX * i) / 64;
        const taper = baseH > 12.0 ? (1.0 - 0.26 * Math.pow(Math.abs(th) / THETA_MAX, 3)) : 1.0;
        const yy = baseH > 2.0 ? 1.35 + (baseH - 1.35) * taper : baseH;
        pts.push(bowlPt(rad, th, yy));
      }
      mbTrim.addTube(pts, tubeR, 8, col);
    }

    // Tall Golden Left-Field & Right-Field Baseball Foul Poles with Mesh Wing Screens!
    for (const s of [-1, 1]) {
      const fx = s * 29.2, fz = -17.8;
      mbMetal.addCylinder(fx, 0.20, fz, 0.16, 0.12, 16.8, 12, C.tactileYellow);
      for (let y = 3.0; y <= 16.0; y += 1.3) {
        mbMetal.addBox(fx + s * 0.35, y, fz, 0.65, 0.06, 0.06, C.tactileYellow);
      }
      mbMetal.addBox(fx + s * 0.66, 9.5, fz, 0.07, 13.2, 0.07, C.tactileYellow);
    }
  }

  // =========================================================================
  // 6. Roof_Cupola_Or_Azotea_Detail — Cantilevered Curved Grandstand Canopy,
  //    24 Radial Space-Frame Steel Trusses, 6 Tall Warm-Amber Stadium
  //    Floodlight Pylons (maxY ~ 23.8m), and Warm-Lit Scoreboard Display!
  // =========================================================================
  {
    const pool = partGroups.Roof_Cupola_Or_Azotea_Detail.pool;
    const mbCanopy = pool(MAT_CANOPY, 24000);
    const mbTruss = pool(MAT_STEEL_BRONZE, 18000);
    const mbGlow = pool(MAT_FLOODLIGHT, 10000);

    // A) Cantilevered Curved Grandstand Shade Canopy (R from 21.5m inner drip edge out to 35.6m outer eave!)
    const nCanAz = 132;
    const canopyRadii = [21.5, 23.6, 25.8, 28.0, 30.4, 33.0, 35.6];
    const canopyStations = canopyRadii.map((r, idx) => {
      const ring = [];
      const archY = [19.4, 19.8, 20.05, 20.1, 19.75, 19.0, 17.8][idx];
      for (let i = 0; i <= nCanAz; i++) {
        const th = -THETA_MAX * 0.94 + (2 * THETA_MAX * 0.94 * i) / nCanAz;
        const taper = 1.0 - 0.18 * Math.pow(Math.abs(th) / THETA_MAX, 3);
        const corr = 0.10 * Math.sin(i * Math.PI);
        ring.push(bowlPt(r, th, archY * taper + corr));
      }
      return ring;
    });
    addLoftRings(mbCanopy, canopyStations, C.canopyIvory, { flipNormals: true });
    const soffitStations = canopyRadii.map((r, idx) => {
      const ring = [];
      const archY = [19.4, 19.8, 20.05, 20.1, 19.75, 19.0, 17.8][idx] - 0.18;
      for (let i = 0; i <= 88; i++) {
        const th = -THETA_MAX * 0.94 + (2 * THETA_MAX * 0.94 * i) / 88;
        const taper = 1.0 - 0.18 * Math.pow(Math.abs(th) / THETA_MAX, 3);
        ring.push(bowlPt(r, th, archY * taper));
      }
      return ring;
    });
    addLoftRings(mbCanopy, soffitStations, C.plazaStone, { flipNormals: false });

    // B) 24 Radial Cantilevered Space-Frame Steel Roof Trusses & Suspension Masts!
    const nTrusses = 24;
    for (let t = 0; t <= nTrusses; t++) {
      const th = -THETA_MAX * 0.92 + (2 * THETA_MAX * 0.92 * t) / nTrusses;
      const taper = 1.0 - 0.18 * Math.pow(Math.abs(th) / THETA_MAX, 3);
      const pRear = bowlPt(34.2, th, 16.5 * taper);
      const pMast = bowlPt(33.2, th, 21.6 * taper);
      const pTip = bowlPt(21.6, th, 19.3 * taper);
      mbTruss.addTube([pRear, pMast], 0.22, 8, C.charcoalSteel);
      mbTruss.addTube([pRear, bowlPt(27.5, th, 19.6 * taper), pTip], 0.16, 8, C.charcoalSteel);
      // Tension stay cable from mast peak to inner cantilever tip!
      mbTruss.addTube([pMast, pTip], 0.065, 6, C.charrosGold);
    }

    // C) 6 Towering Stadium Night-Game Floodlight Pylons (maxY = 23.85m — strictly Warm Amber/Gold LEDs, ZERO blue!)
    const lightTowers = [
      bowlPt(35.2, -0.78, 0),
      bowlPt(35.2, -0.26, 0),
      bowlPt(35.2, +0.26, 0),
      bowlPt(35.2, +0.78, 0),
      [-26.5, 0, -28.5],
      [26.5, 0, -28.5],
    ];
    for (const [lx, _ly, lz] of lightTowers) {
      mbTruss.addCylinder(lx, 0.16, lz, 0.48, 0.30, 22.2, 12, C.charcoalSteel);
      const yawToField = Math.atan2(-lx, -(lz - 2.0));
      mbTruss.addBox(lx, 22.8, lz, 4.2, 2.0, 0.45, C.darkBronze, { yaw: yawToField });
      // 12 warm-golden stadium LED projector lamps per bank
      for (let r = 0; r < 3; r++) {
        for (let c = -1.5; c <= 1.51; c += 1.0) {
          const ox = Math.cos(yawToField) * c;
          const oz = -Math.sin(yawToField) * c;
          mbGlow.addSphere(lx + ox, 22.15 + r * 0.62, lz + oz, 0.24, 0.20, 0.24, 6, 8, C.floodGlow);
        }
      }
    }

    // Glowing Warm-Amber Jumbotron Scoreboard Screen & Canopy Rim Accent Ribbon
    mbGlow.addBox(-8.0, 11.4, -32.2, 12.2, 5.8, 0.12, C.charrosOrange);
    mbGlow.addBox(-8.0, 15.6, -32.6, 8.4, 1.1, 0.40, C.floodGlow);
  }

  // =========================================================================
  // 7. Plaza_Bollards_Trees_Lamps — Perimeter Stone Bollards, Sculpted Bronze
  //    Charro Baseball Monument, 12 Recessed Plaza Trees & Boulevard Lamps!
  // =========================================================================
  {
    const pool = partGroups.Plaza_Bollards_Trees_Lamps.pool;
    const mbStone = pool(MAT_CONCRETE_STONE, 8000);
    const mbBronze = pool(MAT_STEEL_BRONZE, 10000);
    const mbTrees = pool(MAT_TURF_CLAY, 24000);
    const mbGlow = pool(MAT_FLOODLIGHT, 4000);

    // A) Sculpted Bronze Charros Baseball Pitcher Monument on the +Z Home-Plate Plaza (0, +38.0? Keep at Z = +37.2)
    mbStone.addCylinder(0.0, 0.16, 37.0, 1.45, 1.25, 1.30, 16, C.charrosGold);
    mbBronze.addLathe(0.0, 1.46, 37.0, [
      [0.42, 0.0], [0.26, 0.45], [0.34, 1.15], [0.46, 1.65], [0.20, 1.95], [0.24, 2.25], [0.48, 2.32], [0.0, 2.48],
    ], 16, C.darkBronze);

    // B) 24 Stadium Perimeter Bollards & 10 Boulevard Lamp Standards
    for (let k = -8; k <= 8; k++) {
      if (Math.abs(k) <= 1) continue;
      mbBronze.addLathe(k * 4.4, 0.16, 35.2, [[0.14, 0], [0.11, 0.18], [0.09, 0.88], [0.0, 0.96]], 8, C.darkBronze);
    }
    const lampCoords = [
      [-32, 34.5], [-16, 35.0], [16, 35.0], [32, 34.5],
      [-39.0, 18], [39.0, 18], [-39.0, -8], [39.0, -8], [-24, -34.5], [24, -34.5],
    ];
    for (const [lx, lz] of lampCoords) {
      mbBronze.addLathe(lx, 0.16, lz, [[0.20, 0], [0.14, 0.38], [0.08, 4.6], [0.16, 4.8]], 10, C.darkBronze);
      mbGlow.addSphere(lx, 5.05, lz, 0.24, 0.30, 0.24, 8, 10, C.floodGlow);
    }

    // C) 12 Lush Zapopan Primavera, Jacaranda & Emerald Ficus Trees in Recessed 0.16m Plaza Planter Rings!
    const treeCoords = [
      [-26.0, 33.0, C.primaveraGold, 101],
      [-37.0, 27.0, C.jacarandaWarm, 202],
      [26.0,  33.0, C.primaveraGold, 303],
      [37.0,  27.0, C.jacarandaWarm, 404],
      [-38.2, 2.0,  C.turfB, 505],
      [38.2,  2.0,  C.turfB, 606],
      [-37.5, -18.0, C.primaveraGold, 707],
      [37.5,  -18.0, C.primaveraGold, 808],
      [-32.0, -32.0, C.jacarandaWarm, 909],
      [32.0,  -32.0, C.jacarandaWarm, 1010],
      [-19.5, -33.5, C.turfB, 1111],
      [14.0,  -33.5, C.primaveraGold, 1212],
    ];
    for (const [tx, tz, folCol, seed] of treeCoords) {
      mbStone.addRing(tx, 0.16, tz, 0.65, 0.92, 0.26, 12, C.plazaTrim);
      mbTrees.addTreeCluster(tx, 0.18, tz, 1, 0.5, 7.6, C.trunk, folCol, {
        seed,
        trunkSegs: 8,
        canopyLatSegs: 6,
        canopyLonSegs: 9,
        groundY: 0.16,
      });
    }
  }

  // Register required child nodes + L131_Root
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

buildL131();
