#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: C08 — Colonia Americana Porfirian & Art-Deco Row (Calle Libertad)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "C08_colonia_americana_porfirian_artdeco_row.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildColoniaAmericanaRow() {
  const scene = new GltfSceneBuilder("C08_Colonia_Americana_Porfirian_ArtDeco_Row");

  const matCantera = scene.addMaterial("Cantera_Porfiriana_Americana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matStucco = scene.addMaterial("Estuco_Escuela_Tapatia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.86,
  });
  const matSlate = scene.addMaterial("Mansarda_Pizarra_Y_Asfalto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.72,
  });
  const matIron = scene.addMaterial("Herreria_Porfiriana_Americana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.74,
    roughnessFactor: 0.40,
  });
  const matBotanical = scene.addMaterial("Laureles_Bugambilia_Americana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matGlow = scene.addMaterial("Faroles_Y_Ventanas_Libertad", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.58, 0.14],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCantera = hexToLinear("#DFC5A2");
  const colTerracotta = hexToLinear("#E06D3E");
  const colRose = hexToLinear("#D46A7E");
  const colDark = hexToLinear("#4A3C31");
  const colJade = hexToLinear("#2D6A4F");
  const colOchre = hexToLinear("#E6B44C");
  const colIvory = hexToLinear("#EFE5D4");
  const colAsphalt = hexToLinear("#383532");
  const colAmber = hexToLinear("#FFB74D");
  const colTabachin = hexToLinear("#E05A24");

  const childNodes = [];
  // Footprint: widthX = 34 m (-17..+17), depthZ = 168 m (-84..+84), heightY ~16.8 m
  // Central Calle Libertad cobblestone/terrazzo street (-6.5..+6.5 X), sidewalks (±6.5..±10.5),
  // heritage mansions & front gardens (±10.5..±17.0 X).

  // -------------------------------------------------------------------------
  // 1. Terrazzo_Sidewalk_And_Street (34 x 168 m grounded strictly at Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Terrazzo_Sidewalk_And_Street");
    const mbStreet = grp.addPrimitive(matSlate, "calle_libertad_roadway");
    const mbWalk = grp.addPrimitive(matCantera, "geometric_terrazzo_sidewalks");

    // Roadway bed resting strictly at Y = 0.000 m
    mbStreet.addBox(0, 0.08, 0, 34.0, 0.16, 168.0, colAsphalt, { groundY: 0.0, aoStrength: 0.24 });
    // Raised geometric terrazzo & cantera sidewalks on West (-X) & East (+X) flanks
    for (const sx of [-1, 1]) {
      mbWalk.addBox(sx * 11.8, 0.20, 0, 10.4, 0.24, 168.0, colCantera, { groundY: 0.0, aoStrength: 0.26 });
      // Geometric contrasting terrazzo diamond inlay band every 4 m along the 168 m promenade
      for (let z = -80; z <= 80; z += 4.0) {
        mbWalk.addBox(sx * 8.4, 0.33, z, 1.4, 0.03, 1.4, (Math.abs(z) / 4) % 2 === 0 ? colOchre : colDark, {
          yaw: Math.PI * 0.25,
          groundY: 0.32,
        });
      }
    }
    // Cobblestone crosswalk speed-table bands at North, Center & South ends of Calle Libertad
    for (const cz of [-76, 0, 76]) {
      for (let x = -5.5; x <= 5.6; x += 1.1) {
        mbWalk.addBox(x, 0.175, cz, 0.65, 0.03, 3.8, colIvory, { groundY: 0.16 });
      }
    }

    childNodes.push(scene.addNode({ name: "Terrazzo_Sidewalk_And_Street", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Porfirian_Chateau_Facade (Ornate Porfirian stone châteaux + mansard turrets!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Porfirian_Chateau_Facade");
    const mbStone = grp.addPrimitive(matCantera, "porfirian_chateau_masonry");
    const mbRoof = grp.addPrimitive(matSlate, "mansard_slate_turrets");
    const mbGlow = grp.addPrimitive(matGlow, "porfirian_arched_windows");

    // 4 Grand Porfirian French-eclectic stone châteaux anchoring North & Mid-South lots
    const chateaux = [
      { x: -13.6, z: -58.0, yaw: Math.PI * 0.5, col: colCantera },
      { x: 13.6, z: -56.0, yaw: -Math.PI * 0.5, col: colIvory },
      { x: -13.6, z: 20.0, yaw: Math.PI * 0.5, col: colIvory },
      { x: 13.6, z: 54.0, yaw: -Math.PI * 0.5, col: colCantera },
    ];

    for (const ch of chateaux) {
      const sign = ch.x < 0 ? 1 : -1; // Face inward toward street X = 0
      // Rusticated basement plinth & 2-story carved stone mansion body (depthX = 6.2 m, lenZ = 24 m)
      mbStone.addBox(ch.x, 5.4, ch.z, 6.2, 10.2, 24.0, ch.col, { groundY: 0.32, aoStrength: 0.28 });
      // Classical ground-floor Porfirian arched porch colonnade facing Calle Libertad
      mbStone.addArcadeRow(ch.x + sign * 3.1, 0.32, ch.z, 5, 4.4, 4.8, 1.15, 0.62, colIvory, {
        yaw: ch.yaw,
        segs: 12,
        groundY: 0.32,
      });
      // Classical wraparound cornice profile & balustrade at Y = 10.4 m
      mbStone.addCorniceProfile(ch.x, 10.35, ch.z, 0, 0.55, null, colIvory, {
        wrapRect: [6.4, 24.2],
        height: 0.62,
        groundY: 10.0,
      });
      // Steep French slate mansard roof with dormer window bays (Y = 10.9 -> 13.8 m)
      mbRoof.addGabledRoof(ch.x, 10.9, ch.z, 6.4, 2.8, 24.0, colDark, { overhang: 0.45, groundY: 10.5 });

      // Iconic circular Porfirian corner turret spire rising to Y = 16.8 m!
      const tx = ch.x + sign * 2.5, tz = ch.z + 10.6;
      mbStone.addCylinder(tx, 0.32, tz, 2.25, 2.15, 11.2, 20, ch.col, { groundY: 0.32 });
      mbRoof.addLathe(tx, 11.5, tz, [[2.55, 0.0], [1.85, 1.8], [0.95, 3.6], [0.18, 4.9], [0.02, 5.3]], 20, colDark, { groundY: 11.0 });
      // Warm arched second-floor mansion windows & turret oculi
      for (let w = -2; w <= 2; w++) {
        mbGlow.addBox(ch.x + sign * 3.16, 7.6, ch.z + w * 4.2, 0.14, 2.4, 1.55, shadeColor(colAmber, 0.68), {
          groundY: 5.5,
          aoStrength: 0.08,
        });
        mbStone.addArch(ch.x + sign * 3.22, 6.2, ch.z + w * 4.2, 1.95, 2.95, 0.35, 0.24, 10, colIvory, {
          yaw: ch.yaw,
          spandrel: false,
          groundY: 5.5,
        });
      }
    }

    childNodes.push(scene.addNode({ name: "Porfirian_Chateau_Facade", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. ArtDeco_Stepped_Corner_Block (1930s Guadalajara Art-Deco residences!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("ArtDeco_Stepped_Corner_Block");
    const mbStucco = grp.addPrimitive(matStucco, "artdeco_stepped_volumes");
    const mbTrim = grp.addPrimitive(matCantera, "artdeco_vertical_fins_chevrons");
    const mbGlow = grp.addPrimitive(matGlow, "artdeco_corner_windows");

    const decoSites = [
      { x: -13.6, z: -22.0, col: colOchre },
      { x: 13.6, z: -18.0, col: colIvory },
      { x: 13.6, z: 18.0, col: colOchre },
    ];
    for (const d of decoSites) {
      const sign = d.x < 0 ? 1 : -1;
      // Stepped ziggurat 1930s Art-Deco residential massing (Y = 0.32 -> 14.8 m)
      mbStucco.addBox(d.x, 5.6, d.z, 6.0, 10.6, 22.0, d.col, { groundY: 0.32 });
      mbStucco.addBox(d.x, 12.1, d.z, 5.6, 2.6, 13.5, shadeColor(d.col, 1.05), { groundY: 10.0 });
      mbStucco.addBox(d.x + sign * 0.4, 14.1, d.z, 4.4, 1.6, 6.2, colCantera, { groundY: 12.0 });
      // Signature streamlined Art-Deco vertical fluted speed-fins & horizontal eyebrow canopies
      for (let f = -4; f <= 4; f++) {
        mbTrim.addBox(d.x + sign * 3.12, 6.4, d.z + f * 2.2, 0.32, 11.4, 0.24, colIvory, { groundY: 0.32 });
      }
      for (const ey of [4.2, 8.0, 10.8]) {
        mbTrim.addBox(d.x + sign * 3.25, ey, d.z, 0.85, 0.28, 22.4, colDark, { groundY: ey - 0.5 });
      }
      // Corner curved glass-block bay window & glowing warm Art-Deco portholes
      mbGlow.addCylinder(d.x + sign * 2.6, 1.4, d.z - 9.8, 1.35, 1.35, 8.8, 16, shadeColor(colAmber, 0.72), { groundY: 1.0 });
      for (let p = -2; p <= 2; p++) {
        mbGlow.addBox(d.x + sign * 3.04, 6.1, d.z + p * 3.4, 0.14, 1.85, 1.65, shadeColor(colAmber, 0.66), { groundY: 4.5 });
      }
    }

    childNodes.push(scene.addNode({ name: "ArtDeco_Stepped_Corner_Block", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Escuela_Tapatia_Stucco_Houses (Barragán terracotta, rose & ochre houses!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Escuela_Tapatia_Stucco_Houses");
    const mbStucco = grp.addPrimitive(matStucco, "escuela_tapatia_monoliths");
    const mbTile = grp.addPrimitive(matCantera, "tapatia_terracotta_tile_eaves");
    const mbGlow = grp.addPrimitive(matGlow, "tapatia_recessed_windows");

    const tapatiaSites = [
      { x: -13.6, z: 58.0, col: colTerracotta },
      { x: -13.6, z: -2.0, col: colRose },
      { x: 13.6, z: -38.0, col: colTerracotta },
      { x: 13.6, z: 36.0, col: colRose },
    ];
    for (const h of tapatiaSites) {
      const sign = h.x < 0 ? 1 : -1;
      mbStucco.addBox(h.x, 4.6, h.z, 6.0, 8.6, 14.5, h.col, { groundY: 0.32, aoStrength: 0.28 });
      // Sculptural offset Barragán parapet light-tower volume
      mbStucco.addBox(h.x, 9.8, h.z + 2.8, 5.2, 2.4, 6.4, shadeColor(h.col, 1.06), { groundY: 8.5 });
      // Authentic Guadalajara pitched terracotta barrel-tile eave roof using addPitchedTileRoof!
      mbTile.addPitchedTileRoof(h.x, 8.85, h.z - 2.6, 6.2, 1.45, 7.6, colTerracotta, {
        singleSlope: true,
        yaw: sign > 0 ? 0 : Math.PI,
        maxCourses: 16,
        groundY: 8.5,
      });
      // Deep square recessed shadow-box clerestory windows
      for (const wz of [-4.0, 0.0, 4.0]) {
        mbGlow.addBox(h.x + sign * 3.04, 6.0, h.z + wz, 0.14, 1.95, 1.95, shadeColor(colAmber, 0.65), { groundY: 4.5 });
        mbStucco.addBox(h.x + sign * 3.22, 7.12, h.z + wz, 0.45, 0.24, 2.45, h.col, { groundY: 4.5 });
        mbStucco.addBox(h.x + sign * 3.22, 4.88, h.z + wz, 0.45, 0.24, 2.45, h.col, { groundY: 4.5 });
      }
    }

    childNodes.push(scene.addNode({ name: "Escuela_Tapatia_Stucco_Houses", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Wrought_Iron_Perimeter_Fences (Deep Porfirian garden fences & stone piers!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Wrought_Iron_Perimeter_Fences");
    const mbStone = grp.addPrimitive(matCantera, "fence_stone_dwarf_walls");
    const mbIron = grp.addPrimitive(matIron, "porfirian_wrought_iron_pickets");

    // Continuous carved low stone dwarf walls & wrought-iron spearhead fences lining both sides of Calle Libertad
    for (const sx of [-1, 1]) {
      const fx = sx * 10.1;
      for (let seg = -78; seg < 78; seg += 12) {
        // Leave narrow pedestrian gate openings every 24 m
        const midZ = seg + 6.0;
        mbStone.addBox(fx, 0.68, midZ, 0.48, 0.72, 10.2, colCantera, { groundY: 0.32 });
        mbStone.addBox(fx, 1.28, seg, 0.82, 1.95, 0.82, colIvory, { groundY: 0.32 });
        mbStone.addSphere(fx, 2.48, seg, 0.24, 0.28, 0.24, 6, 8, colIvory, { groundY: 2.0 });
        // Top & bottom iron rails + vertical pickets
        mbIron.addTube([[fx, 2.15, seg + 0.5], [fx, 2.15, seg + 11.5]], 0.036, 5, colDark, { groundY: 1.0 });
        mbIron.addTube([[fx, 1.18, seg + 0.5], [fx, 1.18, seg + 11.5]], 0.032, 5, colDark, { groundY: 1.0 });
        for (let p = 1; p <= 14; p++) {
          const pz = seg + 0.6 + (10.8 * p) / 15;
          mbIron.addCylinder(fx, 1.04, pz, 0.018, 0.018, 1.26, 5, colDark, { groundY: 1.0 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Wrought_Iron_Perimeter_Fences", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Bougainvillea_Trellis_Gates (Arched wrought-iron gates draped in bougainvillea!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Bougainvillea_Trellis_Gates");
    const mbIron = grp.addPrimitive(matIron, "trellis_gate_arches");
    const mbBloom = grp.addPrimitive(matBotanical, "bougainvillea_overhanging_blooms");

    const gateZs = [-66, -36, -6, 24, 54];
    for (const sx of [-1, 1]) {
      const gx = sx * 10.1;
      for (let i = 0; i < gateZs.length; i++) {
        const gz = gateZs[i];
        // Sculpted wrought-iron arched garden entry gate trellis
        mbIron.addArch(gx, 0.32, gz, 2.8, 3.65, 0.42, 0.16, 12, colDark, {
          yaw: Math.PI * 0.5,
          spandrel: false,
          groundY: 0.32,
        });
        // Cascading clusters of vibrant Colonia Americana bougainvillea blossoms & jade leaves over arch!
        for (let k = 0; k < 9; k++) {
          const a = (Math.PI * k) / 8;
          const by = 2.45 + 1.55 * Math.sin(a);
          const bz = gz - 1.45 * Math.cos(a);
          mbBloom.addSphere(gx, by, bz, 0.52, 0.44, 0.52, 6, 8, k % 3 === 0 ? colJade : colRose, { groundY: 2.0 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Bougainvillea_Trellis_Gates", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Laurel_And_Tabachin_Trees (Mature shaded Colonia Americana tree canopy!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Laurel_And_Tabachin_Trees");
    const mbTrees = grp.addPrimitive(matBotanical, "americana_avenue_trees");

    // 24 Mature shade trees (alternating lush green laurels & flaming orange tabachines) arching over Calle Libertad!
    const treeZs = [-76, -60, -44, -28, -12, 4, 20, 36, 52, 68];
    for (let i = 0; i < treeZs.length; i++) {
      const tz = treeZs[i];
      mbTrees.addTreeCluster(-7.2, 0.32, tz, 1, 0.0, 9.8 + (i % 3) * 0.85, colDark, i % 3 === 1 ? colTabachin : colJade, {
        seed: 800 + i * 31,
        planter: true,
        canopyLatSegs: 8,
        canopyLonSegs: 10,
      });
      mbTrees.addTreeCluster(7.2, 0.32, tz + 4.0, 1, 0.0, 9.6 + ((i + 1) % 3) * 0.85, colDark, i % 3 === 2 ? colTabachin : colJade, {
        seed: 900 + i * 37,
        planter: true,
        canopyLatSegs: 8,
        canopyLonSegs: 10,
      });
    }

    childNodes.push(scene.addNode({ name: "Laurel_And_Tabachin_Trees", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Vintage_Cast_Iron_Lamps (16 Porfirian fluted streetlamps & café bistro sets)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Vintage_Cast_Iron_Lamps");
    const mbIron = grp.addPrimitive(matIron, "vintage_porfirian_lamps");
    const mbGlow = grp.addPrimitive(matGlow, "vintage_warm_amber_globes");

    for (const sx of [-1, 1]) {
      const lx = sx * 6.95;
      for (let z = -76; z <= 76; z += 19) {
        mbIron.addLathe(lx, 0.32, z, [[0.22, 0.0], [0.22, 0.22], [0.14, 1.05], [0.075, 4.35], [0.18, 4.55]], 10, colDark, { groundY: 0.32 });
        mbGlow.addCylinder(lx, 4.88, z, 0.14, 0.20, 0.44, 6, colAmber, { groundY: 4.5, aoStrength: 0.04 });
        mbIron.addLathe(lx, 5.32, z, [[0.25, 0.0], [0.12, 0.14], [0.02, 0.30]], 6, colDark, { groundY: 5.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Vintage_Cast_Iron_Lamps", mesh: grp.index }));
  }

  scene.addNode({
    name: "AmericanaRow_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "C08",
      corridor: "Calle Libertad, Colonia Americana, Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "C08",
    title: "Colonia Americana Porfirian & Art-Deco Row (Calle Libertad)",
    category: "corridor",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "C08_colonia_americana_porfirian_artdeco_row.glb",
    builderScript: "build_C08.mjs",
    lat: 20.6721,
    lon: -103.3652,
    catedralOffsetM: [-1840.2, 0.0, 511.5],
    yawDeg: 90.0,
    dimensionsM: { widthX: 34.0, heightY: 17.0, depthZ: 170.0 },
    uiAccentHex: "#D8914E",
    parts: [
      "AmericanaRow_Root",
      "Terrazzo_Sidewalk_And_Street",
      "Porfirian_Chateau_Facade",
      "ArtDeco_Stepped_Corner_Block",
      "Escuela_Tapatia_Stucco_Houses",
      "Wrought_Iron_Perimeter_Fences",
      "Bougainvillea_Trellis_Gates",
      "Laurel_And_Tabachin_Trees",
      "Vintage_Cast_Iron_Lamps",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built C08_colonia_americana_porfirian_artdeco_row.glb:", JSON.stringify(stats));
}

buildColoniaAmericanaRow();
