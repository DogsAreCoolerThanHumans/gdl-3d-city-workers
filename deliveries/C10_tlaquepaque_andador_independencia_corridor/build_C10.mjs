#!/usr/bin/env node
/**
 * Wave-3 Corridor Shard Builder: C10 - Tlaquepaque Andador Independencia Corredor Artesanal Completo
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Cultural & architectural fidelity (Andador Independencia, San Pedro Tlaquepaque, Jalisco,
 * 29.6 x 14.55 x 179.6 m, grounded strictly at Y = 0.0000 m):
 *   - Porphyry cobblestone & golden-cantera pedestrian promenade (Y = 0.0000 m) with 3 radial
 *     sun-medallion plaza nodes, raised cantera sidewalks, and 16 carved stone benches
 *   - North row of 7 vividly painted colonial artisan blown-glass & ceramic galleries (360-deg)
 *   - South row of 6 grand restored 18th/19th-century Tlaquepaque casonas, courtyard portales,
 *     corner mirador turret, and outdoor restaurant umbrella tables
 *   - Pitched terracotta barrel-tile roofs & projecting colonial cedar-rafter eaves across all 13 buildings
 *   - Overhead Tlaquepaque festival canopy of 32 catenary garlands with 256 warm papel picado banners
 *   - 7 cast-bronze folk-art & surrealist sculpture plinth nodes + central carved cantera fountain
 *   - 32 oversized Tlaquepaque burnished-clay & jade-Talavera ollas/planters + 18 promenade shade trees
 *   - 36 forged wrought-iron wall-bracket faroles + 14 central colonial lamp posts in warm amber
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "C10";
const BUILDER_NAME = "build_C10.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function buildTlaquepaqueCorridor() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C10_Tlaquepaque_Andador_Independencia_Corridor");

  // Strictly Zero-Blue Tlaquepaque Colonial & Artisan PBR Materials
  const matPorphyryStone = scene.addMaterial("Porfido_Y_Cantera_Andador", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matColonialStucco = scene.addMaterial("Estuco_Colonial_Tlaquepaque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
    doubleSided: true,
  });
  const matTerracottaClay = scene.addMaterial("Teja_Y_Barro_Brunido_Tlaquepaque", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.56,
  });
  const matBronzeSculpture = scene.addMaterial("Bronce_Esculturas_Andador", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.28,
  });
  const matWroughtIron = scene.addMaterial("Hierro_Forjado_Y_Parota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.62,
    roughnessFactor: 0.42,
  });
  const matTalaveraBotanical = scene.addMaterial("Talavera_Jade_Y_Follaje", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.64,
    doubleSided: true,
  });
  const matAmberGlow = scene.addMaterial("Faroles_Y_Galerias_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.60, 0.15],
  });

  // Zero-Blue Linear Colors from WORK_QUEUE.json paletteHexes
  const colCoralTerra = hexToLinear("#C95734");
  const colOchreGold = hexToLinear("#E6B655");
  const colBurntSienna = hexToLinear("#D96B27");
  const colIvoryCream = hexToLinear("#F2E6D4");
  const colJade = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3D6B48");
  const colCedarBronze = hexToLinear("#4A3628");
  const colBronzePatina = hexToLinear("#8C6238");
  const colPorphyry = hexToLinear("#5C493E");
  const colCantera = hexToLinear("#C8A47E");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Cross-section across 29.6 m (X in [-14.8, +14.8]) x 179.6 m (Z in [-89.8, +89.8]):
  //   X = -14.7 .. -6.7 : North_Artisan_Gallery_Row (depth 8.0 m)
  //   X = -6.7  .. +6.7 : Porphyry_Cobble_Promenade (13.4 m pedestrian mall!)
  //   X = +6.7  .. +14.7: South_Colonial_Mansion_Row (depth 8.0 m)
  const cobbleY = 0.18;
  const walkY = 0.28;

  const northBlocks = [
    { cz: -75.0, len: 26.0, h: 9.6, col: colCoralTerra, bays: 4 },
    { cz: -49.5, len: 24.0, h: 11.4, col: colOchreGold, bays: 4 },
    { cz: -25.0, len: 24.0, h: 8.8, col: colIvoryCream, bays: 4 },
    { cz: 0.0, len: 25.0, h: 12.6, col: colBurntSienna, bays: 5 },
    { cz: 25.5, len: 25.0, h: 9.8, col: colOchreGold, bays: 4 },
    { cz: 51.0, len: 25.0, h: 11.8, col: colCoralTerra, bays: 4 },
    { cz: 76.0, len: 24.0, h: 9.4, col: colIvoryCream, bays: 4 },
  ];

  const southBlocks = [
    { cz: -73.0, len: 30.0, h: 10.6, col: colOchreGold, bays: 5, arcade: true },
    { cz: -42.5, len: 30.0, h: 12.2, col: colIvoryCream, bays: 5, arcade: false },
    { cz: -12.0, len: 30.0, h: 9.8, col: colCoralTerra, bays: 5, arcade: true },
    { cz: 18.5, len: 30.0, h: 13.0, col: colOchreGold, bays: 5, arcade: false },
    { cz: 49.0, len: 30.0, h: 10.2, col: colBurntSienna, bays: 5, arcade: true },
    { cz: 76.5, len: 24.0, h: 11.6, col: colIvoryCream, bays: 4, arcade: false },
  ];

  // =========================================================================
  // 1. Porphyry_Cobble_Promenade (Grounded at Y = 0.0000 m, Medallions, Benches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Porphyry_Cobble_Promenade");
    const mbPorphyry = grp.addPrimitive(matPorphyryStone, "porphyry_cobble_deck_and_benches");
    const mbInlay = grp.addPrimitive(matColonialStucco, "cantera_sun_medallions_and_bands");

    // Full 29.6 x 179.6 m grounded stone plinth resting strictly at Y = 0.0000 m!
    mbPorphyry.addBox(0, 0.09, 0, 29.6, 0.18, 179.6, colPorphyry, {
      groundY: 0.0,
      aoStrength: 0.24,
    });

    // Raised Cantera Building Apron & Promenade Sidewalks (X = +-5.3..+-14.8 m, Y = 0.18 -> 0.28 m)
    for (const side of [-1, 1]) {
      mbPorphyry.addBox(side * 10.05, 0.23, 0, 9.5, 0.10, 179.6, colCantera, {
        groundY: 0.0,
        aoStrength: 0.20,
      });
    }

    // Transverse golden-cantera cobblestone grid ribs & 3 Radial Sun-Medallion Nodes (-56, 0, +56 m)
    for (let g = -14; g <= 14; g++) {
      mbInlay.addBox(0, cobbleY + 0.012, g * 6.0, 10.5, 0.02, 0.36, colCantera, { groundY: cobbleY });
    }
    for (const mz of [-56.0, 0.0, 56.0]) {
      mbInlay.addRing(0, cobbleY, mz, 3.2, 4.2, 0.03, 24, colOchreGold, { groundY: cobbleY });
      mbInlay.addCylinder(0, cobbleY, mz, 2.2, 2.2, 0.032, 20, colCantera, { groundY: cobbleY });
    }

    // 16 Carved Cantera & Wrought-Iron Promenade Benches flanking the Sculpture Axis
    for (let b = 0; b < 8; b++) {
      const bz = -77.0 + b * 22.0;
      for (const sx of [-3.4, 3.4]) {
        mbPorphyry.addBox(sx, cobbleY + 0.46, bz, 0.58, 0.10, 2.15, colCantera, { groundY: cobbleY });
        for (const dz of [-0.78, 0.78]) {
          mbPorphyry.addBox(sx, cobbleY + 0.23, bz + dz, 0.52, 0.42, 0.22, shadeColor(colCantera, 0.86), {
            groundY: cobbleY,
          });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Porphyry_Cobble_Promenade", mesh: grp.index }));
  }

  // =========================================================================
  // 2. North_Artisan_Gallery_Row (7 Blown-Glass & Ceramic Gallery Mansions)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Artisan_Gallery_Row");
    const mbStucco = grp.addPrimitive(matColonialStucco, "north_gallery_painted_facades");
    const mbCantera = grp.addPrimitive(matPorphyryStone, "north_cantera_portals_and_frames");
    const mbWoodIron = grp.addPrimitive(matWroughtIron, "north_parota_doors_and_balconies");
    const mbGlow = grp.addPrimitive(matAmberGlow, "north_blown_glass_gallery_vitrines");

    const xCenter = -10.7; // Spans X = -14.7 .. -6.7 m (front at X = -6.7 m facing +X promenade)
    const xFront = -6.7;

    for (const blk of northBlocks) {
      mbStucco.addBox(xCenter, walkY + blk.h * 0.5, blk.cz, 8.0, blk.h, blk.len - 0.15, blk.col, {
        groundY: walkY,
        aoStrength: 0.30,
      });
      // Colonial dark basalt/cantera base dado (guardapolvo)
      mbCantera.addBox(xFront + 0.04, walkY + 0.55, blk.cz, 0.12, 1.10, blk.len - 0.1, colCantera, { groundY: walkY });

      const bw = blk.len / blk.bays;
      for (let b = 0; b < blk.bays; b++) {
        const bz = blk.cz - blk.len * 0.5 + (b + 0.5) * bw;

        // Ground-floor arched artisan gallery portals & blown-glass display vitrines!
        mbCantera.addArch(xFront + 0.14, walkY, bz, 2.35, 3.85, 0.36, 0.36, 12, colCantera, {
          yaw: Math.PI * 0.5,
          spandrel: false,
          keystone: true,
          groundY: walkY,
        });
        if (b === Math.floor(blk.bays * 0.5)) {
          // Open studded parota double doors framing warm interior courtyard!
          mbGlow.addBox(xFront + 0.04, walkY + 1.85, bz, 0.14, 3.4, 1.65, colAmber, { groundY: walkY, aoStrength: 0.05 });
          for (const leaf of [-0.92, 0.92]) {
            mbWoodIron.addBox(xFront + 0.24, walkY + 1.75, bz + leaf, 0.42, 3.3, 0.10, colCedarBronze, { groundY: walkY });
          }
        } else {
          mbGlow.addBox(xFront + 0.04, walkY + 2.05, bz, 0.14, 2.55, 1.62, colAmber, { groundY: walkY, aoStrength: 0.05 });
          mbWoodIron.addBox(xFront + 0.20, walkY + 2.05, bz, 0.28, 2.50, 0.06, colCedarBronze, { groundY: walkY });
        }

        // Upper-story tall colonial French windows & wrought-iron Juliette balconies (+ 360-deg rear windows!)
        if (blk.h > 9.0) {
          const wy = walkY + 6.45;
          mbCantera.addBox(xFront + 0.10, wy, bz, 0.24, 2.55, 1.58, colCantera, { groundY: 5.0 });
          mbGlow.addBox(xFront + 0.14, wy, bz, 0.18, 2.15, 1.22, colAmber, { groundY: 5.0, aoStrength: 0.06 });
          mbWoodIron.addBox(xFront + 0.34, wy - 1.22, bz, 0.48, 0.08, 1.85, colCedarBronze, { groundY: 5.0 });
          mbWoodIron.addBox(xFront + 0.54, wy - 0.32, bz, 0.05, 0.05, 1.80, colCedarBronze, { groundY: 5.0 });
          for (let p = -3; p <= 3; p++) {
            mbWoodIron.addCylinder(xFront + 0.54, wy - 1.18, bz + p * 0.25, 0.018, 0.018, 0.86, 5, colCedarBronze, {
              groundY: 5.0,
            });
          }
        }
        // 360-degree outer/rear facade colonial window surrounds (X = -14.72 m)
        mbCantera.addBox(-14.72, walkY + 5.6, bz, 0.16, 2.15, 1.42, colCantera, { groundY: 4.0 });
        mbGlow.addBox(-14.76, walkY + 5.6, bz, 0.10, 1.75, 1.08, colAmber, { groundY: 4.0, aoStrength: 0.08 });
      }
    }

    childNodes.push(scene.addNode({ name: "North_Artisan_Gallery_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 3. South_Colonial_Mansion_Row (6 Grand Casonas, Portales & Dining Tables)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Colonial_Mansion_Row");
    const mbStucco = grp.addPrimitive(matColonialStucco, "south_casona_painted_facades");
    const mbCantera = grp.addPrimitive(matPorphyryStone, "south_portales_arcades_and_quoins");
    const mbIron = grp.addPrimitive(matWroughtIron, "south_balconies_and_dining_chairs");
    const mbGlow = grp.addPrimitive(matAmberGlow, "south_casona_restaurant_glow");

    const xCenter = 10.7; // Spans X = +6.7 .. +14.7 m (front at X = +6.7 m facing -X promenade)
    const xFront = 6.7;

    for (const blk of southBlocks) {
      if (blk.arcade) {
        // Shaded ground-floor Casona Restaurant Portales Arcade + full-depth upper story!
        mbStucco.addBox(xCenter + 1.05, walkY + 2.25, blk.cz, 5.9, 4.5, blk.len - 0.3, blk.col, {
          groundY: walkY,
          aoStrength: 0.36,
        });
        mbStucco.addBox(xCenter, walkY + 4.5 + (blk.h - 4.5) * 0.5, blk.cz, 8.0, blk.h - 4.5, blk.len - 0.15, blk.col, {
          groundY: walkY,
          aoStrength: 0.28,
        });
        mbCantera.addArcadeRow(xFront + 0.34, walkY, blk.cz, blk.bays, blk.len / blk.bays, 4.5, 0.65, 0.55, colCantera, {
          yaw: -Math.PI * 0.5,
          segs: 12,
          plinthHeight: 0.38,
          corniceHeight: 0.48,
          keystone: true,
          groundY: walkY,
        });
      } else {
        mbStucco.addBox(xCenter, walkY + blk.h * 0.5, blk.cz, 8.0, blk.h, blk.len - 0.15, blk.col, {
          groundY: walkY,
          aoStrength: 0.30,
        });
      }

      const bw = blk.len / blk.bays;
      for (let b = 0; b < blk.bays; b++) {
        const bz = blk.cz - blk.len * 0.5 + (b + 0.5) * bw;
        const groundWallX = blk.arcade ? xFront + 2.10 : xFront;

        if (!blk.arcade && b === 2) {
          // Monumental carved cantera Casona Carriage Portal (Porton Senorial)
          mbCantera.addArch(xFront - 0.14, walkY, bz, 3.1, 4.3, 0.46, 0.45, 14, colCantera, {
            yaw: -Math.PI * 0.5,
            spandrel: true,
            keystone: true,
            groundY: walkY,
          });
          mbIron.addBox(xFront - 0.04, walkY + 1.95, bz, 0.18, 3.8, 2.2, colCedarBronze, { groundY: walkY });
        } else {
          mbGlow.addBox(groundWallX - 0.05, walkY + 2.05, bz, 0.14, 2.65, 1.68, colAmber, {
            groundY: walkY,
            aoStrength: 0.05,
          });
        }

        // Upper-story Casona windows + wrought-iron balconies + 360-deg outer windows
        const wy = walkY + 6.8;
        mbCantera.addBox(xFront - 0.10, wy, bz, 0.24, 2.65, 1.62, colCantera, { groundY: 5.0 });
        mbGlow.addBox(xFront - 0.14, wy, bz, 0.18, 2.20, 1.25, colAmber, { groundY: 5.0, aoStrength: 0.06 });
        mbIron.addBox(xFront - 0.34, wy - 1.28, bz, 0.48, 0.08, 1.88, colCedarBronze, { groundY: 5.0 });
        mbIron.addBox(xFront - 0.54, wy - 0.36, bz, 0.05, 0.05, 1.82, colCedarBronze, { groundY: 5.0 });
        for (let p = -3; p <= 3; p++) {
          mbIron.addCylinder(xFront - 0.54, wy - 1.24, bz + p * 0.25, 0.018, 0.018, 0.88, 5, colCedarBronze, {
            groundY: 5.0,
          });
        }

        mbCantera.addBox(14.72, walkY + 5.8, bz, 0.16, 2.15, 1.42, colCantera, { groundY: 4.0 });
        mbGlow.addBox(14.76, walkY + 5.8, bz, 0.10, 1.75, 1.08, colAmber, { groundY: 4.0, aoStrength: 0.08 });
      }
    }

    // Octagonal Colonial Corner Mirador Cupola crowning the Flagship Central Casona (X=+8.4, Z=+4.2, Y -> 14.55 m!)
    mbStucco.addCylinder(8.4, walkY + 13.0, 4.2, 1.85, 1.85, 1.15, 8, colOchreGold, { groundY: 12.0 });
    mbCantera.addLathe(8.4, walkY + 14.15, 4.2, [[1.95, 0], [1.15, 0.32], [0.0, 0.42]], 8, colCoralTerra, {
      groundY: 13.0,
    });

    // 10 Outdoor Restaurant Umbrella Bistro Tables along the South Promenade Sidewalk (X = +5.35 m)
    for (let t = 0; t < 10; t++) {
      const tz = -78.0 + t * 17.2;
      if (Math.abs(tz) < 6.0) continue;
      const tx = 5.35;
      mbIron.addCylinder(tx, cobbleY, tz, 0.22, 0.06, 0.74, 8, colCedarBronze, { groundY: cobbleY });
      mbCantera.addCylinder(tx, cobbleY + 0.74, tz, 0.56, 0.56, 0.05, 10, colIvoryCream, { groundY: cobbleY });
      mbIron.addCylinder(tx, cobbleY + 0.79, tz, 0.032, 0.032, 1.60, 6, colCedarBronze, { groundY: cobbleY });
      mbStucco.addLathe(tx, cobbleY + 2.15, tz, [[1.18, 0], [0.62, 0.24], [0, 0.42]], 8, t % 2 === 0 ? colCoralTerra : colIvoryCream, {
        groundY: cobbleY,
      });
    }

    childNodes.push(scene.addNode({ name: "South_Colonial_Mansion_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Terracotta_Barrel_Tile_Eaves (13 Pitched Barrel-Tile Roofs & Rafters!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_Barrel_Tile_Eaves");
    const mbTile = grp.addPrimitive(matTerracottaClay, "terracotta_barrel_tile_roofs");
    const mbRafter = grp.addPrimitive(matWroughtIron, "cedar_corbel_eave_rafter_tails");

    const addColonialTiledRoofAndEave = (xCenter, frontX, dirToProm, topY, cz, len) => {
      // Wrapped stone cornice + Pitched Jalisco Terracotta Barrel-Tile Roof!
      mbTile.addPitchedTileRoof(xCenter, topY, cz, 7.4, 1.35, len - 0.3, colCoralTerra, {
        overhang: 0.22,
        tilePitch: 0.48,
        maxCourses: 24,
        groundY: topY - 1.0,
      });

      // Projecting Lower Promenade Eave Visor (Tejaban Colonial) with Exposed Cedar Rafter Tails!
      const eaveY = walkY + 4.45;
      mbTile.addGabledRoof(frontX + dirToProm * 0.55, eaveY, cz, len - 0.25, 0.36, 1.15, shadeColor(colCoralTerra, 0.92), {
        yaw: dirToProm > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        singleSlope: true,
        overhang: 0.08,
        thickness: 0.08,
        groundY: 4.0,
      });
      const nRafters = Math.round(len / 1.45);
      for (let r = 0; r < nRafters; r++) {
        const rz = cz - len * 0.5 + (r + 0.5) * (len / nRafters);
        mbRafter.addBox(frontX + dirToProm * 0.52, eaveY - 0.08, rz, 1.05, 0.11, 0.10, colCedarBronze, {
          groundY: 4.0,
        });
      }
    };

    for (const blk of northBlocks) {
      addColonialTiledRoofAndEave(-10.7, -6.7, 1, walkY + blk.h, blk.cz, blk.len);
    }
    for (const blk of southBlocks) {
      addColonialTiledRoofAndEave(10.7, 6.7, -1, walkY + blk.h, blk.cz, blk.len);
    }

    childNodes.push(scene.addNode({ name: "Terracotta_Barrel_Tile_Eaves", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Papel_Picado_Festival_Canopy (34 Overhead Garlands & 272 Cut Banners!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Papel_Picado_Festival_Canopy");
    const mbCable = grp.addPrimitive(matWroughtIron, "festival_catenary_cables");
    const mbPapel = grp.addPrimitive(matColonialStucco, "warm_papel_picado_banners");
    const mbJadePapel = grp.addPrimitive(matTalaveraBotanical, "jade_papel_picado_accents");

    const bannerPalette = [colCoralTerra, colOchreGold, colBurntSienna, colIvoryCream];

    // 34 Criss-Crossing Overhead Catenary Festival Garlands spanning from North (-6.7) to South (+6.7)!
    for (let g = 0; g < 34; g++) {
      const zNorth = -82.0 + g * 4.95;
      const zSouth = zNorth + (g % 2 === 0 ? 3.2 : -3.2);
      const pts = [];
      const nSteps = 10;

      for (let i = 0; i <= nSteps; i++) {
        const t = i / nSteps;
        const px = -6.65 + t * 13.30;
        const pz = zNorth + (zSouth - zNorth) * t;
        const py = 7.45 - 1.05 * Math.sin(t * Math.PI);
        pts.push([px, py, pz]);

        if (i > 0 && i < nSteps) {
          const isJade = (g + i) % 5 === 0;
          const builder = isJade ? mbJadePapel : mbPapel;
          const col = isJade ? colJade : bannerPalette[(g + i) % bannerPalette.length];
          builder.addBox(px, py - 0.24, pz, 0.42, 0.46, 0.025, col, {
            yaw: Math.atan2(zSouth - zNorth, 13.3),
            groundY: 6.0,
            aoStrength: 0.08,
          });
        }
      }
      mbCable.addTube(pts, 0.018, 5, colCedarBronze, { groundY: 6.0 });
    }

    childNodes.push(scene.addNode({ name: "Papel_Picado_Festival_Canopy", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Bronze_Art_Sculpture_Nodes (6 Folk-Art Bronze Statues & Central Fountain)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Bronze_Art_Sculpture_Nodes");
    const mbPlinth = grp.addPrimitive(matPorphyryStone, "sculpture_and_fountain_cantera_plinths");
    const mbBronze = grp.addPrimitive(matBronzeSculpture, "tlaquepaque_surrealist_bronze_statues");
    const mbWater = grp.addPrimitive(matTalaveraBotanical, "central_fountain_jade_water");

    // Central Carved Cantera & Talavera Fountain at Promenade Heart (0, cobbleY, 0)
    mbPlinth.addLathe(
      0,
      cobbleY,
      0,
      [
        [2.45, 0.00],
        [2.45, 0.18],
        [2.10, 0.20],
        [2.05, 0.78],
        [2.20, 0.90],
        [1.82, 0.90],
        [1.82, 0.52],
        [0.42, 0.52],
        [0.32, 1.35],
        [1.02, 1.55],
        [1.08, 1.66],
        [0.22, 1.64],
        [0.16, 2.25],
        [0.00, 2.42],
      ],
      12,
      colCantera,
      { groundY: cobbleY, aoStrength: 0.26 }
    );
    mbWater.addCylinder(0, cobbleY + 0.54, 0, 1.80, 1.80, 0.24, 14, colJade, { groundY: cobbleY });

    // 6 Whimsical Cast-Bronze Tlaquepaque Surrealist & Folk-Art Sculptures along the Center Walk!
    const statueZList = [-72.0, -48.0, -24.0, 24.0, 48.0, 72.0];
    for (let s = 0; s < statueZList.length; s++) {
      const sz = statueZList[s];
      mbPlinth.addBox(0, cobbleY + 0.42, sz, 1.25, 0.84, 1.25, colCantera, { groundY: cobbleY });
      mbPlinth.addBox(0, cobbleY + 0.88, sz, 1.38, 0.08, 1.38, shadeColor(colCantera, 1.08), { groundY: cobbleY });
      const sy = cobbleY + 0.92;

      if (s % 2 === 0) {
        // Surrealist Tripod Sun-Mask Figure (homage to Tlaquepaque's famous bronze walkway!)
        for (let leg = 0; leg < 3; leg++) {
          const a = (TAU * leg) / 3 + s;
          mbBronze.addTube(
            [[0.36 * Math.cos(a), sy, sz + 0.36 * Math.sin(a)], [0.06 * Math.cos(a), sy + 1.55, sz + 0.06 * Math.sin(a)]],
            0.055,
            7,
            colBronzePatina,
            { groundY: sy }
          );
        }
        mbBronze.addSphere(0, sy + 1.95, sz, 0.48, 0.48, 0.18, 8, 12, colBronzePatina, { groundY: sy });
        mbBronze.addRing(0, sy + 1.95, sz, 0.48, 0.66, 0.08, 14, colOchreGold, { groundY: sy });
      } else {
        // Beloved Folk-Art Rodo-Padilla-inspired Round Bronze Mariachi/Artisan Musician Figure!
        mbBronze.addLathe(
          0,
          sy,
          sz,
          [
            [0.26, 0.00],
            [0.44, 0.45],
            [0.46, 0.82],
            [0.26, 1.15],
            [0.24, 1.38],
            [0.48, 1.48],
            [0.20, 1.56],
            [0.14, 1.78],
            [0.00, 1.82],
          ],
          14,
          colBronzePatina,
          { groundY: sy }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Bronze_Art_Sculpture_Nodes", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Talavera_Clay_Planters (32 Giant Clay Ollas & 18 Promenade Shade Trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Talavera_Clay_Planters");
    const mbClay = grp.addPrimitive(matTerracottaClay, "oversized_burnished_clay_ollas");
    const mbTrees = grp.addPrimitive(matTalaveraBotanical, "talavera_rims_and_promenade_trees");

    // 32 Oversized Handcrafted Tlaquepaque Burnished-Clay Ollas & Jade-Talavera Garden Urns!
    for (let p = 0; p < 16; p++) {
      const pz = -82.5 + p * 11.0;
      for (const sx of [-5.85, 5.85]) {
        mbClay.addLathe(
          sx,
          walkY,
          pz,
          [
            [0.34, 0.00],
            [0.58, 0.36],
            [0.62, 0.68],
            [0.42, 0.96],
            [0.50, 1.08],
            [0.38, 1.08],
            [0.00, 0.90],
          ],
          12,
          p % 2 === 0 ? colCoralTerra : colBurntSienna,
          { groundY: walkY, aoStrength: 0.26 }
        );
        mbTrees.addRing(sx, walkY + 0.68, pz, 0.58, 0.64, 0.14, 12, colJade, { groundY: walkY });
        mbTrees.addSphere(sx, walkY + 1.24, pz, 0.55, 0.42, 0.55, 5, 8, colFoliage, { groundY: walkY });
      }
    }

    // 18 Lush Manicured Ficus / Laurel Shade Trees in Octagonal Clay-and-Talavera Planters along Promenade!
    for (let t = 0; t < 9; t++) {
      const tz = -78.0 + t * 19.5;
      if (Math.abs(tz) < 5.0) continue;
      for (const side of [-1, 1]) {
        if ((t + (side > 0 ? 1 : 0)) % 2 !== 0 && t !== 0 && t !== 8) continue;
        const tx = side * 3.55;
        mbTrees.addTreeCluster(tx, cobbleY, tz, 1, 0.3, 6.2, colCedarBronze, colFoliage, {
          seed: 3100 + t * 23 + (side > 0 ? 9 : 0),
          planter: true,
          planterRgba: colCoralTerra,
          trunkSegs: 8,
          canopyLatSegs: 8,
          canopyLonSegs: 12,
          groundY: cobbleY,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Talavera_Clay_Planters", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Wrought_Iron_Wall_Lanterns (36 Wall Faroles & 14 Central Lamp Posts)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wrought_Iron_Wall_Lanterns");
    const mbIron = grp.addPrimitive(matWroughtIron, "forged_wall_brackets_and_lamp_posts");
    const mbGlow = grp.addPrimitive(matAmberGlow, "warm_amber_farol_lanterns");

    // 36 Forged Colonial Wrought-Iron Wall-Bracket Faroles along Both Mansion Rows
    for (let k = 0; k < 18; k++) {
      const lz = -81.0 + k * 9.5;
      for (const side of [-1, 1]) {
        const wallX = side * 6.68;
        const lampX = side * 6.08;
        const ly = walkY + 3.65;
        mbIron.addTube(
          [[wallX, ly - 0.28, lz], [(wallX + lampX) * 0.5, ly + 0.14, lz], [lampX, ly + 0.04, lz]],
          0.024,
          5,
          colCedarBronze,
          { groundY: 3.0 }
        );
        mbIron.addLathe(lampX, ly - 0.02, lz, [[0.22, 0], [0.08, 0.14], [0, 0.20]], 6, colCedarBronze, { groundY: 3.0 });
        mbGlow.addCylinder(lampX, ly - 0.42, lz, 0.12, 0.18, 0.40, 6, colAmber, {
          groundY: 3.0,
          aoStrength: 0.03,
        });
      }
    }

    // 14 Ornate Double-Arm Colonial Cast-Iron Promenade Lamp Standards along Center Walk
    for (let m = 0; m < 14; m++) {
      const mz = -83.0 + m * 12.8;
      if (Math.abs(mz) < 4.0) continue;
      for (const dz of [0]) {
        const lz = mz + dz;
        mbIron.addCylinder(0, cobbleY, lz, 0.22, 0.15, 0.95, 8, colCedarBronze, { groundY: cobbleY });
        mbIron.addCylinder(0, cobbleY + 0.95, lz, 0.09, 0.07, 3.35, 8, colCedarBronze, { groundY: cobbleY });
        mbIron.addTube([[-0.65, cobbleY + 4.15, lz], [0, cobbleY + 4.30, lz], [0.65, cobbleY + 4.15, lz]], 0.032, 6, colCedarBronze, {
          groundY: 4.0,
        });
        for (const sx of [-0.65, 0.65]) {
          mbGlow.addCylinder(sx, cobbleY + 4.22, lz, 0.12, 0.18, 0.38, 6, colAmber, {
            groundY: 4.0,
            aoStrength: 0.03,
          });
          mbIron.addLathe(sx, cobbleY + 4.60, lz, [[0.22, 0], [0.06, 0.14], [0, 0.20]], 6, colCedarBronze, {
            groundY: 4.0,
          });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Wrought_Iron_Wall_Lanterns", mesh: grp.index }));
  }

  // Root assembly node
  scene.addNode({
    name: "TlaquepaqueCorridor_Root",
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

buildTlaquepaqueCorridor();
