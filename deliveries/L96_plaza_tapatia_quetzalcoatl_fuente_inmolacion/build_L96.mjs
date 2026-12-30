#!/usr/bin/env node
/**
 * Wave-6 Landmark Shard Builder: L96
 * Plaza Tapatia Quetzalcoatl Fuente Inmolacion (Centro Historico, Guadalajara)
 * Project: DogsAreCoolerThanHumans/gdl-3d-city-workers (MIT License)
 * Zero dependencies: pure Node ESM using ../../scripts/gltf_builder.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GltfSceneBuilder,
  clamp,
  hexToLinear,
  shadeColor,
} from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const QUEUE_PATH = path.resolve(__dirname, "../../WORK_QUEUE.json");
const SHARD_ID = "L96";
const BUILDER_NAME = "build_L96.mjs";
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

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  if (!Number.isFinite(l) || l < 1e-9) return [0, 1, 0];
  return [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [
    ay * bz - az * by,
    az * bx - ax * bz,
    ax * by - ay * bx,
  ];
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let count = 0;
  let current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
  return {
    get(neededVerts = 512) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, `${baseName}_${count++}`);
      }
      return current;
    },
  };
}

/**
 * Swept variable-radius tube along a 3D curve for organic sculpted flames,
 * feathered-serpent ribs, and wrought-iron scrolls.
 */
function addTaperedTube(pool, points, radii, segs, rgba, opts = {}) {
  if (!points || points.length < 2) return;
  const nSeg = Math.max(4, segs);
  const needed = points.length * (nSeg + 1) + 2;
  const mb = pool.get(needed);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.34;
  const extra = opts.extraAO ?? 1.0;

  let prevSide = null;
  const rings = [];
  for (let k = 0; k < points.length; k++) {
    const p = points[k];
    const prev = points[Math.max(0, k - 1)];
    const next = points[Math.min(points.length - 1, k + 1)];
    const t = norm3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]);

    let side;
    if (!prevSide) {
      const upRef = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      side = norm3(...cross3(t[0], t[1], t[2], upRef[0], upRef[1], upRef[2]));
    } else {
      // Parallel transport frame to prevent twist pinching
      const dot = prevSide[0] * t[0] + prevSide[1] * t[1] + prevSide[2] * t[2];
      const proj = [
        prevSide[0] - t[0] * dot,
        prevSide[1] - t[1] * dot,
        prevSide[2] - t[2] * dot,
      ];
      if (Math.hypot(...proj) < 1e-5) {
        const upRef = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        side = norm3(...cross3(t[0], t[1], t[2], upRef[0], upRef[1], upRef[2]));
      } else {
        side = norm3(...proj);
      }
    }
    prevSide = side;
    const binorm = norm3(...cross3(side[0], side[1], side[2], t[0], t[1], t[2]));
    const r = Math.max(0.015, Array.isArray(radii) ? radii[k] : radii);
    const scaleX = opts.aspectX ?? 1.0;
    const scaleY = opts.aspectY ?? 1.0;
    const col = typeof rgba === "function" ? rgba(k / (points.length - 1), p) : rgba;

    const start = mb.vertexCount;
    rings.push(start);
    for (let i = 0; i <= nSeg; i++) {
      const a = (TAU * i) / nSeg;
      const ca = Math.cos(a) * scaleX;
      const sa = Math.sin(a) * scaleY;
      const nx = side[0] * ca + binorm[0] * sa;
      const ny = side[1] * ca + binorm[1] * sa;
      const nz = side[2] * ca + binorm[2] * sa;
      const [unx, uny, unz] = norm3(nx, ny, nz);
      const x = p[0] + nx * r;
      const y = p[1] + ny * r;
      const z = p[2] + nz * r;
      const h = Math.max(0, y - groundY);
      const f = clamp(((1 - aoStr) + aoStr * (1 - Math.exp(-h / 3.8))) * (uny < -0.25 ? 0.68 : uny > 0.55 ? 1.04 : 0.95) * extra, 0.28, 1.06);
      mb.addVertex(x, y, z, unx, uny, unz, i / nSeg, k * 0.22, shadeColor(col, f));
    }
  }

  for (let k = 0; k < rings.length - 1; k++) {
    const a0 = rings[k];
    const b0 = rings[k + 1];
    for (let i = 0; i < nSeg; i++) {
      mb.addQuad(a0 + i, b0 + i, b0 + i + 1, a0 + i + 1);
    }
  }

  // Clean tip caps (avoiding degenerate triangles)
  if (opts.capEnds !== false) {
    const pStart = points[0];
    const pEnd = points[points.length - 1];
    const tEnd = norm3(pEnd[0] - points[points.length - 2][0], pEnd[1] - points[points.length - 2][1], pEnd[2] - points[points.length - 2][2]);
    const cEnd = mb.addVertex(pEnd[0], pEnd[1], pEnd[2], tEnd[0], tEnd[1], tEnd[2], 0.5, 1.0, typeof rgba === "function" ? rgba(1, pEnd) : rgba);
    const lastRing = rings[rings.length - 1];
    for (let i = 0; i < nSeg; i++) {
      mb.addTriangle(cEnd, lastRing + i + 1, lastRing + i);
    }
    const tStart = norm3(pStart[0] - points[1][0], pStart[1] - points[1][1], pStart[2] - points[1][2]);
    const cStart = mb.addVertex(pStart[0], pStart[1], pStart[2], tStart[0], tStart[1], tStart[2], 0.5, 0.0, typeof rgba === "function" ? rgba(0, pStart) : rgba);
    const firstRing = rings[0];
    for (let i = 0; i < nSeg; i++) {
      mb.addTriangle(cStart, firstRing + i, firstRing + i + 1);
    }
  }
}

/**
 * Adds a sculpted Quetzalcoatl feathered flame blade / ribbon ascending around center (cx, y0, cz).
 */
function addFlameBlade(pool, cx, y0, cz, baseAngle, height, startR, peakR, twistRad, baseW, baseCol, tipCol, steps = 26) {
  const pts = [];
  const rads = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = baseAngle + twistRad * Math.pow(t, 1.15);
    const radialWave = Math.sin(t * Math.PI * 1.15) * peakR + Math.cos(t * Math.PI * 2.0) * 0.25 * (1 - t);
    const r = Math.max(0.18, startR * (1 - t * 0.72) + radialWave * Math.sin(t * Math.PI));
    const y = y0 + height * Math.pow(t, 0.96);
    pts.push([cx + Math.cos(angle) * r, y, cz + Math.sin(angle) * r]);
    // Taper to crisp spear/plume tip
    rads.push(baseW * (0.28 + 0.72 * Math.sin(Math.pow(1 - t, 0.72) * Math.PI * 0.5)) * (1 - 0.82 * Math.pow(t, 2.2)));
  }
  const colorFn = (t) => [
    baseCol[0] + (tipCol[0] - baseCol[0]) * t,
    baseCol[1] + (tipCol[1] - baseCol[1]) * t,
    baseCol[2] + (tipCol[2] - baseCol[2]) * t,
    1.0,
  ];
  addTaperedTube(pool, pts, rads, 10, colorFn, { aspectX: 1.55, aspectY: 0.52, groundY: y0, aoStrength: 0.28 });

  // Sculpted dorsal feather crests along outer spine
  for (let i = 4; i < steps - 2; i += 3) {
    const p = pts[i];
    const t = i / steps;
    const outAng = baseAngle + twistRad * Math.pow(t, 1.15);
    const dx = Math.cos(outAng);
    const dz = Math.sin(outAng);
    const finLen = (0.65 - 0.42 * t) * (0.9 + 0.25 * Math.sin(i * 1.7));
    const fPts = [
      [p[0], p[1] - 0.08, p[2]],
      [p[0] + dx * finLen * 0.55, p[1] + 0.16, p[2] + dz * finLen * 0.55],
      [p[0] + dx * finLen, p[1] + 0.42, p[2] + dz * finLen],
    ];
    addTaperedTube(pool, fPts, [0.16 * (1 - t * 0.5), 0.11 * (1 - t * 0.5), 0.035], 6, colorFn(clamp(t + 0.15, 0, 1)), {
      aspectX: 0.65,
      aspectY: 1.35,
      groundY: y0,
      aoStrength: 0.24,
    });
  }
}

/**
 * Adds a sculpted serpent head spout around the basin rim arching toward the center.
 */
function addSerpentSpout(pool, cx, y0, cz, angle, rimR, bronzeCol, verdigrisCol) {
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const tx = -sa;
  const tz = ca;

  const basePts = [
    [cx + ca * (rimR + 0.35), y0 + 0.12, cz + sa * (rimR + 0.35)],
    [cx + ca * (rimR + 0.05), y0 + 0.68, cz + sa * (rimR + 0.05)],
    [cx + ca * (rimR - 0.32), y0 + 1.18, cz + sa * (rimR - 0.32)],
    [cx + ca * (rimR - 0.82), y0 + 1.34, cz + sa * (rimR - 0.82)],
    [cx + ca * (rimR - 1.16), y0 + 1.24, cz + sa * (rimR - 1.16)],
  ];
  addTaperedTube(pool, basePts, [0.34, 0.28, 0.25, 0.27, 0.18], 10, bronzeCol, { aspectX: 1.1, aspectY: 0.92, groundY: y0 });

  // Lower jaw & crest plumes
  const jawPts = [
    [cx + ca * (rimR - 0.72), y0 + 1.18, cz + sa * (rimR - 0.72)],
    [cx + ca * (rimR - 1.12), y0 + 1.05, cz + sa * (rimR - 1.12)],
  ];
  addTaperedTube(pool, jawPts, [0.18, 0.12], 8, shadeColor(bronzeCol, 0.86), { groundY: y0 });

  for (const side of [-1, 1]) {
    const crestPts = [
      [cx + ca * (rimR - 0.38) + tx * side * 0.18, y0 + 1.36, cz + sa * (rimR - 0.38) + tz * side * 0.18],
      [cx + ca * (rimR - 0.04) + tx * side * 0.32, y0 + 1.62, cz + sa * (rimR - 0.04) + tz * side * 0.32],
      [cx + ca * (rimR + 0.26) + tx * side * 0.28, y0 + 1.56, cz + sa * (rimR + 0.26) + tz * side * 0.28],
    ];
    addTaperedTube(pool, crestPts, [0.10, 0.08, 0.03], 6, verdigrisCol, { groundY: y0 });
  }
}

function buildL96() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L96_Plaza_Tapatia_Quetzalcoatl_Fuente_Inmolacion");

  // Palette from WORK_QUEUE.json — strictly Warm / Zero-Blue OLED
  const C_CANTERA = hexToLinear("#DFC5A2");
  const C_OCHRE = hexToLinear("#C9A173");
  const C_TERRACOTTA = hexToLinear("#8E4B32");
  const C_BASALT = hexToLinear("#3A3632");
  const C_VERDIGRIS = hexToLinear("#2D6A4F");
  const C_AMBER = hexToLinear("#FFB74D");
  const C_BRONZE = hexToLinear("#8C6239");
  const C_WARM_GLASS = hexToLinear("#5C4B38");
  const C_FOLIAGE = hexToLinear("#2F6A47");
  const C_TRUNK = hexToLinear("#4A3425");
  const C_TACTILE = hexToLinear("#D89B2B");
  const C_SIDEWALK = hexToLinear("#C7B59B");
  const C_POOL_WATER = hexToLinear("#2A3B33");
  const C_INTERIOR_WALL = hexToLinear("#D8BE9A");
  const C_COPPER_GOLD = hexToLinear("#B87A40");

  // PBR Materials
  const matCantera = scene.addMaterial("Cantera_Tapatia", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.78,
  });
  const matOchre = scene.addMaterial("Cantera_Ocre_Talla", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.72,
  });
  const matTerracotta = scene.addMaterial("Terracota_Azotea", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.82,
  });
  const matBasalt = scene.addMaterial("Basalto_Y_Hierro_Forjado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.42,
    roughnessFactor: 0.56,
  });
  const matBronze = scene.addMaterial("Bronce_Quetzalcoatl", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matVerdigris = scene.addMaterial("Patina_Verde_Cobre", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.36,
    roughnessFactor: 0.52,
  });
  const matGlass = scene.addMaterial("Cristal_Bronce_Recessed", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.16,
  });
  const matAmberEmissive = scene.addMaterial("Luz_Ambar_Cálida", {
    baseColorFactor: [1, 0.82, 0.48, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.25,
    emissiveFactor: [0.95, 0.58, 0.16],
  });
  const matFoliage = scene.addMaterial("Follaje_Laurel_Tapatio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.84,
  });
  const matPoolWater = scene.addMaterial("Espejo_Agua_Obsidiana", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.12,
  });

  // Coordinate layout constants (total footprint: 48m X [-24..24] x 36m Z [-18..18], Y 0..18m)
  const PLAZA_W = 48.0;
  const PLAZA_D = 36.0;
  const CURB_H = 0.16;

  // Fountain centerpiece on the open +Z esplanade forecourt
  const FNT_X = 0.0;
  const FNT_Z = 7.4;
  const FNT_BASIN_R = 4.55;
  const FNT_RIM_Y = 0.88;

  // Pavilion aligned along the rear half facing +Z ("Plaza Tapatia")
  const PAV_W = 36.0;       // x = -18..+18
  const PAV_Z_FRONT = -3.6; // main +Z facade
  const PAV_Z_BACK = -15.6; // -Z rear facade
  const PAV_D = PAV_Z_FRONT - PAV_Z_BACK; // 12.0m
  const PAV_Z_MID = (PAV_Z_FRONT + PAV_Z_BACK) * 0.5; // -9.6
  const PAV_BASE_Y = CURB_H; // 0.16
  const PAV_WALL_H = 10.0;   // main cornice at Y = 10.16
  const PAV_PARAPET_TOP = 11.45;

  // Hollow walkable entrance_main portal centered on +Z facade at (0, CURB_H, PAV_Z_FRONT)
  const ENT_W = 4.4;
  const ENT_H = 4.4;
  const ENT_DEPTH = 5.8; // hollow vestibule from z=-3.6 back to z=-9.4

  // Create one mesh group per required non-root part + entrance_main
  const grpPlaza = scene.createMeshGroup("Plaza_Plinth_And_Steps");
  const grpPrimary = scene.createMeshGroup("Primary_Architectural_Volume");
  const grpFacade = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
  const grpGlazing = scene.createMeshGroup("Recessed_Glazing_And_Frames");
  const grpCornice = scene.createMeshGroup("Cornice_And_Parapet_Trim");
  const grpRoof = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
  const grpProps = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
  const grpEntrance = scene.createMeshGroup("entrance_main");

  // =========================================================================
  // 1. PLAZA_PLINTH_AND_STEPS (minY = 0.0000, raised 0.16m curbs, fountain basin)
  // =========================================================================
  {
    const pCantera = createPrimPool(grpPlaza, matCantera, "plaza_cantera");
    const pBasalt = createPrimPool(grpPlaza, matBasalt, "plaza_basalt");
    const pOchre = createPrimPool(grpPlaza, matOchre, "plaza_ochre");
    const pWater = createPrimPool(grpPlaza, matPoolWater, "plaza_water");
    const pAmber = createPrimPool(grpPlaza, matAmberEmissive, "plaza_amber");
    const pBronze = createPrimPool(grpPlaza, matBronze, "plaza_bronze");
    const pVerdigris = createPrimPool(grpPlaza, matVerdigris, "plaza_verdigris");

    // Base street/subgrade slab resting cleanly at Y = 0.0000
    pBasalt.get(48).addBox(0, 0.04, 0, PLAZA_W, 0.08, PLAZA_D, shadeColor(C_BASALT, 0.92), { uvScale: 0.25 });

    // Continuous raised 0.16m banqueta / plaza deck slab (leaving slight curb border inset)
    pCantera.get(48).addBox(0, CURB_H * 0.5, 0, PLAZA_W - 0.36, CURB_H, PLAZA_D - 0.36, C_SIDEWALK, { uvScale: 0.35 });

    // Beveled perimeter curb stones (0.16m tall) around all four sides
    const curbSegX = 24;
    const stepX = PLAZA_W / curbSegX;
    for (let i = 0; i < curbSegX; i++) {
      const x = -PLAZA_W * 0.5 + (i + 0.5) * stepX;
      // Skip small driveway apron zones at extreme east/west +Z ends
      const isRamp = Math.abs(x) > 19.5 && Math.abs(x) < 22.5;
      const h = isRamp ? 0.07 : CURB_H;
      const cCol = i % 2 === 0 ? shadeColor(C_CANTERA, 0.93) : shadeColor(C_OCHRE, 0.96);
      pOchre.get(24).addBox(x, h * 0.5, PLAZA_D * 0.5 - 0.18, stepX - 0.03, h, 0.36, cCol, { uvScale: 0.5 });
      pOchre.get(24).addBox(x, CURB_H * 0.5, -PLAZA_D * 0.5 + 0.18, stepX - 0.03, CURB_H, 0.36, cCol, { uvScale: 0.5 });
    }
    const curbSegZ = 18;
    const stepZ = PLAZA_D / curbSegZ;
    for (let i = 0; i < curbSegZ; i++) {
      const z = -PLAZA_D * 0.5 + (i + 0.5) * stepZ;
      const cCol = i % 2 === 0 ? shadeColor(C_CANTERA, 0.93) : shadeColor(C_OCHRE, 0.96);
      pOchre.get(24).addBox(-PLAZA_W * 0.5 + 0.18, CURB_H * 0.5, z, 0.36, CURB_H, stepZ - 0.03, cCol, { uvScale: 0.5 });
      pOchre.get(24).addBox(PLAZA_W * 0.5 - 0.18, CURB_H * 0.5, z, 0.36, CURB_H, stepZ - 0.03, cCol, { uvScale: 0.5 });
    }

    // Yellow/ochre tactile wheelchair corner ramps on +Z street edge
    for (const sx of [-1, 1]) {
      const rx = sx * 21.0;
      pOchre.get(24).addBox(rx, 0.08, PLAZA_D * 0.5 - 0.8, 2.8, 0.04, 1.0, C_TACTILE, { uvScale: 1.0 });
      for (let d = 0; d < 6; d++) {
        pOchre.get(24).addBox(rx - 1.1 + d * 0.44, 0.11, PLAZA_D * 0.5 - 0.8, 0.16, 0.03, 0.88, shadeColor(C_TACTILE, 0.88));
      }
    }

    // Geometric Tapatio flagstone paver bands across the esplanade (slight raised relief 0.016m)
    const paverZRows = [-2.2, 0.4, 3.0, 5.6, 8.2, 10.8, 13.4, 15.8];
    for (let rz = 0; rz < paverZRows.length; rz++) {
      const pz = paverZRows[rz];
      for (let ix = -11; ix <= 11; ix++) {
        const px = ix * 2.0;
        if (Math.hypot(px - FNT_X, pz - FNT_Z) < FNT_BASIN_R + 1.45) continue;
        const tileCol = (Math.abs(ix + rz) % 2 === 0) ? shadeColor(C_CANTERA, 0.96) : shadeColor(C_OCHRE, 0.90);
        pCantera.get(24).addBox(px, CURB_H + 0.009, pz, 1.88, 0.018, 1.88, tileCol, { uvScale: 0.4 });
      }
    }

    // Subtle basalt geometric runner leading from south plaza edge toward entrance_main
    for (const sx of [-1, 1]) {
      pBasalt.get(24).addBox(sx * 2.55, CURB_H + 0.012, -1.2, 0.36, 0.024, 4.6, C_BASALT);
      pBasalt.get(24).addBox(sx * 6.8, CURB_H + 0.012, 7.4, 0.34, 0.024, 17.5, shadeColor(C_BASALT, 1.05));
    }

    // Monumental 3-step octagonal/circular terrace around Fuente de la Inmolación
    const stepRadii = [FNT_BASIN_R + 1.75, FNT_BASIN_R + 1.22, FNT_BASIN_R + 0.68];
    for (let s = 0; s < stepRadii.length; s++) {
      const rOuter = stepRadii[s];
      const yStep = CURB_H + s * 0.14;
      const col = s % 2 === 0 ? C_CANTERA : shadeColor(C_OCHRE, 0.95);
      pCantera.get(256).addCylinder(FNT_X, yStep, FNT_Z, rOuter, rOuter - 0.03, 0.14, 36, col, { rings: 1 });
    }

    // Sculpted fountain basin rim (stepped lathe profile)
    const rimProfile = [
      [FNT_BASIN_R - 0.42, 0.0],
      [FNT_BASIN_R + 0.42, 0.0],
      [FNT_BASIN_R + 0.48, 0.24],
      [FNT_BASIN_R + 0.32, 0.42],
      [FNT_BASIN_R + 0.46, 0.56],
      [FNT_BASIN_R + 0.12, 0.66],
      [FNT_BASIN_R - 0.32, 0.66],
      [FNT_BASIN_R - 0.38, 0.48],
      [FNT_BASIN_R - 0.42, 0.0],
    ];
    pBasalt.get(1600).addLathe(FNT_X, CURB_H + 0.28, FNT_Z, rimProfile, 40, C_BASALT, { aoStrength: 0.32 });

    // Inner obsidian/emerald mirror water disk (zero blue!)
    pWater.get(180).addCylinder(FNT_X, FNT_RIM_Y - 0.08, FNT_Z, FNT_BASIN_R - 0.34, FNT_BASIN_R - 0.34, 0.06, 40, C_POOL_WATER);

    // Subtle concentric bronze overflow ring + submerged warm amber uplight ring
    pBronze.get(520).addRing(FNT_X, FNT_RIM_Y - 0.02, FNT_Z, 2.38, 2.54, 0.12, 36, C_BRONZE);
    pAmber.get(520).addRing(FNT_X, FNT_RIM_Y - 0.04, FNT_Z, 2.58, 2.74, 0.06, 36, C_AMBER);
    pAmber.get(520).addRing(FNT_X, FNT_RIM_Y - 0.04, FNT_Z, FNT_BASIN_R - 0.62, FNT_BASIN_R - 0.48, 0.05, 40, C_AMBER);

    // Central carved sacrificial pedestal for Quetzalcoatl flame sculpture
    const pedProfile = [
      [2.18, 0.0],
      [2.18, 0.38],
      [1.82, 0.56],
      [1.76, 1.15],
      [1.96, 1.38],
      [1.68, 1.56],
      [1.28, 2.02],
      [1.46, 2.28],
      [0.98, 2.65],
      [0.0, 2.65],
    ];
    pOchre.get(1600).addLathe(FNT_X, FNT_RIM_Y - 0.06, FNT_Z, pedProfile, 24, shadeColor(C_BASALT, 1.18), { aoStrength: 0.3 });

    // Bronze sculptural solar ring medallion around the pedestal base
    pBronze.get(500).addRing(FNT_X, FNT_RIM_Y + 0.92, FNT_Z, 1.72, 1.98, 0.24, 24, C_COPPER_GOLD);

    // 4 sculpted crouching feathered-serpent head spouts around the basin rim + parabolic warm-glint water arcs
    for (let i = 0; i < 4; i++) {
      const ang = (TAU * i) / 4 + Math.PI * 0.25;
      addSerpentSpout(pBronze, FNT_X, FNT_RIM_Y - 0.04, FNT_Z, ang, FNT_BASIN_R - 0.08, C_BRONZE, C_VERDIGRIS);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const arcPts = [];
      const arcRads = [];
      for (let s = 0; s <= 14; s++) {
        const t = s / 14;
        const r = (FNT_BASIN_R - 1.24) * (1 - t * 0.56);
        const y = FNT_RIM_Y + 1.18 + Math.sin(t * Math.PI) * 1.15 - t * 1.22;
        arcPts.push([FNT_X + ca * r, y, FNT_Z + sa * r]);
        arcRads.push(0.055 * (0.75 + 0.45 * Math.sin(t * Math.PI)));
      }
      addTaperedTube(pAmber, arcPts, arcRads, 6, shadeColor(C_AMBER, 0.92), { groundY: FNT_RIM_Y, aoStrength: 0.12 });
    }

    // ICONIC HERO SCULPTURE: La Inmolación de Quetzalcóatl (rising twisted bronze flames to Y = 17.75m!)
    const sculptBaseY = FNT_RIM_Y + 2.48; // ~3.36m
    // Inner glowing ember core column
    addFlameBlade(pBronze, FNT_X, sculptBaseY, FNT_Z, 0.0, 14.3, 0.35, 0.92, Math.PI * 2.1, 0.54, C_BRONZE, C_COPPER_GOLD, 32);
    // 5 interlocking monumental sweeping flame/serpent plumes
    for (let f = 0; f < 5; f++) {
      const a0 = (TAU * f) / 5;
      const h = 11.8 + (f % 2) * 2.0 + (f === 0 ? 0.5 : 0);
      const startR = 1.18;
      const peakR = 1.95 + (f % 3) * 0.25;
      const twist = Math.PI * (1.35 + (f % 2) * 0.32);
      const pool = f % 2 === 0 ? pBronze : pVerdigris;
      const baseC = f % 2 === 0 ? C_BRONZE : shadeColor(C_VERDIGRIS, 1.05);
      const tipC = f % 2 === 0 ? C_COPPER_GOLD : shadeColor(C_OCHRE, 0.92);
      addFlameBlade(pool, FNT_X, sculptBaseY - 0.2, FNT_Z, a0, h, startR, peakR, twist, 0.44, baseC, tipC, 30);
    }
    // Secondary swirling embers / low flame ribbons around base
    for (let e = 0; e < 6; e++) {
      const a0 = (TAU * e) / 6 + 0.3;
      addFlameBlade(pBronze, FNT_X, sculptBaseY - 0.45, FNT_Z, a0, 5.8 + (e % 2) * 1.4, 1.55, 1.1, Math.PI * 0.95, 0.26, C_TERRACOTTA, C_COPPER_GOLD, 16);
    }

    // Crown solar ring & blazing warm-amber core orb at summit
    pAmber.get(280).addSphere(FNT_X, sculptBaseY + 11.4, FNT_Z, 0.52, 0.68, 0.52, 10, 14, C_AMBER);
    pBronze.get(520).addRing(FNT_X, sculptBaseY + 10.6, FNT_Z, 1.08, 1.24, 0.14, 24, C_COPPER_GOLD);

    // Off-asphalt sunken tree pits with beveled cantera kerbs (4 flanking corners + 2 rear flanks)
    const pitPositions = [
      [-18.8, 12.2],
      [18.8, 12.2],
      [-18.8, 2.2],
      [18.8, 2.2],
      [-20.8, -7.8],
      [20.8, -7.8],
    ];
    for (const [px, pz] of pitPositions) {
      pOchre.get(240).addRing(px, CURB_H, pz, 1.35, 1.62, 0.24, 12, shadeColor(C_OCHRE, 0.92));
      pBasalt.get(48).addCylinder(px, CURB_H, pz, 1.32, 1.32, 0.08, 12, shadeColor(C_TRUNK, 0.72));
    }

    // Subtle elevated plinth base under the rear colonnade pavilion
    pOchre.get(48).addBox(0, CURB_H + 0.08, PAV_Z_MID, PAV_W + 1.2, 0.16, PAV_D + 1.2, shadeColor(C_OCHRE, 0.94), { uvScale: 0.35 });
  }

  // =========================================================================
  // 2. PRIMARY_ARCHITECTURAL_VOLUME (Hollow rear pavilion shell; open +Z portal!)
  // =========================================================================
  {
    const pCantera = createPrimPool(grpPrimary, matCantera, "prim_cantera");
    const pOchre = createPrimPool(grpPrimary, matOchre, "prim_ochre");
    const pBasalt = createPrimPool(grpPrimary, matBasalt, "prim_basalt");

    const wingW = (PAV_W - ENT_W) * 0.5; // 15.8m each wing
    const sideCenterX = (ENT_W + wingW) * 0.5; // +/- 10.1m
    const wallT = 0.75;

    // Front +Z wall split into LEFT BAY, RIGHT BAY, and UPPER TRANSOM/LINTEL above ENT_H
    // -> Leaves a 100% hollow walkable opening x=[-2.2..2.2], y=[0.16..4.56]
    pCantera.get(48).addBox(-sideCenterX, PAV_BASE_Y + PAV_WALL_H * 0.5, PAV_Z_FRONT - wallT * 0.5, wingW, PAV_WALL_H, wallT, C_CANTERA, { uvScale: 0.3 });
    pCantera.get(48).addBox(sideCenterX, PAV_BASE_Y + PAV_WALL_H * 0.5, PAV_Z_FRONT - wallT * 0.5, wingW, PAV_WALL_H, wallT, C_CANTERA, { uvScale: 0.3 });
    // Upper transom wall strictly above the open doorway (y = 0.16 + 4.4 = 4.56 up to 10.16)
    const upperH = PAV_WALL_H - ENT_H;
    pCantera.get(48).addBox(0, PAV_BASE_Y + ENT_H + upperH * 0.5, PAV_Z_FRONT - wallT * 0.5, ENT_W, upperH, wallT, C_CANTERA, { uvScale: 0.3 });

    // Solid side and rear structural walls (enclosing the hollow interior behind portal)
    pCantera.get(48).addBox(-PAV_W * 0.5 + wallT * 0.5, PAV_BASE_Y + PAV_WALL_H * 0.5, PAV_Z_MID, wallT, PAV_WALL_H, PAV_D, shadeColor(C_CANTERA, 0.96), { uvScale: 0.3 });
    pCantera.get(48).addBox(PAV_W * 0.5 - wallT * 0.5, PAV_BASE_Y + PAV_WALL_H * 0.5, PAV_Z_MID, wallT, PAV_WALL_H, PAV_D, shadeColor(C_CANTERA, 0.96), { uvScale: 0.3 });
    pCantera.get(48).addBox(0, PAV_BASE_Y + PAV_WALL_H * 0.5, PAV_Z_BACK + wallT * 0.5, PAV_W, PAV_WALL_H, wallT, shadeColor(C_CANTERA, 0.94), { uvScale: 0.3 });

    // Rusticated ochre stone dado (plinth band) — strictly split around entrance_main!
    const dadoH = 1.45;
    pOchre.get(48).addBox(-sideCenterX, PAV_BASE_Y + dadoH * 0.5, PAV_Z_FRONT + 0.08, wingW + 0.1, dadoH, 0.24, C_OCHRE, { uvScale: 0.45 });
    pOchre.get(48).addBox(sideCenterX, PAV_BASE_Y + dadoH * 0.5, PAV_Z_FRONT + 0.08, wingW + 0.1, dadoH, 0.24, C_OCHRE, { uvScale: 0.45 });
    pOchre.get(48).addBox(-PAV_W * 0.5 - 0.06, PAV_BASE_Y + dadoH * 0.5, PAV_Z_MID, 0.22, dadoH, PAV_D + 0.1, C_OCHRE, { uvScale: 0.45 });
    pOchre.get(48).addBox(PAV_W * 0.5 + 0.06, PAV_BASE_Y + dadoH * 0.5, PAV_Z_MID, 0.22, dadoH, PAV_D + 0.1, C_OCHRE, { uvScale: 0.45 });
    pOchre.get(48).addBox(0, PAV_BASE_Y + dadoH * 0.5, PAV_Z_BACK - 0.06, PAV_W + 0.1, dadoH, 0.22, C_OCHRE, { uvScale: 0.45 });

    // Horizontal mid-story stringcourse belt at Y = 5.36 (above entrance_main height 4.56!)
    pOchre.get(48).addBox(0, PAV_BASE_Y + 5.2, PAV_Z_FRONT + 0.18, PAV_W + 0.4, 0.36, 0.42, shadeColor(C_OCHRE, 1.04));
    pOchre.get(48).addBox(0, PAV_BASE_Y + 5.2, PAV_Z_BACK - 0.18, PAV_W + 0.4, 0.36, 0.42, shadeColor(C_OCHRE, 1.04));
    pOchre.get(48).addBox(-PAV_W * 0.5 - 0.18, PAV_BASE_Y + 5.2, PAV_Z_MID, 0.42, 0.36, PAV_D + 0.4, shadeColor(C_OCHRE, 1.04));
    pOchre.get(48).addBox(PAV_W * 0.5 + 0.18, PAV_BASE_Y + 5.2, PAV_Z_MID, 0.42, 0.36, PAV_D + 0.4, shadeColor(C_OCHRE, 1.04));

    // Corner rusticated ashlar quoins
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const qx = sx * (PAV_W * 0.5 + 0.04);
        const qz = sz > 0 ? PAV_Z_FRONT + 0.04 : PAV_Z_BACK - 0.04;
        for (let k = 0; k < 14; k++) {
          const qy = PAV_BASE_Y + 0.45 + k * 0.68;
          const kw = k % 2 === 0 ? 0.92 : 0.62;
          pOchre.get(24).addBox(qx - sx * kw * 0.35, qy, qz, kw, 0.56, 0.34, shadeColor(C_OCHRE, k % 2 === 0 ? 1.02 : 0.92));
        }
      }
    }

    // Subtle interior structural massing floors (around the vestibule, leaving lobby open)
    pBasalt.get(48).addBox(-sideCenterX, PAV_BASE_Y + 5.1, PAV_Z_MID, wingW - 0.8, 0.28, PAV_D - 1.2, shadeColor(C_BASALT, 0.9));
    pBasalt.get(48).addBox(sideCenterX, PAV_BASE_Y + 5.1, PAV_Z_MID, wingW - 0.8, 0.28, PAV_D - 1.2, shadeColor(C_BASALT, 0.9));
  }

  // =========================================================================
  // 3. SCULPTED_FACADE_OR_COLONADE (Portales colonnade, fluted columns, balconies)
  // =========================================================================
  {
    const pCantera = createPrimPool(grpFacade, matCantera, "fac_cantera");
    const pOchre = createPrimPool(grpFacade, matOchre, "fac_ochre");
    const pIron = createPrimPool(grpFacade, matBasalt, "fac_iron");

    // Flanking colonial portales arcade rows projecting forward along +Z (leaving center portal wide open!)
    for (const sx of [-1, 1]) {
      const arcCx = sx * 10.6;
      pCantera.get(3200).addArcadeRow(arcCx, PAV_BASE_Y, PAV_Z_FRONT + 2.25, 4, 3.6, 5.1, 0.72, 0.56, C_CANTERA, {
        segs: 12,
        keystone: true,
        plinth: true,
        cornice: true,
        plinthHeight: 0.42,
        corniceHeight: 0.46,
      });

      // Portales ceiling slab bridging arcade row to pavilion wall
      pOchre.get(24).addBox(arcCx, PAV_BASE_Y + 4.92, PAV_Z_FRONT + 1.12, 14.5, 0.34, 2.38, shadeColor(C_OCHRE, 0.92));

      // Fluted neoclassical engaged columns framing each bay on the arcade front
      for (let j = 0; j <= 4; j++) {
        const colX = arcCx - 7.2 + j * 3.6;
        pOchre.get(420).addBox(colX, PAV_BASE_Y + 0.24, PAV_Z_FRONT + 2.66, 0.78, 0.48, 0.52, shadeColor(C_OCHRE, 0.94));
        pCantera.get(960).addCylinder(colX, PAV_BASE_Y + 0.48, PAV_Z_FRONT + 2.66, 0.24, 0.21, 3.85, 16, C_CANTERA, { flutes: 12 });
        pOchre.get(240).addBox(colX, PAV_BASE_Y + 4.46, PAV_Z_FRONT + 2.66, 0.76, 0.28, 0.50, shadeColor(C_OCHRE, 1.05));
      }

      // Upper-story wrought-iron balconies aligned over each arcade bay
      for (let b = 0; b < 4; b++) {
        const bx = arcCx - 5.4 + b * 3.6;
        // Carved stone balcony slab & corbels
        pOchre.get(24).addBox(bx, PAV_BASE_Y + 5.54, PAV_Z_FRONT + 0.58, 2.35, 0.22, 1.12, shadeColor(C_OCHRE, 1.02));
        for (const cs of [-0.85, 0.85]) {
          pOchre.get(24).addBox(bx + cs, PAV_BASE_Y + 5.26, PAV_Z_FRONT + 0.46, 0.26, 0.40, 0.74, shadeColor(C_OCHRE, 0.90));
        }
        // Wrought-iron railing bars & top handrail
        pIron.get(120).addTube([[bx - 1.12, PAV_BASE_Y + 6.55, PAV_Z_FRONT + 1.08], [bx + 1.12, PAV_BASE_Y + 6.55, PAV_Z_FRONT + 1.08]], 0.036, 6, C_BASALT);
        pIron.get(120).addTube([[bx - 1.12, PAV_BASE_Y + 6.55, PAV_Z_FRONT + 0.08], [bx - 1.12, PAV_BASE_Y + 6.55, PAV_Z_FRONT + 1.08]], 0.036, 6, C_BASALT);
        pIron.get(120).addTube([[bx + 1.12, PAV_BASE_Y + 6.55, PAV_Z_FRONT + 0.08], [bx + 1.12, PAV_BASE_Y + 6.55, PAV_Z_FRONT + 1.08]], 0.036, 6, C_BASALT);
        for (let r = -5; r <= 5; r++) {
          const rx = bx + r * 0.20;
          pIron.get(60).addCylinder(rx, PAV_BASE_Y + 5.65, PAV_Z_FRONT + 1.08, 0.018, 0.018, 0.90, 6, C_BASALT);
        }

        // Upper-story arched window surround & keystone
        pOchre.get(680).addArch(bx, PAV_BASE_Y + 5.66, PAV_Z_FRONT + 0.14, 1.92, 3.25, 0.34, 0.24, 10, shadeColor(C_OCHRE, 1.02), { keystone: true });
      }
    }

    // Grand central upper-story triumphal portico bay flanking over entrance_main (y >= 5.36!)
    pCantera.get(960).addCylinder(-2.65, PAV_BASE_Y + 5.36, PAV_Z_FRONT + 0.65, 0.28, 0.24, 4.15, 16, C_CANTERA, { flutes: 12 });
    pCantera.get(960).addCylinder(2.65, PAV_BASE_Y + 5.36, PAV_Z_FRONT + 0.65, 0.28, 0.24, 4.15, 16, C_CANTERA, { flutes: 12 });
    pOchre.get(24).addBox(0, PAV_BASE_Y + 9.64, PAV_Z_FRONT + 0.56, 6.2, 0.42, 1.15, shadeColor(C_OCHRE, 1.05));
    // Sculpted triangular central pediment above portico
    pOchre.get(64).addGabledRoof(0, PAV_BASE_Y + 9.85, PAV_Z_FRONT + 0.54, 6.4, 1.72, 1.05, shadeColor(C_OCHRE, 1.02), {
      ridgeAlong: "z",
      overhang: 0.22,
      thickness: 0.22,
      gableWalls: true,
      gableRgba: C_CANTERA,
      ridgeCap: false,
    });

    // Flanking low Plaza Tapatia sandstone wing walls / balustrade exedras
    for (const sx of [-1, 1]) {
      const wx = sx * 21.8;
      pCantera.get(24).addBox(wx, CURB_H + 0.55, 6.8, 0.58, 1.1, 14.5, shadeColor(C_CANTERA, 0.94));
      pOchre.get(24).addBox(wx, CURB_H + 1.18, 6.8, 0.78, 0.18, 14.7, shadeColor(C_OCHRE, 1.02));
      for (let p = -2; p <= 2; p++) {
        pOchre.get(48).addBox(wx, CURB_H + 0.76, 6.8 + p * 3.4, 0.92, 1.52, 0.92, C_OCHRE);
        pCantera.get(180).addSphere(wx, CURB_H + 1.68, 6.8 + p * 3.4, 0.22, 0.26, 0.22, 6, 8, shadeColor(C_OCHRE, 1.05));
      }
    }

    // Rear (-Z) and side (+/-X) pilaster rhythm for full 360-degree landmark fidelity
    for (let i = -4; i <= 4; i++) {
      const rx = i * 4.0;
      pOchre.get(24).addBox(rx, PAV_BASE_Y + PAV_WALL_H * 0.5, PAV_Z_BACK - 0.16, 0.58, PAV_WALL_H - 0.4, 0.28, shadeColor(C_OCHRE, 0.96));
    }
    for (const sx of [-1, 1]) {
      for (let j = -1; j <= 1; j++) {
        const rz = PAV_Z_MID + j * 3.8;
        pOchre.get(24).addBox(sx * (PAV_W * 0.5 + 0.16), PAV_BASE_Y + PAV_WALL_H * 0.5, rz, 0.28, PAV_WALL_H - 0.4, 0.58, shadeColor(C_OCHRE, 0.96));
      }
    }
  }

  // =========================================================================
  // 4. RECESSED_GLAZING_AND_FRAMES (Warm bronze-tinted glazing & mullions; ZERO blue)
  // =========================================================================
  {
    const pGlass = createPrimPool(grpGlazing, matGlass, "glaze_pane");
    const pFrame = createPrimPool(grpGlazing, matBasalt, "glaze_frame");
    const pAmber = createPrimPool(grpGlazing, matAmberEmissive, "glaze_amber");

    const buildWindow = (cx, y0, cz, w, h, yaw = 0, lit = false) => {
      const ca = Math.cos(yaw);
      const sa = Math.sin(yaw);
      const off = (lx, ly, lz) => [cx + lx * ca + lz * sa, y0 + ly, cz - lx * sa + lz * ca];
      const paneP = off(0, h * 0.5, -0.06);
      pGlass.get(24).addBox(paneP[0], paneP[1], paneP[2], w - 0.14, h - 0.14, 0.08, lit ? shadeColor(C_WARM_GLASS, 1.35) : C_WARM_GLASS, { yaw });
      // Subtle warm interior amber glow strip inside select windows
      if (lit) {
        const lPos = off(0, h * 0.72, -0.10);
        pAmber.get(24).addBox(lPos[0], lPos[1], lPos[2], w * 0.65, 0.12, 0.05, C_AMBER, { yaw });
      }
      // Bronze outer frame & cross mullions
      pFrame.get(24).addBox(...off(0, h - 0.05, 0.02), w, 0.10, 0.16, C_BASALT, { yaw });
      pFrame.get(24).addBox(...off(0, 0.05, 0.02), w, 0.10, 0.16, C_BASALT, { yaw });
      pFrame.get(24).addBox(...off(-w * 0.5 + 0.05, h * 0.5, 0.02), 0.10, h, 0.16, C_BASALT, { yaw });
      pFrame.get(24).addBox(...off(w * 0.5 - 0.05, h * 0.5, 0.02), 0.10, h, 0.16, C_BASALT, { yaw });
      pFrame.get(24).addBox(...off(0, h * 0.5, 0.02), 0.07, h - 0.12, 0.12, C_BASALT, { yaw });
      pFrame.get(24).addBox(...off(0, h * 0.62, 0.02), w - 0.12, 0.07, 0.12, C_BASALT, { yaw });
      pFrame.get(24).addBox(...off(0, h * 0.30, 0.02), w - 0.12, 0.06, 0.11, C_BASALT, { yaw });
    };

    // Flanking wings ground & upper floor windows on +Z facade
    for (const sx of [-1, 1]) {
      const arcCx = sx * 10.6;
      for (let b = 0; b < 4; b++) {
        const wx = arcCx - 5.4 + b * 3.6;
        // Ground floor tall recessed gallery shopfront window inside arcade
        buildWindow(wx, PAV_BASE_Y + 0.35, PAV_Z_FRONT + 0.04, 1.95, 3.65, 0, b % 2 === 0);
        // Upper floor French balcony door
        buildWindow(wx, PAV_BASE_Y + 5.72, PAV_Z_FRONT + 0.04, 1.48, 2.75, 0, b % 2 === 1);
      }
    }

    // Central upper-story grand Palladian window above entrance_main
    buildWindow(0, PAV_BASE_Y + 5.76, PAV_Z_FRONT + 0.05, 2.45, 3.2, 0, true);

    // Side (+/-X) and Rear (-Z) windows
    for (const sx of [-1, 1]) {
      for (const rz of [PAV_Z_MID - 2.0, PAV_Z_MID + 2.0]) {
        buildWindow(sx * (PAV_W * 0.5 + 0.02), PAV_BASE_Y + 5.75, rz, 1.55, 2.45, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, false);
        buildWindow(sx * (PAV_W * 0.5 + 0.02), PAV_BASE_Y + 1.55, rz, 1.55, 2.55, sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, false);
      }
    }
    for (let i = -3; i <= 3; i++) {
      const rx = i * 4.0 + 2.0;
      if (Math.abs(rx) > 15.5) continue;
      buildWindow(rx, PAV_BASE_Y + 5.75, PAV_Z_BACK - 0.02, 1.55, 2.45, Math.PI, false);
    }
  }

  // =========================================================================
  // 5. CORNICE_AND_PARAPET_TRIM (Mitered entablature, balustrade, amber cove strips)
  // =========================================================================
  {
    const pOchre = createPrimPool(grpCornice, matOchre, "corn_ochre");
    const pCantera = createPrimPool(grpCornice, matCantera, "corn_cantera");
    const pBronze = createPrimPool(grpCornice, matBronze, "corn_bronze");
    const pAmber = createPrimPool(grpCornice, matAmberEmissive, "corn_amber");

    // Continuous mitered classical cornice wrapping the pavilion roofline at Y = 10.16
    pOchre.get(400).addCorniceProfile(0, PAV_BASE_Y + PAV_WALL_H - 0.25, PAV_Z_MID, PAV_W, 0.72, null, shadeColor(C_OCHRE, 1.05), {
      wrapRect: [PAV_W + 0.2, PAV_D + 0.2],
      height: 0.68,
    });

    // Dentil molding blocks along +Z cornice soffit
    for (let x = -17.4; x <= 17.4; x += 0.78) {
      pCantera.get(24).addBox(x, PAV_BASE_Y + PAV_WALL_H + 0.06, PAV_Z_FRONT + 0.42, 0.34, 0.24, 0.36, shadeColor(C_CANTERA, 1.04));
    }

    // Warm-amber linear architectural night-ready cove accent strip tucked under cornice
    pAmber.get(24).addBox(0, PAV_BASE_Y + PAV_WALL_H - 0.32, PAV_Z_FRONT + 0.26, PAV_W - 0.6, 0.09, 0.12, C_AMBER);
    pAmber.get(24).addBox(0, PAV_BASE_Y + PAV_WALL_H - 0.32, PAV_Z_BACK - 0.26, PAV_W - 0.6, 0.09, 0.12, C_AMBER);

    // Roofline balustrade parapet with turned lathe balusters & corner urn finials
    const parY = PAV_BASE_Y + PAV_WALL_H + 0.44;
    const parH = 0.86;
    const balProfile = [
      [0.09, 0.0],
      [0.10, 0.14],
      [0.055, 0.26],
      [0.11, 0.46],
      [0.065, 0.66],
      [0.095, 0.78],
      [0.095, 0.86],
    ];
    for (let x = -16.8; x <= 16.8; x += 0.84) {
      if (Math.abs(x) < 3.4) continue; // clear central pediment
      pCantera.get(320).addLathe(x, parY, PAV_Z_FRONT - 0.24, balProfile, 8, shadeColor(C_CANTERA, 0.98));
      pCantera.get(320).addLathe(x, parY, PAV_Z_BACK + 0.24, balProfile, 8, shadeColor(C_CANTERA, 0.96));
    }
    // Parapet top coping rails (split around central pediment on +Z)
    pOchre.get(24).addBox(-10.8, parY + parH + 0.1, PAV_Z_FRONT - 0.24, 14.4, 0.18, 0.44, shadeColor(C_OCHRE, 1.03));
    pOchre.get(24).addBox(10.8, parY + parH + 0.1, PAV_Z_FRONT - 0.24, 14.4, 0.18, 0.44, shadeColor(C_OCHRE, 1.03));
    pOchre.get(24).addBox(0, parY + parH + 0.1, PAV_Z_BACK + 0.24, PAV_W, 0.18, 0.44, shadeColor(C_OCHRE, 1.03));
    pOchre.get(24).addBox(-PAV_W * 0.5 + 0.24, parY + parH + 0.1, PAV_Z_MID, 0.44, 0.18, PAV_D, shadeColor(C_OCHRE, 1.03));
    pOchre.get(24).addBox(PAV_W * 0.5 - 0.24, parY + parH + 0.1, PAV_Z_MID, 0.44, 0.18, PAV_D, shadeColor(C_OCHRE, 1.03));

    // Solid side parapet walls below coping rails
    pCantera.get(24).addBox(-PAV_W * 0.5 + 0.24, parY + parH * 0.5, PAV_Z_MID, 0.34, parH, PAV_D - 0.6, shadeColor(C_CANTERA, 0.95));
    pCantera.get(24).addBox(PAV_W * 0.5 - 0.24, parY + parH * 0.5, PAV_Z_MID, 0.34, parH, PAV_D - 0.6, shadeColor(C_CANTERA, 0.95));

    // Corner bronze finials / urns
    const urnProfile = [
      [0.24, 0.0],
      [0.14, 0.18],
      [0.32, 0.48],
      [0.28, 0.72],
      [0.16, 0.88],
      [0.22, 0.98],
      [0.06, 1.18],
      [0.0, 1.24],
    ];
    for (const sx of [-1, 1]) {
      for (const sz of [PAV_Z_FRONT - 0.24, PAV_Z_BACK + 0.24]) {
        pOchre.get(24).addBox(sx * (PAV_W * 0.5 - 0.24), parY + parH * 0.55, sz, 0.88, parH + 0.28, 0.88, C_OCHRE);
        pBronze.get(360).addLathe(sx * (PAV_W * 0.5 - 0.24), parY + parH + 0.24, sz, urnProfile, 12, C_BRONZE);
      }
    }
  }

  // =========================================================================
  // 6. ROOF_CUPOLA_OR_AZOTEA_DETAIL (Azotea deck, copper cupola dome, tile roofs)
  // =========================================================================
  {
    const pTerra = createPrimPool(grpRoof, matTerracotta, "roof_terra");
    const pCantera = createPrimPool(grpRoof, matCantera, "roof_cantera");
    const pOchre = createPrimPool(grpRoof, matOchre, "roof_ochre");
    const pVerdigris = createPrimPool(grpRoof, matVerdigris, "roof_verdigris");
    const pBronze = createPrimPool(grpRoof, matBronze, "roof_bronze");
    const pBasalt = createPrimPool(grpRoof, matBasalt, "roof_basalt");
    const pAmber = createPrimPool(grpRoof, matAmberEmissive, "roof_amber");

    const roofY = PAV_BASE_Y + PAV_WALL_H + 0.14; // 10.30

    // Waterproofed elastomeric terracotta roof slab (azotea)
    pTerra.get(24).addBox(0, roofY, PAV_Z_MID, PAV_W - 0.5, 0.28, PAV_D - 0.5, shadeColor(C_TERRACOTTA, 0.92), { uvScale: 0.35 });

    // Flanking terracotta barrel-tile pitched roof sections on East & West wings
    for (const sx of [-1, 1]) {
      pTerra.get(2400).addPitchedTileRoof(sx * 10.8, roofY + 0.14, PAV_Z_MID, 12.2, 1.85, 8.2, C_TERRACOTTA, {
        ridgeAlong: "x",
        overhang: 0.35,
        tilePitch: 0.55,
        maxCourses: 18,
      });
    }

    // Central octagonal neoclassical Cupola / Lantern Dome rising over pavilion lobby axis
    const cupY = roofY + 0.14;
    pOchre.get(240).addCylinder(0, cupY, PAV_Z_MID, 3.65, 3.55, 0.9, 8, shadeColor(C_OCHRE, 0.98));
    // Drum with 8 arched clerestory pilasters
    pCantera.get(320).addCylinder(0, cupY + 0.9, PAV_Z_MID, 3.15, 3.15, 2.05, 16, C_CANTERA);
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8 + Math.PI / 8;
      const px = Math.cos(a) * 3.12;
      const pz = PAV_Z_MID + Math.sin(a) * 3.12;
      pAmber.get(24).addBox(px, cupY + 1.92, pz, 0.72, 1.15, 0.14, C_AMBER, { yaw: -a + Math.PI * 0.5 });
      const ca = (TAU * i) / 8;
      pOchre.get(64).addCylinder(Math.cos(ca) * 3.24, cupY + 0.9, PAV_Z_MID + Math.sin(ca) * 3.24, 0.16, 0.14, 2.05, 8, shadeColor(C_OCHRE, 1.04));
    }
    pOchre.get(240).addCylinder(0, cupY + 2.95, PAV_Z_MID, 3.38, 3.38, 0.28, 16, shadeColor(C_OCHRE, 1.05));

    // Ribbed copper-verdigris cupola dome (#2D6A4F) — peaks at ~16.5m (< 18m!)
    const domePts = [];
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const phi = t * Math.PI * 0.5;
      domePts.push([Math.cos(phi) * 3.12, Math.sin(phi) * 2.45]);
    }
    pVerdigris.get(1600).addLathe(0, cupY + 3.23, PAV_Z_MID, domePts, 28, C_VERDIGRIS, { aoStrength: 0.28 });
    // 8 sculpted bronze meridian ribs crowning the cupola dome
    for (let i = 0; i < 8; i++) {
      const ra = (TAU * i) / 8;
      const ca = Math.cos(ra);
      const sa = Math.sin(ra);
      const ribPts = [];
      for (let s = 0; s <= 12; s++) {
        const phi = (s / 12) * Math.PI * 0.48;
        const r = Math.cos(phi) * 3.16;
        ribPts.push([ca * r, cupY + 3.23 + Math.sin(phi) * 2.49, PAV_Z_MID + sa * r]);
      }
      addTaperedTube(pBronze, ribPts, 0.085, 6, C_BRONZE, { groundY: cupY + 3.23, aoStrength: 0.25 });
    }
    // Bronze lantern finial atop cupola
    pBronze.get(240).addCylinder(0, cupY + 5.65, PAV_Z_MID, 0.34, 0.16, 0.85, 10, C_BRONZE);
    pBronze.get(180).addSphere(0, cupY + 6.55, PAV_Z_MID, 0.22, 0.28, 0.22, 8, 10, C_COPPER_GOLD);

    // Screened rooftop HVAC units & subtle terracotta/bronze solar heater array tucked at rear
    for (const sx of [-1, 1]) {
      pBasalt.get(48).addBox(sx * 14.5, roofY + 0.68, PAV_Z_BACK + 1.8, 2.6, 1.08, 1.8, shadeColor(C_BASALT, 1.1));
      // Louvered screen slats
      for (let l = 0; l < 4; l++) {
        pOchre.get(24).addBox(sx * 14.5, roofY + 0.36 + l * 0.22, PAV_Z_BACK + 2.75, 2.7, 0.08, 0.08, shadeColor(C_OCHRE, 0.88));
      }
      // Subtle tinaco cylinder screened at rear corner
      pBasalt.get(120).addCylinder(sx * 16.4, roofY + 0.14, PAV_Z_BACK + 1.6, 0.58, 0.58, 1.25, 12, shadeColor(C_BASALT, 0.86));
    }
  }

  // =========================================================================
  // 7. PLAZA_BOLLARDS_TREES_LAMPS (Trees in pits, ornamental faroles, benches, bollards)
  // =========================================================================
  {
    const pTrunk = createPrimPool(grpProps, matOchre, "prop_trunk");
    const pFoliage = createPrimPool(grpProps, matFoliage, "prop_foliage");
    const pIron = createPrimPool(grpProps, matBasalt, "prop_iron");
    const pOchre = createPrimPool(grpProps, matOchre, "prop_ochre");
    const pAmber = createPrimPool(grpProps, matAmberEmissive, "prop_amber");
    const pBronze = createPrimPool(grpProps, matBronze, "prop_bronze");

    // 6 sculpted Guadalajara Laurel trees placed strictly inside the raised tree pits!
    const treeCoords = [
      [-18.8, 12.2, 6.8, 101],
      [18.8, 12.2, 6.4, 202],
      [-18.8, 2.2, 6.6, 303],
      [18.8, 2.2, 6.2, 404],
      [-20.8, -7.8, 6.0, 505],
      [20.8, -7.8, 6.3, 606],
    ];
    for (const [tx, tz, th, seed] of treeCoords) {
      // Trunk & boughs via helper on foliage-like pool? Use dedicated tree call carefully:
      // Separate trunk & canopy by passing matching colors into GltfSceneBuilder helper
      pFoliage.get(1600).addTreeCluster(tx, CURB_H + 0.08, tz, 1, 0.0, th, C_TRUNK, C_FOLIAGE, {
        seed,
        trunkSegs: 7,
        canopyLatSegs: 5,
        canopyLonSegs: 7,
      });
    }

    // 8 Classic Guadalajara ornamental streetlamps (faroles) with warm-amber globes
    const lampCoords = [
      [-12.5, 14.5], [12.5, 14.5],
      [-12.5, 2.0], [12.5, 2.0],
      [-7.8, 12.6], [7.8, 12.6],
      [-4.8, -0.8], [4.8, -0.8],
    ];
    for (const [lx, lz] of lampCoords) {
      pIron.get(140).addCylinder(lx, CURB_H, lz, 0.20, 0.14, 0.65, 10, C_BASALT);
      pIron.get(140).addCylinder(lx, CURB_H + 0.65, lz, 0.09, 0.06, 3.25, 10, C_BASALT);
      pBronze.get(120).addRing(lx, CURB_H + 3.65, lz, 0.08, 0.16, 0.10, 10, C_BRONZE);
      // Warm amber lantern globe + wrought-iron finial cap
      pAmber.get(220).addSphere(lx, CURB_H + 4.18, lz, 0.26, 0.34, 0.26, 8, 10, C_AMBER);
      pIron.get(120).addCylinder(lx, CURB_H + 4.46, lz, 0.28, 0.03, 0.26, 10, C_BASALT);
    }

    // Carved cantera & slatted timber plaza benches facing the Quetzalcoatl fountain
    const benchPositions = [
      [-8.6, 7.4, Math.PI * 0.5],
      [8.6, 7.4, -Math.PI * 0.5],
      [-11.2, 11.2, Math.PI * 0.25],
      [11.2, 11.2, -Math.PI * 0.25],
      [-11.2, 3.6, Math.PI * 0.75],
      [11.2, 3.6, -Math.PI * 0.75],
    ];
    for (const [bx, bz, yaw] of benchPositions) {
      const ca = Math.cos(yaw);
      const sa = Math.sin(yaw);
      const bp = (lx, ly, lz) => [bx + lx * ca + lz * sa, CURB_H + ly, bz - lx * sa + lz * ca];
      // Carved stone legs
      pOchre.get(24).addBox(...bp(-0.95, 0.24, 0), 0.22, 0.48, 0.56, C_OCHRE, { yaw });
      pOchre.get(24).addBox(...bp(0.95, 0.24, 0), 0.22, 0.48, 0.56, C_OCHRE, { yaw });
      // Slatted bronze/timber seat
      for (let s = -1; s <= 1; s++) {
        pTrunk.get(24).addBox(...bp(0, 0.50, s * 0.16), 2.35, 0.06, 0.13, C_TRUNK, { yaw });
      }
      // Subtle iron backrest slats
      pIron.get(24).addBox(...bp(0, 0.76, -0.22), 2.28, 0.28, 0.05, C_BASALT, { yaw });
    }

    // Perimeter bronze/basalt plaza bollards along the +Z street curb edge
    for (let x = -18.0; x <= 18.0; x += 3.0) {
      pIron.get(96).addCylinder(x, CURB_H, PLAZA_D * 0.5 - 0.85, 0.10, 0.085, 0.82, 10, C_BASALT);
      pAmber.get(64).addRing(x, CURB_H + 0.72, PLAZA_D * 0.5 - 0.85, 0.08, 0.095, 0.06, 10, C_AMBER);
      pBronze.get(64).addSphere(x, CURB_H + 0.84, PLAZA_D * 0.5 - 0.85, 0.09, 0.07, 0.09, 6, 8, C_BRONZE);
    }
  }

  // =========================================================================
  // 8. ENTRANCE_MAIN (True hollow walkable +Z portal: 4.4m W x 4.4m H x 5.8m D)
  // =========================================================================
  {
    const pOchre = createPrimPool(grpEntrance, matOchre, "ent_ochre");
    const pCantera = createPrimPool(grpEntrance, matCantera, "ent_cantera");
    const pBronze = createPrimPool(grpEntrance, matBronze, "ent_bronze");
    const pIron = createPrimPool(grpEntrance, matBasalt, "ent_iron");
    const pAmber = createPrimPool(grpEntrance, matAmberEmissive, "ent_amber");

    const halfW = ENT_W * 0.5; // 2.2m
    const entFloorY = PAV_BASE_Y; // 0.16m
    const vestZ0 = PAV_Z_FRONT; // -3.6
    const vestZ1 = PAV_Z_FRONT - ENT_DEPTH; // -9.4
    const vestZMid = (vestZ0 + vestZ1) * 0.5;

    // Sculpted flanking jamb piers framing the open doorway (strictly outside x=[-2.2..2.2])
    for (const sx of [-1, 1]) {
      pOchre.get(24).addBox(sx * (halfW + 0.42), entFloorY + ENT_H * 0.5, vestZ0 + 0.24, 0.84, ENT_H, 0.96, shadeColor(C_OCHRE, 1.03));
      pCantera.get(24).addBox(sx * (halfW + 0.42), entFloorY + 0.35, vestZ0 + 0.32, 0.96, 0.70, 1.12, shadeColor(C_CANTERA, 0.92));
      pBronze.get(24).addBox(sx * (halfW + 0.42), entFloorY + ENT_H - 0.18, vestZ0 + 0.32, 0.98, 0.36, 1.10, C_BRONZE);
      // Warm amber sconce lanterns flanking portal
      pAmber.get(180).addSphere(sx * (halfW + 0.64), entFloorY + 2.85, vestZ0 + 0.76, 0.14, 0.20, 0.14, 6, 8, C_AMBER);
    }

    // Proud upper portal lintel & projecting canopy marquee strictly ABOVE y = entFloorY + ENT_H (4.56m)!
    const lintelY = entFloorY + ENT_H + 0.34;
    pOchre.get(24).addBox(0, lintelY, vestZ0 + 0.28, ENT_W + 1.9, 0.68, 1.06, shadeColor(C_OCHRE, 1.05));
    // Projecting bronze & warm glass canopy marquee
    pBronze.get(24).addBox(0, entFloorY + ENT_H + 0.18, vestZ0 + 1.25, ENT_W + 1.6, 0.18, 2.25, C_BRONZE);
    pAmber.get(24).addBox(0, entFloorY + ENT_H + 0.06, vestZ0 + 1.25, ENT_W + 0.8, 0.06, 1.75, C_AMBER);
    // Suspension tie-rods anchoring marquee to facade
    for (const sx of [-1, 1]) {
      pIron.get(64).addTube([
        [sx * (halfW + 0.55), entFloorY + ENT_H + 0.26, vestZ0 + 2.1],
        [sx * (halfW + 0.55), entFloorY + ENT_H + 1.25, vestZ0 + 0.12],
      ], 0.04, 6, C_BASALT);
    }

    // Open double-leaf bronze doors swung flat against inner jamb walls (leaving clear center passage!)
    for (const sx of [-1, 1]) {
      pBronze.get(24).addBox(sx * (halfW - 0.12), entFloorY + 1.75, vestZ0 - 1.05, 0.12, 3.45, 1.65, shadeColor(C_BRONZE, 0.88));
    }

    // HOLLOW WALKABLE INTERIOR VESTIBULE (floor, side walls, rear wall, coffered ceiling)
    // Interior travertine checkered floor flush with CURB_H
    pCantera.get(24).addBox(0, entFloorY + 0.01, vestZMid, ENT_W + 0.2, 0.02, ENT_DEPTH, shadeColor(C_INTERIOR_WALL, 0.94));
    // Side vestibule walls (x = +/- halfW)
    pCantera.get(24).addBox(-halfW - 0.18, entFloorY + ENT_H * 0.5, vestZMid, 0.36, ENT_H, ENT_DEPTH, C_INTERIOR_WALL);
    pCantera.get(24).addBox(halfW + 0.18, entFloorY + ENT_H * 0.5, vestZMid, 0.36, ENT_H, ENT_DEPTH, C_INTERIOR_WALL);
    // Rear vestibule wall closing the back at z = vestZ1 (-9.4m) with warm framed niche
    pCantera.get(24).addBox(0, entFloorY + ENT_H * 0.5, vestZ1 - 0.18, ENT_W + 0.6, ENT_H, 0.36, shadeColor(C_INTERIOR_WALL, 0.92));
    pAmber.get(24).addBox(0, entFloorY + 2.45, vestZ1 + 0.04, 2.2, 2.6, 0.06, C_AMBER);
    // Coffered ceiling + warm amber perimeter cove strips inside vestibule
    pOchre.get(24).addBox(0, entFloorY + ENT_H + 0.16, vestZMid, ENT_W + 0.6, 0.32, ENT_DEPTH, shadeColor(C_OCHRE, 0.90));
    for (let r = 0; r < 3; r++) {
      const rz = vestZ0 - 1.2 - r * 1.75;
      pOchre.get(24).addBox(0, entFloorY + ENT_H - 0.10, rz, ENT_W, 0.20, 0.24, C_OCHRE);
    }
    pAmber.get(24).addBox(-halfW + 0.12, entFloorY + ENT_H - 0.12, vestZMid, 0.08, 0.08, ENT_DEPTH - 0.4, C_AMBER);
    pAmber.get(24).addBox(halfW - 0.12, entFloorY + ENT_H - 0.12, vestZMid, 0.08, 0.08, ENT_DEPTH - 0.4, C_AMBER);
  }

  // Assemble hierarchical glTF node tree matching requiredParts verbatim
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNodes = [
    scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grpPlaza.index }),
    scene.addNode({ name: "Primary_Architectural_Volume", mesh: grpPrimary.index }),
    scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grpFacade.index }),
    scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grpGlazing.index }),
    scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grpCornice.index }),
    scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grpRoof.index }),
    scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grpProps.index }),
    scene.addNode({ name: "entrance_main", mesh: grpEntrance.index }),
  ];

  scene.addNode({
    name: rootName,
    children: childNodes,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 90.0;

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
    streetFrontAzimuthDeg,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [
      rootName,
      "Plaza_Plinth_And_Steps",
      "Primary_Architectural_Volume",
      "Sculpted_Facade_Or_Colonade",
      "Recessed_Glazing_And_Frames",
      "Cornice_And_Parapet_Trim",
      "Roof_Cupola_Or_Azotea_Detail",
      "Plaza_Bollards_Trees_Lamps",
      "entrance_main",
    ],
    entrances: [
      {
        id: "entrance_main",
        streetName: "Plaza Tapatia",
        side: "+Z",
        localX: 0,
        localZ: PAV_Z_FRONT,
        widthM: ENT_W,
        heightM: ENT_H,
        hollowDepthM: ENT_DEPTH,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[OK] Built ${entry.id}: ${stats.triangles} tris, ${stats.kb} KB, minY=${stats.bboxMin[1]}, maxY=${stats.bboxMax[1]}, nodes=${stats.nodes}`);
}

buildL96();
