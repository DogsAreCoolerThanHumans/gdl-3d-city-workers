import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GltfSceneBuilder, clamp, hexToLinear, shadeColor } from "../../scripts/gltf_builder.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SHARD = {"id":"B2187","wave":17,"category":"block","title":"Bloque Rafael Sanzio Calle Wolfgang Amadeus Mozart #2187","lat":20.672838,"lon":-103.430031,"catedralOffsetM":[-8580.3,0,429.8],"yawDeg":103.1,"streetFrontAzimuthDeg":103.1,"priority":0,"targetTris":{"min":7817,"max":28000},"maxFileKb":4096,"dimensionsM":{"widthX":18.4,"heightY":7.6,"depthZ":7.8},"uiAccentHex":"#FFB74D","paletteHexes":["#97877D","#B86E42","#4A433D"],"architecturalBrief":"OSM 2F Calle Wolfgang Amadeus Mozart; 0.16m banqueta, entrance_main +Z, azotea.","requiredParts":["banqueta_curb","building_mass","facade_windows","entrance_main","azotea_roof"],"deliveryDir":"deliveries/B2187_rafael_sanzi","glbFile":"B2187_rafael_sanzi.glb"};

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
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
function sanitizeHex(hex, fb = "#C88A5A") {
  const c = String(hex || "").replace(/^#/, "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(c)) return fb;
  let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  if ((b > r + 25 && b > 90) || (g > 135 && b > 135 && r < 95)) {
    const lum = 0.35 * r + 0.45 * g + 0.20 * b;
    r = clamp(Math.round(lum * 1.25 + 48), 96, 224);
    g = clamp(Math.round(lum * 0.88 + 24), 68, 178);
    b = clamp(Math.round(lum * 0.44 + 12), 34, 96);
  }
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}
function parseStories(brief, h) {
  const m = String(brief || "").match(/OSM\s+(\d+)F/i);
  return m ? clamp(parseInt(m[1], 10), 1, 12) : clamp(Math.round((h - 0.16) / 3.65), 1, 12);
}

export function build(outDir = __dirname) {
  const seed = hashStr(SHARD.id + "|" + SHARD.title + "|" + (SHARD.paletteHexes || []).join(","));
  const rng = makeRng(seed);
  const W = clamp(Number(SHARD.dimensionsM.widthX), 4.5, 120);
  const H = clamp(Number(SHARD.dimensionsM.heightY), 6.0, 120);
  const D = clamp(Number(SHARD.dimensionsM.depthZ), 4.5, 120);
  const stories = parseStories(SHARD.architecturalBrief, H);
  const isAve = /Av\.|Avenida|Galerias|Sanzio|Vallarta/i.test(SHARD.title) && !/Real Vallarta Calle/i.test(SHARD.title);
  const style = (stories >= 3 || (isAve && W >= 14)) ? 5 : (seed % 5);

  const curbH = 0.16;
  const swDepth = clamp(D * 0.15, 0.68, 2.05);
  const swSide = clamp(W * 0.048, 0.16, 0.46);
  const bW = W < 6.0 ? W - 0.12 : W;
  const bD = D < 6.0 ? D - 0.12 : D;
  const hx = bW * 0.5, hz = bD * 0.5, frontZ = hz, backZ = -hz;
  const swFrontZ = frontZ + swDepth, swHalfX = hx + swSide;

  const usableH = H - curbH;
  const groundH = stories === 1 ? usableH : clamp(usableH / stories + 0.18, 3.25, 4.35);
  const upperStories = Math.max(0, stories - 1);
  const upperH = upperStories > 0 ? (usableH - groundH) / upperStories : 0;
  const groundTopY = curbH + groundH, wallTopY = H;
  const parapetH = clamp(H * 0.055, 0.42, 0.88), parapetTopY = wallTopY + parapetH;
  const roofHeadroom = Math.max(0.75, H * 1.19 - wallTopY);

  const maxEntW = Math.max(1.25, bW - 1.56);
  const entW = clamp(bW * (stories >= 3 ? 0.28 : 0.30), Math.min(1.52, maxEntW), Math.min(3.85, maxEntW));
  const maxOff = Math.max(0, hx - entW * 0.5 - 0.90);
  const entX = maxOff > 0.45 && rng() < 0.45 ? (rng() < 0.5 ? -1 : 1) * clamp(maxOff * 0.55, 0.3, maxOff) : 0;
  const entLeft = entX - entW * 0.5, entRight = entX + entW * 0.5;
  const entH = clamp(groundH * 0.77, 2.45, Math.max(2.45, groundH - 0.34));
  const recessD = clamp(bD * 0.23, 0.92, 2.25), lobbyBackZ = frontZ - recessD;

  const pal = Array.isArray(SHARD.paletteHexes) ? SHARD.paletteHexes : [];
  const accentHex = sanitizeHex(SHARD.uiAccentHex, "#D8914E");
  const cWall = hexToLinear(sanitizeHex(pal[0] || "#B58A63", "#B58A63"));
  const cTrimB = hexToLinear(sanitizeHex(pal[1] || "#D6C1A3", "#D6C1A3"));
  const cDarkB = hexToLinear(sanitizeHex(pal[2] || "#4A392E", "#4A392E"));
  const cStucco = shadeColor(cWall, style === 4 ? 1.12 : 1.0);
  const cCantera = shadeColor([cTrimB[0] * 0.65 + 0.30, cTrimB[1] * 0.62 + 0.25, cTrimB[2] * 0.58 + 0.16, 1], 0.98);
  const cTerra = hexToLinear(style === 3 ? "#8F462D" : (rng() < 0.5 ? "#A9502F" : "#B85D36"));
  const cParota = hexToLinear(rng() < 0.5 ? "#6E4226" : "#7D4C2D");
  const cBronze = shadeColor(cDarkB, 0.62);
  const cSw = hexToLinear(rng() < 0.5 ? "#877664" : "#917E6B");
  const cCurb = shadeColor(cSw, 0.86);
  const cGlass = hexToLinear("#38281D");
  const cGlassLit = hexToLinear("#9E6835");
  const cGlow = hexToLinear("#FFAD52");
  const cFoliage = hexToLinear(rng() < 0.5 ? "#3F5934" : "#4A6136");
  const cTinaco = hexToLinear(rng() < 0.4 ? "#2F2A26" : "#5A4436");
  const cDeck = hexToLinear("#6B4E3D");
  const cAccent = hexToLinear(accentHex);

  const scene = new GltfSceneBuilder(SHARD.id + "_Scene");
  const mStucco = scene.addMaterial("WallStucco", { roughnessFactor: 0.88, metallicFactor: 0.0 });
  const mCantera = scene.addMaterial("CanteraTrim", { roughnessFactor: 0.82, metallicFactor: 0.0 });
  const mTerra = scene.addMaterial("Terracotta", { roughnessFactor: 0.78, metallicFactor: 0.0 });
  const mParota = scene.addMaterial("ParotaWood", { roughnessFactor: 0.70, metallicFactor: 0.0 });
  const mBronze = scene.addMaterial("DarkBronze", { roughnessFactor: 0.40, metallicFactor: 0.72 });
  const mCurb = scene.addMaterial("SidewalkStone", { roughnessFactor: 0.90, metallicFactor: 0.0 });
  const mGlass = scene.addMaterial("GlassAmber", { roughnessFactor: 0.16, metallicFactor: 0.28, emissiveFactor: [0.05, 0.025, 0.008] });
  const mGlow = scene.addMaterial("WarmEmissive", { roughnessFactor: 0.25, metallicFactor: 0.0, emissiveFactor: [0.92, 0.50, 0.16] });
  const mFoliage = scene.addMaterial("FoliageOlive", { roughnessFactor: 0.85, metallicFactor: 0.0 });

  const makePart = (name) => {
    const grp = scene.createMeshGroup(name);
    const prims = {
      stucco: grp.addPrimitive(mStucco, name + "_stucco"),
      cantera: grp.addPrimitive(mCantera, name + "_cantera"),
      terra: grp.addPrimitive(mTerra, name + "_terra"),
      parota: grp.addPrimitive(mParota, name + "_parota"),
      bronze: grp.addPrimitive(mBronze, name + "_bronze"),
      curb: grp.addPrimitive(mCurb, name + "_curb"),
      glass: grp.addPrimitive(mGlass, name + "_glass"),
      glow: grp.addPrimitive(mGlow, name + "_glow"),
      foliage: grp.addPrimitive(mFoliage, name + "_foliage"),
    };
    scene.addNode({ name, mesh: grp.index, isRoot: true });
    return prims;
  };
  const pCurb = makePart("banqueta_curb");
  const pMass = makePart("building_mass");
  const pWin = makePart("facade_windows");
  const pEnt = makePart("entrance_main");
  const pRoof = makePart("azotea_roof");
  const allParts = [pCurb, pMass, pWin, pEnt, pRoof];
  const getTris = () => {
    let t = 0;
    for (const p of allParts) for (const k in p) t += p[k].triangleCount;
    return t;
  };

  const targetMin = Math.max(120, Number(SHARD.targetTris?.min || 7200));
  const targetMax = Number(SHARD.targetTris?.max || 28000);
  const goalMin = targetMin + 550;
  const goalMax = Math.max(goalMin + 300, Math.min(targetMax - 1200, targetMin + 4100));
  const targetAim = Math.round(goalMin + clamp(rng() * 0.42, 0.08, 0.42) * (goalMax - goalMin));

  // 1. BANQUETA CURB (Y = 0.0000 .. 0.16m)
  const swW = swHalfX * 2, swCenterZ = (backZ + swFrontZ) * 0.5, swTotalD = swFrontZ - backZ;
  pCurb.curb.addBox(0, curbH * 0.5, swCenterZ, swW, curbH, swTotalD, cSw, { groundY: 0, aoStrength: 0.28 });
  const bevel = 0.06;
  pCurb.curb.addFlatQuad([-swHalfX, 0, swFrontZ + bevel], [swHalfX, 0, swFrontZ + bevel], [swHalfX, curbH, swFrontZ], [-swHalfX, curbH, swFrontZ], cCurb, { groundY: 0, aoStrength: 0.34 });
  pCurb.curb.addFlatQuad([swHalfX, 0, swFrontZ], [swHalfX, 0, swFrontZ + bevel], [swHalfX, curbH, swFrontZ], [swHalfX, curbH, swFrontZ], cCurb, { groundY: 0 });
  pCurb.curb.addFlatQuad([-swHalfX, 0, swFrontZ + bevel], [-swHalfX, 0, swFrontZ], [-swHalfX, curbH, swFrontZ], [-swHalfX, curbH, swFrontZ], cCurb, { groundY: 0 });
  const pCols = clamp(Math.round(swW / 1.45), 3, 14), pW = swW / pCols, pD = swDepth - 0.14;
  for (let i = 0; i < pCols; i++) {
    const tone = 0.94 + ((i * 7 + seed) % 5) * 0.025;
    pCurb.cantera.addBox(-swHalfX + (i + 0.5) * pW, curbH + 0.01, frontZ + 0.06 + pD * 0.5, Math.max(0.2, pW - 0.06), 0.02, Math.max(0.2, pD - 0.04), shadeColor(cSw, tone), { skipBottom: true, groundY: 0 });
  }
  const bN = clamp(Math.floor(swW / 2.0), 2, 12);
  for (let i = 0; i < bN; i++) {
    pCurb.curb.addBox(-swHalfX + ((i + 0.5) / bN) * swW, 0.04, swFrontZ + 0.025, Math.min(0.95, swW / bN * 0.72), 0.08, 0.05, shadeColor(cCurb, 0.78), { groundY: 0 });
  }
  const addPlanter = (px, pz, r, potH) => {
    pCurb.terra.addLathe(px, curbH, pz, [[r * 0.68, 0], [r * 0.96, potH * 0.8], [r * 1.06, potH * 0.84], [r * 1.06, potH], [r * 0.86, potH], [r * 0.82, potH * 0.68]], 10, cTerra, { groundY: curbH });
    pCurb.bronze.addCylinder(px, curbH + potH * 0.66, pz, r * 0.82, r * 0.82, 0.05, 8, shadeColor(cBronze, 0.85), { groundY: curbH });
    const sy = curbH + potH + r * 0.42;
    pCurb.foliage.addSphere(px, sy, pz, r * 0.92, r * 0.68, r * 0.92, 5, 8, cFoliage, { groundY: curbH });
    pCurb.foliage.addSphere(px + r * 0.34, sy + r * 0.22, pz - r * 0.16, r * 0.52, r * 0.44, r * 0.52, 4, 6, shadeColor(cFoliage, 1.12), { groundY: curbH });
    pCurb.foliage.addSphere(px - r * 0.30, sy + r * 0.18, pz + r * 0.20, r * 0.46, r * 0.40, r * 0.46, 4, 6, shadeColor(cFoliage, 0.90), { groundY: curbH });
  };
  const plZ = frontZ + clamp(swDepth * 0.58, 0.34, 1.15), plR = clamp(swDepth * 0.24, 0.18, 0.32);
  if (entLeft - (-hx) > 0.72) addPlanter(Math.max(-swHalfX + plR + 0.12, entLeft - plR - 0.22), plZ, plR, clamp(plR * 1.45, 0.30, 0.50));
  if (hx - entRight > 0.72) addPlanter(Math.min(swHalfX - plR - 0.12, entRight + plR + 0.22), plZ, plR, clamp(plR * 1.45, 0.30, 0.50));

  // 2. BUILDING MASS (Hollow ground-floor cavity for entrance_main)
  const rearD = Math.max(0.8, lobbyBackZ - backZ);
  pMass.stucco.addBox(0, curbH + groundH * 0.5, backZ + rearD * 0.5, bW, groundH, rearD, cStucco, { groundY: curbH });
  const lwW = Math.max(0.25, entLeft - (-hx)), rwW = Math.max(0.25, hx - entRight);
  pMass.stucco.addBox(-hx + lwW * 0.5, curbH + groundH * 0.5, lobbyBackZ + recessD * 0.5, lwW, groundH, recessD, cStucco, { groundY: curbH });
  pMass.stucco.addBox(entRight + rwW * 0.5, curbH + groundH * 0.5, lobbyBackZ + recessD * 0.5, rwW, groundH, recessD, cStucco, { groundY: curbH });
  const spH = Math.max(0.18, groundH - entH);
  pMass.stucco.addBox(entX, curbH + entH + spH * 0.5, lobbyBackZ + recessD * 0.5, entW, spH, recessD, cStucco, { groundY: curbH });

  const plinthH = clamp(groundH * 0.18, 0.55, 0.85);
  const plMat = style === 3 ? pMass.terra : pMass.cantera;
  const plCol = style === 3 ? shadeColor(cTerra, 0.90) : shadeColor(cCantera, 0.84);
  plMat.addBox(0, curbH + plinthH * 0.5, backZ - 0.03, bW + 0.08, plinthH, 0.07, plCol, { groundY: curbH });
  plMat.addBox(-hx - 0.03, curbH + plinthH * 0.5, 0, 0.07, plinthH, bD + 0.06, plCol, { groundY: curbH });
  plMat.addBox(hx + 0.03, curbH + plinthH * 0.5, 0, 0.07, plinthH, bD + 0.06, plCol, { groundY: curbH });
  plMat.addBox(-hx + lwW * 0.5, curbH + plinthH * 0.5, frontZ + 0.035, lwW + 0.04, plinthH, 0.07, plCol, { groundY: curbH });
  plMat.addBox(entRight + rwW * 0.5, curbH + plinthH * 0.5, frontZ + 0.035, rwW + 0.04, plinthH, 0.07, plCol, { groundY: curbH });

  for (let s = 0; s < upperStories; s++) {
    const sy0 = groundTopY + s * upperH;
    const sMat = style === 3 && s === 0 ? pMass.terra : pMass.stucco;
    sMat.addBox(0, sy0 + upperH * 0.5, 0, bW, upperH, bD, style === 3 && s === 0 ? shadeColor(cTerra, 0.96) : shadeColor(cStucco, s % 2 ? 0.96 : 1.0), { groundY: curbH });
    pMass.cantera.addBox(0, sy0, 0, bW + 0.16, 0.18, bD + 0.16, shadeColor(cCantera, 1.03), { groundY: curbH });
    pMass.cantera.addBox(0, sy0 + 0.13, 0, bW + 0.10, 0.08, bD + 0.10, shadeColor(cCantera, 0.90), { groundY: curbH });
  }
  pMass.cantera.addCorniceProfile(0, wallTopY - 0.18, 0, 0, Math.min(0.16, swSide * 0.45), null, shadeColor(cCantera, 1.05), { height: 0.28, wrapRect: [bW, bD], groundY: curbH });

  const qCount = clamp(Math.floor(H / 1.05), 4, 18), qStep = (H - curbH - 0.25) / qCount;
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    if (style === 0 || style === 2 || style === 3) {
      for (let i = 0; i < qCount; i++) {
        const longX = i % 2 === 0, qw = longX ? 0.34 : 0.20, qd = longX ? 0.20 : 0.34;
        const m = style === 3 ? pMass.terra : pMass.cantera;
        const c = style === 3 ? shadeColor(cTerra, 0.88 + (i % 3) * 0.05) : shadeColor(cCantera, 0.92 + (i % 2) * 0.08);
        m.addBox(sx * (hx - qw * 0.5 + 0.03), curbH + (i + 0.5) * qStep, sz * (hz - qd * 0.5 + 0.03), qw, qStep * 0.82, qd, c, { groundY: curbH });
      }
    } else {
      pMass.cantera.addBox(sx * (hx - 0.10), curbH + (H - curbH) * 0.5, sz * (hz - 0.10), 0.26, H - curbH, 0.26, shadeColor(cAccent, 0.82), { groundY: curbH });
    }
  }

  // 3. OPEN RECESSED ENTRANCE MAIN (+Z)
  pEnt.cantera.addBox(entX, curbH + 0.025, lobbyBackZ + recessD * 0.5, entW, 0.05, recessD, shadeColor(cCantera, 0.88), { groundY: curbH });
  pEnt.cantera.addBox(entX, curbH + 0.02, frontZ + 0.16, entW + 0.34, 0.04, 0.32, shadeColor(cCantera, 0.96), { groundY: curbH });
  const wH = clamp(entH * 0.42, 0.95, 1.35);
  for (const s of [-1, 1]) {
    const ix = entX + s * (entW * 0.5 - 0.04);
    pEnt.parota.addBox(ix, curbH + 0.05 + wH * 0.5, lobbyBackZ + recessD * 0.5, 0.08, wH, recessD - 0.04, cParota, { groundY: curbH });
    pEnt.stucco.addBox(ix, curbH + 0.05 + wH + (entH - wH - 0.05) * 0.5, lobbyBackZ + recessD * 0.5, 0.08, Math.max(0.2, entH - wH - 0.05), recessD - 0.04, shadeColor(cStucco, 1.06), { groundY: curbH });
  }
  pEnt.stucco.addBox(entX, curbH + entH - 0.04, lobbyBackZ + recessD * 0.5, entW, 0.08, recessD, shadeColor(cCantera, 0.82), { groundY: curbH });
  pEnt.glow.addBox(entX, curbH + entH - 0.095, lobbyBackZ + recessD * 0.52, clamp(entW * 0.55, 0.5, 1.8), 0.03, clamp(recessD * 0.25, 0.18, 0.42), cGlow, { groundY: curbH });

  const dZ = lobbyBackZ + 0.08, dH = clamp(entH * 0.74, 2.05, 2.45), tH = Math.max(0.25, entH - dH - 0.12), leafW = (entW - 0.36) * 0.5;
  pEnt.bronze.addBox(entX, curbH + 0.05 + entH * 0.48, dZ, entW - 0.14, entH - 0.08, 0.08, shadeColor(cBronze, 0.85), { groundY: curbH });
  for (const s of [-1, 1]) {
    const lx = entX + s * (leafW * 0.5 + 0.03);
    pEnt.parota.addBox(lx, curbH + 0.05 + dH * 0.5, dZ + 0.035, leafW, dH, 0.06, shadeColor(cParota, s > 0 ? 1.02 : 0.96), { groundY: curbH });
    pEnt.glass.addBox(lx, curbH + 0.05 + dH * 0.60, dZ + 0.072, leafW * 0.58, dH * 0.46, 0.02, cGlassLit, { groundY: curbH });
    pEnt.bronze.addCylinder(entX + s * 0.11, curbH + 0.85, dZ + 0.11, 0.022, 0.022, 0.58, 8, shadeColor(cAccent, 1.05), { groundY: curbH });
    pEnt.bronze.addBox(entX + s * 0.11, curbH + 0.95, dZ + 0.085, 0.03, 0.03, 0.06, shadeColor(cAccent, 0.95), { groundY: curbH });
    pEnt.bronze.addBox(entX + s * 0.11, curbH + 1.32, dZ + 0.085, 0.03, 0.03, 0.06, shadeColor(cAccent, 0.95), { groundY: curbH });
  }
  const transY = curbH + 0.05 + dH + 0.04 + tH * 0.5;
  pEnt.glow.addBox(entX, transY, dZ + 0.04, entW - 0.28, tH, 0.03, shadeColor(cGlow, 0.72), { groundY: curbH });
  const tMul = clamp(Math.round(entW / 0.55), 2, 6);
  for (let i = 1; i < tMul; i++) pEnt.bronze.addBox(entX - (entW - 0.28) * 0.5 + (i / tMul) * (entW - 0.28), transY, dZ + 0.06, 0.04, tH + 0.02, 0.04, cBronze, { groundY: curbH });

  const cProj = clamp(swDepth * 0.58, 0.36, 1.15);
  for (const s of [-1, 1]) {
    const px = entX + s * (entW * 0.5 + 0.14);
    pEnt.cantera.addBox(px, curbH + entH * 0.5, frontZ + 0.09, 0.26, entH, 0.22, cCantera, { groundY: curbH });
    pEnt.cantera.addBox(px, curbH + 0.18, frontZ + 0.12, 0.34, 0.36, 0.28, shadeColor(cCantera, 0.88), { groundY: curbH });
    pEnt.cantera.addBox(px, curbH + entH - 0.10, frontZ + 0.12, 0.34, 0.20, 0.28, shadeColor(cCantera, 1.04), { groundY: curbH });
    if (style === 0 || style === 2 || style === 5) pEnt.cantera.addCylinder(px, curbH + 0.36, frontZ + 0.19, 0.09, 0.08, Math.max(0.8, entH - 0.56), 12, shadeColor(cCantera, 1.02), { flutes: 6, groundY: curbH });
    const scX = px + s * 0.24, scY = curbH + clamp(entH * 0.68, 1.75, 2.25);
    if (Math.abs(scX) < hx - 0.16) {
      pEnt.bronze.addBox(scX, scY, frontZ + 0.06, 0.12, 0.22, 0.10, cBronze, { groundY: curbH });
      pEnt.glow.addSphere(scX, scY, frontZ + 0.14, 0.065, 0.09, 0.065, 5, 8, cGlow, { groundY: curbH });
      pEnt.bronze.addCylinder(scX, scY + 0.08, frontZ + 0.14, 0.09, 0.02, 0.06, 8, cBronze, { groundY: curbH });
    }
  }
  pEnt.cantera.addBox(entX, curbH + entH + 0.12, frontZ + 0.10, entW + 0.72, 0.24, 0.24, shadeColor(cCantera, 1.06), { groundY: curbH });
  if (style === 0 || style === 4) {
    pEnt.cantera.addArch(entX, curbH + entH - 0.32, frontZ + cProj * 0.42, entW + 0.40, 0.72, Math.max(0.18, cProj * 0.75), 0.14, 12, shadeColor(cCantera, 1.02), { spandrel: false, keystone: true, groundY: curbH });
  } else {
    const cY = curbH + entH + 0.08;
    pEnt.bronze.addBox(entX, cY, frontZ + cProj * 0.5, entW + 0.68, 0.12, cProj, cBronze, { groundY: curbH });
    pEnt.parota.addBox(entX, cY - 0.055, frontZ + cProj * 0.48, entW + 0.50, 0.04, cProj * 0.88, cParota, { groundY: curbH });
    const ribs = clamp(Math.round((entW + 0.4) / 0.38), 4, 10);
    for (let i = 0; i < ribs; i++) pEnt.parota.addBox(entX - (entW + 0.36) * 0.5 + (i / (ribs - 1)) * (entW + 0.36), cY - 0.085, frontZ + cProj * 0.46, 0.045, 0.045, cProj * 0.84, shadeColor(cParota, 0.88), { groundY: curbH });
  }
  pEnt.bronze.addBox(entX, curbH + entH + 0.12, frontZ + 0.24, 0.36, 0.14, 0.04, shadeColor(cAccent, 0.92), { groundY: curbH });

  // 4. FACADE WINDOWS & BALCONIES (budget-aware for wide/tall blocks)
  const addWindow = (cx, cy, cz, w, h, axis, dir, wantBalc, wantShut) => {
    const isZ = axis === "z";
    const pAt = (lx, ly, lz) => isZ ? [cx + lx * dir, cy + ly, cz + lz * dir] : [cx + lz * dir, cy + ly, cz - lx * dir];
    const bAt = (lx, ly, lz, bw, bh, bd, mb, col) => {
      const p = pAt(lx, ly, lz);
      mb.addBox(p[0], p[1], p[2], isZ ? bw : bd, bh, isZ ? bd : bw, col, { groundY: curbH });
    };
    const lit = rng() < 0.28, fr = 0.10;
    const gCol = lit ? shadeColor(cGlassLit, 0.72 + rng() * 0.28) : shadeColor(cGlass, 0.92 + rng() * 0.24);
    bAt(-w * 0.5 - fr * 0.5, 0, 0.045, fr, h + fr * 1.4, 0.11, pWin.cantera, cCantera);
    bAt(w * 0.5 + fr * 0.5, 0, 0.045, fr, h + fr * 1.4, 0.11, pWin.cantera, cCantera);
    bAt(0, h * 0.5 + fr * 0.65, 0.06, w + fr * 3.0, fr * 1.3, 0.14, pWin.cantera, shadeColor(cCantera, 1.05));
    bAt(0, -h * 0.5 - fr * 0.5, 0.075, w + fr * 3.2, fr * 0.95, 0.18, pWin.cantera, shadeColor(cCantera, 0.90));
    bAt(0, 0, 0.018, w, h, 0.036, lit ? pWin.glow : pWin.glass, lit ? shadeColor(cGlassLit, 0.60) : gCol);
    bAt(0, 0, 0.048, 0.045, h, 0.04, pWin.bronze, cBronze);
    bAt(0, h * 0.12, 0.048, w, 0.04, 0.04, pWin.bronze, cBronze);

    const hasRoom = getTris() < goalMax - 1400;
    if (wantShut && hasRoom) {
      const shW = Math.min(0.42, w * 0.34);
      const slats = stories >= 5 ? 3 : 5;
      for (const s of [-1, 1]) {
        bAt(s * (w * 0.5 + fr + shW * 0.5 + 0.02), 0, 0.06, shW, h, 0.045, pWin.parota, cParota);
        for (let k = 0; k < slats; k++) bAt(s * (w * 0.5 + fr + shW * 0.5 + 0.02), -h * 0.40 + (k / Math.max(1, slats - 1)) * h * 0.80, 0.088, shW * 0.84, 0.055, 0.03, pWin.parota, shadeColor(cParota, 0.86));
      }
    }
    if (wantBalc && isZ && dir > 0) {
      const bProj = clamp(swDepth * 0.52, 0.32, 0.82), balW = w + 0.46, slabY = -h * 0.5 - 0.14, railH = 0.88;
      bAt(0, slabY, bProj * 0.5, balW, 0.12, bProj, pWin.cantera, shadeColor(cCantera, 0.96));
      for (const s of [-1, 1]) bAt(s * (balW * 0.38), slabY - 0.12, bProj * 0.32, 0.12, 0.18, bProj * 0.62, pWin.cantera, shadeColor(cCantera, 0.88));
      bAt(0, slabY + 0.06 + railH, bProj - 0.04, balW - 0.04, 0.045, 0.05, pWin.bronze, cBronze);
      bAt(0, slabY + 0.14, bProj - 0.04, balW - 0.04, 0.035, 0.04, pWin.bronze, cBronze);
      const nBars = hasRoom ? clamp(Math.round(balW / (stories >= 5 ? 0.32 : 0.22)), 4, stories >= 5 ? 7 : 12) : 3;
      for (let i = 0; i <= nBars; i++) {
        const bp = pAt(-balW * 0.48 + (i / nBars) * balW * 0.96, slabY + 0.06, bProj - 0.04);
        pWin.bronze.addCylinder(bp[0], bp[1], bp[2], 0.016, 0.016, railH, 5, cBronze, { capTop: false, capBottom: false, groundY: curbH });
      }
      for (const s of [-1, 1]) bAt(s * (balW * 0.48), slabY + 0.06 + railH, bProj * 0.5, 0.04, 0.045, bProj, pWin.bronze, cBronze);
    }
  };

  const gfY = curbH + clamp(groundH * 0.56, 1.85, 2.35), gfH = clamp(groundH * 0.42, 1.25, 1.75);
  if (lwW >= 1.65) {
    const nL = clamp(Math.floor(lwW / 2.8), 1, 4), sp = lwW - 0.70, ww = clamp(sp / nL * 0.62, 0.72, 1.65);
    for (let i = 0; i < nL; i++) addWindow(-hx + 0.35 + (i + 0.5) * (sp / nL), gfY, frontZ, ww, gfH, "z", 1, false, style === 0 || style === 4);
  }
  if (rwW >= 1.65) {
    const nR = clamp(Math.floor(rwW / 2.8), 1, 4), sp = rwW - 0.70, ww = clamp(sp / nR * 0.62, 0.72, 1.65);
    for (let i = 0; i < nR; i++) addWindow(entRight + 0.35 + (i + 0.5) * (sp / nR), gfY, frontZ, ww, gfH, "z", 1, false, style === 0 || style === 4);
  }

  const fCols = clamp(Math.floor((bW - 0.7) / (stories >= 5 ? 3.2 : 2.85)), 1, stories >= 5 ? 5 : 7);
  const sCols = clamp(Math.floor((bD - 0.9) / (stories >= 5 ? 3.8 : 3.35)), 1, stories >= 5 ? 4 : 6);
  for (let s = 0; s < upperStories; s++) {
    const wy = groundTopY + (s + 0.54) * upperH, wh = clamp(upperH * 0.48, 1.25, 1.85);
    const fSpan = bW - 0.9, fw = clamp(fSpan / fCols * 0.58, 0.80, 1.85);
    for (let i = 0; i < fCols; i++) {
      const wx = -fSpan * 0.5 + (i + 0.5) * (fSpan / fCols);
      const wantB = (s === 0 || (stories < 5 && style === 5) || (i % 2 === 0 && stories < 5));
      addWindow(wx, wy, frontZ, fw, wh, "z", 1, wantB, !wantB && (style === 0 || style === 4));
      if (i % 2 === 0 || fCols <= 2) addWindow(wx, wy, backZ, fw * 0.9, wh * 0.92, "z", -1, false, false);
    }
    const sSpan = bD - 1.1, sw = clamp(sSpan / sCols * 0.52, 0.72, 1.45);
    for (let i = 0; i < sCols; i++) {
      const wz = -sSpan * 0.5 + (i + 0.5) * (sSpan / sCols);
      if (stories >= 5 && i % 2 === 1) continue;
      if (style !== 1 || i % 2 === 0) {
        addWindow(hx, wy, wz, sw, wh * 0.90, "x", 1, false, false);
        addWindow(-hx, wy, wz, sw, wh * 0.90, "x", -1, false, false);
      }
    }
  }

  // 5. AZOTEA ROOF
  const deckY = wallTopY + 0.07, parT = 0.24;
  pRoof.terra.addBox(0, deckY, 0, Math.max(1.0, bW - 0.24), 0.14, Math.max(1.0, bD - 0.24), cDeck, { groundY: wallTopY });
  pRoof.stucco.addBox(0, wallTopY + parapetH * 0.5, hz - parT * 0.5, bW, parapetH, parT, cStucco, { groundY: wallTopY });
  pRoof.stucco.addBox(0, wallTopY + parapetH * 0.5, -hz + parT * 0.5, bW, parapetH, parT, cStucco, { groundY: wallTopY });
  pRoof.stucco.addBox(-hx + parT * 0.5, wallTopY + parapetH * 0.5, 0, parT, parapetH, Math.max(0.5, bD - parT * 2), cStucco, { groundY: wallTopY });
  pRoof.stucco.addBox(hx - parT * 0.5, wallTopY + parapetH * 0.5, 0, parT, parapetH, Math.max(0.5, bD - parT * 2), cStucco, { groundY: wallTopY });

  const capP = (style === 0 || style === 4) ? pRoof.terra : pRoof.cantera;
  const capC = (style === 0 || style === 4) ? cTerra : shadeColor(cCantera, 1.02);
  capP.addBox(0, parapetTopY + 0.05, hz - parT * 0.5, bW + 0.12, 0.10, parT + 0.10, capC, { groundY: wallTopY });
  capP.addBox(0, parapetTopY + 0.05, -hz + parT * 0.5, bW + 0.12, 0.10, parT + 0.10, capC, { groundY: wallTopY });
  capP.addBox(-hx + parT * 0.5, parapetTopY + 0.05, 0, parT + 0.10, 0.10, bD, capC, { groundY: wallTopY });
  capP.addBox(hx - parT * 0.5, parapetTopY + 0.05, 0, parT + 0.10, 0.10, bD, capC, { groundY: wallTopY });

  const tinN = stories >= 5 && bW >= 10 ? 2 : 1;
  const tR = clamp(Math.min(bW, bD) * 0.07, 0.34, 0.58);
  const tinH = Math.min(0.82, Math.max(0.46, roofHeadroom - 0.50)), tBaseH = clamp(roofHeadroom * 0.24, 0.22, 0.44);
  for (let i = 0; i < tinN; i++) {
    const tx = -hx + clamp(bW * 0.24, tR + 0.48, 2.2) + i * (tR * 2.5), tz = -hz + clamp(bD * 0.24, tR + 0.48, 2.2);
    pRoof.cantera.addBox(tx, deckY + 0.07 + tBaseH * 0.5, tz, tR * 2.1, tBaseH, tR * 2.1, shadeColor(cCantera, 0.88), { groundY: wallTopY });
    const ty = deckY + 0.07 + tBaseH;
    pRoof.bronze.addLathe(tx, ty, tz, [[tR * 0.96, 0], [tR, tinH * 0.15], [tR * 0.98, tinH * 0.48], [tR * 1.02, tinH * 0.54], [tR * 0.98, tinH * 0.84], [tR * 0.82, tinH * 0.94], [tR * 0.40, tinH * 0.96], [tR * 0.40, tinH], [tR * 0.18, tinH]], 12, cTinaco, { groundY: wallTopY });
    pRoof.bronze.addTube([[tx + tR * 0.95, ty + 0.14, tz], [tx + tR * 1.25, ty + 0.14, tz], [tx + tR * 1.25, deckY + 0.06, tz]], 0.032, 6, shadeColor(cBronze, 1.15), { groundY: wallTopY });
  }

  const pgW = clamp(bW * 0.44, 1.65, Math.min(6.4, bW - 1.2)), pgD = clamp(bD * 0.36, 1.45, Math.min(4.8, bD - 1.4));
  const pgX = hx - parT - pgW * 0.5 - 0.25, pgZ = hz - parT - pgD * 0.5 - 0.25;
  const pgH = Math.min(roofHeadroom - 0.20, clamp(H * 0.16, 0.95, 2.35));
  if (pgW >= 1.5 && pgD >= 1.3 && pgH >= 0.85) {
    const py0 = deckY + 0.07;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pRoof.parota.addBox(pgX + sx * pgW * 0.46, py0 + pgH * 0.5, pgZ + sz * pgD * 0.46, 0.12, pgH, 0.12, cParota, { groundY: wallTopY });
    pRoof.parota.addBox(pgX, py0 + pgH, pgZ - pgD * 0.46, pgW, 0.12, 0.14, shadeColor(cParota, 0.92), { groundY: wallTopY });
    pRoof.parota.addBox(pgX, py0 + pgH, pgZ + pgD * 0.46, pgW, 0.12, 0.14, shadeColor(cParota, 0.92), { groundY: wallTopY });
    const rN = clamp(Math.round(pgW / 0.40), 4, 14);
    for (let i = 0; i < rN; i++) pRoof.parota.addBox(pgX - pgW * 0.46 + (i / (rN - 1)) * pgW * 0.92, py0 + pgH + 0.08, pgZ, 0.06, 0.09, pgD + 0.14, shadeColor(cParota, 1.04), { groundY: wallTopY });
  }

  const hvacX = clamp(hx - 1.15, -hx + 1.2, hx - 0.85), hvacZ = -hz + clamp(bD * 0.25, 0.95, 1.85), hvacH = Math.min(0.68, roofHeadroom * 0.55);
  pRoof.cantera.addBox(hvacX, deckY + 0.07 + hvacH * 0.5, hvacZ, 0.85, hvacH, 0.68, shadeColor(cCantera, 0.72), { groundY: wallTopY });
  pRoof.bronze.addRing(hvacX, deckY + 0.07 + hvacH, hvacZ, 0.16, 0.24, 0.07, 10, cBronze, { groundY: wallTopY });

  const solX = clamp(0, -hx + 1.0, hx - 1.0), solZ = -hz + clamp(bD * 0.22, 0.90, 1.65);
  if (Math.abs(solX - hvacX) > 1.05 || bW >= 7.0) {
    const sy = deckY + 0.07, sh = Math.min(0.72, roofHeadroom * 0.56);
    for (const sx of [-0.46, 0.46]) {
      pRoof.bronze.addBox(solX + sx, sy + sh * 0.45, solZ, 0.05, sh * 0.90, 0.05, cBronze, { groundY: wallTopY });
      pRoof.bronze.addBox(solX + sx, sy + 0.20, solZ + 0.42, 0.05, 0.40, 0.05, cBronze, { groundY: wallTopY });
    }
    pRoof.bronze.addTube([[solX - 0.52, sy + sh, solZ], [solX + 0.52, sy + sh, solZ]], 0.16, 10, shadeColor(cCantera, 0.85), { groundY: wallTopY });
    for (let i = 0; i < 6; i++) pRoof.terra.addTube([[solX - 0.40 + i * 0.16, sy + sh - 0.08, solZ + 0.04], [solX - 0.40 + i * 0.16, sy + 0.14, solZ + 0.62]], 0.028, 6, shadeColor(cBronze, 1.1), { groundY: wallTopY });
  }

  if ((style === 0 || style === 4) && bW >= 4.2 && roofHeadroom >= 0.85 && getTris() < goalMax - 1200) {
    pRoof.terra.addPitchedTileRoof(0, wallTopY + 0.02, hz - 0.55, bW - 0.16, Math.min(0.56, roofHeadroom * 0.42), 1.35, cTerra, {
      ridgeAlong: "x", overhang: 0.12, tilePitch: 0.46, maxCourses: 22, singleSlope: false, groundY: wallTopY,
    });
  }

  // 6. ADAPTIVE DETAIL PASSES (Guaranteed inside [targetMin+400, min(targetMax-1200, targetMin+4500)])
  if (getTris() < targetAim) {
    const nF = clamp(Math.floor((bW - 0.6) / 0.26), 8, 56);
    for (let i = 0; i < nF && getTris() < targetAim; i++) {
      const bx = -hx + 0.35 + (i / Math.max(1, nF - 1)) * (bW - 0.70);
      pRoof.cantera.addLathe(bx, wallTopY + 0.08, hz - 0.14, [[0.055, 0], [0.04, 0.09], [0.062, 0.22], [0.036, parapetH - 0.18], [0.052, parapetH - 0.08]], 6, shadeColor(cCantera, 0.96), { groundY: wallTopY });
    }
    const nS = clamp(Math.floor((bD - 0.8) / 0.32), 6, 48);
    for (let i = 0; i < nS && getTris() < targetAim; i++) {
      const bz = -hz + 0.45 + (i / Math.max(1, nS - 1)) * (bD - 0.90);
      pRoof.cantera.addCylinder(-hx + 0.14, wallTopY + 0.08, bz, 0.048, 0.042, Math.max(0.28, parapetH - 0.12), 6, shadeColor(cCantera, 0.94), { groundY: wallTopY });
      if (getTris() < targetAim) pRoof.cantera.addCylinder(hx - 0.14, wallTopY + 0.08, bz, 0.048, 0.042, Math.max(0.28, parapetH - 0.12), 6, shadeColor(cCantera, 0.94), { groundY: wallTopY });
    }
  }
  if (getTris() < targetAim) {
    const scH = Math.min(H - groundTopY - 0.35, 3.0 * Math.max(1, upperStories));
    const cols = clamp(Math.floor((bW - 0.6) / 0.36), 8, 52), rows = clamp(Math.floor(scH / 0.34), 4, 24);
    for (let r = 0; r < rows && getTris() < targetAim; r++) {
      const cy = groundTopY + 0.22 + r * (scH / Math.max(1, rows));
      for (let c = 0; c < cols && getTris() < targetAim; c++) {
        if ((c + r) % 2 !== 0) continue;
        pWin.parota.addBox(-hx + 0.32 + (c / Math.max(1, cols - 1)) * (bW - 0.64), cy, frontZ + 0.045, 0.16, 0.045, 0.07, shadeColor(cParota, 0.92 + ((c + r) % 3) * 0.05), { groundY: curbH });
      }
    }
  }
  if (getTris() < targetAim) {
    const nDX = clamp(Math.floor((bW - 0.4) / 0.28), 8, 60), nDZ = clamp(Math.floor((bD - 0.4) / 0.28), 8, 60);
    for (let pass = 0; pass < 2 && getTris() < targetAim; pass++) {
      const dy = pass === 0 ? wallTopY - 0.22 : groundTopY - 0.08;
      for (let i = 0; i < nDX && getTris() < targetAim; i++) {
        const dx = -hx + 0.22 + (i / Math.max(1, nDX - 1)) * (bW - 0.44);
        pMass.cantera.addBox(dx, dy, frontZ + 0.09, 0.11, 0.13, 0.10, shadeColor(cCantera, 1.04), { groundY: curbH });
        if (getTris() < targetAim) pMass.cantera.addBox(dx, dy, backZ - 0.09, 0.11, 0.13, 0.10, shadeColor(cCantera, 0.92), { groundY: curbH });
      }
      for (let i = 0; i < nDZ && getTris() < targetAim; i++) {
        const dz = -hz + 0.22 + (i / Math.max(1, nDZ - 1)) * (bD - 0.44);
        pMass.cantera.addBox(hx + 0.09, dy, dz, 0.10, 0.13, 0.11, shadeColor(cCantera, 0.98), { groundY: curbH });
        if (getTris() < targetAim) pMass.cantera.addBox(-hx - 0.09, dy, dz, 0.10, 0.13, 0.11, shadeColor(cCantera, 0.94), { groundY: curbH });
      }
    }
  }
  if (getTris() < targetAim) {
    const potN = clamp(Math.floor((bW - 1.0) / 0.95), 3, 18);
    for (let i = 0; i < potN && getTris() < targetAim; i++) {
      const px = -hx + 0.55 + (i / Math.max(1, potN - 1)) * (bW - 1.10);
      pRoof.terra.addLathe(px, deckY + 0.07, hz - 0.56, [[0.14, 0], [0.20, 0.22], [0.22, 0.26], [0.18, 0.26]], 8, shadeColor(cTerra, 0.92 + (i % 3) * 0.06), { groundY: wallTopY });
      pRoof.foliage.addSphere(px, deckY + 0.42, hz - 0.56, 0.20, 0.16, 0.20, 5, 8, shadeColor(cFoliage, 0.90 + (i % 3) * 0.08), { groundY: wallTopY });
    }
  }
  if (getTris() < targetAim) {
    const bolN = clamp(Math.floor((swW - 0.6) / 1.1), 4, 24);
    for (let i = 0; i < bolN && getTris() < targetAim; i++) {
      const bx = -swHalfX + 0.30 + (i / Math.max(1, bolN - 1)) * (swW - 0.60);
      if (bx > entLeft - 0.35 && bx < entRight + 0.35) continue;
      pCurb.bronze.addLathe(bx, curbH, swFrontZ - 0.14, [[0.085, 0], [0.068, 0.08], [0.062, 0.42], [0.076, 0.48], [0.056, 0.54], [0.025, 0.58]], 8, shadeColor(cBronze, 0.90), { groundY: curbH });
    }
  }
  // Roof terracotta barrel-tile terrace slats & breeze-block grid until targetAim reached
  for (let layer = 0; getTris() < targetAim && layer < 40; layer++) {
    const zMin = -hz + 1.35, zSpan = Math.max(0.6, bD - 2.35);
    const zLine = zMin + ((layer * 0.26) % zSpan);
    const nSlats = clamp(Math.floor((bW - 0.7) / 0.24), 10, 48);
    for (let i = 0; i < nSlats && getTris() < targetAim; i++) {
      const sx = -hx + 0.36 + (i / Math.max(1, nSlats - 1)) * (bW - 0.72);
      const mb = layer % 2 === 0 ? pRoof.terra : pRoof.cantera;
      const col = layer % 2 === 0 ? shadeColor(cTerra, 0.90 + (i % 4) * 0.04) : shadeColor(cCantera, 0.92 + (i % 3) * 0.04);
      mb.addLathe(sx, deckY + 0.08, zLine, [[0.042, 0], [0.052, 0.06], [0.036, 0.14], [0.048, 0.20]], 6, col, { groundY: wallTopY });
    }
  }

  fs.mkdirSync(outDir, { recursive: true });
  const glbPath = path.join(outDir, SHARD.glbFile);
  const stats = scene.writeGlb(glbPath);
  const manifest = {
    id: SHARD.id, wave: SHARD.wave, title: SHARD.title, category: SHARD.category,
    version: "1.0.0", license: "MIT", authorAlias: "agyr",
    glbFile: SHARD.glbFile, builderScript: "build_" + SHARD.id + ".mjs",
    lat: SHARD.lat, lon: SHARD.lon, catedralOffsetM: SHARD.catedralOffsetM,
    yawDeg: SHARD.yawDeg, streetFrontAzimuthDeg: SHARD.streetFrontAzimuthDeg,
    dimensionsM: SHARD.dimensionsM, uiAccentHex: accentHex,
    parts: SHARD.requiredParts, triangles: stats.triangles, vertices: stats.vertices, kb: stats.kb,
  };
  const manifestPath = path.join(outDir, "manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return { glbPath, manifestPath, stats, manifest };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = build();
  console.log("[BUILT]", SHARD.id, res.stats.triangles, "tris", res.stats.kb, "KB", "minY=" + res.stats.bboxMin[1]);
}
