#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V46 — Camioneta SUV Blindada Escolta Ejecutiva
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V46_camioneta_suv_blindada_escolta_ejecutiva.glb");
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

function makeSuvStation(z, halfW, yBot, yBelt, yTop, topScale = 0.86, beltBulge = 1.03) {
  const pts = [];
  const segs = 32;
  for (let i = 0; i < segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a), sa = Math.sin(a);
    let x, y;
    if (sa >= 0) {
      const t = sa;
      x = halfW * ca * (beltBulge * (1 - t) + topScale * t + 0.06 * Math.sin(Math.PI * t));
      y = yBelt + (yTop - yBelt) * Math.pow(t, 0.78);
    } else {
      const t = -sa;
      x = halfW * ca * (beltBulge * (1 - t) + 0.88 * t);
      y = yBelt - (yBelt - yBot) * Math.pow(t, 0.74);
    }
    pts.push([x, y, z]);
  }
  return pts;
}

function buildArmoredWheel(scene, name, wx, wz, sideSign, matTire, matAlloy, matBrake, colTire, colAlloy, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_runflat_tire`);
  const mbRim = grp.addPrimitive(matAlloy, `${name}_forged_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_caliper_rotor`);

  const wheelR = 0.42, tireR = 0.125, cR = wheelR - tireR, segs = 60;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
  }
  mbTire.addTube(pts, tireR, 32, colTire, { groundY: 0.0, aoStrength: 0.36 });
  for (let t = 0; t < 40; t++) {
    const a = (TAU * t) / 40;
    const ly = wheelR + (wheelR - 0.013) * Math.sin(a);
    if (ly < 0.025) continue;
    mbTire.addBox(wx, ly, wz + (wheelR - 0.013) * Math.cos(a), 0.21, 0.020, 0.042, shadeColor(colTire, 0.84), { groundY: 0.0 });
  }
  mbRim.addTube([[wx - 0.10, wheelR, wz], [wx + 0.10, wheelR, wz]], 0.285, 44, colAlloy, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * 0.095, wheelR, wz, 0.042, 0.068, 0.068, 12, 16, colTire, { groundY: 0.0 });
  for (let sp = 0; sp < 10; sp++) {
    const a = (TAU * sp) / 10;
    mbRim.addTube(
      [[wx + sideSign * 0.08, wheelR + 0.055 * Math.sin(a), wz + 0.055 * Math.cos(a)], [wx + sideSign * 0.098, wheelR + 0.265 * Math.sin(a), wz + 0.265 * Math.cos(a)]],
      0.018,
      12,
      colAlloy,
      { groundY: 0.0 }
    );
  }
  mbBrake.addTube([[wx - sideSign * 0.03, wheelR, wz], [wx + sideSign * 0.01, wheelR, wz]], 0.20, 26, colAlloy, { groundY: 0.0 });
  mbBrake.addBox(wx + sideSign * 0.02, wheelR + 0.07, wz - 0.13, 0.06, 0.12, 0.075, colAccent, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildArmoredExecutiveSuv() {
  const scene = new GltfSceneBuilder("V46_SUV_Blindada_Escolta_Ejecutiva");

  const matPaint = scene.addMaterial("Blindaje_Obsidiana_V46", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.44, roughnessFactor: 0.20 });
  const matTrim = scene.addMaterial("Molduras_Tacticas_V46", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.22, roughnessFactor: 0.62 });
  const matAlloy = scene.addMaterial("Rines_Forjados_V46", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.22 });
  const matGlass = scene.addMaterial("Blindado_Nivel5_Cristal_V46", { baseColorFactor: [0.10, 0.10, 0.10, 0.72], metallicFactor: 0.30, roughnessFactor: 0.05, alphaMode: "BLEND", doubleSided: true });
  const matHead = scene.addMaterial("Faros_Y_Estrobos_Ambar_V46", { baseColorFactor: [1, 0.94, 0.74, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.70, 0.22] });
  const matTail = scene.addMaterial("Calaveras_LED_Rojas_V46", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.96, 0.14, 0.06] });

  const colObsidian = hexToLinear("#22201E");
  const colGunmetal = hexToLinear("#524D47");
  const colSilver = hexToLinear("#DCD6CC");
  const colGold = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");
  const colCrimson = hexToLinear("#C4261C");
  const colLeather = hexToLinear("#46382E");

  const childNodes = [];
  // Dimensions: widthX 2.08, heightY 1.94, depthZ 5.42 (-2.71..+2.71) — Full-size Suburban/Tahoe Level-V armored executive escort SUV!
  const zFront = 1.62, zRear = -1.58, trackX = 0.86;

  // 1. Chassis_Body_Shell (Lofted full-size armored SUV body, heavy steel push-bumper, running boards, armored pillars, roof comms rack & dual exhaust!)
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbBody = grp.addPrimitive(matPaint, "suv_armored_lofted_shell");
    const mbTrim = grp.addPrimitive(matTrim, "suv_pushbar_steps_arches_rack");
    const mbAlloy = grp.addPrimitive(matAlloy, "suv_grille_trim_exhaust");

    const stations = [
      makeSuvStation(-2.65, 0.88, 0.34, 0.76, 1.18, 0.90, 0.98),
      makeSuvStation(-2.45, 0.98, 0.30, 0.84, 1.24, 0.93, 1.02),
      makeSuvStation(-1.75, 1.02, 0.28, 0.88, 1.26, 0.94, 1.04),
      makeSuvStation(-0.20, 1.02, 0.28, 0.88, 1.26, 0.95, 1.04),
      makeSuvStation(1.05, 1.01, 0.28, 0.88, 1.24, 0.94, 1.03),
      makeSuvStation(1.95, 0.99, 0.30, 0.86, 1.18, 0.90, 1.02),
      makeSuvStation(2.52, 0.94, 0.30, 0.78, 1.08, 0.86, 0.98),
      makeSuvStation(2.68, 0.84, 0.34, 0.68, 0.94, 0.82, 0.94),
    ];
    addLoftedBody(mbBody, stations, colObsidian, { groundY: 0.0, aoStrength: 0.26 });

    // Heavy armored greenhouse pillars A/B/C/D & thick ballistic roof deck (Y = 1.24..1.90 m)
    mbBody.addBox(0, 1.86, -0.78, 1.72, 0.14, 3.35, colObsidian, { groundY: 1.75 });
    for (const sx of [-1, 1]) {
      mbBody.addTube([[sx * 0.90, 1.20, 1.12], [sx * 0.82, 1.84, 0.72]], 0.056, 14, colObsidian, { groundY: 1.1 });
      mbTrim.addTube([[sx * 0.90, 1.20, -0.15], [sx * 0.82, 1.84, -0.15]], 0.062, 14, colGunmetal, { groundY: 1.1 });
      mbTrim.addTube([[sx * 0.90, 1.20, -1.35], [sx * 0.82, 1.84, -1.35]], 0.062, 14, colGunmetal, { groundY: 1.1 });
      mbBody.addTube([[sx * 0.90, 1.20, -2.52], [sx * 0.82, 1.84, -2.40]], 0.078, 14, colObsidian, { groundY: 1.1 });
      // Armored side running boards, fender flares, tactical roof rails & wing mirrors
      mbTrim.addBox(sx * 1.02, 0.32, 0.02, 0.22, 0.06, 2.25, colGunmetal, { groundY: 0.28 });
      mbAlloy.addTube([[sx * 0.68, 1.94, -2.35], [sx * 0.68, 1.94, 0.65]], 0.028, 12, colSilver, { groundY: 1.9 });
      mbBody.addSphere(sx * 1.04, 1.28, 0.92, 0.12, 0.08, 0.09, 12, 16, colObsidian, { groundY: 1.2 });
      for (const wz of [zFront, zRear]) {
        const aPts = [];
        for (let k = 0; k <= 28; k++) {
          const a = (Math.PI * k) / 28;
          aPts.push([sx * 1.02, 0.42 + 0.48 * Math.sin(a), wz + 0.48 * Math.cos(a)]);
        }
        mbTrim.addTube(aPts, 0.044, 16, colGunmetal, { groundY: 0.1 });
      }
    }
    // Signature Escolta Ejecutiva front steel bull-bar push bumper, massive horizontal slat grille, dual UHF tactical roof antennas & quad exhaust!
    for (const sx of [-0.42, 0.42]) mbTrim.addTube([[sx, 0.34, 2.70], [sx, 0.98, 2.72]], 0.048, 14, colGunmetal, { groundY: 0.3 });
    for (const gy of [0.54, 0.88]) mbTrim.addTube([[-0.82, gy, 2.70], [0.82, gy, 2.70]], 0.042, 14, colGunmetal, { groundY: 0.5 });
    for (let g = 0; g < 6; g++) mbAlloy.addBox(0, 0.54 + g * 0.085, 2.66, 1.32, 0.032, 0.06, colSilver, { groundY: 0.5 });
    for (const az of [-1.8, -0.8]) mbAlloy.addCylinder(0, 1.92, az, 0.016, 0.008, 0.48, 10, colGunmetal, { groundY: 1.9 });
    for (const sx of [-0.68, -0.56, 0.56, 0.68]) mbAlloy.addTube([[sx, 0.36, -2.35], [sx, 0.36, -2.72]], 0.042, 16, colSilver, { groundY: 0.3 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim (Thick ballistic dark-tinted armored greenhouse glazing!)
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "armored_ballistic_glazing");
    mbGlass.addFlatQuad([-0.86, 1.22, 1.12], [0.86, 1.22, 1.12], [0.80, 1.82, 0.72], [-0.80, 1.82, 0.72], [0.10, 0.10, 0.10, 0.68], { groundY: 1.2 });
    mbGlass.addFlatQuad([0.84, 1.24, -2.54], [-0.84, 1.24, -2.54], [-0.78, 1.80, -2.40], [0.78, 1.80, -2.40], [0.10, 0.10, 0.10, 0.68], { groundY: 1.2 });
    for (const sx of [-1, 1]) mbGlass.addFlatQuad([sx * 0.89, 1.22, 1.05], [sx * 0.89, 1.22, -2.45], [sx * 0.82, 1.82, -2.35], [sx * 0.82, 1.82, 0.72], [0.10, 0.10, 0.10, 0.66], { groundY: 1.2 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash (3 Rows of executive leather captain chairs, center tactical console & steering wheel!)
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbTrim = grp.addPrimitive(matTrim, "executive_leather_seats");
    const mbAlloy = grp.addPrimitive(matAlloy, "steering_and_comms_console");
    mbTrim.addBox(0, 1.14, 0.88, 1.62, 0.30, 0.48, colObsidian, { groundY: 0.9 });
    mbTrim.addBox(0, 0.84, 0.22, 0.38, 0.36, 1.25, colObsidian, { groundY: 0.6 });
    const swPts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 24;
      swPts.push([-0.44 + 0.18 * Math.cos(a), 1.26 + 0.16 * Math.sin(a), 0.62]);
    }
    mbAlloy.addTube(swPts, 0.020, 12, colObsidian, { groundY: 1.1 });
    for (const rz of [0.18, -0.78, -1.68]) {
      for (const sx of [-0.44, 0.44]) {
        mbTrim.addBox(sx, 0.84, rz, 0.52, 0.16, 0.50, colLeather, { groundY: 0.7 });
        mbTrim.addBox(sx, 1.24, rz - 0.22, 0.50, 0.64, 0.14, colLeather, { groundY: 0.9 });
      }
    }
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  childNodes.push(buildArmoredWheel(scene, "WheelFL", -trackX, zFront, -1, matTrim, matAlloy, matTrim, colObsidian, colSilver, colOrange));
  childNodes.push(buildArmoredWheel(scene, "WheelFR", trackX, zFront, 1, matTrim, matAlloy, matTrim, colObsidian, colSilver, colOrange));
  childNodes.push(buildArmoredWheel(scene, "WheelRL", -trackX, zRear, -1, matTrim, matAlloy, matTrim, colObsidian, colSilver, colOrange));
  childNodes.push(buildArmoredWheel(scene, "WheelRR", trackX, zRear, 1, matTrim, matAlloy, matTrim, colObsidian, colSilver, colOrange));

  // 8. Headlights_Taillights_Bumper (LED headlamps, concealed grille Zero-Blue amber/crimson escort strobes & vertical LED taillights!)
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbHead = grp.addPrimitive(matHead, "suv_headlamps_and_grille_strobes");
    const mbTail = grp.addPrimitive(matTail, "suv_vertical_led_tails");

    for (const sx of [-1, 1]) {
      mbHead.addBox(sx * 0.76, 0.88, 2.64, 0.34, 0.16, 0.06, colSilver, { groundY: 0.7, aoStrength: 0.04 });
      mbHead.addBox(sx * 0.28, 0.78, 2.68, 0.18, 0.08, 0.05, colOrange, { groundY: 0.7, aoStrength: 0.04 }); // Grille amber escort strobe!
      mbTail.addBox(sx * 0.84, 1.02, -2.66, 0.18, 0.56, 0.06, colCrimson, { groundY: 0.7, aoStrength: 0.04 });
    }
    mbTail.addBox(0, 1.82, -2.44, 0.68, 0.05, 0.05, colCrimson, { groundY: 1.7, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V46_Root", children: childNodes, isRoot: true, extras: { shardId: "V46", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V46", title: "Camioneta SUV Blindada Escolta Ejecutiva", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V46_camioneta_suv_blindada_escolta_ejecutiva.glb", builderScript: "build_V46.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 2.08, heightY: 1.94, depthZ: 5.42 }, uiAccentHex: "#FF6B00",
    parts: ["V46_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V46_camioneta_suv_blindada_escolta_ejecutiva.glb:", JSON.stringify(stats));
}

buildArmoredExecutiveSuv();
