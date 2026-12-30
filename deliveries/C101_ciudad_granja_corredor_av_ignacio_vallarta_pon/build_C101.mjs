#!/usr/bin/env node
/**
 * Wave-5 Corridor Shard Builder: C101
 * Ciudad Granja Corredor Av Ignacio Vallarta Poniente (Zapopan, Jalisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  clamp,
  hexToLinear,
  shadeColor,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "C101";
const BUILDER_NAME = "build_C101.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Ignacio Vallarta";
const CURB_H = 0.16;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
      }
      return current;
    },
  };
}

/**
 * Adds a beveled concrete curb run along X from x0 to x1 at Z = zEdge,
 * facing outward toward roadDirZ (+1 means road is in +Z, -1 means road is in -Z).
 */
function addBeveledCurbX(pool, x0, x1, zEdge, roadDirZ, colCurb, opts = {}) {
  const segLen = opts.segLen ?? 2.0;
  const h = opts.height ?? CURB_H;
  const topW = opts.topW ?? 0.22;
  const bevel = opts.bevel ?? 0.045;
  const n = Math.max(1, Math.round((x1 - x0) / segLen));
  const step = (x1 - x0) / n;

  for (let i = 0; i < n; i++) {
    const ax = x0 + i * step + 0.008;
    const bx = x0 + (i + 1) * step - 0.008;
    const tone = (i % 2 === 0 ? 1.0 : 0.94);
    const c = shadeColor(colCurb, tone);
    const mb = pool.get(40);

    const zIn = zEdge - roadDirZ * topW;
    const zTopOut = zEdge - roadDirZ * bevel;
    const zBotOut = zEdge;

    // Top flat
    if (roadDirZ > 0) {
      mb.addFlatQuad([ax, h, zTopOut], [bx, h, zTopOut], [bx, h, zIn], [ax, h, zIn], c, { groundY: 0 });
      mb.addFlatQuad([ax, h - bevel, zBotOut], [bx, h - bevel, zBotOut], [bx, h, zTopOut], [ax, h, zTopOut], shadeColor(c, 0.96), { groundY: 0 });
      mb.addFlatQuad([ax, 0, zBotOut], [bx, 0, zBotOut], [bx, h - bevel, zBotOut], [ax, h - bevel, zBotOut], shadeColor(c, 0.88), { groundY: 0 });
    } else {
      mb.addFlatQuad([bx, h, zTopOut], [ax, h, zTopOut], [ax, h, zIn], [bx, h, zIn], c, { groundY: 0 });
      mb.addFlatQuad([bx, h - bevel, zBotOut], [ax, h - bevel, zBotOut], [ax, h, zTopOut], [bx, h, zTopOut], shadeColor(c, 0.96), { groundY: 0 });
      mb.addFlatQuad([bx, 0, zBotOut], [ax, 0, zBotOut], [ax, h - bevel, zBotOut], [bx, h - bevel, zBotOut], shadeColor(c, 0.88), { groundY: 0 });
    }
    // End joint cap
    mb.addBox((ax + bx) * 0.5, h * 0.5, zIn - roadDirZ * 0.015, bx - ax, h, 0.03, shadeColor(c, 0.84), { groundY: 0, skipBottom: true });
  }
}

/**
 * Adds a beveled concrete curb run along Z from z0 to z1 at X = xEdge,
 * facing outward toward roadDirX (+1 means road is in +X, -1 means road is in -X).
 */
function addBeveledCurbZ(pool, z0, z1, xEdge, roadDirX, colCurb, opts = {}) {
  const segLen = opts.segLen ?? 2.0;
  const h = opts.height ?? CURB_H;
  const topW = opts.topW ?? 0.22;
  const bevel = opts.bevel ?? 0.045;
  const n = Math.max(1, Math.round((z1 - z0) / segLen));
  const step = (z1 - z0) / n;

  for (let i = 0; i < n; i++) {
    const az = z0 + i * step + 0.008;
    const bz = z0 + (i + 1) * step - 0.008;
    const c = shadeColor(colCurb, i % 2 === 0 ? 1.0 : 0.94);
    const mb = pool.get(40);

    const xIn = xEdge - roadDirX * topW;
    const xTopOut = xEdge - roadDirX * bevel;
    const xBotOut = xEdge;

    if (roadDirX > 0) {
      mb.addFlatQuad([xTopOut, h, bz], [xTopOut, h, az], [xIn, h, az], [xIn, h, bz], c, { groundY: 0 });
      mb.addFlatQuad([xBotOut, h - bevel, bz], [xBotOut, h - bevel, az], [xTopOut, h, az], [xTopOut, h, bz], shadeColor(c, 0.96), { groundY: 0 });
      mb.addFlatQuad([xBotOut, 0, bz], [xBotOut, 0, az], [xBotOut, h - bevel, az], [xBotOut, h - bevel, bz], shadeColor(c, 0.88), { groundY: 0 });
    } else {
      mb.addFlatQuad([xTopOut, h, az], [xTopOut, h, bz], [xIn, h, bz], [xIn, h, az], c, { groundY: 0 });
      mb.addFlatQuad([xBotOut, h - bevel, az], [xBotOut, h - bevel, bz], [xTopOut, h, bz], [xTopOut, h, az], shadeColor(c, 0.96), { groundY: 0 });
      mb.addFlatQuad([xBotOut, 0, az], [xBotOut, 0, bz], [xBotOut, h - bevel, bz], [xBotOut, h - bevel, az], shadeColor(c, 0.88), { groundY: 0 });
    }
  }
}

/**
 * Adds a recessed window bay with frame, glass pane, deep jambs, sill, and lintel.
 * faceDirZ = +1 (faces +Z) or -1 (faces -Z).
 */
function addRecessedWindow(poolMasonry, poolMetal, poolGlass, cx, y0, zFace, w, h, faceDirZ, colFrame, colTrim, colGlass) {
  const depth = 0.26;
  const mbG = poolGlass.get(24);
  const mbM = poolMasonry.get(96);
  const mbF = poolMetal.get(192);

  const zRec = zFace - faceDirZ * depth;
  const zSill = zFace + faceDirZ * 0.08;
  const zLintel = zFace + faceDirZ * 0.06;

  // Recessed glass plane
  mbG.addBox(cx, y0 + h * 0.5, zRec + faceDirZ * 0.03, w - 0.14, h - 0.14, 0.04, colGlass, { groundY: 0 });

  // Stone sill and lintel
  mbM.addBox(cx, y0 - 0.06, zSill - faceDirZ * 0.12, w + 0.22, 0.12, 0.34, colTrim, { groundY: 0 });
  mbM.addBox(cx, y0 + h + 0.08, zLintel - faceDirZ * 0.11, w + 0.20, 0.16, 0.30, colTrim, { groundY: 0 });

  // Jamb cheeks
  mbM.addBox(cx - w * 0.5 - 0.04, y0 + h * 0.5, zFace - faceDirZ * (depth * 0.5), 0.10, h, depth, shadeColor(colTrim, 0.92), { groundY: 0 });
  mbM.addBox(cx + w * 0.5 + 0.04, y0 + h * 0.5, zFace - faceDirZ * (depth * 0.5), 0.10, h, depth, shadeColor(colTrim, 0.92), { groundY: 0 });

  // Outer metal frame + cross mullions
  const zFr = zRec + faceDirZ * 0.06;
  mbF.addBox(cx, y0 + 0.04, zFr, w, 0.07, 0.06, colFrame, { groundY: 0 });
  mbF.addBox(cx, y0 + h - 0.04, zFr, w, 0.07, 0.06, colFrame, { groundY: 0 });
  mbF.addBox(cx - w * 0.5 + 0.04, y0 + h * 0.5, zFr, 0.07, h, 0.06, colFrame, { groundY: 0 });
  mbF.addBox(cx + w * 0.5 - 0.04, y0 + h * 0.5, zFr, 0.07, h, 0.06, colFrame, { groundY: 0 });
  mbF.addBox(cx, y0 + h * 0.5, zFr, 0.05, h - 0.08, 0.05, colFrame, { groundY: 0 });
  mbF.addBox(cx, y0 + h * 0.62, zFr, w - 0.08, 0.05, 0.05, colFrame, { groundY: 0 });
}

/**
 * Adds a cantilevered wrought-iron balcony with slab, coping, balusters, and top rail.
 */
function addBalcony(poolMasonry, poolMetal, cx, yFloor, zFace, w, proj, faceDirZ, colSlab, colIron) {
  const mbM = poolMasonry.get(96);
  const mbF = poolMetal.get(400);
  const zMid = zFace + faceDirZ * (proj * 0.5);
  const zOut = zFace + faceDirZ * proj;

  // Slab + brackets
  mbM.addBox(cx, yFloor - 0.11, zMid, w, 0.22, proj, colSlab, { groundY: 0 });
  const nBr = Math.max(2, Math.floor(w / 1.4) + 1);
  for (let i = 0; i < nBr; i++) {
    const bx = cx - w * 0.42 + (i / Math.max(1, nBr - 1)) * (w * 0.84);
    mbM.addBox(bx, yFloor - 0.30, zFace + faceDirZ * (proj * 0.35), 0.14, 0.24, proj * 0.68, shadeColor(colSlab, 0.88), { groundY: 0 });
  }

  // Handrails
  const railH = 1.02;
  mbF.addBox(cx, yFloor + railH, zOut - faceDirZ * 0.04, w, 0.06, 0.06, colIron, { groundY: 0 });
  mbF.addBox(cx, yFloor + 0.08, zOut - faceDirZ * 0.04, w, 0.04, 0.04, colIron, { groundY: 0 });
  mbF.addBox(cx - w * 0.5 + 0.04, yFloor + railH, zMid, 0.06, 0.06, proj, colIron, { groundY: 0 });
  mbF.addBox(cx + w * 0.5 - 0.04, yFloor + railH, zMid, 0.06, 0.06, proj, colIron, { groundY: 0 });

  // Balusters
  const nBal = Math.max(5, Math.floor(w / 0.26));
  for (let i = 0; i <= nBal; i++) {
    const bx = cx - w * 0.5 + 0.05 + (i / nBal) * (w - 0.10);
    const thick = (i === 0 || i === nBal || i === Math.floor(nBal / 2)) ? 0.055 : 0.028;
    mbF.addBox(bx, yFloor + railH * 0.5, zOut - faceDirZ * 0.04, thick, railH, thick, colIron, { groundY: 0 });
  }
  const nSide = Math.max(2, Math.floor(proj / 0.28));
  for (let i = 1; i < nSide; i++) {
    const bz = zFace + faceDirZ * ((i / nSide) * proj);
    mbF.addBox(cx - w * 0.5 + 0.04, yFloor + railH * 0.5, bz, 0.03, railH, 0.03, colIron, { groundY: 0 });
    mbF.addBox(cx + w * 0.5 - 0.04, yFloor + railH * 0.5, bz, 0.03, railH, 0.03, colIron, { groundY: 0 });
  }
}

/**
 * Adds a rooftop assembly: stepped parapets with coping, skylight, solar heater,
 * cylindrical tinaco, and louvered HVAC enclosure.
 */
function addRooftopEquipment(poolMasonry, poolTerra, poolMetal, poolGlass, cx, ry, cz, w, d, opts) {
  const {
    colParapet,
    colCoping,
    colRoofDeck,
    colTerra,
    colSteel,
    colCopper,
    colTinaco,
    colGlass,
    pitchedFront,
    seed,
  } = opts;

  const mbM = poolMasonry.get(600);
  const mbT = poolTerra.get(600);
  const mbF = poolMetal.get(600);
  const mbG = poolGlass.get(200);

  // Waterproof elastomeric deck or terracotta deck
  mbM.addBox(cx, ry + 0.06, cz, w - 0.5, 0.12, d - 0.5, colRoofDeck, { groundY: ry, skipBottom: true });

  // Stepped perimeter parapet walls + coping caps
  const pH = 0.92 + (seed % 3) * 0.14;
  const pT = 0.34;
  const hx = w * 0.5;
  const hz = d * 0.5;

  // Front, back, left, right parapets
  mbM.addBox(cx, ry + pH * 0.5, cz + hz - pT * 0.5, w, pH, pT, colParapet, { groundY: ry });
  mbM.addBox(cx, ry + pH * 0.5, cz - hz + pT * 0.5, w, pH, pT, colParapet, { groundY: ry });
  mbM.addBox(cx - hx + pT * 0.5, ry + pH * 0.5, cz, pT, pH, d - pT * 2, colParapet, { groundY: ry });
  mbM.addBox(cx + hx - pT * 0.5, ry + pH * 0.5, cz, pT, pH, d - pT * 2, colParapet, { groundY: ry });

  // Stone coping caps
  mbM.addBox(cx, ry + pH + 0.06, cz + hz - pT * 0.5, w + 0.12, 0.12, pT + 0.14, colCoping, { groundY: ry });
  mbM.addBox(cx, ry + pH + 0.06, cz - hz + pT * 0.5, w + 0.12, 0.12, pT + 0.14, colCoping, { groundY: ry });
  mbM.addBox(cx - hx + pT * 0.5, ry + pH + 0.06, cz, pT + 0.14, 0.12, d + 0.02, colCoping, { groundY: ry });
  mbM.addBox(cx + hx - pT * 0.5, ry + pH + 0.06, cz, pT + 0.14, 0.12, d + 0.02, colCoping, { groundY: ry });

  // Optional pitched terracotta clay tile roof accent strip
  if (pitchedFront) {
    mbT.addPitchedTileRoof(cx, ry + pH - 0.15, cz + (seed % 2 === 0 ? d * 0.24 : -d * 0.24), w - 0.6, 1.35, d * 0.42, colTerra, {
      groundY: ry,
      tileRows: 4,
      tileCols: 8,
    });
  }

  // Skylight curb + warm amber pyramidal glazing
  const skyX = cx + ((seed % 2 === 0 ? -1 : 1) * w * 0.18);
  const skyZ = cz + ((seed % 3 === 0 ? 1 : -1) * d * 0.10);
  mbM.addBox(skyX, ry + 0.28, skyZ, 2.8, 0.36, 3.2, colCoping, { groundY: ry });
  mbG.addLathe(skyX, ry + 0.46, skyZ, [[1.72, 0], [1.02, 0.42], [0.0, 0.80]], 4, colGlass, {
    phase: Math.PI * 0.25,
    groundY: ry + 0.42,
  });

  // Solar thermal water heater array (tilted collector tubes + insulated tank)
  const solX = cx - (seed % 2 === 0 ? -1 : 1) * w * 0.20;
  const solZ = cz - d * 0.18;
  mbF.addBox(solX, ry + 0.28, solZ, 2.8, 0.10, 1.75, colSteel, { groundY: ry });
  for (let i = -1; i <= 1; i += 2) {
    mbF.addBox(solX + i * 1.15, ry + 0.48, solZ - 0.65, 0.08, 0.72, 0.08, colSteel, { groundY: ry });
    mbF.addBox(solX + i * 1.15, ry + 0.26, solZ + 0.65, 0.08, 0.30, 0.08, colSteel, { groundY: ry });
  }
  const nTubes = 7;
  for (let t = 0; t < nTubes; t++) {
    const tx = solX - 1.12 + (t / (nTubes - 1)) * 2.24;
    mbF.addTube(
      [
        [tx, ry + 0.32, solZ + 0.72],
        [tx, ry + 0.88, solZ - 0.58],
      ],
      0.048,
      6,
      t % 2 === 0 ? colCopper : shadeColor(colSteel, 0.85),
      { groundY: ry }
    );
  }
  mbF.addTube(
    [
      [solX - 1.25, ry + 0.98, solZ - 0.66],
      [solX + 1.25, ry + 0.98, solZ - 0.66],
    ],
    0.24,
    12,
    colCoping,
    { groundY: ry }
  );

  // Cylindrical Tinaco on raised steel plinth
  const tinX = cx + ((seed % 2 === 0 ? 1 : -1) * w * 0.28);
  const tinZ = cz - d * 0.24;
  mbF.addBox(tinX, ry + 0.30, tinZ, 1.24, 0.48, 1.24, colSteel, { groundY: ry });
  mbM.addLathe(
    tinX,
    ry + 0.54,
    tinZ,
    [
      [0.50, 0.0],
      [0.56, 0.34],
      [0.52, 0.68],
      [0.56, 1.00],
      [0.24, 1.28],
      [0.0, 1.34],
    ],
    14,
    colTinaco,
    { groundY: ry + 0.52 }
  );

  // Screened HVAC unit enclosure + dual condenser fans
  const hvX = cx - w * 0.04;
  const hvZ = cz + d * 0.22;
  mbM.addBox(hvX, ry + 0.52, hvZ, 2.3, 0.92, 1.5, colCoping, { groundY: ry });
  for (let s = -1; s <= 1; s += 2) {
    mbF.addRing(hvX + s * 0.52, ry + 0.99, hvZ, 0.20, 0.42, 0.06, 12, colSteel, { groundY: ry + 0.96 });
  }
  // Louvered acoustic screen slats
  for (let l = 0; l < 4; l++) {
    mbF.addBox(hvX, ry + 0.34 + l * 0.22, hvZ - 0.86, 2.65, 0.08, 0.05, colSteel, { groundY: ry });
  }
}

function buildC101() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C101_Ciudad_Granja_Corredor_Av_Ignacio_Vallarta_Pon");

  // Warm Zero-Blue OLED PBR Material Library
  const matAsphalt = scene.addMaterial("Asfalto_Vallarta_Poniente", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Banqueta_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matFacade = scene.addMaterial("Fachadas_Ciudad_Granja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.74,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Terracota_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
    doubleSided: true,
  });
  const matBronze = scene.addMaterial("Herreria_Bronce_Acero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Ambar_Comercial", {
    baseColorFactor: [0.42, 0.33, 0.24, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_OLED_Ambar", {
    baseColorFactor: [1.0, 0.84, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json paletteHexes + warm urban tones (strictly Zero-Blue)
  const colSand = hexToLinear("#E8DEC8");
  const colOchre = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colOffWhite = hexToLinear("#F2EFE9");
  const colCharcoal = hexToLinear("#4A4845");
  const colForest = hexToLinear("#2D6A4F");

  const colAsphalt = hexToLinear("#33302D");
  const colAsphaltAlt = hexToLinear("#3A3632");
  const colLaneMark = hexToLinear("#DFC896");
  const colTactileYellow = hexToLinear("#E5A93C");
  const colCurb = hexToLinear("#C9BFA9");
  const colConcrete = hexToLinear("#D5CCB9");
  const colCantera = hexToLinear("#DFCFAF");
  const colBronze = hexToLinear("#4B3A2C");
  const colIron = hexToLinear("#2E2A27");
  const colParota = hexToLinear("#7A4A2B");
  const colCopper = hexToLinear("#A86438");
  const colTinaco = hexToLinear("#5B534B");
  const colAmber = hexToLinear("#D8914E");
  const colGlassWarm = hexToLinear("#66523C");
  const colBark = hexToLinear("#4A3628");
  const colSoil = hexToLinear("#4E3D2F");
  const colPrimavera = hexToLinear("#E2A83B");
  const colJacarandaWarm = hexToLinear("#8E5F74"); // warm plum-rose blossom, strictly R > B
  const colFoliageAlt = hexToLinear("#3A7A58");
  const colSignGreen = hexToLinear("#2D6A4F");

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (Roadway Y=0.000, Median, 0.16m Banquetas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "vallarta_asphalt_road");
    const poolConc = createPrimPool(grp, matConcrete, "banqueta_concrete_curbs");
    const poolSoil = createPrimPool(grp, matBotanical, "median_soil_groundcover");

    // Continuous asphalt carriageway plane at Y = 0.000 (X: -34..+34, Z: -9.5..+9.5)
    // Plus subtle cross-street asphalt aprons on East/West edges
    poolRoad.get(64).addFlatQuad([-34, 0, 9.5], [34, 0, 9.5], [34, 0, -9.5], [-34, 0, -9.5], colAsphalt, { groundY: 0, uvScale: 0.25 });
    // Slight dark-warm wear tracks on lanes
    for (const laneZ of [-6.8, -3.5, 3.5, 6.8]) {
      poolRoad.get(32).addFlatQuad([-33.8, 0.004, laneZ + 1.05], [33.8, 0.004, laneZ + 1.05], [33.8, 0.004, laneZ - 1.05], [-33.8, 0.004, laneZ - 1.05], colAsphaltAlt, { groundY: 0, uvScale: 0.25 });
    }
    // Dashed lane dividers & crosswalk zebra bars (warm ivory-ochre)
    const mbL = poolConc.get(1200);
    for (let x = -28; x <= 28; x += 6.0) {
      mbL.addFlatQuad([x - 1.2, 0.009, -5.05], [x + 1.2, 0.009, -5.05], [x + 1.2, 0.009, -5.22], [x - 1.2, 0.009, -5.22], colLaneMark, { groundY: 0 });
      mbL.addFlatQuad([x - 1.2, 0.009, 5.22], [x + 1.2, 0.009, 5.22], [x + 1.2, 0.009, 5.05], [x - 1.2, 0.009, 5.05], colLaneMark, { groundY: 0 });
    }
    // West & East crosswalk zebra stripes
    for (const cx of [-31.8, 31.8]) {
      for (let z = -8.4; z <= 8.4; z += 1.4) {
        if (Math.abs(z) < 1.25) continue;
        mbL.addFlatQuad([cx - 1.35, 0.010, z + 0.36], [cx + 1.35, 0.010, z + 0.36], [cx + 1.35, 0.010, z - 0.36], [cx - 1.35, 0.010, z - 0.36], colLaneMark, { groundY: 0 });
      }
    }

    // Central raised median (camellón) Z ∈ [-1.15, +1.15], X ∈ [-28.5, +28.5], H = 0.16m
    poolConc.get(256).addBox(0, CURB_H * 0.5, 0, 57.0, CURB_H, 2.30, colConcrete, { groundY: 0, skipBottom: true });
    addBeveledCurbX(poolConc, -28.5, 28.5, 1.15, 1, colCurb, { segLen: 2.0 });
    addBeveledCurbX(poolConc, -28.5, 28.5, -1.15, -1, colCurb, { segLen: 2.0 });
    addBeveledCurbZ(poolConc, -1.15, 1.15, -28.5, -1, colCurb, { segLen: 1.2 });
    addBeveledCurbZ(poolConc, -1.15, 1.15, 28.5, 1, colCurb, { segLen: 1.2 });
    // Central median planted soil strips
    poolSoil.get(128).addBox(0, CURB_H + 0.02, 0, 54.0, 0.04, 1.35, colForest, { groundY: 0 });

    // North Banqueta: X ∈ [-34, +34], Z ∈ [-46, -9.5] (raised 0.16m)
    poolConc.get(128).addBox(0, CURB_H * 0.5, -27.75, 68.0, CURB_H, 36.5, colConcrete, { groundY: 0, skipBottom: true });
    // South Banqueta: X ∈ [-34, +34], Z ∈ [+9.5, +46] (raised 0.16m)
    poolConc.get(128).addBox(0, CURB_H * 0.5, 27.75, 68.0, CURB_H, 36.5, colConcrete, { groundY: 0, skipBottom: true });

    // Decorative sidewalk paving grid score lines along front banquetas
    for (let x = -32; x <= 32; x += 2.0) {
      const shade = Math.abs(Math.round(x)) % 4 === 0 ? 0.90 : 0.95;
      poolConc.get(40).addFlatQuad([x - 0.025, CURB_H + 0.004, -9.75], [x + 0.025, CURB_H + 0.004, -9.75], [x + 0.025, CURB_H + 0.004, -15.8], [x - 0.025, CURB_H + 0.004, -15.8], shadeColor(colConcrete, shade), { groundY: CURB_H });
      poolConc.get(40).addFlatQuad([x - 0.025, CURB_H + 0.004, 15.8], [x + 0.025, CURB_H + 0.004, 15.8], [x + 0.025, CURB_H + 0.004, 9.75], [x - 0.025, CURB_H + 0.004, 9.75], shadeColor(colConcrete, shade), { groundY: CURB_H });
    }

    // Beveled curbs along North banqueta (+Z edge facing road at Z = -9.5), leaving gaps for ramps & driveway aprons
    // Ramps at X ∈ [-31.0, -29.0], [29.0, 31.0]; Driveway aprons at X ∈ [-21.5, -17.5], [17.5, 21.5]
    addBeveledCurbX(poolConc, -34.0, -31.2, -9.5, 1, colCurb);
    addBeveledCurbX(poolConc, -28.8, -21.6, -9.5, 1, colCurb);
    addBeveledCurbX(poolConc, -17.4, 17.4, -9.5, 1, colCurb);
    addBeveledCurbX(poolConc, 21.6, 28.8, -9.5, 1, colCurb);
    addBeveledCurbX(poolConc, 31.2, 34.0, -9.5, 1, colCurb);

    // Beveled curbs along South banqueta (-Z edge facing road at Z = +9.5)
    addBeveledCurbX(poolConc, -34.0, -31.2, 9.5, -1, colCurb);
    addBeveledCurbX(poolConc, -28.8, -21.6, 9.5, -1, colCurb);
    addBeveledCurbX(poolConc, -17.4, 17.4, 9.5, -1, colCurb);
    addBeveledCurbX(poolConc, 21.6, 28.8, 9.5, -1, colCurb);
    addBeveledCurbX(poolConc, 31.2, 34.0, 9.5, -1, colCurb);

    // Outer West/East perimeter beveled curbs along block edges
    addBeveledCurbZ(poolConc, -45.8, -9.7, -34.0, -1, colCurb, { segLen: 3.0 });
    addBeveledCurbZ(poolConc, 9.7, 45.8, -34.0, -1, colCurb, { segLen: 3.0 });
    addBeveledCurbZ(poolConc, -45.8, -9.7, 34.0, 1, colCurb, { segLen: 3.0 });
    addBeveledCurbZ(poolConc, 9.7, 45.8, 34.0, 1, colCurb, { segLen: 3.0 });

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (4 Corner + 2 Median Tactile Yellow Ramps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matConcrete, "tactile_corner_ramps");
    const poolDome = createPrimPool(grp, matTerracotta, "tactile_warning_domes");

    const rampSpecs = [
      { cx: -30.0, zEdge: -9.5, dirZ: 1 },
      { cx: 30.0, zEdge: -9.5, dirZ: 1 },
      { cx: -30.0, zEdge: 9.5, dirZ: -1 },
      { cx: 30.0, zEdge: 9.5, dirZ: -1 },
      { cx: -30.0, zEdge: -1.15, dirZ: -1 },
      { cx: 30.0, zEdge: -1.15, dirZ: -1 },
    ];

    for (const r of rampSpecs) {
      const w = 2.2;
      const run = 1.45;
      const zBack = r.zEdge - r.dirZ * run;
      const mbR = poolRamp.get(80);
      // Sloped concrete ramp surface
      if (r.dirZ > 0) {
        mbR.addFlatQuad([r.cx - w * 0.5, 0.012, r.zEdge], [r.cx + w * 0.5, 0.012, r.zEdge], [r.cx + w * 0.5, CURB_H + 0.008, zBack], [r.cx - w * 0.5, CURB_H + 0.008, zBack], colTactileYellow, { groundY: 0 });
      } else {
        mbR.addFlatQuad([r.cx + w * 0.5, 0.012, r.zEdge], [r.cx - w * 0.5, 0.012, r.zEdge], [r.cx - w * 0.5, CURB_H + 0.008, zBack], [r.cx + w * 0.5, CURB_H + 0.008, zBack], colTactileYellow, { groundY: 0 });
      }
      // Side flare cheeks
      mbR.addBox(r.cx - w * 0.5 - 0.10, CURB_H * 0.5, r.zEdge - r.dirZ * (run * 0.5), 0.20, CURB_H, run, colCurb, { groundY: 0 });
      mbR.addBox(r.cx + w * 0.5 + 0.10, CURB_H * 0.5, r.zEdge - r.dirZ * (run * 0.5), 0.20, CURB_H, run, colCurb, { groundY: 0 });

      // Tactile truncated warning domes (grid of small cylinders)
      const cols = 8;
      const rows = 4;
      for (let ri = 0; ri < rows; ri++) {
        const t = 0.22 + (ri / Math.max(1, rows - 1)) * 0.38;
        const zD = r.zEdge - r.dirZ * (t * run);
        const yD = 0.012 + t * (CURB_H - 0.004);
        for (let ci = 0; ci < cols; ci++) {
          const xD = r.cx - w * 0.42 + (ci / Math.max(1, cols - 1)) * (w * 0.84);
          poolDome.get(64).addCylinder(xD, yD, zD, 0.038, 0.026, 0.022, 6, colTactileYellow, { groundY: 0, capBottom: false });
        }
      }
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (4 Sloped Cochera/Service Driveway Curb Cuts)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApron = createPrimPool(grp, matConcrete, "driveway_aprons_concrete");
    const poolGrate = createPrimPool(grp, matBronze, "driveway_drain_grates");

    const aprons = [
      { cx: -19.5, zEdge: -9.5, dirZ: 1 },
      { cx: 19.5, zEdge: -9.5, dirZ: 1 },
      { cx: -19.5, zEdge: 9.5, dirZ: -1 },
      { cx: 19.5, zEdge: 9.5, dirZ: -1 },
    ];

    for (const a of aprons) {
      const w = 4.0;
      const run = 2.05;
      const zBack = a.zEdge - a.dirZ * run;
      const mbA = poolApron.get(160);
      const cApron = shadeColor(colConcrete, 0.90);

      if (a.dirZ > 0) {
        mbA.addFlatQuad([a.cx - w * 0.5, 0.015, a.zEdge], [a.cx + w * 0.5, 0.015, a.zEdge], [a.cx + w * 0.5, CURB_H + 0.006, zBack], [a.cx - w * 0.5, CURB_H + 0.006, zBack], cApron, { groundY: 0 });
      } else {
        mbA.addFlatQuad([a.cx + w * 0.5, 0.015, a.zEdge], [a.cx - w * 0.5, 0.015, a.zEdge], [a.cx - w * 0.5, CURB_H + 0.006, zBack], [a.cx + w * 0.5, CURB_H + 0.006, zBack], cApron, { groundY: 0 });
      }

      // Flared wing curbs
      mbA.addBox(a.cx - w * 0.5 - 0.14, CURB_H * 0.5, a.zEdge - a.dirZ * (run * 0.5), 0.28, CURB_H, run, colCurb, { groundY: 0 });
      mbA.addBox(a.cx + w * 0.5 + 0.14, CURB_H * 0.5, a.zEdge - a.dirZ * (run * 0.5), 0.28, CURB_H, run, colCurb, { groundY: 0 });

      // Drainage trench grate slats along road edge
      const mbG = poolGrate.get(180);
      const zGr = a.zEdge - a.dirZ * 0.18;
      mbG.addBox(a.cx, 0.025, zGr, w - 0.16, 0.025, 0.24, colIron, { groundY: 0 });
      for (let i = -8; i <= 8; i++) {
        mbG.addBox(a.cx + i * 0.22, 0.04, zGr, 0.04, 0.016, 0.22, colBronze, { groundY: 0 });
      }
      // Subtle yellow curb-cut bumper markers
      mbA.addBox(a.cx - w * 0.5 + 0.22, CURB_H + 0.045, zBack, 0.42, 0.08, 0.18, colTactileYellow, { groundY: CURB_H });
      mbA.addBox(a.cx + w * 0.5 - 0.22, CURB_H + 0.045, zBack, 0.42, 0.08, 0.18, colTactileYellow, { groundY: CURB_H });
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (14 Off-Asphalt Tree Wells + Trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolWell = createPrimPool(grp, matConcrete, "off_asphalt_tree_wells");
    const poolGrate = createPrimPool(grp, matBronze, "tree_pit_bronze_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "jacaranda_primavera_canopies");

    // Strictly off-asphalt positions on North/South banquetas and central median
    // Clear of entrance_main (X ∈ [-2.5, 2.5]) and driveway aprons (X = ±19.5)
    const treeSites = [
      // North banqueta
      { x: -26.0, z: -12.2, kind: "jacaranda", h: 9.2, r: 1.0 },
      { x: -12.8, z: -12.2, kind: "primavera", h: 8.6, r: 0.95 },
      { x: -5.8, z: -12.2, kind: "ficus", h: 8.0, r: 0.92 },
      { x: 5.8, z: -12.2, kind: "primavera", h: 8.8, r: 0.95 },
      { x: 12.8, z: -12.2, kind: "jacaranda", h: 9.4, r: 1.0 },
      { x: 26.0, z: -12.2, kind: "ficus", h: 8.2, r: 0.95 },
      // South banqueta
      { x: -26.0, z: 12.2, kind: "primavera", h: 8.9, r: 0.95 },
      { x: -12.8, z: 12.2, kind: "jacaranda", h: 9.2, r: 1.0 },
      { x: -5.5, z: 12.2, kind: "ficus", h: 8.4, r: 0.92 },
      { x: 5.5, z: 12.2, kind: "jacaranda", h: 9.0, r: 0.98 },
      { x: 12.8, z: 12.2, kind: "primavera", h: 8.7, r: 0.95 },
      { x: 26.0, z: 12.2, kind: "ficus", h: 8.3, r: 0.95 },
      // Central median
      { x: -15.0, z: 0.0, kind: "jacaranda", h: 7.8, r: 0.72 },
      { x: 15.0, z: 0.0, kind: "primavera", h: 7.8, r: 0.72 },
    ];

    for (let i = 0; i < treeSites.length; i++) {
      const t = treeSites[i];
      // Stone curb ring pit
      poolWell.get(256).addRing(t.x, CURB_H, t.z, t.r * 0.72, t.r * 1.02, 0.20, 14, colCantera, { groundY: CURB_H });
      // Soil disk
      poolTrees.get(64).addCylinder(t.x, CURB_H, t.z, t.r * 0.70, t.r * 0.70, 0.08, 12, colSoil, { groundY: CURB_H, capBottom: false });
      // Cast-bronze protective grate
      poolGrate.get(160).addRing(t.x, CURB_H + 0.085, t.z, 0.28, t.r * 0.72, 0.02, 12, colBronze, { groundY: CURB_H });

      const foliageCol = t.kind === "jacaranda"
        ? colJacarandaWarm
        : t.kind === "primavera"
          ? colPrimavera
          : colFoliageAlt;

      poolTrees.get(4000).addTreeCluster(
        t.x,
        CURB_H + 0.06,
        t.z,
        2,
        t.r * 0.95,
        t.h,
        colBark,
        foliageCol,
        {
          seed: 1010 + i * 37,
          trunkSegs: 7,
          canopyLatSegs: 7,
          canopyLonSegs: 9,
          groundY: CURB_H,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // Helper to build a stepped facade block with recessed windows, balconies, arcades & storefronts
  function buildFacadeBlock(groupName, faceDirZ, zFront, buildings) {
    const grp = scene.createMeshGroup(groupName);
    const poolM = createPrimPool(grp, matFacade, `${groupName}_masonry`);
    const poolT = createPrimPool(grp, matTerracotta, `${groupName}_terra_wood`);
    const poolF = createPrimPool(grp, matBronze, `${groupName}_iron_bronze`);
    const poolG = createPrimPool(grp, matWarmGlass, `${groupName}_glass`);
    const poolO = createPrimPool(grp, matWarmOled, `${groupName}_warm_oled`);

    for (let bi = 0; bi < buildings.length; bi++) {
      const b = buildings[bi];
      const cx = (b.x0 + b.x1) * 0.5;
      const w = b.x1 - b.x0;
      const d = b.depth;
      const cz = zFront - faceDirZ * (d * 0.5);
      const yBase = CURB_H;
      const hTotal = b.floors * b.floorH;
      const wallCol = b.wallCol;
      const trimCol = b.trimCol;

      if (b.hasMainEntrance) {
        // SPLIT FRONT WALL for TRUE OPEN walkable entrance_main portal!
        // Portal opening: X ∈ [-1.9, +1.9] (width 3.8m), Y ∈ [0.16, 4.36] (height 4.2m), hollow depth 6.2m
        const portalW = 3.8;
        const portalH = 4.2;
        const sideW = (w - portalW) * 0.5;
        const leftCx = b.x0 + sideW * 0.5;
        const rightCx = b.x1 - sideW * 0.5;
        const frontD = 6.2;
        const frontCz = zFront - faceDirZ * (frontD * 0.5);

        // Left & right ground-floor bays flanking the hollow vestibule
        poolM.get(64).addBox(leftCx, yBase + portalH * 0.5, frontCz, sideW, portalH, frontD, wallCol, { groundY: 0 });
        poolM.get(64).addBox(rightCx, yBase + portalH * 0.5, frontCz, sideW, portalH, frontD, wallCol, { groundY: 0 });

        // Back core volume BEHIND the hollow vestibule (Z further back from zFront)
        const rearD = d - frontD;
        const rearCz = zFront - faceDirZ * (frontD + rearD * 0.5);
        poolM.get(64).addBox(cx, yBase + hTotal * 0.5, rearCz, w, hTotal, rearD, wallCol, { groundY: 0 });

        // Upper stories strictly ABOVE portalH (Y from yBase+portalH to yBase+hTotal)
        const upperH = hTotal - portalH;
        poolM.get(64).addBox(cx, yBase + portalH + upperH * 0.5, frontCz, w, upperH, frontD, wallCol, { groundY: 0 });
      } else {
        // Standard full building mass
        poolM.get(64).addBox(cx, yBase + hTotal * 0.5, cz, w, hTotal, d, wallCol, { groundY: 0 });
      }

      // Ground-floor base plinth (avoiding portal opening if hasMainEntrance)
      if (!b.hasMainEntrance) {
        poolM.get(64).addBox(cx, yBase + 0.36, zFront + faceDirZ * 0.04, w + 0.08, 0.72, 0.24, shadeColor(trimCol, 0.86), { groundY: 0 });
      } else {
        const sideW = (w - 3.8) * 0.5;
        poolM.get(64).addBox(b.x0 + sideW * 0.5, yBase + 0.36, zFront + faceDirZ * 0.04, sideW + 0.04, 0.72, 0.24, shadeColor(trimCol, 0.86), { groundY: 0 });
        poolM.get(64).addBox(b.x1 - sideW * 0.5, yBase + 0.36, zFront + faceDirZ * 0.04, sideW + 0.04, 0.72, 0.24, shadeColor(trimCol, 0.86), { groundY: 0 });
      }

      // Ground-floor colonnade/arcade piers or commercial storefronts
      const nBays = Math.max(2, Math.floor(w / 3.4));
      const bayW = w / nBays;
      for (let i = 0; i < nBays; i++) {
        const bx = b.x0 + (i + 0.5) * bayW;
        if (b.hasMainEntrance && Math.abs(bx) < 2.2) continue;
        // Recessed storefront window + warm-amber interior strip
        addRecessedWindow(poolM, poolF, poolG, bx, yBase + 0.72, zFront, bayW * 0.68, 2.55, faceDirZ, colIron, trimCol, colGlassWarm);
        poolO.get(24).addBox(bx, yBase + 3.05, zFront - faceDirZ * 0.14, bayW * 0.56, 0.12, 0.06, colAmber, { groundY: 0 });
        // Timber awning canopy above storefront bay
        poolT.get(32).addBox(bx, yBase + 3.60, zFront + faceDirZ * 0.52, bayW * 0.84, 0.10, 1.05, colParota, { groundY: 0 });
      }

      // Stringcourses & projecting cornice profile between floors
      for (let f = 1; f <= b.floors; f++) {
        const fy = yBase + f * b.floorH;
        const proj = f === b.floors ? 0.42 : 0.20;
        const bandH = f === b.floors ? 0.36 : 0.16;
        poolM.get(64).addBox(cx, fy - bandH * 0.5, zFront + faceDirZ * (proj * 0.5), w + 0.16, bandH, proj + 0.16, trimCol, { groundY: 0 });
      }

      // Upper-story recessed windows & wrought-iron balconies
      for (let f = 1; f < b.floors; f++) {
        const fy = yBase + f * b.floorH + 0.85;
        const wh = b.floorH - 1.55;
        for (let i = 0; i < nBays; i++) {
          const bx = b.x0 + (i + 0.5) * bayW;
          addRecessedWindow(poolM, poolF, poolG, bx, fy, zFront, bayW * 0.52, wh, faceDirZ, colIron, trimCol, colGlassWarm);

          if (b.hasBalconies && (i % 2 === 0 || f === 1)) {
            addBalcony(poolM, poolF, bx, yBase + f * b.floorH, zFront, bayW * 0.70, 0.78, faceDirZ, trimCol, colIron);
          }

          // Occasional timber louver brise-soleil screen
          if (b.hasLouvers && (i + f) % 2 === 1) {
            const zLuv = zFront + faceDirZ * 0.20;
            for (let s = 0; s < 5; s++) {
              poolT.get(24).addBox(bx + bayW * 0.32, fy + 0.18 + s * (wh * 0.2), zLuv, 0.32, 0.06, 0.09, colParota, { groundY: 0 });
            }
          }
        }
      }

      // Vertical corner pilasters / masonry reveals for authentic stepped articulation
      for (const px of [b.x0 + 0.22, b.x1 - 0.22]) {
        poolM.get(40).addBox(px, yBase + hTotal * 0.5, zFront + faceDirZ * 0.08, 0.44, hTotal, 0.16, shadeColor(trimCol, 0.94), { groundY: 0 });
      }

      // Stepped ground arcade along selected corner buildings
      if (b.hasArcade) {
        const mbA = poolM.get(400);
        const arcCount = Math.max(2, Math.floor(w / 3.6));
        const arcW = w / arcCount;
        mbA.addArcadeRow(b.x0, yBase, zFront + faceDirZ * 1.15, arcCount, arcW, 3.65, 0.45, 0.52, trimCol, { groundY: 0 });
      }
    }

    nodeMap.set(groupName, scene.addNode({ name: groupName, mesh: grp.index }));
  }

  // Building definitions (5 North + 5 South, stepped 2–5 stories, realistic heights <= 18m)
  const northBuildings = [
    { x0: -29.5, x1: -18.5, depth: 24.0, floors: 3, floorH: 3.55, wallCol: colOchre, trimCol: colCantera, hasBalconies: true, hasLouvers: false, hasArcade: false },
    { x0: -18.5, x1: -6.5, depth: 25.5, floors: 4, floorH: 3.45, wallCol: colTerra, trimCol: colOffWhite, hasBalconies: true, hasLouvers: true, hasArcade: true },
    { x0: -6.5, x1: 6.5, depth: 26.0, floors: 4, floorH: 3.60, wallCol: colSand, trimCol: colCantera, hasBalconies: true, hasLouvers: false, hasArcade: false, hasMainEntrance: true },
    { x0: 6.5, x1: 18.5, depth: 24.5, floors: 3, floorH: 3.65, wallCol: colOffWhite, trimCol: colOchre, hasBalconies: true, hasLouvers: true, hasArcade: false },
    { x0: 18.5, x1: 29.5, depth: 23.5, floors: 2, floorH: 3.85, wallCol: colOchre, trimCol: colTerra, hasBalconies: false, hasLouvers: true, hasArcade: true },
  ];

  const southBuildings = [
    { x0: -29.5, x1: -17.8, depth: 24.0, floors: 4, floorH: 3.45, wallCol: colOffWhite, trimCol: colCantera, hasBalconies: true, hasLouvers: false, hasArcade: true },
    { x0: -17.8, x1: -5.8, depth: 25.0, floors: 3, floorH: 3.55, wallCol: colSand, trimCol: colTerra, hasBalconies: true, hasLouvers: true, hasArcade: false },
    { x0: -5.8, x1: 6.2, depth: 25.5, floors: 4, floorH: 3.55, wallCol: colTerra, trimCol: colSand, hasBalconies: true, hasLouvers: false, hasArcade: false },
    { x0: 6.2, x1: 18.2, depth: 24.5, floors: 3, floorH: 3.60, wallCol: colOchre, trimCol: colOffWhite, hasBalconies: true, hasLouvers: true, hasArcade: true },
    { x0: 18.2, x1: 29.5, depth: 23.5, floors: 2, floorH: 3.80, wallCol: colSand, trimCol: colCantera, hasBalconies: false, hasLouvers: false, hasArcade: false },
  ];

  // 5. North_Facade_Block_Stepped (front facade at Z = -16.0, facing +Z)
  buildFacadeBlock("North_Facade_Block_Stepped", 1, -16.0, northBuildings);

  // 6. South_Facade_Block_Stepped (front facade at Z = +16.0, facing -Z)
  buildFacadeBlock("South_Facade_Block_Stepped", -1, 16.0, southBuildings);

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable portal on +Z facade of North Block!)
  //    Center: X = 0, Z = -16.0 | Opening: 3.8m W x 4.2m H | Hollow depth: 6.2m
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolM = createPrimPool(grp, matConcrete, "entrance_main_cantera");
    const poolF = createPrimPool(grp, matBronze, "entrance_main_bronze_steel");
    const poolT = createPrimPool(grp, matTerracotta, "entrance_main_oak_floor");
    const poolO = createPrimPool(grp, matWarmOled, "entrance_main_warm_coves");

    const portalW = 3.8;
    const portalH = 4.2;
    const depth = 6.2;
    const zFront = -16.0;
    const zBack = zFront - depth; // -22.2
    const yFloor = CURB_H;

    // Polished vestibule floor slab (walkable interior surface)
    poolT.get(40).addBox(0, yFloor + 0.015, zFront - depth * 0.5, portalW + 0.2, 0.03, depth + 0.2, shadeColor(colCantera, 0.92), { groundY: yFloor });
    // Sculpted cantera jamb pilasters framing the opening
    poolM.get(80).addBox(-portalW * 0.5 - 0.18, yFloor + portalH * 0.5, zFront + 0.12, 0.36, portalH, 0.48, colCantera, { groundY: yFloor });
    poolM.get(80).addBox(portalW * 0.5 + 0.18, yFloor + portalH * 0.5, zFront + 0.12, 0.36, portalH, 0.48, colCantera, { groundY: yFloor });
    // Upper transom lintel header above opening
    poolM.get(80).addBox(0, yFloor + portalH + 0.24, zFront + 0.14, portalW + 1.0, 0.48, 0.52, colCantera, { groundY: yFloor });

    // Projecting bronze-trimmed steel & warm-amber marquee canopy
    poolF.get(120).addBox(0, yFloor + portalH + 0.16, zFront + 1.35, portalW + 1.4, 0.18, 2.25, colBronze, { groundY: yFloor });
    poolO.get(48).addBox(0, yFloor + portalH + 0.06, zFront + 1.25, portalW + 0.6, 0.06, 1.85, colAmber, { groundY: yFloor });
    // Tension tie rods supporting canopy
    for (const sx of [-1.95, 1.95]) {
      poolF.get(64).addTube(
        [[sx, yFloor + portalH + 0.24, zFront + 2.15], [sx, yFloor + portalH + 1.25, zFront + 0.18]],
        0.032,
        6,
        colIron,
        { groundY: yFloor }
      );
    }

    // Hollow vestibule interior side walls, coffered ceiling & recessed warm-amber sconces
    poolM.get(64).addBox(-portalW * 0.5 - 0.04, yFloor + portalH * 0.5, zFront - depth * 0.5, 0.08, portalH, depth, shadeColor(colOffWhite, 0.94), { groundY: yFloor });
    poolM.get(64).addBox(portalW * 0.5 + 0.04, yFloor + portalH * 0.5, zFront - depth * 0.5, 0.08, portalH, depth, shadeColor(colOffWhite, 0.94), { groundY: yFloor });
    poolM.get(64).addBox(0, yFloor + portalH - 0.04, zFront - depth * 0.5, portalW + 0.1, 0.08, depth, shadeColor(colOffWhite, 0.90), { groundY: yFloor });
    // Ceiling timber ribs
    for (let rz = zFront - 1.0; rz >= zBack + 0.6; rz -= 1.25) {
      poolT.get(32).addBox(0, yFloor + portalH - 0.14, rz, portalW - 0.08, 0.12, 0.20, colParota, { groundY: yFloor });
      poolO.get(24).addBox(0, yFloor + portalH - 0.10, rz - 0.45, portalW - 0.8, 0.04, 0.12, colAmber, { groundY: yFloor });
    }
    // Inner rear oak/bronze double-door frame at zBack (6.2m deep inside!)
    poolT.get(64).addBox(0, yFloor + 1.45, zBack + 0.10, portalW, 2.90, 0.12, colParota, { groundY: yFloor });
    poolF.get(64).addBox(0, yFloor + 1.45, zBack + 0.17, 0.08, 2.90, 0.06, colBronze, { groundY: yFloor });
    poolF.get(64).addBox(-0.18, yFloor + 1.15, zBack + 0.20, 0.05, 0.52, 0.06, colAmber, { groundY: yFloor });
    poolF.get(64).addBox(0.18, yFloor + 1.15, zBack + 0.20, 0.05, 0.52, 0.06, colAmber, { groundY: yFloor });
    // Upper transom frame above rear door
    poolF.get(40).addBox(0, yFloor + 3.55, zBack + 0.12, portalW, 1.30, 0.08, colIron, { groundY: yFloor });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (Roofs, Parapets, Skylights, Solar, Tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolM = createPrimPool(grp, matFacade, "azoteas_parapets_masonry");
    const poolT = createPrimPool(grp, matTerracotta, "azoteas_clay_tile_roofs");
    const poolF = createPrimPool(grp, matBronze, "azoteas_solar_hvac_steel");
    const poolG = createPrimPool(grp, matWarmGlass, "azoteas_skylight_glazing");

    const allBuildings = [
      ...northBuildings.map((b, i) => ({ ...b, cz: -16.0 - b.depth * 0.5, seed: i + 1 })),
      ...southBuildings.map((b, i) => ({ ...b, cz: 16.0 + b.depth * 0.5, seed: i + 11 })),
    ];

    for (const b of allBuildings) {
      const cx = (b.x0 + b.x1) * 0.5;
      const w = b.x1 - b.x0;
      const ry = CURB_H + b.floors * b.floorH;
      addRooftopEquipment(poolM, poolT, poolF, poolG, cx, ry, b.cz, w, b.depth, {
        colParapet: b.wallCol,
        colCoping: b.trimCol,
        colRoofDeck: b.seed % 2 === 0 ? colOffWhite : shadeColor(colSand, 0.96),
        colTerra,
        colSteel: colCharcoal,
        colCopper,
        colTinaco,
        colGlass: colAmber,
        pitchedFront: b.seed % 3 === 1,
        seed: b.seed,
      });
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (Boulevard Standards, Bollards, Benches, Signs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolF = createPrimPool(grp, matBronze, "streetlamps_bollards_metal");
    const poolO = createPrimPool(grp, matWarmOled, "streetlamps_oled_luminaires");
    const poolT = createPrimPool(grp, matTerracotta, "street_benches_timber");
    const poolM = createPrimPool(grp, matConcrete, "bollard_stone_bases");

    // Boulevard streetlamp standards along North & South banquetas + central median
    const lampPositions = [
      { x: -24, z: -10.2, armDirZ: 1 },
      { x: -8.5, z: -10.2, armDirZ: 1 },
      { x: 8.5, z: -10.2, armDirZ: 1 },
      { x: 24, z: -10.2, armDirZ: 1 },
      { x: -24, z: 10.2, armDirZ: -1 },
      { x: -8.5, z: 10.2, armDirZ: -1 },
      { x: 8.5, z: 10.2, armDirZ: -1 },
      { x: 24, z: 10.2, armDirZ: -1 },
      // Central median double-arm standards
      { x: -21.0, z: 0.0, armDirZ: 0 },
      { x: 0.0, z: 0.0, armDirZ: 0 },
      { x: 21.0, z: 0.0, armDirZ: 0 },
    ];

    for (const l of lampPositions) {
      const h = l.armDirZ === 0 ? 7.6 : 6.4;
      const mbF = poolF.get(160);
      mbF.addCylinder(l.x, CURB_H, l.z, 0.16, 0.12, 0.65, 10, colBronze, { groundY: CURB_H });
      mbF.addCylinder(l.x, CURB_H + 0.65, l.z, 0.095, 0.055, h - 0.65, 10, colCharcoal, { groundY: CURB_H });

      const dirs = l.armDirZ === 0 ? [-1, 1] : [l.armDirZ];
      for (const d of dirs) {
        mbF.addTube(
          [
            [l.x, CURB_H + h - 0.1, l.z],
            [l.x, CURB_H + h + 0.45, l.z + d * 0.55],
            [l.x, CURB_H + h + 0.55, l.z + d * 1.45],
          ],
          0.042,
          6,
          colBronze,
          { groundY: CURB_H }
        );
        mbF.addBox(l.x, CURB_H + h + 0.54, l.z + d * 1.55, 0.42, 0.10, 0.64, colCharcoal, { groundY: CURB_H });
        poolO.get(32).addBox(l.x, CURB_H + h + 0.48, l.z + d * 1.55, 0.34, 0.04, 0.52, colAmber, { groundY: CURB_H });
      }
    }

    // Cast-iron / stone sidewalk bollards protecting corners & entrance
    const bollardCoords = [
      [-28.2, -10.3], [-27.2, -10.3], [27.2, -10.3], [28.2, -10.3],
      [-28.2, 10.3], [-27.2, 10.3], [27.2, 10.3], [28.2, 10.3],
      [-2.8, -14.8], [2.8, -14.8], [-17.0, -10.3], [17.0, -10.3],
    ];
    for (const [bx, bz] of bollardCoords) {
      poolM.get(64).addCylinder(bx, CURB_H, bz, 0.12, 0.10, 0.24, 10, colCantera, { groundY: CURB_H });
      poolF.get(96).addCylinder(bx, CURB_H + 0.24, bz, 0.085, 0.072, 0.68, 10, colBronze, { groundY: CURB_H });
      poolO.get(32).addRing(bx, CURB_H + 0.80, bz, 0.068, 0.076, 0.05, 10, colAmber, { groundY: CURB_H });
    }

    // Timber & cast-iron boulevard benches along North/South banquetas
    const benchCoords = [
      { x: -10.2, z: -13.6, yaw: 0 },
      { x: 10.2, z: -13.6, yaw: 0 },
      { x: -10.2, z: 13.6, yaw: Math.PI },
      { x: 10.2, z: 13.6, yaw: Math.PI },
    ];
    for (const b of benchCoords) {
      poolT.get(64).addBox(b.x, CURB_H + 0.44, b.z, 1.9, 0.07, 0.52, colParota, { yaw: b.yaw, groundY: CURB_H });
      poolT.get(64).addBox(b.x, CURB_H + 0.72, b.z - Math.cos(b.yaw) * 0.22, 1.9, 0.34, 0.06, colParota, { yaw: b.yaw, groundY: CURB_H });
      for (const sx of [-0.75, 0.75]) {
        poolF.get(40).addBox(b.x + sx, CURB_H + 0.22, b.z, 0.08, 0.44, 0.48, colIron, { yaw: b.yaw, groundY: CURB_H });
      }
    }

    // Street-name & transit blade signage at West & East intersections
    for (const [sx, sz] of [[-29.2, -10.4], [29.2, 10.4]]) {
      poolF.get(64).addCylinder(sx, CURB_H, sz, 0.055, 0.055, 3.25, 8, colCharcoal, { groundY: CURB_H });
      poolF.get(32).addBox(sx, CURB_H + 2.95, sz, 1.35, 0.34, 0.06, colSignGreen, { groundY: CURB_H });
      poolO.get(24).addBox(sx, CURB_H + 2.95, sz + (sz < 0 ? 0.036 : -0.036), 1.15, 0.08, 0.02, colOffWhite, { groundY: CURB_H });
      poolF.get(32).addBox(sx, CURB_H + 2.52, sz, 0.06, 0.32, 1.10, colSignGreen, { groundY: CURB_H });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Build Root node containing every NON-root required part + entrance_main (no duplicates!)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootParts = entry.requiredParts.filter((p) => p !== rootName);
  const finalPartNames = nonRootParts.includes("entrance_main")
    ? nonRootParts
    : [...nonRootParts, "entrance_main"];

  const orderedChildren = finalPartNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);

  const streetFrontAzimuthDeg = clamp(entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0, 0, 360);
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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...finalPartNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: -16.0,
        widthM: 3.8,
        heightM: 4.2,
        hollowDepthM: 6.2,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC101();
