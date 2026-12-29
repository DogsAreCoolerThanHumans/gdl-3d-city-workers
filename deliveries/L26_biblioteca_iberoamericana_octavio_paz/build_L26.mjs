#!/usr/bin/env node
/**
 * Wave-3 Landmark Shard Builder: L26 - Biblioteca Iberoamericana Octavio Paz
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (16th-Century Former Jesuit Temple of Santo Tomas & Royal University,
 * Plaza Universidad, Centro Historico Guadalajara, 55.6 x 27.65 x 43.6 m):
 *   - Grounded cantera & volcanic basalt Plaza Universidad esplanade (Y = 0.0000 m) with
 *     sweeping 5-riser ceremonial stone stairway, literary bronze plaques, benches & planters
 *   - Two-story Plateresque-Baroque carved stone portal with 6 helical Solomonic columns,
 *     coffered rosette entrance arch, studded cedar doors, scholar niches & choir balcony window
 *   - Lofty 5-bay buttressed golden-cantera Jesuit nave walls with splayed clerestory windows
 *   - Monumental two-tier Stepped Espadana Bell Gable (4 bell arches, S-scroll volute wings,
 *     4 cast-bronze bells, and Plateresque pediment cross rising to Y = 27.65 m)
 *   - 4-bay ribbed extrados barrel-vault roof + octagonal crossing drum & ribbed masonry dome
 *   - Adjoining 2-story 7-bay Side Cloister Portico Arcade fronting Plaza Universidad
 *   - Wrapped Plateresque dentil cornices, 28 carved urn/obelisk finials & 10 stone rain spouts
 *   - Forged colonial wrought-iron window grilles, balcony rails & 12 warm evening faroles
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "L26";
const BUILDER_NAME = "build_L26.mjs";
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

function aoShade(rgba, y, ny, groundY = 0.0, aoStrength = 0.36, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStrength) + aoStrength * (1.0 - Math.exp(-h / 3.8));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.25, 1.06));
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function addLoftSurface(mb, stations, rgba, opts = {}) {
  const K = stations.length;
  if (K < 2) return;
  const M = stations[0].length;
  if (M < 2) return;
  const flip = Boolean(opts.flip);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;

  const ringStarts = [];
  for (let k = 0; k < K; k++) {
    const start = mb.vertexCount;
    ringStarts.push(start);
    const prevR = stations[Math.max(0, k - 1)];
    const nextR = stations[Math.min(K - 1, k + 1)];
    const curR = stations[k];

    for (let j = 0; j < M; j++) {
      const jPrev = Math.max(0, j - 1);
      const jNext = Math.min(M - 1, j + 1);
      const p = curR[j];
      const tk = [nextR[j][0] - prevR[j][0], nextR[j][1] - prevR[j][1], nextR[j][2] - prevR[j][2]];
      const tj = [curR[jNext][0] - curR[jPrev][0], curR[jNext][1] - curR[jPrev][1], curR[jNext][2] - curR[jPrev][2]];
      let [nx, ny, nz] = norm3(...cross3(tk, tj));
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        j * 0.5, k * 0.5,
        aoShade(rgba, p[1], ny, groundY, aoStr, extra)
      );
    }
  }

  for (let k = 0; k < K - 1; k++) {
    const a0 = ringStarts[k];
    const b0 = ringStarts[k + 1];
    for (let j = 0; j < M - 1; j++) {
      if (!flip) mb.addQuad(a0 + j, b0 + j, b0 + j + 1, a0 + j + 1);
      else mb.addQuad(a0 + j, a0 + j + 1, b0 + j + 1, b0 + j);
    }
  }
}

/**
 * Adds a sculpted Plateresque-Baroque urn & obelisk pinnacle finial.
 */
function addPlateresqueFinial(mb, cx, y0, cz, scale, rgba, segs = 8, groundY = 0.0) {
  const s = scale;
  mb.addLathe(
    cx,
    y0,
    cz,
    [
      [0.28 * s, 0.00],
      [0.28 * s, 0.16 * s],
      [0.16 * s, 0.28 * s],
      [0.30 * s, 0.64 * s],
      [0.26 * s, 0.92 * s],
      [0.14 * s, 1.12 * s],
      [0.20 * s, 1.24 * s],
      [0.09 * s, 1.62 * s],
      [0.00, 1.84 * s],
    ],
    segs,
    rgba,
    { groundY, aoStrength: 0.24 }
  );
}

/**
 * Adds an authentic helical Solomonic column (columna salomonica) with Attic base & Corinthian capital.
 */
function addSolomonicColumn(mb, cx, y0, cz, height, rShaft, turns, colShaft, colCap, groundY = 0.85) {
  const baseH = height * 0.14;
  const capH = height * 0.15;
  const spiralH = height - baseH - capH;

  // Square plinth + Attic torus base
  mb.addBox(cx, y0 + baseH * 0.25, cz, rShaft * 2.7, baseH * 0.5, rShaft * 2.7, colCap, { groundY });
  mb.addLathe(
    cx,
    y0 + baseH * 0.5,
    cz,
    [
      [rShaft * 1.30, 0.00],
      [rShaft * 1.36, baseH * 0.20],
      [rShaft * 1.08, baseH * 0.36],
      [rShaft * 1.22, baseH * 0.50],
    ],
    12,
    colCap,
    { groundY }
  );

  // Helical twisted Solomonic shaft + spiraling Plateresque grape-vine relief tendril
  const pts = [];
  const vinePts = [];
  const steps = 36;
  const helixEcc = rShaft * 0.28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * TAU * turns;
    const env = Math.sin(Math.PI * clamp(t * 6, 0, 0.5)) * Math.sin(Math.PI * clamp((1 - t) * 6, 0, 0.5));
    const sx = cx + Math.cos(a) * helixEcc * env;
    const sy = y0 + baseH + t * spiralH;
    const sz = cz + Math.sin(a) * helixEcc * env;
    pts.push([sx, sy, sz]);
    vinePts.push([
      sx + Math.cos(a + Math.PI) * (rShaft * 0.96),
      sy,
      sz + Math.sin(a + Math.PI) * (rShaft * 0.96),
    ]);
  }
  mb.addTube(pts, rShaft * 0.92, 12, colShaft, { groundY, aoStrength: 0.30 });
  mb.addTube(vinePts, rShaft * 0.16, 6, colCap, { groundY, aoStrength: 0.22 });

  // Corinthian acanthus bell capital & abacus
  const cyCap = y0 + baseH + spiralH;
  mb.addLathe(
    cx,
    cyCap,
    cz,
    [
      [rShaft * 0.94, 0.00],
      [rShaft * 1.12, capH * 0.35],
      [rShaft * 1.38, capH * 0.78],
      [rShaft * 1.44, capH * 1.00],
      [0.00, capH * 1.00],
    ],
    14,
    colCap,
    { groundY }
  );
}

function buildBiblioOctavioPaz() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L26_Biblioteca_Iberoamericana_Octavio_Paz");

  // Authentic Guadalajara Plaza Universidad Zero-Blue PBR Materials
  const matCanteraGolden = scene.addMaterial("Cantera_Dorada_Jesuita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Plateresca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
  });
  const matPlazaStone = scene.addMaterial("Laja_Y_Recinto_Plaza_Universidad", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.88,
  });
  const matCedarDoors = scene.addMaterial("Cedro_Tallado_Biblioteca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.58,
  });
  const matWroughtIron = scene.addMaterial("Hierro_Forjado_Plaza_Universidad", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.38,
  });
  const matBronze = scene.addMaterial("Bronce_Campanas_Y_Placas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.85,
    roughnessFactor: 0.28,
  });
  const matFoliage = scene.addMaterial("Laureles_Plaza_Universidad", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.85,
  });
  const matAmberGlow = scene.addMaterial("Luz_Lectura_Y_Faroles_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.58, 0.16],
  });

  // Zero-Blue Linear Colors from WORK_QUEUE.json paletteHexes
  const colCanteraLight = hexToLinear("#DFC49E");
  const colCanteraWarm = hexToLinear("#C49A74");
  const colCanteraDeep = hexToLinear("#9E784E");
  const colCedarDark = hexToLinear("#4A3C31");
  const colOchreGold = hexToLinear("#E6B44C");
  const colIron = hexToLinear("#3A342E");
  const colBasalt = hexToLinear("#4E453E");
  const colVaultMortar = hexToLinear("#AD8259");
  const colBronze = hexToLinear("#9A7136");
  const colLaurel = hexToLinear("#3D6B48");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Master Site Layout inside 55.6 m (X) x 27.65 m (Y) x 43.6 m (Z) centered at (0,0)
  // Podium top Y = 0.85 m. Former Jesuit Nave centered at X = -11.0 m (X = -20.6..-1.4 m, Z = -18.6..+10.2 m)
  // Adjoining 2-story Side Cloister Portico Wing at X = +11.8 m (X = -1.4..+24.8 m, Z = -17.4..+10.2 m)
  const podiumY = 0.85;
  const naveX = -11.0;
  const naveHalfW = 9.6; // width 19.2 m
  const zBack = -18.6;
  const zFront = 10.2;
  const naveTopY = 15.2;

  const wingX0 = -1.4;
  const wingX1 = 24.8;
  const wingCenterX = (wingX0 + wingX1) * 0.5; // +11.7 m
  const wingW = wingX1 - wingX0; // 26.2 m
  const wingTopY = 11.8;

  // =========================================================================
  // 1. Plaza_Universidad_Steps (Grounded at Y = 0.0000 m + 5-Step Grand Stair)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Universidad_Steps");
    const mbPlaza = grp.addPrimitive(matPlazaStone, "plaza_universidad_esplanade");
    const mbCantera = grp.addPrimitive(matCanteraGolden, "ceremonial_podium_and_stairs");
    const mbBronze = grp.addPrimitive(matBronze, "octavio_paz_literary_plaques");
    const mbTrees = grp.addPrimitive(matFoliage, "plaza_universidad_laurel_trees");

    // Full Plaza Universidad Base Slab grounded strictly at Y = 0.0000 m (55.6 x 43.6 m)
    mbPlaza.addBox(0, 0.09, 0, 55.6, 0.18, 43.6, colBasalt, {
      groundY: 0.0,
      aoStrength: 0.24,
    });
    // Geometric golden-cantera plaza flagstone grid inlays across forecourt (+Z = 10.2..21.4 m)
    for (let gx = -3; gx <= 3; gx++) {
      mbCantera.addBox(gx * 7.4, 0.19, 16.4, 6.2, 0.025, 9.8, shadeColor(colCanteraWarm, 0.92), {
        groundY: 0.18,
        aoStrength: 0.12,
      });
    }

    // Elevated Historic Library & Cloister Podium Terrace (Y = 0.18 -> 0.85 m, X = -25.4..+26.0, Z = -20.2..+11.6)
    mbCantera.addBox(0.3, 0.515, -4.3, 51.4, 0.67, 31.8, colCanteraWarm, {
      groundY: 0.18,
      aoStrength: 0.30,
    });

    // Broad 5-Riser Ceremonial Cantera Stairway sweeping across both Portal & Cloister Arcade (Z = +11.6 -> +14.3 m)
    for (let s = 0; s < 5; s++) {
      const stepH = ((5 - s) / 5) * 0.67;
      const stepD = 0.54 * (s + 1);
      mbCantera.addBox(1.2, 0.18 + stepH * 0.5, 11.6 + stepD * 0.5, 46.8, stepH, stepD, colCanteraLight, {
        groundY: 0.18,
        aoStrength: 0.24,
      });
    }
    // Flanking Carved Cantera Stair Cheek-Walls, Literary Bronze Dedications & Urns
    for (const sx of [-22.6, 25.0]) {
      mbCantera.addBox(sx, 0.72, 13.0, 1.05, 1.08, 3.2, colCanteraDeep, { groundY: 0.18 });
      addPlateresqueFinial(mbCantera, sx, 1.26, 14.1, 0.62, colOchreGold, 8, 0.18);
      mbBronze.addBox(sx, 0.76, 14.62, 0.68, 0.44, 0.05, colBronze, { groundY: 0.18 });
    }

    // 4 Carved Stone Plaza Benches & 3 Octagonal Cantera Planters with Manicured Ficus/Laurel Trees
    for (const bx of [-18.2, -3.5, 8.5, 20.4]) {
      mbCantera.addBox(bx, 0.44, 17.6, 2.8, 0.12, 0.68, colCanteraLight, { groundY: 0.18 });
      for (const dx of [-1.05, 1.05]) {
        mbCantera.addBox(bx + dx, 0.29, 17.6, 0.26, 0.22, 0.60, colCanteraDeep, { groundY: 0.18 });
      }
    }
    for (let t = 0; t < 3; t++) {
      const tx = -23.6 + t * 23.6;
      const tz = 19.0;
      if (Math.abs(tx - naveX) < 6.0) continue;
      mbCantera.addLathe(
        tx,
        0.18,
        tz,
        [
          [1.75, 0.00],
          [1.75, 0.52],
          [1.88, 0.62],
          [1.48, 0.62],
          [1.48, 0.44],
          [0.00, 0.44],
        ],
        8,
        colCanteraWarm,
        { groundY: 0.18 }
      );
      mbTrees.addTreeCluster(tx, 0.60, tz, 1, 0.4, 5.8, colCedarDark, colLaurel, {
        seed: 620 + t * 43,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: 0.18,
      });
    }

    childNodes.push(scene.addNode({ name: "Plaza_Universidad_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Buttressed_Nave_Walls (16th-C Jesuit Reading Hall & Clerestory Bays)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Buttressed_Nave_Walls");
    const mbWalls = grp.addPrimitive(matCanteraGolden, "jesuit_nave_ashlar_and_buttresses");
    const mbTrim = grp.addPrimitive(matCanteraCarved, "clerestory_window_frames");
    const mbGlow = grp.addPrimitive(matAmberGlow, "library_reading_hall_windows");

    const naveW = naveHalfW * 2; // 19.2 m
    const naveD = zFront - zBack; // 28.8 m
    const naveCenterZ = (zFront + zBack) * 0.5; // -4.2 m
    const wallH = naveTopY - podiumY; // 14.35 m

    // Heavy stone base socle + main lofty ashlar masonry nave body
    mbWalls.addBox(naveX, podiumY + 0.75, naveCenterZ, naveW + 0.42, 1.50, naveD + 0.42, colCanteraDeep, {
      groundY: podiumY,
      aoStrength: 0.38,
    });
    mbWalls.addBox(naveX, podiumY + wallH * 0.5, naveCenterZ, naveW, wallH, naveD, colCanteraLight, {
      groundY: podiumY,
      aoStrength: 0.34,
    });
    // Semi-octagonal rear apse sanctuary (housing the famous 1920s Siqueiros/Amado de la Cueva murals inside!)
    mbWalls.addCylinder(naveX, podiumY, zBack + 1.8, 4.4, 4.4, wallH, 6, colCanteraLight, {
      groundY: podiumY,
      aoStrength: 0.34,
    });

    // 6 Pairs of Deep Stepped 16th-Century Jesuit Masonry Buttresses dividing nave into 5 bays
    const buttressZ = [-18.2, -12.6, -7.0, -1.4, 4.2, 9.8];
    for (const bz of buttressZ) {
      for (const sx of [-1, 1]) {
        // On +X side below Y = 11.8 m, buttresses rise cleanly through & above the adjoining cloister wing!
        const bx = naveX + sx * (naveHalfW + 0.58);
        mbWalls.addBox(bx, podiumY + 4.4, bz, 1.24, 8.8, 1.36, colCanteraWarm, {
          groundY: podiumY,
          aoStrength: 0.36,
        });
        mbWalls.addBox(bx - sx * 0.18, podiumY + 11.4, bz, 0.90, 5.6, 1.15, colCanteraLight, {
          groundY: podiumY,
          aoStrength: 0.28,
        });
        mbTrim.addGabledRoof(bx + sx * 0.24, podiumY + 8.8, bz, 0.78, 0.42, 1.40, colCanteraDeep, {
          ridgeAlong: "z",
          overhang: 0.05,
          thickness: 0.10,
          groundY: podiumY,
        });
      }
    }

    // 9 Lofty Splayed Clerestory Arched Reading-Hall Windows (5 along West flank, 4 high above East cloister roof)
    const bayCentersZ = [-15.4, -9.8, -4.2, 1.4, 7.0];
    for (let b = 0; b < bayCentersZ.length; b++) {
      const wz = bayCentersZ[b];
      for (const sx of [-1, 1]) {
        if (sx > 0 && b === 4) continue;
        const wy = sx < 0 ? 8.4 : 11.9;
        const wh = sx < 0 ? 4.2 : 2.2;
        const wx = naveX + sx * (naveHalfW + 0.08);
        const yaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

        mbTrim.addArch(wx, wy, wz, 2.35, wh, 0.38, 0.34, 12, colCanteraWarm, {
          yaw,
          spandrel: false,
          keystone: true,
          groundY: 6.0,
        });
        mbTrim.addBox(wx + sx * 0.12, wy - 0.14, wz, 0.42, 0.24, 2.60, colCanteraDeep, { groundY: 6.0 });
        mbGlow.addBox(wx - sx * 0.02, wy + wh * 0.45, wz, 0.16, wh * 0.82, 1.62, colAmber, {
          groundY: 7.0,
          aoStrength: 0.05,
        });
      }
    }
    // Lower West flank rectangular Plateresque library windows (protected by wrought-iron grilles in part 8)
    for (const wz of [-15.4, -9.8, -4.2, 1.4]) {
      const wx = naveX - naveHalfW - 0.08;
      mbTrim.addBox(wx, 3.85, wz, 0.32, 2.65, 1.95, colCanteraWarm, { groundY: podiumY });
      mbGlow.addBox(wx + 0.06, 3.85, wz, 0.18, 2.15, 1.45, colAmber, { groundY: podiumY, aoStrength: 0.06 });
    }

    childNodes.push(scene.addNode({ name: "Buttressed_Nave_Walls", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Plateresque_Baroque_Portal (Solomonic Columns, Niches & Cedar Doors)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plateresque_Baroque_Portal");
    const mbPortal = grp.addPrimitive(matCanteraCarved, "plateresque_portal_stonework");
    const mbGold = grp.addPrimitive(matCanteraGolden, "solomonic_columns_and_rosettes");
    const mbWood = grp.addPrimitive(matCedarDoors, "carved_cedar_library_doors");
    const mbBronze = grp.addPrimitive(matBronze, "door_studs_and_crest");
    const mbGlow = grp.addPrimitive(matAmberGlow, "choir_balcony_reading_window");

    const pz = zFront + 0.46;

    // Two-story carved golden-cantera frontispiece retablo projection (width 12.2 m)
    mbPortal.addBox(naveX, podiumY + 7.15, pz - 0.10, 12.2, 14.3, 0.80, colCanteraWarm, {
      groundY: podiumY,
      aoStrength: 0.30,
    });

    // First-Story Coffered Semicircular Plateresque Entrance Arch (4.2 m clear width x 6.8 m tall)
    mbPortal.addArch(naveX, podiumY + 0.16, pz + 0.34, 5.8, 7.2, 1.08, 0.82, 18, colCanteraDeep, {
      spandrel: true,
      keystone: true,
      groundY: podiumY,
    });
    // Plateresque rosette coffers around archivolt extrados
    for (let i = 1; i < 10; i++) {
      const a = (Math.PI * i) / 10;
      mbGold.addSphere(
        naveX + 2.48 * Math.cos(a),
        podiumY + 4.45 + 2.48 * Math.sin(a),
        pz + 0.88,
        0.18,
        0.18,
        0.10,
        6,
        8,
        colOchreGold,
        { groundY: podiumY }
      );
    }

    // Monumental Panelled Cedar Library Double Doors + Bronze Knockers & Studs
    mbWood.addBox(naveX, podiumY + 3.55, pz + 0.08, 4.16, 6.75, 0.24, colCedarDark, {
      groundY: podiumY,
      aoStrength: 0.36,
    });
    for (const sx of [-1, 1]) {
      for (let r = 0; r < 3; r++) {
        mbWood.addBox(naveX + sx * 0.98, podiumY + 1.35 + r * 1.85, pz + 0.22, 1.48, 1.42, 0.08, shadeColor(colCedarDark, 1.25), {
          groundY: podiumY,
        });
      }
      mbBronze.addRing(naveX + sx * 0.52, podiumY + 2.85, pz + 0.28, 0.10, 0.15, 0.04, 10, colBronze, {
        groundY: podiumY,
      });
    }

    // 4 First-Story Helical Solomonic Columns + 2 Scholar/Saint Shell-Hooded Niches
    const col1X = [-5.25, -3.15, 3.15, 5.25];
    for (const dx of col1X) {
      addSolomonicColumn(
        mbGold,
        naveX + dx,
        podiumY + 0.18,
        pz + 0.62,
        7.35,
        0.26,
        4.5,
        colCanteraLight,
        colOchreGold,
        podiumY
      );
    }
    for (const sx of [-1, 1]) {
      const nx = naveX + sx * 4.20;
      const ny = podiumY + 3.65;
      mbPortal.addArch(nx, ny - 1.10, pz + 0.38, 1.38, 2.65, 0.45, 0.24, 12, colCanteraDeep, {
        spandrel: true,
        keystone: true,
        groundY: podiumY,
      });
      // Stylized Jesuit scholar statue inside niche
      mbGold.addLathe(
        nx,
        ny - 1.05,
        pz + 0.38,
        [
          [0.24, 0.00],
          [0.20, 0.72],
          [0.26, 1.30],
          [0.14, 1.56],
          [0.15, 1.80],
          [0.00, 1.92],
        ],
        10,
        colOchreGold,
        { groundY: podiumY }
      );
    }

    // First-Story Plateresque Frieze & Projecting Balcony Cornice (Y = 8.4 -> 9.2 m)
    mbPortal.addCorniceProfile(naveX, podiumY + 7.55, pz - 0.12, 12.6, 0.78, null, colCanteraDeep, {
      height: 0.78,
      groundY: podiumY,
    });

    // Second-Story Choir/Reading Balcony Window + 2 Upper Solomonic Columns + Heraldic Book Medallion
    const win2Y = podiumY + 10.65;
    mbPortal.addArch(naveX, win2Y - 2.15, pz + 0.34, 3.35, 4.35, 0.56, 0.42, 14, colCanteraDeep, {
      spandrel: true,
      keystone: true,
      groundY: podiumY,
    });
    mbGlow.addBox(naveX, win2Y - 0.25, pz + 0.18, 2.35, 3.45, 0.20, colAmber, {
      groundY: 8.0,
      aoStrength: 0.05,
    });
    for (const dx of [-2.45, 2.45]) {
      addSolomonicColumn(
        mbGold,
        naveX + dx,
        podiumY + 8.35,
        pz + 0.54,
        5.25,
        0.22,
        4.0,
        colCanteraLight,
        colOchreGold,
        8.0
      );
    }
    // Carved Plateresque University / Iberoamericana Heraldic Shield above Second-Story Cornice
    mbPortal.addCorniceProfile(naveX, podiumY + 13.60, pz - 0.10, 8.4, 0.62, null, colCanteraDeep, {
      height: 0.65,
      groundY: 10.0,
    });
    mbGold.addSphere(naveX, podiumY + 14.85, pz + 0.42, 0.86, 1.05, 0.28, 8, 12, colOchreGold, {
      groundY: 12.0,
    });

    childNodes.push(scene.addNode({ name: "Plateresque_Baroque_Portal", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Stepped_Espadana_Bell_Gable (2-Tier 4-Arch Bell Wall to Y = 27.65 m!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Stepped_Espadana_Bell_Gable");
    const mbGable = grp.addPrimitive(matCanteraGolden, "stepped_espadana_masonry");
    const mbTrim = grp.addPrimitive(matCanteraCarved, "espadana_pilasters_and_scrolls");
    const mbBell = grp.addPrimitive(matBronze, "espadana_bronze_bells");
    const mbWood = grp.addPrimitive(matCedarDoors, "bell_timber_headstocks");

    const ez = zFront - 0.20;
    const baseY = naveTopY; // 15.20 m

    // Solid stepped podium base spanning roof front (width 13.6 m, Y = 15.20 -> 16.45 m)
    mbGable.addBox(naveX, baseY + 0.62, ez, 13.8, 1.25, 1.38, colCanteraWarm, { groundY: baseY });

    // Lower Bell-Gable Tier: 3 Open Semicircular Bell Arches (Y = 16.45 -> 21.35 m, total width 10.2 m)
    mbGable.addArcadeRow(naveX, baseY + 1.25, ez, 3, 3.35, 4.90, 1.28, 0.92, colCanteraLight, {
      segs: 14,
      plinthHeight: 0.35,
      corniceHeight: 0.62,
      keystone: true,
      groundY: baseY,
      aoStrength: 0.26,
    });
    // Engaged Doric pilasters between the 3 bell arches
    for (let p = 0; p <= 3; p++) {
      const px = naveX - 5.025 + p * 3.35;
      mbTrim.addBox(px, baseY + 3.45, ez + 0.68, 0.48, 4.25, 0.26, colCanteraDeep, { groundY: baseY });
    }

    // Sweeping Baroque S-Scroll Buttress Wings (Aletones) flanking the Lower Espadana Tier
    for (const sx of [-1, 1]) {
      const wingPts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const lx = sx * (8.6 - t * 3.3 + 0.26 * Math.sin(t * TAU));
        const ly = baseY + 0.45 + t * 5.35;
        wingPts.push([naveX + lx, ly, ez]);
      }
      mbTrim.addTube(wingPts, 0.34, 8, colOchreGold, { groundY: baseY, aoStrength: 0.20 });
      addPlateresqueFinial(mbTrim, naveX + sx * 8.6, baseY + 0.65, ez, 0.95, colOchreGold, 8, baseY);
      addPlateresqueFinial(mbTrim, naveX + sx * 5.2, baseY + 6.15, ez, 0.88, colOchreGold, 8, baseY);
    }

    // Upper Bell-Gable Crown Tier: Single Royal Bell Arch + Triangular Pediment (Y = 21.35 -> 26.25 m)
    const tier2Y = baseY + 6.15; // 21.35 m
    mbGable.addArch(naveX, tier2Y, ez, 4.10, 3.85, 1.18, 0.88, 16, colCanteraLight, {
      spandrel: true,
      keystone: true,
      groundY: tier2Y,
    });
    for (const sx of [-1, 1]) {
      const upperScroll = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        upperScroll.push([naveX + sx * (3.85 - t * 1.80), tier2Y + 0.15 + t * 3.65, ez]);
      }
      mbTrim.addTube(upperScroll, 0.26, 7, colOchreGold, { groundY: tier2Y });
      addPlateresqueFinial(mbTrim, naveX + sx * 2.15, tier2Y + 4.15, ez, 0.72, colOchreGold, 8, tier2Y);
    }

    // Classical Plateresque Pediment Crown & Carved Stone Cross (topping cleanly at Y = 27.65 m!)
    mbTrim.addGabledRoof(naveX, tier2Y + 4.02, ez, 4.35, 1.12, 1.26, colCanteraWarm, {
      ridgeAlong: "z",
      overhang: 0.18,
      thickness: 0.16,
      groundY: tier2Y,
    });
    mbTrim.addBox(naveX, 27.05, ez, 0.24, 1.20, 0.24, colOchreGold, { groundY: 25.0 });
    mbTrim.addBox(naveX, 27.25, ez, 0.88, 0.22, 0.24, colOchreGold, { groundY: 25.0 });

    // 4 Cast-Bronze Historic Bells with Cedar Yokes hanging inside the 4 Open Espadana Arches!
    const bellCenters = [
      [naveX - 3.35, baseY + 4.65, 0.82],
      [naveX, baseY + 4.75, 0.96],
      [naveX + 3.35, baseY + 4.65, 0.82],
      [naveX, tier2Y + 2.85, 0.86],
    ];
    for (const [bx, byTop, sc] of bellCenters) {
      mbWood.addBox(bx, byTop + 0.14 * sc, ez, 1.18 * sc, 0.26 * sc, 0.36 * sc, colCedarDark, { groundY: baseY });
      mbBell.addLathe(
        bx,
        byTop - 1.05 * sc,
        ez,
        [
          [0.58 * sc, 0.00],
          [0.44 * sc, 0.24 * sc],
          [0.35 * sc, 0.72 * sc],
          [0.24 * sc, 1.02 * sc],
          [0.00, 1.05 * sc],
        ],
        16,
        colBronze,
        { groundY: baseY, aoStrength: 0.20 }
      );
    }

    childNodes.push(scene.addNode({ name: "Stepped_Espadana_Bell_Gable", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Central_Ribbed_Vault_Roof (Ribbed Groin Vaults & Octagonal Crossing Dome)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Central_Ribbed_Vault_Roof");
    const mbVault = grp.addPrimitive(matPlazaStone, "extrados_vaults_and_dome_shell");
    const mbRibs = grp.addPrimitive(matCanteraCarved, "cantera_vault_ribs_and_drum");
    const mbGlow = grp.addPrimitive(matAmberGlow, "dome_drum_clerestory_glow");

    // Curved Extrados Masonry Barrel/Groin Vault spanning Nave Roof (Z = -7.8 -> +8.6 m)
    const vStations = [];
    for (let k = 0; k <= 16; k++) {
      const vz = -7.8 + (k / 16) * 16.4;
      const swell = 0.24 * Math.sin(((k / 16) * 3) * Math.PI);
      const row = [];
      for (let i = 0; i <= 14; i++) {
        const a = (1 - i / 14) * Math.PI;
        row.push([naveX + Math.cos(a) * 7.8, naveTopY + Math.sin(a) * (2.55 + swell), vz]);
      }
      vStations.push(row);
    }
    addLoftSurface(mbVault, vStations, colVaultMortar, { groundY: naveTopY, aoStrength: 0.24 });

    // Transverse & Diagonal Carved Cantera Vault Ribs (Nervaduras) across Roof Extrados
    for (const rz of [-7.6, -2.2, 3.2, 8.5]) {
      const rib = [];
      for (let i = 0; i <= 14; i++) {
        const a = (Math.PI * i) / 14;
        rib.push([naveX + Math.cos(a) * 7.95, naveTopY + Math.sin(a) * 2.65, rz]);
      }
      mbRibs.addTube(rib, 0.28, 6, colCanteraWarm, { groundY: naveTopY });
    }

    // Octagonal Sanctuary Crossing Drum, Ribbed Masonry Dome & Lantern (Z = -13.2 m, Y = 15.2 -> 23.6 m)
    const domeZ = -13.2;
    mbRibs.addLathe(
      naveX,
      naveTopY,
      domeZ,
      [
        [6.65, 0.00],
        [6.65, 0.50],
        [6.20, 0.62],
        [6.20, 2.75],
        [6.55, 2.95],
        [6.55, 3.18],
        [5.95, 3.18],
      ],
      8,
      colCanteraLight,
      { phase: Math.PI / 8, groundY: naveTopY, aoStrength: 0.26 }
    );
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8 + Math.PI / 8;
      const wx = naveX + 6.22 * Math.sin(a);
      const wz = domeZ + 6.22 * Math.cos(a);
      mbRibs.addBox(wx, naveTopY + 1.68, wz, 1.56, 1.52, 0.28, colCanteraDeep, { yaw: a, groundY: naveTopY });
      mbGlow.addBox(wx, naveTopY + 1.68, wz, 1.05, 1.12, 0.32, colAmber, {
        yaw: a,
        groundY: naveTopY,
        aoStrength: 0.05,
      });
    }
    mbVault.addLathe(
      naveX,
      naveTopY + 3.18,
      domeZ,
      [
        [6.00, 0.00],
        [5.80, 0.95],
        [5.10, 1.95],
        [3.90, 2.80],
        [2.35, 3.35],
        [1.10, 3.60],
        [0.00, 3.64],
      ],
      16,
      colVaultMortar,
      { groundY: naveTopY, aoStrength: 0.20 }
    );
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      const rib = [];
      for (let s = 0; s <= 7; s++) {
        const ang = (s / 7) * (Math.PI * 0.45);
        rib.push([
          naveX + 6.04 * Math.cos(ang) * Math.sin(a),
          naveTopY + 3.18 + 3.65 * Math.sin(ang),
          domeZ + 6.04 * Math.cos(ang) * Math.cos(a),
        ]);
      }
      mbRibs.addTube(rib, 0.16, 6, colCanteraLight, { groundY: naveTopY });
    }
    mbRibs.addLathe(
      naveX,
      naveTopY + 6.75,
      domeZ,
      [
        [1.24, 0.00],
        [1.12, 1.25],
        [1.32, 1.40],
        [0.75, 1.98],
        [0.16, 2.42],
        [0.00, 2.55],
      ],
      8,
      colCanteraLight,
      { groundY: naveTopY }
    );

    childNodes.push(scene.addNode({ name: "Central_Ribbed_Vault_Roof", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Side_Cloister_Arcade (2-Story 7-Bay Arched Portico & University Cloister)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Side_Cloister_Arcade");
    const mbArcade = grp.addPrimitive(matCanteraGolden, "cloister_portico_arches_and_walls");
    const mbCarved = grp.addPrimitive(matCanteraCarved, "cloister_columns_and_pediments");
    const mbWood = grp.addPrimitive(matCedarDoors, "cloister_reading_doors_and_beams");
    const mbGlow = grp.addPrimitive(matAmberGlow, "cloister_gallery_windows");

    const wingD = zFront - (zBack + 1.2); // 27.6 m (Z = -17.4 -> +10.2 m)
    const wingCenterZ = (zFront + zBack + 1.2) * 0.5; // -3.6 m
    const groundStoryH = 5.45;
    const upperStoryH = 5.50;

    // Open-Sky 4-Sided Colonial Cloister Courtyard (Patio de Santo Tomas, centered at X=+12.0, Z=-5.6)!
    // Perimeter gallery wings (3.4 m deep around a 14.0 x 13.6 m open sunlit courtyard)
    const patX = 12.0;
    const patZ = -5.6;
    const fullH = groundStoryH + upperStoryH;
    // North rear cloister wing, East street wing, West nave-adjoining wing, and South front portico wing
    mbArcade.addBox(wingCenterX + 0.2, podiumY + fullH * 0.5, zBack + 2.8, wingW - 0.4, fullH, 3.4, shadeColor(colCanteraLight, 0.96), {
      groundY: podiumY,
      aoStrength: 0.36,
    });
    mbArcade.addBox(wingX1 - 1.9, podiumY + fullH * 0.5, patZ, 3.8, fullH, 16.4, shadeColor(colCanteraLight, 0.96), {
      groundY: podiumY,
      aoStrength: 0.36,
    });
    mbArcade.addBox(wingX0 + 2.2, podiumY + fullH * 0.5, patZ, 3.6, fullH, 16.4, shadeColor(colCanteraLight, 0.96), {
      groundY: podiumY,
      aoStrength: 0.36,
    });
    // South front gallery wall above open ground-floor Plaza Universidad portico
    mbArcade.addBox(wingCenterX + 0.2, podiumY + groundStoryH + upperStoryH * 0.5, zFront - 1.7, wingW - 0.4, upperStoryH, 3.4, colCanteraLight, {
      groundY: podiumY,
      aoStrength: 0.30,
    });

    // 4-Sided 2-Story Interior Cloister Courtyard Arcades + 16 Fluted Tuscan Columns + Octagonal Fountain!
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const ax = patX + Math.sin(yaw) * 6.8;
      const az = patZ + Math.cos(yaw) * 6.8;
      mbArcade.addArcadeRow(ax, podiumY, az, 4, 3.4, groundStoryH, 0.58, 0.54, colCanteraWarm, {
        yaw,
        segs: 12,
        plinthHeight: 0.42,
        corniceHeight: 0.48,
        keystone: true,
        groundY: podiumY,
      });
      mbArcade.addArcadeRow(ax, podiumY + groundStoryH, az, 4, 3.4, upperStoryH - 0.2, 0.54, 0.50, colCanteraLight, {
        yaw,
        segs: 12,
        plinthHeight: 0.85,
        corniceHeight: 0.48,
        keystone: true,
        groundY: podiumY + groundStoryH,
      });
      for (let c = 0; c <= 4; c++) {
        const off = -6.8 + c * 3.4;
        const cxCol = ax + Math.cos(yaw) * off;
        const czCol = az - Math.sin(yaw) * off;
        mbCarved.addCylinder(cxCol, podiumY + 0.42, czCol, 0.24, 0.21, 3.05, 20, colOchreGold, {
          flutes: 10,
          rings: 2,
          groundY: podiumY,
        });
      }
    }
    // Sculpted Octagonal Colonial Cantera Fountain at Center of Cloister Patio
    mbCarved.addLathe(
      patX,
      podiumY,
      patZ,
      [
        [2.35, 0.00],
        [2.35, 0.22],
        [2.05, 0.24],
        [2.05, 0.72],
        [2.18, 0.82],
        [1.82, 0.82],
        [1.82, 0.58],
        [0.48, 0.58],
        [0.36, 1.38],
        [1.08, 1.56],
        [1.15, 1.68],
        [0.24, 1.68],
        [0.18, 2.28],
        [0.52, 2.42],
        [0.00, 2.62],
      ],
      8,
      colCanteraWarm,
      { groundY: podiumY, aoStrength: 0.28 }
    );

    // Ground-Floor 7-Bay Monumental Cantera Portico Arcade facing +Z onto Plaza Universidad Steps!
    mbArcade.addArcadeRow(wingCenterX + 0.2, podiumY, zFront - 0.38, 7, (wingW - 0.4) / 7, groundStoryH, 0.76, 0.68, colCanteraWarm, {
      segs: 14,
      plinthHeight: 0.48,
      corniceHeight: 0.56,
      keystone: true,
      groundY: podiumY,
      aoStrength: 0.32,
    });
    // Fluted engaged Tuscan columns fronting each of the 8 front portico piers!
    const frontBayW = (wingW - 0.4) / 7;
    for (let p = 0; p <= 7; p++) {
      const px = wingX0 + 0.4 + p * frontBayW;
      mbCarved.addCylinder(px, podiumY + 0.48, zFront + 0.04, 0.26, 0.22, 3.15, 24, colCanteraLight, {
        flutes: 12,
        rings: 2,
        groundY: podiumY,
      });
    }
    // Return 3-bay portico arcade along East Calle Colon flank (+X = 24.8 m)
    mbArcade.addArcadeRow(wingX1 - 0.38, podiumY, zFront - 5.6, 3, 3.6, groundStoryH, 0.76, 0.68, colCanteraWarm, {
      yaw: Math.PI * 0.5,
      segs: 12,
      plinthHeight: 0.48,
      corniceHeight: 0.56,
      keystone: true,
      groundY: podiumY,
    });

    // Carved Cedar Doors & Warm Library Windows inside the Shaded Ground-Floor Portico & Upper Gallery
    const bayW = (wingW - 0.4) / 7;
    for (let b = 0; b < 7; b++) {
      const bx = wingX0 + 0.4 + (b + 0.5) * bayW;
      if (b % 2 === 1) {
        mbWood.addBox(bx, podiumY + 1.85, zFront - 3.35, 1.75, 3.50, 0.22, colCedarDark, { groundY: podiumY });
      } else {
        mbGlow.addBox(bx, podiumY + 2.35, zFront - 3.35, 1.55, 2.30, 0.20, colAmber, {
          groundY: podiumY,
          aoStrength: 0.06,
        });
      }
      mbWood.addBox(bx, podiumY + groundStoryH - 0.16, zFront - 1.85, 0.24, 0.28, 3.0, colCedarDark, {
        groundY: podiumY,
      });

      const wy2 = podiumY + groundStoryH + 2.45;
      mbCarved.addBox(bx, wy2, zFront + 0.10, 1.86, 2.95, 0.28, colCanteraWarm, { groundY: 6.0 });
      mbGlow.addBox(bx, wy2, zFront + 0.14, 1.32, 2.42, 0.24, colAmber, {
        groundY: 6.0,
        aoStrength: 0.05,
      });
      mbCarved.addGabledRoof(bx, wy2 + 1.52, zFront + 0.18, 2.05, 0.46, 0.42, colOchreGold, {
        ridgeAlong: "z",
        overhang: 0.08,
        thickness: 0.10,
        groundY: 6.0,
      });
    }

    // East Flank (+X = 24.8 m) Upper & Lower Library Windows
    for (let k = 0; k < 4; k++) {
      const ez = -14.5 + k * 4.5;
      mbCarved.addBox(wingX1 + 0.08, podiumY + 2.6, ez, 0.28, 2.45, 1.75, colCanteraWarm, { groundY: podiumY });
      mbGlow.addBox(wingX1 + 0.12, podiumY + 2.6, ez, 0.22, 1.95, 1.30, colAmber, { groundY: podiumY, aoStrength: 0.06 });
      mbCarved.addBox(wingX1 + 0.08, podiumY + 8.0, ez, 0.28, 2.65, 1.75, colCanteraWarm, { groundY: 6.0 });
      mbGlow.addBox(wingX1 + 0.12, podiumY + 8.0, ez, 0.22, 2.15, 1.30, colAmber, { groundY: 6.0, aoStrength: 0.06 });
    }

    childNodes.push(scene.addNode({ name: "Side_Cloister_Arcade", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Carved_Cornice_And_Finials (Wrapped Cornices, Balustrades, Finials & Spouts)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Carved_Cornice_And_Finials");
    const mbCornice = grp.addPrimitive(matCanteraCarved, "plateresque_cornices_and_parapets");
    const mbFinials = grp.addPrimitive(matCanteraGolden, "carved_finials_and_rain_spouts");

    // Continuous Projecting Plateresque Entablature Cornice & Roof Parapet around Nave (Y = 15.2 m)
    const naveW = naveHalfW * 2;
    const naveD = zFront - zBack;
    const naveCenterZ = (zFront + zBack) * 0.5;
    mbCornice.addCorniceProfile(naveX, naveTopY - 0.82, naveCenterZ, 1, 0.62, null, colCanteraDeep, {
      wrapRect: [naveW + 0.24, naveD + 0.24],
      height: 0.85,
      groundY: 12.0,
    });
    for (const sx of [-1, 1]) {
      mbCornice.addBox(naveX + sx * (naveHalfW - 0.24), naveTopY + 0.46, naveCenterZ - 0.4, 0.48, 0.92, naveD - 1.2, colCanteraLight, {
        groundY: naveTopY,
      });
    }

    // Open Turned-Stone Balustrade Crown around 2-Story Cloister Wing Roofline (Y = 11.8 -> 12.75 m, 64 turned balusters!)
    const wingD = zFront - (zBack + 1.2);
    const wingCenterZ = (zFront + zBack + 1.2) * 0.5;
    mbCornice.addCorniceProfile(wingCenterX, wingTopY - 0.68, wingCenterZ, 1, 0.52, null, colCanteraDeep, {
      wrapRect: [wingW + 0.16, wingD + 0.16],
      height: 0.72,
      groundY: 9.0,
    });
    mbCornice.addBox(wingCenterX, wingTopY + 0.08, zFront - 0.24, wingW, 0.16, 0.48, colCanteraLight, { groundY: wingTopY });
    mbCornice.addBox(wingCenterX, wingTopY + 0.82, zFront - 0.24, wingW, 0.14, 0.52, colCanteraWarm, { groundY: wingTopY });
    mbCornice.addBox(wingX1 - 0.24, wingTopY + 0.08, wingCenterZ, 0.48, 0.16, wingD, colCanteraLight, { groundY: wingTopY });
    mbCornice.addBox(wingX1 - 0.24, wingTopY + 0.82, wingCenterZ, 0.52, 0.14, wingD, colCanteraWarm, { groundY: wingTopY });

    const balusterProf = [
      [0.10, 0.00],
      [0.06, 0.12],
      [0.13, 0.28],
      [0.12, 0.42],
      [0.06, 0.54],
      [0.10, 0.60],
    ];
    for (let b = 0; b < 34; b++) {
      const bx = wingX0 + 0.6 + (b / 33) * (wingW - 1.0);
      mbFinials.addLathe(bx, wingTopY + 0.16, zFront - 0.24, balusterProf, 8, colCanteraLight, { groundY: wingTopY });
    }
    for (let b = 0; b < 34; b++) {
      const bz = zBack + 1.6 + (b / 33) * (wingD - 0.8);
      mbFinials.addLathe(wingX1 - 0.24, wingTopY + 0.16, bz, balusterProf, 8, colCanteraLight, { groundY: wingTopY });
    }

    // 12 Nave Buttress Finials + 6 West/East Nave Carved Stone Rain Spouts
    const buttressZ = [-18.2, -12.6, -7.0, -1.4, 4.2, 9.8];
    for (const bz of buttressZ) {
      for (const sx of [-1, 1]) {
        addPlateresqueFinial(
          mbFinials,
          naveX + sx * (naveHalfW - 0.22),
          naveTopY + 0.92,
          bz,
          0.74,
          colOchreGold,
          8,
          naveTopY
        );
        if (sx < 0) {
          // Carved stone cannon rain spout on scrolled corbel along West nave wall
          const wallX = naveX - naveHalfW;
          mbFinials.addTube([[wallX + 0.2, naveTopY - 0.18, bz], [wallX - 1.45, naveTopY - 0.26, bz]], 0.14, 8, colCanteraWarm, {
            groundY: 12.0,
          });
          mbCornice.addTube([[wallX, naveTopY - 0.75, bz], [wallX - 0.85, naveTopY - 0.24, bz]], 0.10, 6, colCanteraDeep, {
            groundY: 12.0,
          });
        }
      }
    }

    // 14 Carved Plateresque Rooftop Urn Finials & 4 Stone Rain Spouts crowning Cloister Wing Skyline
    const bayW = (wingW - 0.4) / 7;
    for (let j = 0; j <= 7; j++) {
      const fx = wingX0 + 0.4 + j * bayW;
      addPlateresqueFinial(mbFinials, fx, wingTopY + 0.84, zFront - 0.24, 0.66, colOchreGold, 8, wingTopY);
    }
    for (let k = 0; k < 5; k++) {
      const fz = zFront - 0.24 - k * 6.5;
      addPlateresqueFinial(mbFinials, wingX1 - 0.24, wingTopY + 0.84, fz, 0.66, colOchreGold, 8, wingTopY);
      if (k > 0) {
        mbFinials.addTube([[wingX1 - 0.2, wingTopY - 0.18, fz], [wingX1 + 1.28, wingTopY - 0.25, fz]], 0.13, 8, colCanteraWarm, {
          groundY: 9.0,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Carved_Cornice_And_Finials", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Wrought_Iron_Grilles_And_Lamps (Window Cages, Balconies & 12 Faroles)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wrought_Iron_Grilles_And_Lamps");
    const mbIron = grp.addPrimitive(matWroughtIron, "colonial_wrought_iron_grilles_and_lamps");
    const mbGlow = grp.addPrimitive(matAmberGlow, "farol_warm_amber_globes");

    // Ornate Wrought-Iron Choir Balcony Railing above Main Plateresque Portal + 7 Cloister Upper Balconies
    const addBalconyRailing = (bx, by, bz, width) => {
      mbIron.addBox(bx, by, bz + 0.24, width + 0.22, 0.08, 0.56, colIron, { groundY: by - 1.0 });
      mbIron.addBox(bx, by + 0.96, bz + 0.48, width, 0.06, 0.06, colIron, { groundY: by });
      const nBars = Math.max(6, Math.round(width / 0.20));
      for (let i = 0; i <= nBars; i++) {
        const px = bx - width * 0.5 + (i / nBars) * width;
        mbIron.addCylinder(px, by + 0.04, bz + 0.48, 0.022, 0.022, 0.92, 5, colIron, { groundY: by });
      }
    };

    addBalconyRailing(naveX, podiumY + 8.34, zFront + 0.56, 3.6);
    const bayW = (wingW - 0.4) / 7;
    for (let b = 0; b < 7; b++) {
      const bx = wingX0 + 0.4 + (b + 0.5) * bayW;
      addBalconyRailing(bx, podiumY + 5.52, zFront + 0.05, 1.92);
    }

    // 8 Forged Colonial Window Security Cages (Rejas) on West Nave & East Cloister Ground-Floor Windows
    for (const wz of [-15.4, -9.8, -4.2, 1.4]) {
      const wx = naveX - naveHalfW - 0.28;
      for (const ry of [2.65, 5.05]) {
        mbIron.addBox(wx, ry, wz, 0.36, 0.05, 1.90, colIron, { groundY: podiumY });
      }
      for (let i = -4; i <= 4; i++) {
        mbIron.addCylinder(wx - 0.14, 2.65, wz + i * 0.20, 0.020, 0.020, 2.40, 5, colIron, { groundY: podiumY });
      }
    }
    for (let k = 0; k < 4; k++) {
      const ez = -14.5 + k * 4.5;
      const wx = wingX1 + 0.26;
      for (const ry of [podiumY + 1.45, podiumY + 3.75]) {
        mbIron.addBox(wx, ry, ez, 0.32, 0.05, 1.72, colIron, { groundY: podiumY });
      }
      for (let i = -3; i <= 3; i++) {
        mbIron.addCylinder(wx + 0.12, podiumY + 1.45, ez + i * 0.22, 0.020, 0.020, 2.30, 5, colIron, { groundY: podiumY });
      }
    }

    // 12 Warm Colonial Guadalajara Cast-Iron Street Faroles & Portico Hanging Lanterns
    const streetLamps = [
      [-23.5, 16.0], [-14.8, 16.0], [-7.2, 16.0], [1.5, 16.0],
      [10.8, 16.0], [20.2, 16.0], [26.2, 11.0], [26.2, -3.0],
    ];
    for (const [lx, lz] of streetLamps) {
      mbIron.addLathe(
        lx,
        0.18,
        lz,
        [
          [0.28, 0.00],
          [0.28, 0.20],
          [0.18, 0.42],
          [0.14, 1.15],
          [0.20, 1.25],
          [0.08, 1.42],
          [0.065, 4.15],
          [0.16, 4.26],
          [0.05, 4.40],
        ],
        8,
        colIron,
        { groundY: 0.18, aoStrength: 0.30 }
      );
      mbGlow.addCylinder(lx, 4.40, lz, 0.15, 0.22, 0.50, 6, colAmber, {
        groundY: 4.2,
        aoStrength: 0.04,
      });
      mbIron.addLathe(
        lx,
        4.90,
        lz,
        [
          [0.30, 0.00],
          [0.14, 0.16],
          [0.02, 0.38],
        ],
        6,
        colIron,
        { groundY: 4.2 }
      );
    }

    // 4 Suspended Wrought-Iron & Amber Portico Lanterns hanging inside the Cloister Arcade Bays
    for (const b of [0, 2, 4, 6]) {
      const lx = wingX0 + 0.4 + (b + 0.5) * bayW;
      const lz = zFront - 1.85;
      mbIron.addCylinder(lx, podiumY + 4.45, lz, 0.022, 0.022, 0.85, 6, colIron, { groundY: 4.0 });
      mbGlow.addCylinder(lx, podiumY + 4.00, lz, 0.14, 0.20, 0.45, 6, colAmber, {
        groundY: 4.0,
        aoStrength: 0.04,
      });
      mbIron.addLathe(lx, podiumY + 4.45, lz, [[0.26, 0], [0.08, 0.18], [0, 0.24]], 6, colIron, { groundY: 4.0 });
    }

    childNodes.push(scene.addNode({ name: "Wrought_Iron_Grilles_And_Lamps", mesh: grp.index }));
  }

  // Root assembly node
  scene.addNode({
    name: "BiblioOctavioPaz_Root",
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
    author: AUTHOR_ALIAS,
    glbFile: entry.glbFile,
    builderScript: BUILDER_NAME,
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

buildBiblioOctavioPaz();
