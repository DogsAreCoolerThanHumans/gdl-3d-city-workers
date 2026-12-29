#!/usr/bin/env node
/**
 * Wave-3 Corridor Shard Builder: C16 - Av. Americas Corredor Financiero y Torres de Cristal
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Urban & architectural fidelity (Av. de las Americas Financial District, Punto Sao Paulo /
 * Country Club, Guadalajara, 43.6 x 45.80 x 184.4 m, grounded strictly at Y = 0.0000 m):
 *   - Six-lane divided financial avenue asphalt deck (Y = 0.0000 m) with 3 signalized crosswalks,
 *     broad polished travertine & granite corporate forecourts, and executive drop-off bays
 *   - Sculpted 4.2 m leafy central median with bullnose granite curbs, parterres & civic plinths
 *   - West row of 3 soaring 38-45.8 m Bronze-Mullioned Curtain-Wall Office Towers (360-deg fins,
 *     diagrid structural bracing, sky-lobbies, rounded glass corner drums & illuminated crowns)
 *   - East row of 4 Travertine Banking Galleria Podiums & 32-35 m Boutique Wealth-Management Towers
 *   - 7 cantilevered glass-and-bronze corporate lobby canopies with tie-rods & revolving doors
 *   - 18 monolithic granite & timber plaza seating ledges + shallow jade reflecting water basins
 *   - Lush double-row canopy of 24 mature Ficus median trees + 20 corporate plaza shade trees
 *   - 20 twin-blade arterial light columns, 24 plaza light totems & warm vertical facade light fins
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "C16";
const BUILDER_NAME = "build_C16.mjs";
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

function buildAvAmericas() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("C16_Av_Americas_Financial_Row");

  // Strictly Zero-Blue Contemporary Financial District PBR Materials
  const matTravertine = scene.addMaterial("Travertino_Y_Caliza_Americas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.68,
  });
  const matAsphaltGranite = scene.addMaterial("Granito_Y_Asfalto_Vial", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.88,
  });
  const matAnodizedBronze = scene.addMaterial("Bronce_Anodizado_Torres", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
  });
  const matCopperAccent = scene.addMaterial("Aletas_Cobre_Y_Madera_Calida", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.54,
    roughnessFactor: 0.36,
  });
  const matBronzeCurtainGlass = scene.addMaterial("Cristal_Bronce_Corporativo", {
    baseColorFactor: [0.34, 0.29, 0.25, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Ficus_Y_Espejos_Jade_Americas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.78,
  });
  const matAmberGlow = scene.addMaterial("Iluminacion_Ejecutiva_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.60, 0.15],
  });

  // Zero-Blue Linear Colors from WORK_QUEUE.json paletteHexes
  const colTravertine = hexToLinear("#DFD8CE");
  const colBronzeDark = hexToLinear("#3A3632");
  const colCopperWarm = hexToLinear("#D8914E");
  const colGranite = hexToLinear("#8A7E72");
  const colAsphalt = hexToLinear("#45413D");
  const colAsphaltBase = hexToLinear("#322F2C");
  const colJade = hexToLinear("#2D6A4F");
  const colFicusGreen = hexToLinear("#3D6B48");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Cross-Section across 43.6 m (X in [-21.8, +21.8]) x 184.4 m (Z in [-92.2, +92.2]):
  //   X = -21.6 .. -14.2 : West_Bronze_Office_Towers (3 high-rises up to Y = 45.80 m)
  //   X = -14.2 .. -10.8 : West Travertine Corporate Forecourt Plaza (Y = 0.30 m)
  //   X = -10.8 .. -2.1  : 3-Lane Southbound Carriageway (8.7 m, Y = 0.16 m)
  //   X = -2.1  .. +2.1  : Leafy_Central_Median (4.2 m)
  //   X = +2.1  .. +10.8 : 3-Lane Northbound Carriageway (8.7 m, Y = 0.16 m)
  //   X = +10.8 .. +14.2 : East Travertine Corporate Forecourt Plaza (Y = 0.30 m)
  //   X = +14.2 .. +21.6 : East_Travertine_Podium_Block (4 banking podiums & towers up to Y = 34.8 m)
  const roadY = 0.16;
  const plazaY = 0.30;

  // =========================================================================
  // 1. Financial_Avenue_Deck (Grounded at Y = 0.0000 m, 6 Lanes & Plazas)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Financial_Avenue_Deck");
    const mbRoad = grp.addPrimitive(matAsphaltGranite, "avenue_asphalt_base_and_curbs");
    const mbPlaza = grp.addPrimitive(matTravertine, "travertine_corporate_plazas_and_stripes");

    // Full 43.6 x 184.4 m urban base slab grounded strictly at Y = 0.0000 m!
    mbRoad.addBox(0, 0.08, 0, 43.6, 0.16, 184.4, colAsphaltBase, {
      groundY: 0.0,
      aoStrength: 0.22,
    });
    for (const sx of [-6.45, 6.45]) {
      mbRoad.addBox(sx, roadY + 0.01, 0, 8.7, 0.02, 184.2, colAsphalt, { groundY: 0.0, aoStrength: 0.14 });
    }

    // Broad Polished Travertine & Granite Corporate Plazas flanking both sides (Y = 0.16 -> 0.30 m)
    for (const side of [-1, 1]) {
      mbPlaza.addBox(side * 16.3, 0.23, 0, 11.0, 0.14, 184.4, colTravertine, {
        groundY: 0.0,
        aoStrength: 0.18,
      });
      mbRoad.addBox(side * 10.92, 0.24, 0, 0.28, 0.16, 184.4, colBronzeDark, { groundY: 0.0 });
      // Decorative granite inlay bands across the corporate forecourt promenade
      for (let g = -11; g <= 11; g++) {
        mbRoad.addBox(side * 12.6, plazaY + 0.01, g * 7.6, 3.2, 0.02, 0.45, colGranite, { groundY: plazaY });
      }
    }

    // Dashed Lane Dividers across all 6 Lanes + 3 Signalized Financial District Crosswalks (-82, 0, +82 m)
    for (const lx of [-7.9, -5.0, 5.0, 7.9]) {
      for (let d = -14; d <= 14; d++) {
        const dz = d * 6.0;
        if (Math.abs(dz) < 6.5 || Math.abs(Math.abs(dz) - 82.0) < 5.5) continue;
        mbPlaza.addBox(lx, roadY + 0.024, dz, 0.14, 0.012, 2.7, colTravertine, { groundY: roadY });
      }
    }
    for (const cz of [-82.0, 0.0, 82.0]) {
      for (let s = -10; s <= 10; s++) {
        const zx = s * 0.96;
        if (Math.abs(zx) < 2.1 && cz !== 0.0) continue;
        mbPlaza.addBox(zx, roadY + 0.026, cz, 0.50, 0.014, 3.6, colTravertine, { groundY: roadY, aoStrength: 0.08 });
      }
    }

    childNodes.push(scene.addNode({ name: "Financial_Avenue_Deck", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Leafy_Central_Median (4.2m Sculpted Granite & Jade Garden Median)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Leafy_Central_Median");
    const mbGranite = grp.addPrimitive(matAsphaltGranite, "median_granite_curbs_and_bullnoses");
    const mbTrav = grp.addPrimitive(matTravertine, "median_walkway_and_sculpture_plinths");
    const mbCopper = grp.addPrimitive(matCopperAccent, "abstract_financial_sculptures");
    const mbGarden = grp.addPrimitive(matBotanical, "median_parterre_turf_and_hedges");

    for (const [mz, mLen] of [[-42.0, 72.0], [42.0, 72.0]]) {
      const halfL = mLen * 0.5;
      mbGranite.addBox(0, roadY + 0.14, mz, 4.10, 0.28, mLen - 4.10, colGranite, {
        groundY: roadY,
        aoStrength: 0.26,
      });
      for (const endSign of [-1, 1]) {
        const ez = mz + endSign * (halfL - 2.05);
        mbGranite.addCylinder(0, roadY, ez, 2.05, 2.05, 0.28, 16, colGranite, { groundY: roadY });
        mbTrav.addCylinder(0, roadY + 0.28, ez, 1.45, 1.40, 0.16, 16, colTravertine, { groundY: roadY });
      }

      // Central travertine promenade + double-row manicured jade turf & low hedges
      mbTrav.addBox(0, roadY + 0.30, mz, 1.20, 0.06, mLen - 4.4, colTravertine, { groundY: roadY });
      for (const sx of [-1.22, 1.22]) {
        mbGarden.addBox(sx, roadY + 0.31, mz, 0.96, 0.08, mLen - 5.2, colFicusGreen, { groundY: roadY });
        for (let h = 0; h < 6; h++) {
          mbGarden.addBox(sx, roadY + 0.50, mz - 27.5 + h * 11.0, 0.56, 0.34, 6.4, colJade, {
            groundY: roadY,
            aoStrength: 0.22,
          });
        }
      }
    }

    // 4 Contemporary Sculptural Bronze-Copper Financial District Art Monuments at Median Bullnoses!
    for (const sz of [-76.0, -8.0, 8.0, 76.0]) {
      mbTrav.addBox(0, roadY + 0.68, sz, 1.15, 0.60, 1.15, colTravertine, { groundY: roadY });
      mbCopper.addRing(0, roadY + 1.55, sz, 0.42, 0.68, 0.24, 16, colCopperWarm, { groundY: roadY });
      mbCopper.addBox(0, roadY + 1.35, sz, 0.24, 0.85, 0.24, colBronzeDark, { yaw: 0.78, groundY: roadY });
    }

    // Outer refuge islands at +-88.5 m
    for (const rz of [-88.5, 88.5]) {
      mbGranite.addCylinder(0, roadY, rz, 1.85, 1.85, 0.28, 14, colGranite, { groundY: roadY });
      mbGarden.addCylinder(0, roadY + 0.28, rz, 1.35, 1.30, 0.26, 12, colJade, { groundY: roadY });
    }

    childNodes.push(scene.addNode({ name: "Leafy_Central_Median", mesh: grp.index }));
  }

  // =========================================================================
  // 3. West_Bronze_Office_Towers (3 Soaring 38-45.8m Bronze Curtain Towers)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("West_Bronze_Office_Towers");
    const mbPodium = grp.addPrimitive(matTravertine, "west_tower_travertine_podiums_and_slabs");
    const mbBronze = grp.addPrimitive(matAnodizedBronze, "west_tower_bronze_mullions_and_diagrid");
    const mbCopper = grp.addPrimitive(matCopperAccent, "west_tower_copper_brise_fins");
    const mbGlass = grp.addPrimitive(matBronzeCurtainGlass, "west_tower_curtain_wall_glass");
    const mbGlow = grp.addPrimitive(matAmberGlow, "west_tower_executive_office_glow");

    /**
     * Builds a 360-degree detailed high-rise financial office tower on the West row
     */
    const buildHighRiseTower = (cz, lenZ, stories, floorH, styleIdx) => {
      const podH = 5.20;
      const xCenter = -17.9; // Spans X = -21.5 .. -14.3 m (depth 7.2 m)
      const wX = 7.10;
      const towerH = stories * floorH;

      // Double-height Travertine & Glazed Corporate Lobby Podium
      mbPodium.addBox(xCenter, plazaY + podH * 0.5, cz, wX, podH, lenZ + 2.4, colTravertine, {
        groundY: plazaY,
        aoStrength: 0.30,
      });
      mbGlow.addBox(-14.32, plazaY + 2.35, cz, 0.14, 4.10, lenZ - 1.6, colAmber, {
        groundY: plazaY,
        aoStrength: 0.06,
      });

      // Rounded Streamline Curtain-Wall Corner Drums on Flagship Center Tower (styleIdx === 1)
      if (styleIdx === 1) {
        for (const ez of [cz - lenZ * 0.5 + 1.4, cz + lenZ * 0.5 - 1.4]) {
          mbGlass.addCylinder(-15.5, plazaY + podH, ez, 1.55, 1.55, towerH, 16, colBronzeDark, {
            rings: 3,
            groundY: 5.0,
          });
        }
      }

      // Multi-Story Curtain-Wall Office Shaft with Floor Spandrels & Warm Illuminated Floors
      const coreZLen = styleIdx === 1 ? lenZ - 2.8 : lenZ;
      mbGlass.addBox(xCenter, plazaY + podH + towerH * 0.5, cz, wX - 0.30, towerH, coreZLen, colBronzeDark, {
        groundY: 5.0,
      });

      for (let f = 0; f <= stories; f++) {
        const fy = plazaY + podH + f * floorH;
        const setback = (styleIdx === 2 && f > 7) ? 0.55 : 0.0;
        mbBronze.addBox(xCenter - setback * 0.5, fy, cz, wX - setback, 0.28, lenZ + 0.15, colBronzeDark, {
          groundY: 5.0,
        });
        if (f < stories && (f + styleIdx) % 2 === 0) {
          // 360-degree interior warm amber office ceiling plane visible from both East & West!
          mbGlow.addBox(xCenter, fy + floorH - 0.45, cz, wX - 0.65, 0.22, coreZLen - 1.2, colAmber, {
            groundY: 5.0,
            aoStrength: 0.06,
          });
        }
      }

      // 360-Degree Vertical Anodized-Bronze & Warm-Copper Mullion Fins on BOTH Front (-14.35) & Rear (-21.45) + Sides!
      const nFinsZ = Math.round(lenZ / 1.65);
      for (let i = 0; i <= nFinsZ; i++) {
        const fz = cz - lenZ * 0.5 + (i / nFinsZ) * lenZ;
        const isAccent = i % 3 === 0;
        const builder = isAccent ? mbCopper : mbBronze;
        const col = isAccent ? colCopperWarm : colBronzeDark;
        for (const fx of [-14.34, -21.46]) {
          builder.addBox(fx, plazaY + podH + towerH * 0.5, fz, 0.34, towerH, 0.14, col, { groundY: 5.0 });
        }
      }
      for (const sz of [cz - lenZ * 0.5, cz + lenZ * 0.5]) {
        for (let k = 0; k < 4; k++) {
          const fx = -20.6 + k * 1.8;
          mbBronze.addBox(fx, plazaY + podH + towerH * 0.5, sz, 0.14, towerH, 0.32, colBronzeDark, { groundY: 5.0 });
        }
      }

      // Expressive Bronze Structural Diagrid Bracing across Flagship Center Tower (W2)!
      if (styleIdx === 1) {
        for (let tier = 0; tier < 3; tier++) {
          const y0 = plazaY + podH + tier * (towerH / 3);
          const y1 = y0 + towerH / 3;
          for (let d = 0; d < 4; d++) {
            const zA = cz - lenZ * 0.42 + d * (lenZ * 0.28);
            const zB = zA + lenZ * 0.28;
            mbCopper.addTube([[-14.28, y0, zA], [-14.28, y1, zB]], 0.11, 6, colCopperWarm, { groundY: 5.0 });
            mbCopper.addTube([[-14.28, y0, zB], [-14.28, y1, zA]], 0.11, 6, colCopperWarm, { groundY: 5.0 });
          }
        }
      }

      // Architectural Louvered Crown Penthouse (W2 tops cleanly at Y = 45.80 m!)
      const topY = plazaY + podH + towerH;
      mbPodium.addBox(xCenter, topY + 0.75, cz, wX - 1.1, 1.50, lenZ * 0.72, colTravertine, { groundY: 35.0 });
      mbCopper.addBox(xCenter, topY + 1.58, cz, wX - 0.6, 0.20, lenZ * 0.78, colCopperWarm, { groundY: 35.0 });
    };

    // Tower W1 (South-West, 10 stories -> 40.3 m), Tower W2 (Center Flagship, 11 stories -> 45.8 m), Tower W3 (North-West, 9 stories -> 37.0 m)
    buildHighRiseTower(-60.0, 38.0, 10, 3.32, 0);
    buildHighRiseTower(0.0, 44.0, 11, 3.51, 1);
    buildHighRiseTower(60.0, 38.0, 9, 3.34, 2);

    childNodes.push(scene.addNode({ name: "West_Bronze_Office_Towers", mesh: grp.index }));
  }

  // =========================================================================
  // 4. East_Travertine_Podium_Block (4 Stepped Travertine & Glass Buildings)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("East_Travertine_Podium_Block");
    const mbTrav = grp.addPrimitive(matTravertine, "east_travertine_podiums_and_piers");
    const mbBronze = grp.addPrimitive(matAnodizedBronze, "east_bronze_spandrels_and_fins");
    const mbCopper = grp.addPrimitive(matCopperAccent, "east_terrace_pergolas_and_louvers");
    const mbGlass = grp.addPrimitive(matBronzeCurtainGlass, "east_tower_and_banking_glazing");
    const mbGlow = grp.addPrimitive(matAmberGlow, "east_banking_and_suite_glow");

    const xCenter = 17.9; // Spans X = +14.3 .. +21.5 m (front facade at +14.3 m facing -X avenue)
    const eastBuildings = [
      { cz: -64.0, len: 38.0, podFloors: 3, towFloors: 0 }, // 3-story Punto Sao Paulo style dining/banking galleria
      { cz: -20.0, len: 36.0, podFloors: 3, towFloors: 6 }, // 9-story stepped travertine wealth-management tower (32.8 m)
      { cz: 22.0, len: 34.0, podFloors: 4, towFloors: 0 },  // 4-story terraced executive club & financial center
      { cz: 64.0, len: 38.0, podFloors: 3, towFloors: 7 },  // 10-story cantilevered North-East corporate tower (36.2 m)
    ];

    for (let b = 0; b < eastBuildings.length; b++) {
      const blk = eastBuildings[b];
      const podH = blk.podFloors * 4.1;

      // Stepped Travertine Colonnaded Podium Base (360-degree detailed!)
      mbTrav.addBox(xCenter + 0.3, plazaY + podH * 0.5, blk.cz, 6.6, podH, blk.len, colTravertine, {
        groundY: plazaY,
        aoStrength: 0.28,
      });
      // Colossal square travertine piers along front (+14.45 m) & rear (+21.45 m) elevations
      const nBays = Math.round(blk.len / 4.6);
      const bw = blk.len / nBays;
      for (let i = 0; i <= nBays; i++) {
        const pz = blk.cz - blk.len * 0.5 + i * bw;
        mbTrav.addBox(14.55, plazaY + podH * 0.5, pz, 0.72, podH, 0.68, colTravertine, { groundY: plazaY });
        mbTrav.addBox(21.45, plazaY + podH * 0.5, pz, 0.45, podH, 0.68, colTravertine, { groundY: plazaY });
        if (i < nBays) {
          const mz = pz + bw * 0.5;
          mbGlow.addBox(14.58, plazaY + 2.1, mz, 0.14, 3.4, bw * 0.72, colAmber, {
            groundY: plazaY,
            aoStrength: 0.05,
          });
          mbGlass.addBox(14.58, plazaY + 7.8, mz, 0.16, podH - 5.2, bw * 0.76, colBronzeDark, { groundY: 4.5 });
          mbGlow.addBox(21.48, plazaY + 6.2, mz, 0.14, podH - 4.8, bw * 0.65, colAmber, {
            groundY: 4.5,
            aoStrength: 0.07,
          });
        }
      }
      mbTrav.addCorniceProfile(xCenter + 0.2, plazaY + podH - 0.45, blk.cz, 1, 0.40, null, shadeColor(colTravertine, 0.94), {
        wrapRect: [6.8, blk.len + 0.1],
        height: 0.50,
        groundY: 10.0,
      });

      // Rooftop Executive Dining Pergola on Podium-Only Blocks, OR Stepped Glass Office Tower Above!
      if (blk.towFloors === 0) {
        const rY = plazaY + podH;
        for (let p = 0; p < 8; p++) {
          const rz = blk.cz - blk.len * 0.38 + (p / 7) * (blk.len * 0.76);
          mbCopper.addBox(xCenter, rY + 1.45, rz, 5.2, 2.9, 0.22, colCopperWarm, { groundY: rY });
        }
        mbCopper.addBox(xCenter, rY + 2.95, blk.cz, 5.4, 0.18, blk.len * 0.80, colBronzeDark, { groundY: rY });
      } else {
        const towH = blk.towFloors * 3.45;
        const towLen = blk.len * 0.82;
        const y0 = plazaY + podH;
        mbGlass.addBox(xCenter + 0.35, y0 + towH * 0.5, blk.cz, 6.1, towH, towLen, colBronzeDark, { groundY: y0 });
        for (let f = 0; f <= blk.towFloors; f++) {
          const fy = y0 + f * 3.45;
          mbTrav.addBox(xCenter + 0.35, fy, blk.cz, 6.4, 0.28, towLen + 0.3, colTravertine, { groundY: y0 });
          if (f < blk.towFloors && f % 2 === 0) {
            mbGlow.addBox(xCenter + 0.35, fy + 2.95, blk.cz, 5.7, 0.20, towLen - 1.0, colAmber, {
              groundY: y0,
              aoStrength: 0.06,
            });
          }
        }
        for (let m = 0; m <= 9; m++) {
          const fz = blk.cz - towLen * 0.5 + (m / 9) * towLen;
          mbCopper.addBox(14.78, y0 + towH * 0.5, fz, 0.28, towH, 0.14, colCopperWarm, { groundY: y0 });
          mbBronze.addBox(21.48, y0 + towH * 0.5, fz, 0.24, towH, 0.14, colBronzeDark, { groundY: y0 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "East_Travertine_Podium_Block", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Cantilevered_Lobby_Canopies (7 Glass & Bronze Porte-Cochere Canopies)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cantilevered_Lobby_Canopies");
    const mbSteel = grp.addPrimitive(matAnodizedBronze, "canopy_frames_tie_rods_and_doors");
    const mbSoffit = grp.addPrimitive(matCopperAccent, "canopy_warm_cedar_soffits");
    const mbGlass = grp.addPrimitive(matBronzeCurtainGlass, "canopy_skylights_and_drums");
    const mbGlow = grp.addPrimitive(matAmberGlow, "canopy_recessed_linear_lights");

    const canopySpots = [
      [-14.3, -60.0, 1, 14.0],
      [-14.3, 0.0, 1, 18.0],
      [-14.3, 60.0, 1, 14.0],
      [14.3, -64.0, -1, 12.0],
      [14.3, -20.0, -1, 13.0],
      [14.3, 22.0, -1, 11.0],
      [14.3, 64.0, -1, 13.0],
    ];

    for (const [wallX, cz, dir, widthZ] of canopySpots) {
      const reach = 2.85;
      const cx = wallX + dir * (reach * 0.5);
      const cy = plazaY + 4.55;

      // Sleek bronze perimeter fascia, warm copper-cedar soffit, tempered glass top & linear LED strips
      mbSteel.addBox(cx, cy, cz, reach, 0.24, widthZ, colBronzeDark, { groundY: 4.0 });
      mbSoffit.addBox(cx, cy - 0.13, cz, reach - 0.25, 0.04, widthZ - 0.3, colCopperWarm, { groundY: 4.0 });
      mbGlass.addBox(cx, cy + 0.14, cz, reach - 0.20, 0.04, widthZ - 0.2, colBronzeDark, { groundY: 4.0 });
      mbGlow.addBox(cx + dir * 0.4, cy - 0.15, cz, 0.24, 0.04, widthZ - 1.2, colAmber, {
        groundY: 4.0,
        aoStrength: 0.03,
      });

      // Diagonal stainless/bronze tension tie-rods anchored up to the spandrel wall!
      for (const dz of [-widthZ * 0.36, 0.0, widthZ * 0.36]) {
        mbSteel.addTube(
          [[wallX, cy + 2.65, cz + dz], [wallX + dir * (reach - 0.22), cy + 0.12, cz + dz]],
          0.036,
          6,
          colBronzeDark,
          { groundY: 4.0 }
        );
      }

      // Revolving Bronze-and-Glass Corporate Entrance Drum & Brushed-Bronze Address Totem!
      mbGlass.addCylinder(wallX + dir * 0.45, plazaY, cz, 1.55, 1.55, 3.35, 16, colBronzeDark, { groundY: plazaY });
      mbSteel.addRing(wallX + dir * 0.45, plazaY + 3.35, cz, 1.35, 1.62, 0.18, 16, colCopperWarm, { groundY: plazaY });
      mbSteel.addBox(wallX + dir * 2.5, plazaY + 1.35, cz - widthZ * 0.48, 0.36, 2.70, 0.95, colBronzeDark, {
        groundY: plazaY,
      });
      mbGlow.addBox(wallX + dir * 2.5, plazaY + 1.85, cz - widthZ * 0.48, 0.40, 1.15, 0.72, colAmber, {
        groundY: plazaY,
        aoStrength: 0.03,
      });
    }

    childNodes.push(scene.addNode({ name: "Cantilevered_Lobby_Canopies", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Granite_Plaza_Seating (18 Granite Ledges, Timber Benches & Jade Pools)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Granite_Plaza_Seating");
    const mbGranite = grp.addPrimitive(matAsphaltGranite, "sculpted_granite_seating_ledges");
    const mbTimber = grp.addPrimitive(matCopperAccent, "integrated_teak_bench_slats");
    const mbPool = grp.addPrimitive(matBotanical, "reflecting_water_basins_and_agaves");

    const seatZList = [-76.0, -44.0, -34.0, -14.0, 14.0, 34.0, 44.0, 76.0];
    for (const sz of seatZList) {
      for (const side of [-1, 1]) {
        const sx = side * 12.35;
        // Monolithic chamfered granite planter-bench island + warm teak wood seating deck
        mbGranite.addBox(sx, plazaY + 0.24, sz, 1.25, 0.48, 5.4, colGranite, { groundY: plazaY });
        mbTimber.addBox(sx - side * 0.24, plazaY + 0.50, sz - 1.1, 0.68, 0.07, 2.8, colCopperWarm, {
          groundY: plazaY,
        });
        // Integrated sculpted jade reflecting water mirror / agave planter at end of granite block
        mbPool.addBox(sx + side * 0.12, plazaY + 0.49, sz + 1.4, 0.92, 0.05, 1.95, colJade, {
          groundY: plazaY,
          aoStrength: 0.10,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Granite_Plaza_Seating", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Mature_Ficus_Median_Row (24 Median Ficus Canopy + 20 Plaza Shade Trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mature_Ficus_Median_Row");
    const mbFicus = grp.addPrimitive(matBotanical, "mature_ficus_median_and_plaza_trees");

    // Double-Row Staggered Canopy of 24 Mature Ficus / Laurel de la India Trees down Central Median!
    for (let k = 0; k < 12; k++) {
      const zSouth = -72.0 + k * 5.6;
      const zNorth = 10.4 + k * 5.6;
      const xOff = (k % 2 === 0 ? -0.95 : 0.95);

      mbFicus.addTreeCluster(xOff, roadY + 0.34, zSouth, 1, 0.3, 9.6 + (k % 3) * 0.8, colBronzeDark, colFicusGreen, {
        seed: 1200 + k * 19,
        trunkSegs: 8,
        canopyLatSegs: 8,
        canopyLonSegs: 12,
        groundY: roadY + 0.3,
      });
      mbFicus.addTreeCluster(-xOff, roadY + 0.34, zNorth, 1, 0.3, 9.8 + ((k + 1) % 3) * 0.8, colBronzeDark, colFicusGreen, {
        seed: 1400 + k * 23,
        trunkSegs: 8,
        canopyLatSegs: 8,
        canopyLonSegs: 12,
        groundY: roadY + 0.3,
      });
    }

    // 20 Manicured Sidewalk Shade Trees framing the West & East Financial Plazas
    const plazaTreeZ = [-85.0, -70.0, -50.0, -30.0, -10.0, 10.0, 30.0, 50.0, 70.0, 85.0];
    for (let t = 0; t < plazaTreeZ.length; t++) {
      const tz = plazaTreeZ[t];
      for (const side of [-1, 1]) {
        mbFicus.addTreeCluster(side * 12.1, plazaY, tz, 1, 0.3, 7.2, colBronzeDark, colJade, {
          seed: 1700 + t * 29 + (side > 0 ? 7 : 0),
          planter: true,
          planterRgba: colGranite,
          trunkSegs: 8,
          canopyLatSegs: 8,
          canopyLonSegs: 12,
          groundY: plazaY,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Mature_Ficus_Median_Row", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Architectural_Light_Columns (18 Arterial Masts, 24 Totems & Facade Fins)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Architectural_Light_Columns");
    const mbBronze = grp.addPrimitive(matAnodizedBronze, "arterial_light_columns_and_totems");
    const mbGlow = grp.addPrimitive(matAmberGlow, "warm_amber_led_blades_and_facade_fins");

    // 18 Contemporary Twin-Blade Arterial Median Lighting Columns (Y -> 10.6 m)
    for (let m = 0; m < 9; m++) {
      for (const mz of [-74.0 + m * 8.2, 8.4 + m * 8.2]) {
        const y0 = roadY + 0.30;
        mbBronze.addBox(0, y0 + 5.0, mz, 0.22, 10.0, 0.28, colBronzeDark, { groundY: y0 });
        mbBronze.addBox(0, y0 + 9.95, mz, 5.4, 0.14, 0.26, colBronzeDark, { groundY: y0 });
        for (const sx of [-1.95, 1.95]) {
          mbGlow.addBox(sx, y0 + 9.85, mz, 1.45, 0.06, 0.20, colAmber, {
            groundY: 9.0,
            aoStrength: 0.02,
          });
        }
      }
    }

    // 22 Vertical 4.2m Corporate Forecourt Light Totems along Both Sidewalks
    for (let p = 0; p < 11; p++) {
      const pz = -80.0 + p * 16.0;
      for (const side of [-1, 1]) {
        const px = side * 11.45;
        mbBronze.addBox(px, plazaY + 2.05, pz, 0.24, 4.10, 0.24, colBronzeDark, { groundY: plazaY });
        mbGlow.addBox(px - side * 0.02, plazaY + 3.15, pz, 0.26, 1.65, 0.16, colAmber, {
          groundY: 2.0,
          aoStrength: 0.03,
        });
      }
    }

    // Vertical Warm-Amber Evening Architectural Facade Light Fins climbing the 3 West High-Rise Towers!
    for (const [cz, halfL, topY] of [[-60.0, 18.8, 38.6], [0.0, 21.8, 44.0], [60.0, 18.8, 35.4]]) {
      for (const sz of [cz - halfL, cz + halfL]) {
        mbGlow.addBox(-14.22, 5.5 + (topY - 5.5) * 0.5, sz, 0.16, topY - 5.5, 0.18, colAmber, {
          groundY: 5.5,
          aoStrength: 0.02,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Architectural_Light_Columns", mesh: grp.index }));
  }

  // Root assembly node
  scene.addNode({
    name: "AvAmericas_Root",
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

buildAvAmericas();
