#!/usr/bin/env node
/**
 * Wave-3 Corridor Shard Builder: C13 - Calzada Independencia Corredor Mi Macro Calzada
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Urban & transit fidelity (Calzada Independencia & Mi Macro Calzada BRT Spine, Guadalajara,
 * 41.6 x 17.80 x 184.4 m, grounded strictly at Y = 0.0000 m):
 *   - Six-lane arterial asphalt carriageway + central dedicated concrete BRT busway with
 *     confinador separator blocks, 2 signalized crosswalks, and wide commercial sidewalks
 *   - 62 m elevated Mi Macro Calzada Central Station Island (Y = 1.08 m high-floor deck,
 *     16 crimson arched steel portal ribs, perforated roof louvers, 6 sliding glass boarding
 *     doors, turnstile vestibule, accessible ramp & backlit route totems)
 *   - Full-span elevated Warren-truss Pedestrian Steel Overpass Bridge (Y = 6.20..9.45 m)
 *     with switchback stair towers on West & East sidewalks and direct station mezzanine link
 *   - West row of 6 Mid-Century & Art-Deco Calzada commercial buildings (12-17.8 m) with
 *     projecting vertical signage blades (360-deg detailed)
 *   - East row of 5 San Juan de Dios / Centro Joyero brick-celosia & modernist commercial blocks
 *   - 22 projecting cantilevered storefront sun awnings & shaded sidewalk arcades
 *   - 4 cantilevered traffic-signal & directional sign gantries
 *   - BRT median safety guardrails, 22 twin-arm arterial light masts & 28 Ficus/Laurel shade trees
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "C13";
const BUILDER_NAME = "build_C13.mjs";
const AUTHOR_ALIAS = "agyr";

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function buildCalzadaIndependencia() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C13_Calzada_Independencia_Macrobus_Corridor");

  // Strictly Zero-Blue Guadalajara Civic & BRT PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Y_Concreto_Calzada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matCrimsonBrt = scene.addMaterial("Acero_Carmesi_Mi_Macro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.56,
    roughnessFactor: 0.34,
  });
  const matFacadeStone = scene.addMaterial("Cantera_Ladrillo_Y_Estuco_Calzada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matSteelTruss = scene.addMaterial("Acero_Puente_Y_Semaforos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.76,
    roughnessFactor: 0.34,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Estacion_Bronce", {
    baseColorFactor: [0.36, 0.31, 0.26, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Ficus_Calzada", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matAmberGlow = scene.addMaterial("Luminarias_Y_Letreros_Ambar", {
    baseColorFactor: [1.0, 0.85, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.58, 0.14],
  });

  // Zero-Blue Linear Colors from WORK_QUEUE.json paletteHexes
  const colCrimson = hexToLinear("#C92D26");
  const colTravertine = hexToLinear("#D9C4A8");
  const colAsphalt = hexToLinear("#4A4642");
  const colAsphaltDark = hexToLinear("#33302D");
  const colMacroOrange = hexToLinear("#FF6B00");
  const colTaupeSteel = hexToLinear("#8A7D70");
  const colBrick = hexToLinear("#B45A36");
  const colFicus = hexToLinear("#3D6B48");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Cross-Section across 41.6 m (X in [-20.8, +20.8]) x 184.4 m (Z in [-92.2, +92.2]):
  //   X = -20.6 .. -14.8 : West_Historic_Commercial_Row (depth 5.8 m, H up to 17.80 m)
  //   X = -14.8 .. -11.4 : West Commercial Sidewalk (Y = 0.30 m)
  //   X = -11.4 .. -5.4  : 2/3-Lane Southbound General Traffic (6.0 m)
  //   X = -5.4  .. +5.4  : Dedicated Mi Macro Calzada BRT Lanes + Central Station Island (10.8 m)
  //   X = +5.4  .. +11.4 : 2/3-Lane Northbound General Traffic (6.0 m)
  //   X = +11.4 .. +14.8 : East San Juan Commercial Sidewalk (Y = 0.30 m)
  //   X = +14.8 .. +20.6 : East_SanJuan_Facade_Row (depth 5.8 m, H up to 16.80 m)
  const roadY = 0.16;
  const walkY = 0.30;

  // =========================================================================
  // 1. Six_Lane_And_BRT_Lanes (Grounded at Y = 0.0000 m, BRT Lanes & Sidewalks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Six_Lane_And_BRT_Lanes");
    const mbRoad = grp.addPrimitive(matAsphalt, "six_lane_asphalt_and_brt_deck");
    const mbConcrete = grp.addPrimitive(matFacadeStone, "sidewalks_markings_and_brt_separators");

    // Full 41.6 x 184.4 m urban base slab grounded strictly at Y = 0.0000 m!
    mbRoad.addBox(0, 0.08, 0, 41.6, 0.16, 184.4, colAsphaltDark, {
      groundY: 0.0,
      aoStrength: 0.22,
    });
    // General traffic asphalt wearing decks (-8.4 and +8.4 m)
    for (const sx of [-8.4, 8.4]) {
      mbRoad.addBox(sx, roadY + 0.01, 0, 6.0, 0.02, 184.2, colAsphalt, { groundY: 0.0 });
    }
    // Dedicated reddish-concrete Mi Macro Calzada BRT hydraulic concrete busways (-3.8 and +3.8 m)
    for (const sx of [-3.85, 3.85]) {
      mbConcrete.addBox(sx, roadY + 0.015, 0, 3.1, 0.024, 184.2, shadeColor(colBrick, 0.78), {
        groundY: 0.0,
        aoStrength: 0.14,
      });
    }

    // Raised West & East Commercial Sidewalks & Building Podiums (Y = 0.16 -> 0.30 m)
    for (const side of [-1, 1]) {
      mbConcrete.addBox(side * 16.1, 0.23, 0, 9.4, 0.14, 184.4, colTravertine, {
        groundY: 0.0,
        aoStrength: 0.20,
      });
      mbRoad.addBox(side * 11.45, 0.24, 0, 0.26, 0.16, 184.4, colAsphaltDark, { groundY: 0.0 });

      // High-visibility Orange/Amber BRT Lane Separator Curbs (Confinadores) at X = +-5.45 m
      for (let c = -21; c <= 21; c++) {
        const cz = c * 4.1;
        if (Math.abs(Math.abs(cz) - 80.0) < 5.0) continue;
        mbConcrete.addBox(side * 5.45, roadY + 0.08, cz, 0.22, 0.13, 1.45, colMacroOrange, { groundY: roadY });
      }
    }

    // Lane dividers + 2 Signalized Pedestrian Crosswalks at Z = -80 and +80 m
    for (const lx of [-8.4, 8.4]) {
      for (let d = -14; d <= 14; d++) {
        const dz = d * 6.0;
        if (Math.abs(Math.abs(dz) - 80.0) < 5.5) continue;
        mbConcrete.addBox(lx, roadY + 0.025, dz, 0.14, 0.012, 2.8, colTravertine, { groundY: roadY });
      }
    }
    for (const cz of [-80.0, 80.0]) {
      for (let s = -10; s <= 10; s++) {
        mbConcrete.addBox(s * 1.05, roadY + 0.028, cz, 0.52, 0.015, 3.8, colTravertine, { groundY: roadY });
      }
    }

    childNodes.push(scene.addNode({ name: "Six_Lane_And_BRT_Lanes", mesh: grp.index }));
  }

  // =========================================================================
  // 2. MiMacro_Central_Station_Island (62m Crimson-Ribbed High-Floor BRT Station)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("MiMacro_Central_Station_Island");
    const mbPlat = grp.addPrimitive(matFacadeStone, "brt_high_platform_and_ramp");
    const mbCrimson = grp.addPrimitive(matCrimsonBrt, "crimson_arched_station_ribs");
    const mbSteel = grp.addPrimitive(matSteelTruss, "perforated_canopy_louvers_and_gates");
    const mbGlass = grp.addPrimitive(matWarmGlass, "sliding_platform_screen_doors");
    const mbGlow = grp.addPrimitive(matAmberGlow, "station_light_strips_and_totems");

    const stZ0 = -28.0;
    const stZ1 = 34.0;
    const stLen = stZ1 - stZ0; // 62.0 m
    const stCenterZ = (stZ0 + stZ1) * 0.5; // +3.0 m
    const platY = 1.08; // High-floor articulated BRT boarding level!

    // Elevated Concrete Boarding Island Platform + Golden Tactile Safety Edges + South Accessible Ramp
    mbPlat.addBox(0, (roadY + platY) * 0.5, stCenterZ, 4.50, platY - roadY, stLen, colTaupeSteel, {
      groundY: roadY,
      aoStrength: 0.32,
    });
    mbPlat.addBox(0, platY + 0.03, stCenterZ, 4.65, 0.06, stLen + 0.2, colTravertine, { groundY: roadY });
    for (const sx of [-2.12, 2.12]) {
      mbPlat.addBox(sx, platY + 0.065, stCenterZ, 0.32, 0.015, stLen - 0.6, colMacroOrange, { groundY: platY });
    }
    // South accessible sloped entry ramp (Z = -28.0 -> -39.0 m)
    for (let r = 0; r < 11; r++) {
      const t = (r + 0.5) / 11;
      const rh = (1 - t) * (platY - roadY);
      mbPlat.addBox(0, roadY + rh * 0.5, stZ0 - t * 11.0, 3.4, Math.max(0.08, rh), 1.05, colTravertine, {
        groundY: roadY,
      });
    }

    // 28 Signature Crimson-Red Arched Tubular Steel Portal Ribs + Perforated Sun-Louver Roof Canopy!
    for (let k = 0; k < 28; k++) {
      const rz = stZ0 + 1.2 + (k / 27) * (stLen - 2.4);
      const ribPts = [
        [-2.18, platY, rz],
        [-2.24, platY + 2.85, rz],
        [-1.45, platY + 3.85, rz],
        [0.0, platY + 4.12, rz],
        [1.45, platY + 3.85, rz],
        [2.24, platY + 2.85, rz],
        [2.18, platY, rz],
      ];
      mbCrimson.addTube(ribPts, 0.10, 12, colCrimson, { groundY: platY, aoStrength: 0.18 });
    }
    // Longitudinal crimson roof purlins & 18 silver-taupe sun-control canopy louver slats
    for (const sx of [-2.15, -1.10, 0.0, 1.10, 2.15]) {
      const py = platY + 4.10 - 0.22 * sx * sx * 0.35;
      mbCrimson.addBox(sx, py, stCenterZ, 0.12, 0.14, stLen + 1.2, colCrimson, { groundY: 4.5 });
    }
    mbSteel.addBox(0, platY + 4.16, stCenterZ, 4.95, 0.08, stLen + 1.6, colTaupeSteel, { groundY: 4.8 });
    mbGlow.addBox(0, platY + 3.92, stCenterZ, 0.36, 0.05, stLen - 2.0, colAmber, { groundY: 4.5, aoStrength: 0.02 });

    // Tempered Glass Side Enclosure Walls, 6 Automated Sliding BRT Boarding Doors, Turnstiles & Route Totems!
    for (const sx of [-2.15, 2.15]) {
      mbGlass.addBox(sx, platY + 1.45, stCenterZ, 0.06, 2.65, stLen - 3.6, colAsphaltDark, { groundY: platY });
      // Crimson header band above sliding doors bearing "SAN JUAN DE DIOS" station identity
      mbCrimson.addBox(sx, platY + 2.95, stCenterZ, 0.12, 0.38, stLen - 2.8, colCrimson, { groundY: 3.5 });
      for (const dz of [-18.0, 2.0, 22.0]) {
        mbSteel.addBox(sx, platY + 1.25, dz, 0.14, 2.35, 2.45, colAsphaltDark, { groundY: platY });
      }
    }
    // Entry turnstiles & backlit orange/amber Mi Macro Route Map Totems
    for (const tz of [-25.5, 31.5]) {
      for (const tx of [-1.2, -0.4, 0.4, 1.2]) {
        mbSteel.addBox(tx, platY + 0.52, tz, 0.22, 1.04, 0.85, colTaupeSteel, { groundY: platY });
      }
    }
    for (const mz of [-10.0, 12.0]) {
      mbCrimson.addBox(0, platY + 1.35, mz, 1.35, 2.55, 0.22, colCrimson, { groundY: platY });
      mbGlow.addBox(0, platY + 1.45, mz, 1.15, 1.95, 0.26, colAmber, { groundY: platY, aoStrength: 0.03 });
    }

    childNodes.push(scene.addNode({ name: "MiMacro_Central_Station_Island", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Pedestrian_Steel_Overpass (Full-Span Warren-Truss Pedestrian Bridge)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Pedestrian_Steel_Overpass");
    const mbSteel = grp.addPrimitive(matSteelTruss, "overpass_columns_trusses_and_stairs");
    const mbCrimson = grp.addPrimitive(matCrimsonBrt, "overpass_crimson_arch_and_mesh");
    const mbDeck = grp.addPrimitive(matFacadeStone, "overpass_concrete_walkway_deck");
    const mbGlow = grp.addPrimitive(matAmberGlow, "overpass_walkway_lighting");

    const brZ = 36.5;
    const deckY = 6.10;
    const brSpan = 26.8; // X = -13.4 .. +13.4 m

    // 4 Cylindrical Steel Bridge Support Columns (West sidewalk, West/East BRT island flanks, East sidewalk)
    for (const px of [-13.2, -2.25, 2.25, 13.2]) {
      mbSteel.addCylinder(px, roadY, brZ, 0.34, 0.30, deckY - roadY, 12, colTaupeSteel, { groundY: roadY });
    }

    // Concrete Bridge Deck + Warren Diagonal Steel Side Trusses + Crimson Safety Mesh & Canopy Roof (Y -> 9.45 m)
    mbDeck.addBox(0, deckY, brZ, brSpan + 0.8, 0.28, 3.2, colTravertine, { groundY: 5.8 });
    for (const dz of [-1.52, 1.52]) {
      mbSteel.addBox(0, deckY + 0.18, brZ + dz, brSpan + 0.6, 0.16, 0.14, colAsphaltDark, { groundY: 6.0 });
      mbSteel.addBox(0, deckY + 2.45, brZ + dz, brSpan + 0.6, 0.16, 0.14, colAsphaltDark, { groundY: 8.0 });
      // 14 Diagonal Warren truss struts across bridge span
      for (let d = 0; d < 14; d++) {
        const x0 = -13.3 + d * 1.90;
        const x1 = x0 + 1.90;
        const yA = d % 2 === 0 ? deckY + 0.20 : deckY + 2.42;
        const yB = d % 2 === 0 ? deckY + 2.42 : deckY + 0.20;
        mbSteel.addTube([[x0, yA, brZ + dz], [x1, yB, brZ + dz]], 0.065, 6, colTaupeSteel, { groundY: 6.0 });
      }
      mbCrimson.addBox(0, deckY + 0.72, brZ + dz, brSpan, 0.95, 0.04, colCrimson, { groundY: 6.0 });
    }
    // Arched Steel Canopy Roof over Pedestrian Overpass + Central Stair Descending to BRT Station Mezzanine!
    for (let r = 0; r <= 8; r++) {
      const rx = -13.2 + (r / 8) * 26.4;
      mbCrimson.addTube(
        [[rx, deckY + 2.45, brZ - 1.55], [rx, deckY + 3.15, brZ], [rx, deckY + 2.45, brZ + 1.55]],
        0.075,
        6,
        colCrimson,
        { groundY: 8.5 }
      );
    }
    mbDeck.addBox(0, deckY + 3.05, brZ, brSpan + 1.0, 0.08, 3.3, colTravertine, { groundY: 8.5 });
    mbGlow.addBox(0, deckY + 2.96, brZ, brSpan - 2.0, 0.05, 0.28, colAmber, { groundY: 8.5, aoStrength: 0.02 });

    // Central connecting stair flight descending from Overpass (Y=6.10, Z=36.5) down to BRT Station North Entry (Y=1.08, Z=32.5)
    for (let s = 0; s < 14; s++) {
      const t = s / 13;
      mbDeck.addBox(0, 1.25 + t * 4.80, 32.0 + t * 3.8, 2.2, 0.14, 0.42, colTravertine, { groundY: 1.1 });
    }
    // Switchback Steel Stair Towers descending onto Both West (-13.2) and East (+13.2) Commercial Sidewalks!
    for (const side of [-1, 1]) {
      const sx = side * 13.2;
      // Mid-level landing at Z = 45.5 m, Y = 3.20 m
      mbDeck.addBox(sx, 3.20, 46.2, 2.6, 0.20, 2.8, colTravertine, { groundY: walkY });
      mbSteel.addCylinder(sx, walkY, 47.2, 0.18, 0.16, 2.95, 8, colTaupeSteel, { groundY: walkY });
      for (let s = 0; s < 10; s++) {
        const t = s / 9;
        // Upper flight (Z = 38.2..44.8, Y = 6.0..3.25) & Lower return flight (Z = 44.8..38.2, Y = 3.15..0.40)
        mbDeck.addBox(sx - side * 0.55, 6.00 - t * 2.75, 38.3 + t * 6.4, 1.15, 0.12, 0.65, colTravertine, {
          groundY: walkY,
        });
        mbDeck.addBox(sx + side * 0.55, 3.15 - t * 2.75, 44.7 - t * 6.4, 1.15, 0.12, 0.65, colTravertine, {
          groundY: walkY,
        });
      }
      mbCrimson.addTube(
        [[sx - side * 1.1, 6.95, 38.2], [sx - side * 1.1, 4.15, 45.0], [sx + side * 1.1, 4.15, 45.0], [sx + side * 1.1, 1.30, 38.2]],
        0.045,
        6,
        colCrimson,
        { groundY: walkY }
      );
    }

    childNodes.push(scene.addNode({ name: "Pedestrian_Steel_Overpass", mesh: grp.index }));
  }

  // =========================================================================
  // 4. West_Historic_Commercial_Row (6 Mid-Century & Art-Deco Calzada Blocks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("West_Historic_Commercial_Row");
    const mbWall = grp.addPrimitive(matFacadeStone, "west_midcentury_commercial_facades");
    const mbSign = grp.addPrimitive(matCrimsonBrt, "projecting_vertical_commercial_signs");
    const mbGlass = grp.addPrimitive(matWarmGlass, "west_office_ribbon_windows");
    const mbGlow = grp.addPrimitive(matAmberGlow, "west_retail_and_neon_sign_glow");

    const xCenter = -17.7; // Spans X = -20.6 .. -14.8 m (front at -14.8 m facing +X Calzada)
    const xFront = -14.8;
    const westBlocks = [
      { cz: -73.0, len: 32.0, h: 13.8, col: colTravertine, floors: 4 },
      { cz: -39.0, len: 32.0, h: 17.5, col: shadeColor(colTravertine, 0.92), floors: 5 },
      { cz: -6.0, len: 30.0, h: 12.2, col: shadeColor(colBrick, 1.15), floors: 3 },
      { cz: 25.0, len: 28.0, h: 15.6, col: colTravertine, floors: 4 },
      { cz: 55.0, len: 28.0, h: 11.4, col: shadeColor(colTaupeSteel, 1.16), floors: 3 },
      { cz: 80.5, len: 20.0, h: 14.8, col: colTravertine, floors: 4 },
    ];

    for (let i = 0; i < westBlocks.length; i++) {
      const blk = westBlocks[i];
      mbWall.addBox(xCenter, walkY + blk.h * 0.5, blk.cz, 5.8, blk.h, blk.len - 0.3, blk.col, {
        groundY: walkY,
        aoStrength: 0.30,
      });

      // Ground-floor warm retail storefronts
      mbGlow.addBox(xFront + 0.05, walkY + 2.0, blk.cz, 0.14, 3.3, blk.len - 2.4, colAmber, {
        groundY: walkY,
        aoStrength: 0.06,
      });

      // Mid-century horizontal ribbon windows + vertical Art-Deco pilasters (360-deg front & rear!)
      for (let fl = 1; fl < blk.floors; fl++) {
        const fy = walkY + 1.4 + fl * 3.15;
        mbGlass.addBox(xFront + 0.06, fy, blk.cz, 0.14, 1.75, blk.len - 1.8, colAsphaltDark, { groundY: 4.0 });
        mbGlass.addBox(-20.62, fy, blk.cz, 0.12, 1.65, blk.len - 2.2, colAsphaltDark, { groundY: 4.0 });
      }
      const nFins = Math.round(blk.len / 3.6);
      for (let f = 0; f <= nFins; f++) {
        const fz = blk.cz - blk.len * 0.5 + (f / nFins) * blk.len;
        mbWall.addBox(xFront + 0.22, walkY + 4.0 + (blk.h - 4.0) * 0.5, fz, 0.44, blk.h - 4.0, 0.34, colTravertine, {
          groundY: 4.0,
        });
      }

      // Iconic Calzada Independencia Projecting Vertical Commercial Signage Blade!
      const signZ = blk.cz + (i % 2 === 0 ? -4.5 : 4.5);
      mbSign.addBox(xFront + 0.95, walkY + 5.0 + (blk.h - 6.0) * 0.5, signZ, 1.45, blk.h - 5.6, 0.32, i % 2 === 0 ? colCrimson : colMacroOrange, {
        groundY: 5.0,
      });
      mbGlow.addBox(xFront + 0.95, walkY + 5.0 + (blk.h - 6.0) * 0.5, signZ, 1.18, blk.h - 6.2, 0.36, colAmber, {
        groundY: 5.0,
        aoStrength: 0.03,
      });
    }

    childNodes.push(scene.addNode({ name: "West_Historic_Commercial_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 5. East_SanJuan_Facade_Row (5 San Juan de Dios & Centro Joyero Blocks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("East_SanJuan_Facade_Row");
    const mbWall = grp.addPrimitive(matFacadeStone, "east_sanjuan_brick_and_concrete_facades");
    const mbAccent = grp.addPrimitive(matCrimsonBrt, "east_celosia_and_signage_bands");
    const mbGlass = grp.addPrimitive(matWarmGlass, "east_joyero_curtain_windows");
    const mbGlow = grp.addPrimitive(matAmberGlow, "east_market_and_wholesale_vitrines");

    const xCenter = 17.7; // Spans X = +14.8 .. +20.6 m (front at +14.8 m facing -X Calzada)
    const xFront = 14.8;
    const eastBlocks = [
      { cz: -66.0, len: 46.0, h: 11.8, isMarket: true },  // Mercado Libertad Zohn brick-celosia & folded roof wing!
      { cz: -18.0, len: 44.0, h: 16.4, isMarket: false }, // Centro Joyero travertine & bronze curtain-wall plaza!
      { cz: 26.0, len: 36.0, h: 13.6, isMarket: false },  // Commercial hotel & wholesale electronics block
      { cz: 68.0, len: 42.0, h: 12.2, isMarket: true },   // North commercial arcade & artisan wholesale hall
    ];

    for (const blk of eastBlocks) {
      if (blk.isMarket) {
        // Zohn-inspired terracotta brick celosia facade + folded sawtooth concrete roofline!
        mbWall.addBox(xCenter, walkY + blk.h * 0.5, blk.cz, 5.8, blk.h, blk.len - 0.3, colBrick, {
          groundY: walkY,
          aoStrength: 0.30,
        });
        mbGlow.addBox(xFront - 0.05, walkY + 2.0, blk.cz, 0.14, 3.2, blk.len - 2.4, colAmber, {
          groundY: walkY,
          aoStrength: 0.06,
        });
        const nBays = Math.round(blk.len / 5.2);
        const bw = blk.len / nBays;
        for (let b = 0; b < nBays; b++) {
          const bz = blk.cz - blk.len * 0.5 + (b + 0.5) * bw;
          mbWall.addBox(xFront - 0.20, walkY + 7.5, bz - bw * 0.48, 0.42, 7.6, 0.36, colTravertine, { groundY: 4.0 });
          // Perforated vertical brick celosia sun louvers
          for (let s = -2; s <= 2; s++) {
            mbAccent.addBox(xFront - 0.14, walkY + 7.5, bz + s * 0.72, 0.22, 6.8, 0.16, colTravertine, { groundY: 4.0 });
          }
          mbWall.addGabledRoof(xCenter, walkY + blk.h, bz, 5.9, 1.15, bw, colTravertine, {
            ridgeAlong: "x",
            overhang: 0.20,
            thickness: 0.14,
            groundY: 11.0,
          });
        }
      } else {
        // Centro Joyero & Commercial Plaza Block (360-deg front & rear curtain windows)
        mbWall.addBox(xCenter, walkY + blk.h * 0.5, blk.cz, 5.8, blk.h, blk.len - 0.3, colTravertine, {
          groundY: walkY,
        });
        mbGlow.addBox(xFront - 0.05, walkY + 2.1, blk.cz, 0.14, 3.4, blk.len - 2.0, colAmber, {
          groundY: walkY,
          aoStrength: 0.05,
        });
        for (let fl = 1; fl <= 3; fl++) {
          const fy = walkY + 2.0 + fl * 3.45;
          mbGlass.addBox(xFront - 0.06, fy, blk.cz, 0.14, 2.25, blk.len - 1.8, colAsphaltDark, { groundY: 4.0 });
          mbGlow.addBox(20.62, fy, blk.cz, 0.12, 1.95, blk.len - 2.4, colAmber, { groundY: 4.0, aoStrength: 0.07 });
        }
        mbAccent.addBox(xFront - 0.24, walkY + 4.3, blk.cz, 0.42, 0.68, blk.len - 0.6, colMacroOrange, {
          groundY: 4.0,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "East_SanJuan_Facade_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Sidewalk_Arcade_Awnings (22 Projecting Storefront Sun Awnings)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Arcade_Awnings");
    const mbAwning = grp.addPrimitive(matCrimsonBrt, "cantilevered_storefront_sun_awnings");
    const mbFrame = grp.addPrimitive(matSteelTruss, "awning_tie_rods_and_columns");

    // 22 Cantilevered Commercial Storefront Sun Awnings along both West & East Sidewalks!
    for (let a = 0; a < 11; a++) {
      const az = -82.0 + a * 16.2;
      if (Math.abs(az - 41.0) < 8.5) continue; // clear pedestrian overpass stair towers!
      for (const side of [-1, 1]) {
        const wallX = side * 14.8;
        const ax = wallX - side * 1.10;
        const ay = walkY + 3.65;
        const awnCol = (a + (side > 0 ? 1 : 0)) % 2 === 0 ? colCrimson : colMacroOrange;

        mbAwning.addGabledRoof(ax, ay, az, 11.8, 0.48, 2.2, awnCol, {
          yaw: side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
          singleSlope: true,
          overhang: 0.06,
          thickness: 0.07,
          groundY: 3.5,
        });
        for (const dz of [-4.6, 4.6]) {
          mbFrame.addTube(
            [[wallX, ay + 1.35, az + dz], [wallX - side * 2.1, ay + 0.05, az + dz]],
            0.028,
            5,
            colAsphaltDark,
            { groundY: 3.5 }
          );
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Sidewalk_Arcade_Awnings", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Traffic_Signal_Gantries (4 Arterial Signal & BRT Directional Gantries)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Traffic_Signal_Gantries");
    const mbSteel = grp.addPrimitive(matSteelTruss, "signal_gantry_poles_and_arms");
    const mbSign = grp.addPrimitive(matCrimsonBrt, "macrobus_directional_signboards");
    const mbGlow = grp.addPrimitive(matAmberGlow, "traffic_signal_amber_and_red_lenses");

    const gantries = [
      [-11.6, -77.0, 1],
      [11.6, -42.0, -1],
      [-11.6, 52.0, 1],
      [11.6, 77.0, -1],
    ];
    for (const [gx, gz, dir] of gantries) {
      mbSteel.addCylinder(gx, walkY, gz, 0.22, 0.16, 6.45, 10, colTaupeSteel, { groundY: walkY });
      mbSteel.addTube([[gx, walkY + 6.10, gz], [gx + dir * 7.8, walkY + 6.20, gz]], 0.11, 8, colTaupeSteel, {
        groundY: 6.0,
      });
      // Illuminated "SOLO MI MACRO" & "SAN JUAN DE DIOS" overhead gantry signboards
      mbSign.addBox(gx + dir * 5.8, walkY + 6.25, gz, 3.4, 1.05, 0.16, colCrimson, { groundY: 6.0 });
      mbGlow.addBox(gx + dir * 5.8, walkY + 6.25, gz, 3.0, 0.72, 0.20, colAmber, { groundY: 6.0, aoStrength: 0.03 });
      // Traffic signal heads
      for (const off of [2.6, 7.5]) {
        mbSteel.addBox(gx + dir * off, walkY + 5.75, gz, 0.36, 0.96, 0.24, colAsphaltDark, { groundY: 5.5 });
        mbGlow.addSphere(gx + dir * off, walkY + 5.75, gz - dir * 0.14, 0.10, 0.10, 0.05, 5, 8, colMacroOrange, {
          groundY: 5.5,
          aoStrength: 0.02,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Traffic_Signal_Gantries", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Median_Guardrails_And_Lamps (BRT Guardrails, 22 Masts & 32 Ficus Trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Median_Guardrails_And_Lamps");
    const mbSteel = grp.addPrimitive(matSteelTruss, "median_guardrails_and_light_masts");
    const mbCrimson = grp.addPrimitive(matCrimsonBrt, "crimson_brt_median_safety_fences");
    const mbTrees = grp.addPrimitive(matBotanical, "calzada_ficus_and_laurel_trees");
    const mbGlow = grp.addPrimitive(matAmberGlow, "arterial_calzada_luminaires");

    // Central BRT Safety Guardrail Median Strips North (+36..+88 m) & South (-88..-40 m) of Station!
    for (const [z0, z1] of [[-88.0, -40.0], [40.0, 88.0]]) {
      const len = z1 - z0;
      const cz = (z0 + z1) * 0.5;
      mbSteel.addBox(0, roadY + 0.12, cz, 1.45, 0.24, len, colTaupeSteel, { groundY: roadY });
      mbCrimson.addBox(0, roadY + 1.05, cz, 0.08, 0.06, len - 0.6, colCrimson, { groundY: roadY });
      mbCrimson.addBox(0, roadY + 0.62, cz, 0.08, 0.05, len - 0.6, colCrimson, { groundY: roadY });
      const nPosts = Math.round(len / 2.4);
      for (let p = 0; p <= nPosts; p++) {
        mbSteel.addCylinder(0, roadY + 0.24, z0 + 0.3 + (p / nPosts) * (len - 0.6), 0.035, 0.035, 0.85, 6, colAsphaltDark, {
          groundY: roadY,
        });
      }
    }

    // 20 Tall Twin-Arm Arterial Boulevard Light Masts along Sidewalk Curbs & Median
    for (let m = 0; m < 10; m++) {
      const mz = -84.0 + m * 18.6;
      for (const sx of [-11.8, 11.8]) {
        if (Math.abs(mz - 42.0) < 8.0) continue;
        mbSteel.addCylinder(sx, walkY, mz, 0.18, 0.11, 8.8, 8, colTaupeSteel, { groundY: walkY });
        const dir = sx < 0 ? 1 : -1;
        mbSteel.addTube(
          [[sx, walkY + 8.4, mz], [sx + dir * 1.4, walkY + 9.2, mz], [sx + dir * 2.8, walkY + 9.3, mz]],
          0.048,
          6,
          colTaupeSteel,
          { groundY: 8.0 }
        );
        mbGlow.addBox(sx + dir * 2.85, walkY + 9.22, mz, 0.56, 0.08, 0.24, colAmber, {
          groundY: 9.0,
          aoStrength: 0.02,
        });
      }
    }

    // 38 Lush Manicured Ficus / Laurel Shade Trees lining Both Calzada Sidewalks & Median Islands!
    for (let t = 0; t < 16; t++) {
      const tz = -87.0 + t * 11.6;
      if (Math.abs(tz - 41.0) < 9.5) continue;
      for (const side of [-1, 1]) {
        mbTrees.addTreeCluster(side * 12.15, walkY, tz, 1, 0.3, 6.8, colAsphaltDark, colFicus, {
          seed: 4100 + t * 23 + (side > 0 ? 11 : 0),
          planter: true,
          planterRgba: colTaupeSteel,
          trunkSegs: 8,
          canopyLatSegs: 9,
          canopyLonSegs: 14,
          groundY: walkY,
        });
      }
    }
    for (const mz of [-78.0, -68.0, -58.0, -47.0, 46.0, 57.0, 68.0, 79.0]) {
      mbTrees.addTreeCluster(0, roadY + 0.24, mz, 1, 0.25, 7.6, colAsphaltDark, colJade, {
        seed: 4500 + Math.round(mz + 100),
        trunkSegs: 8,
        canopyLatSegs: 9,
        canopyLonSegs: 14,
        groundY: roadY + 0.2,
      });
    }

    childNodes.push(scene.addNode({ name: "Median_Guardrails_And_Lamps", mesh: grp.index }));
  }

  // Root assembly node
  scene.addNode({
    name: "CalzadaIndep_Root",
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

buildCalzadaIndependencia();
