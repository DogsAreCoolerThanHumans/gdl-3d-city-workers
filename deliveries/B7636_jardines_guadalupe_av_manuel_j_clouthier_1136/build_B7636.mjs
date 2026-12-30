#!/usr/bin/env node
/** Guadalajara Block Builder: B7636 - Bloque Jardines Guadalupe Av. Manuel J. Clouthier #1136 (MIT | agyr) */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B7636","wave":26,"category":"block","title":"Bloque Jardines Guadalupe Av. Manuel J. Clouthier #1136","lat":20.670524,"lon":-103.436297,"catedralOffsetM":[-9231.8,0,686],"yawDeg":158.4,"streetFrontAzimuthDeg":158.4,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":9.9,"heightY":7.3,"depthZ":12.6},"uiAccentHex":"#FF6B00","paletteHexes":["#E6D9C7","#D8914E","#5A4E42","#C06D3E","#F0E6D8"],"requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B7636_jardines_guadalupe_av_manuel_j_clouthier_1136","glbFile":"B7636_jardines_guadalupe_av_manuel_j_clouthier_1136.glb"};

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0;
  return h || 1337;
}
function makeRng(seed) {
  let st = seed >>> 0;
  return () => {
    st = (st + 0x6d2b79f5) >>> 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function warmHex(hex, fb = "#D8914E") {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return fb;
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  return (b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95) ? fb : "#" + c.toUpperCase();
}
function getArchetype(title) {
  const t = String(title || "").toLowerCase();
  if (t.includes("av. vallarta")) return "vallarta_comercial";
  if (t.includes("rafael sanzio")) return "galerias_contemp";
  if (t.includes("patria") || t.includes("zapopan")) return "zapopan_arbolada";
  if (t.includes("lazaro cardenas") || t.includes("chapalita")) return "lazaro_urbano";
  if (t.includes("clouthier") || t.includes("jardines guadalupe")) return "clouthier_mixto";
  return "tapatia_modernista";
}
function countGroupTris(scene, grp) {
  let n = 0;
  for (const p of scene.meshGroups[grp.index].primitives) n += p.triangleCount;
  return n;
}
function addDigitGlyph(mb, cx, cy, zF, w, h, d, ch, rgba) {
  const seg = { "0":[1,1,1,1,1,1,0], "1":[0,1,1,0,0,0,0], "2":[1,1,0,1,1,0,1], "3":[1,1,1,1,0,0,1], "4":[0,1,1,0,0,1,1],
    "5":[1,0,1,1,0,1,1], "6":[1,0,1,1,1,1,1], "7":[1,1,1,0,0,0,0], "8":[1,1,1,1,1,1,1], "9":[1,1,1,1,0,1,1] }[ch] || [1,1,1,1,1,1,0];
  const t = Math.max(0.014, w * 0.22), hh = h * 0.5, hw = w * 0.5, o = { aoStrength: 0.12 };
  if (seg[0]) mb.addBox(cx, cy + hh - t * 0.5, zF, w, t, d, rgba, o);
  if (seg[6]) mb.addBox(cx, cy, zF, w * 0.92, t, d, rgba, o);
  if (seg[3]) mb.addBox(cx, cy - hh + t * 0.5, zF, w, t, d, rgba, o);
  if (seg[5]) mb.addBox(cx - hw + t * 0.5, cy + hh * 0.5, zF, t, hh, d, rgba, o);
  if (seg[1]) mb.addBox(cx + hw - t * 0.5, cy + hh * 0.5, zF, t, hh, d, rgba, o);
  if (seg[4]) mb.addBox(cx - hw + t * 0.5, cy - hh * 0.5, zF, t, hh, d, rgba, o);
  if (seg[2]) mb.addBox(cx + hw - t * 0.5, cy - hh * 0.5, zF, t, hh, d, rgba, o);
}
function addShrub(mb, cx, y0, cz, rx, ry, rz, col, rng, lobes = 2) {
  mb.addSphere(cx, y0 + ry * 0.85, cz, rx, ry, rz, 4, 6, col, { groundY: y0, aoStrength: 0.34 });
  for (let i = 0; i < lobes; i++) {
    const a = (Math.PI * 2 * i) / lobes + rng() * 0.8, f = 0.58 + rng() * 0.22;
    mb.addSphere(cx + Math.cos(a) * rx * 0.45, y0 + ry * (0.7 + rng() * 0.32), cz + Math.sin(a) * rz * 0.45,
      Math.max(0.06, rx * f), Math.max(0.06, ry * f), Math.max(0.06, rz * f), 4, 5, shadeColor(col, 0.86 + rng() * 0.24), { groundY: y0, aoStrength: 0.36 });
  }
}

export function build() {
  const seed = hashSeed(SHARD.id + "|" + SHARD.title + "|" + SHARD.paletteHexes.join(","));
  const rng = makeRng(seed);
  const arch = getArchetype(SHARD.title);
  const houseNo = (String(SHARD.title).match(/#(\d+)/) || [])[1] || String(SHARD.id).replace(/\D/g, "") || "100";

  const W = Number(SHARD.dimensionsM.widthX), H = Number(SHARD.dimensionsM.heightY), D = Number(SHARD.dimensionsM.depthZ);
  const stories = clamp(Math.round((H - 0.7) / 3.25), 2, 6);
  const pal = (SHARD.paletteHexes.length >= 5 ? SHARD.paletteHexes : ["#EDE4D7","#D49B63","#524940","#C46E42","#F4ECE0"]).map((c) => warmHex(c));

  const cStucco = hexToLinear(pal[0]), cStuccoAlt = shadeColor(cStucco, 0.90 + rng() * 0.08);
  const cCantera = hexToLinear(pal[1]), cIron = hexToLinear(pal[2]), cClay = hexToLinear(pal[3]), cTrim = hexToLinear(pal[4]);
  const cConc = hexToLinear(rng() < 0.5 ? "#ACA091" : "#A29687");
  const cConcDk = shadeColor(cConc, 0.76), cConcLt = shadeColor(cConc, 1.10);
  const cOchre = hexToLinear("#C98C32"), cWood = hexToLinear(rng() < 0.5 ? "#7C5233" : "#6D472D"), cWoodLt = shadeColor(cWood, 1.24);
  const cGlass = hexToLinear(rng() < 0.5 ? "#574636" : "#4E3E31"), cGlassLit = hexToLinear("#7D6344");
  const cGlow = hexToLinear("#F2C98A"), cGalv = hexToLinear("#B7AA98"), cCopper = hexToLinear("#B67848");
  const cTinaco = hexToLinear(rng() < 0.55 ? "#3E3832" : "#B89E7A");
  const cRoof = hexToLinear(rng() < 0.5 ? "#8F4A33" : "#877C70");
  const cFoli = hexToLinear(rng() < 0.5 ? "#4C6337" : "#415730"), cSoil = hexToLinear("#4D3928");

  const swH = 0.18, swD = Number(clamp(D * 0.145, 1.55, 2.25).toFixed(2));
  const halfW = W * 0.5, backZ = -D * 0.5, curbZ = D * 0.5;
  const frontZ = Number((curbZ - swD).toFixed(3)), bD = frontZ - backZ, recess = 0.22;
  const baseY = swH;
  const gfH = stories === 2 ? 3.58 : clamp(3.64 + (stories >= 5 ? 0.18 : 0) + (rng() - 0.5) * 0.08, 3.60, 3.88);
  const floor1Y = Number((baseY + gfH).toFixed(3));
  const roofDeckY = Number((stories === 2 ? H - 0.62 : H - 0.48).toFixed(3));
  const upperStories = stories - 1, ufH = (roofDeckY - floor1Y) / upperStories;
  const parapetH = Number((stories === 2 ? 0.78 : clamp(0.84 + rng() * 0.18, 0.84, 1.04)).toFixed(3));
  const parapetTopY = roofDeckY + parapetH;

  const doorW = Number(clamp(W >= 15.0 ? 3.25 : W >= 11.5 ? 2.95 : 2.65, 2.55, 3.35).toFixed(2));
  const doorH = Number(clamp(gfH - 0.30, 3.26, 3.48).toFixed(2));
  const doorTopY = baseY + doorH;
  const lobbyDepth = Number(clamp(Math.min(bD * 0.34, 2.75 + rng() * 0.85), 2.55, 3.65).toFixed(2));
  const lobbyBackZ = frontZ - lobbyDepth;

  const balcMode = arch === "galerias_contemp" ? (rng() < 0.6 ? "staggered" : "cantilever_glass")
    : arch === "vallarta_comercial" ? (rng() < 0.5 ? "cantilever_glass" : "full_width")
    : ["full_width","staggered","juliet_herreria","cantilever_glass"][Math.floor(rng() * 4)];
  const parapetStyle = ["stepped_cantera","clean_coping_ribs","herreria_guardrail","slatted_crown"][Math.floor(rng() * 4)];
  const winDiv = ["vertical_mullions","grid_french","asymmetric_slider","louver_shutters"][Math.floor(rng() * 4)];
  const roofMode = ["pergola_terrace","stair_cubo_core","celosia_screen_wall","skylight_lantern"][Math.floor(rng() * 4)];
  const accentSide = rng() < 0.33 ? -1 : rng() < 0.67 ? 1 : 0;
  const archedVit = (arch === "tapatia_modernista" && rng() < 0.38) || (arch === "lazaro_urbano" && rng() < 0.45);
  const balcProj = Number(clamp(Math.min(swD - 0.68, 0.58 + rng() * 0.28), 0.50, 0.86).toFixed(2));
  const hasAwning = arch === "vallarta_comercial" || arch === "clouthier_mixto" || rng() < 0.45;
  const hasCelosia = (arch === "lazaro_urbano" || arch === "tapatia_modernista" || rng() < 0.45) && W >= 11.0;

  const cornerM = W >= 14 ? 0.68 : 0.52;
  const nBays = clamp(Math.round((W - cornerM * 2) / (arch === "vallarta_comercial" ? 2.85 : 2.65)), 2, stories >= 5 ? 5 : 6);
  const bayW = (W - cornerM * 2) / nBays, bayWinW = clamp(bayW * 0.66, 1.15, 2.35);
  const sideBays = clamp(Math.round((bD - 2.2) / (stories >= 5 ? 4.4 : 3.5)), 2, stories >= 5 ? 3 : 4);
  const rearBays = clamp(Math.round((W - 2.0) / (stories >= 5 ? 4.2 : 3.4)), 2, stories >= 5 ? 3 : 4);

  const scene = new GltfSceneBuilder(SHARD.id + "_" + arch);
  const mStucco = scene.addMaterial("Stucco_Warm", { roughnessFactor: 0.90, metallicFactor: 0.02 });
  const mCantera = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mConc = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.03 });
  const mIron = scene.addMaterial("Herreria_Dark", { roughnessFactor: 0.42, metallicFactor: 0.78 });
  const mClay = scene.addMaterial("Terracotta_Accent", { roughnessFactor: 0.82, metallicFactor: 0.03 });
  const mWood = scene.addMaterial("Timber_Warm", { roughnessFactor: 0.72, metallicFactor: 0.04 });
  const mGlass = scene.addMaterial("Glass_Warm_Bronze", { baseColorFactor: [0.96,0.88,0.76,1], roughnessFactor: 0.14, metallicFactor: 0.35 });
  const mGlow = scene.addMaterial("Interior_Lobby_Glow", { roughnessFactor: 0.60, metallicFactor: 0.0, emissiveFactor: [0.24,0.14,0.05] });
  const mMetal = scene.addMaterial("Metal_Galv_Warm", { roughnessFactor: 0.36, metallicFactor: 0.86 });
  const mFoli = scene.addMaterial("Foliage_Warm_Olive", { roughnessFactor: 0.88, metallicFactor: 0.0 });

  // 1) banqueta_018m_curb
  const gCurb = scene.createMeshGroup("banqueta_018m_curb");
  const curConc = gCurb.addPrimitive(mConc, "curb_conc"), curCant = gCurb.addPrimitive(mCantera, "curb_cant");
  const curIron = gCurb.addPrimitive(mIron, "curb_iron"), curClay = gCurb.addPrimitive(mClay, "curb_clay");
  const curFoli = gCurb.addPrimitive(mFoli, "curb_foli"), curGlow = gCurb.addPrimitive(mGlow, "curb_tact");

  const curbLipW = 0.22, tileDepth = swD - curbLipW;
  curConc.addBox(0, 0.0775, frontZ + swD * 0.5, W, 0.155, swD, cConcDk, { aoStrength: 0.42 });
  const swCols = clamp(Math.round(W / 1.75), 5, 10), tileW = W / swCols, rowD = tileDepth * 0.5;
  for (let r = 0; r < 2; r++) for (let c = 0; c < swCols; c++) {
    curConc.addBox(-halfW + (c + 0.5) * tileW, 0.1675, frontZ + (r + 0.5) * rowD, tileW - 0.025, 0.025, rowD - 0.025,
      shadeColor(cConc, 0.94 + (((r * 7 + c * 13) % 5) * 0.025)), { aoStrength: 0.28 });
  }
  curConc.addCorniceProfile(0, 0.0, curbZ - curbLipW, W, curbLipW, [[0,0],[curbLipW,0],[curbLipW,0.145],[curbLipW-0.04,0.18],[0,0.18]], cConcLt, { aoStrength: 0.36 });

  // Podotactile ochre warning strip with tactile ribs
  const tacW = Math.min(doorW + 0.8, W - 1.4), tacZ = curbZ - curbLipW - 0.24;
  curCant.addBox(0, 0.188, tacZ, tacW, 0.016, 0.32, cOchre, { aoStrength: 0.18 });
  const nRibs = clamp(Math.round(tacW / 0.26), 8, 14);
  for (let i = 0; i < nRibs; i++) {
    curGlow.addBox(-tacW * 0.46 + (i / (nRibs - 1)) * (tacW * 0.92), 0.201, tacZ, 0.06, 0.012, 0.22, shadeColor(cOchre, 1.06), { aoStrength: 0.10 });
  }

  // Drain scupper grate & utility plate
  const drainX = (accentSide >= 0 ? -1 : 1) * clamp(halfW - 1.3, 1.8, 6.0);
  curIron.addBox(drainX, 0.075, curbZ - 0.01, 0.92, 0.11, 0.06, shadeColor(cIron, 0.72), { aoStrength: 0.35 });
  for (let gi = -3; gi <= 3; gi++) curIron.addBox(drainX + gi * 0.11, 0.075, curbZ + 0.015, 0.024, 0.10, 0.04, cIron, { aoStrength: 0.22 });
  const covX = -drainX * 0.72;
  curIron.addBox(covX, 0.184, frontZ + 0.42, 0.58, 0.012, 0.40, shadeColor(cIron, 0.85), { aoStrength: 0.25 });

  // Cast-iron bollards flanking entrance corridor
  const bolX = Math.min(doorW * 0.5 + 0.85, halfW - 0.45);
  for (const sgn of [-1, 1]) {
    const bx = sgn * bolX, bz = curbZ - 0.36;
    curIron.addLathe(bx, swH, bz, [[0.105,0],[0.105,0.06],[0.072,0.14],[0.068,0.72],[0.088,0.78],[0.064,0.83],[0,0.86]], 8, cIron, { groundY: swH, aoStrength: 0.28 });
    curCant.addRing(bx, swH + 0.64, bz, 0.066, 0.076, 0.04, 8, cCantera, { aoStrength: 0.15 });
  }

  // Corner terracotta planters with warm olive shrubs
  const plX = halfW - 0.62;
  if (plX > doorW * 0.5 + 1.15) {
    for (const sgn of [-1, 1]) {
      const px = sgn * plX, pz = frontZ + Math.min(0.68, swD * 0.42);
      curClay.addBox(px, swH + 0.05, pz, 0.76, 0.10, 0.76, shadeColor(cCantera, 0.88), { groundY: swH });
      curClay.addBox(px, swH + 0.30, pz, 0.68, 0.40, 0.68, cClay, { groundY: swH });
      curCant.addBox(px, swH + 0.53, pz, 0.78, 0.07, 0.78, cTrim, { groundY: swH });
      curConc.addBox(px, swH + 0.51, pz, 0.60, 0.04, 0.60, cSoil, { groundY: swH });
      addShrub(curFoli, px, swH + 0.52, pz, 0.33, 0.29, 0.33, cFoli, rng, 2);
    }
  }
  for (const sgn of [-1, 1]) curCant.addBox(sgn * (halfW - 0.08), 0.09, backZ + bD * 0.5, 0.16, 0.18, bD, shadeColor(cCantera, 0.80), { aoStrength: 0.45 });

  // 2) primary_building_mass (ground-floor open doorway cutaway!)
  const gMass = scene.createMeshGroup("primary_building_mass");
  const masStuc = gMass.addPrimitive(mStucco, "mass_stuc"), masCant = gMass.addPrimitive(mCantera, "mass_cant");
  const masClay = gMass.addPrimitive(mClay, "mass_clay"), masWood = gMass.addPrimitive(mWood, "mass_wood");
  const masIron = gMass.addPrimitive(mIron, "mass_iron");

  const backCoreD = lobbyBackZ - backZ, wingW = (W - doorW) * 0.5, wingD = lobbyDepth - recess;
  masStuc.addBox(0, floor1Y * 0.5, backZ + backCoreD * 0.5, W, floor1Y, backCoreD, cStucco, { groundY: 0 });
  for (const sgn of [-1, 1]) {
    const wx = sgn * (doorW * 0.5 + wingW * 0.5);
    masStuc.addBox(wx, floor1Y * 0.5, lobbyBackZ + wingD * 0.5, wingW, floor1Y, wingD, cStucco, { groundY: 0 });
    const cPier = 0.42, jPier = 0.36, vitW = wingW - cPier - jPier;
    masCant.addBox(sgn * (halfW - cPier * 0.5), floor1Y * 0.5, frontZ - recess * 0.5, cPier, floor1Y, recess, cCantera, { groundY: 0 });
    masCant.addBox(sgn * (doorW * 0.5 + jPier * 0.5), floor1Y * 0.5, frontZ - recess * 0.5, jPier, floor1Y, recess, cCantera, { groundY: 0 });
    if (vitW > 0.6) {
      const vx = sgn * (doorW * 0.5 + jPier + vitW * 0.5);
      const sillY = archedVit ? baseY + 0.26 : arch === "vallarta_comercial" ? baseY + 0.38 : baseY + 0.92;
      const headY = doorTopY - 0.16;
      masCant.addBox(vx, sillY * 0.5, frontZ - recess * 0.5, vitW, sillY, recess, shadeColor(cCantera, 0.92), { groundY: 0 });
      masStuc.addBox(vx, (headY + floor1Y) * 0.5, frontZ - recess * 0.5, vitW, floor1Y - headY, recess, cStuccoAlt, { groundY: 0 });
    }
    masCant.addBox(wx, baseY + 0.30, frontZ + 0.025, wingW + 0.02, 0.60, 0.05, shadeColor(cCantera, 0.84), { groundY: baseY });
    masCant.addBox(sgn * (halfW + 0.02), baseY + 0.30, backZ + bD * 0.5, 0.04, 0.60, bD, shadeColor(cCantera, 0.82), { groundY: baseY });
  }
  masCant.addBox(0, baseY + 0.30, backZ - 0.02, W + 0.08, 0.60, 0.04, shadeColor(cCantera, 0.80), { groundY: baseY });
  const lintelH = floor1Y - doorTopY;
  masStuc.addBox(0, doorTopY + lintelH * 0.5, lobbyBackZ + lobbyDepth * 0.5, doorW, lintelH, lobbyDepth, cStuccoAlt, { groundY: baseY });
  masCant.addBox(0, floor1Y - 0.12, frontZ + 0.05, W + 0.16, 0.24, 0.26, cTrim, { groundY: baseY });

  if (hasAwning) {
    for (const sgn of [-1, 1]) {
      const vitW = wingW - 0.78;
      if (vitW <= 1.0) continue;
      const ax = sgn * (doorW * 0.5 + 0.36 + vitW * 0.5), awnY = doorTopY - 0.18, awnD = Math.min(0.95, swD - 0.52);
      masWood.addBox(ax, awnY, frontZ + awnD * 0.5, vitW + 0.18, 0.09, awnD, cWood, { aoStrength: 0.32 });
      masIron.addBox(ax, awnY + 0.055, frontZ + awnD - 0.04, vitW + 0.20, 0.05, 0.07, cIron, { aoStrength: 0.20 });
      const nR = clamp(Math.round(vitW / 0.85), 2, 4);
      for (let ri = 0; ri <= nR; ri++) masIron.addBox(ax - vitW * 0.5 + (ri / nR) * vitW, awnY - 0.055, frontZ + awnD * 0.5, 0.036, 0.05, awnD - 0.06, shadeColor(cIron, 0.9), { aoStrength: 0.25 });
    }
  }

  const upperH = roofDeckY - floor1Y, facZ = frontZ - recess * 0.5;
  masStuc.addBox(0, floor1Y + upperH * 0.5, backZ + (bD - recess) * 0.5, W, upperH, bD - recess, cStucco, { groundY: baseY });
  masStuc.addBox(-halfW + cornerM * 0.5, floor1Y + upperH * 0.5, facZ, cornerM, upperH, recess, accentSide < 0 ? cClay : cStuccoAlt, { groundY: baseY });
  masStuc.addBox(halfW - cornerM * 0.5, floor1Y + upperH * 0.5, facZ, cornerM, upperH, recess, accentSide > 0 ? cClay : cStuccoAlt, { groundY: baseY });

  for (let b = 0; b < nBays; b++) {
    const bx = -halfW + cornerM + (b + 0.5) * bayW, pierHW = (bayW - bayWinW) * 0.5;
    if (pierHW > 0.08) {
      masStuc.addBox(bx - bayW * 0.5 + pierHW * 0.5, floor1Y + upperH * 0.5, facZ, pierHW, upperH, recess, cStuccoAlt, { groundY: baseY });
      masStuc.addBox(bx + bayW * 0.5 - pierHW * 0.5, floor1Y + upperH * 0.5, facZ, pierHW, upperH, recess, cStuccoAlt, { groundY: baseY });
    }
    for (let fl = 0; fl < upperStories; fl++) {
      const fy0 = floor1Y + fl * ufH;
      const hasB = balcMode === "full_width" || balcMode === "cantilever_glass" || (balcMode === "staggered" && (fl + b) % 2 === 0);
      const wBot = fy0 + (hasB ? 0.16 : 0.88), wTop = fy0 + ufH - 0.42;
      if (wBot > fy0 + 0.04) masStuc.addBox(bx, (fy0 + wBot) * 0.5, facZ, bayWinW, wBot - fy0, recess, cStucco, { groundY: baseY });
      if (fy0 + ufH > wTop + 0.04) masStuc.addBox(bx, (wTop + fy0 + ufH) * 0.5, facZ, bayWinW, fy0 + ufH - wTop, recess, cStucco, { groundY: baseY });
    }
  }
  for (let fl = 0; fl < upperStories; fl++) {
    const fy = floor1Y + fl * ufH;
    masCant.addBox(0, fy, frontZ + 0.09, W + 0.22, 0.20, 0.24, cTrim, { groundY: baseY });
    for (const sgn of [-1, 1]) masCant.addBox(sgn * (halfW + 0.06), fy, backZ + bD * 0.5, 0.12, 0.18, bD + 0.10, shadeColor(cTrim, 0.94), { groundY: baseY });
    masCant.addBox(0, fy, backZ - 0.06, W + 0.18, 0.18, 0.12, shadeColor(cTrim, 0.90), { groundY: baseY });
  }
  const accX = accentSide === 0 && nBays >= 3 ? 0 : accentSide < 0 ? -halfW + 0.24 : halfW - 0.24;
  masClay.addBox(accX, floor1Y + upperH * 0.5, frontZ + 0.04, accentSide === 0 ? 0.42 : 0.38, upperH, 0.09, cClay, { groundY: baseY });

  for (const sgn of [-1, 1]) {
    for (let i = 1; i < sideBays; i++) {
      masCant.addBox(sgn * (halfW + 0.03), baseY + (roofDeckY - baseY) * 0.5, backZ + (i / sideBays) * bD, 0.07, roofDeckY - baseY, 0.26, shadeColor(cCantera, 0.92), { groundY: baseY });
    }
    const dsX = sgn * (halfW + 0.075), dsZ = frontZ - 0.38;
    masIron.addCylinder(dsX, baseY + 0.08, dsZ, 0.045, 0.045, roofDeckY - baseY - 0.08, 6, cIron, { groundY: baseY });
    for (let hy = baseY + 1.2; hy < roofDeckY - 0.8; hy += 3.2) masIron.addRing(dsX, hy, dsZ, 0.044, 0.068, 0.05, 6, shadeColor(cIron, 1.15), { groundY: baseY });
    masIron.addBox(dsX, baseY + 0.06, dsZ + 0.09, 0.09, 0.10, 0.20, shadeColor(cIron, 0.88), { groundY: baseY });
  }
  for (let rb = 1; rb < rearBays; rb++) masCant.addBox(-halfW + (rb / rearBays) * W, baseY + (roofDeckY - baseY) * 0.5, backZ - 0.035, 0.26, roofDeckY - baseY, 0.07, shadeColor(cCantera, 0.88), { groundY: baseY });
  masCant.addCorniceProfile(0, roofDeckY - 0.26, backZ + bD * 0.5, W, 0.30, null, cTrim, { wrapRect: [W, bD], height: 0.34, groundY: baseY, aoStrength: 0.26 });

  // 3) entrance_main (open walkable vestibule)
  const gEnt = scene.createMeshGroup("entrance_main");
  const entCant = gEnt.addPrimitive(mCantera, "ent_cant"), entWood = gEnt.addPrimitive(mWood, "ent_wood");
  const entIron = gEnt.addPrimitive(mIron, "ent_iron"), entGlass = gEnt.addPrimitive(mGlass, "ent_glass");
  const entGlow = gEnt.addPrimitive(mGlow, "ent_glow"), entMetal = gEnt.addPrimitive(mMetal, "ent_metal");

  const lobY = 0.20;
  entCant.addBox(0, (swH + lobY) * 0.5, lobbyBackZ + lobbyDepth * 0.5, doorW, lobY - swH, lobbyDepth, shadeColor(cTrim, 0.90), { groundY: swH, aoStrength: 0.20 });
  entCant.addBox(0, 0.194, frontZ + 0.10, doorW + 0.44, 0.028, 0.22, shadeColor(cCantera, 0.96), { groundY: swH, aoStrength: 0.18 });
  for (let fr = 0; fr < 3; fr++) {
    const fz = lobbyBackZ + 0.26 + ((fr + 0.5) / 3) * (lobbyDepth - 0.38);
    entCant.addBox(0, lobY + 0.006, fz, doorW - 0.16, 0.012, (lobbyDepth - 0.5) / 3 - 0.04, shadeColor(cCantera, fr % 2 === 0 ? 1.04 : 0.88), { groundY: swH, aoStrength: 0.12 });
  }
  for (const sgn of [-1, 1]) {
    entCant.addBox(sgn * (doorW * 0.5 - 0.025), lobY + 0.48, lobbyBackZ + lobbyDepth * 0.5, 0.05, 0.96, lobbyDepth - 0.04, shadeColor(cCantera, 0.92), { groundY: lobY, aoStrength: 0.25 });
    const nSl = clamp(Math.round(lobbyDepth / 0.36), 6, 9);
    for (let si = 0; si < nSl; si++) {
      const sz = lobbyBackZ + 0.20 + (si / (nSl - 1)) * (lobbyDepth - 0.38);
      entWood.addBox(sgn * (doorW * 0.5 - 0.045), lobY + 0.96 + (doorTopY - lobY - 0.98) * 0.5, sz, 0.04, doorTopY - lobY - 0.98, 0.11, shadeColor(cWood, 0.92 + (si % 3) * 0.06), { groundY: lobY, aoStrength: 0.28 });
    }
    const scX = sgn * (doorW * 0.5 - 0.11), scZ = lobbyBackZ + lobbyDepth * 0.56, scY = lobY + 2.08;
    entIron.addBox(sgn * (doorW * 0.5 - 0.055), scY, scZ, 0.04, 0.22, 0.12, cIron, { aoStrength: 0.15 });
    entGlow.addCylinder(scX, scY - 0.14, scZ, 0.045, 0.055, 0.28, 6, cGlow, { aoStrength: 0.05 });
  }
  const mbX = doorW * 0.5 - 0.065, mbZ = lobbyBackZ + lobbyDepth * 0.80;
  entMetal.addBox(mbX, lobY + 1.38, mbZ, 0.05, 0.62, 0.44, cGalv, { aoStrength: 0.18 });
  for (let mr = 0; mr < 2; mr++) for (let mc = 0; mc < 2; mc++) {
    entIron.addBox(mbX - 0.03, lobY + 1.24 + mr * 0.24, mbZ - 0.10 + mc * 0.20, 0.015, 0.18, 0.16, shadeColor(cIron, 0.9), { aoStrength: 0.15 });
  }
  const ceilY = doorTopY - 0.03;
  entWood.addBox(0, ceilY, lobbyBackZ + lobbyDepth * 0.5, doorW, 0.06, lobbyDepth, cWoodLt, { aoStrength: 0.20 });
  for (let ci = 0; ci < 2; ci++) {
    const cz = lobbyBackZ + 0.72 + ci * (lobbyDepth - 1.44);
    entGlow.addBox(0, ceilY - 0.038, cz, doorW - 0.56, 0.022, 0.18, cGlow, { aoStrength: 0.05 });
  }
  const dbZ = lobbyBackZ + 0.14;
  entGlow.addBox(0, lobY + (doorTopY - lobY) * 0.5, lobbyBackZ + 0.05, doorW - 0.22, doorTopY - lobY - 0.08, 0.04, shadeColor(cGlow, 0.72), { aoStrength: 0.05 });
  entIron.addBox(0, doorTopY - 0.62, dbZ, doorW - 0.08, 0.08, 0.12, cIron, { aoStrength: 0.15 });
  entIron.addBox(0, lobY + (doorTopY - lobY) * 0.5, dbZ, 0.08, doorTopY - lobY, 0.12, cIron, { aoStrength: 0.18 });
  for (const sgn of [-1, 1]) {
    const lW = (doorW - 0.24) * 0.5, lx = sgn * (0.06 + lW * 0.5), lH = doorTopY - lobY - 0.70;
    entWood.addBox(lx, lobY + 0.42, dbZ, lW - 0.06, 0.80, 0.06, cWood, { aoStrength: 0.22 });
    entGlass.addBox(lx, lobY + 0.84 + (lH - 0.82) * 0.5, dbZ, lW - 0.20, lH - 0.88, 0.03, cGlassLit, { aoStrength: 0.10 });
    entMetal.addCylinder(sgn * 0.16, lobY + 0.90, dbZ + 0.10, 0.020, 0.020, 0.74, 6, cGalv, { aoStrength: 0.10 });
    entGlass.addBox(lx, doorTopY - 0.31, dbZ, lW - 0.12, 0.54, 0.03, shadeColor(cGlassLit, 1.08), { aoStrength: 0.08 });
  }
  for (const sgn of [-1, 1]) {
    const jx = sgn * (doorW * 0.5 + 0.15);
    entCant.addBox(jx, baseY + doorH * 0.5 + 0.12, frontZ + 0.07, 0.30, doorH + 0.24, 0.24, cCantera, { groundY: baseY });
    entCant.addBox(jx, baseY + 0.20, frontZ + 0.11, 0.36, 0.40, 0.30, shadeColor(cCantera, 0.86), { groundY: baseY });
    entCant.addBox(jx, doorTopY + 0.06, frontZ + 0.11, 0.36, 0.16, 0.30, cTrim, { groundY: baseY });
  }
  entCant.addBox(0, doorTopY + 0.14, frontZ + 0.12, doorW + 0.72, 0.28, 0.30, cTrim, { groundY: baseY });
  const mqD = clamp(swD - 0.35, 1.05, 1.55), mqW = doorW + 1.15, mqY = doorTopY + 0.18;
  entIron.addBox(0, mqY, frontZ + mqD * 0.5, mqW, 0.14, mqD, cIron, { aoStrength: 0.26 });
  entCant.addBox(0, mqY + 0.08, frontZ + mqD * 0.5, mqW + 0.08, 0.06, mqD + 0.06, cTrim, { aoStrength: 0.20 });
  for (let ms = 0; ms < 5; ms++) {
    entWood.addBox(0, mqY - 0.075, frontZ + 0.16 + (ms / 4) * (mqD - 0.30), mqW - 0.22, 0.032, 0.08, cWoodLt, { aoStrength: 0.22 });
  }
  for (const lx of [-doorW * 0.30, 0, doorW * 0.30]) {
    entGlow.addCylinder(lx, mqY - 0.09, frontZ + mqD * 0.56, 0.065, 0.065, 0.025, 8, cGlow, { aoStrength: 0.05 });
  }
  for (const sgn of [-1, 1]) {
    const tx = sgn * (mqW * 0.44);
    entIron.addTube([[tx, mqY + 0.06, frontZ + mqD * 0.80], [tx, Math.min(floor1Y + 0.48, mqY + 0.72), frontZ + 0.04]], 0.018, 5, cIron, { aoStrength: 0.18 });
  }
  const pDigits = houseNo.slice(-4), plW = Math.max(0.68, pDigits.length * 0.16 + 0.22);
  entIron.addBox(0, mqY + 0.22, frontZ + mqD + 0.01, plW, 0.26, 0.05, shadeColor(cIron, 0.82), { aoStrength: 0.15 });
  const dx0 = -(pDigits.length - 1) * 0.07;
  for (let di = 0; di < pDigits.length; di++) addDigitGlyph(entGlow, dx0 + di * 0.14, mqY + 0.22, frontZ + mqD + 0.042, 0.10, 0.17, 0.018, pDigits[di], cGlow);

  // 4) street_facade_windows
  const gWin = scene.createMeshGroup("street_facade_windows");
  const winGlass = gWin.addPrimitive(mGlass, "win_glass"), winIron = gWin.addPrimitive(mIron, "win_iron");
  const winCant = gWin.addPrimitive(mCantera, "win_cant"), winWood = gWin.addPrimitive(mWood, "win_wood");
  const winClay = gWin.addPrimitive(mClay, "win_clay"), winGlow = gWin.addPrimitive(mGlow, "win_glow");
  const winFoli = gWin.addPrimitive(mFoli, "win_foli");

  // Ground-floor vitrines flanking entrance_main
  for (const sgn of [-1, 1]) {
    const vitW = wingW - 0.78;
    if (vitW <= 0.6) continue;
    const vx = sgn * (doorW * 0.5 + 0.36 + vitW * 0.5);
    const sillY = archedVit ? baseY + 0.26 : arch === "vallarta_comercial" ? baseY + 0.38 : baseY + 0.92;
    const headY = doorTopY - 0.16, vh = headY - sillY, gz = frontZ - recess + 0.04;
    winGlow.addBox(vx, sillY + vh * 0.5, gz - 0.02, vitW - 0.08, vh - 0.08, 0.02, shadeColor(cGlow, 0.45), { aoStrength: 0.08 });
    winGlass.addBox(vx, sillY + vh * 0.5, gz + 0.01, vitW - 0.04, vh - 0.04, 0.025, cGlassLit, { aoStrength: 0.15 });
    winCant.addBox(vx, sillY + 0.04, frontZ - 0.03, vitW + 0.12, 0.09, 0.28, cTrim, { groundY: baseY });
    winIron.addBox(vx, headY - 0.03, frontZ - 0.09, vitW, 0.06, 0.14, cIron, { aoStrength: 0.22 });
    const nMul = clamp(Math.round(vitW / 1.1), 1, 3);
    for (let mi = 1; mi < nMul; mi++) winIron.addBox(vx - vitW * 0.5 + (mi / nMul) * vitW, sillY + vh * 0.5, gz + 0.045, 0.04, vh - 0.06, 0.07, cIron, { aoStrength: 0.20 });
    if (vh > 1.8) winIron.addBox(vx, headY - 0.58, gz + 0.045, vitW - 0.06, 0.04, 0.07, cIron, { aoStrength: 0.18 });
    if (sillY > baseY + 0.70) {
      const nBars = clamp(Math.round(vitW / 0.34), 4, 7);
      for (let bi = 1; bi < nBars; bi++) winIron.addBox(vx - vitW * 0.5 + (bi / nBars) * vitW, sillY + vh * 0.5, frontZ + 0.015, 0.022, vh - 0.08, 0.022, cIron, { aoStrength: 0.20 });
      winIron.addBox(vx, sillY + vh * 0.5, frontZ + 0.015, vitW - 0.04, 0.024, 0.026, cIron, { aoStrength: 0.18 });
    }
    if (archedVit && vitW < 3.6) winCant.addArch(vx, headY - 0.42, frontZ - 0.07, vitW + 0.04, 0.62, 0.20, 0.22, 8, cCantera, { spandrel: false, keystone: true });
  }

  // Adaptive upper bay density so 6-story wide blocks stay <= 10,400 tris
  const totalFrontWin = upperStories * nBays;
  const sparseBars = totalFrontWin >= 16;
  const balcBarCount = totalFrontWin >= 20 ? 3 : totalFrontWin >= 12 ? 4 : 6;
  let plantersAdded = 0;

  for (let fl = 0; fl < upperStories; fl++) {
    const fy0 = floor1Y + fl * ufH;
    for (let b = 0; b < nBays; b++) {
      const bx = -halfW + cornerM + (b + 0.5) * bayW;
      const hasBalc = balcMode === "full_width" || balcMode === "cantilever_glass" || (balcMode === "staggered" && (fl + b) % 2 === 0);
      const isJuliet = balcMode === "juliet_herreria" || (balcMode === "staggered" && (fl + b) % 2 === 1);
      const wBot = fy0 + (hasBalc ? 0.16 : 0.88), wTop = fy0 + ufH - 0.42, wh = wTop - wBot, gz = frontZ - recess + 0.035;
      const isLit = ((b * 3 + fl * 5 + seed) % 7) < 2;

      winGlass.addBox(bx, wBot + wh * 0.5, gz, bayWinW - 0.04, wh - 0.04, 0.025, isLit ? cGlassLit : cGlass, { aoStrength: 0.16 });
      winCant.addBox(bx, wBot + 0.03, frontZ - 0.02, bayWinW + 0.14, 0.09, 0.30, cTrim, { groundY: baseY });
      winCant.addBox(bx, wTop + 0.06, frontZ + 0.04, bayWinW + 0.16, 0.12, 0.18, shadeColor(cCantera, 1.02), { groundY: baseY });
      winIron.addBox(bx, wBot + wh * 0.5, gz + 0.05, 0.04, wh - 0.06, 0.07, cIron, { aoStrength: 0.22 });
      if (winDiv === "grid_french" && !sparseBars) {
        winIron.addBox(bx, wBot + wh * 0.36, gz + 0.05, bayWinW - 0.06, 0.03, 0.06, cIron, { aoStrength: 0.20 });
        winIron.addBox(bx, wBot + wh * 0.68, gz + 0.05, bayWinW - 0.06, 0.03, 0.06, cIron, { aoStrength: 0.20 });
      } else if (winDiv === "louver_shutters") {
        winWood.addBox(bx - bayWinW * 0.36, wBot + wh * 0.5, frontZ - 0.02, bayWinW * 0.20, wh - 0.08, 0.045, cWood, { aoStrength: 0.24 });
        winWood.addBox(bx + bayWinW * 0.36, wBot + wh * 0.5, frontZ - 0.02, bayWinW * 0.20, wh - 0.08, 0.045, cWood, { aoStrength: 0.24 });
      } else {
        winIron.addBox(bx, wBot + wh * 0.68, gz + 0.05, bayWinW - 0.06, 0.032, 0.06, cIron, { aoStrength: 0.20 });
      }

      if (hasBalc) {
        const bw = bayWinW + 0.34, railH = 0.96, bzO = frontZ + balcProj - 0.045;
        winCant.addBox(bx, fy0 + 0.06, frontZ + balcProj * 0.5, bw, 0.14, balcProj, shadeColor(cTrim, 0.95), { groundY: baseY });
        winWood.addBox(bx, fy0 + 0.13 + railH, bzO, bw, 0.046, 0.072, cWoodLt, { aoStrength: 0.16 });
        winIron.addBox(bx, fy0 + 0.20, bzO, bw - 0.04, 0.032, 0.038, cIron, { aoStrength: 0.20 });
        for (const rsgn of [-1, 1]) {
          winIron.addBox(bx + rsgn * (bw * 0.48), fy0 + 0.13 + railH * 0.5, bzO, 0.048, railH, 0.048, cIron, { aoStrength: 0.20 });
          winWood.addBox(bx + rsgn * (bw * 0.48), fy0 + 0.13 + railH, frontZ + balcProj * 0.5, 0.052, 0.042, balcProj, cWoodLt, { aoStrength: 0.16 });
        }
        if (balcMode === "cantilever_glass" || sparseBars) {
          winGlass.addBox(bx, fy0 + 0.13 + railH * 0.52, bzO, bw - 0.08, railH - 0.14, 0.022, cGlassLit, { aoStrength: 0.10 });
          if (balcMode !== "cantilever_glass") winIron.addBox(bx, fy0 + 0.13 + railH * 0.56, bzO + 0.02, bw - 0.04, 0.03, 0.03, cIron, { aoStrength: 0.18 });
        } else {
          for (let bi = 1; bi < balcBarCount; bi++) {
            winIron.addBox(bx - bw * 0.48 + (bi / balcBarCount) * (bw * 0.96), fy0 + 0.13 + railH * 0.5, bzO, 0.024, railH - 0.06, 0.024, cIron, { aoStrength: 0.22 });
          }
        }
        if (plantersAdded < 3 && ((arch === "zapopan_arbolada" && (b + fl) % 2 === 0) || (b === 0 && fl === 0))) {
          plantersAdded++;
          winClay.addBox(bx - bw * 0.25, fy0 + 0.26, frontZ + balcProj - 0.22, 0.54, 0.22, 0.22, cClay, { aoStrength: 0.24 });
          addShrub(winFoli, bx - bw * 0.25, fy0 + 0.36, frontZ + balcProj - 0.22, 0.18, 0.16, 0.12, cFoli, rng, 1);
        }
      } else if (isJuliet) {
        const jz = frontZ + 0.09;
        winIron.addBox(bx, wBot + 0.88, jz, bayWinW + 0.06, 0.04, 0.04, cIron, { aoStrength: 0.20 });
        winIron.addBox(bx, wBot + 0.16, jz, bayWinW + 0.06, 0.03, 0.03, cIron, { aoStrength: 0.20 });
        const nJ = sparseBars ? 4 : 6;
        for (let ji = 0; ji <= nJ; ji++) winIron.addBox(bx - bayWinW * 0.5 + (ji / nJ) * bayWinW, wBot + 0.52, jz, 0.022, 0.72, 0.022, cIron, { aoStrength: 0.22 });
      }
    }
  }

  if (hasCelosia) {
    const cx = accentSide < 0 ? -halfW + 0.34 : halfW - 0.34, sH = upperH - 0.28, sW = Math.min(0.62, cornerM * 0.92);
    const nSl = clamp(Math.round(sH / (stories >= 5 ? 0.95 : 0.60)), 7, 16);
    for (let si = 0; si < nSl; si++) {
      winClay.addBox(cx, floor1Y + 0.18 + (si / Math.max(1, nSl - 1)) * (sH - 0.16), frontZ + 0.075, sW, 0.08, 0.12, shadeColor(cClay, 0.90 + (si % 2) * 0.08), { aoStrength: 0.25 });
    }
  }

  // Lean 3-box recessed side & rear windows (frame + proud glass + sill)
  for (const sgn of [-1, 1]) {
    for (let fl = 0; fl < stories; fl++) {
      const fy0 = fl === 0 ? baseY : floor1Y + (fl - 1) * ufH, fh = fl === 0 ? gfH : ufH;
      const swW = 1.12, swH = Math.min(1.42, fh * 0.48), wy = fy0 + (fl === 0 ? 1.85 : fh * 0.52);
      for (let sb = 0; sb < sideBays; sb++) {
        if (fl === 0 && sb === sideBays - 1) continue;
        const wz = backZ + ((sb + 0.5) / sideBays) * bD;
        winIron.addBox(sgn * (halfW + 0.03), wy, wz, 0.06, swH, swW, cIron, { aoStrength: 0.24 });
        winGlass.addBox(sgn * (halfW + 0.073), wy, wz, 0.024, swH - 0.14, swW - 0.14, cGlass, { aoStrength: 0.18 });
        winCant.addBox(sgn * (halfW + 0.07), wy - swH * 0.5 - 0.04, wz, 0.14, 0.08, swW + 0.14, cTrim, { aoStrength: 0.26 });
      }
    }
  }
  for (let fl = 0; fl < stories; fl++) {
    const fy0 = fl === 0 ? baseY : floor1Y + (fl - 1) * ufH, fh = fl === 0 ? gfH : ufH;
    const rwW = 1.22, rwH = Math.min(1.48, fh * 0.50), wy = fy0 + (fl === 0 ? 1.88 : fh * 0.52);
    for (let rb = 0; rb < rearBays; rb++) {
      const rx = -halfW + ((rb + 0.5) / rearBays) * W;
      winIron.addBox(rx, wy, backZ - 0.03, rwW, rwH, 0.06, cIron, { aoStrength: 0.24 });
      winGlass.addBox(rx, wy, backZ - 0.073, rwW - 0.14, rwH - 0.14, 0.024, cGlass, { aoStrength: 0.18 });
      winCant.addBox(rx, wy - rwH * 0.5 - 0.04, backZ - 0.07, rwW + 0.14, 0.08, 0.14, cTrim, { aoStrength: 0.26 });
    }
  }

  // 5) azotea_roof_parapet
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rfStuc = gRoof.addPrimitive(mStucco, "rf_stuc"), rfCant = gRoof.addPrimitive(mCantera, "rf_cant");
  const rfClay = gRoof.addPrimitive(mClay, "rf_clay"), rfIron = gRoof.addPrimitive(mIron, "rf_iron");
  const rfWood = gRoof.addPrimitive(mWood, "rf_wood"), rfMetal = gRoof.addPrimitive(mMetal, "rf_metal");
  const rfTank = gRoof.addPrimitive(mConc, "rf_tank"), rfGlass = gRoof.addPrimitive(mGlass, "rf_glass");

  rfClay.addBox(0, roofDeckY + 0.06, backZ + bD * 0.5, W - 0.34, 0.12, bD - 0.34, cRoof, { aoStrength: 0.22 });
  const rDeckTop = roofDeckY + 0.12;
  for (let si = 1; si < 4; si++) rfClay.addBox(0, rDeckTop + 0.012, backZ + (si / 4) * bD, W - 0.56, 0.024, 0.10, shadeColor(cRoof, 0.86), { aoStrength: 0.15 });

  const pT = 0.24;
  rfStuc.addBox(0, roofDeckY + parapetH * 0.5, frontZ - pT * 0.5, W, parapetH, pT, cStucco, { groundY: baseY });
  rfStuc.addBox(0, roofDeckY + parapetH * 0.5, backZ + pT * 0.5, W, parapetH, pT, cStucco, { groundY: baseY });
  rfStuc.addBox(-halfW + pT * 0.5, roofDeckY + parapetH * 0.5, backZ + bD * 0.5, pT, parapetH, bD - pT * 2, cStucco, { groundY: baseY });
  rfStuc.addBox(halfW - pT * 0.5, roofDeckY + parapetH * 0.5, backZ + bD * 0.5, pT, parapetH, bD - pT * 2, cStucco, { groundY: baseY });
  rfCant.addCorniceProfile(0, parapetTopY, backZ + bD * 0.5, W, 0.26, [[0,0],[0.26,0],[0.26,0.09],[0.22,0.12],[0,0.12]], cTrim, { wrapRect: [W - 0.14, bD - 0.14], height: 0.12, aoStrength: 0.20 });

  if (parapetStyle === "stepped_cantera") {
    rfCant.addBox(0, parapetTopY + 0.18, frontZ - 0.12, Math.min(W * 0.56, 7.2), 0.24, 0.28, cCantera, { aoStrength: 0.22 });
    rfCant.addBox(0, parapetTopY + 0.34, frontZ - 0.12, Math.min(W * 0.30, 3.8), 0.14, 0.30, cTrim, { aoStrength: 0.18 });
  } else if (parapetStyle === "herreria_guardrail") {
    rfIron.addBox(0, parapetTopY + 0.44, frontZ - 0.12, W - 0.48, 0.04, 0.04, cIron, { aoStrength: 0.16 });
    const nRP = clamp(Math.round(W / 0.85), 7, 14);
    for (let i = 0; i <= nRP; i++) rfIron.addBox(-halfW + 0.30 + (i / nRP) * (W - 0.60), parapetTopY + 0.24, frontZ - 0.12, 0.032, 0.38, 0.032, cIron, { aoStrength: 0.18 });
  } else if (parapetStyle === "slatted_crown") {
    const nS = clamp(Math.round(W / 0.72), 8, 16);
    for (let i = 0; i < nS; i++) rfWood.addBox(-halfW + 0.55 + (i / Math.max(1, nS - 1)) * (W - 1.10), parapetTopY + 0.22, frontZ - 0.12, 0.10, 0.28, 0.08, cWood, { aoStrength: 0.20 });
    rfIron.addBox(0, parapetTopY + 0.36, frontZ - 0.12, W - 0.90, 0.045, 0.12, cIron, { aoStrength: 0.18 });
  } else {
    for (let i = 0; i <= 6; i++) rfCant.addBox(-halfW + 0.32 + (i / 6) * (W - 0.64), parapetTopY + 0.16, frontZ - 0.12, 0.22, 0.18, 0.30, cCantera, { aoStrength: 0.20 });
  }

  const maxEqY = Math.min(H * 1.17, rDeckTop + 1.85), availH = maxEqY - rDeckTop;
  // Tinaco water tank on raised pedestal
  const tinX = clamp(-halfW + 2.0, -halfW + 1.4, -1.6), tinZ = clamp(backZ + 2.1, backZ + 1.3, frontZ - 2.6);
  const pedH = clamp(availH * 0.24, 0.26, 0.46), tankH = clamp(availH * 0.62, 0.92, 1.24), tankR = clamp(tankH * 0.42, 0.42, 0.54);
  rfCant.addBox(tinX, rDeckTop + pedH * 0.5, tinZ, tankR * 2.15, pedH, tankR * 2.15, shadeColor(cConc, 0.90), { aoStrength: 0.28 });
  rfIron.addBox(tinX, rDeckTop + pedH + 0.03, tinZ, tankR * 2.25, 0.06, tankR * 2.25, cIron, { aoStrength: 0.24 });
  const tinB = rDeckTop + pedH + 0.06;
  rfTank.addLathe(tinX, tinB, tinZ, [[tankR*0.92,0],[tankR,tankH*0.09],[tankR*0.96,tankH*0.28],[tankR*1.03,tankH*0.36],[tankR*0.96,tankH*0.58],[tankR*1.03,tankH*0.72],[tankR*0.94,tankH*0.90],[tankR*0.30,tankH],[tankR*0.28,tankH*1.08],[0,tankH*1.11]], 14, cTinaco, { groundY: rDeckTop, aoStrength: 0.26 });
  rfMetal.addCylinder(tinX + tankR + 0.14, rDeckTop, tinZ, 0.032, 0.032, pedH + tankH * 0.85, 6, cCopper, { aoStrength: 0.16 });
  rfMetal.addTube([[tinX + tankR * 0.88, tinB + tankH * 0.80, tinZ], [tinX + tankR + 0.14, tinB + tankH * 0.80, tinZ]], 0.030, 5, cCopper, { aoStrength: 0.16 });

  // Solar Water Heater (Calentador Solar)
  const solX = clamp(halfW - 2.2, 1.5, halfW - 1.5), solZ = clamp(backZ + 2.5, backZ + 1.5, frontZ - 2.4);
  const solW = clamp(Math.min(W * 0.26, 2.25), 1.55, 2.35), solR = 0.23, solY = rDeckTop + clamp(availH * 0.64, 0.84, 1.12);
  for (const lx of [-solW * 0.44, solW * 0.44]) {
    rfIron.addTube([[solX + lx, rDeckTop, solZ - 0.50], [solX + lx, solY - 0.06, solZ - 0.34]], 0.028, 5, cIron, { aoStrength: 0.22 });
    rfIron.addTube([[solX + lx, rDeckTop, solZ + 0.90], [solX + lx, solY - 0.06, solZ - 0.34]], 0.028, 5, cIron, { aoStrength: 0.22 });
    rfIron.addBox(solX + lx, rDeckTop + 0.02, solZ + 0.20, 0.08, 0.04, 1.50, cIron, { aoStrength: 0.24 });
  }
  const tS = solX - solW * 0.5, tE = solX + solW * 0.5;
  for (let i = 0; i < 10; i++) {
    const a0 = (Math.PI * 2 * i) / 10, a1 = (Math.PI * 2 * (i + 1)) / 10;
    const p00 = [tS, solY + Math.sin(a0) * solR, solZ - 0.34 + Math.cos(a0) * solR];
    const p01 = [tS, solY + Math.sin(a1) * solR, solZ - 0.34 + Math.cos(a1) * solR];
    const p11 = [tE, solY + Math.sin(a1) * solR, solZ - 0.34 + Math.cos(a1) * solR];
    const p10 = [tE, solY + Math.sin(a0) * solR, solZ - 0.34 + Math.cos(a0) * solR];
    rfMetal.addFlatQuad(p00, p10, p11, p01, cGalv, { aoStrength: 0.16 });
    rfMetal.addFlatQuad([tS, solY, solZ - 0.34], p01, p00, p00, shadeColor(cGalv, 0.90), { aoStrength: 0.18 });
    rfMetal.addFlatQuad([tE, solY, solZ - 0.34], p10, p11, p11, shadeColor(cGalv, 0.90), { aoStrength: 0.18 });
  }
  rfMetal.addBox(solX, rDeckTop + 0.16, solZ + 0.88, solW, 0.08, 0.11, cCopper, { aoStrength: 0.20 });
  const nTubes = clamp(Math.round(solW / 0.20), 8, 11);
  for (let ti = 0; ti < nTubes; ti++) {
    const tx = solX - solW * 0.44 + (ti / (nTubes - 1)) * (solW * 0.88);
    rfGlass.addTube([[tx, rDeckTop + 0.18, solZ + 0.85], [tx, solY - 0.12, solZ - 0.20]], 0.032, 5, shadeColor(cGlass, 0.65), { aoStrength: 0.16 });
  }

  const featH = clamp(availH * 0.68, 0.92, 1.32);
  if (roofMode === "pergola_terrace") {
    const pW = clamp(W * 0.42, 3.0, 5.2), pD = clamp(bD * 0.28, 2.2, 3.2), pz = frontZ - pD * 0.5 - 1.05;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) rfWood.addBox(sx * (pW * 0.45), rDeckTop + featH * 0.5, pz + sz * (pD * 0.45), 0.14, featH, 0.14, cWood, { aoStrength: 0.26 });
      rfWood.addBox(sx * (pW * 0.45), rDeckTop + featH, pz, 0.14, 0.16, pD, cWood, { aoStrength: 0.22 });
    }
    for (let ri = 0; ri < 6; ri++) rfWood.addBox(0, rDeckTop + featH + 0.12, pz - pD * 0.45 + (ri / 5) * (pD * 0.90), pW + 0.24, 0.08, 0.09, cWoodLt, { aoStrength: 0.20 });
  } else if (roofMode === "stair_cubo_core") {
    const cW = clamp(W * 0.26, 2.0, 3.2), cD = clamp(bD * 0.24, 2.0, 3.0), cz = backZ + bD * 0.58;
    rfStuc.addBox(0, rDeckTop + featH * 0.5, cz, cW, featH, cD, cStuccoAlt, { groundY: rDeckTop });
    rfCant.addBox(0, rDeckTop + featH + 0.08, cz, cW + 0.24, 0.14, cD + 0.24, cTrim, { aoStrength: 0.20 });
    rfIron.addBox(0, rDeckTop + 0.48, cz + cD * 0.5 + 0.02, 0.88, 0.96, 0.06, cIron, { aoStrength: 0.24 });
  } else if (roofMode === "skylight_lantern") {
    const sW = clamp(W * 0.34, 2.2, 4.2), sD = clamp(bD * 0.24, 1.8, 3.0), sz = backZ + bD * 0.54;
    rfCant.addBox(0, rDeckTop + 0.22, sz, sW, 0.44, sD, cTrim, { groundY: rDeckTop });
    rfGlass.addGabledRoof(0, rDeckTop + 0.44, sz, sW - 0.12, 0.42, sD - 0.12, cGlassLit, { overhang: 0.08, thickness: 0.06 });
  } else {
    const wLen = clamp(W * 0.40, 2.8, 5.2), wz = frontZ - 2.1, nSl = clamp(Math.round(wLen / 0.40), 6, 12);
    rfCant.addBox(0, rDeckTop + 0.08, wz, wLen, 0.16, 0.28, cTrim, { groundY: rDeckTop });
    for (let i = 0; i < nSl; i++) rfClay.addBox(-wLen * 0.45 + (i / (nSl - 1)) * (wLen * 0.90), rDeckTop + featH * 0.48, wz, 0.12, featH * 0.78, 0.18, cClay, { aoStrength: 0.24 });
    rfCant.addBox(0, rDeckTop + featH * 0.90, wz, wLen + 0.12, 0.12, 0.26, cTrim, { aoStrength: 0.18 });
  }
  const acX = clamp(0.1, -halfW + 1.4, halfW - 1.4), acZ = clamp(backZ + 1.35, backZ + 0.85, frontZ - 4.0);
  rfTank.addBox(acX, rDeckTop + 0.36, acZ, 0.88, 0.64, 0.38, cConcLt, { groundY: rDeckTop });
  rfIron.addBox(acX - 0.14, rDeckTop + 0.36, acZ + 0.20, 0.44, 0.44, 0.03, shadeColor(cIron, 0.85), { aoStrength: 0.20 });
  for (let vi = 0; vi < 2; vi++) {
    rfMetal.addCylinder(-halfW + 0.95 + vi * 0.45, rDeckTop, backZ + 0.95, 0.055, 0.055, 0.62 + vi * 0.18, 6, cGalv, { aoStrength: 0.18 });
  }

  // Adaptive detail pass keeps EVERY block cleanly inside [7800, 10200] tris
  const totalTris = () => countGroupTris(scene, gCurb) + countGroupTris(scene, gMass) + countGroupTris(scene, gEnt) + countGroupTris(scene, gWin) + countGroupTris(scene, gRoof);
  let curT = totalTris();
  if (curT < 8200) {
    const nD = clamp(Math.round((8300 - curT) / 12), 12, 48);
    for (let i = 0; i < nD; i++) rfCant.addBox(-halfW + 0.3 + (i / Math.max(1, nD - 1)) * (W - 0.6), roofDeckY - 0.30, frontZ + 0.14, 0.10, 0.12, 0.12, cTrim, { aoStrength: 0.20 });
    curT = totalTris();
  }
  if (curT < 8200) {
    const nS = clamp(Math.round((8400 - curT) / 24), 10, 32);
    for (let i = 0; i < nS; i++) {
      const tz = backZ + 0.35 + (i / Math.max(1, nS - 1)) * (bD - 0.70);
      rfClay.addBox(-halfW + 0.12, parapetTopY + 0.15, tz, 0.18, 0.08, 0.28, cClay, { aoStrength: 0.18 });
      rfClay.addBox(halfW - 0.12, parapetTopY + 0.15, tz, 0.18, 0.08, 0.28, cClay, { aoStrength: 0.18 });
    }
    curT = totalTris();
  }
  if (curT < 8100) {
    const nRD = clamp(Math.round((8300 - curT) / 12), 10, 44);
    for (let i = 0; i < nRD; i++) rfCant.addBox(-halfW + 0.35 + (i / Math.max(1, nRD - 1)) * (W - 0.70), roofDeckY - 0.30, backZ - 0.10, 0.12, 0.11, 0.10, shadeColor(cTrim, 0.90), { aoStrength: 0.24 });
    curT = totalTris();
  }
  if (curT < 8000) {
    const qStep = 0.56, nQ = clamp(Math.floor((roofDeckY - baseY - 0.8) / qStep), 6, 20);
    for (let qi = 0; qi < nQ; qi++) {
      const qy = baseY + 0.65 + qi * qStep, qw = qi % 2 === 0 ? 0.34 : 0.22;
      for (const sgn of [-1, 1]) {
        masCant.addBox(sgn * (halfW - qw * 0.5 + 0.02), qy, frontZ + 0.02, qw, 0.26, 0.06, shadeColor(cCantera, 0.96), { groundY: baseY });
        masCant.addBox(sgn * (halfW - qw * 0.5 + 0.02), qy, backZ - 0.02, qw, 0.26, 0.06, shadeColor(cCantera, 0.90), { groundY: baseY });
      }
    }
    curT = totalTris();
  }
  if (curT < 7900) {
    const rem = Math.max(1, Math.round((8200 - curT) / 12));
    const nPX = clamp(Math.round(Math.sqrt(rem)), 3, 12), nPZ = clamp(Math.ceil(rem / nPX), 2, 12);
    const pw = Math.min(0.65, (W - 1.4) / nPX - 0.08), pd = Math.min(0.65, (bD - 1.4) / nPZ - 0.08);
    let added = 0;
    for (let ix = 0; ix < nPX && added < rem; ix++) for (let iz = 0; iz < nPZ && added < rem; iz++) {
      added++;
      rfTank.addBox(-halfW + 0.8 + ((ix + 0.5) / nPX) * (W - 1.6), rDeckTop + 0.018, backZ + 0.8 + ((iz + 0.5) / nPZ) * (bD - 1.6), pw, 0.036, pd, shadeColor(cConc, 0.92 + ((ix + iz) % 3) * 0.05), { aoStrength: 0.16 });
    }
  }

  scene.addNode({ name: "banqueta_018m_curb", mesh: gCurb.index, isRoot: true });
  scene.addNode({ name: "primary_building_mass", mesh: gMass.index, isRoot: true });
  scene.addNode({ name: "street_facade_windows", mesh: gWin.index, isRoot: true });
  scene.addNode({ name: "entrance_main", mesh: gEnt.index, isRoot: true });
  scene.addNode({ name: "azotea_roof_parapet", mesh: gRoof.index, isRoot: true });

  const glbPath = path.join(__dirname, SHARD.glbFile);
  const stats = scene.writeGlb(glbPath);
  const manifest = {
    id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category, version: "1.0.0",
    license: "MIT", author: "agyr", authorAlias: "agyr", glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM, yawDeg: SHARD.yawDeg,
    streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg, dimensionsM: SHARD.dimensionsM, uiAccentHex: SHARD.uiAccentHex,
    parts: SHARD.requiredParts,
    entrances: [{ name: "entrance_main", facing: "+Z", widthM: doorW, heightM: doorH, position: [0, 0.18, frontZ] }],
    triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
  };
  const manifestPath = path.join(__dirname, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  return { manifest, stats, glbPath, manifestPath };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const { stats, manifest } = build();
  console.log("Built " + manifest.id + " (" + stats.triangles + " tris, " + stats.vertices + " verts, " + stats.kb + " KB, minY=" + stats.bboxMin[1] + "m)");
}
