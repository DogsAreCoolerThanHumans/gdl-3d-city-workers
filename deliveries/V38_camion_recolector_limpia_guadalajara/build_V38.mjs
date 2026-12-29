#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V38 — Camión Recolector Limpia Guadalajara
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V38_camion_recolector_limpia_guadalajara.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildHeavyWheel(scene, name, wx, wz, sideSign, isDual, matTire, matRim, matBrake, colTire, colRim, colAccent) {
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

function buildLimpiaGdlTruck() {
  const scene = new GltfSceneBuilder("V38_Camion_Recolector_Limpia_Guadalajara");

  const matPaint = scene.addMaterial("Carroceria_LimpiaGDL_V38", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.18, roughnessFactor: 0.30 });
  const matSteel = scene.addMaterial("Hidraulica_Compactador_V38", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.26 });
  const matDark = scene.addMaterial("Chasis_Llantas_V38", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.80 });
  const matGlass = scene.addMaterial("Cristal_Cabina_V38", { baseColorFactor: [0.18, 0.16, 0.15, 0.54], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Torreta_Faros_Ambar_V38", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.60, 0.12] });
  const matTail = scene.addMaterial("Calaveras_Rojas_V38", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.14, 0.06] });

  const colWhite = hexToLinear("#E8E5DF");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colDark = hexToLinear("#2A2826");
  const colGold = hexToLinear("#D8914E");
  const colRed = hexToLinear("#B83B28");
  const colChrome = hexToLinear("#D6D2CA");

  const childNodes = [];
  // Dimensions: widthX 2.5, heightY 3.25, depthZ 8.9 (-4.45..+4.45)
  const zFront = 2.95, zRear = -2.05, trackX = 1.00;

  // 1. Chassis_Body_Shell (Cab-over truck + ribbed Limpia GDL compactor body + rear curved loading hopper, hydraulic arms & crew steps!)
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbPaint = grp.addPrimitive(matPaint, "limpia_cab_and_compactor");
    const mbSteel = grp.addPrimitive(matSteel, "compactor_ribs_hydraulic_cylinders");
    const mbDark = grp.addPrimitive(matDark, "chassis_rails_hopper_steps");

    for (const sx of [-0.46, 0.46]) mbDark.addBox(sx, 0.66, 0.0, 0.18, 0.26, 8.2, colDark, { groundY: 0.5 });
    // Forward-control municipal cab (Z = +2.15..+4.30 m, Y = 0.72..2.85 m)
    mbPaint.addBox(0, 1.44, 3.25, 2.34, 1.38, 2.08, colWhite, { groundY: 0.72 });
    mbPaint.addBox(0, 2.74, 3.12, 2.24, 0.24, 1.88, colWhite, { groundY: 2.6 });
    mbPaint.addBox(0, 1.48, 3.27, 2.36, 0.24, 2.10, colOrange, { groundY: 1.2 });
    for (const sx of [-1.12, 1.12]) {
      mbPaint.addTube([[sx, 2.10, 4.20], [sx * 0.96, 2.72, 4.00]], 0.055, 12, colWhite, { groundY: 2.0 });
      mbPaint.addCylinder(sx, 2.10, 2.26, 0.065, 0.065, 0.64, 12, colWhite, { groundY: 2.0 });
      mbSteel.addTube([[sx * 1.02, 2.48, 3.92], [sx * 1.22, 2.48, 4.00], [sx * 1.22, 2.02, 4.00], [sx * 1.02, 2.02, 3.92]], 0.018, 10, colDark, { groundY: 1.9 });
      mbDark.addBox(sx * 1.22, 2.24, 4.00, 0.06, 0.34, 0.16, colDark, { groundY: 1.9 });
    }
    // Ribbed municipal waste compactor body (Z = -2.45..+1.92 m, Y = 0.92..3.18 m) in Limpia GDL emerald-jade & warm orange!
    mbPaint.addBox(0, 2.05, -0.25, 2.38, 2.18, 4.35, colJade, { groundY: 0.92 });
    mbPaint.addBox(0, 2.05, -0.25, 2.42, 0.36, 4.38, colOrange, { groundY: 1.8 });
    for (let rz = -2.2; rz <= 1.7; rz += 0.65) {
      for (const sx of [-1.21, 1.21]) mbSteel.addBox(sx, 2.05, rz, 0.06, 2.14, 0.14, colWhite, { groundY: 0.95 });
      mbSteel.addBox(0, 3.16, rz, 2.38, 0.08, 0.14, colWhite, { groundY: 3.1 });
    }
    // Sloped curved rear hydraulic tailgate compactor hopper (Z = -4.35..-2.45 m) + twin hydraulic lift rams + crew grab rails & standing step!
    mbPaint.addBox(0, 2.15, -3.15, 2.34, 1.85, 1.45, colWhite, { groundY: 1.2 });
    mbDark.addBox(0, 1.08, -3.55, 2.24, 0.72, 1.25, colDark, { groundY: 0.7 });
    mbSteel.addFlatQuad([-1.16, 3.08, -2.45], [1.16, 3.08, -2.45], [1.16, 1.48, -4.32], [-1.16, 1.48, -4.32], colOrange, { groundY: 1.4 });
    for (const sx of [-1.20, 1.20]) {
      mbSteel.addTube([[sx, 2.88, -2.55], [sx, 1.42, -3.95]], 0.068, 16, colChrome, { groundY: 1.4 }); // Hydraulic compactor cylinders!
      mbSteel.addTube([[sx * 0.96, 0.85, -4.25], [sx * 0.96, 2.15, -4.25]], 0.024, 10, colGold, { groundY: 0.8 }); // Rear crew grab bars!
      mbDark.addBox(sx * 0.92, 0.62, -4.25, 0.42, 0.08, 0.36, colDark, { groundY: 0.5 }); // Crew standing step!
    }
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "cab_windshield_windows");
    mbGlass.addFlatQuad([-1.06, 2.10, 4.20], [1.06, 2.10, 4.20], [1.02, 2.68, 4.02], [-1.02, 2.68, 4.02], [0.18, 0.16, 0.15, 0.48], { groundY: 2.0 });
    for (const sx of [-1.14, 1.14]) mbGlass.addBox(sx, 2.38, 3.24, 0.04, 0.56, 1.56, [0.18, 0.16, 0.15, 0.46], { groundY: 2.0 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbDark = grp.addPrimitive(matDark, "limpia_seats_dash");
    const mbSteel = grp.addPrimitive(matSteel, "limpia_steering");
    mbDark.addBox(0, 1.98, 3.88, 2.06, 0.34, 0.50, colDark, { groundY: 1.8 });
    const swPts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 24;
      swPts.push([-0.64 + 0.20 * Math.cos(a), 2.18 + 0.12 * Math.sin(a), 3.58 + 0.16 * Math.sin(a)]);
    }
    mbSteel.addTube(swPts, 0.020, 10, colDark, { groundY: 2.0 });
    for (const sx of [-0.64, 0.0, 0.64]) {
      mbDark.addBox(sx, 1.72, 2.94, 0.48, 0.16, 0.48, colDark, { groundY: 1.5 });
      mbDark.addBox(sx, 2.10, 2.70, 0.46, 0.62, 0.14, colGold, { groundY: 1.8 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  childNodes.push(buildHeavyWheel(scene, "WheelFL", -trackX, zFront, -1, false, matDark, matSteel, matSteel, colDark, colChrome, colOrange));
  childNodes.push(buildHeavyWheel(scene, "WheelFR", trackX, zFront, 1, false, matDark, matSteel, matSteel, colDark, colChrome, colOrange));
  childNodes.push(buildHeavyWheel(scene, "WheelRL", -trackX + 0.06, zRear, -1, true, matDark, matSteel, matSteel, colDark, colChrome, colOrange));
  childNodes.push(buildHeavyWheel(scene, "WheelRR", trackX - 0.06, zRear, 1, true, matDark, matSteel, matSteel, colDark, colChrome, colOrange));

  // 8. Headlights_Taillights_Bumper
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbDark = grp.addPrimitive(matDark, "bumpers_grille");
    const mbAmber = grp.addPrimitive(matAmber, "beacons_and_headlamps");
    const mbTail = grp.addPrimitive(matTail, "rear_taillights");

    mbDark.addBox(0, 0.72, 4.32, 2.42, 0.34, 0.24, colDark, { groundY: 0.5 });
    for (let g = 0; g < 6; g++) mbDark.addBox(0, 1.18 + g * 0.10, 4.32, 1.52, 0.04, 0.06, colChrome, { groundY: 1.0 });
    for (const sx of [-0.92, 0.92]) {
      mbAmber.addBox(sx, 0.98, 4.34, 0.36, 0.18, 0.05, colWhite, { groundY: 0.8, aoStrength: 0.04 });
      mbTail.addBox(sx, 1.48, -4.34, 0.28, 0.22, 0.05, colRed, { groundY: 1.2, aoStrength: 0.04 });
      mbAmber.addCylinder(sx * 0.88, 3.12, -2.55, 0.10, 0.08, 0.22, 14, colOrange, { groundY: 3.0, aoStrength: 0.04 });
    }
    mbAmber.addBox(0, 2.94, 3.45, 1.32, 0.16, 0.26, colOrange, { groundY: 2.8, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V38_Root", children: childNodes, isRoot: true, extras: { shardId: "V38", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V38", title: "Camion Recolector Limpia Guadalajara", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V38_camion_recolector_limpia_guadalajara.glb", builderScript: "build_V38.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 2.5, heightY: 3.25, depthZ: 8.9 }, uiAccentHex: "#D8914E",
    parts: ["V38_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V38_camion_recolector_limpia_guadalajara.glb:", JSON.stringify(stats));
}

buildLimpiaGdlTruck();
