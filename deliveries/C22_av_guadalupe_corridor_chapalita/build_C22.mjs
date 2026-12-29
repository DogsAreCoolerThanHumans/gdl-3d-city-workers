#!/usr/bin/env node
/**
 * Wave-3 Corridor Shard Builder: C22 — Av. Guadalupe Corredor Arbolado Chapalita-Patria
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Contributor: agyr
 *
 * Architectural scope (38 x 15 x 175 m, centered at XZ = 0,0, grounded at Y = 0.000 m):
 *   - Four_Lane_Arterial_Deck: 38 x 175 m grounded corridor base, split 4-lane asphalt arterial
 *     carriageways with crown camber, lane dividers, 3 brick-and-cantera speed-table crosswalks,
 *     and wide neighborhood retail sidewalks.
 *   - Planted_Tree_Median: 6.8 m wide landscaped central park median with undulating lawn berms,
 *     meandering brick jogging path, pedestrian refuge islands, and stone garden walls.
 *   - North_Neighborhood_Plaza_Row: Chapalita / Jardines de Guadalupe stucco-and-cantera commercial
 *     plazas with arched ground-floor shaded walkways, barrel-tile roofs, and a 14.65 m corner block.
 *   - South_Brick_Retail_Row: Warm exposed-brick (ladrillo aparente) retail & restaurant strip
 *     plazas with cantilevered concrete sun-canopies, timber louvers, and Warm evening storefronts.
 *   - Laurel_And_Primavera_Trees: 24 mature Laurel de la India (emerald) and blooming Primavera
 *     (warm golden-amber blossom) trees arching over the central median and sidewalks.
 *   - Transit_Parabus_Shelters: 4 contemporary Guadalajara Parabus transit shelters with curved
 *     canopies, Zero-Blue warm route-map totems, and slatted timber benches.
 *   - Sidewalk_Planter_Curbs: Raised brick-and-cantera sidewalk planter beds with ornamental
 *     greenery and corner pedestrian protection bollards.
 *   - Arterial_Amber_Lamps: 12 double-arm central boulevard light masts + 16 pedestrian sidewalk
 *     amber lampposts.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueRaw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueRaw.shards || []).find((s) => s.id === "C22");
if (!entry) {
  throw new Error("Shard C22 not found in WORK_QUEUE.json");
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

function buildC22() {
  const scene = new GltfSceneBuilder("C22_Av_Guadalupe_Corridor_Chapalita");

  // Warm Zero-Blue Chapalita Boulevard PBR Materials
  const matRoadStone = scene.addMaterial("Asfalto_Y_Cantera_Guadalupe", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.88,
  });
  const matStuccoCantera = scene.addMaterial("Enjarre_Crema_Plazas_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matWarmBrick = scene.addMaterial("Ladrillo_Aparente_Teja_Barro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.76,
  });
  const matDarkSteel = scene.addMaterial("Acero_Urbano_Parabus_Y_Postes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.76,
    roughnessFactor: 0.36,
  });
  const matBotanical = scene.addMaterial("Follaje_Laurel_Y_Primavera", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matAmberGlow = scene.addMaterial("Luminaria_Boulevard_Ambar", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.95, 0.58, 0.16],
  });

  // Palette from WORK_QUEUE.json: ["#3E6B42", "#D9B996", "#C97C44", "#4A4642", "#2D6A4F", "#FFB74D"]
  const colLawnGreen = hexToLinear("#3E6B42");
  const colCantera = hexToLinear("#D9B996");
  const colCanteraLight = hexToLinear("#E7CFAF");
  const colCanteraDark = hexToLinear("#B69573");
  const colBrick = hexToLinear("#C97C44");
  const colBrickDeep = hexToLinear("#A85B2B");
  const colAsphalt = hexToLinear("#4A4642");
  const colAsphaltDark = hexToLinear("#363330");
  const colLaurel = hexToLinear("#2D6A4F");
  const colPrimaveraGold = hexToLinear("#FFB74D");
  const colPrimaveraRich = hexToLinear("#E89B2D");
  const colTimber = hexToLinear("#6E4B30");
  const colSteel = hexToLinear("#2E2B28");

  const childNodes = [];

  // =========================================================================
  // 1. Four_Lane_Arterial_Deck (38 x 175 m grounded base + split 4-lane carriageways & sidewalks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Four_Lane_Arterial_Deck");
    const mb = grp.addPrimitive(matRoadStone, "four_lane_carriageways_and_sidewalks");

    // Full 38.0 x 175.0 m structural ground bed strictly resting at Y = 0.000 m (X in [-19,+19], Z in [-87.5,+87.5])
    mb.addBox(0, 0.03, 0, 38.0, 0.06, 175.0, colAsphaltDark, { groundY: 0.0, aoStrength: 0.18 });

    // Twin Two-Lane Arterial Carriageways: X in [-10.8, -3.4] and X in [+3.4, +10.8]
    for (const side of [-1, 1]) {
      const xMin = side < 0 ? -10.8 : 3.4;
      const xMax = side < 0 ? -3.4 : 10.8;
      const xMid = (xMin + xMax) * 0.5;
      addReliefGrid(mb, xMin, xMax, -87.3, 87.3, 15, 148, (x, z, ix, iz) => {
        const crown = 0.042 * (1.0 - Math.pow((x - xMid) / 3.7, 2));
        const isCrosswalk = Math.abs(z) < 3.2 || Math.abs(z - 79.0) < 3.2 || Math.abs(z + 79.0) < 3.2;
        const isZebra = isCrosswalk && (ix % 2 === 0);
        const isLaneDash = !isCrosswalk && Math.abs(x - xMid) < 0.35 && (iz % 5 < 2);
        const y = 0.065 + crown + (isCrosswalk ? 0.04 : 0.0);
        let c = colAsphalt;
        if (isZebra || isLaneDash) c = colCanteraLight;
        else if (isCrosswalk) c = colBrickDeep;
        return { y, rgba: shadeColor(c, 0.96 + 0.06 * ((ix + iz) % 2)) };
      });
    }

    // Generous Outer Neighborhood Sidewalks: X in [-19.0, -10.8] and [+10.8, +19.0], Y = 0.20 m
    for (const side of [-1, 1]) {
      mb.addBox(side * 14.9, 0.10, 0, 8.2, 0.20, 174.9, colCanteraDark, {
        groundY: 0.0,
        aoStrength: 0.28,
        skipBottom: true,
      });
      const sx0 = side < 0 ? -18.95 : 10.85;
      const sx1 = side < 0 ? -10.85 : 18.95;
      addReliefGrid(mb, sx0, sx1, -87.2, 87.2, 10, 116, (x, z, ix, iz) => {
        const joint = ((ix % 2 === 0) || (iz % 2 === 0)) ? -0.004 : 0.004;
        const base = ((ix + iz) % 3 === 0) ? colCantera : colCanteraLight;
        return { y: 0.204 + joint, rgba: shadeColor(base, 0.95 + 0.07 * ((ix + iz) % 2)) };
      });
      // Beveled roadway curbstones
      for (let k = 0; k < 40; k++) {
        const zc = -85.2 + k * 4.37;
        mb.addBox(side * 10.74, 0.13, zc, 0.24, 0.22, 4.26, k % 2 === 0 ? colCanteraLight : colCanteraDark, {
          groundY: 0.0,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Four_Lane_Arterial_Deck", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Planted_Tree_Median (6.8 m wide landscaped central park median + meandering brick walk)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Planted_Tree_Median");
    const mbLawn = grp.addPrimitive(matBotanical, "median_planted_berm_and_shrubs");
    const mbStone = grp.addPrimitive(matRoadStone, "median_curbs_jogging_path_and_benches");

    // Raised median curb base (X in [-3.35, +3.35], Z in [-83.5, +83.5])
    mbStone.addBox(0, 0.12, 0, 6.70, 0.18, 167.0, colCanteraDark, { groundY: 0.0, skipBottom: true });
    for (const sx of [-3.30, 3.30]) {
      mbStone.addBox(sx, 0.14, 0, 0.24, 0.22, 167.0, colCanteraLight, { groundY: 0.0 });
    }

    // Sculpted undulating botanical lawn berm with meandering brick-and-cantera central footpath!
    addReliefGrid(mbLawn, -3.16, 3.16, -83.2, 83.2, 14, 140, (x, z, ix, iz) => {
      const pathCenter = 0.72 * Math.sin(z * 0.075);
      const onPath = Math.abs(x - pathCenter) < 0.85 || Math.abs(z) < 3.4 || Math.abs(z) > 76.0;
      const berm = onPath ? 0.015 : 0.16 * Math.cos(((x - pathCenter) / 3.2) * Math.PI * 0.5);
      const c = onPath ? colBrick : ((ix + iz) % 2 === 0 ? colLawnGreen : colLaurel);
      return { y: 0.22 + Math.max(0, berm), rgba: shadeColor(c, 0.94 + 0.09 * ((ix * 3 + iz) % 3) * 0.4) };
    });

    // 10 low Chapalita cantera-and-brick median garden benches along the jogging path
    for (let b = 0; b < 10; b++) {
      const bz = -68.0 + b * 15.1;
      if (Math.abs(bz) < 5.0) continue;
      const bx = (b % 2 === 0 ? -1 : 1) * 1.85;
      mbStone.addBox(bx, 0.44, bz, 0.56, 0.42, 2.40, colCanteraLight, { groundY: 0.22, aoStrength: 0.30 });
      mbStone.addBox(bx, 0.67, bz, 0.64, 0.07, 2.50, colBrick, { groundY: 0.22 });
    }

    childNodes.push(scene.addNode({ name: "Planted_Tree_Median", mesh: grp.index }));
  }

  // =========================================================================
  // 3. North_Neighborhood_Plaza_Row (-X frontage: arched stucco plazas, tile roofs & corner block)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("North_Neighborhood_Plaza_Row");
    const mbStucco = grp.addPrimitive(matStuccoCantera, "north_chapalita_plaza_volumes_and_arcades");
    const mbTile = grp.addPrimitive(matWarmBrick, "north_plaza_terracotta_tile_roofs");
    const mbGlow = grp.addPrimitive(matAmberGlow, "north_plaza_warm_shop_windows");

    const northPlazas = [
      { z0: -85.0, z1: -55.0, h: 8.8, bays: 7, hasTileRoof: true, col: colCanteraLight },
      { z0: -53.5, z1: -20.5, h: 9.4, bays: 8, hasTileRoof: true, col: colCantera },
      { z0: -19.0, z1: 19.0, h: 10.6, bays: 9, hasTileRoof: false, col: colCanteraLight },
      { z0: 20.5, z1: 52.5, h: 9.0, bays: 7, hasTileRoof: true, col: colCantera },
      // Anchor Chapalita-Patria 4-story medical/cultural corner mid-rise reaching Y = 14.68 m!
      { z0: 54.0, z1: 85.0, h: 14.2, bays: 7, hasTileRoof: false, col: colCanteraLight },
    ];

    for (const pl of northPlazas) {
      const zMid = (pl.z0 + pl.z1) * 0.5;
      const zSpan = pl.z1 - pl.z0;

      // Main setback building mass (X in [-18.55, -14.45])
      mbStucco.addBox(-16.50, 0.20 + pl.h * 0.5, zMid, 4.10, pl.h, zSpan, pl.col, {
        groundY: 0.20,
        aoStrength: 0.34,
      });

      // Shaded ground-floor arched commercial walkway (portal de plaza comercial at X = -13.35)
      mbStucco.addArcadeRow(-13.35, 0.20, zMid, pl.bays, zSpan / pl.bays, 4.25, 0.48, 0.50, colCanteraDark, {
        yaw: Math.PI * 0.5,
        segs: 9,
        keystone: true,
        groundY: 0.20,
      });
      mbStucco.addBox(-13.95, 4.35, zMid, 1.35, 0.24, zSpan, colCantera, { groundY: 4.0 });

      // Warm evening shopfront glow windows recessed behind the arcade
      mbGlow.addBox(-14.44, 2.15, zMid, 0.08, 2.85, zSpan - 2.0, shadeColor(colPrimaveraGold, 0.76), {
        groundY: 0.20,
        aoStrength: 0.08,
      });

      // Upper-story rhythmic arched/framed office & boutique windows
      const step = zSpan / pl.bays;
      for (let b = 0; b < pl.bays; b++) {
        const bz = pl.z0 + (b + 0.5) * step;
        mbStucco.addBox(-14.40, 6.65, bz, 0.22, 2.05, 1.65, colAsphaltDark, { groundY: 4.5 });
        mbStucco.addBox(-14.34, 7.78, bz, 0.30, 0.20, 1.88, colCanteraDark, { groundY: 4.5 });
        if (pl.h > 11.0) {
          mbStucco.addBox(-14.40, 10.65, bz, 0.22, 2.05, 1.65, colAsphaltDark, { groundY: 8.5 });
          mbStucco.addBox(-14.34, 11.78, bz, 0.30, 0.20, 1.88, colCanteraDark, { groundY: 8.5 });
        }
      }

      if (pl.hasTileRoof) {
        mbTile.addPitchedTileRoof(-16.50, 0.20 + pl.h, zMid, 3.8, 1.35, zSpan - 0.4, colBrickDeep, {
          overhang: 0.24,
          tilePitch: 1.25,
          maxCourses: 18,
          groundY: 8.0,
        });
      } else {
        mbStucco.addCorniceProfile(-16.50, 0.20 + pl.h - 0.22, zMid, zSpan, 0.34, null, colCanteraDark, {
          wrapRect: [4.10, zSpan],
          height: 0.46,
          groundY: 10.0,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "North_Neighborhood_Plaza_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 4. South_Brick_Retail_Row (+X frontage: exposed warm brick retail plazas & sun canopies)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("South_Brick_Retail_Row");
    const mbBrick = grp.addPrimitive(matWarmBrick, "south_exposed_brick_retail_volumes");
    const mbConc = grp.addPrimitive(matStuccoCantera, "south_concrete_canopies_and_pilasters");
    const mbGlow = grp.addPrimitive(matAmberGlow, "south_retail_bakery_storefronts");

    const southBlocks = [
      { z0: -85.0, z1: -52.0, h: 9.6, floors: 2, col: colBrick },
      { z0: -50.5, z1: -17.5, h: 12.2, floors: 3, col: colBrickDeep },
      { z0: -16.0, z1: 16.0, h: 8.8, floors: 2, col: colBrick },
      { z0: 17.5, z1: 50.5, h: 12.8, floors: 3, col: colBrickDeep },
      { z0: 52.0, z1: 85.0, h: 10.4, floors: 2, col: colBrick },
    ];

    for (const sb of southBlocks) {
      const zMid = (sb.z0 + sb.z1) * 0.5;
      const zSpan = sb.z1 - sb.z0;

      // Main exposed brick building volume (X in [+14.3, +18.85])
      mbBrick.addBox(16.58, 0.20 + sb.h * 0.5, zMid, 4.55, sb.h, zSpan, sb.col, {
        groundY: 0.20,
        aoStrength: 0.34,
      });

      // Cantilevered architectural concrete retail walkway canopy + rhythmic brick piers
      mbConc.addBox(13.55, 3.92, zMid, 1.85, 0.24, zSpan + 0.2, colCanteraLight, { groundY: 3.5 });
      const nPiers = Math.max(5, Math.round(zSpan / 5.2));
      for (let p = 0; p <= nPiers; p++) {
        const pz = sb.z0 + (zSpan * p) / nPiers;
        mbBrick.addBox(14.05, 0.20 + sb.h * 0.5, pz, 0.56, sb.h + 0.35, 0.48, shadeColor(sb.col, 0.90), {
          groundY: 0.20,
        });
        mbConc.addCylinder(12.92, 0.20, pz, 0.18, 0.18, 3.62, 8, colCantera, { groundY: 0.20 });
      }

      // Ground-floor warm bakery/cafe glass storefronts & upper brick-framed ribbon windows
      mbGlow.addBox(14.28, 2.05, zMid, 0.08, 2.80, zSpan - 1.6, shadeColor(colPrimaveraGold, 0.75), {
        groundY: 0.20,
        aoStrength: 0.08,
      });
      for (let fl = 1; fl < sb.floors; fl++) {
        const wy = 2.6 + fl * 3.6;
        mbConc.addBox(14.20, wy - 0.95, zMid, 0.34, 0.18, zSpan - 0.6, colCanteraLight, { groundY: 4.0 });
        for (let w = 0; w < nPiers; w++) {
          const wz = sb.z0 + (w + 0.5) * (zSpan / nPiers);
          mbConc.addBox(14.24, wy, wz, 0.18, 1.72, 2.65, colAsphaltDark, { groundY: 4.0 });
        }
      }
      mbConc.addBox(16.50, 0.20 + sb.h + 0.16, zMid, 4.72, 0.32, zSpan + 0.24, colCanteraLight, { groundY: 8.0 });
    }

    childNodes.push(scene.addNode({ name: "South_Brick_Retail_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Laurel_And_Primavera_Trees (24 mature Laurel & golden-blooming Primavera avenue trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Laurel_And_Primavera_Trees");
    const mbTree = grp.addPrimitive(matBotanical, "laurel_and_golden_primavera_canopies");

    // 14 large overarching median trees (alternating deep-emerald Laurel & golden-amber Primavera!)
    for (let i = 0; i < 14; i++) {
      const tz = -78.0 + i * 12.0;
      if (Math.abs(tz) < 4.0) continue;
      const tx = (i % 2 === 0 ? -1 : 1) * 1.35;
      const isPrimavera = i % 3 === 1;
      const folCol = isPrimavera
        ? (i % 2 === 0 ? colPrimaveraGold : colPrimaveraRich)
        : (i % 2 === 0 ? colLaurel : colLawnGreen);
      mbTree.addTreeCluster(tx, 0.28, tz, 1, 0.5, 9.8 + (i % 3) * 0.9, colTimber, folCol, {
        seed: 700 + i * 41,
        trunkSegs: 8,
        canopyLatSegs: 6,
        canopyLonSegs: 10,
        groundY: 0.28,
        aoStrength: 0.24,
      });
    }

    // 12 sidewalk shade trees nested inside the North & South sidewalk planter beds
    const sideTreeZ = [-70, -44, -18, 18, 44, 70];
    for (let j = 0; j < sideTreeZ.length; j++) {
      for (const side of [-1, 1]) {
        const isPrimavera = (j + (side > 0 ? 1 : 0)) % 3 === 0;
        const folCol = isPrimavera ? colPrimaveraGold : colLaurel;
        mbTree.addTreeCluster(side * 11.65, 0.42, sideTreeZ[j], 1, 0.4, 7.6, colTimber, folCol, {
          seed: 1200 + j * 53 + (side > 0 ? 17 : 5),
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 9,
          groundY: 0.42,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Laurel_And_Primavera_Trees", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Transit_Parabus_Shelters (4 contemporary Guadalajara transit shelters with route totems)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Transit_Parabus_Shelters");
    const mbFrame = grp.addPrimitive(matDarkSteel, "parabus_steel_portals_and_benches");
    const mbMap = grp.addPrimitive(matAmberGlow, "parabus_warm_amber_route_lightboxes");

    const shelterSpots = [
      { x: -11.55, z: -31.0, dirX: 1 },
      { x: -11.55, z: 31.0, dirX: 1 },
      { x: 11.55, z: -31.0, dirX: -1 },
      { x: 11.55, z: 31.0, dirX: -1 },
    ];
    for (const sh of shelterSpots) {
      // 3 cantilevered steel portal ribs + curved shelter roof + rear windscreen + bench + lightbox
      for (const dz of [-2.1, 0.0, 2.1]) {
        mbFrame.addBox(sh.x - sh.dirX * 0.55, 0.20 + 1.32, sh.z + dz, 0.12, 2.64, 0.12, colSteel, { groundY: 0.20 });
      }
      mbFrame.addBox(sh.x, 2.86, sh.z, 1.56, 0.10, 4.80, colSteel, { groundY: 2.6 });
      mbFrame.addBox(sh.x - sh.dirX * 0.52, 1.52, sh.z - 0.55, 0.05, 1.85, 3.10, colAsphalt, { groundY: 0.4 });
      // Ergonomic transit bench
      mbFrame.addBox(sh.x - sh.dirX * 0.22, 0.66, sh.z - 0.55, 0.48, 0.07, 2.55, colBrick, { groundY: 0.20 });
      mbFrame.addBox(sh.x - sh.dirX * 0.22, 0.42, sh.z - 1.45, 0.40, 0.42, 0.10, colSteel, { groundY: 0.20 });
      mbFrame.addBox(sh.x - sh.dirX * 0.22, 0.42, sh.z + 0.35, 0.40, 0.42, 0.10, colSteel, { groundY: 0.20 });
      // Illuminated Zero-Blue warm route-map & ad totem box at shelter end
      mbFrame.addBox(sh.x - sh.dirX * 0.12, 1.48, sh.z + 2.12, 0.96, 2.30, 0.16, colSteel, { groundY: 0.20 });
      mbMap.addBox(sh.x - sh.dirX * 0.12, 1.52, sh.z + 2.21, 0.80, 1.65, 0.02, colPrimaveraGold, {
        groundY: 0.8,
        aoStrength: 0.04,
      });
    }

    childNodes.push(scene.addNode({ name: "Transit_Parabus_Shelters", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Sidewalk_Planter_Curbs (Brick-and-cantera sidewalk jardineras, shrubs & corner bollards)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sidewalk_Planter_Curbs");
    const mbBrick = grp.addPrimitive(matWarmBrick, "brick_sidewalk_planter_boxes");
    const mbCap = grp.addPrimitive(matStuccoCantera, "cantera_planter_copings_and_bollards");
    const mbShrub = grp.addPrimitive(matBotanical, "planter_ornamental_shrubs");

    const planterZ = [-70, -57, -44, -18, -7, 7, 18, 44, 57, 70];
    for (const pz of planterZ) {
      for (const side of [-1, 1]) {
        const px = side * 11.65;
        mbBrick.addBox(px, 0.20 + 0.20, pz, 1.24, 0.40, 3.60, colBrick, { groundY: 0.20, aoStrength: 0.34 });
        mbCap.addRing(px, 0.60, pz, 0.48, 0.68, 0.07, 4, colCanteraLight, { phase: Math.PI / 4, groundY: 0.5 });
        for (const dz of [-1.05, 0.0, 1.05]) {
          mbShrub.addSphere(px, 0.68, pz + dz, 0.46, 0.30, 0.48, 5, 7, colLawnGreen, { groundY: 0.5 });
        }
      }
    }

    // Pedestrian protection bollards at all 3 crosswalk sidewalk corners
    for (const cz of [-82.5, -75.5, -3.6, 3.6, 75.5, 82.5]) {
      for (const sx of [-11.15, -3.05, 3.05, 11.15]) {
        mbCap.addCylinder(sx, 0.20, cz, 0.13, 0.11, 0.78, 8, colCanteraLight, { groundY: 0.20 });
      }
    }

    childNodes.push(scene.addNode({ name: "Sidewalk_Planter_Curbs", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Arterial_Amber_Lamps (12 double-arm median boulevard masts + 16 sidewalk lampposts)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Arterial_Amber_Lamps");
    const mbPole = grp.addPrimitive(matDarkSteel, "arterial_boulevard_masts_and_pedestrian_posts");
    const mbGlow = grp.addPrimitive(matAmberGlow, "warm_amber_boulevard_luminaires");

    // 12 Double-Arm Tapered Steel Median Boulevard Masts (X = 0.0, Y -> 8.85 m)
    for (let i = 0; i < 12; i++) {
      const lz = -79.5 + i * 14.45;
      mbPole.addCylinder(0, 0.22, lz, 0.18, 0.09, 8.20, 8, colSteel, { rings: 2, groundY: 0.22 });
      for (const side of [-1, 1]) {
        const arm = [
          [0, 7.95, lz],
          [side * 1.15, 8.55, lz],
          [side * 2.35, 8.72, lz],
        ];
        mbPole.addTube(arm, 0.042, 5, colSteel, { groundY: 7.5 });
        mbPole.addBox(side * 2.45, 8.74, lz, 0.62, 0.10, 0.28, colSteel, { groundY: 8.0 });
        mbGlow.addBox(side * 2.45, 8.67, lz, 0.52, 0.05, 0.22, colPrimaveraGold, { groundY: 8.0, aoStrength: 0.03 });
      }
    }

    // 16 Pedestrian-Scale Chapalita Warm Acorn Lampposts along North & South Sidewalks
    for (let j = 0; j < 8; j++) {
      const pz = -76.0 + j * 21.7;
      for (const side of [-1, 1]) {
        const px = side * 11.25;
        mbPole.addLathe(
          px, 0.20, pz,
          [[0.22, 0], [0.18, 0.22], [0.10, 0.55], [0.065, 3.55], [0.14, 3.68]],
          8,
          colSteel,
          { groundY: 0.20 }
        );
        mbGlow.addSphere(px, 4.08, pz, 0.19, 0.25, 0.19, 6, 8, colPrimaveraGold, { groundY: 3.8, aoStrength: 0.04 });
        mbPole.addLathe(px, 4.30, pz, [[0.18, 0], [0.08, 0.10], [0.0, 0.22]], 8, colSteel, { groundY: 4.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Arterial_Amber_Lamps", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Root Node (AvGuadalupe_Root)
  // =========================================================================
  scene.addNode({
    name: "AvGuadalupe_Root",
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
    builderScript: "build_C22.mjs",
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
  console.log("Built C22:", JSON.stringify(stats));
}

buildC22();
