#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I44 — Expo Guadalajara Salón Guadalajara Gran Nave
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I44_expo_guadalajara_salon_guadalajara_gran_nave.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildExpoGuadalajaraNave() {
  const scene = new GltfSceneBuilder("I44_Expo_Guadalajara_Salon_Guadalajara_Gran_Nave");

  const matFloor = scene.addMaterial("Piso_Feria_FIL_Expo_I44", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.62 });
  const matWall = scene.addMaterial("Muros_Acusticos_Expo_I44", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.78 });
  const matSteel = scene.addMaterial("Armadura_Nave_Expo_I44", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matStand = scene.addMaterial("Pabellones_FIL_Expo_I44", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.12, roughnessFactor: 0.44 });
  const matGlass = scene.addMaterial("Barandal_Cristal_Expo_I44", { baseColorFactor: [0.88, 0.90, 0.86, 0.40], metallicFactor: 0.20, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matGlow = scene.addMaterial("Luminarias_Y_Letreros_FIL_I44", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.12] });

  const colIvory = hexToLinear("#EDE6DA");
  const colSand = hexToLinear("#C7B8A1");
  const colTimber = hexToLinear("#8C6D4F");
  const colDark = hexToLinear("#383430");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colRed = hexToLinear("#B83B28");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m — Iconic Expo Guadalajara / FIL Gran Nave convention hall with space-frame roof trusses & bustling exhibition pavilions!

  // 1. Walkable_Floor_Slab_Y0 (Polished convention hall floor + crimson/jade expo carpet aisles!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mbFloor = grp.addPrimitive(matFloor, "expo_hall_floor_and_carpets");
    mbFloor.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colIvory, { groundY: 0.0 });
    mbFloor.addBox(0, 0.252, 0, 6.2, 0.024, 36.4, colRed, { groundY: 0.24 });
    mbFloor.addBox(0, 0.252, 0, 41.0, 0.024, 5.2, colJade, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Acoustic convention hall walls + twin 8m unobstructed main hall entry gates!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbWall = grp.addPrimitive(matWall, "expo_acoustic_walls");
    for (const sx of [-21.6, 21.6]) mbWall.addBox(sx, 6.8, 0, 0.8, 13.2, 37.6, colSand, { groundY: 0.24 });
    for (const sz of [-18.6, 18.6]) {
      for (const sx of [-13.5, 13.5]) mbWall.addBox(sx, 6.8, sz, 16.2, 13.2, 0.8, colSand, { groundY: 0.24 });
      mbWall.addBox(0, 10.2, sz, 11.0, 6.4, 0.8, colSand, { groundY: 7.0 });
    }
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbSteel = grp.addPrimitive(matSteel, "expo_hall_truss_columns");
    for (const sx of [-15.2, 15.2]) {
      for (let z = -15; z <= 15; z += 7.5) {
        mbSteel.addCylinder(sx, 0.24, z, 0.36, 0.32, 12.6, 20, colDark, { groundY: 0.24 });
        mbSteel.addRing(sx, 5.8, z, 0.34, 0.46, 0.26, 20, colGold, { groundY: 5.6 });
      }
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Elevated VIP Press & Conference Mezzanine Balcony + Glass Balustrades & Twin Stairs!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbWall = grp.addPrimitive(matWall, "expo_press_mezzanine");
    const mbGlass = grp.addPrimitive(matGlass, "expo_glass_balustrades");
    const mbSteel = grp.addPrimitive(matSteel, "expo_mezzanine_stairs");

    for (const sx of [-18.2, 18.2]) {
      mbWall.addBox(sx, 5.8, 0, 6.4, 0.38, 36.4, colIvory, { groundY: 5.6 });
      const rx = sx > 0 ? 15.1 : -15.1;
      mbGlass.addBox(rx, 6.6, 0, 0.08, 1.15, 36.0, [0.88, 0.90, 0.86, 0.42], { groundY: 6.0 });
      mbSteel.addTube([[rx, 7.2, -18.0], [rx, 7.2, 18.0]], 0.044, 12, colGold, { groundY: 7.0 });
    }
    for (const sx of [-12.6, 12.6]) {
      for (let st = 0; st < 20; st++) {
        const u = st / 20;
        mbSteel.addBox(sx, 0.38 + u * 5.4, 14.5 - u * 9.5, 2.2, 0.18, 0.48, colDark, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Monumental 44m clear-span Expo Guadalajara 3D tubular steel space-frame ceiling grid!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbSteel = grp.addPrimitive(matSteel, "expo_space_frame_roof_trusses");
    const mbWall = grp.addPrimitive(matWall, "expo_roof_acoustic_deck");

    mbWall.addBox(0, 13.6, 0, 43.6, 0.36, 37.6, colDark, { groundY: 13.2 });
    // Monumental 44m clear-span Expo Guadalajara 3D tetrahedral tubular steel space-frame roof grid!
    for (let z = -16; z <= 16; z += 3.2) {
      mbSteel.addTube([[-21.0, 11.2, z], [21.0, 11.2, z]], 0.11, 20, colIvory, { groundY: 11.0 });
      mbSteel.addTube([[-21.0, 12.8, z], [21.0, 12.8, z]], 0.11, 20, colDark, { groundY: 12.5 });
      for (let x = -18; x <= 18; x += 2.0) {
        mbSteel.addTube([[x, 11.2, z], [x + 1.0, 12.8, z]], 0.048, 14, colGold, { groundY: 11.2 });
        mbSteel.addTube([[x + 1.0, 11.2, z], [x + 2.0, 12.8, z]], 0.048, 14, colSand, { groundY: 11.2 });
      }
    }
    for (let x = -18; x <= 18; x += 4.5) {
      mbSteel.addTube([[x, 11.2, -17.5], [x, 11.2, 17.5]], 0.095, 18, colIvory, { groundY: 11.0 });
      for (let z = -16; z <= 16; z += 3.2) mbSteel.addSphere(x, 11.2, z, 0.16, 0.16, 0.16, 12, 16, colOrange, { groundY: 11.0 });
    }
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (4 Large FIL Guadalajara Book-Fair / Tech Exhibition Pavilions with Book Shelves, Demo Counters, Suspended Banners & Auditorium Stage!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbStand = grp.addPrimitive(matStand, "fil_exhibition_pavilions");
    const mbSteel = grp.addPrimitive(matSteel, "pavilion_truss_arches_and_stools");
    const mbGlow = grp.addPrimitive(matGlow, "pavilion_illuminated_headers");

    // 4 Corner Quadrant Exhibition Booth Pavilions leaving the wide cross-shaped main red/jade promenade completely open & walkable!
    const pavs = [
      { cx: -8.6, cz: -10.2, accent: colOrange },
      { cx: 8.6, cz: -10.2, accent: colJade },
      { cx: -8.6, cz: 10.2, accent: colGold },
      { cx: 8.6, cz: 10.2, accent: colRed },
    ];
    const bookCols = [colOrange, colJade, colGold, colRed, colIvory, colTimber];
    for (let p = 0; p < pavs.length; p++) {
      const pv = pavs[p];
      // Sculpted aluminum truss booth framing & glowing overhead hanging pavilion header fascia
      for (const [dx, dz] of [[-4.2, -4.4], [4.2, -4.4], [4.2, 4.4], [-4.2, 4.4]]) {
        mbSteel.addCylinder(pv.cx + dx, 0.24, pv.cz + dz, 0.12, 0.12, 4.6, 14, colIvory, { groundY: 0.24 });
      }
      mbStand.addBox(pv.cx, 4.85, pv.cz, 8.8, 0.65, 9.2, pv.accent, { groundY: 4.5 });
      mbGlow.addBox(pv.cx, 4.85, pv.cz + (pv.cz > 0 ? -4.64 : 4.64), 7.6, 0.42, 0.08, colAmber, { groundY: 4.5, aoStrength: 0.04 });
      // Central demo reception counter + 3 stocked FIL book/product display islands with colorful books & display kiosks!
      mbStand.addBox(pv.cx, 0.78, pv.cz, 3.2, 1.08, 1.6, colDark, { groundY: 0.24 });
      mbStand.addBox(pv.cx, 1.36, pv.cz, 3.4, 0.08, 1.75, colIvory, { groundY: 1.3 });
      for (let sh = -1; sh <= 1; sh++) {
        const sx = pv.cx + sh * 2.8, sz = pv.cz + (pv.cz > 0 ? 2.4 : -2.4);
        mbStand.addBox(sx, 1.25, sz, 2.2, 2.0, 0.65, colTimber, { groundY: 0.24 });
        for (let row = 0; row < 3; row++) {
          for (let b = 0; b < 8; b++) {
            mbStand.addBox(sx - 0.88 + b * 0.25, 0.65 + row * 0.56, sz + (pv.cz > 0 ? -0.34 : 0.34), 0.16, 0.36, 0.14, bookCols[(p + row + b) % 6], { groundY: 0.5 });
          }
        }
      }
      // 4 Expo barstools around reception counter
      for (const sx of [-1.2, -0.4, 0.4, 1.2]) {
        mbSteel.addCylinder(pv.cx + sx, 0.24, pv.cz + (pv.cz > 0 ? -1.4 : 1.4), 0.18, 0.18, 0.78, 16, colDark, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves (High-bay convention hall amber LED light rings + illuminated directional wayfinding banners!)
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGlow = grp.addPrimitive(matGlow, "expo_highbay_lights_and_coves");
    for (const lz of [-14, -8, -2, 4, 10, 14]) {
      for (const lx of [-16, -9, -3, 3, 9, 16]) {
        mbGlow.addCylinder(lx, 10.85, lz, 0.62, 0.52, 0.18, 28, colAmber, { groundY: 10.5, aoStrength: 0.04 });
      }
    }
    for (const sx of [-15.2, 15.2]) mbGlow.addBox(sx, 5.62, 0, 0.22, 0.10, 35.8, colOrange, { groundY: 5.4, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I44_Root", children: childNodes, isRoot: true, extras: { shardId: "I44", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I44", title: "Expo Guadalajara Salon Guadalajara Gran Nave", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I44_expo_guadalajara_salon_guadalajara_gran_nave.glb", builderScript: "build_I44.mjs",
    lat: 20.6536, lon: -103.3916, catedralOffsetM: [-4584.9, 0.0, 2559.7], yawDeg: 22.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#D8914E",
    parts: ["I44_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I44_expo_guadalajara_salon_guadalajara_gran_nave.glb:", JSON.stringify(stats));
}

buildExpoGuadalajaraNave();
