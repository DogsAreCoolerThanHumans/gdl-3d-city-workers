#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {
  "id": "B7530",
  "wave": 26,
  "category": "block",
  "title": "Bloque Real Vallarta Calle Sebastian Bach #1030",
  "lat": 20.673289,
  "lon": -103.423995,
  "catedralOffsetM": [
    -7952.8,
    0,
    379.9
  ],
  "yawDeg": 170.8,
  "streetFrontAzimuthDeg": 170.8,
  "priority": 0,
  "targetTris": {
    "min": 6500,
    "max": 32000
  },
  "maxFileKb": 4096,
  "dimensionsM": {
    "widthX": 12.7,
    "heightY": 20.4,
    "depthZ": 11
  },
  "uiAccentHex": "#2D6A4F",
  "paletteHexes": [
    "#EDE4D7",
    "#D49B63",
    "#524940",
    "#C46E42",
    "#F4ECE0"
  ],
  "architecturalBrief": "Centimeter-exact 6-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 145.5m from spawn). Footprint 12.7x11.0m, height 20.4m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.",
  "requiredParts": [
    "banqueta_018m_curb",
    "primary_building_mass",
    "street_facade_windows",
    "entrance_main",
    "azotea_roof_parapet"
  ],
  "deliveryDir": "deliveries/B7530_real_vallarta_calle_sebastian_bach_1030",
  "glbFile": "B7530_real_vallarta_calle_sebastian_bach_1030.glb"
};

const SPEC = {"seed":271687792,"stories":6,"style":"modernista_tapatia","stuccoMix":0.16,"darkTinaco":false,"frontBays":3,"sideBays":2,"rearBays":2,"balconyPattern":"alternate","balconyVariant":1,"balconySkip":"checker","picketCount":7,"julietCount":5,"gfBars":4,"sideBars":3,"rearBars":3,"paverCols":12,"paverRows":3,"tileCols":5,"tileRows":4,"quoinRows":12,"corbelCount":7,"copingStep":2.2,"tinacoSegs":12,"solarTubes":9,"tubeSegs":5,"domeSegs":6,"potSegs":10,"leafSegs":6,"pergolaSlats":7,"roofTiles":6};

function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeWarmHex(hex, fallback) {
  const s = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(s)) return fallback;
  const r = parseInt(s.slice(0, 2), 16);
  const g = parseInt(s.slice(2, 4), 16);
  const b = parseInt(s.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) return fallback;
  return "#" + s.toUpperCase();
}

function mixHex(aHex, bHex, t) {
  const a = String(aHex).replace(/^#/, "");
  const b = String(bHex).replace(/^#/, "");
  const k = clamp(t, 0, 1);
  const ch = (i) => {
    const va = parseInt(a.slice(i, i + 2), 16);
    const vb = parseInt(b.slice(i, i + 2), 16);
    return Math.round(va + (vb - va) * k).toString(16).padStart(2, "0");
  };
  return sanitizeWarmHex("#" + ch(0) + ch(2) + ch(4), "#C88446");
}

function addQuadZ(mb, cx, cy, z, w, h, facing, rgba, opts = {}) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  if (facing > 0) {
    mb.addFlatQuad([cx - hw, cy - hh, z], [cx + hw, cy - hh, z], [cx + hw, cy + hh, z], [cx - hw, cy + hh, z], rgba, opts);
  } else {
    mb.addFlatQuad([cx + hw, cy - hh, z], [cx - hw, cy - hh, z], [cx - hw, cy + hh, z], [cx + hw, cy + hh, z], rgba, opts);
  }
}

function addQuadX(mb, x, cy, cz, d, h, facing, rgba, opts = {}) {
  const hd = d * 0.5;
  const hh = h * 0.5;
  if (facing > 0) {
    mb.addFlatQuad([x, cy - hh, cz + hd], [x, cy - hh, cz - hd], [x, cy + hh, cz - hd], [x, cy + hh, cz + hd], rgba, opts);
  } else {
    mb.addFlatQuad([x, cy - hh, cz - hd], [x, cy - hh, cz + hd], [x, cy + hh, cz + hd], [x, cy + hh, cz - hd], rgba, opts);
  }
}

function addQuadTopY(mb, cx, y, cz, w, d, rgba, opts = {}) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  mb.addFlatQuad([cx - hw, y, cz + hd], [cx + hw, y, cz + hd], [cx + hw, y, cz - hd], [cx - hw, y, cz - hd], rgba, opts);
}

// Triangular-prism slender bar (6 tris instead of 12) for lean crisp herreria pickets
function addThinBarX(mb, cx, cy, cz, w, h, d, facing, rgba) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const zBack = cz - facing * d * 0.5;
  const zTip = cz + facing * d * 0.5;
  const pBL = [cx - hw, cy - hh, zBack];
  const pBR = [cx + hw, cy - hh, zBack];
  const pBT = [cx, cy - hh, zTip];
  const pTL = [cx - hw, cy + hh, zBack];
  const pTR = [cx + hw, cy + hh, zBack];
  const pTT = [cx, cy + hh, zTip];
  if (facing > 0) {
    mb.addFlatQuad(pBL, pBT, pTT, pTL, rgba);
    mb.addFlatQuad(pBT, pBR, pTR, pTT, shadeColor(rgba, 0.90));
    mb.addFlatQuad(pBR, pBL, pTL, pTR, shadeColor(rgba, 0.80));
  } else {
    mb.addFlatQuad(pBT, pBL, pTL, pTT, rgba);
    mb.addFlatQuad(pBR, pBT, pTT, pTR, shadeColor(rgba, 0.90));
    mb.addFlatQuad(pBL, pBR, pTR, pTL, shadeColor(rgba, 0.80));
  }
}

function addWallWindowX(mGlass, mBack, mFrame, mIron, mWood, cx, y0, zCenter, winW, winH, facing, opts = {}) {
  const s = facing > 0 ? 1 : -1;
  const hero = opts.hero !== false;
  const frameD = opts.frameD ?? (hero ? 0.19 : 0.14);
  const sillProj = opts.sillProj ?? (hero ? 0.14 : 0.09);
  const jambT = opts.jambT ?? 0.10;
  const lintelH = opts.lintelH ?? 0.13;
  const sillH = opts.sillH ?? 0.10;
  const colTrim = opts.trimCol;
  const colGlass = opts.glassCol;
  const colBack = opts.backCol;
  const colIron = opts.ironCol;
  const colWood = opts.woodCol;

  const glassW = Math.max(0.45, winW - jambT * 2);
  const glassH = Math.max(0.55, winH - sillH - lintelH);
  const glassCy = y0 + sillH + glassH * 0.5;
  const zFrame = zCenter + s * (frameD * 0.28);

  // Recessed glazed reveal + dark warm backing (single outward quads!)
  addQuadZ(mBack, cx, glassCy, zCenter + s * 0.008, glassW, glassH, s, colBack);
  addQuadZ(mGlass, cx, glassCy, zCenter + s * 0.022, glassW, glassH, s, colGlass);

  if (opts.hasBlinds) {
    const blindH = glassH * 0.34;
    addQuadZ(mBack, cx, y0 + sillH + glassH - blindH * 0.5 - 0.02, zCenter + s * 0.015, glassW - 0.08, blindH, s, shadeColor(colWood, 1.04));
  }

  // Projecting stone sill & lintel
  mFrame.addBox(cx, y0 + sillH * 0.5, zCenter + s * (sillProj * 0.45), winW + 0.12, sillH, frameD + sillProj, shadeColor(colTrim, 1.04), { skipBottom: !hero });
  mFrame.addBox(cx, y0 + winH - lintelH * 0.5, zCenter + s * (sillProj * 0.30), winW + 0.14, lintelH, frameD + sillProj * 0.72, shadeColor(colTrim, 0.98), { skipBottom: !hero });
  if (opts.visorDepth && opts.visorDepth > 0.08) {
    mFrame.addBox(cx, y0 + winH + 0.07, zCenter + s * (opts.visorDepth * 0.5), winW + 0.26, 0.09, opts.visorDepth, shadeColor(colTrim, 0.92));
  }

  // Left & right projecting jambs
  mFrame.addBox(cx - (winW - jambT) * 0.5, glassCy, zFrame, jambT, glassH, frameD, colTrim, { skipBottom: true });
  mFrame.addBox(cx + (winW - jambT) * 0.5, glassCy, zFrame, jambT, glassH, frameD, colTrim, { skipBottom: true });

  // Crisp mullions
  const zMul = zCenter + s * 0.042;
  addQuadZ(mIron, cx, glassCy, zMul + s * 0.012, 0.055, glassH, s, colIron);
  const transomY = y0 + sillH + glassH * (opts.transomRatio ?? 0.68);
  addQuadZ(mIron, cx, transomY, zMul + s * 0.012, glassW, 0.05, s, colIron);
  if (hero && winW > 1.75) {
    addQuadZ(mIron, cx - glassW * 0.25, glassCy, zMul + s * 0.012, 0.04, glassH, s, colIron);
    addQuadZ(mIron, cx + glassW * 0.25, glassCy, zMul + s * 0.012, 0.04, glassH, s, colIron);
  }
  if (opts.extraGrid) {
    addQuadZ(mIron, cx, y0 + sillH + glassH * 0.33, zMul + s * 0.012, glassW, 0.036, s, colIron);
  }

  // Optional wrought-iron protection grille bars
  if (opts.securityBars && opts.securityBars > 0) {
    const count = opts.securityBars;
    const zBar = zCenter + s * 0.085;
    for (let i = 0; i < count; i++) {
      const bx = cx - glassW * 0.42 + (glassW * 0.84 * i) / Math.max(1, count - 1);
      addThinBarX(mIron, bx, glassCy, zBar, 0.028, glassH + 0.01, 0.026, s, colIron);
    }
    mIron.addBox(cx, y0 + sillH + 0.14, zBar, glassW + 0.02, 0.026, 0.03, colIron, { skipBottom: true });
    mIron.addBox(cx, y0 + sillH + glassH - 0.14, zBar, glassW + 0.02, 0.026, 0.03, colIron, { skipBottom: true });
  }
}

function addWallWindowZ(mGlass, mBack, mFrame, mIron, cx, y0, cz, winW, winH, facing, opts = {}) {
  const s = facing > 0 ? 1 : -1;
  const frameD = opts.frameD ?? 0.14;
  const sillProj = opts.sillProj ?? 0.09;
  const jambT = opts.jambT ?? 0.09;
  const lintelH = opts.lintelH ?? 0.12;
  const sillH = opts.sillH ?? 0.09;
  const colTrim = opts.trimCol;
  const colGlass = opts.glassCol;
  const colBack = opts.backCol;
  const colIron = opts.ironCol;

  const glassW = Math.max(0.45, winW - jambT * 2);
  const glassH = Math.max(0.55, winH - sillH - lintelH);
  const glassCy = y0 + sillH + glassH * 0.5;

  addQuadX(mBack, cx + s * 0.008, glassCy, cz, glassW, glassH, s, colBack);
  addQuadX(mGlass, cx + s * 0.022, glassCy, cz, glassW, glassH, s, colGlass);
  mFrame.addBox(cx + s * (sillProj * 0.45), y0 + sillH * 0.5, cz, frameD + sillProj, sillH, winW + 0.10, shadeColor(colTrim, 1.04), { skipBottom: true });
  mFrame.addBox(cx + s * (sillProj * 0.30), y0 + winH - lintelH * 0.5, cz, frameD + sillProj * 0.65, lintelH, winW + 0.12, shadeColor(colTrim, 0.98), { skipBottom: true });
  mFrame.addBox(cx + s * (frameD * 0.22), glassCy, cz - (winW - jambT) * 0.5, frameD, glassH, jambT, colTrim, { skipBottom: true });
  mFrame.addBox(cx + s * (frameD * 0.22), glassCy, cz + (winW - jambT) * 0.5, frameD, glassH, jambT, colTrim, { skipBottom: true });
  addQuadX(mIron, cx + s * 0.044, glassCy, cz, 0.045, glassH, s, colIron);
  addQuadX(mIron, cx + s * 0.044, y0 + sillH + glassH * 0.64, cz, glassW, 0.042, s, colIron);
  if (opts.julietBars && opts.julietBars > 0) {
    const railH = Math.min(0.84, winH * 0.44);
    const barZ0 = cz - glassW * 0.44;
    const barSpan = glassW * 0.88;
    const xBar = cx + s * 0.12;
    mIron.addBox(xBar, y0 + sillH + railH, cz, 0.036, 0.038, barSpan + 0.10, colIron, { skipBottom: true });
    for (let i = 0; i < opts.julietBars; i++) {
      const bz = barZ0 + (barSpan * i) / Math.max(1, opts.julietBars - 1);
      mIron.addBox(xBar, y0 + sillH + railH * 0.5, bz, 0.024, railH - 0.04, 0.024, colIron, { skipBottom: true });
    }
  }
}

function addBalcony(mSlab, mIron, mGlass, mWood, cx, yFloor, frontZ, balW, balD, colSlab, colIron, colGlass, colWood, variant, picketCount) {
  const slabH = 0.16;
  const railH = 0.98;
  const cz = frontZ + balD * 0.5;
  mSlab.addBox(cx, yFloor - slabH * 0.5, cz, balW, slabH, balD, shadeColor(colSlab, 0.98));
  mSlab.addBox(cx, yFloor + 0.04, frontZ + balD - 0.05, balW, 0.08, 0.10, shadeColor(colSlab, 1.03), { skipBottom: true });

  const frontRailZ = frontZ + balD - 0.05;
  const leftX = cx - balW * 0.5 + 0.05;
  const rightX = cx + balW * 0.5 - 0.05;

  // Handrail + bottom bar + side rails
  mIron.addBox(cx, yFloor + railH, frontRailZ, balW, 0.048, 0.056, colIron);
  mIron.addBox(cx, yFloor + 0.14, frontRailZ, balW, 0.036, 0.042, colIron, { skipBottom: true });
  mIron.addBox(leftX, yFloor + railH, cz, 0.046, 0.046, balD, colIron);
  mIron.addBox(rightX, yFloor + railH, cz, 0.046, 0.046, balD, colIron);
  for (const px of [leftX, rightX]) {
    mIron.addBox(px, yFloor + railH * 0.5, frontRailZ, 0.064, railH, 0.064, colIron, { skipBottom: true });
  }

  if (variant === "glass_herreria") {
    addQuadZ(mGlass, cx, yFloor + 0.54, frontRailZ + 0.01, balW - 0.14, 0.72, 1, colGlass);
    addQuadZ(mGlass, cx, yFloor + 0.54, frontRailZ - 0.01, balW - 0.14, 0.72, -1, shadeColor(colGlass, 0.90));
    const nDiv = Math.max(2, Math.round(picketCount * 0.45));
    for (let i = 1; i < nDiv; i++) {
      const px = leftX + ((rightX - leftX) * i) / nDiv;
      addThinBarX(mIron, px, yFloor + 0.55, frontRailZ, 0.04, 0.84, 0.032, 1, colIron);
    }
    for (let i = 1; i <= 2; i++) {
      const bz = frontZ + (balD * i) / 3;
      mIron.addBox(leftX, yFloor + 0.56, bz, 0.024, 0.82, 0.024, colIron, { skipBottom: true });
      mIron.addBox(rightX, yFloor + 0.56, bz, 0.024, 0.82, 0.024, colIron, { skipBottom: true });
    }
  } else if (variant === "timber_screen") {
    mWood.addBox(cx, yFloor + railH + 0.026, frontRailZ, balW + 0.02, 0.035, 0.085, colWood, { skipBottom: true });
    const n = Math.max(5, picketCount);
    for (let i = 0; i < n; i++) {
      const px = leftX + 0.08 + ((rightX - leftX - 0.16) * i) / Math.max(1, n - 1);
      addThinBarX(mWood, px, yFloor + 0.56, frontRailZ, 0.046, 0.80, 0.032, 1, i % 2 === 0 ? colWood : shadeColor(colWood, 0.88));
    }
    mIron.addBox(leftX, yFloor + 0.56, cz, 0.028, 0.04, balD, colIron, { skipBottom: true });
    mIron.addBox(rightX, yFloor + 0.56, cz, 0.028, 0.04, balD, colIron, { skipBottom: true });
  } else {
    const n = Math.max(5, picketCount);
    for (let i = 0; i < n; i++) {
      const px = leftX + 0.08 + ((rightX - leftX - 0.16) * i) / Math.max(1, n - 1);
      addThinBarX(mIron, px, yFloor + 0.56, frontRailZ, 0.028, 0.80, 0.026, 1, colIron);
    }
    mIron.addBox(cx, yFloor + 0.82, frontRailZ, balW - 0.10, 0.028, 0.032, colIron, { skipBottom: true });
    mIron.addBox(leftX, yFloor + 0.56, cz, 0.026, 0.036, balD, colIron, { skipBottom: true });
    mIron.addBox(rightX, yFloor + 0.56, cz, 0.026, 0.036, balD, colIron, { skipBottom: true });
  }

  for (const bx of [cx - balW * 0.34, cx + balW * 0.34]) {
    mSlab.addBox(bx, yFloor - slabH - 0.09, frontZ + balD * 0.34, 0.14, 0.16, balD * 0.58, shadeColor(colSlab, 0.84));
  }
}

export function build() {
  const rng = makeRng(SPEC.seed);
  const { widthX, heightY, depthZ } = SHARD.dimensionsM;
  const stories = SPEC.stories;
  const style = SPEC.style;

  const pal = (SHARD.paletteHexes || []).map((h, i) =>
    sanitizeWarmHex(h, ["#E8DDD0", "#C88446", "#4A433B", "#B56A3B", "#F2E9DC"][i % 5])
  );
  const hexMain = pal[0] || "#E8DDD0";
  const hexAccent = pal[1] || "#C88446";
  const hexDark = pal[2] || "#4A433B";
  const hexTerra = pal[3] || "#B56A3B";
  const hexLight = pal[4] || "#F2E9DC";

  const colStucco = hexToLinear(mixHex(hexMain, hexLight, SPEC.stuccoMix));
  const colStuccoLight = hexToLinear(hexLight);
  const colCantera = hexToLinear(mixHex(hexAccent, hexMain, 0.28));
  const colTerra = hexToLinear(mixHex(hexTerra, "#9D472F", 0.32));
  const colIron = hexToLinear(mixHex(hexDark, "#28221D", 0.45));
  const colConcrete = hexToLinear(mixHex("#ABA193", hexMain, 0.20));
  const colGlass = hexToLinear("#3B3126");
  const colBack = hexToLinear("#292017");
  const colWood = hexToLinear(mixHex("#7D4E2B", hexAccent, 0.25));
  const colWarmGlow = hexToLinear("#FFB85C");
  const colTinaco = hexToLinear(SPEC.darkTinaco ? "#332C26" : "#BCA98D");
  const colSolar = hexToLinear("#A89882");
  const colFoliage = hexToLinear("#4D6040");
  const colImper = hexToLinear(mixHex("#9E4B32", hexTerra, 0.42));

  const scene = new GltfSceneBuilder(SHARD.id + "_" + style);

  const matStucco = scene.addMaterial("Stucco_Main", { roughnessFactor: 0.90, metallicFactor: 0.0 });
  const matLight = scene.addMaterial("Stucco_Light", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const matCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const matTerra = scene.addMaterial("Terracotta_Accent", { roughnessFactor: 0.82, metallicFactor: 0.02 });
  const matIron = scene.addMaterial("Herreria_Dark", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const matConcrete = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.0 });
  const matGlass = scene.addMaterial("Glass_Bronze", { roughnessFactor: 0.14, metallicFactor: 0.30 });
  const matBack = scene.addMaterial("Interior_Warm_Shadow", { roughnessFactor: 0.95, metallicFactor: 0.0 });
  const matWood = scene.addMaterial("Cedar_Timber", { roughnessFactor: 0.68, metallicFactor: 0.02 });
  const matGlow = scene.addMaterial("Warm_Lantern_Emissive", {
    roughnessFactor: 0.28,
    metallicFactor: 0.0,
    emissiveFactor: [0.88, 0.50, 0.16],
  });
  const matTinaco = scene.addMaterial("Tinaco_Poly_Warm", { roughnessFactor: 0.54, metallicFactor: 0.08 });
  const matSolar = scene.addMaterial("Solar_Heater_Metal", { roughnessFactor: 0.26, metallicFactor: 0.86 });
  const matFoliage = scene.addMaterial("Botanical_Olive_Sage", { roughnessFactor: 0.86, metallicFactor: 0.0 });

  // Footprint layout strictly centered on XZ = (0,0)
  const curbY = 0.18;
  const swDepth = clamp(depthZ * 0.14, 1.55, 2.25);
  const swFrontZ = depthZ * 0.5;
  const bBackZ = -depthZ * 0.5;
  const bFrontZ = swFrontZ - swDepth;
  const bDepth = bFrontZ - bBackZ;
  const bWidth = widthX - 0.36;
  const bHalfW = bWidth * 0.5;
  const wallT = 0.34;

  // Vertical story layout ending parapet cleanly at heightY
  const parapetH = 0.88;
  const roofY = heightY - parapetH;
  const gfFloorH = stories === 2 ? 3.52 : stories === 3 ? 3.56 : 3.60;
  const gfTopY = curbY + gfFloorH;
  const upperTotalH = roofY - gfTopY;
  const upperStories = Math.max(1, stories - 1);
  const floorH = upperTotalH / upperStories;

  // Open walkable entrance_main clear dimensions (>= 2.4m wide, >= 3.2m tall)
  const doorW = Number(clamp(bWidth * 0.29, 2.55, 3.25).toFixed(3));
  const doorHalfW = doorW * 0.5;
  const doorH = Number(Math.min(gfFloorH - 0.22, 3.30).toFixed(3));
  const lobbyDepth = clamp(bDepth * 0.28, 2.35, 3.55);
  const lobbyBackZ = bFrontZ - lobbyDepth;
  const lobbyHalfW = Math.min(bHalfW - 0.45, doorHalfW + 0.58);

  // ==================== NODE 1: banqueta_018m_curb ====================
  const grpCurb = scene.createMeshGroup("banqueta_018m_curb");
  const cConc = grpCurb.addPrimitive(matConcrete, "curb_concrete");
  const cStone = grpCurb.addPrimitive(matCantera, "curb_stone");
  const cTerra = grpCurb.addPrimitive(matTerra, "curb_tactile_pots");
  const cIron = grpCurb.addPrimitive(matIron, "curb_iron");
  const cLeaf = grpCurb.addPrimitive(matFoliage, "curb_foliage");

  const swWidth = widthX;
  const swStartZ = bFrontZ - 0.12;
  const swSpanZ = swFrontZ - swStartZ;
  const swMidZ = (swStartZ + swFrontZ) * 0.5;

  // Structural curb base resting at exact Y = 0.0000m (dark joint bed at 0.172m)
  cConc.addBox(0, curbY * 0.48, swMidZ - 0.04, swWidth, curbY * 0.96, swSpanZ - 0.08, shadeColor(colConcrete, 0.78));

  // Chamfered front curb stone blocks (guarnicion) along +Z street edge
  const curbSegs = Math.max(6, Math.min(18, Math.round(swWidth / 1.15)));
  const curbSegW = swWidth / curbSegs;
  for (let i = 0; i < curbSegs; i++) {
    const cx = -swWidth * 0.5 + (i + 0.5) * curbSegW;
    const tone = 0.90 + (i % 3) * 0.04;
    const stoneC = shadeColor(colConcrete, tone);
    cStone.addBox(cx, curbY * 0.44, swFrontZ - 0.09, curbSegW - 0.025, curbY * 0.88, 0.18, stoneC);
    // Beveled top chamfer sloping gently to curbY=0.180
    cStone.addFlatQuad(
      [cx - curbSegW * 0.5 + 0.012, curbY - 0.022, swFrontZ],
      [cx + curbSegW * 0.5 - 0.012, curbY - 0.022, swFrontZ],
      [cx + curbSegW * 0.5 - 0.012, curbY, swFrontZ - 0.05],
      [cx - curbSegW * 0.5 + 0.012, curbY, swFrontZ - 0.05],
      shadeColor(stoneC, 1.07)
    );
    addQuadTopY(cStone, cx, curbY, swFrontZ - 0.115, curbSegW - 0.024, 0.13, shadeColor(stoneC, 1.03));
  }

  // Scored concrete sidewalk paver grid (lean outward top quads on recessed mortar bed)
  const pCols = clamp(SPEC.paverCols, 8, 36);
  const pRows = clamp(SPEC.paverRows, 2, 10);
  const deckSpanZ = swSpanZ - 0.24;
  const paverW = swWidth / pCols;
  const paverD = deckSpanZ / pRows;
  for (let r = 0; r < pRows; r++) {
    const pz = swStartZ + (r + 0.5) * paverD;
    for (let c = 0; c < pCols; c++) {
      const px = -swWidth * 0.5 + (c + 0.5) * paverW;
      const tone = 0.94 + ((r * 7 + c * 13 + SPEC.seed) % 5) * 0.025;
      addQuadTopY(cConc, px, curbY, pz, paverW - 0.028, paverD - 0.028, shadeColor(colConcrete, tone));
    }
  }

  // Tactile terracotta warning strip along outer curb
  const tacCount = Math.max(8, Math.round(swWidth / 0.95));
  const tacW = swWidth / tacCount;
  for (let i = 0; i < tacCount; i++) {
    const tx = -swWidth * 0.5 + (i + 0.5) * tacW;
    const tc = Math.abs(tx) < doorHalfW - 0.15 ? shadeColor(colTerra, 1.08) : shadeColor(colTerra, 0.92);
    addQuadTopY(cTerra, tx, curbY + 0.002, swFrontZ - 0.26, tacW - 0.032, 0.18, tc);
  }

  // Utility cover + storm drain slots on curb
  for (const side of [-1, 1]) {
    const gx = side * Math.max(doorHalfW + 1.35, bHalfW - 1.65);
    if (Math.abs(gx) < swWidth * 0.5 - 0.45) {
      addQuadTopY(cIron, gx, curbY + 0.003, swFrontZ - 0.62, 0.54, 0.36, colIron);
      for (let s = -2; s <= 2; s++) {
        addQuadTopY(cIron, gx + s * 0.095, curbY + 0.006, swFrontZ - 0.62, 0.03, 0.28, shadeColor(colIron, 1.32));
      }
      addQuadZ(cIron, gx, 0.08, swFrontZ + 0.002, 0.62, 0.10, 1, shadeColor(colIron, 0.85));
    }
  }

  // Sidewalk bollards & clay macetones flanking FAR from entrance axis
  const flankX = Math.max(doorHalfW + 1.15, bHalfW - 0.72);
  if (flankX < swWidth * 0.5 - 0.35) {
    for (const side of [-1, 1]) {
      const px = side * flankX;
      cIron.addCylinder(px, curbY, swFrontZ - 0.42, 0.075, 0.068, 0.74, 8, colIron, { capBottom: false });
      cIron.addSphere(px, curbY + 0.77, swFrontZ - 0.42, 0.072, 0.055, 0.072, 5, 8, shadeColor(colIron, 1.24));

      if (bWidth >= 10.6) {
        const mx = side * (bHalfW - 0.52);
        const mz = bFrontZ + 0.42;
        cTerra.addLathe(mx, curbY, mz, [
          [0.18, 0.0],
          [0.25, 0.14],
          [0.32, 0.40],
          [0.33, 0.47],
          [0.25, 0.47],
          [0.22, 0.39],
        ], SPEC.potSegs, shadeColor(colTerra, 0.96));
        cLeaf.addSphere(mx, curbY + 0.62, mz, 0.27, 0.26, 0.27, SPEC.leafSegs, SPEC.leafSegs + 2, colFoliage);
        cLeaf.addSphere(mx + side * 0.11, curbY + 0.74, mz + 0.06, 0.18, 0.18, 0.18, 5, 7, shadeColor(colFoliage, 1.14));
      }
    }
  }
  if (swWidth >= 15.0) {
    for (const side of [-1, 1]) {
      const bx = side * (doorHalfW + 1.55);
      cIron.addCylinder(bx, curbY, swFrontZ - 0.42, 0.070, 0.065, 0.70, 8, shadeColor(colIron, 1.06), { capBottom: false });
      cIron.addSphere(bx, curbY + 0.73, swFrontZ - 0.42, 0.068, 0.050, 0.068, 5, 8, shadeColor(colIron, 1.24));
    }
  }

  scene.addNode({ name: "banqueta_018m_curb", mesh: grpCurb.index, isRoot: true });

  // ==================== NODE 2: primary_building_mass ====================
  const grpMass = scene.createMeshGroup("primary_building_mass");
  const mStucco = grpMass.addPrimitive(matStucco, "mass_stucco");
  const mLight = grpMass.addPrimitive(matLight, "mass_stucco_light");
  const mCantera = grpMass.addPrimitive(matCantera, "mass_cantera");
  const mTerra = grpMass.addPrimitive(matTerra, "mass_terracotta");
  const mWood = grpMass.addPrimitive(matWood, "mass_timber");
  const mIron = grpMass.addPrimitive(matIron, "mass_iron");

  const wingW = bHalfW - doorHalfW;
  const plinthH = 0.88;

  // Ground-floor hollow front facade (TRUE OPEN HOLE for entrance_main!)
  for (const side of [-1, 1]) {
    const wCx = side * (doorHalfW + wingW * 0.5);
    mStucco.addBox(wCx, gfTopY * 0.5, bFrontZ - wallT * 0.5, wingW, gfTopY, wallT, colStucco);
    mCantera.addBox(wCx, plinthH * 0.5, bFrontZ - 0.06, wingW, plinthH, 0.18, shadeColor(colCantera, 0.90));
    const roomW = bHalfW - lobbyHalfW;
    if (roomW > 0.2) {
      const rCx = side * (lobbyHalfW + roomW * 0.5);
      const rDepth = bFrontZ - wallT - lobbyBackZ;
      mStucco.addBox(rCx, gfTopY * 0.5, (bFrontZ - wallT + lobbyBackZ) * 0.5, roomW, gfTopY, rDepth, colStucco);
    }
    const sMidZ = (bBackZ + bFrontZ) * 0.5;
    mCantera.addBox(side * (bHalfW + 0.025), plinthH * 0.5, sMidZ, 0.08, plinthH, bDepth + 0.06, shadeColor(colCantera, 0.88));
  }

  // Ground-floor rear mass behind lobbyBackZ (Y=0.0000 to gfTopY)
  const rearDepth = lobbyBackZ - bBackZ;
  mStucco.addBox(0, gfTopY * 0.5, (bBackZ + lobbyBackZ) * 0.5, bWidth, gfTopY, rearDepth, colStucco);
  mCantera.addBox(0, plinthH * 0.5, bBackZ - 0.025, bWidth + 0.06, plinthH, 0.08, shadeColor(colCantera, 0.85));

  // Header wall lintel above open doorway ONLY (from curbY+doorH up to gfTopY)
  const headerH = gfTopY - (curbY + doorH);
  if (headerH > 0.04) {
    mStucco.addBox(0, curbY + doorH + headerH * 0.5, bFrontZ - wallT * 0.5, doorW, headerH, wallT, colStucco);
  }
  // Slab ceiling over lobby depth
  const slabThick = 0.20;
  mLight.addBox(0, gfTopY - slabThick * 0.5, (lobbyBackZ + bFrontZ) * 0.5, lobbyHalfW * 2 + 0.04, slabThick, lobbyDepth, colStuccoLight, { skipBottom: true });

  // Upper stories primary core (gfTopY to roofY)
  const bMidZ = (bBackZ + bFrontZ) * 0.5;
  mStucco.addBox(0, gfTopY + upperTotalH * 0.5, bMidZ, bWidth, upperTotalH, bDepth, colStucco, { skipBottom: true });

  // Ground-to-upper continuous cornice belt course wrapping all 4 sides
  mCantera.addCorniceProfile(0, gfTopY - 0.14, bMidZ, bWidth, 0.22, null, shadeColor(colCantera, 1.03), {
    wrapRect: [bWidth, bDepth],
    height: 0.26,
  });

  // Floor-by-floor horizontal stringcourses (entrepisos)
  for (let s = 1; s < upperStories; s++) {
    const sy = gfTopY + s * floorH;
    const bandColor = s % 2 === 0 ? shadeColor(colCantera, 1.02) : shadeColor(colStuccoLight, 0.96);
    mCantera.addBox(0, sy, bMidZ, bWidth + 0.16, 0.18, bDepth + 0.16, bandColor);
  }

  // Rusticated corner pilasters + banded stone quoins
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const qx = sx * (bHalfW + 0.02);
      const qz = sz > 0 ? bFrontZ + 0.02 : bBackZ - 0.02;
      mCantera.addBox(qx, roofY * 0.5, qz, 0.26, roofY, 0.26, shadeColor(colCantera, 0.95));
      const quoinRows = clamp(SPEC.quoinRows, 4, 16);
      const qStep = (roofY - 1.1) / quoinRows;
      for (let r = 0; r < quoinRows; r++) {
        const qy = 0.60 + (r + 0.5) * qStep;
        const longX = r % 2 === 0;
        mCantera.addBox(
          qx + sx * 0.015,
          qy,
          qz + sz * 0.015,
          longX ? 0.39 : 0.28,
          qStep * 0.58,
          longX ? 0.28 : 0.39,
          shadeColor(colCantera, r % 2 === 0 ? 1.04 : 0.92),
          { skipBottom: true }
        );
      }
    }
  }

  // Architectural style facade articulation
  if (style === "corredor_urbano" || style === "comercial_vallarta") {
    mCantera.addBox(0, roofY - 0.18, bFrontZ + 0.14, bWidth + 0.12, 0.28, 0.32, colCantera);
    for (const sx of [-1, 1]) {
      mCantera.addBox(sx * (bHalfW - 0.16), gfTopY + upperTotalH * 0.5, bFrontZ + 0.13, 0.34, upperTotalH, 0.24, shadeColor(colCantera, 0.96), { skipBottom: true });
    }
    if (style === "comercial_vallarta") {
      const fStart = doorHalfW + 0.34;
      const fWingW = bHalfW - 0.14 - fStart;
      if (fWingW > 0.4) {
        for (const fs of [-1, 1]) {
          const fcx = fs * (fStart + fWingW * 0.5);
          mTerra.addBox(fcx, gfTopY - 0.30, bFrontZ + 0.10, fWingW, 0.42, 0.18, colTerra);
          mCantera.addBox(fcx, gfTopY - 0.06, bFrontZ + 0.14, fWingW + 0.06, 0.08, 0.24, shadeColor(colCantera, 1.08), { skipBottom: true });
        }
      }
    }
  } else if (style === "zapopan_arbolada") {
    const bandSide = SPEC.seed % 2 === 0 ? 1 : -1;
    const bandW = clamp(bWidth * 0.18, 1.4, 2.4);
    const bandX = bandSide * (bHalfW - bandW * 0.5 - 0.35);
    mTerra.addBox(bandX, gfTopY + upperTotalH * 0.5, bFrontZ + 0.07, bandW, upperTotalH + 0.2, 0.14, shadeColor(colTerra, 0.96));
  } else if (style === "galerias_contemp") {
    for (let s = 0; s < upperStories; s++) {
      const sy = gfTopY + (s + 0.5) * floorH;
      const shift = s % 2 === 0 ? -0.18 : 0.18;
      mLight.addBox(shift, sy, bFrontZ + 0.045, bWidth * 0.86, floorH - 0.22, 0.09, colStuccoLight, { skipBottom: true });
    }
  } else {
    const finSide = SPEC.seed % 2 === 0 ? -1 : 1;
    const finX0 = finSide * (bHalfW * 0.58);
    const finCount = Math.min(7, Math.max(4, Math.round(bWidth * 0.30)));
    for (let f = 0; f < finCount; f++) {
      const fx = finX0 + (f - (finCount - 1) * 0.5) * 0.30;
      if (Math.abs(fx) < bHalfW - 0.45 && Math.abs(fx) > doorHalfW * 0.25) {
        mWood.addBox(fx, gfTopY + upperTotalH * 0.5, bFrontZ + 0.11, 0.075, upperTotalH - 0.16, 0.22, shadeColor(colWood, 0.92 + (f % 2) * 0.10), { skipBottom: true });
      }
    }
  }

  // Side facade pilasters & vertical rain downspouts (bajantes pluviales)
  const pilCount = Math.max(1, Math.min(2, Math.floor(bDepth / 6.2)));
  for (const sx of [-1, 1]) {
    for (let p = 1; p <= pilCount; p++) {
      const pz = bBackZ + (bDepth * p) / (pilCount + 1);
      mLight.addBox(sx * (bHalfW + 0.03), gfTopY + upperTotalH * 0.5, pz, 0.07, upperTotalH, 0.34, shadeColor(colStuccoLight, 0.96), { skipBottom: true });
    }
    const dpX = sx * (bHalfW + 0.075);
    const dpZ = bBackZ + 0.72;
    mIron.addCylinder(dpX, 0.06, dpZ, 0.048, 0.048, roofY - 0.10, 6, colIron, { capTop: false, capBottom: false });
    const strapCount = Math.max(2, Math.round(roofY / 3.8));
    for (let k = 1; k <= strapCount; k++) {
      const ky = (roofY * k) / (strapCount + 1);
      mIron.addBox(dpX - sx * 0.03, ky, dpZ, 0.09, 0.05, 0.12, shadeColor(colIron, 1.15), { skipBottom: true });
    }
  }

  // Corbel brackets (canecillos) beneath upper roofline
  const corbelCount = clamp(SPEC.corbelCount, 5, 16);
  for (let i = 0; i < corbelCount; i++) {
    const cx = -bHalfW + 0.65 + ((bWidth - 1.30) * i) / Math.max(1, corbelCount - 1);
    mCantera.addBox(cx, roofY - 0.14, bFrontZ + 0.14, 0.14, 0.24, 0.26, shadeColor(colCantera, 0.90));
  }

  scene.addNode({ name: "primary_building_mass", mesh: grpMass.index, isRoot: true });

  // ==================== NODE 3: street_facade_windows ====================
  const grpWin = scene.createMeshGroup("street_facade_windows");
  const wGlass = grpWin.addPrimitive(matGlass, "win_glass");
  const wBack = grpWin.addPrimitive(matBack, "win_backing");
  const wFrame = grpWin.addPrimitive(matCantera, "win_frames");
  const wIron = grpWin.addPrimitive(matIron, "win_herreria");
  const wWood = grpWin.addPrimitive(matWood, "win_timber");
  const wTerra = grpWin.addPrimitive(matTerra, "win_awnings");

  // Ground-floor flanking windows (strictly outside entrance_main!)
  const gfMargin = 0.36;
  const gfUsableW = wingW - gfMargin * 2;
  if (gfUsableW >= 1.25) {
    const gfWinW = Math.min(2.65, gfUsableW);
    const gfWinH = Math.min(2.15, gfFloorH - 1.12);
    const gfWinY0 = curbY + 0.78;
    for (const side of [-1, 1]) {
      const cx = side * (doorHalfW + wingW * 0.5);
      addWallWindowX(wGlass, wBack, wFrame, wIron, wWood, cx, gfWinY0, bFrontZ, gfWinW, gfWinH, 1, {
        hero: true,
        trimCol: colCantera,
        glassCol: colGlass,
        backCol: colBack,
        ironCol: colIron,
        woodCol: colWood,
        securityBars: SPEC.gfBars,
        hasBlinds: true,
        transomRatio: 0.74,
        visorDepth: style === "comercial_vallarta" || style === "corredor_urbano" ? 0.42 : 0.16,
      });
      if (style === "comercial_vallarta" || (style === "corredor_urbano" && SPEC.seed % 2 === 0)) {
        const awY = gfWinY0 + gfWinH + 0.12;
        wTerra.addBox(cx, awY + 0.09, bFrontZ + 0.38, gfWinW + 0.24, 0.08, 0.76, shadeColor(colTerra, 0.94));
        wTerra.addBox(cx, awY - 0.02, bFrontZ + 0.74, gfWinW + 0.24, 0.18, 0.04, shadeColor(colTerra, 1.06));
      }
    }
  }

  // Upper-floor front facade bays + balconies / louvers / visors
  const frontBays = SPEC.frontBays;
  const baySpan = (bWidth - 1.15) / frontBays;
  const upWinW = clamp(baySpan * 0.62, 1.25, 2.55);
  const upWinH = clamp(floorH * 0.66, 1.48, 2.24);
  const balVariantList = ["iron_picket", "glass_herreria", "timber_screen"];
  const balVariant = balVariantList[SPEC.balconyVariant % balVariantList.length];

  for (let s = 0; s < upperStories; s++) {
    const fY = gfTopY + s * floorH;
    const isBalconyFloor =
      SPEC.balconyPattern === "all" ||
      (SPEC.balconyPattern === "alternate" && s % 2 === 0) ||
      (SPEC.balconyPattern === "lower_mid" && s < upperStories - 1);

    for (let b = 0; b < frontBays; b++) {
      const bx = -bWidth * 0.5 + 0.575 + (b + 0.5) * baySpan;
      const winY0 = fY + (isBalconyFloor ? 0.18 : 0.72);
      const actualH = isBalconyFloor ? Math.min(floorH - 0.56, upWinH + 0.38) : upWinH;
      const hasThisBalcony = isBalconyFloor && (SPEC.balconySkip === "none" || (b + s) % 2 === 0 || frontBays <= 2);

      addWallWindowX(wGlass, wBack, wFrame, wIron, wWood, bx, winY0, bFrontZ, upWinW, actualH, 1, {
        hero: true,
        trimCol: colCantera,
        glassCol: colGlass,
        backCol: colBack,
        ironCol: colIron,
        woodCol: colWood,
        hasBlinds: (b + s) % 2 === 0,
        extraGrid: upWinW > 1.5,
        visorDepth: style === "corredor_urbano" || style === "modernista_tapatia" ? 0.34 : 0.0,
      });

      if (hasThisBalcony) {
        const balW = Math.min(baySpan - 0.30, upWinW + 0.72);
        const balD = style === "zapopan_arbolada" ? 0.76 : 0.62;
        addBalcony(
          wFrame, wIron, wGlass, wWood,
          bx, fY + 0.14, bFrontZ,
          balW, balD,
          colCantera, colIron, colGlass, colWood,
          balVariant, SPEC.picketCount
        );
      } else {
        const jH = 0.66;
        const jZ = bFrontZ + 0.16;
        wIron.addBox(bx, winY0 + jH, jZ, upWinW + 0.08, 0.036, 0.038, colIron, { skipBottom: true });
        const jBars = Math.max(4, Math.min(8, SPEC.julietCount));
        for (let k = 0; k < jBars; k++) {
          const kx = bx - upWinW * 0.45 + (upWinW * 0.90 * k) / Math.max(1, jBars - 1);
          addThinBarX(wIron, kx, winY0 + jH * 0.5 + 0.04, jZ, 0.022, jH - 0.06, 0.022, 1, colIron);
        }
      }

      if ((style === "zapopan_arbolada" || style === "galerias_contemp") && b === frontBays - 1 && s < upperStories) {
        const lx0 = bx + upWinW * 0.5 + 0.10;
        if (lx0 < bHalfW - 0.30) {
          for (let l = 0; l < 4; l++) {
            wWood.addBox(lx0 + l * 0.09, winY0 + actualH * 0.5, bFrontZ + 0.17, 0.035, actualH - 0.08, 0.14, shadeColor(colWood, 0.90 + (l % 2) * 0.10), { skipBottom: true });
          }
        }
      }
    }
  }

  // Side facades (+X and -X) recessed windows
  const sideBays = SPEC.sideBays;
  const sideUsable = bDepth - 1.60;
  const sideStep = sideUsable / sideBays;
  const sWinW = clamp(sideStep * 0.52, 1.05, 1.85);
  const sWinH = clamp(floorH * 0.54, 1.25, 1.76);
  for (const side of [-1, 1]) {
    const wx = side * bHalfW;
    for (let s = 0; s < upperStories; s++) {
      const fY = gfTopY + s * floorH + 0.78;
      for (let b = 0; b < sideBays; b++) {
        const wz = bBackZ + 0.80 + (b + 0.5) * sideStep;
        addWallWindowZ(wGlass, wBack, wFrame, wIron, wx, fY, wz, sWinW, sWinH, side, {
          trimCol: colCantera,
          glassCol: colGlass,
          backCol: colBack,
          ironCol: colIron,
          julietBars: b === 0 ? SPEC.sideBars : 0,
        });
      }
    }
    const gfSideZ = bBackZ + Math.min(2.2, (lobbyBackZ - bBackZ) * 0.45);
    if (gfSideZ < lobbyBackZ - 0.9) {
      addWallWindowZ(wGlass, wBack, wFrame, wIron, wx, curbY + 1.15, gfSideZ, Math.min(1.55, sWinW), 1.45, side, {
        trimCol: colCantera,
        glassCol: colGlass,
        backCol: colBack,
        ironCol: colIron,
        julietBars: SPEC.sideBars,
      });
    }
  }

  // Rear (-Z) facade windows
  const rearBays = SPEC.rearBays;
  const rearSpan = (bWidth - 1.40) / rearBays;
  const rWinW = clamp(rearSpan * 0.54, 1.10, 1.90);
  const rWinH = clamp(floorH * 0.54, 1.25, 1.72);
  for (let s = 0; s < upperStories; s++) {
    const fY = gfTopY + s * floorH + 0.82;
    for (let b = 0; b < rearBays; b++) {
      const rx = -bWidth * 0.5 + 0.70 + (b + 0.5) * rearSpan;
      addWallWindowX(wGlass, wBack, wFrame, wIron, wWood, rx, fY, bBackZ, rWinW, rWinH, -1, {
        hero: false,
        trimCol: colCantera,
        glassCol: colGlass,
        backCol: colBack,
        ironCol: colIron,
        woodCol: colWood,
        securityBars: (s === 0 && b === 0) ? SPEC.rearBars : 0,
      });
    }
  }
  if (rearBays >= 2) {
    for (const bxIdx of [0, rearBays - 1]) {
      const rx = -bWidth * 0.5 + 0.70 + (bxIdx + 0.5) * rearSpan;
      addWallWindowX(wGlass, wBack, wFrame, wIron, wWood, rx, curbY + 1.15, bBackZ, rWinW * 0.9, 1.38, -1, {
        hero: false,
        trimCol: colCantera,
        glassCol: colGlass,
        backCol: colBack,
        ironCol: colIron,
        woodCol: colWood,
        securityBars: SPEC.rearBars,
      });
    }
  }

  scene.addNode({ name: "street_facade_windows", mesh: grpWin.index, isRoot: true });

  // ==================== NODE 4: entrance_main ====================
  const grpEnt = scene.createMeshGroup("entrance_main");
  const eStone = grpEnt.addPrimitive(matCantera, "ent_cantera");
  const eLight = grpEnt.addPrimitive(matLight, "ent_lobby_walls");
  const eWood = grpEnt.addPrimitive(matWood, "ent_timber");
  const eIron = grpEnt.addPrimitive(matIron, "ent_herreria");
  const eGlass = grpEnt.addPrimitive(matGlass, "ent_glass");
  const eGlow = grpEnt.addPrimitive(matGlow, "ent_warm_glow");
  const eConc = grpEnt.addPrimitive(matConcrete, "ent_terrazzo");

  // Threshold sill flush with curbY (0.18m) transitioning cleanly into recessed lobby floor
  eStone.addBox(0, curbY + 0.015, bFrontZ - 0.08, doorW + 0.56, 0.03, 0.44, shadeColor(colCantera, 1.05));

  // Deeply recessed warm lobby floor terrazzo grid (lean upward quads)
  const tileCols = clamp(SPEC.tileCols, 4, 8);
  const tileRows = clamp(SPEC.tileRows, 3, 6);
  const lFloorW = lobbyHalfW * 2 - 0.04;
  const lFloorD = lobbyDepth - 0.16;
  const tW = lFloorW / tileCols;
  const tD = lFloorD / tileRows;
  addQuadTopY(eConc, 0, curbY + 0.008, (lobbyBackZ + bFrontZ) * 0.5, lFloorW, lFloorD, shadeColor(colConcrete, 0.72));
  for (let r = 0; r < tileRows; r++) {
    const tz = lobbyBackZ + 0.08 + (r + 0.5) * tD;
    for (let c = 0; c < tileCols; c++) {
      const tx = -lFloorW * 0.5 + (c + 0.5) * tW;
      const checker = (r + c) % 2 === 0;
      const col = checker ? shadeColor(colCantera, 0.96) : shadeColor(colConcrete, 0.86);
      addQuadTopY(eConc, tx, curbY + 0.016, tz, tW - 0.022, tD - 0.022, col);
    }
  }

  // Interior lobby side walls + warm parota wainscoting panels
  const lobbyH = doorH + 0.02;
  const lobbyMidZ = (lobbyBackZ + bFrontZ) * 0.5;
  for (const side of [-1, 1]) {
    const lx = side * (lobbyHalfW - 0.04);
    eLight.addBox(lx, curbY + lobbyH * 0.5, lobbyMidZ, 0.08, lobbyH, lobbyDepth, shadeColor(colStuccoLight, 0.92));
    addQuadX(eWood, lx - side * 0.046, curbY + 0.58, lobbyMidZ, lobbyDepth - 0.20, 1.04, -side, colWood);
    eStone.addBox(lx - side * 0.055, curbY + 0.07, lobbyMidZ, 0.045, 0.14, lobbyDepth - 0.12, shadeColor(colCantera, 0.86), { skipBottom: true });
    eWood.addBox(lx - side * 0.055, curbY + 1.12, lobbyMidZ, 0.05, 0.055, lobbyDepth - 0.20, shadeColor(colWood, 1.14), { skipBottom: true });
    const cheekW = lobbyHalfW - doorHalfW;
    if (cheekW > 0.08) {
      eLight.addBox(side * (doorHalfW + cheekW * 0.5), curbY + lobbyH * 0.5, bFrontZ - wallT - 0.04, cheekW, lobbyH, 0.08, shadeColor(colStuccoLight, 0.88));
    }
  }

  // Interior lobby ceiling soffit + recessed warm emissive light bars
  const ceilY = curbY + doorH;
  eLight.addBox(0, ceilY - 0.02, lobbyMidZ, lobbyHalfW * 2 - 0.02, 0.04, lobbyDepth, shadeColor(colStuccoLight, 0.96));
  for (const lz of [bFrontZ - lobbyDepth * 0.34, bFrontZ - lobbyDepth * 0.72]) {
    eIron.addBox(0, ceilY - 0.05, lz, doorW * 0.58, 0.024, 0.24, colIron);
    eGlow.addBox(0, ceilY - 0.065, lz, doorW * 0.52, 0.020, 0.16, colWarmGlow);
  }

  // Interior back wall with double vestibule doors, mailboxes & backlit directory
  eLight.addBox(0, curbY + lobbyH * 0.5, lobbyBackZ + 0.04, lobbyHalfW * 2 - 0.02, lobbyH, 0.08, shadeColor(colStuccoLight, 0.90));
  const vestW = Math.min(2.05, doorW * 0.76);
  const vestH = Math.min(2.45, doorH - 0.48);
  eWood.addBox(0, curbY + vestH * 0.5, lobbyBackZ + 0.10, vestW + 0.22, vestH + 0.12, 0.08, shadeColor(colWood, 0.90));
  for (const side of [-1, 1]) {
    const dx = side * (vestW * 0.255);
    eWood.addBox(dx, curbY + vestH * 0.5, lobbyBackZ + 0.13, vestW * 0.47, vestH, 0.05, colWood);
    addQuadZ(eGlow, dx, curbY + vestH * 0.58, lobbyBackZ + 0.16, vestW * 0.26, vestH * 0.50, 1, shadeColor(colWarmGlow, 0.65));
    addQuadZ(eGlass, dx, curbY + vestH * 0.58, lobbyBackZ + 0.17, vestW * 0.30, vestH * 0.56, 1, shadeColor(colGlass, 1.15));
    eIron.addBox(side * 0.16, curbY + 1.06, lobbyBackZ + 0.20, 0.04, 0.52, 0.04, hexToLinear("#C89B54"));
  }
  if (lobbyHalfW > vestW * 0.5 + 0.38) {
    const boxX = -(vestW * 0.5 + (lobbyHalfW - vestW * 0.5) * 0.5);
    eIron.addBox(boxX, curbY + 1.48, lobbyBackZ + 0.12, 0.44, 0.66, 0.09, shadeColor(colIron, 1.25));
    for (let r = 0; r < 3; r++) {
      addQuadZ(eStone, boxX, curbY + 1.28 + r * 0.20, lobbyBackZ + 0.17, 0.36, 0.028, 1, shadeColor(colCantera, 1.08));
    }
    const dirX = -boxX;
    eIron.addBox(dirX, curbY + 1.54, lobbyBackZ + 0.12, 0.40, 0.54, 0.06, colIron);
    addQuadZ(eGlow, dirX, curbY + 1.54, lobbyBackZ + 0.155, 0.32, 0.42, 1, shadeColor(colWarmGlow, 0.72));
  }

  // Monumental exterior cantera doorframe jambs (OUTSIDE clear opening [-doorHalfW, +doorHalfW])
  const jambW = 0.28;
  for (const side of [-1, 1]) {
    const jx = side * (doorHalfW + jambW * 0.5);
    eStone.addBox(jx, curbY + doorH * 0.5, bFrontZ + 0.08, jambW, doorH, 0.34, colCantera);
    eStone.addBox(jx, curbY + 0.24, bFrontZ + 0.11, jambW + 0.10, 0.48, 0.40, shadeColor(colCantera, 0.90));
    eStone.addBox(jx, curbY + doorH - 0.12, bFrontZ + 0.12, jambW + 0.10, 0.24, 0.42, shadeColor(colCantera, 1.06));
    // Flanking wrought-iron carriage wall sconce with glowing lantern
    const sx = side * (doorHalfW + jambW + 0.24);
    const sy = curbY + 2.38;
    eIron.addBox(sx, sy, bFrontZ + 0.12, 0.14, 0.22, 0.04, colIron);
    eIron.addBox(sx, sy, bFrontZ + 0.22, 0.04, 0.04, 0.18, colIron);
    eGlow.addSphere(sx, sy + 0.10, bFrontZ + 0.28, 0.095, 0.125, 0.095, 6, 10, colWarmGlow);
    eIron.addCylinder(sx, sy + 0.20, bFrontZ + 0.28, 0.12, 0.03, 0.10, 8, colIron);
  }

  // Carved portal lintel & proud keystone (strictly above clear doorway opening)
  const lintelY0 = curbY + doorH;
  eStone.addBox(0, lintelY0 + 0.14, bFrontZ + 0.12, doorW + jambW * 2 + 0.28, 0.28, 0.42, shadeColor(colCantera, 1.04));
  eStone.addBox(0, lintelY0 + 0.16, bFrontZ + 0.18, 0.40, 0.40, 0.44, shadeColor(colCantera, 1.08));

  // Transom iron grille tucked cleanly inside lintel face
  eIron.addBox(0, lintelY0 + 0.04, bFrontZ + 0.03, doorW - 0.04, 0.08, 0.04, colIron);
  for (let i = 0; i < 9; i++) {
    const tx = -doorHalfW + 0.18 + ((doorW - 0.36) * i) / 8;
    addThinBarX(eIron, tx, lintelY0 + 0.12, bFrontZ + 0.03, 0.025, 0.14, 0.03, 1, colIron);
  }

  // Cantilevered entrance marquee canopy safely above lintel
  const marqY = Math.min(gfTopY - 0.06, lintelY0 + 0.28);
  const marqW = doorW + jambW * 2 + 0.85;
  const marqD = 1.28;
  eIron.addBox(0, marqY, bFrontZ + marqD * 0.5, marqW, 0.12, marqD, colIron);
  for (let i = 0; i < 6; i++) {
    const sz = bFrontZ + 0.16 + ((marqD - 0.28) * i) / 5;
    eWood.addBox(0, marqY - 0.072, sz, marqW - 0.18, 0.028, 0.09, shadeColor(colWood, 0.94 + (i % 2) * 0.10));
  }
  for (const lx of [-doorW * 0.34, 0, doorW * 0.34]) {
    eGlow.addCylinder(lx, marqY - 0.086, bFrontZ + marqD * 0.54, 0.075, 0.075, 0.025, 8, colWarmGlow);
  }
  for (const side of [-1, 1]) {
    const rx = side * (marqW * 0.42);
    eIron.addTube(
      [[rx, marqY + 0.04, bFrontZ + marqD * 0.78], [rx, marqY + 0.42, bFrontZ + 0.08]],
      0.022,
      6,
      colIron
    );
    eIron.addBox(rx, marqY + 0.42, bFrontZ + 0.06, 0.09, 0.09, 0.05, shadeColor(colIron, 1.2));
  }

  eIron.addBox(doorHalfW + jambW + 0.24, curbY + 1.72, bFrontZ + 0.06, 0.28, 0.18, 0.03, hexToLinear("#C89B54"));

  scene.addNode({ name: "entrance_main", mesh: grpEnt.index, isRoot: true });

  // ==================== NODE 5: azotea_roof_parapet ====================
  const grpRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rTerra = grpRoof.addPrimitive(matTerra, "roof_impermeabilizante");
  const rConc = grpRoof.addPrimitive(matConcrete, "roof_concrete");
  const rStone = grpRoof.addPrimitive(matCantera, "roof_parapet_cantera");
  const rStucco = grpRoof.addPrimitive(matStucco, "roof_parapet_stucco");
  const rTinaco = grpRoof.addPrimitive(matTinaco, "roof_tinaco");
  const rSolar = grpRoof.addPrimitive(matSolar, "roof_solar");
  const rIron = grpRoof.addPrimitive(matIron, "roof_iron");
  const rGlass = grpRoof.addPrimitive(matGlass, "roof_skylight_glass");
  const rWood = grpRoof.addPrimitive(matWood, "roof_pergola_timber");

  const pThick = 0.28;
  const innerW = bWidth - pThick * 2;
  const innerD = bDepth - pThick * 2;
  addQuadTopY(rTerra, 0, roofY + 0.08, bMidZ, innerW + 0.08, innerD + 0.08, colImper);
  for (const fx of [-0.28, 0.28]) {
    addQuadTopY(rConc, fx * innerW, roofY + 0.092, bMidZ, 0.10, innerD - 0.10, shadeColor(colConcrete, 0.90));
  }
  addQuadTopY(rConc, 0, roofY + 0.092, bMidZ, innerW - 0.10, 0.10, shadeColor(colConcrete, 0.90));

  // Perimeter parapet walls (pretil) rising cleanly from roofY to heightY
  const parMidY = roofY + parapetH * 0.5;
  rStucco.addBox(0, parMidY, bFrontZ - pThick * 0.5, bWidth, parapetH, pThick, colStucco, { skipBottom: true });
  rStucco.addBox(0, parMidY, bBackZ + pThick * 0.5, bWidth, parapetH, pThick, colStucco, { skipBottom: true });
  rStucco.addBox(-bHalfW + pThick * 0.5, parMidY, bMidZ, pThick, parapetH, innerD, colStucco, { skipBottom: true });
  rStucco.addBox(bHalfW - pThick * 0.5, parMidY, bMidZ, pThick, parapetH, innerD, colStucco, { skipBottom: true });

  // Exterior wrapped cornice profile at parapet crown
  rStone.addCorniceProfile(0, heightY - 0.28, bMidZ, bWidth, 0.24, null, shadeColor(colCantera, 1.04), {
    wrapRect: [bWidth, bDepth],
    height: 0.26,
  });

  // Segmented cantera coping cap stones (pecho de paloma)
  const copeStep = SPEC.copingStep;
  const frontCopes = Math.max(4, Math.round(bWidth / copeStep));
  const fCopeW = bWidth / frontCopes;
  for (let i = 0; i < frontCopes; i++) {
    const cx = -bHalfW + (i + 0.5) * fCopeW;
    const shade = 0.95 + (i % 3) * 0.04;
    rStone.addBox(cx, heightY + 0.03, bFrontZ - pThick * 0.5, fCopeW - 0.03, 0.08, pThick + 0.14, shadeColor(colCantera, shade));
    rStone.addBox(cx, heightY + 0.03, bBackZ + pThick * 0.5, fCopeW - 0.03, 0.08, pThick + 0.14, shadeColor(colCantera, shade));
  }
  const sideCopes = Math.max(4, Math.round(innerD / copeStep));
  const sCopeD = innerD / sideCopes;
  for (let i = 0; i < sideCopes; i++) {
    const cz = bBackZ + pThick + (i + 0.5) * sCopeD;
    const shade = 0.95 + (i % 3) * 0.04;
    rStone.addBox(-bHalfW + pThick * 0.5, heightY + 0.03, cz, pThick + 0.14, 0.08, sCopeD - 0.03, shadeColor(colCantera, shade));
    rStone.addBox(bHalfW - pThick * 0.5, heightY + 0.03, cz, pThick + 0.14, 0.08, sCopeD - 0.03, shadeColor(colCantera, shade));
  }

  // Flashing bevel curbs (chaflan) + side gargola scuppers
  rTerra.addBox(0, roofY + 0.11, bFrontZ - pThick - 0.07, innerW, 0.12, 0.14, shadeColor(colImper, 0.85), { skipBottom: true });
  rTerra.addBox(0, roofY + 0.11, bBackZ + pThick + 0.07, innerW, 0.12, 0.14, shadeColor(colImper, 0.85), { skipBottom: true });
  for (const sx of [-1, 1]) {
    rIron.addBox(sx * (bHalfW + 0.12), roofY + 0.24, bBackZ + 2.2, 0.34, 0.11, 0.14, colIron);
  }

  // Rooftop stairwell penthouse (cubo de escalera)
  const stW = Math.min(3.1, innerW * 0.36);
  const stD = Math.min(2.9, innerD * 0.34);
  const stH = stories <= 2 ? 1.55 : 2.15;
  const stSide = SPEC.seed % 2 === 0 ? -1 : 1;
  const stX = stSide * (innerW * 0.5 - stW * 0.5 - 0.85);
  const stZ = bBackZ + pThick + stD * 0.5 + 0.85;
  rStucco.addBox(stX, roofY + stH * 0.5 + 0.08, stZ, stW, stH, stD, colStucco, { skipBottom: true });
  rStone.addBox(stX, roofY + stH + 0.12, stZ, stW + 0.22, 0.14, stD + 0.22, shadeColor(colCantera, 1.02));
  rIron.addBox(stX, roofY + 0.96, stZ + stD * 0.5 + 0.03, 0.92, 1.66, 0.06, colIron, { skipBottom: true });
  rIron.addBox(stX + 0.34, roofY + 0.96, stZ + stD * 0.5 + 0.07, 0.05, 0.14, 0.04, hexToLinear("#C89B54"));

  // Guadalajara rooftop tinaco(s) — warm sand/beige or charcoal, NEVER blue!
  const tinacoCount = stories >= 4 ? 2 : 1;
  const tinacoBaseH = stories <= 2 ? 0.28 : 0.48;
  const tinacoXBase = -stSide * (innerW * 0.26);
  const tinacoZ = bBackZ + pThick + 1.85;
  for (let t = 0; t < tinacoCount; t++) {
    const tx = tinacoXBase + (tinacoCount === 2 ? (t === 0 ? -0.78 : 0.78) : 0);
    rConc.addBox(tx, roofY + tinacoBaseH * 0.5 + 0.08, tinacoZ, 1.18, tinacoBaseH, 1.18, shadeColor(colConcrete, 0.86), { skipBottom: true });
    rConc.addBox(tx, roofY + tinacoBaseH + 0.11, tinacoZ, 1.24, 0.08, 1.24, shadeColor(colConcrete, 0.96));
    const yTank = roofY + tinacoBaseH + 0.15;
    rTinaco.addLathe(tx, yTank, tinacoZ, [
      [0.44, 0.0],
      [0.52, 0.06],
      [0.54, 0.24],
      [0.50, 0.30],
      [0.54, 0.36],
      [0.54, 0.62],
      [0.50, 0.68],
      [0.54, 0.74],
      [0.52, 0.92],
      [0.42, 1.04],
      [0.24, 1.10],
      [0.25, 1.18],
      [0.02, 1.20],
    ], SPEC.tinacoSegs, shadeColor(colTinaco, t === 0 ? 1.0 : 0.94));
    rIron.addCylinder(tx + 0.58, roofY + 0.08, tinacoZ, 0.032, 0.032, tinacoBaseH + 0.92, 6, shadeColor(colSolar, 0.82), { capBottom: false });
    rIron.addBox(tx + 0.36, yTank + 0.88, tinacoZ, 0.44, 0.05, 0.05, shadeColor(colSolar, 0.82));
  }

  // Solar water heater (calentador solar)
  const solX = -stSide * (innerW * 0.22);
  const solZ = Math.min(bFrontZ - pThick - 2.15, bMidZ + 1.05);
  const solW = 1.68;
  const solTubeCount = SPEC.solarTubes;
  for (const fx of [-0.62, 0.62]) {
    rIron.addBox(solX + fx, roofY + 0.46, solZ - 0.52, 0.05, 0.78, 0.05, colIron, { skipBottom: true });
    rIron.addBox(solX + fx, roofY + 0.24, solZ + 0.62, 0.05, 0.34, 0.05, colIron, { skipBottom: true });
    rIron.addTube(
      [[solX + fx, roofY + 0.82, solZ - 0.52], [solX + fx, roofY + 0.36, solZ + 0.62]],
      0.028,
      5,
      colIron
    );
  }
  rIron.addBox(solX, roofY + 0.36, solZ + 0.62, solW, 0.06, 0.06, colIron);
  // Cylindrical horizontal stainless insulated tank
  rSolar.addBox(solX, roofY + 0.92, solZ - 0.52, solW - 0.12, 0.38, 0.38, colSolar);
  rSolar.addSphere(solX - solW * 0.48, roofY + 0.92, solZ - 0.52, 0.14, 0.19, 0.19, 6, 8, shadeColor(colSolar, 0.92));
  rSolar.addSphere(solX + solW * 0.48, roofY + 0.92, solZ - 0.52, 0.14, 0.19, 0.19, 6, 8, shadeColor(colSolar, 0.92));
  for (let i = 0; i < solTubeCount; i++) {
    const tx = solX - (solW - 0.24) * 0.5 + ((solW - 0.24) * i) / Math.max(1, solTubeCount - 1);
    rIron.addTube(
      [[tx, roofY + 0.82, solZ - 0.42], [tx, roofY + 0.36, solZ + 0.62]],
      0.036,
      SPEC.tubeSegs,
      shadeColor(colGlass, 1.08)
    );
  }

  // Skylight dome (domo)
  const domX = stSide * (innerW * 0.22);
  const domZ = bFrontZ - pThick - 2.25;
  rConc.addBox(domX, roofY + 0.18, domZ, 1.65, 0.22, 1.65, shadeColor(colConcrete, 0.92), { skipBottom: true });
  rIron.addBox(domX, roofY + 0.31, domZ, 1.72, 0.06, 1.72, colIron, { skipBottom: true });
  rGlass.addSphere(domX, roofY + 0.31, domZ, 0.78, 0.34, 0.78, SPEC.domeSegs, SPEC.domeSegs + 4, shadeColor(colGlass, 1.25));

  // Cedar shade pergola beams over front terrace
  if (innerW >= 10.2) {
    const pgX = stSide * (innerW * 0.20);
    const pgZ = bFrontZ - pThick - 1.35;
    const beamY = roofY + 1.18;
    for (const px of [-1.25, 1.25]) {
      rIron.addBox(pgX + px, roofY + 0.62, pgZ, 0.08, 1.12, 0.08, colIron, { skipBottom: true });
    }
    rIron.addBox(pgX, beamY, pgZ, 2.75, 0.09, 0.09, colIron);
    const pSlats = clamp(SPEC.pergolaSlats, 5, 11);
    for (let i = 0; i < pSlats; i++) {
      const sx = pgX - 1.20 + (2.40 * i) / (pSlats - 1);
      rWood.addBox(sx, beamY + 0.07, pgZ, 0.06, 0.08, 1.25, shadeColor(colWood, 0.94 + (i % 2) * 0.08));
    }
  }

  // Rooftop AC condenser + vents
  const acCount = stories >= 4 ? 2 : 1;
  for (let i = 0; i < acCount; i++) {
    const ax = stSide * (innerW * 0.14 + i * 1.15);
    const az = bMidZ - 0.15;
    rConc.addBox(ax, roofY + 0.16, az, 0.94, 0.16, 0.56, shadeColor(colConcrete, 0.88), { skipBottom: true });
    rSolar.addBox(ax, roofY + 0.54, az, 0.84, 0.60, 0.42, shadeColor(colConcrete, 1.04), { skipBottom: true });
    rIron.addCylinder(ax - 0.16, roofY + 0.52, az + 0.21, 0.20, 0.20, 0.04, 10, colIron, { capBottom: false });
  }
  for (let v = 0; v < 2; v++) {
    const vx = -stSide * (innerW * 0.36) + v * 0.65;
    const vz = bMidZ - 0.75;
    rIron.addCylinder(vx, roofY + 0.08, vz, 0.065, 0.065, 0.82, 6, shadeColor(colIron, 1.1), { capBottom: false });
    rIron.addCylinder(vx, roofY + 0.90, vz, 0.13, 0.03, 0.10, 6, colIron, { capBottom: false });
  }

  if (rng() > 0.45 && bWidth >= 14.0) {
    rTerra.addLathe(stSide * (bHalfW - 0.95), roofY + 0.08, bFrontZ - 0.95, [
      [0.20, 0.0],
      [0.28, 0.34],
      [0.32, 0.44],
      [0.26, 0.44],
    ], 10, colTerra);
  }

  // Optional decorative rooftop stepped terracotta border tiles for fine detailing
  if (SPEC.roofTiles > 0) {
    for (let i = 0; i < SPEC.roofTiles; i++) {
      const tx = -innerW * 0.42 + (innerW * 0.84 * i) / Math.max(1, SPEC.roofTiles - 1);
      addQuadTopY(rConc, tx, roofY + 0.098, bFrontZ - pThick - 0.48, 0.42, 0.42, shadeColor(colConcrete, 0.98));
    }
  }

  scene.addNode({ name: "azotea_roof_parapet", mesh: grpRoof.index, isRoot: true });

  const outGlb = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(outGlb);
  const kb = Number((stats.bytes / 1024).toFixed(2));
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
    builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat,
    lon: SHARD.lon,
    catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg,
    streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM,
    uiAccentHex: SHARD.uiAccentHex,
    parts: SHARD.requiredParts,
    entrances: [
      {
        name: "entrance_main",
        facing: "+Z",
        widthM: Number(doorW.toFixed(2)),
        heightM: Number(doorH.toFixed(2)),
        position: [0, 0.18, Number(bFrontZ.toFixed(3))],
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
    kb,
  };

  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { stats } = build();
  console.log(`[BUILT] ${SHARD.id} -> ${SHARD.glbFile} | ${stats.triangles} tris | ${stats.vertices} verts | ${stats.kb} KB | minY=${stats.bboxMin[1]}m | maxY=${stats.bboxMax[1]}m`);
}
