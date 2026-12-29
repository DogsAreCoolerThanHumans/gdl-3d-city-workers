#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L21 — Plaza de la Liberación & Fuentes Dos Copas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Ceremonial Esplanade between Catedral & Teatro Degollado, Centro):
 *   - Cantera_Geometric_Plaza_Deck: Grounded 124 x 80 m broad geometric cantera ceremonial
 *     esplanade (Y = 0.000 m) with contrasting inlaid compass bands, stepped perimeter curbs,
 *     and recessed axial promenade runners
 *   - Fountain_West_Copa & Fountain_East_Copa: Iconic twin monumental sculpted stone "Dos Copas"
 *     fountains at X = ±34 m featuring wide stepped octagonal basins, shimmering water mirrors,
 *     fluted pedestals, grand flared stone chalices, & 16 parabolic water jet plumes each
 *   - Flagstaff_Monument_Base: Central stepped octagonal granite & bronze Mexican monumental
 *     flagstaff (Asta Bandera) podium with heraldic bronze reliefs & tapered flagpole mast
 *   - Laurel_Planters_And_Lamps: 16 Carved cantera raised planter boxes with clipped colonial
 *     laurel-de-la-India trees, 16 wrought-iron benches, & 16 double-arm colonial faroles
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L21_plaza_liberacion_dos_copas.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPlazaLiberacion() {
  const scene = new GltfSceneBuilder("L21_Plaza_Liberacion_Dos_Copas");

  const matCantera = scene.addMaterial("Cantera_Plaza_Liberacion", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matStoneDark = scene.addMaterial("Basalto_Inlays_Liberacion", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.86,
  });
  const matWater = scene.addMaterial("Agua_Fuentes_DosCopas", {
    baseColorFactor: [0.68, 0.86, 0.80, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.12,
  });
  const matBronze = scene.addMaterial("Bronce_Asta_Y_Placas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.28,
  });
  const matFoliage = scene.addMaterial("Laureles_Plaza_Liberacion", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.86,
  });
  const matGlow = scene.addMaterial("Faroles_Ambar_Liberacion", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCantera = hexToLinear("#D8C3A5");
  const colWarmStone = hexToLinear("#B89A76");
  const colBasalt = hexToLinear("#5E554B");
  const colIron = hexToLinear("#3A342E");
  const colGold = hexToLinear("#E6B462");
  const colJade = hexToLinear("#2D6A4F");
  const colJadeLight = hexToLinear("#3F8262");

  const childNodes = [];

  // Reusable sculpted Dos Copas monumental fountain builder
  const buildCopaFountain = (name, fx) => {
    const grp = scene.createMeshGroup(name);
    const mbStone = grp.addPrimitive(matCantera, `${name}_stone_basin`);
    const mbWater = grp.addPrimitive(matWater, `${name}_water_plumes`);
    const mbBronze = grp.addPrimitive(matBronze, `${name}_bronze_nozzles`);

    const baseY = 0.36;
    // Wide stepped circular & octagonal outer cantera basin (r = 9.2 m)
    mbStone.addLathe(
      fx, baseY, 0,
      [
        [9.4, 0.0], [9.4, 0.26], [8.8, 0.28], [8.8, 1.05], [9.05, 1.18],
        [8.25, 1.18], [8.25, 0.42], [2.8, 0.42], [2.4, 1.55], [4.6, 2.05],
        [4.85, 2.35], [4.35, 2.40], [3.2, 2.02], [1.45, 2.02],
        [1.15, 3.65], [3.15, 4.18], [3.35, 4.46], [2.90, 4.50], [1.95, 4.10],
        [0.72, 4.10], [0.55, 5.45], [1.15, 5.80], [0.0, 5.80],
      ],
      36,
      colCantera,
      { groundY: baseY, aoStrength: 0.28 }
    );
    // 12 Carved stone radial scroll corbels supporting the wide lower chalice
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      mbStone.addBox(fx + 2.9 * Math.cos(a), baseY + 1.55, 2.9 * Math.sin(a), 1.45, 0.95, 0.44, colWarmStone, {
        yaw: -a,
        groundY: baseY,
      });
    }
    // Shimmering jade-tinted water mirror in lower & upper bowls + 16 parabolic water jet arcs!
    mbWater.addCylinder(fx, baseY + 0.96, 0, 8.22, 8.22, 0.06, 36, colJade, { capBottom: false, groundY: baseY });
    mbWater.addCylinder(fx, baseY + 2.25, 0, 4.30, 4.30, 0.05, 28, colJadeLight, { capBottom: false, groundY: baseY + 2.0 });
    for (let j = 0; j < 16; j++) {
      const a = (TAU * j) / 16;
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const r = 7.2 - 3.6 * t;
        const y = baseY + 1.05 + 3.1 * Math.sin(Math.PI * t) + 1.4 * t;
        pts.push([fx + r * Math.cos(a), y, r * Math.sin(a)]);
      }
      mbWater.addTube(pts, 0.065, 5, colCantera, { groundY: baseY, aoStrength: 0.08 });
      mbBronze.addCylinder(fx + 7.2 * Math.cos(a), baseY + 0.82, 7.2 * Math.sin(a), 0.14, 0.09, 0.34, 8, colGold, { groundY: baseY });
    }
    // Vertical crown jet plume leaping from top chalice nozzle
    mbWater.addLathe(fx, baseY + 5.75, 0, [[0.18, 0.0], [0.14, 1.4], [0.42, 2.2], [0.12, 2.6], [0.0, 2.75]], 12, colCantera, {
      groundY: baseY + 5.0,
    });
    mbBronze.addLathe(fx, baseY + 5.78, 0, [[0.42, 0.0], [0.24, 0.38], [0.48, 0.72], [0.12, 1.15]], 12, colGold, { groundY: baseY + 5.0 });

    childNodes.push(scene.addNode({ name, mesh: grp.index }));
  };

  // -------------------------------------------------------------------------
  // 1. Cantera_Geometric_Plaza_Deck (124 x 80 m ceremonial plaza, Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cantera_Geometric_Plaza_Deck");
    const mbCantera = grp.addPrimitive(matCantera, "plaza_cantera_slabs");
    const mbBasalt = grp.addPrimitive(matStoneDark, "plaza_geometric_inlays");

    // Outer stepped perimeter basalt plaza apron grounded strictly at Y = 0.000 m
    mbBasalt.addBox(0, 0.12, 0, 124.0, 0.24, 80.0, colBasalt, { groundY: 0.0, aoStrength: 0.26 });
    // Main raised ceremonial cantera esplanade deck (Y = 0.24 -> 0.36 m)
    mbCantera.addBox(0, 0.30, 0, 118.0, 0.12, 74.0, colCantera, { groundY: 0.0, aoStrength: 0.22 });

    // Signature Cruz de Plazas geometric stone inlay framing bands linking Catedral (West) to Degollado (East)
    mbBasalt.addBox(0, 0.37, 0, 114.0, 0.03, 4.2, colWarmStone, { groundY: 0.36 });
    mbBasalt.addBox(0, 0.37, 0, 4.2, 0.03, 70.0, colWarmStone, { groundY: 0.36 });
    for (const fx of [-34.0, 0.0, 34.0]) {
      mbBasalt.addRing(fx, 0.36, 0, 11.4, 13.2, 0.04, 48, colBasalt, { groundY: 0.36 });
      mbCantera.addRing(fx, 0.36, 0, 13.6, 15.2, 0.04, 48, colWarmStone, { groundY: 0.36 });
    }
    // Geometric transverse paving ribs every 12 m along X
    for (let x = -48; x <= 48; x += 12) {
      mbBasalt.addBox(x, 0.37, 0, 0.85, 0.03, 70.0, colBasalt, { groundY: 0.36 });
    }
    // Perimeter ceremonial approach steps on all 4 edges
    for (const sz of [-38.5, 38.5]) {
      mbCantera.addBox(0, 0.18, sz, 120.0, 0.16, 1.4, colWarmStone, { groundY: 0.0 });
    }

    childNodes.push(scene.addNode({ name: "Cantera_Geometric_Plaza_Deck", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2 & 3. Twin Monumental Fuentes Dos Copas (West at X = -34 m, East at X = +34 m)
  // -------------------------------------------------------------------------
  buildCopaFountain("Fountain_West_Copa", -34.0);
  buildCopaFountain("Fountain_East_Copa", 34.0);

  // -------------------------------------------------------------------------
  // 4. Flagstaff_Monument_Base (Central Mexican ceremonial Asta Bandera podium)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Flagstaff_Monument_Base");
    const mbStone = grp.addPrimitive(matCantera, "flagstaff_stepped_podium");
    const mbBronze = grp.addPrimitive(matBronze, "flagstaff_bronze_mast_reliefs");

    const baseY = 0.36;
    // 5-tier stepped octagonal granite & cantera flagstaff ceremonial podium (Y = 0.36 -> 3.1 m)
    mbStone.addLathe(
      0, baseY, 0,
      [
        [6.8, 0.0], [6.8, 0.32], [6.0, 0.34], [6.0, 0.66], [5.2, 0.68], [5.2, 1.00],
        [3.6, 1.04], [3.4, 2.35], [3.7, 2.65], [2.4, 2.85], [0.0, 2.85],
      ],
      8,
      colCantera,
      { phase: Math.PI / 8, groundY: baseY, aoStrength: 0.28 }
    );
    // 4 Heraldic bronze eagles/plaques mounted around the octagonal flagstaff drum
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4;
      mbBronze.addBox(3.45 * Math.cos(a), baseY + 1.75, 3.45 * Math.sin(a), 0.18, 1.15, 1.45, colGold, { yaw: -a, groundY: baseY + 1.0 });
    }
    // Sculpted bronze base collar & tapered monumental flagpole rising to Y = 11.85 m (within 12 m target!)
    mbBronze.addLathe(0, baseY + 2.85, 0, [[0.85, 0.0], [0.62, 0.45], [0.42, 1.05], [0.22, 1.65]], 16, colGold, { groundY: baseY + 2.8 });
    mbBronze.addCylinder(0, baseY + 4.45, 0, 0.16, 0.08, 6.75, 14, colGold, { groundY: baseY + 4.0 });
    mbBronze.addSphere(0, baseY + 11.35, 0, 0.24, 0.24, 0.24, 8, 10, colGold, { groundY: baseY + 10.0 });

    childNodes.push(scene.addNode({ name: "Flagstaff_Monument_Base", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Laurel_Planters_And_Lamps (16 clipped laurels, 16 benches & 16 faroles)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Laurel_Planters_And_Lamps");
    const mbStone = grp.addPrimitive(matCantera, "cantera_planters_and_benches");
    const mbLeaf = grp.addPrimitive(matFoliage, "clipped_laurel_canopies");
    const mbIron = grp.addPrimitive(matStoneDark, "colonial_farol_posts_benches");
    const mbGlow = grp.addPrimitive(matGlow, "colonial_warm_amber_lanterns");

    const baseY = 0.36;
    // 16 Symmetrical carved cantera planter boxes lining North (-28 m) & South (+28 m) flanks of Plaza de la Liberación
    const xs = [-52, -38, -24, -10, 10, 24, 38, 52];
    for (const sz of [-1, 1]) {
      const pz = sz * 28.5;
      for (let i = 0; i < xs.length; i++) {
        const px = xs[i];
        // Molded square cantera planter box
        mbStone.addBox(px, baseY + 0.42, pz, 4.4, 0.84, 4.4, colCantera, { groundY: baseY, aoStrength: 0.30 });
        mbStone.addBox(px, baseY + 0.88, pz, 4.8, 0.14, 4.8, colWarmStone, { groundY: baseY });
        // Clipped colonial laurel-de-la-India tree trunk + rounded sculpted green crown
        mbIron.addCylinder(px, baseY + 0.84, pz, 0.32, 0.22, 3.2, 8, colIron, { groundY: baseY + 0.8 });
        mbLeaf.addSphere(px, baseY + 5.2, pz, 2.45, 1.95, 2.45, 7, 10, i % 2 === 0 ? colJade : colJadeLight, {
          groundY: baseY + 1.0,
          aoStrength: 0.22,
        });
        mbLeaf.addSphere(px, baseY + 6.8, pz, 1.65, 1.25, 1.65, 6, 8, colJadeLight, { groundY: baseY + 1.0, aoStrength: 0.18 });

        // Colonial wrought-iron & cantera plaza bench tucked beside each planter
        const bz = sz * 23.2;
        mbStone.addBox(px, baseY + 0.44, bz, 2.6, 0.12, 0.64, colCantera, { groundY: baseY });
        mbIron.addBox(px, baseY + 0.78, bz + sz * 0.28, 2.6, 0.56, 0.08, colIron, { groundY: baseY });
        for (const dx of [-1.05, 1.05]) {
          mbIron.addBox(px + dx, baseY + 0.22, bz, 0.12, 0.44, 0.58, colIron, { groundY: baseY });
        }
      }

      // 8 Ornate double-arm Centro Histórico colonial faroles along North & South promenade lines (16 total!)
      for (const lx of [-50, -34, -18, -6, 6, 18, 34, 50]) {
        const lz = sz * 18.5;
        mbIron.addLathe(lx, baseY, lz, [[0.24, 0.0], [0.24, 0.20], [0.15, 1.05], [0.08, 4.65], [0.18, 4.85]], 8, colIron, { groundY: baseY });
        mbIron.addTube([[lx - 0.85, baseY + 4.78, lz], [lx, baseY + 4.95, lz], [lx + 0.85, baseY + 4.78, lz]], 0.04, 5, colIron, { groundY: baseY + 4.0 });
        for (const side of [-0.85, 0.85]) {
          mbGlow.addCylinder(lx + side, baseY + 4.80, lz, 0.14, 0.20, 0.46, 6, colGold, { groundY: baseY + 4.0, aoStrength: 0.04 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Laurel_Planters_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({
    name: "Liberacion_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L21",
      location: "Cruz de Plazas, Centro Histórico de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L21",
    title: "Plaza de la Liberación & Fuentes Dos Copas",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L21_plaza_liberacion_dos_copas.glb",
    builderScript: "build_L21.mjs",
    lat: 20.6768,
    lon: -103.3458,
    catedralOffsetM: [176.7, 0.0, -8.9],
    yawDeg: 0.0,
    dimensionsM: { widthX: 125.0, heightY: 12.0, depthZ: 82.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "Liberacion_Root",
      "Cantera_Geometric_Plaza_Deck",
      "Fountain_West_Copa",
      "Fountain_East_Copa",
      "Flagstaff_Monument_Base",
      "Laurel_Planters_And_Lamps",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L21_plaza_liberacion_dos_copas.glb:", JSON.stringify(stats));
}

buildPlazaLiberacion();
