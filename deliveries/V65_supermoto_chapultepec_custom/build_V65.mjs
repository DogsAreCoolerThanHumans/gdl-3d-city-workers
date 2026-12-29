#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: V65 — Chapultepec Custom Supermoto & Cafe Racer Sculpted Frame
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V65_supermoto_chapultepec_custom.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildMotoWheel(scene, name, wx, wz, wheelR, tireR, matTire, matAlloy, matBrake, colTire, colRim, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matAlloy, `${name}_spokes_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_disc`);

  const cR = wheelR - tireR, segs = 68;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
  }
  mbTire.addTube(pts, tireR, 34, colTire, { groundY: 0.0, aoStrength: 0.34 });
  for (let t = 0; t < 40; t++) {
    const a = (TAU * t) / 40;
    const ly = wheelR + (wheelR - 0.01) * Math.sin(a);
    if (ly < 0.02) continue;
    mbTire.addBox(wx, ly, wz + (wheelR - 0.01) * Math.cos(a), tireR * 1.4, 0.016, 0.032, shadeColor(colTire, 0.85), { groundY: 0.0 });
  }
  const hoopPts = [];
  for (let i = 0; i <= 52; i++) {
    const a = (TAU * i) / 52;
    hoopPts.push([wx, wheelR + (cR - 0.025) * Math.sin(a), wz + (cR - 0.025) * Math.cos(a)]);
  }
  mbRim.addTube(hoopPts, 0.028, 22, colAccent, { groundY: 0.0 });
  mbRim.addTube([[wx - 0.075, wheelR, wz], [wx + 0.075, wheelR, wz]], 0.048, 28, colRim, { groundY: 0.0 });
  for (let sp = 0; sp < 28; sp++) {
    const a = (TAU * sp) / 28;
    const side = sp % 2 === 0 ? -0.055 : 0.055;
    mbRim.addTube(
      [[wx + side, wheelR + 0.042 * Math.sin(a), wz + 0.042 * Math.cos(a)], [wx, wheelR + (cR - 0.03) * Math.sin(a + 0.14), wz + (cR - 0.03) * Math.cos(a + 0.14)]],
      0.006,
      10,
      colRim,
      { groundY: 0.0 }
    );
  }
  mbBrake.addTube([[wx + 0.058, wheelR, wz], [wx + 0.072, wheelR, wz]], 0.155, 28, colRim, { groundY: 0.0 });
  mbBrake.addBox(wx + 0.076, wheelR + 0.08, wz - 0.11, 0.048, 0.085, 0.06, colAccent, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildSupermotoCafeRacer() {
  const scene = new GltfSceneBuilder("V65_Chapultepec_Supermoto_Cafe_Racer");

  const matPaint = scene.addMaterial("Tanque_Carenado_Chapu_V65", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.34, roughnessFactor: 0.22 });
  const matFrame = scene.addMaterial("Chasis_Tubular_Acero_V65", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.84, roughnessFactor: 0.28 });
  const matTire = scene.addMaterial("Llantas_Slick_Supermoto", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.84 });
  const matLeather = scene.addMaterial("Asiento_Piel_CafeRacer", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.68 });
  const matGlass = scene.addMaterial("Cupula_Ahumada_CafeRacer", { baseColorFactor: [0.18, 0.16, 0.14, 0.56], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matHead = scene.addMaterial("Faro_LED_Ambar_V65", { baseColorFactor: [1, 0.94, 0.72, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.70, 0.24] });
  const matTail = scene.addMaterial("Stop_LED_Rojo_V65", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.94, 0.14, 0.06] });

  const colOrange = hexToLinear("#FF6B00");
  const colCopper = hexToLinear("#B86632");
  const colLeather = hexToLinear("#6E3E22");
  const colDark = hexToLinear("#262422");
  const colChrome = hexToLinear("#DCD8D0");
  const colGold = hexToLinear("#D8914E");
  const colCrimson = hexToLinear("#C4261C");

  const childNodes = [];
  // Iconic Chapultepec custom bike duo parked side-by-side:
  // Left (X = -0.62): Supermoto (wheel_fl = front, wheel_rl = rear)
  // Right (X = +0.62): Cafe Racer (wheel_fr = front, wheel_rr = rear)
  const xSM = -0.62, xCR = 0.62;

  // 1. chassis_body_curved (Tubular trellis frames, sculpted tanks, USD forks, engines, exhausts for both!)
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbPaint = grp.addPrimitive(matPaint, "sculpted_tanks_and_fairings");
    const mbFrame = grp.addPrimitive(matFrame, "trellis_frames_forks_engines");

    const addMotoChassis = (bx, isSupermoto) => {
      // Twin-spar / trellis tubular steel frame + swingarm
      for (const sx of [-0.14, 0.14]) {
        mbFrame.addTube([[bx + sx, 0.34, -0.72], [bx + sx, 0.44, -0.18], [bx + sx * 0.7, 0.88, 0.48]], 0.024, 12, isSupermoto ? colOrange : colDark, { groundY: 0.3 });
        mbFrame.addTube([[bx + sx, 0.44, -0.18], [bx + sx, 0.68, -0.65]], 0.020, 10, colDark, { groundY: 0.4 });
        // Inverted gold USD front fork tubes + triple clamps!
        mbFrame.addTube([[bx + sx * 0.78, 0.34, 0.74], [bx + sx * 0.78, 1.02, 0.46]], 0.030, 16, colGold, { groundY: 0.3 });
      }
      // Air/liquid cooled V-twin / single-cylinder engine block with finned cylinder barrels!
      mbFrame.addBox(bx, 0.46, 0.02, 0.28, 0.32, 0.42, colDark, { groundY: 0.3 });
      for (let f = 0; f < 9; f++) {
        mbFrame.addCylinder(bx, 0.56 + f * 0.026, 0.12, 0.11, 0.11, 0.012, 18, colChrome, { groundY: 0.5 });
        if (!isSupermoto) mbFrame.addCylinder(bx, 0.56 + f * 0.026, -0.10, 0.11, 0.11, 0.012, 18, colChrome, { groundY: 0.5 });
      }
      // Sweeping stainless header pipe & upswept muffler canister!
      mbFrame.addTube([[bx + 0.08, 0.58, 0.26], [bx + 0.18, 0.34, 0.24], [bx + 0.20, 0.32, -0.35], [bx + 0.22, isSupermoto ? 0.82 : 0.44, -0.78]], 0.028, 16, colChrome, { groundY: 0.3 });
      mbFrame.addTube([[bx + 0.22, isSupermoto ? 0.78 : 0.42, -0.58], [bx + 0.22, isSupermoto ? 0.86 : 0.48, -0.94]], 0.058, 20, colDark, { groundY: 0.4 });
      // Sculpted tear-drop Cafe Racer tank / angular Supermoto tank + front fender & rear tail cowl!
      mbPaint.addSphere(bx, 0.84, 0.22, isSupermoto ? 0.17 : 0.21, 0.15, 0.34, 18, 26, isSupermoto ? colOrange : colCopper, { groundY: 0.7 });
      if (isSupermoto) {
        // High supermoto front beak fender & radiator shrouds
        mbPaint.addBox(bx, 0.78, 0.78, 0.16, 0.04, 0.42, colOrange, { groundY: 0.7 });
        for (const sx of [-0.18, 0.18]) mbPaint.addBox(bx + sx, 0.76, 0.32, 0.04, 0.26, 0.36, colOrange, { groundY: 0.6 });
      } else {
        // Curved Cafe Racer front mudguard + sculpted rear wasp tail hump!
        const fPts = [];
        for (let k = 0; k <= 12; k++) {
          const a = Math.PI * 0.2 + (Math.PI * 0.6 * k) / 12;
          fPts.push([bx, 0.34 + 0.355 * Math.sin(a), 0.74 + 0.355 * Math.cos(a)]);
        }
        mbPaint.addTube(fPts, 0.055, 14, colCopper, { groundY: 0.4 });
        mbPaint.addSphere(bx, 0.84, -0.68, 0.15, 0.11, 0.24, 14, 20, colCopper, { groundY: 0.7 });
      }
      // Sculpted kickstands touching Y = 0.000
      mbFrame.addTube([[bx - 0.14, 0.32, -0.15], [bx - 0.32, 0.02, -0.22]], 0.014, 8, colDark, { groundY: 0.0 });
    };
    addMotoChassis(xSM, true);
    addMotoChassis(xCR, false);
    childNodes.push(scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // 2. cabin_interior_seats (Diamond-stitched leather saddles, handlebars, mirrors, analog twin gauges!)
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbSeat = grp.addPrimitive(matLeather, "moto_saddles_grips");
    const mbCtrl = grp.addPrimitive(matFrame, "handlebars_gauges_mirrors");

    for (const [bx, isSM] of [[xSM, true], [xCR, false]]) {
      // Sculpted saddle
      mbSeat.addSphere(bx, isSM ? 0.86 : 0.78, -0.28, 0.14, 0.07, 0.36, 14, 20, isSM ? colDark : colLeather, { groundY: 0.7 });
      // Wide Supermoto MX bars vs low Cafe Racer clip-on bars + bar-end mirrors + twin chrome tach/speedo!
      const barY = isSM ? 1.06 : 0.92;
      mbCtrl.addTube([[bx - 0.38, barY, 0.36], [bx - 0.16, barY + (isSM ? 0.04 : -0.02), 0.46], [bx + 0.16, barY + (isSM ? 0.04 : -0.02), 0.46], [bx + 0.38, barY, 0.36]], 0.016, 12, colChrome, { groundY: 0.8 });
      for (const sx of [-0.36, 0.36]) {
        mbSeat.addTube([[bx + sx * 0.75, barY, 0.39], [bx + sx, barY, 0.36]], 0.022, 10, colLeather, { groundY: 0.8 });
        mbCtrl.addCylinder(bx + sx * 1.05, barY + 0.02, 0.35, 0.048, 0.048, 0.018, 16, colDark, { groundY: 0.8 });
      }
      // Twin round chrome analog gauges atop triple tree
      for (const gx of [-0.055, 0.055]) mbCtrl.addCylinder(bx + gx, 0.98, 0.50, 0.042, 0.042, 0.055, 16, colChrome, { groundY: 0.9 });
    }
    childNodes.push(scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // 3. glass_windshield_tinted (Sculpted Cafe Racer bubble windscreen & Supermoto rally flyscreen!)
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matGlass, "tinted_moto_flyscreens");
    for (const [bx, hScale] of [[xSM, 0.85], [xCR, 1.15]]) {
      mbGlass.addSphere(bx, 1.02, 0.58, 0.15, 0.16 * hScale, 0.12, 14, 20, [0.18, 0.16, 0.14, 0.54], { groundY: 0.9 });
    }
    childNodes.push(scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  // 4-7. Four individually named rotating motorcycle wheels resting strictly at Y = 0.000!
  childNodes.push(buildMotoWheel(scene, "wheel_fl", xSM, 0.74, 0.33, 0.078, matTire, matFrame, matFrame, colDark, colChrome, colOrange));
  childNodes.push(buildMotoWheel(scene, "wheel_rl", xSM, -0.72, 0.33, 0.092, matTire, matFrame, matFrame, colDark, colChrome, colOrange));
  childNodes.push(buildMotoWheel(scene, "wheel_fr", xCR, 0.74, 0.33, 0.072, matTire, matFrame, matFrame, colDark, colChrome, colGold));
  childNodes.push(buildMotoWheel(scene, "wheel_rr", xCR, -0.72, 0.33, 0.088, matTire, matFrame, matFrame, colDark, colChrome, colGold));

  // 8. lights_head_tail (Round Cafe Racer chrome LED headlamp, angular Supermoto LED mask & tail strips!)
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbHead = grp.addPrimitive(matHead, "moto_headlamps");
    const mbTail = grp.addPrimitive(matTail, "moto_taillamps");
    const mbBezel = grp.addPrimitive(matFrame, "moto_light_buckets");

    // Cafe Racer classic 7" round chrome headlamp bucket + glowing lens
    mbBezel.addSphere(xCR, 0.88, 0.62, 0.105, 0.105, 0.09, 14, 20, colDark, { groundY: 0.8 });
    mbHead.addSphere(xCR, 0.88, 0.68, 0.092, 0.092, 0.035, 12, 18, colChrome, { groundY: 0.8, aoStrength: 0.04 });
    // Supermoto angular number-plate LED projector mask
    mbBezel.addBox(xSM, 0.90, 0.62, 0.22, 0.20, 0.08, colDark, { groundY: 0.8 });
    mbHead.addBox(xSM, 0.90, 0.67, 0.16, 0.09, 0.03, colChrome, { groundY: 0.8, aoStrength: 0.04 });
    // Crimson LED tail strips & amber blinkers on both bikes
    for (const bx of [xSM, xCR]) {
      mbTail.addBox(bx, 0.84, -0.90, 0.14, 0.04, 0.04, colCrimson, { groundY: 0.8, aoStrength: 0.04 });
      for (const sx of [-0.14, 0.14]) {
        mbHead.addSphere(bx + sx, 0.86, 0.60, 0.025, 0.025, 0.03, 8, 10, colOrange, { groundY: 0.8, aoStrength: 0.04 });
        mbHead.addSphere(bx + sx, 0.82, -0.88, 0.025, 0.025, 0.03, 8, 10, colOrange, { groundY: 0.8, aoStrength: 0.04 });
      }
    }
    childNodes.push(scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  scene.addNode({ name: "V65_Supermoto_CafeRacer_Root", children: childNodes, isRoot: true, extras: { shardId: "V65", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V65", title: "Chapultepec Custom Supermoto & Cafe Racer Sculpted Frame", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V65_supermoto_chapultepec_custom.glb", builderScript: "build_V65.mjs",
    lat: 20.67672, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 0.0], yawDeg: 0.0,
    dimensionsM: { widthX: 2.15, heightY: 1.32, depthZ: 2.35 }, uiAccentHex: "#FF6B00",
    parts: ["chassis_body_curved", "cabin_interior_seats", "glass_windshield_tinted", "wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr", "lights_head_tail"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V65_supermoto_chapultepec_custom.glb:", JSON.stringify(stats));
}

buildSupermotoCafeRacer();
