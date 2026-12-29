#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I15 - Estacion Mi Macro Calzada Interior y Pasarelas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Mi Macro Calzada Independencia BRT Station, Guadalajara):
 *   - 14 x 8 x 58 m BRT busway & raised central island station grounded strictly at Y = 0.000 m
 *   - High-floor (Y = 1.08 m) terrazzo boarding platform with continuous raised tactile warning tiles,
 *     ergonomic stainless leaning rails, waiting seats & dedicated concrete articulated-bus lanes
 *   - 15 signature Mi Macro crimson-red (#C92D26) arched 3D steel portal ribs, cantilevered eaves,
 *     clerestory roof monitor peaking at Y = 7.92 m, longitudinal purlins & diagonal wind X-braces
 *   - Rhythmic brushed-aluminum sun-shading canopy & upper-wall aerofoil louvre blades
 *   - 12 automated bi-parting tempered-glass BRT sliding boarding door modules (some open for boarding!)
 *   - Ticket agent booth, Mi Movilidad card-reload kiosks & stainless tripod/ADA turnstile farelines
 *   - Dual-flight ADA accessible switchback entry ramps with twin-height tubular stainless handrails
 *   - Backlit 27-stop Mi Macro route strip-maps, next-bus countdown totems & warm linear light troughs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD_ID = "I15";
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

function buildI15() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("I15_Estacion_Mi_Macro_Calzada_Interior");

  // Authentic Guadalajara Mi Macro BRT PBR Materials (Strict Zero-Blue!)
  const matConcreteDeck = scene.addMaterial("Concreto_Carril_Y_Terrazzo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.82,
  });
  const matCrimsonSteel = scene.addMaterial("Acero_Carmesi_MiMacro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.42,
    roughnessFactor: 0.34,
  });
  const matLouvreAlum = scene.addMaterial("Aluminio_Celosias_Y_Techo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.32,
  });
  const matStainless = scene.addMaterial("Acero_Inoxidable_Torniquetes_Pasamanos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.22,
  });
  const matDarkSteel = scene.addMaterial("Acero_Grafito_Herrajes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.64,
    roughnessFactor: 0.44,
  });
  const matTransitOrange = scene.addMaterial("Naranja_Podotactil_SITEUR", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.48,
  });
  const matStationGlass = scene.addMaterial("Cristal_Templado_Puertas_BRT", {
    baseColorFactor: [1, 0.92, 0.78, 0.78],
    metallicFactor: 0.18,
    roughnessFactor: 0.14,
    alphaMode: "BLEND",
  });
  const matWarmGlow = scene.addMaterial("Luminarias_Y_Mapas_Ambar", {
    baseColorFactor: [1, 0.88, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.18],
  });

  // Zero-Blue Linear Palette matching WORK_QUEUE.json paletteHexes
  const cols = {
    crimson: hexToLinear("#C92D26"),
    crimsonDeep: hexToLinear("#961F1A"),
    pearlAlum: hexToLinear("#EAE4DC"),
    terrazzo: hexToLinear("#DFD7CB"),
    darkSteel: hexToLinear("#3A3632"),
    rubberBlack: hexToLinear("#262321"),
    transitOrange: hexToLinear("#FF6B00"),
    concreteBusway: hexToLinear("#7A746E"),
    concreteDark: hexToLinear("#5C5752"),
    stainless: hexToLinear("#D6D1C9"),
    glassWarm: hexToLinear("#5C4A38", 0.78),
    amberGlow: hexToLinear("#FFB74D"),
  };

  const roadY = 0.14;
  const platY = 1.08; // High-floor 0.94 m BRT boarding deck above busway
  const zHallMin = -18.5;
  const zHallMax = 15.5;

  const childNodes = [];

  // =========================================================================
  // PART 1: Raised_Tactile_Platform_Deck (14 x 58 m Busway + High-Floor Island)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Raised_Tactile_Platform_Deck");
    const mbConc = grp.addPrimitive(matConcreteDeck, "brt_busway_and_terrazzo_platform");
    const mbTactile = grp.addPrimitive(matTransitOrange, "tactile_blister_strips_and_dock_marks");
    const mbSteel = grp.addPrimitive(matStainless, "ergonomic_leaning_benches_and_curbs");

    // Full 14.0 x 58.0 m dedicated concrete BRT busway base slab grounded strictly at Y = 0.0000 m
    mbConc.addBox(0, 0.07, 0, 14.0, 0.14, 58.0, cols.concreteBusway, {
      groundY: 0.0,
      aoStrength: 0.24,
    });
    // Tire-track concrete wear lanes + storm drain grates + articulated bus stopping chevrons along X = +/- 5.2 m
    for (const sx of [-1, 1]) {
      for (const trackOff of [-0.95, 0.95]) {
        mbConc.addBox(sx * 5.25 + trackOff, 0.144, 0, 0.65, 0.01, 57.6, cols.concreteDark, {
          groundY: 0.0,
        });
      }
      for (const dz of [-12.0, -4.0, 4.0, 11.5]) {
        mbTactile.addBox(sx * 3.85, 0.146, dz, 0.55, 0.012, 1.55, cols.transitOrange, { groundY: 0.0 });
      }
    }

    // Raised Central Boarding Island Platform (X in [-3.45, +3.45], Z in [-19.5, +16.5], Y = 0.14 -> 1.08 m)
    const pLen = 36.0;
    const pMidZ = -1.5;
    mbConc.addBox(0, 0.61, pMidZ, 6.70, 0.94, pLen, cols.concreteDark, {
      groundY: roadY,
      aoStrength: 0.36,
    });
    // Cantilevered Terrazzo Platform Overhang Nose & Heavy Rubber Bus-Rub Bumper Strips!
    mbConc.addBox(0, platY - 0.07, pMidZ, 7.04, 0.14, pLen + 0.2, cols.terrazzo, {
      groundY: roadY,
      aoStrength: 0.20,
    });
    for (const sx of [-1, 1]) {
      mbSteel.addBox(sx * 3.54, platY - 0.08, pMidZ, 0.08, 0.16, pLen + 0.2, cols.rubberBlack, {
        groundY: roadY,
      });

      // Continuous Raised-Blister Tactile Warning Paving Strip (Loseta Podotactil) + 140 tactile blisters per side!
      mbTactile.addBox(sx * 2.96, platY + 0.008, pMidZ, 0.42, 0.016, pLen - 0.8, cols.transitOrange, {
        groundY: platY,
      });
      for (let tz = -18.5; tz <= 15.5; tz += 0.52) {
        for (const bxOff of [-0.11, 0.11]) {
          mbTactile.addCylinder(
            sx * 2.96 + bxOff,
            platY + 0.016,
            tz,
            0.035,
            0.030,
            0.012,
            6,
            cols.amberGlow,
            { capBottom: false, groundY: platY }
          );
        }
      }
    }

    // Center-island Terrazzo Guide Strip + 6 Ergonomic Stainless Steel Passenger Waiting & Leaning Benches!
    mbTactile.addBox(0, platY + 0.006, pMidZ, 0.28, 0.012, pLen - 2.0, cols.transitOrange, {
      groundY: platY,
    });
    for (const bz of [-11.5, -5.5, 0.5, 6.5]) {
      // 4-seat perforated stainless transit bench + leaning bar
      mbSteel.addTube(
        [
          [-0.75, platY, bz - 1.05],
          [-0.75, platY + 0.46, bz - 1.05],
          [-0.75, platY + 0.46, bz + 1.05],
          [-0.75, platY, bz + 1.05],
        ],
        0.032,
        6,
        cols.stainless,
        { groundY: platY }
      );
      for (let s = 0; s < 4; s++) {
        const sz = bz - 0.82 + s * 0.55;
        mbSteel.addBox(-0.75, platY + 0.48, sz, 0.44, 0.04, 0.46, cols.pearlAlum, { groundY: platY });
        mbSteel.addBox(-0.92, platY + 0.72, sz, 0.05, 0.38, 0.44, cols.crimson, { groundY: platY });
      }
      // Opposite ergonomic ischiatic leaning rail (apoyo isquiatico)
      mbSteel.addTube(
        [
          [0.78, platY, bz - 0.95],
          [0.78, platY + 0.78, bz - 0.95],
          [0.78, platY + 0.78, bz + 0.95],
          [0.78, platY, bz + 0.95],
        ],
        0.042,
        8,
        cols.stainless,
        { groundY: platY }
      );
      mbTactile.addCylinder(0.78, platY + 0.78, bz, 0.075, 0.075, 0.02, 6, cols.transitOrange, {
        groundY: platY,
      });
      mbSteel.addBox(0.78, platY + 0.78, bz, 0.14, 0.12, 1.72, cols.crimson, { groundY: platY });
    }

    childNodes.push(scene.addNode({ name: "Raised_Tactile_Platform_Deck", mesh: grp.index }));
  }

  // =========================================================================
  // PART 2: Crimson_Arched_Steel_Ribs (18 Iconic Crimson Portal Arches & Bracing)
  // =========================================================================
  const archZs = [];
  for (let i = 0; i < 18; i++) {
    archZs.push(-19.2 + (35.7 * i) / 17); // Z from -19.2 to +16.5 m
  }
  {
    const grp = scene.createMeshGroup("Crimson_Arched_Steel_Ribs");
    const mbCrimson = grp.addPrimitive(matCrimsonSteel, "crimson_arched_portal_ribs_and_purlins");
    const mbHardware = grp.addPrimitive(matDarkSteel, "pin_hinge_shoes_and_tension_braces");

    for (let i = 0; i < archZs.length; i++) {
      const az = archZs[i];

      for (const sx of [-1, 1]) {
        mbHardware.addBox(sx * 3.30, platY + 0.14, az, 0.28, 0.28, 0.34, cols.darkSteel, {
          groundY: platY,
        });

        const legPts = [];
        for (let k = 0; k <= 8; k++) {
          const t = k / 8;
          const lx = sx * (3.30 + 0.36 * Math.sin(t * Math.PI * 0.75));
          const ly = platY + 0.22 + t * 4.78;
          legPts.push([lx, ly, az]);
        }
        mbCrimson.addTube(legPts, 0.13, 8, cols.crimson, { groundY: platY, aoStrength: 0.22 });

        mbCrimson.addTube(
          [
            [sx * 3.55, platY + 4.90, az],
            [sx * 4.95, platY + 5.22, az],
            [sx * 6.22, platY + 5.38, az],
          ],
          0.095,
          6,
          cols.crimson,
          { groundY: 5.5 }
        );
        mbCrimson.addTube(
          [
            [sx * 3.52, platY + 3.85, az],
            [sx * 5.25, platY + 5.24, az],
          ],
          0.065,
          5,
          cols.crimsonDeep,
          { groundY: 4.5 }
        );
      }

      // Sweeping Main Arched Crimson Portal Rib + Raised Clerestory Monitor Arch peaking at exact Y = 7.98 m!
      const mainArchPts = [];
      const upperArchPts = [];
      const segs = 16;
      for (let s = 0; s <= segs; s++) {
        const u = -1 + (2 * s) / segs;
        const ax = u * 3.58;
        const ayLow = platY + 4.92 + 1.15 * (1 - u * u);
        const ayHigh = ayLow + 0.62 + 0.12 * (1 - u * u); // top surface 7.89 + 0.09 = 7.98 m!
        mainArchPts.push([ax, ayLow, az]);
        upperArchPts.push([ax * 0.88, ayHigh, az]);
      }

      mbCrimson.addTube(mainArchPts, 0.12, 8, cols.crimson, { groundY: 5.8 });
      mbCrimson.addTube(upperArchPts, 0.09, 6, cols.crimson, { groundY: 6.5 });

      // Full Vierendeel & Warren diagonal web struts across every arch segment!
      for (let s = 1; s < segs; s++) {
        mbCrimson.addTube([mainArchPts[s], upperArchPts[s]], 0.048, 5, cols.crimsonDeep, { groundY: 6.0 });
        mbHardware.addTube([mainArchPts[s], upperArchPts[s + 1]], 0.034, 4, cols.darkSteel, {
          groundY: 6.0,
        });
      }

      // Diagonal steel wind X-bracing cables across alternate bays
      if (i % 2 === 0 && i + 1 < archZs.length) {
        const azNext = archZs[i + 1];
        for (const sx of [-1, 1]) {
          mbHardware.addTube(
            [
              [sx * 3.52, platY + 4.92, az],
              [0, platY + 6.07, azNext],
            ],
            0.030,
            4,
            cols.darkSteel,
            { groundY: 6.0 }
          );
          mbHardware.addTube(
            [
              [sx * 3.52, platY + 4.92, azNext],
              [0, platY + 6.07, az],
            ],
            0.030,
            4,
            cols.darkSteel,
            { groundY: 6.0 }
          );
        }
      }
    }

    const totalRibSpan = archZs[archZs.length - 1] - archZs[0] + 1.2;
    const midRibZ = (archZs[0] + archZs[archZs.length - 1]) * 0.5;
    for (const sx of [-1, 1]) {
      for (const [px, py, rad] of [
        [sx * 6.22, platY + 5.38, 0.075],
        [sx * 4.95, platY + 5.22, 0.065],
        [sx * 3.55, platY + 4.92, 0.085],
        [sx * 2.10, platY + 6.45, 0.065],
      ]) {
        mbCrimson.addTube(
          [
            [px, py, midRibZ - totalRibSpan * 0.5],
            [px, py, midRibZ + totalRibSpan * 0.5],
          ],
          rad,
          6,
          cols.crimson,
          { groundY: 5.5 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Crimson_Arched_Steel_Ribs", mesh: grp.index }));
  }

  // =========================================================================
  // PART 3: Perforated_Canopy_Louvres (Aerofoil Sun-Shading Louvres & Roof Deck)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Perforated_Canopy_Louvres");
    const mbAlum = grp.addPrimitive(matLouvreAlum, "perforated_aerofoil_canopy_louvres");
    const mbBracket = grp.addPrimitive(matDarkSteel, "louvre_support_stringers");

    const zStart = archZs[0] - 0.5;
    const zEnd = archZs[archZs.length - 1] + 0.5;
    const cLen = zEnd - zStart;
    const cMidZ = (zStart + zEnd) * 0.5;

    // Curved Clerestory Standing-Seam Aluminum Main Roof Shell (X in [-3.25, +3.25], Y = 6.7 -> 7.86 m)
    const roofSegs = 14;
    for (let s = 0; s < roofSegs; s++) {
      const u0 = -1 + (2 * s) / roofSegs;
      const u1 = -1 + (2 * (s + 1)) / roofSegs;
      const x0 = u0 * 3.22;
      const x1 = u1 * 3.22;
      const y0 = platY + 5.62 + 1.08 * (1 - u0 * u0);
      const y1 = platY + 5.62 + 1.08 * (1 - u1 * u1);
      mbAlum.addFlatQuad(
        [x0, y0, zEnd],
        [x1, y1, zEnd],
        [x1, y1, zStart],
        [x0, y0, zStart],
        s % 2 === 0 ? cols.pearlAlum : shadeColor(cols.pearlAlum, 0.93),
        { groundY: 6.5, aoStrength: 0.16 }
      );
      mbAlum.addFlatQuad(
        [x0, y0 - 0.05, zStart],
        [x1, y1 - 0.05, zStart],
        [x1, y1 - 0.05, zEnd],
        [x0, y0 - 0.05, zEnd],
        shadeColor(cols.pearlAlum, 0.78),
        { groundY: 6.5, aoStrength: 0.28 }
      );
    }

    // Transverse Perforated Acoustic & Sun-Baffle Louvre Blades suspended inside every ceiling bay!
    for (let i = 0; i < archZs.length - 1; i++) {
      const zA = archZs[i];
      const zB = archZs[i + 1];
      for (let b = 1; b <= 6; b++) {
        const bz = zA + ((zB - zA) * b) / 7;
        mbAlum.addBox(0, platY + 5.75, bz, 5.8, 0.18, 0.035, cols.pearlAlum, {
          groundY: 5.5,
          aoStrength: 0.18,
        });
      }
    }

    // Rhythmic Perforated Aluminum Sun-Shading Louvre Blades along Both Cantilevered Bus Eaves & Upper Clerestory Walls!
    for (const sx of [-1, 1]) {
      for (let b = 0; b < 16; b++) {
        const t = b / 15;
        const lx = sx * (3.66 + t * 2.50);
        const ly = platY + 4.94 + t * 0.42;
        mbAlum.addBox(lx, ly, cMidZ, 0.16, 0.030, cLen, cols.pearlAlum, {
          groundY: 5.5,
          aoStrength: 0.18,
        });
      }

      for (let v = 0; v < 12; v++) {
        const vy = platY + 2.54 + v * 0.20;
        mbAlum.addBox(sx * 3.48, vy, cMidZ, 0.24, 0.032, cLen - 0.4, shadeColor(cols.pearlAlum, 0.94), {
          groundY: 3.5,
          aoStrength: 0.22,
        });
      }
      for (const az of archZs) {
        mbBracket.addBox(sx * 3.46, platY + 3.65, az, 0.06, 2.35, 0.06, cols.darkSteel, { groundY: 3.5 });
      }
    }

    childNodes.push(scene.addNode({ name: "Perforated_Canopy_Louvres", mesh: grp.index }));
  }

  // =========================================================================
  // PART 4: Automated_Sliding_Platform_Doors (12 Bi-Parting BRT Boarding Modules)
  // =========================================================================
  const doorModuleZs = [-14.1, -9.0, -3.9, 1.2, 6.3, 11.4]; // 6 double-door modules per side = 12 total!
  {
    const grp = scene.createMeshGroup("Automated_Sliding_Platform_Doors");
    const mbFrame = grp.addPrimitive(matStainless, "sliding_door_headers_and_posts");
    const mbGlass = grp.addPrimitive(matStationGlass, "tempered_platform_screen_doors");
    const mbDecal = grp.addPrimitive(matTransitOrange, "door_safety_stripes_and_sensors");

    for (const sx of [-1, 1]) {
      const wallX = sx * 3.30;
      const doorH = 2.32;

      // Continuous overhead stainless actuator header beam spanning the entire boarding wall
      mbFrame.addBox(wallX, platY + 2.44, -1.5, 0.22, 0.24, 35.2, cols.stainless, { groundY: platY });

      // Fixed structural tempered-glass curtain wall panels between the 6 automated door openings
      for (let m = 0; m < doorModuleZs.length; m++) {
        const dz = doorModuleZs[m];
        const isOpen = (m + (sx > 0 ? 1 : 0)) % 2 === 0; // Half open in active bus-boarding pose!
        const slideOffset = isOpen ? 0.82 : 0.03;

        // Twin portal frame mullions flanking the 1.90 m wide bi-parting doorway
        for (const postOff of [-1.02, 1.02]) {
          mbFrame.addBox(wallX, platY + doorH * 0.5, dz + postOff, 0.14, doorH, 0.10, cols.stainless, {
            groundY: platY,
          });
        }

        // Bi-parting left & right automated sliding glass door leaves + orange safety waist band
        for (const leafSign of [-1, 1]) {
          const leafZ = dz + leafSign * (0.47 + slideOffset);
          const leafX = wallX - sx * 0.08;
          mbGlass.addBox(leafX, platY + doorH * 0.5, leafZ, 0.045, doorH - 0.08, 0.92, cols.glassWarm, {
            groundY: platY,
          });
          mbFrame.addBox(leafX, platY + doorH - 0.06, leafZ, 0.07, 0.08, 0.94, cols.stainless, {
            groundY: platY,
          });
          mbFrame.addBox(leafX, platY + 0.06, leafZ, 0.07, 0.08, 0.94, cols.stainless, {
            groundY: platY,
          });
          // Mi Macro high-visibility orange safety stripe across glass doors
          mbDecal.addBox(leafX, platY + 1.08, leafZ, 0.055, 0.11, 0.88, cols.transitOrange, {
            groundY: platY,
          });
        }

        // Fixed tempered glass screen panel between door modules
        if (m < doorModuleZs.length - 1) {
          const nextZ = doorModuleZs[m + 1];
          const fixedSpan = nextZ - dz - 2.08;
          const fixedZ = (dz + nextZ) * 0.5;
          mbGlass.addBox(wallX, platY + doorH * 0.5, fixedZ, 0.05, doorH, fixedSpan, cols.glassWarm, {
            groundY: platY,
          });
          mbFrame.addBox(wallX, platY + 1.08, fixedZ, 0.08, 0.07, fixedSpan, cols.stainless, {
            groundY: platY,
          });
        }
      }

      // End glass screen walls tying to North & South turnstile vestibules
      for (const [zA, zB] of [[-18.8, -15.15], [12.45, 16.2]]) {
        mbGlass.addBox(wallX, platY + doorH * 0.5, (zA + zB) * 0.5, 0.05, doorH, zB - zA, cols.glassWarm, {
          groundY: platY,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Automated_Sliding_Platform_Doors", mesh: grp.index }));
  }

  // =========================================================================
  // PART 5: Entry_Turnstiles_And_Booth (Ticket Booth, Mi Movilidad Kiosks & Turnstiles)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Entry_Turnstiles_And_Booth");
    const mbSteel = grp.addPrimitive(matStainless, "stainless_fare_turnstiles_and_gates");
    const mbBooth = grp.addPrimitive(matCrimsonSteel, "ticket_agent_booth_and_kiosk_shells");
    const mbGlass = grp.addPrimitive(matStationGlass, "ticket_booth_windows_and_ada_flaps");
    const mbGlow = grp.addPrimitive(matWarmGlow, "card_validator_domes_and_kiosk_screens");

    // South Primary Fareline (Z = +15.0 m) + North Secondary Fareline (Z = -18.0 m)
    for (const [zFare, dirZ] of [[14.8, 1], [-17.8, -1]]) {
      // 5 Sculpted Brushed-Stainless Fare Turnstile Cabinets forming 4 passenger lanes (incl. wide ADA gate!)
      const pedXs = [-2.55, -1.45, -0.45, 0.55, 1.55];
      for (let t = 0; t < pedXs.length; t++) {
        const tx = pedXs[t];
        // Rounded stainless turnstile cabinet
        mbSteel.addBox(tx, platY + 0.50, zFare, 0.24, 1.00, 1.18, cols.stainless, { groundY: platY });
        mbSteel.addCylinder(tx, platY, zFare + 0.59, 0.12, 0.12, 1.00, 10, cols.stainless, {
          groundY: platY,
        });
        mbSteel.addCylinder(tx, platY, zFare - 0.59, 0.12, 0.12, 1.00, 10, cols.stainless, {
          groundY: platY,
        });
        // Glowing warm-amber Mi Movilidad smart-card tap validator dome on entry nose
        mbGlow.addCylinder(tx, platY + 1.00, zFare + dirZ * 0.45, 0.085, 0.075, 0.04, 10, cols.amberGlow, {
          groundY: platY,
          aoStrength: 0.02,
        });

        // 3-arm stainless tripod rotor bars (lanes 1..3) or wide tempered-glass ADA swing paddle (lane 0)
        if (t === 0) {
          mbGlass.addBox(tx + 0.48, platY + 0.52, zFare, 0.72, 0.76, 0.04, cols.glassWarm, {
            groundY: platY,
          });
        } else if (t < pedXs.length - 1) {
          for (const [ay, azOff] of [[0.76, 0], [0.54, 0.22], [0.54, -0.22]]) {
            mbSteel.addTube(
              [
                [tx + 0.12, platY + 0.72, zFare],
                [tx + 0.62, platY + ay, zFare + azOff],
              ],
              0.020,
              5,
              cols.stainless,
              { groundY: platY }
            );
          }
        }
      }

      // Glazed Crimson & Stainless Station Attendant Booth + 2 Mi Movilidad Card-Reload Vending Machines (+X side)
      const bx = 2.45;
      const bz = zFare + dirZ * 0.4;
      mbBooth.addBox(bx, platY + 0.55, bz, 1.35, 1.10, 1.85, cols.crimson, { groundY: platY });
      mbGlass.addBox(bx, platY + 1.62, bz, 1.30, 1.05, 1.80, cols.glassWarm, { groundY: platY });
      mbBooth.addBox(bx, platY + 2.22, bz, 1.44, 0.16, 1.94, cols.pearlAlum, { groundY: platY });

      // Smart-card vending machine kiosks adjacent to fareline
      for (const kzOff of [1.45, 2.25]) {
        const kz = zFare + dirZ * kzOff;
        if (Math.abs(kz) > 19.3) continue;
        mbBooth.addBox(-2.85, platY + 0.96, kz, 0.56, 1.92, 0.68, cols.crimsonDeep, { groundY: platY });
        mbSteel.addBox(-2.55, platY + 1.15, kz, 0.06, 0.95, 0.54, cols.stainless, { groundY: platY });
        mbGlow.addBox(-2.51, platY + 1.28, kz, 0.03, 0.42, 0.40, cols.amberGlow, {
          groundY: platY,
          aoStrength: 0.02,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Entry_Turnstiles_And_Booth", mesh: grp.index }));
  }

  // =========================================================================
  // PART 6: Accessible_Pedestrian_Ramp (South & North Switchback ADA Ramps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Accessible_Pedestrian_Ramp");
    const mbRamp = grp.addPrimitive(matConcreteDeck, "sloped_accessible_pedestrian_ramps");
    const mbRail = grp.addPrimitive(matStainless, "dual_height_ada_stainless_handrails");
    const mbTact = grp.addPrimitive(matTransitOrange, "ramp_tactile_warning_landings");

    // 1. South Main Dual-Channel Accessible Pedestrian Ramp & Approach Plaza (Z = +16.5 -> +28.6 m, Y = 1.08 -> 0.14 m)
    const zTopS = 16.5;
    const zBotS = 28.4;
    const segsR = 14;
    for (let s = 0; s < segsR; s++) {
      const t0 = s / segsR;
      const t1 = (s + 1) / segsR;
      const z0 = zTopS + t0 * (zBotS - zTopS);
      const z1 = zTopS + t1 * (zBotS - zTopS);
      const y0 = platY - t0 * (platY - roadY);
      const y1 = platY - t1 * (platY - roadY);
      const midY = (y0 + y1) * 0.5;
      mbRamp.addBox(0, (roadY + midY) * 0.5, (z0 + z1) * 0.5, 5.4, midY - roadY + 0.02, (z1 - z0) + 0.03, cols.terrazzo, {
        groundY: roadY,
      });
    }
    // Tactile warning pads at top & street crosswalk landing of South ramp
    mbTact.addBox(0, platY + 0.01, 16.8, 5.0, 0.016, 0.65, cols.transitOrange, { groundY: platY });
    mbTact.addBox(0, roadY + 0.015, 28.5, 5.4, 0.02, 0.80, cols.transitOrange, { groundY: roadY });

    // Twin outer guardrails + central ADA divider handrail (upper 0.92 m & lower wheelchair 0.72 m rails!)
    for (const rx of [-2.60, 0.0, 2.60]) {
      for (const hRail of [0.70, 0.94]) {
        mbRail.addTube(
          [
            [rx, platY + hRail, zTopS - 0.3],
            [rx, platY + hRail, zTopS + 0.2],
            [rx, roadY + hRail, zBotS],
            [rx, roadY + hRail, zBotS + 0.35],
          ],
          0.028,
          6,
          cols.stainless,
          { groundY: roadY }
        );
      }
      for (let p = 0; p <= 12; p++) {
        const t = p / 12;
        const pz = zTopS + t * (zBotS - zTopS);
        const py = platY - t * (platY - roadY);
        mbRail.addCylinder(rx, py - 0.04, pz, 0.025, 0.025, 0.98, 6, cols.stainless, { groundY: roadY });
      }
    }

    // 2. North Secondary Accessible Transfer Ramp & Stepped Approach (Z = -19.5 -> -28.4 m, Y = 1.08 -> 0.14 m)
    const zTopN = -19.5;
    const zBotN = -28.4;
    for (let s = 0; s < 10; s++) {
      const t0 = s / 10;
      const t1 = (s + 1) / 10;
      const z0 = zTopN + t0 * (zBotN - zTopN);
      const z1 = zTopN + t1 * (zBotN - zTopN);
      const y0 = platY - t0 * (platY - roadY);
      const y1 = platY - t1 * (platY - roadY);
      const midY = (y0 + y1) * 0.5;
      mbRamp.addBox(0, (roadY + midY) * 0.5, (z0 + z1) * 0.5, 4.8, midY - roadY + 0.02, Math.abs(z1 - z0) + 0.03, cols.terrazzo, {
        groundY: roadY,
      });
    }
    mbTact.addBox(0, roadY + 0.015, -28.5, 4.8, 0.02, 0.80, cols.transitOrange, { groundY: roadY });
    for (const rx of [-2.30, 2.30]) {
      for (const hRail of [0.70, 0.94]) {
        mbRail.addTube(
          [
            [rx, platY + hRail, zTopN + 0.2],
            [rx, roadY + hRail, zBotN],
            [rx, roadY + hRail, zBotN - 0.35],
          ],
          0.028,
          6,
          cols.stainless,
          { groundY: roadY }
        );
      }
      for (let p = 0; p <= 9; p++) {
        const t = p / 9;
        const pz = zTopN + t * (zBotN - zTopN);
        const py = platY - t * (platY - roadY);
        mbRail.addCylinder(rx, py - 0.04, pz, 0.025, 0.025, 0.98, 6, cols.stainless, { groundY: roadY });
      }
    }

    childNodes.push(scene.addNode({ name: "Accessible_Pedestrian_Ramp", mesh: grp.index }));
  }

  // =========================================================================
  // PART 7: Backlit_Route_Map_Totems (27-Stop Strip Maps & Wayfinding Totems)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Backlit_Route_Map_Totems");
    const mbCase = grp.addPrimitive(matDarkSteel, "route_map_housings_and_totem_frames");
    const mbCrimson = grp.addPrimitive(matCrimsonSteel, "mimacro_crimson_brand_headers");
    const mbGlow = grp.addPrimitive(matWarmGlow, "backlit_route_strip_maps_and_displays");

    // 1. 12 Overhead Backlit Mi Macro Calzada 27-Station Linear Route Strip-Maps above every boarding door!
    for (const sx of [-1, 1]) {
      const mx = sx * 3.16;
      for (const dz of doorModuleZs) {
        mbCase.addBox(mx, platY + 2.76, dz, 0.12, 0.38, 2.05, cols.darkSteel, { groundY: 3.5 });
        mbGlow.addBox(mx - sx * 0.045, platY + 2.76, dz, 0.05, 0.30, 1.95, cols.pearlAlum, {
          groundY: 3.5,
          aoStrength: 0.04,
        });
        // Crimson Mi Macro trunk route bar + 15 glowing station stop dots
        mbCrimson.addBox(mx - sx * 0.072, platY + 2.76, dz, 0.02, 0.035, 1.76, cols.crimson, {
          groundY: 3.5,
        });
        for (let st = 0; st < 15; st++) {
          const sz = dz - 0.84 + (1.68 * st) / 14;
          mbGlow.addCylinder(mx - sx * 0.08, platY + 2.76, sz, 0.018, 0.018, 0.02, 6, cols.amberGlow, {
            groundY: 3.5,
            aoStrength: 0.02,
          });
        }
      }
    }

    // 2. 4 Freestanding Double-Sided Station Totems & 4 Suspended Next-Bus Real-Time LED Countdown Displays!
    for (const tz of [-14.0, -2.5, 8.5, 19.5]) {
      const ty = tz > 16.0 ? roadY + 0.35 : platY;
      const tx = tz > 16.0 ? -2.15 : 0.0;
      mbCase.addBox(tx, ty + 1.32, tz, 0.22, 2.64, 0.78, cols.darkSteel, { groundY: ty });
      mbCrimson.addBox(tx, ty + 2.42, tz, 0.24, 0.42, 0.80, cols.crimson, { groundY: ty });
      mbGlow.addBox(tx, ty + 1.48, tz, 0.24, 1.24, 0.68, cols.amberGlow, {
        groundY: ty,
        aoStrength: 0.02,
      });
    }

    for (const cz of [-10.5, -1.5, 7.5]) {
      for (const sx of [-0.95, 0.95]) {
        mbCase.addCylinder(sx, platY + 4.35, cz, 0.025, 0.025, 0.95, 5, cols.darkSteel, { groundY: 5.0 });
      }
      mbCase.addBox(0, platY + 4.22, cz, 2.25, 0.34, 0.18, cols.darkSteel, { groundY: 5.0 });
      mbGlow.addBox(0, platY + 4.22, cz, 2.12, 0.24, 0.20, cols.amberGlow, {
        groundY: 5.0,
        aoStrength: 0.02,
      });
    }

    childNodes.push(scene.addNode({ name: "Backlit_Route_Map_Totems", mesh: grp.index }));
  }

  // =========================================================================
  // PART 8: Warm_Canopy_Light_Fixtures (Suspended Linear Troughs & Docking LEDs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Canopy_Light_Fixtures");
    const mbHousing = grp.addPrimitive(matLouvreAlum, "suspended_extruded_light_housings");
    const mbGlow = grp.addPrimitive(matWarmGlow, "warm_amber_canopy_and_platform_lights");

    // 1. Twin Continuous Suspended Extruded Aluminum Linear LED Light Troughs (X = +/- 1.85 m, Y = 5.55 m)
    const lLen = 35.6;
    const lMidZ = -1.5;
    for (const sx of [-1.85, 1.85]) {
      mbHousing.addBox(sx, platY + 4.52, lMidZ, 0.24, 0.12, lLen, cols.pearlAlum, { groundY: 5.2 });
      mbGlow.addBox(sx, platY + 4.44, lMidZ, 0.18, 0.06, lLen - 0.2, cols.amberGlow, {
        groundY: 5.2,
        aoStrength: 0.02,
      });
      // Suspension aircraft cables hanging from every crimson arch rib
      for (const az of archZs) {
        mbHousing.addCylinder(sx, platY + 4.58, az, 0.012, 0.012, 1.12, 4, cols.stainless, {
          groundY: 5.2,
        });
      }
    }

    // 2. 28 Transverse Canopy Uplight Spots washing the curved white-aluminum clerestory vault!
    for (const az of archZs) {
      for (const sx of [-2.95, 2.95]) {
        mbHousing.addCylinder(sx, platY + 4.92, az, 0.09, 0.07, 0.14, 8, cols.darkSteel, { groundY: 5.5 });
        mbGlow.addSphere(sx, platY + 5.08, az, 0.08, 0.05, 0.08, 5, 7, cols.amberGlow, {
          groundY: 5.5,
          aoStrength: 0.02,
        });
      }
    }

    // 3. 12 Glowing Amber Platform-Edge Bus-Arrival Warning Beacons & 6 Ramp Approach Light Standards
    for (const sx of [-1, 1]) {
      for (const dz of doorModuleZs) {
        mbGlow.addBox(sx * 3.22, platY + 0.012, dz, 0.10, 0.018, 1.65, cols.amberGlow, {
          groundY: platY,
          aoStrength: 0.02,
        });
      }
    }
    for (const [lx, lz] of [[-2.75, 21.5], [2.75, 21.5], [-2.75, 27.5], [2.75, 27.5], [-2.45, -25.5], [2.45, -25.5]]) {
      mbHousing.addCylinder(lx, roadY, lz, 0.08, 0.06, 4.10, 8, cols.darkSteel, { groundY: roadY });
      mbGlow.addCylinder(lx, roadY + 4.10, lz, 0.14, 0.14, 0.28, 8, cols.amberGlow, {
        groundY: 4.0,
        aoStrength: 0.02,
      });
    }

    childNodes.push(scene.addNode({ name: "Warm_Canopy_Light_Fixtures", mesh: grp.index }));
  }

  // Root node tying all 8 child groups together (9 total requiredParts)
  scene.addNode({
    name: "MiMacroInterior_Root",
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
    builderScript: "build_I15.mjs",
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

buildI15();
