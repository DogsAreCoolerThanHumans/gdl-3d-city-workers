#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V33 — Camión Bomberos Protección Civil Jalisco
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V33_camion_bomberos_proteccion_civil_jalisco.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildFireWheel(scene, name, wx, wz, sideSign, isDual, matTire, matChrome, matBrake, colTire, colChrome, colRed) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matChrome, `${name}_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_rotor`);

  const wheelR = 0.51, tireR = 0.135, cR = wheelR - tireR, segs = 56;
  const offsets = isDual ? [wx - sideSign * 0.145, wx + sideSign * 0.145] : [wx];
  for (const ox of offsets) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      pts.push([ox, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
    }
    mbTire.addTube(pts, tireR, 28, colTire, { groundY: 0.0, aoStrength: 0.36 });
    for (let t = 0; t < 32; t++) {
      const a = (TAU * t) / 32;
      const ly = wheelR + (wheelR - 0.014) * Math.sin(a);
      if (ly < 0.03) continue;
      mbTire.addBox(ox, ly, wz + (wheelR - 0.014) * Math.cos(a), 0.22, 0.020, 0.044, shadeColor(colTire, 0.84), { groundY: 0.0 });
    }
  }
  mbRim.addTube([[wx - 0.13, wheelR, wz], [wx + 0.13, wheelR, wz]], 0.33, 36, colChrome, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * (isDual ? 0.22 : 0.11), wheelR, wz, 0.05, 0.095, 0.095, 10, 14, colRed, { groundY: 0.0 });
  for (let lug = 0; lug < 10; lug++) {
    const a = (TAU * lug) / 10;
    mbRim.addSphere(wx + sideSign * (isDual ? 0.23 : 0.12), wheelR + 0.18 * Math.sin(a), wz + 0.18 * Math.cos(a), 0.02, 0.02, 0.02, 6, 8, colTire, { groundY: 0.0 });
  }
  mbBrake.addTube([[wx - sideSign * 0.12, wheelR, wz], [wx - sideSign * 0.04, wheelR, wz]], 0.24, 24, colChrome, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildProteccionCivilFireTruck() {
  const scene = new GltfSceneBuilder("V33_Camion_Bomberos_Proteccion_Civil_Jalisco");

  const matRed = scene.addMaterial("Carroceria_Bomberos_V33", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.22 });
  const matChrome = scene.addMaterial("Inox_Puertas_Canon_V33", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.20 });
  const matDark = scene.addMaterial("Chasis_Llantas_V33", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.80 });
  const matGlass = scene.addMaterial("Cristal_Cabina_V33", { baseColorFactor: [0.18, 0.16, 0.15, 0.54], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Torreta_Ambar_Faros_V33", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.60, 0.12] });
  const matRedGlow = scene.addMaterial("Torreta_Roja_V33", { baseColorFactor: [1, 0.22, 0.14, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.96, 0.14, 0.06] });

  const colIvory = hexToLinear("#F2EFEA");
  const colCrimson = hexToLinear("#C83226");
  const colAmber = hexToLinear("#FFB74D");
  const colDark = hexToLinear("#2E2C2A");
  const colGold = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");
  const colChrome = hexToLinear("#DEDAD2");

  const childNodes = [];
  // Dimensions: widthX 2.55, heightY 3.35, depthZ 9.2 (-4.6..+4.6)
  const zFront = 3.15, zRear = -2.15, trackX = 1.02;

  // 1. Chassis_Body_Shell (Dual-cab Protección Civil Jalisco fire pumper, roll-up aluminum doors, side pump panel, top water monitor cannon & folded side ladder!)
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbRed = grp.addPrimitive(matRed, "pumper_cab_and_body");
    const mbChrome = grp.addPrimitive(matChrome, "pumper_doors_cannon_ladder");
    const mbDark = grp.addPrimitive(matDark, "pumper_frame_and_hosebed");

    for (const sx of [-0.48, 0.48]) mbDark.addBox(sx, 0.66, 0.0, 0.18, 0.26, 8.6, colDark, { groundY: 0.5 });
    // Dual crew cab (Z = +1.70..+4.45 m, Y = 0.72..2.85 m)
    mbRed.addBox(0, 1.44, 3.08, 2.44, 1.38, 2.74, colCrimson, { groundY: 0.72 });
    mbRed.addBox(0, 2.78, 3.00, 2.36, 0.24, 2.58, colIvory, { groundY: 2.6 });
    mbRed.addBox(0, 1.52, 3.10, 2.46, 0.22, 2.76, colAmber, { groundY: 1.2 });
    for (const sx of [-1.18, 1.18]) {
      mbRed.addCylinder(sx, 2.10, 4.36, 0.055, 0.055, 0.66, 12, colCrimson, { groundY: 2.0 });
      mbRed.addCylinder(sx, 2.10, 3.05, 0.055, 0.055, 0.66, 12, colCrimson, { groundY: 2.0 });
      mbRed.addCylinder(sx, 2.10, 1.78, 0.065, 0.065, 0.66, 12, colCrimson, { groundY: 2.0 });
    }
    // Rear pumper body (Z = -4.45..+1.55 m) with mid-ship stainless pump panel, 6 aluminum roll-up doors, hose bed, deck gun & extension ladder!
    mbRed.addBox(0, 1.88, -1.45, 2.48, 2.28, 5.95, colCrimson, { groundY: 0.72 });
    mbRed.addBox(0, 1.52, -1.45, 2.50, 0.22, 5.98, colAmber, { groundY: 1.2 });
    for (const sx of [-1.25, 1.25]) {
      // Mid-ship stainless pressure-gauge & valve pump control panel (Z = +0.75)
      mbChrome.addBox(sx, 1.76, 0.75, 0.05, 1.65, 1.32, colChrome, { groundY: 0.9 });
      for (let g = 0; g < 6; g++) mbDark.addCylinder(sx + (sx > 0 ? 0.04 : -0.04), 2.15, 0.28 + g * 0.18, 0.05, 0.05, 0.04, 12, colGold, { groundY: 2.0 });
      // 6 Fluted roll-up aluminum equipment compartment doors
      for (const bz of [-3.55, -1.95, -0.55]) {
        for (let sl = 0; sl < 10; sl++) mbChrome.addBox(sx, 1.05 + sl * 0.15, bz, 0.04, 0.11, 1.24, sl % 2 === 0 ? colChrome : shadeColor(colChrome, 0.88), { groundY: 0.9 });
      }
      // Sculpted chrome wheel arch flares
      for (const wz of [zFront, zRear]) {
        const aPts = [];
        for (let k = 0; k <= 18; k++) {
          const a = (Math.PI * k) / 18;
          aPts.push([sx * 1.01, 0.51 + 0.57 * Math.sin(a), wz + 0.57 * Math.cos(a)]);
        }
        mbChrome.addTube(aPts, 0.048, 12, colChrome, { groundY: 0.2 });
      }
    }
    // Top roof deck high-pressure water monitor cannon (deluge gun) + folded side ground extension ladder!
    mbChrome.addCylinder(0, 2.98, 0.45, 0.16, 0.14, 0.34, 18, colGold, { groundY: 2.9 });
    mbChrome.addTube([[0, 3.24, 0.35], [0, 3.30, 1.15]], 0.068, 16, colOrange, { groundY: 3.1 });
    for (const dy of [2.52, 2.92]) mbChrome.addTube([[1.28, dy, -4.15], [1.28, dy, 1.15]], 0.032, 10, colChrome, { groundY: 2.4 });
    for (let r = 0; r < 14; r++) mbChrome.addTube([[1.28, 2.52, -3.95 + r * 0.38], [1.28, 2.92, -3.95 + r * 0.38]], 0.018, 8, colChrome, { groundY: 2.5 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "pumper_cab_glazing");
    mbGlass.addBox(0, 2.40, 4.42, 2.24, 0.58, 0.05, [0.18, 0.16, 0.15, 0.48], { groundY: 2.0 });
    for (const sx of [-1.20, 1.20]) mbGlass.addBox(sx, 2.40, 3.06, 0.04, 0.58, 2.44, [0.18, 0.16, 0.15, 0.46], { groundY: 2.0 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbDark = grp.addPrimitive(matDark, "pumper_crew_seats");
    const mbChrome = grp.addPrimitive(matChrome, "scba_tanks_and_wheel");
    mbDark.addBox(0, 1.98, 4.08, 2.16, 0.34, 0.48, colDark, { groundY: 1.8 });
    for (const [sx, sz] of [[-0.68, 3.52], [0.68, 3.52], [-0.68, 2.32], [0.68, 2.32]]) {
      mbDark.addBox(sx, 1.72, sz, 0.50, 0.16, 0.48, colDark, { groundY: 1.5 });
      mbDark.addBox(sx, 2.10, sz - 0.20, 0.48, 0.64, 0.14, colCrimson, { groundY: 1.8 });
      mbChrome.addCylinder(sx, 1.95, sz - 0.30, 0.075, 0.075, 0.42, 12, colAmber, { groundY: 1.8 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  childNodes.push(buildFireWheel(scene, "WheelFL", -trackX, zFront, -1, false, matDark, matChrome, matChrome, colDark, colChrome, colCrimson));
  childNodes.push(buildFireWheel(scene, "WheelFR", trackX, zFront, 1, false, matDark, matChrome, matChrome, colDark, colChrome, colCrimson));
  childNodes.push(buildFireWheel(scene, "WheelRL", -trackX + 0.06, zRear, -1, true, matDark, matChrome, matChrome, colDark, colChrome, colCrimson));
  childNodes.push(buildFireWheel(scene, "WheelRR", trackX - 0.06, zRear, 1, true, matDark, matChrome, matChrome, colDark, colChrome, colCrimson));

  // 8. Headlights_Taillights_Bumper (Heavy chrome bumper, Zero-Blue Crimson+Amber emergency fire lightbar & rear beacons!)
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbChrome = grp.addPrimitive(matChrome, "pumper_chrome_bumpers_grille");
    const mbAmber = grp.addPrimitive(matAmber, "pumper_amber_strobes_heads");
    const mbRed = grp.addPrimitive(matRedGlow, "pumper_crimson_lightbar_tails");

    mbChrome.addBox(0, 0.72, 4.52, 2.52, 0.38, 0.28, colChrome, { groundY: 0.5 });
    mbChrome.addBox(0, 0.68, -4.52, 2.50, 0.28, 0.24, colChrome, { groundY: 0.5 });
    for (let g = 0; g < 7; g++) mbChrome.addBox(0, 1.12 + g * 0.09, 4.46, 1.56, 0.035, 0.06, colChrome, { groundY: 1.0 });
    for (let i = -4; i <= 4; i++) {
      (Math.abs(i) % 2 === 0 ? mbRed : mbAmber).addBox(i * 0.24, 3.00, 4.08, 0.20, 0.16, 0.26, Math.abs(i) % 2 === 0 ? colCrimson : colOrange, { groundY: 2.9, aoStrength: 0.04 });
    }
    for (const sx of [-0.96, 0.96]) {
      mbAmber.addBox(sx, 1.18, 4.48, 0.34, 0.18, 0.06, colIvory, { groundY: 1.0, aoStrength: 0.04 });
      mbRed.addBox(sx, 1.48, 4.48, 0.22, 0.14, 0.06, colCrimson, { groundY: 1.3, aoStrength: 0.04 });
      mbRed.addBox(sx * 1.05, 1.72, -4.46, 0.24, 0.44, 0.06, colCrimson, { groundY: 1.4, aoStrength: 0.04 });
      mbAmber.addCylinder(sx * 1.06, 3.02, -4.32, 0.10, 0.08, 0.24, 14, colOrange, { groundY: 2.9, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V33_Root", children: childNodes, isRoot: true, extras: { shardId: "V33", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V33", title: "Camion Bomberos Proteccion Civil Jalisco", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V33_camion_bomberos_proteccion_civil_jalisco.glb", builderScript: "build_V33.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 2.55, heightY: 3.35, depthZ: 9.2 }, uiAccentHex: "#FF6B00",
    parts: ["V33_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V33_camion_bomberos_proteccion_civil_jalisco.glb:", JSON.stringify(stats));
}

buildProteccionCivilFireTruck();
