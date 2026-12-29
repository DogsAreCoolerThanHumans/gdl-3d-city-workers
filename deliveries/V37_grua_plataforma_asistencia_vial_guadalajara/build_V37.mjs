#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V37 — Grúa Plataforma Asistencia Vial Guadalajara
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V37_grua_plataforma_asistencia_vial_guadalajara.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildFlatbedWheel(scene, name, wx, wz, sideSign, isDual, matTire, matRim, matBrake, colTire, colRim, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matRim, `${name}_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_rotor`);

  const wheelR = 0.44, tireR = 0.125, cR = wheelR - tireR, segs = 56;
  const offsets = isDual ? [wx - sideSign * 0.135, wx + sideSign * 0.135] : [wx];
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
      mbTire.addBox(ox, ly, wz + (wheelR - 0.014) * Math.cos(a), 0.20, 0.020, 0.042, shadeColor(colTire, 0.84), { groundY: 0.0 });
    }
  }
  mbRim.addTube([[wx - 0.12, wheelR, wz], [wx + 0.12, wheelR, wz]], 0.28, 36, colRim, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * (isDual ? 0.21 : 0.10), wheelR, wz, 0.045, 0.088, 0.088, 10, 14, colAccent, { groundY: 0.0 });
  for (let lug = 0; lug < 8; lug++) {
    const a = (TAU * lug) / 8;
    mbRim.addSphere(wx + sideSign * (isDual ? 0.22 : 0.11), wheelR + 0.16 * Math.sin(a), wz + 0.16 * Math.cos(a), 0.018, 0.018, 0.018, 6, 8, colTire, { groundY: 0.0 });
  }
  mbBrake.addTube([[wx - sideSign * 0.11, wheelR, wz], [wx - sideSign * 0.03, wheelR, wz]], 0.22, 24, colRim, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildFlatbedTowTruck() {
  const scene = new GltfSceneBuilder("V37_Grua_Plataforma_Asistencia_Vial_GDL");

  const matPaint = scene.addMaterial("Pintura_Grua_Naranja_V37", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.22, roughnessFactor: 0.26 });
  const matSteel = scene.addMaterial("Plataforma_Acero_Winch_V37", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.30 });
  const matDark = scene.addMaterial("Chasis_Llantas_V37", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.80 });
  const matGlass = scene.addMaterial("Cristal_Cabina_Grua_V37", { baseColorFactor: [0.18, 0.16, 0.15, 0.54], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matHead = scene.addMaterial("Torreta_Ambar_Faros_V37", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.10] });
  const matTail = scene.addMaterial("Calaveras_Rojas_V37", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.14, 0.06] });

  const colWhite = hexToLinear("#E8E5DF");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colDark = hexToLinear("#2A2826");
  const colGold = hexToLinear("#D8914E");
  const colRed = hexToLinear("#B83B28");
  const colChrome = hexToLinear("#D6D2CA");

  const childNodes = [];
  // Dimensions: widthX 2.4, heightY 2.55, depthZ 7.9 (-3.95..+3.95)
  const zFront = 2.65, zRear = -1.85, trackX = 0.96;

  // 1. Chassis_Body_Shell (Forward-control tow cab + hydraulic tilt diamond-plate flatbed + headache rack + hydraulic winch + ramps!)
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbPaint = grp.addPrimitive(matPaint, "tow_cab_and_rails");
    const mbSteel = grp.addPrimitive(matSteel, "flatbed_deck_winch_pylon");
    const mbDark = grp.addPrimitive(matDark, "frame_toolboxes_chains");

    // Heavy twin chassis rails + under-bed toolboxes & hydraulic oil reservoir
    for (const sx of [-0.44, 0.44]) mbDark.addBox(sx, 0.62, 0.0, 0.16, 0.24, 7.5, colDark, { groundY: 0.45 });
    for (const sx of [-0.88, 0.88]) mbDark.addBox(sx, 0.66, 0.65, 0.56, 0.46, 1.15, colDark, { groundY: 0.4 });
    // Sculpted Asistencia Vial cab (Z = +1.85..+3.85 m, Y = 0.64..2.38 m)
    mbPaint.addBox(0, 1.24, 2.86, 2.22, 1.18, 1.94, colWhite, { groundY: 0.64 });
    mbPaint.addBox(0, 2.34, 2.74, 2.12, 0.20, 1.72, colWhite, { groundY: 2.2 });
    mbPaint.addBox(0, 1.32, 2.88, 2.24, 0.22, 1.96, colOrange, { groundY: 1.1 });
    for (const sx of [-1.06, 1.06]) {
      mbPaint.addTube([[sx, 1.82, 3.74], [sx * 0.96, 2.32, 3.56]], 0.052, 12, colWhite, { groundY: 1.8 });
      mbPaint.addCylinder(sx, 1.82, 1.96, 0.06, 0.06, 0.54, 12, colWhite, { groundY: 1.8 });
      mbSteel.addTube([[sx * 1.02, 2.14, 3.45], [sx * 1.18, 2.14, 3.52], [sx * 1.18, 1.78, 3.52], [sx * 1.02, 1.78, 3.45]], 0.016, 10, colDark, { groundY: 1.7 });
      mbDark.addBox(sx * 1.18, 1.96, 3.52, 0.06, 0.30, 0.14, colDark, { groundY: 1.7 });
    }
    // 5.5m Hydraulic rollback steel flatbed deck (Z = -3.85..+1.65 m, Y = 0.98 m) with raised side tie-down rub rails, beveled rear loading ramp & hydraulic tilt rams!
    mbSteel.addBox(0, 1.02, -1.05, 2.32, 0.14, 5.45, colDark, { groundY: 0.95 });
    for (let r = 0; r < 22; r++) {
      const rz = -3.55 + r * 0.24;
      mbSteel.addBox(0, 1.10, rz, 2.14, 0.02, 0.10, r % 2 === 0 ? colChrome : shadeColor(colChrome, 0.85), { groundY: 1.05 });
    }
    for (const sx of [-1.14, 1.14]) {
      mbPaint.addBox(sx, 1.14, -1.05, 0.08, 0.18, 5.45, colOrange, { groundY: 1.05 });
      for (let st = 0; st < 11; st++) mbDark.addBox(sx * 1.02, 1.14, -3.5 + st * 0.48, 0.04, 0.08, 0.16, colDark, { groundY: 1.05 });
    }
    // Beveled rear steel loading ramp dovetail + twin hydraulic tilt cylinders underneath bed!
    mbSteel.addFlatQuad([-1.14, 1.08, -3.76], [1.14, 1.08, -3.76], [1.14, 0.82, -3.95], [-1.14, 0.82, -3.95], colOrange, { groundY: 0.8 });
    for (const sx of [-0.42, 0.42]) mbSteel.addTube([[sx, 0.62, -0.45], [sx, 0.98, 0.95]], 0.062, 16, colChrome, { groundY: 0.6 });

    // Heavy tubular steel headache rack pylon behind cab (Z = +1.62 m) + 12,000 lb hydraulic cable winch drum + orange traffic cones!
    mbSteel.addTube([[-1.12, 1.12, 1.62], [-0.94, 2.48, 1.62], [0.94, 2.48, 1.62], [1.12, 1.12, 1.62]], 0.062, 16, colDark, { groundY: 1.1 });
    for (let b = -3; b <= 3; b++) mbSteel.addCylinder(b * 0.28, 1.14, 1.62, 0.024, 0.024, 1.32, 10, colChrome, { groundY: 1.1 });
    // Spooling hydraulic steel cable winch drum + tow hook!
    mbSteel.addTube([[-0.38, 1.24, 1.36], [0.38, 1.24, 1.36]], 0.14, 24, colGold, { groundY: 1.1 });
    mbSteel.addTube([[0, 1.24, 1.36], [0, 1.14, -2.4]], 0.014, 8, colChrome, { groundY: 1.1 });
    // 4 Roadside safety cones nested cleanly on front deck rack
    for (let c = 0; c < 4; c++) mbPaint.addLathe(-0.82 + c * 0.22, 1.12, 1.25, [[0.10, 0.0], [0.02, 0.44], [0.0, 0.46]], 14, colOrange, { groundY: 1.1 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "tow_cab_glazing");
    mbGlass.addFlatQuad([-1.00, 1.82, 3.74], [1.00, 1.82, 3.74], [0.96, 2.28, 3.56], [-0.96, 2.28, 3.56], [0.18, 0.16, 0.15, 0.48], { groundY: 1.8 });
    for (const sx of [-1.08, 1.08]) mbGlass.addBox(sx, 2.04, 2.86, 0.04, 0.48, 1.48, [0.18, 0.16, 0.15, 0.46], { groundY: 1.8 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbDark = grp.addPrimitive(matDark, "tow_seats_dash");
    const mbSteel = grp.addPrimitive(matSteel, "tow_steering_wheel");
    mbDark.addBox(0, 1.72, 3.45, 1.96, 0.30, 0.46, colDark, { groundY: 1.5 });
    const swPts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 24;
      swPts.push([-0.58 + 0.18 * Math.cos(a), 1.90 + 0.11 * Math.sin(a), 3.16 + 0.14 * Math.sin(a)]);
    }
    mbSteel.addTube(swPts, 0.018, 10, colDark, { groundY: 1.8 });
    for (const sx of [-0.58, 0.56]) {
      mbDark.addBox(sx, 1.48, 2.58, 0.50, 0.14, 0.46, colDark, { groundY: 1.3 });
      mbDark.addBox(sx, 1.84, 2.34, 0.48, 0.56, 0.12, colOrange, { groundY: 1.5 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  // 4-7. Four wheel assemblies (single fronts, dual rear heavy tow axle!)
  childNodes.push(buildFlatbedWheel(scene, "WheelFL", -trackX, zFront, -1, false, matDark, matSteel, matSteel, colDark, colChrome, colOrange));
  childNodes.push(buildFlatbedWheel(scene, "WheelFR", trackX, zFront, 1, false, matDark, matSteel, matSteel, colDark, colChrome, colOrange));
  childNodes.push(buildFlatbedWheel(scene, "WheelRL", -trackX + 0.06, zRear, -1, true, matDark, matSteel, matSteel, colDark, colChrome, colOrange));
  childNodes.push(buildFlatbedWheel(scene, "WheelRR", trackX - 0.06, zRear, 1, true, matDark, matSteel, matSteel, colDark, colChrome, colOrange));

  // 8. Headlights_Taillights_Bumper (Zero-Blue Amber Tow Strobe Bar atop pylon + work floodlights + headlights & taillights!)
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbDark = grp.addPrimitive(matDark, "tow_bumpers_grille");
    const mbHead = grp.addPrimitive(matHead, "tow_amber_lightbar_and_heads");
    const mbTail = grp.addPrimitive(matTail, "tow_taillights");

    mbDark.addBox(0, 0.66, 3.86, 2.30, 0.30, 0.22, colDark, { groundY: 0.45 });
    for (let g = 0; g < 6; g++) mbDark.addBox(0, 1.04 + g * 0.09, 3.86, 1.44, 0.036, 0.06, colChrome, { groundY: 0.9 });
    for (const sx of [-0.88, 0.88]) {
      mbHead.addBox(sx, 0.88, 3.88, 0.32, 0.16, 0.05, colWhite, { groundY: 0.7, aoStrength: 0.04 });
      mbTail.addBox(sx, 0.86, -3.92, 0.36, 0.14, 0.05, colRed, { groundY: 0.7, aoStrength: 0.04 });
      mbHead.addSphere(sx * 0.65, 2.38, 1.54, 0.08, 0.08, 0.06, 10, 14, colWhite, { groundY: 2.2, aoStrength: 0.04 }); // Rear deck work floods!
    }
    // High-visibility Zero-Blue Amber Tow Lightbar crowning the headache rack at Y = 2.54 m
    for (let i = -3; i <= 3; i++) mbHead.addBox(i * 0.22, 2.55, 1.62, 0.18, 0.14, 0.24, Math.abs(i) % 2 === 0 ? colOrange : colGold, { groundY: 2.4, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V37_Root", children: childNodes, isRoot: true, extras: { shardId: "V37", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V37", title: "Grua Plataforma Asistencia Vial Guadalajara", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V37_grua_plataforma_asistencia_vial_guadalajara.glb", builderScript: "build_V37.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 2.4, heightY: 2.55, depthZ: 7.9 }, uiAccentHex: "#FF6B00",
    parts: ["V37_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V37_grua_plataforma_asistencia_vial_guadalajara.glb:", JSON.stringify(stats));
}

buildFlatbedTowTruck();
