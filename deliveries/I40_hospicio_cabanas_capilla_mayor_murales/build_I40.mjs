#!/usr/bin/env node
/**
 * Wave-7 Interior Shard Builder: I40
 * Hospicio Cabanas Capilla Mayor Murales (Guadalajara, Jalisco)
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
const SHARD_ID = "I40";
const BUILDER_NAME = "build_I40.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Calle Cabanas";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? raw.entries ?? []);
  const entry = list.find((s) => s && s.id === id);
  if (!entry) throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  return entry;
}

function norm3(x, y, z) {
  const l = Math.hypot(x, y, z);
  return !Number.isFinite(l) || l < 1e-9 ? [0, 1, 0] : [x / l, y / l, z / l];
}

function cross3(ax, ay, az, bx, by, bz) {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function mixCol(a, b, t) {
  const k = clamp(t, 0, 1);
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
    (a[3] ?? 1) + ((b[3] ?? 1) - (a[3] ?? 1)) * k,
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
 * Adds a parametric quad surface patch with smooth normals and baked AO.
 */
function addPatch(pool, nu, nv, evalPos, evalColor, opts = {}) {
  const mb = pool.get((nu + 1) * (nv + 1));
  const flip = Boolean(opts.flip);
  const groundY = opts.groundY ?? 0.0;
  const aoStr = opts.aoStrength ?? 0.30;
  const uvU = opts.uvScaleU ?? 1.0;
  const uvV = opts.uvScaleV ?? 1.0;
  const skipCell = opts.skipCell ?? null;

  const pts = new Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    for (let iu = 0; iu <= nu; iu++) {
      pts[iv * (nu + 1) + iu] = evalPos(iu / nu, v, iu, iv);
    }
  }

  const ids = new Int32Array((nu + 1) * (nv + 1));
  for (let iv = 0; iv <= nv; iv++) {
    const v = iv / nv;
    const iv0 = Math.max(0, iv - 1);
    const iv1 = Math.min(nv, iv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const iu0 = Math.max(0, iu - 1);
      const iu1 = Math.min(nu, iu + 1);
      const p = pts[iv * (nu + 1) + iu];
      const pu0 = pts[iv * (nu + 1) + iu0];
      const pu1 = pts[iv * (nu + 1) + iu1];
      const pv0 = pts[iv0 * (nu + 1) + iu];
      const pv1 = pts[iv1 * (nu + 1) + iu];
      const du = [pu1[0] - pu0[0], pu1[1] - pu0[1], pu1[2] - pu0[2]];
      const dv = [pv1[0] - pv0[0], pv1[1] - pv0[1], pv1[2] - pv0[2]];
      let [nx, ny, nz] = norm3(...cross3(du[0], du[1], du[2], dv[0], dv[1], dv[2]));
      if (flip) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const h = Math.max(0, p[1] - groundY);
      const fade = (1.0 - aoStr) + aoStr * (1.0 - Math.exp(-h / 3.8));
      const dir = ny < -0.25 ? 0.78 : ny > 0.55 ? 1.03 : 0.96;
      const c = typeof evalColor === "function" ? evalColor(u, v, p, iu, iv) : evalColor;
      ids[iv * (nu + 1) + iu] = mb.addVertex(
        p[0], p[1], p[2], nx, ny, nz, u * uvU, v * uvV,
        shadeColor(c, clamp(fade * dir, 0.30, 1.06))
      );
    }
  }

  for (let iv = 0; iv < nv; iv++) {
    for (let iu = 0; iu < nu; iu++) {
      if (skipCell && skipCell(iu, iv)) continue;
      const i00 = ids[iv * (nu + 1) + iu];
      const i10 = ids[iv * (nu + 1) + iu + 1];
      const i01 = ids[(iv + 1) * (nu + 1) + iu];
      const i11 = ids[(iv + 1) * (nu + 1) + iu + 1];
      if (flip) {
        mb.addQuad(i00, i01, i11, i10);
      } else {
        mb.addQuad(i00, i10, i11, i01);
      }
    }
  }
}

/**
 * Adds a neoclassical wall panel with a subtle molded dado, baseboard, and fresco recess.
 */
function addMuralPanel(cantera, ochre, terra, bronze, cx, y0, cz, width, height, normalDir, seed = 0) {
  const isZ = normalDir === "+Z" || normalDir === "-Z";
  const sign = (normalDir === "+Z" || normalDir === "+X") ? 1 : -1;
  const frameDepth = 0.14;
  const frameW = 0.22;

  const place = (lx, ly, lz, sx, sy, sz, pool, col, extra = {}) => {
    const wx = isZ ? cx + lx : cx + lz * sign;
    const wz = isZ ? cz + lz * sign : cz + lx;
    const wsx = isZ ? sx : sz;
    const wsz = isZ ? sz : sx;
    pool.get(24).addBox(wx, y0 + ly, wz, wsx, sy, wsz, col, extra);
  };

  // Frame surround
  place(0, height - frameW * 0.5, frameDepth * 0.5, width, frameW, frameDepth, cantera, extraCol(C_CANTERA, 0.94));
  place(0, frameW * 0.5, frameDepth * 0.5, width, frameW, frameDepth, cantera, extraCol(C_CANTERA, 0.92));
  place(-width * 0.5 + frameW * 0.5, height * 0.5, frameDepth * 0.5, frameW, height - frameW * 2, frameDepth, cantera, extraCol(C_CANTERA, 0.95));
  place(width * 0.5 - frameW * 0.5, height * 0.5, frameDepth * 0.5, frameW, height - frameW * 2, frameDepth, cantera, extraCol(C_CANTERA, 0.95));

  // Inner bronze fillet
  const bw = width - frameW * 2;
  const bh = height - frameW * 2;
  place(0, bh + frameW - 0.03, frameDepth * 0.72, bw, 0.06, 0.05, bronze, C_BRONZE);
  place(0, frameW + 0.03, frameDepth * 0.72, bw, 0.06, 0.05, bronze, C_BRONZE);

  // Vertex-colored fresco mural canvas (Orozco-inspired warm flame & stone arcs)
  const nu = 10;
  const nv = 8;
  addPatch(
    terra, nu, nv,
    (u, v) => {
      const lx = (u - 0.5) * (bw - 0.08);
      const ly = frameW + 0.04 + v * (bh - 0.08);
      const lz = 0.04 + 0.015 * Math.sin(u * Math.PI);
      return isZ ? [cx + lx, y0 + ly, cz + lz * sign] : [cx + lz * sign, y0 + ly, cz + lx];
    },
    (u, v) => {
      const cx0 = 0.5 + 0.14 * Math.sin(seed * 1.7 + v * 2.2);
      const d = Math.hypot(u - cx0, (v - 0.48) * 1.15);
      const flame = Math.max(0, 1.0 - d * 2.1);
      const wave = 0.5 + 0.5 * Math.sin((u * 3.5 + seed) * Math.PI + v * 2.4);
      const darkRim = mixCol(C_IRON, C_TERRA, clamp(0.35 + v * 0.55, 0, 1));
      const mid = mixCol(C_TERRA, C_OCHRE, wave * 0.65);
      const core = mixCol(mid, C_AMBER, flame * flame * 0.9);
      return mixCol(darkRim, core, clamp(0.28 + flame * 0.75 + (1 - Math.abs(u - 0.5) * 1.4) * 0.25, 0, 1));
    },
    { flip: isZ ? sign < 0 : sign > 0, aoStrength: 0.14, uvScaleU: 2.0, uvScaleV: 2.0 }
  );
}

function extraCol(c, f) {
  return shadeColor(c, f);
}

// Shared linear colors (Zero-Blue OLED compliant warm Guadalajara palette)
let C_CANTERA, C_OCHRE, C_TERRA, C_IRON, C_BOTAN, C_AMBER, C_BRONZE, C_ALAB;

function addNeoclassicalColumn(poolStone, poolBronze, cx, y0, cz, totalH, rShaft = 0.42, flutes = 16) {
  const plinthH = 0.52;
  const baseH = 0.34;
  const capH = 0.58;
  const shaftH = Math.max(1.2, totalH - plinthH - baseH - capH);

  // Square plinth & stepped attic base
  poolStone.get(24).addBox(cx, y0 + plinthH * 0.5, cz, rShaft * 2.85, plinthH, rShaft * 2.85, shadeColor(C_CANTERA, 0.88));
  poolStone.get(64).addCylinder(cx, y0 + plinthH, cz, rShaft * 1.32, rShaft * 1.24, baseH * 0.42, 16, shadeColor(C_CANTERA, 0.92));
  poolStone.get(64).addCylinder(cx, y0 + plinthH + baseH * 0.42, cz, rShaft * 1.14, rShaft * 1.18, baseH * 0.28, 16, shadeColor(C_OCHRE, 0.96));
  poolStone.get(64).addCylinder(cx, y0 + plinthH + baseH * 0.70, cz, rShaft * 1.20, rShaft * 1.03, baseH * 0.30, 16, shadeColor(C_CANTERA, 0.98));

  // Bronze collar ring at base
  poolBronze.get(64).addCylinder(cx, y0 + plinthH + baseH, cz, rShaft * 1.06, rShaft * 1.06, 0.06, 16, C_BRONZE);

  // Fluted shaft with subtle entasis
  const shaftNeeded = (flutes * 2 + 1) * 5 + 100;
  poolStone.get(shaftNeeded).addCylinder(
    cx, y0 + plinthH + baseH, cz,
    rShaft, rShaft * 0.88, shaftH, 16, shadeColor(C_CANTERA, 1.0),
    { flutes, fluteDepth: 0.075, rings: 3, entasis: 0.032, capTop: false, capBottom: false }
  );

  // Astragal bronze necking ring + Tuscan echinus + abacus
  const capY = y0 + plinthH + baseH + shaftH;
  poolBronze.get(64).addCylinder(cx, capY - 0.04, cz, rShaft * 0.95, rShaft * 0.95, 0.06, 16, C_BRONZE);
  poolStone.get(64).addCylinder(cx, capY, cz, rShaft * 0.90, rShaft * 1.26, capH * 0.56, 16, shadeColor(C_CANTERA, 0.97));
  poolStone.get(24).addBox(cx, capY + capH * 0.78, cz, rShaft * 2.75, capH * 0.44, rShaft * 2.75, shadeColor(C_CANTERA, 0.94));
}

function addBalusterRailing(poolStone, poolBronze, x0, z0, x1, z1, y0, railH = 1.02) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.35) return;
  const yaw = Math.atan2(-dz, dx);
  const mx = (x0 + x1) * 0.5;
  const mz = (z0 + z1) * 0.5;

  // Low curb, top handrail, mid rail
  poolStone.get(24).addBox(mx, y0 + 0.08, mz, len, 0.16, 0.22, shadeColor(C_CANTERA, 0.90), { yaw });
  poolBronze.get(24).addBox(mx, y0 + railH, mz, len + 0.06, 0.075, 0.16, C_BRONZE, { yaw });
  poolBronze.get(24).addBox(mx, y0 + railH - 0.12, mz, len, 0.035, 0.09, shadeColor(C_BRONZE, 0.85), { yaw });

  // End piers
  for (const [px, pz] of [[x0, z0], [x1, z1]]) {
    poolStone.get(24).addBox(px, y0 + railH * 0.52, pz, 0.28, railH + 0.06, 0.28, shadeColor(C_CANTERA, 0.95));
    poolBronze.get(40).addSphere(px, y0 + railH + 0.12, pz, 0.09, 0.09, 0.09, 6, 8, C_BRONZE);
  }

  // Turned balusters
  const count = Math.max(2, Math.floor(len / 0.44));
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const bx = x0 + dx * t;
    const bz = z0 + dz * t;
    poolStone.get(48).addCylinder(bx, y0 + 0.16, bz, 0.045, 0.055, (railH - 0.28) * 0.45, 6, shadeColor(C_OCHRE, 0.96));
    poolStone.get(48).addCylinder(bx, y0 + 0.16 + (railH - 0.28) * 0.45, bz, 0.055, 0.036, (railH - 0.28) * 0.55, 6, shadeColor(C_CANTERA, 0.98));
  }
}

function addMuseumBench(poolStone, poolWood, poolBronze, cx, y0, cz, length = 3.2, yaw = 0) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];

  // Carved stone legs at ends
  for (const lx of [-length * 0.36, length * 0.36]) {
    const [wx, wz] = xf(lx, 0);
    poolStone.get(24).addBox(wx, y0 + 0.21, wz, 0.24, 0.42, 0.62, shadeColor(C_CANTERA, 0.90), { yaw });
    poolStone.get(24).addBox(wx, y0 + 0.04, wz, 0.32, 0.08, 0.70, shadeColor(C_IRON, 0.85), { yaw });
  }
  // Slatted wood/terracotta seat planks
  for (let i = -2; i <= 2; i++) {
    const [wx, wz] = xf(0, i * 0.125);
    poolWood.get(24).addBox(wx, y0 + 0.445, wz, length, 0.055, 0.098, shadeColor(C_TERRA, 0.88 + (i % 2) * 0.06), { yaw });
  }
  // Bronze stretcher bars
  for (const lz of [-0.18, 0.18]) {
    const [wx, wz] = xf(0, lz);
    poolBronze.get(24).addBox(wx, y0 + 0.22, wz, length * 0.72, 0.04, 0.04, C_BRONZE, { yaw });
  }
}

function addChandelier(poolIron, poolBronze, poolGlow, poolAlab, cx, topY, cz, dropH = 2.4, radius = 1.45, arms = 8) {
  const ringY = topY - dropH;
  // Chain rod
  poolIron.get(32).addCylinder(cx, ringY, cz, 0.035, 0.035, dropH, 6, C_IRON);
  poolBronze.get(40).addSphere(cx, ringY - 0.12, cz, 0.16, 0.14, 0.16, 6, 8, C_BRONZE);
  // Decorative ring
  poolIron.get(160).addRing(cx, ringY - 0.06, cz, radius - 0.09, radius, 0.12, 16, C_IRON);
  poolBronze.get(160).addRing(cx, ringY + 0.05, cz, radius - 0.05, radius + 0.03, 0.05, 16, C_BRONZE);

  // Arms & alabaster lanterns
  for (let i = 0; i < arms; i++) {
    const a = (TAU * i) / arms;
    const ax = cx + Math.cos(a) * radius;
    const az = cz + Math.sin(a) * radius;
    const mx = cx + Math.cos(a) * radius * 0.5;
    const mz = cz + Math.sin(a) * radius * 0.5;
    const yaw = -a;
    poolIron.get(24).addBox(mx, ringY + 0.02, mz, radius, 0.04, 0.04, C_IRON, { yaw });
    poolBronze.get(24).addCylinder(ax, ringY + 0.06, az, 0.09, 0.11, 0.06, 8, C_BRONZE);
    poolAlab.get(32).addCylinder(ax, ringY + 0.12, az, 0.085, 0.12, 0.24, 8, C_ALAB);
    poolGlow.get(32).addSphere(ax, ringY + 0.22, az, 0.06, 0.08, 0.06, 5, 6, C_AMBER);
  }
}

function addUplightBollard(poolIron, poolBronze, poolGlow, cx, y0, cz) {
  poolIron.get(40).addCylinder(cx, y0, cz, 0.14, 0.12, 0.56, 8, C_IRON);
  poolBronze.get(40).addCylinder(cx, y0 + 0.56, cz, 0.135, 0.135, 0.05, 8, C_BRONZE);
  poolGlow.get(32).addCylinder(cx, y0 + 0.61, cz, 0.10, 0.10, 0.04, 8, C_AMBER);
  poolIron.get(40).addCylinder(cx, y0 + 0.65, cz, 0.13, 0.08, 0.08, 8, C_IRON);
}

function addLectern(poolIron, poolBronze, poolGlow, cx, y0, cz, yaw = 0) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xf = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
  poolIron.get(24).addBox(cx, y0 + 0.03, cz, 0.54, 0.06, 0.44, C_IRON, { yaw });
  poolIron.get(24).addBox(cx, y0 + 0.52, cz, 0.12, 0.94, 0.12, C_IRON, { yaw });
  const [px, pz] = xf(0, 0.05);
  poolBronze.get(24).addBox(px, y0 + 1.02, pz, 0.72, 0.06, 0.48, C_BRONZE, { yaw });
  poolGlow.get(24).addBox(px, y0 + 1.055, pz, 0.62, 0.015, 0.36, shadeColor(C_AMBER, 0.85), { yaw });
}

function buildScene(entry) {
  const pal = entry.paletteHexes;
  C_CANTERA = hexToLinear(pal[0] ?? "#DFC5A2");
  C_OCHRE   = hexToLinear(pal[1] ?? "#C9A173");
  C_TERRA   = hexToLinear(pal[2] ?? "#8E4B32");
  C_IRON    = hexToLinear(pal[3] ?? "#3A3632");
  C_BOTAN   = hexToLinear(pal[4] ?? "#2D6A4F");
  C_AMBER   = hexToLinear(pal[5] ?? "#FFB74D");
  C_BRONZE  = hexToLinear("#B07D48");
  C_ALAB    = hexToLinear("#F2DEC0");

  const scene = new GltfSceneBuilder("I40_Hospicio_Cabanas_Capilla_Mayor");

  // Materials (strictly warm Zero-Blue OLED palette)
  const M_CANTERA = scene.addMaterial("mat_cantera", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.82 });
  const M_OCHRE   = scene.addMaterial("mat_ochre_stucco", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.78 });
  const M_TERRA   = scene.addMaterial("mat_terracotta_mural", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.02, roughnessFactor: 0.74, doubleSided: true });
  const M_IRON    = scene.addMaterial("mat_iron_basalt", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.55, roughnessFactor: 0.44 });
  const M_BOTAN   = scene.addMaterial("mat_botanical", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.80 });
  const M_AMBER   = scene.addMaterial("mat_amber_glow", { baseColorFactor: [1, 1, 1, 1], emissiveFactor: [0.95, 0.56, 0.16], metallicFactor: 0.0, roughnessFactor: 0.28 });
  const M_BRONZE  = scene.addMaterial("mat_bronze_trim", { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.78, roughnessFactor: 0.30 });
  const M_ALAB    = scene.addMaterial("mat_alabaster", { baseColorFactor: [1, 1, 1, 1], emissiveFactor: [0.42, 0.27, 0.11], metallicFactor: 0.04, roughnessFactor: 0.22 });

  // Scene dimensions: 44m X (-22..22), 38m Z (-19..19), 14m Y (0..14)
  const OUTER_W = 44;
  const OUTER_D = 38;
  const WALL_X = 18.5; // Interior enclosure X: -18.5 .. +18.5 (37m)
  const WALL_Z = 15.0; // Interior enclosure Z: -15.0 .. +15.0 (30m)
  const WALL_T = 0.90;
  const WALL_H = 10.6;
  const MEZZ_Y = 4.6;
  const ENT_W = 4.6;   // Main entrance width (>= 2.8m)
  const ENT_H = 5.4;   // Main entrance height (>= 3.4m)
  const VEST_D = 6.0;  // Hollow vestibule depth (+15.0 inward to +9.0, >= 4.8m)

  // Mesh groups matching WORK_QUEUE requiredParts + entrance_main
  const gFloor   = scene.createMeshGroup("Walkable_Floor_Slab_Y0");
  const gWalls   = scene.createMeshGroup("Perimeter_Walls_With_Open_Portals");
  const gCols    = scene.createMeshGroup("Structural_Columns_And_Arches");
  const gMezz    = scene.createMeshGroup("Mezzanine_And_Stair_Core");
  const gRoof    = scene.createMeshGroup("Skylight_Or_Ceiling_Ribs");
  const gFix     = scene.createMeshGroup("Interior_Displays_Benches_Fixtures");
  const gGlow    = scene.createMeshGroup("Warm_Amber_Lighting_Coves");
  const gEnt     = scene.createMeshGroup("entrance_main");

  // -------------------------------------------------------------------------
  // 1. Walkable_Floor_Slab_Y0 (flush base at Y=0.000, raised 0.16m banqueta curbs)
  // -------------------------------------------------------------------------
  {
    const pCan = createPrimPool(gFloor, M_CANTERA, "floor_cantera");
    const pOch = createPrimPool(gFloor, M_OCHRE, "floor_ochre");
    const pTer = createPrimPool(gFloor, M_TERRA, "floor_terra");
    const pIrn = createPrimPool(gFloor, M_IRON, "floor_iron");
    const pBrz = createPrimPool(gFloor, M_BRONZE, "floor_bronze");
    const pAmb = createPrimPool(gFloor, M_AMBER, "floor_tactile");

    // Full footprint base sub-slab strictly resting at Y=0.000 (top at Y=0.020)
    pCan.get(24).addBox(0, 0.010, 0, OUTER_W, 0.020, OUTER_D, shadeColor(C_CANTERA, 0.86), { skipBottom: false });

    // Raised 0.16m concrete/stone banquetas around the chapel exterior (leaving entrance_main approach at Y=0.020)
    const curbH = 0.16;
    // South +Z sidewalk flanks (Calle Cabanas frontage: Z = +15.4 .. +19.0)
    for (const sx of [-1, 1]) {
      pCan.get(24).addBox(sx * 12.6, curbH * 0.5, 17.2, 18.8, curbH, 3.6, shadeColor(C_CANTERA, 0.90));
      // Beveled curb lip facing entrance channel
      pOch.get(24).addBox(sx * 3.16, curbH * 0.45, 17.2, 0.24, curbH * 0.9, 3.6, shadeColor(C_OCHRE, 0.88));
      // Yellow/amber tactile wheelchair corner ramp strips at Z=+18.85 & entrance flanks
      pAmb.get(24).addBox(sx * 3.65, curbH + 0.008, 18.65, 1.30, 0.016, 0.55, shadeColor(C_AMBER, 0.92));
      pAmb.get(24).addBox(sx * 17.5, curbH + 0.008, 18.65, 2.20, 0.016, 0.55, shadeColor(C_AMBER, 0.92));
    }
    // Side exterior walkways (East/West X = ±18.95..±22.0), split around side portals Z=[-2.4,+2.4]
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pCan.get(24).addBox(sx * 20.475, curbH * 0.5, sz * 8.9, 3.05, curbH, 13.0, shadeColor(C_CANTERA, 0.89));
      }
      // Subtle beveled threshold apron at side portal
      pOch.get(24).addBox(sx * 20.475, 0.025, 0, 3.05, 0.05, 4.8, shadeColor(C_OCHRE, 0.85));
    }
    // Rear courtyard terrace (North -Z: Z=-19.0..-15.4), split around North portal X=[-2.4,+2.4]
    for (const sx of [-1, 1]) {
      pCan.get(24).addBox(sx * 12.2, curbH * 0.5, -17.2, 19.6, curbH, 3.6, shadeColor(C_CANTERA, 0.87));
    }
    // Smooth flush tactile mat right in front of entrance_main (X=-3.2..3.2, Z=+15.0..+19.0)
    pOch.get(24).addBox(0, 0.024, 17.0, 6.2, 0.008, 4.0, shadeColor(C_OCHRE, 0.94));
    pAmb.get(24).addBox(0, 0.030, 18.75, 4.8, 0.012, 0.36, shadeColor(C_AMBER, 0.90));

    // Detailed interior stone tile grid at Y=0.022..0.030 (flush walkable)
    const tile = 3.0;
    for (let ix = -5; ix <= 5; ix++) {
      for (let iz = -4; iz <= 4; iz++) {
        const tx = ix * tile;
        const tz = iz * tile;
        if (Math.hypot(tx, tz) < 5.6) continue; // reserve for circular dome medallion
        const isDark = (ix + iz) & 1;
        const pool = isDark ? pOch : pCan;
        const col = isDark ? shadeColor(C_OCHRE, 0.92) : shadeColor(C_CANTERA, 1.0);
        pool.get(24).addBox(tx, 0.024, tz, tile - 0.08, 0.008, tile - 0.08, col, { skipBottom: true });
      }
    }
    // Terracotta runner leading from entrance_main straight through the nave crossing
    pTer.get(24).addBox(0, 0.028, 10.6, 3.4, 0.010, 8.8, shadeColor(C_TERRA, 0.84), { skipBottom: true });
    pTer.get(24).addBox(0, 0.028, -10.6, 3.4, 0.010, 8.8, shadeColor(C_TERRA, 0.84), { skipBottom: true });
    for (const sx of [-1, 1]) {
      pBrz.get(24).addBox(sx * 1.76, 0.030, 10.6, 0.12, 0.012, 8.8, C_BRONZE, { skipBottom: true });
      pBrz.get(24).addBox(sx * 1.76, 0.030, -10.6, 0.12, 0.012, 8.8, C_BRONZE, { skipBottom: true });
    }

    // Central circular compass-rose medallion directly beneath Capilla Mayor dome
    pCan.get(160).addCylinder(0, 0.020, 0, 5.8, 5.8, 0.010, 32, shadeColor(C_CANTERA, 1.02), { capBottom: false });
    pIrn.get(160).addRing(0, 0.024, 0, 4.9, 5.5, 0.010, 32, shadeColor(C_IRON, 0.90));
    pTer.get(160).addRing(0, 0.026, 0, 3.4, 4.85, 0.010, 32, shadeColor(C_TERRA, 0.92));
    pOch.get(160).addRing(0, 0.028, 0, 1.9, 3.35, 0.010, 32, shadeColor(C_OCHRE, 0.96));
    pBrz.get(160).addRing(0, 0.030, 0, 1.72, 1.90, 0.012, 32, C_BRONZE);
    pIrn.get(160).addCylinder(0, 0.026, 0, 1.15, 1.15, 0.012, 24, shadeColor(C_IRON, 0.85), { capBottom: false });
    // 16 compass rays
    for (let i = 0; i < 16; i++) {
      const a = (TAU * i) / 16;
      const rMid = 3.15;
      pBrz.get(24).addBox(
        Math.cos(a) * rMid, 0.032, Math.sin(a) * rMid,
        3.6, 0.012, i % 2 === 0 ? 0.16 : 0.08, C_BRONZE, { yaw: -a, skipBottom: true }
      );
    }
  }

  // -------------------------------------------------------------------------
  // 2. Perimeter_Walls_With_Open_Portals (hollow open portals on all 4 walls)
  // -------------------------------------------------------------------------
  {
    const pCan = createPrimPool(gWalls, M_CANTERA, "walls_cantera");
    const pOch = createPrimPool(gWalls, M_OCHRE, "walls_ochre");
    const pTer = createPrimPool(gWalls, M_TERRA, "walls_mural");
    const pIrn = createPrimPool(gWalls, M_IRON, "walls_iron");
    const pBrz = createPrimPool(gWalls, M_BRONZE, "walls_bronze");
    const pAlab = createPrimPool(gWalls, M_ALAB, "walls_clerestory");

    // SOUTH (+Z) FACADE WALL at Z=+15.0: SPLIT around open entrance_main (X in [-2.3, +2.3], Y in [0, 5.4])
    const sHalfW = (WALL_X - ENT_W * 0.5);
    const sCenterX = ENT_W * 0.5 + sHalfW * 0.5;
    for (const sx of [-1, 1]) {
      pCan.get(24).addBox(sx * sCenterX, WALL_H * 0.5, WALL_Z, sHalfW, WALL_H, WALL_T, shadeColor(C_CANTERA, 0.96));
      // Molded interior & exterior plinth dado
      pOch.get(24).addBox(sx * sCenterX, 0.72, WALL_Z, sHalfW - 0.1, 1.44, WALL_T + 0.16, shadeColor(C_OCHRE, 0.90));
      // Exterior pilaster articulation
      for (const px of [5.8, 10.6, 15.4]) {
        pCan.get(24).addBox(sx * px, WALL_H * 0.5, WALL_Z + WALL_T * 0.5 + 0.22, 0.88, WALL_H, 0.44, shadeColor(C_CANTERA, 0.98));
        pBrz.get(24).addBox(sx * px, WALL_H - 0.6, WALL_Z + WALL_T * 0.5 + 0.46, 0.96, 0.12, 0.12, C_BRONZE);
      }
      // Interior framed mural bays on lower & upper South wall
      addMuralPanel(pCan, pOch, pTer, pBrz, sx * 10.6, 1.65, WALL_Z - WALL_T * 0.5, 4.6, 2.7, "-Z", sx + 1);
      addMuralPanel(pCan, pOch, pTer, pBrz, sx * 10.6, 5.4, WALL_Z - WALL_T * 0.5, 4.6, 3.8, "-Z", sx + 4);
      // Warm clerestory window glow frame on upper facade
      pAlab.get(24).addBox(sx * 14.2, 7.6, WALL_Z + 0.02, 2.2, 2.4, WALL_T + 0.08, C_ALAB);
      pIrn.get(24).addBox(sx * 14.2, 7.6, WALL_Z + WALL_T * 0.5 + 0.08, 2.35, 0.12, 0.12, C_IRON);
    }
    // Upper transom wall ABOVE entrance_main doorway (NEVER blocks Y < ENT_H!)
    const transomH = WALL_H - ENT_H;
    pCan.get(24).addBox(0, ENT_H + transomH * 0.5, WALL_Z, ENT_W + 0.2, transomH, WALL_T, shadeColor(C_CANTERA, 0.98));
    // Sculpted neoclassical pediment crest above the South portal
    pCan.get(40).addGabledRoof(0, WALL_H, WALL_Z + 0.15, 11.4, 2.05, 1.55, shadeColor(C_CANTERA, 0.96), { eaveOverhang: 0.2 });

    // NORTH (-Z) SANCTUARY WALL at Z=-15.0: SPLIT around open rear portal (X in [-1.8, +1.8], Y in [0, 4.4])
    const nEntW = 3.6;
    const nEntH = 4.4;
    const nHalfW = WALL_X - nEntW * 0.5;
    const nCenterX = nEntW * 0.5 + nHalfW * 0.5;
    for (const sx of [-1, 1]) {
      pCan.get(24).addBox(sx * nCenterX, WALL_H * 0.5, -WALL_Z, nHalfW, WALL_H, WALL_T, shadeColor(C_CANTERA, 0.95));
      pOch.get(24).addBox(sx * nCenterX, 0.72, -WALL_Z, nHalfW - 0.1, 1.44, WALL_T + 0.16, shadeColor(C_OCHRE, 0.90));
      addMuralPanel(pCan, pOch, pTer, pBrz, sx * 7.8, 1.8, -WALL_Z + WALL_T * 0.5, 5.2, 3.6, "+Z", sx + 7);
      addMuralPanel(pCan, pOch, pTer, pBrz, sx * 7.8, 5.9, -WALL_Z + WALL_T * 0.5, 5.2, 3.5, "+Z", sx + 10);
      addMuralPanel(pCan, pOch, pTer, pBrz, sx * 14.2, 2.1, -WALL_Z + WALL_T * 0.5, 4.0, 5.8, "+Z", sx + 13);
    }
    pCan.get(24).addBox(0, nEntH + (WALL_H - nEntH) * 0.5, -WALL_Z, nEntW + 0.2, WALL_H - nEntH, WALL_T, shadeColor(C_CANTERA, 0.97));
    // Monumental focal mural above the North sanctuary portal
    addMuralPanel(pCan, pOch, pTer, pBrz, 0, 5.0, -WALL_Z + WALL_T * 0.5, 5.6, 4.4, "+Z", 21);
    pCan.get(160).addArch(0, 0, -WALL_Z, nEntW, nEntH, WALL_T + 0.36, 0.52, 16, shadeColor(C_CANTERA, 0.98));

    // EAST (+X) & WEST (-X) PERIMETER WALLS at X=±18.5: SPLIT around open side portals (Z in [-1.9, +1.9], Y in [0, 4.6])
    const sEntW = 3.8;
    const sEntH = 4.6;
    const eHalfD = WALL_Z - sEntW * 0.5;
    const eCenterZ = sEntW * 0.5 + eHalfD * 0.5;
    for (const sx of [-1, 1]) {
      const wx = sx * WALL_X;
      const inNorm = sx > 0 ? "-X" : "+X";
      for (const sz of [-1, 1]) {
        pCan.get(24).addBox(wx, WALL_H * 0.5, sz * eCenterZ, WALL_T, WALL_H, eHalfD, shadeColor(C_CANTERA, 0.95));
        pOch.get(24).addBox(wx, 0.72, sz * eCenterZ, WALL_T + 0.16, 1.44, eHalfD - 0.1, shadeColor(C_OCHRE, 0.90));
        // Lower & upper mural bays facing inward
        addMuralPanel(pCan, pOch, pTer, pBrz, wx - sx * WALL_T * 0.5, 1.65, sz * 8.4, 4.8, 2.6, inNorm, sx * 3 + sz);
        addMuralPanel(pCan, pOch, pTer, pBrz, wx - sx * WALL_T * 0.5, 5.3, sz * 8.4, 4.8, 3.9, inNorm, sx * 5 + sz);
        // Exterior pilasters
        for (const pz of [5.2, 10.6]) {
          pCan.get(24).addBox(wx + sx * (WALL_T * 0.5 + 0.22), WALL_H * 0.5, sz * pz, 0.44, WALL_H, 0.88, shadeColor(C_CANTERA, 0.98));
        }
        // Upper clerestory alabaster windows
        pAlab.get(24).addBox(wx, 7.6, sz * 12.6, WALL_T + 0.08, 2.4, 2.0, C_ALAB);
      }
      // Transom wall above side portal
      pCan.get(24).addBox(wx, sEntH + (WALL_H - sEntH) * 0.5, 0, WALL_T, WALL_H - sEntH, sEntW + 0.2, shadeColor(C_CANTERA, 0.97));
      pCan.get(160).addArch(wx, 0, 0, sEntW, sEntH, WALL_T + 0.36, 0.52, 16, shadeColor(C_CANTERA, 0.98), { yaw: Math.PI * 0.5 });
      addMuralPanel(pCan, pOch, pTer, pBrz, wx - sx * WALL_T * 0.5, 5.2, 0, 4.2, 3.8, inNorm, sx * 17);
    }

    // Continuous perimeter exterior & interior crown cornices
    pCan.get(120).addCorniceProfile(0, WALL_H - 0.55, WALL_Z + WALL_T * 0.5, WALL_X * 2 + 1.2, 0.58, null, shadeColor(C_CANTERA, 0.94));
    pCan.get(120).addCorniceProfile(0, WALL_H - 0.55, -WALL_Z - WALL_T * 0.5, WALL_X * 2 + 1.2, 0.58, null, shadeColor(C_CANTERA, 0.94), { yaw: Math.PI });
    pCan.get(120).addCorniceProfile(WALL_X + WALL_T * 0.5, WALL_H - 0.55, 0, WALL_Z * 2 + 1.2, 0.58, null, shadeColor(C_CANTERA, 0.94), { yaw: Math.PI * 0.5 });
    pCan.get(120).addCorniceProfile(-WALL_X - WALL_T * 0.5, WALL_H - 0.55, 0, WALL_Z * 2 + 1.2, 0.58, null, shadeColor(C_CANTERA, 0.94), { yaw: -Math.PI * 0.5 });
  }

  // -------------------------------------------------------------------------
  // 3. entrance_main (TRUE OPEN walkable portal + vestibule, depth 6.0m >= 4.8m)
  // -------------------------------------------------------------------------
  {
    const pCan = createPrimPool(gEnt, M_CANTERA, "ent_cantera");
    const pOch = createPrimPool(gEnt, M_OCHRE, "ent_ochre");
    const pBrz = createPrimPool(gEnt, M_BRONZE, "ent_bronze");
    const pIrn = createPrimPool(gEnt, M_IRON, "ent_iron");
    const pAlab = createPrimPool(gEnt, M_ALAB, "ent_alab");
    const pAmb = createPrimPool(gEnt, M_AMBER, "ent_amber");

    // Outer sculpted neoclassical portal surround at Z=+15.0 (strictly outside X in [-2.3, +2.3], Y in [0, 5.4])
    for (const sx of [-1, 1]) {
      // Paired fluted jamb columns flanking the doorway
      addNeoclassicalColumn(pCan, pBrz, sx * 3.05, 0.02, WALL_Z + 0.95, 5.65, 0.34, 16);
      // Molded inner jamb cheek walls framing the hollow opening
      pCan.get(24).addBox(sx * (ENT_W * 0.5 + 0.24), ENT_H * 0.5, WALL_Z, 0.48, ENT_H, WALL_T + 0.52, shadeColor(C_CANTERA, 0.97));
      // Decorative bronze entrance sconce lanterns
      const lx = sx * 3.05;
      pIrn.get(24).addBox(lx, 3.35, WALL_Z + 1.38, 0.14, 0.12, 0.34, C_IRON);
      pAlab.get(40).addCylinder(lx, 3.42, WALL_Z + 1.52, 0.14, 0.18, 0.36, 8, C_ALAB);
      pAmb.get(32).addSphere(lx, 3.60, WALL_Z + 1.52, 0.08, 0.11, 0.08, 5, 6, C_AMBER);
      pBrz.get(32).addCylinder(lx, 3.78, WALL_Z + 1.52, 0.20, 0.05, 0.16, 8, C_BRONZE);
    }

    // Semicircular outer archway lintel cleanly above Y=ENT_H
    pCan.get(160).addArch(0, 0, WALL_Z + 0.08, ENT_W, ENT_H, WALL_T + 0.65, 0.46, 20, shadeColor(C_CANTERA, 0.99));

    // Projecting marquee canopy over the Calle Cabanas entrance (Z=+15.0 .. +17.4, Y=5.75..6.45)
    pCan.get(24).addBox(0, 6.08, WALL_Z + 1.25, 8.2, 0.46, 2.55, shadeColor(C_CANTERA, 0.96));
    pOch.get(24).addBox(0, 5.82, WALL_Z + 1.20, 7.6, 0.12, 2.25, shadeColor(C_OCHRE, 0.92));
    pBrz.get(24).addBox(0, 6.34, WALL_Z + 1.28, 8.36, 0.09, 2.66, C_BRONZE);
    // Underside warm canopy strip
    pAmb.get(24).addBox(0, 5.75, WALL_Z + 1.55, 5.4, 0.04, 0.18, C_AMBER);

    // Hollow walkable interior vestibule walls & coffered soffit (Z=+15.0 inward to +9.0, 6.0m deep!)
    for (const sx of [-1, 1]) {
      // Inner vestibule piers at Z=+9.0 keeping clear 4.6m corridor
      pCan.get(24).addBox(sx * 2.58, 2.85, WALL_Z - VEST_D, 0.56, 5.7, 0.62, shadeColor(C_CANTERA, 0.95));
      // Low carved vestibule side wainscot rail (outside X=+-2.3)
      pOch.get(24).addBox(sx * 2.58, 0.65, WALL_Z - VEST_D * 0.5, 0.44, 1.30, VEST_D - 0.6, shadeColor(C_OCHRE, 0.90));
    }
    // Vestibule overhead coffered ceiling canopy at Y=5.65..6.10 (completely clear headroom >= 5.4m)
    pCan.get(24).addBox(0, 5.86, WALL_Z - VEST_D * 0.5, 5.8, 0.40, VEST_D + 0.2, shadeColor(C_CANTERA, 0.94));
    for (let i = 0; i < 3; i++) {
      const bz = WALL_Z - 1.0 - i * 2.0;
      pOch.get(24).addBox(0, 5.64, bz, 4.9, 0.12, 0.28, shadeColor(C_OCHRE, 0.92));
      pAmb.get(24).addBox(0, 5.63, bz + 0.85, 3.8, 0.04, 0.14, shadeColor(C_AMBER, 0.92));
    }
  }

  // -------------------------------------------------------------------------
  // 4. Structural_Columns_And_Arches (monumental cruciform nave colonnade)
  // -------------------------------------------------------------------------
  {
    const pCan = createPrimPool(gCols, M_CANTERA, "cols_cantera");
    const pOch = createPrimPool(gCols, M_OCHRE, "cols_ochre");
    const pBrz = createPrimPool(gCols, M_BRONZE, "cols_bronze");

    // 4 monumental crossing piers supporting the central Capilla Mayor dome drum
    const crossP = 6.2;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = sx * crossP;
        const pz = sz * crossP;
        // Pier core + plinth + molded cap
        pCan.get(24).addBox(px, 4.5, pz, 1.95, 9.0, 1.95, shadeColor(C_CANTERA, 0.95));
        pOch.get(24).addBox(px, 0.55, pz, 2.38, 1.10, 2.38, shadeColor(C_OCHRE, 0.90));
        pCan.get(24).addBox(px, 8.75, pz, 2.42, 0.52, 2.42, shadeColor(C_CANTERA, 0.98));
        pBrz.get(24).addBox(px, 8.42, pz, 2.20, 0.10, 2.20, C_BRONZE);
        // Engaged fluted corner columns facing the crossing
        addNeoclassicalColumn(pCan, pBrz, px - sx * 0.95, 0.02, pz - sz * 0.25, 8.5, 0.36, 16);
        addNeoclassicalColumn(pCan, pBrz, px - sx * 0.25, 0.02, pz - sz * 0.95, 8.5, 0.36, 16);
      }
    }

    // 4 grand semicircular triumphal arches spanning the central crossing
    const archSpan = crossP * 2 - 1.95;
    pCan.get(200).addArch(0, 4.6, crossP, archSpan, 4.55, 1.55, 0.72, 22, shadeColor(C_CANTERA, 0.98));
    pCan.get(200).addArch(0, 4.6, -crossP, archSpan, 4.55, 1.55, 0.72, 22, shadeColor(C_CANTERA, 0.98));
    pCan.get(200).addArch(crossP, 4.6, 0, archSpan, 4.55, 1.55, 0.72, 22, shadeColor(C_CANTERA, 0.98), { yaw: Math.PI * 0.5 });
    pCan.get(200).addArch(-crossP, 4.6, 0, archSpan, 4.55, 1.55, 0.72, 22, shadeColor(C_CANTERA, 0.98), { yaw: Math.PI * 0.5 });

    // Nave fluted colonnade rows (North/South arms along X=±6.2, East/West arms along Z=±6.2)
    for (const sx of [-1, 1]) {
      for (const pz of [-11.4, 11.4]) {
        addNeoclassicalColumn(pCan, pBrz, sx * crossP, 0.02, pz, 8.35, 0.44, 16);
      }
      // Side aisle arcades running parallel to outer walls
      pCan.get(400).addArcadeRow(sx * 12.6, 0.02, -9.6, 2, 4.6, 7.6, 0.85, 0.62, shadeColor(C_CANTERA, 0.96), { yaw: Math.PI * 0.5 });
      pCan.get(400).addArcadeRow(sx * 12.6, 0.02, 5.0, 2, 4.6, 7.6, 0.85, 0.62, shadeColor(C_CANTERA, 0.96), { yaw: Math.PI * 0.5 });
    }
    for (const sz of [-1, 1]) {
      for (const px of [-11.4, -15.4, 11.4, 15.4]) {
        addNeoclassicalColumn(pCan, pBrz, px, 0.02, sz * crossP, 8.35, 0.42, 16);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 5. Mezzanine_And_Stair_Core (upper viewing galleries + open twin stairs)
  // -------------------------------------------------------------------------
  {
    const pCan = createPrimPool(gMezz, M_CANTERA, "mezz_cantera");
    const pOch = createPrimPool(gMezz, M_OCHRE, "mezz_ochre");
    const pIrn = createPrimPool(gMezz, M_IRON, "mezz_iron");
    const pBrz = createPrimPool(gMezz, M_BRONZE, "mezz_bronze");

    const deckT = 0.34;
    const deckW = 3.2;

    // West & East upper viewing galleries along X=±16.4 (leaving side portal center open overhead)
    for (const sx of [-1, 1]) {
      const gx = sx * (WALL_X - WALL_T * 0.5 - deckW * 0.5);
      pCan.get(24).addBox(gx, MEZZ_Y - deckT * 0.5, 0, deckW, deckT, 28.4, shadeColor(C_CANTERA, 0.94));
      pOch.get(24).addBox(gx, MEZZ_Y - deckT - 0.08, 0, deckW - 0.2, 0.16, 28.2, shadeColor(C_OCHRE, 0.90));
      // Inner edge balustrade facing central dome
      const innerX = sx * (WALL_X - WALL_T * 0.5 - deckW + 0.16);
      addBalusterRailing(pCan, pBrz, innerX, -14.0, innerX, 11.0, MEZZ_Y, 1.04);
      // Support brackets/corbels underneath mezzanine
      for (const bz of [-11.5, -7.2, -3.2, 3.2, 7.2, 11.5]) {
        pCan.get(24).addBox(sx * (WALL_X - WALL_T * 0.5 - deckW * 0.45), MEZZ_Y - 0.58, bz, deckW * 0.85, 0.46, 0.32, shadeColor(C_CANTERA, 0.92));
      }
      // South corner mezzanine wings flanking the open entrance vestibule (X from ±4.8 to ±14.8)
      pCan.get(24).addBox(sx * 9.8, MEZZ_Y - deckT * 0.5, 13.0, 10.0, deckT, 3.1, shadeColor(C_CANTERA, 0.94));
      addBalusterRailing(pCan, pBrz, sx * 4.9, 11.55, sx * 14.8, 11.55, MEZZ_Y, 1.04);
      // Short wing cap guardrail framing vestibule opening
      addBalusterRailing(pCan, pBrz, sx * 4.9, 11.55, sx * 4.9, 14.4, MEZZ_Y, 1.04);
    }

    // Two monumental open-riser stone & bronze staircases in SW & SE corners (Y=0 -> 4.6m)
    const steps = 18;
    const stairZ0 = 1.6;
    const stairZ1 = 11.0;
    const run = (stairZ1 - stairZ0) / steps;
    const rise = MEZZ_Y / steps;
    for (const sx of [-1, 1]) {
      const stairX = sx * 14.9;
      for (let i = 0; i < steps; i++) {
        const yTop = (i + 1) * rise;
        const zc = stairZ0 + (i + 0.5) * run;
        // Tread + subtle nosing
        pCan.get(24).addBox(stairX, yTop - 0.06, zc, 2.05, 0.12, run + 0.06, shadeColor(C_CANTERA, 0.96));
        pBrz.get(24).addBox(stairX, yTop - 0.015, zc - run * 0.45, 2.02, 0.03, 0.05, C_BRONZE);
      }
      // Twin diagonal steel/iron stringers
      const diagLen = Math.hypot(stairZ1 - stairZ0, MEZZ_Y);
      const midZ = (stairZ0 + stairZ1) * 0.5;
      const midY = MEZZ_Y * 0.5 - 0.18;
      for (const lx of [-0.95, 0.95]) {
        const p0 = [stairX + lx, 0.18, stairZ0];
        const p1 = [stairX + lx, MEZZ_Y - 0.12, stairZ1];
        pIrn.get(32).addTube([p0, p1], 0.09, 8, C_IRON);
        // Tubular bronze handrail parallel above stringer
        const h0 = [stairX + lx, 1.06, stairZ0];
        const h1 = [stairX + lx, MEZZ_Y + 0.96, stairZ1];
        pBrz.get(32).addTube([h0, h1], 0.045, 8, C_BRONZE);
        // Vertical handrail stanchions
        for (let k = 0; k <= 6; k++) {
          const t = k / 6;
          const pz = stairZ0 + (stairZ1 - stairZ0) * t;
          const py0 = t * MEZZ_Y;
          pIrn.get(24).addCylinder(stairX + lx, py0, pz, 0.032, 0.032, 0.98, 6, C_IRON);
        }
      }
      // Bottom landing plinth
      pOch.get(24).addBox(stairX, 0.06, stairZ0 - 0.65, 2.4, 0.12, 1.3, shadeColor(C_OCHRE, 0.92));
      void diagLen;
      void midZ;
      void midY;
    }
  }

  // -------------------------------------------------------------------------
  // 6. Skylight_Or_Ceiling_Ribs (coffered vaults + Orozco mural dome cupola to Y=14.0m)
  // -------------------------------------------------------------------------
  {
    const pCan = createPrimPool(gRoof, M_CANTERA, "roof_cantera");
    const pOch = createPrimPool(gRoof, M_OCHRE, "roof_ochre");
    const pTer = createPrimPool(gRoof, M_TERRA, "roof_mural_dome");
    const pIrn = createPrimPool(gRoof, M_IRON, "roof_iron");
    const pBrz = createPrimPool(gRoof, M_BRONZE, "roof_bronze");
    const pAlab = createPrimPool(gRoof, M_ALAB, "roof_skylight");

    // Flat outer azotea parapet deck sealing perimeter aisle roofs around crossing
    for (const sx of [-1, 1]) {
      pCan.get(24).addBox(sx * 12.6, 10.65, 0, 12.6, 0.42, 30.8, shadeColor(C_CANTERA, 0.90));
      pTer.get(24).addBox(sx * 12.6, 10.90, 0, 12.4, 0.08, 30.6, shadeColor(C_TERRA, 0.80));
    }
    for (const sz of [-1, 1]) {
      pCan.get(24).addBox(0, 10.65, sz * 10.8, 12.8, 0.42, 9.2, shadeColor(C_CANTERA, 0.90));
      pTer.get(24).addBox(0, 10.90, sz * 10.8, 12.6, 0.08, 9.0, shadeColor(C_TERRA, 0.80));
    }

    // Coffered ceiling ribs over the four nave arms (underside at Y=10.35)
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const rz = sz * (7.2 + i * 2.2);
        pOch.get(24).addBox(0, 10.22, rz, 12.2, 0.42, 0.36, shadeColor(C_OCHRE, 0.95));
        pBrz.get(24).addBox(0, 9.99, rz, 12.0, 0.05, 0.14, C_BRONZE);
      }
    }
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const rx = sx * (7.2 + i * 2.4);
        pOch.get(24).addBox(rx, 10.22, 0, 0.36, 0.42, 12.2, shadeColor(C_OCHRE, 0.95));
        pBrz.get(24).addBox(rx, 9.99, 0, 0.14, 0.05, 12.0, C_BRONZE);
      }
      // Side aisle recessed coffer beam grids
      for (let iz = -12; iz <= 12; iz += 4) {
        pCan.get(24).addBox(sx * 12.6, 10.26, iz, 11.4, 0.36, 0.32, shadeColor(C_CANTERA, 0.93));
      }
    }

    // Iconic Capilla Mayor Cylindrical Drum (Y = 8.9 .. 11.2m, radius = 6.0m)
    const drumR = 6.0;
    const drumY0 = 8.9;
    const drumH = 2.3;
    pCan.get(220).addRing(0, drumY0, 0, drumR - 0.55, drumR + 0.45, drumH, 32, shadeColor(C_CANTERA, 0.96));
    pOch.get(220).addRing(0, drumY0 - 0.25, 0, drumR - 0.85, drumR + 0.65, 0.32, 32, shadeColor(C_OCHRE, 0.94));
    pBrz.get(220).addRing(0, drumY0 + drumH - 0.12, 0, drumR - 0.65, drumR + 0.58, 0.14, 32, C_BRONZE);

    // 16 drum clerestory alabaster arched windows + engaged colonnettes
    for (let i = 0; i < 16; i++) {
      const a = (TAU * i) / 16;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const yaw = -a;
      pAlab.get(24).addBox(ca * (drumR - 0.05), drumY0 + drumH * 0.52, sa * (drumR - 0.05), 1.05, 1.42, 0.92, C_ALAB, { yaw });
      const ax = a + TAU / 32;
      pCan.get(40).addCylinder(Math.cos(ax) * (drumR + 0.46), drumY0, Math.sin(ax) * (drumR + 0.46), 0.16, 0.14, drumH, 8, shadeColor(C_CANTERA, 0.98));
    }

    // Grand Hemispherical Dome Shell (inner mural dome: "El Hombre de Fuego" inspired warm gradient!)
    const domeBaseY = drumY0 + drumH; // 11.2m
    const domeRise = 2.15;            // crown at 13.35m (lantern oculus up to 14.00m)
    const domeSegU = 40;
    const domeSegV = 16;
    // Inner fresco shell (facing DOWN into the chapel)
    addPatch(
      pTer, domeSegU, domeSegV,
      (u, v) => {
        const phi = u * TAU;
        const theta = v * (Math.PI * 0.43); // leave open central oculus ring
        const r = (drumR - 0.48) * Math.cos(theta);
        const y = domeBaseY + domeRise * Math.sin(theta);
        return [Math.cos(phi) * r, y, Math.sin(phi) * r];
      },
      (u, v) => {
        // Swirling fiery Orozco mural vortex ascending toward the bright amber oculus
        const swirl = 0.5 + 0.5 * Math.sin(u * TAU * 4.0 + v * 7.2);
        const figure = 0.5 + 0.5 * Math.cos(u * TAU * 3.0 - v * 4.5);
        const base = mixCol(C_IRON, C_TERRA, clamp(0.25 + v * 0.65 + swirl * 0.28, 0, 1));
        const mid = mixCol(base, C_OCHRE, figure * 0.52);
        return mixCol(mid, C_AMBER, Math.pow(v, 1.55) * 0.92 + swirl * 0.16);
      },
      { flip: true, aoStrength: 0.08, uvScaleU: 4.0, uvScaleV: 2.0 }
    );
    // Outer protective stone dome shell (facing UP/OUT)
    addPatch(
      pCan, domeSegU, domeSegV,
      (u, v) => {
        const phi = u * TAU;
        const theta = v * (Math.PI * 0.43);
        const r = (drumR + 0.35) * Math.cos(theta);
        const y = domeBaseY + (domeRise + 0.28) * Math.sin(theta);
        return [Math.cos(phi) * r, y, Math.sin(phi) * r];
      },
      (u, v) => mixCol(shadeColor(C_TERRA, 0.88), shadeColor(C_CANTERA, 0.96), v * 0.5),
      { flip: false, aoStrength: 0.18, uvScaleU: 4.0, uvScaleV: 2.0 }
    );

    // 16 radial sculpted interior dome ribs + exterior stone ribs
    for (let i = 0; i < 16; i++) {
      const phi = (TAU * i) / 16;
      const innerPts = [];
      for (let k = 0; k <= 8; k++) {
        const theta = (k / 8) * Math.PI * 0.42;
        const r = (drumR - 0.52) * Math.cos(theta);
        const y = domeBaseY + domeRise * Math.sin(theta);
        innerPts.push([Math.cos(phi) * r, y, Math.sin(phi) * r]);
      }
      pBrz.get(120).addTube(innerPts, 0.075, 6, C_BRONZE);
    }

    // Central Cupola Oculus Lantern crowning strictly at maxY = 14.000m
    pIrn.get(120).addRing(0, 13.20, 0, 1.15, 1.62, 0.28, 24, C_IRON);
    pAlab.get(120).addCylinder(0, 13.38, 0, 1.24, 1.24, 0.36, 24, C_ALAB);
    pCan.get(120).addCylinder(0, 13.70, 0, 1.48, 0.18, 0.30, 24, shadeColor(C_CANTERA, 0.95));
  }

  // -------------------------------------------------------------------------
  // 7. Interior_Displays_Benches_Fixtures (benches, lecterns, urns, planters)
  // -------------------------------------------------------------------------
  {
    const pCan = createPrimPool(gFix, M_CANTERA, "fix_cantera");
    const pOch = createPrimPool(gFix, M_OCHRE, "fix_ochre");
    const pTer = createPrimPool(gFix, M_TERRA, "fix_wood_terra");
    const pIrn = createPrimPool(gFix, M_IRON, "fix_iron");
    const pBrz = createPrimPool(gFix, M_BRONZE, "fix_bronze");
    const pBot = createPrimPool(gFix, M_BOTAN, "fix_botanical");
    const pAmb = createPrimPool(gFix, M_AMBER, "fix_amber");

    // Iconic central circular viewing bench beneath the dome so visitors look straight up at the mural
    const ringR = 2.85;
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6 + TAU / 12;
      const bx = Math.cos(a) * ringR;
      const bz = Math.sin(a) * ringR;
      addMuseumBench(pCan, pTer, pBrz, bx, 0.028, bz, 2.2, -a + Math.PI * 0.5);
    }

    // Nave & side aisle viewing benches (strictly outside central entrance walkway X=±2.3)
    for (const sx of [-1, 1]) {
      addMuseumBench(pCan, pTer, pBrz, sx * 9.6, 0.028, -9.2, 3.0, 0);
      addMuseumBench(pCan, pTer, pBrz, sx * 9.6, 0.028, 9.2, 3.0, 0);
      addMuseumBench(pCan, pTer, pBrz, sx * 10.6, 0.028, -3.4, 2.6, Math.PI * 0.5);
      addMuseumBench(pCan, pTer, pBrz, sx * 10.6, 0.028, 3.4, 2.6, Math.PI * 0.5);
    }

    // Interpretive museum lecterns facing the central dome & mural walls
    addLectern(pIrn, pBrz, pAmb, -4.4, 0.028, 6.2, -0.5);
    addLectern(pIrn, pBrz, pAmb, 4.4, 0.028, 6.2, 0.5);
    addLectern(pIrn, pBrz, pAmb, -4.4, 0.028, -6.2, Math.PI + 0.5);
    addLectern(pIrn, pBrz, pAmb, 4.4, 0.028, -6.2, Math.PI - 0.5);

    // Classical pedestal urns flanking the crossing piers and entrance vestibule
    for (const [ux, uz] of [[-4.8, 12.8], [4.8, 12.8], [-4.8, -12.8], [4.8, -12.8]]) {
      pCan.get(24).addBox(ux, 0.58, uz, 0.86, 1.12, 0.86, shadeColor(C_CANTERA, 0.96));
      pOch.get(24).addBox(ux, 1.18, uz, 0.98, 0.12, 0.98, shadeColor(C_OCHRE, 0.95));
      pBrz.get(160).addLathe(ux, 1.24, uz, [
        [0.02, 0.0], [0.24, 0.02], [0.16, 0.18], [0.34, 0.48], [0.36, 0.72], [0.22, 0.86], [0.30, 0.96],
      ], 16, C_BRONZE);
    }

    // Museum perimeter stanchions & velvet-terracotta rope barriers along North & South mural walls
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const zBar = sz * 13.4;
        const posts = [sx * 6.8, sx * 9.8, sx * 12.8];
        for (const px of posts) {
          pBrz.get(32).addCylinder(px, 0.028, zBar, 0.16, 0.16, 0.04, 10, C_BRONZE);
          pBrz.get(32).addCylinder(px, 0.068, zBar, 0.028, 0.028, 0.86, 8, C_BRONZE);
          pBrz.get(32).addSphere(px, 0.95, zBar, 0.055, 0.055, 0.055, 6, 8, C_BRONZE);
        }
        for (let i = 0; i < posts.length - 1; i++) {
          const pts = [];
          for (let k = 0; k <= 6; k++) {
            const t = k / 6;
            const px = posts[i] + (posts[i + 1] - posts[i]) * t;
            const sag = Math.sin(t * Math.PI) * 0.22;
            pts.push([px, 0.86 - sag, zBar]);
          }
          pTer.get(80).addTube(pts, 0.025, 6, shadeColor(C_TERRA, 0.90));
        }
      }
    }

    // Exterior Calle Cabanas sidewalk planters with warm botanical agave/trees (off-asphalt!)
    for (const sx of [-1, 1]) {
      for (const px of [7.2, 13.8]) {
        const pz = 17.2;
        pCan.get(24).addBox(sx * px, 0.42, pz, 1.45, 0.54, 1.45, shadeColor(C_CANTERA, 0.94));
        pOch.get(24).addBox(sx * px, 0.68, pz, 1.24, 0.06, 1.24, shadeColor(C_IRON, 0.82));
        // Stylized agave rosette blades (zero blue, deep botanical green)
        for (let b = 0; b < 10; b++) {
          const ba = (TAU * b) / 10;
          const bx = sx * px + Math.cos(ba) * 0.28;
          const bz = pz + Math.sin(ba) * 0.28;
          pBot.get(24).addBox(bx, 1.02, bz, 0.52, 0.68, 0.14, shadeColor(C_BOTAN, 0.88 + (b % 2) * 0.12), { yaw: -ba });
        }
      }
      // Subtle courtyard corner tree clusters inside rear raised plaza planters
      pCan.get(24).addBox(sx * 16.2, 0.36, -17.2, 2.2, 0.42, 2.2, shadeColor(C_CANTERA, 0.92));
      pBot.get(240).addTreeCluster(sx * 16.2, 0.56, -17.2, 2, 1.6, 3.6, shadeColor(C_IRON, 0.86), C_BOTAN);
    }

    // Exterior bollards framing Calle Cabanas entrance apron
    for (const sx of [-1, 1]) {
      for (const bx of [3.55, 5.2, 10.6, 16.4]) {
        pIrn.get(40).addCylinder(sx * bx, 0.16, 18.2, 0.10, 0.09, 0.82, 10, C_IRON);
        pBrz.get(40).addCylinder(sx * bx, 0.98, 18.2, 0.105, 0.105, 0.05, 10, C_BRONZE);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 8. Warm_Amber_Lighting_Coves (recessed warm-amber coves + chandeliers + uplights)
  // -------------------------------------------------------------------------
  {
    const pIrn = createPrimPool(gGlow, M_IRON, "glow_iron");
    const pBrz = createPrimPool(gGlow, M_BRONZE, "glow_bronze");
    const pAmb = createPrimPool(gGlow, M_AMBER, "glow_amber");
    const pAlab = createPrimPool(gGlow, M_ALAB, "glow_alab");

    // Continuous circular indirect warm-amber lighting cove around the dome drum base
    pAmb.get(220).addRing(0, 8.95, 0, 5.38, 5.56, 0.12, 32, C_AMBER);
    pAmb.get(220).addRing(0, 11.12, 0, 5.42, 5.58, 0.10, 32, shadeColor(C_AMBER, 0.96));

    // Perimeter indirect warm-amber cornice light strips (interior walls)
    pAmb.get(24).addBox(0, 9.15, WALL_Z - 0.56, 35.0, 0.10, 0.14, C_AMBER);
    pAmb.get(24).addBox(0, 9.15, -WALL_Z + 0.56, 35.0, 0.10, 0.14, C_AMBER);
    pAmb.get(24).addBox(WALL_X - 0.56, 9.15, 0, 0.14, 0.10, 28.0, C_AMBER);
    pAmb.get(24).addBox(-WALL_X + 0.56, 9.15, 0, 0.14, 0.10, 28.0, C_AMBER);

    // Mezzanine underside warm-amber linear coves
    for (const sx of [-1, 1]) {
      pAmb.get(24).addBox(sx * 15.2, MEZZ_Y - 0.36, 0, 0.12, 0.06, 26.8, shadeColor(C_AMBER, 0.90));
      pAmb.get(24).addBox(sx * 9.8, MEZZ_Y - 0.36, 11.65, 9.4, 0.06, 0.12, shadeColor(C_AMBER, 0.90));
    }

    // 4 suspended wrought-iron & alabaster neoclassical ring chandeliers in the nave arms
    addChandelier(pIrn, pBrz, pAmb, pAlab, 0, 10.2, 9.2, 2.55, 1.38, 8);
    addChandelier(pIrn, pBrz, pAmb, pAlab, 0, 10.2, -9.2, 2.55, 1.38, 8);
    addChandelier(pIrn, pBrz, pAmb, pAlab, 9.6, 10.2, 0, 2.55, 1.38, 8);
    addChandelier(pIrn, pBrz, pAmb, pAlab, -9.6, 10.2, 0, 2.55, 1.38, 8);

    // Floor-mounted warm uplight bollards aimed toward crossing piers and mural bays
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addUplightBollard(pIrn, pBrz, pAmb, sx * 7.8, 0.028, sz * 7.8);
        addUplightBollard(pIrn, pBrz, pAmb, sx * 16.9, 0.028, sz * 8.4);
      }
    }
  }

  // Assemble hierarchical glTF node tree matching WORK_QUEUE requiredParts verbatim
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const partMap = {
    Walkable_Floor_Slab_Y0: gFloor,
    Perimeter_Walls_With_Open_Portals: gWalls,
    Structural_Columns_And_Arches: gCols,
    Mezzanine_And_Stair_Core: gMezz,
    Skylight_Or_Ceiling_Ribs: gRoof,
    Interior_Displays_Benches_Fixtures: gFix,
    Warm_Amber_Lighting_Coves: gGlow,
  };

  const childNodes = [];
  for (const partName of entry.requiredParts) {
    if (partName === rootName) continue;
    const grp = partMap[partName];
    if (!grp) throw new Error(`Missing mesh group for required part: ${partName}`);
    childNodes.push(scene.addNode({ name: partName, mesh: grp.index }));
  }
  if (!entry.requiredParts.includes("entrance_main")) {
    childNodes.push(scene.addNode({ name: "entrance_main", mesh: gEnt.index }));
  }

  scene.addNode({
    name: rootName,
    children: childNodes,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
  });

  return { scene, rootName, entW: ENT_W, entH: ENT_H, vestD: VEST_D, facadeZ: WALL_Z };
}

function main() {
  const entry = loadQueueEntry(SHARD_ID);
  const { scene, rootName, entW, entH, vestD, facadeZ } = buildScene(entry);

  const outGlbPath = path.resolve(__dirname, entry.glbFile);
  const stats = scene.writeGlb(outGlbPath);

  const parts = entry.requiredParts.includes("entrance_main")
    ? [...entry.requiredParts]
    : [...entry.requiredParts, "entrance_main"];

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
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: {
      widthX: Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(4)),
      heightY: Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(4)),
      depthZ: Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(4)),
    },
    uiAccentHex: entry.uiAccentHex,
    parts,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: facadeZ,
        widthM: entW,
        heightM: entH,
        hollowDepthM: vestD,
      },
    ],
    stats: {
      bytes: stats.bytes,
      kb: Number((stats.bytes / 1024).toFixed(2)),
      vertices: stats.vertices,
      triangles: stats.triangles,
      nodes: stats.nodes,
      meshes: stats.meshes,
      materials: stats.materials,
      bboxMin: stats.bboxMin.map((v) => Number(v.toFixed(4))),
      bboxMax: stats.bboxMax.map((v) => Number(v.toFixed(4))),
    },
  };

  const manifestPath = path.resolve(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");

  console.log(
    `Built ${entry.id} (${rootName}): ${manifest.stats.triangles} tris, ${manifest.stats.vertices} verts, ` +
    `${manifest.stats.kb} KB, nodes=${manifest.stats.nodes}, minY=${manifest.stats.bboxMin[1]}, maxY=${manifest.stats.bboxMax[1]}`
  );
}

main();
