#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L11 — Glorieta Chapalita
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural & landscape fidelity (Av. Guadalupe & Av. de las Rosas, Guadalajara):
 *   - Circular carved cantera roundabout curb (r = 30.8 m, Y = 0.000 m) & sculpted lawn sectors
 *   - 8 radial flagstone walkways converging on a central cantera promenade plaza (r = 11.5 m),
 *     outer circular pedestrian loop walk, and twin artistic bronze garden pergola arches
 *   - Ornate 3-tier carved cantera central fountain with wide scalloped basin, shimmering water mirror,
 *     fluted pedestal, cascading stone bowls, bronze finial & arched water-jet arcs
 *   - 16 sculpted avenue trees (mature laurel-de-la-India & flaming orange tabachines) with branching
 *     trunks, multi-cluster canopies, plus curved flower beds blooming along the promenade
 *   - 16 colonial wrought-iron & wood park benches, 12 fluted colonial garden lamps with warm amber
 *     lantern globes, and sculpted weekend art-exhibition stone easels/plinths
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L11_glorieta_chapalita.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildGlorietaChapalita() {
  const scene = new GltfSceneBuilder("L11_Glorieta_Chapalita");

  // PBR Materials
  const matCantera = scene.addMaterial("Cantera_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matGarden = scene.addMaterial("Jardin_Follaje_Chapalita", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.86,
  });
  const matWater = scene.addMaterial("Agua_Fuente_Chapalita", {
    baseColorFactor: [0.82, 0.94, 0.90, 1],
    metallicFactor: 0.15,
    roughnessFactor: 0.12,
  });
  const matBronzeIron = scene.addMaterial("Bronce_Hierro_Jardin", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.40,
  });
  const matWood = scene.addMaterial("Madera_Bancas_Troncos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matGlow = scene.addMaterial("Farol_Ambar_Chapalita", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.22,
    emissiveFactor: [0.95, 0.58, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCantera = hexToLinear("#D6B994");
  const colWalkStone = hexToLinear("#B8A58C");
  const colLawnDeep = hexToLinear("#3E6B42");
  const colLawnBright = hexToLinear("#55824E");
  const colTabachin = hexToLinear("#C97C44");
  const colTabachinFlame = hexToLinear("#E05A24");
  const colBark = hexToLinear("#5C4432");
  const colIron = hexToLinear("#32302E");
  const colBronze = hexToLinear("#9A713C");
  const colAmber = hexToLinear("#FFB74D");
  const colWater = hexToLinear("#5F8D7E"); // Warm jade-emerald water mirror (Zero-Blue)

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Circular_Lawn_And_Stone_Curb (r = 30.8 m, grounded strictly at Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Circular_Lawn_And_Stone_Curb");
    const mbStone = grp.addPrimitive(matCantera, "perimeter_curb_ring");
    const mbLawn = grp.addPrimitive(matGarden, "mounded_circular_lawn");

    // Outer granite/cantera traffic curb resting strictly at Y = 0.000
    mbStone.addLathe(
      0, 0.0, 0,
      [
        [29.8, 0.00],
        [30.8, 0.00],
        [30.8, 0.24],
        [30.68, 0.30],
        [29.8, 0.30],
        [29.8, 0.00],
      ],
      64,
      colWalkStone,
      { groundY: 0.0, aoStrength: 0.28 }
    );

    // Sculpted gently domed garden lawn spanning r = 0..29.9 m
    mbLawn.addLathe(
      0, 0.0, 0,
      [
        [0.0, 0.00],
        [29.9, 0.00],
        [29.9, 0.26],
        [25.0, 0.44],
        [18.0, 0.50],
        [11.5, 0.42],
        [0.0, 0.36],
      ],
      64,
      colLawnDeep,
      { groundY: 0.0, aoStrength: 0.24 }
    );

    // Decorative inner low stone garden borders framing the lawn wedges
    mbStone.addRing(0, 0.30, 0, 11.4, 11.9, 0.26, 56, colCantera, { groundY: 0.0, aoStrength: 0.24 });
    mbStone.addRing(0, 0.26, 0, 25.4, 25.9, 0.24, 64, colCantera, { groundY: 0.0, aoStrength: 0.24 });

    childNodes.push(scene.addNode({ name: "Circular_Lawn_And_Stone_Curb", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Radial_Walkways_And_Central_Plaza (8 radial paths + bronze pergola)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Radial_Walkways_And_Central_Plaza");
    const mbStone = grp.addPrimitive(matCantera, "plaza_and_radial_walks");
    const mbBronze = grp.addPrimitive(matBronzeIron, "bronze_garden_pergola");

    // Central circular flagstone promenade plaza (r = 11.5 m, Y = 0.44 m)
    mbStone.addLathe(
      0, 0.0, 0,
      [
        [11.5, 0.30],
        [11.5, 0.48],
        [8.4, 0.50],
        [0.0, 0.50],
      ],
      56,
      colCantera,
      { groundY: 0.0, aoStrength: 0.20 }
    );
    // Decorative contrasting concentric flagstone ring inlays
    mbStone.addRing(0, 0.50, 0, 7.8, 8.6, 0.03, 48, colWalkStone, { groundY: 0.5, aoStrength: 0.14 });
    // Outer concentric strolling loop ring (r = 25.8..29.6 m)
    mbStone.addRing(0, 0.24, 0, 25.8, 29.7, 0.12, 64, colWalkStone, { groundY: 0.0, aoStrength: 0.22 });

    // 8 radial flagstone promenade paths connecting outer ring to central plaza
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      const rMid = 18.6;
      mbStone.addBox(rMid * Math.cos(a), 0.45, rMid * Math.sin(a), 14.8, 0.16, 3.0, colCantera, {
        yaw: -a,
        groundY: 0.0,
        aoStrength: 0.22,
      });
      // Flanking carved border stones along each radial path
      for (const side of [-1, 1]) {
        const perpX = -Math.sin(a) * side * 1.62;
        const perpZ = Math.cos(a) * side * 1.62;
        mbStone.addBox(rMid * Math.cos(a) + perpX, 0.50, rMid * Math.sin(a) + perpZ, 14.4, 0.20, 0.26, colWalkStone, {
          yaw: -a,
          groundY: 0.0,
          aoStrength: 0.22,
        });
      }
    }

    // Two sculpted artistic bronze garden pergola arches framing North (-Z) and South (+Z) entry paths
    for (const sz of [-1, 1]) {
      const zCenter = sz * 15.6;
      // 4 arched bronze ribs forming an airy botanical pavilion tunnel
      for (let r = -1; r <= 1; r++) {
        const zOff = zCenter + r * 2.1;
        const archPts = [];
        for (let i = 0; i <= 14; i++) {
          const t = i / 14;
          const ang = Math.PI * t;
          const x = 2.65 * Math.cos(ang);
          const y = 0.50 + 3.25 + 1.45 * Math.sin(ang);
          if (i === 0) archPts.push([2.65, 0.50, zOff]);
          archPts.push([x, y, zOff]);
          if (i === 14) archPts.push([-2.65, 0.50, zOff]);
        }
        mbBronze.addTube(archPts, 0.095, 7, colBronze, { groundY: 0.50, aoStrength: 0.24 });
        // Carved stone column plinth bases
        for (const sx of [-2.65, 2.65]) {
          mbStone.addBox(sx, 0.85, zOff, 0.56, 0.72, 0.56, colCantera, { groundY: 0.50, aoStrength: 0.28 });
        }
      }
      // Longitudinal bronze purlins tying the 3 pergola ribs together
      for (let p = 0; p < 5; p++) {
        const ang = (Math.PI * (p + 1)) / 6;
        const px = 2.65 * Math.cos(ang);
        const py = 0.50 + 3.25 + 1.45 * Math.sin(ang);
        mbBronze.addTube([[px, py, zCenter - 2.3], [px, py, zCenter + 2.3]], 0.048, 5, colBronze, { groundY: 0.5 });
      }
    }

    childNodes.push(scene.addNode({ name: "Radial_Walkways_And_Central_Plaza", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Tiered_Stone_Fountain (Ornate 3-tier carved cantera fountain at center)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tiered_Stone_Fountain");
    const mbStone = grp.addPrimitive(matCantera, "fountain_carved_basins");
    const mbWater = grp.addPrimitive(matWater, "fountain_water_jets");
    const mbBronze = grp.addPrimitive(matBronzeIron, "fountain_bronze_finial");

    const baseY = 0.50;

    // Stepped octagonal approach base + wide molded lower basin wall (r = 5.4 m)
    mbStone.addLathe(
      0, baseY, 0,
      [
        [6.15, 0.00],
        [6.15, 0.22],
        [5.75, 0.24],
        [5.75, 0.44],
        [5.40, 0.46],
        [5.45, 1.18],
        [5.62, 1.28],
        [5.54, 1.38],
        [4.96, 1.38],
        [4.96, 0.55],
        [0.00, 0.55],
      ],
      32,
      colCantera,
      { groundY: baseY, aoStrength: 0.30 }
    );

    // Shimmering lower basin water mirror surface
    mbWater.addCylinder(0, baseY + 1.12, 0, 4.95, 4.95, 0.06, 32, colWater, {
      capBottom: false,
      groundY: baseY,
      aoStrength: 0.12,
    });

    // Fluted central stone column + 2 tiered cascading scalloped stone bowls (Y = 0.55 -> 6.4 m)
    mbStone.addLathe(
      0, baseY, 0,
      [
        [1.75, 0.55],
        [1.65, 1.35],
        [1.15, 1.65],
        [0.88, 2.35],
        [2.75, 2.75], // Bowl 1 underside
        [2.95, 3.05], // Bowl 1 lip
        [2.65, 3.12],
        [1.85, 2.72],
        [0.72, 2.72],
        [0.64, 3.85],
        [1.68, 4.18], // Bowl 2 underside
        [1.82, 4.42], // Bowl 2 lip
        [1.56, 4.46],
        [0.92, 4.18],
        [0.44, 4.18],
        [0.36, 5.15],
        [0.78, 5.45], // Top chalice bowl
        [0.86, 5.65],
        [0.66, 5.65],
        [0.24, 5.38],
        [0.00, 5.38],
      ],
      28,
      shadeColor(colCantera, 1.03),
      { groundY: baseY, aoStrength: 0.26 }
    );

    // Ornate sculpted bronze crown finial & central water nozzle
    mbBronze.addLathe(
      0, baseY + 5.38, 0,
      [[0.26, 0.0], [0.16, 0.30], [0.34, 0.65], [0.18, 1.05], [0.06, 1.45], [0.02, 1.75]],
      12,
      colBronze,
      { groundY: baseY + 5.0, aoStrength: 0.16 }
    );

    // 12 parabolic water jet arcs leaping from outer basin nozzles toward the central bowls
    for (let j = 0; j < 12; j++) {
      const a = (TAU * j) / 12;
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const r = 4.45 - 2.35 * t;
        const y = baseY + 1.18 + 2.35 * Math.sin(Math.PI * t) + 0.65 * t;
        pts.push([r * Math.cos(a), y, r * Math.sin(a)]);
      }
      mbWater.addTube(pts, 0.042, 5, colWater, { groundY: baseY, aoStrength: 0.10 });
    }

    childNodes.push(scene.addNode({ name: "Tiered_Stone_Fountain", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Garden_Trees_And_Flower_Beds (16 laurel & tabachin trees + flower beds)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Garden_Trees_And_Flower_Beds");
    const mbTrunk = grp.addPrimitive(matWood, "tree_trunks_and_branches");
    const mbFoliage = grp.addPrimitive(matGarden, "tree_canopies_and_flowers");

    const addGardenTree = (tx, tz, scale, isTabachin, seed) => {
      const baseY = 0.42;
      const trunkH = 4.4 * scale;
      // Flared root trunk rising to mature Guadalajara boulevard height (~13.8-14.2 m)
      mbTrunk.addCylinder(tx, baseY, tz, 0.46 * scale, 0.26 * scale, trunkH, 10, colBark, {
        groundY: baseY,
        aoStrength: 0.36,
      });

      // 5 spreading boughs rising into an umbrella canopy
      const numBoughs = 5;
      for (let b = 0; b < numBoughs; b++) {
        const a = seed + (TAU * b) / numBoughs;
        const reach = (isTabachin ? 3.1 : 2.4) * scale;
        const tipY = baseY + trunkH + (isTabachin ? 3.2 : 4.2) * scale;
        const midX = tx + reach * 0.45 * Math.cos(a);
        const midZ = tz + reach * 0.45 * Math.sin(a);
        const tipX = tx + reach * Math.cos(a);
        const tipZ = tz + reach * Math.sin(a);
        mbTrunk.addTube(
          [[tx, baseY + trunkH * 0.78, tz], [midX, baseY + trunkH + 1.4 * scale, midZ], [tipX, tipY, tipZ]],
          0.14 * scale,
          6,
          colBark,
          { groundY: baseY, aoStrength: 0.30 }
        );

        // Layered botanical foliage cluster at each branch tip
        const colMain = isTabachin ? (b % 2 === 0 ? colTabachinFlame : colTabachin) : (b % 2 === 0 ? colLawnBright : colLawnDeep);
        mbFoliage.addSphere(
          tipX,
          tipY + 0.75 * scale,
          tipZ,
          (isTabachin ? 2.55 : 2.15) * scale,
          (isTabachin ? 1.35 : 2.05) * scale,
          (isTabachin ? 2.55 : 2.15) * scale,
          7,
          9,
          colMain,
          { groundY: baseY, aoStrength: 0.24 }
        );
      }
      // Lush crown canopy puff reaching ~13.8-14.2 m (matching dimensionsM.heightY = 14.5 m)
      const crownCol = isTabachin ? colTabachinFlame : colLawnBright;
      mbFoliage.addSphere(
        tx,
        baseY + trunkH + (isTabachin ? 4.35 : 5.25) * scale,
        tz,
        (isTabachin ? 3.3 : 2.75) * scale,
        (isTabachin ? 1.55 : 2.35) * scale,
        (isTabachin ? 3.3 : 2.75) * scale,
        8,
        10,
        crownCol,
        { groundY: baseY, aoStrength: 0.20 }
      );
    };

    // Place 8 inner-ring mature laurel/tabachin trees + 8 outer-ring trees inside the 8 garden sectors
    for (let k = 0; k < 8; k++) {
      const aMid = (TAU * (k + 0.5)) / 8;
      // Inner sector tree (r = 16.5 m)
      addGardenTree(16.5 * Math.cos(aMid), 16.5 * Math.sin(aMid), 1.05 + (k % 2) * 0.14, k % 2 === 1, k * 0.9);
      // Outer sector tree (r = 22.8 m, slightly offset angle)
      const aOut = aMid + (k % 2 === 0 ? 0.14 : -0.14);
      addGardenTree(22.6 * Math.cos(aOut), 22.6 * Math.sin(aOut), 0.92 + (k % 3) * 0.10, k % 3 === 0, k * 1.3 + 0.5);

      // Curved ornamental marigold & terracotta flower bed along the inner edge of each sector
      for (let f = -2; f <= 2; f++) {
        const fa = aMid + f * 0.085;
        const fr = 12.8;
        const fx = fr * Math.cos(fa);
        const fz = fr * Math.sin(fa);
        const fCol = Math.abs(f) % 2 === 0 ? colAmber : colTabachinFlame;
        mbFoliage.addSphere(fx, 0.68, fz, 0.72, 0.36, 0.72, 5, 6, fCol, { groundY: 0.42, aoStrength: 0.20 });
      }
    }

    childNodes.push(scene.addNode({ name: "Garden_Trees_And_Flower_Beds", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Park_Benches_And_Warm_Lamps (16 colonial benches + 12 park lamps + art plinths)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Park_Benches_And_Warm_Lamps");
    const mbIron = grp.addPrimitive(matBronzeIron, "benches_and_lamp_ironwork");
    const mbWood = grp.addPrimitive(matWood, "bench_wood_slats");
    const mbStone = grp.addPrimitive(matCantera, "weekend_art_plinths");
    const mbGlow = grp.addPrimitive(matGlow, "park_warm_amber_lanterns");

    // 16 colonial wrought-iron & wood-slat benches placed around central plaza & outer walk
    for (let k = 0; k < 8; k++) {
      const aMid = (TAU * (k + 0.5)) / 8;
      // Inner bench facing central fountain (r = 10.6 m)
      const configs = [
        { r: 10.55, a: aMid, yaw: -aMid + Math.PI * 0.5 },
        { r: 26.80, a: aMid, yaw: -aMid - Math.PI * 0.5 },
      ];
      for (const cfg of configs) {
        const bx = cfg.r * Math.cos(cfg.a);
        const bz = cfg.r * Math.sin(cfg.a);
        const c = Math.cos(cfg.yaw);
        const s = Math.sin(cfg.yaw);
        const toW = (lx, ly, lz) => [bx + lx * c + lz * s, ly, bz - lx * s + lz * c];
        const by = cfg.r < 15 ? 0.50 : 0.36;

        // 3 slatted hardwood seat planks + 2 backrest planks
        for (let sl = 0; sl < 3; sl++) {
          const [sx, sy, sz] = toW(0, by + 0.46, -0.18 + sl * 0.18);
          mbWood.addBox(sx, sy, sz, 1.95, 0.055, 0.14, colTabachin, { yaw: cfg.yaw, groundY: by, aoStrength: 0.24 });
        }
        for (let bl = 0; bl < 2; bl++) {
          const [sx, sy, sz] = toW(0, by + 0.72 + bl * 0.20, -0.28);
          mbWood.addBox(sx, sy, sz, 1.95, 0.14, 0.055, shadeColor(colTabachin, 0.94), {
            yaw: cfg.yaw,
            groundY: by,
            aoStrength: 0.22,
          });
        }
        // Cast-iron scrolled bench end legs & armrests
        for (const endX of [-0.84, 0.84]) {
          const [lx, ly, lz] = toW(endX, by + 0.36, 0);
          mbIron.addBox(lx, ly, lz, 0.08, 0.72, 0.58, colIron, { yaw: cfg.yaw, groundY: by, aoStrength: 0.30 });
        }
      }
    }

    // 12 fluted cast-iron colonial park lamps with warm amber hexagonal lantern heads
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12 + 0.14;
      const r = k % 2 === 0 ? 11.2 : 26.1;
      const lx = r * Math.cos(a);
      const lz = r * Math.sin(a);
      const by = k % 2 === 0 ? 0.50 : 0.36;

      mbIron.addLathe(
        lx, by, lz,
        [[0.22, 0.0], [0.22, 0.18], [0.14, 0.95], [0.08, 1.25], [0.055, 3.85], [0.16, 4.02], [0.06, 4.18]],
        8,
        colIron,
        { groundY: by, aoStrength: 0.28 }
      );
      mbGlow.addCylinder(lx, by + 4.18, lz, 0.13, 0.20, 0.44, 6, colAmber, { groundY: by + 4.0, aoStrength: 0.05 });
      mbIron.addLathe(lx, by + 4.62, lz, [[0.26, 0.0], [0.12, 0.14], [0.02, 0.32]], 6, colIron, { groundY: by + 4.0 });
    }

    // 4 sculpted stone art-exhibition plinths honoring Chapalita's famous Jardín del Arte
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4 + Math.PI / 4;
      const px = 9.2 * Math.cos(a);
      const pz = 9.2 * Math.sin(a);
      mbStone.addBox(px, 1.05, pz, 0.85, 1.10, 0.85, colCantera, { yaw: -a, groundY: 0.50, aoStrength: 0.28 });
      mbIron.addSphere(px, 1.95, pz, 0.28, 0.36, 0.22, 6, 8, colBronze, { groundY: 0.50, aoStrength: 0.18 });
    }

    childNodes.push(scene.addNode({ name: "Park_Benches_And_Warm_Lamps", mesh: grp.index }));
  }

  // Root node
  scene.addNode({
    name: "Chapalita_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L11",
      neighborhood: "Colonia Chapalita, Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L11",
    title: "Glorieta Chapalita",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L11_glorieta_chapalita.glb",
    builderScript: "build_L11.mjs",
    lat: 20.66560,
    lon: -103.40025,
    catedralOffsetM: [-5484.2, 0.0, 1231.2],
    yawDeg: 0.0,
    dimensionsM: { widthX: 62.0, heightY: 14.5, depthZ: 62.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "Chapalita_Root",
      "Circular_Lawn_And_Stone_Curb",
      "Radial_Walkways_And_Central_Plaza",
      "Tiered_Stone_Fountain",
      "Garden_Trees_And_Flower_Beds",
      "Park_Benches_And_Warm_Lamps",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L11_glorieta_chapalita.glb:", JSON.stringify(stats));
}

buildGlorietaChapalita();
