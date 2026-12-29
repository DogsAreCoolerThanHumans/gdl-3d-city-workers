#!/usr/bin/env node
/**
 * Gold-Standard Reference Shard Builder: L08 — Rotonda de los Jaliscienses Ilustres
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Centro Histórico, Guadalajara, Vicente Mendiola 1952):
 *   - Grounded circular granite/cantera plaza apron (Y = 0.000 m, r = 16.5 m)
 *   - 4-tier stepped circular cantera plinth (r = 12.6 -> 10.6 m, Y = 0.0 -> 1.52 m)
 *   - 17 fluted Doric columns at r = 9.20 m (square plinth, Attic torus base,
 *     16-flute tapered shaft with entasis & cavity AO, astragal, echinus, square abacus)
 *   - Sculpted circular entablature ring (Y = 10.32 -> 12.65 m) with projecting architrave,
 *     recessed bronze-accent frieze plaques, 68 carved cornice modillions, and stepped crown
 *   - Central stepped cantera pedestal + sculpted bronze ceremonial brazier urn (Y = 1.52 -> 4.95 m)
 *   - 22 perimeter commemorative bronze statue plinths & stylized sculpted busts (North/South entry openings)
 *   - Perimeter wrought-iron railings & carved cantera gate piers with sphere finials
 *   - 8 warm colonial bronze & amber evening faroles around the approach plaza
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L08_rotonda_jaliscienses_ilustres.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

const TAU = Math.PI * 2;

function buildRotonda() {
  const scene = new GltfSceneBuilder("L08_Rotonda_Jaliscienses_Ilustres");

  // Authentic Guadalajara PBR materials
  const matCanteraSmooth = scene.addMaterial("Cantera_Dorada_Lisa", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matCanteraCarved = scene.addMaterial("Cantera_Labrada_Plaza", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matBronze = scene.addMaterial("Bronce_Jalisciense_Patina", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.34,
  });
  const matWroughtIron = scene.addMaterial("Hierro_Forjado_Centro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.65,
    roughnessFactor: 0.46,
  });
  const matLanternGlow = scene.addMaterial("Farol_Ambar_Calido", {
    baseColorFactor: [1, 0.88, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.25,
    emissiveFactor: [0.95, 0.56, 0.16],
  });

  // Linear color palette (Zero-Blue architectural tones)
  const colPlaza = hexToLinear("#CBB79B");
  const colPlazaRing = hexToLinear("#B69C7D");
  const colPlinth = hexToLinear("#DFC8A6");
  const colColumn = hexToLinear("#E6D4B8");
  const colEntablature = hexToLinear("#D7BC96");
  const colFrieze = hexToLinear("#C5A57E");
  const colBronzeDark = hexToLinear("#5C462D");
  const colBronzeWarm = hexToLinear("#8B683E");
  const colBronzeGold = hexToLinear("#C4944A");
  const colIron = hexToLinear("#363432");
  const colAmber = hexToLinear("#FFB74D");

  const childNodeIndices = [];

  // -------------------------------------------------------------------------
  // 1. Plaza Base Apron (grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Plaza_Base");
    const mb = grp.addPrimitive(matCanteraCarved, "plaza_stone_apron");
    mb.addLathe(
      0, 0.0, 0,
      [
        [0.0, 0.0],
        [16.5, 0.0],
        [16.5, 0.14],
        [16.32, 0.18],
        [0.0, 0.18],
      ],
      64,
      colPlaza,
      { groundY: 0.0, aoStrength: 0.24 }
    );
    // Decorative radial stone inlay curb ring at r = 13.3 m
    mb.addRing(0, 0.18, 0, 13.0, 13.6, 0.03, 64, colPlazaRing, { groundY: 0.0, aoStrength: 0.18 });
    // Ceremonial North/South stone runner slabs
    for (const s of [-1, 1]) {
      mb.addBox(0, 0.10, s * 14.4, 4.2, 0.20, 4.2, colPlazaRing, { groundY: 0.0, aoStrength: 0.22 });
    }
    childNodeIndices.push(scene.addNode({ name: "Plaza_Base", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. 4-Tier Stepped Circular Cantera Plinth (Y = 0.18 -> 1.52 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Stepped_Plinth");
    const mb = grp.addPrimitive(matCanteraSmooth, "stepped_plinth_tiers");
    const profile = [
      [12.60, 0.16],
      [12.60, 0.48],
      [12.54, 0.50],
      [12.00, 0.50],
      [12.00, 0.82],
      [11.94, 0.84],
      [11.32, 0.84],
      [11.32, 1.16],
      [11.26, 1.18],
      [10.60, 1.18],
      [10.60, 1.50],
      [10.52, 1.52],
      [0.00, 1.52],
    ];
    mb.addLathe(0, 0.0, 0, profile, 60, colPlinth, { groundY: 0.16, aoStrength: 0.34 });
    // Subtle recessed central medallion ring on top deck (Y = 1.52 m)
    mb.addRing(0, 1.52, 0, 4.2, 4.65, 0.04, 48, colPlazaRing, { groundY: 1.52, aoStrength: 0.20 });
    mb.addRing(0, 1.52, 0, 8.2, 10.2, 0.03, 64, shadeColor(colPlinth, 0.94), { groundY: 1.52, aoStrength: 0.18 });
    childNodeIndices.push(scene.addNode({ name: "Stepped_Plinth", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. 17 Fluted Doric Columns (exact count of the real monument!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Colonnade_17_Doric");
    const mb = grp.addPrimitive(matCanteraSmooth, "doric_columns_17");
    const numCols = 17;
    const colRadiusOrbit = 9.20;
    const baseY = 1.52;
    const colH = 8.80;
    const r = 0.54;

    for (let k = 0; k < numCols; k++) {
      const a = -Math.PI / 2 + Math.PI / numCols + (TAU * k) / numCols;
      const cx = colRadiusOrbit * Math.cos(a);
      const cz = colRadiusOrbit * Math.sin(a);

      // Square Doric plinth pad
      mb.addBox(cx, baseY + 0.11, cz, r * 2.62, 0.22, r * 2.62, shadeColor(colColumn, 0.93), {
        yaw: -a,
        groundY: baseY,
        aoStrength: 0.35,
      });

      // Attic torus + scotia base molding
      mb.addLathe(
        cx, baseY + 0.22, cz,
        [
          [r * 1.24, 0.00],
          [r * 1.28, 0.08],
          [r * 1.15, 0.18],
          [r * 1.06, 0.26],
          [r * 1.16, 0.36],
          [r * 1.02, 0.46],
        ],
        20,
        colColumn,
        { groundY: baseY, aoStrength: 0.32 }
      );

      // 16-flute tapered shaft with subtle classical entasis
      const shaftStart = baseY + 0.68;
      const shaftH = colH - 0.68 - 0.72;
      mb.addCylinder(cx, shaftStart, cz, r * 1.00, r * 0.86, shaftH, 32, colColumn, {
        flutes: 16,
        fluteDepth: 0.082,
        rings: 5,
        entasis: 0.024,
        capTop: false,
        capBottom: false,
        groundY: baseY,
        aoStrength: 0.34,
        phase: a,
      });

      // Doric astragal necking + echinus cushion capital
      const capStart = shaftStart + shaftH;
      mb.addLathe(
        cx, capStart, cz,
        [
          [r * 0.86, 0.00],
          [r * 0.96, 0.08],
          [r * 0.88, 0.16],
          [r * 1.06, 0.32],
          [r * 1.32, 0.50],
          [r * 1.32, 0.54],
        ],
        24,
        colColumn,
        { groundY: baseY, aoStrength: 0.22 }
      );

      // Square Doric abacus block supporting the circular architrave
      mb.addBox(cx, capStart + 0.63, cz, r * 2.74, 0.18, r * 2.74, shadeColor(colColumn, 0.96), {
        yaw: -a,
        groundY: baseY,
        aoStrength: 0.22,
      });
    }
    childNodeIndices.push(scene.addNode({ name: "Colonnade_17_Doric", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Sculpted Circular Entablature Ring + Carved Modillions & Frieze Plaques
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Entablature_Ring");
    const mbStone = grp.addPrimitive(matCanteraSmooth, "entablature_cantera");
    const mbBronze = grp.addPrimitive(matBronze, "entablature_frieze_plaques");

    // Outer & inner profiled stone ring (Y = 10.32 -> 12.68 m)
    const entProfile = [
      [8.08, 10.32],
      [10.32, 10.32],
      [10.38, 10.56],
      [10.16, 10.74],
      [10.16, 12.06],
      [10.42, 12.22],
      [10.68, 12.46],
      [10.68, 12.66],
      [8.02, 12.66],
      [8.02, 12.34],
      [8.20, 12.18],
      [8.20, 10.66],
      [8.08, 10.52],
      [8.08, 10.32],
    ];
    mbStone.addLathe(0, 0.0, 0, entProfile, 64, colEntablature, { groundY: 9.5, aoStrength: 0.30 });

    // Coffered soffit ceiling cross-ribs spanning over each of the 17 column bays
    for (let k = 0; k < 17; k++) {
      const a = -Math.PI / 2 + Math.PI / 17 + (TAU * k) / 17;
      const rMid = 9.20;
      mbStone.addBox(
        rMid * Math.cos(a), 10.30, rMid * Math.sin(a),
        2.10, 0.14, 0.42,
        shadeColor(colFrieze, 0.85),
        { yaw: -a, groundY: 9.5, aoStrength: 0.34 }
      );
    }

    // 68 carved dentil / modillion cornice brackets around outer rim
    for (let k = 0; k < 68; k++) {
      const a = (TAU * k) / 68;
      const rMod = 10.34;
      mbStone.addBox(
        rMod * Math.cos(a), 12.16, rMod * Math.sin(a),
        0.34, 0.22, 0.24,
        colColumn,
        { yaw: -a, groundY: 10.0, aoStrength: 0.25 }
      );
    }

    // 17 bronze commemorative dedication frieze plaques centered above columns
    for (let k = 0; k < 17; k++) {
      const a = -Math.PI / 2 + Math.PI / 17 + (TAU * k) / 17;
      const rPlaque = 10.20;
      mbBronze.addBox(
        rPlaque * Math.cos(a), 11.40, rPlaque * Math.sin(a),
        0.10, 0.66, 2.35,
        colBronzeDark,
        { yaw: -a, groundY: 10.0, aoStrength: 0.22 }
      );
      // Raised gold-bronze lettering trim bar across plaque center
      mbBronze.addBox(
        (rPlaque + 0.05) * Math.cos(a), 11.40, (rPlaque + 0.05) * Math.sin(a),
        0.04, 0.22, 1.92,
        colBronzeGold,
        { yaw: -a, groundY: 10.0, aoStrength: 0.15 }
      );
    }

    childNodeIndices.push(scene.addNode({ name: "Entablature_Ring", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Central Stepped Pedestal & Sculpted Ceremonial Bronze Brazier Urn
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Brazier_Pedestal");
    const mbStone = grp.addPrimitive(matCanteraSmooth, "central_pedestal_stone");
    const mbBronze = grp.addPrimitive(matBronze, "central_bronze_brazier");

    mbStone.addLathe(
      0, 0.0, 0,
      [
        [1.92, 1.52],
        [1.92, 1.84],
        [1.56, 1.84],
        [1.56, 2.22],
        [1.30, 2.22],
        [1.30, 2.66],
        [1.40, 2.74],
        [0.00, 2.74],
      ],
      32,
      colPlinth,
      { groundY: 1.52, aoStrength: 0.30 }
    );

    // Sculpted bronze ceremonial urn / eternal flame cauldron
    mbBronze.addLathe(
      0, 0.0, 0,
      [
        [0.72, 2.74],
        [0.54, 2.90],
        [0.88, 3.12],
        [1.16, 3.54],
        [1.22, 3.92],
        [1.06, 4.38],
        [0.72, 4.64],
        [0.84, 4.78],
        [0.74, 4.92],
        [0.54, 4.86],
        [0.36, 4.46],
        [0.00, 4.42],
      ],
      32,
      colBronzeWarm,
      { groundY: 2.74, aoStrength: 0.26 }
    );

    // 4 decorative bronze ring handles around brazier belly
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4 + Math.PI / 4;
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = (TAU * i) / 10;
        const lr = 0.22;
        const rx = 1.24 + lr * 0.45 * Math.cos(t);
        const ry = 3.85 + lr * Math.sin(t);
        pts.push([rx * Math.cos(a), ry, rx * Math.sin(a)]);
      }
      mbBronze.addTube(pts, 0.045, 6, colBronzeGold, { groundY: 2.74, aoStrength: 0.20 });
    }

    childNodeIndices.push(scene.addNode({ name: "Central_Brazier_Pedestal", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. 22 Perimeter Commemorative Bronze Statue Plinths & Sculpted Busts
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Perimeter_Statue_Plinths");
    const mbStone = grp.addPrimitive(matCanteraCarved, "statue_pedestals_cantera");
    const mbBronze = grp.addPrimitive(matBronze, "statue_bronze_busts");

    const rRing = 14.05;
    const perHalf = 11;
    for (const half of [0, Math.PI]) {
      const startA = half + 0.24;
      const endA = half + Math.PI - 0.24;
      for (let j = 0; j < perHalf; j++) {
        const t = j / (perHalf - 1);
        const a = startA + (endA - startA) * t;
        const cx = rRing * Math.sin(a);
        const cz = rRing * Math.cos(a);
        const yaw = a;

        // Stepped stone statue pedestal (grounded on plaza apron at Y = 0.18 m)
        mbStone.addBox(cx, 0.36, cz, 1.06, 0.36, 1.06, colPlazaRing, { yaw, groundY: 0.18, aoStrength: 0.34 });
        mbStone.addBox(cx, 1.12, cz, 0.78, 1.18, 0.78, colPlinth, { yaw, groundY: 0.18, aoStrength: 0.30 });
        mbStone.addBox(cx, 1.78, cz, 0.92, 0.16, 0.92, colColumn, { yaw, groundY: 0.18, aoStrength: 0.24 });

        // Bronze commemorative plaque on front face
        mbBronze.addBox(
          cx - 0.41 * Math.sin(a), 1.18, cz - 0.41 * Math.cos(a),
          0.48, 0.36, 0.05,
          colBronzeGold,
          { yaw, groundY: 0.18, aoStrength: 0.20 }
        );

        // Stylized sculpted bronze figure / bust atop pedestal (Y = 1.86 -> 3.45 m)
        mbBronze.addLathe(
          cx, 1.86, cz,
          [
            [0.32, 0.00],
            [0.26, 0.16],
            [0.24, 0.72],
            [0.34, 1.06],
            [0.14, 1.24],
            [0.12, 1.32],
          ],
          12,
          colBronzeDark,
          { groundY: 1.86, aoStrength: 0.26 }
        );
        mbBronze.addSphere(cx, 3.30, cz, 0.17, 0.21, 0.18, 8, 10, colBronzeWarm, { groundY: 1.86, aoStrength: 0.20 });
      }
    }
    childNodeIndices.push(scene.addNode({ name: "Perimeter_Statue_Plinths", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Perimeter Wrought-Iron Railings & Carved Stone Gate Bollards
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Wrought_Iron_Railings");
    const mbIron = grp.addPrimitive(matWroughtIron, "perimeter_iron_fence");
    const mbStone = grp.addPrimitive(matCanteraSmooth, "gate_piers_cantera");

    const rFence = 15.65;
    const cut = 0.18;
    for (const half of [0, Math.PI]) {
      const a0 = half + cut;
      const a1 = half + Math.PI - cut;
      const railSegs = 28;
      for (const railY of [0.52, 1.48]) {
        const pts = [];
        for (let i = 0; i <= railSegs; i++) {
          const a = a0 + ((a1 - a0) * i) / railSegs;
          pts.push([rFence * Math.sin(a), railY, rFence * Math.cos(a)]);
        }
        mbIron.addTube(pts, 0.048, 5, colIron, { groundY: 0.18, aoStrength: 0.28 });
      }

      // Wrought-iron pickets & corner carved stone gate piers
      const pickets = 36;
      for (let i = 0; i <= pickets; i++) {
        const a = a0 + ((a1 - a0) * i) / pickets;
        const px = rFence * Math.sin(a);
        const pz = rFence * Math.cos(a);
        if (i === 0 || i === pickets) {
          // Carved stone entry gate pier + sphere finial
          mbStone.addBox(px, 1.02, pz, 0.72, 1.72, 0.72, colPlinth, { yaw: a, groundY: 0.18, aoStrength: 0.34 });
          mbStone.addBox(px, 1.98, pz, 0.90, 0.20, 0.90, colColumn, { yaw: a, groundY: 0.18, aoStrength: 0.24 });
          mbStone.addSphere(px, 2.30, pz, 0.24, 0.24, 0.24, 8, 12, colColumn, { groundY: 0.18, aoStrength: 0.20 });
        } else {
          mbIron.addCylinder(px, 0.18, pz, 0.028, 0.028, 1.44, 5, colIron, {
            capTop: false,
            capBottom: false,
            groundY: 0.18,
            aoStrength: 0.28,
          });
          // Spearhead finial tip
          mbIron.addLathe(
            px, 1.60, pz,
            [
              [0.02, 0.0],
              [0.068, 0.09],
              [0.005, 0.24],
            ],
            4,
            colBronzeGold,
            { groundY: 0.18, aoStrength: 0.18 }
          );
        }
      }
    }
    childNodeIndices.push(scene.addNode({ name: "Wrought_Iron_Railings", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. 8 Warm Colonial Evening Lanterns (Faroles del Centro)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Warm_Evening_Lanterns");
    const mbIron = grp.addPrimitive(matWroughtIron, "farol_cast_iron_posts");
    const mbGlow = grp.addPrimitive(matLanternGlow, "farol_warm_amber_globes");

    const rLamp = 15.95;
    const angles = [
      0.13, -0.13, Math.PI + 0.13, Math.PI - 0.13,
      Math.PI / 2 - 0.35, Math.PI / 2 + 0.35, -Math.PI / 2 - 0.35, -Math.PI / 2 + 0.35,
    ];
    for (const a of angles) {
      const lx = rLamp * Math.sin(a);
      const lz = rLamp * Math.cos(a);
      // Fluted cast-iron base & column post
      mbIron.addLathe(
        lx, 0.18, lz,
        [
          [0.26, 0.00],
          [0.26, 0.16],
          [0.18, 0.34],
          [0.14, 1.05],
          [0.19, 1.15],
          [0.09, 1.32],
          [0.062, 4.15],
          [0.14, 4.24],
          [0.05, 4.38],
        ],
        8,
        colIron,
        { groundY: 0.18, aoStrength: 0.32 }
      );
      // Hexagonal lantern crown cap & base saucer
      mbIron.addLathe(
        lx, 4.46, lz,
        [
          [0.06, 0.00],
          [0.22, 0.08],
          [0.18, 0.12],
        ],
        6,
        colIron,
        { groundY: 0.18, aoStrength: 0.20 }
      );
      mbIron.addLathe(
        lx, 5.02, lz,
        [
          [0.28, 0.00],
          [0.14, 0.14],
          [0.02, 0.36],
        ],
        6,
        colIron,
        { groundY: 0.18, aoStrength: 0.18 }
      );
      // Warm amber glowing glass core
      mbGlow.addCylinder(lx, 4.56, lz, 0.13, 0.20, 0.46, 6, colAmber, {
        groundY: 4.5,
        aoStrength: 0.05,
      });
    }
    childNodeIndices.push(scene.addNode({ name: "Warm_Evening_Lanterns", mesh: grp.index }));
  }

  // Root node tying all sculpted assemblies cleanly together
  scene.addNode({
    name: "Rotonda_Root",
    children: childNodeIndices,
    isRoot: true,
    extras: {
      shardId: "L08",
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L08",
    title: "Rotonda de los Jaliscienses Ilustres",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L08_rotonda_jaliscienses_ilustres.glb",
    builderScript: "build_L08_rotonda.mjs",
    lat: 20.67735,
    lon: -103.34725,
    catedralOffsetM: [26.0, 0.0, -69.8],
    yawDeg: 0.0,
    dimensionsM: {
      widthX: 34.0,
      heightY: 13.5,
      depthZ: 34.0,
    },
    uiAccentHex: "#FF6B00",
    parts: [
      "Rotonda_Root",
      "Plaza_Base",
      "Stepped_Plinth",
      "Colonnade_17_Doric",
      "Entablature_Ring",
      "Central_Brazier_Pedestal",
      "Perimeter_Statue_Plinths",
      "Wrought_Iron_Railings",
      "Warm_Evening_Lanterns",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L08_rotonda_jaliscienses_ilustres.glb:", JSON.stringify(stats));
}

buildRotonda();
