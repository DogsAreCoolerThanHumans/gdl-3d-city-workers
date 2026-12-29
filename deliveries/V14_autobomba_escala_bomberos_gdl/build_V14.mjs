#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V14 — Autobomba Escala Telescópica Bomberos GDL HD
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V14_autobomba_escala_bomberos_gdl.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildAutobombaGDL() {
  const scene = new GltfSceneBuilder("V14_Autobomba_Escala_Bomberos_GDL");

  const matCrimson = scene.addMaterial("Carroceria_Rojo_Bomberos_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.26,
  });
  const matIvory = scene.addMaterial("Franja_Marfil_Bomberos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.30,
  });
  const matChrome = scene.addMaterial("Aluminio_Persianas_Escala", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.22,
  });
  const matDark = scene.addMaterial("Chasis_Llantas_Bomberos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.26,
    roughnessFactor: 0.72,
  });
  const matGold = scene.addMaterial("Laton_Valvulas_Bomberos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.26,
  });
  const matGlass = scene.addMaterial("Cristal_Cabina_Bomberos", {
    baseColorFactor: [0.22, 0.20, 0.19, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.08,
  });
  const matAmberGlow = scene.addMaterial("Estrobo_Ambar_Bomberos", {
    baseColorFactor: [1, 0.88, 0.56, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.58, 0.10],
  });
  const matRedGlow = scene.addMaterial("Estrobo_Rojo_Bomberos", {
    baseColorFactor: [0.98, 0.22, 0.14, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.14, 0.08],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colCrimson = hexToLinear("#C82319");
  const colIvory = hexToLinear("#F2EEE6");
  const colAmber = hexToLinear("#FFB74D");
  const colDark = hexToLinear("#2E2C2A");
  const colSteel = hexToLinear("#8A827A");
  const colGold = hexToLinear("#D8914E");
  const colSilver = hexToLinear("#D4CFC7");

  const childNodes = [];
  const wheelR = 0.52;
  const zAxle1 = 3.85;
  const zAxle2 = -1.65;
  const zAxle3 = -3.15;

  // -------------------------------------------------------------------------
  // 1. Heavy_Triple_Axle_Chassis (11.2 m heavy C-channel fire truck frame)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Heavy_Triple_Axle_Chassis");
    const mbDark = grp.addPrimitive(matDark, "triple_axle_frame_rails");
    const mbChrome = grp.addPrimitive(matChrome, "driveline_tanks_exhaust");

    for (const sx of [-0.52, 0.52]) {
      mbDark.addBox(sx, 0.54, 0.0, 0.16, 0.24, 10.6, colDark, { groundY: 0.0, aoStrength: 0.42 });
      // Multi-leaf heavy tandem suspension spring packs on rear axles
      for (let lf = 0; lf < 5; lf++) {
        mbDark.addBox(sx * 1.15, 0.56 + lf * 0.025, -2.40, 0.10, 0.02, 2.35 - lf * 0.18, colSteel, { groundY: 0.0 });
      }
    }
    for (let i = 0; i < 10; i++) {
      mbDark.addBox(0, 0.54, -4.8 + i * 1.06, 1.18, 0.14, 0.14, colDark, { groundY: 0.0 });
    }
    // 3 Heavy axles, twin rear differentials, diesel tank, air brake reservoirs & vertical exhaust stack
    for (const az of [zAxle1, zAxle2, zAxle3]) {
      mbDark.addTube([[-1.12, wheelR, az], [1.12, wheelR, az]], 0.075, 12, colSteel, { groundY: 0.0 });
      if (az < 0) mbDark.addSphere(0, wheelR, az, 0.20, 0.19, 0.20, 8, 12, colDark, { groundY: 0.0 });
    }
    mbChrome.addCylinder(0.84, 0.44, 0.65, 0.24, 0.24, 1.55, 18, colSilver, { groundY: 0.0 });
    mbChrome.addCylinder(-0.84, 0.44, 0.65, 0.16, 0.16, 1.35, 14, colDark, { groundY: 0.0 });
    mbChrome.addTube([[0.58, 0.52, 1.85], [1.18, 0.62, 1.85], [1.22, 2.95, 1.85]], 0.068, 12, colSilver, { groundY: 0.0 });

    childNodes.push(scene.addNode({ name: "Heavy_Triple_Axle_Chassis", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Crimson_Crew_Cab_And_Grille (Double-crew fire engine cab + chrome bumper)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Crimson_Crew_Cab_And_Grille");
    const mbRed = grp.addPrimitive(matCrimson, "crimson_crew_cab_body");
    const mbIvory = grp.addPrimitive(matIvory, "cab_ivory_stripe_roof");
    const mbChrome = grp.addPrimitive(matChrome, "cab_chrome_grille_bumper");
    const mbGlass = grp.addPrimitive(matGlass, "cab_windshield_and_windows");
    const mbDark = grp.addPrimitive(matDark, "cab_interior_and_mirrors");

    // Forward double-crew fire apparatus cab (Z = 2.05 .. 5.45 m, Y = 0.68 .. 2.78 m)
    mbRed.addBox(0, 1.72, 3.72, 2.48, 2.06, 3.36, colCrimson, { groundY: 0.0, aoStrength: 0.26 });
    mbIvory.addBox(0, 2.74, 3.68, 2.38, 0.18, 3.24, colIvory, { groundY: 2.0 });
    // Signature horizontal ivory & gold visibility stripe wrapping cab
    mbIvory.addBox(0, 1.24, 3.74, 2.52, 0.22, 3.38, colIvory, { groundY: 0.5 });
    mbIvory.addBox(0, 1.38, 3.74, 2.525, 0.07, 3.38, colAmber, { groundY: 0.5 });

    // Heavy extended chrome front bumper with integrated air horn trumpets, tow eyes & siren speaker!
    mbChrome.addBox(0, 0.64, 5.56, 2.58, 0.34, 0.44, colSilver, { groundY: 0.0, aoStrength: 0.32 });
    mbDark.addBox(0, 0.64, 5.79, 0.46, 0.24, 0.06, colDark, { groundY: 0.0 }); // Siren speaker grille
    for (const sx of [-0.62, 0.62]) {
      mbChrome.addLathe(sx, 0.82, 5.56, [[0.04, 0.0], [0.05, 0.12], [0.11, 0.22]], 14, colSilver, { groundY: 0.6 });
    }
    // Classic louvered chrome fire-engine front radiator grille (10 horizontal bars)
    mbDark.addBox(0, 1.18, 5.41, 1.56, 0.68, 0.08, colDark, { groundY: 0.5 });
    for (let g = 0; g < 9; g++) {
      mbChrome.addBox(0, 0.90 + g * 0.072, 5.46, 1.48, 0.026, 0.04, colSilver, { groundY: 0.5 });
    }
    // Split panoramic fire-engine windshield + wipers + 4 crew cab side windows + chrome grab rails
    for (const sx of [-0.56, 0.56]) {
      mbGlass.addBox(sx, 2.12, 5.41, 1.04, 0.78, 0.06, colDark, { groundY: 1.5 });
      mbDark.addTube([[sx - 0.18, 1.72, 5.46], [sx + 0.28, 2.16, 5.46]], 0.016, 5, colDark, { groundY: 1.5 });
    }
    for (const sx of [-1, 1]) {
      mbGlass.addBox(sx * 1.25, 2.12, 4.35, 0.04, 0.74, 0.98, colDark, { groundY: 1.5 });
      mbGlass.addBox(sx * 1.25, 2.12, 2.95, 0.04, 0.74, 1.12, colDark, { groundY: 1.5 });
      // Twin chrome boarding grab handrails & wide mirrors
      for (const gz of [3.72, 2.25]) {
        mbChrome.addTube([[sx * 1.24, 1.12, gz], [sx * 1.32, 1.12, gz], [sx * 1.32, 2.22, gz], [sx * 1.24, 2.22, gz]], 0.018, 7, colSilver, {
          groundY: 1.0,
        });
      }
      mbChrome.addTube([[sx * 1.24, 2.38, 5.12], [sx * 1.48, 2.42, 5.26], [sx * 1.48, 1.88, 5.26], [sx * 1.24, 1.88, 5.12]], 0.018, 7, colSilver, {
        groundY: 1.5,
      });
      mbChrome.addBox(sx * 1.48, 2.15, 5.26, 0.09, 0.44, 0.16, colSilver, { groundY: 1.5 });
    }

    childNodes.push(scene.addNode({ name: "Crimson_Crew_Cab_And_Grille", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Pump_Panel_And_Shutters (Midship pump panel + corrugated roll-up bays!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Pump_Panel_And_Shutters");
    const mbRed = grp.addPrimitive(matCrimson, "equipment_body_shell");
    const mbChrome = grp.addPrimitive(matChrome, "corrugated_shutters_pump_panel");
    const mbGold = grp.addPrimitive(matGold, "brass_pump_valves_gauges");
    const mbDark = grp.addPrimitive(matDark, "hose_reels_and_manifolds");

    // Main apparatus body behind cab (Z = -5.45 .. +1.95 m, Y = 0.68 .. 2.62 m)
    mbRed.addBox(0, 1.65, -1.75, 2.48, 1.94, 7.36, colCrimson, { groundY: 0.5, aoStrength: 0.26 });
    // Center recessed walkway deck & dual rooftop coiled fire-hose booster reels!
    mbChrome.addBox(0, 2.64, -1.75, 2.44, 0.06, 7.30, colSilver, { groundY: 2.5 });
    for (const sx of [-0.88, 0.88]) {
      mbChrome.addBox(sx, 2.78, -1.55, 0.14, 0.24, 6.80, colCrimson, { groundY: 2.5 });
      // Coiled crimson fire-hose booster reel drum with brass nozzle mounted along upper deck!
      for (let h = 0; h < 6; h++) {
        mbRed.addRing(sx * 0.92, 2.68 + h * 0.045, 0.45, 0.14, 0.22, 0.038, 20, h % 2 === 0 ? colAmber : colCrimson, { groundY: 2.6 });
      }
      mbGold.addCylinder(sx * 0.92, 2.66, 0.45, 0.11, 0.11, 0.34, 16, colGold, { groundY: 2.6 });
      // Folded multi-layer canvas fire hoses stacked neatly in rear hose bed
      for (let f = 0; f < 5; f++) {
        mbDark.addTube([[sx * 0.65, 2.72 + f * 0.045, -5.25], [sx * 0.65, 2.72 + f * 0.045, -3.55]], 0.028, 8, colAmber, { groundY: 2.6 });
      }
    }
    // Crew cab interior seats & dashboard visible behind panoramic windshield
    for (const sx of [-0.62, 0.62]) {
      for (const sz of [4.35, 3.05]) {
        mbDark.addBox(sx, 1.48, sz, 0.52, 0.56, 0.46, colDark, { groundY: 1.0 });
        mbGold.addCylinder(sx, 1.46, sz - 0.28, 0.075, 0.075, 0.52, 14, colAmber, { groundY: 1.0 }); // SCBA air pack tank
      }
    }
    // Midship stainless pump-operator control panel (Z = 1.05 .. 1.95 m) with 12 brass pressure gauges & levers!
    for (const sx of [-1, 1]) {
      const px = sx * 1.255;
      mbChrome.addBox(px, 1.62, 1.48, 0.04, 1.68, 0.88, colSilver, { groundY: 0.5 });
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          mbGold.addCylinder(px + sx * 0.025, 1.98 + r * 0.14, 1.18 + c * 0.20, 0.045, 0.045, 0.03, 12, colGold, { groundY: 1.5 });
        }
      }
      // Large brass intake & discharge steamer hose couplings (2.5" & 5" Storz ports!)
      for (const dz of [1.22, 1.52, 1.78]) {
        mbGold.addTube([[px, 1.18, dz], [px + sx * 0.14, 1.18, dz]], 0.095, 14, colGold, { groundY: 1.0 });
        mbChrome.addTube([[px + sx * 0.12, 1.18, dz], [px + sx * 0.16, 1.18, dz]], 0.11, 14, colSilver, { groundY: 1.0 });
      }
      // 4 Corrugated aluminum roll-up equipment locker shutters along each side (12 slats per shutter!)
      const bays = [[0.22, 1.38], [-0.85, 0.92], [-2.40, 1.42], [-4.45, 1.48]];
      for (const [bz, bw] of bays) {
        const bh = bz < -1.2 && bz > -3.6 ? 0.96 : 1.52;
        const by = bz < -1.2 && bz > -3.6 ? 2.04 : 1.62;
        mbDark.addBox(px, by, bz, 0.03, bh + 0.06, bw + 0.06, colDark, { groundY: 0.5 });
        const slats = 10;
        for (let sl = 0; sl < slats; sl++) {
          const sy = by - bh * 0.45 + (bh * 0.90 * sl) / (slats - 1);
          mbChrome.addBox(px + sx * 0.018, sy, bz, 0.022, (bh / slats) * 0.72, bw, sl % 2 === 0 ? colSilver : shadeColor(colSilver, 0.92), {
            groundY: 0.5,
          });
        }
      }
    }
    // Rear high-visibility orange & crimson chevron warning tailboard + rear hose-bed access ladder
    for (let i = 0; i < 6; i++) {
      for (const sx of [-0.72, 0.72]) {
        mbRed.addBox(sx, 0.92 + i * 0.28, -5.45, 0.85, 0.14, 0.03, i % 2 === 0 ? colAmber : colCrimson, { groundY: 0.5 });
      }
    }
    // Rear climbing ladder rungs up back right side
    for (const rx of [0.82, 1.16]) {
      mbChrome.addCylinder(rx, 0.65, -5.54, 0.018, 0.018, 2.15, 8, colSilver, { groundY: 0.5 });
    }
    for (let r = 0; r < 7; r++) {
      mbChrome.addTube([[0.82, 0.88 + r * 0.28, -5.54], [1.16, 0.88 + r * 0.28, -5.54]], 0.014, 6, colSilver, { groundY: 0.5 });
    }

    childNodes.push(scene.addNode({ name: "Pump_Panel_And_Shutters", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Hydraulic_Stabilizer_Jacks (4 heavy deployable H-style outrigger jacks)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Hydraulic_Stabilizer_Jacks");
    const mbSteel = grp.addPrimitive(matChrome, "outrigger_hydraulic_rams");
    const mbDark = grp.addPrimitive(matDark, "outrigger_beams_and_pads");
    const mbAmber = grp.addPrimitive(matAmberGlow, "outrigger_warning_lights");

    // Front & rear pairs of heavy H-style hydraulic stabilizer outrigger boxes & angled jack pads
    for (const jz of [0.85, -4.15]) {
      mbDark.addBox(0, 0.54, jz, 2.52, 0.26, 0.34, colDark, { groundY: 0.0 });
      for (const sx of [-1, 1]) {
        // Stowed/semi-deployed heavy steel stabilizer leg + chrome hydraulic piston cylinder + foot pad
        mbDark.addBox(sx * 1.28, 0.68, jz, 0.16, 0.56, 0.26, colAmber, { groundY: 0.2 });
        mbSteel.addCylinder(sx * 1.28, 0.14, jz, 0.065, 0.065, 0.34, 12, colSilver, { groundY: 0.1 });
        mbDark.addBox(sx * 1.28, 0.11, jz, 0.26, 0.06, 0.30, colDark, { groundY: 0.0 });
        mbAmber.addSphere(sx * 1.37, 0.72, jz, 0.04, 0.04, 0.04, 6, 8, colAmber, { groundY: 0.5, aoStrength: 0.04 });
      }
    }

    childNodes.push(scene.addNode({ name: "Hydraulic_Stabilizer_Jacks", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. ThreeStage_Lattice_Ladder (3-stage articulated lattice aerial boom + turntable!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("ThreeStage_Lattice_Ladder");
    const mbSteel = grp.addPrimitive(matChrome, "aerial_lattice_ladder_stages");
    const mbRed = grp.addPrimitive(matCrimson, "turntable_pedestal_and_rams");

    // Heavy slewing turntable pedestal mounted over rear tandem axles (Z = -2.85 m, Y = 2.64..3.18 m)
    mbRed.addCylinder(0, 2.64, -2.85, 0.92, 0.88, 0.32, 24, colDark, { groundY: 2.5 });
    mbRed.addBox(-0.62, 3.12, -2.85, 0.24, 0.68, 0.92, colCrimson, { groundY: 2.5 });
    mbRed.addBox(0.62, 3.12, -2.85, 0.24, 0.68, 0.92, colCrimson, { groundY: 2.5 });
    // Twin heavy chrome hydraulic elevation cylinders lifting the aerial boom
    for (const sx of [-0.52, 0.52]) {
      mbSteel.addTube([[sx, 2.86, -2.55], [sx, 3.36, -0.45]], 0.065, 10, colSilver, { groundY: 2.5 });
    }

    // 3 Nested telescoping aluminum lattice aerial ladder sections extending forward cleanly over cab (Y = 3.05..3.72 m)!
    const stages = [
      { z0: -3.20, z1: 2.60, w: 0.96, h: 0.62, y0: 2.98, rungs: 16 },
      { z0: -2.20, z1: 3.65, w: 0.78, h: 0.52, y0: 3.04, rungs: 15 },
      { z0: -1.10, z1: 4.55, w: 0.60, h: 0.42, y0: 3.10, rungs: 14 },
    ];
    for (const st of stages) {
      const hw = st.w * 0.5;
      // 4 Longitudinal main chord box-rails (2 lower + 2 upper handrails)
      for (const sx of [-hw, hw]) {
        mbSteel.addTube([[sx, st.y0, st.z0], [sx, st.y0 + 0.08, st.z1]], 0.032, 7, colSilver, { groundY: 2.8 });
        mbSteel.addTube([[sx, st.y0 + st.h, st.z0], [sx, st.y0 + st.h + 0.08, st.z1]], 0.026, 7, colSilver, { groundY: 2.8 });
      }
      // Climbing rungs + diagonal Pratt truss lattice web struts along BOTH sides of every nested stage!
      for (let r = 0; r <= st.rungs; r++) {
        const u = r / st.rungs;
        const rz = st.z0 + (st.z1 - st.z0) * u;
        const ry = st.y0 + 0.08 * u;
        mbSteel.addTube([[-hw, ry, rz], [hw, ry, rz]], 0.016, 6, colSilver, { groundY: 2.8 });
        for (const sx of [-hw, hw]) {
          mbSteel.addTube([[sx, ry, rz], [sx, ry + st.h, rz]], 0.014, 5, colSilver, { groundY: 2.8 });
          if (r < st.rungs) {
            const uN = (r + 1) / st.rungs;
            const rzN = st.z0 + (st.z1 - st.z0) * uN;
            const ryN = st.y0 + 0.08 * uN;
            mbSteel.addTube([[sx, ry, rz], [sx, ryN + st.h, rzN]], 0.012, 5, colSilver, { groundY: 2.8 });
          }
        }
      }
    }

    childNodes.push(scene.addNode({ name: "ThreeStage_Lattice_Ladder", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Rescue_Basket_And_Monitor (Front aerial rescue platform + brass water cannon!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rescue_Basket_And_Monitor");
    const mbChrome = grp.addPrimitive(matChrome, "rescue_basket_frame_floor");
    const mbGold = grp.addPrimitive(matGold, "water_cannon_monitor_nozzle");
    const mbRed = grp.addPrimitive(matCrimson, "basket_bumper_panels");

    // Compact articulated rescue platform basket cradled at tip of 3rd ladder stage (Z = 4.65..5.45 m, Y = 3.05..3.72 m)
    const bz = 5.02, by = 3.08;
    mbChrome.addBox(0, by, bz, 1.32, 0.08, 0.86, colSilver, { groundY: 2.8 });
    mbRed.addBox(0, by + 0.24, bz + 0.42, 1.32, 0.42, 0.06, colCrimson, { groundY: 2.8 });
    // Tubular aluminum rescue basket guardrails & corner posts
    for (const [cx, cz] of [[-0.64, bz - 0.40], [0.64, bz - 0.40], [0.64, bz + 0.40], [-0.64, bz + 0.40]]) {
      mbChrome.addCylinder(cx, by, cz, 0.024, 0.024, 0.66, 8, colSilver, { groundY: 2.8 });
    }
    mbChrome.addTube(
      [[-0.64, by + 0.64, bz - 0.40], [0.64, by + 0.64, bz - 0.40], [0.64, by + 0.64, bz + 0.40], [-0.64, by + 0.64, bz + 0.40], [-0.64, by + 0.64, bz - 0.40]],
      0.022,
      7,
      colSilver,
      { groundY: 3.0 }
    );
    // Swivel brass high-flow deck gun / water cannon monitor mounted at front of rescue basket!
    mbGold.addLathe(0.32, by + 0.45, bz + 0.36, [[0.09, 0.0], [0.06, 0.16], [0.08, 0.24]], 14, colGold, { groundY: 3.0 });
    mbGold.addTube([[0.32, by + 0.68, bz + 0.26], [0.32, by + 0.74, bz + 0.68]], 0.055, 12, colGold, { groundY: 3.0 });
    mbChrome.addTube([[0.32, by + 0.74, bz + 0.64], [0.32, by + 0.76, bz + 0.82]], 0.042, 12, colSilver, { groundY: 3.0 });

    childNodes.push(scene.addNode({ name: "Rescue_Basket_And_Monitor", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Wheels_Tires_And_Fenders (10 heavy fire-apparatus tires, exact minY = 0.000)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Wheels_Tires_And_Fenders");
    const mbTire = grp.addPrimitive(matDark, "fire_engine_tires");
    const mbRim = grp.addPrimitive(matChrome, "polished_alcoa_rims_fenders");

    const addFireWheel = (wx, wz, sideSign, tireR, showRim) => {
      const segs = 30;
      const cR = wheelR - tireR;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (TAU * i) / segs;
        pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
      }
      mbTire.addTube(pts, tireR, 14, colDark, { groundY: 0.0, aoStrength: 0.36 });
      mbTire.addTube([[wx - tireR * 0.85, wheelR, wz], [wx + tireR * 0.85, wheelR, wz]], 0.29, 22, shadeColor(colDark, 0.90), {
        groundY: 0.0,
      });
      if (showRim) {
        mbRim.addTube([[wx - 0.10, wheelR, wz], [wx + 0.10, wheelR, wz]], 0.26, 22, colSilver, { groundY: 0.0 });
        mbRim.addSphere(wx + sideSign * 0.115, wheelR, wz, 0.065, 0.095, 0.095, 7, 10, colSilver, { groundY: 0.0 });
        for (let k = 0; k < 10; k++) {
          const a = (TAU * k) / 10;
          mbRim.addSphere(wx + sideSign * 0.125, wheelR + 0.175 * Math.sin(a), wz + 0.175 * Math.cos(a), 0.022, 0.022, 0.022, 5, 6, colDark, {
            groundY: 0.0,
          });
        }
      }
    };

    // Front Steer Singles (2) + Rear Tandem Duals (8) = 10 heavy tires!
    addFireWheel(-1.10, zAxle1, -1, 0.13, true);
    addFireWheel(1.10, zAxle1, 1, 0.13, true);
    for (const az of [zAxle2, zAxle3]) {
      addFireWheel(-1.12, az, -1, 0.11, true);
      addFireWheel(-0.84, az, -1, 0.11, false);
      addFireWheel(1.12, az, 1, 0.11, true);
      addFireWheel(0.84, az, 1, 0.11, false);
    }
    // Polished stainless semicircular wheel-well fender arches
    for (const sx of [-1, 1]) {
      for (const wz of [zAxle1, zAxle2, zAxle3]) {
        const pts = [];
        for (let i = 0; i <= 14; i++) {
          const a = (Math.PI * i) / 14;
          pts.push([sx * 1.26, wheelR + 0.60 * Math.sin(a), wz + 0.62 * Math.cos(a)]);
        }
        mbRim.addTube(pts, 0.055, 7, colSilver, { groundY: 0.0 });
      }
    }

    childNodes.push(scene.addNode({ name: "Wheels_Tires_And_Fenders", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Amber_Red_Strobe_Lightbar (Zero-Blue emergency lightbar, headlamps & beacons)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Amber_Red_Strobe_Lightbar");
    const mbDark = grp.addPrimitive(matDark, "lightbar_bezels");
    const mbAmber = grp.addPrimitive(matAmberGlow, "amber_emergency_strobes");
    const mbRed = grp.addPrimitive(matRedGlow, "crimson_emergency_strobes");

    // Wide V-shaped front cab rooftop fire-engine LED strobe lightbar (strictly amber & red!)
    mbDark.addBox(0, 2.86, 4.95, 2.18, 0.06, 0.34, colDark, { groundY: 2.5 });
    for (let i = -4; i <= 4; i++) {
      const isRed = Math.abs(i) % 2 === 0;
      (isRed ? mbRed : mbAmber).addBox(i * 0.24, 2.94, 4.95, 0.21, 0.12, 0.30, isRed ? colCrimson : colAmber, {
        groundY: 2.5,
        aoStrength: 0.04,
      });
    }
    // Front quad warm headlamps, grille flashers & rear emergency beacons
    for (const sx of [-1, 1]) {
      mbDark.addBox(sx * 0.98, 1.12, 5.42, 0.44, 0.24, 0.08, colDark, { groundY: 0.8 });
      mbAmber.addBox(sx * 0.90, 1.12, 5.47, 0.20, 0.16, 0.03, colAmber, { groundY: 0.8, aoStrength: 0.04 });
      mbRed.addBox(sx * 1.12, 1.12, 5.47, 0.12, 0.16, 0.03, colCrimson, { groundY: 0.8, aoStrength: 0.04 });
      // Upper rear crimson/amber emergency warning rotators
      mbRed.addCylinder(sx * 1.05, 2.66, -5.25, 0.11, 0.09, 0.24, 14, colCrimson, { groundY: 2.5, aoStrength: 0.04 });
      mbAmber.addBox(sx * 1.08, 1.45, -5.45, 0.18, 0.44, 0.05, colAmber, { groundY: 1.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Amber_Red_Strobe_Lightbar", mesh: grp.index }));
  }

  scene.addNode({
    name: "AutobombaGDL_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "V14",
      department: "Protección Civil y Bomberos de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "V14",
    title: "Autobomba Escala Telescópica Bomberos GDL HD",
    category: "vehicle",
    version: "1.0.0",
    license: "MIT",
    author: "gemini-web-swarm",
    glbFile: "V14_autobomba_escala_bomberos_gdl.glb",
    builderScript: "build_V14.mjs",
    lat: 20.6629,
    lon: -103.3479,
    catedralOffsetM: [-41.6, 0.0, 1530.1],
    yawDeg: 0.0,
    dimensionsM: { widthX: 2.65, heightY: 3.75, depthZ: 11.4 },
    uiAccentHex: "#FF6B00",
    parts: [
      "AutobombaGDL_Root",
      "Heavy_Triple_Axle_Chassis",
      "Crimson_Crew_Cab_And_Grille",
      "Pump_Panel_And_Shutters",
      "Hydraulic_Stabilizer_Jacks",
      "ThreeStage_Lattice_Ladder",
      "Rescue_Basket_And_Monitor",
      "Wheels_Tires_And_Fenders",
      "Amber_Red_Strobe_Lightbar",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V14_autobomba_escala_bomberos_gdl.glb:", JSON.stringify(stats));
}

buildAutobombaGDL();
