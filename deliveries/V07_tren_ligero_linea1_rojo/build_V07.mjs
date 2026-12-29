#!/usr/bin/env node
/**
 * Wave-2 Vehicle Shard Builder: V07 - Tren Ligero SITEUR Linea 1 Clasico
 * License: MIT
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 *
 * Mechanical fidelity (Classic SITEUR Linea 1 TEG-90 twin-car articulated tram):
 *   - 29.0 m articulated twin-car consist centered at XZ (0, 0), front facing +Z
 *   - Low flush steel rail track (1.435 m gauge, minY = 0.000 m, railTopY = 0.060 m)
 *   - Sloped beveled cab noses, windshields with wipers, side mirrors, warm headlamps,
 *     crimson tail lamps, amber L1 route sign, and automatic Scharfenberg couplers
 *   - Recessed tinted passenger windows with interior bench seating visible behind mullions
 *   - Bi-parting sliding passenger doors with rubber seals, threshold steps, and grab rails
 *   - 9-pleat accordion gangway bellows spanning the central Jacobs articulation bogie
 *   - 3 articulated bogie trucks with 12 X-lathed flanged steel wheels, coil springs,
 *     air suspension bags, yaw dampers, brake calipers, and traction motor housings
 *   - Rooftop diamond pantograph on ribbed ceramic insulators, high-voltage bus lines,
 *     4 louvered HVAC pods with recessed fan blades, dynamic brake resistors, and horns
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, hexToLinear, shadeColor, clamp } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.join(__dirname, "../../WORK_QUEUE.json");
const queueData = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
const entry = queueData.shards.find((s) => s.id === "V07");
if (!entry) {
  throw new Error("Missing V07 entry in WORK_QUEUE.json");
}

const OUT_GLB = path.join(__dirname, entry.glbFile);
const OUT_MANIFEST = path.join(__dirname, "manifest.json");
const TAU = Math.PI * 2;

function addQuadChecked(mb, p0, p1, p2, p3, rgba, opts = {}) {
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
  const tile = opts.uvScale ?? 0.5;
  const pts = [p0, p1, p2, p3];
  const ids = pts.map((p) => {
    const h = Math.max(0, p[1] - gY);
    const gf = (1 - aoStr) + aoStr * (1 - Math.exp(-h / 2.2));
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
      const f = clamp(aoMin + (aoMax - aoMin) * clamp(y / 1.0, 0, 1), 0.32, 1.05);
      mb.addVertex(xCenter + px0, y, z, nx, nr * ca, nr * sa, i / nSeg, s * 0.2, shadeColor(rgba, f));
    }
    const v1 = mb.vertexCount;
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a), sa = Math.sin(a);
      const y = cy + r1 * ca;
      const z = cz + r1 * sa;
      const f = clamp(aoMin + (aoMax - aoMin) * clamp(y / 1.0, 0, 1), 0.32, 1.05);
      mb.addVertex(xCenter + px1, y, z, nx, nr * ca, nr * sa, i / nSeg, (s + 1) * 0.2, shadeColor(rgba, f));
    }
    for (let i = 0; i < nSeg; i++) {
      mb.addQuad(v0 + i, v0 + i + 1, v1 + i + 1, v1 + i);
    }
  }
}

function addCoilSpring(mb, cx, y0, cz, radius, height, turns, wireR, rgba) {
  const steps = Math.max(10, turns * 5);
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * TAU;
    pts.push([cx + Math.cos(a) * radius, y0 + t * height, cz + Math.sin(a) * radius]);
  }
  mb.addTube(pts, wireR, 4, rgba, { groundY: 0.0, aoStrength: 0.35 });
}

function addLoftedProfileZ(mb, stations, rgba, opts = {}) {
  // stations: array of { z, pts: [[x, y], ...] } forming a closed CCW loop viewed from +Z
  const nS = stations.length;
  const nP = stations[0].pts.length;
  for (let s = 0; s < nS - 1; s++) {
    const st0 = stations[s];
    const st1 = stations[s + 1];
    for (let i = 0; i < nP - 1; i++) {
      const p0 = [st0.pts[i][0], st0.pts[i][1], st0.z];
      const p1 = [st0.pts[i + 1][0], st0.pts[i + 1][1], st0.z];
      const p2 = [st1.pts[i + 1][0], st1.pts[i + 1][1], st1.z];
      const p3 = [st1.pts[i][0], st1.pts[i][1], st1.z];
      addQuadChecked(mb, p0, p1, p2, p3, rgba, opts);
    }
  }
}

function buildRoofCurvePoints(halfW, yEave, yCrown, segs = 10) {
  // Left-to-right (+X to -X) or CCW around perimeter
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0..1
    const u = t * 2 - 1; // -1..+1
    const x = -u * halfW; // +halfW down to -halfW
    const y = yEave + (yCrown - yEave) * Math.pow(Math.max(0, 1 - u * u), 0.72);
    pts.push([x, y]);
  }
  return pts;
}

function addCarBody(opts) {
  const {
    dir, // +1 for front car (+Z), -1 for rear car (-Z)
    mbPaint,
    mbTrim,
    mbSteel,
    mbGlass,
    mbInterior,
    mbHead,
    mbTail,
    mbAmber,
    colCrimson,
    colCream,
    colOchre,
    colDark,
    colCharcoal,
    colSteel,
    colGlass,
    colSeat,
    colFloor,
    colWarmWhite,
    colTailRed,
    colAmber,
  } = opts;

  const zInner = dir * 0.72;
  const zShoulder = dir * 12.68;
  const zNoseBase = dir * 14.08;
  const zTip = dir * 14.48;
  const halfW = 1.31;
  const ySkirt = 0.72;
  const yFloor = 0.88;
  const yBelt = 1.92;
  const yWinTop = 2.94;
  const yEave = 3.24;
  const yCrown = 3.44;

  // Inner helper maps local zLocal (0.72 .. 14.48) to world Z
  const wz = (zL) => dir * zL;
  const addBoxL = (mb, x, y, zL, sx, sy, sz, col, o = {}) => {
    mb.addBox(x, y, wz(zL), sx, sy, sz, col, o);
  };
  const addQuadDir = (mb, p0, p1, p2, p3, col, o = {}) => {
    if (dir > 0) {
      addQuadChecked(mb, p0, p1, p2, p3, col, o);
    } else {
      // Mirror Z flips handedness; reverse winding to keep outward normals
      addQuadChecked(mb, p0, p3, p2, p1, col, o);
    }
  };

  // Floor deck & inner spine bulkhead
  addBoxL(mbTrim, 0, yFloor - 0.08, 6.72, 2.58, 0.16, 12.02, colDark, { groundY: 0.0, aoStrength: 0.45 });
  addBoxL(mbInterior, 0, yFloor + 0.015, 6.72, 2.40, 0.03, 11.96, colFloor, { groundY: 0.6, aoStrength: 0.25 });

  // Inner gangway bulkhead wall (at zL = 0.72) with dark doorway surround
  addBoxL(mbPaint, 0, 2.08, 0.75, 2.60, 2.40, 0.08, shadeColor(colCream, 0.90), { groundY: 0.0, aoStrength: 0.40 });
  addBoxL(mbTrim, 0, 2.04, 0.71, 1.48, 2.18, 0.08, colDark, { groundY: 0.0, aoStrength: 0.45 });

  // Cab rear partition behind operator seat
  addBoxL(mbInterior, 0, 2.04, 12.60, 2.46, 2.26, 0.10, shadeColor(colCream, 0.85), { groundY: 0.6, aoStrength: 0.30 });

  // Door centers along each side
  const doorCenters = [2.85, 7.15, 11.35];
  const doorW = 1.32;
  const sidePanels = [
    [0.72, doorCenters[0] - doorW * 0.5],
    [doorCenters[0] + doorW * 0.5, doorCenters[1] - doorW * 0.5],
    [doorCenters[1] + doorW * 0.5, doorCenters[2] - doorW * 0.5],
    [doorCenters[2] + doorW * 0.5, 12.68],
  ];

  // Lower crimson skirts (notched slightly over front bogie around zL = 8.1..10.7)
  for (const s of [-1, 1]) {
    const xOut = s * halfW;
    // Main crimson lower flank panel between ySkirt and yBelt
    for (const [z0, z1] of sidePanels) {
      const len = z1 - z0;
      const zm = (z0 + z1) * 0.5;
      // Avoid hanging skirt too low right over front bogie zone
      const overBogie = z1 > 8.0 && z0 < 10.65;
      if (!overBogie) {
        addBoxL(mbPaint, s * (halfW - 0.045), (ySkirt + yBelt) * 0.5, zm, 0.09, yBelt - ySkirt, len + 0.01, colCrimson, { groundY: 0.0, aoStrength: 0.36 });
      } else {
        // Split around bogie cutout (ySkirt raised to 0.90 over wheelset)
        const c0 = Math.max(z0, 8.15);
        const c1 = Math.min(z1, 10.55);
        if (c0 > z0 + 0.05) {
          addBoxL(mbPaint, s * (halfW - 0.045), (ySkirt + yBelt) * 0.5, (z0 + c0) * 0.5, 0.09, yBelt - ySkirt, c0 - z0, colCrimson, { groundY: 0.0, aoStrength: 0.36 });
        }
        addBoxL(mbPaint, s * (halfW - 0.045), (0.94 + yBelt) * 0.5, (c0 + c1) * 0.5, 0.09, yBelt - 0.94, c1 - c0 + 0.02, colCrimson, { groundY: 0.0, aoStrength: 0.34 });
        if (z1 > c1 + 0.05) {
          addBoxL(mbPaint, s * (halfW - 0.045), (ySkirt + yBelt) * 0.5, (c1 + z1) * 0.5, 0.09, yBelt - ySkirt, z1 - c1, colCrimson, { groundY: 0.0, aoStrength: 0.36 });
        }
      }
      // Subtle lower dark rubbing strip & warm ochre beltline pinstripe
      addBoxL(mbTrim, s * (halfW + 0.012), 1.02, zm, 0.028, 0.09, len, colDark, { groundY: 0.0, aoStrength: 0.30 });
      addBoxL(mbPaint, s * (halfW + 0.010), 1.84, zm, 0.024, 0.10, len + 0.01, colOchre, { groundY: 0.0, aoStrength: 0.22 });
      addBoxL(mbPaint, s * (halfW + 0.008), 1.94, zm, 0.020, 0.07, len + 0.01, colCream, { groundY: 0.0, aoStrength: 0.20 });

      // Upper cream header band above windows
      addBoxL(mbPaint, s * (halfW - 0.045), (yWinTop + yEave) * 0.5, zm, 0.09, yEave - yWinTop, len + 0.01, colCream, { groundY: 0.6, aoStrength: 0.20 });
      // Rain gutter drip rail
      addBoxL(mbSteel, s * (halfW + 0.024), yEave - 0.02, zm, 0.048, 0.04, len + 0.01, colSteel, { groundY: 0.6, aoStrength: 0.25 });

      // Recessed passenger windows between side panels (split into bays)
      const bayLen = len - 0.16;
      if (bayLen > 0.6) {
        const numBays = Math.max(1, Math.round(bayLen / 1.35));
        const eachW = bayLen / numBays;
        // Side corner piers
        addBoxL(mbPaint, s * (halfW - 0.045), (yBelt + yWinTop) * 0.5, z0 + 0.05, 0.09, yWinTop - yBelt, 0.10, colCream, { groundY: 0.6, aoStrength: 0.22 });
        addBoxL(mbPaint, s * (halfW - 0.045), (yBelt + yWinTop) * 0.5, z1 - 0.05, 0.09, yWinTop - yBelt, 0.10, colCream, { groundY: 0.6, aoStrength: 0.22 });

        for (let b = 0; b < numBays; b++) {
          const bz0 = z0 + 0.08 + b * eachW;
          const bz1 = bz0 + eachW;
          const bzm = (bz0 + bz1) * 0.5;
          // Recessed dark rubber bezel frame
          addBoxL(mbTrim, s * (halfW - 0.055), yBelt + 0.025, bzm, 0.08, 0.05, eachW - 0.02, colDark, { groundY: 0.6, aoStrength: 0.28 });
          addBoxL(mbTrim, s * (halfW - 0.055), yWinTop - 0.025, bzm, 0.08, 0.05, eachW - 0.02, colDark, { groundY: 0.6, aoStrength: 0.28 });
          if (b > 0) {
            addBoxL(mbPaint, s * (halfW - 0.045), (yBelt + yWinTop) * 0.5, bz0, 0.09, yWinTop - yBelt, 0.09, colCream, { groundY: 0.6, aoStrength: 0.22 });
          }
          // Upper sliding hopper vent bar inside window
          addBoxL(mbSteel, s * (halfW - 0.068), yWinTop - 0.26, bzm, 0.03, 0.035, eachW - 0.10, colSteel, { groundY: 0.6, aoStrength: 0.22 });
          // Recessed tinted glass pane
          const gx = s * (halfW - 0.075);
          addBoxL(mbGlass, gx, (yBelt + yWinTop) * 0.5, bzm, 0.022, yWinTop - yBelt - 0.08, eachW - 0.09, colGlass, { groundY: 0.6, aoStrength: 0.15 });
        }
      }
    }

    // 3 Bi-parting sliding passenger doors per side
    for (const dc of doorCenters) {
      // Boarding step threshold recess
      addBoxL(mbSteel, s * (halfW - 0.08), yFloor - 0.04, dc, 0.18, 0.06, doorW + 0.04, colSteel, { groundY: 0.0, aoStrength: 0.30 });
      // Door header & cream surround frame
      addBoxL(mbPaint, s * (halfW - 0.04), (yWinTop + yEave) * 0.5, dc, 0.09, yEave - yWinTop, doorW + 0.04, colCream, { groundY: 0.6, aoStrength: 0.22 });
      addBoxL(mbTrim, s * (halfW - 0.05), yWinTop - 0.02, dc, 0.10, 0.05, doorW + 0.06, colDark, { groundY: 0.6, aoStrength: 0.28 });
      // Left & right sliding door leaves
      for (const leaf of [-1, 1]) {
        const lzm = dc + leaf * (doorW * 0.25);
        const leafW = doorW * 0.48;
        // Lower crimson door panel
        addBoxL(mbPaint, s * (halfW - 0.048), (yFloor + 1.62) * 0.5, lzm, 0.055, 1.62 - yFloor, leafW, shadeColor(colCrimson, 0.94), { groundY: 0.0, aoStrength: 0.32 });
        // Door ochre stripe
        addBoxL(mbPaint, s * (halfW - 0.018), 1.54, lzm, 0.018, 0.08, leafW - 0.02, colOchre, { groundY: 0.0, aoStrength: 0.20 });
        // Upper cream frame stiles around door window
        addBoxL(mbPaint, s * (halfW - 0.048), 2.26, lzm - leafW * 0.39, 0.055, 1.32, leafW * 0.20, colCream, { groundY: 0.6, aoStrength: 0.22 });
        addBoxL(mbPaint, s * (halfW - 0.048), 2.26, lzm + leafW * 0.39, 0.055, 1.32, leafW * 0.20, colCream, { groundY: 0.6, aoStrength: 0.22 });
        addBoxL(mbPaint, s * (halfW - 0.048), 2.86, lzm, 0.055, 0.12, leafW, colCream, { groundY: 0.6, aoStrength: 0.22 });
        // Recessed door window glass
        addBoxL(mbGlass, s * (halfW - 0.068), 2.22, lzm, 0.020, 1.12, leafW * 0.62, colGlass, { groundY: 0.6, aoStrength: 0.14 });
        // Vertical dark rubber meeting seal
        addBoxL(mbTrim, s * (halfW - 0.036), 1.90, dc + leaf * 0.016, 0.04, 2.02, 0.032, colDark, { groundY: 0.0, aoStrength: 0.30 });
      }
      // Interior yellow/amber door grab stanchion
      mbAmber.addCylinder(s * (halfW - 0.24), yFloor, wz(dc), 0.022, 0.022, 2.15, 8, colAmber, { groundY: yFloor, aoStrength: 0.20 });
    }

    // Interior longitudinal passenger bench seats visible through tinted windows
    for (const [z0, z1] of sidePanels) {
      const len = z1 - z0 - 0.25;
      if (len < 0.7) continue;
      const zm = (z0 + z1) * 0.5;
      addBoxL(mbInterior, s * 0.94, 1.34, zm, 0.44, 0.10, len, colSeat, { groundY: yFloor, aoStrength: 0.32 });
      addBoxL(mbInterior, s * 1.14, 1.62, zm, 0.10, 0.50, len, shadeColor(colSeat, 0.90), { groundY: yFloor, aoStrength: 0.30 });
      addBoxL(mbTrim, s * 0.92, 1.11, zm, 0.34, 0.38, len * 0.92, colCharcoal, { groundY: yFloor, aoStrength: 0.42 });
    }
    // Ceiling handrail tubes inside car
    mbSteel.addTube(
      [
        [s * 0.56, 2.74, wz(0.95)],
        [s * 0.56, 2.74, wz(12.35)],
      ],
      0.020,
      6,
      colSteel,
      { groundY: yFloor, aoStrength: 0.22 }
    );
    // Overhead interior warm cream ceiling liner
    addBoxL(mbInterior, 0, yEave - 0.08, 6.70, 2.40, 0.08, 11.96, shadeColor(colCream, 0.88), { groundY: 1.5, aoStrength: 0.20 });

    // Side roof rounded eaves + rain channel ribs
    const xE = s * halfW;
    const xR = s * 1.04;
    addQuadDir(
      mbPaint,
      [xE, yEave, wz(0.72)],
      [xE, yEave, wz(12.68)],
      [xR, yCrown - 0.04, wz(12.68)],
      [xR, yCrown - 0.04, wz(0.72)],
      shadeColor(colCream, 0.96),
      { groundY: 2.0, aoStrength: 0.16 }
    );
    // Upper roof curved camber deck
    void xOut;
  }

  // Full smooth lofted roof shell over main car body (zL = 0.72 .. 12.68)
  const rPts = buildRoofCurvePoints(halfW, yEave, yCrown, 12);
  const roofStations = [
    { z: wz(0.72), pts: rPts },
    { z: wz(12.68), pts: rPts },
  ];
  for (let i = 0; i < rPts.length - 1; i++) {
    const p0 = [rPts[i][0], rPts[i][1], wz(0.72)];
    const p1 = [rPts[i + 1][0], rPts[i + 1][1], wz(0.72)];
    const p2 = [rPts[i + 1][0], rPts[i + 1][1], wz(12.68)];
    const p3 = [rPts[i][0], rPts[i][1], wz(12.68)];
    addQuadDir(mbPaint, p0, p1, p2, p3, shadeColor(colCream, 0.98), { groundY: 2.0, aoStrength: 0.15 });
  }
  // Roof transverse stiffener ribs
  for (let rz = 1.6; rz <= 12.0; rz += 1.6) {
    addBoxL(mbPaint, 0, yCrown + 0.008, rz, 2.06, 0.024, 0.08, shadeColor(colCream, 0.90), { groundY: 2.5, aoStrength: 0.18 });
  }

  // --- Sculpted Beveled Cab Nose (zL = 12.68 .. 14.32) ---
  // Tapered multi-station cab cross-section profile
  const cabTopZ = 13.78;
  const cabBeltZ = 14.18;
  const cabBotZ = 14.12;
  const cabHalfW = 1.30;
  const cabNarrowW = 1.12;
  // Cab side lower crimson cheeks (angled slightly inward toward nose)
  for (const s of [-1, 1]) {
    addQuadDir(
      mbPaint,
      [s * cabHalfW, ySkirt, wz(12.68)],
      [s * cabNarrowW, ySkirt + 0.08, wz(cabBotZ)],
      [s * cabNarrowW, yBelt, wz(cabBeltZ)],
      [s * cabHalfW, yBelt, wz(12.68)],
      colCrimson,
      { groundY: 0.0, aoStrength: 0.34 }
    );
    // Cab side upper cream cheek around operator window
    addQuadDir(
      mbPaint,
      [s * cabHalfW, yBelt, wz(12.68)],
      [s * cabNarrowW, yBelt, wz(cabBeltZ)],
      [s * cabNarrowW, yEave - 0.04, wz(cabTopZ)],
      [s * cabHalfW, yEave, wz(12.68)],
      colCream,
      { groundY: 0.8, aoStrength: 0.22 }
    );
    // Cab recessed side window + frame
    addBoxL(mbGlass, s * (cabHalfW - 0.09), 2.40, 13.34, 0.03, 0.86, 0.88, colGlass, { groundY: 0.8, aoStrength: 0.16, yaw: dir * s * -0.11 });
    // Ochre diagonal cab stripe connecting side beltline to front mask
    addBoxL(mbPaint, s * (cabHalfW - 0.05), 1.84, 13.42, 0.03, 0.11, 1.48, colOchre, { groundY: 0.6, aoStrength: 0.20, yaw: dir * s * -0.12 });
    // Folding tubular rearview mirror brackets + dual mirror housings
    const mx = s * 1.375;
    mbTrim.addTube(
      [
        [s * 1.24, 2.74, wz(13.32)],
        [mx, 2.76, wz(13.68)],
        [mx, 2.50, wz(13.68)],
        [s * 1.24, 2.38, wz(13.34)],
      ],
      0.016,
      6,
      colDark,
      { groundY: 1.5, aoStrength: 0.24 }
    );
    addBoxL(mbTrim, mx, 2.60, 13.70, 0.06, 0.28, 0.13, colDark, { groundY: 1.5, aoStrength: 0.26 });
    addBoxL(mbSteel, mx - s * 0.015, 2.60, 13.62, 0.04, 0.23, 0.02, colSteel, { groundY: 1.5, aoStrength: 0.15 });
  }

  // Front cab lower crimson apron face
  addQuadDir(
    mbPaint,
    [-cabNarrowW, ySkirt + 0.08, wz(cabBotZ)],
    [cabNarrowW, ySkirt + 0.08, wz(cabBotZ)],
    [cabNarrowW, yBelt, wz(cabBeltZ)],
    [-cabNarrowW, yBelt, wz(cabBeltZ)],
    colCrimson,
    { groundY: 0.0, aoStrength: 0.32 }
  );
  // Dark mask & cream brow band above windshield
  addQuadDir(
    mbPaint,
    [-cabNarrowW, 2.94, wz(cabTopZ + 0.11)],
    [cabNarrowW, 2.94, wz(cabTopZ + 0.11)],
    [cabNarrowW, yEave - 0.04, wz(cabTopZ)],
    [-cabNarrowW, yEave - 0.04, wz(cabTopZ)],
    colCream,
    { groundY: 1.2, aoStrength: 0.20 }
  );
  // Cab roof sloping cap meeting curved main roof
  for (let i = 0; i < rPts.length - 1; i++) {
    const f0 = rPts[i][0] / halfW;
    const f1 = rPts[i + 1][0] / halfW;
    addQuadDir(
      mbPaint,
      [rPts[i][0], rPts[i][1], wz(12.68)],
      [rPts[i + 1][0], rPts[i + 1][1], wz(12.68)],
      [f1 * cabNarrowW, yEave - 0.04 + (rPts[i + 1][1] - yEave) * 0.65, wz(cabTopZ)],
      [f0 * cabNarrowW, yEave - 0.04 + (rPts[i][1] - yEave) * 0.65, wz(cabTopZ)],
      shadeColor(colCream, 0.96),
      { groundY: 2.0, aoStrength: 0.15 }
    );
  }

  // Dark surround windshield bezel frame + sloped panoramic cab windshield
  addQuadDir(
    mbTrim,
    [-cabNarrowW, yBelt, wz(cabBeltZ)],
    [cabNarrowW, yBelt, wz(cabBeltZ)],
    [cabNarrowW, 2.96, wz(cabTopZ + 0.10)],
    [-cabNarrowW, 2.96, wz(cabTopZ + 0.10)],
    colDark,
    { groundY: 1.0, aoStrength: 0.28 }
  );
  // Slightly proud flush glass pane inside dark bezel (divided into twin panes w/ mullion)
  for (const s of [-1, 1]) {
    const gx0 = s < 0 ? -cabNarrowW + 0.12 : 0.04;
    const gx1 = s < 0 ? -0.04 : cabNarrowW - 0.12;
    addQuadDir(
      mbGlass,
      [gx0, yBelt + 0.10, wz(cabBeltZ - 0.01)],
      [gx1, yBelt + 0.10, wz(cabBeltZ - 0.01)],
      [gx1, 2.86, wz(cabTopZ + 0.12)],
      [gx0, 2.86, wz(cabTopZ + 0.12)],
      colGlass,
      { groundY: 1.2, aoStrength: 0.12 }
    );
  }
  // Operator dashboard & seat visible faintly through windshield
  addBoxL(mbTrim, 0.0, 1.80, 13.70, 1.82, 0.34, 0.56, colCharcoal, { groundY: 1.0, aoStrength: 0.35 });
  addBoxL(mbInterior, 0.0, 1.56, 13.15, 0.54, 0.62, 0.48, colSeat, { groundY: 0.9, aoStrength: 0.32 });

  // Articulated twin windshield wipers
  for (const wx of [-0.54, 0.42]) {
    mbTrim.addTube(
      [
        [wx, yBelt + 0.12, wz(cabBeltZ + 0.02)],
        [wx + 0.14, 2.38, wz(cabBeltZ - 0.12)],
        [wx + 0.22, 2.74, wz(cabTopZ + 0.16)],
      ],
      0.014,
      5,
      colDark,
      { groundY: 1.5, aoStrength: 0.25 }
    );
  }

  // Amber illuminated destination matrix box ("L1") above windshield
  addBoxL(mbTrim, 0, 3.09, cabTopZ + 0.06, 1.56, 0.26, 0.08, colDark, { groundY: 2.0, aoStrength: 0.25 });
  // Glowing "L1" amber block glyphs + route bar (oriented left-to-right from outside on both ends)
  addBoxL(mbAmber, dir * -0.44, 3.09, cabTopZ + 0.105, 0.055, 0.16, 0.018, colAmber, { aoStrength: 0.0 }); // L stem
  addBoxL(mbAmber, dir * -0.37, 3.03, cabTopZ + 0.105, 0.14, 0.045, 0.018, colAmber, { aoStrength: 0.0 }); // L base
  addBoxL(mbAmber, dir * -0.18, 3.09, cabTopZ + 0.105, 0.055, 0.16, 0.018, colAmber, { aoStrength: 0.0 }); // 1 stem
  addBoxL(mbAmber, dir * 0.22, 3.09, cabTopZ + 0.105, 0.62, 0.08, 0.016, shadeColor(colAmber, 0.85), { aoStrength: 0.0 }); // Destination bar

  // Front accent ochre stripe + warning chevron skirt
  addBoxL(mbPaint, 0, 1.84, cabBeltZ + 0.01, 2.26, 0.10, 0.04, colOchre, { groundY: 0.8, aoStrength: 0.20 });
  addBoxL(mbPaint, 0, 1.93, cabBeltZ + 0.005, 2.26, 0.06, 0.035, colCream, { groundY: 0.8, aoStrength: 0.18 });
  for (let i = -3; i <= 3; i += 2) {
    addBoxL(mbPaint, i * 0.26, 0.94, cabBotZ + 0.04, 0.22, 0.18, 0.03, colOchre, { groundY: 0.0, aoStrength: 0.26 });
  }

  // Dual twin recessed headlamps (front car warm white glowing; rear car crimson tail lamps!)
  for (const s of [-1, 1]) {
    addBoxL(mbTrim, s * 0.78, 1.24, cabBotZ + 0.05, 0.44, 0.22, 0.08, colDark, { groundY: 0.4, aoStrength: 0.30 });
    for (const dx of [-0.10, 0.10]) {
      const lx = s * 0.78 + dx;
      addLatheAxisX(mbSteel, lx, 1.24, wz(cabBotZ + 0.07), [[0.06, -0.02], [0.06, 0.02]], 8, colSteel);
      if (dir > 0) {
        addBoxL(mbHead, lx, 1.24, cabBotZ + 0.095, 0.12, 0.12, 0.024, colWarmWhite, { aoStrength: 0.0 });
      } else {
        addBoxL(mbTail, lx, 1.24, cabBotZ + 0.095, 0.12, 0.12, 0.024, colTailRed, { aoStrength: 0.0 });
      }
    }
    // Lower fog / marker amber lamp
    addBoxL(mbAmber, s * 0.96, 1.04, cabBotZ + 0.06, 0.14, 0.08, 0.03, colAmber, { aoStrength: 0.0 });
    // Upper corner marker lights
    addBoxL(dir > 0 ? mbAmber : mbTail, s * 0.98, 3.09, cabTopZ + 0.07, 0.14, 0.09, 0.03, dir > 0 ? colAmber : colTailRed, { aoStrength: 0.0 });
  }

  // Anti-climber ribbed steel bumper & automatic Scharfenberg coupler
  addBoxL(mbTrim, 0, 0.76, cabBotZ + 0.12, 2.24, 0.22, 0.24, colDark, { groundY: 0.0, aoStrength: 0.40 });
  for (let r = 0; r < 3; r++) {
    addBoxL(mbSteel, 0, 0.71 + r * 0.05, cabBotZ + 0.245, 2.10, 0.022, 0.02, colSteel, { groundY: 0.0, aoStrength: 0.35 });
  }
  // Scharfenberg coupler bar & drum head
  mbTrim.addCylinder(0, 0.62, wz(cabBotZ + 0.18), 0.07, 0.07, 0.14, 10, colCharcoal, { groundY: 0.0, aoStrength: 0.35 });
  addBoxL(mbTrim, 0, 0.68, cabBotZ + 0.24, 0.16, 0.12, 0.34, colCharcoal, { groundY: 0.0, aoStrength: 0.40 });
  addBoxL(mbSteel, 0, 0.68, 14.43, 0.26, 0.18, 0.10, colSteel, { groundY: 0.0, aoStrength: 0.32 });

  // Underbody traction equipment boxes & pneumatic air tank cylinders (between bogies)
  addBoxL(mbTrim, 0, 0.60, 4.45, 2.08, 0.46, 3.60, colCharcoal, { groundY: 0.0, aoStrength: 0.50 });
  // Louvered inverter radiator grille panels
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      addBoxL(mbSteel, s * 1.05, 0.46 + i * 0.055, 4.45, 0.03, 0.025, 1.40, colSteel, { groundY: 0.0, aoStrength: 0.45 });
    }
    // Cylindrical pneumatic air reservoirs
    addLatheAxisX(mbSteel, s * 0.58, 0.50, wz(1.88), [
      [0.0, -0.36], [0.14, -0.32], [0.15, -0.26], [0.15, 0.26], [0.14, 0.32], [0.0, 0.36],
    ], 12, shadeColor(colSteel, 0.78));
    // Battery access box behind cab bogie
    addBoxL(mbTrim, s * 0.72, 0.62, 11.75, 0.80, 0.40, 1.15, colDark, { groundY: 0.0, aoStrength: 0.46 });
  }
  void roofStations;
}

function buildTrenL1() {
  const scene = new GltfSceneBuilder("V07_Tren_Ligero_SITEUR_L1");

  const matPaint = scene.addMaterial("Pintura_SITEUR_L1", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.26,
  });
  const matTrim = scene.addMaterial("Goma_Fuelle_Marco_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.15,
    roughnessFactor: 0.72,
  });
  const matSteel = scene.addMaterial("Acero_Bogies_Pantografo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.28,
  });
  const matCeramic = scene.addMaterial("Aislador_Ceramica_Techo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.22,
  });
  const matGlass = scene.addMaterial("Cristal_Polarizado_L1", {
    baseColorFactor: [1, 1, 1, 0.62],
    metallicFactor: 0.25,
    roughnessFactor: 0.08,
    alphaMode: "BLEND",
  });
  const matInterior = scene.addMaterial("Interior_Cabina_Asientos", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matHeadlamp = scene.addMaterial("Faros_Frontales_Calidos", {
    baseColorFactor: [1, 0.96, 0.86, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.15,
    emissiveFactor: [0.98, 0.90, 0.72],
  });
  const matTailLamp = scene.addMaterial("Luces_Traseras_Rojo", {
    baseColorFactor: [0.95, 0.22, 0.15, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.92, 0.14, 0.08],
  });
  const matAmberLED = scene.addMaterial("Letrero_L1_Ambar", {
    baseColorFactor: [1, 0.82, 0.42, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.20,
    emissiveFactor: [0.98, 0.56, 0.12],
  });

  // Palette from WORK_QUEUE.json (Zero-Blue compliant)
  const colCrimson = hexToLinear(entry.paletteHexes[0]); // #C83226
  const colCream = hexToLinear(entry.paletteHexes[1]);   // #EDE4D6
  const colDark = hexToLinear(entry.paletteHexes[2]);    // #2E2C2A
  const colOchre = hexToLinear(entry.paletteHexes[3]);   // #D8914E
  const colAmber = hexToLinear(entry.paletteHexes[4]);   // #FFB74D
  const colCharcoal = hexToLinear(entry.paletteHexes[5]); // #4F4B47
  const colSteel = hexToLinear("#B6AFA4");
  const colRailDark = hexToLinear("#635B52");
  const colGlass = hexToLinear("#2A2420", 0.62);
  const colCeramic = hexToLinear("#DFD1B8");
  const colSeat = hexToLinear("#B84A32");
  const colFloor = hexToLinear("#6B645C");
  const colWarmWhite = hexToLinear("#FFF4DB");
  const colTailRed = hexToLinear("#DF2E1E");
  const colCopper = hexToLinear("#A87342");

  const partNodes = new Map();

  // 1. Car_Front_Cab_And_Body
  {
    const grp = scene.createMeshGroup("Car_Front_Cab_And_Body");
    addCarBody({
      dir: 1,
      mbPaint: grp.addPrimitive(matPaint, "front_paint"),
      mbTrim: grp.addPrimitive(matTrim, "front_trim"),
      mbSteel: grp.addPrimitive(matSteel, "front_steel"),
      mbGlass: grp.addPrimitive(matGlass, "front_glass"),
      mbInterior: grp.addPrimitive(matInterior, "front_interior"),
      mbHead: grp.addPrimitive(matHeadlamp, "front_head"),
      mbTail: grp.addPrimitive(matTailLamp, "front_tail"),
      mbAmber: grp.addPrimitive(matAmberLED, "front_amber"),
      colCrimson, colCream, colOchre, colDark, colCharcoal, colSteel,
      colGlass, colSeat, colFloor, colWarmWhite, colTailRed, colAmber,
    });
    partNodes.set("Car_Front_Cab_And_Body", scene.addNode({ name: "Car_Front_Cab_And_Body", mesh: grp.index }));
  }

  // 2. Car_Rear_Body_And_Cab
  {
    const grp = scene.createMeshGroup("Car_Rear_Body_And_Cab");
    addCarBody({
      dir: -1,
      mbPaint: grp.addPrimitive(matPaint, "rear_paint"),
      mbTrim: grp.addPrimitive(matTrim, "rear_trim"),
      mbSteel: grp.addPrimitive(matSteel, "rear_steel"),
      mbGlass: grp.addPrimitive(matGlass, "rear_glass"),
      mbInterior: grp.addPrimitive(matInterior, "rear_interior"),
      mbHead: grp.addPrimitive(matHeadlamp, "rear_head"),
      mbTail: grp.addPrimitive(matTailLamp, "rear_tail"),
      mbAmber: grp.addPrimitive(matAmberLED, "rear_amber"),
      colCrimson, colCream, colOchre, colDark, colCharcoal, colSteel,
      colGlass, colSeat, colFloor, colWarmWhite, colTailRed, colAmber,
    });
    partNodes.set("Car_Rear_Body_And_Cab", scene.addNode({ name: "Car_Rear_Body_And_Cab", mesh: grp.index }));
  }

  // 3. Articulated_Gangway_Bellows (9 deeply pleated accordion folds)
  {
    const grp = scene.createMeshGroup("Articulated_Gangway_Bellows");
    const mbRubber = grp.addPrimitive(matTrim, "bellows_rubber");
    const mbMetal = grp.addPrimitive(matSteel, "bellows_frame");

    const buildLoop = (w, yBot, yTop, cornerR) => {
      const pts = [];
      const cornerSegs = 4;
      const hw = w - cornerR;
      const corners = [
        [hw, yTop - cornerR, 0, Math.PI * 0.5],
        [-hw, yTop - cornerR, Math.PI * 0.5, Math.PI],
        [-hw, yBot + cornerR, Math.PI, Math.PI * 1.5],
        [hw, yBot + cornerR, Math.PI * 1.5, Math.PI * 2],
      ];
      for (const [cx, cy, a0, a1] of corners) {
        for (let i = 0; i <= cornerSegs; i++) {
          const a = a0 + ((a1 - a0) * i) / cornerSegs;
          pts.push([cx + Math.cos(a) * cornerR, cy + Math.sin(a) * cornerR]);
        }
      }
      pts.push(pts[0]); // Close loop
      return pts;
    };

    const numPleats = 9;
    const zStart = -0.74;
    const zEnd = 0.74;
    const stations = [];
    for (let p = 0; p <= numPleats * 2; p++) {
      const t = p / (numPleats * 2);
      const z = zStart + (zEnd - zStart) * t;
      const isOuter = p % 2 === 0;
      const w = isOuter ? 1.24 : 1.12;
      const yB = isOuter ? 0.88 : 0.96;
      const yT = isOuter ? 3.30 : 3.20;
      stations.push({ z, pts: buildLoop(w, yB, yT, 0.22) });
    }
    addLoftedProfileZ(mbRubber, stations, colDark, { groundY: 0.4, aoStrength: 0.44 });

    // Center metallic articulation ring band & lower flexible skirt apron
    mbMetal.addBox(0, 2.09, 0, 2.52, 2.46, 0.08, shadeColor(colSteel, 0.72), { groundY: 0.4, aoStrength: 0.35 });
    for (const s of [-1, 1]) {
      mbRubber.addBox(s * 1.26, 0.78, 0, 0.06, 0.24, 1.44, colCharcoal, { groundY: 0.0, aoStrength: 0.45 });
      // Roof jumper cables curving over bellows
      mbRubber.addTube(
        [
          [s * 0.62, 3.36, -0.82],
          [s * 0.66, 3.52, -0.32],
          [s * 0.68, 3.55, 0.0],
          [s * 0.66, 3.52, 0.32],
          [s * 0.62, 3.36, 0.82],
        ],
        0.022,
        6,
        colDark,
        { groundY: 2.0, aoStrength: 0.25 }
      );
    }
    partNodes.set("Articulated_Gangway_Bellows", scene.addNode({ name: "Articulated_Gangway_Bellows", mesh: grp.index }));
  }

  // 4. Bogie_Trucks_And_Wheels (3 bogies, 12 X-lathed flanged steel wheels, flush steel rails)
  {
    const grp = scene.createMeshGroup("Bogie_Trucks_And_Wheels");
    const mbSteel = grp.addPrimitive(matSteel, "bogies_steel");
    const mbFrame = grp.addPrimitive(matTrim, "bogies_frame");
    const mbOchre = grp.addPrimitive(matPaint, "bogies_springs");

    const railGaugeHalf = 0.7175; // 1.435 m standard gauge
    const railTopY = 0.060;
    const rTread = 0.340;
    const rFlange = 0.368;
    const yAxle = railTopY + rTread; // 0.400 m

    // Minimal low flush steel rails (minY = 0.000 m, treads sit squarely on railTopY = 0.060 m)
    for (const s of [-1, 1]) {
      const rx = s * railGaugeHalf;
      // Wide rail foot sitting strictly at Y = 0.000 m
      mbFrame.addBox(rx, 0.009, 0, 0.14, 0.018, 28.60, colRailDark, { groundY: 0.0, aoStrength: 0.45 });
      // Narrow web
      mbFrame.addBox(rx, 0.029, 0, 0.032, 0.026, 28.60, colRailDark, { groundY: 0.0, aoStrength: 0.40 });
      // Shiny steel running rail head top at Y = 0.060 m
      mbSteel.addBox(rx, 0.050, 0, 0.072, 0.020, 28.60, colSteel, { groundY: 0.0, aoStrength: 0.25 });
    }
    // Subtle flush cross tie plates beneath bogies
    for (let tz = -13.5; tz <= 13.5; tz += 1.5) {
      mbFrame.addBox(0, 0.007, tz, 1.96, 0.014, 0.18, shadeColor(colCharcoal, 0.75), { groundY: 0.0, aoStrength: 0.45 });
    }

    // Flanged steel wheel profile (axis X, centered on tread x=0, flange on inner side)
    const buildWheelProfile = (innerSign) => {
      // innerSign = -1 for +X wheel (flange on -X), +1 for -X wheel (flange on +X)
      const f0 = innerSign * 0.032;
      const f1 = innerSign * 0.062;
      const o0 = -innerSign * 0.062;
      const pts = [
        [0.095, o0 * 1.15],
        [0.145, o0 * 0.90],
        [0.275, o0 * 0.60],
        [0.295, o0 * 0.95],
        [rTread, o0],
        [rTread, f0],
        [rFlange, f0 + innerSign * 0.012],
        [rFlange, f1 - innerSign * 0.006],
        [0.315, f1],
        [0.275, f0 * 0.65],
        [0.145, f0 * 0.95],
        [0.095, f1 * 1.05],
        [0.095, o0 * 1.15],
      ];
      return innerSign > 0 ? pts.reverse() : pts;
    };

    const bogieZList = [9.40, 0.0, -9.40];
    for (const bz of bogieZList) {
      const isJacobs = bz === 0.0;
      const wheelBaseHalf = isJacobs ? 1.08 : 1.04;

      for (const azOff of [-wheelBaseHalf, wheelBaseHalf]) {
        const az = bz + azOff;
        // Solid steel axle shaft connecting both wheels
        addLatheAxisX(mbSteel, 0, yAxle, az, [
          [0.088, -0.94],
          [0.088, 0.94],
        ], 10, shadeColor(colSteel, 0.80));

        // Brake discs (two ventilated discs per axle)
        for (const dx of [-0.36, 0.36]) {
          addLatheAxisX(mbSteel, dx, yAxle, az, [
            [0.09, -0.025], [0.23, -0.025], [0.23, 0.025], [0.09, 0.025],
          ], 10, shadeColor(colSteel, 0.68));
          mbFrame.addBox(dx, yAxle + 0.14, az + 0.18, 0.09, 0.14, 0.16, colCharcoal, { groundY: 0.0, aoStrength: 0.42 });
        }

        // Left & right flanged X-lathed steel wheels
        for (const s of [-1, 1]) {
          const wx = s * railGaugeHalf;
          addLatheAxisX(mbSteel, wx, yAxle, az, buildWheelProfile(-s), 16, colSteel, { aoMin: 0.48, aoMax: 1.0 });
          // Outer axlebox journal bearing housing + primary coil springs
          mbFrame.addBox(s * 0.93, yAxle + 0.02, az, 0.18, 0.24, 0.26, colCharcoal, { groundY: 0.0, aoStrength: 0.42 });
          mbSteel.addBox(s * 1.03, yAxle, az, 0.04, 0.15, 0.15, colSteel, { groundY: 0.0, aoStrength: 0.30 });
          // Twin primary suspension coil springs flanking axlebox
          for (const szOff of [-0.20, 0.20]) {
            addCoilSpring(mbOchre, s * 0.93, yAxle + 0.02, az + szOff, 0.068, 0.20, 3, 0.017, shadeColor(colOchre, 0.85));
          }
        }
      }

      // Cast H-frame bogie side beams
      for (const s of [-1, 1]) {
        mbFrame.addBox(s * 0.93, yAxle + 0.20, bz, 0.16, 0.18, wheelBaseHalf * 2 + 0.72, colDark, { groundY: 0.0, aoStrength: 0.46 });
        mbFrame.addBox(s * 0.93, yAxle + 0.06, bz, 0.15, 0.16, 1.12, colDark, { groundY: 0.0, aoStrength: 0.48 });
        // Secondary air-spring rubber bellows + bolster cap
        mbFrame.addCylinder(s * 0.93, yAxle + 0.28, bz, 0.20, 0.18, 0.18, 14, colDark, { groundY: 0.0, aoStrength: 0.40 });
        mbSteel.addCylinder(s * 0.93, yAxle + 0.46, bz, 0.21, 0.21, 0.04, 14, colSteel, { groundY: 0.0, aoStrength: 0.32 });
        // Horizontal hydraulic yaw damper tube
        mbOchre.addTube(
          [
            [s * 1.06, yAxle + 0.20, bz - 0.50],
            [s * 1.06, yAxle + 0.20, bz + 0.50],
          ],
          0.026,
          6,
          colCrimson,
          { groundY: 0.0, aoStrength: 0.35 }
        );
      }

      // Central bolster transom beam & traction motors
      mbFrame.addBox(0, yAxle + 0.24, bz, 1.98, 0.22, 0.52, colCharcoal, { groundY: 0.0, aoStrength: 0.48 });
      if (!isJacobs) {
        addLatheAxisX(mbFrame, 0, yAxle + 0.04, bz - 0.54, [[0.18, -0.44], [0.19, 0.44]], 12, colCharcoal);
        addLatheAxisX(mbFrame, 0, yAxle + 0.04, bz + 0.54, [[0.18, -0.44], [0.19, 0.44]], 12, colCharcoal);
        // End rail-sweeper guard blade on lead/tail end bogies
        const endSign = bz > 0 ? 1 : -1;
        for (const s of [-1, 1]) {
          mbFrame.addBox(s * railGaugeHalf, 0.14, bz + endSign * (wheelBaseHalf + 0.48), 0.16, 0.16, 0.05, colDark, { groundY: 0.0, aoStrength: 0.45 });
        }
      }
    }

    partNodes.set("Bogie_Trucks_And_Wheels", scene.addNode({ name: "Bogie_Trucks_And_Wheels", mesh: grp.index }));
  }

  // 5. Rooftop_Pantograph_And_HVAC
  {
    const grp = scene.createMeshGroup("Rooftop_Pantograph_And_HVAC");
    const mbSteel = grp.addPrimitive(matSteel, "roof_steel");
    const mbCer = grp.addPrimitive(matCeramic, "roof_ceramic");
    const mbDark = grp.addPrimitive(matTrim, "roof_dark");
    const mbPaint = grp.addPrimitive(matPaint, "roof_paint");
    const mbCopper = grp.addPrimitive(matSteel, "roof_copper");

    const roofY = 3.42;

    // --- Classic Diamond Pantograph mounted over front car (z = +5.45) ---
    const pz = 5.45;
    // 4 multi-shed ribbed ceramic insulators
    for (const sx of [-0.56, 0.56]) {
      for (const sz of [-0.46, 0.46]) {
        mbCer.addLathe(sx, roofY - 0.06, pz + sz, [
          [0.10, 0.00], [0.10, 0.04],
          [0.065, 0.06], [0.105, 0.09],
          [0.065, 0.12], [0.105, 0.15],
          [0.065, 0.18], [0.100, 0.21],
          [0.070, 0.24],
        ], 14, colCeramic, { groundY: roofY, aoStrength: 0.22 });
      }
    }
    const pBaseY = roofY + 0.18;
    // Steel welded base frame
    mbSteel.addBox(0, pBaseY, pz, 1.18, 0.045, 0.98, colCharcoal, { groundY: roofY, aoStrength: 0.25 });
    for (const sz of [-0.26, 0.26]) {
      mbSteel.addBox(0, pBaseY + 0.04, pz + sz, 1.06, 0.05, 0.06, colSteel, { groundY: roofY, aoStrength: 0.22 });
    }
    // Lower diamond pivot axle & twin tension coil springs
    addLatheAxisX(mbSteel, 0, pBaseY + 0.06, pz - 0.18, [[0.032, -0.52], [0.032, 0.52]], 10, colSteel);
    addLatheAxisX(mbSteel, 0, pBaseY + 0.06, pz + 0.18, [[0.032, -0.52], [0.032, 0.52]], 10, colSteel);
    mbSteel.addCylinder(-0.22, pBaseY + 0.04, pz, 0.04, 0.04, 0.04, 8, colSteel, { groundY: roofY, aoStrength: 0.22 });
    mbSteel.addCylinder(0.22, pBaseY + 0.04, pz, 0.04, 0.04, 0.04, 8, colSteel, { groundY: roofY, aoStrength: 0.22 });

    // Diamond lower arms (x = +-0.46) rising outward to crisp knee elbow & converging collector head
    const yKnee = pBaseY + 0.22;
    const yHead = 4.02; // Raised classic SITEUR L1 operational diamond height (~4.05 m peak)
    for (const s of [-1, 1]) {
      for (const zDir of [-1, 1]) {
        // Lower diamond leg
        mbSteel.addTube(
          [
            [s * 0.46, pBaseY + 0.06, pz + zDir * 0.18],
            [s * 0.48, yKnee, pz + zDir * 0.84],
          ],
          0.022,
          7,
          colCrimson,
          { groundY: roofY, aoStrength: 0.20 }
        );
        // Upper converging diamond leg
        mbSteel.addTube(
          [
            [s * 0.48, yKnee, pz + zDir * 0.84],
            [s * 0.42, yHead - 0.03, pz + zDir * 0.14],
          ],
          0.018,
          7,
          colCrimson,
          { groundY: roofY, aoStrength: 0.18 }
        );
      }
      // Elbow pivot knuckle
      mbSteel.addSphere(s * 0.48, yKnee, pz - 0.84, 0.038, 0.038, 0.038, 6, 8, colSteel, { aoStrength: 0.20 });
      mbSteel.addSphere(s * 0.48, yKnee, pz + 0.84, 0.038, 0.038, 0.038, 6, 8, colSteel, { aoStrength: 0.20 });
    }
    // Cross-braces connecting left & right knees
    for (const zDir of [-1, 1]) {
      mbSteel.addTube(
        [
          [-0.48, yKnee, pz + zDir * 0.84],
          [0.48, yKnee, pz + zDir * 0.84],
        ],
        0.016,
        6,
        colSteel,
        { aoStrength: 0.20 }
      );
    }
    // Collector pan head frame + dual carbon contact strips + upturned horn tips
    for (const zOff of [-0.14, 0.14]) {
      mbDark.addBox(0, yHead, pz + zOff, 1.38, 0.035, 0.075, colDark, { aoStrength: 0.18 });
      mbCopper.addBox(0, yHead + 0.025, pz + zOff, 1.24, 0.016, 0.050, colCopper, { aoStrength: 0.15 });
      for (const s of [-1, 1]) {
        mbSteel.addTube(
          [
            [s * 0.69, yHead, pz + zOff],
            [s * 0.86, yHead - 0.05, pz + zOff],
            [s * 0.94, yHead - 0.14, pz + zOff],
          ],
          0.014,
          6,
          colSteel,
          { aoStrength: 0.18 }
        );
      }
    }
    // Pan head bridge bars
    for (const s of [-1, 1]) {
      mbSteel.addBox(s * 0.42, yHead - 0.03, pz, 0.05, 0.03, 0.34, colSteel, { aoStrength: 0.18 });
    }

    // --- 4 Streamlined Rooftop HVAC Pods w/ Recessed Cooling Fan Grilles ---
    const hvacZList = [2.45, 9.85, -2.45, -9.85];
    for (const hz of hvacZList) {
      // Main beveled aerodynamic fairing shell
      mbPaint.addBox(0, roofY + 0.10, hz, 1.88, 0.22, 2.38, shadeColor(colCream, 0.94), { groundY: roofY, aoStrength: 0.22 });
      // Tapered end fairings
      for (const zs of [-1, 1]) {
        mbPaint.addBox(0, roofY + 0.06, hz + zs * 1.28, 1.72, 0.14, 0.28, shadeColor(colCream, 0.90), { groundY: roofY, aoStrength: 0.24 });
      }
      // Subtle crimson side accent trim strip on HVAC cowling
      for (const sx of [-1, 1]) {
        mbPaint.addBox(sx * 0.95, roofY + 0.09, hz, 0.025, 0.06, 2.15, colCrimson, { groundY: roofY, aoStrength: 0.18 });
      }
      // Dual recessed circular cooling fans on top
      for (const fz of [-0.54, 0.54]) {
        mbDark.addRing(0, roofY + 0.20, hz + fz, 0.30, 0.36, 0.045, 20, colDark, { groundY: roofY, aoStrength: 0.22 });
        mbDark.addCylinder(0, roofY + 0.19, hz + fz, 0.30, 0.30, 0.02, 16, colCharcoal, { groundY: roofY, aoStrength: 0.30 });
        for (let b = 0; b < 5; b++) {
          const a = (TAU * b) / 5;
          mbSteel.addBox(Math.cos(a) * 0.14, roofY + 0.22, hz + fz + Math.sin(a) * 0.14, 0.24, 0.015, 0.06, colSteel, { yaw: -a, aoStrength: 0.22 });
        }
        mbSteel.addCylinder(0, roofY + 0.21, hz + fz, 0.06, 0.05, 0.04, 10, colSteel, { aoStrength: 0.20 });
      }
    }

    // Dynamic brake resistor grid bank on rear car roof (z = -6.10)
    mbDark.addBox(0, roofY + 0.11, -6.10, 1.56, 0.24, 2.85, colCharcoal, { groundY: roofY, aoStrength: 0.26 });
    for (let i = -5; i <= 5; i++) {
      mbSteel.addBox(0, roofY + 0.24, -6.10 + i * 0.22, 1.44, 0.02, 0.06, shadeColor(colSteel, 0.78), { aoStrength: 0.20 });
    }

    // High-voltage roof bus pipe on small ceramic standoffs connecting pantograph to rear resistor bank
    for (const bz of [4.2, 2.8, 1.2, -1.2, -3.6, -5.0]) {
      mbCer.addCylinder(0.84, roofY - 0.02, bz, 0.036, 0.028, 0.14, 8, colCeramic, { aoStrength: 0.20 });
    }
    mbCopper.addTube(
      [
        [0.56, pBaseY + 0.04, pz - 0.46],
        [0.84, roofY + 0.12, 4.2],
        [0.84, roofY + 0.12, 1.2],
        [0.84, roofY + 0.12, -1.2],
        [0.84, roofY + 0.12, -5.0],
        [0.45, roofY + 0.16, -5.8],
      ],
      0.018,
      6,
      colCopper,
      { aoStrength: 0.18 }
    );

    // Dual brass air horns + comm whip antenna near each cab brow
    for (const dir of [-1, 1]) {
      mbCopper.addCylinder(0.45, roofY - 0.02, dir * 12.15, 0.04, 0.04, 0.10, 8, colOchre, { aoStrength: 0.20 });
      mbCopper.addTube(
        [
          [0.45, roofY + 0.08, dir * 12.15],
          [0.45, roofY + 0.08, dir * 12.50],
        ],
        0.048,
        8,
        colOchre,
        { aoStrength: 0.18 }
      );
      mbDark.addCylinder(-0.55, roofY - 0.02, dir * 12.0, 0.025, 0.010, 0.34, 6, colDark, { aoStrength: 0.18 });
    }

    partNodes.set("Rooftop_Pantograph_And_HVAC", scene.addNode({ name: "Rooftop_Pantograph_And_HVAC", mesh: grp.index }));
  }

  // Root node ordering strictly follows entry.requiredParts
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
    builderScript: "build_V07.mjs",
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

buildTrenL1();
