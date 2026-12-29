#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V40 — Carrito Motorizado de Tejuino y Nieve de Garrafa
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V40_carrito_motorizado_de_tejuino_y_nieve_de_garra.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCartWheel(scene, name, wx, wz, wheelR, matTire, matSteel, colTire, colSteel, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matSteel, `${name}_rim_spokes`);

  const tireR = 0.052, cR = wheelR - tireR, segs = 56;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
  }
  mbTire.addTube(pts, tireR, 28, colTire, { groundY: 0.0, aoStrength: 0.34 });
  mbRim.addTube([[wx - 0.048, wheelR, wz], [wx + 0.048, wheelR, wz]], 0.042, 22, colAccent, { groundY: 0.0 });
  const rimPts = [];
  for (let i = 0; i <= 40; i++) {
    const a = (TAU * i) / 40;
    rimPts.push([wx, wheelR + (cR - 0.018) * Math.sin(a), wz + (cR - 0.018) * Math.cos(a)]);
  }
  mbRim.addTube(rimPts, 0.020, 16, colSteel, { groundY: 0.0 });
  for (let sp = 0; sp < 16; sp++) {
    const a = (TAU * sp) / 16;
    mbRim.addTube([[wx, wheelR, wz], [wx, wheelR + (cR - 0.018) * Math.sin(a), wz + (cR - 0.018) * Math.cos(a)]], 0.008, 8, colSteel, { groundY: 0.0 });
  }
  return scene.addNode({ name, mesh: grp.index });
}

function buildMotorizedTejuinoCart() {
  const scene = new GltfSceneBuilder("V40_Carrito_Motorizado_Tejuino_Nieve_Garrafa");

  const matBody = scene.addMaterial("Carroceria_Carrito_V40", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.30 });
  const matWood = scene.addMaterial("Barril_Garrafa_Madera_V40", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.68 });
  const matSteel = scene.addMaterial("Acero_Inox_Motor_V40", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matCanopy = scene.addMaterial("Toldo_Tapatio_V40", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68, doubleSided: true });
  const matGlass = scene.addMaterial("Parabrisas_Vitrina_V40", { baseColorFactor: [0.88, 0.90, 0.86, 0.44], metallicFactor: 0.16, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matGlow = scene.addMaterial("Faros_Focos_Ambar_V40", { baseColorFactor: [1, 0.90, 0.56, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.60, 0.14] });

  const colOchre = hexToLinear("#E6C79C");
  const colTerra = hexToLinear("#C8643C");
  const colCrimson = hexToLinear("#9E3B2B");
  const colDark = hexToLinear("#4B3E35");
  const colJade = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colSteel = hexToLinear("#DCD8D0");
  const colLime = hexToLinear("#5C9E3A");

  const childNodes = [];
  // Dimensions: widthX 1.35, heightY 1.95, depthZ 2.45 (-1.22..+1.22)

  // 1. Chassis_Body_Shell (Motorized Tuk-Tuk / Motocarro Tejuino vendor cart + dual wooden garrafa ice barrels + tejuino clay olla + canopy!)
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbBody = grp.addPrimitive(matBody, "motocarro_body_and_counter");
    const mbWood = grp.addPrimitive(matWood, "wooden_garrafa_barrels_tejuino");
    const mbSteel = grp.addPrimitive(matSteel, "frame_engine_exhaust_posts");
    const mbCan = grp.addPrimitive(matCanopy, "striped_tejuino_canopy");

    // Rear motorized cargo box counter (Z = -1.12..+0.25 m) + front scooter nose cowl (Z = +0.55..+1.16 m)!
    mbBody.addBox(0, 0.62, -0.44, 1.18, 0.66, 1.32, colJade, { groundY: 0.28 });
    mbBody.addBox(0, 0.62, -0.44, 1.20, 0.16, 1.34, colAmber, { groundY: 0.5 });
    mbSteel.addBox(0, 0.96, -0.44, 1.22, 0.05, 1.36, colSteel, { groundY: 0.92 });
    mbBody.addSphere(0, 0.68, 0.88, 0.42, 0.36, 0.30, 18, 26, colTerra, { groundY: 0.3 });
    mbSteel.addBox(0, 0.32, 0.48, 0.72, 0.08, 0.68, colDark, { groundY: 0.28 }); // Footboard
    // Air-cooled 200cc motor & muffler tucked under driver seat
    mbSteel.addCylinder(0.24, 0.34, 0.05, 0.12, 0.12, 0.24, 16, colSteel, { groundY: 0.3 });
    mbSteel.addTube([[0.32, 0.36, 0.05], [0.44, 0.32, -0.95]], 0.036, 14, colSteel, { groundY: 0.3 });

    // TWO Oak-stave Nieve de Garrafa wooden ice barrels with brass bands + glazed Jalisco tejuino clay olla + lime pile!
    for (const [bx, bz, fillCol] of [[-0.28, -0.68, colLime], [0.28, -0.68, colCrimson]]) {
      mbWood.addLathe(bx, 0.98, bz, [[0.19, 0.0], [0.23, 0.22], [0.21, 0.44], [0.17, 0.44], [0.17, 0.05]], 28, colDark, { groundY: 0.98 });
      for (const hy of [1.06, 1.20, 1.34]) mbSteel.addRing(bx, hy, bz, 0.21, 0.238, 0.028, 28, colAmber, { groundY: 1.0 });
      mbSteel.addCylinder(bx, 1.02, bz, 0.15, 0.15, 0.44, 24, colSteel, { groundY: 1.0 });
      mbWood.addCylinder(bx, 1.42, bz, 0.14, 0.14, 0.03, 20, fillCol, { groundY: 1.3 });
    }
    mbWood.addLathe(-0.26, 0.98, -0.06, [[0.13, 0.0], [0.22, 0.16], [0.20, 0.32], [0.13, 0.44], [0.15, 0.48], [0.0, 0.46]], 26, colTerra, { groundY: 0.98 });
    for (let l = 0; l < 12; l++) {
      const a = (TAU * l) / 12;
      mbCan.addSphere(0.24 + 0.08 * Math.cos(a), 1.05 + (l % 2) * 0.04, -0.06 + 0.08 * Math.sin(a), 0.036, 0.032, 0.036, 8, 12, colLime, { groundY: 1.0 });
    }
    // 4 Corner steel roof posts + striped ochre-and-jade curved vendor canopy roof (top Y = 1.94 m)!
    for (const [cx, cz] of [[-0.56, -1.08], [0.56, -1.08], [0.56, 0.96], [-0.56, 0.96]]) mbSteel.addCylinder(cx, 0.94, cz, 0.020, 0.020, 0.88, 12, colSteel, { groundY: 0.9 });
    for (let s = 0; s < 10; s++) {
      const x0 = -0.66 + (1.32 * s) / 10, x1 = -0.66 + (1.32 * (s + 1)) / 10;
      const c = s % 2 === 0 ? colJade : colOchre;
      mbCan.addFlatQuad([x0, 1.84, -1.16], [x1, 1.84, -1.16], [x1, 1.94, 0.0], [x0, 1.94, 0.0], c, { groundY: 1.8 });
      mbCan.addFlatQuad([x0, 1.94, 0.0], [x1, 1.94, 0.0], [x1, 1.84, 1.06], [x0, 1.84, 1.06], c, { groundY: 1.8 });
    }
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim (Curved front motocarro rain windshield + side sneeze guard!)
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "motocarro_windshield_and_guard");
    mbGlass.addFlatQuad([-0.48, 0.98, 0.96], [0.48, 0.98, 0.96], [0.48, 1.78, 0.88], [-0.48, 1.78, 0.88], [0.88, 0.90, 0.86, 0.44], { groundY: 0.98 });
    mbGlass.addFlatQuad([0.58, 0.98, -1.06], [0.58, 0.98, 0.16], [0.58, 1.48, 0.16], [0.58, 1.48, -1.06], [0.88, 0.90, 0.86, 0.40], { groundY: 0.98 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash (Padded moto-bench driver seat, handlebars, speedometer & brass horn!)
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbWood = grp.addPrimitive(matWood, "driver_saddle_seat");
    const mbSteel = grp.addPrimitive(matSteel, "handlebars_gauges");
    mbWood.addBox(0, 0.72, 0.42, 0.48, 0.12, 0.42, colDark, { groundY: 0.6 });
    mbSteel.addTube([[-0.36, 0.96, 0.78], [0, 0.98, 0.84], [0.36, 0.96, 0.78]], 0.018, 12, colSteel, { groundY: 0.9 });
    mbSteel.addCylinder(0, 1.00, 0.86, 0.055, 0.055, 0.05, 16, colDark, { groundY: 0.95 });
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  // 4-7. Four wheels resting strictly at Y = 0.000!
  childNodes.push(buildCartWheel(scene, "WheelFL", -0.46, 0.86, 0.24, matWood, matSteel, colDark, colSteel, colTerra));
  childNodes.push(buildCartWheel(scene, "WheelFR", 0.46, 0.86, 0.24, matWood, matSteel, colDark, colSteel, colTerra));
  childNodes.push(buildCartWheel(scene, "WheelRL", -0.58, -0.68, 0.28, matWood, matSteel, colDark, colSteel, colJade));
  childNodes.push(buildCartWheel(scene, "WheelRR", 0.58, -0.68, 0.28, matWood, matSteel, colDark, colSteel, colJade));

  // 8. Headlights_Taillights_Bumper
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbSteel = grp.addPrimitive(matSteel, "front_rear_bumpers");
    const mbGlow = grp.addPrimitive(matGlow, "cart_headlamp_and_festoon_bulbs");
    mbSteel.addTube([[-0.48, 0.34, 1.18], [0.48, 0.34, 1.18]], 0.032, 12, colSteel, { groundY: 0.3 });
    mbGlow.addSphere(0, 0.78, 1.16, 0.085, 0.085, 0.04, 14, 18, colAmber, { groundY: 0.7, aoStrength: 0.04 });
    for (const sx of [-0.46, 0.46]) mbGlow.addBox(sx, 0.52, -1.12, 0.16, 0.09, 0.04, colCrimson, { groundY: 0.4, aoStrength: 0.04 });
    for (let i = -2; i <= 2; i++) mbGlow.addSphere(0.62, 1.80, -0.44 + i * 0.42, 0.045, 0.06, 0.045, 8, 12, colAmber, { groundY: 1.7, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V40_Root", children: childNodes, isRoot: true, extras: { shardId: "V40", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V40", title: "Carrito Motorizado de Tejuino y Nieve de Garrafa", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V40_carrito_motorizado_de_tejuino_y_nieve_de_garra.glb", builderScript: "build_V40.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 1.35, heightY: 1.95, depthZ: 2.45 }, uiAccentHex: "#FFB74D",
    parts: ["V40_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V40_carrito_motorizado_de_tejuino_y_nieve_de_garra.glb:", JSON.stringify(stats));
}

buildMotorizedTejuinoCart();
