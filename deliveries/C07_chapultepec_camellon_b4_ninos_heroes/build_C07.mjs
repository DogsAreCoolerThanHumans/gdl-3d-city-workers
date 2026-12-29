#!/usr/bin/env node
/**
 * Wave-3 Corridor Shard Builder: C07 — Av. Chapultepec Sur Camellon Cultural Bloque 4 (Guadalupe Zuno-Ninos Heroes)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Contributor: agyr
 *
 * Architectural scope (36 x 15.5 x 155 m, centered at XZ = 0,0, grounded at Y = 0.000 m):
 *   - Flared_Boulevard_Deck: 36 x 155 m grounded boulevard base, checkered central Camellon
 *     promenade flaring toward the southern Glorieta Ninos Heroes gateway, twin asphalt
 *     carriageways with green Ciclovia lanes, 3 raised speed-table crosswalks, and sidewalks.
 *   - Gateway_Stone_Bollards: Twin 7.4 m carved cantera gateway obelisks framing the southern
 *     promenade entrance plus 24 lathed stone & cast-iron gateway protection bollards.
 *   - Dining_Pavilion_West: Contemporary steel-cantera-and-glass two/three-story gastronomic
 *     dining pavilions and a 15.25 m corner boutique design block on the West frontage.
 *   - Terracotta_Frontage_East: Escuela Tapatia & Colonia Moderna residences and art cafes
 *     with pitched terracotta barrel-tile roofs, arched loggias, and wrought-iron balconies.
 *   - Median_Garden_Parterres: 8 cantera-curbed sunken & raised botanical garden parterres
 *     with timber-topped bench walls and a central basalt mirror fountain basin.
 *   - Jacaranda_And_Tabachin_Row: 20 blooming violet Jacarandas, flame-orange Tabachines,
 *     and lush emerald Ficus shade trees arching over the boulevard.
 *   - Boulevard_Luminaires: 18 rhythmic dual-level dark-steel boulevard light standards and
 *     southern gateway catenary amber festoons.
 *   - Sidewalk_Terrace_Seating: Slatted timber outdoor dining decks, 18 bistro tables,
 *     36 chairs, octagonal canvas umbrellas, and perimeter planter dividers.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueRaw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueRaw.shards || []).find((s) => s.id === "C07");
if (!entry) {
  throw new Error("Shard C07 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Vertex-shared indexed 3D relief grid (~0.52 vertices/tri).
 */
function addReliefGrid(mb, x0, x1, z0, z1, nx, nz, evalFn) {
  const start = mb.vertexCount;
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const heights = new Float32Array((nx + 1) * (nz + 1));
  const colors = new Array((nx + 1) * (nz + 1));

  for (let iz = 0; iz <= nz; iz++) {
    const z = z0 + iz * dz;
    for (let ix = 0; ix <= nx; ix++) {
      const x = x0 + ix * dx;
      const sample = evalFn(x, z, ix, iz);
      const idx = iz * (nx + 1) + ix;
      heights[idx] = sample.y;
      colors[idx] = sample.rgba;
    }
  }

  for (let iz = 0; iz <= nz; iz++) {
    const z = z0 + iz * dz;
    for (let ix = 0; ix <= nx; ix++) {
      const x = x0 + ix * dx;
      const idx = iz * (nx + 1) + ix;
      const y = heights[idx];
      const hL = heights[iz * (nx + 1) + Math.max(0, ix - 1)];
      const hR = heights[iz * (nx + 1) + Math.min(nx, ix + 1)];
      const hD = heights[Math.max(0, iz - 1) * (nx + 1) + ix];
      const hU = heights[Math.min(nz, iz + 1) * (nx + 1) + ix];
      const spanX = (Math.min(nx, ix + 1) - Math.max(0, ix - 1)) * dx || 1;
      const spanZ = (Math.min(nz, iz + 1) - Math.max(0, iz - 1)) * dz || 1;
      const nrmX = -(hR - hL) / spanX;
      const nrmZ = -(hU - hD) / spanZ;
      mb.addVertex(x, y, z, nrmX, 1.0, nrmZ, x * 0.35, z * 0.35, colors[idx]);
    }
  }

  const stride = nx + 1;
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = start + iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      mb.addQuad(a, c, d, b);
    }
  }
}

function buildC07() {
  const scene = new GltfSceneBuilder("C07_Chapultepec_Camellon_B4_Ninos_Heroes");

  // Warm Zero-Blue Southern Chapultepec Gateway Materials
  const matBoulevardStone = scene.addMaterial("Cantera_Y_Asfalto_Chapultepec_Sur", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.86,
  });
  const matCanteraModern = scene.addMaterial("Cantera_Clara_Pabellones", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matTerracottaWood = scene.addMaterial("Teja_Y_Madera_Terrazas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.72,
  });
  const matGraphiteSteel = scene.addMaterial("Acero_Grafito_Luminarias_Y_Marcos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.35,
  });
  const matBotanical = scene.addMaterial("Jacaranda_Y_Tabachin_Follaje", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matWarmAmber = scene.addMaterial("Iluminacion_Ambar_Pabellones", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.95, 0.58, 0.16],
  });

  // Palette from WORK_QUEUE.json: ["#D9C5A8", "#B8845B", "#865A94", "#3B6B42", "#2F2C29", "#FF6B00"]
  const colCantera = hexToLinear("#D9C5A8");
  const colCanteraBright = hexToLinear("#E7D6BC");
  const colTerracotta = hexToLinear("#B8845B");
  const colTejaRoof = hexToLinear("#BD5732");
  const colJacaranda = hexToLinear("#865A94");
  const colGardenGreen = hexToLinear("#3B6B42");
  const colEmerald = hexToLinear("#2D6A4F");
  const colGraphite = hexToLinear("#2F2C29");
  const colAsphalt = hexToLinear("#3B3733");
  const colTabachinOrange = hexToLinear("#FF6B00");
  const colAmberGlow = hexToLinear("#FFB74D");
  const colTimber = hexToLinear("#754E30");

  const childNodes = [];

  // Helper returning half-width of the flared southern gateway median at coordinate Z in [-74, +74]
  const medianHalfWidthAt = (z) => {
    // Flares gracefully from 4.80 m along main block out to 6.45 m approaching Glorieta Ninos Heroes (Z -> -74)
    if (z < -42.0) {
      const t = Math.min(1.0, (-42.0 - z) / 32.0);
      return 4.80 + 1.65 * (t * t);
    }
    return 4.80;
  };

  // =========================================================================
  // 1. Flared_Boulevard_Deck (36 x 155 m grounded base + flared median + twin carriageways)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Flared_Boulevard_Deck");
    const mb = grp.addPrimitive(matBoulevardStone, "flared_promenade_carriageways_and_sidewalks");

    // Full 36.0 x 155.0 m structural ground bed strictly seated at Y = 0.000 m (X in [-18,+18], Z in [-77.5,+77.5])
    mb.addBox(0, 0.03, 0, 36.0, 0.06, 155.0, colGraphite, { groundY: 0.0, aoStrength: 0.18 });

    // Sculpted Boulevard Surface spanning X in [-11.6, +11.6], Z in [-77.2, +77.2] (flared median + twin carriageways!)
    addReliefGrid(mb, -11.6, 11.6, -77.2, 77.2, 40, 148, (x, z, ix, iz) => {
      const mHW = medianHalfWidthAt(z);
      const inMedian = Math.abs(x) <= mHW && Math.abs(z) <= 74.0;
      const isCrosswalk = Math.abs(z) < 3.0 || Math.abs(z - 71.0) < 3.0 || Math.abs(z + 71.0) < 3.0;
      const inBikeLane = Math.abs(x) > 9.95 && Math.abs(x) < 11.45;

      if (inMedian) {
        const check = (Math.floor((x + 8.0) / 1.15) + Math.floor((z + 78.0) / 1.15)) % 2 === 0;
        const onRim = Math.abs(Math.abs(x) - mHW) < 0.45;
        const base = onRim ? colTerracotta : (check ? colCanteraBright : shadeColor(colAsphalt, 1.35));
        return { y: 0.23, rgba: shadeColor(base, 0.95 + 0.07 * ((ix + iz) % 2)) };
      }

      const roadMid = Math.sign(x) * ((mHW + 11.6) * 0.5);
      const crown = 0.032 * Math.max(0, 1.0 - Math.pow((x - roadMid) / 3.4, 2));
      const y = 0.065 + crown + (isCrosswalk ? 0.045 : 0.0);
      let c = colAsphalt;
      if (isCrosswalk && (ix % 2 === 0)) c = colCanteraBright;
      else if (inBikeLane) c = colEmerald;
      else if (isCrosswalk) c = colTerracotta;
      return { y, rgba: shadeColor(c, 0.96 + 0.06 * ((ix + iz) % 2)) };
    });

    // Wide West & East Sidewalks (X in [-18.0, -11.6] and [+11.6, +18.0], Y = 0.20 m)
    for (const side of [-1, 1]) {
      mb.addBox(side * 14.8, 0.10, 0, 6.4, 0.20, 154.9, colTerracotta, { groundY: 0.0, skipBottom: true });
      const sx0 = side < 0 ? -17.95 : 11.65;
      const sx1 = side < 0 ? -11.65 : 17.95;
      addReliefGrid(mb, sx0, sx1, -77.1, 77.1, 8, 104, (x, z, ix, iz) => {
        const joint = ((ix % 2 === 0) || (iz % 2 === 0)) ? -0.004 : 0.004;
        const base = ((ix + iz) % 3 === 0) ? colCantera : colCanteraBright;
        return { y: 0.204 + joint, rgba: shadeColor(base, 0.95 + 0.07 * ((ix + iz) % 2)) };
      });
      for (let k = 0; k < 36; k++) {
        const zc = -75.0 + k * 4.28;
        mb.addBox(side * 11.55, 0.13, zc, 0.24, 0.22, 4.18, k % 2 === 0 ? colCanteraBright : colTerracotta, {
          groundY: 0.0,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Flared_Boulevard_Deck", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Gateway_Stone_Bollards (Twin Ninos Heroes gateway obelisk pylons + 26 stone bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Gateway_Stone_Bollards");
    const mbStone = grp.addPrimitive(matCanteraModern, "twin_gateway_obelisk_pylons_and_bollards");
    const mbBronze = grp.addPrimitive(matGraphiteSteel, "obelisk_plaques_and_bollard_chains");
    const mbGlow = grp.addPrimitive(matWarmAmber, "gateway_obelisk_crown_uplights");

    // Twin Monumental Southern Gateway Obelisk Pylons facing Glorieta Ninos Heroes (Z = -68.5 m, Y -> 7.65 m)
    for (const sx of [-3.65, 3.65]) {
      const oz = -68.5;
      mbStone.addBox(sx, 0.23 + 0.35, oz, 2.20, 0.70, 2.20, colTerracotta, { groundY: 0.23, aoStrength: 0.34 });
      mbStone.addBox(sx, 0.93 + 0.65, oz, 1.56, 1.30, 1.56, colCantera, { groundY: 0.8, aoStrength: 0.30 });
      mbBronze.addBox(sx, 1.58, oz - 0.80, 0.96, 0.62, 0.04, colGraphite, { groundY: 1.2 });
      mbGlow.addRing(sx, 2.24, oz, 0.56, 0.72, 0.05, 8, colAmberGlow, { groundY: 2.2, aoStrength: 0.03 });
      // Tapered fluted/faceted stone obelisk shaft
      mbStone.addLathe(
        sx, 2.25, oz,
        [
          [0.64, 0.00],
          [0.58, 0.28],
          [0.36, 4.45],
          [0.42, 4.60],
          [0.00, 5.35],
        ],
        4,
        colCanteraBright,
        { phase: Math.PI / 4, groundY: 2.2, aoStrength: 0.22 }
      );
    }

    // Semicircular Arc of 14 Lathed Cantera & Cast-Iron Gateway Bollards at South Flared Entry + 12 at North Entry
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      const bx = -5.85 + 11.70 * t;
      const bz = -72.8 - 1.1 * Math.sin(Math.PI * t);
      mbStone.addLathe(
        bx, 0.23, bz,
        [[0.22, 0], [0.20, 0.18], [0.15, 0.64], [0.19, 0.74], [0.13, 0.88], [0.0, 0.96]],
        12,
        colCanteraBright,
        { groundY: 0.23 }
      );
    }
    for (let j = 0; j < 12; j++) {
      const bx = -4.40 + (8.80 * j) / 11;
      const bz = j < 6 ? 73.2 : -2.8 + (j % 2) * 5.6;
      const px = j < 6 ? bx : (j % 4 < 2 ? -4.55 : 4.55);
      mbStone.addLathe(
        px, 0.23, bz,
        [[0.21, 0], [0.19, 0.16], [0.14, 0.62], [0.18, 0.72], [0.0, 0.90]],
        12,
        colCantera,
        { groundY: 0.23 }
      );
    }

    childNodes.push(scene.addNode({ name: "Gateway_Stone_Bollards", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Dining_Pavilion_West (Contemporary glass-steel-cantera dining pavilions & 15.25m hotel)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Dining_Pavilion_West");
    const mbCantera = grp.addPrimitive(matCanteraModern, "west_dining_pavilion_cantera_frames");
    const mbSteel = grp.addPrimitive(matGraphiteSteel, "west_pavilion_steel_mullions_and_pergolas");
    const mbWood = grp.addPrimitive(matTerracottaWood, "west_pavilion_soffits_and_louvers");
    const mbGlow = grp.addPrimitive(matWarmAmber, "west_dining_warm_glazed_interiors");

    const westPavilions = [
      { z0: -75.0, z1: -48.0, h: 10.6, floors: 2, col: colCanteraBright },
      { z0: -46.5, z1: -16.5, h: 9.2, floors: 2, col: colCantera },
      { z0: -15.0, z1: 15.0, h: 11.4, floors: 3, col: colCanteraBright },
      { z0: 16.5, z1: 46.5, h: 9.6, floors: 2, col: colCantera },
      // Guadalupe Zuno North-West Corner Boutique Design Hotel rising cleanly to Y = 15.25 m!
      { z0: 48.0, z1: 75.0, h: 14.95, floors: 4, col: colCanteraBright },
    ];

    for (const pv of westPavilions) {
      const zMid = (pv.z0 + pv.z1) * 0.5;
      const zSpan = pv.z1 - pv.z0;
      const frontX = -13.30;

      // Main contemporary architectural block (X in [-17.85, -13.30])
      mbCantera.addBox(-15.58, 0.20 + pv.h * 0.5, zMid, 4.55, pv.h, zSpan, pv.col, {
        groundY: 0.20,
        aoStrength: 0.32,
      });

      // Double-height warm backlit bistro glazing + dark-steel structural I-beam portal frames
      mbGlow.addBox(frontX + 0.04, 2.40, zMid, 0.10, 4.10, zSpan - 1.4, shadeColor(colAmberGlow, 0.78), {
        groundY: 0.20,
        aoStrength: 0.06,
      });
      const nBays = Math.max(4, Math.round(zSpan / 4.8));
      for (let b = 0; b <= nBays; b++) {
        const bz = pv.z0 + (zSpan * b) / nBays;
        mbSteel.addBox(frontX + 0.22, 0.20 + pv.h * 0.5, bz, 0.44, pv.h, 0.20, colGraphite, { groundY: 0.20 });
      }

      // Cantilevered Second-Story Dining Sky-Terrace Slab & Timber Soffit
      mbCantera.addBox(-12.75, 4.55, zMid, 1.55, 0.26, zSpan + 0.2, colCanteraBright, { groundY: 4.0 });
      mbWood.addBox(-12.72, 4.40, zMid, 1.46, 0.06, zSpan - 0.2, colTimber, { groundY: 4.0 });
      mbSteel.addTube([[-12.04, 5.58, pv.z0], [-12.04, 5.58, pv.z1]], 0.03, 5, colGraphite, { groundY: 4.5 });

      // Upper-story architectural sun-louvers & recessed terrace glazing
      for (let fl = 1; fl < pv.floors; fl++) {
        const wy = 3.2 + fl * 3.5;
        mbGlow.addBox(frontX + 0.05, wy + 1.2, zMid, 0.08, 2.1, zSpan - 2.2, shadeColor(colAmberGlow, 0.65), {
          groundY: 5.0,
          aoStrength: 0.08,
        });
        mbCantera.addBox(-15.40, 0.20 + pv.h - 0.14, zMid, 4.90, 0.28, zSpan + 0.2, colCanteraBright, { groundY: 8.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Dining_Pavilion_West", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Terracotta_Frontage_East (Escuela Tapatia residences & cafes with pitched tile roofs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Terracotta_Frontage_East");
    const mbWall = grp.addPrimitive(matCanteraModern, "east_escuela_tapatia_stucco_and_stone_houses");
    const mbTile = grp.addPrimitive(matTerracottaWood, "east_pitched_terracotta_tile_roofs_and_doors");
    const mbIron = grp.addPrimitive(matGraphiteSteel, "east_wrought_iron_balconies_and_fences");

    const eastHomes = [
      { z0: -75.0, z1: -55.0, h: 7.8, col: colCanteraBright },
      { z0: -54.0, z1: -33.0, h: 8.8, col: colTerracotta },
      { z0: -32.0, z1: -11.0, h: 7.4, col: colCantera },
      { z0: -10.0, z1: 11.0, h: 9.4, col: colCanteraBright },
      { z0: 12.0, z1: 33.0, h: 8.2, col: colTerracotta },
      { z0: 34.0, z1: 54.0, h: 9.0, col: colCantera },
      { z0: 55.0, z1: 75.0, h: 8.5, col: colCanteraBright },
    ];

    for (const eh of eastHomes) {
      const zMid = (eh.z0 + eh.z1) * 0.5;
      const zSpan = eh.z1 - eh.z0;
      const frontX = 13.30;

      // Main house volume (X in [+13.30, +17.75])
      mbWall.addBox(15.52, 0.20 + eh.h * 0.5, zMid, 4.45, eh.h, zSpan, eh.col, {
        groundY: 0.20,
        aoStrength: 0.34,
      });

      // Pitched Terracotta Barrel-Tile Roof (kept strictly inside X <= +18.0 m!)
      mbTile.addPitchedTileRoof(15.52, 0.20 + eh.h, zMid, 3.95, 1.45, zSpan - 0.3, colTejaRoof, {
        overhang: 0.22,
        tilePitch: 1.20,
        maxCourses: 16,
        groundY: 7.0,
      });

      // Arched Escuela Tapatia garden loggia & carved timber portals + upper iron balconies
      const nBays = 4;
      const step = zSpan / nBays;
      for (let b = 0; b < nBays; b++) {
        const bz = eh.z0 + (b + 0.5) * step;
        mbWall.addArch(frontX - 0.12, 0.20, bz, 3.10, 3.55, 0.38, 0.36, 9, colCantera, {
          yaw: Math.PI * 0.5,
          keystone: true,
          groundY: 0.20,
        });
        mbTile.addBox(frontX - 0.02, 1.85, bz, 0.12, 2.85, 1.85, colTimber, { groundY: 0.20 });

        mbWall.addBox(frontX - 0.36, 4.85, bz, 0.72, 0.14, 1.95, colCanteraBright, { groundY: 4.5 });
        mbTile.addBox(frontX - 0.02, 6.00, bz, 0.12, 2.15, 1.32, colTimber, { groundY: 4.8 });
        mbIron.addTube(
          [[frontX, 5.82, bz - 0.90], [frontX - 0.68, 5.82, bz - 0.90], [frontX - 0.68, 5.82, bz + 0.90], [frontX, 5.82, bz + 0.90]],
          0.024,
          5,
          colGraphite,
          { groundY: 4.8 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Terracotta_Frontage_East", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Median_Garden_Parterres (8 cantera-curbed parterre islands + central mirror fountain)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Median_Garden_Parterres");
    const mbStone = grp.addPrimitive(matCanteraModern, "median_parterre_curbs_and_fountain_basin");
    const mbWood = grp.addPrimitive(matTerracottaWood, "parterre_integrated_timber_bench_tops");
    const mbGrass = grp.addPrimitive(matBotanical, "parterre_ornamental_mounds_and_agaves");

    const parterreZ = [-56, -41, -26, -12, 12, 26, 41, 56];
    for (const pz of parterreZ) {
      const pw = pz < -45 ? 4.6 : 3.6;
      mbStone.addBox(0, 0.23 + 0.22, pz, pw, 0.44, 8.6, colCantera, { groundY: 0.23, aoStrength: 0.30 });
      addReliefGrid(mbGrass, -pw * 0.44, pw * 0.44, pz - 3.9, pz + 3.9, 8, 12, (x, z, ix, iz) => {
        const mound = 0.24 * Math.cos((x / (pw * 0.5)) * Math.PI * 0.5) * Math.cos(((z - pz) / 4.2) * Math.PI * 0.5);
        return {
          y: 0.66 + Math.max(0, mound),
          rgba: shadeColor((ix + iz) % 2 === 0 ? colGardenGreen : colEmerald, 0.94 + 0.08 * (ix % 2)),
        };
      });
      // Flanking cantilevered timber lounge seat strips along each parterre
      for (const sx of [-pw * 0.5 - 0.16, pw * 0.5 + 0.16]) {
        mbWood.addBox(sx, 0.64, pz, 0.42, 0.07, 6.4, colTimber, { groundY: 0.4 });
      }
    }

    // Central Circular Basalt & Cantera Mirror Fountain at (0, 0.23, 0)
    mbStone.addLathe(
      0, 0.23, 0,
      [
        [3.35, 0.00],
        [3.35, 0.46],
        [2.95, 0.50],
        [2.88, 0.28],
        [0.85, 0.28],
        [0.78, 1.05],
        [1.45, 1.25],
        [0.00, 1.28],
      ],
      20,
      colCanteraBright,
      { groundY: 0.23 }
    );

    childNodes.push(scene.addNode({ name: "Median_Garden_Parterres", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Jacaranda_And_Tabachin_Row (22 blooming violet Jacarandas & flame-orange Tabachines)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Jacaranda_And_Tabachin_Row");
    const mbTree = grp.addPrimitive(matBotanical, "jacaranda_tabachin_and_ficus_avenue_trees");

    for (let i = 0; i < 11; i++) {
      const tz = -63.0 + i * 12.6;
      if (Math.abs(tz) < 4.5) continue;
      for (const side of [-1, 1]) {
        const tx = side * (medianHalfWidthAt(tz) - 1.15);
        const kind = (i + (side > 0 ? 1 : 0)) % 3;
        const canopyCol = kind === 0 ? colJacaranda : (kind === 1 ? colTabachinOrange : colGardenGreen);
        mbTree.addTreeCluster(tx, 0.25, tz, 1, 0.45, 9.6 + (i % 3) * 0.7, colTimber, canopyCol, {
          seed: 2200 + i * 43 + (side > 0 ? 19 : 7),
          trunkSegs: 8,
          canopyLatSegs: 6,
          canopyLonSegs: 10,
          groundY: 0.25,
          aoStrength: 0.24,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Jacaranda_And_Tabachin_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Boulevard_Luminaires (18 dual-level dark-steel luminaires + gateway festoon lights)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Boulevard_Luminaires");
    const mbPole = grp.addPrimitive(matGraphiteSteel, "dual_level_boulevard_light_standards");
    const mbGlow = grp.addPrimitive(matWarmAmber, "warm_amber_boulevard_luminaires_and_bulbs");

    for (let i = 0; i < 9; i++) {
      const lz = -66.0 + i * 16.5;
      const mHW = medianHalfWidthAt(lz);
      for (const side of [-1, 1]) {
        const lx = side * (mHW - 0.35);
        mbPole.addCylinder(lx, 0.23, lz, 0.14, 0.075, 7.10, 10, colGraphite, { rings: 2, groundY: 0.23 });
        // Upper roadway luminaire arm + lower promenade pedestrian luminaire arm
        mbPole.addTube([[lx, 6.90, lz], [lx + side * 1.25, 7.22, lz]], 0.036, 5, colGraphite, { groundY: 6.5 });
        mbGlow.addBox(lx + side * 1.32, 7.18, lz, 0.48, 0.07, 0.22, colAmberGlow, { groundY: 7.0, aoStrength: 0.03 });

        mbPole.addTube([[lx, 4.15, lz], [lx - side * 0.82, 4.32, lz]], 0.028, 5, colGraphite, { groundY: 4.0 });
        mbGlow.addCylinder(lx - side * 0.86, 4.24, lz, 0.14, 0.16, 0.08, 10, colAmberGlow, { groundY: 4.0, aoStrength: 0.03 });
      }
    }

    // Southern Flared Gateway Overhead Catenary String Lights welcoming visitors from Ninos Heroes
    for (const fz of [-66.0, -58.0, -50.0]) {
      const hw = medianHalfWidthAt(fz) - 0.35;
      const pts = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const x = -hw + 2 * hw * t;
        const y = 6.20 - 0.72 * Math.sin(Math.PI * t);
        pts.push([x, y, fz]);
        if (s > 0 && s < 12) {
          mbGlow.addSphere(x, y - 0.07, fz, 0.055, 0.07, 0.055, 5, 7, colAmberGlow, { groundY: 5.0, aoStrength: 0.02 });
        }
      }
      mbPole.addTube(pts, 0.015, 4, colGraphite, { groundY: 5.0 });
    }

    childNodes.push(scene.addNode({ name: "Boulevard_Luminaires", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Sidewalk_Terrace_Seating (Slatted dining decks, 18 bistro tables, 36 chairs & umbrellas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Terrace_Seating");
    const mbWood = grp.addPrimitive(matTerracottaWood, "terrace_timber_decks_tables_and_umbrellas");
    const mbSteel = grp.addPrimitive(matGraphiteSteel, "terrace_bistro_chair_frames_and_planters");
    const mbPlant = grp.addPrimitive(matBotanical, "terrace_divider_greenery");

    const deckZ = [-62, -32, 0, 32, 62];
    for (const dz of deckZ) {
      // West gastronomic sidewalk timber terrace deck + perimeter herb planter rail
      mbWood.addBox(-12.45, 0.24, dz, 1.50, 0.08, 14.5, colTimber, { groundY: 0.20 });
      mbSteel.addBox(-11.78, 0.50, dz, 0.22, 0.52, 14.5, colGraphite, { groundY: 0.20 });
      mbPlant.addBox(-11.78, 0.84, dz, 0.26, 0.24, 14.1, colGardenGreen, { groundY: 0.6 });

      for (const offZ of [-4.6, 0.0, 4.6]) {
        const tz = dz + offZ;
        const tx = -12.45;
        mbSteel.addCylinder(tx, 0.28, tz, 0.20, 0.05, 0.72, 8, colGraphite, { groundY: 0.24 });
        mbWood.addCylinder(tx, 1.00, tz, 0.48, 0.48, 0.05, 12, colCanteraBright, { groundY: 0.9 });
        for (const czSign of [-0.66, 0.66]) {
          mbSteel.addBox(tx, 0.50, tz + czSign, 0.40, 0.44, 0.40, colGraphite, { groundY: 0.24 });
          mbWood.addBox(tx, 0.84, tz + czSign * 1.24, 0.40, 0.40, 0.06, colTimber, { groundY: 0.6 });
        }
        if (offZ !== 0) {
          mbSteel.addCylinder(tx, 1.04, tz, 0.03, 0.03, 1.48, 6, colGraphite, { groundY: 1.0 });
          mbWood.addLathe(tx, 2.38, tz, [[0.96, 0], [0.50, 0.24], [0.04, 0.34], [0.0, 0.36]], 8, colTejaRoof, {
            groundY: 2.2,
          });
        }
      }
    }

    // East art-cafe sidewalk tables
    for (const ez of [-44, 0, 44]) {
      const tx = 12.35;
      mbSteel.addCylinder(tx, 0.20, ez, 0.20, 0.05, 0.74, 8, colGraphite, { groundY: 0.20 });
      mbWood.addCylinder(tx, 0.94, ez, 0.50, 0.50, 0.05, 12, colTimber, { groundY: 0.8 });
      mbSteel.addCylinder(tx, 0.98, ez, 0.03, 0.03, 1.48, 6, colGraphite, { groundY: 0.9 });
      mbWood.addLathe(tx, 2.32, ez, [[0.95, 0], [0.48, 0.24], [0.0, 0.35]], 8, colCanteraBright, { groundY: 2.2 });
    }

    childNodes.push(scene.addNode({ name: "Sidewalk_Terrace_Seating", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Root Node (ChapuB4_Root)
  // =========================================================================
  scene.addNode({
    name: "ChapuB4_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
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
    builderScript: "build_C07.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C07:", JSON.stringify(stats));
}

buildC07();
