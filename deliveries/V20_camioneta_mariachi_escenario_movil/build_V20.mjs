#!/usr/bin/env node
/**
 * Wave-3 Vehicle Shard Builder: V20 - Camioneta Mariachi Escenario Movil
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Cultural & mechanical fidelity (Jalisco Custom Charro Flatbed Mariachi Stage Truck,
 * 2.42 x 3.27 x 6.76 m, grounded strictly at Y = 0.0000 m):
 *   - Vintage custom truck ladder chassis, axles, dual chrome side exhausts, and 6 X-lathed
 *     wide-whitewall tires (2 front + 4 dual rear) with gold artillery spokes & chrome moon hubcaps
 *   - Glossy obsidian-black (#2B2624) 1950s rounded pickup cab trimmed with gold charro botonadura
 *     filigree (#E8B73F), bulbous fenders, waterfall chrome/gold grille, split V-windshield & air horns
 *   - Raised 4.10 m varnished parota/cedar plank performance stage deck with crimson-and-gold
 *     charro greca valance skirt, bullion tassels, warm stage footlights, and rear 3-step stairs
 *   - Forged obsidian-and-gold wrought-iron stage balustrades with 22 lyre & S-scroll volutes
 *   - Twin mixtilinear Baroque-Charro proscenium marquee arches draped with 38 warm amber bulbs
 *     and catenary festoon cables
 *   - Twin concert PA subwoofer + horn-array speaker stacks, 3 floor wedge monitors & mixer rack
 *   - 5 vintage chrome ribbon-microphone boom stands, crowning Golden Guitarron & Sombrero crest,
 *     plus sculpted 3D Guitarron, brass trumpets & embroidered Charro Sombrero on stage!
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "V20";
const BUILDER_NAME = "build_V20.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
}

function aoShade(rgba, y, ny, groundY = 0.0, aoStrength = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStrength) + aoStrength * (1.0 - Math.exp(-h / 1.2));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return shadeColor(rgba, clamp(fade * dir * extra, 0.25, 1.06));
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/**
 * Revolve a 2D [lx, r] profile around the horizontal X axis through (xOffset, cy, cz).
 * When segs % 4 === 0, angle 3*PI/2 hits sin = -1.000000 -> exact minY = 0.0000 m!
 */
function addLatheX(mb, xOffset, cy, cz, profileXR, segs, rgba, opts = {}) {
  const nSeg = Math.max(4, segs);
  const phase = opts.phase ?? 0.0;
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.36;
  const extra = opts.extraAO ?? 1.0;

  let accumS = 0.0;
  for (let s = 0; s < profileXR.length - 1; s++) {
    const [lx0, r0] = profileXR[s];
    const [lx1, r1] = profileXR[s + 1];
    const dx = lx1 - lx0;
    const dr = r1 - r0;
    const segLen = Math.hypot(dx, dr);
    if (segLen < 1e-7) continue;

    const nx = -dr / segLen;
    const nr = dx / segLen;
    const v0Start = mb.vertexCount;
    const xA = xOffset + lx0;
    const xB = xOffset + lx1;
    const rMean = Math.max(0.05, (r0 + r1) * 0.5);

    for (let i = 0; i <= nSeg; i++) {
      const a = phase + (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const yA = cy + r0 * sa;
      const zA = cz + r0 * ca;
      const ny = nr * sa;
      const nz = nr * ca;
      mb.addVertex(xA, yA, zA, nx, ny, nz, (i / nSeg) * TAU * rMean, accumS, aoShade(rgba, yA, ny, groundY, aoStr, extra));
    }
    const v1Start = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = phase + (TAU * i) / nSeg;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const yB = cy + r1 * sa;
      const zB = cz + r1 * ca;
      const ny = nr * sa;
      const nz = nr * ca;
      mb.addVertex(xB, yB, zB, nx, ny, nz, (i / nSeg) * TAU * rMean, accumS + segLen, aoShade(rgba, yB, ny, groundY, aoStr, extra));
    }

    const deg0 = Math.abs(r0) < 1e-6;
    const deg1 = Math.abs(r1) < 1e-6;
    for (let i = 0; i < nSeg; i++) {
      if (deg0 && deg1) continue;
      if (deg0) mb.addTriangle(v0Start + i, v1Start + i, v1Start + i + 1);
      else if (deg1) mb.addTriangle(v0Start + i, v1Start + i, v0Start + i + 1);
      else mb.addQuad(v0Start + i, v1Start + i, v1Start + i + 1, v0Start + i + 1);
    }
    accumS += segLen;
  }
}

function addLoftSurface(mb, stations, rgba, opts = {}) {
  const K = stations.length;
  if (K < 2) return;
  const M = stations[0].length;
  if (M < 2) return;
  const closed = Boolean(opts.closedLoop);
  const flip = Boolean(opts.flip);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.26;
  const extra = opts.extraAO ?? 1.0;
  const cols = closed ? M + 1 : M;

  const ringStarts = [];
  for (let k = 0; k < K; k++) {
    const start = mb.vertexCount;
    ringStarts.push(start);
    const prevR = stations[Math.max(0, k - 1)];
    const nextR = stations[Math.min(K - 1, k + 1)];
    const curR = stations[k];

    for (let c = 0; c < cols; c++) {
      const j = c % M;
      const jPrev = closed ? (j - 1 + M) % M : Math.max(0, j - 1);
      const jNext = closed ? (j + 1) % M : Math.min(M - 1, j + 1);
      const p = curR[j];
      const tk = [nextR[j][0] - prevR[j][0], nextR[j][1] - prevR[j][1], nextR[j][2] - prevR[j][2]];
      const tj = [curR[jNext][0] - curR[jPrev][0], curR[jNext][1] - curR[jPrev][1], curR[jNext][2] - curR[jPrev][2]];
      let [nx, ny, nz] = norm3(...cross3(tk, tj));
      if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      mb.addVertex(
        p[0], p[1], p[2],
        nx, ny, nz,
        c / (cols - 1), k / (K - 1),
        aoShade(rgba, p[1], ny, groundY, aoStr, extra)
      );
    }
  }

  for (let k = 0; k < K - 1; k++) {
    const a0 = ringStarts[k];
    const b0 = ringStarts[k + 1];
    for (let c = 0; c < cols - 1; c++) {
      if (!flip) mb.addQuad(a0 + c, b0 + c, b0 + c + 1, a0 + c + 1);
      else mb.addQuad(a0 + c, a0 + c + 1, b0 + c + 1, b0 + c);
    }
  }
}

function buildMariachiMovil() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V20_Camioneta_Mariachi_Escenario_Movil");

  // Strictly Zero-Blue Festive Charro & Stage PBR Materials
  const matObsidianGloss = scene.addMaterial("Carroceria_Obsidiana_Charra", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.20,
  });
  const matCharroGold = scene.addMaterial("Botonadura_Oro_Y_Laton", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.24,
  });
  const matChromeSilver = scene.addMaterial("Cromo_Defensas_Y_Microfonos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.90,
    roughnessFactor: 0.18,
  });
  const matParotaTimber = scene.addMaterial("Madera_Parota_Y_Guitarron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.48,
  });
  const matCrimsonVelvet = scene.addMaterial("Terciopelo_Carmesi_Y_Cara_Blanca", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
  });
  const matRubberMatte = scene.addMaterial("Llantas_Y_Bafles_Acusticos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.78,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Vintage_Bronce", {
    baseColorFactor: [0.34, 0.29, 0.24, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.08,
  });
  const matAmberBulb = scene.addMaterial("Focos_Marquesina_Y_Faros_Ambar", {
    baseColorFactor: [1.0, 0.86, 0.50, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.62, 0.14],
  });
  const matOrangeNeon = scene.addMaterial("Letrero_Mariachi_Naranja", {
    baseColorFactor: [1.0, 0.46, 0.10, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.36, 0.04],
  });

  // Zero-Blue Linear Colors from WORK_QUEUE.json paletteHexes
  const colObsidian = hexToLinear("#2B2624");
  const colTireBlack = hexToLinear("#1C1A18");
  const colCharroGold = hexToLinear("#E8B73F");
  const colCrimson = hexToLinear("#C83226");
  const colWhitewall = hexToLinear("#F4EAD8");
  const colMarigold = hexToLinear("#FF6B00");
  const colTimber = hexToLinear("#8A5E3B");
  const colTimberLight = hexToLinear("#B58052");
  const colChrome = hexToLinear("#DFD6C7");
  const colAmber = hexToLinear("#FFB74D");

  const childNodes = [];

  // Core dimensions: 2.42 m (X) x 3.27 m (Y) x 6.76 m (Z), front faces +Z
  const zFrontAxle = 2.18;
  const zRearAxle = -1.72;
  const rWheel = 0.42; // 0.84 m diameter vintage truck whitewall tires grounded strictly at Y = 0.0000 m
  const stageY = 1.08;

  // =========================================================================
  // 1. Pickup_Chassis_And_Whitewalls (Frame, Chrome Pipes & 6 Whitewalls!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Pickup_Chassis_And_Whitewalls");
    const mbTire = grp.addPrimitive(matRubberMatte, "vintage_tires_and_chassis");
    const mbWhite = grp.addPrimitive(matCrimsonVelvet, "wide_ivory_whitewall_sidewalls");
    const mbGold = grp.addPrimitive(matCharroGold, "gold_artillery_rims_and_acorn_lugs");
    const mbChrome = grp.addPrimitive(matChromeSilver, "chrome_moon_hubcaps_and_exhaust");

    // Heavy vintage ladder chassis rails, crossmembers, axles & differential
    for (const sx of [-0.42, 0.42]) {
      mbTire.addBox(sx, 0.62, 0.0, 0.09, 0.18, 6.20, colObsidian, { groundY: 0.0, aoStrength: 0.40 });
    }
    mbTire.addTube([[-0.92, rWheel, zFrontAxle], [0.92, rWheel, zFrontAxle]], 0.048, 10, colObsidian, { groundY: 0.0 });
    mbTire.addTube([[-0.96, rWheel, zRearAxle], [0.96, rWheel, zRearAxle]], 0.064, 10, colObsidian, { groundY: 0.0 });
    mbTire.addSphere(0, rWheel, zRearAxle, 0.18, 0.18, 0.19, 8, 10, colObsidian, { groundY: 0.0 });

    // Twin Polished Chrome Side-Exit Lake-Pipe Exhausts running beneath cab running boards!
    for (const sx of [-1, 1]) {
      mbChrome.addTube(
        [
          [sx * 0.56, 0.48, 1.95],
          [sx * 0.96, 0.36, 1.65],
          [sx * 0.98, 0.36, 0.55],
          [sx * 1.06, 0.35, 0.45],
        ],
        0.036,
        10,
        colChrome,
        { groundY: 0.0, aoStrength: 0.20 }
      );
    }

    /**
     * Vintage Wide-Whitewall Truck Wheel with Gold Artillery Rim & Chrome Baby-Moon Hubcap (minY = 0.0000 m!)
     */
    const addWhitewallWheel = (wx, wz, outSign) => {
      const cy = rWheel;
      const hw = 0.118;
      const rRim = 0.235;

      // Black rubber tread & inner carcass
      const tireProf = [
        [-hw * 0.78, rRim],
        [-hw * 0.98, rRim + 0.04],
        [-hw * 1.00, rRim + 0.11],
        [-hw * 0.88, rWheel - 0.016],
        [-hw * 0.62, rWheel],
        [hw * 0.62, rWheel],
        [hw * 0.88, rWheel - 0.016],
        [hw * 1.00, rRim + 0.11],
        [hw * 0.98, rRim + 0.04],
        [hw * 0.78, rRim],
      ];
      addLatheX(mbTire, wx, cy, wz, tireProf, 48, colTireBlack, {
        groundY: 0.0,
        aoStrength: 0.38,
      });

      // Classic Wide Cream-Ivory Whitewall Sidewall Ring facing outward!
      const wwX = wx + outSign * (hw * 1.005);
      const wwProf = outSign > 0
        ? [[0.0, rRim + 0.015], [0.005, rRim + 0.04], [0.005, rRim + 0.115], [0.0, rRim + 0.13]]
        : [[0.0, rRim + 0.13], [-0.005, rRim + 0.115], [-0.005, rRim + 0.04], [0.0, rRim + 0.015]];
      addLatheX(mbWhite, wwX, cy, wz, wwProf, 48, colWhitewall, {
        groundY: 0.0,
        aoStrength: 0.16,
      });

      // Charro Gold Artillery Steel Rim + Chrome Baby-Moon Dome Hubcap + 8 Gold Acorn Lug Nuts
      const rimProf = outSign > 0
        ? [[-hw * 0.6, rRim], [hw * 0.78, rRim + 0.01], [hw * 0.62, rRim - 0.03], [hw * 0.56, 0.11], [hw * 0.62, 0.0]]
        : [[-hw * 0.62, 0.0], [-hw * 0.56, 0.11], [-hw * 0.62, rRim - 0.03], [-hw * 0.78, rRim + 0.01], [hw * 0.6, rRim]];
      addLatheX(mbGold, wx, cy, wz, rimProf, 32, colCharroGold, { groundY: 0.0, aoStrength: 0.22 });

      const moonProf = outSign > 0
        ? [[0.0, 0.105], [0.038, 0.075], [0.052, 0.0]]
        : [[-0.052, 0.0], [-0.038, 0.075], [0.0, 0.105]];
      addLatheX(mbChrome, wx + outSign * (hw * 0.60), cy, wz, moonProf, 24, colChrome, {
        groundY: 0.0,
        aoStrength: 0.14,
      });

      for (let k = 0; k < 8; k++) {
        const a = (TAU * k) / 8;
        mbGold.addSphere(
          wx + outSign * (hw * 0.60),
          cy + 0.135 * Math.sin(a),
          wz + 0.135 * Math.cos(a),
          0.014,
          0.014,
          0.014,
          5,
          6,
          colCharroGold,
          { groundY: 0.0 }
        );
      }
    };

    // 2 Front Steer Whitewalls + 4 Dual Rear Whitewalls
    addWhitewallWheel(-0.96, zFrontAxle, -1);
    addWhitewallWheel(0.96, zFrontAxle, 1);
    addWhitewallWheel(-0.68, zRearAxle, -1);
    addWhitewallWheel(-0.98, zRearAxle, -1);
    addWhitewallWheel(0.68, zRearAxle, 1);
    addWhitewallWheel(0.98, zRearAxle, 1);

    childNodes.push(scene.addNode({ name: "Pickup_Chassis_And_Whitewalls", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Obsidian_Gold_Charro_Cab (1950s Obsidian & Gold Filigree Pickup Cab)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Obsidian_Gold_Charro_Cab");
    const mbObsidian = grp.addPrimitive(matObsidianGloss, "vintage_obsidian_cab_and_hood");
    const mbGold = grp.addPrimitive(matCharroGold, "charro_gold_botonadura_and_scrolls");
    const mbChrome = grp.addPrimitive(matChromeSilver, "vintage_grille_bumper_and_horns");
    const mbVelvet = grp.addPrimitive(matCrimsonVelvet, "crimson_velvet_bench_interior");
    const mbGlass = grp.addPrimitive(matWarmGlass, "split_v_windshield_and_windows");
    const mbLamp = grp.addPrimitive(matAmberBulb, "vintage_round_headlamps");

    // Sculpted Rounded 1956-Style Bulbous Nose & Engine Hood (Z = +1.95 -> +3.26 m, Y = 0.78 -> 1.56 m)
    const hoodSpecs = [
      { z: 1.92, y0: 0.80, y1: 1.56, hw: 0.88 },
      { z: 2.45, y0: 0.78, y1: 1.53, hw: 0.84 },
      { z: 2.95, y0: 0.76, y1: 1.44, hw: 0.76 },
      { z: 3.24, y0: 0.75, y1: 1.30, hw: 0.66 },
    ];
    const hoodSt = hoodSpecs.map((s) => [
      [-s.hw, s.y0, s.z],
      [-s.hw, s.y1 - 0.16, s.z],
      [-s.hw * 0.76, s.y1, s.z],
      [0, s.y1 + 0.06, s.z],
      [s.hw * 0.76, s.y1, s.z],
      [s.hw, s.y1 - 0.16, s.z],
      [s.hw, s.y0, s.z],
    ]);
    addLoftSurface(mbObsidian, hoodSt, colObsidian, { flip: true, groundY: 0.0, aoStrength: 0.22 });
    // Center Golden Hood Spear Ornament & Eagle Crest
    mbGold.addTube([[0, 1.63, 1.95], [0, 1.58, 2.55], [0, 1.46, 3.16]], 0.022, 6, colCharroGold, { groundY: 1.0 });
    mbGold.addSphere(0, 1.44, 3.18, 0.04, 0.06, 0.09, 6, 8, colCharroGold, { groundY: 1.0 });

    // Bulbous Vintage Curved Front Pontoon Fenders + Running Boards + Charro Gold Botonadura Studs!
    for (const sx of [-1, 1]) {
      const fenderSt = [];
      for (let k = 0; k <= 12; k++) {
        const a = -0.12 + (k / 12) * (Math.PI + 0.24);
        const rIn = 0.49;
        const rOut = 0.64;
        fenderSt.push([
          [sx * 0.74, rWheel + rOut * Math.sin(a) + 0.04, zFrontAxle + rOut * Math.cos(a)],
          [sx * 1.13, rWheel + rOut * Math.sin(a), zFrontAxle + rOut * Math.cos(a)],
          [sx * 1.15, rWheel + rIn * Math.sin(a), zFrontAxle + rIn * Math.cos(a)],
        ]);
      }
      addLoftSurface(mbObsidian, fenderSt, colObsidian, {
        flip: sx > 0,
        groundY: 0.0,
        aoStrength: 0.24,
      });
      // Running board connecting front fender to cab rear
      mbObsidian.addBox(sx * 1.02, 0.45, 1.24, 0.24, 0.06, 0.88, colObsidian, { groundY: 0.0 });
      mbGold.addBox(sx * 1.145, 0.45, 1.24, 0.02, 0.04, 0.86, colCharroGold, { groundY: 0.0 });

      // 7 Silver-and-Gold Charro Botonadura Conchos along Fender & Door Beltline!
      for (let b = 0; b < 7; b++) {
        const bz = 0.92 + b * 0.28;
        const bx = b < 4 ? sx * 0.99 : sx * 1.15;
        const by = b < 4 ? 1.40 : 0.94;
        mbGold.addSphere(bx, by, bz, 0.016, 0.036, 0.036, 6, 8, colCharroGold, { groundY: 0.5 });
      }
    }

    // Vintage Chrome & Gold Waterfall Grille, Wide Curved Front Bumper & Round Chrome-Bezel Headlamps
    mbChrome.addBox(0, 1.02, 3.25, 1.24, 0.48, 0.10, colChrome, { groundY: 0.0 });
    for (let g = -4; g <= 4; g++) {
      mbGold.addCylinder(g * 0.12, 0.80, 3.30, 0.022, 0.022, 0.44, 8, colCharroGold, { groundY: 0.0 });
    }
    mbChrome.addBox(0, 0.58, 3.34, 2.26, 0.18, 0.14, colChrome, { groundY: 0.0 });
    for (const sx of [-0.62, 0.62]) {
      mbChrome.addBox(sx, 0.62, 3.40, 0.10, 0.28, 0.10, colChrome, { groundY: 0.0 });
    }
    for (const sx of [-0.88, 0.88]) {
      mbChrome.addCylinder(sx, 1.04, 3.16, 0.14, 0.15, 0.18, 16, colChrome, { groundY: 0.5 });
      mbLamp.addSphere(sx, 1.12, 3.24, 0.125, 0.125, 0.06, 8, 12, colWhitewall, {
        groundY: 0.5,
        aoStrength: 0.03,
      });
      mbLamp.addSphere(sx * 1.10, 0.82, 3.24, 0.055, 0.055, 0.03, 6, 8, colAmber, {
        groundY: 0.5,
        aoStrength: 0.03,
      });
    }

    // Rounded Vintage Pickup Cab Greenhouse (Z = +0.80 -> +1.96 m, Y = 0.72 -> 2.16 m)
    mbObsidian.addBox(0, 1.12, 1.38, 1.94, 0.80, 1.16, colObsidian, { groundY: 0.0, aoStrength: 0.26 });
    mbObsidian.addBox(0, 1.82, 0.86, 1.84, 0.62, 0.14, colObsidian, { groundY: 1.0 });
    // Domed vintage cab roof + Fulton exterior sun visor + Gold filigree pinstripe frame
    mbObsidian.addSphere(0, 2.10, 1.36, 0.90, 0.14, 0.56, 8, 14, colObsidian, { groundY: 1.8 });
    mbObsidian.addBox(0, 2.04, 1.94, 1.78, 0.06, 0.24, colCrimson, { groundY: 1.8 });
    mbGold.addBox(0, 2.04, 2.06, 1.80, 0.03, 0.03, colCharroGold, { groundY: 1.8 });

    // Split V-Windshield with Chrome Center Divider, Interior Crimson Velvet Seat & Twin Roof Trumpet Air-Horns
    for (const sx of [-1, 1]) {
      mbObsidian.addTube([[sx * 0.92, 1.52, 1.90], [sx * 0.86, 2.06, 1.76]], 0.045, 6, colObsidian, { groundY: 1.2 });
      // Vintage peep mirror on chrome door arm
      mbChrome.addTube([[sx * 0.96, 1.56, 1.74], [sx * 1.14, 1.66, 1.74]], 0.014, 6, colChrome, { groundY: 1.2 });
      mbChrome.addSphere(sx * 1.15, 1.66, 1.72, 0.02, 0.075, 0.075, 6, 10, colChrome, { groundY: 1.2 });
      // Side window glass
      mbGlass.addFlatQuad(
        sx > 0 ? [0.95, 1.52, 0.94] : [-0.95, 1.52, 1.86],
        sx > 0 ? [0.95, 1.52, 1.86] : [-0.95, 1.52, 0.94],
        sx > 0 ? [0.87, 2.04, 1.74] : [-0.87, 2.04, 0.94],
        sx > 0 ? [0.87, 2.04, 0.94] : [-0.87, 2.04, 1.74],
        colObsidian,
        { groundY: 1.4 }
      );
      // Golden roof trumpet air-horn
      mbGold.addTube([[sx * 0.52, 2.18, 1.18], [sx * 0.52, 2.20, 1.68]], 0.024, 8, colCharroGold, { groundY: 2.0 });
      mbGold.addCylinder(sx * 0.52, 2.18, 1.68, 0.055, 0.024, 0.08, 10, colCharroGold, { groundY: 2.0 });
    }
    mbGlass.addFlatQuad([-0.90, 1.53, 1.91], [0.0, 1.55, 1.98], [0.0, 2.05, 1.82], [-0.84, 2.04, 1.76], colObsidian, {
      groundY: 1.4,
    });
    mbGlass.addFlatQuad([0.0, 1.55, 1.98], [0.90, 1.53, 1.91], [0.84, 2.04, 1.76], [0.0, 2.05, 1.82], colObsidian, {
      groundY: 1.4,
    });
    mbChrome.addTube([[0, 1.54, 1.99], [0, 2.06, 1.83]], 0.018, 6, colChrome, { groundY: 1.4 });
    // Interior crimson-velvet tufted bench seat
    mbVelvet.addBox(0, 1.24, 1.22, 1.62, 0.18, 0.48, colCrimson, { groundY: 1.0 });
    mbVelvet.addBox(0, 1.55, 0.98, 1.62, 0.54, 0.14, colCrimson, { groundY: 1.0 });

    childNodes.push(scene.addNode({ name: "Obsidian_Gold_Charro_Cab", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Raised_Timber_Stage_Deck (Parota Plank Stage, Serape Skirt & Stairs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Raised_Timber_Stage_Deck");
    const mbTimber = grp.addPrimitive(matParotaTimber, "parota_hardwood_stage_planks");
    const mbSkirt = grp.addPrimitive(matCrimsonVelvet, "crimson_charro_stage_valance");
    const mbGold = grp.addPrimitive(matCharroGold, "gold_greca_fretwork_and_tassels");
    const mbFootlight = grp.addPrimitive(matAmberBulb, "stage_edge_warm_footlights");

    const zS0 = -3.26;
    const zS1 = 0.76;
    const stageLen = zS1 - zS0; // 4.02 m
    const stageCenterZ = (zS0 + zS1) * 0.5; // -1.25 m
    const stageW = 2.38;

    // Structural stage steel/timber sub-deck + 16 individual varnished Parota hardwood stage planks!
    mbTimber.addBox(0, 0.96, stageCenterZ, stageW - 0.06, 0.18, stageLen - 0.06, shadeColor(colTimber, 0.80), {
      groundY: 0.5,
    });
    const nPlanks = 14;
    const pW = stageW / nPlanks;
    for (let p = 0; p < nPlanks; p++) {
      const px = -stageW * 0.5 + (p + 0.5) * pW;
      const plankCol = p % 2 === 0 ? colTimber : colTimberLight;
      mbTimber.addBox(px, stageY - 0.025, stageCenterZ, pW * 0.93, 0.05, stageLen, plankCol, {
        groundY: 0.8,
        aoStrength: 0.18,
      });
    }

    // Festive Crimson Velvet Charro Gala Skirt Valance + Gold Greca Fretwork & 36 Gold Bullion Tassels!
    for (const sx of [-1, 1]) {
      mbSkirt.addBox(sx * 1.18, 0.86, stageCenterZ, 0.04, 0.42, stageLen, colCrimson, { groundY: 0.4 });
      mbGold.addBox(sx * 1.202, 0.98, stageCenterZ, 0.015, 0.05, stageLen - 0.08, colCharroGold, { groundY: 0.4 });
      mbGold.addBox(sx * 1.202, 0.72, stageCenterZ, 0.015, 0.04, stageLen - 0.08, colCharroGold, { groundY: 0.4 });
      for (let t = 0; t < 16; t++) {
        const tz = zS0 + 0.16 + (t / 15) * (stageLen - 0.32);
        mbGold.addCylinder(sx * 1.195, 0.58, tz, 0.020, 0.010, 0.10, 6, colCharroGold, { groundY: 0.4 });
        if (t % 2 === 0) {
          mbFootlight.addBox(sx * 1.17, stageY + 0.02, tz, 0.04, 0.03, 0.10, colAmber, {
            groundY: stageY,
            aoStrength: 0.03,
          });
        }
      }
    }
    // Rear valance wings flanking the central 3-step mariachi boarding staircase (Z = -3.26..-3.38 m)
    for (const sx of [-0.82, 0.82]) {
      mbSkirt.addBox(sx, 0.86, zS0, 0.72, 0.42, 0.04, colCrimson, { groundY: 0.4 });
      mbGold.addBox(sx, 0.98, zS0 - 0.02, 0.68, 0.05, 0.015, colCharroGold, { groundY: 0.4 });
    }
    for (let s = 0; s < 3; s++) {
      const sy = 0.40 + s * 0.22;
      const sz = zS0 - 0.30 + s * 0.11;
      mbTimber.addBox(0, sy, sz, 0.88, 0.05, 0.22, colTimberLight, { groundY: 0.2 });
      mbGold.addBox(0, sy + 0.026, sz - 0.10, 0.88, 0.015, 0.03, colCharroGold, { groundY: 0.2 });
    }

    childNodes.push(scene.addNode({ name: "Raised_Timber_Stage_Deck", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Wrought_Iron_Stage_Railings (Forged Obsidian & Gold Scroll Balustrades)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Wrought_Iron_Stage_Railings");
    const mbIron = grp.addPrimitive(matObsidianGloss, "forged_stage_iron_posts_and_rails");
    const mbGold = grp.addPrimitive(matCharroGold, "golden_lyre_volutes_and_finials");

    const zR0 = -3.20;
    const zR1 = 0.68;
    const railH = 0.86;

    for (const sx of [-1.14, 1.14]) {
      // Top & bottom forged iron rails
      mbIron.addBox(sx, stageY + 0.10, (zR0 + zR1) * 0.5, 0.045, 0.04, zR1 - zR0, colObsidian, { groundY: stageY });
      mbIron.addBox(sx, stageY + railH, (zR0 + zR1) * 0.5, 0.055, 0.05, zR1 - zR0, colObsidian, { groundY: stageY });

      // 5 Stanchion posts with golden brass sphere finials + 8 Forged Golden S-Scroll Volutes per side!
      for (let p = 0; p < 5; p++) {
        const pz = zR0 + (p / 4) * (zR1 - zR0);
        mbIron.addBox(sx, stageY + railH * 0.5, pz, 0.06, railH, 0.06, colObsidian, { groundY: stageY });
        mbGold.addSphere(sx, stageY + railH + 0.055, pz, 0.045, 0.045, 0.045, 6, 8, colCharroGold, { groundY: stageY });
      }

      const nBays = 12;
      for (let b = 0; b < nBays; b++) {
        const bz = zR0 + (b + 0.5) * ((zR1 - zR0) / nBays);
        mbIron.addCylinder(sx, stageY + 0.10, bz, 0.014, 0.014, railH - 0.10, 5, colObsidian, { groundY: stageY });
        // Sculpted golden Charro S-scroll volute
        const scrollPts = [];
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          scrollPts.push([
            sx,
            stageY + 0.18 + t * (railH - 0.26),
            bz + 0.11 * Math.sin(t * TAU),
          ]);
        }
        mbGold.addTube(scrollPts, 0.012, 5, colCharroGold, { groundY: stageY });
      }
    }

    // Rear corner wing balustrades flanking central boarding stair opening
    for (const sx of [-1, 1]) {
      const cx = sx * 0.80;
      mbIron.addBox(cx, stageY + railH, zR0, 0.68, 0.05, 0.055, colObsidian, { groundY: stageY });
      mbIron.addBox(cx, stageY + 0.10, zR0, 0.68, 0.04, 0.045, colObsidian, { groundY: stageY });
      mbIron.addBox(sx * 0.46, stageY + railH * 0.5, zR0, 0.06, railH, 0.06, colObsidian, { groundY: stageY });
      mbGold.addSphere(sx * 0.46, stageY + railH + 0.055, zR0, 0.045, 0.045, 0.045, 6, 8, colCharroGold, {
        groundY: stageY,
      });
    }

    childNodes.push(scene.addNode({ name: "Wrought_Iron_Stage_Railings", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Festive_Marquee_Light_Arch (Proscenium Arches & 38 Warm Marquee Bulbs)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Festive_Marquee_Light_Arch");
    const mbArch = grp.addPrimitive(matObsidianGloss, "proscenium_marquee_truss_pillars");
    const mbTrim = grp.addPrimitive(matCrimsonVelvet, "crimson_mixtilinear_arch_headers");
    const mbGold = grp.addPrimitive(matCharroGold, "gold_scroll_molding_and_cables");
    const mbNeon = grp.addPrimitive(matOrangeNeon, "mariachi_jalisco_marquee_banner");
    const mbBulbs = grp.addPrimitive(matAmberBulb, "warm_amber_marquee_globe_bulbs");

    // Front (+0.66 m) and Rear (-3.14 m) Mixtilinear Baroque-Charro Stage Proscenium Arches (Y = 1.08 -> 3.12 m)
    for (const [az, isFront] of [[0.66, true], [-3.14, false]]) {
      for (const sx of [-1.12, 1.12]) {
        mbArch.addCylinder(sx, stageY, az, 0.055, 0.050, 1.72, 10, colObsidian, { groundY: stageY });
        mbGold.addRing(sx, stageY + 1.15, az, 0.052, 0.072, 0.06, 10, colCharroGold, { groundY: stageY });
      }

      // Sweeping cambered crimson-and-gold marquee arch span across stage!
      const archPts = [];
      const nArch = 16;
      for (let i = 0; i <= nArch; i++) {
        const u = (i / nArch) * 2 - 1;
        const x = u * 1.14;
        const y = stageY + 1.72 + 0.36 * (1 - u * u);
        archPts.push([x, y, az]);
        // Warm glowing amber theater marquee globe bulb at every station!
        mbBulbs.addSphere(x, y, az + (isFront ? 0.07 : -0.07), 0.036, 0.036, 0.036, 5, 6, colAmber, {
          groundY: 2.5,
          aoStrength: 0.02,
        });
      }
      mbTrim.addTube(archPts, 0.075, 8, colCrimson, { groundY: 2.5 });
      mbGold.addTube(archPts.map(([x, y, z]) => [x, y + 0.07, z]), 0.026, 6, colCharroGold, { groundY: 2.5 });

      if (isFront) {
        // Illuminated "MARIACHI JALISCO" Marquee Header Plaque facing forward above cab roof!
        mbArch.addBox(0, 2.94, az, 1.56, 0.30, 0.12, colObsidian, { groundY: 2.5 });
        mbNeon.addBox(0, 2.94, az + 0.065, 1.44, 0.20, 0.03, colMarigold, {
          groundY: 2.5,
          aoStrength: 0.02,
        });
      }
    }

    // Twin Longitudinal Overhead Stage Lighting Rig Bars & Festive Catenary Bulb + Papel Picado Garlands!
    for (const sx of [-1.10, 1.10]) {
      const catPts = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        const cz = -3.14 + t * 3.80;
        const cy = stageY + 1.72 - 0.18 * Math.sin(t * Math.PI);
        catPts.push([sx, cy, cz]);
        if (i > 0 && i < 12) {
          mbBulbs.addSphere(sx, cy - 0.05, cz, 0.034, 0.040, 0.034, 5, 6, colAmber, {
            groundY: 2.4,
            aoStrength: 0.02,
          });
          if (i % 2 === 0) {
            mbTrim.addBox(sx, cy - 0.16, cz, 0.02, 0.18, 0.15, (i / 2) % 2 === 0 ? colCrimson : colMarigold, {
              groundY: 2.4,
            });
          }
        }
      }
      mbGold.addTube(catPts, 0.020, 6, colCharroGold, { groundY: 2.4 });
    }

    childNodes.push(scene.addNode({ name: "Festive_Marquee_Light_Arch", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Twin_PA_Speaker_Stacks (Subwoofers, Horn Arrays, Monitors & Mixer)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Twin_PA_Speaker_Stacks");
    const mbCab = grp.addPrimitive(matRubberMatte, "pa_speaker_enclosures_and_monitors");
    const mbBrass = grp.addPrimitive(matCharroGold, "golden_woofer_cones_and_corners");
    const mbLed = grp.addPrimitive(matAmberBulb, "mixer_vu_meters");

    // Left & Right Front-Stage Touring PA Sound Stacks (X = +-0.86 m, Z = +0.36 m, Y = 1.08 -> 2.34 m)
    for (const sx of [-1, 1]) {
      const px = sx * 0.86;
      const pz = 0.36;
      const pyaw = sx * 0.22; // angled slightly outward toward Plaza Tapatia crowd!

      // 18-inch Bass Subwoofer Cabinet + Stacked Mid/High Horn Array Cabinet
      mbCab.addBox(px, stageY + 0.32, pz, 0.54, 0.64, 0.48, colTireBlack, { yaw: pyaw, groundY: stageY });
      mbCab.addBox(px, stageY + 0.94, pz, 0.48, 0.58, 0.42, colObsidian, { yaw: pyaw, groundY: stageY });

      // Brass protective cabinet trim + Sculpted 18-inch & 12-inch Golden Woofer Cones + Compression Horn!
      mbBrass.addBox(px, stageY + 0.64, pz, 0.55, 0.025, 0.49, colCharroGold, { yaw: pyaw, groundY: stageY });
      for (const [wy, wr] of [[stageY + 0.32, 0.19], [stageY + 0.84, 0.14]]) {
        mbBrass.addRing(px, wy - 0.02, pz - 0.21, wr * 0.35, wr, 0.04, 14, colCharroGold, { groundY: stageY });
      }
      mbBrass.addBox(px, stageY + 1.10, pz - 0.20, 0.28, 0.10, 0.04, colCharroGold, { yaw: pyaw, groundY: stageY });
    }

    // 3 Angled Stage Floor Wedge Monitors for the Mariachi Ensemble + 12-Channel Audio Mixer Rack
    for (const [mx, mz, myaw] of [[-0.72, -1.35, 0.5], [0.72, -1.35, -0.5], [0.0, -2.55, 0.0]]) {
      mbCab.addGabledRoof(mx, stageY, mz, 0.46, 0.24, 0.34, colTireBlack, {
        yaw: myaw,
        singleSlope: true,
        overhang: 0.0,
        thickness: 0.04,
        groundY: stageY,
      });
    }
    mbCab.addBox(-0.78, stageY + 0.38, -0.25, 0.44, 0.76, 0.42, colObsidian, { groundY: stageY });
    mbLed.addBox(-0.78, stageY + 0.77, -0.25, 0.34, 0.03, 0.30, colAmber, { groundY: stageY, aoStrength: 0.03 });

    childNodes.push(scene.addNode({ name: "Twin_PA_Speaker_Stacks", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Mic_Stands_And_Emblem_Crest (5 Vintage Mics, Guitarron, Trumpets & Crest)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Mic_Stands_And_Emblem_Crest");
    const mbChrome = grp.addPrimitive(matChromeSilver, "vintage_ribbon_mics_and_stands");
    const mbGold = grp.addPrimitive(matCharroGold, "sombrero_crest_and_mariachi_trumpets");
    const mbWood = grp.addPrimitive(matParotaTimber, "sculpted_jalisco_guitarron_and_stool");
    const mbVelvet = grp.addPrimitive(matCrimsonVelvet, "embroidered_charro_sombrero");

    // 5 Semi-Circular Performers' Boom Microphone Stands with Classic Ribbed Vintage Ribbon Mics!
    const micSpots = [
      [-0.68, -0.95, 0.35],
      [0.68, -0.95, -0.35],
      [-0.58, -2.05, 0.45],
      [0.58, -2.05, -0.45],
      [0.0, -1.65, 0.0],
    ];
    for (const [mx, mz, myaw] of micSpots) {
      mbChrome.addCylinder(mx, stageY, mz, 0.14, 0.12, 0.03, 12, colObsidian, { groundY: stageY });
      mbChrome.addCylinder(mx, stageY + 0.03, mz, 0.013, 0.011, 1.32, 8, colChrome, { groundY: stageY });
      const bx = mx - Math.sin(myaw) * 0.24;
      const bz = mz - Math.cos(myaw) * 0.24;
      mbChrome.addTube([[mx, stageY + 1.28, mz], [bx, stageY + 1.46, bz]], 0.009, 6, colChrome, { groundY: stageY });
      // Classic vintage oval ribbed broadcast microphone head
      mbChrome.addSphere(bx, stageY + 1.48, bz, 0.030, 0.046, 0.030, 6, 8, colChrome, { groundY: stageY });
    }

    // Crowning Golden Guitarron & Charro Sombrero Emblem Crest atop Front Marquee Arch (Y = 3.08 -> 3.27 m!)
    mbGold.addLathe(
      0,
      3.08,
      0.66,
      [
        [0.06, 0.00],
        [0.36, 0.03],
        [0.38, 0.07],
        [0.14, 0.07],
        [0.11, 0.17],
        [0.00, 0.19],
      ],
      16,
      colCharroGold,
      { groundY: 2.8, aoStrength: 0.12 }
    );

    // Sculpted 3D Mexican Guitarron resting on Instrument Stand at Center Stage (0.28, stageY, -0.55)
    const gx = 0.28, gz = -0.55;
    mbWood.addSphere(gx, stageY + 0.38, gz, 0.23, 0.30, 0.17, 10, 14, colTimberLight, { groundY: stageY });
    mbWood.addSphere(gx, stageY + 0.64, gz, 0.17, 0.18, 0.15, 8, 12, colTimber, { groundY: stageY });
    mbGold.addRing(gx, stageY + 0.52, gz + 0.15, 0.05, 0.075, 0.015, 12, colWhitewall, { groundY: stageY });
    mbWood.addBox(gx, stageY + 0.96, gz + 0.02, 0.07, 0.44, 0.035, colObsidian, { groundY: stageY });

    // Wooden Performers' Stool with Embroidered Crimson-and-Gold Charro Sombrero & Pair of Brass Trumpets!
    const sxStool = -0.26, szStool = -0.55;
    mbWood.addCylinder(sxStool, stageY, szStool, 0.18, 0.14, 0.52, 10, colTimber, { groundY: stageY });
    mbVelvet.addLathe(
      sxStool,
      stageY + 0.52,
      szStool,
      [
        [0.16, 0.00],
        [0.34, 0.05],
        [0.36, 0.10],
        [0.15, 0.07],
        [0.12, 0.22],
        [0.05, 0.25],
        [0.00, 0.25],
      ],
      16,
      colCrimson,
      { groundY: stageY }
    );
    mbGold.addRing(sxStool, stageY + 0.59, szStool, 0.13, 0.16, 0.025, 16, colCharroGold, { groundY: stageY });

    for (const tx of [-0.14, 0.14]) {
      mbGold.addLathe(
        tx,
        stageY + 0.02,
        -1.68,
        [
          [0.068, 0.00],
          [0.032, 0.10],
          [0.014, 0.28],
          [0.012, 0.50],
          [0.000, 0.50],
        ],
        12,
        colCharroGold,
        { groundY: stageY }
      );
    }

    childNodes.push(scene.addNode({ name: "Mic_Stands_And_Emblem_Crest", mesh: grp.index }));
  }

  // Root assembly node
  scene.addNode({
    name: "MariachiMovil_Root",
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      cityFrameAnchor: "Catedral Metropolitana de Guadalajara",
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: AUTHOR_ALIAS,
    glbFile: entry.glbFile,
    builderScript: BUILDER_NAME,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: entry.requiredParts,
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

buildMariachiMovil();
