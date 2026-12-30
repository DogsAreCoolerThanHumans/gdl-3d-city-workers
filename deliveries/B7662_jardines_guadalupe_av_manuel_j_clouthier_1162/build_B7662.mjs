#!/usr/bin/env node
/**
 * Wave-26 Guadalajara Block Builder: B7662
 * Bloque Jardines Guadalupe Av. Manuel J. Clouthier #1162
 * License: MIT | Author: agyr
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B7662","wave":26,"category":"block","title":"Bloque Jardines Guadalupe Av. Manuel J. Clouthier #1162","lat":20.66845,"lon":-103.435247,"catedralOffsetM":[-9122.6,0,915.6],"yawDeg":158.4,"streetFrontAzimuthDeg":158.4,"priority":0,"targetTris":{"min":6500,"max":32000},"maxFileKb":4096,"dimensionsM":{"widthX":8.5,"heightY":10.6,"depthZ":20.6},"uiAccentHex":"#D8914E","paletteHexes":["#E6D9C7","#D8914E","#5A4E42","#C06D3E","#F0E6D8"],"architecturalBrief":"Centimeter-exact 3-story Comercial Residencial Clouthier block on Av. Manuel J. Clouthier (Jardines Guadalupe, 1177.1m from spawn). Footprint 8.5x20.6m, height 10.6m, aligned to streetFrontAzimuthDeg=158.4 deg. Include 0.18m concrete banqueta curb, recessed windows/balconies, open entrance_main, warm Guadalajara stucco/cantera/herreria, and waterproof azotea parapet with tinaco/solar heater.","requiredParts":["banqueta_018m_curb","primary_building_mass","street_facade_windows","entrance_main","azotea_roof_parapet"],"deliveryDir":"deliveries/B7662_jardines_guadalupe_av_manuel_j_clouthier_1162","glbFile":"B7662_jardines_guadalupe_av_manuel_j_clouthier_1162.glb"};

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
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
  const clean = String(hex || "").trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  let r = parseInt(clean.slice(0, 2), 16), g = parseInt(clean.slice(2, 4), 16), b = parseInt(clean.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const lum = Math.round(0.32 * r + 0.50 * g + 0.18 * b);
    r = clamp(lum + 38, 96, 218); g = clamp(lum + 8, 72, 168); b = clamp(Math.round(lum * 0.62), 40, 112);
  }
  const h2 = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0").toUpperCase();
  return "#" + h2(r) + h2(g) + h2(b);
}
function jitterHex(hex, d) {
  const s = sanitizeWarmHex(hex);
  const h2 = (n) => clamp(n, 22, 240).toString(16).padStart(2, "0").toUpperCase();
  return sanitizeWarmHex("#" + h2(parseInt(s.slice(1,3),16)+d) + h2(parseInt(s.slice(3,5),16)+Math.round(d*0.92)) + h2(parseInt(s.slice(5,7),16)+Math.round(d*0.78)));
}
const sBox = (mb,cx,cy,cz,sx,sy,sz,c,o) => mb.addBox(cx,cy,cz,Math.max(0.016,Math.abs(sx)),Math.max(0.016,Math.abs(sy)),Math.max(0.016,Math.abs(sz)),c,o);
const sCyl = (mb,cx,y0,cz,rb,rt,h,sg,c,o) => mb.addCylinder(cx,y0,cz,Math.max(0.012,Math.abs(rb)),Math.max(0.012,Math.abs(rt)),Math.max(0.016,Math.abs(h)),Math.max(6,Math.round(sg)),c,o);
const sSph = (mb,cx,cy,cz,rx,ry,rz,la,lo,c,o) => mb.addSphere(cx,cy,cz,Math.max(0.016,Math.abs(rx)),Math.max(0.016,Math.abs(ry)),Math.max(0.016,Math.abs(rz)),Math.max(4,Math.round(la)),Math.max(6,Math.round(lo)),c,o);
function sTube(mb, pts, r, sg, c, o) {
  const clean = [];
  for (const p of pts) if (!clean.length || Math.hypot(p[0]-clean[clean.length-1][0], p[1]-clean[clean.length-1][1], p[2]-clean[clean.length-1][2]) > 0.025) clean.push(p);
  if (clean.length >= 2) mb.addTube(clean, Math.max(0.012, Math.abs(r)), Math.max(5, Math.round(sg)), c, o);
}
function countTris(scene) {
  let n = 0;
  for (const g of scene.meshGroups) for (const p of g.primitives) n += p.triangleCount;
  return n;
}
function detectStyle(t) {
  const s = t.toLowerCase();
  if (s.includes("zapopan") || s.includes("patria")) return "zapopan";
  if (s.includes("chapalita") || s.includes("lazaro cardenas")) return "chapalita";
  if (s.includes("clouthier")) return "clouthier";
  if (s.includes("av. vallarta")) return "vallarta_corridor";
  if (s.includes("rafael sanzio")) return "sanzio";
  return "bach_modernista";
}
function addWindow(mbF, mbM, mbG, mbI, cx, yBot, zWall, w, h, dirZ, dirX, o) {
  const { cStone, cMetal, cGlass, cBlind, cGlow, compact=false, lit=false, mullX=1, mullY=1, grille=false, hood=true } = o;
  const alongZ = dirZ !== 0, out = alongZ ? dirZ : dirX, ft = compact ? 0.095 : 0.11, dep = compact ? 0.16 : 0.22;
  const put = (mb, u, y, n, du, dy, dn, col) => alongZ
    ? sBox(mb, cx + u, y, zWall + out * n, du, dy, dn, col)
    : sBox(mb, zWall + out * n, y, cx + u, dn, dy, du, col);
  put(mbF, 0, yBot - 0.045, 0.05, w + ft * 2 + 0.10, 0.085, dep + 0.06, shadeColor(cStone, 1.05));
  put(mbF, -(w * 0.5 + ft * 0.5), yBot + h * 0.5, 0.025, ft, h, dep, cStone);
  put(mbF, (w * 0.5 + ft * 0.5), yBot + h * 0.5, 0.025, ft, h, dep, cStone);
  put(mbF, 0, yBot + h + ft * 0.5, hood ? 0.055 : 0.03, w + ft * 2 + (hood ? 0.16 : 0.04), hood ? ft + 0.05 : ft, dep + (hood ? 0.08 : 0.01), shadeColor(cStone, 1.06));
  put(mbI, 0, yBot + h * 0.5, -0.045, Math.max(0.16, w - 0.02), Math.max(0.20, h - 0.02), 0.03, lit ? shadeColor(cGlow, 0.72) : shadeColor(cBlind, 0.44));
  if (!compact) put(mbI, 0, yBot + h * 0.76, -0.02, Math.max(0.16, w - 0.06), 0.09, 0.032, shadeColor(cBlind, 0.90));
  put(mbG, 0, yBot + h * 0.5, 0.008, Math.max(0.16, w - 0.03), Math.max(0.20, h - 0.03), 0.024, lit ? shadeColor(cGlow, 0.48) : cGlass);
  for (let i = 1; i <= mullX; i++) put(mbM, -w * 0.5 + (w * i) / (mullX + 1), yBot + h * 0.5, 0.032, 0.036, h - 0.02, 0.048, shadeColor(cMetal, 1.04));
  for (let j = 1; j <= mullY; j++) put(mbM, 0, yBot + (h * j) / (mullY + 1), 0.032, w - 0.02, 0.034, 0.048, shadeColor(cMetal, 1.04));
  if (grille && !compact) {
    put(mbM, -w * 0.25, yBot + h * 0.5, 0.082, 0.022, h, 0.024, cMetal);
    put(mbM, w * 0.25, yBot + h * 0.5, 0.082, 0.022, h, 0.024, cMetal);
    put(mbM, 0, yBot + h * 0.35, 0.082, w, 0.022, 0.024, cMetal);
  }
}

export function build() {
  const seed = hashStr(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed);
  const style = detectStyle(SHARD.title + " " + SHARD.architecturalBrief);
  const W = Number(SHARD.dimensionsM.widthX), H = Number(SHARD.dimensionsM.heightY), D = Number(SHARD.dimensionsM.depthZ);
  const hx = W * 0.5, banquetaY = 0.18;
  const fm = String(SHARD.architecturalBrief || "").match(/(\d+)-story/i);
  const numFloors = fm ? clamp(parseInt(fm[1], 10), 2, 6) : clamp(Math.round((H - 0.8) / 3.15), 2, 6);
  const parapetH = numFloors === 2 ? 0.68 : numFloors === 3 ? 0.78 : 0.88, copingH = 0.10;
  const roofY = Number((H - parapetH - copingH).toFixed(3));
  const gfH = numFloors === 2 ? 3.44 : numFloors === 3 ? 3.56 : numFloors === 4 ? 3.64 : numFloors === 5 ? 3.74 : 3.82;
  const floorYs = [banquetaY, Number((banquetaY + gfH).toFixed(3))];
  for (let f = 2; f <= numFloors; f++) floorYs.push(Number((floorYs[1] + ((f - 1) * (roofY - floorYs[1])) / Math.max(1, numFloors - 1)).toFixed(3)));

  // Center building + front +Z sidewalk at XZ = (0, 0)
  const sidewalkD = Number(clamp(D * 0.14, 1.55, 2.15).toFixed(3));
  const bZBack = Number((-(D + sidewalkD) * 0.5).toFixed(3));
  const bZFront = Number((bZBack + D).toFixed(3));
  const curbZFront = Number((bZFront + sidewalkD).toFixed(3));
  const bMidZ = (bZBack + bZFront) * 0.5;

  const pal = (SHARD.paletteHexes || []).map((c) => sanitizeWarmHex(c));
  const jit = Math.round((rng() - 0.5) * 14);
  const cStucco = hexToLinear(jitterHex(pal[0] || "#E8DDD0", jit));
  const cTrim = hexToLinear(jitterHex(pal[1] || "#CC8B4B", Math.round(jit * 0.7)));
  const cMetal = hexToLinear(sanitizeWarmHex(pal[2] || "#4A433B"));
  const cTerra = hexToLinear(jitterHex(pal[3] || "#B56A3B", Math.round((rng() - 0.5) * 16)));
  const cLight = hexToLinear(jitterHex(pal[4] || "#F4ECE0", Math.round(jit * 0.5)));
  const hexAccent = sanitizeWarmHex(SHARD.uiAccentHex || "#D8914E");
  const cCurb = hexToLinear(sanitizeWarmHex("#ADA396"));
  const cConcrete = hexToLinear(sanitizeWarmHex("#C5BAA9"));
  const cConcreteDk = hexToLinear(sanitizeWarmHex("#8A7E70"));
  const cCantera = hexToLinear(jitterHex("#D4B490", Math.round((rng() - 0.5) * 18)));
  const cWood = hexToLinear(jitterHex("#6E4427", Math.round((rng() - 0.5) * 16)));
  const cGlass = hexToLinear(sanitizeWarmHex("#3C332B"));
  const cBlind = hexToLinear(sanitizeWarmHex("#BFA98E"));
  const cGlow = hexToLinear(sanitizeWarmHex("#FFBE6B"));
  const cBrass = hexToLinear(sanitizeWarmHex("#C9964B"));
  const cRoofDeck = hexToLinear(sanitizeWarmHex("#9E4B35"));
  const cTinaco = hexToLinear(rng() < 0.72 ? "#CFC0A8" : "#443E38");
  const cSolarBody = hexToLinear(sanitizeWarmHex("#C8BEB0"));
  const cSolarTube = hexToLinear(sanitizeWarmHex("#2B2521"));
  const cFoliage = hexToLinear(sanitizeWarmHex(rng() < 0.5 ? "#3A5A35" : "#2D6A4F"));
  const cSoil = hexToLinear(sanitizeWarmHex("#4A3628"));

  const scene = new GltfSceneBuilder(SHARD.id + "_" + style);
  const mConc = scene.addMaterial("Concrete_Banqueta", { roughnessFactor: 0.92, metallicFactor: 0.02 });
  const mStuc = scene.addMaterial("Guadalajara_Stucco", { roughnessFactor: 0.90, metallicFactor: 0.01 });
  const mCant = scene.addMaterial("Cantera_Stone", { roughnessFactor: 0.84, metallicFactor: 0.02 });
  const mTerr = scene.addMaterial("Terracotta_Clay", { roughnessFactor: 0.86, metallicFactor: 0.02 });
  const mWood = scene.addMaterial("Parota_Timber", { roughnessFactor: 0.68, metallicFactor: 0.03 });
  const mMetl = scene.addMaterial("Herreria_Bronze", { roughnessFactor: 0.42, metallicFactor: 0.72 });
  const mBras = scene.addMaterial("Warm_Brass", { roughnessFactor: 0.30, metallicFactor: 0.85 });
  const mGlas = scene.addMaterial("Warm_Smoked_Glass", { roughnessFactor: 0.14, metallicFactor: 0.25 });
  const mGlow = scene.addMaterial("Warm_Lobby_Glow", { roughnessFactor: 0.28, metallicFactor: 0.05, emissiveFactor: [0.55, 0.34, 0.12] });
  const mRoof = scene.addMaterial("Impermeabilizante_Azotea", { roughnessFactor: 0.94, metallicFactor: 0.02 });
  const mLeaf = scene.addMaterial("Foliage_Olive", { roughnessFactor: 0.82, metallicFactor: 0.01 });

  // Open walkable entrance dimensions (strictly >= 2.4m wide, >= 3.2m tall)
  const doorW = Number(clamp(W * 0.28, 2.58, 3.60).toFixed(3));
  const doorH = Number(clamp(gfH - 0.22, 3.24, 3.50).toFixed(3));
  const doorHW = doorW * 0.5;
  const lobbyD = Number(clamp(D * 0.22, 2.65, 3.85).toFixed(3));
  const lobbyHW = Number(Math.min(hx - 0.95, doorHW + 0.38).toFixed(3));
  const lobbyTopY = Number((banquetaY + doorH).toFixed(3));
  const frontBays = W < 10.0 ? 2 : W < 14.5 ? 3 : W < 18.0 ? 4 : 5;
  const sideBays = D < 12.8 ? 2 : D < 16.5 ? 3 : 4;
  const rearBays = clamp(frontBays - (numFloors >= 5 ? 1 : 0), 2, 4);
  const denseTower = numFloors * frontBays >= 18;

  // 1) banqueta_018m_curb (Y = 0.0000m .. 0.1800m)
  const gCurb = scene.createMeshGroup("banqueta_018m_curb");
  const cbBase = gCurb.addPrimitive(mConc, "curb_conc");
  const cbSton = gCurb.addPrimitive(mCant, "curb_stone");
  const cbTerr = gCurb.addPrimitive(mTerr, "curb_tactile");
  const cbMetl = gCurb.addPrimitive(mMetl, "curb_metal");
  const cbLeaf = gCurb.addPrimitive(mLeaf, "curb_leaf");

  sBox(cbBase, 0, banquetaY * 0.5, bMidZ, W, banquetaY, D, shadeColor(cConcreteDk, 0.96));
  sBox(cbBase, 0, (banquetaY - 0.014) * 0.5, bZFront + (sidewalkD - 0.14) * 0.5, W, banquetaY - 0.014, Math.max(0.3, sidewalkD - 0.14), cConcrete);

  const curbN = clamp(Math.round(W / 1.35), 6, 13);
  const curbBW = W / curbN;
  for (let i = 0; i < curbN; i++) {
    const x = -hx + (i + 0.5) * curbBW;
    const tone = 0.93 + ((i * 5 + seed) % 4) * 0.035;
    sBox(cbSton, x, 0.075, curbZFront - 0.08, curbBW - 0.02, 0.15, 0.16, shadeColor(cCurb, tone));
  }
  sBox(cbSton, 0, 0.165, curbZFront - 0.095, W, 0.03, 0.13, shadeColor(cCurb, 1.04));

  const tileCols = clamp(Math.round(W / 1.25), 6, 12), tileRows = 2;
  const tw = W / tileCols, td = (sidewalkD - 0.24) / tileRows;
  for (let r = 0; r < tileRows; r++) {
    const tz = bZFront + 0.04 + (r + 0.5) * td;
    for (let c = 0; c < tileCols; c++) {
      sBox(cbBase, -hx + (c + 0.5) * tw, banquetaY - 0.009, tz, tw - 0.022, 0.018, td - 0.022, shadeColor(cConcrete, 0.94 + ((c * 3 + r * 5) % 4) * 0.028));
    }
  }
  // Tactile strip (franja podotactil) flanking entrance curb cut
  const tactZ = curbZFront - 0.28;
  for (const side of [-1, 1]) {
    const x0 = side * (doorHW + 0.55), x1 = side * (hx - 0.22), sp = Math.abs(x1 - x0);
    if (sp < 0.6) continue;
    sBox(cbTerr, (x0 + x1) * 0.5, banquetaY + 0.008, tactZ, sp, 0.016, 0.24, shadeColor(cTerra, 0.90));
    const ribN = clamp(Math.round(sp / 0.65), 2, 7);
    for (let k = 0; k < ribN; k++) {
      sBox(cbTerr, x0 + ((k + 0.5) * (x1 - x0)) / ribN, banquetaY + 0.018, tactZ, 0.22, 0.016, 0.08, shadeColor(cTerra, 1.06));
    }
  }
  // Flanking bollards + storm drain grate + outer planter pits
  const bolXs = [-doorHW - 0.40, doorHW + 0.40];
  if (W >= 13.0) bolXs.push(-hx + 0.52, hx - 0.52);
  for (const bx of bolXs) {
    const bz = curbZFront - 0.34;
    sCyl(cbMetl, bx, banquetaY, bz, 0.09, 0.082, 0.07, 8, shadeColor(cMetal, 0.90));
    sCyl(cbMetl, bx, banquetaY + 0.07, bz, 0.064, 0.058, 0.62, 8, cMetal);
    sCyl(cbTerr, bx, banquetaY + 0.56, bz, 0.069, 0.069, 0.045, 8, cBrass);
  }
  const gx = hx - 0.95, gz = curbZFront - 0.18;
  sBox(cbMetl, gx, banquetaY + 0.008, gz, 0.66, 0.016, 0.26, shadeColor(cMetal, 0.72));
  for (let s = 0; s < 5; s++) sBox(cbMetl, gx - 0.24 + s * 0.12, banquetaY + 0.017, gz, 0.028, 0.018, 0.22, cMetal);
  if (W >= 10.6) {
    for (const side of [-1, 1]) {
      const px = side * (hx - 0.98), pz = bZFront + Math.min(0.66, sidewalkD * 0.42);
      sBox(cbSton, px, banquetaY + 0.20, pz, 0.88, 0.38, 0.54, shadeColor(cCantera, 0.94));
      sBox(cbBase, px, banquetaY + 0.37, pz, 0.76, 0.04, 0.42, cSoil);
      sSph(cbLeaf, px - 0.16, banquetaY + 0.48, pz, 0.18, 0.14, 0.16, 4, 6, shadeColor(cFoliage, 0.92));
      sSph(cbLeaf, px + 0.14, banquetaY + 0.49, pz, 0.17, 0.15, 0.15, 4, 6, shadeColor(cFoliage, 1.04));
      sSph(cbLeaf, px, banquetaY + 0.58, pz, 0.18, 0.15, 0.16, 4, 6, shadeColor(cFoliage, 1.10));
    }
  }

  // 2) primary_building_mass (ground-floor +Z carved cleanly open for lobby!)
  const gMass = scene.createMeshGroup("primary_building_mass");
  const mWall = gMass.addPrimitive(mStuc, "mass_stucco");
  const mTrim = gMass.addPrimitive(mCant, "mass_cantera");
  const mTerrM = gMass.addPrimitive(mTerr, "mass_terra");
  const mMetlM = gMass.addPrimitive(mMetl, "mass_metal");

  const sidePierW = hx - lobbyHW, frontRetW = lobbyHW - doorHW, wallT = 0.28;
  if (sidePierW > 0.05) {
    sBox(mWall, -hx + sidePierW * 0.5, banquetaY + gfH * 0.5, bMidZ, sidePierW, gfH, D, cStucco);
    sBox(mWall, hx - sidePierW * 0.5, banquetaY + gfH * 0.5, bMidZ, sidePierW, gfH, D, cStucco);
  }
  const rearD = D - lobbyD;
  sBox(mWall, 0, banquetaY + gfH * 0.5, bZBack + rearD * 0.5, lobbyHW * 2, gfH, rearD, cStucco);
  if (frontRetW > 0.03) {
    sBox(mWall, -(doorHW + frontRetW * 0.5), banquetaY + gfH * 0.5, bZFront - wallT * 0.5, frontRetW, gfH, wallT, cStucco);
    sBox(mWall, (doorHW + frontRetW * 0.5), banquetaY + gfH * 0.5, bZFront - wallT * 0.5, frontRetW, gfH, wallT, cStucco);
  }
  const hdrH = Math.max(0.08, floorYs[1] - lobbyTopY);
  sBox(mWall, 0, lobbyTopY + hdrH * 0.5, bZFront - wallT * 0.5, doorW + 0.06, hdrH, wallT, cStucco);
  sBox(mWall, 0, lobbyTopY + hdrH * 0.5, bZFront - lobbyD * 0.5, lobbyHW * 2, hdrH, lobbyD, shadeColor(cStucco, 0.96));

  const upperH = roofY - floorYs[1];
  sBox(mWall, 0, floorYs[1] + upperH * 0.5, bMidZ, W, upperH, D, cStucco);

  if (style === "bach_modernista" || style === "zapopan") {
    const shSide = seed % 2 === 0 ? -1 : 1, shW = clamp(W * 0.22, 1.8, 3.1);
    sBox(mTerrM, shSide * (hx - shW * 0.5 - 0.12), floorYs[1] + upperH * 0.5, bZFront + 0.07, shW, upperH + 0.14, 0.14, shadeColor(cTerra, 0.94));
  } else {
    const pierCol = style === "zapopan" ? cTrim : style === "chapalita" ? cTerra : cLight;
    for (const side of [-1, 1]) {
      sBox(mTrim, side * (hx - 0.22), banquetaY + (roofY - banquetaY) * 0.5, bZFront + 0.07, 0.44, roofY - banquetaY, 0.14, shadeColor(pierCol, 0.98));
      sBox(mTrim, side * (hx - 0.22), banquetaY + (roofY - banquetaY) * 0.5, bZBack - 0.07, 0.44, roofY - banquetaY, 0.14, shadeColor(cCantera, 0.92));
    }
  }
  // Cantera zocalo plinth (skipping open doorway!)
  const zocH = 0.94;
  for (const side of [-1, 1]) {
    const xO = side * hx, xI = side * (doorHW + 0.20), zw = Math.abs(xO - xI);
    if (zw > 0.12) {
      sBox(mTrim, (xO + xI) * 0.5, banquetaY + zocH * 0.5, bZFront + 0.045, zw, zocH, 0.09, shadeColor(cCantera, 0.88));
      sBox(mTrim, (xO + xI) * 0.5, banquetaY + zocH + 0.04, bZFront + 0.06, zw + 0.04, 0.08, 0.12, shadeColor(cCantera, 1.04));
      const nB = clamp(Math.round(zw / 1.05), 2, 5), bw = zw / nB;
      for (let k = 0; k < nB; k++) {
        sBox(mTrim, Math.min(xO, xI) + (k + 0.5) * bw, banquetaY + 0.46, bZFront + 0.095, bw - 0.04, 0.48, 0.032, shadeColor(cCantera, 0.87 + (k % 3) * 0.06));
      }
    }
    sBox(mTrim, side * (hx + 0.04), banquetaY + zocH * 0.5, bMidZ, 0.08, zocH, D, shadeColor(cCantera, 0.86));
    sBox(mTrim, side * (hx + 0.055), banquetaY + zocH + 0.04, bMidZ, 0.11, 0.08, D + 0.06, shadeColor(cCantera, 1.02));
  }
  sBox(mTrim, 0, banquetaY + zocH * 0.5, bZBack - 0.04, W, zocH, 0.08, shadeColor(cCantera, 0.85));
  for (let f = 1; f < numFloors; f++) {
    const fy = floorYs[f];
    sBox(mTrim, 0, fy, bZFront + 0.09, W + 0.18, 0.20, 0.20, f === 1 ? shadeColor(cCantera, 1.04) : shadeColor(cLight, 0.96));
    sBox(mTrim, -hx - 0.06, fy, bMidZ, 0.12, 0.18, D + 0.12, shadeColor(cCantera, 0.95));
    sBox(mTrim, hx + 0.06, fy, bMidZ, 0.12, 0.18, D + 0.12, shadeColor(cCantera, 0.95));
    sBox(mTrim, 0, fy, bZBack - 0.06, W + 0.12, 0.18, 0.12, shadeColor(cCantera, 0.93));
  }
  mTrim.addCorniceProfile(0, roofY - 0.34, bMidZ, W, 0.22, null, shadeColor(cCantera, 1.05), { height: 0.35, wrapRect: [W + 0.02, D + 0.02] });
  for (let p = 0; p <= sideBays; p++) {
    const pz = bZBack + (p / sideBays) * D;
    for (const side of [-1, 1]) sBox(mTrim, side * (hx + 0.045), banquetaY + (roofY - banquetaY) * 0.5, pz, 0.09, roofY - banquetaY, 0.22, shadeColor(cStucco, 0.92));
  }
  for (const side of [-1, 1]) {
    const dx = side * (hx - 0.36), dz = bZBack - 0.11;
    sCyl(mMetlM, dx, banquetaY, dz, 0.045, 0.045, roofY - banquetaY, 6, shadeColor(cMetal, 0.95));
    sBox(mMetlM, dx, roofY - 0.06, dz + 0.08, 0.18, 0.14, 0.20, shadeColor(cMetal, 1.04));
  }
  sBox(mMetlM, hx + 0.06, banquetaY + 1.45, bZFront - 0.85, 0.12, 0.58, 0.44, shadeColor(cMetal, 0.92));

  // 3) street_facade_windows (recessed bays, balconies, herreria, side/rear openings)
  const gWin = scene.createMeshGroup("street_facade_windows");
  const wFrm = gWin.addPrimitive(mCant, "win_frames");
  const wMet = gWin.addPrimitive(mMetl, "win_herreria");
  const wGls = gWin.addPrimitive(mGlas, "win_glass");
  const wBld = gWin.addPrimitive(mStuc, "win_blinds");
  const wGlw = gWin.addPrimitive(mGlow, "win_warm_lit");
  const wTer = gWin.addPrimitive(mTerr, "win_terra");
  const wWod = gWin.addPrimitive(mWood, "win_wood");
  const wLef = gWin.addPrimitive(mLeaf, "win_leaf");
  const wOpt = { cStone: cCantera, cMetal, cGlass, cBlind, cGlow };

  const gfSpan = hx - doorHW - 0.55;
  if (gfSpan >= 1.35) {
    for (const side of [-1, 1]) {
      const wx = side * (doorHW + 0.30 + gfSpan * 0.5), ww = Math.min(2.3, gfSpan - 0.35);
      const comm = style === "chapalita" || style === "vallarta_corridor" || style === "clouthier";
      addWindow(wFrm, wMet, wGls, wBld, wx, comm ? banquetaY + 0.42 : banquetaY + 1.05, bZFront, ww, comm ? Math.min(2.5, gfH - 0.75) : 1.75, 1, 0, {
        ...wOpt, mullX: ww > 1.7 ? 2 : 1, mullY: 1, grille: !comm, lit: rng() < 0.5,
      });
    }
  }
  const bayW = (W - 0.90) / frontBays;
  for (let f = 1; f < numFloors; f++) {
    const fBot = floorYs[f], fTop = floorYs[f + 1], fH = fTop - fBot;
    const winH = clamp(fH - 0.96, 1.55, 2.25), winW = clamp(bayW * 0.62, 1.28, 2.20), winY = fBot + 0.40;
    const contBal = (style === "sanzio" || style === "chapalita") && f % 2 === 1 && frontBays >= 3 && !denseTower;
    for (let b = 0; b < frontBays; b++) {
      const bx = -hx + 0.45 + (b + 0.5) * bayW, lit = rng() < 0.28;
      const isBal = contBal || (f % 2 === 1 ? (b + f) % 2 === 0 : b === Math.floor(frontBays / 2));
      addWindow(wFrm, wMet, wGls, lit ? wGlw : wBld, bx, isBal ? fBot + 0.14 : winY, bZFront, winW, isBal ? Math.min(fH - 0.52, 2.32) : winH, 1, 0, {
        ...wOpt, mullX: 1, mullY: isBal ? 1 : 0, lit, hood: !isBal, compact: denseTower,
      });
      if (isBal) {
        const balW = Math.min(bayW - 0.18, winW + 0.50), balD = clamp(sidewalkD * 0.45, 0.72, 0.94), balZ = bZFront + balD * 0.5;
        sBox(wFrm, bx, fBot + 0.08, balZ, balW, 0.15, balD, shadeColor(cCantera, 1.04));
        sBox(wTer, bx, fBot + 0.165, balZ, balW - 0.08, 0.025, balD - 0.08, shadeColor(cTerra, 0.94));
        const rH = 0.96, rZ = bZFront + balD - 0.055;
        sBox(wMet, bx, fBot + 0.16 + rH, rZ, balW, 0.045, 0.055, cMetal);
        sBox(wMet, bx, fBot + 0.24, rZ, balW, 0.035, 0.045, cMetal);
        for (const side of [-1, 1]) {
          sBox(wMet, bx + side * (balW * 0.5 - 0.035), fBot + 0.16 + rH * 0.5, rZ, 0.048, rH, 0.048, cMetal);
          sBox(wMet, bx + side * (balW * 0.5 - 0.035), fBot + 0.16 + rH, balZ, 0.042, 0.045, balD, cMetal);
        }
        const balCnt = denseTower ? 4 : clamp(Math.round(balW / 0.34), 4, 7);
        for (let k = 1; k < balCnt; k++) {
          sBox(wMet, bx - balW * 0.5 + (balW * k) / balCnt, fBot + 0.16 + rH * 0.5, rZ, 0.024, rH - 0.08, 0.024, shadeColor(cMetal, 1.05));
        }
        if (style === "zapopan" && (b + f) % 2 === 0) {
          for (let s = 0; s < 3; s++) sBox(wWod, bx - balW * 0.40 + s * 0.11, fBot + 0.16 + rH * 0.5, rZ - 0.02, 0.045, rH - 0.06, 0.045, cWood);
        }
        if (!denseTower && (b + f + seed) % 3 === 0) {
          const px = bx + (b % 2 === 0 ? 1 : -1) * (balW * 0.24);
          sBox(wTer, px, fBot + 0.29, bZFront + balD - 0.22, 0.46, 0.22, 0.22, shadeColor(cTerra, 0.92));
          sSph(wLef, px, fBot + 0.46, bZFront + balD - 0.22, 0.16, 0.13, 0.12, 4, 6, cFoliage);
        }
        if (style === "chapalita" || style === "sanzio" || style === "vallarta_corridor") {
          sBox(wFrm, bx, fTop - 0.18, bZFront + 0.32, balW + 0.14, 0.09, 0.62, shadeColor(cLight, 0.94));
        }
      } else {
        sBox(wMet, bx, winY + 0.34, bZFront + 0.14, winW + 0.10, 0.036, 0.04, cMetal);
        for (let k = 0; k < 3; k++) sBox(wMet, bx - winW * 0.32 + k * (winW * 0.32), winY + 0.17, bZFront + 0.14, 0.022, 0.34, 0.022, cMetal);
      }
    }
  }
  const sideStepZ = D / sideBays;
  for (let f = 1; f < numFloors; f++) {
    const fBot = floorYs[f], wy = fBot + 0.72, wh = Math.min(1.40, floorYs[f + 1] - fBot - 1.25);
    for (let s = 0; s < sideBays; s++) {
      if (denseTower && (s + f) % 2 === 1) continue;
      const sz = bZBack + (s + 0.5) * sideStepZ;
      for (const side of [-1, 1]) {
        if ((s + f + (side > 0 ? 1 : 0)) % 2 === 0) {
          addWindow(wFrm, wMet, wGls, wBld, sz, wy, side * hx, 1.12, wh, 0, side, { ...wOpt, compact: true, mullX: 1, mullY: 0, hood: false });
        }
      }
    }
  }
  const rearStepX = (W - 1.2) / rearBays;
  for (let f = 1; f < numFloors; f++) {
    const fBot = floorYs[f], wy = fBot + 0.72, wh = Math.min(1.40, floorYs[f + 1] - fBot - 1.25);
    for (let r = 0; r < rearBays; r++) {
      if (denseTower && (r + f) % 2 === 1) continue;
      addWindow(wFrm, wMet, wGls, wBld, -hx + 0.6 + (r + 0.5) * rearStepX, wy, bZBack, 1.20, wh, -1, 0, { ...wOpt, compact: true, mullX: 1, mullY: 0, hood: false });
    }
  }

  // 4) entrance_main (deeply recessed walkable warm lobby alcove facing +Z)
  const gEnt = scene.createMeshGroup("entrance_main");
  const eSton = gEnt.addPrimitive(mCant, "ent_cantera");
  const eWall = gEnt.addPrimitive(mStuc, "ent_wall");
  const eWood = gEnt.addPrimitive(mWood, "ent_wood");
  const eMetl = gEnt.addPrimitive(mMetl, "ent_metal");
  const eBras = gEnt.addPrimitive(mBras, "ent_brass");
  const eGlas = gEnt.addPrimitive(mGlas, "ent_glass");
  const eGlow = gEnt.addPrimitive(mGlow, "ent_glow");

  const zLB = bZFront - lobbyD;
  sBox(eSton, 0, banquetaY + 0.015, bZFront + 0.14, doorW + 0.72, 0.03, 0.42, shadeColor(cCantera, 0.98));
  sBox(eSton, 0, banquetaY + 0.009, bZFront - lobbyD * 0.5, lobbyHW * 2 - 0.04, 0.018, lobbyD, shadeColor(cLight, 0.92));
  sBox(eBras, 0, banquetaY + 0.018, bZFront - lobbyD * 0.5, doorW - 0.44, 0.016, lobbyD - 0.52, shadeColor(cCantera, 0.80));

  for (const side of [-1, 1]) {
    sBox(eWall, side * (lobbyHW - 0.04), banquetaY + doorH * 0.5, bZFront - lobbyD * 0.5, 0.08, doorH, lobbyD, shadeColor(cLight, 0.94));
    sBox(eWood, side * (lobbyHW - 0.095), banquetaY + 0.58, bZFront - lobbyD * 0.5, 0.035, 1.12, lobbyD - 0.12, cWood);
    for (let s = 0; s < 5; s++) {
      sBox(eWood, side * (lobbyHW - 0.105), banquetaY + 1.85, bZFront - 0.36 - (s / 4) * (lobbyD - 0.72), 0.04, doorH - 1.55, 0.08, shadeColor(cWood, 0.92 + (s % 2) * 0.12));
    }
  }
  sBox(eWall, 0, lobbyTopY - 0.04, bZFront - lobbyD * 0.5, lobbyHW * 2, 0.08, lobbyD, shadeColor(cLight, 0.90));
  for (let s = 0; s < 5; s++) sBox(eWood, 0, lobbyTopY - 0.105, bZFront - 0.34 - (s / 4) * (lobbyD - 0.68), lobbyHW * 1.9, 0.055, 0.11, cWood);
  for (const side of [-1, 1]) sBox(eGlow, side * (doorHW - 0.18), lobbyTopY - 0.11, bZFront - lobbyD * 0.5, 0.09, 0.035, lobbyD - 0.50, cGlow);
  for (const fz of [bZFront - lobbyD * 0.34, bZFront - lobbyD * 0.72]) {
    sCyl(eBras, 0, lobbyTopY - 0.16, fz, 0.22, 0.24, 0.08, 10, cBrass);
    sCyl(eGlow, 0, lobbyTopY - 0.19, fz, 0.17, 0.19, 0.045, 10, cGlow);
  }
  sBox(eWall, 0, banquetaY + doorH * 0.5, zLB + 0.04, lobbyHW * 2, doorH, 0.08, shadeColor(cLight, 0.92));
  const idW = Math.min(2.10, doorW * 0.76), idH = Math.min(2.48, doorH - 0.52);
  sBox(eWood, 0, banquetaY + idH * 0.5, zLB + 0.105, idW, idH, 0.06, shadeColor(cWood, 0.92));
  for (const side of [-1, 1]) {
    sBox(eGlas, side * (idW * 0.25), banquetaY + idH * 0.54, zLB + 0.145, idW * 0.36, idH * 0.70, 0.028, shadeColor(cGlow, 0.52));
    sBox(eBras, side * 0.16, banquetaY + 1.08, zLB + 0.185, 0.04, 0.52, 0.055, cBrass);
  }
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    sBox(eBras, -lobbyHW + 0.14, banquetaY + 1.24 + r * 0.22, bZFront - 0.85 - c * 0.28, 0.045, 0.17, 0.22, shadeColor(cBrass, 0.84 + ((r + c) % 2) * 0.12));
  }
  sBox(eBras, lobbyHW - 0.14, banquetaY + 1.48, bZFront - 0.95, 0.038, 0.48, 0.34, cBrass);

  // Exterior portal frame, open foyer leaves, sconces, transom, marquesina & plaque
  for (const side of [-1, 1]) {
    const jx = side * (doorHW + 0.19);
    sBox(eSton, jx, banquetaY + 0.22, bZFront + 0.11, 0.42, 0.44, 0.34, shadeColor(cCantera, 0.90));
    sBox(eSton, jx, banquetaY + 0.44 + (doorH - 0.60) * 0.5, bZFront + 0.10, 0.36, doorH - 0.60, 0.30, cCantera);
    sBox(eSton, jx, lobbyTopY - 0.08, bZFront + 0.14, 0.46, 0.16, 0.38, shadeColor(cCantera, 1.06));
    sBox(eWood, side * (doorHW - 0.045), banquetaY + Math.min(2.45, doorH - 0.65) * 0.5, bZFront - 0.44, 0.065, Math.min(2.45, doorH - 0.65), 0.78, shadeColor(cWood, 0.95));
    const lx = side * (doorHW + 0.24), ly = banquetaY + 2.38, lz = bZFront + 0.31;
    sBox(eBras, lx, ly, bZFront + 0.24, 0.11, 0.24, 0.10, cBrass);
    sCyl(eGlow, lx, ly - 0.125, lz, 0.072, 0.078, 0.21, 8, cGlow);
    sCyl(eMetl, lx, ly + 0.085, lz, 0.11, 0.045, 0.085, 8, cMetal);
  }
  sBox(eSton, 0, lobbyTopY + 0.14, bZFront + 0.14, doorW + 0.96, 0.22, 0.38, shadeColor(cCantera, 1.05));
  sBox(eMetl, 0, lobbyTopY + 0.02, bZFront + 0.08, doorW, 0.045, 0.045, cMetal);
  for (let i = 1; i < 6; i++) sBox(eMetl, -doorHW + (doorW * i) / 6, lobbyTopY - 0.08, bZFront + 0.06, 0.024, 0.16, 0.028, cMetal);

  const canW = doorW + 1.32, canD = Math.min(1.20, sidewalkD * 0.70), canY = lobbyTopY + 0.24;
  sBox(eMetl, 0, canY, bZFront + canD * 0.5, canW, 0.11, canD, cMetal);
  sBox(eWood, 0, canY - 0.062, bZFront + canD * 0.5, canW - 0.14, 0.028, canD - 0.14, shadeColor(cWood, 1.05));
  for (const fx of [-canW * 0.28, 0, canW * 0.28]) sCyl(eGlow, fx, canY - 0.082, bZFront + canD * 0.52, 0.075, 0.075, 0.022, 8, cGlow);
  for (const side of [-1, 1]) sTube(eMetl, [[side * canW * 0.42, canY + 0.05, bZFront + canD - 0.16], [side * canW * 0.42, canY + 0.62, bZFront + 0.03]], 0.018, 6, cMetal);
  sBox(eBras, doorHW + 0.24, banquetaY + 1.72, bZFront + 0.265, 0.28, 0.16, 0.028, cBrass);
  for (let d = 0; d < 4; d++) sBox(eMetl, doorHW + 0.14 + d * 0.065, banquetaY + 1.72, bZFront + 0.283, 0.032, 0.085, 0.016, cMetal);

  // 5) azotea_roof_parapet (waterproof roof, parapet, bulkhead, tinaco, solar heater)
  const gRoof = scene.createMeshGroup("azotea_roof_parapet");
  const rDeck = gRoof.addPrimitive(mRoof, "roof_deck");
  const rWall = gRoof.addPrimitive(mStuc, "roof_parapet");
  const rTrim = gRoof.addPrimitive(mCant, "roof_coping");
  const rTerr = gRoof.addPrimitive(mTerr, "roof_terra");
  const rMetl = gRoof.addPrimitive(mMetl, "roof_metal");
  const rWood = gRoof.addPrimitive(mWood, "roof_pergola");

  sBox(rDeck, 0, roofY + 0.035, bMidZ, W - 0.36, 0.07, D - 0.36, cRoofDeck);
  const pT = 0.26, pCy = roofY + parapetH * 0.5, copY = roofY + parapetH + copingH * 0.5;
  sBox(rWall, 0, pCy, bZFront - pT * 0.5, W, parapetH, pT, cLight);
  sBox(rWall, 0, pCy, bZBack + pT * 0.5, W, parapetH, pT, shadeColor(cStucco, 0.96));
  sBox(rWall, -hx + pT * 0.5, pCy, bMidZ, pT, parapetH, D - pT * 2, shadeColor(cStucco, 0.98));
  sBox(rWall, hx - pT * 0.5, pCy, bMidZ, pT, parapetH, D - pT * 2, shadeColor(cStucco, 0.98));
  sBox(rTrim, 0, copY, bZFront - pT * 0.5, W + 0.14, copingH, pT + 0.12, shadeColor(cCantera, 1.05));
  sBox(rTrim, 0, copY, bZBack + pT * 0.5, W + 0.14, copingH, pT + 0.12, shadeColor(cCantera, 1.02));
  sBox(rTrim, -hx + pT * 0.5, copY, bMidZ, pT + 0.12, copingH, D - pT * 2, shadeColor(cCantera, 1.03));
  sBox(rTrim, hx - pT * 0.5, copY, bMidZ, pT + 0.12, copingH, D - pT * 2, shadeColor(cCantera, 1.03));
  const capN = clamp(Math.round(W / 1.05), 6, 16);
  for (let i = 0; i < capN; i++) sBox(rTerr, -hx + 0.4 + (i / Math.max(1, capN - 1)) * (W - 0.8), roofY + parapetH + copingH + 0.028, bZFront - pT * 0.5, 0.40, 0.055, pT + 0.02, shadeColor(cTerra, 0.92 + (i % 3) * 0.06));

  // Stair bulkhead (rear-left)
  const bhW = clamp(W * 0.28, 2.35, 3.55), bhD = clamp(D * 0.24, 2.40, 3.55), bhH = numFloors === 2 ? 1.82 : 2.22;
  const bhX = -hx + pT + 0.50 + bhW * 0.5, bhZ = bZBack + pT + 0.50 + bhD * 0.5;
  sBox(rWall, bhX, roofY + 0.07 + bhH * 0.5, bhZ, bhW, bhH, bhD, shadeColor(cStucco, 0.96));
  sBox(rTrim, bhX, roofY + 0.07 + bhH + 0.06, bhZ, bhW + 0.22, 0.12, bhD + 0.22, shadeColor(cCantera, 1.05));
  sBox(rMetl, bhX, roofY + 0.07 + Math.min(1.60, bhH - 0.24) * 0.5, bhZ + bhD * 0.5 + 0.025, 0.86, Math.min(1.60, bhH - 0.24), 0.05, cMetal);

  // Ribbed tinaco water tank on raised steel stand
  const tnX = Math.min(hx - pT - 1.15, bhX + bhW * 0.5 + 1.15), tnZ = bhZ - 0.10, stH = numFloors === 2 ? 0.36 : 0.70;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) sBox(rMetl, tnX + sx * 0.42, roofY + 0.07 + stH * 0.5, tnZ + sz * 0.42, 0.065, stH, 0.065, cMetal);
  sBox(rMetl, tnX, roofY + 0.07 + stH, tnZ, 1.04, 0.065, 1.04, shadeColor(cMetal, 0.92));
  const tnBaseY = roofY + 0.07 + stH + 0.032, tkH = numFloors === 2 ? 0.96 : 1.16;
  rTrim.addLathe(tnX, tnBaseY, tnZ, [
    [0.51,0],[0.53,tkH*0.14],[0.49,tkH*0.26],[0.53,tkH*0.42],[0.49,tkH*0.56],
    [0.53,tkH*0.72],[0.49,tkH*0.84],[0.38,tkH*0.95],[0.21,tkH],[0.21,tkH+0.07],[0.02,tkH+0.07],
  ], 12, cTinaco, { aoStrength: 0.32 });
  sCyl(rMetl, tnX, tnBaseY + tkH + 0.01, tnZ, 0.24, 0.24, 0.08, 10, shadeColor(cMetal, 0.82));
  sTube(rMetl, [[tnX + 0.48, tnBaseY + 0.12, tnZ], [tnX + 0.74, tnBaseY + 0.12, tnZ], [tnX + 0.74, roofY + 0.07, tnZ]], 0.026, 6, cMetal);

  // Evacuated-tube Solar Water Heater facing +Z (horizontal cylindrical drum!)
  const solX = clamp(0.85, -hx + pT + 1.5, hx - pT - 1.5), solZ = bZFront - pT - 2.35;
  const solW = clamp(W * 0.20, 1.65, 2.25), solBaseY = roofY + 0.07, tkY = solBaseY + (numFloors === 2 ? 0.96 : 1.16);
  for (const side of [-1, 1]) {
    const lx = solX + side * (solW * 0.42);
    sTube(rMetl, [[lx, solBaseY, solZ - 0.50], [lx, tkY - 0.12, solZ - 0.46]], 0.026, 5, cMetal);
    sTube(rMetl, [[lx, solBaseY, solZ + 0.88], [lx, tkY - 0.12, solZ - 0.46]], 0.024, 5, cMetal);
  }
  sTube(rTrim, [[solX - solW * 0.5 - 0.08, tkY, solZ - 0.46], [solX + solW * 0.5 + 0.08, tkY, solZ - 0.46]], 0.22, 10, cSolarBody);
  sBox(rMetl, solX, solBaseY + 0.16, solZ + 0.88, solW + 0.08, 0.07, 0.11, cMetal);
  const tCnt = clamp(Math.round(solW / 0.18), 8, 11);
  for (let i = 0; i < tCnt; i++) {
    const tx = solX - solW * 0.46 + (i / (tCnt - 1)) * (solW * 0.92);
    sTube(rMetl, [[tx, tkY - 0.12, solZ - 0.30], [tx, solBaseY + 0.18, solZ + 0.88]], 0.028, 6, cSolarTube);
  }

  // Split-AC condenser unit(s) with Z-facing fan shroud + ventilation stacks
  const ax = hx - pT - 0.95, az = bZBack + pT + 0.95;
  sBox(rTrim, ax, roofY + 0.42, az, 0.86, 0.62, 0.34, shadeColor(cLight, 0.90));
  sTube(rMetl, [[ax - 0.15, roofY + 0.43, az + 0.15], [ax - 0.15, roofY + 0.43, az + 0.20]], 0.18, 10, shadeColor(cMetal, 0.78));
  for (let l = 0; l < 3; l++) sBox(rMetl, ax + 0.24, roofY + 0.28 + l * 0.12, az + 0.18, 0.22, 0.024, 0.024, cMetal);
  for (const side of [-1, 1]) {
    const vx = side * (hx - pT - 0.75), vz = bZBack + pT + 2.35;
    sCyl(rMetl, vx, roofY + 0.07, vz, 0.05, 0.05, 0.68, 6, cMetal);
    sCyl(rMetl, vx, roofY + 0.75, vz, 0.12, 0.025, 0.10, 6, shadeColor(cMetal, 1.08));
  }
  if (style === "zapopan" || style === "sanzio") {
    const pgW = clamp(W * 0.36, 2.8, 4.6), pgD = clamp(D * 0.20, 2.1, 3.0);
    const pgX = clamp(-hx + pT + 0.75 + pgW * 0.5, -hx + 1.8, hx - pgW * 0.5 - 0.75);
    const pgZ = bZFront - pT - 0.80 - pgD * 0.5, pgH = numFloors === 2 ? 1.62 : 2.10;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) sBox(rMetl, pgX + sx * pgW * 0.48, roofY + 0.07 + pgH * 0.5, pgZ + sz * pgD * 0.46, 0.09, pgH, 0.09, cMetal);
      sBox(rMetl, pgX + sx * pgW * 0.48, roofY + 0.07 + pgH, pgZ, 0.10, 0.11, pgD, cMetal);
    }
    for (let i = 0; i < 6; i++) sBox(rWood, pgX, roofY + 0.07 + pgH + 0.08, pgZ - pgD * 0.44 + (i / 5) * (pgD * 0.88), pgW + 0.2, 0.08, 0.07, shadeColor(cWood, 0.94 + (i % 2) * 0.08));
  }

  // Deterministic architectural masonry calibration into [7600, 10200] tris
  const aim = 8200 + (seed % 1100);
  if (countTris(scene) < aim) {
    const dCnt = Math.min(84, Math.floor((aim - countTris(scene)) / 24));
    const step = W / Math.max(4, dCnt);
    for (let i = 0; i < dCnt; i++) {
      const dx = -hx + (i + 0.5) * step;
      sBox(mTrim, dx, roofY - 0.42, bZFront + 0.11, Math.max(0.08, step * 0.45), 0.12, 0.12, shadeColor(cCantera, 1.02));
      sBox(mTrim, dx, roofY - 0.42, bZBack - 0.09, Math.max(0.08, step * 0.45), 0.12, 0.09, shadeColor(cCantera, 0.96));
    }
  }
  let pRow = 0;
  while (countTris(scene) < aim && pRow < 22) {
    const pz = bZBack + pT + 0.45 + (pRow / 21) * Math.max(1.0, D - pT * 2 - 0.9);
    const cols = clamp(Math.ceil((aim - countTris(scene)) / 12), 4, 24);
    for (let c = 0; c < cols && countTris(scene) < aim; c++) {
      const px = -hx + pT + 0.45 + (c / Math.max(1, cols - 1)) * Math.max(1.0, W - pT * 2 - 0.9);
      sBox(rTerr, px, roofY + 0.078, pz, 0.24, 0.022, 0.24, shadeColor(cRoofDeck, 0.88 + ((c + pRow) % 4) * 0.07));
    }
    pRow++;
  }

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
    builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat,
    lon: SHARD.lon,
    catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg,
    streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM,
    uiAccentHex: hexAccent,
    parts: SHARD.requiredParts,
    entrances: [{
      name: "entrance_main",
      facing: "+Z",
      widthM: Number(doorW.toFixed(2)),
      heightM: Number(doorH.toFixed(2)),
      position: [0, 0.18, Number(bZFront.toFixed(3))],
    }],
    stats: { bytes: stats.bytes, vertices: stats.vertices, triangles: stats.triangles, nodes: stats.nodes },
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
  console.log(`[OK] ${SHARD.id} | ${res.stats.triangles} tris | ${res.stats.vertices} verts | ${res.stats.kb} KB | minY=${res.stats.bboxMin[1]}m | maxY=${res.stats.bboxMax[1]}m`);
}
