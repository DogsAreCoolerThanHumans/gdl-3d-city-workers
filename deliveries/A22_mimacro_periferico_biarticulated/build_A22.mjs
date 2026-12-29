#!/usr/bin/env node
/**
 * Procedural glTF 2.0 Tier-S Shard Builder: A22 — Mi Macro Periferico 28m Bi-Articulated BRT with Accordion Bellows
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
const SHARD_ID = "A22";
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

function bakeAo(y, ny, groundY = 0.0, aoStr = 0.32, extra = 1.0) {
  const h = Math.max(0, y - groundY);
  const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 2.4));
  const dir = ny < -0.25 ? 0.70 : ny > 0.55 ? 1.04 : 0.95;
  return clamp(fade * dir * extra, 0.25, 1.06);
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

function buildMiMacroBiArticulatedA22() {
  const entry = loadQueueEntry(SHARD_ID);
  const OUT_GLB = path.join(__dirname, entry.glbFile);
  const OUT_MANIFEST = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("A22_MiMacro_Periferico_28m_BiArticulated");

  // Warm Zero-Blue OLED PBR Material Library
  const matBodyPaint = scene.addMaterial("Carroceria_MiMacro_Blanco_Carmesi_Esmeralda", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.16,
    roughnessFactor: 0.28,
  });
  const matRubberBellows = scene.addMaterial("Fuelles_Acordeon_Caucho_Llantas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.08,
    roughnessFactor: 0.80,
  });
  const matAlloySteel = scene.addMaterial("Rines_Acero_Pasamanos_Chasis", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.84,
    roughnessFactor: 0.26,
  });
  const matInteriorSeats = scene.addMaterial("Interior_Asientos_Piso_MiMacro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.58,
  });
  const matSmokeGlass = scene.addMaterial("Parabrisas_Ventanas_Ahumado_Calido", {
    baseColorFactor: [0.86, 0.78, 0.66, 0.44],
    metallicFactor: 0.22,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matAmberLed = scene.addMaterial("Rutas_LED_Faros_Ambar_OLED", {
    baseColorFactor: [1.0, 0.86, 0.52, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.14,
    emissiveFactor: [0.98, 0.58, 0.12],
  });
  const matTailCrimson = scene.addMaterial("Calaveras_LED_Carmesi_MiMacro", {
    baseColorFactor: [1.0, 0.28, 0.16, 1.0],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.95, 0.16, 0.06],
  });

  // Strict Zero-Blue Linear Palette — Guadalajara Mi Macro Periferico Livery
  const colIvoryWhite = hexToLinear("#F4F0E8");
  const colSilverRoof = hexToLinear("#DDD6CC");
  const colMacroCrimson = hexToLinear("#C92B1E");
  const colMacroOrange = hexToLinear("#FF6B00");
  const colMacroJade = hexToLinear("#2D6A4F");
  const colWindowMask = hexToLinear("#262321");
  const colBellowsDark = hexToLinear("#1E1C1A");
  const colBellowsRidge = hexToLinear("#2F2C29");
  const colRubber = hexToLinear("#1B1918");
  const colSteel = hexToLinear("#D6D0C6");
  const colDarkSteel = hexToLinear("#352E29");
  const colStanchionGold = hexToLinear("#F2A922");
  const colFloorTransit = hexToLinear("#4A433D");
  const colSeatOrange = hexToLinear("#E65C1C");
  const colSeatJade = hexToLinear("#387556");
  const colGlassBronze = hexToLinear("#62503F");
  const colAmberGlow = hexToLinear("#FFB74D");

  const partNodeMap = new Map();

  // Exact Heavy BRT Wheel Geometry (resting cleanly at Y = 0.0000m!)
  const wheelR = 0.5100;
  const toroidMinor = 0.1450;
  const toroidMajor = wheelR - toroidMinor; // 0.3650 -> minY = 0.5100 - 0.5100 = 0.0000m!

  // 3 Rigid Coach Sections + 2 Accordion Bellows totaling 28.00 m (Z in [-14.00, +14.00])
  const coaches = [
    { id: "lead", z0: 4.85, z1: 13.45, axles: [10.80, 6.05], doorsZ: [8.40] },
    { id: "mid", z0: -4.25, z1: 3.65, axles: [-2.55], doorsZ: [1.35, -0.85] },
    { id: "tail", z0: -13.75, z1: -5.45, axles: [-10.40], doorsZ: [-7.65] },
  ];
  const bellowsSpans = [
    { z0: 3.65, z1: 4.85 },
    { z0: -5.45, z1: -4.25 },
  ];

  // Shared helper building a heavy-duty X-lathed BRT bus wheel grounded at exact Y = 0.0000m!
  const emitBrtWheelGeometry = (mbTire, mbRim, wx, wz, side, isDually = false) => {
    const offsets = isDually ? [0.0, -side * 0.24] : [0.0];
    for (let dIdx = 0; dIdx < offsets.length; dIdx++) {
      const cx = wx + offsets[dIdx];
      addParametricLoft(mbTire, 36, 16, (u, v) => {
        const theta = u * TAU;
        const phi = v * TAU;
        const rCross = toroidMinor * (1.0 - 0.05 * Math.pow(Math.sin(phi), 4));
        const xCross = 0.145 * Math.sin(phi);
        const rad = toroidMajor + rCross * Math.cos(phi);
        const y = Math.max(0.0, wheelR - rad * Math.cos(theta));
        const z = wz + rad * Math.sin(theta);
        const rib = Math.abs(Math.sin(phi)) < 0.55 && Math.sin(theta * 24.0) > 0.25;
        return {
          x: cx + xCross,
          y,
          z,
          color: rib ? colBellowsRidge : colRubber,
          ao: 0.96,
        };
      }, { closedU: true, closedV: true, flipNormals: true, groundY: 0.0 });

      if (dIdx === 0) {
        // Forged 10-hole Alcoa transit alloy wheel hub + lug ring + planetary axle cap
        mbRim.addTube([[cx - 0.12, wheelR, wz], [cx + 0.12, wheelR, wz]], 0.265, 22, colSteel, { groundY: 0.0 });
        mbRim.addTube([[cx, wheelR, wz], [cx + side * 0.155, wheelR, wz]], 0.105, 16, colDarkSteel, { groundY: 0.0 });
        for (let k = 0; k < 10; k++) {
          const a = (TAU * k) / 10;
          mbRim.addSphere(
            cx + side * 0.135,
            wheelR + 0.185 * Math.cos(a),
            wz + 0.185 * Math.sin(a),
            0.014, 0.022, 0.022, 5, 6, colDarkSteel, { groundY: 0.0 }
          );
          mbRim.addSphere(
            cx + side * 0.152,
            wheelR + 0.072 * Math.cos(a),
            wz + 0.072 * Math.sin(a),
            0.010, 0.010, 0.010, 5, 6, colSteel, { groundY: 0.0 }
          );
        }
      }
    }
  };

  // =========================================================================
  // 1. chassis_body_curved — 3 Smooth Lofted Curved BRT Coach Shells, Flared Wheel Arches,
  //    2 Multi-Pleated Accordion Bellows, Aerodynamic Nose/Tail, Roof HVAC/CNG Pods & Mid Axles!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("chassis_body_curved");
    const mbBody = grp.addPrimitive(matBodyPaint, "brt_curved_coach_shells_livery");
    const mbBellows = grp.addPrimitive(matRubberBellows, "brt_accordion_bellows_and_mid_tires");
    const mbChassis = grp.addPrimitive(matAlloySteel, "brt_underframe_mirrors_mid_rims");

    const halfW = 1.27;

    // Build each of the 3 rigid coach sections with curved lower tumblehome skirts, beveled wheel arches,
    // chamfered curved roof crown, window/door pillars & rooftop HVAC/CNG pods!
    for (let cIdx = 0; cIdx < coaches.length; cIdx++) {
      const c = coaches[cIdx];
      const lenZ = c.z1 - c.z0;
      const nU = Math.round(lenZ * 6.5);

      // A) Curved Lower Body Flanks & Beveled Wheel Arches (both -X and +X sides, Y = 0.36..1.52m)
      for (const sx of [-1, 1]) {
        addParametricLoft(mbBody, nU, 14, (u, v) => {
          const z = c.z0 + lenZ * u;
          // Lift bottom skirt smoothly in semi-circular beveled wheel arch over every axle!
          let archLift = 0.0;
          let onArchLip = false;
          for (const az of c.axles) {
            const dz = (z - az) / 0.72;
            if (Math.abs(dz) < 1.0) {
              const lift = 0.36 * Math.sqrt(Math.max(0, 1.0 - dz * dz));
              if (lift > archLift) archLift = lift;
              if (v < 0.16) onArchLip = true;
            }
          }

          const yBot = 0.36 + archLift;
          const yTop = 1.52;
          const y = yBot + (yTop - yBot) * v;
          // Smooth curved lower tumblehome + subtle wheel-arch flare
          const tumble = -0.055 * Math.pow(1.0 - v, 2.0);
          const flare = onArchLip ? 0.032 : (archLift > 0.02 ? 0.024 * (1.0 - v) : 0.0);
          const x = sx * (halfW + tumble + flare);

          // Swooping Guadalajara Mi Macro Periferico Crimson / Orange / Emerald Livery!
          const waveY = 0.88 + 0.16 * Math.sin(z * 0.24);
          let col = colIvoryWhite;
          if (onArchLip) col = colWindowMask;
          else if (y > 1.43) col = colWindowMask;
          else if (y < 0.50 && archLift < 0.05) col = colDarkSteel;
          else if (Math.abs(y - waveY) < 0.19) col = colMacroCrimson;
          else if (Math.abs(y - (waveY + 0.22)) < 0.07) col = colMacroOrange;
          else if (Math.abs(y - (waveY - 0.21)) < 0.07) col = colMacroJade;

          return { x, y, z, color: col, ao: 1.0 };
        }, { flipNormals: sx > 0, groundY: 0.0, uScale: 3.0, vScale: 1.0 });
      }

      // B) Smooth Chamfered Curved Roof Crown & Upper Cantrail Loft (X in [-1.27..+1.27], Y = 2.74..3.26m)
      addParametricLoft(mbBody, Math.round(lenZ * 4.5), 22, (u, v) => {
        const z = c.z0 + lenZ * u;
        // v in [0..1] wraps from port cantrail (-X, Y=2.74) over curved roof dome (Y=3.26) to starboard (+X, Y=2.74)
        const ang = (v - 0.5) * Math.PI; // -PI/2 .. +PI/2
        const sa = Math.sin(ang);
        const ca = Math.cos(ang);
        const superX = (sa >= 0 ? 1 : -1) * Math.pow(Math.abs(sa), 0.72) * halfW;
        const y = 2.74 + 0.50 * Math.pow(Math.max(0, ca), 0.65);

        let col = colSilverRoof;
        if (Math.abs(v - 0.5) > 0.42) col = colMacroCrimson; // Upper cantrail crimson accent band!
        else if (Math.abs(v - 0.5) > 0.37) col = colIvoryWhite;
        return { x: superX, y, z, color: col, ao: 1.0 };
      }, { flipNormals: false, groundY: 2.5, uScale: 3.0, vScale: 1.5 });

      // C) Window Mullion Pillars & High-Floor BRT Sliding-Plug Boarding Door Frames (Y = 1.50..2.76m)
      const nBays = Math.max(3, Math.round(lenZ / 1.55));
      for (let b = 0; b <= nBays; b++) {
        const pz = c.z0 + (lenZ * b) / nBays;
        for (const sx of [-1, 1]) {
          mbBody.addBox(sx * 1.245, 2.13, pz, 0.05, 1.26, 0.14, colWindowMask, { groundY: 1.5 });
        }
      }
      // Sculpted Left & Right BRT Station Boarding Door Portals (framed in orange/charcoal)
      for (const dzDoor of c.doorsZ) {
        for (const sx of [-1, 1]) {
          mbBody.addBox(sx * 1.255, 1.92, dzDoor - 0.62, 0.06, 1.96, 0.10, colMacroOrange, { groundY: 0.9 });
          mbBody.addBox(sx * 1.255, 1.92, dzDoor + 0.62, 0.06, 1.96, 0.10, colMacroOrange, { groundY: 0.9 });
          mbChassis.addBox(sx * 1.21, 0.92, dzDoor, 0.12, 0.06, 1.22, colStanchionGold, { groundY: 0.8 });
        }
      }

      // D) Underbody Structural Chassis Frame & Rooftop Aerodynamic HVAC / CNG Pod Shroud
      mbChassis.addBox(0, 0.56, (c.z0 + c.z1) * 0.5, 1.75, 0.24, lenZ - 0.2, colDarkSteel, { groundY: 0.3 });

      const podZ0 = (c.z0 + c.z1) * 0.5 - 1.85;
      const podZ1 = (c.z0 + c.z1) * 0.5 + 1.85;
      addParametricLoft(mbBody, 14, 16, (u, v) => {
        const z = podZ0 + (podZ1 - podZ0) * u;
        const taper = (u < 0.16 ? u / 0.16 : u > 0.84 ? (1.0 - u) / 0.16 : 1.0);
        const ang = (v - 0.5) * Math.PI;
        const x = Math.sin(ang) * 0.86 * (0.4 + 0.6 * taper);
        const y = 3.22 + Math.cos(ang) * 0.30 * Math.sqrt(Math.max(0.05, taper));
        return { x, y, z, color: Math.abs(ang) < 0.45 ? colDarkSteel : colIvoryWhite, ao: 1.0 };
      }, { flipNormals: false, groundY: 3.1 });
    }

    // ----- E) SCULPTED AERODYNAMIC SWEPT FRONT NOSE MASK (+Z = 13.45 -> 14.02m) & REAR ENGINE CAP (-Z = -13.75 -> -14.02m) -----
    // Lower front bumper & grille mask (Y = 0.36..1.48m, leaving panoramic windshield Y = 1.48..2.72m OPEN!)
    addParametricLoft(mbBody, 16, 24, (u, v) => {
      const y = 0.36 + 1.14 * u;
      const ang = (v - 0.5) * Math.PI; // -PI/2 (-X) -> 0 (+Z center) -> +PI/2 (+X)
      const sa = Math.sin(ang);
      const ca = Math.cos(ang);
      const x = (sa >= 0 ? 1 : -1) * Math.pow(Math.abs(sa), 0.78) * halfW;
      const bowBulge = 0.56 * Math.pow(Math.max(0, ca), 0.72) * (1.0 - 0.14 * u);
      const z = 13.44 + bowBulge;

      let col = colIvoryWhite;
      if (y < 0.56) col = colDarkSteel;
      else if (y > 0.74 && y < 1.08 && Math.abs(ang) < 0.92) col = colMacroCrimson;
      else if (y >= 1.08 && y < 1.18) col = colMacroOrange;
      else if (y > 1.38) col = colWindowMask;
      return { x, y, z, color: col, ao: 1.0 };
    }, { flipNormals: true, groundY: 0.3 });

    // Upper aerodynamic destination-sign forehead visor above front windshield (Y = 2.68..3.24m, Z = 13.44..13.86m)
    addParametricLoft(mbBody, 10, 22, (u, v) => {
      const y = 2.68 + 0.56 * u;
      const ang = (v - 0.5) * Math.PI;
      const sa = Math.sin(ang);
      const ca = Math.cos(ang);
      const x = (sa >= 0 ? 1 : -1) * Math.pow(Math.abs(sa), 0.75) * halfW * (1.0 - 0.06 * u);
      const z = 13.44 + 0.42 * Math.pow(Math.max(0, ca), 0.75) * (1.0 - 0.45 * u);
      return { x, y, z, color: u < 0.48 && Math.abs(ang) < 0.85 ? colWindowMask : colMacroCrimson, ao: 1.0 };
    }, { flipNormals: true, groundY: 2.6 });

    // Front A-pillars & Twin Curved Bug-Antenna Transit Side Mirrors!
    for (const sx of [-1, 1]) {
      mbBody.addTube([[sx * 1.24, 1.48, 13.52], [sx * 1.18, 2.72, 13.48]], 0.055, 8, colWindowMask, { groundY: 1.4 });
      mbChassis.addTube([
        [sx * 1.18, 2.58, 13.55],
        [sx * 1.44, 2.54, 13.88],
        [sx * 1.44, 2.02, 13.90],
      ], 0.024, 8, colDarkSteel, { groundY: 2.0 });
      mbChassis.addBox(sx * 1.44, 2.16, 13.90, 0.10, 0.42, 0.18, colWindowMask, { groundY: 2.0 });
    }

    // Smooth Curved Rear Engine Transom & Louvered Cooling Deck (-Z = -13.75 -> -14.02m, Y = 0.38..3.24m)
    addParametricLoft(mbBody, 20, 22, (u, v) => {
      const y = 0.38 + 2.86 * u;
      const ang = (v - 0.5) * Math.PI;
      const sa = Math.sin(ang);
      const ca = Math.cos(ang);
      const roofNarrow = u > 0.82 ? 1.0 - 0.12 * ((u - 0.82) / 0.18) : 1.0;
      const x = (sa >= 0 ? 1 : -1) * Math.pow(Math.abs(sa), 0.76) * halfW * roofNarrow;
      const louver = (u > 0.18 && u < 0.52 && Math.abs(ang) < 0.85) ? 0.015 * Math.sin(u * Math.PI * 28.0) : 0.0;
      const z = -13.74 - (0.26 + louver) * Math.pow(Math.max(0, ca), 0.75);

      let col = colIvoryWhite;
      if (u < 0.12) col = colDarkSteel;
      else if (u > 0.18 && u < 0.52 && Math.abs(ang) < 0.82) col = colWindowMask;
      else if (u >= 0.52 && u < 0.62) col = colMacroCrimson;
      else if (u > 0.88) col = colMacroOrange;
      return { x, y, z, color: col, ao: 1.0 };
    }, { flipNormals: false, groundY: 0.3 });

    // ----- F) TWO MULTI-PLEATED DARK-RUBBER ACCORDION GANGWAY BELLOWS (12 Crisp Pleats Each!) -----
    for (const bl of bellowsSpans) {
      addParametricLoft(mbBellows, 48, 36, (u, v) => {
        const z = bl.z0 + (bl.z1 - bl.z0) * u;
        const a = v * TAU;
        const sa = Math.sin(a);
        const ca = Math.cos(a);
        // 12 Sharp triangular-sinusoidal accordion folds around the rectangular-rounded coach cross-section!
        const pleat = 0.065 * Math.sin(u * Math.PI * 24.0);
        const sxSign = sa >= 0 ? 1 : -1;
        const cySign = ca >= 0 ? 1 : -1;
        const x = sxSign * Math.pow(Math.abs(sa), 0.42) * (1.21 + pleat);
        const y = 1.82 + cySign * Math.pow(Math.abs(ca), 0.42) * (1.36 + pleat);
        return {
          x,
          y: Math.max(0.46, y),
          z,
          color: pleat > 0 ? colBellowsRidge : colBellowsDark,
          ao: pleat > 0 ? 1.02 : 0.72,
        };
      }, { closedV: true, flipNormals: false, groundY: 0.4, uScale: 2.0, vScale: 2.0 });
    }

    // ----- G) 4 MIDDLE-AXLE DUALLY WHEELS (Axle 2 at Z=+6.05 & Axle 3 at Z=-2.55, grounded at Y = 0.0000m!) -----
    for (const mz of [6.05, -2.55]) {
      emitBrtWheelGeometry(mbBellows, mbChassis, -1.12, mz, -1, true);
      emitBrtWheelGeometry(mbBellows, mbChassis, 1.12, mz, 1, true);
      mbChassis.addTube([[-1.12, wheelR, mz], [1.12, wheelR, mz]], 0.075, 10, colDarkSteel, { groundY: 0.0 });
    }
    // Front & rear axle beams
    mbChassis.addTube([[-1.12, wheelR, 10.80], [1.12, wheelR, 10.80]], 0.070, 10, colDarkSteel, { groundY: 0.0 });
    mbChassis.addTube([[-1.12, wheelR, -10.40], [1.12, wheelR, -10.40]], 0.075, 10, colDarkSteel, { groundY: 0.0 });

    partNodeMap.set("chassis_body_curved", scene.addNode({ name: "chassis_body_curved", mesh: grp.index }));
  }

  // =========================================================================
  // 2. cabin_interior_seats — Continuous 27m Walkable BRT Floor, 2 Turntable Discs,
  //    Driver Cockpit/Wheel/Dash, 44 Sculpted Transit Seats & Yellow Grab Stanchions!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("cabin_interior_seats");
    const mbCabin = grp.addPrimitive(matInteriorSeats, "brt_walkable_floor_and_44_seats");
    const mbPoles = grp.addPrimitive(matAlloySteel, "brt_yellow_stanchions_and_driver_wheel");
    const mbDashGlow = grp.addPrimitive(matAmberLed, "brt_driver_displays_validators");

    // Continuous non-slip transit floor across all 27.2m (Y = 0.92m) + 2 Articulation Turntable Discs!
    mbCabin.addBox(0, 0.90, -0.15, 2.38, 0.08, 27.10, colFloorTransit, { groundY: 0.8 });
    for (const bl of bellowsSpans) {
      const bz = (bl.z0 + bl.z1) * 0.5;
      mbPoles.addCylinder(0, 0.94, bz, 1.08, 1.08, 0.025, 24, colSteel, { groundY: 0.9 });
      mbCabin.addRing(0, 0.945, bz, 0.96, 1.10, 0.025, 24, colStanchionGold, { groundY: 0.9 });
    }

    // Driver Cockpit Wrap-Around Dashboard, High-Back Air-Suspension Seat & Steering Wheel (Z = +12.6..+13.6)
    mbCabin.addBox(-0.48, 1.24, 13.38, 1.22, 0.62, 0.56, colWindowMask, { groundY: 0.9 });
    mbDashGlow.addBox(-0.52, 1.58, 13.28, 0.46, 0.14, 0.04, colAmberGlow, { aoStrength: 0.03 });
    mbCabin.addBox(-0.56, 1.38, 12.55, 0.52, 0.14, 0.52, colBellowsRidge, { groundY: 0.9 });
    mbCabin.addBox(-0.56, 1.84, 12.32, 0.50, 0.86, 0.12, colSeatOrange, { groundY: 1.3 });

    // Angled Transit Bus Steering Column & 3-Spoke Wheel
    const swX = -0.56, swY = 1.66, swZ = 12.98;
    mbPoles.addTube([[swX, 1.20, 13.22], [swX, swY, swZ]], 0.035, 8, colDarkSteel, { groundY: 1.1 });
    const rimPts = [];
    for (let i = 0; i <= 22; i++) {
      const a = (TAU * i) / 22;
      rimPts.push([swX + 0.22 * Math.cos(a), swY + 0.08 * Math.sin(a), swZ + 0.20 * Math.sin(a)]);
    }
    mbPoles.addTube(rimPts, 0.018, 7, colBellowsDark, { groundY: 1.5 });
    for (const sa of [0, 2.1, 4.2]) {
      mbPoles.addTube([[swX, swY, swZ], [swX + 0.21 * Math.cos(sa), swY + 0.07 * Math.sin(sa), swZ + 0.19 * Math.sin(sa)]], 0.012, 5, colDarkSteel, {
        groundY: 1.5,
      });
    }

    // 44 Sculpted Ergonomic Transit Seats arranged along Port & Starboard across all 3 Coaches
    // (Skipping boarding door zones & bellows!)
    const seatZList = [
      11.4, 10.3, 9.4, 7.1, 6.1, 5.2,
      2.8, 0.3, -2.0, -3.1,
      -6.2, -8.8, -9.8, -10.8, -11.8, -12.8,
    ];
    for (let idx = 0; idx < seatZList.length; idx++) {
      const sz = seatZList[idx];
      const isPriority = idx < 4 || (idx >= 6 && idx < 8);
      const sCol = isPriority ? colSeatJade : colSeatOrange;
      for (const side of [-1, 1]) {
        // Double seat bank on port (-X), single/double on starboard (+X) leaving wide walkable center aisle!
        const seatsInBank = side < 0 ? 2 : (idx % 2 === 0 ? 2 : 1);
        for (let k = 0; k < seatsInBank; k++) {
          const sx = side * (1.02 - k * 0.44);
          // Curved molded seat bucket
          mbCabin.addBox(sx, 1.34, sz, 0.40, 0.07, 0.42, sCol, { groundY: 0.9 });
          mbCabin.addBox(sx, 1.68, sz - 0.18, 0.39, 0.64, 0.07, sCol, { groundY: 1.3 });
          mbPoles.addCylinder(sx, 0.94, sz - 0.08, 0.024, 0.024, 0.38, 6, colDarkSteel, { groundY: 0.9 });
        }
      }
    }

    // Overhead Longitudinal Yellow Grab Handrails + 18 Vertical Stanchion Poles & Mi Movilidad Card Validators!
    for (const hx of [-0.46, 0.46]) {
      mbPoles.addTube([[hx, 2.74, -13.2], [hx, 2.74, 12.2]], 0.020, 7, colStanchionGold, { groundY: 2.6 });
    }
    const poleZs = [11.6, 9.1, 7.6, 5.1, 2.6, 0.5, -1.7, -3.5, -6.4, -8.5, -11.0, -12.9];
    for (let p = 0; p < poleZs.length; p++) {
      const pz = poleZs[p];
      for (const px of [-0.46, 0.46]) {
        mbPoles.addCylinder(px, 0.94, pz, 0.020, 0.020, 1.82, 7, colStanchionGold, { groundY: 0.9 });
      }
      if (p % 3 === 0) {
        // Mi Movilidad contactless card reader terminal near doors!
        mbCabin.addBox(0.46, 1.72, pz + 0.06, 0.14, 0.24, 0.08, colMacroJade, { groundY: 1.6 });
        mbDashGlow.addBox(0.46, 1.75, pz + 0.11, 0.10, 0.10, 0.02, colAmberGlow, { aoStrength: 0.03 });
      }
    }

    partNodeMap.set("cabin_interior_seats", scene.addNode({ name: "cabin_interior_seats", mesh: grp.index }));
  }

  // =========================================================================
  // 3. glass_windshield_tinted — Panoramic Curved Front BRT Windshield +
  //    Continuous Flush Smoke-Tinted Side Windows Across All 3 Coaches!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("glass_windshield_tinted");
    const mbGlass = grp.addPrimitive(matSmokeGlass, "panoramic_brt_windshield_and_windows");

    // Curved Panoramic Swept Front Windshield (Y = 1.48..2.70m, Z = 13.46..13.94m)
    addParametricLoft(mbGlass, 14, 22, (u, v) => {
      const y = 1.48 + 1.22 * u;
      const ang = (v - 0.5) * Math.PI * 0.94;
      const sa = Math.sin(ang);
      const ca = Math.cos(ang);
      const x = (sa >= 0 ? 1 : -1) * Math.pow(Math.abs(sa), 0.78) * 1.23;
      const rake = 0.14 * u;
      const z = 13.46 + (0.48 - rake) * Math.pow(Math.max(0, ca), 0.74);
      return { x, y, z, color: colGlassBronze, ao: 1.0 };
    }, { flipNormals: true, groundY: 1.4 });

    // Continuous Flush Smoke-Tinted Side Panoramic Window Ribbons & Glazed Doors along all 3 Coaches
    for (const c of coaches) {
      const lenZ = c.z1 - c.z0;
      const cz = (c.z0 + c.z1) * 0.5;
      for (const sx of [-1, 1]) {
        mbGlass.addBox(sx * 1.24, 2.13, cz, 0.022, 1.22, lenZ - 0.16, colGlassBronze, { groundY: 1.5 });
      }
    }
    // Rear upper window pane
    mbGlass.addBox(0, 2.38, -13.96, 2.12, 0.74, 0.03, colGlassBronze, { groundY: 2.0 });

    partNodeMap.set("glass_windshield_tinted", scene.addNode({ name: "glass_windshield_tinted", mesh: grp.index }));
  }

  // =========================================================================
  // 4..7. wheel_fl, wheel_fr, wheel_rl, wheel_rr — Distinct Required Wheel Nodes
  //       Grounded Cleanly at Exact Y = 0.0000m!
  // =========================================================================
  const reqWheels = [
    { name: "wheel_fl", wx: -1.12, wz: 10.80, side: -1, dually: false },
    { name: "wheel_fr", wx: 1.12, wz: 10.80, side: 1, dually: false },
    { name: "wheel_rl", wx: -1.12, wz: -10.40, side: -1, dually: true },
    { name: "wheel_rr", wx: 1.12, wz: -10.40, side: 1, dually: true },
  ];

  for (const w of reqWheels) {
    const grp = scene.createMeshGroup(w.name);
    const mbTire = grp.addPrimitive(matRubberBellows, `${w.name}_tire`);
    const mbRim = grp.addPrimitive(matAlloySteel, `${w.name}_alcoa_rim`);
    emitBrtWheelGeometry(mbTire, mbRim, w.wx, w.wz, w.side, w.dually);
    partNodeMap.set(w.name, scene.addNode({ name: w.name, mesh: grp.index }));
  }

  // =========================================================================
  // 8. lights_head_tail — Recessed Quad Bi-LED Headlamps, Glowing Amber Route
  //    Destination Matrix Boards ("MP-T01"), Side Markers & Vertical LED Taillights!
  // =========================================================================
  {
    const grp = scene.createMeshGroup("lights_head_tail");
    const mbBezel = grp.addPrimitive(matAlloySteel, "headlamp_and_sign_bezels");
    const mbAmber = grp.addPrimitive(matAmberLed, "headlamps_and_route_led_matrices");
    const mbCrimson = grp.addPrimitive(matTailCrimson, "vertical_rear_led_taillights");

    // Recessed Twin Quad Projector Headlamps + Amber DRL Eyebrows & Fog Lamps at Nose (Z = +13.86..13.96)
    for (const sx of [-1, 1]) {
      mbBezel.addBox(sx * 0.92, 0.78, 13.82, 0.44, 0.22, 0.12, colWindowMask, { yaw: -sx * 0.22, groundY: 0.6 });
      for (const pOff of [-0.11, 0.08]) {
        mbAmber.addSphere(sx * (0.92 + pOff), 0.78, 13.88, 0.065, 0.065, 0.04, 7, 10, colAmberGlow, { aoStrength: 0.02 });
      }
      // DRL boomerang strip + lower fog pod
      mbAmber.addBox(sx * 0.92, 0.87, 13.88, 0.38, 0.028, 0.03, colMacroOrange, { yaw: -sx * 0.22, aoStrength: 0.02 });
      mbAmber.addSphere(sx * 0.96, 0.54, 13.84, 0.052, 0.052, 0.035, 6, 8, colAmberGlow, { aoStrength: 0.02 });
    }

    // Front, Side & Rear Glowing Amber Digital LED Route Headsign Matrices ("MP-T01 PERIFERICO")!
    mbBezel.addBox(0, 2.86, 13.68, 1.82, 0.28, 0.08, colWindowMask, { groundY: 2.7 });
    mbAmber.addBox(0, 2.86, 13.73, 1.66, 0.20, 0.03, colAmberGlow, { aoStrength: 0.02, groundY: 2.7 });
    // Side & rear route displays
    for (const sx of [-1, 1]) {
      mbAmber.addBox(sx * 1.255, 2.60, 9.65, 0.02, 0.18, 1.15, colAmberGlow, { aoStrength: 0.02, groundY: 2.5 });
    }
    mbAmber.addBox(0, 2.88, -13.97, 1.10, 0.18, 0.03, colAmberGlow, { aoStrength: 0.02, groundY: 2.8 });

    // Roof Clearance LEDs & 18 Side Amber Perimeter Safety Markers along all 28 meters
    for (const sx of [-0.95, -0.35, 0.35, 0.95]) {
      mbAmber.addSphere(sx, 3.18, 13.56, 0.035, 0.025, 0.035, 5, 8, colMacroOrange, { aoStrength: 0.02 });
      mbCrimson.addSphere(sx, 3.16, -13.86, 0.035, 0.025, 0.035, 5, 8, colMacroCrimson, { aoStrength: 0.02 });
    }
    for (let z = -12.8; z <= 12.8; z += 3.2) {
      for (const sx of [-1, 1]) {
        mbAmber.addBox(sx * 1.27, 0.56, z, 0.02, 0.04, 0.12, colMacroOrange, { aoStrength: 0.02, groundY: 0.5 });
      }
    }

    // Vertical Sculpted Crimson & Amber LED Rear Taillight Towers (-Z = -13.95m)
    for (const sx of [-1, 1]) {
      mbBezel.addBox(sx * 1.08, 1.22, -13.90, 0.22, 0.88, 0.10, colWindowMask, { groundY: 0.8 });
      mbCrimson.addBox(sx * 1.08, 1.08, -13.96, 0.16, 0.52, 0.03, colMacroCrimson, { aoStrength: 0.02, groundY: 0.8 });
      mbAmber.addBox(sx * 1.08, 1.48, -13.96, 0.16, 0.22, 0.03, colMacroOrange, { aoStrength: 0.02, groundY: 1.3 });
    }
    // High-mount center LED brake bar
    mbCrimson.addBox(0, 3.08, -13.94, 1.35, 0.06, 0.03, colMacroCrimson, { aoStrength: 0.02, groundY: 3.0 });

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

buildMiMacroBiArticulatedA22();
