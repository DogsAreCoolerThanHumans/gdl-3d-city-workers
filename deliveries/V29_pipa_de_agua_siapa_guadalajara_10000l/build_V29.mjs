#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V29 — Pipa de Agua SIAPA Guadalajara 10000L
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V29_pipa_de_agua_siapa_guadalajara_10000l.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildTruckWheel(scene, name, wx, wz, sideSign, isDual, matTire, matRim, matBrake, colTire, colRim, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matRim, `${name}_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_rotor`);

  const wheelR = 0.49, tireR = 0.135, cR = wheelR - tireR, segs = 56;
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
      mbTire.addBox(ox, ly, wz + (wheelR - 0.014) * Math.cos(a), 0.22, 0.022, 0.044, shadeColor(colTire, 0.84), { groundY: 0.0 });
    }
  }
  mbRim.addTube([[wx - 0.13, wheelR, wz], [wx + 0.13, wheelR, wz]], 0.31, 36, colRim, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * (isDual ? 0.22 : 0.11), wheelR, wz, 0.05, 0.095, 0.095, 10, 14, colAccent, { groundY: 0.0 });
  for (let lug = 0; lug < 10; lug++) {
    const a = (TAU * lug) / 10;
    mbRim.addSphere(wx + sideSign * (isDual ? 0.23 : 0.12), wheelR + 0.18 * Math.sin(a), wz + 0.18 * Math.cos(a), 0.02, 0.02, 0.02, 6, 8, colTire, { groundY: 0.0 });
  }
  mbBrake.addTube([[wx - sideSign * 0.12, wheelR, wz], [wx - sideSign * 0.04, wheelR, wz]], 0.24, 24, colRim, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildSiapaWaterTanker() {
  const scene = new GltfSceneBuilder("V29_Pipa_Agua_SIAPA_Guadalajara_10000L");

  const matPaint = scene.addMaterial("Pintura_SIAPA_Blanco_V29", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.18, roughnessFactor: 0.26 });
  const matSteel = scene.addMaterial("Tanque_Inox_Tuberias_V29", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.24 });
  const matDark = scene.addMaterial("Chasis_Llantas_V29", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.12, roughnessFactor: 0.80 });
  const matGlass = scene.addMaterial("Cristal_Cabina_Pipa_V29", { baseColorFactor: [0.18, 0.16, 0.15, 0.54], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matHead = scene.addMaterial("Faros_Y_Torreta_Ambar_V29", { baseColorFactor: [1, 0.92, 0.62, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.64, 0.14] });
  const matTail = scene.addMaterial("Calaveras_Rojas_V29", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.14, 0.06] });

  const colWhite = hexToLinear("#E8E5DF");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colDark = hexToLinear("#2A2826");
  const colGold = hexToLinear("#D8914E");
  const colRed = hexToLinear("#B83B28");
  const colChrome = hexToLinear("#D8D4CC");

  const childNodes = [];
  // Dimensions: widthX 2.45, heightY 3.05, depthZ 7.8 (-3.9..+3.9)
  const zFront = 2.55, zRear = -1.95, trackX = 0.98;

  // 1. Chassis_Body_Shell (Cab-over truck chassis + 10,000L elliptical water tanker cylinder + baffles, catwalk, pump & hose reels!)
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbPaint = grp.addPrimitive(matPaint, "cab_and_10000l_tank");
    const mbSteel = grp.addPrimitive(matSteel, "tank_straps_catwalk_pipes");
    const mbDark = grp.addPrimitive(matDark, "ladder_frame_tanks_mudflaps");

    // Heavy C-channel steel frame rails + diesel tank + rear spray manifold
    for (const sx of [-0.46, 0.46]) mbDark.addBox(sx, 0.66, 0.0, 0.16, 0.24, 7.3, colDark, { groundY: 0.5 });
    mbSteel.addTube([[-0.98, 0.66, 0.95], [-0.98, 0.66, 1.85]], 0.24, 22, colChrome, { groundY: 0.4 });
    // Sculpted beveled forward-control Mexican delivery cab (Z = +1.85..+3.82 m, Y = 0.72..2.72 m)
    mbPaint.addBox(0, 1.42, 2.86, 2.28, 1.32, 1.92, colWhite, { groundY: 0.72 });
    mbPaint.addBox(0, 2.66, 2.74, 2.18, 0.22, 1.72, colWhite, { groundY: 2.5 });
    mbPaint.addBox(0, 1.48, 2.88, 2.30, 0.18, 1.94, colJade, { groundY: 1.2 });
    mbPaint.addBox(0, 1.32, 2.88, 2.30, 0.10, 1.94, colOrange, { groundY: 1.2 });
    for (const sx of [-1.10, 1.10]) {
      mbPaint.addTube([[sx, 2.02, 3.74], [sx * 0.96, 2.64, 3.55]], 0.055, 12, colWhite, { groundY: 2.0 });
      mbPaint.addCylinder(sx, 2.02, 1.96, 0.065, 0.065, 0.65, 12, colWhite, { groundY: 2.0 });
      // Side mirrors on tubular steel brackets
      mbSteel.addTube([[sx * 1.02, 2.38, 3.45], [sx * 1.20, 2.38, 3.52], [sx * 1.20, 1.96, 3.52], [sx * 1.02, 1.96, 3.45]], 0.018, 10, colDark, { groundY: 1.9 });
      mbDark.addBox(sx * 1.20, 2.18, 3.52, 0.06, 0.34, 0.16, colDark, { groundY: 1.9 });
      // Wheel arch mudguards
      for (const wz of [zFront, zRear]) {
        const aPts = [];
        for (let k = 0; k <= 18; k++) {
          const a = (Math.PI * k) / 18;
          aPts.push([sx * 1.04, 0.50 + 0.56 * Math.sin(a), wz + 0.56 * Math.cos(a)]);
        }
        mbDark.addTube(aPts, 0.048, 12, colDark, { groundY: 0.2 });
      }
    }
    // Iconic 10,000L SIAPA elliptical water cistern tank (Z = -3.45..+1.55 m, center Y = 1.88 m, R = 1.02 m) with domed bulkheads!
    const tSegs = 40, tRings = 16;
    for (let r = 0; r < tRings; r++) {
      const z0 = -3.35 + (4.80 * r) / tRings, z1 = -3.35 + (4.80 * (r + 1)) / tRings;
      for (let i = 0; i < tSegs; i++) {
        const a0 = (TAU * i) / tSegs, a1 = (TAU * (i + 1)) / tSegs;
        const rx = 1.12, ry = 0.88;
        const cBand = Math.abs(Math.sin(a0)) < 0.18 ? colJade : Math.abs(Math.sin(a0) + 0.24) < 0.08 ? colOrange : colWhite;
        mbPaint.addFlatQuad(
          [rx * Math.cos(a0), 1.86 + ry * Math.sin(a0), z0],
          [rx * Math.cos(a1), 1.86 + ry * Math.sin(a1), z0],
          [rx * Math.cos(a1), 1.86 + ry * Math.sin(a1), z1],
          [rx * Math.cos(a0), 1.86 + ry * Math.sin(a0), z1],
          cBand,
          { groundY: 0.9 }
        );
      }
    }
    // Front & rear elliptical domed tank endcaps
    mbPaint.addSphere(0, 1.86, 1.45, 1.12, 0.88, 0.32, 16, 32, colWhite, { groundY: 0.9 });
    mbPaint.addSphere(0, 1.86, -3.35, 1.12, 0.88, 0.32, 16, 32, colWhite, { groundY: 0.9 });
    // 5 Heavy steel mounting bands + top inspection hatch domes + rear climb ladder + water pump & side discharge hose tubes!
    for (const tz of [-2.8, -1.6, -0.4, 0.8]) {
      const bPts = [];
      for (let i = 0; i <= 36; i++) {
        const a = (TAU * i) / 36;
        bPts.push([1.14 * Math.cos(a), 1.86 + 0.90 * Math.sin(a), tz]);
      }
      mbSteel.addTube(bPts, 0.032, 10, colDark, { groundY: 0.9 });
      mbDark.addBox(0, 0.96, tz, 1.55, 0.34, 0.22, colDark, { groundY: 0.7 });
    }
    for (const hz of [-2.1, -0.8, 0.4]) mbSteel.addCylinder(0, 2.72, hz, 0.28, 0.26, 0.24, 22, colChrome, { groundY: 2.6 });
    // Non-slip rooftop catwalk & guardrails + rear climb ladder + gravity spray bar + side hose trays
    mbSteel.addBox(0, 2.82, -0.9, 0.68, 0.06, 4.4, colChrome, { groundY: 2.7 });
    for (const sx of [-0.40, 0.40]) mbSteel.addTube([[sx, 2.98, -3.1], [sx, 2.98, 1.2]], 0.022, 10, colGold, { groundY: 2.8 });
    for (const sx of [-0.22, 0.22]) mbSteel.addTube([[sx, 0.65, -3.72], [sx, 2.82, -3.62]], 0.022, 10, colChrome, { groundY: 0.6 });
    for (let r = 0; r < 8; r++) mbSteel.addTube([[-0.22, 0.82 + r * 0.28, -3.71 + r * 0.012], [0.22, 0.82 + r * 0.28, -3.71 + r * 0.012]], 0.016, 8, colChrome, { groundY: 0.7 });
    for (const sx of [-1.14, 1.14]) mbSteel.addTube([[sx, 1.25, -3.1], [sx, 1.25, 1.2]], 0.075, 16, colOrange, { groundY: 1.1 }); // Side water transfer hoses!
    mbSteel.addTube([[-1.05, 0.76, -3.78], [1.05, 0.76, -3.78]], 0.055, 14, colChrome, { groundY: 0.7 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "cab_windshield_and_windows");
    mbGlass.addFlatQuad([-1.04, 2.02, 3.74], [1.04, 2.02, 3.74], [1.00, 2.60, 3.56], [-1.00, 2.60, 3.56], [0.18, 0.16, 0.15, 0.48], { groundY: 2.0 });
    for (const sx of [-1.12, 1.12]) mbGlass.addBox(sx, 2.30, 2.86, 0.04, 0.54, 1.48, [0.18, 0.16, 0.15, 0.46], { groundY: 2.0 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbDark = grp.addPrimitive(matDark, "truck_seats_and_dash");
    const mbSteel = grp.addPrimitive(matSteel, "steering_wheel_shifter");
    mbDark.addBox(0, 1.92, 3.45, 2.0, 0.34, 0.48, colDark, { groundY: 1.7 });
    const swPts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 24;
      swPts.push([-0.62 + 0.20 * Math.cos(a), 2.12 + 0.12 * Math.sin(a), 3.16 + 0.16 * Math.sin(a)]);
    }
    mbSteel.addTube(swPts, 0.020, 10, colDark, { groundY: 2.0 });
    for (const sx of [-0.62, 0.58]) {
      mbDark.addBox(sx, 1.66, 2.58, 0.52, 0.16, 0.48, colDark, { groundY: 1.5 });
      mbDark.addBox(sx, 2.04, 2.34, 0.50, 0.62, 0.14, colGold, { groundY: 1.7 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  // 4-7. Four wheel assemblies (single fronts, dual heavy rear axles!)
  childNodes.push(buildTruckWheel(scene, "WheelFL", -trackX, zFront, -1, false, matDark, matSteel, matSteel, colDark, colChrome, colJade));
  childNodes.push(buildTruckWheel(scene, "WheelFR", trackX, zFront, 1, false, matDark, matSteel, matSteel, colDark, colChrome, colJade));
  childNodes.push(buildTruckWheel(scene, "WheelRL", -trackX + 0.06, zRear, -1, true, matDark, matSteel, matSteel, colDark, colChrome, colJade));
  childNodes.push(buildTruckWheel(scene, "WheelRR", trackX - 0.06, zRear, 1, true, matDark, matSteel, matSteel, colDark, colChrome, colJade));

  // 8. Headlights_Taillights_Bumper
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbDark = grp.addPrimitive(matDark, "bumpers_and_grille");
    const mbHead = grp.addPrimitive(matHead, "headlights_and_amber_beacon");
    const mbTail = grp.addPrimitive(matTail, "rear_taillights");

    mbDark.addBox(0, 0.72, 3.84, 2.36, 0.34, 0.24, colDark, { groundY: 0.5 });
    mbDark.addBox(0, 0.68, -3.72, 2.34, 0.26, 0.20, colDark, { groundY: 0.5 });
    for (let g = 0; g < 6; g++) mbDark.addBox(0, 1.15 + g * 0.10, 3.84, 1.48, 0.04, 0.06, colChrome, { groundY: 1.0 });
    for (const sx of [-0.90, 0.90]) {
      mbHead.addBox(sx, 0.96, 3.86, 0.34, 0.18, 0.05, colWhite, { groundY: 0.8, aoStrength: 0.04 });
      mbTail.addBox(sx, 0.74, -3.82, 0.38, 0.16, 0.05, colRed, { groundY: 0.6, aoStrength: 0.04 });
    }
    // Roof amber work lightbar atop SIAPA cab
    mbHead.addBox(0, 2.86, 3.10, 1.24, 0.16, 0.24, colOrange, { groundY: 2.7, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V29_Root", children: childNodes, isRoot: true, extras: { shardId: "V29", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V29", title: "Pipa de Agua SIAPA Guadalajara 10000L", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V29_pipa_de_agua_siapa_guadalajara_10000l.glb", builderScript: "build_V29.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 2.45, heightY: 3.05, depthZ: 7.8 }, uiAccentHex: "#D8914E",
    parts: ["V29_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V29_pipa_de_agua_siapa_guadalajara_10000l.glb:", JSON.stringify(stats));
}

buildSiapaWaterTanker();
