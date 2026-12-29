#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V31 — Ambulancia Cruz Verde Guadalajara
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V31_ambulancia_cruz_verde_guadalajara.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildAmbWheel(scene, name, wx, wz, sideSign, isDual, matTire, matRim, matBrake, colTire, colRim, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matRim, `${name}_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_rotor`);

  const wheelR = 0.40, tireR = 0.115, cR = wheelR - tireR, segs = 56;
  const offsets = isDual ? [wx - sideSign * 0.115, wx + sideSign * 0.115] : [wx];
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
      mbTire.addBox(ox, ly, wz + (wheelR - 0.013) * Math.cos(a), 0.18, 0.018, 0.040, shadeColor(colTire, 0.84), { groundY: 0.0 });
    }
  }
  mbRim.addTube([[wx - 0.10, wheelR, wz], [wx + 0.10, wheelR, wz]], 0.26, 36, colRim, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * (isDual ? 0.19 : 0.095), wheelR, wz, 0.04, 0.075, 0.075, 10, 14, colAccent, { groundY: 0.0 });
  for (let lug = 0; lug < 8; lug++) {
    const a = (TAU * lug) / 8;
    mbRim.addSphere(wx + sideSign * (isDual ? 0.20 : 0.105), wheelR + 0.145 * Math.sin(a), wz + 0.145 * Math.cos(a), 0.016, 0.016, 0.016, 6, 8, colTire, { groundY: 0.0 });
  }
  mbBrake.addTube([[wx - sideSign * 0.09, wheelR, wz], [wx - sideSign * 0.02, wheelR, wz]], 0.19, 24, colRim, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildCruzVerdeAmbulance() {
  const scene = new GltfSceneBuilder("V31_Ambulancia_Cruz_Verde_Guadalajara");

  const matPaint = scene.addMaterial("Carroceria_CruzVerde_V31", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.20, roughnessFactor: 0.24 });
  const matTrim = scene.addMaterial("Chasis_Llantas_V31", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.78 });
  const matChrome = scene.addMaterial("Inox_Rines_Camilla_V31", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.22 });
  const matGlass = scene.addMaterial("Cristales_Ambulancia_V31", { baseColorFactor: [0.16, 0.15, 0.14, 0.54], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Torreta_Ambar_Faros_V31", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.62, 0.14] });
  const matRed = scene.addMaterial("Torreta_Roja_CruzVerde_V31", { baseColorFactor: [1, 0.22, 0.14, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.96, 0.14, 0.06] });

  const colIvory = hexToLinear("#F2EFEA");
  const colCrimson = hexToLinear("#C83226");
  const colAmber = hexToLinear("#FFB74D");
  const colDark = hexToLinear("#2E2C2A");
  const colGold = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colChrome = hexToLinear("#DEDAD2");

  const childNodes = [];
  // Dimensions: widthX 2.2, heightY 2.65, depthZ 6.2 (-3.1..+3.1) — Type-III modular box Cruz Verde Guadalajara rescue ambulance!
  const zFront = 1.98, zRear = -1.32, trackX = 0.88;

  // 1. Chassis_Body_Shell
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbPaint = grp.addPrimitive(matPaint, "ambulance_cab_and_box");
    const mbTrim = grp.addPrimitive(matTrim, "ambulance_fenders_steps_vents");
    const mbChrome = grp.addPrimitive(matChrome, "ambulance_mirrors_rails_step");

    // Forward van cab hood + front cab body (Z = +0.75..+3.02 m)
    mbPaint.addBox(0, 0.98, 2.35, 1.96, 0.82, 1.25, colIvory, { groundY: 0.55 });
    mbPaint.addBox(0, 1.05, 1.32, 2.02, 0.96, 0.96, colIvory, { groundY: 0.55 });
    mbPaint.addBox(0, 2.04, 1.30, 1.94, 0.22, 0.94, colIvory, { groundY: 1.9 });
    // Iconic Type-III modular rectangular paramedic patient care box (Z = -2.98..+0.78 m, Y = 0.62..2.52 m) with Cruz Verde emerald-jade & crimson-amber livery!
    mbPaint.addBox(0, 1.56, -1.10, 2.16, 1.88, 3.76, colIvory, { groundY: 0.62 });
    mbPaint.addBox(0, 1.22, -1.10, 2.18, 0.26, 3.78, colJade, { groundY: 1.0 });
    mbPaint.addBox(0, 1.02, -1.10, 2.18, 0.10, 3.78, colOrange, { groundY: 0.9 });
    // Iconic bold sculpted Green Cross ("Cruz Verde") emblems on BOTH box flanks & roof!
    for (const sx of [-1.095, 1.095]) {
      mbPaint.addBox(sx, 1.82, -1.10, 0.04, 0.68, 0.24, colJade, { groundY: 1.4 });
      mbPaint.addBox(sx, 1.82, -1.10, 0.04, 0.24, 0.68, colJade, { groundY: 1.4 });
      // Paramedic equipment compartment latches & side step
      mbTrim.addBox(sx * 0.96, 0.42, 1.30, 0.18, 0.06, 1.15, colDark, { groundY: 0.38 });
      mbChrome.addTube([[sx * 0.94, 1.82, 1.65], [sx * 1.12, 1.82, 1.72], [sx * 1.12, 1.48, 1.72]], 0.016, 10, colDark, { groundY: 1.4 });
      mbTrim.addBox(sx * 1.12, 1.64, 1.72, 0.06, 0.28, 0.14, colDark, { groundY: 1.4 });
      for (const wz of [zFront, zRear]) {
        const aPts = [];
        for (let k = 0; k <= 18; k++) {
          const a = (Math.PI * k) / 18;
          aPts.push([sx * 0.96, 0.40 + 0.46 * Math.sin(a), wz + 0.46 * Math.cos(a)]);
        }
        mbTrim.addTube(aPts, 0.040, 12, colDark, { groundY: 0.1 });
      }
    }
    // Roof AC pod, green cross roof emblem & rear diamond-plate patient loading bumper step!
    mbPaint.addBox(0, 2.54, -1.35, 1.18, 0.16, 1.25, colIvory, { groundY: 2.45 });
    mbChrome.addBox(0, 0.56, -3.04, 2.16, 0.14, 0.26, colChrome, { groundY: 0.48 });
    for (const sx of [-0.94, 0.94]) mbPaint.addTube([[sx, 1.45, 1.76], [sx * 0.95, 2.02, 1.60]], 0.046, 12, colIvory, { groundY: 1.4 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "ambulance_glazing");
    mbGlass.addFlatQuad([-0.90, 1.42, 1.78], [0.90, 1.42, 1.78], [0.86, 1.98, 1.60], [-0.86, 1.98, 1.60], [0.16, 0.15, 0.14, 0.48], { groundY: 1.4 });
    for (const sx of [-1.01, 1.01]) mbGlass.addBox(sx, 1.70, 1.32, 0.04, 0.48, 0.84, [0.16, 0.15, 0.14, 0.46], { groundY: 1.4 });
    for (const sx of [-0.46, 0.46]) mbGlass.addBox(sx, 1.92, -2.99, 0.56, 0.62, 0.04, [0.16, 0.15, 0.14, 0.50], { groundY: 1.5 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash (Driver/Paramedic seats + interior Stryker-style medical stretcher & oxygen rack visible through rear windows!)
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbTrim = grp.addPrimitive(matTrim, "ambulance_seats_dash");
    const mbChrome = grp.addPrimitive(matChrome, "ambulance_stretcher_and_wheel");
    mbTrim.addBox(0, 1.32, 1.62, 1.76, 0.30, 0.44, colDark, { groundY: 1.1 });
    for (const sx of [-0.52, 0.52]) {
      mbTrim.addBox(sx, 1.06, 1.18, 0.48, 0.14, 0.46, colDark, { groundY: 0.9 });
      mbTrim.addBox(sx, 1.42, 0.96, 0.46, 0.56, 0.12, colJade, { groundY: 1.1 });
    }
    mbChrome.addBox(0, 1.18, -1.25, 0.68, 0.12, 1.95, colOrange, { groundY: 1.1 }); // Paramedic gurney!
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  childNodes.push(buildAmbWheel(scene, "WheelFL", -trackX, zFront, -1, false, matTrim, matChrome, matChrome, colDark, colChrome, colJade));
  childNodes.push(buildAmbWheel(scene, "WheelFR", trackX, zFront, 1, false, matTrim, matChrome, matChrome, colDark, colChrome, colJade));
  childNodes.push(buildAmbWheel(scene, "WheelRL", -trackX + 0.04, zRear, -1, true, matTrim, matChrome, matChrome, colDark, colChrome, colJade));
  childNodes.push(buildAmbWheel(scene, "WheelRR", trackX - 0.04, zRear, 1, true, matTrim, matChrome, matChrome, colDark, colChrome, colJade));

  // 8. Headlights_Taillights_Bumper (Zero-Blue Crimson + Amber emergency LED lightbar atop cab & box brow + perimeter scene strobes!)
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbChrome = grp.addPrimitive(matChrome, "ambulance_bumpers_grille");
    const mbAmber = grp.addPrimitive(matAmber, "ambulance_amber_strobes_heads");
    const mbRed = grp.addPrimitive(matRed, "ambulance_crimson_strobes_tails");

    mbChrome.addBox(0, 0.56, 3.04, 2.04, 0.28, 0.22, colChrome, { groundY: 0.4 });
    for (let g = 0; g < 6; g++) mbChrome.addBox(0, 0.80 + g * 0.075, 2.98, 1.24, 0.032, 0.06, colChrome, { groundY: 0.7 });
    for (let i = -3; i <= 3; i++) {
      (Math.abs(i) % 2 === 0 ? mbRed : mbAmber).addBox(i * 0.24, 2.24, 1.48, 0.20, 0.14, 0.24, Math.abs(i) % 2 === 0 ? colCrimson : colOrange, { groundY: 2.1, aoStrength: 0.04 });
      (Math.abs(i) % 2 === 1 ? mbRed : mbAmber).addBox(i * 0.28, 2.40, 0.80, 0.22, 0.16, 0.06, Math.abs(i) % 2 === 1 ? colCrimson : colAmber, { groundY: 2.3, aoStrength: 0.04 });
    }
    for (const sx of [-0.78, 0.78]) {
      mbAmber.addBox(sx, 0.96, 3.00, 0.32, 0.16, 0.05, colIvory, { groundY: 0.8, aoStrength: 0.04 });
      mbRed.addBox(sx * 1.15, 0.96, -2.99, 0.20, 0.38, 0.05, colCrimson, { groundY: 0.7, aoStrength: 0.04 });
      mbRed.addBox(sx * 1.15, 2.36, -2.99, 0.24, 0.18, 0.06, colCrimson, { groundY: 2.2, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V31_Root", children: childNodes, isRoot: true, extras: { shardId: "V31", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V31", title: "Ambulancia Cruz Verde Guadalajara", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V31_ambulancia_cruz_verde_guadalajara.glb", builderScript: "build_V31.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 2.2, heightY: 2.65, depthZ: 6.2 }, uiAccentHex: "#FFB74D",
    parts: ["V31_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V31_ambulancia_cruz_verde_guadalajara.glb:", JSON.stringify(stats));
}

buildCruzVerdeAmbulance();
