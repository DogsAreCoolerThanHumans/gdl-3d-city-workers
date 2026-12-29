#!/usr/bin/env node
/**
 * Wave-3 Landmark Shard Builder: L30 — PALCCO Palacio de la Cultura y los Congresos
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Contributor: agyr
 *
 * Architectural scope (108 x 30 x 82 m, centered at XZ = 0,0, grounded at Y = 0.000 m):
 *   - Tiered_Dropoff_Plaza: 108 x 82 m Zapopan cultural esplanade seated at Y = 0.000 m,
 *     crescent VIP drop-off drive, 3-tier travertine ceremonial steps up to the Y = 1.80 m
 *     podium, and warm bronze/amber reflecting cascade pools.
 *   - Colonnaded_Entry_Loggia: Deeply recessed 13.5 m tall grand entry loggia with 15 soaring
 *     fluted travertine columns, coffered timber-and-amber soffit, and warm foyer curtainwall.
 *   - Stacked_Travertine_Volumes: Bold asymmetrical stacked travertine & warm-terracotta
 *     congress, conservatory, and auditorium blocks with recessed dark-bronze shadow reveals.
 *   - Diagonal_BriseSoleil_Louvers: 68 sculptural angled terracotta & anodized-bronze sun-louver
 *     blades wrapping the cantilevered upper congress and conservatory facades.
 *   - Main_Theater_Flytower: Ribbed acoustic stage flytower of Teatro Jose Pablo Moncayo soaring
 *     cleanly to Y = 29.75 m.
 *   - Cantilevered_Rooftop_Forum: Dramatic cantilevered Agora del Cielo open-air sky forum on
 *     the West roof terrace with 6-tier seating bowl and angled acoustic stage canopy.
 *   - Sculptural_Access_Ramps: Sweeping cantilevered travertine & bronze-rail ceremonial access
 *     ramps linking the ground plaza, podium, and upper exhibition terrace.
 *   - Plaza_Uplight_Totems: 14 corten-and-bronze vertical light totems with warm amber slots
 *     plus 14 ornamental plaza trees in travertine planters.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueRaw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueRaw.shards || []).find((s) => s.id === "L30");
if (!entry) {
  throw new Error("Shard L30 not found in WORK_QUEUE.json");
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
      mb.addVertex(x, y, z, nrmX, 1.0, nrmZ, x * 0.3, z * 0.3, colors[idx]);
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

function buildL30() {
  const scene = new GltfSceneBuilder("L30_PALCCO_Palacio_Cultura_Congresos");

  // Warm Zero-Blue Contemporary Cultural Palace PBR Materials
  const matTravertine = scene.addMaterial("Travertino_Marfil_PALCCO", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Corten_Arquitectonico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.56,
  });
  const matDarkBronze = scene.addMaterial("Bronce_Oscuro_Y_Basalto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.36,
  });
  const matPavement = scene.addMaterial("Piedra_Esplanada_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.86,
  });
  const matFoliage = scene.addMaterial("Arbolado_Esplanada_PALCCO", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matAmberGlow = scene.addMaterial("Iluminacion_Foyer_Y_Totems_Ambar", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.95, 0.58, 0.16],
  });

  // Palette from WORK_QUEUE.json: ["#E6D9C6", "#2E2B28", "#D8914E", "#A65E38", "#6B6259", "#FFB74D"]
  const colTravertine = hexToLinear("#E6D9C6");
  const colTravertineWarm = hexToLinear("#D5C4AC");
  const colBronzeDark = hexToLinear("#2E2B28");
  const colOchreCorten = hexToLinear("#D8914E");
  const colTerracotta = hexToLinear("#A65E38");
  const colBasaltStone = hexToLinear("#6B6259");
  const colAmber = hexToLinear("#FFB74D");
  const colEmerald = hexToLinear("#2D6A4F");

  const childNodes = [];

  // =========================================================================
  // 1. Tiered_Dropoff_Plaza (108 x 82 m grounded esplanade + VIP crescent drive + podium steps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Tiered_Dropoff_Plaza");
    const mbPlaza = grp.addPrimitive(matPavement, "dropoff_esplanade_and_podium_steps");
    const mbTrav = grp.addPrimitive(matTravertine, "ceremonial_podium_deck_and_cascade_basins");
    const mbWater = grp.addPrimitive(matDarkBronze, "warm_bronze_reflecting_water_mirrors");
    const mbGlow = grp.addPrimitive(matAmberGlow, "step_and_pool_warm_uplights");

    // Full 108.0 x 82.0 m grounded base slab strictly seated at Y = 0.000 m (X in [-54,+54], Z in [-41,+41])
    mbPlaza.addBox(0, 0.10, 0, 108.0, 0.20, 82.0, shadeColor(colBasaltStone, 0.80), {
      groundY: 0.0,
      aoStrength: 0.22,
    });

    // Sculpted Full-Site Esplanade & Perimeter Garden Relief Deck (X in [-53.6, +53.6], Z in [-40.6, +40.6])
    addReliefGrid(mbPlaza, -53.6, 53.6, -40.6, 40.6, 92, 68, (x, z, ix, iz) => {
      // Sweeping crescent VIP drop-off carriageway arcing through the front forecourt
      const zCurve = 35.5 - 8.5 * Math.cos(Math.min(1.0, Math.abs(x) / 48.0) * Math.PI * 0.5);
      const inDrive = z > 18.0 && Math.abs(z - zCurve) < 3.6;
      const joint = ((ix % 2 === 0) || (iz % 2 === 0)) ? -0.004 : 0.004;
      const y = (inDrive ? 0.19 : 0.24) + joint;
      const c = inDrive ? colBronzeDark : (((ix + iz) % 3 === 0) ? colTravertineWarm : colTravertine);
      return { y, rgba: shadeColor(c, 0.94 + 0.08 * ((ix + iz) % 2)) };
    });

    // 28 Lathed Travertine & Bronze VIP Drop-Off Driveway Guidance Bollards
    for (let b = 0; b < 28; b++) {
      const bx = -47.2 + b * 3.50;
      const zCurve = 35.5 - 8.5 * Math.cos(Math.min(1.0, Math.abs(bx) / 48.0) * Math.PI * 0.5);
      mbTrav.addLathe(
        bx, 0.22, zCurve - 3.9,
        [[0.20, 0], [0.18, 0.18], [0.14, 0.68], [0.17, 0.78], [0.11, 0.92], [0.0, 0.98]],
        12,
        colTravertine,
        { groundY: 0.22 }
      );
    }

    // Main Elevated Palace Podium Platform (X in [-49.0, +49.0], Z in [-36.0, +20.0], Y = 0.20 -> 1.80 m)
    mbTrav.addBox(0, 1.00, -8.0, 98.0, 1.60, 56.0, colTravertineWarm, { groundY: 0.20, aoStrength: 0.32 });

    // Broad 6-Step Ceremonial Grand Plaza Staircase ascending from Z = +25.4 to Z = +20.0 (X in [-24, +24])
    for (let st = 0; st < 6; st++) {
      const h = 1.60 * ((6 - st) / 6);
      const sz = 20.45 + st * 0.85;
      mbTrav.addBox(0, 0.20 + h * 0.5, sz, 48.0 - st * 0.8, h, 0.92, colTravertine, {
        groundY: 0.20,
        aoStrength: 0.26,
      });
      if (st % 2 === 0) {
        mbGlow.addBox(0, 0.20 + h - 0.03, sz + 0.47, 46.0 - st * 0.8, 0.03, 0.03, colAmber, {
          groundY: 0.20,
          aoStrength: 0.03,
        });
      }
    }

    // Twin Stepped Reflecting Water Cascade Basins (strict Zero-Blue warm dark-bronze mirror + amber cove!)
    for (const side of [-1, 1]) {
      const px = side * 35.5;
      mbTrav.addBox(px, 0.72, 22.8, 18.0, 1.04, 5.4, colTravertine, { groundY: 0.20 });
      mbWater.addBox(px, 1.25, 22.8, 17.0, 0.05, 4.4, colBronzeDark, { groundY: 1.0 });
      mbGlow.addBox(px, 1.24, 20.7, 16.6, 0.06, 0.08, colAmber, { groundY: 1.0, aoStrength: 0.03 });
    }

    childNodes.push(scene.addNode({ name: "Tiered_Dropoff_Plaza", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Colonnaded_Entry_Loggia (15 soaring fluted travertine columns + warm foyer curtainwall)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Colonnaded_Entry_Loggia");
    const mbCol = grp.addPrimitive(matTravertine, "monumental_15_column_entry_loggia");
    const mbSoffit = grp.addPrimitive(matTerracotta, "coffered_loggia_ceiling_and_canopies");
    const mbMullion = grp.addPrimitive(matDarkBronze, "foyer_curtainwall_bronze_mullions");
    const mbFoyerGlow = grp.addPrimitive(matAmberGlow, "foyer_warm_interior_illumination");

    const podY = 1.80;
    const loggiaH = 13.40; // Y = 1.80 -> 15.20 m

    // 15 Soaring Monumental Fluted Travertine Columns across X in [-31.5, +31.5] at Z = +16.8 m
    for (let i = 0; i < 15; i++) {
      const cx = -31.5 + i * 4.50;
      mbCol.addBox(cx, podY + 0.20, 16.8, 1.34, 0.40, 1.34, colTravertineWarm, { groundY: podY });
      mbCol.addLathe(
        cx, podY + 0.40, 16.8,
        [[0.62, 0], [0.65, 0.12], [0.54, 0.28], [0.57, 0.36], [0.50, 0.44]],
        16,
        colTravertine,
        { groundY: podY }
      );
      mbCol.addCylinder(cx, podY + 0.84, 16.8, 0.50, 0.44, loggiaH - 1.62, 32, colTravertine, {
        flutes: 16,
        fluteDepth: 0.075,
        rings: 8,
        capTop: false,
        capBottom: false,
        groundY: podY,
        aoStrength: 0.28,
      });
      mbCol.addLathe(
        cx, podY + loggiaH - 0.78, 16.8,
        [[0.44, 0], [0.52, 0.18], [0.64, 0.42], [0.68, 0.54]],
        16,
        colTravertine,
        { groundY: podY }
      );
      mbCol.addBox(cx, podY + loggiaH - 0.12, 16.8, 1.40, 0.24, 1.40, colTravertine, { groundY: podY });
    }

    // Deep Coffered Terracotta-Timber Loggia Ceiling Deck & Frieze Entablature (Z in [+9.5, +18.0])
    mbCol.addBox(0, podY + loggiaH + 0.75, 13.8, 68.0, 1.50, 8.8, colTravertine, { groundY: 14.0 });
    for (let c = 0; c < 14; c++) {
      const cx = -29.25 + c * 4.50;
      mbSoffit.addBox(cx, podY + loggiaH - 0.06, 13.6, 3.80, 0.16, 7.2, colOchreCorten, { groundY: 14.0 });
      mbFoyerGlow.addBox(cx, podY + loggiaH - 0.16, 13.6, 3.20, 0.04, 0.24, colAmber, {
        groundY: 14.0,
        aoStrength: 0.03,
      });
    }

    // Recessed Double-Height Glazed Concert Foyer Curtainwall at Z = +10.2 m (X in [-30, +30])
    mbFoyerGlow.addBox(0, podY + 6.40, 10.15, 59.6, 12.60, 0.16, shadeColor(colAmber, 0.74), {
      groundY: podY,
      aoStrength: 0.08,
    });
    for (let m = 0; m <= 24; m++) {
      const mx = -30.0 + m * 2.50;
      mbMullion.addBox(mx, podY + 6.40, 10.28, 0.14, 12.80, 0.22, colBronzeDark, { groundY: podY });
    }
    for (const hy of [podY + 3.8, podY + 8.2, podY + 12.4]) {
      mbMullion.addBox(0, hy, 10.28, 60.2, 0.18, 0.24, colBronzeDark, { groundY: podY });
    }
    // 3 Projecting Bronze Entry Vestibule Portals
    for (const vx of [-13.5, 0.0, 13.5]) {
      mbMullion.addBox(vx, podY + 1.95, 11.4, 5.4, 3.90, 2.2, colBronzeDark, { groundY: podY });
      mbSoffit.addBox(vx, podY + 3.98, 12.0, 6.2, 0.22, 3.4, colOchreCorten, { groundY: podY });
    }

    childNodes.push(scene.addNode({ name: "Colonnaded_Entry_Loggia", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Stacked_Travertine_Volumes (Bold asymmetrical stacked travertine & terracotta slabs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Stacked_Travertine_Volumes");
    const mbTrav = grp.addPrimitive(matTravertine, "stacked_travertine_architectural_volumes");
    const mbTerra = grp.addPrimitive(matTerracotta, "warm_terracotta_interlocking_wings");
    const mbReveal = grp.addPrimitive(matDarkBronze, "recessed_bronze_shadow_reveals");

    const podY = 1.80;

    // 1. Central Jose Pablo Moncayo Auditorium & Congress Core (X in [-22, +22], Z in [-32, +10], Y = 1.8 -> 20.6 m)
    mbTrav.addBox(0, podY + 9.40, -11.0, 44.0, 18.80, 42.0, colTravertine, { groundY: podY, aoStrength: 0.32 });
    mbReveal.addBox(0, podY + 13.60, -11.0, 44.4, 0.65, 42.4, colBronzeDark, { groundY: 14.0 });

    // 2. West Stacked Congress & Museum Wing (X in [-47, -18], Z in [-28, +15], Y = 1.8 -> 18.4 m)
    mbTerra.addBox(-33.5, podY + 4.10, -6.5, 29.0, 8.20, 43.0, colTerracotta, { groundY: podY, aoStrength: 0.34 });
    // Shifted cantilevered upper travertine exhibition slab (Y = 10.2 -> 18.4 m)
    mbTrav.addBox(-35.0, podY + 12.50, -3.5, 31.0, 8.20, 45.0, colTravertine, { groundY: 10.0, aoStrength: 0.26 });
    mbReveal.addBox(-33.5, podY + 8.30, -5.0, 28.2, 0.50, 42.2, colBronzeDark, { groundY: 8.0 });

    // 3. East Conservatory & Chamber Music Wing (X in [+18, +47], Z in [-28, +15], Y = 1.8 -> 17.6 m)
    mbTrav.addBox(33.5, podY + 3.90, -7.5, 29.0, 7.80, 41.0, colTravertineWarm, { groundY: podY, aoStrength: 0.34 });
    // Interlocking upper terracotta & travertine cantilevered bar (Y = 9.8 -> 17.6 m)
    mbTerra.addBox(34.5, podY + 11.90, -4.5, 30.0, 7.80, 44.0, colOchreCorten, { groundY: 9.0, aoStrength: 0.26 });
    mbTrav.addBox(34.5, podY + 15.95, -4.5, 30.6, 0.65, 44.6, colTravertine, { groundY: 15.0 });

    childNodes.push(scene.addNode({ name: "Stacked_Travertine_Volumes", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Diagonal_BriseSoleil_Louvers (72 angled terracotta & bronze sun-louver blades)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Diagonal_BriseSoleil_Louvers");
    const mbBlade = grp.addPrimitive(matTerracotta, "diagonal_terracotta_brise_soleil_fins");
    const mbTie = grp.addPrimitive(matDarkBronze, "louver_structural_tie_beams");

    // West Wing Front & Outer Facade Diagonal Brise-Soleil Screen (Y = 10.4 -> 18.0 m)
    for (let i = 0; i < 14; i++) {
      const lx = -49.5 + i * 2.15;
      mbBlade.addBox(lx, 14.30, 19.25, 0.16, 7.60, 0.88, i % 2 === 0 ? colOchreCorten : colTerracotta, {
        yaw: 0.68,
        groundY: 10.0,
        aoStrength: 0.24,
      });
    }
    for (let j = 0; j < 20; j++) {
      const lz = -25.0 + j * 2.15;
      mbBlade.addBox(-50.75, 14.30, lz, 0.88, 7.60, 0.16, colOchreCorten, {
        yaw: 0.68,
        groundY: 10.0,
        aoStrength: 0.24,
      });
    }
    mbTie.addBox(-35.0, 11.2, 19.1, 30.5, 0.18, 0.45, colBronzeDark, { groundY: 10.0 });
    mbTie.addBox(-35.0, 17.4, 19.1, 30.5, 0.18, 0.45, colBronzeDark, { groundY: 15.0 });

    // East Wing Front & Outer Facade Diagonal Brise-Soleil Screen (Y = 9.8 -> 17.3 m)
    for (let i = 0; i < 14; i++) {
      const lx = 20.5 + i * 2.15;
      mbBlade.addBox(lx, 13.70, 17.75, 0.16, 7.40, 0.88, i % 2 === 0 ? colTravertine : colOchreCorten, {
        yaw: -0.68,
        groundY: 9.5,
        aoStrength: 0.24,
      });
    }
    for (let j = 0; j < 20; j++) {
      const lz = -25.5 + j * 2.15;
      mbBlade.addBox(49.75, 13.70, lz, 0.88, 7.40, 0.16, colTerracotta, {
        yaw: -0.68,
        groundY: 9.5,
        aoStrength: 0.24,
      });
    }
    mbTie.addBox(34.5, 10.6, 17.6, 29.8, 0.18, 0.45, colBronzeDark, { groundY: 9.5 });
    mbTie.addBox(34.5, 16.8, 17.6, 29.8, 0.18, 0.45, colBronzeDark, { groundY: 15.0 });

    // Upper Central Foyer Ribbon Sun-Louvers above the Colonnade Entablature (Y = 17.2 -> 20.4 m)
    for (let k = 0; k < 21; k++) {
      const cx = -21.0 + k * 2.10;
      mbBlade.addBox(cx, 18.80, 10.25, 0.18, 3.10, 0.78, colOchreCorten, {
        yaw: 0.55,
        groundY: 17.0,
      });
    }

    childNodes.push(scene.addNode({ name: "Diagonal_BriseSoleil_Louvers", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Main_Theater_Flytower (Teatro Jose Pablo Moncayo stage flytower rising to Y = 29.75 m)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Main_Theater_Flytower");
    const mbTower = grp.addPrimitive(matTravertine, "moncayo_theater_flytower_mass_and_ribs");
    const mbAccent = grp.addPrimitive(matTerracotta, "flytower_terracotta_crown_and_crest");
    const mbDark = grp.addPrimitive(matDarkBronze, "flytower_acoustic_grooves_and_vents");
    const mbGlow = grp.addPrimitive(matAmberGlow, "flytower_architectural_crown_halo");

    const fz = -16.5;
    // Main acoustic stage flytower volume (X in [-15.5, +15.5], Z in [-28.5, -4.5], Y = 20.4 -> 29.25 m)
    mbTower.addBox(0, 24.82, fz, 31.0, 8.85, 24.0, colTravertine, { groundY: 20.0, aoStrength: 0.24 });

    // Sculpted vertical travertine & dark-bronze acoustic relief fins around all 4 flytower faces
    for (let r = -7; r <= 7; r++) {
      const rx = r * 2.05;
      mbTower.addBox(rx, 24.80, fz + 12.15, 0.56, 8.40, 0.34, colTravertineWarm, { groundY: 20.0 });
      mbTower.addBox(rx, 24.80, fz - 12.15, 0.56, 8.40, 0.34, colTravertineWarm, { groundY: 20.0 });
    }
    for (let r = -5; r <= 5; r++) {
      const rz = fz + r * 2.10;
      mbDark.addBox(-15.62, 24.80, rz, 0.28, 8.20, 0.42, colBronzeDark, { groundY: 20.0 });
      mbDark.addBox(15.62, 24.80, rz, 0.28, 8.20, 0.42, colBronzeDark, { groundY: 20.0 });
    }

    // Cantilevered Terracotta & Warm-Amber Halo Crown Cornice reaching Y = 29.75 m (strictly <= 30.0 m!)
    mbAccent.addBox(0, 29.45, fz, 32.4, 0.60, 25.4, colOchreCorten, { groundY: 28.5 });
    mbGlow.addRing(0, 29.10, fz, 15.6, 16.05, 0.10, 4, colAmber, { phase: Math.PI / 4, groundY: 28.5, aoStrength: 0.03 });

    childNodes.push(scene.addNode({ name: "Main_Theater_Flytower", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cantilevered_Rooftop_Forum (Agora del Cielo open-air sky amphitheater & cantilevered deck)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cantilevered_Rooftop_Forum");
    const mbForum = grp.addPrimitive(matTravertine, "sky_forum_cantilever_deck_and_tiers");
    const mbShell = grp.addPrimitive(matTerracotta, "sky_forum_acoustic_stage_canopy");
    const mbRail = grp.addPrimitive(matDarkBronze, "sky_forum_perimeter_rails_and_trusses");

    // Dramatic Forward-Cantilevered Sky Terrace Slab projecting over West Front (X in [-45, -14], Z in [-2, +23.5], Y = 18.4 m)
    const skyY = 18.40;
    mbForum.addBox(-29.5, skyY + 0.28, 10.5, 31.0, 0.56, 25.5, colTravertine, { groundY: 18.0, aoStrength: 0.24 });
    mbShell.addBox(-29.5, skyY + 0.04, 23.3, 31.2, 0.34, 0.36, colOchreCorten, { groundY: 18.0 });

    // 6-Tier Semicircular Open-Air Agora del Cielo Amphitheater Seating Bowl on the Sky Forum!
    const bowlX = -29.5;
    const bowlZ = 6.5;
    for (let t = 0; t < 6; t++) {
      const rIn = 4.2 + t * 1.15;
      const rOut = rIn + 1.05;
      const ty = skyY + 0.56 + t * 0.42;
      const segs = 14;
      for (let s = 0; s < segs; s++) {
        const am = Math.PI + (Math.PI * (s + 0.5)) / segs;
        const arcW = ((rIn + rOut) * 0.5) * (Math.PI / segs) + 0.06;
        const sx = bowlX + ((rIn + rOut) * 0.5) * Math.cos(am);
        const sz = bowlZ + ((rIn + rOut) * 0.5) * Math.sin(am);
        mbForum.addBox(sx, ty, sz, 1.08, 0.42, arcW, t % 2 === 0 ? colTravertine : colTravertineWarm, {
          yaw: -am,
          groundY: skyY,
        });
      }
    }

    // Sculptural Angled Acoustic Stage Shell Canopy over the Agora Stage (Z = +12.5 -> +17.5, Y -> 24.4 m)
    for (const dx of [-5.8, 5.8]) {
      mbRail.addTube(
        [[bowlX + dx, skyY + 0.56, 15.8], [bowlX + dx * 0.85, skyY + 5.65, 13.5], [bowlX + dx * 0.75, skyY + 5.95, 9.2]],
        0.18,
        6,
        colBronzeDark,
        { groundY: skyY }
      );
    }
    mbShell.addBox(bowlX, skyY + 5.65, 12.6, 12.8, 0.28, 7.4, colOchreCorten, { groundY: skyY + 4.0 });

    // Perimeter Safety Railings around Cantilevered Sky Forum
    mbRail.addTube(
      [[-44.8, skyY + 1.62, -1.8], [-44.8, skyY + 1.62, 23.1], [-14.2, skyY + 1.62, 23.1], [-14.2, skyY + 1.62, -1.8]],
      0.04,
      5,
      colBronzeDark,
      { groundY: skyY }
    );

    childNodes.push(scene.addNode({ name: "Cantilevered_Rooftop_Forum", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Sculptural_Access_Ramps (Sweeping West & East cantilevered travertine ceremonial ramps)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculptural_Access_Ramps");
    const mbRamp = grp.addPrimitive(matTravertine, "cantilevered_ceremonial_access_ramps");
    const mbRail = grp.addPrimitive(matDarkBronze, "ramp_bronze_balustrades");

    // Symmetrical West & East Sculptural Switchback Access Ramps climbing Y = 0.24 -> 10.0 m!
    for (const side of [-1, 1]) {
      const rxBase = side * 41.5;
      // Lower Flight: Ground Plaza (Z = +32, Y = 0.24) -> Podium Landing (Z = +18, Y = 1.80)
      const nSeg1 = 12;
      for (let i = 0; i < nSeg1; i++) {
        const t = (i + 0.5) / nSeg1;
        const rz = 32.0 - 14.0 * t;
        const ry = 0.24 + 1.56 * t;
        mbRamp.addBox(rxBase, ry, rz, 3.60, 0.28, 1.25, colTravertine, { groundY: 0.20 });
      }
      // Upper Cantilevered Sky-Ramp Flight: Podium (X = side*50.2, Z = +15, Y = 1.80 -> Z = -12, Y = 10.10)
      const ux = side * 50.8;
      const nSeg2 = 18;
      const railPts = [];
      for (let j = 0; j <= nSeg2; j++) {
        const t = j / nSeg2;
        const rz = 15.0 - 27.0 * t;
        const ry = 1.85 + 8.25 * t;
        railPts.push([ux + side * 1.35, ry + 1.05, rz]);
        if (j < nSeg2) {
          mbRamp.addBox(ux, ry + 0.20, rz - 0.75, 2.80, 0.34, 1.60, colTravertine, { groundY: 1.8 });
          mbRail.addCylinder(ux + side * 1.35, ry + 0.25, rz, 0.03, 0.03, 0.95, 4, colBronzeDark, {
            capTop: false,
            capBottom: false,
            groundY: 1.8,
          });
        }
      }
      mbRail.addTube(railPts, 0.042, 5, colBronzeDark, { groundY: 1.8 });
    }

    childNodes.push(scene.addNode({ name: "Sculptural_Access_Ramps", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Uplight_Totems (14 corten-bronze light pylons + 16 ornamental esplanade trees)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Uplight_Totems");
    const mbTotem = grp.addPrimitive(matTerracotta, "corten_wayfinding_light_totem_pylons");
    const mbGlow = grp.addPrimitive(matAmberGlow, "totem_vertical_warm_amber_light_slots");
    const mbPlanter = grp.addPrimitive(matTravertine, "esplanade_travertine_tree_planters");
    const mbTree = grp.addPrimitive(matFoliage, "esplanade_ornamental_trees");

    // 14 Sculptural Corten-and-Bronze Uplight Totems lining the crescent drop-off & ceremonial plaza
    for (let i = 0; i < 14; i++) {
      const tx = -45.5 + i * 7.0;
      const tz = 37.8 - 6.5 * Math.cos(Math.min(1.0, Math.abs(tx) / 48.0) * Math.PI * 0.5);
      mbTotem.addBox(tx, 0.22 + 3.60, tz, 0.48, 7.20, 0.32, colOchreCorten, { groundY: 0.20, aoStrength: 0.28 });
      mbGlow.addBox(tx, 0.22 + 4.20, tz + 0.17, 0.16, 5.40, 0.03, colAmber, { groundY: 1.0, aoStrength: 0.03 });
      mbGlow.addBox(tx, 0.22 + 4.20, tz - 0.17, 0.16, 5.40, 0.03, colAmber, { groundY: 1.0, aoStrength: 0.03 });
    }

    // 20 Pruned Ornamental Esplanade Trees (Tabachin / Primavera / Ficus) kept strictly within [-54..54, -41..41] m!
    const treeSpots = [
      [-47.5, 29.0], [-47.5, 20.5], [-47.5, 8.0], [-47.5, -8.0], [-47.5, -20.0], [-47.5, -31.0],
      [47.5, 29.0], [47.5, 20.5], [47.5, 8.0], [47.5, -8.0], [47.5, -20.0], [47.5, -31.0],
      [-35.0, 34.0], [-23.0, 34.5], [23.0, 34.5], [35.0, 34.0],
      [-33.0, -34.5], [-11.5, -34.5], [11.5, -34.5], [33.0, -34.5],
    ];
    for (let t = 0; t < treeSpots.length; t++) {
      const [px, pz] = treeSpots[t];
      const baseY = pz > 20.0 ? 0.22 : 1.80;
      mbPlanter.addRing(px, baseY, pz, 0.95, 1.38, 0.48, 12, colTravertine, { groundY: baseY });
      const folCol = t % 3 === 0 ? colOchreCorten : colEmerald;
      mbTree.addTreeCluster(px, baseY + 0.10, pz, 1, 0.4, 8.4, colBronzeDark, folCol, {
        seed: 3000 + t * 47,
        trunkSegs: 9,
        canopyLatSegs: 8,
        canopyLonSegs: 12,
        groundY: baseY,
      });
    }

    childNodes.push(scene.addNode({ name: "Plaza_Uplight_Totems", mesh: grp.index }));
  }

  // =========================================================================
  // 9. Root Node (Palcco_Root)
  // =========================================================================
  scene.addNode({
    name: "Palcco_Root",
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
    builderScript: "build_L30.mjs",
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
  console.log("Built L30:", JSON.stringify(stats));
}

buildL30();
