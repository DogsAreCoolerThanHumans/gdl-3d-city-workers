#!/usr/bin/env node
/**
 * Wave-3 Corridor Shard Builder: C04 — Av. Chapultepec Sur Camellon Cultural Bloque 1 (Hidalgo-Vallarta)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Contributor: agyr
 *
 * Architectural scope (34 x 14.5 x 150 m, centered at XZ = 0,0, grounded at Y = 0.000 m):
 *   - Twin_Roadway_And_Curbs: 34 x 150 m corridor base at Y = 0.000 m, twin north/south asphalt
 *     carriageways with crown camber, stone zebra speed-table crosswalks at Hidalgo, mid-block,
 *     and Vallarta, wide cafe sidewalks, and beveled curbstones.
 *   - Checkered_Cultural_Median: Famous 9 m wide Camellon Cultural promenade paved in Chapultepec's
 *     iconic checkered concrete-and-warm-paver grid, cultural market pergolas, and linear seating.
 *   - Jacaranda_Median_Canopy: 18 blooming violet Jacaranda and green Ficus trees arching over the
 *     central median in raised stone planters.
 *   - West_Cafe_Terrace_Block: Colonia Americana heritage mansions & brick bistros converted to
 *     sidewalk cafes with terrace awnings, outdoor bistro tables, chairs, umbrellas, and roof decks.
 *   - East_Modernist_Midrise_Row: Guadalajara modernist mid-rises (rising to Y = 14.35 m) with
 *     cantilevered concrete balconies, vertical brise-soleil fins, and gallery storefronts.
 *   - Ciclovia_Separators: Protected southbound & northbound cycle lanes with precast trapezoidal
 *     concrete separators and high-visibility orange/amber flex bollards.
 *   - String_Light_Standards: Tapered dark-steel median poles with crisscrossing catenary festival
 *     string-light cables and warm glowing amber bulbs over the promenade.
 *   - Median_Sculpture_Plinths: 5 stepped basalt/cantera exhibition plinths along the median axis
 *     showcasing distinct contemporary bronze and corten public sculptures with warm uplights.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueRaw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueRaw.shards || []).find((s) => s.id === "C04");
if (!entry) {
  throw new Error("Shard C04 not found in WORK_QUEUE.json");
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

function buildC04() {
  const scene = new GltfSceneBuilder("C04_Chapultepec_Camellon_B1_Hidalgo");

  // Warm Zero-Blue Urban Corridor Materials
  const matPavement = scene.addMaterial("Concreto_Y_Asfalto_Chapultepec", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.88,
  });
  const matArchitecture = scene.addMaterial("Mamposteria_Y_Concreto_Americana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.80,
  });
  const matTimberCorten = scene.addMaterial("Madera_Y_Terracota_Cafes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.68,
  });
  const matSteelBronze = scene.addMaterial("Acero_Y_Bronce_Escultorico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matBotanical = scene.addMaterial("Jacaranda_Y_Ficus_Camellon", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matFestivalGlow = scene.addMaterial("Luces_Calidas_Chapultepec", {
    baseColorFactor: [1, 0.90, 0.65, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.96, 0.59, 0.18],
  });

  // Palette from WORK_QUEUE.json: ["#6E5E52", "#D8914E", "#8B5E99", "#2D6A4F", "#383430", "#FFB74D"]
  const colWarmStone = hexToLinear("#6E5E52");
  const colLightConcrete = hexToLinear("#D6C6B2");
  const colCheckerDark = hexToLinear("#594D43");
  const colOchreCorten = hexToLinear("#D8914E");
  const colBrickWarm = hexToLinear("#B8663A");
  const colJacaranda = hexToLinear("#8B5E99");
  const colJacarandaLight = hexToLinear("#9E6FA8");
  const colFoliageGreen = hexToLinear("#2D6A4F");
  const colAsphalt = hexToLinear("#383430");
  const colSteelDark = hexToLinear("#2B2826");
  const colAmberGlow = hexToLinear("#FFB74D");
  const colSafetyOrange = hexToLinear("#FF6B00");
  const colCreamModern = hexToLinear("#E5D5BE");
  const colBronze = hexToLinear("#B88642");
  const colTimber = hexToLinear("#6B4A32");

  const childNodes = [];

  // =========================================================================
  // 1. Twin_Roadway_And_Curbs (34 x 150 m grounded base + twin carriageways + cafe sidewalks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Twin_Roadway_And_Curbs");
    const mb = grp.addPrimitive(matPavement, "twin_carriageways_crosswalks_and_sidewalks");

    // Full 34.0 x 150.0 m structural ground slab strictly seated at Y = 0.000 m (X in [-17,+17], Z in [-75,+75])
    mb.addBox(0, 0.03, 0, 34.0, 0.06, 150.0, colAsphalt, { groundY: 0.0, aoStrength: 0.18 });

    // Southbound (-X) & Northbound (+X) sculpted asphalt carriageways (X in [-10.8, -4.6] & [+4.6, +10.8])
    for (const dirSign of [-1, 1]) {
      const xMin = dirSign < 0 ? -10.8 : 4.6;
      const xMax = dirSign < 0 ? -4.6 : 10.8;
      const xMid = (xMin + xMax) * 0.5;
      addReliefGrid(mb, xMin, xMax, -74.9, 74.9, 10, 110, (x, z, ix, iz) => {
        const crown = 0.035 * (1.0 - Math.pow((x - xMid) / 3.1, 2));
        const isCrosswalk = Math.abs(z) < 3.0 || Math.abs(z - 68.5) < 3.0 || Math.abs(z + 68.5) < 3.0;
        const isZebraStripe = isCrosswalk && (ix % 2 === 0);
        const inBikeLane = Math.abs(x) > 8.95 && Math.abs(x) < 10.65;
        const y = 0.065 + crown + (isCrosswalk ? 0.045 : 0.0);
        let c = colAsphalt;
        if (isZebraStripe) c = colLightConcrete;
        else if (inBikeLane) c = shadeColor(colFoliageGreen, 0.85);
        else if (isCrosswalk) c = colWarmStone;
        return { y, rgba: shadeColor(c, 0.96 + 0.06 * ((ix + iz) % 2)) };
      });
    }

    // Wide West & East pedestrian cafe sidewalks (X in [-17.0, -10.8] and [+10.8, +17.0], Y = 0.20 m)
    for (const side of [-1, 1]) {
      const sx0 = side < 0 ? -16.96 : 10.82;
      const sx1 = side < 0 ? -10.82 : 16.96;
      mb.addBox(side * 13.9, 0.10, 0, 6.18, 0.20, 149.9, colWarmStone, {
        groundY: 0.0,
        aoStrength: 0.28,
        skipBottom: true,
      });
      addReliefGrid(mb, sx0, sx1, -74.8, 74.8, 8, 96, (x, z, ix, iz) => {
        const joint = ((ix % 2 === 0) || (iz % 2 === 0)) ? -0.004 : 0.004;
        const c = ((ix + iz) % 4 === 0) ? colWarmStone : colLightConcrete;
        return { y: 0.205 + joint, rgba: shadeColor(c, 0.95 + 0.07 * ((ix * 3 + iz) % 3) * 0.4) };
      });
      // Beveled sidewalk curbstones
      for (let k = 0; k < 36; k++) {
        const zc = -72.9 + k * 4.16;
        mb.addBox(side * 10.74, 0.13, zc, 0.24, 0.22, 4.06, k % 2 === 0 ? colLightConcrete : colWarmStone, {
          groundY: 0.0,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Twin_Roadway_And_Curbs", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Checkered_Cultural_Median (9.2 m wide iconic checkered promenade + book kiosks & benches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Checkered_Cultural_Median");
    const mbStone = grp.addPrimitive(matPavement, "checkered_median_deck_and_curbs");
    const mbPergola = grp.addPrimitive(matTimberCorten, "cultural_market_pergolas_and_benches");

    // Raised median structural platform (X in [-4.55, +4.55], Z in [-72.5, +72.5], Y = 0.06 -> 0.22 m)
    mbStone.addBox(0, 0.13, 0, 9.10, 0.18, 145.0, colCheckerDark, { groundY: 0.0, aoStrength: 0.28, skipBottom: true });

    // Signature Av. Chapultepec checkered concrete-and-paver relief deck!
    addReliefGrid(mbStone, -4.45, 4.45, -72.2, 72.2, 16, 128, (x, z, ix, iz) => {
      const check = (Math.floor((x + 4.5) / 1.12) + Math.floor((z + 73.0) / 1.12)) % 2 === 0;
      const border = Math.abs(x) > 3.85;
      const joint = ((ix % 2 === 0) || (iz % 2 === 0)) ? -0.003 : 0.003;
      const base = border ? colOchreCorten : (check ? colLightConcrete : colCheckerDark);
      return { y: 0.225 + joint, rgba: shadeColor(base, 0.96 + 0.06 * ((ix + iz) % 2)) };
    });

    // Median perimeter beveled curbs along X = +-4.52 m
    for (const sx of [-4.52, 4.52]) {
      mbStone.addBox(sx, 0.14, 0, 0.24, 0.22, 145.0, colLightConcrete, { groundY: 0.0 });
    }

    // 6 Cultural Artisan & Book-Walk Pergola Stalls + 12 Linear Concrete-and-Timber Promenade Benches
    const pergolaZ = [-40, -14, 14, 40];
    for (const pz of pergolaZ) {
      for (const px of [-1.75, 1.75]) {
        // 4 slender steel/timber posts + louvered sun-slat canopy + artisan display table
        for (const dx of [-0.68, 0.68]) {
          for (const dz of [-1.45, 1.45]) {
            mbPergola.addBox(px + dx, 0.22 + 1.35, pz + dz, 0.11, 2.70, 0.11, colSteelDark, { groundY: 0.22 });
          }
        }
        mbPergola.addBox(px, 0.22 + 0.44, pz, 1.24, 0.84, 2.65, colTimber, { groundY: 0.22, aoStrength: 0.34 });
        mbPergola.addBox(px, 0.22 + 0.88, pz, 1.38, 0.07, 2.82, colLightConcrete, { groundY: 0.22 });
        for (let sl = -4; sl <= 4; sl++) {
          mbPergola.addBox(px, 2.96, pz + sl * 0.34, 1.56, 0.08, 0.12, colOchreCorten, { groundY: 2.5 });
        }
      }
    }

    const benchZ = [-61, -46, -33, -19, -6, 6, 19, 33, 46, 61];
    for (const bz of benchZ) {
      for (const bx of [-2.45, 2.45]) {
        mbStone.addBox(bx, 0.42, bz, 0.62, 0.40, 2.60, colLightConcrete, { groundY: 0.22, aoStrength: 0.32 });
        mbPergola.addBox(bx, 0.65, bz, 0.68, 0.07, 2.70, colTimber, { groundY: 0.22 });
      }
    }

    childNodes.push(scene.addNode({ name: "Checkered_Cultural_Median", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Jacaranda_Median_Canopy (18 blooming violet Jacarandas & Ficus trees lining the median)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Jacaranda_Median_Canopy");
    const mbTree = grp.addPrimitive(matBotanical, "jacaranda_and_ficus_median_trees");
    const mbPlanter = grp.addPrimitive(matPavement, "raised_median_tree_planters");

    for (let i = 0; i < 9; i++) {
      const tz = -64.0 + i * 16.0;
      for (const side of [-1, 1]) {
        const tx = side * 3.15;
        const isJacaranda = (i + (side > 0 ? 1 : 0)) % 3 !== 0;
        const canopyCol = isJacaranda
          ? (i % 2 === 0 ? colJacaranda : colJacarandaLight)
          : colFoliageGreen;

        mbPlanter.addRing(tx, 0.22, tz, 0.68, 1.02, 0.38, 8, colLightConcrete, {
          groundY: 0.22,
          aoStrength: 0.30,
        });
        // Fallen violet jacaranda blossom carpet inside planter ring
        if (isJacaranda) {
          mbTree.addCylinder(tx, 0.24, tz, 0.68, 0.68, 0.06, 8, shadeColor(colJacaranda, 0.90), {
            groundY: 0.22,
          });
        }
        mbTree.addTreeCluster(
          tx,
          0.26,
          tz,
          1,
          0.4,
          9.4 + (i % 3) * 0.8,
          colTimber,
          canopyCol,
          {
            seed: 400 + i * 37 + (side > 0 ? 19 : 3),
            trunkSegs: 7,
            canopyLatSegs: 5,
            canopyLonSegs: 8,
            groundY: 0.26,
            aoStrength: 0.24,
          }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Jacaranda_Median_Canopy", mesh: grp.index }));
  }

  // =========================================================================
  // 4. West_Cafe_Terrace_Block (Colonia Americana heritage cafe mansions, awnings & bistro tables)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("West_Cafe_Terrace_Block");
    const mbBldg = grp.addPrimitive(matArchitecture, "west_americana_mansion_and_bistro_facades");
    const mbCafe = grp.addPrimitive(matTimberCorten, "cafe_awnings_tables_and_umbrellas");
    const mbGlow = grp.addPrimitive(matFestivalGlow, "west_cafe_warm_storefront_glow");

    const westPlots = [
      { z0: -73.5, z1: -51.0, h: 10.6, col: colCreamModern, style: "porfirian" },
      { z0: -50.5, z1: -26.5, h: 8.8, col: colBrickWarm, style: "bistro" },
      { z0: -26.0, z1: -2.0, h: 11.8, col: colOchreCorten, style: "porfirian" },
      { z0: 2.0, z1: 26.0, h: 9.4, col: colCreamModern, style: "bistro" },
      { z0: 26.5, z1: 50.5, h: 12.2, col: colWarmStone, style: "modern" },
      { z0: 51.0, z1: 73.5, h: 10.8, col: colBrickWarm, style: "porfirian" },
    ];

    for (const pl of westPlots) {
      const zMid = (pl.z0 + pl.z1) * 0.5;
      const zSpan = pl.z1 - pl.z0;
      const frontX = -12.60;

      // Main building mass (X in [-16.44, -12.60])
      mbBldg.addBox(-14.52, 0.20 + pl.h * 0.5, zMid, 3.84, pl.h, zSpan, pl.col, {
        groundY: 0.20,
        aoStrength: 0.34,
      });
      mbBldg.addCorniceProfile(-14.52, 0.20 + pl.h - 0.32, zMid, zSpan, 0.32, null, colLightConcrete, {
        wrapRect: [3.84, zSpan],
        height: 0.34,
        groundY: 6.0,
      });

      // Ground-floor recessed warm-lit cafe bays + upper windows & steel terrace awnings
      const nBays = Math.max(3, Math.round(zSpan / 4.4));
      const step = zSpan / nBays;
      for (let b = 0; b < nBays; b++) {
        const bz = pl.z0 + (b + 0.5) * step;
        mbBldg.addArch(frontX + 0.14, 0.20, bz, step * 0.78, 3.65, 0.32, 0.30, 9, colLightConcrete, {
          yaw: Math.PI * 0.5,
          keystone: pl.style === "porfirian",
          groundY: 0.20,
        });
        mbGlow.addBox(frontX + 0.04, 1.95, bz, 0.08, 2.75, step * 0.56, shadeColor(colAmberGlow, 0.78), {
          groundY: 0.20,
          aoStrength: 0.08,
        });

        // Upper story windows & steel Juliet guards
        mbBldg.addBox(frontX + 0.12, 6.20, bz, 0.22, 2.25, 1.56, colCheckerDark, { groundY: 4.0 });
        mbBldg.addBox(frontX + 0.16, 7.42, bz, 0.28, 0.22, 1.78, colLightConcrete, { groundY: 4.0 });
        if (pl.h > 10.2) {
          mbBldg.addBox(frontX + 0.12, 9.45, bz, 0.22, 1.95, 1.56, colCheckerDark, { groundY: 7.0 });
        }
      }

      // Cantilevered cafe terrace canopy over sidewalk (X = -12.6 -> -11.05)
      mbCafe.addBox(-11.80, 3.72, zMid, 1.60, 0.16, zSpan - 0.8, colSteelDark, { groundY: 3.0 });
      mbCafe.addBox(-11.78, 3.82, zMid, 1.52, 0.08, zSpan - 1.0, colOchreCorten, { groundY: 3.0 });

      // Sidewalk outdoor bistro cafe tables, chairs & warm terracotta market umbrellas
      const nTables = Math.max(2, Math.round(zSpan / 6.2));
      for (let t = 0; t < nTables; t++) {
        const tz = pl.z0 + (t + 0.5) * (zSpan / nTables);
        const tx = -11.55;
        mbCafe.addCylinder(tx, 0.20, tz, 0.22, 0.06, 0.74, 6, colSteelDark, { groundY: 0.20 });
        mbCafe.addCylinder(tx, 0.94, tz, 0.52, 0.52, 0.05, 10, colTimber, { groundY: 0.20 });
        // 2 cafe chairs flanking table
        for (const czOff of [-0.68, 0.68]) {
          mbCafe.addBox(tx, 0.44, tz + czOff, 0.42, 0.46, 0.42, colSteelDark, { groundY: 0.20 });
          mbCafe.addBox(tx, 0.78, tz + czOff + Math.sign(czOff) * 0.18, 0.42, 0.42, 0.06, colTimber, { groundY: 0.20 });
        }
        // Octagonal cafe umbrella on every other table
        if (t % 2 === 0) {
          mbCafe.addCylinder(tx, 0.98, tz, 0.03, 0.03, 1.52, 5, colSteelDark, { capTop: false, capBottom: false, groundY: 0.9 });
          mbCafe.addLathe(tx, 2.32, tz, [[0.98, 0], [0.52, 0.24], [0.04, 0.34], [0.0, 0.36]], 8, colBrickWarm, {
            groundY: 2.0,
          });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "West_Cafe_Terrace_Block", mesh: grp.index }));
  }

  // =========================================================================
  // 5. East_Modernist_Midrise_Row (Guadalajara modernist mid-rises up to Y = 14.35 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("East_Modernist_Midrise_Row");
    const mbMod = grp.addPrimitive(matArchitecture, "east_modernist_midrise_volumes_and_slabs");
    const mbFins = grp.addPrimitive(matTimberCorten, "brise_soleil_fins_and_balcony_soffits");
    const mbRail = grp.addPrimitive(matSteelBronze, "modernist_balcony_steel_railings");
    const mbGlow = grp.addPrimitive(matFestivalGlow, "east_gallery_bookshop_windows");

    const eastBuildings = [
      { z0: -73.5, z1: -46.0, h: 14.0, floors: 4, col: colLightConcrete, finCol: colOchreCorten },
      { z0: -45.2, z1: -16.0, h: 12.6, floors: 3, col: colCreamModern, finCol: colTimber },
      { z0: -15.2, z1: 15.2, h: 14.25, floors: 4, col: colWarmStone, finCol: colOchreCorten },
      { z0: 16.0, z1: 45.2, h: 12.4, floors: 3, col: colLightConcrete, finCol: colBrickWarm },
      { z0: 46.0, z1: 73.5, h: 14.1, floors: 4, col: colCreamModern, finCol: colTimber },
    ];

    for (const eb of eastBuildings) {
      const zMid = (eb.z0 + eb.z1) * 0.5;
      const zSpan = eb.z1 - eb.z0;
      const frontX = 12.60;

      // Main modernist block (X in [12.60, 16.92])
      mbMod.addBox(14.76, 0.20 + eb.h * 0.5, zMid, 4.32, eb.h, zSpan, eb.col, {
        groundY: 0.20,
        aoStrength: 0.34,
      });

      // Ground-floor double-height modernist colonnade + warm gallery windows
      const nCols = Math.max(4, Math.round(zSpan / 4.8));
      for (let c = 0; c <= nCols; c++) {
        const cz = eb.z0 + (zSpan * c) / nCols;
        mbMod.addCylinder(12.25, 0.20, cz, 0.24, 0.24, 3.85, 10, colLightConcrete, {
          rings: 2,
          groundY: 0.20,
        });
      }
      mbGlow.addBox(frontX - 0.04, 2.05, zMid, 0.08, 2.90, zSpan - 1.4, shadeColor(colAmberGlow, 0.72), {
        groundY: 0.20,
        aoStrength: 0.08,
      });

      // Cantilevered horizontal floor slabs & steel balcony rails on upper floors
      for (let fl = 1; fl <= eb.floors; fl++) {
        const fy = 0.20 + fl * (eb.h / eb.floors);
        mbMod.addBox(12.18, fy - 0.14, zMid, 1.15, 0.24, zSpan + 0.12, colLightConcrete, {
          groundY: 3.5,
          aoStrength: 0.26,
        });
        if (fl < eb.floors) {
          mbRail.addTube(
            [[11.66, fy + 0.92, eb.z0], [11.66, fy + 0.92, eb.z1]],
            0.028,
            5,
            colSteelDark,
            { groundY: 4.0 }
          );
          for (let p = 0; p <= 8; p++) {
            const pz = eb.z0 + (zSpan * p) / 8;
            mbRail.addCylinder(11.66, fy, pz, 0.02, 0.02, 0.92, 4, colSteelDark, {
              capTop: false,
              capBottom: false,
              groundY: 4.0,
            });
          }
        }
      }

      // Rhythmic vertical terracotta/timber brise-soleil sun fins across upper stories
      const nFins = Math.max(8, Math.round(zSpan / 1.95));
      for (let f = 0; f < nFins; f++) {
        const fz = eb.z0 + 0.6 + (f + 0.5) * ((zSpan - 1.2) / nFins);
        mbFins.addBox(12.32, 4.15 + (eb.h - 4.35) * 0.5, fz, 0.48, eb.h - 4.45, 0.12, eb.finCol, {
          groundY: 4.0,
          aoStrength: 0.24,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "East_Modernist_Midrise_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Ciclovia_Separators (Protected bike-lane concrete curbs & orange flex bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Ciclovia_Separators");
    const mbCurb = grp.addPrimitive(matPavement, "precast_ciclovia_concrete_separators");
    const mbFlex = grp.addPrimitive(matTimberCorten, "high_vis_orange_flex_bollards");
    const mbRefl = grp.addPrimitive(matFestivalGlow, "bollard_amber_reflective_collars");

    for (const side of [-1, 1]) {
      const bx = side * 8.88; // Inner edge protecting the X in [8.95..10.65] ciclovia from car lane
      for (let k = 0; k < 34; k++) {
        const bz = -64.5 + k * 3.90;
        // Skip pedestrian crosswalk openings at Z = 0 and Z = +-68.5
        if (Math.abs(bz) < 4.2 || Math.abs(bz) > 65.0) continue;

        // Precast chamfered concrete ciclovia separator block
        mbCurb.addBox(bx, 0.14, bz, 0.24, 0.13, 1.85, k % 2 === 0 ? colOchreCorten : colLightConcrete, {
          groundY: 0.07,
          aoStrength: 0.24,
        });

        // Cylindrical orange flex-bollard with double warm-amber reflective bands every 2nd separator
        if (k % 2 === 0) {
          const fx = bx;
          const fz = bz + 1.35;
          mbFlex.addCylinder(fx, 0.08, fz, 0.12, 0.11, 0.05, 8, colSteelDark, { groundY: 0.07 });
          mbFlex.addCylinder(fx, 0.13, fz, 0.052, 0.048, 0.78, 8, colSafetyOrange, { groundY: 0.08 });
          mbRefl.addCylinder(fx, 0.64, fz, 0.055, 0.054, 0.09, 8, colAmberGlow, { groundY: 0.5, aoStrength: 0.04 });
          mbRefl.addCylinder(fx, 0.78, fz, 0.054, 0.053, 0.07, 8, colAmberGlow, { groundY: 0.5, aoStrength: 0.04 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Ciclovia_Separators", mesh: grp.index }));
  }

  // =========================================================================
  // 7. String_Light_Standards (Median poles + crisscrossing catenary festival string lights)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("String_Light_Standards");
    const mbPole = grp.addPrimitive(matSteelBronze, "tapered_steel_light_standards_and_cables");
    const mbBulb = grp.addPrimitive(matFestivalGlow, "festival_catenary_amber_bulbs");

    const poleZ = [-66, -52, -39, -26, -13, 0, 13, 26, 39, 52, 66];
    for (let i = 0; i < poleZ.length; i++) {
      const pz = poleZ[i];
      for (const side of [-1, 1]) {
        const px = side * 4.10;
        mbPole.addCylinder(px, 0.22, pz, 0.14, 0.07, 6.60, 8, colSteelDark, { rings: 2, groundY: 0.22 });
        // Roadway luminaire arm
        mbPole.addTube([[px, 6.45, pz], [px + side * 0.95, 6.72, pz]], 0.032, 5, colSteelDark, { groundY: 5.0 });
        mbBulb.addBox(px + side * 0.98, 6.68, pz, 0.42, 0.08, 0.22, colAmberGlow, { groundY: 6.0, aoStrength: 0.04 });
      }

      // Transverse & diagonal crisscrossing festival catenary string-light cables across the median!
      const addFestoon = (xA, zA, xB, zB) => {
        const pts = [];
        const segs = 10;
        for (let s = 0; s <= segs; s++) {
          const t = s / segs;
          const x = xA + (xB - xA) * t;
          const z = zA + (zB - zA) * t;
          const sag = 6.35 - 0.72 * Math.sin(Math.PI * t);
          pts.push([x, sag, z]);
          if (s > 0 && s < segs) {
            mbBulb.addSphere(x, sag - 0.07, z, 0.055, 0.07, 0.055, 4, 6, colAmberGlow, {
              groundY: 5.0,
              aoStrength: 0.02,
            });
          }
        }
        mbPole.addTube(pts, 0.015, 4, colSteelDark, { groundY: 5.0 });
      };

      addFestoon(-4.10, pz, 4.10, pz);
      if (i < poleZ.length - 1) {
        const nextZ = poleZ[i + 1];
        if (i % 2 === 0) {
          addFestoon(-4.10, pz, 4.10, nextZ);
        } else {
          addFestoon(4.10, pz, -4.10, nextZ);
        }
      }
    }

    childNodes.push(scene.addNode({ name: "String_Light_Standards", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Median_Sculpture_Plinths (5 contemporary public art sculptures along Camellon axis)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Median_Sculpture_Plinths");
    const mbPlinth = grp.addPrimitive(matPavement, "stepped_basalt_sculpture_pedestals");
    const mbArt = grp.addPrimitive(matSteelBronze, "contemporary_bronze_and_corten_sculptures");
    const mbUp = grp.addPrimitive(matFestivalGlow, "plinth_warm_uplight_rings");

    const artZ = [-52.0, -26.0, 0.0, 26.0, 52.0];
    for (let idx = 0; idx < artZ.length; idx++) {
      const sz = artZ[idx];
      // Stepped monolithic basalt & cantera exhibition plinth + warm amber uplight collar
      mbPlinth.addBox(0, 0.40, sz, 2.30, 0.36, 2.30, colCheckerDark, { groundY: 0.22, aoStrength: 0.34 });
      mbPlinth.addBox(0, 0.92, sz, 1.48, 0.72, 1.48, colWarmStone, { groundY: 0.22, aoStrength: 0.30 });
      mbUp.addRing(0, 1.28, sz, 0.62, 0.72, 0.04, 16, colAmberGlow, { groundY: 1.2, aoStrength: 0.05 });

      const baseY = 1.30;
      if (idx === 0 || idx === 4) {
        // Interlocking Double-Torus Bronze Ring Sculpture
        for (const [rotYaw, tilt, rad, col] of [
          [0.3, 0.25, 0.88, colBronze],
          [1.4, -0.30, 0.72, colOchreCorten],
        ]) {
          const ringPts = [];
          for (let k = 0; k <= 24; k++) {
            const a = (TAU * k) / 24;
            const lx = rad * Math.cos(a);
            const ly = rad * Math.sin(a);
            const lz = lx * tilt;
            ringPts.push([
              lx * Math.cos(rotYaw) + lz * Math.sin(rotYaw),
              baseY + 1.05 + ly,
              sz - lx * Math.sin(rotYaw) + lz * Math.cos(rotYaw),
            ]);
          }
          mbArt.addTube(ringPts, 0.12, 10, col, { groundY: baseY });
        }
      } else if (idx === 1 || idx === 3) {
        // Barragan/Goeritz Geometric Stacked Monolith Towers
        mbArt.addBox(-0.26, baseY + 1.15, sz - 0.14, 0.48, 2.30, 0.48, colOchreCorten, { yaw: 0.22, groundY: baseY });
        mbArt.addBox(0.28, baseY + 1.55, sz + 0.16, 0.44, 3.10, 0.44, colBronze, { yaw: -0.18, groundY: baseY });
        mbArt.addSphere(0.02, baseY + 2.45, sz, 0.36, 0.36, 0.36, 10, 14, colBronze, { groundY: baseY });
      } else {
        // Central Focal Piece (Z = 0): Monumental Helical Double-Helix Bronze Totem
        for (const phase of [0, Math.PI]) {
          const hPts = [];
          for (let k = 0; k <= 24; k++) {
            const t = k / 24;
            const a = phase + t * TAU * 1.75;
            const r = 0.62 * (1.0 - 0.45 * t);
            hPts.push([r * Math.cos(a), baseY + 3.45 * t, sz + r * Math.sin(a)]);
          }
          mbArt.addTube(hPts, 0.11, 10, phase === 0 ? colBronze : colOchreCorten, { groundY: baseY });
        }
        mbArt.addSphere(0, baseY + 3.55, sz, 0.32, 0.32, 0.32, 10, 14, colAmberGlow, { groundY: baseY });
      }
    }

    childNodes.push(scene.addNode({ name: "Median_Sculpture_Plinths", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Root Node (ChapuB1_Root)
  // =========================================================================
  scene.addNode({
    name: "ChapuB1_Root",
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
    builderScript: "build_C04.mjs",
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
  console.log("Built C04:", JSON.stringify(stats));
}

buildC04();
