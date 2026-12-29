#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: V24 — Camión Recolector Residuos Tapatío
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V24_camion_recolector_tapatio.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildCamionRecolector() {
  const scene = new GltfSceneBuilder("V24_Camion_Recolector_Residuos_Tapatio");

  const matJade = scene.addMaterial("Carroceria_Jade_Recolector", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.16, roughnessFactor: 0.32 });
  const matIvory = scene.addMaterial("Cabina_Marfil_Recolector", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.14, roughnessFactor: 0.30 });
  const matAmberPaint = scene.addMaterial("Franja_Seguridad_Ambar", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.16, roughnessFactor: 0.32 });
  const matDark = scene.addMaterial("Chasis_Llantas_Recolector", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.24, roughnessFactor: 0.72 });
  const matSteel = scene.addMaterial("Acero_Cromo_Hidraulica", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.86, roughnessFactor: 0.24 });
  const matGlass = scene.addMaterial("Cristal_Cabina_Recolector", { baseColorFactor: [0.22, 0.20, 0.19, 1], metallicFactor: 0.22, roughnessFactor: 0.08 });
  const matAmberGlow = scene.addMaterial("Torretas_Ambar_Recolector", { baseColorFactor: [1, 0.88, 0.52, 1], metallicFactor: 0.0, roughnessFactor: 0.16, emissiveFactor: [0.98, 0.58, 0.10] });
  const matRedGlow = scene.addMaterial("Calaveras_Rojas_Recolector", { baseColorFactor: [0.98, 0.22, 0.14, 1], metallicFactor: 0.0, roughnessFactor: 0.18, emissiveFactor: [0.92, 0.14, 0.08] });

  const colJade = hexToLinear("#2D6A4F");
  const colIvory = hexToLinear("#F2EEE6");
  const colAmber = hexToLinear("#E89B2D");
  const colDark = hexToLinear("#2E2C2A");
  const colGrey = hexToLinear("#7A746E");
  const colGlowAmber = hexToLinear("#FFB74D");
  const colSilver = hexToLinear("#D2CEC6");
  const colRed = hexToLinear("#C8281E");

  const childNodes = [];
  const wheelR = 0.51;
  const zAxle1 = 3.05, zAxle2 = -1.25, zAxle3 = -2.65;

  // 1. Triple_Axle_Chassis_And_Tires (Heavy triple-axle municipal refuse truck + 10 tires, minY=0.000)
  {
    const grp = scene.createMeshGroup("Triple_Axle_Chassis_And_Tires");
    const mbDark = grp.addPrimitive(matDark, "triple_axle_chassis_tires");
    const mbSteel = grp.addPrimitive(matSteel, "rims_tanks_differentials");

    for (const sx of [-0.50, 0.50]) {
      mbDark.addBox(sx, 0.52, 0.0, 0.15, 0.22, 8.8, colDark, { groundY: 0.0, aoStrength: 0.42 });
      for (let lf = 0; lf < 5; lf++) mbDark.addBox(sx * 1.16, 0.54 + lf * 0.025, -1.95, 0.10, 0.02, 2.2 - lf * 0.18, colGrey, { groundY: 0.0 });
    }
    for (let i = 0; i < 9; i++) mbDark.addBox(0, 0.52, -3.9 + i * 0.96, 1.15, 0.12, 0.12, colDark, { groundY: 0.0 });
    for (const az of [zAxle1, zAxle2, zAxle3]) {
      mbDark.addTube([[-1.08, wheelR, az], [1.08, wheelR, az]], 0.072, 14, colGrey, { groundY: 0.0 });
      if (az < 0) mbDark.addSphere(0, wheelR, az, 0.20, 0.18, 0.20, 8, 12, colDark, { groundY: 0.0 });
    }
    // Hydraulic oil tank & diesel fuel tank slung under chassis flanks
    mbSteel.addCylinder(0.84, 0.44, 0.55, 0.24, 0.24, 1.35, 20, colSilver, { groundY: 0.0 });
    mbSteel.addCylinder(-0.84, 0.44, 0.55, 0.22, 0.22, 1.25, 20, colJade, { groundY: 0.0 });

    const addTruckWheel = (wx, wz, sideSign, tireR, showRim) => {
      const segs = 32;
      const cR = wheelR - tireR;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = (TAU * i) / segs;
        pts.push([wx, wheelR + cR * Math.sin(a), wz + cR * Math.cos(a)]);
      }
      mbDark.addTube(pts, tireR, 18, colDark, { groundY: 0.0, aoStrength: 0.36 });
      mbDark.addTube([[wx - tireR * 0.85, wheelR, wz], [wx + tireR * 0.85, wheelR, wz]], 0.28, 24, shadeColor(colDark, 0.90), { groundY: 0.0 });
      for (let t = 0; t < 20; t++) {
        const a = (TAU * t) / 20;
        const ly = wheelR + (wheelR - 0.02) * Math.sin(a);
        if (ly < 0.035) continue;
        mbDark.addBox(wx, ly, wz + (wheelR - 0.02) * Math.cos(a), tireR * 1.8, 0.032, 0.048, shadeColor(colDark, 0.85), { groundY: 0.0 });
      }
      if (showRim) {
        mbSteel.addTube([[wx - 0.09, wheelR, wz], [wx + 0.09, wheelR, wz]], 0.25, 22, colSilver, { groundY: 0.0 });
        mbSteel.addSphere(wx + sideSign * 0.11, wheelR, wz, 0.06, 0.09, 0.09, 7, 10, colGrey, { groundY: 0.0 });
        for (let k = 0; k < 10; k++) {
          const a = (TAU * k) / 10;
          mbSteel.addSphere(wx + sideSign * 0.12, wheelR + 0.165 * Math.sin(a), wz + 0.165 * Math.cos(a), 0.020, 0.020, 0.020, 6, 8, colDark, { groundY: 0.0 });
        }
      }
    };
    addTruckWheel(-1.08, zAxle1, -1, 0.13, true);
    addTruckWheel(1.08, zAxle1, 1, 0.13, true);
    for (const az of [zAxle2, zAxle3]) {
      addTruckWheel(-1.10, az, -1, 0.108, true);
      addTruckWheel(-0.82, az, -1, 0.108, false);
      addTruckWheel(1.10, az, 1, 0.108, true);
      addTruckWheel(0.82, az, 1, 0.108, false);
    }
    childNodes.push(scene.addNode({ name: "Triple_Axle_Chassis_And_Tires", mesh: grp.index }));
  }

  // 2. Sloped_Cab_And_Exhaust_Stacks (Modern sloped municipal cab + twin chrome exhaust stacks!)
  {
    const grp = scene.createMeshGroup("Sloped_Cab_And_Exhaust_Stacks");
    const mbIvory = grp.addPrimitive(matIvory, "sloped_cab_shell");
    const mbJade = grp.addPrimitive(matJade, "cab_jade_doors_livery");
    const mbSteel = grp.addPrimitive(matSteel, "chrome_grille_exhaust_stacks");
    const mbGlass = grp.addPrimitive(matGlass, "cab_windshield_windows");
    const mbDark = grp.addPrimitive(matDark, "cab_interior_bumpers_mirrors");

    // Forward sloped municipal hood & cab (Z = 1.65 .. 4.55 m)
    mbIvory.addBox(0, 1.56, 2.75, 2.38, 1.72, 1.98, colIvory, { groundY: 0.5 });
    mbIvory.addBox(0, 1.12, 4.05, 2.24, 0.84, 0.92, colIvory, { groundY: 0.5 });
    mbJade.addBox(0, 1.12, 2.75, 2.42, 0.34, 2.02, colJade, { groundY: 0.5 });
    mbDark.addBox(0, 0.56, 4.58, 2.48, 0.32, 0.28, colDark, { groundY: 0.0 });
    // Chrome slatted radiator grille
    mbDark.addBox(0, 1.12, 4.52, 1.48, 0.56, 0.08, colDark, { groundY: 0.5 });
    for (let g = 0; g < 8; g++) mbSteel.addBox(0, 0.88 + g * 0.068, 4.57, 1.38, 0.025, 0.04, colSilver, { groundY: 0.5 });
    // Sloped windshield + side windows + interior seats & wheel
    mbGlass.addFlatQuad([-1.08, 1.54, 3.74], [1.08, 1.54, 3.74], [1.04, 2.36, 3.42], [-1.04, 2.36, 3.42], colDark, { groundY: 1.5 });
    for (const sx of [-1, 1]) {
      mbGlass.addBox(sx * 1.20, 1.94, 2.78, 0.04, 0.72, 1.25, colDark, { groundY: 1.5 });
      mbDark.addBox(sx * 0.56, 1.38, 2.65, 0.52, 0.56, 0.46, colDark, { groundY: 1.0 });
      // Twin tall vertical chrome diesel exhaust stacks behind cab (Y = 0.65 -> 3.38 m!)
      mbSteel.addTube([[sx * 0.68, 0.62, 1.65], [sx * 1.16, 0.85, 1.65], [sx * 1.16, 3.32, 1.65], [sx * 1.22, 3.42, 1.58]], 0.072, 14, colSilver, { groundY: 0.6 });
      mbSteel.addCylinder(sx * 1.16, 1.35, 1.65, 0.11, 0.11, 1.25, 16, colSilver, { flutes: 8, fluteDepth: 0.05, groundY: 1.2 });
      // Wide commercial tow mirrors
      mbSteel.addTube([[sx * 1.18, 2.22, 3.42], [sx * 1.44, 2.26, 3.56], [sx * 1.44, 1.72, 3.56], [sx * 1.18, 1.72, 3.42]], 0.018, 8, colSilver, { groundY: 1.5 });
      mbDark.addBox(sx * 1.44, 1.98, 3.56, 0.09, 0.44, 0.16, colDark, { groundY: 1.5 });
    }
    childNodes.push(scene.addNode({ name: "Sloped_Cab_And_Exhaust_Stacks", mesh: grp.index }));
  }

  // 3. Ribbed_Steel_Compactor_Body (Sculpted ribbed municipal compactor body in jade & ivory!)
  {
    const grp = scene.createMeshGroup("Ribbed_Steel_Compactor_Body");
    const mbJade = grp.addPrimitive(matJade, "compactor_drum_shell");
    const mbIvory = grp.addPrimitive(matIvory, "compactor_livery_bands");
    const mbAmber = grp.addPrimitive(matAmberPaint, "compactor_amber_stripes");

    // Heavy compactor storage box (Z = -2.85 .. +1.45 m, Y = 0.72 .. 3.18 m)
    mbJade.addBox(0, 1.94, -0.70, 2.46, 2.38, 4.30, colJade, { groundY: 0.5, aoStrength: 0.26 });
    mbJade.addBox(0, 3.18, -0.70, 2.22, 0.18, 4.24, shadeColor(colJade, 1.06), { groundY: 3.0 });
    // 9 Heavy external structural reinforcing steel ribs wrapping BOTH sides & roof!
    for (let r = 0; r < 9; r++) {
      const rz = -2.65 + (3.90 * r) / 8;
      mbJade.addBox(0, 1.98, rz, 2.58, 2.42, 0.14, shadeColor(colJade, 0.88), { groundY: 0.6 });
    }
    // Crisp ivory & high-visibility amber municipal stripes + side service hydraulic manifolds
    for (const sx of [-1, 1]) {
      mbIvory.addBox(sx * 1.245, 1.85, -0.70, 0.04, 0.56, 4.18, colIvory, { groundY: 1.0 });
      mbAmber.addBox(sx * 1.255, 1.46, -0.70, 0.04, 0.18, 4.18, colAmber, { groundY: 1.0 });
      // Longitudinal hydraulic pressure feed tubes along lower compactor flank
      for (const hy of [0.88, 0.98]) mbAmber.addTube([[sx * 1.22, hy, 1.35], [sx * 1.22, hy, -2.85]], 0.022, 8, colSilver, { groundY: 0.8 });
    }
    childNodes.push(scene.addNode({ name: "Ribbed_Steel_Compactor_Body", mesh: grp.index }));
  }

  // 4. Rear_Hydraulic_Hopper_Tailgate (Sloped articulated rear packer tailgate + hydraulic rams!)
  {
    const grp = scene.createMeshGroup("Rear_Hydraulic_Hopper_Tailgate");
    const mbJade = grp.addPrimitive(matJade, "rear_hopper_tailgate");
    const mbSteel = grp.addPrimitive(matSteel, "tailgate_hydraulic_rams");
    const mbAmber = grp.addPrimitive(matAmberPaint, "tailgate_chevron_stripes");

    // Rear angled packer hopper assembly (Z = -4.65 .. -2.85 m)
    mbJade.addBox(0, 2.02, -3.55, 2.42, 2.18, 1.45, shadeColor(colJade, 0.92), { groundY: 0.8 });
    // Deep open rear refuse loading trough hopper lip at Y = 0.72..1.38 m
    mbJade.addBox(0, 0.98, -4.25, 2.34, 0.52, 0.92, colDark, { groundY: 0.6 });
    mbSteel.addBox(0, 1.48, -4.15, 2.18, 0.42, 0.14, colGrey, { groundY: 1.0 }); // Packer sweep blade inside mouth!
    // Twin heavy hydraulic tailgate-lift & packer-sweep chrome cylinders on each flank!
    for (const sx of [-1, 1]) {
      mbSteel.addTube([[sx * 1.26, 2.85, -2.75], [sx * 1.26, 1.65, -3.95]], 0.075, 14, colSilver, { groundY: 1.5 });
      mbSteel.addTube([[sx * 1.18, 2.15, -2.90], [sx * 1.18, 1.08, -4.15]], 0.062, 12, colAmber, { groundY: 1.0 });
      // Rear high-visibility amber & dark diagonal safety warning chevrons
      for (let c = 0; c < 5; c++) mbAmber.addBox(sx * 0.88, 1.38 + c * 0.34, -4.30, 0.48, 0.16, 0.04, c % 2 === 0 ? colAmber : colDark, { groundY: 1.0 });
    }
    childNodes.push(scene.addNode({ name: "Rear_Hydraulic_Hopper_Tailgate", mesh: grp.index }));
  }

  // 5. Mechanical_Bin_Lifter_Arms (Articulated rear hydraulic cart tipper arms!)
  {
    const grp = scene.createMeshGroup("Mechanical_Bin_Lifter_Arms");
    const mbSteel = grp.addPrimitive(matSteel, "bin_lifter_articulated_arms");
    const mbAmber = grp.addPrimitive(matAmberPaint, "bin_lifter_brackets");

    for (const sx of [-0.52, 0.52]) {
      mbAmber.addBox(sx, 0.92, -4.72, 0.24, 0.48, 0.18, colAmber, { groundY: 0.6 });
      mbSteel.addTube([[sx, 0.78, -4.72], [sx, 0.88, -4.92], [sx, 1.35, -4.85]], 0.036, 10, colSilver, { groundY: 0.6 });
      mbSteel.addTube([[sx - 0.16, 1.25, -4.85], [sx + 0.16, 1.25, -4.85]], 0.028, 10, colDark, { groundY: 1.0 });
      // Hydraulic rotary actuator drum
      mbSteel.addCylinder(sx, 0.68, -4.72, 0.07, 0.07, 0.24, 14, colDark, { groundY: 0.6 });
    }
    childNodes.push(scene.addNode({ name: "Mechanical_Bin_Lifter_Arms", mesh: grp.index }));
  }

  // 6. Crew_Riding_Steps_And_Rails (Rear crew standing steps + yellow safety grab handles!)
  {
    const grp = scene.createMeshGroup("Crew_Riding_Steps_And_Rails");
    const mbSteel = grp.addPrimitive(matSteel, "crew_riding_steps");
    const mbAmber = grp.addPrimitive(matAmberPaint, "crew_safety_grab_rails");

    for (const sx of [-1, 1]) {
      // Serrated perforated steel crew riding footboard behind rear tandem wheels
      mbSteel.addBox(sx * 1.18, 0.52, -4.18, 0.34, 0.06, 0.72, colSilver, { groundY: 0.4 });
      for (let g = 0; g < 6; g++) mbSteel.addBox(sx * 1.18, 0.56, -4.46 + g * 0.11, 0.30, 0.02, 0.04, colDark, { groundY: 0.4 });
      // Bright amber vertical crew grab rail loop & overhead handhold bar
      mbAmber.addTube([[sx * 1.22, 1.05, -4.25], [sx * 1.34, 1.05, -4.25], [sx * 1.34, 2.25, -4.25], [sx * 1.22, 2.25, -4.25]], 0.024, 10, colAmber, { groundY: 1.0 });
      mbAmber.addTube([[sx * 1.22, 1.05, -3.85], [sx * 1.32, 1.05, -3.85], [sx * 1.32, 2.15, -3.85], [sx * 1.22, 2.15, -3.85]], 0.022, 10, colAmber, { groundY: 1.0 });
    }
    childNodes.push(scene.addNode({ name: "Crew_Riding_Steps_And_Rails", mesh: grp.index }));
  }

  // 7. Amber_Strobe_Beacons_And_Lights (Rooftop amber work beacons, headlamps & rear lights!)
  {
    const grp = scene.createMeshGroup("Amber_Strobe_Beacons_And_Lights");
    const mbDark = grp.addPrimitive(matDark, "beacon_bezels");
    const mbAmber = grp.addPrimitive(matAmberGlow, "amber_work_strobes_headlamps");
    const mbRed = grp.addPrimitive(matRedGlow, "rear_brake_marker_lights");

    // Front cab roof amber work lightbar + dual rear upper tailgate rotating amber strobe beacons!
    mbDark.addBox(0, 2.48, 2.95, 1.65, 0.06, 0.28, colDark, { groundY: 2.4 });
    for (let i = -3; i <= 3; i++) mbAmber.addBox(i * 0.22, 2.56, 2.95, 0.18, 0.12, 0.24, colGlowAmber, { groundY: 2.4, aoStrength: 0.04 });
    for (const sx of [-1, 1]) {
      mbAmber.addCylinder(sx * 0.96, 3.12, -3.85, 0.11, 0.09, 0.26, 16, colGlowAmber, { groundY: 3.0, aoStrength: 0.04 });
      mbAmber.addBox(sx * 0.92, 0.98, 4.54, 0.34, 0.18, 0.05, colGlowAmber, { groundY: 0.8, aoStrength: 0.04 });
      mbRed.addBox(sx * 1.02, 2.72, -4.30, 0.18, 0.34, 0.05, colRed, { groundY: 2.5, aoStrength: 0.04 });
      mbAmber.addBox(sx * 1.02, 2.42, -4.30, 0.18, 0.16, 0.05, colGlowAmber, { groundY: 2.0, aoStrength: 0.04 });
    }
    childNodes.push(scene.addNode({ name: "Amber_Strobe_Beacons_And_Lights", mesh: grp.index }));
  }

  scene.addNode({ name: "CamionRecolector_Root", children: childNodes, isRoot: true, extras: { shardId: "V24", license: "MIT" } });
  const stats = scene.writeGlb(OUT_GLB);
  const manifest = {
    id: "V24", title: "Camión Recolector Residuos Tapatío", category: "vehicle", version: "1.0.0", license: "MIT",
    author: "gemini-web-swarm", glbFile: "V24_camion_recolector_tapatio.glb", builderScript: "build_V24.mjs",
    lat: 20.6822, lon: -103.3564, catedralOffsetM: [-925.3, 0.0, -606.7], yawDeg: 0.0,
    dimensionsM: { widthX: 2.6, heightY: 3.45, depthZ: 9.4 }, uiAccentHex: "#2D6A4F",
    parts: ["CamionRecolector_Root", "Triple_Axle_Chassis_And_Tires", "Sloped_Cab_And_Exhaust_Stacks", "Ribbed_Steel_Compactor_Body", "Rear_Hydraulic_Hopper_Tailgate", "Mechanical_Bin_Lifter_Arms", "Crew_Riding_Steps_And_Rails", "Amber_Strobe_Beacons_And_Lights"],
    stats,
  };
  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V24_camion_recolector_tapatio.glb:", JSON.stringify(stats));
}

buildCamionRecolector();
