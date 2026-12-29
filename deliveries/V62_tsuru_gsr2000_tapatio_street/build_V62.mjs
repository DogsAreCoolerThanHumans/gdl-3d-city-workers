#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: V62 — Tuned Tapatío Tsuru GSR2000 Street/Taxi Spec (Detailed Interior)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V62_tsuru_gsr2000_tapatio_street.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function addLoftedBody(mb, stations, rgba, opts = {}) {
  for (let s = 0; s < stations.length - 1; s++) {
    const r0 = stations[s], r1 = stations[s + 1];
    const n = r0.length;
    for (let i = 0; i < n; i++) {
      const iN = (i + 1) % n;
      mb.addFlatQuad(r0[i], r0[iN], r1[iN], r1[i], rgba, opts);
    }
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

function makeCarStation(z, halfW, yBot, yBelt, yTop, topScale = 0.80, beltBulge = 1.04) {
  const pts = [];
  const segs = 44;
  for (let i = 0; i < segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a), sa = Math.sin(a);
    let x, y;
    if (sa >= 0) {
      const t = sa;
      x = halfW * ca * (beltBulge * (1 - t) + topScale * t + 0.08 * Math.sin(Math.PI * t));
      y = yBelt + (yTop - yBelt) * Math.pow(t, 0.75);
    } else {
      const t = -sa;
      x = halfW * ca * (beltBulge * (1 - t) + 0.88 * t);
      y = yBelt - (yBelt - yBot) * Math.pow(t, 0.72);
    }
    pts.push([x, y, z]);
  }
  return pts;
}

function buildDetailedWheel(scene, name, wx, wz, sideSign, matTire, matAlloy, matBrake, colTire, colRim, colCaliper, colGold) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matAlloy, `${name}_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_brake`);

  const wheelR = 0.305, tubeR = 0.095, cR = wheelR - tubeR, segs = 72;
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
    mbTire.addBox(wx, ly, wz + (wheelR - 0.012) * Math.cos(a), 0.165, 0.018, 0.036, shadeColor(colTire, 0.84), { groundY: 0.0 });
  }
  mbRim.addTube([[wx - 0.085, wheelR, wz], [wx + 0.085, wheelR, wz]], 0.215, 52, colRim, { groundY: 0.0 });
  mbRim.addTube([[wx + sideSign * 0.06, wheelR, wz], [wx + sideSign * 0.095, wheelR, wz]], 0.205, 52, colGold, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * 0.075, wheelR, wz, 0.035, 0.055, 0.055, 16, 22, colRim, { groundY: 0.0 });
  for (let sp = 0; sp < 16; sp++) {
    const a = (TAU * sp) / 16;
    mbRim.addTube(
      [[wx + sideSign * 0.065, wheelR + 0.045 * Math.sin(a), wz + 0.045 * Math.cos(a)], [wx + sideSign * 0.082, wheelR + 0.195 * Math.sin(a), wz + 0.195 * Math.cos(a)]],
      0.014,
      16,
      colGold,
      { groundY: 0.0 }
    );
  }
  for (let lug = 0; lug < 4; lug++) {
    const a = (TAU * lug) / 4 + Math.PI / 4;
    mbRim.addSphere(wx + sideSign * 0.086, wheelR + 0.042 * Math.sin(a), wz + 0.042 * Math.cos(a), 0.012, 0.012, 0.012, 8, 10, colTire, { groundY: 0.0 });
  }
  mbBrake.addTube([[wx - sideSign * 0.025, wheelR, wz], [wx + sideSign * 0.01, wheelR, wz]], 0.145, 32, colRim, { groundY: 0.0 });
  mbBrake.addBox(wx + sideSign * 0.015, wheelR + 0.06, wz - 0.10, 0.055, 0.095, 0.065, colCaliper, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildTsuruGsr2000() {
  const scene = new GltfSceneBuilder("V62_Tsuru_GSR2000_Tapatio_Street");
  const matPaint = scene.addMaterial("Pintura_Taxi_GDL_Amarillo", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.24 });
  const matTrim = scene.addMaterial("Aleron_Molduras_Carbono", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.22, roughnessFactor: 0.54 });
  const matAlloy = scene.addMaterial("Rines_Bronce_GSR2000", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.22 });
  const matTire = scene.addMaterial("Llantas_Deportivas_V62", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.84 });
  const matInterior = scene.addMaterial("Interiores_GSR2000_Recaro", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.72 });
  const matGlass = scene.addMaterial("Cristales_Polarizados_V62", { baseColorFactor: [0.16, 0.15, 0.14, 0.56], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matHead = scene.addMaterial("Faros_Ambar_Xenon_V62", { baseColorFactor: [1, 0.94, 0.74, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.74, 0.28] });
  const matTail = scene.addMaterial("Calaveras_Rojas_V62", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.94, 0.14, 0.06] });

  const colTaxiYellow = hexToLinear("#E8A428");
  const colIvory = hexToLinear("#F2ECE2");
  const colOrange = hexToLinear("#FF6B00");
  const colCharcoal = hexToLinear("#262422");
  const colGold = hexToLinear("#C99648");
  const colSilver = hexToLinear("#D6D2CA");
  const colCrimson = hexToLinear("#C4261C");
  const colRecaro = hexToLinear("#3B342E");

  const childNodes = [];
  const zFront = 1.32, zRear = -1.24, trackX = 0.76;

  // 1. chassis_body_curved
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbBody = grp.addPrimitive(matPaint, "tsuru_lofted_body");
    const mbTrim = grp.addPrimitive(matTrim, "tsuru_aero_lip_arches_spoiler");
    const mbChrome = grp.addPrimitive(matAlloy, "tsuru_exhaust_grille_badges");

    const lowerStations = [
      makeCarStation(-2.18, 0.76, 0.22, 0.52, 0.72, 0.88, 0.96),
      makeCarStation(-2.06, 0.84, 0.18, 0.62, 0.86, 0.92, 1.02),
      makeCarStation(-1.60, 0.86, 0.17, 0.66, 0.88, 0.94, 1.04),
      makeCarStation(-0.95, 0.86, 0.16, 0.66, 0.86, 0.95, 1.04),
      makeCarStation(0.05, 0.86, 0.16, 0.66, 0.86, 0.95, 1.04),
      makeCarStation(0.88, 0.86, 0.17, 0.66, 0.86, 0.94, 1.04),
      makeCarStation(1.58, 0.85, 0.18, 0.64, 0.82, 0.90, 1.02),
      makeCarStation(2.08, 0.82, 0.18, 0.54, 0.72, 0.86, 1.00),
      makeCarStation(2.24, 0.74, 0.22, 0.44, 0.60, 0.82, 0.95),
    ];
    addLoftedBody(mbBody, lowerStations, colTaxiYellow, { groundY: 0.0, aoStrength: 0.28 });

    for (const sx of [-1, 1]) {
      mbBody.addTube([[sx * 0.74, 0.84, 0.82], [sx * 0.64, 1.12, 0.55], [sx * 0.58, 1.37, 0.28]], 0.036, 16, colIvory, { groundY: 0.5 });
      mbTrim.addTube([[sx * 0.73, 0.84, -0.15], [sx * 0.62, 1.37, -0.15]], 0.042, 16, colCharcoal, { groundY: 0.5 });
      mbBody.addTube([[sx * 0.74, 0.84, -1.28], [sx * 0.64, 1.14, -1.04], [sx * 0.58, 1.37, -0.82]], 0.055, 16, colIvory, { groundY: 0.5 });
      mbBody.addTube([[sx * 0.58, 1.37, 0.28], [sx * 0.58, 1.39, -0.26], [sx * 0.58, 1.37, -0.82]], 0.040, 16, colIvory, { groundY: 1.0 });
      for (const wz of [zFront, zRear]) {
        const archPts = [];
        for (let k = 0; k <= 36; k++) {
          const a = (Math.PI * k) / 36;
          archPts.push([sx * 0.875, 0.30 + 0.365 * Math.sin(a), wz + 0.375 * Math.cos(a)]);
        }
        mbTrim.addTube(archPts, 0.038, 22, colCharcoal, { groundY: 0.1 });
      }
      mbTrim.addTube([[sx * 0.85, 0.17, -0.82], [sx * 0.85, 0.17, 0.90]], 0.042, 16, colCharcoal, { groundY: 0.1 });
      mbBody.addSphere(sx * 0.88, 0.94, 0.64, 0.095, 0.055, 0.075, 14, 18, colTaxiYellow, { groundY: 0.8 });
    }
    for (let i = 0; i < 12; i++) {
      const z0 = -0.82 + (1.10 * i) / 12, z1 = -0.82 + (1.10 * (i + 1)) / 12;
      const y0 = 1.38 + 0.035 * Math.sin((Math.PI * i) / 12), y1 = 1.38 + 0.035 * Math.sin((Math.PI * (i + 1)) / 12);
      for (let j = -6; j < 6; j++) {
        const x0 = (j / 6) * 0.58, x1 = ((j + 1) / 6) * 0.58;
        const c0 = 0.04 * (1 - (x0 / 0.58) ** 2), c1 = 0.04 * (1 - (x1 / 0.58) ** 2);
        mbBody.addFlatQuad([x0, y0 + c0, z0], [x1, y0 + c1, z0], [x1, y1 + c1, z1], [x0, y1 + c0, z1], colIvory, { groundY: 1.2 });
      }
    }
    mbTrim.addTube([[-0.82, 0.17, 2.22], [0, 0.17, 2.30], [0.82, 0.17, 2.22]], 0.042, 16, colCharcoal, { groundY: 0.1 });
    for (let g = 0; g < 6; g++) mbChrome.addBox(0, 0.44 + g * 0.042, 2.22, 1.05, 0.018, 0.05, colSilver, { groundY: 0.3 });
    mbTrim.addBox(0, 0.99, -2.02, 1.48, 0.045, 0.24, colCharcoal, { groundY: 0.9 });
    for (const sx of [-0.58, 0.58]) mbTrim.addBox(sx, 0.91, -2.02, 0.06, 0.14, 0.20, colCharcoal, { groundY: 0.85 });
    mbBody.addBox(0, 1.48, -0.18, 0.48, 0.14, 0.18, colOrange, { groundY: 1.4 });
    for (const sx of [0.46, 0.58]) mbChrome.addTube([[sx, 0.20, -1.85], [sx, 0.21, -2.28]], 0.044, 22, colSilver, { groundY: 0.15 });
    childNodes.push(scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // 2. cabin_interior_seats
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbInt = grp.addPrimitive(matInterior, "cabin_seats_dash");
    const mbChrome = grp.addPrimitive(matAlloy, "steering_wheel_gauges_shifter");
    mbInt.addBox(0, 0.80, 0.58, 1.38, 0.24, 0.42, colCharcoal, { groundY: 0.6 });
    mbInt.addBox(-0.34, 0.94, 0.55, 0.42, 0.14, 0.26, colRecaro, { groundY: 0.8 });
    mbInt.addBox(0, 0.56, 0.05, 0.26, 0.22, 1.15, colCharcoal, { groundY: 0.4 });
    const swPts = [];
    for (let i = 0; i <= 32; i++) {
      const a = (TAU * i) / 32;
      swPts.push([-0.34 + 0.16 * Math.cos(a), 0.92 + 0.16 * Math.sin(a), 0.34]);
    }
    mbChrome.addTube(swPts, 0.018, 16, colCharcoal, { groundY: 0.8 });
    mbChrome.addTube([[-0.34, 0.92, 0.34], [-0.34, 0.84, 0.52]], 0.028, 14, colSilver, { groundY: 0.8 });
    mbChrome.addTube([[0, 0.64, 0.22], [0, 0.82, 0.18]], 0.014, 12, colSilver, { groundY: 0.6 });
    mbChrome.addSphere(0, 0.84, 0.18, 0.028, 0.032, 0.028, 10, 14, colOrange, { groundY: 0.7 });
    for (const sx of [-0.34, 0.34]) {
      mbInt.addBox(sx, 0.54, -0.05, 0.46, 0.14, 0.48, colRecaro, { groundY: 0.4 });
      mbInt.addBox(sx, 0.88, -0.26, 0.46, 0.56, 0.12, colRecaro, { groundY: 0.5 });
      for (const bx of [-0.22, 0.22]) mbInt.addCylinder(sx + bx, 0.56, -0.22, 0.055, 0.050, 0.54, 14, colOrange, { groundY: 0.5 });
      mbInt.addSphere(sx, 1.22, -0.26, 0.12, 0.10, 0.07, 12, 16, colCharcoal, { groundY: 1.0 });
    }
    mbInt.addBox(0, 0.56, -0.78, 1.24, 0.16, 0.46, colRecaro, { groundY: 0.4 });
    mbInt.addBox(0, 0.90, -0.98, 1.24, 0.52, 0.14, colRecaro, { groundY: 0.5 });
    for (const hx of [-0.38, 0.38]) mbInt.addSphere(hx, 1.22, -0.98, 0.13, 0.10, 0.07, 12, 16, colCharcoal, { groundY: 1.0 });
    childNodes.push(scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // 3. glass_windshield_tinted
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matGlass, "tinted_greenhouse_glass");
    for (let i = -6; i < 6; i++) {
      const u0 = i / 6, u1 = (i + 1) / 6;
      const zCurve0 = 0.06 * (1 - u0 * u0), zCurve1 = 0.06 * (1 - u1 * u1);
      mbGlass.addFlatQuad([u0 * 0.72, 0.85, 0.82 + zCurve0], [u1 * 0.72, 0.85, 0.82 + zCurve1], [u1 * 0.58, 1.37, 0.28 + zCurve1], [u0 * 0.58, 1.37, 0.28 + zCurve0], [0.18, 0.16, 0.14, 0.52], { groundY: 0.8 });
      mbGlass.addFlatQuad([u1 * 0.72, 0.85, -1.26 - zCurve1], [u0 * 0.72, 0.85, -1.26 - zCurve0], [u0 * 0.58, 1.37, -0.82 - zCurve0], [u1 * 0.58, 1.37, -0.82 - zCurve1], [0.18, 0.16, 0.14, 0.52], { groundY: 0.8 });
    }
    for (const sx of [-1, 1]) {
      mbGlass.addFlatQuad([sx * 0.72, 0.85, 0.78], [sx * 0.72, 0.85, -1.20], [sx * 0.58, 1.36, -0.80], [sx * 0.58, 1.36, 0.26], [0.18, 0.16, 0.14, 0.48], { groundY: 0.8 });
    }
    childNodes.push(scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  childNodes.push(buildDetailedWheel(scene, "wheel_fl", -trackX, zFront, -1, matTire, matAlloy, matTrim, colCharcoal, colSilver, colOrange, colGold));
  childNodes.push(buildDetailedWheel(scene, "wheel_fr", trackX, zFront, 1, matTire, matAlloy, matTrim, colCharcoal, colSilver, colOrange, colGold));
  childNodes.push(buildDetailedWheel(scene, "wheel_rl", -trackX, zRear, -1, matTire, matAlloy, matTrim, colCharcoal, colSilver, colOrange, colGold));
  childNodes.push(buildDetailedWheel(scene, "wheel_rr", trackX, zRear, 1, matTire, matAlloy, matTrim, colCharcoal, colSilver, colOrange, colGold));

  // 8. lights_head_tail
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbHead = grp.addPrimitive(matHead, "headlights_and_fogs");
    const mbTail = grp.addPrimitive(matTail, "taillights_and_third_brake");
    const mbBezel = grp.addPrimitive(matTrim, "light_bezels");
    for (const sx of [-1, 1]) {
      mbBezel.addBox(sx * 0.56, 0.58, 2.18, 0.34, 0.16, 0.10, colCharcoal, { groundY: 0.5 });
      mbHead.addSphere(sx * 0.52, 0.58, 2.22, 0.07, 0.06, 0.04, 12, 16, colIvory, { groundY: 0.5, aoStrength: 0.04 });
      mbHead.addSphere(sx * 0.65, 0.58, 2.20, 0.055, 0.055, 0.04, 12, 16, colOrange, { groundY: 0.5, aoStrength: 0.04 });
      mbHead.addCylinder(sx * 0.58, 0.30, 2.24, 0.05, 0.05, 0.04, 16, colTaxiYellow, { groundY: 0.25, aoStrength: 0.04 });
      mbBezel.addBox(sx * 0.56, 0.64, -2.14, 0.42, 0.18, 0.08, colCharcoal, { groundY: 0.5 });
      mbTail.addBox(sx * 0.56, 0.66, -2.18, 0.38, 0.11, 0.04, colCrimson, { groundY: 0.5, aoStrength: 0.04 });
      mbHead.addBox(sx * 0.64, 0.58, -2.18, 0.18, 0.05, 0.04, colOrange, { groundY: 0.5, aoStrength: 0.04 });
    }
    mbTail.addBox(0, 1.02, -2.06, 0.52, 0.03, 0.04, colCrimson, { groundY: 0.9, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  scene.addNode({ name: "V62_Tsuru_GSR2000_Root", children: childNodes, isRoot: true, extras: { shardId: "V62", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V62", title: "Tuned Tapatio Tsuru GSR2000 Street/Taxi Spec (Detailed Interior)", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V62_tsuru_gsr2000_tapatio_street.glb", builderScript: "build_V62.mjs",
    lat: 20.67672, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 0.0], yawDeg: 0.0,
    dimensionsM: { widthX: 1.9, heightY: 1.56, depthZ: 4.55 }, uiAccentHex: "#FF6B00",
    parts: ["chassis_body_curved", "cabin_interior_seats", "glass_windshield_tinted", "wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr", "lights_head_tail"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V62_tsuru_gsr2000_tapatio_street.glb:", JSON.stringify(stats));
}

buildTsuruGsr2000();
