#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: A14 — Locomotora Diésel Ferromex Av Inglaterra
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "A14_locomotora_diesel_ferromex_av_inglaterra.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildFerromexLocomotive() {
  const scene = new GltfSceneBuilder("A14_Locomotora_Diesel_Ferromex_Av_Inglaterra");

  const matRed = scene.addMaterial("Carroceria_Ferromex_Rojo_A14", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.22, roughnessFactor: 0.34 });
  const matDark = scene.addMaterial("Bogies_Chasis_Acero_A14", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.42, roughnessFactor: 0.62 });
  const matSteel = scene.addMaterial("Pasamanos_Ruedas_Ferromex_A14", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.28 });
  const matGlass = scene.addMaterial("Cabina_Maquinista_A14", { baseColorFactor: [0.16, 0.15, 0.14, 0.56], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Faros_Ditch_Ferromex_A14", { baseColorFactor: [1, 0.94, 0.66, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.72, 0.22] });

  const colIvory = hexToLinear("#F2EFEA");
  const colCrimson = hexToLinear("#C83226");
  const colAmber = hexToLinear("#FFB74D");
  const colDark = hexToLinear("#2E2C2A");
  const colGold = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colSteel = hexToLinear("#D4D0C8");

  const childNodes = [];
  // Dimensions: widthX 3.12, heightY 4.65, depthZ 21.4 (-10.7..+10.7) — Iconic GE ES44AC / SD70ACe Ferromex Av. Inglaterra heavy diesel-electric freight locomotive in Crimson/Green/Ivory livery!

  // 1. Bogies_Wheels_Or_Skids (TWO massive 3-axle / 6-wheel Co-Co railroad trucks = 12 flanged steel locomotive wheels resting at Y=0.000 + coil springs & traction motors!)
  {
    const grp = scene.createMeshGroup("Bogies_Wheels_Or_Skids");
    const mbSteel = grp.addPrimitive(matSteel, "locomotive_12_steel_wheels");
    const mbDark = grp.addPrimitive(matDark, "locomotive_coco_trucks_and_springs");

    const wheelR = 0.53;
    for (const truckZ of [-6.0, 5.8]) {
      for (const sx of [-1.06, 1.06]) mbDark.addBox(sx, 0.68, truckZ, 0.26, 0.56, 4.65, colDark, { groundY: 0.4 });
      mbDark.addBox(0, 0.72, truckZ, 1.95, 0.48, 3.85, colDark, { groundY: 0.4 });
      for (const dz of [-1.65, 0.0, 1.65]) {
        const wz = truckZ + dz;
        mbSteel.addTube([[-0.96, wheelR, wz], [0.96, wheelR, wz]], 0.12, 24, colDark, { groundY: 0.4 });
        for (const sx of [-0.78, 0.78]) {
          // High-detail sculpted railway steel wheel rim + thick tread tire + inner flange + brake shoes + spokes!
          const rimPts = [];
          for (let i = 0; i <= 48; i++) {
            const a = (TAU * i) / 48;
            rimPts.push([sx, wheelR + 0.45 * Math.sin(a), wz + 0.45 * Math.cos(a)]);
          }
          mbSteel.addTube(rimPts, 0.08, 22, colSteel, { groundY: 0.0 });
          const flPts = [];
          for (let i = 0; i <= 44; i++) {
            const a = (TAU * i) / 44;
            flPts.push([sx - (sx > 0 ? 0.075 : -0.075), wheelR + 0.49 * Math.sin(a), wz + 0.49 * Math.cos(a)]);
          }
          mbSteel.addTube(flPts, 0.04, 16, colSteel, { groundY: 0.0 });
          mbSteel.addTube([[sx - 0.07, wheelR, wz], [sx + 0.07, wheelR, wz]], 0.42, 36, colDark, { groundY: 0.08 });
          mbDark.addCylinder(sx * 1.38, 0.42, wz, 0.14, 0.14, 0.34, 22, colAmber, { groundY: 0.4 });
          // Heavy brake caliper & traction motor housing per wheel
          mbDark.addBox(sx, wheelR, wz + 0.56, 0.22, 0.34, 0.14, colDark, { groundY: 0.3 });
          mbDark.addCylinder(sx * 0.48, 0.42, wz - 0.32, 0.22, 0.22, 0.42, 20, colDark, { groundY: 0.3 });
        }
      }
      // Helical heavy locomotive suspension coil springs (8 triple-turn helical coils per truck!)
      for (const sx of [-1.06, 1.06]) {
        for (const spz of [-0.92, -0.58, 0.58, 0.92]) {
          const coilPts = [];
          for (let c = 0; c <= 28; c++) {
            const a = (TAU * 3.5 * c) / 28;
            coilPts.push([sx + 0.10 * Math.cos(a), 0.45 + (0.50 * c) / 28, truckZ + spz + 0.10 * Math.sin(a)]);
          }
          mbSteel.addTube(coilPts, 0.026, 10, colGold, { groundY: 0.4 });
        }
      }
    }
    childNodes.push(scene.addNode({ name: "Bogies_Wheels_Or_Skids", mesh: grp.index }));
  }

  // 2. Lead_Module_Chassis (Heavy steel underframe deck, angled snowplow pilot, knuckle coupler, 4,800-gal diesel tank & wide-nose safety cab!)
  {
    const grp = scene.createMeshGroup("Lead_Module_Chassis");
    const mbRed = grp.addPrimitive(matRed, "ferromex_wide_nose_cab");
    const mbDark = grp.addPrimitive(matDark, "locomotive_frame_plow_fueltank");
    const mbSteel = grp.addPrimitive(matSteel, "locomotive_handrails_and_steps");

    // 20.6m Heavy I-beam steel deck sill + high-vis amber frame stripe + central 4,800-gal belly fuel tank & air reservoirs!
    mbDark.addBox(0, 1.38, 0, 3.04, 0.46, 20.6, colDark, { groundY: 1.15 });
    mbRed.addBox(0, 1.48, 0, 3.08, 0.16, 20.64, colAmber, { groundY: 1.4 });
    mbDark.addBox(0, 0.78, -0.1, 2.24, 0.92, 6.2, colDark, { groundY: 0.3 }); // Belly diesel tank!
    for (const sx of [-1.18, 1.18]) mbSteel.addTube([[sx, 0.92, -2.6], [sx, 0.92, 2.4]], 0.18, 18, colSteel, { groundY: 0.7 }); // Compressed air brake tanks!
    // Front angled steel anti-climber & snowplow cowcatcher + knuckle coupler (Z = +10.45 m)
    mbDark.addBox(0, 0.78, 10.22, 2.94, 0.88, 0.45, colDark, { groundY: 0.34 });
    mbSteel.addBox(0, 0.98, 10.60, 0.42, 0.34, 0.48, colSteel, { groundY: 0.8 });
    // Iconic Ferromex Wide-Nose North American Safety Cab (Z = +5.2..+9.4 m, Y = 1.6..4.45 m) in Crimson, Emerald Green & Ivory!
    mbRed.addBox(0, 2.38, 8.25, 2.65, 1.54, 2.25, colCrimson, { groundY: 1.6 }); // Sloped short safety nose
    mbRed.addBox(0, 2.45, 9.38, 2.25, 0.45, 0.16, colJade, { groundY: 2.2 });    // Ferromex nose stripe
    mbRed.addBox(0, 3.02, 6.15, 2.96, 2.76, 2.65, colCrimson, { groundY: 1.6 }); // Tall operator cab body
    mbRed.addBox(0, 2.65, 6.15, 2.99, 0.56, 2.68, colIvory, { groundY: 2.3 });   // Iconic white Ferromex cab stripe!
    mbRed.addBox(0, 2.20, 6.15, 2.99, 0.36, 2.68, colJade, { groundY: 2.0 });    // Iconic green Ferromex lower band!
    // Tubular yellow safety walkway handrails & corner boarding ladders running the full 20.6m perimeter!
    for (const sx of [-1.46, 1.46]) {
      mbSteel.addTube([[sx, 2.68, -10.1], [sx, 2.68, 10.1]], 0.032, 10, colAmber, { groundY: 2.6 });
      mbSteel.addTube([[sx, 2.18, -10.1], [sx, 2.18, 10.1]], 0.026, 10, colAmber, { groundY: 2.1 });
      for (let z = -10.0; z <= 10.0; z += 1.65) mbSteel.addCylinder(sx, 1.58, z, 0.024, 0.024, 1.12, 8, colAmber, { groundY: 1.58 });
    }
    childNodes.push(scene.addNode({ name: "Lead_Module_Chassis", mesh: grp.index }));
  }

  // 3. Articulated_Bellows_Or_Fuselage (Long 4,400 HP V12 Diesel Engine Long Hood with Side Inspection Doors & Dynamic Brake Bulge!)
  {
    const grp = scene.createMeshGroup("Articulated_Bellows_Or_Fuselage");
    const mbRed = grp.addPrimitive(matRed, "locomotive_diesel_long_hood");
    const mbDark = grp.addPrimitive(matDark, "locomotive_engine_doors_louvers");

    mbRed.addBox(0, 2.98, -0.65, 2.16, 2.74, 11.2, colCrimson, { groundY: 1.6 });
    mbRed.addBox(0, 2.65, -0.65, 2.20, 0.52, 11.24, colIvory, { groundY: 2.3 });
    mbRed.addBox(0, 2.22, -0.65, 2.20, 0.34, 11.24, colJade, { groundY: 2.0 });
    for (const sx of [-1.09, 1.09]) {
      for (let z = -5.6; z <= 4.4; z += 0.92) mbDark.addBox(sx, 2.98, z, 0.04, 2.32, 0.06, colDark, { groundY: 1.8 });
    }
    childNodes.push(scene.addNode({ name: "Articulated_Bellows_Or_Fuselage", mesh: grp.index }));
  }

  // 4. Trailing_Module_Or_Tail (Flared GE "Batwing" Radiator Fan Section at Rear + Rear Anti-Climber & Coupler!)
  {
    const grp = scene.createMeshGroup("Trailing_Module_Or_Tail");
    const mbRed = grp.addPrimitive(matRed, "ferromex_flared_radiator_wings");
    const mbDark = grp.addPrimitive(matDark, "radiator_intake_grilles_coupler");

    mbRed.addBox(0, 3.02, -7.85, 2.26, 2.76, 3.65, colCrimson, { groundY: 1.6 });
    // Iconic flared GE Evolution Series radiator wings overhanging upper rear hood!
    mbRed.addBox(0, 3.88, -7.85, 2.86, 0.96, 3.55, colJade, { groundY: 3.4 });
    for (const sx of [-1.45, 1.45]) {
      for (let g = 0; g < 8; g++) mbDark.addBox(sx, 3.50 + g * 0.11, -7.85, 0.06, 0.05, 3.2, colDark, { groundY: 3.4 });
    }
    mbDark.addBox(0, 0.98, -10.58, 0.42, 0.34, 0.48, colSteel, { groundY: 0.8 });
    childNodes.push(scene.addNode({ name: "Trailing_Module_Or_Tail", mesh: grp.index }));
  }

  // 5. Cabin_Glazing_And_Doors (Angled twin-pane wide-cab windshields & sliding engineer side windows!)
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_And_Doors");
    const mbGlass = grp.addPrimitive(matGlass, "locomotive_cab_glazing");
    for (const sx of [-0.68, 0.68]) mbGlass.addBox(sx, 3.68, 7.52, 1.05, 0.72, 0.06, [0.16, 0.15, 0.14, 0.52], { groundY: 3.2 });
    for (const sx of [-1.50, 1.50]) mbGlass.addBox(sx, 3.68, 6.15, 0.05, 0.72, 1.85, [0.16, 0.15, 0.14, 0.50], { groundY: 3.2 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_And_Doors", mesh: grp.index }));
  }

  // 6. Roof_Pantograph_Rotors_Or_HVAC (5-Chime Nathan AirChime Train Horn, Diesel Exhaust Stack, AC Pod & Dual Roof Radiator Fans!)
  {
    const grp = scene.createMeshGroup("Roof_Pantograph_Rotors_Or_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "airhorn_exhaust_and_fans");
    const mbDark = grp.addPrimitive(matDark, "radiator_fan_shrouds");

    // Diesel turbocharger exhaust stack + dynamic brake grid blisters
    mbDark.addBox(0, 4.48, 0.85, 0.78, 0.34, 1.45, colDark, { groundY: 4.3 });
    // Iconic 5-chime brass locomotive air horn atop cab roof (Y = 4.55 m)!
    for (let h = -2; h <= 2; h++) mbSteel.addTube([[h * 0.14, 4.56, 5.45], [h * 0.14, 4.56, 5.85 + Math.abs(h) * 0.08]], 0.055, 12, colGold, { groundY: 4.4 });
    // Twin huge circular rooftop radiator cooling fans over rear radiator section!
    for (const fz of [-8.8, -7.0, -5.2]) {
      mbDark.addRing(0, 4.38, fz, 0.72, 0.88, 0.22, 36, colDark, { groundY: 4.3 });
      for (let b = 0; b < 10; b++) {
        const a = (TAU * b) / 10;
        mbSteel.addTube([[0, 4.46, fz], [0.68 * Math.cos(a), 4.46, fz + 0.68 * Math.sin(a)]], 0.04, 12, colSteel, { groundY: 4.4 });
      }
    }
    childNodes.push(scene.addNode({ name: "Roof_Pantograph_Rotors_Or_HVAC", mesh: grp.index }));
  }

  // 7. LED_Destination_And_Lamps (Twin high-intensity nose headlights, alternating ditch lights, illuminated numberboards & roof beacon!)
  {
    const grp = scene.createMeshGroup("LED_Destination_And_Lamps");
    const mbAmber = grp.addPrimitive(matAmber, "locomotive_headlamps_ditch_boards");

    // Classic triangular North American locomotive headlight + twin ditch lights pattern!
    mbAmber.addBox(0, 3.05, 9.42, 0.48, 0.24, 0.06, colIvory, { groundY: 2.9, aoStrength: 0.04 });
    for (const sx of [-0.95, 0.95]) {
      mbAmber.addSphere(sx, 1.88, 10.18, 0.13, 0.13, 0.06, 12, 16, colIvory, { groundY: 1.7, aoStrength: 0.04 }); // Ditch lights!
      mbAmber.addBox(sx * 0.78, 4.18, 7.52, 0.68, 0.22, 0.06, colAmber, { groundY: 4.0, aoStrength: 0.04 });     // Illuminated cab numberboards!
    }
    mbAmber.addCylinder(0, 4.42, 6.45, 0.12, 0.10, 0.24, 16, colOrange, { groundY: 4.3, aoStrength: 0.04 });
    mbAmber.addBox(0, 3.85, -9.72, 0.44, 0.22, 0.06, colCrimson, { groundY: 3.6, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "LED_Destination_And_Lamps", mesh: grp.index }));
  }

  scene.addNode({ name: "A14_Root", children: childNodes, isRoot: true, extras: { shardId: "A14", operator: "Ferromex GDL", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "A14", title: "Locomotora Diesel Ferromex Av Inglaterra", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "A14_locomotora_diesel_ferromex_av_inglaterra.glb", builderScript: "build_A14.mjs",
    lat: 20.6767, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 2.2], yawDeg: 0.0,
    dimensionsM: { widthX: 3.12, heightY: 4.65, depthZ: 21.4 }, uiAccentHex: "#FFB74D",
    parts: ["A14_Root", "Lead_Module_Chassis", "Articulated_Bellows_Or_Fuselage", "Trailing_Module_Or_Tail", "Bogies_Wheels_Or_Skids", "Cabin_Glazing_And_Doors", "Roof_Pantograph_Rotors_Or_HVAC", "LED_Destination_And_Lamps"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built A14_locomotora_diesel_ferromex_av_inglaterra.glb:", JSON.stringify(stats));
}

buildFerromexLocomotive();
