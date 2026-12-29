#!/usr/bin/env node
/**
 * Shard Builder: V02 — Mi Macro Articulado (Guadalajara BRT Bus)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Mechanical fidelity (18-meter Guadalajara Mi Macro Calzada / Periférico BRT):
 *   - 18.1 m long (+Z front), 2.58 m wide, 3.38 m tall; 3 axles resting cleanly at Y = 0.000 m
 *   - Crimson-and-ivory aerodynamic front cabin nose + Curry-Orange Mi Macro accent stripe
 *   - Sculpted 9-pleat accordion articulation bellows joint + turntable floor uniting cabins
 *   - Rear passenger cabin with engine bay louvers and sleek wraparound rear fascia
 *   - Continuous flush smoked panoramic window band + elevated BRT left-side (+X) & right-side
 *     sliding boarding doors + interior seat rows
 *   - Sculpted rooftop aerodynamic HVAC fairings & condenser shrouds across both sections
 *   - 3 Axles (6 lathe-profiled wheel stations: single steer front, dual mid drive, dual rear!)
 *   - Wraparound BRT bumpers, warm amber LED destination sign, headlights, taillights & mirrors
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUT_GLB = path.join(__dirname, "V02_mi_macro_articulado.glb");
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
      const ao = Math.max(0.45, Math.min(1.04, 0.72 + 0.30 * Math.min(1, y / 1.0)));
      mb.addVertex(xCenter + px0, y, cz + r0 * sa, nx, nr * ca, nr * sa, i / nSeg, s * 0.25, shadeColor(rgba, ao));
    }
    const v1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r1 * ca;
      const ao = Math.max(0.45, Math.min(1.04, 0.72 + 0.30 * Math.min(1, y / 1.0)));
      mb.addVertex(xCenter + px1, y, cz + r1 * sa, nx, nr * ca, nr * sa, i / nSeg, (s + 1) * 0.25, shadeColor(rgba, ao));
    }
    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (deg0) mb.addTriangle(v0 + i, v1 + i + 1, v1 + i);
      else if (deg1) mb.addTriangle(v0 + i, v0 + i + 1, v1 + i);
      else mb.addQuad(v0 + i, v0 + i + 1, v1 + i + 1, v1 + i);
    }
  }
}

function buildMiMacro() {
  const scene = new GltfSceneBuilder("V02_Mi_Macro_Articulado");

  const matPaint = scene.addMaterial("Pintura_MiMacro_BRT", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.28,
  });
  const matDark = scene.addMaterial("Moldura_Fuelle_BRT", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.25,
    roughnessFactor: 0.68,
  });
  const matRubber = scene.addMaterial("Llantas_BRT_Caucho", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matChrome = scene.addMaterial("Rines_Aluminio_BRT", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.22,
  });
  const matGlass = scene.addMaterial("Cristal_Panoramico_BRT", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.20,
    roughnessFactor: 0.08,
  });
  const matAmberLED = scene.addMaterial("Letrero_LED_MiMacro", {
    baseColorFactor: [1, 0.84, 0.44, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.56, 0.12],
  });
  const matHeadlamp = scene.addMaterial("Faros_LED_MiMacro", {
    baseColorFactor: [1, 0.96, 0.86, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.95, 0.88, 0.70],
  });
  const matTail = scene.addMaterial("Calaveras_MiMacro", {
    baseColorFactor: [1, 0.22, 0.16, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.95, 0.14, 0.08],
  });

  const colCrimson = hexToLinear("#C92D26");
  const colIvory = hexToLinear("#F4EFE8");
  const colDark = hexToLinear("#353331");
  const colOrange = hexToLinear("#FF6B00");
  const colGray = hexToLinear("#595550");
  const colSteel = hexToLinear("#C4C0B8");
  const colGlass = hexToLinear("#22201E");
  const colAmber = hexToLinear("#FFB74D");
  const colWarmWhite = hexToLinear("#FFF4DD");

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Front_Cabin_Body_And_Nose (z = -0.35 .. +9.05 m, aerodynamic crimson/ivory)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Front_Cabin_Body_And_Nose");
    const mbPaint = grp.addPrimitive(matPaint, "front_cabin_shell");
    const mbTrim = grp.addPrimitive(matDark, "front_cabin_chassis_arches");

    // Front section main lower skirt (Y = 0.52 .. 1.54 m, z = -0.35 .. +8.75)
    mbPaint.addBox(0.0, 1.03, 4.20, 2.52, 1.02, 9.10, colCrimson, { groundY: 0.0, aoStrength: 0.30 });
    // Upper ivory roof header & crown (Y = 2.66 .. 3.06 m)
    mbPaint.addBox(0.0, 2.86, 4.15, 2.50, 0.38, 9.00, colIvory, { groundY: 0.0, aoStrength: 0.18 });
    // Aerodynamic sloped front nose cone (z = +8.65 .. +9.06)
    mbPaint.addBox(0.0, 1.02, 8.88, 2.42, 0.94, 0.38, colCrimson, { groundY: 0.0, aoStrength: 0.28 });
    mbPaint.addBox(0.0, 2.84, 8.76, 2.38, 0.34, 0.36, colCrimson, { groundY: 0.0, aoStrength: 0.18 });

    // Bold Curry-Orange & Ivory BRT flank stripes along front cabin
    for (const sx of [-1, 1]) {
      mbPaint.addBox(sx * 1.275, 1.42, 4.22, 0.03, 0.18, 9.05, colIvory, { groundY: 0.0, aoStrength: 0.24 });
      mbPaint.addBox(sx * 1.275, 1.24, 4.22, 0.03, 0.16, 9.05, colOrange, { groundY: 0.0, aoStrength: 0.24 });
      mbTrim.addBox(sx * 1.28, 0.62, 4.22, 0.05, 0.09, 9.00, colDark, { groundY: 0.0, aoStrength: 0.34 });

      // Front & mid wheel-arch flares (z = +6.35 and z = +0.95)
      for (const wz of [6.35, 0.95]) {
        const pts = [];
        for (let i = 0; i <= 12; i++) {
          const a = (Math.PI * i) / 12;
          pts.push([sx * 1.27, 0.50 + 0.58 * Math.sin(a), wz + 0.62 * Math.cos(a)]);
        }
        mbTrim.addTube(pts, 0.06, 6, colDark, { groundY: 0.0, aoStrength: 0.32 });
      }
    }
    // Steel chassis underbody rails for front section
    for (const sx of [-0.58, 0.58]) {
      mbTrim.addBox(sx, 0.48, 4.20, 0.14, 0.20, 8.80, colDark, { groundY: 0.0, aoStrength: 0.42 });
    }

    childNodes.push(scene.addNode({ name: "Front_Cabin_Body_And_Nose", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Articulation_Accordion_Bellows (9-pleat accordion bellows + turntable!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Articulation_Accordion_Bellows");
    const mb = grp.addPrimitive(matDark, "accordion_bellows_ribs");

    // 9 Sculpted accordion bellows pleats spanning z = -1.65 .. -0.35 m
    const numPleats = 9;
    for (let i = 0; i < numPleats; i++) {
      const pz = -1.60 + (i / (numPleats - 1)) * 1.22;
      const isOuter = i % 2 === 0;
      const w = isOuter ? 2.48 : 2.30;
      const h = isOuter ? 2.48 : 2.34;
      mb.addBox(0.0, 1.76, pz, w, h, 0.12, isOuter ? colDark : colGray, { groundY: 0.0, aoStrength: 0.34 });
    }
    // Articulated steel turntable ring under floor
    mb.addCylinder(0.0, 0.44, -0.98, 1.12, 1.12, 0.18, 20, colGray, { groundY: 0.0, aoStrength: 0.38 });

    childNodes.push(scene.addNode({ name: "Articulation_Accordion_Bellows", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Rear_Cabin_Body (z = -9.05 .. -1.65 m, crimson/ivory rear articulated car)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rear_Cabin_Body");
    const mbPaint = grp.addPrimitive(matPaint, "rear_cabin_shell");
    const mbTrim = grp.addPrimitive(matDark, "rear_cabin_grille_arches");

    mbPaint.addBox(0.0, 1.03, -5.32, 2.52, 1.02, 7.36, colCrimson, { groundY: 0.0, aoStrength: 0.30 });
    mbPaint.addBox(0.0, 2.86, -5.30, 2.50, 0.38, 7.30, colIvory, { groundY: 0.0, aoStrength: 0.18 });
    // Rear engine bay bulkhead & louvered radiator grille
    mbPaint.addBox(0.0, 1.98, -8.92, 2.48, 2.02, 0.24, colCrimson, { groundY: 0.0, aoStrength: 0.26 });
    mbTrim.addBox(0.0, 1.22, -9.04, 1.76, 0.88, 0.08, colDark, { groundY: 0.0, aoStrength: 0.34 });
    for (let s = 0; s < 6; s++) {
      mbTrim.addBox(0.0, 0.88 + s * 0.13, -9.09, 1.62, 0.045, 0.05, colGray, { groundY: 0.0, aoStrength: 0.28 });
    }

    for (const sx of [-1, 1]) {
      mbPaint.addBox(sx * 1.275, 1.42, -5.32, 0.03, 0.18, 7.32, colIvory, { groundY: 0.0, aoStrength: 0.24 });
      mbPaint.addBox(sx * 1.275, 1.24, -5.32, 0.03, 0.16, 7.32, colOrange, { groundY: 0.0, aoStrength: 0.24 });
      mbTrim.addBox(sx * 1.28, 0.62, -5.32, 0.05, 0.09, 7.30, colDark, { groundY: 0.0, aoStrength: 0.34 });
      // Rear axle wheel-arch flare at z = -5.55
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const a = (Math.PI * i) / 12;
        pts.push([sx * 1.27, 0.50 + 0.58 * Math.sin(a), -5.55 + 0.62 * Math.cos(a)]);
      }
      mbTrim.addTube(pts, 0.06, 6, colDark, { groundY: 0.0, aoStrength: 0.32 });
    }
    for (const sx of [-0.58, 0.58]) {
      mbTrim.addBox(sx, 0.48, -5.32, 0.14, 0.20, 7.10, colDark, { groundY: 0.0, aoStrength: 0.42 });
    }

    childNodes.push(scene.addNode({ name: "Rear_Cabin_Body", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Glazed_Window_Band_And_Doors (Flush BRT glazing + elevated left-side doors)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Glazed_Window_Band_And_Doors");
    const mbGlass = grp.addPrimitive(matGlass, "brt_panoramic_glazing");
    const mbTrim = grp.addPrimitive(matDark, "brt_door_frames_mullions");
    const mbChrome = grp.addPrimitive(matChrome, "brt_door_handrails");

    // Sloped panoramic front windshield
    mbGlass.addFlatQuad(
      [-1.18, 1.48, 8.96],
      [1.18, 1.48, 8.96],
      [1.16, 2.66, 8.78],
      [-1.16, 2.66, 8.78],
      colGlass,
      { groundY: 0.0, aoStrength: 0.18 }
    );
    // Dual front wipers
    for (const wx of [-0.52, 0.52]) {
      mbTrim.addTube([[wx, 1.52, 8.98], [wx + 0.32, 2.02, 8.90]], 0.018, 4, colDark);
    }

    // Continuous flush smoked window bands on front & rear cabins (both sides)
    for (const sx of [-1, 1]) {
      mbGlass.addBox(sx * 1.23, 2.10, 4.20, 0.08, 1.14, 8.88, colGlass, { groundY: 0.0, aoStrength: 0.20 });
      mbGlass.addBox(sx * 1.23, 2.10, -5.30, 0.08, 1.14, 7.12, colGlass, { groundY: 0.0, aoStrength: 0.20 });
      // Window divider mullions
      for (const pz of [-8.75, -7.0, -5.25, -3.5, -1.8, -0.25, 1.5, 3.25, 5.0, 6.75, 8.5]) {
        mbTrim.addBox(sx * 1.26, 2.10, pz, 0.05, 1.16, 0.10, colDark, { groundY: 0.0, aoStrength: 0.24 });
      }
    }

    // Elevated BRT Left-Side (+X when facing +Z) Double Sliding Boarding Doors (3 wide portals!)
    for (const dz of [4.20, 2.05, -3.65]) {
      mbTrim.addBox(1.27, 1.72, dz, 0.06, 2.08, 1.38, colGray, { groundY: 0.0, aoStrength: 0.26 });
      mbGlass.addBox(1.29, 1.78, dz - 0.33, 0.03, 1.74, 0.58, colGlass, { groundY: 0.0, aoStrength: 0.18 });
      mbGlass.addBox(1.29, 1.78, dz + 0.33, 0.03, 1.74, 0.58, colGlass, { groundY: 0.0, aoStrength: 0.18 });
      mbChrome.addCylinder(1.02, 0.72, dz, 0.022, 0.022, 1.95, 6, colSteel, { groundY: 0.0, aoStrength: 0.24 });
    }
    // Right-side (-X) street-level emergency/service folding doors
    for (const dz of [7.65, -3.65]) {
      mbTrim.addBox(-1.27, 1.68, dz, 0.06, 2.04, 1.16, colGray, { groundY: 0.0, aoStrength: 0.28 });
    }

    // Interior passenger seat silhouettes along both cabins
    for (let i = 0; i < 12; i++) {
      const sz = -7.8 + i * 1.32;
      if (sz > -1.9 && sz < -0.1) continue;
      for (const sx of [-0.74, 0.74]) {
        mbTrim.addBox(sx, 1.56, sz, 0.68, 0.52, 0.14, shadeColor(colCrimson, 0.68), { groundY: 0.0, aoStrength: 0.34 });
      }
    }

    childNodes.push(scene.addNode({ name: "Glazed_Window_Band_And_Doors", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Rooftop_HVAC_Fairings (Streamlined front & rear BRT HVAC pods!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rooftop_HVAC_Fairings");
    const mbPaint = grp.addPrimitive(matPaint, "rooftop_hvac_shrouds");
    const mbTrim = grp.addPrimitive(matDark, "rooftop_hvac_fans");

    // Front & Rear streamlined rooftop aerodynamic HVAC pods (Y = 3.04 .. 3.38 m)
    for (const [cz, len] of [[4.35, 5.2], [-4.85, 4.2]]) {
      mbPaint.addBox(0.0, 3.20, cz, 2.02, 0.30, len, colIvory, { groundY: 3.0, aoStrength: 0.16 });
      mbPaint.addBox(0.0, 3.33, cz, 1.74, 0.10, len - 0.5, colCrimson, { groundY: 3.0, aoStrength: 0.14 });
      mbPaint.addBox(0.0, 3.16, cz + len * 0.5 + 0.22, 1.84, 0.20, 0.46, colOrange, { groundY: 3.0, aoStrength: 0.16 });
      // Condenser fan louvers
      for (const fOff of [-len * 0.25, len * 0.25]) {
        mbTrim.addCylinder(0.0, 3.37, cz + fOff, 0.54, 0.54, 0.04, 16, colDark, { groundY: 3.0, aoStrength: 0.20 });
      }
    }

    childNodes.push(scene.addNode({ name: "Rooftop_HVAC_Fairings", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Three_Axle_Wheel_Assemblies (3 axles, 10 tires resting cleanly at Y=0.000 m!)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Three_Axle_Wheel_Assemblies");
    const mbTire = grp.addPrimitive(matRubber, "brt_rubber_tires");
    const mbRim = grp.addPrimitive(matChrome, "brt_aluminum_rims");

    const wheelR = 0.50; // Exact bottom at Y = 0.000 m!
    const addTire = (xPos, zPos, width, dir) => {
      const hw = width * 0.5;
      addLatheAxisX(mbTire, xPos, wheelR, zPos, [
        [0.29, -hw],
        [0.45, -hw],
        [wheelR, -hw * 0.80],
        [wheelR, hw * 0.80],
        [0.45, hw],
        [0.29, hw],
      ], 22, colDark);
      addLatheAxisX(mbRim, xPos, wheelR, zPos, [
        [0.00, -hw * 0.65],
        [0.30, -hw * 0.65],
        [0.30, hw * 0.65],
        [0.14, hw * 0.82 * dir],
        [0.00, hw * 0.84 * dir],
      ], 18, colSteel);
      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8;
        mbRim.addSphere(xPos + dir * hw * 0.68, wheelR + 0.19 * Math.cos(a), zPos + 0.19 * Math.sin(a), 0.022, 0.018, 0.018, 4, 6, colGray);
      }
    };

    // Axle 1: Front Steer (z = +6.35)
    addTire(1.08, 6.35, 0.30, 1);
    addTire(-1.08, 6.35, 0.30, -1);
    // Axle 2: Mid Drive Duals (z = +0.95)
    addTire(1.10, 0.95, 0.26, 1);
    addTire(0.78, 0.95, 0.26, 1);
    addTire(-1.10, 0.95, 0.26, -1);
    addTire(-0.78, 0.95, 0.26, -1);
    // Axle 3: Rear Articulated Duals (z = -5.55)
    addTire(1.10, -5.55, 0.26, 1);
    addTire(0.78, -5.55, 0.26, 1);
    addTire(-1.10, -5.55, 0.26, -1);
    addTire(-0.78, -5.55, 0.26, -1);

    // 3 Steel axles connecting hubs
    for (const az of [6.35, 0.95, -5.55]) {
      addLatheAxisX(mbTire, 0.0, wheelR, az, [[0.08, -1.05], [0.08, 1.05]], 10, colGray);
    }

    childNodes.push(scene.addNode({ name: "Three_Axle_Wheel_Assemblies", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Bumpers_Lights_And_Mirrors (Warm LED destination sign, lights & mirrors)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Bumpers_Lights_And_Mirrors");
    const mbTrim = grp.addPrimitive(matDark, "brt_bumpers_mirrors");
    const mbAmber = grp.addPrimitive(matAmberLED, "brt_destination_led");
    const mbHead = grp.addPrimitive(matHeadlamp, "brt_headlamps");
    const mbTail = grp.addPrimitive(matTail, "brt_taillights");

    // Molded aerodynamic front & rear wraparound bumpers
    mbTrim.addBox(0.0, 0.56, 9.04, 2.54, 0.36, 0.26, colDark, { groundY: 0.0, aoStrength: 0.36 });
    mbTrim.addBox(0.0, 0.58, -9.04, 2.54, 0.38, 0.26, colDark, { groundY: 0.0, aoStrength: 0.36 });

    // Illuminated Warm Amber LED Destination Sign ("MI MACRO PERIFÉRICO") above windshield
    mbTrim.addBox(0.0, 2.82, 8.92, 1.94, 0.28, 0.12, colDark, { groundY: 0.0, aoStrength: 0.20 });
    mbAmber.addBox(0.0, 2.82, 8.99, 1.76, 0.16, 0.04, colAmber, { groundY: 0.0, aoStrength: 0.04 });

    for (const sx of [-1, 1]) {
      // Sleek BRT LED headlamp pods & amber turn signals
      mbHead.addBox(sx * 0.92, 0.92, 9.08, 0.38, 0.16, 0.05, colWarmWhite, { groundY: 0.0, aoStrength: 0.04 });
      mbAmber.addBox(sx * 1.14, 0.92, 9.06, 0.12, 0.16, 0.05, colAmber, { groundY: 0.0, aoStrength: 0.04 });
      // Vertical stacked rear LED tail & brake bars
      mbTail.addBox(sx * 1.08, 1.48, -9.06, 0.16, 0.72, 0.05, colCrimson, { groundY: 0.0, aoStrength: 0.04 });
      mbAmber.addBox(sx * 1.08, 1.02, -9.06, 0.16, 0.16, 0.05, colAmber, { groundY: 0.0, aoStrength: 0.04 });

      // Aerodynamic cantilevered BRT exterior mirrors
      mbTrim.addTube([
        [sx * 1.24, 2.48, 8.72],
        [sx * 1.48, 2.54, 9.04],
        [sx * 1.50, 2.26, 9.12],
      ], 0.024, 6, colDark, { groundY: 0.0, aoStrength: 0.20 });
      mbTrim.addBox(sx * 1.50, 2.22, 9.14, 0.10, 0.42, 0.16, colDark, { groundY: 0.0, aoStrength: 0.20 });
    }

    childNodes.push(scene.addNode({ name: "Bumpers_Lights_And_Mirrors", mesh: grp.index }));
  }

  scene.addNode({
    name: "MiMacro_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: "V02",
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: "V02",
    title: "Mi Macro Articulado",
    category: "vehicle",
    version: "1.0.0",
    license: "MIT",
    author: "DogsAreCoolerThanHumans",
    glbFile: "V02_mi_macro_articulado.glb",
    builderScript: "build_V02.mjs",
    lat: 20.67595,
    lon: -103.34140,
    catedralOffsetM: [634.2, 0.0, 85.3],
    yawDeg: 0.0,
    dimensionsM: {
      widthX: 2.6,
      heightY: 3.4,
      depthZ: 18.2,
    },
    uiAccentHex: "#FF6B00",
    parts: [
      "MiMacro_Root",
      "Front_Cabin_Body_And_Nose",
      "Articulation_Accordion_Bellows",
      "Rear_Cabin_Body",
      "Glazed_Window_Band_And_Doors",
      "Rooftop_HVAC_Fairings",
      "Three_Axle_Wheel_Assemblies",
      "Bumpers_Lights_And_Mirrors",
    ],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V02_mi_macro_articulado.glb:", JSON.stringify(stats));
}

buildMiMacro();
