#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V41 — Moto Repartidor Tapatío Caja Térmica Naranja
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V41_moto_repartidor_tapatio_caja_termica_naranja.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildDeliveryMotorcycle() {
  const scene = new GltfSceneBuilder("V41_Moto_Repartidor_Tapatio_Caja_Termica_Naranja");

  const matOrange = scene.addMaterial("Caja_Termica_Naranja_V41", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.34 });
  const matPaint = scene.addMaterial("Tanque_Salpicaderas_V41", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.32, roughnessFactor: 0.24 });
  const matChrome = scene.addMaterial("Horquilla_Escape_Rines_V41", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.90, roughnessFactor: 0.18 });
  const matDark = scene.addMaterial("Llantas_Motor_Asiento_V41", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.20, roughnessFactor: 0.72 });
  const matGlass = scene.addMaterial("Parabrisas_Espejos_V41", { baseColorFactor: [0.22, 0.20, 0.18, 0.46], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matHead = scene.addMaterial("Faro_Moto_Ambar_V41", { baseColorFactor: [1, 0.94, 0.74, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.72, 0.24] });
  const matTail = scene.addMaterial("Stop_Moto_Rojo_V41", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.96, 0.14, 0.06] });

  const colWhite = hexToLinear("#E8E5DF");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colDark = hexToLinear("#2A2826");
  const colGold = hexToLinear("#D8914E");
  const colRed = hexToLinear("#B83B28");
  const colChrome = hexToLinear("#E0DCD4");

  const childNodes = [];
  // Dimensions: widthX 0.88, heightY 1.38, depthZ 2.15 (-1.07..+1.07) — Classic Guadalajara 150cc courier delivery motorcycle with iconic orange insulated thermal food box!
  const wheelR = 0.305, tireR = 0.065, cR = wheelR - tireR;
  const zFront = 0.68, zRear = -0.64;

  // 1. Chassis_Body_Shell (Tubular steel trellis frame, sculpted fuel tank, air-cooled 150cc finned engine block, chrome muffler, rear steel rack & Iconic Orange Thermal Delivery Box!)
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbOrange = grp.addPrimitive(matOrange, "moto_thermal_orange_box");
    const mbPaint = grp.addPrimitive(matPaint, "moto_tank_fenders_sidepanels");
    const mbChrome = grp.addPrimitive(matChrome, "moto_forks_exhaust_rack");
    const mbDark = grp.addPrimitive(matDark, "moto_finned_150cc_engine_frame");

    // Sculpted teardrop fuel tank (Y = 0.78, Z = +0.18) + painted front & rear fenders
    mbPaint.addSphere(0, 0.78, 0.18, 0.165, 0.145, 0.28, 22, 32, colJade, { groundY: 0.6 });
    mbPaint.addBox(0, 0.64, -0.18, 0.24, 0.18, 0.36, colDark, { groundY: 0.5 });
    // Tubular steel cradle frame + rear swingarm + twin rear coil-over shock absorbers!
    for (const sx of [-0.11, 0.11]) {
      mbDark.addTube([[sx, 0.86, 0.44], [sx, 0.56, 0.30], [sx, 0.34, 0.02], [sx, 0.68, -0.22], [sx, 0.86, 0.44]], 0.018, 12, colDark, { groundY: 0.3 });
      mbDark.addTube([[sx, 0.36, -0.14], [sx, wheelR, zRear]], 0.022, 12, colDark, { groundY: 0.3 });
      // Twin helical rear suspension coil springs!
      const coilPts = [];
      for (let c = 0; c <= 28; c++) {
        const a = (TAU * 5 * c) / 28, u = c / 28;
        coilPts.push([sx * 1.15 + 0.024 * Math.cos(a), wheelR + 0.04 + u * 0.36, zRear + 0.02 + u * 0.18 + 0.024 * Math.sin(a)]);
      }
      mbChrome.addTube(coilPts, 0.008, 8, colGold, { groundY: 0.3 });
      // Telescopic inverted chrome front forks!
      mbChrome.addTube([[sx * 0.85, wheelR, zFront], [sx * 0.85, 0.96, 0.46]], 0.024, 16, colChrome, { groundY: 0.3 });
    }
    // Finned 150cc air-cooled single-cylinder engine block + swept chrome megaphone exhaust pipe!
    mbDark.addBox(0, 0.44, 0.06, 0.24, 0.24, 0.26, colDark, { groundY: 0.35 });
    for (let f = 0; f < 7; f++) mbChrome.addBox(0, 0.50 + f * 0.026, 0.10, 0.18, 0.010, 0.18, colChrome, { groundY: 0.45 });
    mbChrome.addTube([[0.09, 0.54, 0.16], [0.14, 0.28, 0.05], [0.17, 0.32, -0.45], [0.18, 0.40, -0.82]], 0.036, 18, colChrome, { groundY: 0.25 });
    // Heavy steel rear delivery cargo rack + ICONIC BRIGHT ORANGE INSULATED THERMAL COURIER BOX ("Caja Térmica Naranja")!
    for (const sx of [-0.22, 0.22]) mbChrome.addTube([[sx, 0.72, -0.42], [sx, 0.72, -0.98], [sx, 0.36, zRear]], 0.016, 10, colDark, { groundY: 0.3 });
    mbOrange.addBox(0, 1.06, -0.68, 0.56, 0.58, 0.56, colOrange, { groundY: 0.76 });
    mbOrange.addBox(0, 1.35, -0.68, 0.58, 0.08, 0.58, shadeColor(colOrange, 0.86), { groundY: 1.3 }); // Insulated top lid
    mbChrome.addBox(0, 1.06, -0.97, 0.48, 0.10, 0.02, colWhite, { groundY: 0.9 }); // High-vis reflective courier strip!
    for (const sx of [-0.285, 0.285]) mbChrome.addBox(sx, 1.06, -0.68, 0.02, 0.10, 0.48, colWhite, { groundY: 0.9 });
    // Front & rear sculpted curved mudguards
    for (const [mz, a0, a1] of [[zFront, 0.7, 2.3], [zRear, 0.9, 2.5]]) {
      const fPts = [];
      for (let i = 0; i <= 16; i++) {
        const a = a0 + ((a1 - a0) * i) / 16;
        fPts.push([0, wheelR + 0.345 * Math.sin(a), mz + 0.345 * Math.cos(a)]);
      }
      mbPaint.addTube(fPts, 0.055, 14, colJade, { groundY: 0.3 });
    }
    // Kickstand supporting parked bike on left side
    mbChrome.addTube([[-0.11, 0.32, -0.10], [-0.24, 0.01, -0.16]], 0.014, 10, colDark, { groundY: 0.0 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim (Compact tinted courier handlebar flyscreen & round chrome rearview mirrors!)
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "moto_flyscreen_and_mirrors");
    const mbChrome = grp.addPrimitive(matChrome, "moto_mirror_stalks");
    mbGlass.addFlatQuad([-0.18, 0.96, 0.56], [0.18, 0.96, 0.56], [0.15, 1.24, 0.44], [-0.15, 1.24, 0.44], [0.22, 0.20, 0.18, 0.44], { groundY: 0.95 });
    for (const sx of [-0.34, 0.34]) {
      mbChrome.addTube([[sx * 0.78, 0.98, 0.42], [sx, 1.16, 0.44]], 0.009, 10, colChrome, { groundY: 0.95 });
      mbGlass.addSphere(sx, 1.18, 0.44, 0.055, 0.045, 0.018, 10, 14, [0.22, 0.20, 0.18, 0.6], { groundY: 1.1 });
    }
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash (Sculpted ribbed rider saddle, handlebars with rubber grips, phone GPS mount & twin analog gauges!)
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbDark = grp.addPrimitive(matDark, "moto_saddle_and_grips");
    const mbChrome = grp.addPrimitive(matChrome, "moto_handlebars_and_gauges");
    mbDark.addBox(0, 0.75, -0.20, 0.24, 0.12, 0.46, colDark, { groundY: 0.68 });
    mbChrome.addTube([[-0.42, 0.98, 0.36], [-0.22, 0.98, 0.44], [0.22, 0.98, 0.44], [0.42, 0.98, 0.36]], 0.016, 14, colChrome, { groundY: 0.95 });
    for (const sx of [-0.36, 0.36]) mbDark.addTube([[sx * 0.85, 0.98, 0.39], [sx * 1.18, 0.98, 0.35]], 0.022, 12, colDark, { groundY: 0.95 });
    // Twin round speedometer/tachometer gauges + courier handlebar phone mount!
    for (const gx of [-0.06, 0.06]) mbChrome.addCylinder(gx, 0.98, 0.50, 0.042, 0.042, 0.04, 16, colChrome, { groundY: 0.95 });
    mbDark.addBox(0.14, 1.05, 0.44, 0.075, 0.13, 0.018, colOrange, { groundY: 1.0 }); // Courier GPS phone mount!
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  // 4-7. Four required wheel nodes forming ultra-crisp 2-wheel motorcycle front & rear tire/rim/spoke/brake/sprocket assemblies centered at X=0!
  // WheelFL: Front Tire + Rim + Tread Lugs (grounded at Y=0.000)
  {
    const grp = scene.createMeshGroup("WheelFL");
    const mbTire = grp.addPrimitive(matDark, "front_moto_tire");
    const mbRim = grp.addPrimitive(matChrome, "front_moto_rim");
    const pts = [];
    for (let i = 0; i <= 72; i++) {
      const a = (TAU * i) / 72;
      pts.push([0, wheelR + cR * Math.sin(a), zFront + cR * Math.cos(a)]);
    }
    mbTire.addTube(pts, tireR, 36, colDark, { groundY: 0.0, aoStrength: 0.36 });
    for (let t = 0; t < 44; t++) {
      const a = (TAU * t) / 44;
      const ly = wheelR + (wheelR - 0.008) * Math.sin(a);
      if (ly < 0.018) continue;
      mbTire.addBox(0, ly, zFront + (wheelR - 0.008) * Math.cos(a), 0.10, 0.012, 0.026, shadeColor(colDark, 0.84), { groundY: 0.0 });
    }
    mbRim.addTube(pts.map(([x, y, z]) => [x, wheelR + (y - wheelR) * 0.90, zFront + (z - zFront) * 0.90]), 0.022, 20, colChrome, { groundY: 0.05 });
    childNodes.push(scene.addNode({ name: "WheelFL", mesh: grp.index }));
  }
  // WheelFR: Front Hub, 24 Wire Spokes, Ventilated Disc Brake Rotor & Caliper!
  {
    const grp = scene.createMeshGroup("WheelFR");
    const mbChrome = grp.addPrimitive(matChrome, "front_spokes_hub_rotor");
    const mbOrange = grp.addPrimitive(matOrange, "front_brake_caliper");
    mbChrome.addTube([[-0.075, wheelR, zFront], [0.075, wheelR, zFront]], 0.045, 24, colChrome, { groundY: 0.1 });
    mbChrome.addTube([[0.052, wheelR, zFront], [0.064, wheelR, zFront]], 0.135, 36, colChrome, { groundY: 0.1 });
    mbOrange.addBox(0.062, wheelR + 0.05, zFront - 0.11, 0.04, 0.075, 0.055, colGold, { groundY: 0.2 });
    for (let sp = 0; sp < 24; sp++) {
      const a = (TAU * sp) / 24;
      const sx = sp % 2 === 0 ? -0.04 : 0.04;
      mbChrome.addTube([[sx, wheelR, zFront], [0, wheelR + 0.215 * Math.sin(a), zFront + 0.215 * Math.cos(a)]], 0.0055, 8, colChrome, { groundY: 0.1 });
    }
    childNodes.push(scene.addNode({ name: "WheelFR", mesh: grp.index }));
  }
  // WheelRL: Rear Tire + Rim + Tread Lugs (grounded at Y=0.000)
  {
    const grp = scene.createMeshGroup("WheelRL");
    const mbTire = grp.addPrimitive(matDark, "rear_moto_tire");
    const mbRim = grp.addPrimitive(matChrome, "rear_moto_rim");
    const pts = [];
    for (let i = 0; i <= 72; i++) {
      const a = (TAU * i) / 72;
      pts.push([0, wheelR + cR * Math.sin(a), zRear + cR * Math.cos(a)]);
    }
    mbTire.addTube(pts, tireR * 1.12, 36, colDark, { groundY: 0.0, aoStrength: 0.36 });
    for (let t = 0; t < 44; t++) {
      const a = (TAU * t) / 44;
      const ly = wheelR + (wheelR - 0.008) * Math.sin(a);
      if (ly < 0.018) continue;
      mbTire.addBox(0, ly, zRear + (wheelR - 0.008) * Math.cos(a), 0.12, 0.012, 0.026, shadeColor(colDark, 0.84), { groundY: 0.0 });
    }
    mbRim.addTube(pts.map(([x, y, z]) => [x, wheelR + (y - wheelR) * 0.90, zRear + (z - zRear) * 0.90]), 0.024, 20, colChrome, { groundY: 0.05 });
    childNodes.push(scene.addNode({ name: "WheelRL", mesh: grp.index }));
  }
  // WheelRR: Rear Hub, 24 Wire Spokes, Chain Drive Sprocket & Drive Chain!
  {
    const grp = scene.createMeshGroup("WheelRR");
    const mbChrome = grp.addPrimitive(matChrome, "rear_spokes_hub_sprocket");
    const mbDark = grp.addPrimitive(matDark, "rear_drive_chain");
    mbChrome.addTube([[-0.085, wheelR, zRear], [0.085, wheelR, zRear]], 0.052, 24, colChrome, { groundY: 0.1 });
    mbChrome.addTube([[-0.075, wheelR, zRear], [-0.064, wheelR, zRear]], 0.115, 36, colGold, { groundY: 0.1 }); // Chain sprocket!
    mbDark.addTube([[-0.072, wheelR + 0.095, zRear], [-0.072, 0.38, -0.04], [-0.072, wheelR - 0.095, zRear]], 0.012, 10, colDark, { groundY: 0.2 });
    for (let sp = 0; sp < 24; sp++) {
      const a = (TAU * sp) / 24;
      const sx = sp % 2 === 0 ? -0.045 : 0.045;
      mbChrome.addTube([[sx, wheelR, zRear], [0, wheelR + 0.215 * Math.sin(a), zRear + 0.215 * Math.cos(a)]], 0.0055, 8, colChrome, { groundY: 0.1 });
    }
    childNodes.push(scene.addNode({ name: "WheelRR", mesh: grp.index }));
  }

  // 8. Headlights_Taillights_Bumper (Classic round chrome headlamp, amber turn-signal pods, rear red stop lamp & tubular crash bars!)
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbChrome = grp.addPrimitive(matChrome, "moto_crashbar_and_bezel");
    const mbHead = grp.addPrimitive(matHead, "moto_headlamp_and_signals");
    const mbTail = grp.addPrimitive(matTail, "moto_rear_taillamp");

    // Front tubular chrome engine crash bar ("tumbaburros" classic on GDL delivery bikes!)
    mbChrome.addTube([[-0.30, 0.56, 0.32], [-0.30, 0.38, 0.32], [0.30, 0.38, 0.32], [0.30, 0.56, 0.32]], 0.016, 12, colChrome, { groundY: 0.35 });
    mbChrome.addRing(0, 0.88, 0.60, 0.072, 0.092, 0.05, 22, colChrome, { groundY: 0.8 });
    mbHead.addSphere(0, 0.88, 0.61, 0.075, 0.075, 0.04, 14, 18, colWhite, { groundY: 0.8, aoStrength: 0.04 });
    for (const sx of [-0.16, 0.16]) {
      mbHead.addSphere(sx, 0.86, 0.58, 0.028, 0.028, 0.032, 10, 12, colOrange, { groundY: 0.8, aoStrength: 0.04 });
      mbHead.addSphere(sx, 0.72, -0.96, 0.026, 0.026, 0.030, 10, 12, colOrange, { groundY: 0.6, aoStrength: 0.04 });
    }
    mbTail.addBox(0, 0.72, -0.99, 0.12, 0.075, 0.04, colRed, { groundY: 0.6, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V41_Root", children: childNodes, isRoot: true, extras: { shardId: "V41", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V41", title: "Moto Repartidor Tapatio Caja Termica Naranja", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V41_moto_repartidor_tapatio_caja_termica_naranja.glb", builderScript: "build_V41.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 0.88, heightY: 1.38, depthZ: 2.15 }, uiAccentHex: "#2D6A4F",
    parts: ["V41_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V41_moto_repartidor_tapatio_caja_termica_naranja.glb:", JSON.stringify(stats));
}

buildDeliveryMotorcycle();
