#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: V71 — Guadalajara Rapid Delivery Scooter with Thermal Box
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V71_delivery_moto_box_tapatio.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildScooterWheel(scene, name, wx, wz, matTire, matAlloy, colTire, colAlloy, colOrange) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matAlloy, `${name}_rim`);

  const wheelR = 0.24, tireR = 0.068, cR = wheelR - tireR, segs = 80;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
  }
  mbTire.addTube(pts, tireR, 44, colTire, { groundY: 0.0, aoStrength: 0.34 });
  for (let t = 0; t < 44; t++) {
    const a = (TAU * t) / 44;
    const ly = wheelR + (wheelR - 0.01) * Math.sin(a);
    if (ly < 0.02) continue;
    mbTire.addBox(wx, ly, wz + (wheelR - 0.01) * Math.cos(a), 0.11, 0.014, 0.028, shadeColor(colTire, 0.85), { groundY: 0.0 });
  }
  mbRim.addTube([[wx - 0.065, wheelR, wz], [wx + 0.065, wheelR, wz]], 0.165, 52, colAlloy, { groundY: 0.0 });
  for (let sp = 0; sp < 16; sp++) {
    const a = (TAU * sp) / 16;
    mbRim.addTube([[wx - 0.05, wheelR, wz], [wx + 0.05, wheelR + 0.155 * Math.sin(a), wz + 0.155 * Math.cos(a)]], 0.014, 16, colOrange, { groundY: 0.0 });
  }
  return scene.addNode({ name, mesh: grp.index });
}

function buildDeliveryScooter() {
  const scene = new GltfSceneBuilder("V71_Guadalajara_Delivery_Scooter_ThermalBox");
  const matBody = scene.addMaterial("Carenado_Scooter_V71", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.28 });
  const matBox = scene.addMaterial("Caja_Termica_Naranja_V71", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.08, roughnessFactor: 0.42 });
  const matSteel = scene.addMaterial("Horquilla_Parrilla_V71", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.82, roughnessFactor: 0.28 });
  const matTire = scene.addMaterial("Llantas_Scooter_V71", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.84 });
  const matGlass = scene.addMaterial("Parabrisas_Scooter_V71", { baseColorFactor: [0.84, 0.86, 0.84, 0.48], metallicFactor: 0.18, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matHead = scene.addMaterial("Faro_LED_Scooter_V71", { baseColorFactor: [1, 0.94, 0.76, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.72, 0.24] });
  const matTail = scene.addMaterial("Stop_Rojo_Scooter_V71", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.94, 0.14, 0.06] });

  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colIvory = hexToLinear("#F2ECE2");
  const colDark = hexToLinear("#262422");
  const colSilver = hexToLinear("#D8D4CC");
  const colAmber = hexToLinear("#FFB74D");
  const colCrimson = hexToLinear("#C4261C");

  const childNodes = [];
  // Iconic Zapopan/GDL food-delivery scooter pair parked side-by-side (Left X=-0.56: Orange Thermal Box; Right X=+0.56: Jade Thermal Box!)
  const xs = [-0.56, 0.56];

  // 1. chassis_body_curved (Curved Italian/Asian delivery scooter fairings, step-through deck, forks, rear steel racks & insulated thermal boxes!)
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbBody = grp.addPrimitive(matBody, "scooter_curved_fairings");
    const mbBox = grp.addPrimitive(matBox, "insulated_thermal_delivery_boxes");
    const mbSteel = grp.addPrimitive(matSteel, "scooter_forks_mufflers_racks");

    for (let i = 0; i < 2; i++) {
      const bx = xs[i], boxCol = i === 0 ? colOrange : colJade;
      // Curved sculpted front leg-shield fairing + step-through floorboard + bulbous rear side body panels!
      mbBody.addSphere(bx, 0.72, 0.44, 0.24, 0.34, 0.22, 22, 30, i === 0 ? colIvory : colDark, { groundY: 0.3 });
      mbBody.addBox(bx, 0.30, 0.02, 0.38, 0.10, 0.68, colDark, { groundY: 0.25 });
      mbBody.addSphere(bx, 0.58, -0.34, 0.24, 0.22, 0.46, 22, 30, i === 0 ? colIvory : colDark, { groundY: 0.3 });
      // Telescopic front forks + chrome exhaust canister + heavy welded tubular cargo box rack!
      for (const sx of [-0.09, 0.09]) mbSteel.addTube([[bx + sx, 0.24, 0.62], [bx + sx, 0.94, 0.40]], 0.024, 14, colSilver, { groundY: 0.24 });
      mbSteel.addTube([[bx + 0.16, 0.28, -0.18], [bx + 0.20, 0.36, -0.78]], 0.044, 18, colSilver, { groundY: 0.25 });
      for (const sx of [-0.22, 0.22]) mbSteel.addTube([[bx + sx, 0.72, -0.38], [bx + sx, 0.78, -0.92]], 0.018, 10, colDark, { groundY: 0.7 });
      // Large insulated courier thermal delivery backpack/box with reflective safety bands!
      mbBox.addBox(bx, 1.08, -0.68, 0.54, 0.52, 0.54, boxCol, { groundY: 0.8 });
      mbBox.addBox(bx, 1.35, -0.68, 0.56, 0.06, 0.56, shadeColor(boxCol, 0.86), { groundY: 1.3 });
      mbBox.addBox(bx, 1.08, -0.96, 0.48, 0.08, 0.02, colAmber, { groundY: 1.0 });
      // Center kickstand touching Y = 0.000
      mbSteel.addTube([[bx - 0.14, 0.26, -0.22], [bx - 0.18, 0.01, -0.32], [bx + 0.18, 0.01, -0.32], [bx + 0.14, 0.26, -0.22]], 0.014, 10, colDark, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // 2. cabin_interior_seats (Contoured dual-rider vinyl scooter saddles, handlebars, phone mounts & speedos!)
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbSeat = grp.addPrimitive(matBody, "scooter_saddles");
    const mbCtrl = grp.addPrimitive(matSteel, "scooter_bars_phone_mounts");
    for (const bx of xs) {
      mbSeat.addSphere(bx, 0.76, -0.16, 0.17, 0.08, 0.34, 18, 24, colDark, { groundY: 0.7 });
      mbCtrl.addTube([[bx - 0.34, 1.04, 0.34], [bx, 1.06, 0.42], [bx + 0.34, 1.04, 0.34]], 0.018, 12, colDark, { groundY: 1.0 });
      // Delivery GPS phone holder mounted on handlebar!
      mbCtrl.addBox(bx + 0.12, 1.14, 0.40, 0.08, 0.15, 0.02, colDark, { groundY: 1.05 });
      for (const sx of [-0.28, 0.28]) {
        mbCtrl.addTube([[bx + sx, 1.05, 0.38], [bx + sx * 1.18, 1.24, 0.36]], 0.010, 8, colSilver, { groundY: 1.0 });
        mbCtrl.addSphere(bx + sx * 1.20, 1.25, 0.36, 0.055, 0.04, 0.02, 10, 14, colDark, { groundY: 1.1 });
      }
    }
    childNodes.push(scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // 3. glass_windshield_tinted (Curved delivery rain windscreen atop front handlebars!)
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matGlass, "scooter_rain_windscreens");
    for (const bx of xs) mbGlass.addSphere(bx, 1.22, 0.48, 0.20, 0.22, 0.08, 16, 22, [0.84, 0.86, 0.84, 0.44], { groundY: 1.0 });
    childNodes.push(scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  childNodes.push(buildScooterWheel(scene, "wheel_fl", xs[0], 0.62, matTire, matSteel, colDark, colSilver, colOrange));
  childNodes.push(buildScooterWheel(scene, "wheel_rl", xs[0], -0.62, matTire, matSteel, colDark, colSilver, colOrange));
  childNodes.push(buildScooterWheel(scene, "wheel_fr", xs[1], 0.62, matTire, matSteel, colDark, colSilver, colJade));
  childNodes.push(buildScooterWheel(scene, "wheel_rr", xs[1], -0.62, matTire, matSteel, colDark, colSilver, colJade));

  // 8. lights_head_tail
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbHead = grp.addPrimitive(matHead, "scooter_headlamps");
    const mbTail = grp.addPrimitive(matTail, "scooter_taillamps");
    for (const bx of xs) {
      mbHead.addSphere(bx, 1.02, 0.56, 0.085, 0.075, 0.04, 14, 18, colIvory, { groundY: 0.9, aoStrength: 0.04 });
      mbTail.addBox(bx, 0.72, -0.82, 0.18, 0.08, 0.04, colCrimson, { groundY: 0.7, aoStrength: 0.04 });
      mbHead.addBox(bx, 1.22, -0.97, 0.42, 0.05, 0.02, colAmber, { groundY: 1.1, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  scene.addNode({ name: "V71_Delivery_Scooter_Root", children: childNodes, isRoot: true, extras: { shardId: "V71", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V71", title: "Guadalajara Rapid Delivery Scooter with Thermal Box", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V71_delivery_moto_box_tapatio.glb", builderScript: "build_V71.mjs",
    lat: 20.67672, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 0.0], yawDeg: 0.0,
    dimensionsM: { widthX: 1.85, heightY: 1.48, depthZ: 2.05 }, uiAccentHex: "#FF6B00",
    parts: ["chassis_body_curved", "cabin_interior_seats", "glass_windshield_tinted", "wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr", "lights_head_tail"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V71_delivery_moto_box_tapatio.glb:", JSON.stringify(stats));
}

buildDeliveryScooter();
