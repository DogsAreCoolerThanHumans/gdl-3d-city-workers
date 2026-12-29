#!/usr/bin/env node
/**
 * Shard Builder: V01 — Camión Ruta 380 Periférico (Guadalajara, Jalisco)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Mechanical fidelity (Classic Guadalajara Mi Transporte / Ruta 380 Urban Bus):
 *   - 11.3 m long (+Z front), 2.55 m wide, 3.22 m tall; tires resting cleanly on Y = 0.000 m
 *   - Steel ladder chassis rails, axles, suspension packs, fuel tank, exhaust & wraparound bumpers
 *   - Beveled aerodynamic front cowl, sculpted wheel-arch flares, cream-ivory body with
 *     iconic Guadalajara crimson-red (#D94326) & tangerine-orange (#E88D2A) livery stripes
 *   - Split beveled front windshield with wipers, 6 framed side passenger bays with
 *     horizontal vent mullions, interior seat silhouettes, and rear window
 *   - Curbside (-X) twin-leaf bi-fold pneumatic front & rear doors with stepwells & grab rails
 *   - Streamlined rooftop HVAC condenser pod with grilles + dual emergency roof hatches
 *   - 6 lathe-profiled tires (2 steer front + 4 dual drive rear) with rims, hubs, 10 lug nuts
 *     per wheel & tubular twin-arm exterior mirrors
 *   - Warm amber LED destination sign ("RUTA 380"), quad headlamps, clearance & tail lights
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V01_camion_ruta_380_periferico.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

const TAU = Math.PI * 2;

/**
 * Horizontal lathe around the X-axis centered at (xCenter, cy, cz) for wheels/axles/tires.
 * profile: array of [radius, xOffset] going from -X to +X along axle.
 */
function addLatheAxisX(mb, xCenter, cy, cz, profile, segs, rgba, opts = {}) {
  const nSeg = Math.max(6, segs);
  const flip = Boolean(opts.flipNormals);
  for (let s = 0; s < profile.length - 1; s++) {
    const [r0, px0] = profile[s];
    const [r1, px1] = profile[s + 1];
    const dr = r1 - r0;
    const dx = px1 - px0;
    const segLen = Math.hypot(dr, dx);
    if (segLen < 1e-7) continue;

    let nr = dx / segLen;
    let nx = -dr / segLen;
    if (flip) {
      nr = -nr;
      nx = -nx;
    }

    const vStart0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r0 * ca;
      const z = cz + r0 * sa;
      const ny = nr * ca, nz = nr * sa;
      const ao = Math.max(0.45, Math.min(1.04, 0.72 + 0.30 * Math.min(1, y / 1.0) * (ny < -0.2 ? 0.78 : 1.0)));
      mb.addVertex(xCenter + px0, y, z, nx, ny, nz, i / nSeg, s * 0.25, shadeColor(rgba, ao));
    }
    const vStart1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r1 * ca;
      const z = cz + r1 * sa;
      const ny = nr * ca, nz = nr * sa;
      const ao = Math.max(0.45, Math.min(1.04, 0.72 + 0.30 * Math.min(1, y / 1.0) * (ny < -0.2 ? 0.78 : 1.0)));
      mb.addVertex(xCenter + px1, y, z, nx, ny, nz, i / nSeg, (s + 1) * 0.25, shadeColor(rgba, ao));
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (!flip) {
        if (deg0) mb.addTriangle(vStart0 + i, vStart1 + i + 1, vStart1 + i);
        else if (deg1) mb.addTriangle(vStart0 + i, vStart0 + i + 1, vStart1 + i);
        else mb.addQuad(vStart0 + i, vStart0 + i + 1, vStart1 + i + 1, vStart1 + i);
      } else {
        if (deg0) mb.addTriangle(vStart0 + i, vStart1 + i, vStart1 + i + 1);
        else if (deg1) mb.addTriangle(vStart0 + i, vStart1 + i, vStart0 + i + 1);
        else mb.addQuad(vStart0 + i, vStart1 + i, vStart1 + i + 1, vStart0 + i + 1);
      }
    }
  }
}

function buildBus380() {
  const scene = new GltfSceneBuilder("V01_Camion_Ruta_380_Periferico");

  const matBodyPaint = scene.addMaterial("Carroceria_Ruta380_Pintura", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.32,
  });
  const matTrimDark = scene.addMaterial("Chasis_Molduras_Negras", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.35,
    roughnessFactor: 0.62,
  });
  const matRubber = scene.addMaterial("Llantas_Caucho_Mate", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matChrome = scene.addMaterial("Rines_Cromo_Acero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.85,
    roughnessFactor: 0.24,
  });
  const matGlass = scene.addMaterial("Cristal_Polarizado_Bus", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.10,
  });
  const matAmberLED = scene.addMaterial("Letrero_Ruta380_Ambar", {
    baseColorFactor: [1, 0.85, 0.48, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.98, 0.56, 0.12],
  });
  const matHeadlamp = scene.addMaterial("Faros_Delanteros_Calidos", {
    baseColorFactor: [1, 0.96, 0.86, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.15,
    emissiveFactor: [0.95, 0.86, 0.66],
  });
  const matTailRed = scene.addMaterial("Calaveras_Rojas_LED", {
    baseColorFactor: [1, 0.24, 0.18, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.92, 0.14, 0.08],
  });

  const colIvory = hexToLinear("#F2EEE6");
  const colRed = hexToLinear("#D94326");
  const colOrange = hexToLinear("#E88D2A");
  const colDark = hexToLinear("#2C2B29");
  const colGray = hexToLinear("#5C5954");
  const colSteel = hexToLinear("#BDB8B0");
  const colGlass = hexToLinear("#242220");
  const colAmber = hexToLinear("#FFB74D");
  const colWarmWhite = hexToLinear("#FFF4DD");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Chassis_And_Undercarriage (Steel rails, axles, suspension, bumpers)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Chassis_And_Undercarriage");
    const mb = grp.addPrimitive(matTrimDark, "chassis_frame_bumpers");
    const mbChrome = grp.addPrimitive(matChrome, "exhaust_tank_hardware");

    // Twin longitudinal steel ladder frame rails (Y = 0.44 .. 0.68 m)
    for (const sx of [-1, 1]) {
      mb.addBox(sx * 0.56, 0.56, 0.0, 0.14, 0.22, 10.6, colDark, { groundY: 0.0, aoStrength: 0.42 });
    }
    // 8 Steel crossmembers tying ladder rails
    for (let i = 0; i < 8; i++) {
      const cz = -4.9 + i * 1.40;
      mb.addBox(0.0, 0.56, cz, 1.32, 0.16, 0.14, colDark, { groundY: 0.0, aoStrength: 0.42 });
    }
    // Front steer axle (z = +3.35) & Rear drive axle with differential pumpkin (z = -2.65)
    addLatheAxisX(mb, 0.0, 0.49, 3.35, [[0.07, -1.12], [0.07, 1.12]], 10, colGray);
    addLatheAxisX(mb, 0.0, 0.49, -2.65, [[0.09, -1.12], [0.09, -0.22], [0.22, -0.14], [0.22, 0.14], [0.09, 0.22], [0.09, 1.12]], 12, colGray);

    // Side diesel fuel tank (+X) & battery box + steel exhaust muffler pipe
    mbChrome.addBox(0.86, 0.56, 0.45, 0.52, 0.42, 1.55, colGray, { groundY: 0.0, aoStrength: 0.38 });
    mbChrome.addTube([
      [0.35, 0.46, -0.5],
      [0.42, 0.40, -3.8],
      [0.52, 0.36, -5.48],
    ], 0.055, 8, colSteel, { groundY: 0.0, aoStrength: 0.35 });

    // Sculpted wraparound Front & Rear heavy-duty bumpers
    mb.addBox(0.0, 0.56, 5.58, 2.54, 0.36, 0.30, colDark, { groundY: 0.0, aoStrength: 0.36 });
    mb.addBox(0.0, 0.58, -5.56, 2.54, 0.38, 0.28, colDark, { groundY: 0.0, aoStrength: 0.36 });
    // Recessed front license plate & tow hooks
    mbChrome.addBox(0.0, 0.55, 5.74, 0.38, 0.18, 0.04, colIvory, { groundY: 0.0, aoStrength: 0.22 });
    mbChrome.addBox(0.0, 0.58, -5.71, 0.38, 0.18, 0.04, colIvory, { groundY: 0.0, aoStrength: 0.22 });

    childNodes.push(scene.addNode({ name: "Chassis_And_Undercarriage", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Main_Body_And_Livery_Stripes (Sculpted bus body + Ruta 380 livery!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Main_Body_And_Livery_Stripes");
    const mbPaint = grp.addPrimitive(matBodyPaint, "bus_painted_shell");
    const mbTrim = grp.addPrimitive(matTrimDark, "bus_wheel_arches_grille");

    // Lower body skirt shell (Y = 0.64 .. 1.62 m)
    mbPaint.addBox(0.0, 1.13, 0.0, 2.48, 0.98, 10.96, colIvory, { groundY: 0.0, aoStrength: 0.32 });
    // Upper roof header shell & beveled roofline crown (Y = 2.62 .. 2.98 m)
    mbPaint.addBox(0.0, 2.74, -0.05, 2.46, 0.26, 10.76, colIvory, { groundY: 0.0, aoStrength: 0.18 });
    mbPaint.addBox(0.0, 2.92, -0.10, 2.22, 0.12, 10.42, shadeColor(colIvory, 0.98), { groundY: 0.0, aoStrength: 0.16 });

    // Beveled aerodynamic front nose cowl (z = +5.35 .. +5.62) & roof brow
    mbPaint.addBox(0.0, 1.08, 5.48, 2.42, 0.88, 0.32, colIvory, { groundY: 0.0, aoStrength: 0.30 });
    mbPaint.addBox(0.0, 2.74, 5.34, 2.38, 0.36, 0.38, colRed, { groundY: 0.0, aoStrength: 0.20 });

    // Rear engine bay fascia + louvered diesel radiator grille
    mbPaint.addBox(0.0, 1.65, -5.48, 2.46, 1.98, 0.24, colIvory, { groundY: 0.0, aoStrength: 0.28 });
    mbTrim.addBox(0.0, 1.24, -5.60, 1.68, 0.86, 0.08, colDark, { groundY: 0.0, aoStrength: 0.34 });
    for (let s = 0; s < 6; s++) {
      mbTrim.addBox(0.0, 0.92 + s * 0.13, -5.65, 1.56, 0.05, 0.05, colGray, { groundY: 0.0, aoStrength: 0.28 });
    }

    // Iconic Guadalajara Ruta 380 / Mi Transporte Bold Crimson & Tangerine Livery Stripes!
    for (const sx of [-1, 1]) {
      // Wide lower crimson stripe (Y = 0.88 .. 1.24 m)
      mbPaint.addBox(sx * 1.255, 1.06, -0.02, 0.035, 0.36, 10.92, colRed, { groundY: 0.0, aoStrength: 0.26 });
      // Crisp tangerine-orange accent band above crimson (Y = 1.26 .. 1.44 m)
      mbPaint.addBox(sx * 1.255, 1.35, -0.02, 0.035, 0.18, 10.92, colOrange, { groundY: 0.0, aoStrength: 0.24 });
      // Upper crimson roof accent pinstripe
      mbPaint.addBox(sx * 1.245, 2.72, -0.05, 0.035, 0.14, 10.74, colRed, { groundY: 0.0, aoStrength: 0.18 });
      // Black rubber side rub-rail molding along beltline
      mbTrim.addBox(sx * 1.265, 0.72, -0.02, 0.05, 0.09, 10.88, colDark, { groundY: 0.0, aoStrength: 0.34 });

      // Sculpted semicircular dark rubber wheel-arch fender flares (front z=+3.35, rear z=-2.65)
      for (const wz of [3.35, -2.65]) {
        const archPts = [];
        for (let i = 0; i <= 12; i++) {
          const a = (Math.PI * i) / 12;
          archPts.push([sx * 1.26, 0.49 + 0.58 * Math.sin(a), wz + 0.62 * Math.cos(a)]);
        }
        mbTrim.addTube(archPts, 0.065, 6, colDark, { groundY: 0.0, aoStrength: 0.32 });
      }
    }
    // Front wraparound crimson/orange livery nose chevron + radiator grille
    mbPaint.addBox(0.0, 1.10, 5.64, 2.38, 0.32, 0.04, colRed, { groundY: 0.0, aoStrength: 0.24 });
    mbPaint.addBox(0.0, 1.36, 5.63, 2.38, 0.16, 0.04, colOrange, { groundY: 0.0, aoStrength: 0.22 });
    mbTrim.addBox(0.0, 0.90, 5.65, 1.45, 0.24, 0.05, colDark, { groundY: 0.0, aoStrength: 0.30 });

    // Window pillar uprights (A, B, C, D, E, F, G, H pillars) giving genuine cabin depth
    const pillarZs = [-5.42, -3.95, -2.42, -0.88, 0.66, 2.20, 3.74, 5.22];
    for (const pz of pillarZs) {
      for (const sx of [-1, 1]) {
        mbPaint.addBox(sx * 1.21, 2.12, pz, 0.12, 1.06, 0.18, colIvory, { groundY: 0.0, aoStrength: 0.24 });
      }
    }

    childNodes.push(scene.addNode({ name: "Main_Body_And_Livery_Stripes", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Windshield_And_Side_Windows (Panoramic windshield, mullions & seats)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Windshield_And_Side_Windows");
    const mbGlass = grp.addPrimitive(matGlass, "bus_glazed_windows");
    const mbTrim = grp.addPrimitive(matTrimDark, "window_frames_wipers_seats");

    // Sloped split panoramic front windshield (Y = 1.52 .. 2.54 m, z = +5.46 -> +5.28)
    mbGlass.addFlatQuad(
      [-1.16, 1.52, 5.54],
      [1.16, 1.52, 5.54],
      [1.14, 2.52, 5.36],
      [-1.14, 2.52, 5.36],
      colGlass,
      { groundY: 0.0, aoStrength: 0.18 }
    );
    // Center rubber windshield divider mullion + dual windshield wipers
    mbTrim.addTube([[0.0, 1.50, 5.56], [0.0, 2.54, 5.38]], 0.032, 5, colDark);
    for (const wx of [-0.55, 0.55]) {
      mbTrim.addTube([[wx, 1.55, 5.56], [wx + 0.28, 1.98, 5.49], [wx + 0.56, 2.18, 5.45]], 0.018, 4, colDark);
    }

    // Recessed smoked side window band (6 passenger bays + driver bay)
    mbGlass.addBox(1.18, 2.10, -0.08, 0.08, 0.98, 10.48, colGlass, { groundY: 0.0, aoStrength: 0.20 });
    mbGlass.addBox(-1.18, 2.10, -0.45, 0.08, 0.98, 7.65, colGlass, { groundY: 0.0, aoStrength: 0.20 });
    // Rear smoked transom window
    mbGlass.addBox(0.0, 2.24, -5.54, 2.18, 0.72, 0.08, colGlass, { groundY: 0.0, aoStrength: 0.20 });

    // Horizontal sliding-vent mullions & black rubber window gaskets along both flanks
    for (const sx of [-1, 1]) {
      mbTrim.addBox(sx * 1.23, 2.28, -0.10, 0.04, 0.045, 10.50, colDark, { groundY: 0.0, aoStrength: 0.24 });
      mbTrim.addBox(sx * 1.23, 1.62, -0.10, 0.05, 0.055, 10.52, colDark, { groundY: 0.0, aoStrength: 0.26 });
      mbTrim.addBox(sx * 1.23, 2.59, -0.10, 0.05, 0.055, 10.52, colDark, { groundY: 0.0, aoStrength: 0.22 });
    }

    // Interior passenger seat silhouettes + driver cockpit dashboard (visible behind glazing!)
    mbTrim.addBox(0.55, 1.48, 4.75, 1.15, 0.55, 0.65, colGray, { groundY: 0.0, aoStrength: 0.34 });
    for (let row = 0; row < 8; row++) {
      const rz = -4.2 + row * 1.08;
      for (const sx of [-0.72, 0.72]) {
        mbTrim.addBox(sx, 1.62, rz, 0.74, 0.54, 0.14, shadeColor(colOrange, 0.58), { groundY: 0.0, aoStrength: 0.36 });
      }
    }

    childNodes.push(scene.addNode({ name: "Windshield_And_Side_Windows", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Front_And_Rear_Folding_Doors (Curbside -X pneumatic bi-fold doors)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Front_And_Rear_Folding_Doors");
    const mbFrame = grp.addPrimitive(matTrimDark, "folding_door_frames");
    const mbGlass = grp.addPrimitive(matGlass, "folding_door_glass");
    const mbChrome = grp.addPrimitive(matChrome, "door_grab_rails");

    // Curbside (-X when facing +Z) front entry door (z = +4.48) & rear exit door (z = -4.58)
    for (const dz of [4.48, -4.58]) {
      // Recessed dark stepwell box
      mbFrame.addBox(-1.14, 0.72, dz, 0.36, 0.56, 1.06, colDark, { groundY: 0.0, aoStrength: 0.40 });
      // Twin bi-fold door leaves with center vertical rubber weatherseal
      for (const leafOff of [-0.25, 0.25]) {
        mbFrame.addBox(-1.24, 1.58, dz + leafOff, 0.06, 1.94, 0.46, colGray, { groundY: 0.0, aoStrength: 0.28 });
        // Upper & lower split door window panes
        mbGlass.addBox(-1.26, 2.04, dz + leafOff, 0.03, 0.78, 0.34, colGlass, { groundY: 0.0, aoStrength: 0.20 });
        mbGlass.addBox(-1.26, 1.12, dz + leafOff, 0.03, 0.68, 0.34, colGlass, { groundY: 0.0, aoStrength: 0.24 });
      }
      // Interior chrome boarding stanchion / grab rail
      mbChrome.addCylinder(-0.92, 0.52, dz + 0.42, 0.022, 0.022, 2.05, 8, colSteel, { groundY: 0.0, aoStrength: 0.24 });
    }

    childNodes.push(scene.addNode({ name: "Front_And_Rear_Folding_Doors", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Rooftop_AC_Unit_And_Vents (Streamlined HVAC condenser pod + hatches)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rooftop_AC_Unit_And_Vents");
    const mbPaint = grp.addPrimitive(matBodyPaint, "rooftop_ac_shroud");
    const mbTrim = grp.addPrimitive(matTrimDark, "rooftop_ac_grilles_hatches");

    // Main sculpted streamlined HVAC shroud (Y = 2.96 .. 3.24 m, z = -1.6 .. +2.2)
    mbPaint.addBox(0.0, 3.09, 0.30, 1.88, 0.24, 3.65, colIvory, { groundY: 2.9, aoStrength: 0.18 });
    mbPaint.addBox(0.0, 3.20, 0.30, 1.62, 0.08, 3.25, shadeColor(colIvory, 0.96), { groundY: 2.9, aoStrength: 0.16 });
    // Tapered front & rear HVAC fairings
    mbPaint.addBox(0.0, 3.05, 2.26, 1.72, 0.16, 0.42, colRed, { groundY: 2.9, aoStrength: 0.18 });
    mbPaint.addBox(0.0, 3.05, -1.66, 1.72, 0.16, 0.42, colGray, { groundY: 2.9, aoStrength: 0.20 });

    // Dual condenser fan grilles recessed on top of AC pod
    for (const fz of [-0.55, 1.15]) {
      mbTrim.addCylinder(0.0, 3.23, fz, 0.56, 0.56, 0.04, 16, colDark, { groundY: 2.9, aoStrength: 0.22 });
      mbTrim.addRing(0.0, 3.24, fz, 0.34, 0.42, 0.03, 16, colGray, { groundY: 2.9, aoStrength: 0.18 });
    }
    // Dual emergency roof escape hatches (front & rear)
    for (const hz of [3.65, -3.55]) {
      mbTrim.addBox(0.0, 3.02, hz, 0.88, 0.10, 0.78, colGray, { groundY: 2.9, aoStrength: 0.20 });
      mbPaint.addBox(0.0, 3.08, hz, 0.94, 0.05, 0.84, colIvory, { groundY: 2.9, aoStrength: 0.16 });
    }
    // Whip radio antenna on forward roof
    mbTrim.addCylinder(0.72, 2.96, 4.65, 0.012, 0.005, 0.42, 6, colDark, { groundY: 2.9, aoStrength: 0.16 });

    childNodes.push(scene.addNode({ name: "Rooftop_AC_Unit_And_Vents", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Wheels_Tires_And_Mirrors (6 lathe-profiled wheels resting at Y=0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Wheels_Tires_And_Mirrors");
    const mbTire = grp.addPrimitive(matRubber, "bus_rubber_tires");
    const mbRim = grp.addPrimitive(matChrome, "bus_steel_rims_lugs");
    const mbMirror = grp.addPrimitive(matTrimDark, "bus_side_mirrors");

    const wheelR = 0.49; // Exact wheel radius -> bottom rests at Y = 0.000 m!
    const addSingleTire = (xPos, zPos, width, showOuterSide) => {
      const hw = width * 0.5;
      // Rounded-shoulder rubber tire lathe profile along X-axis
      addLatheAxisX(mbTire, xPos, wheelR, zPos, [
        [0.28, -hw],
        [0.44, -hw],
        [wheelR, -hw * 0.82],
        [wheelR, hw * 0.82],
        [0.44, hw],
        [0.28, hw],
      ], 24, colDark);
      // Recessed heavy-duty steel wheel rim + hub cap
      const dir = showOuterSide; // +1 for +X outer face, -1 for -X outer face
      addLatheAxisX(mbRim, xPos, wheelR, zPos, [
        [0.00, -hw * 0.65],
        [0.29, -hw * 0.65],
        [0.29, hw * 0.65],
        [0.14, hw * 0.65],
        [0.12, hw * 0.82 * dir],
        [0.00, hw * 0.84 * dir],
      ], 20, colSteel);
      // 10 Lug nuts around wheel hub face
      const lugX = xPos + dir * (hw * 0.68);
      for (let k = 0; k < 10; k++) {
        const a = (TAU * k) / 10;
        mbRim.addSphere(lugX, wheelR + 0.185 * Math.cos(a), zPos + 0.185 * Math.sin(a), 0.025, 0.020, 0.020, 4, 6, colGray, { groundY: 0.0, aoStrength: 0.22 });
      }
    };

    // 2 Front steer wheels (z = +3.35)
    addSingleTire(1.06, 3.35, 0.30, 1);
    addSingleTire(-1.06, 3.35, 0.30, -1);

    // 4 Dual rear drive wheels (z = -2.65: outer + inner on both sides!)
    addSingleTire(1.08, -2.65, 0.26, 1);
    addSingleTire(0.76, -2.65, 0.26, 1);
    addSingleTire(-1.08, -2.65, 0.26, -1);
    addSingleTire(-0.76, -2.65, 0.26, -1);

    // Twin tubular steel exterior side-mirror arms & housings extending from front A-pillars
    for (const sx of [-1, 1]) {
      mbMirror.addTube([
        [sx * 1.22, 2.38, 5.26],
        [sx * 1.44, 2.42, 5.56],
        [sx * 1.46, 2.18, 5.66],
      ], 0.022, 6, colDark, { groundY: 0.0, aoStrength: 0.22 });
      mbMirror.addTube([
        [sx * 1.22, 1.88, 5.34],
        [sx * 1.46, 1.98, 5.64],
      ], 0.020, 6, colDark, { groundY: 0.0, aoStrength: 0.24 });
      // Mirror shell housing + reflective backing
      mbMirror.addBox(sx * 1.47, 2.12, 5.68, 0.10, 0.42, 0.16, colDark, { groundY: 0.0, aoStrength: 0.20 });
      mbRim.addBox(sx * 1.47, 2.12, 5.59, 0.08, 0.36, 0.03, colSteel, { groundY: 0.0, aoStrength: 0.16 });
    }

    childNodes.push(scene.addNode({ name: "Wheels_Tires_And_Mirrors", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Headlights_Taillights_And_Route_Sign (Warm amber LED sign + lights)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Headlights_Taillights_And_Route_Sign");
    const mbAmber = grp.addPrimitive(matAmberLED, "route_sign_amber_markers");
    const mbHead = grp.addPrimitive(matHeadlamp, "front_quad_headlamps");
    const mbTail = grp.addPrimitive(matTailRed, "rear_tail_brake_lights");
    const mbTrim = grp.addPrimitive(matTrimDark, "light_bezels");

    // Illuminated Warm Amber LED Destination Sign Box above windshield ("RUTA 380")
    mbTrim.addBox(0.0, 2.66, 5.44, 1.86, 0.28, 0.12, colDark, { groundY: 0.0, aoStrength: 0.20 });
    mbAmber.addBox(0.0, 2.66, 5.51, 1.66, 0.16, 0.04, colAmber, { groundY: 0.0, aoStrength: 0.04 });

    // Quad Front Headlamps + Amber Turn Signals + Lower Fog Lamps
    for (const sx of [-1, 1]) {
      mbTrim.addBox(sx * 0.92, 0.88, 5.64, 0.46, 0.20, 0.06, colDark, { groundY: 0.0, aoStrength: 0.26 });
      mbHead.addBox(sx * 0.84, 0.88, 5.68, 0.22, 0.14, 0.04, colWarmWhite, { groundY: 0.0, aoStrength: 0.04 });
      mbAmber.addBox(sx * 1.06, 0.88, 5.68, 0.14, 0.14, 0.04, colAmber, { groundY: 0.0, aoStrength: 0.04 });
      // Lower bumper fog lamp
      mbHead.addSphere(sx * 0.94, 0.56, 5.73, 0.07, 0.07, 0.04, 6, 8, colWarmWhite, { groundY: 0.0, aoStrength: 0.04 });

      // Side amber clearance marker lights
      for (const mz of [-4.6, -1.6, 1.4, 4.4]) {
        mbAmber.addBox(sx * 1.27, 0.72, mz, 0.03, 0.05, 0.12, colAmber, { groundY: 0.0, aoStrength: 0.05 });
      }

      // Stacked Rear Crimson/Amber Tail & Brake Lamp Clusters
      mbTrim.addBox(sx * 1.04, 1.24, -5.60, 0.24, 0.64, 0.08, colDark, { groundY: 0.0, aoStrength: 0.26 });
      mbTail.addBox(sx * 1.04, 1.38, -5.65, 0.16, 0.24, 0.04, colRed, { groundY: 0.0, aoStrength: 0.04 });
      mbAmber.addBox(sx * 1.04, 1.12, -5.65, 0.16, 0.16, 0.04, colAmber, { groundY: 0.0, aoStrength: 0.04 });
      // Upper rear red roof clearance beacons
      mbTail.addBox(sx * 0.98, 2.78, -5.54, 0.14, 0.08, 0.06, colRed, { groundY: 0.0, aoStrength: 0.04 });
    }
    // Front roof amber clearance marker cluster
    for (const mx of [-0.95, -0.25, 0.0, 0.25, 0.95]) {
      mbAmber.addBox(mx, 2.88, 5.42, 0.09, 0.06, 0.06, colAmber, { groundY: 0.0, aoStrength: 0.04 });
    }

    childNodes.push(scene.addNode({ name: "Headlights_Taillights_And_Route_Sign", mesh: grp.index }));
  }

  scene.addNode({
    name: "Bus380_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "V01",
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "V01",
    title: "Camión Ruta 380 Periférico",
    category: "vehicle",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "V01_camion_ruta_380_periferico.glb",
    builderScript: "build_V01.mjs",
    lat: 20.67425,
    lon: -103.38610,
    catedralOffsetM: [-4013.0, 0.0, 273.5],
    yawDeg: 90.0,
    dimensionsM: {
      widthX: 2.6,
      heightY: 3.25,
      depthZ: 11.4,
    },
    uiAccentHex: "#FF6B00",
    parts: [
      "Bus380_Root",
      "Chassis_And_Undercarriage",
      "Main_Body_And_Livery_Stripes",
      "Windshield_And_Side_Windows",
      "Front_And_Rear_Folding_Doors",
      "Rooftop_AC_Unit_And_Vents",
      "Wheels_Tires_And_Mirrors",
      "Headlights_Taillights_And_Route_Sign",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V01_camion_ruta_380_periferico.glb:", JSON.stringify(stats));
}

buildBus380();
