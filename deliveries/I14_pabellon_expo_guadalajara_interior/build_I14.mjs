#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I14 — Pabellón de Exposiciones Expo Guadalajara Gran Nave
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "I14_pabellon_expo_guadalajara_interior.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildExpoGuadalajara() {
  const scene = new GltfSceneBuilder("I14_Pabellon_Expo_Guadalajara_Interior");

  const matFloor = scene.addMaterial("Concreto_Pulido_Expo", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.36 });
  const matSteel = scene.addMaterial("Armadura_Espacial_Expo", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.34 });
  const matBooth = scene.addMaterial("Stands_FIL_Guadalajara", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.62 });
  const matBanner = scene.addMaterial("Pendones_FIL_Colgantes", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68, doubleSided: true });
  const matGlow = scene.addMaterial("Luminarias_HighBay_Ambar", { baseColorFactor: [1, 0.90, 0.62, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.56, 0.12] });

  const colLight = hexToLinear("#DFD8CE");
  const colDark = hexToLinear("#3A3632");
  const colOrange = hexToLinear("#FF6B00");
  const colGold = hexToLinear("#D8914E");
  const colGrey = hexToLinear("#6E6860");
  const colAmber = hexToLinear("#FFB74D");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 74 x 96 m (-37..+37 X, -48..+48 Z), heightY = 18 m

  // 1. Polished_Concrete_Expo_Floor
  {
    const grp = scene.createMeshGroup("Polished_Concrete_Expo_Floor");
    const mb = grp.addPrimitive(matFloor, "expo_concrete_floor");
    mb.addBox(0, 0.14, 0, 74.0, 0.28, 96.0, colLight, { groundY: 0.0, aoStrength: 0.24 });
    // Carpeted FIL Guadalajara main concourse aisles (Curry-Orange & Charcoal)
    mb.addBox(0, 0.295, 0, 8.4, 0.03, 90.0, colOrange, { groundY: 0.28 });
    for (const az of [-24, 0, 24]) mb.addBox(0, 0.295, az, 68.0, 0.03, 5.2, colGold, { groundY: 0.28 });
    childNodes.push(scene.addNode({ name: "Polished_Concrete_Expo_Floor", mesh: grp.index }));
  }

  // 2. Long_Span_SpaceFrame_Trusses (Soaring 72 m clear-span steel space-frame!)
  {
    const grp = scene.createMeshGroup("Long_Span_SpaceFrame_Trusses");
    const mbSteel = grp.addPrimitive(matSteel, "clear_span_space_frame");

    // 14 Monumental 72 m clear-span triangular steel space-frame roof trusses across X = -36..+36 m (Y = 14.5..17.6 m)!
    const nTruss = 14;
    const baysX = 16;
    for (let t = 0; t < nTruss; t++) {
      const tz = -44.0 + (88.0 * t) / (nTruss - 1);
      for (const sx of [-35.8, 35.8]) mbSteel.addBox(sx, 8.8, tz, 1.15, 17.2, 1.15, colDark, { groundY: 0.28 });
      mbSteel.addTube([[-36.0, 17.4, tz], [36.0, 17.4, tz]], 0.22, 12, colDark, { groundY: 16.0 });
      mbSteel.addTube([[-36.0, 14.6, tz - 1.1], [36.0, 14.6, tz - 1.1]], 0.18, 10, colGrey, { groundY: 14.0 });
      mbSteel.addTube([[-36.0, 14.6, tz + 1.1], [36.0, 14.6, tz + 1.1]], 0.18, 10, colGrey, { groundY: 14.0 });
      for (let b = 0; b < baysX; b++) {
        const x0 = -36.0 + (72.0 * b) / baysX, x1 = -36.0 + (72.0 * (b + 1)) / baysX, xM = (x0 + x1) * 0.5;
        mbSteel.addTube([[x0, 14.6, tz - 1.1], [xM, 17.4, tz]], 0.10, 8, colGrey, { groundY: 14.0 });
        mbSteel.addTube([[x0, 14.6, tz + 1.1], [xM, 17.4, tz]], 0.10, 8, colGrey, { groundY: 14.0 });
        mbSteel.addTube([[x1, 14.6, tz - 1.1], [xM, 17.4, tz]], 0.10, 8, colGrey, { groundY: 14.0 });
        mbSteel.addTube([[x1, 14.6, tz + 1.1], [xM, 17.4, tz]], 0.10, 8, colGrey, { groundY: 14.0 });
      }
    }
    // Longitudinal steel purlin trusses & cross-bracing connecting all 14 main space-frame trusses!
    for (let x = -30.0; x <= 30.0; x += 6.0) {
      mbSteel.addTube([[x, 17.4, -44.0], [x, 17.4, 44.0]], 0.14, 12, colDark, { groundY: 16.0 });
      mbSteel.addTube([[x, 14.6, -44.0], [x, 14.6, 44.0]], 0.12, 12, colGrey, { groundY: 14.0 });
      for (let z = -42.0; z <= 42.0; z += 4.0) {
        mbSteel.addCylinder(x, 14.6, z, 0.06, 0.06, 2.8, 10, colGrey, { groundY: 14.0 });
      }
    }
    // Roof acoustic deck shell
    mbSteel.addBox(0, 17.8, 0, 73.6, 0.35, 95.6, colDark, { groundY: 17.0 });
    childNodes.push(scene.addNode({ name: "Long_Span_SpaceFrame_Trusses", mesh: grp.index }));
  }

  // 3. Mezzanine_Observation_Walkway (Elevated perimeter observation catwalk + stairs!)
  {
    const grp = scene.createMeshGroup("Mezzanine_Observation_Walkway");
    const mbSteel = grp.addPrimitive(matSteel, "mezzanine_walkway_and_rails");
    const mbFloor = grp.addPrimitive(matFloor, "mezzanine_deck_slabs");

    for (const sx of [-31.5, 31.5]) {
      mbFloor.addBox(sx, 5.4, 0, 7.6, 0.42, 92.0, colLight, { groundY: 5.0 });
      const railX = sx > 0 ? 27.8 : -27.8;
      mbSteel.addTube([[railX, 6.65, -45], [railX, 6.65, 45]], 0.055, 8, colOrange, { groundY: 5.5 });
      for (let z = -44; z <= 44; z += 2.2) mbSteel.addCylinder(railX, 5.6, z, 0.030, 0.030, 1.05, 6, colDark, { groundY: 5.5 });
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_Observation_Walkway", mesh: grp.index }));
  }

  // 4. Book_Fair_Pavilion_Booths (24 Clustered FIL Guadalajara publishing pavilions!)
  {
    const grp = scene.createMeshGroup("Book_Fair_Pavilion_Booths");
    const mbBooth = grp.addPrimitive(matBooth, "fil_book_fair_booths");
    const mbGlow = grp.addPrimitive(matGlow, "booth_illuminated_headers");

    const boothCols = [colOrange, colGold, colJade, colLight, colDark];
    let idx = 0;
    for (const sx of [-18.5, -10.0, 10.0, 18.5]) {
      for (const bz of [-36, -14, -6, 6, 14, 36]) {
        const col = boothCols[idx++ % boothCols.length];
        mbBooth.addBox(sx, 1.85, bz, 6.2, 3.1, 5.4, colLight, { groundY: 0.28 });
        mbBooth.addBox(sx, 3.65, bz, 6.5, 0.56, 5.7, col, { groundY: 3.0 });
        mbGlow.addBox(sx, 3.65, bz + 2.88, 5.4, 0.34, 0.06, colAmber, { groundY: 3.0, aoStrength: 0.04 });
        // 3 Stepped book display shelves & tables inside each FIL booth!
        for (let sh = -1; sh <= 1; sh++) {
          mbBooth.addBox(sx + sh * 1.8, 0.85, bz, 1.2, 1.1, 3.6, shadeColor(col, 0.86), { groundY: 0.28 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Book_Fair_Pavilion_Booths", mesh: grp.index }));
  }

  // 5. Central_Keynote_Lecture_Stage (Salón Juan Rulfo keynote auditorium stage & seating!)
  {
    const grp = scene.createMeshGroup("Central_Keynote_Lecture_Stage");
    const mbStage = grp.addPrimitive(matBooth, "keynote_stage_and_seating");
    const mbGlow = grp.addPrimitive(matGlow, "keynote_stage_backdrop_led");

    mbStage.addBox(0, 0.82, -38.0, 20.0, 1.05, 9.5, colDark, { groundY: 0.28 });
    mbGlow.addBox(0, 4.6, -42.2, 16.0, 5.8, 0.24, colOrange, { groundY: 1.5, aoStrength: 0.04 });
    // Speaker lectern + 8 rows of audience conference chairs facing stage
    mbStage.addBox(0, 1.95, -34.8, 1.1, 1.2, 0.8, colGold, { groundY: 1.3 });
    for (let r = 0; r < 6; r++) {
      for (let c = -5; c <= 5; c++) {
        if (c === 0) continue;
        mbStage.addBox(c * 1.15, 0.68, -29.5 + r * 1.25, 0.54, 0.44, 0.52, colGrey, { groundY: 0.28 });
        mbStage.addBox(c * 1.15, 1.02, -29.25 + r * 1.25, 0.54, 0.48, 0.10, colGold, { groundY: 0.28 });
      }
    }
    childNodes.push(scene.addNode({ name: "Central_Keynote_Lecture_Stage", mesh: grp.index }));
  }

  // 6. Suspended_Wayfinding_Banners (Hanging FIL cultural aisle banners!)
  {
    const grp = scene.createMeshGroup("Suspended_Wayfinding_Banners");
    const mbBan = grp.addPrimitive(matBanner, "hanging_wayfinding_banners");
    const mbSteel = grp.addPrimitive(matSteel, "banner_cables");
    const cols = [colOrange, colGold, colJade, colAmber];
    for (let i = 0; i < 16; i++) {
      const bz = -36 + (i % 8) * 10.2, bx = i < 8 ? -6.5 : 6.5;
      mbBan.addBox(bx, 9.4, bz, 0.10, 4.2, 2.6, cols[i % 4], { groundY: 7.0 });
      mbSteel.addCylinder(bx, 11.5, bz - 1.1, 0.02, 0.02, 3.2, 6, colDark, { groundY: 11.0 });
      mbSteel.addCylinder(bx, 11.5, bz + 1.1, 0.02, 0.02, 3.2, 6, colDark, { groundY: 11.0 });
    }
    childNodes.push(scene.addNode({ name: "Suspended_Wayfinding_Banners", mesh: grp.index }));
  }

  // 7. Registration_Lounge_Pods (South concourse FIL check-in kiosks & lounge pods!)
  {
    const grp = scene.createMeshGroup("Registration_Lounge_Pods");
    const mbBooth = grp.addPrimitive(matBooth, "registration_lounge_pods");
    for (const rx of [-12, 0, 12]) {
      mbBooth.addCylinder(rx, 0.28, 42.0, 2.8, 2.6, 1.05, 24, colLight, { groundY: 0.28 });
      mbBooth.addRing(rx, 1.28, 42.0, 2.2, 2.7, 0.12, 24, colOrange, { groundY: 1.0 });
    }
    childNodes.push(scene.addNode({ name: "Registration_Lounge_Pods", mesh: grp.index }));
  }

  // 8. HighBay_Warm_LED_Arrays (48 Suspended high-bay industrial warm LED fixtures!)
  {
    const grp = scene.createMeshGroup("HighBay_Warm_LED_Arrays");
    const mbSteel = grp.addPrimitive(matSteel, "highbay_housings");
    const mbGlow = grp.addPrimitive(matGlow, "highbay_warm_led_discs");
    for (let ix = -3; ix <= 3; ix++) {
      for (let iz = -5; iz <= 5; iz++) {
        const lx = ix * 9.5, lz = iz * 8.2;
        mbSteel.addCylinder(lx, 13.8, lz, 0.48, 0.34, 0.42, 20, colDark, { groundY: 13.5 });
        mbGlow.addCylinder(lx, 13.72, lz, 0.44, 0.44, 0.08, 20, colAmber, { groundY: 13.5, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "HighBay_Warm_LED_Arrays", mesh: grp.index }));
  }

  scene.addNode({ name: "ExpoGuadalajara_Root", children: childNodes, isRoot: true, extras: { shardId: "I14", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I14", title: "Pabellón de Exposiciones Expo Guadalajara Gran Nave", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "I14_pabellon_expo_guadalajara_interior.glb", builderScript: "build_I14.mjs",
    lat: 20.65345, lon: -103.39115, catedralOffsetM: [-4538.1, 0.0, 2576.3], yawDeg: 0.0,
    dimensionsM: { widthX: 74.0, heightY: 18.0, depthZ: 96.0 }, uiAccentHex: "#FF6B00",
    parts: ["ExpoGuadalajara_Root", "Polished_Concrete_Expo_Floor", "Long_Span_SpaceFrame_Trusses", "Mezzanine_Observation_Walkway", "Book_Fair_Pavilion_Booths", "Central_Keynote_Lecture_Stage", "Suspended_Wayfinding_Banners", "Registration_Lounge_Pods", "HighBay_Warm_LED_Arrays"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I14_pabellon_expo_guadalajara_interior.glb:", JSON.stringify(stats));
}

buildExpoGuadalajara();
