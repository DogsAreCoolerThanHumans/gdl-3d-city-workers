#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: V70 — Classic Urban Mexican Compact Hatchback (Full Cabin & Hatch)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V70_chevy_compact_urban_gdl.glb");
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

function makeHatchStation(z, halfW, yBot, yBelt, yTop, topScale = 0.80, beltBulge = 1.05) {
  const pts = [];
  const segs = 44;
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

function buildCompactWheel(scene, name, wx, wz, sideSign, matTire, matAlloy, matBrake, colTire, colAlloy, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matAlloy, `${name}_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_disc`);

  const wheelR = 0.285, tubeR = 0.088, cR = wheelR - tubeR, segs = 72;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
  }
  mbTire.addTube(pts, tubeR, 40, colTire, { groundY: 0.0, aoStrength: 0.36 });
  for (let t = 0; t < 44; t++) {
    const a = (TAU * t) / 44;
    const ly = wheelR + (wheelR - 0.012) * Math.sin(a);
    if (ly < 0.025) continue;
    mbTire.addBox(wx, ly, wz + (wheelR - 0.012) * Math.cos(a), 0.155, 0.018, 0.034, shadeColor(colTire, 0.84), { groundY: 0.0 });
  }
  mbRim.addTube([[wx - 0.08, wheelR, wz], [wx + 0.08, wheelR, wz]], 0.198, 52, colAlloy, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * 0.072, wheelR, wz, 0.032, 0.052, 0.052, 16, 22, colAccent, { groundY: 0.0 });
  for (let sp = 0; sp < 12; sp++) {
    const a = (TAU * sp) / 12;
    mbRim.addTube(
      [[wx + sideSign * 0.062, wheelR + 0.042 * Math.sin(a), wz + 0.042 * Math.cos(a)], [wx + sideSign * 0.078, wheelR + 0.185 * Math.sin(a), wz + 0.185 * Math.cos(a)]],
      0.015,
      16,
      colAlloy,
      { groundY: 0.0 }
    );
  }
  mbBrake.addTube([[wx - sideSign * 0.02, wheelR, wz], [wx + sideSign * 0.01, wheelR, wz]], 0.135, 32, colAlloy, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildCompactHatchback() {
  const scene = new GltfSceneBuilder("V70_Classic_Urban_Compact_Hatchback");
  const matPaint = scene.addMaterial("Pintura_Rojo_Urbano_V70", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.28, roughnessFactor: 0.24 });
  const matTrim = scene.addMaterial("Defensas_Molduras_V70", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.62 });
  const matAlloy = scene.addMaterial("Rines_Aluminio_V70", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matTire = scene.addMaterial("Llantas_Compacto_V70", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.84 });
  const matInterior = scene.addMaterial("Interiores_Tela_V70", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.76 });
  const matGlass = scene.addMaterial("Cristales_Hatchback_V70", { baseColorFactor: [0.18, 0.16, 0.15, 0.54], metallicFactor: 0.22, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matHead = scene.addMaterial("Faros_Compacto_V70", { baseColorFactor: [1, 0.94, 0.76, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.72, 0.24] });
  const matTail = scene.addMaterial("Calaveras_Hatch_V70", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.94, 0.14, 0.06] });

  const colRed = hexToLinear("#C43622");
  const colCharcoal = hexToLinear("#282624");
  const colSilver = hexToLinear("#D8D4CC");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colCloth = hexToLinear("#4E4842");

  const childNodes = [];
  const zFront = 1.18, zRear = -1.16, trackX = 0.74;

  // 1. chassis_body_curved (Bubble-curved Mexican Chevy Pop/Monza 3-door hatchback silhouette!)
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbBody = grp.addPrimitive(matPaint, "hatchback_bubble_body");
    const mbTrim = grp.addPrimitive(matTrim, "hatchback_bumpers_arches_rack");
    const mbAlloy = grp.addPrimitive(matAlloy, "hatchback_exhaust_emblem");

    const lowerStations = [
      makeHatchStation(-1.82, 0.72, 0.22, 0.56, 0.84, 0.88, 0.96),
      makeHatchStation(-1.62, 0.80, 0.18, 0.64, 0.88, 0.92, 1.03),
      makeHatchStation(-1.10, 0.82, 0.17, 0.66, 0.86, 0.94, 1.05),
      makeHatchStation(0.0, 0.82, 0.16, 0.66, 0.85, 0.95, 1.05),
      makeHatchStation(0.95, 0.81, 0.17, 0.64, 0.82, 0.92, 1.04),
      makeHatchStation(1.52, 0.78, 0.18, 0.56, 0.72, 0.86, 1.00),
      makeHatchStation(1.88, 0.70, 0.21, 0.44, 0.58, 0.80, 0.94),
    ];
    addLoftedBody(mbBody, lowerStations, colRed, { groundY: 0.0, aoStrength: 0.28 });

    // Rounded bubble-hatch greenhouse pillars & curved rear hatch tailgate framing!
    for (const sx of [-1, 1]) {
      mbBody.addTube([[sx * 0.72, 0.84, 0.74], [sx * 0.62, 1.14, 0.44], [sx * 0.56, 1.40, 0.12]], 0.036, 16, colRed, { groundY: 0.6 });
      mbTrim.addTube([[sx * 0.71, 0.84, -0.25], [sx * 0.58, 1.41, -0.25]], 0.036, 16, colCharcoal, { groundY: 0.6 });
      mbBody.addTube([[sx * 0.72, 0.84, -1.68], [sx * 0.62, 1.18, -1.48], [sx * 0.56, 1.39, -1.24]], 0.056, 16, colRed, { groundY: 0.6 });
      mbBody.addTube([[sx * 0.56, 1.40, 0.12], [sx * 0.56, 1.42, -0.58], [sx * 0.56, 1.39, -1.24]], 0.040, 16, colRed, { groundY: 1.0 });
      for (const wz of [zFront, zRear]) {
        const archPts = [];
        for (let k = 0; k <= 36; k++) {
          const a = (Math.PI * k) / 36;
          archPts.push([sx * 0.835, 0.28 + 0.345 * Math.sin(a), wz + 0.355 * Math.cos(a)]);
        }
        mbTrim.addTube(archPts, 0.038, 22, colCharcoal, { groundY: 0.1 });
      }
      mbTrim.addTube([[sx * 0.81, 0.17, -0.78], [sx * 0.81, 0.17, 0.82]], 0.036, 16, colCharcoal, { groundY: 0.1 });
      mbBody.addSphere(sx * 0.84, 0.94, 0.56, 0.09, 0.055, 0.07, 14, 18, colCharcoal, { groundY: 0.8 });
    }
    for (let i = 0; i < 12; i++) {
      const z0 = -1.24 + (1.36 * i) / 12, z1 = -1.24 + (1.36 * (i + 1)) / 12;
      const y0 = 1.39 + 0.04 * Math.sin((Math.PI * i) / 12), y1 = 1.39 + 0.04 * Math.sin((Math.PI * (i + 1)) / 12);
      for (let j = -6; j < 6; j++) {
        const x0 = (j / 6) * 0.56, x1 = ((j + 1) / 6) * 0.56;
        const c0 = 0.04 * (1 - (x0 / 0.56) ** 2), c1 = 0.04 * (1 - (x1 / 0.56) ** 2);
        mbBody.addFlatQuad([x0, y0 + c0, z0], [x1, y0 + c1, z0], [x1, y1 + c1, z1], [x0, y1 + c0, z1], colRed, { groundY: 1.2 });
      }
    }
    // Roof spoiler lip, front matte bumper rub strip & chrome exhaust tip
    mbTrim.addBox(0, 1.40, -1.32, 1.12, 0.06, 0.18, colCharcoal, { groundY: 1.3 });
    mbAlloy.addTube([[0.42, 0.21, -1.55], [0.42, 0.21, -1.92]], 0.038, 20, colSilver, { groundY: 0.15 });
    childNodes.push(scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // 2. cabin_interior_seats
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbInt = grp.addPrimitive(matInterior, "hatch_cabin_seats_parcel_shelf");
    const mbAlloy = grp.addPrimitive(matAlloy, "hatch_steering_wheel");
    mbInt.addBox(0, 0.80, 0.50, 1.34, 0.24, 0.42, colCharcoal, { groundY: 0.6 });
    const swPts = [];
    for (let i = 0; i <= 32; i++) {
      const a = (TAU * i) / 32;
      swPts.push([-0.34 + 0.15 * Math.cos(a), 0.92 + 0.15 * Math.sin(a), 0.28]);
    }
    mbAlloy.addTube(swPts, 0.018, 16, colCharcoal, { groundY: 0.8 });
    for (const sx of [-0.34, 0.34]) {
      mbInt.addBox(sx, 0.54, -0.06, 0.44, 0.14, 0.46, colCloth, { groundY: 0.4 });
      mbInt.addBox(sx, 0.88, -0.26, 0.44, 0.54, 0.12, colCloth, { groundY: 0.5 });
      mbInt.addSphere(sx, 1.20, -0.26, 0.11, 0.09, 0.07, 12, 16, colCharcoal, { groundY: 1.0 });
    }
    mbInt.addBox(0, 0.56, -0.82, 1.22, 0.16, 0.44, colCloth, { groundY: 0.4 });
    mbInt.addBox(0, 0.88, -1.04, 1.22, 0.50, 0.14, colCloth, { groundY: 0.5 });
    mbInt.addBox(0, 0.86, -1.38, 1.20, 0.04, 0.48, colCharcoal, { groundY: 0.8 }); // Rear hatch parcel shelf!
    childNodes.push(scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // 3. glass_windshield_tinted
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matGlass, "hatchback_tinted_glass");
    for (let i = -6; i < 6; i++) {
      const u0 = i / 6, u1 = (i + 1) / 6;
      const zC0 = 0.06 * (1 - u0 * u0), zC1 = 0.06 * (1 - u1 * u1);
      mbGlass.addFlatQuad([u0 * 0.70, 0.85, 0.74 + zC0], [u1 * 0.70, 0.85, 0.74 + zC1], [u1 * 0.56, 1.40, 0.12 + zC1], [u0 * 0.56, 1.40, 0.12 + zC0], [0.18, 0.16, 0.15, 0.50], { groundY: 0.8 });
      mbGlass.addFlatQuad([u1 * 0.68, 0.86, -1.66 - zC1], [u0 * 0.68, 0.86, -1.66 - zC0], [u0 * 0.56, 1.38, -1.24 - zC0], [u1 * 0.56, 1.38, -1.24 - zC1], [0.18, 0.16, 0.15, 0.50], { groundY: 0.8 });
    }
    for (const sx of [-1, 1]) {
      mbGlass.addFlatQuad([sx * 0.70, 0.85, 0.70], [sx * 0.70, 0.85, -1.58], [sx * 0.56, 1.38, -1.20], [sx * 0.56, 1.38, 0.12], [0.18, 0.16, 0.15, 0.48], { groundY: 0.8 });
    }
    childNodes.push(scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  childNodes.push(buildCompactWheel(scene, "wheel_fl", -trackX, zFront, -1, matTire, matAlloy, matTrim, colCharcoal, colSilver, colOrange));
  childNodes.push(buildCompactWheel(scene, "wheel_fr", trackX, zFront, 1, matTire, matAlloy, matTrim, colCharcoal, colSilver, colOrange));
  childNodes.push(buildCompactWheel(scene, "wheel_rl", -trackX, zRear, -1, matTire, matAlloy, matTrim, colCharcoal, colSilver, colOrange));
  childNodes.push(buildCompactWheel(scene, "wheel_rr", trackX, zRear, 1, matTire, matAlloy, matTrim, colCharcoal, colSilver, colOrange));

  // 8. lights_head_tail
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbHead = grp.addPrimitive(matHead, "hatch_headlamps");
    const mbTail = grp.addPrimitive(matTail, "hatch_vertical_taillamps");
    for (const sx of [-1, 1]) {
      mbHead.addSphere(sx * 0.52, 0.58, 1.84, 0.085, 0.065, 0.045, 12, 16, colSilver, { groundY: 0.5, aoStrength: 0.04 });
      mbHead.addSphere(sx * 0.64, 0.58, 1.80, 0.048, 0.055, 0.04, 10, 14, colAmber, { groundY: 0.5, aoStrength: 0.04 });
      mbTail.addBox(sx * 0.62, 0.96, -1.72, 0.14, 0.42, 0.08, colRed, { groundY: 0.7, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  scene.addNode({ name: "V70_Compact_Hatchback_Root", children: childNodes, isRoot: true, extras: { shardId: "V70", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V70", title: "Classic Urban Mexican Compact Hatchback (Full Cabin & Hatch)", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V70_chevy_compact_urban_gdl.glb", builderScript: "build_V70.mjs",
    lat: 20.67672, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 0.0], yawDeg: 0.0,
    dimensionsM: { widthX: 1.84, heightY: 1.48, depthZ: 3.85 }, uiAccentHex: "#FF6B00",
    parts: ["chassis_body_curved", "cabin_interior_seats", "glass_windshield_tinted", "wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr", "lights_head_tail"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V70_chevy_compact_urban_gdl.glb:", JSON.stringify(stats));
}

buildCompactHatchback();
