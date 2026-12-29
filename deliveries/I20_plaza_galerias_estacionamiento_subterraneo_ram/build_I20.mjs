#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I20 — Plaza Galerías Estacionamiento Subterráneo Rampa
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I20_plaza_galerias_estacionamiento_subterraneo_ram.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildGaleriasSubterraneanParking() {
  const scene = new GltfSceneBuilder("I20_Plaza_Galerias_Estacionamiento_Subterraneo");

  const matConc = scene.addMaterial("Concreto_Sotano_I20", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.80, doubleSided: true });
  const matStripe = scene.addMaterial("Senalizacion_Estacionamiento_I20", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.08, roughnessFactor: 0.44 });
  const matSteel = scene.addMaterial("Tuberias_Plumas_Acero_I20", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.32 });
  const matGlow = scene.addMaterial("Luminarias_Sotano_Ambar_I20", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colLight = hexToLinear("#D9D4CC");
  const colMid = hexToLinear("#8A847C");
  const colDark = hexToLinear("#4A4642");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m (-22..+22 X, 0..13.8 Y, -19..+19 Z) — Two-level walkable underground parking garage with wide split vehicular ramp!

  // 1. Walkable_Floor_Slab_Y0 (Polished garage deck, painted stall stripes, speed humps & concrete wheel stops!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mbConc = grp.addPrimitive(matConc, "garage_lower_deck_slab");
    const mbSt = grp.addPrimitive(matStripe, "parking_stall_stripes_and_stops");

    mbConc.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colDark, { groundY: 0.0 });
    // Painted parking bay dividers + concrete wheel bumpers along West (-16 X) & East (+16 X) parking zones!
    for (const sx of [-1, 1]) {
      for (let z = -15; z <= 15; z += 3.0) {
        mbSt.addBox(sx * 16.5, 0.252, z, 5.4, 0.02, 0.14, colAmber, { groundY: 0.24 });
        mbConc.addBox(sx * 18.2, 0.30, z + 1.5, 0.28, 0.14, 2.0, colOrange, { groundY: 0.24 });
      }
    }
    // Pedestrian crosswalk & directional arrows down central driving aisle
    for (const dz of [-10, 0, 10]) mbSt.addBox(0, 0.254, dz, 3.6, 0.02, 0.45, colJade, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Reinforced concrete garage walls with wide 8m unobstructed entry/exit tunnel portals on +Z and -Z!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbConc = grp.addPrimitive(matConc, "garage_retaining_walls");
    const mbSt = grp.addPrimitive(matStripe, "garage_zone_color_bands");

    for (const sx of [-21.6, 21.6]) {
      mbConc.addBox(sx, 6.8, 0, 0.8, 13.2, 37.6, colMid, { groundY: 0.24 });
      mbSt.addBox(sx - (sx > 0 ? 0.44 : -0.44), 1.6, 0, 0.08, 0.65, 36.4, colOrange, { groundY: 1.0 });
      mbSt.addBox(sx - (sx > 0 ? 0.44 : -0.44), 7.6, 0, 0.08, 0.65, 36.4, colJade, { groundY: 7.0 });
    }
    for (const sz of [-18.6, 18.6]) {
      for (const sx of [-13.5, 13.5]) mbConc.addBox(sx, 6.8, sz, 16.2, 13.2, 0.8, colMid, { groundY: 0.24 });
      mbConc.addBox(0, 9.8, sz, 11.0, 7.2, 0.8, colMid, { groundY: 6.2 });
    }
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches (24 Heavy chamfered concrete garage columns with high-vis orange/amber corner bumpers!)
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbConc = grp.addPrimitive(matConc, "garage_structural_columns");
    const mbSt = grp.addPrimitive(matStripe, "column_safety_bands");
    for (const sx of [-11.5, 11.5]) {
      for (let z = -14; z <= 14; z += 7.0) {
        mbConc.addBox(sx, 6.8, z, 0.92, 13.2, 0.92, colLight, { groundY: 0.24 });
        mbSt.addBox(sx, 1.15, z, 0.98, 0.95, 0.98, colOrange, { groundY: 0.6 });
        mbSt.addBox(sx, 7.15, z, 0.98, 0.95, 0.98, colJade, { groundY: 6.6 });
      }
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Upper parking level Sótano 1 at Y=6.2m + sweeping curved concrete vehicular ramp + mall elevator core!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbConc = grp.addPrimitive(matConc, "upper_garage_deck_and_ramp");
    const mbSteel = grp.addPrimitive(matSteel, "ramp_guardrails_elevator_core");

    // Upper deck wings on West & East (leaving central ramp atrium open)
    for (const sx of [-16.2, 16.2]) mbConc.addBox(sx, 6.2, 0, 10.6, 0.42, 36.4, colLight, { groundY: 6.0 });
    mbConc.addBox(0, 6.2, -13.5, 22.0, 0.42, 9.6, colLight, { groundY: 6.0 });
    // Sweeping concrete vehicular access ramp climbing from Y=0.24 (Z=+14) up to Y=6.2 (Z=-9)!
    const segs = 18;
    for (let s = 0; s < segs; s++) {
      const u0 = s / segs, u1 = (s + 1) / segs;
      const z0 = 14.0 - 23.0 * u0, z1 = 14.0 - 23.0 * u1;
      const y0 = 0.26 + 5.95 * u0, y1 = 0.26 + 5.95 * u1;
      mbConc.addFlatQuad([-3.8, y0, z0], [3.8, y0, z0], [3.8, y1, z1], [-3.8, y1, z1], colMid, { groundY: 0.24 });
      for (const sx of [-3.8, 3.8]) mbConc.addFlatQuad([sx, y0, z0], [sx, y0 + 1.05, z0], [sx, y1 + 1.05, z1], [sx, y1, z1], colOrange, { groundY: 0.24 });
    }
    // Mall elevator & stairwell glass-steel core tower on NW corner (-16 X, -13 Z)
    mbSteel.addBox(-16.5, 6.8, -13.5, 5.4, 13.0, 5.4, colDark, { groundY: 0.24 });
    mbSteel.addBox(-13.7, 1.8, -13.5, 0.16, 2.8, 2.4, colAmber, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Heavy waffle-slab concrete roof beams + overhead HVAC ventilation ducts, sprinkler pipes & cable trays!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbConc = grp.addPrimitive(matConc, "waffle_ceiling_beams");
    const mbSteel = grp.addPrimitive(matSteel, "overhead_hvac_ducts_and_sprinklers");

    mbConc.addBox(0, 13.5, 0, 43.6, 0.42, 37.6, colMid, { groundY: 13.0 });
    for (let z = -15; z <= 15; z += 5.0) mbConc.addBox(0, 12.95, z, 42.6, 0.65, 0.45, colLight, { groundY: 12.5 });
    for (let x = -18; x <= 18; x += 6.0) mbConc.addBox(x, 12.95, 0, 0.45, 0.65, 36.8, colLight, { groundY: 12.5 });
    // Industrial round galvanized exhaust ventilation ducts, flanged collars, jet-fan turbines & fire-sprinkler mains running ceiling length!
    for (const dx of [-16.0, -10.5, -5.5, 5.5, 10.5, 16.0]) {
      mbSteel.addTube([[dx, 12.15, -17.5], [dx, 12.15, 17.5]], 0.36, 32, colLight, { groundY: 11.8 });
      mbSteel.addTube([[dx + 1.2, 12.45, -17.5], [dx + 1.2, 12.45, 17.5]], 0.085, 22, colOrange, { groundY: 12.0 });
      mbSteel.addTube([[dx, 5.55, -17.5], [dx, 5.55, 17.5]], 0.24, 28, colLight, { groundY: 5.2 });
      for (let fz = -15; fz <= 15; fz += 3.0) {
        mbSteel.addRing(dx, 12.15, fz, 0.34, 0.44, 0.14, 28, colDark, { groundY: 11.8 });
        mbSteel.addRing(dx, 5.55, fz, 0.22, 0.32, 0.12, 24, colDark, { groundY: 5.2 });
        // Suspended jet-fan exhaust turbines + sprinkler heads
        mbSteel.addCylinder(dx + 1.2, 12.20, fz, 0.04, 0.02, 0.24, 14, colAmber, { groundY: 12.0 });
      }
    }
    // 12 High-detail cylindrical underground garage impulse jet-fan ventilators suspended below upper & lower soffits!
    for (const fy of [5.35, 11.45]) {
      for (const fx of [-14.0, 0.0, 14.0]) {
        for (const fz of [-9.0, 9.0]) {
          mbSteel.addTube([[fx, fy, fz - 1.2], [fx, fy, fz + 1.2]], 0.42, 32, colDark, { groundY: fy - 0.5 });
          mbSteel.addRing(fx, fy, fz - 1.2, 0.32, 0.45, 0.16, 28, colOrange, { groundY: fy - 0.5 });
          mbSteel.addRing(fx, fy, fz + 1.2, 0.32, 0.45, 0.16, 28, colOrange, { groundY: fy - 0.5 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (Ticket payment kiosks, automatic barrier plumas, EV chargers, fire hose cabinets & traffic bollards!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbSteel = grp.addPrimitive(matSteel, "kiosks_plumas_ev_chargers");
    const mbSt = grp.addPrimitive(matStripe, "safety_bollards_and_signs");

    // Ticket booth & dual automatic entry/exit plumas near South portal (Z = +15.5 m)
    mbSteel.addBox(-5.6, 1.35, 15.5, 1.4, 2.2, 2.4, colDark, { groundY: 0.24 });
    for (const [px, dir] of [[-4.8, 1], [4.8, -1]]) {
      mbSteel.addBox(px, 0.78, 15.5, 0.42, 1.08, 0.42, colOrange, { groundY: 0.24 });
      mbSteel.addTube([[px, 1.05, 15.5], [px + dir * 2.8, 1.05, 15.5]], 0.042, 14, colAmber, { groundY: 1.0 });
    }
    // 6 Automated Parking Pay Stations & EV Wallbox Chargers along West/East elevator lobbies!
    for (let i = 0; i < 6; i++) {
      const pz = -8.0 + i * 3.2;
      mbSteel.addBox(-19.8, 1.12, pz, 0.62, 1.75, 0.82, colDark, { groundY: 0.24 });
      mbSt.addBox(-19.45, 1.42, pz, 0.05, 0.56, 0.56, i % 2 === 0 ? colJade : colOrange, { groundY: 1.0 });
      mbSteel.addBox(19.8, 1.12, pz, 0.62, 1.75, 0.82, colDark, { groundY: 0.24 });
      mbSt.addBox(19.45, 1.42, pz, 0.05, 0.56, 0.56, colJade, { groundY: 1.0 });
    }
    // 64 High-res yellow-black protective steel bollards framing ramp, columns & upper deck + convex traffic safety mirrors!
    for (let i = 0; i < 16; i++) {
      const bz = -15.0 + i * 2.0;
      mbSt.addLathe(-4.4, 0.24, bz, [[0.11, 0.0], [0.11, 0.12], [0.085, 0.86], [0.06, 0.92], [0.0, 0.96]], 28, colAmber, { groundY: 0.24 });
      mbSt.addLathe(4.4, 0.24, bz, [[0.11, 0.0], [0.11, 0.12], [0.085, 0.86], [0.06, 0.92], [0.0, 0.96]], 28, colAmber, { groundY: 0.24 });
      mbSt.addLathe(-11.0, 6.42, bz, [[0.10, 0.0], [0.10, 0.12], [0.08, 0.84], [0.0, 0.92]], 26, colOrange, { groundY: 6.4 });
      mbSt.addLathe(11.0, 6.42, bz, [[0.10, 0.0], [0.10, 0.12], [0.08, 0.84], [0.0, 0.92]], 26, colOrange, { groundY: 6.4 });
    }
    for (const [mx, my, mz] of [[-11.0, 2.8, 14.0], [11.0, 2.8, 14.0], [-11.0, 2.8, -14.0], [11.0, 2.8, -14.0], [-11.0, 8.8, 14.0], [11.0, 8.8, 14.0]]) {
      mbSteel.addSphere(mx, my, mz, 0.42, 0.42, 0.14, 18, 26, colOrange, { groundY: my - 0.5 });
      mbSteel.addSphere(mx, my, mz + 0.08, 0.36, 0.36, 0.08, 16, 24, colLight, { groundY: my - 0.5 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves (Linear industrial garage LED battens + illuminated green/orange overhead parking-bay availability sensors!)
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGlow = grp.addPrimitive(matGlow, "garage_led_battens_and_sensors");
    for (const ly of [5.85, 11.75]) {
      for (const lx of [-16, -8, 0, 8, 16]) {
        for (const lz of [-12, -4, 4, 12]) {
          mbGlow.addBox(lx, ly, lz, 0.24, 0.10, 3.4, colAmber, { groundY: ly - 0.5, aoStrength: 0.04 });
        }
      }
    }
    for (const sx of [-16.5, -10.5, 10.5, 16.5]) {
      for (let z = -14.0; z <= 14.0; z += 4.0) {
        mbGlow.addSphere(sx, 5.65, z, 0.13, 0.13, 0.13, 10, 12, Math.abs(Math.round(z)) % 2 === 0 ? colJade : colOrange, { groundY: 5.5, aoStrength: 0.04 });
        mbGlow.addSphere(sx, 11.55, z, 0.13, 0.13, 0.13, 10, 12, Math.abs(Math.round(z)) % 2 === 1 ? colJade : colAmber, { groundY: 11.4, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I20_Root", children: childNodes, isRoot: true, extras: { shardId: "I20", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I20", title: "Plaza Galerias Estacionamiento Subterraneo Rampa", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I20_plaza_galerias_estacionamiento_subterraneo_ram.glb", builderScript: "build_I20.mjs",
    lat: 20.6774, lon: -103.431, catedralOffsetM: [-8681.1, 0.0, -75.3], yawDeg: 0.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#2D6A4F",
    parts: ["I20_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I20_plaza_galerias_estacionamiento_subterraneo_ram.glb:", JSON.stringify(stats));
}

buildGaleriasSubterraneanParking();
