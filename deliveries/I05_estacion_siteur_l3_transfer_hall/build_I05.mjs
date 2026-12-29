#!/usr/bin/env node
/**
 * Wave-3 Interior Shard Builder: I05 — Estacion SITEUR Linea 3 Transfer Hall Guadalajara Centro
 * Subterranean L2 / L3 Transit Concourse beneath Centro Historico, Guadalajara
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueData = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueData.shards || []).find((s) => s.id === "I05");
if (!entry) {
  throw new Error("Shard I05 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

/**
 * Vertex-shared 3D beveled polished terrazzo floor slab grid (8 vertices, 10 tris per slab).
 */
function addTerrazzoGrid(mb, x0, x1, z0, z1, yBase, nx, nz, colA, colB, bevelH = 0.012) {
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const gap = 0.014;
  const bev = 0.022;

  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const cx = x0 + (ix + 0.5) * dx;
      const cz = z0 + (iz + 0.5) * dz;
      const hx0 = Math.max(0.05, dx * 0.5 - gap);
      const hz0 = Math.max(0.05, dz * 0.5 - gap);
      const hx1 = Math.max(0.03, hx0 - bev);
      const hz1 = Math.max(0.03, hz0 - bev);

      const checker = (ix + iz) % 2 === 0;
      const topCol = checker ? colA : colB;
      const edgeCol = shadeColor(topCol, 0.82);

      const s = mb.vertexCount;
      mb.addVertex(cx - hx0, yBase, cz + hz0, -0.3, 0.9, 0.3, 0, 1, edgeCol);
      mb.addVertex(cx + hx0, yBase, cz + hz0, 0.3, 0.9, 0.3, 1, 1, edgeCol);
      mb.addVertex(cx + hx0, yBase, cz - hz0, 0.3, 0.9, -0.3, 1, 0, edgeCol);
      mb.addVertex(cx - hx0, yBase, cz - hz0, -0.3, 0.9, -0.3, 0, 0, edgeCol);

      mb.addVertex(cx - hx1, yBase + bevelH, cz + hz1, 0, 1, 0, 0.05, 0.95, topCol);
      mb.addVertex(cx + hx1, yBase + bevelH, cz + hz1, 0, 1, 0, 0.95, 0.95, topCol);
      mb.addVertex(cx + hx1, yBase + bevelH, cz - hz1, 0, 1, 0, 0.95, 0.05, topCol);
      mb.addVertex(cx - hx1, yBase + bevelH, cz - hz1, 0, 1, 0, 0.05, 0.05, topCol);

      mb.addQuad(s + 0, s + 1, s + 5, s + 4);
      mb.addQuad(s + 1, s + 2, s + 6, s + 5);
      mb.addQuad(s + 2, s + 3, s + 7, s + 6);
      mb.addQuad(s + 3, s + 0, s + 4, s + 7);
      mb.addQuad(s + 4, s + 5, s + 6, s + 7);
    }
  }
}

/**
 * Downward-facing architectural concrete coffer ceiling pocket with sloped inner ribs and cavity AO.
 */
function addConcreteCoffer(mb, cx, ySoffit, cz, wX, dZ, depthH, colRib, colPocket) {
  const hx0 = wX * 0.5;
  const hz0 = dZ * 0.5;
  const hx1 = wX * 0.35;
  const hz1 = dZ * 0.35;
  const y0 = ySoffit;
  const y1 = ySoffit + depthH;

  const outer = [
    [cx - hx0, y0, cz + hz0],
    [cx + hx0, y0, cz + hz0],
    [cx + hx0, y0, cz - hz0],
    [cx - hx0, y0, cz - hz0],
  ];
  const inner0 = [
    [cx - hx1, y0, cz + hz1],
    [cx + hx1, y0, cz + hz1],
    [cx + hx1, y0, cz - hz1],
    [cx - hx1, y0, cz - hz1],
  ];
  const inner1 = [
    [cx - hx1 * 0.88, y1, cz + hz1 * 0.88],
    [cx + hx1 * 0.88, y1, cz + hz1 * 0.88],
    [cx + hx1 * 0.88, y1, cz - hz1 * 0.88],
    [cx - hx1 * 0.88, y1, cz - hz1 * 0.88],
  ];

  for (let s = 0; s < 4; s++) {
    const n = (s + 1) % 4;
    mb.addFlatQuad(outer[s], inner0[s], inner0[n], outer[n], colRib, { groundY: 6.0, aoStrength: 0.22 });
    mb.addFlatQuad(inner0[s], inner1[s], inner1[n], inner0[n], shadeColor(colPocket, 0.84), {
      groundY: 6.0,
      aoStrength: 0.28,
    });
  }
  mb.addFlatQuad(inner1[0], inner1[3], inner1[2], inner1[1], shadeColor(colPocket, 0.74), {
    groundY: 6.0,
    aoStrength: 0.30,
  });
}

function buildI05() {
  const scene = new GltfSceneBuilder("I05_Estacion_SITEUR_L3_Transfer_Hall");

  // Contemporary SITEUR Guadalajara Transit PBR Materials (100% Zero-Blue)
  const matTerrazzo = scene.addMaterial("Terrazo_Pulido_SITEUR", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.34,
  });
  const matConcreteArch = scene.addMaterial("Concreto_Arquitectonico_Caseton", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matStainlessSatin = scene.addMaterial("Acero_Inoxidable_Satinado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.26,
  });
  const matGunmetal = scene.addMaterial("Acero_Grafito_SITEUR", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.38,
  });
  const matBronzeCopper = scene.addMaterial("Panel_Bronce_Acustico_L3", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.64,
    roughnessFactor: 0.34,
  });
  const matSafetyGlass = scene.addMaterial("Cristal_Templado_Anden", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.38,
    roughnessFactor: 0.14,
  });
  const matOrangeSign = scene.addMaterial("Senaletica_Naranja_Movilidad", {
    baseColorFactor: [1, 0.56, 0.18, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.28,
    emissiveFactor: [0.55, 0.20, 0.02],
  });
  const matWarmLed = scene.addMaterial("Luminaria_Lineal_LED_Calida", {
    baseColorFactor: [1, 0.92, 0.72, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.64, 0.20],
  });

  // Palette from WORK_QUEUE.json (#E8E2D8, #4A4642, #D8914E, #FF6B00, #7A746E, #FFB74D)
  const colTerrazzoLight = hexToLinear("#E8E2D8");
  const colGunmetal = hexToLinear("#4A4642");
  const colCopperBronze = hexToLinear("#D8914E");
  const colTransitOrange = hexToLinear("#FF6B00");
  const colStainless = hexToLinear("#7A746E");
  const colWarmAmber = hexToLinear("#FFB74D");

  const colTerrazzoWarm = shadeColor(colTerrazzoLight, 0.91);
  const colTrackBed = shadeColor(colGunmetal, 0.68);
  const colTintedGlass = shadeColor(colGunmetal, 1.16);

  const PLAT_Y = 1.05; // Island train platform elevation
  const MEZZ_Y = 6.25; // Upper transfer mezzanine concourse elevation
  const CEIL_Y = 11.05; // Coffered ceiling soffit elevation (maxY = 11.96 m)

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Terrazzo_Concourse_Floor (36 x 72 m invert at Y = 0.000 m, platform & mezzanine)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Terrazzo_Concourse_Floor");
    const mbFloor = grp.addPrimitive(matTerrazzo, "polished_terrazzo_decks");
    const mbTrack = grp.addPrimitive(matGunmetal, "twin_l3_rail_tracks_and_sleepers");
    const mbTactile = grp.addPrimitive(matOrangeSign, "podotactile_guidance_strips");

    // Subterranean structural invert slab grounded strictly at Y = 0.0000 m (36.0 x 72.0 m)
    mbTrack.addBox(0, 0.12, 0, 36.0, 0.24, 72.0, colTrackBed, { groundY: 0.0, aoStrength: 0.30 });

    // Twin SITEUR Linea 3 Light-Rail Track Beds on West (X = -13.2) and East (X = +13.2)
    for (const tx of [-13.2, 13.2]) {
      // 44 Concrete rail sleepers per track
      for (let s = 0; s < 44; s++) {
        const sz = -34.4 + s * 1.60;
        mbFloor.addBox(tx, 0.29, sz, 2.50, 0.10, 0.34, colStainless, {
          skipBottom: true,
          groundY: 0.24,
          aoStrength: 0.32,
        });
      }
      // Standard-gauge twin steel running rails
      for (const rOff of [-0.72, 0.72]) {
        mbTrack.addTube(
          [
            [tx + rOff, 0.38, -35.2],
            [tx + rOff, 0.38, 0.0],
            [tx + rOff, 0.38, 35.2],
          ],
          0.048,
          6,
          shadeColor(colStainless, 1.25),
          { groundY: 0.24, aoStrength: 0.18 }
        );
      }
    }

    // Central Island Train Platform Core (X in [-9.4, +9.4], Z in [-35.2, +35.2], Y = 0.24 .. 1.05 m)
    mbFloor.addBox(0, 0.645, 0, 18.8, 0.81, 70.4, shadeColor(colTerrazzoLight, 0.88), {
      skipBottom: true,
      groundY: 0.24,
      aoStrength: 0.28,
    });
    // Sculpted 3D Beveled Polished Terrazzo Platform Pavers (14 x 42 = 588 slabs)
    addTerrazzoGrid(mbFloor, -8.6, 8.6, -34.4, 34.4, PLAT_Y, 14, 42, colTerrazzoLight, colTerrazzoWarm, 0.012);

    // Tactile Podotactile Safety Warning Strips along West & East Platform Edges + Central Guide Spine
    for (const px of [-8.85, 8.85]) {
      for (let t = 0; t < 34; t++) {
        const tz = -33.0 + t * 2.0;
        mbTactile.addBox(px, PLAT_Y + 0.016, tz, 0.42, 0.016, 1.86, colWarmAmber, {
          skipBottom: true,
          groundY: PLAT_Y,
          aoStrength: 0.05,
        });
      }
    }
    mbTactile.addBox(0, PLAT_Y + 0.014, -24.5, 0.32, 0.014, 18.0, colCopperBronze, {
      skipBottom: true,
      groundY: PLAT_Y,
    });
    mbTactile.addBox(0, PLAT_Y + 0.014, 24.5, 0.32, 0.014, 18.0, colCopperBronze, {
      skipBottom: true,
      groundY: PLAT_Y,
    });

    // Upper Mezzanine Transfer Concourse Slabs (Y = 5.80 .. 6.25 m) framing a dramatic 20 x 28 m Central Atrium Void!
    // North Mezzanine Bridge (X in [-17.3, +17.3], Z in [-35.3, -14.0])
    mbFloor.addBox(0, 6.025, -24.65, 34.6, 0.45, 21.3, colTerrazzoLight, { groundY: 4.0, aoStrength: 0.22 });
    addTerrazzoGrid(mbFloor, -16.6, 16.6, -34.6, -14.4, MEZZ_Y, 18, 12, colTerrazzoLight, colTerrazzoWarm, 0.012);

    // South Mezzanine Bridge (X in [-17.3, +17.3], Z in [+14.0, +35.3])
    mbFloor.addBox(0, 6.025, 24.65, 34.6, 0.45, 21.3, colTerrazzoLight, { groundY: 4.0, aoStrength: 0.22 });
    addTerrazzoGrid(mbFloor, -16.6, 16.6, 14.4, 34.6, MEZZ_Y, 18, 12, colTerrazzoLight, colTerrazzoWarm, 0.012);

    // West & East Connecting Mezzanine Overlook Walkways (X in [±10.6 .. ±17.3], Z in [-14.0, +14.0])
    for (const side of [-1, 1]) {
      mbFloor.addBox(side * 13.95, 6.025, 0, 6.7, 0.45, 28.0, colTerrazzoLight, { groundY: 4.0, aoStrength: 0.22 });
      addTerrazzoGrid(
        mbFloor,
        side * 13.95 - 3.0,
        side * 13.95 + 3.0,
        -13.8,
        13.8,
        MEZZ_Y,
        5,
        14,
        colTerrazzoLight,
        colTerrazzoWarm,
        0.012
      );
      // Glass-and-stainless atrium overlook balustrade along X = ±10.75
      mbTrack.addBox(side * 10.75, MEZZ_Y + 0.54, 0, 0.10, 1.08, 27.8, colTintedGlass, {
        skipBottom: true,
        groundY: MEZZ_Y,
      });
      mbTrack.addTube(
        [
          [side * 10.75, MEZZ_Y + 1.10, -13.9],
          [side * 10.75, MEZZ_Y + 1.10, 0.0],
          [side * 10.75, MEZZ_Y + 1.10, 13.9],
        ],
        0.042,
        6,
        colStainless,
        { groundY: MEZZ_Y }
      );
    }

    childNodes.push(scene.addNode({ name: "Terrazzo_Concourse_Floor", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Coffered_Concrete_Ceiling (Subterranean shell, columns, portals & waffle ceiling)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Coffered_Concrete_Ceiling");
    const mbConc = grp.addPrimitive(matConcreteArch, "station_walls_columns_and_coffers");
    const mbCopper = grp.addPrimitive(matBronzeCopper, "acoustic_copper_wall_cladding");
    const mbSteel = grp.addPrimitive(matStainlessSatin, "column_stainless_collars");

    // West & East Perimeter Subterranean Diaphragm Walls (X = ±17.65, Y = 0.24 .. 11.90 m)
    for (const side of [-1, 1]) {
      const wx = side * 17.65;
      mbConc.addBox(wx, 6.07, 0, 0.70, 11.66, 72.0, shadeColor(colTerrazzoLight, 0.90), {
        skipBottom: true,
        groundY: 0.24,
        aoStrength: 0.30,
      });

      // Rhythmic SITEUR Copper-Bronze Acoustic Wall Louver Panels along Mezzanine & Track Walls
      for (let p = 0; p < 18; p++) {
        const pz = -32.3 + p * 3.8;
        mbCopper.addBox(side * 17.22, 8.65, pz, 0.10, 3.60, 3.10, shadeColor(colGunmetal, 0.72), {
          groundY: MEZZ_Y,
          aoStrength: 0.24,
        });
        for (let lv = -2; lv <= 2; lv++) {
          mbCopper.addBox(side * 17.12, 8.65, pz + lv * 0.58, 0.14, 3.48, 0.22, colCopperBronze, {
            groundY: MEZZ_Y,
            aoStrength: 0.18,
          });
        }
        mbCopper.addBox(side * 17.22, 2.85, pz, 0.12, 2.40, 3.10, shadeColor(colCopperBronze, 0.86), {
          groundY: 0.24,
          aoStrength: 0.28,
        });
      }
    }

    // North & South End Headwalls with Twin Arched Light-Rail Tunnel Portals (Z = ±35.65)
    for (const zSign of [-1, 1]) {
      const hz = zSign * 35.65;
      // Central headwall block between tunnels
      mbConc.addBox(0, 6.07, hz, 18.8, 11.66, 0.70, shadeColor(colTerrazzoLight, 0.90), {
        skipBottom: true,
        groundY: 0.24,
        aoStrength: 0.30,
      });
      // Upper headwall beam above twin tunnel portals (Y = 5.65 .. 11.90 m)
      mbConc.addBox(0, 8.775, hz, 34.6, 6.25, 0.70, shadeColor(colTerrazzoLight, 0.92), {
        groundY: 5.0,
        aoStrength: 0.22,
      });
      // Twin Tunnel Portal Arches at X = -13.2 and X = +13.2 + dark tunnel bores
      for (const tx of [-13.2, 13.2]) {
        mbConc.addArch(tx, 0.24, hz - zSign * 0.25, 6.8, 5.25, 0.85, 0.72, 16, colStainless, {
          spandrel: true,
          keystone: true,
          groundY: 0.24,
          aoStrength: 0.32,
        });
        mbConc.addBox(tx, 2.65, hz - zSign * 0.05, 5.3, 4.7, 0.20, shadeColor(colGunmetal, 0.35), {
          skipBottom: true,
          groundY: 0.24,
          aoStrength: 0.40,
        });
      }
    }

    // 16 Monumental Cylindrical Structural Transfer Columns (X = ±7.2, Z = -28 .. +28, Y = 1.05 .. 11.10 m)
    for (const cx of [-7.2, 7.2]) {
      for (let iz = 0; iz < 8; iz++) {
        const cz = -28.0 + iz * 8.0;
        mbConc.addCylinder(cx, PLAT_Y, cz, 0.58, 0.54, CEIL_Y - PLAT_Y, 18, colTerrazzoLight, {
          rings: 4,
          capBottom: false,
          capTop: false,
          groundY: PLAT_Y,
          aoStrength: 0.28,
        });
        // Brushed stainless base & mezzanine collar rings
        mbSteel.addRing(cx, PLAT_Y, cz, 0.56, 0.68, 0.36, 18, colStainless, { groundY: PLAT_Y });
        mbSteel.addRing(cx, CEIL_Y - 0.32, cz, 0.53, 0.74, 0.32, 18, colStainless, { groundY: 9.0 });
      }
    }

    // Monumental Architectural Coffered Concrete Ceiling Grid (Y = 11.05 .. 11.96 m, 9 x 18 waffle bays)
    // Dual-sided coffered waffle vault + panoramic architectural cutaway bays revealing escalators, turnstiles & kiosks!
    const cofferColsX = 9;
    const cofferRowsZ = 18;
    const cSpanX = 34.6 / cofferColsX;
    const cSpanZ = 70.6 / cofferRowsZ;

    for (let ix = 0; ix < cofferColsX; ix++) {
      for (let iz = 0; iz < cofferRowsZ; iz++) {
        const cx = -17.3 + (ix + 0.5) * cSpanX;
        const cz = -35.3 + (iz + 0.5) * cSpanZ;
        // Panoramic concourse cutaway spans central bays while keeping transverse coffered ribs every 3rd row!
        const isCutawayBay = ix >= 2 && ix <= 6 && iz >= 2 && iz <= 15 && iz !== 5 && iz !== 12;
        if (isCutawayBay) continue;

        addConcreteCoffer(
          mbConc,
          cx,
          CEIL_Y,
          cz,
          cSpanX - 0.06,
          cSpanZ - 0.06,
          0.68,
          colTerrazzoLight,
          shadeColor(colTerrazzoLight, 0.85)
        );
        // Sculpted upper waffle rib crown + recessed acoustic terracotta-concrete roof coffer (reaches Y = 11.96 m)
        mbConc.addBox(cx, 11.78, cz, cSpanX * 0.76, 0.14, cSpanZ * 0.76, shadeColor(colTerrazzoLight, 0.86), {
          skipBottom: true,
          groundY: 10.0,
          aoStrength: 0.16,
        });
        for (const rxOff of [-cSpanX * 0.44, cSpanX * 0.44]) {
          mbConc.addBox(cx + rxOff, 11.85, cz, cSpanX * 0.12, 0.22, cSpanZ, colTerrazzoLight, {
            skipBottom: true,
            groundY: 10.0,
            aoStrength: 0.12,
          });
        }
        for (const rzOff of [-cSpanZ * 0.44, cSpanZ * 0.44]) {
          mbConc.addBox(cx, 11.85, cz + rzOff, cSpanX * 0.76, 0.22, cSpanZ * 0.12, colTerrazzoLight, {
            skipBottom: true,
            groundY: 10.0,
            aoStrength: 0.12,
          });
        }
      }
    }
    // Framed architectural bronze-concrete cornice portals trimming the three panoramic viewing bays
    for (const [czWell, lenWell] of [
      [-21.55, 11.6],
      [0.0, 23.4],
      [21.55, 11.6],
    ]) {
      mbCopper.addCorniceProfile(0, CEIL_Y, czWell, 19.2, 0.28, null, colCopperBronze, {
        wrapRect: [19.2, lenWell],
        height: 0.88,
        groundY: 10.0,
        aoStrength: 0.16,
      });
    }

    childNodes.push(scene.addNode({ name: "Coffered_Concrete_Ceiling", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Twin_Escalator_Banks (6 full stainless escalators + central transfer stairs)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Twin_Escalator_Banks");
    const mbSteel = grp.addPrimitive(matStainlessSatin, "escalator_stainless_decks_and_steps");
    const mbTruss = grp.addPrimitive(matGunmetal, "escalator_trusses_and_handrails");
    const mbGlass = grp.addPrimitive(matSafetyGlass, "escalator_glass_balustrades");
    const mbStair = grp.addPrimitive(matTerrazzo, "central_transfer_staircases");

    // North Bank (zSign = -1: descends from Z = -14.0 at MEZZ_Y=6.25 down to Z = -3.2 at PLAT_Y=1.05)
    // South Bank (zSign = +1: descends from Z = +14.0 at MEZZ_Y=6.25 down to Z = +3.2 at PLAT_Y=1.05)
    for (const zSign of [-1, 1]) {
      const zTop = zSign * 14.0;
      const zBot = zSign * 3.2;

      // Central Polished Terrazzo Transfer Staircase (X in [-1.45, +1.45]) flanked by 2 + 2 Escalators!
      const nStairSteps = 26;
      for (let s = 0; s < nStairSteps; s++) {
        const u = (s + 0.5) / nStairSteps;
        const sz = zBot + (zTop - zBot) * u;
        const sy = PLAT_Y + (MEZZ_Y - PLAT_Y) * u;
        mbStair.addBox(0, sy - 0.10, sz, 2.75, 0.22, 0.46, colTerrazzoLight, {
          groundY: PLAT_Y,
          aoStrength: 0.22,
        });
      }
      // Inclined spine beam under central stair
      mbTruss.addTube(
        [
          [0, PLAT_Y + 0.15, zBot],
          [0, (PLAT_Y + MEZZ_Y) * 0.5 - 0.25, (zBot + zTop) * 0.5],
          [0, MEZZ_Y - 0.25, zTop],
        ],
        0.28,
        8,
        colGunmetal,
        { groundY: PLAT_Y }
      );

      // 4 Stainless-Steel Escalators per Bank (X = -4.2, -2.45, +2.45, +4.2 -> 8 full escalators across both banks!)
      for (const ex of [-4.25, -2.45, 2.45, 4.25]) {
        // Inclined structural truss envelope via swept rectangular side stringers
        for (const bxOff of [-0.62, 0.62]) {
          const bx = ex + bxOff;
          mbTruss.addTube(
            [
              [bx, PLAT_Y + 0.22, zBot - zSign * 0.85],
              [bx, PLAT_Y + 0.22, zBot],
              [bx, MEZZ_Y - 0.22, zTop],
              [bx, MEZZ_Y - 0.22, zTop + zSign * 0.85],
            ],
            0.22,
            6,
            colGunmetal,
            { groundY: PLAT_Y, aoStrength: 0.24 }
          );

          // Continuous looped dark elastomeric handrail with semicircular upper & lower newel turns
          const railPts = [
            [bx, PLAT_Y + 0.38, zBot - zSign * 0.72],
            [bx, PLAT_Y + 0.65, zBot - zSign * 1.05],
            [bx, PLAT_Y + 0.96, zBot - zSign * 0.72],
            [bx, PLAT_Y + 0.96, zBot],
            [bx, MEZZ_Y + 0.96, zTop],
            [bx, MEZZ_Y + 0.96, zTop + zSign * 0.72],
            [bx, MEZZ_Y + 0.65, zTop + zSign * 1.05],
            [bx, MEZZ_Y + 0.38, zTop + zSign * 0.72],
          ];
          mbTruss.addTube(railPts, 0.052, 7, shadeColor(colGunmetal, 0.45), {
            groundY: PLAT_Y,
            aoStrength: 0.16,
          });

          // Tempered glass balustrade panels along incline
          for (let gp = 0; gp < 5; gp++) {
            const gu = (gp + 0.5) / 5;
            const gz = zBot + (zTop - zBot) * gu;
            const gy = PLAT_Y + (MEZZ_Y - PLAT_Y) * gu + 0.52;
            mbGlass.addBox(bx, gy, gz, 0.04, 0.72, 2.05, colTintedGlass, {
              groundY: PLAT_Y,
              aoStrength: 0.14,
            });
          }
        }

        // 20 Articulated Ribbed Stainless-Steel Escalator Steps per lane (8 * 20 = 160 sculpted escalator steps!)
        const nEscSteps = 20;
        for (let st = 0; st < nEscSteps; st++) {
          const u = (st + 0.5) / nEscSteps;
          const sz = zBot + (zTop - zBot) * u;
          const sy = PLAT_Y + (MEZZ_Y - PLAT_Y) * u;
          mbSteel.addBox(ex, sy - 0.06, sz, 1.02, 0.22, 0.48, shadeColor(colStainless, 0.94 + (st % 2) * 0.08), {
            groundY: PLAT_Y,
            aoStrength: 0.22,
          });
        }
        // Stainless upper & lower comb landing plates
        mbSteel.addBox(ex, PLAT_Y + 0.015, zBot - zSign * 0.55, 1.18, 0.03, 1.10, colStainless, {
          skipBottom: true,
          groundY: PLAT_Y,
        });
        mbSteel.addBox(ex, MEZZ_Y + 0.015, zTop + zSign * 0.55, 1.18, 0.03, 1.10, colStainless, {
          skipBottom: true,
          groundY: MEZZ_Y,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Twin_Escalator_Banks", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Turnstile_Entry_Gates (24 Mi Movilidad NFC stainless fare-control pedestals)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Turnstile_Entry_Gates");
    const mbBody = grp.addPrimitive(matStainlessSatin, "turnstile_stainless_cabinets");
    const mbTop = grp.addPrimitive(matGunmetal, "turnstile_reader_decks");
    const mbPaddle = grp.addPrimitive(matOrangeSign, "turnstile_paddles_and_nfc_rings");

    // North & South Mezzanine Fare-Gate Arrays at Z = -22.5 m and Z = +22.5 m (12 pedestals per array = 24 total)
    for (const gz of [-22.5, 22.5]) {
      for (let g = 0; g < 12; g++) {
        const gx = -11.0 + g * 2.0;

        // Sleek stainless cabinet body + rounded front & rear bullnose drums (Y = 6.25 .. 7.25 m)
        mbBody.addBox(gx, MEZZ_Y + 0.48, gz, 0.26, 0.96, 1.36, colStainless, {
          skipBottom: true,
          groundY: MEZZ_Y,
          aoStrength: 0.22,
        });
        for (const endOff of [-0.68, 0.68]) {
          mbBody.addCylinder(gx, MEZZ_Y, gz + endOff, 0.13, 0.13, 0.96, 12, colStainless, {
            capBottom: false,
            groundY: MEZZ_Y,
            aoStrength: 0.22,
          });
        }

        // Dark tempered-glass reader top deck & glowing Mi Movilidad NFC card tap ring
        mbTop.addBox(gx, MEZZ_Y + 0.98, gz, 0.24, 0.04, 1.56, colGunmetal, { groundY: MEZZ_Y });
        mbPaddle.addRing(gx, MEZZ_Y + 1.005, gz - 0.48, 0.045, 0.082, 0.015, 12, colTransitOrange, {
          groundY: MEZZ_Y,
          aoStrength: 0.02,
        });
        mbPaddle.addRing(gx, MEZZ_Y + 1.005, gz + 0.48, 0.045, 0.082, 0.015, 12, colWarmAmber, {
          groundY: MEZZ_Y,
          aoStrength: 0.02,
        });

        // Retractable safety barrier paddle blades between adjacent pedestals
        if (g < 11) {
          mbPaddle.addBox(gx + 0.42, MEZZ_Y + 0.56, gz, 0.54, 0.68, 0.035, shadeColor(colTransitOrange, 0.92), {
            groundY: MEZZ_Y,
            aoStrength: 0.08,
          });
          mbPaddle.addBox(gx + 1.58, MEZZ_Y + 0.56, gz, 0.54, 0.68, 0.035, shadeColor(colTransitOrange, 0.92), {
            groundY: MEZZ_Y,
            aoStrength: 0.08,
          });
        }
      }

      // Flanking stainless guide barriers closing outer concourse edges to walls
      for (const side of [-1, 1]) {
        mbBody.addTube(
          [
            [side * 11.4, MEZZ_Y + 1.02, gz],
            [side * 14.2, MEZZ_Y + 1.02, gz],
            [side * 17.1, MEZZ_Y + 1.02, gz],
          ],
          0.042,
          6,
          colStainless,
          { groundY: MEZZ_Y }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Turnstile_Entry_Gates", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Platform_Glass_Screen_Doors (Full-length automated L3 PSD safety barriers)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Platform_Glass_Screen_Doors");
    const mbFrame = grp.addPrimitive(matGunmetal, "psd_portal_mullions_and_headers");
    const mbGlass = grp.addPrimitive(matSafetyGlass, "psd_sliding_glass_doors");
    const mbHeader = grp.addPrimitive(matBronzeCopper, "psd_linea3_fascia_ribbon");
    const mbLed = grp.addPrimitive(matOrangeSign, "psd_door_status_indicators");

    // West (X = -9.18) and East (X = +9.18) full-length Platform Screen Door walls (Z in [-33.6, +33.6], Y = 1.05 .. 3.65 m)
    const numPsdBays = 16;
    const psdLen = 67.2;
    const bayZ = psdLen / numPsdBays; // 4.20 m per car door module

    for (const side of [-1, 1]) {
      const px = side * 9.18;

      // Continuous curved brushed bronze-stainless top header beam (Y = 3.25 .. 3.68 m)
      mbFrame.addBox(px, PLAT_Y + 2.40, 0, 0.28, 0.44, psdLen + 0.4, colGunmetal, {
        groundY: PLAT_Y,
        aoStrength: 0.18,
      });
      mbHeader.addBox(px - side * 0.15, PLAT_Y + 2.42, 0, 0.04, 0.26, psdLen, colCopperBronze, {
        groundY: PLAT_Y,
        aoStrength: 0.12,
      });

      for (let b = 0; b <= numPsdBays; b++) {
        const mz = -psdLen * 0.5 + b * bayZ;
        // Vertical structural PSD mullion post
        mbFrame.addBox(px, PLAT_Y + 1.10, mz, 0.24, 2.20, 0.22, colGunmetal, {
          skipBottom: true,
          groundY: PLAT_Y,
          aoStrength: 0.24,
        });

        if (b < numPsdBays) {
          const cz = mz + bayZ * 0.5;
          // Fixed side glass screens + central bi-parting sliding safety glass doors
          for (const fixedOff of [-1.52, 1.52]) {
            mbGlass.addBox(px, PLAT_Y + 1.08, cz + fixedOff, 0.08, 2.14, 0.92, colTintedGlass, {
              skipBottom: true,
              groundY: PLAT_Y,
              aoStrength: 0.14,
            });
          }
          for (const slideOff of [-0.52, 0.52]) {
            mbGlass.addBox(px - side * 0.05, PLAT_Y + 1.06, cz + slideOff, 0.06, 2.10, 0.98, shadeColor(colTerrazzoLight, 0.72), {
              skipBottom: true,
              groundY: PLAT_Y,
              aoStrength: 0.12,
            });
            mbFrame.addBox(px - side * 0.09, PLAT_Y + 1.05, cz + slideOff * 0.32, 0.03, 0.52, 0.04, colStainless, {
              groundY: PLAT_Y,
            });
          }
          // Illuminated orange door-cycle status beacon above each sliding doorway
          mbLed.addBox(px - side * 0.16, PLAT_Y + 2.24, cz, 0.04, 0.08, 1.15, colTransitOrange, {
            groundY: PLAT_Y,
            aoStrength: 0.02,
          });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Platform_Glass_Screen_Doors", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Illuminated_Route_Totems (Wayfinding monoliths, blade signs & seating pods)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Illuminated_Route_Totems");
    const mbFrame = grp.addPrimitive(matGunmetal, "totem_housings_and_benches");
    const mbBronze = grp.addPrimitive(matBronzeCopper, "bench_seats_and_totem_trim");
    const mbMap = grp.addPrimitive(matWarmLed, "backlit_system_route_maps");
    const mbBadge = grp.addPrimitive(matOrangeSign, "linea3_station_badges");

    // 6 Freestanding Backlit SITEUR Route Map Monolith Totems (4 on Island Platform, 2 on Mezzanines)
    const totemSpecs = [
      [0.0, PLAT_Y, -22.0],
      [0.0, PLAT_Y, -10.5],
      [0.0, PLAT_Y, 10.5],
      [0.0, PLAT_Y, 22.0],
      [0.0, MEZZ_Y, -17.5],
      [0.0, MEZZ_Y, 17.5],
    ];
    for (const [tx, ty, tz] of totemSpecs) {
      mbFrame.addBox(tx, ty + 1.55, tz, 1.28, 3.10, 0.26, colGunmetal, {
        skipBottom: true,
        groundY: ty,
        aoStrength: 0.22,
      });
      // Rounded bronze side pilasters
      for (const sx of [-0.64, 0.64]) {
        mbBronze.addCylinder(tx + sx, ty, tz, 0.13, 0.13, 3.10, 12, colCopperBronze, {
          capBottom: false,
          groundY: ty,
        });
      }
      // Double-sided glowing backlit transit map face + Guadalajara Centro L3 header badge
      for (const sz of [-0.14, 0.14]) {
        mbMap.addBox(tx, ty + 1.48, tz + sz, 1.06, 1.75, 0.03, colWarmAmber, {
          groundY: ty,
          aoStrength: 0.02,
        });
        mbBadge.addBox(tx, ty + 2.68, tz + sz, 1.08, 0.38, 0.04, colTransitOrange, {
          groundY: ty,
          aoStrength: 0.02,
        });
      }
    }

    // 8 Suspended Overhead Directional Wayfinding Lightbox Signs
    for (const [sx, sy, sz] of [
      [-4.2, PLAT_Y + 3.45, -15.5],
      [4.2, PLAT_Y + 3.45, -15.5],
      [-4.2, PLAT_Y + 3.45, 15.5],
      [4.2, PLAT_Y + 3.45, 15.5],
      [-5.5, MEZZ_Y + 3.35, -22.5],
      [5.5, MEZZ_Y + 3.35, -22.5],
      [-5.5, MEZZ_Y + 3.35, 22.5],
      [5.5, MEZZ_Y + 3.35, 22.5],
    ]) {
      mbFrame.addBox(sx, sy, sz, 4.40, 0.56, 0.18, colGunmetal, { groundY: sy - 2.0 });
      mbBadge.addBox(sx - 1.55, sy, sz, 0.92, 0.44, 0.22, colTransitOrange, { groundY: sy - 2.0 });
      mbMap.addBox(sx + 0.52, sy, sz, 2.95, 0.40, 0.21, colWarmAmber, { groundY: sy - 2.0 });
    }

    // 8 Ergonomic Sculpted Platform Passenger Seating Pods (curved cast-metal legs + warm bronze-timber slats)
    for (const bx of [-3.6, 3.6]) {
      for (const bz of [-27.5, -18.5, 18.5, 27.5]) {
        mbFrame.addTube(
          [
            [bx - 0.36, PLAT_Y, bz - 1.2],
            [bx, PLAT_Y + 0.44, bz - 1.2],
            [bx + 0.36, PLAT_Y, bz - 1.2],
          ],
          0.055,
          6,
          colGunmetal,
          { groundY: PLAT_Y }
        );
        mbFrame.addTube(
          [
            [bx - 0.36, PLAT_Y, bz + 1.2],
            [bx, PLAT_Y + 0.44, bz + 1.2],
            [bx + 0.36, PLAT_Y, bz + 1.2],
          ],
          0.055,
          6,
          colGunmetal,
          { groundY: PLAT_Y }
        );
        mbBronze.addBox(bx, PLAT_Y + 0.47, bz, 0.78, 0.08, 3.10, colCopperBronze, {
          groundY: PLAT_Y,
          aoStrength: 0.20,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Illuminated_Route_Totems", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Ticket_Kiosk_Booths (Curved customer-service pavilions & Mi Movilidad TVMs)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Ticket_Kiosk_Booths");
    const mbBooth = grp.addPrimitive(matBronzeCopper, "customer_service_kiosk_booths");
    const mbMetal = grp.addPrimitive(matGunmetal, "tvm_vending_cabinets");
    const mbGlass = grp.addPrimitive(matSafetyGlass, "kiosk_curved_glazing");
    const mbScreen = grp.addPrimitive(matWarmLed, "tvm_touchscreens_and_headers");

    // 2 Rounded SITEUR Customer-Service Ticket Pavilions on North & South Mezzanines (X = -13.6, Z = ±28.6)
    for (const zSign of [-1, 1]) {
      const kx = -13.6;
      const kz = zSign * 28.6;

      // Sculpted cylindrical bullnose counter base + slatted copper canopy crown
      mbBooth.addCylinder(kx, MEZZ_Y, kz, 2.15, 2.15, 1.12, 24, colCopperBronze, {
        capBottom: false,
        groundY: MEZZ_Y,
        aoStrength: 0.24,
      });
      mbMetal.addCylinder(kx, MEZZ_Y + 1.10, kz, 2.26, 2.26, 0.08, 24, colTerrazzoLight, {
        groundY: MEZZ_Y,
      });
      // Panoramic curved glass enclosure (Y = 7.40 .. 8.85 m)
      mbGlass.addCylinder(kx, MEZZ_Y + 1.18, kz, 1.98, 1.98, 1.48, 24, colTintedGlass, {
        capBottom: false,
        groundY: MEZZ_Y,
        aoStrength: 0.14,
      });
      // Slatted bronze acoustic roof cap + glowing amber cove band
      mbBooth.addLathe(
        kx,
        MEZZ_Y + 2.66,
        kz,
        [
          [2.02, 0.0],
          [2.38, 0.14],
          [2.38, 0.34],
          [1.85, 0.44],
          [0.0, 0.44],
        ],
        24,
        colCopperBronze,
        { groundY: MEZZ_Y, aoStrength: 0.16 }
      );
      mbScreen.addRing(kx, MEZZ_Y + 2.63, kz, 1.96, 2.12, 0.06, 24, colWarmAmber, {
        groundY: MEZZ_Y,
        aoStrength: 0.02,
      });
    }

    // 12 Mi Movilidad Smartcard Vending Machine Kiosks (6 along East North-Mezzanine, 6 along East South-Mezzanine)
    for (const zSign of [-1, 1]) {
      for (let m = 0; m < 6; m++) {
        const mx = 16.55;
        const mz = zSign * (25.5 + m * 1.45);
        mbMetal.addBox(mx, MEZZ_Y + 1.08, mz, 0.78, 2.16, 1.12, colGunmetal, {
          skipBottom: true,
          groundY: MEZZ_Y,
          aoStrength: 0.24,
        });
        mbBooth.addBox(mx - 0.36, MEZZ_Y + 1.95, mz, 0.10, 0.36, 1.06, colCopperBronze, {
          groundY: MEZZ_Y,
        });
        // Warm illuminated touchscreen & card-slot bezel
        mbScreen.addBox(mx - 0.40, MEZZ_Y + 1.32, mz - 0.12, 0.04, 0.56, 0.48, colWarmAmber, {
          groundY: MEZZ_Y,
          aoStrength: 0.02,
        });
        mbScreen.addBox(mx - 0.40, MEZZ_Y + 1.95, mz, 0.04, 0.18, 0.92, colTransitOrange, {
          groundY: MEZZ_Y,
          aoStrength: 0.02,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Ticket_Kiosk_Booths", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Linear_Light_Troughs (Recessed coffer LED troughs & soffit wash ribbons)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Linear_Light_Troughs");
    const mbChannel = grp.addPrimitive(matGunmetal, "linear_light_housing_channels");
    const mbLed = grp.addPrimitive(matWarmLed, "warm_amber_led_diffusers");

    // Longitudinal Warm Linear LED Troughs recessed across the Coffered Concrete Ceiling (Y = 11.02 m)
    const ceilingLanesX = [-14.4, -8.65, -2.9, 2.9, 8.65, 14.4];
    for (const lx of ceilingLanesX) {
      const isCenterCut = Math.abs(lx) < 6.0;
      const zRuns = isCenterCut
        ? [
            [-34.0, -14.8],
            [14.8, 34.0],
          ]
        : [[-34.0, 34.0]];

      for (const [zA, zB] of zRuns) {
        const zMid = (zA + zB) * 0.5;
        const zLen = zB - zA;
        mbChannel.addBox(lx, CEIL_Y + 0.04, zMid, 0.34, 0.12, zLen, colGunmetal, { groundY: 10.0 });
        mbLed.addBox(lx, CEIL_Y - 0.01, zMid, 0.22, 0.06, zLen - 0.2, colWarmAmber, {
          groundY: 10.0,
          aoStrength: 0.01,
        });
      }
    }

    // Under-Mezzanine Soffit Linear Light Troughs illuminating the Island Train Platform (Y = 5.76 m)
    for (const zMid of [-24.6, 24.6]) {
      for (const lx of [-6.2, -2.1, 2.1, 6.2]) {
        mbChannel.addBox(lx, 5.78, zMid, 0.28, 0.08, 19.6, colGunmetal, { groundY: 5.0 });
        mbLed.addBox(lx, 5.73, zMid, 0.18, 0.05, 19.4, colWarmAmber, { groundY: 5.0, aoStrength: 0.01 });
      }
    }

    // Continuous Warm Perimeter Cove Wash Ribbons along Acoustic Copper Walls (Y = 10.65 m & Y = 4.95 m)
    for (const side of [-1, 1]) {
      mbLed.addBox(side * 17.12, 10.65, 0, 0.10, 0.08, 68.5, colWarmAmber, { groundY: 9.0, aoStrength: 0.01 });
      mbLed.addBox(side * 17.12, 5.35, 0, 0.08, 0.07, 68.5, colWarmAmber, { groundY: 5.0, aoStrength: 0.01 });
    }

    childNodes.push(scene.addNode({ name: "Warm_Linear_Light_Troughs", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 9. Root Node (SiteurTransfer_Root)
  // -------------------------------------------------------------------------
  scene.addNode({
    name: "SiteurTransfer_Root",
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
    builderScript: "build_I05.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: clampOffset(entry.catedralOffsetM),
    yawDeg: entry.yawDeg ?? 0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I05:", JSON.stringify(stats));
}

function clampOffset(arr) {
  if (!Array.isArray(arr)) return [0, 0, 0];
  return arr.map((v) => clamp(Number(v) || 0, -1e6, 1e6));
}

buildI05();
