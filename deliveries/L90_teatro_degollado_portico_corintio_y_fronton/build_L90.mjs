#!/usr/bin/env node
/**
 * Wave-6 Landmark Shard Builder: L90
 * Teatro Degollado Portico Corintio y Fronton (Plaza de la Liberacion, Guadalajara)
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
const SHARD_ID = "L90";
const BUILDER_NAME = "build_L90.mjs";
const AUTHOR_ALIAS = "agyr";
const STREET_NAME = "Plaza de la Liberacion";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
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

function addTriPrism(mb, p0, p1, p2, depthVec, rgba, opts = {}) {
  const q0 = [p0[0] + depthVec[0], p0[1] + depthVec[1], p0[2] + depthVec[2]];
  const q1 = [p1[0] + depthVec[0], p1[1] + depthVec[1], p1[2] + depthVec[2]];
  const q2 = [p2[0] + depthVec[0], p2[1] + depthVec[1], p2[2] + depthVec[2]];
  // Front & back triangles
  mb.addFlatQuad(p0, p1, p2, p2, rgba, opts);
  mb.addFlatQuad(q2, q1, q0, q0, shadeColor(rgba, 0.90), opts);
  // 3 perimeter sides
  mb.addFlatQuad(p0, q0, q1, p1, shadeColor(rgba, 0.92), opts);
  mb.addFlatQuad(p1, q1, q2, p2, shadeColor(rgba, 0.96), opts);
  mb.addFlatQuad(p2, q2, q0, p0, shadeColor(rgba, 0.88), opts);
}

function addCorinthianColumn(poolStone, poolBronze, cx, yBase, cz, opts = {}) {
  const rBot = opts.rBottom ?? 0.56;
  const rTop = opts.rTop ?? 0.48;
  const shaftH = opts.shaftH ?? 9.5;
  const plinthW = opts.plinthW ?? rBot * 2.55;
  const plinthH = 0.28;
  const baseH = 0.44;
  const capH = 1.18;
  const mb = poolStone.get(1600);
  const stoneMain = opts.stoneColor;
  const stoneTrim = opts.trimColor;
  const bronzeCol = opts.bronzeColor;

  // Square plinth block
  mb.addBox(cx, yBase + plinthH * 0.5, cz, plinthW, plinthH, plinthW, shadeColor(stoneMain, 0.92), {
    groundY: yBase,
    aoStrength: 0.34,
  });

  // Molded Attic base (lower torus, scotia, upper torus, fillet)
  const baseProf = [
    [rBot * 1.24, 0.0],
    [rBot * 1.30, baseH * 0.22],
    [rBot * 1.22, baseH * 0.40],
    [rBot * 1.07, baseH * 0.55],
    [rBot * 1.18, baseH * 0.72],
    [rBot * 1.20, baseH * 0.88],
    [rBot * 1.04, baseH],
  ];
  mb.addLathe(cx, yBase + plinthH, cz, baseProf, 14, stoneTrim, {
    groundY: yBase,
    aoStrength: 0.30,
  });

  // Fluted shaft with subtle entasis (16 flutes => 32 radial segments)
  const yShaft = yBase + plinthH + baseH;
  mb.addCylinder(cx, yShaft, cz, rBot, rTop, shaftH, 32, stoneMain, {
    flutes: 16,
    fluteDepth: 0.088,
    entasis: 0.032,
    rings: 4,
    capTop: false,
    capBottom: false,
    groundY: yBase,
    aoStrength: 0.28,
  });

  // Astragal necking collar
  const yCap = yShaft + shaftH;
  const capProf = [
    [rTop * 1.02, 0.0],
    [rTop * 1.16, 0.07],
    [rTop * 1.03, 0.14],
    [rTop * 1.08, 0.32],
    [rTop * 1.24, 0.58],
    [rTop * 1.44, 0.82],
    [rTop * 1.56, 0.96],
    [rTop * 1.42, 1.02],
  ];
  mb.addLathe(cx, yCap, cz, capProf, 14, stoneTrim, {
    groundY: yBase,
    aoStrength: 0.24,
  });

  // Two staggered tiers of carved acanthus leaf blocks around the bell
  const mbCap = poolStone.get(900);
  for (let i = 0; i < 8; i++) {
    const a1 = (TAU * i) / 8;
    const r1 = rTop * 1.18;
    mbCap.addBox(
      cx + Math.cos(a1) * r1,
      yCap + 0.30,
      cz + Math.sin(a1) * r1,
      0.19, 0.34, 0.14,
      shadeColor(stoneTrim, 1.03),
      { yaw: -a1 + Math.PI * 0.5, groundY: yBase, aoStrength: 0.22 }
    );
    const a2 = a1 + Math.PI / 8;
    const r2 = rTop * 1.32;
    mbCap.addBox(
      cx + Math.cos(a2) * r2,
      yCap + 0.58,
      cz + Math.sin(a2) * r2,
      0.22, 0.42, 0.15,
      shadeColor(stoneTrim, 1.05),
      { yaw: -a2 + Math.PI * 0.5, groundY: yBase, aoStrength: 0.20 }
    );
  }

  // Corner volutes in sculpted gilt/warm bronze-tinted stone
  const mbBr = poolBronze.get(240);
  for (let c = 0; c < 4; c++) {
    const a = Math.PI * 0.25 + (c * Math.PI) / 2;
    const rv = rTop * 1.52;
    mbBr.addSphere(
      cx + Math.cos(a) * rv,
      yCap + 0.88,
      cz + Math.sin(a) * rv,
      0.13, 0.12, 0.13,
      5, 8,
      bronzeCol,
      { groundY: yBase, aoStrength: 0.18 }
    );
  }

  // Molded square abacus slab at top of capital
  const abW = rTop * 2.86;
  mbCap.addBox(cx, yCap + capH - 0.10, cz, abW, 0.20, abW, shadeColor(stoneMain, 1.02), {
    groundY: yBase,
    aoStrength: 0.20,
  });
  return yCap + capH;
}

function addBalustradeRun(pool, x0, z0, x1, z1, yBase, height, stoneColor, trimColor) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.4) return;
  const yaw = Math.atan2(-dz, dx);
  const mx = (x0 + x1) * 0.5;
  const mz = (z0 + z1) * 0.5;
  const mb = pool.get(1800);

  // Bottom curb rail & top handrail
  mb.addBox(mx, yBase + 0.10, mz, len, 0.20, 0.34, shadeColor(stoneColor, 0.92), { yaw, groundY: 0 });
  mb.addBox(mx, yBase + height - 0.08, mz, len + 0.06, 0.16, 0.38, trimColor, { yaw, groundY: 0 });

  // Turned classical balusters along run
  const spacing = 0.48;
  const count = Math.max(2, Math.floor((len - 0.36) / spacing));
  const step = (len - 0.36) / count;
  const balH = height - 0.34;
  const balProf = [
    [0.08, 0.0],
    [0.065, balH * 0.16],
    [0.105, balH * 0.40],
    [0.095, balH * 0.58],
    [0.055, balH * 0.78],
    [0.085, balH],
  ];
  for (let i = 0; i <= count; i++) {
    const t = (-len * 0.5 + 0.18 + i * step) / len;
    const bx = mx + dx * t;
    const bz = mz + dz * t;
    pool.get(120).addLathe(bx, yBase + 0.20, bz, balProf, 8, shadeColor(stoneColor, 0.98), {
      groundY: 0,
      aoStrength: 0.28,
    });
  }
}

function addNeoclassicalWindow(poolFrame, poolGlass, poolGlow, cx, cy, cz, w, h, yaw, stoneTrim, frameBronze, glassCol, amberCol, opts = {}) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];

  const mf = poolFrame.get(900);
  const mg = poolGlass.get(160);
  const arched = Boolean(opts.arched);
  const withPediment = opts.pediment !== false;
  const withBalcony = Boolean(opts.balcony);

  // Recessed outer jambs & sill
  const sillPos = xform(0, -h * 0.5 - 0.12, 0.14);
  mf.addBox(sillPos[0], sillPos[1], sillPos[2], w + 0.52, 0.22, 0.42, stoneTrim, { yaw, groundY: 0 });
  const leftJamb = xform(-w * 0.5 - 0.14, 0, 0.08);
  const rightJamb = xform(w * 0.5 + 0.14, 0, 0.08);
  mf.addBox(leftJamb[0], leftJamb[1], leftJamb[2], 0.24, h + 0.12, 0.30, stoneTrim, { yaw, groundY: 0 });
  mf.addBox(rightJamb[0], rightJamb[1], rightJamb[2], 0.24, h + 0.12, 0.30, stoneTrim, { yaw, groundY: 0 });

  if (arched) {
    const aPos = xform(0, h * 0.5 - w * 0.5, 0.09);
    mf.addArch(aPos[0], aPos[1], aPos[2], w + 0.48, w * 0.5 + 0.24, 0.28, 0.24, 12, stoneTrim, {
      yaw,
      spandrel: false,
      keystone: true,
      groundY: 0,
    });
  } else {
    const lintelPos = xform(0, h * 0.5 + 0.14, 0.14);
    mf.addBox(lintelPos[0], lintelPos[1], lintelPos[2], w + 0.56, 0.26, 0.38, stoneTrim, { yaw, groundY: 0 });
    if (withPediment) {
      const capPos = xform(0, h * 0.5 + 0.38, 0.20);
      mf.addBox(capPos[0], capPos[1], capPos[2], w + 0.78, 0.14, 0.48, shadeColor(stoneTrim, 1.04), { yaw, groundY: 0 });
      // Subtle low triangular pediment above upper windows
      const pL = xform(-w * 0.58, h * 0.5 + 0.44, 0.06);
      const pR = xform(w * 0.58, h * 0.5 + 0.44, 0.06);
      const pT = xform(0, h * 0.5 + 0.88, 0.06);
      const dVec = [s * 0.24, 0, c * 0.24];
      addTriPrism(mf, pL, pR, pT, dVec, shadeColor(stoneTrim, 1.02), { groundY: 0 });
    }
  }

  // Dark recessed glazing panel
  const glPos = xform(0, 0, -0.06);
  const glH = arched ? h - w * 0.14 : h;
  mg.addBox(glPos[0], glPos[1], glPos[2], w - 0.08, glH, 0.06, glassCol, { yaw, groundY: 0 });

  // Bronze mullions (vertical center + horizontal transoms)
  const vMul = xform(0, 0, -0.01);
  mf.addBox(vMul[0], vMul[1], vMul[2], 0.07, glH, 0.08, frameBronze, { yaw, groundY: 0 });
  for (let m = -1; m <= 1; m += 2) {
    const hMul = xform(0, glH * 0.18 * m, -0.01);
    mf.addBox(hMul[0], hMul[1], hMul[2], w - 0.08, 0.06, 0.08, frameBronze, { yaw, groundY: 0 });
  }

  // Subtle warm-amber night-ready interior glow strip behind transom
  if (opts.lit !== false) {
    const glowPos = xform(0, -glH * 0.34, -0.09);
    poolGlow.get(32).addBox(glowPos[0], glowPos[1], glowPos[2], w * 0.68, glH * 0.22, 0.03, amberCol, {
      yaw,
      groundY: 0,
      aoStrength: 0.05,
    });
  }

  // Optional wrought-iron Juliette balcony grille
  if (withBalcony) {
    const bDeck = xform(0, -h * 0.5 - 0.20, 0.36);
    mf.addBox(bDeck[0], bDeck[1], bDeck[2], w + 0.64, 0.16, 0.56, shadeColor(stoneTrim, 0.96), { yaw, groundY: 0 });
    const railTop = xform(0, -h * 0.5 + 0.62, 0.58);
    mf.addBox(railTop[0], railTop[1], railTop[2], w + 0.52, 0.06, 0.06, frameBronze, { yaw, groundY: 0 });
    const nBars = Math.max(5, Math.round(w / 0.22));
    for (let i = 0; i <= nBars; i++) {
      const lx = -w * 0.5 - 0.22 + ((w + 0.44) * i) / nBars;
      const bp = xform(lx, -h * 0.5 + 0.22, 0.58);
      mf.addBox(bp[0], bp[1], bp[2], 0.04, 0.78, 0.04, frameBronze, { yaw, groundY: 0 });
    }
  }
}

function addNeoclassicalLamp(poolMetal, poolGlow, x, yBase, z, ironCol, bronzeCol, amberCol) {
  const mm = poolMetal.get(520);
  // Cast-iron stepped pedestal base
  const baseProf = [
    [0.34, 0.0],
    [0.34, 0.18],
    [0.26, 0.28],
    [0.28, 0.44],
    [0.18, 0.85],
    [0.20, 1.05],
    [0.12, 1.25],
    [0.09, 3.65],
    [0.14, 3.78],
    [0.08, 3.92],
  ];
  mm.addLathe(x, yBase, z, baseProf, 10, ironCol, { groundY: yBase, aoStrength: 0.28 });

  // Ornate twin horizontal cross-arms & finial
  mm.addBox(x, yBase + 3.85, z, 0.88, 0.06, 0.06, bronzeCol, { groundY: yBase });
  mm.addBox(x, yBase + 3.85, z, 0.06, 0.06, 0.88, bronzeCol, { groundY: yBase });
  mm.addCylinder(x, yBase + 3.92, z, 0.05, 0.015, 0.62, 8, bronzeCol, { groundY: yBase });

  // Central crown lantern + 2 side globes (warm amber Zero-Blue)
  const mg = poolGlow.get(260);
  mg.addSphere(x, yBase + 4.30, z, 0.21, 0.27, 0.21, 6, 10, amberCol, { groundY: yBase, aoStrength: 0.04 });
  mm.addCylinder(x, yBase + 4.54, z, 0.25, 0.04, 0.18, 8, ironCol, { groundY: yBase });
  for (const sx of [-0.42, 0.42]) {
    mm.addCylinder(x + sx, yBase + 3.86, z, 0.03, 0.06, 0.16, 6, bronzeCol, { groundY: yBase });
    mg.addSphere(x + sx, yBase + 4.14, z, 0.15, 0.19, 0.15, 6, 8, amberCol, { groundY: yBase, aoStrength: 0.04 });
  }
}

function addSculptedMuseFigure(pool, x, yBase, z, height, isApollo, bronzeCol, stoneCol) {
  const mb = pool.get(320);
  const col = isApollo ? shadeColor(bronzeCol, 1.15) : shadeColor(stoneCol, 1.04);
  // Pedestal foot
  mb.addBox(x, yBase + 0.08, z, 0.48, 0.16, 0.36, shadeColor(stoneCol, 0.90), { groundY: yBase, aoStrength: 0.2 });
  // Draped lower body (tapered fluted skirt)
  const legH = height * 0.50;
  mb.addCylinder(x, yBase + 0.16, z, 0.22, 0.16, legH, 8, col, { groundY: yBase, aoStrength: 0.18 });
  // Torso
  const torsoH = height * 0.28;
  mb.addCylinder(x, yBase + 0.16 + legH, z, 0.16, 0.20, torsoH, 8, col, { groundY: yBase, aoStrength: 0.16 });
  // Shoulders & head
  const headY = yBase + 0.16 + legH + torsoH + 0.17;
  mb.addSphere(x, headY, z, 0.13, 0.16, 0.13, 5, 8, col, { groundY: yBase, aoStrength: 0.14 });
  // Subtle raised arms / lyre silhouette for Apollo
  if (isApollo) {
    mb.addTube(
      [[x - 0.18, yBase + height * 0.72, z + 0.06], [x - 0.38, yBase + height * 0.92, z + 0.12]],
      0.055, 6, col, { groundY: yBase, aoStrength: 0.12 }
    );
    mb.addTube(
      [[x + 0.18, yBase + height * 0.72, z + 0.06], [x + 0.38, yBase + height * 0.92, z + 0.12]],
      0.055, 6, col, { groundY: yBase, aoStrength: 0.12 }
    );
    // Sunburst radiant rays behind Apollo
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.15 + (Math.PI * 1.3 * i) / 6;
      const rx = x + Math.cos(a) * 0.65;
      const ry = headY + Math.sin(a) * 0.65;
      mb.addTube([[x, headY, z - 0.08], [rx, ry, z - 0.08]], 0.028, 4, bronzeCol, { groundY: yBase, aoStrength: 0.1 });
    }
  } else {
    mb.addTube(
      [[x - 0.16, yBase + height * 0.68, z + 0.04], [x - 0.30, yBase + height * 0.56, z + 0.14]],
      0.048, 5, col, { groundY: yBase, aoStrength: 0.14 }
    );
    mb.addTube(
      [[x + 0.16, yBase + height * 0.68, z + 0.04], [x + 0.28, yBase + height * 0.76, z + 0.14]],
      0.048, 5, col, { groundY: yBase, aoStrength: 0.14 }
    );
  }
}

function addBollard(pool, x, yBase, z, ironCol, bronzeCol) {
  const mb = pool.get(160);
  const prof = [
    [0.16, 0.0],
    [0.16, 0.10],
    [0.12, 0.18],
    [0.11, 0.68],
    [0.135, 0.74],
    [0.10, 0.80],
    [0.095, 0.90],
    [0.0, 0.98],
  ];
  mb.addLathe(x, yBase, z, prof, 10, ironCol, { groundY: yBase, aoStrength: 0.28 });
  mb.addRing(x, yBase + 0.72, z, 0.10, 0.132, 0.05, 10, bronzeCol, { groundY: yBase, aoStrength: 0.20 });
}

function addPlazaBench(poolStone, poolIron, x, yBase, z, yaw, stoneCol, ironCol) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xform = (lx, ly, lz) => [x + lx * c + lz * s, yBase + ly, z - lx * s + lz * c];

  const ms = poolStone.get(200);
  const mi = poolIron.get(160);
  // Seat slab & carved cantera end supports
  const seatPos = xform(0, 0.46, 0);
  ms.addBox(seatPos[0], seatPos[1], seatPos[2], 2.20, 0.10, 0.56, stoneCol, { yaw, groundY: yBase });
  for (const sx of [-0.90, 0.90]) {
    const legPos = xform(sx, 0.23, 0);
    mi.addBox(legPos[0], legPos[1], legPos[2], 0.14, 0.44, 0.52, ironCol, { yaw, groundY: yBase });
  }
  const backPos = xform(0, 0.78, -0.24);
  ms.addBox(backPos[0], backPos[1], backPos[2], 2.16, 0.28, 0.08, shadeColor(stoneCol, 0.96), { yaw, groundY: yBase });
  for (const sx of [-0.90, 0.0, 0.90]) {
    const postPos = xform(sx, 0.66, -0.25);
    mi.addBox(postPos[0], postPos[1], postPos[2], 0.06, 0.42, 0.06, ironCol, { yaw, groundY: yBase });
  }
}

function buildL90() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const scene = new GltfSceneBuilder("L90_Teatro_Degollado_Portico_Corintio_y_Fronton");

  // Strictly Zero-Blue Guadalajara Neoclassical PBR Materials
  const matCantera = scene.addMaterial("Cantera_Dorada_Degollado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.76,
  });
  const matStucco = scene.addMaterial("Estuco_Neoclasico_Crema", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
    doubleSided: true,
  });
  const matTerracotta = scene.addMaterial("Cubierta_Terracota_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.18,
    roughnessFactor: 0.54,
  });
  const matDarkIron = scene.addMaterial("Herreria_Y_Basalto_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.72,
    roughnessFactor: 0.34,
  });
  const matBronze = scene.addMaterial("Bronce_Dorado_Degollado", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.82,
    roughnessFactor: 0.26,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Recessed", {
    baseColorFactor: [0.34, 0.27, 0.20, 1],
    metallicFactor: 0.28,
    roughnessFactor: 0.08,
    doubleSided: true,
  });
  const matFoliage = scene.addMaterial("Arbolado_Plaza_Liberacion", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.82,
    doubleSided: true,
  });
  const matWarmAmber = scene.addMaterial("Luminarias_OLED_Ambar_Degollado", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.16,
    emissiveFactor: [0.96, 0.58, 0.14],
    doubleSided: true,
  });

  // Palette derived from WORK_QUEUE.json (strictly warm, zero-blue)
  const colCantera = hexToLinear("#DFC5A2");
  const colCanteraWarm = hexToLinear("#C9A173");
  const colCanteraLight = hexToLinear("#EDE0CE");
  const colTerracotta = hexToLinear("#8E4B32");
  const colBasalt = hexToLinear("#3A3632");
  const colFoliage = hexToLinear("#2D6A4F");
  const colAmber = hexToLinear("#FFB74D");
  const colBronze = hexToLinear("#A87C44");
  const colWood = hexToLinear("#5C3B24");
  const colTactile = hexToLinear("#D8914E");
  const colTrunk = hexToLinear("#4B3626");
  const colGlass = hexToLinear("#4E3C2B");

  // Layout dimensions matching 46m (X) x 24m (Y) x 62m (Z)
  const PLAZA_W = 46.0;
  const PLAZA_D = 62.0;
  const BANQUETA_Y = 0.16;
  const STYLOBATE_Y = 1.60;
  const BUILDING_W = 28.0; // X: -14..+14
  const FACADE_Z = 15.2;   // Front wall behind portico
  const PORTICO_Z = 21.0;  // Outer Corinthian colonnade line
  const REAR_Z = -18.0;    // Main rear wall before apse
  const ENTAB_Y = 13.56;   // Top of Corinthian capitals -> architrave base
  const CORNICE_Y = 15.80; // Main roof cornice line

  // =========================================================================
  // 1. Plaza_Plinth_And_Steps
  // =========================================================================
  const grpPlaza = scene.createMeshGroup("Plaza_Plinth_And_Steps");
  const pPlazaStone = createPrimPool(grpPlaza, matCantera, "plaza_stone");
  const pPlazaDark = createPrimPool(grpPlaza, matDarkIron, "plaza_curb");

  // Base plaza slab resting strictly at Y = 0.000 up to banqueta height 0.16m
  pPlazaStone.get(200).addBox(0, BANQUETA_Y * 0.5, 0, PLAZA_W, BANQUETA_Y, PLAZA_D, shadeColor(colCantera, 0.90), {
    groundY: 0,
    aoStrength: 0.25,
  });

  // Beveled dark basalt perimeter curb border around all 4 sides
  const curbT = 0.34;
  pPlazaDark.get(200).addBox(0, BANQUETA_Y * 0.5 + 0.01, PLAZA_D * 0.5 - curbT * 0.5, PLAZA_W, BANQUETA_Y + 0.02, curbT, colBasalt, { groundY: 0 });
  pPlazaDark.get(200).addBox(0, BANQUETA_Y * 0.5 + 0.01, -PLAZA_D * 0.5 + curbT * 0.5, PLAZA_W, BANQUETA_Y + 0.02, curbT, colBasalt, { groundY: 0 });
  pPlazaDark.get(200).addBox(PLAZA_W * 0.5 - curbT * 0.5, BANQUETA_Y * 0.5 + 0.01, 0, curbT, BANQUETA_Y + 0.02, PLAZA_D - curbT * 2, colBasalt, { groundY: 0 });
  pPlazaDark.get(200).addBox(-PLAZA_W * 0.5 + curbT * 0.5, BANQUETA_Y * 0.5 + 0.01, 0, curbT, BANQUETA_Y + 0.02, PLAZA_D - curbT * 2, colBasalt, { groundY: 0 });

  // Yellow tactile wheelchair corner ramps on all 4 corners
  const rampW = 2.4;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rx = sx * (PLAZA_W * 0.5 - 2.2);
      const rz = sz * (PLAZA_D * 0.5 - 0.58);
      pPlazaStone.get(64).addBox(rx, BANQUETA_Y + 0.012, rz, rampW, 0.024, 0.85, colTactile, { groundY: 0, aoStrength: 0.1 });
      // Subtle tactile dot ribs
      for (let d = -3; d <= 3; d++) {
        pPlazaStone.get(32).addBox(rx + d * 0.30, BANQUETA_Y + 0.028, rz, 0.08, 0.014, 0.58, shadeColor(colTactile, 1.08), { groundY: 0, aoStrength: 0.08 });
      }
    }
  }

  // Decorative plaza paving grid inlays (Plaza de la Liberacion pattern)
  for (let gx = -2; gx <= 2; gx++) {
    pPlazaDark.get(64).addBox(gx * 8.5, BANQUETA_Y + 0.008, 0, 0.28, 0.016, PLAZA_D - 2.4, shadeColor(colBasalt, 1.30), { groundY: 0, aoStrength: 0.18 });
  }
  for (let gz = -3; gz <= 3; gz++) {
    pPlazaDark.get(64).addBox(0, BANQUETA_Y + 0.008, gz * 8.0, PLAZA_W - 2.4, 0.016, 0.28, shadeColor(colBasalt, 1.30), { groundY: 0, aoStrength: 0.18 });
  }

  // Monumental stylobate podium under Teatro Degollado (Y = 0.16..1.60m)
  const podW = 31.6;
  const podD = 43.2; // Z: -20.8..+22.4
  const podCz = 0.8;
  pPlazaStone.get(200).addBox(0, (BANQUETA_Y + STYLOBATE_Y) * 0.5, podCz, podW, STYLOBATE_Y - BANQUETA_Y, podD, shadeColor(colCanteraWarm, 0.96), {
    groundY: BANQUETA_Y,
    aoStrength: 0.32,
  });
  // Podium base & cap molding ledges
  pPlazaStone.get(200).addBox(0, BANQUETA_Y + 0.16, podCz, podW + 0.45, 0.32, podD + 0.45, shadeColor(colBasalt, 1.25), { groundY: BANQUETA_Y });
  pPlazaStone.get(200).addBox(0, STYLOBATE_Y - 0.11, podCz, podW + 0.36, 0.22, podD + 0.36, colCanteraLight, { groundY: BANQUETA_Y });

  // Semicircular rear apse podium extension
  pPlazaStone.get(400).addCylinder(0, BANQUETA_Y, -19.2, 11.4, 11.4, STYLOBATE_Y - BANQUETA_Y, 24, shadeColor(colCanteraWarm, 0.96), {
    groundY: BANQUETA_Y,
    aoStrength: 0.30,
  });

  // Broad monumental front staircase on +Z (rising from Y=0.16m to Y=1.60m)
  const nSteps = 9;
  const stepH = (STYLOBATE_Y - BANQUETA_Y) / nSteps;
  const stepD = 0.46;
  const stairW = 24.4;
  for (let i = 0; i < nSteps; i++) {
    const sy = BANQUETA_Y + (i + 0.5) * stepH;
    const sz = 22.4 + (nSteps - i - 0.5) * stepD;
    pPlazaStone.get(64).addBox(0, sy, sz, stairW, stepH, stepD + 0.04, shadeColor(colCantera, 0.96 + i * 0.008), {
      groundY: BANQUETA_Y,
      aoStrength: 0.26,
    });
  }
  // Sculpted cheek walls flanking the grand staircase
  for (const sx of [-1, 1]) {
    const cx = sx * (stairW * 0.5 + 0.85);
    const cz = 22.4 + nSteps * stepD * 0.5;
    pPlazaStone.get(120).addBox(cx, (BANQUETA_Y + STYLOBATE_Y) * 0.5 + 0.16, cz, 1.7, STYLOBATE_Y - BANQUETA_Y + 0.32, nSteps * stepD + 0.6, colCantera, { groundY: BANQUETA_Y });
    pPlazaStone.get(120).addBox(cx, STYLOBATE_Y + 0.38, cz + nSteps * stepD * 0.42, 1.85, 0.22, 1.85, colCanteraLight, { groundY: BANQUETA_Y });
    // Bronze urn/pedestal finial at bottom of each cheek wall
    pPlazaDark.get(200).addLathe(cx, STYLOBATE_Y + 0.49, cz + nSteps * stepD * 0.42, [
      [0.42, 0.0], [0.46, 0.12], [0.22, 0.28], [0.38, 0.56], [0.48, 0.82], [0.32, 1.05], [0.44, 1.18], [0.20, 1.24], [0.0, 1.38]
    ], 12, colBronze, { groundY: BANQUETA_Y, aoStrength: 0.2 });
  }

  // Secondary side egress steps on +X and -X
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const sh = (STYLOBATE_Y - BANQUETA_Y) / 6;
      const xPos = sx * (podW * 0.5 + (6 - i) * 0.36);
      pPlazaStone.get(64).addBox(xPos, BANQUETA_Y + (i + 0.5) * sh, -2.0, 0.40, sh, 6.2, colCantera, { groundY: BANQUETA_Y });
    }
  }

  // =========================================================================
  // 2. Primary_Architectural_Volume (with hollow vestibule behind +Z doorway)
  // =========================================================================
  const grpVol = scene.createMeshGroup("Primary_Architectural_Volume");
  const pVolWall = createPrimPool(grpVol, matStucco, "vol_walls");
  const pVolStone = createPrimPool(grpVol, matCantera, "vol_stone");
  const pVolFloor = createPrimPool(grpVol, matCantera, "vol_vestibule_floor");

  const mainH = CORNICE_Y - STYLOBATE_Y;
  const openW = 5.2;  // Hollow entrance_main opening width
  const openH = 4.2;  // Hollow entrance_main opening height
  const vestDepth = 6.2; // Hollow walkable vestibule depth (Z: 15.2 -> 9.0)
  const wingW = (BUILDING_W - openW) * 0.5; // 11.4m each side

  // Front facade wall SPLIT around the hollow doorway (NO solid box blocking opening!)
  pVolWall.get(200).addBox(-(openW * 0.5 + wingW * 0.5), STYLOBATE_Y + mainH * 0.5, FACADE_Z, wingW, mainH, 0.9, colCantera, { groundY: STYLOBATE_Y });
  pVolWall.get(200).addBox(+(openW * 0.5 + wingW * 0.5), STYLOBATE_Y + mainH * 0.5, FACADE_Z, wingW, mainH, 0.9, colCantera, { groundY: STYLOBATE_Y });
  // Upper transom / lintel wall strictly above Y = STYLOBATE_Y + openH
  const transomH = mainH - openH;
  pVolWall.get(200).addBox(0, STYLOBATE_Y + openH + transomH * 0.5, FACADE_Z, openW + 0.1, transomH, 0.9, colCantera, { groundY: STYLOBATE_Y });

  // Solid main theater body BEHIND the hollow vestibule (Z: -18.0 -> +9.0)
  const coreDepth = (FACADE_Z - vestDepth) - REAR_Z; // 27.0m
  const coreCz = (FACADE_Z - vestDepth + REAR_Z) * 0.5; // -4.5m
  pVolWall.get(400).addBox(0, STYLOBATE_Y + mainH * 0.5, coreCz, BUILDING_W, mainH, coreDepth, colCanteraWarm, { groundY: STYLOBATE_Y });

  // Left and right solid blocks flanking the hollow vestibule (Z: +9.0 -> +15.2)
  pVolWall.get(200).addBox(-(openW * 0.5 + wingW * 0.5), STYLOBATE_Y + mainH * 0.5, FACADE_Z - vestDepth * 0.5, wingW, mainH, vestDepth, colCanteraWarm, { groundY: STYLOBATE_Y });
  pVolWall.get(200).addBox(+(openW * 0.5 + wingW * 0.5), STYLOBATE_Y + mainH * 0.5, FACADE_Z - vestDepth * 0.5, wingW, mainH, vestDepth, colCanteraWarm, { groundY: STYLOBATE_Y });
  // Solid upper massing strictly above vestibule ceiling (Y = STYLOBATE_Y + openH -> CORNICE_Y)
  pVolWall.get(200).addBox(0, STYLOBATE_Y + openH + transomH * 0.5, FACADE_Z - vestDepth * 0.5, openW + 0.2, transomH, vestDepth, colCanteraWarm, { groundY: STYLOBATE_Y });

  // Hollow vestibule interior floor (checkered warm marble tiles), ceiling, & rear wall trim
  pVolFloor.get(400).addBox(0, STYLOBATE_Y + 0.02, FACADE_Z - vestDepth * 0.5, openW + 0.6, 0.04, vestDepth + 0.8, colCanteraLight, { groundY: STYLOBATE_Y, aoStrength: 0.15 });
  for (let ix = -2; ix <= 2; ix++) {
    for (let iz = 0; iz < 6; iz++) {
      if ((ix + iz) % 2 === 0) {
        pVolFloor.get(64).addBox(ix * 0.96, STYLOBATE_Y + 0.045, FACADE_Z - 0.5 - iz * 1.0, 0.94, 0.014, 0.98, shadeColor(colBasalt, 1.35), { groundY: STYLOBATE_Y, aoStrength: 0.12 });
      }
    }
  }
  // Vestibule coffered ceiling slab
  pVolStone.get(120).addBox(0, STYLOBATE_Y + openH + 0.08, FACADE_Z - vestDepth * 0.5, openW + 0.4, 0.16, vestDepth + 0.4, shadeColor(colCanteraLight, 0.92), { groundY: STYLOBATE_Y, aoStrength: 0.25 });

  // Distinctive elevated fly-tower / stage house (Z: -17.0 -> -6.5, Y: CORNICE_Y -> 20.6m)
  const flyH = 20.6 - CORNICE_Y;
  pVolWall.get(200).addBox(0, CORNICE_Y + flyH * 0.5, -11.75, 22.8, flyH, 10.6, shadeColor(colCantera, 0.96), { groundY: STYLOBATE_Y });

  // Iconic semicircular rear apse cylinder (Teatro Degollado's curved east/rear end)
  pVolWall.get(600).addCylinder(0, STYLOBATE_Y, -18.0, 10.2, 10.2, mainH, 28, colCanteraWarm, {
    groundY: STYLOBATE_Y,
    aoStrength: 0.30,
  });

  // Ground-level rusticated stone dado band wrapping the flanks
  for (const sx of [-1, 1]) {
    pVolStone.get(200).addBox(sx * (BUILDING_W * 0.5 + 0.16), STYLOBATE_Y + 2.4, coreCz + 1.5, 0.36, 4.8, 30.8, shadeColor(colCantera, 0.94), { groundY: STYLOBATE_Y });
    // Sculpted blind arcade bays along the East and West flanks
    pVolStone.get(1200).addArcadeRow(sx * (BUILDING_W * 0.5 + 0.26), STYLOBATE_Y + 0.2, -1.5, 6, 4.2, 5.2, 0.42, 0.65, colCantera, {
      yaw: sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      segs: 12,
      keystone: true,
      groundY: STYLOBATE_Y,
    });
  }

  // Side recessed upper pilasters framing window bays on +X and -X
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const pz = -14.2 + i * 4.5;
      pVolStone.get(120).addBox(sx * (BUILDING_W * 0.5 + 0.24), STYLOBATE_Y + 9.5, pz, 0.52, 8.6, 0.72, colCanteraLight, { groundY: STYLOBATE_Y });
    }
  }

  // Rear apse vertical pilasters
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (Math.PI * i) / 8;
    const px = Math.cos(a) * 10.35;
    const pz = -18.0 + Math.sin(a) * 10.35;
    pVolStone.get(120).addBox(px, STYLOBATE_Y + mainH * 0.5, pz, 0.62, mainH - 0.6, 0.45, colCanteraLight, {
      yaw: -a + Math.PI * 0.5,
      groundY: STYLOBATE_Y,
    });
  }

  // =========================================================================
  // 3. Sculpted_Facade_Or_Colonade (16 Corinthian Columns + Pediment & Muses)
  // =========================================================================
  const grpCol = scene.createMeshGroup("Sculpted_Facade_Or_Colonade");
  const pColStone = createPrimPool(grpCol, matCantera, "portico_stone");
  const pColBronze = createPrimPool(grpCol, matBronze, "portico_bronze");

  // Front row: 8 grand fluted Corinthian columns across the portico
  const frontColXs = [-12.25, -8.75, -5.25, -1.75, 1.75, 5.25, 8.75, 12.25];
  for (const cx of frontColXs) {
    addCorinthianColumn(pColStone, pColBronze, cx, STYLOBATE_Y, PORTICO_Z, {
      rBottom: 0.56,
      rTop: 0.48,
      shaftH: 9.56,
      stoneColor: colCanteraLight,
      trimColor: colCantera,
      bronzeColor: colBronze,
    });
  }

  // Flanking return rows: 4+4 Corinthian columns creating the deep 16-column portico
  for (const sx of [-1, 1]) {
    for (const cz of [19.0, 17.0]) {
      addCorinthianColumn(pColStone, pColBronze, sx * 12.25, STYLOBATE_Y, cz, {
        rBottom: 0.54,
        rTop: 0.46,
        shaftH: 9.56,
        stoneColor: colCanteraLight,
        trimColor: colCantera,
        bronzeColor: colBronze,
      });
    }
    // Inner portico flanking columns near facade wall
    for (const cx of [sx * 8.75, sx * 5.25]) {
      addCorinthianColumn(pColStone, pColBronze, cx, STYLOBATE_Y, 17.0, {
        rBottom: 0.52,
        rTop: 0.45,
        shaftH: 9.56,
        stoneColor: colCantera,
        trimColor: colCanteraLight,
        bronzeColor: colBronze,
      });
    }
  }

  // Engaged flat pilasters on the front facade wall behind the portico
  for (const px of [-12.25, -8.75, -5.25, 5.25, 8.75, 12.25]) {
    pColStone.get(120).addBox(px, STYLOBATE_Y + 6.0, FACADE_Z + 0.55, 1.05, 11.4, 0.34, colCanteraLight, { groundY: STYLOBATE_Y });
  }

  // Classical Entablature spanning the portico (Y = 13.06 -> 15.80m)
  const entW = 28.6;
  const entD = 7.4; // Z: 15.0..22.4
  const entCz = 18.7;
  // Portico coffered soffit ceiling underside
  pColStone.get(180).addBox(0, ENTAB_Y - 0.16, entCz, entW - 0.4, 0.32, entD - 0.4, shadeColor(colCantera, 0.88), { groundY: STYLOBATE_Y });
  // Three-fascia stepped architrave
  pColStone.get(180).addBox(0, ENTAB_Y + 0.30, entCz, entW, 0.56, entD, colCantera, { groundY: STYLOBATE_Y });
  pColStone.get(180).addBox(0, ENTAB_Y + 0.68, entCz, entW + 0.32, 0.24, entD + 0.32, colCanteraLight, { groundY: STYLOBATE_Y });
  // Smooth frieze band
  pColStone.get(180).addBox(0, ENTAB_Y + 1.24, entCz, entW - 0.08, 0.90, entD - 0.08, shadeColor(colCanteraWarm, 0.96), { groundY: STYLOBATE_Y });

  // Bronze inscription frieze plaque ("QUE NUNCA LLEGUE EL RUMOR DE LA DISCORDIA")
  pColBronze.get(80).addBox(0, ENTAB_Y + 1.24, PORTICO_Z + 1.38, 17.6, 0.46, 0.10, shadeColor(colBronze, 1.05), { groundY: STYLOBATE_Y });
  for (let i = -14; i <= 14; i++) {
    pColBronze.get(40).addBox(i * 0.56, ENTAB_Y + 1.24, PORTICO_Z + 1.44, 0.24, 0.18, 0.05, colAmber, { groundY: STYLOBATE_Y, aoStrength: 0.08 });
  }

  // Dentil course across front and sides of portico entablature
  const dentY = ENTAB_Y + 1.82;
  for (let i = -24; i <= 24; i++) {
    pColStone.get(48).addBox(i * 0.58, dentY, PORTICO_Z + 1.46, 0.28, 0.24, 0.24, colCanteraLight, { groundY: STYLOBATE_Y });
  }
  for (const sx of [-1, 1]) {
    for (let j = 0; j < 11; j++) {
      pColStone.get(48).addBox(sx * (entW * 0.5 + 0.18), dentY, 15.5 + j * 0.64, 0.24, 0.24, 0.28, colCanteraLight, { groundY: STYLOBATE_Y });
    }
  }

  // Horizontal projecting pediment cornice floor
  pColStone.get(160).addBox(0, CORNICE_Y + 0.16, entCz + 0.15, entW + 1.1, 0.34, entD + 1.1, colCanteraLight, { groundY: STYLOBATE_Y });

  // Monumental Triangular Pediment (Fronton) — Y: 16.13m .. 20.95m
  const pedBaseY = CORNICE_Y + 0.33;
  const pedHalfW = 14.5;
  const pedPeakH = 4.55;
  const tympZ = PORTICO_Z + 0.72;
  // Recessed triangular tympanum back wall
  addTriPrism(
    pColStone.get(160),
    [-pedHalfW + 0.8, pedBaseY, tympZ],
    [pedHalfW - 0.8, pedBaseY, tympZ],
    [0, pedBaseY + pedPeakH - 0.55, tympZ],
    [0, 0, -5.8],
    shadeColor(colCanteraWarm, 0.92),
    { groundY: STYLOBATE_Y, aoStrength: 0.22 }
  );

  // Sculpted raking cornice molding beams enclosing the triangular pediment
  const rakingLen = Math.hypot(pedHalfW + 0.5, pedPeakH);
  const rakingAng = Math.atan2(pedPeakH, pedHalfW + 0.5);
  for (const sx of [-1, 1]) {
    const mx = sx * (pedHalfW + 0.5) * 0.5;
    const my = pedBaseY + pedPeakH * 0.5 + 0.18;
    // Build rotated raking beam using flat quads for crisp pitch alignment
    const dx = sx * (pedHalfW + 0.55);
    const dy = pedPeakH;
    const normL = Math.hypot(dx, dy);
    const nx = (-dy / normL) * sx;
    const ny = Math.abs(dx / normL);
    const thick = 0.58;
    const bPts = [
      [0, pedBaseY + pedPeakH],
      [dx, pedBaseY],
    ];
    const pA = [bPts[0][0], bPts[0][1], tympZ + 0.82];
    const pB = [bPts[1][0], bPts[1][1], tympZ + 0.82];
    const pC = [bPts[1][0] + nx * thick, bPts[1][1] + ny * thick, tympZ + 0.96];
    const pD = [bPts[0][0] + nx * thick, bPts[0][1] + ny * thick, tympZ + 0.96];
    const qA = [pA[0], pA[1], tympZ - 5.9];
    const qB = [pB[0], pB[1], tympZ - 5.9];
    const qC = [pC[0], pC[1], tympZ - 5.9];
    const qD = [pD[0], pD[1], tympZ - 5.9];
    const mr = pColStone.get(160);
    if (sx > 0) {
      mr.addFlatQuad(pA, pB, pC, pD, colCanteraLight, { groundY: STYLOBATE_Y });
      mr.addFlatQuad(qD, qC, qB, qA, shadeColor(colCantera, 0.90), { groundY: STYLOBATE_Y });
      mr.addFlatQuad(pD, pC, qC, qD, shadeColor(colCanteraLight, 1.05), { groundY: STYLOBATE_Y });
      mr.addFlatQuad(pB, pA, qA, qB, shadeColor(colCantera, 0.80), { groundY: STYLOBATE_Y });
    } else {
      mr.addFlatQuad(pB, pA, pD, pC, colCanteraLight, { groundY: STYLOBATE_Y });
      mr.addFlatQuad(qC, qD, qA, qB, shadeColor(colCantera, 0.90), { groundY: STYLOBATE_Y });
      mr.addFlatQuad(pC, pD, qD, qC, shadeColor(colCanteraLight, 1.05), { groundY: STYLOBATE_Y });
      mr.addFlatQuad(pA, pB, qB, qA, shadeColor(colCantera, 0.80), { groundY: STYLOBATE_Y });
    }
    // Keep rakingLen/rakingAng referenced cleanly via subtle raking dentils
    const nRak = 11;
    for (let k = 1; k < nRak; k++) {
      const t = k / nRak;
      const dX = sx * t * (pedHalfW - 0.6);
      const dY = pedBaseY + (1.0 - t) * (pedPeakH - 0.35);
      pColStone.get(40).addBox(dX, dY, tympZ + 0.52, 0.24, 0.20, 0.26, colCanteraLight, {
        groundY: STYLOBATE_Y,
      });
    }
    void rakingLen; void rakingAng; void mx; void my;
  }

  // Sculpted Tympanum Relief: Apollo and the Nine Muses
  const figZ = tympZ + 0.28;
  // Center Apollo
  addSculptedMuseFigure(pColBronze, 0.0, pedBaseY, figZ, 3.05, true, colBronze, colCanteraLight);
  // 9 flanking Muses (5 left? 4 left + 4 right + seated lyricist near center = 9 muses)
  const museSpecs = [
    [-2.0, 2.65], [-3.8, 2.38], [-5.7, 2.02], [-7.7, 1.62], [-9.6, 1.24],
    [ 2.0, 2.65], [ 3.8, 2.38], [ 5.7, 2.02], [ 7.7, 1.62],
  ];
  for (const [mx, mh] of museSpecs) {
    addSculptedMuseFigure(pColStone, mx, pedBaseY, figZ, mh, false, colBronze, colCanteraLight);
  }

  // Three acroteria pedestals at pediment apex and left/right corners
  const acroteria = [
    [0, pedBaseY + pedPeakH + 0.58, tympZ + 0.35, 1.25],
    [-pedHalfW + 0.3, pedBaseY + 0.72, tympZ + 0.35, 0.92],
    [pedHalfW - 0.3, pedBaseY + 0.72, tympZ + 0.35, 0.92],
  ];
  for (const [ax, ay, az, sc] of acroteria) {
    pColStone.get(120).addBox(ax, ay, az, 0.95 * sc, 0.65 * sc, 0.95 * sc, colCanteraLight, { groundY: STYLOBATE_Y });
    pColBronze.get(200).addLathe(ax, ay + 0.32 * sc, az, [
      [0.24 * sc, 0.0], [0.16 * sc, 0.25 * sc], [0.34 * sc, 0.62 * sc], [0.22 * sc, 0.92 * sc], [0.0, 1.15 * sc]
    ], 10, colBronze, { groundY: STYLOBATE_Y, aoStrength: 0.16 });
  }

  // =========================================================================
  // 4. entrance_main (Dedicated open walkable street-aligned portal node)
  // =========================================================================
  const grpEnt = scene.createMeshGroup("entrance_main");
  const pEntStone = createPrimPool(grpEnt, matCantera, "ent_stone");
  const pEntMetal = createPrimPool(grpEnt, matBronze, "ent_bronze");
  const pEntGlow = createPrimPool(grpEnt, matWarmAmber, "ent_glow");

  // Sculpted stone jambs and proud lintel surround framing the 5.2m x 4.2m opening
  const entZ = FACADE_Z + 0.52;
  for (const sx of [-1, 1]) {
    pEntStone.get(120).addBox(sx * (openW * 0.5 + 0.32), STYLOBATE_Y + openH * 0.5, entZ, 0.64, openH + 0.32, 0.56, colCanteraLight, { groundY: STYLOBATE_Y });
  }
  pEntStone.get(120).addBox(0, STYLOBATE_Y + openH + 0.34, entZ + 0.06, openW + 1.48, 0.68, 0.68, colCanteraLight, { groundY: STYLOBATE_Y });
  pEntStone.get(80).addBox(0, STYLOBATE_Y + openH + 0.78, entZ + 0.14, 0.92, 0.85, 0.74, shadeColor(colCanteraLight, 1.05), { groundY: STYLOBATE_Y });

  // Open bronze/wood double doors swung cleanly flat against inner vestibule walls
  for (const sx of [-1, 1]) {
    pEntMetal.get(120).addBox(sx * (openW * 0.5 - 0.08), STYLOBATE_Y + (openH - 0.3) * 0.5, FACADE_Z - 1.15, 0.14, openH - 0.35, 1.85, colWood, { groundY: STYLOBATE_Y });
    pEntMetal.get(80).addBox(sx * (openW * 0.5 - 0.16), STYLOBATE_Y + 1.2, FACADE_Z - 1.65, 0.05, 0.45, 0.08, colBronze, { groundY: STYLOBATE_Y });
  }

  // Projecting bronze marquee canopy & warm-amber downlights over entrance_main
  pEntMetal.get(140).addBox(0, STYLOBATE_Y + openH + 0.12, entZ + 1.05, openW + 1.2, 0.18, 1.95, shadeColor(colBasalt, 1.08), { groundY: STYLOBATE_Y });
  pEntMetal.get(100).addBox(0, STYLOBATE_Y + openH + 0.22, entZ + 1.98, openW + 1.24, 0.08, 0.10, colBronze, { groundY: STYLOBATE_Y });
  for (const lx of [-1.8, 0, 1.8]) {
    pEntGlow.get(40).addBox(lx, STYLOBATE_Y + openH + 0.01, entZ + 1.1, 0.85, 0.04, 0.26, colAmber, { groundY: STYLOBATE_Y, aoStrength: 0.04 });
  }
  // Interior vestibule warm-amber cove light strip
  pEntGlow.get(64).addBox(0, STYLOBATE_Y + openH - 0.04, FACADE_Z - vestDepth * 0.5, openW * 0.72, 0.06, 0.42, colAmber, { groundY: STYLOBATE_Y, aoStrength: 0.04 });

  // Threshold brass stanchions outside doorway corners (never blocking center lane)
  for (const sx of [-1, 1]) {
    addBollard(pEntMetal, sx * (openW * 0.5 + 0.65), STYLOBATE_Y, FACADE_Z + 1.15, colBasalt, colBronze);
  }

  // =========================================================================
  // 5. Recessed_Glazing_And_Frames
  // =========================================================================
  const grpGlz = scene.createMeshGroup("Recessed_Glazing_And_Frames");
  const pGlzFrame = createPrimPool(grpGlz, matCantera, "glz_frame");
  const pGlzBronze = createPrimPool(grpGlz, matBronze, "glz_bronze");
  const pGlzGlass = createPrimPool(grpGlz, matGlass, "glz_glass");
  const pGlzGlow = createPrimPool(grpGlz, matWarmAmber, "glz_glow");

  // Front facade arched ground portals & upper windows flanking entrance_main
  for (const fx of [-10.5, -7.0, 7.0, 10.5]) {
    addNeoclassicalWindow(pGlzFrame, pGlzGlass, pGlzGlow, fx, STYLOBATE_Y + 2.45, FACADE_Z + 0.45, 2.0, 3.8, 0, colCanteraLight, colBronze, colGlass, colAmber, { arched: true, balcony: false });
    addNeoclassicalWindow(pGlzFrame, pGlzGlass, pGlzGlow, fx, STYLOBATE_Y + 8.35, FACADE_Z + 0.45, 1.85, 3.2, 0, colCanteraLight, colBronze, colGlass, colAmber, { arched: false, pediment: true, balcony: true });
  }
  // Upper window above entrance_main
  addNeoclassicalWindow(pGlzFrame, pGlzGlass, pGlzGlow, 0, STYLOBATE_Y + 8.35, FACADE_Z + 0.45, 2.4, 3.4, 0, colCanteraLight, colBronze, colGlass, colAmber, { arched: true, pediment: false, balcony: true });

  // East (+X) & West (-X) flank rhythmic windows (lower arched, upper pedimented)
  for (const sx of [-1, 1]) {
    const yaw = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const xFace = sx * (BUILDING_W * 0.5 + 0.12);
    for (let i = 0; i < 6; i++) {
      const wz = -12.0 + i * 4.5;
      addNeoclassicalWindow(pGlzFrame, pGlzGlass, pGlzGlow, xFace, STYLOBATE_Y + 2.55, wz, 1.8, 3.2, yaw, colCanteraLight, colBronze, colGlass, colAmber, { arched: true, balcony: false });
      addNeoclassicalWindow(pGlzFrame, pGlzGlass, pGlzGlow, xFace, STYLOBATE_Y + 9.25, wz, 1.75, 3.1, yaw, colCanteraLight, colBronze, colGlass, colAmber, { arched: false, pediment: true, balcony: true });
    }
  }

  // Rear semicircular apse windows
  for (let i = 1; i <= 7; i += 2) {
    const a = Math.PI + (Math.PI * i) / 8;
    const wx = Math.cos(a) * 10.22;
    const wz = -18.0 + Math.sin(a) * 10.22;
    const yaw = -a + Math.PI * 0.5;
    addNeoclassicalWindow(pGlzFrame, pGlzGlass, pGlzGlow, wx, STYLOBATE_Y + 9.15, wz, 1.65, 2.9, yaw, colCanteraLight, colBronze, colGlass, colAmber, { arched: true, balcony: false });
  }
  void pGlzBronze;

  // =========================================================================
  // 6. Cornice_And_Parapet_Trim
  // =========================================================================
  const grpTrim = scene.createMeshGroup("Cornice_And_Parapet_Trim");
  const pTrimStone = createPrimPool(grpTrim, matCantera, "trim_stone");
  const pTrimGlow = createPrimPool(grpTrim, matWarmAmber, "trim_glow");

  // Continuous wrap-around main roof cornice on primary volume
  pTrimStone.get(600).addCorniceProfile(0, CORNICE_Y - 0.55, coreCz + 3.1, BUILDING_W + 0.4, 0.72, null, colCanteraLight, {
    wrapRect: [BUILDING_W + 0.4, 33.4],
    height: 0.92,
    groundY: STYLOBATE_Y,
  });

  // Mid-wall stringcourse belt molding separating piano nobile and upper tier
  pTrimStone.get(400).addCorniceProfile(0, STYLOBATE_Y + 5.65, coreCz + 3.1, BUILDING_W + 0.25, 0.36, null, colCanteraLight, {
    wrapRect: [BUILDING_W + 0.25, 33.2],
    height: 0.42,
    groundY: STYLOBATE_Y,
  });

  // Elevated fly-tower cornice molding
  pTrimStone.get(400).addCorniceProfile(0, 20.15, -11.75, 23.0, 0.58, null, colCanteraLight, {
    wrapRect: [23.0, 10.8],
    height: 0.74,
    groundY: STYLOBATE_Y,
  });

  // Semicircular rear apse upper cornice ring
  pTrimStone.get(400).addRing(0, CORNICE_Y - 0.42, -18.0, 9.8, 10.95, 0.72, 28, colCanteraLight, { groundY: STYLOBATE_Y });

  // Roofline classical stone balustrades along flanks (+X and -X)
  const balY = CORNICE_Y + 0.36;
  addBalustradeRun(pTrimStone, BUILDING_W * 0.5 - 0.3, -17.5, BUILDING_W * 0.5 - 0.3, 15.0, balY, 1.05, colCantera, colCanteraLight);
  addBalustradeRun(pTrimStone, -BUILDING_W * 0.5 + 0.3, -17.5, -BUILDING_W * 0.5 + 0.3, 15.0, balY, 1.05, colCantera, colCanteraLight);

  // Corner balustrade piers along roofline
  for (const sx of [-1, 1]) {
    for (const pz of [-17.5, -6.5, 4.5, 15.0]) {
      pTrimStone.get(64).addBox(sx * (BUILDING_W * 0.5 - 0.3), balY + 0.62, pz, 0.85, 1.24, 0.85, colCanteraLight, { groundY: STYLOBATE_Y });
    }
  }

  // Warm-amber night-ready LED cove strips tucked under portico entablature & main cornice
  pTrimGlow.get(64).addBox(0, ENTAB_Y - 0.02, PORTICO_Z + 0.95, entW - 2.0, 0.08, 0.16, colAmber, { groundY: STYLOBATE_Y, aoStrength: 0.04 });
  for (const sx of [-1, 1]) {
    pTrimGlow.get(64).addBox(sx * (BUILDING_W * 0.5 + 0.36), CORNICE_Y - 0.62, -1.5, 0.10, 0.08, 29.0, colAmber, { groundY: STYLOBATE_Y, aoStrength: 0.04 });
  }

  // =========================================================================
  // 7. Roof_Cupola_Or_Azotea_Detail (Peak <= 24.0m)
  // =========================================================================
  const grpRoof = scene.createMeshGroup("Roof_Cupola_Or_Azotea_Detail");
  const pRoofTile = createPrimPool(grpRoof, matTerracotta, "roof_tile");
  const pRoofStone = createPrimPool(grpRoof, matCantera, "roof_stone");
  const pRoofBronze = createPrimPool(grpRoof, matBronze, "roof_bronze");
  const pRoofGlow = createPrimPool(grpRoof, matWarmAmber, "roof_glow");

  // Main hall classical pitched roof behind the triangular pediment
  pRoofTile.get(400).addGabledRoof(0, CORNICE_Y + 0.30, 3.8, 26.8, 4.25, 22.8, colTerracotta, {
    ridgeAlong: "z",
    overhang: 0.25,
    thickness: 0.24,
    gableWalls: true,
    gableRgba: colCanteraWarm,
    groundY: STYLOBATE_Y,
  });

  // Standing-seam copper/terracotta ribs across main pitched roof
  for (let z = -6.8; z <= 14.4; z += 1.6) {
    for (const sx of [-1, 1]) {
      const mx = sx * 6.7;
      pRoofBronze.get(32).addTube(
        [[0, CORNICE_Y + 4.82, z], [sx * 13.4, CORNICE_Y + 0.58, z]],
        0.05, 5, shadeColor(colTerracotta, 0.80),
        { groundY: STYLOBATE_Y, aoStrength: 0.14 }
      );
      void mx;
    }
  }

  // Semicircular conical/domed roof over rear apse
  pRoofTile.get(400).addLathe(0, CORNICE_Y + 0.26, -18.0, [
    [10.2, 0.0], [9.6, 0.35], [7.2, 1.45], [3.8, 2.55], [0.0, 3.25]
  ], 24, shadeColor(colTerracotta, 0.96), { groundY: STYLOBATE_Y, aoStrength: 0.2 });

  // Elevated fly-tower flat/parapet roof deck & clerestory skylight monitor
  pRoofStone.get(160).addBox(0, 20.85, -11.75, 22.0, 0.55, 10.0, shadeColor(colBasalt, 1.20), { groundY: STYLOBATE_Y });
  pRoofBronze.get(160).addBox(0, 21.55, -11.75, 10.8, 0.92, 4.4, shadeColor(colBronze, 0.85), { groundY: STYLOBATE_Y });
  pRoofGlow.get(64).addBox(0, 21.62, -11.75, 9.6, 0.36, 4.48, shadeColor(colAmber, 0.82), { groundY: STYLOBATE_Y, aoStrength: 0.05 });

  // Iconic central octagonal acoustic cupola / ventilator lantern rising to ~23.75m
  const cupZ = 3.2;
  const cupBaseY = CORNICE_Y + 4.0; // ~19.8m
  pRoofStone.get(200).addCylinder(0, cupBaseY, cupZ, 3.1, 3.0, 1.15, 8, colCanteraLight, { groundY: STYLOBATE_Y });
  pRoofBronze.get(200).addCylinder(0, cupBaseY + 1.15, cupZ, 2.75, 2.75, 0.72, 8, colBronze, { groundY: STYLOBATE_Y });
  pRoofGlow.get(80).addCylinder(0, cupBaseY + 1.28, cupZ, 2.78, 2.78, 0.38, 8, colAmber, { groundY: STYLOBATE_Y, aoStrength: 0.06 });
  pRoofTile.get(280).addLathe(0, cupBaseY + 1.87, cupZ, [
    [3.05, 0.0], [2.75, 0.42], [2.10, 0.98], [1.22, 1.48], [0.42, 1.78], [0.0, 1.92]
  ], 16, colBronze, { groundY: STYLOBATE_Y, aoStrength: 0.14 });
  pRoofBronze.get(80).addSphere(0, cupBaseY + 3.88, cupZ, 0.24, 0.24, 0.24, 6, 10, colAmber, { groundY: STYLOBATE_Y, aoStrength: 0.04 });

  // Screened HVAC / mechanical units tucked neatly on side azotea corners
  for (const sx of [-1, 1]) {
    pRoofStone.get(120).addBox(sx * 9.8, CORNICE_Y + 0.78, -14.2, 2.6, 0.92, 2.2, shadeColor(colBasalt, 1.35), { groundY: STYLOBATE_Y });
    pRoofBronze.get(80).addCylinder(sx * 9.8, CORNICE_Y + 1.24, -14.2, 0.55, 0.55, 0.32, 10, colBronze, { groundY: STYLOBATE_Y });
  }

  // =========================================================================
  // 8. Plaza_Bollards_Trees_Lamps (grounded strictly on 0.16m banqueta)
  // =========================================================================
  const grpFurn = scene.createMeshGroup("Plaza_Bollards_Trees_Lamps");
  const pFurnStone = createPrimPool(grpFurn, matCantera, "furn_stone");
  const pFurnIron = createPrimPool(grpFurn, matDarkIron, "furn_iron");
  const pFurnBronze = createPrimPool(grpFurn, matBronze, "furn_bronze");
  const pFurnGlow = createPrimPool(grpFurn, matWarmAmber, "furn_glow");
  const pFurnTree = createPrimPool(grpFurn, matFoliage, "furn_tree");

  // Perimeter cast-iron bollards along +Z front plaza curb (open gap in front of grand stairs!)
  for (let x = -21.0; x <= 21.0; x += 3.5) {
    if (Math.abs(x) < 11.5) continue; // keep front monumental stair approach wide open
    addBollard(pFurnIron, x, BANQUETA_Y, PLAZA_D * 0.5 - 1.05, colBasalt, colBronze);
  }
  // Rear (-Z) and side (+/-X) bollards
  for (let x = -21.0; x <= 21.0; x += 4.2) {
    addBollard(pFurnIron, x, BANQUETA_Y, -PLAZA_D * 0.5 + 1.05, colBasalt, colBronze);
  }
  for (const sx of [-1, 1]) {
    for (let z = -26.0; z <= 26.0; z += 4.33) {
      addBollard(pFurnIron, sx * (PLAZA_W * 0.5 - 1.05), BANQUETA_Y, z, colBasalt, colBronze);
    }
  }

  // Ornate neoclassical triple-globe streetlamps flanking plaza & approaches
  const lampCoords = [
    [-14.8, 27.6], [14.8, 27.6],
    [-19.5, 16.0], [19.5, 16.0],
    [-19.5, 0.0],  [19.5, 0.0],
    [-19.5, -16.0],[19.5, -16.0],
    [-12.0, -27.6],[12.0, -27.6],
  ];
  for (const [lx, lz] of lampCoords) {
    addNeoclassicalLamp(pFurnIron, pFurnGlow, lx, BANQUETA_Y, lz, colBasalt, colBronze, colAmber);
  }

  // Carved cantera plaza benches facing Teatro Degollado
  addPlazaBench(pFurnStone, pFurnIron, -17.6, BANQUETA_Y, 24.4, Math.PI, colCanteraLight, colBasalt);
  addPlazaBench(pFurnStone, pFurnIron, 17.6, BANQUETA_Y, 24.4, Math.PI, colCanteraLight, colBasalt);
  addPlazaBench(pFurnStone, pFurnIron, -19.2, BANQUETA_Y, 8.0, Math.PI * 0.5, colCanteraLight, colBasalt);
  addPlazaBench(pFurnStone, pFurnIron, 19.2, BANQUETA_Y, 8.0, -Math.PI * 0.5, colCanteraLight, colBasalt);
  addPlazaBench(pFurnStone, pFurnIron, -19.2, BANQUETA_Y, -8.0, Math.PI * 0.5, colCanteraLight, colBasalt);
  addPlazaBench(pFurnStone, pFurnIron, 19.2, BANQUETA_Y, -8.0, -Math.PI * 0.5, colCanteraLight, colBasalt);

  // Off-asphalt stone-rimmed tree planters at the 4 outer corners of Plaza de la Liberacion
  const treeCoords = [
    [-18.8, 26.2, 901],
    [18.8, 26.2, 902],
    [-18.8, -25.8, 903],
    [18.8, -25.8, 904],
  ];
  for (const [tx, tz, seed] of treeCoords) {
    // Low square stone planter curb
    pFurnStone.get(160).addBox(tx, BANQUETA_Y + 0.18, tz, 3.8, 0.36, 3.8, colCantera, { groundY: BANQUETA_Y });
    pFurnStone.get(80).addBox(tx, BANQUETA_Y + 0.38, tz, 3.2, 0.06, 3.2, shadeColor(colTrunk, 0.72), { groundY: BANQUETA_Y });
    pFurnTree.get(3200).addTreeCluster(tx, BANQUETA_Y + 0.38, tz, 1, 0.0, 7.6, colTrunk, colFoliage, {
      seed,
      planter: false,
      trunkSegs: 8,
      canopyLatSegs: 7,
      canopyLonSegs: 10,
      groundY: BANQUETA_Y,
      aoStrength: 0.28,
    });
  }
  void pFurnBronze;

  // Assemble hierarchical glTF node tree with exact requiredParts + entrance_main
  const childNodeIndices = [
    scene.addNode({ name: "Plaza_Plinth_And_Steps", mesh: grpPlaza.index }),
    scene.addNode({ name: "Primary_Architectural_Volume", mesh: grpVol.index }),
    scene.addNode({ name: "Sculpted_Facade_Or_Colonade", mesh: grpCol.index }),
    scene.addNode({ name: "entrance_main", mesh: grpEnt.index }),
    scene.addNode({ name: "Recessed_Glazing_And_Frames", mesh: grpGlz.index }),
    scene.addNode({ name: "Cornice_And_Parapet_Trim", mesh: grpTrim.index }),
    scene.addNode({ name: "Roof_Cupola_Or_Azotea_Detail", mesh: grpRoof.index }),
    scene.addNode({ name: "Plaza_Bollards_Trees_Lamps", mesh: grpFurn.index }),
  ];

  const rootName = entry.requiredParts.find((p) => p.endsWith("_Root")) || `${entry.id}_Root`;
  scene.addNode({
    name: rootName,
    children: childNodeIndices,
    isRoot: true,
    extras: { shardId: entry.id, wave: entry.wave, license: "MIT" },
  });

  const stats = scene.writeGlb(outGlb);
  const actualW = Number((stats.bboxMax[0] - stats.bboxMin[0]).toFixed(2));
  const actualH = Number((stats.bboxMax[1] - stats.bboxMin[1]).toFixed(2));
  const actualD = Number((stats.bboxMax[2] - stats.bboxMin[2]).toFixed(2));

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
      widthX: actualW,
      heightY: actualH,
      depthZ: actualD,
    },
    uiAccentHex: entry.uiAccentHex,
    parts: [
      rootName,
      "Plaza_Plinth_And_Steps",
      "Primary_Architectural_Volume",
      "Sculpted_Facade_Or_Colonade",
      "entrance_main",
      "Recessed_Glazing_And_Frames",
      "Cornice_And_Parapet_Trim",
      "Roof_Cupola_Or_Azotea_Detail",
      "Plaza_Bollards_Trees_Lamps",
    ],
    entrances: [
      {
        id: "entrance_main",
        streetName: STREET_NAME,
        side: "+Z",
        localX: 0,
        localZ: FACADE_Z,
        widthM: openW,
        heightM: openH,
        hollowDepthM: vestDepth,
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `[BUILD] ${entry.id} -> ${entry.glbFile} | ${stats.triangles} tris | ${stats.kb} KB | ` +
    `${stats.nodes} nodes | Y=[${stats.bboxMin[1]}, ${stats.bboxMax[1]}] | ` +
    `size=${actualW}x${actualH}x${actualD}m`
  );
}

buildL90();
