#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V45 — Camioneta Pickup Clásica Tapatía Redilas Madera
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V45_camioneta_pickup_clasica_tapatia_redilas_mader.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildPickupWheel(scene, name, wx, wz, sideSign, matTire, matChrome, matBrake, colTire, colChrome, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matChrome, `${name}_hubcap_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_rotor`);

  const wheelR = 0.38, tireR = 0.11, cR = wheelR - tireR, segs = 60;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
  }
  mbTire.addTube(pts, tireR, 30, colTire, { groundY: 0.0, aoStrength: 0.36 });
  for (let t = 0; t < 36; t++) {
    const a = (TAU * t) / 36;
    const ly = wheelR + (wheelR - 0.012) * Math.sin(a);
    if (ly < 0.025) continue;
    mbTire.addBox(wx, ly, wz + (wheelR - 0.012) * Math.cos(a), 0.19, 0.018, 0.038, shadeColor(colTire, 0.84), { groundY: 0.0 });
  }
  mbRim.addTube([[wx - 0.09, wheelR, wz], [wx + 0.09, wheelR, wz]], 0.255, 40, colAccent, { groundY: 0.0 });
  // Classic domed chrome dog-dish pickup hubcap!
  mbRim.addSphere(wx + sideSign * 0.09, wheelR, wz, 0.055, 0.145, 0.145, 14, 22, colChrome, { groundY: 0.0 });
  mbBrake.addTube([[wx - sideSign * 0.04, wheelR, wz], [wx + sideSign * 0.01, wheelR, wz]], 0.18, 24, colChrome, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildClassicRedilasPickup() {
  const scene = new GltfSceneBuilder("V45_Pickup_Clasica_Tapatia_Redilas_Madera");

  const matPaint = scene.addMaterial("Carroceria_Pickup_Verde_V45", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.26, roughnessFactor: 0.32 });
  const matWood = scene.addMaterial("Redilas_Madera_Roble_V45", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.78 });
  const matChrome = scene.addMaterial("Cromo_Defensas_Parrilla_V45", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.90, roughnessFactor: 0.18 });
  const matDark = scene.addMaterial("Chasis_Llantas_V45", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.12, roughnessFactor: 0.82 });
  const matGlass = scene.addMaterial("Cristales_Pickup_V45", { baseColorFactor: [0.18, 0.16, 0.15, 0.52], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matHead = scene.addMaterial("Faros_Redondos_Ambar_V45", { baseColorFactor: [1, 0.94, 0.74, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.72, 0.24] });
  const matTail = scene.addMaterial("Calaveras_Pickup_V45", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.14, 0.06] });

  const colOchre = hexToLinear("#E6C79C");
  const colOak = hexToLinear("#C8643C");
  const colCrimson = hexToLinear("#9E3B2B");
  const colDark = hexToLinear("#4B3E35");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colChrome = hexToLinear("#E0DCD4");
  const colTire = hexToLinear("#242220");

  const childNodes = [];
  // Dimensions: widthX 2.02, heightY 1.92, depthZ 5.3 (-2.65..+2.65)
  const zFront = 1.65, zRear = -1.45, trackX = 0.84;

  // 1. Chassis_Body_Shell (1970s/80s Mexican F-150/C10 pickup cab + rounded fenders + iconic handcrafted wooden redilas cattle/produce rack!)
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbPaint = grp.addPrimitive(matPaint, "pickup_classic_cab_hood_bed");
    const mbWood = grp.addPrimitive(matWood, "wooden_redilas_stake_rack");
    const mbChrome = grp.addPrimitive(matChrome, "pickup_chrome_trim_mirrors");

    // Heavy lower truck frame & classic two-tone Jade & Cream hood/cab/bed lower body
    mbPaint.addBox(0, 0.82, 1.72, 1.92, 0.68, 1.76, colJade, { groundY: 0.45 }); // Sculpted front hood & fenders
    mbPaint.addBox(0, 0.82, 0.28, 1.92, 0.68, 1.18, colJade, { groundY: 0.45 }); // Lower cab doors
    mbPaint.addBox(0, 0.86, 1.02, 1.94, 0.16, 2.95, colOchre, { groundY: 0.7 }); // Classic two-tone cream body stripe!
    mbPaint.addBox(0, 1.76, 0.24, 1.78, 0.18, 1.10, colOchre, { groundY: 1.65 }); // Cream classic cab roof!
    for (const sx of [-0.88, 0.88]) {
      mbPaint.addTube([[sx, 1.14, 0.86], [sx * 0.94, 1.74, 0.72]], 0.042, 14, colJade, { groundY: 1.1 });
      mbPaint.addCylinder(sx, 1.14, -0.26, 0.052, 0.052, 0.62, 14, colJade, { groundY: 1.1 });
      mbChrome.addTube([[sx * 0.96, 1.56, 0.62], [sx * 1.12, 1.56, 0.66], [sx * 1.12, 1.24, 0.66], [sx * 0.96, 1.24, 0.62]], 0.015, 10, colChrome, { groundY: 1.2 });
      mbChrome.addBox(sx * 1.12, 1.40, 0.66, 0.04, 0.26, 0.14, colChrome, { groundY: 1.2 });
      for (const wz of [zFront, zRear]) {
        const aPts = [];
        for (let k = 0; k <= 24; k++) {
          const a = (Math.PI * k) / 24;
          aPts.push([sx * 1.08, 0.38 + 0.44 * Math.sin(a), wz + 0.44 * Math.cos(a)]);
        }
        mbChrome.addTube(aPts, 0.036, 14, colChrome, { groundY: 0.1 });
      }
    }
    // Classic Rear Cargo Bed Deck (Z = -2.55..-0.35 m) + Iconic Handcrafted Jalisco Oak-Slat Wooden Redilas Stake Rack rising to Y = 1.90 m!
    mbPaint.addBox(0, 0.76, -1.45, 1.94, 0.42, 2.22, colJade, { groundY: 0.5 });
    mbWood.addBox(0, 0.98, -1.45, 1.86, 0.06, 2.16, colDark, { groundY: 0.95 }); // Wooden plank bed floor
    // 10 Vertical oak stake posts + 5 horizontal varnished redilas wooden rail slats on Left, Right, Front & Rear Gate!
    for (const sx of [-0.94, 0.94]) {
      for (const pz of [-2.48, -1.96, -1.44, -0.92, -0.40]) {
        mbWood.addBox(sx, 1.44, pz, 0.075, 0.92, 0.075, colDark, { groundY: 0.96 });
      }
      for (let sl = 0; sl < 5; sl++) {
        mbWood.addBox(sx + (sx > 0 ? 0.04 : -0.04), 1.08 + sl * 0.19, -1.44, 0.036, 0.13, 2.18, sl % 2 === 0 ? colOak : shadeColor(colOchre, 0.82), { groundY: 1.0 });
      }
    }
    for (const ez of [-2.52, -0.38]) {
      for (let sl = 0; sl < 5; sl++) mbWood.addBox(0, 1.08 + sl * 0.19, ez, 1.94, 0.13, 0.04, sl % 2 === 0 ? colOak : shadeColor(colOchre, 0.82), { groundY: 1.0 });
    }
    // Stacked Jalisco harvest wooden produce crates & woven agave rope bundles inside the redilas bed!
    for (const [cx, cz, col] of [[-0.42, -1.85, colOchre], [0.42, -1.85, colOak], [-0.42, -1.05, colOak], [0.42, -1.05, colOchre]]) {
      mbWood.addBox(cx, 1.24, cz, 0.68, 0.46, 0.62, col, { groundY: 1.0 });
    }
    mbChrome.addTube([[0.58, 0.42, -2.15], [0.58, 0.42, -2.62]], 0.038, 16, colChrome, { groundY: 0.3 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "pickup_cab_glass");
    mbGlass.addFlatQuad([-0.82, 1.16, 0.84], [0.82, 1.16, 0.84], [0.78, 1.70, 0.72], [-0.78, 1.70, 0.72], [0.18, 0.16, 0.15, 0.46], { groundY: 1.1 });
    mbGlass.addBox(0, 1.44, -0.26, 1.56, 0.48, 0.04, [0.18, 0.16, 0.15, 0.46], { groundY: 1.1 });
    for (const sx of [-0.90, 0.90]) mbGlass.addBox(sx, 1.44, 0.28, 0.04, 0.50, 0.96, [0.18, 0.16, 0.15, 0.44], { groundY: 1.1 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash (Classic full-width bench seat, steel dash & thin-rim chrome steering wheel!)
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbWood = grp.addPrimitive(matWood, "pickup_bench_seat_dash");
    const mbChrome = grp.addPrimitive(matChrome, "pickup_classic_steering_wheel");
    mbWood.addBox(0, 1.10, 0.64, 1.62, 0.24, 0.34, colJade, { groundY: 0.9 });
    mbWood.addBox(0, 0.88, 0.12, 1.56, 0.16, 0.48, colOak, { groundY: 0.7 });
    mbWood.addBox(0, 1.24, -0.10, 1.56, 0.58, 0.14, colOak, { groundY: 0.9 });
    const swPts = [];
    for (let i = 0; i <= 28; i++) {
      const a = (TAU * i) / 28;
      swPts.push([-0.46 + 0.18 * Math.cos(a), 1.24 + 0.16 * Math.sin(a), 0.42]);
    }
    mbChrome.addTube(swPts, 0.016, 12, colOchre, { groundY: 1.1 });
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  childNodes.push(buildPickupWheel(scene, "WheelFL", -trackX, zFront, -1, matDark, matChrome, matChrome, colTire, colChrome, colJade));
  childNodes.push(buildPickupWheel(scene, "WheelFR", trackX, zFront, 1, matDark, matChrome, matChrome, colTire, colChrome, colJade));
  childNodes.push(buildPickupWheel(scene, "WheelRL", -trackX, zRear, -1, matDark, matChrome, matChrome, colTire, colChrome, colJade));
  childNodes.push(buildPickupWheel(scene, "WheelRR", trackX, zRear, 1, matDark, matChrome, matChrome, colTire, colChrome, colJade));

  // 8. Headlights_Taillights_Bumper (Chrome wraparound step bumpers, classic slatted grille & round sealed-beam headlamps!)
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbChrome = grp.addPrimitive(matChrome, "pickup_chrome_bumpers_grille");
    const mbHead = grp.addPrimitive(matHead, "pickup_round_headlamps");
    const mbTail = grp.addPrimitive(matTail, "pickup_taillamps");

    mbChrome.addBox(0, 0.48, 2.62, 1.98, 0.22, 0.18, colChrome, { groundY: 0.35 });
    mbChrome.addBox(0, 0.48, -2.62, 1.98, 0.22, 0.20, colChrome, { groundY: 0.35 });
    for (let g = 0; g < 6; g++) mbChrome.addBox(0, 0.68 + g * 0.07, 2.60, 1.24, 0.025, 0.05, colChrome, { groundY: 0.6 });
    for (const sx of [-0.74, 0.74]) {
      mbChrome.addRing(sx, 0.88, 2.60, 0.08, 0.11, 0.04, 20, colChrome, { groundY: 0.7 });
      mbHead.addSphere(sx, 0.88, 2.61, 0.085, 0.085, 0.035, 12, 16, colOchre, { groundY: 0.7, aoStrength: 0.04 });
      mbHead.addBox(sx, 0.68, 2.61, 0.16, 0.06, 0.04, colAmber, { groundY: 0.6, aoStrength: 0.04 });
      mbTail.addBox(sx * 1.15, 0.76, -2.58, 0.14, 0.28, 0.05, colCrimson, { groundY: 0.6, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V45_Root", children: childNodes, isRoot: true, extras: { shardId: "V45", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V45", title: "Camioneta Pickup Clasica Tapatia Redilas Madera", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V45_camioneta_pickup_clasica_tapatia_redilas_mader.glb", builderScript: "build_V45.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 2.02, heightY: 1.92, depthZ: 5.3 }, uiAccentHex: "#2D6A4F",
    parts: ["V45_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V45_camioneta_pickup_clasica_tapatia_redilas_mader.glb:", JSON.stringify(stats));
}

buildClassicRedilasPickup();
