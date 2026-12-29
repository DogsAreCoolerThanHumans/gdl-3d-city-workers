#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P08 — Estación MiBici con 12 Bicicletas Urbanas
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Civic mobility fidelity (Guadalajara MiBici Public Bike-Share Station, Av. Chapultepec):
 *   - Modular_Dock_Base_Rail: Grounded 12.5 m chamfered modular dark-steel station base rail
 *     resting strictly at Y = 0.000 m with beveled pedestrian edge ramps & anti-slip tread ribs
 *   - Payment_Kiosk_Totem: Interactive MiBici payment & card-tap totem crowned with a tilted
 *     photovoltaic solar panel cap, warm glowing touchscreen, keypad, & card reader slot
 *   - Locking_Dock_Posts_12x: 12 Angled MiBici locking docking triangles with stainless wheel
 *     slots, orange branding shields, & glowing amber/jade dock availability status LEDs
 *   - Urban_Orange_Bikes_Cluster: 8 Parked iconic orange step-through MiBici Guadalajara urban
 *     bicycles with spoked tires, curved mudguards, chain guards, front baskets, bells & headlights
 *   - Station_Route_Sign: Tall double-sided MiBici station map & ciclovía wayfinding monolith
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P08_estacion_mibici_ciclovia_pack.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildEstacionMiBici() {
  const scene = new GltfSceneBuilder("P08_Estacion_MiBici_Ciclovia_Pack");

  const matDarkSteel = scene.addMaterial("Acero_Estacion_MiBici", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.40,
  });
  const matOrangeBike = scene.addMaterial("Pintura_Naranja_MiBici", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.30,
  });
  const matStainless = scene.addMaterial("Aluminio_Rayos_MiBici", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
  });
  const matJade = scene.addMaterial("Senaletica_Verde_MiBici", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.48,
  });
  const matGlow = scene.addMaterial("Pantallas_LED_MiBici", {
    baseColorFactor: [1, 0.90, 0.62, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.62, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colMiBiciRedOrange = hexToLinear("#D9521E");
  const colDark = hexToLinear("#2E2C2A");
  const colJade = hexToLinear("#2D6A4F");
  const colIvory = hexToLinear("#E8E2D6");
  const colGold = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");

  const childNodes = [];
  // 12 dock positions arrayed along X from -4.40 to +5.50 m (spacing 0.90 m), kiosk at X = -5.55 m
  const dockXs = [];
  for (let i = 0; i < 12; i++) {
    dockXs.push(-4.35 + i * 0.88);
  }

  // -------------------------------------------------------------------------
  // 1. Modular_Dock_Base_Rail (12.4 m modular steel station base, Y = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Modular_Dock_Base_Rail");
    const mbSteel = grp.addPrimitive(matDarkSteel, "station_modular_rail");
    const mbAccent = grp.addPrimitive(matJade, "station_edge_tactile_trim");

    // Heavy modular base platform rail resting strictly at Y = 0.000 m
    mbSteel.addBox(0.0, 0.035, -0.58, 12.4, 0.07, 0.62, colDark, { groundY: 0.0, aoStrength: 0.30 });
    // Beveled front & back pedestrian wheel ramps + central cable conduit cover
    mbSteel.addBox(0.0, 0.018, -0.22, 12.4, 0.036, 0.14, shadeColor(colDark, 1.15), { groundY: 0.0 });
    mbSteel.addBox(0.0, 0.018, -0.94, 12.4, 0.036, 0.14, shadeColor(colDark, 1.15), { groundY: 0.0 });
    // High-visibility MiBici orange & jade guide markers between dock bays
    for (let i = 0; i < 12; i++) {
      mbAccent.addBox(dockXs[i], 0.074, -0.58, 0.42, 0.012, 0.46, i % 2 === 0 ? colJade : colGold, { groundY: 0.07 });
    }
    // Concrete sidewalk pad beneath bicycle parking strip so bikes rest flush at Y = 0.04 m
    mbSteel.addBox(0.0, 0.02, 0.45, 12.4, 0.04, 1.50, shadeColor(colIvory, 0.85), { groundY: 0.0, aoStrength: 0.22 });

    childNodes.push(scene.addNode({ name: "Modular_Dock_Base_Rail", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Payment_Kiosk_Totem (Interactive MiBici kiosk + solar panel crown)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Payment_Kiosk_Totem");
    const mbDark = grp.addPrimitive(matDarkSteel, "kiosk_cabinet_and_solar");
    const mbOrange = grp.addPrimitive(matOrangeBike, "kiosk_branding_facade");
    const mbGlow = grp.addPrimitive(matGlow, "kiosk_touchscreen_display");

    const kx = -5.55, kz = -0.58;
    // Main armored stainless/anthracite MiBici payment kiosk body
    mbDark.addBox(kx, 0.92, kz, 0.56, 1.70, 0.42, colDark, { groundY: 0.07, aoStrength: 0.28 });
    mbOrange.addBox(kx, 1.54, kz + 0.22, 0.50, 0.36, 0.03, colOrange, { groundY: 0.07 });
    // Illuminated warm touchscreen interface + stainless numeric keypad + RFID card tap pad
    mbGlow.addBox(kx, 1.18, kz + 0.22, 0.38, 0.32, 0.025, colGold, { groundY: 1.0, aoStrength: 0.04 });
    mbDark.addBox(kx, 0.88, kz + 0.23, 0.34, 0.18, 0.04, colIvory, { groundY: 0.8 });
    mbOrange.addBox(kx, 0.66, kz + 0.22, 0.24, 0.14, 0.03, colJade, { groundY: 0.6 });
    // Overhead photovoltaic solar panel cap mounted on tubular mast (Y = 1.77 -> 2.22 m)
    mbDark.addCylinder(kx, 1.77, kz, 0.05, 0.05, 0.36, 10, colDark, { groundY: 1.7 });
    mbDark.addBox(kx, 2.16, kz + 0.04, 0.78, 0.06, 0.62, colDark, { groundY: 2.0 });
    mbOrange.addBox(kx, 2.20, kz + 0.04, 0.72, 0.02, 0.54, shadeColor(colGold, 0.45), { groundY: 2.0 });

    childNodes.push(scene.addNode({ name: "Payment_Kiosk_Totem", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Locking_Dock_Posts_12x (12 angled MiBici smart locking docks + LEDs!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Locking_Dock_Posts_12x");
    const mbSteel = grp.addPrimitive(matDarkSteel, "dock_posts_12x");
    const mbChrome = grp.addPrimitive(matStainless, "dock_wheel_guides_12x");
    const mbOrange = grp.addPrimitive(matOrangeBike, "dock_shields_12x");
    const mbGlow = grp.addPrimitive(matGlow, "dock_status_leds_12x");

    for (let i = 0; i < 12; i++) {
      const dx = dockXs[i];
      const dz = -0.58;
      // Sleek tapered dark-steel locking triangle post
      mbSteel.addBox(dx, 0.42, dz, 0.16, 0.70, 0.22, colDark, { groundY: 0.07, aoStrength: 0.28 });
      mbOrange.addBox(dx, 0.62, dz + 0.12, 0.13, 0.18, 0.03, colMiBiciRedOrange, { groundY: 0.07 });
      // Glowing dock status indicator LED (amber/jade)
      mbGlow.addSphere(dx, 0.74, dz + 0.10, 0.028, 0.028, 0.025, 6, 8, colGold, { groundY: 0.5, aoStrength: 0.04 });
      // Twin stainless front-wheel capture fork guide rails
      for (const side of [-0.055, 0.055]) {
        mbChrome.addBox(dx + side, 0.20, dz + 0.22, 0.022, 0.26, 0.28, colIvory, { groundY: 0.07 });
      }
    }

    childNodes.push(scene.addNode({ name: "Locking_Dock_Posts_12x", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Urban_Orange_Bikes_Cluster (8 parked step-through MiBici Guadalajara bikes!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Urban_Orange_Bikes_Cluster");
    const mbTire = grp.addPrimitive(matDarkSteel, "mibici_tires_saddles_baskets");
    const mbFrame = grp.addPrimitive(matOrangeBike, "mibici_orange_frames");
    const mbAlum = grp.addPrimitive(matStainless, "mibici_spokes_handlebars");
    const mbGlow = grp.addPrimitive(matGlow, "mibici_dynamo_headlights");

    const addUrbanBike = (bx) => {
      const baseY = 0.04;
      const wR = 0.31;
      const zF = -0.32;
      const zR = 0.72;

      // Front & rear spoked commuter wheels resting cleanly on station pad (baseY = 0.04 m)
      for (const wz of [zF, zR]) {
        const pts = [];
        for (let i = 0; i <= 20; i++) {
          const a = (TAU * i) / 20;
          pts.push([bx, baseY + wR + (wR - 0.026) * Math.sin(a), wz + (wR - 0.026) * Math.cos(a)]);
        }
        mbTire.addTube(pts, 0.026, 7, colDark, { groundY: baseY });
        mbAlum.addTube([[bx - 0.035, baseY + wR, wz], [bx + 0.035, baseY + wR, wz]], 0.028, 8, colIvory, { groundY: baseY });
        for (let s = 0; s < 10; s++) {
          const a = (TAU * s) / 10;
          mbAlum.addTube(
            [[bx, baseY + wR, wz], [bx, baseY + wR + (wR - 0.04) * Math.sin(a), wz + (wR - 0.04) * Math.cos(a)]],
            0.007,
            4,
            colIvory,
            { groundY: baseY }
          );
        }
        // Protective commuter mudguard fender over upper arc of wheel
        const fPts = [];
        for (let i = 0; i <= 8; i++) {
          const a = 0.30 + ((Math.PI - 0.60) * i) / 8;
          fPts.push([bx, baseY + wR + (wR + 0.022) * Math.sin(a), wz + (wR + 0.022) * Math.cos(a)]);
        }
        mbFrame.addTube(fPts, 0.018, 5, colDark, { groundY: baseY });
      }

      // Signature MiBici heavy-duty step-through orange aluminum frame, chain guard & rear stays
      mbFrame.addTube([[bx, baseY + wR, zF], [bx, baseY + 0.90, -0.18]], 0.020, 6, colOrange, { groundY: baseY });
      mbFrame.addTube([[bx, baseY + 0.74, -0.22], [bx, baseY + 0.38, 0.28], [bx, baseY + wR, zR]], 0.024, 6, colOrange, { groundY: baseY });
      mbFrame.addTube([[bx, baseY + 0.38, 0.28], [bx, baseY + 0.86, 0.44]], 0.020, 6, colMiBiciRedOrange, { groundY: baseY });
      mbFrame.addTube([[bx, baseY + 0.74, 0.40], [bx, baseY + wR, zR]], 0.016, 5, colOrange, { groundY: baseY });
      // Chain guard & pedals
      mbTire.addBox(bx + 0.035, baseY + 0.34, 0.48, 0.04, 0.14, 0.46, colDark, { groundY: baseY });
      // Swept commuter handlebars, bell, front cargo basket, dynamo headlight & cushioned saddle
      mbAlum.addTube([[bx - 0.28, baseY + 0.92, -0.12], [bx, baseY + 0.94, -0.18], [bx + 0.28, baseY + 0.92, -0.12]], 0.014, 6, colIvory, {
        groundY: baseY,
      });
      mbTire.addBox(bx, baseY + 0.80, -0.36, 0.34, 0.18, 0.26, colDark, { groundY: baseY });
      mbGlow.addSphere(bx, baseY + 0.84, -0.50, 0.028, 0.028, 0.025, 5, 6, colGold, { groundY: baseY, aoStrength: 0.04 });
      mbTire.addBox(bx, baseY + 0.90, 0.46, 0.16, 0.065, 0.26, colDark, { groundY: baseY });
    };

    // Park 8 MiBici urban bikes across the 12 docks (leaving 4 docks realistically open for returns!)
    for (const idx of [0, 1, 2, 4, 5, 7, 9, 10]) {
      addUrbanBike(dockXs[idx]);
    }

    childNodes.push(scene.addNode({ name: "Urban_Orange_Bikes_Cluster", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Station_Route_Sign (Tall MiBici station wayfinding & ciclovía map monolith)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Station_Route_Sign");
    const mbDark = grp.addPrimitive(matDarkSteel, "route_sign_monolith_frame");
    const mbJade = grp.addPrimitive(matJade, "route_sign_map_board");
    const mbOrange = grp.addPrimitive(matOrangeBike, "route_sign_header");

    const sx = 5.95, sz = -0.58;
    mbDark.addBox(sx, 1.12, sz, 0.54, 2.12, 0.16, colDark, { groundY: 0.07, aoStrength: 0.26 });
    mbOrange.addBox(sx, 1.94, sz, 0.48, 0.34, 0.18, colOrange, { groundY: 1.5 });
    mbJade.addBox(sx, 1.24, sz, 0.46, 0.98, 0.18, colIvory, { groundY: 0.6 });
    // Stylized Guadalajara ciclovía map route lines on sign face
    mbJade.addBox(sx, 1.28, sz + 0.095, 0.34, 0.05, 0.015, colJade, { groundY: 1.0 });
    mbOrange.addBox(sx - 0.05, 1.18, sz + 0.095, 0.05, 0.52, 0.015, colMiBiciRedOrange, { groundY: 1.0 });

    childNodes.push(scene.addNode({ name: "Station_Route_Sign", mesh: grp.index }));
  }

  scene.addNode({
    name: "MiBici_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P08",
      system: "MiBici Pública Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P08",
    title: "Estación MiBici con 12 Bicicletas Urbanas",
    category: "prop_pbr",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "P08_estacion_mibici_ciclovia_pack.glb",
    builderScript: "build_P08.mjs",
    lat: 20.6752,
    lon: -103.3685,
    catedralOffsetM: [-2183.3, 0.0, 168.3],
    yawDeg: 0.0,
    dimensionsM: { widthX: 12.6, heightY: 2.25, depthZ: 2.4 },
    uiAccentHex: "#2D6A4F",
    parts: [
      "MiBici_Root",
      "Modular_Dock_Base_Rail",
      "Payment_Kiosk_Totem",
      "Locking_Dock_Posts_12x",
      "Urban_Orange_Bikes_Cluster",
      "Station_Route_Sign",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P08_estacion_mibici_ciclovia_pack.glb:", JSON.stringify(stats));
}

buildEstacionMiBici();
