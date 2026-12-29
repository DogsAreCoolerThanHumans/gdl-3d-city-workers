#!/usr/bin/env node
/**
 * Wave-3 Landmark Shard Builder: L49 - Torre Cubo Puerta de Hierro (Carme Pinos)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Carme Pinos Contemporary Icon, Puerta de Hierro, Guadalajara/Zapopan,
 * 47.6 x 73.2 x 47.6 m, grounded strictly at Y = 0.0000 m):
 *   - Folded travertine & basalt entry plaza (Y = 0.0000 m) with sunken reflecting garden court,
 *     angular pedestrian access bridges, and open breezy undercroft beneath the cantilevered slabs
 *   - Soaring 72.8 m open-air Central Bioclimatic Atrium chimney framed by 3 monolithic board-formed
 *     concrete service cores (120 deg pinwheel symmetry), curved inner glass rings & 9 skybridges
 *   - Three 17-story Pinwheeling Cantilevered Office Slab Clusters (Slab A, Slab B, Slab C) with
 *     staggered triple-height cross-ventilation sky-loggia voids & white concrete slab ribbons
 *   - Dynamic warm-cedar & bronze diagonal/horizontal louvered brise-soleil latticework skin
 *   - 9 cantilevered triple-height sky-garden terraces with timber decks, glass rails & greenery
 *   - Warm architectural LED crown bands, sky-loggia soffit coves & plaza light totems
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "L49";
const BUILDER_NAME = "build_L49.mjs";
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

/**
 * Rotate local (lx, ly, lz) around Y by wingAzimuth (compatible with addBox opts.yaw = wingAzimuth)
 */
function xformWing(lx, ly, lz, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [lx * c + lz * s, ly, -lx * s + lz * c];
}

function buildTorreCubo() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L49_Torre_Cubo_Puerta_De_Hierro");

  // Strictly Zero-Blue Contemporary Architectural PBR Materials
  const matWhiteConcrete = scene.addMaterial("Concreto_Blanco_Aparente_Pinos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matCoreConcrete = scene.addMaterial("Nucleos_Concreto_Y_Granito", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.86,
  });
  const matCedarBrise = scene.addMaterial("Celosia_Madera_Calida_Cube", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.62,
  });
  const matBronzeSteel = scene.addMaterial("Acero_Bronce_Parteluces", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.30,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Bioclimatico_Bronce", {
    baseColorFactor: [0.36, 0.31, 0.26, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.09,
    doubleSided: true,
  });
  const matSkyGarden = scene.addMaterial("Vegetacion_Terrazas_Y_Espejo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.65,
  });
  const matAmberGlow = scene.addMaterial("Iluminacion_Corona_Y_Oficinas_Ambar", {
    baseColorFactor: [1.0, 0.85, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Zero-Blue Linear Colors from WORK_QUEUE.json paletteHexes
  const colSlabCream = hexToLinear("#EAE0D2");
  const colTravertine = hexToLinear("#C9A882");
  const colDarkBronze = hexToLinear("#3A3531");
  const colCedarWarm = hexToLinear("#D8914E");
  const colCoreGrey = hexToLinear("#7A6F64");
  const colBasalt = hexToLinear("#4A433D");
  const colJadePool = hexToLinear("#2D6A4F");
  const colFoliage = hexToLinear("#3D6B48");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Core Pinwheel Tower Parameters (47.6 x 73.2 x 47.6 m, 3 wings at 120 deg rotational symmetry!)
  const wingAngles = [0.26, 0.26 + TAU / 3, 0.26 + (2 * TAU) / 3];
  const plazaY = 0.26;
  const firstOfficeY = 7.40; // Open breezy 7.14 m undercroft plaza beneath cantilevered slabs!
  const numFloors = 17;
  const floorH = 3.80; // Top office roof at 7.40 + 17 * 3.80 = 72.00 m; core crowns at 73.20 m!

  // Staggered triple-height sky-loggia voids per wing [wingIdx][floorIdx] -> returns true if voided for sky-garden!
  const isSkyVoidFloor = (wIdx, f) => {
    if (wIdx === 0) return (f >= 4 && f <= 6) || (f >= 12 && f <= 14);
    if (wIdx === 1) return (f >= 2 && f <= 4) || (f >= 9 && f <= 11);
    return (f >= 6 && f <= 8) || (f >= 14 && f <= 16);
  };

  // =========================================================================
  // 1. Travertine_Podium_Plaza (Grounded at Y = 0.0000 m + Folded Ramps & Pool)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Travertine_Podium_Plaza");
    const mbBase = grp.addPrimitive(matCoreConcrete, "granite_plaza_base_and_steps");
    const mbTrav = grp.addPrimitive(matCedarBrise, "folded_travertine_esplanade");
    const mbPool = grp.addPrimitive(matSkyGarden, "sunken_jade_reflecting_garden");

    // Full 47.6 x 47.6 m Puerta de Hierro urban plinth grounded strictly at Y = 0.0000 m!
    mbBase.addBox(0, 0.13, 0, 47.6, 0.26, 47.6, colBasalt, {
      groundY: 0.0,
      aoStrength: 0.24,
    });

    // Raised Sculptural Folded Travertine Plaza Deck (43.6 x 43.6 m, Y = 0.26 -> 0.68 m)
    mbTrav.addBox(0, 0.47, 0, 43.6, 0.42, 43.6, shadeColor(colTravertine, 1.08), {
      groundY: plazaY,
      aoStrength: 0.22,
    });
    // 3 Broad Stepped Entry Approaches aligned with the 3 open pinwheel undercroft portals
    for (let w = 0; w < 3; w++) {
      const yaw = wingAngles[w] + Math.PI / 3;
      for (let s = 0; s < 3; s++) {
        const p = xformWing(0, plazaY + (3 - s) * 0.07, 19.8 + s * 0.75, yaw);
        mbBase.addBox(p[0], p[1], p[2], 14.5, (3 - s) * 0.14, 0.80, colSlabCream, {
          yaw,
          groundY: plazaY,
        });
      }
    }

    // Sunken Circular Central Atrium Garden & Reflecting Water Mirror at Base of the 72m Light Chimney
    mbBase.addRing(0, 0.68, 0, 4.8, 5.8, 0.34, 28, colCoreGrey, { groundY: 0.68 });
    mbPool.addCylinder(0, 0.69, 0, 4.82, 4.82, 0.10, 24, colJadePool, {
      groundY: 0.68,
      aoStrength: 0.10,
    });
    // 3 Angled Travertine Pedestrian Entry Bridges crossing into the Central Atrium Lobby
    for (let w = 0; w < 3; w++) {
      const yaw = wingAngles[w] + Math.PI / 3;
      const bp = xformWing(0, 0.86, 5.2, yaw);
      mbTrav.addBox(bp[0], bp[1], bp[2], 3.2, 0.16, 6.4, colSlabCream, { yaw, groundY: 0.68 });
    }

    // 3 Perimeter Sculpted Plaza Planter Berms & Lush Puerta de Hierro Ficus Groves framing Tower Base
    for (let w = 0; w < 3; w++) {
      const yaw = wingAngles[w];
      const tp = xformWing(15.2, 0.68, -10.2, yaw);
      mbBase.addBox(tp[0], 0.94, tp[2], 5.8, 0.52, 5.8, colCoreGrey, { yaw, groundY: 0.68 });
      mbPool.addTreeCluster(tp[0], 1.18, tp[2], 3, 1.8, 6.8, colDarkBronze, colFoliage, {
        seed: 310 + w * 47,
        trunkSegs: 7,
        canopyLatSegs: 7,
        canopyLonSegs: 10,
        groundY: 0.68,
      });
    }

    // Sculptural Helical Entry Staircase rising through the Open Undercroft into the Bioclimatic Atrium!
    const stairSteps = 26;
    const railPts = [];
    for (let s = 0; s < stairSteps; s++) {
      const t = s / (stairSteps - 1);
      const a = t * Math.PI * 1.45;
      const sy = 0.78 + t * (firstOfficeY - 0.85);
      const sx = 3.65 * Math.cos(a);
      const sz = 3.65 * Math.sin(a);
      mbTrav.addBox(sx, sy, sz, 1.45, 0.12, 0.52, colSlabCream, { yaw: -a, groundY: 0.68 });
      railPts.push([4.32 * Math.cos(a), sy + 0.96, 4.32 * Math.sin(a)]);
    }
    mbBase.addTube(railPts, 0.045, 6, colDarkBronze, { groundY: 0.68 });

    childNodes.push(scene.addNode({ name: "Travertine_Podium_Plaza", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Central_Bioclimatic_Atrium (72.8m Light Chimney, 3 Cores & Skybridges)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Central_Bioclimatic_Atrium");
    const mbCore = grp.addPrimitive(matCoreConcrete, "three_monolithic_concrete_cores");
    const mbAtrium = grp.addPrimitive(matWhiteConcrete, "atrium_ring_balconies_and_bridges");
    const mbSteel = grp.addPrimitive(matBronzeSteel, "atrium_mullions_and_crown_truss");
    const mbGlass = grp.addPrimitive(matWarmGlass, "atrium_curved_curtain_glazing");

    // Three Towering Monolithic Board-Formed Concrete Structural Cores (only elements touching ground!)
    const coreH = 72.52; // Y = 0.68 -> 73.20 m!
    for (let w = 0; w < 3; w++) {
      const yaw = wingAngles[w];
      const cp = xformWing(-3.4, 0.68 + coreH * 0.5, 6.4, yaw);
      mbCore.addBox(cp[0], cp[1], cp[2], 4.6, coreH, 3.8, colCoreGrey, {
        yaw,
        groundY: 0.68,
        aoStrength: 0.34,
      });
      // Sculpted diagonal concrete shear-cantilever Haunch Strut supporting the 17-story overhang!
      const h0 = xformWing(-1.6, 1.2, 7.6, yaw);
      const h1 = xformWing(9.8, firstOfficeY + 0.2, 10.6, yaw);
      mbCore.addTube([h0, [(h0[0] + h1[0]) * 0.5, 4.4, (h0[2] + h1[2]) * 0.5], h1], 0.62, 8, colCoreGrey, {
        groundY: 0.68,
      });
    }

    // 17 Tiers of Circular Inner Bioclimatic Atrium Gallery Rings + Inner Glazing (r = 5.6..6.8 m)
    for (let f = 0; f <= numFloors; f++) {
      const fy = firstOfficeY + f * floorH;
      mbAtrium.addRing(0, fy - 0.16, 0, 5.2, 6.8, 0.32, 24, colSlabCream, { groundY: 6.0, aoStrength: 0.22 });
      if (f < numFloors) {
        mbSteel.addRing(0, fy + 0.95, 0, 5.22, 5.30, 0.06, 24, colDarkBronze, { groundY: 6.0 });
        // Curved inner atrium glazing segments between the 3 concrete cores
        mbGlass.addCylinder(0, fy + 0.16, 0, 6.55, 6.55, floorH - 0.32, 24, colDarkBronze, {
          capTop: false,
          capBottom: false,
          groundY: 6.0,
        });
      }
    }

    // 9 Dramatic Diagonal Steel-and-Timber Inter-Wing Skybridges crisscrossing the 72m Atrium Void!
    for (let b = 0; b < 9; b++) {
      const f = 1 + b * 2;
      if (f >= numFloors) break;
      const by = firstOfficeY + f * floorH;
      const yawA = wingAngles[b % 3];
      const yawB = wingAngles[(b + 1) % 3];
      const pA = xformWing(0.5, by, 5.5, yawA);
      const pB = xformWing(0.5, by, 5.5, yawB);
      const mid = [(pA[0] + pB[0]) * 0.5, by - 0.08, (pA[2] + pB[2]) * 0.5];
      const span = Math.hypot(pB[0] - pA[0], pB[2] - pA[2]);
      const brYaw = -Math.atan2(pB[2] - pA[2], pB[0] - pA[0]);
      mbAtrium.addBox(mid[0], mid[1], mid[2], span, 0.24, 1.85, colTravertine, { yaw: brYaw, groundY: 6.0 });
      mbSteel.addBox(mid[0], by + 0.96, mid[2], span, 0.06, 1.90, colDarkBronze, { yaw: brYaw, groundY: 6.0 });
    }

    // Open Bioclimatic Louvered Steel Skylight Ring Crown at Y = 72.4 m
    for (let r = 0; r < 12; r++) {
      const a = (TAU * r) / 12;
      mbSteel.addTube(
        [[5.4 * Math.cos(a), 72.35, 5.4 * Math.sin(a)], [5.4 * Math.cos(a + Math.PI), 72.35, 5.4 * Math.sin(a + Math.PI)]],
        0.09,
        6,
        colDarkBronze,
        { groundY: 70.0 }
      );
    }

    childNodes.push(scene.addNode({ name: "Central_Bioclimatic_Atrium", mesh: grp.index }));
  }

  // =========================================================================
  // 3, 4, 5. Pinwheel_Tower_Slab_A, Pinwheel_Tower_Slab_B, Pinwheel_Tower_Slab_C
  // =========================================================================
  const slabNodeNames = ["Pinwheel_Tower_Slab_A", "Pinwheel_Tower_Slab_B", "Pinwheel_Tower_Slab_C"];
  for (let wIdx = 0; wIdx < 3; wIdx++) {
    const partName = slabNodeNames[wIdx];
    const yaw = wingAngles[wIdx];
    const grp = scene.createMeshGroup(partName);
    const mbSlab = grp.addPrimitive(matWhiteConcrete, `${partName.toLowerCase()}_concrete_slabs`);
    const mbGlass = grp.addPrimitive(matWarmGlass, `${partName.toLowerCase()}_curtain_glass`);
    const mbSteel = grp.addPrimitive(matBronzeSteel, `${partName.toLowerCase()}_mullions`);
    const mbGlow = grp.addPrimitive(matAmberGlow, `${partName.toLowerCase()}_office_glow`);

    // Each Pinwheel Wing extends tangentially in local coordinates:
    //   Full floor: lx in [-1.2 .. +14.6] (span 15.8 m), lz in [6.4 .. 14.0] (depth 7.6 m)
    //   During triple-height sky-void floors: outer cantilever steps back to lx in [-1.2 .. +7.6],
    //   creating Carme Pinos's iconic dramatic open-air 3-story sky-window loggia!
    for (let f = 0; f <= numFloors; f++) {
      const fy = firstOfficeY + f * floorH;
      const isVoidBelow = f > 0 && isSkyVoidFloor(wIdx, f - 1);
      const isVoidHere = f < numFloors && isSkyVoidFloor(wIdx, f);

      const xMin = -1.2;
      const xMax = (isVoidHere && isVoidBelow) ? 7.6 : 14.6;
      const wSpan = xMax - xMin;
      const lxMid = (xMin + xMax) * 0.5;
      const lzMid = 10.2;
      const zDepth = 7.6;

      // Crisp cantilevered white-cream concrete floor slab edge ribbon
      const sp = xformWing(lxMid, fy - 0.17, lzMid, yaw);
      mbSlab.addBox(sp[0], sp[1], sp[2], wSpan, 0.34, zDepth, colSlabCream, {
        yaw,
        groundY: 6.0,
        aoStrength: 0.22,
      });

      if (f < numFloors) {
        const gMax = isVoidHere ? 7.6 : 14.4;
        const gSpan = gMax - xMin;
        const gxMid = (xMin + gMax) * 0.5;
        const gp = xformWing(gxMid, fy + floorH * 0.48, lzMid, yaw);

        // Recessed bronze-tinted floor-to-ceiling office curtain wall
        mbGlass.addBox(gp[0], gp[1], gp[2], gSpan - 0.4, floorH - 0.34, zDepth - 0.55, colDarkBronze, {
          yaw,
          groundY: 6.0,
        });

        // Warm illuminated evening office ceiling plane on alternating floors
        if ((f + wIdx) % 2 === 0) {
          const lp = xformWing(gxMid, fy + floorH - 0.48, lzMid, yaw);
          mbGlow.addBox(lp[0], lp[1], lp[2], gSpan - 1.0, 0.18, zDepth - 1.1, colAmber, {
            yaw,
            groundY: 6.0,
            aoStrength: 0.06,
          });
        }

        // Structural white concrete outer corner column & intermediate mullions
        const colPosList = isVoidHere ? [3.2, 7.4, 14.3] : [3.2, 8.8, 14.3];
        for (const lxCol of colPosList) {
          for (const lzCol of [6.65, 13.75]) {
            const cp = xformWing(lxCol, fy + floorH * 0.48, lzCol, yaw);
            mbSteel.addBox(cp[0], cp[1], cp[2], 0.34, floorH - 0.32, 0.34, lxCol > 14.0 ? colSlabCream : colDarkBronze, {
              yaw,
              groundY: 6.0,
            });
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: partName, mesh: grp.index }));
  }

  // =========================================================================
  // 6. Diagonal_Louvered_BriseSoleil (Signature Double-Skin Timber/Bronze Lattice)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Diagonal_Louvered_BriseSoleil");
    const mbLouver = grp.addPrimitive(matCedarBrise, "cedar_horizontal_and_diagonal_louvers");
    const mbOutrigger = grp.addPrimitive(matBronzeSteel, "bronze_brise_soleil_outriggers");

    // Wrap the exterior faces (lz = +14.22 m and outer cantilever tip lx = +14.82 m) of all 3 pinwheel wings
    // with Carme Pinos's dynamic warm timber horizontal & diagonal brise-soleil screens!
    for (let wIdx = 0; wIdx < 3; wIdx++) {
      const yaw = wingAngles[wIdx];

      for (let f = 0; f < numFloors; f++) {
        const fy = firstOfficeY + f * floorH;
        const isVoid = isSkyVoidFloor(wIdx, f);
        const xEnd = isVoid ? 7.6 : 14.6;
        const span = xEnd - (-1.0);
        const xMid = (-1.0 + xEnd) * 0.5;

        // 8 Finely-spaced horizontal warm-cedar sun-breaker louver blades per story on outer, end & atrium faces!
        for (let lv = 0; lv < 8; lv++) {
          const ly = fy + 0.36 + lv * 0.44;
          const lp = xformWing(xMid, ly, 14.22, yaw);
          mbLouver.addBox(lp[0], lp[1], lp[2], span, 0.085, 0.28, lv % 2 === 0 ? colCedarWarm : colTravertine, {
            yaw,
            groundY: 6.0,
            aoStrength: 0.18,
          });
          // Inner atrium-facing cedar louver screen (lz = 6.22 m)
          const ip = xformWing(xMid, ly, 6.22, yaw);
          mbLouver.addBox(ip[0], ip[1], ip[2], span * 0.88, 0.08, 0.22, colTravertine, {
            yaw,
            groundY: 6.0,
            aoStrength: 0.20,
          });
          // Return brise-soleil blades wrapping around the cantilevered wing end face (+lx)
          if (!isVoid) {
            const ep = xformWing(14.82, ly, 10.2, yaw);
            mbLouver.addBox(ep[0], ep[1], ep[2], 0.28, 0.085, 7.8, colCedarWarm, {
              yaw,
              groundY: 6.0,
              aoStrength: 0.18,
            });
          }
        }

        // Dynamic Cross-Diagonal Structural Brise-Soleil Diamond Lattice Fins traversing across facade!
        const nDiag = isVoid ? 4 : 7;
        for (let d = 0; d < nDiag; d++) {
          const lx0 = -0.6 + d * 2.25;
          const p0 = xformWing(lx0, fy + 0.05, 14.32, yaw);
          const p1 = xformWing(lx0 + 1.6, fy + floorH - 0.05, 14.32, yaw);
          const p2 = xformWing(lx0 - 1.4, fy + floorH - 0.05, 14.32, yaw);
          mbLouver.addTube([p0, p1], 0.075, 6, colTravertine, { groundY: 6.0 });
          if (d > 0) {
            mbLouver.addTube([p0, p2], 0.065, 6, colCedarWarm, { groundY: 6.0 });
          }
        }

        // Dark-bronze steel outrigger brackets anchoring screen to slab edge
        for (let b = 0; b <= (isVoid ? 2 : 4); b++) {
          const bx = -0.8 + b * 3.8;
          const bp = xformWing(bx, fy, 13.95, yaw);
          mbOutrigger.addBox(bp[0], bp[1], bp[2], 0.09, 0.24, 0.72, colDarkBronze, { yaw, groundY: 6.0 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Diagonal_Louvered_BriseSoleil", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Cantilevered_Sky_Terraces (6 Triple-Height Sky-Garden Loggia Decks)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cantilevered_Sky_Terraces");
    const mbDeck = grp.addPrimitive(matCedarBrise, "sky_terrace_timber_decks_and_planters");
    const mbGlass = grp.addPrimitive(matWarmGlass, "sky_terrace_glass_balustrades");
    const mbRail = grp.addPrimitive(matBronzeSteel, "sky_terrace_handrails");
    const mbTrees = grp.addPrimitive(matSkyGarden, "sky_garden_trees_and_agaves");

    const voidStartFloors = [
      [0, 4], [0, 12],
      [1, 2], [1, 9],
      [2, 6], [2, 14],
    ];
    for (let k = 0; k < voidStartFloors.length; k++) {
      const [wIdx, fStart] = voidStartFloors[k];
      const yaw = wingAngles[wIdx];
      const ty = firstOfficeY + fStart * floorH + 0.04;

      // Slatted Parota/Teak Sky-Terrace Deck spanning the open triple-height outer cantilever (lx = 7.6..14.5)
      const dp = xformWing(11.05, ty + 0.05, 10.2, yaw);
      mbDeck.addBox(dp[0], dp[1], dp[2], 6.8, 0.10, 7.4, colCedarWarm, { yaw, groundY: ty });

      // Frameless bronze-tinted glass safety balustrade & top steel rail around all 3 open sides
      const gFront = xformWing(11.05, ty + 0.62, 13.85, yaw);
      const gBack = xformWing(11.05, ty + 0.62, 6.55, yaw);
      const gEnd = xformWing(14.42, ty + 0.62, 10.2, yaw);
      mbGlass.addBox(gFront[0], gFront[1], gFront[2], 6.8, 1.15, 0.05, colDarkBronze, { yaw, groundY: ty });
      mbGlass.addBox(gBack[0], gBack[1], gBack[2], 6.8, 1.15, 0.05, colDarkBronze, { yaw, groundY: ty });
      mbGlass.addBox(gEnd[0], gEnd[1], gEnd[2], 0.05, 1.15, 7.3, colDarkBronze, { yaw, groundY: ty });

      const rPts = [
        xformWing(7.65, ty + 1.20, 13.85, yaw),
        xformWing(14.42, ty + 1.20, 13.85, yaw),
        xformWing(14.42, ty + 1.20, 6.55, yaw),
        xformWing(7.65, ty + 1.20, 6.55, yaw),
      ];
      mbRail.addTube(rPts, 0.04, 6, colDarkBronze, { groundY: ty });

      // Sculpted Sky-Garden Planter Box, Lounge Bench & High-Altitude Olive/Ficus Tree!
      const pp = xformWing(12.2, ty + 0.38, 10.2, yaw);
      mbDeck.addBox(pp[0], pp[1], pp[2], 2.4, 0.68, 2.4, colTravertine, { yaw, groundY: ty });
      mbTrees.addTreeCluster(pp[0], ty + 0.70, pp[2], 1, 0.3, 5.2, colDarkBronze, colFoliage, {
        seed: 950 + k * 37,
        trunkSegs: 6,
        canopyLatSegs: 5,
        canopyLonSegs: 8,
        groundY: ty,
      });
      const bp = xformWing(9.3, ty + 0.30, 10.2, yaw);
      mbDeck.addBox(bp[0], bp[1], bp[2], 0.75, 0.48, 3.2, colSlabCream, { yaw, groundY: ty });
    }

    childNodes.push(scene.addNode({ name: "Cantilevered_Sky_Terraces", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Warm_Crown_Accent_Bands (73.2m Crown Coves, Soffits & Plaza Light Totems)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Warm_Crown_Accent_Bands");
    const mbCrown = grp.addPrimitive(matWhiteConcrete, "tower_crown_copings");
    const mbSteel = grp.addPrimitive(matBronzeSteel, "plaza_light_totem_housings");
    const mbGlow = grp.addPrimitive(matAmberGlow, "warm_crown_and_soffit_led_bands");

    const topRoofY = firstOfficeY + numFloors * floorH; // 72.00 m

    // Glowing Warm-Amber Architectural Crown Ribbons wrapping all 3 Pinwheel Rooflines & 73.2m Core Tops
    for (let wIdx = 0; wIdx < 3; wIdx++) {
      const yaw = wingAngles[wIdx];
      const isTopVoid = isSkyVoidFloor(wIdx, numFloors - 1);
      const xMax = isTopVoid ? 7.6 : 14.6;
      const xMid = (-1.2 + xMax) * 0.5;
      const span = xMax - (-1.2);

      const cp = xformWing(xMid, topRoofY + 0.32, 10.2, yaw);
      mbCrown.addBox(cp[0], cp[1], cp[2], span + 0.3, 0.42, 7.8, colSlabCream, { yaw, groundY: 70.0 });
      const gp = xformWing(xMid, topRoofY + 0.08, 14.12, yaw);
      mbGlow.addBox(gp[0], gp[1], gp[2], span, 0.16, 0.16, colAmber, { yaw, groundY: 70.0, aoStrength: 0.02 });

      // Core crown lantern cap at Y = 73.20 m
      const coreTop = xformWing(-3.4, 73.02, 6.4, yaw);
      mbGlow.addBox(coreTop[0], coreTop[1], coreTop[2], 4.72, 0.28, 3.92, colAmber, {
        yaw,
        groundY: 72.0,
        aoStrength: 0.02,
      });

      // Warm undercroft soffit light coves illuminating the open entry plaza at Y = 7.20 m
      const uSoffit = xformWing(6.7, firstOfficeY - 0.36, 10.2, yaw);
      mbGlow.addBox(uSoffit[0], uSoffit[1], uSoffit[2], 14.2, 0.08, 0.42, colAmber, {
        yaw,
        groundY: 6.0,
        aoStrength: 0.03,
      });
    }

    // Circular Bioclimatic Atrium Halo Ring Light at Y = 72.25 m
    mbGlow.addRing(0, 72.18, 0, 5.15, 5.55, 0.22, 24, colAmber, { groundY: 70.0, aoStrength: 0.02 });

    // 16 Contemporary Puerta de Hierro Architectural Plaza Light Bollard Columns around Podium Perimeter
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const lx = 20.6 * Math.cos(a);
      const lz = 20.6 * Math.sin(a);
      mbSteel.addBox(lx, 0.68 + 0.85, lz, 0.26, 1.70, 0.26, colDarkBronze, { yaw: -a, groundY: 0.68 });
      mbGlow.addBox(lx, 0.68 + 1.45, lz, 0.28, 0.42, 0.28, colAmber, {
        yaw: -a,
        groundY: 0.68,
        aoStrength: 0.03,
      });
    }

    childNodes.push(scene.addNode({ name: "Warm_Crown_Accent_Bands", mesh: grp.index }));
  }

  // Root assembly node
  scene.addNode({
    name: "TorreCubo_Root",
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

buildTorreCubo();
