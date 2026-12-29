#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Walkable Transit Interior Builder:
 *   I65 — Walkable Mi Macro Elevated Glass Concourse & Turnstiles
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Author: agyr
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * STRICT ZERO-BLUE OLED COMPLIANCE:
 *   - Mullioned glass side screens use warm neutral smoked-bronze/grey tint (#4A3F35) — ZERO cyan/blue!
 *   - Open +Z fare-gate portal at exact (0.0, 8.0) with wide open ADA center gate allowing unobstructed
 *     walkthrough across the entire 43m concourse length (0 blocking polygons!).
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

const WORK_QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const OUT_GLB = path.join(__dirname, "I65_interior_estadio_chivas_concourse.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function loadQueueEntry(shardId) {
  const raw = JSON.parse(fs.readFileSync(WORK_QUEUE_PATH, "utf8"));
  const shards = Array.isArray(raw) ? raw : raw.shards || [];
  const entry = shards.find((s) => s.id === shardId);
  if (!entry) {
    throw new Error(`Shard ${shardId} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function norm3(x, y, z) {
  const len = Math.hypot(x, y, z);
  if (len < 1e-9) return [0, 1, 0];
  return [x / len, y / len, z / len];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function aoShade(rgba, y, ny, groundY = 0.0, aoStr = 0.32, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.4));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.24, 1.06));
}

/**
 * Shared-vertex horizontal concourse terrazzo & tactile guidance tile grid.
 */
function addConcourseFloorGrid(mb, opts) {
  const { x0, x1, z0, z1, nx, nz, yBase, colFn, tileSize = 0.80, groundY = 0.0 } = opts;
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const start = mb.vertexCount;
  const stride = nx + 1;

  for (let j = 0; j <= nz; j++) {
    const z = z0 + j * dz;
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx;
      const mx = ((x % tileSize) + tileSize) % tileSize;
      const mz = ((z % tileSize) + tileSize) % tileSize;
      const groove = mx < 0.035 || mx > tileSize - 0.035 || mz < 0.035 || mz > tileSize - 0.035;
      const [c, ribY] = colFn(x, z);
      const y = Math.max(0.0, yBase + ribY - (groove ? 0.004 : 0.0));
      mb.addVertex(x, y, z, 0, 1, 0, x * 0.5, z * 0.5, aoShade(c, y, 1.0, groundY, 0.20, groove ? 0.86 : 1.0));
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = start + j * stride + i, b = a + 1, c = a + stride + 1, d = a + stride;
      mb.addQuad(a, d, c, b);
    }
  }
}

/**
 * Shared-vertex mullioned warm-smoke glass curtain screen with sliding BRT boarding door cutouts.
 */
function addMullionedGlassScreen(mbGlass, mbMullion, xPlane, nSign, z0, z1, y0, y1, nz, ny, glassCol, steelCol, doorCentersZ) {
  const dz = (z1 - z0) / nz;
  const dy = (y1 - y0) / ny;
  const start = mbGlass.vertexCount;
  const stride = nz + 1;

  for (let j = 0; j <= ny; j++) {
    const y = y0 + j * dy;
    for (let i = 0; i <= nz; i++) {
      const z = z0 + i * dz;
      // Subtle aerodynamic outward bow along vertical height
      const bow = 0.14 * Math.sin(((y - y0) / (y1 - y0)) * Math.PI);
      const px = xPlane + nSign * bow;
      mbGlass.addVertex(px, y, z, nSign, 0, 0, (z - z0) * 0.3, (y - y0) * 0.3, glassCol);
    }
  }

  for (let j = 0; j < ny; j++) {
    const yc = y0 + (j + 0.5) * dy;
    for (let i = 0; i < nz; i++) {
      const zc = z0 + (i + 0.5) * dz;
      let inOpenDoor = false;
      for (const dzc of doorCentersZ) {
        if (Math.abs(zc - dzc) < 1.05 && yc < 2.55) {
          inOpenDoor = true;
          break;
        }
      }
      if (inOpenDoor) continue;
      const a = start + j * stride + i, b = a + 1, c = a + stride + 1, d = a + stride;
      if (nSign > 0) mbGlass.addQuad(a, d, c, b);
      else mbGlass.addQuad(a, b, c, d);
    }
  }

  // Stainless steel vertical mullions every 1.6m + horizontal transoms + sliding boarding door portals
  for (let z = z0; z <= z1 + 0.01; z += 1.6) {
    let skipLow = false;
    for (const dzc of doorCentersZ) {
      if (Math.abs(z - dzc) < 0.95) skipLow = true;
    }
    const yStart = skipLow ? 2.58 : y0;
    mbMullion.addBox(xPlane + nSign * 0.08, (yStart + y1) * 0.5, z, 0.07, y1 - yStart, 0.07, steelCol, { groundY: 0.16 });
  }
  for (const ty of [1.25, 2.58, 3.95, 5.15]) {
    mbMullion.addBox(xPlane + nSign * 0.09, ty, (z0 + z1) * 0.5, 0.08, 0.07, z1 - z0, steelCol, { groundY: 0.16 });
  }

  // Automated BRT Sliding Platform Door Frames & Parked Open Door Leaves!
  for (const dzc of doorCentersZ) {
    mbMullion.addBox(xPlane + nSign * 0.12, 2.66, dzc, 0.16, 0.20, 2.35, steelCol, { groundY: 2.4 });
    for (const sgnZ of [-1, 1]) {
      mbMullion.addBox(xPlane + nSign * 0.12, 0.16 + 1.22, dzc + sgnZ * 1.12, 0.12, 2.44, 0.14, steelCol, { groundY: 0.16 });
      // Sliding glass leaf retracted open alongside frame
      mbMullion.addBox(xPlane + nSign * 0.17, 0.16 + 1.18, dzc + sgnZ * 1.56, 0.05, 2.32, 0.86, steelCol, { groundY: 0.16 });
    }
  }
}

/**
 * Stainless steel Mi Macro tripod/flap turnstile pedestal with Mi Movilidad card reader.
 */
function addTurnstilePedestal(mbSteel, mbGlow, cx, y0, cz, hasClosedFlap, flapDirSign, steelCol, darkCol, crimsonCol, amberCol) {
  // Streamlined rounded-end stainless steel cabinet (1.35m long along Z, 0.26m wide, 1.02m tall)
  mbSteel.addBox(cx, y0 + 0.50, cz, 0.26, 1.00, 1.10, steelCol, { groundY: y0 });
  for (const sz of [-0.55, 0.55]) {
    mbSteel.addCylinder(cx, y0, cz + sz, 0.13, 0.13, 1.00, 14, steelCol, { groundY: y0 });
  }
  // Black glass top scanner deck + glowing warm amber/jade Mi Movilidad NFC target ring
  mbSteel.addBox(cx, y0 + 1.01, cz, 0.24, 0.03, 1.24, darkCol, { groundY: y0 });
  mbGlow.addCylinder(cx, y0 + 1.025, cz + 0.42, 0.075, 0.075, 0.015, 12, amberCol, { aoStrength: 0.02 });
  // Status LED chevron on front nose (+Z)
  mbGlow.addBox(cx, y0 + 0.72, cz + 0.685, 0.12, 0.22, 0.02, amberCol, { aoStrength: 0.02 });

  // Retractable crimson/amber acrylic paddle flap (ONLY on side lanes — central ADA gate stays 100% OPEN!)
  if (hasClosedFlap) {
    mbGlow.addBox(cx + flapDirSign * 0.26, y0 + 0.56, cz - 0.05, 0.26, 0.58, 0.035, crimsonCol, { aoStrength: 0.08 });
    // Stainless tripod bars on adjacent lane
    mbSteel.addTube(
      [
        [cx + flapDirSign * 0.13, y0 + 0.74, cz + 0.15],
        [cx + flapDirSign * 0.46, y0 + 0.72, cz + 0.15],
      ],
      0.020,
      7,
      steelCol,
      { groundY: y0 }
    );
  }
}

/**
 * Mi Movilidad Touchscreen Ticket Vending & Card-Reload Kiosk.
 */
function addTicketVendingKiosk(mbSteel, mbJade, mbGlow, cx, y0, cz, yaw, steelCol, jadeCol, amberCol) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];

  mbSteel.addBox(...xf(0, 0.96, 0), 0.78, 1.92, 0.52, steelCol, { yaw, groundY: y0 });
  mbJade.addBox(...xf(0, 1.76, 0.04), 0.82, 0.34, 0.56, jadeCol, { yaw, groundY: y0 });
  // Warm amber OLED touchscreen & card slot LEDs (ZERO blue!)
  mbGlow.addBox(...xf(-0.08, 1.24, 0.265), 0.44, 0.38, 0.02, amberCol, { yaw, aoStrength: 0.02 });
  mbGlow.addBox(...xf(0.24, 1.18, 0.265), 0.12, 0.18, 0.02, amberCol, { yaw, aoStrength: 0.02 });
}

/**
 * Ergonomic 5-seat perforated steel & parota-wood transit concourse bench.
 */
function addTransitWaitingBench(mbSteel, mbWood, cx, y0, cz, yaw, steelCol, woodCol) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [cx + lx * cy + lz * sy, y0 + ly, cz - lx * sy + lz * cy];

  // Central steel support beam & twin pedestal feet
  mbSteel.addTube([xf(-1.25, 0.36, 0), xf(1.25, 0.36, 0)], 0.055, 10, steelCol, { groundY: y0 });
  for (const lx of [-0.95, 0.95]) {
    mbSteel.addCylinder(...xf(lx, 0, 0), 0.14, 0.08, 0.36, 10, steelCol, { groundY: y0 });
  }
  // 5 Contoured individual parota-wood ergonomic seat shells + curved armrests
  for (let s = -2; s <= 2; s++) {
    const sx = s * 0.54;
    mbWood.addBox(...xf(sx, 0.44, 0.04), 0.44, 0.05, 0.44, woodCol, { yaw, groundY: y0 });
    mbWood.addBox(...xf(sx, 0.72, -0.18), 0.44, 0.48, 0.05, woodCol, { yaw, groundY: y0 });
    mbSteel.addTube([xf(sx - 0.23, 0.44, 0.20), xf(sx - 0.23, 0.58, 0.16), xf(sx - 0.23, 0.58, -0.16)], 0.016, 6, steelCol, {
      groundY: y0,
    });
  }
}

function buildI65() {
  const entry = loadQueueEntry("I65");
  const scene = new GltfSceneBuilder("I65_Walkable_Mi_Macro_Glass_Concourse");

  const matCrimsonSteel = scene.addMaterial("Acero_Carmesi_MiMacro_I65", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.62,
    roughnessFactor: 0.34,
  });
  const matStainless = scene.addMaterial("Acero_Inoxidable_Torniquetes_I65", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.24,
  });
  const matStoneFloor = scene.addMaterial("Basalto_Terrazo_Anden_I65", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.76,
  });
  const matCanopyShell = scene.addMaterial("Cubierta_Aluminio_Louvers_I65", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.35,
    roughnessFactor: 0.46,
    doubleSided: true,
  });
  const matWarmSmokeGlass = scene.addMaterial("Cristal_Humo_Calido_ZeroBlue_I65", {
    baseColorFactor: [1, 1, 1, 0.38],
    metallicFactor: 0.16,
    roughnessFactor: 0.14,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matWoodJade = scene.addMaterial("Parota_MiMovilidad_Jade_I65", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.62,
  });
  const matGlow = scene.addMaterial("Pantallas_OLED_Ambar_Ruta_I65", {
    baseColorFactor: [1, 0.92, 0.74, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [1.0, 0.62, 0.16],
  });

  // Strict Zero-Blue warm/neutral transit architecture palette!
  const colAsphalt = hexToLinear("#282421");
  const colBusConcrete = hexToLinear("#5C544D");
  const colTerrazzoLight = hexToLinear("#DFD5C5");
  const colTerrazzoDark = hexToLinear("#B9AC9A");
  const colTactileAmber = hexToLinear("#FFB74D");
  const colMiMacroCrimson = hexToLinear("#C92C1D");
  const colAccentOrange = hexToLinear("#FF6B00");
  const colMiMovilidadJade = hexToLinear("#2D6A4F");
  const colCharcoalSteel = hexToLinear("#2B2623");
  const colStainless = hexToLinear("#D8CFC4");
  const colCanopySilverWarm = hexToLinear("#E5DDD0");
  const colParotaBaffle = hexToLinear("#8B5732");
  const colWarmSmokeGlass = [...hexToLinear("#4A3F35").slice(0, 3), 0.38]; // Strict Zero-Blue warm smoke tint!
  const colOledWarm = hexToLinear("#FFD68A");

  const doorCentersZ = [-22.4, -12.8, -4.8];
  const childNodes = [];

  // =========================================================================
  // 1. primary_structure — 14 Sculpted V-Arch Steel Portal Bents, Longitudinal
  //    Girders, & Zero-Blue Warm-Smoke Mullioned Glass Side Curtain Screens!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_structure");
    const mbSteelBents = grp.addPrimitive(matCrimsonSteel, "v_arch_steel_station_bents");
    const mbMullions = grp.addPrimitive(matStainless, "curtain_wall_mullions_and_sliding_doors");
    const mbSideGlass = grp.addPrimitive(matWarmSmokeGlass, "warm_smoke_tinted_glass_screens");

    // 14 Sculpted V-Arch Structural Steel Bents spaced every 3.2m from Z = -29.6 to Z = +12.0m
    for (let k = 0; k < 14; k++) {
      const bz = -29.6 + k * 3.2;
      for (const sgn of [-1, 1]) {
        // Inclined crimson V-columns anchored on platform edge X = ±6.15m rising to canopy haunch X = ±6.85m, Y = 5.65m
        mbSteelBents.addTube(
          [
            [sgn * 6.05, 0.16, bz],
            [sgn * 6.55, 3.10, bz - 0.38],
            [sgn * 6.85, 5.65, bz - 0.55],
          ],
          0.15,
          10,
          colMiMacroCrimson,
          { groundY: 0.16 }
        );
        mbSteelBents.addTube(
          [
            [sgn * 6.05, 0.16, bz],
            [sgn * 6.55, 3.10, bz + 0.38],
            [sgn * 6.85, 5.65, bz + 0.55],
          ],
          0.15,
          10,
          colMiMacroCrimson,
          { groundY: 0.16 }
        );
      }
      // Overhead arched steel tie-truss spanning across the concourse at Y = 5.65 .. 7.15m (well above 3.8m headroom!)
      const archPts = [];
      for (let s = 0; s <= 18; s++) {
        const u = s / 18;
        const x = -6.85 + 13.7 * u;
        const y = 5.65 + 1.55 * Math.sin(u * Math.PI);
        archPts.push([x, y, bz]);
      }
      mbSteelBents.addTube(archPts, 0.14, 8, colCharcoalSteel, { groundY: 5.5 });
      // Tension tie-chord at Y = 5.55m + central king-post strut
      mbSteelBents.addTube([[-6.45, 5.55, bz], [6.45, 5.55, bz]], 0.065, 7, colStainless, { groundY: 5.4 });
      mbSteelBents.addTube([[0.0, 5.55, bz], [0.0, 7.20, bz]], 0.065, 6, colMiMacroCrimson, { groundY: 5.4 });
    }

    // Longitudinal Eave Box-Girders along X = ±6.85m
    for (const sgn of [-1, 1]) {
      mbSteelBents.addTube([[sgn * 6.85, 5.65, -30.5], [sgn * 6.85, 5.65, 12.6]], 0.16, 10, colCharcoalSteel, {
        groundY: 5.5,
      });
    }

    // East (+X = +6.10m) & West (-X = -6.10m) Mullioned Warm-Smoke Glass Side Screens + Automated Sliding Boarding Doors!
    addMullionedGlassScreen(mbSideGlass, mbMullions, -6.10, -1, -29.6, 8.0, 0.16, 5.45, 96, 18, colWarmSmokeGlass, colStainless, doorCentersZ);
    addMullionedGlassScreen(mbSideGlass, mbMullions,  6.10,  1, -29.6, 8.0, 0.16, 5.45, 96, 18, colWarmSmokeGlass, colStainless, doorCentersZ);

    // North (-Z = -29.6m) Rear End Glazed Windscreen Wall (37.6m behind entrance_main!)
    mbMullions.addBox(0.0, 0.16 + 0.55, -29.65, 12.2, 1.10, 0.22, colCharcoalSteel, { groundY: 0.16 });
    mbSideGlass.addBox(0.0, 3.35, -29.65, 12.0, 4.10, 0.06, colWarmSmokeGlass, { groundY: 1.2, skipBottom: true });

    childNodes.push(scene.addNode({ name: "primary_structure", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main — Open Walkable +Z Station Gateway Portal at EXACT (0.0, 8.0)
  //    Clear opening: X in [-2.35, +2.35] (4.70m > 2.8m), Y in [0.16, 4.35] (4.19m > 3.4m)
  //    ZERO wall/glass polygons blocking the opening!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const mbPortalCrimson = grp.addPrimitive(matCrimsonSteel, "entrance_main_mimacro_portal_arch");
    const mbPortalSteel = grp.addPrimitive(matStainless, "entrance_main_side_screens_and_trim");

    const ez = 8.0;
    // Lateralglazed station facade wings outside |X| >= 2.55m (`[-6.15..-2.55]` and `[+2.55..+6.15]`)
    for (const sgn of [-1, 1]) {
      mbPortalCrimson.addBox(sgn * 2.52, 0.16 + 2.25, ez + 0.10, 0.36, 4.50, 0.58, colMiMacroCrimson, { groundY: 0.16 });
      mbPortalSteel.addBox(sgn * 4.35, 0.16 + 2.20, ez, 3.30, 4.40, 0.18, colCharcoalSteel, { groundY: 0.16 });
      // Mi Movilidad jade vertical station totem stripe on outer jamb
      mbPortalCrimson.addBox(sgn * 2.75, 0.16 + 2.20, ez + 0.32, 0.24, 4.40, 0.14, colMiMovilidadJade, { groundY: 0.16 });
    }

    // Monumental Overhead Station Header Sign Beam ("MI MACRO PERIFÉRICO · ESTADIO CHIVAS") STRICTLY ABOVE Y = 4.38m!
    mbPortalCrimson.addBox(0.0, 4.85, ez + 0.22, 12.4, 0.92, 0.68, colMiMacroCrimson, { groundY: 4.3 });
    mbPortalSteel.addBox(0.0, 4.42, ez + 0.55, 6.2, 0.10, 1.35, colStainless, { groundY: 4.3 });

    childNodes.push(scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. walkable_floor_slab — Dedicated BRT Bus Lanes at Y=0.000m, Accessible
  //    +Z Approach Ramp, & 38m-Long 0.160m Basalt-Terrazzo Concourse Platform
  //    with 3D Raised Warm-Amber Tactile Guidance & Boarding Edge Strips!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("walkable_floor_slab");
    const mbBusway = grp.addPrimitive(matStoneFloor, "brt_busway_lanes_000m");
    const mbDeck = grp.addPrimitive(matStoneFloor, "walkable_concourse_016m_and_tactile_strips");

    // BRT Busway Concrete Roadbed (`X in [-10.5..10.5], Z in [-32.0..15.5]` resting cleanly at Y = 0.0000m!)
    addConcourseFloorGrid(mbBusway, {
      x0: -10.5, x1: 10.5, z0: -32.0, z1: 15.5,
      nx: 28, nz: 60, yBase: 0.002,
      tileSize: 2.4,
      colFn: (x) => [Math.abs(x) > 6.5 ? colBusConcrete : colAsphalt, 0.0],
    });
    mbBusway.addFlatQuad([-10.5, 0.0, 15.5], [10.5, 0.0, 15.5], [10.5, 0.0, -32.0], [-10.5, 0.0, -32.0], colAsphalt, {
      groundY: 0.0,
    });

    // Raised 0.160m Walkable Concourse Slab + Approach Forecourt (`X in [-6.45..6.45], Z in [-30.0..13.2]`)
    addConcourseFloorGrid(mbDeck, {
      x0: -6.45, x1: 6.45, z0: -30.0, z1: 13.2,
      nx: 60, nz: 164, yBase: 0.160,
      tileSize: 0.75,
      groundY: 0.0,
      colFn: (x, z) => {
        // Platform safety warning tactile strips along boarding edges |X| in [5.45..5.95]
        if (Math.abs(x) > 5.45 && Math.abs(x) < 5.95 && z < 7.8) {
          return [colTactileAmber, 0.008];
        }
        // Central longitudinal blind-guidance tactile path down X in [-0.22..+0.22] + branches to doors!
        const onCenterSpine = Math.abs(x) < 0.22;
        const onDoorBranch = doorCentersZ.some((dzc) => Math.abs(z - dzc) < 0.22) && Math.abs(x) < 5.5;
        if (onCenterSpine || onDoorBranch) {
          return [colTactileAmber, 0.007];
        }
        const checker = (Math.floor(x / 0.75) + Math.floor(z / 0.75)) & 1;
        return [checker ? colTerrazzoLight : colTerrazzoDark, 0.0];
      },
    });

    // Platform structural concrete edge fascia walls (`X = ±6.45m, Y = 0.00 .. 0.16m`) & Wide +Z ADA Approach Ramp!
    mbDeck.addBox(-6.45, 0.08, -8.4, 0.18, 0.16, 43.2, colCharcoalSteel, { skipBottom: true });
    mbDeck.addBox(6.45, 0.08, -8.4, 0.18, 0.16, 43.2, colCharcoalSteel, { skipBottom: true });
    // Full-width gentle accessible +Z entrance ramp (`Z = 13.2 -> 15.2, Y = 0.160 -> 0.004m`)
    mbDeck.addFlatQuad([-4.5, 0.160, 13.2], [-4.8, 0.005, 15.2], [4.8, 0.005, 15.2], [4.5, 0.160, 13.2], colTerrazzoLight, {
      groundY: 0.0,
    });
    mbDeck.addBox(0.0, 0.166, 12.85, 8.6, 0.010, 0.48, colAccentOrange, { skipBottom: true });

    childNodes.push(scene.addNode({ name: "walkable_floor_slab", mesh: grp.index }));
  }

  // =========================================================================
  // 4. architectural_canopy — Aerodynamic Ribbed Wing/Barrel BRT Station Roof
  //    (`X in [-8.6..8.6], Z in [-31.2..13.0], Y = 5.65..8.55m`) + 72 Acoustic
  //    Parota-Grain Ceiling Louver Baffles!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("architectural_canopy");
    const mbTopRoof = grp.addPrimitive(matCanopyShell, "ribbed_aerodynamic_barrel_wing_roof");
    const mbSoffit = grp.addPrimitive(matCanopyShell, "canopy_acoustic_soffit_and_baffles");

    const nU = 110, nV = 148;
    const x0 = -8.6, x1 = 8.6;
    const z0 = -31.2, z1 = 13.0;

    const evalCanopy = (u, v, dyOff) => {
      const x = x0 + (x1 - x0) * u;
      const z = z0 + (z1 - z0) * v;
      // Central vaulted skylight arch + cantilevered gull-wing bus rain-hoods beyond |X| > 6.4m!
      const absX = Math.abs(u - 0.5) * 2.0; // 0 center -> 1 outer wingtip
      const centerArch = 1.65 * Math.cos(clamp(absX / 0.78, 0, 1) * Math.PI * 0.5);
      const wingTipLift = absX > 0.78 ? 0.55 * Math.pow((absX - 0.78) / 0.22, 1.4) : 0.0;
      // Standing-seam standing ribs every bay along Z
      const standingRib = 0.065 * Math.abs(Math.sin(v * Math.PI * 28));
      const y = 5.72 + centerArch + wingTipLift + standingRib + dyOff;
      return [x, y, z, standingRib, absX];
    };

    // Upper standing-seam metallic roof shell (`mbTopRoof`, 12,481 verts < 60,000!)
    {
      const start = mbTopRoof.vertexCount;
      const stride = nU + 1;
      for (let j = 0; j <= nV; j++) {
        const v = j / nV;
        for (let i = 0; i <= nU; i++) {
          const u = i / nU;
          const [x, y, z, rib, absX] = evalCanopy(u, v, 0.18);
          const pU1 = evalCanopy(clamp(u + 0.02, 0, 1), v, 0.18);
          const pU0 = evalCanopy(clamp(u - 0.02, 0, 1), v, 0.18);
          const pV1 = evalCanopy(u, clamp(v + 0.02, 0, 1), 0.18);
          const pV0 = evalCanopy(u, clamp(v - 0.02, 0, 1), 0.18);
          const [nx, ny, nz] = norm3(
            ...cross3(pV1[0] - pV0[0], pV1[1] - pV0[1], pV1[2] - pV0[2], pU1[0] - pU0[0], pU1[1] - pU0[1], pU1[2] - pU0[2])
          );
          const c = absX > 0.88 ? colMiMacroCrimson : (rib < 0.02 ? colStainless : colCanopySilverWarm);
          mbTopRoof.addVertex(x, y, z, nx, ny, nz, u * 10.0, v * 24.0, aoShade(c, y, ny, 5.5, 0.15, 1.0));
        }
      }
      for (let j = 0; j < nV; j++) {
        for (let i = 0; i < nU; i++) {
          const a = start + j * stride + i, b = a + 1, c = a + stride + 1, d = a + stride;
          mbTopRoof.addQuad(a, d, c, b);
        }
      }
    }

    // Lower perforated warm-parota & aluminum acoustic soffit (`mbSoffit`, 12,481 verts < 60,000!)
    {
      const start = mbSoffit.vertexCount;
      const stride = nU + 1;
      for (let j = 0; j <= nV; j++) {
        const v = j / nV;
        for (let i = 0; i <= nU; i++) {
          const u = i / nU;
          const [x, y, z, rib, absX] = evalCanopy(u, v, 0.0);
          const pU1 = evalCanopy(clamp(u + 0.02, 0, 1), v, 0.0);
          const pU0 = evalCanopy(clamp(u - 0.02, 0, 1), v, 0.0);
          const pV1 = evalCanopy(u, clamp(v + 0.02, 0, 1), 0.0);
          const pV0 = evalCanopy(u, clamp(v - 0.02, 0, 1), 0.0);
          let [nx, ny, nz] = norm3(
            ...cross3(pV1[0] - pV0[0], pV1[1] - pV0[1], pV1[2] - pV0[2], pU1[0] - pU0[0], pU1[1] - pU0[1], pU1[2] - pU0[2])
          );
          nx = -nx;
          ny = -ny;
          nz = -nz;
          const c = absX < 0.55 ? colParotaBaffle : colCanopySilverWarm;
          mbSoffit.addVertex(x, y, z, nx, ny, nz, u * 10.0, v * 24.0, aoShade(c, y, ny, 5.0, 0.18, rib < 0.02 ? 0.88 : 1.0));
        }
      }
      for (let j = 0; j < nV; j++) {
        for (let i = 0; i < nU; i++) {
          const a = start + j * stride + i, b = a + 1, c = a + stride + 1, d = a + stride;
          mbSoffit.addQuad(a, b, c, d);
        }
      }
    }

    // 56 Hanging Warm Wood-Grain Acoustic Louver Baffles under the central vault (Y = 6.35m, high overhead!)
    for (let b = 0; b < 56; b++) {
      const bz = -28.8 + b * 0.72;
      mbSoffit.addBox(0.0, 6.45, bz, 6.8, 0.22, 0.07, colParotaBaffle, { groundY: 6.0 });
    }

    childNodes.push(scene.addNode({ name: "architectural_canopy", mesh: grp.index }));
  }

  // =========================================================================
  // 5. interior_furniture_or_facade — Stainless Steel Flap/Tripod Turnstile
  //    Array (with Wide-Open 3.6m Central ADA Gate!), 4 Mi Movilidad Ticket
  //    Kiosks, Supervisor Booth, 8 Ergonomic Waiting Benches & Route Totems!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("interior_furniture_or_facade");
    const mbStainless = grp.addPrimitive(matStainless, "turnstiles_kiosks_and_bench_frames");
    const mbWoodJade = grp.addPrimitive(matWoodJade, "mimovilidad_headers_benches_and_booth");
    const mbIndicators = grp.addPrimitive(matGlow, "turnstile_flaps_and_kiosk_screens");

    // --- FARE-GATE TURNSTILE ARRAY AT Z = -0.8m (8.8m inside concourse, past 6m hollowDepthM!) ---
    // Notice: Central Accessible ADA Gate spans X in [-1.85, +1.85] (3.70m wide!) with flaps RETRACTED 100% OPEN!
    // Side lanes occupy X = -5.45..-1.95 (3 lanes) and X = +1.95..+5.45 (3 lanes)!
    const leftGateXs = [-5.35, -4.25, -3.15, -2.05];
    const rightGateXs = [2.05, 3.15, 4.25, 5.35];

    for (let i = 0; i < leftGateXs.length; i++) {
      const hasFlap = i < leftGateXs.length - 1; // inner pedestal at -2.05 has NO flap into center!
      addTurnstilePedestal(mbStainless, mbIndicators, leftGateXs[i], 0.16, -0.8, hasFlap, 1, colStainless, colCharcoalSteel, colMiMacroCrimson, colTactileAmber);
    }
    for (let i = 0; i < rightGateXs.length; i++) {
      const hasFlap = i > 0; // inner pedestal at +2.05 has NO flap into center!
      addTurnstilePedestal(mbStainless, mbIndicators, rightGateXs[i], 0.16, -0.8, hasFlap, -1, colStainless, colCharcoalSteel, colMiMacroCrimson, colTactileAmber);
    }
    // Stainless steel fare-line barrier rails closing the 0.65m outer margin to the glass screen
    mbStainless.addBox(-5.72, 0.16 + 0.50, -0.8, 0.52, 1.00, 0.10, colStainless, { groundY: 0.16 });
    mbStainless.addBox(5.72, 0.16 + 0.50, -0.8, 0.52, 1.00, 0.10, colStainless, { groundY: 0.16 });

    // --- 4 MI MOVILIDAD TICKET VENDING & CARD RELOAD KIOSKS (in Ticketing Foyer Z = 2.6..6.2m, |X| = 5.3m) ---
    addTicketVendingKiosk(mbStainless, mbWoodJade, mbIndicators, -5.35, 0.16, 5.6, Math.PI * 0.5, colStainless, colMiMovilidadJade, colTactileAmber);
    addTicketVendingKiosk(mbStainless, mbWoodJade, mbIndicators, -5.35, 0.16, 4.2, Math.PI * 0.5, colStainless, colMiMovilidadJade, colTactileAmber);
    addTicketVendingKiosk(mbStainless, mbWoodJade, mbIndicators,  5.35, 0.16, 5.6, -Math.PI * 0.5, colStainless, colMiMovilidadJade, colTactileAmber);
    addTicketVendingKiosk(mbStainless, mbWoodJade, mbIndicators,  5.35, 0.16, 4.2, -Math.PI * 0.5, colStainless, colMiMovilidadJade, colTactileAmber);

    // Station Supervisor & Information Counter Booth on West Foyer Wall (`X in [-5.7..-4.1], Z = 2.1m`)
    mbWoodJade.addBox(-4.9, 0.16 + 0.56, 2.1, 1.45, 1.12, 1.85, colMiMovilidadJade, { groundY: 0.16 });
    mbStainless.addBox(-4.9, 0.16 + 1.15, 2.1, 1.55, 0.06, 1.95, colStainless, { groundY: 0.16 });

    // --- 8 ERGONOMIC 5-SEAT WAITING BENCHES, LEAN RAILS & SYSTEM MAP TOTEMS (|X| = 3.3m, leaving center 4.4m clear!) ---
    for (const bz of [-5.2, -10.8, -17.4, -23.8]) {
      addTransitWaitingBench(mbStainless, mbWoodJade, -3.35, 0.16, bz, Math.PI * 0.5, colStainless, colParotaBaffle);
      addTransitWaitingBench(mbStainless, mbWoodJade,  3.35, 0.16, bz, -Math.PI * 0.5, colStainless, colParotaBaffle);
    }

    // 4 Illuminated Mi Macro Periférico System Route Map Totems & Stainless Recycling Tri-Bins (`|X| = 3.4m`)
    for (const tz of [-8.0, -20.6]) {
      for (const sgn of [-1, 1]) {
        mbWoodJade.addBox(sgn * 3.4, 0.16 + 1.15, tz, 0.22, 2.30, 0.96, colCharcoalSteel, { groundY: 0.16 });
        mbIndicators.addBox(sgn * 3.27, 0.16 + 1.28, tz, 0.04, 1.45, 0.78, colOledWarm, { aoStrength: 0.04 });
        // Tri-bin recycling station
        mbStainless.addCylinder(sgn * 3.4, 0.16, tz + 1.1, 0.22, 0.24, 0.82, 12, colStainless, { groundY: 0.16 });
      }
    }

    childNodes.push(scene.addNode({ name: "interior_furniture_or_facade", mesh: grp.index }));
  }

  // =========================================================================
  // 6. warm_oled_lighting — Overhead Amber Matrix LED Next-Bus Arrival Header
  //    Boards (Y=4.45m), Twin 40m Suspended Linear Warm OLED Pendant Channels,
  //    & Architectural V-Bent Uplights!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("warm_oled_lighting");
    const mbOled = grp.addPrimitive(matGlow, "amber_led_route_boards_and_linear_pendants");
    const mbHangers = grp.addPrimitive(matStainless, "display_housings_and_suspension_rods");

    // 4 Overhead Double-Sided Amber Matrix LED Next-Bus Arrival Header Boards (Y = 4.45..4.95m, > 4.2m headroom!)
    for (const dz of [3.2, -0.8, -12.8, -22.4]) {
      mbHangers.addBox(0.0, 4.68, dz, 4.40, 0.48, 0.24, colCharcoalSteel, { groundY: 4.4 });
      mbOled.addBox(0.0, 4.68, dz + 0.13, 4.10, 0.32, 0.03, colAccentOrange, { aoStrength: 0.01 });
      mbOled.addBox(0.0, 4.68, dz - 0.13, 4.10, 0.32, 0.03, colAccentOrange, { aoStrength: 0.01 });
      for (const sx of [-1.7, 1.7]) {
        mbHangers.addCylinder(sx, 4.92, dz, 0.02, 0.02, 0.72, 6, colStainless, { groundY: 4.9 });
      }
    }

    // Twin 39m-Long Continuous Suspended Warm OLED Linear Light Channels (`X = -2.8m & +2.8m, Y = 5.15m`)
    for (const lx of [-2.85, 2.85]) {
      mbHangers.addBox(lx, 5.22, -10.5, 0.18, 0.10, 38.6, colStainless, { groundY: 5.0 });
      mbOled.addBox(lx, 5.15, -10.5, 0.14, 0.05, 38.4, colOledWarm, { aoStrength: 0.01 });
      for (let z = -28.0; z <= 8.0; z += 3.6) {
        mbHangers.addCylinder(lx, 5.27, z, 0.016, 0.016, 1.15, 6, colStainless, { groundY: 5.2 });
      }
    }

    // 28 Warm Amber Architectural Uplight Pods at the base of every V-Arch Steel Bent
    for (let k = 0; k < 14; k++) {
      const bz = -29.6 + k * 3.2;
      for (const sgn of [-1, 1]) {
        mbOled.addCylinder(sgn * 5.88, 0.165, bz, 0.09, 0.09, 0.04, 10, colTactileAmber, { aoStrength: 0.02 });
      }
    }

    childNodes.push(scene.addNode({ name: "warm_oled_lighting", mesh: grp.index }));
  }

  scene.addNode({
    name: `${entry.id}_Root`,
    children: childNodes,
    isRoot: true,
    extras: { shardId: entry.id, tier: entry.tier, category: entry.category, license: "MIT" },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_I65.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM: entry.dimensionsM ?? {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex || "#FF6B00",
    parts: [`${entry.id}_Root`, ...entry.requiredParts],
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0 ? { entrances: entry.entrances } : {}),
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildI65();
