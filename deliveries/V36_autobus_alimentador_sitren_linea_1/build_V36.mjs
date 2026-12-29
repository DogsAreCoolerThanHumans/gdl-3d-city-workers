#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V36 — Autobús Alimentador SiTren Línea 1
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V36_autobus_alimentador_sitren_linea_1.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildSitrenWheel(scene, name, wx, wz, sideSign, isDual, matTire, matRim, matBrake, colTire, colRim, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matRim, `${name}_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_rotor`);

  const wheelR = 0.46, tireR = 0.125, cR = wheelR - tireR, segs = 56;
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
      const ly = wheelR + (wheelR - 0.013) * Math.sin(a);
      if (ly < 0.028) continue;
      mbTire.addBox(ox, ly, wz + (wheelR - 0.013) * Math.cos(a), 0.20, 0.020, 0.042, shadeColor(colTire, 0.84), { groundY: 0.0 });
    }
  }
  mbRim.addTube([[wx - 0.12, wheelR, wz], [wx + 0.12, wheelR, wz]], 0.29, 36, colRim, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * (isDual ? 0.21 : 0.10), wheelR, wz, 0.045, 0.088, 0.088, 10, 14, colAccent, { groundY: 0.0 });
  for (let lug = 0; lug < 8; lug++) {
    const a = (TAU * lug) / 8;
    mbRim.addSphere(wx + sideSign * (isDual ? 0.22 : 0.11), wheelR + 0.16 * Math.sin(a), wz + 0.16 * Math.cos(a), 0.018, 0.018, 0.018, 6, 8, colTire, { groundY: 0.0 });
  }
  mbBrake.addTube([[wx - sideSign * 0.11, wheelR, wz], [wx - sideSign * 0.03, wheelR, wz]], 0.22, 24, colRim, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildSitrenFeederBus() {
  const scene = new GltfSceneBuilder("V36_Autobus_Alimentador_SiTren_Linea_1");

  const matPaint = scene.addMaterial("Carroceria_SiTren_V36", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.22, roughnessFactor: 0.26 });
  const matTrim = scene.addMaterial("Molduras_Llantas_V36", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.16, roughnessFactor: 0.74 });
  const matSteel = scene.addMaterial("Rines_Pasamanos_V36", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.26 });
  const matGlass = scene.addMaterial("Ventanas_SiTren_V36", { baseColorFactor: [0.16, 0.15, 0.14, 0.54], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Letrero_SiTren_L1_V36", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.60, 0.12] });
  const matTail = scene.addMaterial("Calaveras_SiTren_V36", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.14, 0.06] });

  const colWhite = hexToLinear("#E8E5DF");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colDark = hexToLinear("#2A2826");
  const colGold = hexToLinear("#D8914E");
  const colRed = hexToLinear("#B83B28");
  const colChrome = hexToLinear("#D8D4CC");

  const childNodes = [];
  // Dimensions: widthX 2.42, heightY 2.95, depthZ 8.6 (-4.3..+4.3) — SITEUR SiTren Línea 1 Vallarta–Juárez feeder minibus with front bicycle rack!
  const zFront = 2.45, zRear = -2.15, trackX = 0.98;

  // 1. Chassis_Body_Shell
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbPaint = grp.addPrimitive(matPaint, "sitren_body_shell");
    const mbTrim = grp.addPrimitive(matTrim, "sitren_pillars_arches_ac");
    const mbSteel = grp.addPrimitive(matSteel, "sitren_bike_rack_and_mirrors");

    mbPaint.addBox(0, 0.84, 0.0, 2.36, 0.88, 8.35, colWhite, { groundY: 0.40 });
    mbPaint.addBox(0, 0.68, 0.0, 2.38, 0.34, 8.38, colJade, { groundY: 0.40 });
    mbPaint.addBox(0, 0.96, 0.0, 2.39, 0.12, 8.40, colOrange, { groundY: 0.8 });
    mbPaint.addBox(0, 2.66, 0.0, 2.32, 0.28, 8.28, colWhite, { groundY: 2.5 });
    mbPaint.addBox(0, 2.88, -0.35, 1.56, 0.22, 2.8, colWhite, { groundY: 2.75 }); // Rooftop AC unit
    for (const sx of [-1.16, 1.16]) {
      for (let pz = -3.9; pz <= 3.9; pz += 1.30) mbTrim.addBox(sx, 1.90, pz, 0.08, 1.26, 0.12, colDark, { groundY: 1.2 });
      for (const wz of [zFront, zRear]) {
        const aPts = [];
        for (let k = 0; k <= 18; k++) {
          const a = (Math.PI * k) / 18;
          aPts.push([sx * 1.01, 0.46 + 0.52 * Math.sin(a), wz + 0.52 * Math.cos(a)]);
        }
        mbTrim.addTube(aPts, 0.042, 12, colDark, { groundY: 0.2 });
      }
      mbSteel.addTube([[sx, 2.15, 4.10], [sx * 1.15, 2.15, 4.30], [sx * 1.15, 1.78, 4.30]], 0.018, 10, colDark, { groundY: 1.7 });
      mbTrim.addBox(sx * 1.15, 1.94, 4.30, 0.07, 0.34, 0.16, colDark, { groundY: 1.7 });
    }
    mbPaint.addBox(0, 1.90, -4.14, 2.32, 1.26, 0.16, colWhite, { groundY: 1.2 });
    // Iconic SiTren Front Folding Dual-Bicycle Carrier Rack mounted ahead of front bumper (Z = +4.35 m)!
    mbSteel.addTube([[-0.88, 0.58, 4.24], [-0.88, 0.58, 4.42], [0.88, 0.58, 4.42], [0.88, 0.58, 4.24]], 0.024, 10, colDark, { groundY: 0.5 });
    for (const bx of [-0.45, 0.45]) mbSteel.addTube([[bx, 0.58, 4.38], [bx, 0.96, 4.34]], 0.020, 8, colOrange, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "sitren_glazing");
    mbGlass.addBox(0, 1.90, 4.16, 2.22, 1.22, 0.06, [0.16, 0.15, 0.14, 0.48], { groundY: 1.2 });
    for (const sx of [-1.18, 1.18]) mbGlass.addBox(sx, 1.90, 0.0, 0.04, 1.20, 7.9, [0.16, 0.15, 0.14, 0.46], { groundY: 1.2 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbTrim = grp.addPrimitive(matTrim, "sitren_seats_and_dash");
    const mbSteel = grp.addPrimitive(matSteel, "sitren_handrails_steering");
    mbTrim.addBox(-0.52, 1.28, 3.75, 0.98, 0.42, 0.56, colDark, { groundY: 1.0 });
    mbTrim.addBox(0.28, 1.18, 3.65, 0.32, 0.72, 0.32, colJade, { groundY: 0.8 }); // Mi Movilidad card validator!
    for (let r = 0; r < 7; r++) {
      const rz = -3.3 + r * 0.94;
      for (const sx of [-0.70, 0.70]) {
        mbTrim.addBox(sx, 1.02, rz, 0.80, 0.12, 0.42, colJade, { groundY: 0.8 });
        mbTrim.addBox(sx, 1.36, rz - 0.18, 0.80, 0.58, 0.10, colJade, { groundY: 1.0 });
      }
      if (r % 2 === 0) for (const sx of [-0.34, 0.34]) mbSteel.addCylinder(sx, 0.84, rz, 0.020, 0.020, 1.62, 8, colGold, { groundY: 0.84 });
    }
    for (const sx of [-0.34, 0.34]) mbSteel.addTube([[sx, 2.38, -3.4], [sx, 2.38, 3.0]], 0.022, 10, colGold, { groundY: 2.3 });
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  childNodes.push(buildSitrenWheel(scene, "WheelFL", -trackX, zFront, -1, false, matTrim, matSteel, matSteel, colDark, colChrome, colJade));
  childNodes.push(buildSitrenWheel(scene, "WheelFR", trackX, zFront, 1, false, matTrim, matSteel, matSteel, colDark, colChrome, colJade));
  childNodes.push(buildSitrenWheel(scene, "WheelRL", -trackX + 0.06, zRear, -1, true, matTrim, matSteel, matSteel, colDark, colChrome, colJade));
  childNodes.push(buildSitrenWheel(scene, "WheelRR", trackX - 0.06, zRear, 1, true, matTrim, matSteel, matSteel, colDark, colChrome, colJade));

  // 8. Headlights_Taillights_Bumper
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbTrim = grp.addPrimitive(matTrim, "sitren_bumpers");
    const mbAmber = grp.addPrimitive(matAmber, "sitren_led_matrix_and_heads");
    const mbTail = grp.addPrimitive(matTail, "sitren_taillights");

    mbTrim.addBox(0, 0.54, 4.22, 2.40, 0.28, 0.22, colDark, { groundY: 0.4 });
    mbTrim.addBox(0, 0.54, -4.22, 2.40, 0.28, 0.22, colDark, { groundY: 0.4 });
    mbAmber.addBox(0, 2.66, 4.18, 1.65, 0.20, 0.06, colOrange, { groundY: 2.5, aoStrength: 0.04 });
    for (const sx of [-0.88, 0.88]) {
      mbAmber.addBox(sx, 0.84, 4.20, 0.36, 0.16, 0.06, colWhite, { groundY: 0.7, aoStrength: 0.04 });
      mbTail.addBox(sx, 1.00, -4.22, 0.22, 0.42, 0.06, colRed, { groundY: 0.8, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V36_Root", children: childNodes, isRoot: true, extras: { shardId: "V36", route: "SiTren Línea 1", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V36", title: "Autobus Alimentador SiTren Linea 1", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V36_autobus_alimentador_sitren_linea_1.glb", builderScript: "build_V36.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 2.42, heightY: 2.95, depthZ: 8.6 }, uiAccentHex: "#2D6A4F",
    parts: ["V36_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V36_autobus_alimentador_sitren_linea_1.glb:", JSON.stringify(stats));
}

buildSitrenFeederBus();
