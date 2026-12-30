#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V53 — Camión Mudanzas y Fletes Guadalajara
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V53_camion_mudanzas_y_fletes_guadalajara.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildBoxTruckWheel(scene, name, wx, wz, sideSign, isDual, matTire, matRim, matBrake, colTire, colRim, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matRim, `${name}_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_rotor`);

  const wheelR = 0.45, tireR = 0.125, cR = wheelR - tireR, segs = 56;
  const offsets = isDual ? [wx - sideSign * 0.13, wx + sideSign * 0.13] : [wx];
  for (const ox of offsets) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      pts.push([ox, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
    }
    mbTire.addTube(pts, tireR, 28, colTire, { groundY: 0.0, aoStrength: 0.36 });
    for (let t = 0; t < 32; t++) {
      const a = (TAU * t) / 32;
      const ly = wheelR + (wheelR - 0.013) * Math.sin(a);
      if (ly < 0.028) continue;
      mbTire.addBox(ox, ly, wz + (wheelR - 0.013) * Math.cos(a), 0.20, 0.020, 0.042, shadeColor(colTire, 0.84), { groundY: 0.0 });
    }
  }
  mbRim.addTube([[wx - 0.12, wheelR, wz], [wx + 0.12, wheelR, wz]], 0.29, 36, colRim, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * (isDual ? 0.20 : 0.10), wheelR, wz, 0.045, 0.084, 0.084, 10, 14, colAccent, { groundY: 0.0 });
  for (let lug = 0; lug < 8; lug++) {
    const a = (TAU * lug) / 8;
    mbRim.addSphere(wx + sideSign * (isDual ? 0.21 : 0.11), wheelR + 0.16 * Math.sin(a), wz + 0.16 * Math.cos(a), 0.018, 0.018, 0.018, 6, 8, colTire, { groundY: 0.0 });
  }
  mbBrake.addTube([[wx - sideSign * 0.10, wheelR, wz], [wx - sideSign * 0.03, wheelR, wz]], 0.21, 24, colRim, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildMovingBoxTruck() {
  const scene = new GltfSceneBuilder("V53_Camion_Mudanzas_y_Fletes_Guadalajara");

  const matPaint = scene.addMaterial("Caja_Seca_Mudanzas_V53", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.22, roughnessFactor: 0.28 });
  const matSteel = scene.addMaterial("Aluminio_Rampa_V53", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.26 });
  const matDark = scene.addMaterial("Chasis_Llantas_V53", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.80 });
  const matGlass = scene.addMaterial("Cristal_Cabina_V53", { baseColorFactor: [0.18, 0.16, 0.15, 0.54], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Faros_Galibo_Ambar_V53", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.62, 0.14] });
  const matTail = scene.addMaterial("Calaveras_Rojas_V53", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.14, 0.06] });

  const colWhite = hexToLinear("#E8E5DF");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colDark = hexToLinear("#2A2826");
  const colGold = hexToLinear("#D8914E");
  const colRed = hexToLinear("#B83B28");
  const colChrome = hexToLinear("#DCD8D0");

  const childNodes = [];
  // Dimensions: widthX 2.45, heightY 3.35, depthZ 7.6 (-3.8..+3.8) — Cab-over Isuzu/Hino 3.5-ton Guadalajara Mudanzas box truck with aerodynamic wind fairing & hydraulic liftgate!
  const zFront = 2.55, zRear = -1.85, trackX = 0.96;

  // 1. Chassis_Body_Shell
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbPaint = grp.addPrimitive(matPaint, "moving_cab_and_dryvan_box");
    const mbSteel = grp.addPrimitive(matSteel, "box_ribs_liftgate_mirrors");
    const mbDark = grp.addPrimitive(matDark, "box_truck_frame_and_rails");

    for (const sx of [-0.46, 0.46]) mbDark.addBox(sx, 0.64, 0.0, 0.16, 0.24, 7.1, colDark, { groundY: 0.5 });
    // Cab-over Isuzu/Hino forward cab (Z = +1.85..+3.72 m, Y = 0.66..2.48 m) + curved roof aero wind deflector!
    mbPaint.addBox(0, 1.28, 2.78, 2.18, 1.22, 1.82, colWhite, { groundY: 0.66 });
    mbPaint.addBox(0, 2.40, 2.66, 2.10, 0.20, 1.66, colWhite, { groundY: 2.28 });
    mbPaint.addBox(0, 1.32, 2.80, 2.20, 0.20, 1.84, colOrange, { groundY: 1.1 });
    // Swept aerodynamic roof wind fairing sloping smoothly up into the 3.35m tall moving box!
    mbPaint.addFlatQuad([-0.96, 2.48, 3.36], [0.96, 2.48, 3.36], [1.14, 3.30, 1.72], [-1.14, 3.30, 1.72], colOrange, { groundY: 2.4 });
    // Corrugated Aluminum 5.4m Moving & Freight Dry-Van Cargo Box (Z = -3.68..+1.70 m, Y = 0.96..3.32 m) + Over-Cab "Mom's Attic" loft!
    mbPaint.addBox(0, 2.14, -0.98, 2.40, 2.34, 5.38, colWhite, { groundY: 0.96 });
    mbPaint.addBox(0, 2.02, -0.98, 2.43, 0.42, 5.40, colOrange, { groundY: 1.8 });
    mbPaint.addBox(0, 1.68, -0.98, 2.43, 0.16, 5.40, colJade, { groundY: 1.5 });
    for (let z = -3.5; z <= 1.5; z += 0.56) {
      for (const sx of [-1.21, 1.21]) mbSteel.addBox(sx, 2.14, z, 0.035, 2.28, 0.08, colChrome, { groundY: 0.98 });
    }
    // Rear fluted aluminum roll-up cargo door + folded hydraulic steel tailgate lift platform!
    for (let sl = 0; sl < 12; sl++) mbSteel.addBox(0, 1.12 + sl * 0.18, -3.69, 2.22, 0.14, 0.04, sl % 2 === 0 ? colChrome : shadeColor(colChrome, 0.88), { groundY: 1.0 });
    mbSteel.addBox(0, 0.72, -3.75, 2.32, 0.42, 0.10, colDark, { groundY: 0.5 }); // Hydraulic liftgate!
    for (const sx of [-1.04, 1.04]) {
      mbPaint.addTube([[sx, 1.86, 3.62], [sx * 0.96, 2.38, 3.44]], 0.052, 12, colWhite, { groundY: 1.8 });
      mbPaint.addCylinder(sx, 1.86, 1.94, 0.06, 0.06, 0.54, 12, colWhite, { groundY: 1.8 });
      mbSteel.addTube([[sx * 1.02, 2.22, 3.38], [sx * 1.20, 2.22, 3.45], [sx * 1.20, 1.82, 3.45], [sx * 1.02, 1.82, 3.38]], 0.016, 10, colDark, { groundY: 1.8 });
      mbDark.addBox(sx * 1.20, 2.02, 3.45, 0.06, 0.32, 0.15, colDark, { groundY: 1.8 });
      mbDark.addBox(sx * 0.98, 0.62, 0.25, 0.18, 0.34, 1.45, colDark, { groundY: 0.45 }); // Side cyclist underrun guard!
    }
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "moving_cab_glazing");
    mbGlass.addFlatQuad([-0.98, 1.86, 3.62], [0.98, 1.86, 3.62], [0.94, 2.34, 3.46], [-0.94, 2.34, 3.46], [0.18, 0.16, 0.15, 0.48], { groundY: 1.8 });
    for (const sx of [-1.06, 1.06]) mbGlass.addBox(sx, 2.10, 2.78, 0.04, 0.48, 1.42, [0.18, 0.16, 0.15, 0.46], { groundY: 1.8 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbDark = grp.addPrimitive(matDark, "moving_seats_dash");
    const mbSteel = grp.addPrimitive(matSteel, "moving_steering_wheel");
    mbDark.addBox(0, 1.76, 3.36, 1.92, 0.30, 0.46, colDark, { groundY: 1.5 });
    const swPts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 24;
      swPts.push([-0.58 + 0.18 * Math.cos(a), 1.94 + 0.11 * Math.sin(a), 3.08 + 0.14 * Math.sin(a)]);
    }
    mbSteel.addTube(swPts, 0.018, 10, colDark, { groundY: 1.8 });
    for (const sx of [-0.58, 0.56]) {
      mbDark.addBox(sx, 1.52, 2.48, 0.50, 0.14, 0.46, colDark, { groundY: 1.3 });
      mbDark.addBox(sx, 1.88, 2.26, 0.48, 0.56, 0.12, colGold, { groundY: 1.5 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  childNodes.push(buildBoxTruckWheel(scene, "WheelFL", -trackX, zFront, -1, false, matDark, matSteel, matSteel, colDark, colChrome, colOrange));
  childNodes.push(buildBoxTruckWheel(scene, "WheelFR", trackX, zFront, 1, false, matDark, matSteel, matSteel, colDark, colChrome, colOrange));
  childNodes.push(buildBoxTruckWheel(scene, "WheelRL", -trackX + 0.05, zRear, -1, true, matDark, matSteel, matSteel, colDark, colChrome, colOrange));
  childNodes.push(buildBoxTruckWheel(scene, "WheelRR", trackX - 0.05, zRear, 1, true, matDark, matSteel, matSteel, colDark, colChrome, colOrange));

  // 8. Headlights_Taillights_Bumper
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbDark = grp.addPrimitive(matDark, "moving_bumpers_grille");
    const mbAmber = grp.addPrimitive(matAmber, "moving_headlamps_and_clearance");
    const mbTail = grp.addPrimitive(matTail, "moving_taillights");

    mbDark.addBox(0, 0.68, 3.74, 2.24, 0.30, 0.22, colDark, { groundY: 0.45 });
    for (let g = 0; g < 6; g++) mbDark.addBox(0, 1.06 + g * 0.085, 3.72, 1.40, 0.036, 0.05, colChrome, { groundY: 0.9 });
    for (const sx of [-0.86, 0.86]) {
      mbAmber.addBox(sx, 0.90, 3.74, 0.32, 0.16, 0.05, colWhite, { groundY: 0.7, aoStrength: 0.04 });
      mbTail.addBox(sx, 0.82, -3.76, 0.38, 0.14, 0.05, colRed, { groundY: 0.6, aoStrength: 0.04 });
      mbAmber.addSphere(sx * 1.25, 3.24, 1.72, 0.055, 0.055, 0.05, 8, 10, colOrange, { groundY: 3.1, aoStrength: 0.04 });
      mbTail.addSphere(sx * 1.25, 3.24, -3.68, 0.055, 0.055, 0.05, 8, 10, colRed, { groundY: 3.1, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V53_Root", children: childNodes, isRoot: true, extras: { shardId: "V53", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V53", title: "Camion Mudanzas y Fletes Guadalajara", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V53_camion_mudanzas_y_fletes_guadalajara.glb", builderScript: "build_V53.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 2.45, heightY: 3.35, depthZ: 7.6 }, uiAccentHex: "#FFB74D",
    parts: ["V53_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V53_camion_mudanzas_y_fletes_guadalajara.glb:", JSON.stringify(stats));
}

buildMovingBoxTruck();
