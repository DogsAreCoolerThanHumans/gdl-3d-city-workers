#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C12 - Av. Mexico Corredor de Jacarandas y Glorietas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Urban & architectural fidelity (Av. Mexico, Ladron de Guevara / Monraz, Guadalajara):
 *   - 38 x 16 x 180 m tree-vaulted gastronomic boulevard grounded strictly at Y = 0.000 m
 *   - Twin asphalt carriageways curving subtly around a central sculpted cantera mini-glorieta,
 *     herringbone brick raised crosswalks, cobble gutters & wide travertine sidewalks
 *   - Lush 7.2 m wide central park median (camellon) with serpentine promenade, floral borders,
 *     fallen jacaranda blossom carpets & tiered circular glorieta fountain
 *   - Vaulted spring tunnel of 28 arching Jacaranda trees with gnarled boughs & violet/lavender canopies
 *   - 14 Tapatio Regionalist villas & artisanal sourdough bakeries on North row (terracotta eaves, celosias)
 *   - 14 Guadalajara Mid-Century Modern residences & design restaurants on South row (brise-soleil, slabs)
 *   - 20 carved limestone median benches, 26 warm amber globe park lamps & 12 timber sidewalk dining decks
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD_ID = "C12";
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

function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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

/**
 * Sculpted mature Guadalajara Jacaranda tree whose primary boughs lean gracefully toward `archBiasX`
 * to weave an overhead violet-lavender blossom tunnel across the avenue!
 * Clamps all canopy spheres inside [-maxAbsX, +maxAbsX] x [-maxAbsZ, +maxAbsZ].
 */
function addArchingJacaranda(mbTrunk, mbBlossom, tx, y0, tz, height, archBiasX, cols, seed, bounds) {
  const rng = makeRng(seed);
  const trunkH = height * (0.34 + 0.06 * rng());
  const rBot = clamp(height * 0.042, 0.20, 0.48);
  const rTop = rBot * 0.56;

  // Leaning gnarled trunk
  const leanX = archBiasX * (0.55 + 0.35 * rng());
  const leanZ = (rng() - 0.5) * 0.6;
  const forkPt = [tx + leanX, y0 + trunkH, tz + leanZ];
  mbTrunk.addTube(
    [
      [tx, y0, tz],
      [tx + leanX * 0.45, y0 + trunkH * 0.5, tz + leanZ * 0.45],
      forkPt,
    ],
    rBot * 0.78,
    7,
    shadeColor(cols.bark, 0.92 + 0.16 * rng()),
    { groundY: y0, aoStrength: 0.34 }
  );

  // 5 spreading boughs arching overhead + layered violet, orchid & spring-green blossom clouds
  const boughCount = 5;
  for (let b = 0; b < boughCount; b++) {
    const ba = (TAU * b) / boughCount + rng() * 0.45;
    // Bias boughs strongly across the roadway to form the tunnel vault
    const dirX = Math.cos(ba) * 0.85 + archBiasX * 0.55;
    const dirZ = Math.sin(ba);
    const reach = height * (0.28 + 0.10 * rng());

    const endX = clamp(forkPt[0] + dirX * reach, -bounds.maxX + 2.4, bounds.maxX - 2.4);
    const endZ = clamp(forkPt[2] + dirZ * reach, -bounds.maxZ + 2.4, bounds.maxZ - 2.4);
    const midY = forkPt[1] + height * (0.22 + 0.08 * rng());
    const endY = forkPt[1] + height * (0.34 + 0.14 * rng());
    const midX = (forkPt[0] + endX) * 0.5;
    const midZ = (forkPt[2] + endZ) * 0.5;

    mbTrunk.addTube(
      [forkPt, [midX, midY, midZ], [endX, endY, endZ]],
      rTop * 0.50,
      5,
      cols.bark,
      { groundY: y0 }
    );

    const rx = clamp(2.05 + 0.75 * rng(), 1.6, 2.7);
    const ry = rx * (0.56 + 0.14 * rng());
    const rz = clamp(2.05 + 0.75 * rng(), 1.6, 2.7);
    const cxC = clamp(endX, -bounds.maxX + rx + 0.05, bounds.maxX - rx - 0.05);
    const czC = clamp(endZ, -bounds.maxZ + rz + 0.05, bounds.maxZ - rz - 0.05);

    const bCol = b % 4 === 3
      ? cols.foliageGreen
      : b % 2 === 0
        ? cols.jacarandaDeep
        : cols.jacarandaLight;

    mbBlossom.addSphere(
      cxC,
      endY + ry * 0.25,
      czC,
      rx,
      ry,
      rz,
      5,
      7,
      shadeColor(bCol, 0.88 + 0.22 * rng()),
      { groundY: y0 + 2.0, aoStrength: 0.20 }
    );
  }

  // High overarching crown blossom cloud
  const cRx = 2.45;
  const cRy = 1.45;
  const cRz = 2.45;
  const crownX = clamp(forkPt[0] + archBiasX * 0.9, -bounds.maxX + cRx + 0.1, bounds.maxX - cRx - 0.1);
  const crownZ = clamp(forkPt[2], -bounds.maxZ + cRz + 0.1, bounds.maxZ - cRz - 0.1);
  mbBlossom.addSphere(
    crownX,
    y0 + height - cRy * 0.65,
    crownZ,
    cRx,
    cRy,
    cRz,
    5,
    7,
    shadeColor(cols.jacarandaLight, 1.04),
    { groundY: y0 + 3.0, aoStrength: 0.16 }
  );
}

/**
 * Adds a breezy outdoor wooden bakery/restaurant sidewalk dining deck with tables, chairs & parasols.
 */
function addSidewalkDiningDeck(mbWood, mbIron, mbCloth, cx, y0, cz, lenZ, cols, seed) {
  const wX = 2.45;
  // Slatted hardwood parklet deck + wrought-iron planter railing perimeter
  mbWood.addBox(cx, y0 + 0.07, cz, wX, 0.14, lenZ, cols.teakWood, { groundY: y0 });
  for (const sz of [-1, 1]) {
    mbWood.addBox(cx, y0 + 0.38, cz + sz * (lenZ * 0.5 - 0.18), wX, 0.48, 0.34, cols.limestone, {
      groundY: y0,
    });
    mbCloth.addBox(cx, y0 + 0.68, cz + sz * (lenZ * 0.5 - 0.18), wX - 0.18, 0.18, 0.22, cols.foliageGreen, {
      groundY: y0,
    });
  }
  const roadEdgeX = cx + (cx < 0 ? wX * 0.48 : -wX * 0.48);
  mbIron.addBox(roadEdgeX, y0 + 0.86, cz, 0.05, 0.05, lenZ - 0.5, cols.darkIron, { groundY: y0 });
  for (let p = -2; p <= 2; p++) {
    mbIron.addCylinder(roadEdgeX, y0 + 0.14, cz + p * (lenZ * 0.18), 0.024, 0.024, 0.72, 4, cols.darkIron, {
      groundY: y0,
    });
  }

  // 3 Bistro tables, 6 café chairs & 2 linen market parasols per dining deck
  const nTables = 3;
  for (let t = 0; t < nTables; t++) {
    const tz = cz - lenZ * 0.28 + t * (lenZ * 0.28);
    // Pedestal bistro table
    mbIron.addCylinder(cx, y0 + 0.14, tz, 0.22, 0.06, 0.06, 8, cols.darkIron, { groundY: y0 });
    mbIron.addCylinder(cx, y0 + 0.20, tz, 0.038, 0.038, 0.54, 6, cols.darkIron, { groundY: y0 });
    mbWood.addCylinder(cx, y0 + 0.74, tz, 0.44, 0.44, 0.04, 10, cols.limestoneLight, { groundY: y0 });

    // Pair of bistro chairs facing across each table
    for (const cs of [-0.54, 0.54]) {
      const chZ = tz + cs;
      mbWood.addBox(cx, y0 + 0.46, chZ, 0.38, 0.04, 0.38, cols.amberBronze, { groundY: y0 });
      mbWood.addBox(cx, y0 + 0.70, chZ + Math.sign(cs) * 0.17, 0.38, 0.42, 0.04, cols.amberBronze, {
        groundY: y0,
      });
      for (const lx of [-0.15, 0.15]) {
        for (const lz of [-0.15, 0.15]) {
          mbIron.addCylinder(cx + lx, y0 + 0.14, chZ + lz, 0.014, 0.014, 0.32, 4, cols.darkIron, {
            groundY: y0,
          });
        }
      }
    }

    // Linen parasol over outer two tables
    if (t !== 1) {
      mbIron.addCylinder(cx, y0 + 0.78, tz, 0.025, 0.024, 1.72, 5, cols.darkIron, { groundY: y0 });
      addSharedLatheY(
        mbCloth,
        cx,
        y0 + 2.22,
        tz,
        [
          [1.18, 0.0],
          [1.12, 0.08],
          [0.58, 0.28],
          [0.0, 0.38],
        ],
        8,
        (seed + t) % 2 === 0 ? cols.limestoneLight : cols.terracotta,
        { groundY: y0 + 1.5, aoStrength: 0.14 }
      );
    }
  }
}

function buildC12() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C12_Av_Mexico_Corredor_Jacarandas_Glorietas");

  // Authentic Av. Mexico PBR Materials (Warm Zero-Blue OLED compliant!)
  const matAsphaltBrick = scene.addMaterial("Asfalto_Y_Cruces_Ladrillo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matLimestone = scene.addMaterial("Cantera_Caliza_Camellon", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matVillaStucco = scene.addMaterial("Estuco_Regionalista_Tapatio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matTerracottaWood = scene.addMaterial("Teja_Barro_Y_Madera_Panaderia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
  });
  const matDarkBronzeIron = scene.addMaterial("Hierro_Y_Bronce_Modernista", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.68,
    roughnessFactor: 0.40,
  });
  const matJacarandaBlossom = scene.addMaterial("Flor_Jacaranda_Y_Jardin", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matWarmGlass = scene.addMaterial("Vitrinas_Panaderia_Calidas", {
    baseColorFactor: [1, 0.90, 0.72, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.22,
    emissiveFactor: [0.22, 0.13, 0.04],
  });
  const matGlobeGlow = scene.addMaterial("Globos_Luz_Ambar_AvMexico", {
    baseColorFactor: [1, 0.90, 0.66, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.60, 0.18],
  });

  // Linear Color Palette matching WORK_QUEUE.json paletteHexes
  const cols = {
    jacarandaDeep: hexToLinear("#8B5E99"),
    jacarandaLight: hexToLinear("#A878B4"),
    limestone: hexToLinear("#DFC5A2"),
    limestoneLight: hexToLinear("#EFE0C8"),
    bark: hexToLinear("#6D533E"),
    teakWood: hexToLinear("#7E583A"),
    foliageGreen: hexToLinear("#3D6E39"),
    lawnGreen: hexToLinear("#356132"),
    amberBronze: hexToLinear("#D8914E"),
    terracotta: hexToLinear("#C45B33"),
    brickCrosswalk: hexToLinear("#A84B2B"),
    asphalt: hexToLinear("#34302D"),
    cobbleGutter: hexToLinear("#5E554C"),
    darkIron: hexToLinear("#2E2A27"),
    midCenturyConcrete: hexToLinear("#D6C7B2"),
    midCenturyCharcoal: hexToLinear("#49433E"),
    warmWindow: hexToLinear("#7A5A3A"),
    globeAmber: hexToLinear("#FFB74D"),
  };

  const bounds = { maxX: 19.0, maxZ: 90.0 };
  const swY = 0.22;

  const childNodes = [];

  // =========================================================================
  // PART 1: Boulevard_Paving_And_Crosswalks (38.0 x 180.0 m grounded at Y = 0.0000 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Boulevard_Paving_And_Crosswalks");
    const mbRoad = grp.addPrimitive(matAsphaltBrick, "boulevard_asphalt_and_brick_crosswalks");
    const mbWalk = grp.addPrimitive(matLimestone, "sidewalks_curbs_and_glorieta_apron");

    // Full 38.0 x 180.0 m grounded avenue base slab (cy = 0.06, sy = 0.12 -> minY = 0.0000 m exact!)
    mbRoad.addBox(0, 0.06, 0, 38.0, 0.12, 180.0, cols.asphalt, {
      groundY: 0.0,
      aoStrength: 0.22,
    });

    // Circular cobble & brick roundabout carriageway apron encircling the central Z = 0 mini-glorieta!
    mbWalk.addRing(0, 0.12, 0, 6.2, 11.4, 0.025, 40, cols.cobbleGutter, { groundY: 0.0 });
    mbRoad.addRing(0, 0.125, 0, 6.0, 6.45, 0.03, 40, cols.brickCrosswalk, { groundY: 0.0 });

    // Raised Herringbone Red-Brick Table Crosswalks (Pasos Peatonales de Ladrillo) at 6 stations!
    for (const cz of [-82.5, -42.0, -13.5, 13.5, 42.0, 82.5]) {
      for (const sx of [-1, 1]) {
        const laneMidX = sx * 6.4; // spans X = 3.6 .. 9.2 m
        mbRoad.addBox(laneMidX, 0.14, cz, 5.5, 0.045, 3.6, cols.brickCrosswalk, { groundY: 0.0 });
        mbWalk.addBox(laneMidX, 0.145, cz - 1.75, 5.5, 0.04, 0.22, cols.limestone, { groundY: 0.0 });
        mbWalk.addBox(laneMidX, 0.145, cz + 1.75, 5.5, 0.04, 0.22, cols.limestone, { groundY: 0.0 });
      }
    }

    // Cobble gutter strips & subtle amber lane dashes along Northbound (-X) & Southbound (+X) roadways
    for (const sx of [-1, 1]) {
      mbWalk.addBox(sx * 9.0, 0.124, 0, 0.55, 0.014, 179.6, cols.cobbleGutter, { groundY: 0.0 });
      for (let z = -76.0; z <= 76.0; z += 6.5) {
        if (Math.abs(z) < 15.0 || Math.abs(Math.abs(z) - 42.0) < 3.0) continue;
        mbWalk.addBox(sx * 6.4, 0.126, z, 0.14, 0.010, 2.8, cols.limestone, { groundY: 0.0 });
      }

      // Continuous North (-X: -19.0..-9.2) & South (+X: +9.2..+19.0) Travertine/Limestone Sidewalks (Y = 0.22 m)
      // Gently curved indentation around the central Z = 0 glorieta!
      mbWalk.addBox(sx * 14.1, 0.17, -49.5, 9.8, 0.10, 81.0, cols.limestone, { groundY: 0.10 });
      mbWalk.addBox(sx * 14.1, 0.17, 49.5, 9.8, 0.10, 81.0, cols.limestone, { groundY: 0.10 });
      mbWalk.addBox(sx * 15.2, 0.17, 0.0, 7.6, 0.10, 18.2, cols.limestone, { groundY: 0.10 });
      // Moulded sidewalk curb stones
      mbWalk.addBox(sx * 9.34, 0.175, -49.5, 0.28, 0.11, 81.0, cols.limestoneLight, { groundY: 0.10 });
      mbWalk.addBox(sx * 9.34, 0.175, 49.5, 0.28, 0.11, 81.0, cols.limestoneLight, { groundY: 0.10 });
    }

    childNodes.push(scene.addNode({ name: "Boulevard_Paving_And_Crosswalks", mesh: grp.index }));
  }

  // =========================================================================
  // PART 2: Wide_Green_Park_Median (Camellon de Av. Mexico & Central Mini-Glorieta)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wide_Green_Park_Median");
    const mbStone = grp.addPrimitive(matLimestone, "median_curbs_walkway_and_glorieta_fountain");
    const mbLawn = grp.addPrimitive(matJacarandaBlossom, "median_grass_hedges_and_petal_carpets");
    const mbBronze = grp.addPrimitive(matDarkBronzeIron, "glorieta_sculptural_obelisk_and_spouts");

    // West & East Camellon Park Arms (Z in [-86.0, -11.6] and [+11.6, +86.0], widthX = 7.0 m, X in [-3.5, +3.5])
    for (const zSign of [-1, 1]) {
      const zMid = zSign * 48.8;
      const armLen = 74.4;

      // Beveled limestone median curb frame + lush green park lawn + central quarry-stone strolling promenade
      mbStone.addBox(0, 0.19, zMid, 7.0, 0.14, armLen, cols.limestone, { groundY: 0.12 });
      mbLawn.addBox(-2.05, 0.27, zMid, 2.35, 0.04, armLen - 0.8, cols.lawnGreen, { groundY: 0.20 });
      mbLawn.addBox(2.05, 0.27, zMid, 2.35, 0.04, armLen - 0.8, cols.lawnGreen, { groundY: 0.20 });
      mbStone.addBox(0, 0.272, zMid, 1.78, 0.045, armLen - 0.4, cols.limestoneLight, { groundY: 0.20 });

      // Rounded semicircular median bullnoses at outer ends & glorieta approaches
      for (const endZ of [zSign * 11.7, zSign * 86.0]) {
        mbStone.addCylinder(0, 0.12, endZ, 3.5, 3.45, 0.15, 18, cols.limestone, { groundY: 0.12 });
        mbLawn.addCylinder(0, 0.27, endZ, 3.1, 3.05, 0.03, 18, cols.lawnGreen, { groundY: 0.20 });
      }

      // Fallen spring violet-lavender Jacaranda petal carpets & manicured rosemary/agave shrub mounds!
      for (let pz = 16.0; pz <= 83.0; pz += 9.5) {
        const side = (Math.round(pz) % 2 === 0 ? 1 : -1) * 2.05;
        mbLawn.addCylinder(side, 0.285, zSign * pz, 1.05, 1.05, 0.015, 10, cols.jacarandaLight, {
          groundY: 0.26,
        });
        mbLawn.addSphere(-side, 0.44, zSign * pz, 0.62, 0.34, 0.95, 4, 6, cols.foliageGreen, {
          groundY: 0.26,
        });
      }
    }

    // CENTRAL SCULPTED CANTERA MINI-GLORIETA & TIERED FOUNTAIN AT (0, 0)!
    mbStone.addCylinder(0, 0.12, 0, 6.05, 5.95, 0.22, 32, cols.limestone, { groundY: 0.12 });
    mbLawn.addRing(0, 0.34, 0, 4.15, 5.65, 0.06, 32, cols.lawnGreen, { groundY: 0.30 });
    mbLawn.addRing(0, 0.39, 0, 4.50, 5.25, 0.02, 24, cols.jacarandaDeep, { groundY: 0.34 });

    // Octagonal Cantera Fountain Basin + 2-Tier Sculpted Tapatio Water Bowl + Bronze Obelisk Finial (Y = 0.34 -> 5.85 m)
    mbStone.addRing(0, 0.34, 0, 2.85, 3.45, 0.64, 16, cols.limestoneLight, { groundY: 0.34 });
    mbBronze.addCylinder(0, 0.34, 0, 2.88, 2.88, 0.48, 16, cols.midCenturyCharcoal, { groundY: 0.34 });
    addSharedLatheY(
      mbStone,
      0,
      0.80,
      0,
      [
        [0.92, 0.0],
        [0.64, 0.55],
        [1.75, 0.92],
        [1.82, 1.08],
        [0.48, 1.08],
        [0.42, 1.85],
        [1.12, 2.15],
        [1.16, 2.28],
        [0.32, 2.28],
        [0.30, 3.15],
        [0.0, 3.20],
      ],
      16,
      cols.limestoneLight,
      { groundY: 0.80 }
    );
    // Abstract Modernist Guadalajara Bronze Monument Spire rising from fountain center to Y = 6.20 m
    addSharedLatheY(
      mbBronze,
      0,
      3.95,
      0,
      [
        [0.36, 0.0],
        [0.52, 0.65],
        [0.24, 1.45],
        [0.38, 1.95],
        [0.04, 2.45],
        [0.0, 2.50],
      ],
      8,
      cols.amberBronze,
      { groundY: 3.9 }
    );

    childNodes.push(scene.addNode({ name: "Wide_Green_Park_Median", mesh: grp.index }));
  }

  // =========================================================================
  // PART 3: Jacaranda_Tunnel_Canopy (28 Arching Mature Blooming Jacarandas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Jacaranda_Tunnel_Canopy");
    const mbTrunk = grp.addPrimitive(matTerracottaWood, "jacaranda_arching_trunks_and_boughs");
    const mbBlossom = grp.addPrimitive(matJacarandaBlossom, "jacaranda_violet_blossom_vault");

    // 14 Central Median Jacarandas arching outward left & right over both carriageways!
    const medianTreeZs = [-81.0, -69.0, -57.0, -45.0, -33.0, -21.0, -14.5, 14.5, 21.0, 33.0, 45.0, 57.0, 69.0, 81.0];
    let jSeed = 700;
    for (let i = 0; i < medianTreeZs.length; i++) {
      const tz = medianTreeZs[i];
      const sideSign = i % 2 === 0 ? -1 : 1;
      const tx = sideSign * 1.95;
      const h = 11.4 + (i % 3) * 0.95;
      // Arch outward toward the opposite sidewalk to form a full-width floral vault!
      addArchingJacaranda(mbTrunk, mbBlossom, tx, 0.28, tz, h, sideSign * 1.25, cols, jSeed++, bounds);
    }

    // 14 Sidewalk Curb Jacarandas arching INWARD toward the median so boughs interlock overhead!
    const curbTreeZs = [-75.0, -51.0, -27.0, -4.5, 27.0, 51.0, 75.0];
    for (const sx of [-1, 1]) {
      for (let i = 0; i < curbTreeZs.length; i++) {
        const tz = curbTreeZs[i];
        const tx = sx * (Math.abs(tz) < 10 ? 11.9 : 10.1);
        const h = 10.8 + ((i + (sx > 0 ? 1 : 0)) % 3) * 0.85;
        addArchingJacaranda(mbTrunk, mbBlossom, tx, swY, tz, h, -sx * 1.35, cols, jSeed++, bounds);
      }
    }

    childNodes.push(scene.addNode({ name: "Jacaranda_Tunnel_Canopy", mesh: grp.index }));
  }

  // =========================================================================
  // PART 4: North_Bakery_And_Villa_Row (14 Tapatio Regionalist Villas & Bakeries on -X)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Bakery_And_Villa_Row");
    const mbVilla = grp.addPrimitive(matVillaStucco, "regionalist_villa_and_bakery_walls");
    const mbTileWood = grp.addPrimitive(matTerracottaWood, "terracotta_roofs_pergolas_doors");
    const mbStone = grp.addPrimitive(matLimestone, "cantera_arches_celosias_chimneys");
    const mbIron = grp.addPrimitive(matDarkBronzeIron, "wrought_iron_balconies_and_bakery_signs");
    const mbGlass = grp.addPrimitive(matWarmGlass, "warm_bakery_and_bistro_windows");

    const nVillas = 14;
    const zStart = -89.2;
    const zEnd = 89.2;
    const spanZ = (zEnd - zStart) / nVillas; // ~12.74 m per villa
    const villaCols = [
      cols.limestoneLight,
      cols.terracotta,
      cols.limestone,
      cols.amberBronze,
      cols.limestoneLight,
      cols.midCenturyConcrete,
      cols.terracotta,
    ];

    for (let v = 0; v < nVillas; v++) {
      const cz = zStart + (v + 0.5) * spanZ;
      const faceX = Math.abs(cz) < 10.0 ? -13.8 : -13.0;
      const depthX = 18.92 - Math.abs(faceX);
      const midX = -18.92 + depthX * 0.5;
      const stories = v % 3 === 1 ? 3 : 2;
      const hVilla = stories === 3 ? 11.6 + (v % 2) * 0.8 : 8.4 + (v % 3) * 0.5;
      const wCol = villaCols[v % villaCols.length];

      // Monolithic regionalist lime-plaster villa massing
      mbVilla.addBox(midX, swY + hVilla * 0.5, cz, depthX, hVilla, spanZ - 0.14, wCol, {
        groundY: swY,
        aoStrength: 0.34,
      });

      // Ground-floor artisanal Sourdough Bakery / Roastery arched timber portals & warm glowing vitrines
      for (const offZ of [-spanZ * 0.24, spanZ * 0.24]) {
        const bz = cz + offZ;
        mbStone.addArch(faceX + 0.14, swY, bz, 3.35, 3.55, 0.32, 0.42, 10, cols.limestone, {
          yaw: Math.PI * 0.5,
          keystone: true,
          groundY: swY,
        });
        mbGlass.addBox(faceX + 0.04, swY + 1.65, bz, 0.12, 3.10, 2.55, cols.warmWindow, {
          groundY: swY,
        });
        mbTileWood.addBox(faceX + 0.10, swY + 1.65, bz, 0.08, 3.10, 0.10, cols.teakWood, {
          groundY: swY,
        });
      }

      // Timber beam pergola / terracotta tile awning overhanging the bakery terrace (Y = 3.85 m)
      mbTileWood.addPitchedTileRoof(
        faceX + 0.65,
        swY + 3.72,
        cz,
        1.45,
        0.48,
        spanZ - 0.4,
        cols.terracotta,
        {
          singleSlope: true,
          overhang: 0.16,
          tilePitch: 1.05,
          maxCourses: 12,
          groundY: swY + 3.5,
        }
      );
      // Hanging wrought-iron artisanal bakery croissant/pretzel medallion sign
      mbIron.addBox(faceX + 0.85, swY + 3.45, cz, 1.35, 0.05, 0.05, cols.darkIron, { groundY: swY + 3.0 });
      mbIron.addRing(faceX + 1.15, swY + 2.95, cz, 0.18, 0.28, 0.06, 10, cols.amberBronze, {
        groundY: swY + 2.8,
      });

      // Upper-story Regionalist details: Diaz Morales / Barragan pierced clay celosia lattice screen + recessed loggia!
      const upperY = swY + 4.85;
      mbStone.addBox(faceX + 0.12, upperY + 1.25, cz - spanZ * 0.24, 0.22, 2.25, 3.2, cols.terracotta, {
        groundY: upperY,
      });
      // Geometric celosia lattice grid bars
      for (let gx = -1.2; gx <= 1.21; gx += 0.6) {
        mbStone.addBox(faceX + 0.24, upperY + 1.25, cz - spanZ * 0.24 + gx, 0.08, 2.15, 0.10, cols.limestoneLight, {
          groundY: upperY,
        });
      }
      // Second upper French window with wrought-iron Juliette balcony
      mbGlass.addBox(faceX + 0.05, upperY + 1.20, cz + spanZ * 0.24, 0.12, 2.20, 2.10, cols.warmWindow, {
        groundY: upperY,
      });
      mbStone.addBox(faceX + 0.34, upperY + 0.04, cz + spanZ * 0.24, 0.68, 0.16, 2.65, cols.limestone, {
        groundY: upperY,
      });
      mbIron.addBox(faceX + 0.62, upperY + 0.98, cz + spanZ * 0.24, 0.05, 0.05, 2.55, cols.darkIron, {
        groundY: upperY,
      });
      for (let p = -4; p <= 4; p++) {
        mbIron.addCylinder(
          faceX + 0.62,
          upperY + 0.12,
          cz + spanZ * 0.24 + p * 0.28,
          0.018,
          0.018,
          0.86,
          4,
          cols.darkIron,
          { groundY: upperY }
        );
      }

      // Pitched Guadalajara Terracotta Barrel-Tile Villa Roof + Tall Sculpted Bakery Brick Oven Chimney Tower!
      mbTileWood.addPitchedTileRoof(
        midX + 0.18,
        swY + hVilla,
        cz,
        depthX - 0.35,
        1.55,
        spanZ - 0.36,
        cols.terracotta,
        {
          overhang: 0.22,
          tilePitch: 1.05,
          maxCourses: 12,
          groundY: swY + hVilla,
        }
      );
      if (v % 2 === 1) {
        const chimTopH = stories === 3 ? 2.15 : 2.65; // peaks around Y = 15.80 m (matches heightY = 16 m!)
        mbStone.addBox(
          midX + 1.1,
          swY + hVilla + chimTopH * 0.5,
          cz + spanZ * 0.30,
          0.95,
          chimTopH,
          0.95,
          cols.limestone,
          { groundY: swY + hVilla }
        );
        mbTileWood.addGabledRoof(
          midX + 1.1,
          swY + hVilla + chimTopH,
          cz + spanZ * 0.30,
          1.15,
          0.34,
          1.15,
          cols.terracotta,
          { overhang: 0.14, groundY: swY + hVilla + 1.5 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "North_Bakery_And_Villa_Row", mesh: grp.index }));
  }

  // =========================================================================
  // PART 5: South_MidCentury_Facade_Row (14 GDL Mid-Century Modern Buildings on +X)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_MidCentury_Facade_Row");
    const mbMod = grp.addPrimitive(matVillaStucco, "midcentury_concrete_and_brick_volumes");
    const mbStone = grp.addPrimitive(matLimestone, "midcentury_travertine_slabs_and_fins");
    const mbWood = grp.addPrimitive(matTerracottaWood, "midcentury_teak_soffits_and_pergolas");
    const mbMetal = grp.addPrimitive(matDarkBronzeIron, "midcentury_steel_mullions_and_rails");
    const mbGlass = grp.addPrimitive(matWarmGlass, "midcentury_ribbon_and_gallery_glazing");

    const nMod = 14;
    const zStart = -89.2;
    const zEnd = 89.2;
    const spanZ = (zEnd - zStart) / nMod;

    for (let m = 0; m < nMod; m++) {
      const cz = zStart + (m + 0.5) * spanZ;
      const faceX = Math.abs(cz) < 10.0 ? 13.8 : 13.0;
      const depthX = 18.92 - faceX;
      const midX = 18.92 - depthX * 0.5;
      const floors = m % 4 === 2 ? 4 : m % 2 === 0 ? 3 : 2;
      const hBldg = floors === 4 ? 14.8 : floors === 3 ? 11.4 : 8.5;
      const bodyCol = m % 3 === 0
        ? cols.midCenturyConcrete
        : m % 3 === 1
          ? cols.limestoneLight
          : cols.midCenturyCharcoal;

      // Clean Movimiento Moderno Tapatio architectural massing
      mbMod.addBox(midX, swY + hBldg * 0.5, cz, depthX, hBldg, spanZ - 0.18, bodyCol, {
        groundY: swY,
        aoStrength: 0.32,
      });

      // Ground-floor cantilevered concrete slab eyebrow + warm design-restaurant / gallery glass wall
      mbStone.addBox(faceX - 0.65, swY + 3.85, cz, 1.55, 0.24, spanZ - 0.20, cols.limestoneLight, {
        groundY: swY + 3.0,
      });
      mbWood.addBox(faceX - 0.62, swY + 3.71, cz, 1.42, 0.05, spanZ - 0.32, cols.teakWood, {
        groundY: swY + 3.0,
      });
      mbGlass.addBox(faceX - 0.04, swY + 1.88, cz, 0.12, 3.65, spanZ * 0.78, cols.warmWindow, {
        groundY: swY,
      });
      for (let mul = -2; mul <= 2; mul++) {
        mbMetal.addBox(faceX - 0.12, swY + 1.88, cz + mul * (spanZ * 0.18), 0.10, 3.68, 0.08, cols.darkIron, {
          groundY: swY,
        });
      }

      // Upper-story Crisp Horizontal Concrete Shadow-Box Frames & Angled Brise-Soleil Sun Fins!
      for (let fl = 1; fl < floors; fl++) {
        const fy = swY + 4.10 + (fl - 1) * 3.45;
        // Projecting concrete window box frame (cajon modernista)
        mbStone.addBox(faceX - 0.42, fy + 0.10, cz, 0.90, 0.16, spanZ * 0.86, cols.limestoneLight, {
          groundY: fy,
        });
        mbStone.addBox(faceX - 0.42, fy + 2.55, cz, 0.90, 0.16, spanZ * 0.86, cols.limestoneLight, {
          groundY: fy,
        });
        mbGlass.addBox(faceX - 0.05, fy + 1.32, cz, 0.10, 2.30, spanZ * 0.80, cols.warmWindow, {
          groundY: fy,
        });

        // 7 Vertical travertine or teak brise-soleil louver fins per floor!
        for (let f = -3; f <= 3; f++) {
          mbWood.addBox(
            faceX - 0.48,
            fy + 1.32,
            cz + f * (spanZ * 0.12),
            0.68,
            2.30,
            0.09,
            m % 2 === 0 ? cols.amberBronze : cols.limestone,
            { yaw: 0.34, groundY: fy }
          );
        }
      }

      // Cantilevered Mid-Century Rooftop Terrace Pergola Canopy (crowning up to Y = 15.84 m on 4-story buildings!)
      const roofY = swY + hBldg;
      mbStone.addBox(midX - 0.35, roofY + 0.14, cz, depthX + 0.85, 0.28, spanZ + 0.04, cols.limestoneLight, {
        groundY: roofY,
      });
      if (floors === 4 || m % 3 === 0) {
        for (const pxOff of [-1.4, 1.4]) {
          mbMetal.addCylinder(faceX + 1.4, roofY + 0.28, cz + pxOff * 2.1, 0.09, 0.09, 0.62, 6, cols.darkIron, {
            groundY: roofY,
          });
        }
        mbWood.addBox(faceX + 2.1, roofY + 0.72, cz, 2.8, 0.12, spanZ * 0.66, cols.teakWood, {
          groundY: roofY,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "South_MidCentury_Facade_Row", mesh: grp.index }));
  }

  // =========================================================================
  // PART 6: Limestone_Median_Benches (20 Carved Cantera Median & Glorieta Benches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Limestone_Median_Benches");
    const mbBench = grp.addPrimitive(matLimestone, "sculpted_limestone_median_benches");
    const mbBack = grp.addPrimitive(matTerracottaWood, "hardwood_bench_backrest_slats");

    // 16 Linear Median Promenade Benches + 4 Curved-Placement Glorieta Court Benches
    const benchSpots = [];
    for (const zSign of [-1, 1]) {
      for (const bz of [20.0, 36.0, 52.0, 68.0]) {
        benchSpots.push([-1.25, 0.28, zSign * bz, Math.PI * 0.5]);
        benchSpots.push([1.25, 0.28, zSign * (bz + 8.0), -Math.PI * 0.5]);
      }
    }
    for (let g = 0; g < 4; g++) {
      const a = Math.PI * 0.25 + (TAU * g) / 4;
      benchSpots.push([Math.sin(a) * 4.55, 0.34, Math.cos(a) * 4.55, a + Math.PI]);
    }

    for (const [bx, by, bz, byaw] of benchSpots) {
      const c = Math.cos(byaw);
      const s = Math.sin(byaw);
      const xf = (lx, ly, lz) => [bx + lx * c + lz * s, by + ly, bz - lx * s + lz * c];

      // Twin carved limestone console legs + monolithic bullnose limestone seat slab
      for (const lx of [-0.78, 0.78]) {
        const leg = xf(lx, 0.21, 0);
        mbBench.addBox(leg[0], leg[1], leg[2], 0.24, 0.42, 0.52, cols.limestone, { yaw: byaw, groundY: by });
      }
      const seat = xf(0, 0.46, 0.02);
      mbBench.addBox(seat[0], seat[1], seat[2], 2.05, 0.11, 0.58, cols.limestoneLight, {
        yaw: byaw,
        groundY: by,
      });
      // Warm teak backrest rail supported on bronze brackets
      const back = xf(0, 0.76, -0.22);
      mbBack.addBox(back[0], back[1], back[2], 1.96, 0.18, 0.06, cols.teakWood, { yaw: byaw, groundY: by });
    }

    childNodes.push(scene.addNode({ name: "Limestone_Median_Benches", mesh: grp.index }));
  }

  // =========================================================================
  // PART 7: Warm_Globe_Park_Lamps (26 Double-Globe Av. Mexico Park Luminaires)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Globe_Park_Lamps");
    const mbPost = grp.addPrimitive(matDarkBronzeIron, "cast_iron_park_lamp_standards");
    const mbGlobe = grp.addPrimitive(matGlobeGlow, "warm_opal_amber_globe_luminaires");

    const lampList = [];
    // 12 Double-globe lamps down the center of the Camellon + 4 around the Glorieta
    for (const lz of [-84.0, -64.0, -48.0, -32.0, -16.0, 16.0, 32.0, 48.0, 64.0, 84.0]) {
      lampList.push([0.0, 0.28, lz, true]);
    }
    for (let g = 0; g < 4; g++) {
      const a = (TAU * g) / 4;
      lampList.push([Math.cos(a) * 5.4, 0.34, Math.sin(a) * 5.4, true]);
    }
    // 12 Single-globe pedestrian sidewalk lamps illuminating the bakery & restaurant decks
    for (const sx of [-1, 1]) {
      for (const sz of [-70.0, -38.0, -8.0, 8.0, 38.0, 70.0]) {
        lampList.push([sx * (Math.abs(sz) < 10 ? 11.7 : 9.65), swY, sz, false]);
      }
    }

    for (const [lx, ly, lz, isDouble] of lampList) {
      addSharedLatheY(
        mbPost,
        lx,
        ly,
        lz,
        [
          [0.20, 0.0],
          [0.14, 0.36],
          [0.10, 1.15],
          [0.06, 3.65],
          [0.11, 3.80],
        ],
        8,
        cols.darkIron,
        { groundY: ly }
      );

      if (isDouble) {
        mbPost.addTube(
          [
            [lx - 0.48, ly + 4.02, lz],
            [lx - 0.22, ly + 3.82, lz],
            [lx + 0.22, ly + 3.82, lz],
            [lx + 0.48, ly + 4.02, lz],
          ],
          0.028,
          5,
          cols.amberBronze,
          { groundY: ly + 3.5 }
        );
        for (const gxOff of [-0.48, 0.48]) {
          mbGlobe.addSphere(lx + gxOff, ly + 4.22, lz, 0.20, 0.20, 0.20, 7, 10, cols.globeAmber, {
            groundY: ly + 3.8,
            aoStrength: 0.02,
          });
        }
      } else {
        mbGlobe.addSphere(lx, ly + 4.02, lz, 0.22, 0.22, 0.22, 7, 10, cols.globeAmber, {
          groundY: ly + 3.8,
          aoStrength: 0.02,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Warm_Globe_Park_Lamps", mesh: grp.index }));
  }

  // =========================================================================
  // PART 8: Sidewalk_Dining_Decks (12 Artisanal Bakery & Bistro Outdoor Decks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Dining_Decks");
    const mbWood = grp.addPrimitive(matTerracottaWood, "teak_dining_decks_and_bistro_furniture");
    const mbIron = grp.addPrimitive(matDarkBronzeIron, "bistro_table_bases_and_railings");
    const mbCloth = grp.addPrimitive(matVillaStucco, "linen_parasols_and_planter_hedges");

    const deckZs = [-76.5, -51.0, -25.5, 25.5, 51.0, 76.5];
    let dSeed = 910;
    for (const sx of [-1, 1]) {
      const dx = sx * 11.45;
      for (const dz of deckZs) {
        addSidewalkDiningDeck(mbWood, mbIron, mbCloth, dx, swY, dz, 7.6, cols, dSeed++);
      }
    }

    childNodes.push(scene.addNode({ name: "Sidewalk_Dining_Decks", mesh: grp.index }));
  }

  // Root node tying all 8 child groups together (9 total requiredParts)
  scene.addNode({
    name: "AvMexico_Root",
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
    builderScript: "build_C12.mjs",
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

buildC12();
