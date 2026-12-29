#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V26 — Camión Ruta 380 Express Periférico
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V26_camion_ruta_380_express_periferico.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildBusWheel(scene, name, wx, wz, sideSign, isDual, matTire, matRim, matBrake, colTire, colRim, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matRim, `${name}_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_rotor`);

  const wheelR = 0.50, tireR = 0.135, cR = wheelR - tireR, segs = 56;
  const offsets = isDual ? [wx - sideSign * 0.145, wx + sideSign * 0.145] : [wx];
  for (const ox of offsets) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      pts.push([ox, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
    }
    mbTire.addTube(pts, tireR, 28, colTire, { groundY: 0.0, aoStrength: 0.36 });
    for (let t = 0; t < 32; t++) {
      const a = (TAU * t) / 32;
      const ly = wheelR + (wheelR - 0.014) * Math.sin(a);
      if (ly < 0.03) continue;
      mbTire.addBox(ox, ly, wz + (wheelR - 0.014) * Math.cos(a), 0.22, 0.020, 0.044, shadeColor(colTire, 0.84), { groundY: 0.0 });
    }
  }
  mbRim.addTube([[wx - 0.13, wheelR, wz], [wx + 0.13, wheelR, wz]], 0.32, 36, colRim, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * (isDual ? 0.22 : 0.11), wheelR, wz, 0.05, 0.095, 0.095, 10, 14, colAccent, { groundY: 0.0 });
  for (let lug = 0; lug < 10; lug++) {
    const a = (TAU * lug) / 10;
    mbRim.addSphere(wx + sideSign * (isDual ? 0.23 : 0.12), wheelR + 0.18 * Math.sin(a), wz + 0.18 * Math.cos(a), 0.02, 0.02, 0.02, 6, 8, colTire, { groundY: 0.0 });
  }
  mbBrake.addTube([[wx - sideSign * 0.12, wheelR, wz], [wx - sideSign * 0.04, wheelR, wz]], 0.24, 24, colRim, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildRuta380ExpressBus() {
  const scene = new GltfSceneBuilder("V26_Camion_Ruta_380_Express_Periferico");

  const matPaint = scene.addMaterial("Carroceria_Ruta380_V26", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.20, roughnessFactor: 0.26 });
  const matTrim = scene.addMaterial("Molduras_Llantas_V26", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.16, roughnessFactor: 0.72 });
  const matSteel = scene.addMaterial("Pasamanos_Rines_V26", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.26 });
  const matGlass = scene.addMaterial("Ventanas_Ruta380_V26", { baseColorFactor: [0.16, 0.15, 0.14, 0.54], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Letrero_380_Faros_V26", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.60, 0.12] });
  const matTail = scene.addMaterial("Calaveras_Ruta380_V26", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.14, 0.06] });

  const colWhite = hexToLinear("#E8E5DF");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colDark = hexToLinear("#2A2826");
  const colGold = hexToLinear("#D8914E");
  const colRed = hexToLinear("#B83B28");
  const colChrome = hexToLinear("#D8D4CC");

  const childNodes = [];
  // Dimensions: widthX 2.55, heightY 3.2, depthZ 11.4 (-5.7..+5.7) — Classic Guadalajara Mi Transporte / Ruta 380 urban bus!
  const zFront = 3.25, zRear = -2.85, trackX = 1.04;

  // 1. Chassis_Body_Shell (11.2m rounded-brow urban transit bus body, green/orange Mi Transporte livery, rooftop AC pod & folding door openings!)
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbPaint = grp.addPrimitive(matPaint, "bus_lower_and_roof_shell");
    const mbTrim = grp.addPrimitive(matTrim, "bus_pillars_arches_ac_pod");
    const mbSteel = grp.addPrimitive(matSteel, "bus_mirrors_exhaust_rails");

    // Floor deck + lower skirt apron + bold Mi Transporte green & orange express livery stripes!
    mbPaint.addBox(0, 0.88, 0.0, 2.48, 0.92, 11.1, colWhite, { groundY: 0.42 });
    mbPaint.addBox(0, 0.72, 0.0, 2.50, 0.34, 11.12, colJade, { groundY: 0.42 });
    mbPaint.addBox(0, 1.02, 0.0, 2.51, 0.14, 11.14, colOrange, { groundY: 0.8 });
    // Sculpted aerodynamic roof cap + curved front/rear destination brows + rooftop ThermoKing AC pod!
    mbPaint.addBox(0, 2.86, 0.0, 2.44, 0.32, 11.0, colWhite, { groundY: 2.7 });
    mbPaint.addBox(0, 2.74, 0.0, 2.48, 0.14, 11.06, colJade, { groundY: 2.6 });
    mbPaint.addBox(0, 3.12, -0.45, 1.68, 0.24, 3.6, colWhite, { groundY: 2.95 }); // Rooftop AC pod
    mbTrim.addBox(0, 3.13, -0.45, 1.48, 0.25, 2.8, colDark, { groundY: 2.95 });
    // Window mullions along both flanks (leaving cabin hollow so tinted glass reveals passenger seats & handrails!)
    for (const sx of [-1.22, 1.22]) {
      for (let pz = -5.3; pz <= 5.3; pz += 1.32) mbTrim.addBox(sx, 2.02, pz, 0.08, 1.42, 0.12, colDark, { groundY: 1.3 });
      // Sculpted wheel-arch rub rails
      for (const wz of [zFront, zRear]) {
        const aPts = [];
        for (let k = 0; k <= 18; k++) {
          const a = (Math.PI * k) / 18;
          aPts.push([sx * 1.02, 0.50 + 0.56 * Math.sin(a), wz + 0.56 * Math.cos(a)]);
        }
        mbTrim.addTube(aPts, 0.045, 12, colDark, { groundY: 0.2 });
      }
      // Sweeping transit bus exterior bunny-ear mirrors
      mbSteel.addTube([[sx, 2.32, 5.45], [sx * 1.16, 2.32, 5.68], [sx * 1.16, 1.92, 5.68]], 0.020, 10, colDark, { groundY: 1.8 });
      mbTrim.addBox(sx * 1.16, 2.08, 5.68, 0.08, 0.38, 0.18, colDark, { groundY: 1.8 });
    }
    // Rear engine bulkhead + slatted radiator vents
    mbPaint.addBox(0, 2.02, -5.50, 2.44, 1.42, 0.16, colWhite, { groundY: 1.3 });
    for (let v = 0; v < 7; v++) mbTrim.addBox(0, 0.72 + v * 0.11, -5.58, 1.65, 0.04, 0.06, colDark, { groundY: 0.6 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim (Panoramic front transit windshield + 14 side passenger windows + folding entry doors!)
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "bus_panoramic_glazing");
    mbGlass.addBox(0, 2.02, 5.54, 2.34, 1.36, 0.06, [0.16, 0.15, 0.14, 0.48], { groundY: 1.3 });
    for (const sx of [-1.24, 1.24]) mbGlass.addBox(sx, 2.02, 0.0, 0.04, 1.34, 10.6, [0.16, 0.15, 0.14, 0.46], { groundY: 1.3 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash (24 Passenger bus seats along twin rows, driver cockpit, steering wheel, farebox & yellow grab handrails!)
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbTrim = grp.addPrimitive(matTrim, "bus_passenger_seats_dash");
    const mbSteel = grp.addPrimitive(matSteel, "bus_grab_poles_steering");

    // Driver cockpit console, farebox & big tilted transit steering wheel!
    mbTrim.addBox(-0.56, 1.36, 5.05, 1.05, 0.46, 0.62, colDark, { groundY: 1.0 });
    mbTrim.addBox(0.28, 1.24, 4.95, 0.34, 0.78, 0.34, colGold, { groundY: 0.9 }); // Alcancía / Mi Movilidad validator!
    const swPts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 24;
      swPts.push([-0.68 + 0.22 * Math.cos(a), 1.62 + 0.10 * Math.sin(a), 4.72 + 0.18 * Math.sin(a)]);
    }
    mbSteel.addTube(swPts, 0.022, 10, colDark, { groundY: 1.5 });
    // 10 Rows of twin passenger seats on left & right + overhead yellow grab handrails & vertical stanchions!
    for (let r = 0; r < 9; r++) {
      const rz = -4.4 + r * 0.96;
      for (const sx of [-0.74, 0.74]) {
        mbTrim.addBox(sx, 1.08, rz, 0.84, 0.12, 0.44, colOrange, { groundY: 0.9 });
        mbTrim.addBox(sx, 1.44, rz - 0.18, 0.84, 0.62, 0.10, colOrange, { groundY: 1.0 });
      }
      if (r % 2 === 0) {
        for (const sx of [-0.36, 0.36]) mbSteel.addCylinder(sx, 0.88, rz, 0.022, 0.022, 1.78, 8, colGold, { groundY: 0.88 });
      }
    }
    for (const sx of [-0.36, 0.36]) mbSteel.addTube([[sx, 2.52, -4.6], [sx, 2.52, 4.2]], 0.024, 10, colGold, { groundY: 2.5 });
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  // 4-7. Four heavy transit bus wheel assemblies (dual rear axle!)
  childNodes.push(buildBusWheel(scene, "WheelFL", -trackX, zFront, -1, false, matTrim, matSteel, matSteel, colDark, colChrome, colJade));
  childNodes.push(buildBusWheel(scene, "WheelFR", trackX, zFront, 1, false, matTrim, matSteel, matSteel, colDark, colChrome, colJade));
  childNodes.push(buildBusWheel(scene, "WheelRL", -trackX + 0.06, zRear, -1, true, matTrim, matSteel, matSteel, colDark, colChrome, colJade));
  childNodes.push(buildBusWheel(scene, "WheelRR", trackX - 0.06, zRear, 1, true, matTrim, matSteel, matSteel, colDark, colChrome, colJade));

  // 8. Headlights_Taillights_Bumper (Glowing amber "380 PERIFÉRICO" LED header matrix, headlights, bumpers & crimson tail cluster!)
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbTrim = grp.addPrimitive(matTrim, "bus_bumpers");
    const mbAmber = grp.addPrimitive(matAmber, "bus_led_matrix_and_heads");
    const mbTail = grp.addPrimitive(matTail, "bus_taillights");

    mbTrim.addBox(0, 0.56, 5.62, 2.52, 0.30, 0.24, colDark, { groundY: 0.4 });
    mbTrim.addBox(0, 0.56, -5.62, 2.52, 0.30, 0.24, colDark, { groundY: 0.4 });
    // Glowing amber LED Route 380 headsign matrix above windshield!
    mbAmber.addBox(0, 2.86, 5.56, 1.82, 0.22, 0.06, colOrange, { groundY: 2.7, aoStrength: 0.04 });
    for (const sx of [-0.92, 0.92]) {
      mbAmber.addBox(sx, 0.88, 5.60, 0.38, 0.16, 0.06, colWhite, { groundY: 0.7, aoStrength: 0.04 });
      mbTail.addBox(sx, 1.05, -5.60, 0.24, 0.46, 0.06, colRed, { groundY: 0.8, aoStrength: 0.04 });
      mbAmber.addSphere(sx * 1.15, 2.94, 5.52, 0.05, 0.05, 0.05, 8, 10, colOrange, { groundY: 2.8, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V26_Root", children: childNodes, isRoot: true, extras: { shardId: "V26", route: "Ruta 380 Express Periférico", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V26", title: "Camion Ruta 380 Express Periferico", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V26_camion_ruta_380_express_periferico.glb", builderScript: "build_V26.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 2.55, heightY: 3.2, depthZ: 11.4 }, uiAccentHex: "#FFB74D",
    parts: ["V26_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V26_camion_ruta_380_express_periferico.glb:", JSON.stringify(stats));
}

buildRuta380ExpressBus();
