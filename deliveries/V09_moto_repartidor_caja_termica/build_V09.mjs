#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V09 — Moto Repartidor Tapatío con Mochila Térmica
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Mechanical fidelity (Guadalajara Urban Delivery Motorcycle with Insulated Thermal Cargo Box):
 *   - Tubular_Frame_And_Tank: Welded tubular steel trellis chassis, sculpted teardrop fuel tank,
 *     finned air-cooled engine block & crankcase, rear swingarm, twin coil-over shocks & kickstand
 *   - Front_Fork_And_Fairing: Inverted twin telescopic forks, triple clamp, wide swept handlebars
 *     with grips, mirrors, instrument cluster, front mudguard & angled warm LED headlight fairing
 *   - Spoked_Wheels_And_Tires: Front & rear 17-inch motorcycle tires (r = 0.31 m, exact minY = 0.000)
 *     with 12-spoke alloy rims, ventilated steel brake discs, calipers & rear drive sprocket
 *   - Exhaust_And_Seat: Sculpted stepped black vinyl rider saddle, passenger pegs, swept stainless
 *     exhaust header pipe & angled heat-shielded muffler silencer
 *   - Thermal_Cargo_Delivery_Box: Tubular steel rear luggage rack carrying the iconic tall
 *     Curry-Orange insulated thermal delivery box with reflective amber safety stripes, top lid
 *     zipper seam, corner bumpers & glowing crimson LED rear taillight
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V09_moto_repartidor_caja_termica.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildMotoRepartidor() {
  const scene = new GltfSceneBuilder("V09_Moto_Repartidor_Caja_Termica");

  const matDarkMetal = scene.addMaterial("Chasis_Llantas_Moto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.34,
    roughnessFactor: 0.62,
  });
  const matOrange = scene.addMaterial("Mochila_Y_Tanque_Naranja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.36,
  });
  const matChrome = scene.addMaterial("Horquilla_Escape_Acero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
  });
  const matGlowAmber = scene.addMaterial("Faro_Y_Reflejante_Ambar", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.62, 0.16],
  });
  const matGlowRed = scene.addMaterial("Stop_Trasero_Rojo", {
    baseColorFactor: [0.96, 0.24, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.92, 0.16, 0.08],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCharcoal = hexToLinear("#2A2624");
  const colOrange = hexToLinear("#FF6B00");
  const colGold = hexToLinear("#D8914E");
  const colSteel = hexToLinear("#8A827A");
  const colRedAccent = hexToLinear("#C84B31");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Dimensions: widthX ~0.86 m (handlebars), heightY ~1.52 m (thermal box top), depthZ ~2.18 m (+Z front)
  const wheelR = 0.31;
  const zFrontW = 0.72;
  const zRearW = -0.68;

  // -------------------------------------------------------------------------
  // 1. Tubular_Frame_And_Tank (Trellis frame, engine block, tank, swingarm, kickstand)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Tubular_Frame_And_Tank");
    const mbDark = grp.addPrimitive(matDarkMetal, "trellis_frame_engine_swingarm");
    const mbPaint = grp.addPrimitive(matOrange, "sculpted_fuel_tank");
    const mbChrome = grp.addPrimitive(matChrome, "engine_fins_and_shocks");

    // Welded tubular steel diamond/trellis frame rails connecting steering head to swingarm pivot
    for (const sx of [-0.09, 0.09]) {
      mbDark.addTube([[sx, 0.86, 0.42], [sx * 1.3, 0.72, -0.08], [sx * 1.1, 0.38, -0.18]], 0.022, 7, colCharcoal, { groundY: 0.0 });
      mbDark.addTube([[sx, 0.84, 0.42], [sx * 1.1, 0.38, 0.30], [sx * 1.1, 0.38, -0.18]], 0.020, 7, colCharcoal, { groundY: 0.0 });
      // Rear subframe supporting seat & cargo rack
      mbDark.addTube([[sx * 1.2, 0.72, -0.08], [sx * 1.3, 0.80, -0.92]], 0.018, 6, colCharcoal, { groundY: 0.0 });
      mbDark.addTube([[sx * 1.1, 0.38, -0.18], [sx * 1.2, 0.78, -0.78]], 0.016, 6, colCharcoal, { groundY: 0.0 });
      // Rear twin-spar swingarm connecting pivot to rear axle
      mbDark.addTube([[sx * 1.3, 0.36, -0.18], [sx * 1.4, wheelR, zRearW]], 0.024, 7, colSteel, { groundY: 0.0 });
      // Twin rear coil-over shock absorbers with golden springs
      mbChrome.addTube([[sx * 1.45, wheelR + 0.04, zRearW + 0.04], [sx * 1.35, 0.76, -0.44]], 0.026, 8, colGold, { groundY: 0.0 });
    }

    // Air-cooled single-cylinder 150cc motorcycle engine block + cooling fins + crankcase
    mbDark.addBox(0, 0.42, 0.08, 0.24, 0.22, 0.32, colCharcoal, { groundY: 0.0, aoStrength: 0.34 });
    mbChrome.addCylinder(0, 0.50, 0.14, 0.09, 0.09, 0.22, 12, colSteel, { groundY: 0.0 });
    for (let f = 0; f < 6; f++) {
      mbChrome.addCylinder(0, 0.53 + f * 0.032, 0.14, 0.12, 0.12, 0.012, 12, colSteel, { groundY: 0.0 });
    }
    // Side rider footpegs + lowered kickstand touching cleanly at Y = 0.000
    mbChrome.addTube([[-0.26, 0.32, -0.04], [0.26, 0.32, -0.04]], 0.015, 6, colSteel, { groundY: 0.0 });
    mbDark.addTube([[-0.12, 0.32, -0.14], [-0.26, 0.015, -0.22]], 0.014, 6, colCharcoal, { groundY: 0.0 });

    // Sculpted teardrop commuter fuel tank in bold Curry-Orange + crimson knee-grip fairing pods
    mbPaint.addSphere(0, 0.85, 0.20, 0.18, 0.15, 0.30, 10, 14, colOrange, { groundY: 0.5, aoStrength: 0.20 });
    mbChrome.addCylinder(0, 0.99, 0.24, 0.045, 0.045, 0.025, 12, colSteel, { groundY: 0.8 });
    for (const sx of [-1, 1]) {
      mbPaint.addBox(sx * 0.17, 0.78, 0.30, 0.06, 0.18, 0.24, colRedAccent, { groundY: 0.5 });
    }

    childNodes.push(scene.addNode({ name: "Tubular_Frame_And_Tank", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Front_Fork_And_Fairing (Telescopic forks, handlebars, mirrors, headlight)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Front_Fork_And_Fairing");
    const mbChrome = grp.addPrimitive(matChrome, "telescopic_forks_handlebars");
    const mbDark = grp.addPrimitive(matDarkMetal, "fairing_mudguard_mirrors");
    const mbOrange = grp.addPrimitive(matOrange, "fairing_cowl_accent");
    const mbGlow = grp.addPrimitive(matGlowAmber, "headlight_and_turn_signals");

    // Twin angled telescopic front fork tubes from steering crown to front axle
    for (const sx of [-0.095, 0.095]) {
      mbChrome.addTube([[sx, wheelR, zFrontW], [sx, 0.96, 0.44]], 0.022, 10, colSteel, { groundY: 0.0 });
      mbDark.addTube([[sx, wheelR, zFrontW], [sx, 0.62, 0.59]], 0.028, 10, colCharcoal, { groundY: 0.0 });
    }
    // Triple clamp bridges & wide commuter handlebars with rubber grips + brake levers
    mbDark.addBox(0, 0.94, 0.45, 0.24, 0.04, 0.08, colCharcoal, { groundY: 0.5 });
    mbChrome.addTube([[-0.40, 1.02, 0.34], [-0.14, 1.04, 0.44], [0.14, 1.04, 0.44], [0.40, 1.02, 0.34]], 0.015, 8, colSteel, {
      groundY: 0.8,
    });
    for (const sx of [-1, 1]) {
      mbDark.addTube([[sx * 0.27, 1.025, 0.39], [sx * 0.41, 1.02, 0.33]], 0.022, 8, colCharcoal, { groundY: 0.8 });
      // Stalk rearview mirrors
      mbDark.addTube([[sx * 0.24, 1.04, 0.42], [sx * 0.34, 1.22, 0.44]], 0.009, 5, colCharcoal, { groundY: 0.8 });
      mbDark.addBox(sx * 0.36, 1.24, 0.44, 0.12, 0.07, 0.03, colCharcoal, { groundY: 1.0 });
    }

    // Angled streetfighter front headlight cowl, clear windscreen visor & glowing warm LED headlamp
    mbOrange.addBox(0, 0.86, 0.58, 0.26, 0.24, 0.16, colOrange, { groundY: 0.5 });
    mbDark.addBox(0, 1.02, 0.52, 0.22, 0.16, 0.04, colCharcoal, { groundY: 0.8 });
    mbGlow.addBox(0, 0.84, 0.67, 0.20, 0.14, 0.03, colAmber, { groundY: 0.5, aoStrength: 0.04 });
    for (const sx of [-0.16, 0.16]) {
      mbGlow.addSphere(sx, 0.86, 0.60, 0.032, 0.025, 0.032, 6, 8, colAmber, { groundY: 0.5, aoStrength: 0.04 });
    }

    // Arched front wheel fender mudguard hugging front tire
    const fPts = [];
    for (let i = 0; i <= 10; i++) {
      const a = 0.45 + ((Math.PI - 0.9) * i) / 10;
      fPts.push([0, wheelR + 0.35 * Math.sin(a), zFrontW + 0.35 * Math.cos(a)]);
    }
    mbOrange.addTube(fPts, 0.068, 7, colRedAccent, { groundY: 0.0 });

    childNodes.push(scene.addNode({ name: "Front_Fork_And_Fairing", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Spoked_Wheels_And_Tires (Front & rear 12-spoke wheels, exact minY = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Spoked_Wheels_And_Tires");
    const mbTire = grp.addPrimitive(matDarkMetal, "moto_rubber_tires");
    const mbRim = grp.addPrimitive(matChrome, "spoked_alloy_rims_discs");

    const addMotoWheel = (wz, tireR) => {
      const segs = 28;
      const cR = wheelR - tireR; // lowest point = wheelR - cR - tireR = 0.0000 m!
      const pts = [];
      const rimPts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (TAU * i) / segs;
        pts.push([0, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
        rimPts.push([0, wheelR + (cR - tireR * 0.72) * Math.sin(a), wz + (cR - tireR * 0.72) * Math.cos(a)]);
      }
      mbTire.addTube(pts, tireR, 12, colCharcoal, { groundY: 0.0, aoStrength: 0.36 });
      mbRim.addTube(rimPts, tireR * 0.42, 8, colSteel, { groundY: 0.0 });
      // Central hub & ventilated steel brake disc rotor + rear chain sprocket
      mbRim.addTube([[-0.08, wheelR, wz], [0.08, wheelR, wz]], 0.048, 12, colSteel, { groundY: 0.0 });
      mbRim.addTube([[0.055, wheelR, wz], [0.070, wheelR, wz]], 0.135, 18, colSteel, { groundY: 0.0 });
      mbTire.addBox(0.065, wheelR + 0.11, wz - 0.08, 0.045, 0.08, 0.08, colGold, { groundY: 0.0 });
      // 12 Crisp radial alloy wheel spokes
      for (let s = 0; s < 12; s++) {
        const a = (TAU * s) / 12;
        const rSp = cR - tireR * 0.65;
        mbRim.addTube([[0, wheelR, wz], [0, wheelR + rSp * Math.sin(a), wz + rSp * Math.cos(a)]], 0.011, 5, colSteel, { groundY: 0.0 });
      }
    };

    addMotoWheel(zFrontW, 0.058);
    addMotoWheel(zRearW, 0.068);
    // Drive chain linking engine sprocket to rear wheel sprocket
    mbTire.addTube([[-0.08, 0.38, -0.04], [-0.08, wheelR + 0.08, zRearW]], 0.014, 5, colCharcoal, { groundY: 0.0 });
    mbTire.addTube([[-0.08, 0.32, -0.04], [-0.08, wheelR - 0.08, zRearW]], 0.014, 5, colCharcoal, { groundY: 0.0 });

    childNodes.push(scene.addNode({ name: "Spoked_Wheels_And_Tires", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Exhaust_And_Seat (Stepped commuter saddle + swept stainless muffler)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Exhaust_And_Seat");
    const mbDark = grp.addPrimitive(matDarkMetal, "stepped_rider_seat");
    const mbChrome = grp.addPrimitive(matChrome, "exhaust_header_and_muffler");

    // Sculpted stepped rider saddle (Z = -0.52 .. +0.02 m)
    mbDark.addBox(0, 0.78, -0.22, 0.28, 0.12, 0.56, colCharcoal, { groundY: 0.5, aoStrength: 0.28 });
    mbDark.addSphere(0, 0.81, -0.18, 0.145, 0.075, 0.28, 7, 10, colCharcoal, { groundY: 0.5 });

    // Sweeping stainless exhaust header pipe from cylinder head down beneath engine & up into angled canister muffler
    mbChrome.addTube(
      [[0.02, 0.56, 0.26], [0.10, 0.36, 0.30], [0.16, 0.26, 0.02], [0.18, 0.32, -0.34], [0.19, 0.44, -0.82]],
      0.024,
      8,
      colSteel,
      { groundY: 0.0 }
    );
    // Angled matte-black exhaust muffler canister with chrome heat shield & endcap
    mbDark.addTube([[0.185, 0.35, -0.44], [0.20, 0.48, -0.92]], 0.056, 12, colCharcoal, { groundY: 0.0 });
    mbChrome.addTube([[0.21, 0.39, -0.52], [0.22, 0.47, -0.82]], 0.032, 8, colSteel, { groundY: 0.0 });

    childNodes.push(scene.addNode({ name: "Exhaust_And_Seat", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Thermal_Cargo_Delivery_Box (Tall Curry-Orange insulated delivery backpack!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Thermal_Cargo_Delivery_Box");
    const mbRack = grp.addPrimitive(matDarkMetal, "rear_tubular_cargo_rack");
    const mbBox = grp.addPrimitive(matOrange, "orange_thermal_delivery_box");
    const mbAmber = grp.addPrimitive(matGlowAmber, "reflective_safety_stripes");
    const mbTail = grp.addPrimitive(matGlowRed, "rear_taillight_assembly");

    // Heavy welded steel delivery rack supporting cargo box over rear wheel (Z = -1.04 .. -0.46 m)
    const rY = 0.84;
    mbRack.addTube(
      [[-0.26, rY, -0.48], [0.26, rY, -0.48], [0.26, rY, -1.06], [-0.26, rY, -1.06], [-0.26, rY, -0.48]],
      0.016,
      6,
      colCharcoal,
      { groundY: 0.5 }
    );
    for (const sx of [-0.22, 0.22]) {
      mbRack.addTube([[sx, 0.58, -0.52], [sx, rY, -0.96]], 0.015, 6, colCharcoal, { groundY: 0.4 });
    }

    // Iconic tall Curry-Orange insulated thermal delivery box (0.50 x 0.62 x 0.52 m, top Y = 1.48 m!)
    const bx = 0.0, by = 1.16, bz = -0.78;
    mbBox.addBox(bx, by, bz, 0.50, 0.60, 0.52, colOrange, { groundY: 0.8, aoStrength: 0.20 });
    // Slightly overhanging top insulated zipper lid & black reinforced corner piping
    mbBox.addBox(bx, by + 0.31, bz, 0.52, 0.06, 0.54, colRedAccent, { groundY: 0.8 });
    mbRack.addBox(bx, by + 0.27, bz, 0.525, 0.03, 0.545, colCharcoal, { groundY: 0.8 });
    // High-visibility warm amber reflective safety bands wrapping all 4 sides of delivery box
    mbAmber.addBox(bx, by - 0.16, bz, 0.515, 0.075, 0.535, colAmber, { groundY: 0.8, aoStrength: 0.04 });
    mbAmber.addBox(bx, by + 0.14, bz - 0.265, 0.36, 0.14, 0.02, colAmber, { groundY: 0.8, aoStrength: 0.04 });
    // Side cup-holder mesh pockets & reinforced carry straps
    for (const sx of [-0.26, 0.26]) {
      mbRack.addBox(sx, by - 0.06, bz, 0.03, 0.22, 0.34, colCharcoal, { groundY: 0.8 });
    }

    // Rear mudguard, license plate bracket & glowing crimson LED brake light under rack
    mbRack.addBox(0, 0.68, -0.98, 0.18, 0.24, 0.04, colCharcoal, { groundY: 0.4 });
    mbTail.addBox(0, 0.78, -1.02, 0.16, 0.07, 0.04, colRedAccent, { groundY: 0.4, aoStrength: 0.04 });

    childNodes.push(scene.addNode({ name: "Thermal_Cargo_Delivery_Box", mesh: grp.index }));
  }

  scene.addNode({
    name: "MotoDelivery_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "V09",
      vehicleType: "Guadalajara Urban Delivery Motorcycle",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "V09",
    title: "Moto Repartidor Tapatío con Mochila Térmica",
    category: "vehicle",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "V09_moto_repartidor_caja_termica.glb",
    builderScript: "build_V09.mjs",
    lat: 20.67672,
    lon: -103.3475,
    catedralOffsetM: [0.0, 0.0, 0.0],
    yawDeg: 0.0,
    dimensionsM: { widthX: 0.9, heightY: 1.55, depthZ: 2.25 },
    uiAccentHex: "#FF6B00",
    parts: [
      "MotoDelivery_Root",
      "Tubular_Frame_And_Tank",
      "Front_Fork_And_Fairing",
      "Spoked_Wheels_And_Tires",
      "Exhaust_And_Seat",
      "Thermal_Cargo_Delivery_Box",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V09_moto_repartidor_caja_termica.glb:", JSON.stringify(stats));
}

buildMotoRepartidor();
