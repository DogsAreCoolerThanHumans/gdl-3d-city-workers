#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I60 — Gimnasio y Dojo Urbano Real Vallarta Interior
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I60_gimnasio_y_dojo_urbano_real_vallarta_interior.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildGimnasioDojoRealVallarta() {
  const scene = new GltfSceneBuilder("I60_Gimnasio_Dojo_Urbano_Real_Vallarta");

  const matFloor = scene.addMaterial("Tatami_Y_Caucho_Dojo_I60", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.82 });
  const matWall = scene.addMaterial("Muros_Madera_Concreto_I60", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.74 });
  const matSteel = scene.addMaterial("Jaulas_Mancuernas_Acero_I60", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.28 });
  const matBag = scene.addMaterial("Costales_Cuero_Ring_I60", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.08, roughnessFactor: 0.56 });
  const matGlow = scene.addMaterial("Iluminacion_Gym_Ambar_I60", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colCream = hexToLinear("#E8DEC8");
  const colSand = hexToLinear("#D6C5AA");
  const colTerra = hexToLinear("#B86B43");
  const colWhite = hexToLinear("#F2EFE9");
  const colDark = hexToLinear("#4A4845");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colMatDark = hexToLinear("#2C2927");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m (-22..+22 X, 0..13.8 Y, -19..+19 Z) — Walkable urban gym & martial arts dojo in Real Vallarta!

  // 1. Walkable_Floor_Slab_Y0 (Rubberized gym floor + emerald/sand tatami martial-arts mat zone + turf sprint lane!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mb = grp.addPrimitive(matFloor, "gym_rubber_tatami_turf");
    mb.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colMatDark, { groundY: 0.0 });
    // Central emerald indoor turf sprint sled lane (X in [-2.6..+2.6])
    mb.addBox(0, 0.252, 0, 5.2, 0.024, 34.0, colJade, { groundY: 0.24 });
    // Interlocking tatami martial-arts dojo zone on East half (X in [+4..+18], Z in [-13..+13])
    for (let ix = 0; ix < 7; ix++) {
      for (let iz = -6; iz <= 6; iz++) {
        mb.addBox(5.2 + ix * 1.95, 0.26, iz * 1.95, 1.90, 0.036, 1.90, (ix + Math.abs(iz)) % 2 === 0 ? colSand : colCream, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Architectural concrete & cedar-slat gym walls + unobstructed 7m portals!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbWall = grp.addPrimitive(matWall, "dojo_walls_and_cedar_slats");
    for (const sx of [-21.6, 21.6]) {
      mbWall.addBox(sx, 6.8, 0, 0.8, 13.2, 37.6, colDark, { groundY: 0.24 });
      for (let z = -15; z <= 15; z += 1.2) mbWall.addBox(sx - (sx > 0 ? 0.48 : -0.48), 4.2, z, 0.16, 7.6, 0.26, colTerra, { groundY: 0.4 });
    }
    for (const sz of [-18.6, 18.6]) {
      for (const sx of [-13.0, 13.0]) mbWall.addBox(sx, 6.8, sz, 17.2, 13.2, 0.8, colDark, { groundY: 0.24 });
      mbWall.addBox(0, 10.0, sz, 9.2, 6.8, 0.8, colDark, { groundY: 6.6 });
    }
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbSteel = grp.addPrimitive(matSteel, "gym_steel_columns_and_rig");
    for (const sx of [-14.2, 14.2]) {
      for (let z = -15; z <= 15; z += 7.5) mbSteel.addCylinder(sx, 0.24, z, 0.26, 0.24, 12.8, 18, colDark, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Elevated indoor cardio cycling & running mezzanine balcony + steel stairs!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbWall = grp.addPrimitive(matWall, "cardio_mezzanine_decks");
    const mbSteel = grp.addPrimitive(matSteel, "cardio_rails_and_stairs");

    for (const sx of [-17.8, 17.8]) {
      mbWall.addBox(sx, 5.6, 0, 7.2, 0.36, 36.4, colMatDark, { groundY: 5.4 });
      const rx = sx > 0 ? 14.3 : -14.3;
      mbSteel.addTube([[rx, 6.72, -18.0], [rx, 6.72, 18.0]], 0.045, 12, colOrange, { groundY: 6.5 });
      for (let z = -17; z <= 17; z += 1.7) mbSteel.addCylinder(rx, 5.78, z, 0.025, 0.025, 0.94, 8, colDark, { groundY: 5.7 });
    }
    for (let st = 0; st < 20; st++) {
      const u = st / 20;
      mbSteel.addBox(-12.2, 0.38 + u * 5.2, -14.5 + u * 9.5, 2.2, 0.16, 0.48, colDark, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Exposed industrial roof trusses + hanging punch-bag beam rails!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbSteel = grp.addPrimitive(matSteel, "gym_roof_trusses");
    const mbWall = grp.addPrimitive(matWall, "gym_roof_deck");

    mbWall.addBox(0, 13.5, 0, 43.6, 0.40, 37.6, colDark, { groundY: 13.0 });
    for (let z = -16; z <= 16; z += 4.0) {
      mbSteel.addTube([[-21.0, 11.4, z], [21.0, 11.4, z]], 0.12, 18, colDark, { groundY: 11.0 });
      mbSteel.addTube([[-21.0, 12.6, z], [21.0, 12.6, z]], 0.12, 18, colDark, { groundY: 12.0 });
      for (let x = -18; x <= 18; x += 2.0) {
        mbSteel.addTube([[x, 11.4, z], [x + 1.0, 12.6, z]], 0.05, 10, colOrange, { groundY: 11.4 });
        mbSteel.addTube([[x + 1.0, 11.4, z], [x + 2.0, 12.6, z]], 0.05, 10, colDark, { groundY: 11.4 });
      }
    }
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (Raised Octagonal Boxing/MMA Ring on Tatami, 6 Squat Power Racks with Barbells & Plates, 8 Hanging Heavy Leather Punching Bags, Kettlebells & 6 Indoor Cardio Bikes on Mezzanine!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbSteel = grp.addPrimitive(matSteel, "power_racks_barbells_bikes");
    const mbBag = grp.addPrimitive(matBag, "punching_bags_ring_benches");
    const mbWall = grp.addPrimitive(matWall, "ring_deck_and_plates");

    // 6a. Raised Boxing / Martial Arts Sparring Ring on East Tatami Zone (X = +10.5, Z = 0, 6.2 x 6.2 m)!
    mbWall.addBox(10.5, 0.66, 0, 6.4, 0.80, 6.4, colWhite, { groundY: 0.24 });
    for (const [cx, cz, col] of [[7.5, -3.0, colOrange], [13.5, -3.0, colJade], [13.5, 3.0, colOrange], [7.5, 3.0, colJade]]) {
      mbSteel.addCylinder(cx, 0.24, cz, 0.12, 0.12, 2.25, 14, col, { groundY: 0.24 });
    }
    for (const ry of [1.45, 1.85, 2.25]) {
      mbBag.addTube([[7.5, ry, -3.0], [13.5, ry, -3.0], [13.5, ry, 3.0], [7.5, ry, 3.0], [7.5, ry, -3.0]], 0.032, 10, ry === 1.85 ? colOrange : colWhite, { groundY: 1.4 });
    }

    // 6b. 12 Hanging Heavy Leather Boxing/Muay Thai Punching Bags + Speed-Bag Swivel Platforms!
    for (const sz of [-10.5, 10.5]) {
      for (let i = 0; i < 6; i++) {
        const bx = 5.2 + i * 2.2;
        mbSteel.addCylinder(bx, 2.75, sz, 0.025, 0.025, 2.8, 12, colWhite, { groundY: 2.7 });
        mbBag.addCylinder(bx, 1.15, sz, 0.24, 0.24, 1.55, 30, i % 2 === 0 ? colTerra : colMatDark, { groundY: 1.1 });
        mbBag.addSphere(bx, 1.15, sz, 0.24, 0.14, 0.24, 14, 24, i % 2 === 0 ? colTerra : colMatDark, { groundY: 1.0 });
      }
    }

    // 6c. 6 Heavy-Duty Power Squat Racks + Olympic Barbells + Multi-Plate Stacks + Full Dumbbell & Kettlebell Racks on West Zone!
    for (let i = 0; i < 6; i++) {
      const rz = -12.5 + i * 5.0, rx = -9.5;
      for (const [dx, dz] of [[-0.95, -0.75], [0.95, -0.75], [0.95, 0.75], [-0.95, 0.75]]) mbSteel.addBox(rx + dx, 1.52, rz + dz, 0.10, 2.55, 0.10, colDark, { groundY: 0.24 });
      mbSteel.addTube([[rx - 0.95, 2.65, rz - 0.75], [rx + 0.95, 2.65, rz - 0.75]], 0.028, 14, colOrange, { groundY: 2.6 });
      mbSteel.addTube([[rx - 1.25, 1.38, rz], [rx + 1.25, 1.38, rz]], 0.022, 16, colWhite, { groundY: 1.3 });
      for (const side of [-1.14, -1.04, -0.94, 0.94, 1.04, 1.14]) mbBag.addCylinder(rx + side, 1.38, rz, 0.22, 0.22, 0.055, 28, colOrange, { groundY: 1.1 });
      mbBag.addBox(rx + 3.2, 0.68, rz, 1.35, 0.14, 0.42, colMatDark, { groundY: 0.24 });
      for (const lx of [-0.5, 0.5]) mbSteel.addBox(rx + 3.2 + lx, 0.44, rz, 0.08, 0.40, 0.36, colDark, { groundY: 0.24 });
    }
    // Full 24-pair Hex Dumbbell & Cast-Iron Kettlebell Rack along West Wall (-19.2 X)!
    mbSteel.addBox(-19.2, 0.68, 0, 0.65, 0.88, 22.0, colDark, { groundY: 0.24 });
    for (let k = 0; k < 22; k++) {
      const kz = -10.5 + k * 1.0;
      mbBag.addSphere(-19.2, 1.28, kz, 0.14, 0.14, 0.14, 14, 20, k % 2 === 0 ? colOrange : colMatDark, { groundY: 1.1 });
      mbSteel.addRing(-19.2, 1.44, kz, 0.06, 0.09, 0.04, 16, colWhite, { groundY: 1.3 });
      // Pair of hex dumbbells on lower tier
      for (const dy of [-0.14, 0.14]) mbBag.addCylinder(-19.1, 0.82, kz + dy, 0.08, 0.08, 0.08, 16, colMatDark, { groundY: 0.7 });
    }

    // 6d. 20 Indoor Endurance Spin Bikes lined up along BOTH West & East Mezzanine Balconies!
    for (const bx of [-16.8, 16.8]) {
      for (let i = 0; i < 10; i++) {
        const bz = -13.5 + i * 3.0;
        mbSteel.addBox(bx, 5.84, bz, 1.15, 0.08, 0.48, colDark, { groundY: 5.78 });
        mbSteel.addCylinder(bx + 0.38, 6.24, bz, 0.26, 0.26, 0.08, 28, colOrange, { groundY: 5.8 });
        mbSteel.addTube([[bx - 0.35, 5.88, bz], [bx - 0.35, 6.72, bz]], 0.032, 14, colWhite, { groundY: 5.8 });
        mbSteel.addTube([[bx + 0.35, 5.88, bz], [bx + 0.35, 6.84, bz]], 0.032, 14, colWhite, { groundY: 5.8 });
        mbBag.addSphere(bx - 0.35, 6.78, bz, 0.14, 0.06, 0.10, 12, 16, colMatDark, { groundY: 6.7 });
      }
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGlow = grp.addPrimitive(matGlow, "gym_amber_coves_and_ring_lights");
    for (const lz of [-12, -4, 4, 12]) {
      for (const lx of [-15, -5, 5, 15]) mbGlow.addBox(lx, 11.2, lz, 6.2, 0.12, 0.26, colAmber, { groundY: 11.0, aoStrength: 0.04 });
    }
    for (const sx of [-14.2, 14.2]) mbGlow.addBox(sx, 5.42, 0, 0.22, 0.10, 35.8, colOrange, { groundY: 5.2, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I60_Root", children: childNodes, isRoot: true, extras: { shardId: "I60", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I60", title: "Gimnasio y Dojo Urbano Real Vallarta Interior", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I60_gimnasio_y_dojo_urbano_real_vallarta_interior.glb", builderScript: "build_I60.mjs",
    lat: 20.6762, lon: -103.4258, catedralOffsetM: [-8140.5, 0.0, 57.6], yawDeg: 14.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#2D6A4F",
    parts: ["I60_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I60_gimnasio_y_dojo_urbano_real_vallarta_interior.glb:", JSON.stringify(stats));
}

buildGimnasioDojoRealVallarta();
