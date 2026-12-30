#!/usr/bin/env node
/**
 * Wave-6 Interior Shard Builder: I28
 * Estacion SITEUR Zapopan Centro L3 Viaducto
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
const SHARD_ID = "I28";
const BUILDER_NAME = "build_I28.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Hidalgo";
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
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
      }
      return current;
    },
  };
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

/**
 * Adds a smooth curved arch beam or box-section rib spanning from (x0,y0) to (x1,y1)
 * with arch rise at the midpoint, oriented along X (constant Z) or Z (constant X).
 */
function addParabolicRib(pool, opts) {
  const {
    axis = "x",
    fixedCoord = 0,
    start = -6,
    end = 6,
    baseY = 5,
    rise = 4,
    width = 0.45,
    height = 0.55,
    segs = 20,
    color,
    aoStrength = 0.28,
    uvScale = 0.35,
  } = opts;

  const needed = (segs + 1) * 16 + 32;
  const mb = pool.get(needed);
  const hw = width * 0.5;
  const hh = height * 0.5;

  const evalCenter = (t) => {
    const s = start + (end - start) * t;
    const arch = 4 * t * (1 - t); // 0 at ends, 1 at center
    const y = baseY + rise * arch;
    if (axis === "x") return [s, y, fixedCoord];
    return [fixedCoord, y, s];
  };

  const evalTangent = (t) => {
    const ds = end - start;
    const dy = rise * (4 - 8 * t);
    if (axis === "x") return norm3(ds, dy, 0);
    return norm3(0, dy, ds);
  };

  const makeRing = (t) => {
    const c = evalCenter(t);
    const tan = evalTangent(t);
    const lat = axis === "x" ? [0, 0, 1] : [1, 0, 0];
    const up = norm3(...cross3(lat[0], lat[1], lat[2], tan[0], tan[1], tan[2]));
    const pt = (u, v) => [
      c[0] + lat[0] * u + up[0] * v,
      c[1] + lat[1] * u + up[1] * v,
      c[2] + lat[2] * u + up[2] * v,
    ];
    return [
      pt(-hw, -hh),
      pt(hw, -hh),
      pt(hw, hh),
      pt(-hw, hh),
    ];
  };

  const rings = [];
  for (let i = 0; i <= segs; i++) {
    rings.push(makeRing(i / segs));
  }

  for (let i = 0; i < segs; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      mb.addFlatQuad(r0[k], r0[kn], r1[kn], r1[k], color, {
        uvScale,
        aoStrength,
      });
    }
  }
  // End caps
  const rs = rings[0];
  mb.addFlatQuad(rs[3], rs[2], rs[1], rs[0], shadeColor(color, 0.92), { uvScale, aoStrength });
  const re = rings[segs];
  mb.addFlatQuad(re[0], re[1], re[2], re[3], shadeColor(color, 0.92), { uvScale, aoStrength });
}

/**
 * Adds a double-sided curved vault panel strip between two Z coordinates following roofY(x).
 */
function addVaultStrip(pool, x0, x1, z0, z1, segsX, segsZ, roofYFn, thickness, colorFn, uvScale = 0.25) {
  const mb = pool.get((segsX + 1) * (segsZ + 1) * 4 + segsX * 16 + segsZ * 16);
  const dx = (x1 - x0) / segsX;
  const dz = (z1 - z0) / segsZ;

  // Top & bottom grids
  for (let iz = 0; iz < segsZ; iz++) {
    const za = z0 + iz * dz;
    const zb = za + dz;
    for (let ix = 0; ix < segsX; ix++) {
      const xa = x0 + ix * dx;
      const xb = xa + dx;
      const ya = roofYFn(xa);
      const yb = roofYFn(xb);
      const col = colorFn(ix, iz);

      // Top face (+Y normal)
      mb.addFlatQuad(
        [xa, ya + thickness, zb],
        [xb, yb + thickness, zb],
        [xb, yb + thickness, za],
        [xa, ya + thickness, za],
        shadeColor(col, 1.02),
        { uvScale, aoStrength: 0.18 }
      );
      // Bottom soffit (-Y normal)
      mb.addFlatQuad(
        [xa, ya, za],
        [xb, yb, za],
        [xb, yb, zb],
        [xa, ya, zb],
        shadeColor(col, 0.88),
        { uvScale, aoStrength: 0.3 }
      );
    }
  }
  // Front (+Z) and Back (-Z) fascias
  for (let ix = 0; ix < segsX; ix++) {
    const xa = x0 + ix * dx;
    const xb = xa + dx;
    const ya = roofYFn(xa);
    const yb = roofYFn(xb);
    const col = shadeColor(colorFn(ix, 0), 0.94);
    mb.addFlatQuad([xa, ya, z1], [xb, yb, z1], [xb, yb + thickness, z1], [xa, ya + thickness, z1], col, { uvScale, aoStrength: 0.25 });
    mb.addFlatQuad([xb, yb, z0], [xa, ya, z0], [xa, ya + thickness, z0], [xb, yb + thickness, z0], col, { uvScale, aoStrength: 0.25 });
  }
  // Side edges (-X and +X)
  const yL = roofYFn(x0);
  const yR = roofYFn(x1);
  const cEdge = shadeColor(colorFn(0, 0), 0.92);
  mb.addFlatQuad([x0, yL, z0], [x0, yL, z1], [x0, yL + thickness, z1], [x0, yL + thickness, z0], cEdge, { uvScale, aoStrength: 0.25 });
  mb.addFlatQuad([x1, yR, z1], [x1, yR, z0], [x1, yR + thickness, z0], [x1, yR + thickness, z1], cEdge, { uvScale, aoStrength: 0.25 });
}

/**
 * Adds a sculpted transit bench with slatted parota wood seat/backrest and dark steel frames.
 */
function addTransitBench(poolWood, poolMetal, cx, cz, yaw, cWood, cMetal, cAccent) {
  const mw = poolWood.get(1600);
  const mm = poolMetal.get(1200);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

  const length = 2.6;
  // 3 cast-iron leg frames
  for (const lx of [-1.05, 0.0, 1.05]) {
    const [bx, bz] = xform(lx, 0);
    mm.addBox(bx, 0.22, bz, 0.08, 0.44, 0.56, cMetal, { yaw, uvScale: 1.0 });
    mm.addBox(bx, 0.025, bz, 0.16, 0.05, 0.68, shadeColor(cMetal, 0.85), { yaw, uvScale: 1.0 });
    // Armrest loop
    const [ax, az] = xform(lx, 0.04);
    mm.addBox(ax, 0.62, az, 0.06, 0.04, 0.48, cAccent, { yaw, uvScale: 1.0 });
    const [px, pz] = xform(lx, 0.24);
    mm.addBox(px, 0.52, pz, 0.06, 0.2, 0.05, cMetal, { yaw, uvScale: 1.0 });
    // Back support post
    const [bkx, bkz] = xform(lx, -0.24);
    mm.addBox(bkx, 0.68, bkz, 0.07, 0.54, 0.06, cMetal, { yaw, uvScale: 1.0 });
  }
  // Longitudinal tie beam
  mm.addBox(cx, 0.34, cz, length - 0.1, 0.06, 0.12, shadeColor(cMetal, 0.9), { yaw, uvScale: 1.0 });
  // 6 seat slats (parota wood)
  for (let i = 0; i < 6; i++) {
    const lz = -0.22 + i * 0.088;
    const [sx, sz] = xform(0, lz);
    const tone = i % 2 === 0 ? 1.0 : 0.92;
    mw.addBox(sx, 0.465, sz, length, 0.042, 0.068, shadeColor(cWood, tone), { yaw, uvScale: 0.8 });
  }
  // 4 backrest slats
  for (let i = 0; i < 4; i++) {
    const y = 0.62 + i * 0.095;
    const lz = -0.22 - i * 0.015;
    const [sx, sz] = xform(0, lz);
    mw.addBox(sx, y, sz, length, 0.072, 0.036, shadeColor(cWood, 0.96 - i * 0.025), { yaw, uvScale: 0.8 });
  }
}

/**
 * Adds a sculpted SITEUR fare gate (turnstile pedestal) with brushed steel body & warm LED strip.
 */
function addFareGate(poolMetal, poolGlass, poolGlow, cx, cz, cSteel, cDark, cGreen, cAmber) {
  const mm = poolMetal.get(800);
  const mg = poolGlass.get(300);
  const ml = poolGlow.get(300);
  // Base plinth
  mm.addBox(cx, 0.03, cz, 0.34, 0.06, 1.56, cDark, { uvScale: 1.0 });
  // Main brushed steel housing
  mm.addBox(cx, 0.52, cz, 0.28, 0.92, 1.44, cSteel, { uvScale: 0.8 });
  // Rounded nose caps front & back
  mm.addCylinder(cx, 0.06, cz + 0.72, 0.14, 0.14, 0.92, 14, cSteel, { aoStrength: 0.28 });
  mm.addCylinder(cx, 0.06, cz - 0.72, 0.14, 0.14, 0.92, 14, cSteel, { aoStrength: 0.28 });
  // Top reader console
  mm.addBox(cx, 1.0, cz, 0.3, 0.05, 1.46, cDark, { uvScale: 1.0 });
  // Card tap pad (+Z side)
  mm.addBox(cx, 1.035, cz + 0.48, 0.2, 0.025, 0.22, cGreen, { uvScale: 1.0 });
  // Side glass flap wing indicators (open/retracted warm amber trim)
  mg.addBox(cx, 0.62, cz, 0.32, 0.48, 0.06, shadeColor([0.45, 0.35, 0.24, 1], 1.0), { uvScale: 1.0 });
  // Status LED strip (warm green / amber — ZERO blue!)
  ml.addBox(cx, 0.94, cz + 0.86, 0.18, 0.06, 0.03, cGreen, { aoStrength: 0.05 });
  ml.addBox(cx, 0.94, cz - 0.86, 0.18, 0.06, 0.03, cAmber, { aoStrength: 0.05 });
}

/**
 * Adds a Mi Movilidad Ticket Vending Machine (TVM) kiosk.
 */
function addTicketKiosk(poolMetal, poolDark, poolGlow, cx, cz, yaw, cBody, cGreen, cOrange, cAmber) {
  const mm = poolMetal.get(900);
  const md = poolDark.get(600);
  const ml = poolGlow.get(300);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

  // Recessed base kickplate
  mm.addBox(cx, 0.06, cz, 1.05, 0.12, 0.68, cBody, { yaw, uvScale: 0.8 });
  // Main cabinet
  md.addBox(cx, 1.15, cz, 1.1, 2.06, 0.72, cBody, { yaw, uvScale: 0.6 });
  // Green L3 header fascia
  const [hx, hz] = xform(0, 0.37);
  mm.addBox(hx, 2.02, hz, 1.12, 0.34, 0.08, cGreen, { yaw, uvScale: 0.8 });
  // Orange accent strip
  mm.addBox(hx, 1.82, hz, 1.12, 0.06, 0.09, cOrange, { yaw, uvScale: 0.8 });
  // Glowing warm amber touchscreen panel
  const [sx, sz] = xform(-0.18, 0.37);
  ml.addBox(sx, 1.32, sz, 0.56, 0.44, 0.03, cAmber, { yaw, aoStrength: 0.05 });
  // Card slot & coin tray
  const [tx, tz] = xform(0.28, 0.37);
  md.addBox(tx, 1.24, tz, 0.24, 0.52, 0.06, shadeColor(cBody, 0.68), { yaw, uvScale: 1.0 });
  mm.addBox(cx, 0.78, cz + 0.28 * c, 0.9, 0.08, 0.28, shadeColor(cBody, 0.78), { yaw, uvScale: 1.0 });
  // Protective top hood canopy
  const [cx2, cz2] = xform(0, 0.14);
  mm.addBox(cx2, 2.24, cz2, 1.22, 0.09, 1.02, shadeColor(cBody, 0.85), { yaw, uvScale: 0.7 });
}

/**
 * Adds a double-sided wayfinding totem / transit map display pillar.
 */
function addWayfindingTotem(poolMetal, poolDark, poolGlow, cx, cz, yaw, cStone, cGreen, cOrange, cAmber) {
  const mm = poolMetal.get(700);
  const md = poolDark.get(500);
  const ml = poolGlow.get(300);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

  mm.addBox(cx, 0.08, cz, 0.92, 0.16, 0.36, cStone, { yaw, uvScale: 0.8 });
  md.addBox(cx, 1.36, cz, 0.82, 2.4, 0.26, shadeColor(cStone, 0.45), { yaw, uvScale: 0.6 });
  // Side orange stripes
  for (const lx of [-0.425, 0.425]) {
    const [ex, ez] = xform(lx, 0);
    mm.addBox(ex, 1.36, ez, 0.04, 2.38, 0.2, cOrange, { yaw, uvScale: 0.8 });
  }
  // Top L3 green crown
  mm.addBox(cx, 2.44, cz, 0.88, 0.3, 0.3, cGreen, { yaw, uvScale: 0.8 });
  // Both front & back warm display panels
  for (const lz of [0.14, -0.14]) {
    const [px, pz] = xform(0, lz);
    ml.addBox(px, 1.48, pz, 0.68, 1.24, 0.025, shadeColor(cAmber, 0.88), { yaw, aoStrength: 0.05 });
    // Abstract L3 route line bar relief
    mm.addBox(px, 1.62, pz + (lz > 0 ? 0.018 : -0.018), 0.56, 0.045, 0.018, cGreen, { yaw });
    mm.addBox(px, 1.42, pz + (lz > 0 ? 0.018 : -0.018), 0.48, 0.038, 0.018, cOrange, { yaw });
  }
}

/**
 * Adds a sleek plaza streetlamp with warm amber globe/head.
 */
function addPlazaLamp(poolMetal, poolGlow, cx, cz, height, cMetal, cAmber) {
  const mm = poolMetal.get(400);
  const ml = poolGlow.get(240);
  mm.addCylinder(cx, 0.16, cz, 0.16, 0.12, 0.6, 12, cMetal, { aoStrength: 0.32 });
  mm.addCylinder(cx, 0.76, cz, 0.085, 0.058, height - 0.9, 12, cMetal, { aoStrength: 0.25 });
  mm.addBox(cx, height - 0.1, cz, 0.58, 0.08, 0.24, cMetal, { uvScale: 1.0 });
  ml.addBox(cx, height - 0.16, cz, 0.48, 0.06, 0.16, cAmber, { aoStrength: 0.04 });
}

function buildI28() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I28_Estacion_SITEUR_Zapopan_Centro_L3_Viaducto");

  // Strictly Zero-Blue OLED palette matching WORK_QUEUE.json verbatim
  const cLightStone = hexToLinear("#D9D4CC");
  const cMidConcrete = hexToLinear("#8A847C");
  const cDarkBasalt = hexToLinear("#4A4642");
  const cOrange = hexToLinear("#FF6B00");
  const cAmber = hexToLinear("#FFB74D");
  const cGreen = hexToLinear("#2D6A4F");

  // Complementary warm architectural tones (zero cool blue/cyan)
  const cParota = hexToLinear("#9A653D");
  const cBronze = hexToLinear("#7D5A3E");
  const cWarmSteel = hexToLinear("#6C6760");
  const cTerrazzo = hexToLinear("#CFC9BF");
  const cFoliage = hexToLinear("#3B6B46");
  const cTrunk = hexToLinear("#5C4130");
  const cEarth = hexToLinear("#4E3C2E");

  // PBR Materials (strictly zero blue/cyan)
  const matStone = scene.addMaterial("Cantera_Y_Concreto_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
  });
  const matTerrazzo = scene.addMaterial("Terrazzo_Y_Banqueta_SITEUR", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.62,
  });
  const matMetal = scene.addMaterial("Acero_Y_Bronce_Viaducto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matParota = scene.addMaterial("Madera_Parota_Acustica", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.54,
  });
  const matGlass = scene.addMaterial("Cristal_Templado_Ambar", {
    baseColorFactor: [0.46, 0.39, 0.30, 0.48],
    metallicFactor: 0.22,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matAmberCove = scene.addMaterial("Cove_LED_Ambar_Calido", {
    baseColorFactor: [1, 1, 1, 1],
    emissiveFactor: [0.95, 0.56, 0.16],
    metallicFactor: 0.0,
    roughnessFactor: 0.35,
  });
  const matAccentGreen = scene.addMaterial("Verde_L3_SITEUR", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.42,
  });
  const matFoliage = scene.addMaterial("Vegetacion_Plaza_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.82,
    doubleSided: true,
  });

  // Roof vault profile function: strictly Y <= 14.0m
  const roofY = (x) => {
    const t = clamp(Math.abs(x) / 20.4, 0, 1);
    return 13.72 - 2.42 * t * t; // 13.72m at center (+0.28m thickness = 14.00m max), 11.30m at eaves
  };

  // =========================================================================
  // 1. Walkable_Floor_Slab_Y0 (44 x 38m, minY = 0.000, raised 0.16m banquetas)
  // =========================================================================
  const grpFloor = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
  const pFloorTerr = createPrimPool(grpFloor, matTerrazzo, "floor_terrazzo");
  const pFloorStone = createPrimPool(grpFloor, matStone, "floor_stone");
  const pFloorGreen = createPrimPool(grpFloor, matAccentGreen, "floor_green");
  const pFloorFoliage = createPrimPool(grpFloor, matFoliage, "floor_trees");
  const pFloorMetal = createPrimPool(grpFloor, matMetal, "floor_curb_metal");

  // Full continuous walkable ground plane base resting strictly at Y = 0.000
  // Interior concourse terrazzo tile grid (X: -20..20, Z: -16..15, top at Y = 0.04m)
  const tileW = 2.5;
  const tileD = 2.583333;
  for (let ix = 0; ix < 16; ix++) {
    const tx = -20 + (ix + 0.5) * tileW;
    for (let iz = 0; iz < 12; iz++) {
      const tz = -16 + (iz + 0.5) * tileD;
      const mb = pFloorTerr.get(64);
      const checker = (ix + iz) % 2 === 0;
      const isCenterAxis = Math.abs(tx) < 3.4;
      const col = isCenterAxis
        ? shadeColor(cLightStone, checker ? 1.02 : 0.96)
        : shadeColor(cTerrazzo, checker ? 0.99 : 0.91);
      mb.addBox(tx, 0.02, tz, tileW - 0.025, 0.04, tileD - 0.025, col, {
        uvScale: 0.4,
        aoStrength: 0.18,
      });
    }
  }

  // Dark basalt joint border under entire footprint (guarantees zero gaps at Y = 0.000)
  {
    const mb = pFloorStone.get(200);
    mb.addBox(0, 0.008, 0, 44.0, 0.016, 38.0, shadeColor(cDarkBasalt, 0.85), { uvScale: 0.3, aoStrength: 0.1 });
  }

  // SITEUR L3 green wayfinding runner strips along central axis & cross aisle
  for (const sx of [-3.35, 3.35]) {
    pFloorGreen.get(64).addBox(sx, 0.044, -0.5, 0.28, 0.012, 30.2, cGreen, { uvScale: 0.5, aoStrength: 0.1 });
  }
  for (const sz of [-2.4, 2.4]) {
    pFloorGreen.get(64).addBox(0, 0.044, sz, 39.2, 0.012, 0.24, cGreen, { uvScale: 0.5, aoStrength: 0.1 });
  }

  // Warm amber tactile blind-guidance strips (Av. Hidalgo entrance straight into concourse)
  for (let z = -6.4; z <= 15.6; z += 0.55) {
    const mb = pFloorStone.get(64);
    mb.addBox(0, 0.048, z, 0.42, 0.018, 0.46, cAmber, { uvScale: 1.0, aoStrength: 0.1 });
  }
  // Cross tactile strip to stairs & portals
  for (let x = -19.2; x <= 19.2; x += 0.55) {
    if (Math.abs(x) < 0.45) continue;
    pFloorStone.get(64).addBox(x, 0.048, 0.0, 0.46, 0.018, 0.38, shadeColor(cAmber, 0.96), { uvScale: 1.0, aoStrength: 0.1 });
  }
  // Threshold tactile warning blocks at all 4 open portals
  for (let i = -3.0; i <= 3.0; i += 0.4) {
    pFloorStone.get(40).addBox(i, 0.049, 14.9, 0.32, 0.02, 0.36, cOrange, { uvScale: 1.0, aoStrength: 0.1 });
  }
  for (let i = -2.4; i <= 2.4; i += 0.4) {
    pFloorStone.get(40).addBox(i, 0.049, -15.9, 0.32, 0.02, 0.36, cOrange, { uvScale: 1.0, aoStrength: 0.1 });
  }

  // Raised 0.16m exterior concrete sidewalks (banquetas) framing Av. Hidalgo (+Z: 15..19)
  // Leaves X: -4.2..+4.2 flush at Y=0.0..0.04 for seamless wheelchair-accessible entrance_main!
  for (const side of [-1, 1]) {
    const banqCx = side * 13.1; // span 4.2..22.0 -> width 17.8m
    pFloorTerr.get(120).addBox(banqCx, 0.08, 17.0, 17.8, 0.16, 4.0, shadeColor(cLightStone, 0.92), { uvScale: 0.35, aoStrength: 0.25 });
    // Beveled curb lip facing central apron & street edge (+Z)
    pFloorStone.get(120).addBox(side * 4.18, 0.085, 17.0, 0.2, 0.17, 4.02, cMidConcrete, { uvScale: 0.5, aoStrength: 0.25 });
    pFloorStone.get(120).addBox(banqCx, 0.085, 18.92, 17.8, 0.17, 0.18, cMidConcrete, { uvScale: 0.5, aoStrength: 0.25 });
    // Yellow tactile curb warning strip on street edge
    for (let x = 5.0; x <= 21.0; x += 0.65) {
      pFloorStone.get(40).addBox(side * x, 0.168, 18.62, 0.54, 0.016, 0.32, cAmber, { uvScale: 1.0, aoStrength: 0.1 });
    }
    // Off-asphalt sloped curb transition ramp flanking entrance apron
    pFloorStone.get(60).addBox(side * 3.7, 0.04, 17.0, 0.85, 0.08, 3.6, shadeColor(cAmber, 0.92), { uvScale: 0.6, aoStrength: 0.2 });

    // Side plaza 0.16m banqueta aprons along -X/+X outside walls (leaving portals X=±20, Z=-2.8..+2.8 flush!)
    for (const zBand of [[-17.5, -2.8], [2.8, 15.0]]) {
      const zLen = zBand[1] - zBand[0];
      const zMid = (zBand[0] + zBand[1]) * 0.5;
      pFloorTerr.get(60).addBox(side * 21.0, 0.08, zMid, 2.0, 0.16, zLen, shadeColor(cLightStone, 0.90), { uvScale: 0.35, aoStrength: 0.22 });
      pFloorStone.get(60).addBox(side * 21.92, 0.085, zMid, 0.16, 0.17, zLen, cMidConcrete, { uvScale: 0.5, aoStrength: 0.22 });
    }
    // Rear -Z 0.16m banqueta wings (leaving -3.2..+3.2 portal apron flush)
    pFloorTerr.get(60).addBox(side * 12.6, 0.08, -17.5, 18.8, 0.16, 3.0, shadeColor(cLightStone, 0.88), { uvScale: 0.35, aoStrength: 0.22 });
    pFloorStone.get(60).addBox(side * 12.6, 0.085, -18.92, 18.8, 0.17, 0.16, cMidConcrete, { uvScale: 0.5, aoStrength: 0.22 });

    // Corner off-asphalt planter pit & courtyard Zapopan tree on +Z plaza
    const tx = side * 18.4;
    const tz = 17.0;
    pFloorStone.get(200).addBox(tx, 0.36, tz, 2.8, 0.42, 2.4, cMidConcrete, { uvScale: 0.6, aoStrength: 0.28 });
    pFloorStone.get(60).addBox(tx, 0.46, tz, 2.4, 0.22, 2.0, cEarth, { uvScale: 0.8, aoStrength: 0.35 });
    pFloorMetal.get(60).addBox(tx, 0.58, tz, 2.9, 0.05, 2.5, cBronze, { uvScale: 0.8, aoStrength: 0.25 });
    // Sculpted small courtyard tree strictly inside the planter pit
    pFloorFoliage.get(1800).addTreeCluster(tx, 0.52, tz, 3, 1.45, 3.8, cTrunk, cFoliage, { seed: 28 + (side > 0 ? 7 : 0) });

    // Secondary planter bench-pits near plaza entrance
    const px2 = side * 8.4;
    pFloorStone.get(160).addBox(px2, 0.28, 17.2, 2.4, 0.24, 1.4, cDarkBasalt, { uvScale: 0.6, aoStrength: 0.28 });
    pFloorStone.get(60).addBox(px2, 0.38, 17.2, 2.1, 0.12, 1.1, cEarth, { uvScale: 0.8, aoStrength: 0.3 });
    pFloorFoliage.get(900).addTreeCluster(px2, 0.38, 17.2, 2, 0.85, 1.5, cTrunk, shadeColor(cFoliage, 1.06), { seed: 42 + side });
  }

  // =========================================================================
  // 2. entrance_main (TRUE OPEN hollow portal on +Z facing Av. Hidalgo)
  // Opening: X in [-3.2, +3.2] (6.4m wide), Y in [0, 4.6] (4.6m high),
  // hollow walkable vestibule depth: 6.0m (Z: +15.0 down to +9.0 totally clear!)
  // =========================================================================
  const grpEntrance = scene.createMeshGroup("entrance_main");
  const pEntStone = createPrimPool(grpEntrance, matStone, "ent_stone");
  const pEntMetal = createPrimPool(grpEntrance, matMetal, "ent_metal");
  const pEntGreen = createPrimPool(grpEntrance, matAccentGreen, "ent_green");
  const pEntParota = createPrimPool(grpEntrance, matParota, "ent_parota");
  const pEntGlow = createPrimPool(grpEntrance, matAmberCove, "ent_glow");

  // Sculpted travertine entrance jamb piers flanking the 6.4m clear opening
  for (const side of [-1, 1]) {
    const jx = side * 3.55;
    pEntStone.get(200).addBox(jx, 2.45, 15.0, 0.72, 4.9, 1.1, cLightStone, { uvScale: 0.45, aoStrength: 0.28 });
    // Chamfered inner reveal pilaster
    pEntStone.get(160).addBox(side * 3.24, 2.3, 14.85, 0.22, 4.6, 0.78, cMidConcrete, { uvScale: 0.5, aoStrength: 0.32 });
    // Bronze base kickplate guard
    pEntMetal.get(120).addBox(jx, 0.28, 15.0, 0.78, 0.56, 1.16, cBronze, { uvScale: 0.8, aoStrength: 0.3 });
    // Recessed vertical orange accent blade on jamb outer face
    pEntStone.get(64).addBox(side * 3.68, 2.55, 15.58, 0.14, 4.2, 0.08, cOrange, { uvScale: 0.8 });
    // Diagonal steel tension tie rods supporting cantilevered marquee canopy
    pEntMetal.get(320).addTube(
      [
        [side * 3.6, 7.6, 15.35],
        [side * 3.6, 5.45, 17.65],
      ],
      0.048,
      10,
      cWarmSteel
    );
    // Exterior entrance bollards flanking walkway apron
    for (const bz of [16.4, 17.8]) {
      pEntMetal.get(220).addCylinder(side * 3.7, 0.0, bz, 0.09, 0.082, 0.88, 12, cDarkBasalt, { aoStrength: 0.3 });
      pEntGlow.get(80).addCylinder(side * 3.7, 0.80, bz, 0.092, 0.092, 0.06, 12, cAmber, { aoStrength: 0.05 });
      pEntMetal.get(120).addCylinder(side * 3.7, 0.86, bz, 0.088, 0.055, 0.06, 12, cBronze, { aoStrength: 0.2 });
    }
  }

  // Sculpted cantilevered marquee canopy overhanging Av. Hidalgo (+Z: 14.8..18.4, Y: 4.82..5.52)
  pEntMetal.get(180).addBox(0, 5.14, 16.55, 11.2, 0.38, 3.65, cDarkBasalt, { uvScale: 0.35, aoStrength: 0.25 });
  // Parota slatted warm soffit underside
  for (let z = 15.05; z <= 18.05; z += 0.28) {
    pEntParota.get(64).addBox(0, 4.92, z, 10.6, 0.06, 0.16, shadeColor(cParota, 1.02), { uvScale: 0.6, aoStrength: 0.2 });
  }
  // Signature SITEUR Línea 3 Zapopan Centro green fascia header + orange line band
  pEntGreen.get(120).addBox(0, 5.26, 18.4, 11.3, 0.54, 0.16, cGreen, { uvScale: 0.4, aoStrength: 0.18 });
  pEntStone.get(100).addBox(0, 5.56, 18.42, 11.36, 0.12, 0.2, cOrange, { uvScale: 0.5 });
  // Canopy fascia side returns
  for (const side of [-1, 1]) {
    pEntGreen.get(80).addBox(side * 5.62, 5.26, 16.6, 0.12, 0.54, 3.68, cGreen, { uvScale: 0.4 });
  }
  // Warm amber linear canopy strip lights on underside (strictly above Y=4.8)
  for (const sz of [15.6, 16.8, 17.9]) {
    pEntGlow.get(64).addBox(0, 4.87, sz, 9.2, 0.04, 0.12, cAmber, { aoStrength: 0.04 });
  }

  // Vestibule side framing fins inside hollow entrance zone (keeping X:-3.2..+3.2 totally clear)
  for (const side of [-1, 1]) {
    for (const vz of [14.0, 12.6, 11.2, 9.8]) {
      pEntParota.get(64).addBox(side * 3.85, 2.35, vz, 0.14, 4.5, 0.42, shadeColor(cParota, 0.94), { uvScale: 0.6, aoStrength: 0.26 });
    }
    pEntStone.get(64).addBox(side * 3.85, 4.72, 12.0, 0.28, 0.34, 5.8, cLightStone, { uvScale: 0.4 });
  }

  // =========================================================================
  // 3. Perimeter_Walls_With_Open_Portals (4 open unobstructed portals)
  // =========================================================================
  const grpWalls = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
  const pWallStone = createPrimPool(grpWalls, matStone, "wall_stone");
  const pWallMetal = createPrimPool(grpWalls, matMetal, "wall_metal");
  const pWallGlass = createPrimPool(grpWalls, matGlass, "wall_glass");
  const pWallParota = createPrimPool(grpWalls, matParota, "wall_parota");
  const pWallGreen = createPrimPool(grpWalls, matAccentGreen, "wall_green");

  const addCurtainWallBay = (cx, cz, width, y0, y1, axis = "x") => {
    const h = y1 - y0;
    const cy = y0 + h * 0.5;
    const isX = axis === "x";
    // Stone base dado plinth
    if (y0 < 1.0) {
      const dadoH = Math.min(1.0 - y0, h);
      pWallStone.get(80).addBox(
        cx, y0 + dadoH * 0.5, cz,
        isX ? width : 0.48,
        dadoH,
        isX ? 0.48 : width,
        cMidConcrete,
        { uvScale: 0.45, aoStrength: 0.32 }
      );
    }
    const gY0 = Math.max(y0, 1.0);
    const gH = y1 - gY0;
    if (gH <= 0.2) return;
    const gCy = gY0 + gH * 0.5;

    // Warm tinted recessed glazing pane
    pWallGlass.get(64).addBox(
      cx, gCy, cz,
      isX ? width - 0.16 : 0.1,
      gH - 0.12,
      isX ? 0.1 : width - 0.16,
      cDarkBasalt,
      { uvScale: 0.4, aoStrength: 0.2 }
    );
    // Vertical aluminum/bronze mullions
    const nMull = Math.max(2, Math.round(width / 1.4));
    for (let i = 0; i <= nMull; i++) {
      const offset = -width * 0.5 + (width * i) / nMull;
      pWallMetal.get(64).addBox(
        isX ? cx + offset : cx,
        gCy,
        isX ? cz : cz + offset,
        isX ? 0.1 : 0.22,
        gH,
        isX ? 0.22 : 0.1,
        cWarmSteel,
        { uvScale: 0.8, aoStrength: 0.26 }
      );
    }
    // Horizontal transoms & exterior brise-soleil louver blades
    const nTrans = Math.max(2, Math.round(gH / 2.2));
    for (let i = 0; i <= nTrans; i++) {
      const ty = gY0 + (gH * i) / nTrans;
      pWallMetal.get(64).addBox(
        cx, ty, cz,
        isX ? width : 0.24,
        0.1,
        isX ? 0.24 : width,
        cBronze,
        { uvScale: 0.8, aoStrength: 0.22 }
      );
    }
  };

  // --- Front Facade (+Z = 15.0): SPLIT strictly around open entrance_main (X: -3.2..+3.2, Y: 0..4.6) ---
  for (const side of [-1, 1]) {
    // Inner bay (X: 3.9..10.2) & Outer bay (X: 10.6..19.8)
    addCurtainWallBay(side * 7.05, 15.0, 6.2, 0.0, 10.8, "x");
    addCurtainWallBay(side * 15.2, 15.0, 9.0, 0.0, 10.8, "x");
    // Solid architectural masonry piers & horizontal cornice bands
    pWallStone.get(120).addBox(side * 10.4, 5.65, 15.0, 0.85, 11.3, 0.82, cLightStone, { uvScale: 0.4, aoStrength: 0.28 });
    pWallStone.get(120).addBox(side * 19.8, 5.65, 15.0, 0.9, 11.3, 0.92, cLightStone, { uvScale: 0.4, aoStrength: 0.28 });
    // Horizontal parota sun-louvers on upper exterior face
    for (let ly = 6.2; ly <= 10.2; ly += 0.65) {
      pWallParota.get(64).addBox(side * 15.2, ly, 15.42, 8.6, 0.08, 0.34, cParota, { uvScale: 0.6 });
    }
    // Lower fascia band
    pWallGreen.get(64).addBox(side * 11.8, 11.0, 15.32, 16.0, 0.56, 0.28, cGreen, { uvScale: 0.4 });
  }
  // Upper transom wall ABOVE entrance_main (strictly Y >= 4.6!)
  pWallStone.get(100).addBox(0, 4.92, 15.0, 7.2, 0.64, 0.72, cLightStone, { uvScale: 0.4 });
  addCurtainWallBay(0, 15.0, 6.8, 5.24, 11.6, "x");
  // Vertical acoustic fins across upper central transom
  for (let fx = -2.8; fx <= 2.8; fx += 0.7) {
    pWallParota.get(48).addBox(fx, 8.4, 15.34, 0.09, 6.0, 0.32, shadeColor(cParota, 0.96), { uvScale: 0.6 });
  }
  // Upper central arched pediment header band
  pWallGreen.get(80).addBox(0, 12.1, 15.28, 8.2, 0.68, 0.34, cGreen, { uvScale: 0.4 });
  pWallStone.get(80).addBox(0, 12.55, 15.3, 8.6, 0.22, 0.38, cOrange, { uvScale: 0.5 });

  // --- Rear Facade (-Z = -16.0): SPLIT strictly around rear portal (X: -2.6..+2.6, Y: 0..4.4) ---
  for (const side of [-1, 1]) {
    addCurtainWallBay(side * 6.5, -16.0, 7.6, 0.0, 10.8, "x");
    addCurtainWallBay(side * 15.2, -16.0, 8.8, 0.0, 10.8, "x");
    pWallStone.get(120).addBox(side * 10.5, 5.65, -16.0, 0.85, 11.3, 0.82, cLightStone, { uvScale: 0.4 });
    pWallStone.get(120).addBox(side * 19.8, 5.65, -16.0, 0.9, 11.3, 0.92, cLightStone, { uvScale: 0.4 });
    pWallGreen.get(64).addBox(side * 11.8, 11.0, -16.24, 16.0, 0.56, 0.28, cGreen, { uvScale: 0.4 });
  }
  // Upper transom above rear portal (strictly Y >= 4.4!)
  pWallStone.get(100).addBox(0, 4.72, -16.0, 5.8, 0.64, 0.72, cLightStone, { uvScale: 0.4 });
  addCurtainWallBay(0, -16.0, 5.6, 5.04, 11.8, "x");
  pWallGreen.get(64).addBox(0, 12.1, -16.2, 6.8, 0.6, 0.3, cGreen, { uvScale: 0.4 });
  // Rear portal jamb piers & modest canopy
  for (const side of [-1, 1]) {
    pWallStone.get(80).addBox(side * 2.85, 2.25, -16.0, 0.52, 4.5, 0.92, cLightStone, { uvScale: 0.45 });
  }
  pWallMetal.get(100).addBox(0, 4.65, -16.9, 6.8, 0.28, 1.8, cDarkBasalt, { uvScale: 0.4 });

  // --- Side Facades (+X = +20.0, -X = -20.0): SPLIT strictly around transfer portals (Z: -2.1..+2.1, Y: 0..4.2) ---
  for (const side of [-1, 1]) {
    const wx = side * 20.0;
    // South (+Z) and North (-Z) curtain bays
    addCurtainWallBay(wx, 8.6, 12.4, 0.0, 11.0, "z");
    addCurtainWallBay(wx, -9.2, 13.4, 0.0, 11.0, "z");
    // Side cornice & green L3 frieze band
    pWallGreen.get(80).addBox(wx + side * 0.26, 11.0, -0.5, 0.28, 0.58, 31.2, cGreen, { uvScale: 0.4 });
    // Vertical stone pilasters separating side bays
    for (const pz of [-12.6, -6.2, -2.4, 2.4, 6.2, 12.0]) {
      pWallStone.get(90).addBox(wx, 5.65, pz, 0.72, 11.3, 0.72, cLightStone, { uvScale: 0.45 });
    }
    // Upper transom above side transfer portal (Y >= 4.2!)
    pWallStone.get(90).addBox(wx, 4.52, 0.0, 0.72, 0.64, 4.8, cLightStone, { uvScale: 0.45 });
    addCurtainWallBay(wx, 0.0, 4.4, 4.84, 11.0, "z");
    // Horizontal brise-soleil blades along exterior side walls
    for (let ly = 5.8; ly <= 10.2; ly += 0.8) {
      pWallParota.get(64).addBox(wx + side * 0.38, ly, 8.6, 0.32, 0.08, 12.0, cParota, { uvScale: 0.6 });
      pWallParota.get(64).addBox(wx + side * 0.38, ly, -9.2, 0.32, 0.08, 13.0, cParota, { uvScale: 0.6 });
    }
    // Side portal canopy awning
    pWallMetal.get(80).addBox(wx + side * 0.9, 4.48, 0.0, 1.6, 0.24, 5.6, cDarkBasalt, { uvScale: 0.4 });
  }

  // Gable spandrel infill strips closing front (+Z) & rear (-Z) walls smoothly up to vault curve
  for (const gz of [15.0, -16.0]) {
    const segs = 20;
    const dx = 40.0 / segs;
    for (let i = 0; i < segs; i++) {
      const x0 = -20.0 + i * dx;
      const x1 = x0 + dx;
      const yTop0 = roofY(x0);
      const yTop1 = roofY(x1);
      const yBase = 10.8;
      if (yTop0 <= yBase && yTop1 <= yBase) continue;
      const mb = pWallStone.get(32);
      const col = shadeColor(cLightStone, 0.94);
      mb.addFlatQuad([x0, yBase, gz + 0.12], [x1, yBase, gz + 0.12], [x1, yTop1, gz + 0.12], [x0, yTop0, gz + 0.12], col, { uvScale: 0.35 });
      mb.addFlatQuad([x1, yBase, gz - 0.12], [x0, yBase, gz - 0.12], [x0, yTop0, gz - 0.12], [x1, yTop1, gz - 0.12], col, { uvScale: 0.35 });
    }
  }

  // =========================================================================
  // 4. Structural_Columns_And_Arches (Monumental SITEUR viaduct portal frames)
  // =========================================================================
  const grpStruct = scene.createMeshGroup("Structural_Columns_And_Arches");
  const pStrStone = createPrimPool(grpStruct, matStone, "str_stone");
  const pStrMetal = createPrimPool(grpStruct, matMetal, "str_metal");
  const pStrGreen = createPrimPool(grpStruct, matAccentGreen, "str_green");

  const frameZs = [-13.0, -6.5, 0.0, 6.5, 13.0];
  const colXs = [-19.0, -13.6, -6.2, 6.2, 13.6, 19.0];

  for (const fz of frameZs) {
    for (const cx of colXs) {
      const isInner = Math.abs(cx) === 6.2;
      const isWall = Math.abs(cx) === 19.0;
      const colH = roofY(cx) - 0.18;
      const rBase = isInner ? 0.46 : isWall ? 0.36 : 0.42;
      const rTop = isInner ? 0.36 : isWall ? 0.3 : 0.34;

      // Grounded stone plinth collar
      pStrStone.get(160).addBox(cx, 0.42, fz, rBase * 2.55, 0.84, rBase * 2.55, cDarkBasalt, { uvScale: 0.6, aoStrength: 0.36 });
      pStrMetal.get(100).addBox(cx, 0.88, fz, rBase * 2.35, 0.1, rBase * 2.35, cBronze, { uvScale: 0.8 });

      // Fluted neoclassical/viaduct column shaft
      pStrStone.get(640).addCylinder(cx, 0.92, fz, rBase, rTop, colH - 1.4, 16, cLightStone, {
        flutes: isInner ? 12 : 8,
        fluteDepth: 0.06,
        aoStrength: 0.28,
      });

      // Bolted bronze capital ring & arch spring plate
      pStrMetal.get(160).addCylinder(cx, colH - 0.55, fz, rTop * 1.12, rTop * 1.38, 0.38, 16, cBronze, { aoStrength: 0.22 });
      pStrStone.get(100).addBox(cx, colH - 0.12, fz, rTop * 3.1, 0.24, rTop * 3.1, cMidConcrete, { uvScale: 0.5 });

      // Accent green collar band at human scale (Y = 2.6..2.85) on inner colonnade piers
      if (isInner) {
        pStrGreen.get(140).addCylinder(cx, 2.55, fz, rBase * 0.99, rBase * 0.99, 0.26, 20, cGreen, { aoStrength: 0.16 });
      }
    }

    // Sweeping transverse viaduct arches across the central nave (-6.2..+6.2)
    addParabolicRib(pStrStone, {
      axis: "x",
      fixedCoord: fz,
      start: -6.2,
      end: 6.2,
      baseY: 9.8,
      rise: 3.45,
      width: 0.56,
      height: 0.68,
      segs: 24,
      color: cLightStone,
    });
    // Underside bronze tie-arch flange along central nave arch
    addParabolicRib(pStrMetal, {
      axis: "x",
      fixedCoord: fz,
      start: -6.2,
      end: 6.2,
      baseY: 9.52,
      rise: 3.45,
      width: 0.32,
      height: 0.14,
      segs: 24,
      color: cBronze,
    });

    // Side aisle arches (inner pier ±6.2 to outer pier ±13.6, and ±13.6 to ±19.0)
    for (const side of [-1, 1]) {
      addParabolicRib(pStrStone, {
        axis: "x",
        fixedCoord: fz,
        start: side * 6.2,
        end: side * 13.6,
        baseY: 8.6,
        rise: 2.35,
        width: 0.44,
        height: 0.54,
        segs: 16,
        color: shadeColor(cLightStone, 0.96),
      });
      addParabolicRib(pStrStone, {
        axis: "x",
        fixedCoord: fz,
        start: side * 13.6,
        end: side * 19.0,
        baseY: 8.4,
        rise: 1.8,
        width: 0.38,
        height: 0.48,
        segs: 12,
        color: shadeColor(cMidConcrete, 1.04),
      });
    }
  }

  // Longitudinal arcade arches connecting column bays front-to-back along Z
  for (const cx of [-13.6, -6.2, 6.2, 13.6]) {
    for (let i = 0; i < frameZs.length - 1; i++) {
      const z0 = frameZs[i];
      const z1 = frameZs[i + 1];
      addParabolicRib(pStrStone, {
        axis: "z",
        fixedCoord: cx,
        start: z0,
        end: z1,
        baseY: Math.abs(cx) === 6.2 ? 9.4 : 8.5,
        rise: 1.65,
        width: 0.46,
        height: 0.52,
        segs: 14,
        color: shadeColor(cLightStone, 0.95),
      });
      // Overhead viaduct concrete deck longitudinal girder
      pStrStone.get(90).addBox(cx, Math.abs(cx) === 6.2 ? 11.4 : 10.45, (z0 + z1) * 0.5, 0.62, 0.72, z1 - z0, cMidConcrete, { uvScale: 0.35 });
    }
  }

  // =========================================================================
  // 5. Mezzanine_And_Stair_Core (Deck at Y=5.4m, twin grand stairs, elevator)
  // =========================================================================
  const grpMezz = scene.createMeshGroup("Mezzanine_And_Stair_Core");
  const pMzStone = createPrimPool(grpMezz, matStone, "mz_stone");
  const pMzTerr = createPrimPool(grpMezz, matTerrazzo, "mz_terr");
  const pMzMetal = createPrimPool(grpMezz, matMetal, "mz_metal");
  const pMzGlass = createPrimPool(grpMezz, matGlass, "mz_glass");
  const pMzParota = createPrimPool(grpMezz, matParota, "mz_parota");
  const pMzGreen = createPrimPool(grpMezz, matAccentGreen, "mz_green");
  const pMzGlow = createPrimPool(grpMezz, matAmberCove, "mz_glow");

  // Rear mezzanine deck (X: -19.5..+19.5, Z: -15.5..-7.6, top Y = 5.40, soffit Y = 4.98)
  pMzStone.get(160).addBox(0, 5.19, -11.55, 39.0, 0.42, 7.9, cMidConcrete, { uvScale: 0.35, aoStrength: 0.3 });
  pMzTerr.get(120).addBox(0, 5.41, -11.55, 38.8, 0.04, 7.8, shadeColor(cTerrazzo, 1.02), { uvScale: 0.4 });
  // Mezzanine front fascia cladding band
  pMzGreen.get(90).addBox(0, 5.22, -7.56, 39.1, 0.34, 0.14, cGreen, { uvScale: 0.45 });
  pMzStone.get(90).addBox(0, 5.02, -7.56, 39.1, 0.08, 0.18, cOrange, { uvScale: 0.5 });

  // Side observation balcony walkways (X: ±15.2..±19.5, Z: -7.6..+6.5, top Y = 5.40)
  for (const side of [-1, 1]) {
    pMzStone.get(140).addBox(side * 17.35, 5.19, -0.55, 4.3, 0.42, 14.1, cMidConcrete, { uvScale: 0.35, aoStrength: 0.3 });
    pMzTerr.get(120).addBox(side * 17.35, 5.41, -0.55, 4.2, 0.04, 14.0, cTerrazzo, { uvScale: 0.4 });
    pMzGreen.get(90).addBox(side * 15.16, 5.22, -0.55, 0.12, 0.34, 14.1, cGreen, { uvScale: 0.45 });
  }

  // Helper: Glass + steel guardrail run
  const addGuardrail = (x0, z0, x1, z1, baseY) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const nPosts = Math.max(2, Math.round(len / 1.8));
    const dx = x1 - x0;
    const dz = z1 - z0;
    const yaw = -Math.atan2(dz, dx);
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;

    // Continuous top parota/bronze handrail & bottom shoe channel
    pMzParota.get(80).addBox(mx, baseY + 1.12, mz, len, 0.065, 0.085, cParota, { yaw, uvScale: 0.8 });
    pMzMetal.get(80).addBox(mx, baseY + 0.08, mz, len, 0.14, 0.09, cBronze, { yaw, uvScale: 0.8 });
    // Continuous warm tempered glass panel
    pMzGlass.get(64).addBox(mx, baseY + 0.62, mz, len - 0.12, 0.94, 0.04, cDarkBasalt, { yaw, uvScale: 0.5 });
    // Vertical steel stanchions
    for (let i = 0; i <= nPosts; i++) {
      const t = i / nPosts;
      const px = x0 + dx * t;
      const pz = z0 + dz * t;
      pMzMetal.get(80).addBox(px, baseY + 0.58, pz, 0.06, 1.12, 0.06, cWarmSteel, { yaw, uvScale: 1.0 });
    }
  };

  // Front mezzanine guardrails (leaving stair landing gaps at X: -11.1..-8.1 and +8.1..+11.1)
  addGuardrail(-15.15, -7.62, -11.1, -7.62, 5.4);
  addGuardrail(-8.1, -7.62, -2.55, -7.62, 5.4);
  addGuardrail(2.55, -7.62, 8.1, -7.62, 5.4);
  addGuardrail(11.1, -7.62, 15.15, -7.62, 5.4);
  // Side balcony guardrails
  for (const side of [-1, 1]) {
    addGuardrail(side * 15.22, -7.6, side * 15.22, 6.45, 5.4);
    addGuardrail(side * 15.22, 6.45, side * 19.45, 6.45, 5.4);
  }

  // Twin grand staircases symmetrically at X = -9.6 and +9.6
  // Rising from Y=0.0 at Z=+0.2 up to Y=5.4 at Z=-7.6 (27 steps!)
  const numSteps = 27;
  const stairW = 3.0;
  const zStart = 0.2;
  const zEnd = -7.6;
  const stepRise = 5.4 / numSteps;
  const stepRun = (zStart - zEnd) / numSteps;

  for (const side of [-1, 1]) {
    const scx = side * 9.6;
    for (let i = 0; i < numSteps; i++) {
      const syTop = (i + 1) * stepRise;
      const sz = zStart - (i + 0.5) * stepRun;
      // Solid riser/tread block
      pMzStone.get(96).addBox(scx, syTop - stepRise * 0.5, sz, stairW, stepRise, stepRun + 0.04, shadeColor(cLightStone, i % 2 === 0 ? 0.96 : 0.92), { uvScale: 0.5, aoStrength: 0.26 });
      // Warm amber non-slip nosing strip
      pMzStone.get(40).addBox(scx, syTop + 0.008, sz + stepRun * 0.44, stairW - 0.14, 0.018, 0.075, cAmber, { uvScale: 1.0, aoStrength: 0.08 });
    }
    // Sloped steel side stringer beams & handrails
    for (const edge of [-1, 0, 1]) {
      const ex = scx + edge * (stairW * 0.5 - (edge === 0 ? 0 : 0.02));
      const ptsRail = [
        [ex, 0.98, zStart + 0.2],
        [ex, 6.48, zEnd - 0.1],
      ];
      pMzParota.get(180).addTube(ptsRail, 0.042, 10, cParota);
      if (edge !== 0) {
        const ptsString = [
          [ex, 0.16, zStart + 0.1],
          [ex, 5.26, zEnd],
        ];
        pMzMetal.get(220).addTube(ptsString, 0.12, 8, cDarkBasalt);
      }
      // Vertical balustrade posts along stringer
      for (let p = 0; p <= 6; p++) {
        const t = p / 6;
        const py = t * 5.4;
        const pz = zStart + (zEnd - zStart) * t;
        pMzMetal.get(64).addBox(ex, py + 0.52, pz, 0.055, 1.02, 0.055, cWarmSteel, { uvScale: 1.0 });
      }
    }
  }

  // Central glass-and-steel elevator core (X: -2.4..+2.4, Z: -15.2..-11.2, Y: 0..10.6)
  pMzStone.get(120).addBox(0, 10.65, -13.2, 5.2, 0.5, 4.4, cDarkBasalt, { uvScale: 0.4 });
  pMzGreen.get(80).addBox(0, 10.32, -11.0, 5.24, 0.36, 0.16, cGreen, { uvScale: 0.45 });
  // 4 corner steel H-columns
  for (const ex of [-2.4, 2.4]) {
    for (const ez of [-15.2, -11.2]) {
      pMzMetal.get(90).addBox(ex, 5.2, ez, 0.28, 10.4, 0.28, cDarkBasalt, { uvScale: 0.6 });
    }
  }
  // Horizontal steel framing rings
  for (let ry = 2.6; ry <= 10.0; ry += 2.6) {
    pMzMetal.get(90).addBox(0, ry, -11.2, 4.8, 0.14, 0.16, cWarmSteel, { uvScale: 0.8 });
    pMzMetal.get(90).addBox(0, ry, -15.2, 4.8, 0.14, 0.16, cWarmSteel, { uvScale: 0.8 });
    for (const ex of [-2.4, 2.4]) {
      pMzMetal.get(90).addBox(ex, ry, -13.2, 0.16, 0.14, 4.0, cWarmSteel, { uvScale: 0.8 });
    }
  }
  // Warm tinted glass enclosure panels
  pMzGlass.get(80).addBox(-2.4, 5.2, -13.2, 0.06, 10.2, 3.8, cDarkBasalt, { uvScale: 0.35 });
  pMzGlass.get(80).addBox(2.4, 5.2, -13.2, 0.06, 10.2, 3.8, cDarkBasalt, { uvScale: 0.35 });
  pMzGlass.get(80).addBox(0, 5.2, -15.2, 4.6, 10.2, 0.06, cDarkBasalt, { uvScale: 0.35 });
  // Twin recessed elevator doors at Ground (Y=0) & Mezzanine (Y=5.4)
  for (const baseY of [0.0, 5.4]) {
    for (const side of [-1, 1]) {
      const dx = side * 1.15;
      pMzMetal.get(90).addBox(dx, baseY + 1.25, -11.18, 1.56, 2.5, 0.12, cWarmSteel, { uvScale: 0.7 });
      pMzMetal.get(64).addBox(dx, baseY + 1.15, -11.12, 1.24, 2.24, 0.08, shadeColor(cLightStone, 0.88), { uvScale: 0.8 });
      // Center seam reveal
      pMzMetal.get(40).addBox(dx, baseY + 1.15, -11.07, 0.04, 2.24, 0.04, cDarkBasalt, { uvScale: 1.0 });
      // Lit amber call button panel
      pMzGlow.get(40).addBox(dx + side * 0.78, baseY + 1.25, -11.08, 0.12, 0.22, 0.04, cAmber, { aoStrength: 0.05 });
    }
  }
  // Lit interior elevator cab silhouettes (one ground, one mid-rise)
  pMzGlow.get(64).addBox(-1.15, 1.4, -13.2, 1.65, 2.4, 2.1, shadeColor(cAmber, 0.78), { aoStrength: 0.08 });
  pMzGlow.get(64).addBox(1.15, 6.8, -13.2, 1.65, 2.4, 2.1, shadeColor(cAmber, 0.78), { aoStrength: 0.08 });

  // =========================================================================
  // 6. Skylight_Or_Ceiling_Ribs (Vaulted viaduct roof strictly <= 14.0m)
  // =========================================================================
  const grpRoof = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
  const pRfMetal = createPrimPool(grpRoof, matMetal, "rf_metal");
  const pRfParota = createPrimPool(grpRoof, matParota, "rf_parota");
  const pRfGlass = createPrimPool(grpRoof, matGlass, "rf_glass");
  const pRfStone = createPrimPool(grpRoof, matStone, "rf_stone");

  // Solid side aisle vaulted roof decks (left & right flanking central skylight)
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? -20.8 : 6.4;
    const x1 = side < 0 ? -6.4 : 20.8;
    addVaultStrip(
      pRfStone,
      x0, x1, -16.6, 15.8,
      10, 8,
      roofY,
      0.26,
      (ix, iz) => ((ix + iz) % 2 === 0 ? cMidConcrete : shadeColor(cMidConcrete, 0.94)),
      0.28
    );
    // Warm slatted parota acoustic baffles under side aisle roof soffit
    for (let x = Math.min(x0, x1) + 1.2; x <= Math.max(x0, x1) - 0.8; x += 0.95) {
      const y = roofY(x) - 0.14;
      pRfParota.get(64).addBox(x, y, -0.5, 0.12, 0.24, 30.8, shadeColor(cParota, 0.96), { uvScale: 0.45, aoStrength: 0.22 });
    }
    // Exterior roof parapet edge coping
    const edgeX = side * 20.6;
    pRfMetal.get(80).addBox(edgeX, roofY(edgeX) + 0.34, -0.4, 0.38, 0.42, 32.8, cDarkBasalt, { uvScale: 0.4 });
  }

  // Central translucent warm-amber skylight glazing vault (X: -6.4..+6.4)
  addVaultStrip(
    pRfGlass,
    -6.4, 6.4, -16.4, 15.6,
    8, 10,
    roofY,
    0.08,
    () => cLightStone,
    0.35
  );

  // 9 repeating sculpted curved roof arch ribs spanning X: -20.8..+20.8
  for (let i = 0; i < 9; i++) {
    const rz = -15.6 + i * 3.8;
    addParabolicRib(pRfMetal, {
      axis: "x",
      fixedCoord: rz,
      start: -20.6,
      end: 20.6,
      baseY: roofY(20.6) - 0.18,
      rise: roofY(0) - roofY(20.6),
      width: 0.32,
      height: 0.42,
      segs: 26,
      color: cDarkBasalt,
      aoStrength: 0.2,
    });
  }

  // Longitudinal skylight steel purlins running full station length
  for (const px of [-6.4, -4.2, -2.1, 0.0, 2.1, 4.2, 6.4]) {
    pRfMetal.get(90).addBox(px, roofY(px) + 0.02, -0.4, 0.18, 0.22, 32.2, cBronze, { uvScale: 0.45 });
  }

  // Skylight apex ventilation monitor cap (stays strictly <= 14.0m!)
  pRfMetal.get(90).addBox(0, 13.92, -0.4, 1.4, 0.14, 31.8, cDarkBasalt, { uvScale: 0.4 });

  // =========================================================================
  // 7. Interior_Displays_Benches_Fixtures
  // =========================================================================
  const grpFix = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
  const pFxWood = createPrimPool(grpFix, matParota, "fx_wood");
  const pFxMetal = createPrimPool(grpFix, matMetal, "fx_metal");
  const pFxStone = createPrimPool(grpFix, matStone, "fx_stone");
  const pFxGlass = createPrimPool(grpFix, matGlass, "fx_glass");
  const pFxGreen = createPrimPool(grpFix, matAccentGreen, "fx_green");
  const pFxGlow = createPrimPool(grpFix, matAmberCove, "fx_glow");

  // Turnstile fare gates at Z = +6.5 (leaves X: -1.6..+1.6 completely WIDE OPEN for free walking!)
  const gateXs = [-5.4, -4.2, -3.0, -1.8, 1.8, 3.0, 4.2, 5.4, -12.2, -11.0, 11.0, 12.2];
  for (const gx of gateXs) {
    addFareGate(pFxMetal, pFxGlass, pFxGlow, gx, 6.5, cWarmSteel, cDarkBasalt, cGreen, cAmber);
  }

  // Ticket Vending Machine (TVM) kiosks on side concourse bays
  for (const side of [-1, 1]) {
    addTicketKiosk(pFxMetal, pFxStone, pFxGlow, side * 14.2, 11.4, side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, cDarkBasalt, cGreen, cOrange, cAmber);
    addTicketKiosk(pFxMetal, pFxStone, pFxGlow, side * 14.2, 9.8, side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, cDarkBasalt, cGreen, cOrange, cAmber);
  }

  // 8 sculpted slatted parota-wood benches in waiting zones (off central circulation axis)
  const benchSpecs = [
    [-12.2, 2.2, Math.PI * 0.5],
    [-12.2, -2.2, Math.PI * 0.5],
    [12.2, 2.2, -Math.PI * 0.5],
    [12.2, -2.2, -Math.PI * 0.5],
    [-15.8, 11.8, 0],
    [15.8, 11.8, 0],
    [-15.8, -11.8, 0],
    [15.8, -11.8, 0],
  ];
  for (const [bx, bz, yaw] of benchSpecs) {
    addTransitBench(pFxWood, pFxMetal, bx, bz, yaw, cParota, cDarkBasalt, cBronze);
  }

  // 4 double-sided transit map / arrival totems
  const totemSpecs = [
    [-4.8, 11.4, 0],
    [4.8, 11.4, 0],
    [-4.8, -3.8, 0],
    [4.8, -3.8, 0],
  ];
  for (const [tx, tz, yaw] of totemSpecs) {
    addWayfindingTotem(pFxMetal, pFxStone, pFxGlow, tx, tz, yaw, cLightStone, cGreen, cOrange, cAmber);
  }

  // 4 suspended overhead SITEUR L3 wayfinding signs (hanging cleanly above Y = 4.3m)
  for (const sz of [10.6, 4.2, -3.4, -9.8]) {
    pFxGreen.get(80).addBox(0, 4.55, sz, 5.4, 0.58, 0.16, cGreen, { uvScale: 0.45 });
    pFxStone.get(60).addBox(0, 4.23, sz, 5.42, 0.08, 0.18, cOrange, { uvScale: 0.6 });
    pFxGlow.get(40).addBox(0, 4.55, sz + 0.09, 4.6, 0.18, 0.02, cAmber, { aoStrength: 0.04 });
    pFxGlow.get(40).addBox(0, 4.55, sz - 0.09, 4.6, 0.18, 0.02, cAmber, { aoStrength: 0.04 });
    // Suspension rods up to vault arch height
    const rodTop = sz < -7.5 ? 10.6 : 11.6;
    for (const rx of [-2.2, 2.2]) {
      pFxMetal.get(160).addCylinder(rx, 4.84, sz, 0.032, 0.032, rodTop - 4.84, 8, cBronze, { aoStrength: 0.2 });
    }
  }

  // Dual recycling / waste bins near stairs & entrance bays
  for (const [rx, rz] of [[-7.2, 12.6], [7.2, 12.6], [-7.2, -5.2], [7.2, -5.2]]) {
    pFxMetal.get(90).addBox(rx - 0.24, 0.44, rz, 0.42, 0.88, 0.44, cGreen, { uvScale: 0.8 });
    pFxMetal.get(90).addBox(rx + 0.24, 0.44, rz, 0.42, 0.88, 0.44, cDarkBasalt, { uvScale: 0.8 });
    pFxStone.get(60).addBox(rx, 0.90, rz, 0.94, 0.06, 0.48, cWarmSteel, { uvScale: 0.8 });
  }

  // Exterior plaza streetlamps flanking Av. Hidalgo raised banquetas
  for (const side of [-1, 1]) {
    for (const lx of [6.4, 13.8]) {
      addPlazaLamp(pFxMetal, pFxGlow, side * lx, 18.2, 4.2, cDarkBasalt, cAmber);
    }
  }

  // =========================================================================
  // 8. Warm_Amber_Lighting_Coves (Continuous architectural warm glow)
  // =========================================================================
  const grpGlow = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
  const pGlCove = createPrimPool(grpGlow, matAmberCove, "gl_cove");
  const pGlMetal = createPrimPool(grpGlow, matMetal, "gl_metal");

  // Ceiling vault springline continuous LED coves along Z
  for (const cx of [-6.2, -13.6, -19.0, 6.2, 13.6, 19.0]) {
    const cy = Math.abs(cx) === 6.2 ? 11.02 : Math.abs(cx) === 13.6 ? 10.06 : 9.85;
    pGlCove.get(64).addBox(cx, cy, -0.5, 0.14, 0.08, 29.8, cAmber, { aoStrength: 0.03 });
  }
  // Mezzanine soffit indirect cove strips along front & side decks
  pGlCove.get(64).addBox(0, 4.96, -7.85, 38.2, 0.06, 0.14, cAmber, { aoStrength: 0.03 });
  for (const side of [-1, 1]) {
    pGlCove.get(64).addBox(side * 15.5, 4.96, -0.55, 0.14, 0.06, 13.8, cAmber, { aoStrength: 0.03 });
  }
  // Elevator shaft vertical warm accent strips
  for (const side of [-1, 1]) {
    pGlCove.get(64).addBox(side * 2.42, 5.2, -11.06, 0.08, 9.8, 0.06, cOrange, { aoStrength: 0.03 });
  }
  // Suspended linear pendant downlight fixtures along central atrium & side aisles
  for (const pz of [-9.8, -3.2, 3.2, 9.8]) {
    for (const px of [-9.8, 0.0, 9.8]) {
      const py = px === 0 ? 9.4 : 7.8;
      const len = px === 0 ? 5.6 : 3.8;
      const ceilY = roofY(px) - 0.15;
      pGlMetal.get(64).addBox(px, py + 0.08, pz, len, 0.12, 0.24, cDarkBasalt, { uvScale: 0.6 });
      pGlCove.get(64).addBox(px, py, pz, len - 0.16, 0.06, 0.18, cAmber, { aoStrength: 0.02 });
      for (const endOff of [-len * 0.4, len * 0.4]) {
        pGlMetal.get(120).addCylinder(px + endOff, py + 0.14, pz, 0.022, 0.022, ceilY - (py + 0.14), 8, cBronze, { aoStrength: 0.15 });
      }
    }
  }

  // =========================================================================
  // Assemble hierarchy: EXACTLY ONE root node (no mesh, no duplicate names)
  // =========================================================================
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childGroups = [
    ["Walkable_Floor_Slab_Y0", grpFloor],
    ["Perimeter_Walls_With_Open_Portals", grpWalls],
    ["Structural_Columns_And_Arches", grpStruct],
    ["Mezzanine_And_Stair_Core", grpMezz],
    ["Skylight_Or_Ceiling_Ribs", grpRoof],
    ["Interior_Displays_Benches_Fixtures", grpFix],
    ["Warm_Amber_Lighting_Coves", grpGlow],
    ["entrance_main", grpEntrance],
  ];
  const childNodeIndices = childGroups.map(([name, g]) => scene.addNode({ name, mesh: g.index }));
  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
      streetName: STREET_NAME,
    },
  });

  const stats = scene.writeGlb(outGlb);
  const parts = [rootName, ...childGroups.map(([name]) => name)];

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
    yawDeg: entry.yawDeg ?? 0,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(3)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(3)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(3)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 15.0,
        widthM: 6.4,
        heightM: 4.6,
        hollowDepthM: 6.0,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `Built ${entry.id} -> ${entry.glbFile}: ${stats.triangles} tris, ${stats.kb} KB, ` +
    `${stats.nodes} nodes, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}`
  );
}

buildI28();
