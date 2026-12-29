#!/usr/bin/env node
/**
 * Wave-3 Landmark Shard Builder: L34 - Templo de Nuestra Senora de Aranzazu Barroco
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (1749-1752 Churrigueresque Baroque Gem, Plaza Dos Templos, Guadalajara):
 *   - Grounded basalt and golden cantera Dos Templos atrium plaza (35.6 x 47.6 m, Y = 0.0000 m)
 *     with raised forecourt steps, geometric cantera inlays, and carved Cruz Atrial
 *   - Five-bay golden cantera single-nave church body with deep stepped buttresses,
 *     four curved extrados barrel-vault roof bays, octagonal sanctuary drum & ribbed dome,
 *     and attached two-bay vaulted Baroque sacristy wing
 *   - Richly sculpted two-story 1749 Churrigueresque main portal & lateral side doorway
 *     with studded cedar doors, saint niches with shell canopies, and octagonal choir window
 *   - 14 multi-tiered Churrigueresque estipite pilasters (inverted obelisk shafts, pinched collars,
 *     medallion blocks, acanthus capitals, C-scroll volutes) & mixtilinear crest remate
 *   - Delicate corner Baroque two-tier belfry tower with 16 fluted colonnettes, 5 bronze bells,
 *     ribbed cupola, and forged wrought-iron cross rising to Y = 25.65 m
 *   - 14 carved stone gargoyle cannon rain spouts on S-corbels + mixtilinear roof parapets
 *   - 8 splayed Baroque clerestory arched windows + 3 octagonal sacristy oculus windows
 *   - Inverted-arch stone atrium parapet wall, wrought-iron gates, stone benches & 10 warm faroles
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "L34";
const BUILDER_NAME = "build_L34.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;
const SQRT2_HALF = Math.SQRT1_2;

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
  const fade = (1.0 - aoStrength) + aoStrength * (1.0 - Math.exp(-h / 3.6));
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

/**
 * Vertex-shared lofted surface across K stations of M 3D points each.
 */
function addLoftSurface(mb, stations, rgba, opts = {}) {
  const K = stations.length;
  if (K < 2) return;
  const M = stations[0].length;
  if (M < 2) return;
  const closed = Boolean(opts.closedLoop);
  const flip = Boolean(opts.flip);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.32;
  const extra = opts.extraAO ?? 1.0;
  const cols = closed ? M + 1 : M;

  const ringStarts = [];
  for (let k = 0; k < K; k++) {
    const start = mb.vertexCount;
    ringStarts.push(start);
    const prevR = stations[Math.max(0, k - 1)];
    const nextR = stations[Math.min(K - 1, k + 1)];
    const curR = stations[k];

    for (let c = 0; c < cols; c++) {
      const j = c % M;
      const jPrev = closed ? (j - 1 + M) % M : Math.max(0, j - 1);
      const jNext = closed ? (j + 1) % M : Math.min(M - 1, j + 1);
      const p = curR[j];
      const tk = [nextR[j][0] - prevR[j][0], nextR[j][1] - prevR[j][1], nextR[j][2] - prevR[j][2]];
      const tj = [curR[jNext][0] - curR[jPrev][0], curR[jNext][1] - curR[jPrev][1], curR[jNext][2] - curR[jPrev][2]];
      let [nx, ny, nz] = norm3(...cross3(tk, tj));
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        c * 0.5, k * 0.5,
        aoShade(rgba, p[1], ny, groundY, aoStr, extra)
      );
    }
  }

  for (let k = 0; k < K - 1; k++) {
    const a0 = ringStarts[k];
    const b0 = ringStarts[k + 1];
    for (let c = 0; c < cols - 1; c++) {
      if (!flip) mb.addQuad(a0 + c, b0 + c, b0 + c + 1, a0 + c + 1);
      else mb.addQuad(a0 + c, a0 + c + 1, b0 + c + 1, b0 + c);
    }
  }
}

/**
 * Adds a Baroque carved urn finial (jarron flamigero) at (cx, y0, cz).
 */
function addBaroqueUrn(mb, cx, y0, cz, scale, rgba, segs = 8, groundY = 0.0) {
  const s = scale;
  mb.addLathe(
    cx,
    y0,
    cz,
    [
      [0.26 * s, 0.00],
      [0.26 * s, 0.14 * s],
      [0.15 * s, 0.28 * s],
      [0.29 * s, 0.68 * s],
      [0.31 * s, 0.88 * s],
      [0.19 * s, 1.12 * s],
      [0.23 * s, 1.24 * s],
      [0.15 * s, 1.52 * s],
      [0.07 * s, 1.74 * s],
      [0.00, 1.88 * s],
    ],
    Math.min(segs, 8),
    rgba,
    { groundY, aoStrength: 0.24 }
  );
}

/**
 * Adds an authentic 18th-century Mexican Churrigueresque Estipite Pilaster:
 *   - Moulded Attic pedestal plinth
 *   - Pinched torus necking
 *   - Inverted truncated square obelisk shaft (flaring wider from bottom to top!)
 *   - Pinched collar & carved floral medallion cube (cubo central)
 *   - Fluted Corinthian-acanthus capital & stepped abacus
 *   - 4 sculpted C-scroll stone corner volutes & gilded relief bosses
 */
function addChurrigueresqueEstipite(mbStone, mbRelief, cx, y0, cz, height, baseHalfW, colStone, colGold, opts = {}) {
  const h = height;
  const w = baseHalfW;
  const rSq = w / SQRT2_HALF; // Square-plan radius so half-width along X/Z equals w
  const yaw = opts.yaw ?? 0.0;
  const groundY = opts.groundY ?? 0.36;

  // 20-station square-plan Churrigueresque estipite profile
  const profile = [
    [rSq * 1.18, 0.00 * h],
    [rSq * 1.18, 0.10 * h],
    [rSq * 0.96, 0.13 * h],
    [rSq * 0.96, 0.20 * h],
    [rSq * 1.10, 0.22 * h],
    [rSq * 0.56, 0.25 * h], // Deep pinched collar at foot of inverted obelisk
    [rSq * 0.62, 0.28 * h],
    [rSq * 1.06, 0.54 * h], // Inverted truncated pyramid flaring outward!
    [rSq * 1.16, 0.56 * h],
    [rSq * 0.60, 0.60 * h], // Upper pinched necking
    [rSq * 1.08, 0.63 * h], // Medallion cube lower cornice
    [rSq * 1.04, 0.74 * h], // Central carved cube (cubo)
    [rSq * 1.14, 0.76 * h],
    [rSq * 0.64, 0.79 * h], // Capital necking
    [rSq * 0.78, 0.83 * h],
    [rSq * 0.94, 0.90 * h], // Flaring acanthus bell
    [rSq * 1.22, 0.95 * h], // Corinthian volute crown
    [rSq * 1.28, 0.97 * h],
    [rSq * 1.28, 1.00 * h],
    [0.00, 1.00 * h],
  ];

  mbStone.addLathe(cx, y0, cz, profile, 4, colStone, {
    phase: Math.PI * 0.25 + yaw,
    groundY,
    aoStrength: 0.34,
  });

  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  // Carved golden-ochre floral medallions & foliage swags on front & flank faces
  for (const yFrac of [0.16, 0.42, 0.685, 0.89]) {
    const rad = yFrac === 0.42 ? w * 0.82 : w * 0.96;
    const fp = xf(0, yFrac * h, rad + 0.03);
    mbRelief.addSphere(fp[0], fp[1], fp[2], w * 0.42, w * 0.48, 0.08, 6, 8, colGold, {
      groundY,
      aoStrength: 0.22,
    });
  }

  // 4 sculpted C-scroll stone volute brackets flanking the inverted obelisk & capital
  for (const side of [-1, 1]) {
    for (const [yBot, yTop, reach] of [[0.26, 0.54, 1.22], [0.80, 0.96, 1.26]]) {
      const scrollPts = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const a = t * Math.PI;
        const lx = side * (w * 0.72 + w * (reach - 0.72) * Math.sin(a) + 0.04 * Math.cos(a * 2));
        const ly = (yBot + (yTop - yBot) * t) * h;
        scrollPts.push(xf(lx, ly, w * 0.42));
      }
      mbRelief.addTube(scrollPts, w * 0.14, 5, colGold, { groundY, aoStrength: 0.24 });
    }
  }
}

function buildAranzazu() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L34_Templo_De_Aranzazu_Barroco");

  // Authentic Guadalajara Baroque PBR Materials (Strictly Zero-Blue)
  const matCanteraGolden = scene.addMaterial("Cantera_Dorada_Aranzazu", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Churrigueresca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.70,
  });
  const matBasaltPlaza = scene.addMaterial("Recinto_Volcanico_Dos_Templos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.90,
  });
  const matCedarBronze = scene.addMaterial("Cedro_Y_Bronce_Colonial", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.36,
    roughnessFactor: 0.52,
  });
  const matWroughtIron = scene.addMaterial("Hierro_Forjado_Barroco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.40,
  });
  const matBronzeBell = scene.addMaterial("Bronce_Campanas_Aranzazu", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.85,
    roughnessFactor: 0.28,
  });
  const matBotanical = scene.addMaterial("Follaje_Atrio_Naranjos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.86,
  });
  const matWarmAmberGlow = scene.addMaterial("Vitral_Y_Faroles_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.95, 0.58, 0.16],
  });

  // Zero-Blue Linear Colors from WORK_QUEUE.json paletteHexes
  const colCanteraLight = hexToLinear("#D8B58E");
  const colCanteraHoney = hexToLinear("#B88A5E");
  const colOchreRelief = hexToLinear("#E8C366");
  const colCedar = hexToLinear("#8A5E3B");
  const colDarkCedar = hexToLinear("#593922");
  const colIron = hexToLinear("#3A322C");
  const colBasalt = hexToLinear("#4D443D");
  const colBasaltLight = hexToLinear("#6E6257");
  const colVaultMortar = hexToLinear("#A8774E");
  const colBronze = hexToLinear("#9C7338");
  const colFoliage = hexToLinear("#3D6B48");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Core church coordinates inside 35.6 x 25.65 x 47.6 m footprint (centered at XZ = 0,0)
  // Nave axis at X = -1.8 m, running from Z = -21.0 m (apse) to Z = +11.2 m (main facade facing +Z Dos Templos plaza)
  const naveX = -1.8;
  const naveHalfW = 8.4; // Nave spans X = -10.2 to +6.6 m (width = 16.8 m)
  const zApse = -19.8;
  const zFacade = 11.2;
  const naveWallTop = 13.2;
  const atriumTopY = 0.36;

  // =========================================================================
  // 1. Dos_Templos_Atrium_Base (Grounded strictly at Y = 0.0000 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Dos_Templos_Atrium_Base");
    const mbBasalt = grp.addPrimitive(matBasaltPlaza, "plaza_basalt_apron");
    const mbCantera = grp.addPrimitive(matCanteraGolden, "atrium_terrace_and_steps");
    const mbFoliage = grp.addPrimitive(matBotanical, "atrium_citrus_planters");

    // Outer Dos Templos street/promenade apron grounded strictly at Y = 0.0000 m (35.6 x 47.6 m)
    mbBasalt.addBox(0, 0.08, 0, 35.6, 0.16, 47.6, colBasalt, {
      groundY: 0.0,
      aoStrength: 0.24,
    });
    // Perimeter golden cantera sidewalk curb border
    for (const sz of [-23.4, 23.4]) {
      mbCantera.addBox(0, 0.10, sz, 35.4, 0.20, 0.65, colCanteraHoney, { groundY: 0.0 });
    }
    for (const sx of [-17.4, 17.4]) {
      mbCantera.addBox(sx, 0.10, 0, 0.65, 0.20, 46.2, colCanteraHoney, { groundY: 0.0 });
    }

    // Raised 2-step Baroque church atrium platform (Y = 0.16 -> 0.36 m, 33.4 x 45.2 m)
    mbCantera.addBox(0, 0.21, 0, 33.8, 0.10, 45.6, shadeColor(colCanteraHoney, 0.94), {
      groundY: 0.0,
      aoStrength: 0.22,
    });
    mbCantera.addBox(0, 0.31, 0, 33.0, 0.10, 44.8, colCanteraLight, {
      groundY: 0.0,
      aoStrength: 0.20,
    });

    // Ceremonial geometric cantera & basalt carpet runner leading from front gate (+22.4) to main portal (+11.2)
    mbBasalt.addBox(naveX, 0.37, 16.9, 6.4, 0.025, 11.2, colBasaltLight, { groundY: 0.36, aoStrength: 0.12 });
    for (let k = 0; k < 5; k++) {
      const kz = 12.5 + k * 2.2;
      mbCantera.addBox(naveX, 0.382, kz, 2.2, 0.02, 2.2, colOchreRelief, {
        yaw: Math.PI * 0.25,
        groundY: 0.36,
        aoStrength: 0.10,
      });
    }
    // Lateral promenade stone runner leading to side Baroque doorway on +X flank
    mbBasalt.addBox(11.6, 0.37, 2.2, 8.6, 0.025, 16.4, colBasaltLight, { groundY: 0.36, aoStrength: 0.12 });

    // Sculpted Colonial Stone Cruz Atrial on 3-tier carved pedestal in East Forecourt (X = +8.8, Z = +16.8)
    const cxCross = 8.8;
    const czCross = 16.8;
    mbCantera.addLathe(
      cxCross,
      atriumTopY,
      czCross,
      [
        [1.55, 0.00],
        [1.55, 0.26],
        [1.22, 0.28],
        [1.22, 0.54],
        [0.92, 0.56],
        [0.92, 0.82],
        [0.74, 0.90],
        [0.68, 1.85],
        [0.82, 1.98],
        [0.52, 2.10],
        [0.00, 2.10],
      ],
      4,
      colCanteraHoney,
      { phase: Math.PI * 0.25, groundY: atriumTopY, aoStrength: 0.32 }
    );
    // Fluted stone cross shaft & arms with trilobed Baroque tips
    mbCantera.addCylinder(cxCross, atriumTopY + 2.10, czCross, 0.20, 0.18, 2.95, 12, colCanteraLight, {
      flutes: 8,
      groundY: atriumTopY,
    });
    mbCantera.addBox(cxCross, atriumTopY + 4.15, czCross, 1.85, 0.30, 0.30, colCanteraLight, {
      groundY: atriumTopY,
    });
    for (const dx of [-0.98, 0.98]) {
      mbCantera.addSphere(cxCross + dx, atriumTopY + 4.15, czCross, 0.22, 0.22, 0.22, 8, 10, colOchreRelief, {
        groundY: atriumTopY,
      });
    }
    mbCantera.addSphere(cxCross, atriumTopY + 5.12, czCross, 0.22, 0.24, 0.22, 8, 10, colOchreRelief, {
      groundY: atriumTopY,
    });

    // 4 Carved octagonal cantera planters with manicured colonial orange trees (naranjos de patio)
    const planterCoords = [
      [-12.8, 17.2],
      [12.6, 10.2],
      [12.6, 1.2],
      [12.6, -5.2],
    ];
    for (let p = 0; p < planterCoords.length; p++) {
      const [px, pz] = planterCoords[p];
      mbCantera.addLathe(
        px,
        atriumTopY,
        pz,
        [
          [1.65, 0.00],
          [1.65, 0.48],
          [1.76, 0.58],
          [1.42, 0.58],
          [1.42, 0.42],
          [0.00, 0.42],
        ],
        8,
        colCanteraHoney,
        { groundY: atriumTopY, aoStrength: 0.28 }
      );
      mbFoliage.addTreeCluster(px, atriumTopY + 0.40, pz, 1, 0.5, 4.8, colDarkCedar, colFoliage, {
        seed: 410 + p * 37,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: atriumTopY,
      });
    }

    childNodes.push(scene.addNode({ name: "Dos_Templos_Atrium_Base", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Vaulted_Stone_Nave_Body
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Vaulted_Stone_Nave_Body");
    const mbNave = grp.addPrimitive(matCanteraGolden, "nave_ashlar_walls_and_buttresses");
    const mbCarved = grp.addPrimitive(matCanteraCarved, "cornices_drum_and_ribs");
    const mbVault = grp.addPrimitive(matBasaltPlaza, "extrados_vaults_and_dome");
    const mbGlow = grp.addPrimitive(matWarmAmberGlow, "drum_lantern_windows");

    const naveLenZ = zFacade - zApse; // 31.0 m
    const naveCenterZ = (zFacade + zApse) * 0.5; // -4.3 m
    const naveW = naveHalfW * 2; // 16.8 m
    const wallH = naveWallTop - atriumTopY; // 12.84 m

    // Moulded basalt & dark-honey cantera base socle (rodapie) + main ashlar nave walls
    mbNave.addBox(naveX, atriumTopY + 0.65, naveCenterZ, naveW + 0.36, 1.30, naveLenZ + 0.36, colCanteraHoney, {
      groundY: atriumTopY,
      aoStrength: 0.38,
    });
    mbNave.addBox(naveX, atriumTopY + wallH * 0.5, naveCenterZ, naveW, wallH, naveLenZ, colCanteraLight, {
      groundY: atriumTopY,
      aoStrength: 0.34,
    });
    // Polygonal semi-hexagonal rear apse projection (Z = -18.5 -> -21.8 m, cleanly inside atrium)
    mbNave.addCylinder(naveX, atriumTopY, zApse + 1.4, 3.8, 3.8, wallH, 6, colCanteraLight, {
      groundY: atriumTopY,
      aoStrength: 0.34,
    });

    // Mid-wall stringcourse molding & wrapped upper Baroque entablature cornice
    mbCarved.addCorniceProfile(naveX, 6.6, naveCenterZ, 1, 0.28, null, colCanteraHoney, {
      wrapRect: [naveW + 0.12, naveLenZ + 0.12],
      height: 0.36,
      groundY: atriumTopY,
    });
    mbCarved.addCorniceProfile(naveX, naveWallTop - 0.85, naveCenterZ, 1, 0.56, null, colCanteraHoney, {
      wrapRect: [naveW + 0.20, naveLenZ + 0.20],
      height: 0.88,
      groundY: atriumTopY,
    });

    // 6 pairs of deep projecting Baroque stepped stone buttresses dividing nave into 5 structural bays
    const bayZPositions = [-19.4, -13.3, -7.2, -1.1, 5.0, 10.7];
    for (const bz of bayZPositions) {
      for (const sx of [-1, 1]) {
        const bx = naveX + sx * (naveHalfW + 0.52);
        mbNave.addBox(bx, atriumTopY + 3.6, bz, 1.15, 7.2, 1.32, colCanteraHoney, {
          groundY: atriumTopY,
          aoStrength: 0.36,
        });
        mbNave.addBox(bx - sx * 0.16, atriumTopY + 9.8, bz, 0.84, 5.8, 1.12, colCanteraLight, {
          groundY: atriumTopY,
          aoStrength: 0.30,
        });
        // Sloped stone weathering cap on buttress setback
        mbCarved.addGabledRoof(bx + sx * 0.22, atriumTopY + 7.2, bz, 0.72, 0.38, 1.36, colCanteraHoney, {
          ridgeAlong: "z",
          overhang: 0.05,
          thickness: 0.10,
          groundY: atriumTopY,
        });
      }
    }

    // 3 Curved Extrados Masonry Barrel-Vault Roof Bays + Transverse Stone Arch Ribs (Z = -10.2 -> +9.8 m)
    const vaultStations = [];
    for (let k = 0; k <= 18; k++) {
      const vz = -10.0 + (k / 18) * 19.6;
      const crownWave = 0.22 * Math.sin(((k / 18) * 3) * Math.PI); // subtle domical groin-vault swell per bay!
      const ring = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const a = (1 - u) * Math.PI; // -X to +X arch
        const vx = naveX + Math.cos(a) * 6.8;
        const vy = naveWallTop + Math.sin(a) * (2.35 + crownWave);
        ring.push([vx, vy, vz]);
      }
      vaultStations.push(ring);
    }
    addLoftSurface(mbVault, vaultStations, colVaultMortar, {
      groundY: naveWallTop,
      aoStrength: 0.26,
    });
    // Transverse stone vault ribs (arcos fajones) on roof extrados
    for (const rz of [-10.0, -3.5, 3.0, 9.6]) {
      const ribPts = [];
      for (let i = 0; i <= 14; i++) {
        const a = (Math.PI * i) / 14;
        ribPts.push([naveX + Math.cos(a) * 6.95, naveWallTop + Math.sin(a) * 2.42, rz]);
      }
      mbCarved.addTube(ribPts, 0.28, 6, colCanteraHoney, { groundY: naveWallTop, aoStrength: 0.22 });
    }

    // Octagonal Presbytery Sanctuary Drum, Ribbed Baroque Dome & Cupola Lantern (Z = -15.2 m, Y = 13.2 -> 19.8 m)
    const domeZ = -15.2;
    mbCarved.addLathe(
      naveX,
      naveWallTop,
      domeZ,
      [
        [6.10, 0.00],
        [6.10, 0.45],
        [5.65, 0.55],
        [5.65, 2.55],
        [5.98, 2.72],
        [5.98, 2.95],
        [5.40, 2.95],
      ],
      8,
      colCanteraLight,
      { phase: Math.PI / 8, groundY: naveWallTop, aoStrength: 0.28 }
    );
    // 8 warm-glowing octagonal drum clerestory windows + 8 scroll buttresses
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8 + Math.PI / 8;
      const wx = naveX + 5.66 * Math.sin(a);
      const wz = domeZ + 5.66 * Math.cos(a);
      mbCarved.addBox(wx, naveWallTop + 1.55, wz, 1.45, 1.42, 0.26, colCanteraHoney, {
        yaw: a,
        groundY: naveWallTop,
      });
      mbGlow.addBox(wx, naveWallTop + 1.55, wz, 0.96, 1.05, 0.30, colAmber, {
        yaw: a,
        groundY: naveWallTop,
        aoStrength: 0.06,
      });
      const ca = (TAU * i) / 8;
      mbCarved.addCylinder(
        naveX + 5.75 * Math.sin(ca),
        naveWallTop + 0.45,
        domeZ + 5.75 * Math.cos(ca),
        0.24,
        0.22,
        2.45,
        8,
        colCanteraHoney,
        { groundY: naveWallTop }
      );
      addBaroqueUrn(
        mbCarved,
        naveX + 5.82 * Math.sin(ca),
        naveWallTop + 2.95,
        domeZ + 5.82 * Math.cos(ca),
        0.55,
        colOchreRelief,
        10,
        naveWallTop
      );
    }
    // Ribbed sanctuary dome shell + lantern + cross
    mbVault.addLathe(
      naveX,
      naveWallTop + 2.95,
      domeZ,
      [
        [5.45, 0.00],
        [5.32, 0.85],
        [4.75, 1.75],
        [3.72, 2.52],
        [2.30, 3.05],
        [1.15, 3.30],
        [0.00, 3.35],
      ],
      16,
      colVaultMortar,
      { groundY: naveWallTop, aoStrength: 0.22 }
    );
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      const rib = [];
      for (let s = 0; s <= 7; s++) {
        const t = s / 7;
        const ang = t * (Math.PI * 0.44);
        const rr = 5.48 * Math.cos(ang);
        const yy = naveWallTop + 2.95 + 3.36 * Math.sin(ang);
        rib.push([naveX + rr * Math.sin(a), yy, domeZ + rr * Math.cos(a)]);
      }
      mbCarved.addTube(rib, 0.14, 6, colCanteraLight, { groundY: naveWallTop });
    }
    mbCarved.addLathe(
      naveX,
      naveWallTop + 6.22,
      domeZ,
      [
        [1.18, 0.00],
        [1.06, 1.18],
        [1.24, 1.32],
        [0.72, 1.85],
        [0.18, 2.25],
        [0.00, 2.40],
      ],
      8,
      colCanteraLight,
      { groundY: naveWallTop }
    );

    // Attached Vaulted Baroque Sacristy Wing on +X flank (X = +6.6 -> +13.4 m, Z = -20.2 -> -7.6 m)
    const sacX = 10.0;
    const sacZ = -13.9;
    const sacH = 8.9;
    mbNave.addBox(sacX, atriumTopY + sacH * 0.5, sacZ, 6.8, sacH, 12.6, shadeColor(colCanteraLight, 0.97), {
      groundY: atriumTopY,
      aoStrength: 0.34,
    });
    mbCarved.addCorniceProfile(sacX, atriumTopY + sacH - 0.58, sacZ, 1, 0.40, null, colCanteraHoney, {
      wrapRect: [6.9, 12.7],
      height: 0.60,
      groundY: atriumTopY,
    });
    // Low saucer dome atop sacristy chapel
    mbVault.addSphere(sacX, atriumTopY + sacH + 0.1, sacZ, 2.6, 1.35, 2.8, 8, 14, colVaultMortar, {
      groundY: atriumTopY + sacH,
    });

    childNodes.push(scene.addNode({ name: "Vaulted_Stone_Nave_Body", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Churrigueresque_Cantera_Portal
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Churrigueresque_Cantera_Portal");
    const mbPortal = grp.addPrimitive(matCanteraCarved, "portal_frontispiece_and_niches");
    const mbRelief = grp.addPrimitive(matCanteraGolden, "gilded_ochre_relief_work");
    const mbWood = grp.addPrimitive(matCedarBronze, "studded_cedar_doors");
    const mbBronze = grp.addPrimitive(matBronzeBell, "bronze_door_bosses_and_grille");
    const mbGlow = grp.addPrimitive(matWarmAmberGlow, "choir_window_amber_glass");

    const pz = zFacade + 0.42; // Frontispiece plane projecting cleanly in front of Z = +11.2 nave wall

    // Stepped golden cantera portal threshold & frontispiece retablo backing slab (width 11.4 m)
    mbPortal.addBox(naveX, atriumTopY + 0.14, pz + 0.36, 9.6, 0.28, 1.45, colCanteraHoney, {
      groundY: atriumTopY,
    });
    mbPortal.addBox(naveX, atriumTopY + 7.6, pz - 0.08, 11.2, 15.2, 0.76, colCanteraLight, {
      groundY: atriumTopY,
      aoStrength: 0.30,
    });

    // Deeply Recessed Semicircular & Mixtilinear Main Portal Archway (door opening 3.8 m wide x 6.4 m tall)
    mbPortal.addArch(naveX, atriumTopY + 0.28, pz + 0.30, 5.4, 7.1, 1.05, 0.78, 18, colCanteraHoney, {
      spandrel: true,
      keystone: true,
      groundY: atriumTopY,
      aoStrength: 0.30,
    });
    // Inner moulded archivolt rope-and-foliage roll + cherub keystone cartouche
    const archRoll = [];
    for (let i = 0; i <= 18; i++) {
      const a = (Math.PI * i) / 18;
      archRoll.push([naveX + 2.15 * Math.cos(a), atriumTopY + 4.55 + 2.15 * Math.sin(a), pz + 0.84]);
    }
    mbRelief.addTube(archRoll, 0.16, 7, colOchreRelief, { groundY: atriumTopY, aoStrength: 0.20 });
    mbRelief.addSphere(naveX, atriumTopY + 6.95, pz + 0.90, 0.38, 0.54, 0.24, 8, 12, colOchreRelief, {
      groundY: atriumTopY,
    });

    // Carved Colonial Cedar Wood Double Doors + Coffered Panel Moldings + 48 Cast-Bronze Bosses
    mbWood.addBox(naveX, atriumTopY + 3.45, pz + 0.08, 3.88, 6.45, 0.22, colDarkCedar, {
      groundY: atriumTopY,
      aoStrength: 0.36,
    });
    for (const sx of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        const py = atriumTopY + 1.25 + row * 1.65;
        mbWood.addBox(naveX + sx * 0.92, py, pz + 0.21, 1.38, 1.28, 0.08, colCedar, {
          groundY: atriumTopY,
        });
      }
      // 24 bronze door studs (clavos de bronce) per leaf + ornate ring knocker
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 4; c++) {
          mbBronze.addSphere(
            naveX + sx * (0.34 + c * 0.38),
            atriumTopY + 0.90 + r * 0.82,
            pz + 0.26,
            0.048,
            0.048,
            0.045,
            5,
            6,
            colBronze,
            { groundY: atriumTopY }
          );
        }
      }
    }

    // Flanking First-Story Baroque Saint Niches (Hornacinas con Venera) & Stylized Sculptures
    for (const sx of [-1, 1]) {
      const nx = naveX + sx * 3.85;
      const ny = atriumTopY + 3.85;
      // Niche pedestal console, recessed arch back, scalloped shell hood, and saint figure
      mbRelief.addLathe(
        nx,
        ny - 1.45,
        pz + 0.42,
        [
          [0.14, 0.00],
          [0.42, 0.34],
          [0.52, 0.56],
          [0.00, 0.56],
        ],
        10,
        colOchreRelief,
        { groundY: atriumTopY }
      );
      mbPortal.addArch(nx, ny - 0.88, pz + 0.38, 1.32, 2.55, 0.44, 0.22, 12, colCanteraHoney, {
        spandrel: true,
        keystone: true,
        groundY: atriumTopY,
      });
      // Stylized carved stone saint statue inside niche
      mbRelief.addLathe(
        nx,
        ny - 0.86,
        pz + 0.38,
        [
          [0.24, 0.00],
          [0.20, 0.65],
          [0.26, 1.25],
          [0.14, 1.52],
          [0.15, 1.76],
          [0.00, 1.88],
        ],
        10,
        colOchreRelief,
        { groundY: atriumTopY }
      );
    }

    // Second-Story Ornate Mixtilinear/Octagonal Choir Window (Ventana Coral, Y = 10.2 -> 13.4 m)
    const choirY = atriumTopY + 11.15;
    mbPortal.addLathe(
      naveX,
      choirY,
      pz + 0.36,
      [
        [1.42, -0.02],
        [1.68, 0.00],
        [1.68, 0.22],
        [1.42, 0.22],
      ],
      8,
      colCanteraHoney,
      { phase: Math.PI / 8, groundY: atriumTopY }
    );
    // Projecting octagonal Baroque window frame + scrolled floral wreath surround
    const octRing = [];
    for (let i = 0; i <= 8; i++) {
      const a = (TAU * i) / 8 + Math.PI / 8;
      octRing.push([naveX + 1.54 * Math.cos(a), choirY + 1.54 * Math.sin(a), pz + 0.62]);
    }
    mbRelief.addTube(octRing, 0.24, 8, colOchreRelief, { groundY: atriumTopY, aoStrength: 0.18 });
    // Warm amber stained-glass choir window core + wrought-iron cross muntins
    mbGlow.addSphere(naveX, choirY, pz + 0.34, 1.32, 1.32, 0.12, 8, 12, colAmber, {
      groundY: atriumTopY,
      aoStrength: 0.05,
    });
    mbBronze.addBox(naveX, choirY, pz + 0.48, 2.55, 0.10, 0.08, colIron, { groundY: atriumTopY });
    mbBronze.addBox(naveX, choirY, pz + 0.48, 0.10, 2.55, 0.08, colIron, { groundY: atriumTopY });

    // Central Upper Marian Niche of Nuestra Senora de Aranzazu (Y = 15.3 -> 18.2 m)
    const marianY = atriumTopY + 16.4;
    mbPortal.addArch(naveX, marianY - 1.15, pz + 0.30, 2.15, 2.85, 0.56, 0.32, 14, colCanteraHoney, {
      spandrel: true,
      keystone: true,
      groundY: atriumTopY,
    });
    // Sculpted Virgin of Aranzazu figure atop carved hawthorn tree (espino) relief
    mbRelief.addSphere(naveX, marianY - 0.65, pz + 0.40, 0.42, 0.36, 0.24, 8, 10, colCanteraHoney, {
      groundY: atriumTopY,
    });
    mbRelief.addLathe(
      naveX,
      marianY - 0.32,
      pz + 0.40,
      [
        [0.26, 0.00],
        [0.30, 0.55],
        [0.20, 1.05],
        [0.14, 1.28],
        [0.00, 1.42],
      ],
      12,
      colOchreRelief,
      { groundY: atriumTopY }
    );

    // Lateral Side Baroque Doorway on +X Nave Flank (X = +6.6 m, Z = +1.95 m, facing +X courtyard)
    const sideX = naveX + naveHalfW + 0.28;
    const sideZ = 1.95;
    mbPortal.addBox(sideX, atriumTopY + 4.4, sideZ, 0.64, 8.8, 5.8, colCanteraLight, {
      groundY: atriumTopY,
    });
    mbPortal.addArch(sideX + 0.22, atriumTopY + 0.18, sideZ, 3.8, 5.4, 0.72, 0.56, 14, colCanteraHoney, {
      yaw: Math.PI * 0.5,
      spandrel: true,
      keystone: true,
      groundY: atriumTopY,
    });
    mbWood.addBox(sideX + 0.05, atriumTopY + 2.55, sideZ, 0.22, 4.75, 2.55, colDarkCedar, {
      groundY: atriumTopY,
    });
    // Mixtilinear coral niche above lateral side doorway
    mbPortal.addArch(sideX + 0.22, atriumTopY + 6.1, sideZ, 1.85, 2.25, 0.54, 0.28, 12, colCanteraHoney, {
      yaw: Math.PI * 0.5,
      spandrel: true,
      keystone: true,
      groundY: atriumTopY,
    });

    childNodes.push(scene.addNode({ name: "Churrigueresque_Cantera_Portal", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Estipite_Pilasters_And_Crest
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Estipite_Pilasters_And_Crest");
    const mbEstipite = grp.addPrimitive(matCanteraCarved, "churrigueresque_estipite_pilasters");
    const mbRelief = grp.addPrimitive(matCanteraGolden, "estipite_scrolls_and_crest_remate");

    const pz = zFacade + 0.82;

    // First Cuerpo: 6 monumental Churrigueresque Estipites flanking doorway & saint niches (Y = 0.55 -> 8.65 m)
    const tier1X = [-5.05, -2.72, -2.12, 2.12, 2.72, 5.05];
    for (let i = 0; i < tier1X.length; i++) {
      const isInner = Math.abs(tier1X[i]) < 2.5;
      addChurrigueresqueEstipite(
        mbEstipite,
        mbRelief,
        naveX + tier1X[i],
        atriumTopY + 0.28,
        pz + (isInner ? 0.14 : 0.0),
        8.05,
        isInner ? 0.34 : 0.42,
        colCanteraHoney,
        colOchreRelief,
        { groundY: atriumTopY }
      );
    }

    // Broken Undulating First-Story Baroque Entablature Cornice (Y = 8.65 -> 9.45 m)
    mbEstipite.addCorniceProfile(naveX, atriumTopY + 8.35, pz - 0.18, 11.6, 0.72, null, colCanteraHoney, {
      height: 0.78,
      groundY: atriumTopY,
    });
    for (const bx of tier1X) {
      mbRelief.addBox(naveX + bx, atriumTopY + 8.75, pz + 0.26, 0.96, 0.76, 0.76, colOchreRelief, {
        groundY: atriumTopY,
      });
    }

    // Second Cuerpo: 4 Churrigueresque Estipites framing the Choir Window (Y = 9.45 -> 15.10 m)
    const tier2X = [-4.35, -2.25, 2.25, 4.35];
    for (const bx of tier2X) {
      addChurrigueresqueEstipite(
        mbEstipite,
        mbRelief,
        naveX + bx,
        atriumTopY + 9.15,
        pz - 0.04,
        5.75,
        0.36,
        colCanteraHoney,
        colOchreRelief,
        { groundY: atriumTopY }
      );
    }

    // Second-Story Broken Baroque Cornice + Flanking Urn Pinnacles (Y = 14.90 -> 15.60 m)
    mbEstipite.addCorniceProfile(naveX, atriumTopY + 14.90, pz - 0.20, 10.2, 0.65, null, colCanteraHoney, {
      height: 0.68,
      groundY: atriumTopY,
    });
    for (const ux of [-4.95, 4.95]) {
      addBaroqueUrn(mbRelief, naveX + ux, atriumTopY + 15.58, pz + 0.10, 0.95, colOchreRelief, 14, atriumTopY);
    }

    // Third Cuerpo / Mixtilinear Baroque Crest (Remate Mixtilineo, Y = 15.58 -> 20.35 m)
    mbEstipite.addBox(naveX, atriumTopY + 17.0, pz - 0.16, 5.8, 2.9, 0.72, colCanteraLight, {
      groundY: atriumTopY,
    });
    mbEstipite.addArch(naveX, atriumTopY + 17.6, pz - 0.16, 4.6, 2.35, 0.74, 0.85, 16, colCanteraLight, {
      spandrel: false,
      keystone: true,
      groundY: atriumTopY,
    });
    // 2 Delicate Upper Crest Estipites framing the Marian niche
    for (const bx of [-1.62, 1.62]) {
      addChurrigueresqueEstipite(
        mbEstipite,
        mbRelief,
        naveX + bx,
        atriumTopY + 15.58,
        pz + 0.05,
        3.25,
        0.25,
        colCanteraHoney,
        colOchreRelief,
        { groundY: atriumTopY }
      );
    }
    // Dramatic Sweeping Mixtilinear S-Scroll Volutes & 5 Flaming Urn Finials on Crest Skyline
    for (const sx of [-1, 1]) {
      const crestScroll = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const lx = sx * (4.75 - t * 2.55 + 0.24 * Math.sin(t * TAU));
        const ly = atriumTopY + 15.65 + t * 3.85 + 0.28 * Math.sin(t * Math.PI);
        crestScroll.push([naveX + lx, ly, pz + 0.04]);
      }
      mbRelief.addTube(crestScroll, 0.22, 8, colOchreRelief, { groundY: atriumTopY, aoStrength: 0.18 });
      addBaroqueUrn(mbRelief, naveX + sx * 3.35, atriumTopY + 17.35, pz + 0.04, 0.78, colOchreRelief, 12, atriumTopY);
      addBaroqueUrn(mbRelief, naveX + sx * 1.75, atriumTopY + 18.95, pz + 0.04, 0.72, colOchreRelief, 12, atriumTopY);
    }
    // Central facade stone crest pedestal & cross (Y = 20.0 -> 21.4 m)
    addBaroqueUrn(mbRelief, naveX, atriumTopY + 19.85, pz + 0.04, 0.65, colOchreRelief, 12, atriumTopY);
    mbRelief.addBox(naveX, atriumTopY + 21.35, pz + 0.04, 0.18, 1.05, 0.18, colCanteraHoney, { groundY: atriumTopY });
    mbRelief.addBox(naveX, atriumTopY + 21.52, pz + 0.04, 0.68, 0.18, 0.18, colCanteraHoney, { groundY: atriumTopY });

    // 2 Lateral Portal Churrigueresque Estipite Pilasters on +X Flank Doorway (Z = +1.95 +- 2.35 m)
    const sideX = naveX + naveHalfW + 0.66;
    for (const dz of [-2.35, 2.35]) {
      addChurrigueresqueEstipite(
        mbEstipite,
        mbRelief,
        sideX,
        atriumTopY + 0.18,
        1.95 + dz,
        6.85,
        0.34,
        colCanteraHoney,
        colOchreRelief,
        { yaw: Math.PI * 0.5, groundY: atriumTopY }
      );
      addBaroqueUrn(mbRelief, sideX, atriumTopY + 8.85, 1.95 + dz, 0.72, colOchreRelief, 12, atriumTopY);
    }

    childNodes.push(scene.addNode({ name: "Estipite_Pilasters_And_Crest", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Corner_Belfry_And_Cupola (Front-West Corner Campanario rising to Y = 25.65 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Corner_Belfry_And_Cupola");
    const mbTower = grp.addPrimitive(matCanteraGolden, "belfry_tower_masonry");
    const mbCarved = grp.addPrimitive(matCanteraCarved, "belfry_colonnettes_and_cupola");
    const mbBell = grp.addPrimitive(matBronzeBell, "cast_bronze_church_bells");
    const mbIron = grp.addPrimitive(matWroughtIron, "belfry_railings_and_cross");

    const tx = naveX - 5.95; // X = -7.75 m (front-left corner of facade)
    const tz = zFacade - 2.15; // Z = +9.05 m

    // Square Ashlar Tower Bastion rising through nave roof + Moulded Belfry Base Cubo (Y = 0.36 -> 15.80 m)
    mbTower.addBox(tx, atriumTopY + 7.72, tz, 4.65, 15.44, 4.65, colCanteraLight, {
      groundY: atriumTopY,
      aoStrength: 0.32,
    });
    // Corner rusticated pilasters & 4 circular oculus clock/medallion frames on tower cubo (Y = 14.4 m)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        mbCarved.addBox(tx + sx * 2.18, atriumTopY + 7.72, tz + sz * 2.18, 0.56, 15.44, 0.56, colCanteraHoney, {
          groundY: atriumTopY,
        });
      }
    }
    mbCarved.addCorniceProfile(tx, 15.45, tz, 1, 0.44, null, colCanteraHoney, {
      wrapRect: [4.75, 4.75],
      height: 0.55,
      groundY: 12.0,
    });

    // First Open Bell Chamber (Primer Cuerpo de Campanas, Y = 16.00 -> 19.90 m)
    const b1Y = 16.00;
    const b1H = 3.65;
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const fx = tx + Math.sin(yaw) * 1.92;
      const fz = tz + Math.cos(yaw) * 1.92;
      mbTower.addArch(fx, b1Y, fz, 3.84, b1H, 0.68, 0.82, 14, colCanteraLight, {
        yaw,
        spandrel: true,
        keystone: true,
        groundY: 13.0,
      });
      // Wrought-iron bell arch balustrade
      mbIron.addBox(fx, b1Y + 0.45, fz, 2.25, 0.06, 0.08, colIron, { yaw, groundY: 15.0 });
      for (let p = -4; p <= 4; p++) {
        const px = fx + Math.cos(yaw) * (p * 0.24);
        const pz2 = fz - Math.sin(yaw) * (p * 0.24);
        mbIron.addCylinder(px, b1Y + 0.02, pz2, 0.025, 0.025, 0.84, 5, colIron, { groundY: 15.0 });
      }
    }
    // 8 Paired Fluted Baroque Corner Colonnettes around First Bell Chamber
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (const [ox, oz] of [[sx * 2.26, sz * 1.62], [sx * 1.62, sz * 2.26]]) {
          mbCarved.addCylinder(tx + ox, b1Y, tz + oz, 0.22, 0.19, b1H - 0.15, 16, colOchreRelief, {
            flutes: 8,
            rings: 3,
            groundY: 15.0,
          });
        }
      }
    }
    mbCarved.addCorniceProfile(tx, 19.65, tz, 1, 0.48, null, colCanteraHoney, {
      wrapRect: [4.55, 4.55],
      height: 0.55,
      groundY: 16.0,
    });
    // 4 Corner Baroque Urn Pinnacles atop First Bell Chamber
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBaroqueUrn(mbCarved, tx + sx * 2.22, 20.20, tz + sz * 2.22, 0.78, colOchreRelief, 12, 19.0);
      }
    }

    // Cast-Bronze Main Church Bell + 4 Side Arch Bells with Cedar Headstocks & Clappers
    const addHangingBell = (bx, byTop, bz, scale) => {
      mbTower.addBox(bx, byTop + 0.12 * scale, bz, 1.15 * scale, 0.24 * scale, 0.32 * scale, colDarkCedar, {
        groundY: 15.0,
      });
      mbBell.addLathe(
        bx,
        byTop - 1.05 * scale,
        bz,
        [
          [0.58 * scale, 0.00],
          [0.44 * scale, 0.22 * scale],
          [0.36 * scale, 0.68 * scale],
          [0.26 * scale, 0.96 * scale],
          [0.12 * scale, 1.05 * scale],
          [0.00, 1.05 * scale],
        ],
        18,
        colBronze,
        { groundY: 15.0, aoStrength: 0.22 }
      );
      mbIron.addSphere(bx, byTop - 1.02 * scale, bz, 0.10 * scale, 0.12 * scale, 0.10 * scale, 6, 8, colIron, {
        groundY: 15.0,
      });
    };
    addHangingBell(tx, 18.85, tz, 1.05);
    for (let s = 0; s < 4; s++) {
      const a = s * Math.PI * 0.5;
      addHangingBell(tx + Math.sin(a) * 1.48, 18.65, tz + Math.cos(a) * 1.48, 0.58);
    }

    // Second Delicate Octagonal/Chamfered Baroque Bell Tier (Y = 20.20 -> 22.55 m)
    const b2Y = 20.20;
    const b2H = 2.25;
    for (let side = 0; side < 4; side++) {
      const yaw = side * Math.PI * 0.5;
      const fx = tx + Math.sin(yaw) * 1.32;
      const fz = tz + Math.cos(yaw) * 1.32;
      mbTower.addArch(fx, b2Y, fz, 2.64, b2H, 0.52, 0.58, 12, colCanteraLight, {
        yaw,
        spandrel: true,
        keystone: true,
        groundY: 19.0,
      });
    }
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      mbCarved.addCylinder(
        tx + 1.68 * Math.sin(a),
        b2Y,
        tz + 1.68 * Math.cos(a),
        0.16,
        0.14,
        b2H,
        12,
        colOchreRelief,
        { flutes: 6, groundY: 19.0 }
      );
    }
    mbCarved.addLathe(
      tx,
      22.42,
      tz,
      [
        [1.52, 0.00],
        [1.86, 0.18],
        [1.86, 0.34],
        [1.48, 0.36],
      ],
      8,
      colCanteraHoney,
      { phase: Math.PI / 8, groundY: 20.0 }
    );
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI * 0.5 + Math.PI * 0.25;
      addBaroqueUrn(mbCarved, tx + 1.72 * Math.sin(a), 22.78, tz + 1.72 * Math.cos(a), 0.52, colOchreRelief, 10, 22.0);
    }

    // Ribbed Hemispherical Baroque Cupola (Cupulin, Y = 22.78 -> 24.45 m) + Forged Wrought-Iron Cross (Y -> 25.65 m)
    mbCarved.addLathe(
      tx,
      22.78,
      tz,
      [
        [1.46, 0.00],
        [1.42, 0.45],
        [1.22, 0.92],
        [0.86, 1.30],
        [0.38, 1.54],
        [0.24, 1.78],
        [0.32, 1.92],
        [0.00, 2.08],
      ],
      16,
      colOchreRelief,
      { groundY: 22.0, aoStrength: 0.18 }
    );
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      const rib = [];
      for (let s = 0; s <= 6; s++) {
        const ang = (s / 6) * (Math.PI * 0.46);
        rib.push([tx + 1.48 * Math.cos(ang) * Math.sin(a), 22.78 + 1.56 * Math.sin(ang), tz + 1.48 * Math.cos(ang) * Math.cos(a)]);
      }
      mbCarved.addTube(rib, 0.065, 5, colCanteraHoney, { groundY: 22.0 });
    }

    // Forged Wrought-Iron Belfry Cross with Baroque Scrollwork (topping cleanly at Y = 25.65 m!)
    mbIron.addCylinder(tx, 24.82, tz, 0.042, 0.032, 0.83, 8, colIron, { groundY: 24.0 });
    mbIron.addTube([[tx - 0.36, 25.34, tz], [tx + 0.36, 25.34, tz]], 0.034, 8, colIron, { groundY: 24.0 });
    for (const sx of [-1, 1]) {
      mbIron.addTube(
        [
          [tx + sx * 0.05, 25.02, tz],
          [tx + sx * 0.24, 25.14, tz],
          [tx + sx * 0.18, 25.33, tz],
        ],
        0.018,
        5,
        colIron,
        { groundY: 24.0 }
      );
    }

    childNodes.push(scene.addNode({ name: "Corner_Belfry_And_Cupola", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Carved_Stone_Rain_Spouts (14 Colonial Gargoyle Spouts & Roof Parapets)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Carved_Stone_Rain_Spouts");
    const mbParapet = grp.addPrimitive(matCanteraGolden, "mixtilinear_roof_parapets");
    const mbSpouts = grp.addPrimitive(matCanteraCarved, "carved_gargoyle_rain_spouts");

    // Sculpted Nave Roof Parapet Wall (Pretil Barroco, Y = 13.20 -> 14.15 m) along East, West & Apse
    for (const sx of [-1, 1]) {
      const px = naveX + sx * (naveHalfW - 0.24);
      mbParapet.addBox(px, naveWallTop + 0.45, -5.8, 0.46, 0.90, 27.6, colCanteraLight, {
        groundY: naveWallTop,
      });
      mbSpouts.addBox(px, naveWallTop + 0.95, -5.8, 0.58, 0.12, 27.8, colCanteraHoney, {
        groundY: naveWallTop,
      });
    }
    // Sacristy roof parapet & corner urn finials
    mbParapet.addBox(13.18, atriumTopY + 9.25, -13.9, 0.42, 0.72, 12.4, colCanteraLight, {
      groundY: atriumTopY + 8.9,
    });
    for (const sz of [-20.0, -7.8]) {
      mbParapet.addBox(10.0, atriumTopY + 9.25, sz, 6.6, 0.72, 0.42, colCanteraLight, {
        groundY: atriumTopY + 8.9,
      });
      addBaroqueUrn(mbSpouts, 13.2, atriumTopY + 9.62, sz, 0.60, colOchreRelief, 10, atriumTopY + 8.9);
    }

    // 12 Carved Baroque Pinnacles atop Nave Buttress axes + 14 Carved Cantera Cannon/Gargoyle Rain Spouts
    const spoutZList = [-18.2, -13.3, -8.8, -4.2, 1.8, 6.8];
    for (const sz of spoutZList) {
      for (const sx of [-1, 1]) {
        const baseWallX = naveX + sx * naveHalfW;
        // Rooftop merlon finial above parapet
        addBaroqueUrn(
          mbSpouts,
          baseWallX - sx * 0.24,
          naveWallTop + 1.01,
          sz,
          0.62,
          colOchreRelief,
          10,
          naveWallTop
        );

        // Carved Stone Gargoyle / Cannon Rain Spout (Gargola de Cantera Labrada, 1.48 m projection)
        const spoutY = naveWallTop - 0.22;
        const yaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        // Scrolled S-corbel stone support bracket beneath spout
        const corbelPts = [
          [baseWallX, spoutY - 0.68, sz],
          [baseWallX + sx * 0.36, spoutY - 0.48, sz],
          [baseWallX + sx * 0.62, spoutY - 0.18, sz],
          [baseWallX + sx * 0.96, spoutY - 0.08, sz],
        ];
        mbSpouts.addTube(corbelPts, 0.12, 7, colCanteraHoney, { groundY: 10.0, aoStrength: 0.28 });
        // Fluted tapered cannon barrel + carved lion/scroll collar & flared water mouth
        const barrelPts = [
          [baseWallX - sx * 0.20, spoutY + 0.06, sz],
          [baseWallX + sx * 0.75, spoutY + 0.02, sz],
          [baseWallX + sx * 1.46, spoutY - 0.04, sz],
        ];
        mbSpouts.addTube(barrelPts, 0.145, 10, colCanteraLight, { groundY: 10.0, aoStrength: 0.24 });
        mbSpouts.addSphere(baseWallX + sx * 0.42, spoutY + 0.04, sz, 0.21, 0.21, 0.21, 6, 10, colOchreRelief, {
          groundY: 10.0,
        });
        mbSpouts.addBox(baseWallX + sx * 1.44, spoutY - 0.04, sz, 0.22, 0.24, 0.24, colOchreRelief, {
          yaw,
          groundY: 10.0,
        });
      }
    }

    // 2 Sacristy Carved Stone Rain Spouts projecting toward +X garden
    for (const sz of [-17.2, -10.6]) {
      const sx = 13.4;
      const sy = atriumTopY + 8.65;
      mbSpouts.addTube([[sx - 0.2, sy, sz], [sx + 1.15, sy - 0.06, sz]], 0.12, 8, colCanteraHoney, {
        groundY: 7.0,
      });
      mbSpouts.addTube([[sx, sy - 0.45, sz], [sx + 0.68, sy - 0.10, sz]], 0.09, 6, colCanteraHoney, {
        groundY: 7.0,
      });
    }

    childNodes.push(scene.addNode({ name: "Carved_Stone_Rain_Spouts", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Side_Arched_Windows (8 Baroque Clerestory Windows & 3 Octagonal Oculi)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Side_Arched_Windows");
    const mbFrame = grp.addPrimitive(matCanteraCarved, "baroque_window_surrounds");
    const mbIron = grp.addPrimitive(matWroughtIron, "window_muntin_grilles");
    const mbGlow = grp.addPrimitive(matWarmAmberGlow, "sanctuary_stained_glass_glow");

    // 8 Tall Splayed Baroque Clerestory Arched Windows along East & West Nave Bays
    const winBays = [
      { z: -16.3, sides: [-1, 1] },
      { z: -10.2, sides: [-1] }, // +X covered by sacristy roof junction; we place upper clerestory above it too!
      { z: -4.1, sides: [-1, 1] },
      { z: 2.0, sides: [-1, 1] },
      { z: 7.6, sides: [1] }, // -X occupied by belfry bastion
    ];
    // Add high clerestory on +X at -10.2 as well (above sacristy roof Y=9.26 -> window at 9.5..12.0)
    for (const bay of winBays) {
      for (const sx of bay.sides) {
        const wx = naveX + sx * (naveHalfW + 0.08);
        const wy = 7.45;
        const wh = 3.65;
        const yaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

        // Moulded golden cantera sill, scrolled Baroque ear-architrave (orejeras), arch & keystone
        mbFrame.addBox(wx + sx * 0.14, wy - 0.14, bay.z, 0.42, 0.24, 2.52, colCanteraHoney, {
          groundY: 5.0,
        });
        mbFrame.addArch(wx + sx * 0.08, wy, bay.z, 2.24, wh, 0.36, 0.34, 12, colOchreRelief, {
          yaw,
          spandrel: false,
          keystone: true,
          groundY: 5.0,
        });
        // Baroque scrolled ear tabs (orejeras) at sill & springline corners
        for (const dz of [-1.22, 1.22]) {
          for (const dy of [0.35, 2.35]) {
            mbFrame.addBox(wx + sx * 0.12, wy + dy, bay.z + dz, 0.28, 0.36, 0.32, colOchreRelief, {
              groundY: 5.0,
            });
          }
        }
        // Warm amber stained-glass plane & wrought-iron lattice muntins
        mbGlow.addBox(wx - sx * 0.02, wy + 1.55, bay.z, 0.16, 2.95, 1.52, colAmber, {
          groundY: 6.0,
          aoStrength: 0.06,
        });
        for (const gy of [0.75, 1.55, 2.35]) {
          mbIron.addBox(wx + sx * 0.08, wy + gy, bay.z, 0.08, 0.05, 1.55, colIron, { groundY: 6.0 });
        }
        for (const gz of [-0.42, 0.0, 0.42]) {
          mbIron.addBox(wx + sx * 0.08, wy + 1.55, bay.z + gz, 0.08, 2.95, 0.05, colIron, { groundY: 6.0 });
        }
      }
    }

    // 3 Sculpted Octagonal Baroque Oculus Windows on Sacristy East Wall (+X = 13.4) & Rear Apse
    const oculi = [
      { x: 13.45, y: 5.1, z: -17.0, yaw: Math.PI * 0.5 },
      { x: 13.45, y: 5.1, z: -10.8, yaw: Math.PI * 0.5 },
      { x: naveX, y: 8.8, z: -21.72, yaw: Math.PI },
    ];
    for (const oc of oculi) {
      const c = Math.cos(oc.yaw);
      const s = Math.sin(oc.yaw);
      const ring = [];
      for (let i = 0; i <= 8; i++) {
        const a = (TAU * i) / 8 + Math.PI / 8;
        const lx = 0.96 * Math.cos(a);
        const ly = 0.96 * Math.sin(a);
        ring.push([oc.x + lx * c, oc.y + ly, oc.z - lx * s]);
      }
      mbFrame.addTube(ring, 0.18, 7, colOchreRelief, { groundY: 3.0 });
      mbGlow.addSphere(oc.x, oc.y, oc.z, 0.78 * Math.abs(c) + 0.14, 0.78, 0.78 * Math.abs(s) + 0.14, 8, 10, colAmber, {
        groundY: 3.0,
        aoStrength: 0.06,
      });
    }

    childNodes.push(scene.addNode({ name: "Side_Arched_Windows", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Atrium_Parapet_And_Lanterns (Inverted-Arch Barda Atrial & 10 Faroles)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Atrium_Parapet_And_Lanterns");
    const mbWall = grp.addPrimitive(matCanteraGolden, "inverted_arch_atrium_parapet");
    const mbTrim = grp.addPrimitive(matCanteraCarved, "gate_piers_urns_and_benches");
    const mbIron = grp.addPrimitive(matWroughtIron, "wrought_iron_gates_and_faroles");
    const mbGlow = grp.addPrimitive(matWarmAmberGlow, "farol_warm_amber_lanterns");

    // Helper: Colonial Mexican Inverted-Arch Atrium Parapet Span (Barda Atrial de Arcos Invertidos)
    const addInvertedArchSpan = (x0, z0, x1, z1) => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz) - Math.PI * 0.5;
      const bays = Math.max(1, Math.round(len / 3.4));

      for (let b = 0; b < bays; b++) {
        const t0 = b / bays;
        const t1 = (b + 1) / bays;
        const tm = (t0 + t1) * 0.5;
        const bx = x0 + dx * tm;
        const bz = z0 + dz * tm;
        const bw = len / bays;

        // Solid stone parapet base wall + sculpted concave inverted-arch coping curve
        mbWall.addBox(bx, atriumTopY + 0.42, bz, bw - 0.34, 0.84, 0.46, colCanteraLight, {
          yaw: -Math.atan2(dz, dx),
          groundY: atriumTopY,
          aoStrength: 0.32,
        });
        const copePts = [];
        for (let s = 0; s <= 10; s++) {
          const u = s / 10;
          const px = x0 + dx * (t0 + (t1 - t0) * u);
          const pz = z0 + dz * (t0 + (t1 - t0) * u);
          const sag = 0.42 * Math.sin(u * Math.PI);
          copePts.push([px, atriumTopY + 1.32 - sag, pz]);
        }
        mbTrim.addTube(copePts, 0.16, 6, colCanteraHoney, { groundY: atriumTopY, aoStrength: 0.24 });

        // Intermediate stone pier + Baroque ball/urn finial
        const pierX = x0 + dx * t0;
        const pierZ = z0 + dz * t0;
        mbTrim.addBox(pierX, atriumTopY + 0.76, pierZ, 0.64, 1.52, 0.64, colCanteraHoney, {
          groundY: atriumTopY,
        });
        addBaroqueUrn(mbTrim, pierX, atriumTopY + 1.52, pierZ, 0.42, colOchreRelief, 10, atriumTopY);
      }
      mbTrim.addBox(x1, atriumTopY + 0.76, z1, 0.64, 1.52, 0.64, colCanteraHoney, {
        groundY: atriumTopY,
      });
      addBaroqueUrn(mbTrim, x1, atriumTopY + 1.52, z1, 0.42, colOchreRelief, 10, atriumTopY);
      void yaw;
    };

    // Helper: Monumental Baroque Atrium Gateway Portal with Double Wrought-Iron Grille Gates
    const addAtriumGateway = (gx, gz, width, yaw) => {
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      for (const side of [-1, 1]) {
        const px = gx + side * (width * 0.5) * c;
        const pz = gz - side * (width * 0.5) * s;
        mbTrim.addBox(px, atriumTopY + 1.38, pz, 0.98, 2.76, 0.98, colCanteraHoney, {
          yaw,
          groundY: atriumTopY,
          aoStrength: 0.30,
        });
        mbTrim.addBox(px, atriumTopY + 2.84, pz, 1.18, 0.22, 1.18, colOchreRelief, {
          yaw,
          groundY: atriumTopY,
        });
        addBaroqueUrn(mbTrim, px, atriumTopY + 2.95, pz, 0.68, colOchreRelief, 12, atriumTopY);
      }
      // Double wrought-iron gate rails & vertical pickets
      const openW = width - 1.02;
      for (const ry of [0.35, 1.85, 2.15]) {
        mbIron.addBox(gx, atriumTopY + ry, gz, openW, 0.06, 0.08, colIron, { yaw, groundY: atriumTopY });
      }
      const nBars = 14;
      for (let i = 1; i < nBars; i++) {
        const u = (i / nBars - 0.5) * openW;
        const bx = gx + u * c;
        const bz = gz - u * s;
        const archRise = 0.28 * Math.cos((i / nBars - 0.5) * Math.PI);
        mbIron.addCylinder(bx, atriumTopY + 0.12, bz, 0.024, 0.024, 2.05 + archRise, 5, colIron, {
          groundY: atriumTopY,
        });
      }
    };

    // Enclose Dos Templos Forecourt (+Z = 22.3) & East/West Flanks (+-16.3) with 3 Ceremonial Gateways
    // Front wall (+Z = 22.3) split around Main Portal Gateway at X = naveX (-1.8)
    addInvertedArchSpan(-16.3, 22.3, naveX - 2.6, 22.3);
    addAtriumGateway(naveX, 22.3, 5.2, 0);
    addInvertedArchSpan(naveX + 2.6, 22.3, 16.3, 22.3);

    // East lateral wall (+X = 16.3) split around Side Doorway Gateway at Z = +1.95
    addInvertedArchSpan(16.3, 22.3, 16.3, 4.25);
    addAtriumGateway(16.3, 1.95, 4.6, Math.PI * 0.5);
    addInvertedArchSpan(16.3, -0.35, 16.3, -22.2);

    // West lateral forecourt wall (-X = -16.3)
    addInvertedArchSpan(-16.3, 22.3, -16.3, -22.2);
    // Rear service parapet closure (-Z = -22.2)
    addInvertedArchSpan(-16.3, -22.2, -9.5, -22.2);
    addInvertedArchSpan(5.8, -22.2, 16.3, -22.2);

    // 6 Carved Cantera Colonial Plaza Benches in the Forecourt & Side Garden
    const benchSpots = [
      [-8.8, 15.6, 0],
      [-8.8, 19.2, 0],
      [4.6, 15.6, 0],
      [4.6, 19.2, 0],
      [9.4, 6.4, Math.PI * 0.5],
      [9.4, -2.4, Math.PI * 0.5],
    ];
    for (const [bx, bz, byaw] of benchSpots) {
      mbTrim.addBox(bx, atriumTopY + 0.48, bz, 2.35, 0.12, 0.62, colCanteraLight, {
        yaw: byaw,
        groundY: atriumTopY,
      });
      mbTrim.addBox(bx, atriumTopY + 0.86, bz - Math.cos(byaw) * 0.24, 2.30, 0.56, 0.10, colCanteraHoney, {
        yaw: byaw,
        groundY: atriumTopY,
      });
      for (const s of [-0.92, 0.92]) {
        const lx = bx + s * Math.cos(byaw);
        const lz = bz - s * Math.sin(byaw);
        mbTrim.addBox(lx, atriumTopY + 0.24, lz, 0.24, 0.48, 0.58, colCanteraHoney, {
          yaw: byaw,
          groundY: atriumTopY,
        });
      }
    }

    // 10 Ornate Colonial Guadalajara Wrought-Iron & Warm-Amber Evening Faroles
    const lampCoords = [
      [naveX - 3.6, 20.6],
      [naveX + 3.6, 20.6],
      [naveX - 3.6, 14.2],
      [naveX + 3.6, 14.2],
      [-13.8, 20.6],
      [13.8, 20.6],
      [14.2, 6.2],
      [14.2, -2.3],
      [9.2, 4.4],
      [9.2, -0.5],
    ];
    for (const [lx, lz] of lampCoords) {
      // Fluted cast-iron column pedestal & shaft
      mbIron.addLathe(
        lx,
        atriumTopY,
        lz,
        [
          [0.26, 0.00],
          [0.26, 0.18],
          [0.18, 0.36],
          [0.14, 1.05],
          [0.19, 1.15],
          [0.08, 1.30],
          [0.06, 3.85],
          [0.14, 3.96],
          [0.05, 4.10],
        ],
        8,
        colIron,
        { groundY: atriumTopY, aoStrength: 0.30 }
      );
      // Hexagonal colonial farol cage base, crown dome & warm glowing amber glass core
      mbIron.addLathe(
        lx,
        atriumTopY + 4.10,
        lz,
        [
          [0.06, 0.00],
          [0.22, 0.08],
          [0.18, 0.12],
        ],
        6,
        colIron,
        { groundY: atriumTopY }
      );
      mbGlow.addCylinder(lx, atriumTopY + 4.22, lz, 0.14, 0.21, 0.48, 6, colAmber, {
        groundY: atriumTopY + 4.0,
        aoStrength: 0.04,
      });
      mbIron.addLathe(
        lx,
        atriumTopY + 4.70,
        lz,
        [
          [0.28, 0.00],
          [0.14, 0.15],
          [0.02, 0.38],
        ],
        6,
        colIron,
        { groundY: atriumTopY }
      );
    }

    childNodes.push(scene.addNode({ name: "Atrium_Parapet_And_Lanterns", mesh: grp.index }));
  }

  // Root assembly node
  scene.addNode({
    name: "Aranzazu_Root",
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

buildAranzazu();
