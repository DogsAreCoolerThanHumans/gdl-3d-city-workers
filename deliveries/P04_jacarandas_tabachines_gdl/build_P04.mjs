#!/usr/bin/env node
/**
 * Shard Builder: P04 — Jacarandas y Tabachines de Guadalajara (Botanical Hero Pack)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Botanical & urban-streetscape fidelity:
 *   - Grounded metric streetscape bases (Y = 0.000 m): ornate cast-iron avenue tree grate
 *     under the Jacaranda (-X) + carved octagonal Guadalajara cantera stone planter under
 *     the Tabachín (+X)
 *   - Hero 1 (x = -4.5 m): Spring-blooming Jacaranda mimosifolia (11.2 m tall) with gnarled
 *     flared root buttresses, sinuous primary & secondary swept boughs, and 44 layered
 *     violet-lavender blossom clusters + fallen violet petal scatter on grate!
 *   - Hero 2 (x = +4.5 m): Flaming Delonix regia / Tabachín (9.8 m tall) with wide-spreading
 *     sculpted umbrella branches and 48 layered scarlet-orange flame blossom & fern-green
 *     foliage clusters!
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P04_jacarandas_tabachines_gdl.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

const TAU = Math.PI * 2;

// Deterministic PRNG for organic botanical branching & blossom clusters
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildFloraGDL() {
  const scene = new GltfSceneBuilder("P04_Jacarandas_Tabachines_GDL");

  const matBark = scene.addMaterial("Corteza_Arbol_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.92,
  });
  const matJacaranda = scene.addMaterial("Floracion_Jacaranda_Violeta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.78,
  });
  const matTabachin = scene.addMaterial("Floracion_Tabachin_Flama", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.76,
  });
  const matFoliage = scene.addMaterial("Follaje_Helecho_Verde", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matCantera = scene.addMaterial("Jardinera_Cantera_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
  });
  const matIron = scene.addMaterial("Rejilla_Hierro_Arbol", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.66,
    roughnessFactor: 0.46,
  });

  const colBark = hexToLinear("#6D533E");
  const colBarkDark = hexToLinear("#4E3A2B");
  const colJacDeep = hexToLinear("#8A62A8");
  const colJacLight = hexToLinear("#A478C2");
  const colTabRed = hexToLinear("#E84B1E");
  const colTabOrange = hexToLinear("#FF6B00");
  const colGreen = hexToLinear("#3D6E39");
  const colGreenDark = hexToLinear("#2B5229");
  const colCantera = hexToLinear("#D8BF9E");
  const colSoil = hexToLinear("#4A392B");
  const colIron = hexToLinear("#32312F");

  const childNodes = [];
  const jx = -4.6; // Jacaranda center
  const tx = 4.6;  // Tabachín center

  // -------------------------------------------------------------------------
  // 1. Jacaranda_Trunk_And_Branches (Gnarled spreading trunk + primary/secondary boughs)
  // -------------------------------------------------------------------------
  const jacTips = [];
  {
    const grp = scene.createMeshGroup("Jacaranda_Trunk_And_Branches");
    const mb = grp.addPrimitive(matBark, "jacaranda_trunk_boughs");

    // Flared buttressed root collar & gnarled main trunk rising from Y = 0.0 -> 3.6 m
    mb.addLathe(jx, 0.0, 0.0, [
      [0.64, 0.00],
      [0.48, 0.48],
      [0.39, 1.35],
      [0.35, 2.45],
      [0.38, 3.25],
      [0.32, 3.65],
    ], 14, colBark, { groundY: 0.0, aoStrength: 0.36 });

    // 5 Exposed surface root buttresses gripping soil cleanly above Y = 0.000 m
    for (let k = 0; k < 5; k++) {
      const a = (TAU * k) / 5 + 0.3;
      mb.addTube([
        [jx + 0.25 * Math.cos(a), 0.72, 0.25 * Math.sin(a)],
        [jx + 0.62 * Math.cos(a), 0.28, 0.62 * Math.sin(a)],
        [jx + 0.92 * Math.cos(a), 0.14, 0.92 * Math.sin(a)],
      ], 0.11, 6, colBarkDark, { groundY: 0.0, aoStrength: 0.38 });
    }

    // 7 Sweeping primary boughs + 14 forked secondary limbs spreading into an airy vase crown
    const rng = makeRng(202604);
    for (let b = 0; b < 7; b++) {
      const a = (TAU * b) / 7 + (rng() - 0.5) * 0.25;
      const spread = 2.6 + rng() * 1.4;
      const topH = 6.8 + rng() * 2.2;
      const p0 = [jx + 0.12 * Math.cos(a), 3.15, 0.12 * Math.sin(a)];
      const p1 = [jx + spread * 0.45 * Math.cos(a + 0.12), 4.95, spread * 0.45 * Math.sin(a + 0.12)];
      const p2 = [jx + spread * Math.cos(a), topH, spread * Math.sin(a)];
      mb.addTube([p0, p1, p2], 0.17, 7, colBark, { groundY: 0.0, aoStrength: 0.28 });
      jacTips.push(p2);

      // 2 Secondary forked limbs off each primary bough
      for (const s of [-1, 1]) {
        const a2 = a + s * (0.42 + rng() * 0.24);
        const r2 = spread + 0.95 + rng() * 0.85;
        const h2 = topH + 1.15 + rng() * 1.25;
        const tip = [jx + r2 * Math.cos(a2), h2, r2 * Math.sin(a2)];
        mb.addTube([p1, [0.5 * (p1[0] + tip[0]), 0.5 * (p1[1] + tip[1]) + 0.45, 0.5 * (p1[2] + tip[2])], tip], 0.095, 6, colBark, {
          groundY: 0.0,
          aoStrength: 0.24,
        });
        jacTips.push(tip);
      }
    }
    // Central ascending leader crown branch
    mb.addTube([[jx, 3.25, 0.0], [jx + 0.22, 6.2, -0.18], [jx - 0.15, 9.2, 0.12]], 0.15, 7, colBark);
    jacTips.push([jx - 0.15, 9.2, 0.12]);

    childNodes.push(scene.addNode({ name: "Jacaranda_Trunk_And_Branches", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Jacaranda_Blossom_Canopy_Clusters (Layered violet-lavender spring blooms)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Jacaranda_Blossom_Canopy_Clusters");
    const mbBloom = grp.addPrimitive(matJacaranda, "jacaranda_blossom_clouds");
    const mbLeaf = grp.addPrimitive(matFoliage, "jacaranda_fern_understory");

    const rng = makeRng(7711);
    // Rich cloud of layered blossom cushions anchored around every branch tip
    for (const [bx, by, bz] of jacTips) {
      for (let c = 0; c < 3; c++) {
        const ox = (rng() - 0.5) * 1.45;
        const oy = (rng() - 0.35) * 1.05;
        const oz = (rng() - 0.5) * 1.45;
        const rx = 1.05 + rng() * 0.72;
        const ry = 0.68 + rng() * 0.46;
        const rz = 1.05 + rng() * 0.72;
        const col = c === 0 ? colJacLight : c === 1 ? colJacDeep : shadeColor(colJacLight, 1.06);
        mbBloom.addSphere(bx + ox, by + oy, bz + oz, rx, ry, rz, 7, 10, col, { groundY: 4.5, aoStrength: 0.20 });
      }
      // Subtle feathery green foliage tufts peeking underneath the violet canopy
      mbLeaf.addSphere(bx, by - 0.48, bz, 0.85, 0.42, 0.85, 6, 8, colGreenDark, { groundY: 4.0, aoStrength: 0.26 });
    }
    // Fallen lavender blossom petals scattered lightly across the sidewalk grate below!
    for (let p = 0; p < 18; p++) {
      const a = rng() * TAU;
      const r = 0.65 + rng() * 1.45;
      mbBloom.addSphere(jx + r * Math.cos(a), 0.14, r * Math.sin(a), 0.22, 0.03, 0.18, 4, 6, colJacLight, { groundY: 0.0, aoStrength: 0.14 });
    }

    childNodes.push(scene.addNode({ name: "Jacaranda_Blossom_Canopy_Clusters", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Tabachin_Trunk_And_Umbrella_Branches (Wide-spreading Delonix regia)
  // -------------------------------------------------------------------------
  const tabTips = [];
  {
    const grp = scene.createMeshGroup("Tabachin_Trunk_And_Umbrella_Branches");
    const mb = grp.addPrimitive(matBark, "tabachin_trunk_umbrella_limbs");

    // Wide-flared smooth grey-brown Delonix regia trunk rising from planter soil (Y = 0.2 -> 3.0 m)
    mb.addLathe(tx, 0.15, 0.0, [
      [0.62, 0.00],
      [0.44, 0.52],
      [0.36, 1.45],
      [0.34, 2.35],
      [0.38, 2.95],
    ], 14, colBarkDark, { groundY: 0.15, aoStrength: 0.34 });

    const rng = makeRng(8822);
    // 8 Broad horizontal-spreading umbrella boughs classic of Guadalajara Tabachines!
    for (let b = 0; b < 8; b++) {
      const a = (TAU * b) / 8 + (rng() - 0.5) * 0.22;
      const spread = 3.1 + rng() * 1.25;
      const midH = 4.65 + rng() * 0.85;
      const endH = 6.35 + rng() * 1.15;
      const p0 = [tx + 0.12 * Math.cos(a), 2.85, 0.12 * Math.sin(a)];
      const p1 = [tx + spread * 0.55 * Math.cos(a), midH, spread * 0.55 * Math.sin(a)];
      const p2 = [tx + spread * Math.cos(a), endH, spread * Math.sin(a)];
      mb.addTube([p0, p1, p2], 0.16, 7, colBarkDark, { groundY: 0.15, aoStrength: 0.28 });
      tabTips.push(p2);

      for (const s of [-1, 1]) {
        const a2 = a + s * 0.36;
        const r2 = spread + 0.85 + rng() * 0.65;
        const h2 = endH + 0.65 + rng() * 0.95;
        const tip = [tx + r2 * Math.cos(a2), h2, r2 * Math.sin(a2)];
        mb.addTube([p1, tip], 0.088, 6, colBark, { groundY: 0.15, aoStrength: 0.24 });
        tabTips.push(tip);
      }
    }
    // Central umbrella dome boughs
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4 + 0.4;
      const tip = [tx + 1.45 * Math.cos(a), 8.25, 1.45 * Math.sin(a)];
      mb.addTube([[tx, 2.95, 0.0], tip], 0.12, 6, colBarkDark);
      tabTips.push(tip);
    }

    childNodes.push(scene.addNode({ name: "Tabachin_Trunk_And_Umbrella_Branches", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Tabachin_Flame_Blossom_And_Leaves (Flaming scarlet-orange umbrella canopy!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tabachin_Flame_Blossom_And_Leaves");
    const mbFlame = grp.addPrimitive(matTabachin, "tabachin_flame_blossoms");
    const mbFern = grp.addPrimitive(matFoliage, "tabachin_fern_foliage");

    const rng = makeRng(9933);
    for (const [bx, by, bz] of tabTips) {
      // Wide flattened umbrella-shaped scarlet & fiery-orange blossom crowns
      for (let c = 0; c < 2; c++) {
        const ox = (rng() - 0.5) * 1.25;
        const oy = 0.25 + rng() * 0.55;
        const oz = (rng() - 0.5) * 1.25;
        const rx = 1.28 + rng() * 0.68;
        const ry = 0.48 + rng() * 0.32;
        const rz = 1.28 + rng() * 0.68;
        mbFlame.addSphere(bx + ox, by + oy, bz + oz, rx, ry, rz, 7, 10, c === 0 ? colTabRed : colTabOrange, {
          groundY: 4.5,
          aoStrength: 0.18,
        });
      }
      // Lush bright fern-green foliage umbrella underside
      mbFern.addSphere(bx, by - 0.26, bz, 1.32, 0.40, 1.32, 6, 8, rng() > 0.4 ? colGreen : colGreenDark, {
        groundY: 4.0,
        aoStrength: 0.24,
      });
    }

    childNodes.push(scene.addNode({ name: "Tabachin_Flame_Blossom_And_Leaves", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Tree_Grate_And_Cantera_Planter (Grounded at Y = 0.000 m!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tree_Grate_And_Cantera_Planter");
    const mbIron = grp.addPrimitive(matIron, "jacaranda_cast_iron_grate");
    const mbStone = grp.addPrimitive(matCantera, "tabachin_cantera_planter");
    const mbSoil = grp.addPrimitive(matBark, "tree_planter_soil");

    // Jacaranda (-X): Square avenue sidewalk slab + ornate circular cast-iron tree grate (Y = 0.000 m)
    mbStone.addBox(jx, 0.05, 0.0, 3.6, 0.10, 3.6, shadeColor(colCantera, 0.88), { groundY: 0.0, aoStrength: 0.26 });
    mbIron.addBox(jx, 0.105, 0.0, 2.6, 0.04, 2.6, colIron, { groundY: 0.0, aoStrength: 0.28 });
    // Concentric radial cast-iron grate rings & spoke bars
    for (const rRing of [0.68, 0.96, 1.22]) {
      mbIron.addRing(jx, 0.105, 0.0, rRing - 0.045, rRing + 0.045, 0.035, 24, colIron, { groundY: 0.0, aoStrength: 0.22 });
    }
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      mbIron.addTube([
        [jx + 0.62 * Math.cos(a), 0.125, 0.62 * Math.sin(a)],
        [jx + 1.26 * Math.cos(a), 0.125, 1.26 * Math.sin(a)],
      ], 0.025, 4, colIron, { groundY: 0.0, aoStrength: 0.22 });
    }

    // Tabachín (+X): Carved octagonal Guadalajara cantera curb planter (grounded at Y = 0.000 m)
    mbStone.addLathe(tx, 0.0, 0.0, [
      [2.15, 0.00],
      [2.15, 0.56],
      [2.28, 0.64],
      [2.28, 0.74],
      [1.74, 0.74],
      [1.74, 0.60],
      [1.82, 0.54],
      [1.82, 0.16],
      [0.00, 0.16],
    ], 8, colCantera, { phase: Math.PI / 8, groundY: 0.0, aoStrength: 0.30 });
    mbSoil.addCylinder(tx, 0.16, 0.0, 1.80, 1.72, 0.34, 16, colSoil, { groundY: 0.16, aoStrength: 0.32 });

    childNodes.push(scene.addNode({ name: "Tree_Grate_And_Cantera_Planter", mesh: grp.index }));
  }

  scene.addNode({
    name: "FloraGDL_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P04",
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P04",
    title: "Jacarandas y Tabachines de Guadalajara",
    category: "prop_pbr",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "P04_jacarandas_tabachines_gdl.glb",
    builderScript: "build_P04.mjs",
    lat: 20.67462,
    lon: -103.36885,
    catedralOffsetM: [-2219.7, 0.0, 232.5],
    yawDeg: 0.0,
    dimensionsM: {
      widthX: 18.0,
      heightY: 11.5,
      depthZ: 10.0,
    },
    uiAccentHex: "#FF6B00",
    parts: [
      "FloraGDL_Root",
      "Jacaranda_Trunk_And_Branches",
      "Jacaranda_Blossom_Canopy_Clusters",
      "Tabachin_Trunk_And_Umbrella_Branches",
      "Tabachin_Flame_Blossom_And_Leaves",
      "Tree_Grate_And_Cantera_Planter",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P04_jacarandas_tabachines_gdl.glb:", JSON.stringify(stats));
}

buildFloraGDL();
