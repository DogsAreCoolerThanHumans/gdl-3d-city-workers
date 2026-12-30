#!/usr/bin/env node
/**
 * Wave-7 Corridor Shard Builder: C150
 * Centro Historico Barrio Mexicaltzingo Corredor (Calle Mexicaltzingo, Guadalajara)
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
const SHARD_ID = "C150";
const BUILDER_NAME = "build_C150.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Mexicaltzingo";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : raw.shards ?? raw.items ?? raw.queue ?? [];
  const entry = list.find((s) => s.id === id);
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

function addNormQuadStrip(pool, p00, p10, p11, p01, rgba, opts = {}) {
  pool.get(8).addFlatQuad(p00, p10, p11, p01, rgba, opts);
}

/**
 * Add a recessed window frame with sill, lintel/hood, mullions, and warm tinted glazing.
 * Facing along +Z if dirZ > 0, else -Z.
 */
function addWindowUnit(poolMasonry, poolGlass, poolIron, cx, cy, zFace, w, h, dirZ, wallCol, trimCol, glassCol, ironCol, opts = {}) {
  const d = 0.24;
  const s = dirZ >= 0 ? 1 : -1;
  const zBack = zFace - s * d;
  const zGlass = zFace - s * (d * 0.62);
  const zTrim = zFace + s * 0.06;

  // Recessed interior reveal frame
  const mbM = poolMasonry.get(96);
  const ft = 0.14;
  // Left & right jambs
  mbM.addBox(cx - w * 0.5 + ft * 0.5, cy, zFace - s * d * 0.5, ft, h, d, trimCol, opts);
  mbM.addBox(cx + w * 0.5 - ft * 0.5, cy, zFace - s * d * 0.5, ft, h, d, trimCol, opts);
  // Sill & projecting stone apron
  mbM.addBox(cx, cy - h * 0.5 + ft * 0.45, zFace - s * d * 0.35, w + 0.18, ft * 0.9, d + 0.18, shadeColor(trimCol, 1.05), opts);
  mbM.addBox(cx, cy - h * 0.5 - 0.08, zTrim, w + 0.10, 0.10, 0.12, shadeColor(trimCol, 0.88), opts);
  // Lintel hood
  mbM.addBox(cx, cy + h * 0.5 + 0.09, zTrim + s * 0.03, w + 0.26, 0.18, 0.22, shadeColor(trimCol, 1.04), opts);

  // Glazing pane (dark warm bronze glass)
  const mbG = poolGlass.get(32);
  mbG.addBox(cx, cy, zGlass, Math.max(0.2, w - ft * 2), Math.max(0.2, h - ft * 1.8), 0.05, glassCol, { ...opts, aoStrength: 0.18 });

  // Vertical & horizontal mullions
  const mbI = poolIron.get(64);
  mbI.addBox(cx, cy, zGlass + s * 0.03, 0.05, h - ft * 1.8, 0.06, ironCol, opts);
  mbI.addBox(cx, cy + h * 0.12, zGlass + s * 0.03, w - ft * 2, 0.05, 0.06, ironCol, opts);
  if (opts.lowerMullion) {
    mbI.addBox(cx, cy - h * 0.16, zGlass + s * 0.03, w - ft * 2, 0.045, 0.06, ironCol, opts);
  }
}

/**
 * Add a wrought-iron balcony projecting from facade at zFace with stone slab, brackets, balusters & rails.
 */
function addBalcony(poolMasonry, poolIron, cx, ySlab, zFace, w, proj, dirZ, stoneCol, ironCol, opts = {}) {
  const s = dirZ >= 0 ? 1 : -1;
  const mbM = poolMasonry.get(96);
  const slabCenterZ = zFace + s * (proj * 0.5);
  mbM.addBox(cx, ySlab, slabCenterZ, w, 0.18, proj, stoneCol, opts);
  mbM.addBox(cx, ySlab - 0.11, slabCenterZ, w - 0.08, 0.08, proj - 0.08, shadeColor(stoneCol, 0.88), opts);

  // Sculpted stone corbel brackets
  const bCount = w > 3.2 ? 3 : 2;
  for (let i = 0; i < bCount; i++) {
    const bx = bCount === 1 ? cx : cx - w * 0.36 + (i / (bCount - 1)) * w * 0.72;
    mbM.addBox(bx, ySlab - 0.24, zFace + s * (proj * 0.34), 0.18, 0.22, proj * 0.62, shadeColor(stoneCol, 0.92), opts);
    mbM.addBox(bx, ySlab - 0.40, zFace + s * (proj * 0.18), 0.14, 0.16, proj * 0.32, shadeColor(stoneCol, 0.84), opts);
  }

  // Wrought-iron railing
  const mbI = poolIron.get(512);
  const railH = 0.96;
  const yTop = ySlab + 0.09 + railH;
  const yBot = ySlab + 0.09 + 0.08;
  const zOuter = zFace + s * (proj - 0.06);

  // Top & bottom horizontal rails (front + sides)
  mbI.addBox(cx, yTop, zOuter, w - 0.08, 0.045, 0.045, ironCol, opts);
  mbI.addBox(cx, yBot, zOuter, w - 0.08, 0.04, 0.04, ironCol, opts);
  for (const side of [-1, 1]) {
    const sx = cx + side * (w * 0.5 - 0.05);
    mbI.addBox(sx, yTop, slabCenterZ, 0.045, 0.045, proj - 0.06, ironCol, opts);
    mbI.addBox(sx, yBot, slabCenterZ, 0.04, 0.04, proj - 0.06, ironCol, opts);
    // Corner posts
    mbI.addBox(sx, ySlab + 0.09 + railH * 0.5, zOuter, 0.055, railH, 0.055, ironCol, opts);
  }

  // Vertical balusters
  const nBal = Math.max(6, Math.round((w - 0.2) / 0.17));
  for (let i = 0; i <= nBal; i++) {
    const bx = cx - (w * 0.5 - 0.12) + (i / nBal) * (w - 0.24);
    mbI.addBox(bx, ySlab + 0.09 + railH * 0.5, zOuter, 0.025, railH, 0.025, ironCol, opts);
  }
  const nSide = Math.max(2, Math.round(proj / 0.18));
  for (const side of [-1, 1]) {
    const sx = cx + side * (w * 0.5 - 0.05);
    for (let i = 1; i < nSide; i++) {
      const bz = zFace + s * ((i / nSide) * (proj - 0.08));
      mbI.addBox(sx, ySlab + 0.09 + railH * 0.5, bz, 0.025, railH, 0.025, ironCol, opts);
    }
  }
}

/**
 * Add a solar water heater (angled collector panel + insulated cylindrical tank on rack).
 */
function addSolarHeater(poolMetal, poolGlass, cx, y0, cz, yaw, steelCol, glassCol, accentCol) {
  const mbM = poolMetal.get(256);
  const mbG = poolGlass.get(64);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  // Support frame legs
  for (const lx of [-0.72, 0.72]) {
    const pf = xf(lx, 0.30, 0.65);
    const pb = xf(lx, 0.62, -0.60);
    mbM.addBox(pf[0], pf[1], pf[2], 0.06, 0.60, 0.06, steelCol, { yaw, groundY: y0 });
    mbM.addBox(pb[0], pb[1], pb[2], 0.06, 1.24, 0.06, steelCol, { yaw, groundY: y0 });
  }
  // Insulated horizontal tank (cylinder simulated with box + end caps along X)
  const pt = xf(0, 1.28, -0.60);
  mbM.addBox(pt[0], pt[1], pt[2], 1.72, 0.44, 0.44, accentCol, { yaw, groundY: y0 });
  const pCapL = xf(-0.88, 1.28, -0.60);
  const pCapR = xf(0.88, 1.28, -0.60);
  mbM.addBox(pCapL[0], pCapL[1], pCapL[2], 0.08, 0.38, 0.38, steelCol, { yaw, groundY: y0 });
  mbM.addBox(pCapR[0], pCapR[1], pCapR[2], 0.08, 0.38, 0.38, steelCol, { yaw, groundY: y0 });

  // Angled collector tubes (8 parallel tubes)
  const nTubes = 8;
  for (let i = 0; i < nTubes; i++) {
    const lx = -0.66 + (i / (nTubes - 1)) * 1.32;
    const pTop = xf(lx, 1.18, -0.45);
    const pBot = xf(lx, 0.38, 0.68);
    mbG.addTube([pBot, pTop], 0.036, 6, glassCol, { groundY: y0 });
  }
  // Bottom manifold bar
  const pm = xf(0, 0.38, 0.68);
  mbM.addBox(pm[0], pm[1], pm[2], 1.56, 0.09, 0.12, steelCol, { yaw, groundY: y0 });
}

/**
 * Add a screened HVAC rooftop unit with louvers and top fan ring.
 */
function addHvacUnit(poolMetal, cx, y0, cz, w, h, d, bodyCol, louverCol, groundY) {
  const mb = poolMetal.get(256);
  mb.addBox(cx, y0 + h * 0.5, cz, w, h, d, bodyCol, { groundY });
  // Louver screen slats around front & back
  const nSlats = 4;
  for (let i = 0; i < nSlats; i++) {
    const sy = y0 + 0.20 + (i / (nSlats - 1)) * (h - 0.36);
    mb.addBox(cx, sy, cz + d * 0.5 + 0.03, w - 0.18, 0.06, 0.05, louverCol, { groundY });
    mb.addBox(cx, sy, cz - d * 0.5 - 0.03, w - 0.18, 0.06, 0.05, louverCol, { groundY });
  }
  // Top fan shroud ring
  mb.addRing(cx, y0 + h, cz, Math.min(w, d) * 0.22, Math.min(w, d) * 0.34, 0.14, 14, louverCol, { groundY });
}

/**
 * Add a pyramid/hipped skylight frame + warm amber glass.
 */
function addSkylight(poolMetal, poolGlass, cx, y0, cz, w, d, h, frameCol, glassCol) {
  const mbM = poolMetal.get(128);
  const mbG = poolGlass.get(64);
  const hw = w * 0.5;
  const hd = d * 0.5;
  // Curb base
  mbM.addBox(cx, y0 + 0.18, cz, w + 0.24, 0.36, d + 0.24, frameCol, { groundY: y0 });
  const c00 = [cx - hw, y0 + 0.36, cz - hd];
  const c10 = [cx + hw, y0 + 0.36, cz - hd];
  const c11 = [cx + hw, y0 + 0.36, cz + hd];
  const c01 = [cx - hw, y0 + 0.36, cz + hd];
  const apex = [cx, y0 + 0.36 + h, cz];
  // 4 sloped glass triangles (using degenerate-free 3-vertex via addFlatQuad tri detection)
  mbG.addFlatQuad(c01, c11, apex, apex, glassCol, { groundY: y0, aoStrength: 0.18 });
  mbG.addFlatQuad(c11, c10, apex, apex, glassCol, { groundY: y0, aoStrength: 0.18 });
  mbG.addFlatQuad(c10, c00, apex, apex, glassCol, { groundY: y0, aoStrength: 0.18 });
  mbG.addFlatQuad(c00, c01, apex, apex, glassCol, { groundY: y0, aoStrength: 0.18 });
  // Corner ribs
  for (const pt of [c00, c10, c11, c01]) {
    mbM.addTube([pt, apex], 0.04, 5, frameCol, { groundY: y0 });
  }
}

/**
 * Add an ornamental Guadalajara colonial pedestrian streetlamp.
 */
function addStreetlamp(poolIron, poolEmissive, cx, y0, cz, armDirZ, ironCol, glowCol) {
  const mbI = poolIron.get(512);
  const mbE = poolEmissive.get(160);
  // Lathed cast-iron plinth & flared collar
  mbI.addLathe(
    cx,
    y0,
    cz,
    [
      [0.24, 0.0],
      [0.24, 0.16],
      [0.19, 0.24],
      [0.17, 0.58],
      [0.20, 0.66],
      [0.12, 0.80],
      [0.095, 1.0],
    ],
    12,
    ironCol,
    { groundY: y0 }
  );
  // Tapered main post
  mbI.addCylinder(cx, y0 + 1.0, cz, 0.088, 0.056, 3.35, 10, ironCol, { groundY: y0 });
  // Top finial cap
  mbI.addLathe(
    cx,
    y0 + 4.35,
    cz,
    [[0.10, 0], [0.12, 0.08], [0.06, 0.18], [0.0, 0.30]],
    10,
    ironCol,
    { groundY: y0 }
  );
  // Curved bracket arm extending toward street
  const s = armDirZ >= 0 ? 1 : -1;
  const armPts = [
    [cx, y0 + 3.95, cz],
    [cx, y0 + 4.22, cz + s * 0.28],
    [cx, y0 + 4.32, cz + s * 0.64],
    [cx, y0 + 4.18, cz + s * 0.84],
  ];
  mbI.addTube(armPts, 0.028, 6, ironCol, { groundY: y0 });
  // Lantern housing
  const lx = cx;
  const ly = y0 + 3.96;
  const lz = cz + s * 0.84;
  mbI.addCylinder(lx, ly + 0.16, lz, 0.17, 0.04, 0.14, 8, ironCol, { groundY: y0 });
  mbE.addSphere(lx, ly, lz, 0.13, 0.17, 0.13, 8, 10, glowCol, { groundY: y0, aoStrength: 0.05 });
  mbI.addCylinder(lx, ly - 0.20, lz, 0.04, 0.09, 0.08, 8, ironCol, { groundY: y0 });
}

function addBench(poolWood, poolIron, cx, y0, cz, yaw, woodCol, ironCol) {
  const mbW = poolWood.get(128);
  const mbI = poolIron.get(128);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * c + lz * s, y0 + ly, cz - lx * s + lz * c];

  // 3 iron legs
  for (const lx of [-0.72, 0.0, 0.72]) {
    const p1 = xf(lx, 0.22, -0.18);
    const p2 = xf(lx, 0.22, 0.18);
    const pBack = xf(lx, 0.58, -0.22);
    mbI.addBox(p1[0], p1[1], p1[2], 0.06, 0.44, 0.06, ironCol, { yaw, groundY: y0 });
    mbI.addBox(p2[0], p2[1], p2[2], 0.06, 0.44, 0.06, ironCol, { yaw, groundY: y0 });
    mbI.addBox(pBack[0], pBack[1], pBack[2], 0.05, 0.48, 0.05, ironCol, { yaw, groundY: y0 });
  }
  // Wooden seat slats
  for (let i = 0; i < 3; i++) {
    const lz = -0.14 + i * 0.14;
    const p = xf(0, 0.46, lz);
    mbW.addBox(p[0], p[1], p[2], 1.72, 0.045, 0.10, shadeColor(woodCol, 0.94 + i * 0.04), { yaw, groundY: y0 });
  }
  // Backrest slats
  for (let i = 0; i < 2; i++) {
    const ly = 0.66 + i * 0.15;
    const p = xf(0, ly, -0.22);
    mbW.addBox(p[0], p[1], p[2], 1.72, 0.09, 0.04, shadeColor(woodCol, 0.96 + i * 0.05), { yaw, groundY: y0 });
  }
}

function buildC150() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C150_Centro_Historico_Barrio_Mexicaltzingo_Corredor");

  // Warm Zero-Blue Guadalajara PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Calle_Mexicaltzingo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matConcrete = scene.addMaterial("Concreto_Banqueta_Cantera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matFacade = scene.addMaterial("Fachadas_Barrio_Mexicaltzingo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Teja_Terracota_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
    doubleSided: true,
  });
  const matIron = scene.addMaterial("Herreria_Y_Bronce_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Residencial", {
    baseColorFactor: [0.42, 0.33, 0.22, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Jacaranda_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matEmissive = scene.addMaterial("Luminaria_OLED_Ambar_GDL", {
    baseColorFactor: [1.0, 0.84, 0.48, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.56, 0.14],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json: ["#DFC5A2", "#C9A173", "#8E4B32", "#3A3632", "#2D6A4F", "#FFB74D"]
  const colSand = hexToLinear("#DFC5A2");
  const colOchre = hexToLinear("#C9A173");
  const colTerra = hexToLinear("#8E4B32");
  const colCharcoal = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colAccent = hexToLinear("#D8914E");

  // Derived warm tones (strictly Zero-Blue)
  const colAsphalt = hexToLinear("#2E2A27");
  const colCobble = hexToLinear("#5B4C40");
  const colConcrete = hexToLinear("#C8BFB2");
  const colConcreteLight = hexToLinear("#D8CFC2");
  const colIvory = hexToLinear("#EAE0D0");
  const colSienna = hexToLinear("#A85B3C");
  const colCantera = hexToLinear("#D4B894");
  const colBark = hexToLinear("#4E3524");
  const colJacarandaWarm = hexToLinear("#8C4E62"); // Warm plum-rose jacaranda blossom (zero cool-blue!)
  const colPrimavera = hexToLinear("#E5A93B");
  const colGlass = hexToLinear("#4A3A28");
  const colWood = hexToLinear("#7A4C2C");
  const colSoil = hexToLinear("#3B2B20");
  const colSteelRoof = hexToLinear("#8E8579");
  const colWhiteElasto = hexToLinear("#E5DDD0");

  // Spatial constants: 68m x 18m x 92m centered at XZ (0,0), base strictly at Y=0.000
  const TOTAL_W = 68.0; // X: -34..+34
  const TOTAL_D = 92.0; // Z: -46..+46
  const CURB_H = 0.16;
  const ROAD_HALF_Z = 8.0; // Calle Mexicaltzingo carriageway Z: -8..+8
  const SW_OUTER_X = 30.5; // Sidewalk outer X: -30.5..+30.5
  const SW_OUTER_Z = 42.5; // Sidewalk outer Z: -42.5..-8.0 (North) and +8.0..+42.5 (South)
  const FACADE_N_Z = -12.0; // North block front facade facing +Z
  const FACADE_S_Z = 12.0;  // South block front facade facing -Z
  const BLOCK_REAR_Z = 39.0; // Rear face Z = ±39.0

  // entrance_main spec (on North block facing +Z onto Calle Mexicaltzingo)
  const ENT_W = 3.8;        // >= 2.8m
  const ENT_H = 4.0;        // >= 3.4m (Y: 0.16..4.16)
  const ENT_DEPTH = 6.4;    // >= 4.8m (Z: -12.0..-18.4)
  const ENT_FLOOR_Y = CURB_H;

  const nodeMap = new Map();

  // =========================================================================
  // 1. Sidewalk_Banqueta_016m_BeveledCurb (includes road base at Y=0.000)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Banqueta_016m_BeveledCurb");
    const poolRoad = createPrimPool(grp, matAsphalt, "mexicaltzingo_road_asphalt");
    const poolSW = createPrimPool(grp, matConcrete, "mexicaltzingo_banqueta_016m");
    const poolMark = createPrimPool(grp, matFacade, "mexicaltzingo_crosswalk_stripes");
    const poolIron = createPrimPool(grp, matIron, "mexicaltzingo_manholes");

    // Full parcel asphalt base strictly resting at Y = 0.0000
    const mbR = poolRoad.get(64);
    mbR.addBox(0, 0.008, 0, TOTAL_W, 0.016, TOTAL_D, colAsphalt, { groundY: 0.0 });

    // Subtle crowned center strip along Calle Mexicaltzingo (Z: -8..+8)
    for (let ix = 0; ix < 12; ix++) {
      const x = -TOTAL_W * 0.5 + (ix + 0.5) * (TOTAL_W / 12);
      const cw = TOTAL_W / 12;
      mbR.addBox(x, 0.022, 0, cw, 0.016, 12.0, shadeColor(colAsphalt, 1.06), { groundY: 0.0 });
      // Stone shoulder gutters flanking curbs
      mbR.addBox(x, 0.018, -ROAD_HALF_Z + 0.32, cw, 0.018, 0.64, colCobble, { groundY: 0.0 });
      mbR.addBox(x, 0.018, ROAD_HALF_Z - 0.32, cw, 0.018, 0.64, colCobble, { groundY: 0.0 });
    }

    // Center dashed lane markings (warm ochre) & crosswalk zebra bars
    const mbM = poolMark.get(256);
    for (let x = -28; x <= 28; x += 6.0) {
      mbM.addBox(x, 0.032, 0, 2.8, 0.008, 0.16, colAmber, { groundY: 0.0, aoStrength: 0.12 });
    }
    for (const cx of [-31.8, 31.8]) {
      for (let z = -6.4; z <= 6.4; z += 1.28) {
        mbM.addBox(cx, 0.032, z, 2.2, 0.008, 0.56, colIvory, { groundY: 0.0, aoStrength: 0.14 });
      }
    }
    // Cross-street manhole covers
    const mbI = poolIron.get(128);
    for (const [mx, mz] of [[-16, 2.5], [0, -2.5], [16, 2.5], [-32.2, -22], [32.2, 22]]) {
      mbI.addCylinder(mx, 0.028, mz, 0.42, 0.42, 0.016, 14, colCharcoal, { groundY: 0.0 });
    }

    // North & South 0.16m raised concrete sidewalks (banquetas) with expansion joint grid & beveled curb
    const mbS = poolSW.get(2048);
    const addBlockBanqueta = (zMin, zMax, isNorth) => {
      const zC = (zMin + zMax) * 0.5;
      const dZ = zMax - zMin;
      const wX = SW_OUTER_X * 2;
      // Core sidewalk slab (0.016..0.160m)
      mbS.addBox(0, (CURB_H + 0.016) * 0.5, zC, wX - 0.18, CURB_H - 0.016, dZ - 0.18, colConcrete, { groundY: 0.0 });

      // Beveled curb lip along street edges (Z = ±ROAD_HALF_Z, Z = ±SW_OUTER_Z, X = ±SW_OUTER_X)
      const curbZStreet = isNorth ? zMax : zMin;
      const curbZOuter = isNorth ? zMin : zMax;
      const curbSign = isNorth ? 1 : -1;

      // Street-facing curb segments (segmented for subtle stone tone variation & chamfer)
      const nSegX = 24;
      const segW = wX / nSegX;
      for (let i = 0; i < nSegX; i++) {
        const sx = -SW_OUTER_X + (i + 0.5) * segW;
        const cStone = shadeColor(colConcreteLight, 0.96 + (i % 3) * 0.025);
        // Main curb block
        mbS.addBox(sx, CURB_H * 0.44, curbZStreet - curbSign * 0.12, segW - 0.02, CURB_H * 0.88, 0.24, cStone, { groundY: 0.0 });
        // Chamfered top nosing strip
        mbS.addBox(sx, CURB_H - 0.015, curbZStreet - curbSign * 0.16, segW - 0.02, 0.03, 0.20, shadeColor(cStone, 1.04), { groundY: 0.0 });
        // Rear curb
        mbS.addBox(sx, CURB_H * 0.5, curbZOuter + curbSign * 0.11, segW - 0.02, CURB_H, 0.22, cStone, { groundY: 0.0 });
      }
      // Side curbs along X = ±SW_OUTER_X
      const nSegZ = 14;
      const segD = dZ / nSegZ;
      for (let j = 0; j < nSegZ; j++) {
        const sz = zMin + (j + 0.5) * segD;
        const cStone = shadeColor(colConcreteLight, 0.96 + (j % 3) * 0.025);
        for (const side of [-1, 1]) {
          mbS.addBox(side * (SW_OUTER_X - 0.12), CURB_H * 0.44, sz, 0.24, CURB_H * 0.88, segD - 0.02, cStone, { groundY: 0.0 });
          mbS.addBox(side * (SW_OUTER_X - 0.16), CURB_H - 0.015, sz, 0.20, 0.03, segD - 0.02, shadeColor(cStone, 1.04), { groundY: 0.0 });
        }
      }

      // Decorative front banqueta paving bands (between building facade and curb)
      const bandZ = isNorth ? -10.0 : 10.0;
      for (let ix = -28; ix <= 28; ix += 4.0) {
        const bandCol = (Math.abs(ix) % 8 === 0) ? shadeColor(colCantera, 0.96) : shadeColor(colConcrete, 1.03);
        mbS.addBox(ix, CURB_H + 0.004, bandZ, 3.88, 0.008, 3.6, bandCol, { groundY: CURB_H, aoStrength: 0.18 });
      }
    };

    addBlockBanqueta(-SW_OUTER_Z, -ROAD_HALF_Z, true);
    addBlockBanqueta(ROAD_HALF_Z, SW_OUTER_Z, false);

    nodeMap.set("Sidewalk_Banqueta_016m_BeveledCurb", scene.addNode({ name: "Sidewalk_Banqueta_016m_BeveledCurb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Wheelchair_Tactile_Corner_Ramps (8 corner ADA ramps + tactile domes)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wheelchair_Tactile_Corner_Ramps");
    const poolRamp = createPrimPool(grp, matConcrete, "mexicaltzingo_ramps_concrete");
    const poolTact = createPrimPool(grp, matFacade, "mexicaltzingo_tactile_yellow");

    const corners = [
      // North block corners
      { x: -SW_OUTER_X + 1.1, z: -ROAD_HALF_Z, dirX: -1, dirZ: 1 },
      { x: SW_OUTER_X - 1.1, z: -ROAD_HALF_Z, dirX: 1, dirZ: 1 },
      { x: -SW_OUTER_X + 1.1, z: -SW_OUTER_Z, dirX: -1, dirZ: -1 },
      { x: SW_OUTER_X - 1.1, z: -SW_OUTER_Z, dirX: 1, dirZ: -1 },
      // South block corners
      { x: -SW_OUTER_X + 1.1, z: ROAD_HALF_Z, dirX: -1, dirZ: -1 },
      { x: SW_OUTER_X - 1.1, z: ROAD_HALF_Z, dirX: 1, dirZ: -1 },
      { x: -SW_OUTER_X + 1.1, z: SW_OUTER_Z, dirX: -1, dirZ: 1 },
      { x: SW_OUTER_X - 1.1, z: SW_OUTER_Z, dirX: 1, dirZ: 1 },
    ];

    for (const c of corners) {
      const mbR = poolRamp.get(128);
      const mbT = poolTact.get(256);
      const sz = c.dirZ;
      const rw = 1.8;
      const rl = 1.6;
      // Sloped concrete ramp quad
      const p00 = [c.x - rw * 0.5, CURB_H + 0.008, c.z - sz * rl];
      const p10 = [c.x + rw * 0.5, CURB_H + 0.008, c.z - sz * rl];
      const p11 = [c.x + rw * 0.5, 0.025, c.z + sz * 0.14];
      const p01 = [c.x - rw * 0.5, 0.025, c.z + sz * 0.14];
      if (sz > 0) {
        addNormQuadStrip(poolRamp, p00, p01, p11, p10, colConcreteLight, { groundY: 0.0 });
      } else {
        addNormQuadStrip(poolRamp, p00, p10, p11, p01, colConcreteLight, { groundY: 0.0 });
      }
      // Flared side cheeks
      mbR.addBox(c.x - rw * 0.5 - 0.12, CURB_H * 0.5 + 0.01, c.z - sz * (rl * 0.45), 0.24, CURB_H * 0.72, rl * 0.88, colConcrete, { groundY: 0.0 });
      mbR.addBox(c.x + rw * 0.5 + 0.12, CURB_H * 0.5 + 0.01, c.z - sz * (rl * 0.45), 0.24, CURB_H * 0.72, rl * 0.88, colConcrete, { groundY: 0.0 });

      // Tactile yellow warning mat strip + raised dome grid
      const tz = c.z - sz * 0.28;
      mbT.addBox(c.x, 0.068, tz, rw - 0.16, 0.024, 0.52, colAmber, { groundY: 0.0, aoStrength: 0.15 });
      for (let ix = 0; ix < 6; ix++) {
        for (let iz = 0; iz < 3; iz++) {
          const dx = c.x - (rw * 0.5 - 0.24) + (ix / 5) * (rw - 0.48);
          const dz = tz - 0.16 + iz * 0.16;
          mbT.addBox(dx, 0.085, dz, 0.065, 0.022, 0.065, shadeColor(colAccent, 1.05), { groundY: 0.0 });
        }
      }
    }

    nodeMap.set("Wheelchair_Tactile_Corner_Ramps", scene.addNode({ name: "Wheelchair_Tactile_Corner_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Recessed_Driveway_Aprons (6 recessed cochera aprons along curbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Driveway_Aprons");
    const poolApr = createPrimPool(grp, matConcrete, "mexicaltzingo_driveway_aprons");
    const poolTrim = createPrimPool(grp, matIron, "mexicaltzingo_driveway_guides");

    const driveways = [
      { x: -22.5, zCurb: -ROAD_HALF_Z, dirZ: 1 },
      { x: 22.5, zCurb: -ROAD_HALF_Z, dirZ: 1 },
      { x: -13.5, zCurb: ROAD_HALF_Z, dirZ: -1 },
      { x: 13.5, zCurb: ROAD_HALF_Z, dirZ: -1 },
      { x: 0.0, zCurb: SW_OUTER_Z, dirZ: 1 },
      { x: 0.0, zCurb: -SW_OUTER_Z, dirZ: -1 },
    ];

    for (const dw of driveways) {
      const sz = dw.dirZ;
      const w = 3.6;
      const len = 1.9;
      // Sloped driveway apron cut from curb down to street gutter
      const a00 = [dw.x - w * 0.5, CURB_H + 0.009, dw.zCurb - sz * len];
      const a10 = [dw.x + w * 0.5, CURB_H + 0.009, dw.zCurb - sz * len];
      const a11 = [dw.x + w * 0.5, 0.022, dw.zCurb + sz * 0.16];
      const a01 = [dw.x - w * 0.5, 0.022, dw.zCurb + sz * 0.16];
      if (sz > 0) {
        addNormQuadStrip(poolApr, a00, a01, a11, a10, shadeColor(colCobble, 1.08), { groundY: 0.0 });
      } else {
        addNormQuadStrip(poolApr, a00, a10, a11, a01, shadeColor(colCobble, 1.08), { groundY: 0.0 });
      }
      // Flared wing curbs
      const mbA = poolApr.get(128);
      for (const side of [-1, 1]) {
        mbA.addBox(dw.x + side * (w * 0.5 + 0.22), CURB_H * 0.5 + 0.006, dw.zCurb - sz * len * 0.45, 0.42, CURB_H * 0.78, len * 0.9, colConcreteLight, { groundY: 0.0 });
      }
      // Recessed threshold steel grate strip
      const mbT = poolTrim.get(64);
      mbT.addBox(dw.x, 0.032, dw.zCurb - sz * 0.18, w - 0.12, 0.020, 0.22, colCharcoal, { groundY: 0.0 });
      for (let ix = -1.4; ix <= 1.4; ix += 0.28) {
        mbT.addBox(dw.x + ix, 0.044, dw.zCurb - sz * 0.18, 0.04, 0.012, 0.20, colOchre, { groundY: 0.0 });
      }
    }

    nodeMap.set("Recessed_Driveway_Aprons", scene.addNode({ name: "Recessed_Driveway_Aprons", mesh: grp.index }));
  }

  // =========================================================================
  // 4. OffAsphalt_TreePits_Jacaranda_Primavera (14 sidewalk tree pits + trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("OffAsphalt_TreePits_Jacaranda_Primavera");
    const poolPit = createPrimPool(grp, matConcrete, "mexicaltzingo_tree_pit_curbs");
    const poolGrate = createPrimPool(grp, matIron, "mexicaltzingo_tree_grates");
    const poolTrees = createPrimPool(grp, matBotanical, "mexicaltzingo_jacaranda_primavera");

    // Strictly inside raised banquetas, clear of entrance_main (X=0, Z=-12) and driveway aprons!
    const pits = [
      // North sidewalk (Z = -9.6, strictly inside [-42.5..-8.0])
      [-17.2, -9.6], [-11.4, -9.6], [-5.8, -9.6], [5.8, -9.6], [11.4, -9.6], [17.2, -9.6],
      // South sidewalk (Z = +9.6, strictly inside [+8.0..+42.5])
      [-23.5, 9.6], [-18.2, 9.6], [-6.8, 9.6], [6.8, 9.6], [18.2, 9.6], [23.5, 9.6],
      // Side street pits along X = ±29.0
      [-29.0, -25.0], [29.0, 25.0],
    ];

    for (let i = 0; i < pits.length; i++) {
      const [tx, tz] = pits[i];
      // Cantera stone curb pit frame
      poolPit.get(256).addRing(tx, CURB_H, tz, 0.72, 1.02, 0.22, 16, colCantera, { groundY: CURB_H });
      // Dark soil bed inside pit
      poolPit.get(64).addCylinder(tx, CURB_H, tz, 0.70, 0.70, 0.05, 14, colSoil, { groundY: CURB_H });
      // Cast-iron decorative tree grate ring
      poolGrate.get(256).addRing(tx, CURB_H + 0.05, tz, 0.34, 0.71, 0.025, 14, colCharcoal, { groundY: CURB_H });

      // Alternate Jacaranda (warm plum-rose blossom), Primavera (golden), and Laurel (jade green)
      const foliageCol = i % 3 === 0 ? colPrimavera : i % 3 === 1 ? colJacarandaWarm : colJade;
      const treeH = 7.4 + (i % 3) * 0.95;
      poolTrees.get(4000).addTreeCluster(
        tx,
        CURB_H + 0.04,
        tz,
        1,
        0.5,
        treeH,
        colBark,
        foliageCol,
        {
          seed: 1500 + i * 71,
          trunkSegs: 7,
          canopyLatSegs: 7,
          canopyLonSegs: 9,
          groundY: CURB_H,
        }
      );
    }

    nodeMap.set("OffAsphalt_TreePits_Jacaranda_Primavera", scene.addNode({ name: "OffAsphalt_TreePits_Jacaranda_Primavera", mesh: grp.index }));
  }

  // =========================================================================
  // 5. North_Facade_Block_Stepped (5 stepped bays, Z: -39..-12, facing +Z)
  //    Central bay splits around hollow walkable entrance_main at X=0, Z=-12!
  // =========================================================================
  const northBays = [
    { x0: -27.5, x1: -16.5, h: 10.6, col: colSand, trim: colCantera, accent: colTerra, floors: 3, style: "colonial" },
    { x0: -16.5, x1: -5.5,  h: 13.6, col: colOchre, trim: colIvory, accent: colCharcoal, floors: 4, style: "arcade" },
    { x0: -5.5,  x1: 5.5,   h: 16.0, col: colIvory, trim: colCantera, accent: colTerra, floors: 4, style: "portal", isPortal: true },
    { x0: 5.5,   x1: 16.5,  h: 12.8, col: colSienna, trim: colSand, accent: colCharcoal, floors: 3, style: "arcade" },
    { x0: 16.5,  x1: 27.5,  h: 9.8,  col: colSand, trim: colIvory, accent: colJade, floors: 2, style: "colonial" },
  ];

  // =========================================================================
  // 6. South_Facade_Block_Stepped (5 stepped bays, Z: +12..+39, facing -Z)
  // =========================================================================
  const southBays = [
    { x0: -27.5, x1: -16.5, h: 9.6,  col: colOchre, trim: colIvory, accent: colTerra, floors: 2, style: "colonial" },
    { x0: -16.5, x1: -5.5,  h: 13.2, col: colIvory, trim: colCantera, accent: colCharcoal, floors: 3, style: "arcade" },
    { x0: -5.5,  x1: 5.5,   h: 15.6, col: colTerra, trim: colSand, accent: colIvory, floors: 4, style: "colonial" },
    { x0: 5.5,   x1: 16.5,  h: 11.4, col: colSand, trim: colCantera, accent: colJade, floors: 3, style: "arcade" },
    { x0: 16.5,  x1: 27.5,  h: 14.0, col: colOchre, trim: colIvory, accent: colTerra, floors: 4, style: "colonial" },
  ];

  function buildFacadeBlock(groupName, bays, isNorth) {
    const grp = scene.createMeshGroup(groupName);
    const poolM = createPrimPool(grp, matFacade, `${groupName}_masonry`);
    const poolG = createPrimPool(grp, matGlass, `${groupName}_glass`);
    const poolI = createPrimPool(grp, matIron, `${groupName}_ironwork`);

    const dirZ = isNorth ? 1 : -1;
    const zFront = isNorth ? FACADE_N_Z : FACADE_S_Z;
    const zRear = isNorth ? -BLOCK_REAR_Z : BLOCK_REAR_Z;
    const zCenter = (zFront + zRear) * 0.5;
    const depth = Math.abs(zRear - zFront);

    for (let bi = 0; bi < bays.length; bi++) {
      const bay = bays[bi];
      const w = bay.x1 - bay.x0;
      const cx = (bay.x0 + bay.x1) * 0.5;
      const h = bay.h;
      const mbM = poolM.get(1024);

      if (bay.isPortal) {
        // HOLLOW WALKABLE PORTAL: Split central bay cleanly around entrance_main
        // Opening X: [-ENT_W/2, +ENT_W/2], Y: [CURB_H, CURB_H + ENT_H], Z: [-12.0, -12.0 - ENT_DEPTH]
        const halfOpen = ENT_W * 0.5;
        const leftW = halfOpen - (-w * 0.5);
        const rightW = (w * 0.5) - halfOpen;
        const openTopY = CURB_H + ENT_H;

        // Rear solid mass behind vestibule (Z: zRear .. zFront - ENT_DEPTH)
        const rearZ1 = zFront - dirZ * ENT_DEPTH;
        const rearD = Math.abs(rearZ1 - zRear);
        const rearZc = (zRear + rearZ1) * 0.5;
        mbM.addBox(cx, (CURB_H + h) * 0.5, rearZc, w, h - CURB_H, rearD, bay.col, { groundY: CURB_H });

        // Left flanking wing alongside vestibule
        const leftCx = cx - w * 0.5 + leftW * 0.5;
        const vestZc = zFront - dirZ * (ENT_DEPTH * 0.5);
        mbM.addBox(leftCx, (CURB_H + h) * 0.5, vestZc, leftW, h - CURB_H, ENT_DEPTH, bay.col, { groundY: CURB_H });

        // Right flanking wing alongside vestibule
        const rightCx = cx + w * 0.5 - rightW * 0.5;
        mbM.addBox(rightCx, (CURB_H + h) * 0.5, vestZc, rightW, h - CURB_H, ENT_DEPTH, bay.col, { groundY: CURB_H });

        // Upper transom / floors strictly ABOVE the doorway opening (Y: openTopY .. h)
        const upperH = h - openTopY;
        mbM.addBox(cx, openTopY + upperH * 0.5, vestZc, ENT_W + 0.04, upperH, ENT_DEPTH, bay.col, { groundY: CURB_H });

        // Plinth base split around doorway (left & right only!)
        mbM.addBox(leftCx, CURB_H + 0.45, zFront + dirZ * 0.08, leftW, 0.9, 0.16, shadeColor(bay.trim, 0.88), { groundY: CURB_H });
        mbM.addBox(rightCx, CURB_H + 0.45, zFront + dirZ * 0.08, rightW, 0.9, 0.16, shadeColor(bay.trim, 0.88), { groundY: CURB_H });

        // Upper cornice & stringcourse strictly ABOVE doorway (never crossing entrance!)
        mbM.addCorniceProfile(cx, h - 0.55, zFront + dirZ * 0.04, w + 0.24, 0.42, null, bay.trim, {
          yaw: isNorth ? 0 : Math.PI,
          height: 0.56,
          groundY: CURB_H,
        });
        mbM.addBox(cx, openTopY + 0.32, zFront + dirZ * 0.10, w + 0.12, 0.24, 0.24, bay.trim, { groundY: CURB_H });
        mbM.addBox(cx, h * 0.54, zFront + dirZ * 0.08, w + 0.10, 0.18, 0.18, bay.trim, { groundY: CURB_H });
      } else {
        // Solid main building mass resting cleanly at CURB_H
        mbM.addBox(cx, (CURB_H + h) * 0.5, zCenter, w, h - CURB_H, depth, bay.col, { groundY: CURB_H });
        // Stone plinth base
        mbM.addBox(cx, CURB_H + 0.45, zFront + dirZ * 0.08, w, 0.9, 0.16, shadeColor(bay.trim, 0.88), { groundY: CURB_H });
        // Ground-floor arcade or recessed arches
        if (bay.style === "arcade") {
          mbM.addArcadeRow(cx, CURB_H, zFront + dirZ * 0.42, 3, w / 3.05, 4.1, 0.84, 0.52, bay.trim, {
            yaw: isNorth ? 0 : Math.PI,
            segs: 12,
            keystone: true,
            groundY: CURB_H,
          });
        } else {
          // Ground floor storefront arched windows / doors
          for (const wxOff of [-w * 0.28, 0, w * 0.28]) {
            addWindowUnit(poolM, poolG, poolI, cx + wxOff, CURB_H + 2.0, zFront, 1.85, 2.75, dirZ, bay.col, bay.trim, colGlass, colCharcoal, { lowerMullion: true });
          }
        }
        // Horizontal molding belt course & roofline cornice
        mbM.addBox(cx, CURB_H + 4.25, zFront + dirZ * 0.09, w + 0.10, 0.22, 0.22, bay.trim, { groundY: CURB_H });
        mbM.addCorniceProfile(cx, h - 0.52, zFront + dirZ * 0.04, w + 0.24, 0.40, null, bay.trim, {
          yaw: isNorth ? 0 : Math.PI,
          height: 0.52,
          groundY: CURB_H,
        });
      }

      // Upper story recessed windows & wrought-iron balconies
      const floorH = 3.25;
      for (let f = 1; f < bay.floors; f++) {
        const wy = CURB_H + 4.55 + (f - 1) * floorH + 1.35;
        if (wy + 1.05 > h - 0.7) continue;
        const winPositions = [-w * 0.30, 0, w * 0.30];
        for (const wxOff of winPositions) {
          addWindowUnit(poolM, poolG, poolI, cx + wxOff, wy, zFront, 1.55, 2.05, dirZ, bay.col, bay.trim, colGlass, colCharcoal, { groundY: CURB_H });
        }
        // Add authentic wrought-iron balconies on floors 2 & 3
        if (f === 1 || (f === 2 && bi % 2 === 0)) {
          if (bay.isPortal && f === 1) {
            // Wide central Juliet balcony above entrance_main marquee
            addBalcony(poolM, poolI, cx, wy - 1.12, zFront, 3.8, 0.92, dirZ, bay.trim, colCharcoal, { groundY: CURB_H });
          } else {
            for (const bxOff of [-w * 0.30, w * 0.30]) {
              addBalcony(poolM, poolI, cx + bxOff, wy - 1.12, zFront, 2.15, 0.82, dirZ, bay.trim, colCharcoal, { groundY: CURB_H });
            }
          }
        }
      }

      // Corner pilasters on every bay seam
      for (const px of [bay.x0 + 0.24, bay.x1 - 0.24]) {
        mbM.addBox(px, (CURB_H + h) * 0.5, zFront + dirZ * 0.08, 0.44, h - CURB_H - 0.3, 0.16, shadeColor(bay.trim, 0.96), { groundY: CURB_H });
      }
      // Subtle rear facade windows (so asset looks finished from 360°)
      for (let f = 1; f < Math.min(3, bay.floors); f++) {
        const wy = CURB_H + 4.4 + (f - 1) * 3.2 + 1.2;
        if (wy + 0.9 > h - 0.6) continue;
        for (const wxOff of [-w * 0.26, w * 0.26]) {
          addWindowUnit(poolM, poolG, poolI, cx + wxOff, wy, zRear, 1.4, 1.7, -dirZ, bay.col, bay.trim, colGlass, colCharcoal, { groundY: CURB_H });
        }
      }
      // Side walls on outermost bays
      if (bi === 0 || bi === bays.length - 1) {
        const sideX = bi === 0 ? bay.x0 : bay.x1;
        const sDir = bi === 0 ? -1 : 1;
        for (let z = zFront - dirZ * 4.5; Math.abs(z - zRear) > 4.0; z -= dirZ * 6.0) {
          mbM.addBox(sideX + sDir * 0.06, CURB_H + 4.2, z, 0.14, 0.22, 4.4, bay.trim, { groundY: CURB_H });
          poolG.get(16).addBox(sideX + sDir * 0.04, CURB_H + 6.4, z, 0.08, 1.8, 1.4, colGlass, { groundY: CURB_H });
        }
      }
    }

    nodeMap.set(groupName, scene.addNode({ name: groupName, mesh: grp.index }));
  }

  buildFacadeBlock("North_Facade_Block_Stepped", northBays, true);
  buildFacadeBlock("South_Facade_Block_Stepped", southBays, false);

  // =========================================================================
  // 7. entrance_main (TRUE OPEN walkable portal on North block at X=0, Z=-12, facing +Z)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolM = createPrimPool(grp, matFacade, "entrance_main_cantera");
    const poolI = createPrimPool(grp, matIron, "entrance_main_marquee_iron");
    const poolG = createPrimPool(grp, matGlass, "entrance_main_canopy_glass");
    const poolE = createPrimPool(grp, matEmissive, "entrance_main_sconces");

    const mbM = poolM.get(1024);
    const zF = FACADE_N_Z;
    const zIn = zF - ENT_DEPTH; // -18.4
    const y0 = ENT_FLOOR_Y;
    const halfW = ENT_W * 0.5;

    // Walkable vestibule floor tile (flush with 0.16m banqueta)
    mbM.addBox(0, y0 - 0.02, (zF + zIn) * 0.5, ENT_W + 0.2, 0.06, ENT_DEPTH + 0.2, shadeColor(colCantera, 0.92), { groundY: 0.0 });
    // Geometric floor inlay strips inside vestibule
    for (let z = zF - 0.8; z > zIn + 0.6; z -= 1.2) {
      mbM.addBox(0, y0 + 0.014, z, ENT_W - 0.4, 0.01, 0.14, colTerra, { groundY: y0 });
    }

    // Interior vestibule left & right stone walls + wainscoting + ceiling ribs
    for (const side of [-1, 1]) {
      const wx = side * (halfW + 0.08);
      mbM.addBox(wx, y0 + ENT_H * 0.5, (zF + zIn) * 0.5, 0.16, ENT_H, ENT_DEPTH, shadeColor(colIvory, 0.95), { groundY: y0 });
      // Wainscoting base
      mbM.addBox(side * (halfW - 0.02), y0 + 0.6, (zF + zIn) * 0.5, 0.06, 1.2, ENT_DEPTH - 0.1, colOchre, { groundY: y0 });
      // Interior wall sconces (warm amber)
      for (const sz of [zF - 1.8, zF - 4.4]) {
        poolI.get(64).addBox(side * (halfW - 0.08), y0 + 2.55, sz, 0.10, 0.26, 0.14, colCharcoal, { groundY: y0 });
        poolE.get(64).addSphere(side * (halfW - 0.16), y0 + 2.65, sz, 0.10, 0.12, 0.10, 8, 8, colAmber, { groundY: y0, aoStrength: 0.05 });
      }
    }

    // Vestibule back wall (closes the 6.4m deep foyer at Z=-18.4 with an inset timber portal accent)
    mbM.addBox(0, y0 + ENT_H * 0.5, zIn - 0.08, ENT_W + 0.24, ENT_H + 0.2, 0.18, shadeColor(colIvory, 0.88), { groundY: y0 });
    poolI.get(128).addBox(0, y0 + 1.55, zIn + 0.04, 2.2, 3.1, 0.10, colWood, { groundY: y0 });
    poolG.get(64).addBox(0, y0 + 3.4, zIn + 0.05, 2.2, 0.55, 0.06, colGlass, { groundY: y0 });

    // Coffered ceiling inside vestibule (strictly above ENT_H)
    mbM.addBox(0, y0 + ENT_H + 0.08, (zF + zIn) * 0.5, ENT_W + 0.2, 0.16, ENT_DEPTH + 0.2, shadeColor(colIvory, 0.86), { groundY: y0 });
    for (let rz = zF - 1.0; rz > zIn + 0.5; rz -= 1.6) {
      mbM.addBox(0, y0 + ENT_H - 0.08, rz, ENT_W, 0.18, 0.20, colCantera, { groundY: y0 });
    }
    // Hanging warm-amber pendant globe at center of vestibule
    poolI.get(64).addCylinder(0, y0 + ENT_H - 0.65, zF - ENT_DEPTH * 0.5, 0.03, 0.03, 0.65, 8, colCharcoal, { groundY: y0 });
    poolE.get(128).addSphere(0, y0 + ENT_H - 0.78, zF - ENT_DEPTH * 0.5, 0.20, 0.20, 0.20, 10, 12, colAmber, { groundY: y0, aoStrength: 0.05 });

    // Exterior sculpted cantera pilasters & proud arch/lintel framing the portal (strictly outside opening!)
    for (const side of [-1, 1]) {
      const px = side * (halfW + 0.34);
      mbM.addBox(px, y0 + 0.32, zF + 0.24, 0.68, 0.64, 0.48, shadeColor(colCantera, 0.90), { groundY: y0 });
      mbM.addBox(px, y0 + 2.1, zF + 0.20, 0.56, 3.55, 0.40, colCantera, { groundY: y0 });
      mbM.addBox(px, y0 + 4.02, zF + 0.24, 0.72, 0.32, 0.48, shadeColor(colCantera, 1.04), { groundY: y0 });
    }
    // Proud stone lintel & keystone block strictly above Y = y0 + ENT_H
    mbM.addBox(0, y0 + ENT_H + 0.22, zF + 0.22, ENT_W + 1.4, 0.44, 0.46, colCantera, { groundY: y0 });
    mbM.addBox(0, y0 + ENT_H + 0.34, zF + 0.36, 0.56, 0.64, 0.28, shadeColor(colCantera, 1.06), { groundY: y0 });

    // Projecting wrought-iron + amber glass marquee canopy over sidewalk
    const canY = y0 + ENT_H + 0.38;
    const canD = 2.15;
    const canW = ENT_W + 1.5;
    const mbI = poolI.get(256);
    mbI.addBox(0, canY, zF + canD * 0.5, canW, 0.14, canD, colCharcoal, { groundY: y0 });
    mbI.addBox(0, canY + 0.12, zF + canD - 0.06, canW + 0.10, 0.12, 0.10, colAccent, { groundY: y0 });
    poolG.get(64).addBox(0, canY + 0.04, zF + canD * 0.5, canW - 0.32, 0.05, canD - 0.24, colGlass, { groundY: y0 });
    // Angled tension rods supporting marquee
    for (const side of [-1, 1]) {
      mbI.addTube([[side * (halfW + 0.3), canY + 1.15, zF + 0.12], [side * (halfW + 0.3), canY + 0.06, zF + canD - 0.25]], 0.032, 6, colCharcoal, { groundY: y0 });
      // Warm marquee soffit downlights
      poolE.get(64).addCylinder(side * 1.1, canY - 0.09, zF + 1.1, 0.10, 0.10, 0.05, 10, colAmber, { groundY: y0, aoStrength: 0.05 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Terracotta_White_Azoteas_Parapets (rooftop decks, tile roofs, skylights, solar, tinacos, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_White_Azoteas_Parapets");
    const poolDeck = createPrimPool(grp, matFacade, "mexicaltzingo_azotea_parapets");
    const poolTile = createPrimPool(grp, matTerracotta, "mexicaltzingo_terracotta_teja");
    const poolMet = createPrimPool(grp, matIron, "mexicaltzingo_rooftop_hvac_solar");
    const poolGl = createPrimPool(grp, matGlass, "mexicaltzingo_skylights_collectors");

    const allBlocks = [
      { bays: northBays, zMin: -BLOCK_REAR_Z, zMax: FACADE_N_Z, isNorth: true },
      { bays: southBays, zMin: FACADE_S_Z, zMax: BLOCK_REAR_Z, isNorth: false },
    ];

    for (const blk of allBlocks) {
      const zC = (blk.zMin + blk.zMax) * 0.5;
      const dZ = blk.zMax - blk.zMin;
      const frontZ = blk.isNorth ? blk.zMax : blk.zMin;
      const backZ = blk.isNorth ? blk.zMin : blk.zMax;
      const dirZ = blk.isNorth ? 1 : -1;

      for (let i = 0; i < blk.bays.length; i++) {
        const bay = blk.bays[i];
        const w = bay.x1 - bay.x0;
        const cx = (bay.x0 + bay.x1) * 0.5;
        const ry = bay.h;
        const mbD = poolDeck.get(512);

        // White elastomeric azotea slab
        mbD.addBox(cx, ry + 0.08, zC, w - 0.16, 0.16, dZ - 0.16, colWhiteElasto, { groundY: ry });

        // Stepped perimeter parapet walls + terracotta coping cap
        const parH = 0.85 + (i % 2) * 0.25;
        const pt = 0.34;
        mbD.addBox(cx, ry + parH * 0.5, frontZ - dirZ * pt * 0.5, w, parH, pt, bay.col, { groundY: ry });
        mbD.addBox(cx, ry + parH * 0.5, backZ + dirZ * pt * 0.5, w, parH, pt, bay.col, { groundY: ry });
        mbD.addBox(bay.x0 + pt * 0.5, ry + parH * 0.5, zC, pt, parH, dZ, bay.col, { groundY: ry });
        mbD.addBox(bay.x1 - pt * 0.5, ry + parH * 0.5, zC, pt, parH, dZ, bay.col, { groundY: ry });

        // Terracotta coping strip along front & rear parapets
        const mbT = poolTile.get(1024);
        mbT.addBox(cx, ry + parH + 0.06, frontZ - dirZ * pt * 0.5, w + 0.08, 0.12, pt + 0.12, colTerra, { groundY: ry });
        mbT.addBox(cx, ry + parH + 0.06, backZ + dirZ * pt * 0.5, w + 0.08, 0.12, pt + 0.12, colTerra, { groundY: ry });

        // Pitched terracotta barrel-tile (teja de barro) accent roofs along front half of alternating bays
        if (i % 2 === 0) {
          mbT.addPitchedTileRoof(
            cx,
            ry + 0.18,
            frontZ - dirZ * 4.2,
            w - 1.2,
            1.15,
            6.2,
            colTerra,
            { ridgeAlong: "x", tilePitch: 0.55, maxCourses: 16, overhang: 0.25, groundY: ry }
          );
        }

        // Staircase penthouse box (cubo de escalera) near rear center
        const phX = cx + (i % 2 === 0 ? -2.2 : 2.2);
        const phZ = backZ + dirZ * 4.8;
        mbD.addBox(phX, ry + 1.2, phZ, 3.2, 2.2, 3.4, shadeColor(colWhiteElasto, 0.94), { groundY: ry });
        mbT.addBox(phX, ry + 2.36, phZ, 3.4, 0.14, 3.6, colTerra, { groundY: ry });

        // Pyramid skylight centered on azotea
        addSkylight(poolMet, poolGl, cx, ry + 0.16, zC, 2.6, 2.4, 0.85, colCharcoal, colGlass);

        // Solar water heater angled south (+Z) for sun exposure
        addSolarHeater(poolMet, poolGl, cx + (i % 2 === 0 ? 2.4 : -2.4), ry + 0.16, zC - dirZ * 4.6, 0, colSteelRoof, colGlass, colWhiteElasto);

        // Tinaco (cylindrical water tank on masonry stand)
        const tx = cx + (i % 2 === 0 ? 3.2 : -3.2);
        const tz = backZ + dirZ * 4.5;
        mbD.addBox(tx, ry + 0.42, tz, 1.3, 0.52, 1.3, colConcrete, { groundY: ry });
        poolMet.get(256).addLathe(
          tx,
          ry + 0.68,
          tz,
          [[0.52, 0], [0.55, 0.45], [0.52, 0.85], [0.55, 1.15], [0.22, 1.38], [0.0, 1.44]],
          14,
          colCharcoal,
          { groundY: ry + 0.68 }
        );

        // Screened HVAC unit
        addHvacUnit(poolMet, cx - (i % 2 === 0 ? 2.5 : -2.5), ry + 0.16, zC + dirZ * 4.8, 1.7, 1.05, 1.25, colSteelRoof, colCharcoal, ry);
      }
    }

    nodeMap.set("Terracotta_White_Azoteas_Parapets", scene.addNode({ name: "Terracotta_White_Azoteas_Parapets", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Streetlamps_Bollards_Signage (lamps, bollards, benches, street signs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Streetlamps_Bollards_Signage");
    const poolIron = createPrimPool(grp, matIron, "mexicaltzingo_street_iron");
    const poolWood = createPrimPool(grp, matTerracotta, "mexicaltzingo_bench_wood");
    const poolSign = createPrimPool(grp, matFacade, "mexicaltzingo_street_signs");
    const poolGlow = createPrimPool(grp, matEmissive, "mexicaltzingo_lamp_globes");

    // 12 ornamental streetlamps along North & South Calle Mexicaltzingo curbs
    const lampXs = [-25.5, -14.5, -3.5, 3.5, 14.5, 25.5];
    for (const lx of lampXs) {
      addStreetlamp(poolIron, poolGlow, lx, CURB_H, -ROAD_HALF_Z - 0.65, 1, colCharcoal, colAmber);
      addStreetlamp(poolIron, poolGlow, lx, CURB_H, ROAD_HALF_Z + 0.65, -1, colCharcoal, colAmber);
    }

    // Cast-iron bollards flanking entrance_main and at all 4 main street corners
    const bollards = [
      [-2.8, -8.7], [2.8, -8.7], [-2.2, -10.8], [2.2, -10.8],
      [-29.6, -8.6], [-28.0, -8.6], [28.0, -8.6], [29.6, -8.6],
      [-29.6, 8.6], [-28.0, 8.6], [28.0, 8.6], [29.6, 8.6],
    ];
    for (const [bx, bz] of bollards) {
      const mbI = poolIron.get(160);
      mbI.addLathe(
        bx,
        CURB_H,
        bz,
        [[0.12, 0], [0.11, 0.14], [0.095, 0.72], [0.11, 0.80], [0.08, 0.90], [0.0, 0.94]],
        12,
        colCharcoal,
        { groundY: CURB_H }
      );
      mbI.addRing(bx, CURB_H + 0.62, bz, 0.088, 0.105, 0.055, 12, colAccent, { groundY: CURB_H });
    }

    // 6 parota + wrought-iron sidewalk benches
    const benches = [
      [-14.2, -10.8, 0], [14.2, -10.8, 0],
      [-12.0, 10.8, Math.PI], [0.0, 10.8, Math.PI], [12.0, 10.8, Math.PI],
      [29.0, -18.0, Math.PI * 0.5],
    ];
    for (const [bx, bz, byaw] of benches) {
      addBench(poolWood, poolIron, bx, CURB_H, bz, byaw, colWood, colCharcoal);
    }

    // Corner street signage posts (Calle Mexicaltzingo)
    for (const [sx, sz] of [[-29.2, -9.8], [29.2, 9.8]]) {
      const mbI = poolIron.get(128);
      const mbS = poolSign.get(64);
      mbI.addCylinder(sx, CURB_H, sz, 0.055, 0.045, 3.1, 10, colCharcoal, { groundY: CURB_H });
      mbS.addBox(sx + 0.42, CURB_H + 2.85, sz, 0.92, 0.24, 0.05, colAccent, { groundY: CURB_H });
      mbS.addBox(sx, CURB_H + 2.55, sz + 0.42, 0.05, 0.24, 0.88, colIvory, { groundY: CURB_H });
    }

    nodeMap.set("Streetlamps_Bollards_Signage", scene.addNode({ name: "Streetlamps_Bollards_Signage", mesh: grp.index }));
  }

  // Assemble exact root hierarchy (all requiredParts + entrance_main, no duplicate names)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const nonRootRequired = entry.requiredParts.filter((p) => p !== rootName);
  const childNames = nonRootRequired.includes("entrance_main")
    ? nonRootRequired
    : [...nonRootRequired, "entrance_main"];

  const childNodeIndices = childNames.map((name) => {
    const idx = nodeMap.get(name);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${name}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;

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
    yawDeg: entry.yawDeg ?? 0.0,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...childNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: FACADE_N_Z,
        widthM: ENT_W,
        heightM: ENT_H,
        hollowDepthM: ENT_DEPTH,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildC150();
