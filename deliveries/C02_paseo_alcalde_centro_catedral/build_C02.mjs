#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C02 - Paseo Fray Antonio Alcalde Centro (Rotonda-Catedral)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Urban & architectural fidelity (Paseo Fray Antonio Alcalde, Centro Historico de Guadalajara):
 *   - 38 x 18 x 185 m ceremonial pedestrianized cantera boulevard grounded strictly at Y = 0.000 m
 *   - 5 monumental inlaid octagonal cantera & basalt geometric plaza medallions & shared carriage strip
 *   - 24-bay arched West Portales colonnade with 3-story Neoclassical facades, balconies & corner turrets
 *   - 12 monumental East Heritage cantera palaces with window pediments, zaguanes & terracotta eaves
 *   - 8 steel-and-parota outdoor cafe pergola terraces with bistro tables, chairs & festoon lights
 *   - 3 interactive flush dry-deck plaza fountain strips with 54 choreographed water-jet plumes
 *   - 6 carved cantera plinths bearing Fray Antonio Alcalde & surrealist bronze throne-chair sculptures
 *   - 26 historic double-arm colonial cast-iron streetlamps, 20 tree bench-planters & 64 stone bollards
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD_ID = "C02";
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
  const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.6));
  const dir = ny < -0.25 ? 0.66 : ny > 0.55 ? 1.05 : 0.96;
  return clamp(gFade * dir * extra, 0.24, 1.06);
}

function addSharedLatheY(mb, cx, y0, cz, profileRY, segs, rgba, opts = {}) {
  const nSeg = Math.max(4, segs);
  const phase = opts.phase ?? 0.0;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const extra = opts.extraAO ?? 1.0;
  const nPts = profileRY.length;
  if (nPts < 2) return;

  const norms = [];
  for (let s = 0; s < nPts; s++) {
    let nrSum = 0;
    let nySum = 0;
    if (s > 0) {
      const dr = profileRY[s][0] - profileRY[s - 1][0];
      const dy = profileRY[s][1] - profileRY[s - 1][1];
      const l = Math.hypot(dr, dy) || 1;
      nrSum += dy / l;
      nySum += -dr / l;
    }
    if (s < nPts - 1) {
      const dr = profileRY[s + 1][0] - profileRY[s][0];
      const dy = profileRY[s + 1][1] - profileRY[s][1];
      const l = Math.hypot(dr, dy) || 1;
      nrSum += dy / l;
      nySum += -dr / l;
    }
    const nl = Math.hypot(nrSum, nySum) || 1;
    norms.push([nrSum / nl, nySum / nl]);
  }

  const ringStarts = [];
  let accumV = 0;
  for (let s = 0; s < nPts; s++) {
    if (s > 0) {
      accumV += Math.hypot(
        profileRY[s][0] - profileRY[s - 1][0],
        profileRY[s][1] - profileRY[s - 1][1]
      );
    }
    const [r, py] = profileRY[s];
    const [nr, ny] = norms[s];
    const wy = y0 + py;
    const col = shadeColor(rgba, aoShade(wy, ny, groundY, aoStr, extra));
    const start = mb.vertexCount;
    ringStarts.push(start);
    for (let i = 0; i <= nSeg; i++) {
      const a = phase + (TAU * i) / nSeg;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      mb.addVertex(cx + r * ca, wy, cz + r * sa, nr * ca, ny, nr * sa, i / nSeg, accumV * 0.5, col);
    }
  }

  for (let s = 0; s < nPts - 1; s++) {
    const r0 = profileRY[s][0];
    const r1 = profileRY[s + 1][0];
    const a0 = ringStarts[s];
    const b0 = ringStarts[s + 1];
    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    if (deg0 && deg1) continue;
    for (let i = 0; i < nSeg; i++) {
      if (deg0) mb.addTriangle(a0 + i, b0 + i, b0 + i + 1);
      else if (deg1) mb.addTriangle(a0 + i, b0 + i, a0 + i + 1);
      else mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
    }
  }
}

/**
 * Watertight arched portal bay aligned along Z, facing along normalX (+1 or -1).
 */
function addPortalArchBay(mb, cx, y0, cz, baySpanZ, archSpanZ, springH, totalH, depthX, normalX, rgba, opts = {}) {
  const yaw = normalX > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const segs = opts.segs ?? 8;
  const pierW = Math.max(0.18, (baySpanZ - archSpanZ) * 0.5);
  const halfB = baySpanZ * 0.5;
  const halfA = archSpanZ * 0.5;
  const halfD = depthX * 0.5;
  const groundY = opts.groundY ?? 0.32;

  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  for (const side of [-1, 1]) {
    const px = side * (halfA + pierW * 0.5);
    const wp = xf(px, springH * 0.5, 0);
    mb.addBox(wp[0], wp[1], wp[2], pierW, springH, depthX, rgba, { yaw, groundY });
  }

  for (let i = 0; i < segs; i++) {
    const a0 = (Math.PI * i) / segs;
    const a1 = (Math.PI * (i + 1)) / segs;
    const ix0 = Math.cos(a0) * halfA;
    const iy0 = springH + Math.sin(a0) * halfA;
    const ix1 = Math.cos(a1) * halfA;
    const iy1 = springH + Math.sin(a1) * halfA;
    const xTop0 = halfB - (i / segs) * baySpanZ;
    const xTop1 = halfB - ((i + 1) / segs) * baySpanZ;

    const fi0 = xf(ix0, iy0, halfD);
    const fi1 = xf(ix1, iy1, halfD);
    const ft0 = xf(xTop0, totalH, halfD);
    const ft1 = xf(xTop1, totalH, halfD);
    mb.addFlatQuad(fi0, ft0, ft1, fi1, rgba, { groundY });

    const bi0 = xf(ix0, iy0, -halfD);
    const bi1 = xf(ix1, iy1, -halfD);
    const bt0 = xf(xTop0, totalH, -halfD);
    const bt1 = xf(xTop1, totalH, -halfD);
    mb.addFlatQuad(bi1, bt1, bt0, bi0, rgba, { groundY });

    mb.addFlatQuad(bi0, fi0, fi1, bi1, shadeColor(rgba, 0.80), { groundY, extraAO: 0.84 });
    mb.addFlatQuad(ft0, bt0, bt1, ft1, rgba, { groundY });
  }

  for (const side of [-1, 1]) {
    const xIn = side * halfA;
    const xOut = side * halfB;
    const fA = xf(xIn, springH, halfD);
    const fB = xf(xOut, springH, halfD);
    const fC = xf(xOut, totalH, halfD);
    if (side > 0) mb.addFlatQuad(fA, fB, fC, fC, rgba, { groundY });
    else mb.addFlatQuad(fB, fA, fC, fC, rgba, { groundY });

    const bA = xf(xIn, springH, -halfD);
    const bB = xf(xOut, springH, -halfD);
    const bC = xf(xOut, totalH, -halfD);
    if (side > 0) mb.addFlatQuad(bB, bA, bC, bC, rgba, { groundY });
    else mb.addFlatQuad(bA, bB, bC, bC, rgba, { groundY });

    const p0 = xf(xOut, springH, halfD);
    const p1 = xf(xOut, springH, -halfD);
    const p2 = xf(xOut, totalH, -halfD);
    const p3 = xf(xOut, totalH, halfD);
    if (side > 0) mb.addFlatQuad(p0, p1, p2, p3, rgba, { groundY });
    else mb.addFlatQuad(p1, p0, p3, p2, rgba, { groundY });
  }

  if (opts.trimColor) {
    const trimR = halfA + 0.08;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (Math.PI * i) / segs;
      pts.push(xf(Math.cos(a) * trimR, springH + Math.sin(a) * trimR, halfD + 0.04));
    }
    mb.addTube(pts, 0.09, 4, opts.trimColor, { groundY });
    const kp = xf(0, springH + trimR + 0.08, 0);
    mb.addBox(kp[0], kp[1], kp[2], 0.28, 0.38, depthX + 0.18, shadeColor(opts.trimColor, 1.06), {
      yaw,
      groundY,
    });
  }
}

/**
 * Adds a historic downtown wrought-iron balcony & pedimental window facing along normalX.
 */
function addHeritageBalconyWindow(mbStone, mbIron, mbGlass, wallX, floorY, cz, winW, winH, normalX, cols, withPediment = false) {
  const bx = wallX + normalX * 0.36;
  mbStone.addBox(bx, floorY - 0.09, cz, 0.72, 0.18, winW + 0.60, cols.ochreStone, { groundY: 0.32 });
  for (const dz of [-winW * 0.38, winW * 0.38]) {
    mbStone.addBox(wallX + normalX * 0.24, floorY - 0.28, cz + dz, 0.48, 0.20, 0.18, shadeColor(cols.ochreStone, 0.88), {
      groundY: 0.32,
    });
  }

  mbStone.addBox(wallX + normalX * 0.07, floorY + winH * 0.5, cz, 0.16, winH + 0.26, winW + 0.32, cols.cantera, {
    groundY: 0.32,
  });
  mbGlass.addBox(wallX + normalX * 0.11, floorY + winH * 0.5, cz, 0.10, winH, winW, cols.warmGlass, {
    groundY: 0.32,
  });

  if (withPediment) {
    mbStone.addGabledRoof(
      wallX + normalX * 0.18,
      floorY + winH + 0.14,
      cz,
      0.38,
      0.42,
      winW + 0.56,
      cols.ochreStone,
      { ridgeAlong: "x", overhang: 0.08, groundY: floorY }
    );
  }

  const railX = wallX + normalX * 0.66;
  const span = winW + 0.50;
  mbIron.addBox(railX, floorY + 0.98, cz, 0.045, 0.045, span, cols.bronzeIron, { groundY: 0.32 });
  mbIron.addBox(railX, floorY + 0.10, cz, 0.04, 0.04, span, cols.bronzeIron, { groundY: 0.32 });
  for (const sz of [-1, 1]) {
    mbIron.addBox(wallX + normalX * 0.33, floorY + 0.98, cz + sz * span * 0.5, 0.66, 0.045, 0.045, cols.bronzeIron, {
      groundY: 0.32,
    });
  }
  for (let p = 0; p <= 5; p++) {
    const pz = cz - span * 0.5 + (span * p) / 5;
    mbIron.addCylinder(railX, floorY + 0.08, pz, 0.018, 0.018, 0.90, 4, cols.bronzeIron, {
      capTop: false,
      capBottom: false,
      groundY: 0.32,
    });
  }
}

function buildC02() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C02_Paseo_Fray_Antonio_Alcalde_Centro_Catedral");

  // Monumental Centro Historico PBR Materials (Strict Zero-Blue!)
  const matCanteraPaving = scene.addMaterial("Cantera_Rosa_Dorada_Paseo_Alcalde", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matCarvedOchre = scene.addMaterial("Cantera_Labrada_Portales_Y_Plintos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matTerracotta = scene.addMaterial("Teja_Y_Madera_Pergolas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.74,
  });
  const matBronzeIron = scene.addMaterial("Bronce_Esculturas_Y_Faroles", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.34,
  });
  const matFoliage = scene.addMaterial("Laureles_De_La_India_Centro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matWarmGlass = scene.addMaterial("Vitrinas_Portales_Ambar", {
    baseColorFactor: [1, 0.90, 0.72, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.22,
    emissiveFactor: [0.22, 0.13, 0.04],
  });
  const matWaterPlume = scene.addMaterial("Chorros_Fuente_Iluminada_Calida", {
    baseColorFactor: [1, 0.95, 0.86, 0.80],
    metallicFactor: 0.10,
    roughnessFactor: 0.14,
    alphaMode: "BLEND",
    emissiveFactor: [0.30, 0.22, 0.10],
  });
  const matLanternGlow = scene.addMaterial("Faroles_Coloniales_Ambar", {
    baseColorFactor: [1, 0.88, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.18],
  });

  // Zero-Blue Linear Palette matching WORK_QUEUE.json paletteHexes
  const cols = {
    cantera: hexToLinear("#E5D1B3"),
    canteraLight: hexToLinear("#F0E2CA"),
    ochreStone: hexToLinear("#C89B6E"),
    terracotta: hexToLinear("#A65638"),
    bronzeIron: hexToLinear("#35322F"),
    bronzeHighlight: hexToLinear("#7A5A3C"),
    laurelGreen: hexToLinear("#4E6E4A"),
    trunk: hexToLinear("#5C4330"),
    accentOrange: hexToLinear("#FF6B00"),
    amberGlow: hexToLinear("#FFB74D"),
    waterMist: hexToLinear("#F5E6CC", 0.80),
    warmGlass: hexToLinear("#6E5238"),
    basaltBand: hexToLinear("#4A4540"),
  };

  const promY = 0.16;
  const colonnadeY = 0.32;
  const blockRanges = [
    [-90.5, -6.5],
    [6.5, 90.5],
  ];

  const childNodes = [];

  // =========================================================================
  // PART 1: Geometric_Cantera_Paving (38 x 185 m Ceremonial Promenade at Y = 0.0000 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Geometric_Cantera_Paving");
    const mbPave = grp.addPrimitive(matCanteraPaving, "paseo_alcalde_cantera_promenade");
    const mbInlay = grp.addPrimitive(matCarvedOchre, "geometric_star_medallions_and_bands");

    // Full 38.0 x 185.0 m grounded cantera stone base slab (cy = 0.08, sy = 0.16 -> minY = 0.0000 m exact!)
    mbPave.addBox(0, 0.08, 0, 38.0, 0.16, 185.0, cols.cantera, {
      groundY: 0.0,
      aoStrength: 0.22,
    });

    // Shared slow-speed basalt cobblestone calandria/cycle lane along X = +5.6 m (width = 3.6 m)
    mbInlay.addBox(5.6, promY + 0.008, 0, 3.6, 0.016, 184.6, cols.basaltBand, { groundY: 0.0 });
    for (const edgeX of [3.75, 7.45]) {
      mbInlay.addBox(edgeX, promY + 0.012, 0, 0.24, 0.02, 184.6, cols.ochreStone, { groundY: 0.0 });
    }

    // Transverse geometric basalt & ochre stone carpet bands every 11.5 m across the central esplanade
    for (let bz = -86.25; bz <= 86.26; bz += 11.5) {
      mbInlay.addBox(-2.2, promY + 0.009, bz, 17.6, 0.016, 0.55, cols.ochreStone, { groundY: 0.0 });
    }

    // 5 Monumental Octagonal Cantera & Basalt Star Medallions along the ceremonial spine (X = -1.2 m)
    for (const mz of [-74.0, -37.0, 0.0, 37.0, 74.0]) {
      mbInlay.addRing(-1.2, promY, mz, 3.4, 4.3, 0.025, 8, cols.basaltBand, {
        phase: Math.PI / 8,
        groundY: promY,
      });
      mbInlay.addRing(-1.2, promY, mz, 1.8, 2.5, 0.028, 8, cols.terracotta, {
        phase: Math.PI / 8,
        groundY: promY,
      });
      mbPave.addCylinder(-1.2, promY, mz, 1.2, 1.2, 0.030, 8, cols.canteraLight, { groundY: promY });
    }

    // Stepped Colonnade & Heritage Building Plinth Aprons along West (-X) and East (+X) edges (Y = 0.16 -> 0.32 m)
    for (const sx of [-1, 1]) {
      for (const [zA, zB] of blockRanges) {
        const len = zB - zA;
        const midZ = (zA + zB) * 0.5;
        mbPave.addBox(sx * 15.1, 0.24, midZ, 7.8, 0.16, len + 1.0, cols.canteraLight, {
          groundY: promY,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Geometric_Cantera_Paving", mesh: grp.index }));
  }

  // =========================================================================
  // PART 2: West_Portales_Arcade_Block (24-Bay Historic Guadalajara Portales on -X)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("West_Portales_Arcade_Block");
    const mbStone = grp.addPrimitive(matCanteraPaving, "west_portales_masonry_and_upper_walls");
    const mbCarved = grp.addPrimitive(matCarvedOchre, "west_portales_arches_pilasters_cornices");
    const mbIron = grp.addPrimitive(matBronzeIron, "west_portales_wrought_iron_balconies");
    const mbGlass = grp.addPrimitive(matWarmGlass, "west_portales_shop_and_balcony_windows");
    const mbTile = grp.addPrimitive(matTerracotta, "west_portales_eaves_and_cupola_caps");

    const portalFaceX = -11.4; // Arcade outer face at X = -11.4, inner shop wall at X = -14.2, rear at X = -19.0

    for (const [zA, zB] of blockRanges) {
      const bLen = zB - zA; // 84.0 m per block
      const bMidZ = (zA + zB) * 0.5;
      const nArches = 14; // 14 arches per block = 28 grand Portales arches total!
      const bayZ = bLen / nArches; // 6.0 m per portal arch bay

      // Inner ground-floor commercial wall & vaulted arcade ceiling + 2 upper Neoclassical stories (Y = 0.32 -> 15.60 m)
      mbStone.addBox(-16.6, colonnadeY + 7.64, bMidZ, 4.8, 15.28, bLen, cols.cantera, {
        groundY: colonnadeY,
        aoStrength: 0.34,
      });
      // Upper stories extending forward directly over the ground-floor Portales colonnade!
      mbStone.addBox(-12.8, colonnadeY + 10.35, bMidZ, 2.8, 9.85, bLen, cols.canteraLight, {
        groundY: 5.5,
        aoStrength: 0.28,
      });
      mbCarved.addBox(-12.8, colonnadeY + 5.28, bMidZ, 2.9, 0.36, bLen + 0.1, cols.ochreStone, {
        groundY: 4.5,
      });

      for (let i = 0; i < nArches; i++) {
        const az = zA + (i + 0.5) * bayZ;

        // Ground-floor sculpted cantera Portal arch + fluted engaged Doric pilaster
        addPortalArchBay(
          mbCarved,
          portalFaceX + 0.36,
          colonnadeY,
          az,
          bayZ,
          bayZ * 0.72,
          3.15,
          5.25,
          0.72,
          1,
          cols.ochreStone,
          { segs: 8, groundY: colonnadeY, trimColor: cols.canteraLight }
        );
        // Inner portal shopfront vitrine behind the shaded arcade
        mbGlass.addBox(-14.15, colonnadeY + 2.15, az, 0.12, 3.65, bayZ * 0.68, cols.warmGlass, {
          groundY: colonnadeY,
        });

        // Giant-order fluted pilaster separating upper bays
        mbCarved.addBox(
          portalFaceX + 0.14,
          colonnadeY + 10.35,
          az - bayZ * 0.5,
          0.28,
          9.6,
          0.52,
          cols.ochreStone,
          { groundY: 5.5 }
        );

        // 2nd & 3rd floor Neoclassical balcony doors with wrought-iron railings & pediments!
        addHeritageBalconyWindow(
          mbCarved,
          mbIron,
          mbGlass,
          portalFaceX,
          colonnadeY + 6.05,
          az,
          1.75,
          2.65,
          1,
          cols,
          i % 2 === 0
        );
        addHeritageBalconyWindow(
          mbCarved,
          mbIron,
          mbGlass,
          portalFaceX,
          colonnadeY + 10.55,
          az,
          1.65,
          2.35,
          1,
          cols,
          false
        );
      }

      // Continuous Classical Roofline Entablature Cornice, Balustrade Parapet & Baroque Urn Finials!
      mbCarved.addCorniceProfile(
        portalFaceX + 0.08,
        colonnadeY + 14.85,
        bMidZ,
        bLen + 0.2,
        0.54,
        null,
        cols.ochreStone,
        { yaw: Math.PI * 0.5, height: 0.52, groundY: 14.0 }
      );
      mbStone.addBox(portalFaceX + 0.22, colonnadeY + 15.72, bMidZ, 0.34, 0.72, bLen, cols.canteraLight, {
        groundY: 15.0,
      });

      // Corner Octagonal Neoclassical Belvedere Cupola Turrets flanking the central cross-plaza (reaching Y = 17.88 m!)
      const cornerZ = zA < 0 ? zB - 3.0 : zA + 3.0;
      mbCarved.addCylinder(-13.2, colonnadeY + 15.3, cornerZ, 2.25, 2.20, 1.35, 8, cols.ochreStone, {
        groundY: 15.0,
      });
      addSharedLatheY(
        mbTile,
        -13.2,
        colonnadeY + 16.65,
        cornerZ,
        [
          [2.30, 0.0],
          [1.95, 0.42],
          [1.15, 0.78],
          [0.20, 0.90],
          [0.0, 0.92],
        ],
        8,
        cols.terracotta,
        { groundY: 16.0 }
      );
    }

    childNodes.push(scene.addNode({ name: "West_Portales_Arcade_Block", mesh: grp.index }));
  }

  // =========================================================================
  // PART 3: East_Heritage_Facade_Block (12 Monumental Heritage Palaces on +X)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("East_Heritage_Facade_Block");
    const mbWall = grp.addPrimitive(matCanteraPaving, "east_heritage_palace_ashlar_walls");
    const mbCarved = grp.addPrimitive(matCarvedOchre, "east_heritage_portals_pediments_cornices");
    const mbRoof = grp.addPrimitive(matTerracotta, "east_heritage_pitched_terracotta_roofs");
    const mbIron = grp.addPrimitive(matBronzeIron, "east_heritage_rejas_and_balconies");
    const mbGlass = grp.addPrimitive(matWarmGlass, "east_heritage_palace_windows");

    const eastFaceX = 11.4;

    for (const [zA, zB] of blockRanges) {
      const nPalaces = 6; // 6 heritage palaces per block = 12 distinct facades!
      const pSpanZ = (zB - zA) / nPalaces; // 14.0 m per palace

      for (let p = 0; p < nPalaces; p++) {
        const cz = zA + (p + 0.5) * pSpanZ;
        const stories = p % 2 === 0 ? 3 : 2;
        const hPalace = stories === 3 ? 14.6 + (p % 3) * 0.45 : 11.2 + (p % 2) * 0.6;
        const wallCol = p % 3 === 0 ? cols.cantera : p % 3 === 1 ? cols.canteraLight : shadeColor(cols.ochreStone, 1.08);

        // Main ashlar stone palace block (X in [11.4, 18.95])
        mbWall.addBox(15.18, colonnadeY + hPalace * 0.5, cz, 7.55, hPalace, pSpanZ - 0.10, wallCol, {
          groundY: colonnadeY,
          aoStrength: 0.34,
        });

        // Central Arched Carriage Zaguan Portal + Flanking Tall Wrought-Iron Reja Windows on Ground Story!
        addPortalArchBay(
          mbCarved,
          eastFaceX + 0.18,
          colonnadeY,
          cz,
          4.8,
          3.2,
          3.05,
          4.85,
          0.44,
          -1,
          cols.ochreStone,
          { segs: 8, groundY: colonnadeY, trimColor: cols.canteraLight }
        );
        mbIron.addBox(eastFaceX + 0.30, colonnadeY + 2.15, cz, 0.14, 4.25, 3.10, cols.bronzeIron, {
          groundY: colonnadeY,
        });

        for (const wOff of [-pSpanZ * 0.32, pSpanZ * 0.32]) {
          mbCarved.addBox(eastFaceX - 0.06, colonnadeY + 2.25, cz + wOff, 0.18, 3.15, 1.85, cols.ochreStone, {
            groundY: colonnadeY,
          });
          mbGlass.addBox(eastFaceX + 0.02, colonnadeY + 2.25, cz + wOff, 0.10, 2.85, 1.55, cols.warmGlass, {
            groundY: colonnadeY,
          });
          mbIron.addBox(eastFaceX - 0.18, colonnadeY + 2.25, cz + wOff, 0.16, 2.95, 1.68, cols.bronzeIron, {
            groundY: colonnadeY,
          });
        }

        // Upper-story Piano Nobile Balcony Windows (3 bays per palace)
        mbCarved.addBox(eastFaceX - 0.12, colonnadeY + 5.15, cz, 0.26, 0.26, pSpanZ, cols.ochreStone, {
          groundY: 4.5,
        });
        for (let st = 1; st < stories; st++) {
          const fy = colonnadeY + 5.35 + (st - 1) * 4.35;
          for (const bOff of [-pSpanZ * 0.32, 0.0, pSpanZ * 0.32]) {
            addHeritageBalconyWindow(
              mbCarved,
              mbIron,
              mbGlass,
              eastFaceX,
              fy,
              cz + bOff,
              1.68,
              2.55,
              -1,
              cols,
              st === 1 && bOff === 0.0
            );
          }
        }

        // Moulded Palace Cornice + Pitched Colonial Terracotta Barrel-Tile Roof (kept strictly inside X <= 19.0 m!)
        mbCarved.addCorniceProfile(
          eastFaceX - 0.06,
          colonnadeY + hPalace - 0.44,
          cz,
          pSpanZ + 0.06,
          0.50,
          null,
          cols.ochreStone,
          { yaw: -Math.PI * 0.5, height: 0.48, groundY: colonnadeY + hPalace - 2.0 }
        );
        mbRoof.addPitchedTileRoof(
          15.05,
          colonnadeY + hPalace,
          cz,
          6.8,
          1.65,
          pSpanZ - 0.36,
          cols.terracotta,
          {
            overhang: 0.22,
            tilePitch: 1.15,
            maxCourses: 12,
            groundY: colonnadeY + hPalace,
          }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "East_Heritage_Facade_Block", mesh: grp.index }));
  }

  // =========================================================================
  // PART 4: Cafe_Pergola_Terraces (8 Paseo Alcalde Steel & Parota Cafe Pergolas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cafe_Pergola_Terraces");
    const mbSteel = grp.addPrimitive(matBronzeIron, "pergola_steel_frames_and_chairs");
    const mbWood = grp.addPrimitive(matTerracotta, "parota_trellis_rafters_and_tabletops");
    const mbStone = grp.addPrimitive(matCarvedOchre, "terrace_low_curb_planters");
    const mbGlow = grp.addPrimitive(matLanternGlow, "pergola_festoon_amber_bulbs");

    const pergolaZs = [-79.0, -56.0, -33.0, -16.0, 16.0, 33.0, 56.0, 79.0];
    const px = -7.6; // Nestled along the West Portales promenade

    for (const pz of pergolaZs) {
      const wX = 3.8;
      const dZ = 9.2;
      // 6 Structural dark-bronze steel posts + perimeter trellis header frame (height = 3.35 m)
      for (const sx of [-wX * 0.46, wX * 0.46]) {
        for (const sz of [-dZ * 0.46, 0.0, dZ * 0.46]) {
          mbSteel.addBox(px + sx, promY + 1.66, pz + sz, 0.14, 3.32, 0.14, cols.bronzeIron, {
            groundY: promY,
          });
        }
        mbSteel.addBox(px + sx, promY + 3.34, pz, 0.16, 0.16, dZ, cols.bronzeIron, { groundY: 3.0 });
      }
      // 14 Slatted Parota Timber Sun-Trellis Rafters overhead
      for (let r = 0; r < 14; r++) {
        const rz = pz - dZ * 0.45 + (dZ * 0.90 * r) / 13;
        mbWood.addBox(px, promY + 3.48, rz, wX + 0.36, 0.12, 0.07, cols.ochreStone, { groundY: 3.2 });
      }

      // Low Cantera Planter Perimeter Curbs + 5 Bistro Tables & 10 Chairs + Warm Festoon Bulbs!
      for (const sz of [-dZ * 0.48, dZ * 0.48]) {
        mbStone.addBox(px, promY + 0.28, pz + sz, wX, 0.56, 0.36, cols.ochreStone, { groundY: promY });
      }
      for (let t = -2; t <= 2; t++) {
        const tz = pz + t * 1.68;
        const tx = px + (t % 2 === 0 ? -0.65 : 0.65);
        mbSteel.addCylinder(tx, promY, tz, 0.04, 0.04, 0.74, 6, cols.bronzeIron, { groundY: promY });
        mbWood.addCylinder(tx, promY + 0.74, tz, 0.44, 0.44, 0.04, 8, cols.terracotta, { groundY: promY });
        for (const cs of [-0.54, 0.54]) {
          mbSteel.addBox(tx, promY + 0.44, tz + cs, 0.38, 0.04, 0.38, cols.bronzeIron, { groundY: promY });
          mbSteel.addBox(tx, promY + 0.68, tz + cs * 1.28, 0.38, 0.42, 0.04, cols.bronzeHighlight, {
            groundY: promY,
          });
          mbSteel.addCylinder(tx, promY, tz + cs, 0.025, 0.025, 0.44, 4, cols.bronzeIron, { groundY: promY });
        }
        // Hanging warm amber festoon lantern above each table
        mbGlow.addSphere(tx, promY + 3.16, tz, 0.075, 0.09, 0.075, 5, 7, cols.amberGlow, {
          groundY: 3.0,
          aoStrength: 0.02,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Cafe_Pergola_Terraces", mesh: grp.index }));
  }

  // =========================================================================
  // PART 5: Flush_Plaza_Fountain_Strip (3 Interactive Dry-Deck Water-Jet Basins)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Flush_Plaza_Fountain_Strip");
    const mbGrate = grp.addPrimitive(matBronzeIron, "flush_basalt_fountain_slot_grates");
    const mbPlume = grp.addPrimitive(matWaterPlume, "choreographed_fountain_water_jets");
    const mbUplight = grp.addPrimitive(matLanternGlow, "submerged_amber_nozzle_rings");

    // 3 Signature Paseo Alcalde Flush Dry-Deck Water-Jet Fountain Strips along X = -1.2 m
    const stripCentersZ = [-55.5, 0.0, 55.5];
    for (const szCenter of stripCentersZ) {
      mbGrate.addBox(-1.2, promY + 0.012, szCenter, 2.6, 0.024, 18.4, cols.basaltBand, {
        groundY: promY,
      });

      // Twin rows of 9 choreographed vertical glistening water-jet plumes (18 jets per strip = 54 jets total!)
      for (let j = 0; j < 9; j++) {
        const jz = szCenter - 7.6 + j * 1.90;
        const waveH = 1.15 + 1.55 * Math.sin((Math.PI * j) / 8);

        for (const jxOff of [-0.68, 0.68]) {
          const jx = -1.2 + jxOff;
          mbUplight.addCylinder(jx, promY + 0.02, jz, 0.14, 0.12, 0.03, 8, cols.amberGlow, {
            groundY: promY,
            aoStrength: 0.02,
          });
          // Sculpted aerated water-jet column + frothy crest + falling mist skirt
          addSharedLatheY(
            mbPlume,
            jx,
            promY + 0.04,
            jz,
            [
              [0.14, 0.0],
              [0.065, waveH * 0.45],
              [0.095, waveH * 0.85],
              [0.16, waveH * 0.96],
              [0.0, waveH],
            ],
            8,
            cols.waterMist,
            { groundY: promY, aoStrength: 0.06 }
          );
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Flush_Plaza_Fountain_Strip", mesh: grp.index }));
  }

  // =========================================================================
  // PART 6: Bronze_Sculpture_Plinths (Fray Antonio Alcalde & Surrealist Bronzes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Bronze_Sculpture_Plinths");
    const mbPlinth = grp.addPrimitive(matCarvedOchre, "carved_cantera_sculpture_plinths");
    const mbBronze = grp.addPrimitive(matBronzeIron, "patinated_bronze_public_sculptures");

    // 1. Monumental Stepped Plinth & Robed Bronze Statue of Fray Antonio Alcalde ("El Fraile de la Calavera") at (-1.2, -21.5)
    {
      const sx = -1.2, sz = -21.5;
      mbPlinth.addBox(sx, promY + 0.22, sz, 2.8, 0.44, 2.8, cols.ochreStone, { groundY: promY });
      mbPlinth.addBox(sx, promY + 1.15, sz, 1.75, 1.45, 1.75, cols.canteraLight, { groundY: promY });
      mbBronze.addBox(sx, promY + 1.25, sz + 0.90, 0.95, 0.55, 0.05, cols.bronzeHighlight, {
        groundY: promY,
      });
      // Sculpted standing Dominican friar in flowing habit holding architectural scroll
      addSharedLatheY(
        mbBronze,
        sx,
        promY + 1.88,
        sz,
        [
          [0.52, 0.0],
          [0.44, 0.85],
          [0.48, 1.65],
          [0.36, 2.25],
          [0.18, 2.48],
          [0.21, 2.76],
          [0.0, 2.92],
        ],
        14,
        cols.bronzeIron,
        { groundY: promY + 1.8 }
      );
      mbBronze.addTube(
        [
          [sx + 0.28, promY + 3.85, sz + 0.05],
          [sx + 0.58, promY + 3.55, sz + 0.38],
        ],
        0.11,
        6,
        cols.bronzeHighlight,
        { groundY: promY + 2.0 }
      );
    }

    // 2. Surrealist "Sala de los Magos" (4 Sculptural High-Backed Bronze Throne-Chairs by Colunga style!) at (-1.2, +21.5)
    for (const [dx, dz, yaw] of [
      [-1.1, -1.1, 0.6],
      [1.1, -1.1, -0.6],
      [-1.1, 1.1, 2.5],
      [1.1, 1.1, -2.5],
    ]) {
      const cx = -1.2 + dx;
      const cz = 21.5 + dz;
      mbPlinth.addCylinder(cx, promY, cz, 0.72, 0.68, 0.28, 10, cols.ochreStone, { groundY: promY });
      // Surrealist organic twisted bronze legs, seat & 2.6 m anthropomorphic spire backrest!
      mbBronze.addBox(cx, promY + 0.74, cz, 0.62, 0.09, 0.62, cols.bronzeIron, { yaw, groundY: promY });
      for (const lx of [-0.24, 0.24]) {
        for (const lz of [-0.24, 0.24]) {
          mbBronze.addCylinder(cx + lx, promY + 0.28, cz + lz, 0.05, 0.03, 0.46, 6, cols.bronzeIron, {
            groundY: promY,
          });
        }
      }
      addSharedLatheY(
        mbBronze,
        cx - Math.sin(yaw) * 0.24,
        promY + 0.78,
        cz - Math.cos(yaw) * 0.24,
        [
          [0.26, 0.0],
          [0.18, 0.75],
          [0.32, 1.35],
          [0.12, 1.85],
          [0.20, 2.15],
          [0.0, 2.45],
        ],
        8,
        cols.bronzeHighlight,
        { groundY: promY + 0.8 }
      );
    }

    // 3. 2 Monumental Winged Bronze Literary Monoliths at North & South Corridor Gateways (Z = +/- 74.0 m)
    for (const gz of [-74.0, 74.0]) {
      mbPlinth.addCylinder(-1.2, promY, gz, 1.35, 1.20, 1.35, 8, cols.ochreStone, { groundY: promY });
      addSharedLatheY(
        mbBronze,
        -1.2,
        promY + 1.35,
        gz,
        [
          [0.58, 0.0],
          [0.32, 0.85],
          [0.72, 1.95],
          [0.26, 2.85],
          [0.44, 3.45],
          [0.0, 3.95],
        ],
        12,
        cols.bronzeHighlight,
        { groundY: promY + 1.3 }
      );
    }

    childNodes.push(scene.addNode({ name: "Bronze_Sculpture_Plinths", mesh: grp.index }));
  }

  // =========================================================================
  // PART 7: Double_Arm_Colonial_Lamps (26 Historic Double-Arm Cast-Iron Faroles)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Double_Arm_Colonial_Lamps");
    const mbIron = grp.addPrimitive(matBronzeIron, "double_arm_colonial_cast_iron_posts");
    const mbGlow = grp.addPrimitive(matLanternGlow, "hexagonal_amber_lantern_globes");

    const lampZs = [-86.0, -72.0, -58.0, -44.0, -30.0, -16.0, -5.0, 5.0, 16.0, 30.0, 44.0, 58.0, 72.0, 86.0];
    for (const lx of [-4.2, 8.6]) {
      for (const lz of lampZs) {
        // Turned octagonal cast-iron pedestal & 5.1 m fluted column shaft
        addSharedLatheY(
          mbIron,
          lx,
          promY,
          lz,
          [
            [0.26, 0.0],
            [0.24, 0.55],
            [0.15, 0.72],
            [0.12, 1.65],
            [0.075, 4.75],
            [0.14, 4.92],
            [0.0, 5.18],
          ],
          8,
          cols.bronzeIron,
          { groundY: promY }
        );

        // Twin Scrolled S-Curve Wrought-Iron Cross-Arms + Hanging Hexagonal Amber Lanterns!
        mbIron.addTube(
          [
            [lx - 0.78, promY + 4.72, lz],
            [lx - 0.42, promY + 5.04, lz],
            [lx + 0.42, promY + 5.04, lz],
            [lx + 0.78, promY + 4.72, lz],
          ],
          0.032,
          5,
          cols.bronzeIron,
          { groundY: 4.5 }
        );

        for (const armOff of [-0.78, 0.78]) {
          const gx = lx + armOff;
          mbGlow.addCylinder(gx, promY + 4.30, lz, 0.12, 0.17, 0.38, 6, cols.amberGlow, {
            groundY: 4.2,
            aoStrength: 0.02,
          });
          addSharedLatheY(
            mbIron,
            gx,
            promY + 4.68,
            lz,
            [
              [0.22, 0.0],
              [0.08, 0.15],
              [0.0, 0.26],
            ],
            6,
            cols.bronzeIron,
            { groundY: 4.5 }
          );
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Double_Arm_Colonial_Lamps", mesh: grp.index }));
  }

  // =========================================================================
  // PART 8: Planter_Boxes_And_Laurels (20 Bench-Planters & Laurel Shade Trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Planter_Boxes_And_Laurels");
    const mbPlanter = grp.addPrimitive(matCarvedOchre, "monolithic_cantera_bench_planters");
    const mbTree = grp.addPrimitive(matFoliage, "manicured_laurel_and_tabachin_trees");

    const treeZs = [-82.0, -64.0, -45.0, -27.0, -10.5, 10.5, 27.0, 45.0, 64.0, 82.0];
    let tSeed = 1201;

    for (const tx of [2.0, 9.6]) {
      for (let i = 0; i < treeZs.length; i++) {
        const tz = treeZs[i];
        // Monolithic square cantera planter with cantilevered wrap-around stone seating bench ledge!
        mbPlanter.addBox(tx, promY + 0.32, tz, 2.35, 0.64, 2.35, cols.ochreStone, { groundY: promY });
        mbPlanter.addBox(tx, promY + 0.46, tz, 2.95, 0.12, 2.95, cols.canteraLight, { groundY: promY });

        const isTabachin = (i + (tx > 5 ? 1 : 0)) % 5 === 2;
        const foliageCol = isTabachin ? cols.terracotta : cols.laurelGreen;
        const hTree = 7.8 + (i % 3) * 0.65;

        mbTree.addTreeCluster(tx, promY + 0.58, tz, 1, 0.8, hTree, cols.trunk, foliageCol, {
          seed: tSeed++,
          trunkSegs: 5,
          canopyLatSegs: 4,
          canopyLonSegs: 6,
          groundY: promY + 0.5,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Planter_Boxes_And_Laurels", mesh: grp.index }));
  }

  // =========================================================================
  // PART 9: Ceremonial_Stone_Bollards (64 Turned Cantera & Bronze Bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Ceremonial_Stone_Bollards");
    const mbStone = grp.addPrimitive(matCarvedOchre, "turned_cantera_ceremonial_bollards");
    const mbBronze = grp.addPrimitive(matBronzeIron, "bollard_bronze_caps_and_chains");

    const bollardProf = [
      [0.21, 0.0],
      [0.20, 0.16],
      [0.15, 0.24],
      [0.14, 0.72],
      [0.17, 0.78],
      [0.12, 0.86],
    ];

    // Twin continuous rows of ceremonial bollards separating the shared calandria lane + cross-street throat guards!
    const bollardCoords = [];
    for (let bz = -88.0; bz <= 88.01; bz += 6.4) {
      bollardCoords.push([3.65, bz]);
      if (Math.abs(bz) > 12.0) {
        bollardCoords.push([7.55, bz]);
      }
    }
    // Cross-street pedestrian plaza entry bollards at X = +/- 11.2 m
    for (const sx of [-1, 1]) {
      for (let cz = -4.5; cz <= 4.51; cz += 2.25) {
        bollardCoords.push([sx * 11.2, cz]);
      }
    }

    for (let i = 0; i < bollardCoords.length; i++) {
      const [bx, bz] = bollardCoords[i];
      addSharedLatheY(mbStone, bx, promY, bz, bollardProf, 8, cols.ochreStone, { groundY: promY });
      mbBronze.addSphere(bx, promY + 0.90, bz, 0.12, 0.10, 0.12, 5, 8, cols.bronzeIron, {
        groundY: promY,
      });
    }

    // Draping wrought-iron heritage chains linking the central cross-plaza threshold bollards
    for (const sx of [-1, 1]) {
      for (let cz = -4.5; cz < 4.4; cz += 2.25) {
        const chainPts = [];
        for (let s = 0; s <= 5; s++) {
          const t = s / 5;
          chainPts.push([
            sx * 11.2,
            promY + 0.74 - 0.18 * 4 * t * (1 - t),
            cz + t * 2.25,
          ]);
        }
        mbBronze.addTube(chainPts, 0.022, 4, cols.bronzeIron, { groundY: promY });
      }
    }

    childNodes.push(scene.addNode({ name: "Ceremonial_Stone_Bollards", mesh: grp.index }));
  }

  // Root node tying all 9 child groups together (10 total requiredParts!)
  scene.addNode({
    name: "AlcaldeCentro_Root",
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
    builderScript: "build_C02.mjs",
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

buildC02();
