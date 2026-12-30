#!/usr/bin/env node
// Pure Node ESM procedural glTF 2.0 block builder (MIT License) - B7998
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";
const SHARD = {"id":"B7998","wave":27,"category":"block","title":"Bloque Real Vallarta Calle Sebastian Bach #1498","lat":20.677537,"lon":-103.428215,"catedralOffsetM":[-8391.5,0,-90.5],"yawDeg":170.8,"streetFrontAzimuthDeg":170.8,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":12.7,"heightY":13.8,"depthZ":20.6},"uiAccentHex":"#FFB74D","paletteHexes":["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"],"architecturalBrief":"Centimeter-exact 4-story Residencial Tapatia Modernista block on Calle Sebastian Bach (Real Vallarta, 526.5m from spawn). Footprint 12.7x20.6m, height 13.8m, aligned to streetFrontAzimuthDeg=170.8 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B7998_real_vallarta_calle_sebastian_bach_1498","glbFile":"B7998_real_vallarta_calle_sebastian_bach_1498.glb"};
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h || 1337;
}
function makeRng(seed) {
  let s = (seed >>> 0) || 1;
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
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const lum = Math.round(r * 0.35 + g * 0.45 + b * 0.20);
    r = Math.min(255, Math.max(lum + 18, 96)); g = Math.min(255, Math.max(lum + 4, 80));
    b = Math.min(r, Math.max(0, Math.min(lum - 16, 84)));
  }
  const hx = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return "#" + hx(r) + hx(g) + hx(b);
}
function warmCol(hex, f = 1.0, a = 1.0) {
  const c = shadeColor(hexToLinear(sanitizeHex(hex), a), f);
  if (c[2] > c[0] + 0.04) c[2] = Math.min(c[2], c[0] + 0.02);
  return c;
}
function parseStories(brief, heightY) {
  const m = String(brief || "").match(/(\d+)-story/);
  return m ? clamp(parseInt(m[1], 10), 2, 6) : clamp(Math.round((heightY - 0.8) / 3.2), 2, 6);
}
function addHorizCyl(mb, cx, cy, cz, r, len, segs, col) {
  const n = Math.max(6, Math.round(segs)), h = len * 0.5, r0 = [], r1 = [];
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n, ny = Math.cos(a), nz = Math.sin(a);
    const ao = clamp(0.88 + 0.14 * ny, 0.65, 1.05);
    r0.push(mb.addVertex(cx - h, cy + r * ny, cz + r * nz, 0, ny, nz, i / n, 0, shadeColor(col, ao)));
    r1.push(mb.addVertex(cx + h, cy + r * ny, cz + r * nz, 0, ny, nz, i / n, len * 0.5, shadeColor(col, ao)));
  }
  for (let i = 0; i < n; i++) mb.addQuad(r0[i], r1[i], r1[i + 1], r0[i + 1]);
  const c0 = mb.addVertex(cx - h, cy, cz, -1, 0, 0, 0, 0, shadeColor(col, 0.86));
  const c1 = mb.addVertex(cx + h, cy, cz, 1, 0, 0, 0, 0, shadeColor(col, 0.94));
  const p0 = [], p1 = [];
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * 2 * i) / n, ca = Math.cos(a), sa = Math.sin(a);
    p0.push(mb.addVertex(cx - h, cy + r * ca, cz + r * sa, -1, 0, 0, ca * 0.5, sa * 0.5, shadeColor(col, 0.86)));
    p1.push(mb.addVertex(cx + h, cy + r * ca, cz + r * sa, 1, 0, 0, ca * 0.5, sa * 0.5, shadeColor(col, 0.94)));
  }
  for (let i = 0; i < n; i++) { mb.addTriangle(c0, p0[i], p0[i + 1]); mb.addTriangle(c1, p1[i + 1], p1[i]); }
}
function addBevelBox(mb, cx, cy, cz, sx, sy, sz, bev, col) {
  const b = Math.min(bev, sx * 0.25, sy * 0.25, sz * 0.25);
  if (b < 0.008) { mb.addBox(cx, cy, cz, sx, sy, sz, col); return; }
  mb.addBox(cx, cy - b * 0.5, cz, sx, Math.max(0.01, sy - b), sz, col);
  const hx = sx * 0.5, hz = sz * 0.5, y0 = cy + sy * 0.5 - b, y1 = cy + sy * 0.5;
  const rc = shadeColor(col, 0.97);
  mb.addFlatQuad([cx - hx + b, y1, cz + hz - b], [cx + hx - b, y1, cz + hz - b], [cx + hx - b, y1, cz - hz + b], [cx - hx + b, y1, cz - hz + b], shadeColor(col, 1.04));
  mb.addFlatQuad([cx - hx, y0, cz + hz], [cx + hx, y0, cz + hz], [cx + hx - b, y1, cz + hz - b], [cx - hx + b, y1, cz + hz - b], rc);
  mb.addFlatQuad([cx + hx, y0, cz - hz], [cx - hx, y0, cz - hz], [cx - hx + b, y1, cz - hz + b], [cx + hx - b, y1, cz - hz + b], rc);
  mb.addFlatQuad([cx + hx, y0, cz + hz], [cx + hx, y0, cz - hz], [cx + hx - b, y1, cz - hz + b], [cx + hx - b, y1, cz + hz - b], rc);
  mb.addFlatQuad([cx - hx, y0, cz - hz], [cx - hx, y0, cz + hz], [cx - hx + b, y1, cz + hz - b], [cx - hx + b, y1, cz - hz + b], rc);
}
function addLantern(mbI, mbA, x, y, z, ironCol, amberCol) {
  mbI.addBox(x, y, z + 0.03, 0.14, 0.28, 0.05, ironCol);
  mbI.addTube([[x, y + 0.08, z + 0.04], [x, y + 0.10, z + 0.16], [x, y + 0.06, z + 0.28]], 0.016, 6, ironCol);
  mbI.addTube([[x, y - 0.10, z + 0.04], [x, y - 0.02, z + 0.14], [x, y + 0.05, z + 0.24]], 0.013, 5, ironCol);
  mbI.addLathe(x, y - 0.14, z + 0.28, [[0.015, 0], [0.05, 0.03], [0.095, 0.06], [0.08, 0.08]], 6, ironCol);
  mbI.addLathe(x, y + 0.04, z + 0.28, [[0.115, 0], [0.135, 0.015], [0.06, 0.065], [0.02, 0.105]], 6, ironCol);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * (0.5 * i + 0.25);
    mbI.addBox(x + Math.cos(a) * 0.085, y - 0.02, z + 0.28 + Math.sin(a) * 0.085, 0.014, 0.15, 0.014, ironCol);
  }
  mbA.addSphere(x, y - 0.02, z + 0.28, 0.068, 0.078, 0.068, 5, 6, amberCol, { aoStrength: 0.05 });
}
function addShrub(mbL, mbP, cx, baseY, cz, w, d, potH, leafCol, potCol, rng, segs = 5) {
  mbP.addBox(cx, baseY + potH * 0.5, cz, w, potH, d, potCol, { skipBottom: true });
  mbP.addBox(cx, baseY + potH + 0.025, cz, w + 0.07, 0.05, d + 0.07, shadeColor(potCol, 1.08), { skipBottom: true });
  const n = Math.max(2, Math.round(w / 0.36));
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const ox = (t - 0.5) * Math.max(0.08, w - 0.26), oz = (rng() - 0.5) * Math.max(0.03, d * 0.2);
    const r = 0.15 + rng() * 0.08;
    mbL.addSphere(cx + ox, baseY + potH + 0.04 + r * 0.8, cz + oz, r * 1.12, r * 0.84, r * 0.96, Math.max(4, segs - 1), Math.max(6, segs), shadeColor(leafCol, 0.88 + rng() * 0.24));
  }
}
function addFaceQuad(mb, axis, sign, cx, cy, cz, u0, u1, v0, v1, off, col) {
  if (axis === "z") {
    const z = cz + sign * off;
    if (sign > 0) mb.addFlatQuad([cx + u0, cy + v0, z], [cx + u1, cy + v0, z], [cx + u1, cy + v1, z], [cx + u0, cy + v1, z], col);
    else mb.addFlatQuad([cx + u1, cy + v0, z], [cx + u0, cy + v0, z], [cx + u0, cy + v1, z], [cx + u1, cy + v1, z], col);
  } else {
    const x = cx + sign * off;
    if (sign > 0) mb.addFlatQuad([x, cy + v0, cz + u1], [x, cy + v0, cz + u0], [x, cy + v1, cz + u0], [x, cy + v1, cz + u1], col);
    else mb.addFlatQuad([x, cy + v0, cz + u0], [x, cy + v0, cz + u1], [x, cy + v1, cz + u1], [x, cy + v1, cz + u0], col);
  }
}

export function build() {
  const seed = hashSeed(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed);
  const W = Number(SHARD.dimensionsM.widthX), H = Number(SHARD.dimensionsM.heightY), D = Number(SHARD.dimensionsM.depthZ);
  const stories = parseStories(SHARD.architecturalBrief, H);
  const isVallarta = /Av\.\s*Vallarta/i.test(SHARD.title);
  const isZapopan = /Zapopan/i.test(SHARD.title);
  const isSanzio = /Rafael Sanzio/i.test(SHARD.title);
  const styles = isVallarta ? ["vallarta_ribbon", "modernista"]
    : isZapopan ? ["zapopan_louvers", "tapatia_classic"]
    : isSanzio ? ["galerias_grid", "modernista", "tapatia_classic"]
    : ["tapatia_classic", "modernista", "galerias_grid"];
  const style = styles[seed % styles.length];

  const p = (SHARD.paletteHexes || []).map((h) => sanitizeHex(h));
  const j = () => 0.93 + rng() * 0.13;
  const colStucco = warmCol(p[0] || "#EDE4D7", j()), colStuccoAlt = warmCol(p[4] || "#F4ECE0", j());
  const colCantera = warmCol(p[1] || "#D49B63", 0.96 + rng() * 0.08);
  const colIron = warmCol(p[2] || "#4E463E", 0.90 + rng() * 0.14);
  const colAccent = warmCol(p[3] || "#C46E42", 0.93 + rng() * 0.12);
  const colConcrete = warmCol("#ABA092", j()), colConcreteDark = warmCol("#857B6E", j());
  const colTactile = warmCol("#B8763C"), colPlinth = warmCol("#6B6053", j());
  const colGlass = warmCol("#3E2F23", j()), colGlassLit = warmCol("#B88040", j());
  const colLobbyWall = warmCol("#E0D1BC"), colLobbyFloor = warmCol("#998772");
  const colWood = warmCol("#6D4629", j()), colBrass = warmCol("#B58942");
  const colRoofDeck = warmCol(seed % 2 === 0 ? "#8E3E2A" : "#70655B", j());
  const colTinaco = warmCol(seed % 3 === 0 ? "#3E3832" : "#BCA992");
  const colSolarTank = warmCol("#B6A792"), colSolarTube = warmCol("#443528");
  const colFoliage = warmCol("#3E5730", j()), colTerracotta = warmCol("#A85432", j());
  const colAmberGlow = warmCol("#E09B46"), colAcBox = warmCol("#BFAEA0");

  // Envelope metrics centered strictly at XZ (0,0) and <= 1.24x dimensionsM
  const curbH = 0.18;
  const bodyW = Number((W - 0.18).toFixed(3));
  const swD = clamp(Number((D * 0.125).toFixed(3)), 1.38, 1.80);
  const totalZ = Number((D + 0.92).toFixed(3));
  const curbFrontZ = Number((totalZ * 0.5).toFixed(3));
  const frontZ = Number((curbFrontZ - swD).toFixed(3));
  const rearPad = 0.34;
  const backZ = Number((-totalZ * 0.5 + rearPad).toFixed(3));
  const bodyD = Number((frontZ - backZ).toFixed(3));
  const bodyCz = Number(((frontZ + backZ) * 0.5).toFixed(3));
  const hx = bodyW * 0.5, wallT = 0.28;

  const parapetH = clamp(0.65 + (stories - 2) * 0.06, 0.65, 0.90);
  const roofY = Number((H - parapetH).toFixed(3));
  const f0 = stories === 2 ? 3.64 : clamp(3.68 + (stories - 2) * 0.09 + (isVallarta ? 0.14 : 0), 3.68, 4.12);
  const y1 = Number((curbH + f0).toFixed(3));
  const upperH = Number(((roofY - y1) / Math.max(1, stories - 1)).toFixed(3));

  const doorW = clamp(Number((bodyW * 0.28).toFixed(3)), 2.52, 3.36);
  const doorHW = doorW * 0.5, thrY = curbH + 0.02, clearDoorH = 3.24, lintelBotY = thrY + clearDoorH;
  const lobbyDepth = clamp(Number((bodyD * 0.24).toFixed(3)), 2.30, 3.50);
  const lobbyBackZ = frontZ - lobbyDepth;

  const baysX = clamp(Math.floor((bodyW - 1.1) / 3.15), 2, 5);
  const baysZ = clamp(Math.floor((bodyD - 1.8) / 3.95), 2, 4);
  const rearBays = clamp(Math.floor((bodyW - 1.5) / 3.85), 2, 4);
  const totalWins = baysX * (stories - 1) + baysZ * 2 * stories + rearBays * stories;
  const leanMode = totalWins >= 46;
  const highMode = totalWins <= 28;
  const picketStep = highMode ? 0.19 : leanMode ? 0.34 : 0.25;
  const ironSeg = highMode ? 7 : 6;

  const scene = new GltfSceneBuilder(SHARD.id + "_" + SHARD.category);
  const mConcrete = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mStucco = scene.addMaterial("Stucco_Guadalajara", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const mCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mIron = scene.addMaterial("Herreria_Bronze", { roughnessFactor: 0.42, metallicFactor: 0.72 });
  const mGlass = scene.addMaterial("Glass_WarmBronze", { roughnessFactor: 0.18, metallicFactor: 0.48 });
  const mGlassLit = scene.addMaterial("Glass_WarmLit", { roughnessFactor: 0.25, metallicFactor: 0.15, emissiveFactor: [0.36, 0.20, 0.06] });
  const mWood = scene.addMaterial("Wood_Parota", { roughnessFactor: 0.62, metallicFactor: 0.04 });
  const mRoof = scene.addMaterial("Azotea_Waterproof", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const mAmber = scene.addMaterial("Amber_Lantern", { roughnessFactor: 0.22, metallicFactor: 0.05, emissiveFactor: [0.72, 0.38, 0.10] });
  const mFoliage = scene.addMaterial("Foliage_Olive", { roughnessFactor: 0.86, metallicFactor: 0.0 });
  const mMetal = scene.addMaterial("Metal_WarmTrim", { roughnessFactor: 0.38, metallicFactor: 0.78 });

  // NODE 0: banqueta_018m_curb
  const gCurb = scene.createMeshGroup("banqueta_018m_curb");
  const curConc = gCurb.addPrimitive(mConcrete, "curb_conc");
  const curStone = gCurb.addPrimitive(mCantera, "curb_stone");
  const curIron = gCurb.addPrimitive(mIron, "curb_iron");
  const curLeaf = gCurb.addPrimitive(mFoliage, "curb_leaf");

  const swW = bodyW + 0.34, swHx = swW * 0.5, curbBev = 0.14;
  curConc.addBox(0, curbH * 0.5, bodyCz, bodyW + 0.06, curbH, bodyD + 0.06, colConcreteDark);
  const deckBackZ = frontZ - 0.08, deckFrontZ = curbFrontZ - curbBev, deckD = deckFrontZ - deckBackZ;
  curConc.addBox(0, curbH * 0.5, (deckBackZ + deckFrontZ) * 0.5, swW, curbH, deckD, colConcrete);
  curStone.addFlatQuad([-swHx, curbH, deckFrontZ], [swHx, curbH, deckFrontZ], [swHx, 0.125, curbFrontZ], [-swHx, 0.125, curbFrontZ], shadeColor(colConcrete, 0.96));
  curStone.addFlatQuad([-swHx, 0.125, curbFrontZ], [swHx, 0.125, curbFrontZ], [swHx, 0, curbFrontZ], [-swHx, 0, curbFrontZ], shadeColor(colConcreteDark, 0.90));
  curStone.addFlatQuad([-swHx, 0, deckFrontZ], [swHx, 0, deckFrontZ], [swHx, 0, curbFrontZ], [-swHx, 0, curbFrontZ], shadeColor(colConcreteDark, 0.72));
  curStone.addFlatQuad([swHx, 0, deckFrontZ], [swHx, 0, curbFrontZ], [swHx, 0.125, curbFrontZ], [swHx, curbH, deckFrontZ], shadeColor(colConcreteDark, 0.88));
  curStone.addFlatQuad([-swHx, 0, curbFrontZ], [-swHx, 0, deckFrontZ], [-swHx, curbH, deckFrontZ], [-swHx, 0.125, curbFrontZ], shadeColor(colConcreteDark, 0.88));

  const nSlabX = Math.max(4, Math.round(swW / (leanMode ? 2.4 : 1.65)));
  const slabW = swW / nSlabX;
  for (let i = 0; i < nSlabX; i++) {
    const sx = -swHx + (i + 0.5) * slabW;
    curConc.addBox(sx, curbH + 0.006, frontZ + deckD * 0.44, Math.max(0.15, slabW - 0.045), 0.012, Math.max(0.25, deckD * 0.82), shadeColor(colConcrete, i % 2 === 0 ? 1.03 : 0.97), { skipBottom: true });
    if (i < nSlabX - 1 && !leanMode) curStone.addBox(-swHx + (i + 1) * slabW, curbH + 0.003, frontZ + deckD * 0.44, 0.024, 0.006, Math.max(0.25, deckD * 0.84), shadeColor(colConcreteDark, 0.78), { skipBottom: true });
  }
  const nTact = Math.max(6, Math.round((swW - 1.2) / (leanMode ? 0.95 : 0.7)));
  const tSpan = (swW - 1.2) / nTact;
  for (let i = 0; i < nTact; i++) curStone.addBox(-(swW - 1.2) * 0.5 + (i + 0.5) * tSpan, curbH + 0.013, deckFrontZ - 0.24, tSpan - 0.06, 0.016, 0.24, colTactile, { skipBottom: true });
  // Rear flush apron keeping back edge strictly aligned with -totalZ/2
  curConc.addBox(0, 0.04, -totalZ * 0.5 + rearPad * 0.5, bodyW + 0.12, 0.08, rearPad, colConcreteDark);

  const bolXs = [-swHx + 0.55, swHx - 0.55];
  if (swW >= 13.5) bolXs.push(-Math.max(doorHW + 1.65, swW * 0.28), Math.max(doorHW + 1.65, swW * 0.28));
  for (const bx of bolXs) {
    curIron.addLathe(bx, curbH, deckFrontZ - 0.14, [[0.125, 0], [0.125, 0.06], [0.09, 0.09], [0.088, 0.74], [0.102, 0.78], [0.082, 0.86], [0.03, 0.92]], ironSeg + 1, colIron);
    curStone.addRing(bx, curbH + 0.66, deckFrontZ - 0.14, 0.084, 0.098, 0.04, ironSeg + 1, colBrass);
  }
  const drainX = swHx - 1.55;
  curIron.addBox(drainX, 0.085, curbFrontZ - 0.01, 0.70, 0.09, 0.02, shadeColor(colIron, 0.85));
  for (let s = 0; s < 4; s++) curIron.addBox(drainX - 0.22 + s * 0.145, 0.085, curbFrontZ - 0.002, 0.028, 0.08, 0.014, colIron);
  if (hx - doorHW >= 1.75) {
    const px = doorHW + Math.min((hx - doorHW) * 0.62, 1.55);
    addShrub(curLeaf, curStone, -px, curbH, frontZ + 0.36, 0.68, 0.42, 0.40, colFoliage, colTerracotta, rng, highMode ? 6 : 5);
    addShrub(curLeaf, curStone, px, curbH, frontZ + 0.36, 0.68, 0.42, 0.40, colFoliage, colTerracotta, rng, highMode ? 6 : 5);
  }

  // NODE 1: primary_building_mass
  const gMass = scene.createMeshGroup("primary_building_mass");
  const masStucco = gMass.addPrimitive(mStucco, "mass_stucco");
  const masStone = gMass.addPrimitive(mCantera, "mass_stone");
  const masIron = gMass.addPrimitive(mIron, "mass_iron");

  const pierW = hx - doorHW;
  masStucco.addBox(-doorHW - pierW * 0.5, curbH + f0 * 0.5, frontZ - wallT * 0.5, pierW, f0, wallT, colStucco);
  masStucco.addBox(doorHW + pierW * 0.5, curbH + f0 * 0.5, frontZ - wallT * 0.5, pierW, f0, wallT, colStucco);
  const headerBot = lintelBotY + 0.02, headerH = Math.max(0.08, y1 - headerBot);
  masStucco.addBox(0, headerBot + headerH * 0.5, frontZ - wallT * 0.5, doorW, headerH, wallT, colStucco);
  const gBackD = bodyD - wallT;
  masStucco.addBox(-hx + wallT * 0.5, curbH + f0 * 0.5, backZ + gBackD * 0.5, wallT, f0, gBackD, colStucco);
  masStucco.addBox(hx - wallT * 0.5, curbH + f0 * 0.5, backZ + gBackD * 0.5, wallT, f0, gBackD, colStucco);
  masStucco.addBox(0, curbH + f0 * 0.5, backZ + wallT * 0.5, bodyW, f0, wallT, colStucco);
  const coreD = Math.max(0.6, (lobbyBackZ - 0.14) - (backZ + wallT));
  masStucco.addBox(0, curbH + f0 * 0.5, backZ + wallT + coreD * 0.5, Math.max(0.5, bodyW - wallT * 2), f0, coreD, shadeColor(colStucco, 0.94));

  const pH = 0.66;
  masStone.addBox(-doorHW - pierW * 0.5, curbH + pH * 0.5, frontZ + 0.025, pierW + 0.04, pH, 0.06, colPlinth);
  masStone.addBox(doorHW + pierW * 0.5, curbH + pH * 0.5, frontZ + 0.025, pierW + 0.04, pH, 0.06, colPlinth);
  masStone.addBox(-hx - 0.025, curbH + pH * 0.5, bodyCz, 0.06, pH, bodyD + 0.04, colPlinth);
  masStone.addBox(hx + 0.025, curbH + pH * 0.5, bodyCz, 0.06, pH, bodyD + 0.04, colPlinth);
  masStone.addBox(0, curbH + pH * 0.5, backZ - 0.025, bodyW + 0.06, pH, 0.06, colPlinth);

  const upperMassH = Math.max(0.5, roofY - y1);
  for (let st = 1; st < stories; st++) {
    const sy0 = y1 + (st - 1) * upperH;
    const fCol = st % 2 === 1 && (style === "modernista" || style === "galerias_grid") ? colStuccoAlt : colStucco;
    const proj = style === "modernista" && st >= 1 && st < stories - 1 ? 0.16 : 0.0;
    masStucco.addBox(0, sy0 + upperH * 0.5, bodyCz + proj * 0.5, bodyW, upperH, bodyD + proj, fCol);
    const bH = isVallarta ? 0.24 : 0.18, bP = isVallarta ? 0.20 : 0.14;
    masStone.addBox(0, sy0, bodyCz, bodyW + bP * 2, bH, bodyD + bP * 2 + (proj > 0 ? proj * 0.8 : 0), colCantera);
  }
  masStone.addCorniceProfile(0, roofY - 0.30, bodyCz, bodyW, 0.30, [
    [0, 0], [0.10, 0], [0.12, 0.10], [0.22, 0.20], [0.30, 0.32], [0.30, 0.42], [0, 0.42],
  ], colCantera, { wrapRect: [bodyW, bodyD], height: 0.42 });

  if (isVallarta) {
    masStone.addBox(-doorHW - pierW * 0.5, y1 - 0.38, frontZ + 0.07, Math.max(0.8, pierW - 0.35), 0.42, 0.10, colAccent);
    masStone.addBox(doorHW + pierW * 0.5, y1 - 0.38, frontZ + 0.07, Math.max(0.8, pierW - 0.35), 0.42, 0.10, colAccent);
  }
  if (style === "tapatia_classic" || style === "zapopan_louvers") {
    const qStep = leanMode ? 1.15 : 0.72, nQ = Math.max(4, Math.floor((roofY - curbH - pH) / qStep));
    for (let q = 0; q < nQ; q++) {
      const qy = curbH + pH + (q + 0.5) * qStep;
      if (qy > roofY - 0.38) break;
      const qw = q % 2 === 0 ? 0.36 : 0.24, cQ = shadeColor(colCantera, q % 2 === 0 ? 1.02 : 0.94);
      masStone.addBox(-hx + qw * 0.45, qy, frontZ + 0.035, qw, qStep * 0.68, 0.08, cQ);
      masStone.addBox(hx - qw * 0.45, qy, frontZ + 0.035, qw, qStep * 0.68, 0.08, cQ);
    }
  } else {
    const pils = [-hx + 0.22, hx - 0.22];
    for (let i = 1; i < baysX; i++) {
      const px = -hx + 0.55 + ((bodyW - 1.1) * i) / baysX;
      if (Math.abs(px) > doorHW + 0.32) pils.push(px);
    }
    for (const px of pils) {
      const colP = Math.abs(px) > hx - 0.4 ? colAccent : colCantera;
      masStone.addBox(px, y1 + upperMassH * 0.5, frontZ + 0.08, 0.28, upperMassH, 0.14, colP);
      if (Math.abs(px) > doorHW + 0.3) masStone.addBox(px, curbH + f0 * 0.5, frontZ + 0.08, 0.30, f0, 0.14, colP);
    }
  }
  if (style === "galerias_grid" || style === "modernista") {
    const side = seed % 2 === 0 ? -1 : 1;
    masStucco.addBox(side * (hx - 0.85), y1 + upperMassH * 0.5, frontZ + 0.055, 0.70, upperMassH - 0.24, 0.09, colAccent);
  }
  if (pierW >= 1.35) {
    masStone.addBox(doorHW + 0.56, curbH + 1.85, frontZ + 0.035, 0.32, 0.22, 0.04, colIron);
    masStone.addBox(doorHW + 0.56, curbH + 1.85, frontZ + 0.058, 0.24, 0.14, 0.02, colBrass);
    masIron.addBox(-doorHW - 0.62, curbH + 1.25, frontZ + 0.025, 0.34, 0.44, 0.045, colConcreteDark);
  }
  for (const sgn of [-1, 1]) {
    const rx = sgn * (hx + 0.06), rz = backZ + 0.55;
    masIron.addTube([[rx, curbH + 0.12, rz], [rx, roofY - 0.25, rz], [rx - sgn * 0.08, roofY - 0.12, rz]], 0.04, 6, colIron);
  }

  // NODE 2: street_facade_windows
  const gWin = scene.createMeshGroup("street_facade_windows");
  const winStone = gWin.addPrimitive(mCantera, "win_stone");
  const winIron = gWin.addPrimitive(mIron, "win_iron");
  const winGlass = gWin.addPrimitive(mGlass, "win_glass");
  const winLit = gWin.addPrimitive(mGlassLit, "win_lit");
  const winWood = gWin.addPrimitive(mWood, "win_wood");
  const winLeaf = gWin.addPrimitive(mFoliage, "win_leaf");

  const emitWin = (cx, cy, cz, axis, sgn, ww, wh, o = {}) => {
    const gp = o.lit ? winLit : winGlass, gc = o.lit ? colGlassLit : colGlass;
    const hw = ww * 0.5, hh = wh * 0.5;
    const pb = (lx, ly, lz, sx, sy, sz, pr, cl) => {
      if (axis === "z") pr.addBox(cx + lx, cy + ly, cz + sgn * lz, sx, sy, sz, cl);
      else pr.addBox(cx + sgn * lz, cy + ly, cz + lx, sz, sy, sx, cl);
    };
    if (o.compact) {
      // Lean 3D-framed recessed side/rear window (~32 tris vs 130!)
      addFaceQuad(gp, axis, sgn, cx, cy, cz, -hw + 0.07, hw - 0.07, -hh + 0.07, hh - 0.07, 0.015, gc);
      pb(0, hh - 0.04, 0.06, ww + 0.12, 0.09, 0.12, winStone, shadeColor(colCantera, 1.05));
      pb(0, -hh + 0.04, 0.07, ww + 0.18, 0.09, 0.15, winStone, shadeColor(colCantera, 0.94));
      addFaceQuad(winStone, axis, sgn, cx, cy, cz, -hw - 0.02, -hw + 0.08, -hh, hh, 0.055, colCantera);
      addFaceQuad(winStone, axis, sgn, cx, cy, cz, hw - 0.08, hw + 0.02, -hh, hh, 0.055, colCantera);
      addFaceQuad(winIron, axis, sgn, cx, cy, cz, -0.022, 0.022, -hh + 0.07, hh - 0.07, 0.032, colIron);
      if (!leanMode) addFaceQuad(winIron, axis, sgn, cx, cy, cz, -hw + 0.07, hw - 0.07, -0.02, 0.02, 0.032, colIron);
      return;
    }
    // Full street-facade recessed window
    addFaceQuad(gp, axis, sgn, cx, cy, cz, -hw + 0.08, hw - 0.08, -hh + 0.08, hh - 0.08, 0.015, gc);
    const fw = 0.11, fd = 0.14;
    pb(-hw + fw * 0.5, 0, fd * 0.35, fw, wh, fd, winStone, colCantera);
    pb(hw - fw * 0.5, 0, fd * 0.35, fw, wh, fd, winStone, colCantera);
    pb(0, hh - fw * 0.45, fd * 0.45, ww + 0.16, fw * 1.12, fd + 0.07, winStone, shadeColor(colCantera, 1.05));
    pb(0, -hh + fw * 0.4, fd * 0.55, ww + 0.20, fw * 0.95, fd + 0.11, winStone, shadeColor(colCantera, 0.94));
    pb(0, 0, 0.034, 0.04, wh - 0.14, 0.036, winIron, colIron);
    const nc = o.mullions ?? 1;
    for (let m = 1; m <= nc; m++) pb(0, -hh + (wh * m) / (nc + 1), 0.034, ww - 0.14, 0.036, 0.036, winIron, colIron);
    if (o.grille) {
      const nb = clamp(Math.floor((ww - 0.22) / 0.28), 2, 4);
      for (let b = 0; b < nb; b++) pb(-(ww - 0.32) * 0.5 + ((ww - 0.32) * b) / Math.max(1, nb - 1), 0, 0.105, 0.022, wh - 0.18, 0.022, winIron, colIron);
      pb(0, wh * 0.22, 0.105, ww - 0.16, 0.022, 0.022, winIron, colIron);
      pb(0, -wh * 0.22, 0.105, ww - 0.16, 0.022, 0.022, winIron, colIron);
    }
    if (o.louvers) {
      const nl = o.louverCount ?? 2, ls = o.louverSide ?? 1;
      for (let l = 0; l < nl; l++) pb(ls * (hw - 0.14 - l * 0.11), 0, 0.16, 0.036, wh - 0.12, 0.17, winWood, colWood);
    }
    if (o.balcony) {
      const bD = o.balconyDepth ?? 0.66, bW = ww + 0.32, fy = -hh;
      pb(0, fy - 0.08, bD * 0.5, bW, 0.14, bD, winStone, shadeColor(colCantera, 0.96));
      pb(-bW * 0.34, fy - 0.23, bD * 0.34, 0.12, 0.18, bD * 0.6, winStone, shadeColor(colCantera, 0.88));
      pb(bW * 0.34, fy - 0.23, bD * 0.34, 0.12, 0.18, bD * 0.6, winStone, shadeColor(colCantera, 0.88));
      const rh = 0.94;
      pb(0, fy + rh, bD - 0.04, bW - 0.04, 0.046, 0.052, winIron, colIron);
      pb(0, fy + 0.12, bD - 0.04, bW - 0.04, 0.032, 0.032, winIron, colIron);
      pb(-bW * 0.5 + 0.04, fy + rh, bD * 0.5, 0.046, 0.046, bD, winIron, colIron);
      pb(bW * 0.5 - 0.04, fy + rh, bD * 0.5, 0.046, 0.046, bD, winIron, colIron);
      const np = clamp(Math.floor((bW - 0.14) / picketStep), 3, leanMode ? 5 : 10);
      for (let pk = 0; pk <= np; pk++) pb(-(bW - 0.14) * 0.5 + ((bW - 0.14) * pk) / np, fy + rh * 0.5, bD - 0.04, 0.022, rh - 0.06, 0.022, winIron, colIron);
      if (o.planter) addShrub(winLeaf, winStone, cx + (rng() > 0.5 ? -bW * 0.22 : bW * 0.22), cy + fy - 0.01, cz + sgn * (bD - 0.19), 0.54, 0.25, 0.24, colFoliage, colTerracotta, rng, 4);
    }
    if (o.awning) {
      const awZ = cz + sgn * 0.42, awY = cy + hh + 0.06;
      const p0 = [cx - ww * 0.54, awY + 0.22, cz + sgn * 0.04], p1 = [cx + ww * 0.54, awY + 0.22, cz + sgn * 0.04];
      const p2 = [cx + ww * 0.54, awY - 0.20, awZ + sgn * 0.36], p3 = [cx - ww * 0.54, awY - 0.20, awZ + sgn * 0.36];
      winWood.addFlatQuad(p0, p1, p2, p3, colAccent);
      winWood.addFlatQuad(p3, p2, p1, p0, shadeColor(colAccent, 0.72));
      winIron.addBox(cx, awY - 0.28, awZ + sgn * 0.36, ww * 1.08, 0.16, 0.03, colAccent);
    }
  };

  const gfSpanEach = hx - doorHW - 0.55;
  if (gfSpanEach >= 1.15) {
    const gw = clamp(gfSpanEach * 0.76, 0.95, 2.15), gh = isVallarta ? 2.15 : 1.75;
    const gx = doorHW + 0.38 + gfSpanEach * 0.5, gy = curbH + (isVallarta ? 1.85 : 1.98);
    emitWin(-gx, gy, frontZ, "z", 1, gw, gh, { lit: true, grille: !isVallarta, awning: isVallarta, mullions: isVallarta ? 1 : 2 });
    emitWin(gx, gy, frontZ, "z", 1, gw, gh, { lit: rng() > 0.35, grille: !isVallarta, awning: isVallarta, mullions: isVallarta ? 1 : 2 });
  }
  const fUsable = bodyW - 1.3, bayW = fUsable / baysX;
  for (let st = 1; st < stories; st++) {
    const sy0 = y1 + (st - 1) * upperH;
    const isBalc = style === "galerias_grid" ? (st % 2 === 1 || st === stories - 1)
      : style === "tapatia_classic" ? (st === 1 || (stories >= 4 && st === 3))
      : style === "modernista" ? st === stories - 1 : false;
    const ww = clamp(bayW * (style === "vallarta_ribbon" ? 0.78 : 0.60), 1.05, 2.25);
    const wh = isBalc ? Math.min(upperH - 0.56, 2.22) : Math.min(upperH - 0.88, 1.72);
    const wy = isBalc ? sy0 + 0.16 + wh * 0.5 : sy0 + upperH * 0.52;
    const proj = style === "modernista" && st >= 1 && st < stories - 1 ? 0.16 : 0.0;
    for (let b = 0; b < baysX; b++) {
      emitWin(-fUsable * 0.5 + (b + 0.5) * bayW, wy, frontZ + proj, "z", 1, ww, wh, {
        lit: rng() < 0.28, balcony: isBalc, balconyDepth: style === "galerias_grid" ? 0.74 : 0.58,
        planter: isBalc && (b + st) % 2 === 0 && highMode,
        louvers: style === "zapopan_louvers" || (style === "modernista" && !isBalc),
        louverCount: highMode ? 3 : 2, louverSide: b % 2 === 0 ? 1 : -1, mullions: highMode ? 2 : 1,
      });
    }
  }
  const sUsable = bodyD - 2.0, sBayD = sUsable / baysZ;
  for (let st = 0; st < stories; st++) {
    const sy0 = st === 0 ? curbH : y1 + (st - 1) * upperH, sh = st === 0 ? f0 : upperH;
    const sw = clamp(sBayD * 0.44, 0.85, 1.48), wh = clamp(sh * 0.48, 1.15, 1.62);
    const wy = sy0 + (st === 0 ? sh * 0.56 : sh * 0.52);
    for (let b = 0; b < baysZ; b++) {
      const wz = backZ + 1.0 + (b + 0.5) * sBayD;
      emitWin(-hx, wy, wz, "x", -1, sw, wh, { lit: rng() < 0.18, compact: !highMode, mullions: highMode ? 1 : 0 });
      emitWin(hx, wy, wz, "x", 1, sw, wh, { lit: rng() < 0.18, compact: !highMode, mullions: highMode ? 1 : 0 });
    }
  }
  const rUsable = bodyW - 1.6, rBayW = rUsable / rearBays;
  for (let st = 0; st < stories; st++) {
    const sy0 = st === 0 ? curbH : y1 + (st - 1) * upperH, sh = st === 0 ? f0 : upperH;
    const rw = clamp(rBayW * 0.48, 0.90, 1.56), wh = clamp(sh * 0.46, 1.10, 1.56);
    const wy = sy0 + (st === 0 ? sh * 0.56 : sh * 0.52);
    for (let b = 0; b < rearBays; b++) {
      emitWin(-rUsable * 0.5 + (b + 0.5) * rBayW, wy, backZ, "z", -1, rw, wh, { lit: rng() < 0.14, compact: !highMode, mullions: highMode ? 1 : 0 });
    }
  }

  // NODE 3: entrance_main (open walkable doorway + recessed warm lobby alcove)
  const gEnt = scene.createMeshGroup("entrance_main");
  const entStone = gEnt.addPrimitive(mCantera, "ent_stone");
  const entWall = gEnt.addPrimitive(mStucco, "ent_wall");
  const entWood = gEnt.addPrimitive(mWood, "ent_wood");
  const entIron = gEnt.addPrimitive(mIron, "ent_iron");
  const entGlass = gEnt.addPrimitive(mGlassLit, "ent_transom");
  const entAmber = gEnt.addPrimitive(mAmber, "ent_amber");

  entStone.addBox(0, curbH + 0.01, frontZ - 0.18, doorW + 0.48, 0.02, 0.62, shadeColor(colCantera, 0.92), { skipBottom: true });
  entStone.addBox(0, curbH + 0.01, (lobbyBackZ + frontZ) * 0.5, doorW + 0.04, 0.02, lobbyDepth, colLobbyFloor, { skipBottom: true });
  for (let i = 0; i < 3; i++) entStone.addBox(0, curbH + 0.022, frontZ - 0.48 - i * ((lobbyDepth - 0.72) / 2), doorW - 0.24, 0.008, 0.06, shadeColor(colCantera, 1.05), { skipBottom: true });

  const lwH = lintelBotY + 0.06 - thrY;
  for (const sgn of [-1, 1]) {
    entWall.addBox(sgn * (doorHW + 0.08), thrY + lwH * 0.5, (lobbyBackZ + frontZ - 0.18) * 0.5, 0.16, lwH, lobbyDepth - 0.18, colLobbyWall);
    entWood.addBox(sgn * (doorHW - 0.015), thrY + 0.52, (lobbyBackZ + frontZ - 0.24) * 0.5, 0.035, 1.04, lobbyDepth - 0.24, colWood);
    entStone.addBox(sgn * (doorHW - 0.02), thrY + 1.06, (lobbyBackZ + frontZ - 0.24) * 0.5, 0.055, 0.06, lobbyDepth - 0.24, colCantera);
  }
  const ceilY = lintelBotY + 0.06;
  entWall.addBox(0, ceilY + 0.05, (lobbyBackZ + frontZ) * 0.5, doorW + 0.16, 0.10, lobbyDepth, shadeColor(colLobbyWall, 0.90));
  for (let b = 0; b < 3; b++) entWood.addBox(0, ceilY - 0.035, frontZ - 0.48 - b * ((lobbyDepth - 0.95) / 2), doorW - 0.08, 0.07, 0.10, shadeColor(colWood, 0.85));
  entAmber.addCylinder(0, ceilY - 0.012, frontZ - lobbyDepth * 0.36, 0.14, 0.14, 0.02, 8, colAmberGlow);
  entAmber.addCylinder(0, ceilY - 0.012, frontZ - lobbyDepth * 0.72, 0.14, 0.14, 0.02, 8, colAmberGlow);

  entWall.addBox(0, thrY + lwH * 0.5, lobbyBackZ - 0.08, doorW + 0.20, lwH, 0.16, colLobbyWall);
  const idW = Math.min(1.64, doorW - 0.70), idH = 2.42;
  entStone.addBox(0, thrY + idH * 0.5 + 0.08, lobbyBackZ + 0.025, idW + 0.22, idH + 0.16, 0.05, colCantera);
  for (const sgn of [-1, 1]) {
    const lx = sgn * (idW * 0.25 + 0.01);
    entWood.addBox(lx, thrY + idH * 0.5, lobbyBackZ + 0.04, idW * 0.48, idH, 0.04, colWood);
    entWood.addBox(lx, thrY + idH * 0.70, lobbyBackZ + 0.068, idW * 0.34, 0.72, 0.025, shadeColor(colWood, 1.12));
    entWood.addBox(lx, thrY + idH * 0.28, lobbyBackZ + 0.068, idW * 0.34, 0.66, 0.025, shadeColor(colWood, 1.12));
    entIron.addBox(sgn * 0.12, thrY + 1.05, lobbyBackZ + 0.10, 0.045, 0.36, 0.05, colBrass);
  }
  if (doorW >= 2.65) {
    entIron.addBox(-doorHW + 0.26, thrY + 1.38, lobbyBackZ + 0.035, 0.36, 0.56, 0.05, colIron);
    for (let m = 0; m < 3; m++) entStone.addBox(-doorHW + 0.26, thrY + 1.22 + m * 0.16, lobbyBackZ + 0.065, 0.28, 0.10, 0.018, colBrass);
    entAmber.addSphere(doorHW - 0.28, thrY + 1.85, lobbyBackZ + 0.08, 0.075, 0.11, 0.06, 5, 6, colAmberGlow);
  }
  const jH = lintelBotY - curbH;
  for (const sgn of [-1, 1]) {
    const jx = sgn * (doorHW + 0.16);
    entStone.addBox(jx, curbH + jH * 0.5, frontZ + 0.09, 0.32, jH, 0.26, colCantera);
    entStone.addBox(jx, curbH + 0.24, frontZ + 0.13, 0.40, 0.48, 0.32, shadeColor(colCantera, 0.90));
    entStone.addBox(jx, lintelBotY - 0.12, frontZ + 0.13, 0.42, 0.22, 0.32, shadeColor(colCantera, 1.07));
    addLantern(entIron, entAmber, sgn * (doorHW + 0.36), curbH + 2.28, frontZ + 0.12, colIron, colAmberGlow);
  }
  entStone.addBox(0, lintelBotY + 0.08, frontZ + 0.11, doorW + 0.86, 0.16, 0.30, shadeColor(colCantera, 1.04));
  const trBot = lintelBotY + 0.16, trH = Math.max(0.16, (y1 - 0.08) - trBot);
  entGlass.addBox(0, trBot + trH * 0.5, frontZ - 0.04, doorW - 0.08, trH, 0.035, colAmberGlow);
  const nTr = clamp(Math.round(doorW / 0.55), 4, 6);
  for (let tm = 0; tm <= nTr; tm++) entIron.addBox(-(doorW - 0.10) * 0.5 + ((doorW - 0.10) * tm) / nTr, trBot + trH * 0.5, frontZ - 0.015, 0.028, trH, 0.045, colIron);
  entIron.addBox(0, trBot + trH * 0.5, frontZ - 0.015, doorW - 0.06, 0.028, 0.045, colIron);
  const canY = y1 - 0.03, canProj = clamp(swD * 0.62, 0.80, 1.10);
  addBevelBox(entIron, 0, canY, frontZ + canProj * 0.5, doorW + 1.12, 0.12, canProj, 0.025, colIron);
  entWood.addBox(0, canY - 0.055, frontZ + canProj * 0.5, doorW + 0.94, 0.03, canProj - 0.14, shadeColor(colWood, 1.05));
  for (const sgn of [-1, 1]) entIron.addTube([[sgn * (doorHW + 0.38), canY + 0.06, frontZ + canProj * 0.82], [sgn * (doorHW + 0.38), canY + 0.54, frontZ + 0.04]], 0.018, 6, colIron);

  // NODE 4: azotea_roof_parapet
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rfDeck = gRoof.addPrimitive(mRoof, "roof_deck");
  const rfStone = gRoof.addPrimitive(mCantera, "roof_stone");
  const rfStucco = gRoof.addPrimitive(mStucco, "roof_stucco");
  const rfIron = gRoof.addPrimitive(mIron, "roof_iron");
  const rfMetal = gRoof.addPrimitive(mMetal, "roof_metal");
  const rfLeaf = gRoof.addPrimitive(mFoliage, "roof_leaf");

  const parT = 0.24, parWH = parapetH - 0.10, parCy = roofY + parWH * 0.5, copY = roofY + parapetH - 0.05;
  rfDeck.addBox(0, roofY + 0.05, bodyCz, bodyW - parT * 1.4, 0.10, bodyD - parT * 1.4, colRoofDeck);
  for (let i = 0; i < 3; i++) rfStone.addBox(bodyW * 0.12, roofY + 0.115, bodyCz - bodyD * 0.14 + i * 0.92, 0.62, 0.03, 0.62, colConcrete);
  rfStucco.addBox(0, parCy, frontZ - parT * 0.5, bodyW, parWH, parT, colStucco);
  rfStucco.addBox(0, parCy, backZ + parT * 0.5, bodyW, parWH, parT, colStucco);
  rfStucco.addBox(-hx + parT * 0.5, parCy, bodyCz, parT, parWH, bodyD - parT * 2, colStucco);
  rfStucco.addBox(hx - parT * 0.5, parCy, bodyCz, parT, parWH, bodyD - parT * 2, colStucco);
  addBevelBox(rfStone, 0, copY, frontZ - parT * 0.5, bodyW + 0.14, 0.10, parT + 0.12, 0.02, colCantera);
  addBevelBox(rfStone, 0, copY, backZ + parT * 0.5, bodyW + 0.14, 0.10, parT + 0.12, 0.02, colCantera);
  addBevelBox(rfStone, -hx + parT * 0.5, copY, bodyCz, parT + 0.12, 0.10, bodyD - parT, 0.02, colCantera);
  addBevelBox(rfStone, hx - parT * 0.5, copY, bodyCz, parT + 0.12, 0.10, bodyD - parT, 0.02, colCantera);
  const remW = Math.min(bodyW * 0.42, 4.6);
  rfStone.addBox(0, copY + 0.14, frontZ - parT * 0.5, remW, 0.22, parT + 0.06, colCantera);
  addBevelBox(rfStone, 0, copY + 0.28, frontZ - parT * 0.5, remW + 0.12, 0.07, parT + 0.12, 0.02, shadeColor(colCantera, 1.07));

  const addTinaco = (tx, tz, sc) => {
    const bH = stories === 2 ? 0.26 : 0.48, bY = roofY + 0.10;
    rfStone.addBox(tx - 0.42 * sc, bY + bH * 0.5, tz, 0.18, bH, 0.94 * sc, colConcreteDark);
    rfStone.addBox(tx + 0.42 * sc, bY + bH * 0.5, tz, 0.18, bH, 0.94 * sc, colConcreteDark);
    rfStone.addBox(tx, bY + bH + 0.04, tz, 1.10 * sc, 0.08, 1.10 * sc, colConcrete);
    const ty0 = bY + bH + 0.08;
    rfIron.addLathe(tx, ty0, tz, [[0.02, 0], [0.48 * sc, 0], [0.50 * sc, 0.20 * sc], [0.46 * sc, 0.26 * sc], [0.50 * sc, 0.34 * sc], [0.50 * sc, 0.64 * sc], [0.46 * sc, 0.72 * sc], [0.48 * sc, 0.92 * sc], [0.36 * sc, 1.04 * sc], [0.18 * sc, 1.10 * sc], [0.02, 1.16 * sc]], highMode ? 12 : 10, colTinaco);
    rfMetal.addTube([[tx + 0.48 * sc, ty0 + 0.16 * sc, tz], [tx + 0.65 * sc, ty0 + 0.16 * sc, tz], [tx + 0.65 * sc, bY + 0.02, tz]], 0.024, 5, colBrass);
  };
  const tinZ = backZ + Math.min(bodyD * 0.28, 2.8), tinX = -hx + Math.min(bodyW * 0.24, 2.35);
  addTinaco(tinX, tinZ, stories === 2 ? 0.88 : 1.0);
  if (stories >= 5 && bodyW >= 12.0) addTinaco(tinX + 1.50, tinZ, 0.95);

  const solX = hx - Math.min(bodyW * 0.28, 2.6), solZ = backZ + Math.min(bodyD * 0.32, 3.1), solY = roofY + 0.10;
  const solW = 1.62, solLen = 1.50, tankY = solY + 0.90;
  for (const sgn of [-1, 1]) {
    const lx = solX + sgn * solW * 0.44;
    rfMetal.addTube([[lx, solY, solZ - solLen * 0.42], [lx, tankY - 0.10, solZ - solLen * 0.32]], 0.026, 5, colIron);
    rfMetal.addTube([[lx, solY + 0.20, solZ + solLen * 0.46], [lx, tankY - 0.12, solZ - solLen * 0.32]], 0.024, 5, colIron);
    rfStone.addBox(lx, solY + 0.03, solZ - solLen * 0.42, 0.18, 0.06, 0.18, colConcreteDark);
    rfStone.addBox(lx, solY + 0.03, solZ + solLen * 0.46, 0.18, 0.06, 0.18, colConcreteDark);
  }
  addHorizCyl(rfMetal, solX, tankY, solZ - solLen * 0.32, 0.22, solW + 0.16, 10, colSolarTank);
  rfMetal.addBox(solX, solY + 0.20, solZ + solLen * 0.46, solW + 0.06, 0.07, 0.09, colIron);
  const nTubes = leanMode ? 7 : highMode ? 11 : 9;
  for (let i = 0; i < nTubes; i++) rfMetal.addTube([[solX - solW * 0.45 + (solW * 0.90 * i) / (nTubes - 1), tankY - 0.08, solZ - solLen * 0.24], [solX - solW * 0.45 + (solW * 0.90 * i) / (nTubes - 1), solY + 0.22, solZ + solLen * 0.44]], 0.034, 5, colSolarTube);

  if (stories >= 3) {
    const cW = clamp(bodyW * 0.22, 2.15, 2.8), cD = clamp(bodyD * 0.18, 2.05, 2.6), cH = clamp(H * 0.11, 1.35, 1.85), cZ = backZ + cD * 0.5 + 0.55;
    rfStucco.addBox(0, roofY + 0.10 + cH * 0.5, cZ, cW, cH, cD, colStuccoAlt);
    addBevelBox(rfStone, 0, roofY + 0.10 + cH + 0.05, cZ, cW + 0.16, 0.10, cD + 0.16, 0.02, colCantera);
    rfIron.addBox(0, roofY + 0.10 + Math.min(cH - 0.18, 1.3) * 0.5, cZ + cD * 0.5 + 0.025, 0.86, Math.min(cH - 0.18, 1.3), 0.05, colIron);
  } else {
    rfStucco.addBox(0, roofY + 0.32, backZ + 1.8, 1.65, 0.44, 1.35, colStuccoAlt);
    rfMetal.addBox(0, roofY + 0.56, backZ + 1.8, 1.72, 0.06, 1.42, colIron);
  }
  const nAc = stories >= 5 ? 2 : 1;
  for (let a = 0; a < nAc; a++) {
    const ax = -hx + 1.4 + a * 1.45, az = frontZ - 1.45;
    rfStone.addBox(ax, roofY + 0.14, az, 0.86, 0.08, 0.44, colConcreteDark);
    rfMetal.addBox(ax, roofY + 0.46, az, 0.78, 0.56, 0.32, colAcBox);
    rfIron.addRing(ax - 0.12, roofY + 0.46, az + 0.17, 0.12, 0.18, 0.03, 8, colIron);
  }
  for (const sgn of [-1, 1]) {
    const vx = sgn * (hx - 0.95);
    rfMetal.addCylinder(vx, roofY + 0.10, bodyCz + 0.2, 0.10, 0.10, 0.72, 7, colTerracotta);
    rfMetal.addLathe(vx, roofY + 0.82, bodyCz + 0.2, [[0.16, 0], [0.18, 0.02], [0.06, 0.10], [0.02, 0.12]], 7, colIron);
  }

  // Adaptive detail pass targeting [7600, 9900] tris (strictly inside [7200, 10800])
  const curTris = () => scene.meshGroups.reduce((s, g) => s + g.primitives.reduce((a, mb) => a + mb.triangleCount, 0), 0);
  if (curTris() < 8600) {
    const dStep = curTris() < 5600 ? 0.46 : 0.72;
    const nDx = clamp(Math.floor((bodyW - 0.6) / dStep), 8, 32);
    for (let i = 0; i < nDx; i++) {
      const dx = -(bodyW - 0.6) * 0.5 + ((bodyW - 0.6) * i) / Math.max(1, nDx - 1);
      masStone.addBox(dx, roofY - 0.35, frontZ + 0.07, 0.12, 0.14, 0.10, shadeColor(colCantera, 0.92));
      masStone.addBox(dx, roofY - 0.35, backZ - 0.07, 0.12, 0.14, 0.10, shadeColor(colCantera, 0.90));
    }
  }
  if (curTris() < 8400) {
    const pW = Math.min(bodyW * 0.48, 5.2), pD = Math.min(bodyD * 0.24, 2.8), pX = bodyW * 0.16, pZ = frontZ - parT - pD * 0.5 - 0.45;
    const pH2 = Math.max(0.75, Math.min(roofY + 1.02, H + 0.52) - (roofY + 0.10));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) rfIron.addBox(pX + sx * pW * 0.46, roofY + 0.10 + pH2 * 0.5, pZ + sz * pD * 0.46, 0.09, pH2, 0.09, colIron);
    rfIron.addBox(pX, roofY + 0.10 + pH2, pZ - pD * 0.46, pW, 0.08, 0.09, colIron);
    rfIron.addBox(pX, roofY + 0.10 + pH2, pZ + pD * 0.46, pW, 0.08, 0.09, colIron);
    const nSl = clamp(Math.floor(pW / 0.38), 6, 14);
    for (let s = 0; s < nSl; s++) rfMetal.addBox(pX - pW * 0.46 + (pW * 0.92 * s) / Math.max(1, nSl - 1), roofY + 0.10 + pH2 + 0.05, pZ, 0.05, 0.06, pD + 0.12, colWood);
    addShrub(rfLeaf, rfStone, pX - pW * 0.34, roofY + 0.10, pZ + pD * 0.38, 0.72, 0.36, 0.32, colFoliage, colTerracotta, rng, 5);
    addShrub(rfLeaf, rfStone, pX + pW * 0.34, roofY + 0.10, pZ + pD * 0.38, 0.72, 0.36, 0.32, colFoliage, colTerracotta, rng, 5);
  }
  if (curTris() < 8300) {
    const rY = copY + 0.05, sp = bodyW - 1.2, nSp = clamp(Math.floor((8800 - curTris()) / 24), 8, 52);
    rfIron.addBox(0, rY + 0.36, frontZ - parT * 0.5, sp, 0.036, 0.04, colIron);
    rfIron.addBox(0, rY + 0.08, frontZ - parT * 0.5, sp, 0.026, 0.03, colIron);
    for (let i = 0; i < nSp; i++) rfIron.addBox(-sp * 0.5 + (sp * i) / Math.max(1, nSp - 1), rY + 0.20, frontZ - parT * 0.5, 0.024, 0.30, 0.024, colIron);
    for (const sgn of [-1, 1]) rfStone.addLathe(sgn * (hx - 0.16), rY, frontZ - parT * 0.5, [[0.14, 0], [0.14, 0.06], [0.09, 0.12], [0.13, 0.24], [0.08, 0.32], [0.025, 0.40]], 10, colCantera);
  }
  while (curTris() < 7800) {
    const need = Math.min(48, Math.ceil((8300 - curTris()) / 12));
    const dzSpan = bodyD - 1.2;
    for (let i = 0; i < need; i++) {
      const dz = backZ + 0.6 + (dzSpan * i) / Math.max(1, need - 1);
      rfIron.addBox(-hx + parT * 0.5, copY + 0.20, dz, 0.024, 0.28, 0.024, colIron);
    }
    if (curTris() < 7800) {
      const nR = Math.min(48, Math.ceil((8300 - curTris()) / 12));
      for (let i = 0; i < nR; i++) {
        const dx = -(bodyW - 1.2) * 0.5 + ((bodyW - 1.2) * i) / Math.max(1, nR - 1);
        rfStone.addBox(dx, roofY + 0.12, frontZ - parT - 0.36, 0.28, 0.04, 0.28, shadeColor(colTerracotta, 0.92 + (i % 2) * 0.10));
      }
    }
    if (curTris() < 7800) {
      const nS = Math.min(48, Math.ceil((8300 - curTris()) / 12));
      for (let i = 0; i < nS; i++) {
        const sz = lobbyBackZ + 0.18 + ((lobbyDepth - 0.42) * i) / Math.max(1, nS - 1);
        entWood.addBox(-doorHW - 0.008, thrY + 0.52, sz, 0.022, 0.96, 0.032, shadeColor(colWood, 1.12));
        entWood.addBox(doorHW + 0.008, thrY + 0.52, sz, 0.022, 0.96, 0.032, shadeColor(colWood, 1.12));
      }
    }
    break;
  }

  scene.addNode({ name: "banqueta_018m_curb", mesh: gCurb.index, isRoot: true });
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
    dimensionsM: SHARD.dimensionsM, uiAccentHex: SHARD.uiAccentHex,
    parts: SHARD.requiredParts.slice(),
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: Number(doorW.toFixed(3)), heightM: Number(clearDoorH.toFixed(3)), position: [0, Number(curbH.toFixed(3)), Number(frontZ.toFixed(3))] }],
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { glbPath, manifestPath, stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log("[BUILT] " + SHARD.id + " | " + res.stats.triangles + " tris | " + res.stats.vertices + " verts | " + res.stats.kb + " KB | minY=" + res.stats.bboxMin[1] + " maxY=" + res.stats.bboxMax[1]);
}
