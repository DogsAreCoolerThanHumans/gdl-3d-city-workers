#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Shard Builder: P06 — Parabús Cristal y Ciclovía Vallarta
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Contemporary Guadalajara urban mobility kit (Av. Vallarta corridor):
 *   - Sidewalk_And_Tactile_Pad: Concrete pedestrian sidewalk platform (Y = 0.000 m),
 *     chamfered street curb, raised amber tactile Braille guide/warning tiles, & road strip
 *   - Steel_Canopy_And_Glass_Backwall: Anthracite architectural steel shelter frame,
 *     cantilevered pitched canopy with structural ribs & warm LED soffit strip, and
 *     tempered-glass back & side wind walls mounted with stainless spider clamps
 *   - Backlit_Route_Totem_And_Bench: Illuminated warm-amber backlit MUPI transit route
 *     totem on the shelter flank + contoured perforated metal transit bench with armrests
 *   - Ciclovia_Curb_And_Bollards: Protected Av. Vallarta jade-green bike lane with painted
 *     white lane stripes, modular separator curbs, and 5 reflective tubular bollards
 *   - MiBici_Dock_Posts_And_Sign: 3 MiBici Guadalajara bike-share docking stanchions with
 *     status LEDs, payment kiosk totem, and 1 stylized parked commuter bike in the center dock
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "P06_parabus_cristal_ciclovia_vallarta.glb");
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function buildParabusCiclovia() {
  const scene = new GltfSceneBuilder("P06_Parabus_Cristal_Ciclovia_Vallarta");

  // PBR Materials
  const matConcrete = scene.addMaterial("Banqueta_Concreto_Vallarta", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matAnthracite = scene.addMaterial("Acero_Antracita_Parabus", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.38,
  });
  const matStainless = scene.addMaterial("Acero_Inoxidable_Herrajes", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
  });
  const matGlass = scene.addMaterial("Cristal_Templado_Parabus", {
    baseColorFactor: [0.88, 0.90, 0.86, 1],
    metallicFactor: 0.14,
    roughnessFactor: 0.12,
    doubleSided: true,
  });
  const matLanePaint = scene.addMaterial("Ciclovia_Verde_Y_Naranja", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.64,
  });
  const matGlow = scene.addMaterial("MUPI_Y_LED_Ambar_Calido", {
    baseColorFactor: [1, 0.90, 0.64, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.60, 0.16],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue OLED)
  const colDarkSteel = hexToLinear("#2E2D2B");
  const colLightConc = hexToLinear("#D8D4CE");
  const colOrange = hexToLinear("#FF6B00");
  const colJade = hexToLinear("#2D6A4F");
  const colMidStone = hexToLinear("#8A847C");
  const colAmber = hexToLinear("#FFB74D");
  const colAsphalt = hexToLinear("#383634");
  const colWhite = hexToLinear("#F2EFEA");

  const childNodes = [];

  // Overall footprint: widthX = 6.7 m (-3.35..3.35), depthZ = 4.1 m (-2.05..2.05), heightY ~2.78 m
  // Back sidewalk (-Z: -2.05..+0.45 m, top Y = 0.18 m), Protected Ciclovía (+Z: +0.45..+2.05 m, top Y = 0.06 m)

  // -------------------------------------------------------------------------
  // 1. Sidewalk_And_Tactile_Pad (Grounded strictly at Y = 0.000 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Sidewalk_And_Tactile_Pad");
    const mbConc = grp.addPrimitive(matConcrete, "sidewalk_slabs_and_asphalt");
    const mbTactile = grp.addPrimitive(matLanePaint, "braille_tactile_strips");

    // Roadway asphalt base bed resting cleanly at Y = 0.000
    mbConc.addBox(0, 0.03, 1.25, 6.70, 0.06, 1.60, colAsphalt, { groundY: 0.0, aoStrength: 0.24 });
    // Raised concrete pedestrian sidewalk deck (Y = 0.000 -> 0.18 m)
    mbConc.addBox(0, 0.09, -0.80, 6.70, 0.18, 2.50, colLightConc, { groundY: 0.0, aoStrength: 0.28 });
    // Chamfered concrete curb stone along sidewalk edge (Z = +0.42 m)
    mbConc.addBox(0, 0.10, 0.42, 6.70, 0.20, 0.16, colMidStone, { groundY: 0.0, aoStrength: 0.26 });

    // Modular sidewalk paver expansion score joints (6 slabs)
    for (let s = -2; s <= 2; s++) {
      mbConc.addBox(s * 1.12, 0.182, -0.80, 0.025, 0.008, 2.42, colMidStone, { groundY: 0.18 });
    }

    // Accessible tactile Braille warning tile strip along boarding edge (Z = +0.16 m)
    mbTactile.addBox(-0.65, 0.186, 0.16, 4.80, 0.014, 0.32, colAmber, { groundY: 0.18 });
    // Raised tactile warning domes along strip (3 rows x 28 cols for crisp Braille texture)
    for (let i = 0; i < 28; i++) {
      const tx = -2.98 + i * 0.172;
      for (const tz of [0.06, 0.16, 0.26]) {
        mbTactile.addCylinder(tx, 0.193, tz, 0.020, 0.016, 0.012, 8, colOrange, { groundY: 0.18 });
      }
    }
    // Urban stainless steel waste & recycling bin beside East side of shelter
    mbConc.addCylinder(1.36, 0.18, -1.32, 0.19, 0.21, 0.78, 16, colDarkSteel, { groundY: 0.18, aoStrength: 0.28 });
    mbTactile.addRing(1.36, 0.90, -1.32, 0.15, 0.215, 0.08, 16, colJade, { groundY: 0.18 });

    childNodes.push(scene.addNode({ name: "Sidewalk_And_Tactile_Pad", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Steel_Canopy_And_Glass_Backwall (Cantilevered Parabús shelter)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Steel_Canopy_And_Glass_Backwall");
    const mbSteel = grp.addPrimitive(matAnthracite, "shelter_steel_structure");
    const mbClamp = grp.addPrimitive(matStainless, "glass_spider_clamps");
    const mbGlass = grp.addPrimitive(matGlass, "tempered_glass_walls");
    const mbGlow = grp.addPrimitive(matGlow, "canopy_warm_led_strip");

    // Parabús occupies X = -3.05 .. +1.25 m (width 4.3 m), Z = -1.68 .. -0.18 m
    const sy = 0.18; // Sidewalk top
    const postZ = -1.58;
    const postXs = [-2.75, -1.35, 0.05, 1.05];

    // 4 heavy anthracite vertical H-columns + base anchor plates
    for (const px of postXs) {
      mbSteel.addBox(px, sy + 0.02, postZ, 0.24, 0.04, 0.24, colDarkSteel, { groundY: sy });
      mbSteel.addBox(px, sy + 1.24, postZ, 0.12, 2.48, 0.14, colDarkSteel, { groundY: sy, aoStrength: 0.30 });
      // Cantilevered upper steel roof rafter arm projecting forward over waiting area
      mbSteel.addTube([[px, sy + 2.42, postZ - 0.12], [px, sy + 2.54, -0.08]], 0.052, 6, colDarkSteel, { groundY: 2.0 });
    }

    // Main gently pitched cantilevered shelter canopy deck (X = -3.08 .. +1.28 m, Y = 2.60 -> 2.78 m)
    mbSteel.addFlatQuad([-3.08, sy + 2.44, -1.78], [1.28, sy + 2.44, -1.78], [1.28, sy + 2.62, 0.06], [-3.08, sy + 2.62, 0.06], colDarkSteel, {
      groundY: 2.0,
      aoStrength: 0.18,
    });
    // Canopy fascia perimeter frame + warm orange Guadalajara transit accent band
    mbSteel.addBox(-0.90, sy + 2.58, 0.06, 4.38, 0.12, 0.06, colDarkSteel, { groundY: 2.0 });
    mbSteel.addBox(-0.90, sy + 2.58, 0.095, 4.24, 0.04, 0.02, colOrange, { groundY: 2.0 });
    mbSteel.addBox(-0.90, sy + 2.42, -1.78, 4.38, 0.10, 0.06, colDarkSteel, { groundY: 2.0 });
    // Warm amber linear LED ceiling strip beneath canopy soffit
    mbGlow.addBox(-0.90, sy + 2.48, -0.82, 3.65, 0.03, 0.10, colAmber, { groundY: 2.0, aoStrength: 0.04 });

    // 3 Tempered-glass backwall panels between steel columns + stainless spider clamps
    for (let i = 0; i < 3; i++) {
      const gx0 = postXs[i] + 0.08;
      const gx1 = postXs[i + 1] - 0.08;
      const gz = postZ + 0.05;
      mbGlass.addFlatQuad([gx0, sy + 0.22, gz], [gx1, sy + 0.22, gz], [gx1, sy + 2.28, gz], [gx0, sy + 2.28, gz], colLightConc, {
        groundY: sy,
        aoStrength: 0.12,
      });
      // 4 stainless glass clamps per panel
      for (const cx of [gx0 + 0.06, gx1 - 0.06]) {
        for (const cy of [sy + 0.42, sy + 2.06]) {
          mbClamp.addBox(cx, cy, gz, 0.08, 0.06, 0.06, colLightConc, { groundY: sy });
        }
      }
    }

    // Tempered-glass side wind screen on East end (X = 1.05 m)
    mbGlass.addFlatQuad([1.05, sy + 0.22, -1.50], [1.05, sy + 0.22, -0.26], [1.05, sy + 2.34, -0.26], [1.05, sy + 2.34, -1.50], colLightConc, {
      groundY: sy,
      aoStrength: 0.12,
    });
    mbSteel.addCylinder(1.05, sy, -0.24, 0.035, 0.035, 2.52, 8, colDarkSteel, { groundY: sy });

    childNodes.push(scene.addNode({ name: "Steel_Canopy_And_Glass_Backwall", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Backlit_Route_Totem_And_Bench (MUPI backlit totem + ergonomic steel bench)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Backlit_Route_Totem_And_Bench");
    const mbSteel = grp.addPrimitive(matAnthracite, "mupi_frame_and_bench");
    const mbStainless = grp.addPrimitive(matStainless, "bench_armrests_and_slats");
    const mbGlow = grp.addPrimitive(matGlow, "backlit_route_map_panel");

    const sy = 0.18;

    // Backlit MUPI transit route map & timetable totem on West end (X = -2.78, Z = -0.86)
    mbSteel.addBox(-2.78, sy + 1.18, -0.86, 0.20, 2.28, 1.32, colDarkSteel, { groundY: sy, aoStrength: 0.28 });
    // Glowing backlit glass route map faces on both sides (+X and -X)
    mbGlow.addBox(-2.67, sy + 1.24, -0.86, 0.025, 1.72, 1.08, colAmber, { groundY: sy, aoStrength: 0.04 });
    mbGlow.addBox(-2.89, sy + 1.24, -0.86, 0.025, 1.72, 1.08, colAmber, { groundY: sy, aoStrength: 0.04 });
    // Stylized transit route header stripe across MUPI top
    mbSteel.addBox(-2.65, sy + 1.96, -0.86, 0.02, 0.18, 1.02, colOrange, { groundY: sy });

    // Ergonomic modern transit bench centered under shelter (X = -0.65, Z = -1.16)
    const bx = -0.65;
    const bz = -1.16;
    // 3 sculpted steel pedestal bench legs
    for (const lx of [-1.05, 0.0, 1.05]) {
      mbSteel.addBox(bx + lx, sy + 0.22, bz, 0.07, 0.44, 0.46, colDarkSteel, { groundY: sy, aoStrength: 0.30 });
      // Anti-slouch contoured stainless armrest hoop
      mbStainless.addTube(
        [[bx + lx, sy + 0.45, bz - 0.18], [bx + lx, sy + 0.64, bz - 0.12], [bx + lx, sy + 0.64, bz + 0.14], [bx + lx, sy + 0.45, bz + 0.20]],
        0.018,
        6,
        colLightConc,
        { groundY: sy }
      );
    }
    // 5 contoured stainless tubular seat slats + 3 backrest slats
    for (let s = 0; s < 5; s++) {
      const sz = bz - 0.16 + s * 0.085;
      mbStainless.addTube([[bx - 1.22, sy + 0.45, sz], [bx + 1.22, sy + 0.45, sz]], 0.022, 6, colLightConc, { groundY: sy });
    }
    for (let b = 0; b < 3; b++) {
      mbStainless.addTube(
        [[bx - 1.22, sy + 0.62 + b * 0.11, bz - 0.24 - b * 0.02], [bx + 1.22, sy + 0.62 + b * 0.11, bz - 0.24 - b * 0.02]],
        0.022,
        6,
        colLightConc,
        { groundY: sy }
      );
    }

    childNodes.push(scene.addNode({ name: "Backlit_Route_Totem_And_Bench", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Ciclovia_Curb_And_Bollards (Protected jade bike lane + curbs + bollards)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Ciclovia_Curb_And_Bollards");
    const mbPaint = grp.addPrimitive(matLanePaint, "ciclovia_green_lane_and_curbs");
    const mbDark = grp.addPrimitive(matAnthracite, "confibicis_and_bollards");
    const mbGlow = grp.addPrimitive(matGlow, "reflective_amber_bands");

    // Jade-green protected Av. Vallarta bike lane pavement overlay (Z = +0.56 .. +1.76 m, Y = 0.065 m)
    mbPaint.addBox(0, 0.066, 1.16, 6.66, 0.016, 1.20, colJade, { groundY: 0.0, aoStrength: 0.18 });
    // White painted lane edge stripes & central directional chevron arrows
    mbPaint.addBox(0, 0.075, 0.58, 6.66, 0.008, 0.07, colWhite, { groundY: 0.0 });
    mbPaint.addBox(0, 0.075, 1.74, 6.66, 0.008, 0.07, colWhite, { groundY: 0.0 });
    for (const cx of [-2.0, 0.0, 2.0]) {
      mbPaint.addBox(cx - 0.10, 0.076, 1.16, 0.36, 0.008, 0.08, colWhite, { yaw: 0.55, groundY: 0.0 });
      mbPaint.addBox(cx - 0.10, 0.076, 1.16, 0.36, 0.008, 0.08, colWhite, { yaw: -0.55, groundY: 0.0 });
    }

    // 5 Guadalajara "Confibicis" modular traffic separator curbs & flexible reflective bollards along Z = +1.90 m
    for (let i = 0; i < 5; i++) {
      const bx = -2.68 + i * 1.34;
      // Molded trapezoidal separator curb block
      mbDark.addBox(bx, 0.11, 1.90, 0.92, 0.10, 0.22, colDarkSteel, { groundY: 0.0, aoStrength: 0.26 });
      mbPaint.addBox(bx, 0.165, 1.90, 0.78, 0.02, 0.14, colAmber, { groundY: 0.0 });

      // Vertical tubular reflective bollard post rising to Y = 0.86 m
      mbDark.addCylinder(bx, 0.16, 1.90, 0.048, 0.044, 0.70, 10, colOrange, { groundY: 0.0 });
      mbGlow.addCylinder(bx, 0.62, 1.90, 0.050, 0.050, 0.14, 10, colAmber, { groundY: 0.0, aoStrength: 0.05 });
    }

    childNodes.push(scene.addNode({ name: "Ciclovia_Curb_And_Bollards", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. MiBici_Dock_Posts_And_Sign (3 MiBici docks + kiosk totem + 1 parked bike)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("MiBici_Dock_Posts_And_Sign");
    const mbSteel = grp.addPrimitive(matAnthracite, "mibici_docks_and_tires");
    const mbPaint = grp.addPrimitive(matLanePaint, "mibici_orange_bike_and_sign");
    const mbStainless = grp.addPrimitive(matStainless, "bike_spokes_handlebars");
    const mbGlow = grp.addPrimitive(matGlow, "dock_status_leds");

    const sy = 0.18;
    // MiBici dock strip situated on East sidewalk zone (X = +1.45 .. +3.20 m, Z = -1.35 .. -0.35 m)
    // Modular base rail plate
    mbSteel.addBox(2.34, sy + 0.025, -1.24, 1.65, 0.05, 0.34, colDarkSteel, { groundY: sy });

    // 3 MiBici bike-share docking posts
    const dockXs = [1.74, 2.34, 2.94];
    for (let i = 0; i < dockXs.length; i++) {
      const dx = dockXs[i];
      mbSteel.addBox(dx, sy + 0.38, -1.24, 0.14, 0.72, 0.18, colDarkSteel, { groundY: sy, aoStrength: 0.28 });
      mbPaint.addBox(dx, sy + 0.62, -1.14, 0.12, 0.16, 0.03, colOrange, { groundY: sy });
      mbGlow.addSphere(dx, sy + 0.72, -1.16, 0.025, 0.025, 0.02, 5, 6, colAmber, { groundY: sy, aoStrength: 0.04 });
      // Wheel guide slot brackets
      mbStainless.addBox(dx - 0.05, sy + 0.16, -1.04, 0.02, 0.22, 0.24, colLightConc, { groundY: sy });
      mbStainless.addBox(dx + 0.05, sy + 0.16, -1.04, 0.02, 0.22, 0.24, colLightConc, { groundY: sy });
    }

    // MiBici payment kiosk & station info sign totem at X = +3.18, Z = -1.62
    mbSteel.addBox(3.14, sy + 1.04, -1.64, 0.34, 2.08, 0.16, colDarkSteel, { groundY: sy, aoStrength: 0.28 });
    mbPaint.addBox(3.14, sy + 1.76, -1.55, 0.30, 0.44, 0.03, colOrange, { groundY: sy });
    mbGlow.addBox(3.14, sy + 1.24, -1.55, 0.24, 0.34, 0.025, colAmber, { groundY: sy, aoStrength: 0.05 });

    // Helper: Stylized MiBici Guadalajara commuter bicycle docked in a slot
    const addParkedMiBici = (bx) => {
      const wR = 0.31;
      const addBikeWheel = (wz) => {
        const pts = [];
        for (let i = 0; i <= 24; i++) {
          const a = (TAU * i) / 24;
          pts.push([bx, sy + wR + (wR - 0.026) * Math.sin(a), wz + (wR - 0.026) * Math.cos(a)]);
        }
        mbSteel.addTube(pts, 0.026, 8, colDarkSteel, { groundY: sy });
        // Alloy wheel rim + 12 radial spokes + hub
        mbStainless.addTube([[bx - 0.03, sy + wR, wz], [bx + 0.03, sy + wR, wz]], 0.028, 8, colLightConc, { groundY: sy });
        for (let s = 0; s < 12; s++) {
          const a = (TAU * s) / 12;
          mbStainless.addTube(
            [[bx, sy + wR, wz], [bx, sy + wR + (wR - 0.04) * Math.sin(a), wz + (wR - 0.04) * Math.cos(a)]],
            0.007,
            4,
            colLightConc,
            { groundY: sy }
          );
        }
        // Curved rear/front fender mudguard over top half of wheel
        const fPts = [];
        for (let i = 0; i <= 10; i++) {
          const a = 0.25 + ((Math.PI - 0.5) * i) / 10;
          fPts.push([bx, sy + wR + (wR + 0.02) * Math.sin(a), wz + (wR + 0.02) * Math.cos(a)]);
        }
        mbPaint.addTube(fPts, 0.018, 5, colDarkSteel, { groundY: sy });
      };
      const zFrontW = -0.92;
      const zRearW = 0.04;
      addBikeWheel(zFrontW);
      addBikeWheel(zRearW);

      // Step-through MiBici orange aluminum frame, fork, chainstay, crank & pedals
      mbPaint.addTube([[bx, sy + wR, zFrontW], [bx, sy + 0.88, -0.78]], 0.019, 6, colOrange, { groundY: sy });
      mbPaint.addTube([[bx, sy + 0.72, -0.82], [bx, sy + 0.38, -0.34], [bx, sy + wR, zRearW]], 0.023, 6, colOrange, { groundY: sy });
      mbPaint.addTube([[bx, sy + 0.38, -0.34], [bx, sy + 0.84, -0.18]], 0.019, 6, colOrange, { groundY: sy });
      mbPaint.addTube([[bx, sy + 0.76, -0.20], [bx, sy + wR, zRearW]], 0.016, 5, colOrange, { groundY: sy });
      // Chainring + pedal cranks
      mbStainless.addCylinder(bx + 0.03, sy + 0.38, -0.34, 0.075, 0.075, 0.012, 12, colLightConc, { groundY: sy });
      mbSteel.addTube([[bx - 0.14, sy + 0.32, -0.34], [bx + 0.14, sy + 0.44, -0.34]], 0.012, 5, colDarkSteel, { groundY: sy });
      // Handlebars + black grips + dynamo headlight
      mbStainless.addTube([[bx - 0.28, sy + 0.90, -0.74], [bx, sy + 0.92, -0.78], [bx + 0.28, sy + 0.90, -0.74]], 0.014, 6, colLightConc, {
        groundY: sy,
      });
      mbGlow.addSphere(bx, sy + 0.82, -0.88, 0.028, 0.028, 0.032, 6, 8, colAmber, { groundY: sy, aoStrength: 0.04 });
      // Front commuter basket + ergonomic saddle
      mbSteel.addBox(bx, sy + 0.78, -0.96, 0.32, 0.18, 0.24, colDarkSteel, { groundY: sy });
      mbSteel.addBox(bx, sy + 0.88, -0.16, 0.15, 0.06, 0.24, colDarkSteel, { groundY: sy });
    };

    // Dock 2 commuter MiBici bicycles in slots #1 and #2 (leaving slot #3 open!)
    addParkedMiBici(1.74);
    addParkedMiBici(2.34);

    childNodes.push(scene.addNode({ name: "MiBici_Dock_Posts_And_Sign", mesh: grp.index }));
  }

  // Root node
  scene.addNode({
    name: "ParabusCiclovia_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "P06",
      corridor: "Av. Vallarta Ciclovía & MiBici Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "P06",
    title: "Parabús Cristal y Ciclovía Vallarta",
    category: "prop_pbr",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "P06_parabus_cristal_ciclovia_vallarta.glb",
    builderScript: "build_P06.mjs",
    lat: 20.67465,
    lon: -103.37420,
    catedralOffsetM: [-2775.9, 0.0, 229.2],
    yawDeg: 90.0,
    dimensionsM: { widthX: 6.8, heightY: 2.85, depthZ: 4.2 },
    uiAccentHex: "#FF6B00",
    parts: [
      "ParabusCiclovia_Root",
      "Sidewalk_And_Tactile_Pad",
      "Steel_Canopy_And_Glass_Backwall",
      "Backlit_Route_Totem_And_Bench",
      "Ciclovia_Curb_And_Bollards",
      "MiBici_Dock_Posts_And_Sign",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built P06_parabus_cristal_ciclovia_vallarta.glb:", JSON.stringify(stats));
}

buildParabusCiclovia();
