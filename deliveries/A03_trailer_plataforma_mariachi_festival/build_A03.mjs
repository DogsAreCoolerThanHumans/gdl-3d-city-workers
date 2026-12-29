#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: A03 - Trailer Plataforma Sonora Mariachi Festival
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Sculptural fidelity (Encuentro Internacional del Mariachi Mobile Concert Stage Rig, facing +Z):
 *   - 4.80 x 5.20 x 20.50 m articulated 18-wheeler sleeper tractor & unfolded hydraulic stage trailer
 *   - Grounded strictly at Y = 0.000 m across 18 X-lathed heavy treaded tires & 6 outrigger pads
 *   - Obsidian-and-gold Charro long-nose sleeper tractor cab, cathedral chrome grille & Texas bumper
 *   - Twin 3.95 m chrome exhaust stacks, polished cylindrical fuel tanks, fifth-wheel & air lines
 *   - Step-deck stage trailer with whisper generator, mahogany stage floor & Mariachi mic/instrument set
 *   - Unfolded left & right hydraulic wing decks expanding stage width to 4.80 m on 8 hydraulic rams
 *   - 4-tower 3D square-lattice aluminum overhead concert lighting truss gantry & arched PVC canopy
 *   - Twin J-curved 8-box flown line-array PA speaker towers + 8 dual-18 subwoofer cabinets
 *   - Twin rear concert stage stairs, guardrails, festive Jalisco banner & 24 moving-head spotlights
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD_ID = "A03";
const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");

const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards || []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function aoShade(y, ny, groundY = 0.0, aoStr = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 2.4));
  const dir = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.05 : 0.96;
  return clamp(gFade * dir * extra, 0.24, 1.06);
}

/**
 * X-axis lathe around horizontal axle line passing through (cx, cy, cz).
 */
function addLatheX(mb, cx, cy, cz, profileRX, segs, rgba, opts = {}) {
  const nSeg = Math.max(6, segs);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.36;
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
      const py = Math.max(0.0, cy + r0 * sa);
      const ny = nrBase * sa;
      const nz = nrBase * ca;
      mb.addVertex(
        cx + x0,
        py,
        cz + r0 * ca,
        nxBase,
        ny,
        nz,
        accum * 0.8,
        i / nSeg,
        shadeColor(rgba, aoShade(py, ny, groundY, aoStr, extra))
      );
    }

    const row1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const py = Math.max(0.0, cy + r1 * sa);
      const ny = nrBase * sa;
      const nz = nrBase * ca;
      mb.addVertex(
        cx + x1,
        py,
        cz + r1 * ca,
        nxBase,
        ny,
        nz,
        (accum + len) * 0.8,
        i / nSeg,
        shadeColor(rgba, aoShade(py, ny, groundY, aoStr, extra))
      );
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (deg0) mb.addTriangle(row0 + i, row1 + i, row1 + i + 1);
      else if (deg1) mb.addTriangle(row0 + i, row1 + i, row0 + i + 1);
      else mb.addQuad(row0 + i, row1 + i, row1 + i + 1, row0 + i + 1);
    }
    accum += len;
  }
}

/**
 * Z-axis lathe around longitudinal line passing through (cx, cy, cz).
 */
function addLatheZ(mb, cx, cy, cz, profileRZ, segs, rgba, opts = {}) {
  const nSeg = Math.max(6, segs);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.28;
  const extra = opts.extraAO ?? 1.0;

  let accum = 0.0;
  for (let s = 0; s < profileRZ.length - 1; s++) {
    const [r0, z0] = profileRZ[s];
    const [r1, z1] = profileRZ[s + 1];
    const dr = r1 - r0;
    const dz = z1 - z0;
    const len = Math.hypot(dr, dz);
    if (len < 1e-7) continue;

    const nzBase = -dr / len;
    const nrBase = dz / len;

    const row0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = cx + r0 * ca;
      const py = Math.max(0.0, cy + r0 * sa);
      const nx = nrBase * ca;
      const ny = nrBase * sa;
      mb.addVertex(px, py, cz + z0, nx, ny, nzBase, i / nSeg, accum * 0.8, shadeColor(rgba, aoShade(py, ny, groundY, aoStr, extra)));
    }

    const row1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = cx + r1 * ca;
      const py = Math.max(0.0, cy + r1 * sa);
      const nx = nrBase * ca;
      const ny = nrBase * sa;
      mb.addVertex(px, py, cz + z1, nx, ny, nzBase, i / nSeg, (accum + len) * 0.8, shadeColor(rgba, aoShade(py, ny, groundY, aoStr, extra)));
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (deg0) mb.addTriangle(row0 + i, row1 + i + 1, row1 + i);
      else if (deg1) mb.addTriangle(row0 + i, row0 + i + 1, row1 + i);
      else mb.addQuad(row0 + i, row0 + i + 1, row1 + i + 1, row1 + i);
    }
    accum += len;
  }
}

/**
 * Heavy 18-wheeler road tire & Alcoa chrome rim centered at (wx, rOuter, wz), grounded at Y = 0.0000 m.
 */
function addSemiWheel(mbTire, mbChrome, mbSteel, wx, wz, sideSign, rOuter, width, cols, isInnerDual = false) {
  const segs = 24; // Divisible by 4 -> exact Y = 0.0000 m at bottom contact!
  const hw = width * 0.5;
  const rRim = rOuter * 0.55;
  const rBead = rRim * 0.95;
  const rBulge = (rOuter + rRim) * 0.53;

  const tireProf = [
    [rBead, -hw * 0.84],
    [rBulge, -hw * 1.02],
    [rOuter - 0.018, -hw * 0.88],
    [rOuter, -hw * 0.62],
    [rOuter, hw * 0.62],
    [rOuter - 0.018, hw * 0.88],
    [rBulge, hw * 1.02],
    [rBead, hw * 0.84],
    [rBead, -hw * 0.84],
  ];
  addLatheX(mbTire, wx, rOuter, wz, tireProf, segs, cols.obsidian, { groundY: 0.0, aoStrength: 0.38 });

  // Upper/side shoulder tread lugs (skipping bottom contact patch)
  for (let k = 0; k < 14; k++) {
    const a = (TAU * k) / 14;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    if (sa < -0.82) continue;
    mbTire.addBox(
      wx,
      rOuter + (rOuter - 0.003) * sa,
      wz + (rOuter - 0.003) * ca,
      width * 0.72,
      0.018 + 0.028 * Math.abs(ca),
      0.018 + 0.028 * Math.abs(sa),
      shadeColor(cols.obsidian, 0.86),
      { groundY: 0.0 }
    );
  }

  const rawRim = [
    [0.08, -hw * 0.68],
    [rRim, -hw * 0.76],
    [rRim * 0.80, 0.0],
    [rRim, hw * 0.76],
    [0.08, hw * 0.68],
  ];
  const rimProf = sideSign < 0 ? rawRim.slice().reverse().map(([r, x]) => [r, -x]) : rawRim;
  addLatheX(isInnerDual ? mbSteel : mbChrome, wx, rOuter, wz, rimProf, 18, isInnerDual ? cols.darkChassis : cols.chrome, {
    groundY: 0.0,
    aoStrength: 0.22,
  });

  if (!isInnerDual) {
    const xHub = wx + sideSign * hw * 0.42;
    mbChrome.addBox(xHub, rOuter, wz, 0.12, 0.13, 0.13, cols.charroGold, { groundY: 0.0 });
    for (let b = 0; b < 10; b++) {
      const a = (TAU * b) / 10;
      mbChrome.addBox(
        xHub + sideSign * 0.02,
        rOuter + 0.145 * Math.sin(a),
        wz + 0.145 * Math.cos(a),
        0.025,
        0.022,
        0.022,
        cols.chrome,
        { groundY: 0.0 }
      );
    }
  }
}

/**
 * Builds a 3D 4-chord square-section aluminum concert box-truss beam between pA and pB!
 */
function addBoxTruss(mbAlum, pA, pB, halfSize, bays, colAlum, groundY = 1.3) {
  const dx = pB[0] - pA[0];
  const dy = pB[1] - pA[1];
  const dz = pB[2] - pA[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const tx = dx / len, ty = dy / len, tz = dz / len;

  let ux = 0, uy = 1, uz = 0;
  if (Math.abs(ty) > 0.9) {
    ux = 1;
    uy = 0;
    uz = 0;
  }
  let vx = ty * uz - tz * uy;
  let vy = tz * ux - tx * uz;
  let vz = tx * uy - ty * ux;
  const vl = Math.hypot(vx, vy, vz) || 1;
  vx /= vl; vy /= vl; vz /= vl;
  ux = vy * tz - vz * ty;
  uy = vz * tx - vx * tz;
  uz = vx * ty - vy * tx;

  const corners = [
    [-halfSize, -halfSize],
    [halfSize, -halfSize],
    [halfSize, halfSize],
    [-halfSize, halfSize],
  ];

  const ptAt = (s, cIdx) => {
    const [cu, cv] = corners[cIdx];
    return [
      pA[0] + dx * s + ux * cu + vx * cv,
      pA[1] + dy * s + uy * cu + vy * cv,
      pA[2] + dz * s + uz * cu + vz * cv,
    ];
  };

  for (let c = 0; c < 4; c++) {
    mbAlum.addTube([ptAt(0, c), ptAt(1, c)], 0.024, 6, colAlum, { groundY, aoStrength: 0.16 });
  }

  for (let f = 0; f < 4; f++) {
    const c0 = f;
    const c1 = (f + 1) % 4;
    const zigPts = [];
    for (let b = 0; b <= bays; b++) {
      const s = b / bays;
      zigPts.push(ptAt(s, b % 2 === 0 ? c0 : c1));
    }
    mbAlum.addTube(zigPts, 0.013, 5, shadeColor(colAlum, 0.94), { groundY, aoStrength: 0.18 });
  }

  // Square collar rungs at every bay station
  for (let b = 0; b <= bays; b += 2) {
    const s = b / bays;
    mbAlum.addTube([ptAt(s, 0), ptAt(s, 1), ptAt(s, 2), ptAt(s, 3), ptAt(s, 0)], 0.012, 4, colAlum, {
      groundY,
    });
  }
}

function buildA03() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("A03_Trailer_Plataforma_Sonora_Mariachi_Festival");

  // Festive Concert Rig & Charro Semi-Truck PBR Materials (Strict Zero-Blue!)
  const matObsidianPaint = scene.addMaterial("Negro_Obsidiana_Charro_Cabina", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.30,
  });
  const matChrome = scene.addMaterial("Cromo_Parrilla_Escapes_Rines", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.94,
    roughnessFactor: 0.15,
  });
  const matAlumTruss = scene.addMaterial("Aluminio_Truss_Escenario", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.26,
  });
  const matCharroGold = scene.addMaterial("Oro_Botonadura_Y_Laton", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.26,
  });
  const matStageWood = scene.addMaterial("Madera_Parota_Tarima_Mariachi", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.56,
  });
  const matRubberChassis = scene.addMaterial("Caucho_Chasis_Y_Bocinas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.82,
  });
  const matFestiveCloth = scene.addMaterial("Lona_Festiva_Jalisco_Mariachi", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.62,
  });
  const matSmokedGlass = scene.addMaterial("Cristal_Bronce_Ahumado_Tractor", {
    baseColorFactor: [1, 0.90, 0.76, 0.82],
    metallicFactor: 0.20,
    roughnessFactor: 0.14,
    alphaMode: "BLEND",
  });
  const matStageGlow = scene.addMaterial("Reflectores_Ambar_Concierto", {
    baseColorFactor: [1, 0.88, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.18],
  });

  // Zero-Blue Linear Palette matching WORK_QUEUE.json paletteHexes
  const cols = {
    obsidian: hexToLinear("#2B2624"),
    darkChassis: hexToLinear("#38322F"),
    mariachiOrange: hexToLinear("#FF6B00"),
    charroGold: hexToLinear("#E8B73F"),
    jaliscoCrimson: hexToLinear("#C83226"),
    ivoryCream: hexToLinear("#F4EAD8"),
    parotaStage: hexToLinear("#6B4423"),
    chrome: hexToLinear("#ECE7DF"),
    alumTruss: hexToLinear("#D5D0C8"),
    smokedGlass: hexToLinear("#3D3228", 0.82),
    amberLight: hexToLinear("#FFB74D"),
  };

  const rWheel = 0.52;
  const stageY = 1.28;

  const childNodes = [];

  // =========================================================================
  // PART 1: LongNose_Tractor_Cab (Charro Black & Gold Sleeper Semi-Tractor)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("LongNose_Tractor_Cab");
    const mbBody = grp.addPrimitive(matObsidianPaint, "longnose_tractor_hood_cab_sleeper");
    const mbChrome = grp.addPrimitive(matChrome, "cathedral_grille_texas_bumper_mirrors");
    const mbGold = grp.addPrimitive(matCharroGold, "charro_gold_filigree_and_horns");
    const mbGlass = grp.addPrimitive(matSmokedGlass, "tractor_windshield_and_sleeper_glass");

    // 1. Long Conventional Engine Hood (Z = +7.30..+10.05 m, tapering forward from width 1.66 -> 1.38 m)
    mbBody.addBox(0, 1.38, 8.68, 1.54, 1.12, 2.74, cols.obsidian, { groundY: 0.0, aoStrength: 0.24 });
    // Sculpted rounded hood crown & golden charro center spine molding
    mbBody.addCylinder(0, 1.92, 7.32, 0.76, 0.68, 0.02, 10, cols.obsidian, { groundY: 1.5 });
    mbGold.addBox(0, 1.96, 8.70, 0.08, 0.05, 2.72, cols.charroGold, { groundY: 1.5 });
    // Charro gold & Jalisco crimson side hood belt stripes
    for (const sx of [-1, 1]) {
      mbGold.addBox(sx * 0.78, 1.58, 8.65, 0.03, 0.09, 2.65, cols.charroGold, { groundY: 1.0 });
      mbBody.addBox(sx * 0.782, 1.48, 8.65, 0.03, 0.07, 2.65, cols.jaliscoCrimson, { groundY: 1.0 });

      // Swept Front Wheel Fenders & Dual Chrome Quad-Beam Headlight Pods (Z = +8.2..+9.95 m)
      const fArch = [];
      for (let i = 0; i <= 10; i++) {
        const a = (Math.PI * i) / 10;
        fArch.push([sx * 1.04, rWheel + 0.06 + 0.58 * Math.sin(a), 8.85 + 0.68 * Math.cos(a)]);
      }
      mbBody.addTube(fArch, 0.22, 8, cols.obsidian, { groundY: 0.0 });
      mbChrome.addBox(sx * 1.05, 0.98, 9.88, 0.34, 0.20, 0.24, cols.chrome, { groundY: 0.0 });
    }

    // Towering Chrome Cathedral Radiator Grille (Z = +10.06 m) + 11 Vertical Chrome Louvers + Golden Sombrero Crest!
    mbChrome.addBox(0, 1.38, 10.06, 1.34, 1.14, 0.08, cols.chrome, { groundY: 0.0 });
    mbBody.addBox(0, 1.36, 10.08, 1.18, 0.98, 0.06, cols.obsidian, { groundY: 0.0 });
    for (let g = -5; g <= 5; g++) {
      mbChrome.addBox(g * 0.105, 1.36, 10.11, 0.032, 0.96, 0.04, cols.chrome, { groundY: 0.0 });
    }
    mbGold.addCylinder(0, 1.96, 10.04, 0.12, 0.04, 0.09, 10, cols.charroGold, { groundY: 1.8 });

    // Deep-Drop Polished Chrome Texas Front Bumper (Z = +10.08..+10.24 m, Y = 0.24..0.68 m)
    mbChrome.addBox(0, 0.46, 10.16, 2.46, 0.44, 0.16, cols.chrome, { groundY: 0.0, aoStrength: 0.20 });
    mbGold.addBox(0, 0.46, 10.245, 0.34, 0.16, 0.015, cols.charroGold, { groundY: 0.0 });

    // 2. Day-Cab Compartment (Z = +6.05..+7.35 m, width = 2.24 m, Y = 0.84..2.78 m) + Chrome Sun Visor
    mbBody.addBox(0, 1.81, 6.70, 2.22, 1.94, 1.32, cols.obsidian, { groundY: 0.0, aoStrength: 0.24 });
    // Split 2-pane smoked-bronze windshield + central chrome divider post + external stainless drop-visor!
    for (const sx of [-0.52, 0.52]) {
      mbGlass.addBox(sx, 2.26, 7.36, 0.92, 0.62, 0.06, cols.smokedGlass, { groundY: 2.0 });
    }
    mbChrome.addBox(0, 2.26, 7.38, 0.06, 0.64, 0.06, cols.chrome, { groundY: 2.0 });
    mbChrome.addBox(0, 2.62, 7.46, 2.24, 0.18, 0.24, cols.chrome, { groundY: 2.5 });

    // Side cab windows, chrome external cylindrical air cleaners & West-Coast chrome door mirrors
    for (const sx of [-1, 1]) {
      mbGlass.addBox(sx * 1.115, 2.22, 6.72, 0.04, 0.58, 0.86, cols.smokedGlass, { groundY: 2.0 });
      // External chrome vortex air-cleaner canister ahead of cab door
      mbChrome.addCylinder(sx * 1.04, 1.24, 7.26, 0.15, 0.15, 0.82, 12, cols.chrome, { groundY: 1.0 });
      mbChrome.addCylinder(sx * 1.04, 2.06, 7.26, 0.16, 0.08, 0.12, 12, cols.charroGold, { groundY: 2.0 });

      // West-Coast C-loop chrome mirrors (X = +/- 1.27 m)
      mbChrome.addTube(
        [
          [sx * 1.11, 2.48, 7.12],
          [sx * 1.26, 2.46, 7.16],
          [sx * 1.26, 1.84, 7.16],
          [sx * 1.11, 1.82, 7.10],
        ],
        0.015,
        5,
        cols.chrome,
        { groundY: 1.8 }
      );
      mbChrome.addBox(sx * 1.26, 2.16, 7.16, 0.04, 0.44, 0.18, cols.chrome, { groundY: 1.8 });
    }

    // 3. High-Roof Aerodyne Charro Sleeper Cabin (Z = +4.25..+6.08 m, width = 2.38 m, Y = 0.84..3.76 m!)
    mbBody.addBox(0, 2.12, 5.16, 2.38, 2.56, 1.84, cols.obsidian, { groundY: 0.0, aoStrength: 0.24 });
    // Sculpted aerodynamic sleeper roof crown + golden charro scrollwork bands!
    mbBody.addBox(0, 3.56, 5.16, 2.22, 0.36, 1.72, cols.obsidian, { groundY: 3.0 });
    for (const sx of [-1, 1]) {
      mbGold.addBox(sx * 1.195, 1.62, 5.16, 0.03, 0.12, 1.80, cols.charroGold, { groundY: 1.0 });
      mbBody.addBox(sx * 1.196, 1.50, 5.16, 0.03, 0.08, 1.80, cols.jaliscoCrimson, { groundY: 1.0 });
      mbGold.addBox(sx * 1.195, 3.12, 5.16, 0.03, 0.08, 1.76, cols.ivoryCream, { groundY: 3.0 });
      // Upper vista sleeper berth window + lower luggage access door
      mbGlass.addBox(sx * 1.192, 2.74, 5.16, 0.04, 0.42, 0.68, cols.smokedGlass, { groundY: 2.5 });
    }
    // Dual roof-mounted brass/chrome train air horns
    for (const hx of [-0.72, 0.72]) {
      addLatheZ(
        mbGold,
        hx,
        3.78,
        5.85,
        [
          [0.0, -0.35],
          [0.028, -0.32],
          [0.025, 0.18],
          [0.068, 0.36],
          [0.0, 0.36],
        ],
        10,
        cols.charroGold,
        { groundY: 3.5 }
      );
    }

    childNodes.push(scene.addNode({ name: "LongNose_Tractor_Cab", mesh: grp.index }));
  }

  // =========================================================================
  // PART 2: Tractor_Tandem_Axles_And_Pipes (18 Semi Wheels, Frame, Tanks & Pipes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Tractor_Tandem_Axles_And_Pipes");
    const mbTire = grp.addPrimitive(matRubberChassis, "eighteen_wheeler_tires_and_chassis");
    const mbChrome = grp.addPrimitive(matChrome, "exhaust_stacks_fuel_tanks_alcoa_rims");
    const mbGold = grp.addPrimitive(matCharroGold, "hub_caps_and_coiled_air_lines");

    // Tractor Ladder-Frame Chassis Rails (Z = +2.65..+10.05 m) & Fifth-Wheel Hitch Plate (Z = +3.95 m)
    for (const sx of [-0.44, 0.44]) {
      mbTire.addBox(sx, 0.76, 6.35, 0.09, 0.24, 7.40, cols.darkChassis, { groundY: 0.0 });
    }
    mbTire.addCylinder(0, 1.04, 3.95, 0.52, 0.50, 0.12, 14, cols.darkChassis, { groundY: 1.0 });
    // Coiled crimson & amber gladhand air-brake hoses linking sleeper back to trailer gooseneck!
    for (const [hx, hCol] of [[-0.24, cols.jaliscoCrimson], [0.24, cols.charroGold]]) {
      const hosePts = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        hosePts.push([
          hx + 0.06 * Math.sin(t * TAU * 3),
          1.65 - 0.35 * Math.sin(Math.PI * t),
          4.24 - t * 0.55,
        ]);
      }
      mbGold.addTube(hosePts, 0.020, 5, hCol, { groundY: 1.2 });
    }

    // Twin Polished Chrome Cylindrical Diesel Fuel Tanks & Diamond-Plate Cab Steps (X = +/- 0.98 m, Z = +6.15 m)
    for (const sx of [-1, 1]) {
      addLatheZ(
        mbChrome,
        sx * 0.96,
        0.64,
        6.25,
        [
          [0.0, -0.88],
          [0.28, -0.82],
          [0.30, -0.74],
          [0.30, 0.74],
          [0.28, 0.82],
          [0.0, 0.88],
        ],
        14,
        cols.chrome,
        { groundY: 0.0 }
      );
      mbChrome.addBox(sx * 1.14, 0.48, 6.72, 0.18, 0.04, 0.95, cols.chrome, { groundY: 0.0 });
      mbChrome.addBox(sx * 1.14, 0.74, 6.72, 0.18, 0.04, 0.95, cols.chrome, { groundY: 0.0 });

      // Towering 3.98 m Vertical Chrome Bull-Hauler Exhaust Stacks behind Day-Cab (X = +/- 1.16 m, Z = +6.04 m)!
      mbChrome.addTube(
        [
          [sx * 0.58, 0.68, 6.04],
          [sx * 1.12, 0.78, 6.04],
          [sx * 1.16, 1.08, 6.04],
          [sx * 1.16, 3.82, 6.04],
          [sx * 1.22, 3.98, 5.92],
        ],
        0.068,
        10,
        cols.chrome,
        { groundY: 0.0 }
      );
      // Perforated chrome muffler heat-shield sleeve
      mbChrome.addCylinder(sx * 1.16, 1.15, 6.04, 0.105, 0.105, 1.85, 12, cols.alumTruss, {
        groundY: 1.0,
      });

      // Chrome quarter-fenders over tractor tandem drive wheels
      mbChrome.addBox(sx * 0.94, 1.10, 4.00, 0.64, 0.05, 2.85, cols.chrome, { groundY: 0.9 });
    }

    // Axles & Differential Housings (1 steer axle + 2 tractor tandem drive axles + 2 trailer tandem axles)
    for (const az of [8.85, 4.62, 3.28, -7.25, -8.58]) {
      mbTire.addBox(0, rWheel, az, 1.86, 0.11, 0.11, cols.darkChassis, { groundY: 0.0 });
      if (az < 8.0) {
        mbTire.addSphere(0, rWheel, az, 0.20, 0.20, 0.22, 6, 10, cols.darkChassis, { groundY: 0.0 });
      }
    }

    // ALL 18 GROUNDED SEMI-TRUCK WHEELS (minY = 0.0000 m exact!)
    for (const sx of [-1, 1]) {
      // 2 Front Steer Wheels
      addSemiWheel(mbTire, mbChrome, mbTire, sx * 1.06, 8.85, sx, rWheel, 0.29, cols, false);
      // 8 Tractor Tandem Dual Drive Wheels
      for (const dz of [4.62, 3.28]) {
        addSemiWheel(mbTire, mbChrome, mbTire, sx * 0.75, dz, sx, rWheel, 0.27, cols, true);
        addSemiWheel(mbTire, mbChrome, mbTire, sx * 1.08, dz, sx, rWheel, 0.27, cols, false);
      }
      // 8 Rear Stage-Trailer Tandem Dual Wheels
      for (const tz of [-7.25, -8.58]) {
        addSemiWheel(mbTire, mbChrome, mbTire, sx * 0.75, tz, sx, rWheel, 0.27, cols, true);
        addSemiWheel(mbTire, mbChrome, mbTire, sx * 1.08, tz, sx, rWheel, 0.27, cols, false);
      }
    }

    childNodes.push(scene.addNode({ name: "Tractor_Tandem_Axles_And_Pipes", mesh: grp.index }));
  }

  // =========================================================================
  // PART 3: FifthWheel_Stage_Trailer_Bed (Gooseneck Generator, Stage & Outriggers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("FifthWheel_Stage_Trailer_Bed");
    const mbChassis = grp.addPrimitive(matRubberChassis, "trailer_chassis_gooseneck_and_generator");
    const mbStage = grp.addPrimitive(matStageWood, "mahogany_parota_concert_stage_deck");
    const mbSkirt = grp.addPrimitive(matFestiveCloth, "crimson_stage_valance_and_backdrop");
    const mbGold = grp.addPrimitive(matCharroGold, "outrigger_pads_mics_and_mariachi_props");
    const mbChrome = grp.addPrimitive(matChrome, "outrigger_rams_and_mic_stands");

    // 1. Fifth-Wheel Gooseneck Deck (Z = +1.25..+4.28 m, width = 2.44 m, Y = 1.18..1.52 m) + Acoustic Whisper Generator!
    mbChassis.addBox(0, 1.35, 2.76, 2.44, 0.34, 3.04, cols.darkChassis, { groundY: 1.0 });
    // Sound-attenuated festival power generator & DMX dimmer rack atop gooseneck
    mbChassis.addBox(0, 2.08, 2.95, 1.96, 1.14, 2.15, cols.obsidian, { groundY: 1.5 });
    mbGold.addBox(0, 2.12, 2.95, 2.00, 0.14, 2.18, cols.mariachiOrange, { groundY: 1.5 });
    for (const lx of [-0.55, 0.55]) {
      mbChrome.addBox(lx, 2.10, 4.04, 0.56, 0.68, 0.04, cols.alumTruss, { groundY: 1.5 });
    }

    // Heavy Trailer Landing Gear Legs at Z = +1.65 m (retracted slightly off ground or resting on pads at Y = 0.000)
    for (const sx of [-0.88, 0.88]) {
      mbChassis.addBox(sx, 0.64, 1.65, 0.14, 1.24, 0.14, cols.darkChassis, { groundY: 0.0 });
      mbGold.addBox(sx, 0.025, 1.65, 0.32, 0.05, 0.32, cols.mariachiOrange, { groundY: 0.0 });
    }

    // 2. Main Central Stage Trailer Bed (Z = -9.65..+1.25 m, X in [-1.24, +1.24], top Y = 1.28 m)
    const bedLen = 10.90;
    const bedMidZ = -4.20;
    mbChassis.addBox(0, 0.96, bedMidZ, 2.44, 0.52, bedLen, cols.darkChassis, { groundY: 0.5 });
    mbStage.addBox(0, stageY - 0.06, bedMidZ, 2.48, 0.12, bedLen, cols.parotaStage, {
      groundY: 1.0,
      aoStrength: 0.18,
    });

    // 6 Deployed Hydraulic Stage Stabilizer Outrigger Legs resting cleanly at Y = 0.0000 m (X = +/- 2.18 m)!
    for (const oz of [0.65, -4.20, -9.05]) {
      for (const sx of [-1, 1]) {
        const ox = sx * 2.18;
        mbChassis.addBox(sx * 1.65, 0.92, oz, 1.18, 0.16, 0.16, cols.darkChassis, { groundY: 0.5 });
        mbChassis.addCylinder(ox, 0.38, oz, 0.085, 0.085, 0.72, 8, cols.darkChassis, { groundY: 0.0 });
        mbChrome.addCylinder(ox, 0.04, oz, 0.058, 0.058, 0.42, 8, cols.chrome, { groundY: 0.0 });
        // High-visibility orange outrigger ground plate resting at exact Y = 0.0000 m!
        mbGold.addBox(ox, 0.02, oz, 0.38, 0.04, 0.38, cols.mariachiOrange, { groundY: 0.0 });
      }
    }

    // Upstage Acoustic Velvet Backdrop Wall (-X side: Wait — concert stage faces audience to +X AND -X or open 360°;
    // let's place a sculpted half-height acoustic charro stage back-wall at gooseneck Z = +1.18 m so the whole stage
    // opens panoramically to BOTH +X, -X, and -Z festival crowds!)
    mbSkirt.addBox(0, stageY + 1.65, 1.16, 4.40, 3.30, 0.14, cols.jaliscoCrimson, { groundY: stageY });
    mbGold.addBox(0, stageY + 1.65, 1.06, 3.80, 2.70, 0.06, cols.obsidian, { groundY: stageY });
    // Sculpted Golden Mariachi Sombrero & Crossed Trumpets Medallion on Stage Backdrop!
    mbGold.addRing(0, stageY + 1.75, 1.01, 0.58, 0.86, 0.08, 20, cols.charroGold, {
      groundY: stageY + 1.0,
    });

    // 3. Centerpiece Mariachi Ensemble Performance Setup on Stage (7 Chrome Mic Stands, Stools, Guitarron & Vihuela!)
    for (let m = 0; m < 7; m++) {
      const a = -0.85 + (1.70 * m) / 6;
      const mx = Math.cos(a) * 1.65 * (m % 2 === 0 ? 1 : -1) * 0.85;
      const mz = -1.2 - m * 1.15;
      mbChrome.addCylinder(mx, stageY, mz, 0.16, 0.14, 0.03, 8, cols.darkChassis, { groundY: stageY });
      mbChrome.addCylinder(mx, stageY + 0.03, mz, 0.014, 0.012, 1.42, 5, cols.chrome, { groundY: stageY });
      mbChrome.addTube(
        [
          [mx, stageY + 1.42, mz],
          [mx + (mx >= 0 ? 0.24 : -0.24), stageY + 1.56, mz],
        ],
        0.010,
        4,
        cols.chrome,
        { groundY: stageY }
      );
    }
    // Sculpted Mexican Acoustic Guitarron on stage stand!
    mbStage.addSphere(-0.55, stageY + 0.58, -2.4, 0.26, 0.34, 0.16, 8, 10, cols.parotaStage, {
      groundY: stageY,
    });
    mbGold.addBox(-0.55, stageY + 1.05, -2.4, 0.07, 0.48, 0.05, cols.charroGold, { groundY: stageY });

    childNodes.push(scene.addNode({ name: "FifthWheel_Stage_Trailer_Bed", mesh: grp.index }));
  }

  // =========================================================================
  // PART 4: Hydraulic_Folding_Wing_Decks (Unfolded 4.80 m Stage Wings & Rams)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Hydraulic_Folding_Wing_Decks");
    const mbWingWood = grp.addPrimitive(matStageWood, "unfolded_parota_stage_wing_decks");
    const mbFrame = grp.addPrimitive(matRubberChassis, "wing_perimeter_steel_frames_and_hinges");
    const mbRam = grp.addPrimitive(matChrome, "hydraulic_wing_deployment_cylinders");
    const mbValance = grp.addPrimitive(matFestiveCloth, "pleated_crimson_and_gold_stage_skirts");

    const wingLen = 10.80;
    const wingMidZ = -4.20;

    // Left (+X: 1.24..2.40 m) and Right (-X: -2.40..-1.24 m) Unfolded Hydraulic Stage Wing Decks -> Total widthX = 4.80 m!
    for (const sx of [-1, 1]) {
      const wingMidX = sx * 1.82; // spans 1.24 .. 2.40 m (width = 1.16 m per wing)
      mbWingWood.addBox(wingMidX, stageY - 0.05, wingMidZ, 1.16, 0.10, wingLen, cols.parotaStage, {
        groundY: 1.0,
        aoStrength: 0.18,
      });
      // Outer charcoal & charro-gold stage edge rub-rail at exact X = +/- 2.40 m!
      mbFrame.addBox(sx * 2.38, stageY - 0.06, wingMidZ, 0.04, 0.14, wingLen + 0.04, cols.obsidian, {
        groundY: 1.0,
      });

      // Festive Crimson & Marigold-Gold Stage Valance Skirt hanging around outer stage perimeter
      mbValance.addBox(sx * 2.34, stageY - 0.30, wingMidZ, 0.04, 0.38, wingLen - 0.1, cols.jaliscoCrimson, {
        groundY: 0.8,
      });

      // 5 Heavy Piano-Hinge Knuckles & 4 Diagonal Chrome Hydraulic Wing-Lift Cylinders per side!
      for (const hz of [0.5, -1.85, -4.20, -6.55, -8.90]) {
        mbFrame.addCylinder(sx * 1.24, stageY - 0.12, hz - 0.15, 0.045, 0.045, 0.08, 6, cols.darkChassis, {
          groundY: 1.0,
        });
        // Angled hydraulic actuator barrel + gleaming chrome piston ram extending out under the wing!
        mbFrame.addTube(
          [
            [sx * 0.95, 0.68, hz],
            [sx * 1.58, 0.96, hz],
          ],
          0.048,
          6,
          cols.darkChassis,
          { groundY: 0.6 }
        );
        mbRam.addTube(
          [
            [sx * 1.55, 0.95, hz],
            [sx * 2.15, 1.20, hz],
          ],
          0.030,
          6,
          cols.chrome,
          { groundY: 0.8 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Hydraulic_Folding_Wing_Decks", mesh: grp.index }));
  }

  // =========================================================================
  // PART 5: Overhead_Aluminum_Light_Truss (4-Tower 3D Box-Truss Roof & Canopy)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Overhead_Aluminum_Light_Truss");
    const mbTruss = grp.addPrimitive(matAlumTruss, "aluminum_3d_box_truss_gantry");
    const mbCanopy = grp.addPrimitive(matFestiveCloth, "arched_stage_weather_canopy_roof");

    const tHalf = 0.16;
    const xPost = 2.16;
    const zFrontT = 0.88;
    const zBackT = -9.28;
    const yTrussTop = 4.82;

    // 4 Vertical 3D Aluminum Box-Truss Corner Towers rising from stageY (1.28 m) to Y = 4.88 m!
    for (const sx of [-1, 1]) {
      for (const tz of [zFrontT, zBackT]) {
        addBoxTruss(mbTruss, [sx * xPost, stageY, tz], [sx * xPost, yTrussTop, tz], tHalf, 10, cols.alumTruss, stageY);
      }
      // Left & Right Longitudinal Overhead 3D Box-Truss Girders (10.5 m span)
      addBoxTruss(
        mbTruss,
        [sx * xPost, yTrussTop, zBackT - 0.18],
        [sx * xPost, yTrussTop, zFrontT + 0.18],
        tHalf,
        24,
        cols.alumTruss,
        4.5
      );
    }

    // 4 Transverse Cross-Stage 3D Aluminum Lighting Trusses (Front Proscenium, 2 Mid-Stage, Upstage Rear)
    for (const cz of [zFrontT, -2.50, -5.90, zBackT]) {
      addBoxTruss(
        mbTruss,
        [-xPost - 0.20, yTrussTop, cz],
        [xPost + 0.20, yTrussTop, cz],
        tHalf,
        12,
        cols.alumTruss,
        4.5
      );
    }

    // Arched Cream-and-Crimson PVC Festival Concert Canopy stretched over the truss roof (peaking at Y = 5.19 m!)
    const canSegs = 12;
    const zCanA = zBackT - 0.25;
    const zCanB = zFrontT + 0.25;
    for (let s = 0; s < canSegs; s++) {
      const u0 = -1 + (2 * s) / canSegs;
      const u1 = -1 + (2 * (s + 1)) / canSegs;
      const x0 = u0 * 2.36;
      const x1 = u1 * 2.36;
      const y0 = 4.94 + 0.25 * (1 - u0 * u0); // Crown reaches exact Y = 5.19 m (matches heightY = 5.20 m!)
      const y1 = 4.94 + 0.25 * (1 - u1 * u1);
      const cStripe = (s === 0 || s === canSegs - 1) ? cols.jaliscoCrimson : cols.ivoryCream;
      mbCanopy.addFlatQuad([x0, y0, zCanB], [x1, y1, zCanB], [x1, y1, zCanA], [x0, y0, zCanA], cStripe, {
        groundY: 4.8,
        aoStrength: 0.14,
      });
      mbCanopy.addFlatQuad([x0, y0 - 0.03, zCanA], [x1, y1 - 0.03, zCanA], [x1, y1 - 0.03, zCanB], [x0, y0 - 0.03, zCanB], shadeColor(cStripe, 0.80), {
        groundY: 4.8,
      });
    }

    childNodes.push(scene.addNode({ name: "Overhead_Aluminum_Light_Truss", mesh: grp.index }));
  }

  // =========================================================================
  // PART 6: Dual_LineArray_Sound_Towers (Flown J-Array PA Stacks & Subwoofers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Dual_LineArray_Sound_Towers");
    const mbCab = grp.addPrimitive(matRubberChassis, "line_array_pa_and_subwoofer_cabinets");
    const mbRig = grp.addPrimitive(matAlumTruss, "pa_flybars_and_acoustic_grilles");
    const mbAccent = grp.addPrimitive(matFestiveCloth, "horn_waveguide_orange_accents");

    // 1. Massive Flown J-Curved 8-Cabinet Concert Line-Array PA Stacks on both East/West wings (Z = +0.55 & -8.95 m)!
    for (const az of [0.35, -8.85]) {
      for (const sx of [-1, 1]) {
        const px = sx * 2.02;
        // Steel rigging fly-bar & chain-hoist motor hanging from truss
        mbRig.addBox(px, 4.54, az, 0.62, 0.08, 0.56, cols.alumTruss, { groundY: 4.2 });
        mbCab.addCylinder(px, 4.58, az, 0.08, 0.08, 0.24, 8, cols.obsidian, { groundY: 4.2 });

        // 8 Articulated Line-Array Enclosures curving progressively in a realistic J-hang!
        let curY = 4.42;
        let curOutX = px;
        for (let b = 0; b < 8; b++) {
          const jCurve = b > 4 ? (b - 4) * 0.035 : 0.0;
          curOutX -= sx * jCurve * 0.4;
          mbCab.addBox(curOutX, curY, az, 0.46, 0.23, 0.76, cols.obsidian, { groundY: 2.0 });
          // Perforated steel acoustic grille facing outward toward side audience (+/- X)
          mbRig.addBox(curOutX + sx * 0.235, curY, az, 0.02, 0.20, 0.70, cols.darkChassis, {
            groundY: 2.0,
          });
          // Orange high-frequency ribbon waveguide port at center of grille!
          mbAccent.addBox(curOutX + sx * 0.246, curY, az, 0.012, 0.16, 0.08, cols.mariachiOrange, {
            groundY: 2.0,
          });
          curY -= 0.25;
        }
      }
    }

    // 2. 8 Ground-Stacked Dual-18" Bass-Reflex Concert Subwoofers tucked along the lower stage apron!
    for (const sx of [-1, 1]) {
      for (const sz of [-1.2, -3.2, -5.2, -7.2]) {
        mbCab.addBox(sx * 2.04, 0.52, sz, 0.62, 0.56, 0.96, cols.obsidian, { groundY: 0.2 });
        for (const wooferZ of [-0.24, 0.24]) {
          addLatheX(
            mbRig,
            sx * 2.35,
            0.52,
            sz + wooferZ,
            [
              [0.19, 0.0],
              [0.15, -sx * 0.04],
              [0.05, -sx * 0.05],
              [0.0, -sx * 0.04],
            ],
            10,
            cols.darkChassis,
            { groundY: 0.2 }
          );
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Dual_LineArray_Sound_Towers", mesh: grp.index }));
  }

  // =========================================================================
  // PART 7: Stage_Stairs_And_Guardrails (Twin Rear Concert Stairs & Safety Rails)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Stage_Stairs_And_Guardrails");
    const mbStair = grp.addPrimitive(matAlumTruss, "diamond_plate_stage_stairs");
    const mbRail = grp.addPrimitive(matCharroGold, "brass_and_black_stage_guardrails");

    // 1. Twin 5-Step Aluminum Concert Stage Access Stairways at rear (-Z = -9.60..-10.24 m, X = +/- 1.65 m)
    for (const sx of [-1, 1]) {
      const stX = sx * 1.65;
      for (let st = 0; st < 5; st++) {
        const sy = 0.22 + st * 0.22;
        const sz = -10.16 + st * 0.135;
        mbStair.addBox(stX, sy, sz, 0.86, 0.045, 0.24, cols.alumTruss, { groundY: 0.0 });
      }
      // Sloped stair stringers & twin brass handrails (staying strictly >= Z = -10.25 m and Y >= 0.02 m!)
      for (const rOff of [-0.44, 0.44]) {
        mbStair.addTube(
          [
            [stX + rOff, 0.08, -10.20],
            [stX + rOff, stageY - 0.04, -9.58],
          ],
          0.032,
          5,
          cols.alumTruss,
          { groundY: 0.0 }
        );
        mbRail.addTube(
          [
            [stX + rOff, 0.88, -10.20],
            [stX + rOff, stageY + 0.96, -9.58],
            [stX + rOff, stageY + 0.96, -9.40],
          ],
          0.022,
          5,
          cols.charroGold,
          { groundY: 0.8 }
        );
      }
    }

    // 2. Upstage Rear Safety Guardrail & Gooseneck Equipment Guardrails
    mbRail.addBox(0, stageY + 0.98, -9.56, 2.25, 0.045, 0.045, cols.charroGold, { groundY: stageY });
    mbRail.addBox(0, stageY + 0.50, -9.56, 2.25, 0.035, 0.035, cols.obsidian, { groundY: stageY });
    for (let p = -3; p <= 3; p++) {
      mbRail.addCylinder(p * 0.36, stageY, -9.56, 0.020, 0.020, 0.98, 5, cols.obsidian, {
        groundY: stageY,
      });
    }

    childNodes.push(scene.addNode({ name: "Stage_Stairs_And_Guardrails", mesh: grp.index }));
  }

  // =========================================================================
  // PART 8: Festive_Banner_And_Spotlights (Mariachi Banners & 24 Moving-Head Spots)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Festive_Banner_And_Spotlights");
    const mbBanner = grp.addPrimitive(matFestiveCloth, "mariachi_festival_proscenium_banners");
    const mbFixture = grp.addPrimitive(matRubberChassis, "moving_head_spotlight_yokes_and_wedges");
    const mbGold = grp.addPrimitive(matCharroGold, "banner_charro_emblems_and_trim");
    const mbGlow = grp.addPrimitive(matStageGlow, "warm_amber_stage_spotlights_and_cab_markers");

    // 1. Festive "ENCUENTRO INTERNACIONAL DEL MARIACHI" Proscenium Header Banners on Left, Right & Rear Fascias!
    for (const sx of [-1, 1]) {
      const bx = sx * 2.34;
      mbBanner.addBox(bx, 4.46, -4.20, 0.05, 0.62, 10.10, cols.mariachiOrange, { groundY: 4.0 });
      mbGold.addBox(bx + sx * 0.015, 4.46, -4.20, 0.03, 0.48, 9.85, cols.jaliscoCrimson, { groundY: 4.0 });

      // Sculpted 3D Golden Lettering & Papel-Picado Garland Triangles along both long stage headers!
      for (let ch = -9; ch <= 9; ch++) {
        if (ch === 0) continue;
        mbGold.addBox(bx + sx * 0.035, 4.48, -4.20 + ch * 0.48, 0.025, 0.24, 0.32, cols.charroGold, {
          groundY: 4.0,
        });
      }
      // Vertical side wing scrim banners flanking the PA stacks
      for (const wz of [-0.65, -7.85]) {
        mbBanner.addBox(bx, 2.95, wz, 0.04, 2.40, 0.82, cols.jaliscoCrimson, { groundY: 1.5 });
        mbGold.addBox(bx + sx * 0.02, 2.95, wz, 0.02, 2.15, 0.62, cols.charroGold, { groundY: 1.5 });
      }
    }

    // 2. 24 Articulated Moving-Head Concert Beam/Wash Spotlights hanging across the Overhead Trusses!
    const lightSpots = [];
    for (const lz of [0.88, -2.50, -5.90, -9.28]) {
      for (const lx of [-1.65, -0.55, 0.55, 1.65]) {
        lightSpots.push([lx, 4.62, lz]);
      }
    }
    for (const sx of [-1.98, 1.98]) {
      for (const lz of [-0.8, -3.4, -5.0, -7.6]) {
        lightSpots.push([sx, 4.62, lz]);
      }
    }

    for (const [lx, ly, lz] of lightSpots) {
      // Clamp base + U-yoke + aimed cylindrical projector head + warm glowing amber Fresnel lens!
      mbFixture.addBox(lx, ly, lz, 0.20, 0.08, 0.20, cols.obsidian, { groundY: 4.2 });
      mbFixture.addBox(lx, ly - 0.16, lz, 0.24, 0.20, 0.08, cols.darkChassis, { groundY: 4.2 });
      mbFixture.addCylinder(lx, ly - 0.34, lz, 0.10, 0.11, 0.24, 8, cols.obsidian, { groundY: 4.2 });
      mbGlow.addCylinder(lx, ly - 0.36, lz, 0.085, 0.085, 0.03, 8, cols.amberLight, {
        groundY: 4.2,
        aoStrength: 0.02,
      });
    }

    // 3. 8 Stage-Edge Wedge Floor Monitors + Tractor Headlamps, Roof Amber Torpedo Markers & Rear Tail Lights!
    for (const sx of [-1, 1]) {
      for (const mz of [-1.5, -3.3, -5.1, -6.9]) {
        mbFixture.addBox(sx * 2.12, stageY + 0.14, mz, 0.34, 0.26, 0.48, cols.obsidian, { groundY: stageY });
        mbGlow.addBox(sx * 2.28, stageY + 0.04, mz, 0.04, 0.04, 0.40, cols.amberLight, {
          groundY: stageY,
          aoStrength: 0.02,
        });
      }
      // Tractor front quad headlamps & bumper amber LEDs
      mbGlow.addBox(sx * 1.05, 0.98, 10.01, 0.28, 0.14, 0.03, cols.ivoryCream, {
        groundY: 0.8,
        aoStrength: 0.02,
      });
      mbGlow.addBox(sx * 0.86, 0.46, 10.25, 0.24, 0.07, 0.02, cols.amberLight, {
        groundY: 0.4,
        aoStrength: 0.02,
      });
      // Rear trailer tail/amber turn lamps
      mbGlow.addBox(sx * 0.95, 0.88, -9.66, 0.32, 0.12, 0.03, cols.mariachiOrange, {
        groundY: 0.8,
        aoStrength: 0.02,
      });
    }
    for (const rx of [-0.64, -0.32, 0.0, 0.32, 0.64]) {
      mbGlow.addSphere(rx, 2.82, 7.32, 0.03, 0.03, 0.04, 5, 6, cols.amberLight, {
        groundY: 2.8,
        aoStrength: 0.02,
      });
    }

    childNodes.push(scene.addNode({ name: "Festive_Banner_And_Spotlights", mesh: grp.index }));
  }

  // Root node tying all 8 child groups together (9 total requiredParts)
  scene.addNode({
    name: "TrailerMariachi_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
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
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_A03.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildA03();
