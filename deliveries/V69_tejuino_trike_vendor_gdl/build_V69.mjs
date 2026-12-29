#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: V69 — Traditional Tejuino & Nieve de Limón Cargo Tricycle
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V69_tejuino_trike_vendor_gdl.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildTrikeWheel(scene, name, wx, wz, wheelR, matTire, matSteel, colTire, colSteel, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matSteel, `${name}_spokes`);

  const tireR = 0.042, cR = wheelR - tireR, segs = 76;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
  }
  mbTire.addTube(pts, tireR, 40, colTire, { groundY: 0.0, aoStrength: 0.34 });
  const rimPts = [];
  for (let i = 0; i <= 56; i++) {
    const a = (TAU * i) / 56;
    rimPts.push([wx, wheelR + (cR - 0.018) * Math.sin(a), wz + (cR - 0.018) * Math.cos(a)]);
  }
  mbRim.addTube(rimPts, 0.018, 24, colSteel, { groundY: 0.0 });
  mbRim.addTube([[wx - 0.055, wheelR, wz], [wx + 0.055, wheelR, wz]], 0.036, 28, colAccent, { groundY: 0.0 });
  for (let sp = 0; sp < 32; sp++) {
    const a = (TAU * sp) / 32;
    mbRim.addTube([[wx, wheelR, wz], [wx, wheelR + (cR - 0.018) * Math.sin(a), wz + (cR - 0.018) * Math.cos(a)]], 0.006, 12, colSteel, { groundY: 0.0 });
  }
  return scene.addNode({ name, mesh: grp.index });
}

function buildTejuinoTrike() {
  const scene = new GltfSceneBuilder("V69_Tejuino_Nieve_Limon_Cargo_Tricycle");
  const matSteel = scene.addMaterial("Cuadro_Triciclo_V69", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matWood = scene.addMaterial("Barril_Garrafa_Madera_V69", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.68 });
  const matCanopy = scene.addMaterial("Toldo_Tejuino_Verde_V69", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68, doubleSided: true });
  const matTire = scene.addMaterial("Llantas_Triciclo_V69", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.84 });
  const matGlass = scene.addMaterial("Vitrina_Limones_V69", { baseColorFactor: [0.88, 0.92, 0.86, 0.44], metallicFactor: 0.14, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matGlow = scene.addMaterial("Faro_Y_Focos_Tejuino_V69", { baseColorFactor: [1, 0.92, 0.62, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.62, 0.14] });

  const colJade = hexToLinear("#2D6A4F");
  const colLime = hexToLinear("#6CA644");
  const colOrange = hexToLinear("#FF6B00");
  const colWood = hexToLinear("#8C562C");
  const colTejuino = hexToLinear("#A87C4F");
  const colCream = hexToLinear("#F2ECE0");
  const colSteel = hexToLinear("#DCD8D0");
  const colDark = hexToLinear("#2A2826");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // 1. chassis_body_curved (Tubular Mexican cargo tricycle frame, wooden garrafa ice-cream barrels, tejuino clay olla, lime baskets & canopy!)
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbSteel = grp.addPrimitive(matSteel, "trike_frame_and_icebox");
    const mbWood = grp.addPrimitive(matWood, "wooden_garrafa_barrels_tejuino");
    const mbCanopy = grp.addPrimitive(matCanopy, "tejuino_striped_canopy");

    // Heavy tubular Mexican cargo tricycle chassis + front cargo flatbed (Z = +0.1..+1.35 m)
    mbSteel.addBox(0, 0.56, 0.72, 1.04, 0.46, 1.24, colJade, { groundY: 0.32 });
    mbSteel.addTube([[-0.54, 0.80, 0.08], [0.54, 0.80, 0.08], [0.54, 0.80, 1.36], [-0.54, 0.80, 1.36], [-0.54, 0.80, 0.08]], 0.028, 14, colSteel, { groundY: 0.8 });
    // Rear bicycle triangle frame, pedal crankset, chainring & rear fenders
    mbSteel.addTube([[0, 0.36, 0.08], [0, 0.78, -0.35], [0, 0.34, -0.95], [0, 0.36, 0.08]], 0.026, 14, colOrange, { groundY: 0.3 });
    mbSteel.addTube([[-0.48, 0.34, 0.72], [0.48, 0.34, 0.72]], 0.028, 14, colDark, { groundY: 0.3 });
    mbSteel.addCylinder(0.06, 0.36, -0.35, 0.11, 0.11, 0.02, 22, colSteel, { groundY: 0.3 });

    // TWO Iconic handcrafted oak-stave Guadalajara Nieve de Garrafa wooden ice barrels with brass hoops + stainless churning pots!
    for (const [bx, bz, fillCol] of [[-0.26, 0.92, colLime], [0.26, 0.92, colTejuino]]) {
      mbWood.addLathe(bx, 0.78, bz, [[0.20, 0.0], [0.24, 0.24], [0.22, 0.48], [0.18, 0.48], [0.18, 0.06]], 32, colWood, { groundY: 0.78 });
      for (const hy of [0.88, 1.02, 1.18]) mbSteel.addRing(bx, hy, bz, 0.22, 0.248, 0.032, 32, colAmber, { groundY: 0.8 });
      mbSteel.addCylinder(bx, 0.84, bz, 0.16, 0.16, 0.46, 26, colSteel, { groundY: 0.84 });
      mbWood.addCylinder(bx, 1.24, bz, 0.15, 0.15, 0.03, 24, fillCol, { groundY: 1.2 });
      // Hand-crank T-handle atop garrafa pot
      mbSteel.addTube([[bx - 0.12, 1.38, bz], [bx + 0.12, 1.38, bz]], 0.014, 10, colSteel, { groundY: 1.3 });
    }
    // Traditional Jalisco glazed clay tejuino olla + fresh lime pile + salt shaker & cups!
    mbWood.addLathe(-0.26, 0.78, 0.38, [[0.14, 0.0], [0.23, 0.16], [0.22, 0.34], [0.14, 0.46], [0.16, 0.50], [0.0, 0.48]], 28, colTejuino, { groundY: 0.78 });
    for (let l = 0; l < 14; l++) {
      const a = (TAU * l) / 14;
      mbCanopy.addSphere(0.24 + 0.09 * Math.cos(a), 0.86 + (l % 2) * 0.04, 0.38 + 0.09 * Math.sin(a), 0.038, 0.034, 0.038, 8, 12, colLime, { groundY: 0.8 });
    }

    // Striped Jade-and-Cream vendor shade awning canopy supported by 4 tubular corner posts!
    for (const [cx, cz] of [[-0.50, 0.12], [0.50, 0.12], [0.50, 1.32], [-0.50, 1.32]]) mbSteel.addCylinder(cx, 0.78, cz, 0.018, 0.018, 1.36, 12, colSteel, { groundY: 0.78 });
    for (let s = 0; s < 10; s++) {
      const x0 = -0.78 + (1.56 * s) / 10, x1 = -0.78 + (1.56 * (s + 1)) / 10;
      const c = s % 2 === 0 ? colJade : colCream;
      mbCanopy.addFlatQuad([x0, 2.28, 0.72], [x1, 2.28, 0.72], [x1, 2.12, 1.56], [x0, 2.12, 1.56], c, { groundY: 2.0 });
      mbCanopy.addFlatQuad([x0, 2.12, -0.12], [x1, 2.12, -0.12], [x1, 2.28, 0.72], [x0, 2.28, 0.72], c, { groundY: 2.0 });
    }
    childNodes.push(scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // 2. cabin_interior_seats (Spring-mounted leather bicycle saddle & sweeping handlebars!)
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbWood = grp.addPrimitive(matWood, "trike_leather_saddle");
    const mbSteel = grp.addPrimitive(matSteel, "trike_handlebars_and_bell");
    mbWood.addSphere(0, 0.90, -0.42, 0.12, 0.05, 0.16, 14, 18, colWood, { groundY: 0.8 });
    mbSteel.addTube([[-0.38, 1.02, -0.02], [-0.18, 1.06, 0.06], [0.18, 1.06, 0.06], [0.38, 1.02, -0.02]], 0.016, 12, colSteel, { groundY: 0.9 });
    mbSteel.addSphere(0.24, 1.09, 0.03, 0.032, 0.028, 0.032, 10, 14, colAmber, { groundY: 1.0 }); // Brass vendor bell!
    childNodes.push(scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // 3. glass_windshield_tinted (Front acrylic dust/hygiene shield on cargo box!)
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matGlass, "cargo_acrylic_shield");
    mbGlass.addFlatQuad([-0.48, 0.82, 1.32], [0.48, 0.82, 1.32], [0.48, 1.34, 1.32], [-0.48, 1.34, 1.32], [0.88, 0.92, 0.86, 0.42], { groundY: 0.8 });
    childNodes.push(scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  // 4-7. Four named spoked wheels resting cleanly at Y = 0.000 (front cargo pair + twin rear drive/stabilizer wheels!)
  childNodes.push(buildTrikeWheel(scene, "wheel_fl", -0.58, 0.72, 0.32, matTire, matSteel, colDark, colSteel, colOrange));
  childNodes.push(buildTrikeWheel(scene, "wheel_fr", 0.58, 0.72, 0.32, matTire, matSteel, colDark, colSteel, colOrange));
  childNodes.push(buildTrikeWheel(scene, "wheel_rl", -0.14, -0.95, 0.34, matTire, matSteel, colDark, colSteel, colJade));
  childNodes.push(buildTrikeWheel(scene, "wheel_rr", 0.14, -0.95, 0.34, matTire, matSteel, colDark, colSteel, colJade));

  // 8. lights_head_tail
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbGlow = grp.addPrimitive(matGlow, "trike_lamp_and_awning_bulbs");
    mbGlow.addSphere(0, 0.76, 1.38, 0.065, 0.065, 0.04, 12, 16, colAmber, { groundY: 0.7, aoStrength: 0.04 });
    for (const sx of [-0.55, 0.0, 0.55]) mbGlow.addSphere(sx, 2.08, 1.48, 0.05, 0.065, 0.05, 10, 12, colAmber, { groundY: 2.0, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  scene.addNode({ name: "V69_Tejuino_Trike_Root", children: childNodes, isRoot: true, extras: { shardId: "V69", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V69", title: "Traditional Tejuino & Nieve de Limon Cargo Tricycle", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V69_tejuino_trike_vendor_gdl.glb", builderScript: "build_V69.mjs",
    lat: 20.67672, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 0.0], yawDeg: 0.0,
    dimensionsM: { widthX: 1.65, heightY: 2.32, depthZ: 2.85 }, uiAccentHex: "#FF6B00",
    parts: ["chassis_body_curved", "cabin_interior_seats", "glass_windshield_tinted", "wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr", "lights_head_tail"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V69_tejuino_trike_vendor_gdl.glb:", JSON.stringify(stats));
}

buildTejuinoTrike();
