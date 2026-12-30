#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V42 — Taxi Sitio Guadalajara Amarillo con Franja
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "V42_taxi_sitio_guadalajara_amarillo_con_franja.glb");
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

function makeTaxiStation(z, halfW, yBot, yBelt, yTop, topScale = 0.82, beltBulge = 1.04) {
  const pts = [];
  const segs = 36;
  for (let i = 0; i < segs; i++) {
    const a = (TAU * i) / segs;
    const ca = Math.cos(a), sa = Math.sin(a);
    let x, y;
    if (sa >= 0) {
      const t = sa;
      x = halfW * ca * (beltBulge * (1 - t) + topScale * t + 0.08 * Math.sin(Math.PI * t));
      y = yBelt + (yTop - yBelt) * Math.pow(t, 0.74);
    } else {
      const t = -sa;
      x = halfW * ca * (beltBulge * (1 - t) + 0.88 * t);
      y = yBelt - (yBelt - yBot) * Math.pow(t, 0.74);
    }
    pts.push([x, y, z]);
  }
  return pts;
}

function buildTaxiWheel(scene, name, wx, wz, sideSign, matTire, matAlloy, matBrake, colTire, colAlloy, colAccent) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matAlloy, `${name}_alloy_rim`);
  const mbBrake = grp.addPrimitive(matBrake, `${name}_rotor`);

  const wheelR = 0.315, tireR = 0.092, cR = wheelR - tireR, segs = 60;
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
    mbTire.addBox(wx, ly, wz + (wheelR - 0.012) * Math.cos(a), 0.17, 0.018, 0.036, shadeColor(colTire, 0.84), { groundY: 0.0 });
  }
  mbRim.addTube([[wx - 0.08, wheelR, wz], [wx + 0.08, wheelR, wz]], 0.22, 44, colAlloy, { groundY: 0.0 });
  mbRim.addSphere(wx + sideSign * 0.082, wheelR, wz, 0.038, 0.056, 0.056, 10, 14, colAccent, { groundY: 0.0 });
  for (let sp = 0; sp < 10; sp++) {
    const a = (TAU * sp) / 10;
    mbRim.addTube([[wx + sideSign * 0.068, wheelR + 0.045 * Math.sin(a), wz + 0.045 * Math.cos(a)], [wx + sideSign * 0.082, wheelR + 0.205 * Math.sin(a), wz + 0.205 * Math.cos(a)]], 0.015, 10, colAlloy, { groundY: 0.0 });
  }
  mbBrake.addTube([[wx - sideSign * 0.03, wheelR, wz], [wx + sideSign * 0.01, wheelR, wz]], 0.15, 24, colAlloy, { groundY: 0.0 });
  return scene.addNode({ name, mesh: grp.index });
}

function buildGuadalajaraSitioTaxi() {
  const scene = new GltfSceneBuilder("V42_Taxi_Sitio_Guadalajara_Amarillo");

  const matYellow = scene.addMaterial("Carroceria_Taxi_Amarillo_V42", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.20, roughnessFactor: 0.24 });
  const matTrim = scene.addMaterial("Molduras_Llantas_Taxi_V42", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.16, roughnessFactor: 0.68 });
  const matAlloy = scene.addMaterial("Rines_Aluminio_Taxi_V42", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matGlass = scene.addMaterial("Cristales_Taxi_V42", { baseColorFactor: [0.16, 0.15, 0.14, 0.50], metallicFactor: 0.24, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matGlow = scene.addMaterial("Copete_TAXI_Faros_Ambar_V42", { baseColorFactor: [1, 0.92, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.66, 0.14] });
  const matTail = scene.addMaterial("Calaveras_Taxi_V42", { baseColorFactor: [0.98, 0.20, 0.12, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.95, 0.14, 0.06] });

  const colWhite = hexToLinear("#E8E5DF");
  const colTaxiYellow = hexToLinear("#F2B824");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colDark = hexToLinear("#2A2826");
  const colGold = hexToLinear("#D8914E");
  const colCrimson = hexToLinear("#B83B28");
  const colChrome = hexToLinear("#DCD8D0");

  const childNodes = [];
  // Dimensions: widthX 1.80, heightY 1.50, depthZ 4.52 (-2.26..+2.26) — Classic Versa/Vento Guadalajara Sitio Taxi in Yellow + White/Orange checkered stripe & lit "TAXI" roof crown!
  const zFront = 1.36, zRear = -1.28, trackX = 0.76;

  // 1. Chassis_Body_Shell
  {
    const grp = scene.createMeshGroup("Chassis_Body_Shell");
    const mbBody = grp.addPrimitive(matYellow, "taxi_yellow_lofted_shell");
    const mbTrim = grp.addPrimitive(matTrim, "taxi_checkers_pillars_arches");
    const mbAlloy = grp.addPrimitive(matAlloy, "taxi_exhaust_and_grille");

    const stations = [
      makeTaxiStation(-2.22, 0.76, 0.22, 0.58, 0.82, 0.86, 0.98),
      makeTaxiStation(-1.98, 0.85, 0.18, 0.66, 0.90, 0.90, 1.03),
      makeTaxiStation(-1.35, 0.87, 0.17, 0.68, 0.88, 0.92, 1.04),
      makeTaxiStation(0.10, 0.87, 0.16, 0.68, 0.88, 0.93, 1.04),
      makeTaxiStation(1.08, 0.86, 0.17, 0.66, 0.84, 0.91, 1.03),
      makeTaxiStation(1.78, 0.84, 0.18, 0.60, 0.76, 0.87, 1.01),
      makeTaxiStation(2.22, 0.76, 0.20, 0.48, 0.64, 0.82, 0.95),
    ];
    addLoftedBody(mbBody, stations, colTaxiYellow, { groundY: 0.0, aoStrength: 0.26 });

    // Classic Guadalajara Sitio Taxi checkered orange/white side band + white roof cap!
    mbBody.addBox(0, 1.40, -0.28, 1.22, 0.08, 1.42, colWhite, { groundY: 1.3 });
    for (const sx of [-0.88, 0.88]) {
      mbBody.addBox(sx, 0.66, 0.0, 0.04, 0.14, 3.6, colWhite, { groundY: 0.5 });
      for (let c = -7; c <= 7; c++) {
        mbTrim.addBox(sx + (sx > 0 ? 0.015 : -0.015), 0.66 + (c % 2 === 0 ? 0.032 : -0.032), c * 0.22, 0.025, 0.065, 0.18, Math.abs(c) % 2 === 0 ? colOrange : colDark, { groundY: 0.5 });
      }
      mbBody.addTube([[sx * 0.84, 0.86, 0.88], [sx * 0.68, 1.39, 0.36]], 0.040, 14, colTaxiYellow, { groundY: 0.8 });
      mbTrim.addTube([[sx * 0.83, 0.86, -0.20], [sx * 0.68, 1.40, -0.20]], 0.042, 14, colDark, { groundY: 0.8 });
      mbBody.addTube([[sx * 0.84, 0.88, -1.42], [sx * 0.68, 1.39, -0.96]], 0.056, 14, colTaxiYellow, { groundY: 0.8 });
      mbBody.addSphere(sx * 1.01, 0.95, 0.68, 0.09, 0.055, 0.07, 10, 14, colTaxiYellow, { groundY: 0.8 });
      for (const wz of [zFront, zRear]) {
        const aPts = [];
        for (let k = 0; k <= 28; k++) {
          const a = (Math.PI * k) / 28;
          aPts.push([sx * 0.99, 0.315 + 0.37 * Math.sin(a), wz + 0.37 * Math.cos(a)]);
        }
        mbTrim.addTube(aPts, 0.036, 16, colDark, { groundY: 0.1 });
      }
    }
    mbAlloy.addTube([[0.50, 0.22, -1.88], [0.50, 0.22, -2.26]], 0.036, 16, colChrome, { groundY: 0.15 });
    childNodes.push(scene.addNode({ name: "Chassis_Body_Shell", mesh: grp.index }));
  }

  // 2. Cabin_Glazing_Trim
  {
    const grp = scene.createMeshGroup("Cabin_Glazing_Trim");
    const mbGlass = grp.addPrimitive(matGlass, "taxi_glass");
    mbGlass.addFlatQuad([-0.74, 0.86, 0.88], [0.74, 0.86, 0.88], [0.60, 1.39, 0.36], [-0.60, 1.39, 0.36], [0.16, 0.15, 0.14, 0.46], { groundY: 0.8 });
    mbGlass.addFlatQuad([0.74, 0.88, -1.42], [-0.74, 0.88, -1.42], [-0.60, 1.39, -0.96], [0.60, 1.39, -0.96], [0.16, 0.15, 0.14, 0.46], { groundY: 0.8 });
    for (const sx of [-1, 1]) mbGlass.addFlatQuad([sx * 0.74, 0.86, 0.84], [sx * 0.74, 0.88, -1.36], [sx * 0.60, 1.38, -0.94], [sx * 0.60, 1.38, 0.34], [0.16, 0.15, 0.14, 0.44], { groundY: 0.8 });
    childNodes.push(scene.addNode({ name: "Cabin_Glazing_Trim", mesh: grp.index }));
  }

  // 3. Interior_Seats_Dash (Front & rear taxi seats, taximeter display & steering wheel!)
  {
    const grp = scene.createMeshGroup("Interior_Seats_Dash");
    const mbTrim = grp.addPrimitive(matTrim, "taxi_seats_and_dash");
    const mbAlloy = grp.addPrimitive(matAlloy, "taxi_steering_and_meter");
    mbTrim.addBox(0, 0.82, 0.62, 1.38, 0.24, 0.42, colDark, { groundY: 0.6 });
    mbAlloy.addBox(0.08, 0.96, 0.56, 0.20, 0.10, 0.08, colOrange, { groundY: 0.8 }); // Taxímetro!
    const swPts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 24;
      swPts.push([-0.36 + 0.16 * Math.cos(a), 0.94 + 0.16 * Math.sin(a), 0.38]);
    }
    mbAlloy.addTube(swPts, 0.016, 12, colDark, { groundY: 0.8 });
    for (const sx of [-0.36, 0.36]) {
      mbTrim.addBox(sx, 0.56, -0.02, 0.44, 0.14, 0.46, colDark, { groundY: 0.4 });
      mbTrim.addBox(sx, 0.90, -0.24, 0.44, 0.54, 0.12, colDark, { groundY: 0.5 });
    }
    mbTrim.addBox(0, 0.58, -0.82, 1.28, 0.16, 0.46, colDark, { groundY: 0.4 });
    childNodes.push(scene.addNode({ name: "Interior_Seats_Dash", mesh: grp.index }));
  }

  childNodes.push(buildTaxiWheel(scene, "WheelFL", -trackX, zFront, -1, matTrim, matAlloy, matTrim, colDark, colChrome, colOrange));
  childNodes.push(buildTaxiWheel(scene, "WheelFR", trackX, zFront, 1, matTrim, matAlloy, matTrim, colDark, colChrome, colOrange));
  childNodes.push(buildTaxiWheel(scene, "WheelRL", -trackX, zRear, -1, matTrim, matAlloy, matTrim, colDark, colChrome, colOrange));
  childNodes.push(buildTaxiWheel(scene, "WheelRR", trackX, zRear, 1, matTrim, matAlloy, matTrim, colDark, colChrome, colOrange));

  // 8. Headlights_Taillights_Bumper (Iconic Illuminated Glowing Amber "TAXI SITIO" Roof Crown Sign + Headlamps & Taillamps!)
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_Bumper");
    const mbTrim = grp.addPrimitive(matTrim, "taxi_grille_and_crown_base");
    const mbGlow = grp.addPrimitive(matGlow, "taxi_lit_roof_sign_and_heads");
    const mbTail = grp.addPrimitive(matTail, "taxi_taillights");

    mbTrim.addBox(0, 1.44, -0.10, 0.62, 0.04, 0.24, colDark, { groundY: 1.4 });
    mbGlow.addBox(0, 1.52, -0.10, 0.56, 0.14, 0.20, colTaxiYellow, { groundY: 1.42, aoStrength: 0.04 }); // Lit "TAXI" roof topper!
    for (let g = 0; g < 4; g++) mbTrim.addBox(0, 0.48 + g * 0.045, 2.22, 0.88, 0.02, 0.04, colDark, { groundY: 0.45 });
    for (const sx of [-1, 1]) {
      mbGlow.addBox(sx * 0.58, 0.58, 2.18, 0.30, 0.12, 0.05, colWhite, { groundY: 0.5, aoStrength: 0.04 });
      mbTail.addBox(sx * 0.58, 0.68, -2.20, 0.38, 0.14, 0.05, colCrimson, { groundY: 0.5, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Headlights_Taillights_Bumper", mesh: grp.index }));
  }

  scene.addNode({ name: "V42_Root", children: childNodes, isRoot: true, extras: { shardId: "V42", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V42", title: "Taxi Sitio Guadalajara Amarillo con Franja", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V42_taxi_sitio_guadalajara_amarillo_con_franja.glb", builderScript: "build_V42.mjs",
    lat: 20.6745, lon: -103.4248, catedralOffsetM: [-8036.5, 0.0, 245.8], yawDeg: 0.0,
    dimensionsM: { widthX: 1.8, heightY: 1.5, depthZ: 4.52 }, uiAccentHex: "#FF6B00",
    parts: ["V42_Root", "Chassis_Body_Shell", "Cabin_Glazing_Trim", "Interior_Seats_Dash", "WheelFL", "WheelFR", "WheelRL", "WheelRR", "Headlights_Taillights_Bumper"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V42_taxi_sitio_guadalajara_amarillo_con_franja.glb:", JSON.stringify(stats));
}

buildGuadalajaraSitioTaxi();
