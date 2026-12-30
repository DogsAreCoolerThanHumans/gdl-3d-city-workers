#!/usr/bin/env node
/**
 * Wave-5 Landmark Shard Builder: L67
 * Parque Metropolitano Torre Roja Mirador (Zapopan / Guadalajara)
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
const SHARD_ID = "L67";
const BUILDER_NAME = "build_L67.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Beethoven";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const list = Array.isArray(raw) ? raw : (raw.shards ?? []);
  const entry = list.find((s) => s && s.id === id);
  if (!entry) {
    throw new Error(`Shard ${id} not found in WORK_QUEUE.json`);
  }
  return entry;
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
 * Add an oriented rectangular box/strut connecting p0 -> p1 with cross-section (w, h).
 */
function addStrut(pool, p0, p1, w, h, rgba, opts = {}) {
  const mb = pool.get(32);
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return;
  const fx = dx / len, fy = dy / len, fz = dz / len;
  const upRef = Math.abs(fy) > 0.92 ? [1, 0, 0] : [0, 1, 0];
  let rx = fy * upRef[2] - fz * upRef[1];
  let ry = fz * upRef[0] - fx * upRef[2];
  let rz = fx * upRef[1] - fy * upRef[0];
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl; ry /= rl; rz /= rl;
  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;

  const hw = w * 0.5;
  const hh = h * 0.5;
  const corner = (base, sx, sy) => [
    base[0] + rx * sx + ux * sy,
    base[1] + ry * sx + uy * sy,
    base[2] + rz * sx + uz * sy,
  ];
  const a0 = corner(p0, -hw, -hh);
  const a1 = corner(p0, hw, -hh);
  const a2 = corner(p0, hw, hh);
  const a3 = corner(p0, -hw, hh);
  const b0 = corner(p1, -hw, -hh);
  const b1 = corner(p1, hw, -hh);
  const b2 = corner(p1, hw, hh);
  const b3 = corner(p1, -hw, hh);

  mb.addFlatQuad(a0, a1, b1, b0, shadeColor(rgba, 0.90), opts);
  mb.addFlatQuad(a1, a2, b2, b1, rgba, opts);
  mb.addFlatQuad(a2, a3, b3, b2, shadeColor(rgba, 1.04), opts);
  mb.addFlatQuad(a3, a0, b0, b3, shadeColor(rgba, 0.94), opts);
  mb.addFlatQuad(a3, a2, a1, a0, shadeColor(rgba, 0.85), opts);
  mb.addFlatQuad(b0, b1, b2, b3, shadeColor(rgba, 0.98), opts);
}

/**
 * Add an extruded hollow ring segment or curved parapet strip using radial quads.
 */
function addArcBand(pool, cx, y0, cz, rIn, rOut, h, a0, a1, segs, rgba, opts = {}) {
  const n = Math.max(4, segs);
  const mb = pool.get((n + 1) * 16);
  const y1 = y0 + h;
  for (let i = 0; i < n; i++) {
    const t0 = a0 + ((a1 - a0) * i) / n;
    const t1 = a0 + ((a1 - a0) * (i + 1)) / n;
    const c0 = Math.cos(t0), s0 = Math.sin(t0);
    const c1 = Math.cos(t1), s1 = Math.sin(t1);

    const o0b = [cx + rOut * c0, y0, cz + rOut * s0];
    const o1b = [cx + rOut * c1, y0, cz + rOut * s1];
    const o1t = [cx + rOut * c1, y1, cz + rOut * s1];
    const o0t = [cx + rOut * c0, y1, cz + rOut * s0];

    const i0b = [cx + rIn * c0, y0, cz + rIn * s0];
    const i1b = [cx + rIn * c1, y0, cz + rIn * s1];
    const i1t = [cx + rIn * c1, y1, cz + rIn * s1];
    const i0t = [cx + rIn * c0, y1, cz + rIn * s0];

    // Outer face
    mb.addFlatQuad(o0b, o0t, o1t, o1b, rgba, opts);
    // Inner face
    mb.addFlatQuad(i1b, i1t, i0t, i0b, shadeColor(rgba, 0.90), opts);
    // Top face
    mb.addFlatQuad(o0t, i0t, i1t, o1t, shadeColor(rgba, 1.04), opts);
    // Bottom face
    if (!opts.skipBottom) {
      mb.addFlatQuad(i0b, o0b, o1b, i1b, shadeColor(rgba, 0.78), opts);
    }
  }
}

/**
 * Add a decorative radial paver ring of individual beveled stone tiles.
 */
function addRadialPaverRing(pool, cx, y0, cz, rIn, rOut, h, count, colA, colB, opts = {}) {
  const gap = opts.gap ?? 0.015;
  for (let i = 0; i < count; i++) {
    const a0 = (TAU * i) / count + gap;
    const a1 = (TAU * (i + 1)) / count - gap;
    if (a1 <= a0) continue;
    const col = i % 2 === 0 ? colA : colB;
    addArcBand(pool, cx, y0, cz, rIn, rOut, h, a0, a1, 2, col, { ...opts, skipBottom: true });
  }
}

function buildL67() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L67_Parque_Metropolitano_Torre_Roja_Mirador");

  // Warm Zero-Blue OLED PBR Materials
  const matTravertine = scene.addMaterial("Cantera_Travertino_Plaza", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matAsphalt = scene.addMaterial("Asfalto_Av_Beethoven", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.88,
  });
  const matTorreRoja = scene.addMaterial("Torre_Roja_Acero_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.24,
    roughnessFactor: 0.44,
    doubleSided: true,
  });
  const matStucco = scene.addMaterial("Estuco_Crema_Mirador", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
  });
  const matDarkSteel = scene.addMaterial("Herreria_Acero_Grafito", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.78,
    roughnessFactor: 0.34,
  });
  const matWarmGlass = scene.addMaterial("Cristal_Mirador_Ambar", {
    baseColorFactor: [0.46, 0.36, 0.25, 0.78],
    metallicFactor: 0.18,
    roughnessFactor: 0.10,
    alphaMode: "BLEND",
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Vegetacion_Parque_Metropolitano", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matWood = scene.addMaterial("Madera_Parota_Bancas", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.62,
  });
  const matWarmEmissive = scene.addMaterial("Luminarias_OLED_Ambar_Mirador", {
    baseColorFactor: [1.0, 0.84, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.56, 0.16],
    doubleSided: true,
  });

  // Palette from WORK_QUEUE.json + harmonised Torre Roja & warm Zero-Blue tones
  const colTravertine = hexToLinear("#E8DEC8");
  const colSandstone = hexToLinear("#D6C5AA");
  const colTorreTerra = hexToLinear("#B86B43");
  const colTorreRed = hexToLinear("#A9442A");
  const colTorreRedDeep = hexToLinear("#8C331E");
  const colCream = hexToLinear("#F2EFE9");
  const colSteel = hexToLinear("#4A4845");
  const colSteelDark = hexToLinear("#2C2926");
  const colAsphalt = hexToLinear("#383431");
  const colCurb = hexToLinear("#CFC4B2");
  const colTactile = hexToLinear("#E09F3E");
  const colJade = hexToLinear("#2D6A4F");
  const colLeafLight = hexToLinear("#427E5B");
  const colBark = hexToLinear("#5C402E");
  const colParota = hexToLinear("#8B5A36");
  const colAmber = hexToLinear("#FFB74D");
  const colAccent = hexToLinear("#D8914E");
  const colOrange = hexToLinear("#FF6B00");

  // Layout Coordinates (32x22x32 m):
  //   Full parcel: X in [-16, +16], Z in [-16, +16], minY = 0.0000
  //   +Z Street edge (Av. Beethoven): Z in [+12.6, +16.0] (asphalt), Y = 0.000..0.025
  //   0.16m raised banqueta: X in [-16.0, +16.0], Z in [+10.0, +12.6] (top Y = 0.16)
  //   Park plaza deck: X in [-15.8, +15.8], Z in [-15.8, +10.0] (top Y = 0.16)
  //   Stepped octagonal/circular plinth centered at (0, 0, -0.5):
  //     Tier 1: Y = 0.16 -> 0.34, R = 10.6
  //     Tier 2: Y = 0.34 -> 0.52, R = 9.4
  //     Tier 3: Y = 0.52 -> 0.70, R = 8.2
  //   Base Visitor Pavilion: X in [-6.0, +6.0], Z in [-5.6, +6.0], Y = 0.70 -> 6.20
  //     entrance_main on +Z facade at localX = 0, localZ = +6.0:
  //     Opening width = 3.4m (X in [-1.7, +1.7]), height = 3.8m (Y in [0.70, 4.50]),
  //     hollow walkable vestibule depth = 5.4m (Z from +6.0 to +0.6).
  const PLAZA_CY = -0.5;
  const P_BASE_Y = 0.70;
  const PAV_TOP_Y = 6.20;
  const PAV_FRONT_Z = 6.0;
  const PAV_BACK_Z = -5.6;
  const PAV_HALF_X = 6.0;
  const TOWER_CX = 0.0;
  const TOWER_CZ = -0.2;
  const DECK_Y = 16.40;
  const DECK_TOP_Y = 17.60;

  const nodeMap = new Map();

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolRoad = createPrimPool(grp, matAsphalt, "plaza_asphalt_street");
    const poolStone = createPrimPool(grp, matTravertine, "plaza_travertine_steps");
    const poolTrim = createPrimPool(grp, matTorreRoja, "plaza_terracotta_inlay");
    const poolMetal = createPrimPool(grp, matDarkSteel, "plaza_drainage_iron");

    // Grounded asphalt base strictly at Y = 0.0000
    poolRoad.get(64).addBox(0, 0.012, 14.3, 32.0, 0.024, 3.4, colAsphalt, { groundY: 0.0 });
    // Full sub-slab base so minY is strictly 0.0000 across the whole footprint
    poolRoad.get(64).addBox(0, 0.012, -3.0, 32.0, 0.024, 31.2, shadeColor(colAsphalt, 0.96), { groundY: 0.0 });

    // Av. Beethoven crosswalk zebra bars & lane dashes
    for (let i = -5; i <= 5; i++) {
      poolStone.get(40).addBox(i * 1.15, 0.032, 14.2, 0.56, 0.016, 2.2, colCream, { groundY: 0.0 });
    }
    for (let x = -14; x <= 14; x += 4.0) {
      if (Math.abs(x) < 6.8) continue;
      poolStone.get(40).addBox(x, 0.032, 14.9, 1.8, 0.014, 0.14, colAmber, { groundY: 0.0 });
    }
    // Cast-iron street drain grate & manhole
    poolMetal.get(96).addCylinder(-10.5, 0.024, 13.6, 0.42, 0.42, 0.02, 20, colSteelDark, { groundY: 0.0 });
    poolMetal.get(96).addCylinder(10.5, 0.024, 13.6, 0.42, 0.42, 0.02, 20, colSteelDark, { groundY: 0.0 });

    // Continuous 0.16m raised sidewalk (banqueta) along Av. Beethoven (Z: +10.0 .. +12.6)
    poolStone.get(64).addBox(0, 0.08, 11.3, 32.0, 0.16, 2.6, colCurb, { groundY: 0.0 });
    // Beveled curb lip along Z = +12.6
    for (let x = -15.5; x <= 15.5; x += 1.0) {
      const isRamp = Math.abs(x) > 12.2 && Math.abs(x) < 14.6;
      if (isRamp) {
        poolStone.get(48).addBox(x, 0.055, 12.35, 0.96, 0.11, 0.52, colSandstone, { groundY: 0.0 });
      } else {
        poolStone.get(48).addBox(x, 0.085, 12.52, 0.96, 0.17, 0.22, colTravertine, { groundY: 0.0 });
      }
    }
    // Tactile yellow wheelchair corner ramps (East & West)
    for (const sx of [-13.4, 13.4]) {
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 4; c++) {
          poolTrim.get(32).addBox(
            sx - 0.85 + r * 0.34,
            0.168,
            11.45 + c * 0.22,
            0.18,
            0.018,
            0.12,
            colTactile,
            { groundY: 0.0 }
          );
        }
      }
    }
    // Central recessed apron alignment strip leading from street to entrance_main
    poolStone.get(40).addBox(0, 0.09, 12.2, 4.2, 0.025, 0.9, colSandstone, { groundY: 0.0 });

    // Main park plaza deck (0.16m raised, X: -15.8..+15.8, Z: -15.8..+10.0)
    poolStone.get(64).addBox(0, 0.08, -2.9, 31.6, 0.16, 25.8, colSandstone, { groundY: 0.0 });
    // Grid of scored travertine sidewalk/plaza flagstone slabs for crisp surface relief
    for (let gx = -14.0; gx <= 14.0; gx += 4.0) {
      for (let gz = -14.0; gz <= 8.0; gz += 4.0) {
        const dist = Math.hypot(gx, gz - PLAZA_CY);
        if (dist < 8.6) continue;
        const tone = ((gx + gz) / 4) % 2 === 0 ? colTravertine : shadeColor(colSandstone, 1.03);
        poolStone.get(40).addBox(gx, 0.168, gz, 3.88, 0.018, 3.88, tone, { groundY: 0.0 });
      }
    }
    // Perimeter beveled plaza curb borders (East, West, North)
    poolStone.get(48).addBox(-15.75, 0.18, -2.9, 0.32, 0.20, 26.0, colCurb, { groundY: 0.0 });
    poolStone.get(48).addBox(15.75, 0.18, -2.9, 0.32, 0.20, 26.0, colCurb, { groundY: 0.0 });
    poolStone.get(48).addBox(0, 0.18, -15.75, 31.8, 0.20, 0.32, colCurb, { groundY: 0.0 });

    // 3-Tier circular stepped Mirador plinth centered at (0, 0, PLAZA_CY)
    const tiers = [
      { y0: 0.16, h: 0.18, r: 10.6, col: colSandstone },
      { y0: 0.34, h: 0.18, r: 9.4, col: colTravertine },
      { y0: 0.52, h: 0.18, r: 8.2, col: colCream },
    ];
    for (const t of tiers) {
      poolStone.get(512).addCylinder(0, t.y0, PLAZA_CY, t.r, t.r - 0.06, t.h, 72, t.col, { groundY: 0.0 });
      // Terracotta nosing accent ring on each step
      addArcBand(poolTrim, 0, t.y0 + t.h - 0.04, PLAZA_CY, t.r - 0.26, t.r - 0.04, 0.045, 0, TAU, 72, colTorreTerra, { skipBottom: true });
    }

    // Concentric radial compass-rose stone pavers on plaza deck around the plinth
    addRadialPaverRing(poolStone, 0, 0.166, PLAZA_CY, 10.7, 11.9, 0.022, 64, colTravertine, colSandstone);
    addRadialPaverRing(poolTrim, 0, 0.168, PLAZA_CY, 11.95, 12.25, 0.022, 48, colTorreRed, colTorreTerra);
    addRadialPaverRing(poolStone, 0, 0.165, PLAZA_CY, 12.3, 13.4, 0.020, 64, colCream, colSandstone);
    addRadialPaverRing(poolStone, 0, 0.706, PLAZA_CY, 6.9, 7.9, 0.018, 48, colTravertine, colTorreTerra);

    // Grand wide front approach stairway (+Z facing Av. Beethoven, leading straight to entrance_main)
    for (let s = 0; s < 3; s++) {
      const sy = 0.16 + s * 0.18;
      const sz = 10.05 - s * 0.85;
      const sw = 6.8 - s * 0.45;
      poolStone.get(40).addBox(0, sy + 0.09, sz, sw, 0.18, 0.90, s % 2 === 0 ? colTravertine : colCream, { groundY: 0.0 });
      poolTrim.get(32).addBox(0, sy + 0.175, sz + 0.42, sw + 0.04, 0.025, 0.09, colTorreTerra, { groundY: 0.0 });
    }
    // Flanking sloped stair cheek walls with terracotta capstones
    for (const side of [-1, 1]) {
      poolStone.get(40).addBox(side * 3.55, 0.44, 9.2, 0.48, 0.56, 2.7, colSandstone, { groundY: 0.0 });
      poolTrim.get(32).addBox(side * 3.55, 0.74, 9.2, 0.56, 0.08, 2.8, colTorreRed, { groundY: 0.0 });
      // Subtle recessed amber step lights inside cheek walls
      poolMetal.get(32).addBox(side * 3.29, 0.36, 9.6, 0.06, 0.12, 0.24, colSteelDark, { groundY: 0.0 });
    }

    // Perimeter linear drainage grates flanking the approach
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        poolMetal.get(32).addBox(side * (4.6 + i * 0.95), 0.165, 10.1, 0.82, 0.015, 0.22, colSteelDark, { groundY: 0.0 });
      }
    }

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. entrance_main (TRUE OPEN walkable portal on +Z facing Av. Beethoven)
  //    Width = 3.40m (X: -1.70..+1.70), Height = 3.80m (Y: 0.70..4.50),
  //    Hollow walkable vestibule depth = 5.40m (Z: +6.00 -> +0.60)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolRed = createPrimPool(grp, matTorreRoja, "entrance_portal_red");
    const poolCream = createPrimPool(grp, matStucco, "entrance_vestibule_walls");
    const poolSteel = createPrimPool(grp, matDarkSteel, "entrance_hardware_steel");
    const poolStone = createPrimPool(grp, matTravertine, "entrance_vestibule_floor");
    const poolGlow = createPrimPool(grp, matWarmEmissive, "entrance_amber_cove");

    const openW = 3.40;
    const openH = 3.80;
    const hw = openW * 0.5;
    const vestDepth = 5.40;
    const backZ = PAV_FRONT_Z - vestDepth; // +0.60

    // Interior travertine vestibule floor & bronze threshold strip
    poolStone.get(40).addBox(0, P_BASE_Y + 0.015, PAV_FRONT_Z - vestDepth * 0.5, openW + 0.8, 0.03, vestDepth + 0.3, colCream, { groundY: 0.0 });
    poolSteel.get(32).addBox(0, P_BASE_Y + 0.032, PAV_FRONT_Z - 0.02, openW + 0.2, 0.02, 0.26, colAccent, { groundY: 0.0 });

    // Hollow vestibule side walls (solid outer backing outside the opening)
    for (const side of [-1, 1]) {
      const wx = side * (hw + 0.22);
      poolCream.get(48).addBox(wx, P_BASE_Y + openH * 0.5, PAV_FRONT_Z - vestDepth * 0.5, 0.44, openH, vestDepth, colCream, { groundY: 0.0 });
      // Sculpted red pilaster ribs inside vestibule
      for (let rz = 0; rz < 4; rz++) {
        const pz = PAV_FRONT_Z - 0.55 - rz * 1.45;
        poolRed.get(32).addBox(side * (hw - 0.04), P_BASE_Y + openH * 0.5, pz, 0.14, openH - 0.08, 0.22, colTorreTerra, { groundY: 0.0 });
      }
      // Sculpted exterior portal jambs framing the open doorway
      poolRed.get(48).addBox(side * (hw + 0.28), P_BASE_Y + openH * 0.5, PAV_FRONT_Z + 0.22, 0.56, openH + 0.12, 0.58, colTorreRed, { groundY: 0.0 });
      poolSteel.get(32).addBox(side * (hw + 0.04), P_BASE_Y + openH * 0.5, PAV_FRONT_Z + 0.02, 0.12, openH, 0.36, colSteelDark, { groundY: 0.0 });
      // Base stone plinth on jamb
      poolStone.get(32).addBox(side * (hw + 0.28), P_BASE_Y + 0.24, PAV_FRONT_Z + 0.24, 0.66, 0.48, 0.68, colTravertine, { groundY: 0.0 });
      // Recessed warm-amber vertical welcome strips on inner jamb reveals
      poolGlow.get(32).addBox(side * (hw - 0.01), P_BASE_Y + openH * 0.5, PAV_FRONT_Z + 0.22, 0.05, openH - 0.55, 0.10, colAmber, { groundY: 0.0 });
    }

    // Rear vestibule wall at Z = +0.60 with decorative framed park map niche
    poolCream.get(48).addBox(0, P_BASE_Y + openH * 0.5, backZ - 0.18, openW + 0.88, openH, 0.36, colTravertine, { groundY: 0.0 });
    poolRed.get(48).addArch(0, P_BASE_Y + 0.02, backZ + 0.08, 2.2, 3.1, 0.22, 0.24, 16, colTorreRed, { keystone: true, groundY: 0.0 });
    poolGlow.get(32).addBox(0, P_BASE_Y + 1.9, backZ + 0.02, 1.48, 1.85, 0.05, colAccent, { groundY: 0.0 });
    poolSteel.get(32).addBox(0, P_BASE_Y + 1.9, backZ + 0.04, 1.62, 1.98, 0.04, colSteelDark, { groundY: 0.0 });

    // Vestibule coffered ceiling at Y = P_BASE_Y + openH (4.50m)
    poolCream.get(40).addBox(0, P_BASE_Y + openH + 0.12, PAV_FRONT_Z - vestDepth * 0.5, openW + 0.88, 0.24, vestDepth + 0.2, colCream, { groundY: 0.0 });
    for (let i = 0; i < 4; i++) {
      const bz = PAV_FRONT_Z - 0.7 - i * 1.35;
      poolSteel.get(32).addBox(0, P_BASE_Y + openH - 0.05, bz, openW + 0.1, 0.10, 0.16, colSteel, { groundY: 0.0 });
      poolGlow.get(32).addBox(0, P_BASE_Y + openH - 0.02, bz + 0.55, openW - 0.6, 0.05, 0.14, colAmber, { groundY: 0.0 });
    }

    // Cantilevered sculpted Torre Roja entrance canopy / marquee overhanging +Z
    poolRed.get(48).addBox(0, P_BASE_Y + openH + 0.34, PAV_FRONT_Z + 1.35, 5.4, 0.28, 2.75, colTorreRed, { groundY: 0.0 });
    poolSteel.get(48).addBox(0, P_BASE_Y + openH + 0.50, PAV_FRONT_Z + 1.38, 5.56, 0.08, 2.86, colSteelDark, { groundY: 0.0 });
    // Warm-amber soffit glow ring beneath canopy
    poolGlow.get(32).addBox(0, P_BASE_Y + openH + 0.18, PAV_FRONT_Z + 1.35, 4.6, 0.05, 2.1, colAmber, { groundY: 0.0 });
    // Canopy fascia accent bar
    poolGlow.get(32).addBox(0, P_BASE_Y + openH + 0.34, PAV_FRONT_Z + 2.74, 4.8, 0.08, 0.06, colOrange, { groundY: 0.0 });
    // Diagonal steel tension rods supporting canopy from upper lintel
    for (const side of [-1, 1]) {
      addStrut(poolSteel, [side * 2.2, P_BASE_Y + openH + 0.48, PAV_FRONT_Z + 2.35], [side * 2.2, PAV_TOP_Y - 0.25, PAV_FRONT_Z + 0.06], 0.07, 0.07, colSteelDark);
    }

    // Recessed transom header above doorway (strictly above Y = 4.50m)
    poolRed.get(40).addBox(0, P_BASE_Y + openH + 0.14, PAV_FRONT_Z + 0.02, openW + 0.9, 0.28, 0.52, colTorreRedDeep, { groundY: 0.0 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 3. Primary_Architectural_Volume
  //    Hollow-fronted Base Pavilion + Tapered 8-leg Torre Roja Shaft + Cantilevered Mirador Deck
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolRed = createPrimPool(grp, matTorreRoja, "primary_torre_roja_steel");
    const poolCream = createPrimPool(grp, matStucco, "primary_pavilion_stucco");
    const poolStone = createPrimPool(grp, matTravertine, "primary_stone_base");
    const poolSteel = createPrimPool(grp, matDarkSteel, "primary_core_steel");

    const pavH = PAV_TOP_Y - P_BASE_Y; // 5.50m
    const pavD = PAV_FRONT_Z - PAV_BACK_Z; // 11.6m
    const pavCZ = (PAV_FRONT_Z + PAV_BACK_Z) * 0.5; // +0.20

    // Base Pavilion Front Wall SPLIT around entrance_main (X in [-1.7, +1.7], Y in [0.70, 4.50])
    const sideBayW = PAV_HALF_X - 1.70; // 4.30m
    for (const side of [-1, 1]) {
      const bx = side * (1.70 + sideBayW * 0.5); // +/- 3.85
      poolCream.get(48).addBox(bx, P_BASE_Y + pavH * 0.5, PAV_FRONT_Z - 0.28, sideBayW, pavH, 0.56, colCream, { groundY: 0.0 });
      // Stone dado base course
      poolStone.get(40).addBox(bx, P_BASE_Y + 0.52, PAV_FRONT_Z - 0.24, sideBayW + 0.04, 1.04, 0.66, colTravertine, { groundY: 0.0 });
    }
    // Upper front lintel/transom wall spanning over entrance_main (Y: 4.50 -> 6.20)
    const lintelH = PAV_TOP_Y - 4.50; // 1.70m
    poolCream.get(48).addBox(0, 4.50 + lintelH * 0.5, PAV_FRONT_Z - 0.28, 3.40 + 0.16, lintelH, 0.56, colCream, { groundY: 0.0 });

    // Pavilion Left, Right, and Back solid enclosure walls (leaving front portal hollow!)
    const rearWallD = 11.04;
    const rearCZ = PAV_BACK_Z + rearWallD * 0.5;
    poolCream.get(64).addBox(-PAV_HALF_X + 0.28, P_BASE_Y + pavH * 0.5, pavCZ, 0.56, pavH, pavD, colCream, { groundY: 0.0 });
    poolCream.get(64).addBox(PAV_HALF_X - 0.28, P_BASE_Y + pavH * 0.5, pavCZ, 0.56, pavH, pavD, colCream, { groundY: 0.0 });
    poolCream.get(64).addBox(0, P_BASE_Y + pavH * 0.5, PAV_BACK_Z + 0.28, PAV_HALF_X * 2, pavH, 0.56, colCream, { groundY: 0.0 });

    // Solid inner core structural volume behind the hollow vestibule (Z: -5.2 .. +0.4)
    poolCream.get(48).addBox(0, P_BASE_Y + pavH * 0.5, -2.4, PAV_HALF_X * 2 - 1.12, pavH, 5.6, shadeColor(colSandstone, 0.96), { groundY: 0.0 });

    // Pavilion stone plinth skirt around East, West, North
    poolStone.get(48).addBox(-PAV_HALF_X + 0.24, P_BASE_Y + 0.52, pavCZ, 0.68, 1.04, pavD + 0.12, colTravertine, { groundY: 0.0 });
    poolStone.get(48).addBox(PAV_HALF_X - 0.24, P_BASE_Y + 0.52, pavCZ, 0.68, 1.04, pavD + 0.12, colTravertine, { groundY: 0.0 });
    poolStone.get(48).addBox(0, P_BASE_Y + 0.52, PAV_BACK_Z + 0.24, PAV_HALF_X * 2 + 0.16, 1.04, 0.68, colTravertine, { groundY: 0.0 });

    // Pavilion Roof Terrace Slab at Y = 6.20m
    poolStone.get(48).addBox(0, PAV_TOP_Y - 0.18, pavCZ, PAV_HALF_X * 2 + 0.2, 0.36, pavD + 0.2, colTravertine, { groundY: 0.0 });

    // Signature Tapered Torre Roja Octagonal Tower Shaft (Y: 6.20 -> 16.40)
    const shaftY0 = PAV_TOP_Y;
    const shaftY1 = DECK_Y;
    const rBot = 3.65;
    const rTop = 2.75;
    const nLegs = 8;

    // 8 Heavy canted Torre Roja steel box-columns
    for (let i = 0; i < nLegs; i++) {
      const a = (TAU * i) / nLegs + Math.PI / nLegs;
      const p0 = [TOWER_CX + rBot * Math.cos(a), shaftY0, TOWER_CZ + rBot * Math.sin(a)];
      const p1 = [TOWER_CX + rTop * Math.cos(a), shaftY1 + 0.25, TOWER_CZ + rTop * Math.sin(a)];
      addStrut(poolRed, p0, p1, 0.54, 0.54, colTorreRed, { groundY: 0.0 });
      // Flanged base pedestal pad on pavilion roof
      poolStone.get(32).addBox(p0[0], shaftY0 + 0.28, p0[2], 0.92, 0.56, 0.92, colTravertine, { groundY: 0.0, yaw: -a });
      poolSteel.get(32).addBox(p0[0], shaftY0 + 0.60, p0[2], 0.72, 0.12, 0.72, colSteelDark, { groundY: 0.0, yaw: -a });
    }

    // Horizontal steel ring girders tying the 8 legs at 4 levels
    const levels = 4;
    for (let lv = 0; lv <= levels; lv++) {
      const t = lv / levels;
      const y = shaftY0 + 0.7 + t * (shaftY1 - shaftY0 - 0.9);
      const r = rBot + (rTop - rBot) * t;
      addArcBand(poolRed, TOWER_CX, y - 0.18, TOWER_CZ, r - 0.22, r + 0.24, 0.36, 0, TAU, 32, colTorreRedDeep, { groundY: 0.0 });
    }

    // Central cylindrical elevator/stair core drum inside the red lattice
    poolCream.get(256).addCylinder(TOWER_CX, shaftY0, TOWER_CZ, 1.85, 1.65, shaftY1 - shaftY0, 32, colSandstone, { groundY: 0.0 });
    // Sculpted vertical red fins hugging the central core
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      const fx = TOWER_CX + 1.82 * Math.cos(a);
      const fz = TOWER_CZ + 1.82 * Math.sin(a);
      poolRed.get(32).addBox(fx, (shaftY0 + shaftY1) * 0.5, fz, 0.18, shaftY1 - shaftY0, 0.42, colTorreTerra, { yaw: -a, groundY: 0.0 });
    }

    // Winding exterior spiral stair flights inside the tower cage (between r=1.95 and r=2.65)
    const totalSteps = 64;
    const railPts = [];
    for (let s = 0; s < totalSteps; s++) {
      const t = s / totalSteps;
      const a = t * TAU * 2.25;
      const sy = shaftY0 + 0.2 + t * (shaftY1 - shaftY0 - 0.4);
      const sr = 2.22;
      const sx = TOWER_CX + sr * Math.cos(a);
      const sz = TOWER_CZ + sr * Math.sin(a);
      poolSteel.get(32).addBox(sx, sy, sz, 0.85, 0.07, 0.34, colSteel, { yaw: -a, groundY: 0.0 });
      // Vertical stair baluster post
      const bx = TOWER_CX + 2.60 * Math.cos(a);
      const bz = TOWER_CZ + 2.60 * Math.sin(a);
      poolSteel.get(40).addCylinder(bx, sy, bz, 0.022, 0.022, 0.92, 6, colSteelDark, { groundY: 0.0 });
      railPts.push([bx, sy + 0.92, bz]);
    }
    poolSteel.get(1024).addTube(railPts, 0.032, 8, colTorreRed, { groundY: 0.0 });

    // Dramatic cantilevered circular Mirador Observation Deck (Y: 16.40 -> 17.60, outer R = 6.20m)
    const deckLathe = [
      [0.0, 0.0],
      [2.6, 0.0],
      [3.9, 0.35],
      [5.5, 0.72],
      [6.22, 0.92],
      [6.22, 1.20],
      [0.0, 1.20],
    ];
    poolRed.get(1400).addLathe(TOWER_CX, DECK_Y, TOWER_CZ, deckLathe, 72, colTorreRed, { groundY: 0.0 });
    // Travertine walking floor inlay on top of deck
    poolStone.get(512).addCylinder(TOWER_CX, DECK_TOP_Y - 0.04, TOWER_CZ, 6.08, 6.08, 0.08, 72, colTravertine, { groundY: 0.0 });

    // 24 Radial cantilevered underside support ribs
    for (let i = 0; i < 24; i++) {
      const a = (TAU * i) / 24;
      const p0 = [TOWER_CX + 2.55 * Math.cos(a), DECK_Y - 0.45, TOWER_CZ + 2.55 * Math.sin(a)];
      const p1 = [TOWER_CX + 6.05 * Math.cos(a), DECK_Y + 0.86, TOWER_CZ + 6.05 * Math.sin(a)];
      addStrut(poolSteel, p0, p1, 0.16, 0.24, colSteelDark, { groundY: 0.0 });
    }

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade
  //    Arched bays on Pavilion, X-bracing lattice on Tower, Panoramic Balustrade
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolRed = createPrimPool(grp, matTorreRoja, "facade_red_arches_bracing");
    const poolCream = createPrimPool(grp, matStucco, "facade_pilasters_cream");
    const poolSteel = createPrimPool(grp, matDarkSteel, "facade_balustrade_steel");
    const poolStone = createPrimPool(grp, matTravertine, "facade_keystone_trim");

    // Front +Z flanking blind/recessed arch bays on either side of entrance_main
    for (const side of [-1, 1]) {
      const bx = side * 3.85;
      poolRed.get(256).addArch(bx, P_BASE_Y + 1.04, PAV_FRONT_Z + 0.08, 2.55, 3.6, 0.34, 0.30, 18, colTorreRed, { keystone: true, groundY: 0.0 });
      // Corner pilasters
      poolCream.get(40).addBox(side * (PAV_HALF_X - 0.16), P_BASE_Y + 2.75, PAV_FRONT_Z + 0.10, 0.62, 5.5, 0.44, colCream, { groundY: 0.0 });
      poolStone.get(40).addBox(side * (PAV_HALF_X - 0.16), P_BASE_Y + 0.52, PAV_FRONT_Z + 0.12, 0.72, 1.04, 0.52, colTravertine, { groundY: 0.0 });
    }

    // East (+X) and West (-X) 3-bay colonial/modernist arcades
    for (const side of [-1, 1]) {
      const fx = side * (PAV_HALF_X + 0.12);
      const yaw = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      poolRed.get(768).addArcadeRow(fx, P_BASE_Y + 0.95, 0.20, 3, 3.3, 4.35, 0.38, 0.46, colTorreRed, {
        yaw,
        keystone: true,
        groundY: 0.0,
      });
    }

    // North (-Z) 3-bay rear arcade
    poolRed.get(768).addArcadeRow(0, P_BASE_Y + 0.95, PAV_BACK_Z - 0.12, 3, 3.4, 4.35, 0.38, 0.46, colTorreRed, {
      yaw: Math.PI,
      keystone: true,
      groundY: 0.0,
    });

    // Vertical terracotta louver fins on upper front facade above side bays
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const lx = side * (2.35 + i * 0.52);
        poolRed.get(32).addBox(lx, 5.38, PAV_FRONT_Z + 0.12, 0.10, 1.15, 0.26, colTorreTerra, { groundY: 0.0 });
      }
    }

    // Iconic diagonal X-bracing steel struts across all 8 bays x 4 tiers of the Torre Roja shaft
    const rBot = 3.65;
    const rTop = 2.75;
    const shaftY0 = PAV_TOP_Y + 0.7;
    const shaftY1 = DECK_Y - 0.2;
    for (let lv = 0; lv < 4; lv++) {
      const t0 = lv / 4;
      const t1 = (lv + 1) / 4;
      const y0 = shaftY0 + t0 * (shaftY1 - shaftY0);
      const y1 = shaftY0 + t1 * (shaftY1 - shaftY0);
      const r0 = rBot + (rTop - rBot) * t0;
      const r1 = rBot + (rTop - rBot) * t1;
      for (let i = 0; i < 8; i++) {
        const aA = (TAU * i) / 8 + Math.PI / 8;
        const aB = (TAU * (i + 1)) / 8 + Math.PI / 8;
        const p00 = [TOWER_CX + r0 * Math.cos(aA), y0, TOWER_CZ + r0 * Math.sin(aA)];
        const p01 = [TOWER_CX + r0 * Math.cos(aB), y0, TOWER_CZ + r0 * Math.sin(aB)];
        const p10 = [TOWER_CX + r1 * Math.cos(aA), y1, TOWER_CZ + r1 * Math.sin(aA)];
        const p11 = [TOWER_CX + r1 * Math.cos(aB), y1, TOWER_CZ + r1 * Math.sin(aB)];
        addStrut(poolRed, p00, p11, 0.14, 0.14, colTorreTerra, { groundY: 0.0 });
        addStrut(poolRed, p01, p10, 0.14, 0.14, colTorreTerra, { groundY: 0.0 });
        // Gusset hub sphere at X-intersection
        const mid = [
          (p00[0] + p01[0] + p10[0] + p11[0]) * 0.25,
          (y0 + y1) * 0.5,
          (p00[2] + p01[2] + p10[2] + p11[2]) * 0.25,
        ];
        poolSteel.get(128).addSphere(mid[0], mid[1], mid[2], 0.14, 0.14, 0.14, 8, 12, colSteelDark, { groundY: 0.0 });
      }
    }

    // Cantilevered Mirador observation deck panoramic balustrade (R = 6.02m, H = 1.18m)
    const railR = 6.02;
    const railH = 1.18;
    const nPosts = 56;
    for (let i = 0; i < nPosts; i++) {
      const a = (TAU * i) / nPosts;
      const px = TOWER_CX + railR * Math.cos(a);
      const pz = TOWER_CZ + railR * Math.sin(a);
      poolSteel.get(64).addCylinder(px, DECK_TOP_Y, pz, 0.045, 0.038, railH, 10, colSteelDark, { groundY: 0.0 });
      // Sculpted decorative finial cap
      poolRed.get(64).addSphere(px, DECK_TOP_Y + railH + 0.03, pz, 0.06, 0.05, 0.06, 6, 10, colTorreRed, { groundY: 0.0 });
    }
    // Curved top handrail + mid-rails
    addArcBand(poolSteel, TOWER_CX, DECK_TOP_Y + railH - 0.04, TOWER_CZ, railR - 0.05, railR + 0.05, 0.065, 0, TAU, 72, colSteelDark, { groundY: 0.0 });
    addArcBand(poolSteel, TOWER_CX, DECK_TOP_Y + 0.18, TOWER_CZ, railR - 0.025, railR + 0.025, 0.04, 0, TAU, 72, colSteel, { groundY: 0.0 });
    addArcBand(poolSteel, TOWER_CX, DECK_TOP_Y + 0.68, TOWER_CZ, railR - 0.02, railR + 0.02, 0.03, 0, TAU, 72, colSteel, { groundY: 0.0 });

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames
  //    Warm-amber glazing inside pavilion arch bays, transom clerestory & deck parapet glass
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolGlass = createPrimPool(grp, matWarmGlass, "glazing_warm_amber_panes");
    const poolFrame = createPrimPool(grp, matDarkSteel, "glazing_steel_mullions");

    // Front +Z flanking arch recessed glazing (strictly outside entrance_main!)
    for (const side of [-1, 1]) {
      const bx = side * 3.85;
      poolGlass.get(32).addBox(bx, P_BASE_Y + 2.55, PAV_FRONT_Z - 0.04, 1.92, 2.88, 0.06, colAccent, { groundY: 0.0 });
      // Cross mullions
      poolFrame.get(32).addBox(bx, P_BASE_Y + 2.55, PAV_FRONT_Z - 0.01, 0.07, 2.94, 0.10, colSteelDark, { groundY: 0.0 });
      poolFrame.get(32).addBox(bx, P_BASE_Y + 2.05, PAV_FRONT_Z - 0.01, 1.96, 0.07, 0.10, colSteelDark, { groundY: 0.0 });
      poolFrame.get(32).addBox(bx, P_BASE_Y + 3.15, PAV_FRONT_Z - 0.01, 1.96, 0.07, 0.10, colSteelDark, { groundY: 0.0 });
    }

    // Upper transom clerestory window strictly above entrance_main (Y: 4.82..5.52)
    poolGlass.get(32).addBox(0, 5.18, PAV_FRONT_Z - 0.04, 2.95, 0.72, 0.06, colAmber, { groundY: 0.0 });
    for (let i = -2; i <= 2; i++) {
      poolFrame.get(32).addBox(i * 0.72, 5.18, PAV_FRONT_Z - 0.01, 0.06, 0.78, 0.10, colSteelDark, { groundY: 0.0 });
    }
    poolFrame.get(32).addBox(0, 4.80, PAV_FRONT_Z - 0.01, 3.06, 0.08, 0.12, colSteelDark, { groundY: 0.0 });
    poolFrame.get(32).addBox(0, 5.56, PAV_FRONT_Z - 0.01, 3.06, 0.08, 0.12, colSteelDark, { groundY: 0.0 });

    // East (+X) and West (-X) 3-bay recessed glazing
    for (const side of [-1, 1]) {
      const gx = side * (PAV_HALF_X - 0.02);
      for (let b = -1; b <= 1; b++) {
        const bz = 0.20 + b * 3.3;
        poolGlass.get(32).addBox(gx, P_BASE_Y + 2.75, bz, 0.06, 3.05, 2.25, colAccent, { groundY: 0.0 });
        poolFrame.get(32).addBox(gx + side * 0.03, P_BASE_Y + 2.75, bz, 0.08, 3.10, 0.07, colSteelDark, { groundY: 0.0 });
        poolFrame.get(32).addBox(gx + side * 0.03, P_BASE_Y + 2.25, bz, 0.08, 0.07, 2.30, colSteelDark, { groundY: 0.0 });
        poolFrame.get(32).addBox(gx + side * 0.03, P_BASE_Y + 3.35, bz, 0.08, 0.07, 2.30, colSteelDark, { groundY: 0.0 });
      }
    }

    // North (-Z) 3-bay recessed glazing
    for (let b = -1; b <= 1; b++) {
      const bx = b * 3.4;
      poolGlass.get(32).addBox(bx, P_BASE_Y + 2.75, PAV_BACK_Z + 0.02, 2.35, 3.05, 0.06, colAccent, { groundY: 0.0 });
      poolFrame.get(32).addBox(bx, P_BASE_Y + 2.75, PAV_BACK_Z - 0.01, 0.07, 3.10, 0.08, colSteelDark, { groundY: 0.0 });
      poolFrame.get(32).addBox(bx, P_BASE_Y + 2.25, PAV_BACK_Z - 0.01, 2.40, 0.07, 0.08, colSteelDark, { groundY: 0.0 });
    }

    // Panoramic safety glass ring around the Mirador observation deck
    addArcBand(poolGlass, TOWER_CX, DECK_TOP_Y + 0.14, TOWER_CZ, 5.96, 6.00, 0.96, 0, TAU, 48, colAccent, { groundY: 0.0, skipBottom: true });

    // Clerestory glass windows wrapping the upper tower core drum under the deck
    addArcBand(poolGlass, TOWER_CX, DECK_Y - 1.35, TOWER_CZ, 1.72, 1.76, 1.05, 0, TAU, 32, colAmber, { groundY: 0.0, skipBottom: true });

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim
  //    Stepped classical cornices, Mirador dentil trim, warm-amber OLED accent strips
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolTrim = createPrimPool(grp, matTravertine, "cornice_travertine_molding");
    const poolRed = createPrimPool(grp, matTorreRoja, "cornice_parapet_red");
    const poolGlow = createPrimPool(grp, matWarmEmissive, "cornice_amber_oled_strips");

    const pavCZ = (PAV_FRONT_Z + PAV_BACK_Z) * 0.5;
    const pavD = PAV_FRONT_Z - PAV_BACK_Z;

    // Stepped mitered cornice wrapping the entire pavilion roofline (Y = 6.20m)
    poolTrim.get(512).addCorniceProfile(0, PAV_TOP_Y - 0.36, pavCZ, 1.0, 0.52, null, colTravertine, {
      wrapRect: [PAV_HALF_X * 2 + 0.06, pavD + 0.06],
      height: 0.52,
      groundY: 0.0,
    });
    // Low sculpted terracotta parapet wall on pavilion roof edge
    poolRed.get(40).addBox(0, PAV_TOP_Y + 0.42, PAV_FRONT_Z + 0.05, PAV_HALF_X * 2 + 0.48, 0.52, 0.32, colTorreRed, { groundY: 0.0 });
    poolRed.get(40).addBox(0, PAV_TOP_Y + 0.42, PAV_BACK_Z - 0.05, PAV_HALF_X * 2 + 0.48, 0.52, 0.32, colTorreRed, { groundY: 0.0 });
    poolRed.get(40).addBox(-PAV_HALF_X - 0.05, PAV_TOP_Y + 0.42, pavCZ, 0.32, 0.52, pavD + 0.40, colTorreRed, { groundY: 0.0 });
    poolRed.get(40).addBox(PAV_HALF_X + 0.05, PAV_TOP_Y + 0.42, pavCZ, 0.32, 0.52, pavD + 0.40, colTorreRed, { groundY: 0.0 });

    // Pavilion roofline warm-amber OLED cove accent strip (4 sides)
    poolGlow.get(32).addBox(0, PAV_TOP_Y + 0.14, PAV_FRONT_Z + 0.24, PAV_HALF_X * 2 + 0.4, 0.08, 0.06, colAmber, { groundY: 0.0 });
    poolGlow.get(32).addBox(0, PAV_TOP_Y + 0.14, PAV_BACK_Z - 0.24, PAV_HALF_X * 2 + 0.4, 0.08, 0.06, colAmber, { groundY: 0.0 });
    poolGlow.get(32).addBox(-PAV_HALF_X - 0.24, PAV_TOP_Y + 0.14, pavCZ, 0.06, 0.08, pavD + 0.4, colAmber, { groundY: 0.0 });
    poolGlow.get(32).addBox(PAV_HALF_X + 0.24, PAV_TOP_Y + 0.14, pavCZ, 0.06, 0.08, pavD + 0.4, colAmber, { groundY: 0.0 });

    // Cantilevered Mirador Deck fascia trim + 32 dentil blocks
    addArcBand(poolTrim, TOWER_CX, DECK_TOP_Y - 0.22, TOWER_CZ, 6.18, 6.38, 0.26, 0, TAU, 48, colCream, { groundY: 0.0 });
    for (let i = 0; i < 32; i++) {
      const a = (TAU * i) / 32;
      const dx = TOWER_CX + 6.22 * Math.cos(a);
      const dz = TOWER_CZ + 6.22 * Math.sin(a);
      poolTrim.get(32).addBox(dx, DECK_TOP_Y - 0.30, dz, 0.24, 0.18, 0.22, colTravertine, { yaw: -a, groundY: 0.0 });
    }

    // Night-ready warm-amber OLED continuous glow ring beneath the Mirador deck rim
    addArcBand(poolGlow, TOWER_CX, DECK_Y + 0.80, TOWER_CZ, 5.88, 6.18, 0.09, 0, TAU, 48, colAmber, { groundY: 0.0 });
    // Secondary warm orange upper fascia accent line
    addArcBand(poolGlow, TOWER_CX, DECK_TOP_Y - 0.08, TOWER_CZ, 6.34, 6.41, 0.07, 0, TAU, 48, colOrange, { groundY: 0.0 });

    // Vertical warm-amber accent uplight strips along the 8 tower legs
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8 + Math.PI / 8;
      const p0 = [TOWER_CX + 3.92 * Math.cos(a), PAV_TOP_Y + 0.9, TOWER_CZ + 3.92 * Math.sin(a)];
      const p1 = [TOWER_CX + 3.02 * Math.cos(a), DECK_Y - 0.1, TOWER_CZ + 3.02 * Math.sin(a)];
      addStrut(poolGlow, p0, p1, 0.05, 0.05, colAccent, { groundY: 0.0 });
    }

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail
  //    Signature curved ribbed Torre Roja cupola canopy, beacon mast & azotea equipment
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolRed = createPrimPool(grp, matTorreRoja, "roof_cupola_red_ribs");
    const poolSteel = createPrimPool(grp, matDarkSteel, "roof_cupola_steel_details");
    const poolStone = createPrimPool(grp, matTravertine, "roof_azotea_equipment");
    const poolGlow = createPrimPool(grp, matWarmEmissive, "roof_beacon_amber");

    // 8 Sweeping curved steel canopy ribs rising from deck rim (R=5.85, Y=17.60) to oculus ring (R=1.35, Y=20.65)
    const nRibs = 12;
    const ribSegs = 16;
    for (let i = 0; i < nRibs; i++) {
      const a = (TAU * i) / nRibs;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Base anchor column on observation deck
      poolRed.get(32).addBox(TOWER_CX + 5.75 * ca, DECK_TOP_Y + 1.15, TOWER_CZ + 5.75 * sa, 0.30, 2.30, 0.30, colTorreRed, { yaw: -a, groundY: 0.0 });
      // Curved arch rib to central oculus
      for (let s = 0; s < ribSegs; s++) {
        const t0 = s / ribSegs;
        const t1 = (s + 1) / ribSegs;
        const r0 = 5.75 - (5.75 - 1.35) * t0;
        const r1 = 5.75 - (5.75 - 1.35) * t1;
        const y0 = DECK_TOP_Y + 2.25 + 1.05 * Math.sin(t0 * Math.PI * 0.55);
        const y1 = DECK_TOP_Y + 2.25 + 1.05 * Math.sin(t1 * Math.PI * 0.55);
        const p0 = [TOWER_CX + r0 * ca, y0, TOWER_CZ + r0 * sa];
        const p1 = [TOWER_CX + r1 * ca, y1, TOWER_CZ + r1 * sa];
        addStrut(poolRed, p0, p1, 0.24, 0.28, colTorreRed, { groundY: 0.0 });
      }
    }

    // Concentric pergola shading rings spanning the ribs
    const ringSpecs = [
      { r: 5.72, y: DECK_TOP_Y + 2.22, w: 0.22, h: 0.16, col: colTorreRedDeep },
      { r: 4.35, y: DECK_TOP_Y + 2.68, w: 0.18, h: 0.12, col: colTorreTerra },
      { r: 2.90, y: DECK_TOP_Y + 3.04, w: 0.16, h: 0.12, col: colTorreRed },
      { r: 1.35, y: DECK_TOP_Y + 3.28, w: 0.26, h: 0.24, col: colTorreRedDeep },
    ];
    for (const rs of ringSpecs) {
      addArcBand(poolRed, TOWER_CX, rs.y, TOWER_CZ, rs.r - rs.w * 0.5, rs.r + rs.w * 0.5, rs.h, 0, TAU, 64, rs.col, { groundY: 0.0 });
    }

    // Central finial spire & warm-amber landmark beacon (top Y = 21.85m, inside heightY: 22m!)
    poolSteel.get(96).addCylinder(TOWER_CX, DECK_TOP_Y + 3.22, TOWER_CZ, 0.42, 0.10, 0.85, 24, colSteelDark, { groundY: 0.0 });
    poolGlow.get(256).addSphere(TOWER_CX, DECK_TOP_Y + 4.10, TOWER_CZ, 0.22, 0.16, 0.22, 12, 16, colAmber, { groundY: 0.0 });

    // Lower Pavilion Azotea details (Y = 6.20m): Solar array, skylight monitor, screened HVAC
    // Screened HVAC enclosure (NW corner of pavilion roof)
    poolStone.get(40).addBox(-4.2, PAV_TOP_Y + 0.55, -3.5, 2.2, 0.90, 1.8, colSandstone, { groundY: 0.0 });
    poolSteel.get(40).addBox(-4.2, PAV_TOP_Y + 0.62, -3.5, 1.9, 0.72, 1.5, colSteel, { groundY: 0.0 });
    // Tilted solar panel bank (NE corner of pavilion roof)
    for (let i = 0; i < 3; i++) {
      const px = 3.2 + i * 0.95;
      poolSteel.get(32).addBox(px, PAV_TOP_Y + 0.45, -3.6, 0.82, 0.06, 1.45, colSteelDark, { groundY: 0.0 });
      poolRed.get(32).addBox(px, PAV_TOP_Y + 0.22, -3.6, 0.12, 0.42, 0.12, colSteel, { groundY: 0.0 });
    }
    // Small roof water tank (tinaco) behind service screen
    poolSteel.get(96).addCylinder(-4.5, PAV_TOP_Y + 0.18, 3.6, 0.56, 0.56, 1.10, 24, colSteelDark, { groundY: 0.0 });
    poolSteel.get(64).addCylinder(-4.5, PAV_TOP_Y + 1.28, 3.6, 0.28, 0.22, 0.16, 16, colSteel, { groundY: 0.0 });
    // Sculpted terracotta roof edge capstones
    poolRed.get(32).addBox(0, PAV_TOP_Y + 0.72, PAV_FRONT_Z + 0.05, PAV_HALF_X * 2 + 0.56, 0.10, 0.40, colTorreTerra, { groundY: 0.0 });

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps
  //    Off-asphalt Parque Metropolitano trees, park benches, bollards & warm-amber streetlamps
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolTrees = createPrimPool(grp, matBotanical, "plaza_trees_foliage");
    const poolBark = createPrimPool(grp, matWood, "plaza_benches_wood_bark");
    const poolSteel = createPrimPool(grp, matDarkSteel, "plaza_lamps_bollards_steel");
    const poolStone = createPrimPool(grp, matTravertine, "plaza_planter_curbs");
    const poolGlow = createPrimPool(grp, matWarmEmissive, "plaza_lamp_globes_amber");

    // 6 Corner Raised Stone Tree Pits / Planters (strictly OFF asphalt!)
    const treePositions = [
      { x: -12.6, z: 6.2, h: 8.6, seed: 6701 },
      { x: 12.6, z: 6.2, h: 8.2, seed: 6702 },
      { x: -12.4, z: -11.4, h: 9.2, seed: 6703 },
      { x: 12.4, z: -11.4, h: 8.9, seed: 6704 },
      { x: -13.2, z: -2.4, h: 7.4, seed: 6705 },
      { x: 13.2, z: -2.4, h: 7.6, seed: 6706 },
    ];
    for (const tp of treePositions) {
      // Octagonal stone planter curb sitting cleanly on the 0.16m plaza
      poolStone.get(128).addRing(tp.x, 0.16, tp.z, 1.35, 1.68, 0.42, 12, colTravertine, { groundY: 0.0 });
      // Soil bed inside planter
      poolBark.get(64).addCylinder(tp.x, 0.16, tp.z, 1.36, 1.36, 0.30, 12, colBark, { groundY: 0.0 });
      // Lush multi-lobe botanical tree
      poolTrees.get(3200).addTreeCluster(tp.x, 0.44, tp.z, 1, 0.0, tp.h, colBark, tp.seed % 2 === 0 ? colLeafLight : colJade, {
        seed: tp.seed,
        trunkSegs: 10,
        canopyLatSegs: 10,
        canopyLonSegs: 14,
        groundY: 0.0,
      });
    }

    // 8 Curved/Straight Parque Metropolitano Benches around the plaza promenade
    const benchPositions = [
      { x: -6.8, z: 10.6, yaw: 0 },
      { x: 6.8, z: 10.6, yaw: 0 },
      { x: -10.8, z: 1.8, yaw: Math.PI * 0.5 },
      { x: 10.8, z: 1.8, yaw: -Math.PI * 0.5 },
      { x: -10.8, z: -6.6, yaw: Math.PI * 0.5 },
      { x: 10.8, z: -6.6, yaw: -Math.PI * 0.5 },
      { x: -4.2, z: -12.6, yaw: 0 },
      { x: 4.2, z: -12.6, yaw: 0 },
    ];
    for (const bp of benchPositions) {
      const c = Math.cos(bp.yaw), s = Math.sin(bp.yaw);
      const xf = (lx, ly, lz) => [bp.x + lx * c + lz * s, ly, bp.z - lx * s + lz * c];
      // 3 Cast-iron leg frames
      for (const lx of [-0.95, 0, 0.95]) {
        const p = xf(lx, 0.38, 0);
        poolSteel.get(32).addBox(p[0], p[1], p[2], 0.09, 0.44, 0.56, colSteelDark, { yaw: bp.yaw, groundY: 0.0 });
      }
      // Warm Parota wood seat slats & backrest slats
      for (const lz of [-0.18, -0.06, 0.06, 0.18]) {
        const p = xf(0, 0.62, lz);
        poolBark.get(32).addBox(p[0], p[1], p[2], 2.25, 0.05, 0.09, colParota, { yaw: bp.yaw, groundY: 0.0 });
      }
      for (const ly of [0.80, 0.94]) {
        const p = xf(0, ly, -0.24);
        poolBark.get(32).addBox(p[0], p[1], p[2], 2.25, 0.09, 0.05, shadeColor(colParota, 1.05), { yaw: bp.yaw, groundY: 0.0 });
      }
    }

    // 8 Warm-Amber Globe Streetlamps lining Av. Beethoven banqueta & plaza corners
    const lampPositions = [
      [-10.2, 11.4], [-4.8, 11.4], [4.8, 11.4], [10.2, 11.4],
      [-9.8, -13.0], [9.8, -13.0], [-14.2, 2.2], [14.2, 2.2],
    ];
    for (const [lx, lz] of lampPositions) {
      poolSteel.get(256).addLathe(lx, 0.16, lz, [
        [0.24, 0.0], [0.22, 0.18], [0.14, 0.34], [0.11, 0.92],
        [0.08, 1.05], [0.065, 3.65], [0.12, 3.80], [0.09, 3.88],
      ], 20, colSteelDark, { groundY: 0.0 });
      // Warm-amber emissive globe lantern
      poolGlow.get(256).addSphere(lx, 4.18, lz, 0.24, 0.26, 0.24, 12, 16, colAmber, { groundY: 0.0 });
      // Decorative steel finial crown
      poolSteel.get(48).addCylinder(lx, 4.42, lz, 0.14, 0.02, 0.22, 16, colSteelDark, { groundY: 0.0 });
    }

    // 14 Sculpted Steel & Amber-ring Plaza Bollards flanking the Av. Beethoven curb & entrance approach
    const bollardXs = [-11.5, -9.2, -7.2, -5.2, -3.2, 3.2, 5.2, 7.2, 9.2, 11.5];
    for (const bx of bollardXs) {
      poolSteel.get(64).addCylinder(bx, 0.16, 12.15, 0.11, 0.095, 0.88, 12, colSteelDark, { groundY: 0.0 });
      poolGlow.get(32).addCylinder(bx, 0.92, 12.15, 0.102, 0.102, 0.06, 12, colAccent, { groundY: 0.0 });
      poolSteel.get(32).addSphere(bx, 1.04, 12.15, 0.095, 0.04, 0.095, 5, 10, colSteel, { groundY: 0.0 });
    }
    for (const [bx, bz] of [[-2.4, 8.2], [2.4, 8.2], [-2.4, 6.8], [2.4, 6.8]]) {
      poolSteel.get(64).addCylinder(bx, P_BASE_Y, bz, 0.10, 0.09, 0.84, 12, colSteelDark, { groundY: 0.0 });
      poolGlow.get(32).addCylinder(bx, P_BASE_Y + 0.72, bz, 0.098, 0.098, 0.055, 12, colAmber, { groundY: 0.0 });
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // =========================================================================
  // Root Node Assembly (exact requiredParts order, no mesh on root)
  // =========================================================================
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const childNames = [];
  for (const req of entry.requiredParts) {
    if (req !== rootName && nodeMap.has(req)) childNames.push(req);
  }
  if (!childNames.includes("entrance_main") && nodeMap.has("entrance_main")) {
    childNames.push("entrance_main");
  }
  const childIndices = childNames.map((n) => nodeMap.get(n));

  scene.addNode({
    name: rootName,
    children: childIndices,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const partsList = [rootName, ...childNames];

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
    yawDeg: entry.yawDeg ?? 0,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: partsList,
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: PAV_FRONT_Z,
        widthM: 3.4,
        heightM: 3.8,
        hollowDepthM: 5.4,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`[OK] Built ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.kb} KB | minY=${stats.bboxMin[1]} maxY=${stats.bboxMax[1]}`);
}

buildL67();
