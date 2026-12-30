#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {
  "id": "B1165",
  "wave": 17,
  "category": "block",
  "title": "Bloque Real Vallarta Calle Wolfgang Amadeus Mozart #1165",
  "lat": 20.671504,
  "lon": -103.424852,
  "catedralOffsetM": [
    -8041.9,
    0,
    577.5
  ],
  "yawDeg": 99.8,
  "streetFrontAzimuthDeg": 99.8,
  "priority": 0,
  "targetTris": {
    "min": 11728,
    "max": 35184
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 18.7,
    "heightY": 19.4,
    "depthZ": 16.4
  },
  "uiAccentHex": "#FF6B00",
  "paletteHexes": [
    "#D2D8D7",
    "#C88A5A",
    "#5B4A3F"
  ],
  "architecturalBrief": "OSM 5F Calle Wolfgang Amadeus Mozart; 0.16m banqueta, entrance_main +Z, azotea.",
  "requiredParts": [
    "banqueta_curb",
    "building_mass",
    "facade_windows",
    "entrance_main",
    "azotea_roof"
  ],
  "deliveryDir": "deliveries/B1165_real_vallart",
  "glbFile": "B1165_real_vallart.glb"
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
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeWarmHex(hex, fallback = "#C88A5A") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  const base = /^[0-9a-fA-F]{6}$/.test(clean) ? clean : fallback.replace(/^#/, "");
  let r = parseInt(base.slice(0, 2), 16);
  let g = parseInt(base.slice(2, 4), 16);
  let b = parseInt(base.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const lum = Math.round(0.35 * r + 0.45 * g + 0.20 * b);
    r = clamp(Math.round(lum * 1.15 + 18), 40, 230);
    g = clamp(Math.round(lum * 0.88 + 10), 30, 195);
    b = clamp(Math.round(Math.min(b * 0.58, r - 18, 118)), 16, 128);
  }
  const to2 = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return "#" + to2(r) + to2(g) + to2(b);
}

function safeBox(mb, cx, cy, cz, sx, sy, sz, rgba, opts = {}) {
  if (sx < 0.012 || sy < 0.012 || sz < 0.012) return;
  mb.addBox(cx, cy, cz, sx, sy, sz, rgba, opts);
}

function safeCyl(mb, cx, y0, cz, rBot, rTop, h, segs, rgba, opts = {}) {
  if (h < 0.015) return;
  mb.addCylinder(cx, y0, cz, Math.max(0.009, rBot), Math.max(0.009, rTop), h, Math.max(5, segs), rgba, opts);
}

function addTileRib(mb, x0, y0, z0, x1, y1, z1, halfW, ribH, rgba, aoOpts) {
  let ax = x0, ay = y0, az = z0, bx = x1, by = y1, bz = z1;
  if (Math.abs(bx - ax) > Math.abs(bz - az)) {
    if (bx < ax) { ax = x1; ay = y1; az = z1; bx = x0; by = y0; bz = z0; }
  } else {
    if (bz < az) { ax = x1; ay = y1; az = z1; bx = x0; by = y0; bz = z0; }
  }
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.04 || halfW < 0.01 || ribH < 0.01) return;
  const alongX = Math.abs(dx) > Math.abs(dz);
  const sx = alongX ? 0 : halfW;
  const sz = alongX ? halfW : 0;
  const aL = [ax - sx, ay, az - sz];
  const aC = [ax, ay + ribH, az];
  const aR = [ax + sx, ay, az + sz];
  const bL = [bx - sx, by, bz - sz];
  const bC = [bx, by + ribH, bz];
  const bR = [bx + sx, by, bz + sz];
  if (alongX) {
    mb.addFlatQuad(aL, aC, bC, bL, rgba, aoOpts);
    mb.addFlatQuad(aC, aR, bR, bC, shadeColor(rgba, 0.90), aoOpts);
  } else {
    mb.addFlatQuad(aL, bL, bC, aC, rgba, aoOpts);
    mb.addFlatQuad(aC, bC, bR, aR, shadeColor(rgba, 0.90), aoOpts);
  }
  mb.addFlatQuad(bL, bC, bR, bR, shadeColor(rgba, 0.78), aoOpts);
  mb.addFlatQuad(aR, aC, aL, aL, shadeColor(rgba, 0.82), aoOpts);
}

function countSceneTris(scene) {
  let n = 0;
  for (const g of scene.meshGroups) {
    for (const p of g.primitives) n += p.triangleCount;
  }
  return n;
}

function addFramedWindow(mbWall, mbGlass, mbTrim, mbWood, mbIron, cfg) {
  const {
    cx, cy, cz, face, w, h, style, colTrim, colSill, colGlass, colMull,
    colWood, colIron, hasBalcony, hasShutters, balcProj, lit,
  } = cfg;
  const outX = face === "+X" ? 1 : face === "-X" ? -1 : 0;
  const outZ = face === "+Z" ? 1 : face === "-Z" ? -1 : 0;
  const yaw = face === "+Z" ? 0 : face === "-Z" ? Math.PI : face === "+X" ? Math.PI * 0.5 : -Math.PI * 0.5;
  const local = (lx, ly, lz) => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    return [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
  };
  const boxL = (mb, lx, ly, lz, sx, sy, sz, rgba, opts = {}) => {
    const p = local(lx, ly, lz);
    safeBox(mb, p[0], p[1], p[2], sx, sy, sz, rgba, { ...opts, yaw });
  };
  const frameT = clamp(Math.min(w, h) * 0.085, 0.065, 0.14);
  const frameD = 0.14;
  const recess = -0.045;

  // Recessed interior dark frame backing + glazing
  boxL(mbGlass, 0, 0, recess, w - frameT * 1.4, h - frameT * 1.4, 0.04, lit ? shadeColor(colGlass, 1.35) : colGlass, { aoStrength: 0.15 });
  // Perimeter casing jambs
  boxL(mbTrim, -(w * 0.5 - frameT * 0.5), 0, 0.03, frameT, h, frameD, colTrim);
  boxL(mbTrim, +(w * 0.5 - frameT * 0.5), 0, 0.03, frameT, h, frameD, colTrim);
  // Sill with drip ledge
  boxL(mbTrim, 0, -(h * 0.5 + 0.045), 0.07, w + 0.16, 0.09, 0.22, colSill);
  boxL(mbTrim, 0, -(h * 0.5 + 0.11), 0.03, w + 0.04, 0.05, 0.12, shadeColor(colSill, 0.88));
  // Header lintel / hood molding
  boxL(mbTrim, 0, +(h * 0.5 + 0.055), 0.055, w + 0.18, 0.11, 0.19, colTrim);
  if (style === "neoclassical_tapatio" || style === "colonial_cantera") {
    boxL(mbTrim, 0, +(h * 0.5 + 0.14), 0.09, w + 0.28, 0.065, 0.25, shadeColor(colTrim, 1.04));
    boxL(mbTrim, 0, +(h * 0.5 + 0.06), 0.135, 0.16, 0.18, 0.08, shadeColor(colTrim, 1.06));
  } else {
    // Modern brise-soleil eyebrow visor
    boxL(mbWood, 0, +(h * 0.5 + 0.13), 0.13, w + 0.20, 0.055, 0.26, colWood);
  }

  // Mullions and transom muntins
  const nVert = w > 1.7 ? 2 : 1;
  for (let i = 1; i <= nVert; i++) {
    const mx = -w * 0.5 + frameT + ((w - frameT * 2) * i) / (nVert + 1);
    boxL(mbIron, mx, 0, -0.01, 0.045, h - frameT * 1.6, 0.065, colMull);
  }
  boxL(mbIron, 0, h * 0.16, -0.01, w - frameT * 1.6, 0.045, 0.065, colMull);
  if (h > 1.75) {
    boxL(mbIron, 0, -h * 0.20, -0.01, w - frameT * 1.6, 0.04, 0.06, colMull);
  }

  // Optional louvered wooden shutters flanking window
  if (hasShutters && w < 2.3) {
    const sw = clamp(w * 0.26, 0.22, 0.42);
    for (const side of [-1, 1]) {
      const sx = side * (w * 0.5 + sw * 0.5 + 0.03);
      boxL(mbWood, sx, 0, 0.045, sw, h - 0.06, 0.045, colWood);
      boxL(mbWood, sx, +(h * 0.5 - 0.07), 0.072, sw, 0.06, 0.025, shadeColor(colWood, 0.85));
      boxL(mbWood, sx, -(h * 0.5 - 0.07), 0.072, sw, 0.06, 0.025, shadeColor(colWood, 0.85));
    }
  }

  // Optional shallow cantilevered balcony & iron rail
  if (hasBalcony && balcProj >= 0.22 && (outZ !== 0 || outX !== 0)) {
    const bw = w + 0.34;
    const by = -(h * 0.5 + 0.08);
    boxL(mbTrim, 0, by, balcProj * 0.5, bw, 0.13, balcProj, shadeColor(colSill, 0.96));
    // Supporting corbel brackets
    const nCorb = bw > 2.2 ? 3 : 2;
    for (let c = 0; c < nCorb; c++) {
      const cxOff = nCorb === 1 ? 0 : -bw * 0.38 + (bw * 0.76 * c) / (nCorb - 1);
      boxL(mbWall, cxOff, by - 0.15, balcProj * 0.38, 0.13, 0.18, balcProj * 0.72, colTrim);
    }
    const railH = 0.88;
    const railY = by + 0.065;
    boxL(mbIron, 0, railY + railH, balcProj - 0.05, bw - 0.06, 0.055, 0.055, colIron);
    boxL(mbIron, 0, railY + 0.08, balcProj - 0.05, bw - 0.08, 0.04, 0.04, colIron);
    boxL(mbIron, -(bw * 0.5 - 0.05), railY + railH, balcProj * 0.5, 0.05, 0.055, balcProj - 0.08, colIron);
    boxL(mbIron, +(bw * 0.5 - 0.05), railY + railH, balcProj * 0.5, 0.05, 0.055, balcProj - 0.08, colIron);
    const nBal = clamp(Math.floor(bw / 0.28), 3, 9);
    for (let b = 0; b <= nBal; b++) {
      const bx = -(bw * 0.5 - 0.08) + ((bw - 0.16) * b) / nBal;
      const p = local(bx, railY + 0.08, balcProj - 0.05);
      safeCyl(mbIron, p[0], p[1], p[2], 0.018, 0.018, railH - 0.08, 6, colIron, { capTop: false, capBottom: false });
    }
  }
}

export function build() {
  const seed = hashStr(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed);

  const W = Number(SHARD.dimensionsM.widthX);
  const H = Number(SHARD.dimensionsM.heightY);
  const D = Number(SHARD.dimensionsM.depthZ);

  const briefMatch = String(SHARD.architecturalBrief || "").match(/(\d+)F/);
  const stories = clamp(briefMatch ? parseInt(briefMatch[1], 10) : Math.round(H / 3.5), 2, 6);

  const styles = ["colonial_cantera", "jalisco_modern", "neoclassical_tapatio", "terracotta_courtyard"];
  const style = styles[seed % styles.length];

  const rawPal = Array.isArray(SHARD.paletteHexes) && SHARD.paletteHexes.length >= 3
    ? SHARD.paletteHexes
    : ["#9A8B7C", "#C88A5A", "#5B4A3F"];
  const hexWall = sanitizeWarmHex(rawPal[0], "#9A8B7C");
  const hexTerr = sanitizeWarmHex(rawPal[1], "#C88A5A");
  const hexWood = sanitizeWarmHex(rawPal[2], "#5B4A3F");
  const uiAccent = sanitizeWarmHex(SHARD.uiAccentHex, "#FF6B00");

  const cWall = hexToLinear(hexWall);
  const cWallAlt = shadeColor(cWall, style === "terracotta_courtyard" ? 0.90 : 0.94);
  const cCantera = hexToLinear(sanitizeWarmHex("#C8B7A0"));
  const cPlinth = shadeColor(cCantera, 0.72);
  const cCurb = hexToLinear(sanitizeWarmHex("#8A8176"));
  const cSidewalk = hexToLinear(sanitizeWarmHex("#9E9386"));
  const cTerr = hexToLinear(hexTerr);
  const cTerrDark = shadeColor(cTerr, 0.76);
  const cWood = hexToLinear(hexWood);
  const cParota = hexToLinear(sanitizeWarmHex("#7A4A2E"));
  const cIron = hexToLinear(sanitizeWarmHex("#27211C"));
  const cGlass = hexToLinear(sanitizeWarmHex("#382B21"));
  const cGlassLit = hexToLinear(sanitizeWarmHex("#6A4728"));
  const cTinaco = hexToLinear(rng() > 0.45 ? "#26221F" : "#C4A882");
  const cFoliage = hexToLinear(sanitizeWarmHex(rng() > 0.5 ? "#355E3F" : "#44693E"));
  const cRoofDeck = hexToLinear(sanitizeWarmHex("#8F6954"));
  const cBrass = hexToLinear(sanitizeWarmHex("#C2924A"));
  const cGlow = hexToLinear(sanitizeWarmHex("#FFAE52"));
  const cSolar = hexToLinear(sanitizeWarmHex("#2B241E"));

  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
  const mStucco = scene.addMaterial("Stucco_Wall", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mTerr = scene.addMaterial("Terracotta_Clay", { roughnessFactor: 0.82, metallicFactor: 0.04 });
  const mWood = scene.addMaterial("Parota_Wood", { roughnessFactor: 0.72, metallicFactor: 0.05 });
  const mIron = scene.addMaterial("Forged_Iron", { roughnessFactor: 0.48, metallicFactor: 0.78 });
  const mGlass = scene.addMaterial("Bronze_Glazing", { roughnessFactor: 0.18, metallicFactor: 0.55 });
  const mBrass = scene.addMaterial("Warm_Brass", { roughnessFactor: 0.34, metallicFactor: 0.86 });
  const mGlow = scene.addMaterial("Amber_Lamp_Glow", {
    roughnessFactor: 0.28,
    metallicFactor: 0.0,
    emissiveFactor: [0.95, 0.55, 0.16],
  });
  const mFoliage = scene.addMaterial("Jalisco_Foliage", { roughnessFactor: 0.84, metallicFactor: 0.0 });

  const gCurb = scene.createMeshGroup("banqueta_curb");
  const gMass = scene.createMeshGroup("building_mass");
  const gWin = scene.createMeshGroup("facade_windows");
  const gEnt = scene.createMeshGroup("entrance_main");
  const gRoof = scene.createMeshGroup("azotea_roof");

  const curbStone = gCurb.addPrimitive(mCantera, "curb_stone");
  const curbTerr = gCurb.addPrimitive(mTerr, "curb_planter");
  const curbIron = gCurb.addPrimitive(mIron, "curb_iron");
  const curbLeaf = gCurb.addPrimitive(mFoliage, "curb_foliage");
  const curbGlow = gCurb.addPrimitive(mGlow, "curb_glow");

  const massStucco = gMass.addPrimitive(mStucco, "mass_stucco");
  const massTrim = gMass.addPrimitive(mCantera, "mass_trim");
  const massTerr = gMass.addPrimitive(mTerr, "mass_terracotta");
  const massWood = gMass.addPrimitive(mWood, "mass_wood");

  const winTrim = gWin.addPrimitive(mCantera, "win_trim");
  const winGlass = gWin.addPrimitive(mGlass, "win_glass");
  const winWood = gWin.addPrimitive(mWood, "win_wood");
  const winIron = gWin.addPrimitive(mIron, "win_iron");
  const winWall = gWin.addPrimitive(mStucco, "win_wall");
  const winTerr = gWin.addPrimitive(mTerr, "win_terr");

  const entTrim = gEnt.addPrimitive(mCantera, "ent_trim");
  const entStucco = gEnt.addPrimitive(mStucco, "ent_stucco");
  const entWood = gEnt.addPrimitive(mWood, "ent_wood");
  const entIron = gEnt.addPrimitive(mIron, "ent_iron");
  const entGlass = gEnt.addPrimitive(mGlass, "ent_glass");
  const entBrass = gEnt.addPrimitive(mBrass, "ent_brass");
  const entGlow = gEnt.addPrimitive(mGlow, "ent_glow");
  const entTerr = gEnt.addPrimitive(mTerr, "ent_terr");

  const roofStucco = gRoof.addPrimitive(mStucco, "roof_stucco");
  const roofTerr = gRoof.addPrimitive(mTerr, "roof_terr");
  const roofWood = gRoof.addPrimitive(mWood, "roof_wood");
  const roofIron = gRoof.addPrimitive(mIron, "roof_iron");
  const roofTrim = gRoof.addPrimitive(mCantera, "roof_trim");

  // Shared metric layout anchored with minY = 0.0000 and bounded <= 1.20x dimensionsM
  const curbH = 0.16;
  const curbDepth = clamp(D * 0.16, 0.58, 2.00);
  const sidePad = clamp(W * 0.022, 0.06, 0.30);
  const backZ = -D * 0.5;
  const frontZ = D * 0.5 - curbDepth * 0.72;
  const bldgD = frontZ - backZ;
  const bldgCz = (backZ + frontZ) * 0.5;
  const curbFrontZ = frontZ + curbDepth;
  const corniceOut = clamp(Math.min(W, D) * 0.025, 0.08, 0.22);

  const roofDeckY = H - 0.55;
  const parapetH = clamp(H * 0.085, 0.55, 0.88);
  const roofFeatureCap = Math.min(H * 1.18, H + 2.0) - roofDeckY;
  const usableH = roofDeckY - curbH;
  const groundH = clamp((usableH / stories) * 1.07, 2.95, 4.35);
  const upperStories = Math.max(1, stories - 1);
  const upperH = (usableH - groundH) / upperStories;
  const groundTopY = curbH + groundH;

  // Entrance dimensions (+Z street facade, strictly open recessed alcove)
  const doorW = clamp(W * (W < 6.5 ? 0.42 : 0.22), 1.45, 3.60);
  const doorH = Math.min(groundH - 0.36, clamp(groundH * 0.83, 2.48, 3.32));
  const doorTopY = curbH + doorH;
  const doorLeftX = -doorW * 0.5;
  const doorRightX = doorW * 0.5;
  const lobbyD = clamp(bldgD * 0.24, 0.85, 2.15);
  const lobbyBackZ = frontZ - lobbyD;
  const wallT = 0.28;

  // 1. BANQUETA CURB (Y = 0.0000 .. 0.1600m)
  const fullPadW = W + sidePad * 2;
  const fullPadD = curbFrontZ - backZ;
  const fullPadCz = (backZ + curbFrontZ) * 0.5;
  safeBox(curbStone, 0, curbH * 0.5, fullPadCz, fullPadW, curbH, fullPadD, cSidewalk, { aoStrength: 0.20 });

  // Beveled curb stone nose along +Z (touches exact y = 0.0000)
  const noseW = fullPadW + 0.04;
  const nCurbSegs = clamp(Math.round(noseW / 2.2), 3, 24);
  const cSegW = noseW / nCurbSegs;
  for (let i = 0; i < nCurbSegs; i++) {
    const sx = -noseW * 0.5 + (i + 0.5) * cSegW;
    const isRamp = Math.abs(sx) < doorW * 0.52;
    const segH = isRamp ? 0.095 : curbH;
    const cCol = shadeColor(cCurb, 0.94 + ((i % 2) * 0.06));
    safeBox(curbStone, sx, segH * 0.5, curbFrontZ + 0.05, cSegW - 0.02, segH, 0.14, cCol, { aoStrength: 0.24 });
    // Bevel ramp cap
    const x0 = sx - (cSegW - 0.02) * 0.5;
    const x1 = sx + (cSegW - 0.02) * 0.5;
    const yTop = isRamp ? 0.095 : curbH;
    curbStone.addFlatQuad(
      [x0, yTop, curbFrontZ - 0.02],
      [x0, yTop * 0.86, curbFrontZ + 0.12],
      [x1, yTop * 0.86, curbFrontZ + 0.12],
      [x1, yTop, curbFrontZ - 0.02],
      shadeColor(cCol, 1.04)
    );
  }
  // Raised sidewalk expansion paving bands
  const nSlabX = clamp(Math.round(fullPadW / 2.4), 2, 22);
  const slabStep = fullPadW / nSlabX;
  for (let i = 0; i < nSlabX; i++) {
    const sx = -fullPadW * 0.5 + (i + 0.5) * slabStep;
    safeBox(curbStone, sx, curbH + 0.008, frontZ + curbDepth * 0.5, slabStep - 0.06, 0.016, curbDepth - 0.12, shadeColor(cSidewalk, 0.97 + (i % 2) * 0.05), { aoStrength: 0.18 });
  }
  // Sidewalk bollards near outer corners
  for (const side of [-1, 1]) {
    const bx = side * (fullPadW * 0.5 - 0.34);
    const bz = curbFrontZ - 0.18;
    safeCyl(curbIron, bx, curbH, bz, 0.075, 0.058, 0.62, 8, cIron);
    curbIron.addSphere(bx, curbH + 0.64, bz, 0.064, 0.048, 0.064, 5, 8, cIron);
  }
  // Sidewalk streetlamp on wider fronts
  if (W >= 7.2) {
    const lx = -(fullPadW * 0.5 - 0.62);
    const lz = curbFrontZ - 0.22;
    safeCyl(curbIron, lx, curbH, lz, 0.11, 0.07, 0.65, 8, cIron);
    safeCyl(curbIron, lx, curbH + 0.65, lz, 0.052, 0.036, 2.55, 8, cIron);
    safeBox(curbIron, lx + 0.08, curbH + 3.22, lz, 0.32, 0.06, 0.06, cIron);
    curbGlow.addSphere(lx + 0.22, curbH + 3.12, lz, 0.10, 0.12, 0.10, 6, 8, cGlow);
  }

  // 2. BUILDING MASS (solid back/sides/upper floors; open ground-floor portal at entrance_main)
  const backMassD = lobbyBackZ - backZ;
  const backMassCz = (backZ + lobbyBackZ) * 0.5;
  safeBox(massStucco, 0, curbH + groundH * 0.5, backMassCz, W, groundH, backMassD, cWall);

  // Flanking ground-floor front wings leaving hollow entrance alcove centered at x = 0
  const wingW = W * 0.5 - doorW * 0.5;
  for (const side of [-1, 1]) {
    const wx = side * (doorW * 0.5 + wingW * 0.5);
    const wz = (lobbyBackZ + frontZ) * 0.5;
    safeBox(massStucco, wx, curbH + groundH * 0.5, wz, wingW, groundH, lobbyD, cWall);
    // Ground-floor stone wainscot plinth wrapping wing front and side
    safeBox(massTrim, wx, curbH + 0.42, frontZ + 0.035, wingW + 0.02, 0.84, 0.07, cPlinth);
    safeBox(massTrim, side * (W * 0.5 + 0.035), curbH + 0.42, bldgCz, 0.07, 0.84, bldgD + 0.04, cPlinth);
    // Corner pilaster / rustication
    const px = side * (W * 0.5 - 0.16);
    safeBox(massTrim, px, curbH + usableH * 0.5, frontZ + 0.06, 0.38, usableH, 0.12, cCantera);
    safeBox(massTrim, px, curbH + usableH * 0.5, backZ - 0.06, 0.38, usableH, 0.12, cCantera);
  }
  // Rear wainscot plinth
  safeBox(massTrim, 0, curbH + 0.42, backZ - 0.035, W + 0.06, 0.84, 0.07, cPlinth);
  // Spandrel wall above entrance opening on +Z (keeps opening completely unobstructed below doorTopY)
  const spandrelH = groundTopY - doorTopY;
  safeBox(massStucco, 0, doorTopY + spandrelH * 0.5, frontZ - wallT * 0.5, doorW + 0.04, spandrelH, wallT, cWall);

  // Upper stories mass with subtle color/band shift on top floor
  for (let f = 1; f < stories; f++) {
    const fy0 = groundTopY + (f - 1) * upperH;
    const col = f % 2 === 1 ? cWallAlt : cWall;
    safeBox(massStucco, 0, fy0 + upperH * 0.5, bldgCz, W, upperH, bldgD, col);
    // Story belt cornice molding
    massTrim.addCorniceProfile(0, fy0 - 0.06, bldgCz, W, corniceOut * 0.9, null, cCantera, {
      wrapRect: [W + 0.02, bldgD + 0.02],
      height: 0.22,
    });
  }
  // Primary roofline cornice entablature wrapping all 4 sides
  massTrim.addCorniceProfile(0, roofDeckY - 0.24, bldgCz, W, corniceOut * 1.15, null, cCantera, {
    wrapRect: [W + 0.02, bldgD + 0.02],
    height: 0.30,
  });
  // Terracotta frieze band beneath cornice
  safeBox(massTerr, 0, roofDeckY - 0.38, frontZ + 0.035, W + 0.06, 0.22, 0.07, cTerr);
  safeBox(massTerr, 0, roofDeckY - 0.38, backZ - 0.035, W + 0.06, 0.22, 0.07, cTerr);
  for (const side of [-1, 1]) {
    safeBox(massTerr, side * (W * 0.5 + 0.035), roofDeckY - 0.38, bldgCz, 0.07, 0.22, bldgD + 0.04, cTerr);
  }
  // Intermediate facade pilasters on wide fronts
  const nPil = clamp(Math.floor(W / 6.5) - 1, 0, 8);
  for (let p = 1; p <= nPil; p++) {
    const px = -W * 0.5 + (W * p) / (nPil + 1);
    if (Math.abs(px) < doorW * 0.5 + 0.38) continue;
    safeBox(massTrim, px, curbH + usableH * 0.5, frontZ + 0.055, 0.28, usableH, 0.11, shadeColor(cCantera, 0.96));
    safeBox(massTrim, px, curbH + usableH * 0.5, backZ - 0.055, 0.28, usableH, 0.11, shadeColor(cCantera, 0.94));
  }

  // 3. ENTRANCE MAIN (open recessed alcove on +Z, interior floor/walls/ceiling, jambs, transom, doors)
  safeBox(entTrim, 0, curbH + 0.02, (lobbyBackZ + frontZ + 0.18) * 0.5, doorW + 0.06, 0.04, lobbyD + 0.20, shadeColor(cPlinth, 1.08));
  safeBox(entTrim, 0, curbH + 0.06, frontZ + 0.12, doorW + 0.52, 0.08, 0.26, cCantera);
  // Left & right interior alcove cheek walls + parota wainscoting
  for (const side of [-1, 1]) {
    const ix = side * (doorW * 0.5 - 0.03);
    safeBox(entStucco, ix, curbH + doorH * 0.5, (lobbyBackZ + frontZ) * 0.5, 0.06, doorH, lobbyD, shadeColor(cWall, 0.92));
    safeBox(entWood, side * (doorW * 0.5 - 0.068), curbH + 0.55, (lobbyBackZ + frontZ) * 0.5, 0.025, 1.05, lobbyD - 0.10, cParota);
    // Exterior proud cantera door jambs
    safeBox(entTrim, side * (doorW * 0.5 + 0.14), curbH + doorH * 0.5, frontZ + 0.09, 0.28, doorH + 0.10, 0.22, cCantera);
    safeBox(entTrim, side * (doorW * 0.5 + 0.14), curbH + 0.26, frontZ + 0.11, 0.34, 0.52, 0.26, shadeColor(cPlinth, 1.05));
    // Flanking amber wall sconces
    const sx = side * (doorW * 0.5 + 0.36);
    const sy = curbH + Math.min(doorH * 0.72, 2.08);
    safeBox(entIron, sx, sy, frontZ + 0.07, 0.09, 0.22, 0.12, cIron);
    entGlow.addSphere(sx, sy + 0.02, frontZ + 0.16, 0.068, 0.088, 0.068, 6, 8, cGlow);
  }
  // Alcove soffit ceiling + warm downlight
  safeBox(entStucco, 0, doorTopY - 0.03, (lobbyBackZ + frontZ) * 0.5, doorW, 0.06, lobbyD, shadeColor(cCantera, 0.95));
  safeCyl(entIron, 0, doorTopY - 0.095, (lobbyBackZ + frontZ) * 0.55, 0.11, 0.13, 0.04, 10, cIron);
  entGlow.addSphere(0, doorTopY - 0.095, (lobbyBackZ + frontZ) * 0.55, 0.085, 0.035, 0.085, 5, 8, cGlow);
  // Exterior lintel / colonial arch + entry canopy
  safeBox(entTrim, 0, doorTopY + 0.12, frontZ + 0.12, doorW + 0.64, 0.22, 0.26, cCantera);
  if (style === "colonial_cantera" || style === "neoclassical_tapatio") {
    entTrim.addArch(0, doorTopY - 0.04, frontZ + 0.12, doorW + 0.44, Math.min(0.68, spandrelH + 0.34), 0.22, 0.16, 12, shadeColor(cCantera, 1.03), { spandrel: false, keystone: true });
  } else {
    // Cantilevered parota/terracotta marquesina canopy staying inside curb bounds
    const canD = Math.min(curbDepth * 0.58, 0.72);
    safeBox(entWood, 0, doorTopY + 0.24, frontZ + canD * 0.5, doorW + 0.66, 0.09, canD, cWood);
    safeBox(entIron, 0, doorTopY + 0.29, frontZ + canD * 0.5, doorW + 0.70, 0.035, canD + 0.04, cIron);
    for (const side of [-1, 1]) {
      safeBox(entIron, side * (doorW * 0.5 + 0.22), doorTopY + 0.06, frontZ + canD * 0.40, 0.05, 0.26, canD * 0.65, cIron);
    }
  }
  // Recessed double-leaf parota doors at back of alcove + glazed transom & sidelights
  const doorPlaneZ = lobbyBackZ + 0.14;
  const leafH = doorH - 0.58;
  const sideW = doorW > 2.2 ? clamp((doorW - 1.56) * 0.5, 0.26, 0.75) : 0;
  const innerDoorW = doorW - sideW * 2 - 0.14;
  const leafW = innerDoorW * 0.5 - 0.02;
  for (const side of [-1, 1]) {
    const lx = side * (leafW * 0.5 + 0.015);
    safeBox(entWood, lx, curbH + 0.04 + leafH * 0.5, doorPlaneZ, leafW, leafH, 0.08, cParota);
    safeBox(entWood, lx, curbH + 0.04 + leafH * 0.26, doorPlaneZ + 0.05, leafW * 0.72, leafH * 0.34, 0.025, shadeColor(cParota, 0.80));
    safeBox(entWood, lx, curbH + 0.04 + leafH * 0.72, doorPlaneZ + 0.05, leafW * 0.72, leafH * 0.32, 0.025, shadeColor(cParota, 0.82));
    // Vertical brass pull bar
    safeCyl(entBrass, side * 0.09, curbH + 0.92, doorPlaneZ + 0.095, 0.018, 0.018, 0.56, 8, cBrass);
    if (sideW >= 0.25) {
      const sx = side * (innerDoorW * 0.5 + sideW * 0.5 + 0.03);
      safeBox(entGlass, sx, curbH + 0.04 + leafH * 0.5, doorPlaneZ, sideW - 0.06, leafH - 0.08, 0.04, cGlassLit);
      safeBox(entIron, sx, curbH + 0.04 + leafH * 0.5, doorPlaneZ + 0.03, 0.035, leafH - 0.06, 0.04, cIron);
    }
  }
  // Transom beam & glowing amber transom glazing
  const transY = curbH + 0.04 + leafH + 0.04;
  const transH = Math.max(0.28, doorTopY - transY - 0.08);
  safeBox(entWood, 0, transY, doorPlaneZ + 0.02, doorW - 0.08, 0.075, 0.12, cWood);
  safeBox(entGlass, 0, transY + transH * 0.5 + 0.04, doorPlaneZ, doorW - 0.16, transH, 0.04, cGlassLit);
  safeBox(entGlow, 0, transY + transH * 0.5 + 0.04, doorPlaneZ - 0.03, doorW - 0.24, transH * 0.72, 0.02, shadeColor(cGlow, 0.65));

  // ADAPTIVE DETAILING BUDGET (hits [targetTris.min + 400, min(targetTris.max - 1200, targetTris.min + 4500)])
  const triLo = SHARD.targetTris.min + 400;
  const triHi = Math.min(SHARD.targetTris.max - 1200, SHARD.targetTris.min + 4500);
  const triAim = Math.round(triLo + Math.min(1800, (triHi - triLo) * 0.45));

  // 4. FACADE WINDOWS (all 4 sides, avoiding entrance_main and corners)
  const balcProjMax = clamp(curbDepth * 0.44, 0.22, 0.72);
  const frontBayTarget = W > 45 ? 7.8 : W > 20 ? 4.4 : W > 9 ? 3.2 : 2.5;
  const nFrontBays = clamp(Math.floor((W - 1.1) / frontBayTarget), 1, stories >= 4 ? 5 : 14);
  const frontBayW = (W - 1.1) / nFrontBays;
  const winWFront = clamp(frontBayW * 0.54, 0.85, 2.25);

  const sideBayTarget = bldgD > 18 ? 4.8 : stories >= 4 ? 4.2 : 3.4;
  const nSideBays = clamp(Math.floor((bldgD - 1.2) / sideBayTarget), 1, stories >= 4 ? 4 : 5);
  const sideBayW = (bldgD - 1.2) / nSideBays;
  const winWSide = clamp(sideBayW * 0.50, 0.78, 1.95);

  const rearBayTarget = W > 45 ? 11.0 : stories >= 4 ? 4.5 : 4.0;
  const nRearBays = clamp(Math.floor((W - 1.4) / rearBayTarget), 1, stories >= 4 ? 4 : 10);
  const rearBayW = (W - 1.4) / nRearBays;
  const winWRear = clamp(rearBayW * 0.48, 0.75, 1.85);

  for (let f = 0; f < stories; f++) {
    const fy0 = f === 0 ? curbH : groundTopY + (f - 1) * upperH;
    const fh = f === 0 ? groundH : upperH;
    const winH = clamp(fh * (f === 0 ? 0.50 : 0.56), 1.15, 2.05);
    const wy = fy0 + fh * 0.52;

    // +Z Front facade
    if (f === 0) {
      // Flanking wings only (never overlap entrance_main!)
      for (const side of [-1, 1]) {
        const wSpan = wingW - 0.85;
        if (wSpan < 0.78) continue;
        const nWing = clamp(Math.floor(wSpan / (W > 45 ? 9.0 : 3.5)), 1, 5);
        const step = wSpan / nWing;
        const startX = side < 0 ? (-W * 0.5 + 0.45) : (doorRightX + 0.40);
        for (let i = 0; i < nWing && countSceneTris(scene) < triHi - 1200; i++) {
          const wx = startX + (i + 0.5) * step;
          addFramedWindow(winWall, winGlass, winTrim, winWood, winIron, {
            cx: wx, cy: wy, cz: frontZ, face: "+Z",
            w: clamp(step * 0.56, 0.72, 2.0), h: winH,
            style, colTrim: cCantera, colSill: cPlinth, colGlass: cGlass, colMull: cIron,
            colWood: cWood, colIron: cIron, hasBalcony: false,
            hasShutters: (countSceneTris(scene) < triHi - 2400) && (style === "colonial_cantera" || style === "terracotta_courtyard"),
            balcProj: 0, lit: rng() > 0.62,
          });
        }
      }
    } else {
      for (let i = 0; i < nFrontBays && countSceneTris(scene) < triHi - 1000; i++) {
        const wx = -W * 0.5 + 0.55 + (i + 0.5) * frontBayW;
        const wantBalc = (countSceneTris(scene) < triHi - 2000) && (f === 1 ? (nFrontBays <= 4 || i % 2 === 0) : (i % 3 === 1));
        addFramedWindow(winWall, winGlass, winTrim, winWood, winIron, {
          cx: wx, cy: wy, cz: frontZ, face: "+Z",
          w: winWFront, h: winH,
          style, colTrim: cCantera, colSill: cPlinth, colGlass: rng() > 0.65 ? cGlassLit : cGlass, colMull: cIron,
          colWood: cParota, colIron: cIron, hasBalcony: wantBalc,
          hasShutters: !wantBalc && (countSceneTris(scene) < triHi - 2400) && (style === "colonial_cantera" || style === "terracotta_courtyard"),
          balcProj: balcProjMax, lit: rng() > 0.65,
        });
      }
    }

    // -Z Rear facade
    for (let i = 0; i < nRearBays && countSceneTris(scene) < triHi - 900; i++) {
      const wx = -W * 0.5 + 0.70 + (i + 0.5) * rearBayW;
      addFramedWindow(winWall, winGlass, winTrim, winWood, winIron, {
        cx: wx, cy: wy, cz: backZ, face: "-Z",
        w: winWRear, h: winH * 0.88,
        style, colTrim: cCantera, colSill: cPlinth, colGlass: cGlass, colMull: cIron,
        colWood: cWood, colIron: cIron, hasBalcony: false, hasShutters: false,
        balcProj: 0, lit: rng() > 0.75,
      });
    }

    // +X and -X Side facades
    for (const side of [-1, 1]) {
      const sx = side * W * 0.5;
      const face = side > 0 ? "+X" : "-X";
      for (let i = 0; i < nSideBays && countSceneTris(scene) < triHi - 900; i++) {
        const wz = backZ + 0.60 + (i + 0.5) * sideBayW;
        if (f === 0 && wz > lobbyBackZ - 0.55) continue;
        addFramedWindow(winWall, winGlass, winTrim, winWood, winIron, {
          cx: sx, cy: wy, cz: wz, face,
          w: winWSide, h: winH * 0.90,
          style, colTrim: cCantera, colSill: cPlinth, colGlass: cGlass, colMull: cIron,
          colWood: cWood, colIron: cIron, hasBalcony: false,
          hasShutters: (countSceneTris(scene) < triHi - 2400) && (style === "colonial_cantera"),
          balcProj: 0, lit: rng() > 0.70,
        });
      }
    }
  }

  // 5. AZOTEA ROOF (deck, parapet, tinaco, pergola, bulkhead, solar heater)
  safeBox(roofTerr, 0, roofDeckY + 0.04, bldgCz, W - 0.24, 0.08, bldgD - 0.24, cRoofDeck, { aoStrength: 0.22 });
  const pThick = 0.22;
  safeBox(roofStucco, 0, roofDeckY + parapetH * 0.5, frontZ - pThick * 0.5, W, parapetH, pThick, cWall);
  safeBox(roofStucco, 0, roofDeckY + parapetH * 0.5, backZ + pThick * 0.5, W, parapetH, pThick, cWall);
  for (const side of [-1, 1]) {
    safeBox(roofStucco, side * (W * 0.5 - pThick * 0.5), roofDeckY + parapetH * 0.5, bldgCz, pThick, parapetH, bldgD - pThick * 2, cWall);
    safeBox(roofTerr, side * (W * 0.5 - pThick * 0.5), roofDeckY + parapetH + 0.045, bldgCz, pThick + 0.08, 0.09, bldgD + 0.04, cTerrDark);
  }
  safeBox(roofTerr, 0, roofDeckY + parapetH + 0.045, frontZ - pThick * 0.5, W + 0.08, 0.09, pThick + 0.08, cTerrDark);
  safeBox(roofTerr, 0, roofDeckY + parapetH + 0.045, backZ + pThick * 0.5, W + 0.08, 0.09, pThick + 0.08, cTerrDark);

  // Tinaco water tank on masonry stand (clamped cleanly below roofFeatureCap)
  const tinX = clamp(-W * 0.24, -(W * 0.5 - 0.95), W * 0.5 - 0.95);
  const tinZ = clamp(backZ + 1.05, backZ + 0.85, frontZ - 0.95);
  const standH = clamp(roofFeatureCap * 0.22, 0.28, 0.55);
  const tankH = clamp(roofFeatureCap - standH - 0.14, 0.95, 1.38);
  const tankR = clamp(Math.min(W, bldgD) * 0.12, 0.42, 0.62);
  safeBox(roofTrim, tinX, roofDeckY + standH * 0.5, tinZ, tankR * 2.15, standH, tankR * 2.15, cPlinth);
  roofIron.addLathe(tinX, roofDeckY + standH, tinZ, [
    [tankR * 0.92, 0.0],
    [tankR, tankH * 0.08],
    [tankR * 0.96, tankH * 0.24],
    [tankR, tankH * 0.30],
    [tankR, tankH * 0.52],
    [tankR * 0.95, tankH * 0.58],
    [tankR, tankH * 0.66],
    [tankR * 0.97, tankH * 0.86],
    [tankR * 0.72, tankH * 0.94],
    [tankR * 0.34, tankH],
    [tankR * 0.34, tankH + 0.08],
    [0.01, tankH + 0.09],
  ], 14, cTinaco);
  safeCyl(roofIron, tinX + tankR * 0.9, roofDeckY, tinZ, 0.025, 0.025, standH + tankH * 0.72, 6, cIron);

  // Roof pergola / terrace shade structure
  const pergW = clamp(W * 0.44, 1.8, Math.min(8.5, W - 1.0));
  const pergD = clamp(bldgD * 0.44, 1.6, Math.min(6.5, bldgD - 1.2));
  const pergX = clamp(W * 0.16, -(W * 0.5 - pergW * 0.5 - 0.38), W * 0.5 - pergW * 0.5 - 0.38);
  const pergZ = clamp(frontZ - pergD * 0.5 - 0.52, backZ + pergD * 0.5 + 0.45, frontZ - pergD * 0.5 - 0.38);
  const pergH = clamp(roofFeatureCap * 0.88, 1.25, 1.98);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = pergX + sx * (pergW * 0.5 - 0.10);
      const pz = pergZ + sz * (pergD * 0.5 - 0.10);
      safeBox(roofWood, px, roofDeckY + pergH * 0.5, pz, 0.12, pergH, 0.12, cParota);
      safeBox(roofTrim, px, roofDeckY + 0.10, pz, 0.20, 0.20, 0.20, cCantera);
    }
    safeBox(roofWood, pergX + sx * (pergW * 0.5 - 0.10), roofDeckY + pergH, pergZ, 0.14, 0.15, pergD + 0.22, cWood);
  }
  const nPergBeams = clamp(Math.floor(pergD / 0.36), 4, 14);
  for (let i = 0; i < nPergBeams; i++) {
    const bz = pergZ - pergD * 0.5 + ((pergD * (i + 0.5)) / nPergBeams);
    safeBox(roofWood, pergX, roofDeckY + pergH + 0.09, bz, pergW + 0.22, 0.09, 0.065, cParota);
  }

  // Solar thermal water heater / HVAC unit
  const hvacX = clamp(W * 0.12, -(W * 0.5 - 1.0), W * 0.5 - 1.0);
  const hvacZ = clamp(backZ + 1.0, backZ + 0.8, frontZ - 0.9);
  const hvacH = Math.min(0.82, roofFeatureCap * 0.55);
  safeBox(roofTrim, hvacX, roofDeckY + hvacH * 0.5, hvacZ, 1.10, hvacH, 0.72, cCurb);
  safeCyl(roofIron, hvacX, roofDeckY + hvacH, hvacZ, 0.24, 0.24, 0.14, 10, cIron);

  // Pass 1: Terracotta barrel-tile courses along parapet coping edges
  if (countSceneTris(scene) < triAim) {
    const tileStep = clamp(W / 32, 0.22, 0.44);
    const nFrontT = Math.min(Math.floor(W / tileStep), 90);
    for (let i = 0; i < nFrontT && countSceneTris(scene) < triAim; i++) {
      const tx = -W * 0.5 + (i + 0.5) * (W / nFrontT);
      const col = shadeColor(cTerr, 0.88 + ((i * 7) % 5) * 0.05);
      addTileRib(roofTerr, tx, roofDeckY + parapetH + 0.09, frontZ - 0.02, tx, roofDeckY + parapetH + 0.02, frontZ + 0.16, tileStep * 0.34, 0.085, col, { aoStrength: 0.25 });
      if (countSceneTris(scene) < triAim) {
        addTileRib(roofTerr, tx, roofDeckY + parapetH + 0.09, backZ + 0.02, tx, roofDeckY + parapetH + 0.02, backZ - 0.14, tileStep * 0.34, 0.085, shadeColor(col, 0.94), { aoStrength: 0.25 });
      }
    }
    const sideStep = clamp(bldgD / 24, 0.22, 0.44);
    const nSideT = Math.min(Math.floor(bldgD / sideStep), 60);
    for (const side of [-1, 1]) {
      const ex = side * (W * 0.5 - 0.02);
      const ox = side * (W * 0.5 + 0.14);
      for (let i = 0; i < nSideT && countSceneTris(scene) < triAim; i++) {
        const tz = backZ + (i + 0.5) * (bldgD / nSideT);
        addTileRib(roofTerr, ex, roofDeckY + parapetH + 0.09, tz, ox, roofDeckY + parapetH + 0.02, tz, sideStep * 0.34, 0.08, shadeColor(cTerr, 0.92), { aoStrength: 0.25 });
      }
    }
  }

  // Pass 2: Classic dentil cornice blocks under roofline + upper belt course
  if (countSceneTris(scene) < triAim) {
    const dentStep = clamp(W / 44, 0.20, 0.38);
    const nD = Math.min(Math.floor((W - 0.4) / dentStep), 110);
    for (let i = 0; i < nD && countSceneTris(scene) < triAim; i++) {
      const dx = -(W * 0.5 - 0.2) + (i + 0.5) * ((W - 0.4) / nD);
      safeBox(massTrim, dx, roofDeckY - 0.28, frontZ + 0.06, dentStep * 0.46, 0.11, 0.09, shadeColor(cCantera, 1.02));
      if (countSceneTris(scene) < triAim) {
        safeBox(massTrim, dx, roofDeckY - 0.28, backZ - 0.06, dentStep * 0.46, 0.11, 0.09, shadeColor(cCantera, 0.95));
      }
    }
  }

  // Pass 3: Streetscape terracotta planters with multi-lobe Jalisco foliage along +Z banqueta
  if (countSceneTris(scene) < triAim) {
    const pCount = clamp(Math.floor(W / 2.2), 2, 12);
    for (let i = 0; i < pCount && countSceneTris(scene) < triAim; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const rank = Math.floor(i / 2);
      const px = side * (doorW * 0.5 + 0.48 + rank * 1.15);
      if (Math.abs(px) > W * 0.5 - 0.22) continue;
      const pz = frontZ + clamp(curbDepth * 0.34, 0.20, 0.48);
      const potH = 0.38;
      curbTerr.addLathe(px, curbH, pz, [
        [0.14, 0.0],
        [0.20, potH * 0.85],
        [0.23, potH * 0.90],
        [0.22, potH],
        [0.18, potH],
        [0.16, potH * 0.72],
      ], 10, cTerr);
      curbLeaf.addSphere(px, curbH + potH + 0.18, pz, 0.20, 0.19, 0.20, 6, 8, cFoliage);
      for (let l = 0; l < 4 && countSceneTris(scene) < triAim; l++) {
        const a = (Math.PI * 2 * l) / 4 + i * 0.5;
        curbLeaf.addSphere(px + Math.cos(a) * 0.11, curbH + potH + 0.12, pz + Math.sin(a) * 0.11, 0.12, 0.11, 0.12, 5, 7, shadeColor(cFoliage, 0.88 + l * 0.06));
      }
    }
  }

  // Pass 4: Entrance wrought-iron transom grille + sidewalk tactile paver strip
  if (countSceneTris(scene) < triAim) {
    const nBars = clamp(Math.floor(doorW / 0.16), 8, 22);
    for (let i = 0; i < nBars && countSceneTris(scene) < triAim; i++) {
      const bx = doorLeftX + 0.12 + ((doorW - 0.24) * i) / (nBars - 1);
      safeCyl(entIron, bx, transY + 0.04, doorPlaneZ + 0.04, 0.014, 0.014, transH, 6, cIron, { capTop: false, capBottom: false });
    }
    const nTac = Math.min(Math.floor((fullPadW - 0.6) / 0.34), 80);
    for (let i = 0; i < nTac && countSceneTris(scene) < triAim; i++) {
      const tx = -(fullPadW * 0.5 - 0.3) + (i + 0.5) * ((fullPadW - 0.6) / nTac);
      safeBox(curbStone, tx, curbH + 0.014, curbFrontZ - 0.16, 0.20, 0.022, 0.18, shadeColor(cTerr, 0.82));
    }
  }

  // Pass 5: Solar heater vacuum tube array on azotea roof (with grounded frame legs)
  if (countSceneTris(scene) < triAim) {
    const shX = clamp(-W * 0.08, -(W * 0.5 - 1.1), W * 0.5 - 1.1);
    const shZ = clamp(bldgCz + 0.25, backZ + 1.0, frontZ - 1.0);
    const shTankY = roofDeckY + Math.min(1.05, roofFeatureCap * 0.66);
    const legH = shTankY - roofDeckY - 0.12;
    for (const ls of [-0.52, 0.52]) {
      safeBox(roofIron, shX + ls, roofDeckY + legH * 0.5, shZ, 0.055, legH, 0.055, cIron);
      safeBox(roofIron, shX + ls, roofDeckY + 0.12, shZ + 0.88, 0.055, 0.24, 0.055, cIron);
      safeBox(roofIron, shX + ls, roofDeckY + 0.08, shZ + 0.44, 0.05, 0.05, 0.90, cIron);
    }
    safeBox(roofIron, shX, shTankY, shZ, 1.25, 0.32, 0.32, cSolar);
    const nTubes = 12;
    for (let i = 0; i < nTubes && countSceneTris(scene) < triAim; i++) {
      const tx = shX - 0.52 + (1.04 * i) / (nTubes - 1);
      roofIron.addTube([[tx, shTankY - 0.06, shZ + 0.08], [tx, roofDeckY + 0.22, shZ + 0.88]], 0.024, 6, cSolar);
    }
  }

  // Pass 6: Upper facade parota vertical louver brise-soleil screen across front frieze band
  if (countSceneTris(scene) < triAim) {
    const louverSpan = Math.min(W - 0.5, 42);
    const nLouv = Math.min(Math.floor(louverSpan / 0.16), 95);
    for (let i = 0; i < nLouv && countSceneTris(scene) < triAim; i++) {
      const lx = -louverSpan * 0.5 + (i + 0.5) * (louverSpan / nLouv);
      safeBox(winWood, lx, roofDeckY - 0.52, frontZ + 0.085, 0.038, 0.24, 0.075, shadeColor(cParota, 0.90 + (i % 3) * 0.05));
    }
  }

  // Pass 7: Azotea clay celosia privacy screen & balustrade railing until triAim reached
  let celLayer = 0;
  while (countSceneTris(scene) < triAim && celLayer < 6) {
    const screenW = W - 0.60;
    const rowStep = clamp(screenW / 24, 0.16, 0.34);
    const cols = clamp(Math.floor(screenW / rowStep), 10, 48);
    const stepX = screenW / cols;
    const rowY = roofDeckY + parapetH + 0.16 + (celLayer % 3) * 0.11;
    const baseZ = (celLayer < 3) ? (frontZ - 0.36 - celLayer * 0.09) : (backZ + 0.36 + (celLayer - 3) * 0.09);
    for (let i = 0; i < cols && countSceneTris(scene) < triAim; i++) {
      const cx = -screenW * 0.5 + (i + 0.5) * stepX;
      safeBox(roofTerr, cx, rowY, baseZ, stepX * 0.58, 0.082, 0.068, shadeColor(cTerr, 0.88 + ((i + celLayer) % 3) * 0.07));
      if (countSceneTris(scene) < triAim && (i + celLayer) % 2 === 0) {
        safeCyl(roofIron, cx, roofDeckY + 0.08, baseZ, 0.014, 0.014, parapetH + 0.08, 6, cIron, { capTop: false, capBottom: false });
      }
    }
    celLayer++;
  }

  // Pass 8: Guarantee narrow/tall lots always clear triLo via fine roof terrace terracotta slats
  let slatRow = 0;
  while (countSceneTris(scene) < triAim && slatRow < 18) {
    const azW = W - 0.72;
    const azD = bldgD - 0.72;
    const zRow = backZ + 0.36 + ((azD * (slatRow + 0.5)) / 18);
    const nCols = clamp(Math.floor(azW / 0.20), 12, 42);
    const stepX = azW / nCols;
    for (let i = 0; i < nCols && countSceneTris(scene) < triAim; i++) {
      const sx = -azW * 0.5 + (i + 0.5) * stepX;
      addTileRib(roofTerr, sx, roofDeckY + 0.085, zRow - 0.08, sx, roofDeckY + 0.085, zRow + 0.08, Math.max(0.028, stepX * 0.28), 0.042, shadeColor(cTerr, 0.84 + ((i + slatRow) % 4) * 0.05), { aoStrength: 0.20 });
    }
    slatRow++;
  }

  // Register exact required named glTF nodes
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
    builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat,
    lon: SHARD.lon,
    catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg,
    streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM,
    uiAccentHex: uiAccent,
    parts: [...SHARD.requiredParts],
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
  console.log("[BUILT]", SHARD.id, res.stats.triangles + " tris", res.stats.kb + " KB", "minY=" + res.stats.bboxMin[1]);
}
