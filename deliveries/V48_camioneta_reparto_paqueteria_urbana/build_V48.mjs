#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V48 — Camioneta Reparto Paquetería Urbana
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V48_camioneta_reparto_paqueteria_urbana.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildVanWheel(scene, name, wx, wz, sideSign, isDual, matTire, matRim, matBrake, colTire, colRim, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matRim, `${name}_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_rotor`);

  const wheelR = 0.39, tireR = 0.11, cR = wheelR - tireR, segs = 56;
  const offsets = isDual ? [wx - sideSign * 0.11, wx + sideSign * 0.11] : [wx];
  for (const ox of offsets) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (TAU * i) / segs;
      pts.push([ox, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
    }
    mbTire.addTube(pts, tireR, 28, colTire, { groundY: 0.0, aoStrength: 0.36 });
    for (let t = 0; t < 32; t++) {
      const a = (TAU * t) / 32;
      const ly = wheelR + (wheelR - 0.013) * Math.sin(a);
      if (ly < 0.025) continue;
      mbTire.addBox(ox, ly, wz + (wheelR - 0.013) * Math.cos(a), 0.18, 0.018, 0.038, shadeColor(colTire, 0.84), { groundY: 0.0 });
    }
  }
  mbRim.addTube([[wx - 0.10, wheelR, wz], [wx + 0.10, wheelR, wz]], 0.255, 36, colRim, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * (isDual ? 0.18 : 0.095), wheelR, wz, 0.04, 0.072, 0.072, 10, 14, colAccent, { groundY: 0.0 });
  for (let lug = 0; lug < 6; lug++) {
    const a = (TAU * lug) / 6;
    mbRim.addSphere(wx + sideSign * (isDual ? 0.19 : 0.105), wheelR + 0.14 * Math.sin(a), wz + 0.14 * Math.cos(a), 0.016, 0.016, 0.016, 6, 8, colTire, { groundY: 0.0 });
  }
  mbBrake.addTube([[wx - sideSign * 0.08, wheelR, wz], [wx - sideSign * 0.02, wheelR, wz]], 0.18, 24, colRim, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildParcelDeliveryVan() {
  const scene = new GltfSceneBuilder("V48_Camioneta_Reparto_Paqueteria_Urbana");

  const matPaint = scene.addMaterial("Carroceria_Paqueteria_V48", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.20, roughnessFactor: 0.26 });
  const matTrim = scene.addMaterial("Molduras_Llantas_V48", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.78 });
  const matSteel = scene.addMaterial("Rines_Estantes_V48", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matGlass = scene.addMaterial("Cristales_Van_V48", { baseColorFactor: [0.16, 0.15, 0.14, 0.54], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matAmber = scene.addMaterial("Faros_Preventivas_V48", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.62, 0.14] });
  const matTail = scene.addMaterial("Calaveras_Van_V48", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.14, 0.06] });

  const colWhite = hexToLinear("#E8E5DF");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colDark = hexToLinear("#2A2826");
  const colGold = hexToLinear("#D8914E");
  const colRed = hexToLinear("#B83B28");
  const colChrome = hexToLinear("#DCD8D0");

  const childNodes = [];
  // Dimensions: widthX 2.25, heightY 2.88, depthZ 6.6 (-3.3..+3.3) — High-roof Sprinter/Transit/Step-van Guadalajara parcel courier van!
  const zFront = 2.05, zRear = -1.55, trackX = 0.88;

  // 1. Chassis_Body_Shell
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbPaint = grp.addPrimitive(matPaint, "courier_van_highroof_body");
    const mbTrim = grp.addPrimitive(matTrim, "courier_cladding_arches_step");
    const mbSteel = grp.addPrimitive(matSteel, "courier_mirrors_rails_rack");

    // Sloped forward hood & cab cowl (Z = +1.3..+3.22 m)
    mbPaint.addBox(0, 0.96, 2.65, 2.02, 0.78, 1.15, colWhite, { groundY: 0.55 });
    mbPaint.addBox(0, 1.04, 1.72, 2.08, 0.94, 0.96, colWhite, { groundY: 0.55 });
    // High-roof parcel cargo bay (Z = -3.18..+1.32 m, Y = 0.56..2.76 m) with Express Orange & Gold courier stripes!
    mbPaint.addBox(0, 1.66, -0.92, 2.16, 2.18, 4.52, colWhite, { groundY: 0.56 });
    mbPaint.addBox(0, 2.48, 1.62, 2.02, 0.42, 0.88, colWhite, { groundY: 2.2 }); // Aero roof deflector fairing
    mbPaint.addBox(0, 1.24, -0.92, 2.19, 0.34, 4.54, colOrange, { groundY: 1.0 });
    mbPaint.addBox(0, 1.02, -0.92, 2.19, 0.10, 4.54, colJade, { groundY: 0.9 });
    // Sliding courier side door rail, black rub-molding cladding, wheel arches & rear step bumper!
    for (const sx of [-1.09, 1.09]) {
      mbTrim.addBox(sx, 0.68, -0.92, 0.05, 0.24, 4.48, colDark, { groundY: 0.55 });
      mbSteel.addTube([[sx * 0.98, 1.98, 1.95], [sx * 1.15, 1.98, 2.05], [sx * 1.15, 1.56, 2.05]], 0.018, 10, colDark, { groundY: 1.5 });
      mbTrim.addBox(sx * 1.15, 1.76, 2.05, 0.06, 0.34, 0.16, colDark, { groundY: 1.5 });
      for (const wz of [zFront, zRear]) {
        const aPts = [];
        for (let k = 0; k <= 20; k++) {
          const a = (Math.PI * k) / 20;
          aPts.push([sx * 0.96, 0.39 + 0.45 * Math.sin(a), wz + 0.45 * Math.cos(a)]);
        }
        mbTrim.addTube(aPts, 0.042, 14, colDark, { groundY: 0.1 });
      }
    }
    mbSteel.addBox(1.10, 1.52, -0.65, 0.04, 0.06, 2.45, colDark, { groundY: 1.4 }); // Sliding door track
    mbSteel.addBox(0, 0.52, -3.24, 2.14, 0.14, 0.28, colDark, { groundY: 0.42 }); // Rear courier loading step!
    // Rooftop utility ladder rack + A-pillars
    for (const sx of [-0.94, 0.94]) {
      mbPaint.addTube([[sx, 1.42, 2.15], [sx * 0.95, 2.32, 1.56]], 0.048, 12, colWhite, { groundY: 1.4 });
      mbSteel.addTube([[sx * 0.88, 2.82, -2.95], [sx * 0.88, 2.82, 0.95]], 0.028, 10, colDark, { groundY: 2.7 });
    }
    for (const rz of [-2.8, -1.6, -0.4, 0.8]) mbSteel.addTube([[-0.82, 2.82, rz], [0.82, 2.82, rz]], 0.024, 10, colDark, { groundY: 2.7 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "van_windshield_and_doors");
    mbGlass.addFlatQuad([-0.92, 1.42, 2.16], [0.92, 1.42, 2.16], [0.86, 2.26, 1.58], [-0.86, 2.26, 1.58], [0.16, 0.15, 0.14, 0.48], { groundY: 1.4 });
    for (const sx of [-1.04, 1.04]) mbGlass.addBox(sx, 1.82, 1.65, 0.04, 0.64, 0.92, [0.16, 0.15, 0.14, 0.46], { groundY: 1.4 });
    for (const sx of [-0.46, 0.46]) mbGlass.addBox(sx, 2.02, -3.19, 0.64, 0.68, 0.04, [0.16, 0.15, 0.14, 0.50], { groundY: 1.6 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash (Courier seats, steering wheel, barcode scanner dock & stacked cardboard parcel boxes visible inside!)
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbTrim = grp.addPrimitive(matTrim, "courier_seats_and_parcels");
    const mbSteel = grp.addPrimitive(matSteel, "courier_steering_and_shelves");
    mbTrim.addBox(0, 1.32, 1.98, 1.84, 0.30, 0.46, colDark, { groundY: 1.1 });
    for (const sx of [-0.54, 0.54]) {
      mbTrim.addBox(sx, 1.06, 1.52, 0.48, 0.14, 0.46, colDark, { groundY: 0.9 });
      mbTrim.addBox(sx, 1.44, 1.30, 0.46, 0.58, 0.12, colDark, { groundY: 1.1 });
    }
    // Stacked brown kraft parcel delivery boxes on interior racks
    for (let i = 0; i < 6; i++) mbTrim.addBox(-0.55 + (i % 2) * 1.1, 1.12 + Math.floor(i / 2) * 0.42, -1.8 + (i % 3) * 0.72, 0.56, 0.36, 0.48, colGold, { groundY: 0.9 });
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  childNodes.push(buildVanWheel(scene, "WheelFL", -trackX, zFront, -1, false, matTrim, matSteel, matSteel, colDark, colChrome, colOrange));
  childNodes.push(buildVanWheel(scene, "WheelFR", trackX, zFront, 1, false, matTrim, matSteel, matSteel, colDark, colChrome, colOrange));
  childNodes.push(buildVanWheel(scene, "WheelRL", -trackX + 0.04, zRear, -1, true, matTrim, matSteel, matSteel, colDark, colChrome, colOrange));
  childNodes.push(buildVanWheel(scene, "WheelRR", trackX - 0.04, zRear, 1, true, matTrim, matSteel, matSteel, colDark, colChrome, colOrange));

  // 8. Headlights_Taillights_Bumper
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbTrim = grp.addPrimitive(matTrim, "van_bumpers_grille");
    const mbAmber = grp.addPrimitive(matAmber, "van_headlamps_and_hazards");
    const mbTail = grp.addPrimitive(matTail, "van_vertical_taillamps");

    mbTrim.addBox(0, 0.54, 3.24, 2.08, 0.28, 0.22, colDark, { groundY: 0.4 });
    for (let g = 0; g < 5; g++) mbTrim.addBox(0, 0.80 + g * 0.07, 3.22, 1.18, 0.03, 0.05, colDark, { groundY: 0.7 });
    for (const sx of [-0.78, 0.78]) {
      mbAmber.addBox(sx, 0.96, 3.22, 0.34, 0.16, 0.05, colWhite, { groundY: 0.8, aoStrength: 0.04 });
      mbTail.addBox(sx * 1.18, 1.24, -3.20, 0.18, 0.58, 0.05, colRed, { groundY: 0.9, aoStrength: 0.04 });
    }
    mbAmber.addCylinder(0, 2.78, 1.56, 0.10, 0.08, 0.18, 14, colOrange, { groundY: 2.7, aoStrength: 0.04 }); // Amber hazard beacon!
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V48_Root", children: childNodes, isRoot: true, extras: { shardId: "V48", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V48", title: "Camioneta Reparto Paqueteria Urbana", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V48_camioneta_reparto_paqueteria_urbana.glb", builderScript: "build_V48.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 2.25, heightY: 2.88, depthZ: 6.6 }, uiAccentHex: "#FFB74D",
    parts: ["V48_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V48_camioneta_reparto_paqueteria_urbana.glb:", JSON.stringify(stats));
}

buildParcelDeliveryVan();
