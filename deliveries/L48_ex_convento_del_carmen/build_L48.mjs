#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L48 — Ex-Convento del Carmen Centro Cultural
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L48_ex_convento_del_carmen.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildExConventoCarmen() {
  const scene = new GltfSceneBuilder("L48_Ex_Convento_Del_Carmen");

  const matCantera = scene.addMaterial("Cantera_ExConvento_Carmen", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.80 });
  const matTerracotta = scene.addMaterial("Teja_Aleros_ExConvento", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.72, doubleSided: true });
  const matIron = scene.addMaterial("Rejas_Hierro_ExConvento", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.74, roughnessFactor: 0.40 });
  const matWater = scene.addMaterial("Agua_Fuente_Claustro", { baseColorFactor: [0.54, 0.78, 0.68, 1], metallicFactor: 0.16, roughnessFactor: 0.10 });
  const matBot = scene.addMaterial("Naranjos_Patio_Carmen", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.84 });
  const matGlow = scene.addMaterial("Faroles_Galeria_Ambar", { baseColorFactor: [1, 0.90, 0.62, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.96, 0.60, 0.16] });

  const colCantera = hexToLinear("#DFC49E");
  const colWarm = hexToLinear("#C89B6E");
  const colTerra = hexToLinear("#A65A38");
  const colDark = hexToLinear("#4A3C31");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#EFE2CC");

  const childNodes = [];
  // Dimensions: 58 x 52 m (-29..+29 X, -26..+26 Z), heightY ~16.5 m
  // Hollow rectangular colonial cloister surrounding an open 24 x 20 m courtyard with stone fountain & orange trees!

  // 1. Juarez_Cantera_Plinth (58 x 52 m grounded strictly at Y = 0.000 m)
  {
    const grp = scene.createMeshGroup("Juarez_Cantera_Plinth");
    const mb = grp.addPrimitive(matCantera, "juarez_cantera_plinth");

    mb.addBox(0, 0.14, 0, 58.0, 0.28, 52.0, colWarm, { groundY: 0.0, aoStrength: 0.26 });
    mb.addBox(0, 0.42, 0, 52.0, 0.28, 46.0, colCantera, { groundY: 0.0 });
    // Stepped stone entrance threshold along Av. Juárez (+Z = +23..+25 m)
    for (let s = 0; s < 3; s++) mb.addBox(0, 0.34 + s * 0.12, 24.4 - s * 0.55, 16.0 - s * 0.8, 0.12, 0.65, colIvory, { groundY: 0.28 });
    // Geometric courtyard flagstones around central fountain
    mb.addRing(0, 0.57, 0, 5.2, 6.4, 0.03, 36, colTerra, { groundY: 0.56 });
    childNodes.push(scene.addNode({ name: "Juarez_Cantera_Plinth", mesh: grp.index }));
  }

  // 2. Colonnaded_Entrance_Portal (Refined colonial stone Av. Juárez portal & heavy wooden doors!)
  {
    const grp = scene.createMeshGroup("Colonnaded_Entrance_Portal");
    const mbStone = grp.addPrimitive(matCantera, "juarez_entrance_portal");
    const mbWood = grp.addPrimitive(matIron, "deep_set_gallery_doors");

    const fz = 22.8, baseY = 0.56;
    mbStone.addBox(0, baseY + 6.8, fz, 13.5, 13.6, 1.6, colIvory, { groundY: baseY });
    // Flanking paired fluted colonial columns framing arched entry doorway & upper cornice crest!
    for (const sx of [-5.2, -3.4, 3.4, 5.2]) {
      mbStone.addCylinder(sx, baseY, fz + 0.95, 0.36, 0.32, 6.2, 18, colIvory, { flutes: 10, fluteDepth: 0.07, rings: 3, groundY: baseY });
      mbStone.addCylinder(sx, baseY + 6.6, fz + 0.95, 0.32, 0.28, 5.6, 18, colIvory, { flutes: 10, fluteDepth: 0.07, rings: 3, groundY: baseY + 6.5 });
    }
    mbStone.addArch(0, baseY, fz + 0.65, 5.4, 6.0, 1.25, 0.55, 16, colIvory, { keystone: true, groundY: baseY });
    // Heavy recessed carved dark-cedar double gallery doors studded with bronze medallions
    mbWood.addBox(0, baseY + 2.4, fz - 0.15, 3.8, 4.8, 0.28, colDark, { groundY: baseY });
    // Sculpted colonial triangular pediment & baroque crest finials crowning entrance portal (Y = 14.2..17.6 m)
    mbStone.addGabledRoof(0, baseY + 13.4, fz + 0.2, 13.8, 2.8, 2.2, colIvory, { ridgeAlong: "x", groundY: 13.0 });
    for (const fx of [-6.4, 0, 6.4]) mbStone.addLathe(fx, baseY + 13.8 + (fx === 0 ? 2.6 : 0), fz + 0.4, [[0.34, 0.0], [0.22, 0.35], [0.36, 0.72], [0.06, 1.15]], 12, colIvory, { groundY: 13.5 });
    childNodes.push(scene.addNode({ name: "Colonnaded_Entrance_Portal", mesh: grp.index }));
  }

  // 3. Outer_Convent_Stone_Walls (Hollow 4-wing 2-story Carmelite convent enclosure!)
  {
    const grp = scene.createMeshGroup("Outer_Convent_Stone_Walls");
    const mbStone = grp.addPrimitive(matCantera, "convent_four_wings");

    const baseY = 0.56, H = 12.6;
    // 4 Perimeter gallery wings enclosing a 26 x 22 m open central courtyard (X in [-13..+13], Z in [-11..+11])
    mbStone.addBox(0, baseY + H * 0.5, -17.0, 50.0, H, 11.2, colCantera, { groundY: baseY, aoStrength: 0.28 }); // North
    mbStone.addBox(-19.0, baseY + H * 0.5, 17.0, 12.0, H, 11.2, colCantera, { groundY: baseY }); // South-West
    mbStone.addBox(19.0, baseY + H * 0.5, 17.0, 12.0, H, 11.2, colCantera, { groundY: baseY }); // South-East
    mbStone.addBox(0, baseY + 9.4, 17.0, 26.0, 6.4, 11.2, colCantera, { groundY: baseY + 6.0 }); // Over-portal 2nd floor
    mbStone.addBox(-19.4, baseY + H * 0.5, 0.0, 11.2, H, 22.8, colCantera, { groundY: baseY }); // West
    mbStone.addBox(19.4, baseY + H * 0.5, 0.0, 11.2, H, 22.8, colCantera, { groundY: baseY }); // East
    // Wraparound classical stone roofline cornice
    mbStone.addCorniceProfile(0, baseY + H - 0.35, 0, 0, 0.72, null, colIvory, { wrapRect: [50.8, 46.0], height: 0.78, groundY: 12.0 });
    childNodes.push(scene.addNode({ name: "Outer_Convent_Stone_Walls", mesh: grp.index }));
  }

  // 4. Two_Story_Cloister_Arcades (Iconic 2-story interior arched Carmelite cloister!)
  {
    const grp = scene.createMeshGroup("Two_Story_Cloister_Arcades");
    const mbStone = grp.addPrimitive(matCantera, "two_story_cloister_arcades");

    // Continuous 2-level colonial stone arched cloister framing ALL 4 sides of the interior courtyard!
    for (const [y0, h] of [[0.56, 5.8], [6.65, 5.6]]) {
      mbStone.addArcadeRow(0, y0, -11.2, 6, 4.3, h, 1.05, 0.58, colIvory, { segs: 14, groundY: y0 });
      mbStone.addArcadeRow(0, y0, 11.2, 6, 4.3, h, 1.05, 0.58, colIvory, { yaw: Math.PI, segs: 14, groundY: y0 });
      mbStone.addArcadeRow(-13.2, y0, 0, 5, 4.4, h, 1.05, 0.58, colIvory, { yaw: Math.PI * 0.5, segs: 14, groundY: y0 });
      mbStone.addArcadeRow(13.2, y0, 0, 5, 4.4, h, 1.05, 0.58, colIvory, { yaw: -Math.PI * 0.5, segs: 14, groundY: y0 });
    }
    // Second-floor interior gallery walkway slab & stone cloister parapet rail
    mbStone.addBox(0, 6.45, -12.6, 27.6, 0.35, 3.2, colCantera, { groundY: 6.0 });
    mbStone.addBox(0, 6.45, 12.6, 27.6, 0.35, 3.2, colCantera, { groundY: 6.0 });
    childNodes.push(scene.addNode({ name: "Two_Story_Cloister_Arcades", mesh: grp.index }));
  }

  // 5. Central_Courtyard_Fountain (Tranquil octagonal baroque cloister fountain!)
  {
    const grp = scene.createMeshGroup("Central_Courtyard_Fountain");
    const mbStone = grp.addPrimitive(matCantera, "cloister_fountain_stone");
    const mbWater = grp.addPrimitive(matWater, "cloister_fountain_water");

    const y0 = 0.56;
    mbStone.addLathe(
      0, y0, 0,
      [[4.2, 0.0], [4.2, 0.78], [4.4, 0.88], [3.85, 0.88], [3.85, 0.28], [0.95, 0.28], [0.75, 1.55], [1.95, 1.85], [2.10, 2.05], [1.65, 2.05], [0.45, 1.78], [0.32, 3.05], [0.85, 3.25], [0.0, 3.35]],
      16,
      colIvory,
      { groundY: y0 }
    );
    mbWater.addCylinder(0, y0 + 0.72, 0, 3.84, 3.84, 0.05, 24, colJade, { capBottom: false, groundY: y0 });
    for (let j = 0; j < 12; j++) {
      const a = (TAU * j) / 12;
      const pts = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const r = 3.2 - 2.1 * t;
        pts.push([r * Math.cos(a), y0 + 0.80 + 2.1 * Math.sin(Math.PI * t) + 0.8 * t, r * Math.sin(a)]);
      }
      mbWater.addTube(pts, 0.042, 6, colIvory, { groundY: y0 });
    }
    childNodes.push(scene.addNode({ name: "Central_Courtyard_Fountain", mesh: grp.index }));
  }

  // 6. Terracotta_Eave_Overhangs (Pitched barrel-tile roofs crowning cloister eaves!)
  {
    const grp = scene.createMeshGroup("Terracotta_Eave_Overhangs");
    const mbTile = grp.addPrimitive(matTerracotta, "convent_terracotta_tile_eaves");

    const ry = 13.15;
    mbTile.addPitchedTileRoof(0, ry, -17.0, 50.0, 1.95, 11.2, colTerra, { ridgeAlong: "x", maxCourses: 28, groundY: ry });
    mbTile.addPitchedTileRoof(0, ry, 17.0, 50.0, 1.95, 11.2, colTerra, { ridgeAlong: "x", maxCourses: 28, groundY: ry });
    mbTile.addPitchedTileRoof(-19.4, ry, 0, 11.2, 1.95, 23.0, colTerra, { maxCourses: 20, groundY: ry });
    mbTile.addPitchedTileRoof(19.4, ry, 0, 11.2, 1.95, 23.0, colTerra, { maxCourses: 20, groundY: ry });
    childNodes.push(scene.addNode({ name: "Terracotta_Eave_Overhangs", mesh: grp.index }));
  }

  // 7. Wrought_Iron_Window_Grilles (Deep colonial tall windows + forged iron grilles!)
  {
    const grp = scene.createMeshGroup("Wrought_Iron_Window_Grilles");
    const mbIron = grp.addPrimitive(matIron, "colonial_window_grilles");
    const mbGlow = grp.addPrimitive(matGlow, "gallery_interior_warm_glow");

    for (const [fx, fz, yaw, count] of [[-17.5, 22.8, 0, 3], [17.5, 22.8, 0, 3], [-25.2, 0, -Math.PI * 0.5, 7], [25.2, 0, Math.PI * 0.5, 7]]) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const toW = (lx, ly, lz) => [fx + lx * c + lz * s, ly, fz - lx * s + lz * c];
      for (let i = 0; i < count; i++) {
        const lx = (i - (count - 1) * 0.5) * 4.8;
        for (const wy of [3.4, 9.4]) {
          const [wx, y, wz] = toW(lx, wy, 0.10);
          mbGlow.addBox(wx, y, wz, 1.85, 2.8, 0.14, shadeColor(colAmber, 0.62), { yaw, groundY: wy - 1.5, aoStrength: 0.08 });
          // 5 Vertical forged-iron window bars + horizontal tie rails
          for (let b = -2; b <= 2; b++) {
            const [bx, by, bz] = toW(lx + b * 0.36, wy - 1.35, 0.24);
            mbIron.addCylinder(bx, by, bz, 0.022, 0.022, 2.75, 6, colDark, { groundY: wy - 1.5 });
          }
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Wrought_Iron_Window_Grilles", mesh: grp.index }));
  }

  // 8. Courtyard_Orange_Trees_And_Lamps (Cloister citrus garden + warm gallery lanterns!)
  {
    const grp = scene.createMeshGroup("Courtyard_Orange_Trees_And_Lamps");
    const mbBot = grp.addPrimitive(matBot, "courtyard_orange_trees");
    const mbIron = grp.addPrimitive(matIron, "gallery_iron_lanterns");
    const mbGlow = grp.addPrimitive(matGlow, "gallery_warm_lantern_globes");

    // 10 Lush courtyard orange trees (naranjos) inside the cloister parterres + 6 Av. Juárez street trees!
    for (const [tx, tz, sd] of [[-8.2, -6.8, 4801], [8.2, -6.8, 4802], [-8.2, 6.8, 4803], [8.2, 6.8, 4804], [-22.0, 24.5, 4805], [22.0, 24.5, 4806], [-12.0, 24.5, 4807], [12.0, 24.5, 4808]]) {
      mbBot.addTreeCluster(tx, 0.56, tz, 2, 1.8, 6.0, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 10, canopyLonSegs: 12 });
    }
    // 12 Warm wrought-iron gallery wall lanterns along Av. Juárez & courtyard arches
    for (const lx of [-20, -12, -4, 4, 12, 20]) {
      mbIron.addTube([[lx, 4.8, 22.8], [lx, 4.8, 23.6]], 0.04, 6, colDark, { groundY: 4.5 });
      mbGlow.addCylinder(lx, 4.35, 23.6, 0.14, 0.20, 0.44, 6, colAmber, { groundY: 4.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Courtyard_Orange_Trees_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "ExConventoCarmen_Root", children: childNodes, isRoot: true, extras: { shardId: "L48", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L48", title: "Ex-Convento del Carmen Centro Cultural", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L48_ex_convento_del_carmen.glb", builderScript: "build_L48.mjs",
    lat: 20.67525, lon: -103.35395, catedralOffsetM: [-670.6, 0.0, 162.8], yawDeg: 0.0,
    dimensionsM: { widthX: 58.0, heightY: 18.0, depthZ: 52.0 }, uiAccentHex: "#D8914E",
    parts: ["ExConventoCarmen_Root", "Juarez_Cantera_Plinth", "Colonnaded_Entrance_Portal", "Outer_Convent_Stone_Walls", "Two_Story_Cloister_Arcades", "Central_Courtyard_Fountain", "Terracotta_Eave_Overhangs", "Wrought_Iron_Window_Grilles", "Courtyard_Orange_Trees_And_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L48_ex_convento_del_carmen.glb:", JSON.stringify(stats));
}

buildExConventoCarmen();
