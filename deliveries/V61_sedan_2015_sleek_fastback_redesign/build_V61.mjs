#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: V61 — 2015 Sleek Fastback Sedan High-Poly Aerodynamic Body & Flushed Spoiler
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V61_sedan_2015_sleek_fastback_redesign.glb");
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

function makeFastbackStation(z, halfW, yBot, yBelt, yTop, topScale = 0.76, beltBulge = 1.05) {
  const pts = [];
  const segs = 44;
  for (let i = 0; i < segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a), sa = Math.sin(a);
    let x, y;
    if (sa >= 0) {
      const t = sa;
      x = halfW * ca * (beltBulge * (1 - t) + topScale * t + 0.09 * Math.sin(Math.PI * t));
      y = yBelt + (yTop - yBelt) * Math.pow(t, 0.70);
    } else {
      const t = -sa;
      x = halfW * ca * (beltBulge * (1 - t) + 0.86 * t);
      y = yBelt - (yBelt - yBot) * Math.pow(t, 0.72);
    }
    pts.push([x, y, z]);
  }
  return pts;
}

function buildSportWheel(scene, name, wx, wz, sideSign, matTire, matAlloy, matBrake, colTire, colAlloy, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matAlloy, `${name}_alloy_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_disc`);

  const wheelR = 0.325, tubeR = 0.092, cR = wheelR - tubeR, segs = 72;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
  }
  mbTire.addTube(pts, tubeR, 40, colTire, { groundY: 0.0, aoStrength: 0.36 });
  for (let t = 0; t < 48; t++) {
    const a = (TAU * t) / 48;
    const ly = wheelR + (wheelR - 0.012) * Math.sin(a);
    if (ly < 0.025) continue;
    mbTire.addBox(wx, ly, wz + (wheelR - 0.012) * Math.cos(a), 0.175, 0.018, 0.036, shadeColor(colTire, 0.84), { groundY: 0.0 });
  }
  mbRim.addTube([[wx - 0.09, wheelR, wz], [wx + 0.09, wheelR, wz]], 0.235, 52, colAlloy, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * 0.08, wheelR, wz, 0.036, 0.056, 0.056, 16, 22, colTire, { groundY: 0.0 });
  // Twin-5 split Y-spoke 18" machined sport alloy wheels
  for (let sp = 0; sp < 10; sp++) {
    const a = (TAU * sp) / 10 + (sp % 2 === 0 ? -0.10 : 0.10);
    mbRim.addTube(
      [[wx + sideSign * 0.07, wheelR + 0.048 * Math.sin(a), wz + 0.048 * Math.cos(a)], [wx + sideSign * 0.088, wheelR + 0.215 * Math.sin(a), wz + 0.215 * Math.cos(a)]],
      0.015,
      16,
      colAlloy,
      { groundY: 0.0 }
    );
  }
  mbBrake.addTube([[wx - sideSign * 0.025, wheelR, wz], [wx + sideSign * 0.01, wheelR, wz]], 0.162, 32, colAlloy, { groundY: 0.0 });
  mbBrake.addBox(wx + sideSign * 0.018, wheelR + 0.06, wz - 0.11, 0.058, 0.105, 0.070, colAccent, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildSleekFastbackSedan() {
  const scene = new GltfSceneBuilder("V61_2015_Sleek_Fastback_Sedan");
  const matPaint = scene.addMaterial("Pintura_Plata_Titanio_V61", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.42, roughnessFactor: 0.20 });
  const matTrim = scene.addMaterial("Difusor_Spoiler_Carbono_V61", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.28, roughnessFactor: 0.44 });
  const matAlloy = scene.addMaterial("Rines_18_Maquinados_V61", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.90, roughnessFactor: 0.20 });
  const matTire = scene.addMaterial("Llantas_PerfilBajo_V61", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.84 });
  const matInterior = scene.addMaterial("Cabina_Piel_Oscura_V61", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.68 });
  const matGlass = scene.addMaterial("Cristales_Fastback_V61", { baseColorFactor: [0.16, 0.15, 0.14, 0.54], metallicFactor: 0.26, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matHead = scene.addMaterial("Faros_DRL_Ambar_V61", { baseColorFactor: [1, 0.95, 0.78, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.76, 0.30] });
  const matTail = scene.addMaterial("Calaveras_LED_Fastback_V61", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.96, 0.14, 0.06] });

  const colTitanium = hexToLinear("#B8B0A4");
  const colCharcoal = hexToLinear("#242220");
  const colSilver = hexToLinear("#DCD8D0");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colCrimson = hexToLinear("#C82218");
  const colLeather = hexToLinear("#38312B");

  const childNodes = [];
  const zFront = 1.40, zRear = -1.32, trackX = 0.82;

  // 1. chassis_body_curved (Sleek 2015 aerodynamic fastback loft + flushed ducktail spoiler + twin diffuser exhaust!)
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbBody = grp.addPrimitive(matPaint, "fastback_lofted_shell");
    const mbTrim = grp.addPrimitive(matTrim, "fastback_diffuser_grille_arches");
    const mbAlloy = grp.addPrimitive(matAlloy, "fastback_chrome_tips_trim");

    const lowerStations = [
      makeFastbackStation(-2.32, 0.78, 0.22, 0.56, 0.76, 0.84, 0.96),
      makeFastbackStation(-2.12, 0.88, 0.18, 0.68, 0.90, 0.88, 1.03),
      makeFastbackStation(-1.60, 0.92, 0.17, 0.70, 0.92, 0.92, 1.05),
      makeFastbackStation(-0.85, 0.92, 0.16, 0.70, 0.90, 0.93, 1.05),
      makeFastbackStation(0.15, 0.92, 0.16, 0.70, 0.89, 0.93, 1.05),
      makeFastbackStation(1.00, 0.91, 0.17, 0.68, 0.86, 0.91, 1.04),
      makeFastbackStation(1.68, 0.89, 0.18, 0.62, 0.78, 0.87, 1.02),
      makeFastbackStation(2.16, 0.84, 0.18, 0.50, 0.66, 0.82, 0.98),
      makeFastbackStation(2.36, 0.72, 0.21, 0.40, 0.54, 0.78, 0.94),
    ];
    addLoftedBody(mbBody, lowerStations, colTitanium, { groundY: 0.0, aoStrength: 0.28 });

    // Sweeping aerodynamic fastback roofline & pillars curving smoothly into the rear decklid!
    for (const sx of [-1, 1]) {
      mbBody.addTube([[sx * 0.78, 0.86, 0.94], [sx * 0.66, 1.18, 0.48], [sx * 0.58, 1.40, 0.05]], 0.038, 16, colTitanium, { groundY: 0.6 });
      mbTrim.addTube([[sx * 0.77, 0.86, -0.18], [sx * 0.62, 1.41, -0.25]], 0.036, 16, colCharcoal, { groundY: 0.6 });
      mbBody.addTube([[sx * 0.58, 1.40, 0.05], [sx * 0.60, 1.37, -0.65], [sx * 0.74, 1.08, -1.55], [sx * 0.80, 0.92, -2.02]], 0.054, 16, colTitanium, { groundY: 0.8 });
      for (const wz of [zFront, zRear]) {
        const archPts = [];
        for (let k = 0; k <= 36; k++) {
          const a = (Math.PI * k) / 36;
          archPts.push([sx * 0.935, 0.32 + 0.385 * Math.sin(a), wz + 0.395 * Math.cos(a)]);
        }
        mbTrim.addTube(archPts, 0.036, 22, colCharcoal, { groundY: 0.1 });
      }
      mbTrim.addTube([[sx * 0.91, 0.16, -0.90], [sx * 0.91, 0.16, 0.98]], 0.044, 16, colCharcoal, { groundY: 0.1 });
      mbBody.addSphere(sx * 0.94, 0.96, 0.74, 0.10, 0.052, 0.08, 14, 18, colTitanium, { groundY: 0.8 });
    }
    // Curved panoramic dark glass-tint roof arc
    for (let i = 0; i < 12; i++) {
      const z0 = -0.85 + (0.95 * i) / 12, z1 = -0.85 + (0.95 * (i + 1)) / 12;
      const y0 = 1.37 + 0.048 * Math.sin((Math.PI * i) / 12), y1 = 1.37 + 0.048 * Math.sin((Math.PI * (i + 1)) / 12);
      for (let j = -6; j < 6; j++) {
        const x0 = (j / 6) * 0.58, x1 = ((j + 1) / 6) * 0.58;
        const c0 = 0.045 * (1 - (x0 / 0.58) ** 2), c1 = 0.045 * (1 - (x1 / 0.58) ** 2);
        mbTrim.addFlatQuad([x0, y0 + c0, z0], [x1, y0 + c1, z0], [x1, y1 + c1, z1], [x0, y1 + c0, z1], colCharcoal, { groundY: 1.2 });
      }
    }
    // Signature flushed carbon lip spoiler integrated seamlessly along rear trunk crest + aggressive lower grille & twin chrome exhaust!
    const spPts = [];
    for (let i = -10; i <= 10; i++) {
      const u = i / 10;
      spPts.push([u * 0.74, 0.935 + 0.03 * (1 - u * u), -2.14 - 0.06 * (1 - u * u)]);
    }
    mbTrim.addTube(spPts, 0.036, 16, colCharcoal, { groundY: 0.8 });
    for (let g = 0; g < 7; g++) mbTrim.addBox(0, 0.30 + g * 0.038, 2.34, 1.15 - g * 0.04, 0.018, 0.05, colCharcoal, { groundY: 0.2 });
    for (const sx of [-0.52, 0.52]) mbAlloy.addTube([[sx, 0.22, -2.05], [sx, 0.22, -2.38]], 0.048, 22, colSilver, { groundY: 0.15 });
    childNodes.push(scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // 2. cabin_interior_seats
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbInt = grp.addPrimitive(matInterior, "fastback_leather_seats");
    const mbAlloy = grp.addPrimitive(matAlloy, "fastback_steering_console");
    mbInt.addBox(0, 0.82, 0.66, 1.48, 0.26, 0.46, colCharcoal, { groundY: 0.6 });
    mbInt.addBox(0, 0.58, 0.08, 0.30, 0.24, 1.25, colCharcoal, { groundY: 0.4 });
    const swPts = [];
    for (let i = 0; i <= 32; i++) {
      const a = (TAU * i) / 32;
      swPts.push([-0.38 + 0.16 * Math.cos(a), 0.94 + 0.16 * Math.sin(a), 0.42]);
    }
    mbAlloy.addTube(swPts, 0.018, 16, colCharcoal, { groundY: 0.8 });
    for (const sx of [-0.38, 0.38]) {
      mbInt.addBox(sx, 0.54, -0.02, 0.48, 0.14, 0.50, colLeather, { groundY: 0.4 });
      mbInt.addBox(sx, 0.90, -0.25, 0.48, 0.58, 0.12, colLeather, { groundY: 0.5 });
      mbInt.addSphere(sx, 1.24, -0.25, 0.12, 0.10, 0.07, 12, 16, colCharcoal, { groundY: 1.0 });
    }
    mbInt.addBox(0, 0.58, -0.82, 1.32, 0.16, 0.48, colLeather, { groundY: 0.4 });
    mbInt.addBox(0, 0.90, -1.04, 1.32, 0.50, 0.14, colLeather, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // 3. glass_windshield_tinted (Long sleek fastback windshield & sweeping rear hatch glass!)
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matGlass, "fastback_tinted_glass");
    for (let i = -6; i < 6; i++) {
      const u0 = i / 6, u1 = (i + 1) / 6;
      const zC0 = 0.08 * (1 - u0 * u0), zC1 = 0.08 * (1 - u1 * u1);
      mbGlass.addFlatQuad([u0 * 0.76, 0.87, 0.94 + zC0], [u1 * 0.76, 0.87, 0.94 + zC1], [u1 * 0.58, 1.40, 0.05 + zC1], [u0 * 0.58, 1.40, 0.05 + zC0], [0.16, 0.15, 0.14, 0.50], { groundY: 0.8 });
      mbGlass.addFlatQuad([u1 * 0.76, 0.92, -1.96 - zC1], [u0 * 0.76, 0.92, -1.96 - zC0], [u0 * 0.58, 1.36, -0.82 - zC0], [u1 * 0.58, 1.36, -0.82 - zC1], [0.16, 0.15, 0.14, 0.50], { groundY: 0.8 });
    }
    for (const sx of [-1, 1]) {
      mbGlass.addFlatQuad([sx * 0.76, 0.87, 0.88], [sx * 0.76, 0.90, -1.52], [sx * 0.58, 1.38, -0.80], [sx * 0.58, 1.38, 0.06], [0.16, 0.15, 0.14, 0.48], { groundY: 0.8 });
    }
    childNodes.push(scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  childNodes.push(buildSportWheel(scene, "wheel_fl", -trackX, zFront, -1, matTire, matAlloy, matTrim, colCharcoal, colSilver, colOrange));
  childNodes.push(buildSportWheel(scene, "wheel_fr", trackX, zFront, 1, matTire, matAlloy, matTrim, colCharcoal, colSilver, colOrange));
  childNodes.push(buildSportWheel(scene, "wheel_rl", -trackX, zRear, -1, matTire, matAlloy, matTrim, colCharcoal, colSilver, colOrange));
  childNodes.push(buildSportWheel(scene, "wheel_rr", trackX, zRear, 1, matTire, matAlloy, matTrim, colCharcoal, colSilver, colOrange));

  // 8. lights_head_tail (Sharp swept LED DRL headlamps + full-width crimson fastback tail light bar!)
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbHead = grp.addPrimitive(matHead, "fastback_led_headlamps");
    const mbTail = grp.addPrimitive(matTail, "fastback_led_tailbar");
    for (const sx of [-1, 1]) {
      mbHead.addTube([[sx * 0.36, 0.54, 2.28], [sx * 0.62, 0.58, 2.18], [sx * 0.78, 0.64, 1.98]], 0.032, 12, colAmber, { groundY: 0.5, aoStrength: 0.04 });
      mbHead.addSphere(sx * 0.58, 0.58, 2.20, 0.065, 0.050, 0.04, 12, 16, colSilver, { groundY: 0.5, aoStrength: 0.04 });
      mbTail.addBox(sx * 0.58, 0.70, -2.26, 0.44, 0.10, 0.05, colCrimson, { groundY: 0.5, aoStrength: 0.04 });
    }
    mbTail.addBox(0, 0.70, -2.28, 1.48, 0.04, 0.04, colCrimson, { groundY: 0.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  scene.addNode({ name: "V61_Sleek_Fastback_Root", children: childNodes, isRoot: true, extras: { shardId: "V61", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V61", title: "2015 Sleek Fastback Sedan High-Poly Aerodynamic Body & Flushed Spoiler", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V61_sedan_2015_sleek_fastback_redesign.glb", builderScript: "build_V61.mjs",
    lat: 20.67672, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 0.0], yawDeg: 0.0,
    dimensionsM: { widthX: 1.98, heightY: 1.48, depthZ: 4.78 }, uiAccentHex: "#FF6B00",
    parts: ["chassis_body_curved", "cabin_interior_seats", "glass_windshield_tinted", "wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr", "lights_head_tail"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V61_sedan_2015_sleek_fastback_redesign.glb:", JSON.stringify(stats));
}

buildSleekFastbackSedan();
