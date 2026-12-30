#!/usr/bin/env node
/**
 * Wave 5 Landmark Shard Builder: L83
 * Hotel Westin Guadalajara Fachada Expo (Av. de las Rosas)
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
const SHARD_ID = "L83";
const BUILDER_NAME = "build_L83.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. de las Rosas";
const TAU = Math.PI * 2;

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
    get(neededVerts = 1024) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
      }
      return current;
    },
  };
}

/** Deterministic pseudo-random generator for natural tree/paver variation */
function makeRng(seed = 8301) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function addBeveledBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  const mb = pool.get(36);
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

/** Build a finely subdivided architectural panel for subtle facade AO/shading */
function addDetailedSlab(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  const mb = pool.get(32);
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

/** Add a clean vertical fluted or chamfered pilaster with base plinth and capital */
function addSculptedPilaster(pool, cx, y0, cz, w, d, h, rgba, trimRgba) {
  const mb = pool.get(160);
  // Base plinth
  mb.addBox(cx, y0 + 0.16, cz, w + 0.14, 0.32, d + 0.12, trimRgba, { groundY: 0, aoStrength: 0.42 });
  // Lower shaft collar
  mb.addBox(cx, y0 + 0.38, cz, w + 0.06, 0.12, d + 0.06, trimRgba, { groundY: 0, aoStrength: 0.36 });
  // Main shaft with subtle reveal rib
  mb.addBox(cx, y0 + 0.44 + (h - 0.82) * 0.5, cz, w, h - 0.82, d, rgba, { groundY: 0, aoStrength: 0.32 });
  // Capital collar & abacus
  mb.addBox(cx, y0 + h - 0.32, cz, w + 0.08, 0.12, d + 0.06, trimRgba, { groundY: 0, aoStrength: 0.25 });
  mb.addBox(cx, y0 + h - 0.13, cz, w + 0.16, 0.26, d + 0.14, trimRgba, { groundY: 0, aoStrength: 0.24 });
}

/** Add a multi-blade horizontal louver sunshade screen */
function addLouverScreen(pool, cx, y0, cz, width, height, depth, count, rgba, orientX = true) {
  const mb = pool.get(count * 28 + 64);
  const step = height / (count + 1);
  for (let i = 1; i <= count; i++) {
    const ly = y0 + i * step;
    if (orientX) {
      mb.addBox(cx, ly, cz, width, 0.055, depth, rgba, { groundY: 0, aoStrength: 0.26 });
    } else {
      mb.addBox(cx, ly, cz, depth, 0.055, width, rgba, { groundY: 0, aoStrength: 0.26 });
    }
  }
  // Vertical end mullions
  const off = width * 0.5;
  if (orientX) {
    mb.addBox(cx - off + 0.04, y0 + height * 0.5, cz, 0.08, height, depth * 0.85, rgba);
    mb.addBox(cx + off - 0.04, y0 + height * 0.5, cz, 0.08, height, depth * 0.85, rgba);
  } else {
    mb.addBox(cx, y0 + height * 0.5, cz - off + 0.04, depth * 0.85, height, 0.08, rgba);
    mb.addBox(cx, y0 + height * 0.5, cz + off - 0.04, depth * 0.85, height, 0.08, rgba);
  }
}

/** Add a detailed recessed window bay with bronze frame, mullion cross, and tinted glass */
function addWindowBay(glassPool, framePool, cx, y0, cz, bayW, bayH, faceNormal, colGlass, colFrame, colDark) {
  const isZ = faceNormal === "+Z" || faceNormal === "-Z";
  const sign = faceNormal === "+Z" || faceNormal === "+X" ? 1 : -1;
  const gOff = sign * -0.18;
  const fOff = sign * -0.05;
  const fw = 0.09;

  // Recessed glass sheet
  const gm = glassPool.get(32);
  if (isZ) {
    gm.addBox(cx, y0 + bayH * 0.5, cz + gOff, bayW - 0.14, bayH - 0.14, 0.06, colGlass, { groundY: 0, aoStrength: 0.18 });
  } else {
    gm.addBox(cx + gOff, y0 + bayH * 0.5, cz, 0.06, bayH - 0.14, bayW - 0.14, colGlass, { groundY: 0, aoStrength: 0.18 });
  }

  // Outer perimeter frame + center vertical mullion + horizontal transom
  const fm = framePool.get(220);
  if (isZ) {
    fm.addBox(cx - bayW * 0.5 + fw * 0.5, y0 + bayH * 0.5, cz + fOff, fw, bayH, 0.22, colFrame);
    fm.addBox(cx + bayW * 0.5 - fw * 0.5, y0 + bayH * 0.5, cz + fOff, fw, bayH, 0.22, colFrame);
    fm.addBox(cx, y0 + bayH - fw * 0.5, cz + fOff, bayW, fw, 0.24, colFrame);
    fm.addBox(cx, y0 + fw * 0.5, cz + fOff, bayW, fw * 1.15, 0.30, colDark);
    // Mullions
    fm.addBox(cx, y0 + bayH * 0.5, cz + gOff + sign * 0.06, 0.055, bayH - 0.14, 0.12, colFrame);
    fm.addBox(cx, y0 + bayH * 0.34, cz + gOff + sign * 0.06, bayW - 0.14, 0.05, 0.12, colFrame);
  } else {
    fm.addBox(cx + fOff, y0 + bayH * 0.5, cz - bayW * 0.5 + fw * 0.5, 0.22, bayH, fw, colFrame);
    fm.addBox(cx + fOff, y0 + bayH * 0.5, cz + bayW * 0.5 - fw * 0.5, 0.22, bayH, fw, colFrame);
    fm.addBox(cx + fOff, y0 + bayH - fw * 0.5, cz, 0.24, fw, bayW, colFrame);
    fm.addBox(cx + fOff, y0 + fw * 0.5, cz, 0.30, fw * 1.15, bayW, colDark);
    // Mullions
    fm.addBox(cx + gOff + sign * 0.06, y0 + bayH * 0.5, cz, 0.12, bayH - 0.14, 0.055, colFrame);
    fm.addBox(cx + gOff + sign * 0.06, y0 + bayH * 0.34, cz, 0.12, 0.05, bayW - 0.14, colFrame);
  }
}

/** Add a streetlamp with fluted base, tapered mast, bracket arm, and warm-amber OLED head */
function addStreetLamp(metalPool, emissivePool, x, y0, z, height, armDirX, armDirZ, colMetal, colWarm) {
  const mm = metalPool.get(340);
  // Base pedestal & collar
  mm.addCylinder(x, y0, z, 0.22, 0.17, 0.48, 12, colMetal, { groundY: y0 });
  mm.addCylinder(x, y0 + 0.48, z, 0.19, 0.12, 0.18, 12, shadeColor(colMetal, 1.1));
  // Tapered main pole
  mm.addCylinder(x, y0 + 0.66, z, 0.105, 0.062, height - 0.96, 12, colMetal);
  // Decorative mid ring
  mm.addCylinder(x, y0 + height * 0.52, z, 0.11, 0.11, 0.08, 12, shadeColor(colMetal, 1.15));
  // Curved/angled bracket arm
  const ax = x + armDirX * 0.95;
  const az = z + armDirZ * 0.95;
  mm.addTube(
    [
      [x, y0 + height - 0.35, z],
      [x + armDirX * 0.35, y0 + height + 0.08, z + armDirZ * 0.35],
      [x + armDirX * 0.72, y0 + height + 0.22, z + armDirZ * 0.72],
      [ax, y0 + height + 0.14, az],
    ],
    0.042,
    8,
    colMetal
  );
  // Luminaire hood
  mm.addCylinder(ax, y0 + height + 0.06, az, 0.24, 0.11, 0.14, 12, shadeColor(colMetal, 0.92));

  // Warm OLED diffuser lens
  const em = emissivePool.get(64);
  em.addCylinder(ax, y0 + height + 0.01, az, 0.18, 0.20, 0.06, 12, colWarm, { groundY: 0, aoStrength: 0.0 });
}

/** Add a sleek architectural security bollard with warm-amber ring */
function addBollard(metalPool, emissivePool, x, y0, z, colMetal, colWarm) {
  const mm = metalPool.get(160);
  mm.addCylinder(x, y0, z, 0.115, 0.105, 0.10, 12, shadeColor(colMetal, 0.85));
  mm.addCylinder(x, y0 + 0.10, z, 0.092, 0.088, 0.68, 12, colMetal);
  mm.addCylinder(x, y0 + 0.84, z, 0.092, 0.072, 0.09, 12, shadeColor(colMetal, 1.08));
  const em = emissivePool.get(64);
  em.addCylinder(x, y0 + 0.78, z, 0.086, 0.086, 0.06, 12, colWarm, { aoStrength: 0.0 });
}

/** Add a timber & bronze plaza bench */
function addPlazaBench(woodPool, metalPool, x, y0, z, length, yaw, colWood, colMetal) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const tx = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];

  const wp = woodPool.get(220);
  // Seat slats
  for (let i = -2; i <= 2; i++) {
    const [px, pz] = tx(0, i * 0.11);
    wp.addBox(px, y0 + 0.44, pz, length, 0.048, 0.088, shadeColor(colWood, 0.94 + (i % 2) * 0.06), { yaw });
  }
  // Backrest slats
  for (let i = 0; i < 3; i++) {
    const [px, pz] = tx(0, -0.28 - i * 0.025);
    wp.addBox(px, y0 + 0.66 + i * 0.115, pz, length, 0.085, 0.042, shadeColor(colWood, 0.96 + (i % 2) * 0.05), { yaw });
  }
  const mp = metalPool.get(180);
  for (const lx of [-length * 0.42, 0, length * 0.42]) {
    const [px, pz] = tx(lx, 0);
    mp.addBox(px, y0 + 0.22, pz, 0.07, 0.44, 0.56, colMetal, { yaw });
    const [bx, bz] = tx(lx, -0.28);
    mp.addBox(bx, y0 + 0.72, bz, 0.06, 0.56, 0.07, colMetal, { yaw });
    const [ax, az] = tx(lx, 0.04);
    mp.addBox(ax, y0 + 0.62, az, 0.06, 0.05, 0.46, shadeColor(colMetal, 1.1), { yaw });
  }
}

/** Add a sculpted multi-branch urban shade tree strictly inside a sidewalk pit */
function addPitTree(botPool, trunkCol, leafCols, cx, y0, cz, scale, rng) {
  const mb = botPool.get(1600);
  const h = 3.8 * scale;
  // Slightly flared trunk
  mb.addCylinder(cx, y0, cz, 0.24 * scale, 0.16 * scale, h * 0.55, 10, trunkCol, { groundY: y0, aoStrength: 0.42 });
  mb.addCylinder(cx, y0 + h * 0.52, cz, 0.16 * scale, 0.11 * scale, h * 0.40, 8, shadeColor(trunkCol, 1.06));
  // 4 diverging main limbs
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * TAU + rng() * 0.5;
    const rad = (0.85 + rng() * 0.35) * scale;
    const bx = cx + Math.cos(a) * rad;
    const bz = cz + Math.sin(a) * rad;
    const by = y0 + h * (0.95 + rng() * 0.22);
    mb.addTube(
      [
        [cx, y0 + h * 0.58, cz],
        [cx + Math.cos(a) * rad * 0.5, y0 + h * 0.78, cz + Math.sin(a) * rad * 0.5],
        [bx, by, bz],
      ],
      0.075 * scale,
      6,
      shadeColor(trunkCol, 0.94 + rng() * 0.12)
    );
    // Foliage puffs on each limb
    const lc = leafCols[b % leafCols.length];
    mb.addSphere(bx, by + 0.35 * scale, bz, 1.05 * scale, 0.78 * scale, 1.0 * scale, 8, 12, shadeColor(lc, 0.92 + rng() * 0.16), { groundY: 0, aoStrength: 0.28 });
    mb.addSphere(bx + Math.cos(a + 0.8) * 0.45 * scale, by + 0.65 * scale, bz + Math.sin(a + 0.8) * 0.45 * scale, 0.72 * scale, 0.56 * scale, 0.68 * scale, 7, 10, shadeColor(lc, 1.05), { groundY: 0, aoStrength: 0.24 });
  }
  // Crown dome puff
  mb.addSphere(cx, y0 + h * 1.18, cz, 1.38 * scale, 0.92 * scale, 1.32 * scale, 9, 14, shadeColor(leafCols[0], 1.04), { groundY: 0, aoStrength: 0.24 });
}

/** Add a rooftop solar collector rack with tilted warm-charcoal panels */
function addSolarRack(framePool, panelPool, cx, y0, cz, count, colMetal, colPanel) {
  const fm = framePool.get(count * 120 + 64);
  const pm = panelPool.get(count * 64);
  const pw = 1.15;
  const pd = 1.85;
  const gap = 0.14;
  const totalW = count * pw + (count - 1) * gap;
  const startX = cx - totalW * 0.5 + pw * 0.5;

  // Rail struts
  fm.addBox(cx, y0 + 0.28, cz - 0.55, totalW + 0.15, 0.08, 0.08, colMetal);
  fm.addBox(cx, y0 + 0.82, cz + 0.55, totalW + 0.15, 0.08, 0.08, colMetal);
  for (let i = 0; i < count; i++) {
    const px = startX + i * (pw + gap);
    fm.addBox(px, y0 + 0.14, cz - 0.55, 0.07, 0.28, 0.07, colMetal);
    fm.addBox(px, y0 + 0.41, cz + 0.55, 0.07, 0.82, 0.07, colMetal);
    // Tilted panel approximated via cleanly angled quad + thickness slab
    const yLo = y0 + 0.34;
    const yHi = y0 + 0.88;
    const zLo = cz - pd * 0.46;
    const zHi = cz + pd * 0.46;
    const p0 = [px - pw * 0.48, yLo, zLo];
    const p1 = [px + pw * 0.48, yLo, zLo];
    const p2 = [px + pw * 0.48, yHi, zHi];
    const p3 = [px - pw * 0.48, yHi, zHi];
    pm.addFlatQuad(p0, p1, p2, p3, colPanel, { groundY: y0, aoStrength: 0.15 });
    // Frame lip
    fm.addBox(px, (yLo + yHi) * 0.5 - 0.04, cz, pw, 0.04, pd * 0.86, shadeColor(colMetal, 0.85));
  }
}

function buildL83() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");
  const rng = makeRng(832026);

  const scene = new GltfSceneBuilder("L83_Hotel_Westin_Guadalajara_Fachada_Expo");

  // Warm Zero-Blue OLED PBR Materials
  const matStone = scene.addMaterial("Cantera_Travertino_Westin", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matStoneDark = scene.addMaterial("Recinto_Basalto_Plaza", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.84,
  });
  const matMetal = scene.addMaterial("Acero_Bronce_Westin", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
  });
  const matGlass = scene.addMaterial("Cristal_Bronce_Expo", {
    baseColorFactor: [0.32, 0.27, 0.21, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matWood = scene.addMaterial("Madera_Parota_Lobby", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.54,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Av_Rosas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Acentos_OLED_Ambar_Westin", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.14],
    doubleSided: true,
  });
  const matAccentGreen = scene.addMaterial("Acento_Terraza_Verde_Westin", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.48,
  });

  // Palette from WORK_QUEUE.json (strictly Zero-Blue OLED warm palette)
  const colIvory = hexToLinear("#DCD6CC");
  const colLimestone = hexToLinear("#A69B8D");
  const colCharcoal = hexToLinear("#524D47");
  const colAmber = hexToLinear("#D8914E");
  const colForest = hexToLinear("#2D6A4F");
  const colOledOrange = hexToLinear("#FF6B00");

  // Supporting warm tones derived cleanly
  const colAsphalt = hexToLinear("#2D2926");
  const colSidewalk = hexToLinear("#BFB6A8");
  const colCurb = hexToLinear("#9E9587");
  const colTactile = hexToLinear("#D8A136");
  const colPaverA = hexToLinear("#7E7264");
  const colPaverB = hexToLinear("#685D51");
  const colBronzeDark = hexToLinear("#3B342D");
  const colGlassWarm = hexToLinear("#6E5C4A");
  const colGlassLobby = hexToLinear("#7A644D");
  const colWoodParota = hexToLinear("#8B5A34");
  const colTrunk = hexToLinear("#4B3626");
  const colLeafA = hexToLinear("#2D6A4F");
  const colLeafB = hexToLinear("#3F7D56");
  const colLeafC = hexToLinear("#528C5C");
  const colOledWarm = hexToLinear("#FFB74D");
  const colRoofMembrane = hexToLinear("#8C8378");
  const colTinaco = hexToLinear("#3E3934");

  // Create exact required part mesh groups
  const gPlaza = scene.createMeshGroup("Plaza_Plinth_And_Steps");
  const gPrimary = scene.createMeshGroup("Primary_Architectural_Volume");
  const gFacade = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
  const gGlazing = scene.createMeshGroup("Recessed_Glazing_And_Frames");
  const gCornice = scene.createMeshGroup("Cornice_And_Parapet_Trim");
  const gRoof = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
  const gProps = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
  const gEntrance = scene.createMeshGroup("entrance_main");

  // =========================================================================
  // 1. PLAZA PLINTH, 0.16m BANQUETAS, DROP-OFF DRIVEWAY & TACTILE RAMPS
  // Footprint: X in [-23, 23] (46m), Z in [-18, 18] (36m), base Y = 0.000
  // =========================================================================
  const pPlazaDark = createPrimPool(gPlaza, matStoneDark, "plaza_dark");
  const pPlazaStone = createPrimPool(gPlaza, matStone, "plaza_stone");
  const pPlazaOled = createPrimPool(gPlaza, matWarmOled, "plaza_oled");
  const pPlazaGreen = createPrimPool(gPlaza, matAccentGreen, "plaza_green");

  // Base roadbed / drop-off asphalt plane resting cleanly at Y = 0.000
  addBeveledBox(pPlazaDark, 0, 0.04, 15.6, 46.0, 0.08, 4.8, colAsphalt, { groundY: 0, aoStrength: 0.25 });
  // Rear service perimeter asphalt apron (-Z)
  addBeveledBox(pPlazaDark, 0, 0.04, -16.8, 46.0, 0.08, 2.4, colAsphalt, { groundY: 0, aoStrength: 0.25 });
  // Base foundation plinth under building & plaza (bottom at Y = 0.000)
  addBeveledBox(pPlazaStone, 0, 0.08, -1.2, 46.0, 0.16, 28.8, colSidewalk, { groundY: 0, aoStrength: 0.28 });

  // Beveled 0.16m concrete curb along Av. de las Rosas (+Z edge at Z = 13.2)
  for (let ix = -22; ix <= 22; ix += 2) {
    // Subtle recessed driveway apron cut near the porte-cochère drop-off (X in [-10, 10])
    const inDrop = Math.abs(ix) < 9.5;
    const curbH = inDrop ? 0.09 : 0.16;
    const curbCol = ix % 4 === 0 ? colCurb : shadeColor(colCurb, 0.94);
    addBeveledBox(pPlazaStone, ix, curbH * 0.5, 13.22, 1.96, curbH, 0.26, curbCol, { groundY: 0, aoStrength: 0.35 });
  }
  // Rear curb along -Z at Z = -15.6
  for (let ix = -22; ix <= 22; ix += 4) {
    addBeveledBox(pPlazaStone, ix, 0.08, -15.6, 3.92, 0.16, 0.24, colCurb, { groundY: 0, aoStrength: 0.35 });
  }

  // Decorative plaza paving grid in front of hotel facade (Z in [8.5, 13.0])
  for (let ix = -20; ix <= 20; ix += 2.0) {
    for (let iz = 9.0; iz <= 12.6; iz += 1.2) {
      const alt = ((Math.round(ix) + Math.round(iz * 2)) % 2 === 0);
      const col = Math.abs(ix) < 4.5 ? shadeColor(colIvory, alt ? 0.95 : 0.91) : (alt ? colPaverA : colPaverB);
      addBeveledBox(pPlazaDark, ix, 0.168, iz, 1.92, 0.016, 1.12, col, { groundY: 0, aoStrength: 0.15 });
    }
  }
  // Arrival carpet paver border strips aligned with entrance_main
  addBeveledBox(pPlazaStone, -3.1, 0.172, 10.9, 0.32, 0.024, 4.4, colAmber, { groundY: 0, aoStrength: 0.12 });
  addBeveledBox(pPlazaStone, 3.1, 0.172, 10.9, 0.32, 0.024, 4.4, colAmber, { groundY: 0, aoStrength: 0.12 });

  // Asphalt drop-off lane chevron / crosswalk striping (warm muted ivory, no blue)
  for (let iz = 13.8; iz <= 17.4; iz += 0.72) {
    for (const sx of [-9.0, 9.0]) {
      addBeveledBox(pPlazaStone, sx, 0.084, iz, 1.8, 0.008, 0.36, shadeColor(colIvory, 0.88), { groundY: 0, aoStrength: 0.08 });
    }
  }
  // Subtle recessed drainage grate strips along Z = 13.4
  for (let ix = -18; ix <= 18; ix += 6) {
    addBeveledBox(pPlazaDark, ix, 0.072, 13.52, 2.2, 0.016, 0.24, colBronzeDark, { groundY: 0, aoStrength: 0.45 });
  }

  // Yellow tactile wheelchair corner ramps (flanking drop-off & outer corners)
  const rampPositions = [
    [-21.2, 12.6],
    [21.2, 12.6],
    [-6.2, 12.65],
    [6.2, 12.65],
  ];
  for (const [rx, rz] of rampPositions) {
    addBeveledBox(pPlazaStone, rx, 0.172, rz, 1.6, 0.022, 0.65, colTactile, { groundY: 0, aoStrength: 0.12 });
    // Tactile dome rows
    for (let dx = -0.6; dx <= 0.61; dx += 0.24) {
      for (let dz = -0.2; dz <= 0.21; dz += 0.20) {
        addBeveledBox(pPlazaStone, rx + dx, 0.186, rz + dz, 0.08, 0.012, 0.08, shadeColor(colTactile, 1.06));
      }
    }
  }

  // Raised planter beds flanking the plaza (strictly off-asphalt)
  const planterBeds = [
    [-15.5, 11.4, 5.2, 2.1],
    [15.5, 11.4, 5.2, 2.1],
    [-21.4, 1.0, 2.0, 12.0],
    [21.4, 1.0, 2.0, 12.0],
  ];
  for (const [px, pz, pw, pd] of planterBeds) {
    addBeveledBox(pPlazaStone, px, 0.42, pz, pw, 0.52, pd, colLimestone, { groundY: 0.16, aoStrength: 0.34 });
    addBeveledBox(pPlazaStone, px, 0.70, pz, pw + 0.16, 0.08, pd + 0.16, colIvory, { groundY: 0.16, aoStrength: 0.22 });
    addBeveledBox(pPlazaGreen, px, 0.66, pz, pw - 0.34, 0.08, pd - 0.34, shadeColor(colForest, 0.85));
  }

  // Warm-amber night-ready curb step accent strips
  addBeveledBox(pPlazaOled, -11.5, 0.165, 13.06, 8.0, 0.02, 0.05, colOledWarm, { aoStrength: 0.0 });
  addBeveledBox(pPlazaOled, 11.5, 0.165, 13.06, 8.0, 0.02, 0.05, colOledWarm, { aoStrength: 0.0 });

  // =========================================================================
  // 2. PRIMARY ARCHITECTURAL VOLUME (Podium + Stepped Hotel Tower Massing)
  // Podium: X in [-19.5, 19.5], Z in [-13.5, 8.4], Y in [0.16, 7.6]
  // Front wall (+Z = 8.4) is SPLIT around entrance_main: X in [-2.4, 2.4], Y in [0.16, 4.56]
  // Tower: X in [-17.6, 17.6], Z in [-10.8, 6.2], Y in [7.6, 30.2]
  // =========================================================================
  const pPrimStone = createPrimPool(gPrimary, matStone, "prim_stone");
  const pPrimDark = createPrimPool(gPrimary, matStoneDark, "prim_dark");
  const pPrimOled = createPrimPool(gPrimary, matWarmOled, "prim_oled");
  const pPrimGreen = createPrimPool(gPrimary, matAccentGreen, "prim_green");

  // Podium core behind hollow vestibule (Z in [-13.5, 2.0])
  addDetailedSlab(pPrimStone, 0, 3.88, -5.75, 39.0, 7.44, 15.5, colLimestone, { groundY: 0.16, aoStrength: 0.38 });
  // Podium left wing flanking vestibule (X in [-19.5, -2.4], Z in [2.0, 8.4])
  addDetailedSlab(pPrimStone, -10.95, 3.88, 5.2, 17.1, 7.44, 6.4, colIvory, { groundY: 0.16, aoStrength: 0.34 });
  // Podium right wing flanking vestibule (X in [2.4, 19.5], Z in [2.0, 8.4])
  addDetailedSlab(pPrimStone, 10.95, 3.88, 5.2, 17.1, 7.44, 6.4, colIvory, { groundY: 0.16, aoStrength: 0.34 });
  // Podium upper transom/lintel above open entrance_main portal (X in [-2.4, 2.4], Y in [4.56, 7.6], Z in [2.0, 8.4])
  addDetailedSlab(pPrimStone, 0, 6.08, 5.2, 4.8, 3.04, 6.4, colIvory, { groundY: 0.16, aoStrength: 0.25 });

  // Grounded granite dado base band along podium flanks (skipping entrance opening)
  addDetailedSlab(pPrimDark, -11.1, 0.72, 8.42, 16.9, 1.12, 0.24, colCharcoal, { groundY: 0.16, aoStrength: 0.40 });
  addDetailedSlab(pPrimDark, 11.1, 0.72, 8.42, 16.9, 1.12, 0.24, colCharcoal, { groundY: 0.16, aoStrength: 0.40 });
  addDetailedSlab(pPrimDark, -19.52, 0.72, -2.55, 0.24, 1.12, 21.9, colCharcoal, { groundY: 0.16, aoStrength: 0.40 });
  addDetailedSlab(pPrimDark, 19.52, 0.72, -2.55, 0.24, 1.12, 21.9, colCharcoal, { groundY: 0.16, aoStrength: 0.40 });

  // Landscaped terrace green band atop podium setback (Y = 7.6)
  addDetailedSlab(pPrimGreen, 0, 7.72, 7.35, 36.8, 0.24, 1.75, colForest, { groundY: 7.6, aoStrength: 0.22 });
  // Warm-amber night-ready podium fascia accent strip
  addDetailedSlab(pPrimOled, 0, 7.42, 8.58, 38.6, 0.09, 0.08, colAmber, { aoStrength: 0.0 });

  // Main Hotel Tower Volume (10 guestroom floors, Y = 7.6 to 30.2, height = 22.6m)
  addDetailedSlab(pPrimStone, 0, 18.9, -2.3, 33.4, 22.6, 16.2, colIvory, { groundY: 7.6, aoStrength: 0.28 });
  // Stepped side accent wings (-X and +X) creating authentic Westin silhouette
  addDetailedSlab(pPrimStone, -17.3, 18.0, -3.2, 2.2, 20.8, 12.6, colLimestone, { groundY: 7.6, aoStrength: 0.30 });
  addDetailedSlab(pPrimStone, 17.3, 18.0, -3.2, 2.2, 20.8, 12.6, colLimestone, { groundY: 7.6, aoStrength: 0.30 });
  // Slight central vertical atrium projection on +Z facade
  addDetailedSlab(pPrimStone, 0, 19.4, 6.08, 7.8, 23.6, 0.76, shadeColor(colIvory, 1.04), { groundY: 7.6, aoStrength: 0.22 });
  // Twin vertical warm-amber night-ready accent strips flanking central projection
  addDetailedSlab(pPrimOled, -3.98, 19.4, 6.46, 0.14, 22.8, 0.10, colOledOrange, { aoStrength: 0.0 });
  addDetailedSlab(pPrimOled, 3.98, 19.4, 6.46, 0.14, 22.8, 0.10, colOledOrange, { aoStrength: 0.0 });

  // Horizontal limestone spandrel bands across tower (every 2.26m floor interval)
  const towerFloors = 10;
  const floorH = 2.26;
  for (let fl = 0; fl < towerFloors; fl++) {
    const fy = 7.6 + fl * floorH;
    // +Z and -Z spandrel bands
    addDetailedSlab(pPrimStone, 0, fy + 0.24, 5.88, 33.8, 0.48, 0.34, shadeColor(colLimestone, 0.96 + (fl % 2) * 0.04));
    addDetailedSlab(pPrimStone, 0, fy + 0.24, -10.48, 33.8, 0.48, 0.34, shadeColor(colLimestone, 0.94 + (fl % 2) * 0.04));
    // Side spandrel bands
    addDetailedSlab(pPrimDark, -18.42, fy + 0.24, -3.2, 0.18, 0.42, 12.6, colCharcoal);
    addDetailedSlab(pPrimDark, 18.42, fy + 0.24, -3.2, 0.18, 0.42, 12.6, colCharcoal);
  }

  // =========================================================================
  // 3. SCULPTED FACADE / COLONNADE (Pilasters, Louver Sunshades, Arches)
  // =========================================================================
  const pFacStone = createPrimPool(gFacade, matStone, "fac_stone");
  const pFacMetal = createPrimPool(gFacade, matMetal, "fac_metal");
  const pFacWood = createPrimPool(gFacade, matWood, "fac_wood");

  // Ground-floor double-height colonnade pilasters on +Z facade (flanking entrance_main!)
  const podiumPilasterXs = [-18.8, -14.8, -10.8, -6.8, -3.2, 3.2, 6.8, 10.8, 14.8, 18.8];
  for (const px of podiumPilasterXs) {
    addSculptedPilaster(pFacStone, px, 0.16, 8.65, 0.68, 0.62, 7.28, colIvory, colLimestone);
  }
  // Colonnade pilasters along -X and +X podium flanks
  for (let pz = -12.0; pz <= 7.0; pz += 4.75) {
    addSculptedPilaster(pFacStone, -19.72, 0.16, pz, 0.54, 0.68, 7.28, colIvory, colLimestone);
    addSculptedPilaster(pFacStone, 19.72, 0.16, pz, 0.54, 0.68, 7.28, colIvory, colLimestone);
  }

  // Decorative warm bronze louver sunshade screens on upper podium band (+Z)
  for (const lx of [-16.8, -12.8, -8.8, -5.0, 5.0, 8.8, 12.8, 16.8]) {
    addLouverScreen(pFacMetal, lx, 5.35, 8.68, 3.2, 1.45, 0.24, 6, colBronzeDark, true);
  }

  // Rhythmic vertical tower fins across +Z and -Z facades (signature Westin grid)
  const finXs = [-15.8, -12.6, -9.4, -6.2, -3.0, 0.0, 3.0, 6.2, 9.4, 12.6, 15.8];
  for (const fx of finXs) {
    const zFront = Math.abs(fx) <= 3.1 ? 6.54 : 6.04;
    addDetailedSlab(pFacStone, fx, 18.9, zFront, 0.42, 22.4, 0.62, colIvory, { groundY: 7.6, aoStrength: 0.20 });
    addDetailedSlab(pFacStone, fx, 18.9, -10.64, 0.42, 22.4, 0.54, shadeColor(colIvory, 0.94), { groundY: 7.6, aoStrength: 0.20 });
    // Thin vertical bronze accent fillet
    addDetailedSlab(pFacMetal, fx, 18.9, zFront + 0.30, 0.10, 22.2, 0.06, colBronzeDark);
  }
  // Vertical fins on -X and +X side wings
  for (let fz = -8.4; fz <= 2.2; fz += 2.65) {
    addDetailedSlab(pFacStone, -18.58, 18.0, fz, 0.44, 20.6, 0.38, colLimestone);
    addDetailedSlab(pFacStone, 18.58, 18.0, fz, 0.44, 20.6, 0.38, colLimestone);
  }

  // Warm timber-slat soffit under the podium setback eyebrow overhang
  for (let sx = -18.0; sx <= 18.0; sx += 0.9) {
    addDetailedSlab(pFacWood, sx, 7.22, 8.78, 0.55, 0.06, 0.52, shadeColor(colWoodParota, 0.95 + (Math.abs(sx) % 2) * 0.06));
  }

  // Sculpted "WESTIN" style geometric vertical relief monogram above entrance_main transom (Y = 5.4..6.9)
  for (let bx = -1.65; bx <= 1.65; bx += 0.66) {
    addDetailedSlab(pFacMetal, bx, 6.08, 8.58, 0.12, 1.38, 0.14, colAmber);
  }
  addDetailedSlab(pFacMetal, 0, 5.44, 8.56, 3.6, 0.10, 0.16, colBronzeDark);
  addDetailedSlab(pFacMetal, 0, 6.74, 8.56, 3.6, 0.10, 0.16, colBronzeDark);

  // =========================================================================
  // 4. RECESSED GLAZING & FRAMES (Podium Lobby Bays + 10-Floor Tower Grid)
  // Zero glass blocks across entrance_main opening X in [-2.4, 2.4], Y < 4.56!
  // =========================================================================
  const pGlass = createPrimPool(gGlazing, matGlass, "glass_panes");
  const pFrame = createPrimPool(gGlazing, matMetal, "glass_frames");

  // Ground-floor double-height lobby bays (+Z, flanking entrance_main)
  const lobbyBayXs = [-16.8, -12.8, -8.8, -5.0, 5.0, 8.8, 12.8, 16.8];
  for (const bx of lobbyBayXs) {
    const bw = Math.abs(bx) === 5.0 ? 2.9 : 3.2;
    addWindowBay(pGlass, pFrame, bx, 1.28, 8.48, bw, 3.85, "+Z", colGlassLobby, colBronzeDark, colCharcoal);
  }
  // Rear & side podium glazing
  for (const bx of [-14.0, -8.4, -2.8, 2.8, 8.4, 14.0]) {
    addWindowBay(pGlass, pFrame, bx, 1.28, -13.56, 4.4, 3.85, "-Z", colGlassLobby, colBronzeDark, colCharcoal);
  }
  for (const bz of [-9.6, -4.8, 0.0, 4.6]) {
    addWindowBay(pGlass, pFrame, -19.56, 1.28, bz, 3.6, 3.85, "-X", colGlassLobby, colBronzeDark, colCharcoal);
    addWindowBay(pGlass, pFrame, 19.56, 1.28, bz, 3.6, 3.85, "+X", colGlassLobby, colBronzeDark, colCharcoal);
  }

  // Tower guestroom windows (10 floors x 10 bays front & back + side wings)
  const bayCentersX = [-14.2, -11.0, -7.8, -4.6, -1.5, 1.5, 4.6, 7.8, 11.0, 14.2];
  for (let fl = 0; fl < towerFloors; fl++) {
    const wy = 8.12 + fl * floorH;
    const wh = 1.62;
    for (const bx of bayCentersX) {
      const zFront = Math.abs(bx) < 3.0 ? 6.52 : 5.90;
      addWindowBay(pGlass, pFrame, bx, wy, zFront, 2.66, wh, "+Z", colGlassWarm, colBronzeDark, colCharcoal);
      addWindowBay(pGlass, pFrame, bx, wy, -10.48, 2.66, wh, "-Z", colGlassWarm, colBronzeDark, colCharcoal);
    }
    // Side wing windows (9 floors cleanly within wing height)
    if (fl < 9) {
      for (const bz of [-7.08, -4.42, -1.78, 0.88]) {
        addWindowBay(pGlass, pFrame, -18.46, wy, bz, 2.15, wh, "-X", colGlassWarm, colBronzeDark, colCharcoal);
        addWindowBay(pGlass, pFrame, 18.46, wy, bz, 2.15, wh, "+X", colGlassWarm, colBronzeDark, colCharcoal);
      }
    }
  }

  // =========================================================================
  // 5. CORNICE & PARAPET TRIM (Stepped Crown Profiles)
  // =========================================================================
  const pCornStone = createPrimPool(gCornice, matStone, "cornice_stone");
  const pCornDark = createPrimPool(gCornice, matStoneDark, "cornice_dark");
  const pCornOled = createPrimPool(gCornice, matWarmOled, "cornice_oled");

  const corniceProf = [
    [0.0, 0.0],
    [0.24, 0.0],
    [0.28, 0.22],
    [0.52, 0.34],
    [0.64, 0.62],
    [0.78, 0.72],
    [0.78, 0.96],
    [0.0, 0.96],
  ];
  // Main tower crown cornice (mitered 4-sided perimeter wrap centered at 0, 29.85, -2.3)
  const cm = pCornStone.get(1600);
  cm.addCorniceProfile(0, 29.85, -2.3, 33.8, 0.78, corniceProf, colIvory, { wrapRect: [33.8, 16.44] });

  // Podium roof parapet cornice (mitered 4-sided perimeter wrap centered at 0, 7.30, -2.55)
  cm.addCorniceProfile(0, 7.30, -2.55, 39.2, 0.56, corniceProf, colIvory, { wrapRect: [39.2, 21.9] });

  // Solid upper parapet wall & coping cap around tower azotea (Y = 30.2 to 31.35)
  addDetailedSlab(pCornStone, 0, 30.78, 5.66, 34.0, 1.16, 0.52, colIvory);
  addDetailedSlab(pCornStone, 0, 30.78, -10.26, 34.0, 1.16, 0.52, colIvory);
  addDetailedSlab(pCornStone, -16.74, 30.78, -2.3, 0.52, 1.16, 15.8, colLimestone);
  addDetailedSlab(pCornStone, 16.74, 30.78, -2.3, 0.52, 1.16, 15.8, colLimestone);
  addDetailedSlab(pCornDark, 0, 31.42, 5.66, 34.3, 0.14, 0.72, colCharcoal);
  addDetailedSlab(pCornDark, 0, 31.42, -10.26, 34.3, 0.14, 0.72, colCharcoal);
  addDetailedSlab(pCornDark, -16.74, 31.42, -2.3, 0.72, 0.14, 16.0, colCharcoal);
  addDetailedSlab(pCornDark, 16.74, 31.42, -2.3, 0.72, 0.14, 16.0, colCharcoal);

  // Subtle warm-amber crown architectural night-glow strip
  addDetailedSlab(pCornOled, 0, 30.92, 5.96, 33.4, 0.11, 0.08, colOledWarm, { aoStrength: 0.0 });
  addDetailedSlab(pCornOled, 0, 30.92, -10.56, 33.4, 0.11, 0.08, colOledWarm, { aoStrength: 0.0 });

  // =========================================================================
  // 6. ROOF CUPOLA / AZOTEA DETAIL (Mechanical Penthouse, Skylight, Solar, Tinacos)
  // Top height peaks cleanly at Y = 34.000m
  // =========================================================================
  const pRoofStone = createPrimPool(gRoof, matStone, "roof_stone");
  const pRoofMetal = createPrimPool(gRoof, matMetal, "roof_metal");
  const pRoofGlass = createPrimPool(gRoof, matGlass, "roof_glass");
  const pRoofDark = createPrimPool(gRoof, matStoneDark, "roof_dark");

  // Elastomeric roof membrane deck
  addDetailedSlab(pRoofStone, 0, 30.28, -2.3, 33.0, 0.16, 15.4, colRoofMembrane, { groundY: 30.2, aoStrength: 0.18 });

  // Central Elevator Overrun & Mechanical Penthouse (peaks at Y = 34.000!)
  addDetailedSlab(pRoofStone, 0, 32.02, -3.4, 12.6, 3.32, 7.6, colLimestone, { groundY: 30.36, aoStrength: 0.30 });
  addDetailedSlab(pRoofDark, 0, 33.84, -3.4, 13.1, 0.32, 8.1, colCharcoal, { groundY: 30.36, aoStrength: 0.18 });
  // Louvered mechanical screen doors on penthouse
  addLouverScreen(pRoofMetal, -3.2, 30.8, 0.48, 3.8, 2.2, 0.22, 8, colBronzeDark, true);
  addLouverScreen(pRoofMetal, 3.2, 30.8, 0.48, 3.8, 2.2, 0.22, 8, colBronzeDark, true);

  // Atrium skylight dome above central tower bay
  const sg = pRoofGlass.get(320);
  const sm = pRoofMetal.get(360);
  sg.addCylinder(0, 30.38, 2.8, 2.9, 1.35, 1.45, 16, colGlassWarm, { groundY: 30.36, aoStrength: 0.12 });
  sm.addRing(0, 30.36, 2.8, 2.75, 3.05, 0.28, 16, colBronzeDark);
  sm.addRing(0, 31.78, 2.8, 1.15, 1.42, 0.14, 16, colBronzeDark);

  // Rooftop HVAC chiller units inside screened enclosures (-X side)
  for (const hx of [-12.6, -9.2]) {
    addDetailedSlab(pRoofMetal, hx, 31.05, -2.5, 2.4, 1.38, 3.2, colCharcoal, { groundY: 30.36, aoStrength: 0.25 });
    const hcm = pRoofMetal.get(180);
    hcm.addCylinder(hx, 31.74, -3.25, 0.72, 0.72, 0.18, 12, shadeColor(colCharcoal, 1.12));
    hcm.addCylinder(hx, 31.74, -1.75, 0.72, 0.72, 0.18, 12, shadeColor(colCharcoal, 1.12));
  }
  addLouverScreen(pRoofMetal, -10.9, 30.36, -0.35, 7.6, 1.95, 0.18, 7, colLimestone, true);

  // Tilted solar thermal collector racks (+X side)
  addSolarRack(pRoofMetal, pRoofDark, 11.2, 30.36, -5.2, 4, colBronzeDark, colTinaco);
  addSolarRack(pRoofMetal, pRoofDark, 11.2, 30.36, -1.6, 4, colBronzeDark, colTinaco);

  // Rooftop water cisterns / tinacos (authentic Guadalajara detail)
  for (const [tx, tz] of [[8.8, 2.8], [11.2, 2.8], [13.6, 2.8]]) {
    const tm = pRoofDark.get(220);
    tm.addCylinder(tx, 30.36, tz, 0.82, 0.82, 1.55, 14, colTinaco, { groundY: 30.36 });
    tm.addCylinder(tx, 31.91, tz, 0.84, 0.76, 0.18, 14, shadeColor(colTinaco, 1.14));
  }

  // =========================================================================
  // 7. PLAZA BOLLARDS, TREES, LAMPS, BENCHES (Strictly on sidewalk/planters!)
  // =========================================================================
  const pPropMetal = createPrimPool(gProps, matMetal, "prop_metal");
  const pPropWood = createPrimPool(gProps, matWood, "prop_wood");
  const pPropBot = createPrimPool(gProps, matBotanical, "prop_botanical");
  const pPropOled = createPrimPool(gProps, matWarmOled, "prop_oled");

  // Bollards along drop-off apron edge (protecting entrance_main flanks, clear gap for walk-in!)
  for (const bx of [-10.5, -8.8, -7.2, -5.4, -3.7, 3.7, 5.4, 7.2, 8.8, 10.5]) {
    addBollard(pPropMetal, pPropOled, bx, 0.16, 12.92, colBronzeDark, colOledWarm);
  }

  // Sculpted streetlamps along Av. de las Rosas sidewalk (Z = 12.85)
  for (const lx of [-19.4, -12.0, -4.4, 4.4, 12.0, 19.4]) {
    const dirZ = 1;
    addStreetLamp(pPropMetal, pPropOled, lx, 0.16, 12.85, 4.85, 0, dirZ, colBronzeDark, colOledWarm);
  }

  // Timber & bronze plaza benches facing Av. de las Rosas
  for (const [bx, bz, yaw] of [
    [-11.2, 9.65, 0],
    [-7.4, 9.65, 0],
    [7.4, 9.65, 0],
    [11.2, 9.65, 0],
  ]) {
    addPlazaBench(pPropWood, pPropMetal, bx, 0.16, bz, 2.2, yaw, colWoodParota, colBronzeDark);
  }

  // Off-asphalt shade trees strictly inside raised sidewalk planter beds
  const leafPalette = [colLeafA, colLeafB, colLeafC];
  const treeSpots = [
    [-16.9, 0.68, 11.4, 0.92],
    [-14.1, 0.68, 11.4, 1.02],
    [14.1, 0.68, 11.4, 1.00],
    [16.9, 0.68, 11.4, 0.90],
    [-21.4, 0.68, -2.5, 0.96],
    [-21.4, 0.68, 4.5, 0.88],
    [21.4, 0.68, -2.5, 0.94],
    [21.4, 0.68, 4.5, 0.92],
  ];
  for (const [tx, ty, tz, sc] of treeSpots) {
    addPitTree(pPropBot, colTrunk, leafPalette, tx, ty, tz, sc, rng);
  }

  // =========================================================================
  // 8. TRUE OPEN WALKABLE "entrance_main" PORTAL (Av. de las Rosas, +Z)
  // Opening: X in [-2.4, 2.4] (4.8m wide), Y in [0.16, 4.56] (4.4m tall)
  // Hollow vestibule depth: Z in [2.0, 8.4] (6.4m deep)
  // ZERO blocking wall/glass/step across the walk-through opening!
  // =========================================================================
  const pEntStone = createPrimPool(gEntrance, matStone, "ent_stone");
  const pEntMetal = createPrimPool(gEntrance, matMetal, "ent_metal");
  const pEntWood = createPrimPool(gEntrance, matWood, "ent_wood");
  const pEntGlass = createPrimPool(gEntrance, matGlass, "ent_glass");
  const pEntOled = createPrimPool(gEntrance, matWarmOled, "ent_oled");

  // Sculpted outer portal jamb piers flanking the 4.8m clear opening
  addSculptedPilaster(pEntStone, -2.62, 0.16, 8.58, 0.44, 0.72, 4.65, colIvory, colLimestone);
  addSculptedPilaster(pEntStone, 2.62, 0.16, 8.58, 0.44, 0.72, 4.65, colIvory, colLimestone);
  // Sculpted portal lintel beam (Y >= 4.56 — keeps full 4.4m clear headroom!)
  addDetailedSlab(pEntStone, 0, 4.72, 8.58, 5.72, 0.34, 0.78, colIvory);

  // Cantilevered porte-cochère marquee extending over Av. de las Rosas drop-off (Z = 8.4 to 14.0)
  addDetailedSlab(pEntMetal, 0, 5.05, 11.2, 11.4, 0.38, 5.6, colBronzeDark, { groundY: 0, aoStrength: 0.25 });
  addDetailedSlab(pEntStone, 0, 5.29, 11.2, 11.6, 0.12, 5.8, colLimestone);
  // Warm timber-slat porte-cochère soffit underside
  for (let sx = -5.2; sx <= 5.2; sx += 0.65) {
    addDetailedSlab(pEntWood, sx, 4.84, 11.2, 0.46, 0.05, 5.2, shadeColor(colWoodParota, 0.96 + (Math.abs(sx) % 2) * 0.05));
  }
  // Porte-cochère warm-amber OLED perimeter trim
  addDetailedSlab(pEntOled, 0, 4.96, 14.02, 11.2, 0.08, 0.06, colOledWarm, { aoStrength: 0.0 });
  // Slender porte-cochère steel support columns (far outside the 4.8m walk-through opening!)
  for (const cx of [-4.9, 4.9]) {
    const cm = pEntMetal.get(180);
    cm.addCylinder(cx, 0.08, 13.42, 0.22, 0.18, 4.82, 14, colBronzeDark, { groundY: 0.08 });
    cm.addCylinder(cx, 0.08, 13.42, 0.30, 0.26, 0.24, 14, colCharcoal);
    cm.addCylinder(cx, 4.72, 13.42, 0.24, 0.30, 0.20, 14, colAmber);
  }

  // Hollow walkable vestibule interior (Z in [2.0, 8.4], X in [-2.4, 2.4], Y in [0.16, 4.56])
  // Floor at Y = 0.16
  addDetailedSlab(pEntStone, 0, 0.16, 5.2, 4.8, 0.04, 6.4, shadeColor(colIvory, 0.96), { groundY: 0, aoStrength: 0.12 });
  // Interior left & right side walls
  addDetailedSlab(pEntWood, -2.42, 2.36, 5.2, 0.08, 4.4, 6.4, colWoodParota, { aoStrength: 0.25 });
  addDetailedSlab(pEntWood, 2.42, 2.36, 5.2, 0.08, 4.4, 6.4, colWoodParota, { aoStrength: 0.25 });
  // Interior back feature wall at Z = 2.0 (6.4m deep inside!)
  addDetailedSlab(pEntWood, 0, 2.36, 2.02, 4.8, 4.4, 0.12, shadeColor(colWoodParota, 0.88), { aoStrength: 0.30 });
  // Recessed vestibule ceiling + warm-amber OLED cove strips
  addDetailedSlab(pEntStone, 0, 4.54, 5.2, 4.8, 0.08, 6.4, colIvory);
  addDetailedSlab(pEntOled, -2.1, 4.48, 5.2, 0.14, 0.05, 5.6, colOledWarm, { aoStrength: 0.0 });
  addDetailedSlab(pEntOled, 2.1, 4.48, 5.2, 0.14, 0.05, 5.6, colOledWarm, { aoStrength: 0.0 });
  addDetailedSlab(pEntOled, 0, 3.82, 2.10, 3.8, 0.09, 0.05, colOledOrange, { aoStrength: 0.0 });

  // Open side glass entry sidelights framing doorway edges (leaving 3.6m clear center walk-through!)
  addDetailedSlab(pEntGlass, -2.12, 2.16, 8.28, 0.54, 3.9, 0.05, colGlassLobby);
  addDetailedSlab(pEntGlass, 2.12, 2.16, 8.28, 0.54, 3.9, 0.05, colGlassLobby);
  addDetailedSlab(pEntMetal, -1.84, 2.16, 8.28, 0.06, 3.96, 0.10, colBronzeDark);
  addDetailedSlab(pEntMetal, 1.84, 2.16, 8.28, 0.06, 3.96, 0.10, colBronzeDark);

  // Interior hotel reception desk near back of vestibule (Z = 2.65 — leaving 5.7m unobstructed depth)
  addDetailedSlab(pEntStone, 0, 0.68, 2.75, 2.8, 1.04, 0.68, colCharcoal);
  addDetailedSlab(pEntStone, 0, 1.24, 2.75, 2.95, 0.08, 0.80, colIvory);

  // =========================================================================
  // REGISTER SCENE NODES (Exact requiredParts + entrance_main + Root once)
  // =========================================================================
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const partGroups = new Map([
    ["Plaza_Plinth_And_Steps", gPlaza],
    ["Primary_Architectural_Volume", gPrimary],
    ["Sculpted_Facade_Or_Colonade", gFacade],
    ["Recessed_Glazing_And_Frames", gGlazing],
    ["Cornice_And_Parapet_Trim", gCornice],
    ["Roof_Cupola_Or_Azotea_Detail", gRoof],
    ["Plaza_Bollards_Trees_Lamps", gProps],
    ["entrance_main", gEntrance],
  ]);

  const childNodeIndices = [];
  const manifestParts = [rootName];
  for (const partName of entry.requiredParts) {
    if (partName === rootName) continue;
    const grp = partGroups.get(partName);
    if (!grp) continue;
    childNodeIndices.push(scene.addNode({ name: partName, mesh: grp.index }));
    manifestParts.push(partName);
  }
  if (!manifestParts.includes("entrance_main")) {
    childNodeIndices.push(scene.addNode({ name: "entrance_main", mesh: gEntrance.index }));
    manifestParts.push("entrance_main");
  }

  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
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
    yawDeg: entry.yawDeg,
    streetFrontAzimuthDeg,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: manifestParts,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 8.4,
        widthM: 4.8,
        heightM: 4.4,
        hollowDepthM: 6.4,
      },
    ],
    stats: {
      bytes: stats.bytes,
      kb: stats.kb,
      vertices: stats.vertices,
      triangles: stats.triangles,
      nodes: stats.nodes,
      meshes: stats.meshes,
      materials: stats.materials,
      bboxMin: stats.bboxMin,
      bboxMax: stats.bboxMax,
    },
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `[BUILD ${entry.id}] ${entry.glbFile} | tris=${stats.triangles} | verts=${stats.vertices} | kb=${stats.kb} | minY=${stats.bboxMin[1]} | maxY=${stats.bboxMax[1]}`
  );
}

buildL83();
