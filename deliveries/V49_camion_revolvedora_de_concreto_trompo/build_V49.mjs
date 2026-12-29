#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V49 — Camión Revolvedora de Concreto Trompo
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V49_camion_revolvedora_de_concreto_trompo.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildMixerWheel(scene, name, wx, wz, sideSign, isDual, matTire, matRim, matBrake, colTire, colRim, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matRim, `${name}_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_rotor`);

  const wheelR = 0.52, tireR = 0.14, cR = wheelR - tireR, segs = 56;
  const offsets = isDual ? [wx - sideSign * 0.15, wx + sideSign * 0.15] : [wx];
  for (const ox of offsets) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      pts.push([ox, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
    }
    mbTire.addTube(pts, tireR, 28, colTire, { groundY: 0.0, aoStrength: 0.36 });
    for (let t = 0; t < 32; t++) {
      const a = (TAU * t) / 32;
      const ly = wheelR + (wheelR - 0.015) * Math.sin(a);
      if (ly < 0.03) continue;
      mbTire.addBox(ox, ly, wz + (wheelR - 0.015) * Math.cos(a), 0.24, 0.022, 0.048, shadeColor(colTire, 0.84), { groundY: 0.0 });
    }
  }
  mbRim.addTube([[wx - 0.13, wheelR, wz], [wx + 0.13, wheelR, wz]], 0.33, 36, colRim, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * (isDual ? 0.23 : 0.11), wheelR, wz, 0.052, 0.10, 0.10, 10, 14, colAccent, { groundY: 0.0 });
  for (let lug = 0; lug < 10; lug++) {
    const a = (TAU * lug) / 10;
    mbRim.addSphere(wx + sideSign * (isDual ? 0.24 : 0.12), wheelR + 0.19 * Math.sin(a), wz + 0.19 * Math.cos(a), 0.02, 0.02, 0.02, 6, 8, colTire, { groundY: 0.0 });
  }
  mbBrake.addTube([[wx - sideSign * 0.12, wheelR, wz], [wx - sideSign * 0.04, wheelR, wz]], 0.25, 24, colRim, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildConcreteMixerTruck() {
  const scene = new GltfSceneBuilder("V49_Camion_Revolvedora_Concreto_Trompo");

  const matPaint = scene.addMaterial("Cabina_Trompo_V49", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.20, roughnessFactor: 0.34 });
  const matSteel = scene.addMaterial("Tambor_Canaleta_Acero_V49", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.38 });
  const matDark = scene.addMaterial("Chasis_Llantas_V49", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.82 });
  const matGlass = scene.addMaterial("Cristal_Cabina_V49", { baseColorFactor: [0.18, 0.16, 0.15, 0.54], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Torreta_Faros_Ambar_V49", { baseColorFactor: [1, 0.90, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.60, 0.12] });
  const matTail = scene.addMaterial("Calaveras_Rojas_V49", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.14, 0.06] });

  const colCream = hexToLinear("#D8CFC0");
  const colConcrete = hexToLinear("#6B655E");
  const colRust = hexToLinear("#B86B43");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colDark = hexToLinear("#2B2826");
  const colChrome = hexToLinear("#D4D0C8");

  const childNodes = [];
  // Dimensions: widthX 2.52, heightY 3.65, depthZ 8.8 (-4.4..+4.4)
  const zFront = 2.95, zRear = -2.05, trackX = 1.00;

  // 1. Chassis_Body_Shell (Heavy hood truck cab + angled spinning ribbed concrete mixer trompo drum + water tank + rear discharge chute & ladder!)
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbPaint = grp.addPrimitive(matPaint, "mixer_cab_and_trompo_stripes");
    const mbSteel = grp.addPrimitive(matSteel, "trompo_pedestal_chute_ladder");
    const mbDark = grp.addPrimitive(matDark, "mixer_heavy_frame");

    for (const sx of [-0.46, 0.46]) mbDark.addBox(sx, 0.68, 0.0, 0.18, 0.28, 8.2, colDark, { groundY: 0.5 });
    // Sculpted long-nose conventional mixer truck hood & cab (Z = +1.75..+4.28 m)
    mbPaint.addBox(0, 1.38, 3.55, 1.72, 1.15, 1.48, colCream, { groundY: 0.75 }); // Engine hood
    mbPaint.addBox(0, 1.44, 2.38, 2.32, 1.35, 1.28, colCream, { groundY: 0.75 }); // Cab lower
    mbPaint.addBox(0, 2.74, 2.35, 2.24, 0.24, 1.22, colJade, { groundY: 2.6 });  // Cab roof
    for (const sx of [-1.10, 1.10]) {
      mbPaint.addCylinder(sx, 2.08, 2.96, 0.055, 0.055, 0.62, 12, colCream, { groundY: 2.0 });
      mbPaint.addCylinder(sx, 2.08, 1.78, 0.065, 0.065, 0.62, 12, colCream, { groundY: 2.0 });
      mbSteel.addCylinder(sx * 0.96, 1.15, 1.62, 0.065, 0.065, 2.15, 14, colChrome, { groundY: 1.1 }); // Twin vertical chrome exhaust stacks!
    }
    // Iconic Tilted Spinning Concrete Mixer "Trompo" Drum (Z = -3.45..+1.35 m, tilting up toward rear to Y = 3.55 m!) with spiral orange/jade livery stripes!
    const drumStations = [
      [1.25, 1.55, 0.58], [0.80, 1.72, 0.96], [0.15, 1.94, 1.14],
      [-0.75, 2.22, 1.14], [-1.75, 2.52, 0.98], [-2.65, 2.78, 0.74], [-3.25, 2.96, 0.56],
    ];
    const segs = 36;
    for (let s = 0; s < drumStations.length - 1; s++) {
      const [z0, y0, r0] = drumStations[s], [z1, y1, r1] = drumStations[s + 1];
      for (let i = 0; i < segs; i++) {
        const a0 = (TAU * i) / segs, a1 = (TAU * (i + 1)) / segs;
        // Barber-pole spiral safety stripe around spinning trompo!
        const stripe = ((i + s * 4) % 12) < 4;
        const c = stripe ? (s % 2 === 0 ? colOrange : colJade) : colCream;
        mbPaint.addFlatQuad(
          [r0 * Math.cos(a0), y0 + r0 * Math.sin(a0), z0],
          [r0 * Math.cos(a1), y0 + r0 * Math.sin(a1), z0],
          [r1 * Math.cos(a1), y1 + r1 * Math.sin(a1), z1],
          [r1 * Math.cos(a0), y1 + r1 * Math.sin(a0), z1],
          c,
          { groundY: 1.0 }
        );
      }
    }
    // Steel roller track ring, front gear pedestal, pressurized water tank, rear charging hopper, pivoting concrete chute & inspection ladder!
    mbSteel.addBox(0, 1.32, 1.32, 1.38, 1.18, 0.65, colDark, { groundY: 0.7 });
    mbSteel.addTube([[-0.85, 2.65, 1.32], [0.85, 2.65, 1.32]], 0.28, 22, colJade, { groundY: 2.3 }); // Overhead wash-water tank!
    mbSteel.addBox(0, 3.32, -3.55, 1.12, 0.68, 0.78, colConcrete, { groundY: 2.9 }); // Top charging funnel
    // Sweeping swiveling concrete discharge chute angling down at rear (-Z)
    mbSteel.addTube([[0, 2.25, -3.45], [0, 1.48, -4.35]], 0.22, 18, colRust, { groundY: 1.3 });
    for (const sx of [-0.95, 0.95]) mbSteel.addTube([[sx, 0.85, -3.55], [sx, 3.18, -3.55]], 0.045, 12, colDark, { groundY: 0.8 });
    for (const sx of [0.45, 0.85]) mbSteel.addTube([[sx, 0.82, -3.72], [sx, 3.32, -3.72]], 0.022, 10, colChrome, { groundY: 0.8 });
    for (let r = 0; r < 9; r++) mbSteel.addTube([[0.45, 1.02 + r * 0.26, -3.72], [0.85, 1.02 + r * 0.26, -3.72]], 0.016, 8, colChrome, { groundY: 0.9 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "mixer_cab_glazing");
    mbGlass.addBox(0, 2.38, 2.98, 2.12, 0.54, 0.05, [0.18, 0.16, 0.15, 0.48], { groundY: 2.0 });
    for (const sx of [-1.14, 1.14]) mbGlass.addBox(sx, 2.38, 2.38, 0.04, 0.54, 1.08, [0.18, 0.16, 0.15, 0.46], { groundY: 2.0 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbDark = grp.addPrimitive(matDark, "mixer_seats_dash");
    const mbSteel = grp.addPrimitive(matSteel, "mixer_steering_wheel");
    mbDark.addBox(0, 1.98, 2.75, 2.02, 0.34, 0.44, colDark, { groundY: 1.8 });
    const swPts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 24;
      swPts.push([-0.62 + 0.20 * Math.cos(a), 2.18 + 0.12 * Math.sin(a), 2.52 + 0.15 * Math.sin(a)]);
    }
    mbSteel.addTube(swPts, 0.020, 10, colDark, { groundY: 2.0 });
    for (const sx of [-0.62, 0.60]) {
      mbDark.addBox(sx, 1.72, 2.18, 0.50, 0.16, 0.46, colDark, { groundY: 1.5 });
      mbDark.addBox(sx, 2.10, 1.96, 0.48, 0.62, 0.14, colRust, { groundY: 1.8 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  childNodes.push(buildMixerWheel(scene, "WheelFL", -trackX, zFront, -1, false, matDark, matSteel, matSteel, colDark, colChrome, colJade));
  childNodes.push(buildMixerWheel(scene, "WheelFR", trackX, zFront, 1, false, matDark, matSteel, matSteel, colDark, colChrome, colJade));
  childNodes.push(buildMixerWheel(scene, "WheelRL", -trackX + 0.06, zRear, -1, true, matDark, matSteel, matSteel, colDark, colChrome, colJade));
  childNodes.push(buildMixerWheel(scene, "WheelRR", trackX - 0.06, zRear, 1, true, matDark, matSteel, matSteel, colDark, colChrome, colJade));

  // 8. Headlights_Taillights_Bumper
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbDark = grp.addPrimitive(matDark, "mixer_bumpers_grille");
    const mbAmber = grp.addPrimitive(matAmber, "mixer_headlamps_beacons");
    const mbTail = grp.addPrimitive(matTail, "mixer_taillights");

    mbDark.addBox(0, 0.72, 4.30, 2.38, 0.36, 0.24, colChrome, { groundY: 0.5 });
    for (let g = 0; g < 7; g++) mbDark.addBox(0, 1.05 + g * 0.11, 4.30, 1.32, 0.04, 0.06, colChrome, { groundY: 0.9 });
    for (const sx of [-0.94, 0.94]) {
      mbAmber.addBox(sx, 1.02, 4.28, 0.32, 0.18, 0.06, colCream, { groundY: 0.8, aoStrength: 0.04 });
      mbTail.addBox(sx, 0.82, -3.95, 0.34, 0.16, 0.05, colRust, { groundY: 0.6, aoStrength: 0.04 });
    }
    mbAmber.addBox(0, 2.94, 2.45, 1.24, 0.16, 0.24, colOrange, { groundY: 2.8, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V49_Root", children: childNodes, isRoot: true, extras: { shardId: "V49", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V49", title: "Camion Revolvedora de Concreto Trompo", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V49_camion_revolvedora_de_concreto_trompo.glb", builderScript: "build_V49.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 2.52, heightY: 3.65, depthZ: 8.8 }, uiAccentHex: "#2D6A4F",
    parts: ["V49_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V49_camion_revolvedora_de_concreto_trompo.glb:", JSON.stringify(stats));
}

buildConcreteMixerTruck();
