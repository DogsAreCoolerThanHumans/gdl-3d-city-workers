#!/usr/bin/env node
/**
 * Wave-3 Vehicle Shard Builder: V17 — Tranvia Turistico Dos Pisos Centro Historico
 * Heritage Double-Decker Sightseeing Tram in Royal Burgundy, Mahogany & Gilt Brass (Facing +Z)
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
const entry = (queueData.shards || []).find((s) => s.id === "V17");
if (!entry) {
  throw new Error("Shard V17 not found in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function aoShade(y, ny, groundY = 0.0, aoStr = 0.32) {
  const h = Math.max(0, y - groundY);
  const gFade = 1.0 - aoStr + aoStr * (1.0 - Math.exp(-h / 2.0));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.05 : 0.96;
  return clamp(gFade * dir, 0.26, 1.06);
}

/**
 * Pole-safe lathe around horizontal X axis centered at (cx, cy, cz) for vintage tram wheels.
 */
function addLatheX(mb, cx, cy, cz, profileRX, segs, rgba, groundY = 0.0) {
  const nSeg = Math.max(8, segs);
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
 * Pole-safe lathe around longitudinal Z axis centered at (cx, cy, cz) for brass headlamps & horns.
 */
function addLatheZ(mb, cx, cy, cz, profileRZ, segs, rgba, groundY = 0.8) {
  const nSeg = Math.max(8, segs);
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
        const wx = cx + r * ca;
        const wy = cy + r * sa;
        const wz = cz + zl;
        mb.addVertex(
          wx,
          wy,
          wz,
          nrLocal * ca,
          nrLocal * sa,
          nzLocal,
          uCoord,
          i / nSeg,
          shadeColor(rgba, aoShade(wy, nrLocal * sa, groundY))
        );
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
 * Build a vintage artillery-spoked tram wheel with cream whitewall & knocked-off gilt brass hubcap,
 * resting strictly at Y = 0.0000 m.
 */
function addVintageSpokedWheel(mbTire, mbWhite, mbBrass, wx, wheelR, wz, isLeft, colTire, colIvory, colBrass, colWood) {
  const s = isLeft ? 1 : -1;
  const hw = 0.135;

  // Pneumatic tire carcass grounded at Y = 0.0000 m
  addLatheX(
    mbTire,
    wx,
    wheelR,
    wz,
    [
      [wheelR * 0.64, -hw * 0.88],
      [wheelR * 0.88, -hw],
      [wheelR * 0.98, -hw * 0.84],
      [wheelR, -hw * 0.60],
      [wheelR, hw * 0.60],
      [wheelR * 0.98, hw * 0.84],
      [wheelR * 0.88, hw],
      [wheelR * 0.64, hw * 0.88],
    ],
    28,
    colTire,
    0.0
  );

  // 26 Classic Vintage Ribbed Tread Blocks (skipping ground contact patch so minY === 0.0000 m!)
  for (let k = 0; k < 26; k++) {
    const a = (TAU * k) / 26;
    const ly = wheelR + (wheelR - 0.002) * Math.sin(a);
    if (ly < 0.045) continue;
    const lz = wz + (wheelR - 0.002) * Math.cos(a);
    mbTire.addBox(wx, ly, lz, hw * 1.16, 0.022, 0.042, shadeColor(colTire, 0.84), { groundY: 0.0 });
  }

  // Cream Whitewall Sidewall Ring + Brass Outer Rim Felloe
  const xFace = s * hw * 0.92;
  addLatheX(
    mbWhite,
    wx,
    wheelR,
    wz,
    isLeft
      ? [
          [wheelR * 0.62, hw * 0.90],
          [wheelR * 0.80, hw * 0.96],
          [wheelR * 0.80, hw * 0.88],
        ]
      : [
          [wheelR * 0.80, -hw * 0.88],
          [wheelR * 0.80, -hw * 0.96],
          [wheelR * 0.62, -hw * 0.90],
        ],
    26,
    colIvory,
    0.0
  );

  // 16 Radial Turned Artillery Spokes + 16 Brass Felloe Bolts
  for (let sp = 0; sp < 16; sp++) {
    const a = (TAU * sp) / 16;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    mbBrass.addTube(
      [
        [wx + xFace * 0.72, wheelR + wheelR * 0.18 * sa, wz + wheelR * 0.18 * ca],
        [wx + xFace * 0.82, wheelR + wheelR * 0.61 * sa, wz + wheelR * 0.61 * ca],
      ],
      0.019,
      6,
      colWood,
      { groundY: 0.0 }
    );
    mbBrass.addSphere(
      wx + xFace * 0.88,
      wheelR + wheelR * 0.60 * sa,
      wz + wheelR * 0.60 * ca,
      0.016,
      0.016,
      0.016,
      5,
      6,
      colBrass
    );
  }

  // Gilt-Brass Hubcap & Inner Brake Drum
  addLatheX(
    mbBrass,
    wx,
    wheelR,
    wz,
    isLeft
      ? [
          [0.0, -hw * 0.75],
          [wheelR * 0.56, -hw * 0.75],
          [wheelR * 0.24, hw * 0.70],
          [wheelR * 0.22, hw * 1.02],
          [wheelR * 0.12, hw * 1.14],
          [0.0, hw * 1.16],
        ]
      : [
          [0.0, -hw * 1.16],
          [wheelR * 0.12, -hw * 1.14],
          [wheelR * 0.22, -hw * 1.02],
          [wheelR * 0.24, -hw * 0.70],
          [wheelR * 0.56, hw * 0.75],
          [0.0, hw * 0.75],
        ],
    20,
    colBrass,
    0.0
  );
}

function buildV17() {
  const scene = new GltfSceneBuilder("V17_Tranvia_Turistico_Dos_Pisos_Centro");

  // Authentic Guadalajara Heritage Sightseeing Tram PBR Materials (100% Zero-Blue)
  const matBurgundy = scene.addMaterial("Laca_ Borgona_Real_Tranvia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.20,
    roughnessFactor: 0.28,
  });
  const matGiltBrass = scene.addMaterial("Laton_Dorado_Pulido", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.22,
  });
  const matCreamCanvas = scene.addMaterial("Crema_Marfil_Y_Toldo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.62,
  });
  const matMahogany = scene.addMaterial("Caoba_Barnizada_Artesanal", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.06,
    roughnessFactor: 0.44,
  });
  const matIronTire = scene.addMaterial("Hierro_Negro_Y_Neumatico", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.36,
    roughnessFactor: 0.70,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Biselado_Ambar", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.42,
    roughnessFactor: 0.14,
  });
  const matLanternGlow = scene.addMaterial("Luz_Farol_Bronce_Calida", {
    baseColorFactor: [1, 0.90, 0.60, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.98, 0.62, 0.16],
  });

  // Palette from WORK_QUEUE.json (#8B2620, #E8B73F, #F2E6D4, #4A2E1B, #2C2927, #FFB74D)
  const colBurgundy = hexToLinear("#8B2620");
  const colGiltBrass = hexToLinear("#E8B73F");
  const colCreamIvory = hexToLinear("#F2E6D4");
  const colMahogany = hexToLinear("#4A2E1B");
  const colWroughtIron = hexToLinear("#2C2927");
  const colAmberGlow = hexToLinear("#FFB74D");

  const colRubber = shadeColor(colWroughtIron, 0.72);
  const colSmokedGlass = shadeColor(colWroughtIron, 1.28);

  const WHEEL_R = 0.46; // Grounded cleanly at Y = 0.0000 m
  const FRONT_Z = 3.35;
  const REAR_Z = -2.65;

  const childNodes = [];

  // -------------------------------------------------------------------------
  // 1. Chassis_And_Vintage_Wheels (6 artillery-spoked wheels, fenders & cowcatcher)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Chassis_And_Vintage_Wheels");
    const mbIron = grp.addPrimitive(matIronTire, "chassis_rails_cowcatcher_and_tires");
    const mbCream = grp.addPrimitive(matCreamCanvas, "vintage_whitewall_rings");
    const mbBrass = grp.addPrimitive(matGiltBrass, "spokes_hubcaps_and_trim");
    const mbWood = grp.addPrimitive(matMahogany, "mahogany_running_boards");

    // 2 Front Steer Wheels (X = ±1.06) + 4 Dual Rear Drive Wheels (X = ±0.82 inner & ±1.11 outer)
    addVintageSpokedWheel(mbIron, mbCream, mbBrass, 1.06, WHEEL_R, FRONT_Z, true, colRubber, colCreamIvory, colGiltBrass, colMahogany);
    addVintageSpokedWheel(mbIron, mbCream, mbBrass, -1.06, WHEEL_R, FRONT_Z, false, colRubber, colCreamIvory, colGiltBrass, colMahogany);

    addVintageSpokedWheel(mbIron, mbCream, mbBrass, 1.10, WHEEL_R, REAR_Z, true, colRubber, colCreamIvory, colGiltBrass, colMahogany);
    addVintageSpokedWheel(mbIron, mbCream, mbBrass, 0.80, WHEEL_R, REAR_Z, false, colRubber, colCreamIvory, colGiltBrass, colMahogany);
    addVintageSpokedWheel(mbIron, mbCream, mbBrass, -1.10, WHEEL_R, REAR_Z, false, colRubber, colCreamIvory, colGiltBrass, colMahogany);
    addVintageSpokedWheel(mbIron, mbCream, mbBrass, -0.80, WHEEL_R, REAR_Z, true, colRubber, colCreamIvory, colGiltBrass, colMahogany);

    // Solid Axles, Differential Housing & Semi-Elliptic Leaf Spring Packs
    for (const az of [FRONT_Z, REAR_Z]) {
      mbIron.addTube(
        [
          [-1.02, WHEEL_R, az],
          [0, WHEEL_R, az],
          [1.02, WHEEL_R, az],
        ],
        0.055,
        10,
        colWroughtIron
      );
      mbIron.addSphere(0, WHEEL_R, az, 0.14, 0.14, 0.15, 8, 10, colWroughtIron);
      for (const sx of [-0.62, 0.62]) {
        mbIron.addTube(
          [
            [sx, 0.66, az - 0.56],
            [sx, WHEEL_R + 0.08, az],
            [sx, 0.66, az + 0.56],
          ],
          0.036,
          6,
          colWroughtIron
        );
      }
    }

    // Riveted Longitudinal Steel Chassis Frame Rails (Z in [-5.05, +4.95], Y = 0.68 m)
    for (const rx of [-0.58, 0.58]) {
      mbIron.addBox(rx, 0.68, -0.05, 0.10, 0.18, 9.95, colWroughtIron);
    }

    // Sweeping Vintage Curved Fender Mudguards & Mahogany Side Running Boards (Estribos)
    for (const side of [-1, 1]) {
      for (const fz of [FRONT_Z, REAR_Z]) {
        const archPts = [];
        for (let i = 0; i <= 12; i++) {
          const a = -0.15 + ((Math.PI + 0.30) * i) / 12;
          archPts.push([side * 1.09, WHEEL_R + 0.56 * Math.sin(a), fz + 0.58 * Math.cos(a)]);
        }
        mbIron.addTube(archPts, 0.17, 6, colWroughtIron);
      }
      // Mahogany running board with brass edge molding spanning between front & rear fenders
      mbWood.addBox(side * 1.15, 0.44, 0.35, 0.24, 0.05, 4.85, colMahogany);
      mbBrass.addBox(side * 1.27, 0.44, 0.35, 0.02, 0.055, 4.85, colGiltBrass);
    }

    // Iconic Porfirian Wrought-Iron & Brass V-Shaped Front Tram Cowcatcher (Empujador at Z = +4.85 .. +5.38 m!)
    const cowApex = [0.0, 0.24, 5.38];
    const cowLeft = [-1.14, 0.24, 4.86];
    const cowRight = [1.14, 0.24, 4.86];
    mbIron.addTube([cowLeft, cowApex, cowRight], 0.036, 7, colWroughtIron);
    mbBrass.addTube(
      [
        [-1.12, 0.58, 4.82],
        [0.0, 0.58, 5.14],
        [1.12, 0.58, 4.82],
      ],
      0.032,
      7,
      colGiltBrass
    );
    // 13 Inclined Iron Cowcatcher Grille Bars
    for (let b = -6; b <= 6; b++) {
      const u = Math.abs(b) / 6;
      const bx = (b / 6) * 1.10;
      const bzBot = 5.36 - u * 0.50;
      const bzTop = 5.13 - u * 0.31;
      mbIron.addTube(
        [
          [bx, 0.25, bzBot],
          [bx, 0.57, bzTop],
        ],
        0.016,
        5,
        colWroughtIron
      );
    }

    // Curved Rear Bumper Bar with Brass Buffers at Z = -5.32 m
    mbBrass.addTube(
      [
        [-1.12, 0.62, -5.05],
        [-0.65, 0.62, -5.34],
        [0.65, 0.62, -5.34],
        [1.12, 0.62, -5.05],
      ],
      0.045,
      8,
      colGiltBrass
    );

    childNodes.push(scene.addNode({ name: "Chassis_And_Vintage_Wheels", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 2. Lower_Burgundy_Coach_Deck (Vintage bonnet, burgundy saloon & rear vestibule)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Lower_Burgundy_Coach_Deck");
    const mbBurg = grp.addPrimitive(matBurgundy, "lower_burgundy_coach_paneling");
    const mbCream = grp.addPrimitive(matCreamCanvas, "lower_ivory_beltline_panels");
    const mbBrass = grp.addPrimitive(matGiltBrass, "radiator_shell_and_gilt_moldings");
    const mbWood = grp.addPrimitive(matMahogany, "lower_floor_and_passenger_benches");

    const FLOOR_Y = 0.78;

    // Full Mahogany Lower Deck Floor & Rear Open Conductor Vestibule Platform (Z in [-5.39, +3.45])
    mbWood.addBox(0, FLOOR_Y, -0.70, 2.34, 0.12, 8.30, colMahogany);
    // Rounded Rear Conductor Apron & Boarding Step reaching Z = -5.39 m
    mbWood.addCylinder(0, FLOOR_Y - 0.06, -4.20, 1.16, 1.16, 0.12, 22, colMahogany);
    mbBurg.addRing(0, FLOOR_Y + 0.06, -4.20, 1.10, 1.17, 0.92, 20, colBurgundy);
    mbBrass.addRing(0, FLOOR_Y + 0.98, -4.20, 1.09, 1.19, 0.06, 20, colGiltBrass);

    // Vintage Tapered Front Engine Bonnet & Gleaming Gilt-Brass Radiator Grille (Z in [+3.45, +4.92], Y = 0.78 .. 1.56 m)
    mbBurg.addBox(0, 1.16, 4.18, 1.24, 0.74, 1.46, colBurgundy);
    // Rounded hood top barrel
    addLatheZ(
      mbBurg,
      0,
      1.48,
      4.18,
      [
        [0.0, -0.73],
        [0.62, -0.73],
        [0.56, 0.73],
        [0.0, 0.73],
      ],
      16,
      colBurgundy
    );
    // Sculpted Polished Brass Radiator Shell & 11 Vertical Brass Grille Slats at Z = +4.92 m
    mbBrass.addBox(0, 1.22, 4.91, 1.14, 0.82, 0.10, colGiltBrass);
    mbBrass.addCylinder(0, 1.56, 4.91, 0.56, 0.56, 0.12, 18, colGiltBrass);
    for (let r = -5; r <= 5; r++) {
      mbWood.addBox(r * 0.088, 1.22, 4.955, 0.035, 0.68, 0.03, colWroughtIron);
    }
    mbBrass.addCylinder(0, 1.70, 4.88, 0.055, 0.045, 0.12, 12, colGiltBrass); // Brass radiator cap ornament

    // Lower Saloon Burgundy Waist Sides, Cream Beltline & Gilt-Brass Pinstripe Moldings (Z in [-3.55, +3.45], Y = 0.84 .. 1.52 m)
    for (const side of [-1, 1]) {
      // Leave Front Right Boarding Doorway open at side > 0, Z in [+2.35, +3.35]
      const spanLen = side > 0 ? 5.90 : 7.00;
      const spanCz = side > 0 ? -0.60 : -0.05;
      mbBurg.addBox(side * 1.17, 1.16, spanCz, 0.08, 0.68, spanLen, colBurgundy);
      mbCream.addBox(side * 1.18, 1.46, spanCz, 0.08, 0.14, spanLen, colCreamIvory);
      mbBrass.addBox(side * 1.215, 1.18, spanCz, 0.025, 0.05, spanLen - 0.12, colGiltBrass);
      mbBrass.addBox(side * 1.215, 1.53, spanCz, 0.03, 0.05, spanLen - 0.08, colGiltBrass);

      // Raised Gilt-Brass Guadalajara Coat-of-Arms Medallion on Lower Saloon Flanks
      mbBrass.addSphere(side * 1.22, 1.16, -0.45, 0.04, 0.22, 0.26, 8, 12, colGiltBrass);
    }

    // Front Driver Firewall Bulkhead (Z = +3.42) & Rear Saloon Partition Bulkhead (Z = -3.55)
    mbBurg.addBox(0, 1.18, 3.42, 2.36, 0.72, 0.12, colBurgundy);
    mbBurg.addBox(-0.74, 1.65, -3.55, 0.88, 1.66, 0.12, colBurgundy);
    mbBurg.addBox(0.74, 1.65, -3.55, 0.88, 1.66, 0.12, colBurgundy);

    // Lower Saloon Driver Station (Brass Steering Column, Spoked Wheel, Handbrake) & 10 Mahogany Interior Benches
    mbBrass.addTube(
      [
        [-0.52, FLOOR_Y + 0.06, 3.18],
        [-0.52, 1.52, 2.98],
      ],
      0.032,
      8,
      colGiltBrass
    );
    mbWood.addRing(-0.52, 1.53, 2.97, 0.18, 0.22, 0.03, 16, colMahogany);
    for (let b = 0; b < 5; b++) {
      const bz = -2.75 + b * 1.15;
      for (const side of [-1, 1]) {
        mbWood.addBox(side * 0.78, FLOOR_Y + 0.36, bz, 0.72, 0.07, 0.44, colMahogany);
        mbWood.addBox(side * 0.78, FLOOR_Y + 0.68, bz - 0.18, 0.70, 0.56, 0.07, colMahogany);
      }
    }

    childNodes.push(scene.addNode({ name: "Lower_Burgundy_Coach_Deck", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 3. Arched_Timber_Windows_And_Doors (16 carved mahogany arches & bi-fold doors)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Arched_Timber_Windows_And_Doors");
    const mbWood = grp.addPrimitive(matMahogany, "arched_mahogany_window_frames_and_doors");
    const mbGlass = grp.addPrimitive(matWarmGlass, "lower_saloon_beveled_glazing");
    const mbTransom = grp.addPrimitive(matLanternGlow, "amber_stained_glass_transoms");
    const mbBrass = grp.addPrimitive(matGiltBrass, "window_guard_bars_and_handles");

    // Side Semicircular Arched Mahogany Windows along Left (6 bays) & Right (5 bays + Front Boarding Door)
    // Spanning Y = 1.54 .. 2.46 m, Z from -3.55 to +3.45
    for (const side of [-1, 1]) {
      const nBays = side < 0 ? 6 : 5;
      const bayW = 1.16;
      const startZ = -3.55;
      const wx = side * 1.18;

      for (let i = 0; i < nBays; i++) {
        const wz = startZ + (i + 0.5) * bayW;
        mbWood.addArch(wx, 1.53, wz, bayW, 0.93, 0.11, 0.13, 12, colMahogany, {
          yaw: Math.PI * 0.5,
          spandrel: true,
          keystone: false,
          groundY: 1.5,
        });
        // Clear lower sash glass + glowing warm amber stained-glass arched transom
        mbGlass.addBox(wx, 1.84, wz, 0.04, 0.56, bayW - 0.24, colSmokedGlass);
        mbTransom.addCylinder(wx - 0.02, 2.12, wz, 0.02, 0.02, 0.02, 6, colAmberGlow); // Anchor
        mbTransom.addBox(wx, 2.20, wz, 0.045, 0.16, bayW - 0.34, colAmberGlow, { aoStrength: 0.04 });

        // Twin horizontal polished brass window safety guard rails
        for (const gy of [1.66, 1.78]) {
          mbBrass.addTube(
            [
              [wx + side * 0.05, gy, wz - bayW * 0.42],
              [wx + side * 0.05, gy, wz + bayW * 0.42],
            ],
            0.011,
            5,
            colGiltBrass
          );
        }
      }
    }

    // Twin Arched Mahogany Front Windshield Bays (Z = +3.42, Y = 1.53 .. 2.46 m)
    for (const fx of [-0.58, 0.58]) {
      mbWood.addArch(fx, 1.53, 3.42, 1.16, 0.93, 0.12, 0.13, 12, colMahogany, {
        spandrel: true,
        keystone: false,
        groundY: 1.5,
      });
      mbGlass.addBox(fx, 1.92, 3.42, 0.92, 0.72, 0.04, colSmokedGlass);
    }

    // Bi-Fold Carved Mahogany Front Boarding Doors (X = +1.18, Z = +2.85) & Rear Saloon Arched Portal Door (Z = -3.55)
    for (const dzOff of [-0.26, 0.26]) {
      mbWood.addBox(1.14, 1.62, 2.85 + dzOff, 0.07, 1.68, 0.48, colMahogany);
      mbGlass.addBox(1.14, 1.92, 2.85 + dzOff, 0.08, 0.84, 0.34, colSmokedGlass);
    }
    mbBrass.addCylinder(1.22, 0.82, 2.32, 0.022, 0.022, 1.55, 8, colGiltBrass); // Boarding grab pole
    mbWood.addArch(0, 1.53, -3.55, 1.04, 0.93, 0.14, 0.13, 12, colMahogany, { spandrel: true });

    childNodes.push(scene.addNode({ name: "Arched_Timber_Windows_And_Doors", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 4. Rear_Spiral_Staircase (15-step 180-deg helical mahogany & brass staircase)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Rear_Spiral_Staircase");
    const mbTread = grp.addPrimitive(matMahogany, "spiral_stair_mahogany_treads");
    const mbBrass = grp.addPrimitive(matGiltBrass, "spiral_stair_brass_pole_and_rails");
    const mbSkirt = grp.addPrimitive(matBurgundy, "spiral_stair_curved_modesty_skirt");

    // Helical Center at (-0.32, Z = -4.38), sweeping 195 deg from Rear Left Platform up to Upper Deck Opening!
    const scx = -0.32;
    const scz = -4.38;
    const yBot = 0.84;
    const yTop = 2.52;
    const nSteps = 15;

    // Central Turned Gilt-Brass Spiral Stair Newel Column
    mbBrass.addCylinder(scx, yBot, scz, 0.055, 0.050, 2.65, 14, colGiltBrass);
    mbBrass.addSphere(scx, yBot + 2.68, scz, 0.08, 0.08, 0.08, 7, 10, colGiltBrass);

    const outerRailPts = [];
    const midSkirtPts = [];
    for (let i = 0; i <= nSteps; i++) {
      const u = i / nSteps;
      // Sweep from angle PI*0.15 around -Z rear (-PI*0.5) to -PI*0.95
      const a = 0.35 - u * 3.45;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sy = yBot + u * (yTop - yBot);

      if (i < nSteps) {
        const rMid = 0.44;
        const tx = scx + rMid * ca;
        const tz = scz + rMid * sa;
        mbTread.addBox(tx, sy + 0.06, tz, 0.68, 0.045, 0.24, colMahogany, { yaw: -a });
        mbBrass.addBox(tx, sy + 0.085, tz, 0.64, 0.012, 0.20, colGiltBrass, { yaw: -a });
      }

      const rOut = 0.80;
      const ox = scx + rOut * ca;
      const oz = scz + rOut * sa;
      outerRailPts.push([ox, sy + 0.92, oz]);
      midSkirtPts.push([ox, sy + 0.46, oz]);

      // Vertical brass baluster post on every step
      mbBrass.addCylinder(ox, sy + 0.04, oz, 0.016, 0.016, 0.88, 6, colGiltBrass);
    }

    // Flowing Helical Gilt-Brass Handrail & Curved Burgundy Ribbon Guard
    mbBrass.addTube(outerRailPts, 0.028, 8, colGiltBrass);
    mbSkirt.addTube(midSkirtPts, 0.065, 6, colBurgundy);

    childNodes.push(scene.addNode({ name: "Rear_Spiral_Staircase", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 5. Upper_Open_Sightseeing_Deck (Cambered mahogany upper deck & modesty skirt)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Upper_Open_Sightseeing_Deck");
    const mbWood = grp.addPrimitive(matMahogany, "upper_sightseeing_mahogany_deck");
    const mbBurg = grp.addPrimitive(matBurgundy, "upper_perimeter_skirt_boards");
    const mbBrass = grp.addPrimitive(matGiltBrass, "upper_deck_rub_rail_and_trim");
    const mbGlass = grp.addPrimitive(matWarmGlass, "upper_front_wind_deflector");

    const UPPER_DECK_Y = 2.52;

    // Main Upper Sightseeing Floor Deck (Z in [-3.65, +3.55], X in [-1.22, +1.22]) + Rear Right Landing beside Spiral Stair
    mbWood.addBox(0, UPPER_DECK_Y - 0.04, -0.05, 2.44, 0.10, 7.20, colMahogany);
    mbWood.addBox(0.58, UPPER_DECK_Y - 0.04, -4.15, 1.24, 0.10, 1.05, colMahogany);

    // Molded Cream & Gilt-Brass Eave Cornice Band separating Lower Saloon from Upper Deck
    mbBrass.addCorniceProfile(0, 2.42, -0.35, 2.46, 0.07, null, colGiltBrass, {
      wrapRect: [2.44, 8.20],
      height: 0.12,
      groundY: 2.0,
    });

    // Low Burgundy Sightseeing Modesty Skirt Boards ("TRANVIA TURISTICO GUADALAJARA" banner band, Y = 2.56 .. 2.98 m)
    for (const side of [-1, 1]) {
      const zLen = side > 0 ? 8.15 : 7.10;
      const zMid = side > 0 ? -0.52 : 0.0;
      mbBurg.addBox(side * 1.20, UPPER_DECK_Y + 0.22, zMid, 0.05, 0.42, zLen, colBurgundy);
      mbBrass.addBox(side * 1.23, UPPER_DECK_Y + 0.22, zMid, 0.02, 0.06, zLen - 0.2, colGiltBrass);
    }
    mbBurg.addBox(0, UPPER_DECK_Y + 0.24, 3.53, 2.42, 0.46, 0.06, colBurgundy);

    // Curved Brass-Framed Panoramic Front Sightseeing Wind-Deflector Screen (Z = +3.53, Y = 3.02 .. 3.38 m)
    mbGlass.addBox(0, UPPER_DECK_Y + 0.68, 3.53, 2.32, 0.34, 0.04, colSmokedGlass);
    mbBrass.addTube(
      [
        [-1.18, UPPER_DECK_Y + 0.86, 3.53],
        [0.0, UPPER_DECK_Y + 0.90, 3.55],
        [1.18, UPPER_DECK_Y + 0.86, 3.53],
      ],
      0.024,
      6,
      colGiltBrass
    );

    childNodes.push(scene.addNode({ name: "Upper_Open_Sightseeing_Deck", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 6. Slatted_Benches_And_Brass_Rails (14 slatted mahogany benches & brass rails)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Slatted_Benches_And_Brass_Rails");
    const mbSlat = grp.addPrimitive(matMahogany, "slatted_mahogany_sightseeing_benches");
    const mbBrass = grp.addPrimitive(matGiltBrass, "upper_deck_gilt_brass_balustrades");

    const UPPER_Y = 2.57;

    // 7 Rows x 2 Sides = 14 Open-Air Slatted Mahogany Sightseeing Benches (5 rounded timber slats + brass end scrolls each!)
    for (let row = 0; row < 7; row++) {
      const bz = -2.95 + row * 0.98;
      for (const side of [-1, 1]) {
        const bx = side * 0.72;

        // Twin Scrolled Cast-Brass Bench Side Frames
        for (const frameOff of [-0.36, 0.36]) {
          mbBrass.addTube(
            [
              [bx + frameOff, UPPER_Y, bz + 0.16],
              [bx + frameOff, UPPER_Y + 0.38, bz + 0.16],
              [bx + frameOff, UPPER_Y + 0.38, bz - 0.18],
              [bx + frameOff, UPPER_Y + 0.82, bz - 0.24],
            ],
            0.020,
            6,
            colGiltBrass
          );
          mbBrass.addCylinder(bx + frameOff, UPPER_Y, bz - 0.16, 0.018, 0.018, 0.38, 6, colGiltBrass);
        }

        // 3 Rounded Mahogany Seat Slats + 3 Contoured Backrest Slats
        for (let s = 0; s < 3; s++) {
          mbSlat.addBox(bx, UPPER_Y + 0.40, bz + 0.13 - s * 0.13, 0.82, 0.032, 0.095, colMahogany);
          mbSlat.addBox(bx, UPPER_Y + 0.54 + s * 0.13, bz - 0.21 - s * 0.015, 0.82, 0.095, 0.032, colMahogany);
        }
      }
    }

    // Polished Gilt-Brass Upper Sightseeing Perimeter Safety Railings & Turned Corner Finials
    for (const side of [-1, 1]) {
      const zStart = side > 0 ? -4.55 : -3.45;
      const rx = side * 1.20;
      for (const ry of [UPPER_Y + 0.62, UPPER_Y + 0.90]) {
        mbBrass.addTube(
          [
            [rx, ry, zStart],
            [rx, ry, 0.0],
            [rx, ry, 3.53],
          ],
          0.024,
          7,
          colGiltBrass
        );
      }
      const nPosts = 10;
      for (let p = 0; p <= nPosts; p++) {
        const pz = zStart + ((3.53 - zStart) * p) / nPosts;
        mbBrass.addCylinder(rx, UPPER_Y + 0.40, pz, 0.020, 0.020, 0.52, 7, colGiltBrass);
        mbBrass.addSphere(rx, UPPER_Y + 0.95, pz, 0.034, 0.034, 0.034, 6, 8, colGiltBrass);
        if (p < nPosts) {
          const pzMid = zStart + ((3.53 - zStart) * (p + 0.5)) / nPosts;
          // Ornate Victorian brass filigree oval medallion inside every upper rail bay
          mbBrass.addSphere(rx, UPPER_Y + 0.76, pzMid, 0.022, 0.11, 0.18, 7, 10, colGiltBrass);
        }
      }
    }
    // Spiral Stairwell Safety Guardrail Coaming on Upper Deck
    mbBrass.addTube(
      [
        [-0.02, UPPER_Y + 0.90, -3.50],
        [-0.02, UPPER_Y + 0.90, -4.55],
        [1.18, UPPER_Y + 0.90, -4.55],
      ],
      0.024,
      7,
      colGiltBrass
    );

    childNodes.push(scene.addNode({ name: "Slatted_Benches_And_Brass_Rails", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 7. Striped_Sun_Canopy_Roof (Burgundy & cream striped canopy reaching Y = 4.08 m)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Striped_Sun_Canopy_Roof");
    const mbBurg = grp.addPrimitive(matBurgundy, "canopy_burgundy_stripes_and_scallops");
    const mbCream = grp.addPrimitive(matCreamCanvas, "canopy_cream_ivory_stripes");
    const mbBrass = grp.addPrimitive(matGiltBrass, "canopy_turned_brass_stanchions");

    const CANOPY_EAVE_Y = 3.74;
    const CANOPY_CROWN_Y = 4.02;

    // 14 Slender Turned Gilt-Brass Canopy Support Stanchions + Scrolled Brackets + 7 Curved Brass Roof Bows
    for (let p = 0; p < 7; p++) {
      const pz = -4.25 + p * 1.30;
      const bowPts = [];
      for (let b = 0; b <= 8; b++) {
        const u = b / 8;
        bowPts.push([-1.20 + 2.40 * u, CANOPY_EAVE_Y - 0.03 + (CANOPY_CROWN_Y - CANOPY_EAVE_Y) * Math.sin(u * Math.PI), pz]);
      }
      mbBrass.addTube(bowPts, 0.018, 6, colGiltBrass);

      for (const side of [-1, 1]) {
        if (side < 0 && pz < -3.5) continue;
        const px = side * 1.18;
        mbBrass.addCylinder(px, 3.46, pz, 0.022, 0.020, 0.30, 8, colGiltBrass);
        mbBrass.addTube(
          [
            [px, 3.58, pz],
            [side * 1.04, 3.73, pz],
          ],
          0.015,
          5,
          colGiltBrass
        );
      }
    }

    // Cambered Barrel-Vaulted Burgundy-and-Cream Striped Canvas Sun Canopy (24 alternating stripes, Z in [-4.55, +3.75])
    const nStripes = 24;
    const zStart = -4.55;
    const zEnd = 3.75;
    const stripeLen = (zEnd - zStart) / nStripes;
    const archSegs = 8;

    for (let st = 0; st < nStripes; st++) {
      const z0 = zStart + st * stripeLen;
      const z1 = z0 + stripeLen;
      const isBurg = st % 2 === 0;
      const targetMb = isBurg ? mbBurg : mbCream;
      const colC = isBurg ? colBurgundy : colCreamIvory;

      for (let a = 0; a < archSegs; a++) {
        const u0 = a / archSegs;
        const u1 = (a + 1) / archSegs;
        const x0 = -1.26 + 2.52 * u0;
        const x1 = -1.26 + 2.52 * u1;
        const y0 = CANOPY_EAVE_Y + (CANOPY_CROWN_Y - CANOPY_EAVE_Y) * Math.sin(u0 * Math.PI);
        const y1 = CANOPY_EAVE_Y + (CANOPY_CROWN_Y - CANOPY_EAVE_Y) * Math.sin(u1 * Math.PI);

        // Top canvas surface + underside canvas soffit
        targetMb.addFlatQuad([x0, y0, z1], [x1, y1, z1], [x1, y1, z0], [x0, y0, z0], colC, { groundY: 3.5 });
        targetMb.addFlatQuad(
          [x0, y0 - 0.02, z0],
          [x1, y1 - 0.02, z0],
          [x1, y1 - 0.02, z1],
          [x0, y0 - 0.02, z1],
          shadeColor(colC, 0.85),
          { groundY: 3.5 }
        );
      }

      // Festive Scalloped Canvas Valance Fringe Tabs hanging along Left & Right Canopy Eaves!
      for (const side of [-1, 1]) {
        targetMb.addCylinder(
          side * 1.255,
          CANOPY_EAVE_Y - 0.11,
          (z0 + z1) * 0.5,
          0.02,
          0.025,
          0.11,
          6,
          colC
        );
        targetMb.addBox(side * 1.255, CANOPY_EAVE_Y - 0.06, (z0 + z1) * 0.5, 0.025, 0.12, stripeLen * 0.92, colC);
      }
    }

    // Ornamental Gilt-Brass Center Roof Cresting & Finial Spire reaching exact Y = 4.095 m (heightY 4.10 m!)
    mbBrass.addTube(
      [
        [0, CANOPY_CROWN_Y + 0.03, -4.3],
        [0, CANOPY_CROWN_Y + 0.04, 0.0],
        [0, CANOPY_CROWN_Y + 0.03, 3.5],
      ],
      0.022,
      6,
      colGiltBrass
    );
    for (const fz of [-3.8, 0.0, 3.4]) {
      mbBrass.addSphere(0, CANOPY_CROWN_Y + 0.06, fz, 0.035, 0.035, 0.035, 6, 8, colGiltBrass);
    }

    childNodes.push(scene.addNode({ name: "Striped_Sun_Canopy_Roof", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 8. Brass_Headlamps_And_Bell (Spun-brass carriage lamps, trolley bell & scroll)
  // -------------------------------------------------------------------------
  {
    const grp = scene.createMeshGroup("Brass_Headlamps_And_Bell");
    const mbBrass = grp.addPrimitive(matGiltBrass, "spun_brass_headlamps_bell_and_horn");
    const mbGlow = grp.addPrimitive(matLanternGlow, "warm_amber_headlamp_and_festoon_bulbs");
    const mbRuby = grp.addPrimitive(matBurgundy, "rear_carriage_tail_lenses");

    // 3 Spun-Brass Vintage Carriage Headlamps (Twin Fender Lamps + Central Cyclops Trolley Lamp at Z = +4.96 m)
    const lampCoords = [
      [-0.78, 1.06, 4.88, 0.15],
      [0.78, 1.06, 4.88, 0.15],
      [0.0, 1.56, 4.98, 0.19],
    ];
    for (const [lx, ly, lz, rad] of lampCoords) {
      addLatheZ(
        mbBrass,
        lx,
        ly,
        lz,
        [
          [0.0, -0.16],
          [rad * 0.72, -0.14],
          [rad, -0.02],
          [rad * 1.08, 0.06],
          [rad * 0.94, 0.08],
        ],
        20,
        colGiltBrass
      );
      // Glowing warm amber domed glass lens
      addLatheZ(
        mbGlow,
        lx,
        ly,
        lz + 0.06,
        [
          [rad * 0.92, 0.0],
          [rad * 0.65, 0.04],
          [0.0, 0.055],
        ],
        18,
        colAmberGlow
      );
      // Forged brass mounting bracket
      mbBrass.addCylinder(lx, ly - rad - 0.12, lz - 0.04, 0.025, 0.022, 0.14, 8, colGiltBrass);
    }

    // Iconic Cast-Brass Motorman's Trolley Bell (Campana de Bronce) suspended at Front Canopy Brow (X = 0, Y = 3.44, Z = +3.68)
    mbBrass.addLathe(
      0,
      3.34,
      3.68,
      [
        [0.16, 0.0],
        [0.13, 0.04],
        [0.10, 0.14],
        [0.08, 0.22],
        [0.03, 0.26],
        [0.0, 0.27],
      ],
      22,
      colGiltBrass,
      { groundY: 3.0 }
    );
    mbBrass.addSphere(0, 3.32, 3.68, 0.035, 0.035, 0.035, 6, 8, colGiltBrass); // Brass clapper ball

    // Vintage Brass Trumpet Klaxon Horn on Driver Cowl (X = -0.68, Y = 1.62, Z = +3.95)
    addLatheZ(
      mbBrass,
      -0.68,
      1.62,
      3.95,
      [
        [0.0, -0.18],
        [0.045, -0.14],
        [0.03, 0.12],
        [0.11, 0.28],
        [0.09, 0.29],
      ],
      16,
      colGiltBrass
    );

    // Illuminated Vintage Amber Destination Scroll Box ("CENTRO HISTORICO - CATEDRAL") at Front Brow
    mbBrass.addBox(0, 2.52, 3.57, 1.48, 0.22, 0.08, colGiltBrass);
    mbGlow.addBox(0, 2.52, 3.615, 1.36, 0.15, 0.03, colAmberGlow, { aoStrength: 0.01 });

    // 8 Warm Amber Edison Festoon Bulbs hanging beneath Upper Sun Canopy + Twin Brass Rear Tail Lanterns
    for (let f = 0; f < 4; f++) {
      const fz = -3.1 + f * 1.95;
      for (const side of [-0.55, 0.55]) {
        mbGlow.addSphere(side, 3.84, fz, 0.042, 0.052, 0.042, 6, 8, colAmberGlow, { aoStrength: 0.01 });
      }
    }
    for (const side of [-1, 1]) {
      mbBrass.addCylinder(side * 0.96, 1.15, -5.06, 0.08, 0.07, 0.18, 10, colGiltBrass);
      mbRuby.addSphere(side * 0.96, 1.24, -5.13, 0.055, 0.055, 0.035, 7, 10, colBurgundy);
    }

    childNodes.push(scene.addNode({ name: "Brass_Headlamps_And_Bell", mesh: grp.index }));
  }

  // -------------------------------------------------------------------------
  // 9. Root Node (TranviaTuristico_Root)
  // -------------------------------------------------------------------------
  scene.addNode({
    name: "TranviaTuristico_Root",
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
    builderScript: "build_V17.mjs",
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
  console.log("Built V17:", JSON.stringify(stats));
}

function clampOffset(arr) {
  if (!Array.isArray(arr)) return [0, 0, 0];
  return arr.map((v) => clamp(Number(v) || 0, -1e6, 1e6));
}

buildV17();
