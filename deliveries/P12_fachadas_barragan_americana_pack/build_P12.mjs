#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P12 — Pack Modular Fachadas Escuela Tapatía / Col. Americana
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Architectural fidelity (Luis Barragán / Escuela Tapatía & Colonia Americana Modular Trio):
 *   - Sidewalk_And_Stone_Plinth: Grounded 24 x 8 m volcanic basalt & cantera Colonia Americana
 *     sidewalk plinth (Y = 0.000 m) with stepped entrance stoops, tree grates & courtyard planters
 *   - Terracotta_Stucco_Module (West, X = -8.0 m): Monolithic sun-drenched Barragán terracotta
 *     stucco volume with dramatic recessed square clerestory shadow boxes, cantilevered rain
 *     spouts (gárgolas), roof terrace parapet & carved stone base plinth
 *   - Ochre_Courtyard_Module (Center, X = 0.0 m): Warm marigold-ochre Escuela Tapatía townhouse
 *     with double-height recessed loggia arch, sculpted vertical screen wall, rooftop light tower
 *     & stepped cantera cornice
 *   - Rose_Balcony_Module (East, X = +8.0 m): Iconic Barragán bougainvillea-rose monolithic facade
 *     paired with carved cantera Colonial-Americana window surrounds, projecting balcony deck &
 *     sculpted rooftop pergola screen
 *   - Timber_Shutters_And_Ironwork: Deeply recessed tropical hardwood louvered shutters, paneled
 *     timber entry doors, ornate wrought-iron Juliet balconies, courtyard agave/bougainvillea
 *     accents, & warm glowing architectural sconce lanterns across all 3 modular facades
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P12_fachadas_barragan_americana_pack.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildFachadasBarragan() {
  const scene = new GltfSceneBuilder("P12_Fachadas_Barragan_Americana_Pack");

  const matStucco = scene.addMaterial("Estuco_Barragan_Tapatio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.01,
    roughnessFactor: 0.88,
  });
  const matCantera = scene.addMaterial("Cantera_Zocalo_Americana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matWood = scene.addMaterial("Madera_Postigos_Tapatios", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matIron = scene.addMaterial("Herreria_Balcones_Americana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.42,
  });
  const matFoliage = scene.addMaterial("Bugambilia_Y_Jardin_Americana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
  });
  const matGlow = scene.addMaterial("Arbotantes_Y_Ventanas_Calidas", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.92, 0.56, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colTerracotta = hexToLinear("#E06D3E");
  const colOchre = hexToLinear("#E6B44C");
  const colRose = hexToLinear("#D46A7E");
  const colIvoryStone = hexToLinear("#F2E6D4");
  const colDarkWood = hexToLinear("#4A3C31");
  const colJade = hexToLinear("#2D6A4F");
  const colStoneMid = hexToLinear("#9A8B7A");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Sidewalk_And_Stone_Plinth (24 x 8 m grounded Colonia Americana sidewalk)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sidewalk_And_Stone_Plinth");
    const mbStone = grp.addPrimitive(matCantera, "sidewalk_slabs_and_plinths");
    const mbLeaf = grp.addPrimitive(matFoliage, "sidewalk_planters_foliage");

    // Full 24 x 8 m sidewalk & curb deck resting strictly at Y = 0.000 m
    mbStone.addBox(0, 0.11, 0, 23.8, 0.22, 7.8, colStoneMid, { groundY: 0.0, aoStrength: 0.28 });
    // Continuous carved cantera masonry dado plinth along building base (Z = -3.8..+1.5 m)
    mbStone.addBox(0, 0.62, -1.15, 23.6, 0.82, 5.2, colIvoryStone, { groundY: 0.22, aoStrength: 0.30 });
    // Stepped entry stoops for all 3 townhouses
    for (const mx of [-8.0, 0.0, 8.0]) {
      mbStone.addBox(mx, 0.32, 1.85, 2.4, 0.20, 0.85, colIvoryStone, { groundY: 0.22 });
      mbStone.addBox(mx, 0.48, 1.65, 2.2, 0.20, 0.55, shadeColor(colIvoryStone, 1.04), { groundY: 0.22 });
    }
    // 4 Sidewalk Colonia Americana planter boxes with sculpted jade agave rosettes & cascading bougainvillea
    for (const px of [-10.8, -4.0, 4.0, 10.8]) {
      mbStone.addBox(px, 0.42, 2.85, 1.55, 0.42, 1.35, colIvoryStone, { groundY: 0.22, aoStrength: 0.28 });
      mbLeaf.addSphere(px, 0.88, 2.85, 0.62, 0.48, 0.56, 8, 10, colJade, { groundY: 0.5 });
      mbLeaf.addSphere(px + 0.18, 1.08, 2.85, 0.38, 0.32, 0.38, 7, 9, colRose, { groundY: 0.5 });
      for (let lf = 0; lf < 6; lf++) {
        const a = (TAU * lf) / 6;
        mbLeaf.addTube([[px, 0.66, 2.85], [px + 0.55 * Math.cos(a), 1.15, 2.85 + 0.55 * Math.sin(a)]], 0.05, 5, colJade, { groundY: 0.5 });
      }
    }
    // Cascading bougainvillea vine climbing along the Ochre/Rose party wall up to the balcony!
    for (let v = 0; v < 14; v++) {
      const vy = 1.4 + v * 0.48;
      const vx = 4.0 + Math.sin(v * 0.8) * 0.45;
      mbLeaf.addSphere(vx, vy, 1.42, 0.34, 0.28, 0.26, 6, 8, v % 2 === 0 ? colRose : colJade, { groundY: 0.5 });
    }

    childNodes.push(scene.addNode({ name: "Sidewalk_And_Stone_Plinth", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Terracotta_Stucco_Module (West X = -8.0 m — Barragán monolithic stucco!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Terracotta_Stucco_Module");
    const mbStucco = grp.addPrimitive(matStucco, "terracotta_monolithic_mass");
    const mbStone = grp.addPrimitive(matCantera, "terracotta_cornice_gargoyles");

    const mx = -7.9;
    // Main monolithic Barragán terracotta facade mass (7.8 m wide, 8.6 m tall)
    mbStucco.addBox(mx, 4.95, -1.25, 7.8, 8.2, 4.8, colTerracotta, { groundY: 0.85, aoStrength: 0.28 });
    // Sculptural stepped rooftop parapet wall rising to Y = 10.35 m
    mbStucco.addBox(mx - 1.4, 9.65, -0.45, 4.6, 1.45, 3.2, shadeColor(colTerracotta, 1.04), { groundY: 8.5 });
    // Deep recessed square Barragán shadow-box window frames (creating dramatic architectural shadows!)
    for (const [wx, wy, ww, wh] of [[-1.8, 6.2, 2.1, 2.1], [1.8, 6.2, 2.1, 2.1], [-1.8, 2.7, 1.9, 2.2]]) {
      mbStucco.addBox(mx + wx, wy + wh * 0.5 + 0.14, 1.38, ww + 0.55, 0.28, 0.65, shadeColor(colTerracotta, 0.94), { groundY: 1.0 });
      mbStucco.addBox(mx + wx, wy - wh * 0.5 - 0.14, 1.38, ww + 0.55, 0.28, 0.65, shadeColor(colTerracotta, 0.94), { groundY: 1.0 });
      mbStucco.addBox(mx + wx - ww * 0.5 - 0.14, wy, 1.38, 0.28, wh + 0.28, 0.65, colTerracotta, { groundY: 1.0 });
      mbStucco.addBox(mx + wx + ww * 0.5 + 0.14, wy, 1.38, 0.28, wh + 0.28, 0.65, colTerracotta, { groundY: 1.0 });
    }
    // Traditional projecting carved stone rain-spout gargoyles (gárgolas) & cornice cap
    mbStone.addBox(mx, 9.15, 1.25, 7.85, 0.28, 0.52, colIvoryStone, { groundY: 8.5 });
    for (const gx of [-2.8, 0.0, 2.8]) {
      mbStone.addBox(mx + gx, 8.85, 1.62, 0.22, 0.18, 0.78, colIvoryStone, { groundY: 8.5 });
    }

    childNodes.push(scene.addNode({ name: "Terracotta_Stucco_Module", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Ochre_Courtyard_Module (Center X = 0.0 m — Escuela Tapatía arch loggia!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Ochre_Courtyard_Module");
    const mbStucco = grp.addPrimitive(matStucco, "ochre_courtyard_stucco");
    const mbStone = grp.addPrimitive(matCantera, "ochre_loggia_columns_cornice");

    // Warm sun-drenched ochre Escuela Tapatía facade volume + tall signature Barragán light tower (10.4 m!)
    mbStucco.addBox(0.0, 4.95, -1.35, 7.8, 8.2, 4.6, colOchre, { groundY: 0.85, aoStrength: 0.28 });
    mbStucco.addBox(2.45, 7.4, -0.35, 2.65, 5.9, 2.8, shadeColor(colOchre, 1.05), { groundY: 4.0 });

    // Double-height recessed semicircular Escuela Tapatía loggia arch on lower-left bay
    const archPts = [];
    for (let i = 0; i <= 12; i++) {
      const a = (Math.PI * i) / 12;
      archPts.push([-1.55 - 1.65 * Math.cos(a), 3.65 + 1.65 * Math.sin(a), 1.12]);
    }
    mbStone.addTube(archPts, 0.26, 8, colIvoryStone, { groundY: 3.0 });
    // Twin fluted cantera colonnettes framing upper courtyard loggia balcony
    for (const cx of [-2.85, -1.55, -0.25]) {
      mbStone.addCylinder(cx, 5.35, 1.18, 0.17, 0.15, 2.75, 16, colIvoryStone, { flutes: 8, fluteDepth: 0.06, groundY: 5.0 });
    }
    mbStone.addBox(-1.55, 8.25, 1.22, 3.4, 0.34, 0.56, colIvoryStone, { groundY: 7.5 });
    // Stepped Colonia Americana carved cantera cornice & vertical stone pilaster fins
    mbStone.addBox(0.0, 9.15, 1.15, 7.85, 0.34, 0.62, colIvoryStone, { groundY: 8.5 });
    for (let d = -6; d <= 6; d++) {
      mbStone.addBox(d * 0.58, 8.90, 1.24, 0.20, 0.22, 0.26, colIvoryStone, { groundY: 8.5 });
    }

    childNodes.push(scene.addNode({ name: "Ochre_Courtyard_Module", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Rose_Balcony_Module (East X = +7.9 m — Iconic Barragán Rosa Mexicano!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rose_Balcony_Module");
    const mbStucco = grp.addPrimitive(matStucco, "rose_stucco_facade");
    const mbStone = grp.addPrimitive(matCantera, "rose_balcony_stone_trim");

    const mx = 7.9;
    // Iconic Barragán bougainvillea-rose monolithic facade volume (Y = 0.85 -> 9.4 m)
    mbStucco.addBox(mx, 5.15, -1.25, 7.8, 8.6, 4.8, colRose, { groundY: 0.85, aoStrength: 0.28 });
    // Sculptural projecting upper monolithic cantilevered parapet fin (Y = 9.4 -> 10.45 m)
    mbStucco.addBox(mx + 1.5, 9.95, 0.0, 4.4, 1.05, 2.6, shadeColor(colRose, 0.94), { groundY: 9.0 });

    // Projecting carved cantera Colonia Americana second-story balcony slab + 4 scrolled stone corbels!
    mbStone.addBox(mx, 5.15, 1.68, 6.2, 0.28, 1.15, colIvoryStone, { groundY: 4.5, aoStrength: 0.26 });
    for (const cx of [-2.4, -0.8, 0.8, 2.4]) {
      mbStone.addBox(mx + cx, 4.78, 1.55, 0.24, 0.56, 0.85, colIvoryStone, { groundY: 4.2 });
    }
    // Molded cantera neoclassical window pediments framing the 2 tall French balcony doors
    for (const wx of [-1.75, 1.75]) {
      mbStone.addBox(mx + wx, 8.38, 1.28, 2.05, 0.26, 0.42, colIvoryStone, { groundY: 7.5 });
      mbStone.addBox(mx + wx - 0.92, 6.82, 1.24, 0.22, 2.95, 0.30, colIvoryStone, { groundY: 5.0 });
      mbStone.addBox(mx + wx + 0.92, 6.82, 1.24, 0.22, 2.95, 0.30, colIvoryStone, { groundY: 5.0 });
    }
    // Lower arched stone doorway molding
    mbStone.addBox(mx, 3.92, 1.28, 2.45, 0.26, 0.42, colIvoryStone, { groundY: 3.0 });

    childNodes.push(scene.addNode({ name: "Rose_Balcony_Module", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Timber_Shutters_And_Ironwork (Louvered shutters, doors, Juliet balconies & sconces!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Timber_Shutters_And_Ironwork");
    const mbWood = grp.addPrimitive(matWood, "louvered_timber_shutters_doors");
    const mbIron = grp.addPrimitive(matIron, "wrought_iron_balconies_grilles");
    const mbGlow = grp.addPrimitive(matGlow, "warm_windows_and_sconces");

    // Helper: detailed louvered hardwood shutter pair + warm backlit window pane
    const addLouveredWindow = (wx, wy, wz, w, h) => {
      mbGlow.addBox(wx, wy, wz, w * 0.92, h * 0.92, 0.08, shadeColor(colAmber, 0.72), { groundY: wy - 1.0, aoStrength: 0.08 });
      mbWood.addBox(wx, wy, wz + 0.06, 0.08, h, 0.08, colDarkWood, { groundY: wy - 1.0 });
      mbWood.addBox(wx, wy, wz + 0.06, w, 0.08, 0.08, colDarkWood, { groundY: wy - 1.0 });
      // Twin open flanking louvered hardwood shutters with horizontal timber slats!
      for (const side of [-1, 1]) {
        const sx = wx + side * (w * 0.5 + 0.34);
        mbWood.addBox(sx, wy, wz + 0.14, 0.56, h, 0.06, colDarkWood, { groundY: wy - 1.0 });
        for (let sl = -3; sl <= 3; sl++) {
          mbWood.addBox(sx, wy + sl * (h * 0.115), wz + 0.18, 0.44, 0.05, 0.04, shadeColor(colDarkWood, 1.18), { groundY: wy - 1.0 });
        }
      }
    };

    // Place louvered windows across all 3 modular townhouses
    addLouveredWindow(-9.7, 6.2, 1.18, 1.75, 1.85);
    addLouveredWindow(-6.1, 6.2, 1.18, 1.75, 1.85);
    addLouveredWindow(-9.7, 2.7, 1.18, 1.65, 1.95);
    addLouveredWindow(2.45, 6.5, 1.04, 1.55, 2.15);
    addLouveredWindow(6.15, 6.75, 1.18, 1.55, 2.65);
    addLouveredWindow(9.65, 6.75, 1.18, 1.55, 2.65);

    // 3 Grand carved hardwood panelled entry doors with brass knockers & warm colonial sconces
    for (const [dx, dz] of [[-6.1, 1.18], [-1.55, 0.98], [7.9, 1.18]]) {
      mbWood.addBox(dx, 2.25, dz, 1.72, 3.05, 0.14, colDarkWood, { groundY: 0.6 });
      for (const px of [-0.42, 0.42]) {
        mbWood.addBox(dx + px, 2.75, dz + 0.08, 0.62, 0.95, 0.04, shadeColor(colDarkWood, 1.22), { groundY: 0.6 });
        mbWood.addBox(dx + px, 1.55, dz + 0.08, 0.62, 0.95, 0.04, shadeColor(colDarkWood, 1.22), { groundY: 0.6 });
      }
      // Flanking colonial wrought-iron wall sconces with warm amber globes
      for (const side of [-1.25, 1.25]) {
        mbIron.addBox(dx + side, 3.15, dz + 0.16, 0.14, 0.24, 0.22, colDarkWood, { groundY: 2.0 });
        mbGlow.addSphere(dx + side, 3.08, dz + 0.24, 0.10, 0.14, 0.10, 6, 8, colAmber, { groundY: 2.0, aoStrength: 0.04 });
      }
    }

    // Ornate wrought-iron Juliet balcony railings with floral scroll rings & spearhead finials!
    const addIronRailing = (x0, x1, y0, zFront, zBack) => {
      mbIron.addTube([[x0, y0 + 1.02, zBack], [x0, y0 + 1.02, zFront], [x1, y0 + 1.02, zFront], [x1, y0 + 1.02, zBack]], 0.036, 7, colDarkWood, {
        groundY: y0,
      });
      mbIron.addTube([[x0, y0 + 0.18, zFront], [x1, y0 + 0.18, zFront]], 0.030, 6, colDarkWood, { groundY: y0 });
      const count = Math.max(8, Math.round((x1 - x0) / 0.18));
      for (let i = 0; i <= count; i++) {
        const px = x0 + ((x1 - x0) * i) / count;
        mbIron.addCylinder(px, y0, zFront, 0.016, 0.016, 1.04, 6, colDarkWood, { groundY: y0 });
        if (i < count && i % 2 === 0) {
          const rx = px + (x1 - x0) / (count * 2);
          const ringPts = [];
          for (let s = 0; s <= 10; s++) {
            const a = (TAU * s) / 10;
            ringPts.push([rx + 0.075 * Math.cos(a), y0 + 0.86 + 0.075 * Math.sin(a), zFront]);
          }
          mbIron.addTube(ringPts, 0.012, 5, colDarkWood, { groundY: y0 });
        }
      }
    };
    addIronRailing(4.90, 10.90, 5.29, 2.20, 1.20);
    addIronRailing(-2.85, -0.25, 5.35, 1.26, 0.95);
    addIronRailing(-10.55, -8.85, 1.72, 1.56, 1.24);
    // Decorative wrought-iron colonial streetlamp post at SW sidewalk edge (X = -11.2, Z = +3.1)
    mbIron.addLathe(-11.2, 0.22, 3.1, [[0.18, 0.0], [0.18, 0.18], [0.11, 0.85], [0.06, 3.85], [0.14, 4.05]], 10, colDarkWood, { groundY: 0.22 });
    mbGlow.addCylinder(-11.2, 4.27, 3.1, 0.12, 0.18, 0.42, 6, colAmber, { groundY: 4.0, aoStrength: 0.04 });
    // Sculptural timber rooftop pergola beams & colonial terracotta eave tiles
    for (let b = 0; b < 11; b++) {
      mbWood.addBox(4.8 + b * 0.42, 9.85, -0.8, 0.14, 0.20, 3.8, colDarkWood, { groundY: 9.0 });
    }
    for (let t = 0; t < 16; t++) {
      mbWood.addTube([[-3.6 + t * 0.48, 9.38, 0.65], [-3.6 + t * 0.48, 9.12, 1.48]], 0.10, 8, colTerracotta, { groundY: 8.5 });
    }

    childNodes.push(scene.addNode({ name: "Timber_Shutters_And_Ironwork", mesh: grp.index }));
  }

  scene.addNode({
    name: "BarraganPack_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P12",
      style: "Escuela Tapatía / Luis Barragán & Colonia Americana",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P12",
    title: "Pack Modular Fachadas Escuela Tapatía / Col. Americana",
    category: "prop_pbr",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "P12_fachadas_barragan_americana_pack.glb",
    builderScript: "build_P12.mjs",
    lat: 20.6725,
    lon: -103.3645,
    catedralOffsetM: [-1767.4, 0.0, 467.2],
    yawDeg: 0.0,
    dimensionsM: { widthX: 24.0, heightY: 10.5, depthZ: 8.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "BarraganPack_Root",
      "Sidewalk_And_Stone_Plinth",
      "Terracotta_Stucco_Module",
      "Ochre_Courtyard_Module",
      "Rose_Balcony_Module",
      "Timber_Shutters_And_Ironwork",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P12_fachadas_barragan_americana_pack.glb:", JSON.stringify(stats));
}

buildFachadasBarragan();
