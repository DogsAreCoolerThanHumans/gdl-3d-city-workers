#!/usr/bin/env node
/**
 * Wave-8 Landmark Shard Builder: L140
 * Teatro Diana Fachada 16 de Septiembre (Guadalajara, Jalisco)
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
const SHARD_ID = "L140";
const BUILDER_NAME = "build_L140.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. 16 de Septiembre";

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
 * Helper to draw a beveled rectangular slab resting at baseY with top at baseY + h.
 */
function addBeveledPlinth(pool, cx, baseY, cz, sx, h, sz, bevel, rgba, opts = {}) {
  const b = Math.min(bevel, h * 0.4, sx * 0.2, sz * 0.2);
  const mb = pool.get(96);
  const bodyH = h - b;
  if (bodyH > 0.001) {
    mb.addBox(cx, baseY + bodyH * 0.5, cz, sx, bodyH, sz, rgba, { groundY: opts.groundY ?? 0.0, aoStrength: opts.aoStrength ?? 0.34 });
  }
  const hx0 = sx * 0.5;
  const hz0 = sz * 0.5;
  const hx1 = hx0 - b;
  const hz1 = hz0 - b;
  const y0 = baseY + bodyH;
  const y1 = baseY + h;
  const p = [
    [cx - hx0, y0, cz + hz0],
    [cx + hx0, y0, cz + hz0],
    [cx + hx0, y0, cz - hz0],
    [cx - hx0, y0, cz - hz0],
    [cx - hx1, y1, cz + hz1],
    [cx + hx1, y1, cz + hz1],
    [cx + hx1, y1, cz - hz1],
    [cx - hx1, y1, cz - hz1],
  ];
  mb.addFlatQuad(p[0], p[1], p[5], p[4], rgba, opts);
  mb.addFlatQuad(p[1], p[2], p[6], p[5], rgba, opts);
  mb.addFlatQuad(p[2], p[3], p[7], p[6], rgba, opts);
  mb.addFlatQuad(p[3], p[0], p[4], p[7], rgba, opts);
  mb.addFlatQuad(p[4], p[5], p[6], p[7], shadeColor(rgba, 1.03), opts);
}

/**
 * Adds a vertical architectural pier with base plinth, chamfered shaft, and capital collar.
 */
function addSculptedPier(poolStone, poolBronze, cx, y0, cz, width, depth, height, colMain, colTrim, colBronze) {
  const mbS = poolStone.get(240);
  const mbB = poolBronze.get(96);
  const baseH = 0.72;
  const capH = 0.58;
  const shaftH = Math.max(0.5, height - baseH - capH);

  mbS.addBox(cx, y0 + baseH * 0.5, cz, width * 1.16, baseH, depth * 1.16, colTrim, { groundY: y0 });
  mbB.addBox(cx, y0 + baseH + 0.04, cz, width * 1.10, 0.08, depth * 1.10, colBronze, { groundY: y0 });

  // Segmented shaft with recessed shadow reveals
  const segs = Math.max(2, Math.round(shaftH / 2.6));
  const segH = shaftH / segs;
  for (let i = 0; i < segs; i++) {
    const sy = y0 + baseH + 0.08 + i * segH;
    const inset = i % 2 === 0 ? 1.0 : 0.96;
    mbS.addBox(cx, sy + segH * 0.48, cz, width * inset, segH * 0.92, depth * inset, colMain, { groundY: y0 });
    if (i < segs - 1) {
      mbB.addBox(cx, sy + segH * 0.96, cz, width * 0.93, 0.06, depth * 0.93, colBronze, { groundY: y0 });
    }
  }

  // Capital
  const cy = y0 + baseH + shaftH;
  mbB.addBox(cx, cy + 0.05, cz, width * 1.08, 0.10, depth * 1.08, colBronze, { groundY: y0 });
  mbS.addBox(cx, cy + 0.10 + capH * 0.45, cz, width * 1.18, capH * 0.85, depth * 1.18, colTrim, { groundY: y0 });
}

/**
 * Adds a sculpted agave rosette planter for authentic Guadalajara plaza character.
 */
function addAgaveCluster(poolPlant, cx, y0, cz, scale, colLeaf, seed = 1) {
  const mb = poolPlant.get(900);
  const rings = [
    { count: 7, tilt: 0.95, len: 0.72 * scale, w: 0.14 * scale, hOff: 0.04 },
    { count: 6, tilt: 0.58, len: 0.62 * scale, w: 0.12 * scale, hOff: 0.09 },
    { count: 5, tilt: 0.28, len: 0.48 * scale, w: 0.10 * scale, hOff: 0.14 },
  ];
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let i = 0; i < ring.count; i++) {
      const a = (i / ring.count) * Math.PI * 2 + r * 0.55 + seed * 0.37;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = -sa;
      const pz = ca;
      const radOut = Math.sin(ring.tilt) * ring.len;
      const rise = Math.cos(ring.tilt) * ring.len;
      const midR = radOut * 0.54;
      const midY = rise * 0.62;
      const hw = ring.w * 0.5;
      const base = [cx + ca * 0.04, y0 + ring.hOff, cz + sa * 0.04];
      const mL = [cx + ca * midR + px * hw, y0 + ring.hOff + midY, cz + sa * midR + pz * hw];
      const mR = [cx + ca * midR - px * hw, y0 + ring.hOff + midY, cz + sa * midR - pz * hw];
      const tip = [cx + ca * radOut, y0 + ring.hOff + rise, cz + sa * radOut];
      const shade = 0.88 + r * 0.08 + ((i + seed) % 3) * 0.04;
      mb.addFlatQuad(base, mL, tip, mR, shadeColor(colLeaf, shade), { groundY: y0, aoStrength: 0.3 });
    }
  }
}

/**
 * Adds a modernist Guadalajara streetlamp with bronze column and warm amber OLED blade head.
 */
function addPlazaLamp(poolBronze, poolOled, cx, y0, cz, height, yawRad, colBronze, colOled) {
  const mbB = poolBronze.get(384);
  const mbO = poolOled.get(128);
  const c = Math.cos(yawRad);
  const s = Math.sin(yawRad);
  const xf = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

  // Base collar & tapered pole
  mbB.addCylinder(cx, y0, cz, 0.20, 0.16, 0.55, 12, colBronze, { groundY: y0 });
  mbB.addCylinder(cx, y0 + 0.55, cz, 0.12, 0.08, height - 0.55, 12, colBronze, { groundY: y0 });
  // Decorative mid rings
  mbB.addRing(cx, y0 + 0.56, cz, 0.10, 0.22, 0.05, 14, colBronze, { groundY: y0 });
  mbB.addRing(cx, y0 + 1.85, cz, 0.08, 0.14, 0.05, 12, colBronze, { groundY: y0 });

  // Horizontal cantilevered arm
  const armLen = 1.25;
  const [ax, az] = xf(0, armLen * 0.5);
  mbB.addBox(ax, y0 + height - 0.06, az, 0.12, 0.10, armLen, colBronze, { yaw: yawRad, groundY: y0 });
  // Luminaire hood & warm amber OLED diffuser
  const [hx, hz] = xf(0, armLen * 0.88);
  mbB.addBox(hx, y0 + height - 0.10, hz, 0.42, 0.08, 0.68, colBronze, { yaw: yawRad, groundY: y0 });
  mbO.addBox(hx, y0 + height - 0.16, hz, 0.34, 0.05, 0.56, colOled, { yaw: yawRad, groundY: y0, aoStrength: 0.05 });
}

/**
 * Adds a sculpted bronze-and-parota plaza bench.
 */
function addPlazaBench(poolWood, poolBronze, cx, y0, cz, length, yawRad, colWood, colBronze) {
  const mbW = poolWood.get(256);
  const mbB = poolBronze.get(256);
  const c = Math.cos(yawRad);
  const s = Math.sin(yawRad);
  const xf = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

  const legs = [-length * 0.38, 0, length * 0.38];
  for (const lx of legs) {
    const [wx, wz] = xf(lx, 0);
    mbB.addBox(wx, y0 + 0.21, wz, 0.08, 0.42, 0.46, colBronze, { yaw: yawRad, groundY: y0 });
    const [bx, bz] = xf(lx, -0.22);
    mbB.addBox(bx, y0 + 0.54, bz, 0.07, 0.42, 0.06, colBronze, { yaw: yawRad, groundY: y0 });
  }
  // Slatted timber seat
  for (let i = 0; i < 4; i++) {
    const lz = -0.15 + i * 0.11;
    const [sx, sz] = xf(0, lz);
    mbW.addBox(sx, y0 + 0.45, sz, length, 0.055, 0.085, shadeColor(colWood, 0.94 + (i % 2) * 0.06), { yaw: yawRad, groundY: y0 });
  }
  // Slatted backrest
  for (let i = 0; i < 2; i++) {
    const ly = y0 + 0.62 + i * 0.16;
    const [rx, rz] = xf(0, -0.20);
    mbW.addBox(rx, ly, rz, length, 0.11, 0.045, shadeColor(colWood, 0.96 + i * 0.05), { yaw: yawRad, groundY: y0 });
  }
}

/**
 * Adds a vertical architectural louver screen row along X.
 */
function addLouverScreenX(pool, x0, x1, y0, y1, zCenter, finCount, finW, finD, col, opts = {}) {
  const span = x1 - x0;
  const step = span / Math.max(1, finCount - 1);
  for (let i = 0; i < finCount; i++) {
    const mb = pool.get(32);
    const x = x0 + i * step;
    mb.addBox(x, (y0 + y1) * 0.5, zCenter, finW, y1 - y0, finD, shadeColor(col, 0.92 + (i % 3) * 0.04), {
      groundY: opts.groundY ?? 0.0,
      aoStrength: opts.aoStrength ?? 0.34,
    });
  }
}

/**
 * Adds a vertical louver screen row along Z.
 */
function addLouverScreenZ(pool, xCenter, y0, y1, z0, z1, finCount, finW, finD, col, opts = {}) {
  const span = z1 - z0;
  const step = span / Math.max(1, finCount - 1);
  for (let i = 0; i < finCount; i++) {
    const mb = pool.get(32);
    const z = z0 + i * step;
    mb.addBox(xCenter, (y0 + y1) * 0.5, z, finW, y1 - y0, finD, shadeColor(col, 0.92 + (i % 3) * 0.04), {
      groundY: opts.groundY ?? 0.0,
      aoStrength: opts.aoStrength ?? 0.34,
    });
  }
}

function buildL140() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L140_Teatro_Diana_Fachada_16_De_Septiembre");

  // Warm Zero-Blue OLED PBR Materials
  const matTravertine = scene.addMaterial("Travertino_Teatro_Diana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matConcrete = scene.addMaterial("Concreto_Cantera_Diana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matBronze = scene.addMaterial("Bronce_Anodizado_Diana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
    doubleSided: true,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Vestibulo", {
    baseColorFactor: [0.34, 0.27, 0.19, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matWood = scene.addMaterial("Parota_Acustica_Diana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.54,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Plaza_Diana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matOledAmber = scene.addMaterial("Marquesina_OLED_Ambar_Diana", {
    baseColorFactor: [1.0, 0.82, 0.44, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.52, 0.11],
    doubleSided: true,
  });
  const matOledOrange = scene.addMaterial("Acento_OLED_Naranja_Diana", {
    baseColorFactor: [1.0, 0.68, 0.30, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.42, 0.04],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json (strictly warm, zero-blue)
  const colCream = hexToLinear("#DCD6CC");
  const colStone = hexToLinear("#A69B8D");
  const colCharcoal = hexToLinear("#524D47");
  const colAmber = hexToLinear("#D8914E");
  const colGreen = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");

  // Derived warm material shades
  const colIvory = shadeColor(colCream, 1.06);
  const colStoneLight = shadeColor(colStone, 1.12);
  const colStoneDark = shadeColor(colStone, 0.78);
  const colBasalt = shadeColor(colCharcoal, 0.68);
  const colBronze = shadeColor(colAmber, 0.64);
  const colParota = hexToLinear("#7A4E2D");
  const colTactile = hexToLinear("#C9972C");
  const colGlassTint = hexToLinear("#4A3B2B");
  const colFoliageAlt = hexToLinear("#3B7A57");
  const colAgave = hexToLinear("#4F7F60");
  const colWarmOled = hexToLinear("#FFB74D");
  const colTerra = hexToLinear("#8B5A3C");

  const nodeMap = new Map();

  // Key spatial constants (1 unit = 1 meter, +Z faces Av. 16 de Septiembre)
  const SIDEWALK_Y = 0.16;
  const FACADE_Z = 14.0;
  const BACK_Z = -19.0;
  const HALF_W = 21.0;
  const LOBBY_TOP_Y = 15.2;
  const FLY_TOP_Y = 20.6;
  const PORTAL_HALF_W = 3.6; // 7.2m clear opening
  const PORTAL_H = 4.6;      // 4.6m clear height
  const LOBBY_DEPTH = 6.6;   // hollow interior depth from Z=14.0 to Z=7.4

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (0.16m raised banqueta, tactile ramps, steps, pavers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolConc = createPrimPool(grp, matConcrete, "diana_plaza_concrete");
    const poolTrav = createPrimPool(grp, matTravertine, "diana_plaza_travertine");
    const poolBronze = createPrimPool(grp, matBronze, "diana_plaza_bronze");
    const poolOled = createPrimPool(grp, matOledAmber, "diana_plaza_step_oled");

    // Main continuous 0.16m raised concrete sidewalk & plaza apron resting cleanly at Y=0.000
    addBeveledPlinth(poolConc, 0, 0.0, 0.0, 48.0, SIDEWALK_Y, 44.0, 0.06, colStone, { groundY: 0.0, aoStrength: 0.25 });

    // Basalt perimeter curb trim along +Z (Av. 16 de Septiembre), -X, +X, -Z
    const curbMb = poolConc.get(256);
    curbMb.addBox(0, 0.08, 21.84, 48.0, 0.16, 0.32, colBasalt, { groundY: 0.0 });
    curbMb.addBox(0, 0.08, -21.84, 48.0, 0.16, 0.32, colBasalt, { groundY: 0.0 });
    curbMb.addBox(-23.84, 0.08, 0, 0.32, 0.16, 43.36, colBasalt, { groundY: 0.0 });
    curbMb.addBox(23.84, 0.08, 0, 0.32, 0.16, 43.36, colBasalt, { groundY: 0.0 });

    // Yellow tactile wheelchair corner ramps at Av. 16 de Septiembre corners (+Z)
    for (const sx of [-1, 1]) {
      const rx = sx * 21.8;
      const rz = 21.25;
      const mbT = poolConc.get(320);
      mbT.addBox(rx, 0.168, rz, 2.8, 0.025, 1.05, colTactile, { groundY: SIDEWALK_Y });
      // Tactile blister bumps
      for (let ix = -3; ix <= 3; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          mbT.addBox(rx + ix * 0.34, 0.184, rz + iz * 0.28, 0.09, 0.015, 0.09, shadeColor(colTactile, 1.12), { groundY: SIDEWALK_Y });
        }
      }
      // Sidewalk sloped apron wedge facing +Z
      mbT.addFlatQuad(
        [rx - 1.4, 0.005, 22.0],
        [rx + 1.4, 0.005, 22.0],
        [rx + 1.4, SIDEWALK_Y, 21.7],
        [rx - 1.4, SIDEWALK_Y, 21.7],
        colStoneLight,
        { groundY: 0.0 }
      );
    }

    // Recessed decorative travertine & basalt paving grid across the front plaza (Z=14.0..21.4)
    const paverCols = 14;
    const paverRows = 4;
    const pStartX = -21.0;
    const pW = 42.0 / paverCols;
    const pStartZ = 14.2;
    const pD = 7.0 / paverRows;
    for (let ix = 0; ix < paverCols; ix++) {
      for (let iz = 0; iz < paverRows; iz++) {
        const mbP = poolTrav.get(32);
        const cx = pStartX + (ix + 0.5) * pW;
        const cz = pStartZ + (iz + 0.5) * pD;
        const isBand = ix === 5 || ix === 8 || iz === 0;
        const col = isBand ? colStoneDark : ((ix + iz) % 2 === 0 ? colCream : colStoneLight);
        mbP.addBox(cx, SIDEWALK_Y + 0.014, cz, pW - 0.10, 0.028, pD - 0.10, col, { groundY: SIDEWALK_Y });
      }
    }

    // Side walkway scoring strips along -X and +X flanks
    for (const sx of [-1, 1]) {
      for (let iz = 0; iz < 10; iz++) {
        const mbP = poolTrav.get(32);
        const cz = -16.5 + iz * 3.1;
        mbP.addBox(sx * 22.4, SIDEWALK_Y + 0.012, cz, 2.2, 0.024, 2.85, iz % 2 === 0 ? colCream : colStoneLight, { groundY: SIDEWALK_Y });
      }
    }

    // Wide welcoming low-rise stone plinth flanking the entrance (NOT blocking X in [-3.6, +3.6]!)
    for (const sx of [-1, 1]) {
      addBeveledPlinth(poolTrav, sx * 12.6, SIDEWALK_Y, 13.6, 17.6, 0.34, 2.8, 0.04, colCream, { groundY: SIDEWALK_Y });
      // Decorative flanking steps on left & right bays
      for (let st = 0; st < 2; st++) {
        const mbS = poolTrav.get(32);
        mbS.addBox(sx * 12.6, SIDEWALK_Y + 0.085 + st * 0.16, 15.28 - st * 0.34, 17.2, 0.17, 0.38, colIvory, { groundY: SIDEWALK_Y });
      }
      // Subtle warm amber under-nosing LED accent along the flanking steps
      const mbO = poolOled.get(32);
      mbO.addBox(sx * 12.6, SIDEWALK_Y + 0.30, 14.96, 16.6, 0.04, 0.05, colWarmOled, { groundY: SIDEWALK_Y, aoStrength: 0.05 });
    }

    // Flush travertine welcome threshold carpet running through entrance_main (Y=0.16..0.19)
    const mbCarpet = poolTrav.get(64);
    mbCarpet.addBox(0, SIDEWALK_Y + 0.016, 16.8, 7.6, 0.032, 6.2, colIvory, { groundY: SIDEWALK_Y });
    const mbBrz = poolBronze.get(64);
    mbBrz.addBox(-3.82, SIDEWALK_Y + 0.02, 16.8, 0.12, 0.04, 6.2, colBronze, { groundY: SIDEWALK_Y });
    mbBrz.addBox(3.82, SIDEWALK_Y + 0.02, 16.8, 0.12, 0.04, 6.2, colBronze, { groundY: SIDEWALK_Y });

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (Main lobby box + tall rear fly-tower)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolConc = createPrimPool(grp, matConcrete, "diana_volume_concrete");
    const poolTrav = createPrimPool(grp, matTravertine, "diana_volume_travertine");
    const poolBronze = createPrimPool(grp, matBronze, "diana_volume_bronze");
    const poolOled = createPrimPool(grp, matOledAmber, "diana_volume_oled");

    // Rear main auditorium & fly-tower volume (solid, deep behind the open vestibule Z=7.4..-19.0)
    const mbBack = poolConc.get(256);
    mbBack.addBox(0, SIDEWALK_Y + (LOBBY_TOP_Y - SIDEWALK_Y) * 0.5, -5.8, 42.0, LOBBY_TOP_Y - SIDEWALK_Y, 26.4, colStone, { groundY: SIDEWALK_Y });

    // Tall signature fly-tower rising above the rear stagehouse (Z=-18.4..-5.6, Y=15.0..20.6)
    mbBack.addBox(0, (LOBBY_TOP_Y + FLY_TOP_Y) * 0.5, -12.0, 26.8, FLY_TOP_Y - LOBBY_TOP_Y, 12.8, colCream, { groundY: LOBBY_TOP_Y });

    // Side structural acoustic fins & recessed bays along -X and +X exterior walls
    for (const sx of [-1, 1]) {
      const wx = sx * 21.0;
      for (let i = 0; i < 8; i++) {
        const z = -17.2 + i * 4.2;
        const mbT = poolTrav.get(64);
        mbT.addBox(wx + sx * 0.28, SIDEWALK_Y + 7.4, z, 0.58, 14.8, 0.92, colCream, { groundY: SIDEWALK_Y });
        // Vertical recessed shadow reveal strip
        const mbB = poolBronze.get(32);
        mbB.addBox(wx + sx * 0.08, SIDEWALK_Y + 7.4, z + 2.1, 0.14, 13.6, 0.18, colCharcoal, { groundY: SIDEWALK_Y });
      }
      // Horizontal architectural relief band
      const mbBand = poolTrav.get(64);
      mbBand.addBox(wx + sx * 0.36, 5.2, -2.5, 0.72, 0.65, 33.4, colIvory, { groundY: SIDEWALK_Y });
      mbBand.addBox(wx + sx * 0.36, 10.6, -2.5, 0.72, 0.52, 33.4, colIvory, { groundY: SIDEWALK_Y });

      // Side wings of the front lobby box flanking the hollow vestibule (Z=7.4..14.0)
      const mbWing = poolConc.get(128);
      mbWing.addBox(sx * 12.3, SIDEWALK_Y + (LOBBY_TOP_Y - SIDEWALK_Y) * 0.5, 10.7, 17.4, LOBBY_TOP_Y - SIDEWALK_Y, 6.6, colCream, { groundY: SIDEWALK_Y });

      // Basalt water-table dado along side & rear base
      mbWing.addBox(wx + sx * 0.18, SIDEWALK_Y + 0.65, -2.5, 0.36, 1.3, 33.6, colBasalt, { groundY: SIDEWALK_Y });
    }

    // Upper facade bridge spanning OVER the open entrance vestibule (Y=4.8..15.2, Z=7.4..14.0)
    const mbBridge = poolTrav.get(128);
    mbBridge.addBox(0, (4.8 + LOBBY_TOP_Y) * 0.5, 10.7, 7.6, LOBBY_TOP_Y - 4.8, 6.6, colCream, { groundY: 4.8 });

    // Rear loading dock frame & service doors (-Z facade)
    const mbRear = poolConc.get(256);
    mbRear.addBox(0, SIDEWALK_Y + 0.65, -19.12, 42.0, 1.3, 0.36, colBasalt, { groundY: SIDEWALK_Y });
    addLouverScreenX(poolTrav, -18.0, 18.0, 5.4, 14.2, -19.22, 19, 0.42, 0.55, colCream, { groundY: SIDEWALK_Y });
    // Rear service portal canopy
    poolBronze.get(64).addBox(0, 4.35, -19.8, 7.2, 0.28, 1.8, colBronze, { groundY: SIDEWALK_Y });
    poolBronze.get(64).addBox(0, 2.2, -19.16, 5.6, 4.0, 0.22, colCharcoal, { groundY: SIDEWALK_Y });
    poolOled.get(32).addBox(0, 4.22, -20.5, 6.6, 0.06, 0.08, colWarmOled, { groundY: SIDEWALK_Y, aoStrength: 0.05 });

    // Vertical acoustic louvers on the tall fly-tower sides
    for (const sx of [-1, 1]) {
      addLouverScreenZ(poolTrav, sx * 13.56, 15.6, 19.8, -17.8, -6.2, 9, 0.38, 0.45, colStoneLight, { groundY: LOBBY_TOP_Y });
    }
    addLouverScreenX(poolTrav, -12.2, 12.2, 15.8, 19.8, -18.56, 15, 0.42, 0.42, colStoneLight, { groundY: LOBBY_TOP_Y });

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Sculpted_Facade_Or_Colonade (Iconic Teatro Diana front facade, marquee, blade sign)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolTrav = createPrimPool(grp, matTravertine, "diana_facade_travertine");
    const poolConc = createPrimPool(grp, matConcrete, "diana_facade_concrete");
    const poolBronze = createPrimPool(grp, matBronze, "diana_facade_bronze");
    const poolOled = createPrimPool(grp, matOledAmber, "diana_facade_oled_amber");
    const poolOrange = createPrimPool(grp, matOledOrange, "diana_facade_oled_orange");

    // Grand double-height colonnade piers along the front facade (+Z)
    // Carefully positioned clear of X in [-3.6, +3.6] portal opening!
    const pierPositions = [-20.2, -15.6, -11.0, -6.4, -4.15, 4.15, 6.4, 11.0, 15.6, 20.2];
    for (const px of pierPositions) {
      const isPortalFlank = Math.abs(Math.abs(px) - 4.15) < 0.2;
      const w = isPortalFlank ? 0.92 : 0.82;
      const d = isPortalFlank ? 1.15 : 0.96;
      addSculptedPier(poolTrav, poolBronze, px, SIDEWALK_Y, FACADE_Z + 0.45, w, d, 14.3, colIvory, colStoneLight, colBronze);
    }

    // Iconic projecting Teatro Diana cantilevered marquee / canopy over Av. 16 de Septiembre entrance
    // Bottom clears Y=4.85 so entrance_main (4.6m tall) is completely open!
    const marqueeZ0 = 14.0;
    const marqueeZ1 = 19.6;
    const marqueeCZ = (marqueeZ0 + marqueeZ1) * 0.5;
    const marqueeD = marqueeZ1 - marqueeZ0;
    const mbMarq = poolConc.get(256);
    mbMarq.addBox(0, 5.25, marqueeCZ, 27.6, 0.72, marqueeD, colBasalt, { groundY: 4.85 });
    // Stepped upper fascia crown
    mbMarq.addBox(0, 5.72, marqueeCZ + 0.12, 28.0, 0.34, marqueeD + 0.24, colCream, { groundY: 4.85 });
    // Lower chamfered bronze fascia band
    poolBronze.get(128).addBox(0, 4.92, marqueeZ1 + 0.04, 27.8, 0.16, 0.16, colBronze, { groundY: 4.85 });
    poolBronze.get(128).addBox(-13.84, 4.92, marqueeCZ, 0.16, 0.16, marqueeD + 0.12, colBronze, { groundY: 4.85 });
    poolBronze.get(128).addBox(13.84, 4.92, marqueeCZ, 0.16, 0.16, marqueeD + 0.12, colBronze, { groundY: 4.85 });

    // Glowing marquee sign strips on front and side faces (warm amber & orange OLED)
    poolOled.get(128).addBox(0, 5.26, marqueeZ1 + 0.06, 26.8, 0.28, 0.08, colWarmOled, { groundY: 4.85, aoStrength: 0.04 });
    poolOrange.get(64).addBox(0, 5.50, marqueeZ1 + 0.08, 27.2, 0.09, 0.08, colOrange, { groundY: 4.85, aoStrength: 0.04 });
    poolOled.get(64).addBox(-13.86, 5.26, marqueeCZ, 0.08, 0.26, marqueeD - 0.5, colWarmOled, { groundY: 4.85, aoStrength: 0.04 });
    poolOled.get(64).addBox(13.86, 5.26, marqueeCZ, 0.08, 0.26, marqueeD - 0.5, colWarmOled, { groundY: 4.85, aoStrength: 0.04 });

    // Coffered marquee underside ceiling with warm recessed downlight rings
    for (let ix = -5; ix <= 5; ix++) {
      for (let iz = 0; iz < 2; iz++) {
        const lx = ix * 2.25;
        const lz = 15.6 + iz * 2.2;
        poolBronze.get(64).addRing(lx, 4.88, lz, 0.14, 0.22, 0.03, 12, colBronze, { groundY: 4.8 });
        poolOled.get(64).addCylinder(lx, 4.885, lz, 0.13, 0.13, 0.02, 12, colWarmOled, { groundY: 4.8, aoStrength: 0.02 });
      }
    }

    // Diagonal bronze tension tie-rods suspending the marquee from upper facade
    for (const rx of [-11.0, -5.5, 5.5, 11.0]) {
      const mbRod = poolBronze.get(96);
      mbRod.addTube(
        [
          [rx, 5.86, 18.6],
          [rx, 7.6, 16.4],
          [rx, 9.2, 14.35],
        ],
        0.055,
        8,
        colBronze,
        { groundY: 5.5 }
      );
      mbRod.addBox(rx, 5.90, 18.6, 0.26, 0.18, 0.26, colBronze, { groundY: 5.8 });
      mbRod.addBox(rx, 9.20, 14.30, 0.28, 0.28, 0.22, colBronze, { groundY: 8.8 });
    }

    // Signature modernist upper facade brise-soleil louver screen (Y=6.2..13.8)
    addLouverScreenX(poolTrav, -19.4, 19.4, 6.2, 13.8, FACADE_Z + 0.96, 39, 0.18, 0.72, colIvory, { groundY: 6.2 });
    // Sculptural horizontal wave ribbon bars cutting across the louvers
    for (let r = 0; r < 3; r++) {
      const ry = 7.4 + r * 2.6;
      const mbRib = poolBronze.get(64);
      mbRib.addBox(0, ry, FACADE_Z + 1.36, 39.2, 0.14, 0.22, colBronze, { groundY: 6.2 });
    }

    // Sculptural vertical "TEATRO DIANA" blade pylon sign on the front-left wing (X=-15.6)
    const signX = -15.6;
    const signZ = 16.2;
    const mbSign = poolBronze.get(256);
    mbSign.addBox(signX, 13.2, signZ, 1.35, 14.2, 2.2, colBasalt, { groundY: 6.1 });
    mbSign.addBox(signX, 13.2, signZ + 1.12, 1.52, 14.4, 0.16, colBronze, { groundY: 6.1 });
    // Glowing vertical & stepped amber-orange bars evoking the iconic vertical sign lettering
    for (let i = 0; i < 11; i++) {
      const sy = 7.2 + i * 1.12;
      poolOled.get(64).addBox(signX, sy, signZ + 1.24, 0.72, 0.56, 0.09, colWarmOled, { groundY: 6.1, aoStrength: 0.04 });
      poolOrange.get(32).addBox(signX + 0.71, sy, signZ + 0.0, 0.08, 0.62, 1.75, colOrange, { groundY: 6.1, aoStrength: 0.04 });
      poolOrange.get(32).addBox(signX - 0.71, sy, signZ + 0.0, 0.08, 0.62, 1.75, colOrange, { groundY: 6.1, aoStrength: 0.04 });
    }
    // Connecting horizontal steel struts from pylon to facade
    for (const sy of [7.2, 12.2, 17.2]) {
      mbSign.addBox(signX, sy, 14.9, 0.42, 0.34, 1.6, colBronze, { groundY: sy - 0.2 });
    }

    // Paired curved taquilla / ticket-booth accent kiosks flanking the outer arcade wings
    for (const sx of [-1, 1]) {
      const kx = sx * 13.3;
      const kz = 14.95;
      poolConc.get(128).addBox(kx, SIDEWALK_Y + 0.85, kz, 3.6, 1.05, 1.1, colBasalt, { groundY: SIDEWALK_Y });
      poolTrav.get(64).addBox(kx, SIDEWALK_Y + 1.42, kz, 3.85, 0.14, 1.32, colIvory, { groundY: SIDEWALK_Y });
      poolBronze.get(64).addBox(kx, SIDEWALK_Y + 2.95, kz, 3.9, 0.18, 1.38, colBronze, { groundY: SIDEWALK_Y });
      poolOled.get(32).addBox(kx, SIDEWALK_Y + 2.86, kz + 0.66, 3.5, 0.06, 0.06, colWarmOled, { groundY: SIDEWALK_Y, aoStrength: 0.04 });
    }

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 4. entrance_main (TRUE HOLLOW walkable vestibule portal facing +Z)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolTrav = createPrimPool(grp, matTravertine, "diana_vestibule_travertine");
    const poolWood = createPrimPool(grp, matWood, "diana_vestibule_parota");
    const poolBronze = createPrimPool(grp, matBronze, "diana_vestibule_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "diana_vestibule_glass");
    const poolOled = createPrimPool(grp, matOledAmber, "diana_vestibule_oled");

    // Open walkable vestibule spans X: -3.6..+3.6, Y: 0.16..4.6, Z: 7.4..14.0 (depth 6.6m)
    // Interior terrazzo floor
    poolTrav.get(64).addBox(0, SIDEWALK_Y + 0.015, 10.7, 7.6, 0.03, LOBBY_DEPTH + 0.2, colIvory, { groundY: SIDEWALK_Y });

    // Flanking interior vestibule acoustic parota walls (left & right only — portal stays open!)
    for (const sx of [-1, 1]) {
      const wx = sx * (PORTAL_HALF_W + 0.18);
      poolWood.get(128).addBox(wx, SIDEWALK_Y + 2.35, 10.7, 0.36, 4.7, LOBBY_DEPTH, colParota, { groundY: SIDEWALK_Y });
      // Acoustic vertical slat trim on interior walls
      addLouverScreenZ(poolWood, sx * (PORTAL_HALF_W - 0.04), SIDEWALK_Y + 0.4, 4.45, 8.0, 13.4, 15, 0.09, 0.09, shadeColor(colParota, 1.16), { groundY: SIDEWALK_Y });
      // Bronze outer portal jambs & parked-open glass double doors
      poolBronze.get(64).addBox(sx * PORTAL_HALF_W, SIDEWALK_Y + 2.3, FACADE_Z, 0.34, 4.6, 0.56, colBronze, { groundY: SIDEWALK_Y });
      // Open door leaf swung back along the inner jamb
      poolBronze.get(64).addBox(sx * (PORTAL_HALF_W - 0.22), SIDEWALK_Y + 1.55, 12.9, 0.10, 3.1, 1.65, colBronze, { groundY: SIDEWALK_Y });
      poolGlass.get(32).addBox(sx * (PORTAL_HALF_W - 0.22), SIDEWALK_Y + 1.55, 12.9, 0.04, 2.7, 1.35, colGlassTint, { groundY: SIDEWALK_Y });
      // Warm interior wall sconce bars
      poolOled.get(32).addBox(sx * (PORTAL_HALF_W - 0.12), 2.8, 10.6, 0.06, 1.4, 0.14, colWarmOled, { groundY: SIDEWALK_Y, aoStrength: 0.04 });
    }

    // Vestibule back inner wall (Z=7.4) with warm double grand theatre foyer doors frame
    poolWood.get(64).addBox(0, SIDEWALK_Y + 2.35, 7.35, 7.6, 4.7, 0.24, colParota, { groundY: SIDEWALK_Y });
    poolBronze.get(64).addBox(0, SIDEWALK_Y + 1.85, 7.50, 5.0, 3.7, 0.14, colBronze, { groundY: SIDEWALK_Y });
    poolGlass.get(64).addBox(0, SIDEWALK_Y + 1.85, 7.53, 4.5, 3.3, 0.06, colGlassTint, { groundY: SIDEWALK_Y });
    poolBronze.get(64).addBox(0, SIDEWALK_Y + 1.85, 7.56, 0.12, 3.3, 0.08, colBronze, { groundY: SIDEWALK_Y });

    // Sculpted bronze portal header / transom lintel (starts cleanly at Y=4.60!)
    poolBronze.get(64).addBox(0, PORTAL_H + 0.22, FACADE_Z, 8.2, 0.44, 0.72, colBronze, { groundY: PORTAL_H });
    poolOled.get(32).addBox(0, PORTAL_H + 0.02, FACADE_Z + 0.18, 7.2, 0.06, 0.18, colWarmOled, { groundY: PORTAL_H, aoStrength: 0.03 });

    // Coffered interior vestibule ceiling at Y=4.76 with warm amber light coves
    poolTrav.get(64).addBox(0, 4.76, 10.7, 7.8, 0.24, LOBBY_DEPTH, colCream, { groundY: 4.6 });
    for (let i = 0; i < 3; i++) {
      const cz = 8.8 + i * 1.9;
      poolBronze.get(32).addBox(0, 4.62, cz, 7.0, 0.08, 0.24, colBronze, { groundY: 4.6 });
      poolOled.get(32).addBox(0, 4.62, cz + 0.9, 5.8, 0.05, 0.14, colWarmOled, { groundY: 4.6, aoStrength: 0.03 });
    }

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames (Curtain walls, bronze mullions, stairwell slots)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolGlass = createPrimPool(grp, matGlass, "diana_glazing_glass");
    const poolBronze = createPrimPool(grp, matBronze, "diana_glazing_mullions");
    const poolOled = createPrimPool(grp, matOledAmber, "diana_glazing_interior_glow");

    // Flanking ground-level curtain walls along +Z facade (X=-19.4..-4.9 and X=+4.9..+19.4)
    for (const sx of [-1, 1]) {
      const x0 = sx < 0 ? -19.5 : 4.9;
      const x1 = sx < 0 ? -4.9 : 19.5;
      const cx = (x0 + x1) * 0.5;
      const span = x1 - x0;
      const zGlass = FACADE_Z - 0.18;

      poolGlass.get(32).addBox(cx, 2.65, zGlass, span, 4.2, 0.08, colGlassTint, { groundY: SIDEWALK_Y });
      // Interior warm amber glow strip behind the lobby glass
      poolOled.get(32).addBox(cx, 3.85, zGlass - 0.28, span - 1.2, 0.18, 0.10, colWarmOled, { groundY: 3.5, aoStrength: 0.05 });

      // Bronze curtain wall mullions & transoms
      const numM = 11;
      for (let i = 0; i < numM; i++) {
        const mx = x0 + (i / (numM - 1)) * span;
        poolBronze.get(32).addBox(mx, 2.65, zGlass + 0.05, 0.12, 4.3, 0.20, colBronze, { groundY: SIDEWALK_Y });
      }
      for (const my of [0.58, 2.15, 3.55, 4.72]) {
        poolBronze.get(32).addBox(cx, my, zGlass + 0.05, span + 0.1, 0.12, 0.22, colBronze, { groundY: SIDEWALK_Y });
      }
    }

    // Double-height upper foyer curtain wall recessed behind the louver screen (Y=6.1..13.9)
    poolGlass.get(64).addBox(0, 10.0, FACADE_Z - 0.08, 39.2, 7.6, 0.09, colGlassTint, { groundY: 6.1 });
    for (let i = 0; i < 21; i++) {
      const mx = -19.5 + (i / 20) * 39.0;
      poolBronze.get(32).addBox(mx, 10.0, FACADE_Z + 0.02, 0.13, 7.7, 0.22, colBronze, { groundY: 6.1 });
    }
    for (const my of [6.2, 8.7, 11.2, 13.8]) {
      poolBronze.get(32).addBox(0, my, FACADE_Z + 0.02, 39.4, 0.15, 0.24, colBronze, { groundY: 6.1 });
      if (my > 6.5 && my < 13.5) {
        poolOled.get(32).addBox(0, my - 0.25, FACADE_Z - 0.32, 36.8, 0.14, 0.08, colWarmOled, { groundY: my, aoStrength: 0.05 });
      }
    }

    // Vertical acoustic slot windows along -X and +X side facades
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const z = -11.0 + i * 4.2;
        const wx = sx * 21.02;
        poolGlass.get(32).addBox(wx, 8.0, z + 2.1, 0.10, 4.2, 0.85, colGlassTint, { groundY: 5.5 });
        poolBronze.get(32).addBox(wx + sx * 0.06, 8.0, z + 1.66, 0.16, 4.3, 0.10, colBronze, { groundY: 5.5 });
        poolBronze.get(32).addBox(wx + sx * 0.06, 8.0, z + 2.54, 0.16, 4.3, 0.10, colBronze, { groundY: 5.5 });
        poolBronze.get(32).addBox(wx + sx * 0.06, 10.12, z + 2.1, 0.18, 0.12, 0.98, colBronze, { groundY: 5.5 });
        poolBronze.get(32).addBox(wx + sx * 0.06, 5.88, z + 2.1, 0.18, 0.12, 0.98, colBronze, { groundY: 5.5 });
      }
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (Multi-stepped cornices, bronze coping, amber wash coves)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolTrav = createPrimPool(grp, matTravertine, "diana_cornice_travertine");
    const poolBronze = createPrimPool(grp, matBronze, "diana_cornice_bronze");
    const poolOled = createPrimPool(grp, matOledAmber, "diana_cornice_oled");

    // Multi-stepped projecting cornice wrapping the main lobby volume (Y=14.6..15.8)
    const lobbyProfile = [
      [0.0, 0.0],
      [0.32, 0.0],
      [0.32, 0.24],
      [0.62, 0.42],
      [0.62, 0.72],
      [0.86, 0.88],
      [0.86, 1.18],
      [0.0, 1.18],
    ];
    const mbC = poolTrav.get(4096);
    mbC.addCorniceProfile(0, 14.6, -2.5, 42.2, 0.86, lobbyProfile, colIvory, { wrapRect: [42.2, 33.2], groundY: 14.6 });

    // Parapet cap wall + bronze drip-edge flashing around main roof
    const mbB = poolBronze.get(256);
    mbB.addBox(0, 15.88, 14.8, 43.8, 0.14, 0.42, colBronze, { groundY: 15.6 });
    mbB.addBox(0, 15.88, -19.8, 43.8, 0.14, 0.42, colBronze, { groundY: 15.6 });
    mbB.addBox(-21.8, 15.88, -2.5, 0.42, 0.14, 34.8, colBronze, { groundY: 15.6 });
    mbB.addBox(21.8, 15.88, -2.5, 0.42, 0.14, 34.8, colBronze, { groundY: 15.6 });

    // Warm-amber architectural cove wash strip tucked beneath the main front cornice
    poolOled.get(64).addBox(0, 14.56, 14.48, 41.2, 0.08, 0.12, colWarmOled, { groundY: 14.4, aoStrength: 0.04 });

    // Upper fly-tower stepped cornice (Y=20.2..21.1)
    const flyProfile = [
      [0.0, 0.0],
      [0.24, 0.0],
      [0.24, 0.22],
      [0.54, 0.48],
      [0.54, 0.86],
      [0.0, 0.86],
    ];
    mbC.addCorniceProfile(0, 20.2, -12.0, 27.0, 0.54, flyProfile, colIvory, { wrapRect: [27.0, 13.0], groundY: 20.2 });

    // Fly-tower bronze flashing cap & front amber wash strip
    mbB.addBox(0, 21.12, -5.1, 28.0, 0.12, 0.36, colBronze, { groundY: 20.9 });
    mbB.addBox(0, 21.12, -18.9, 28.0, 0.12, 0.36, colBronze, { groundY: 20.9 });
    mbB.addBox(-13.85, 21.12, -12.0, 0.36, 0.12, 13.8, colBronze, { groundY: 20.9 });
    mbB.addBox(13.85, 21.12, -12.0, 0.36, 0.12, 13.8, colBronze, { groundY: 20.9 });
    poolOled.get(64).addBox(0, 20.16, -5.24, 26.2, 0.08, 0.10, colWarmOled, { groundY: 20.0, aoStrength: 0.04 });

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (Skylights, HVAC, solar arrays, tinacos, beacon)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolConc = createPrimPool(grp, matConcrete, "diana_azotea_concrete");
    const poolBronze = createPrimPool(grp, matBronze, "diana_azotea_bronze");
    const poolGlass = createPrimPool(grp, matGlass, "diana_azotea_skylight");
    const poolOled = createPrimPool(grp, matOledOrange, "diana_azotea_beacon");

    const roofY = 15.22;
    const flyRoofY = 20.62;

    // Elastomeric terracotta-taupe roof membrane over main lobby & auditorium deck
    poolConc.get(64).addBox(0, roofY + 0.04, -2.5, 41.2, 0.08, 32.2, colTerra, { groundY: roofY });
    poolConc.get(64).addBox(0, flyRoofY + 0.04, -12.0, 25.8, 0.08, 12.0, colStoneDark, { groundY: flyRoofY });

    // Central raised barrel/ridge skylight monitor over the grand foyer (Z=2.5..9.5)
    poolConc.get(128).addBox(0, roofY + 0.42, 6.2, 14.8, 0.72, 6.4, colCream, { groundY: roofY });
    poolGlass.get(256).addGabledRoof(0, roofY + 0.78, 6.2, 14.4, 6.0, 1.35, colGlassTint, { groundY: roofY + 0.75 });
    // Bronze skylight mullions
    for (let i = -5; i <= 5; i++) {
      poolBronze.get(64).addBox(i * 1.38, roofY + 1.48, 6.2, 0.10, 1.32, 6.1, colBronze, { groundY: roofY + 0.75 });
    }

    // Dual screened HVAC chiller arrays flanking the skylight on main azotea
    for (const sx of [-1, 1]) {
      const hx = sx * 14.2;
      const hz = 2.8;
      // Acoustic louver screen enclosure
      poolBronze.get(256).addBox(hx, roofY + 0.85, hz + 2.8, 6.8, 1.6, 0.14, colCharcoal, { groundY: roofY });
      poolBronze.get(256).addBox(hx, roofY + 0.85, hz - 2.8, 6.8, 1.6, 0.14, colCharcoal, { groundY: roofY });
      poolBronze.get(256).addBox(hx - 3.4, roofY + 0.85, hz, 0.14, 1.6, 5.7, colCharcoal, { groundY: roofY });
      poolBronze.get(256).addBox(hx + 3.4, roofY + 0.85, hz, 0.14, 1.6, 5.7, colCharcoal, { groundY: roofY });
      // Chiller units + rotary fan rings
      for (const dz of [-1.2, 1.2]) {
        poolConc.get(64).addBox(hx, roofY + 0.56, hz + dz, 4.6, 1.04, 1.75, colStoneLight, { groundY: roofY });
        for (const dx of [-1.35, 0, 1.35]) {
          poolBronze.get(128).addRing(hx + dx, roofY + 1.12, hz + dz, 0.30, 0.52, 0.08, 14, colBronze, { groundY: roofY + 1.0 });
          poolBronze.get(64).addCylinder(hx + dx, roofY + 1.08, hz + dz, 0.12, 0.12, 0.10, 10, colCharcoal, { groundY: roofY + 1.0 });
        }
      }

      // Warm zero-blue solar thermal arrays along forward flanks
      for (let r = 0; r < 2; r++) {
        const sz = 9.8 + r * 2.2;
        poolBronze.get(96).addBox(sx * 13.8, roofY + 0.48, sz, 6.2, 0.08, 1.35, colBasalt, { groundY: roofY });
        for (let p = -2; p <= 2; p++) {
          poolBronze.get(32).addBox(sx * 13.8 + p * 1.2, roofY + 0.55, sz, 1.08, 0.04, 1.22, colBronze, { groundY: roofY });
        }
      }
    }

    // Tinaco / water cistern cluster on fly-tower rear roof
    for (let i = 0; i < 3; i++) {
      const tx = -8.6 + i * 2.4;
      const tz = -15.4;
      poolBronze.get(64).addBox(tx, flyRoofY + 0.25, tz, 1.35, 0.42, 1.35, colCharcoal, { groundY: flyRoofY });
      poolConc.get(256).addLathe(
        tx,
        flyRoofY + 0.46,
        tz,
        [
          [0.54, 0.0],
          [0.58, 0.36],
          [0.54, 0.72],
          [0.58, 1.08],
          [0.24, 1.38],
          [0.08, 1.44],
        ],
        16,
        colBasalt,
        { groundY: flyRoofY + 0.45 }
      );
    }

    // Fly-tower roof stair bulkhead penthouse & warm amber aviation beacon masts
    poolConc.get(128).addBox(6.8, flyRoofY + 0.72, -13.2, 5.2, 1.36, 4.4, colCream, { groundY: flyRoofY });
    poolBronze.get(64).addBox(6.8, flyRoofY + 1.45, -13.2, 5.4, 0.12, 4.6, colBronze, { groundY: flyRoofY + 1.3 });
    for (const sx of [-1, 1]) {
      const mx = sx * 12.2;
      const mz = -6.8;
      poolBronze.get(64).addCylinder(mx, flyRoofY, mz, 0.09, 0.05, 1.35, 10, colBronze, { groundY: flyRoofY });
      poolOled.get(64).addSphere(mx, flyRoofY + 1.40, mz, 0.12, 8, 10, colOrange, { groundY: flyRoofY + 1.3, aoStrength: 0.02 });
    }

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (Off-asphalt tree planters, bollards, lamps, benches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolConc = createPrimPool(grp, matConcrete, "diana_props_concrete");
    const poolBronze = createPrimPool(grp, matBronze, "diana_props_bronze");
    const poolWood = createPrimPool(grp, matWood, "diana_props_wood");
    const poolPlant = createPrimPool(grp, matBotanical, "diana_props_botanical");
    const poolOled = createPrimPool(grp, matOledAmber, "diana_props_oled");

    // Sculpted bronze & stone bollards along the Av. 16 de Septiembre plaza edge (leaving X=-4.6..+4.6 open!)
    const bollardXs = [-20.0, -17.2, -14.4, -11.6, -8.8, -6.0, 6.0, 8.8, 11.6, 14.4, 17.2, 20.0];
    for (const bx of bollardXs) {
      const bz = 20.6;
      poolConc.get(160).addCylinder(bx, SIDEWALK_Y, bz, 0.15, 0.14, 0.72, 18, colStoneDark, { groundY: SIDEWALK_Y });
      poolBronze.get(160).addCylinder(bx, SIDEWALK_Y + 0.72, bz, 0.145, 0.135, 0.18, 18, colBronze, { groundY: SIDEWALK_Y + 0.7 });
      poolOled.get(128).addRing(bx, SIDEWALK_Y + 0.80, bz, 0.11, 0.15, 0.05, 18, colWarmOled, { groundY: SIDEWALK_Y + 0.7, aoStrength: 0.03 });
    }
    // Side corner bollards along -X and +X walkways
    for (const sx of [-1, 1]) {
      for (const bz of [17.8, 14.6, 11.4, -18.8]) {
        const bx = sx * 23.0;
        poolConc.get(160).addCylinder(bx, SIDEWALK_Y, bz, 0.14, 0.13, 0.70, 18, colStoneDark, { groundY: SIDEWALK_Y });
        poolBronze.get(160).addCylinder(bx, SIDEWALK_Y + 0.70, bz, 0.135, 0.125, 0.18, 18, colBronze, { groundY: SIDEWALK_Y + 0.68 });
        poolOled.get(128).addRing(bx, SIDEWALK_Y + 0.78, bz, 0.10, 0.14, 0.05, 18, colWarmOled, { groundY: SIDEWALK_Y + 0.68, aoStrength: 0.03 });
      }
    }

    // Raised stone tree planters strictly inside the plaza wings (far from roadway!)
    const treePositions = [
      [-19.2, 17.6, 1401],
      [19.2, 17.6, 1402],
      [-22.2, 8.2, 1403],
      [22.2, 8.2, 1404],
      [-22.2, -5.8, 1405],
      [22.2, -5.8, 1406],
      [-22.2, -16.8, 1407],
      [22.2, -16.8, 1408],
    ];
    for (let i = 0; i < treePositions.length; i++) {
      const [tx, tz, seed] = treePositions[i];
      poolConc.get(192).addRing(tx, SIDEWALK_Y, tz, 0.82, 1.18, 0.36, 22, colCream, { groundY: SIDEWALK_Y });
      poolBronze.get(160).addRing(tx, SIDEWALK_Y + 0.34, tz, 0.32, 0.80, 0.04, 22, colBronze, { groundY: SIDEWALK_Y + 0.3 });
      poolPlant.get(9600).addTreeCluster(
        tx,
        SIDEWALK_Y + 0.30,
        tz,
        2,
        0.88,
        7.8 + (i % 3) * 0.75,
        colParota,
        i % 2 === 0 ? colGreen : colFoliageAlt,
        {
          seed,
          trunkSegs: 10,
          canopyLatSegs: 12,
          canopyLonSegs: 14,
          groundY: SIDEWALK_Y + 0.3,
        }
      );
    }

    // Sculptural agave planters flanking the marquee steps & side entrances
    const agaveDefs = [
      [-9.8, 16.4, 1.05, 7],
      [9.8, 16.4, 1.05, 3],
      [-16.2, 16.4, 0.96, 11],
      [16.2, 16.4, 0.96, 15],
    ];
    for (const [ax, az, scale, seed] of agaveDefs) {
      poolConc.get(160).addRing(ax, SIDEWALK_Y, az, 0.68, 0.96, 0.44, 20, colStoneLight, { groundY: SIDEWALK_Y });
      addAgaveCluster(poolPlant, ax, SIDEWALK_Y + 0.38, az, scale, colAgave, seed);
    }

    // Modernist bronze plaza lamps along the Av. 16 de Septiembre frontage and sides
    const lampDefs = [
      [-14.8, 19.6, Math.PI],
      [-7.2, 19.6, Math.PI],
      [7.2, 19.6, Math.PI],
      [14.8, 19.6, Math.PI],
      [-22.2, 14.5, Math.PI * 0.5],
      [22.2, 14.5, -Math.PI * 0.5],
      [-22.2, 1.2, Math.PI * 0.5],
      [22.2, 1.2, -Math.PI * 0.5],
      [-22.2, -12.6, Math.PI * 0.5],
      [22.2, -12.6, -Math.PI * 0.5],
    ];
    for (const [lx, lz, yaw] of lampDefs) {
      addPlazaLamp(poolBronze, poolOled, lx, SIDEWALK_Y, lz, 4.9, yaw, colBronze, colWarmOled);
    }

    // Parota & bronze benches flanking the plaza wings
    const benchDefs = [
      [-14.4, 17.6, 2.2, 0.0],
      [14.4, 17.6, 2.2, 0.0],
      [-11.2, 18.8, 2.0, 0.0],
      [11.2, 18.8, 2.0, 0.0],
    ];
    for (const [bx, bz, len, yaw] of benchDefs) {
      addPlazaBench(poolWood, poolBronze, bx, SIDEWALK_Y, bz, len, yaw, colParota, colBronze);
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // Assemble root hierarchy strictly matching requiredParts + entrance_main (no duplicates, no mesh on root)
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNames = [];
  for (const partName of entry.requiredParts) {
    if (partName === rootName) continue;
    childNames.push(partName);
  }
  if (!childNames.includes("entrance_main")) {
    childNames.push("entrance_main");
  }

  const orderedChildren = childNames.map((partName) => {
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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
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
        localZ: FACADE_Z,
        widthM: PORTAL_HALF_W * 2,
        heightM: PORTAL_H,
        hollowDepthM: LOBBY_DEPTH,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildL140();
