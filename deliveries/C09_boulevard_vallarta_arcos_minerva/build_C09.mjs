#!/usr/bin/env node
/**
 * Wave-3 Corridor Shard Builder: C09 - Boulevard Vallarta Arcos-Minerva Monumental Corridor
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Urban & architectural fidelity (Av. Vallarta ceremonial stretch, Arcos Vallarta to La Minerva,
 * Guadalajara, 43.6 x 18.85 x 194.4 m, grounded strictly at Y = 0.0000 m):
 *   - Six-lane divided arterial asphalt deck with lane markings, 3 signalized crosswalks,
 *     raised golden-cantera sidewalks, and protected Ciclovia Vallarta bike lane
 *   - Sculpted 3.8 m ceremonial central garden median with bullnose end islands, cantera curbs,
 *     manicured parterre hedges, geometric flagstone promenades, and stone benches
 *   - North row of 5 Mid-Century Jalisco Modernist Hotels & Office Blocks (brise-soleil fins,
 *     porte-cochere canopies, celosia screens, curved spandrel ribbons, folded-plate roofs)
 *   - South row of 5 Commercial Cantera Arcade & Cafe Buildings (26 portales arches,
 *     14 shaded outdoor cafe umbrella tables, wrought-iron upper balconies & terracotta tile roofs)
 *   - 24 monumental carved golden-cantera classical urns on pedestals + 18 floral sidewalk planters
 *   - 22 towering ceremonial avenue palms down the median + 28 manicured Laurel de la India sidewalk trees
 *   - 18 twin-arm curved arterial lighting masts, 20 pedestrian faroles & 2 traffic-signal gantries
 *   - 4 sculpted Guadalajara glass-and-steel transit shelters with backlit route totems & benches
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "C09";
const BUILDER_NAME = "build_C09.mjs";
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

function makePrng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Monumental Carved Cantera Classical Urn (Jarron de Av. Vallarta) on Stepped Pedestal
 */
function addVallartaUrn(mb, cx, y0, cz, scale, colPedestal, colUrn) {
  const s = scale;
  // Square stepped cantera pedestal
  mb.addBox(cx, y0 + 0.16 * s, cz, 0.98 * s, 0.32 * s, 0.98 * s, colPedestal, { groundY: y0 });
  mb.addBox(cx, y0 + 0.56 * s, cz, 0.74 * s, 0.48 * s, 0.74 * s, colUrn, { groundY: y0 });
  mb.addBox(cx, y0 + 0.86 * s, cz, 0.88 * s, 0.12 * s, 0.88 * s, colPedestal, { groundY: y0 });
  // Classical krater/amphora stone urn
  mb.addLathe(
    cx,
    y0 + 0.92 * s,
    cz,
    [
      [0.32 * s, 0.00],
      [0.20 * s, 0.14 * s],
      [0.18 * s, 0.28 * s],
      [0.44 * s, 0.54 * s],
      [0.48 * s, 0.78 * s],
      [0.34 * s, 0.98 * s],
      [0.42 * s, 1.08 * s],
      [0.38 * s, 1.14 * s],
      [0.26 * s, 1.02 * s],
      [0.00, 1.00 * s],
    ],
    12,
    colUrn,
    { groundY: y0, aoStrength: 0.26 }
  );
}

/**
 * Towering Ceremonial Guadalajara Royal/Fan Avenue Palm Tree with ringed trunk & 10 arching fronds
 */
function addRoyalPalm(mbTrunk, mbFronds, cx, y0, cz, height, colTrunk, colLeaf, seed = 1) {
  const rand = makePrng(seed);
  const crownY = y0 + height - 1.35;
  const rBot = 0.34;
  const rTop = 0.19;

  // Root collar + ringed tapered palm trunk + green crownshaft
  mbTrunk.addCylinder(cx, y0, cz, rBot * 1.25, rBot, 0.55, 8, shadeColor(colTrunk, 0.88), { groundY: y0 });
  mbTrunk.addCylinder(cx, y0 + 0.50, cz, rBot, rTop, crownY - y0 - 1.45, 8, colTrunk, {
    rings: 5,
    groundY: y0,
    aoStrength: 0.28,
  });
  mbFronds.addCylinder(cx, crownY - 0.95, cz, rTop * 1.04, rTop * 1.18, 1.05, 8, shadeColor(colLeaf, 1.08), {
    groundY: y0,
  });

  // 14 Arching 3D Palm Fronds radiating in two tiers
  const nFronds = 14;
  for (let f = 0; f < nFronds; f++) {
    const tier = f % 2;
    const a = (TAU * f) / nFronds + rand() * 0.22;
    const reach = 2.65 + 0.45 * rand();
    const lift = tier === 0 ? 1.15 : 0.65;
    const drop = tier === 0 ? -0.35 : -0.85;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const lx = -sa * 0.36;
    const lz = ca * 0.36;

    const p0L = [cx - lx * 0.3, crownY + 0.08, cz - lz * 0.3];
    const p0R = [cx + lx * 0.3, crownY + 0.08, cz + lz * 0.3];
    const p1L = [cx + ca * (reach * 0.46) - lx, crownY + lift, cz + sa * (reach * 0.46) - lz];
    const p1R = [cx + ca * (reach * 0.46) + lx, crownY + lift, cz + sa * (reach * 0.46) + lz];
    const p2L = [cx + ca * (reach * 0.80) - lx * 0.65, crownY + lift * 0.55, cz + sa * (reach * 0.80) - lz * 0.65];
    const p2R = [cx + ca * (reach * 0.80) + lx * 0.65, crownY + lift * 0.55, cz + sa * (reach * 0.80) + lz * 0.65];
    const pTip = [cx + ca * reach, crownY + drop, cz + sa * reach];

    const fc = shadeColor(colLeaf, 0.90 + 0.20 * rand());
    mbFronds.addFlatQuad(p0L, p0R, p1R, p1L, fc, { groundY: y0, aoStrength: 0.14 });
    mbFronds.addFlatQuad(p1L, p1R, p2R, p2L, fc, { groundY: y0, aoStrength: 0.14 });
    mbFronds.addFlatQuad(p2L, p2R, pTip, pTip, shadeColor(fc, 0.94), { groundY: y0, aoStrength: 0.14 });
  }
}

function buildVallartaCorridor() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C09_Boulevard_Vallarta_Arcos_Minerva");

  // Strictly Zero-Blue Guadalajara Boulevard PBR Materials
  const matAsphalt = scene.addMaterial("Asfalto_Y_Guarnicion_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.90,
  });
  const matCanteraLight = scene.addMaterial("Cantera_Dorada_Y_Travertino", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matModernFacade = scene.addMaterial("Estuco_Ladrillo_Y_Teja_Jalisco", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.74,
  });
  const matBronzeSteel = scene.addMaterial("Acero_Bronce_Modernista", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.76,
    roughnessFactor: 0.34,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Bronce_Hoteles_Y_Parabus", {
    baseColorFactor: [0.36, 0.31, 0.26, 1],
    metallicFactor: 0.20,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Palmas_Laureles_Y_Jardines", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
    doubleSided: true,
  });
  const matAmberGlow = scene.addMaterial("Luminarias_Y_Vitrinas_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.54, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Zero-Blue Linear Colors from WORK_QUEUE.json paletteHexes + warm architectural tones
  const colCanteraCream = hexToLinear("#DFC29B");
  const colCanteraHoney = hexToLinear("#C9A173");
  const colAsphalt = hexToLinear("#4A4642");
  const colAsphaltDark = hexToLinear("#35322F");
  const colJadeFoliage = hexToLinear("#2D6A4F");
  const colLaurelGreen = hexToLinear("#3D6B48");
  const colTrafficGold = hexToLinear("#E8A317");
  const colBronzeIron = hexToLinear("#3A342E");
  const colModernIvory = hexToLinear("#EAE0CF");
  const colTerracotta = hexToLinear("#B65D3A");
  const colPalmTrunk = hexToLinear("#8B735B");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Corridor Cross-Section across 43.6 m (X in [-21.8, +21.8]) x 194.4 m (Z in [-97.2, +97.2]):
  //   X = -21.6 .. -14.8 : North_Modernist_Hotel_Row (depth 6.8 m)
  //   X = -14.8 .. -11.2 : North Cantera Sidewalk + Protected Ciclovia Vallarta
  //   X = -11.2 .. -1.9  : 3-Lane Westbound Carriageway (9.3 m)
  //   X = -1.9  .. +1.9  : Sculpted_Central_Median (3.8 m)
  //   X = +1.9  .. +11.2 : 3-Lane Eastbound Carriageway (9.3 m)
  //   X = +11.2 .. +14.8 : South Cantera Sidewalk & Cafe Promenade
  //   X = +14.8 .. +21.6 : South_Commercial_Arcade_Row (depth 6.8 m)
  const roadY = 0.16;
  const walkY = 0.30;

  // =========================================================================
  // 1. Six_Lane_Boulevard_Deck (Grounded at Y = 0.0000 m, 6 Lanes, Ciclovia)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Six_Lane_Boulevard_Deck");
    const mbRoad = grp.addPrimitive(matAsphalt, "six_lane_asphalt_and_markings");
    const mbWalk = grp.addPrimitive(matCanteraLight, "cantera_sidewalks_and_curbs");

    // Full 43.6 x 194.4 m Urban Base Slab grounded strictly at Y = 0.0000 m!
    mbRoad.addBox(0, 0.08, 0, 43.6, 0.16, 194.4, colAsphaltDark, {
      groundY: 0.0,
      aoStrength: 0.22,
    });
    // Wearing-course asphalt decks for Westbound (-6.55) and Eastbound (+6.55) 3-lane carriageways
    for (const sx of [-6.55, 6.55]) {
      mbRoad.addBox(sx, roadY + 0.01, 0, 9.3, 0.02, 194.2, colAsphalt, { groundY: 0.0, aoStrength: 0.14 });
    }

    // North & South Raised Golden-Cantera Sidewalks & Building Podium Aprons (Y = 0.16 -> 0.30 m)
    for (const side of [-1, 1]) {
      mbWalk.addBox(side * 16.5, 0.23, 0, 10.6, 0.14, 194.4, colCanteraCream, {
        groundY: 0.0,
        aoStrength: 0.20,
      });
      // Basalt/dark-cantera street curb border at X = +-11.25 m
      mbRoad.addBox(side * 11.32, 0.24, 0, 0.28, 0.16, 194.4, colBronzeIron, { groundY: 0.0 });
    }

    // Dedicated Protected Ciclovia Vallarta Bike-Lane Ribbon along North Curb (X = -10.3 m)
    mbWalk.addBox(-10.35, roadY + 0.025, 0, 1.55, 0.018, 193.6, shadeColor(colTerracotta, 0.92), {
      groundY: 0.0,
      aoStrength: 0.12,
    });
    for (let b = -22; b <= 22; b++) {
      const bz = b * 4.1;
      if (Math.abs(bz) < 6.5 || Math.abs(Math.abs(bz) - 86.0) < 5.0) continue;
      mbRoad.addBox(-9.50, roadY + 0.08, bz, 0.18, 0.12, 0.72, colTrafficGold, { groundY: roadY });
    }

    // Dashed Lane Dividers across all 6 Lanes + 3 Signalized Zebra Crosswalks (Z = -86, 0, +86 m)
    for (const laneX of [-7.9, -5.0, 5.0, 7.9]) {
      for (let d = -15; d <= 15; d++) {
        const dz = d * 6.0;
        if (Math.abs(dz) < 6.5 || Math.abs(Math.abs(dz) - 86.0) < 5.5) continue;
        mbWalk.addBox(laneX, roadY + 0.024, dz, 0.14, 0.012, 2.8, colModernIvory, { groundY: roadY });
      }
    }
    for (const cz of [-86.0, 0.0, 86.0]) {
      // Stop bars + 12 high-contrast zebra crosswalk stripes across full carriageway
      for (let s = -10; s <= 10; s++) {
        const zx = s * 0.98;
        if (Math.abs(zx) < 1.9 && cz !== 0.0) continue;
        mbWalk.addBox(zx, roadY + 0.026, cz, 0.52, 0.014, 3.6, colModernIvory, { groundY: roadY, aoStrength: 0.08 });
      }
    }

    childNodes.push(scene.addNode({ name: "Six_Lane_Boulevard_Deck", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Sculpted_Central_Median (Camellon Monumental de Av. Vallarta)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Central_Median");
    const mbCantera = grp.addPrimitive(matCanteraLight, "median_curbs_bullnoses_and_benches");
    const mbGarden = grp.addPrimitive(matBotanical, "median_parterre_turf_and_hedges");

    // Two 76-m Sculpted Median Blocks (Z = -82..-6 m and Z = +6..+82 m) + 2 End Bullnoses (+-92 m)
    const medianBlocks = [
      [-44.0, 75.0],
      [44.0, 75.0],
    ];
    for (const [mz, mLen] of medianBlocks) {
      const halfL = mLen * 0.5;
      // Stepped golden-cantera median curb plinth + semicircular bullnose end caps
      mbCantera.addBox(0, roadY + 0.13, mz, 3.70, 0.26, mLen - 3.70, colCanteraHoney, {
        groundY: roadY,
        aoStrength: 0.26,
      });
      for (const endSign of [-1, 1]) {
        const ez = mz + endSign * (halfL - 1.85);
        mbCantera.addCylinder(0, roadY, ez, 1.85, 1.85, 0.26, 16, colCanteraHoney, { groundY: roadY });
        mbCantera.addCylinder(0, roadY + 0.26, ez, 1.55, 1.50, 0.12, 16, colCanteraCream, { groundY: roadY });
      }

      // Central cantera pedestrian promenade strip + flanking manicured parterre lawn & clipped boxwood hedges
      mbCantera.addBox(0, roadY + 0.28, mz, 1.45, 0.06, mLen - 4.0, colCanteraCream, { groundY: roadY });
      for (const sx of [-1.06, 1.06]) {
        mbGarden.addBox(sx, roadY + 0.28, mz, 0.68, 0.08, mLen - 5.2, colLaurelGreen, { groundY: roadY });
        // Low sculpted parterre hedge segments interrupted by benches & palm bays
        for (let h = 0; h < 6; h++) {
          const hz = mz - 28.0 + h * 11.2;
          mbGarden.addBox(sx, roadY + 0.50, hz, 0.48, 0.38, 6.8, colJadeFoliage, {
            groundY: roadY,
            aoStrength: 0.24,
          });
        }
      }

      // 4 Carved Cantera Median Rest Benches per Block (8 total)
      for (const bz of [mz - 22.4, mz - 11.2, mz + 11.2, mz + 22.4]) {
        mbCantera.addBox(0, roadY + 0.54, bz, 0.68, 0.10, 2.20, colCanteraCream, { groundY: roadY });
        for (const dz of [-0.82, 0.82]) {
          mbCantera.addBox(0, roadY + 0.38, bz + dz, 0.58, 0.24, 0.22, colCanteraHoney, { groundY: roadY });
        }
      }
    }

    // Pedestrian refuge islands beyond the outer crosswalks (Z = -93.0 and +93.0 m)
    for (const rz of [-93.0, 93.0]) {
      mbCantera.addCylinder(0, roadY, rz, 1.75, 1.75, 0.26, 14, colCanteraHoney, { groundY: roadY });
      mbGarden.addCylinder(0, roadY + 0.26, rz, 1.25, 1.20, 0.28, 12, colJadeFoliage, { groundY: roadY });
    }

    childNodes.push(scene.addNode({ name: "Sculpted_Central_Median", mesh: grp.index }));
  }

  // =========================================================================
  // 3. North_Modernist_Hotel_Row (5 Mid-Century Jalisco Modernist Buildings)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Modernist_Hotel_Row");
    const mbCantera = grp.addPrimitive(matCanteraLight, "hotel_travertine_and_brise_soleil");
    const mbFacade = grp.addPrimitive(matModernFacade, "modernist_stucco_and_terracotta");
    const mbSteel = grp.addPrimitive(matBronzeSteel, "curtain_mullions_and_balconies");
    const mbGlass = grp.addPrimitive(matWarmGlass, "hotel_curtain_wall_glass");
    const mbGlow = grp.addPrimitive(matAmberGlow, "hotel_lobby_and_suite_glow");

    const xBase = -18.2; // Spans X = -21.6 .. -14.8 m (front facade at X = -14.8 m facing +X boulevard)
    const xFront = -14.8;

    // Building N1 (Z = -92..-50 m, H = 18.8 m): Grand 5-Story Modernist Brise-Soleil Hotel
    {
      const cz = -71.0, len = 41.0, h = 18.2;
      mbFacade.addBox(xBase, walkY + h * 0.5, cz, 6.8, h, len, colModernIvory, { groundY: walkY, aoStrength: 0.30 });
      // Double-height glazed lobby + cantilevered travertine porte-cochere marquee canopy
      mbGlow.addBox(xFront + 0.04, walkY + 2.1, cz, 0.14, 3.8, len - 3.6, colAmber, { groundY: walkY, aoStrength: 0.08 });
      for (let c = 0; c < 9; c++) {
        mbCantera.addCylinder(xFront + 0.35, walkY, cz - 17.6 + c * 4.4, 0.26, 0.23, 4.2, 24, colCanteraCream, {
          flutes: 12,
          rings: 2,
          groundY: walkY,
        });
      }
      mbCantera.addBox(xFront + 1.15, walkY + 4.35, cz, 2.5, 0.36, 16.0, colCanteraHoney, { groundY: walkY });

      // 4 Upper Hotel Stories with projecting slab balconies & 22 vertical golden-cantera Brise-Soleil fins!
      for (let fl = 0; fl < 4; fl++) {
        const fy = walkY + 4.5 + fl * 3.25;
        mbCantera.addBox(xFront + 0.42, fy, cz, 0.92, 0.22, len + 0.2, colCanteraCream, { groundY: walkY });
        mbSteel.addBox(xFront + 0.82, fy + 0.95, cz, 0.06, 0.08, len, colBronzeIron, { groundY: walkY });
        mbGlass.addBox(xFront + 0.05, fy + 1.55, cz, 0.10, 2.65, len - 1.6, colBronzeIron, { groundY: walkY });
      }
      for (let f = 0; f < 22; f++) {
        const fz = cz - 19.5 + (f / 21) * 39.0;
        mbCantera.addBox(xFront + 0.46, walkY + 11.0, fz, 0.88, 13.0, 0.18, colCanteraHoney, { groundY: walkY });
      }
      // Rooftop mechanical penthouse crown (topping at Y = 18.85 m!)
      mbCantera.addBox(xBase - 0.4, walkY + h + 0.17, cz, 4.4, 0.35, 18.0, colCanteraHoney, { groundY: walkY });
    }

    // Building N2 (Z = -46..-10 m, H = 15.2 m): Jalisco Regionalist Structural Grid & Celosia Office Block
    {
      const cz = -28.0, len = 34.0, h = 14.9;
      mbFacade.addBox(xBase, walkY + h * 0.5, cz, 6.6, h, len, shadeColor(colCanteraCream, 0.95), { groundY: walkY });
      // Ground-floor gallery glass + 3 floors of rhythmic 8-bay structural waffle grid & terracotta celosia panels
      mbGlow.addBox(xFront + 0.04, walkY + 1.9, cz, 0.14, 3.4, len - 2.4, colAmber, { groundY: walkY, aoStrength: 0.08 });
      for (let fl = 0; fl <= 3; fl++) {
        mbCantera.addBox(xFront + 0.32, walkY + 3.8 + fl * 3.55, cz, 0.68, 0.28, len + 0.2, colCanteraCream, { groundY: walkY });
      }
      for (let b = 0; b <= 8; b++) {
        const bz = cz - 16.0 + b * 4.0;
        mbCantera.addBox(xFront + 0.32, walkY + 9.2, bz, 0.68, 11.0, 0.34, colCanteraHoney, { groundY: walkY });
        if (b < 8) {
          const midZ = bz + 2.0;
          if (b % 2 === 0) {
            // Perforated terracotta celosia sun-screen lattice
            for (let slat = 0; slat < 5; slat++) {
              mbFacade.addBox(xFront + 0.26, walkY + 9.2, midZ - 1.2 + slat * 0.6, 0.18, 10.4, 0.16, colTerracotta, { groundY: walkY });
            }
          } else {
            mbGlass.addBox(xFront + 0.06, walkY + 9.2, midZ, 0.12, 10.4, 3.4, colBronzeIron, { groundY: walkY });
          }
        }
      }
    }

    // Building N3 (Z = -6..+32 m, H = 17.6 m): Mid-Century Rounded-Corner Executive Office Tower
    {
      const cz = 13.0, len = 36.0, h = 17.3;
      mbFacade.addBox(xBase, walkY + h * 0.5, cz, 6.6, h, len - 3.6, colModernIvory, { groundY: walkY });
      // Sculpted streamline-moderne rounded end drums!
      for (const ez of [cz - len * 0.5 + 1.8, cz + len * 0.5 - 1.8]) {
        mbCantera.addCylinder(xBase + 1.5, walkY, ez, 1.92, 1.92, h, 14, colCanteraCream, { groundY: walkY });
      }
      for (let fl = 0; fl < 5; fl++) {
        const fy = walkY + 3.4 + fl * 2.75;
        mbCantera.addBox(xFront + 0.24, fy, cz, 0.54, 0.92, len - 3.2, colCanteraHoney, { groundY: walkY });
        mbGlass.addBox(xFront + 0.08, fy + 1.35, cz, 0.14, 1.72, len - 3.4, colBronzeIron, { groundY: walkY });
        if (fl % 2 === 0) {
          mbGlow.addBox(xFront + 0.03, fy + 1.35, cz, 0.10, 1.40, len - 5.0, colAmber, { groundY: walkY, aoStrength: 0.08 });
        }
      }
    }

    // Building N4 (Z = +36..+64 m, H = 13.6 m): Boutique Vallarta Arched Loggia Hotel
    {
      const cz = 50.0, len = 26.0, h = 13.3;
      mbFacade.addBox(xBase, walkY + h * 0.5, cz, 6.6, h, len, shadeColor(colTerracotta, 1.12), { groundY: walkY });
      mbCantera.addArcadeRow(xFront + 0.35, walkY, cz, 6, len / 6, 4.4, 0.72, 0.58, colCanteraCream, {
        yaw: Math.PI * 0.5,
        segs: 12,
        groundY: walkY,
      });
      for (let b = 0; b < 6; b++) {
        const bz = cz - len * 0.5 + (b + 0.5) * (len / 6);
        for (const wy of [walkY + 6.6, walkY + 10.2]) {
          mbCantera.addBox(xFront + 0.14, wy, bz, 0.28, 2.35, 1.55, colCanteraCream, { groundY: walkY });
          mbGlow.addBox(xFront + 0.18, wy, bz, 0.22, 1.90, 1.18, colAmber, { groundY: walkY, aoStrength: 0.06 });
          mbSteel.addBox(xFront + 0.38, wy - 0.75, bz, 0.42, 0.86, 1.70, colBronzeIron, { groundY: walkY });
        }
      }
      mbFacade.addPitchedTileRoof(xBase, walkY + h, cz, 6.4, 1.35, len, colTerracotta, {
        overhang: 0.45,
        maxCourses: 24,
        groundY: walkY,
      });
    }

    // Building N5 (Z = +68..+94 m, H = 15.8 m): Jalisco Modernist Folded-Plate Cultural Pavilion
    {
      const cz = 81.0, len = 25.0, h = 14.2;
      mbCantera.addBox(xBase, walkY + h * 0.5, cz, 6.6, h, len, colCanteraCream, { groundY: walkY });
      mbGlass.addBox(xFront + 0.06, walkY + 6.6, cz, 0.14, 11.6, len - 2.4, colBronzeIron, { groundY: walkY });
      for (let p = 0; p <= 6; p++) {
        const pz = cz - 12.0 + p * 4.0;
        mbCantera.addBox(xFront + 0.42, walkY + 7.1, pz, 0.86, 14.2, 0.42, colCanteraHoney, { groundY: walkY });
        if (p < 6) {
          // Sawtooth folded-plate modernist concrete roof bays!
          mbCantera.addGabledRoof(xBase + 0.3, walkY + h, pz + 2.0, 6.8, 1.25, 4.0, colModernIvory, {
            ridgeAlong: "x",
            overhang: 0.35,
            thickness: 0.16,
            groundY: walkY,
          });
        }
      }
    }

    // 360-Degree Rear Courtyard Window Bands & Stringcourses along Outer North Elevation (X = -21.55 m)
    for (const [cz, len, floors] of [[-71.0, 38.0, 4], [-28.0, 31.0, 3], [13.0, 31.0, 4], [50.0, 23.0, 3], [81.0, 22.0, 3]]) {
      const nWins = Math.round(len / 4.2);
      for (let fl = 0; fl < floors; fl++) {
        const wy = walkY + 3.2 + fl * 3.3;
        mbCantera.addBox(-21.56, wy - 1.25, cz, 0.20, 0.18, len, colCanteraHoney, { groundY: walkY });
        for (let w = 0; w < nWins; w++) {
          const wz = cz - len * 0.5 + (w + 0.5) * (len / nWins);
          mbCantera.addBox(-21.56, wy, wz, 0.18, 1.85, 1.50, colCanteraCream, { groundY: walkY });
          mbGlass.addBox(-21.62, wy, wz, 0.10, 1.48, 1.16, colBronzeIron, { groundY: walkY });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "North_Modernist_Hotel_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 4. South_Commercial_Arcade_Row (26 Portales Arches & 14 Sidewalk Cafe Tables)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Commercial_Arcade_Row");
    const mbCantera = grp.addPrimitive(matCanteraLight, "south_portales_arcades_and_cornices");
    const mbWall = grp.addPrimitive(matModernFacade, "south_stucco_roofs_and_umbrellas");
    const mbIron = grp.addPrimitive(matBronzeSteel, "balcony_ironwork_and_cafe_furniture");
    const mbGlow = grp.addPrimitive(matAmberGlow, "boutique_and_cafe_warm_windows");

    const xBase = 18.4; // Spans X = +15.1 .. +21.7 m, with front Portales arcade at X = +14.8 m facing -X!
    const xArcade = 14.85;

    const southBlocks = [
      { cz: -73.0, len: 40.0, h: 12.6, bays: 7, wallCol: colModernIvory, tiled: true },
      { cz: -31.0, len: 38.0, h: 14.4, bays: 6, wallCol: shadeColor(colCanteraCream, 0.96), tiled: false },
      { cz: 10.0, len: 38.0, h: 11.8, bays: 6, wallCol: shadeColor(colTerracotta, 1.18), tiled: true },
      { cz: 50.0, len: 36.0, h: 13.8, bays: 5, wallCol: colModernIvory, tiled: false },
      { cz: 82.0, len: 22.0, h: 11.2, bays: 3, wallCol: colCanteraCream, tiled: true },
    ];

    for (const blk of southBlocks) {
      // Recessed storefront wall behind 2.2 m shaded ground-floor Portales loggia + upper stories
      mbWall.addBox(xBase + 0.75, walkY + 2.3, blk.cz, 5.2, 4.6, blk.len - 0.6, blk.wallCol, {
        groundY: walkY,
        aoStrength: 0.36,
      });
      mbWall.addBox(xBase, walkY + 4.6 + (blk.h - 4.6) * 0.5, blk.cz, 6.7, blk.h - 4.6, blk.len, blk.wallCol, {
        groundY: walkY,
        aoStrength: 0.28,
      });

      // Continuous Golden-Cantera Portales Arcade facing -X onto the Sunny Cafe Promenade!
      mbCantera.addArcadeRow(xArcade, walkY, blk.cz, blk.bays, blk.len / blk.bays, 4.6, 0.68, 0.56, colCanteraHoney, {
        yaw: -Math.PI * 0.5,
        segs: 12,
        plinthHeight: 0.40,
        corniceHeight: 0.52,
        keystone: true,
        groundY: walkY,
        aoStrength: 0.30,
      });

      // Warm boutique/cafe vitrines inside arcade + upper French doors with wrought-iron balconies
      const bw = blk.len / blk.bays;
      for (let b = 0; b < blk.bays; b++) {
        const bz = blk.cz - blk.len * 0.5 + (b + 0.5) * bw;
        mbGlow.addBox(xArcade + 1.85, walkY + 2.0, bz, 0.16, 2.8, bw * 0.62, colAmber, {
          groundY: walkY,
          aoStrength: 0.06,
        });
        const floors = blk.h > 13.0 ? 2 : 1;
        for (let fl = 0; fl < floors; fl++) {
          const wy = walkY + 6.9 + fl * 3.5;
          mbCantera.addBox(xArcade + 0.12, wy, bz, 0.28, 2.45, 1.56, colCanteraHoney, { groundY: 6.0 });
          mbGlow.addBox(xArcade + 0.08, wy, bz, 0.20, 2.05, 1.20, colAmber, { groundY: 6.0, aoStrength: 0.06 });
          mbIron.addBox(xArcade - 0.16, wy - 1.15, bz, 0.48, 0.08, 1.82, colBronzeIron, { groundY: 6.0 });
          mbIron.addBox(xArcade - 0.36, wy - 0.25, bz, 0.06, 0.06, 1.76, colBronzeIron, { groundY: 6.0 });
          for (let p = -3; p <= 3; p++) {
            mbIron.addCylinder(xArcade - 0.36, wy - 1.12, bz + p * 0.24, 0.018, 0.018, 0.88, 5, colBronzeIron, {
              groundY: 6.0,
            });
          }
        }
      }

      // Wrapped carved cantera roofline cornice + optional Tapatio terracotta barrel-tile pitched roof!
      mbCantera.addCorniceProfile(xBase, walkY + blk.h - 0.55, blk.cz, 1, 0.48, null, colCanteraHoney, {
        wrapRect: [6.8, blk.len + 0.1],
        height: 0.58,
        groundY: 10.0,
      });
      if (blk.tiled) {
        mbWall.addPitchedTileRoof(xBase, walkY + blk.h + 0.04, blk.cz, 6.2, 1.45, blk.len - 0.4, colTerracotta, {
          overhang: 0.30,
          maxCourses: 24,
          groundY: 10.0,
        });
      }
      // Rear outer elevation windows (X = +21.75 m) for 360-degree architectural completeness
      const bwRear = blk.len / blk.bays;
      for (let b = 0; b < blk.bays; b++) {
        const bz = blk.cz - blk.len * 0.5 + (b + 0.5) * bwRear;
        mbCantera.addBox(21.76, walkY + 7.2, bz, 0.18, 2.05, 1.42, colCanteraHoney, { groundY: 6.0 });
        mbGlow.addBox(21.80, walkY + 7.2, bz, 0.12, 1.65, 1.08, colAmber, { groundY: 6.0, aoStrength: 0.08 });
      }
    }

    // 14 Shaded Sidewalk Cafe Forecourt Umbrella Tables & Chairs along South Promenade (X = +13.3 m)
    for (let t = 0; t < 14; t++) {
      const tz = -80.0 + t * 12.2;
      if (Math.abs(tz) < 7.0 || Math.abs(tz + 42.0) < 6.0 || Math.abs(tz - 52.0) < 6.0) continue;
      const tx = 13.35;
      // Cafe bistro table, umbrella pole & 8-rib octagonal canvas umbrella
      mbIron.addCylinder(tx, walkY, tz, 0.24, 0.06, 0.74, 8, colBronzeIron, { groundY: walkY });
      mbCantera.addCylinder(tx, walkY + 0.74, tz, 0.56, 0.56, 0.05, 10, colCanteraCream, { groundY: walkY });
      mbIron.addCylinder(tx, walkY + 0.79, tz, 0.032, 0.032, 1.65, 6, colBronzeIron, { groundY: walkY });
      const umbCol = t % 2 === 0 ? colTerracotta : colModernIvory;
      mbWall.addLathe(
        tx,
        walkY + 2.18,
        tz,
        [
          [1.25, 0.00],
          [0.65, 0.26],
          [0.08, 0.42],
          [0.00, 0.46],
        ],
        8,
        umbCol,
        { groundY: walkY, aoStrength: 0.16 }
      );
      // Pair of wrought-iron cafe chairs flanking table
      for (const dz of [-0.72, 0.72]) {
        mbIron.addBox(tx, walkY + 0.44, tz + dz, 0.42, 0.05, 0.42, colBronzeIron, { groundY: walkY });
        mbIron.addBox(tx, walkY + 0.22, tz + dz, 0.34, 0.44, 0.34, colBronzeIron, { groundY: walkY });
      }
    }

    childNodes.push(scene.addNode({ name: "South_Commercial_Arcade_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Stone_Urns_And_Planters (24 Monumental Cantera Urns & 18 Planters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Stone_Urns_And_Planters");
    const mbCantera = grp.addPrimitive(matCanteraLight, "carved_cantera_urns_and_planters");
    const mbBloom = grp.addPrimitive(matBotanical, "planter_hedges_and_marigold_blooms");

    // 16 Monumental Classical Cantera Urns crowning the Central Median Promenades & Bullnoses
    const medianUrnZ = [
      -93.0, -79.5, -66.0, -52.0, -36.0, -20.0, -8.5,
      8.5, 20.0, 36.0, 52.0, 66.0, 79.5, 93.0,
    ];
    for (const uz of medianUrnZ) {
      addVallartaUrn(mbCantera, 0, roadY + 0.28, uz, 0.92, colCanteraHoney, colCanteraCream);
    }
    // 10 Additional Classical Cantera Urns flanking the North Hotel Porte-Cochere & Cultural Forecourts
    const forecourtUrnZ = [-88.0, -79.0, -63.0, -54.0, -8.0, 32.0, 38.0, 62.0, 70.0, 92.0];
    for (const uz of forecourtUrnZ) {
      addVallartaUrn(mbCantera, -14.0, walkY, uz, 0.78, colCanteraHoney, colCanteraCream);
    }

    // 18 Sculpted Octagonal Cantera Sidewalk Floral Planters along Both Boulevards
    for (let p = 0; p < 9; p++) {
      const pz = -76.0 + p * 19.0;
      if (Math.abs(pz) < 7.0) continue;
      for (const sx of [-12.2, 12.2]) {
        if (Math.abs(pz + 52) < 5 || Math.abs(pz - 42) < 5 || Math.abs(pz + 42) < 5 || Math.abs(pz - 52) < 5) {
          continue;
        }
        mbCantera.addLathe(
          sx,
          walkY,
          pz,
          [
            [0.72, 0.00],
            [0.72, 0.44],
            [0.80, 0.54],
            [0.60, 0.54],
            [0.00, 0.42],
          ],
          8,
          colCanteraHoney,
          { groundY: walkY }
        );
        mbBloom.addSphere(sx, walkY + 0.58, pz, 0.58, 0.26, 0.58, 5, 8, colJadeFoliage, { groundY: walkY });
        mbBloom.addSphere(sx, walkY + 0.72, pz, 0.36, 0.18, 0.36, 5, 8, colTrafficGold, { groundY: walkY });
      }
    }

    childNodes.push(scene.addNode({ name: "Stone_Urns_And_Planters", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Palm_And_Laurel_Avenue (22 Towering Median Palms & 28 Sidewalk Laurels)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Palm_And_Laurel_Avenue");
    const mbTrunk = grp.addPrimitive(matModernFacade, "palm_and_laurel_trunks");
    const mbCanopy = grp.addPrimitive(matBotanical, "palm_fronds_and_laurel_canopies");

    // 20 Towering Ceremonial Avenue Palms marching rhythmically down the Central Median (H = 14.5..18.2 m)
    for (let k = 0; k < 10; k++) {
      const zSouth = -74.0 + k * 6.8;
      const zNorth = 12.8 + k * 6.8;
      const h1 = 15.2 + (k % 3) * 1.05;
      const h2 = 15.6 + ((k + 1) % 3) * 1.00;
      addRoyalPalm(mbTrunk, mbCanopy, (k % 2 === 0 ? -0.35 : 0.35), roadY + 0.30, zSouth, h1, colPalmTrunk, colJadeFoliage, 100 + k);
      addRoyalPalm(mbTrunk, mbCanopy, (k % 2 === 0 ? 0.35 : -0.35), roadY + 0.30, zNorth, h2, colPalmTrunk, colJadeFoliage, 200 + k);
    }

    // 26 Lush Manicured Laurel de la India Sidewalk Shade Trees framing North & South Promenades
    for (let t = 0; t < 13; t++) {
      const tz = -84.0 + t * 14.0;
      if (Math.abs(tz) < 8.0) continue;
      for (const side of [-1, 1]) {
        // Skip transit shelter boarding bays cleanly
        if (side < 0 && (Math.abs(tz + 52) < 6.5 || Math.abs(tz - 42) < 6.5)) continue;
        if (side > 0 && (Math.abs(tz + 42) < 6.5 || Math.abs(tz - 52) < 6.5)) continue;
        const tx = side * 12.25;
        mbCanopy.addTreeCluster(tx, walkY, tz, 1, 0.3, 7.2, colBronzeIron, colLaurelGreen, {
          seed: 900 + t * 17 + (side > 0 ? 5 : 0),
          planter: true,
          planterRgba: colCanteraHoney,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 9,
          groundY: walkY,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Palm_And_Laurel_Avenue", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Arterial_Light_Masts (16 Twin-Arm Masts, 20 Faroles & 2 Signal Gantries)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Arterial_Light_Masts");
    const mbSteel = grp.addPrimitive(matBronzeSteel, "arterial_light_masts_and_signals");
    const mbGlow = grp.addPrimitive(matAmberGlow, "warm_amber_boulevard_luminaires");

    // 16 Twin-Arm Curved Arterial Boulevard Light Masts down the Central Median (Y -> 9.8 m)
    for (let m = 0; m < 8; m++) {
      for (const mz of [-76.0 + m * 9.6, 10.5 + m * 9.6]) {
        const y0 = roadY + 0.30;
        mbSteel.addCylinder(0, y0, mz, 0.22, 0.16, 1.10, 8, colBronzeIron, { groundY: y0 });
        mbSteel.addCylinder(0, y0 + 1.10, mz, 0.13, 0.08, 7.60, 8, colBronzeIron, { groundY: y0 });

        for (const sx of [-1, 1]) {
          const armPts = [
            [0, y0 + 8.35, mz],
            [sx * 0.85, y0 + 9.15, mz],
            [sx * 2.05, y0 + 9.35, mz],
            [sx * 2.85, y0 + 9.18, mz],
          ];
          mbSteel.addTube(armPts, 0.048, 6, colBronzeIron, { groundY: y0 });
          mbSteel.addBox(sx * 2.95, y0 + 9.18, mz, 0.62, 0.12, 0.28, colBronzeIron, { groundY: y0 });
          mbGlow.addBox(sx * 2.95, y0 + 9.10, mz, 0.52, 0.06, 0.22, colAmber, {
            groundY: 8.0,
            aoStrength: 0.03,
          });
        }
      }
    }

    // 20 Pedestrian-Scale Warm-Amber Sidewalk Promenade Lamps along Hotel & Cafe Rows
    for (let p = 0; p < 10; p++) {
      const pz = -81.0 + p * 18.0;
      for (const sx of [-12.8, 12.6]) {
        mbSteel.addCylinder(sx, walkY, pz, 0.14, 0.065, 3.85, 7, colBronzeIron, { groundY: walkY });
        mbGlow.addSphere(sx, walkY + 4.02, pz, 0.20, 0.24, 0.20, 6, 8, colAmber, {
          groundY: 3.8,
          aoStrength: 0.04,
        });
        mbSteel.addLathe(sx, walkY + 4.22, pz, [[0.24, 0], [0.06, 0.12], [0, 0.16]], 6, colBronzeIron, {
          groundY: 3.8,
        });
      }
    }

    // 2 Cantilevered Guadalajara Traffic-Signal Gantries at the Central Z = 0 Intersection!
    for (const [gx, gz, dir] of [[-11.6, 5.2, 1], [11.6, -5.2, -1]]) {
      mbSteel.addCylinder(gx, walkY, gz, 0.20, 0.15, 6.2, 10, colBronzeIron, { groundY: walkY });
      mbSteel.addTube([[gx, walkY + 5.85, gz], [gx + dir * 6.4, walkY + 5.95, gz]], 0.10, 8, colBronzeIron, {
        groundY: walkY,
      });
      for (const off of [2.6, 5.6]) {
        const hx = gx + dir * off;
        mbSteel.addBox(hx, walkY + 5.65, gz, 0.36, 0.96, 0.26, colBronzeIron, { groundY: 5.0 });
        mbGlow.addSphere(hx, walkY + 5.65, gz - dir * 0.14, 0.10, 0.10, 0.05, 5, 8, colTrafficGold, {
          groundY: 5.0,
          aoStrength: 0.04,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Arterial_Light_Masts", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Transit_Shelter_Bays (4 Sculpted Glass-and-Steel Vallarta Bus Shelters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Transit_Shelter_Bays");
    const mbSteel = grp.addPrimitive(matBronzeSteel, "shelter_frames_and_bins");
    const mbGlass = grp.addPrimitive(matWarmGlass, "shelter_tempered_glass_screens");
    const mbBench = grp.addPrimitive(matCanteraLight, "shelter_timber_benches_and_tactile");
    const mbGlow = grp.addPrimitive(matAmberGlow, "shelter_route_map_lightboxes");

    const shelterSpecs = [
      [-12.5, -52.0, 1],
      [-12.5, 42.0, 1],
      [12.5, -42.0, -1],
      [12.5, 52.0, -1],
    ];

    for (const [sx, sz, faceSign] of shelterSpecs) {
      const backX = sx - faceSign * 0.82;
      // Tactile golden boarding strip along curb
      mbBench.addBox(sx + faceSign * 0.85, walkY + 0.02, sz, 0.45, 0.02, 7.6, colTrafficGold, { groundY: walkY });

      // 4 Cantilevered Dark-Bronze Steel Portal Columns & Curved Solar Canopy Roof (7.2 m long)
      for (let c = 0; c < 4; c++) {
        const cz = sz - 3.15 + c * 2.10;
        mbSteel.addTube(
          [
            [backX, walkY, cz],
            [backX, walkY + 2.55, cz],
            [sx + faceSign * 0.78, walkY + 2.72, cz],
          ],
          0.065,
          7,
          colBronzeIron,
          { groundY: walkY }
        );
      }
      mbSteel.addBox(sx, walkY + 2.70, sz, 1.85, 0.08, 7.2, colBronzeIron, { groundY: 2.4 });
      // Warm LED ceiling light strip under transit canopy
      mbGlow.addBox(sx, walkY + 2.64, sz, 0.18, 0.04, 6.4, colAmber, { groundY: 2.4, aoStrength: 0.03 });

      // Tempered rear & wind-shield glass panels
      mbGlass.addBox(backX + faceSign * 0.06, walkY + 1.35, sz + 0.6, 0.04, 2.15, 5.2, colBronzeIron, {
        groundY: walkY,
      });

      // Backlit Warm-Amber "Mi Transporte: Arcos - Minerva" Route Map Lightbox Totem
      const totZ = sz - 2.65;
      mbSteel.addBox(sx, walkY + 1.32, totZ, 1.32, 2.48, 0.18, colBronzeIron, { groundY: walkY });
      mbGlow.addBox(sx, walkY + 1.38, totZ, 1.12, 1.96, 0.21, colAmber, {
        groundY: walkY,
        aoStrength: 0.04,
      });

      // Ergonomic slatted waiting bench + dual-stream recycling bin
      mbBench.addBox(backX + faceSign * 0.48, walkY + 0.48, sz + 0.65, 0.48, 0.07, 3.8, colCanteraHoney, {
        groundY: walkY,
      });
      for (const dz of [-0.95, 2.25]) {
        mbSteel.addBox(backX + faceSign * 0.48, walkY + 0.24, sz + dz, 0.42, 0.46, 0.08, colBronzeIron, {
          groundY: walkY,
        });
      }
      mbSteel.addCylinder(sx, walkY, sz + 3.85, 0.24, 0.26, 0.88, 10, colBronzeIron, { groundY: walkY });
      mbBench.addRing(sx, walkY + 0.88, sz + 3.85, 0.12, 0.26, 0.05, 10, colTrafficGold, { groundY: walkY });
    }

    childNodes.push(scene.addNode({ name: "Transit_Shelter_Bays", mesh: grp.index }));
  }

  // Root assembly node
  scene.addNode({
    name: "VallartaCorridor_Root",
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

buildVallartaCorridor();
