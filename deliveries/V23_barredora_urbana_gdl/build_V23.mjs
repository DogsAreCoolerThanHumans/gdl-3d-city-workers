#!/usr/bin/env node
/**
 * Wave-3 Vehicle Shard Builder: V23 — Barredora Urbana Municipal GDL
 * Compact Articulated Guadalajara Centro Historico Street Sweeper (Facing +Z)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const queueData = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = (queueData.shards || []).find((s) => s.id === "V23");
if (!entry) {
  throw new Error("Shard V23 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function aoShade(y, ny, groundY = 0.0, aoStr = 0.34) {
  const h = Math.max(0, y - groundY);
  const gFade = 1.0 - aoStr + aoStr * (1.0 - Math.exp(-h / 1.8));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.05 : 0.96;
  return clamp(gFade * dir, 0.26, 1.06);
}

/**
 * Pole-safe lathe around the horizontal X axis centered at (cx, cy, cz).
 * Profile entries are [radius, xOffset] running left-to-right (+X) for outward normals.
 */
function addLatheX(mb, cx, cy, cz, profileRX, segs, rgba, groundY = 0.0) {
  const nSeg = Math.max(6, segs);
  let accum = 0.0;

  for (let s = 0; s < profileRX.length - 1; s++) {
    const [r0, x0] = profileRX[s];
    const [r1, x1] = profileRX[s + 1];
    const dr = r1 - r0;
    const dx = x1 - x0;
    const len = Math.hypot(dr, dx);
    if (len < 1e-7) continue;

    const nxBase = -dr / len;
    const nrBase = dx / len;

    const row0 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const py = cy + r0 * sa;
      const ny = nrBase * sa;
      const nz = nrBase * ca;
      mb.addVertex(
        cx + x0,
        py,
        cz + r0 * ca,
        nxBase,
        ny,
        nz,
        accum * 0.8,
        i / nSeg,
        shadeColor(rgba, aoShade(py, ny, groundY))
      );
    }
    const row1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const py = cy + r1 * sa;
      const ny = nrBase * sa;
      const nz = nrBase * ca;
      mb.addVertex(
        cx + x1,
        py,
        cz + r1 * ca,
        nxBase,
        ny,
        nz,
        (accum + len) * 0.8,
        i / nSeg,
        shadeColor(rgba, aoShade(py, ny, groundY))
      );
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (deg0) {
        mb.addTriangle(row0 + i, row1 + i, row1 + i + 1);
      } else if (deg1) {
        mb.addTriangle(row0 + i, row1 + i, row0 + i + 1);
      } else {
        mb.addQuad(row0 + i, row1 + i, row1 + i + 1, row0 + i + 1);
      }
    }
    accum += len;
  }
}

/**
 * Pole-safe lathe around the longitudinal Z axis centered at (cx, cy, cz) with optional pitch tilt.
 * Profile entries are [radius, zOffset] running rear-to-front (+Z) for outward normals.
 */
function addLatheZ(mb, cx, cy, cz, profileRZ, segs, rgba, pitchRad = 0.0, groundY = 0.4) {
  const nSeg = Math.max(8, segs);
  const cp = Math.cos(pitchRad);
  const sp = Math.sin(pitchRad);
  let accum = 0.0;

  for (let s = 0; s < profileRZ.length - 1; s++) {
    const [r0, z0] = profileRZ[s];
    const [r1, z1] = profileRZ[s + 1];
    const dr = r1 - r0;
    const dz = z1 - z0;
    const len = Math.hypot(dr, dz);
    if (len < 1e-7) continue;

    const nzLocal = -dr / len;
    const nrLocal = dz / len;

    const pushRing = (r, zl, uCoord) => {
      const start = mb.vertexCount;
      for (let i = 0; i <= nSeg; i++) {
        const a = (TAU * i) / nSeg;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const lx = r * ca;
        const ly = r * sa;
        // Apply pitch rotation in (Y, Z) plane
        const wy = cy + ly * cp - zl * sp;
        const wz = cz + ly * sp + zl * cp;
        const wx = cx + lx;

        const nx = nrLocal * ca;
        const nyL = nrLocal * sa;
        const ny = nyL * cp - nzLocal * sp;
        const nz = nyL * sp + nzLocal * cp;

        mb.addVertex(wx, wy, wz, nx, ny, nz, uCoord, i / nSeg, shadeColor(rgba, aoShade(wy, ny, groundY)));
      }
      return start;
    };

    const row0 = pushRing(r0, z0, accum * 0.6);
    const row1 = pushRing(r1, z1, (accum + len) * 0.6);

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (deg0) {
        mb.addTriangle(row0 + i, row1 + i + 1, row1 + i);
      } else if (deg1) {
        mb.addTriangle(row0 + i, row0 + i + 1, row1 + i);
      } else {
        mb.addQuad(row0 + i, row0 + i + 1, row1 + i + 1, row1 + i);
      }
    }
    accum += len;
  }
}

/**
 * Build a detailed pneumatic municipal sweeper wheel resting cleanly at Y = 0.000 m.
 */
function addSweeperWheel(mbTire, mbRim, wx, wheelR, wz, isLeft, colTire, colRim, colHub) {
  const s = isLeft ? 1 : -1;
  const hw = 0.145;

  // Sculpted pneumatic tire carcass via addLatheX (minY = wheelR - wheelR = 0.0000 m!)
  const profTire = [
    [wheelR * 0.56, -hw * 0.88],
    [wheelR * 0.86, -hw],
    [wheelR * 0.97, -hw * 0.86],
    [wheelR, -hw * 0.64],
    [wheelR, hw * 0.64],
    [wheelR * 0.97, hw * 0.86],
    [wheelR * 0.86, hw],
    [wheelR * 0.56, hw * 0.88],
  ];
  addLatheX(mbTire, wx, wheelR, wz, profTire, 28, colTire, 0.0);

  // 26 Sculpted Radial Rubber Tread Lug Blocks (skipping bottom contact patch so minY stays strictly 0.0000 m!)
  const nLugs = 26;
  for (let k = 0; k < nLugs; k++) {
    const a = (TAU * k) / nLugs;
    const ly = wheelR + (wheelR - 0.002) * Math.sin(a);
    if (ly < 0.04) continue; // Contact patch flattened against street at Y = 0.000
    const lz = wz + (wheelR - 0.002) * Math.cos(a);
    // Dual-row staggered chevron rubber tread blocks
    mbTire.addBox(wx - hw * 0.34, ly, lz - 0.012, hw * 0.56, 0.024, 0.036, shadeColor(colTire, 0.86), {
      yaw: 0.24,
      groundY: 0.0,
    });
    mbTire.addBox(wx + hw * 0.34, ly, lz + 0.012, hw * 0.56, 0.024, 0.036, shadeColor(colTire, 0.86), {
      yaw: -0.24,
      groundY: 0.0,
    });
  }

  // Heavy Pressed-Steel Rim Dish & Planetary Hub Cap facing outward
  const outerProfile = isLeft
    ? [
        [0.0, hw * 0.86],
        [wheelR * 0.24, hw * 0.86],
        [wheelR * 0.26, hw * 0.68],
        [wheelR * 0.48, hw * 0.64],
        [wheelR * 0.58, hw * 0.88],
      ]
    : [
        [wheelR * 0.58, -hw * 0.88],
        [wheelR * 0.48, -hw * 0.64],
        [wheelR * 0.26, -hw * 0.68],
        [wheelR * 0.24, -hw * 0.86],
        [0.0, -hw * 0.86],
      ];
  addLatheX(mbRim, wx, wheelR, wz, outerProfile, 26, colRim, 0.0);

  // Inner brake drum closure
  const innerProfile = isLeft
    ? [
        [wheelR * 0.58, -hw * 0.88],
        [wheelR * 0.42, -hw * 0.72],
        [0.0, -hw * 0.72],
      ]
    : [
        [0.0, hw * 0.72],
        [wheelR * 0.42, hw * 0.72],
        [wheelR * 0.58, hw * 0.88],
      ];
  addLatheX(mbRim, wx, wheelR, wz, innerProfile, 20, colHub, 0.0);

  // 10 Sculpted Hex Wheel Lug Nuts arranged around bolt circle
  for (let n = 0; n < 10; n++) {
    const a = (TAU * n) / 10;
    const ny = wheelR + wheelR * 0.36 * Math.sin(a);
    const nz = wz + wheelR * 0.36 * Math.cos(a);
    addLatheX(
      mbRim,
      wx + s * hw * 0.67,
      ny,
      nz,
      [
        [0.0, -0.016],
        [0.016, -0.016],
        [0.016, 0.016],
        [0.0, 0.016],
      ],
      6,
      colHub,
      0.0
    );
  }
}

function buildV23() {
  const scene = new GltfSceneBuilder("V23_Barredora_Urbana_GDL");

  // Guadalajara Municipal Fleet PBR Materials (100% Zero-Blue)
  const matBodyOrange = scene.addMaterial("Naranja_Municipal_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.30,
  });
  const matBodyWhite = scene.addMaterial("Blanco_Marfil_Cabina", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.10,
    roughnessFactor: 0.34,
  });
  const matChassisDark = scene.addMaterial("Chasis_Acero_Caucho", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.35,
    roughnessFactor: 0.72,
  });
  const matSteelAlloy = scene.addMaterial("Acero_Inoxidable_Tolva", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.28,
  });
  const matCabGlass = scene.addMaterial("Cristal_Panoramico_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.45,
    roughnessFactor: 0.12,
  });
  const matJadeLivery = scene.addMaterial("Franja_Ecologica_Jade_GDL", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.36,
  });
  const matAmberBeacon = scene.addMaterial("Torreta_Ambar_Seguridad", {
    baseColorFactor: [1, 0.82, 0.34, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.56, 0.10],
  });
  const matHeadlightGlow = scene.addMaterial("Faros_LED_Calidos", {
    baseColorFactor: [1, 0.94, 0.78, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.96, 0.84, 0.56],
  });

  // Palette from WORK_QUEUE.json (#FF6B00, #F2EEE6, #3A3632, #E8B73F, #6E6860, #2D6A4F)
  const colMunicipalOrange = hexToLinear("#FF6B00");
  const colCabIvory = hexToLinear("#F2EEE6");
  const colChassisCharcoal = hexToLinear("#3A3632");
  const colSafetyAmber = hexToLinear("#E8B73F");
  const colAlloySteel = hexToLinear("#6E6860");
  const colEcoJade = hexToLinear("#2D6A4F");

  const colRubberTire = shadeColor(colChassisCharcoal, 0.62);
  const colChrome = shadeColor(colCabIvory, 0.95);
  const colSmokedGlass = shadeColor(colChassisCharcoal, 1.18);
  const colBrakeRed = hexToLinear("#C83E2B");

  const WHEEL_R = 0.37; // Exact wheel radius grounded at Y = 0.0000 m
  const FRONT_Z = 1.12;
  const REAR_Z = -1.38;
  const TRACK_X = 0.79; // Outer tire sidewall at 0.79 + 0.145 = 0.935 m (inside 2.10 m total width)

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Compact_Chassis_And_Wheels (Articulated frame + 4 detailed pneumatic wheels)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Compact_Chassis_And_Wheels");
    const mbDark = grp.addPrimitive(matChassisDark, "articulated_chassis_and_tires");
    const mbAlloy = grp.addPrimitive(matSteelAlloy, "wheel_rims_axles_and_kingpin");
    const mbOrange = grp.addPrimitive(matBodyOrange, "fender_flares_and_bumpers");

    // 4 Sculpted Municipal Pneumatic Wheels resting cleanly at Y = 0.0000 m
    addSweeperWheel(mbDark, mbAlloy, TRACK_X, WHEEL_R, FRONT_Z, true, colRubberTire, colCabIvory, colAlloySteel);
    addSweeperWheel(mbDark, mbAlloy, -TRACK_X, WHEEL_R, FRONT_Z, false, colRubberTire, colCabIvory, colAlloySteel);
    addSweeperWheel(mbDark, mbAlloy, TRACK_X, WHEEL_R, REAR_Z, true, colRubberTire, colCabIvory, colAlloySteel);
    addSweeperWheel(mbDark, mbAlloy, -TRACK_X, WHEEL_R, REAR_Z, false, colRubberTire, colCabIvory, colAlloySteel);

    // Front & Rear Solid Axle Tubes, Differential Pumpkin Housings & Leaf/Coil Struts
    for (const az of [FRONT_Z, REAR_Z]) {
      mbDark.addTube(
        [
          [-TRACK_X + 0.05, WHEEL_R, az],
          [0, WHEEL_R, az],
          [TRACK_X - 0.05, WHEEL_R, az],
        ],
        0.058,
        10,
        colChassisCharcoal
      );
      mbDark.addSphere(0, WHEEL_R, az, 0.14, 0.14, 0.15, 8, 10, colChassisCharcoal, { groundY: 0.0 });
      for (const sx of [-0.48, 0.48]) {
        // Coil spring suspension towers
        mbAlloy.addCylinder(sx, WHEEL_R + 0.04, az, 0.065, 0.065, 0.24, 10, colAlloySteel, {
          flutes: 5,
          rings: 4,
          groundY: 0.0,
        });
      }
    }

    // Twin Longitudinal Box-Section Chassis Frame Rails (Front Subframe & Rear Hopper Subframe)
    for (const rx of [-0.42, 0.42]) {
      mbDark.addBox(rx, 0.54, 1.08, 0.11, 0.16, 2.02, colChassisCharcoal, { groundY: 0.0 });
      mbDark.addBox(rx, 0.56, -1.24, 0.11, 0.18, 2.38, colChassisCharcoal, { groundY: 0.0 });
    }
    // Central Articulated Steering Kingpin Joint & Dual Hydraulic Steering Cylinders (Z = +0.02)
    mbAlloy.addCylinder(0, 0.36, 0.02, 0.16, 0.16, 0.44, 16, colAlloySteel, { groundY: 0.0 });
    for (const sx of [-0.28, 0.28]) {
      mbOrange.addTube(
        [
          [sx * 1.4, 0.52, 0.36],
          [sx, 0.52, -0.28],
        ],
        0.042,
        8,
        colMunicipalOrange
      );
    }

    // Sculpted Arched Wheel Fenders / Mudguards over all 4 wheels
    for (const [fx, fz] of [
      [-TRACK_X, FRONT_Z],
      [TRACK_X, FRONT_Z],
      [-TRACK_X, REAR_Z],
      [TRACK_X, REAR_Z],
    ]) {
      const archPts = [];
      for (let i = 0; i <= 10; i++) {
        const a = -0.2 + ((Math.PI + 0.4) * i) / 10;
        archPts.push([fx, WHEEL_R + 0.45 * Math.sin(a), fz + 0.46 * Math.cos(a)]);
      }
      mbDark.addTube(archPts, 0.15, 6, colChassisCharcoal);
    }

    // Front Curb-Rub Bumper Bar (Z = +2.10) & Rear Underrun Bumper + Tow Pintle (Z = -2.54)
    mbDark.addBox(0, 0.48, 2.08, 1.84, 0.18, 0.16, colChassisCharcoal, { groundY: 0.0 });
    mbOrange.addBox(0, 0.48, 2.15, 1.62, 0.11, 0.06, colMunicipalOrange, { groundY: 0.0 });
    mbDark.addBox(0, 0.48, -2.52, 1.92, 0.20, 0.16, colChassisCharcoal, { groundY: 0.0 });
    mbAlloy.addRing(0, 0.46, -2.58, 0.03, 0.065, 0.03, 10, colAlloySteel);

    childNodes.push(scene.addNode({ name: "Compact_Chassis_And_Wheels", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Panoramic_Forward_Glass_Cab (High-visibility orange & ivory operator cabin)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Panoramic_Forward_Glass_Cab");
    const mbOrange = grp.addPrimitive(matBodyOrange, "cab_curry_orange_body");
    const mbWhite = grp.addPrimitive(matBodyWhite, "cab_ivory_pillars_and_roof");
    const mbGlass = grp.addPrimitive(matCabGlass, "cab_panoramic_glazing");
    const mbDark = grp.addPrimitive(matChassisDark, "cab_interior_and_mirrors");
    const mbJade = grp.addPrimitive(matJadeLivery, "cab_guadalajara_jade_stripe");

    // Lower Cab Floor Tub & Sloped Forward-Visibility Nose Cowl (Z in [+0.22, +2.12], Y = 0.60 .. 1.12 m)
    mbOrange.addBox(0, 0.72, 1.14, 1.76, 0.24, 1.86, colMunicipalOrange, { groundY: 0.4 });
    // Sculpted sloped front nose apron below windshield
    mbOrange.addBox(0, 0.94, 1.96, 1.74, 0.34, 0.36, colMunicipalOrange, { groundY: 0.4 });
    mbJade.addBox(0, 0.92, 2.15, 1.56, 0.10, 0.04, colEcoJade, { groundY: 0.4 });
    // Front cab grille vent slots
    for (let g = 0; g < 4; g++) {
      mbDark.addBox(0, 0.80 + g * 0.05, 2.145, 1.12, 0.025, 0.03, colChassisCharcoal);
    }

    // Cab Rear Bulkhead Wall & Side Lower Door Panels with Jade-Green GDL Municipal Livery Stripe
    mbWhite.addBox(0, 1.56, 0.28, 1.74, 1.48, 0.14, colCabIvory, { groundY: 0.6 });
    for (const side of [-1, 1]) {
      mbOrange.addBox(side * 0.86, 0.98, 1.10, 0.06, 0.34, 1.62, colMunicipalOrange);
      mbJade.addBox(side * 0.88, 1.04, 1.10, 0.03, 0.09, 1.58, colEcoJade);
      // Cab entry step stirrup
      mbDark.addTube(
        [
          [side * 0.88, 0.62, 0.82],
          [side * 0.94, 0.38, 0.82],
          [side * 0.94, 0.38, 1.24],
          [side * 0.88, 0.62, 1.24],
        ],
        0.022,
        6,
        colChassisCharcoal
      );
    }

    // Panoramic Raked Front Windshield & Full-Height Glazed Side Doors (Y = 1.08 .. 2.26 m)
    // Raked A-pillars, B-pillars & roof cant rails via crisp tubular structural cage
    for (const side of [-1, 1]) {
      const px = side * 0.84;
      mbWhite.addTube(
        [
          [px, 1.08, 2.08],
          [px * 0.95, 1.72, 1.98],
          [px * 0.92, 2.28, 1.78],
          [px * 0.92, 2.28, 0.28],
          [px, 1.08, 0.28],
        ],
        0.052,
        8,
        colCabIvory
      );
    }
    // Aerodynamic Cab Roof Crown + Rooftop A/C Condenser Pod (Y = 2.24 .. 2.38 m)
    mbWhite.addBox(0, 2.28, 1.04, 1.62, 0.12, 1.58, colCabIvory, { groundY: 1.5 });
    mbOrange.addBox(0, 2.35, 1.08, 1.48, 0.06, 1.42, colMunicipalOrange, { groundY: 1.5 });
    mbWhite.addBox(0, 2.39, 0.66, 0.92, 0.10, 0.58, colCabIvory, { groundY: 2.0 });

    // Panoramic Tinted Front Windshield & Side Operator Door Glazing
    mbGlass.addFlatQuad(
      [-0.80, 1.10, 2.07],
      [0.80, 1.10, 2.07],
      [0.75, 2.25, 1.78],
      [-0.75, 2.25, 1.78],
      colSmokedGlass,
      { groundY: 1.0, aoStrength: 0.10 }
    );
    for (const side of [-1, 1]) {
      const gx0 = side * 0.83;
      const gx1 = side * 0.77;
      const pBL = [gx0, 1.12, 0.32];
      const pFL = [gx0, 1.12, 2.04];
      const pFT = [gx1, 2.24, 1.76];
      const pBT = [gx1, 2.24, 0.32];
      if (side > 0) {
        mbGlass.addFlatQuad(pFL, pBL, pBT, pFT, colSmokedGlass, { groundY: 1.0, aoStrength: 0.12 });
      } else {
        mbGlass.addFlatQuad(pBL, pFL, pFT, pBT, colSmokedGlass, { groundY: 1.0, aoStrength: 0.12 });
      }
    }

    // Detailed Cab Interior (Operator Seat, Steering Column, Wheel & Sweeper Joystick Console)
    mbDark.addBox(-0.26, 1.06, 0.86, 0.46, 0.14, 0.46, colChassisCharcoal);
    mbDark.addBox(-0.26, 1.42, 0.66, 0.44, 0.62, 0.12, colChassisCharcoal);
    mbOrange.addBox(0.28, 1.08, 1.12, 0.32, 0.36, 0.56, shadeColor(colMunicipalOrange, 0.85)); // Control console
    mbDark.addTube(
      [
        [-0.26, 0.85, 1.52],
        [-0.26, 1.34, 1.36],
      ],
      0.036,
      8,
      colChassisCharcoal
    );
    mbDark.addRing(-0.26, 1.35, 1.35, 0.15, 0.185, 0.03, 16, colChassisCharcoal);

    // Twin Wide-Angle Curb-View Outrigger Mirrors & Dual Pantograph Windshield Wipers
    for (const side of [-1, 1]) {
      mbDark.addTube(
        [
          [side * 0.78, 2.12, 1.74],
          [side * 1.02, 2.08, 1.88],
          [side * 1.02, 1.66, 1.88],
          [side * 0.82, 1.58, 1.82],
        ],
        0.018,
        6,
        colChassisCharcoal
      );
      // Primary mirror + convex lower broom-spotter mirror
      mbDark.addBox(side * 1.02, 1.92, 1.88, 0.06, 0.28, 0.16, colChassisCharcoal);
      mbDark.addBox(side * 1.02, 1.70, 1.88, 0.06, 0.12, 0.14, colChassisCharcoal);

      // Pantograph wiper blade on windshield
      mbDark.addTube(
        [
          [side * 0.36, 2.20, 1.81],
          [side * 0.30, 1.56, 1.98],
        ],
        0.012,
        5,
        colChassisCharcoal
      );
    }

    childNodes.push(scene.addNode({ name: "Panoramic_Forward_Glass_Cab", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Twin_Rotating_Gutter_Brooms (Articulated arms + 144 sculpted wire bristles)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Twin_Rotating_Gutter_Brooms");
    const mbArm = grp.addPrimitive(matBodyOrange, "hydraulic_broom_swing_arms");
    const mbMotor = grp.addPrimitive(matSteelAlloy, "rotary_broom_drive_plates");
    const mbBristle = grp.addPrimitive(matChassisDark, "circular_broom_wire_bristles");

    // Left & Right Front Rotating Circular Gutter Brooms centered at X = ±0.61, Z = +2.16 (sweep outer X = ±1.05, Z = +2.60!)
    for (const side of [-1, 1]) {
      const bx = side * 0.61;
      const bz = 2.16;

      // Parallelogram Hydraulic Swing-Out Linkage Arms from Front Bumper
      mbArm.addTube(
        [
          [side * 0.38, 0.56, 1.96],
          [side * 0.54, 0.48, 2.08],
          [bx, 0.38, bz],
        ],
        0.038,
        7,
        colMunicipalOrange
      );
      mbArm.addTube(
        [
          [side * 0.38, 0.44, 1.96],
          [side * 0.54, 0.36, 2.08],
          [bx, 0.28, bz],
        ],
        0.032,
        6,
        colAlloySteel
      );
      // Hydraulic downforce ram
      mbMotor.addTube(
        [
          [side * 0.42, 0.66, 2.02],
          [bx, 0.38, bz],
        ],
        0.024,
        6,
        colChrome
      );

      // Hydraulic Rotary Orbital Motor + Spun Steel Brush Disc Plate (r = 0.34 m at Y = 0.20 m)
      mbMotor.addLathe(
        bx,
        0.19,
        bz,
        [
          [0.34, 0.0],
          [0.35, 0.03],
          [0.26, 0.06],
          [0.10, 0.08],
          [0.09, 0.20],
          [0.0, 0.21],
        ],
        24,
        colAlloySteel,
        { groundY: 0.05, aoStrength: 0.22 }
      );
      // Orange rubber splash guard apron half-hood around inner side of broom
      mbArm.addRing(bx, 0.20, bz, 0.33, 0.37, 0.05, 24, colMunicipalOrange, { groundY: 0.05 });

      // 3 Concentric Dense Rings of 68 Sculpted Flared Poly- & Steel-Wire Bristle Tufts per Broom (408 tufts!)
      const ringSpecs = [
        [0.32, 0.435, 68, 0.20],
        [0.24, 0.350, 60, 0.16],
        [0.16, 0.260, 48, 0.12],
      ];
      for (let ri = 0; ri < ringSpecs.length; ri++) {
        const [rTop, rBot, nTufts, lagRad] = ringSpecs[ri];
        for (let t = 0; t < nTufts; t++) {
          const a = (TAU * t) / nTufts + ri * 0.07;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const aLag = a - side * lagRad;
          const cLag = Math.cos(aLag);
          const sLag = Math.sin(aLag);

          const bristleCol = (t + ri) % 3 === 0 ? colSafetyAmber : shadeColor(colChassisCharcoal, 0.78);
          mbBristle.addTube(
            [
              [bx + rTop * ca, 0.19, bz + rTop * sa],
              [bx + ((rTop + rBot) * 0.5) * cLag, 0.095, bz + ((rTop + rBot) * 0.5) * sLag],
              [bx + rBot * cLag, 0.015, bz + rBot * sLag],
            ],
            0.010,
            5,
            bristleCol,
            { groundY: 0.0, aoStrength: 0.25 }
          );
        }
      }
    }

    // Central Under-Belly Helical Cylindrical Roller Broom (Rodillo Central Barredor at Z = +1.90, Y = 0.18 m)
    addLatheX(
      mbMotor,
      0.0,
      0.18,
      1.90,
      [
        [0.0, -0.52],
        [0.055, -0.52],
        [0.055, 0.52],
        [0.0, 0.52],
      ],
      16,
      colAlloySteel,
      0.0
    );
    for (let hx = 0; hx < 18; hx++) {
      const rx = -0.48 + (hx / 17) * 0.96;
      for (let hb = 0; hb < 12; hb++) {
        const a = (TAU * hb) / 12 + hx * 0.35;
        const tipY = 0.18 + 0.162 * Math.sin(a);
        const tipZ = 1.90 + 0.162 * Math.cos(a);
        mbBristle.addTube(
          [
            [rx, 0.18 + 0.055 * Math.sin(a), 1.90 + 0.055 * Math.cos(a)],
            [rx, tipY, tipZ],
          ],
          0.009,
          4,
          hb % 3 === 0 ? colMunicipalOrange : colSafetyAmber,
          { groundY: 0.0 }
        );
      }
    }

    childNodes.push(scene.addNode({ name: "Twin_Rotating_Gutter_Brooms", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Underbody_Suction_Nozzle (Venturi vacuum mouth, caster wheels & corrugated duct)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Underbody_Suction_Nozzle");
    const mbNozzle = grp.addPrimitive(matSteelAlloy, "cast_venturi_suction_hood");
    const mbRubber = grp.addPrimitive(matChassisDark, "rubber_seals_and_vacuum_hose");

    const nzCenter = 1.62;
    // Wide Cast-Alloy Venturi Suction Mouth Carriage between front wheels & brooms (Y = 0.03 .. 0.30 m)
    mbNozzle.addBox(0, 0.16, nzCenter, 1.12, 0.12, 0.38, colAlloySteel, { groundY: 0.0 });
    mbRubber.addBox(0, 0.06, nzCenter, 1.16, 0.08, 0.42, colRubberTire, { groundY: 0.0 });

    // Twin Trailing Guide Caster Wheels on Suction Carriage
    for (const cxOff of [-0.46, 0.46]) {
      addLatheX(
        mbRubber,
        cxOff,
        0.09,
        nzCenter - 0.24,
        [
          [0.0, -0.03],
          [0.08, -0.03],
          [0.08, 0.03],
          [0.0, 0.03],
        ],
        14,
        colRubberTire,
        0.0
      );
      mbNozzle.addBox(cxOff, 0.15, nzCenter - 0.20, 0.05, 0.10, 0.12, colAlloySteel);
    }

    // Large Ribbed Flexible Vacuum Intake Trunk Duct routing up from Suction Mouth into Cylindrical Hopper
    const ductSpine = [
      [0.0, 0.22, nzCenter],
      [0.0, 0.44, 1.38],
      [0.0, 0.56, 0.72],
      [0.0, 0.78, 0.12],
      [0.0, 1.16, -0.22],
    ];
    mbRubber.addTube(ductSpine, 0.135, 14, colRubberTire, { groundY: 0.2, aoStrength: 0.26 });

    // 12 External Corrugated Reinforcement Rings along the Suction Hose
    for (let r = 0; r < 12; r++) {
      const u = r / 11;
      const idx = Math.min(ductSpine.length - 2, Math.floor(u * (ductSpine.length - 1)));
      const frac = u * (ductSpine.length - 1) - idx;
      const pA = ductSpine[idx];
      const pB = ductSpine[idx + 1];
      const py = pA[1] + (pB[1] - pA[1]) * frac;
      const pz = pA[2] + (pB[2] - pA[2]) * frac;
      addLatheZ(
        mbNozzle,
        0.0,
        py,
        pz,
        [
          [0.132, -0.018],
          [0.152, 0.0],
          [0.132, 0.018],
        ],
        14,
        colAlloySteel,
        -0.35
      );
    }

    childNodes.push(scene.addNode({ name: "Underbody_Suction_Nozzle", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Cylindrical_Debris_Hopper (Stainless & orange barrel hopper, turbine & lift arms)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Cylindrical_Debris_Hopper");
    const mbSteel = grp.addPrimitive(matSteelAlloy, "stainless_cylindrical_hopper_drum");
    const mbOrange = grp.addPrimitive(matBodyOrange, "hopper_orange_cowling_and_arms");
    const mbJade = grp.addPrimitive(matJadeLivery, "hopper_municipal_livery_band");
    const mbDark = grp.addPrimitive(matChassisDark, "turbine_exhaust_and_seals");

    // Sculpted Cylindrical Rear Debris Hopper Drum tilted at a slight 5-deg high-dump rake
    // Center at (0, 1.54, -1.26), radius 0.80 m, length 2.28 m (Z in [-2.44, -0.10], Y in [0.74, 2.34])
    const hopCy = 1.54;
    const hopCz = -1.24;
    const hopPitch = -0.07;

    const hopperProfile = [
      [0.0, -1.20], // Domed hinged rear discharge tailgate center
      [0.52, -1.16],
      [0.74, -1.08],
      [0.80, -0.98],
      [0.80, -0.52],
      [0.83, -0.50], // Stiffening rib 1
      [0.83, -0.44],
      [0.80, -0.42],
      [0.80, 0.14],
      [0.83, 0.16], // Stiffening rib 2
      [0.83, 0.22],
      [0.80, 0.24],
      [0.80, 0.94],
      [0.74, 1.04],
      [0.46, 1.10],
      [0.0, 1.12], // Front bulkhead dome
    ];
    addLatheZ(mbSteel, 0, hopCy, hopCz, hopperProfile, 32, colCabIvory, hopPitch, 0.6);

    // Curry-Orange Upper Aerodynamic Cowling Bands & Jade-Green Municipal Eco Wrap around Hopper
    addLatheZ(
      mbOrange,
      0,
      hopCy,
      hopCz,
      [
        [0.812, -0.96],
        [0.818, -0.94],
        [0.818, -0.54],
        [0.812, -0.52],
      ],
      32,
      colMunicipalOrange,
      hopPitch,
      0.6
    );
    addLatheZ(
      mbOrange,
      0,
      hopCy,
      hopCz,
      [
        [0.812, 0.26],
        [0.818, 0.28],
        [0.818, 0.90],
        [0.812, 0.92],
      ],
      32,
      colMunicipalOrange,
      hopPitch,
      0.6
    );
    addLatheZ(
      mbJade,
      0,
      hopCy,
      hopCz,
      [
        [0.814, -0.24],
        [0.820, -0.22],
        [0.820, -0.02],
        [0.814, 0.00],
      ],
      32,
      colEcoJade,
      hopPitch,
      0.6
    );

    // Rear Discharge Tailgate Hinge Beam, Rubber Seal Ring & 4 Heavy Turnbuckle Clamps
    addLatheZ(
      mbDark,
      0,
      hopCy,
      hopCz,
      [
        [0.79, -1.02],
        [0.835, -1.00],
        [0.835, -0.96],
        [0.79, -0.94],
      ],
      32,
      colChassisCharcoal,
      hopPitch,
      0.6
    );
    mbSteel.addBox(0, 2.30, -2.18, 0.96, 0.10, 0.18, colAlloySteel);
    for (const side of [-1, 1]) {
      mbSteel.addBox(side * 0.82, 1.48, -2.22, 0.08, 0.24, 0.14, colAlloySteel);
      mbSteel.addBox(side * 0.56, 0.92, -2.26, 0.08, 0.18, 0.14, colAlloySteel);
    }

    // Twin Heavy Hydraulic High-Dump Lift Arms & Chrome Rams flanking the Hopper
    for (const side of [-1, 1]) {
      const ax = side * 0.88;
      mbOrange.addTube(
        [
          [ax, 0.62, -2.15],
          [ax, 1.18, -1.35],
          [ax, 1.54, -0.65],
        ],
        0.055,
        8,
        colMunicipalOrange
      );
      // Hydraulic lift cylinder + chrome piston rod
      mbDark.addTube(
        [
          [side * 0.68, 0.58, -0.95],
          [side * 0.78, 1.02, -1.08],
        ],
        0.044,
        8,
        colChassisCharcoal
      );
      mbSteel.addTube(
        [
          [side * 0.78, 1.02, -1.08],
          [ax, 1.42, -1.20],
        ],
        0.028,
        8,
        colChrome
      );
    }

    // Top-Mounted Centrifugal Vacuum Turbine Fan Volute & Louvered Exhaust Diffuser Hood
    mbSteel.addLathe(
      0,
      2.28,
      -0.38,
      [
        [0.44, 0.0],
        [0.46, 0.14],
        [0.36, 0.20],
        [0.0, 0.22],
      ],
      22,
      colAlloySteel,
      { groundY: 1.8 }
    );
    mbDark.addBox(0, 2.38, -0.92, 0.74, 0.14, 0.64, colChassisCharcoal);
    for (let lv = 0; lv < 5; lv++) {
      mbSteel.addBox(0, 2.46, -1.14 + lv * 0.11, 0.68, 0.02, 0.06, colAlloySteel);
    }

    // Overhead Articulated Sidewalk Vacuum Wander-Hose Boom (Manguera Aspiradora Manual) stowed along Left Rear
    mbOrange.addTube(
      [
        [-0.36, 2.38, -1.35],
        [-0.56, 2.48, -1.92],
        [-0.64, 2.36, -2.38],
      ],
      0.032,
      8,
      colMunicipalOrange
    );
    const wanderPts = [
      [-0.38, 2.30, -1.42],
      [-0.54, 2.36, -1.88],
      [-0.64, 2.22, -2.34],
      [-0.66, 1.72, -2.44],
      [-0.66, 1.18, -2.42],
    ];
    mbDark.addTube(wanderPts, 0.072, 12, colRubberTire);
    // 22 Corrugated Rib Rings along the Manual Wander Vacuum Hose
    for (let wr = 0; wr < 22; wr++) {
      const u = wr / 21;
      const segIdx = Math.min(wanderPts.length - 2, Math.floor(u * (wanderPts.length - 1)));
      const frac = u * (wanderPts.length - 1) - segIdx;
      const p0 = wanderPts[segIdx];
      const p1 = wanderPts[segIdx + 1];
      const wx = p0[0] + (p1[0] - p0[0]) * frac;
      const wy = p0[1] + (p1[1] - p0[1]) * frac;
      const wz = p0[2] + (p1[2] - p0[2]) * frac;
      mbDark.addSphere(wx, wy, wz, 0.084, 0.084, 0.084, 6, 10, colChassisCharcoal);
    }
    // Stainless manual vacuum wand nozzle & dual operator grip handles stowed in rear cradle
    mbSteel.addCylinder(-0.66, 0.64, -2.42, 0.062, 0.068, 0.56, 14, colAlloySteel, { groundY: 0.4 });
    mbOrange.addRing(-0.66, 0.96, -2.42, 0.068, 0.105, 0.03, 12, colMunicipalOrange);

    // Side Stainless Inspection Access Ladder along Left Hopper Flank
    for (const lz of [-1.72, -1.32]) {
      mbSteel.addTube(
        [
          [-0.86, 0.78, lz],
          [-0.90, 1.48, lz],
          [-0.74, 2.12, lz],
        ],
        0.018,
        6,
        colAlloySteel
      );
    }
    for (let rg = 0; rg < 5; rg++) {
      const u = rg / 4;
      const ry = 0.88 + u * 1.16;
      const rx = u > 0.6 ? -0.90 + (u - 0.6) * 0.35 : -0.89;
      mbSteel.addTube(
        [
          [rx, ry, -1.72],
          [rx, ry, -1.32],
        ],
        0.015,
        6,
        colAlloySteel
      );
    }

    childNodes.push(scene.addNode({ name: "Cylindrical_Debris_Hopper", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Water_Tank_And_Spray_Hoses (Saddle dust-control tanks, hose reel & spray bars)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Water_Tank_And_Spray_Hoses");
    const mbTank = grp.addPrimitive(matBodyWhite, "molded_saddle_water_tanks");
    const mbJade = grp.addPrimitive(matJadeLivery, "eco_water_tank_caps_and_badges");
    const mbHose = grp.addPrimitive(matChassisDark, "spray_delivery_hoses");
    const mbBrass = grp.addPrimitive(matBodyOrange, "brass_spray_nozzles_and_reel");

    // Twin Molded Saddle Clean-Water Tanks flanking lower rear chassis (X = ±0.72, Z in [-1.05, -0.18], Y = 0.56 .. 1.10 m)
    for (const side of [-1, 1]) {
      const tx = side * 0.72;
      mbTank.addBox(tx, 0.82, -0.58, 0.42, 0.50, 0.88, colCabIvory, { groundY: 0.4 });
      // Rounded outer tank shoulder via longitudinal cylinder
      addLatheZ(
        mbTank,
        tx + side * 0.14,
        0.82,
        -0.58,
        [
          [0.0, -0.44],
          [0.18, -0.40],
          [0.18, 0.40],
          [0.0, 0.44],
        ],
        14,
        colCabIvory,
        0.0,
        0.4
      );
      // Jade-green water filler cap & sight-level gauge bar
      mbJade.addCylinder(tx + side * 0.10, 1.07, -0.32, 0.065, 0.065, 0.06, 12, colEcoJade);
      mbJade.addBox(tx + side * 0.23, 0.82, -0.58, 0.03, 0.34, 0.06, colEcoJade);
    }

    // Side-Mounted High-Pressure Street-Washdown Hose Reel on Right Rear Flank (X = +0.86, Y = 1.08, Z = -1.96)
    addLatheX(
      mbBrass,
      0.86,
      1.08,
      -1.96,
      [
        [0.04, -0.10],
        [0.22, -0.10],
        [0.22, -0.08],
        [0.11, -0.08],
        [0.11, 0.08],
        [0.22, 0.08],
        [0.22, 0.10],
        [0.04, 0.10],
      ],
      18,
      colMunicipalOrange,
      0.5
    );
    // 5 Coiled Rubber Washdown Hose Wraps spooled onto the reel!
    for (let w = -2; w <= 2; w++) {
      addLatheX(
        mbHose,
        0.86 + w * 0.028,
        1.08,
        -1.96,
        [
          [0.12, -0.012],
          [0.175, 0.0],
          [0.12, 0.012],
        ],
        16,
        colChassisCharcoal,
        0.5
      );
    }

    // Flexible Dust-Suppression Water Lines routing from Saddle Tanks to 6 Front Broom Spray Nozzles
    for (const side of [-1, 1]) {
      mbHose.addTube(
        [
          [side * 0.68, 0.72, -0.16],
          [side * 0.56, 0.58, 0.85],
          [side * 0.58, 0.54, 1.96],
          [side * 0.72, 0.34, 2.34],
        ],
        0.018,
        6,
        colChassisCharcoal
      );
      // Front spray manifold bar + 3 brass misting nozzles over each circular gutter broom
      mbBrass.addTube(
        [
          [side * 0.42, 0.34, 2.40],
          [side * 0.84, 0.34, 2.32],
        ],
        0.015,
        6,
        colSafetyAmber
      );
      for (let n = 0; n < 3; n++) {
        const nx = side * (0.46 + n * 0.17);
        const nz = 2.39 - n * 0.03;
        mbBrass.addCylinder(nx, 0.27, nz, 0.012, 0.018, 0.07, 8, colSafetyAmber);
      }
    }

    childNodes.push(scene.addNode({ name: "Water_Tank_And_Spray_Hoses", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Amber_Safety_Beacon_And_Lights (Roof strobes, LED headlights & arrow board)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Amber_Safety_Beacon_And_Lights");
    const mbHousing = grp.addPrimitive(matChassisDark, "beacon_bases_and_light_bezels");
    const mbAmber = grp.addPrimitive(matAmberBeacon, "amber_strobe_beacons_and_arrows");
    const mbHeadlight = grp.addPrimitive(matHeadlightGlow, "warm_led_headlights_and_worklamps");
    const mbTail = grp.addPrimitive(matBodyOrange, "rear_tail_and_chevron_stripes");

    // Primary Roof-Mounted Aerodynamic Amber Municipal Strobe Lightbar (Y = 2.38 .. 2.58 m -> exact heightY 2.6 m!)
    mbHousing.addBox(0, 2.42, 1.38, 1.16, 0.06, 0.24, colChassisCharcoal);
    mbAmber.addBox(0, 2.49, 1.38, 1.12, 0.09, 0.20, colSafetyAmber, { aoStrength: 0.02 });
    // Twin Cylindrical Rotating Amber Dome Beacons (Cab Roof Front & Hopper Rear Crown reaching Y = 2.59 m)
    for (const [bx, by, bz] of [
      [-0.48, 2.45, 1.38],
      [0.48, 2.45, 1.38],
      [0.0, 2.36, -2.18],
    ]) {
      mbHousing.addCylinder(bx, by, bz, 0.085, 0.080, 0.05, 14, colChassisCharcoal);
      mbAmber.addLathe(
        bx,
        by + 0.05,
        bz,
        [
          [0.078, 0.0],
          [0.074, 0.07],
          [0.045, 0.095],
          [0.0, 0.10],
        ],
        14,
        colSafetyAmber,
        { aoStrength: 0.01 }
      );
    }

    // Front Dual LED Projector Headlights, Amber Turn Signals & Downward Broom-Spot Worklamps
    for (const side of [-1, 1]) {
      const hx = side * 0.64;
      mbHousing.addBox(hx, 0.96, 2.14, 0.34, 0.16, 0.05, colChassisCharcoal);
      mbHeadlight.addCylinder(hx - side * 0.06, 0.96, 2.16, 0.048, 0.048, 0.03, 12, colCabIvory);
      mbAmber.addCylinder(hx + side * 0.09, 0.96, 2.16, 0.038, 0.038, 0.03, 10, colSafetyAmber);

      // Under-cab broom floodlight aimed at gutter brush
      mbHousing.addBox(side * 0.78, 0.72, 2.04, 0.12, 0.10, 0.10, colChassisCharcoal);
      mbHeadlight.addBox(side * 0.78, 0.71, 2.095, 0.09, 0.07, 0.02, colCabIvory);
    }

    // Rear LED Tail/Brake Light Clusters + Illuminated Amber Traffic-Caution Arrow Board on Hopper Tailgate
    for (const side of [-1, 1]) {
      mbHousing.addBox(side * 0.72, 0.50, -2.59, 0.30, 0.12, 0.04, colChassisCharcoal);
      mbTail.addBox(side * 0.66, 0.50, -2.60, 0.14, 0.08, 0.03, colBrakeRed);
      mbAmber.addBox(side * 0.79, 0.50, -2.60, 0.10, 0.08, 0.03, colSafetyAmber);
    }

    // High-Visibility Rear Municipal Arrow Warning Panel (Z = -2.38, Y = 1.62 m)
    mbHousing.addBox(0, 1.62, -2.38, 1.06, 0.38, 0.06, colChassisCharcoal);
    for (let d = -3; d <= 3; d++) {
      mbAmber.addSphere(d * 0.13, 1.62, -2.415, 0.032, 0.032, 0.02, 6, 8, colSafetyAmber);
    }
    // Hazard chevron bumper stripes
    for (let c = -3; c <= 3; c++) {
      const colCh = c % 2 === 0 ? colMunicipalOrange : colSafetyAmber;
      mbTail.addBox(c * 0.22, 0.92, -2.35, 0.16, 0.14, 0.04, colCh);
    }

    childNodes.push(scene.addNode({ name: "Amber_Safety_Beacon_And_Lights", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Root Node (BarredoraGDL_Root)
  // -------------------------------------------------------------------------
  scene.addNode({
    name: "BarredoraGDL_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(OUT_GLB);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: "build_V23.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: clampOffset(entry.catedralOffsetM),
    yawDeg: entry.yawDeg ?? 0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Built V23:", JSON.stringify(stats));
}

function clampOffset(arr) {
  if (!Array.isArray(arr)) return [0, 0, 0];
  return arr.map((v) => clamp(Number(v) || 0, -1e6, 1e6));
}

buildV23();
