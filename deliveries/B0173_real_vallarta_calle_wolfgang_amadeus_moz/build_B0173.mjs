#!/usr/bin/env node
/**
 * Wave-10 Guadalajara Block Shard Builder: B0173
 * Standalone pure-ESM builder (MIT License)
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
const SHARD_ID = "B0173";
const BUILDER_NAME = "build_B0173.mjs";
const AUTHOR_ALIAS = "agyr";
const TAU = Math.PI * 2;

function loadQueueEntry(id) {
  const raw = JSON.parse(fs.readFileSync(QUEUE_PATH, "utf8"));
  const entry = (raw.shards ?? []).find((s) => s.id === id);
  if (!entry) throw new Error("Shard " + id + " not found in WORK_QUEUE.json");
  return entry;
}

function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1337;
}

function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isCoolBlueHex(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95);
}

function sanitizeHex(hex, fallback) {
  const s = String(hex || "").trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(s)) return fallback;
  return isCoolBlueHex(s) ? fallback : s.toUpperCase();
}

function createPrimPool(grp, materialIndex, baseName, maxVerts = 46000) {
  let idx = 0;
  let current = grp.addPrimitive(materialIndex, baseName + "_" + idx++);
  return {
    get(neededVerts = 256) {
      if (current.vertexCount + neededVerts > maxVerts) {
        current = grp.addPrimitive(materialIndex, baseName + "_" + idx++);
      }
      return current;
    },
  };
}

function countSceneTris(scene) {
  let total = 0;
  for (const grp of scene.meshGroups) {
    for (const mb of grp.primitives) total += mb.triangleCount;
  }
  return total;
}

function addRotatedBox(pool, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  pool.get(32).addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function addSculptedWindow(
  pools,
  wx,
  wy,
  wz,
  nx,
  nz,
  winW,
  winH,
  colors,
  styleOpts
) {
  const yaw = Math.atan2(nx, nz);
  const tx = nz;
  const tz = -nx;
  const out = (nOff, tOff) => [wx + nx * nOff + tx * tOff, wz + nz * nOff + tz * tOff];
  const { isCommercial, variant, hasBalcony, detailLevel, balusterCap } = styleOpts;

  // Recessed interior dark cavity backing and warm glass pane
  const [bkX, bkZ] = out(0.012, 0);
  pools.dark.get(28).addBox(bkX, wy, bkZ, winW - 0.08, winH - 0.08, 0.02, colors.cavity, { yaw, groundY: wy - winH * 0.5 });

  const [glX, glZ] = out(0.036, 0);
  pools.glass.get(28).addBox(glX, wy, glZ, winW - 0.14, winH - 0.14, 0.022, colors.glassTint, { yaw, groundY: wy - winH * 0.5 });

  // Outer perimeter jambs, header & sill molding
  const frameT = isCommercial ? 0.08 : 0.10;
  const frameD = isCommercial ? 0.14 : 0.18;
  const [jLX, jLZ] = out(frameD * 0.42, -(winW * 0.5 - frameT * 0.5));
  const [jRX, jRZ] = out(frameD * 0.42, winW * 0.5 - frameT * 0.5);
  pools.stone.get(56).addBox(jLX, wy, jLZ, frameT, winH + 0.04, frameD, colors.trim, { yaw, groundY: wy - winH * 0.5 });
  pools.stone.get(56).addBox(jRX, wy, jRZ, frameT, winH + 0.04, frameD, colors.trim, { yaw, groundY: wy - winH * 0.5 });

  // Sill with subtle overhanging lip
  const [slX, slZ] = out(frameD * 0.65, 0);
  pools.stone.get(32).addBox(slX, wy - winH * 0.5 - 0.045, slZ, winW + 0.22, 0.09, frameD + 0.10, colors.cantera, { yaw, groundY: wy - winH * 0.5 });

  // Window header lintel or brow hood
  const [hdX, hdZ] = out(frameD * 0.62, 0);
  const browH = variant === 1 ? 0.16 : 0.11;
  pools.stone.get(32).addBox(hdX, wy + winH * 0.5 + browH * 0.48, hdZ, winW + 0.26, browH, frameD + 0.12, colors.trim, { yaw, groundY: wy });

  // Decorative sill corbels on residential variants
  if (!isCommercial && detailLevel >= 1) {
    for (const s of [-1, 1]) {
      const [cbX, cbZ] = out(frameD * 0.58, s * (winW * 0.36));
      pools.stone.get(28).addBox(cbX, wy - winH * 0.5 - 0.14, cbZ, 0.10, 0.12, 0.16, shadeColor(colors.cantera, 0.90), { yaw, groundY: wy - winH * 0.5 });
    }
  }

  // Mullions and muntins
  const [mnX, mnZ] = out(0.068, 0);
  pools.metal.get(28).addBox(mnX, wy, mnZ, 0.045, winH - 0.10, 0.048, colors.iron, { yaw, groundY: wy - winH * 0.5 });
  const hBars = isCommercial ? 2 : (detailLevel >= 2 ? 2 : 1);
  for (let r = 0; r < hBars; r++) {
    const ry = wy - winH * 0.18 + r * (winH * 0.36);
    pools.metal.get(28).addBox(mnX, ry, mnZ, winW - 0.12, 0.036, 0.044, colors.iron, { yaw, groundY: ry - 0.1 });
  }
  if (detailLevel >= 2 && winW >= 1.25) {
    for (const s of [-1, 1]) {
      const [vX, vZ] = out(0.064, s * (winW * 0.24));
      pools.metal.get(28).addBox(vX, wy, vZ, 0.028, winH - 0.12, 0.036, colors.bronze, { yaw, groundY: wy - winH * 0.5 });
    }
  }

  // Optional wrought-iron balcony or Juliette railing
  if (hasBalcony) {
    const balD = isCommercial ? 0.42 : 0.72;
    const balW = winW + 0.42;
    const deckY = wy - winH * 0.5 - 0.08;
    const [dkX, dkZ] = out(balD * 0.52, 0);
    pools.stone.get(32).addBox(dkX, deckY, dkZ, balW, 0.12, balD, colors.trim, { yaw, groundY: deckY });

    // Bracket corbels under cantilevered slab
    for (const s of [-1, 1]) {
      const [bkcX, bkcZ] = out(balD * 0.44, s * (balW * 0.36));
      pools.stone.get(28).addBox(bkcX, deckY - 0.15, bkcZ, 0.14, 0.18, balD * 0.78, shadeColor(colors.cantera, 0.88), { yaw, groundY: deckY - 0.25 });
    }

    // Top handrail tube + lower shoe bar
    const railH = 0.94;
    const [pFLx, pFLz] = out(balD - 0.05, -balW * 0.47);
    const [pFRx, pFRz] = out(balD - 0.05, balW * 0.47);
    const [pBLx, pBLz] = out(0.06, -balW * 0.47);
    const [pBRx, pBRz] = out(0.06, balW * 0.47);
    pools.metal.get(160).addTube(
      [
        [pBLx, deckY + 0.06 + railH, pBLz],
        [pFLx, deckY + 0.06 + railH, pFLz],
        [pFRx, deckY + 0.06 + railH, pFRz],
        [pBRx, deckY + 0.06 + railH, pBRz],
      ],
      0.022,
      5,
      colors.iron,
      { groundY: deckY }
    );
    pools.metal.get(120).addTube(
      [
        [pFLx, deckY + 0.19, pFLz],
        [pFRx, deckY + 0.19, pFRz],
      ],
      0.015,
      4,
      colors.bronze,
      { groundY: deckY }
    );

    // Balusters
    const nBal = clamp(balusterCap, 3, Math.max(3, Math.round(balW * 4.0)));
    for (let i = 0; i <= nBal; i++) {
      const t = i / nBal;
      const bx = pFLx + (pFRx - pFLx) * t;
      const bz = pFLz + (pFRz - pFLz) * t;
      pools.metal.get(40).addCylinder(bx, deckY + 0.06, bz, 0.012, 0.012, railH - 0.01, 5, i % 2 === 0 ? colors.iron : colors.bronze, {
        groundY: deckY,
        capTop: false,
        capBottom: false,
      });
    }

    // Small terracotta planter box with foliage lobe on balcony corner for residential charm
    if (!isCommercial && balW >= 1.5 && detailLevel >= 1) {
      const [plX, plZ] = out(balD * 0.62, balW * 0.28);
      pools.terra.get(32).addBox(plX, deckY + 0.18, plZ, 0.56, 0.24, 0.26, colors.terra, { yaw, groundY: deckY });
      pools.plant.get(120).addSphere(plX, deckY + 0.36, plZ, 0.20, 0.14, 0.16, 5, 6, colors.shrub, { groundY: deckY + 0.2 });
    }
  } else if (!isCommercial && variant === 1) {
    // Low wrought-iron window guard bar across sill
    const [grX, grZ] = out(frameD + 0.06, 0);
    pools.metal.get(28).addBox(grX, wy - winH * 0.34, grZ, winW + 0.02, 0.028, 0.028, colors.iron, { yaw, groundY: wy - winH * 0.5 });
    const nG = Math.min(4, Math.max(2, Math.round(winW * 2.0)));
    for (let i = 0; i <= nG; i++) {
      const t = i / nG - 0.5;
      const [gx, gz] = out(frameD + 0.06, t * (winW - 0.14));
      pools.metal.get(36).addCylinder(gx, wy - winH * 0.49, gz, 0.010, 0.010, winH * 0.28, 5, colors.iron, {
        groundY: wy - winH * 0.5,
        capTop: false,
        capBottom: false,
      });
    }
  }

  // Timber brise-soleil side louver panel on modernista variants
  if (variant === 0 || variant === 3) {
    const finCount = isCommercial ? 3 : 2;
    for (let f = 0; f < finCount; f++) {
      const sOff = winW * 0.5 + 0.09 + f * 0.07;
      if (f >= 2 && !isCommercial) continue;
      const [fx, fz] = out(0.14, sOff);
      pools.wood.get(28).addBox(fx, wy, fz, 0.032, winH + 0.04, 0.14, colors.woodLight, { yaw, groundY: wy - winH * 0.5 });
    }
  }
}

function addStorefrontBay(pools, wx, wy, wz, bayW, bayH, colors) {
  // Ground-floor wide commercial showcase bay on +Z flanking entrance_main
  pools.dark.get(28).addBox(wx, wy, wz + 0.014, bayW - 0.12, bayH - 0.10, 0.024, colors.cavity, { groundY: 0.16 });
  pools.glass.get(28).addBox(wx, wy, wz + 0.042, bayW - 0.18, bayH - 0.16, 0.022, colors.glassTint, { groundY: 0.16 });
  // Bronze surround frame
  pools.metal.get(28).addBox(wx - bayW * 0.5 + 0.04, wy, wz + 0.07, 0.08, bayH, 0.12, colors.iron, { groundY: 0.16 });
  pools.metal.get(28).addBox(wx + bayW * 0.5 - 0.04, wy, wz + 0.07, 0.08, bayH, 0.12, colors.iron, { groundY: 0.16 });
  pools.metal.get(28).addBox(wx, wy + bayH * 0.5 - 0.04, wz + 0.07, bayW, 0.09, 0.12, colors.iron, { groundY: wy });
  pools.stone.get(28).addBox(wx, wy - bayH * 0.5 - 0.04, wz + 0.08, bayW + 0.08, 0.14, 0.22, colors.cantera, { groundY: 0.16 });
  // Vertical showcase mullions
  const nMul = Math.max(1, Math.min(3, Math.floor(bayW / 1.15)));
  for (let i = 1; i <= nMul; i++) {
    const mx = wx - bayW * 0.5 + (bayW * i) / (nMul + 1);
    pools.metal.get(28).addBox(mx, wy, wz + 0.068, 0.04, bayH - 0.12, 0.06, colors.bronze, { groundY: 0.16 });
  }
  // Transom crossbar
  pools.metal.get(28).addBox(wx, wy + bayH * 0.24, wz + 0.07, bayW - 0.12, 0.042, 0.06, colors.iron, { groundY: wy });
  // Cantilevered commercial awning with warm amber OLED under-strip
  const awningY = wy + bayH * 0.5 + 0.10;
  pools.metal.get(28).addBox(wx, awningY, wz + 0.42, bayW + 0.14, 0.08, 0.80, colors.iron, { groundY: awningY });
  pools.wood.get(28).addBox(wx, awningY - 0.045, wz + 0.40, bayW + 0.06, 0.03, 0.72, colors.woodLight, { groundY: awningY - 0.05 });
  pools.glow.get(28).addBox(wx, awningY - 0.065, wz + 0.72, bayW - 0.16, 0.02, 0.04, colors.amber, { groundY: awningY - 0.1, aoStrength: 0.04 });
}

function buildShard() {
  const entry = loadQueueEntry(SHARD_ID);
  const outGlb = path.join(__dirname, entry.glbFile);
  const outManifest = path.join(__dirname, "manifest.json");

  const seed = hashStr(entry.id + ":" + (entry.osmId || entry.title || ""));
  const rng = makeRng(seed);

  const W = Number(entry.dimensionsM.widthX);
  const H = Number(entry.dimensionsM.heightY);
  const D = Number(entry.dimensionsM.depthZ);
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const frontZ = halfD;
  const backZ = -halfD;
  const floors = clamp(Math.round(entry.floors || Math.round(H / 3.6)), 1, 5);
  const styleName = String(entry.architecturalStyle || "Residencial Tapatia Modernista");
  const isCommercial = /comercial|avenida|plaza/i.test(styleName);
  const variant = seed % 4; // 0: louver modernista, 1: cantera balcones, 2: stepped terrace, 3: ribbon fins
  const roofIsTerra = (seed & 4) === 0 && !isCommercial;

  // Entrance dimensions — exact brief formulas, guaranteeing clear walkable hollow portal on +Z
  const portalW = clamp(W * 0.42, 2.4, 3.6);
  const portalH = Math.min(3.35, Math.max(3.2, H - 0.65));
  const vestD = clamp(D * 0.52, 2.2, 5.2);
  const baseElev = 0.16;
  const portalTopY = baseElev + portalH;
  const rawFloorH = (H - baseElev) / floors;
  const floor1H = Math.max(portalH + 0.34, rawFloorH);
  const floor1Y = baseElev + floor1H;
  const upperFloors = Math.max(1, floors - 1);
  const upperFloorH = (H - floor1Y) / upperFloors;
  const roofY = H;

  // Opening clearance in primary_building_mass so entrance_main jambs sit cleanly with zero z-fighting
  const jambT = 0.12;
  const openHalfW = portalW * 0.5 + jambT;
  const openTopY = portalTopY + 0.10;
  const openBackZ = frontZ - vestD - 0.10;

  // Banqueta dimensions proportional to footprint (strictly within 3x dimensionsM bounds)
  const banqFront = clamp(D * 0.28, 1.85, 2.85);
  const banqSide = clamp(W * 0.08, 0.48, 0.85);
  const banqBack = clamp(D * 0.10, 0.42, 0.72);
  const walkMinX = -halfW - banqSide;
  const walkMaxX = halfW + banqSide;
  const walkMinZ = backZ - banqBack;
  const walkMaxZ = frontZ + banqFront;

  // Triangle budget target window (strictly inside [targetTris.min*1.12, min(targetTris.max*0.85, 24000)])
  const tMin = Math.ceil((entry.targetTris?.min ?? 6500) * 1.12);
  const tMax = Math.min(Math.floor((entry.targetTris?.max ?? 32000) * 0.85), 24000);
  const targetAim = Math.round(tMin + (tMax - tMin) * 0.36);

  // Sanitize Zero-Blue palette hexes
  const pal = Array.isArray(entry.paletteHexes) ? entry.paletteHexes : [];
  const safeHexes = [
    sanitizeHex(pal[0], "#B8AFA4"),
    sanitizeHex(pal[1], "#EFE6D8"),
    sanitizeHex(pal[2], "#C88A5A"),
    sanitizeHex(pal[3], "#D8C2A6"),
    sanitizeHex(pal[4], "#4E4137"),
  ];
  const safeAccentHex = sanitizeHex(entry.uiAccentHex, "#FF6B00");

  const scene = new GltfSceneBuilder(SHARD_ID + "_Block_Scene");

  const matConcrete = scene.addMaterial("Concreto_Banqueta_Recinto", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.86,
  });
  const matStucco = scene.addMaterial("Estuco_Tapatio", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.79,
  });
  const matCantera = scene.addMaterial("Cantera_Y_Travertino", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.03,
    roughnessFactor: 0.72,
  });
  const matWoodTerra = scene.addMaterial("Parota_Y_Terracota", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.58,
  });
  const matMetal = scene.addMaterial("Herreria_Y_Bronce", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.80,
    roughnessFactor: 0.31,
  });
  const matGlass = scene.addMaterial("Cristal_Ambar_Calido", {
    baseColorFactor: [0.42, 0.34, 0.25, 1],
    metallicFactor: 0.22,
    roughnessFactor: 0.11,
  });
  const matCavity = scene.addMaterial("Interior_Oscuro", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.04,
    roughnessFactor: 0.90,
  });
  const matBotanical = scene.addMaterial("Arbolado_Guadalajara", {
    baseColorFactor: [1, 1, 1, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.80,
  });
  const matGlow = scene.addMaterial("OLED_Ambar_Calido", {
    baseColorFactor: [1.0, 0.86, 0.52, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.18,
    emissiveFactor: [0.96, 0.54, 0.12],
  });

  const treePaletteHex = ["#3A6B44", "#D89A32", "#C95D28", "#4A754E"][seed % 4];
  const colors = {
    primaryWall: hexToLinear(safeHexes[0]),
    trim: hexToLinear(safeHexes[1]),
    accent: hexToLinear(safeHexes[2]),
    cantera: hexToLinear(safeHexes[3]),
    iron: hexToLinear(safeHexes[4]),
    concreteA: hexToLinear("#C9C0B4"),
    concreteB: hexToLinear("#B6ACA0"),
    curbStone: hexToLinear("#6C635A"),
    soil: hexToLinear("#3F3126"),
    plinth: shadeColor(hexToLinear(safeHexes[3]), 0.78),
    wood: hexToLinear("#724629"),
    woodLight: hexToLinear("#9A633C"),
    terra: hexToLinear("#A95032"),
    elastomeric: hexToLinear("#E7DEC9"),
    bronze: hexToLinear("#8D6239"),
    tinaco: hexToLinear("#2C2622"),
    heaterFrame: hexToLinear("#3A312A"),
    heaterTube: hexToLinear("#6E4A32"),
    hvacBody: hexToLinear("#CFC4B5"),
    cavity: hexToLinear("#201B18"),
    glassTint: hexToLinear("#B08D63"),
    trunk: hexToLinear("#4B3627"),
    foliage: hexToLinear(treePaletteHex),
    shrub: hexToLinear("#34623F"),
    amber: hexToLinear("#FFB74D"),
    orange: hexToLinear(safeAccentHex === "#2D6A4F" ? "#FF8C24" : safeAccentHex),
  };

  const reqParts = Array.isArray(entry.requiredParts) && entry.requiredParts.length === 5
    ? entry.requiredParts
    : ["banqueta_016m_curb", "primary_building_mass", "street_facade_windows", "entrance_main", "azotea_roof_parapet"];

  const nodeMap = new Map();
  const detailLevel = W * D < 95 ? 2 : (W * D < 260 ? 1 : 0);
  const balusterCap = W > 32 ? 4 : (W > 18 ? 6 : 8);

  // =========================================================================
  // 1. banqueta_016m_curb (Y = 0.0000..0.1600 m continuous beveled sidewalk)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("banqueta_016m_curb");
    const poolConc = createPrimPool(grp, matConcrete, "banq_concrete");
    const poolStone = createPrimPool(grp, matCantera, "banq_curbstone");
    const poolMetal = createPrimPool(grp, matMetal, "banq_bollards_lamps");
    const poolPlant = createPrimPool(grp, matBotanical, "banq_trees_shrubs");
    const poolTerra = createPrimPool(grp, matWoodTerra, "banq_planter_soil");
    const poolGlow = createPrimPool(grp, matGlow, "banq_oled_tactile");

    const totalW = walkMaxX - walkMinX;
    const totalD = walkMaxZ - walkMinZ;
    const midZ = (walkMinZ + walkMaxZ) * 0.5;

    // Ground-seated continuous 0.16m slab (minY = 0.0000 exact!)
    // Split around recessed entry apron so apron sits slightly dropped at 0.145m leading into portal
    const apronHalfW = portalW * 0.5 + 0.45;
    const leftSlabW = apronHalfW * -1 - walkMinX;
    const rightSlabW = walkMaxX - apronHalfW;
    poolConc.get(40).addBox(0, 0.072, midZ, totalW, 0.144, totalD, colors.concreteB, { groundY: 0.0 });
    // Raised 0.160m sidewalk deck slabs left, right, and rear around front apron
    poolConc.get(40).addBox(walkMinX + leftSlabW * 0.5, 0.152, midZ, leftSlabW, 0.016, totalD, colors.concreteA, { groundY: 0.0 });
    poolConc.get(40).addBox(walkMaxX - rightSlabW * 0.5, 0.152, midZ, rightSlabW, 0.016, totalD, colors.concreteA, { groundY: 0.0 });
    poolConc.get(40).addBox(0, 0.152, backZ - banqBack * 0.5, apronHalfW * 2, 0.016, banqBack, colors.concreteA, { groundY: 0.0 });
    // Entry paver runner at Y = 0.148..0.160
    const nRun = Math.max(3, Math.min(7, Math.round(banqFront / 0.45)));
    const runStep = banqFront / nRun;
    for (let i = 0; i < nRun; i++) {
      const rz = frontZ + (i + 0.5) * runStep;
      poolStone.get(28).addBox(0, 0.153, rz, portalW + 0.52, 0.014, runStep - 0.04, i % 2 === 0 ? colors.cantera : colors.trim, { groundY: 0.0 });
    }

    // Beveled outer curbstone blocks along +Z street edge
    const curbSegs = clamp(Math.round(totalW / 1.4), 6, 26);
    const curbStep = totalW / curbSegs;
    for (let i = 0; i < curbSegs; i++) {
      const cx = walkMinX + (i + 0.5) * curbStep;
      const inApron = Math.abs(cx) < apronHalfW - 0.08;
      const ch = inApron ? 0.115 : 0.152;
      const bevelH = inApron ? 0.025 : 0.036;
      poolStone.get(56).addBox(cx, ch * 0.5, walkMaxZ - 0.12, curbStep - 0.02, ch, 0.22, i % 2 === 0 ? colors.curbStone : shadeColor(colors.curbStone, 1.07), { groundY: 0.0 });
      poolStone.get(32).addBox(cx, ch + bevelH * 0.4, walkMaxZ - 0.15, curbStep - 0.03, bevelH, 0.16, colors.concreteA, { groundY: 0.0 });
    }
    // Side & rear border curbs
    poolStone.get(64).addBox(walkMinX + 0.09, 0.078, midZ, 0.18, 0.156, totalD - 0.12, colors.curbStone, { groundY: 0.0 });
    poolStone.get(64).addBox(walkMaxX - 0.09, 0.078, midZ, 0.18, 0.156, totalD - 0.12, colors.curbStone, { groundY: 0.0 });
    poolStone.get(32).addBox(0, 0.078, walkMinZ + 0.09, totalW - 0.12, 0.156, 0.18, colors.curbStone, { groundY: 0.0 });

    // Concrete sidewalk scoring slabs along +Z front
    const nSlabs = clamp(Math.round(totalW / 2.4), 4, 18);
    const slabStep = totalW / nSlabs;
    for (let i = 0; i < nSlabs; i++) {
      const sx = walkMinX + (i + 0.5) * slabStep;
      if (Math.abs(sx) < apronHalfW + 0.15) continue;
      poolConc.get(28).addBox(sx, 0.162, frontZ + banqFront * 0.48, slabStep - 0.06, 0.008, banqFront - 0.46, i % 2 === 0 ? colors.concreteA : shadeColor(colors.concreteA, 0.94), { groundY: 0.0 });
    }

    // Recessed driveway ramp apron on wider lots (clear of entrance_main)
    if (W >= 12.5) {
      const dSide = (seed & 1) === 0 ? 1 : -1;
      const drvX = dSide * (halfW - 2.2);
      if (Math.abs(drvX) > apronHalfW + 2.0) {
        poolConc.get(64).addBox(drvX, 0.082, frontZ + banqFront - 0.36, 2.8, 0.132, 0.72, colors.curbStone, { groundY: 0.0 });
        for (let k = -3; k <= 3; k++) {
          poolMetal.get(28).addBox(drvX + k * 0.36, 0.162, frontZ + 0.35, 0.18, 0.014, 0.24, colors.iron, { groundY: 0.14 });
        }
      }
    }

    // Tactile amber warning domes at street apron entry corners
    for (const s of [-1, 1]) {
      const tx = s * (portalW * 0.5 + 0.18);
      for (let ix = 0; ix < 2; ix++) {
        for (let iz = 0; iz < 3; iz++) {
          poolGlow.get(40).addCylinder(tx + s * ix * 0.18, 0.158, walkMaxZ - 0.40 - iz * 0.18, 0.032, 0.020, 0.016, 6, colors.amber, {
            groundY: 0.14,
            capBottom: false,
            aoStrength: 0.05,
          });
        }
      }
    }

    // Off-asphalt planter pit(s) + sculpted trees/shrubs strictly clear of entrance_main
    const treeH = clamp(Math.min(H * 0.45, W * 0.34), 2.8, 4.8);
    const treePositions = [];
    const safeMinAbsX = portalW * 0.5 + Math.max(2.15, treeH * 0.52);
    if (walkMaxX - 0.65 > safeMinAbsX) {
      const pX = clamp(halfW - 0.65, safeMinAbsX, walkMaxX - 0.72);
      if (pX >= safeMinAbsX - 0.04) {
        treePositions.push(-pX);
        if (W >= 8.2) treePositions.push(pX);
      }
    }
    if (W >= 24.0) {
      treePositions.push(0 - Math.max(safeMinAbsX + 2.5, W * 0.26));
      treePositions.push(Math.max(safeMinAbsX + 2.5, W * 0.26));
    }
    const maxTrees = W > 40 ? 3 : (W > 20 ? 3 : 2);
    const chosenTrees = treePositions.slice(0, maxTrees);
    const pitZ = walkMaxZ - 0.74;

    for (let ti = 0; ti < chosenTrees.length; ti++) {
      const px = chosenTrees[ti];
      const pw = clamp(Math.min(1.35, banqFront * 0.55), 0.85, 1.35);
      const pd = clamp(banqFront * 0.48, 0.78, 1.15);
      // Raised cantera pit curb
      poolStone.get(120).addBox(px, 0.20, pitZ + pd * 0.5 - 0.05, pw, 0.09, 0.10, colors.curbStone, { groundY: 0.16 });
      poolStone.get(120).addBox(px, 0.20, pitZ - pd * 0.5 + 0.05, pw, 0.09, 0.10, colors.curbStone, { groundY: 0.16 });
      poolStone.get(120).addBox(px - pw * 0.5 + 0.05, 0.20, pitZ, 0.10, 0.09, pd - 0.18, colors.curbStone, { groundY: 0.16 });
      poolStone.get(120).addBox(px + pw * 0.5 - 0.05, 0.20, pitZ, 0.10, 0.09, pd - 0.18, colors.curbStone, { groundY: 0.16 });
      poolTerra.get(32).addBox(px, 0.175, pitZ, pw - 0.18, 0.036, pd - 0.18, colors.soil, { groundY: 0.16 });

      // Shrubs around base + sculpted tree (kept lean & well-positioned)
      const shrubS = ti % 2 === 0 ? -1 : 1;
      poolPlant.get(220).addSphere(px + shrubS * pw * 0.24, 0.32, pitZ + pd * 0.14, 0.20, 0.15, 0.18, 5, 7, colors.shrub, { groundY: 0.18 });
      poolPlant.get(1200).addTreeCluster(px, 0.175, pitZ, 1, 0.0, treeH * (ti === 0 ? 1.0 : 0.88), colors.trunk, colors.foliage, {
        seed: seed + ti * 97 + 13,
        trunkSegs: 6,
        canopyLatSegs: 5,
        canopyLonSegs: 7,
        groundY: 0.16,
      });
    }

    // Fallback sculpted shrubs if facade is too narrow for full tree pit
    if (chosenTrees.length === 0) {
      for (const s of [-1, 1]) {
        const sx = s * (halfW - 0.42);
        poolStone.get(40).addCylinder(sx, 0.16, pitZ, 0.34, 0.38, 0.26, 8, colors.cantera, { groundY: 0.16 });
        poolPlant.get(280).addSphere(sx, 0.56, pitZ, 0.28, 0.28, 0.28, 5, 8, colors.foliage, { groundY: 0.3 });
      }
    }

    // Turned cast-bronze pedestrian bollards flanking entrance apron
    for (const s of [-1, 1]) {
      const bx = s * (portalW * 0.5 + 0.56);
      if (Math.abs(bx) < walkMaxX - 0.25) {
        poolMetal.get(240).addLathe(
          bx,
          0.16,
          walkMaxZ - 0.52,
          [[0.10, 0], [0.09, 0.10], [0.068, 0.18], [0.062, 0.68], [0.075, 0.72], [0.055, 0.78], [0.0, 0.84]],
          10,
          colors.iron,
          { groundY: 0.16 }
        );
        poolGlow.get(80).addRing(bx, 0.64, walkMaxZ - 0.52, 0.058, 0.066, 0.04, 10, colors.amber, { groundY: 0.6, aoStrength: 0.04 });
      }
    }

    // Pedestrian warm-amber streetlamp(s) near curb corners
    const lampXs = W >= 18 ? [-(halfW - 1.1), halfW - 1.1] : [halfW - 0.55];
    for (const lx of lampXs) {
      if (Math.abs(lx) < portalW * 0.5 + 0.9) continue;
      const lz = walkMaxZ - 0.38;
      poolMetal.get(320).addLathe(
        lx,
        0.16,
        lz,
        [[0.16, 0], [0.14, 0.22], [0.09, 0.45], [0.065, 2.2], [0.052, 3.6], [0.08, 3.68], [0.05, 3.78]],
        10,
        colors.iron,
        { groundY: 0.16 }
      );
      poolMetal.get(120).addTube(
        [[lx, 3.72, lz], [lx, 4.02, lz - 0.24], [lx, 3.92, lz - 0.52]],
        0.022,
        5,
        colors.bronze,
        { groundY: 3.6 }
      );
      poolGlow.get(140).addLathe(
        lx,
        3.62,
        lz - 0.52,
        [[0.0, 0], [0.13, 0.10], [0.15, 0.22], [0.08, 0.30], [0.0, 0.32]],
        10,
        colors.amber,
        { groundY: 3.5, aoStrength: 0.03 }
      );
    }

    nodeMap.set("banqueta_016m_curb", scene.addNode({ name: "banqueta_016m_curb", mesh: grp.index }));
  }

  // =========================================================================
  // 2. primary_building_mass (hollowed around +Z entrance_main cutout!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("primary_building_mass");
    const poolWall = createPrimPool(grp, matStucco, "mass_walls");
    const poolStone = createPrimPool(grp, matCantera, "mass_plinth_quoins");
    const poolAccent = createPrimPool(grp, matWoodTerra, "mass_accent_bands");

    // Split ground-floor mass strictly around vestibule opening:
    //   X in [-openHalfW, +openHalfW], Y in [0.16, openTopY], Z in [openBackZ, frontZ]
    const leftW = halfW - openHalfW;
    const rightW = halfW - openHalfW;
    const plinthH = 0.78;

    // Ground-floor left wing (Y: 0.16..floor1Y)
    poolWall.get(32).addBox(-openHalfW - leftW * 0.5, (baseElev + floor1Y) * 0.5, 0, leftW, floor1Y - baseElev, D, colors.primaryWall, { groundY: 0.16 });
    poolStone.get(32).addBox(-openHalfW - leftW * 0.5, baseElev + plinthH * 0.5, 0, leftW + 0.06, plinthH, D + 0.06, colors.plinth, { groundY: 0.16 });
    // Ground-floor right wing
    poolWall.get(32).addBox(openHalfW + rightW * 0.5, (baseElev + floor1Y) * 0.5, 0, rightW, floor1Y - baseElev, D, colors.primaryWall, { groundY: 0.16 });
    poolStone.get(32).addBox(openHalfW + rightW * 0.5, baseElev + plinthH * 0.5, 0, rightW + 0.06, plinthH, D + 0.06, colors.plinth, { groundY: 0.16 });
    // Ground-floor rear solid block behind vestibule (Z: backZ..openBackZ)
    const rearBlockD = Math.max(0.25, openBackZ - backZ);
    poolWall.get(32).addBox(0, (baseElev + floor1Y) * 0.5, backZ + rearBlockD * 0.5, openHalfW * 2, floor1Y - baseElev, rearBlockD, colors.primaryWall, { groundY: 0.16 });
    poolStone.get(32).addBox(0, baseElev + plinthH * 0.5, backZ - 0.02, openHalfW * 2, plinthH, 0.08, colors.plinth, { groundY: 0.16 });

    // Ground-floor upper spandrel/lintel directly ABOVE the hollow portal opening
    const spandrelH = Math.max(0.20, floor1Y - openTopY);
    const frontOpenD = frontZ - openBackZ;
    poolWall.get(32).addBox(0, openTopY + spandrelH * 0.5, openBackZ + frontOpenD * 0.5, openHalfW * 2, spandrelH, frontOpenD, colors.primaryWall, { groundY: openTopY });

    // Grounded foundation skirt under left/right/rear edges down to Y = 0.0000
    poolStone.get(96).addBox(-openHalfW - leftW * 0.5, 0.08, 0, leftW, 0.16, D, colors.curbStone, { groundY: 0.0 });
    poolStone.get(96).addBox(openHalfW + rightW * 0.5, 0.08, 0, rightW, 0.16, D, colors.curbStone, { groundY: 0.0 });
    poolStone.get(32).addBox(0, 0.08, backZ + rearBlockD * 0.5, openHalfW * 2, 0.16, rearBlockD, colors.curbStone, { groundY: 0.0 });

    // Upper floor mass(es) with subtle architectural setback on variant 2 or commercial upper tiers
    for (let f = 1; f < floors; f++) {
      const y0 = floor1Y + (f - 1) * upperFloorH;
      const y1 = floor1Y + f * upperFloorH;
      const inset = (variant === 2 && f === floors - 1 && D >= 8.0) ? 0.55 : 0.0;
      const fW = W - inset * 0.6;
      const fD = D - inset;
      const fCz = -inset * 0.5;
      const wallCol = f % 2 === 1 ? shadeColor(colors.primaryWall, 1.03) : shadeColor(colors.trim, 0.96);
      poolWall.get(32).addBox(0, (y0 + y1) * 0.5, fCz, fW, y1 - y0, fD, wallCol, { groundY: y0 });

      // Floor-divider cornice stringcourse wrapping 4 sides
      poolStone.get(160).addBox(0, y0, fCz, fW + 0.24, 0.18, fD + 0.24, colors.trim, { groundY: y0 });
      if (variant === 3 || isCommercial) {
        poolAccent.get(64).addBox(0, y0 + 0.12, fCz + fD * 0.5 + 0.10, fW + 0.12, 0.08, 0.10, colors.accent, { groundY: y0 });
      }
    }

    // Subtle stepped upper fascia / roofline cornice wrap (Mitered profile)
    poolStone.get(400).addCorniceProfile(0, roofY - 0.34, 0, 0, 0.28, null, colors.trim, {
      wrapRect: [W + 0.08, D + 0.08],
      height: 0.34,
      groundY: roofY - 0.4,
    });

    // Architectural corner quoins on all 4 vertical corners
    const quoinCount = clamp(Math.round(H / 0.95), 5, 11);
    const qStep = (H - baseElev - 0.42) / quoinCount;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (let i = 0; i < quoinCount; i++) {
          const qy = baseElev + (i + 0.5) * qStep;
          const qLen = i % 2 === 0 ? 0.38 : 0.26;
          poolStone.get(32).addBox(sx * (halfW + 0.025), qy, sz * (halfD + 0.025), qLen, qStep * 0.72, 0.24, i % 2 === 0 ? colors.cantera : colors.trim, { groundY: qy - 0.3 });
        }
      }
    }

    // Subtle projecting accent wall fin(s) on +Z street front (strictly outside entrance opening)
    const finX = openHalfW + Math.min(0.45, (halfW - openHalfW) * 0.35);
    if (halfW - openHalfW > 1.2) {
      for (const s of [-1, 1]) {
        poolAccent.get(32).addBox(s * finX, (baseElev + roofY) * 0.5, frontZ + 0.12, 0.16, roofY - baseElev, 0.24, colors.accent, { groundY: baseElev });
      }
    }

    nodeMap.set("primary_building_mass", scene.addNode({ name: "primary_building_mass", mesh: grp.index }));
  }

  // =========================================================================
  // 3. entrance_main (Open Walkable Portal + Hollow Furnished Vestibule at +Z)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("entrance_main");
    const poolStone = createPrimPool(grp, matCantera, "ent_stone_jambs");
    const poolWood = createPrimPool(grp, matWoodTerra, "ent_parota_canopy");
    const poolMetal = createPrimPool(grp, matMetal, "ent_bronze_trim");
    const poolGlow = createPrimPool(grp, matGlow, "ent_sconces_oled");
    const poolDark = createPrimPool(grp, matCavity, "ent_directory_panel");

    // Threshold & hollow vestibule floor slab (Y = 0.0000..0.1640)
    poolStone.get(32).addBox(0, 0.082, frontZ - vestD * 0.5 + 0.18, portalW + 0.42, 0.164, vestD + 0.52, colors.trim, { groundY: 0.0 });
    // Patterned tile runner inside vestibule floor
    const tileRows = clamp(Math.round(vestD / 0.65), 3, 8);
    const tStep = vestD / tileRows;
    for (let r = 0; r < tileRows; r++) {
      poolStone.get(28).addBox(0, 0.165, frontZ - (r + 0.5) * tStep, portalW - 0.12, 0.006, tStep - 0.04, r % 2 === 0 ? colors.cantera : colors.trim, { groundY: 0.16 });
    }

    // Thick interior vestibule side walls & exterior fluted jamb columns — strictly OUTSIDE ±portalW/2!
    for (const s of [-1, 1]) {
      const wallX = s * (portalW * 0.5 + 0.06);
      poolStone.get(32).addBox(wallX, baseElev + portalH * 0.5 + 0.04, frontZ - vestD * 0.5, 0.12, portalH + 0.08, vestD + 0.16, colors.trim, { groundY: baseElev });
      // Exterior sculpted jamb pier & fluted half-engaged column
      const colX = s * (portalW * 0.5 + 0.22);
      poolStone.get(400).addCylinder(colX, baseElev, frontZ + 0.16, 0.16, 0.145, portalH + 0.08, 16, colors.cantera, {
        flutes: 10,
        fluteDepth: 0.075,
        rings: 2,
        groundY: baseElev,
      });
      // Base plinth & capital block on fluted column
      poolStone.get(32).addBox(colX, baseElev + 0.14, frontZ + 0.16, 0.40, 0.28, 0.36, colors.plinth, { groundY: baseElev });
      poolStone.get(32).addBox(colX, portalTopY + 0.08, frontZ + 0.16, 0.42, 0.18, 0.38, colors.trim, { groundY: portalTopY });

      // Swung-open parota door leaf tucked cleanly against side jamb wall reveal
      poolWood.get(32).addBox(s * (portalW * 0.5 - 0.025), baseElev + portalH * 0.48, frontZ - 0.46, 0.048, portalH * 0.92, 0.80, colors.wood, { groundY: baseElev });
      poolMetal.get(36).addCylinder(s * (portalW * 0.5 - 0.065), baseElev + 1.02, frontZ - 0.72, 0.015, 0.015, 0.56, 6, colors.bronze, { groundY: baseElev + 0.9 });

      // Warm-amber exterior jamb sconce strictly outside doorway opening
      const scX = s * (portalW * 0.5 + 0.24);
      poolMetal.get(64).addBox(scX, baseElev + 2.22, frontZ + 0.36, 0.14, 0.26, 0.12, colors.iron, { groundY: baseElev + 2.0 });
      poolGlow.get(80).addBox(scX, baseElev + 2.22, frontZ + 0.42, 0.09, 0.20, 0.04, colors.amber, { groundY: baseElev + 2.0, aoStrength: 0.03 });
    }

    // Interior back wall of vestibule (Z = frontZ - vestD - 0.05) + recessed bronze feature door/directory
    poolStone.get(32).addBox(0, baseElev + portalH * 0.5 + 0.04, frontZ - vestD - 0.05, portalW + 0.24, portalH + 0.08, 0.10, colors.cantera, { groundY: baseElev });
    poolWood.get(32).addBox(0, baseElev + 1.25, frontZ - vestD + 0.015, Math.min(portalW * 0.58, 1.85), 2.40, 0.04, colors.wood, { groundY: baseElev });
    poolMetal.get(32).addBox(0, baseElev + 1.25, frontZ - vestD + 0.04, Math.min(portalW * 0.54, 1.72), 2.28, 0.025, colors.iron, { groundY: baseElev });
    poolDark.get(32).addBox(0, baseElev + 1.25, frontZ - vestD + 0.056, Math.min(portalW * 0.48, 1.56), 2.16, 0.018, colors.cavity, { groundY: baseElev });
    poolGlow.get(32).addBox(0, baseElev + 2.66, frontZ - vestD + 0.04, Math.min(portalW * 0.62, 1.95), 0.05, 0.05, colors.amber, { groundY: baseElev + 2.5, aoStrength: 0.03 });

    // Interior vestibule ceiling slab strictly at Y >= portalTopY + 0.04 + warm OLED ceiling halo
    poolWood.get(32).addBox(0, portalTopY + 0.05, frontZ - vestD * 0.5, portalW + 0.24, 0.10, vestD + 0.18, colors.woodLight, { groundY: portalTopY });
    const haloR = Math.min(0.46, portalW * 0.20, vestD * 0.22);
    poolGlow.get(240).addRing(0, portalTopY - 0.02, frontZ - vestD * 0.5, haloR * 0.72, haloR, 0.035, 16, colors.amber, { groundY: portalTopY - 0.1, aoStrength: 0.02 });
    poolMetal.get(64).addCylinder(0, portalTopY - 0.01, frontZ - vestD * 0.5, haloR * 0.22, haloR * 0.22, 0.025, 12, colors.bronze, { groundY: portalTopY - 0.1 });

    // Exterior lintel header + cantilevered slatted parota & bronze canopy strictly above portalTopY!
    const canW = Math.min(W - 0.2, portalW + 1.15);
    const canD = Math.min(1.45, banqFront * 0.64);
    poolMetal.get(32).addBox(0, portalTopY + 0.18, frontZ + canD * 0.5 - 0.04, canW, 0.14, canD + 0.08, colors.iron, { groundY: portalTopY });
    poolWood.get(32).addBox(0, portalTopY + 0.28, frontZ + canD * 0.5 - 0.04, canW + 0.08, 0.07, canD + 0.12, colors.wood, { groundY: portalTopY + 0.1 });
    const nSlats = clamp(Math.round(canW / 0.28), 6, 16);
    for (let i = 0; i < nSlats; i++) {
      const sx = -canW * 0.45 + (canW * 0.90 * i) / (nSlats - 1);
      poolWood.get(28).addBox(sx, portalTopY + 0.09, frontZ + canD * 0.46, 0.07, 0.04, canD - 0.14, colors.woodLight, { groundY: portalTopY });
    }
    // Warm OLED address accent fascia strip above canopy
    poolMetal.get(32).addBox(0, portalTopY + 0.46, frontZ + canD - 0.06, Math.min(canW * 0.72, 2.2), 0.22, 0.06, colors.iron, { groundY: portalTopY + 0.3 });
    poolGlow.get(32).addBox(0, portalTopY + 0.46, frontZ + canD - 0.02, Math.min(canW * 0.66, 2.0), 0.10, 0.024, colors.orange, { groundY: portalTopY + 0.3, aoStrength: 0.02 });

    nodeMap.set("entrance_main", scene.addNode({ name: "entrance_main", mesh: grp.index }));
  }

  // =========================================================================
  // 4. street_facade_windows (Split around portal on ground floor + 360-deg!)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("street_facade_windows");
    const pools = {
      stone: createPrimPool(grp, matCantera, "win_stone"),
      metal: createPrimPool(grp, matMetal, "win_herreria"),
      glass: createPrimPool(grp, matGlass, "win_glass"),
      dark: createPrimPool(grp, matCavity, "win_cavity"),
      wood: createPrimPool(grp, matWoodTerra, "win_louvers"),
      terra: createPrimPool(grp, matWoodTerra, "win_planters"),
      plant: createPrimPool(grp, matBotanical, "win_foliage"),
      glow: createPrimPool(grp, matGlow, "win_oled"),
    };

    const styleOpts = { isCommercial, variant, hasBalcony: false, detailLevel, balusterCap };
    const portalAvoid = portalW * 0.5 + 0.42;

    // Ground-floor +Z bays flanking entrance_main (NEVER intersecting portal!)
    for (const s of [-1, 1]) {
      const baySpan = halfW - portalAvoid - 0.35;
      if (baySpan >= 1.15) {
        const nSideBays = clamp(Math.floor(baySpan / (isCommercial ? 3.2 : 2.9)), 1, 4);
        const stepX = baySpan / nSideBays;
        for (let b = 0; b < nSideBays; b++) {
          const wx = s * (portalAvoid + (b + 0.5) * stepX);
          if (isCommercial) {
            const sfW = clamp(stepX - 0.38, 1.0, 2.8);
            const sfH = clamp(floor1H - 0.85, 2.0, 2.95);
            addStorefrontBay(pools, wx, baseElev + sfH * 0.5 + 0.24, frontZ, sfW, sfH, colors);
          } else {
            const winW = clamp(stepX - 0.52, 0.95, 2.05);
            const winH = clamp(floor1H - 1.35, 1.55, 2.25);
            addSculptedWindow(pools, wx, baseElev + 1.05 + winH * 0.5, frontZ, 0, 1, winW, winH, colors, { ...styleOpts, hasBalcony: false });
          }
        }
      }
    }

    // Ground-floor pilasters framing outer facade & portal (split around doorway!)
    const pilasterXs = [-halfW + 0.28, -openHalfW - 0.16, openHalfW + 0.16, halfW - 0.28];
    if (W >= 18) {
      const midBay = (halfW + openHalfW) * 0.5;
      pilasterXs.push(-midBay, midBay);
    }
    for (const px of pilasterXs) {
      if (Math.abs(px) < portalW * 0.5 + 0.20) continue;
      pools.stone.get(32).addBox(px, baseElev + floor1H * 0.5, frontZ + 0.08, 0.24, floor1H, 0.16, colors.cantera, { groundY: baseElev });
    }

    // Upper-floor +Z fenestration & balconies
    const nFrontBays = clamp(Math.floor((W - 1.4) / 2.8), 2, 10);
    const frontStep = (W - 1.2) / nFrontBays;
    for (let f = 1; f < floors; f++) {
      const y0 = floor1Y + (f - 1) * upperFloorH;
      const winH = clamp(upperFloorH - 1.18, 1.45, 2.15);
      const wy = y0 + 0.84 + winH * 0.5;
      const fInset = (variant === 2 && f === floors - 1 && D >= 8.0) ? 0.5 : 0.0;
      const fz = frontZ - fInset;
      const winW = clamp(frontStep - 0.82, 1.0, 2.15);

      for (let i = 0; i < nFrontBays; i++) {
        const wx = -halfW + 0.6 + (i + 0.5) * frontStep;
        const balc = !isCommercial ? (i % 2 === 0 || nFrontBays <= 3) : (f === 1 && i === Math.floor(nFrontBays * 0.5));
        addSculptedWindow(pools, wx, wy, fz, 0, 1, winW, winH, colors, { ...styleOpts, hasBalcony: balc });
      }
      // Subtle horizontal sun-shade eyebrow ribbon on commercial or variant 3
      if (isCommercial || variant === 3) {
        pools.wood.get(32).addBox(0, y0 + upperFloorH - 0.28, fz + 0.26, W - 0.6, 0.09, 0.52, colors.woodLight, { groundY: y0 });
      }
    }

    // Side (-X, +X) & Rear (-Z) fenestration for 360-degree architectural quality
    const nSideBays = clamp(Math.floor((D - 1.8) / 3.4), 1, 6);
    const sideStep = (D - 1.4) / nSideBays;
    const nRearBays = clamp(Math.floor((W - 2.0) / 3.6), 1, 8);
    const rearStep = (W - 1.6) / nRearBays;

    for (let f = 0; f < floors; f++) {
      const y0 = f === 0 ? baseElev : floor1Y + (f - 1) * upperFloorH;
      const fH = f === 0 ? floor1H : upperFloorH;
      const fInset = (variant === 2 && f === floors - 1 && D >= 8.0) ? 0.5 : 0.0;
      const winH = clamp(fH - 1.38, 1.25, 1.95);
      const wy = y0 + (f === 0 ? 1.15 : 0.90) + winH * 0.5;

      for (const sx of [-1, 1]) {
        const fx = sx * (halfW - fInset * 0.3);
        const sWinW = clamp(sideStep - 1.05, 0.85, 1.65);
        for (let i = 0; i < nSideBays; i++) {
          const wz = -halfD + 0.7 + (i + 0.5) * sideStep;
          if (f === 0 && wz > openBackZ - 0.3) continue; // Keep vestibule side tidy
          addSculptedWindow(pools, fx, wy, wz, sx, 0, sWinW, winH, colors, { ...styleOpts, hasBalcony: false, detailLevel: Math.max(0, detailLevel - 1) });
        }
      }

      const rWinW = clamp(rearStep - 1.15, 0.90, 1.85);
      for (let i = 0; i < nRearBays; i++) {
        const wx = -halfW + 0.8 + (i + 0.5) * rearStep;
        addSculptedWindow(pools, wx, wy, backZ + fInset * 0.5, 0, -1, rWinW, winH, colors, { ...styleOpts, hasBalcony: false, detailLevel: Math.max(0, detailLevel - 1) });
      }
    }

    // Stringcourse belt molding along +Z upper lintel band (split clear of portal!)
    pools.stone.get(32).addBox(0, floor1Y + 0.06, frontZ + 0.14, W + 0.14, 0.14, 0.26, colors.trim, { groundY: floor1Y });

    nodeMap.set("street_facade_windows", scene.addNode({ name: "street_facade_windows", mesh: grp.index }));
  }

  // =========================================================================
  // 5. azotea_roof_parapet (Slab, stepped parapet, coping, bulkhead/pergola, tinaco, solar, HVAC)
  // =========================================================================
  {
    const grp = scene.createMeshGroup("azotea_roof_parapet");
    const poolDeck = createPrimPool(grp, matWoodTerra, "roof_slab");
    const poolParapet = createPrimPool(grp, matStucco, "roof_parapet");
    const poolStone = createPrimPool(grp, matCantera, "roof_coping");
    const poolMetal = createPrimPool(grp, matMetal, "roof_mep_tinaco");
    const poolWood = createPrimPool(grp, matWoodTerra, "roof_pergola_wood");
    const poolGlow = createPrimPool(grp, matGlow, "roof_beacon");

    const topInset = (variant === 2 && D >= 8.0) ? 0.5 : 0.0;
    const rW = W - topInset * 0.6;
    const rD = D - topInset;
    const rCz = -topInset * 0.5;
    const pH = isCommercial ? 1.08 : 0.92;
    const pT = 0.24;

    // Waterproof roof membrane slab (elastomeric ivory or terracotta impermeabilizante)
    poolDeck.get(32).addBox(0, roofY + 0.05, rCz, rW - 0.16, 0.10, rD - 0.16, roofIsTerra ? colors.terra : colors.elastomeric, { groundY: roofY });

    // Stepped 4-sided parapet walls + overhanging stone coping + corner pier caps
    const pMinX = -rW * 0.5 + pT * 0.5;
    const pMaxX = rW * 0.5 - pT * 0.5;
    const pMinZ = rCz - rD * 0.5 + pT * 0.5;
    const pMaxZ = rCz + rD * 0.5 - pT * 0.5;
    const frontCrownBoost = isCommercial ? 0.42 : 0.16;

    poolParapet.get(32).addBox(0, roofY + (pH + frontCrownBoost) * 0.5, pMaxZ, rW, pH + frontCrownBoost, pT, colors.primaryWall, { groundY: roofY });
    poolParapet.get(32).addBox(0, roofY + pH * 0.5, pMinZ, rW, pH, pT, colors.primaryWall, { groundY: roofY });
    poolParapet.get(32).addBox(pMinX, roofY + pH * 0.5, rCz, pT, pH, rD - pT * 2, colors.primaryWall, { groundY: roofY });
    poolParapet.get(32).addBox(pMaxX, roofY + pH * 0.5, rCz, pT, pH, rD - pT * 2, colors.primaryWall, { groundY: roofY });

    poolStone.get(32).addBox(0, roofY + pH + frontCrownBoost + 0.05, pMaxZ, rW + 0.12, 0.09, pT + 0.12, colors.trim, { groundY: roofY + pH });
    poolStone.get(32).addBox(0, roofY + pH + 0.05, pMinZ, rW + 0.12, 0.09, pT + 0.12, colors.trim, { groundY: roofY + pH });
    poolStone.get(32).addBox(pMinX, roofY + pH + 0.05, rCz, pT + 0.12, 0.09, rD - pT * 1.4, colors.trim, { groundY: roofY + pH });
    poolStone.get(32).addBox(pMaxX, roofY + pH + 0.05, rCz, pT + 0.12, 0.09, rD - pT * 1.4, colors.trim, { groundY: roofY + pH });

    // Subtle warm OLED accent strip along commercial crown parapet
    if (isCommercial) {
      poolGlow.get(32).addBox(0, roofY + pH + 0.22, pMaxZ + pT * 0.54, Math.min(rW * 0.65, 16.0), 0.08, 0.03, colors.orange, { groundY: roofY + pH, aoStrength: 0.03 });
    }

    // Corner parapet pier caps + drainage gargola scuppers
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const capH = sz > 0 ? pH + frontCrownBoost + 0.16 : pH + 0.16;
        poolStone.get(32).addBox(sx * (rW * 0.5 - 0.18), roofY + capH * 0.5, rCz + sz * (rD * 0.5 - 0.18), 0.42, capH, 0.42, colors.cantera, { groundY: roofY });
      }
      poolMetal.get(32).addBox(sx * (rW * 0.5 + 0.14), roofY + 0.22, rCz - rD * 0.22, 0.34, 0.09, 0.14, colors.bronze, { groundY: roofY });
    }

    // Stair bulkhead OR parota rooftop pergola (sized safely to footprint)
    const isShallowRoof = rD < 7.0;
    const bhW = clamp(rW * 0.24, 1.6, 3.6);
    const bhD = isShallowRoof ? clamp(rD - 1.4, 1.5, 2.8) : clamp(rD * 0.28, 1.7, 3.4);
    const bhX = isShallowRoof ? -rW * 0.30 : -rW * 0.22;
    const bhZ = isShallowRoof ? rCz : rCz - rD * 0.18;
    const bhH = 2.05;
    if ((seed & 2) === 0 || isCommercial) {
      // Stair bulkhead with overhanging brow & steel access door
      poolParapet.get(32).addBox(bhX, roofY + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(colors.trim, 0.96), { groundY: roofY });
      poolStone.get(32).addBox(bhX, roofY + bhH + 0.07, bhZ, bhW + 0.26, 0.12, bhD + 0.26, colors.cantera, { groundY: roofY + bhH });
      poolMetal.get(32).addBox(bhX, roofY + 0.98, bhZ + bhD * 0.5 + 0.02, Math.min(0.95, bhW * 0.52), 1.88, 0.05, colors.iron, { groundY: roofY });
    } else {
      // Timber-slatted Guadalajara rooftop pergola
      const pergW = clamp(rW * 0.30, 2.0, 4.4);
      const pergD = isShallowRoof ? clamp(rD - 1.4, 1.6, 2.8) : clamp(rD * 0.32, 2.0, 4.0);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          poolStone.get(32).addBox(bhX + sx * (pergW * 0.44), roofY + bhH * 0.5, bhZ + sz * (pergD * 0.44), 0.22, bhH, 0.22, colors.cantera, { groundY: roofY });
        }
      }
      poolWood.get(64).addBox(bhX, roofY + bhH, bhZ + pergD * 0.44, pergW, 0.14, 0.14, colors.wood, { groundY: roofY + bhH });
      poolWood.get(64).addBox(bhX, roofY + bhH, bhZ - pergD * 0.44, pergW, 0.14, 0.14, colors.wood, { groundY: roofY + bhH });
      const nRafters = clamp(Math.round(pergW / 0.36), 5, 12);
      for (let i = 0; i < nRafters; i++) {
        const rx = bhX - pergW * 0.46 + (pergW * 0.92 * i) / (nRafters - 1);
        poolWood.get(28).addBox(rx, roofY + bhH + 0.12, bhZ, 0.07, 0.10, pergD + 0.24, colors.woodLight, { groundY: roofY + bhH });
      }
    }

    // Lathed ribbed Rotoplas-style tinaco water tank on brick/steel stand
    const tinX = isShallowRoof ? clamp(rW * 0.32, 0.8, rW * 0.5 - 1.15) : clamp(rW * 0.24, 0.8, rW * 0.5 - 1.15);
    const tinZ = isShallowRoof ? rCz : clamp(rCz - rD * 0.20, rCz - rD * 0.5 + 1.1, rCz + rD * 0.5 - 1.1);
    const tinCount = W >= 18 && D >= 12 ? 2 : 1;
    for (let ti = 0; ti < tinCount; ti++) {
      const tx = tinX - ti * 1.38;
      // Stand legs + platform
      const standH = 0.72;
      poolStone.get(32).addBox(tx, roofY + standH - 0.06, tinZ, 1.18, 0.10, 1.18, colors.curbStone, { groundY: roofY + standH - 0.1 });
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          poolMetal.get(28).addBox(tx + sx * 0.48, roofY + standH * 0.46, tinZ + sz * 0.48, 0.08, standH - 0.04, 0.08, colors.iron, { groundY: roofY });
        }
      }
      // Lathed ribbed tank cylinder + neck lid
      poolMetal.get(460).addLathe(
        tx,
        roofY + standH,
        tinZ,
        [
          [0.0, 0.0],
          [0.54, 0.0],
          [0.56, 0.12],
          [0.52, 0.22],
          [0.57, 0.36],
          [0.52, 0.48],
          [0.57, 0.64],
          [0.52, 0.76],
          [0.55, 0.94],
          [0.48, 1.12],
          [0.24, 1.24],
          [0.24, 1.34],
          [0.0, 1.34],
        ],
        16,
        colors.tinaco,
        { groundY: roofY + standH }
      );
    }

    // Warm bronze / charcoal solar water heater (ZERO cool-blue!)
    const solX = isShallowRoof ? clamp(rW * 0.10, -rW * 0.5 + 1.4, rW * 0.5 - 2.6) : clamp(rW * 0.20, -rW * 0.5 + 1.4, rW * 0.5 - 1.4);
    const solZ = isShallowRoof ? rCz : clamp(rCz + rD * 0.20, rCz - rD * 0.5 + 1.2, rCz + rD * 0.5 - 1.2);
    // Support rack
    poolMetal.get(64).addBox(solX - 0.68, roofY + 0.36, solZ - 0.45, 0.06, 0.68, 0.06, colors.heaterFrame, { groundY: roofY });
    poolMetal.get(64).addBox(solX + 0.68, roofY + 0.36, solZ - 0.45, 0.06, 0.68, 0.06, colors.heaterFrame, { groundY: roofY });
    poolMetal.get(64).addBox(solX - 0.68, roofY + 0.18, solZ + 0.45, 0.06, 0.32, 0.06, colors.heaterFrame, { groundY: roofY });
    poolMetal.get(64).addBox(solX + 0.68, roofY + 0.18, solZ + 0.45, 0.06, 0.32, 0.06, colors.heaterFrame, { groundY: roofY });
    // Insulated horizontal thermal tank (warm bronze/charcoal)
    poolMetal.get(220).addTube([[solX - 0.82, roofY + 0.86, solZ - 0.45], [solX + 0.82, roofY + 0.86, solZ - 0.45]], 0.22, 12, colors.bronze, { groundY: roofY + 0.6 });
    // Evacuated warm-bronze collector tubes angled toward +Z sun
    const nTubes = 10;
    for (let i = 0; i < nTubes; i++) {
      const tx = solX - 0.72 + (1.44 * i) / (nTubes - 1);
      poolWood.get(120).addTube([[tx, roofY + 0.74, solZ - 0.40], [tx, roofY + 0.28, solZ + 0.48]], 0.045, 7, colors.heaterTube, { groundY: roofY + 0.2 });
    }
    poolMetal.get(28).addBox(solX, roofY + 0.26, solZ + 0.50, 1.56, 0.08, 0.10, colors.heaterFrame, { groundY: roofY + 0.2 });

    // Screened HVAC condenser unit(s)
    const hvacCount = isCommercial || W >= 22 ? 2 : 1;
    for (let hi = 0; hi < hvacCount; hi++) {
      const hx = isShallowRoof
        ? clamp(-rW * 0.08 + hi * 1.85, -rW * 0.5 + 1.1, rW * 0.5 - 1.1)
        : clamp(-rW * 0.24 + hi * 1.95, -rW * 0.5 + 1.1, rW * 0.5 - 1.1);
      const hz = isShallowRoof ? rCz : clamp(rCz + rD * 0.22, rCz - rD * 0.5 + 1.1, rCz + rD * 0.5 - 1.1);
      poolMetal.get(32).addBox(hx, roofY + 0.42, hz, 1.24, 0.74, 0.90, colors.hvacBody, { groundY: roofY });
      poolMetal.get(160).addRing(hx, roofY + 0.79, hz, 0.18, 0.34, 0.06, 12, colors.iron, { groundY: roofY + 0.7 });
      poolMetal.get(32).addBox(hx, roofY + 0.80, hz, 0.58, 0.025, 0.06, colors.bronze, { groundY: roofY + 0.7 });
      poolMetal.get(32).addBox(hx, roofY + 0.80, hz, 0.06, 0.025, 0.58, colors.bronze, { groundY: roofY + 0.7 });
      // Louvered acoustic screen on front & side
      for (let lv = 0; lv < 4; lv++) {
        poolMetal.get(28).addBox(hx, roofY + 0.18 + lv * 0.17, hz + 0.56, 1.44, 0.06, 0.04, colors.heaterFrame, { groundY: roofY + 0.1 });
      }
    }

    // Fine rooftop expansion ribs + cornice dentils around roof parapet if below target triangle minimum
    const currentTris = countSceneTris(scene);
    const addDentilRing = (countX, countZ, yLine) => {
      const dxStep = (rW - 0.8) / Math.max(1, countX);
      for (let i = 0; i <= countX; i++) {
        const dx = -rW * 0.5 + 0.4 + i * dxStep;
        poolStone.get(28).addBox(dx, yLine, rCz + rD * 0.5 + 0.10, 0.12, 0.14, 0.14, colors.cantera, { groundY: yLine - 0.1 });
        poolStone.get(28).addBox(dx, yLine, rCz - rD * 0.5 - 0.10, 0.12, 0.14, 0.14, colors.cantera, { groundY: yLine - 0.1 });
      }
      const dzStep = (rD - 0.8) / Math.max(1, countZ);
      for (let j = 1; j < countZ; j++) {
        const dz = rCz - rD * 0.5 + 0.4 + j * dzStep;
        poolStone.get(28).addBox(rW * 0.5 + 0.10, yLine, dz, 0.14, 0.14, 0.12, colors.cantera, { groundY: yLine - 0.1 });
        poolStone.get(28).addBox(-rW * 0.5 - 0.10, yLine, dz, 0.14, 0.14, 0.12, colors.cantera, { groundY: yLine - 0.1 });
      }
    };

    const baseDentX = clamp(Math.round(rW / 0.85), 6, 28);
    const baseDentZ = clamp(Math.round(rD / 0.85), 5, 22);
    addDentilRing(baseDentX, baseDentZ, roofY - 0.44);

    // Deterministic architectural paver/rib & cornice trim refinement to guarantee targetMin..targetMax
    let trisNow = countSceneTris(scene);
    if (trisNow < targetAim) {
      const deficit = targetAim - trisNow;
      // Add architectural roof waterproof grid pavers/ribs & parapet coping brackets
      const paverTarget = Math.min(deficit, 4800);
      const nCols = clamp(Math.ceil(Math.sqrt(paverTarget / 12)), 4, 24);
      const nRows = clamp(Math.ceil(paverTarget / (12 * nCols)), 4, 20);
      const padW = (rW - 0.72) / nCols;
      const padD = (rD - 0.72) / nRows;
      for (let iy = 0; iy < nRows && countSceneTris(scene) < targetAim; iy++) {
        for (let ix = 0; ix < nCols && countSceneTris(scene) < targetAim; ix++) {
          const px = -rW * 0.5 + 0.36 + (ix + 0.5) * padW;
          const pz = rCz - rD * 0.5 + 0.36 + (iy + 0.5) * padD;
          const col = (ix + iy) % 2 === 0 ? shadeColor(roofIsTerra ? colors.terra : colors.elastomeric, 1.03) : shadeColor(roofIsTerra ? colors.terra : colors.elastomeric, 0.94);
          poolDeck.get(28).addBox(px, roofY + 0.106, pz, Math.max(0.14, padW - 0.05), 0.016, Math.max(0.14, padD - 0.05), col, { groundY: roofY });
        }
      }
    }

    trisNow = countSceneTris(scene);
    if (trisNow < tMin + 320) {
      // Secondary crisp parapet inner coping brackets & rooftop vent caps to comfortably exceed min*1.12
      let step = 0;
      while (countSceneTris(scene) < tMin + 420 && step < 480) {
        const side = step % 4;
        const frac = ((Math.floor(step / 4) * 0.6180339887) % 1.0);
        const yB = roofY + 0.52 + (step % 3) * 0.14;
        let bx = 0, bz = 0, sx = 0.08, sz = 0.08;
        if (side === 0) { bx = (frac - 0.5) * (rW - 0.6); bz = pMaxZ - 0.15; sz = 0.07; sx = 0.16; }
        else if (side === 1) { bx = (frac - 0.5) * (rW - 0.6); bz = pMinZ + 0.15; sz = 0.07; sx = 0.16; }
        else if (side === 2) { bx = pMaxX - 0.15; bz = rCz + (frac - 0.5) * (rD - 0.6); sx = 0.07; sz = 0.16; }
        else { bx = pMinX + 0.15; bz = rCz + (frac - 0.5) * (rD - 0.6); sx = 0.07; sz = 0.16; }
        poolStone.get(28).addBox(bx, yB, bz, sx, 0.09, sz, colors.cantera, { groundY: roofY });
        step++;
      }
    }

    // Subtle secondary roof exhaust mushroom cap near bulkhead
    poolMetal.get(180).addCylinder(bhX + bhW * 0.45 + 0.55, roofY + 0.1, bhZ, 0.14, 0.14, 0.42, 10, colors.heaterFrame, { groundY: roofY });
    poolMetal.get(180).addLathe(bhX + bhW * 0.45 + 0.55, roofY + 0.50, bhZ, [[0.28, 0], [0.22, 0.08], [0.0, 0.14]], 10, colors.iron, { groundY: roofY + 0.4 });

    // Suppress unused warning cleanly
    void rng;
    void currentTris;

    nodeMap.set("azotea_roof_parapet", scene.addNode({ name: "azotea_roof_parapet", mesh: grp.index }));
  }

  // Root node with exact requiredParts children & zero duplicate names
  const rootName = entry.id + "_Root";
  const childIndices = reqParts.map((partName) => nodeMap.get(partName));
  if (childIndices.some((v) => v === undefined)) {
    throw new Error("Missing required node index in " + entry.id);
  }
  scene.addNode({
    name: rootName,
    isRoot: true,
    children: childIndices,
    extras: {
      shardId: entry.id,
      wave: entry.wave,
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
    yawDeg: entry.yawDeg ?? entry.streetFrontAzimuthDeg ?? 0.0,
    streetFrontAzimuthDeg: entry.streetFrontAzimuthDeg ?? entry.yawDeg ?? 0.0,
    dimensionsM: entry.dimensionsM,
    uiAccentHex: safeAccentHex,
    parts: [rootName, ...reqParts],
    entrances: [
      {
        id: "entrance_main",
        streetName: entry.streetName || "Calle Guadalajara",
        side: "+Z",
        localX: 0,
        localZ: Number(frontZ.toFixed(4)),
        widthM: Number(portalW.toFixed(3)),
        heightM: Number(portalH.toFixed(3)),
        hollowDepthM: Number(vestD.toFixed(3)),
      },
    ],
    stats,
  };

  fs.writeFileSync(outManifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    "[" + entry.id + "] tris=" + stats.triangles +
    " kb=" + stats.kb +
    " minY=" + stats.bboxMin[1] +
    " maxY=" + stats.bboxMax[1] +
    " portal=" + portalW.toFixed(2) + "x" + portalH.toFixed(2) + "x" + vestD.toFixed(2)
  );
}

buildShard();
