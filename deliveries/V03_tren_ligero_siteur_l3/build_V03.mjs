#!/usr/bin/env node
/**
 * Shard Builder: V03 — Tren Ligero SITEUR Línea 3 (Alstom Metropolis Guadalajara)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Mechanical fidelity (Alstom Metropolis 9000 Guadalajara SITEUR L3 Trainset):
 *   - Grounded 29 m ballasted concrete-sleeper rail track plinth (Y = 0.000 m, standard 1.435 m gauge)
 *   - Aerodynamic sloped Alstom lead & tail cab cars with crisp pearl-white, crimson & warm-gold livery
 *   - Articulated center passenger coach + ribbed rubber inter-car gangway bellows
 *   - 4 Detailed steel rail bogie trucks with coil springs, side frames & 16 flanged steel rail wheels
 *   - Rooftop diamond/single-arm high-voltage pantograph with ceramic insulators & sleek HVAC fairings
 *   - Panoramic sloped cab windshields, flush side passenger windows, sliding doors & LED headlamps
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V03_tren_ligero_siteur_l3.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");

const TAU = Math.PI * 2;

function addLatheAxisX(mb, xCenter, cy, cz, profile, segs, rgba) {
  const nSeg = Math.max(6, segs);
  for (let s = 0; s < profile.length - 1; s++) {
    const [r0, px0] = profile[s];
    const [r1, px1] = profile[s + 1];
    const dr = r1 - r0;
    const dx = px1 - px0;
    const segLen = Math.hypot(dr, dx);
    if (segLen < 1e-7) continue;
    const nr = dx / segLen;
    const nx = -dr / segLen;

    const v0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r0 * ca;
      const ao = Math.max(0.45, Math.min(1.04, 0.72 + 0.30 * Math.min(1, y / 1.2)));
      mb.addVertex(xCenter + px0, y, cz + r0 * sa, nx, nr * ca, nr * sa, i / nSeg, s * 0.25, shadeColor(rgba, ao));
    }
    const v1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r1 * ca;
      const ao = Math.max(0.45, Math.min(1.04, 0.72 + 0.30 * Math.min(1, y / 1.2)));
      mb.addVertex(xCenter + px1, y, cz + r1 * sa, nx, nr * ca, nr * sa, i / nSeg, (s + 1) * 0.25, shadeColor(rgba, ao));
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addQuad(v0 + i, v0 + i + 1, v1 + i + 1, v1 + i);
    }
  }
}

function buildSiteurL3() {
  const scene = new GltfSceneBuilder("V03_Tren_Ligero_SITEUR_L3");

  const matBody = scene.addMaterial("Carroceria_Alstom_L3", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.24,
  });
  const matSteel = scene.addMaterial("Acero_Bogies_Rieles", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.30,
  });
  const matBallast = scene.addMaterial("Balasto_Durmientes_Via", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.90,
  });
  const matDark = scene.addMaterial("Fuelle_Marco_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.64,
  });
  const matGlass = scene.addMaterial("Cristal_Cabina_L3", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.08,
  });
  const matAmberLED = scene.addMaterial("LED_Ruta_Ambar_L3", {
    baseColorFactor: [1, 0.86, 0.48, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.58, 0.14],
  });
  const matHeadlamp = scene.addMaterial("Faros_Cabina_L3", {
    baseColorFactor: [1, 0.96, 0.88, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.96, 0.88, 0.72],
  });

  const colPearl = hexToLinear("#F2F0EC");
  const colCrimson = hexToLinear("#B8432E");
  const colGold = hexToLinear("#D8914E");
  const colDark = hexToLinear("#2C2C2A");
  const colGray = hexToLinear("#686663");
  const colSteel = hexToLinear("#B8B5AE");
  const colBallast = hexToLinear("#7E766C");
  const colGlass = hexToLinear("#201E1D");
  const colAmber = hexToLinear("#FFB74D");
  const colWarmWhite = hexToLinear("#FFF4DD");

  const childNodes = [];
  const railTopY = 0.34;

  // -------------------------------------------------------------------------
  // 1. Ballasted_Rail_Track_Plinth (Grounded at Y = 0.000 m, 1.435 m gauge)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Ballasted_Rail_Track_Plinth");
    const mbBed = grp.addPrimitive(matBallast, "ballast_concrete_sleepers");
    const mbRail = grp.addPrimitive(matSteel, "steel_rails_1435mm");

    // Tapered gravel ballast plinth grounded at Y = 0.000 m (length 29.0 m)
    mbBed.addBox(0.0, 0.08, 0.0, 2.90, 0.16, 29.0, colBallast, { groundY: 0.0, aoStrength: 0.28 });
    mbBed.addBox(0.0, 0.19, 0.0, 2.46, 0.08, 28.8, shadeColor(colBallast, 1.06), { groundY: 0.0, aoStrength: 0.24 });

    // 42 Prestressed concrete sleepers (durmientes) + steel Pandrol rail fastening clips
    for (let i = 0; i < 42; i++) {
      const sz = -13.94 + i * 0.68;
      mbBed.addBox(0.0, 0.22, sz, 2.36, 0.10, 0.22, colGray, { groundY: 0.0, aoStrength: 0.28 });
      for (const sx of [-0.718, 0.718]) {
        mbRail.addBox(sx - 0.075, 0.27, sz, 0.05, 0.04, 0.10, colDark, { groundY: 0.0 });
        mbRail.addBox(sx + 0.075, 0.27, sz, 0.05, 0.04, 0.10, colDark, { groundY: 0.0 });
      }
    }
    // Dual Vignoles steel rails at standard gauge (±0.718 m -> top at Y = 0.34 m)
    for (const sx of [-0.718, 0.718]) {
      mbRail.addBox(sx, 0.30, 0.0, 0.075, 0.09, 28.9, colSteel, { groundY: 0.0, aoStrength: 0.22 });
      mbRail.addBox(sx, 0.25, 0.0, 0.14, 0.03, 28.9, colGray, { groundY: 0.0, aoStrength: 0.28 });
    }

    childNodes.push(scene.addNode({ name: "Ballasted_Rail_Track_Plinth", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Lead_Cab_Aerodynamic_Car (Both aerodynamic end cars: +Z Lead & -Z Tail)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Lead_Cab_Aerodynamic_Car");
    const mbBody = grp.addPrimitive(matBody, "lead_tail_cab_shells");
    const mbDark = grp.addPrimitive(matDark, "cab_skirts_couplers");

    for (const dir of [1, -1]) {
      const zCenter = dir * 8.65;
      // Main carbody lower hull (Y = 1.05 .. 1.98 m) & roof crown (Y = 3.05 .. 3.48 m)
      mbBody.addBox(0.0, 1.52, zCenter, 2.74, 0.94, 8.60, colPearl, { groundY: 0.34, aoStrength: 0.28 });
      mbBody.addBox(0.0, 3.24, zCenter, 2.66, 0.38, 8.50, colPearl, { groundY: 0.34, aoStrength: 0.16 });
      mbBody.addBox(0.0, 3.45, zCenter, 2.36, 0.12, 8.20, shadeColor(colPearl, 0.96), { groundY: 0.34, aoStrength: 0.14 });

      // Aerodynamic sloped Alstom cab nose cone extending from z = ±12.95 -> ±14.22 m
      const zNose0 = dir * 12.95;
      const zNose1 = dir * 13.85;
      const zTip = dir * 14.22;
      mbBody.addBox(0.0, 1.46, zNose0 + dir * 0.45, 2.58, 0.86, 0.92, colPearl, { groundY: 0.34, aoStrength: 0.26 });
      mbBody.addBox(0.0, 1.38, zNose1 + dir * 0.18, 2.26, 0.72, 0.44, colCrimson, { groundY: 0.34, aoStrength: 0.26 });
      // Sculpted lower dark rail cowcatcher skirt + automatic Scharfenberg coupler
      mbDark.addBox(0.0, 0.94, zNose1, 2.36, 0.36, 0.62, colDark, { groundY: 0.34, aoStrength: 0.36 });
      mbDark.addBox(0.0, 1.06, zTip + dir * 0.12, 0.34, 0.24, 0.36, colGray, { groundY: 0.34, aoStrength: 0.30 });

      // SITEUR L3 Signature Crimson & Warm-Gold horizontal flank livery stripes
      for (const sx of [-1, 1]) {
        mbBody.addBox(sx * 1.385, 1.48, zCenter, 0.03, 0.22, 8.55, colCrimson, { groundY: 0.34, aoStrength: 0.24 });
        mbBody.addBox(sx * 1.385, 1.72, zCenter, 0.03, 0.14, 8.55, colGold, { groundY: 0.34, aoStrength: 0.22 });
        mbDark.addBox(sx * 1.38, 1.08, zCenter, 0.05, 0.16, 8.50, colDark, { groundY: 0.34, aoStrength: 0.34 });
      }
    }

    childNodes.push(scene.addNode({ name: "Lead_Cab_Aerodynamic_Car", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Center_Coach_And_Gangways (Center passenger coach + 2 articulated gangways)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Center_Coach_And_Gangways");
    const mbBody = grp.addPrimitive(matBody, "center_coach_body");
    const mbDark = grp.addPrimitive(matDark, "intercar_gangway_bellows");

    // Center articulated carbody (z = -3.75 .. +3.75 m)
    mbBody.addBox(0.0, 1.52, 0.0, 2.74, 0.94, 7.50, colPearl, { groundY: 0.34, aoStrength: 0.28 });
    mbBody.addBox(0.0, 3.24, 0.0, 2.66, 0.38, 7.45, colPearl, { groundY: 0.34, aoStrength: 0.16 });
    mbBody.addBox(0.0, 3.45, 0.0, 2.36, 0.12, 7.20, shadeColor(colPearl, 0.96), { groundY: 0.34, aoStrength: 0.14 });

    for (const sx of [-1, 1]) {
      mbBody.addBox(sx * 1.385, 1.48, 0.0, 0.03, 0.22, 7.45, colCrimson, { groundY: 0.34, aoStrength: 0.24 });
      mbBody.addBox(sx * 1.385, 1.72, 0.0, 0.03, 0.14, 7.45, colGold, { groundY: 0.34, aoStrength: 0.22 });
      mbDark.addBox(sx * 1.38, 1.08, 0.0, 0.05, 0.16, 7.40, colDark, { groundY: 0.34, aoStrength: 0.34 });
    }

    // Two ribbed rubber articulated inter-car gangways at z = -4.05 m and z = +4.05 m
    for (const gz of [-4.05, 4.05]) {
      for (let i = 0; i < 6; i++) {
        const pz = gz - 0.30 + i * 0.12;
        const outer = i % 2 === 0;
        mbDark.addBox(0.0, 2.24, pz, outer ? 2.52 : 2.36, outer ? 2.36 : 2.24, 0.09, outer ? colDark : colGray, { groundY: 0.34, aoStrength: 0.32 });
      }
    }

    childNodes.push(scene.addNode({ name: "Center_Coach_And_Gangways", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Bogies_And_Steel_Wheels (4 detailed rail bogies, 16 flanged steel wheels!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Bogies_And_Steel_Wheels");
    const mbSteel = grp.addPrimitive(matSteel, "bogies_flanged_steel_wheels");
    const mbDark = grp.addPrimitive(matDark, "bogie_frames_springs");

    const wheelR = 0.42; // Flanged metro steel wheel resting cleanly on railTopY = 0.34 m!
    const wheelCy = railTopY + wheelR;

    const bogieZs = [-10.6, -5.6, 5.6, 10.6];
    for (const bz of bogieZs) {
      // Heavy steel bogie H-frame sidebeams, bolster & under-car traction motor drums
      mbDark.addBox(0.0, wheelCy + 0.12, bz, 1.88, 0.24, 2.35, colDark, { groundY: 0.34, aoStrength: 0.36 });
      for (const sx of [-0.98, 0.98]) {
        mbDark.addBox(sx, wheelCy + 0.06, bz, 0.16, 0.22, 2.24, colGray, { groundY: 0.34, aoStrength: 0.32 });
        // Twin secondary pneumatic air-spring bellows & vertical shock dampers
        mbDark.addLathe(
          sx, wheelCy + 0.14, bz,
          [[0.18, 0.0], [0.22, 0.07], [0.17, 0.14], [0.22, 0.21], [0.18, 0.28]],
          16,
          colDark,
          { groundY: 0.34 }
        );
        mbSteel.addCylinder(sx * 1.06, wheelCy + 0.08, bz + 0.34, 0.032, 0.032, 0.38, 8, colCrimson, { groundY: 0.34 });
        mbSteel.addCylinder(sx * 1.06, wheelCy + 0.08, bz - 0.34, 0.032, 0.032, 0.38, 8, colCrimson, { groundY: 0.34 });
      }
      // 2 Axles per bogie (4 flanged steel wheels + brake discs + axle-box journals per bogie!)
      for (const dz of [-0.88, 0.88]) {
        const az = bz + dz;
        addLatheAxisX(mbSteel, 0.0, wheelCy, az, [[0.075, -0.96], [0.075, 0.96]], 14, colGray);
        // Twin axle-mounted ventilated steel brake discs
        for (const bdx of [-0.36, 0.36]) {
          addLatheAxisX(mbSteel, bdx, wheelCy, az, [[0.08, -0.025], [0.29, -0.025], [0.29, 0.025], [0.08, 0.025]], 20, colSteel);
        }
        for (const sx of [-1, 1]) {
          const wx = sx * 0.72;
          // Authentic flanged metro rail wheel with recessed web dish & hub
          addLatheAxisX(mbSteel, wx, wheelCy, az, [
            [0.14, -0.07],
            [0.24, -0.06],
            [0.34, -0.045],
            [wheelR, -0.07],
            [wheelR, 0.04],
            [wheelR + 0.035, 0.05 * (-sx) + 0.05],
            [0.34, 0.045],
            [0.14, 0.07],
          ], 26, colSteel);
          // Outer axle-box journal bearing cap + twin primary coil spring sleeves
          mbDark.addBox(sx * 0.96, wheelCy, az, 0.16, 0.24, 0.24, colDark, { groundY: 0.34 });
          mbSteel.addCylinder(sx * 0.96, wheelCy + 0.10, az - 0.15, 0.055, 0.055, 0.18, 10, colGold, { groundY: 0.34 });
          mbSteel.addCylinder(sx * 0.96, wheelCy + 0.10, az + 0.15, 0.055, 0.055, 0.18, 10, colGold, { groundY: 0.34 });
        }
      }
    }

    childNodes.push(scene.addNode({ name: "Bogies_And_Steel_Wheels", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Rooftop_Pantograph_And_HVAC (High-voltage diamond pantograph + HVAC pods)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rooftop_Pantograph_And_HVAC");
    const mbBody = grp.addPrimitive(matBody, "rooftop_hvac_fairings");
    const mbSteel = grp.addPrimitive(matSteel, "pantograph_arms_collector");
    const mbDark = grp.addPrimitive(matDark, "ceramic_insulators_grilles");

    // 3 Sleek rooftop HVAC equipment fairings with louvered intake slats & condenser fans
    for (const cz of [-8.8, 0.0, 8.8]) {
      mbBody.addBox(0.0, 3.60, cz, 2.04, 0.24, 4.4, colPearl, { groundY: 3.4, aoStrength: 0.16 });
      mbBody.addBox(0.0, 3.72, cz, 1.76, 0.08, 3.9, colGold, { groundY: 3.4, aoStrength: 0.14 });
      mbDark.addBox(0.0, 3.62, cz, 1.48, 0.26, 2.8, colGray, { groundY: 3.4, aoStrength: 0.20 });
      // Twin recessed rooftop condenser fan grilles per HVAC pod
      for (const fz of [-0.75, 0.75]) {
        mbDark.addRing(0.0, 3.75, cz + fz, 0.32, 0.44, 0.04, 18, colDark, { groundY: 3.5 });
      }
    }

    // Articulated Diamond High-Voltage Pantograph mounted on center coach roof (z = +2.85)
    const pz = 2.85;
    // 4 Ribbed porcelain ceramic insulator stacks (lathed petticoat sheds!)
    for (const sx of [-0.52, 0.52]) {
      for (const sz of [-0.42, 0.42]) {
        mbDark.addLathe(
          sx, 3.48, pz + sz,
          [
            [0.085, 0.00], [0.055, 0.04], [0.092, 0.08], [0.055, 0.12],
            [0.092, 0.16], [0.055, 0.20], [0.080, 0.24],
          ],
          14,
          colCrimson,
          { groundY: 3.4 }
        );
      }
    }
    mbSteel.addBox(0.0, 3.74, pz, 1.18, 0.08, 0.94, colGray, { groundY: 3.4, aoStrength: 0.18 });
    // Lower & upper articulated pantograph arms + cross-ties + pneumatic actuator cylinder
    for (const sx of [-0.36, 0.36]) {
      mbSteel.addTube([
        [sx, 3.78, pz - 0.32],
        [sx * 0.72, 4.04, pz + 0.52],
        [sx * 0.85, 4.26, pz - 0.12],
      ], 0.030, 8, colCrimson, { groundY: 3.6, aoStrength: 0.14 });
      // Rear stabilizing balance rod
      mbSteel.addTube([
        [sx * 0.55, 3.78, pz + 0.24],
        [sx * 0.72, 4.04, pz + 0.52],
      ], 0.018, 6, colSteel, { groundY: 3.6 });
    }
    mbSteel.addTube([[-0.30, 4.04, pz + 0.52], [0.30, 4.04, pz + 0.52]], 0.024, 8, colSteel, { groundY: 3.6 });
    // Dual carbon collector bow contact strips with curved end horns
    for (const dz of [-0.24, 0.0]) {
      mbSteel.addTube([
        [-0.96, 4.22, pz + dz],
        [-0.80, 4.30, pz + dz],
        [0.80, 4.30, pz + dz],
        [0.96, 4.22, pz + dz],
      ], 0.026, 8, colSteel, { groundY: 4.0, aoStrength: 0.12 });
    }

    childNodes.push(scene.addNode({ name: "Rooftop_Pantograph_And_HVAC", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Glazed_Doors_Windows_And_Headlamps (Panoramic cab glass, doors & lights)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Glazed_Doors_Windows_And_Headlamps");
    const mbGlass = grp.addPrimitive(matGlass, "train_windows_windshields");
    const mbDark = grp.addPrimitive(matDark, "door_frames_mullions");
    const mbAmber = grp.addPrimitive(matAmberLED, "cab_destination_led");
    const mbHead = grp.addPrimitive(matHeadlamp, "cab_led_headlamps");

    // Sloped panoramic windshields, amber destination boards & twin LED headlamp clusters on BOTH cabs
    for (const dir of [1, -1]) {
      const zBot = dir * 13.94;
      const zTop = dir * 13.02;
      if (dir > 0) {
        mbGlass.addFlatQuad([-1.14, 1.88, zBot], [1.14, 1.88, zBot], [1.10, 3.16, zTop], [-1.10, 3.16, zTop], colGlass);
      } else {
        mbGlass.addFlatQuad([1.14, 1.88, zBot], [-1.14, 1.88, zBot], [-1.10, 3.16, zTop], [1.10, 3.16, zTop], colGlass);
      }
      // Illuminated warm amber LED destination display ("LÍNEA 3 — ARCOS DE ZAPOPAN")
      mbAmber.addBox(0.0, 3.04, zTop + dir * 0.14, 1.48, 0.18, 0.06, colAmber, { groundY: 2.5, aoStrength: 0.04 });
      // Twin futuristic Alstom LED headlamp clusters
      for (const sx of [-0.88, 0.88]) {
        mbHead.addBox(sx, 1.50, zBot + dir * 0.12, 0.34, 0.16, 0.06, colWarmWhite, { groundY: 1.0, aoStrength: 0.04 });
      }
    }

    // Continuous flush side smoked window bands + 6 pairs of wide metro sliding passenger doors!
    const doorZs = [-10.6, -6.6, -1.9, 1.9, 6.6, 10.6];
    for (const sx of [-1, 1]) {
      mbGlass.addBox(sx * 1.34, 2.52, 8.65, 0.08, 1.06, 8.35, colGlass, { groundY: 0.34, aoStrength: 0.20 });
      mbGlass.addBox(sx * 1.34, 2.52, 0.0, 0.08, 1.06, 7.25, colGlass, { groundY: 0.34, aoStrength: 0.20 });
      mbGlass.addBox(sx * 1.34, 2.52, -8.65, 0.08, 1.06, 8.35, colGlass, { groundY: 0.34, aoStrength: 0.20 });

      for (const dz of doorZs) {
        mbDark.addBox(sx * 1.38, 2.12, dz, 0.05, 1.92, 1.36, colGray, { groundY: 0.34, aoStrength: 0.24 });
        mbGlass.addBox(sx * 1.40, 2.38, dz - 0.32, 0.03, 1.24, 0.56, colGlass, { groundY: 0.34, aoStrength: 0.18 });
        mbGlass.addBox(sx * 1.40, 2.38, dz + 0.32, 0.03, 1.24, 0.56, colGlass, { groundY: 0.34, aoStrength: 0.18 });
      }
    }

    childNodes.push(scene.addNode({ name: "Glazed_Doors_Windows_And_Headlamps", mesh: grp.index }));
  }

  scene.addNode({
    name: "SiteurL3_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "V03",
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "V03",
    title: "Tren Ligero SITEUR Línea 3",
    category: "vehicle",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "V03_tren_ligero_siteur_l3.glb",
    builderScript: "build_V03.mjs",
    lat: 20.67622,
    lon: -103.34795,
    catedralOffsetM: [-46.8, 0.0, 55.4],
    yawDeg: 0.0,
    dimensionsM: {
      widthX: 2.9,
      heightY: 3.85,
      depthZ: 29.0,
    },
    uiAccentHex: "#D8914E",
    parts: [
      "SiteurL3_Root",
      "Ballasted_Rail_Track_Plinth",
      "Lead_Cab_Aerodynamic_Car",
      "Center_Coach_And_Gangways",
      "Bogies_And_Steel_Wheels",
      "Rooftop_Pantograph_And_HVAC",
      "Glazed_Doors_Windows_And_Headlamps",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V03_tren_ligero_siteur_l3.glb:", JSON.stringify(stats));
}

buildSiteurL3();
