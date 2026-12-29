#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P34 — Pack Accesos de Estacionamiento Plumas y Casetas Plaza Comercial
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P34_pack_accesos_estacionamiento_plumas_casetas.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildAccesoEstacionamiento() {
  const scene = new GltfSceneBuilder("P34_Pack_Accesos_Estacionamiento_Plumas_Casetas");

  const matConc = scene.addMaterial("Islas_Concreto_016m_P34", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.86 });
  const matSteel = scene.addMaterial("Acero_Casetas_Plumas_P34", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.80, roughnessFactor: 0.30 });
  const matGlass = scene.addMaterial("Cristal_Casetas_P34", { baseColorFactor: [0.28, 0.28, 0.26, 1], metallicFactor: 0.22, roughnessFactor: 0.08, doubleSided: true });
  const matAccent = scene.addMaterial("Plumas_Naranja_Ambar_P34", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.16, roughnessFactor: 0.34 });
  const matGlow = scene.addMaterial("Totems_Estacionamiento_LED", { baseColorFactor: [1, 0.88, 0.54, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.98, 0.56, 0.12] });

  const colLight = hexToLinear("#E6DFD4");
  const colDark = hexToLinear("#474440");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colSand = hexToLinear("#C8B8A2");
  const colJade = hexToLinear("#2D6A4F");

  const childNodes = [];
  // Dimensions: 24 x 18 m (-12..+12 X, -9..+9 Z), heightY ~5.1 m — 4-lane commercial mall parking gateway!

  // 1. Concrete_Splitter_Islands_016m (5 Beveled 0.16 m splitter islands framing 4 entry/exit lanes!)
  {
    const grp = scene.createMeshGroup("Concrete_Splitter_Islands_016m");
    const mbConc = grp.addPrimitive(matConc, "splitter_islands_016m");
    const mbDark = grp.addPrimitive(matSteel, "asphalt_apron_bed");

    mbDark.addBox(0, 0.02, 0, 24.0, 0.04, 18.0, colDark, { groundY: 0.0 });
    for (const ix of [-10.0, -5.0, 0.0, 5.0, 10.0]) {
      mbConc.addBox(ix, 0.08, 0, 1.85, 0.16, 13.5, colLight, { groundY: 0.0 });
      for (const nz of [-6.75, 6.75]) mbConc.addCylinder(ix, 0.0, nz, 0.92, 0.88, 0.16, 24, colSand, { groundY: 0.0 });
    }
    childNodes.push(scene.addNode({ name: "Concrete_Splitter_Islands_016m", mesh: grp.index }));
  }

  // 2. Cantilevered_Ticket_Booths (3 Glass-and-steel attendant booths + 4 automated ticket dispensers!)
  {
    const grp = scene.createMeshGroup("Cantilevered_Ticket_Booths");
    const mbSteel = grp.addPrimitive(matSteel, "ticket_booth_frames_canopies");
    const mbGlass = grp.addPrimitive(matGlass, "ticket_booth_glazing");
    const mbAccent = grp.addPrimitive(matAccent, "automated_ticket_dispensers");

    for (const bx of [-5.0, 0.0, 5.0]) {
      // Attendant booth lower steel body, panoramic glazed upper cabin & cantilevered overhang roof!
      mbSteel.addBox(bx, 0.68, -1.5, 1.45, 1.05, 2.85, colDark, { groundY: 0.16 });
      mbGlass.addBox(bx, 1.85, -1.5, 1.40, 1.28, 2.75, colLight, { groundY: 1.2 });
      mbSteel.addBox(bx, 2.65, -1.5, 2.45, 0.24, 4.25, colOrange, { groundY: 2.5 });
      mbSteel.addBox(bx, 2.95, -1.5, 1.05, 0.36, 0.85, colLight, { groundY: 2.8 }); // Mini rooftop booth AC
    }
    // 4 Automated kiosk ticket dispensers & RFID card scanners on islands
    for (const dx of [-10.0, -5.0, 0.0, 5.0]) {
      mbAccent.addBox(dx, 0.85, 2.8, 0.56, 1.38, 0.48, colOrange, { groundY: 0.16 });
      mbSteel.addBox(dx + 0.30, 1.15, 2.8, 0.06, 0.42, 0.34, colDark, { groundY: 0.8 });
    }
    childNodes.push(scene.addNode({ name: "Cantilevered_Ticket_Booths", mesh: grp.index }));
  }

  // 3. Automatic_Barrier_Arms_Plumas (8 Striped automatic access barrier plumas + motor cabinets!)
  {
    const grp = scene.createMeshGroup("Automatic_Barrier_Arms_Plumas");
    const mbSteel = grp.addPrimitive(matSteel, "pluma_motor_cabinets");
    const mbAccent = grp.addPrimitive(matAccent, "striped_pluma_barrier_arms");
    const mbGlow = grp.addPrimitive(matGlow, "pluma_status_leds");

    for (const [px, pz, raised] of [[-10.0, 0.8, false], [-5.0, 0.8, true], [0.0, 0.8, false], [5.0, 0.8, false], [-10.0, -4.2, false], [-5.0, -4.2, false], [0.0, -4.2, true], [5.0, -4.2, false]]) {
      mbSteel.addBox(px, 0.68, pz, 0.42, 1.05, 0.42, colOrange, { groundY: 0.16 });
      mbGlow.addCylinder(px, 1.22, pz, 0.10, 0.10, 0.08, 16, raised ? colJade : colAmber, { groundY: 1.2, aoStrength: 0.04 });
      // 10 Striped alternating orange & ivory barrier arm segments spanning 3.4 m across the lane!
      for (let s = 0; s < 10; s++) {
        const u = (s + 0.5) / 10;
        const ax = px + 0.25 + (raised ? u * 0.75 : u * 3.4);
        const ay = 1.02 + (raised ? u * 3.2 : 0.0);
        mbAccent.addBox(ax, ay, pz, raised ? 0.09 : 0.34, raised ? 0.34 : 0.09, 0.06, s % 2 === 0 ? colOrange : colLight, { groundY: 1.0 });
      }
    }
    childNodes.push(scene.addNode({ name: "Automatic_Barrier_Arms_Plumas", mesh: grp.index }));
  }

  // 4. Illuminated_Parking_Totems (4 Glowing "ESTACIONAMIENTO / LIBRE" LED totems!)
  {
    const grp = scene.createMeshGroup("Illuminated_Parking_Totems");
    const mbSteel = grp.addPrimitive(matSteel, "parking_totem_frames");
    const mbGlow = grp.addPrimitive(matGlow, "totem_led_displays");
    for (const [tx, tz] of [[-10.0, 6.2], [0.0, 6.2], [10.0, 6.2], [10.0, -6.2]]) {
      mbSteel.addBox(tx, 2.25, tz, 1.25, 4.2, 0.38, colDark, { groundY: 0.16 });
      mbGlow.addBox(tx, 3.65, tz, 1.02, 0.92, 0.42, colOrange, { groundY: 3.0, aoStrength: 0.04 });
      mbGlow.addBox(tx, 2.35, tz, 1.02, 0.72, 0.42, colJade, { groundY: 2.0, aoStrength: 0.04 });
      mbGlow.addBox(tx, 1.35, tz, 1.02, 0.62, 0.42, colAmber, { groundY: 1.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Illuminated_Parking_Totems", mesh: grp.index }));
  }

  // 5. Overhead_Clearance_Gantry_Bars (Twin 22 m overhead steel clearance gantries + hanging height bars!)
  {
    const grp = scene.createMeshGroup("Overhead_Clearance_Gantry_Bars");
    const mbSteel = grp.addPrimitive(matSteel, "clearance_gantry_trusses");
    const mbAccent = grp.addPrimitive(matAccent, "hanging_clearance_bars");

    for (const gz of [-6.0, 5.2]) {
      for (const sx of [-10.0, 10.0]) mbSteel.addCylinder(sx, 0.16, gz, 0.16, 0.14, 4.95, 20, colDark, { groundY: 0.16 });
      // Twin horizontal tubular box-truss gantry beams + Warren truss diagonals
      mbSteel.addTube([[-10.2, 4.95, gz], [10.2, 4.95, gz]], 0.12, 14, colDark, { groundY: 4.5 });
      mbSteel.addTube([[-10.2, 4.25, gz], [10.2, 4.25, gz]], 0.10, 14, colDark, { groundY: 4.0 });
      for (let i = 0; i < 20; i++) {
        const x0 = -10.0 + i, x1 = x0 + 1.0;
        mbSteel.addTube([[x0, i % 2 === 0 ? 4.25 : 4.95, gz], [x1, i % 2 === 0 ? 4.95 : 4.25, gz]], 0.045, 10, colSand, { groundY: 4.0 });
      }
      // 4 Hanging yellow/black striped "ALTURA MAX 2.40m" clearance bars suspended by steel chains over each lane!
      for (const lx of [-7.5, -2.5, 2.5, 7.5]) {
        for (const dx of [-1.25, 1.25]) mbSteel.addCylinder(lx + dx, 3.05, gz, 0.018, 0.018, 1.20, 10, colLight, { groundY: 3.0 });
        for (let s = 0; s < 8; s++) mbAccent.addBox(lx - 1.22 + s * 0.35, 2.95, gz, 0.32, 0.24, 0.14, s % 2 === 0 ? colAmber : colDark, { groundY: 2.8 });
      }
    }
    childNodes.push(scene.addNode({ name: "Overhead_Clearance_Gantry_Bars", mesh: grp.index }));
  }

  // 6. SpeedHumps_Bollards_WheelStops (40 Yellow/black bollards, modular rubber speed humps & wheel stops!)
  {
    const grp = scene.createMeshGroup("SpeedHumps_Bollards_WheelStops");
    const mbSteel = grp.addPrimitive(matSteel, "protective_island_bollards");
    const mbAccent = grp.addPrimitive(matAccent, "rubber_speed_humps_chevrons");
    const mbConc = grp.addPrimitive(matConc, "precast_wheel_stops");

    // 40 Protective heavy steel bollards guarding all 5 splitter islands + 12 orange traffic safety cones!
    for (const ix of [-10.0, -5.0, 0.0, 5.0, 10.0]) {
      for (const [dx, dz] of [[-0.65, -6.5], [0.65, -6.5], [-0.65, -3.5], [0.65, -3.5], [-0.65, 3.5], [0.65, 3.5], [-0.65, 6.5], [0.65, 6.5]]) {
        mbSteel.addCylinder(ix + dx, 0.16, dz, 0.095, 0.088, 0.96, 26, colAmber, { groundY: 0.16 });
        mbSteel.addSphere(ix + dx, 1.12, dz, 0.09, 0.09, 0.09, 14, 18, colDark, { groundY: 1.0 });
        mbSteel.addRing(ix + dx, 0.78, dz, 0.090, 0.102, 0.12, 24, colDark, { groundY: 0.7 });
      }
      for (const cz of [-5.2, 5.2]) {
        mbAccent.addLathe(ix, 0.16, cz, [[0.18, 0.0], [0.16, 0.06], [0.04, 0.68], [0.02, 0.72]], 22, colOrange, { groundY: 0.16 });
      }
    }
    // 2 Full-width segmented yellow & black rubber speed humps across all 4 entry/exit lanes!
    for (const hz of [-7.8, 7.8]) {
      for (let i = -22; i <= 22; i++) {
        mbAccent.addBox(i * 0.50, 0.075, hz, 0.46, 0.09, 0.58, Math.abs(i) % 2 === 0 ? colAmber : colDark, { groundY: 0.04 });
      }
    }
    // 8 Precast concrete parking wheel-stop bumpers along outer edge
    for (const lx of [-7.5, -2.5, 2.5, 7.5]) {
      for (const wz of [-8.6, 8.6]) mbConc.addBox(lx, 0.10, wz, 2.2, 0.14, 0.24, colLight, { groundY: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "SpeedHumps_Bollards_WheelStops", mesh: grp.index }));
  }

  scene.addNode({ name: "AccesoEstacionamiento_Root", children: childNodes, isRoot: true, extras: { shardId: "P34", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "P34", title: "Pack Accesos de Estacionamiento Plumas y Casetas Plaza Comercial", category: "props", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "P34_pack_accesos_estacionamiento_plumas_casetas.glb", builderScript: "build_P34.mjs",
    lat: 20.67625, lon: -103.43325, catedralOffsetM: [-8915.0, 0.0, 52.0], yawDeg: 0.0,
    dimensionsM: { widthX: 24.0, heightY: 5.2, depthZ: 18.0 }, uiAccentHex: "#FFB74D",
    parts: ["AccesoEstacionamiento_Root", "Concrete_Splitter_Islands_016m", "Cantilevered_Ticket_Booths", "Automatic_Barrier_Arms_Plumas", "Illuminated_Parking_Totems", "Overhead_Clearance_Gantry_Bars", "SpeedHumps_Bollards_WheelStops"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P34_pack_accesos_estacionamiento_plumas_casetas.glb:", JSON.stringify(stats));
}

buildAccesoEstacionamiento();
