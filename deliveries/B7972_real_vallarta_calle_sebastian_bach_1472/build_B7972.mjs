#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SHARD = {"id":"B7972","wave":27,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #1472","lat":20.679022,"lon":-103.428653,"catedralOffsetM":[-8437.1,0,-254.9],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":14.1,"heightY":10.6,"depthZ":12.6},"uiAccentHex":"#D8914E","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"architecturalBrief":"Centimeter-exact 3-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 690.1m from spawn). Footprint 14.1x12.6m, height 10.6m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B7972_real_vallarta_calle_sebastian_bach_1472","glbFile":"B7972_real_vallarta_calle_sebastian_bach_1472.glb"};
const CFG = {"curbSegs":10,"paverCols":10,"paverRows":3,"tactDots":true,"planterTufts":3,"dentils":18,"frontBays":4,"backBays":2,"sideBays":2,"richFront":true,"richSide":false,"balAllFloors":true,"balPlanters":true,"pickets":7,"finCount":5,"wainSlats":5,"marqSlats":14,"tinacoSegs":14,"solarTubes":10,"pergSlats":10,"forcePergola":false};

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h || 1337;
}
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function safeHex(hex, fallback = "#C88446") {
  const clean = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  let r = parseInt(clean.slice(0, 2), 16), g = parseInt(clean.slice(2, 4), 16), b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    b = Math.min(b, Math.max(0, r - 12));
    if (g > 135 && b > 135 && r < 95) { r = 130; g = 110; b = 84; }
  }
  const hx = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return ("#" + hx(r) + hx(g) + hx(b)).toUpperCase();
}
function mixLin(a, b, t) {
  const u = clamp(t, 0, 1);
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, 1];
}
function wallSpan(mb, axis, fixed, u0, u1, y0, y1, thick, col, opts = {}) {
  const sp = u1 - u0, h = y1 - y0;
  if (sp < 0.02 || h < 0.02 || thick < 0.02) return;
  const uc = (u0 + u1) * 0.5, yc = (y0 + y1) * 0.5;
  if (axis === "z") mb.addBox(uc, yc, fixed, sp, h, thick, col, opts);
  else mb.addBox(fixed, yc, uc, thick, h, sp, col, opts);
}
function quadFace(mb, face, cu, y0, y1, halfW, coord, col, opts = {}) {
  if (face === "+Z") mb.addFlatQuad([cu - halfW, y0, coord], [cu + halfW, y0, coord], [cu + halfW, y1, coord], [cu - halfW, y1, coord], col, opts);
  else if (face === "-Z") mb.addFlatQuad([cu + halfW, y0, coord], [cu - halfW, y0, coord], [cu - halfW, y1, coord], [cu + halfW, y1, coord], col, opts);
  else if (face === "+X") mb.addFlatQuad([coord, y0, cu + halfW], [coord, y0, cu - halfW], [coord, y1, cu - halfW], [coord, y1, cu + halfW], col, opts);
  else mb.addFlatQuad([coord, y0, cu - halfW], [coord, y0, cu + halfW], [coord, y1, cu + halfW], [coord, y1, cu - halfW], col, opts);
}

function addWindowUnit(m, face, cu, by, ww, wh, plane, o) {
  const { recessD, colStone, colIron, colGlass, colGlow, colTrim, isLit, mulCols, mulRows, arched, shutters, rich } = o;
  const sign = face === "+Z" || face === "+X" ? 1 : -1;
  const isZ = face === "+Z" || face === "-Z";
  const box = (mb, du, dy, dOut, su, sy, sd, col, bo = {}) => {
    const cx = isZ ? cu + du : plane + sign * dOut;
    const cz = isZ ? plane + sign * dOut : cu + du;
    mb.addBox(cx, by + dy, cz, Math.max(0.014, isZ ? su : sd), Math.max(0.014, sy), Math.max(0.014, isZ ? sd : su), col, bo);
  };
  const backCoord = plane - sign * (recessD - 0.03);
  const glassCoord = plane - sign * (recessD - 0.075);
  quadFace(m.back, face, cu, by + 0.03, by + wh - 0.03, ww * 0.5 - 0.03, backCoord, isLit ? colGlow : shadeColor(colGlass, 0.72), { aoStrength: 0.14 });
  quadFace(m.glass, face, cu, by + 0.04, by + wh - 0.04, ww * 0.5 - 0.04, glassCoord, colGlass, { aoStrength: 0.16 });

  const fT = 0.06, fOff = -recessD + 0.095;
  if (rich) {
    box(m.iron, -ww * 0.5 + fT * 0.5, wh * 0.5, fOff, fT, wh, 0.07, colIron);
    box(m.iron, ww * 0.5 - fT * 0.5, wh * 0.5, fOff, fT, wh, 0.07, colIron);
    box(m.iron, 0, fT * 0.5, fOff, ww, fT, 0.07, colIron);
    box(m.iron, 0, wh - fT * 0.5, fOff, ww, fT, 0.07, colIron);
    for (let c = 1; c < mulCols; c++) box(m.iron, -ww * 0.5 + (ww * c) / mulCols, wh * 0.5, fOff + 0.01, 0.035, wh - fT * 1.4, 0.04, shadeColor(colIron, 1.08));
    for (let r = 1; r < mulRows; r++) box(m.iron, 0, (wh * r) / mulRows, fOff + 0.01, ww - fT * 1.4, 0.035, 0.04, shadeColor(colIron, 1.08));
    const rD = recessD + 0.04;
    box(m.stone, 0, -0.055, -recessD * 0.35 + 0.05, ww + 0.18, 0.11, rD + 0.11, shadeColor(colStone, 1.03));
    box(m.stone, 0, -0.115, -recessD * 0.25 + 0.03, ww + 0.10, 0.045, rD + 0.05, shadeColor(colStone, 0.85));
    box(m.stone, -ww * 0.5 - 0.04, wh * 0.5, -recessD * 0.48, 0.08, wh + 0.02, recessD + 0.02, shadeColor(colStone, 0.94));
    box(m.stone, ww * 0.5 + 0.04, wh * 0.5, -recessD * 0.48, 0.08, wh + 0.02, recessD + 0.02, shadeColor(colStone, 0.94));
    box(m.stone, 0, wh + 0.06, -recessD * 0.32 + 0.05, ww + 0.22, 0.12, rD + 0.10, shadeColor(colStone, 1.06));
    if (arched) {
      box(m.stone, 0, wh + 0.13, 0.07, Math.min(0.26, ww * 0.22), 0.15, 0.08, shadeColor(colTrim, 1.05));
      box(m.stone, -ww * 0.28, wh + 0.10, 0.045, ww * 0.34, 0.06, 0.06, colStone);
      box(m.stone, ww * 0.28, wh + 0.10, 0.045, ww * 0.34, 0.06, 0.06, colStone);
    }
    if (shutters) {
      const shW = Math.min(0.24, ww * 0.2);
      box(m.wood, -ww * 0.5 - shW * 0.52 - 0.03, wh * 0.5, 0.03, shW, wh + 0.02, 0.04, colTrim);
      box(m.wood, ww * 0.5 + shW * 0.52 + 0.03, wh * 0.5, 0.03, shW, wh + 0.02, 0.04, colTrim);
    }
  } else {
    // Lean secondary-facade recessed window with real sill, lintel, and center mullion
    box(m.stone, 0, -0.05, -recessD * 0.30 + 0.03, ww + 0.14, 0.10, recessD + 0.09, shadeColor(colStone, 1.0));
    box(m.stone, 0, wh + 0.05, -recessD * 0.30 + 0.03, ww + 0.16, 0.10, recessD + 0.08, shadeColor(colStone, 1.04));
    box(m.iron, 0, wh * 0.5, fOff, 0.042, wh - 0.02, 0.045, colIron);
    if (wh >= 1.25) box(m.iron, 0, wh * 0.52, fOff, ww - 0.02, 0.038, 0.045, shadeColor(colIron, 1.06));
  }
}

export function build() {
  const rng = makeRng(hashSeed(SHARD.id + "|" + SHARD.title + "|" + SHARD.paletteHexes.join(",")));
  const W = Number(SHARD.dimensionsM.widthX);
  const H = Number(SHARD.dimensionsM.heightY);
  const D = Number(SHARD.dimensionsM.depthZ);
  const brief = String(SHARD.architecturalBrief || "");
  const titleL = String(SHARD.title || "").toLowerCase();
  const sm = brief.match(/(\d+)-story/);
  const stories = sm ? clamp(parseInt(sm[1], 10), 2, 6) : clamp(Math.round((H - 0.8) / 3.25), 2, 6);

  const isCommercial = titleL.includes("vallarta") || titleL.includes("clouthier") || titleL.includes("lazaro");
  const isZapopan = titleL.includes("patria") || titleL.includes("zapopan");
  const isContemp = titleL.includes("rafael sanzio") || brief.includes("Contemporaneo");
  const facadeStyle = Math.floor(rng() * 4);
  const balconyStyle = Math.floor(rng() * 3);
  const roofStyle = Math.floor(rng() * 3);
  const sideBias = rng() > 0.5 ? 1 : -1;
  const tinacoDark = rng() > 0.45;

  const pal = (SHARD.paletteHexes || []).map((h) => hexToLinear(safeHex(h)));
  const cStucco = pal[0] || hexToLinear("#EDE4D7");
  const cOchre = pal[1] || hexToLinear("#D49B63");
  const cDark = pal[2] || hexToLinear("#4E463E");
  const cAccent = pal[3] || hexToLinear("#C46E42");
  const cLight = pal[4] || hexToLinear("#F4ECE0");
  const cUiAccent = hexToLinear(safeHex(SHARD.uiAccentHex, "#D8914E"));

  const colMainWall = mixLin(cStucco, cLight, 0.25 + rng() * 0.25);
  const colAltWall = mixLin(cOchre, cStucco, 0.42 + rng() * 0.22);
  const colCantera = mixLin(cLight, cOchre, 0.22);
  const colZocalo = mixLin(cDark, cOchre, 0.34);
  const colIron = mixLin(cDark, hexToLinear("#2A241F"), 0.55);
  const colWood = mixLin(cAccent, hexToLinear("#6E4427"), 0.45);
  const colSidewalk = hexToLinear("#968C80");
  const colCurb = hexToLinear("#A89D8E");
  const colTactile = mixLin(cOchre, hexToLinear("#D49B3B"), 0.55);
  const colGlass = hexToLinear("#3B3026");
  const colGlow = hexToLinear("#DFA65A");
  const colMembrane = mixLin(cAccent, hexToLinear("#783B28"), 0.58);
  const colTinaco = tinacoDark ? hexToLinear("#2E2822") : hexToLinear("#C2B196");
  const colSteel = hexToLinear("#7A7065");
  const colCopper = hexToLinear("#A8663B");
  const colSolarTube = hexToLinear("#2A221C");
  const colTankWhite = hexToLinear("#DBD0C2");
  const colFoliage = hexToLinear("#3E5B32");
  const colFoliageAlt = hexToLinear("#4D6E3B");

  const sidewalkD = clamp(D * 0.145, 1.55, 2.25);
  const bW = Math.max(7.6, W - 0.16);
  const halfX = bW * 0.5, halfW = W * 0.5;
  const curbZ = D * 0.5, frontZ = curbZ - sidewalkD, backZ = -D * 0.5;
  const bD = frontZ - backZ, centerZ = (frontZ + backZ) * 0.5;

  const baseY = 0.18;
  const parapetH = clamp(0.76 + (stories >= 5 ? 0.12 : 0), 0.72, 0.90);
  const roofY = H - parapetH, availH = roofY - baseY;
  const groundH = clamp(Math.max(3.60, (availH / stories) * 1.12), 3.60, 4.10);
  const upperH = (availH - groundH) / Math.max(1, stories - 1);
  const wallT = 0.24, recessD = 0.20;
  const entranceW = clamp(bW * 0.32, 2.58, 3.85);
  const entranceH = clamp(Math.min(3.32, groundH - 0.32), 3.22, 3.55);
  const lobbyDepth = clamp(bD * 0.28, 2.8, 4.4);

  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
  const mStucco = scene.addMaterial("Stucco_Warm", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.84, metallicFactor: 0.03 });
  const mConcrete = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const mIron = scene.addMaterial("Herreria_Iron", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mGlass = scene.addMaterial("Bronze_Glass", { roughnessFactor: 0.14, metallicFactor: 0.42 });
  const mGlow = scene.addMaterial("Warm_Interior_Glow", { roughnessFactor: 0.65, metallicFactor: 0.0, emissiveFactor: [0.22, 0.12, 0.04] });
  const mMembrane = scene.addMaterial("Azotea_Impermeabilizante", { roughnessFactor: 0.88, metallicFactor: 0.02 });
  const mWood = scene.addMaterial("Wood_Terracotta_Trim", { roughnessFactor: 0.75, metallicFactor: 0.04 });
  const mMetal = scene.addMaterial("Roof_Metal_Copper", { roughnessFactor: 0.35, metallicFactor: 0.70 });
  const mPolymer = scene.addMaterial("Tinaco_Polymer", { roughnessFactor: 0.54, metallicFactor: 0.08 });
  const mFoliage = scene.addMaterial("Planter_Foliage", { roughnessFactor: 0.86, metallicFactor: 0.0 });

  // 1. banqueta_018m_curb
  const gBanq = scene.createMeshGroup("banqueta_018m_curb");
  const bConc = gBanq.addPrimitive(mConcrete, "banq_concrete");
  const bStone = gBanq.addPrimitive(mCantera, "banq_stone");
  const bIron = gBanq.addPrimitive(mIron, "banq_iron");
  const bWood = gBanq.addPrimitive(mWood, "banq_wood");
  const bFol = gBanq.addPrimitive(mFoliage, "banq_foliage");

  bConc.addBox(0, 0.065, frontZ + sidewalkD * 0.5 - 0.06, W, 0.13, sidewalkD - 0.12, shadeColor(colSidewalk, 0.92));
  const curbSegs = clamp(CFG.curbSegs, 5, 16);
  const curbStep = W / curbSegs;
  for (let i = 0; i < curbSegs; i++) {
    const xc = -halfW + (i + 0.5) * curbStep, sw = curbStep - 0.03;
    const tint = shadeColor(colCurb, 0.94 + (i % 3) * 0.035);
    bStone.addBox(xc, 0.075, curbZ - 0.09, sw, 0.15, 0.18, tint);
    bStone.addBox(xc, 0.165, curbZ - 0.105, sw, 0.03, 0.15, shadeColor(tint, 1.04));
  }
  const pCols = clamp(CFG.paverCols, 4, 16), pRows = clamp(CFG.paverRows, 1, 4);
  const pStepX = W / pCols, pStepZ = (sidewalkD - 0.18) / pRows;
  for (let r = 0; r < pRows; r++) {
    for (let c = 0; c < pCols; c++) {
      const px = -halfW + (c + 0.5) * pStepX, pz = frontZ + (r + 0.5) * pStepZ;
      bConc.addBox(px, 0.155, pz, pStepX - 0.025, 0.05, pStepZ - 0.025, shadeColor(colSidewalk, 0.92 + ((c * 7 + r * 13) % 5) * 0.03));
    }
  }
  const tactCount = clamp(Math.round(entranceW / 0.52), 4, 7);
  const tactStep = entranceW / tactCount;
  for (let i = 0; i < tactCount; i++) {
    const tx = -entranceW * 0.5 + (i + 0.5) * tactStep;
    bStone.addBox(tx, 0.183, curbZ - 0.42, tactStep - 0.03, 0.012, 0.30, colTactile);
    if (CFG.tactDots) bStone.addBox(tx, 0.186, curbZ - 0.42, tactStep * 0.55, 0.008, 0.09, shadeColor(colTactile, 1.08));
  }
  const bollardX = W >= 14.0 ? [-halfW + 0.7, -entranceW * 0.5 - 1.15, entranceW * 0.5 + 1.15, halfW - 0.7] : [-halfW + 0.65, halfW - 0.65];
  for (const bx of bollardX) {
    bIron.addCylinder(bx, 0.18, curbZ - 0.34, 0.085, 0.072, 0.72, 8, colIron);
    bIron.addCylinder(bx, 0.90, curbZ - 0.34, 0.078, 0.035, 0.06, 8, shadeColor(colIron, 1.12));
    bStone.addCylinder(bx, 0.18, curbZ - 0.34, 0.13, 0.12, 0.07, 8, colCurb);
  }
  const planterGap = halfX - entranceW * 0.5;
  if (planterGap >= 1.8) {
    const plW = clamp(planterGap * 0.42, 0.85, 1.65);
    for (const side of [-1, 1]) {
      const px = side * (halfX - plW * 0.5 - 0.28), pz = frontZ + 0.42;
      bStone.addBox(px, 0.37, pz, plW, 0.38, 0.56, shadeColor(colCantera, 0.94));
      bStone.addBox(px, 0.57, pz, plW + 0.06, 0.05, 0.62, shadeColor(colCantera, 1.05));
      bWood.addBox(px, 0.56, pz, plW - 0.12, 0.04, 0.44, shadeColor(colWood, 0.60));
      for (let t = 0; t < CFG.planterTufts; t++) {
        const fx = px + (t - (CFG.planterTufts - 1) * 0.5) * (plW / (CFG.planterTufts + 0.4));
        const r = 0.20 + (t % 2) * 0.04;
        bFol.addSphere(fx, 0.74, pz, r, r * 0.88, r * 0.9, 5, 6, t % 2 === 0 ? colFoliage : colFoliageAlt);
      }
    }
  }
  for (const gx of [-halfW + 1.6, halfW - 1.6]) {
    bIron.addBox(gx, 0.181, curbZ - 0.22, 0.42, 0.012, 0.22, shadeColor(colIron, 0.82));
    for (let s = -1; s <= 1; s++) bIron.addBox(gx + s * 0.10, 0.188, curbZ - 0.22, 0.03, 0.010, 0.19, colIron);
  }

  // 2. primary_building_mass
  const gMass = scene.createMeshGroup("primary_building_mass");
  const pStuc = gMass.addPrimitive(mStucco, "mass_stucco");
  const pStone = gMass.addPrimitive(mCantera, "mass_cantera");
  const pIron = gMass.addPrimitive(mIron, "mass_iron");

  pStone.addBox(0, 0.09, centerZ, bW, 0.18, bD, shadeColor(colZocalo, 0.86));
  const backCoreD = bD - lobbyDepth - recessD;
  if (backCoreD > 0.4) pStuc.addBox(0, baseY + groundH * 0.5, backZ + recessD + backCoreD * 0.5, bW - recessD * 2, groundH, backCoreD, shadeColor(colMainWall, 0.85));
  const upperCoreH = roofY - (baseY + groundH);
  pStuc.addBox(0, baseY + groundH + upperCoreH * 0.5, centerZ, bW - recessD * 2, upperCoreH, bD - recessD * 2, shadeColor(colMainWall, 0.88));

  const flankW = halfX - entranceW * 0.5;
  for (const side of [-1, 1]) {
    const cx = side * (entranceW * 0.5 + flankW * 0.5);
    pStuc.addBox(cx, baseY + groundH * 0.5, frontZ - lobbyDepth * 0.5, flankW, groundH, lobbyDepth - recessD, colMainWall);
    pStone.addBox(cx, baseY + 0.36, frontZ - 0.05, flankW + 0.02, 0.72, 0.14, colZocalo);
  }
  const headerH = groundH - entranceH;
  if (headerH > 0.04) pStuc.addBox(0, baseY + entranceH + headerH * 0.5, frontZ - wallT * 0.5, entranceW + 0.04, headerH, wallT, colMainWall);
  pStone.addBox(-halfX + 0.05, baseY + 0.36, centerZ, 0.14, 0.72, bD + 0.02, colZocalo);
  pStone.addBox(halfX - 0.05, baseY + 0.36, centerZ, 0.14, 0.72, bD + 0.02, colZocalo);
  pStone.addBox(0, baseY + 0.36, backZ + 0.05, bW + 0.02, 0.72, 0.14, colZocalo);

  const pilW = clamp(bW * 0.045, 0.36, 0.58);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * (halfX - pilW * 0.35), pz = sz === 1 ? frontZ - pilW * 0.30 : backZ + pilW * 0.30;
      pStone.addBox(px, baseY + availH * 0.5, pz, pilW, availH, pilW * 0.9, shadeColor(colCantera, facadeStyle === 1 ? 0.95 : 1.0));
      pStone.addBox(px, baseY + 0.42, pz, pilW + 0.10, 0.84, pilW * 0.9 + 0.10, shadeColor(colZocalo, 0.98));
      pStone.addBox(px, roofY - 0.16, pz, pilW + 0.12, 0.32, pilW * 0.9 + 0.12, shadeColor(colCantera, 1.05));
    }
  }
  for (let f = 1; f < stories; f++) {
    const fy = baseY + groundH + (f - 1) * upperH;
    const isMain = f === 1, bandH = isMain ? 0.30 : 0.20, proj = isMain ? 0.12 : 0.07;
    pStone.addBox(0, fy, frontZ + proj * 0.5, bW + proj * 2, bandH, 0.18 + proj, shadeColor(colCantera, isMain ? 1.04 : 0.98));
    pStone.addBox(0, fy, backZ - proj * 0.5, bW + proj * 2, bandH, 0.18 + proj, shadeColor(colCantera, 0.94));
    pStone.addBox(-halfX - proj * 0.5, fy, centerZ, 0.18 + proj, bandH, bD + proj * 2, shadeColor(colCantera, 0.95));
    pStone.addBox(halfX + proj * 0.5, fy, centerZ, 0.18 + proj, bandH, bD + proj * 2, shadeColor(colCantera, 0.95));
  }
  pStone.addCorniceProfile(0, roofY - 0.26, centerZ, bW, 0.22, null, shadeColor(colCantera, 1.04), { wrapRect: [bW + 0.06, bD + 0.06], height: 0.32 });
  if (CFG.dentils > 0) {
    const step = bW / CFG.dentils;
    for (let i = 0; i < CFG.dentils; i++) pStone.addBox(-halfX + (i + 0.5) * step, roofY - 0.30, frontZ + 0.08, step * 0.45, 0.11, 0.12, shadeColor(colCantera, 0.90));
  }
  for (const sx of [-1, 1]) {
    const dx = sx * (halfX - 0.12), dz = backZ + 0.03;
    pIron.addCylinder(dx, baseY + 0.05, dz, 0.052, 0.052, roofY - baseY - 0.08, 6, colIron);
    for (let y = baseY + 1.8; y < roofY - 0.5; y += 3.6) pIron.addBox(dx, y, dz - 0.01, 0.14, 0.05, 0.08, shadeColor(colIron, 0.92));
  }

  // 3. street_facade_windows
  const gWin = scene.createMeshGroup("street_facade_windows");
  const wStuc = gWin.addPrimitive(mStucco, "win_stucco");
  const wStone = gWin.addPrimitive(mCantera, "win_stone");
  const wIron = gWin.addPrimitive(mIron, "win_iron");
  const wGlass = gWin.addPrimitive(mGlass, "win_glass");
  const wGlow = gWin.addPrimitive(mGlow, "win_glow");
  const wWood = gWin.addPrimitive(mWood, "win_wood");
  const wFol = gWin.addPrimitive(mFoliage, "win_foliage");
  const winMats = { stone: wStone, iron: wIron, glass: wGlass, back: wGlow, wood: wWood };

  function buildBays(face, u0, u1, y0, y1, count, winW, winH, sillOff, isBal, storyIdx, rich) {
    const isZ = face === "+Z" || face === "-Z";
    const sign = face === "+Z" || face === "+X" ? 1 : -1;
    const axis = isZ ? "z" : "x";
    const plane = isZ ? (sign === 1 ? frontZ : backZ) : (sign === 1 ? halfX : -halfX);
    const fc = plane - sign * (recessD * 0.5);
    const span = u1 - u0;
    const wallCol = storyIdx === 0 ? colMainWall : (isContemp && storyIdx % 2 === 1 ? colAltWall : colMainWall);
    if (span < 0.8 || count < 1) { wallSpan(pStuc, axis, fc, u0, u1, y0, y1, recessD, wallCol); return; }
    const step = span / count, wAct = Math.min(winW, step - 0.55);
    const winBot = y0 + sillOff, winTop = Math.min(y1 - 0.24, winBot + winH);
    const hAct = Math.max(0.85, winTop - winBot);
    let cur = u0;
    for (let i = 0; i < count; i++) {
      const uc = u0 + (i + 0.5) * step, wl = uc - wAct * 0.5, wr = uc + wAct * 0.5;
      if (wl > cur + 0.02) wallSpan(pStuc, axis, fc, cur, wl, y0, y1, recessD, wallCol);
      if (winBot > y0 + 0.02) wallSpan(pStuc, axis, fc, wl, wr, y0, winBot, recessD, wallCol);
      if (y1 > winTop + 0.02) wallSpan(pStuc, axis, fc, wl, wr, winTop, y1, recessD, wallCol);
      const isLit = rng() < 0.36;
      addWindowUnit(winMats, face, uc, winBot, wAct, hAct, plane, {
        recessD, colStone: colCantera, colIron, colGlass,
        colGlow: isLit ? shadeColor(colGlow, 0.85 + rng() * 0.28) : colGlow,
        colTrim: colWood, isLit,
        mulCols: rich && wAct >= 1.75 ? 3 : 2,
        mulRows: rich && hAct >= 1.85 ? 3 : 2,
        arched: isZapopan && storyIdx === 1 && face === "+Z",
        shutters: rich && (facadeStyle === 2 || isZapopan) && face === "+Z" && !isBal && storyIdx >= 1 && step - wAct >= 0.72,
        rich,
      });
      if (isBal && face === "+Z") {
        const balW = wAct + 0.42, balD = isCommercial ? 0.52 : 0.72, balY = y0 + 0.06, railH = 0.96, rz = frontZ + balD - 0.05;
        wStone.addBox(uc, balY, frontZ + balD * 0.5, balW, 0.14, balD, shadeColor(colCantera, 1.02));
        wStone.addBox(uc, balY - 0.09, frontZ + balD * 0.46, balW - 0.10, 0.06, balD - 0.08, shadeColor(colCantera, 0.82));
        wIron.addBox(uc, balY + railH, rz, balW - 0.04, 0.055, 0.055, colIron);
        wIron.addBox(uc, balY + 0.16, rz, balW - 0.04, 0.04, 0.04, colIron);
        for (const bs of [-1, 1]) {
          const rx = uc + bs * (balW * 0.5 - 0.04);
          wIron.addBox(rx, balY + railH, frontZ + balD * 0.5, 0.05, 0.055, balD, colIron);
          wIron.addBox(rx, balY + railH * 0.5, rz, 0.05, railH, 0.05, colIron);
        }
        const nP = CFG.pickets;
        if (balconyStyle === 0) {
          for (let hB = 1; hB <= 2; hB++) wIron.addBox(uc, balY + 0.16 + ((railH - 0.16) * hB) / 3, rz, balW - 0.08, 0.03, 0.03, shadeColor(colIron, 1.08));
          for (let p = 1; p < Math.max(2, nP - 1); p++) wIron.addBox(uc - (balW - 0.16) * 0.5 + ((balW - 0.16) * p) / Math.max(2, nP - 1), balY + railH * 0.5 + 0.04, rz, 0.025, railH - 0.10, 0.025, colIron);
        } else if (balconyStyle === 1) {
          for (let p = 1; p < Math.max(3, nP); p++) wIron.addBox(uc - (balW - 0.14) * 0.5 + ((balW - 0.14) * p) / Math.max(3, nP), balY + railH * 0.5 + 0.05, rz, 0.026, railH - 0.12, 0.026, colIron);
        } else {
          wWood.addBox(uc, balY + 0.36, rz - 0.02, balW - 0.12, 0.42, 0.06, shadeColor(colWood, 0.94));
          wIron.addBox(uc, balY + 0.78, rz, balW - 0.06, 0.032, 0.032, colIron);
          for (let p = 1; p < Math.max(2, nP - 2); p++) wIron.addBox(uc - (balW - 0.16) * 0.5 + ((balW - 0.16) * p) / Math.max(2, nP - 2), balY + 0.78, rz, 0.024, 0.38, 0.024, colIron);
          if (i % 2 === 0 && CFG.balPlanters) {
            wStone.addBox(uc, balY + railH + 0.04, rz - 0.12, balW * 0.44, 0.16, 0.22, shadeColor(colCantera, 0.95));
            wFol.addSphere(uc - 0.15, balY + railH + 0.19, rz - 0.12, 0.13, 0.11, 0.12, 5, 6, colFoliage);
            wFol.addSphere(uc + 0.15, balY + railH + 0.18, rz - 0.12, 0.12, 0.10, 0.11, 5, 6, colFoliageAlt);
          }
        }
      }
      if (isContemp && face === "+Z" && storyIdx >= 1 && i === (sideBias > 0 ? count - 1 : 0)) {
        for (let k = 0; k < CFG.finCount; k++) {
          const fx = uc - wAct * 0.42 + (k / Math.max(1, CFG.finCount - 1)) * wAct * 0.84;
          wWood.addBox(fx, winBot + hAct * 0.5, frontZ + 0.14, 0.045, hAct + 0.08, 0.20, shadeColor(colWood, 0.92 + (k % 2) * 0.08));
        }
      }
      cur = wr;
    }
    if (u1 > cur + 0.02) wallSpan(pStuc, axis, fc, cur, u1, y0, y1, recessD, wallCol);
  }

  const gfBayCount = flankW >= 5.8 ? 2 : flankW >= 2.2 ? 1 : 0;
  buildBays("+Z", -halfX + pilW * 0.72, -entranceW * 0.5 - 0.02, baseY, baseY + groundH, gfBayCount, 1.95, isCommercial ? 2.18 : 1.72, isCommercial ? 0.58 : 0.98, false, 0, true);
  buildBays("+Z", entranceW * 0.5 + 0.02, halfX - pilW * 0.72, baseY, baseY + groundH, gfBayCount, 1.95, isCommercial ? 2.18 : 1.72, isCommercial ? 0.58 : 0.98, false, 0, true);

  const uX0 = -halfX + pilW * 0.72, uX1 = halfX - pilW * 0.72, uZ0 = backZ + pilW * 0.72, uZ1 = frontZ - pilW * 0.72;
  for (let f = 1; f < stories; f++) {
    const fy0 = baseY + groundH + (f - 1) * upperH, fy1 = fy0 + upperH;
    const balOn = CFG.balAllFloors || f <= 2 || (f % 2 === 1);
    buildBays("+Z", uX0, uX1, fy0, fy1, CFG.frontBays, 1.68, Math.min(2.02, upperH - 0.65), 0.14, balOn, f, CFG.richFront);
    buildBays("-Z", uX0, uX1, fy0, fy1, CFG.backBays, 1.38, Math.min(1.42, upperH - 1.1), 0.88, false, f, CFG.richSide);
    buildBays("+X", uZ0, uZ1, fy0, fy1, CFG.sideBays, 1.25, Math.min(1.36, upperH - 1.1), 0.90, false, f, CFG.richSide);
    buildBays("-X", uZ0, uZ1, fy0, fy1, CFG.sideBays, 1.25, Math.min(1.36, upperH - 1.1), 0.90, false, f, CFG.richSide);
  }
  buildBays("-Z", uX0, uX1, baseY, baseY + groundH, Math.max(1, CFG.backBays - 1), 1.35, 1.25, 1.55, false, 0, false);
  buildBays("+X", uZ0, uZ1 - 0.6, baseY, baseY + groundH, Math.max(1, CFG.sideBays - 1), 1.20, 1.15, 1.65, false, 0, false);
  buildBays("-X", uZ0, uZ1 - 0.6, baseY, baseY + groundH, Math.max(1, CFG.sideBays - 1), 1.20, 1.15, 1.65, false, 0, false);
  if (facadeStyle === 0 || facadeStyle === 3) wStuc.addBox(sideBias * (entranceW * 0.5 + 0.16), baseY + availH * 0.5, frontZ + 0.055, 0.22, availH - 0.18, 0.10, shadeColor(cAccent, 0.96));

  // 4. entrance_main (OPEN walkable doorway + deeply recessed warm alcove)
  const gEnt = scene.createMeshGroup("entrance_main");
  const eStone = gEnt.addPrimitive(mCantera, "ent_stone");
  const eIron = gEnt.addPrimitive(mIron, "ent_iron");
  const eWood = gEnt.addPrimitive(mWood, "ent_wood");
  const eGlass = gEnt.addPrimitive(mGlass, "ent_glass");
  const eGlow = gEnt.addPrimitive(mGlow, "ent_glow");
  const eStuc = gEnt.addPrimitive(mStucco, "ent_stucco");

  const lobZ0 = frontZ, lobZ1 = frontZ - lobbyDepth, lobMidZ = (lobZ0 + lobZ1) * 0.5, lobCeilY = baseY + entranceH;
  eStone.addBox(0, baseY + 0.015, lobMidZ, entranceW + 0.08, 0.03, lobbyDepth, shadeColor(colCantera, 0.88));
  eStone.addBox(0, baseY + 0.012, frontZ + 0.09, entranceW + 0.36, 0.024, 0.22, shadeColor(colZocalo, 0.92));
  for (const side of [-1, 1]) {
    eStuc.addBox(side * (entranceW * 0.5 + 0.05), baseY + entranceH * 0.5, lobMidZ, 0.10, entranceH, lobbyDepth, shadeColor(cLight, 0.92));
    eWood.addBox(side * (entranceW * 0.5 - 0.015), baseY + 0.62, lobMidZ, 0.04, 1.24, lobbyDepth - 0.16, shadeColor(colWood, 0.90));
    eWood.addBox(side * (entranceW * 0.5 - 0.02), baseY + 1.25, lobMidZ, 0.055, 0.06, lobbyDepth - 0.14, shadeColor(colWood, 1.04));
    for (let k = 0; k < CFG.wainSlats; k++) {
      const sz = lobZ1 + 0.34 + (k / Math.max(1, CFG.wainSlats - 1)) * (lobbyDepth - 0.74);
      eWood.addBox(side * (entranceW * 0.5 - 0.04), baseY + 0.62, sz, 0.025, 1.12, 0.05, shadeColor(colWood, 0.82));
    }
  }
  eStuc.addBox(0, baseY + entranceH * 0.5, lobZ1 - 0.04, entranceW + 0.12, entranceH, 0.12, shadeColor(cLight, 0.88));
  eWood.addBox(0, baseY + entranceH * 0.44, lobZ1 + 0.03, entranceW * 0.78, entranceH * 0.82, 0.05, shadeColor(colWood, 0.78));
  quadFace(eGlow, "+Z", 0, baseY + 0.46, baseY + 2.50, entranceW * 0.24, lobZ1 + 0.06, shadeColor(colGlow, 0.92), { aoStrength: 0.12 });
  quadFace(eGlass, "+Z", 0, baseY + 0.42, baseY + 2.54, entranceW * 0.26, lobZ1 + 0.075, shadeColor(colGlass, 0.90), { aoStrength: 0.14 });
  eIron.addBox(0, baseY + 1.48, lobZ1 + 0.09, 0.06, 2.22, 0.04, colIron);
  eIron.addBox(-0.22, baseY + 1.05, lobZ1 + 0.11, 0.28, 0.04, 0.04, colCopper);
  eIron.addBox(0.22, baseY + 1.05, lobZ1 + 0.11, 0.28, 0.04, 0.04, colCopper);

  eIron.addBox(-entranceW * 0.5 + 0.055, baseY + 1.58, lobMidZ - 0.35, 0.08, 0.62, 0.92, colIron);
  for (let mr = 0; mr < 3; mr++) {
    for (let mc = 0; mc < 3; mc++) {
      eWood.addBox(-entranceW * 0.5 + 0.10, baseY + 1.38 + mr * 0.19, lobMidZ - 0.62 + mc * 0.27, 0.02, 0.15, 0.22, shadeColor(colSteel, 0.92 + ((mr + mc) % 2) * 0.08));
    }
  }
  eWood.addBox(0, lobCeilY + 0.05, lobMidZ, entranceW + 0.10, 0.10, lobbyDepth, shadeColor(colWood, 0.86));
  for (let d = 0; d < 2; d++) {
    const lz = frontZ - 0.85 - d * 1.35;
    if (lz > lobZ1 + 0.35) {
      eIron.addCylinder(0, lobCeilY - 0.03, lz, 0.19, 0.19, 0.04, 10, colIron);
      eGlow.addCylinder(0, lobCeilY - 0.035, lz, 0.14, 0.14, 0.02, 10, shadeColor(colGlow, 1.06), { aoStrength: 0.08 });
    }
  }
  const leafW = Math.min(1.05, entranceW * 0.38);
  for (const side of [-1, 1]) {
    const lx = side * (entranceW * 0.5 - 0.085), lz = frontZ - leafW * 0.5 - 0.14;
    eIron.addBox(lx, baseY + 1.25, lz, 0.055, 2.38, leafW, colIron);
    eGlass.addBox(lx - side * 0.005, baseY + 1.38, lz, 0.062, 1.72, leafW - 0.22, colGlass);
    eWood.addBox(lx - side * 0.035, baseY + 1.04, frontZ - leafW + 0.02, 0.04, 0.42, 0.05, colCopper);
  }
  for (const side of [-1, 1]) {
    const jx = side * (entranceW * 0.5 + 0.14);
    eStone.addBox(jx, baseY + entranceH * 0.5 + 0.12, frontZ + 0.10, 0.30, entranceH + 0.24, 0.32, shadeColor(colCantera, 1.03));
    eStone.addBox(jx, baseY + 0.22, frontZ + 0.13, 0.38, 0.44, 0.38, shadeColor(colZocalo, 1.0));
    eStone.addBox(jx, baseY + entranceH + 0.18, frontZ + 0.14, 0.38, 0.16, 0.40, shadeColor(colCantera, 1.06));
    eIron.addBox(jx, baseY + 2.25, frontZ + 0.29, 0.14, 0.30, 0.14, colIron);
    eGlow.addSphere(jx, baseY + 2.25, frontZ + 0.32, 0.075, 0.11, 0.075, 5, 6, shadeColor(colGlow, 1.08), { aoStrength: 0.06 });
  }
  eStone.addBox(0, baseY + entranceH + 0.14, frontZ + 0.12, entranceW + 0.68, 0.28, 0.36, shadeColor(colCantera, 1.05));
  const transH = Math.max(0.18, groundH - entranceH - 0.14);
  if (transH >= 0.18) {
    const transY = baseY + entranceH + 0.06 + transH * 0.5;
    eIron.addBox(0, transY, frontZ + 0.02, entranceW, transH, 0.08, colIron);
    quadFace(eGlow, "+Z", 0, transY - (transH - 0.06) * 0.5, transY + (transH - 0.06) * 0.5, entranceW * 0.5 - 0.06, frontZ + 0.065, shadeColor(colGlow, 0.92), { aoStrength: 0.1 });
    for (let m = 1; m <= 3; m++) eIron.addBox(-entranceW * 0.5 + (entranceW * m) / 4, transY, frontZ + 0.055, 0.04, transH, 0.05, colIron);
  }
  const marqD = clamp(sidewalkD * 0.68, 0.95, 1.45), marqW = entranceW + 0.96, marqY = baseY + groundH - 0.02;
  eIron.addBox(0, marqY, frontZ + marqD * 0.5, marqW, 0.12, marqD, colIron);
  for (let s = 0; s < CFG.marqSlats; s++) {
    const sx = -marqW * 0.5 + 0.18 + ((marqW - 0.36) * s) / Math.max(1, CFG.marqSlats - 1);
    eWood.addBox(sx, marqY - 0.065, frontZ + marqD * 0.5, 0.08, 0.045, marqD - 0.14, shadeColor(colWood, 0.96));
  }
  for (const side of [-1, 1]) {
    const rx = side * (marqW * 0.42);
    eIron.addTube([[rx, marqY + 0.04, frontZ + marqD - 0.18], [rx, marqY + 0.72, frontZ + 0.03]], 0.026, 6, colIron);
  }
  eWood.addBox(0, marqY + 0.04, frontZ + marqD + 0.015, 0.88, 0.22, 0.04, cUiAccent);

  // 5. azotea_roof_parapet
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rMem = gRoof.addPrimitive(mMembrane, "roof_membrane");
  const rStone = gRoof.addPrimitive(mCantera, "roof_stone");
  const rStuc = gRoof.addPrimitive(mStucco, "roof_stucco");
  const rIron = gRoof.addPrimitive(mIron, "roof_iron");
  const rPoly = gRoof.addPrimitive(mPolymer, "roof_tinaco");
  const rMetal = gRoof.addPrimitive(mMetal, "roof_metal");
  const rWood = gRoof.addPrimitive(mWood, "roof_wood");

  rMem.addBox(0, roofY + 0.06, centerZ, bW - 0.30, 0.12, bD - 0.30, colMembrane);
  const pT = 0.24;
  rStuc.addBox(0, roofY + parapetH * 0.5, frontZ - pT * 0.5, bW, parapetH, pT, colMainWall);
  rStuc.addBox(0, roofY + parapetH * 0.5, backZ + pT * 0.5, bW, parapetH, pT, colMainWall);
  rStuc.addBox(-halfX + pT * 0.5, roofY + parapetH * 0.5, centerZ, pT, parapetH, bD - pT * 2, colMainWall);
  rStuc.addBox(halfX - pT * 0.5, roofY + parapetH * 0.5, centerZ, pT, parapetH, bD - pT * 2, colMainWall);
  rStone.addBox(0, roofY + parapetH + 0.04, frontZ - pT * 0.5, bW + 0.10, 0.08, pT + 0.10, shadeColor(colCantera, 1.04));
  rStone.addBox(0, roofY + parapetH + 0.04, backZ + pT * 0.5, bW + 0.10, 0.08, pT + 0.10, shadeColor(colCantera, 1.02));
  rStone.addBox(-halfX + pT * 0.5, roofY + parapetH + 0.04, centerZ, pT + 0.10, 0.08, bD + 0.10, shadeColor(colCantera, 1.02));
  rStone.addBox(halfX - pT * 0.5, roofY + parapetH + 0.04, centerZ, pT + 0.10, 0.08, bD + 0.10, shadeColor(colCantera, 1.02));
  for (const sx of [-1, 1]) {
    rIron.addBox(sx * (halfX + 0.06), roofY + 0.24, backZ + 1.2, 0.24, 0.14, 0.18, colIron);
    rIron.addBox(sx * (halfX - 1.2), roofY + 0.24, backZ - 0.06, 0.18, 0.14, 0.24, colIron);
  }
  const phH = clamp(H <= 8.0 ? 0.58 : 1.05, 0.55, 1.12);
  const phW = clamp(bW * 0.28, 2.1, 3.2), phD = clamp(bD * 0.26, 2.2, 3.4);
  const phX = sideBias * (halfX - phW * 0.5 - 1.05), phZ = backZ + phD * 0.5 + 1.05;
  rStuc.addBox(phX, roofY + 0.12 + phH * 0.5, phZ, phW, phH, phD, shadeColor(colAltWall, 0.96));
  rStone.addBox(phX, roofY + 0.12 + phH + 0.06, phZ, phW + 0.18, 0.12, phD + 0.18, shadeColor(colCantera, 1.03));
  rIron.addBox(phX, roofY + 0.12 + phH * 0.45, phZ + phD * 0.5 + 0.02, 0.85, phH * 0.85, 0.06, colIron);

  const maxTankAdd = Math.min(1.42, H * 0.20), tankPlinthH = clamp(H <= 8.0 ? 0.18 : 0.34, 0.16, 0.36);
  const tankR = clamp(bW >= 12 ? 0.54 : 0.46, 0.42, 0.56), tankH = clamp(maxTankAdd - tankPlinthH - 0.18, 0.82, 1.06);
  const tankCount = bW >= 13.5 ? 2 : 1;
  const tinBaseX = -sideBias * (halfX - 1.85), tinBaseZ = backZ + 2.05;
  for (let t = 0; t < tankCount; t++) {
    const tx = tinBaseX + sideBias * (t * (tankR * 2.55)), ty = roofY + 0.12 + tankPlinthH;
    rStone.addBox(tx, roofY + 0.12 + tankPlinthH * 0.5, tinBaseZ, tankR * 1.95, tankPlinthH, tankR * 1.95, shadeColor(colZocalo, 0.94));
    rPoly.addLathe(tx, ty, tinBaseZ, [
      [0, 0], [tankR * 0.96, 0], [tankR, tankH * 0.18], [tankR * 0.93, tankH * 0.32],
      [tankR, tankH * 0.50], [tankR * 0.93, tankH * 0.68], [tankR, tankH * 0.84],
      [tankR * 0.82, tankH * 0.94], [tankR * 0.38, tankH], [tankR * 0.38, tankH + 0.08], [0, tankH + 0.11],
    ], CFG.tinacoSegs, colTinaco);
    rMetal.addTube([[tx + tankR * 0.72, ty + tankH * 0.18, tinBaseZ], [tx + tankR * 1.12, ty + tankH * 0.18, tinBaseZ], [tx + tankR * 1.12, roofY + 0.14, tinBaseZ]], 0.032, 6, colCopper);
    rMetal.addTube([[tx - tankR * 0.65, ty + tankH * 0.84, tinBaseZ], [tx - tankR * 0.96, ty + tankH * 0.84, tinBaseZ], [tx - tankR * 0.96, roofY + 0.14, tinBaseZ]], 0.028, 6, colSteel);
  }
  const solX = -sideBias * (halfX - 2.35), solZ = Math.min(frontZ - 2.15, tinBaseZ + 2.75);
  const solW = CFG.solarTubes * 0.165 + 0.18, solY = roofY + 0.12;
  rMetal.addBox(solX - solW * 0.44, solY + 0.36, solZ - 0.58, 0.06, 0.72, 0.06, colSteel);
  rMetal.addBox(solX + solW * 0.44, solY + 0.36, solZ - 0.58, 0.06, 0.72, 0.06, colSteel);
  rMetal.addBox(solX - solW * 0.44, solY + 0.16, solZ + 0.68, 0.06, 0.32, 0.06, colSteel);
  rMetal.addBox(solX + solW * 0.44, solY + 0.16, solZ + 0.68, 0.06, 0.32, 0.06, colSteel);
  rMetal.addBox(solX, solY + 0.24, solZ + 0.68, solW, 0.07, 0.09, colSteel);
  rMetal.addTube([[solX - solW * 0.48, solY + 0.78, solZ - 0.58], [solX + solW * 0.48, solY + 0.78, solZ - 0.58]], 0.21, 10, colTankWhite);
  rMetal.addSphere(solX - solW * 0.48, solY + 0.78, solZ - 0.58, 0.08, 0.21, 0.21, 5, 6, shadeColor(colSteel, 1.05));
  rMetal.addSphere(solX + solW * 0.48, solY + 0.78, solZ - 0.58, 0.08, 0.21, 0.21, 5, 6, shadeColor(colSteel, 1.05));
  for (let i = 0; i < CFG.solarTubes; i++) {
    const tx = solX - solW * 0.5 + 0.16 + ((solW - 0.32) * i) / Math.max(1, CFG.solarTubes - 1);
    rPoly.addTube([[tx, solY + 0.70, solZ - 0.46], [tx, solY + 0.26, solZ + 0.64]], 0.046, 5, colSolarTube);
  }
  for (let v = 0; v < 2; v++) {
    const vx = (v === 0 ? -1 : 1) * (halfX * 0.36);
    rMetal.addCylinder(vx, roofY + 0.12, backZ + 0.95, 0.055, 0.055, 0.68, 8, colSteel);
    rMetal.addCylinder(vx, roofY + 0.80, backZ + 0.95, 0.085, 0.055, 0.10, 8, shadeColor(colSteel, 0.88));
  }
  if (CFG.pergSlats > 0 && (roofStyle === 2 || isContemp || CFG.forcePergola)) {
    const pergW = clamp(bW * 0.46, 2.8, 5.2), pergZ = frontZ - 1.55, beamY = roofY + parapetH - 0.06;
    rWood.addBox(sideBias * (halfX * 0.22), beamY, pergZ - 0.72, pergW, 0.10, 0.10, colWood);
    rWood.addBox(sideBias * (halfX * 0.22), beamY, pergZ + 0.72, pergW, 0.10, 0.10, colWood);
    for (let s = 0; s < CFG.pergSlats; s++) {
      const sx = sideBias * (halfX * 0.22) - pergW * 0.5 + 0.12 + ((pergW - 0.24) * s) / Math.max(1, CFG.pergSlats - 1);
      rWood.addBox(sx, beamY + 0.06, pergZ, 0.075, 0.09, 1.56, shadeColor(colWood, 0.95 + (s % 2) * 0.08));
    }
  }

  scene.addNode({ name: "banqueta_018m_curb", mesh: gBanq.index, isRoot: true });
  scene.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });
  scene.addNode({ name: "street_facade_windows", mesh: gWin.index, isRoot: true });
  scene.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
  scene.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index, isRoot: true });

  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(glbPath);
  const manifest = {
    id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category,
    version: "1.0.0", license: "MIT", author: "agyr", authorAlias: "agyr",
    glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM, uiAccentHex: safeHex(SHARD.uiAccentHex, "#D8914E"),
    parts: SHARD.requiredParts,
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: Number(entranceW.toFixed(3)), heightM: Number(entranceH.toFixed(3)), position: [0, 0.18, Number(frontZ.toFixed(3))] }],
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { glbPath, manifestPath, stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log(`[BUILT] ${SHARD.id} -> ${res.stats.triangles} tris, ${res.stats.kb} KB, minY=${res.stats.bboxMin[1]}`);
}
