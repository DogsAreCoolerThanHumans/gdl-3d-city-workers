#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: V66 — La Minerva Widebody Drift Coupe with Vented Hood & Wing
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "V66";
const TAU = Math.PI * 2;

function loadQueueEntry(shardId) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw?.shards) ? raw.shards : [];
  const found = list.find((s) => s && s.id === shardId);
  if (!found) {
    throw new Error(`Shard ${shardId} not found in WORK_QUEUE.json`);
  }
  return found;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return l > 1e-9 ? [x / l, y / l, z / l] : [0, 1, 0];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

function bakeAo(y, ny, groundY = 0.0, aoStr = 0.34, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 1.4));
  const dir = ny < -0.25 ? 0.68 : ny > 0.55 ? 1.04 : 0.95;
  return clamp(fade * dir * extra, 0.24, 1.06);
}

/**
 * Shared-vertex parametric 3D surface loft (~0.52 verts/tri).
 */
function addParametricLoft(mb, nu, nv, evalFn, opts = {}) {
  const cols = Math.max(2, Math.round(nu));
  const rows = Math.max(2, Math.round(nv));
  const closedU = Boolean(opts.closedU);
  const closedV = Boolean(opts.closedV);
  const flip = Boolean(opts.flipNormals);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const uScale = opts.uScale ?? 1.0;
  const vScale = opts.vScale ?? 1.0;

  const stride = rows + 1;
  const total = (cols + 1) * (rows + 1);
  const px = new Float64Array(total);
  const py = new Float64Array(total);
  const pz = new Float64Array(total);
  const colsArr = new Array(total);
  const aoArr = new Float64Array(total);

  for (let iu = 0; iu <= cols; iu++) {
    const u = iu / cols;
    for (let iv = 0; iv <= rows; iv++) {
      const v = iv / rows;
      const k = iu * stride + iv;
      const pt = evalFn(u, v, iu, iv);
      px[k] = pt.x;
      py[k] = pt.y;
      pz[k] = pt.z;
      colsArr[k] = pt.color;
      aoArr[k] = pt.ao ?? 1.0;
    }
  }

  const start = mb.vertexCount;
  for (let iu = 0; iu <= cols; iu++) {
    const iuPrev = closedU ? (iu === 0 ? cols - 1 : iu - 1) : Math.max(0, iu - 1);
    const iuNext = closedU ? (iu === cols ? 1 : (iu + 1) % cols) : Math.min(cols, iu + 1);

    for (let iv = 0; iv <= rows; iv++) {
      const ivPrev = closedV ? (iv === 0 ? rows - 1 : iv - 1) : Math.max(0, iv - 1);
      const ivNext = closedV ? (iv === rows ? 1 : (iv + 1) % rows) : Math.min(rows, iv + 1);

      const k = iu * stride + iv;
      const ku0 = iuPrev * stride + iv, ku1 = iuNext * stride + iv;
      const kv0 = iu * stride + ivPrev, kv1 = iu * stride + ivNext;

      let [nx, ny, nz] = cross3(
        px[ku1] - px[ku0], py[ku1] - py[ku0], pz[ku1] - pz[ku0],
        px[kv1] - px[kv0], py[kv1] - py[kv0], pz[kv1] - pz[kv0]
      );
      if (Math.hypot(nx, ny, nz) < 1e-9) {
        nx = 0; ny = 1; nz = 0;
      }
      if (flip) {
        nx = -nx; ny = -ny; nz = -nz;
      }
      [nx, ny, nz] = norm3(nx, ny, nz);
      const f = bakeAo(py[k], ny, groundY, aoStr, aoArr[k]);
      mb.addVertex(
        px[k], py[k], pz[k], nx, ny, nz,
        (iu / cols) * uScale, (iv / rows) * vScale,
        shadeColor(colsArr[k], f)
      );
    }
  }

  const triArea2 = (ia, ib, ic) => {
    const ux = px[ib] - px[ia], uy = py[ib] - py[ia], uz = pz[ib] - pz[ia];
    const vx = px[ic] - px[ia], vy = py[ic] - py[ia], vz = pz[ic] - pz[ia];
    const [cx, cy, cz] = cross3(ux, uy, uz, vx, vy, vz);
    return Math.hypot(cx, cy, cz);
  };

  for (let iu = 0; iu < cols; iu++) {
    for (let iv = 0; iv < rows; iv++) {
      const k00 = iu * stride + iv;
      const k10 = (iu + 1) * stride + iv;
      const k11 = k10 + 1;
      const k01 = k00 + 1;
      const a = start + k00, b = start + k10, c = start + k11, d = start + k01;
      if (!flip) {
        if (triArea2(k00, k10, k11) > 1e-7) mb.addTriangle(a, b, c);
        if (triArea2(k00, k11, k01) > 1e-7) mb.addTriangle(a, c, d);
      } else {
        if (triArea2(k00, k11, k10) > 1e-7) mb.addTriangle(a, c, b);
        if (triArea2(k00, k01, k11) > 1e-7) mb.addTriangle(a, d, c);
      }
    }
  }
}

function buildMinervaDriftCoupeV66() {
  const entry = loadQueueEntry(SHARD_ID);
  const OUT_GLB = path.join(__dirname, entry.glbFile);
  const OUT_MANIFEST = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("V66_La_Minerva_Widebody_Drift_Coupe");

  // Warm Zero-Blue OLED Automotive PBR Material Library
  const matCopperPaint = scene.addMaterial("Pintura_Metalica_Naranja_Minerva", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.48,
    roughnessFactor: 0.22,
  });
  const matForgedCarbon = scene.addMaterial("Carbono_Forjado_Aero_Cofre_Aleron", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.36,
  });
  const matBronzeAlloy = scene.addMaterial("Bronce_Anodizado_Rines_Jaula_Intercooler", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.88,
    roughnessFactor: 0.22,
  });
  const matSemiSlickRubber = scene.addMaterial("Caucho_SemiSlick_Drift_Tires", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.76,
  });
  const matAlcantaraInterior = scene.addMaterial("Interior_Alcantara_Butacas_Tablero", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.62,
  });
  const matTintedGlass = scene.addMaterial("Cristal_Coupe_Ahumado_Calido", {
    baseColorFactor: [0.88, 0.78, 0.65, 0.44],
    metallicFactor: 0.22,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matAmberDrl = scene.addMaterial("Faros_BiLED_Ambar_DRL_OLED", {
    baseColorFactor: [1.0, 0.87, 0.54, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.60, 0.14],
  });
  const matCrimsonLed = scene.addMaterial("Barra_LED_Carmesi_Drift_Tail", {
    baseColorFactor: [1.0, 0.24, 0.14, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.96, 0.14, 0.05],
  });

  // Strict Zero-Blue Linear Palette — Burnt Sunset Copper, Carbon Charcoal & Bronze-Gold
  const colBurntOrange = hexToLinear("#E85D1A");
  const colBrightOrange = hexToLinear("#FF6B00");
  const colCopperHighlight = hexToLinear("#F28A38");
  const colCarbon = hexToLinear("#221F1D");
  const colCarbonWeave = hexToLinear("#2E2A27");
  const colRubber = hexToLinear("#1A1817");
  const colBronzeGold = hexToLinear("#CE9848");
  const colAluminum = hexToLinear("#D8D2C8");
  const colDarkMetal = hexToLinear("#362F2A");
  const colAlcantara = hexToLinear("#272320");
  const colCognacTrim = hexToLinear("#BD6334");
  const colGlassWarm = hexToLinear("#665240");
  const colAmberLed = hexToLinear("#FFB74D");
  const colCrimsonTail = hexToLinear("#D9261C");

  const partNodeMap = new Map();

  // Exact Staggered Widebody Drift Wheel Coordinates (resting cleanly at Y = 0.0000m!)
  const wheelR = 0.3350;
  const zFront = 1.38;
  const zRear = -1.34;
  const wheels = [
    { name: "wheel_fl", wx: -0.90, wz: zFront, side: -1, widthScale: 1.00 },
    { name: "wheel_fr", wx: 0.90, wz: zFront, side: 1, widthScale: 1.00 },
    { name: "wheel_rl", wx: -0.93, wz: zRear, side: -1, widthScale: 1.14 },
    { name: "wheel_rr", wx: 0.93, wz: zRear, side: 1, widthScale: 1.14 },
  ];

  // Longitudinal coupe silhouette helpers for seamless body + glass fit!
  const evalDeckHeight = (z) => {
    if (z > 0.80) {
      // Low aerodynamic shark-nose hood tapering from cowl (Y=0.88 at Z=0.80) down to nose (Y=0.58 at Z=2.32)
      const t = clamp((z - 0.80) / 1.52, 0, 1);
      return 0.88 - 0.30 * Math.pow(t, 1.32);
    }
    if (z < -1.25) {
      // Muscular rear haunches & integrated ducktail decklid (Y=0.95 -> 0.92 + ducktail kick at Z=-2.26!)
      const t = clamp((-1.25 - z) / 1.03, 0, 1);
      const ducktail = t > 0.82 ? Math.pow((t - 0.82) / 0.18, 1.6) * 0.085 : 0.0;
      return 0.95 - 0.04 * t + ducktail;
    }
    // Cockpit door beltline (dips slightly at doors, rises toward rear quarter haunch)
    const t = (0.80 - z) / 2.05;
    return 0.88 + 0.07 * t;
  };

  const evalHalfWidth = (z, yNorm) => {
    // Coke-bottle plan taper + massive riveted widebody overfender flares at zFront (+1.38) & zRear (-1.34)!
    let baseW = 0.91;
    if (z > 1.75) {
      baseW *= 1.0 - 0.18 * Math.pow((z - 1.75) / 0.60, 1.6);
    } else if (z < -1.85) {
      baseW *= 1.0 - 0.12 * Math.pow((-1.85 - z) / 0.48, 1.6);
    } else {
      // Door waist pinch around Z = 0.0
      baseW -= 0.045 * Math.exp(-Math.pow(z / 0.75, 2));
    }

    // Widebody Rocket-Bunny Overfender Flares around Front (+1.38) & Rear (-1.34) axles!
    let flare = 0.0;
    for (const [az, maxFlare] of [[zFront, 0.115], [zRear, 0.145]]) {
      const dz = (z - az) / 0.54;
      if (Math.abs(dz) < 1.15) {
        const bellZ = Math.exp(-dz * dz * 2.1);
        const bellY = Math.exp(-Math.pow((yNorm - 0.52) / 0.42, 2));
        flare += maxFlare * bellZ * bellY;
      }
    }
    // Upper shoulder tumblehome inward curve
    const shoulderTaper = yNorm > 0.72 ? -0.065 * Math.pow((yNorm - 0.72) / 0.28, 1.5) : 0.0;
    const rockerIn = yNorm < 0.14 ? -0.03 * ((0.14 - yNorm) / 0.14) : 0.0;
    return baseW + flare + shoulderTaper + rockerIn;
  };

  // =========================================================================
  // 1. chassis_body_curved — High-Poly Smooth-Lofted Widebody Monocoque, Riveted
  //    Overfenders, Vented Carbon Hood + FMIC Intercooler, Splitter/Canards,
  //    Fastback Roof & Swan-Neck Twin-Blade Carbon GT Wing + Diffuser/Exhausts!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbPaint = grp.addPrimitive(matCopperPaint, "widebody_monocoque_and_overfenders");
    const mbCarbon = grp.addPrimitive(matForgedCarbon, "vented_hood_splitter_diffuser_gt_wing");
    const mbMetal = grp.addPrimitive(matBronzeAlloy, "fmic_intercooler_rivets_exhausts");

    const zTail = -2.28;
    const zNose = 2.32;

    // ----- A) CONTINUOUS SMOOTH WIDEBODY LOWER FLANKS & RIVETED OVERFENDERS (-X and +X, 156 stations!) -----
    for (const sx of [-1, 1]) {
      addParametricLoft(mbPaint, 156, 32, (u, v) => {
        const z = zTail + (zNose - zTail) * u;

        // Wheel-arch semicircular clearance cutout over Front (+1.38) & Rear (-1.34) wheels!
        let archCut = 0.0;
        let onArchLip = false;
        for (const az of [zFront, zRear]) {
          const dz = (z - az) / 0.43;
          if (Math.abs(dz) < 1.0) {
            const cut = 0.27 * Math.sqrt(Math.max(0, 1.0 - dz * dz));
            if (cut > archCut) archCut = cut;
            if (v < 0.14) onArchLip = true;
          }
        }

        const yBot = 0.145 + archCut;
        const yTop = evalDeckHeight(z);
        const y = yBot + (yTop - yBot) * v;
        const hw = evalHalfWidth(z, v);
        // Sculpted side-door brake-duct crease channel!
        const doorScallop = (z > -0.75 && z < 0.65 && v > 0.25 && v < 0.68)
          ? -0.028 * Math.sin(((z + 0.75) / 1.40) * Math.PI) * Math.sin(((v - 0.25) / 0.43) * Math.PI)
          : 0.0;
        const x = sx * (hw + doorScallop);

        // Color accents: carbon rocker skirt, bright-orange widebody flare pinstripe, metallic burnt-copper body!
        let col = colBurntOrange;
        if (v < 0.10 && archCut < 0.02) col = colCarbon;
        else if (onArchLip) col = colCarbonWeave;
        else if (v > 0.88 && z > 0.85) col = colCopperHighlight;
        else if (Math.abs(v - 0.15) < 0.035 && archCut < 0.03) col = colBrightOrange;

        return { x, y, z, color: col, ao: 1.0 };
      }, { flipNormals: sx > 0, groundY: 0.0, uScale: 3.0, vScale: 1.0 });

      // 16 Exposed Anodized Bronze Overfender Rivet Bolts along Front & Rear Widebody Arches!
      for (const [az, maxW] of [[zFront, 1.015], [zRear, 1.045]]) {
        for (let r = 0; r < 8; r++) {
          const ang = 0.22 + (Math.PI - 0.44) * (r / 7);
          const rz = az + 0.46 * Math.cos(ang);
          const ry = 0.34 + 0.36 * Math.sin(ang);
          mbMetal.addSphere(sx * (maxW - 0.03 * Math.abs(Math.cos(ang))), ry, rz, 0.012, 0.010, 0.010, 5, 6, colBronzeGold, {
            groundY: 0.2,
          });
        }
      }
    }

    // ----- B) VENTED FORGED-CARBON AERO HOOD (Z in [+0.80, +2.28]) WITH TWIN HEAT-EXTRACTOR LOUVERS -----
    addParametricLoft(mbCarbon, 56, 36, (u, v) => {
      const z = 0.80 + 1.48 * u;
      const s = (v - 0.5) * 2.0; // -1 .. +1 across width
      const hw = evalHalfWidth(z, 1.0) - 0.01;
      const x = s * hw;
      let y = evalDeckHeight(z) + 0.035 * Math.cos(s * Math.PI * 0.5);

      // Twin recessed reverse-louver aero turbo heat-extractor vents!
      const inVent = u > 0.22 && u < 0.72 && Math.abs(Math.abs(s) - 0.42) < 0.20;
      let col = colCarbon;
      if (inVent) {
        const louverWave = Math.sin(u * Math.PI * 18.0);
        y -= 0.028 - 0.012 * louverWave;
        col = louverWave > 0.2 ? colCarbonWeave : colBronzeGold;
      } else if (Math.abs(s) > 0.82) {
        col = colBurntOrange; // Painted fender crowns flanking carbon center hood!
      }
      return { x, y, z, color: col, ao: inVent ? 0.82 : 1.0 };
    }, { flipNormals: false, groundY: 0.5, uScale: 1.8, vScale: 1.6 });

    // ----- C) AGGRESSIVE SHARK-NOSE FRONT BUMPER, EXPOSED FMIC INTERCOOLER, SPLITTER & DIVE CANARDS -----
    addParametricLoft(mbPaint, 14, 28, (u, v) => {
      const y = 0.145 + (evalDeckHeight(zNose) - 0.145) * u;
      const ang = (v - 0.5) * Math.PI;
      const sa = Math.sin(ang);
      const ca = Math.cos(ang);
      const hw = evalHalfWidth(2.22, u);
      const x = sa * hw;
      // Deep recessed central intercooler mouth & twin side brake-cooling intakes!
      const inFmicMouth = u > 0.10 && u < 0.68 && Math.abs(ang) < 0.62;
      const inSideDuct = u > 0.16 && u < 0.62 && Math.abs(ang) > 0.78 && Math.abs(ang) < 1.28;
      const recess = inFmicMouth ? -0.14 : (inSideDuct ? -0.10 : 0.0);
      const z = 2.26 + 0.10 * ca * (1.0 - 0.25 * u) + recess;
      const col = (inFmicMouth || inSideDuct) ? colCarbon : colBurntOrange;
      return { x, y, z, color: col, ao: (inFmicMouth || inSideDuct) ? 0.72 : 1.0 };
    }, { flipNormals: true, groundY: 0.1 });

    // Exposed Front-Mount Aluminum Turbo Intercooler Core + Twin Anodized Bronze Charge Pipes & Tow Strap!
    mbMetal.addBox(0, 0.34, 2.24, 0.92, 0.24, 0.08, colAluminum, { groundY: 0.15 });
    for (let fin = -5; fin <= 5; fin++) {
      mbMetal.addBox(0, 0.34 + fin * 0.019, 2.285, 0.88, 0.006, 0.015, colDarkMetal, { groundY: 0.15 });
    }
    for (const sx of [-1, 1]) {
      mbMetal.addTube([[sx * 0.46, 0.34, 2.24], [sx * 0.58, 0.36, 2.12], [sx * 0.52, 0.52, 1.92]], 0.032, 8, colBronzeGold, {
        groundY: 0.2,
      });
    }
    // Red-orange racing tow loop protruding from front grille
    mbPaint.addRing(0.38, 0.24, 2.36, 0.025, 0.045, 0.015, 12, colBrightOrange, { groundY: 0.15 });

    // Carbon-Fiber Front Chin Splitter + Twin Splitter Tie-Rods + Dual-Plane Dive Canards!
    addParametricLoft(mbCarbon, 6, 26, (u, v) => {
      const ang = (v - 0.5) * Math.PI;
      const rOut = 0.86 + 0.16 * u;
      return {
        x: Math.sin(ang) * 0.95 * (0.88 + 0.12 * u),
        y: 0.135 + 0.018 * (1.0 - u),
        z: 2.08 + 0.34 * Math.cos(ang * 0.72) * rOut,
        color: u > 0.78 ? colBrightOrange : colCarbon,
        ao: 1.0,
      };
    }, { flipNormals: true, groundY: 0.1 });

    for (const sx of [-1, 1]) {
      mbMetal.addTube([[sx * 0.36, 0.15, 2.40], [sx * 0.36, 0.34, 2.28]], 0.009, 6, colBronzeGold, { groundY: 0.14 });
      for (const [cyCan, czCan] of [[0.28, 2.26], [0.40, 2.20]]) {
        mbCarbon.addFlatQuad(
          [sx * 0.84, cyCan, czCan + 0.10],
          [sx * 1.02, cyCan + 0.04, czCan + 0.02],
          [sx * 1.04, cyCan + 0.06, czCan - 0.16],
          [sx * 0.86, cyCan + 0.01, czCan - 0.12],
          colCarbon,
          { groundY: 0.2 }
        );
      }
    }

    // ----- D) FASTBACK CARBON ROOF CROWN, A/C PILLARS, REAR DUCKTAIL DECK & VENTURI DIFFUSER -----
    // Smooth Forged-Carbon Double-Bubble Fastback Roof Panel (Z in [-0.72, +0.34], Y = 1.29..1.35m)
    addParametricLoft(mbCarbon, 18, 18, (u, v) => {
      const z = -0.72 + 1.06 * u;
      const s = (v - 0.5) * 2.0;
      const roofHalfW = 0.61 - 0.04 * u;
      // Double-bubble racing helmet roof contour!
      const doubleBubble = 0.028 * Math.sin(Math.abs(s) * Math.PI) * Math.sin(u * Math.PI);
      const archZ = 0.045 * Math.sin(u * Math.PI);
      return {
        x: s * roofHalfW,
        y: 1.29 + archZ + doubleBubble,
        z,
        color: colCarbon,
        ao: 1.0,
      };
    }, { flipNormals: false, groundY: 1.2 });

    // Swept A-Pillars, Roof Cantrails, Flying-Buttress C-Pillars & Aero Drift Side Mirrors!
    for (const sx of [-1, 1]) {
      mbPaint.addTube([
        [sx * 0.78, 0.88, 0.82],
        [sx * 0.64, 1.14, 0.56],
        [sx * 0.58, 1.30, 0.34],
        [sx * 0.60, 1.31, -0.72],
        [sx * 0.76, 1.04, -1.48],
        [sx * 0.82, 0.94, -1.86],
      ], 0.036, 8, colBurntOrange, { groundY: 0.8 });

      // Sculpted Aero Side Mirror
      mbCarbon.addTube([[sx * 0.79, 0.92, 0.66], [sx * 0.94, 0.97, 0.60]], 0.018, 6, colCarbon, { groundY: 0.9 });
      mbCarbon.addSphere(sx * 0.96, 0.98, 0.59, 0.075, 0.048, 0.055, 7, 10, colCarbonWeave, { groundY: 0.9 });
    }

    // Rear Trunk Decklid + Integrated Ducktail Lip (Z in [-2.28, -1.72])
    addParametricLoft(mbPaint, 14, 18, (u, v) => {
      const z = -2.28 + 0.56 * u;
      const s = (v - 0.5) * 2.0;
      const hw = evalHalfWidth(z, 0.96) - 0.02;
      const y = evalDeckHeight(z) + 0.02 * Math.cos(s * Math.PI * 0.5);
      return {
        x: s * hw,
        y,
        z,
        color: u < 0.16 ? colCarbon : colBurntOrange,
        ao: 1.0,
      };
    }, { flipNormals: false, groundY: 0.8 });

    // Rear Valance, 5-Fin Carbon Venturi Underbody Diffuser & Twin Burnt-Bronze Cannon Exhausts!
    addParametricLoft(mbCarbon, 14, 24, (u, v) => {
      const y = 0.16 + 0.78 * u;
      const ang = (v - 0.5) * Math.PI;
      const sa = Math.sin(ang);
      const ca = Math.cos(ang);
      const hw = evalHalfWidth(-2.22, u);
      const z = -2.24 - 0.08 * ca * (1.0 - 0.15 * u);
      const col = u < 0.42 ? colCarbon : (u > 0.72 && Math.abs(ang) < 1.15 ? colCarbonWeave : colBurntOrange);
      return { x: sa * hw, y, z, color: col, ao: u < 0.42 ? 0.82 : 1.0 };
    }, { flipNormals: false, groundY: 0.15 });

    // Underbody floor pan + 5 aggressive vertical rear diffuser strake fins
    mbCarbon.addBox(0, 0.16, 0.0, 1.56, 0.04, 4.35, colCarbon, { groundY: 0.14 });
    for (const fx of [-0.64, -0.32, 0.0, 0.32, 0.64]) {
      mbCarbon.addFlatQuad(
        [fx, 0.145, -1.95],
        [fx, 0.175, -2.36],
        [fx, 0.38, -2.34],
        [fx, 0.28, -1.95],
        colCarbonWeave,
        { groundY: 0.14 }
      );
    }

    // Twin Angled Titanium/Bronze Cannon Drift Exhausts (X = +-0.48, Y = 0.26, Z = -2.24 -> -2.42)
    for (const sx of [-1, 1]) {
      mbMetal.addTube([
        [sx * 0.44, 0.25, -1.95],
        [sx * 0.48, 0.26, -2.41],
      ], 0.062, 16, colBronzeGold, { groundY: 0.18 });
      mbCarbon.addTube([
        [sx * 0.47, 0.258, -2.30],
        [sx * 0.48, 0.26, -2.415],
      ], 0.050, 14, colCarbon, { groundY: 0.18 });
    }

    // ----- E) SWAN-NECK TWIN-BLADE CARBON-FIBER GT REAR WING (Y = 1.38..1.46m, Z = -2.18m) -----
    addParametricLoft(mbCarbon, 24, 10, (u, v) => {
      const s = (u - 0.5) * 2.0; // -1 .. +1 across 1.82m wing span!
      const x = s * 0.91;
      const a = v * TAU;
      const camberY = 1.40 + 0.035 * Math.pow(Math.abs(s), 1.6);
      const chord = 0.20 * (1.0 - 0.15 * Math.abs(s));
      const aoa = 0.24; // High-downforce drift angle of attack!
      const lz = chord * Math.cos(a);
      const ly = 0.022 * Math.sin(a);
      return {
        x,
        y: camberY + ly * Math.cos(aoa) - lz * Math.sin(aoa),
        z: -2.16 + lz * Math.cos(aoa) + ly * Math.sin(aoa),
        color: Math.abs(s) > 0.88 ? colBrightOrange : colCarbon,
        ao: 1.0,
      };
    }, { closedV: true, flipNormals: true, groundY: 1.3 });

    // Secondary upper Gurney flap element + Twin Swan-Neck Bronze Uprights + Carbon Endplates!
    mbCarbon.addBox(0, 1.46, -2.31, 1.78, 0.018, 0.065, colBrightOrange, { groundY: 1.4 });
    for (const sx of [-1, 1]) {
      // Swan-neck top-mounted curved anodized bronze uprights!
      mbMetal.addTube([
        [sx * 0.42, 0.95, -1.96],
        [sx * 0.42, 1.36, -2.06],
        [sx * 0.42, 1.47, -2.10],
        [sx * 0.42, 1.43, -2.16],
      ], 0.020, 8, colBronzeGold, { groundY: 0.95 });
      // Sculpted GT Wing Endplates
      mbCarbon.addBox(sx * 0.92, 1.40, -2.18, 0.018, 0.22, 0.36, colCarbonWeave, { groundY: 1.3 });
    }

    partNodeMap.set("chassis_body_curved", scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // =========================================================================
  // 2. cabin_interior_seats — Welded 6-Point Bronze Drift Roll-Cage, Deep Carbon
  //    Bucket Seats + 5-Point Harnesses, Suede Drift Wheel, Gauges & Hydraulic Handbrake!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbTub = grp.addPrimitive(matAlcantaraInterior, "cockpit_tub_bucket_seats_dash");
    const mbCage = grp.addPrimitive(matBronzeAlloy, "bronze_chromoly_drift_roll_cage_hydro");
    const mbGauge = grp.addPrimitive(matAmberDrl, "oled_boost_cluster_and_shift_light");

    // Cockpit tub floor & rear parcel shelf bulkhead (Y = 0.24m)
    mbTub.addBox(0, 0.24, -0.20, 1.38, 0.06, 2.05, colAlcantara, { groundY: 0.2 });
    mbTub.addBox(0, 0.42, -0.10, 0.24, 0.26, 1.85, colCarbonWeave, { groundY: 0.2 });

    // Welded 6-Point Anodized Bronze Chromoly Drift Roll-Cage (Main Hoop, A-Pillar Bars, Rear Struts & X-Brace!)
    mbCage.addTube([
      [-0.56, 0.28, -0.58],
      [-0.54, 1.22, -0.62],
      [0.54, 1.22, -0.62],
      [0.56, 0.28, -0.58],
    ], 0.024, 8, colBronzeGold, { groundY: 0.28 });
    for (const sx of [-1, 1]) {
      mbCage.addTube([
        [sx * 0.54, 1.22, -0.62],
        [sx * 0.52, 1.22, 0.28],
        [sx * 0.62, 0.84, 0.68],
      ], 0.022, 7, colBronzeGold, { groundY: 0.8 });
      mbCage.addTube([
        [sx * 0.52, 1.20, -0.62],
        [sx * 0.48, 0.72, -1.48],
      ], 0.022, 7, colBronzeGold, { groundY: 0.7 });
    }
    // Signature Rear Fastback Diagonal X-Brace + Horizontal Harness Bar!
    mbCage.addTube([[-0.52, 1.20, -0.62], [0.48, 0.72, -1.48]], 0.020, 7, colBronzeGold, { groundY: 0.7 });
    mbCage.addTube([[0.52, 1.20, -0.62], [-0.48, 0.72, -1.48]], 0.020, 7, colBronzeGold, { groundY: 0.7 });
    mbCage.addTube([[-0.54, 0.78, -0.60], [0.54, 0.78, -0.60]], 0.022, 7, colBronzeGold, { groundY: 0.7 });

    // Twin Deep-Bolstered Carbon/Cognac Racing Bucket Seats + 5-Point Orange Harnesses (X = +-0.36, Z = -0.24)
    for (const sx of [-0.36, 0.36]) {
      addParametricLoft(mbTub, 12, 14, (u, v) => {
        const lx = -0.22 + 0.44 * u;
        const lz = -0.22 + 0.44 * v;
        const thighBolster = Math.pow(Math.abs(u - 0.5) * 2.0, 2.4) * 0.085;
        return {
          x: sx + lx,
          y: 0.36 + thighBolster,
          z: -0.14 + lz,
          color: Math.abs(u - 0.5) < 0.24 ? colCognacTrim : colAlcantara,
          ao: 0.94,
        };
      }, { flipNormals: true, groundY: 0.3 });

      addParametricLoft(mbTub, 14, 18, (u, v) => {
        // Winged FIA halo headrest ears at v > 0.72!
        const haloFlare = (v > 0.70 && v < 0.92) ? 1.16 : (v >= 0.92 ? 0.72 : 1.0);
        const lx = (-0.22 + 0.44 * u) * haloFlare;
        const sideBolster = Math.pow(Math.abs(u - 0.5) * 2.0, 2.2) * 0.11 * haloFlare;
        return {
          x: sx + lx,
          y: 0.38 + 0.68 * v,
          z: -0.34 - 0.14 * v + sideBolster,
          color: Math.abs(u - 0.5) < 0.20 && v < 0.72 ? colCognacTrim : colAlcantara,
          ao: 0.96,
        };
      }, { groundY: 0.35 });

      // Twin rescue-orange 5-point racing shoulder harnesses anchored to roll-cage harness bar!
      for (const hOff of [-0.075, 0.075]) {
        mbTub.addTube([
          [sx + hOff, 0.78, -0.60],
          [sx + hOff, 0.88, -0.44],
          [sx + hOff * 0.6, 0.62, -0.35],
          [sx + hOff * 0.4, 0.40, -0.22],
        ], 0.016, 6, colBrightOrange, { groundY: 0.38 });
      }
    }

    // Alcantara Dashboard, Digital Race Cluster, 3-Gauge Boost Pod, Deep-Dish Drift Wheel & Tall Hydraulic Handbrake!
    addParametricLoft(mbTub, 18, 10, (u, v) => {
      const x = -0.64 + 1.28 * u;
      const z = 0.34 + 0.42 * v;
      const hoodBump = Math.exp(-Math.pow((x + 0.36) / 0.22, 2)) * 0.09 * Math.sin(v * Math.PI);
      return { x, y: 0.74 + 0.12 * v + hoodBump, z, color: colAlcantara, ao: 0.95 };
    }, { flipNormals: true, groundY: 0.7 });

    // Glowing OLED race dash + 3 center turbo boost gauges
    mbGauge.addBox(-0.36, 0.84, 0.42, 0.24, 0.10, 0.03, colAmberLed, { aoStrength: 0.02 });
    for (const gx of [-0.08, 0.0, 0.08]) {
      mbCage.addCylinder(gx, 0.86, 0.48, 0.032, 0.032, 0.03, 10, colBronzeGold, { groundY: 0.8 });
      mbGauge.addSphere(gx, 0.87, 0.46, 0.026, 0.026, 0.015, 6, 8, colBrightOrange, { aoStrength: 0.02 });
    }

    // 3-Spoke Deep-Dish Suede Drift Steering Wheel with Orange Center Marker (X = -0.36, Y = 0.78, Z = 0.14)
    const wx = -0.36, wy = 0.78, wz = 0.14;
    mbCage.addTube([[wx, 0.76, 0.38], [wx, wy, wz]], 0.028, 8, colBronzeGold, { groundY: 0.7 });
    const wPts = [];
    for (let i = 0; i <= 24; i++) {
      const a = (TAU * i) / 24;
      wPts.push([wx + 0.165 * Math.cos(a), wy + 0.165 * Math.sin(a), wz - 0.04]);
    }
    mbTub.addTube(wPts, 0.018, 7, colAlcantara, { groundY: 0.6 });
    mbGauge.addSphere(wx, wy + 0.165, wz - 0.04, 0.020, 0.020, 0.022, 5, 8, colBrightOrange, { aoStrength: 0.02 });
    for (const sa of [Math.PI * 0.15, Math.PI * 0.85, Math.PI * 1.5]) {
      mbCage.addTube([[wx, wy, wz], [wx + 0.16 * Math.cos(sa), wy + 0.16 * Math.sin(sa), wz - 0.038]], 0.012, 5, colBronzeGold, {
        groundY: 0.6,
      });
    }

    // Sequential Shifter & Tall Vertical Billet Hydraulic Drift Handbrake Lever ("Hydro E-Brake")!
    mbCage.addTube([[-0.04, 0.54, 0.06], [-0.04, 0.78, 0.08]], 0.012, 6, colAluminum, { groundY: 0.5 });
    mbTub.addSphere(-0.04, 0.80, 0.08, 0.024, 0.032, 0.024, 6, 8, colCognacTrim, { groundY: 0.7 });
    // Tall angled orange anodized Hydraulic Drift Handbrake right next to steering wheel!
    mbCage.addBox(-0.11, 0.56, 0.14, 0.05, 0.08, 0.14, colBronzeGold, { groundY: 0.5 });
    mbCage.addTube([[-0.11, 0.58, 0.16], [-0.13, 0.96, 0.06]], 0.014, 8, colBrightOrange, { groundY: 0.5 });

    partNodeMap.set("cabin_interior_seats", scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // =========================================================================
  // 3. glass_windshield_tinted — Smooth Curved Front Windshield, Frameless Coupe
  //    Side Glass & Sweeping Fastback Rear Hatch Glass Showcasing the Roll-Cage!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matTintedGlass, "coupe_curved_windshield_and_fastback_glass");

    // Raked Curved Front Windshield (Z = 0.82 -> 0.34, Y = 0.88 -> 1.30m)
    addParametricLoft(mbGlass, 14, 18, (u, v) => {
      const z = 0.82 - 0.48 * u;
      const y = 0.88 + 0.42 * u;
      const s = (v - 0.5) * 2.0;
      const halfW = (0.76 - 0.18 * u);
      const bowZ = 0.06 * Math.cos(s * Math.PI * 0.5);
      return { x: s * halfW, y: y + 0.02 * Math.cos(s * Math.PI * 0.5), z: z + bowZ, color: colGlassWarm, ao: 1.0 };
    }, { flipNormals: false, groundY: 0.85 });

    // Sweeping Curved Fastback Rear Hatch Window (Z = -0.72 -> -1.82, Y = 1.30 -> 0.94m)
    addParametricLoft(mbGlass, 16, 18, (u, v) => {
      const z = -0.72 - 1.10 * u;
      const y = 1.30 - 0.36 * Math.pow(u, 0.92);
      const s = (v - 0.5) * 2.0;
      const halfW = 0.58 + 0.16 * u;
      return { x: s * halfW, y: y + 0.02 * Math.cos(s * Math.PI * 0.5), z: z - 0.03 * Math.cos(s * Math.PI * 0.5), color: colGlassWarm, ao: 1.0 };
    }, { flipNormals: true, groundY: 0.9 });

    // Frameless Left & Right Coupe Door & Rear-Quarter Side Windows
    for (const sx of [-1, 1]) {
      addParametricLoft(mbGlass, 18, 8, (u, v) => {
        const z = -1.42 + 2.06 * u;
        const yBot = evalDeckHeight(z);
        const yTop = z > 0.34
          ? 1.30 - ((z - 0.34) / 0.48) * 0.40
          : (z < -0.72 ? 1.30 - ((-0.72 - z) / 0.75) * 0.28 : 1.30);
        const y = yBot + Math.max(0.03, yTop - yBot) * v;
        const xBot = 0.79;
        const xTop = 0.59;
        return { x: sx * (xBot + (xTop - xBot) * v), y, z, color: colGlassWarm, ao: 1.0 };
      }, { flipNormals: sx > 0, groundY: 0.85 });
    }

    partNodeMap.set("glass_windshield_tinted", scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  // =========================================================================
  // 4..7. wheel_fl, wheel_fr, wheel_rl, wheel_rr — Staggered Deep-Dish 10-Spoke
  //       Bronze-Lip Drift Wheels + Cross-Drilled Brakes Grounded at Y = 0.0000m!
  // =========================================================================
  for (const w of wheels) {
    const grp = scene.createMeshGroup(w.name);
    const mbTire = grp.addPrimitive(matSemiSlickRubber, `${w.name}_semislick_tire`);
    const mbRim = grp.addPrimitive(matBronzeAlloy, `${w.name}_deepdish_bronze_rim`);
    const mbCaliper = grp.addPrimitive(matCopperPaint, `${w.name}_6piston_caliper`);

    const minorR = 0.0950;
    const majorR = wheelR - minorR; // 0.2400 -> minY = 0.3350 - 0.3350 = 0.0000m exact!
    const halfTireW = 0.145 * w.widthScale;

    // 1. Wide Staggered Low-Profile Semi-Slick Toroidal Drift Tire
    addParametricLoft(mbTire, 60, 26, (u, v) => {
      const theta = u * TAU;
      const phi = v * TAU;
      const rCross = minorR * (1.0 - 0.08 * Math.pow(Math.sin(phi), 4));
      const xCross = halfTireW * Math.sin(phi);
      const rad = majorR + rCross * Math.cos(phi);
      const y = Math.max(0.0, wheelR - rad * Math.cos(theta));
      const z = w.wz + rad * Math.sin(theta);
      const groove = Math.abs(Math.sin(phi)) < 0.45 && Math.sin(theta * 18.0 + Math.sin(phi) * 3.0) > 0.45;
      return {
        x: w.wx + xCross,
        y,
        z,
        color: groove ? colCarbonWeave : colRubber,
        ao: 0.96,
      };
    }, { closedU: true, closedV: true, flipNormals: true, groundY: 0.0 });

    // 2. Stepped Deep-Dish Polished Bronze-Gold Outer Barrel Lip + 10-Spoke Concave Center Star!
    const lipOutX = w.wx + w.side * (halfTireW * 0.90);
    const hubInX = w.wx + w.side * (halfTireW * 0.32);
    addParametricLoft(mbRim, 32, 6, (u, v) => {
      const a = u * TAU;
      const rLip = 0.248 - 0.024 * v;
      const lx = lipOutX - w.side * (0.095 * v);
      return {
        x: lx,
        y: wheelR + rLip * Math.cos(a),
        z: w.wz + rLip * Math.sin(a),
        color: v < 0.4 ? colAluminum : colBronzeGold,
        ao: 1.0,
      };
    }, { closedU: true, flipNormals: w.side < 0, groundY: 0.08 });

    // Center hub + 10 Concave Twin-Split Racing Spokes + 5 Anodized Lug Nuts
    mbRim.addTube([[w.wx - halfTireW * 0.6, wheelR, w.wz], [hubInX + w.side * 0.03, wheelR, w.wz]], 0.056, 16, colDarkMetal, {
      groundY: 0.2,
    });
    for (let s = 0; s < 10; s++) {
      const a = (TAU * s) / 10;
      const spread = (s % 2 === 0 ? -0.08 : 0.08);
      mbRim.addTube([
        [hubInX, wheelR + 0.052 * Math.cos(a + spread), w.wz + 0.052 * Math.sin(a + spread)],
        [lipOutX - w.side * 0.042, wheelR + 0.228 * Math.cos(a), w.wz + 0.228 * Math.sin(a)],
      ], 0.014, 6, colBronzeGold, { groundY: 0.1 });
    }
    for (let l = 0; l < 5; l++) {
      const la = (TAU * l) / 5;
      mbCaliper.addSphere(
        hubInX + w.side * 0.028,
        wheelR + 0.036 * Math.cos(la),
        w.wz + 0.036 * Math.sin(la),
        0.008, 0.008, 0.008, 5, 6, colBrightOrange, { groundY: 0.2 }
      );
    }

    // 3. Oversized Ventilated Brake Rotor + 6-Piston Orange Brembo Caliper (+ Dual Hydro Drift Caliper on Rear!)
    const rotorX = w.wx - w.side * 0.02;
    mbRim.addTube([[rotorX - 0.014, wheelR, w.wz], [rotorX + 0.014, wheelR, w.wz]], 0.175, 24, colAluminum, { groundY: 0.15 });
    mbCaliper.addBox(rotorX, wheelR + 0.08, w.wz - 0.11, 0.058, 0.11, 0.075, colBrightOrange, { groundY: 0.2 });
    if (w.wz < 0) {
      // Secondary dual-caliper setup for dedicated hydraulic drift handbrake!
      mbCaliper.addBox(rotorX, wheelR - 0.04, w.wz + 0.13, 0.052, 0.08, 0.065, colBronzeGold, { groundY: 0.2 });
    }

    partNodeMap.set(w.name, scene.addNode({ name: w.name, mesh: grp.index }));
  }

  // =========================================================================
  // 8. lights_head_tail — Recessed Angry-Eye Twin Bi-LED Projectors, Sharp Amber
  //    Boomerang DRLs, Full-Width 3D Crimson LED Tail Bar & Diffuser Rain-Strobe!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbHousing = grp.addPrimitive(matForgedCarbon, "headlamp_and_taillight_buckets");
    const mbAmber = grp.addPrimitive(matAmberDrl, "biled_projectors_and_boomerang_drls");
    const mbCrimson = grp.addPrimitive(matCrimsonLed, "full_width_crimson_led_tailbar");

    // Recessed Front Twin Bi-LED Projector Headlamps + Boomerang Amber DRL Light-Guides (Z = +2.16..2.28)
    for (const sx of [-1, 1]) {
      mbHousing.addBox(sx * 0.66, 0.60, 2.20, 0.36, 0.11, 0.16, colCarbon, { yaw: -sx * 0.30, groundY: 0.5 });
      for (const pOff of [-0.08, 0.06]) {
        mbAmber.addSphere(sx * (0.66 + pOff), 0.605, 2.24 - Math.abs(pOff) * 0.2, 0.045, 0.038, 0.035, 7, 10, colAmberLed, {
          aoStrength: 0.02,
        });
      }
      // Sharp aggressive Boomerang DRL LED tube!
      mbAmber.addTube([
        [sx * 0.48, 0.57, 2.28],
        [sx * 0.78, 0.56, 2.20],
        [sx * 0.84, 0.64, 2.13],
      ], 0.014, 6, colBrightOrange, { aoStrength: 0.02, groundY: 0.5 });
    }

    // Full-Width 3D Sculpted Crimson LED Rear Lightbar + Twin Afterburner Tail Rings (Z = -2.26m)
    mbHousing.addBox(0, 0.81, -2.24, 1.66, 0.13, 0.08, colCarbon, { groundY: 0.7 });
    mbCrimson.addTube([
      [-0.80, 0.82, -2.23],
      [-0.45, 0.81, -2.27],
      [0.0, 0.81, -2.28],
      [0.45, 0.81, -2.27],
      [0.80, 0.82, -2.23],
    ], 0.018, 7, colCrimsonTail, { aoStrength: 0.02, groundY: 0.75 });

    for (const sx of [-1, 1]) {
      for (const rxOff of [0.54, 0.70]) {
        const ringPts = [];
        for (let i = 0; i <= 16; i++) {
          const a = (TAU * i) / 16;
          ringPts.push([sx * rxOff + 0.045 * Math.cos(a), 0.80 + 0.036 * Math.sin(a), -2.26]);
        }
        mbCrimson.addTube(ringPts, 0.011, 5, colCrimsonTail, { aoStrength: 0.02, groundY: 0.75 });
      }
      // Sequential amber turn signal blades
      mbAmber.addBox(sx * 0.66, 0.75, -2.26, 0.24, 0.022, 0.03, colBrightOrange, { aoStrength: 0.02 });
    }

    // Central F1/Drift Rain-Light Strobe Pod inside Rear Carbon Diffuser (X = 0.0, Y = 0.26, Z = -2.33)
    mbHousing.addBox(0, 0.26, -2.31, 0.14, 0.11, 0.06, colCarbonWeave, { groundY: 0.2 });
    mbCrimson.addBox(0, 0.26, -2.34, 0.10, 0.075, 0.02, colCrimsonTail, { aoStrength: 0.02, groundY: 0.2 });

    partNodeMap.set("lights_head_tail", scene.addNode({ name: "lights_head_tail", mesh: grp.index }));
  }

  const orderedChildren = entry.requiredParts.map((partName) => {
    const idx = partNodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: `${entry.id}_Root`,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      tier: entry.tier,
      license: "MIT",
    },
  });

  for (const grp of scene.meshGroups) {
    for (const prim of grp.primitives) {
      if (prim.vertexCount >= 60000) {
        throw new Error(`Primitive ${prim.name} has ${prim.vertexCount} vertices (>= 60000 Uint16 cap)`);
      }
    }
  }

  const stats = scene.writeGlb(OUT_GLB);

  const dimensionsM = entry.dimensionsM ?? {
    widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
    heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
    depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
  };

  const manifest = {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    glbFile: entry.glbFile,
    builderScript: `build_${entry.id}.mjs`,
    lat: entry.lat,
    lon: entry.lon,
    catedralOffsetM: entry.catedralOffsetM,
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    ...(entry.streetFrontAzimuthDeg !== undefined ? { streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg } : {}),
    dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    ...(Array.isArray(entry.entrances) && entry.entrances.length > 0 ? { entrances: entry.entrances } : {}),
    parts: [`${entry.id}_Root`, ...entry.requiredParts],
    stats,
  };

  fs.writeFileSync(OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[BUILT] ${entry.id} -> ${entry.glbFile}`, JSON.stringify(stats));
}

buildMinervaDriftCoupeV66();
