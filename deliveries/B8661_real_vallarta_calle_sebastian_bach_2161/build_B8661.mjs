#!/usr/bin/env node
// B8661: Bloque Real Vallarta Calle Sebastian Bach #2161 (Wave 28, MIT License)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B8661","wave":28,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #2161","lat":20.678782,"lon":-103.429605,"catedralOffsetM":[-8536,0,-228.3],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"dimensionsM":{"widthX":8.5,"heightY":7.3,"depthZ":17.4},"uiAccentHex":"#FF6B00","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B8661_real_vallarta_calle_sebastian_bach_2161","glbFile":"B8661_real_vallarta_calle_sebastian_bach_2161.glb","archetype":"tapatia_modernista","stories":2};
const D_CFG = {"paverCols":8,"curbSegs":10,"tactileSegs":13,"picketCount":12,"louverCount":5,"simpleMullion":false,"simpleSide":false,"sideWinCols":3,"sideWinStep":1,"rearWinCols":2,"rearWinStep":1,"balconyCap":99,"solarTubes":16,"tinacoSegs":28,"bollardSegs":10,"parapetDentils":22,"extraPlanters":2,"agaveBlades":13,"balconyPlanters":true};

function hashSeed(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function warmHex(hex, fb = "#C98B55") {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return fb;
  let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const lum = Math.round(0.35 * r + 0.45 * g + 0.2 * b);
    r = Math.min(255, Math.max(lum + 18, 96)); g = Math.min(255, Math.round(lum * 0.88 + 10)); b = Math.min(88, Math.round(lum * 0.55));
  }
  const hx = (v) => v.toString(16).padStart(2, "0").toUpperCase();
  return "#" + hx(r) + hx(g) + hx(b);
}
const mixC = (a, b, t) => { const k = clamp(t, 0, 1); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k]; };

function addCylX(mb, x0, x1, cy, cz, r, segs, rgba) {
  const n = Math.max(6, Math.round(segs)), rad = Math.max(0.01, r);
  const a0 = Math.min(x0, x1), a1 = Math.max(x0, x1);
  if (a1 - a0 < 0.008) return;
  const s0 = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n, ny = Math.cos(a), nz = Math.sin(a), y = cy + rad * ny, z = cz + rad * nz;
    mb.addVertex(a0, y, z, 0, ny, nz, 0, (i / n) * rad * 3.14, shadeColor(rgba, ny < -0.25 ? 0.72 : ny > 0.5 ? 1.04 : 0.94));
  }
  const s1 = mb.vertexCount;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n, ny = Math.cos(a), nz = Math.sin(a), y = cy + rad * ny, z = cz + rad * nz;
    mb.addVertex(a1, y, z, 0, ny, nz, (a1 - a0) * 0.5, (i / n) * rad * 3.14, shadeColor(rgba, ny < -0.25 ? 0.72 : ny > 0.5 ? 1.04 : 0.94));
  }
  for (let i = 0; i < n; i++) mb.addQuad(s0 + i, s0 + i + 1, s1 + i + 1, s1 + i);
  const cL = mb.addVertex(a0, cy, cz, -1, 0, 0, 0, 0, shadeColor(rgba, 0.88)), rL = mb.vertexCount;
  for (let i = 0; i <= n; i++) { const a = (Math.PI * 2 * i) / n; mb.addVertex(a0, cy + rad * Math.cos(a), cz + rad * Math.sin(a), -1, 0, 0, Math.cos(a) * rad, Math.sin(a) * rad, shadeColor(rgba, 0.88)); }
  for (let i = 0; i < n; i++) mb.addTriangle(cL, rL + i + 1, rL + i);
  const cR = mb.addVertex(a1, cy, cz, 1, 0, 0, 0, 0, shadeColor(rgba, 0.95)), rR = mb.vertexCount;
  for (let i = 0; i <= n; i++) { const a = (Math.PI * 2 * i) / n; mb.addVertex(a1, cy + rad * Math.cos(a), cz + rad * Math.sin(a), 1, 0, 0, Math.cos(a) * rad, Math.sin(a) * rad, shadeColor(rgba, 0.95)); }
  for (let i = 0; i < n; i++) mb.addTriangle(cR, rR + i, rR + i + 1);
}

function addBevelSlab(mb, cx, y0, cz, sx, sy, sz, bev, rgba, opts = {}) {
  const b = clamp(bev, 0.01, Math.min(sx * 0.2, sz * 0.2, sy * 0.45));
  const hx = sx * 0.5, hz = sz * 0.5, y1 = y0 + sy - b, y2 = y0 + sy, ix = hx - b, iz = hz - b;
  if (y1 - y0 >= 0.008) mb.addBox(cx, (y0 + y1) * 0.5, cz, sx, y1 - y0, sz, rgba, { ...opts, skipBottom: Boolean(opts.skipBottom) });
  const bf = [[cx - hx, y1, cz + hz], [cx + hx, y1, cz + hz], [cx + hx, y1, cz - hz], [cx - hx, y1, cz - hz]];
  const tf = [[cx - ix, y2, cz + iz], [cx + ix, y2, cz + iz], [cx + ix, y2, cz - iz], [cx - ix, y2, cz - iz]];
  for (let k = 0; k < 4; k++) { const nk = (k + 1) % 4; mb.addFlatQuad(bf[k], bf[nk], tf[nk], tf[k], shadeColor(rgba, 1.03), opts); }
  mb.addFlatQuad(tf[0], tf[1], tf[2], tf[3], shadeColor(rgba, 1.05), opts);
}

function addAgave(mb, cx, y0, cz, sc, blades, rgba, phase = 0) {
  const n = Math.max(5, Math.round(blades));
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + phase, tier = i % 2 === 0 ? 1.0 : 0.74;
    const len = 0.29 * sc * tier, elev = (i % 2 === 0 ? 0.30 : 0.50) * sc;
    const ca = Math.cos(a), sa = Math.sin(a), px = -sa * 0.052 * sc, pz = ca * 0.052 * sc;
    const tip = [cx + ca * len, y0 + elev, cz + sa * len], bL = [cx + px, y0 + 0.03, cz + pz], bR = [cx - px, y0 + 0.03, cz - pz];
    const bT = [cx, y0 + 0.09 * sc, cz], bB = [cx, y0 + 0.005, cz], cb = shadeColor(rgba, 0.88 + (i % 3) * 0.08);
    mb.addFlatQuad(bL, bT, tip, tip, shadeColor(cb, 1.06));
    mb.addFlatQuad(bT, bR, tip, tip, shadeColor(cb, 0.96));
    mb.addFlatQuad(bR, bB, tip, tip, shadeColor(cb, 0.82));
    mb.addFlatQuad(bB, bL, tip, tip, shadeColor(cb, 0.85));
  }
}

export function build() {
  const rng = makeRng(hashSeed(SHARD.id + "|" + SHARD.title + "|" + SHARD.paletteHexes.join(",")));
  const W = SHARD.dimensionsM.widthX, H = SHARD.dimensionsM.heightY, D = SHARD.dimensionsM.depthZ;
  const arch = SHARD.archetype, stories = SHARD.stories;
  const pal = SHARD.paletteHexes.map((h) => hexToLinear(warmHex(h)));
  const stuccoBase = mixC(pal[0], pal[4], rng() * 0.35), stuccoAlt = shadeColor(stuccoBase, 0.90 + rng() * 0.07);
  const warmAccent = pal[1], herreriaCol = shadeColor(pal[2], 0.72 + rng() * 0.14), terracottaCol = pal[3], canteraLight = pal[4];
  const pick = (arr) => hexToLinear(warmHex(arr[Math.floor(rng() * arr.length)]));
  const concreteCol = pick(["#B9AD9C", "#ADA08F", "#C2B5A3"]);
  const recintoDark = pick(["#4A423A", "#52483F", "#3F3831"]);
  const woodCol = pick(["#6E4528", "#7B4E2D", "#5B381F"]);
  const copperCol = pick(["#B57D47", "#A46B38", "#C48D52"]);
  const glassDark = pick(["#2C231B", "#362B21", "#261E17"]);
  const glassAmber = pick(["#D89A4B", "#E0A858", "#C9893C"]);
  const azoteaRed = pick(["#96472B", "#8B4228", "#A15132"]);
  const tinacoCol = pick(["#CBBFA9", "#423A33", "#8A593C"]);
  const foliageCol = pick(["#3D663E", "#4A7042", "#2F5838"]);
  const tactileCol = hexToLinear(warmHex("#C88438"));

  const sidewalkD = clamp(D * 0.145, 1.85, 2.48);
  const zCurb = D * 0.5, zFront = zCurb - sidewalkD, zBack = -D * 0.5 + 0.14;
  const bDepth = zFront - zBack, bCenterZ = (zFront + zBack) * 0.5;
  const bWidth = W - 0.30, halfBW = bWidth * 0.5, halfW = W * 0.5;
  const curbH = 0.18, parapetH = stories <= 2 ? 0.86 : stories <= 4 ? 1.04 : 1.16, roofDeckY = H - parapetH;
  const groundFloorH = stories <= 2 ? clamp(3.55 + rng() * 0.12, 3.52, 3.68) : stories === 3 ? clamp(3.62 + rng() * 0.22, 3.60, 3.85) : clamp(3.78 + rng() * 0.28, 3.74, 4.10);
  const gfTop = curbH + groundFloorH, upperFloors = Math.max(1, stories - 1), floorH = (roofDeckY - gfTop) / upperFloors;

  const entryW = clamp(W * 0.285, 2.54, Math.min(3.48, bWidth - 2.6)), entryHalfW = entryW * 0.5;
  const entryH = clamp(Math.min(groundFloorH - 0.20, 3.62), 3.26, 3.62);
  const lobbyDepth = clamp(bDepth * 0.35, 2.85, 4.35);
  const bayCount = Math.max(2, Math.min(5, Math.round(bWidth / (arch === "vallarta_moderno" ? 3.5 : 3.25))));
  const bayWidth = (bWidth - 0.6) / bayCount;
  const balcStyle = Math.floor(rng() * 4), entryStyle = Math.floor(rng() * 3), parapetStyle = Math.floor(rng() * 3), flipRoof = rng() > 0.5;
  const awningProj = clamp(sidewalkD * 0.48, 0.72, 1.12), balcProj = clamp(sidewalkD * 0.30, 0.48, 0.64), plinthH = clamp(0.82 + rng() * 0.42, 0.80, 1.28);

  const scene = new GltfSceneBuilder("GDL_" + SHARD.id);
  const mStucco = scene.addMaterial("Stucco_Main", { roughnessFactor: 0.90, metallicFactor: 0.00 });
  const mCantera = scene.addMaterial("Cantera_Trim", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mConcrete = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.00 });
  const mTerracotta = scene.addMaterial("Terracotta_Azotea", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mHerreria = scene.addMaterial("Herreria_Dark", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mGlassDark = scene.addMaterial("Bronze_Glass", { roughnessFactor: 0.16, metallicFactor: 0.46 });
  const mGlassLit = scene.addMaterial("Amber_Lit_Glass", { roughnessFactor: 0.22, metallicFactor: 0.12, emissiveFactor: [0.36, 0.21, 0.07] });
  const mWood = scene.addMaterial("Warm_Wood", { roughnessFactor: 0.70, metallicFactor: 0.04 });
  const mCopper = scene.addMaterial("Brushed_Copper", { roughnessFactor: 0.34, metallicFactor: 0.84 });
  const mFoliage = scene.addMaterial("Foliage_Warm", { roughnessFactor: 0.82, metallicFactor: 0.00 });

  const gBanqueta = scene.createMeshGroup("banqueta_018m_curb");
  const gMass = scene.createMeshGroup("primary_building_mass");
  const gWindows = scene.createMeshGroup("street_facade_windows");
  const gEntrance = scene.createMeshGroup("entrance_main");
  const gAzotea = scene.createMeshGroup("azotea_roof_parapet");

  const bConc = gBanqueta.addPrimitive(mConcrete, "b_conc"), bTrim = gBanqueta.addPrimitive(mCantera, "b_trim"), bIron = gBanqueta.addPrimitive(mHerreria, "b_iron");
  const bTerra = gBanqueta.addPrimitive(mTerracotta, "b_terra"), bCopper = gBanqueta.addPrimitive(mCopper, "b_copper"), bLeaf = gBanqueta.addPrimitive(mFoliage, "b_leaf");
  const pStucco = gMass.addPrimitive(mStucco, "p_stucco"), pCantera = gMass.addPrimitive(mCantera, "p_cantera"), pConc = gMass.addPrimitive(mConcrete, "p_plinth");
  const pTerra = gMass.addPrimitive(mTerracotta, "p_terra"), pIron = gMass.addPrimitive(mHerreria, "p_iron"), pWood = gMass.addPrimitive(mWood, "p_wood");
  const wCantera = gWindows.addPrimitive(mCantera, "w_cantera"), wIron = gWindows.addPrimitive(mHerreria, "w_iron"), wGlassD = gWindows.addPrimitive(mGlassDark, "w_gdark");
  const wGlassL = gWindows.addPrimitive(mGlassLit, "w_glit"), wWood = gWindows.addPrimitive(mWood, "w_wood"), wTerra = gWindows.addPrimitive(mTerracotta, "w_terra"), wLeaf = gWindows.addPrimitive(mFoliage, "w_leaf");
  const eCantera = gEntrance.addPrimitive(mCantera, "e_cantera"), eConc = gEntrance.addPrimitive(mConcrete, "e_floor"), eStucco = gEntrance.addPrimitive(mStucco, "e_stucco");
  const eWood = gEntrance.addPrimitive(mWood, "e_wood"), eIron = gEntrance.addPrimitive(mHerreria, "e_iron"), eCopper = gEntrance.addPrimitive(mCopper, "e_copper");
  const eGlassD = gEntrance.addPrimitive(mGlassDark, "e_gdark"), eGlassL = gEntrance.addPrimitive(mGlassLit, "e_glit");
  const rTerra = gAzotea.addPrimitive(mTerracotta, "r_memb"), rStucco = gAzotea.addPrimitive(mStucco, "r_parap"), rCantera = gAzotea.addPrimitive(mCantera, "r_cope");
  const rIron = gAzotea.addPrimitive(mHerreria, "r_iron"), rCopper = gAzotea.addPrimitive(mCopper, "r_copper"), rConc = gAzotea.addPrimitive(mConcrete, "r_tank");
  const rGlass = gAzotea.addPrimitive(mGlassDark, "r_sol"), rLit = gAzotea.addPrimitive(mGlassLit, "r_sky");

  // 1. banqueta_018m_curb
  const curbLipD = 0.22, paverAreaD = sidewalkD - curbLipD, cellW = W / D_CFG.paverCols, cellD = paverAreaD / 2;
  bConc.addBox(0, curbH * 0.45, zFront + sidewalkD * 0.5, W, curbH * 0.90, sidewalkD - 0.04, shadeColor(concreteCol, 0.88));
  for (let r = 0; r < 2; r++) for (let c = 0; c < D_CFG.paverCols; c++) {
    const px = -halfW + (c + 0.5) * cellW, pz = zFront + (r + 0.5) * cellD;
    bConc.addBox(px, curbH - 0.015, pz, cellW - 0.025, 0.03, cellD - 0.025, shadeColor(concreteCol, 0.94 + ((c * 7 + r * 13) % 5) * 0.025), { skipBottom: true, uvScale: 0.75 });
  }
  const cW = W / D_CFG.curbSegs;
  for (let i = 0; i < D_CFG.curbSegs; i++) {
    const cx = -halfW + (i + 0.5) * cW, ws = cW - 0.022, xL = cx - ws * 0.5, xR = cx + ws * 0.5;
    const zIn = zCurb - curbLipD, zBev = zCurb - 0.045, sT = shadeColor(concreteCol, 0.85 + (i % 3) * 0.05);
    bConc.addFlatQuad([xL, 0, zCurb], [xR, 0, zCurb], [xR, 0.135, zCurb], [xL, 0.135, zCurb], shadeColor(sT, 0.86));
    bConc.addFlatQuad([xL, 0.135, zCurb], [xR, 0.135, zCurb], [xR, curbH, zBev], [xL, curbH, zBev], shadeColor(sT, 1.04));
    bConc.addFlatQuad([xL, curbH, zBev], [xR, curbH, zBev], [xR, curbH, zIn], [xL, curbH, zIn], shadeColor(sT, 1.02));
    bConc.addFlatQuad([xR, 0, zCurb], [xR, 0, zIn], [xR, curbH, zIn], [xR, 0.135, zCurb], shadeColor(sT, 0.90));
    bConc.addFlatQuad([xL, 0, zIn], [xL, 0, zCurb], [xL, 0.135, zCurb], [xL, curbH, zIn], shadeColor(sT, 0.90));
  }
  bTrim.addBox(-halfW + 0.07, curbH * 0.5, zFront + sidewalkD * 0.5, 0.14, curbH, sidewalkD, shadeColor(canteraLight, 0.92));
  bTrim.addBox(halfW - 0.07, curbH * 0.5, zFront + sidewalkD * 0.5, 0.14, curbH, sidewalkD, shadeColor(canteraLight, 0.92));
  const tStep = (W - 0.6) / D_CFG.tactileSegs, tacZ = zCurb - curbLipD - 0.24;
  for (let i = 0; i < D_CFG.tactileSegs; i++) {
    const tx = -halfW + 0.3 + (i + 0.5) * tStep;
    bTerra.addBox(tx, curbH + 0.008, tacZ, tStep - 0.03, 0.016, 0.28, shadeColor(tactileCol, 0.95 + (i % 2) * 0.06), { skipBottom: true });
    bTerra.addBox(tx, curbH + 0.020, tacZ - 0.055, tStep * 0.72, 0.012, 0.032, shadeColor(tactileCol, 1.06), { skipBottom: true });
    bTerra.addBox(tx, curbH + 0.020, tacZ + 0.055, tStep * 0.72, 0.012, 0.032, shadeColor(tactileCol, 1.06), { skipBottom: true });
  }
  bTrim.addBox(0, curbH + 0.006, zFront + sidewalkD * 0.42, entryW + 0.36, 0.012, sidewalkD * 0.76, shadeColor(recintoDark, 1.15), { skipBottom: true });
  for (const s of [-1, 1]) {
    const gx = s * clamp(halfW - 1.35, entryHalfW + 1.1, halfW - 0.75);
    bIron.addBox(gx, curbH - 0.004, zCurb - 0.14, 0.58, 0.018, 0.24, herreriaCol, { skipBottom: true });
    for (let k = -1; k <= 1; k++) bCopper.addBox(gx + k * 0.14, curbH + 0.006, zCurb - 0.14, 0.028, 0.010, 0.20, shadeColor(herreriaCol, 1.3), { skipBottom: true });
    const bx = s * clamp(entryHalfW + 0.92, entryHalfW + 0.55, halfW - 0.42), bz = zCurb - 0.38;
    bIron.addCylinder(bx, curbH, bz, 0.105, 0.088, 0.09, D_CFG.bollardSegs, shadeColor(herreriaCol, 0.85), { capBottom: false });
    bIron.addCylinder(bx, curbH + 0.09, bz, 0.072, 0.068, 0.64, D_CFG.bollardSegs, herreriaCol, { capBottom: false });
    bCopper.addRing(bx, curbH + 0.63, bz, 0.062, 0.078, 0.042, D_CFG.bollardSegs, copperCol);
    bIron.addSphere(bx, curbH + 0.73, bz, 0.068, 0.056, 0.068, 5, D_CFG.bollardSegs, shadeColor(herreriaCol, 1.1));
  }
  if (D_CFG.extraPlanters > 0) {
    const pts = W >= 11.8 ? [-halfW + 0.72, halfW - 0.72] : [flipRoof ? halfW - 0.66 : -halfW + 0.66];
    for (let i = 0; i < Math.min(pts.length, D_CFG.extraPlanters); i++) {
      const px = pts[i], pz = zFront + 0.58;
      if (Math.abs(px) < entryHalfW + 0.65) continue;
      addBevelSlab(bTerra, px, curbH, pz, 0.66, 0.46, 0.66, 0.04, shadeColor(terracottaCol, 0.92), { skipBottom: true });
      bTerra.addBox(px, curbH + 0.47, pz, 0.74, 0.06, 0.74, shadeColor(terracottaCol, 1.06));
      bConc.addBox(px, curbH + 0.44, pz, 0.56, 0.04, 0.56, recintoDark, { skipBottom: true });
      addAgave(bLeaf, px, curbH + 0.45, pz, 1.05, D_CFG.agaveBlades, foliageCol, i * 0.7);
    }
  }

  // 2. primary_building_mass (hollow open ground-floor lobby cutout)
  pConc.addBox(0, curbH * 0.5, bCenterZ, bWidth, curbH, bDepth, recintoDark);
  const cutHalfW = entryHalfW + 0.08, wingW = halfBW - cutHalfW, rearDepthBehindLobby = bDepth - lobbyDepth - 0.10;
  if (wingW > 0.08) {
    for (const s of [-1, 1]) {
      const wx = s * (cutHalfW + wingW * 0.5);
      pStucco.addBox(wx, curbH + groundFloorH * 0.5, bCenterZ, wingW, groundFloorH, bDepth, stuccoAlt, { skipBottom: true });
      pConc.addBox(wx, curbH + plinthH * 0.5, zFront + 0.03, wingW + 0.06, plinthH, 0.08, shadeColor(recintoDark, 1.12));
    }
  }
  if (rearDepthBehindLobby > 0.15) pStucco.addBox(0, curbH + groundFloorH * 0.5, zBack + rearDepthBehindLobby * 0.5, cutHalfW * 2 + 0.04, groundFloorH, rearDepthBehindLobby, stuccoAlt, { skipBottom: true });
  const spY0 = curbH + entryH + 0.08, spH = gfTop - spY0;
  if (spH > 0.03) pStucco.addBox(0, spY0 + spH * 0.5, zFront - lobbyDepth * 0.5, cutHalfW * 2 + 0.04, spH, lobbyDepth + 0.12, stuccoAlt);
  pConc.addBox(-halfBW - 0.025, curbH + plinthH * 0.5, bCenterZ, 0.07, plinthH, bDepth + 0.06, shadeColor(recintoDark, 1.06));
  pConc.addBox(halfBW + 0.025, curbH + plinthH * 0.5, bCenterZ, 0.07, plinthH, bDepth + 0.06, shadeColor(recintoDark, 1.06));
  pConc.addBox(0, curbH + plinthH * 0.5, zBack - 0.025, bWidth + 0.06, plinthH, 0.07, shadeColor(recintoDark, 1.02));

  const upperH = roofDeckY - gfTop, frontSetback = arch === "vallarta_moderno" ? -0.10 : 0.0;
  const upperCenterZ = bCenterZ - frontSetback * 0.5, upperDepth = bDepth + frontSetback;
  pStucco.addBox(0, gfTop + upperH * 0.5, upperCenterZ, bWidth, upperH, upperDepth, stuccoBase);
  for (let f = 0; f < upperFloors; f++) {
    const fy0 = gfTop + f * floorH;
    pStucco.addBox(0, fy0 + floorH * 0.5, upperCenterZ + upperDepth * 0.5 + 0.015, bWidth - 0.04, floorH - 0.16, 0.04, f % 2 === 0 ? stuccoBase : shadeColor(stuccoBase, 0.94));
    pCantera.addCorniceProfile(0, fy0 - 0.04, upperCenterZ, bWidth, f === 0 ? 0.16 : 0.11, null, shadeColor(canteraLight, f === 0 ? 1.02 : 0.96), { height: f === 0 ? 0.24 : 0.16, wrapRect: [bWidth, upperDepth] });
  }
  pCantera.addCorniceProfile(0, roofDeckY - 0.22, upperCenterZ, bWidth, 0.18, null, canteraLight, { height: 0.26, wrapRect: [bWidth, upperDepth] });
  const pilW = arch === "lazaro_cardenas" ? 0.36 : 0.26, pilD = arch === "tapatia_modernista" ? 0.20 : 0.16;
  for (let i = 0; i <= bayCount; i++) {
    const px = -halfBW + 0.3 + i * bayWidth, touches = Math.abs(px) < entryHalfW + 0.34, pStart = touches ? gfTop : curbH + plinthH, pH = roofDeckY - pStart;
    if (pH > 0.4) {
      pCantera.addBox(px, pStart + pH * 0.5, zFront + pilD * 0.42, pilW, pH, pilD, i === 0 || i === bayCount ? canteraLight : mixC(canteraLight, warmAccent, arch === "galerias_contemporaneo" ? 0.38 : 0.20), { skipBottom: true });
      if (!touches) pConc.addBox(px, curbH + plinthH * 0.5, zFront + pilD * 0.45, pilW + 0.06, plinthH, pilD + 0.04, shadeColor(recintoDark, 1.15));
      pCantera.addBox(px, roofDeckY - 0.34, zFront + pilD * 0.52, pilW + 0.10, 0.22, pilD + 0.08, shadeColor(canteraLight, 1.05));
    }
  }
  if (arch === "galerias_contemporaneo" || arch === "zapopan_arbolada") pWood.addBox((flipRoof ? 1 : -1) * (halfBW - 0.65), gfTop + upperH * 0.5, zFront + 0.075, 0.52, upperH - 0.28, 0.07, woodCol);
  else if (arch === "vallarta_moderno") pTerra.addBox(0, gfTop - 0.08, zFront + 0.20, bWidth + 0.06, 0.28, 0.36, shadeColor(terracottaCol, 0.94));
  for (const s of [-1, 1]) {
    for (let j = 0; j <= 2; j++) pCantera.addBox(s * (halfBW + 0.05), curbH + plinthH + (roofDeckY - curbH - plinthH) * 0.5, zBack + 0.65 + j * ((bDepth - 1.3) * 0.5), 0.12, roofDeckY - curbH - plinthH, 0.28, shadeColor(canteraLight, 0.92));
    const dx = s * (halfBW + 0.085), dz = zBack + 0.34;
    pIron.addCylinder(dx, curbH + 0.24, dz, 0.055, 0.055, roofDeckY - curbH - 0.24, 6, herreriaCol);
    for (let y = curbH + 1.8; y < roofDeckY - 0.6; y += 3.6) pIron.addBox(dx - s * 0.04, y, dz, 0.12, 0.06, 0.14, shadeColor(herreriaCol, 1.15));
  }
  const rCols = Math.max(2, Math.min(3, Math.round(bWidth / 5.0)));
  for (let i = 0; i <= rCols; i++) pCantera.addBox(-halfBW + 0.4 + i * ((bWidth - 0.8) / rCols), curbH + plinthH + (roofDeckY - curbH - plinthH) * 0.5, zBack - 0.05, 0.28, roofDeckY - curbH - plinthH, 0.12, shadeColor(canteraLight, 0.88));

  // 3. street_facade_windows
  function buildWin(cx, cy, cz, w, h, rotY, o = {}) {
    const sy = Math.sin(rotY), cyr = Math.cos(rotY);
    const xf = (lx, ly, lz) => [cx + lx * cyr + lz * sy, cy + ly, cz - lx * sy + lz * cyr];
    const addB = (mb, lx, ly, lz, sx, syz, sz, col) => { const p = xf(lx, ly, lz); mb.addBox(p[0], p[1], p[2], sx, syz, sz, col, { yaw: rotY }); };
    const fT = o.storefront ? 0.11 : 0.095, fD = o.side ? 0.11 : o.storefront ? 0.16 : 0.18;
    addB(wCantera, -w * 0.5 - fT * 0.5, 0, fD * 0.45, fT, h + fT * 2, fD, canteraLight);
    addB(wCantera, w * 0.5 + fT * 0.5, 0, fD * 0.45, fT, h + fT * 2, fD, canteraLight);
    addB(wCantera, 0, h * 0.5 + fT * 0.65, fD * 0.52, w + fT * 2.6, fT * 1.35, fD + 0.05, shadeColor(canteraLight, 1.05));
    addB(wCantera, 0, -h * 0.5 - fT * 0.55, fD * 0.60, w + fT * 2.4, fT * 1.1, fD + 0.09, shadeColor(canteraLight, 0.90));
    addB(o.lit ? wGlassL : wGlassD, 0, 0, 0.032, w, h, 0.025, o.lit ? shadeColor(glassAmber, 0.92) : glassDark);
    const mT = 0.045;
    if (o.side && D_CFG.simpleSide) {
      addB(wIron, 0, 0, 0.068, mT * 0.9, h, 0.038, herreriaCol);
      return;
    }
    if (!D_CFG.simpleMullion || o.storefront) {
      addB(wWood, 0, h * 0.34, 0.048, w - 0.08, h * 0.15, 0.015, shadeColor(woodCol, o.lit ? 0.72 : 0.58));
      addB(wIron, 0, h * 0.5 - mT * 0.5, 0.072, w, mT, 0.052, herreriaCol);
      addB(wIron, 0, -h * 0.5 + mT * 0.5, 0.072, w, mT, 0.052, herreriaCol);
      addB(wIron, -w * 0.5 + mT * 0.5, 0, 0.072, mT, h, 0.052, herreriaCol);
      addB(wIron, w * 0.5 - mT * 0.5, 0, 0.072, mT, h, 0.052, herreriaCol);
    }
    addB(wIron, 0, 0, 0.076, mT * 0.9, h - mT, 0.042, herreriaCol);
    if (h >= 1.5) addB(wIron, 0, h * 0.18, 0.076, w - mT, mT * 0.85, 0.040, herreriaCol);
    if (o.storefront) {
      addB(wTerra, 0, h * 0.5 + 0.18, 0.32, w + 0.24, 0.12, 0.58, shadeColor(terracottaCol, 0.92));
      addB(wIron, 0, h * 0.5 + 0.10, 0.56, w + 0.28, 0.05, 0.05, herreriaCol);
    }
    if (o.balcony) {
      const bW = w + 0.56, bP = balcProj, yS = -h * 0.5 - 0.10, rH = 0.94;
      addB(wCantera, 0, yS, bP * 0.5, bW, 0.14, bP, shadeColor(canteraLight, 0.95));
      addB(wTerra, 0, yS + 0.08, bP * 0.5, bW - 0.10, 0.03, bP - 0.08, shadeColor(terracottaCol, 0.84));
      addB(wCantera, -bW * 0.36, yS - 0.14, bP * 0.34, 0.14, 0.18, bP * 0.62, shadeColor(canteraLight, 0.88));
      addB(wCantera, bW * 0.36, yS - 0.14, bP * 0.34, 0.14, 0.18, bP * 0.62, shadeColor(canteraLight, 0.88));
      addB(wIron, 0, yS + rH, bP - 0.04, bW - 0.04, 0.045, 0.048, herreriaCol);
      addB(wIron, 0, yS + 0.16, bP - 0.04, bW - 0.04, 0.032, 0.036, herreriaCol);
      for (const sx of [-1, 1]) {
        const px = sx * (bW * 0.5 - 0.04);
        addB(wIron, px, yS + rH * 0.5, bP - 0.04, 0.055, rH, 0.055, herreriaCol);
        addB(wIron, px, yS + rH, bP * 0.5, 0.045, 0.045, bP, herreriaCol);
      }
      if (D_CFG.picketCount >= 4) {
        for (let k = 0; k < D_CFG.picketCount; k++) addB(wIron, -bW * 0.44 + ((k + 0.5) / D_CFG.picketCount) * bW * 0.88, yS + rH * 0.5 + 0.04, bP - 0.04, 0.024, rH - 0.18, 0.024, shadeColor(herreriaCol, 1.08));
      } else {
        for (let k = 1; k <= D_CFG.picketCount; k++) addB(wIron, 0, yS + 0.16 + (k / (D_CFG.picketCount + 1)) * (rH - 0.16), bP - 0.04, bW - 0.08, 0.028, 0.028, shadeColor(herreriaCol, 1.08));
      }
      if (o.louvers && D_CFG.louverCount > 0) for (let l = 0; l < D_CFG.louverCount; l++) addB(wWood, bW * 0.5 - 0.04, 0.10, 0.10 + (l / Math.max(1, D_CFG.louverCount - 1)) * (bP - 0.22), 0.04, h * 0.96, 0.06, shadeColor(woodCol, 0.95));
      if (o.planter && D_CFG.balconyPlanters) {
        addB(wTerra, -bW * 0.28, yS + 0.17, bP - 0.18, 0.42, 0.18, 0.18, shadeColor(terracottaCol, 0.96));
        const pf = xf(-bW * 0.28, yS + 0.30, bP - 0.18);
        wLeaf.addSphere(pf[0], pf[1], pf[2], 0.16, 0.11, 0.10, 4, 6, foliageCol);
      }
    }
  }

  const isComm = arch === "vallarta_moderno" || arch === "lazaro_cardenas";
  for (const s of [-1, 1]) {
    const availW = halfBW - entryHalfW - 0.52;
    if (availW >= 1.15) {
      const cnt = availW >= 4.4 ? 2 : 1, step = availW / cnt;
      for (let k = 0; k < cnt; k++) {
        const ww = Math.min(isComm ? 2.15 : 1.55, step - 0.42), wh = isComm ? clamp(groundFloorH - 1.25, 2.0, 2.55) : 1.65;
        buildWin(s * (entryHalfW + 0.32 + (k + 0.5) * step), curbH + (isComm ? 0.55 + wh * 0.5 : 1.10 + wh * 0.5), zFront + 0.01, ww, wh, 0, { lit: rng() < 0.34, storefront: isComm });
      }
    }
  }
  const upperFrontZ = zFront - frontSetback + 0.036;
  let balcUsed = 0;
  for (let f = 0; f < upperFloors; f++) {
    const fy = gfTop + f * floorH + floorH * 0.52, wh = clamp(floorH * 0.62, 1.48, 2.15), ww = clamp(bayWidth * 0.56, 1.25, 2.35);
    for (let b = 0; b < bayCount; b++) {
      let hasBalc = balcStyle === 0 ? true : balcStyle === 1 ? (b + f) % 2 === 0 : balcStyle === 2 ? b === 0 || b === bayCount - 1 || f === 0 : f < upperFloors - 1 && (bayCount <= 2 || b !== Math.floor(bayCount * 0.5));
      if (hasBalc && balcUsed >= D_CFG.balconyCap) hasBalc = false;
      if (hasBalc) balcUsed++;
      buildWin(-halfBW + 0.3 + (b + 0.5) * bayWidth, fy, upperFrontZ, ww, wh, 0, {
        lit: rng() < 0.30, balcony: hasBalc,
        louvers: (arch === "galerias_contemporaneo" || arch === "zapopan_arbolada") && (b + f) % 2 === 0,
        planter: hasBalc && (b + f) % 3 === 0,
      });
    }
  }
  for (const s of [-1, 1]) {
    const ry = s > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    for (let f = 0; f < upperFloors; f += D_CFG.sideWinStep) for (let c = 0; c < D_CFG.sideWinCols; c++) {
      buildWin(s * (halfBW + 0.005), gfTop + f * floorH + floorH * 0.54, zBack + 1.4 + (c + 0.5) * ((bDepth - 2.8) / D_CFG.sideWinCols), 1.15, clamp(floorH * 0.48, 1.15, 1.55), ry, { lit: rng() < 0.22, side: true });
    }
  }
  for (let f = 0; f < upperFloors; f += D_CFG.rearWinStep) for (let c = 0; c < D_CFG.rearWinCols; c++) {
    buildWin(-halfBW + 1.1 + (c + 0.5) * ((bWidth - 2.2) / D_CFG.rearWinCols), gfTop + f * floorH + floorH * 0.54, zBack - 0.005, 1.28, clamp(floorH * 0.50, 1.20, 1.62), Math.PI, { lit: rng() < 0.20, side: true });
  }

  // 4. entrance_main (open walkable lobby alcove facing +Z)
  const eFloorY = curbH, eCeilY = eFloorY + entryH, eBackZ = zFront - lobbyDepth;
  addBevelSlab(eConc, 0, eFloorY, zFront - 0.06, entryW + 0.24, 0.028, 0.46, 0.012, recintoDark, { skipBottom: true });
  const tW = entryW / 4, tD = (lobbyDepth - 0.16) / 4;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) eConc.addBox(-entryHalfW + (c + 0.5) * tW, eFloorY + 0.012, eBackZ + 0.08 + (r + 0.5) * tD, tW - 0.012, 0.024, tD - 0.012, (r + c) % 2 === 0 ? shadeColor(canteraLight, 0.96) : shadeColor(terracottaCol, 0.78), { skipBottom: true });
  eStucco.addBox(-entryHalfW - 0.04, eFloorY + entryH * 0.5, zFront - lobbyDepth * 0.5, 0.08, entryH, lobbyDepth, shadeColor(stuccoBase, 0.90));
  eStucco.addBox(entryHalfW + 0.04, eFloorY + entryH * 0.5, zFront - lobbyDepth * 0.5, 0.08, entryH, lobbyDepth, shadeColor(stuccoBase, 0.90));
  eStucco.addBox(0, eCeilY + 0.04, zFront - lobbyDepth * 0.5, entryW + 0.16, 0.08, lobbyDepth, shadeColor(canteraLight, 0.88));
  eStucco.addBox(0, eFloorY + entryH * 0.5, eBackZ - 0.05, entryW + 0.16, entryH + 0.08, 0.10, shadeColor(stuccoBase, 0.84));
  for (const s of [-1, 1]) {
    eWood.addBox(s * (entryHalfW - 0.015), eFloorY + 0.62, zFront - lobbyDepth * 0.5, 0.03, 1.24, lobbyDepth - 0.24, woodCol);
    eCopper.addBox(s * (entryHalfW - 0.025), eFloorY + 1.25, zFront - lobbyDepth * 0.5, 0.04, 0.04, lobbyDepth - 0.24, copperCol);
    eIron.addBox(s * (entryHalfW - 0.04), eFloorY + 2.25, zFront - lobbyDepth * 0.55, 0.08, 0.22, 0.16, herreriaCol);
    eGlassL.addBox(s * (entryHalfW - 0.07), eFloorY + 2.25, zFront - lobbyDepth * 0.55, 0.04, 0.16, 0.11, glassAmber);
  }
  eCopper.addBox(-entryHalfW + 0.04, eFloorY + 1.56, zFront - lobbyDepth * 0.36, 0.08, 0.52, 0.72, shadeColor(copperCol, 0.88));
  for (let mr = 0; mr < 3; mr++) for (let mc = 0; mc < 3; mc++) eIron.addBox(-entryHalfW + 0.085, eFloorY + 1.38 + mr * 0.16, zFront - lobbyDepth * 0.36 - 0.22 + mc * 0.22, 0.02, 0.11, 0.17, shadeColor(herreriaCol, 1.2));
  const doorW = Math.min(2.10, entryW - 0.36), doorH = Math.min(2.55, entryH - 0.45);
  eIron.addBox(0, eFloorY + doorH * 0.5, eBackZ + 0.14, doorW + 0.22, doorH + 0.14, 0.12, herreriaCol);
  eGlassL.addBox(-doorW * 0.24, eFloorY + doorH * 0.5, eBackZ + 0.19, doorW * 0.44, doorH - 0.12, 0.03, shadeColor(glassAmber, 0.82));
  eGlassL.addBox(doorW * 0.24, eFloorY + doorH * 0.5, eBackZ + 0.19, doorW * 0.44, doorH - 0.12, 0.03, shadeColor(glassAmber, 0.82));
  eCopper.addBox(-0.14, eFloorY + 1.08, eBackZ + 0.23, 0.04, 0.36, 0.05, copperCol);
  eCopper.addBox(0.14, eFloorY + 1.08, eBackZ + 0.23, 0.04, 0.36, 0.05, copperCol);
  const jW = 0.28, jD = 0.38;
  for (const s of [-1, 1]) {
    const jx = s * (entryHalfW + jW * 0.5);
    eCantera.addBox(jx, eFloorY + 0.32, zFront + jD * 0.30, jW + 0.08, 0.64, jD + 0.08, shadeColor(recintoDark, 1.15));
    eCantera.addBox(jx, eFloorY + entryH * 0.5 + 0.16, zFront + jD * 0.28, jW, entryH - 0.32, jD, canteraLight);
    eCantera.addBox(jx, eCeilY - 0.08, zFront + jD * 0.36, jW + 0.12, 0.18, jD + 0.14, shadeColor(canteraLight, 1.06));
  }
  eCantera.addBox(0, eCeilY + 0.16, zFront + jD * 0.32, entryW + jW * 2 + 0.28, 0.32, jD + 0.16, shadeColor(canteraLight, 1.04));
  if (entryStyle === 0) eCantera.addArch(0, eCeilY + 0.02, zFront + 0.16, entryW + 0.44, clamp(gfTop - eCeilY + 0.20, 0.46, 0.68), 0.26, 0.16, 10, canteraLight, { spandrel: false, keystone: true });
  else {
    eGlassD.addBox(0, eCeilY + 0.16, zFront + 0.04, entryW - 0.12, 0.22, 0.04, glassDark);
    for (let k = -3; k <= 3; k++) eIron.addBox(k * (entryW / 8), eCeilY + 0.16, zFront + 0.08, 0.032, 0.24, 0.05, herreriaCol);
  }
  const canY = eCeilY + 0.28, canW = entryW + 1.05;
  eIron.addBox(0, canY, zFront + awningProj * 0.5, canW, 0.11, awningProj, herreriaCol);
  eCopper.addBox(0, canY + 0.01, zFront + awningProj + 0.015, canW + 0.04, 0.13, 0.04, copperCol);
  for (let s = 0; s < 5; s++) eWood.addBox(0, canY - 0.065, zFront + 0.14 + (s / 4) * (awningProj - 0.26), canW - 0.18, 0.035, 0.10, woodCol);
  for (const s of [-1, 1]) {
    eGlassL.addCylinder(s * entryHalfW * 0.46, canY - 0.085, zFront + awningProj * 0.52, 0.075, 0.075, 0.03, 10, glassAmber);
    eIron.addTube([[s * (canW * 0.42), canY + 0.06, zFront + awningProj * 0.78], [s * (canW * 0.42), canY + 0.52, zFront + 0.04]], 0.024, 6, herreriaCol);
    const lx = s * (entryHalfW + jW + 0.16), ly = eFloorY + 2.38, lz = zFront + 0.24;
    eIron.addBox(lx, ly, zFront + 0.08, 0.10, 0.24, 0.16, herreriaCol);
    eGlassL.addSphere(lx, ly + 0.02, lz, 0.085, 0.11, 0.085, 5, 8, glassAmber);
    eCopper.addCylinder(lx, ly + 0.12, lz, 0.11, 0.045, 0.075, 8, copperCol);
  }
  eCopper.addBox(entryHalfW + jW + 0.18, eFloorY + 1.62, zFront + 0.05, 0.34, 0.20, 0.03, copperCol);
  eIron.addBox(entryHalfW + jW + 0.18, eFloorY + 1.62, zFront + 0.07, 0.20, 0.06, 0.02, herreriaCol);

  // 5. azotea_roof_parapet
  rTerra.addBox(0, roofDeckY + 0.05, upperCenterZ, bWidth - 0.18, 0.10, upperDepth - 0.18, azoteaRed);
  const pT = 0.24, pCY = roofDeckY + parapetH * 0.5, pZF = upperCenterZ + upperDepth * 0.5 - pT * 0.5, pZB = upperCenterZ - upperDepth * 0.5 + pT * 0.5;
  rStucco.addBox(0, pCY, pZF, bWidth, parapetH, pT, stuccoBase);
  rStucco.addBox(0, pCY, pZB, bWidth, parapetH, pT, stuccoAlt);
  rStucco.addBox(-halfBW + pT * 0.5, pCY, upperCenterZ, pT, parapetH, upperDepth - pT * 2, stuccoAlt);
  rStucco.addBox(halfBW - pT * 0.5, pCY, upperCenterZ, pT, parapetH, upperDepth - pT * 2, stuccoAlt);
  const copeY = roofDeckY + parapetH;
  rCantera.addBox(0, copeY + 0.05, pZF, bWidth + 0.12, 0.10, pT + 0.12, canteraLight);
  rCantera.addBox(0, copeY + 0.05, pZB, bWidth + 0.12, 0.10, pT + 0.12, canteraLight);
  rCantera.addBox(-halfBW + pT * 0.5, copeY + 0.05, upperCenterZ, pT + 0.12, 0.10, upperDepth - pT * 2 + 0.12, canteraLight);
  rCantera.addBox(halfBW - pT * 0.5, copeY + 0.05, upperCenterZ, pT + 0.12, 0.10, upperDepth - pT * 2 + 0.12, canteraLight);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rCantera.addBox(sx * (halfBW - 0.16), copeY + 0.14, upperCenterZ + sz * (upperDepth * 0.5 - 0.16), 0.42, 0.22, 0.42, shadeColor(canteraLight, 1.05));
  for (let i = 0; i < D_CFG.parapetDentils; i++) rTerra.addBox(-halfBW + 0.65 + (i + 0.5) * ((bWidth - 1.3) / D_CFG.parapetDentils), roofDeckY + parapetH * 0.55, pZF + pT * 0.5 + 0.03, 0.14, parapetH * 0.42, 0.06, shadeColor(terracottaCol, 0.94));
  if (parapetStyle === 1) rCantera.addBox(0, copeY + 0.16, pZF, clamp(bWidth * 0.34, 2.4, 5.2), 0.18, pT + 0.14, canteraLight);
  for (const s of [-1, 1]) {
    rCopper.addBox(s * (halfBW + 0.05), roofDeckY + 0.22, upperCenterZ - upperDepth * 0.22, 0.24, 0.10, 0.14, copperCol);
    rTerra.addBox(s * (halfBW - pT - 0.08), roofDeckY + 0.14, upperCenterZ, 0.12, 0.12, upperDepth - pT * 2 - 0.1, shadeColor(azoteaRed, 0.85));
  }
  const tinSide = flipRoof ? -1 : 1, tinX = tinSide * clamp(halfBW * 0.48, 1.8, halfBW - 1.45), tinZ = upperCenterZ - upperDepth * 0.22;
  const standH = stories <= 2 ? 0.30 : 0.62, tankH = stories <= 2 ? 1.18 : 1.38, tankR = stories <= 2 ? 0.58 : 0.66;
  rConc.addBox(tinX, roofDeckY + 0.10 + standH * 0.5, tinZ, tankR * 2.15, standH, tankR * 2.15, shadeColor(concreteCol, 0.88));
  for (const lx of [-1, 1]) for (const lz of [-1, 1]) rIron.addBox(tinX + lx * tankR * 0.96, roofDeckY + 0.10 + standH * 0.5, tinZ + lz * tankR * 0.96, 0.08, standH + 0.06, 0.08, herreriaCol);
  const tBaseY = roofDeckY + 0.10 + standH;
  rConc.addLathe(tinX, tBaseY, tinZ, [[tankR * 0.92, 0], [tankR, 0.08], [tankR, tankH * 0.24], [tankR * 0.95, tankH * 0.29], [tankR, tankH * 0.34], [tankR, tankH * 0.54], [tankR * 0.95, tankH * 0.59], [tankR, tankH * 0.64], [tankR, tankH * 0.82], [tankR * 0.84, tankH * 0.93], [tankR * 0.36, tankH], [0.08, tankH]], D_CFG.tinacoSegs, tinacoCol);
  rIron.addCylinder(tinX, tBaseY + tankH - 0.01, tinZ, tankR * 0.38, tankR * 0.34, 0.09, Math.min(12, D_CFG.tinacoSegs), herreriaCol);
  rCopper.addTube([[tinX + tankR * 0.82, tBaseY + 0.18, tinZ], [tinX + tankR + 0.28, tBaseY + 0.18, tinZ], [tinX + tankR + 0.28, roofDeckY + 0.10, tinZ], [tinX + tankR + 0.28, roofDeckY + 0.10, tinZ + 0.95]], 0.032, 6, copperCol);
  rCopper.addTube([[tinX - tankR * 0.78, tBaseY + tankH * 0.78, tinZ], [tinX - tankR - 0.22, tBaseY + tankH * 0.78, tinZ], [tinX - tankR - 0.22, roofDeckY + 0.10, tinZ]], 0.025, 6, shadeColor(copperCol, 0.85));

  const solX = -tinSide * clamp(halfBW * 0.42, 1.4, halfBW - 1.75), solZ = upperCenterZ - upperDepth * 0.12, solW = clamp(bWidth * 0.24, 1.65, 2.55), solTY = roofDeckY + (stories <= 2 ? 1.24 : 1.56);
  for (const s of [-1, 1]) {
    const fx = solX + s * (solW * 0.44);
    rIron.addBox(fx, roofDeckY + 0.10 + (solTY - roofDeckY - 0.10) * 0.5, solZ - 0.34, 0.055, solTY - roofDeckY - 0.10, 0.055, herreriaCol);
    rIron.addBox(fx, roofDeckY + 0.28, solZ + 0.82, 0.055, 0.38, 0.055, herreriaCol);
    rIron.addTube([[fx, solTY - 0.14, solZ - 0.28], [fx, roofDeckY + 0.44, solZ + 0.82]], 0.028, 6, herreriaCol);
  }
  rIron.addBox(solX, roofDeckY + 0.42, solZ + 0.82, solW + 0.08, 0.055, 0.075, herreriaCol);
  addCylX(rCopper, solX - solW * 0.5, solX + solW * 0.5, solTY, solZ - 0.34, 0.24, 12, shadeColor(copperCol, 1.12));
  for (let i = 0; i < D_CFG.solarTubes; i++) {
    const tx = solX - solW * 0.44 + (i / Math.max(1, D_CFG.solarTubes - 1)) * (solW * 0.88);
    rGlass.addTube([[tx, solTY - 0.12, solZ - 0.24], [tx, roofDeckY + 0.45, solZ + 0.82]], 0.038, 6, shadeColor(glassDark, 1.05));
  }
  const skyZ = upperCenterZ + upperDepth * 0.16;
  rCantera.addBox(0, roofDeckY + 0.24, skyZ, 1.85, 0.28, 1.45, canteraLight);
  rIron.addBox(0, roofDeckY + 0.40, skyZ, 1.94, 0.06, 1.54, herreriaCol);
  rLit.addBox(0, roofDeckY + 0.48, skyZ, 1.66, 0.12, 1.26, shadeColor(glassAmber, 0.72));
  for (let k = -1; k <= 1; k++) rIron.addBox(k * 0.52, roofDeckY + 0.55, skyZ, 0.04, 0.04, 1.32, herreriaCol);
  const acX = tinSide * clamp(halfBW * 0.30, 0.9, halfBW - 1.2), acZ = upperCenterZ + upperDepth * 0.24;
  rConc.addBox(acX, roofDeckY + 0.16, acZ, 0.96, 0.12, 0.52, shadeColor(concreteCol, 0.86));
  rStucco.addBox(acX, roofDeckY + 0.54, acZ, 0.82, 0.64, 0.36, shadeColor(stuccoAlt, 0.95));
  rIron.addBox(acX - 0.14, roofDeckY + 0.54, acZ + 0.185, 0.40, 0.42, 0.03, shadeColor(herreriaCol, 0.85));
  for (let g = 0; g < 5; g++) {
    rCopper.addBox(acX - 0.14, roofDeckY + 0.38 + g * 0.08, acZ + 0.205, 0.36, 0.022, 0.018, shadeColor(herreriaCol, 1.35));
    rIron.addBox(acX + 0.22, roofDeckY + 0.36 + g * 0.09, acZ + 0.19, 0.22, 0.025, 0.025, herreriaCol);
  }

  scene.addNode({ name: "banqueta_018m_curb", mesh: gBanqueta.index, isRoot: true });
  scene.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });
  scene.addNode({ name: "street_facade_windows", mesh: gWindows.index, isRoot: true });
  scene.addNode({ name: "entrance_main", mesh: gEntrance.index, isRoot: true });
  scene.addNode({ name: "azotea_roof_parapet", mesh: gAzotea.index, isRoot: true });

  const stats = scene.writeGlb(path.join(__dirname, SHARD.glbFile));
  const manifest = {
    id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category, version: "1.0.0",
    license: "MIT", author: "agyr", authorAlias: "agyr", glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM, yawDeg: SHARD.yawDeg,
    streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg, dimensionsM: SHARD.dimensionsM, uiAccentHex: SHARD.uiAccentHex,
    parts: SHARD.requiredParts,
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: Number(entryW.toFixed(3)), heightM: Number(entryH.toFixed(3)), position: [0, curbH, Number(zFront.toFixed(3))] }],
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
  };
  fs.writeFileSync(path.join(__dirname, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { stats } = build();
  console.log(SHARD.id + ": " + stats.triangles + " tris | " + stats.vertices + " verts | " + stats.kb + " KB | minY=" + stats.bboxMin[1]);
}
