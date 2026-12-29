#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V28 — Patrulla Policía de Guadalajara Sedán Interceptor
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V28_patrulla_policia_de_guadalajara_sedan_intercep.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function addLoftedBody(mb, stations, rgba, opts = {}) {
  for (let s = 0; s < stations.length - 1; s++) {
    const r0 = stations[s], r1 = stations[s + 1];
    const n = r0.length;
    for (let i = 0; i < n; i++) mb.addFlatQuad(r0[i], r0[(i + 1) % n], r1[(i + 1) % n], r1[i], rgba, opts);
  }
  const capRing = (ring, reverse) => {
    let cx = 0, cy = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= ring.length; cy /= ring.length; cz /= ring.length;
    const ctr = [cx, cy, cz];
    for (let i = 0; i < ring.length; i++) {
      const p0 = ring[i], p1 = ring[(i + 1) % ring.length];
      if (reverse) mb.addFlatQuad(ctr, p1, p0, p0, rgba, opts);
      else mb.addFlatQuad(ctr, p0, p1, p1, rgba, opts);
    }
  };
  capRing(stations[0], true);
  capRing(stations[stations.length - 1], false);
}

function makeSedanStation(z, halfW, yBot, yBelt, yTop, topScale = 0.80, beltBulge = 1.04) {
  const pts = [];
  const segs = 36;
  for (let i = 0; i < segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a), sa = Math.sin(a);
    let x, y;
    if (sa >= 0) {
      const t = sa;
      x = halfW * ca * (beltBulge * (1 - t) + topScale * t + 0.08 * Math.sin(Math.PI * t));
      y = yBelt + (yTop - yBelt) * Math.pow(t, 0.72);
    } else {
      const t = -sa;
      x = halfW * ca * (beltBulge * (1 - t) + 0.88 * t);
      y = yBelt - (yBelt - yBot) * Math.pow(t, 0.72);
    }
    pts.push([x, y, z]);
  }
  return pts;
}

function buildInterceptorWheel(scene, name, wx, wz, sideSign, matTire, matAlloy, matBrake, colTire, colAlloy, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matAlloy, `${name}_steelie_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_rotor`);

  const wheelR = 0.34, tireR = 0.098, cR = wheelR - tireR, segs = 60;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
  }
  mbTire.addTube(pts, tireR, 32, colTire, { groundY: 0.0, aoStrength: 0.36 });
  for (let t = 0; t < 40; t++) {
    const a = (TAU * t) / 40;
    const ly = wheelR + (wheelR - 0.012) * Math.sin(a);
    if (ly < 0.025) continue;
    mbTire.addBox(wx, ly, wz + (wheelR - 0.012) * Math.cos(a), 0.18, 0.018, 0.036, shadeColor(colTire, 0.84), { groundY: 0.0 });
  }
  mbRim.addTube([[wx - 0.09, wheelR, wz], [wx + 0.09, wheelR, wz]], 0.24, 44, colTire, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * 0.088, wheelR, wz, 0.045, 0.115, 0.115, 12, 18, colAlloy, { groundY: 0.0 }); // Interceptor chrome center cap!
  for (let sp = 0; sp < 8; sp++) {
    const a = (TAU * sp) / 8;
    mbRim.addTube([[wx + sideSign * 0.07, wheelR + 0.09 * Math.sin(a), wz + 0.09 * Math.cos(a)], [wx + sideSign * 0.085, wheelR + 0.22 * Math.sin(a), wz + 0.22 * Math.cos(a)]], 0.016, 10, colAlloy, { groundY: 0.0 });
  }
  mbBrake.addTube([[wx - sideSign * 0.03, wheelR, wz], [wx + sideSign * 0.01, wheelR, wz]], 0.17, 26, colAlloy, { groundY: 0.0 });
  mbBrake.addBox(wx + sideSign * 0.02, wheelR + 0.06, wz - 0.11, 0.055, 0.10, 0.065, colAccent, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildPoliceInterceptorSedan() {
  const scene = new GltfSceneBuilder("V28_Patrulla_Policia_Guadalajara_Interceptor");

  const matPaint = scene.addMaterial("Carroceria_Patrulla_GDL_V28", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.22 });
  const matTrim = scene.addMaterial("Pushbar_Llantas_V28", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.22, roughnessFactor: 0.62 });
  const matAlloy = scene.addMaterial("Cromo_Rines_Escape_V28", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.22 });
  const matGlass = scene.addMaterial("Cristales_Patrulla_V28", { baseColorFactor: [0.14, 0.14, 0.13, 0.56], metallicFactor: 0.26, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Torreta_Ambar_Faros_V28", { baseColorFactor: [1, 0.92, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.62, 0.14] });
  const matRed = scene.addMaterial("Torreta_Roja_Calaveras_V28", { baseColorFactor: [1, 0.22, 0.14, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.96, 0.14, 0.06] });

  const colIvory = hexToLinear("#F2EFEA");
  const colCrimson = hexToLinear("#C83226");
  const colAmber = hexToLinear("#FFB74D");
  const colCharcoal = hexToLinear("#2E2C2A");
  const colGold = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");
  const colChrome = hexToLinear("#DCD8D0");

  const childNodes = [];
  // Dimensions: widthX 1.92, heightY 1.56, depthZ 4.95 (-2.47..+2.47) — Charger-style municipal patrol interceptor in Zero-Blue Ivory/Charcoal/Gold!
  const zFront = 1.48, zRear = -1.40, trackX = 0.80;

  // 1. Chassis_Body_Shell
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbBody = grp.addPrimitive(matPaint, "interceptor_lofted_shell");
    const mbTrim = grp.addPrimitive(matTrim, "interceptor_pushbar_spoiler_arches");
    const mbAlloy = grp.addPrimitive(matAlloy, "interceptor_exhaust_antennas");

    const stations = [
      makeSedanStation(-2.42, 0.80, 0.22, 0.58, 0.80, 0.86, 0.96),
      makeSedanStation(-2.18, 0.90, 0.18, 0.68, 0.92, 0.90, 1.03),
      makeSedanStation(-1.55, 0.93, 0.17, 0.72, 0.94, 0.92, 1.04),
      makeSedanStation(0.05, 0.93, 0.16, 0.72, 0.92, 0.93, 1.04),
      makeSedanStation(1.05, 0.92, 0.17, 0.70, 0.88, 0.91, 1.04),
      makeSedanStation(1.80, 0.90, 0.18, 0.64, 0.80, 0.87, 1.02),
      makeSedanStation(2.26, 0.85, 0.18, 0.52, 0.68, 0.82, 0.98),
      makeSedanStation(2.42, 0.74, 0.22, 0.42, 0.56, 0.78, 0.94),
    ];
    addLoftedBody(mbBody, stations, colIvory, { groundY: 0.0, aoStrength: 0.28 });

    // Patrol interceptor charcoal hood/doors accent stripe + gold stripe + greenhouse pillars + roof skin!
    mbTrim.addBox(0, 0.72, -0.05, 1.88, 0.18, 2.25, colCharcoal, { groundY: 0.6 });
    mbBody.addBox(0, 0.84, -0.05, 1.89, 0.07, 4.15, colGold, { groundY: 0.7 });
    mbBody.addBox(0, 1.40, -0.35, 1.24, 0.08, 1.35, colCharcoal, { groundY: 1.3 });
    for (const sx of [-1, 1]) {
      mbBody.addTube([[sx * 0.80, 0.88, 0.96], [sx * 0.64, 1.39, 0.34]], 0.042, 14, colCharcoal, { groundY: 0.8 });
      mbTrim.addTube([[sx * 0.79, 0.88, -0.22], [sx * 0.64, 1.40, -0.22]], 0.044, 14, colCharcoal, { groundY: 0.8 });
      mbBody.addTube([[sx * 0.80, 0.90, -1.62], [sx * 0.64, 1.39, -1.00]], 0.058, 14, colCharcoal, { groundY: 0.8 });
      for (const wz of [zFront, zRear]) {
        const aPts = [];
        for (let k = 0; k <= 28; k++) {
          const a = (Math.PI * k) / 28;
          aPts.push([sx * 0.94, 0.34 + 0.40 * Math.sin(a), wz + 0.40 * Math.cos(a)]);
        }
        mbTrim.addTube(aPts, 0.038, 16, colCharcoal, { groundY: 0.1 });
      }
      // Heavy steel police interceptor push-bumper uprights + A-pillar spotlight!
      mbTrim.addTube([[sx * 0.40, 0.24, 2.46], [sx * 0.40, 0.78, 2.48]], 0.044, 14, colCharcoal, { groundY: 0.2 });
      mbBody.addSphere(sx * 0.94, 0.98, 0.76, 0.095, 0.055, 0.075, 10, 14, colCharcoal, { groundY: 0.9 });
      mbAlloy.addTube([[sx * 0.56, 0.22, -2.12], [sx * 0.56, 0.22, -2.46]], 0.044, 16, colChrome, { groundY: 0.15 });
    }
    mbTrim.addTube([[-0.56, 0.62, 2.48], [0.56, 0.62, 2.48]], 0.038, 12, colCharcoal, { groundY: 0.5 });
    mbTrim.addBox(0, 0.96, -2.22, 1.48, 0.05, 0.20, colCharcoal, { groundY: 0.9 }); // Interceptor deck spoiler
    mbAlloy.addCylinder(0, 1.42, -0.92, 0.015, 0.008, 0.46, 10, colCharcoal, { groundY: 1.4 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "interceptor_tinted_glass");
    mbGlass.addFlatQuad([-0.78, 0.88, 0.96], [0.78, 0.88, 0.96], [0.62, 1.39, 0.34], [-0.62, 1.39, 0.34], [0.14, 0.14, 0.13, 0.50], { groundY: 0.8 });
    mbGlass.addFlatQuad([0.78, 0.90, -1.62], [-0.78, 0.90, -1.62], [-0.62, 1.39, -1.00], [0.62, 1.39, -1.00], [0.14, 0.14, 0.13, 0.50], { groundY: 0.8 });
    for (const sx of [-1, 1]) mbGlass.addFlatQuad([sx * 0.78, 0.88, 0.92], [sx * 0.78, 0.90, -1.56], [sx * 0.62, 1.38, -0.98], [sx * 0.62, 1.38, 0.32], [0.14, 0.14, 0.13, 0.48], { groundY: 0.8 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash (Police bucket seats, MDT patrol laptop mount, prisoner divider screen & steering wheel!)
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbTrim = grp.addPrimitive(matTrim, "interceptor_seats_and_cage");
    const mbAlloy = grp.addPrimitive(matAlloy, "interceptor_steering_mdt");
    mbTrim.addBox(0, 0.82, 0.68, 1.48, 0.24, 0.44, colCharcoal, { groundY: 0.6 });
    mbAlloy.addBox(0.06, 0.98, 0.44, 0.30, 0.24, 0.04, colGold, { groundY: 0.8 }); // Patrol MDT computer!
    for (const sx of [-0.38, 0.38]) {
      mbTrim.addBox(sx, 0.56, 0.02, 0.48, 0.14, 0.48, colCharcoal, { groundY: 0.4 });
      mbTrim.addBox(sx, 0.90, -0.20, 0.46, 0.56, 0.12, colCharcoal, { groundY: 0.5 });
    }
    mbTrim.addBox(0, 0.86, -0.45, 1.32, 0.68, 0.06, colCharcoal, { groundY: 0.5 }); // Security partition!
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  childNodes.push(buildInterceptorWheel(scene, "WheelFL", -trackX, zFront, -1, matTrim, matAlloy, matTrim, colCharcoal, colChrome, colOrange));
  childNodes.push(buildInterceptorWheel(scene, "WheelFR", trackX, zFront, 1, matTrim, matAlloy, matTrim, colCharcoal, colChrome, colOrange));
  childNodes.push(buildInterceptorWheel(scene, "WheelRL", -trackX, zRear, -1, matTrim, matAlloy, matTrim, colCharcoal, colChrome, colOrange));
  childNodes.push(buildInterceptorWheel(scene, "WheelRR", trackX, zRear, 1, matTrim, matAlloy, matTrim, colCharcoal, colChrome, colOrange));

  // 8. Headlights_Taillights_Bumper (Zero-Blue Crimson + Amber Patrol Roof Lightbar, Headlamps & Full-Width LED Taillight Bar!)
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbAmber = grp.addPrimitive(matAmber, "interceptor_amber_lightbar_heads");
    const mbRed = grp.addPrimitive(matRed, "interceptor_crimson_lightbar_tails");

    for (let i = -2; i <= 2; i++) {
      (Math.abs(i) % 2 === 0 ? mbRed : mbAmber).addBox(i * 0.24, 1.50, -0.24, 0.21, 0.11, 0.26, Math.abs(i) % 2 === 0 ? colCrimson : colAmber, { groundY: 1.4, aoStrength: 0.04 });
    }
    for (const sx of [-1, 1]) {
      mbAmber.addBox(sx * 0.60, 0.60, 2.34, 0.34, 0.12, 0.05, colIvory, { groundY: 0.5, aoStrength: 0.04 });
      mbRed.addBox(sx * 0.62, 0.72, -2.38, 0.42, 0.12, 0.05, colCrimson, { groundY: 0.5, aoStrength: 0.04 });
    }
    mbRed.addBox(0, 0.72, -2.40, 1.52, 0.05, 0.04, colCrimson, { groundY: 0.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V28_Root", children: childNodes, isRoot: true, extras: { shardId: "V28", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V28", title: "Patrulla Policia de Guadalajara Sedan Interceptor", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V28_patrulla_policia_de_guadalajara_sedan_intercep.glb", builderScript: "build_V28.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 1.92, heightY: 1.56, depthZ: 4.95 }, uiAccentHex: "#FF6B00",
    parts: ["V28_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V28_patrulla_policia_de_guadalajara_sedan_intercep.glb:", JSON.stringify(stats));
}

buildPoliceInterceptorSedan();
