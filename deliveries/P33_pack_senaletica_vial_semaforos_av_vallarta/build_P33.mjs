#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P33 — Pack Puentes Señalética Vial y Semáforos Av. Vallarta
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P33_pack_senaletica_vial_semaforos_av_vallarta.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildSenaleticaVallarta() {
  const scene = new GltfSceneBuilder("P33_Pack_Senaletica_Vial_Semaforos_Av_Vallarta");

  const matConcrete = scene.addMaterial("Islas_Concreto_016m_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matSteel = scene.addMaterial("Acero_Galvanizado_Porticos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.34,
  });
  const matEmeraldSign = scene.addMaterial("Senaletica_Esmeralda_Zapopan", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.36,
  });
  const matYellowSignal = scene.addMaterial("Carcasa_Semaforo_Ambar", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.34,
  });
  const matGlowAmber = scene.addMaterial("LED_Ambar_Semaforo_V", {
    baseColorFactor: [1, 0.90, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.60, 0.14],
  });
  const matGlowRed = scene.addMaterial("LED_Rojo_Semaforo_V", {
    baseColorFactor: [0.98, 0.22, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.94, 0.14, 0.08],
  });
  const matGlowGreen = scene.addMaterial("LED_Verde_Semaforo_V", {
    baseColorFactor: [0.22, 0.86, 0.44, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.16, 0.80, 0.34],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colDarkSteel = hexToLinear("#42403D");
  const colGalv = hexToLinear("#CFC9BF");
  const colEmerald = hexToLinear("#2D6A4F");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colIvory = hexToLinear("#E8E3DA");
  const colRed = hexToLinear("#D63B27");

  const childNodes = [];
  // Dimensions: widthX = 26 m (-13..+13), heightY = 8.2 m, depthZ = 16 m (-8..+8)

  // -------------------------------------------------------------------------
  // 1. Grounded_Concrete_Islands_016m (Twin 0.16 m mounting sidewalk islands!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Grounded_Concrete_Islands_016m");
    const mbConc = grp.addPrimitive(matConcrete, "concrete_mounting_islands");
    const mbSteel = grp.addPrimitive(matSteel, "anchor_bolt_flanges");

    // West (-11.2 m) & East (+11.2 m) grounded 0.16 m raised concrete arterial sidewalk islands + center refuge island
    for (const sx of [-11.0, 11.0]) {
      mbConc.addBox(sx, 0.08, 0, 3.6, 0.16, 15.6, colIvory, { groundY: 0.0, aoStrength: 0.26 });
      mbConc.addBox(sx - (sx > 0 ? 1.75 : -1.75), 0.085, 0, 0.24, 0.17, 15.6, colGalv, { groundY: 0.0 });
      // Concrete crash-barrier footing plinths under gantry legs
      for (const gz of [-4.2, 4.2]) {
        mbConc.addBox(sx, 0.42, gz, 1.35, 0.56, 1.85, colGalv, { groundY: 0.16 });
        for (const [bx, bz] of [[-0.45, -0.55], [0.45, -0.55], [0.45, 0.55], [-0.45, 0.55]]) {
          mbSteel.addCylinder(sx + bx, 0.70, gz + bz, 0.032, 0.032, 0.12, 10, colDarkSteel, { groundY: 0.7 });
        }
      }
    }
    // Central pedestrian arterial refuge island at X = 0, Z = +5.5 m (0.16 m high!)
    mbConc.addBox(0, 0.08, 5.2, 2.8, 0.16, 5.4, colIvory, { groundY: 0.0 });
    mbConc.addCylinder(0, 0.0, 2.5, 1.4, 1.35, 0.16, 20, colIvory, { groundY: 0.0 });
    mbConc.addCylinder(0, 0.0, 7.9, 1.4, 1.35, 0.16, 20, colIvory, { groundY: 0.0 });

    childNodes.push(scene.addNode({ name: "Grounded_Concrete_Islands_016m", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Overhead_Steel_Sign_Gantries (22 m tubular box-truss highway gantry!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Overhead_Steel_Sign_Gantries");
    const mbSteel = grp.addPrimitive(matSteel, "tubular_box_truss_gantry");

    // Full-span tubular galvanized steel highway sign gantry spanning 22 m across Av. Vallarta at Z = -4.2 m + rear catwalk!
    const gz = -4.2;
    for (const sx of [-11.0, 11.0]) {
      for (const dz of [-0.55, 0.55]) {
        mbSteel.addCylinder(sx, 0.70, gz + dz, 0.18, 0.16, 7.35, 24, colGalv, { groundY: 0.7 });
      }
      for (let h = 0; h < 12; h++) {
        const y0 = 1.0 + h * 0.58, y1 = y0 + 0.58;
        mbSteel.addTube([[sx, y0, gz - 0.55], [sx, y0, gz + 0.55]], 0.055, 12, colGalv, { groundY: 1.0 });
        mbSteel.addTube([[sx, y0, gz - 0.55], [sx, y1, gz + 0.55]], 0.048, 12, colDarkSteel, { groundY: 1.0 });
        mbSteel.addTube([[sx, y0, gz + 0.55], [sx, y1, gz - 0.55]], 0.042, 10, colDarkSteel, { groundY: 1.0 });
      }
      // Bolted flange splice collars along gantry legs
      for (const fy of [1.8, 3.8, 5.8]) {
        for (const dz of [-0.55, 0.55]) mbSteel.addRing(sx, fy, gz + dz, 0.17, 0.24, 0.08, 18, colDarkSteel, { groundY: fy });
      }
    }
    const chords = [[6.25, gz - 0.55], [6.25, gz + 0.55], [7.75, gz - 0.55], [7.75, gz + 0.55]];
    for (const [cy, cz] of chords) {
      mbSteel.addTube([[-11.2, cy, cz], [11.2, cy, cz]], 0.11, 18, colGalv, { groundY: 6.0 });
    }
    const bays = 26;
    for (let i = 0; i <= bays; i++) {
      const x = -11.0 + (22.0 * i) / bays;
      mbSteel.addTube([[x, 6.25, gz - 0.55], [x, 7.75, gz - 0.55], [x, 7.75, gz + 0.55], [x, 6.25, gz + 0.55], [x, 6.25, gz - 0.55]], 0.048, 12, colGalv, {
        groundY: 6.0,
      });
      if (i < bays) {
        const xN = -11.0 + (22.0 * (i + 1)) / bays;
        const flip = i % 2 === 0;
        mbSteel.addTube([[x, flip ? 6.25 : 7.75, gz + 0.55], [xN, flip ? 7.75 : 6.25, gz + 0.55]], 0.045, 12, colDarkSteel, { groundY: 6.0 });
        mbSteel.addTube([[x, flip ? 6.25 : 7.75, gz - 0.55], [xN, flip ? 7.75 : 6.25, gz - 0.55]], 0.045, 12, colDarkSteel, { groundY: 6.0 });
        mbSteel.addTube([[x, 7.75, flip ? gz - 0.55 : gz + 0.55], [xN, 7.75, flip ? gz + 0.55 : gz - 0.55]], 0.040, 10, colGalv, { groundY: 7.0 });
        mbSteel.addTube([[x, 6.25, flip ? gz - 0.55 : gz + 0.55], [xN, 6.25, flip ? gz + 0.55 : gz - 0.55]], 0.040, 10, colGalv, { groundY: 6.0 });
      }
    }
    // Service catwalk grating & handrail running along front lower gantry beam (Y = 5.9..7.0 m)
    for (let x = -10.4; x <= 10.4; x += 0.45) {
      mbSteel.addBox(x, 5.95, gz + 0.95, 0.14, 0.04, 0.72, colDarkSteel, { groundY: 5.8 });
    }
    mbSteel.addTube([[-10.6, 6.95, gz + 1.28], [10.6, 6.95, gz + 1.28]], 0.032, 10, colGalv, { groundY: 6.0 });

    childNodes.push(scene.addNode({ name: "Overhead_Steel_Sign_Gantries", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Emerald_Direction_Sign_Panels (3 Large Zapopan emerald overhead signs!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Emerald_Direction_Sign_Panels");
    const mbSign = grp.addPrimitive(matEmeraldSign, "emerald_highway_sign_panels");
    const mbBorder = grp.addPrimitive(matConcrete, "reflective_white_arrows_borders");
    const mbGlow = grp.addPrimitive(matGlowAmber, "sign_catwalk_uplights");

    const gz = -3.45;
    // 3 Wide overhead Zapopan arterial direction sign panels ("PERIFÉRICO / GALERÍAS", "AV. VALLARTA / MINERVA", "AV. PATRIA / ANDARES")
    for (const [sx, sw] of [[-6.8, 5.8], [0.0, 6.4], [6.8, 5.8]]) {
      mbSign.addBox(sx, 7.0, gz, sw, 2.05, 0.14, colEmerald, { groundY: 6.0 });
      // Crisp white reflective perimeter border & stylized route shield + downward lane arrows!
      mbBorder.addBox(sx, 7.92, gz + 0.08, sw - 0.2, 0.09, 0.03, colIvory, { groundY: 6.0 });
      mbBorder.addBox(sx, 6.08, gz + 0.08, sw - 0.2, 0.09, 0.03, colIvory, { groundY: 6.0 });
      mbBorder.addBox(sx, 7.45, gz + 0.08, sw * 0.72, 0.24, 0.03, colIvory, { groundY: 6.0 });
      mbBorder.addBox(sx, 7.00, gz + 0.08, sw * 0.56, 0.20, 0.03, colIvory, { groundY: 6.0 });
      // Downward white lane arrows
      for (const ax of [-1.4, 1.4]) {
        mbBorder.addBox(sx + ax, 6.48, gz + 0.08, 0.18, 0.42, 0.03, colAmber, { groundY: 6.0 });
      }
      // Overhead sign illumination floodlight arm
      mbGlow.addBox(sx, 5.82, gz + 0.85, 0.85, 0.12, 0.24, colAmber, { groundY: 5.5, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Emerald_Direction_Sign_Panels", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Cantilevered_Traffic_Signal_Masts (Twin arterial cantilever signal arms!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cantilevered_Traffic_Signal_Masts");
    const mbSteel = grp.addPrimitive(matSteel, "cantilever_signal_masts");
    const mbYellow = grp.addPrimitive(matYellowSignal, "signal_heads_and_visors");
    const mbRed = grp.addPrimitive(matGlowRed, "red_signal_lenses");
    const mbAmber = grp.addPrimitive(matGlowAmber, "amber_signal_lenses");
    const mbGreen = grp.addPrimitive(matGlowGreen, "green_signal_lenses");

    const add3AspectHead = (hx, hy, hz, active) => {
      mbSteel.addBox(hx, hy, hz - 0.12, 0.58, 1.28, 0.04, colDarkSteel, { groundY: 3.0 });
      mbYellow.addBox(hx, hy, hz, 0.38, 1.08, 0.26, colAmber, { groundY: 3.0 });
      const ys = [hy + 0.34, hy, hy - 0.34];
      const mats = [mbRed, mbAmber, mbGreen];
      const cols = [colRed, colAmber, colEmerald];
      for (let i = 0; i < 3; i++) {
        const ly = ys[i];
        // Sculpted curved half-cylinder sun visor hood projecting forward (+Z)
        for (let s = 0; s < 10; s++) {
          const a0 = (Math.PI * s) / 10, a1 = (Math.PI * (s + 1)) / 10;
          mbSteel.addFlatQuad(
            [hx + 0.13 * Math.cos(a0), ly + 0.13 * Math.sin(a0), hz + 0.13],
            [hx + 0.13 * Math.cos(a1), ly + 0.13 * Math.sin(a1), hz + 0.13],
            [hx + 0.13 * Math.cos(a1), ly + 0.13 * Math.sin(a1), hz + 0.38],
            [hx + 0.13 * Math.cos(a0), ly + 0.13 * Math.sin(a0), hz + 0.38],
            colDarkSteel,
            { groundY: 3.0 }
          );
        }
        mats[i].addSphere(hx, ly, hz + 0.13, 0.11, 0.11, 0.05, 8, 12, i === active ? cols[i] : shadeColor(cols[i], 0.25), {
          groundY: 3.0,
          aoStrength: 0.04,
        });
      }
    };

    // Twin tapered arterial cantilever signal masts at Z = +4.2 m (West X = -11 & East X = +11) reaching 7.5 m inward!
    for (const [mx, dir] of [[-11.0, 1], [11.0, -1]]) {
      mbSteel.addCylinder(mx, 0.70, 4.2, 0.19, 0.11, 6.2, 16, colGalv, { groundY: 0.7 });
      mbSteel.addTube([[mx, 6.2, 4.2], [mx + dir * 7.8, 6.6, 4.2]], 0.10, 12, colGalv, { groundY: 6.0 });
      mbSteel.addTube([[mx, 5.2, 4.2], [mx + dir * 5.6, 6.45, 4.2]], 0.055, 10, colGalv, { groundY: 5.0 });
      // 3 Overhead 3-aspect traffic signal heads + 1 lower mast-mounted head per mast (8 signal heads total!)
      add3AspectHead(mx + dir * 2.8, 5.75, 4.2, 2);
      add3AspectHead(mx + dir * 5.4, 5.88, 4.2, 2);
      add3AspectHead(mx + dir * 7.5, 5.98, 4.2, 1);
      add3AspectHead(mx + dir * 0.42, 3.65, 4.2, 0);
    }

    childNodes.push(scene.addNode({ name: "Cantilevered_Traffic_Signal_Masts", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Pedestrian_Countdown_Signals (4 Accessible pedestrian crossing posts!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Pedestrian_Countdown_Signals");
    const mbSteel = grp.addPrimitive(matSteel, "pedestrian_signal_posts");
    const mbAmber = grp.addPrimitive(matGlowAmber, "pedestrian_countdown_digits");
    const mbGreen = grp.addPrimitive(matGlowGreen, "pedestrian_walk_icons");

    for (const [px, pz] of [[-10.2, 6.8], [10.2, 6.8], [0.0, 3.2], [0.0, 7.2]]) {
      mbSteel.addCylinder(px, 0.16, pz, 0.085, 0.075, 3.15, 20, colDarkSteel, { groundY: 0.16 });
      mbSteel.addRing(px, 0.18, pz, 0.09, 0.16, 0.06, 18, colGalv, { groundY: 0.16 });
      mbSteel.addBox(px, 1.15, pz + 0.12, 0.16, 0.30, 0.10, colAmber, { groundY: 1.0 });
      mbSteel.addSphere(px, 1.15, pz + 0.18, 0.04, 0.04, 0.03, 10, 12, colOrange, { groundY: 1.0 });
      mbSteel.addBox(px, 2.45, pz + 0.16, 0.38, 0.68, 0.24, colDarkSteel, { groundY: 2.0 });
      mbAmber.addBox(px, 2.60, pz + 0.29, 0.24, 0.24, 0.02, colOrange, { groundY: 2.0, aoStrength: 0.04 });
      mbGreen.addBox(px, 2.30, pz + 0.29, 0.24, 0.24, 0.02, colEmerald, { groundY: 2.0, aoStrength: 0.04 });
      // Side protective tubular steel bollards flanking each pedestrian crossing post
      for (const dx of [-0.55, 0.55]) {
        mbSteel.addCylinder(px + dx, 0.16, pz, 0.08, 0.075, 0.92, 16, colDarkSteel, { groundY: 0.16 });
        mbAmber.addCylinder(px + dx, 0.88, pz, 0.082, 0.082, 0.12, 16, colAmber, { groundY: 0.5, aoStrength: 0.04 });
      }
    }

    childNodes.push(scene.addNode({ name: "Pedestrian_Countdown_Signals", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Galvanized_Sidewalk_Guardrails (Modular galvanized pedestrian barriers!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Galvanized_Sidewalk_Guardrails");
    const mbSteel = grp.addPrimitive(matSteel, "galvanized_pedestrian_guardrails");
    const mbAccent = grp.addPrimitive(matYellowSignal, "guardrail_reflective_bands");

    for (const sx of [-9.4, 9.4, -12.6, 12.6]) {
      for (const ry of [0.56, 1.08]) {
        mbSteel.addTube([[sx, ry, -7.2], [sx, ry, 7.2]], 0.036, 14, colGalv, { groundY: 0.16 });
      }
      for (let z = -7.2; z <= 7.25; z += 1.2) {
        mbSteel.addCylinder(sx, 0.16, z, 0.032, 0.032, 0.96, 14, colGalv, { groundY: 0.16 });
        mbAccent.addCylinder(sx, 0.86, z, 0.035, 0.035, 0.12, 14, colOrange, { groundY: 0.5 });
      }
      for (let z = -6.9; z <= 6.95; z += 0.24) {
        mbSteel.addCylinder(sx, 0.56, z, 0.014, 0.014, 0.52, 10, colDarkSteel, { groundY: 0.5 });
      }
    }

    childNodes.push(scene.addNode({ name: "Galvanized_Sidewalk_Guardrails", mesh: grp.index }));
  }

  scene.addNode({
    name: "SenaleticaVallarta_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P33",
      packType: "Av. Vallarta Overhead Sign Gantry & Arterial Traffic Signal Kit",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P33",
    title: "Pack Puentes Senaletica Vial y Semaforos Av. Vallarta",
    category: "props",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "P33_pack_senaletica_vial_semaforos_av_vallarta.glb",
    builderScript: "build_P33.mjs",
    lat: 20.67845,
    lon: -103.42815,
    catedralOffsetM: [-8384.8, 0.0, -191.5],
    yawDeg: 92.0,
    dimensionsM: { widthX: 26.0, heightY: 8.2, depthZ: 16.0 },
    uiAccentHex: "#FF6B00",
    parts: [
      "SenaleticaVallarta_Root",
      "Grounded_Concrete_Islands_016m",
      "Overhead_Steel_Sign_Gantries",
      "Emerald_Direction_Sign_Panels",
      "Cantilevered_Traffic_Signal_Masts",
      "Pedestrian_Countdown_Signals",
      "Galvanized_Sidewalk_Guardrails",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P33_pack_senaletica_vial_semaforos_av_vallarta.glb:", JSON.stringify(stats));
}

buildSenaleticaVallarta();
