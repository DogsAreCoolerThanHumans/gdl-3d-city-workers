#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: V68 — Guadalajara Torta Ahogada Stainless Cart + Umbrella & Salsa Pots
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V68_torta_ahogada_street_cart_pro.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCartWheel(scene, name, wx, wz, wheelR, matTire, matSteel, colTire, colSteel, colOrange) {
  const grp = scene.createMeshGroup(name);
  const mbTire = grp.addPrimitive(matTire, `${name}_tire`);
  const mbRim = grp.addPrimitive(matSteel, `${name}_spokes`);

  const tireR = 0.055, cR = wheelR - tireR, segs = 68;
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = (TAU * i) / segs;
    pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
  }
  mbTire.addTube(pts, tireR, 34, colTire, { groundY: 0.0, aoStrength: 0.34 });
  mbRim.addTube([[wx - 0.05, wheelR, wz], [wx + 0.05, wheelR, wz]], 0.042, 28, colOrange, { groundY: 0.0 });
  const rimPts = [];
  for (let i = 0; i <= 52; i++) {
    const a = (TAU * i) / 52;
    rimPts.push([wx, wheelR + (cR - 0.02) * Math.sin(a), wz + (cR - 0.02) * Math.cos(a)]);
  }
  mbRim.addTube(rimPts, 0.022, 22, colSteel, { groundY: 0.0 });
  for (let sp = 0; sp < 24; sp++) {
    const a = (TAU * sp) / 24;
    mbRim.addTube([[wx, wheelR, wz], [wx, wheelR + (cR - 0.02) * Math.sin(a), wz + (cR - 0.02) * Math.cos(a)]], 0.008, 12, colSteel, { groundY: 0.0 });
  }
  return scene.addNode({ name, mesh: grp.index });
}

function buildTortaAhogadaCart() {
  const scene = new GltfSceneBuilder("V68_Torta_Ahogada_Street_Cart_Pro");

  const matSteel = scene.addMaterial("Acero_Inox_Carrito_Torta", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.88, roughnessFactor: 0.22 });
  const matUmbrella = scene.addMaterial("Sombrilla_Tapatia_V68", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.68, doubleSided: true });
  const matFood = scene.addMaterial("Salsas_Birote_Carnitas_V68", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.52 });
  const matTire = scene.addMaterial("Llantas_Carrito_V68", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.06, roughnessFactor: 0.84 });
  const matGlass = scene.addMaterial("Vitrina_Vidrio_Torta_V68", { baseColorFactor: [0.88, 0.90, 0.84, 0.48], metallicFactor: 0.16, roughnessFactor: 0.08, alphaMode: "BLEND", doubleSided: true });
  const matGlow = scene.addMaterial("Focos_Calidos_Carrito_V68", { baseColorFactor: [1, 0.90, 0.58, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.60, 0.14] });

  const colSteel = hexToLinear("#DCD8D0");
  const colOrange = hexToLinear("#FF6B00");
  const colSalsaRed = hexToLinear("#B82C1E");
  const colSalsaPicante = hexToLinear("#7A1A10");
  const colBirote = hexToLinear("#D89B52");
  const colLime = hexToLinear("#3B7A42");
  const colOnion = hexToLinear("#D8B8D0");
  const colCream = hexToLinear("#F2EBE0");
  const colDark = hexToLinear("#2A2826");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // 1. chassis_body_curved (Brushed stainless steel cart body, curved counter lip, umbrella, simmering pots, birote baskets!)
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbSteel = grp.addPrimitive(matSteel, "stainless_cart_and_pots");
    const mbUmb = grp.addPrimitive(matUmbrella, "striped_street_umbrella");
    const mbFood = grp.addPrimitive(matFood, "salsa_pots_birote_carnitas");

    // Heavy tubular steel chassis frame + curved-edge stainless steel serving counter (Y = 0.34 -> 1.02 m)
    mbSteel.addBox(0, 0.68, 0, 1.18, 0.66, 2.28, colSteel, { groundY: 0.34 });
    // Rolled bullnose curved stainless counter perimeter tubes
    mbSteel.addTube([[-0.64, 1.02, -1.18], [0.64, 1.02, -1.18], [0.64, 1.02, 1.18], [-0.64, 1.02, 1.18], [-0.64, 1.02, -1.18]], 0.042, 16, colSteel, { groundY: 1.0 });
    mbSteel.addBox(0, 1.02, 0, 1.24, 0.06, 2.34, colSteel, { groundY: 0.98 });
    // Push handlebar loop on rear (-Z) + front folding customer eating ledge!
    mbSteel.addTube([[-0.52, 0.98, -1.16], [-0.52, 1.04, -1.48], [0.52, 1.04, -1.48], [0.52, 0.98, -1.16]], 0.028, 12, colOrange, { groundY: 0.9 });
    mbSteel.addBox(0.76, 0.92, 0, 0.32, 0.04, 1.95, colSteel, { groundY: 0.9 });

    // 4 Deep stainless steel steam-table pots (Salsa de Jitomate, Salsa de Chile de Árbol, Carnitas, Frijoles) + ladles!
    const pots = [
      [-0.22, -0.72, 0.24, colSalsaRed],
      [-0.22, -0.18, 0.24, colSalsaPicante],
      [-0.22, 0.36, 0.26, colBirote],
      [0.24, -0.45, 0.20, colOnion],
    ];
    for (const [px, pz, pr, col] of pots) {
      mbSteel.addLathe(px, 1.04, pz, [[pr, 0.0], [pr * 1.04, 0.24], [pr * 1.12, 0.26], [pr * 0.94, 0.26], [pr * 0.94, 0.04]], 28, colSteel, { groundY: 1.04 });
      mbFood.addCylinder(px, 1.22, pz, pr * 0.92, pr * 0.92, 0.03, 24, col, { groundY: 1.1 });
      mbSteel.addTube([[px, 1.22, pz], [px + 0.14, 1.56, pz + 0.06]], 0.012, 10, colSteel, { groundY: 1.2 }); // Ladle handle
    }
    // Woven basket overflowing with golden crusty Guadalajara birote salado loaves + lime bowls + chopping block!
    mbFood.addLathe(0.24, 1.05, 0.45, [[0.24, 0.0], [0.30, 0.16], [0.27, 0.16], [0.22, 0.04]], 24, colBirote, { groundY: 1.05 });
    for (let b = 0; b < 9; b++) {
      const a = (TAU * b) / 9;
      mbFood.addSphere(0.24 + 0.12 * Math.cos(a), 1.24 + (b % 2) * 0.05, 0.45 + 0.12 * Math.sin(a), 0.14, 0.065, 0.075, 10, 14, shadeColor(colBirote, 0.92 + (b % 3) * 0.05), { groundY: 1.1 });
    }
    for (let l = 0; l < 12; l++) {
      const a = (TAU * l) / 12;
      mbFood.addSphere(0.24 + 0.08 * Math.cos(a), 1.12 + (l % 2) * 0.04, 0.92 + 0.08 * Math.sin(a), 0.036, 0.032, 0.036, 8, 10, colLime, { groundY: 1.05 });
    }

    // Iconic 16-rib scalloped orange-and-ivory Guadalajara street umbrella soaring to Y = 2.65 m!
    mbSteel.addCylinder(0, 1.04, 0, 0.036, 0.032, 1.62, 18, colDark, { groundY: 1.04 });
    const ribs = 16, rU = 1.68, topY = 2.66, eaveY = 2.18;
    for (let k = 0; k < ribs; k++) {
      const a0 = (TAU * k) / ribs, a1 = (TAU * (k + 1)) / ribs;
      const c = k % 2 === 0 ? colOrange : colCream;
      const m0 = [0.85 * Math.cos(a0), 2.48, 0.85 * Math.sin(a0)], m1 = [0.85 * Math.cos(a1), 2.48, 0.85 * Math.sin(a1)];
      const e0 = [rU * Math.cos(a0), eaveY, rU * Math.sin(a0)], e1 = [rU * Math.cos(a1), eaveY, rU * Math.sin(a1)];
      mbUmb.addFlatQuad([0, topY, 0], m0, m1, m1, c, { groundY: 2.0 });
      mbUmb.addFlatQuad(m0, e0, e1, m1, c, { groundY: 2.0 });
      mbUmb.addFlatQuad(e0, [e0[0], eaveY - 0.18, e0[2]], [e1[0], eaveY - 0.18, e1[2]], e1, shadeColor(c, 0.92), { groundY: 2.0 });
      mbSteel.addTube([[0, 2.58, 0], [rU * 0.95 * Math.cos(a0), eaveY + 0.02, rU * 0.95 * Math.sin(a0)]], 0.012, 8, colDark, { groundY: 2.0 });
    }
    childNodes.push(scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // 2. cabin_interior_seats (2 Stacked street-side orange plastic eating stools & prep shelf!)
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbSeat = grp.addPrimitive(matUmbrella, "street_plastic_stools");
    for (const [sx, sz] of [[1.15, -0.55], [1.15, 0.55]]) {
      mbSeat.addCylinder(sx, 0.44, sz, 0.18, 0.18, 0.04, 20, colOrange, { groundY: 0.4 });
      for (let l = 0; l < 4; l++) {
        const a = (TAU * l) / 4 + Math.PI / 4;
        mbSeat.addTube([[sx + 0.13 * Math.cos(a), 0.44, sz + 0.13 * Math.sin(a)], [sx + 0.19 * Math.cos(a), 0.01, sz + 0.19 * Math.sin(a)]], 0.020, 8, colOrange, { groundY: 0.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // 3. glass_windshield_tinted (Curved stainless-framed glass sneeze guard showcase!)
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matGlass, "sneeze_guard_glass");
    const mbFrame = grp.addPrimitive(matSteel, "sneeze_guard_frames");
    for (const pz of [-1.05, 1.05]) mbFrame.addCylinder(0.56, 1.04, pz, 0.020, 0.020, 0.56, 12, colSteel, { groundY: 1.04 });
    mbGlass.addFlatQuad([0.56, 1.05, -1.04], [0.56, 1.05, 1.04], [0.46, 1.60, 1.04], [0.46, 1.60, -1.04], [0.90, 0.92, 0.88, 0.46], { groundY: 1.05 });
    mbGlass.addFlatQuad([0.46, 1.60, -1.04], [0.46, 1.60, 1.04], [0.02, 1.60, 1.04], [0.02, 1.60, -1.04], [0.90, 0.92, 0.88, 0.46], { groundY: 1.5 });
    childNodes.push(scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  // 4-7. Four individually named cart wheels resting strictly at Y = 0.000!
  childNodes.push(buildCartWheel(scene, "wheel_fl", -0.62, 0.82, 0.28, matTire, matSteel, colDark, colSteel, colOrange));
  childNodes.push(buildCartWheel(scene, "wheel_fr", 0.62, 0.82, 0.28, matTire, matSteel, colDark, colSteel, colOrange));
  childNodes.push(buildCartWheel(scene, "wheel_rl", -0.62, -0.82, 0.28, matTire, matSteel, colDark, colSteel, colOrange));
  childNodes.push(buildCartWheel(scene, "wheel_rr", 0.62, -0.82, 0.28, matTire, matSteel, colDark, colSteel, colOrange));

  // 8. lights_head_tail (Warm evening street-food hanging umbrella bulbs & illuminated cart sign!)
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbGlow = grp.addPrimitive(matGlow, "cart_warm_bulbs_and_sign");
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8;
      mbGlow.addSphere(1.25 * Math.cos(a), 2.12, 1.25 * Math.sin(a), 0.055, 0.075, 0.055, 10, 14, colAmber, { groundY: 2.0, aoStrength: 0.04 });
    }
    mbGlow.addBox(0.62, 0.72, 0, 0.04, 0.36, 1.65, colOrange, { groundY: 0.5, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  scene.addNode({ name: "V68_Torta_Ahogada_Cart_Root", children: childNodes, isRoot: true, extras: { shardId: "V68", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V68", title: "Guadalajara Torta Ahogada Stainless Cart + Umbrella & Salsa Pots", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "V68_torta_ahogada_street_cart_pro.glb", builderScript: "build_V68.mjs",
    lat: 20.67672, lon: -103.3475, catedralOffsetM: [0.0, 0.0, 0.0], yawDeg: 0.0,
    dimensionsM: { widthX: 3.4, heightY: 2.7, depthZ: 3.4 }, uiAccentHex: "#FF6B00",
    parts: ["chassis_body_curved", "cabin_interior_seats", "glass_windshield_tinted", "wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr", "lights_head_tail"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V68_torta_ahogada_street_cart_pro.glb:", JSON.stringify(stats));
}

buildTortaAhogadaCart();
