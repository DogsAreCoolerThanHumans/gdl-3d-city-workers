#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: I38 — Estudio de Grabación Control Room Acústico
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_GLB = path.join(__dirname, "I38_estudio_de_grabacion_control_room_acustico.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

function buildRecordingStudioControlRoom() {
  const scene = new GltfSceneBuilder("I38_Estudio_Grabacion_Control_Room_Acustico");

  const matWood = scene.addMaterial("Difusores_Madera_QRD_I38", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.04, roughnessFactor: 0.56 });
  const matAcoustic = scene.addMaterial("Trampas_Graves_Acusticas_I38", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.90 });
  const matConsole = scene.addMaterial("Consola_Analogica_SSL_I38", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.72, roughnessFactor: 0.28 });
  const matGlass = scene.addMaterial("Ventana_LiveRoom_DobleCristal_I38", { baseColorFactor: [0.86, 0.88, 0.84, 0.36], metallicFactor: 0.20, roughnessFactor: 0.06, alphaMode: "BLEND", doubleSided: true });
  const matGlow = scene.addMaterial("VU_Meters_Y_Coves_Ambar_I38", { baseColorFactor: [1, 0.88, 0.52, 1], metallicFactor: 0.0, roughnessFactor: 0.14, emissiveFactor: [0.98, 0.54, 0.10] });

  const colCream = hexToLinear("#E3D4BE");
  const colOak = hexToLinear("#C48A5A");
  const colWalnut = hexToLinear("#7E3F2B");
  const colDark = hexToLinear("#3B3734");
  const colJade = hexToLinear("#2D6A4F");
  const colGold = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");
  const colAmber = hexToLinear("#FFB74D");
  const colCharcoal = hexToLinear("#242220");

  const childNodes = [];
  // Dimensions: 44 x 14 x 38 m — Flagship acoustic Control Room (South half) + Double-Glazed Live Tracking Room (North half)!

  // 1. Walkable_Floor_Slab_Y0 (Floating decoupled oak studio floor + acoustic Persian tracking rug!)
  {
    const grp = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
    const mbWood = grp.addPrimitive(matWood, "studio_floating_hardwood_floor");
    const mbAc = grp.addPrimitive(matAcoustic, "live_room_tracking_rug");
    mbWood.addBox(0, 0.12, 0, 44.0, 0.24, 38.0, colOak, { groundY: 0.0 });
    mbAc.addBox(0, 0.252, -9.5, 16.0, 0.025, 10.0, colWalnut, { groundY: 0.24 });
    childNodes.push(scene.addNode({ name: "Walkable_Floor_Slab_Y0", mesh: grp.index }));
  }

  // 2. Perimeter_Walls_With_Open_Portals (Angled non-parallel acoustic walls + dense QRD quadratic-residue wood diffusers + bass traps + double-glazed Live Room window!)
  {
    const grp = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
    const mbAc = grp.addPrimitive(matAcoustic, "studio_acoustic_walls_traps");
    const mbWood = grp.addPrimitive(matWood, "studio_qrd_wood_diffusers");
    const mbGlass = grp.addPrimitive(matGlass, "live_room_observation_window");

    for (const sx of [-21.6, 21.6]) {
      mbAc.addBox(sx, 6.8, 0, 0.8, 13.2, 37.6, colDark, { groundY: 0.24 });
      // Dense 3D Quadratic Residue Acoustic Diffuser array lining both side walls!
      for (let z = -15; z <= 15; z += 0.72) {
        const depth = 0.22 + 0.36 * Math.abs(Math.sin(z * 1.7));
        mbWood.addBox(sx - (sx > 0 ? 0.45 + depth * 0.5 : -(0.45 + depth * 0.5)), 3.2, z, depth, 5.2, 0.52, Math.round(z) % 2 === 0 ? colOak : colWalnut, { groundY: 0.5 });
      }
    }
    mbAc.addBox(0, 6.8, -18.6, 43.2, 13.2, 0.8, colDark, { groundY: 0.24 });
    // South entry wall (+18.6 Z) with 7m open acoustic sound-lock portal!
    for (const sx of [-13.0, 13.0]) mbAc.addBox(sx, 6.8, 18.6, 17.2, 13.2, 0.8, colDark, { groundY: 0.24 });
    mbAc.addBox(0, 10.0, 18.6, 9.2, 6.8, 0.8, colDark, { groundY: 6.6 });
    // Iconic Control Room <-> Live Room Partition Wall at Z = -2.0 m with giant tilted double-glass studio window & dual soffit-mounted main monitors!
    mbAc.addBox(-14.5, 3.0, -2.0, 13.6, 5.6, 0.8, colCharcoal, { groundY: 0.24 });
    mbAc.addBox(14.5, 3.0, -2.0, 13.6, 5.6, 0.8, colCharcoal, { groundY: 0.24 });
    mbAc.addBox(0, 0.85, -2.0, 15.6, 1.22, 0.8, colCharcoal, { groundY: 0.24 });
    mbGlass.addBox(0, 2.85, -2.0, 15.2, 2.75, 0.14, [0.86, 0.88, 0.84, 0.34], { groundY: 1.4 });
    mbAc.addBox(0, 5.0, -2.0, 15.6, 1.65, 0.8, colCharcoal, { groundY: 4.2 });
    childNodes.push(scene.addNode({ name: "Perimeter_Walls_With_Open_Portals", mesh: grp.index }));
  }

  // 3. Structural_Columns_And_Arches (Corner cylindrical broadband bass traps + giant soffit-mounted dual-15" main studio monitors!)
  {
    const grp = scene.createMeshGroup("Structural_Columns_And_Arches");
    const mbAc = grp.addPrimitive(matAcoustic, "corner_bass_traps_and_soffits");
    const mbCon = grp.addPrimitive(matConsole, "soffit_main_studio_monitors");

    // 10 Cylindrical acoustic broadband bass traps + high-res studio monitor rings!
    for (const sx of [-20.4, 20.4]) {
      for (const sz of [-17.4, -10.0, -2.8, 7.5, 17.4]) mbAc.addCylinder(sx, 0.24, sz, 0.85, 0.85, 12.6, 36, colCharcoal, { flutes: 12, fluteDepth: 0.05, groundY: 0.24 });
    }
    // Twin soffit-mounted dual-15" studio main monitors flanking the observation window (±9.8 X, Y = 3.2 m, Z = -1.5 m)!
    for (const sx of [-9.8, 9.8]) {
      mbCon.addBox(sx, 3.2, -1.45, 2.2, 1.85, 0.92, colCharcoal, { groundY: 2.2 });
      for (const dx of [-0.52, 0.52]) {
        mbCon.addRing(sx + dx, 2.95, -0.96, 0.32, 0.42, 0.08, 28, colGold, { groundY: 2.5 });
        mbAc.addSphere(sx + dx, 2.95, -0.98, 0.30, 0.30, 0.10, 14, 22, colDark, { groundY: 2.5 });
      }
      mbCon.addBox(sx, 3.65, -0.96, 0.95, 0.42, 0.08, colOak, { groundY: 3.4 }); // Wooden compression horn tweeter!
    }
    childNodes.push(scene.addNode({ name: "Structural_Columns_And_Arches", mesh: grp.index }));
  }

  // 4. Mezzanine_And_Stair_Core (Client VIP listening balcony mezzanine overlooking Control & Live Rooms!)
  {
    const grp = scene.createMeshGroup("Mezzanine_And_Stair_Core");
    const mbWood = grp.addPrimitive(matWood, "client_lounge_mezzanine");
    const mbCon = grp.addPrimitive(matConsole, "mezzanine_rails_stairs");
    for (const sx of [-17.8, 17.8]) {
      mbWood.addBox(sx, 5.8, 0, 7.2, 0.36, 36.4, colWalnut, { groundY: 5.6 });
      const rx = sx > 0 ? 14.3 : -14.3;
      mbCon.addTube([[rx, 6.92, -18.0], [rx, 6.92, 18.0]], 0.045, 12, colGold, { groundY: 6.7 });
      for (let z = -17; z <= 17; z += 1.7) mbCon.addCylinder(rx, 5.98, z, 0.025, 0.025, 0.94, 8, colCharcoal, { groundY: 5.9 });
    }
    for (let st = 0; st < 20; st++) {
      const u = st / 20;
      mbCon.addBox(-12.2, 0.38 + u * 5.4, 15.0 - u * 10.0, 2.2, 0.16, 0.48, colCharcoal, { groundY: 0.24 });
    }
    childNodes.push(scene.addNode({ name: "Mezzanine_And_Stair_Core", mesh: grp.index }));
  }

  // 5. Skylight_Or_Ceiling_Ribs (Stepped acoustic cloud ceiling baffles suspending over the mixing console!)
  {
    const grp = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
    const mbWood = grp.addPrimitive(matWood, "acoustic_ceiling_clouds");
    const mbAc = grp.addPrimitive(matAcoustic, "studio_roof_shell");
    mbAc.addBox(0, 13.5, 0, 43.6, 0.40, 37.6, colCharcoal, { groundY: 13.0 });
    for (let z = -15; z <= 15; z += 2.5) {
      mbWood.addBox(0, 10.6 + 0.8 * Math.sin(z * 0.22), z, 34.0, 0.28, 1.85, Math.abs(Math.round(z)) % 2 === 0 ? colOak : colWalnut, { groundY: 10.0 });
    }
    childNodes.push(scene.addNode({ name: "Skylight_Or_Ceiling_Ribs", mesh: grp.index }));
  }

  // 6. Interior_Displays_Benches_Fixtures (Monumental 48-Channel Large-Format Analog Mixing Console with Faders, Knobs & VU Meter Bridge, Outboard Tube Racks, Producer Sofa & Live-Room Drum/Amp Island!)
  {
    const grp = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
    const mbCon = grp.addPrimitive(matConsole, "analog_48ch_console_and_racks");
    const mbWood = grp.addPrimitive(matWood, "console_walnut_cheeks_and_sofa");
    const mbGlow = grp.addPrimitive(matGlow, "console_vu_meter_bridge");

    // 6a. Centerpiece 6.4m Large-Format 48-Channel Analog Mixing Desk at Control Room Sweet Spot (0, Z = +5.2 m)!
    mbCon.addBox(0, 0.72, 5.2, 6.4, 0.96, 1.75, colCharcoal, { groundY: 0.24 });
    for (const sx of [-3.28, 3.28]) mbWood.addBox(sx, 0.86, 5.2, 0.16, 1.24, 1.92, colWalnut, { groundY: 0.24 });
    // 48 Full Channel-strip fader channels + 288 sculpted rotary EQ/Aux potentiometer knobs + glowing analog VU meter bridge!
    for (let ch = 0; ch < 48; ch++) {
      const cx = -3.02 + (6.04 * ch) / 47;
      mbCon.addBox(cx, 1.22, 5.75, 0.055, 0.04, 0.18, ch % 8 === 0 ? colOrange : colCream, { groundY: 1.2 });
      for (let kn = 0; kn < 6; kn++) {
        mbCon.addCylinder(cx, 1.22, 5.42 - kn * 0.16, 0.032, 0.028, 0.055, 16, kn === 0 ? colOrange : kn === 1 ? colJade : colGold, { groundY: 1.2 });
      }
      mbGlow.addBox(cx, 1.44, 4.42, 0.095, 0.16, 0.06, colAmber, { groundY: 1.3, aoStrength: 0.04 });
    }
    // 6b. 4 Angled 19" Outboard Tube Compressor/EQ Racks + Reel-to-Reel 2" Studer Tape Machine + Producer Sofa!
    for (const [sx, sz, yaw] of [[-5.2, 6.2, 0.35], [5.2, 6.2, -0.35], [-5.6, 8.8, 0.25], [5.6, 8.8, -0.25]]) {
      mbWood.addBox(sx, 0.78, sz, 1.25, 1.12, 2.2, colWalnut, { yaw, groundY: 0.24 });
      for (let u = 0; u < 10; u++) {
        const uz = sz - 0.85 + u * 0.19;
        mbCon.addCylinder(sx - (sx > 0 ? 0.22 : -0.22), 1.05, uz, 0.048, 0.048, 0.08, 18, colGold, { groundY: 1.0 });
        mbCon.addCylinder(sx - (sx > 0 ? 0.02 : -0.02), 1.05, uz, 0.042, 0.042, 0.08, 16, colCream, { groundY: 1.0 });
        mbGlow.addSphere(sx - (sx > 0 ? 0.12 : -0.12), 1.26, uz, 0.038, 0.038, 0.038, 10, 12, colOrange, { groundY: 1.1, aoStrength: 0.04 });
      }
    }
    // Classic 2-inch 24-track Analog Studer Tape Recorder with twin 14" spinning aluminum reels (X = -8.2, Z = 4.2)!
    mbCon.addBox(-8.2, 0.72, 4.2, 1.15, 0.96, 1.35, colCharcoal, { groundY: 0.24 });
    for (const dz of [-0.34, 0.34]) {
      mbCon.addCylinder(-8.2, 1.22, 4.2 + dz, 0.28, 0.28, 0.05, 32, colCream, { groundY: 1.2 });
      mbCon.addRing(-8.2, 1.24, 4.2 + dz, 0.10, 0.24, 0.06, 28, colGold, { groundY: 1.2 });
    }
    mbWood.addBox(0, 0.56, 11.5, 4.8, 0.64, 1.25, colWalnut, { groundY: 0.24 });
    mbWood.addBox(0, 1.05, 12.0, 4.8, 0.62, 0.26, colWalnut, { groundY: 0.6 });

    // 6c. Live Tracking Room (Z = -9.5 m): Studio Drum Kit, 6 Tube 4x12 Stacks with Speaker Cones, Acoustic Gobos & Condenser Mics on Boom Stands!
    mbCon.addTube([[0, 0.72, -10.0], [0, 0.72, -9.4]], 0.36, 36, colWalnut, { groundY: 0.3 });
    for (const [tx, ty, tz, tr] of [[-0.34, 1.12, -9.6, 0.16], [0.34, 1.12, -9.6, 0.16], [0.72, 0.68, -10.0, 0.24], [-0.58, 0.76, -10.1, 0.18]]) {
      mbCon.addCylinder(tx, ty, tz, tr, tr, 0.28, 28, colWalnut, { groundY: 0.5 });
    }
    for (const [cx, cy, cz, cr] of [[-0.98, 1.48, -9.5, 0.28], [0.98, 1.54, -9.5, 0.30], [1.22, 1.32, -10.1, 0.34], [-1.10, 1.16, -10.2, 0.22]]) {
      mbCon.addCylinder(cx, 0.26, cz, 0.018, 0.015, cy - 0.26, 16, colCream, { groundY: 0.26 });
      mbCon.addCylinder(cx, cy, cz, cr, cr * 0.4, 0.03, 30, colGold, { groundY: cy });
    }
    for (const ax of [-8.8, -6.6, -4.4, 4.4, 6.6, 8.8]) {
      mbCon.addBox(ax, 0.72, -12.5, 0.92, 0.92, 0.48, colCharcoal, { groundY: 0.24 });
      mbCon.addBox(ax, 1.38, -12.5, 0.84, 0.36, 0.36, colGold, { groundY: 1.2 });
      for (const [dx, dy] of [[-0.22, 0.52], [0.22, 0.52], [-0.22, 0.92], [0.22, 0.92]]) {
        mbCon.addRing(ax + dx, dy, -12.24, 0.12, 0.17, 0.04, 22, colOak, { groundY: 0.4 });
      }
      // Large-diaphragm condenser mic on boom stand in front of each amp!
      mbCon.addCylinder(ax, 0.24, -11.4, 0.14, 0.02, 1.35, 14, colDark, { groundY: 0.24 });
      mbCon.addSphere(ax, 1.58, -11.4, 0.055, 0.09, 0.055, 12, 16, colGold, { groundY: 1.4 });
    }
    childNodes.push(scene.addNode({ name: "Interior_Displays_Benches_Fixtures", mesh: grp.index }));
  }

  // 7. Warm_Amber_Lighting_Coves
  {
    const grp = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
    const mbGlow = grp.addPrimitive(matGlow, "studio_warm_amber_coves");
    for (let z = -14; z <= 14; z += 4.0) {
      mbGlow.addBox(0, 10.2, z, 28.0, 0.10, 0.22, colAmber, { groundY: 10.0, aoStrength: 0.04 });
    }
    for (const sx of [-14.2, 14.2]) mbGlow.addBox(sx, 5.62, 0, 0.22, 0.10, 35.8, colOrange, { groundY: 5.4, aoStrength: 0.04 });
    childNodes.push(scene.addNode({ name: "Warm_Amber_Lighting_Coves", mesh: grp.index }));
  }

  scene.addNode({ name: "I38_Root", children: childNodes, isRoot: true, extras: { shardId: "I38", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "I38", title: "Estudio de Grabacion Control Room Acustico", category: "interior", version: "1.0.0", license: "MIT",
    author: "gemidacth", glbFile: "I38_estudio_de_grabacion_control_room_acustico.glb", builderScript: "build_I38.mjs",
    lat: 20.6738, lon: -103.3688, catedralOffsetM: [-2214.5, 0.0, 323.3], yawDeg: 0.0,
    dimensionsM: { widthX: 44.0, heightY: 14.0, depthZ: 38.0 }, uiAccentHex: "#FF6B00",
    parts: ["I38_Root", "Walkable_Floor_Slab_Y0", "Perimeter_Walls_With_Open_Portals", "Structural_Columns_And_Arches", "Mezzanine_And_Stair_Core", "Skylight_Or_Ceiling_Ribs", "Interior_Displays_Benches_Fixtures", "Warm_Amber_Lighting_Coves"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built I38_estudio_de_grabacion_control_room_acustico.glb:", JSON.stringify(stats));
}

buildRecordingStudioControlRoom();
