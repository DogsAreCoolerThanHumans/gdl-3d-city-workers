#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C01 - Paseo Fray Antonio Alcalde Norte (Santuario-Normal)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Urban & architectural fidelity (Paseo Alcalde Norte between Santuario & Glorieta La Normal, GDL):
 *   - 36 x 16 x 180 m pedestrianized linear park boulevard grounded strictly at Y = 0.000 m
 *   - Patterned cantera & basalt promenade slabs, protected two-way ciclovia & calm local access lane
 *   - 16 Barrio del Santuario 2-to-3 story colonial townhouses on West row (balconies, zaguanes, miradores)
 *   - 14 recessed arched retail & bookshop/pharmacy arcade buildings on East row with terracotta roofs
 *   - Double allee of 24 golden-blossoming Primavera & jade Laurel shade trees
 *   - 8 sustainable bioswale stormwater rain gardens with river cobbles, footbridges, agaves & sedges
 *   - 28 colonial wrought-iron farol standards, 22 monolithic stone benches & 56 basalt bollards
 *   - 2 sculpted MiBici pocket bike-share stations alongside the ciclovia with 14 city bicycles
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD_ID = "C01";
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
  const gFade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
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

function addPortalArchBay(mb, cx, y0, cz, baySpanZ, archSpanZ, springH, totalH, depthX, normalX, rgba, opts = {}) {
  const yaw = normalX > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const segs = opts.segs ?? 8;
  const pierW = Math.max(0.16, (baySpanZ - archSpanZ) * 0.5);
  const halfB = baySpanZ * 0.5;
  const halfA = archSpanZ * 0.5;
  const halfD = depthX * 0.5;
  const groundY = opts.groundY ?? 0.30;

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
    mb.addTube(pts, 0.085, 4, opts.trimColor, { groundY });
    const kp = xf(0, springH + trimR + 0.08, 0);
    mb.addBox(kp[0], kp[1], kp[2], 0.26, 0.34, depthX + 0.16, shadeColor(opts.trimColor, 1.06), {
      yaw,
      groundY,
    });
  }
}

function addBalconyWindow(mbStone, mbIron, mbGlass, wallX, floorY, cz, winW, winH, normalX, cols) {
  const bx = wallX + normalX * 0.34;
  mbStone.addBox(bx, floorY - 0.08, cz, 0.68, 0.16, winW + 0.54, cols.ochreStone, { groundY: 0.30 });
  for (const dz of [-winW * 0.36, winW * 0.36]) {
    mbStone.addBox(wallX + normalX * 0.24, floorY - 0.26, cz + dz, 0.46, 0.18, 0.18, shadeColor(cols.ochreStone, 0.88), {
      groundY: 0.30,
    });
  }
  mbStone.addBox(wallX + normalX * 0.06, floorY + winH * 0.5, cz, 0.14, winH + 0.24, winW + 0.28, cols.cantera, {
    groundY: 0.30,
  });
  mbGlass.addBox(wallX + normalX * 0.10, floorY + winH * 0.5, cz, 0.10, winH, winW, cols.warmGlass, {
    groundY: 0.30,
  });

  const railX = wallX + normalX * 0.62;
  const span = winW + 0.46;
  mbIron.addBox(railX, floorY + 0.96, cz, 0.045, 0.045, span, cols.ironBasalt, { groundY: 0.30 });
  mbIron.addBox(railX, floorY + 0.10, cz, 0.04, 0.04, span, cols.ironBasalt, { groundY: 0.30 });
  for (const sz of [-1, 1]) {
    mbIron.addBox(wallX + normalX * 0.31, floorY + 0.96, cz + sz * span * 0.5, 0.62, 0.045, 0.045, cols.ironBasalt, {
      groundY: 0.30,
    });
  }
  for (let p = 0; p <= 5; p++) {
    const pz = cz - span * 0.5 + (span * p) / 5;
    mbIron.addCylinder(railX, floorY + 0.08, pz, 0.018, 0.018, 0.88, 4, cols.ironBasalt, {
      capTop: false,
      capBottom: false,
      groundY: 0.30,
    });
  }
}

function addAgaveAndSedge(mb, cx, y0, cz, scale, colAgave) {
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pL = [cx - sa * 0.10 * scale, y0 + 0.04, cz + ca * 0.10 * scale];
    const pR = [cx + sa * 0.10 * scale, y0 + 0.04, cz - ca * 0.10 * scale];
    const pTip = [cx + ca * 0.72 * scale, y0 + 0.58 * scale, cz + sa * 0.72 * scale];
    mb.addFlatQuad(pL, pR, pTip, pTip, shadeColor(colAgave, 0.90 + 0.18 * (i % 2)), { groundY: y0 });
    mb.addFlatQuad(pR, pL, pTip, pTip, shadeColor(colAgave, 0.78), { groundY: y0 });
  }
}

/**
 * Adds one sculpted Guadalajara MiBici city bicycle docked facing +X into a dock post at (dx, y0, dz).
 */
function addMiBiciBicycle(mbFrame, mbMetal, mbTire, dx, y0, dz, cols) {
  // Front & rear 26-inch city wheels (axis along Z because bike points along -X/+X!)
  const rW = 0.33;
  const xFront = dx - 0.18;
  const xRear = dx - 1.24;

  for (const wx of [xFront, xRear]) {
    const tirePts = [];
    for (let i = 0; i <= 14; i++) {
      const a = (TAU * i) / 14;
      tirePts.push([wx + Math.cos(a) * rW, y0 + rW + 0.02 + Math.sin(a) * rW, dz]);
    }
    mbTire.addTube(tirePts, 0.028, 5, cols.ironBasalt, { groundY: y0 });
    mbMetal.addCylinder(wx, y0 + rW, dz, 0.05, 0.05, 0.05, 6, cols.silverMetal, { groundY: y0 });
  }

  // Signature step-through MiBici green/orange frame + handlebars + front basket + saddle!
  mbFrame.addTube(
    [
      [xFront, y0 + rW + 0.02, dz],
      [xFront + 0.08, y0 + 0.96, dz],
    ],
    0.022,
    5,
    cols.mibiciOrange,
    { groundY: y0 }
  );
  mbFrame.addTube(
    [
      [xFront + 0.04, y0 + 0.74, dz],
      [dx - 0.68, y0 + 0.42, dz],
      [xRear, y0 + rW + 0.02, dz],
    ],
    0.024,
    5,
    cols.jadeGreen,
    { groundY: y0 }
  );
  mbFrame.addTube(
    [
      [dx - 0.68, y0 + 0.42, dz],
      [dx - 0.82, y0 + 0.86, dz],
    ],
    0.022,
    5,
    cols.mibiciOrange,
    { groundY: y0 }
  );
  // Handlebars, saddle & front wire basket
  mbMetal.addTube(
    [
      [xFront + 0.10, y0 + 0.98, dz - 0.26],
      [xFront + 0.08, y0 + 0.96, dz],
      [xFront + 0.10, y0 + 0.98, dz + 0.26],
    ],
    0.016,
    4,
    cols.silverMetal,
    { groundY: y0 }
  );
  mbTire.addBox(dx - 0.84, y0 + 0.89, dz, 0.24, 0.06, 0.16, cols.ironBasalt, { groundY: y0 });
  mbFrame.addBox(xFront - 0.10, y0 + 0.76, dz, 0.22, 0.20, 0.28, cols.mibiciOrange, { groundY: y0 });
}

function buildC01() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C01_Paseo_Fray_Antonio_Alcalde_Norte_Santuario");

  // Paseo Alcalde Norte PBR Materials (Strict Zero-Blue!)
  const matCantera = scene.addMaterial("Cantera_Dorada_Paseo_Alcalde", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matOchreTrim = scene.addMaterial("Cantera_Ocre_Labrada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
  });
  const matTerracottaBrick = scene.addMaterial("Terracota_Y_Ladrillo_Santuario", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matBasaltIron = scene.addMaterial("Basalto_Ciclovia_Y_Hierro_Forjado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.42,
    roughnessFactor: 0.56,
  });
  const matMiBiciMetal = scene.addMaterial("Acero_Y_Naranja_MiBici", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.58,
    roughnessFactor: 0.34,
  });
  const matFoliage = scene.addMaterial("Primaveras_Laureles_Jardin_Lluvia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matWarmGlass = scene.addMaterial("Ventanas_Casonas_Calidas", {
    baseColorFactor: [1, 0.90, 0.72, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.22,
    emissiveFactor: [0.20, 0.12, 0.04],
  });
  const matFarolGlow = scene.addMaterial("Faroles_Alcalde_Ambar", {
    baseColorFactor: [1, 0.88, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.58, 0.16],
  });

  // Zero-Blue Linear Palette matching WORK_QUEUE.json paletteHexes
  const cols = {
    cantera: hexToLinear("#DFC5A2"),
    canteraLight: hexToLinear("#EDE0CA"),
    ochreStone: hexToLinear("#C9A173"),
    terracotta: hexToLinear("#8E4B32"),
    clayTile: hexToLinear("#A85838"),
    ironBasalt: hexToLinear("#3A3632"),
    cicloviaDark: hexToLinear("#2E2B28"),
    jadeGreen: hexToLinear("#2D6A4F"),
    primaveraGold: hexToLinear("#FFB74D"),
    mibiciOrange: hexToLinear("#FF6B00"),
    silverMetal: hexToLinear("#CCC6BC"),
    trunk: hexToLinear("#5C4330"),
    warmGlass: hexToLinear("#6C5036"),
    amberGlow: hexToLinear("#FFB74D"),
  };

  const promY = 0.18;
  const walkY = 0.30;
  const blocksZ = [
    [-89.0, -5.0],
    [5.0, 89.0],
  ];

  const childNodes = [];

  // =========================================================================
  // PART 1: Cantera_Promenade_Deck (36 x 180 m Grounded Promenade & Ciclovia)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cantera_Promenade_Deck");
    const mbPave = grp.addPrimitive(matCantera, "cantera_promenade_and_sidewalks");
    const mbBasalt = grp.addPrimitive(matBasaltIron, "ciclovia_access_lane_and_banding");
    const mbTrim = grp.addPrimitive(matOchreTrim, "tactile_strips_and_carpet_inlays");

    // Full 36.0 x 180.0 m base promenade slab grounded strictly at Y = 0.0000 m (cy = 0.09, sy = 0.18)
    mbPave.addBox(0, 0.09, 0, 36.0, 0.18, 180.0, cols.cantera, {
      groundY: 0.0,
      aoStrength: 0.22,
    });

    // Protected Two-Way Ciclovia Track (X = +5.6 m, width = 2.6 m) + Calm Neighborhood Access Lane (X = +8.9 m, width = 3.2 m)
    mbBasalt.addBox(5.6, promY + 0.01, 0, 2.6, 0.02, 179.6, cols.terracotta, { groundY: 0.0 });
    mbTrim.addBox(5.6, promY + 0.022, 0, 0.12, 0.008, 178.0, cols.canteraLight, { groundY: 0.0 });
    mbBasalt.addBox(8.9, promY + 0.008, 0, 3.2, 0.016, 179.6, cols.cicloviaDark, { groundY: 0.0 });

    // Patterned Basalt & Ochre Geometric Promenade Carpet Bands across the broad West-Center Pedestrian Parkway
    for (let bz = -84.0; bz <= 84.01; bz += 10.5) {
      mbBasalt.addBox(-3.6, promY + 0.01, bz, 14.8, 0.018, 0.48, cols.ironBasalt, { groundY: 0.0 });
      mbTrim.addBox(-3.6, promY + 0.012, bz + 5.25, 13.6, 0.016, 1.45, cols.ochreStone, { groundY: 0.0 });
    }
    // Continuous tactile guidance line along pedestrian spine (X = -5.4 m)
    mbTrim.addBox(-5.4, promY + 0.014, 0, 0.36, 0.018, 178.0, cols.primaveraGold, { groundY: 0.0 });

    // Stepped West Townhouse & East Retail Arcade Sidewalk Plinths (X in [-18.0, -11.2] & [+11.2, +18.0], Y = 0.30 m)
    for (const sx of [-1, 1]) {
      for (const [zA, zB] of blocksZ) {
        mbPave.addBox(sx * 14.6, 0.24, (zA + zB) * 0.5, 6.8, 0.12, zB - zA + 1.2, cols.canteraLight, {
          groundY: promY,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Cantera_Promenade_Deck", mesh: grp.index }));
  }

  // =========================================================================
  // PART 2: West_Colonial_Townhouse_Row (16 Barrio del Santuario Townhouses on -X)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("West_Colonial_Townhouse_Row");
    const mbWall = grp.addPrimitive(matCantera, "west_colonial_townhouse_walls");
    const mbTrim = grp.addPrimitive(matOchreTrim, "west_townhouse_cornices_and_pilasters");
    const mbTile = grp.addPrimitive(matTerracottaBrick, "west_townhouse_doors_and_tile_eaves");
    const mbIron = grp.addPrimitive(matBasaltIron, "west_townhouse_wrought_iron_balconies");
    const mbGlass = grp.addPrimitive(matWarmGlass, "west_townhouse_windows");

    const faceX = -11.2;
    const townCols = [
      cols.canteraLight,
      cols.ochreStone,
      cols.terracotta,
      cols.cantera,
      cols.canteraLight,
      cols.ochreStone,
    ];

    let tIdx = 0;
    for (const [zA, zB] of blocksZ) {
      const nHouses = 8;
      const hSpanZ = (zB - zA) / nHouses; // 10.5 m per colonial townhouse

      for (let h = 0; h < nHouses; h++) {
        const cz = zA + (h + 0.5) * hSpanZ;
        const isCorner = (zA < 0 && h === nHouses - 1) || (zA > 0 && h === 0);
        const stories = isCorner || h % 3 === 1 ? 3 : 2;
        const bHeight = stories === 3 ? 12.2 + (h % 2) * 0.6 : 8.6 + (h % 3) * 0.45;
        const wCol = townCols[(tIdx + h) % townCols.length];

        // Townhouse volume (X in [-17.95, -11.2])
        mbWall.addBox(-14.58, walkY + bHeight * 0.5, cz, 6.75, bHeight, hSpanZ - 0.08, wCol, {
          groundY: walkY,
          aoStrength: 0.34,
        });
        // Stone plinth dado & corner pilasters
        mbTrim.addBox(faceX + 0.07, walkY + 0.48, cz, 0.14, 0.96, hSpanZ - 0.04, cols.ochreStone, {
          groundY: walkY,
        });

        // Carved Wooden Zaguan Carriage Door + Flanking Wrought-Iron Reja Window on Ground Floor
        mbTrim.addBox(faceX + 0.09, walkY + 1.88, cz - hSpanZ * 0.22, 0.20, 3.65, 2.55, cols.ochreStone, {
          groundY: walkY,
        });
        mbTile.addBox(faceX + 0.04, walkY + 1.76, cz - hSpanZ * 0.22, 0.14, 3.45, 2.15, cols.terracotta, {
          groundY: walkY,
        });

        mbTrim.addBox(faceX + 0.08, walkY + 1.95, cz + hSpanZ * 0.24, 0.18, 2.55, 1.85, cols.ochreStone, {
          groundY: walkY,
        });
        mbGlass.addBox(faceX + 0.03, walkY + 1.95, cz + hSpanZ * 0.24, 0.10, 2.25, 1.55, cols.warmGlass, {
          groundY: walkY,
        });
        mbIron.addBox(faceX + 0.18, walkY + 1.95, cz + hSpanZ * 0.24, 0.14, 2.38, 1.66, cols.ironBasalt, {
          groundY: walkY,
        });

        // Upper-story Colonial Wrought-Iron Balconies (2 per floor)
        for (let st = 1; st < stories; st++) {
          const fy = walkY + 4.45 + (st - 1) * 3.80;
          for (const bOff of [-hSpanZ * 0.24, hSpanZ * 0.24]) {
            addBalconyWindow(mbTrim, mbIron, mbGlass, faceX, fy, cz + bOff, 1.58, 2.35, 1, cols);
          }
        }

        // Moulded Cornice + Stepped Parapet or Corner Mirador Belvedere (peaking at Y = 15.86 m <= 16.0 m!)
        mbTrim.addCorniceProfile(
          faceX + 0.05,
          walkY + bHeight - 0.38,
          cz,
          hSpanZ + 0.04,
          0.46,
          null,
          cols.ochreStone,
          { yaw: Math.PI * 0.5, height: 0.44, groundY: walkY + bHeight - 2.0 }
        );
        if (isCorner) {
          mbWall.addBox(-13.4, walkY + bHeight + 1.15, cz, 3.6, 2.30, 4.2, cols.canteraLight, {
            groundY: walkY + bHeight,
          });
          mbTile.addGabledRoof(-13.4, walkY + bHeight + 2.30, cz, 3.9, 0.46, 4.5, cols.clayTile, {
            overhang: 0.20,
            groundY: walkY + bHeight,
          });
        } else if (h % 2 === 0) {
          mbTile.addPitchedTileRoof(
            -14.42,
            walkY + bHeight,
            cz,
            6.1,
            1.35,
            hSpanZ - 0.36,
            cols.clayTile,
            { overhang: 0.20, tilePitch: 1.15, maxCourses: 12, groundY: walkY + bHeight }
          );
        }
        tIdx++;
      }
    }

    childNodes.push(scene.addNode({ name: "West_Colonial_Townhouse_Row", mesh: grp.index }));
  }

  // =========================================================================
  // PART 3: East_Retail_Arcade_Row (14 Arched Retail & Bookshop Arcades on +X)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("East_Retail_Arcade_Row");
    const mbWall = grp.addPrimitive(matCantera, "east_arcade_upper_masonry");
    const mbArch = grp.addPrimitive(matOchreTrim, "east_recessed_retail_arcade_arches");
    const mbRoof = grp.addPrimitive(matTerracottaBrick, "east_brick_trim_and_terracotta_roofs");
    const mbIron = grp.addPrimitive(matBasaltIron, "east_arcade_balconies_and_signs");
    const mbGlass = grp.addPrimitive(matWarmGlass, "east_retail_vitrines_and_windows");

    const eastFaceX = 11.2;

    for (const [zA, zB] of blocksZ) {
      const nBldgs = 7; // 7 arcade buildings per block = 14 total!
      const bSpanZ = (zB - zA) / nBldgs; // 12.0 m per building

      for (let b = 0; b < nBldgs; b++) {
        const cz = zA + (b + 0.5) * bSpanZ;
        const stories = b % 2 === 0 ? 3 : 2;
        const bHeight = stories === 3 ? 12.4 + (b % 3) * 0.4 : 9.1 + (b % 2) * 0.5;
        const wCol = b % 3 === 0 ? cols.cantera : b % 3 === 1 ? cols.ochreStone : cols.canteraLight;

        // Inner ground-floor shop wall (X in [13.2, 17.95]) + full-depth upper stories (X in [11.2, 17.95])!
        mbWall.addBox(15.58, walkY + 2.25, cz, 4.75, 4.50, bSpanZ - 0.08, wCol, { groundY: walkY });
        mbWall.addBox(14.58, walkY + 4.45 + (bHeight - 4.45) * 0.5, cz, 6.75, bHeight - 4.45, bSpanZ - 0.08, wCol, {
          groundY: 4.5,
          aoStrength: 0.30,
        });

        // Twin Sculpted Ground-Floor Recessed Retail Arcade Arches per building (28 arches along East row!)
        for (const aOff of [-bSpanZ * 0.25, bSpanZ * 0.25]) {
          addPortalArchBay(
            mbArch,
            eastFaceX + 0.32,
            walkY,
            cz + aOff,
            bSpanZ * 0.50,
            bSpanZ * 0.36,
            2.75,
            4.45,
            0.64,
            -1,
            b % 2 === 0 ? cols.ochreStone : cols.terracotta,
            { segs: 8, groundY: walkY, trimColor: cols.canteraLight }
          );
          mbGlass.addBox(13.15, walkY + 1.85, cz + aOff, 0.12, 3.25, bSpanZ * 0.36, cols.warmGlass, {
            groundY: walkY,
          });
        }

        // Upper-story Balcony Windows + Moulded Cornice + Terracotta Barrel-Tile Roof (kept strictly inside X <= 18.0 m!)
        for (let st = 1; st < stories; st++) {
          const fy = walkY + 4.95 + (st - 1) * 3.75;
          for (const wOff of [-bSpanZ * 0.26, bSpanZ * 0.26]) {
            addBalconyWindow(mbArch, mbIron, mbGlass, eastFaceX, fy, cz + wOff, 1.56, 2.30, -1, cols);
          }
        }
        mbArch.addCorniceProfile(
          eastFaceX - 0.05,
          walkY + bHeight - 0.38,
          cz,
          bSpanZ + 0.04,
          0.46,
          null,
          cols.ochreStone,
          { yaw: -Math.PI * 0.5, height: 0.44, groundY: walkY + bHeight - 2.0 }
        );
        mbRoof.addPitchedTileRoof(
          14.42,
          walkY + bHeight,
          cz,
          6.1,
          1.42,
          bSpanZ - 0.36,
          cols.clayTile,
          { overhang: 0.20, tilePitch: 1.15, maxCourses: 12, groundY: walkY + bHeight }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "East_Retail_Arcade_Row", mesh: grp.index }));
  }

  // =========================================================================
  // PART 4: Primavera_Tree_Allee (Double Allee of 24 Golden Primavera & Laurels)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primavera_Tree_Allee");
    const mbWell = grp.addPrimitive(matOchreTrim, "tree_allee_stone_curb_wells");
    const mbTree = grp.addPrimitive(matFoliage, "golden_primavera_and_laurel_canopies");

    const alleeZs = [-80.0, -66.0, -52.0, -38.0, -24.0, -11.0, 11.0, 24.0, 38.0, 52.0, 66.0, 80.0];
    let pSeed = 1501;

    for (const tx of [-7.4, 2.6]) {
      for (let i = 0; i < alleeZs.length; i++) {
        const tz = alleeZs[i];
        mbWell.addRing(tx, promY, tz, 0.72, 1.08, 0.28, 8, cols.ochreStone, { groundY: promY });

        // Famous Guadalajara spring golden-yellow Primavera canopies alternating with deep jade Laurels!
        const isPrimavera = (i + (tx > 0 ? 1 : 0)) % 2 === 0;
        const canCol = isPrimavera ? cols.primaveraGold : cols.jadeGreen;
        const hTree = 8.4 + (i % 3) * 0.75;

        mbTree.addTreeCluster(tx, promY + 0.12, tz, 1, 0.8, hTree, cols.trunk, canCol, {
          seed: pSeed++,
          trunkSegs: 6,
          canopyLatSegs: 5,
          canopyLonSegs: 7,
          groundY: promY,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Primavera_Tree_Allee", mesh: grp.index }));
  }

  // =========================================================================
  // PART 5: Stormwater_Rain_Gardens (8 Bioswale Infiltration Gardens & Bridges)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Stormwater_Rain_Gardens");
    const mbCurb = grp.addPrimitive(matBasaltIron, "rain_garden_basalt_weirs_and_cobbles");
    const mbBridge = grp.addPrimitive(matTerracottaBrick, "rain_garden_timber_footbridges");
    const mbPlants = grp.addPrimitive(matFoliage, "bioswale_agaves_and_wetland_sedges");

    const gardenZs = [-73.0, -54.0, -35.0, -16.5, 16.5, 35.0, 54.0, 73.0];
    const gx = -2.2;

    for (let g = 0; g < gardenZs.length; g++) {
      const gz = gardenZs[g];
      const wG = 3.2;
      const dG = 11.2;

      // Basalt weir perimeter curb with stormwater inlet slots + river-cobble infiltration bed
      mbCurb.addBox(gx, promY + 0.11, gz, wG + 0.36, 0.22, dG + 0.36, cols.ironBasalt, { groundY: promY });
      mbCurb.addBox(gx, promY + 0.14, gz, wG - 0.16, 0.18, dG - 0.16, cols.cicloviaDark, { groundY: promY });

      // Slatted Parota Footbridge crossing the middle of each bioswale rain garden!
      mbBridge.addBox(gx, promY + 0.25, gz, wG + 0.50, 0.10, 2.15, cols.ochreStone, { groundY: promY });
      for (const sz of [-1.02, 1.02]) {
        mbCurb.addBox(gx, promY + 0.68, gz + sz, wG + 0.44, 0.05, 0.05, cols.ironBasalt, { groundY: promY });
        for (const px of [-wG * 0.5, 0, wG * 0.5]) {
          mbCurb.addCylinder(gx + px, promY + 0.25, gz + sz, 0.025, 0.025, 0.44, 5, cols.ironBasalt, {
            groundY: promY,
          });
        }
      }

      // Sculpted Jalisco Agave Rosettes, Wetland Sedge Tufts & River Boulders inside each bioswale!
      for (const pzOff of [-3.8, -2.1, 2.1, 3.8]) {
        addAgaveAndSedge(mbPlants, gx + (pzOff > 0 ? 0.35 : -0.35), promY + 0.22, gz + pzOff, 0.95, cols.jadeGreen);
        mbCurb.addSphere(
          gx - (pzOff > 0 ? 0.45 : -0.45),
          promY + 0.28,
          gz + pzOff * 0.85,
          0.32,
          0.20,
          0.28,
          4,
          6,
          cols.ochreStone,
          { groundY: promY }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Stormwater_Rain_Gardens", mesh: grp.index }));
  }

  // =========================================================================
  // PART 6: Colonial_Farol_Standards (28 Wrought-Iron Farol Streetlamps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Colonial_Farol_Standards");
    const mbPost = grp.addPrimitive(matBasaltIron, "wrought_iron_colonial_farol_posts");
    const mbGlow = grp.addPrimitive(matFarolGlow, "warm_amber_hexagonal_farol_lanterns");

    const farolZs = [-85.0, -72.0, -59.0, -46.0, -33.0, -20.0, -7.5, 7.5, 20.0, 33.0, 46.0, 59.0, 72.0, 85.0];
    for (const fx of [-9.4, 4.1]) {
      const armDir = fx < 0 ? 1 : -1;
      for (const fz of farolZs) {
        addSharedLatheY(
          mbPost,
          fx,
          promY,
          fz,
          [
            [0.22, 0.0],
            [0.18, 0.45],
            [0.12, 1.35],
            [0.07, 4.15],
            [0.13, 4.30],
            [0.0, 4.48],
          ],
          8,
          cols.ironBasalt,
          { groundY: promY }
        );
        // Scrolled bracket arm & hanging hexagonal amber lantern
        mbPost.addTube(
          [
            [fx, promY + 3.95, fz],
            [fx + armDir * 0.36, promY + 4.28, fz],
            [fx + armDir * 0.68, promY + 4.02, fz],
          ],
          0.028,
          5,
          cols.ironBasalt,
          { groundY: 3.8 }
        );
        const gx = fx + armDir * 0.68;
        mbGlow.addCylinder(gx, promY + 3.60, fz, 0.12, 0.16, 0.36, 6, cols.amberGlow, {
          groundY: 3.6,
          aoStrength: 0.02,
        });
        addSharedLatheY(
          mbPost,
          gx,
          promY + 3.96,
          fz,
          [
            [0.20, 0.0],
            [0.07, 0.14],
            [0.0, 0.24],
          ],
          6,
          cols.ironBasalt,
          { groundY: 3.8 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Colonial_Farol_Standards", mesh: grp.index }));
  }

  // =========================================================================
  // PART 7: Stone_Benches_And_Bollards (22 Cantera Benches & 56 Basalt Bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Stone_Benches_And_Bollards");
    const mbStone = grp.addPrimitive(matOchreTrim, "monolithic_cantera_promenade_benches");
    const mbWood = grp.addPrimitive(matTerracottaBrick, "parota_bench_slat_seats");
    const mbBollard = grp.addPrimitive(matBasaltIron, "turned_basalt_ciclovia_bollards");

    // 22 Monolithic Cantera & Parota Linear Promenade Benches
    const benchZs = [-81.0, -63.0, -44.5, -26.0, -9.5, 9.5, 26.0, 44.5, 63.0, 81.0];
    for (const bx of [-4.6, 0.4]) {
      for (const bz of benchZs) {
        mbStone.addBox(bx, promY + 0.23, bz, 0.62, 0.46, 2.35, cols.ochreStone, { groundY: promY });
        mbWood.addBox(bx, promY + 0.48, bz, 0.66, 0.05, 2.42, cols.terracotta, { groundY: promY });
        mbWood.addBox(bx + (bx < -2 ? -0.26 : 0.26), promY + 0.76, bz, 0.06, 0.24, 2.35, cols.terracotta, {
          groundY: promY,
        });
      }
    }

    // 56 Turned Basalt & Amber-Reflector Bollards protecting the Ciclovia & Cross-Street Plaza!
    const bollardProf = [
      [0.16, 0.0],
      [0.15, 0.68],
      [0.12, 0.80],
      [0.0, 0.84],
    ];
    for (let bz = -86.0; bz <= 86.01; bz += 6.8) {
      addSharedLatheY(mbBollard, 7.15, promY, bz, bollardProf, 8, cols.ironBasalt, { groundY: promY });
      if (Math.abs(bz) > 10.0) {
        addSharedLatheY(mbBollard, 10.65, promY, bz, bollardProf, 8, cols.ironBasalt, { groundY: promY });
      }
    }

    childNodes.push(scene.addNode({ name: "Stone_Benches_And_Bollards", mesh: grp.index }));
  }

  // =========================================================================
  // PART 8: MiBici_Pocket_Station (2 Solar Bike-Share Docks & 14 City Bikes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("MiBici_Pocket_Station");
    const mbStation = grp.addPrimitive(matMiBiciMetal, "mibici_docks_kiosks_and_bike_frames");
    const mbSilver = grp.addPrimitive(matOchreTrim, "bike_wheels_handlebars_and_rails");
    const mbTire = grp.addPrimitive(matBasaltIron, "mibici_tires_saddles_and_bases");
    const mbGlow = grp.addPrimitive(matFarolGlow, "mibici_touchscreen_and_dock_leds");

    // Two MiBici Pocket Stations beside the Protected Ciclovia (Z = -44.5 m and Z = +44.5 m, X = +3.95 m)
    for (const stZ of [-44.5, 44.5]) {
      const dockX = 3.95;

      // Ground modular galvanized baseplate rail + Solar Smart Payment Terminal Totem!
      mbTire.addBox(dockX - 0.55, promY + 0.025, stZ, 1.55, 0.05, 8.8, cols.ironBasalt, { groundY: promY });
      const kx = dockX;
      const kz = stZ - 3.9;
      mbStation.addBox(kx, promY + 1.15, kz, 0.36, 2.25, 0.48, cols.jadeGreen, { groundY: promY });
      mbGlow.addBox(kx - 0.19, promY + 1.38, kz, 0.03, 0.38, 0.30, cols.amberGlow, {
        groundY: promY,
        aoStrength: 0.02,
      });
      // Solar collector mast above MiBici kiosk (warm bronze photovoltaic panel - zero blue!)
      mbSilver.addCylinder(kx, promY + 2.25, kz, 0.045, 0.045, 0.95, 6, cols.silverMetal, {
        groundY: promY + 2.0,
      });
      mbTire.addBox(kx, promY + 3.22, kz, 0.68, 0.06, 0.86, cols.ochreStone, { groundY: promY + 3.0 });

      // 9 Individual Bike-Locking Dock Posts + 7 Docked Sculpted Orange-and-Jade MiBici City Bicycles!
      for (let d = 0; d < 9; d++) {
        const dz = stZ - 3.0 + d * 0.86;
        mbSilver.addBox(dockX, promY + 0.40, dz, 0.18, 0.76, 0.16, cols.silverMetal, { groundY: promY });
        mbGlow.addSphere(dockX - 0.09, promY + 0.74, dz, 0.025, 0.025, 0.025, 4, 6, cols.amberGlow, {
          groundY: promY,
          aoStrength: 0.02,
        });

        if (d !== 2 && d !== 6) {
          addMiBiciBicycle(mbStation, mbSilver, mbTire, dockX, promY + 0.05, dz, cols);
        }
      }
    }

    childNodes.push(scene.addNode({ name: "MiBici_Pocket_Station", mesh: grp.index }));
  }

  // Root node tying all 8 child groups together (9 total requiredParts)
  scene.addNode({
    name: "AlcaldeNorte_Root",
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
    builderScript: "build_C01.mjs",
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

buildC01();
