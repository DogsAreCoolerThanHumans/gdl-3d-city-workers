#!/usr/bin/env node
// Procedural glTF 2.0 builder — B7777 (MIT License)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {
  "id": "B7777",
  "wave": 26,
  "category": "block",
  "title": "Bloque Real Vallarta Calle Sebastian Bach #1277",
  "lat": 20.666211,
  "lon": -103.427562,
  "catedralOffsetM": [
    -8323.6,
    0,
    1163.5
  ],
  "yawDeg": 170.8,
  "streetFrontAzimuthDeg": 170.8,
  "targetTris": {
    "min": 6500,
    "max": 32000
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 18.3,
    "heightY": 10.6,
    "depthZ": 14.2
  },
  "uiAccentHex": "#D8914E",
  "paletteHexes": [
    "#EDE4D7",
    "#D49B63",
    "#524940",
    "#C46E42",
    "#F4ECE0"
  ],
  "requiredParts": [
    "banqueta_018m_curb",
    "primary_building_mass",
    "street_facade_windows",
    "entrance_main",
    "azotea_roof_parapet"
  ],
  "deliveryDir": "deliveries/B7777_real_vallarta_calle_sebastian_bach_1277",
  "glbFile": "B7777_real_vallarta_calle_sebastian_bach_1277.glb"
};

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h || 1337;
}
function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function sanitizeHex(hex, fallback = "#C98548") {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return fallback;
  let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  if (b > r + 25 && b > 90) b = Math.min(b, Math.max(0, r + 18));
  if (g > 135 && b > 135 && r < 95) { g = Math.min(g, 130); b = Math.min(b, 120); }
  return "#" + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}
const lin = (hex, f = 1.0) => shadeColor(hexToLinear(sanitizeHex(hex)), f);
const box = (mb, cx, cy, cz, sx, sy, sz, col, opts) => {
  if (sx >= 0.008 && sy >= 0.008 && sz >= 0.008) mb.addBox(cx, cy, cz, sx, sy, sz, col, opts);
};
const cyl = (mb, cx, y0, cz, r0, r1, h, segs, col, opts) => {
  if (h >= 0.01 && r0 >= 0.006 && r1 >= 0.006) mb.addCylinder(cx, y0, cz, r0, r1, h, Math.max(4, segs), col, opts);
};
function pickArchetype(title) {
  const t = String(title || "").toLowerCase();
  if (t.includes("galerias") || t.includes("sanzio")) return "galerias";
  if (t.includes("vallarta moderno") || t.includes("av. vallarta")) return "vallarta";
  if (t.includes("patria") || t.includes("arbolada")) return "patria";
  if (t.includes("lazaro cardenas") || t.includes("chapalita")) return "chapalita";
  return "tapatia";
}
function countTris(scene) {
  let n = 0;
  for (const g of scene.meshGroups) for (const p of g.primitives) n += p.triangleCount;
  return n;
}
function addPunchWindow(wp, u, y0, w, h, zWall, s, axis, colCantera, colMetal, colGlass) {
  const isZ = axis === "z", cy = y0 + h * 0.5;
  const put = (mb, uu, yy, nn, su, sy, sn, col, o) =>
    isZ ? box(mb, uu, yy, zWall + s * nn, su, sy, sn, col, o) : box(mb, zWall + s * nn, yy, uu, sn, sy, su, col, o);
  put(wp.metal, u, cy, 0.032, w, h, 0.045, shadeColor(colGlass, 0.34), { aoStrength: 0.44 });
  put(wp.glass, u, cy, 0.068, w - 0.08, h - 0.08, 0.022, colGlass, { extraAO: 0.94 });
  put(wp.metal, u, cy, 0.095, 0.045, h - 0.06, 0.045, colMetal);
  put(wp.trim, u, y0 - 0.055, 0.13, w + 0.24, 0.10, 0.24, shadeColor(colCantera, 1.04));
  put(wp.trim, u, y0 + h + 0.055, 0.11, w + 0.20, 0.10, 0.20, colCantera);
}
function addFrontWindow(wp, cfg) {
  const { x, y0, w, h, zWall, colCantera, colMetal, colGlass, colWood, colAccent, colStucco,
    hasBalcony, balconyOut, railStyle, louver, corbels, hoodProj, sideFins, shadeScale, lean } = cfg;
  const cy = y0 + h * 0.5;
  const put = (mb, u, yy, nn, su, sy, sn, col, o) => box(mb, u, yy, zWall + nn, su, sy, sn, col, o);
  put(wp.metal, x, cy, 0.025, w, h, 0.03, shadeColor(colGlass, 0.32), { aoStrength: 0.45 });
  if (!lean && shadeScale > 0.08) {
    const bh = h * clamp(shadeScale, 0.18, 0.48);
    put(wp.trim, x, y0 + h - bh * 0.5 - 0.04, 0.042, w - 0.08, bh, 0.018, shadeColor(colStucco, 0.74), { extraAO: 0.8 });
  }
  put(wp.glass, x, cy, 0.068, w - 0.06, h - 0.06, 0.022, colGlass, { extraAO: 0.94 });
  const ft = 0.065, fd = 0.075;
  put(wp.metal, x - (w - ft) * 0.5, cy, 0.095, ft, h, fd, colMetal);
  put(wp.metal, x + (w - ft) * 0.5, cy, 0.095, ft, h, fd, colMetal);
  if (!lean) {
    put(wp.metal, x, y0 + ft * 0.5, 0.095, w, ft, fd, colMetal);
    put(wp.metal, x, y0 + h - ft * 0.5, 0.095, w, ft, fd, colMetal);
  }
  put(wp.metal, x, cy, 0.10, 0.042, h - ft, 0.048, shadeColor(colMetal, 1.08));
  if (h >= 1.75) put(wp.metal, x, y0 + h * 0.68, 0.10, w - ft, 0.038, 0.045, shadeColor(colMetal, 1.08));

  const jt = 0.14, jd = 0.21;
  put(wp.trim, x - w * 0.5 - jt * 0.45, cy, jd * 0.5, jt, h + 0.10, jd, colCantera);
  put(wp.trim, x + w * 0.5 + jt * 0.45, cy, jd * 0.5, jt, h + 0.10, jd, colCantera);
  if (!hasBalcony) {
    put(wp.trim, x, y0 - 0.06, 0.15, w + jt * 2.2, 0.11, 0.30, shadeColor(colCantera, 1.04));
    if (!lean) put(wp.accent, x, y0 - 0.135, 0.11, w + jt * 1.4, 0.05, 0.20, shadeColor(colAccent, 0.90));
    if (corbels && !lean) {
      put(wp.trim, x - w * 0.40, y0 - 0.20, 0.11, 0.11, 0.14, 0.20, shadeColor(colCantera, 0.86));
      put(wp.trim, x + w * 0.40, y0 - 0.20, 0.11, 0.11, 0.14, 0.20, shadeColor(colCantera, 0.86));
    }
  }
  const hp = hoodProj ?? 0.30;
  put(wp.trim, x, y0 + h + 0.08, hp * 0.5, w + jt * 2.4, 0.14, hp, shadeColor(colCantera, 1.06));
  if (!lean) put(wp.accent, x, y0 + h + 0.18, hp * 0.55, w + jt * 2.7, 0.055, hp + 0.06, shadeColor(colAccent, 0.92));

  if (sideFins && !lean) {
    for (const dir of [-1, 1]) put(wp.wood, x + dir * (w * 0.5 + jt + 0.06), cy, 0.16, 0.055, h + 0.06, 0.21, colWood);
  }
  if (louver === "hood" && w >= 1.2) {
    const slats = lean ? 2 : 3;
    for (let k = 0; k < slats; k++) put(wp.wood, x, y0 + h - 0.06 - k * 0.14, 0.22, w - 0.04, 0.028, 0.17, shadeColor(colWood, 0.94 + k * 0.04));
  } else if (louver === "side" && h >= 1.4 && !lean) {
    for (let k = 0; k < 3; k++) put(wp.wood, x - w * 0.5 + 0.22, y0 + 0.28 + (k * (h - 0.56)) / 2, 0.18, 0.34, 0.028, 0.14, shadeColor(colWood, 0.92));
  }

  if (hasBalcony && balconyOut >= 0.45) {
    const bw = w + 0.68, slabH = 0.16, railH = 0.96, rZ = balconyOut - 0.06;
    put(wp.trim, x, y0 - slabH * 0.5, balconyOut * 0.5, bw, slabH, balconyOut, shadeColor(colCantera, 0.96));
    put(wp.metal, x, y0 + railH, rZ, bw - 0.06, 0.055, 0.065, colMetal);
    put(wp.metal, x, y0 + 0.08, rZ, bw - 0.06, 0.04, 0.05, colMetal);
    put(wp.metal, x - (bw - 0.10) * 0.5, y0 + railH * 0.5, balconyOut * 0.5, 0.05, railH, balconyOut - 0.10, shadeColor(colMetal, 0.92));
    put(wp.metal, x + (bw - 0.10) * 0.5, y0 + railH * 0.5, balconyOut * 0.5, 0.05, railH, balconyOut - 0.10, shadeColor(colMetal, 0.92));
    if (!lean) {
      put(wp.accent, x, y0 - slabH - 0.025, balconyOut * 0.52, bw + 0.06, 0.05, balconyOut + 0.05, shadeColor(colAccent, 0.88));
      put(wp.trim, x - bw * 0.38, y0 - slabH - 0.10, balconyOut * 0.42, 0.15, 0.18, balconyOut * 0.76, shadeColor(colCantera, 0.84));
      put(wp.trim, x + bw * 0.38, y0 - slabH - 0.10, balconyOut * 0.42, 0.15, 0.18, balconyOut * 0.76, shadeColor(colCantera, 0.84));
    }
    if (railStyle === "glass") {
      put(wp.glass, x, y0 + railH * 0.52, rZ, bw - 0.22, railH - 0.18, 0.025, shadeColor(colGlass, 1.18), { extraAO: 0.95 });
    } else if (railStyle === "horiz") {
      const bars = lean ? 2 : 3;
      for (let b = 1; b <= bars; b++) put(wp.metal, x, y0 + 0.12 + (b * 0.72) / (bars + 1), rZ, bw - 0.14, 0.028, 0.036, shadeColor(colMetal, 1.05));
    } else {
      const pickets = lean ? 4 : clamp(Math.floor(bw / 0.32), 5, 7);
      for (let p = 0; p <= pickets; p++) {
        const pu = x - (bw - 0.22) * 0.5 + ((bw - 0.22) * p) / pickets;
        put(wp.metal, pu, y0 + railH * 0.52, rZ, 0.03, railH - 0.12, 0.03, shadeColor(colMetal, 0.95 + (p % 2) * 0.1));
      }
      if (railStyle === "barragan") put(wp.accent, x, y0 + railH * 0.52, rZ + 0.012, bw - 0.22, 0.04, 0.025, colAccent);
    }
    if (!lean && bw >= 2.2) {
      put(wp.accent, x + bw * 0.28, y0 + 0.16, rZ - 0.18, 0.52, 0.26, 0.20, shadeColor(colAccent, 0.92));
    }
  }
}

export function build() {
  const rng = makeRng(hashSeed(SHARD.id + "|" + SHARD.title + "|" + SHARD.paletteHexes.join(",")));
  const W = Number(SHARD.dimensionsM.widthX), H = Number(SHARD.dimensionsM.heightY), D = Number(SHARD.dimensionsM.depthZ);
  const archetype = pickArchetype(SHARD.title);
  const pal = (SHARD.paletteHexes || []).map((c) => sanitizeHex(c));

  const colStucco = lin(pal[0] || "#EFE7DB", 0.96 + rng() * 0.05);
  const colStuccoAlt = lin(pal[0] || "#EFE7DB", 0.87 + rng() * 0.04);
  const colTrimWarm = lin(pal[1] || "#D49B63", 0.92);
  const colMetal = lin(pal[2] || "#4E463E", 0.92);
  const colAccent = lin(pal[3] || "#B86B3B", 0.96);
  const colCantera = lin(pal[4] || "#F5EEE3", 0.94);
  const colConcrete = lin("#B6ACA0", 0.96), colConcreteDark = lin("#766D63", 0.90);
  const colTactile = lin("#C88A3B", 0.98), colGlass = lin("#4A3B2F", 0.92);
  const colWood = lin("#8A5634", 0.96), colRoofMem = lin(archetype === "patria" ? "#8E4331" : "#964935", 0.94);
  const colTank = lin(rng() > 0.45 ? "#B8A589" : "#3E362E", 0.94);
  const colSteelRoof = lin("#7A7065", 0.96), colSolarTube = lin("#2E2621", 0.95);
  const colLeafA = lin("#4B6633", 0.95), colLeafB = lin("#5E783B", 0.92), colSoil = lin("#473526", 0.88);
  const colLantern = lin("#FFBC5E", 1.0), colUiAccent = lin(SHARD.uiAccentHex || "#D8914E", 0.95);

  const scene = new GltfSceneBuilder(SHARD.id + "_" + archetype);
  const mSidewalk = scene.addMaterial("Sidewalk_Concrete", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mStucco = scene.addMaterial("Stucco_Primary", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const mCantera = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.82, metallicFactor: 0.02 });
  const mAccent = scene.addMaterial("Accent_Terracotta", { roughnessFactor: 0.78, metallicFactor: 0.02 });
  const mMetal = scene.addMaterial("Herreria_Metal", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mGlass = scene.addMaterial("Window_Glass", { roughnessFactor: 0.14, metallicFactor: 0.25 });
  const mWood = scene.addMaterial("Cedar_Wood", { roughnessFactor: 0.62, metallicFactor: 0.04 });
  const mGlow = scene.addMaterial("Warm_Lantern_Glow", { roughnessFactor: 0.32, metallicFactor: 0.0, emissiveFactor: [0.85, 0.50, 0.16] });
  const mRoofHw = scene.addMaterial("Rooftop_Hardware", { roughnessFactor: 0.46, metallicFactor: 0.48 });
  const mFoliage = scene.addMaterial("Urban_Foliage", { roughnessFactor: 0.85, metallicFactor: 0.0 });

  const gCurb = scene.createMeshGroup("banqueta_018m_curb");
  const gMass = scene.createMeshGroup("primary_building_mass");
  const gWin = scene.createMeshGroup("street_facade_windows");
  const gEnt = scene.createMeshGroup("entrance_main");
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");

  const curbConc = gCurb.addPrimitive(mSidewalk, "curb_concrete"), curbTrim = gCurb.addPrimitive(mAccent, "curb_tactile");
  const curbMetal = gCurb.addPrimitive(mMetal, "curb_hardware"), curbWood = gCurb.addPrimitive(mWood, "curb_tree_wood");
  const curbLeaf = gCurb.addPrimitive(mFoliage, "curb_foliage"), curbGlow = gCurb.addPrimitive(mGlow, "curb_lamp_glow");

  const massStucco = gMass.addPrimitive(mStucco, "mass_stucco"), massCantera = gMass.addPrimitive(mCantera, "mass_cantera");
  const massAccent = gMass.addPrimitive(mAccent, "mass_accent"), massWood = gMass.addPrimitive(mWood, "mass_wood");
  const massMetal = gMass.addPrimitive(mMetal, "mass_metal");

  const winPrims = {
    glass: gWin.addPrimitive(mGlass, "win_glass"), metal: gWin.addPrimitive(mMetal, "win_metal"),
    trim: gWin.addPrimitive(mCantera, "win_trim"), wood: gWin.addPrimitive(mWood, "win_wood"),
    accent: gWin.addPrimitive(mAccent, "win_accent"),
  };

  const entCantera = gEnt.addPrimitive(mCantera, "ent_cantera"), entStucco = gEnt.addPrimitive(mStucco, "ent_lobby");
  const entWood = gEnt.addPrimitive(mWood, "ent_wood"), entMetal = gEnt.addPrimitive(mMetal, "ent_metal");
  const entGlass = gEnt.addPrimitive(mGlass, "ent_glass"), entAccent = gEnt.addPrimitive(mAccent, "ent_accent");
  const entGlow = gEnt.addPrimitive(mGlow, "ent_glow"), entLeaf = gEnt.addPrimitive(mFoliage, "ent_leaf");

  const roofMem = gRoof.addPrimitive(mAccent, "roof_membrane"), roofStucco = gRoof.addPrimitive(mStucco, "roof_parapet");
  const roofTrim = gRoof.addPrimitive(mCantera, "roof_coping"), roofHw = gRoof.addPrimitive(mRoofHw, "roof_hardware");
  const roofMetal = gRoof.addPrimitive(mMetal, "roof_metal"), roofWood = gRoof.addPrimitive(mWood, "roof_pergola");

  const curbH = 0.18;
  const sidewalkOut = clamp(D * 0.115, 1.35, 1.72);
  const bW = Math.max(7.2, Number((W - 0.14).toFixed(3)));
  const bD = Math.max(8.8, Number((D - 0.22).toFixed(3)));
  const halfW = bW * 0.5, totalLotD = bD + sidewalkOut;
  const backZ = Number((-totalLotD * 0.5).toFixed(4));
  const frontZ = Number((backZ + bD).toFixed(4));
  const curbZ = Number((frontZ + sidewalkOut).toFixed(4));
  const lotCenterZ = (backZ + frontZ) * 0.5;
  const swHalfX = halfW + 0.22, swW = swHalfX * 2;

  const stories = clamp(Math.round((H - 0.7) / 3.25), 2, 6);
  const leanMode = stories >= 5 || (stories === 4 && bW >= 15.0);
  const medLean = stories >= 4 || (stories === 3 && bW >= 16.0);
  const parapetH = clamp(0.56 + rng() * 0.22, 0.56, 0.78);
  const wallTop = Number((H - parapetH).toFixed(3));
  const gfH = clamp(stories === 2 ? 3.74 : 3.84 + rng() * 0.14, 3.72, 4.00);
  const gfTop = Number((curbH + gfH).toFixed(3));
  const upperFloors = Math.max(1, stories - 1);
  const floorH = (wallTop - gfTop) / upperFloors;

  const doorW = Number(clamp(bW * 0.28, 2.58, 3.44).toFixed(3));
  const jambW = 0.20, roughW = doorW + jambW * 2;
  const doorH = Number(clamp(gfH - 0.48, 3.24, 3.38).toFixed(3));
  const transomH = Math.max(0.30, gfH - doorH - 0.10);
  const lobbyDepth = Number(clamp(bD * 0.24, 2.35, 3.45).toFixed(3));
  const lobbyBackZ = Number((frontZ - lobbyDepth).toFixed(4));

  const upperBays = bW < 9.8 ? 3 : bW < 14.8 ? 4 : 5;
  const bayMargin = Math.max(0.75, bW * 0.068);
  const usableW = bW - bayMargin * 2, bayPitch = usableW / upperBays;
  const railChoices = archetype === "galerias" ? ["glass", "horiz"] : archetype === "tapatia" ? ["barragan", "pickets"] : ["horiz", "pickets", "barragan"];
  const railStyle = railChoices[Math.floor(rng() * railChoices.length)];
  const balcOut = clamp(0.56 + rng() * 0.18, 0.56, Math.min(0.76, sidewalkOut - 0.55));
  const winW = clamp(bayPitch * (archetype === "vallarta" ? 0.66 : 0.58), 1.25, 2.32);
  const winH = clamp(floorH * 0.62, 1.50, 2.15);

  // 1. banqueta_018m_curb
  box(curbConc, 0, 0.085, (backZ + curbZ - 0.10) * 0.5, swW, 0.17, curbZ - 0.10 - backZ, shadeColor(colConcreteDark, 0.90), { aoStrength: 0.28 });
  box(curbConc, 0, 0.015, curbZ - 0.03, swW + 0.04, 0.03, 0.12, shadeColor(colConcreteDark, 0.72), { aoStrength: 0.25 });
  box(curbConc, 0, 0.095, curbZ - 0.08, swW, 0.13, 0.14, shadeColor(colConcrete, 0.90), { aoStrength: 0.30 });
  box(curbConc, 0, 0.168, curbZ - 0.105, swW, 0.024, 0.11, shadeColor(colConcrete, 1.04), { aoStrength: 0.18 });
  for (const dir of [-1, 1]) {
    box(curbConc, dir * (swHalfX - 0.06), 0.09, (frontZ + curbZ - 0.12) * 0.5, 0.12, 0.18, sidewalkOut - 0.12, shadeColor(colConcrete, 0.94));
  }
  const tileCols = clamp(Math.round(swW / (medLean ? 1.85 : 1.35)), 6, 10);
  const apZ0 = frontZ + 0.02, apZ1 = curbZ - 0.16, tW = (swW - 0.20) / tileCols, tD = (apZ1 - apZ0) / 2;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < tileCols; c++) {
      box(curbConc, -swHalfX + 0.10 + (c + 0.5) * tW, 0.175, apZ0 + (r + 0.5) * tD, tW - 0.032, 0.01, tD - 0.032,
        shadeColor(colConcrete, 0.95 + ((c * 7 + r * 13) % 5) * 0.02), { aoStrength: 0.15 });
    }
  }
  const tactZ = curbZ - 0.30;
  for (const dir of [-1, 1]) {
    const startX = dir * (doorW * 0.5 + 0.65), endX = dir * (swHalfX - 0.45), segLen = Math.abs(endX - startX);
    if (segLen > 0.6) {
      const midX = (startX + endX) * 0.5, stripW = Math.min(segLen, 1.75);
      box(curbTrim, midX, 0.182, tactZ, stripW, 0.01, 0.30, colTactile, { aoStrength: 0.14 });
      const nStuds = medLean ? 3 : 5;
      for (let i = 0; i < nStuds; i++) {
        const sx = midX - (stripW - 0.22) * 0.5 + ((stripW - 0.22) * i) / Math.max(1, nStuds - 1);
        cyl(curbTrim, sx, 0.186, tactZ - 0.06, 0.022, 0.018, 0.012, 5, shadeColor(colTactile, 1.08));
        cyl(curbTrim, sx, 0.186, tactZ + 0.06, 0.022, 0.018, 0.012, 5, shadeColor(colTactile, 1.08));
      }
    }
  }
  for (const dir of [-1, 1]) {
    const bx = dir * (doorW * 0.5 + 0.90);
    if (Math.abs(bx) < swHalfX - 0.45) {
      cyl(curbMetal, bx, curbH, curbZ - 0.30, 0.075, 0.062, 0.72, 7, colMetal);
      cyl(curbTrim, bx, curbH + 0.60, curbZ - 0.30, 0.068, 0.068, 0.05, 7, colTactile);
      curbMetal.addSphere(bx, curbH + 0.73, curbZ - 0.30, 0.062, 0.044, 0.062, 4, 6, shadeColor(colMetal, 1.15));
    }
  }
  if (bW >= 9.6) {
    const pitDir = rng() > 0.5 ? 1 : -1, pitX = pitDir * (halfW - 0.95), pitZ = curbZ - Math.min(0.62, sidewalkOut * 0.42);
    if (Math.abs(pitX) > doorW * 0.5 + 1.55) {
      box(curbConc, pitX, curbH + 0.06, pitZ, 1.04, 0.12, 0.78, shadeColor(colCantera, 0.94));
      box(curbWood, pitX, curbH + 0.08, pitZ, 0.86, 0.10, 0.60, colSoil);
      cyl(curbWood, pitX, curbH + 0.10, pitZ, 0.10, 0.066, 1.55, 6, shadeColor(colWood, 0.72), { rings: 2 });
      const boughs = [[0.23, 0.14, 0.33], [-0.21, -0.10, 0.31], [0.05, -0.22, 0.29]];
      for (let i = 0; i < boughs.length; i++) {
        const [ox, oz, rad] = boughs[i];
        curbWood.addTube([[pitX, curbH + 1.35, pitZ], [pitX + ox * 0.88, curbH + 1.84, pitZ + oz * 0.88]], 0.032, 4, shadeColor(colWood, 0.78));
        curbLeaf.addSphere(pitX + ox, curbH + 2.04 + (i % 2) * 0.16, pitZ + oz, rad * 1.15, rad * 0.82, rad * 1.05, 4, 6, i % 2 === 0 ? colLeafA : colLeafB);
      }
      curbLeaf.addSphere(pitX, curbH + 2.40, pitZ, 0.43, 0.33, 0.39, 4, 6, shadeColor(colLeafB, 1.08));
    }
  }
  if (bW >= 13.5 && !leanMode) {
    const lx = (rng() > 0.5 ? -1 : 1) * (halfW - 0.55), lz = curbZ - 0.42;
    cyl(curbMetal, lx, curbH, lz, 0.13, 0.09, 0.40, 7, colMetal);
    cyl(curbMetal, lx, curbH + 0.40, lz, 0.068, 0.048, 2.70, 7, shadeColor(colMetal, 1.04));
    box(curbMetal, lx, curbH + 3.12, lz, 0.28, 0.06, 0.28, colMetal);
    curbGlow.addSphere(lx, curbH + 3.28, lz, 0.13, 0.15, 0.13, 4, 6, colLantern, { aoStrength: 0.05 });
    cyl(curbMetal, lx, curbH + 3.42, lz, 0.15, 0.03, 0.15, 6, colMetal);
  }

  // 2. primary_building_mass (ground floor strictly split around open entrance_main!)
  const wingW = halfW - roughW * 0.5;
  box(massStucco, 0, curbH + gfH * 0.5, (backZ + lobbyBackZ) * 0.5, bW, gfH, lobbyBackZ - backZ, colStucco);
  box(massStucco, -roughW * 0.5 - wingW * 0.5, curbH + gfH * 0.5, (lobbyBackZ + frontZ) * 0.5, wingW, gfH, lobbyDepth, colStucco);
  box(massStucco, roughW * 0.5 + wingW * 0.5, curbH + gfH * 0.5, (lobbyBackZ + frontZ) * 0.5, wingW, gfH, lobbyDepth, colStucco);
  const headerH = gfTop - (curbH + doorH + transomH);
  if (headerH >= 0.08) box(massStucco, 0, curbH + doorH + transomH + headerH * 0.5, (lobbyBackZ + frontZ) * 0.5, roughW + 0.02, headerH, lobbyDepth, colStucco);

  const plinthH = 0.72;
  box(massCantera, -roughW * 0.5 - wingW * 0.5, curbH + plinthH * 0.5, frontZ + 0.025, wingW + 0.06, plinthH, 0.09, shadeColor(colCantera, 0.90));
  box(massCantera, roughW * 0.5 + wingW * 0.5, curbH + plinthH * 0.5, frontZ + 0.025, wingW + 0.06, plinthH, 0.09, shadeColor(colCantera, 0.90));
  box(massCantera, 0, curbH + plinthH * 0.5, backZ - 0.025, bW + 0.08, plinthH, 0.09, shadeColor(colCantera, 0.88));
  for (const dir of [-1, 1]) box(massCantera, dir * (halfW + 0.025), curbH + plinthH * 0.5, lotCenterZ, 0.09, plinthH, bD + 0.08, shadeColor(colCantera, 0.88));

  for (let f = 1; f < stories; f++) {
    const fy0 = gfTop + (f - 1) * floorH;
    box(massStucco, 0, fy0 + floorH * 0.5, lotCenterZ, bW, floorH, bD, f % 2 === 1 ? colStuccoAlt : colStucco);
    box(massCantera, 0, fy0 + 0.07, lotCenterZ, bW + 0.18, 0.15, bD + 0.18, shadeColor(colCantera, 0.98 + (f % 2) * 0.04));
    box(massAccent, 0, fy0 - 0.03, frontZ + 0.08, bW + 0.22, 0.055, 0.16, shadeColor(colAccent, 0.94));
  }
  box(massCantera, 0, gfTop + 0.10, lotCenterZ, bW + 0.26, 0.21, bD + 0.26, shadeColor(colCantera, 1.03));
  box(massAccent, 0, gfTop - 0.05, lotCenterZ, bW + 0.22, 0.085, bD + 0.22, colAccent);

  for (const dir of [-1, 1]) {
    box(massCantera, dir * (halfW - 0.16), curbH + (wallTop - curbH) * 0.5, frontZ + 0.07, 0.42, wallTop - curbH, 0.16, shadeColor(colTrimWarm, 0.95));
    box(massCantera, dir * (halfW + 0.06), curbH + (wallTop - curbH) * 0.5, backZ + 0.18, 0.16, wallTop - curbH, 0.40, shadeColor(colTrimWarm, 0.90));
    cyl(massMetal, dir * (halfW - 0.04), curbH, frontZ + 0.11, 0.048, 0.048, wallTop - curbH, 6, shadeColor(colMetal, 1.08));
  }
  if (archetype === "tapatia" || archetype === "galerias") {
    const ax = (rng() > 0.5 ? 1 : -1) * (halfW - bayPitch * 0.55);
    box(massAccent, ax, gfTop + (wallTop - gfTop) * 0.5, frontZ + 0.04, Math.min(1.60, bayPitch * 0.50), wallTop - gfTop, 0.10, shadeColor(colUiAccent, 0.88));
  }
  massCantera.addCorniceProfile(0, wallTop - 0.36, lotCenterZ, bW, 0.24, null, shadeColor(colCantera, 1.05), { height: 0.38, wrapRect: [bW + 0.06, bD + 0.06] });
  if (!medLean) {
    for (let i = 0; i < 3; i++) {
      const ry = curbH + plinthH + 0.36 + i * 0.58;
      for (const dir of [-1, 1]) box(massStucco, dir * (roughW * 0.5 + wingW * 0.5), ry, frontZ + 0.018, wingW - 0.06, 0.045, 0.04, shadeColor(colStuccoAlt, 0.84));
    }
  }
  if (bD >= 12.5 && !leanMode) {
    const lSide = rng() > 0.5 ? 1 : -1;
    for (let k = 0; k < 4; k++) box(massWood, lSide * (halfW + 0.07), gfTop + floorH * 0.5, lotCenterZ - 0.9 + k * 0.6, 0.10, floorH * 0.72, 0.08, colWood);
  }

  // 3. entrance_main (open walkable doorway + deep warm lobby alcove)
  box(entCantera, 0, curbH + 0.012, frontZ + 0.06, doorW + 0.50, 0.024, 0.34, shadeColor(colCantera, 0.96), { aoStrength: 0.12 });
  box(entCantera, 0, curbH + 0.01, (lobbyBackZ + frontZ) * 0.5, roughW, 0.02, lobbyDepth, shadeColor(colCantera, 0.90), { aoStrength: 0.16 });
  box(entAccent, 0, curbH + 0.022, (lobbyBackZ + frontZ) * 0.5, doorW - 0.28, 0.008, lobbyDepth - 0.40, shadeColor(colTrimWarm, 0.82), { aoStrength: 0.14 });
  box(entCantera, 0, curbH + 0.026, (lobbyBackZ + frontZ) * 0.5, doorW - 0.68, 0.008, lobbyDepth - 0.82, shadeColor(colCantera, 1.02), { aoStrength: 0.12 });
  for (const dir of [-1, 1]) {
    box(entStucco, dir * (doorW * 0.5 + 0.06), curbH + (doorH + transomH) * 0.5, (lobbyBackZ + frontZ) * 0.5, 0.10, doorH + transomH, lobbyDepth, shadeColor(colStucco, 0.92), { extraAO: 0.82 });
    box(entWood, dir * (doorW * 0.5 + 0.01), curbH + 0.62, (lobbyBackZ + frontZ) * 0.5, 0.04, 1.18, lobbyDepth - 0.18, colWood, { extraAO: 0.86 });
    const nSlats = leanMode ? 3 : 4;
    for (let s = 0; s < nSlats; s++) {
      box(entWood, dir * (doorW * 0.5 + 0.005), curbH + 2.02, lobbyBackZ + 0.35 + ((lobbyDepth - 0.70) * s) / (nSlats - 1), 0.035, 1.48, 0.09, shadeColor(colWood, 1.05));
    }
    const scZ = frontZ - lobbyDepth * 0.42;
    box(entMetal, dir * (doorW * 0.5 + 0.015), curbH + 2.15, scZ, 0.04, 0.24, 0.12, colMetal);
    box(entGlow, dir * (doorW * 0.5 - 0.02), curbH + 2.15, scZ, 0.05, 0.18, 0.08, colLantern, { aoStrength: 0.05 });
  }
  box(entMetal, doorW * 0.5 - 0.01, curbH + 1.40, lobbyBackZ + 0.62, 0.04, 0.66, 0.54, shadeColor(colMetal, 1.12));
  box(entAccent, doorW * 0.5 - 0.03, curbH + 1.40, lobbyBackZ + 0.62, 0.016, 0.48, 0.44, shadeColor(colTrimWarm, 0.88));

  const ceilY = curbH + doorH + transomH;
  box(entWood, 0, ceilY - 0.04, (lobbyBackZ + frontZ) * 0.5, roughW, 0.08, lobbyDepth, shadeColor(colWood, 0.88), { extraAO: 0.80 });
  box(entMetal, 0, ceilY - 0.09, (lobbyBackZ + frontZ) * 0.5, doorW - 0.08, 0.04, 0.09, colMetal);
  cyl(entMetal, 0, ceilY - 0.14, (lobbyBackZ + frontZ) * 0.5, 0.022, 0.022, 0.10, 6, colMetal);
  entGlow.addSphere(0, ceilY - 0.16, (lobbyBackZ + frontZ) * 0.5, 0.15, 0.055, 0.15, 5, 6, colLantern, { aoStrength: 0.05 });

  box(entStucco, 0, curbH + (doorH + transomH) * 0.5, lobbyBackZ + 0.06, roughW, doorH + transomH, 0.12, shadeColor(colStucco, 0.85));
  const idW = Math.min(2.1, doorW - 0.45), idH = Math.min(2.55, doorH - 0.45);
  box(entMetal, 0, curbH + idH * 0.5 + 0.02, lobbyBackZ + 0.14, idW + 0.16, idH + 0.08, 0.09, colMetal);
  for (const dir of [-1, 1]) {
    const lx = dir * (idW * 0.25 + 0.01);
    box(entWood, lx, curbH + idH * 0.5 + 0.02, lobbyBackZ + 0.16, idW * 0.47, idH - 0.04, 0.06, colWood);
    box(entGlass, lx, curbH + idH * 0.62, lobbyBackZ + 0.195, idW * 0.30, idH * 0.46, 0.02, shadeColor(colGlass, 1.15));
    box(entGlow, lx, curbH + idH * 0.62, lobbyBackZ + 0.175, idW * 0.24, idH * 0.38, 0.015, shadeColor(colLantern, 0.72), { aoStrength: 0.08 });
    cyl(entAccent, dir * 0.14, curbH + 1.05, lobbyBackZ + 0.23, 0.016, 0.016, 0.48, 6, shadeColor(colTrimWarm, 1.12));
  }
  box(entGlow, 0, curbH + idH + 0.26, lobbyBackZ + 0.15, idW, 0.28, 0.05, shadeColor(colLantern, 0.86), { aoStrength: 0.08 });

  for (const dir of [-1, 1]) {
    box(entCantera, dir * (doorW * 0.5 + jambW * 0.5), curbH + (doorH + transomH) * 0.5, frontZ + 0.10, jambW, doorH + transomH, 0.34, colCantera);
    box(entAccent, dir * (doorW * 0.5 + jambW + 0.08), curbH + (doorH + transomH) * 0.5, frontZ + 0.14, 0.14, doorH + transomH, 0.24, shadeColor(colTrimWarm, 0.94));
    box(entCantera, dir * (doorW * 0.5 + jambW * 0.6), curbH + 0.24, frontZ + 0.16, jambW + 0.18, 0.48, 0.40, shadeColor(colCantera, 0.88));
    const lx = dir * (doorW * 0.5 + jambW + 0.34);
    box(entMetal, lx, curbH + 2.38, frontZ + 0.12, 0.10, 0.26, 0.14, colMetal);
    box(entGlow, lx, curbH + 2.38, frontZ + 0.20, 0.12, 0.20, 0.10, colLantern, { aoStrength: 0.05 });
    box(entMetal, lx, curbH + 2.52, frontZ + 0.17, 0.16, 0.04, 0.18, colMetal);
    const px = dir * (doorW * 0.5 + jambW + 0.46);
    if (Math.abs(px) + 0.32 < halfW - 0.45) {
      box(entCantera, px, curbH + 0.24, frontZ + 0.28, 0.52, 0.48, 0.44, shadeColor(colCantera, 0.94));
      box(entWood, px, curbH + 0.49, frontZ + 0.28, 0.40, 0.03, 0.32, colSoil);
      entLeaf.addSphere(px, curbH + 0.64, frontZ + 0.28, 0.22, 0.18, 0.19, 4, 6, colLeafA);
    }
  }
  const trCy = curbH + doorH + transomH * 0.5;
  box(entMetal, 0, curbH + doorH + 0.03, frontZ + 0.08, doorW + 0.04, 0.06, 0.16, colMetal);
  box(entGlass, 0, trCy, frontZ + 0.04, doorW - 0.04, transomH - 0.06, 0.03, shadeColor(colGlass, 1.05));
  const trBars = clamp(Math.floor(doorW / 0.65), 3, 5);
  for (let i = 1; i < trBars; i++) box(entMetal, -doorW * 0.5 + (doorW * i) / trBars, trCy, frontZ + 0.08, 0.03, transomH - 0.04, 0.05, colMetal);
  box(entCantera, 0, ceilY + 0.09, frontZ + 0.14, roughW + 0.56, 0.20, 0.34, shadeColor(colCantera, 1.06));
  const canopyOut = Math.min(0.95, sidewalkOut - 0.35);
  box(entMetal, 0, ceilY + 0.04, frontZ + canopyOut * 0.5, roughW + 0.72, 0.10, canopyOut, colMetal);
  box(entWood, 0, ceilY - 0.015, frontZ + canopyOut * 0.5, roughW + 0.56, 0.025, canopyOut - 0.10, shadeColor(colWood, 1.06));
  for (const dir of [-1, 1]) {
    entMetal.addTube([[dir * (doorW * 0.5 + 0.18), ceilY + 0.08, frontZ + canopyOut - 0.12],
      [dir * (doorW * 0.5 + 0.18), Math.min(gfTop - 0.06, ceilY + 0.42), frontZ + 0.08]], 0.016, 5, colMetal);
  }
  box(entAccent, 0, ceilY + 0.05, frontZ + canopyOut + 0.015, 0.68, 0.18, 0.03, shadeColor(colUiAccent, 0.96));
  box(entCantera, 0, ceilY + 0.05, frontZ + canopyOut + 0.032, 0.56, 0.10, 0.015, shadeColor(colCantera, 1.08));

  // 4. street_facade_windows
  if (wingW >= 1.55) {
    const gwW = clamp(wingW - 0.95, 1.05, Math.min(2.65, wingW - 0.65)), gwH = clamp(gfH - 1.48, 1.85, 2.28);
    const gwY0 = curbH + (archetype === "vallarta" ? 0.86 : 1.02);
    for (const dir of [-1, 1]) {
      const gx = dir * (roughW * 0.5 + wingW * 0.5);
      addFrontWindow(winPrims, {
        x: gx, y0: gwY0, w: gwW, h: gwH, zWall: frontZ,
        colCantera, colMetal, colGlass, colWood, colAccent, colStucco,
        hasBalcony: false, balconyOut: 0, railStyle, louver: archetype === "vallarta" ? "hood" : "none",
        corbels: archetype === "tapatia", hoodProj: 0.32, sideFins: archetype === "galerias",
        shadeScale: 0.22, lean: medLean,
      });
      if (archetype === "vallarta") box(winPrims.accent, gx, gwY0 + gwH + 0.22, frontZ + 0.32, gwW + 0.34, 0.12, 0.56, shadeColor(colUiAccent, 0.86));
    }
  }
  for (let f = 1; f < stories; f++) {
    const fy0 = gfTop + (f - 1) * floorH;
    for (let b = 0; b < upperBays; b++) {
      const bx = -usableW * 0.5 + (b + 0.5) * bayPitch, isCenter = Math.abs(bx) < bayPitch * 0.48;
      let hasBalcony = false;
      if (leanMode) hasBalcony = (b + f) % 2 === 1 && (f <= 4 || b === 0 || b === upperBays - 1);
      else if (archetype === "galerias") hasBalcony = (b + f) % 2 === 0;
      else if (archetype === "vallarta") hasBalcony = isCenter || ((b === 0 || b === upperBays - 1) && f % 2 === 1);
      else if (archetype === "patria") hasBalcony = b % 2 === 1 || f === 1;
      else if (archetype === "chapalita") hasBalcony = b % 2 === (f % 2);
      else hasBalcony = isCenter || (f === 1 && upperBays <= 4);

      const wy0 = hasBalcony ? fy0 + 0.20 : fy0 + Math.max(0.72, (floorH - winH) * 0.48);
      const wh = hasBalcony ? Math.min(floorH - 0.52, winH + 0.44) : winH;
      const louver = !hasBalcony && (b + f) % 3 === 0 ? "hood" : (archetype === "galerias" && b % 2 === 0 ? "side" : "none");
      addFrontWindow(winPrims, {
        x: bx, y0: wy0, w: winW, h: wh, zWall: frontZ,
        colCantera, colMetal, colGlass, colWood, colAccent, colStucco,
        hasBalcony, balconyOut: balcOut, railStyle, louver,
        corbels: !hasBalcony && archetype === "tapatia", hoodProj: 0.30,
        sideFins: archetype === "galerias" || archetype === "chapalita",
        shadeScale: 0.20 + ((b * 3 + f * 5) % 4) * 0.08, lean: medLean,
      });
    }
  }
  const sideBays = leanMode ? 2 : (bD < 14.5 ? 2 : 3);
  const rearBays = leanMode ? 2 : Math.max(2, Math.min(3, upperBays - 1));
  const sidePitch = (bD - 2.6) / sideBays, rearPitch = (bW - 2.4) / rearBays;
  for (let f = 1; f < stories; f++) {
    const fy0 = gfTop + (f - 1) * floorH;
    const wy0 = fy0 + Math.max(0.78, (floorH - winH * 0.85) * 0.5), swH = clamp(winH * 0.84, 1.25, 1.75);
    if (!leanMode || f % 2 === 1) {
      for (const dir of [-1, 1]) {
        for (let b = 0; b < sideBays; b++) {
          if (stories <= 3 || (f + b) % 2 === 0) {
            addPunchWindow(winPrims, backZ + 1.3 + (b + 0.5) * sidePitch, wy0, clamp(sidePitch * 0.40, 1.05, 1.55),
              swH, dir * halfW, dir, "x", colCantera, colMetal, colGlass);
          }
        }
      }
    }
    for (let b = 0; b < rearBays; b++) {
      if (stories <= 3 || b % 2 === f % 2) {
        addPunchWindow(winPrims, -((bW - 2.4) * 0.5) + (b + 0.5) * rearPitch, wy0, clamp(rearPitch * 0.42, 1.15, 1.65),
          swH, backZ, -1, "z", colCantera, colMetal, colGlass);
      }
    }
  }

  // 5. azotea_roof_parapet
  const deckY = wallTop + 0.04, parT = 0.28, maxRoofAdd = H * 0.165;
  box(roofMem, 0, deckY - 0.03, lotCenterZ, bW - parT * 1.4, 0.12, bD - parT * 1.4, colRoofMem, { aoStrength: 0.25 });
  for (const dir of [-1, 1]) {
    box(roofMem, 0, deckY + 0.08, lotCenterZ + dir * (bD * 0.5 - parT - 0.06), bW - parT * 2.1, 0.12, 0.14, shadeColor(colRoofMem, 0.85));
    box(roofMem, dir * (halfW - parT - 0.06), deckY + 0.08, lotCenterZ, 0.14, 0.12, bD - parT * 2.1, shadeColor(colRoofMem, 0.85));
  }
  box(roofStucco, 0, wallTop + parapetH * 0.5, frontZ - parT * 0.5, bW, parapetH, parT, colStucco);
  box(roofStucco, 0, wallTop + parapetH * 0.5, backZ + parT * 0.5, bW, parapetH, parT, colStucco);
  box(roofStucco, -halfW + parT * 0.5, wallTop + parapetH * 0.5, lotCenterZ, parT, parapetH, bD - parT * 2, colStucco);
  box(roofStucco, halfW - parT * 0.5, wallTop + parapetH * 0.5, lotCenterZ, parT, parapetH, bD - parT * 2, colStucco);
  const copY = wallTop + parapetH + 0.045;
  box(roofTrim, 0, copY, frontZ - parT * 0.5, bW + 0.14, 0.09, parT + 0.12, shadeColor(colCantera, 1.05));
  box(roofTrim, 0, copY, backZ + parT * 0.5, bW + 0.14, 0.09, parT + 0.12, shadeColor(colCantera, 1.05));
  box(roofTrim, -halfW + parT * 0.5, copY, lotCenterZ, parT + 0.12, 0.09, bD - parT * 1.8, shadeColor(colCantera, 1.05));
  box(roofTrim, halfW - parT * 0.5, copY, lotCenterZ, parT + 0.12, 0.09, bD - parT * 1.8, shadeColor(colCantera, 1.05));

  const bhH = clamp(maxRoofAdd + parapetH - 0.16, 1.15, 2.05);
  const bhW = clamp(bW * 0.24, 2.2, 3.0), bhD = clamp(bD * 0.20, 2.2, 2.9);
  const bhX = (rng() > 0.5 ? -1 : 1) * Math.max(0, halfW - bhW * 0.5 - 1.15), bhZ = backZ + bhD * 0.5 + 1.05;
  box(roofStucco, bhX, deckY + bhH * 0.5, bhZ, bhW, bhH, bhD, colStuccoAlt);
  box(roofTrim, bhX, deckY + bhH + 0.06, bhZ, bhW + 0.22, 0.12, bhD + 0.22, shadeColor(colCantera, 1.03));
  box(roofMetal, bhX, deckY + Math.min(0.88, bhH * 0.45), bhZ + bhD * 0.5 + 0.025, 0.88, Math.min(1.70, bhH - 0.24), 0.05, colMetal);

  const tankCount = bW >= 14.5 && !leanMode ? 2 : 1;
  const tinBaseX = -Math.sign(bhX || 1) * Math.max(1.2, halfW * 0.36), tinBaseZ = backZ + 2.45;
  const maxTankTop = H + Math.min(maxRoofAdd - 0.05, 1.08);
  const standH = clamp(0.32, 0.26, Math.max(0.28, (maxTankTop - deckY) - 1.18));
  const tankH = clamp((maxTankTop - deckY) - standH - 0.18, 0.82, 1.12);
  for (let t = 0; t < tankCount; t++) {
    const tx = tinBaseX + (tankCount === 2 ? (t === 0 ? -0.78 : 0.78) : 0);
    box(roofTrim, tx, deckY + standH * 0.5, tinBaseZ, 1.14, standH, 1.14, shadeColor(colConcrete, 0.90));
    roofHw.addLathe(tx, deckY + standH, tinBaseZ, [
      [0.48, 0.0], [0.51, 0.08], [0.51, tankH * 0.28], [0.47, tankH * 0.33],
      [0.51, tankH * 0.38], [0.51, tankH * 0.65], [0.47, tankH * 0.70],
      [0.51, tankH * 0.75], [0.51, tankH * 0.92], [0.24, tankH], [0.24, tankH + 0.10], [0.04, tankH + 0.15],
    ], leanMode ? 10 : 12, colTank);
    roofMetal.addTube([[tx + 0.52, deckY + standH + 0.18, tinBaseZ], [tx + 0.76, deckY + standH + 0.18, tinBaseZ], [tx + 0.76, deckY + 0.08, tinBaseZ]], 0.025, 5, colMetal);
  }

  const solX = tinBaseX, solZ = Math.min(frontZ - 2.35, tinBaseZ + 2.85), solW = 1.68;
  const solLegH = clamp(0.62, 0.45, Math.max(0.48, (maxTankTop - deckY) - 0.58));
  box(roofMetal, solX - solW * 0.42, deckY + solLegH * 0.5, solZ - 0.42, 0.055, solLegH, 0.055, colSteelRoof);
  box(roofMetal, solX + solW * 0.42, deckY + solLegH * 0.5, solZ - 0.42, 0.055, solLegH, 0.055, colSteelRoof);
  box(roofMetal, solX - solW * 0.42, deckY + 0.14, solZ + 0.52, 0.055, 0.28, 0.055, colSteelRoof);
  box(roofMetal, solX + solW * 0.42, deckY + 0.14, solZ + 0.52, 0.055, 0.28, 0.055, colSteelRoof);
  roofHw.addTube([[solX - solW * 0.50, deckY + solLegH + 0.18, solZ - 0.42], [solX + solW * 0.50, deckY + solLegH + 0.18, solZ - 0.42]], 0.21, 8, shadeColor(colSteelRoof, 1.12));
  const tubeCount = leanMode ? 6 : 8;
  for (let i = 0; i < tubeCount; i++) {
    const ux = solX - solW * 0.44 + (solW * 0.88 * i) / (tubeCount - 1);
    roofHw.addTube([[ux, deckY + solLegH + 0.08, solZ - 0.30], [ux, deckY + 0.19, solZ + 0.52]], 0.032, 5, colSolarTube);
  }
  box(roofMetal, solX, deckY + 0.19, solZ + 0.52, solW * 0.94, 0.075, 0.085, colSteelRoof);

  if (bW >= 10.5 && bD >= 12.0 && !leanMode) {
    const pgX = -tinBaseX * 0.45, pgZ = Math.min(frontZ - 1.9, lotCenterZ + 1.8);
    const pgW = Math.min(3.4, bW * 0.28), pgD = Math.min(2.6, bD * 0.20), pgH = clamp(Math.min(maxRoofAdd + parapetH - 0.35, 1.15), 0.95, 1.40);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) box(roofMetal, pgX + dx * pgW * 0.46, deckY + pgH * 0.5, pgZ + dz * pgD * 0.46, 0.09, pgH, 0.09, colMetal);
    for (let s = 0; s < 5; s++) box(roofWood, pgX, deckY + pgH + 0.04, pgZ - pgD * 0.46 + (pgD * 0.92 * s) / 4, pgW + 0.18, 0.07, 0.09, colWood);
  }
  const hvX = bhX + (bhX > 0 ? -bhW * 0.5 - 0.72 : bhW * 0.5 + 0.72);
  if (Math.abs(hvX) < halfW - 0.65) {
    box(roofHw, hvX, deckY + 0.36, bhZ, 0.78, 0.68, 0.48, shadeColor(colSteelRoof, 0.96));
    cyl(roofMetal, hvX, deckY + 0.38, bhZ + 0.24, 0.18, 0.18, 0.04, 8, colMetal);
  }
  for (const dir of [-1, 1]) {
    cyl(roofMetal, dir * (halfW - 0.85), deckY, backZ + 0.95, 0.045, 0.045, 0.68, 6, colMetal);
    cyl(roofHw, dir * (halfW - 0.85), deckY + 0.68, backZ + 0.95, 0.08, 0.04, 0.09, 6, shadeColor(colSteelRoof, 1.05));
  }

  // 6. Adaptive detail pass -> lands cleanly inside [7600, 10400] tris
  const TARGET_LOW = 7850;
  let curTris = countTris(scene);
  if (curTris < TARGET_LOW) {
    const dentils = clamp(Math.floor((TARGET_LOW - curTris) / 26), 6, 48);
    const dStep = (bW - 0.8) / dentils;
    for (let i = 0; i < dentils; i++) {
      const dx = -(bW - 0.8) * 0.5 + (i + 0.5) * dStep;
      box(massCantera, dx, wallTop - 0.40, frontZ + 0.12, Math.min(0.14, dStep * 0.55), 0.12, 0.14, shadeColor(colCantera, 1.04));
      box(massCantera, dx, wallTop - 0.40, backZ - 0.12, Math.min(0.14, dStep * 0.55), 0.12, 0.14, shadeColor(colCantera, 0.94));
    }
    curTris = countTris(scene);
  }
  if (curTris < TARGET_LOW) {
    const courses = clamp(Math.floor((TARGET_LOW - curTris) / 48), 4, 24);
    const cStep = (wallTop - curbH - 0.6) / courses;
    for (let i = 0; i < courses; i++) {
      const qy = curbH + 0.45 + i * cStep, qLen = i % 2 === 0 ? 0.34 : 0.22;
      for (const dir of [-1, 1]) {
        box(massCantera, dir * (halfW - qLen * 0.4 + 0.05), qy, frontZ + 0.11, qLen, Math.min(0.22, cStep * 0.68), 0.08, shadeColor(colTrimWarm, 0.92 + (i % 2) * 0.08));
        box(massCantera, dir * (halfW + 0.05), qy, backZ + 0.16, 0.08, Math.min(0.22, cStep * 0.68), qLen, shadeColor(colTrimWarm, 0.90 + (i % 2) * 0.08));
      }
    }
    curTris = countTris(scene);
  }
  if (curTris < TARGET_LOW) {
    const cleats = clamp(Math.floor((TARGET_LOW - curTris) / 28), 8, 56);
    const step = (bW - 0.6) / cleats;
    for (let i = 0; i < cleats; i++) {
      const cx = -(bW - 0.6) * 0.5 + (i + 0.5) * step;
      box(roofTrim, cx, wallTop + parapetH + 0.095, frontZ - 0.14, Math.max(0.08, step * 0.52), 0.04, 0.34, shadeColor(colAccent, 0.92 + (i % 2) * 0.06));
      box(roofTrim, cx, wallTop + parapetH + 0.095, backZ + 0.14, Math.max(0.08, step * 0.52), 0.04, 0.34, shadeColor(colAccent, 0.90));
    }
    curTris = countTris(scene);
  }
  if (curTris < TARGET_LOW) {
    const need = clamp(Math.ceil((TARGET_LOW - curTris) / 12), 6, 120);
    const cols = Math.max(4, Math.round(Math.sqrt(need * (bW / bD)))), rows = Math.max(3, Math.ceil(need / cols));
    const cellW = (bW - 1.2) / cols, cellD = (bD - 1.2) / rows;
    let added = 0;
    for (let r = 0; r < rows && added < need; r++) {
      for (let c = 0; c < cols && added < need; c++) {
        box(roofMem, -(bW - 1.2) * 0.5 + (c + 0.5) * cellW, deckY + 0.036, lotCenterZ - (bD - 1.2) * 0.5 + (r + 0.5) * cellD,
          Math.max(0.18, cellW * 0.86), 0.018, Math.max(0.18, cellD * 0.86), shadeColor(colRoofMem, 0.93 + ((r + c) % 3) * 0.05), { aoStrength: 0.14 });
        added++;
      }
    }
    curTris = countTris(scene);
  }
  if (curTris < TARGET_LOW) {
    const studs = clamp(Math.ceil((TARGET_LOW - curTris) / 12), 8, 84);
    const sStep = (swW - 0.4) / studs;
    for (let i = 0; i < studs; i++) {
      box(curbConc, -(swW - 0.4) * 0.5 + (i + 0.5) * sStep, 0.176, curbZ - 0.115, Math.max(0.06, sStep * 0.62), 0.014, 0.075,
        shadeColor(colConcrete, 0.92 + (i % 3) * 0.04), { aoStrength: 0.12 });
    }
  }

  scene.addNode({ name: "banqueta_018m_curb", mesh: gCurb.index, isRoot: true });
  scene.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });
  scene.addNode({ name: "street_facade_windows", mesh: gWin.index, isRoot: true });
  scene.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
  scene.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index, isRoot: true });

  const outGlbPath = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(outGlbPath);
  const manifest = {
    id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category,
    version: "1.0.0", license: "MIT", author: "agyr", authorAlias: "agyr",
    glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM, uiAccentHex: sanitizeHex(SHARD.uiAccentHex, "#D8914E"),
    parts: SHARD.requiredParts,
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: Number(doorW.toFixed(3)), heightM: Number(doorH.toFixed(3)), position: [0, 0.18, Number(frontZ.toFixed(4))] }],
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
  };
  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { id: SHARD.id, outGlbPath, stats, manifest, frontZ, lobbyBackZ, curbZ, doorW, doorH };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log(`[BUILT] ${res.id} -> ${SHARD.glbFile} (${res.stats.triangles} tris, ${res.stats.kb} KB, ${res.stats.nodes} nodes, minY=${res.stats.bboxMin[1]}, maxY=${res.stats.bboxMax[1]})`);
}
