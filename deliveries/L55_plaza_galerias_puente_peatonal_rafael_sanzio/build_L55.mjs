#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: L55 — Plaza Galerías Puente Peatonal y Pasarela Elevada Rafael Sanzio
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "L55_plaza_galerias_puente_peatonal_rafael_sanzio.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildGaleriasSkybridge() {
  const scene = new GltfSceneBuilder("L55_Plaza_Galerias_Puente_Peatonal");

  const matConc = scene.addMaterial("Concreto_Pilas_Puente_G", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.03, roughnessFactor: 0.82 });
  const matSteel = scene.addMaterial("Acero_Armadura_Puente_G", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Pasarela_Elevadores", { baseColorFactor: [0.84, 0.88, 0.84, 1], metallicFactor: 0.16, roughnessFactor: 0.10, doubleSided: true });
  const matAccent = scene.addMaterial("Costillas_Naranja_Puente_G", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.34 });
  const matGlow = scene.addMaterial("Pasamanos_LED_Ambar_Puente", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.12] });

  const colLight = hexToLinear("#E8E2D8");
  const colSand = hexToLinear("#C8B39A");
  const colDark = hexToLinear("#464340");
  const colOrange = hexToLinear("#FF6B00");
  const colGold = hexToLinear("#D8914E");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];
  // Dimensions: 54 x 16 m (-27..+27 X, -8..+8 Z), heightY = 13.5 m

  // 1. Sidewalk_Landings_016m_BeveledCurbs
  {
    const grp = scene.createMeshGroup("Sidewalk_Landings_016m_BeveledCurbs");
    const mbConc = grp.addPrimitive(matConc, "skybridge_sidewalk_landings");
    const mbGlow = grp.addPrimitive(matGlow, "landing_tactile_pads");
    for (const sx of [-20.5, 20.5]) {
      mbConc.addBox(sx, 0.08, 0, 12.6, 0.16, 15.6, colLight, { groundY: 0.0 });
      mbConc.addBox(sx - (sx > 0 ? 6.2 : -6.2), 0.085, 0, 0.26, 0.17, 15.6, colSand, { groundY: 0.0 });
      mbGlow.addBox(sx - (sx > 0 ? 4.8 : -4.8), 0.168, 0, 0.65, 0.02, 4.2, colAmber, { groundY: 0.16, aoStrength: 0.08 });
    }
    childNodes.push(scene.addNode({ name: "Sidewalk_Landings_016m_BeveledCurbs", mesh: grp.index }));
  }

  // 2. Grounded_Concrete_Bridge_Piers
  {
    const grp = scene.createMeshGroup("Grounded_Concrete_Bridge_Piers");
    const mb = grp.addPrimitive(matConc, "sculpted_concrete_piers");
    for (const px of [-15.2, 0.0, 15.2]) {
      mb.addBox(px, 0.45, 0, 2.2, 0.85, 5.4, colSand, { groundY: 0.0 });
      for (const sz of [-1.8, 1.8]) {
        mb.addCylinder(px, 0.85, sz, 0.56, 0.48, 5.4, 20, colLight, { flutes: 10, fluteDepth: 0.06, rings: 3, groundY: 0.85 });
      }
      mb.addBox(px, 6.25, 0, 1.65, 0.72, 5.2, colSand, { groundY: 5.8 });
    }
    childNodes.push(scene.addNode({ name: "Grounded_Concrete_Bridge_Piers", mesh: grp.index }));
  }

  // 3. Glazed_Elevator_Cores_Twin (Twin panoramic glass elevator towers rising to Y = 11.4 m!)
  {
    const grp = scene.createMeshGroup("Glazed_Elevator_Cores_Twin");
    const mbSteel = grp.addPrimitive(matSteel, "elevator_steel_frames");
    const mbGlass = grp.addPrimitive(matGlass, "elevator_glass_shafts");
    const mbAcc = grp.addPrimitive(matAccent, "elevator_cabins_crowns");

    for (const sx of [-18.2, 18.2]) {
      mbGlass.addBox(sx, 5.6, -4.6, 3.2, 10.6, 3.2, colLight, { groundY: 0.16 });
      for (const dx of [-1.6, 1.6]) {
        for (const dz of [-1.6, 1.6]) mbSteel.addCylinder(sx + dx, 0.16, -4.6 + dz, 0.12, 0.12, 11.0, 12, colDark, { groundY: 0.16 });
      }
      for (let ly = 2.0; ly <= 10.0; ly += 2.0) mbSteel.addBox(sx, ly, -4.6, 3.4, 0.12, 3.4, colDark, { groundY: ly });
      mbAcc.addBox(sx, 11.15, -4.6, 3.8, 0.52, 3.8, colOrange, { groundY: 10.5 });
      // Visible panoramic elevator cab inside glass shaft
      mbAcc.addBox(sx, 4.4, -4.6, 2.4, 2.4, 2.4, colGold, { groundY: 3.0 });
    }
    childNodes.push(scene.addNode({ name: "Glazed_Elevator_Cores_Twin", mesh: grp.index }));
  }

  // 4. Accessible_Switchback_Wheelchair_Ramps (Dual ADA switchback ramps climbing to Y = 6.5 m!)
  {
    const grp = scene.createMeshGroup("Accessible_Switchback_Wheelchair_Ramps");
    const mbConc = grp.addPrimitive(matConc, "switchback_ramp_decks");
    const mbSteel = grp.addPrimitive(matSteel, "switchback_ramp_rails");

    for (const dir of [-1, 1]) {
      const rx = dir * 21.8;
      // Lower flight Z: +6.5 -> -5.5 (Y: 0.16 -> 3.35 m), mid landing, upper flight Z: -5.5 -> +5.5 (Y: 3.35 -> 6.5 m)
      const segs = 12;
      for (let s = 0; s < segs; s++) {
        const u0 = s / segs, u1 = (s + 1) / segs;
        const z0 = 6.2 - 11.4 * u0, z1 = 6.2 - 11.4 * u1;
        const y0 = 0.20 + 3.15 * u0, y1 = 0.20 + 3.15 * u1;
        mbConc.addFlatQuad([rx + dir * 1.4, y0, z0], [rx + dir * 3.6, y0, z0], [rx + dir * 3.6, y1, z1], [rx + dir * 1.4, y1, z1], colLight, { groundY: 0.16 });
        const y2a = 3.35 + 3.15 * u0, y2b = 3.35 + 3.15 * u1;
        mbConc.addFlatQuad([rx - dir * 1.2, y2a, -z0], [rx + dir * 1.0, y2a, -z0], [rx + dir * 1.0, y2b, -z1], [rx - dir * 1.2, y2b, -z1], colLight, { groundY: 3.0 });
        // Vertical handrail stanchions along ramp runs
        mbSteel.addCylinder(rx + dir * 3.55, y0, z0, 0.032, 0.032, 1.08, 8, colDark, { groundY: y0 });
        mbSteel.addCylinder(rx - dir * 1.15, y2a, -z0, 0.032, 0.032, 1.08, 8, colDark, { groundY: y2a });
      }
      mbConc.addBox(rx + dir * 1.2, 3.32, -6.2, 5.2, 0.24, 2.2, colSand, { groundY: 3.0 });
      mbConc.addBox(rx + dir * 1.2, 6.45, 5.8, 5.2, 0.24, 2.4, colSand, { groundY: 6.0 });
      for (const [cx, cz] of [[rx + dir * 3.4, -6.2], [rx - dir * 1.0, -6.2], [rx + dir * 3.4, 5.8], [rx - dir * 1.0, 5.8]]) {
        mbSteel.addCylinder(cx, 0.16, cz, 0.16, 0.14, 6.3, 12, colDark, { groundY: 0.16 });
      }
    }
    childNodes.push(scene.addNode({ name: "Accessible_Switchback_Wheelchair_Ramps", mesh: grp.index }));
  }

  // 5. Arched_Steel_Truss_Bridge_Span (Soaring 42 m arched tubular steel pedestrian skybridge!)
  {
    const grp = scene.createMeshGroup("Arched_Steel_Truss_Bridge_Span");
    const mbConc = grp.addPrimitive(matConc, "skybridge_walkway_deck");
    const mbSteel = grp.addPrimitive(matSteel, "arched_tubular_steel_truss");

    // Elevated pedestrian bridge floor slab at Y = 6.55 m (X = -21..+21 m, width 4.6 m)
    mbConc.addBox(0, 6.55, 0, 42.0, 0.36, 4.6, colLight, { groundY: 6.2 });
    const bays = 24;
    for (const sz of [-2.35, 2.35]) {
      const archPts = [];
      for (let i = 0; i <= bays; i++) {
        const u = i / bays, x = -20.5 + 41.0 * u;
        const yArch = 9.4 + 3.9 * Math.sin(Math.PI * u); // Tops out at Y = 13.3 m!
        archPts.push([x, yArch, sz]);
        // Vertical & diagonal Warren truss hanger tubes suspending bridge deck from arch!
        mbSteel.addTube([[x, 6.55, sz], [x, yArch, sz]], 0.085, 10, colDark, { groundY: 6.5 });
        if (i < bays) {
          const uN = (i + 1) / bays, xN = -20.5 + 41.0 * uN, yN = 9.4 + 3.9 * Math.sin(Math.PI * uN);
          mbSteel.addTube([[x, i % 2 === 0 ? 6.55 : yArch, sz], [xN, i % 2 === 0 ? yN : 6.55, sz]], 0.065, 10, colGold, { groundY: 6.5 });
        }
      }
      mbSteel.addTube(archPts, 0.22, 16, colDark, { groundY: 9.0 });
      mbSteel.addTube([[-20.5, 6.55, sz], [20.5, 6.55, sz]], 0.16, 14, colDark, { groundY: 6.5 });
    }
    childNodes.push(scene.addNode({ name: "Arched_Steel_Truss_Bridge_Span", mesh: grp.index }));
  }

  // 6. Glass_Balustrades_And_ShadeRibs (Tempered glass side balustrades + rhythmic overhead shade ribs!)
  {
    const grp = scene.createMeshGroup("Glass_Balustrades_And_ShadeRibs");
    const mbGlass = grp.addPrimitive(matGlass, "skybridge_glass_balustrades");
    const mbAcc = grp.addPrimitive(matAccent, "skybridge_roof_shade_ribs");

    for (const sz of [-2.2, 2.2]) mbGlass.addBox(0, 7.35, sz, 41.0, 1.25, 0.06, colLight, { groundY: 6.6 });
    // 32 Curved overhead orange-and-gold architectural sun-shading roof ribs spanning bridge width!
    for (let i = 0; i < 32; i++) {
      const u = i / 31, x = -20.0 + 40.0 * u;
      const yTop = 9.5 + 3.7 * Math.sin(Math.PI * u);
      const ribPts = [];
      for (let s = 0; s <= 10; s++) {
        const a = (Math.PI * s) / 10;
        ribPts.push([x, yTop + 0.45 * Math.sin(a), -2.45 * Math.cos(a)]);
      }
      mbAcc.addTube(ribPts, 0.085, 8, i % 2 === 0 ? colOrange : colGold, { groundY: 9.0 });
    }
    childNodes.push(scene.addNode({ name: "Glass_Balustrades_And_ShadeRibs", mesh: grp.index }));
  }

  // 7. Warm_Amber_LED_Handrails (Continuous glowing amber handrail bars along full skybridge + trees!)
  {
    const grp = scene.createMeshGroup("Warm_Amber_LED_Handrails");
    const mbGlow = grp.addPrimitive(matGlow, "skybridge_led_handrails");
    const mbSteel = grp.addPrimitive(matSteel, "landing_shade_trees");
    for (const sz of [-2.05, 2.05]) {
      mbGlow.addTube([[-20.5, 7.65, sz], [20.5, 7.65, sz]], 0.042, 12, colAmber, { groundY: 7.5, aoStrength: 0.04 });
      for (let x = -18; x <= 18; x += 4.5) mbGlow.addSphere(x, 9.8 + 2.8 * Math.sin(Math.PI * ((x + 20.5) / 41)), sz * 0.85, 0.14, 0.14, 0.14, 8, 10, colAmber, { groundY: 9.5, aoStrength: 0.04 });
    }
    // Flanking off-asphalt Zapopan groves at West & East sidewalk landings + twin shade canopies
    for (const [tx, tz, sd] of [[-25, 5.5, 5501], [-25, -5.5, 5502], [25, 5.5, 5503], [25, -5.5, 5504], [-18, 6.2, 5505], [18, 6.2, 5506], [-14, -6.2, 5507], [14, -6.2, 5508]]) {
      mbSteel.addTreeCluster(tx, 0.16, tz, 3, 1.4, 8.2, colDark, colJade, { seed: sd, planter: true, canopyLatSegs: 12, canopyLonSegs: 14 });
    }
    childNodes.push(scene.addNode({ name: "Warm_Amber_LED_Handrails", mesh: grp.index }));
  }

  scene.addNode({ name: "Galerias_Skybridge_Root", children: childNodes, isRoot: true, extras: { shardId: "L55", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "L55", title: "Plaza Galerias Puente Peatonal y Pasarela Elevada Rafael Sanzio", category: "landmark", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "L55_plaza_galerias_puente_peatonal_rafael_sanzio.glb", builderScript: "build_L55.mjs",
    lat: 20.67745, lon: -103.43095, catedralOffsetM: [-8675.9, 0.0, -80.8], yawDeg: 0.0,
    dimensionsM: { widthX: 54.0, heightY: 13.5, depthZ: 16.0 }, uiAccentHex: "#FFB74D",
    parts: ["Galerias_Skybridge_Root", "Sidewalk_Landings_016m_BeveledCurbs", "Grounded_Concrete_Bridge_Piers", "Glazed_Elevator_Cores_Twin", "Accessible_Switchback_Wheelchair_Ramps", "Arched_Steel_Truss_Bridge_Span", "Glass_Balustrades_And_ShadeRibs", "Warm_Amber_LED_Handrails"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built L55_plaza_galerias_puente_peatonal_rafael_sanzio.glb:", JSON.stringify(stats));
}

buildGaleriasSkybridge();
