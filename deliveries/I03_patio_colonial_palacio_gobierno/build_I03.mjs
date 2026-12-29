#!/usr/bin/env node
/**
 * Wave-3 Interior Shard Builder: I03 — Patio Colonial Palacio de Gobierno y Escalinata
 * Centro Historico, Guadalajara (Baroque Courtyard & Imperial Split Staircase)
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
const entry = (queueData.shards || []).find((s) => s.id === "I03");
if (!entry) {
  throw new Error("Shard I03 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

/**
 * Vertex-shared 3D beveled colonial cantera flagstone grid (8 vertices, 10 tris per slab).
 */
function addFlagstoneGrid(mb, x0, x1, z0, z1, yBase, nx, nz, colA, colB, bevelH = 0.016) {
  const dx = (x1 - x0) / nx;
  const dz = (z1 - z0) / nz;
  const gap = 0.018;
  const bev = 0.028;

  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const cx = x0 + (ix + 0.5) * dx;
      const cz = z0 + (iz + 0.5) * dz;
      const hx0 = Math.max(0.05, dx * 0.5 - gap);
      const hz0 = Math.max(0.05, dz * 0.5 - gap);
      const hx1 = Math.max(0.03, hx0 - bev);
      const hz1 = Math.max(0.03, hz0 - bev);

      const hash = Math.sin(ix * 17.31 + iz * 43.97) * 43758.5453;
      const jitter = 0.93 + 0.14 * (hash - Math.floor(hash));
      const checker = (ix + iz) % 2 === 0;
      const topCol = shadeColor(checker ? colA : colB, jitter);
      const sideCol = shadeColor(topCol, 0.78);

      const s = mb.vertexCount;
      mb.addVertex(cx - hx0, yBase, cz + hz0, -0.35, 0.86, 0.35, 0, 1, sideCol);
      mb.addVertex(cx + hx0, yBase, cz + hz0, 0.35, 0.86, 0.35, 1, 1, sideCol);
      mb.addVertex(cx + hx0, yBase, cz - hz0, 0.35, 0.86, -0.35, 1, 0, sideCol);
      mb.addVertex(cx - hx0, yBase, cz - hz0, -0.35, 0.86, -0.35, 0, 0, sideCol);

      mb.addVertex(cx - hx1, yBase + bevelH, cz + hz1, 0, 1, 0, 0.08, 0.92, topCol);
      mb.addVertex(cx + hx1, yBase + bevelH, cz + hz1, 0, 1, 0, 0.92, 0.92, topCol);
      mb.addVertex(cx + hx1, yBase + bevelH, cz - hz1, 0, 1, 0, 0.92, 0.08, topCol);
      mb.addVertex(cx - hx1, yBase + bevelH, cz - hz1, 0, 1, 0, 0.08, 0.08, topCol);

      mb.addQuad(s + 0, s + 1, s + 5, s + 4);
      mb.addQuad(s + 1, s + 2, s + 6, s + 5);
      mb.addQuad(s + 2, s + 3, s + 7, s + 6);
      mb.addQuad(s + 3, s + 0, s + 4, s + 7);
      mb.addQuad(s + 4, s + 5, s + 6, s + 7);
    }
  }
}

function buildI03() {
  const scene = new GltfSceneBuilder("I03_Patio_Colonial_Palacio_Gobierno");

  // Authentic Baroque Guadalajara Palace PBR Materials (100% Zero-Blue)
  const matCanteraHoney = scene.addMaterial("Cantera_Dorada_Palacio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.76,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Barroca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matMuralCrimson = scene.addMaterial("Fresco_Mural_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.72,
  });
  const matWroughtIron = scene.addMaterial("Hierro_Forjado_Virreinal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.42,
  });
  const matBrassGilded = scene.addMaterial("Bronce_Dorado_Candiles", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.28,
  });
  const matJadeFountain = scene.addMaterial("Agua_Y_Follaje_Jade_Patio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.20,
    roughnessFactor: 0.24,
  });
  const matCandleGlow = scene.addMaterial("Luz_Ambar_Candil_Colonial", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.62, 0.16],
  });

  // Palette from WORK_QUEUE.json (#D8B892, #C4976C, #B84A2E, #4A3C31, #E6B44C, #2D6A4F)
  const colHoneyCantera = hexToLinear("#D8B892");
  const colOchreCantera = hexToLinear("#C4976C");
  const colMuralCrimson = hexToLinear("#B84A2E");
  const colColonialIron = hexToLinear("#4A3C31");
  const colGildedGold = hexToLinear("#E6B44C");
  const colJadePatio = hexToLinear("#2D6A4F");

  const colLightStone = shadeColor(colHoneyCantera, 1.08);
  const colDarkTimber = shadeColor(colColonialIron, 1.12);
  const colFrothWater = shadeColor(colHoneyCantera, 1.15);

  const PATIO_Y = 0.24; // Central open-sky courtyard flagstone elevation
  const AMB_Y = 0.42; // Raised 4-sided ground cloister ambulatory elevation
  const UPPER_Y = 7.42; // Second-story Baroque gallery floor elevation
  const ROOF_Y = 14.42; // Upper arcade entablature crown elevation

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Courtyard_Flagstone_Floor (38 x 38 m grounded at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Courtyard_Flagstone_Floor");
    const mbBase = grp.addPrimitive(matCanteraCarved, "courtyard_foundation_and_curbs");
    const mbPaver = grp.addPrimitive(matCanteraHoney, "beveled_cantera_flagstones");

    // Full 38 x 38 m foundation plinth grounded strictly at Y = 0.0000 m
    mbBase.addBox(0, 0.12, 0, 38.0, 0.24, 38.0, colOchreCantera, { groundY: 0.0, aoStrength: 0.26 });

    // 4-Sided Raised Ground Cloister Ambulatory Floor Decks (Y = 0.24 .. 0.42 m) framing 21.6 x 21.6 m Open Patio
    mbBase.addBox(0, 0.33, -14.9, 38.0, 0.18, 8.2, colHoneyCantera, { skipBottom: true, groundY: 0.0 });
    mbBase.addBox(0, 0.33, 14.9, 38.0, 0.18, 8.2, colHoneyCantera, { skipBottom: true, groundY: 0.0 });
    mbBase.addBox(-14.9, 0.33, 0, 8.2, 0.18, 21.6, colHoneyCantera, { skipBottom: true, groundY: 0.0 });
    mbBase.addBox(14.9, 0.33, 0, 8.2, 0.18, 21.6, colHoneyCantera, { skipBottom: true, groundY: 0.0 });

    // Molded Cantera Threshold Step Ring framing the Open Central Courtyard (21.6 x 21.6 m)
    mbBase.addCorniceProfile(0, PATIO_Y, 0, 21.6, 0.18, null, colLightStone, {
      wrapRect: [21.2, 21.2],
      height: 0.18,
      groundY: PATIO_Y,
      aoStrength: 0.20,
    });

    // Sculpted 3D Beveled Cantera Flagstone Courtyard Paving (16 x 16 = 256 slabs in central patio)
    addFlagstoneGrid(mbPaver, -10.3, 10.3, -10.3, 10.3, PATIO_Y, 16, 16, colHoneyCantera, colOchreCantera, 0.016);

    // Sculpted Beveled Flagstone Ambulatory Corridors on all 4 ground portales
    addFlagstoneGrid(mbPaver, -17.8, 17.8, 11.4, 17.8, AMB_Y, 20, 4, colLightStone, colHoneyCantera, 0.014);
    addFlagstoneGrid(mbPaver, -17.8, -11.4, -10.8, 10.8, AMB_Y, 4, 14, colLightStone, colHoneyCantera, 0.014);
    addFlagstoneGrid(mbPaver, 11.4, 17.8, -10.8, 10.8, AMB_Y, 4, 14, colLightStone, colHoneyCantera, 0.014);

    // Ceremonial Cruciform Stone Runner Bands across Patio connecting Fountain to Zaguan & Imperial Staircase
    mbBase.addBox(0, PATIO_Y + 0.018, 0, 2.2, 0.012, 20.8, shadeColor(colOchreCantera, 0.88), {
      skipBottom: true,
      groundY: PATIO_Y,
    });
    mbBase.addBox(0, PATIO_Y + 0.018, 0, 20.8, 0.012, 2.2, shadeColor(colOchreCantera, 0.88), {
      skipBottom: true,
      groundY: PATIO_Y,
    });

    childNodes.push(scene.addNode({ name: "Courtyard_Flagstone_Floor", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Ground_Floor_Four_Arcades (20 honey-cantera Baroque arches, columns & walls)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Ground_Floor_Four_Arcades");
    const mbArcade = grp.addPrimitive(matCanteraHoney, "ground_baroque_arcades");
    const mbCarved = grp.addPrimitive(matCanteraCarved, "ground_fluted_columns_and_portals");
    const mbTimber = grp.addPrimitive(matWroughtIron, "ambulatory_vigas_and_zaguan_doors");

    // 4-Sided Ground-Floor Semicircular Baroque Arcades (5 bays x 4.32 m = 21.6 m per side, Y = 0.42 .. 7.42 m)
    const arcadeSides = [
      [0, -10.9, 0.0], // North arcade (opens onto Imperial Split Staircase!)
      [0, 10.9, Math.PI], // South arcade (opens onto Main Zaguan Entrance!)
      [-10.9, 0, Math.PI * 0.5], // West arcade
      [10.9, 0, -Math.PI * 0.5], // East arcade
    ];
    for (const [ax, az, yaw] of arcadeSides) {
      mbArcade.addArcadeRow(ax, AMB_Y, az, 5, 4.32, 7.00, 0.78, 0.74, colHoneyCantera, {
        yaw,
        segs: 16,
        plinthHeight: 0.58,
        corniceHeight: 0.62,
        keystone: true,
        groundY: AMB_Y,
        aoStrength: 0.30,
      });

      // Engaged Fluted Tuscan-Baroque Half-Columns facing the courtyard on every pier
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      for (let j = 0; j <= 5; j++) {
        const lx = -10.8 + j * 4.32;
        const lz = 0.42;
        const px = ax + lx * cy + lz * sy;
        const pz = az - lx * sy + lz * cy;

        mbCarved.addLathe(
          px,
          AMB_Y,
          pz,
          [
            [0.38, 0.0],
            [0.38, 0.52],
            [0.32, 0.64],
            [0.27, 0.78],
          ],
          14,
          colOchreCantera,
          { groundY: AMB_Y, aoStrength: 0.32 }
        );
        mbArcade.addCylinder(px, AMB_Y + 0.78, pz, 0.26, 0.23, 4.85, 24, colLightStone, {
          flutes: 12,
          fluteDepth: 0.08,
          rings: 3,
          capBottom: false,
          capTop: false,
          groundY: AMB_Y,
          aoStrength: 0.28,
        });
        mbCarved.addLathe(
          px,
          AMB_Y + 5.63,
          pz,
          [
            [0.23, 0.0],
            [0.32, 0.18],
            [0.36, 0.32],
          ],
          14,
          colOchreCantera,
          { groundY: AMB_Y, aoStrength: 0.22 }
        );
      }
    }

    // Perimeter Ground-Floor Palace Courtyard Walls (East X=+18.65, West X=-18.65, South Z=+18.65, North flanks)
    for (const side of [-1, 1]) {
      mbArcade.addBox(side * 18.65, AMB_Y + 3.50, 0, 0.70, 7.00, 38.0, colHoneyCantera, {
        skipBottom: true,
        groundY: AMB_Y,
        aoStrength: 0.32,
      });
      // 5 Carved Baroque Office Doorway Surrounds along East & West Ground Galleries
      for (let d = -2; d <= 2; d++) {
        const dz = d * 6.2;
        mbCarved.addBox(side * 18.22, AMB_Y + 1.85, dz, 0.22, 3.70, 2.15, colOchreCantera, {
          skipBottom: true,
          groundY: AMB_Y,
        });
        mbTimber.addBox(side * 18.20, AMB_Y + 1.65, dz, 0.14, 3.30, 1.65, colDarkTimber, {
          skipBottom: true,
          groundY: AMB_Y,
        });
      }
    }
    // South Perimeter Wall with Monumental Arched Zaguan Main Entrance Portal (Z = +18.65)
    mbArcade.addBox(-11.0, AMB_Y + 3.50, 18.65, 14.6, 7.00, 0.70, colHoneyCantera, {
      skipBottom: true,
      groundY: AMB_Y,
    });
    mbArcade.addBox(11.0, AMB_Y + 3.50, 18.65, 14.6, 7.00, 0.70, colHoneyCantera, {
      skipBottom: true,
      groundY: AMB_Y,
    });
    mbCarved.addArch(0, AMB_Y, 18.55, 7.4, 6.80, 0.85, 0.75, 18, colOchreCantera, {
      spandrel: true,
      keystone: true,
      groundY: AMB_Y,
    });
    // Studded Colonial Sabino Wood Zaguan Gates
    mbTimber.addBox(-1.45, AMB_Y + 2.40, 18.48, 2.75, 4.80, 0.16, colDarkTimber, { skipBottom: true, groundY: AMB_Y });
    mbTimber.addBox(1.45, AMB_Y + 2.40, 18.48, 2.75, 4.80, 0.16, colDarkTimber, { skipBottom: true, groundY: AMB_Y });

    // North Flank Ground Walls framing the Recessed Imperial Stairwell Hall (X in [±9.2 .. ±18.6])
    for (const side of [-1, 1]) {
      mbArcade.addBox(side * 13.9, AMB_Y + 3.50, -18.65, 9.4, 7.00, 0.70, colHoneyCantera, {
        skipBottom: true,
        groundY: AMB_Y,
      });
    }

    // Upper Gallery Structural Floor Slabs (Y = 7.12 .. 7.42 m) leaving North Stairwell Void (X in [-8.8, +8.8], Z in [-18.3, -11.3]) open!
    mbArcade.addBox(0, 7.27, 14.9, 37.2, 0.30, 7.6, colHoneyCantera, { groundY: 5.0 }); // South gallery slab
    mbArcade.addBox(-14.9, 7.27, 0, 7.6, 0.30, 22.8, colHoneyCantera, { groundY: 5.0 }); // West gallery slab
    mbArcade.addBox(14.9, 7.27, 0, 7.6, 0.30, 22.8, colHoneyCantera, { groundY: 5.0 }); // East gallery slab
    mbArcade.addBox(-13.7, 7.27, -14.9, 9.8, 0.30, 7.6, colHoneyCantera, { groundY: 5.0 }); // NW corner gallery
    mbArcade.addBox(13.7, 7.27, -14.9, 9.8, 0.30, 7.6, colHoneyCantera, { groundY: 5.0 }); // NE corner gallery

    // Exposed Colonial Cedar Ceiling Vigas beneath South, East & West Ground Galleries (Y = 6.95 m)
    for (let v = -8; v <= 8; v++) {
      const pos = v * 2.1;
      mbTimber.addBox(pos, 6.96, 14.9, 0.22, 0.28, 7.2, colDarkTimber, { groundY: 5.0 });
      if (Math.abs(pos) < 11.2) {
        mbTimber.addBox(-14.9, 6.96, pos, 7.2, 0.28, 0.22, colDarkTimber, { groundY: 5.0 });
        mbTimber.addBox(14.9, 6.96, pos, 7.2, 0.28, 0.22, colDarkTimber, { groundY: 5.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Ground_Floor_Four_Arcades", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Upper_Gallery_Arcades (20 second-story Baroque arches, gargoyles & urns)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Upper_Gallery_Arcades");
    const mbArcade = grp.addPrimitive(matCanteraHoney, "upper_baroque_arcades_and_cornices");
    const mbCarved = grp.addPrimitive(matCanteraCarved, "upper_fluted_columns_gargoyles_and_urns");
    const mbTile = grp.addPrimitive(matMuralCrimson, "gallery_terracotta_roof_eaves");

    const arcadeSides = [
      [0, -10.9, 0.0],
      [0, 10.9, Math.PI],
      [-10.9, 0, Math.PI * 0.5],
      [10.9, 0, -Math.PI * 0.5],
    ];

    for (const [ax, az, yaw] of arcadeSides) {
      mbArcade.addArcadeRow(ax, UPPER_Y, az, 5, 4.32, 7.00, 0.74, 0.68, colHoneyCantera, {
        yaw,
        segs: 16,
        plinthHeight: 0.48,
        corniceHeight: 0.72,
        keystone: true,
        groundY: UPPER_Y,
        aoStrength: 0.24,
      });

      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      for (let j = 0; j <= 5; j++) {
        const lx = -10.8 + j * 4.32;
        const lz = 0.40;
        const px = ax + lx * cy + lz * sy;
        const pz = az - lx * sy + lz * cy;

        // Fluted Baroque Upper Engaged Columns
        mbArcade.addCylinder(px, UPPER_Y + 0.52, pz, 0.23, 0.20, 5.05, 22, colLightStone, {
          flutes: 11,
          fluteDepth: 0.08,
          rings: 3,
          capBottom: false,
          capTop: false,
          groundY: UPPER_Y,
          aoStrength: 0.24,
        });
        mbCarved.addLathe(
          px,
          UPPER_Y + 5.55,
          pz,
          [
            [0.20, 0.0],
            [0.30, 0.16],
            [0.34, 0.28],
          ],
          14,
          colOchreCantera,
          { groundY: UPPER_Y }
        );

        // Carved Baroque Cantera Cannon-Spout Gargoyles projecting into courtyard at Y = 14.25 m
        if (j > 0 && j < 5) {
          const gx0 = ax + lx * cy + 0.42 * sy;
          const gz0 = az - lx * sy + 0.42 * cy;
          const gx1 = ax + lx * cy + 1.38 * sy;
          const gz1 = az - lx * sy + 1.38 * cy;
          mbCarved.addTube(
            [
              [gx0, ROOF_Y - 0.18, gz0],
              [(gx0 + gx1) * 0.5, ROOF_Y - 0.22, (gz0 + gz1) * 0.5],
              [gx1, ROOF_Y - 0.26, gz1],
            ],
            0.11,
            8,
            colOchreCantera,
            { groundY: 12.0 }
          );
        }

        // Carved Rooftop Baroque Parapet Pedestals & Turned Flame-Urn Finials (Y = 14.42 .. 16.48 m)
        mbCarved.addBox(px, ROOF_Y + 0.46, pz, 0.64, 0.92, 0.64, colOchreCantera, {
          yaw,
          groundY: ROOF_Y,
        });
        mbCarved.addLathe(
          px,
          ROOF_Y + 0.92,
          pz,
          [
            [0.22, 0.0],
            [0.14, 0.14],
            [0.28, 0.38],
            [0.26, 0.58],
            [0.14, 0.76],
            [0.18, 0.88],
            [0.06, 1.04],
            [0.0, 1.14],
          ],
          16,
          colLightStone,
          { groundY: ROOF_Y, aoStrength: 0.14 }
        );
      }
    }

    // Perimeter Second-Story Palace Courtyard Walls & Baroque Crown Cornice (Y = 7.42 .. 15.10 m)
    for (const side of [-1, 1]) {
      mbArcade.addBox(side * 18.65, UPPER_Y + 3.55, 0, 0.70, 7.10, 38.0, colHoneyCantera, {
        skipBottom: true,
        groundY: UPPER_Y,
      });
    }
    mbArcade.addBox(0, UPPER_Y + 3.55, 18.65, 36.6, 7.10, 0.70, colHoneyCantera, {
      skipBottom: true,
      groundY: UPPER_Y,
    });
    for (const side of [-1, 1]) {
      mbArcade.addBox(side * 13.9, UPPER_Y + 3.55, -18.65, 9.4, 7.10, 0.70, colHoneyCantera, {
        skipBottom: true,
        groundY: UPPER_Y,
      });
    }
    mbArcade.addCorniceProfile(0, ROOF_Y, 0, 38.0, 0.38, null, colOchreCantera, {
      wrapRect: [37.2, 37.2],
      height: 0.58,
      groundY: 13.0,
      aoStrength: 0.16,
    });

    // Terracotta Barrel-Tile Roof Slopes crowning South, East & West Upper Galleries (leaving central courtyard & North Stairwell cutaway clear!)
    mbTile.addPitchedTileRoof(0, ROOF_Y + 0.15, 14.9, 36.8, 1.25, 7.0, colMuralCrimson, {
      ridgeAlong: "x",
      overhang: 0.20,
      tilePitch: 0.52,
      maxCourses: 34,
      groundY: ROOF_Y,
    });
    mbTile.addPitchedTileRoof(-14.9, ROOF_Y + 0.15, 0, 7.0, 1.25, 22.0, colMuralCrimson, {
      overhang: 0.20,
      tilePitch: 0.52,
      maxCourses: 30,
      groundY: ROOF_Y,
    });
    mbTile.addPitchedTileRoof(14.9, ROOF_Y + 0.15, 0, 7.0, 1.25, 22.0, colMuralCrimson, {
      overhang: 0.20,
      tilePitch: 0.52,
      maxCourses: 30,
      groundY: ROOF_Y,
    });

    childNodes.push(scene.addNode({ name: "Upper_Gallery_Arcades", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Ceremonial_Split_Staircase (Imperial central + dual return flights & balusters)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Ceremonial_Split_Staircase");
    const mbSteps = grp.addPrimitive(matCanteraHoney, "imperial_cantera_stair_flights");
    const mbBaluster = grp.addPrimitive(matCanteraCarved, "turned_baroque_stair_balustrades");
    const mbCarpet = grp.addPrimitive(matMuralCrimson, "ceremonial_stair_runner");

    const MID_Y = 3.92;

    // Lower Central Broad Flight: 14 sculpted steps ascending South-to-North (Z = -11.4 -> -15.6, X in [-2.6, +2.6], Y = 0.42 -> 3.92 m)
    const nLow = 14;
    for (let s = 0; s < nLow; s++) {
      const u0 = s / nLow;
      const u1 = (s + 1) / nLow;
      const zFront = -11.4 - u0 * 4.2;
      const zBack = -15.6;
      const yStep = AMB_Y + (s + 0.5) * ((MID_Y - AMB_Y) / nLow);
      const stepH = (MID_Y - AMB_Y) / nLow;
      mbSteps.addBox(0, yStep, (zFront + zBack) * 0.5, 5.20, stepH, zFront - zBack, colHoneyCantera, {
        skipBottom: true,
        groundY: AMB_Y,
        aoStrength: 0.26,
      });
      // Crimson ceremonial carpet runner up center of grand steps
      mbCarpet.addBox(0, AMB_Y + u1 * (MID_Y - AMB_Y) + 0.01, zFront - 0.15, 2.10, 0.02, 0.32, colMuralCrimson, {
        skipBottom: true,
        groundY: AMB_Y,
      });
    }

    // Full-Width Ceremonial Mid-Landing Platform beneath Mural Wall (X in [-8.6, +8.6], Z in [-18.3, -15.6], Y = 0.42 .. 3.92 m)
    mbSteps.addBox(0, (AMB_Y + MID_Y) * 0.5, -16.95, 17.2, MID_Y - AMB_Y, 2.70, colOchreCantera, {
      skipBottom: true,
      groundY: AMB_Y,
      aoStrength: 0.30,
    });
    mbCarpet.addBox(0, MID_Y + 0.015, -16.85, 13.8, 0.02, 1.85, colMuralCrimson, {
      skipBottom: true,
      groundY: MID_Y,
    });

    // Twin Symmetrical Upper Return Flights ascending North-to-South (Z = -15.6 -> -11.3, X = ±6.45, Y = 3.92 -> 7.42 m)
    const nUp = 14;
    for (const side of [-1, 1]) {
      const fx = side * 6.45;
      for (let s = 0; s < nUp; s++) {
        const u0 = s / nUp;
        const u1 = (s + 1) / nUp;
        const zStart = -15.6 + u0 * 4.3;
        const zEnd = -11.3;
        const stepH = (UPPER_Y - MID_Y) / nUp;
        const yTop = MID_Y + u1 * (UPPER_Y - MID_Y);
        mbSteps.addBox(fx, yTop - stepH * 0.5, (zStart + zEnd) * 0.5, 3.70, stepH, zEnd - zStart, colHoneyCantera, {
          skipBottom: true,
          groundY: MID_Y,
          aoStrength: 0.24,
        });
        mbCarpet.addBox(fx, yTop + 0.01, zStart + 0.16, 1.65, 0.02, 0.33, colMuralCrimson, {
          skipBottom: true,
          groundY: MID_Y,
        });
      }
    }

    // Turned Baroque Stone Balusters & Swept Cantera Handrails along Lower & Twin Upper Flights (40 turned balusters!)
    for (const side of [-1, 1]) {
      // Lower flight handrails & 8 turned balusters per side
      const lx = side * 2.52;
      mbBaluster.addTube(
        [
          [lx, AMB_Y + 0.98, -11.2],
          [lx, AMB_Y + 0.98, -11.4],
          [lx, MID_Y + 0.96, -15.6],
          [side * 4.55, MID_Y + 0.96, -15.6],
        ],
        0.095,
        8,
        colLightStone,
        { groundY: AMB_Y }
      );
      // Carved stone newel posts with urn finials at foot of Imperial Staircase
      mbBaluster.addBox(lx, AMB_Y + 0.58, -11.18, 0.44, 1.16, 0.44, colOchreCantera, {
        skipBottom: true,
        groundY: AMB_Y,
      });
      mbBaluster.addLathe(
        lx,
        AMB_Y + 1.16,
        -11.18,
        [
          [0.16, 0.0],
          [0.10, 0.08],
          [0.20, 0.22],
          [0.11, 0.36],
          [0.0, 0.44],
        ],
        12,
        colLightStone,
        { groundY: AMB_Y }
      );

      for (let b = 0; b < 8; b++) {
        const u = (b + 0.5) / 8;
        const bz = -11.4 - u * 4.15;
        const by = AMB_Y + u * (MID_Y - AMB_Y);
        mbBaluster.addLathe(
          lx,
          by,
          bz,
          [
            [0.08, 0.0],
            [0.05, 0.16],
            [0.11, 0.38],
            [0.06, 0.68],
            [0.09, 0.88],
          ],
          10,
          colOchreCantera,
          { groundY: AMB_Y }
        );
      }

      // Upper return flight inner handrail & 8 turned balusters per side
      const ux = side * 4.65;
      mbBaluster.addTube(
        [
          [ux, MID_Y + 0.96, -15.6],
          [ux, UPPER_Y + 0.96, -11.3],
        ],
        0.095,
        8,
        colLightStone,
        { groundY: MID_Y }
      );
      for (let b = 0; b < 8; b++) {
        const u = (b + 0.5) / 8;
        const bz = -15.55 + u * 4.20;
        const by = MID_Y + u * (UPPER_Y - MID_Y);
        mbBaluster.addLathe(
          ux,
          by,
          bz,
          [
            [0.08, 0.0],
            [0.05, 0.16],
            [0.11, 0.38],
            [0.06, 0.68],
            [0.09, 0.88],
          ],
          10,
          colOchreCantera,
          { groundY: MID_Y }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Ceremonial_Split_Staircase", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Stairwell_Mural_Vault_Bay (Orozco Hidalgo mural fresco homage & ribbed barrel vault)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stairwell_Mural_Vault_Bay");
    const mbVault = grp.addPrimitive(matCanteraHoney, "stairwell_vault_walls_and_ribs");
    const mbMural = grp.addPrimitive(matMuralCrimson, "orozco_fresco_crimson_flames");
    const mbGold = grp.addPrimitive(matCandleGlow, "mural_torch_fire_and_wash");
    const mbDark = grp.addPrimitive(matWroughtIron, "mural_charcoal_contours");

    // Monumental North Stairwell Enclosure Walls rising to Y = 15.20 m + Semicircular Ribbed Vault reaching Y = 17.92 m!
    // Back Mural Wall (Z = -18.65, X in [-9.2, +9.2], Y = 0.42 .. 15.40 m)
    mbVault.addBox(0, 7.91, -18.65, 18.4, 14.98, 0.70, colHoneyCantera, {
      skipBottom: true,
      groundY: AMB_Y,
      aoStrength: 0.26,
    });
    // East & West Stairwell Cheek Walls (X = ±9.05, Z in [-18.6, -11.0], Y = 0.42 .. 14.50 m)
    for (const side of [-1, 1]) {
      mbVault.addBox(side * 9.05, 7.46, -14.8, 0.65, 14.08, 7.6, colHoneyCantera, {
        skipBottom: true,
        groundY: AMB_Y,
        aoStrength: 0.28,
      });
    }

    // Soaring Transverse Baroque Barrel-Vault Stone Ribs arching across the Stairwell (X = -8.9 .. +8.9, Y = 14.2 -> 17.92 m)
    // Open cutaway clerestory slots between ribs let isometric cameras view the Split Staircase & Mural directly!
    for (let r = 0; r < 5; r++) {
      const rz = -18.3 + r * 1.78;
      const ribPts = [];
      for (let k = 0; k <= 16; k++) {
        const a = (Math.PI * k) / 16;
        ribPts.push([-8.85 * Math.cos(a), 14.25 + 3.45 * Math.sin(a), rz]);
      }
      mbVault.addTube(ribPts, 0.26, 8, colOchreCantera, { groundY: 14.0, aoStrength: 0.16 });
    }
    // Longitudinal Keystone Ridge Spine crowning the Stairwell Barrel Vault at Y = 17.70 .. 17.94 m (matches heightY 18 m!)
    mbVault.addBox(0, 17.76, -14.75, 0.65, 0.36, 7.6, colLightStone, { groundY: 15.0 });

    // SCULPTURAL GEOMETRIC FRESCO RELIEF HOMAGE ("Hidalgo Incendiario" Mural Triptych on North Back Wall & Side Lunettes)
    // Framed inside carved cantera arch molding (X in [-7.8, +7.8], Y = 4.30 .. 15.80 m, Z = -18.24)
    mbDark.addBox(0, 9.65, -18.25, 15.6, 10.4, 0.08, shadeColor(colColonialIron, 0.72), { groundY: 4.0 });
    // Dynamic sweeping diagonal crimson & golden-fire fresco arcs radiating from central heroic figure silhouette
    for (let f = -5; f <= 5; f++) {
      const ang = f * 0.19;
      const flamePts = [
        [f * 0.55, 4.65, -18.18],
        [f * 0.95 + Math.sin(ang) * 1.2, 8.40, -18.16],
        [f * 1.28, 12.60 - Math.abs(f) * 0.38, -18.15],
      ];
      mbMural.addTube(flamePts, 0.28, 6, f % 2 === 0 ? colMuralCrimson : shadeColor(colMuralCrimson, 1.18), {
        groundY: 4.5,
        aoStrength: 0.10,
      });
    }
    // Central Heroic Torchbearer Fresco Relief Silhouette & Blazing Golden Torch
    mbVault.addLathe(
      0,
      5.40,
      -18.12,
      [
        [1.15, 0.0],
        [0.95, 2.4],
        [1.25, 4.6],
        [0.52, 5.4],
        [0.48, 6.1],
        [0.0, 6.2],
      ],
      10,
      colLightStone,
      { groundY: 5.0, aoStrength: 0.14 }
    );
    // Blazing diagonal torch sweeping upward to the right
    mbGold.addTube(
      [
        [-0.8, 9.2, -18.06],
        [0.9, 11.2, -18.04],
        [2.6, 13.4, -18.04],
      ],
      0.24,
      8,
      colGildedGold,
      { groundY: 8.0, aoStrength: 0.02 }
    );
    // Side Wall Mural Panels along East & West Stairwell Walls
    for (const side of [-1, 1]) {
      mbMural.addBox(side * 8.68, 9.40, -14.8, 0.08, 6.80, 6.20, shadeColor(colMuralCrimson, 0.90), {
        groundY: 5.0,
      });
      mbGold.addBox(side * 8.62, 12.95, -14.8, 0.10, 0.12, 5.80, colGildedGold, { groundY: 10.0 });
    }

    childNodes.push(scene.addNode({ name: "Stairwell_Mural_Vault_Bay", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Central_Carved_Stone_Fountain (Novohispano quatrefoil/octagonal fountain)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Carved_Stone_Fountain");
    const mbStone = grp.addPrimitive(matCanteraHoney, "central_fountain_cantera");
    const mbWater = grp.addPrimitive(matJadeFountain, "fountain_water_and_courtyard_palms");
    const mbSpray = grp.addPrimitive(matCandleGlow, "sunlit_fountain_water_jets");

    // 2-Step Octagonal Plinth + Molded Baroque Basin Curb centered at (0, PATIO_Y, 0)
    mbStone.addLathe(
      0,
      PATIO_Y,
      0,
      [
        [3.45, 0.0],
        [3.45, 0.16],
        [3.10, 0.18],
        [3.10, 0.34],
        [2.78, 0.36],
        [2.82, 0.52],
        [2.70, 0.96],
        [2.88, 1.08],
        [2.88, 1.16],
        [2.32, 1.16],
        [2.32, 0.44],
        [0.0, 0.44],
      ],
      8,
      colHoneyCantera,
      { phase: Math.PI / 8, groundY: PATIO_Y, aoStrength: 0.28 }
    );
    mbWater.addCylinder(0, PATIO_Y + 0.98, 0, 2.34, 2.34, 0.04, 8, shadeColor(colJadePatio, 0.85), {
      phase: Math.PI / 8,
      capBottom: false,
      groundY: PATIO_Y + 0.9,
    });

    // Fluted Central Baroque Column + 2 Graduated Scalloped Bowls + Finial (Y = 0.68 .. 3.92 m)
    mbStone.addCylinder(0, PATIO_Y + 0.44, 0, 0.58, 0.48, 1.32, 20, colLightStone, {
      flutes: 10,
      fluteDepth: 0.08,
      rings: 2,
      capBottom: false,
      capTop: false,
      groundY: PATIO_Y + 0.4,
    });
    mbStone.addLathe(
      0,
      PATIO_Y + 1.76,
      0,
      [
        [0.48, 0.0],
        [1.15, 0.28],
        [1.48, 0.46],
        [1.46, 0.54],
        [1.26, 0.54],
        [1.18, 0.36],
        [0.36, 0.34],
        [0.28, 1.12],
        [0.86, 1.36],
        [0.92, 1.44],
        [0.76, 1.44],
        [0.20, 1.26],
        [0.22, 1.56],
        [0.08, 1.82],
        [0.0, 1.90],
      ],
      24,
      colLightStone,
      { groundY: PATIO_Y + 1.5, aoStrength: 0.20 }
    );

    // 12 Parabolic Falling Water Streams & Concentric Ripple Rings
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const pts = [];
      for (let s = 0; s <= 7; s++) {
        const t = s / 7;
        const r = 1.44 + 0.44 * t;
        const y = PATIO_Y + 2.28 - 1.26 * t * t;
        pts.push([r * ca, y, r * sa]);
      }
      mbSpray.addTube(pts, 0.022, 5, colFrothWater, { groundY: 1.2 });
    }
    mbSpray.addRing(0, PATIO_Y + 1.025, 0, 1.82, 1.90, 0.015, 24, colGildedGold, { groundY: 1.2 });

    // 4 Carved Cantera Courtyard Planter Urns with Lush Potted Colonial Palms in Patio Corners
    for (const [ux, uz, seed] of [
      [-8.2, -8.2, 301],
      [8.2, -8.2, 302],
      [-8.2, 8.2, 303],
      [8.2, 8.2, 304],
    ]) {
      mbStone.addLathe(
        ux,
        PATIO_Y,
        uz,
        [
          [0.52, 0.0],
          [0.46, 0.16],
          [0.72, 0.56],
          [0.78, 0.84],
          [0.64, 0.88],
          [0.0, 0.74],
        ],
        18,
        colOchreCantera,
        { groundY: PATIO_Y }
      );
      mbWater.addTreeCluster(ux, PATIO_Y + 0.74, uz, 1, 0.5, 4.2, colColonialIron, colJadePatio, {
        seed,
        trunkSegs: 7,
        canopyLatSegs: 6,
        canopyLonSegs: 8,
        groundY: PATIO_Y,
      });
    }

    childNodes.push(scene.addNode({ name: "Central_Carved_Stone_Fountain", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Wrought_Iron_Gallery_Rails (18 forged colonial Upper Gallery balustrades)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Wrought_Iron_Gallery_Rails");
    const mbIron = grp.addPrimitive(matWroughtIron, "forged_gallery_balustrades");
    const mbBrass = grp.addPrimitive(matBrassGilded, "gilded_rail_rosettes");

    const arcadeSides = [
      [0, -10.9, 0.0, true], // North side: skip central stair landing bays (i=1,3 kept? i=0,4 kept; i=1,3 are upper stair arrivals!)
      [0, 10.9, Math.PI, false],
      [-10.9, 0, Math.PI * 0.5, false],
      [10.9, 0, -Math.PI * 0.5, false],
    ];

    for (const [ax, az, yaw, isNorthStairSide] of arcadeSides) {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const xform = (lx, ly, lz) => [ax + lx * cy + lz * sy, UPPER_Y + ly, az - lx * sy + lz * cy];

      for (let i = 0; i < 5; i++) {
        // Leave bays 1 and 3 on North gallery open where the Twin Upper Return Stair Flights arrive!
        if (isNorthStairSide && (i === 1 || i === 3)) continue;

        const bayCx = -8.64 + i * 4.32;
        const railW = 3.56;

        // Top & Bottom Forged Iron Rails
        for (const ry of [0.16, 1.06]) {
          mbIron.addTube([xform(bayCx - railW * 0.5, ry, 0), xform(bayCx + railW * 0.5, ry, 0)], 0.032, 6, colColonialIron, {
            groundY: UPPER_Y,
          });
        }
        // Molded wooden/brass handrail cap
        mbBrass.addTube(
          [xform(bayCx - railW * 0.5, 1.11, 0), xform(bayCx + railW * 0.5, 1.11, 0)],
          0.026,
          6,
          colGildedGold,
          { groundY: UPPER_Y }
        );

        // 13 Vertical Forged Iron Baluster Bars + Central Baroque Scrollwork Cartouche Ring & Gilded Rosette
        for (let b = -6; b <= 6; b++) {
          const pBot = xform(bayCx + b * 0.27, 0.16, 0);
          mbIron.addCylinder(pBot[0], pBot[1], pBot[2], 0.016, 0.016, 0.90, 5, colColonialIron, {
            capBottom: false,
            capTop: false,
            groundY: UPPER_Y,
          });
        }
        const cMid = xform(bayCx, 0.61, 0);
        mbBrass.addSphere(cMid[0], cMid[1], cMid[2], 0.11, 0.11, 0.05, 6, 8, colGildedGold, {
          groundY: UPPER_Y,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Wrought_Iron_Gallery_Rails", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Hanging_Colonial_Chandeliers (16 wrought-iron & brass candiles coloniales)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Hanging_Colonial_Chandeliers");
    const mbIron = grp.addPrimitive(matWroughtIron, "chandelier_chains_and_scroll_arms");
    const mbBrass = grp.addPrimitive(matBrassGilded, "chandelier_turned_brass_hubs");
    const mbFlame = grp.addPrimitive(matCandleGlow, "chandelier_warm_lantern_globes");

    // 8 Ground Ambulatory Chandeliers + 6 Upper Gallery Chandeliers + 2 Grand Stairwell Vault Chandeliers
    const chandSpecs = [
      [-7.5, 6.95, 14.9, 1.85],
      [0.0, 6.95, 14.9, 1.85],
      [7.5, 6.95, 14.9, 1.85],
      [-14.9, 6.95, -5.5, 1.85],
      [-14.9, 6.95, 5.5, 1.85],
      [14.9, 6.95, -5.5, 1.85],
      [14.9, 6.95, 5.5, 1.85],
      [0.0, 6.95, 18.0, 1.65],
      [-7.5, 14.15, 14.9, 2.05],
      [7.5, 14.15, 14.9, 2.05],
      [-14.9, 14.15, 0.0, 2.05],
      [14.9, 14.15, 0.0, 2.05],
      [-4.6, 16.85, -14.8, 2.85], // Grand Imperial Stairwell Left Chandelier
      [4.6, 16.85, -14.8, 2.85], // Grand Imperial Stairwell Right Chandelier
    ];

    for (const [cx, yCeil, cz, dropLen] of chandSpecs) {
      const yHub = yCeil - dropLen;
      const isGrand = dropLen > 2.4;
      const wheelR = isGrand ? 0.92 : 0.62;
      const nArms = isGrand ? 8 : 6;

      // Forged suspension chain rod
      mbIron.addCylinder(cx, yHub + 0.45, cz, 0.022, 0.022, dropLen - 0.45, 6, colColonialIron, {
        capBottom: false,
        capTop: false,
        groundY: yHub,
      });
      // Turned gilded-brass central baluster hub
      mbBrass.addLathe(
        cx,
        yHub - 0.22,
        cz,
        [
          [0.0, 0.0],
          [0.14, 0.14],
          [0.08, 0.28],
          [0.18, 0.44],
          [0.07, 0.62],
          [0.12, 0.72],
        ],
        12,
        colGildedGold,
        { groundY: yHub }
      );
      // Wrought-iron chandelier wheel ring
      mbIron.addRing(cx, yHub + 0.12, cz, wheelR - 0.035, wheelR + 0.035, 0.055, 20, colColonialIron, {
        groundY: yHub,
      });

      // Scrolled iron candle arms + brass bobeches + glowing warm amber candle globes
      for (let aIdx = 0; aIdx < nArms; aIdx++) {
        const a = (TAU * aIdx) / nArms;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const lx = cx + (wheelR + 0.16) * ca;
        const lz = cz + (wheelR + 0.16) * sa;

        mbIron.addTube(
          [
            [cx + 0.14 * ca, yHub + 0.04, cz + 0.14 * sa],
            [cx + wheelR * 0.65 * ca, yHub - 0.08, cz + wheelR * 0.65 * sa],
            [lx, yHub + 0.18, lz],
          ],
          0.018,
          5,
          colColonialIron,
          { groundY: yHub }
        );
        mbBrass.addCylinder(lx, yHub + 0.18, lz, 0.075, 0.06, 0.03, 8, colGildedGold, { groundY: yHub });
        mbFlame.addLathe(
          lx,
          yHub + 0.21,
          lz,
          [
            [0.052, 0.0],
            [0.068, 0.10],
            [0.042, 0.20],
            [0.0, 0.24],
          ],
          8,
          colGildedGold,
          { groundY: yHub, aoStrength: 0.01 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Hanging_Colonial_Chandeliers", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 9. Root Node (PatioPalacio_Root)
  // -------------------------------------------------------------------------
  scene.addNode({
    name: "PatioPalacio_Root",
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
    builderScript: "build_I03.mjs",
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
  console.log("Built I03:", JSON.stringify(stats));
}

function clampOffset(arr) {
  if (!Array.isArray(arr)) return [0, 0, 0];
  return arr.map((v) => clamp(Number(v) || 0, -1e6, 1e6));
}

buildI03();
