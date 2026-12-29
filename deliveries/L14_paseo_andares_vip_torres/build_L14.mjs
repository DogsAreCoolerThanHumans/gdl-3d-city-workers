#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L14 — Paseo Andares VIP & Torres Corporativas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Puerta de Hierro / Acueducto, Zapopan, Jalisco — Sordo Madaleno):
 *   - Stepped travertine & basalt luxury mixed-use promenade (148 x 118 m, Y = 0.000 m) with
 *     monumental approach stairs, landscaped terraces, & vehicular VIP drop-off court
 *   - Tower_North_Cantilevered: Iconic 110 m sculptural stepped/cantilevered residential &
 *     corporate high-rise with stacked shifting terrace blocks, warm stone frames, sky-garden
 *     cutouts, glazed curtain walls, and illuminated warm-gold crown parapet
 *   - Tower_South_Curtain_Fins: 92 m sleek corporate tower wrapped in rhythmic vertical warm
 *     brass sun-shading architectural fins, double-height lobby colonnade, & rooftop helipad
 *   - Luxury_Retail_Arcades: Two-level curved open-air Paseo Andares luxury retail pavilions
 *     with bronze-framed glass storefronts, upper promenade bridges, and warm boutique signage
 *   - Timber_Pergola_Canopies: Sweeping slatted tropical hardwood & steel architectural shade
 *     pergolas arching gracefully across the pedestrian VIP promenade
 *   - Reflecting_Pool_Plaza: Multi-tier black-basalt & jade reflecting water mirror court with
 *     floating stepping pads, sculptural bronze monolith, & warm underwater uplight strips
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L14_paseo_andares_vip_torres.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPaseoAndares() {
  const scene = new GltfSceneBuilder("L14_Paseo_Andares_VIP_Torres");

  // PBR Materials
  const matLimestone = scene.addMaterial("Caliza_Ivory_Andares", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.68,
  });
  const matBasalt = scene.addMaterial("Basalto_Oscuro_Andares", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.78,
  });
  const matBrass = scene.addMaterial("Laton_Aletas_Andares", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.26,
  });
  const matTimber = scene.addMaterial("Madera_Pergola_Andares", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
  });
  const matGlass = scene.addMaterial("Cristal_CurtainWall_Andares", {
    baseColorFactor: [0.46, 0.42, 0.38, 1],
    metallicFactor: 0.32,
    roughnessFactor: 0.10,
  });
  const matWater = scene.addMaterial("Espejo_Agua_Andares", {
    baseColorFactor: [0.40, 0.56, 0.50, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.08,
  });
  const matGlow = scene.addMaterial("Iluminacion_VIP_Ambar", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.62, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colIvory = hexToLinear("#EAE0D2");
  const colCharcoal = hexToLinear("#2C2825");
  const colGold = hexToLinear("#D8914E");
  const colTimber = hexToLinear("#A68A68");
  const colStoneGrey = hexToLinear("#5A524A");
  const colAmber = hexToLinear("#FFB74D");
  const colFoliage = hexToLinear("#2D6A4F");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Stepped_Promenade_Base (148 x 118 m luxury terraced podium, Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stepped_Promenade_Base");
    const mbBase = grp.addPrimitive(matBasalt, "andares_basalt_plinth");
    const mbStone = grp.addPrimitive(matLimestone, "andares_travertine_terraces");
    const mbFoliage = grp.addPrimitive(matTimber, "promenade_landscape_trees");

    // Full footprint basalt street deck resting strictly at Y = 0.000 m
    mbBase.addBox(0, 0.18, 0, 148.0, 0.36, 118.0, colCharcoal, { groundY: 0.0, aoStrength: 0.28 });
    // Raised travertine Paseo Andares main pedestrian plaza deck (Y = 0.36 -> 1.36 m)
    mbStone.addBox(0, 0.86, 0, 134.0, 1.00, 102.0, colIvory, { groundY: 0.0, aoStrength: 0.28 });
    // Elevated North tower plinth terrace (Y = 1.36 -> 2.36 m)
    mbStone.addBox(-34.0, 1.86, -24.0, 56.0, 1.00, 48.0, shadeColor(colIvory, 0.96), { groundY: 0.36 });

    // Wide monumental approach stairways along South (+Z) & East (+X) promenade entries
    for (let s = 0; s < 5; s++) {
      mbStone.addBox(0, 0.46 + s * 0.20, 54.0 - s * 0.72, 48.0 - s * 1.2, 0.20, 0.82, colIvory, { groundY: 0.0 });
      mbStone.addBox(70.0 - s * 0.72, 0.46 + s * 0.20, 0, 0.82, 0.20, 36.0 - s * 1.0, colIvory, { groundY: 0.0 });
    }

    // 18 Contemporary basalt planter beds with sculpted olive/laurel promenade trees & stone benches
    const planterLocs = [
      [-54, 44], [-34, 44], [-14, 44], [14, 44], [34, 44], [54, 44],
      [-58, 18], [-58, 0], [-58, -18], [58, 18], [58, 0], [58, -18],
      [-18, -44], [0, -44], [18, -44], [38, -44], [-38, -44], [0, 36],
    ];
    for (const [px, pz] of planterLocs) {
      mbBase.addBox(px, 1.68, pz, 5.2, 0.72, 5.2, colStoneGrey, { groundY: 1.36, aoStrength: 0.28 });
      mbFoliage.addCylinder(px, 2.02, pz, 0.30, 0.20, 3.0, 10, colStoneGrey, { groundY: 2.0 });
      for (let b = 0; b < 3; b++) {
        const ba = (TAU * b) / 3 + px * 0.1;
        mbFoliage.addSphere(px + 1.15 * Math.cos(ba), 5.3 + b * 0.25, pz + 1.15 * Math.sin(ba), 1.65, 1.25, 1.65, 7, 9, colFoliage, {
          groundY: 2.0,
          aoStrength: 0.22,
        });
      }
      mbFoliage.addSphere(px, 6.2, pz, 1.85, 1.35, 1.85, 7, 9, shadeColor(colFoliage, 1.12), { groundY: 2.0, aoStrength: 0.18 });
    }

    childNodes.push(scene.addNode({ name: "Stepped_Promenade_Base", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Tower_North_Cantilevered (Iconic 110 m shifting-volume VIP high-rise!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tower_North_Cantilevered");
    const mbStone = grp.addPrimitive(matLimestone, "north_tower_cantilever_frames");
    const mbGlass = grp.addPrimitive(matGlass, "north_tower_curtain_glass");
    const mbBrass = grp.addPrimitive(matBrass, "north_tower_brass_mullions");
    const mbGlow = grp.addPrimitive(matGlow, "north_tower_crown_lights");

    const cx = -34.0;
    const cz = -24.0;
    const baseY = 2.36;

    // Double-height sculptural travertine & glass corporate lobby podium (Y = 2.36 -> 12.0 m)
    mbGlass.addBox(cx, 7.18, cz, 26.0, 9.64, 24.0, colCharcoal, { groundY: baseY });
    for (let i = -3; i <= 3; i++) {
      for (const sz of [-1, 1]) {
        mbStone.addBox(cx + i * 4.4, 7.18, cz + sz * 13.4, 1.15, 9.64, 1.15, colIvory, { groundY: baseY });
      }
    }

    // 5 Monumental stacked & horizontally cantilevered architectural volumes (rising from Y = 12 -> 108 m)
    const tiers = [
      { y0: 12.0, h: 19.2, ox: 0.0, oz: 0.0, wx: 32.0, wz: 28.0, floors: 5 },
      { y0: 31.2, h: 19.2, ox: 4.2, oz: -2.4, wx: 34.0, wz: 26.0, floors: 5 },
      { y0: 50.4, h: 19.2, ox: -3.6, oz: 2.8, wx: 33.0, wz: 27.0, floors: 5 },
      { y0: 69.6, h: 19.2, ox: 3.4, oz: -1.8, wx: 30.0, wz: 25.0, floors: 5 },
      { y0: 88.8, h: 19.2, ox: 0.0, oz: 0.0, wx: 26.0, wz: 22.0, floors: 5 },
    ];

    for (const t of tiers) {
      const tx = cx + t.ox;
      const tz = cz + t.oz;
      // Recessed tinted glass core for this tier
      mbGlass.addBox(tx, t.y0 + t.h * 0.5, tz, t.wx - 2.6, t.h, t.wz - 2.6, colCharcoal, { groundY: baseY, aoStrength: 0.24 });
      // Bold ivory cantilevered floor slab ribbons & perimeter balconies per story
      const fH = t.h / t.floors;
      for (let f = 0; f <= t.floors; f++) {
        const fy = t.y0 + f * fH;
        const thick = f === 0 || f === t.floors ? 0.85 : 0.44;
        mbStone.addBox(tx, fy, tz, t.wx, thick, t.wz, f === 0 || f === t.floors ? colIvory : shadeColor(colIvory, 0.96), {
          groundY: baseY,
          aoStrength: 0.20,
        });
      }
      // Corner sculpted stone portal frames & rhythmic vertical brass curtain-wall mullions on ALL 4 faces
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          mbStone.addBox(tx + sx * (t.wx * 0.5 - 0.8), t.y0 + t.h * 0.5, tz + sz * (t.wz * 0.5 - 0.8), 1.65, t.h, 1.65, colIvory, {
            groundY: baseY,
          });
        }
        // Vertical brass fins along East & West faces
        for (let m = -3; m <= 3; m++) {
          mbBrass.addBox(tx + sx * (t.wx * 0.5 - 0.20), t.y0 + t.h * 0.5, tz + m * 3.2, 0.36, t.h, 0.22, colGold, { groundY: baseY });
        }
      }
      // Vertical brass fins along North & South faces + tubular bronze terrace balustrades per story
      for (const sz of [-1, 1]) {
        for (let m = -4; m <= 4; m++) {
          mbBrass.addBox(tx + m * 3.1, t.y0 + t.h * 0.5, tz + sz * (t.wz * 0.5 - 0.20), 0.22, t.h, 0.36, colGold, { groundY: baseY });
        }
      }
      for (let f = 1; f <= t.floors; f++) {
        const railY = t.y0 + f * fH + 1.05;
        const hx = t.wx * 0.49, hz = t.wz * 0.49;
        mbBrass.addTube(
          [[tx - hx, railY, tz - hz], [tx + hx, railY, tz - hz], [tx + hx, railY, tz + hz], [tx - hx, railY, tz + hz], [tx - hx, railY, tz - hz]],
          0.075,
          5,
          colGold,
          { groundY: t.y0 }
        );
      }
      // Warm amber under-cantilever accent LED strip at each shifting tier soffit
      mbGlow.addBox(tx, t.y0 - 0.38, tz, t.wx - 1.2, 0.22, t.wz - 1.2, colAmber, { groundY: t.y0, aoStrength: 0.04 });
    }

    // Sculpted penthouse crown lantern & warm architectural skyline beacon (Y = 108 -> 111.5 m)
    mbStone.addBox(cx, 109.6, cz, 20.0, 3.2, 16.0, colCharcoal, { groundY: 100.0 });
    mbGlow.addBox(cx, 111.1, cz, 20.6, 0.45, 16.6, colAmber, { groundY: 105.0, aoStrength: 0.04 });

    childNodes.push(scene.addNode({ name: "Tower_North_Cantilevered", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Tower_South_Curtain_Fins (92 m corporate tower with rhythmic brass fins!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tower_South_Curtain_Fins");
    const mbGlass = grp.addPrimitive(matGlass, "south_tower_curtain_wall");
    const mbBrass = grp.addPrimitive(matBrass, "south_tower_vertical_fins");
    const mbStone = grp.addPrimitive(matLimestone, "south_tower_spandrels_helipad");
    const mbGlow = grp.addPrimitive(matGlow, "south_tower_helipad_beacons");

    const cx = 36.0;
    const cz = -22.0;
    const baseY = 1.36;
    const towerH = 88.0; // Reaches Y ~ 91.5 m with crown & helipad
    const wX = 32.0;
    const wZ = 24.0;

    // Sleek dark-bronze curtain-wall core shaft
    mbGlass.addBox(cx, baseY + towerH * 0.5, cz, wX - 1.4, towerH, wZ - 1.4, colCharcoal, { groundY: baseY, aoStrength: 0.26 });

    // Horizontal aluminum/limestone spandrel floor bands every 4.4 m (20 floors)
    for (let f = 0; f <= 20; f++) {
      const fy = baseY + f * 4.4;
      const isMech = f === 0 || f === 10 || f === 20;
      mbStone.addBox(cx, fy, cz, wX, isMech ? 0.95 : 0.36, wZ, isMech ? colIvory : colStoneGrey, { groundY: baseY });
    }

    // Rhythmic vertical warm-brass architectural sun-shading fins wrapping all 4 facades (19 x 12 fins!)
    const finsX = 18;
    for (let i = 0; i <= finsX; i++) {
      const fx = cx - wX * 0.5 + (wX * i) / finsX;
      for (const sz of [-1, 1]) {
        const finDepth = 0.72 + 0.42 * Math.sin((Math.PI * i) / finsX);
        mbBrass.addBox(fx, baseY + towerH * 0.5, cz + sz * (wZ * 0.5 + finDepth * 0.4), 0.24, towerH, finDepth, colGold, {
          groundY: baseY,
          aoStrength: 0.22,
        });
      }
    }
    const finsZ = 12;
    for (let j = 1; j < finsZ; j++) {
      const fz = cz - wZ * 0.5 + (wZ * j) / finsZ;
      for (const sx of [-1, 1]) {
        mbBrass.addBox(cx + sx * (wX * 0.5 + 0.35), baseY + towerH * 0.5, fz, 0.75, towerH, 0.24, colGold, {
          groundY: baseY,
          aoStrength: 0.22,
        });
      }
    }
    // Perimeter architectural fluted lobby colonnade encircling base of Tower South
    for (let k = 0; k < 14; k++) {
      const a = (TAU * k) / 14;
      mbStone.addCylinder(cx + 17.4 * Math.cos(a), baseY, cz + 13.4 * Math.sin(a), 0.52, 0.46, 8.8, 16, colIvory, {
        flutes: 8,
        fluteDepth: 0.06,
        groundY: baseY,
      });
    }

    // Sculpted rooftop mechanical penthouse & circular illuminated VIP helipad deck (Y = 89.4 -> 92.4 m)
    mbStone.addBox(cx, baseY + towerH + 1.2, cz, 22.0, 2.2, 16.0, colCharcoal, { groundY: 85.0 });
    mbStone.addCylinder(cx, baseY + towerH + 2.3, cz, 8.2, 8.2, 0.45, 28, colStoneGrey, { groundY: 88.0 });
    mbBrass.addRing(cx, baseY + towerH + 2.76, cz, 6.4, 7.2, 0.06, 28, colAmber, { groundY: 88.0 });
    // Helipad "H" marking & 8 warm perimeter approach beacons
    mbStone.addBox(cx - 2.0, baseY + towerH + 2.78, cz, 0.65, 0.05, 5.2, colIvory, { groundY: 88.0 });
    mbStone.addBox(cx + 2.0, baseY + towerH + 2.78, cz, 0.65, 0.05, 5.2, colIvory, { groundY: 88.0 });
    mbStone.addBox(cx, baseY + towerH + 2.78, cz, 4.0, 0.05, 0.65, colIvory, { groundY: 88.0 });
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mbGlow.addSphere(cx + 7.9 * Math.cos(a), baseY + towerH + 2.86, cz + 7.9 * Math.sin(a), 0.26, 0.22, 0.26, 6, 8, colAmber, {
        groundY: 88.0,
        aoStrength: 0.04,
      });
    }

    childNodes.push(scene.addNode({ name: "Tower_South_Curtain_Fins", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Luxury_Retail_Arcades (2-level open-air Andares boutique pavilions)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Luxury_Retail_Arcades");
    const mbStone = grp.addPrimitive(matLimestone, "retail_arcade_stone_pavilions");
    const mbGlass = grp.addPrimitive(matGlass, "retail_boutique_glass");
    const mbBrass = grp.addPrimitive(matBrass, "retail_bronze_frames_rails");
    const mbGlow = grp.addPrimitive(matGlow, "retail_warm_boutique_glow");

    const baseY = 1.36;
    // Two flanking 2-story luxury retail arcade wings framing the central open promenade (X = -46 & +46, Z = +10..+42)
    for (const sx of [-1, 1]) {
      const rx = sx * 44.0;
      // Ground & 2nd floor structural travertine slabs + roof overhang
      mbStone.addBox(rx, baseY + 5.6, 22.0, 22.0, 0.65, 42.0, colIvory, { groundY: baseY });
      mbStone.addBox(rx, baseY + 11.2, 22.0, 24.0, 0.85, 44.0, colIvory, { groundY: baseY });
      // Recessed luxury retail building core
      mbStone.addBox(rx + sx * 3.5, baseY + 5.6, 22.0, 14.0, 11.2, 38.0, shadeColor(colIvory, 0.94), { groundY: baseY });

      // 7 Boutique colonnade bays facing the central Paseo promenade
      for (let b = 0; b < 7; b++) {
        const bz = 4.0 + b * 6.0;
        // Fluted stone & brass storefront piers
        mbStone.addBox(rx - sx * 9.8, baseY + 5.6, bz, 0.85, 11.2, 0.85, colIvory, { groundY: baseY });
        if (b < 6) {
          const midZ = bz + 3.0;
          // Recessed double-level glass boutique storefronts + warm interior showcase glow
          mbGlass.addBox(rx - sx * 4.2, baseY + 2.6, midZ, 0.25, 4.8, 5.2, colCharcoal, { groundY: baseY });
          mbGlow.addBox(rx - sx * 3.8, baseY + 2.6, midZ, 0.18, 3.8, 4.4, shadeColor(colAmber, 0.72), { groundY: baseY, aoStrength: 0.08 });
          mbGlass.addBox(rx - sx * 4.2, baseY + 8.3, midZ, 0.25, 4.6, 5.2, colCharcoal, { groundY: baseY + 5.6 });
          mbGlow.addBox(rx - sx * 3.8, baseY + 8.3, midZ, 0.18, 3.6, 4.4, shadeColor(colGold, 0.75), { groundY: baseY + 5.6, aoStrength: 0.08 });
          // Upper mezzanine brass handrail & glass balustrade facing promenade
          mbBrass.addTube([[rx - sx * 10.6, baseY + 6.95, bz], [rx - sx * 10.6, baseY + 6.95, bz + 6.0]], 0.07, 6, colGold, {
            groundY: baseY + 5.6,
          });
        }
      }
    }

    // Elevated sculptural pedestrian skybridge linking West & East retail wings at Z = +26 m, Y = 7.0 m
    mbStone.addBox(0, baseY + 5.6, 26.0, 68.0, 0.65, 5.2, colIvory, { groundY: baseY + 5.0 });
    for (const sz of [-2.45, 2.45]) {
      mbBrass.addTube([[-33.0, baseY + 6.95, 26.0 + sz], [33.0, baseY + 6.95, 26.0 + sz]], 0.08, 6, colGold, { groundY: baseY + 5.6 });
      mbGlass.addBox(0, baseY + 6.38, 26.0 + sz, 66.0, 1.05, 0.08, colIvory, { groundY: baseY + 5.6 });
    }

    childNodes.push(scene.addNode({ name: "Luxury_Retail_Arcades", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Timber_Pergola_Canopies (Iconic Paseo Andares slatted shade canopies)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Timber_Pergola_Canopies");
    const mbSteel = grp.addPrimitive(matBasalt, "pergola_steel_columns_arches");
    const mbTimber = grp.addPrimitive(matTimber, "pergola_hardwood_louvers");
    const mbGlow = grp.addPrimitive(matGlow, "pergola_warm_pendant_lights");

    const baseY = 1.36;
    // 14 Arched steel ribs & 31 warm hardwood shading slats across the Andares VIP promenade pergola
    const zRibs = 14;
    const xSegs = 18;
    for (let r = 0; r < zRibs; r++) {
      const rz = -3.0 + (28.0 * r) / (zRibs - 1);
      if (r % 2 === 0) {
        for (const sx of [-1, 1]) {
          mbSteel.addCylinder(sx * 22.0, baseY, rz, 0.28, 0.22, 10.6, 12, colCharcoal, { groundY: baseY });
          mbSteel.addTube([[sx * 22.0, baseY + 7.2, rz], [sx * 19.0, baseY + 11.4, rz]], 0.14, 6, colCharcoal, { groundY: baseY });
        }
      }
      const ribPts = [];
      for (let i = 0; i <= xSegs; i++) {
        const u = i / xSegs;
        const x = -22.5 + 45.0 * u;
        const y = baseY + 10.8 + 2.8 * Math.sin(Math.PI * u) + 0.55 * Math.cos(r * 0.65);
        ribPts.push([x, y, rz]);
      }
      mbSteel.addTube(ribPts, 0.14, 8, colCharcoal, { groundY: baseY + 9.0 });
    }

    for (let i = 0; i < 31; i++) {
      const u = i / 30;
      const x = -21.5 + 43.0 * u;
      const y = baseY + 11.0 + 2.8 * Math.sin(Math.PI * u);
      mbTimber.addBox(x, y, 11.0, 0.28, 0.14, 29.0, i % 2 === 0 ? colTimber : shadeColor(colTimber, 0.90), {
        groundY: baseY + 9.0,
        aoStrength: 0.18,
      });
      if (i % 5 === 2) {
        for (const lz of [1.0, 8.0, 15.0, 22.0]) {
          mbGlow.addSphere(x, y - 0.85, lz, 0.26, 0.26, 0.26, 7, 10, colAmber, { groundY: baseY + 8.0, aoStrength: 0.04 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Timber_Pergola_Canopies", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Reflecting_Pool_Plaza (Black basalt water mirror, stepping stones & sculpture)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Reflecting_Pool_Plaza");
    const mbBasalt = grp.addPrimitive(matBasalt, "reflecting_pool_basins_pads");
    const mbWater = grp.addPrimitive(matWater, "reflecting_pool_mirror");
    const mbBrass = grp.addPrimitive(matBrass, "plaza_bronze_monolith");
    const mbGlow = grp.addPrimitive(matGlow, "pool_underwater_warm_strips");

    const baseY = 1.36;
    const pz = 10.0;

    // Wide stepped black-basalt luxury reflecting pool basin (28 x 16 m) centered in the promenade
    mbBasalt.addBox(0, baseY + 0.24, pz, 28.8, 0.48, 16.8, colCharcoal, { groundY: baseY, aoStrength: 0.30 });
    // Mirror-smooth jade-tinted reflecting water surface
    mbWater.addBox(0, baseY + 0.42, pz, 27.2, 0.10, 15.2, colFoliage, { groundY: baseY, aoStrength: 0.12 });
    // Warm amber recessed LED rim strips glowing around pool perimeter
    mbGlow.addBox(0, baseY + 0.46, pz - 7.7, 27.6, 0.08, 0.16, colAmber, { groundY: baseY, aoStrength: 0.04 });
    mbGlow.addBox(0, baseY + 0.46, pz + 7.7, 27.6, 0.08, 0.16, colAmber, { groundY: baseY, aoStrength: 0.04 });

    // 7 Floating travertine pedestrian stepping pads crossing the reflecting pool
    for (let i = -3; i <= 3; i++) {
      mbBasalt.addBox(i * 3.4, baseY + 0.48, pz + (i % 2 === 0 ? 0.6 : -0.6), 2.4, 0.14, 2.4, colIvory, { groundY: baseY });
    }

    // Contemporary sculptural twisted bronze ring monolith rising from center of reflecting pool
    const ringPts = [];
    for (let i = 0; i <= 28; i++) {
      const a = (TAU * i) / 28;
      ringPts.push([3.2 * Math.cos(a), baseY + 4.4 + 3.4 * Math.sin(a), pz + 0.85 * Math.sin(2 * a)]);
    }
    mbBrass.addTube(ringPts, 0.46, 10, colGold, { groundY: baseY, aoStrength: 0.20 });
    mbBasalt.addCylinder(0, baseY + 0.42, pz, 2.2, 1.8, 0.65, 16, colCharcoal, { groundY: baseY });

    // 10 Gentle vertical laminar fountain plumes rising beside the sculpture
    for (let f = 0; f < 10; f++) {
      const fx = -10.5 + f * 2.33;
      const h = 1.6 + 1.4 * Math.sin((Math.PI * f) / 9);
      mbWater.addCylinder(fx, baseY + 0.45, pz - 4.8, 0.09, 0.04, h, 8, colIvory, { groundY: baseY, aoStrength: 0.08 });
    }

    childNodes.push(scene.addNode({ name: "Reflecting_Pool_Plaza", mesh: grp.index }));
  }

  scene.addNode({
    name: "Andares_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L14",
      district: "Puerta de Hierro, Zapopan",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L14",
    title: "Paseo Andares VIP & Torres Corporativas",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L14_paseo_andares_vip_torres.glb",
    builderScript: "build_L14.mjs",
    lat: 20.7105,
    lon: -103.4125,
    catedralOffsetM: [-6757.7, 0.0, -3740.0],
    yawDeg: 0.0,
    dimensionsM: { widthX: 150.0, heightY: 112.0, depthZ: 120.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "Andares_Root",
      "Stepped_Promenade_Base",
      "Tower_North_Cantilevered",
      "Tower_South_Curtain_Fins",
      "Luxury_Retail_Arcades",
      "Timber_Pergola_Canopies",
      "Reflecting_Pool_Plaza",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L14_paseo_andares_vip_torres.glb:", JSON.stringify(stats));
}

buildPaseoAndares();
