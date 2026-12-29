#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: A24 — Noticiero Al Chile GDL Twin-Turbine Broadcast Helicopter (Rotor Pivots)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "A24_news_helicopter_al_chile_gdl.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildLandingGearWheel(scene, name, wx, wz, matTire, matSteel, colTire, colSteel, colOrange) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_gear_tire`);
  const mbRim = grp.addPrimitive(matSteel, `${name}_gear_strut_rim`);

  const wheelR = 0.22, tireR = 0.072, cR = wheelR - tireR, segs = 76;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
  }
  mbTire.addTube(pts, tireR, 42, colTire, { groundY: 0.0, aoStrength: 0.34 });
  mbRim.addTube([[wx - 0.06, wheelR, wz], [wx + 0.06, wheelR, wz]], 0.142, 48, colSteel, { groundY: 0.0 });
  for (let sp = 0; sp < 10; sp++) {
    const a = (TAU * sp) / 10;
    mbRim.addTube([[wx, wheelR, wz], [wx, wheelR + 0.13 * Math.sin(a), wz + 0.13 * Math.cos(a)]], 0.012, 12, colOrange, { groundY: 0.0 });
  }
  // Retractable oleo-pneumatic shock strut connecting wheel up into fuselage sponsor!
  mbRim.addTube([[wx, wheelR, wz], [wx * 0.72, 0.82, wz]], 0.036, 16, colSteel, { groundY: 0.2 });
  mbRim.addCylinder(wx, wheelR + 0.15, wz, 0.048, 0.048, 0.22, 16, colOrange, { groundY: 0.2 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildNewsHelicopter() {
  const scene = new GltfSceneBuilder("A24_Noticiero_Al_Chile_GDL_Helicopter");
  const matPaint = scene.addMaterial("Fuselaje_AlChile_Naranja", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.22 });
  const matDark = scene.addMaterial("Carbono_Rotor_A24", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.32, roughnessFactor: 0.36 });
  const matSteel = scene.addMaterial("Turbinas_Mastil_A24", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.22 });
  const matGlass = scene.addMaterial("Cabina_Broadcast_A24", { baseColorFactor: [0.18, 0.16, 0.15, 0.52], metallicFactor: 0.26, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matGlow = scene.addMaterial("Foco_Broadcast_Ambar_A24", { baseColorFactor: [1, 0.92, 0.62, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.60, 0.12] });
  const matRed = scene.addMaterial("Estrobo_Rojo_A24", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.14, 0.06] });

  const colOrange = hexToLinear("#FF6B00");
  const colIvory = hexToLinear("#F4EFE6");
  const colDark = hexToLinear("#262422");
  const colGold = hexToLinear("#D8914E");
  const colAmber = hexToLinear("#FFB74D");
  const colSilver = hexToLinear("#D8D4CC");
  const colCrimson = hexToLinear("#C4261C");

  const childNodes = [];

  // 1. chassis_body_curved (Aerodynamic AW139-style twin-turbine news fuselage, 5-blade main rotor, Fenestron tail, broadcast Cineflex camera & microwave dish!)
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbPaint = grp.addPrimitive(matPaint, "news_heli_fuselage_and_tail");
    const mbDark = grp.addPrimitive(matDark, "rotors_shroud_camera_ball");
    const mbSteel = grp.addPrimitive(matSteel, "turbines_rotor_hub_antennas");

    // Streamlined twin-turbine fuselage teardrop (Z = -2.2..+3.2 m, Y = 0.65..2.35 m)
    mbPaint.addSphere(0, 1.48, 0.55, 1.10, 0.82, 2.55, 36, 52, colIvory, { groundY: 0.5 });
    mbPaint.addSphere(0, 1.12, 0.55, 1.11, 0.44, 2.48, 28, 44, colOrange, { groundY: 0.5 });
    mbDark.addBox(0, 1.38, 0.35, 2.24, 0.12, 3.15, colDark, { groundY: 1.0 });
    // Twin turboshaft engine doghouse cowling + exhaust nozzles
    mbDark.addSphere(0, 2.22, -0.35, 0.72, 0.36, 1.72, 28, 40, colDark, { groundY: 2.0 });
    for (const sx of [-0.36, 0.36]) mbSteel.addTube([[sx, 2.22, -1.15], [sx * 1.25, 2.22, -1.88]], 0.13, 28, colSilver, { groundY: 2.0 });

    // Bearingless 5-blade main rotor mast, swashplate & 11.4m composite rotor blades (Y = 2.48..3.32 m)
    const my = 2.48, mz = 0.25;
    mbSteel.addCylinder(0, my, mz, 0.12, 0.10, 0.74, 28, colSilver, { groundY: my });
    mbSteel.addRing(0, my + 0.28, mz, 0.14, 0.30, 0.08, 32, colGold, { groundY: my });
    mbDark.addSphere(0, my + 0.78, mz, 0.30, 0.13, 0.30, 14, 22, colDark, { groundY: my + 0.5 });
    for (let b = 0; b < 5; b++) {
      const a = (TAU * b) / 5;
      const ca = Math.cos(a), sa = Math.sin(a);
      mbSteel.addBox(0.55 * ca, my + 0.68, mz + 0.55 * sa, 0.65, 0.10, 0.20, colSilver, { yaw: -a, groundY: my });
      for (let s = 0; s < 10; s++) {
        const rMid = 0.92 + (4.60 * (s + 0.5)) / 10;
        const droop = -0.14 * Math.pow((s + 0.5) / 10, 2);
        (s === 9 ? mbPaint : mbDark).addBox(rMid * ca, my + 0.68 + droop, mz + rMid * sa, 0.46, 0.042, 0.28, s === 9 ? colOrange : colDark, { yaw: -a, groundY: my });
      }
    }

    // Tapered news tail boom + Fenestron ducted tail rotor + horizontal stabilizers (Z = -1.65..-6.35 m)
    const boomPts = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      boomPts.push([0, 1.66 + 0.16 * t, -1.65 - 4.70 * t]);
    }
    mbPaint.addTube(boomPts, 0.28, 32, colIvory, { groundY: 1.5 });
    mbDark.addBox(0, 1.78, -4.80, 2.45, 0.08, 0.52, colDark, { groundY: 1.5 });
    for (const sx of [-1.22, 1.22]) mbPaint.addBox(sx, 1.82, -4.80, 0.07, 0.64, 0.56, colOrange, { groundY: 1.5 });
    const fz = -6.25, fy = 1.90;
    const ductPts = [];
    for (let i = 0; i <= 44; i++) {
      const a = (TAU * i) / 44;
      ductPts.push([0, fy + 0.52 * Math.sin(a), fz + 0.52 * Math.cos(a)]);
    }
    mbDark.addTube(ductPts, 0.11, 22, colDark, { groundY: 1.4 });
    for (let b = 0; b < 10; b++) {
      const a = (TAU * b) / 10;
      mbPaint.addTube([[0, fy, fz], [0, fy + 0.44 * Math.sin(a), fz + 0.44 * Math.cos(a)]], 0.026, 10, colAmber, { groundY: 1.5 });
    }
    // Signature "Noticiero Al Chile GDL" nose-mounted 4K Cineflex broadcast gyro-camera turret + belly live-TV microwave dish!
    mbSteel.addTube([[0, 1.18, 2.85], [0, 0.96, 3.28]], 0.06, 14, colSilver, { groundY: 0.8 });
    mbDark.addSphere(0, 0.82, 3.28, 0.26, 0.24, 0.26, 18, 26, colDark, { groundY: 0.6 });
    mbSteel.addCylinder(0, 0.82, 3.52, 0.11, 0.11, 0.08, 20, colSilver, { groundY: 0.6 });
    mbSteel.addLathe(0, 0.48, -0.45, [[0.0, 0.0], [0.22, 0.06], [0.42, 0.18], [0.48, 0.24]], 28, colIvory, { groundY: 0.4 });
    childNodes.push(scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // 2. cabin_interior_seats (Dual pilot seats + rear live-TV camera operator console & glowing monitors!)
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbDark = grp.addPrimitive(matDark, "heli_seats_and_console");
    const mbGlow = grp.addPrimitive(matGlow, "broadcast_monitor_screens");
    for (const sx of [-0.40, 0.40]) {
      mbDark.addBox(sx, 1.22, 1.48, 0.44, 0.14, 0.44, colDark, { groundY: 1.0 });
      mbDark.addBox(sx, 1.56, 1.28, 0.42, 0.60, 0.12, colOrange, { groundY: 1.0 });
    }
    mbDark.addBox(0, 1.38, 0.15, 1.25, 0.42, 0.48, colDark, { groundY: 1.0 });
    for (const mx of [-0.32, 0.0, 0.32]) mbGlow.addBox(mx, 1.52, -0.10, 0.26, 0.20, 0.04, colAmber, { groundY: 1.3, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // 3. glass_windshield_tinted
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matGlass, "news_heli_cockpit_glass");
    mbGlass.addSphere(0, 1.56, 1.72, 1.00, 0.66, 1.38, 28, 40, [0.18, 0.16, 0.15, 0.48], { groundY: 1.0 });
    childNodes.push(scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  // 4-7. Four wheeled helicopter landing gear wheels resting strictly at Y = 0.000!
  childNodes.push(buildLandingGearWheel(scene, "wheel_fl", -0.26, 2.05, matDark, matSteel, colDark, colSilver, colOrange));
  childNodes.push(buildLandingGearWheel(scene, "wheel_fr", 0.26, 2.05, matDark, matSteel, colDark, colSilver, colOrange));
  childNodes.push(buildLandingGearWheel(scene, "wheel_rl", -1.16, -0.58, matDark, matSteel, colDark, colSilver, colOrange));
  childNodes.push(buildLandingGearWheel(scene, "wheel_rr", 1.16, -0.58, matDark, matSteel, colDark, colSilver, colOrange));

  // 8. lights_head_tail
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbGlow = grp.addPrimitive(matGlow, "news_heli_searchlight_nav");
    const mbRed = grp.addPrimitive(matRed, "news_heli_anticollision");
    mbRed.addSphere(0, 2.98, -6.25, 0.09, 0.12, 0.09, 12, 16, colCrimson, { groundY: 2.5, aoStrength: 0.04 });
    mbGlow.addSphere(0, 1.08, 3.06, 0.12, 0.12, 0.06, 12, 16, colAmber, { groundY: 1.0, aoStrength: 0.04 });
    for (const sx of [-1.22, 1.22]) mbGlow.addSphere(sx, 1.82, -4.52, 0.07, 0.07, 0.09, 10, 14, colOrange, { groundY: 1.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  scene.addNode({ name: "A24_News_Helicopter_Root", children: childNodes, isRoot: true, extras: { shardId: "A24", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "A24", title: "Noticiero Al Chile GDL Twin-Turbine Broadcast Helicopter (Rotor Pivots)", category: "articulated", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "A24_news_helicopter_al_chile_gdl.glb", builderScript: "build_A24.mjs",
    lat: 20.67672, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 0.0], yawDeg: 0.0,
    dimensionsM: { widthX: 11.4, heightY: 3.45, depthZ: 12.6 }, uiAccentHex: "#FF6B00",
    parts: ["chassis_body_curved", "cabin_interior_seats", "glass_windshield_tinted", "wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr", "lights_head_tail"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built A24_news_helicopter_al_chile_gdl.glb:", JSON.stringify(stats));
}

buildNewsHelicopter();
