#!/usr/bin/env node
/**
 * Wave-2 Vehicle Shard Builder: V08 - Autobus Panoramico Tapatio Tour 2 Pisos
 * License: MIT
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Mechanical fidelity (Guadalajara Tapatio Tour open-top double-decker bus):
 *   - 11.8 m sightseeing coach centered at XZ (0, 0), front facing +Z
 *   - Grounded strictly at Y = 0.000 m on X-lathed treaded tires (dual rear axle)
 *   - Vibrant crimson chassis with sweeping gold and cream livery bands
 *   - Curbside (-X facing +Z) bi-fold boarding doors with recessed steps
 *   - Driver cockpit (+X facing +Z) with dashboard, steering wheel, and driver seat
 *   - Panoramic recessed tinted lower window bays with visible interior cabin seats
 *   - External rear staircase with non-slip ribbed treads and tubular safety handrails
 *   - Upper open viewing deck with curved front wind deflector, perimeter tubular rails,
 *     partial rear arched sun canopy on stanchions, and rows of contoured touring seats
 *   - Curved lower front windshield, twin wipers, amber destination sign, wing mirrors,
 *     headlamps, fog lamps, radiator grille, and rear engine louver vents
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.join(__dirname, "../../WORK_QUEUE.json");
const queueData = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = queueData.shards.find((s) => s.id === "V08");
if (!entry) {
  throw new Error("Missing V08 entry in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function addQuadOut(mb, p0, p1, p2, p3, rgba, opts = {}) {
  const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
  const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len; ny /= len; nz /= len;
  const aoStr = opts.aoStrength ?? 0.30;
  const gY = opts.groundY ?? 0.0;
  const extra = opts.extraAO ?? 1.0;
  const tile = opts.uvScale ?? 0.6;
  const ids = [p0, p1, p2, p3].map((p) => {
    const h = Math.max(0, p[1] - gY);
    const gf = (1 - aoStr) + aoStr * (1 - Math.exp(-h / 2.0));
    const ds = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.96;
    const f = clamp(gf * ds * extra, 0.28, 1.06);
    const u = Math.abs(nx) > 0.6 ? p[2] * tile : p[0] * tile;
    const v = Math.abs(ny) > 0.6 ? p[2] * tile : p[1] * tile;
    return mb.addVertex(p[0], p[1], p[2], nx, ny, nz, u, v, shadeColor(rgba, f));
  });
  mb.addQuad(ids[0], ids[1], ids[2], ids[3]);
}

function addLatheAxisX(mb, xCenter, cy, cz, profile, segs, rgba, opts = {}) {
  const nSeg = Math.max(8, segs);
  const aoMin = opts.aoMin ?? 0.42;
  const aoMax = opts.aoMax ?? 1.02;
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
      const z = cz + r0 * sa;
      const f = clamp(aoMin + (aoMax - aoMin) * clamp(y / 1.05, 0, 1), 0.30, 1.05);
      mb.addVertex(xCenter + px0, y, z, nx, nr * ca, nr * sa, i / nSeg, s * 0.18, shadeColor(rgba, f));
    }
    const v1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r1 * ca;
      const z = cz + r1 * sa;
      const f = clamp(aoMin + (aoMax - aoMin) * clamp(y / 1.05, 0, 1), 0.30, 1.05);
      mb.addVertex(xCenter + px1, y, z, nx, nr * ca, nr * sa, i / nSeg, (s + 1) * 0.18, shadeColor(rgba, f));
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addQuad(v0 + i, v0 + i + 1, v1 + i + 1, v1 + i);
    }
  }
}

function addBusTireAndRim(mbRubber, mbAlloy, mbDark, xCenter, yAxle, zAxle, width, isOuterPositive, isFront, colRubber, colAlloy, colDark) {
  const hw = width * 0.5;
  const rOut = 0.500;
  const rRim = 0.285;
  const rShoulder = 0.482;

  // Treaded tire profile with circumferential rain grooves
  const tireProf = [
    [rRim, -hw * 0.82],
    [0.37, -hw * 0.99],
    [0.44, -hw * 0.98],
    [rShoulder, -hw * 0.84],
    [rOut, -hw * 0.66],
    [rOut, -hw * 0.30],
    [rOut - 0.011, -hw * 0.24],
    [rOut - 0.011, -hw * 0.14],
    [rOut, -hw * 0.08],
    [rOut, hw * 0.08],
    [rOut - 0.011, hw * 0.14],
    [rOut - 0.011, hw * 0.24],
    [rOut, hw * 0.30],
    [rOut, hw * 0.66],
    [rShoulder, hw * 0.84],
    [0.44, hw * 0.98],
    [0.37, hw * 0.99],
    [rRim, hw * 0.82],
  ];
  addLatheAxisX(mbRubber, xCenter, yAxle, zAxle, tireProf, 28, colRubber, { aoMin: 0.36, aoMax: 0.96 });

  // Alloy wheel rim barrel & concave dish oriented outward
  const s = isOuterPositive ? 1 : -1;
  const dishProf = isFront
    ? [
        [0.085, s * (hw * 0.36)],
        [0.115, s * (hw * 0.58)],
        [0.165, s * (hw * 0.54)],
        [0.235, s * (hw * 0.32)],
        [0.268, s * (hw * 0.78)],
        [rRim + 0.008, s * (hw * 0.84)],
        [rRim + 0.008, s * (hw * 0.72)],
        [0.262, s * (-hw * 0.72)],
      ]
    : [
        [0.095, s * (hw * 0.18)],
        [0.135, s * (hw * 0.32)],
        [0.185, s * (-hw * 0.18)],
        [0.255, s * (hw * 0.66)],
        [rRim + 0.008, s * (hw * 0.84)],
        [rRim + 0.008, s * (hw * 0.70)],
        [0.262, s * (-hw * 0.70)],
      ];
  const orderedDish = s > 0 ? dishProf : dishProf.slice().reverse();
  addLatheAxisX(mbAlloy, xCenter, yAxle, zAxle, orderedDish, 18, colAlloy, { aoMin: 0.50, aoMax: 1.02 });

  // Inner dark brake drum cylinder
  addLatheAxisX(mbDark, xCenter, yAxle, zAxle, [[0.0, -hw * 0.6], [0.24, -hw * 0.6], [0.24, hw * 0.1], [0.0, hw * 0.1]], 10, colDark);

  // 10 chrome lug nuts around hub bolt circle
  if (isOuterPositive !== null) {
    const lugX = xCenter + s * (isFront ? hw * 0.44 : hw * 0.08);
    for (let i = 0; i < 10; i++) {
      const a = (TAU * i) / 10;
      const ly = yAxle + Math.cos(a) * 0.145;
      const lz = zAxle + Math.sin(a) * 0.145;
      mbAlloy.addBox(lugX, ly, lz, 0.036, 0.022, 0.022, shadeColor(colAlloy, 0.96), { aoStrength: 0.25 });
    }
  }
}

function addWheelArchFlare(mbPaint, mbDark, sideSign, zAxle, yAxle, halfBodyW, rArch, depthX, colCrimson, colDark) {
  const segs = 14;
  const xOut = sideSign * (halfBodyW + 0.035);
  const xIn = sideSign * (halfBodyW - depthX);
  for (let i = 0; i < segs; i++) {
    const a0 = -0.10 + ((Math.PI + 0.20) * i) / segs;
    const a1 = -0.10 + ((Math.PI + 0.20) * (i + 1)) / segs;
    const rOuter = rArch + 0.075;
    const y0i = yAxle + Math.sin(a0) * rArch;
    const z0i = zAxle + Math.cos(a0) * rArch;
    const y1i = yAxle + Math.sin(a1) * rArch;
    const z1i = zAxle + Math.cos(a1) * rArch;
    const y0o = yAxle + Math.sin(a0) * rOuter;
    const z0o = zAxle + Math.cos(a0) * rOuter;
    const y1o = yAxle + Math.sin(a1) * rOuter;
    const z1o = zAxle + Math.cos(a1) * rOuter;

    // Dark recessed wheel well inner barrel
    if (sideSign > 0) {
      addQuadOut(mbDark, [xIn, y0i, z0i], [xOut, y0i, z0i], [xOut, y1i, z1i], [xIn, y1i, z1i], colDark, { aoStrength: 0.55 });
      // Molded crimson outer lip flare
      addQuadOut(mbPaint, [xOut, y0i, z0i], [xOut, y0o, z0o], [xOut, y1o, z1o], [xOut, y1i, z1i], colCrimson, { aoStrength: 0.28 });
      addQuadOut(mbPaint, [xOut, y0o, z0o], [sideSign * halfBodyW, y0o, z0o], [sideSign * halfBodyW, y1o, z1o], [xOut, y1o, z1o], shadeColor(colCrimson, 0.94), { aoStrength: 0.24 });
    } else {
      addQuadOut(mbDark, [xIn, y1i, z1i], [xOut, y1i, z1i], [xOut, y0i, z0i], [xIn, y0i, z0i], colDark, { aoStrength: 0.55 });
      addQuadOut(mbPaint, [xOut, y1i, z1i], [xOut, y1o, z1o], [xOut, y0o, z0o], [xOut, y0i, z0i], colCrimson, { aoStrength: 0.28 });
      addQuadOut(mbPaint, [xOut, y1o, z1o], [sideSign * halfBodyW, y1o, z1o], [sideSign * halfBodyW, y0o, z0o], [xOut, y0o, z0o], shadeColor(colCrimson, 0.94), { aoStrength: 0.24 });
    }
  }
  // Mud flap at rear edge of arch
  mbDark.addBox(sideSign * (halfBodyW - 0.16), 0.26, zAxle - rArch - 0.04, 0.30, 0.26, 0.025, colDark, { groundY: 0.0, aoStrength: 0.45 });
}

function addTouringSeat(mbSeat, mbTrim, mbMetal, cx, yFloor, cz, colPrimary, colHead, colDark, colMetal, isDouble = true) {
  const offsets = isDouble ? [-0.245, 0.245] : [0.0];
  for (const dx of offsets) {
    const sx = cx + dx;
    // Pedestal base leg
    mbTrim.addBox(sx, yFloor + 0.20, cz - 0.02, 0.14, 0.40, 0.20, colDark, { groundY: yFloor, aoStrength: 0.38 });
    // Sculpted seat pan cushion
    mbSeat.addBox(sx, yFloor + 0.43, cz + 0.04, 0.42, 0.09, 0.44, colPrimary, { groundY: yFloor, aoStrength: 0.28 });
    // Side thigh bolsters
    for (const bs of [-1, 1]) {
      mbSeat.addBox(sx + bs * 0.19, yFloor + 0.47, cz + 0.04, 0.06, 0.08, 0.40, shadeColor(colPrimary, 0.90), { groundY: yFloor, aoStrength: 0.26 });
    }
    // Contoured reclined backrest shell (slight tilt back toward -Z)
    for (let r = 0; r < 3; r++) {
      const yr = yFloor + 0.54 + r * 0.18;
      const zr = cz - 0.16 - r * 0.036;
      const c = r === 2 ? colHead : colPrimary;
      mbSeat.addBox(sx, yr, zr, 0.41, 0.20, 0.085, c, { groundY: yFloor, aoStrength: 0.22 });
    }
    // Cream molded headrest cap
    mbSeat.addBox(sx, yFloor + 1.03, cz - 0.245, 0.34, 0.15, 0.085, colHead, { groundY: yFloor, aoStrength: 0.18 });
    // Stainless rear grab loop handle at headrest shoulder
    mbMetal.addTube(
      [
        [sx - 0.14, yFloor + 0.94, cz - 0.29],
        [sx - 0.12, yFloor + 1.02, cz - 0.32],
        [sx + 0.12, yFloor + 1.02, cz - 0.32],
        [sx + 0.14, yFloor + 0.94, cz - 0.29],
      ],
      0.012,
      4,
      colMetal,
      { aoStrength: 0.20 }
    );
  }
  // Outer folding armrests
  if (isDouble) {
    for (const bs of [-1, 1]) {
      mbTrim.addBox(cx + bs * 0.46, yFloor + 0.62, cz - 0.02, 0.045, 0.05, 0.32, colDark, { groundY: yFloor, aoStrength: 0.28 });
    }
  }
}

function buildTapatioTour() {
  const scene = new GltfSceneBuilder("V08_Tapatio_Tour_Doble_Piso");

  const matPaint = scene.addMaterial("Carroceria_Tapatio_Rojo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.24,
  });
  const matGold = scene.addMaterial("Franja_Dorada_Tapatio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.42,
    roughnessFactor: 0.28,
  });
  const matDark = scene.addMaterial("Goma_Chasis_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.78,
  });
  const matAlloy = scene.addMaterial("Aluminio_Cromo_Bus", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.24,
  });
  const matGlass = scene.addMaterial("Cristal_Panoramico_Bus", {
    baseColorFactor: [1, 1, 1, 0.56],
    metallicFactor: 0.28,
    roughnessFactor: 0.07,
    alphaMode: "BLEND",
  });
  const matSeat = scene.addMaterial("Tapiceria_Asientos_Tour", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.74,
  });
  const matCanopy = scene.addMaterial("Lona_Toldo_Crema", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.84,
    doubleSided: true,
  });
  const matAmberLED = scene.addMaterial("Tablero_LED_Ambar", {
    baseColorFactor: [1, 0.82, 0.40, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.56, 0.10],
  });
  const matHeadlamp = scene.addMaterial("Faros_Bus_Calidos", {
    baseColorFactor: [1, 0.96, 0.88, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.96, 0.88, 0.70],
  });
  const matTailLamp = scene.addMaterial("Calaveras_Rojas_Bus", {
    baseColorFactor: [0.95, 0.20, 0.12, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.92, 0.14, 0.06],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue compliant)
  const colCrimson = hexToLinear(entry.paletteHexes[0]); // #D9381E
  const colAmber = hexToLinear(entry.paletteHexes[1]);   // #FFB74D
  const colCream = hexToLinear(entry.paletteHexes[2]);   // #F4EAD8
  const colDark = hexToLinear(entry.paletteHexes[3]);    // #2B2825
  const colGold = hexToLinear(entry.paletteHexes[4]);    // #D8914E
  const colSlate = hexToLinear(entry.paletteHexes[5]);   // #5C544D
  const colAlloy = hexToLinear("#C4BEB3");
  const colGlass = hexToLinear("#2A231E", 0.56);
  const colSeatRed = hexToLinear("#A82D1C");
  const colWarmWhite = hexToLinear("#FFF3D8");
  const colTailRed = hexToLinear("#DF2618");

  const halfW = 1.25;
  const yAxle = 0.500;
  const zFrontAxle = 3.45;
  const zRearAxle = -2.65;
  const zBodyFront = 5.65;
  const zBodyRear = -5.18; // Leaves exterior rear staircase room to -5.86
  const ySkirt = 0.30;
  const yLowerFloor = 0.42;
  const yBelt = 1.24;
  const yWinTop = 2.18;
  const yUpperDeck = 2.52;

  const partNodes = new Map();

  // 1. Wheels_And_Wheel_Arches (front single steer + dual rear drive axles, minY = 0.000 m)
  {
    const grp = scene.createMeshGroup("Wheels_And_Wheel_Arches");
    const mbRubber = grp.addPrimitive(matDark, "tires_rubber");
    const mbAlloy = grp.addPrimitive(matAlloy, "wheels_alloy");
    const mbDark = grp.addPrimitive(matDark, "arches_dark");
    const mbPaint = grp.addPrimitive(matPaint, "arches_paint");

    // Solid axle tubes
    addLatheAxisX(mbDark, 0, yAxle, zFrontAxle, [[0.065, -0.98], [0.065, 0.98]], 10, colDark);
    addLatheAxisX(mbDark, 0, yAxle, zRearAxle, [[0.085, -0.82], [0.085, 0.82]], 10, colDark);
    // Differential pumpkin on rear axle
    mbDark.addSphere(0.0, yAxle, zRearAxle, 0.22, 0.20, 0.22, 8, 10, colSlate, { groundY: 0.0, aoStrength: 0.45 });

    for (const s of [-1, 1]) {
      // Front steer single tires (outer flush x = +-1.19)
      addBusTireAndRim(mbRubber, mbAlloy, mbDark, s * 1.04, yAxle, zFrontAxle, 0.30, s > 0, true, colDark, colAlloy, colSlate);
      addWheelArchFlare(mbPaint, mbDark, s, zFrontAxle, yAxle, halfW, 0.565, 0.42, colCrimson, colDark);

      // Dual rear drive tires (outer tire + inner tire with realistic gap)
      addBusTireAndRim(mbRubber, mbAlloy, mbDark, s * 1.07, yAxle, zRearAxle, 0.26, s > 0, false, colDark, colAlloy, colSlate);
      addBusTireAndRim(mbRubber, mbAlloy, mbDark, s * 0.77, yAxle, zRearAxle, 0.26, s > 0, false, colDark, colAlloy, colSlate);
      addWheelArchFlare(mbPaint, mbDark, s, zRearAxle, yAxle, halfW, 0.575, 0.64, colCrimson, colDark);
    }

    partNodes.set("Wheels_And_Wheel_Arches", scene.addNode({ name: "Wheels_And_Wheel_Arches", mesh: grp.index }));
  }

  // 2. Lower_Deck_Chassis_And_Bay (including external rear staircase!)
  {
    const grp = scene.createMeshGroup("Lower_Deck_Chassis_And_Bay");
    const mbPaint = grp.addPrimitive(matPaint, "lower_paint");
    const mbGold = grp.addPrimitive(matGold, "lower_gold");
    const mbDark = grp.addPrimitive(matDark, "lower_dark");
    const mbAlloy = grp.addPrimitive(matAlloy, "lower_alloy");
    const mbGlass = grp.addPrimitive(matGlass, "lower_glass");
    const mbTail = grp.addPrimitive(matTailLamp, "lower_tail");
    const mbAmber = grp.addPrimitive(matAmberLED, "lower_amber");

    // Low-floor chassis underbelly & deck floor slab
    mbDark.addBox(0, yLowerFloor - 0.08, (zBodyFront + zBodyRear) * 0.5, 2.34, 0.16, zBodyFront - zBodyRear - 0.2, colDark, { groundY: 0.0, aoStrength: 0.50 });
    mbDark.addBox(0, yLowerFloor + 0.01, (zBodyFront + zBodyRear) * 0.5, 2.36, 0.03, zBodyFront - zBodyRear - 0.1, colSlate, { groundY: 0.3, aoStrength: 0.28 });

    // Solid mid-deck floor / ceiling slab (y = 2.18 .. 2.52)
    mbPaint.addBox(0, 2.35, (zBodyFront + zBodyRear) * 0.5, halfW * 2, 0.34, zBodyFront - zBodyRear, colCrimson, { groundY: 1.0, aoStrength: 0.22 });
    // Sweeping gold & cream livery ribbon around mid fascia
    for (const s of [-1, 1]) {
      mbGold.addBox(s * (halfW + 0.012), 2.34, 0.15, 0.025, 0.10, zBodyFront - zBodyRear - 0.18, colAmber, { groundY: 1.0, aoStrength: 0.18 });
      mbPaint.addBox(s * (halfW + 0.010), 2.46, 0.15, 0.022, 0.07, zBodyFront - zBodyRear - 0.16, colCream, { groundY: 1.0, aoStrength: 0.16 });
    }

    // Lower side walls notched cleanly around front (z=3.45) & rear (z=-2.65) wheel arches
    const skirtSpans = [
      [zBodyRear, zRearAxle - 0.62],
      [zRearAxle + 0.62, zFrontAxle - 0.61],
      [zFrontAxle + 0.61, zBodyFront - 0.22],
    ];
    for (const s of [-1, 1]) {
      const xWall = s * (halfW - 0.05);
      for (const [z0, z1] of skirtSpans) {
        const len = z1 - z0;
        const zm = (z0 + z1) * 0.5;
        // On curbside (-X), leave recessed door bays at z=+4.60 and z=+0.55
        if (s < 0 && z0 < 0.0 && z1 > 2.0) {
          // Split around mid door (z = 0.02 .. 1.08)
          const l1 = 0.02 - z0;
          mbPaint.addBox(xWall, (ySkirt + yBelt) * 0.5, z0 + l1 * 0.5, 0.10, yBelt - ySkirt, l1, colCrimson, { groundY: 0.0, aoStrength: 0.34 });
          mbGold.addBox(s * (halfW + 0.012), 1.12, z0 + l1 * 0.5, 0.024, 0.09, l1, colAmber, { groundY: 0.0, aoStrength: 0.20 });
          const l2 = z1 - 1.08;
          mbPaint.addBox(xWall, (ySkirt + yBelt) * 0.5, 1.08 + l2 * 0.5, 0.10, yBelt - ySkirt, l2, colCrimson, { groundY: 0.0, aoStrength: 0.34 });
          mbGold.addBox(s * (halfW + 0.012), 1.12, 1.08 + l2 * 0.5, 0.024, 0.09, l2, colAmber, { groundY: 0.0, aoStrength: 0.20 });
        } else if (s < 0 && z0 > 4.0) {
          // Front curbside boarding door takes z = 4.10 .. 5.20 -> tiny skirt pillar after door
          mbPaint.addBox(xWall, (ySkirt + yBelt) * 0.5, 5.32, 0.10, yBelt - ySkirt, 0.26, colCrimson, { groundY: 0.0, aoStrength: 0.34 });
        } else {
          mbPaint.addBox(xWall, (ySkirt + yBelt) * 0.5, zm, 0.10, yBelt - ySkirt, len + 0.01, colCrimson, { groundY: 0.0, aoStrength: 0.34 });
          mbGold.addBox(s * (halfW + 0.012), 1.12, zm, 0.024, 0.09, len + 0.01, colAmber, { groundY: 0.0, aoStrength: 0.20 });
          mbPaint.addBox(s * (halfW + 0.010), 1.00, zm, 0.020, 0.06, len + 0.01, colCream, { groundY: 0.0, aoStrength: 0.20 });
          // Side amber marker LEDs
          mbAmber.addBox(s * (halfW + 0.018), 0.50, zm, 0.022, 0.05, 0.12, colAmber, { aoStrength: 0.0 });
        }
      }
      // Continuous upper panel bridge over wheel arches (y = 1.06 .. 1.24)
      for (const za of [zRearAxle, zFrontAxle]) {
        mbPaint.addBox(xWall, 1.18, za, 0.10, 0.20, 1.28, colCrimson, { groundY: 0.4, aoStrength: 0.28 });
        mbGold.addBox(s * (halfW + 0.012), 1.12, za, 0.024, 0.09, 1.28, colAmber, { groundY: 0.4, aoStrength: 0.20 });
      }

      // Lower panoramic window band (recessed behind sleek flush blacked-out pillars)
      const winZ0 = s < 0 ? -4.88 : -4.88;
      const winZ1 = s < 0 ? 3.98 : 5.38;
      const numPanes = s < 0 ? 5 : 6;
      const winSpan = winZ1 - winZ0;
      const paneW = winSpan / numPanes;
      for (let p = 0; p < numPanes; p++) {
        const pz0 = winZ0 + p * paneW;
        const pzm = pz0 + paneW * 0.5;
        // Skip curbside mid-door slot at p = 3 (around z = 0.0..1.1)
        if (s < 0 && Math.abs(pzm - 0.55) < 0.72) continue;
        // Mullion pillar
        mbDark.addBox(s * (halfW - 0.04), (yBelt + yWinTop) * 0.5, pz0, 0.08, yWinTop - yBelt, 0.11, colDark, { groundY: 0.8, aoStrength: 0.26 });
        // Upper/lower rubber bezel seals
        mbDark.addBox(s * (halfW - 0.04), yBelt + 0.03, pzm, 0.08, 0.06, paneW, colDark, { groundY: 0.8, aoStrength: 0.26 });
        mbDark.addBox(s * (halfW - 0.04), yWinTop - 0.03, pzm, 0.08, 0.06, paneW, colDark, { groundY: 0.8, aoStrength: 0.26 });
        // Recessed tinted panoramic glass pane
        mbGlass.addBox(s * (halfW - 0.065), (yBelt + yWinTop) * 0.5, pzm, 0.024, yWinTop - yBelt - 0.09, paneW - 0.09, colGlass, { groundY: 0.8, aoStrength: 0.12 });
      }
      // End solid rear corner pillar
      mbPaint.addBox(xWall, (yBelt + yWinTop) * 0.5, zBodyRear + 0.16, 0.11, yWinTop - yBelt, 0.34, colCrimson, { groundY: 0.8, aoStrength: 0.24 });

      // Diagonal ornamental gold swoosh arc along rear flank
      mbGold.addTube(
        [
          [s * (halfW + 0.015), 0.78, -4.95],
          [s * (halfW + 0.015), 1.02, -3.55],
          [s * (halfW + 0.015), 1.12, -1.80],
        ],
        0.032,
        6,
        colAmber,
        { groundY: 0.4, aoStrength: 0.18 }
      );
    }

    // Curbside (-X) bi-fold boarding doors (front z = 4.65, mid z = 0.55)
    for (const dz of [4.65, 0.55]) {
      const dw = dz > 2 ? 1.08 : 1.04;
      // Low stepwell threshold plate
      mbAlloy.addBox(-(halfW - 0.18), yLowerFloor - 0.04, dz, 0.36, 0.06, dw, colAlloy, { groundY: 0.0, aoStrength: 0.36 });
      // Twin glazed bi-fold door leaves
      for (const leaf of [-1, 1]) {
        const lzm = dz + leaf * dw * 0.25;
        mbDark.addBox(-(halfW - 0.045), 1.28, lzm, 0.055, 1.80, dw * 0.47, colDark, { groundY: 0.2, aoStrength: 0.28 });
        mbGlass.addBox(-(halfW - 0.058), 1.56, lzm, 0.022, 1.12, dw * 0.35, colGlass, { groundY: 0.4, aoStrength: 0.12 });
        mbPaint.addBox(-(halfW - 0.022), 0.72, lzm, 0.020, 0.62, dw * 0.42, colCrimson, { groundY: 0.2, aoStrength: 0.30 });
      }
      // Curbside amber entry grab rail inside doorway
      mbGold.addCylinder(-(halfW - 0.28), yLowerFloor, dz, 0.020, 0.020, 1.86, 8, colAmber, { groundY: yLowerFloor, aoStrength: 0.18 });
    }

    // Lower interior center bulkhead behind front driver zone (keeps interior rich)
    mbPaint.addBox(0.35, 1.32, 3.85, 0.90, 1.72, 0.08, shadeColor(colCream, 0.85), { groundY: 0.4, aoStrength: 0.30 });
    // Rear engine bay bulkhead wall (z = -5.18) with cooling louvers, taillights & bumper
    mbPaint.addBox(0, 1.44, zBodyRear, halfW * 2 - 0.04, 2.22, 0.14, colCrimson, { groundY: 0.2, aoStrength: 0.30 });
    mbDark.addBox(0, 0.36, zBodyRear - 0.08, halfW * 2, 0.26, 0.22, colDark, { groundY: 0.0, aoStrength: 0.42 });
    // Engine compartment horizontal louver vents
    for (let i = 0; i < 6; i++) {
      mbDark.addBox(-0.34, 0.66 + i * 0.08, zBodyRear - 0.075, 1.12, 0.035, 0.03, colSlate, { groundY: 0.0, aoStrength: 0.35 });
    }
    // Dual exhaust pipe tips beneath left-rear engine bay
    for (const ex of [0.68, 0.82]) {
      mbAlloy.addTube(
        [
          [ex, 0.24, zBodyRear + 0.22],
          [ex, 0.24, zBodyRear - 0.20],
        ],
        0.038,
        8,
        shadeColor(colAlloy, 0.72),
        { groundY: 0.0, aoStrength: 0.38 }
      );
    }
    // Rear LED taillight clusters (crimson + amber turn + warm reverse)
    for (const s of [-1, 1]) {
      const tx = s * 0.96;
      mbDark.addBox(tx, 1.18, zBodyRear - 0.08, 0.22, 0.64, 0.04, colDark, { groundY: 0.5, aoStrength: 0.28 });
      mbTail.addBox(tx, 1.36, zBodyRear - 0.105, 0.14, 0.18, 0.025, colTailRed, { aoStrength: 0.0 });
      mbAmber.addBox(tx, 1.16, zBodyRear - 0.105, 0.14, 0.14, 0.025, colAmber, { aoStrength: 0.0 });
      mbTail.addBox(tx, 0.96, zBodyRear - 0.105, 0.14, 0.14, 0.025, shadeColor(colTailRed, 0.85), { aoStrength: 0.0 });
    }
    // Rear gold trim fascia & license plate frame
    mbGold.addBox(0, 2.34, zBodyRear - 0.08, halfW * 2 - 0.08, 0.11, 0.03, colAmber, { groundY: 1.0, aoStrength: 0.18 });
    mbPaint.addBox(-0.34, 0.52, zBodyRear - 0.085, 0.44, 0.18, 0.03, colCream, { groundY: 0.0, aoStrength: 0.24 });

    // --- External Rear Boarding Staircase (climbing rear face from curbside -X toward +X upper landing) ---
    // Structural outer stringer rails & stepped landing
    const stairX0 = -0.82;
    const stairX1 = 0.78;
    const stairZ = -5.54;
    const stairSteps = 10;
    const stairBotY = 0.38;
    const stairTopY = yUpperDeck;
    for (let i = 0; i <= stairSteps; i++) {
      const t = i / stairSteps;
      const sx = stairX0 + (stairX1 - stairX0) * t;
      const sy = stairBotY + (stairTopY - stairBotY) * t;
      // Non-slip ribbed aluminum step tread
      mbDark.addBox(sx, sy, stairZ, 0.20, 0.045, 0.58, colSlate, { groundY: 0.0, aoStrength: 0.34 });
      mbAlloy.addBox(sx, sy + 0.026, stairZ - 0.26, 0.18, 0.015, 0.04, colAlloy, { groundY: 0.0, aoStrength: 0.24 });
      // Support gusset strut connecting back to rear bulkhead
      mbPaint.addBox(sx, sy - 0.12, -5.36, 0.06, 0.24, 0.34, shadeColor(colCrimson, 0.88), { groundY: 0.0, aoStrength: 0.36 });
    }
    // Lower entry platform step on curbside rear
    mbAlloy.addBox(-0.98, stairBotY - 0.02, stairZ, 0.34, 0.05, 0.58, colAlloy, { groundY: 0.0, aoStrength: 0.32 });
    // Upper rear landing bridge into open deck
    mbDark.addBox(0.96, yUpperDeck - 0.04, stairZ + 0.16, 0.48, 0.08, 0.88, colSlate, { groundY: 1.5, aoStrength: 0.24 });
    // Diagonal outer stair stringer beam
    mbPaint.addTube(
      [
        [stairX0 - 0.10, stairBotY - 0.05, -5.83],
        [stairX1 + 0.08, stairTopY - 0.04, -5.83],
      ],
      0.042,
      8,
      colCrimson,
      { groundY: 0.0, aoStrength: 0.28 }
    );
    // Gold/chrome tubular stair handrail + balusters
    mbGold.addTube(
      [
        [stairX0 - 0.14, stairBotY + 0.88, -5.83],
        [stairX1 + 0.12, stairTopY + 0.90, -5.83],
        [1.18, stairTopY + 0.90, -5.83],
        [1.18, stairTopY + 0.90, -5.18],
      ],
      0.024,
      8,
      colAmber,
      { groundY: 0.4, aoStrength: 0.18 }
    );
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const px = stairX0 + (stairX1 - stairX0) * t;
      const py = stairBotY + (stairTopY - stairBotY) * t;
      mbAlloy.addCylinder(px, py, -5.83, 0.016, 0.016, 0.90, 6, colAlloy, { groundY: 0.0, aoStrength: 0.22 });
    }
    mbAlloy.addCylinder(1.18, stairTopY, -5.83, 0.018, 0.018, 0.90, 6, colAlloy, { groundY: 1.5, aoStrength: 0.20 });

    partNodes.set("Lower_Deck_Chassis_And_Bay", scene.addNode({ name: "Lower_Deck_Chassis_And_Bay", mesh: grp.index }));
  }

  // 3. Upper_Open_Deck_And_Rails (coaming, curved wind deflector, tubular rails, partial rear canopy)
  {
    const grp = scene.createMeshGroup("Upper_Open_Deck_And_Rails");
    const mbPaint = grp.addPrimitive(matPaint, "upper_paint");
    const mbGold = grp.addPrimitive(matGold, "upper_gold");
    const mbAlloy = grp.addPrimitive(matAlloy, "upper_alloy");
    const mbDark = grp.addPrimitive(matDark, "upper_dark");
    const mbGlass = grp.addPrimitive(matGlass, "upper_glass");
    const mbCanopy = grp.addPrimitive(matCanopy, "upper_canopy");

    const yCoamTop = 3.04;
    const zFrontDeck = 5.56;
    const zRearDeck = -5.16;

    // Non-slip upper deck walkway floor mat
    mbDark.addBox(0, yUpperDeck + 0.015, (zFrontDeck + zRearDeck) * 0.5, 2.34, 0.03, zFrontDeck - zRearDeck - 0.14, colSlate, { groundY: 2.0, aoStrength: 0.24 });

    // Sculpted side coaming walls (crimson + gold ribbon + cream cap rail)
    for (const s of [-1, 1]) {
      mbPaint.addBox(s * (halfW - 0.04), (yUpperDeck + yCoamTop) * 0.5, (zFrontDeck + zRearDeck) * 0.5, 0.08, yCoamTop - yUpperDeck, zFrontDeck - zRearDeck, colCrimson, { groundY: 2.0, aoStrength: 0.24 });
      mbGold.addBox(s * (halfW + 0.008), 2.78, (zFrontDeck + zRearDeck) * 0.5, 0.022, 0.10, zFrontDeck - zRearDeck - 0.06, colAmber, { groundY: 2.0, aoStrength: 0.18 });
      mbPaint.addBox(s * (halfW - 0.04), yCoamTop + 0.02, (zFrontDeck + zRearDeck) * 0.5, 0.11, 0.05, zFrontDeck - zRearDeck + 0.02, colCream, { groundY: 2.0, aoStrength: 0.16 });

      // Upper tubular double safety rails (chrome/brass)
      const rx = s * (halfW - 0.04);
      mbAlloy.addTube(
        [
          [rx, 3.56, zRearDeck + 0.08],
          [rx, 3.56, zFrontDeck - 0.45],
        ],
        0.022,
        8,
        colAlloy,
        { aoStrength: 0.16 }
      );
      mbGold.addTube(
        [
          [rx, 3.30, zRearDeck + 0.08],
          [rx, 3.30, zFrontDeck - 0.45],
        ],
        0.017,
        6,
        colAmber,
        { aoStrength: 0.16 }
      );
      // Stanchions along side rail
      for (let z = zRearDeck + 0.22; z <= zFrontDeck - 0.55; z += 1.25) {
        mbAlloy.addCylinder(rx, yCoamTop + 0.03, z, 0.018, 0.018, 0.52, 7, colAlloy, { aoStrength: 0.18 });
      }
    }

    // Rear coaming wall leaving open boarding gate at +X (stairwell landing x = +0.58..+1.18)
    mbPaint.addBox(-0.34, (yUpperDeck + yCoamTop) * 0.5, zRearDeck, 1.82, yCoamTop - yUpperDeck, 0.08, colCrimson, { groundY: 2.0, aoStrength: 0.24 });
    mbPaint.addBox(-0.34, yCoamTop + 0.02, zRearDeck, 1.84, 0.05, 0.11, colCream, { groundY: 2.0, aoStrength: 0.16 });
    mbAlloy.addTube([[-1.21, 3.56, zRearDeck], [0.56, 3.56, zRearDeck]], 0.022, 8, colAlloy, { aoStrength: 0.16 });
    mbGold.addTube([[-1.21, 3.30, zRearDeck], [0.56, 3.30, zRearDeck]], 0.017, 6, colAmber, { aoStrength: 0.16 });
    for (const px of [-0.62, -0.02, 0.56]) {
      mbAlloy.addCylinder(px, yCoamTop + 0.03, zRearDeck, 0.018, 0.018, 0.52, 7, colAlloy, { aoStrength: 0.18 });
    }

    // Curved front coaming bow + aerodynamic tinted polycarbonate wind deflector
    const bowSegs = 12;
    for (let i = 0; i < bowSegs; i++) {
      const t0 = i / bowSegs;
      const t1 = (i + 1) / bowSegs;
      const x0 = -halfW + 0.04 + (halfW * 2 - 0.08) * t0;
      const x1 = -halfW + 0.04 + (halfW * 2 - 0.08) * t1;
      const z0 = zFrontDeck + 0.14 * (1 - Math.pow(x0 / halfW, 2));
      const z1 = zFrontDeck + 0.14 * (1 - Math.pow(x1 / halfW, 2));
      // Crimson curved front cowl (CCW outward facing +Z)
      addQuadOut(mbPaint, [x0, yUpperDeck, z0], [x1, yUpperDeck, z1], [x1, yCoamTop, z1 - 0.08], [x0, yCoamTop, z0 - 0.08], colCrimson, { groundY: 2.0, aoStrength: 0.22 });
      // Cream cap rim
      addQuadOut(mbPaint, [x0, yCoamTop, z0 - 0.08], [x1, yCoamTop, z1 - 0.08], [x1, yCoamTop + 0.05, z1 - 0.14], [x0, yCoamTop + 0.05, z0 - 0.14], colCream, { groundY: 2.0, aoStrength: 0.16 });
      // Sloped tinted polycarbonate wind deflector
      addQuadOut(mbGlass, [x0, yCoamTop + 0.05, z0 - 0.12], [x1, yCoamTop + 0.05, z1 - 0.12], [x1, 3.58, z1 - 0.44], [x0, 3.58, z0 - 0.44], colGlass, { groundY: 2.5, aoStrength: 0.10 });
    }
    // Curved chrome top rail along front wind deflector
    const frontRailPts = [];
    for (let i = 0; i <= bowSegs; i++) {
      const t = i / bowSegs;
      const x = -halfW + 0.04 + (halfW * 2 - 0.08) * t;
      const z = zFrontDeck + 0.14 * (1 - Math.pow(x / halfW, 2)) - 0.44;
      frontRailPts.push([x, 3.58, z]);
    }
    mbAlloy.addTube(frontRailPts, 0.024, 8, colAlloy, { aoStrength: 0.14 });

    // Partial rear arched canvas sun canopy (z = -4.65 .. -0.35, peak Y = 4.14 m!)
    const canZ0 = -4.65;
    const canZ1 = -0.35;
    const canW = 1.24;
    const canEaveY = 3.92;
    const canPeakY = 4.14;
    const canSegs = 12;
    for (let i = 0; i < canSegs; i++) {
      const u0 = (i / canSegs) * 2 - 1;
      const u1 = ((i + 1) / canSegs) * 2 - 1;
      const x0 = u0 * canW;
      const x1 = u1 * canW;
      const y0 = canEaveY + (canPeakY - canEaveY) * (1 - u0 * u0);
      const y1 = canEaveY + (canPeakY - canEaveY) * (1 - u1 * u1);
      // Canopy arched canvas skin (doubleSided material!)
      addQuadOut(mbCanopy, [x1, y1, canZ0], [x0, y0, canZ0], [x0, y0, canZ1], [x1, y1, canZ1], colCream, { groundY: 3.0, aoStrength: 0.14 });
      // Subtle crimson center & edge racing stripes on canvas top
      if (Math.abs(u0 + u1) * 0.5 > 0.72) {
        addQuadOut(mbPaint, [x1, y1 + 0.012, canZ0], [x0, y0 + 0.012, canZ0], [x0, y0 + 0.012, canZ1], [x1, y1 + 0.012, canZ1], colCrimson, { aoStrength: 0.12 });
      }
    }
    // Side scalloped crimson/gold fabric valance strips
    for (const s of [-1, 1]) {
      mbCanopy.addBox(s * canW, canEaveY - 0.075, (canZ0 + canZ1) * 0.5, 0.025, 0.15, canZ1 - canZ0, colCrimson, { aoStrength: 0.18 });
      mbGold.addBox(s * (canW + 0.014), canEaveY - 0.13, (canZ0 + canZ1) * 0.5, 0.012, 0.04, canZ1 - canZ0, colAmber, { aoStrength: 0.16 });
      // 3 slender chrome canopy support stanchions per side
      for (const cz of [canZ0 + 0.16, (canZ0 + canZ1) * 0.5, canZ1 - 0.16]) {
        mbAlloy.addCylinder(s * (canW - 0.03), yCoamTop, cz, 0.022, 0.020, canEaveY - yCoamTop, 8, colAlloy, { aoStrength: 0.18 });
      }
    }
    // Front & rear canopy valance flaps + transverse bow ribs
    for (const cz of [canZ0, canZ1]) {
      const archPts = [];
      for (let i = 0; i <= canSegs; i++) {
        const u = (i / canSegs) * 2 - 1;
        archPts.push([u * canW, canEaveY + (canPeakY - canEaveY) * (1 - u * u) - 0.01, cz]);
      }
      mbAlloy.addTube(archPts, 0.018, 6, colAlloy, { aoStrength: 0.16 });
      mbCanopy.addBox(0, canEaveY - 0.04, cz, canW * 2, 0.12, 0.025, colCrimson, { aoStrength: 0.18 });
    }
    // Interior canopy transverse rib bows
    for (let bz = canZ0 + 1.08; bz < canZ1 - 0.3; bz += 1.08) {
      const archPts = [];
      for (let i = 0; i <= canSegs; i++) {
        const u = (i / canSegs) * 2 - 1;
        archPts.push([u * canW, canEaveY + (canPeakY - canEaveY) * (1 - u * u) - 0.015, bz]);
      }
      mbAlloy.addTube(archPts, 0.014, 6, colAlloy, { aoStrength: 0.20 });
    }

    partNodes.set("Upper_Open_Deck_And_Rails", scene.addNode({ name: "Upper_Open_Deck_And_Rails", mesh: grp.index }));
  }

  // 4. Touring_Seat_Rows (upper open-deck rows + lower cabin seats + driver cockpit seat/wheel)
  {
    const grp = scene.createMeshGroup("Touring_Seat_Rows");
    const mbSeat = grp.addPrimitive(matSeat, "seats_upholstery");
    const mbTrim = grp.addPrimitive(matDark, "seats_bases");
    const mbMetal = grp.addPrimitive(matAlloy, "seats_grabs");

    // Upper open deck: 8 rows of contoured 2+2 touring double seats (rear right row skipped for stairwell)
    const upperRowZ = [4.42, 3.22, 2.02, 0.82, -0.38, -1.58, -2.78, -3.98];
    for (let r = 0; r < upperRowZ.length; r++) {
      const rz = upperRowZ[r];
      // Curbside (-X) double seat
      addTouringSeat(mbSeat, mbTrim, mbMetal, -0.68, yUpperDeck + 0.03, rz, colSeatRed, colCream, colDark, colAlloy, true);
      // Driver side (+X) double seat (skip very rear row for stairwell opening!)
      if (r < upperRowZ.length - 1) {
        addTouringSeat(mbSeat, mbTrim, mbMetal, 0.68, yUpperDeck + 0.03, rz, colSeatRed, colCream, colDark, colAlloy, true);
      }
    }

    // Lower deck passenger seats (visible cleanly through tinted panoramic windows!)
    const lowerRowZ = [2.45, 1.35, -0.85, -1.95, -3.35, -4.35];
    for (const rz of lowerRowZ) {
      addTouringSeat(mbSeat, mbTrim, mbMetal, 0.66, yLowerFloor + 0.02, rz, colSeatRed, colGold, colDark, colAlloy, true);
      if (Math.abs(rz - 0.55) > 0.72) {
        addTouringSeat(mbSeat, mbTrim, mbMetal, -0.66, yLowerFloor + 0.02, rz, colSeatRed, colGold, colDark, colAlloy, true);
      }
    }

    // Driver cockpit seat + dashboard + angled steering wheel on +X (LEFT side facing +Z!)
    addTouringSeat(mbSeat, mbTrim, mbMetal, 0.66, yLowerFloor + 0.16, 4.48, colDark, colGold, colDark, colAlloy, false);
    mbTrim.addBox(0.54, 1.04, 5.18, 1.24, 0.44, 0.56, colDark, { groundY: 0.4, aoStrength: 0.36 });
    mbMetal.addTube(
      [
        [0.66, 1.02, 5.06],
        [0.66, 1.24, 4.86],
      ],
      0.024,
      8,
      colSlate,
      { aoStrength: 0.25 }
    );
    // Steering wheel torus-like segmented ring
    const swPts = [];
    for (let i = 0; i <= 14; i++) {
      const a = (TAU * i) / 14;
      swPts.push([0.66 + Math.cos(a) * 0.21, 1.25 + Math.sin(a) * 0.16, 4.84 - Math.sin(a) * 0.12]);
    }
    mbTrim.addTube(swPts, 0.018, 6, colDark, { aoStrength: 0.25 });

    partNodes.set("Touring_Seat_Rows", scene.addNode({ name: "Touring_Seat_Rows", mesh: grp.index }));
  }

  // 5. Front_Windshield_And_Mirrors (curved front mask, glass, wipers, destination LED board, coach wing mirrors, bumper & headlamps)
  {
    const grp = scene.createMeshGroup("Front_Windshield_And_Mirrors");
    const mbPaint = grp.addPrimitive(matPaint, "front_paint");
    const mbGold = grp.addPrimitive(matGold, "front_gold");
    const mbDark = grp.addPrimitive(matDark, "front_dark");
    const mbAlloy = grp.addPrimitive(matAlloy, "front_alloy");
    const mbGlass = grp.addPrimitive(matGlass, "front_glass");
    const mbAmber = grp.addPrimitive(matAmberLED, "front_amber");
    const mbHead = grp.addPrimitive(matHeadlamp, "front_head");

    const fSegs = 12;
    const zFrontBase = zBodyFront;
    // Lower sculpted curved bumper & grille nose apron (y = 0.28 .. 1.24)
    for (let i = 0; i < fSegs; i++) {
      const t0 = i / fSegs;
      const t1 = (i + 1) / fSegs;
      const x0 = -halfW + (halfW * 2) * t0;
      const x1 = -halfW + (halfW * 2) * t1;
      const curve0 = 0.20 * (1 - Math.pow(x0 / halfW, 2));
      const curve1 = 0.20 * (1 - Math.pow(x1 / halfW, 2));
      const z0 = zFrontBase + curve0;
      const z1 = zFrontBase + curve1;
      // Dark sculpted bumper lip (CCW outward facing +Z)
      addQuadOut(mbDark, [x0, 0.28, z0 + 0.04], [x1, 0.28, z1 + 0.04], [x1, 0.62, z1 + 0.02], [x0, 0.62, z0 + 0.02], colDark, { groundY: 0.0, aoStrength: 0.34 });
      // Crimson front body apron
      addQuadOut(mbPaint, [x0, 0.62, z0 + 0.02], [x1, 0.62, z1 + 0.02], [x1, yBelt, z1], [x0, yBelt, z0], colCrimson, { groundY: 0.0, aoStrength: 0.26 });
      // Curved panoramic lower front windshield (y = 1.24 .. 2.30)
      addQuadOut(mbGlass, [x0, yBelt, z0 - 0.02], [x1, yBelt, z1 - 0.02], [x1, 2.28, z1 - 0.14], [x0, 2.28, z0 - 0.14], colGlass, { groundY: 1.0, aoStrength: 0.10 });
      // Brow fascia band above windshield housing LED route sign
      addQuadOut(mbPaint, [x0, 2.28, z0 - 0.14], [x1, 2.28, z1 - 0.14], [x1, yUpperDeck + 0.02, z1 - 0.06], [x0, yUpperDeck + 0.02, z0 - 0.06], colCrimson, { groundY: 1.5, aoStrength: 0.20 });
    }
    // Thick A-pillars framing curved front windshield
    for (const s of [-1, 1]) {
      mbDark.addTube(
        [
          [s * (halfW - 0.03), yBelt, zFrontBase - 0.01],
          [s * (halfW - 0.03), 2.28, zFrontBase - 0.12],
        ],
        0.048,
        8,
        colDark,
        { aoStrength: 0.24 }
      );
      // Chrome lower side transition trim
      mbGold.addBox(s * 0.90, 1.02, zFrontBase + 0.09, 0.56, 0.055, 0.04, colAmber, { groundY: 0.6, aoStrength: 0.18 });
    }

    // Slatted radiator intake grille & license plate frame
    mbDark.addBox(0, 0.72, zFrontBase + 0.21, 1.12, 0.28, 0.04, colDark, { groundY: 0.0, aoStrength: 0.34 });
    for (let i = 0; i < 4; i++) {
      mbAlloy.addBox(0, 0.62 + i * 0.065, zFrontBase + 0.232, 1.04, 0.022, 0.02, colAlloy, { groundY: 0.0, aoStrength: 0.22 });
    }
    mbPaint.addBox(0, 0.42, zFrontBase + 0.245, 0.42, 0.16, 0.03, colCream, { groundY: 0.0, aoStrength: 0.24 });
    // Raised gold coach crest medallion on nose
    mbGold.addCylinder(0, 1.04, zFrontBase + 0.20, 0.09, 0.08, 0.03, 12, colAmber, { aoStrength: 0.16 });

    // Dual round warm headlamps + amber fog & turn signals
    for (const s of [-1, 1]) {
      mbDark.addBox(s * 0.90, 0.74, zFrontBase + 0.11, 0.48, 0.20, 0.08, colDark, { groundY: 0.2, aoStrength: 0.28 });
      // Main headlamp lens + chrome ring
      mbAlloy.addSphere(s * 0.80, 0.74, zFrontBase + 0.15, 0.088, 0.088, 0.036, 8, 12, colAlloy, { aoStrength: 0.18 });
      mbHead.addSphere(s * 0.80, 0.74, zFrontBase + 0.168, 0.072, 0.072, 0.022, 8, 12, colWarmWhite, { aoStrength: 0.0 });
      // Inner amber turn indicator
      mbAmber.addSphere(s * 1.02, 0.74, zFrontBase + 0.145, 0.055, 0.055, 0.022, 6, 10, colAmber, { aoStrength: 0.0 });
      // Lower round fog lamp in bumper
      mbHead.addSphere(s * 0.94, 0.43, zFrontBase + 0.15, 0.056, 0.056, 0.024, 6, 10, colWarmWhite, { aoStrength: 0.0 });
    }

    // Twin sweeping windshield wipers resting across curved glass
    for (const wx of [-0.58, 0.42]) {
      mbDark.addTube(
        [
          [wx, yBelt + 0.04, zFrontBase + 0.16],
          [wx + 0.18, 1.62, zFrontBase + 0.08],
          [wx + 0.24, 2.02, zFrontBase + 0.02],
        ],
        0.015,
        6,
        colDark,
        { aoStrength: 0.22 }
      );
    }

    // Front illuminated amber LED destination board ("TAPATIO TOUR")
    mbDark.addBox(0, 2.38, zFrontBase + 0.08, 1.54, 0.22, 0.08, colDark, { aoStrength: 0.24 });
    // Crisp glowing LED text bar glyphs
    const glyphOffsets = [-0.56, -0.44, -0.32, -0.20, -0.06, 0.06, 0.18, 0.34, 0.46, 0.56];
    for (const gx of glyphOffsets) {
      mbAmber.addBox(gx, 2.38, zFrontBase + 0.125, 0.075, 0.11, 0.016, colAmber, { aoStrength: 0.0 });
    }

    // Dual sweeping coach wing mirrors (goose-neck tubular brackets + main & spotter mirror pods)
    for (const s of [-1, 1]) {
      mbDark.addTube(
        [
          [s * 1.18, 2.28, zFrontBase - 0.16],
          [s * 1.32, 2.36, zFrontBase + 0.26],
          [s * 1.38, 2.18, zFrontBase + 0.36],
          [s * 1.38, 1.88, zFrontBase + 0.34],
        ],
        0.022,
        7,
        colDark,
        { aoStrength: 0.22 }
      );
      // Lower stabilizing strut arm
      mbDark.addTube(
        [
          [s * 1.22, 1.72, zFrontBase - 0.02],
          [s * 1.38, 1.88, zFrontBase + 0.34],
        ],
        0.016,
        6,
        colDark,
        { aoStrength: 0.24 }
      );
      // Main convex upper mirror housing + glass face
      mbDark.addBox(s * 1.41, 2.02, zFrontBase + 0.34, 0.10, 0.34, 0.15, colDark, { aoStrength: 0.24 });
      mbAlloy.addBox(s * 1.41, 2.02, zFrontBase + 0.26, 0.08, 0.28, 0.018, colAlloy, { aoStrength: 0.14 });
      // Lower wide-angle spotter mirror
      mbDark.addBox(s * 1.41, 1.76, zFrontBase + 0.34, 0.09, 0.13, 0.12, colDark, { aoStrength: 0.24 });
      mbAlloy.addBox(s * 1.41, 1.76, zFrontBase + 0.275, 0.07, 0.10, 0.016, colAlloy, { aoStrength: 0.14 });
    }

    partNodes.set("Front_Windshield_And_Mirrors", scene.addNode({ name: "Front_Windshield_And_Mirrors", mesh: grp.index }));
  }

  // Root node strictly matching entry.requiredParts order
  const rootName = entry.requiredParts[0];
  const childIndices = entry.requiredParts.slice(1).map((name) => {
    const idx = partNodes.get(name);
    if (idx === undefined) throw new Error(`Missing built node for required part: ${name}`);
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: childIndices,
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
    author: "roomies-wave2-swarm",
    glbFile: entry.glbFile,
    builderScript: "build_V08.mjs",
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildTapatioTour();
