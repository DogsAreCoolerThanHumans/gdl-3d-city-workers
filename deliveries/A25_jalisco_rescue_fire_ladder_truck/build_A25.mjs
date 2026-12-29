#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: A25 — Bomberos Guadalajara Articulated Aerial Ladder Fire Truck
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "A25_jalisco_rescue_fire_ladder_truck.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildFireTruckWheel(scene, name, wx, wz, sideSign, matTire, matChrome, colTire, colChrome, colRed) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_heavy_tire`);
  const mbRim = grp.addPrimitive(matChrome, `${name}_chrome_rim`);

  const wheelR = 0.52, tireR = 0.14, cR = wheelR - tireR, segs = 78;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
  }
  mbTire.addTube(pts, tireR, 44, colTire, { groundY: 0.0, aoStrength: 0.36 });
  for (let t = 0; t < 52; t++) {
    const a = (TAU * t) / 52;
    const ly = wheelR + (wheelR - 0.015) * Math.sin(a);
    if (ly < 0.03) continue;
    mbTire.addBox(wx, ly, wz + (wheelR - 0.015) * Math.cos(a), 0.25, 0.025, 0.052, shadeColor(colTire, 0.84), { groundY: 0.0 });
  }
  mbRim.addTube([[wx - 0.11, wheelR, wz], [wx + 0.11, wheelR, wz]], 0.34, 54, colChrome, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * 0.12, wheelR, wz, 0.055, 0.10, 0.10, 12, 18, colRed, { groundY: 0.0 });
  for (let lug = 0; lug < 10; lug++) {
    const a = (TAU * lug) / 10;
    mbRim.addSphere(wx + sideSign * 0.125, wheelR + 0.20 * Math.sin(a), wz + 0.20 * Math.cos(a), 0.022, 0.022, 0.022, 8, 10, colChrome, { groundY: 0.0 });
  }
  return scene.addNode({ name, mesh: grp.index });
}

function buildFireLadderTruck() {
  const scene = new GltfSceneBuilder("A25_Bomberos_Guadalajara_Aerial_Ladder_Truck");
  const matRed = scene.addMaterial("Pintura_Bomberos_Rojo_A25", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.22 });
  const matChrome = scene.addMaterial("Escalera_Cromo_Inox_A25", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.90, roughnessFactor: 0.20 });
  const matDark = scene.addMaterial("Chasis_Llantas_A25", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.78 });
  const matGlass = scene.addMaterial("Cristal_Cabina_Bomberos_A25", { baseColorFactor: [0.18, 0.16, 0.15, 0.52], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Torreta_Ambar_Bomberos_A25", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.58, 0.10] });
  const matRedGlow = scene.addMaterial("Torreta_Roja_Bomberos_A25", { baseColorFactor: [1, 0.22, 0.14, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.14, 0.06] });

  const colRed = hexToLinear("#C41E16");
  const colIvory = hexToLinear("#F4EFE6");
  const colYellow = hexToLinear("#F0B028");
  const colOrange = hexToLinear("#FF6B00");
  const colDark = hexToLinear("#262422");
  const colChrome = hexToLinear("#E0DCD4");

  const childNodes = [];
  const zFront = 3.55, zRear = -2.45, trackX = 1.12;

  // 1. chassis_body_curved (Dual-cab Bomberos Guadalajara pumper/ladder chassis, roll-up aluminum doors, turntable & 10m extending aerial ladder!)
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbRed = grp.addPrimitive(matRed, "fire_engine_body_cab");
    const mbChrome = grp.addPrimitive(matChrome, "aerial_ladder_truss_bumpers_doors");
    const mbDark = grp.addPrimitive(matDark, "fire_engine_chassis_outriggers");

    // Heavy frame rails, outrigger stabilizer jacks & front chrome bull-bar bumper
    for (const sx of [-0.55, 0.55]) mbDark.addBox(sx, 0.58, 0.2, 0.18, 0.26, 9.8, colDark, { groundY: 0.4 });
    mbChrome.addBox(0, 0.62, 5.18, 2.58, 0.42, 0.34, colChrome, { groundY: 0.4 });
    // Sculpted dual-cab crew compartment (Z = 2.0..4.95 m, Y = 0.68..2.92 m) with rounded brow & chrome grille!
    mbRed.addBox(0, 1.38, 3.48, 2.48, 1.36, 2.95, colRed, { groundY: 0.68 });
    mbRed.addBox(0, 2.86, 3.40, 2.38, 0.22, 2.82, colIvory, { groundY: 2.7 });
    for (const sx of [-1.20, 1.20]) {
      mbRed.addCylinder(sx, 2.05, 4.88, 0.06, 0.06, 0.80, 14, colRed, { groundY: 2.0 });
      mbRed.addCylinder(sx, 2.05, 3.35, 0.06, 0.06, 0.80, 14, colRed, { groundY: 2.0 });
      mbRed.addCylinder(sx, 2.05, 2.05, 0.08, 0.08, 0.80, 14, colRed, { groundY: 2.0 });
    }
    for (let g = 0; g < 8; g++) mbChrome.addBox(0, 1.05 + g * 0.09, 4.98, 1.48, 0.035, 0.06, colChrome, { groundY: 0.9 });
    // Rear equipment body (Z = -4.6..+1.85 m) with 8 fluted aluminum roll-up equipment bay doors + pump panel + yellow/red safety chevrons!
    mbRed.addBox(0, 1.62, -1.35, 2.52, 1.88, 6.45, colRed, { groundY: 0.68 });
    mbRed.addBox(0, 1.45, 3.48, 2.52, 0.22, 2.98, colYellow, { groundY: 1.2 });
    for (const sx of [-1.27, 1.27]) {
      for (const bz of [-3.6, -1.8, 0.0, 1.2]) {
        for (let sl = 0; sl < 10; sl++) mbChrome.addBox(sx, 0.92 + sl * 0.14, bz, 0.04, 0.10, 1.38, sl % 2 === 0 ? colChrome : shadeColor(colChrome, 0.88), { groundY: 0.8 });
      }
      // Sculpted wheel-arch fenders
      for (const wz of [zFront, zRear]) {
        const archPts = [];
        for (let k = 0; k <= 24; k++) {
          const a = (Math.PI * k) / 24;
          archPts.push([sx, 0.52 + 0.58 * Math.sin(a), wz + 0.58 * Math.cos(a)]);
        }
        mbChrome.addTube(archPts, 0.055, 16, colChrome, { groundY: 0.1 });
      }
    }
    // Signature rotating hydraulic aerial ladder turntable + angled 10.2 m articulated steel truss ladder & water monitor nozzle!
    mbChrome.addCylinder(0, 2.56, -3.2, 0.92, 0.86, 0.48, 32, colChrome, { groundY: 2.5 });
    for (const sx of [-0.42, 0.42]) {
      // Lower & upper ladder truss chords angling forward over cab from Z=-3.5 (Y=3.05) to Z=+4.8 (Y=4.85)!
      mbChrome.addTube([[sx, 3.05, -3.5], [sx, 4.65, 4.8]], 0.055, 14, colChrome, { groundY: 3.0 });
      mbChrome.addTube([[sx, 3.72, -3.5], [sx, 5.32, 4.8]], 0.048, 14, colChrome, { groundY: 3.5 });
      for (let i = 0; i < 18; i++) {
        const u0 = i / 18, u1 = (i + 1) / 18;
        const z0 = -3.5 + 8.3 * u0, z1 = -3.5 + 8.3 * u1;
        const y0 = 3.05 + 1.60 * u0, y1 = 3.05 + 1.60 * u1;
        mbChrome.addTube([[sx, y0, z0], [sx, y0 + 0.67, z0]], 0.025, 8, colChrome, { groundY: 3.0 });
        mbChrome.addTube([[sx, y0, z0], [sx, y1 + 0.67, z1]], 0.022, 8, colChrome, { groundY: 3.0 });
      }
    }
    // 26 Tubular aluminum climbing rungs & twin hydraulic elevation rams!
    for (let r = 0; r < 26; r++) {
      const u = r / 25, z = -3.4 + 8.1 * u, y = 3.08 + 1.56 * u;
      mbChrome.addTube([[-0.42, y, z], [0.42, y, z]], 0.020, 8, colChrome, { groundY: 3.0 });
    }
    for (const sx of [-0.52, 0.52]) mbChrome.addTube([[sx, 2.75, -2.5], [sx, 3.55, -0.6]], 0.068, 16, colYellow, { groundY: 2.6 });
    childNodes.push(scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // 2. cabin_interior_seats (4 Firefighter crew seats with SCBA air-tank brackets + pump dash + steering wheel!)
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbDark = grp.addPrimitive(matDark, "firefighter_crew_seats");
    const mbChrome = grp.addPrimitive(matChrome, "fire_cab_wheel_tanks");
    mbDark.addBox(0, 1.95, 4.55, 2.2, 0.36, 0.52, colDark, { groundY: 1.8 });
    for (const [sx, sz] of [[-0.68, 3.95], [0.68, 3.95], [-0.68, 2.65], [0.68, 2.65]]) {
      mbDark.addBox(sx, 1.75, sz, 0.52, 0.16, 0.50, colDark, { groundY: 1.5 });
      mbDark.addBox(sx, 2.15, sz - 0.22, 0.50, 0.68, 0.14, colRed, { groundY: 1.8 });
      mbChrome.addCylinder(sx, 1.95, sz - 0.32, 0.08, 0.08, 0.45, 14, colYellow, { groundY: 1.8 }); // SCBA oxygen tank!
    }
    childNodes.push(scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // 3. glass_windshield_tinted
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matGlass, "fire_cab_windshield");
    mbGlass.addBox(0, 2.42, 4.92, 2.28, 0.72, 0.06, [0.18, 0.16, 0.15, 0.48], { groundY: 2.0 });
    for (const sx of [-1.23, 1.23]) mbGlass.addBox(sx, 2.42, 3.45, 0.05, 0.70, 2.65, [0.18, 0.16, 0.15, 0.48], { groundY: 2.0 });
    childNodes.push(scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  childNodes.push(buildFireTruckWheel(scene, "wheel_fl", -trackX, zFront, -1, matDark, matChrome, colDark, colChrome, colRed));
  childNodes.push(buildFireTruckWheel(scene, "wheel_fr", trackX, zFront, 1, matDark, matChrome, colDark, colChrome, colRed));
  childNodes.push(buildFireTruckWheel(scene, "wheel_rl", -trackX, zRear, -1, matDark, matChrome, colDark, colChrome, colRed));
  childNodes.push(buildFireTruckWheel(scene, "wheel_rr", trackX, zRear, 1, matDark, matChrome, colDark, colChrome, colRed));

  // 8. lights_head_tail (Zero-Blue Crimson + Amber emergency fire lightbar, grill wig-wags & rear beacons!)
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbAmber = grp.addPrimitive(matAmber, "fire_amber_strobes_headlamps");
    const mbRed = grp.addPrimitive(matRedGlow, "fire_crimson_lightbar_tails");

    for (let i = -4; i <= 4; i++) {
      (Math.abs(i) % 2 === 0 ? mbRed : mbAmber).addBox(i * 0.24, 3.04, 4.65, 0.20, 0.16, 0.28, Math.abs(i) % 2 === 0 ? colRed : colOrange, { groundY: 2.9, aoStrength: 0.04 });
    }
    for (const sx of [-0.95, 0.95]) {
      mbAmber.addBox(sx, 1.25, 4.98, 0.36, 0.18, 0.06, colIvory, { groundY: 1.0, aoStrength: 0.04 });
      mbRed.addBox(sx, 1.62, 4.98, 0.22, 0.14, 0.06, colRed, { groundY: 1.5, aoStrength: 0.04 });
      mbRed.addBox(sx * 1.05, 1.85, -4.60, 0.22, 0.42, 0.06, colRed, { groundY: 1.5, aoStrength: 0.04 });
      mbAmber.addCylinder(sx * 1.08, 2.58, -4.45, 0.11, 0.09, 0.26, 16, colOrange, { groundY: 2.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  scene.addNode({ name: "A25_Fire_Ladder_Truck_Root", children: childNodes, isRoot: true, extras: { shardId: "A25", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "A25", title: "Bomberos Guadalajara Articulated Aerial Ladder Fire Truck", category: "articulated", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "A25_jalisco_rescue_fire_ladder_truck.glb", builderScript: "build_A25.mjs",
    lat: 20.67672, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 0.0], yawDeg: 0.0,
    dimensionsM: { widthX: 2.7, heightY: 5.4, depthZ: 10.2 }, uiAccentHex: "#FF6B00",
    parts: ["chassis_body_curved", "cabin_interior_seats", "glass_windshield_tinted", "wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr", "lights_head_tail"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built A25_jalisco_rescue_fire_ladder_truck.glb:", JSON.stringify(stats));
}

buildFireLadderTruck();
