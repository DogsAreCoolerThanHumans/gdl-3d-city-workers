#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L15 — Camellón Cultural Av. Chapultepec Completo
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Urban & cultural fidelity (Corredor Cultural Av. Chapultepec, Col. Americana, Guadalajara):
 *   - 26 x 158 m grounded pedestrian median deck (Y = 0.000 m) with signature diagonal
 *     checkered stone & basalt promenade paving, chamfered granite curbs & accessible ramps
 *   - Twin avenue colonnades of 18 blooming purple Jacarandas & lush green laureles with
 *     spreading trunks, branching boughs, layered violet blossom clouds & cast-iron grates
 *   - Central circular stepped cantera fountain basin with tiered bronze chalice, shimmering
 *     water mirror, parabolic water jet arcs & perimeter stone seating ring
 *   - 4 Cultural book-fair & artisanal market pergolas (Corredor Cultural Chapultepec) with
 *     tubular steel frames, timber slats, wooden book stalls, display shelves & cafe bistro sets
 *   - 16 Fluted dark-iron colonial-modernist Chapultepec lamp posts connected by catenary
 *     festoon string lights with warm glowing amber bulbs along the entire 158 m median
 *   - 6 Sculpted wrought-iron & cantera outdoor art-exhibition sculpture pedestals honoring
 *     Chapultepec's open-air cultural gallery
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L15_camellon_chapultepec_cultural.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCamellonChapultepec() {
  const scene = new GltfSceneBuilder("L15_Camellon_Chapultepec_Cultural");

  // PBR Materials
  const matStone = scene.addMaterial("Adoquin_Cantera_Chapultepec", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matBark = scene.addMaterial("Troncos_Y_Madera_Chapultepec", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.90,
  });
  const matBotanical = scene.addMaterial("Jacarandas_Y_Laureles_Chapu", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.80,
  });
  const matIron = scene.addMaterial("Hierro_Forjado_Chapultepec", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.40,
  });
  const matBronze = scene.addMaterial("Bronce_Esculturas_Chapu", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.28,
  });
  const matWater = scene.addMaterial("Agua_Fuente_Chapultepec", {
    baseColorFactor: [0.68, 0.86, 0.80, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.12,
  });
  const matGlow = scene.addMaterial("Faroles_Y_Guirnaldas_Ambar", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colStoneWarm = hexToLinear("#6B5B4E");
  const colGold = hexToLinear("#D8914E");
  const colJacaranda = hexToLinear("#8B5E99");
  const colJacLight = hexToLinear("#A879B8");
  const colJade = hexToLinear("#2D6A4F");
  const colDarkIron = hexToLinear("#3A3530");
  const colAmber = hexToLinear("#FFB74D");
  const colCantera = hexToLinear("#DFC8A8");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Checkered_Median_Deck (26 x 158 m grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Checkered_Median_Deck");
    const mbStone = grp.addPrimitive(matStone, "median_curbs_and_checkered_paving");
    const mbGrass = grp.addPrimitive(matBotanical, "median_border_planter_strips");

    // Full linear median stone plinth resting strictly at Y = 0.000 m
    mbStone.addBox(0, 0.12, 0, 25.6, 0.24, 158.0, colStoneWarm, { groundY: 0.0, aoStrength: 0.28 });
    // Chamfered perimeter granite traffic curbs along East & West sides + rounded bullnose ends
    for (const sx of [-12.6, 12.6]) {
      mbStone.addBox(sx, 0.18, 0, 0.45, 0.36, 154.0, colCantera, { groundY: 0.0, aoStrength: 0.26 });
    }
    for (const sz of [-1, 1]) {
      mbStone.addCylinder(0, 0.0, sz * 76.0, 12.8, 12.8, 0.24, 24, colStoneWarm, { groundY: 0.0 });
    }

    // Iconic checkered pedestrian promenade stone paving tiles down the entire 148 m core!
    const tileW = 3.2;
    const tileL = 4.0;
    const cols = 4; // X = -6.4..+6.4 m
    const rows = 36; // Z = -72..+72 m
    for (let r = 0; r < rows; r++) {
      const tz = -70.0 + r * tileL;
      // Leave central fountain circular clearing untouched
      if (Math.abs(tz) < 7.5) continue;
      for (let c = 0; c < cols; c++) {
        const tx = -4.8 + c * tileW;
        const light = (r + c) % 2 === 0;
        mbStone.addBox(tx, 0.265, tz, tileW - 0.06, 0.05, tileL - 0.06, light ? colCantera : shadeColor(colStoneWarm, 0.84), {
          groundY: 0.24,
          aoStrength: 0.14,
        });
      }
    }

    // Continuous green landscaped garden strips & stone border curbs flanking the walkway (X = ±9.6 m)
    for (const sx of [-1, 1]) {
      for (const segZ of [-52, -26, 26, 52]) {
        mbStone.addBox(sx * 9.6, 0.38, segZ, 4.4, 0.28, 19.5, colCantera, { groundY: 0.24, aoStrength: 0.24 });
        mbGrass.addBox(sx * 9.6, 0.48, segZ, 3.8, 0.16, 18.8, colJade, { groundY: 0.24, aoStrength: 0.22 });
      }
    }

    childNodes.push(scene.addNode({ name: "Checkered_Median_Deck", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Jacaranda_Tree_Colonnade (18 blooming violet Jacarandas & green laureles)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Jacaranda_Tree_Colonnade");
    const mbTrunk = grp.addPrimitive(matBark, "jacaranda_trunks_and_boughs");
    const mbBloom = grp.addPrimitive(matBotanical, "jacaranda_blossom_canopies");
    const mbGrate = grp.addPrimitive(matIron, "tree_cast_iron_grates");

    const addChapuTree = (tx, tz, isJacaranda, idx) => {
      const y0 = 0.24;
      const scale = 0.92 + (idx % 3) * 0.10;
      const trunkH = 3.4 * scale;
      // Square cast-iron tree grate collar
      mbGrate.addRing(tx, y0 + 0.02, tz, 0.48, 1.12, 0.04, 12, colDarkIron, { groundY: y0 });
      // Flared trunk
      mbTrunk.addCylinder(tx, y0, tz, 0.38 * scale, 0.22 * scale, trunkH, 8, colStoneWarm, { groundY: y0, aoStrength: 0.34 });

      // 4 spreading primary boughs creating an overarching avenue canopy (~10.5..11.6 m tall)
      for (let b = 0; b < 4; b++) {
        const a = idx * 0.7 + (TAU * b) / 4;
        const reach = 2.6 * scale;
        const tipX = tx + reach * Math.cos(a);
        const tipZ = tz + reach * Math.sin(a);
        const tipY = y0 + trunkH + 2.8 * scale;
        mbTrunk.addTube(
          [[tx, y0 + trunkH * 0.8, tz], [tx + reach * 0.5 * Math.cos(a), y0 + trunkH + 1.3 * scale, tz + reach * 0.5 * Math.sin(a)], [tipX, tipY, tipZ]],
          0.11 * scale,
          5,
          colStoneWarm,
          { groundY: y0 }
        );
        const mainCol = isJacaranda ? (b % 2 === 0 ? colJacaranda : colJacLight) : colJade;
        mbBloom.addSphere(tipX, tipY + 0.7 * scale, tipZ, 2.35 * scale, 1.35 * scale, 2.35 * scale, 6, 8, mainCol, {
          groundY: y0,
          aoStrength: 0.22,
        });
      }
      // Crown blossom cloud
      mbBloom.addSphere(tx, y0 + trunkH + 4.1 * scale, tz, 2.9 * scale, 1.65 * scale, 2.9 * scale, 7, 9, isJacaranda ? colJacLight : colJade, {
        groundY: y0,
        aoStrength: 0.18,
      });
    };

    // 9 pairs (18 trees) framing both sides of the Chapultepec median
    const treeZs = [-66, -50, -34, -18, 0, 18, 34, 50, 66];
    for (let i = 0; i < treeZs.length; i++) {
      const tz = treeZs[i];
      addChapuTree(-9.6, tz, i % 3 !== 1, i * 2);
      addChapuTree(9.6, tz, i % 3 !== 2, i * 2 + 1);
    }

    childNodes.push(scene.addNode({ name: "Jacaranda_Tree_Colonnade", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Central_Fountain_Basin (Stepped cantera fountain + water jets at Z = 0)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Central_Fountain_Basin");
    const mbStone = grp.addPrimitive(matStone, "chapultepec_fountain_stone");
    const mbWater = grp.addPrimitive(matWater, "chapultepec_fountain_water");
    const mbBronze = grp.addPrimitive(matBronze, "fountain_bronze_chalice");

    const baseY = 0.24;
    // Wide stepped circular cantera plaza surround & sculpted basin wall (r = 5.6 m)
    mbStone.addLathe(
      0, baseY, 0,
      [
        [6.4, 0.0], [6.4, 0.22], [5.8, 0.24], [5.8, 0.92], [5.95, 1.02],
        [5.35, 1.02], [5.35, 0.38], [1.45, 0.38], [1.25, 1.45], [2.45, 1.85],
        [2.58, 2.02], [2.20, 2.02], [0.82, 1.72], [0.65, 2.95], [1.15, 3.20], [0.0, 3.20],
      ],
      32,
      colCantera,
      { groundY: baseY, aoStrength: 0.28 }
    );
    // Shimmering water mirror + 12 parabolic water jet arcs
    mbWater.addCylinder(0, baseY + 0.80, 0, 5.34, 5.34, 0.06, 32, colJade, { capBottom: false, groundY: baseY });
    for (let j = 0; j < 12; j++) {
      const a = (TAU * j) / 12;
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const r = 4.6 - 2.6 * t;
        const y = baseY + 0.88 + 2.4 * Math.sin(Math.PI * t) + 0.8 * t;
        pts.push([r * Math.cos(a), y, r * Math.sin(a)]);
      }
      mbWater.addTube(pts, 0.048, 5, colCantera, { groundY: baseY, aoStrength: 0.08 });
    }
    // Central bronze crown spout finial
    mbBronze.addLathe(0, baseY + 3.20, 0, [[0.34, 0.0], [0.22, 0.35], [0.42, 0.72], [0.16, 1.15], [0.04, 1.55]], 12, colGold, {
      groundY: baseY + 3.0,
    });

    childNodes.push(scene.addNode({ name: "Central_Fountain_Basin", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Book_Stall_And_Pergolas (4 Chapultepec cultural book-fair & cafe pergolas)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Book_Stall_And_Pergolas");
    const mbIron = grp.addPrimitive(matIron, "pergola_steel_frames");
    const mbWood = grp.addPrimitive(matBark, "pergola_slats_book_stalls");
    const mbAccent = grp.addPrimitive(matBronze, "book_stacks_and_awnings");

    const baseY = 0.24;
    const pergolaZs = [-44.0, -20.0, 20.0, 44.0];

    for (let pIdx = 0; pIdx < pergolaZs.length; pIdx++) {
      const pz = pergolaZs[pIdx];
      const pw = 9.2;
      const pd = 7.4;
      const ph = 3.45;

      // 4 Dark-iron corner pergola columns + perimeter steel roof beam
      for (const [cx, cz] of [[-pw * 0.5, pz - pd * 0.5], [pw * 0.5, pz - pd * 0.5], [pw * 0.5, pz + pd * 0.5], [-pw * 0.5, pz + pd * 0.5]]) {
        mbIron.addCylinder(cx, baseY, cz, 0.11, 0.10, ph, 8, colDarkIron, { groundY: baseY });
      }
      mbIron.addTube(
        [
          [-pw * 0.5, baseY + ph, pz - pd * 0.5],
          [pw * 0.5, baseY + ph, pz - pd * 0.5],
          [pw * 0.5, baseY + ph, pz + pd * 0.5],
          [-pw * 0.5, baseY + ph, pz + pd * 0.5],
          [-pw * 0.5, baseY + ph, pz - pd * 0.5],
        ],
        0.09,
        6,
        colDarkIron,
        { groundY: baseY + 3.0 }
      );
      // 9 Overhead warm timber shade slats across pergola roof
      for (let s = 0; s < 9; s++) {
        const sz = pz - pd * 0.45 + (pd * 0.90 * s) / 8;
        mbWood.addBox(0, baseY + ph + 0.12, sz, pw + 0.6, 0.12, 0.24, colGold, { groundY: baseY + 3.0 });
      }

      // Flanking cultural book-fair stalls & wooden display shelves inside pergola
      for (const sideX of [-2.8, 2.8]) {
        mbWood.addBox(sideX, baseY + 0.46, pz, 1.15, 0.92, 4.2, colStoneWarm, { groundY: baseY, aoStrength: 0.28 });
        // Colored book/art stacks arranged neatly atop book-fair tables
        for (let bk = -3; bk <= 3; bk++) {
          const bCol = Math.abs(bk) % 3 === 0 ? colOrange : Math.abs(bk) % 3 === 1 ? colJacaranda : colJade;
          mbAccent.addBox(sideX, baseY + 1.04, pz + bk * 0.54, 0.62, 0.24 + (Math.abs(bk) % 2) * 0.10, 0.36, bCol, { groundY: baseY + 0.9 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Book_Stall_And_Pergolas", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Cultural_Lamp_Posts (16 Chapultepec lamp posts + catenary string lights!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cultural_Lamp_Posts");
    const mbIron = grp.addPrimitive(matIron, "chapultepec_lamp_posts_cables");
    const mbGlow = grp.addPrimitive(matGlow, "lanterns_and_festoon_bulbs");

    const baseY = 0.24;
    const postZs = [-68, -48, -28, -10, 10, 28, 48, 68];

    for (let i = 0; i < postZs.length; i++) {
      const pz = postZs[i];
      for (const sx of [-1, 1]) {
        const lx = sx * 6.8;
        // Fluted dark-iron cultural avenue lamp post (Y = 0.24 -> 5.05 m)
        mbIron.addLathe(lx, baseY, pz, [[0.24, 0.0], [0.24, 0.20], [0.15, 0.95], [0.09, 1.35], [0.065, 4.35], [0.18, 4.55], [0.05, 4.72]], 10, colDarkIron, {
          groundY: baseY,
        });
        // Warm glowing globe lantern head
        mbGlow.addSphere(lx, baseY + 4.92, pz, 0.22, 0.26, 0.22, 7, 10, colAmber, { groundY: baseY + 4.0, aoStrength: 0.04 });
      }

      // Cross-promenade catenary string-light garland draping between West (-6.8) and East (+6.8) posts!
      const crossPts = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const x = -6.8 + 13.6 * t;
        const y = baseY + 4.45 - 0.85 * Math.sin(Math.PI * t);
        crossPts.push([x, y, pz]);
        if (s > 0 && s < 10 && s % 2 === 1) {
          mbGlow.addSphere(x, y - 0.14, pz, 0.09, 0.11, 0.09, 5, 6, colAmber, { groundY: baseY + 3.0, aoStrength: 0.04 });
        }
      }
      mbIron.addTube(crossPts, 0.022, 4, colDarkIron, { groundY: baseY + 3.0 });
    }

    childNodes.push(scene.addNode({ name: "Cultural_Lamp_Posts", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Sculpture_Pedestals (6 open-air art pedestals + bronze sculptures + benches)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sculpture_Pedestals");
    const mbStone = grp.addPrimitive(matStone, "sculpture_stone_pedestals");
    const mbBronze = grp.addPrimitive(matBronze, "chapultepec_bronze_sculptures");
    const mbIron = grp.addPrimitive(matIron, "promenade_wrought_iron_benches");

    const baseY = 0.24;
    const pedZs = [-60.0, -32.0, -12.0, 12.0, 32.0, 60.0];

    for (let i = 0; i < pedZs.length; i++) {
      const pz = pedZs[i];
      // Stepped cantera & wrought-iron cultural exhibition pedestal centered on median axis
      mbStone.addBox(0, baseY + 0.18, pz, 2.4, 0.36, 2.4, colStoneWarm, { groundY: baseY, aoStrength: 0.30 });
      mbStone.addBox(0, baseY + 0.96, pz, 1.55, 1.25, 1.55, colCantera, { groundY: baseY, aoStrength: 0.26 });
      mbStone.addBox(0, baseY + 1.66, pz, 1.78, 0.16, 1.78, colGold, { groundY: baseY });

      // Alternating contemporary Guadalajara bronze public-art sculptures atop pedestals
      if (i % 2 === 0) {
        // Sweeping double-ribbon bronze Möbius arch sculpture
        const pts = [];
        for (let s = 0; s <= 18; s++) {
          const a = (TAU * s) / 18;
          pts.push([0.78 * Math.cos(a), baseY + 2.75 + 0.95 * Math.sin(a), pz + 0.35 * Math.sin(2 * a)]);
        }
        mbBronze.addTube(pts, 0.16, 8, colGold, { groundY: baseY + 1.7 });
      } else {
        // Stylized figurative bronze bust/totem column
        mbBronze.addLathe(
          0, baseY + 1.74, pz,
          [[0.46, 0.0], [0.32, 0.35], [0.42, 1.15], [0.22, 1.55], [0.30, 1.95], [0.06, 2.28]],
          14,
          colGold,
          { groundY: baseY + 1.7 }
        );
      }

      // Pair of wrought-iron & hardwood promenade benches flanking each sculpture court
      for (const sx of [-1, 1]) {
        const bx = sx * 6.4;
        mbIron.addBox(bx, baseY + 0.45, pz, 0.56, 0.08, 2.2, colGold, { groundY: baseY });
        mbIron.addBox(bx + sx * 0.24, baseY + 0.78, pz, 0.08, 0.56, 2.2, colDarkIron, { groundY: baseY });
        for (const dz of [-0.88, 0.88]) {
          mbIron.addBox(bx, baseY + 0.24, pz + dz, 0.56, 0.48, 0.08, colDarkIron, { groundY: baseY });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Sculpture_Pedestals", mesh: grp.index }));
  }

  scene.addNode({
    name: "Chapultepec_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L15",
      corridor: "Av. Chapultepec Cultural Median, Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L15",
    title: "Camellón Cultural Av. Chapultepec Completo",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L15_camellon_chapultepec_cultural.glb",
    builderScript: "build_L15.mjs",
    lat: 20.6742,
    lon: -103.3685,
    catedralOffsetM: [-2183.3, 0.0, 279.0],
    yawDeg: 0.0,
    dimensionsM: { widthX: 26.0, heightY: 12.0, depthZ: 160.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "Chapultepec_Root",
      "Checkered_Median_Deck",
      "Jacaranda_Tree_Colonnade",
      "Central_Fountain_Basin",
      "Book_Stall_And_Pergolas",
      "Cultural_Lamp_Posts",
      "Sculpture_Pedestals",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L15_camellon_chapultepec_cultural.glb:", JSON.stringify(stats));
}

buildCamellonChapultepec();
