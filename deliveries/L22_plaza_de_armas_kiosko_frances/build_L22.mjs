#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L22 — Plaza de Armas & Kiosko Francés Art Nouveau
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (1910 Parisian Art Nouveau Kiosko by Fonderies d'Art du Val d'Osne):
 *   - Square_Cantera_And_Gardens: Grounded 72 x 72 m historic Centro cantera square (Y = 0.000 m),
 *     4 symmetrical quadrant manicured parterre gardens with carved stone curbs, diagonal walkways,
 *     and mature clipped plaza laurels
 *   - Kiosko_Marble_Stepped_Base: Iconic circular/octagonal stepped white-marble & cantera
 *     bandstand podium with carved classical balustrades, 4 cardinal approach staircases, & mosaic deck
 *   - Kiosko_ArtNouveau_Iron_Arcade: 8 Ornate Parisian Art Nouveau cast-iron Caryatid/musician
 *     columns with whiplash iron scroll arches, filigree railing grilles, & carved lyre medallions
 *   - Kiosko_Cupola_And_Finial: Sweeping bell-curved Art Nouveau ribbed dark-iron & warm-copper
 *     cupola dome crowned with ornate clerestory cresting, gilt floral ribs & spire finial (~15.8 m)
 *   - Garden_Benches_And_Lamps: Four iconic Plaza de Armas corner bronze allegorical lamp-sculpture
 *     monuments (Las Cuatro Estaciones), 16 Parisian wrought-iron benches, & 16 colonial park lamps
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L22_plaza_de_armas_kiosko_frances.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPlazaDeArmas() {
  const scene = new GltfSceneBuilder("L22_Plaza_De_Armas_Kiosko_Frances");

  const matCantera = scene.addMaterial("Cantera_Plaza_De_Armas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matMarble = scene.addMaterial("Marmol_Base_Kiosko", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.44,
  });
  const matArtNouveauIron = scene.addMaterial("Hierro_ArtNouveau_Paris", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.36,
  });
  const matBronzeCopper = scene.addMaterial("Bronce_Cobre_Kiosko", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matGarden = scene.addMaterial("Jardines_Plaza_De_Armas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.86,
  });
  const matGlow = scene.addMaterial("Faroles_Parisinos_Ambar", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.58, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCantera = hexToLinear("#D8C4A8");
  const colIronDark = hexToLinear("#2B2E2B");
  const colGold = hexToLinear("#D8914E");
  const colGarden = hexToLinear("#4A6741");
  const colGardenLight = hexToLinear("#5C7D50");
  const colStoneMid = hexToLinear("#7D6B59");
  const colAmber = hexToLinear("#FFB74D");
  const colMarble = hexToLinear("#EFE7DA");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Square_Cantera_And_Gardens (72 x 72 m square + 4 quadrant parterre gardens)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Square_Cantera_And_Gardens");
    const mbStone = grp.addPrimitive(matCantera, "square_paving_and_curbs");
    const mbGarden = grp.addPrimitive(matGarden, "quadrant_parterres_and_trees");

    // Full 72 x 72 m historic square grounded strictly at Y = 0.000 m
    mbStone.addBox(0, 0.14, 0, 72.0, 0.28, 72.0, colCantera, { groundY: 0.0, aoStrength: 0.26 });
    // Central circular mosaic promenade esplanade around the French Kiosko
    mbStone.addRing(0, 0.28, 0, 8.8, 12.6, 0.04, 48, colMarble, { groundY: 0.28 });
    mbStone.addBox(0, 0.30, 0, 6.2, 0.04, 68.0, colMarble, { groundY: 0.28 });
    mbStone.addBox(0, 0.30, 0, 68.0, 0.04, 6.2, colMarble, { groundY: 0.28 });

    // 4 Symmetrical quadrant parterre gardens with carved stone curbs, diagonal paths & lush laurels
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const qx = sx * 19.5, qz = sz * 19.5;
        mbStone.addBox(qx, 0.48, qz, 21.0, 0.42, 21.0, colStoneMid, { groundY: 0.28, aoStrength: 0.28 });
        mbStone.addBox(qx, 0.72, qz, 21.4, 0.10, 21.4, colCantera, { groundY: 0.28 });
        mbGarden.addBox(qx, 0.66, qz, 19.8, 0.18, 19.8, colGarden, { groundY: 0.28, aoStrength: 0.22 });

        // 3 Clipped shade laurels per quadrant (12 grand plaza trees total!)
        for (const [ox, oz] of [[-5.2, -5.2], [5.2, -5.2], [-5.2, 5.2]]) {
          const tx = qx + ox, tz = qz + oz;
          mbStone.addCylinder(tx, 0.72, tz, 0.36, 0.22, 3.6, 8, colStoneMid, { groundY: 0.72 });
          mbGarden.addSphere(tx, 5.6, tz, 3.1, 2.2, 3.1, 7, 9, colGarden, { groundY: 0.72, aoStrength: 0.22 });
          mbGarden.addSphere(tx + 0.8, 6.9, tz - 0.6, 2.1, 1.5, 2.1, 6, 8, colGardenLight, { groundY: 0.72, aoStrength: 0.18 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Square_Cantera_And_Gardens", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Kiosko_Marble_Stepped_Base (Octagonal stepped marble & cantera podium)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Kiosko_Marble_Stepped_Base");
    const mbMarble = grp.addPrimitive(matMarble, "kiosko_marble_podium_steps");

    const baseY = 0.28;
    // Ornate multi-tier octagonal white marble & warm stone bandstand podium (r = 8.4 -> 6.8 m, Y = 0.28 -> 2.48 m)
    mbMarble.addLathe(
      0, baseY, 0,
      [
        [8.5, 0.0], [8.5, 0.28], [7.9, 0.30], [7.9, 0.58], [7.3, 0.60], [7.3, 0.88],
        [6.8, 0.90], [6.8, 2.08], [7.05, 2.18], [6.95, 2.24], [0.0, 2.24],
      ],
      8,
      colMarble,
      { phase: Math.PI / 8, groundY: baseY, aoStrength: 0.28 }
    );
    // 4 Cardinal grand marble staircases ascending to the bandstand floor
    for (let k = 0; k < 4; k++) {
      const a = (TAU * k) / 4;
      for (let st = 0; st < 7; st++) {
        const r = 8.95 - st * 0.32;
        const sy = baseY + 0.14 + st * 0.30;
        mbMarble.addBox(r * Math.cos(a), sy, r * Math.sin(a), 0.38, 0.28, 3.2, colMarble, { yaw: -a, groundY: baseY });
      }
    }

    childNodes.push(scene.addNode({ name: "Kiosko_Marble_Stepped_Base", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Kiosko_ArtNouveau_Iron_Arcade (8 Parisian Caryatid columns & whiplash arches!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Kiosko_ArtNouveau_Iron_Arcade");
    const mbIron = grp.addPrimitive(matArtNouveauIron, "art_nouveau_iron_columns_arches");
    const mbBronze = grp.addPrimitive(matBronzeCopper, "caryatid_gilt_accents");
    const mbGlow = grp.addPrimitive(matGlow, "kiosko_arcade_globes");

    const deckY = 2.52;
    const rCol = 6.25;
    const colH = 5.45;

    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      const aNext = (TAU * (k + 1)) / 8 + Math.PI / 8;
      const cx = rCol * Math.cos(a), cz = rCol * Math.sin(a);
      const nx = rCol * Math.cos(aNext), nz = rCol * Math.sin(aNext);

      // Ornate Parisian Art Nouveau column with sculpted bronze musician caryatid silhouette!
      mbIron.addLathe(
        cx, deckY, cz,
        [
          [0.36, 0.0], [0.34, 0.45], [0.24, 0.95], [0.30, 1.15], [0.19, 1.55],
          [0.16, 4.45], [0.26, 4.85], [0.38, 5.25], [0.32, 5.45],
        ],
        12,
        colIronDark,
        { groundY: deckY, aoStrength: 0.28 }
      );
      // Gilt bronze sculpted musician/caryatid figure embracing the outer face of each of the 8 columns!
      const fx = (rCol + 0.32) * Math.cos(a), fz = (rCol + 0.32) * Math.sin(a);
      mbBronze.addLathe(fx, deckY + 1.25, fz, [[0.22, 0.0], [0.16, 0.45], [0.24, 1.25], [0.12, 1.65], [0.15, 1.95], [0.04, 2.15]], 10, colGold, {
        groundY: deckY + 1.0,
      });

      // Signature Art Nouveau whiplash iron balustrade & scroll pickets between non-entry bays
      if (k % 2 === 0) {
        mbIron.addTube([[cx, deckY + 1.08, cz], [nx, deckY + 1.08, nz]], 0.055, 6, colIronDark, { groundY: deckY });
        mbIron.addTube([[cx, deckY + 0.24, cz], [nx, deckY + 0.24, nz]], 0.048, 6, colIronDark, { groundY: deckY });
        for (let p = 1; p <= 8; p++) {
          const t = p / 9;
          const bx = cx + (nx - cx) * t, bz = cz + (nz - cz) * t;
          mbIron.addCylinder(bx, deckY, bz, 0.028, 0.028, 1.08, 6, colIronDark, { groundY: deckY });
        }
        // Central gilt lyre medallion inside balustrade panel
        mbBronze.addSphere((cx + nx) * 0.5, deckY + 0.66, (cz + nz) * 0.5, 0.24, 0.30, 0.24, 6, 8, colGold, { groundY: deckY });
      }

      // Sweeping Parisian Art Nouveau triple-lobed filigree iron arch + decorative scroll spandrels
      const archPts = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const ax = cx + (nx - cx) * t, az = cz + (nz - cz) * t;
        const ay = deckY + colH - 1.15 + 1.10 * Math.sin(Math.PI * t) + 0.14 * Math.sin(3 * Math.PI * t);
        archPts.push([ax, ay, az]);
      }
      mbIron.addTube(archPts, 0.075, 7, colIronDark, { groundY: deckY + 4.0 });
      mbBronze.addTube(archPts.map(([x, y, z]) => [x, y - 0.18, z]), 0.036, 5, colGold, { groundY: deckY + 4.0 });

      // Hanging warm Parisian opal-amber globe lamp centered beneath each Art Nouveau arch
      mbGlow.addSphere((cx + nx) * 0.5, deckY + colH - 0.62, (cz + nz) * 0.5, 0.22, 0.26, 0.22, 7, 10, colAmber, {
        groundY: deckY + 4.0,
        aoStrength: 0.04,
      });
    }

    childNodes.push(scene.addNode({ name: "Kiosko_ArtNouveau_Iron_Arcade", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Kiosko_Cupola_And_Finial (Sweeping bell-curved Parisian dome & crest!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Kiosko_Cupola_And_Finial");
    const mbCopper = grp.addPrimitive(matBronzeCopper, "kiosko_copper_cupola_shell");
    const mbIron = grp.addPrimitive(matArtNouveauIron, "kiosko_ribs_and_cresting");
    const mbGlow = grp.addPrimitive(matGlow, "kiosko_central_chandelier");

    const baseY = 7.95;
    // Iconic bell-curved Parisian Art Nouveau ribbed cupola (Y = 7.95 -> 15.85 m)
    const domeProf = [
      [7.15, 0.00], [7.28, 0.36], [6.55, 0.85], [6.15, 1.85], [5.10, 3.15],
      [3.35, 4.35], [1.75, 5.15], [1.88, 5.85], [1.35, 6.45], [0.45, 7.15], [0.06, 7.90],
    ];
    mbCopper.addLathe(0, baseY, 0, domeProf, 24, colGold, { phase: Math.PI / 8, groundY: baseY, aoStrength: 0.24 });

    // 16 Ornate dark-iron Art Nouveau meridian ribs + perimeter scalloped cresting finials
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16;
      const pts = domeProf.slice(0, 7).map(([r, y]) => [(r + 0.12) * Math.cos(a), baseY + y, (r + 0.12) * Math.sin(a)]);
      mbIron.addTube(pts, 0.095, 5, colIronDark, { groundY: baseY });
      // Decorative Art Nouveau eave acroterion finial around cornice rim
      mbIron.addLathe(7.15 * Math.cos(a), baseY + 0.36, 7.15 * Math.sin(a), [[0.18, 0.0], [0.24, 0.35], [0.04, 0.82]], 6, colIronDark, {
        groundY: baseY,
      });
    }
    // Summit gilt orb finial & grand suspended chandelier under dome soffit
    mbCopper.addSphere(0, baseY + 7.45, 0, 0.38, 0.38, 0.38, 8, 10, colAmber, { groundY: baseY + 6.0 });
    mbGlow.addSphere(0, baseY + 0.35, 0, 0.52, 0.44, 0.52, 8, 12, colAmber, { groundY: baseY, aoStrength: 0.04 });

    childNodes.push(scene.addNode({ name: "Kiosko_Cupola_And_Finial", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Garden_Benches_And_Lamps (4 corner allegorical sculptures + 16 benches + 16 lamps)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Garden_Benches_And_Lamps");
    const mbIron = grp.addPrimitive(matArtNouveauIron, "parisian_benches_and_lamps");
    const mbBronze = grp.addPrimitive(matBronzeCopper, "four_seasons_bronze_lamps");
    const mbStone = grp.addPrimitive(matCantera, "corner_sculpture_pedestals");
    const mbGlow = grp.addPrimitive(matGlow, "plaza_warm_amber_globes");

    const baseY = 0.28;
    // Iconic 4 corner bronze allegorical lamp-sculpture monuments ("Las Cuatro Estaciones")!
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const mx = sx * 31.5, mz = sz * 31.5;
        mbStone.addLathe(mx, baseY, mz, [[1.45, 0.0], [1.45, 0.45], [1.05, 0.55], [0.95, 1.85], [1.15, 2.05], [0.0, 2.05]], 12, colCantera, {
          groundY: baseY,
        });
        // Sculpted bronze allegorical figure holding aloft a 3-globe Parisian candelabra
        mbBronze.addLathe(mx, baseY + 2.05, mz, [[0.44, 0.0], [0.32, 0.65], [0.38, 1.55], [0.22, 2.15], [0.26, 2.55], [0.08, 2.85]], 12, colGold, {
          groundY: baseY + 2.0,
        });
        for (let g = 0; g < 3; g++) {
          const ga = (TAU * g) / 3;
          mbGlow.addSphere(mx + 0.58 * Math.cos(ga), baseY + 4.95, mz + 0.58 * Math.sin(ga), 0.22, 0.24, 0.22, 6, 8, colAmber, {
            groundY: baseY + 4.0,
            aoStrength: 0.04,
          });
        }
      }
    }

    // 16 Parisian wrought-iron benches & 16 cast-iron colonial park lamps lining the square walkways
    for (let k = 0; k < 16; k++) {
      const a = (TAU * k) / 16 + 0.10;
      const rB = k % 2 === 0 ? 11.4 : 32.8;
      const bx = rB * Math.cos(a), bz = rB * Math.sin(a);
      mbIron.addBox(bx, baseY + 0.46, bz, 0.58, 0.08, 2.15, colIronDark, { yaw: -a, groundY: baseY });
      mbIron.addBox(bx + 0.26 * Math.cos(a), baseY + 0.80, bz + 0.26 * Math.sin(a), 0.08, 0.56, 2.15, colIronDark, { yaw: -a, groundY: baseY });

      const lx = 24.5 * Math.cos(a), lz = 24.5 * Math.sin(a);
      mbIron.addLathe(lx, baseY, lz, [[0.22, 0.0], [0.22, 0.18], [0.13, 0.95], [0.07, 4.15], [0.16, 4.35]], 8, colIronDark, { groundY: baseY });
      mbGlow.addSphere(lx, baseY + 4.55, lz, 0.22, 0.26, 0.22, 6, 8, colAmber, { groundY: baseY + 4.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Garden_Benches_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({
    name: "PlazaArmas_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "L22",
      location: "Plaza de Armas, Centro Histórico de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "L22",
    title: "Plaza de Armas & Kiosko Francés Art Nouveau",
    category: "landmark",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "L22_plaza_de_armas_kiosko_frances.glb",
    builderScript: "build_L22.mjs",
    lat: 20.6761,
    lon: -103.3474,
    catedralOffsetM: [10.4, 0.0, 68.6],
    yawDeg: 0.0,
    dimensionsM: { widthX: 72.0, heightY: 16.0, depthZ: 72.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "PlazaArmas_Root",
      "Square_Cantera_And_Gardens",
      "Kiosko_Marble_Stepped_Base",
      "Kiosko_ArtNouveau_Iron_Arcade",
      "Kiosko_Cupola_And_Finial",
      "Garden_Benches_And_Lamps",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L22_plaza_de_armas_kiosko_frances.glb:", JSON.stringify(stats));
}

buildPlazaDeArmas();
