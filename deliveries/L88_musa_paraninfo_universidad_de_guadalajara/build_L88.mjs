#!/usr/bin/env node
/**
 * Wave-6 Landmark Shard Builder: L88
 * MUSA Paraninfo Universidad de Guadalajara (Av. Juarez)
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
const SHARD_ID = "L88";
const BUILDER_NAME = "build_L88.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Av. Juarez";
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

function addBalustradeRun(pool, x0, z0, x1, z1, yBase, height, rgba, opts = {}) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.4) return;
  const yaw = Math.atan2(-dz, dx);
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const railH = Math.min(0.18, height * 0.16);
  const postH = height - railH * 2;

  const mbBase = pool.get(64);
  mbBase.addBox(cx, yBase + railH * 0.5, cz, len, railH, 0.34, shadeColor(rgba, 0.94), { ...opts, yaw });
  mbBase.addBox(cx, yBase + height - railH * 0.5, cz, len + 0.06, railH, 0.40, shadeColor(rgba, 1.04), { ...opts, yaw });

  const spacing = opts.spacing ?? 0.52;
  const count = Math.max(2, Math.floor((len - 0.3) / spacing));
  const profile = [
    [0.09, 0.0],
    [0.10, postH * 0.12],
    [0.06, postH * 0.24],
    [0.105, postH * 0.46],
    [0.095, postH * 0.58],
    [0.055, postH * 0.78],
    [0.09, postH * 0.90],
    [0.095, postH],
  ];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const bx = x0 + dx * t;
    const bz = z0 + dz * t;
    pool.get(200).addLathe(bx, yBase + railH, bz, profile, 8, rgba, opts);
  }
}

function addNeoclassicalPediment(pool, cx, y0, cz, width, height, depth, faceRgba, trimRgba, opts = {}) {
  const yaw = opts.yaw ?? 0.0;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    cx + lx * cy + lz * sy,
    y0 + ly,
    cz - lx * sy + lz * cy,
  ];
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const inset = 0.28;

  const mb = pool.get(256);
  // Entablature bed
  mb.addBox(cx, y0 + 0.16, cz, width + 0.4, 0.32, depth + 0.24, trimRgba, { ...opts, yaw });

  // Solid recessed tympanum triangular prism
  const tY0 = y0 + 0.32;
  const tY1 = y0 + height - 0.22;
  const pFL = xform(-hw + inset, 0.32, hd - 0.18);
  const pFR = xform(hw - inset, 0.32, hd - 0.18);
  const pFT = xform(0, height - 0.22, hd - 0.18);
  const pBL = xform(-hw + inset, 0.32, -hd);
  const pBR = xform(hw - inset, 0.32, -hd);
  const pBT = xform(0, height - 0.22, -hd);

  mb.addFlatQuad(pFL, pFR, pFT, pFT, shadeColor(faceRgba, 0.90), opts);
  mb.addFlatQuad(pBR, pBL, pBT, pBT, shadeColor(faceRgba, 0.88), opts);
  mb.addFlatQuad(pBL, pFL, pFT, pBT, shadeColor(faceRgba, 0.92), opts);
  mb.addFlatQuad(pFR, pBR, pBT, pFT, shadeColor(faceRgba, 0.92), opts);

  // Raking cornice slopes (left and right beams)
  const slopeLen = Math.hypot(hw + 0.35, height + 0.08);
  const slopeAng = Math.atan2(height - 0.22, hw + 0.12);
  for (const side of [-1, 1]) {
    const midX = side * (hw * 0.5);
    const midY = (tY0 + tY1) * 0.5 + 0.16;
    const steps = 10;
    for (let s = 0; s < steps; s++) {
      const f = (s + 0.5) / steps;
      const lx = side * (hw + 0.35) * (1 - f);
      const ly = 0.32 + (height + 0.08) * f;
      const pos = xform(lx, ly, 0);
      mb.addBox(pos[0], pos[1], pos[2], slopeLen / steps + 0.22, 0.36, depth + 0.36, trimRgba, {
        ...opts,
        yaw,
      });
    }
    void midX;
    void midY;
    void slopeAng;
  }

  // Dentil course along lower cornice
  const dentils = Math.max(6, Math.floor(width / 0.52));
  for (let i = 0; i < dentils; i++) {
    const lx = -hw + 0.35 + ((width - 0.7) * i) / (dentils - 1);
    const pos = xform(lx, 0.08, hd + 0.12);
    mb.addBox(pos[0], pos[1], pos[2], 0.20, 0.20, 0.18, trimRgba, { ...opts, yaw });
  }

  // Central ornamental medallion / crest on tympanum
  const medPos = xform(0, 0.32 + (height - 0.6) * 0.36, hd - 0.04);
  mb.addCylinder(medPos[0], medPos[1] - 0.38, medPos[2], 0.68, 0.68, 0.16, 16, shadeColor(trimRgba, 1.06), {
    ...opts,
  });

  // Crown and corner acroteria pedestals
  for (const [ax, ay, s] of [
    [0, height + 0.32, 0.62],
    [-hw - 0.1, 0.58, 0.42],
    [hw + 0.1, 0.58, 0.42],
  ]) {
    const ap = xform(ax, ay, hd - 0.1);
    mb.addBox(ap[0], ap[1], ap[2], s, s * 1.1, s, shadeColor(trimRgba, 1.05), { ...opts, yaw });
  }
}

function addCorinthianColumn(poolStone, poolTrim, x, y0, z, shaftH, rBot, rTop, colStone, colTrim, opts = {}) {
  const baseH = rBot * 1.45;
  const capH = rTop * 2.15;
  const bodyH = Math.max(1.2, shaftH - baseH - capH);

  // Square plinth + molded attic torus base
  poolTrim.get(320).addBox(x, y0 + baseH * 0.28, z, rBot * 2.7, baseH * 0.56, rBot * 2.7, shadeColor(colTrim, 0.94), opts);
  poolTrim.get(360).addLathe(
    x,
    y0 + baseH * 0.56,
    z,
    [
      [rBot * 1.32, 0.0],
      [rBot * 1.36, baseH * 0.14],
      [rBot * 1.08, baseH * 0.28],
      [rBot * 1.18, baseH * 0.38],
      [rBot * 1.02, baseH * 0.44],
    ],
    14,
    colTrim,
    opts
  );

  // Fluted neoclassical shaft with subtle entasis
  poolStone.get(1600).addCylinder(x, y0 + baseH, z, rBot, rTop, bodyH, 16, colStone, {
    ...opts,
    flutes: 14,
    fluteDepth: 0.07,
    entasis: rBot * 0.08,
    rings: 4,
    capTop: false,
    capBottom: false,
  });

  // Sculpted Corinthian bell capital + abacus
  const capY = y0 + baseH + bodyH;
  poolTrim.get(400).addLathe(
    x,
    capY,
    z,
    [
      [rTop * 1.04, 0.0],
      [rTop * 1.16, capH * 0.14],
      [rTop * 1.08, capH * 0.28],
      [rTop * 1.38, capH * 0.62],
      [rTop * 1.54, capH * 0.80],
      [rTop * 1.48, capH * 0.88],
    ],
    12,
    shadeColor(colTrim, 1.04),
    opts
  );
  poolTrim.get(64).addBox(x, capY + capH * 0.92, z, rTop * 2.95, capH * 0.18, rTop * 2.95, shadeColor(colTrim, 1.06), opts);
}

function addNeoclassicalWindow(poolFrame, poolGlass, poolIron, cx, y0, cz, w, h, yaw, colTrim, colGlass, colIron, withBalcony = false) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xform = (lx, ly, lz) => [
    cx + lx * cy + lz * sy,
    y0 + ly,
    cz - lx * sy + lz * cy,
  ];

  // Recessed warm glass pane
  const gp = xform(0, h * 0.5, -0.18);
  poolGlass.get(64).addBox(gp[0], gp[1], gp[2], w - 0.24, h - 0.28, 0.08, colGlass, { yaw, groundY: 0.0 });

  // Mullions (vertical + 2 horizontal transoms)
  const vp = xform(0, h * 0.5, -0.11);
  poolFrame.get(64).addBox(vp[0], vp[1], vp[2], 0.09, h - 0.24, 0.10, colIron, { yaw });
  for (const ty of [0.34, 0.68]) {
    const hp = xform(0, h * ty, -0.11);
    poolFrame.get(64).addBox(hp[0], hp[1], hp[2], w - 0.2, 0.08, 0.10, colIron, { yaw });
  }

  // Molded surround arch + side pilasters
  poolFrame.get(650).addArch(cx, y0, cz, w + 0.36, h + 0.24, 0.42, 0.22, 12, colTrim, {
    yaw,
    spandrel: false,
    keystone: true,
    groundY: 0.0,
  });

  // Window sill corbel ledge
  const sp = xform(0, 0.04, 0.22);
  poolFrame.get(64).addBox(sp[0], sp[1], sp[2], w + 0.58, 0.22, 0.46, shadeColor(colTrim, 1.04), { yaw });

  if (withBalcony) {
    // Cantilevered stone slab + wrought-iron railing
    const bp = xform(0, -0.10, 0.48);
    poolFrame.get(64).addBox(bp[0], bp[1], bp[2], w + 0.72, 0.20, 0.88, shadeColor(colTrim, 0.96), { yaw });
    const railH = 0.96;
    const fTop = xform(0, railH, 0.84);
    poolIron.get(64).addBox(fTop[0], fTop[1], fTop[2], w + 0.62, 0.07, 0.07, colIron, { yaw });
    for (const sx of [-1, 1]) {
      const sTop = xform(sx * (w * 0.5 + 0.28), railH, 0.42);
      poolIron.get(64).addBox(sTop[0], sTop[1], sTop[2], 0.07, 0.07, 0.84, colIron, { yaw });
    }
    const pickets = Math.max(6, Math.floor(w / 0.24));
    for (let p = 0; p <= pickets; p++) {
      const lx = -(w * 0.5 + 0.24) + ((w + 0.48) * p) / pickets;
      const pk = xform(lx, railH * 0.5, 0.84);
      poolIron.get(40).addBox(pk[0], pk[1], pk[2], 0.045, railH, 0.045, colIron, { yaw });
    }
  }
}

function addLampPost(poolIron, poolGlow, x, y0, z, colIron, colGlow, height = 4.9) {
  const mb = poolIron.get(420);
  // Molded octagonal cast-iron pedestal
  mb.addLathe(
    x,
    y0,
    z,
    [
      [0.28, 0.0],
      [0.28, 0.16],
      [0.21, 0.28],
      [0.19, 0.95],
      [0.23, 1.04],
      [0.12, 1.24],
      [0.09, height - 0.55],
      [0.16, height - 0.46],
      [0.08, height - 0.36],
    ],
    10,
    colIron,
    { groundY: y0 }
  );
  // Crossbar arm + finial cap
  mb.addBox(x, y0 + height - 0.65, z, 0.86, 0.06, 0.06, colIron, { groundY: y0 });
  const gl = poolGlow.get(320);
  gl.addSphere(x - 0.36, y0 + height - 0.32, z, 0.18, 0.22, 0.18, 8, 10, colGlow, { groundY: y0 });
  gl.addSphere(x + 0.36, y0 + height - 0.32, z, 0.18, 0.22, 0.18, 8, 10, colGlow, { groundY: y0 });
  gl.addSphere(x, y0 + height + 0.06, z, 0.22, 0.28, 0.22, 8, 10, colGlow, { groundY: y0 });
  // Small bronze lantern caps
  mb.addCylinder(x - 0.36, y0 + height - 0.10, z, 0.16, 0.03, 0.14, 8, colIron, { groundY: y0 });
  mb.addCylinder(x + 0.36, y0 + height - 0.10, z, 0.16, 0.03, 0.14, 8, colIron, { groundY: y0 });
  mb.addCylinder(x, y0 + height + 0.32, z, 0.20, 0.03, 0.18, 8, colIron, { groundY: y0 });
}

function addBollard(poolIron, poolGlow, x, y0, z, colIron, colGlow) {
  poolIron.get(220).addLathe(
    x,
    y0,
    z,
    [
      [0.14, 0.0],
      [0.14, 0.08],
      [0.10, 0.14],
      [0.10, 0.86],
      [0.125, 0.92],
      [0.095, 1.0],
      [0.0, 1.05],
    ],
    10,
    colIron,
    { groundY: y0 }
  );
  poolGlow.get(96).addCylinder(x, y0 + 0.78, z, 0.106, 0.106, 0.06, 10, colGlow, { groundY: y0 });
}

function addBench(poolWood, poolIron, x, y0, z, yaw, colWood, colIron) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const xf = (lx, ly, lz) => [x + lx * cy + lz * sy, y0 + ly, z - lx * sy + lz * cy];

  for (const sx of [-0.95, 0.0, 0.95]) {
    const leg = xf(sx, 0.22, 0);
    poolIron.get(40).addBox(leg[0], leg[1], leg[2], 0.08, 0.44, 0.56, colIron, { yaw, groundY: y0 });
    const bk = xf(sx, 0.66, -0.24);
    poolIron.get(40).addBox(bk[0], bk[1], bk[2], 0.07, 0.50, 0.07, colIron, { yaw, groundY: y0 });
  }
  for (let i = 0; i < 4; i++) {
    const st = xf(0, 0.46, -0.18 + i * 0.13);
    poolWood.get(32).addBox(st[0], st[1], st[2], 2.2, 0.055, 0.10, shadeColor(colWood, 0.92 + i * 0.03), { yaw, groundY: y0 });
  }
  for (let i = 0; i < 3; i++) {
    const bs = xf(0, 0.62 + i * 0.13, -0.24);
    poolWood.get(32).addBox(bs[0], bs[1], bs[2], 2.2, 0.09, 0.05, shadeColor(colWood, 0.94 + i * 0.03), { yaw, groundY: y0 });
  }
}

function buildL88() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L88_MUSA_Paraninfo_Universidad_de_Guadalajara");

  // Warm Zero-Blue Neoclassical Sandstone & Patina Bronze Materials
  const matCantera = scene.addMaterial("Cantera_Dorada_MUSA", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matTrimStone = scene.addMaterial("Cantera_Moldura_Paraninfo", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Terracota_Y_Azotea_MUSA", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.84,
  });
  const matIronBronze = scene.addMaterial("Herreria_Y_Bronce_MUSA", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.30,
  });
  const matCopperDome = scene.addMaterial("Cupula_Patina_Verde_MUSA", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.56,
    roughnessFactor: 0.38,
    doubleSided: true,
  });
  const matWarmGlass = scene.addMaterial("Vitral_Ambar_Paraninfo", {
    baseColorFactor: [0.36, 0.28, 0.20, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.10,
    doubleSided: true,
  });
  const matBotanical = scene.addMaterial("Arbolado_Av_Juarez", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.78,
    doubleSided: true,
  });
  const matWarmOled = scene.addMaterial("Luminarias_Ambar_MUSA", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.98, 0.56, 0.12],
    doubleSided: true,
  });

  const matAsphalt = scene.addMaterial("Asfalto_Av_Juarez", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.92,
  });

  // Palette directly derived from WORK_QUEUE.json (strictly warm, zero cool-blue/cyan)
  const colSandstone = hexToLinear("#DFC5A2");
  const colCantera = hexToLinear("#C9A173");
  const colTerracotta = hexToLinear("#8E4B32");
  const colDarkStone = hexToLinear("#3A3632");
  const colPatinaGreen = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colOrange = hexToLinear("#FF6B00");
  const colConcrete = hexToLinear("#C6B8A6");
  const colAsphalt = hexToLinear("#302B28");
  const colWood = hexToLinear("#6E4428");
  const colBronze = hexToLinear("#8F6438");
  const colFoliage = hexToLinear("#3D6E4E");
  const colPrimavera = hexToLinear("#D8914E");

  const nodeMap = new Map();

  // Exact Spatial Layout:
  // Parcel X in [-29, +29] (58m), Z in [-24, +24] (48m), Y in [0.000, 24.000]
  // Av. Juarez asphalt apron: Z in [+20.0, +24.0], Y = 0.000..0.020
  // Raised 0.16m banqueta / plaza: X in [-29.0, +29.0], Z in [-24.0, +20.0]
  // Main building footprint: X in [-23.5, +23.5] (47m), Z in [-16.0, +16.0] (32m)
  // Front facade wall: STRICTLY at Z = +16.0
  // TRUE OPEN entrance_main: X in [-2.0, +2.0] (4.0m wide), Y in [0.16, 4.96] (4.8m tall),
  //   hollow walkable vestibule Z = +16.0 -> +9.4 (6.6m deep)!

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps (minY = 0.0000, 0.16m banqueta, curbs, ramps, stepped podium)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Plinth_And_Steps");
    const poolBase = createPrimPool(grp, matAsphalt, "plaza_asphalt_base");
    const poolStone = createPrimPool(grp, matCantera, "plaza_banqueta_stone");
    const poolTrim = createPrimPool(grp, matTrimStone, "plaza_curbs_ramps");
    const poolTerra = createPrimPool(grp, matTerracotta, "plaza_pavers_accent");

    // Strict Y = 0.0000 ground asphalt plate across full 58x48m footprint
    poolBase.get(64).addBox(0, 0.01, 0, 58.0, 0.02, 48.0, colAsphalt, { groundY: 0.0 });

    // Av. Juarez asphalt markings (warm amber/cream dashed lane lines)
    for (let x = -25.0; x <= 25.0; x += 6.25) {
      poolTrim.get(32).addBox(x, 0.026, 22.0, 2.8, 0.012, 0.20, shadeColor(colConcrete, 0.96), { groundY: 0.0 });
    }
    // Crosswalk zebra bars on +Z corner sides
    for (const cx of [-24.5, 24.5]) {
      for (let z = 20.6; z <= 23.6; z += 0.65) {
        poolTrim.get(32).addBox(cx, 0.026, z, 2.4, 0.012, 0.34, shadeColor(colConcrete, 0.92), { groundY: 0.0 });
      }
    }

    // Continuous raised 0.16m banqueta & plaza slab (Z: -24.0..+20.0)
    poolStone.get(64).addBox(0, 0.08, -2.0, 58.0, 0.16, 44.0, colConcrete, { groundY: 0.0 });

    // Beveled concrete curb lip along Av. Juarez (Z = +20.0)
    poolTrim.get(64).addCorniceProfile(0, 0.0, 20.0, 58.0, 0.28, [
      [0.0, 0.0],
      [0.24, 0.0],
      [0.24, 0.12],
      [0.18, 0.16],
      [0.0, 0.16],
    ], shadeColor(colConcrete, 0.88), { groundY: 0.0 });

    // Yellow tactile wheelchair corner ramps (zero-blue warm amber #FFB74D)
    for (const rx of [-27.2, 27.2]) {
      poolTrim.get(64).addBox(rx, 0.168, 19.1, 2.2, 0.016, 1.4, colAmber, { groundY: 0.16 });
      for (let i = -3; i <= 3; i++) {
        for (let j = -1; j <= 1; j++) {
          poolTrim.get(32).addBox(rx + i * 0.26, 0.182, 19.1 + j * 0.34, 0.09, 0.018, 0.09, colOrange, { groundY: 0.16 });
        }
      }
    }

    // Decorative terracotta & cantera plaza paving grid around front apron
    for (let x = -22.5; x <= 22.5; x += 4.5) {
      poolTerra.get(32).addBox(x, 0.166, 18.0, 0.32, 0.012, 3.8, shadeColor(colTerracotta, 0.92), { groundY: 0.16 });
    }
    poolTerra.get(32).addBox(0, 0.168, 17.8, 7.6, 0.016, 4.2, shadeColor(colTerracotta, 1.05), { groundY: 0.16 });

    // Building podium plinth split cleanly around the walkable central entrance (X in [-2.2, +2.2])
    // Left and right podium wings (Y = 0.16..1.20)
    poolTrim.get(64).addBox(-12.85, 0.68, 0.0, 21.3, 1.04, 32.0, colCantera, { groundY: 0.16 });
    poolTrim.get(64).addBox(12.85, 0.68, 0.0, 21.3, 1.04, 32.0, colCantera, { groundY: 0.16 });
    // Rear podium behind vestibule (Z: -16.0..+9.2)
    poolTrim.get(64).addBox(0.0, 0.68, -3.4, 4.4, 1.04, 25.2, colCantera, { groundY: 0.16 });

    // Flanking monumental plinth steps on +Z portico sides (keep central entrance X in [-2.2,+2.2] clear & flat at Y=0.16!)
    for (const side of [-1, 1]) {
      for (let s = 0; s < 5; s++) {
        const sy = 0.16 + (s + 0.5) * 0.208;
        const sz = 18.2 - s * 0.44;
        const sx = side * 5.6;
        poolTrim.get(64).addBox(sx, sy, sz, 6.4, 0.208, 0.48, shadeColor(colSandstone, 0.92 + s * 0.02), { groundY: 0.16 });
      }
      // Side cheek walls flanking the central entrance carpet
      poolTrim.get(64).addBox(side * 2.45, 0.68, 17.2, 0.48, 1.04, 2.4, shadeColor(colCantera, 0.98), { groundY: 0.16 });
    }

    // Perimeter low molded podium base course
    poolTrim.get(160).addBox(0, 1.24, -16.0, 47.4, 0.24, 0.48, shadeColor(colSandstone, 0.96), { groundY: 0.16 });
    poolTrim.get(160).addBox(-23.5, 1.24, 0, 0.48, 0.24, 32.4, shadeColor(colSandstone, 0.96), { groundY: 0.16 });
    poolTrim.get(160).addBox(23.5, 1.24, 0, 0.48, 0.24, 32.4, shadeColor(colSandstone, 0.96), { groundY: 0.16 });

    nodeMap.set("Plaza_Plinth_And_Steps", scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grp.index }));
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (hollow around entrance_main Z:+16 -> +9.4, X:-2..+2)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Primary_Architectural_Volume");
    const poolWall = createPrimPool(grp, matCantera, "main_masonry_walls");
    const poolTrim = createPrimPool(grp, matTrimStone, "main_rustication_quoins");

    const wallY0 = 1.20;
    const wallH = 13.20; // top at Y = 14.40
    const wallCy = wallY0 + wallH * 0.5;

    // Split front wall (+Z at Z=+16.0) around the hollow entrance portal (X in [-2.1, +2.1], Y in [0.16, 4.96])
    poolWall.get(64).addBox(-12.8, wallCy, 15.6, 21.4, wallH, 0.8, colSandstone, { groundY: 0.0 });
    poolWall.get(64).addBox(12.8, wallCy, 15.6, 21.4, wallH, 0.8, colSandstone, { groundY: 0.0 });
    // Upper transom wall ABOVE the open entrance portal (Y = 4.96..14.40)
    const transH = 14.40 - 4.96;
    poolWall.get(64).addBox(0, 4.96 + transH * 0.5, 15.6, 4.2, transH, 0.8, colSandstone, { groundY: 0.0 });

    // Solid side & rear exterior shell enclosing the grand hall (Z: -16.0..+15.2)
    poolWall.get(64).addBox(-23.1, wallCy, 0.0, 0.8, wallH, 32.0, colSandstone, { groundY: 0.0 });
    poolWall.get(64).addBox(23.1, wallCy, 0.0, 0.8, wallH, 32.0, colSandstone, { groundY: 0.0 });
    poolWall.get(64).addBox(0.0, wallCy, -15.6, 47.0, wallH, 0.8, colSandstone, { groundY: 0.0 });

    // Interior core block set behind the hollow entrance vestibule (Z: -15.2..+9.2)
    poolWall.get(64).addBox(0.0, wallCy, -3.0, 45.2, wallH, 24.4, shadeColor(colSandstone, 0.86), { groundY: 0.0 });

    // Slightly projecting end pavilions on all 4 corners for Baroque/Beaux-Arts silhouette
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = sx * 21.0;
        const pz = sz * 13.8;
        poolWall.get(64).addBox(px, wallCy, pz, 5.4, wallH, 5.2, shadeColor(colSandstone, 1.02), { groundY: 0.0 });
        // Rusticated corner quoins
        for (let q = 0; q < 14; q++) {
          const qy = wallY0 + 0.5 + q * 0.92;
          const qw = q % 2 === 0 ? 0.92 : 0.62;
          const qd = q % 2 === 0 ? 0.62 : 0.92;
          poolTrim.get(32).addBox(sx * 23.65, qy, sz * 16.35, qw, 0.44, qd, shadeColor(colCantera, 1.02), { groundY: 0.0 });
        }
      }
    }

    // Horizontal ground-floor rustication bands (skip central entrance X in [-2.4, +2.4]!)
    for (let r = 0; r < 6; r++) {
      const ry = 1.65 + r * 0.72;
      for (const side of [-1, 1]) {
        poolTrim.get(32).addBox(side * 13.0, ry, 16.06, 20.6, 0.16, 0.18, shadeColor(colCantera, 0.94), { groundY: 0.0 });
      }
      poolTrim.get(32).addBox(0, ry, -16.06, 46.8, 0.16, 0.18, shadeColor(colCantera, 0.94), { groundY: 0.0 });
      for (const side of [-1, 1]) {
        poolTrim.get(32).addBox(side * 23.56, ry, 0, 0.18, 0.16, 31.8, shadeColor(colCantera, 0.94), { groundY: 0.0 });
      }
    }

    nodeMap.set("Primary_Architectural_Volume", scene.addNode({ name: "Primary_Architectural_Volume", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (TRUE OPEN walkable portal + 6.6m hollow furnished foyer)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "entrance_stone_jambs");
    const poolTrim = createPrimPool(grp, matTrimStone, "entrance_arch_trim");
    const poolIron = createPrimPool(grp, matIronBronze, "entrance_bronze_doors");
    const poolGlow = createPrimPool(grp, matWarmOled, "entrance_warm_sconces");

    // Hollow floor flush with plaza banqueta (Y = 0.16) running 6.6m deep (Z: +16.2 -> +9.4)
    poolStone.get(64).addBox(0, 0.16, 12.8, 4.4, 0.04, 6.8, shadeColor(colSandstone, 0.92), { groundY: 0.16 });
    // Inner vestibule side walls
    poolStone.get(64).addBox(-2.2, 2.56, 12.6, 0.4, 4.8, 6.8, shadeColor(colCantera, 0.88), { groundY: 0.16 });
    poolStone.get(64).addBox(2.2, 2.56, 12.6, 0.4, 4.8, 6.8, shadeColor(colCantera, 0.88), { groundY: 0.16 });
    // Inner vestibule coffered ceiling (Y = 4.96)
    poolTrim.get(64).addBox(0, 5.06, 12.6, 4.8, 0.24, 6.8, shadeColor(colSandstone, 0.95), { groundY: 0.16 });
    for (let z = 10.4; z <= 15.0; z += 1.5) {
      poolTrim.get(32).addBox(0, 4.90, z, 4.2, 0.16, 0.22, colCantera, { groundY: 0.16 });
    }
    // Inner foyer rear wall at Z = +9.4 with sculpted double bronze museum doors
    poolIron.get(64).addBox(0, 2.46, 9.35, 3.8, 4.6, 0.16, shadeColor(colDarkStone, 0.95), { groundY: 0.16 });
    for (const sx of [-0.95, 0.95]) {
      for (const py of [1.2, 2.6, 3.8]) {
        poolIron.get(32).addBox(sx, py, 9.46, 1.35, 0.88, 0.08, colBronze, { groundY: 0.16 });
      }
    }

    // Sculpted stone front portal arch & projecting canopy/lintel around opening
    poolTrim.get(700).addArch(0, 0.16, 16.25, 5.4, 4.95, 0.72, 0.65, 16, colTrimStone(colSandstone), {
      spandrel: false,
      keystone: true,
      groundY: 0.16,
    });
    // Left and right projecting portal jamb piers
    for (const sx of [-1, 1]) {
      poolTrim.get(64).addBox(sx * 2.42, 2.56, 16.28, 0.72, 4.8, 0.95, shadeColor(colSandstone, 1.02), { groundY: 0.16 });
      // Warm amber OLED sconces inside jambs and flanking outside
      poolGlow.get(160).addSphere(sx * 1.88, 2.95, 14.2, 0.18, 0.26, 0.18, 8, 10, colAmber, { groundY: 0.16 });
      poolGlow.get(160).addSphere(sx * 1.88, 2.95, 11.4, 0.18, 0.26, 0.18, 8, 10, colAmber, { groundY: 0.16 });
      poolGlow.get(160).addSphere(sx * 2.95, 3.25, 16.55, 0.20, 0.28, 0.20, 8, 10, colOrange, { groundY: 0.16 });
    }
    // Proud carved stone canopy/marquee above portal (Y = 5.25)
    poolTrim.get(64).addBox(0, 5.38, 16.95, 6.2, 0.44, 1.85, shadeColor(colSandstone, 1.04), { groundY: 0.16 });
    poolGlow.get(32).addBox(0, 5.14, 17.55, 5.4, 0.07, 0.14, colAmber, { groundY: 0.16 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. Sculpted_Facade_Or_Colonade (Grand projecting portico, fluted columns, pediment, pilasters)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
    const poolStone = createPrimPool(grp, matCantera, "facade_colonade_stone");
    const poolTrim = createPrimPool(grp, matTrimStone, "facade_colonade_trim");
    const poolGlow = createPrimPool(grp, matWarmOled, "facade_accent_strips");

    // Grand central projecting portico with 6 colossal fluted Corinthian columns flanking the entrance
    const colXs = [-7.8, -5.2, -3.1, 3.1, 5.2, 7.8];
    for (const cx of colXs) {
      addCorinthianColumn(poolStone, poolTrim, cx, 1.20, 17.6, 12.2, 0.56, 0.46, colSandstone, shadeColor(colCantera, 1.06), {
        groundY: 0.0,
      });
    }

    // Portico roof entablature spanning above columns (Z: 15.8..18.4, Y: 13.4..14.6)
    poolTrim.get(64).addBox(0, 14.0, 17.1, 18.2, 1.2, 2.8, shadeColor(colSandstone, 1.02), { groundY: 0.0 });

    // Sculpted neoclassical triangular pediment crowning the Av. Juarez portico
    addNeoclassicalPediment(poolStone, 0, 14.6, 17.15, 18.6, 3.8, 2.8, colCantera, shadeColor(colSandstone, 1.06), {
      groundY: 0.0,
    });

    // Subtle warm-amber facade accent wash strip tucked beneath portico cornice
    poolGlow.get(32).addBox(0, 13.38, 18.18, 16.4, 0.10, 0.14, colAmber, { groundY: 0.0 });

    // Engaged pilasters articulating front, side, and rear walls
    for (const px of [-17.5, -13.5, -9.8, 9.8, 13.5, 17.5]) {
      poolTrim.get(48).addBox(px, 7.8, 16.12, 0.92, 13.2, 0.36, shadeColor(colCantera, 1.02), { groundY: 0.0 });
      poolTrim.get(48).addBox(px, 13.9, 16.18, 1.18, 0.52, 0.48, shadeColor(colSandstone, 1.06), { groundY: 0.0 });
      // Rear pilasters
      poolTrim.get(48).addBox(px, 7.8, -16.12, 0.92, 13.2, 0.36, shadeColor(colCantera, 1.02), { groundY: 0.0 });
    }
    for (let pz = -10.5; pz <= 10.5; pz += 5.25) {
      for (const sx of [-1, 1]) {
        poolTrim.get(48).addBox(sx * 23.62, 7.8, pz, 0.36, 13.2, 0.92, shadeColor(colCantera, 1.02), { groundY: 0.0 });
        poolTrim.get(48).addBox(sx * 23.68, 13.9, pz, 0.48, 0.52, 1.18, shadeColor(colSandstone, 1.06), { groundY: 0.0 });
      }
    }

    // Secondary sculpted triangular pediments above front corner pavilions
    for (const sx of [-1, 1]) {
      addNeoclassicalPediment(poolStone, sx * 21.0, 14.6, 15.85, 6.4, 1.85, 1.1, colCantera, shadeColor(colSandstone, 1.06), {
        groundY: 0.0,
      });
    }

    // Arcade colonnade bays along the rear courtyard facade
    poolStone.get(2800).addArcadeRow(0, 1.20, -16.25, 6, 4.6, 5.2, 0.75, 0.72, colSandstone, {
      yaw: Math.PI,
      segs: 12,
      keystone: true,
      groundY: 0.0,
    });

    nodeMap.set("Sculpted_Facade_Or_Colonade", scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grp.index }));
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames (Arched neoclassical windows + balconies all sides)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Recessed_Glazing_And_Frames");
    const poolFrame = createPrimPool(grp, matTrimStone, "window_stone_frames");
    const poolGlass = createPrimPool(grp, matWarmGlass, "window_warm_glazing");
    const poolIron = createPrimPool(grp, matIronBronze, "window_iron_balconies");

    // Front (+Z) wing windows (ground + piano nobile with wrought-iron balconies)
    for (const wx of [-15.5, -11.65, 11.65, 15.5]) {
      addNeoclassicalWindow(poolFrame, poolGlass, poolIron, wx, 2.2, 16.05, 2.1, 3.8, 0.0, colSandstone, colAmber, colDarkStone, false);
      addNeoclassicalWindow(poolFrame, poolGlass, poolIron, wx, 7.6, 16.05, 2.1, 4.2, 0.0, colSandstone, colAmber, colDarkStone, true);
    }
    // Front pavilion tall arched windows
    for (const wx of [-21.0, 21.0]) {
      addNeoclassicalWindow(poolFrame, poolGlass, poolIron, wx, 7.6, 16.45, 2.3, 4.4, 0.0, colSandstone, colAmber, colDarkStone, true);
    }
    // Central upper piano nobile window above entrance_main
    addNeoclassicalWindow(poolFrame, poolGlass, poolIron, 0, 7.6, 16.05, 2.6, 4.4, 0.0, colSandstone, colAmber, colDarkStone, true);

    // Side (+X and -X) arched windows (5 bays each)
    for (const sx of [-1, 1]) {
      const yaw = sx === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      for (const wz of [-8.0, -4.0, 0.0, 4.0, 8.0]) {
        addNeoclassicalWindow(poolFrame, poolGlass, poolIron, sx * 23.55, 2.2, wz, 2.0, 3.6, yaw, colSandstone, colAmber, colDarkStone, false);
        addNeoclassicalWindow(poolFrame, poolGlass, poolIron, sx * 23.55, 7.6, wz, 2.0, 4.1, yaw, colSandstone, colAmber, colDarkStone, true);
      }
    }

    // Rear (-Z) upper windows above the arcade
    for (const wx of [-15.5, -11.5, -7.5, -3.5, 3.5, 7.5, 11.5, 15.5]) {
      addNeoclassicalWindow(poolFrame, poolGlass, poolIron, wx, 7.6, -16.05, 1.9, 3.9, Math.PI, colSandstone, colAmber, colDarkStone, false);
    }

    nodeMap.set("Recessed_Glazing_And_Frames", scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grp.index }));
  }

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim (Stepped cornices, stringcourses, balustrades, corner urns)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Cornice_And_Parapet_Trim");
    const poolTrim = createPrimPool(grp, matTrimStone, "cornice_entablatures");
    const poolGlow = createPrimPool(grp, matWarmOled, "cornice_night_strips");

    // Mid-height stringcourse wrapping building (Y = 6.75) — split around front portico
    poolTrim.get(160).addCorniceProfile(0, 6.75, 0, 47.2, 0.36, null, shadeColor(colSandstone, 1.05), {
      height: 0.42,
      wrapRect: [47.2, 32.2],
      groundY: 0.0,
    });

    // Grand main roofline cornice entablature wrapping full 47.2x32.2m mass (Y = 14.0..14.68)
    poolTrim.get(320).addCorniceProfile(0, 14.0, 0, 47.6, 0.68, null, shadeColor(colSandstone, 1.06), {
      height: 0.68,
      wrapRect: [47.6, 32.6],
      groundY: 0.0,
    });
    // Subtle warm-amber night cove LED strip along roofline soffit
    for (const sx of [-1, 1]) {
      poolGlow.get(32).addBox(sx * 24.05, 14.02, 0, 0.08, 0.08, 30.8, colAmber, { groundY: 0.0 });
    }
    poolGlow.get(32).addBox(0, 14.02, -16.55, 45.6, 0.08, 0.08, colAmber, { groundY: 0.0 });

    // Sculpted roof parapet balustrades (Y = 14.68..15.88)
    addBalustradeRun(poolTrim, -18.0, 16.0, -9.2, 16.0, 14.68, 1.18, colSandstone, { groundY: 0.0, spacing: 0.56 });
    addBalustradeRun(poolTrim, 9.2, 16.0, 18.0, 16.0, 14.68, 1.18, colSandstone, { groundY: 0.0, spacing: 0.56 });
    addBalustradeRun(poolTrim, -23.4, -16.0, 23.4, -16.0, 14.68, 1.18, colSandstone, { groundY: 0.0, spacing: 0.62 });
    addBalustradeRun(poolTrim, -23.4, -15.6, -23.4, 15.6, 14.68, 1.18, colSandstone, { groundY: 0.0, spacing: 0.62 });
    addBalustradeRun(poolTrim, 23.4, -15.6, 23.4, 15.6, 14.68, 1.18, colSandstone, { groundY: 0.0, spacing: 0.62 });

    // Corner classical pedestals & urn finials
    const urnProfile = [
      [0.34, 0.0],
      [0.34, 0.16],
      [0.16, 0.30],
      [0.42, 0.68],
      [0.46, 0.88],
      [0.24, 1.06],
      [0.30, 1.18],
      [0.0, 1.38],
    ];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const ux = sx * 23.2;
        const uz = sz * 15.8;
        poolTrim.get(64).addBox(ux, 15.32, uz, 1.1, 1.28, 1.1, shadeColor(colCantera, 1.04), { groundY: 0.0 });
        poolTrim.get(280).addLathe(ux, 15.96, uz, urnProfile, 12, shadeColor(colSandstone, 1.06), { groundY: 0.0 });
      }
    }

    nodeMap.set("Cornice_And_Parapet_Trim", scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grp.index }));
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (Iconic ribbed patina dome Y->24.0m, skylights, HVAC, azotea)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
    const poolRoof = createPrimPool(grp, matTerracotta, "azotea_roof_deck");
    const poolTrim = createPrimPool(grp, matTrimStone, "drum_stone_trim");
    const poolDome = createPrimPool(grp, matCopperDome, "cupola_patina_dome");
    const poolGlass = createPrimPool(grp, matWarmGlass, "roof_skylights_glass");
    const poolIron = createPrimPool(grp, matIronBronze, "roof_ribs_finial_hvac");
    const poolGlow = createPrimPool(grp, matWarmOled, "drum_lantern_glow");

    // Terracotta elastomeric azotea roof deck (Y = 14.40..14.68)
    poolRoof.get(64).addBox(0, 14.54, 0, 46.2, 0.28, 31.2, shadeColor(colTerracotta, 0.90), { groundY: 14.4 });

    // Central stepped base plinth for the octagonal cupola drum
    poolTrim.get(64).addBox(0, 15.0, 0, 15.2, 0.68, 15.2, shadeColor(colSandstone, 0.96), { groundY: 14.4 });

    // Octagonal neoclassical drum (Y = 15.34..18.80, radius ~6.6m)
    poolTrim.get(400).addCylinder(0, 15.34, 0, 6.65, 6.50, 3.46, 16, colSandstone, { groundY: 14.4 });
    // Drum upper & lower cornice rings
    poolTrim.get(260).addRing(0, 15.34, 0, 6.3, 6.95, 0.36, 16, shadeColor(colCantera, 1.04), { groundY: 14.4 });
    poolTrim.get(260).addRing(0, 18.42, 0, 6.2, 7.05, 0.42, 16, shadeColor(colSandstone, 1.06), { groundY: 14.4 });

    // Drum paired pilasters + warm-amber clerestory windows
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const wx = Math.cos(a) * 6.58;
      const wz = Math.sin(a) * 6.58;
      const wyaw = Math.atan2(wx, wz);
      poolGlass.get(48).addBox(wx, 17.02, wz, 1.55, 2.05, 0.14, colAmber, { yaw: wyaw, groundY: 14.4 });
      poolGlow.get(48).addBox(wx * 0.99, 17.02, wz * 0.99, 1.32, 1.75, 0.10, colAmber, { yaw: wyaw, groundY: 14.4 });

      const pa = ((i + 0.5) / 8) * TAU;
      const px = Math.cos(pa) * 6.68;
      const pz = Math.sin(pa) * 6.68;
      poolTrim.get(48).addBox(px, 17.04, pz, 0.72, 2.95, 0.62, shadeColor(colSandstone, 1.05), {
        yaw: Math.atan2(px, pz),
        groundY: 14.4,
      });
    }

    // Iconic patina green copper dome shell (Y = 18.80..22.15)
    const domeProfile = [];
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const ang = t * Math.PI * 0.5;
      const r = 6.38 * Math.cos(ang);
      const y = 3.35 * Math.sin(ang);
      domeProfile.push([Math.max(1.15, r), y]);
    }
    poolDome.get(800).addLathe(0, 18.80, 0, domeProfile, 24, colPatinaGreen, { groundY: 14.4 });

    // Raised bronze structural ribs running up the dome meridian
    for (let r = 0; r < 12; r++) {
      const a = (r / 12) * TAU;
      const pts = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const ang = t * Math.PI * 0.48;
        const rad = Math.max(1.18, 6.46 * Math.cos(ang));
        pts.push([Math.cos(a) * rad, 18.80 + 3.36 * Math.sin(ang), Math.sin(a) * rad]);
      }
      poolIron.get(180).addTube(pts, 0.11, 6, colBronze, { groundY: 14.4 });
    }

    // Cupola lantern & bronze finial reaching EXACTLY Y = 24.00m
    poolTrim.get(220).addCylinder(0, 22.12, 0, 1.48, 1.38, 1.05, 12, colSandstone, { groundY: 14.4 });
    poolGlow.get(160).addCylinder(0, 22.28, 0, 1.42, 1.36, 0.62, 12, colAmber, { groundY: 14.4 });
    poolDome.get(200).addCylinder(0, 23.16, 0, 1.56, 0.14, 0.48, 12, colPatinaGreen, { groundY: 14.4 });
    poolIron.get(180).addSphere(0, 23.72, 0, 0.18, 0.18, 0.18, 8, 10, colBronze, { groundY: 14.4 });
    poolIron.get(80).addCylinder(0, 23.62, 0, 0.045, 0.015, 0.38, 8, colBronze, { groundY: 14.4 }); // apex Y = 24.000!

    // Flanking museum gallery pyramidal glass skylights on azotea wings
    for (const sx of [-14.2, 14.2]) {
      poolTrim.get(64).addBox(sx, 14.95, 0.0, 9.6, 0.56, 12.6, colCantera, { groundY: 14.4 });
      poolGlass.get(120).addCylinder(sx, 15.22, 0.0, 5.2, 0.35, 1.85, 4, colAmber, {
        phase: Math.PI * 0.25,
        groundY: 14.4,
      });
    }

    // Screened HVAC louvers & terracotta parapet vents on rear azotea
    for (const hx of [-13.5, 13.5]) {
      poolIron.get(64).addBox(hx, 15.18, -10.5, 3.8, 1.05, 2.8, colDarkStone, { groundY: 14.4 });
      poolIron.get(48).addBox(hx, 15.72, -10.5, 3.9, 0.12, 2.9, shadeColor(colBronze, 0.9), { groundY: 14.4 });
    }

    nodeMap.set("Roof_Cupola_Or_Azotea_Detail", scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grp.index }));
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (off-asphalt tree pits, lush trees, lamps, bollards, benches)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
    const poolTrim = createPrimPool(grp, matTrimStone, "tree_pits_stone");
    const poolIron = createPrimPool(grp, matIronBronze, "plaza_lamps_bollards_iron");
    const poolWood = createPrimPool(grp, matTerracotta, "plaza_benches_wood");
    const poolGlow = createPrimPool(grp, matWarmOled, "plaza_warm_globes");
    const poolTree = createPrimPool(grp, matBotanical, "plaza_trees_foliage");

    // Off-asphalt tree pits strictly on the 0.16m raised banqueta (Z <= 18.6, away from asphalt Z >= 20.0)
    const treeCoords = [
      [-25.5, 17.5],
      [-18.8, 18.2],
      [18.8, 18.2],
      [25.5, 17.5],
      [-26.2, 4.0],
      [-26.2, -10.5],
      [26.2, 4.0],
      [26.2, -10.5],
    ];
    for (let i = 0; i < treeCoords.length; i++) {
      const [tx, tz] = treeCoords[i];
      poolTrim.get(320).addRing(tx, 0.16, tz, 0.85, 1.18, 0.24, 12, colCantera, { groundY: 0.16 });
      poolIron.get(220).addRing(tx, 0.17, tz, 0.32, 0.84, 0.025, 12, colDarkStone, { groundY: 0.16 });
      const canopyCol = i % 3 === 0 ? colPrimavera : colFoliage;
      poolTree.get(3800).addTreeCluster(
        tx,
        0.16,
        tz,
        2,
        0.82,
        7.8 + (i % 3) * 0.9,
        colWood,
        canopyCol,
        {
          seed: 8800 + i * 71,
          trunkSegs: 7,
          canopyLatSegs: 6,
          canopyLonSegs: 8,
          groundY: 0.16,
        }
      );
    }

    // Neoclassical double-globe streetlamps along Av. Juarez plaza & side walkways
    const lampCoords = [
      [-22.2, 19.2],
      [-12.2, 19.2],
      [-4.2, 19.2],
      [4.2, 19.2],
      [12.2, 19.2],
      [22.2, 19.2],
      [-26.2, 11.5],
      [26.2, 11.5],
      [-26.2, -3.5],
      [26.2, -3.5],
    ];
    for (const [lx, lz] of lampCoords) {
      addLampPost(poolIron, poolGlow, lx, 0.16, lz, colDarkStone, colAmber, 4.8);
    }

    // Bronze illuminated bollards lining the Av. Juarez curb (keep central entrance opening unobstructed)
    for (let bx = -24.0; bx <= 24.0; bx += 4.0) {
      if (Math.abs(bx) < 3.0) continue;
      addBollard(poolIron, poolGlow, bx, 0.16, 19.55, colDarkStone, colAmber);
    }

    // Sculpted timber & cast-iron plaza benches flanking the portico
    for (const [bx, bz, yaw] of [
      [-14.8, 17.8, 0.0],
      [-9.8, 17.8, 0.0],
      [9.8, 17.8, 0.0],
      [14.8, 17.8, 0.0],
    ]) {
      addBench(poolWood, poolIron, bx, 0.16, bz, yaw, colWood, colDarkStone);
    }

    nodeMap.set("Plaza_Bollards_Trees_Lamps", scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grp.index }));
  }

  // Build ordered unique non-root children list + entrance_main
  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  const partNames = entry.requiredParts.filter((p) => p !== rootName);
  if (!partNames.includes("entrance_main")) {
    partNames.push("entrance_main");
  }

  const orderedChildren = partNames.map((partName) => {
    const idx = nodeMap.get(partName);
    if (idx === undefined) {
      throw new Error(`Missing required part node: ${partName}`);
    }
    return idx;
  });

  scene.addNode({
    name: rootName,
    children: orderedChildren,
    isRoot: true,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
      license: "MIT",
    },
  });

  const stats = scene.writeGlb(outGlb);
  const streetFrontAzimuthDeg = entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0;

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
    yawDeg: entry.yawDeg ?? streetFrontAzimuthDeg,
    streetFrontAzimuthDeg,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: entry.uiAccentHex,
    parts: [rootName, ...partNames],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: 16.0,
        widthM: 4.0,
        heightM: 4.8,
        hollowDepthM: 6.6,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(`Built ${entry.glbFile}:`, JSON.stringify(stats));
}

function colTrimStone(base) {
  return shadeColor(base, 1.04);
}

buildL88();
