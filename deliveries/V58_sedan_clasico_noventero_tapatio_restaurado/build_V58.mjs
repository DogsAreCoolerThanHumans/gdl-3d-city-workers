#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V58 — Sedán Clásico Noventero Tapatío Restaurado
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V58_sedan_clasico_noventero_tapatio_restaurado.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function addLoftedBody(mb, stations, rgba, opts = {}) {
  for (let s = 0; s < stations.length - 1; s++) {
    const r0 = stations[s], r1 = stations[s + 1];
    const n = r0.length;
    for (let i = 0; i < n; i++) mb.addFlatQuad(r0[i], r0[(i + 1) % n], r1[(i + 1) % n], r1[i], rgba, opts);
  }
  const capRing = (ring, reverse) => {
    let cx = 0, cy = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= ring.length; cy /= ring.length; cz /= ring.length;
    const ctr = [cx, cy, cz];
    for (let i = 0; i < ring.length; i++) {
      const p0 = ring[i], p1 = ring[(i + 1) % ring.length];
      if (reverse) mb.addFlatQuad(ctr, p1, p0, p0, rgba, opts);
      else mb.addFlatQuad(ctr, p0, p1, p1, rgba, opts);
    }
  };
  capRing(stations[0], true);
  capRing(stations[stations.length - 1], false);
}

function make90sStation(z, halfW, yBot, yBelt, yTop, topScale = 0.84, beltBulge = 1.03) {
  const pts = [];
  const segs = 36;
  for (let i = 0; i < segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a), sa = Math.sin(a);
    let x, y;
    if (sa >= 0) {
      const t = sa;
      x = halfW * ca * (beltBulge * (1 - t) + topScale * t + 0.06 * Math.sin(Math.PI * t));
      y = yBelt + (yTop - yBelt) * Math.pow(t, 0.78);
    } else {
      const t = -sa;
      x = halfW * ca * (beltBulge * (1 - t) + 0.90 * t);
      y = yBelt - (yBelt - yBot) * Math.pow(t, 0.74);
    }
    pts.push([x, y, z]);
  }
  return pts;
}

function buildMeshBbsWheel(scene, name, wx, wz, sideSign, matTire, matAlloy, matBrake, colTire, colAlloy, colGold) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matAlloy, `${name}_bbs_mesh_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_rotor`);

  const wheelR = 0.305, tireR = 0.090, cR = wheelR - tireR, segs = 60;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
  }
  mbTire.addTube(pts, tireR, 32, colTire, { groundY: 0.0, aoStrength: 0.36 });
  for (let t = 0; t < 40; t++) {
    const a = (TAU * t) / 40;
    const ly = wheelR + (wheelR - 0.012) * Math.sin(a);
    if (ly < 0.025) continue;
    mbTire.addBox(wx, ly, wz + (wheelR - 0.012) * Math.cos(a), 0.16, 0.018, 0.034, shadeColor(colTire, 0.84), { groundY: 0.0 });
  }
  // Restored 1990s BBS gold-center polished-lip alloy wheel!
  mbRim.addTube([[wx - 0.08, wheelR, wz], [wx + 0.08, wheelR, wz]], 0.215, 44, colAlloy, { groundY: 0.0 });
  mbRim.addTube([[wx + sideSign * 0.055, wheelR, wz], [wx + sideSign * 0.088, wheelR, wz]], 0.195, 40, colGold, { groundY: 0.0 });
  for (let sp = 0; sp < 14; sp++) {
    const a = (TAU * sp) / 14;
    mbRim.addTube([[wx + sideSign * 0.068, wheelR + 0.04 * Math.sin(a), wz + 0.04 * Math.cos(a)], [wx + sideSign * 0.082, wheelR + 0.19 * Math.sin(a), wz + 0.19 * Math.cos(a)]], 0.012, 10, colGold, { groundY: 0.0 });
  }
  mbBrake.addTube([[wx - sideSign * 0.03, wheelR, wz], [wx + sideSign * 0.01, wheelR, wz]], 0.145, 24, colAlloy, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildRestored90sSedan() {
  const scene = new GltfSceneBuilder("V58_Sedan_Clasico_Noventero_Restaurado");

  const matPaint = scene.addMaterial("Pintura_Verde_Botella_V58", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.36, roughnessFactor: 0.20 });
  const matTrim = scene.addMaterial("Molduras_Noventeras_V58", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.18, roughnessFactor: 0.62 });
  const matAlloy = scene.addMaterial("Rines_BBS_Oro_V58", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.90, roughnessFactor: 0.20 });
  const matGlass = scene.addMaterial("Cristales_Noventero_V58", { baseColorFactor: [0.16, 0.16, 0.15, 0.50], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matHead = scene.addMaterial("Faros_Cuadrados_V58", { baseColorFactor: [1, 0.94, 0.74, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.72, 0.24] });
  const matTail = scene.addMaterial("Calaveras_Noventero_V58", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.94, 0.14, 0.06] });

  const colCream = hexToLinear("#E3D4BE");
  const colTan = hexToLinear("#C48A5A");
  const colCrimson = hexToLinear("#7E3F2B");
  const colDark = hexToLinear("#3B3734");
  const colJade = hexToLinear("#2D6A4F");
  const colGold = hexToLinear("#D8914E");
  const colChrome = hexToLinear("#E0DCD4");
  const colTire = hexToLinear("#242220");

  const childNodes = [];
  // Dimensions: widthX 1.76, heightY 1.44, depthZ 4.42 (-2.21..+2.21) — Restored 1990s VW Jetta Mk2 / BMW E30 / Sentra classic boxy-crisp Tapatío enthusiast sedan!
  const zFront = 1.32, zRear = -1.24, trackX = 0.74;

  // 1. Chassis_Body_Shell
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbBody = grp.addPrimitive(matPaint, "sedan90s_lofted_shell");
    const mbTrim = grp.addPrimitive(matTrim, "sedan90s_rubstrips_lip_arches");
    const mbAlloy = grp.addPrimitive(matAlloy, "sedan90s_chrome_trim_exhaust");

    const stations = [
      make90sStation(-2.18, 0.76, 0.22, 0.56, 0.80, 0.90, 0.98),
      make90sStation(-1.95, 0.84, 0.18, 0.64, 0.88, 0.92, 1.03),
      make90sStation(-1.30, 0.85, 0.17, 0.66, 0.86, 0.94, 1.04),
      make90sStation(0.10, 0.85, 0.16, 0.66, 0.86, 0.94, 1.04),
      make90sStation(1.05, 0.84, 0.17, 0.64, 0.84, 0.92, 1.03),
      make90sStation(1.75, 0.82, 0.18, 0.60, 0.78, 0.90, 1.01),
      make90sStation(2.18, 0.76, 0.20, 0.50, 0.68, 0.86, 0.96),
    ];
    addLoftedBody(mbBody, stations, colJade, { groundY: 0.0, aoStrength: 0.28 });

    // Classic 90s upright three-box greenhouse, crisp drip rails, chrome window trim & tan interior visible through clear glass!
    mbBody.addBox(0, 1.38, -0.26, 1.18, 0.08, 1.36, colJade, { groundY: 1.3 });
    for (const sx of [-1, 1]) {
      mbBody.addTube([[sx * 0.74, 0.84, 0.82], [sx * 0.59, 1.37, 0.36]], 0.038, 14, colJade, { groundY: 0.8 });
      mbTrim.addTube([[sx * 0.73, 0.84, -0.18], [sx * 0.59, 1.38, -0.18]], 0.040, 14, colDark, { groundY: 0.8 });
      mbBody.addTube([[sx * 0.74, 0.86, -1.32], [sx * 0.59, 1.37, -0.92]], 0.056, 14, colJade, { groundY: 0.8 });
      mbTrim.addBox(sx * 0.86, 0.60, 0.0, 0.04, 0.06, 3.65, colDark, { groundY: 0.5 }); // Classic 90s side door rub strip!
      mbBody.addSphere(sx * 0.88, 0.94, 0.64, 0.09, 0.055, 0.07, 10, 14, colJade, { groundY: 0.8 });
      for (const wz of [zFront, zRear]) {
        const aPts = [];
        for (let k = 0; k <= 28; k++) {
          const a = (Math.PI * k) / 28;
          aPts.push([sx * 0.86, 0.305 + 0.36 * Math.sin(a), wz + 0.36 * Math.cos(a)]);
        }
        mbTrim.addTube(aPts, 0.036, 16, colDark, { groundY: 0.1 });
      }
    }
    mbTrim.addBox(0, 0.92, -2.06, 1.44, 0.045, 0.18, colDark, { groundY: 0.88 }); // Subtle OEM 90s rubber trunk lip!
    mbAlloy.addTube([[0.48, 0.21, -1.85], [0.48, 0.21, -2.24]], 0.038, 18, colChrome, { groundY: 0.15 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "sedan90s_glass");
    mbGlass.addFlatQuad([-0.72, 0.85, 0.82], [0.72, 0.85, 0.82], [0.58, 1.37, 0.36], [-0.58, 1.37, 0.36], [0.16, 0.16, 0.15, 0.46], { groundY: 0.8 });
    mbGlass.addFlatQuad([0.72, 0.86, -1.32], [-0.72, 0.86, -1.32], [-0.58, 1.37, -0.92], [0.58, 1.37, -0.92], [0.16, 0.16, 0.15, 0.46], { groundY: 0.8 });
    for (const sx of [-1, 1]) mbGlass.addFlatQuad([sx * 0.72, 0.85, 0.78], [sx * 0.72, 0.86, -1.26], [sx * 0.58, 1.36, -0.90], [sx * 0.58, 1.36, 0.34], [0.16, 0.16, 0.15, 0.44], { groundY: 0.8 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash (Restored caramel-tan leather 90s interior & wood-rim Nardi steering wheel!)
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbTrim = grp.addPrimitive(matTrim, "tan_leather_seats_dash");
    const mbAlloy = grp.addPrimitive(matAlloy, "nardi_steering_wheel");
    mbTrim.addBox(0, 0.80, 0.58, 1.36, 0.24, 0.42, colDark, { groundY: 0.6 });
    const swPts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 24;
      swPts.push([-0.34 + 0.16 * Math.cos(a), 0.92 + 0.16 * Math.sin(a), 0.34]);
    }
    mbAlloy.addTube(swPts, 0.016, 12, colTan, { groundY: 0.8 });
    for (const sx of [-0.34, 0.34]) {
      mbTrim.addBox(sx, 0.54, -0.04, 0.44, 0.14, 0.46, colTan, { groundY: 0.4 });
      mbTrim.addBox(sx, 0.88, -0.25, 0.44, 0.54, 0.12, colTan, { groundY: 0.5 });
    }
    mbTrim.addBox(0, 0.56, -0.78, 1.24, 0.16, 0.46, colTan, { groundY: 0.4 });
    mbTrim.addBox(0, 0.88, -0.98, 1.24, 0.50, 0.14, colTan, { groundY: 0.5 });
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  childNodes.push(buildMeshBbsWheel(scene, "WheelFL", -trackX, zFront, -1, matTrim, matAlloy, matTrim, colTire, colChrome, colGold));
  childNodes.push(buildMeshBbsWheel(scene, "WheelFR", trackX, zFront, 1, matTrim, matAlloy, matTrim, colTire, colChrome, colGold));
  childNodes.push(buildMeshBbsWheel(scene, "WheelRL", -trackX, zRear, -1, matTrim, matAlloy, matTrim, colTire, colChrome, colGold));
  childNodes.push(buildMeshBbsWheel(scene, "WheelRR", trackX, zRear, 1, matTrim, matAlloy, matTrim, colTire, colChrome, colGold));

  // 8. Headlights_Taillights_Bumper
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbTrim = grp.addPrimitive(matTrim, "sedan90s_bumpers_grille");
    const mbHead = grp.addPrimitive(matHead, "sedan90s_rectangular_headlamps");
    const mbTail = grp.addPrimitive(matTail, "sedan90s_brick_taillamps");

    mbTrim.addBox(0, 0.36, 2.20, 1.66, 0.18, 0.16, colDark, { groundY: 0.25 });
    mbTrim.addBox(0, 0.36, -2.20, 1.66, 0.18, 0.16, colDark, { groundY: 0.25 });
    for (let g = 0; g < 5; g++) mbTrim.addBox(0, 0.52 + g * 0.042, 2.18, 0.96, 0.018, 0.04, colDark, { groundY: 0.5 });
    for (const sx of [-1, 1]) {
      mbHead.addBox(sx * 0.58, 0.60, 2.18, 0.30, 0.14, 0.05, colCream, { groundY: 0.5, aoStrength: 0.04 });
      mbHead.addBox(sx * 0.72, 0.60, 2.15, 0.08, 0.14, 0.05, colGold, { groundY: 0.5, aoStrength: 0.04 });
      mbTail.addBox(sx * 0.58, 0.66, -2.18, 0.38, 0.16, 0.05, colCrimson, { groundY: 0.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V58_Root", children: childNodes, isRoot: true, extras: { shardId: "V58", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V58", title: "Sedan Clasico Noventero Tapatio Restaurado", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V58_sedan_clasico_noventero_tapatio_restaurado.glb", builderScript: "build_V58.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 1.76, heightY: 1.44, depthZ: 4.42 }, uiAccentHex: "#2D6A4F",
    parts: ["V58_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V58_sedan_clasico_noventero_tapatio_restaurado.glb:", JSON.stringify(stats));
}

buildRestored90sSedan();
