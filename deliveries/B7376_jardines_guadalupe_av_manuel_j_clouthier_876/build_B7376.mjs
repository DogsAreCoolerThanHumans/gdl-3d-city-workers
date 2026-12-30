#!/usr/bin/env node
/**
 * Procedural Guadalajara Block Builder: B7376
 * Bloque Jardines Guadalupe Av. Manuel J. Clouthier #876 (Wave 26)
 * License: MIT | Author: agyr
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {
  "id": "B7376",
  "wave": 26,
  "category": "block",
  "title": "Bloque Jardines Guadalupe Av. Manuel J. Clouthier #876",
  "lat": 20.669296,
  "lon": -103.435786,
  "catedralOffsetM": [
    -9178.7,
    0,
    821.9
  ],
  "yawDeg": 158.4,
  "streetFrontAzimuthDeg": 158.4,
  "dimensionsM": {
    "widthX": 11.3,
    "heightY": 7.3,
    "depthZ": 11
  },
  "uiAccentHex": "#FF6B00",
  "paletteHexes": [
    "#E6D9C7",
    "#D8914E",
    "#5A4E42",
    "#C06D3E",
    "#F0E6D8"
  ],
  "requiredParts": [
    "banqueta_018m_curb",
    "primary_building_mass",
    "street_facade_windows",
    "entrance_main",
    "azotea_roof_parapet"
  ],
  "deliveryDir": "deliveries/B7376_jardines_guadalupe_av_manuel_j_clouthier_876",
  "glbFile": "B7376_jardines_guadalupe_av_manuel_j_clouthier_876.glb"
};

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function safeHex(hex, fallback = "#C87A3B") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const lum = Math.round(0.30 * r + 0.59 * g + 0.11 * b);
    r = Math.min(255, Math.max(58, Math.round(lum * 1.12)));
    g = Math.min(255, Math.max(44, Math.round(lum * 0.84)));
    b = Math.min(255, Math.max(30, Math.round(lum * 0.56)));
  }
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function lin(hex, f = 1.0) {
  return shadeColor(hexToLinear(safeHex(hex)), f);
}

function pickArchetype(title, rng) {
  const lower = title.toLowerCase();
  if (lower.includes("vallarta") && !lower.includes("bach") && !lower.includes("sanzio")) {
    return rng() < 0.65 ? "corredor_comercial" : "modernista";
  }
  if (lower.includes("lazaro cardenas") || lower.includes("clouthier")) {
    return rng() < 0.7 ? "corredor_comercial" : "residencial_contemporaneo";
  }
  if (lower.includes("sanzio")) {
    return rng() < 0.6 ? "residencial_contemporaneo" : "modernista";
  }
  if (lower.includes("patria")) {
    return rng() < 0.5 ? "neoclasico_tapatio" : "modernista";
  }
  if (lower.includes("bach")) {
    return rng() < 0.5 ? "modernista" : "neoclasico_tapatio";
  }
  const list = ["modernista", "neoclasico_tapatio", "corredor_comercial", "residencial_contemporaneo"];
  return list[Math.floor(rng() * list.length)];
}

function addBeveledCurbSegment(mb, x0, x1, zBack, zFront, yBot, yTop, color, opts = {}) {
  const bev = Math.min(0.04, (yTop - yBot) * 0.25, (zFront - zBack) * 0.35);
  const p00 = [x0, yBot, zFront];
  const p10 = [x1, yBot, zFront];
  const p11 = [x1, yTop - bev, zFront];
  const p01 = [x0, yTop - bev, zFront];
  const p12 = [x1, yTop, zFront - bev];
  const p02 = [x0, yTop, zFront - bev];
  const p13 = [x1, yTop, zBack];
  const p03 = [x0, yTop, zBack];
  const p0B = [x0, yBot, zBack];
  const p1B = [x1, yBot, zBack];

  // Front vertical curb face, chamfer bevel, top, back, bottom, and side caps
  mb.addFlatQuad(p00, p10, p11, p01, shadeColor(color, 0.90), opts);
  mb.addFlatQuad(p01, p11, p12, p02, shadeColor(color, 1.04), opts);
  mb.addFlatQuad(p02, p12, p13, p03, color, opts);
  mb.addFlatQuad(p1B, p0B, p03, p13, shadeColor(color, 0.85), opts);
  mb.addFlatQuad(p0B, p1B, p10, p00, shadeColor(color, 0.72), opts);
  // End caps
  mb.addFlatQuad(p10, p1B, p13, p12, shadeColor(color, 0.88), opts);
  mb.addFlatQuad(p10, p12, p11, p11, shadeColor(color, 0.88), opts);
  mb.addFlatQuad(p0B, p00, p01, p02, shadeColor(color, 0.88), opts);
  mb.addFlatQuad(p0B, p02, p03, p03, shadeColor(color, 0.88), opts);
}

function addOrnamentalShrub(woodMb, leafMb, cx, y0, cz, scale, rng, trunkC, leafC) {
  const h = 0.72 * scale;
  woodMb.addCylinder(cx, y0, cz, 0.045 * scale, 0.028 * scale, h * 0.65, 5, trunkC, { rings: 1 });
  const lobes = 3;
  for (let i = 0; i < lobes; i++) {
    const a = (Math.PI * 2 * i) / lobes + rng() * 0.5;
    const rad = 0.15 * scale;
    const lr = (0.19 + rng() * 0.04) * scale;
    leafMb.addSphere(
      cx + Math.cos(a) * rad,
      y0 + h * 0.72 + rng() * 0.10 * scale,
      cz + Math.sin(a) * rad,
      lr,
      lr * 0.78,
      lr,
      4,
      6,
      shadeColor(leafC, 0.88 + rng() * 0.24)
    );
  }
  leafMb.addSphere(cx, y0 + h * 1.02, cz, 0.22 * scale, 0.19 * scale, 0.22 * scale, 4, 6, shadeColor(leafC, 1.08));
}

function addStreetTree(woodMb, leafMb, cx, y0, cz, maxH, maxR, rng, trunkC, leafC) {
  const trunkH = maxH * 0.56;
  const rBot = clamp(maxH * 0.036, 0.09, 0.15);
  const rTop = rBot * 0.58;
  woodMb.addCylinder(cx, y0, cz, rBot, rTop, trunkH, 6, trunkC, { rings: 1 });
  const boughs = 3;
  for (let i = 0; i < boughs; i++) {
    const a = (Math.PI * 2 * i) / boughs + rng() * 0.45;
    const reach = maxR * (0.48 + rng() * 0.18);
    const by0 = y0 + trunkH * 0.80;
    const bmx = cx + Math.cos(a) * reach * 0.55;
    const bmz = cz + Math.sin(a) * reach * 0.55;
    const bmy = y0 + trunkH + maxH * 0.14;
    const bex = cx + Math.cos(a) * reach;
    const bez = cz + Math.sin(a) * reach;
    const bey = y0 + trunkH + maxH * (0.20 + rng() * 0.08);
    woodMb.addTube([[cx, by0, cz], [bmx, bmy, bmz], [bex, bey, bez]], rTop * 0.48, 4, shadeColor(trunkC, 0.94));
    const lr = clamp(maxR * (0.44 + rng() * 0.10), 0.30, 0.65);
    leafMb.addSphere(bex, bey + lr * 0.22, bez, lr, lr * 0.72, lr * 0.96, 4, 6, shadeColor(leafC, 0.86 + rng() * 0.24));
  }
  const cr = clamp(maxR * 0.55, 0.36, 0.78);
  leafMb.addSphere(cx, y0 + maxH - cr * 0.68, cz, cr * 1.05, cr * 0.68, cr * 0.98, 4, 7, shadeColor(leafC, 1.06));
}

function addPottedAgave(potMb, leafMb, cx, y0, cz, scale, potC, leafC) {
  potMb.addLathe(
    cx,
    y0,
    cz,
    [
      [0.01, 0],
      [0.18 * scale, 0],
      [0.26 * scale, 0.28 * scale],
      [0.29 * scale, 0.40 * scale],
      [0.21 * scale, 0.40 * scale],
      [0.01, 0.34 * scale],
    ],
    8,
    potC
  );
  const blades = 6;
  for (let i = 0; i < blades; i++) {
    const a = (Math.PI * 2 * i) / blades + 0.15;
    const tilt = i % 2 === 0 ? 0.58 : 0.34;
    const len = (i % 2 === 0 ? 0.44 : 0.52) * scale;
    const r = 0.034 * scale;
    const bx = cx + Math.cos(a) * 0.05 * scale;
    const bz = cz + Math.sin(a) * 0.05 * scale;
    const tx = cx + Math.cos(a) * len * Math.sin(tilt);
    const tz = cz + Math.sin(a) * len * Math.sin(tilt);
    const ty = y0 + 0.34 * scale + len * Math.cos(tilt);
    leafMb.addTube([[bx, y0 + 0.32 * scale, bz], [tx, ty, tz]], r, 4, shadeColor(leafC, i % 2 === 0 ? 0.94 : 1.06));
  }
}

function addLantern(ironMb, glowMb, x, y, z, outDirZ, ironC, glowC, scale = 1.0) {
  const s = scale;
  const wallZ = z;
  const lampZ = z + outDirZ * 0.24 * s;
  ironMb.addBox(x, y, wallZ + outDirZ * 0.03 * s, 0.13 * s, 0.22 * s, 0.04 * s, ironC);
  ironMb.addBox(x, y + 0.04 * s, wallZ + outDirZ * 0.14 * s, 0.032 * s, 0.032 * s, 0.20 * s, ironC);
  ironMb.addCylinder(x, y - 0.19 * s, lampZ, 0.055 * s, 0.095 * s, 0.05 * s, 5, ironC);
  glowMb.addCylinder(x, y - 0.14 * s, lampZ, 0.068 * s, 0.078 * s, 0.14 * s, 5, glowC);
  ironMb.addCylinder(x, y, lampZ, 0.12 * s, 0.028 * s, 0.09 * s, 5, ironC);
}

function countSceneTris(scene) {
  let total = 0;
  for (const grp of scene.meshGroups) {
    for (const mb of grp.primitives) {
      total += mb.triangleCount;
    }
  }
  return total;
}

export function build() {
  const seed = fnv1a(`${SHARD.id}|${SHARD.title}|${SHARD.paletteHexes.join(",")}`);
  const rng = mulberry32(seed);
  const archetype = pickArchetype(SHARD.title, rng);

  const W = SHARD.dimensionsM.widthX;
  const H = SHARD.dimensionsM.heightY;
  const D = SHARD.dimensionsM.depthZ;

  // Story derivation exact to Guadalajara brief
  const stories = clamp(Math.round((H - 0.8) / 3.25), 2, 6);
  const parapetH = stories === 2 ? 0.65 : stories === 3 ? 0.85 : stories === 4 ? 0.90 : stories === 5 ? 0.95 : 1.00;
  const sidewalkD = clamp(D * 0.145, 1.55, 2.20);
  const curbZ = D * 0.5;
  const frontZ = curbZ - sidewalkD;
  const backZ = -D * 0.5 + 0.20;
  const bD = frontZ - backZ;
  const bW = W - 0.28;
  const centerZ = (backZ + frontZ) * 0.5;

  const baseY = 0.18;
  const azoteaY = H - parapetH;
  const groundH = stories === 2 ? 3.50 : stories === 3 ? 3.65 : stories === 4 ? 3.72 : stories === 5 ? 3.82 : 3.92;
  const storyY1 = baseY + groundH;
  const upperH = (azoteaY - storyY1) / (stories - 1);

  // Guaranteed open walkable entrance_main (>= 2.4m wide, >= 3.2m tall)
  const entW = Number(clamp(bW * 0.30, 2.55, 3.60).toFixed(3));
  const entH = Number(clamp(groundH - 0.24, 3.26, 3.44).toFixed(3));
  const lobbyD = clamp(bD * 0.34, 2.8, 4.4);
  const lobbyBackZ = frontZ - lobbyD;

  const pal = SHARD.paletteHexes;
  const colStucco = lin(pal[0], 0.96 + rng() * 0.08);
  const colCantera = lin(pal[1], 0.94 + rng() * 0.10);
  const colIron = lin(pal[2], 0.92 + rng() * 0.12);
  const colTerra = lin(pal[3], 0.94 + rng() * 0.10);
  const colCream = lin(pal[4], 0.97 + rng() * 0.06);
  const colConcrete = lin("#C4B9AA", 0.94 + rng() * 0.08);
  const colTactile = lin("#CA943C", 1.0);
  const colGlass = lin("#3D3228", 1.0);
  const colWood = lin("#6B4226", 0.92 + rng() * 0.14);
  const colGlow = lin("#FFB85C", 1.0);
  const colAzotea = lin(rng() < 0.72 ? "#8D4B33" : "#776759", 1.0);
  const colLeaf = lin(rng() < 0.45 ? "#386332" : rng() < 0.7 ? "#456834" : "#2D6A4F", 1.0);
  const colMetal = lin("#9D9182", 1.0);
  const colObsidian = lin("#2B2521", 1.0);
  const colCurtain = lin("#8F6B46", 1.0);

  const scene = new GltfSceneBuilder(`${SHARD.id}_Scene`);

  const mStucco = scene.addMaterial("Stucco_Main", { roughnessFactor: 0.90, metallicFactor: 0.0 });
  const mCantera = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.40, metallicFactor: 0.78 });
  const mTerra = scene.addMaterial("Terracotta_Accent", { roughnessFactor: 0.80, metallicFactor: 0.02 });
  const mCream = scene.addMaterial("Cornice_Highlight", { roughnessFactor: 0.86, metallicFactor: 0.0 });
  const mConcrete = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.92, metallicFactor: 0.0 });
  const mGlass = scene.addMaterial("Window_Glass", { roughnessFactor: 0.14, metallicFactor: 0.46 });
  const mWood = scene.addMaterial("Warm_Wood", { roughnessFactor: 0.62, metallicFactor: 0.04 });
  const mGlow = scene.addMaterial("Warm_Glow", {
    roughnessFactor: 0.30,
    metallicFactor: 0.0,
    emissiveFactor: [0.85, 0.48, 0.14],
  });
  const mAzotea = scene.addMaterial("Azotea_Waterproof", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const mLeaf = scene.addMaterial("Foliage_Botanical", { roughnessFactor: 0.78, metallicFactor: 0.0 });
  const mMetal = scene.addMaterial("Metal_Warm", { roughnessFactor: 0.34, metallicFactor: 0.82 });
  const mObsidian = scene.addMaterial("Obsidian_Equipment", { roughnessFactor: 0.46, metallicFactor: 0.24 });

  // Exact 5 required glTF nodes
  const gCurb = scene.createMeshGroup("banqueta_018m_curb");
  const gMass = scene.createMeshGroup("primary_building_mass");
  const gWin = scene.createMeshGroup("street_facade_windows");
  const gEnt = scene.createMeshGroup("entrance_main");
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");

  const mkPrims = (grp) => ({
    stucco: grp.addPrimitive(mStucco, `${grp.name}_stucco`),
    cantera: grp.addPrimitive(mCantera, `${grp.name}_cantera`),
    iron: grp.addPrimitive(mIron, `${grp.name}_iron`),
    terra: grp.addPrimitive(mTerra, `${grp.name}_terra`),
    cream: grp.addPrimitive(mCream, `${grp.name}_cream`),
    concrete: grp.addPrimitive(mConcrete, `${grp.name}_concrete`),
    glass: grp.addPrimitive(mGlass, `${grp.name}_glass`),
    wood: grp.addPrimitive(mWood, `${grp.name}_wood`),
    glow: grp.addPrimitive(mGlow, `${grp.name}_glow`),
    azotea: grp.addPrimitive(mAzotea, `${grp.name}_azotea`),
    leaf: grp.addPrimitive(mLeaf, `${grp.name}_leaf`),
    metal: grp.addPrimitive(mMetal, `${grp.name}_metal`),
    obsidian: grp.addPrimitive(mObsidian, `${grp.name}_obsidian`),
  });

  const pCurb = mkPrims(gCurb);
  const pMass = mkPrims(gMass);
  const pWin = mkPrims(gWin);
  const pEnt = mkPrims(gEnt);
  const pRoof = mkPrims(gRoof);

  // =========================================================
  // 1. BANQUETA 0.18M CURB (Y = 0.0000 -> 0.1800)
  // =========================================================
  const swHalfW = W * 0.5 + 0.04;
  const swZ0 = frontZ - 0.12;
  const swCurbBack = curbZ - 0.22;
  const swDepth = swCurbBack - swZ0;
  const tileCols = clamp(Math.round((swHalfW * 2) / 2.2), 4, 8);
  const tileW = (swHalfW * 2) / tileCols;
  const tileRows = 2;
  const tileD = swDepth / tileRows;

  for (let ix = 0; ix < tileCols; ix++) {
    const x0 = -swHalfW + ix * tileW;
    const x1 = x0 + tileW;
    const cx = (x0 + x1) * 0.5;
    for (let iz = 0; iz < tileRows; iz++) {
      const z0 = swZ0 + iz * tileD;
      const cz = z0 + tileD * 0.5;
      const jitter = 0.95 + ((ix * 7 + iz * 13 + (seed & 15)) % 9) * 0.012;
      pCurb.concrete.addBox(cx, baseY * 0.5, cz, tileW - 0.018, baseY, tileD - 0.018, shadeColor(colConcrete, jitter), {
        aoStrength: 0.28,
      });
    }
    const isCornerPaint = (ix === 0 || ix === tileCols - 1) && rng() < 0.85;
    const curbColor = isCornerPaint ? colTactile : shadeColor(colConcrete, 0.90 + (ix % 2) * 0.05);
    addBeveledCurbSegment(pCurb.concrete, x0 + 0.008, x1 - 0.008, swCurbBack, curbZ, 0.0, baseY, curbColor, {
      aoStrength: 0.30,
    });
  }

  // Tactile podotactil warning strip near curb
  const tacZ = swCurbBack - 0.22;
  const tacCount = clamp(Math.floor((swHalfW * 2 - 1.2) / 0.88), 4, 12);
  for (let i = 0; i < tacCount; i++) {
    const tx = -((tacCount - 1) * 0.88) * 0.5 + i * 0.88;
    pCurb.terra.addBox(tx, baseY + 0.012, tacZ, 0.72, 0.024, 0.30, colTactile, { aoStrength: 0.20 });
  }

  // Street curb bollards strictly outside entrance walkway
  const walkClear = entW * 0.5 + 0.65;
  const bollardOffsets = [];
  if (swHalfW - walkClear > 0.75) {
    bollardOffsets.push(-(walkClear + 0.32), walkClear + 0.32);
  }
  for (const bx of bollardOffsets) {
    const bz = swCurbBack - 0.22;
    pCurb.iron.addLathe(
      bx,
      baseY,
      bz,
      [
        [0.01, 0],
        [0.105, 0],
        [0.095, 0.08],
        [0.064, 0.16],
        [0.060, 0.66],
      ],
      8,
      colIron
    );
    pCurb.glow.addCylinder(bx, baseY + 0.66, bz, 0.054, 0.054, 0.12, 8, colGlow);
    pCurb.iron.addCylinder(bx, baseY + 0.78, bz, 0.072, 0.018, 0.08, 8, colIron);
  }

  // Recessed stone cajete planter & compact Guadalajara street tree on wider outer edges
  const sideWingSpace = swHalfW - walkClear;
  if (sideWingSpace >= 1.55) {
    const treeSide = rng() < 0.5 ? -1 : 1;
    const tx = treeSide * (swHalfW - 0.85);
    const tz = frontZ + sidewalkD * 0.54;
    pCurb.cantera.addBox(tx, baseY + 0.07, tz - 0.38, 0.86, 0.14, 0.10, colCantera);
    pCurb.cantera.addBox(tx, baseY + 0.07, tz + 0.38, 0.86, 0.14, 0.10, colCantera);
    pCurb.cantera.addBox(tx - 0.38, baseY + 0.07, tz, 0.10, 0.14, 0.66, colCantera);
    pCurb.cantera.addBox(tx + 0.38, baseY + 0.07, tz, 0.10, 0.14, 0.66, colCantera);
    pCurb.obsidian.addBox(tx, baseY + 0.03, tz, 0.66, 0.06, 0.66, shadeColor(colObsidian, 1.15));
    const treeMaxH = clamp(H * 0.40, 2.7, 3.6);
    const treeMaxR = clamp(sidewalkD * 0.48, 0.62, 0.90);
    addStreetTree(pCurb.wood, pCurb.leaf, tx, baseY + 0.05, tz, treeMaxH, treeMaxR, rng, colWood, colLeaf);

    const ox = -treeSide * (swHalfW - 0.92);
    if (sideWingSpace >= 2.6) {
      const bz = frontZ + sidewalkD * 0.42;
      for (const lx of [-0.52, 0.52]) {
        pCurb.iron.addBox(ox + lx, baseY + 0.21, bz, 0.06, 0.42, 0.38, colIron);
        pCurb.iron.addBox(ox + lx, baseY + 0.58, bz - 0.18, 0.05, 0.38, 0.05, colIron);
      }
      for (let s = 0; s < 3; s++) {
        pCurb.wood.addBox(ox, baseY + 0.43, bz - 0.11 + s * 0.11, 1.24, 0.04, 0.088, colWood);
      }
      for (let s = 0; s < 2; s++) {
        pCurb.wood.addBox(ox, baseY + 0.56 + s * 0.12, bz - 0.19, 1.24, 0.092, 0.04, colWood);
      }
    } else {
      addPottedAgave(pCurb.terra, pCurb.leaf, ox, baseY, tz, 0.92, colTerra, colLeaf);
    }
  }

  // =========================================================
  // 2. PRIMARY BUILDING MASS (HOLLOW GROUND-FLOOR LOBBY OPENING!)
  // =========================================================
  const halfBW = bW * 0.5;
  const wingW = (bW - entW) * 0.5;
  const leftWingCX = -(entW * 0.5 + wingW * 0.5);
  const rightWingCX = entW * 0.5 + wingW * 0.5;

  // Grounded stone foundation plinth (Y = 0.00 -> 0.18), NEVER blocking entrance_main
  pMass.cantera.addBox(leftWingCX, baseY * 0.5, centerZ, wingW, baseY, bD, shadeColor(colCantera, 0.78));
  pMass.cantera.addBox(rightWingCX, baseY * 0.5, centerZ, wingW, baseY, bD, shadeColor(colCantera, 0.78));
  const rearCoreD = lobbyBackZ - backZ;
  pMass.cantera.addBox(0, baseY * 0.5, backZ + rearCoreD * 0.5, entW, baseY, rearCoreD, shadeColor(colCantera, 0.78));

  // Ground floor wings & core behind lobby (exact open tunnel from z=lobbyBackZ to z=frontZ)
  pMass.stucco.addBox(leftWingCX, baseY + groundH * 0.5, centerZ, wingW, groundH, bD, shadeColor(colStucco, 0.94));
  pMass.stucco.addBox(rightWingCX, baseY + groundH * 0.5, centerZ, wingW, groundH, bD, shadeColor(colStucco, 0.94));
  pMass.stucco.addBox(0, baseY + groundH * 0.5, backZ + rearCoreD * 0.5, entW, groundH, rearCoreD, shadeColor(colStucco, 0.94));

  // Ground floor front spandrel header STRICTLY ABOVE doorway clear height (y >= baseY + entH)
  const spandrelBot = baseY + entH;
  const spandrelH = storyY1 - spandrelBot;
  if (spandrelH >= 0.04) {
    pMass.stucco.addBox(0, spandrelBot + spandrelH * 0.5, frontZ - 0.22, entW + 0.04, spandrelH, 0.44, shadeColor(colStucco, 0.96));
  }

  // Ground floor exterior stone dado/wainscot band wrapping wings, sides, and rear
  const dadoH = 0.88;
  pMass.cantera.addBox(leftWingCX, baseY + dadoH * 0.5, frontZ + 0.03, wingW + 0.04, dadoH, 0.08, shadeColor(colCantera, 0.88));
  pMass.cantera.addBox(rightWingCX, baseY + dadoH * 0.5, frontZ + 0.03, wingW + 0.04, dadoH, 0.08, shadeColor(colCantera, 0.88));
  pMass.cantera.addBox(-halfBW - 0.03, baseY + dadoH * 0.5, centerZ, 0.08, dadoH, bD + 0.06, shadeColor(colCantera, 0.86));
  pMass.cantera.addBox(halfBW + 0.03, baseY + dadoH * 0.5, centerZ, 0.08, dadoH, bD + 0.06, shadeColor(colCantera, 0.86));
  pMass.cantera.addBox(0, baseY + dadoH * 0.5, backZ - 0.03, bW + 0.08, dadoH, 0.08, shadeColor(colCantera, 0.84));
  pMass.cream.addBox(leftWingCX, baseY + dadoH + 0.04, frontZ + 0.055, wingW + 0.08, 0.08, 0.11, colCream);
  pMass.cream.addBox(rightWingCX, baseY + dadoH + 0.04, frontZ + 0.055, wingW + 0.08, 0.08, 0.11, colCream);

  // Upper solid stories (storyY1 -> azoteaY)
  const upperMassH = azoteaY - storyY1;
  const upperMidY = storyY1 + upperMassH * 0.5;
  pMass.stucco.addBox(0, upperMidY, centerZ, bW, upperMassH, bD, colStucco);

  // Accent vertical terracotta stucco panel on one side of upper facade
  const accentSide = rng() < 0.5 ? -1 : 1;
  if (archetype === "modernista" || archetype === "residencial_contemporaneo") {
    const panelW = clamp(bW * 0.24, 1.8, 3.2);
    const panelX = accentSide * (halfBW - panelW * 0.5 - 0.35);
    pMass.terra.addBox(panelX, upperMidY, frontZ + 0.035, panelW, upperMassH - 0.25, 0.07, shadeColor(colTerra, 0.96));
  }

  // Per-story projecting stringcourse cornice slabs (crisp horizontal bands)
  for (let s = 1; s < stories; s++) {
    const sy = s === 1 ? storyY1 : storyY1 + (s - 1) * upperH;
    pMass.cream.addBox(0, sy, centerZ, bW + 0.24, s === 1 ? 0.22 : 0.14, bD + 0.24, s === 1 ? colCantera : colCream);
  }

  // Main crown entablature cornice around roofline perimeter
  pMass.cream.addCorniceProfile(0, azoteaY - 0.34, centerZ, bW, 0.18, null, colCream, {
    wrapRect: [bW + 0.02, bD + 0.02],
    height: 0.36,
  });

  // Corner pilasters (4 vertical corners) with capitals and plinth bases
  const cornerW = archetype === "neoclasico_tapatio" ? 0.42 : 0.32;
  const cornerPts = [
    [-halfBW, frontZ],
    [halfBW, frontZ],
    [-halfBW, backZ],
    [halfBW, backZ],
  ];
  for (const [cx, cz] of cornerPts) {
    const sx = cx < 0 ? -1 : 1;
    const sz = cz < centerZ ? -1 : 1;
    pMass.cantera.addBox(cx + sx * 0.02, baseY + (azoteaY - baseY) * 0.5, cz + sz * 0.02, cornerW, azoteaY - baseY, cornerW, colCantera);
    pMass.cream.addBox(cx + sx * 0.03, baseY + 0.45, cz + sz * 0.03, cornerW + 0.08, 0.90, cornerW + 0.08, shadeColor(colCream, 0.94));
    pMass.cream.addBox(cx + sx * 0.03, azoteaY - 0.44, cz + sz * 0.03, cornerW + 0.10, 0.24, cornerW + 0.10, colCream);
    if (archetype === "neoclasico_tapatio") {
      const bandCount = Math.min(6, Math.floor(groundH / 0.55));
      for (let b = 0; b < bandCount; b++) {
        const bw = b % 2 === 0 ? cornerW + 0.14 : cornerW + 0.06;
        pMass.cantera.addBox(cx + sx * 0.03, baseY + 0.28 + b * 0.55, cz + sz * 0.03, bw, 0.40, bw, shadeColor(colCantera, b % 2 === 0 ? 1.04 : 0.90));
      }
    }
  }

  // Facade dentil molding row under main roofline cornice
  const dentilSpacing = 0.72;
  const nDentilsFront = clamp(Math.floor((bW - 0.8) / dentilSpacing), 6, 16);
  for (let i = 0; i < nDentilsFront; i++) {
    const dx = -((nDentilsFront - 1) * dentilSpacing) * 0.5 + i * dentilSpacing;
    pMass.cream.addBox(dx, azoteaY - 0.40, frontZ + 0.10, 0.22, 0.14, 0.12, shadeColor(colCream, 0.96));
    pMass.cream.addBox(dx, azoteaY - 0.40, backZ - 0.10, 0.22, 0.14, 0.12, shadeColor(colCream, 0.90));
  }

  // Rainwater downspouts (bajantes pluviales) at front side corners
  for (const sx of [-1, 1]) {
    const dx = sx * (halfBW + 0.09);
    const dz = frontZ - 0.52;
    pMass.iron.addCylinder(dx, baseY + 0.05, dz, 0.048, 0.048, azoteaY - baseY - 0.08, 6, colIron);
    const strapCount = Math.min(5, stories + 1);
    for (let k = 0; k < strapCount; k++) {
      const sy = baseY + 0.8 + k * ((azoteaY - baseY - 1.2) / Math.max(1, strapCount - 1));
      pMass.iron.addBox(dx - sx * 0.03, sy, dz, 0.09, 0.055, 0.13, shadeColor(colIron, 1.15));
    }
  }

  // Bay count scaled for architectural rhythm and balanced triangle density
  const frontBays = clamp(Math.round(bW / 4.1), 2, 4);
  const baySpan = (bW - 0.85) / frontBays;
  for (let i = 1; i < frontBays; i++) {
    const px = -halfBW + 0.425 + i * baySpan;
    if (Math.abs(px) < entW * 0.5 + 0.36) continue;
    pMass.cantera.addBox(px, storyY1 + upperMassH * 0.5, frontZ + 0.06, 0.24, upperMassH, 0.14, shadeColor(colCantera, 0.98));
    pMass.cantera.addBox(px, baseY + groundH * 0.5, frontZ + 0.06, 0.28, groundH, 0.16, shadeColor(colCantera, 0.90));
  }

  // =========================================================
  // 3. STREET FACADE WINDOWS & BALCONIES (ALL 4 FACADES)
  // =========================================================
  const upperStories = stories - 1;
  const isDenseTower = upperStories * frontBays >= 12;
  const isMegaTower = upperStories * frontBays >= 16;

  const addWindowAssembly = (cx, yBottom, cz, winW, winH, rotSide, style, hasBalcony, balconyW, balusterTarget) => {
    const isFrontBack = rotSide === "+Z" || rotSide === "-Z";
    const s = rotSide === "+Z" || rotSide === "+X" ? 1 : -1;
    const placeBox = (mb, offAlong, y, offOut, sizeAlong, sizeY, sizeOut, col, opts = {}) => {
      if (isFrontBack) {
        mb.addBox(cx + offAlong, y, cz + s * offOut, sizeAlong, sizeY, sizeOut, col, opts);
      } else {
        mb.addBox(cx + s * offOut, y, cz + offAlong, sizeOut, sizeY, sizeAlong, col, opts);
      }
    };

    if (rotSide !== "+Z") {
      // Clean streamlined side/rear window assembly (surround + glass + sill + lintel + cross mullion)
      placeBox(pWin.cantera, 0, yBottom + winH * 0.5, 0.055, winW + 0.08, winH + 0.08, 0.11, colCantera);
      placeBox(pWin.glass, 0, yBottom + winH * 0.5, 0.115, winW - 0.14, winH - 0.14, 0.025, colGlass);
      placeBox(pWin.cream, 0, yBottom - 0.02, 0.095, winW + 0.18, 0.08, 0.18, colCream);
      if (!isMegaTower) {
        placeBox(pWin.cream, 0, yBottom + winH + 0.03, 0.105, winW + 0.20, 0.09, 0.20, colCream);
        placeBox(pWin.iron, 0, yBottom + winH * 0.5, 0.132, 0.04, winH - 0.14, 0.025, colIron);
      }
      if (!isDenseTower) {
        placeBox(pWin.iron, 0, yBottom + winH * 0.66, 0.134, winW - 0.14, 0.04, 0.025, colIron);
      }
      return;
    }

    // Street front (+Z) rich multi-layer window surround
    placeBox(pWin.glass, 0, yBottom + winH * 0.5, 0.032, winW - 0.16, winH - 0.16, 0.04, colGlass);

    // Subtle warm interior blind/curtain strip inside front windows
    if (rng() < (isMegaTower ? 0.25 : 0.38)) {
      const litH = winH * (0.28 + rng() * 0.28);
      const isWarmLit = rng() < 0.45;
      placeBox(
        isWarmLit ? pWin.glow : pWin.wood,
        rng() < 0.5 ? -winW * 0.18 : winW * 0.18,
        yBottom + 0.10 + litH * 0.5,
        0.045,
        winW * 0.34,
        litH,
        0.024,
        isWarmLit ? shadeColor(colGlow, 0.65) : shadeColor(colCurtain, 0.90)
      );
    }

    // Projecting cantera stone surround jambs, sill, lintel/hood
    const jambT = 0.12;
    const jambD = 0.15;
    placeBox(pWin.cantera, -(winW * 0.5 - jambT * 0.5), yBottom + winH * 0.5, jambD * 0.5, jambT, winH, jambD, colCantera);
    placeBox(pWin.cantera, winW * 0.5 - jambT * 0.5, yBottom + winH * 0.5, jambD * 0.5, jambT, winH, jambD, colCantera);
    placeBox(pWin.cream, 0, yBottom + 0.045, 0.11, winW + 0.18, 0.09, 0.22, colCream);
    const hoodD = style === "modernista" ? 0.30 : 0.22;
    placeBox(pWin.cream, 0, yBottom + winH - 0.04, hoodD * 0.5, winW + 0.22, 0.11, hoodD, colCream);
    if (style === "neoclasico_tapatio") {
      placeBox(pWin.cream, 0, yBottom + winH + 0.08, 0.13, 0.22, 0.20, 0.20, colCream);
      if (!isDenseTower) {
        pWin.cantera.addArch(cx, yBottom + winH - 0.06, cz + 0.08, winW + 0.04, 0.42, 0.14, 0.11, 8, colCantera, {
          spandrel: false,
          keystone: true,
        });
      }
    }

    // Crisp iron window mullions & transom bar
    const mullionC = shadeColor(colIron, 1.05);
    placeBox(pWin.iron, 0, yBottom + winH * 0.5, 0.075, 0.045, winH - 0.16, 0.055, mullionC);
    if (!isMegaTower) {
      placeBox(pWin.iron, 0, yBottom + winH * 0.68, 0.078, winW - 0.16, 0.045, 0.06, mullionC);
    }

    if (style === "corredor_comercial" && !hasBalcony) {
      const louvers = isMegaTower ? 3 : isDenseTower ? 4 : 5;
      for (let lv = 0; lv < louvers; lv++) {
        const lx = -winW * 0.40 + (lv / (louvers - 1)) * (winW * 0.80);
        placeBox(pWin.wood, lx, yBottom + winH * 0.5, 0.18, 0.036, winH - 0.14, 0.09, colWood);
      }
    } else if (style === "modernista") {
      placeBox(pWin.cream, -winW * 0.5 - 0.09, yBottom + winH * 0.5, 0.16, 0.08, winH + 0.08, 0.32, colCream);
    }

    if (hasBalcony) {
      const bOut = clamp(sidewalkD * 0.42, 0.56, 0.82);
      const bSlabY = yBottom - 0.08;
      pWin.concrete.addBox(cx, bSlabY, cz + bOut * 0.5, balconyW, 0.14, bOut, colCream);
      pWin.wood.addBox(cx, bSlabY - 0.08, cz + bOut * 0.48, balconyW - 0.10, 0.03, bOut - 0.08, colWood);
      for (const bx of [-balconyW * 0.36, balconyW * 0.36]) {
        pWin.cantera.addBox(cx + bx, bSlabY - 0.19, cz + bOut * 0.36, 0.13, 0.22, bOut * 0.62, shadeColor(colCantera, 0.90));
      }
      const railH = 0.98;
      const railY0 = bSlabY + 0.07;
      const frontBZ = cz + bOut - 0.04;
      pWin.iron.addBox(cx, railY0 + railH, frontBZ, balconyW - 0.04, 0.055, 0.055, colIron);
      pWin.iron.addBox(cx, railY0 + 0.10, frontBZ, balconyW - 0.04, 0.036, 0.036, colIron);
      for (const ex of [-1, 1]) {
        const sx = cx + ex * (balconyW * 0.5 - 0.03);
        pWin.iron.addBox(sx, railY0 + railH, cz + bOut * 0.5, 0.055, 0.055, bOut - 0.04, colIron);
        pWin.iron.addBox(sx, railY0 + railH * 0.5, frontBZ, 0.055, railH, 0.055, colIron);
        if (!isMegaTower) {
          pWin.iron.addBox(sx, railY0 + railH + 0.035, frontBZ, 0.075, 0.06, 0.075, shadeColor(colIron, 1.25));
        }
      }
      const nBal = clamp(balusterTarget, 3, 9);
      for (let bi = 1; bi < nBal; bi++) {
        const bx = cx - (balconyW * 0.5 - 0.08) + (bi / nBal) * (balconyW - 0.16);
        pWin.iron.addBox(bx, railY0 + railH * 0.5, frontBZ, 0.028, railH - 0.04, 0.028, colIron);
      }
      for (const ex of [-1, 1]) {
        const sx = cx + ex * (balconyW * 0.5 - 0.03);
        pWin.iron.addBox(sx, railY0 + railH * 0.5, cz + bOut * 0.5, 0.024, railH - 0.04, 0.024, colIron);
      }
      if (rng() < (isMegaTower ? 0.35 : 0.52)) {
        const pw = clamp(balconyW * 0.42, 0.58, 0.92);
        const px = cx + (rng() < 0.5 ? -balconyW * 0.22 : balconyW * 0.22);
        pWin.terra.addBox(px, railY0 + 0.14, frontBZ - 0.14, pw, 0.24, 0.22, colTerra);
        pWin.leaf.addSphere(px - pw * 0.20, railY0 + 0.32, frontBZ - 0.14, 0.16, 0.11, 0.13, 4, 6, shadeColor(colLeaf, 0.92));
        pWin.leaf.addSphere(px + pw * 0.20, railY0 + 0.31, frontBZ - 0.14, 0.15, 0.11, 0.13, 4, 6, shadeColor(colLeaf, 1.06));
      }
    } else {
      const jZ = cz + 0.24;
      pWin.iron.addBox(cx, yBottom + 0.84, jZ, winW + 0.10, 0.045, 0.045, colIron);
      pWin.iron.addBox(cx, yBottom + 0.14, jZ, winW + 0.10, 0.032, 0.032, colIron);
      const nJ = isMegaTower ? 2 : isDenseTower ? 4 : 5;
      for (let ji = 0; ji <= nJ; ji++) {
        const jx = cx - winW * 0.5 + (ji / nJ) * winW;
        pWin.iron.addBox(jx, yBottom + 0.49, jZ, 0.024, 0.72, 0.024, colIron);
      }
    }
  };

  const frontBalusterCount = isMegaTower
    ? 4
    : clamp(Math.round(24 / Math.max(1, upperStories * (frontBays * 0.52))), 4, 9);

  // Upper facade windows (+Z street front)
  const balconyPattern = Math.floor(rng() * 3);
  for (let s = 1; s < stories; s++) {
    const sy = s === 1 ? storyY1 : storyY1 + (s - 1) * upperH;
    const winH = clamp(upperH * 0.68, 1.75, 2.25);
    const winY = sy + 0.28;
    for (let bi = 0; bi < frontBays; bi++) {
      const cx = -halfBW + 0.425 + (bi + 0.5) * baySpan;
      const winW = clamp(baySpan * 0.56, 1.15, 2.05);
      const hasBalc = isMegaTower
        ? s % 2 === 1 && bi % 2 === (s === 3 ? 1 : 0)
        : isDenseTower
        ? (bi + s) % 2 === 0
        : balconyPattern === 0
        ? s % 2 === 1 || upperStories <= 2
        : balconyPattern === 1
        ? (bi + s) % 2 === 0
        : bi === Math.floor(frontBays / 2) || s === 1;
      const balcW = clamp(winW + 0.55, winW + 0.35, baySpan - 0.32);
      addWindowAssembly(cx, winY, frontZ, winW, winH, "+Z", archetype, hasBalc, balcW, frontBalusterCount);
    }
  }

  // Ground-floor flanking bays (+Z, strictly outside entrance_main!)
  for (const side of [-1, 1]) {
    if (wingW >= 2.05) {
      const wx = side * (entW * 0.5 + wingW * 0.5);
      const ww = clamp(wingW * 0.62, 1.15, 2.85);
      const wh = clamp(groundH * 0.58, 1.85, 2.40);
      const wy = baseY + dadoH + 0.14;
      pWin.glass.addBox(wx, wy + wh * 0.5, frontZ + 0.032, ww - 0.14, wh - 0.14, 0.04, colGlass);
      pWin.glow.addBox(wx, wy + wh * 0.36, frontZ + 0.042, ww * 0.55, wh * 0.38, 0.02, shadeColor(colGlow, 0.58));
      pWin.cantera.addBox(wx - ww * 0.5 + 0.06, wy + wh * 0.5, frontZ + 0.08, 0.12, wh, 0.16, colCantera);
      pWin.cantera.addBox(wx + ww * 0.5 - 0.06, wy + wh * 0.5, frontZ + 0.08, 0.12, wh, 0.16, colCantera);
      pWin.cream.addBox(wx, wy - 0.04, frontZ + 0.10, ww + 0.16, 0.09, 0.22, colCream);
      pWin.cream.addBox(wx, wy + wh + 0.04, frontZ + 0.10, ww + 0.18, 0.10, 0.22, colCream);
      if (archetype === "corredor_comercial") {
        pWin.terra.addBox(wx, wy + wh + 0.26, frontZ + 0.42, ww + 0.26, 0.08, 0.72, shadeColor(colTerra, 0.96));
        pWin.iron.addBox(wx - ww * 0.45, wy + wh + 0.14, frontZ + 0.34, 0.035, 0.24, 0.035, colIron);
        pWin.iron.addBox(wx + ww * 0.45, wy + wh + 0.14, frontZ + 0.34, 0.035, 0.24, 0.035, colIron);
      }
      const nBars = clamp(Math.round(ww / 0.42), 3, 5);
      for (let bi = 1; bi < nBars; bi++) {
        const bx = wx - ww * 0.5 + 0.12 + (bi / nBars) * (ww - 0.24);
        pWin.iron.addBox(bx, wy + wh * 0.5, frontZ + 0.095, 0.024, wh - 0.10, 0.024, colIron);
      }
      pWin.iron.addBox(wx, wy + wh * 0.65, frontZ + 0.098, ww - 0.16, 0.036, 0.04, colIron);
    } else if (wingW >= 1.25) {
      const wx = side * (entW * 0.5 + wingW * 0.5);
      const wy = baseY + dadoH + 0.22;
      pWin.cantera.addBox(wx, wy + 0.90, frontZ + 0.075, 0.78, 1.88, 0.09, colCantera);
      pWin.glass.addBox(wx, wy + 0.90, frontZ + 0.125, 0.56, 1.66, 0.02, colGlass);
      pWin.iron.addBox(wx, wy + 0.90, frontZ + 0.145, 0.028, 1.68, 0.028, colIron);
      pWin.iron.addBox(wx, wy + 1.15, frontZ + 0.145, 0.58, 0.028, 0.028, colIron);
    }
  }

  // Side (+X, -X) and Rear (-Z) windows across upper floors (streamlined rhythm)
  const sideBays = isDenseTower ? 2 : clamp(Math.round(bD / 6.2), 2, 3);
  const sideSpan = (bD - 1.8) / sideBays;
  const rearBays = isDenseTower ? 2 : clamp(frontBays - 1, 2, 3);
  const rearSpan = (bW - 1.6) / rearBays;
  for (let s = 1; s < stories; s++) {
    const sy = s === 1 ? storyY1 : storyY1 + (s - 1) * upperH;
    const winH = clamp(upperH * 0.56, 1.45, 1.90);
    const winY = sy + 0.50;
    for (let bi = 0; bi < sideBays; bi++) {
      const bz = backZ + 0.9 + (bi + 0.5) * sideSpan;
      const ww = clamp(sideSpan * 0.40, 0.95, 1.55);
      addWindowAssembly(-halfBW, winY, bz, ww, winH, "-X", archetype, false, 0, 4);
      addWindowAssembly(halfBW, winY, bz, ww, winH, "+X", archetype, false, 0, 4);
    }
    for (let ri = 0; ri < rearBays; ri++) {
      const rx = -halfBW + 0.8 + (ri + 0.5) * rearSpan;
      const rw = clamp(rearSpan * 0.42, 0.95, 1.55);
      addWindowAssembly(rx, winY, backZ, rw, winH, "-Z", archetype, false, 0, 4);
    }
  }

  // =========================================================
  // 4. ENTRANCE MAIN (OPEN, WALKABLE RECESSED LOBBY ALCOVE)
  // =========================================================
  const entTopY = baseY + entH;
  const halfEW = entW * 0.5;

  // Lobby floor (terrazzo travertine tiles flush with 0.18m sidewalk)
  pEnt.cream.addBox(0, baseY + 0.01, frontZ - lobbyD * 0.5, entW - 0.02, 0.02, lobbyD, shadeColor(colCream, 0.92));
  pEnt.cantera.addBox(0, baseY + 0.018, frontZ - 0.06, entW + 0.16, 0.036, 0.24, shadeColor(colCantera, 0.92));
  pEnt.terra.addBox(0, baseY + 0.022, frontZ - lobbyD * 0.52, clamp(entW * 0.42, 0.9, 1.4), 0.016, lobbyD - 0.36, shadeColor(colTerra, 0.85));

  // Lobby side interior walls with warm wood wainscoting + recessed glowing cove strips
  for (const side of [-1, 1]) {
    const ix = side * (halfEW - 0.05);
    pEnt.stucco.addBox(ix, baseY + entH * 0.5, frontZ - lobbyD * 0.5, 0.10, entH, lobbyD, shadeColor(colStucco, 0.96));
    pEnt.wood.addBox(ix - side * 0.055, baseY + 0.58, frontZ - lobbyD * 0.5, 0.04, 1.12, lobbyD - 0.10, colWood);
    pEnt.cream.addBox(ix - side * 0.065, baseY + 1.16, frontZ - lobbyD * 0.5, 0.05, 0.06, lobbyD - 0.10, colCream);
    pEnt.glow.addBox(ix - side * 0.058, entTopY - 0.22, frontZ - lobbyD * 0.52, 0.03, 0.06, lobbyD - 0.42, colGlow);
    // Open pivot door leaves pinned flat against inner jambs (unobstructed center >= 2.4m!)
    pEnt.wood.addBox(ix - side * 0.08, baseY + entH * 0.42, frontZ - 0.58, 0.05, entH * 0.80, 0.92, shadeColor(colWood, 1.06));
    pEnt.iron.addBox(ix - side * 0.11, baseY + 1.08, frontZ - 0.24, 0.04, 0.34, 0.04, shadeColor(colMetal, 1.05));
  }

  // Lobby ceiling soffit with timber slats + warm amber downlight pucks
  pEnt.stucco.addBox(0, entTopY - 0.04, frontZ - lobbyD * 0.5, entW - 0.02, 0.08, lobbyD, shadeColor(colCream, 0.92));
  const slatCount = clamp(Math.floor(lobbyD / 0.58), 4, 6);
  for (let i = 0; i < slatCount; i++) {
    const sz = frontZ - 0.28 - (i / Math.max(1, slatCount - 1)) * (lobbyD - 0.56);
    pEnt.wood.addBox(0, entTopY - 0.10, sz, entW - 0.14, 0.05, 0.09, colWood);
  }
  for (const lz of [frontZ - lobbyD * 0.30, frontZ - lobbyD * 0.70]) {
    pEnt.glow.addCylinder(0, entTopY - 0.14, lz, 0.12, 0.12, 0.04, 8, colGlow);
  }

  // Lobby back security vestibule wall (deep inside at frontZ - lobbyD)
  const backWallZ = lobbyBackZ + 0.08;
  pEnt.stucco.addBox(0, baseY + entH * 0.5, backWallZ, entW, entH, 0.16, shadeColor(colStucco, 0.95));
  const vdW = clamp(entW * 0.56, 1.50, 2.00);
  const vdH = clamp(entH * 0.76, 2.35, 2.65);
  pEnt.wood.addBox(0, baseY + vdH * 0.5, backWallZ + 0.09, vdW, vdH, 0.06, colWood);
  pEnt.iron.addBox(0, baseY + vdH * 0.5, backWallZ + 0.13, 0.04, vdH, 0.04, colIron);
  for (const side of [-1, 1]) {
    pEnt.glass.addBox(side * vdW * 0.26, baseY + vdH * 0.56, backWallZ + 0.125, vdW * 0.28, vdH * 0.52, 0.03, colGlass);
    pEnt.glow.addBox(side * vdW * 0.26, baseY + vdH * 0.56, backWallZ + 0.115, vdW * 0.22, vdH * 0.44, 0.015, shadeColor(colGlow, 0.52));
    pEnt.metal.addCylinder(side * 0.12, baseY + 0.92, backWallZ + 0.17, 0.018, 0.018, 0.62, 6, colMetal);
  }
  // Mailbox bank plaque inside lobby side wall
  pEnt.metal.addBox(-halfEW + 0.14, baseY + 1.48, backWallZ + 0.78, 0.08, 0.54, 0.66, colMetal);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      pEnt.iron.addBox(-halfEW + 0.185, baseY + 1.38 + r * 0.20, backWallZ + 0.56 + c * 0.22, 0.015, 0.14, 0.17, shadeColor(colIron, 1.15));
    }
  }
  addLantern(pEnt.iron, pEnt.glow, 0, baseY + vdH + 0.32, backWallZ + 0.08, 1, colIron, colGlow, 0.92);

  // Exterior portal surround jamb pilasters (STRICTLY OUTSIDE [-halfEW, +halfEW]!)
  for (const side of [-1, 1]) {
    const px = side * (halfEW + 0.20);
    pEnt.cantera.addBox(px, baseY + (entH + 0.22) * 0.5, frontZ + 0.12, 0.38, entH + 0.22, 0.28, colCantera);
    pEnt.cream.addBox(px, baseY + 0.30, frontZ + 0.15, 0.46, 0.60, 0.34, colCream);
    pEnt.cream.addBox(px, entTopY + 0.14, frontZ + 0.16, 0.48, 0.22, 0.36, colCream);
    addLantern(pEnt.iron, pEnt.glow, px + side * 0.02, baseY + 2.35, frontZ + 0.26, 1, colIron, colGlow, 1.05);
    addPottedAgave(pEnt.terra, pEnt.leaf, px + side * 0.18, baseY, frontZ + 0.52, 0.90, colTerra, colLeaf);
  }

  // Portal molded lintel & transom zone STRICTLY ABOVE entTopY
  pEnt.cantera.addBox(0, entTopY + 0.12, frontZ + 0.14, entW + 0.88, 0.24, 0.30, colCantera);
  if (spandrelH >= 0.36) {
    pEnt.iron.addBox(0, entTopY + spandrelH * 0.54, frontZ + 0.04, entW - 0.10, spandrelH * 0.60, 0.05, colIron);
    pEnt.glow.addBox(0, entTopY + spandrelH * 0.54, frontZ + 0.02, entW - 0.18, spandrelH * 0.48, 0.03, shadeColor(colGlow, 0.65));
    const tBars = clamp(Math.round(entW / 0.55), 4, 6);
    for (let bi = 1; bi < tBars; bi++) {
      const tx = -halfEW + (bi / tBars) * entW;
      pEnt.iron.addBox(tx, entTopY + spandrelH * 0.54, frontZ + 0.075, 0.03, spandrelH * 0.58, 0.04, colIron);
    }
  }

  // Cantilevered marquesina street canopy with warm wood soffit & tie rods
  const marqD = clamp(sidewalkD * 0.56, 0.88, 1.18);
  const marqW = entW + 1.06;
  const marqY = entTopY + 0.22;
  pEnt.iron.addBox(0, marqY, frontZ + marqD * 0.5, marqW, 0.12, marqD, colIron);
  pEnt.wood.addBox(0, marqY - 0.068, frontZ + marqD * 0.48, marqW - 0.16, 0.03, marqD - 0.14, colWood);
  pEnt.metal.addBox(0, marqY + 0.065, frontZ + marqD - 0.03, marqW + 0.04, 0.04, 0.06, colMetal);
  for (const lx of [-marqW * 0.30, 0, marqW * 0.30]) {
    pEnt.glow.addCylinder(lx, marqY - 0.092, frontZ + marqD * 0.55, 0.075, 0.075, 0.025, 6, colGlow);
  }
  for (const side of [-1, 1]) {
    const rx = side * (marqW * 0.42);
    pEnt.iron.addTube(
      [
        [rx, marqY + 0.04, frontZ + marqD * 0.86],
        [rx, marqY + 0.62, frontZ + 0.06],
      ],
      0.020,
      4,
      colIron
    );
  }
  pEnt.metal.addBox(-(halfEW + 0.20), baseY + 1.65, frontZ + 0.275, 0.26, 0.16, 0.03, colMetal);

  // =========================================================
  // 5. AZOTEA ROOF PARAPET (WATERPROOF + TINACO + SOLAR HEATER)
  // =========================================================
  const parT = 0.26;
  pRoof.azotea.addBox(0, azoteaY - 0.08, centerZ, bW + 0.02, 0.16, bD + 0.02, colAzotea);
  const seamCols = clamp(Math.round(bW / 3.4), 2, 5);
  for (let i = 1; i < seamCols; i++) {
    const sx = -halfBW + (i / seamCols) * bW;
    pRoof.azotea.addBox(sx, azoteaY + 0.012, centerZ, 0.06, 0.024, bD - 0.54, shadeColor(colAzotea, 0.86));
  }

  // 4-sided parapet walls + coping capstones (top = H)
  const pMidY = azoteaY + parapetH * 0.5;
  pRoof.stucco.addBox(0, pMidY, frontZ - parT * 0.5, bW, parapetH, parT, shadeColor(colStucco, 0.96));
  pRoof.stucco.addBox(0, pMidY, backZ + parT * 0.5, bW, parapetH, parT, shadeColor(colStucco, 0.92));
  pRoof.stucco.addBox(-halfBW + parT * 0.5, pMidY, centerZ, parT, parapetH, bD - parT * 2, shadeColor(colStucco, 0.94));
  pRoof.stucco.addBox(halfBW - parT * 0.5, pMidY, centerZ, parT, parapetH, bD - parT * 2, shadeColor(colStucco, 0.94));

  const copY = H + 0.03;
  pRoof.cream.addBox(0, copY, frontZ - parT * 0.5, bW + 0.14, 0.08, parT + 0.12, colCream);
  pRoof.cream.addBox(0, copY, backZ + parT * 0.5, bW + 0.14, 0.08, parT + 0.12, colCream);
  pRoof.cream.addBox(-halfBW + parT * 0.5, copY, centerZ, parT + 0.12, 0.08, bD + 0.02, colCream);
  pRoof.cream.addBox(halfBW - parT * 0.5, copY, centerZ, parT + 0.12, 0.08, bD + 0.02, colCream);

  const frontStepW = clamp(bW * 0.34, 2.2, 4.4);
  pRoof.terra.addBox(0, H + 0.22, frontZ - parT * 0.5, frontStepW, 0.30, parT + 0.04, colTerra);
  pRoof.cream.addBox(0, H + 0.40, frontZ - parT * 0.5, frontStepW + 0.16, 0.08, parT + 0.14, colCream);
  for (const sx of [-1, 1]) {
    for (const sz of [centerZ - bD * 0.24, centerZ + bD * 0.24]) {
      pRoof.iron.addBox(sx * (halfBW + 0.08), azoteaY + 0.14, sz, 0.22, 0.08, 0.14, colIron);
    }
  }

  // Stair bulkhead (cubo de escalera) kept <= H + 1.15m
  const stairSide = rng() < 0.5 ? -1 : 1;
  const bulkW = clamp(bW * 0.28, 2.0, 2.8);
  const bulkD = clamp(bD * 0.28, 2.2, 3.2);
  const bulkH = Math.min(parapetH + 1.05, Math.max(1.75, H * 0.165 + parapetH * 0.35));
  const bulkX = stairSide * (halfBW - bulkW * 0.5 - 0.55);
  const bulkZ = backZ + bulkD * 0.5 + 0.65;
  pRoof.stucco.addBox(bulkX, azoteaY + bulkH * 0.5, bulkZ, bulkW, bulkH, bulkD, shadeColor(colStucco, 0.94));
  pRoof.cream.addBox(bulkX, azoteaY + bulkH + 0.06, bulkZ, bulkW + 0.18, 0.12, bulkD + 0.18, colCream);
  pRoof.iron.addBox(bulkX, azoteaY + 0.88, bulkZ + bulkD * 0.5 + 0.025, 0.92, 1.70, 0.06, colIron);
  pRoof.metal.addBox(bulkX + 0.32, azoteaY + 0.88, bulkZ + bulkD * 0.5 + 0.07, 0.06, 0.22, 0.05, colMetal);
  pRoof.iron.addBox(bulkX, azoteaY + 1.80, bulkZ + bulkD * 0.5 + 0.12, 1.12, 0.06, 0.26, colIron);

  for (let p = 0; p < 4; p++) {
    const px = bulkX * (1 - p * 0.26);
    const pz = bulkZ + bulkD * 0.5 + 0.48 + p * 0.56;
    if (pz < frontZ - 0.75) {
      pRoof.concrete.addBox(px, azoteaY + 0.025, pz, 0.62, 0.05, 0.40, colConcrete);
    }
  }

  // Ribbed dark-obsidian Tinaco water tank on braced steel stand (Zero-Blue OLED!)
  const tinX = -stairSide * (halfBW - 1.35);
  const tinZ = backZ + 1.55;
  const standH = clamp(parapetH * 0.62, 0.42, 0.62);
  pRoof.iron.addBox(tinX, azoteaY + standH, tinZ, 1.08, 0.06, 1.08, colIron);
  for (const lx of [-0.46, 0.46]) {
    for (const lz of [-0.46, 0.46]) {
      pRoof.iron.addBox(tinX + lx, azoteaY + standH * 0.5, tinZ + lz, 0.07, standH, 0.07, colIron);
    }
  }
  const tankProfile = [
    [0.01, 0.0],
    [0.48, 0.0],
    [0.52, 0.22],
    [0.49, 0.30],
    [0.53, 0.50],
    [0.49, 0.58],
    [0.53, 0.78],
    [0.48, 0.90],
    [0.40, 1.00],
    [0.24, 1.08],
    [0.24, 1.15],
    [0.01, 1.18],
  ];
  pRoof.obsidian.addLathe(tinX, azoteaY + standH + 0.03, tinZ, tankProfile, 12, colObsidian);
  pRoof.metal.addTube(
    [
      [tinX + 0.50, azoteaY + standH + 0.22, tinZ],
      [tinX + 0.68, azoteaY + standH + 0.22, tinZ],
      [tinX + 0.68, azoteaY + 0.04, tinZ],
    ],
    0.032,
    5,
    colMetal
  );

  // Solar Water Heater (calentador solar) — warm obsidian vacuum tubes + stainless tank (ZERO BLUE!)
  const solX = -stairSide * clamp(halfBW - 2.2, 0.8, 2.8);
  const solZ = clamp(frontZ - 2.25, bulkZ + 1.2, frontZ - 1.65);
  const tankW = 1.48;
  const tankR = 0.23;
  const tankY = azoteaY + 0.94;
  for (const lx of [-tankW * 0.42, tankW * 0.42]) {
    pRoof.iron.addTube(
      [
        [solX + lx, azoteaY + 0.02, solZ - 0.52],
        [solX + lx, tankY - 0.04, solZ - 0.48],
      ],
      0.030,
      4,
      colIron
    );
    pRoof.iron.addTube(
      [
        [solX + lx, tankY - 0.04, solZ - 0.48],
        [solX + lx, azoteaY + 0.16, solZ + 0.72],
      ],
      0.026,
      4,
      colIron
    );
  }
  const segsTank = 10;
  const tx0 = solX - tankW * 0.5;
  const tx1 = solX + tankW * 0.5;
  pRoof.metal.addTube([[tx0, tankY, solZ - 0.48], [tx1, tankY, solZ - 0.48]], tankR, segsTank, shadeColor(colMetal, 1.08));
  pRoof.metal.addSphere(tx0, tankY, solZ - 0.48, 0.08, tankR, tankR, 4, segsTank, shadeColor(colMetal, 0.94));
  pRoof.metal.addSphere(tx1, tankY, solZ - 0.48, 0.08, tankR, tankR, 4, segsTank, shadeColor(colMetal, 0.94));
  pRoof.iron.addBox(solX, azoteaY + 0.19, solZ + 0.74, tankW + 0.06, 0.07, 0.07, colIron);
  const nTubes = 8;
  for (let i = 0; i < nTubes; i++) {
    const ux = tx0 + 0.12 + (i / (nTubes - 1)) * (tankW - 0.24);
    pRoof.obsidian.addTube(
      [
        [ux, tankY - 0.06, solZ - 0.40],
        [ux, azoteaY + 0.20, solZ + 0.72],
      ],
      0.034,
      5,
      shadeColor(colObsidian, 1.08 + (i % 2) * 0.08)
    );
  }
  pRoof.metal.addCylinder(solX, tankY + tankR - 0.02, solZ - 0.48, 0.022, 0.022, 0.26, 6, colMetal);

  // Rooftop AC condenser unit(s)
  const acX = stairSide * clamp(halfBW - 1.15, 0.8, 2.5);
  const acZ = frontZ - 1.65;
  pRoof.metal.addBox(acX, azoteaY + 0.36, acZ, 0.86, 0.64, 0.42, shadeColor(colMetal, 0.92));
  pRoof.iron.addBox(acX, azoteaY + 0.04, acZ, 0.90, 0.08, 0.46, colIron);
  pRoof.obsidian.addCylinder(acX - 0.14, azoteaY + 0.36, acZ + 0.215, 0.22, 0.22, 0.04, 8, colObsidian);
  for (let g = -1; g <= 1; g++) {
    pRoof.iron.addBox(acX - 0.14, azoteaY + 0.36 + g * 0.10, acZ + 0.24, 0.44, 0.020, 0.02, colIron);
  }

  // Optional warm timber rooftop pergola over front quadrant on wider lots
  if (W >= 10.5 && rng() < 0.65) {
    const pgW = clamp(bW * 0.34, 2.8, 4.4);
    const pgD = clamp(bD * 0.24, 2.2, 3.2);
    const pgX = -stairSide * (halfBW - pgW * 0.5 - 0.75);
    const pgZ = frontZ - pgD * 0.5 - 0.75;
    const pgTopY = Math.min(H + 0.52, azoteaY + 2.05);
    const pgPostH = pgTopY - azoteaY;
    for (const px of [-pgW * 0.46, pgW * 0.46]) {
      for (const pz of [-pgD * 0.46, pgD * 0.46]) {
        pRoof.iron.addBox(pgX + px, azoteaY + pgPostH * 0.5, pgZ + pz, 0.10, pgPostH, 0.10, colIron);
      }
    }
    pRoof.wood.addBox(pgX, pgTopY, pgZ - pgD * 0.46, pgW + 0.24, 0.12, 0.14, colWood);
    pRoof.wood.addBox(pgX, pgTopY, pgZ + pgD * 0.46, pgW + 0.24, 0.12, 0.14, colWood);
    const rafters = 6;
    for (let r = 0; r < rafters; r++) {
      const rx = pgX - pgW * 0.46 + (r / (rafters - 1)) * (pgW * 0.92);
      pRoof.wood.addBox(rx, pgTopY + 0.08, pgZ, 0.075, 0.08, pgD + 0.24, shadeColor(colWood, 1.04));
    }
  }

  // Skylight dome (domo de azotea)
  const skX = 0;
  const skZ = clamp(centerZ + 0.3, backZ + 2.0, frontZ - 2.2);
  pRoof.cantera.addBox(skX, azoteaY + 0.12, skZ, 1.38, 0.24, 1.18, colCantera);
  pRoof.iron.addBox(skX, azoteaY + 0.26, skZ, 1.44, 0.06, 1.24, colIron);
  pRoof.glass.addSphere(skX, azoteaY + 0.28, skZ, 0.62, 0.24, 0.52, 4, 8, colGlass);

  // =========================================================
  // 6. ADAPTIVE ARCHITECTURAL DETAIL BUDGETER -> [7600, 10200] tris
  // =========================================================
  let curTris = countSceneTris(scene);

  // A) Sculpted terracotta parapet barrel-tile caps along front & rear copings
  if (curTris < 8350) {
    const capPitch = 0.44;
    const nFront = Math.max(8, Math.floor((bW - 0.5) / capPitch));
    for (let i = 0; i < nFront && curTris < 9000; i++) {
      const tx = -((nFront - 1) * capPitch) * 0.5 + i * capPitch;
      pRoof.terra.addBox(tx, H + 0.10, frontZ - parT * 0.5, 0.28, 0.09, 0.34, shadeColor(colTerra, 0.92 + (i % 3) * 0.05));
      pRoof.terra.addBox(tx, H + 0.10, backZ + parT * 0.5, 0.28, 0.09, 0.34, shadeColor(colTerra, 0.90 + (i % 2) * 0.05));
      curTris += 24;
    }
  }

  // B) Rooftop terracotta celosia privacy wall near front terrace
  if (curTris < 8350) {
    const celRows = 4;
    const celCols = clamp(Math.ceil((8500 - curTris) / (celRows * 48)), 3, 10);
    const cw = 0.24;
    const celBaseX = -(bulkX * 0.42);
    const celBaseZ = clamp(frontZ - 1.05, centerZ + 0.5, frontZ - 0.85);
    for (let c = 0; c < celCols && curTris < 9200; c++) {
      for (let r = 0; r < celRows; r++) {
        const cx = celBaseX - (celCols * cw) * 0.5 + (c + 0.5) * cw;
        const cy = azoteaY + 0.14 + r * 0.22;
        pRoof.terra.addRing(cx, cy, celBaseZ, 0.055, 0.095, 0.12, 6, shadeColor(colTerra, 0.90 + ((c + r) % 3) * 0.06));
        curTris += 48;
      }
    }
  }

  // C) Podotactil raised tactile warning domes along sidewalk curb strip
  if (curTris < 8200) {
    const maxDomes = clamp(Math.floor((8600 - curTris) / 24), 8, 60);
    const spacingX = (swHalfW * 2 - 1.2) / Math.max(1, maxDomes - 1);
    for (let i = 0; i < maxDomes && curTris < 9200; i++) {
      const dx = -(swHalfW - 0.6) + i * spacingX;
      pCurb.cream.addCylinder(dx, baseY + 0.024, tacZ, 0.042, 0.032, 0.016, 6, colTactile);
      curTris += 24;
    }
  }

  // D) Rusticated ashlar stone blocks on lower front wing dado walls
  if (curTris < 8100) {
    const need = Math.ceil((8500 - curTris) / 24);
    const perRow = clamp(Math.floor(need / 4), 3, 14);
    for (let r = 0; r < 4 && curTris < 9400; r++) {
      const y = baseY + 0.18 + r * 0.20;
      for (let i = 0; i < perRow && curTris < 9400; i++) {
        const xLeft = -halfBW + 0.32 + (i / Math.max(1, perRow - 1)) * Math.max(0.4, wingW - 0.64);
        const xRight = entW * 0.5 + 0.32 + (i / Math.max(1, perRow - 1)) * Math.max(0.4, wingW - 0.64);
        pMass.cantera.addBox(xLeft, y, frontZ + 0.078, 0.22, 0.15, 0.024, shadeColor(colCantera, 0.92 + ((i + r) % 2) * 0.06));
        pMass.cantera.addBox(xRight, y, frontZ + 0.078, 0.22, 0.15, 0.024, shadeColor(colCantera, 0.92 + ((i + r) % 2) * 0.06));
        curTris += 24;
      }
    }
  }

  // E) Decorative coping finial spheres if still below 7900 tris
  if (curTris < 7950) {
    const nFin = clamp(Math.ceil((8400 - curTris) / 48), 4, 24);
    const step = (bW - 0.8) / Math.max(1, nFin - 1);
    for (let i = 0; i < nFin && curTris < 9400; i++) {
      const fx = -(bW - 0.8) * 0.5 + i * step;
      pRoof.cream.addSphere(fx, H + 0.14, frontZ - parT * 0.5, 0.06, 0.06, 0.06, 4, 6, colCream);
      curTris += 48;
    }
  }

  // Exact 5 named glTF root nodes (no wrapper node)
  scene.addNode({ name: "banqueta_018m_curb", mesh: gCurb.index, isRoot: true });
  scene.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });
  scene.addNode({ name: "street_facade_windows", mesh: gWin.index, isRoot: true });
  scene.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
  scene.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index, isRoot: true });

  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(glbPath);

  const manifest = {
    id: SHARD.id,
    wave: SHARD.wave,
    title: SHARD.title,
    category: SHARD.category,
    version: "1.0.0",
    license: "MIT",
    author: "agyr",
    authorAlias: "agyr",
    glbFile: SHARD.glbFile,
    builderScript: `build_${SHARD.id}.mjs`,
    lat: SHARD.lat,
    lon: SHARD.lon,
    catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg,
    streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM,
    uiAccentHex: safeHex(SHARD.uiAccentHex, "#D8914E"),
    parts: [...SHARD.requiredParts],
    entrances: [
      {
        name: "entrance_main",
        facing: "+Z",
        widthM: Number(entW.toFixed(2)),
        heightM: Number(entH.toFixed(2)),
        position: [0, 0.18, Number(frontZ.toFixed(3))],
      },
    ],
    stats: {
      bytes: stats.bytes,
      vertices: stats.vertices,
      triangles: stats.triangles,
      nodes: stats.nodes,
    },
    triangles: stats.triangles,
    vertices: stats.vertices,
    kb: stats.kb,
  };

  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { glbPath, manifestPath, stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log(
    `[BUILT] ${SHARD.id} | ${res.stats.triangles} tris | ${res.stats.vertices} verts | ${res.stats.kb} KB | minY=${res.stats.bboxMin[1]}m | maxY=${res.stats.bboxMax[1]}m`
  );
}
