#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I39 — Teatro Degollado Foyer y Sala Dorada
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I39_teatro_degollado_foyer_y_sala_dorada.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildTeatroDegolladoFoyer() {
  const scene = new GltfSceneBuilder("I39_Teatro_Degollado_Foyer_Sala_Dorada");

  const matMarble = scene.addMaterial("Marmol_Y_Cantera_Degollado", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.42 });
  const matGold = scene.addMaterial("Hoja_Oro_Sala_Dorada_I39", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.24 });
  const matVelvet = scene.addMaterial("Terciopelo_Carmesi_I39", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matDark = scene.addMaterial("Caoba_Y_Forja_Degollado", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.56 });
  const matGlow = scene.addMaterial("Candiles_Y_Coves_Dorados_I39", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.62, 0.14] });

  const colCantera = hexToLinear("#DFC5A2");
  const colGold = hexToLinear("#C9A173");
  const colCrimson = hexToLinear("#8E4B32");
  const colDeepRed = hexToLinear("#7A1E1A");
  const colDark = hexToLinear("#3A3632");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#F2E8D6");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m (-22..+22 X, 0..13.8 Y, -19..+19 Z) — Grand neoclassical horseshoe opera foyer & gilded Sala Dorada!

  // 1. Walkable_Floor_Slab_Y0 (Inlaid marble foyer floor + crimson velvet royal carpet runner!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mbMar = grp.addPrimitive(matMarble, "degollado_inlaid_marble_floor");
    const mbVel = grp.addPrimitive(matVelvet, "degollado_crimson_carpet_runner");

    mbMar.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colIvory, { groundY: 0.0 });
    for (let ix = -9; ix <= 9; ix++) {
      for (let iz = -8; iz <= 8; iz++) {
        mbMar.addBox(ix * 2.2, 0.248, iz * 2.1, 2.14, 0.02, 2.04, (Math.abs(ix) + Math.abs(iz)) % 2 === 0 ? colIvory : colCantera, { groundY: 0.24 });
      }
    }
    mbVel.addBox(0, 0.262, 0, 5.4, 0.024, 36.4, colDeepRed, { groundY: 0.24 });
    mbVel.addBox(0, 0.264, 0, 4.6, 0.026, 36.4, colGold, { groundY: 0.24 });
    mbVel.addBox(0, 0.266, 0, 4.3, 0.028, 36.4, colDeepRed, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Neoclassical coffered perimeter walls with 3 grand 5m unobstructed open entry portals!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbWall = grp.addPrimitive(matMarble, "degollado_perimeter_walls");
    const mbGold = grp.addPrimitive(matGold, "degollado_gilded_pilasters");

    // West & East walls
    for (const sx of [-21.6, 21.6]) {
      mbWall.addBox(sx, 6.8, 0, 0.8, 13.2, 37.6, colCantera, { groundY: 0.24 });
      for (let z = -15; z <= 15; z += 5.0) mbGold.addCylinder(sx - (sx > 0 ? 0.45 : -0.45), 0.24, z, 0.34, 0.30, 12.6, 16, colGold, { flutes: 10, fluteDepth: 0.07, groundY: 0.24 });
    }
    // North & South walls with wide open central 6m unobstructed portals (X in [-3.0..+3.0], Y < 5.6 m)
    for (const sz of [-18.6, 18.6]) {
      for (const sx of [-12.4, 12.4]) mbWall.addBox(sx, 6.8, sz, 18.4, 13.2, 0.8, colCantera, { groundY: 0.24 });
      mbWall.addBox(0, 9.6, sz, 6.4, 7.6, 0.8, colCantera, { groundY: 5.8 });
      mbGold.addArch(0, 0.24, sz, 6.2, 5.8, 1.0, 0.55, 22, colGold, { keystone: true, groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches (20 Fluted Corinthian columns + gilded horseshoe gallery arcades!)
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbMar = grp.addPrimitive(matMarble, "corinthian_columns_and_arcades");
    const mbGold = grp.addPrimitive(matGold, "gilded_capitals_and_moldings");

    for (const sx of [-14.2, 14.2]) {
      mbMar.addArcadeRow(sx, 0.24, 0, 6, 5.4, 5.4, 1.05, 0.62, colIvory, { yaw: sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, segs: 14, groundY: 0.24 });
      for (let i = -3; i <= 3; i++) {
        const cz = i * 5.2;
        mbMar.addCylinder(sx, 5.8, cz, 0.34, 0.28, 6.4, 20, colIvory, { flutes: 12, fluteDepth: 0.07, rings: 3, groundY: 5.8 });
        mbGold.addLathe(sx, 11.7, cz, [[0.28, 0.0], [0.44, 0.38], [0.48, 0.52]], 16, colGold, { groundY: 11.5 });
      }
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Gilded crimson-velvet opera box balconies on 2 tiers + sweeping imperial grand staircase!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbMar = grp.addPrimitive(matMarble, "mezzanine_decks_and_grand_stairs");
    const mbGold = grp.addPrimitive(matGold, "gilded_opera_balustrades");
    const mbVel = grp.addPrimitive(matVelvet, "opera_box_velvet_rails");

    // 2 Tiers of gilded balcony boxes along West & East flanks (Y = 5.6 m & Y = 9.4 m)
    for (const my of [5.6, 9.4]) {
      for (const sx of [-17.8, 17.8]) {
        mbMar.addBox(sx, my, 0, 7.2, 0.36, 36.4, colIvory, { groundY: my - 0.2 });
        const railX = sx > 0 ? 14.3 : -14.3;
        mbVel.addBox(railX, my + 0.62, 0, 0.34, 1.02, 36.2, colDeepRed, { groundY: my });
        mbGold.addBox(railX, my + 1.15, 0, 0.42, 0.14, 36.4, colGold, { groundY: my + 1.0 });
        for (let z = -17; z <= 17; z += 1.7) mbGold.addLathe(railX + (sx > 0 ? -0.18 : 0.18), my + 0.22, z, [[0.09, 0.0], [0.06, 0.35], [0.10, 0.72], [0.08, 0.92]], 10, colGold, { groundY: my });
      }
    }
    // Sweeping imperial marble staircase along North-West & North-East climbing from Y=0.24 -> Y=5.6 m
    for (const sx of [-10.5, 10.5]) {
      for (let st = 0; st < 20; st++) {
        const u = st / 20;
        mbMar.addBox(sx, 0.38 + u * 5.2, -16.5 + u * 9.5, 3.6, 0.26, 0.50, colIvory, { groundY: 0.24 });
      }
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Coffered gilded opera dome ceiling & vaulted neoclassical ribs!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbMar = grp.addPrimitive(matMarble, "coffered_ceiling_ribs");
    const mbGold = grp.addPrimitive(matGold, "gilded_ceiling_rosettes");

    mbMar.addBox(0, 13.5, 0, 43.6, 0.42, 37.6, colCantera, { groundY: 13.0 });
    for (let x = -18; x <= 18; x += 6.0) mbGold.addBox(x, 13.15, 0, 0.48, 0.42, 36.8, colGold, { groundY: 12.8 });
    for (let z = -15; z <= 15; z += 5.0) mbGold.addBox(0, 13.15, z, 42.4, 0.42, 0.48, colGold, { groundY: 12.8 });
    // Central circular painted & gilded opera medallion dome ring
    mbGold.addRing(0, 12.6, 0, 6.2, 7.6, 0.65, 48, colGold, { groundY: 12.4 });
    mbMar.addRing(0, 12.9, 0, 3.2, 6.2, 0.35, 40, colCrimson, { groundY: 12.6 });
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (Velvet foyer ottomans, gilded concert stage proscenium & velvet theater seats!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbVel = grp.addPrimitive(matVelvet, "degollado_velvet_seats_benches");
    const mbGold = grp.addPrimitive(matGold, "gilded_proscenium_and_frames");
    const mbDark = grp.addPrimitive(matDark, "mahogany_seat_frames");

    // 4 Rows of plush crimson velvet orchestra seats flanking the wide 5.4m walkable central carpet aisle!
    for (const sx of [-1, 1]) {
      for (let r = 0; r < 5; r++) {
        const rz = -9.5 + r * 2.8;
        for (let c = 0; c < 6; c++) {
          const rx = sx * (4.2 + c * 1.45);
          mbVel.addBox(rx, 0.62, rz, 0.72, 0.16, 0.68, colDeepRed, { groundY: 0.24 });
          mbVel.addBox(rx, 1.05, rz + 0.28, 0.72, 0.78, 0.14, colDeepRed, { groundY: 0.5 });
          mbDark.addBox(rx, 0.42, rz, 0.76, 0.34, 0.56, colDark, { groundY: 0.24 });
          mbGold.addCylinder(rx + 0.36, 0.66, rz, 0.04, 0.04, 0.26, 8, colGold, { groundY: 0.6 });
        }
      }
      // Circular crimson velvet foyer ottomans near South entrance (Z = +12.0)
      mbVel.addCylinder(sx * 8.5, 0.24, 12.0, 1.65, 1.65, 0.52, 28, colDeepRed, { groundY: 0.24 });
      mbGold.addRing(sx * 8.5, 0.24, 12.0, 1.58, 1.72, 0.14, 28, colGold, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves (Monumental 3-tier crystal & gold Teatro Degollado chandelier + warm wall sconces!)
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGold = grp.addPrimitive(matGold, "chandelier_brass_rings");
    const mbGlow = grp.addPrimitive(matGlow, "chandelier_bulbs_and_coves");

    // 3-Tier Imperial Chandelier hanging at center X=0, Z=0, Y=8.8..12.8 m
    mbGold.addCylinder(0, 8.6, 0, 0.12, 0.12, 4.4, 16, colGold, { groundY: 8.6 });
    for (const [cy, rad, cnt] of [[9.2, 1.6, 12], [10.2, 2.8, 20], [11.2, 3.8, 28]]) {
      mbGold.addRing(0, cy, 0, rad - 0.12, rad + 0.12, 0.14, 36, colGold, { groundY: cy });
      for (let k = 0; k < cnt; k++) {
        const a = (TAU * k) / cnt;
        mbGlow.addSphere(rad * Math.cos(a), cy + 0.22, rad * Math.sin(a), 0.095, 0.14, 0.095, 10, 14, colAmber, { groundY: cy, aoStrength: 0.04 });
      }
    }
    // Continuous warm indirect amber light coves beneath balcony decks
    for (const sx of [-14.4, 14.4]) {
      for (const cy of [5.42, 9.22]) mbGlow.addBox(sx, cy, 0, 0.22, 0.10, 35.8, colAmber, { groundY: cy - 0.2, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I39_Root", children: childNodes, isRoot: true, extras: { shardId: "I39", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I39", title: "Teatro Degollado Foyer y Sala Dorada", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I39_teatro_degollado_foyer_y_sala_dorada.glb", builderScript: "build_I39.mjs",
    lat: 20.6771, lon: -103.3446, catedralOffsetM: [301.5, 0.0, -42.1], yawDeg: 0.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#D8914E",
    parts: ["I39_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I39_teatro_degollado_foyer_y_sala_dorada.glb:", JSON.stringify(stats));
}

buildTeatroDegolladoFoyer();
