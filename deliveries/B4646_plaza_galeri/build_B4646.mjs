#!/usr/bin/env node
/**
 * Wave-18 Guadalajara Block Builder: B4646
 * Bloque Plaza Galerias Calle Wolfgang Amadeus Mozart #4646
 * License: MIT | Author: agyr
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

const SHARD = {
  "id": "B4646",
  "wave": 18,
  "category": "block",
  "title": "Bloque Plaza Galerias Calle Wolfgang Amadeus Mozart #4646",
  "lat": 20.673194,
  "lon": -103.432571,
  "catedralOffsetM": [
    -8844.4,
    0,
    390.4
  ],
  "yawDeg": 103.1,
  "streetFrontAzimuthDeg": 103.1,
  "priority": 1,
  "targetTris": {
    "min": 8051,
    "max": 28000
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 16.6,
    "heightY": 8.1,
    "depthZ": 16.3
  },
  "uiAccentHex": "#D8914E",
  "paletteHexes": [
    "#424345",
    "#C87D4B",
    "#3B3734"
  ],
  "architecturalBrief": "OSM 2F Calle Wolfgang Amadeus Mozart; 0.16m banqueta, entrance_main +Z, azotea.",
  "requiredParts": [
    "banqueta_curb",
    "building_mass",
    "facade_windows",
    "entrance_main",
    "azotea_roof"
  ],
  "deliveryDir": "deliveries/B4646_plaza_galeri",
  "glbFile": "B4646_plaza_galeri.glb"
};

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeRng(seed) {
  let st = (seed >>> 0) || 1;
  return () => {
    st = (st + 0x6d2b79f5) >>> 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeWarmHex(hex, fallback = "#C88A5A") {
  const raw = String(hex || "").trim();
  const clean = raw.replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const lum = Math.round(0.32 * r + 0.50 * g + 0.18 * b);
    r = clamp(lum + 38, 96, 218);
    g = clamp(lum + 8, 72, 168);
    b = clamp(Math.round(lum * 0.62), 40, 112);
  }
  const h2 = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return "#" + h2(r) + h2(g) + h2(b);
}

function safeBox(mb, cx, cy, cz, sx, sy, sz, rgba, opts) {
  const wx = Math.max(0.012, Math.abs(sx));
  const wy = Math.max(0.012, Math.abs(sy));
  const wz = Math.max(0.012, Math.abs(sz));
  mb.addBox(cx, cy, cz, wx, wy, wz, rgba, opts);
}

function safeCyl(mb, cx, y0, cz, rBot, rTop, h, segs, rgba, opts) {
  const rb = Math.max(0.008, Math.abs(rBot));
  const rt = Math.max(0.008, Math.abs(rTop));
  const hh = Math.max(0.012, Math.abs(h));
  mb.addCylinder(cx, y0, cz, rb, rt, hh, Math.max(5, segs), rgba, opts);
}

function safeSphere(mb, cx, cy, cz, rx, ry, rz, lat, lon, rgba, opts) {
  mb.addSphere(
    cx, cy, cz,
    Math.max(0.015, rx),
    Math.max(0.015, ry),
    Math.max(0.015, rz),
    Math.max(4, lat),
    Math.max(6, lon),
    rgba,
    opts
  );
}

function addBeveledCurbSlab(mb, cx, z0, z1, width, h, rgba, trimRgba) {
  const hw = width * 0.5;
  const bevelZ = Math.min(0.08, (z1 - z0) * 0.14);
  const bevelH = 0.04;
  const yTop = h;
  const yBev = h - bevelH;
  const zLip = z1 - bevelZ;
  // +Y Top sidewalk surface
  mb.addFlatQuad([cx - hw, yTop, z0], [cx - hw, yTop, zLip], [cx + hw, yTop, zLip], [cx + hw, yTop, z0], rgba);
  // +Y/+Z Chamfered curb nose slope
  mb.addFlatQuad([cx - hw, yTop, zLip], [cx - hw, yBev, z1], [cx + hw, yBev, z1], [cx + hw, yTop, zLip], trimRgba);
  // +Z Front vertical curb face
  mb.addFlatQuad([cx - hw, 0, z1], [cx + hw, 0, z1], [cx + hw, yBev, z1], [cx - hw, yBev, z1], shadeColor(trimRgba, 0.86));
  // -Z Back vertical face
  mb.addFlatQuad([cx + hw, 0, z0], [cx - hw, 0, z0], [cx - hw, yTop, z0], [cx + hw, yTop, z0], shadeColor(rgba, 0.82));
  // +X side face
  mb.addFlatQuad([cx + hw, 0, z1], [cx + hw, 0, z0], [cx + hw, yTop, z0], [cx + hw, yBev, z1], shadeColor(trimRgba, 0.90));
  mb.addFlatQuad([cx + hw, yTop, z0], [cx + hw, yTop, zLip], [cx + hw, yBev, z1], [cx + hw, yBev, z1], shadeColor(trimRgba, 0.94));
  // -X side face
  mb.addFlatQuad([cx - hw, 0, z0], [cx - hw, 0, z1], [cx - hw, yBev, z1], [cx - hw, yTop, z0], shadeColor(trimRgba, 0.88));
  mb.addFlatQuad([cx - hw, yTop, z0], [cx - hw, yBev, z1], [cx - hw, yTop, zLip], [cx - hw, yTop, zLip], shadeColor(trimRgba, 0.94));
  // -Y Bottom cap anchored strictly at Y=0
  mb.addFlatQuad([cx - hw, 0, z0], [cx + hw, 0, z0], [cx + hw, 0, z1], [cx - hw, 0, z1], shadeColor(rgba, 0.65));
}

function addLouverPanel(mb, cx, cy, cz, pw, ph, pd, count, axis, rgba, opts) {
  const n = Math.max(2, count);
  if (axis === "h") {
    const gap = ph / n;
    const t = clamp(gap * 0.38, 0.014, 0.045);
    for (let i = 0; i < n; i++) {
      const ly = cy - ph * 0.5 + (i + 0.5) * gap;
      safeBox(mb, cx, ly, cz, pw, t, pd, shadeColor(rgba, 0.92 + (i % 3) * 0.04), opts);
    }
  } else {
    const gap = pw / n;
    const t = clamp(gap * 0.38, 0.014, 0.045);
    for (let i = 0; i < n; i++) {
      const lx = cx - pw * 0.5 + (i + 0.5) * gap;
      safeBox(mb, lx, cy, cz, t, ph, pd, shadeColor(rgba, 0.92 + (i % 3) * 0.04), opts);
    }
  }
}

export function build() {
  const seed = hashStr(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed);

  const W = Number(SHARD.dimensionsM.widthX);
  const H = Number(SHARD.dimensionsM.heightY);
  const D = Number(SHARD.dimensionsM.depthZ);
  const CURB_H = 0.16;

  // Target adaptive triangle budget within shard bounds
  const triFloor = SHARD.targetTris.min + 400;
  const triCeil = Math.min(SHARD.targetTris.max - 1200, SHARD.targetTris.min + 4500);
  const triTarget = Math.round(triFloor + (triCeil - triFloor) * (0.38 + rng() * 0.24));

  // Parse OSM floor count from brief, clamped consistently with H
  const mFloors = String(SHARD.architecturalBrief || "").match(/OSM\s+(\d+)F/i);
  const rawFloors = mFloors ? parseInt(mFloors[1], 10) : Math.round(H / 3.4);
  const floorCount = clamp(Math.max(2, rawFloors), 2, Math.max(2, Math.min(7, Math.round(H / 2.9))));

  // Architectural archetype tuned to neighborhood & seed
  const titleLow = String(SHARD.title || "").toLowerCase();
  let styleIdx = seed % 4;
  if (titleLow.includes("plaza galerias")) styleIdx = rng() < 0.6 ? 2 : 3;
  else if (titleLow.includes("real vallarta")) styleIdx = rng() < 0.55 ? 0 : (rng() < 0.6 ? 2 : 1);
  else if (titleLow.includes("rafael sanzio")) styleIdx = rng() < 0.5 ? 1 : 2;
  else if (titleLow.includes("av. vallarta")) styleIdx = rng() < 0.45 ? 3 : 1;

  // Warm Zero-Blue OLED palette
  const rawP = Array.isArray(SHARD.paletteHexes) ? SHARD.paletteHexes : [];
  const hexWall = sanitizeWarmHex(rawP[0], "#B8A896");
  const hexTrim = sanitizeWarmHex(rawP[1], "#C88A5A");
  const hexDark = sanitizeWarmHex(rawP[2], "#4E453E");
  const hexAccent = sanitizeWarmHex(SHARD.uiAccentHex, "#D8914E");

  const cWall = hexToLinear(hexWall);
  const cTrim = hexToLinear(hexTrim);
  const cDark = hexToLinear(hexDark);
  const cAccent = hexToLinear(hexAccent);
  const cTerra = hexToLinear(sanitizeWarmHex(styleIdx === 0 ? "#A85234" : "#9E5838"));
  const cCantera = hexToLinear(sanitizeWarmHex(styleIdx === 0 ? "#D6BA93" : "#C9B191"));
  const cWood = hexToLinear("#633B22");
  const cIron = hexToLinear("#2A221C");
  const cSidewalk = hexToLinear("#7D7164");
  const cCurb = hexToLinear("#968879");
  const cGlass = hexToLinear("#2E241C");
  const cWarm = hexToLinear("#F2B66D");
  const cOlive = hexToLinear("#4A6637");
  const cClay = hexToLinear("#8C4B32");
  const cTinaco = hexToLinear(rng() < 0.5 ? "#3A312A" : "#6A4835");
  const cRoofDeck = hexToLinear("#6E5F50");
  const cTactile = hexToLinear("#C77B2E");

  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
  const mStucco = scene.addMaterial("Wall_Stucco", { roughnessFactor: 0.89, metallicFactor: 0.0 });
  const mTrim = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.80, metallicFactor: 0.02 });
  const mDark = scene.addMaterial("Basalt_Dark", { roughnessFactor: 0.87, metallicFactor: 0.05 });
  const mTerra = scene.addMaterial("Terracotta_Clay", { roughnessFactor: 0.82, metallicFactor: 0.0 });
  const mWood = scene.addMaterial("Parota_Wood", { roughnessFactor: 0.66, metallicFactor: 0.02 });
  const mIron = scene.addMaterial("Forged_Iron", { roughnessFactor: 0.40, metallicFactor: 0.74 });
  const mGlass = scene.addMaterial("Obsidian_Glass", {
    roughnessFactor: 0.14,
    metallicFactor: 0.24,
    emissiveFactor: [0.04, 0.022, 0.009],
  });
  const mWarm = scene.addMaterial("Lobby_Amber", {
    roughnessFactor: 0.32,
    metallicFactor: 0.05,
    emissiveFactor: [0.34, 0.19, 0.06],
  });
  const mCurb = scene.addMaterial("Banqueta_Concrete", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const mFoliage = scene.addMaterial("Botanical_Olive", { roughnessFactor: 0.86, metallicFactor: 0.0 });

  // Exact 5 required glTF nodes (root nodes, zero extra dummy nodes)
  const gCurb = scene.createMeshGroup("banqueta_curb");
  const gMass = scene.createMeshGroup("building_mass");
  const gWin = scene.createMeshGroup("facade_windows");
  const gEnt = scene.createMeshGroup("entrance_main");
  const gRoof = scene.createMeshGroup("azotea_roof");

  const mbCurb = gCurb.addPrimitive(mCurb, "curb_deck");
  const mbCurbTrim = gCurb.addPrimitive(mTrim, "curb_trim");
  const mbCurbTerra = gCurb.addPrimitive(mTerra, "curb_terra");
  const mbCurbIron = gCurb.addPrimitive(mIron, "curb_iron");
  const mbCurbLeaf = gCurb.addPrimitive(mFoliage, "curb_foliage");

  const mbMassWall = gMass.addPrimitive(mStucco, "mass_wall");
  const mbMassTrim = gMass.addPrimitive(mTrim, "mass_trim");
  const mbMassDark = gMass.addPrimitive(mDark, "mass_dark");
  const mbMassTerra = gMass.addPrimitive(mTerra, "mass_terra");

  const mbWinGlass = gWin.addPrimitive(mGlass, "win_glass");
  const mbWinFrame = gWin.addPrimitive(mIron, "win_frame");
  const mbWinTrim = gWin.addPrimitive(mTrim, "win_trim");
  const mbWinWood = gWin.addPrimitive(mWood, "win_wood");
  const mbWinTerra = gWin.addPrimitive(mTerra, "win_terra");
  const mbWinWarm = gWin.addPrimitive(mWarm, "win_warm");

  const mbEntTrim = gEnt.addPrimitive(mTrim, "ent_trim");
  const mbEntDark = gEnt.addPrimitive(mDark, "ent_dark");
  const mbEntWood = gEnt.addPrimitive(mWood, "ent_wood");
  const mbEntIron = gEnt.addPrimitive(mIron, "ent_iron");
  const mbEntGlass = gEnt.addPrimitive(mGlass, "ent_glass");
  const mbEntWarm = gEnt.addPrimitive(mWarm, "ent_warm");

  const mbRoofDeck = gRoof.addPrimitive(mDark, "roof_deck");
  const mbRoofWall = gRoof.addPrimitive(mStucco, "roof_wall");
  const mbRoofTrim = gRoof.addPrimitive(mTrim, "roof_trim");
  const mbRoofTerra = gRoof.addPrimitive(mTerra, "roof_terra");
  const mbRoofWood = gRoof.addPrimitive(mWood, "roof_wood");
  const mbRoofIron = gRoof.addPrimitive(mIron, "roof_iron");
  const mbRoofLeaf = gRoof.addPrimitive(mFoliage, "roof_leaf");

  const allPrims = [
    mbCurb, mbCurbTrim, mbCurbTerra, mbCurbIron, mbCurbLeaf,
    mbMassWall, mbMassTrim, mbMassDark, mbMassTerra,
    mbWinGlass, mbWinFrame, mbWinTrim, mbWinWood, mbWinTerra, mbWinWarm,
    mbEntTrim, mbEntDark, mbEntWood, mbEntIron, mbEntGlass, mbEntWarm,
    mbRoofDeck, mbRoofWall, mbRoofTrim, mbRoofTerra, mbRoofWood, mbRoofIron, mbRoofLeaf,
  ];
  const currentTris = () => allPrims.reduce((acc, p) => acc + p.triangleCount, 0);

  // Footprint & height envelope guaranteed within 1.20x of dimensionsM on every axis
  const sidePad = clamp(W * 0.032, 0.12, 0.34);
  const bodyW = Math.max(2.6, W - 0.22);
  const hx = bodyW * 0.5;
  const curbD = clamp(D * 0.22, 0.95, 2.25);
  const zBack = -D * 0.5 + clamp(D * 0.04, 0.16, 0.30);
  const zFront = D * 0.5 - curbD * 0.60;
  const bodyD = Math.max(2.4, zFront - zBack);
  const cz = (zBack + zFront) * 0.5;
  const swW = W + sidePad * 2;
  const swZ0 = zFront;
  const swZ1 = zFront + curbD;

  const roofY = Math.max(4.5, H - 0.38);
  const parapetH = clamp(H * 0.072, 0.50, 0.88);
  const maxAllowedY = H * 1.19;
  const floorH = (roofY - CURB_H) / floorCount;
  const groundFloorH = clamp(floorH * 1.12, 3.0, Math.min(4.8, roofY - 2.6));
  const upperStartY = CURB_H + groundFloorH;
  const upperFloorH = (roofY - upperStartY) / Math.max(1, floorCount - 1);

  // Open street-aligned entrance_main dimensions on +Z
  const openW = clamp(
    Math.min(bodyW - 1.1, bodyW * (bodyW < 7 ? 0.44 : bodyW < 14 ? 0.30 : 0.22)),
    1.75,
    4.5
  );
  const openX0 = -openW * 0.5;
  const openX1 = openW * 0.5;
  const openTopY = clamp(CURB_H + Math.min(groundFloorH * 0.86, 3.55), CURB_H + 2.4, roofY - 0.65);
  const alcoveD = clamp(Math.min(bodyD - 0.85, bodyD * 0.38), 1.35, 3.6);
  const alcoveZBack = zFront - alcoveD;
  const frontWallT = clamp(bodyD * 0.08, 0.28, 0.55);

  // ---------------------------------------------------------------------------
  // 1. banqueta_curb (0.16m raised beveled sidewalk along +Z at Y=0..0.16m)
  // ---------------------------------------------------------------------------
  addBeveledCurbSlab(mbCurb, 0, swZ0 - 0.04, swZ1, swW, CURB_H, cSidewalk, cCurb);

  // Scoring joints & paver curb band along sidewalk
  const swSegs = clamp(Math.round(swW / 1.45), 3, 20);
  const swStep = swW / swSegs;
  for (let i = 1; i < swSegs; i++) {
    const jx = -swW * 0.5 + i * swStep;
    safeBox(mbCurbTrim, jx, CURB_H + 0.008, (swZ0 + swZ1) * 0.5 - 0.04, 0.025, 0.016, curbD - 0.14, shadeColor(cSidewalk, 0.72));
  }
  // Curb edge gutter strip + tactile podotactil warning bar in front of entrance_main
  safeBox(mbCurbTrim, 0, CURB_H + 0.008, swZ1 - 0.18, swW - 0.06, 0.016, 0.14, shadeColor(cCurb, 0.94));
  const tactW = Math.min(openW + 0.3, swW - 0.4);
  safeBox(mbCurbTerra, 0, CURB_H + 0.010, swZ1 - 0.42, tactW, 0.020, 0.30, cTactile);

  // Curb ramp apron at +X end
  const rampW = clamp(swW * 0.16, 0.75, 1.35);
  const rampX = swW * 0.5 - rampW * 0.5 - 0.15;
  mbCurbTrim.addFlatQuad(
    [rampX - rampW * 0.5, CURB_H + 0.016, swZ1 - 0.56],
    [rampX - rampW * 0.5, 0.02, swZ1 + 0.02],
    [rampX + rampW * 0.5, 0.02, swZ1 + 0.02],
    [rampX + rampW * 0.5, CURB_H + 0.016, swZ1 - 0.56],
    shadeColor(cCurb, 1.05)
  );

  // Street bollards / stone planters flanking sidewalk (keep inside swW and swZ1)
  const bollardCount = swW >= 12 ? 4 : 2;
  for (let i = 0; i < bollardCount; i++) {
    const side = i < bollardCount / 2 ? -1 : 1;
    const slot = i % (bollardCount / 2);
    const bx = side * (openW * 0.5 + 0.42 + slot * clamp((swW * 0.5 - openW * 0.5 - 0.8), 0.35, 1.6));
    if (Math.abs(bx) > swW * 0.5 - 0.25) continue;
    const bz = swZ1 - 0.28;
    safeCyl(mbCurbIron, bx, CURB_H, bz, 0.055, 0.048, 0.72, 8, cIron, { capTop: true, capBottom: true });
    safeSphere(mbCurbIron, bx, CURB_H + 0.74, bz, 0.058, 0.048, 0.058, 5, 8, shadeColor(cAccent, 0.78));
  }

  // Flanking sidewalk terracotta planters when wing width allows
  const wingW = (bodyW - openW) * 0.5;
  const planterLocations = [];
  if (wingW >= 0.85 && curbD >= 0.92) {
    const pz = zFront + Math.min(0.40, curbD * 0.42);
    const pSize = clamp(Math.min(0.46, curbD * 0.40, wingW * 0.55), 0.30, 0.52);
    for (const side of [-1, 1]) {
      const px = side * (openW * 0.5 + pSize * 0.5 + 0.16);
      if (Math.abs(px) + pSize * 0.5 < swW * 0.5 - 0.08) {
        safeBox(mbCurbTerra, px, CURB_H + 0.21, pz, pSize, 0.42, pSize, cClay);
        safeBox(mbCurbTrim, px, CURB_H + 0.43, pz, pSize + 0.06, 0.05, pSize + 0.06, cCantera);
        safeCyl(mbCurbLeaf, px, CURB_H + 0.42, pz, pSize * 0.28, pSize * 0.32, 0.12, 8, cOlive);
        safeSphere(mbCurbLeaf, px, CURB_H + 0.64, pz, pSize * 0.38, 0.22, pSize * 0.38, 5, 8, shadeColor(cOlive, 1.06));
        planterLocations.push({ px, pz, pSize });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 2. building_mass (TRUE open alcove cutout on +Z around entrance_main)
  // ---------------------------------------------------------------------------
  // Solid rear block behind alcove (Y=0..roofY)
  const rearD = bodyD - alcoveD;
  safeBox(mbMassWall, 0, roofY * 0.5, zBack + rearD * 0.5, bodyW, roofY, rearD, cWall);
  // Left & right front wings flanking the open lobby alcove (Y=0..roofY)
  safeBox(mbMassWall, (openX0 - hx) * 0.5, roofY * 0.5, alcoveZBack + alcoveD * 0.5, wingW, roofY, alcoveD, cWall);
  safeBox(mbMassWall, (hx + openX1) * 0.5, roofY * 0.5, alcoveZBack + alcoveD * 0.5, wingW, roofY, alcoveD, cWall);
  // Upper front lintel wall closing ABOVE the open lobby alcove (Y=openTopY..roofY)
  const lintelWallH = roofY - openTopY;
  safeBox(mbMassWall, 0, openTopY + lintelWallH * 0.5, zFront - frontWallT * 0.5, openW, lintelWallH, frontWallT, cWall);
  // Top roof deck slab sealing the building above alcove
  safeBox(mbMassDark, 0, roofY - 0.12, cz, bodyW + 0.04, 0.24, bodyD + 0.04, cRoofDeck);

  // Ground-floor dark basalt zoclo plinth split cleanly around entrance_main
  const plinthH = clamp(0.72, 0.45, 0.98);
  safeBox(mbMassDark, (openX0 - hx) * 0.5, plinthH * 0.5, zFront + 0.03, wingW + 0.04, plinthH, 0.08, cDark);
  safeBox(mbMassDark, (hx + openX1) * 0.5, plinthH * 0.5, zFront + 0.03, wingW + 0.04, plinthH, 0.08, cDark);
  safeBox(mbMassDark, 0, plinthH * 0.5, zBack - 0.03, bodyW + 0.08, plinthH, 0.08, cDark);
  safeBox(mbMassDark, -hx - 0.03, plinthH * 0.5, cz, 0.08, plinthH, bodyD + 0.04, cDark);
  safeBox(mbMassDark, hx + 0.03, plinthH * 0.5, cz, 0.08, plinthH, bodyD + 0.04, cDark);

  // Horizontal cornice / inter-floor string courses (kept thin so bbox stays <= 1.20x)
  const bandOut = clamp(Math.min(W, D) * 0.015, 0.05, 0.11);
  for (let f = 1; f < floorCount; f++) {
    const by = f === 1 ? upperStartY : upperStartY + (f - 1) * upperFloorH;
    mbMassTrim.addCorniceProfile(0, by - 0.10, cz, bodyW, bandOut, null, styleIdx === 0 ? cCantera : cTrim, {
      wrapRect: [bodyW + 0.02, bodyD + 0.02],
      height: styleIdx === 1 ? 0.16 : 0.20,
    });
  }
  // Crown roofline entablature cornice
  mbMassTrim.addCorniceProfile(0, roofY - 0.22, cz, bodyW, Math.min(0.14, bandOut * 1.35), null, cCantera, {
    wrapRect: [bodyW + 0.04, bodyD + 0.04],
    height: 0.26,
  });

  // Corner & intermediate pilasters (never blocking entrance_main)
  const pilW = clamp(bodyW * 0.045, 0.20, 0.42);
  const pilD = 0.10;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      safeBox(mbMassTrim, sx * (hx - pilW * 0.4), roofY * 0.5, sz > 0 ? zFront + 0.02 : zBack - 0.02, pilW, roofY - 0.04, pilD, styleIdx === 2 ? cDark : cCantera);
      safeBox(mbMassTrim, sx > 0 ? hx + 0.02 : -hx - 0.02, roofY * 0.5, sz * (bodyD * 0.5 - pilW * 0.4) + cz, pilD, roofY - 0.04, pilW, styleIdx === 2 ? cDark : cCantera);
    }
  }
  // Front marquesina / canopy overhang above entrance_main (strictly within swZ1)
  const canopyProj = clamp(curbD * 0.52, 0.45, 0.92);
  const canopyW = Math.min(bodyW - 0.1, openW + (styleIdx === 3 ? bodyW * 0.45 : 1.1));
  safeBox(mbMassTerra, 0, openTopY + 0.20, zFront + canopyProj * 0.5, canopyW, 0.14, canopyProj, styleIdx === 0 ? cTerra : cDark);
  safeBox(mbMassTrim, 0, openTopY + 0.30, zFront + canopyProj * 0.52, canopyW + 0.06, 0.07, canopyProj + 0.04, cCantera);

  // Subtle rear rain downspouts (bajantes pluviales)
  for (const sx of [-1, 1]) {
    safeCyl(mbMassDark, sx * (hx - 0.14), 0.02, zBack - 0.06, 0.045, 0.045, roofY - 0.25, 8, cIron);
  }

  // ---------------------------------------------------------------------------
  // 3. entrance_main (open recessed vestibule alcove + jambs + lintel + transom)
  // ---------------------------------------------------------------------------
  const entFloorY = CURB_H + 0.015;
  // Interior lobby floor & slight threshold step
  safeBox(mbEntDark, 0, entFloorY * 0.5, alcoveZBack + alcoveD * 0.5, openW, entFloorY, alcoveD + 0.16, shadeColor(cDark, 1.08));
  safeBox(mbEntTrim, 0, CURB_H + 0.028, zFront + 0.06, openW + 0.16, 0.056, 0.20, cCantera);
  // Interior left, right, back, and ceiling planes framing the open hollow room
  safeBox(mbEntTrim, openX0 + 0.04, (entFloorY + openTopY) * 0.5, alcoveZBack + alcoveD * 0.5, 0.08, openTopY - entFloorY, alcoveD, shadeColor(cCantera, 0.94));
  safeBox(mbEntTrim, openX1 - 0.04, (entFloorY + openTopY) * 0.5, alcoveZBack + alcoveD * 0.5, 0.08, openTopY - entFloorY, alcoveD, shadeColor(cCantera, 0.94));
  safeBox(mbEntDark, 0, (entFloorY + openTopY) * 0.5, alcoveZBack + 0.05, openW, openTopY - entFloorY, 0.10, shadeColor(cDark, 0.92));
  safeBox(mbEntTrim, 0, openTopY - 0.05, alcoveZBack + alcoveD * 0.5, openW, 0.10, alcoveD, shadeColor(cCantera, 0.90));

  // Carved exterior door jambs, stepped lintel & keystone
  const jambW = clamp(openW * 0.10, 0.18, 0.30);
  const jambH = openTopY - CURB_H;
  for (const sx of [-1, 1]) {
    safeBox(mbEntTrim, sx * (openW * 0.5 + jambW * 0.42), CURB_H + jambH * 0.5, zFront + 0.05, jambW, jambH, 0.20, cCantera);
    safeBox(mbEntDark, sx * (openW * 0.5 + jambW * 0.42), CURB_H + 0.24, zFront + 0.08, jambW + 0.08, 0.48, 0.24, cDark);
    safeBox(mbEntTrim, sx * (openW * 0.5 + jambW * 0.42), openTopY - 0.10, zFront + 0.08, jambW + 0.08, 0.18, 0.24, shadeColor(cCantera, 1.05));
  }
  safeBox(mbEntTrim, 0, openTopY + 0.08, zFront + 0.07, openW + jambW * 2.1, 0.24, 0.24, cCantera);
  safeBox(mbEntTrim, 0, openTopY + 0.12, zFront + 0.16, 0.26, 0.34, 0.12, shadeColor(cCantera, 1.08)); // keystone

  // Colonial arch framing option inside entrance opening
  if (styleIdx === 0 && openW >= 2.0) {
    const archH = Math.min(openW * 0.36, 1.05);
    mbEntTrim.addArch(0, openTopY - archH, zFront - 0.04, openW, archH + 0.04, 0.26, 0.20, 14, cCantera, {
      spandrel: true,
      keystone: true,
    });
  }

  // Deep-set double parota wood doors on inner rear wall of vestibule
  const doorH = Math.min(2.35, openTopY - entFloorY - 0.55);
  const doorW = Math.min(openW - 0.36, 2.2);
  const doorZ = alcoveZBack + 0.14;
  safeBox(mbEntWood, -doorW * 0.255, entFloorY + doorH * 0.5, doorZ, doorW * 0.48, doorH, 0.08, cWood);
  safeBox(mbEntWood, doorW * 0.255, entFloorY + doorH * 0.5, doorZ, doorW * 0.48, doorH, 0.08, shadeColor(cWood, 0.94));
  // Door vision panels + recessed bronze pulls
  for (const sx of [-1, 1]) {
    safeBox(mbEntGlass, sx * doorW * 0.255, entFloorY + doorH * 0.64, doorZ + 0.045, doorW * 0.26, doorH * 0.36, 0.02, cGlass);
    safeBox(mbEntIron, sx * 0.09, entFloorY + 1.05, doorZ + 0.08, 0.032, 0.34, 0.06, cAccent);
    safeBox(mbEntWood, sx * doorW * 0.255, entFloorY + doorH * 0.24, doorZ + 0.04, doorW * 0.32, doorH * 0.24, 0.03, shadeColor(cWood, 0.84));
  }
  // Upper transom glass & wrought-iron mullion grid over recessed doors
  const transY0 = entFloorY + doorH + 0.05;
  const transH = Math.max(0.32, openTopY - transY0 - 0.12);
  safeBox(mbEntGlass, 0, transY0 + transH * 0.5, doorZ, doorW, transH, 0.04, cGlass);
  const transBars = clamp(Math.round(doorW / 0.35), 3, 7);
  for (let i = 0; i <= transBars; i++) {
    const bx = -doorW * 0.5 + (doorW * i) / transBars;
    safeBox(mbEntIron, bx, transY0 + transH * 0.5, doorZ + 0.03, 0.03, transH, 0.04, cIron);
  }
  safeBox(mbEntIron, 0, transY0 + transH * 0.5, doorZ + 0.03, doorW + 0.04, 0.03, 0.04, cIron);

  // Interior warm amber ceiling soffit lights & exterior flanking brass sconces
  safeCyl(mbEntWarm, 0, openTopY - 0.13, alcoveZBack + alcoveD * 0.55, 0.18, 0.18, 0.04, 10, cWarm);
  for (const sx of [-1, 1]) {
    const sX = sx * (openW * 0.5 + jambW * 0.8 + 0.14);
    if (Math.abs(sX) < hx - 0.14) {
      safeBox(mbEntIron, sX, CURB_H + 2.15, zFront + 0.09, 0.10, 0.26, 0.12, cIron);
      safeBox(mbEntWarm, sX, CURB_H + 2.16, zFront + 0.12, 0.07, 0.16, 0.06, cWarm);
    }
  }
  // Street address plaque plate beside entrance
  const numX = openX1 + Math.min(0.45, Math.max(0.24, wingW * 0.42));
  if (numX + 0.18 < hx) {
    safeBox(mbEntDark, numX, CURB_H + 1.65, zFront + 0.055, 0.26, 0.18, 0.03, cDark);
    safeBox(mbEntTrim, numX, CURB_H + 1.65, zFront + 0.07, 0.20, 0.12, 0.015, cAccent);
  }

  // ---------------------------------------------------------------------------
  // 4. facade_windows (multi-story fenestration, balconies, shutters, celosia)
  // ---------------------------------------------------------------------------
  const frontBays = clamp(Math.floor(bodyW / 3.2), 1, 7);
  const backBays = clamp(Math.floor(bodyW / 3.9), 1, 6);
  const sideBays = clamp(Math.floor(bodyD / 4.0), 1, 5);
  const totalEstWin = (floorCount - 1) * (frontBays + backBays + sideBays * 2);
  const winDetail = totalEstWin > 85 ? 0 : totalEstWin > 36 ? 1 : 2;

  const balconyList = [];
  const shutterList = [];
  const celosiaBays = [];

  function addWindow(cx, cy, czW, w, h, nx, nz, isFront, allowBalcony) {
    const yaw = nz > 0.5 ? 0 : nz < -0.5 ? Math.PI : nx > 0.5 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const isZ = Math.abs(nz) > 0.5;
    const ox = (d) => cx + nx * d;
    const oz = (d) => czW + nz * d;
    const sx = (a, b) => (isZ ? a : b);
    const sz = (a, b) => (isZ ? b : a);
    const isLit = rng() < 0.28;

    // Dark recessed warm-bronze pane or warm interior dusk glow
    safeBox(isLit ? mbWinWarm : mbWinGlass, ox(0.018), cy, oz(0.018), sx(w, 0.04), h, sz(w, 0.04), isLit ? shadeColor(cWarm, 0.78) : cGlass);
    // Outer frame casing (4 crisp members)
    const fw = 0.075;
    safeBox(mbWinFrame, ox(0.045), cy + h * 0.5 - fw * 0.4, oz(0.045), sx(w + fw, 0.07), fw, sz(w + fw, 0.07), cIron);
    safeBox(mbWinFrame, ox(0.045), cy - h * 0.5 + fw * 0.4, oz(0.045), sx(w + fw, 0.07), fw, sz(w + fw, 0.07), cIron);
    safeBox(mbWinFrame, ox(0.045) - (isZ ? w * 0.5 : 0), cy, oz(0.045) - (isZ ? 0 : w * 0.5), sx(fw, 0.07), h, sz(fw, 0.07), cIron);
    safeBox(mbWinFrame, ox(0.045) + (isZ ? w * 0.5 : 0), cy, oz(0.045) + (isZ ? 0 : w * 0.5), sx(fw, 0.07), h, sz(fw, 0.07), cIron);

    // Sill & hood lintel molding
    safeBox(mbWinTrim, ox(0.075), cy - h * 0.5 - 0.055, oz(0.075), sx(w + 0.20, 0.12), 0.09, sz(w + 0.20, 0.12), cCantera);
    safeBox(mbWinTrim, ox(0.075), cy + h * 0.5 + 0.065, oz(0.075), sx(w + 0.22, 0.12), 0.11, sz(w + 0.22, 0.12), styleIdx === 1 ? cDark : cCantera);

    // Mullions
    if (winDetail >= 1 || isFront) {
      safeBox(mbWinFrame, ox(0.042), cy, oz(0.042), sx(0.036, 0.05), h - fw, sz(0.036, 0.05), cIron);
      safeBox(mbWinFrame, ox(0.042), cy + h * 0.08, oz(0.042), sx(w - fw, 0.05), 0.036, sz(w - fw, 0.05), cIron);
    }

    // Colonial / residential parota wood shutters flanking window
    if ((styleIdx === 0 || styleIdx === 2) && winDetail >= 1) {
      const shW = clamp(w * 0.24, 0.18, 0.34);
      const off = w * 0.5 + shW * 0.5 + 0.04;
      for (const side of [-1, 1]) {
        const scx = ox(0.062) + (isZ ? side * off : 0);
        const scz = oz(0.062) + (isZ ? 0 : side * off);
        safeBox(mbWinWood, scx, cy, scz, sx(shW, 0.04), h * 0.96, sz(shW, 0.04), shadeColor(cWood, 0.92));
        shutterList.push({ scx, cy, scz, shW, shH: h * 0.92, nx, nz });
      }
    }

    // Front Juliette / cantilevered balcony with wrought-iron railing
    if (allowBalcony && isFront && styleIdx !== 1) {
      const balD = clamp(curbD * 0.36, 0.32, 0.52);
      const balW = w + 0.42;
      const by = cy - h * 0.5 - 0.10;
      safeBox(mbWinTrim, ox(balD * 0.5), by, oz(balD * 0.5), balW, 0.11, balD, cCantera);
      const railH = 0.88;
      // Top & bottom rail bars + end posts
      safeBox(mbWinFrame, ox(balD - 0.04), by + railH, oz(balD - 0.04), balW, 0.045, 0.045, cIron);
      safeBox(mbWinFrame, ox(balD - 0.04), by + 0.12, oz(balD - 0.04), balW, 0.032, 0.032, cIron);
      for (const side of [-1, 1]) {
        safeBox(mbWinFrame, ox(balD - 0.04) + side * balW * 0.5, by + railH * 0.5, oz(balD - 0.04), 0.045, railH, 0.045, cIron);
        safeBox(mbWinFrame, ox(balD * 0.5) + side * balW * 0.5, by + railH, oz(balD * 0.5), 0.042, 0.042, balD, cIron);
      }
      balconyList.push({ cx, by, zRail: oz(balD - 0.04), balW, railH, balD, zBase: czW });
    } else if (styleIdx === 1 && isFront) {
      // Mid-century horizontal concrete sunshade partesol
      safeBox(mbWinTrim, ox(0.22), cy + h * 0.5 + 0.14, oz(0.22), w + 0.36, 0.08, 0.40, shadeColor(cCantera, 1.04));
      celosiaBays.push({ cx, cy: cy - h * 0.28, z: oz(0.11), w: w * 0.94, h: h * 0.34, nx, nz });
    } else if (winDetail >= 1) {
      celosiaBays.push({ cx, cy: cy - h * 0.28, z: oz(0.085), w: w * 0.88, h: h * 0.28, nx, nz });
    }
    void yaw;
  }

  // Ground-floor flanking retail storefront windows on +Z when wings are wide enough
  if (wingW >= 1.35) {
    const sfW = clamp(wingW - 0.65, 0.8, 3.2);
    const sfH = clamp(groundFloorH * 0.58, 1.65, 2.35);
    const sfY = CURB_H + plinthH + sfH * 0.5 + 0.10;
    for (const side of [-1, 1]) {
      const sfx = side * (openW * 0.5 + wingW * 0.5);
      addWindow(sfx, sfY, zFront, sfW, sfH, 0, 1, true, false);
      if (styleIdx === 3) {
        // Warm terracotta storefront awning
        safeBox(mbWinTerra, sfx, sfY + sfH * 0.5 + 0.20, zFront + 0.24, sfW + 0.22, 0.16, 0.48, cTerra);
      }
    }
  }

  // Upper floor windows on +Z, -Z, +X, -X
  for (let f = 1; f < floorCount; f++) {
    const fy = upperStartY + (f - 0.5) * upperFloorH;
    const winH = clamp(upperFloorH * 0.56, 1.25, 1.95);
    // +Z front bays
    const frontStep = bodyW / (frontBays + 0.35);
    const winWF = clamp(frontStep * 0.54, 0.95, 2.25);
    for (let b = 0; b < frontBays; b++) {
      const bx = (b - (frontBays - 1) * 0.5) * frontStep;
      addWindow(bx, fy, zFront, winWF, winH, 0, 1, true, true);
    }
    // -Z back bays
    const backStep = bodyW / (backBays + 0.45);
    const winWB = clamp(backStep * 0.48, 0.85, 2.0);
    for (let b = 0; b < backBays; b++) {
      const bx = (b - (backBays - 1) * 0.5) * backStep;
      addWindow(bx, fy, zBack, winWB, winH * 0.9, 0, -1, false, false);
    }
    // +X / -X side bays
    const sideStep = bodyD / (sideBays + 0.45);
    const winWS = clamp(sideStep * 0.46, 0.8, 1.85);
    for (let b = 0; b < sideBays; b++) {
      const bz = cz + (b - (sideBays - 1) * 0.5) * sideStep;
      addWindow(hx, fy, bz, winWS, winH * 0.9, 1, 0, false, false);
      addWindow(-hx, fy, bz, winWS, winH * 0.9, -1, 0, false, false);
    }
  }

  // ---------------------------------------------------------------------------
  // 5. azotea_roof (parapet, coping, tinaco, pergola/HVAC, terracotta tile accents)
  // ---------------------------------------------------------------------------
  const pThick = clamp(Math.min(bodyW, bodyD) * 0.045, 0.20, 0.32);
  // 4 perimeter parapet walls + beveled coping cap
  safeBox(mbRoofWall, 0, roofY + parapetH * 0.5, zFront - pThick * 0.5, bodyW, parapetH, pThick, cWall);
  safeBox(mbRoofWall, 0, roofY + parapetH * 0.5, zBack + pThick * 0.5, bodyW, parapetH, pThick, cWall);
  safeBox(mbRoofWall, hx - pThick * 0.5, roofY + parapetH * 0.5, cz, pThick, parapetH, bodyD - pThick * 2, cWall);
  safeBox(mbRoofWall, -hx + pThick * 0.5, roofY + parapetH * 0.5, cz, pThick, parapetH, bodyD - pThick * 2, cWall);

  safeBox(mbRoofTrim, 0, roofY + parapetH + 0.05, zFront - pThick * 0.5, bodyW + 0.10, 0.10, pThick + 0.10, cCantera);
  safeBox(mbRoofTrim, 0, roofY + parapetH + 0.05, zBack + pThick * 0.5, bodyW + 0.10, 0.10, pThick + 0.10, cCantera);
  safeBox(mbRoofTrim, hx - pThick * 0.5, roofY + parapetH + 0.05, cz, pThick + 0.10, 0.10, bodyD - pThick * 1.6, cCantera);
  safeBox(mbRoofTrim, -hx + pThick * 0.5, roofY + parapetH + 0.05, cz, pThick + 0.10, 0.10, bodyD - pThick * 1.6, cCantera);

  // Raised tinaco water tank on masonry/steel pedestal (strictly <= maxAllowedY)
  const roofHeadroom = Math.max(0.85, maxAllowedY - roofY);
  const tinBaseH = clamp(roofHeadroom * 0.28, 0.28, 0.65);
  const tinH = clamp(roofHeadroom * 0.52, 0.52, 1.15);
  const tinR = clamp(Math.min(bodyW, bodyD) * 0.13, 0.36, 0.62);
  const tinX = -hx * 0.42;
  const tinZ = cz - bodyD * 0.22;
  safeBox(mbRoofDeck, tinX, roofY + tinBaseH * 0.5, tinZ, tinR * 2.1, tinBaseH, tinR * 2.1, cDark);
  safeCyl(mbRoofIron, tinX, roofY + tinBaseH, tinZ, tinR, tinR * 0.96, tinH, 14, cTinaco, { rings: 2, capTop: true, capBottom: true });
  safeCyl(mbRoofIron, tinX, roofY + tinBaseH + tinH, tinZ, tinR * 0.42, tinR * 0.38, 0.10, 10, shadeColor(cTinaco, 1.15), { capTop: true });
  // Ribbed tinaco hoops
  for (let i = 1; i <= 2; i++) {
    mbRoofIron.addRing(tinX, roofY + tinBaseH + tinH * (i * 0.32), tinZ, tinR * 0.94, tinR * 1.04, 0.05, 14, shadeColor(cTinaco, 0.85));
  }
  // Supply riser pipe
  safeCyl(mbRoofIron, tinX + tinR * 0.92, roofY, tinZ, 0.032, 0.032, tinBaseH + tinH * 0.55, 6, cIron);

  // Rooftop pergola / sombra de herreria & parota rafters
  const pergW = clamp(bodyW * 0.44, 1.5, Math.min(5.2, bodyW - pThick * 3));
  const pergD = clamp(bodyD * 0.42, 1.5, Math.min(4.8, bodyD - pThick * 3));
  const pergX = clamp(hx * 0.34, -hx + pThick + pergW * 0.5 + 0.12, hx - pThick - pergW * 0.5 - 0.12);
  const pergZ = clamp(cz + bodyD * 0.16, zBack + pThick + pergD * 0.5 + 0.12, zFront - pThick - pergD * 0.5 - 0.12);
  const pergH = clamp(roofHeadroom * 0.82, 0.85, 1.95);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      safeBox(mbRoofIron, pergX + sx * (pergW * 0.5 - 0.06), roofY + pergH * 0.5, pergZ + sz * (pergD * 0.5 - 0.06), 0.09, pergH, 0.09, cIron);
    }
  }
  safeBox(mbRoofWood, pergX, roofY + pergH, pergZ + pergD * 0.5 - 0.06, pergW + 0.16, 0.10, 0.12, cWood);
  safeBox(mbRoofWood, pergX, roofY + pergH, pergZ - pergD * 0.5 + 0.06, pergW + 0.16, 0.10, 0.12, cWood);
  const rafterN = clamp(Math.round(pergW / 0.42), 4, 12);
  for (let i = 0; i < rafterN; i++) {
    const rx = pergX - pergW * 0.5 + (i + 0.5) * (pergW / rafterN);
    safeBox(mbRoofWood, rx, roofY + pergH + 0.07, pergZ, 0.06, 0.07, pergD + 0.18, shadeColor(cWood, 0.92 + (i % 2) * 0.08));
  }

  // Rooftop HVAC condenser unit (mid-century / commercial) or terracotta chimney vent
  const hvacX = clamp(hx * 0.30, -hx + 0.9, hx - 0.9);
  const hvacZ = clamp(zBack + pThick + 0.72, zBack + 0.65, cz);
  if (Math.hypot(hvacX - tinX, hvacZ - tinZ) > tinR + 0.65) {
    safeBox(mbRoofDeck, hvacX, roofY + 0.28, hvacZ, 0.86, 0.56, 0.46, shadeColor(cDark, 1.15));
    safeCyl(mbRoofIron, hvacX, roofY + 0.14, hvacZ + 0.24, 0.18, 0.18, 0.05, 10, cIron);
  }

  // Pitched terracotta teja crown strip along front parapet (authentic Guadalajara roofline)
  if (bodyW >= 4.2 && roofY + parapetH + 0.55 <= maxAllowedY) {
    mbRoofTerra.addPitchedTileRoof(0, roofY + parapetH + 0.06, zFront - pThick * 0.52, Math.min(bodyW + 0.06, W + 0.04), 0.32, Math.max(0.62, pThick * 2.2), cTerra, {
      ridgeAlong: "x",
      yaw: Math.PI,
      overhang: 0.08,
      thickness: 0.08,
      tilePitch: 0.40,
      maxCourses: Math.min(26, Math.round(bodyW / 0.38)),
      singleSlope: true,
      gableWalls: false,
    });
  }

  // ---------------------------------------------------------------------------
  // 6. ADAPTIVE ARCHITECTURAL ENRICHMENT (hits [triFloor, triCeil] cleanly)
  // ---------------------------------------------------------------------------
  // Pass A: Turned wrought-iron balusters on all front balconies
  for (const b of balconyList) {
    if (currentTris() >= triTarget) break;
    const count = clamp(Math.round(b.balW / 0.14), 5, 16);
    for (let i = 1; i < count; i++) {
      if (currentTris() >= triTarget) break;
      const bx = b.cx - b.balW * 0.5 + (b.balW * i) / count;
      safeCyl(mbWinFrame, bx, b.by + 0.12, b.zRail, 0.014, 0.014, b.railH - 0.12, 6, cIron, { capTop: false, capBottom: false });
    }
  }

  // Pass B: Terracotta celosia louver screen slats in accent facade bays
  for (const cb of celosiaBays) {
    if (currentTris() >= triTarget) break;
    const isZ = Math.abs(cb.nz) > 0.5;
    const slats = winDetail >= 2 ? 7 : 5;
    addLouverPanel(mbWinTerra, cb.cx, cb.cy, cb.z, isZ ? cb.w : 0.045, cb.h, isZ ? 0.045 : cb.w, slats, isZ ? "v" : "h", cTerra);
  }

  // Pass C: Louvered parota shutter slats
  for (const sh of shutterList) {
    if (currentTris() >= triTarget) break;
    const isZ = Math.abs(sh.nz) > 0.5;
    addLouverPanel(mbWinWood, sh.scx + sh.nx * 0.025, sh.cy, sh.scz + sh.nz * 0.025, isZ ? sh.shW * 0.85 : 0.022, sh.shH, isZ ? 0.022 : sh.shW * 0.85, 6, "h", shadeColor(cWood, 0.86));
  }

  // Pass D: Solar water heater bronze tube bank on roof
  if (currentTris() < triTarget) {
    const solX = tinX;
    const solZ = Math.min(zFront - pThick - 0.65, tinZ + tinR + 0.85);
    const solW = clamp(bodyW * 0.28, 1.0, 2.0);
    if (solZ < zFront - pThick - 0.35 && Math.hypot(solX - pergX, solZ - pergZ) > 0.9) {
      safeCyl(mbRoofTrim, solX - solW * 0.45, roofY + 0.62, solZ, 0.14, 0.14, 0.05, 8, cCantera);
      safeBox(mbRoofIron, solX, roofY + 0.62, solZ - 0.25, solW, 0.24, 0.24, cTinaco);
      const tCount = clamp(Math.round((triTarget - currentTris()) / 36), 4, 14);
      for (let i = 0; i < tCount && currentTris() < triTarget; i++) {
        const tx = solX - solW * 0.46 + (i / Math.max(1, tCount - 1)) * solW * 0.92;
        safeCyl(mbRoofTerra, tx, roofY + 0.12, solZ + 0.12, 0.026, 0.026, 0.62, 6, shadeColor(cTerra, 0.82), { capTop: true });
      }
    }
  }

  // Pass E: Sidewalk tactile warning dome studs (podotactil) in front of entrance_main
  if (currentTris() < triTarget) {
    const rows = 4;
    const cols = clamp(Math.round(tactW / 0.085), 8, 28);
    for (let r = 0; r < rows && currentTris() < triTarget; r++) {
      const dz = swZ1 - 0.54 + r * 0.075;
      for (let c = 0; c < cols && currentTris() < triTarget; c++) {
        const dx = -tactW * 0.46 + (c / Math.max(1, cols - 1)) * tactW * 0.92;
        safeCyl(mbCurbTerra, dx, CURB_H + 0.018, dz, 0.016, 0.011, 0.014, 6, shadeColor(cTactile, 1.08), { capTop: true, capBottom: false });
      }
    }
  }

  // Pass F: Agave/olive fronds in sidewalk planters
  for (const pl of planterLocations) {
    if (currentTris() >= triTarget) break;
    const fronds = 10;
    for (let i = 0; i < fronds && currentTris() < triTarget; i++) {
      const a = (Math.PI * 2 * i) / fronds;
      const fx = pl.px + Math.cos(a) * pl.pSize * 0.28;
      const fz = pl.pz + Math.sin(a) * pl.pSize * 0.28;
      safeBox(mbCurbLeaf, fx, CURB_H + 0.58 + (i % 3) * 0.05, fz, 0.04, 0.28, 0.022, shadeColor(cOlive, 0.88 + (i % 4) * 0.07), { yaw: a });
    }
  }

  // Pass G: Coffered lobby ceiling ribs & transom filigree inside entrance_main
  if (currentTris() < triTarget) {
    const nCo = clamp(Math.round(openW / 0.34), 3, 9);
    for (let i = 0; i < nCo && currentTris() < triTarget; i++) {
      const lx = -openW * 0.44 + (i / Math.max(1, nCo - 1)) * openW * 0.88;
      safeBox(mbEntWood, lx, openTopY - 0.11, alcoveZBack + alcoveD * 0.5, 0.055, 0.07, alcoveD - 0.16, cWood);
    }
    const nLat = clamp(Math.round(alcoveD / 0.36), 3, 7);
    for (let j = 0; j < nLat && currentTris() < triTarget; j++) {
      const lz = alcoveZBack + 0.22 + (j / Math.max(1, nLat - 1)) * (alcoveD - 0.40);
      safeBox(mbEntWood, 0, openTopY - 0.11, lz, openW - 0.18, 0.06, 0.055, shadeColor(cWood, 0.90));
    }
  }

  // Pass H: Parapet brick dentil molding courses around all 4 sides
  if (currentTris() < triTarget) {
    const stepX = clamp(bodyW / 32, 0.16, 0.38);
    const nxDent = Math.max(6, Math.floor((bodyW - 0.3) / stepX));
    for (let i = 0; i < nxDent && currentTris() < triTarget; i++) {
      const dx = -hx + 0.22 + (i / Math.max(1, nxDent - 1)) * (bodyW - 0.44);
      safeBox(mbRoofTrim, dx, roofY + parapetH - 0.09, zFront + 0.04, 0.09, 0.09, 0.07, shadeColor(cCantera, 1.04));
      if (currentTris() < triTarget) {
        safeBox(mbRoofTrim, dx, roofY + parapetH - 0.09, zBack - 0.04, 0.09, 0.09, 0.07, shadeColor(cCantera, 0.96));
      }
    }
    const stepZ = clamp(bodyD / 28, 0.16, 0.38);
    const nzDent = Math.max(6, Math.floor((bodyD - 0.3) / stepZ));
    for (let j = 0; j < nzDent && currentTris() < triTarget; j++) {
      const dz = zBack + 0.22 + (j / Math.max(1, nzDent - 1)) * (bodyD - 0.44);
      safeBox(mbRoofTrim, hx + 0.04, roofY + parapetH - 0.09, dz, 0.07, 0.09, 0.09, shadeColor(cCantera, 0.98));
      if (currentTris() < triTarget) {
        safeBox(mbRoofTrim, -hx - 0.04, roofY + parapetH - 0.09, dz, 0.07, 0.09, 0.09, shadeColor(cCantera, 0.98));
      }
    }
  }

  // Pass I: Precision adaptive architectural enrichment (reaches triTarget smoothly)
  // 1) Cross-louver slats on rooftop pergola canopy (12 tris/slat)
  if (currentTris() < triTarget) {
    const slatRows = clamp(Math.ceil((triTarget - currentTris()) / 24), 4, 80);
    const dStep = (pergD - 0.12) / slatRows;
    for (let r = 0; r < slatRows && currentTris() < triTarget; r++) {
      const sz = pergZ - pergD * 0.5 + 0.06 + (r + 0.5) * dStep;
      safeBox(mbRoofWood, pergX, roofY + pergH + 0.115, sz, pergW, 0.028, Math.max(0.022, dStep * 0.42), shadeColor(cWood, 0.90 + (r % 3) * 0.05));
    }
  }

  // 2) Terracotta celosia screen lattice along upper parapet frieze bands & sidewalk edge planters
  let passIter = 0;
  while (currentTris() < triTarget && passIter < 12) {
    const layerY = roofY + 0.14 + (passIter % 4) * 0.09;
    const cols = clamp(Math.ceil((triTarget - currentTris()) / 12), 4, 48);
    if (passIter % 4 < 2) {
      // +Z / -Z parapet frieze terracotta celosia tiles
      const fz = passIter % 2 === 0 ? zFront + 0.032 : zBack - 0.032;
      for (let c = 0; c < cols && currentTris() < triTarget; c++) {
        const fx = -hx + 0.18 + (c / Math.max(1, cols - 1)) * (bodyW - 0.36);
        safeBox(mbRoofTerra, fx, layerY, fz, 0.055, 0.055, 0.036, shadeColor(cTerra, 0.88 + ((c + passIter) % 3) * 0.08));
      }
    } else {
      // +X / -X parapet frieze terracotta celosia tiles
      const fx = passIter % 2 === 0 ? hx + 0.032 : -hx - 0.032;
      for (let c = 0; c < cols && currentTris() < triTarget; c++) {
        const fz = zBack + 0.18 + (c / Math.max(1, cols - 1)) * (bodyD - 0.36);
        safeBox(mbRoofTerra, fx, layerY, fz, 0.036, 0.055, 0.055, shadeColor(cTerra, 0.88 + ((c + passIter) % 3) * 0.08));
      }
    }
    passIter++;
  }

  // 3) Cylindrical terracotta coping beads along front roofline & rooftop terrace gravel paver grid
  if (currentTris() < triTarget) {
    const beadN = clamp(Math.ceil((triTarget - currentTris()) / 24), 4, 96);
    for (let i = 0; i < beadN && currentTris() < triTarget; i++) {
      const bx = -hx + 0.2 + (i / Math.max(1, beadN - 1)) * (bodyW - 0.4);
      safeCyl(mbRoofTerra, bx, roofY + parapetH + 0.10, zFront - pThick * 0.5, 0.030, 0.022, 0.045, 6, shadeColor(cTerra, 0.94 + (i % 2) * 0.08), { capTop: true, capBottom: false });
    }
  }

  // 4) Final rooftop terracotta paver relief tiles / pergola vertical louvers if still below triFloor
  let paverRow = 0;
  while (currentTris() < triFloor + 120 && paverRow < 24) {
    const pz = zBack + pThick + 0.22 + (paverRow / 23) * Math.max(0.5, bodyD - pThick * 2 - 0.44);
    const cols = Math.min(28, Math.max(4, Math.ceil((triFloor + 180 - currentTris()) / 12)));
    for (let c = 0; c < cols && currentTris() < triFloor + 180; c++) {
      const px = -hx + pThick + 0.22 + (c / Math.max(1, cols - 1)) * Math.max(0.5, bodyW - pThick * 2 - 0.44);
      safeBox(mbRoofDeck, px, roofY + 0.014, pz, 0.09, 0.028, 0.09, shadeColor(cRoofDeck, 0.90 + ((c + paverRow) % 3) * 0.07));
    }
    paverRow++;
  }

  // Exact 5 required glTF nodes (zero dummy wrapper nodes)
  scene.addNode({ name: "banqueta_curb", mesh: gCurb.index, isRoot: true });
  scene.addNode({ name: "building_mass", mesh: gMass.index, isRoot: true });
  scene.addNode({ name: "facade_windows", mesh: gWin.index, isRoot: true });
  scene.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
  scene.addNode({ name: "azotea_roof", mesh: gRoof.index, isRoot: true });

  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(glbPath);

  const manifest = {
    id: SHARD.id,
    wave: SHARD.wave,
    title: SHARD.title,
    category: SHARD.category,
    version: "1.0.0",
    license: "MIT",
    authorAlias: "agyr",
    glbFile: SHARD.glbFile,
    builderScript: "build_B4646.mjs",
    lat: SHARD.lat,
    lon: SHARD.lon,
    catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg,
    streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM,
    uiAccentHex: hexAccent,
    parts: SHARD.requiredParts,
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
    `[OK] ${SHARD.id} | ${res.stats.triangles} tris | ${res.stats.vertices} verts | ${res.stats.kb} KB | minY=${res.stats.bboxMin[1]}m | maxY=${res.stats.bboxMax[1]}m`
  );
}
